import test from 'node:test';
import assert from 'node:assert/strict';
// SCENE_MODULE / FIELDS_MODULE: run the same cases against another build of the card
const W = '../custom_components/windowlit/www/windowlit/fn/';
globalThis.self ??= globalThis;
const M = await import(process.env.SCENE_MODULE || W + 'scene-preview.js');
const { translateData } = await import(process.env.FIELDS_MODULE || W + 'field-names.js');
const { lightOf, savedScene, putScene, sceneIds, savedForm, readScene, OLD_MS } = M;

const NOW = Date.parse('2026-12-22T12:00:00Z'), isLamp = (e) => e.startsWith('light.');
const conf = { 'light.b': { state: 'on', brightness: 102, color_mode: 'color_temp', color_temp_kelvin: 2200, rgb_color: [255, 150, 60], friendly_name: 'Secret', supported_features: 44 },
  'light.a': 'off', 'light.c': { state: 'on', brightness: 200, hs_color: [240, 100] }, 'media_player.tv': { state: 'playing', media_title: 'Secret' } };
const LIST = Object.keys(conf), light = lightOf(conf, isLamp);
const hass = (ids, o = {}) => ({ connected: true, config: { state: 'RUNNING' }, ...o,
  states: { 'sun.sun': { state: 'x', last_changed: o.start || '2026-12-20T00:00:00Z' }, ...Object.fromEntries(ids.map((id) => ['scene.s' + id, { state: 'unknown', last_changed: '2026-12-22T11:59:00Z', attributes: { id } }])), ...o.extra } });
const stored = (t = NOW - 86400e3) => ({ scenes: { 1: { t, lamps: light } } });

test('saves on/off, brightness and colour of the lamps and nothing else', () => {
  assert.deepEqual(light, { 'light.a': { state: 'off' }, 'light.b': { state: 'on', brightness: 102, color_temp_kelvin: 2200 }, 'light.c': { state: 'on', brightness: 200, rgb_color: [0, 0, 255] } });
  assert.deepEqual(translateData(stored()), stored());   // survives the storage layer's field names
});
test('saved: used as it is, only a date', () => {
  const r = savedScene(stored(), '1', LIST, isLamp, NOW);
  assert.equal(r.stale, false); assert.equal(r.unknown.size, 0); assert.equal(r.t, NOW - 86400e3);
  assert.deepEqual(r.entities['light.b'], light['light.b']); assert.ok('media_player.tv' in r.entities);
});
test('missing or damaged: nothing to show', () => {
  for (const v of [null, {}, [], 'x', { scenes: [] }, { scenes: { 2: stored().scenes[1] } }, { scenes: { 1: null } }, { scenes: { 1: { t: NOW } } }, { scenes: { 1: { lamps: light } } }])
    assert.equal(savedScene(v, '1', LIST, isLamp, NOW), null);
  assert.equal(savedScene(stored(), '1', ['light.new'], isLamp, NOW), null);
});
test('changed lamp list: new lamps unknown, removed lamps gone, marked', () => {
  const added = savedScene(stored(), '1', [...LIST, 'light.new'], isLamp, NOW);
  assert.deepEqual([...added.unknown], ['light.new']); assert.equal(added.stale, true);
  const removed = savedScene(stored(), '1', LIST.filter((e) => e !== 'light.c'), isLamp, NOW);
  assert.equal('light.c' in removed.entities, false); assert.equal(removed.stale, true); assert.equal(removed.unknown.size, 0);
  assert.equal(savedScene(stored(), '1', undefined, isLamp, NOW).stale, true);   // cannot be compared
  assert.equal(savedScene(stored(), '1', [...LIST, 'cover.x'], isLamp, NOW).stale, false);   // not a lamp
});
test('older than 30 days is marked', () => {
  assert.equal(savedScene(stored(NOW - OLD_MS), '1', LIST, isLamp, NOW).stale, false);
  assert.equal(savedScene(stored(NOW - OLD_MS - 1), '1', LIST, isLamp, NOW).stale, true);
});
test('writes only when something differs', () => {
  const v = stored(), before = JSON.stringify(v), ids = sceneIds(hass(['1']), NOW);
  assert.equal(putScene(v, '1', lightOf(Object.fromEntries(Object.entries(conf).reverse()), isLamp), ids, NOW), false); assert.equal(JSON.stringify(v), before);
  assert.equal(putScene(v, '1', { ...light, 'light.a': { state: 'on' } }, ids, NOW), true); assert.equal(v.scenes[1].t, NOW);
  assert.equal(putScene(stored(NOW - OLD_MS - 1), '1', light, ids, NOW), true);   // the same light, but the warning must go away
  const empty = savedForm(null); assert.equal(putScene(empty, '1', light, null, NOW), true); assert.deepEqual(Object.keys(empty.scenes), ['1']);
});
test('deleted scenes are cleaned out, others stay', () => {
  const v = stored(); v.scenes[2] = v.scenes[1]; v.scenes[9] = v.scenes[1];
  assert.equal(putScene(v, '1', light, sceneIds(hass(['1', '2']), NOW), NOW), true); assert.deepEqual(Object.keys(v.scenes), ['1', '2']);
});
test('never cleans on an empty scene list or just after a start', () => {
  const bad = [hass([]), hass(['1'], { config: { state: 'STARTING' } }), hass(['1'], { connected: false }), hass(['1'], { config: undefined }),
    hass(['1'], { start: '2026-12-22T11:55:00Z' }), hass(['1'], { extra: { 'scene.x': { state: 'unavailable', attributes: { restored: true } } } }), null];
  for (const h of bad) {
    const ids = sceneIds(h, NOW), v = stored(); v.scenes[9] = v.scenes[1]; assert.equal(ids, null);
    assert.equal(putScene(v, '1', light, ids, NOW), false); assert.deepEqual(Object.keys(v.scenes), ['1', '9']);
  }
  const v = stored(); v.scenes[9] = v.scenes[1]; assert.equal(putScene(v, '1', light, new Set(['5']), NOW), false);   // a list without the scene itself
});
test('without an administrator Home Assistant is never asked', async () => {
  let n = 0; const h = { ...hass(['1']), callApi: async () => { n++; return { entities: conf }; } };
  assert.deepEqual(await readScene(h, 'scene.s1', false), { why: 'admin' }); assert.equal(n, 0);
  assert.equal((await readScene(h, 'scene.s1', true)).entities, conf);
  h.states['scene.hue'] = { state: 'unknown', attributes: {} }; assert.deepEqual(await readScene(h, 'scene.hue', false), { why: 'closed' });
});
