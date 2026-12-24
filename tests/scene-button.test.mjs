import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis;
const W = '../custom_components/windowlit/www/windowlit/';
const { Common } = await import(W + 'fn/favorites.js');
const { StatusRow } = await import(W + 'fn/mode-bar.js');
const { KEYS, HOUSE_KEYS } = await import(W + 'datasource.js');

// blocked() is the first thing the preview asks; answering true ends it there, before any drawing
function card(admin) {
  const log = { shown: [], calls: [], toggled: [], receipts: [] };
  const states = { 'scene.cosy': { state: 'unknown', attributes: { friendly_name: 'Cosy', entity_id: ['light.a', 'light.b'] } }, 'light.a': { state: 'off', attributes: {} }, 'light.b': { state: 'off', attributes: {} } };
  const h = { user: { is_admin: admin }, language: 'en', states };
  return { log, _hass: h, _hassLive: h, _data: { tv: [] }, _name: (e) => states[e].attributes.friendly_name || e, isAdmin: () => admin,
    _stat: (e) => states[e], _call: async (...a) => { log.calls.push(a); return true; }, _statusRow: { active: true },
    _control: { blocked: (e) => { log.shown.push(e); return true; }, receipt: (x) => log.receipts.push(x), toggle: (e) => log.toggled.push(e), turnedOn: () => false, responding: () => true, waiting: new Set(), modeText: () => 'Off' } };
}
const settle = async (f) => { for (let i = 0; i < 200 && !f(); i++) await new Promise((r) => setTimeout(r, 10)); };

for (const admin of [true, false]) {
  const who = admin ? 'administrator' : 'not an administrator';
  test(`favourites, ${who}: a scene opens the preview and calls nothing`, async () => {
    const k = card(admin), c = Object.assign(Object.create(Common.prototype), { k });
    c.run('scene.cosy'); c.run('scene.cosy');   // a double press opens one preview
    await settle(() => k.log.shown.length);
    assert.deepEqual(k.log, { shown: ['scene.cosy'], calls: [], toggled: [], receipts: [] });
    c.run('light.a'); assert.deepEqual(k.log.toggled, ['light.a']);
  });
  test(`room sheet, ${who}: a scene opens the preview and calls nothing`, async () => {
    const k = card(admin), b = { dataset: { act: 'scen', e: 'scene.cosy' } };
    k._sheet = { el: { querySelector: () => ({ contains: () => true }) } };
    const r = Object.assign(Object.create(StatusRow.prototype), { k, roomSheet: () => ({ g: 'x' }) });
    await r.sheetClick({ target: { closest: () => b } });
    assert.deepEqual(k.log, { shown: ['scene.cosy'], calls: [], toggled: [], receipts: [] });
  });
}
test('the button says that it shows the scene, not that it starts it', () => {
  const k = card(true); let html = '';
  Object.assign(Object.create(Common.prototype), { k, el: {}, itemList: ['scene.cosy'], draw: (_, x) => { html = x; }, cenUpd() {} }).update();
  assert.match(html, /aria-label="Show Cosy, Scene, 2 lights"/); assert.doesNotMatch(html, /Start/);
});
test('the saved scene light is listed as system data, not as part of the house', () => {
  assert.equal(KEYS.sg_scenljus.cls, 'system'); assert.ok(!HOUSE_KEYS.includes('sg_scenljus'));
});
test('a scene that has never been run is unknown and opens; one that does not respond says so and is not opened', async () => {
  const { sceneDead, sceneLamps } = await import(W + 'fn/scene-lights.js'), { openPreview } = await import(W + 'fn/favorites.js');
  const k = card(true); assert.equal(sceneDead(k._hass.states['scene.cosy']), false);
  k._hass.states['scene.cosy'].state = 'unavailable';
  assert.equal(sceneLamps(k._hass, k._hass.states['scene.cosy']), 'not responding');
  openPreview(k, 'scene.cosy'); await new Promise((r) => setTimeout(r, 30));
  assert.deepEqual(k.log, { shown: [], calls: [], toggled: [], receipts: ['Cosy is not responding right now.'] });
});
test('a scene with a group counts the lamps in the group, each one once', async () => {
  const { sceneCount } = await import(W + 'fn/scene-lights.js');
  const G = (...x) => ({ state: 'on', attributes: { entity_id: x } }), h = { states: { 'light.g': G('light.a', 'light.b'), 'light.a': { state: 'on', attributes: {} } } };
  assert.equal(sceneCount(h, G('light.g', 'light.a', 'light.c', 'switch.x')), 3);
});
