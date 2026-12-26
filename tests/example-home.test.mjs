// Nothing drawn: the furnished example home is shown with lights that can be switched, and nothing of it reaches the real home.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url);
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {}, key: () => null, length: 0 };
const { exampleSource, inRealHome, begin } = await import(new URL('fn/example-home.js', W).href);
const { translateData } = await import(new URL('fn/field-names.js', W).href);
const plan = () => translateData(JSON.parse(readFileSync(new URL('demo_homes/show-home.json', W), 'utf8')));

function home(admin = true) {
  const asked = [], stored = {};
  const live = { states: { 'light.mine': { entity_id: 'light.mine', state: 'on', attributes: {} } }, language: 'en', connection: {}, user: { is_admin: admin }, calls: [],
    callWS: async (m) => { asked.push(m); if (m.type === 'windowlit/read') return { exists: m.key in stored, value: stored[m.key] ?? null }; if (m.type === 'windowlit/write') { stored[m.key] = m.value; return {}; } return { files: { 'lang/sv.json': 1 }, url: '/x/' }; },
    callService(...a) { this.calls.push(a); } };
  const card = { _hass: live, _hassLive: live, _sourceObj: null, _plan: null, isAdmin: () => admin,
    assignSource(k) { this._sourceOf?.(); this._sourceObj = k; this._sourceOf = k?.listen ? k.listen((h) => { this.hass = h; }) : null; if (k?.hass) this.hass = k.hass; },
    set hass(h) { if (this._example?.hears(h)) return; if (this._sourceObj && h !== this._sourceObj.hass) return; this._hassLive = this._hass = h; } };
  return { card, live, asked, stored };
}

test('the example has lights, and switching one never calls Home Assistant', async () => {
  const { card, live, stored } = home(); await begin(card, plan());
  assert.equal(card._hass.demo, true); assert.equal(card._hass.states['light.mine'], undefined);
  const id = Object.keys(card._hass.states).find((e) => e.startsWith('light.')), was = card._hass.states[id].state;
  await card._hass.callService('light', 'toggle', { entity_id: id });
  assert.notEqual(card._hass.states[id].state, was); assert.equal(card._hass, card._sourceObj.hass);
  await card._sourceObj.writeTo('sg_lampor_pos', { a: 1 });
  assert.deepEqual(live.calls, []); assert.deepEqual(stored, {});
});

test('the drawing tool leaves the example: the real home, its storage and its newest states', async () => {
  const { card, live } = home(); await begin(card, plan()); card._plan = { room: ['example'] };
  const newer = { ...live, states: { 'light.mine': { ...live.states['light.mine'], state: 'off' } } };
  card.hass = newer; assert.equal(card._hass.demo, true, 'the example stays when the home changes');
  card._example.leave();
  assert.equal(card._sourceObj, null); assert.equal(card._hassLive, newer); assert.equal(card._hass, newer); assert.equal(card._plan, null, 'the example is never read as their drawing');
  card.hass = live; assert.equal(card._hass, live, 'changes are heard while drawing');
  card._example.enter(); assert.equal(card._hass.demo, true); assert.deepEqual(card._plan, { room: ['example'] });
});

test('when the house is read again a dialog that closes late does not bring the example back', async () => {
  const { card, live } = home(); await begin(card, plan());
  card._example.leave(true); card._example.enter();
  assert.equal(card._hass, live); assert.equal(card._sourceObj, null);
  await begin(card, plan()); assert.equal(card._hass.demo, true, 'still nothing drawn: the example again');
});

test('the screens and the catalogue belong to the real home, drawings and places do not', async () => {
  const { card, stored, asked } = home(); await begin(card, plan());
  await card._sourceObj.writeTo('sg_katalog', { v: 1 }); assert.deepEqual(stored, { sg_katalog: { v: 1 } });
  for (const k of ['sg_planritning', 'sg_foremal', 'sg_lampor_pos', 'sg_utkast', 'sg_aterstallning', 'sg_grannskap']) assert.equal(inRealHome(k), false, k);
  asked.length = 0; const r = await card._hass.callWS({ type: 'windowlit/data_info' });
  assert.equal(asked.length, 1); assert.ok(r.files['lang/sv.json'], 'the language files of the integration are found');
});

test('somebody who is not an administrator is not one in the example either', async () => {
  const { card } = home(false); await begin(card, plan());
  assert.equal(card._hass.user.is_admin, false); assert.equal(card._sourceObj.canWriteTo(), false);
  await assert.rejects(card._sourceObj.writeTo('sg_lampor_pos', {}));
});

test('the example speaks the language of the person, from the start and when it is changed', async () => {
  const { card, live } = home(); live.language = 'sv'; live.locale = { language: 'sv', time_format: '24' }; await begin(card, plan());
  assert.equal(card._hass.language, 'sv'); assert.equal(card._hass.locale.time_format, '24');
  const before = card._hass; card.hass = { ...live, states: {} }; assert.equal(card._hass, before, 'nothing is drawn again for a change at home');
  card.hass = { ...live, language: 'de', locale: { language: 'de' } }; assert.equal(card._hass.language, 'de'); assert.equal(card._hass.demo, true);
});
