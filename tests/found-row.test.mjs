import test from 'node:test';
import assert from 'node:assert/strict';

/* "The card found energy and 9 thermometers": once, in a new home, and only for an administrator. */
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/');
globalThis.HTMLElement ??= class {}; const defined = {}; globalThis.customElements ??= { get: (n) => defined[n], define: (n, c) => { defined[n] = c; } };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} }); globalThis.screen ??= { width: 1280, height: 800 };
globalThis.addEventListener ??= () => {}; globalThis.removeEventListener ??= () => {}; globalThis.ResizeObserver ??= class { observe() {} }; globalThis.IntersectionObserver ??= class { observe() {} };
class Node_ { constructor(tag) { this.tag = tag; this.on = {}; this.attr = {}; this.style = {}; } setAttribute(k, v) { this.attr[k] = v; } append() {} addEventListener(n, f) { this.on[n] = f; } remove() { this.gone = true; } getContext() { return { createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }; } }
globalThis.document ??= { hidden: false, addEventListener() {}, removeEventListener() {}, createElement: (t) => new Node_(t) };
const W = '../custom_components/windowlit/www/windowlit/', M = await import(W + 'fn/found-row.js').catch(() => ({})), C = await import(W + 'fn/system.js');
const temp = (n) => ({ state: '21', attributes: { device_class: 'temperature', unit_of_measurement: '°C', state_class: 'measurement', friendly_name: n } });
function home(count = 9, over = {}) {
  const states = {}, entities = {}, areas = {}; for (let i = 0; i < count; i++) { const e = `sensor.room_${i}_temperature`; areas['a' + i] = { area_id: 'a' + i, name: 'Room ' + i }; states[e] = temp('Room ' + i); entities[e] = { entity_id: e, area_id: 'a' + i, platform: 'zha' }; }
  states['sensor.meter_power'] = { state: '900', attributes: { device_class: 'power', unit_of_measurement: 'W', state_class: 'measurement', friendly_name: 'Meter' } }; states['sensor.meter_energy'] = { state: '10', attributes: { device_class: 'energy', unit_of_measurement: 'kWh', state_class: 'total_increasing', friendly_name: 'Meter' } };
  const h = { language: 'en', states, entities, devices: {}, areas, user: { is_admin: true }, callWS: async () => ({ energy_sources: [{ type: 'grid', stat_energy_from: 'sensor.meter_energy' }], device_consumption: [] }) };
  const rows = [], opened = [], saved = {}, panel = { parentNode: {}, before: (e) => rows.push(e) };
  const k = { _hass: h, _data: { drawn: true, roomGroups: Object.keys(areas).map((id, i) => ({ id, nameLabel: 'Room ' + i, temp: `sensor.room_${i}_temperature` })) }, _config: {}, isConnected: true, isAdmin: () => h.user.is_admin, _fn: { sysLib: C, sys: C.normSystem(null) }, _controlPanel: { el: panel }, _canvas: { focus() {} }, _setting: { openUp: (tab) => opened.push(tab) },
    _readOut: async (key) => saved[key] ?? null, _writeTo: async (key, v) => { saved[key] = v; }, ...over };
  return { k, rows, opened, saved, press: (f) => rows.at(-1).on.click({ target: { closest: () => ({ dataset: { f } }) } }) };
}

test('a new home tells what was found, and "Have a look" opens the list', async () => {
  const x = home(); await M.start(x.k); assert.equal(x.rows.length, 1); assert.match(x.rows[0].innerHTML, /The card found energy and 9 thermometers\./);
  x.press('look'); assert.deepEqual(x.opened, ['home']); assert.ok(x.rows[0].gone); assert.ok(x.saved.sg_finds_shown.when);
  await M.start(x.k); assert.equal(x.rows.length, 1, 'only once');
});
test('closing it is enough, on every screen of the home', async () => {
  const x = home(1); await M.start(x.k); assert.match(x.rows[0].innerHTML, /1 thermometer\./); x.press('close'); assert.deepEqual(x.opened, []);
  const other = home(1, { _readOut: async (key) => x.saved[key] ?? null }); await M.start(other.k); assert.equal(other.rows.length, 0);
});
test('not for others than administrators, not where the list is answered, and not when nothing was found or the storage is silent', async () => {
  const guest = home(); guest.k._hass.user.is_admin = false; await M.start(guest.k); assert.equal(guest.rows.length, 0);
  const answered = home(); answered.k._fn.sys = C.normSystem({ modules: { heat: { reply: 'no' } } }); await M.start(answered.k); assert.equal(answered.rows.length, 0);
  assert.equal(M.foundText({ language: 'en' }, { energy: { parts: [] }, heat: { parts: [], sources: [{ id: 'x', sure: false }] } }), '');
  const silent = home(9, { _readOut: async () => { throw new Error('offline'); } }); await assert.rejects(M.start(silent.k)); assert.equal(silent.rows.length, 0);
});
test('the card asks once, and never in a demo home, an example home or a limited profile', async () => {
  await import(W + 'windowlit-card.js'); const P = defined['windowlit-card'].prototype, asked = (o) => { const k = { _fn: { sys: {}, profile: () => 'alla' }, isAdmin: () => true, _hass: { callWS() {} }, _config: {}, _data: { exampleHouse: true }, ...o }; P._tellFound.call(k); return !!k._foundAsked; };
  assert.equal(asked({}), false); assert.equal(asked({ _data: {}, _config: { dataSource: 'demo' } }), false); assert.equal(asked({ _data: {}, _fn: { sys: {}, profile: () => 'barn' } }), false); assert.equal(asked({ _data: {}, _fn: { profile: () => 'alla' } }), false); assert.equal(asked({ _data: {}, isAdmin: () => false }), false);
  assert.equal(asked({ _data: {}, _fn: { sys: {}, profile: () => 'alla', sysLib: null } }), true);
});
