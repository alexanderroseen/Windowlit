import test from 'node:test';
import assert from 'node:assert/strict';
// The 3D card's own `set hass` with the gathering in front of the brake for measured values (fn/gather.js, fn/weak-screen.js). Nothing is drawn.
const elements = {}; globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get: (n) => elements[n], define: (n, t) => { elements[n] = t; } };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
const W = '../custom_components/windowlit/www/windowlit/'; await import(W + 'windowlit-card.js'); const { press } = await import(W + 'fn/gather.js');
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), S = (state, a = {}) => ({ state, attributes: a });
function card() {
  const k = Object.create(elements['windowlit-card'].prototype); for (const n of ['setAttribute', 'getAttribute', 'removeAttribute']) Object.defineProperty(k, n, { value: () => null });
  let h = { connected: true, entities: {}, language: 'en', states: { 'sensor.meter': S('1', { device_class: 'power' }), 'sensor.temp': S('20'), 'light.a': S('off'), 'binary_sensor.smoke': S('off', { device_class: 'smoke' }) } }; const s = { k, n: 0 };
  Object.assign(k, { _config: {}, _enF: 'en', _modelRefData: {}, _data: { entityList: {} }, _entHass() {}, _verOf: true, _signatur: () => '', _sig: '', _fnRetrieved: true, _fn: { update() { s.n++; } } });
  s.put = (id, v) => { h = { ...h, states: { ...h.states, [id]: { ...h.states[id], state: String(v) } } }; k.hass = h; }; s.seen = (id) => k._hass.states[id].state; press(-Infinity); k.hass = h; return s;
}
test('a hundred changes: told a few times, the last value comes, an alarm and an own press at once', async () => {
  const s = card(); await wait(260); const from = s.n, t0 = performance.now(); for (let i = 1; i <= 50; i++) { s.put('sensor.temp', i); await wait(5); } await wait(300); assert.equal(s.seen('sensor.temp'), '50'); const most = Math.ceil((performance.now() - t0) / 250) + 1; assert.ok(s.n - from <= most, `${s.n - from} of ${most}`);   // one every 250 ms, however slow the computer is
  s.put('sensor.temp', 60); s.put('light.a', 'on'); assert.equal(s.seen('light.a'), 'off', 'somebody else switched it on: within 250 ms'); s.put('binary_sensor.smoke', 'on'); assert.equal(s.seen('binary_sensor.smoke'), 'on'); assert.equal(s.seen('light.a'), 'on');
  press(); s.put('light.a', 'off'); assert.equal(s.seen('light.a'), 'off'); press(-Infinity); s.k._control = { waiting: new Map([['light.a', {}]]), over: (h) => h, afterHass() {} }; s.put('light.a', 'on'); assert.equal(s.seen('light.a'), 'on', 'a slow lamp');
});
