import test from 'node:test';
import assert from 'node:assert/strict';

// A cheap tablet: what Auto starts with, the last step down, and measured values that come in bunches. The card's own methods are run; nothing is drawn.
const elements = {}, store = new Map();
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/');
globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get: (n) => elements[n], define: (n, t) => { elements[n] = t; } };
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.screen = { width: 1280, height: 800 }; let touch = true; globalThis.matchMedia = () => ({ matches: touch, addEventListener() {} });
const W = '../custom_components/windowlit/www/windowlit/';
await import(W + 'windowlit-card.js');
const Card = elements['windowlit-card'].prototype;
const { screenLimit, judge, frameGuard, autoStep, idleStep, recall, keep, forget, isReading, Readings, lookTooSlow, slowLook, keepSlowLook } = await import(W + 'fn/weak-screen.js');
const { strypt } = await import(W + 'overview.js');

const TABLET = 'Mozilla/5.0 (Linux; Android 13; SM-X200) AppleWebKit/537.36 Chrome/130.0 Safari/537.36', FIRE = 'Mozilla/5.0 (Linux; Android 11; KFTRWI) AppleWebKit/537.36 (KHTML, like Gecko) Silk/130.1 like Chrome/130.0 Safari/537.36', PC = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0';
const device = (o) => { Object.defineProperty(globalThis, 'navigator', { configurable: true, writable: true, value: { userAgent: TABLET, maxTouchPoints: 5, hardwareConcurrency: 8, ...o } }); touch = (o.maxTouchPoints ?? 5) > 0; };
const kept = (o) => Object.entries(o).forEach(([k, v]) => store.set(k, v));
/** The quality the card itself comes to when it starts. There is no graphics card here, so it stops right after. */
function start(k) { try { Card._initGL.call(k); } catch (e) { assert.match(e.message, /WebGL/); } return k._q; }
function card(config = {}) { const k = Object.create(Card); Object.defineProperty(k, 'isConnected', { value: true }); for (const n of ['setAttribute', 'getAttribute', 'removeAttribute']) Object.defineProperty(k, n, { value: () => null }); k._config = { quality: 'auto', ...config }; k._canvas = { addEventListener() {}, getContext: () => null }; return k; }

test('memory and Fire tablets decide what Auto starts with, and a browser that says nothing gets what it got before', () => {
  const at = (deviceMemory, userAgent = TABLET) => screenLimit({ deviceMemory, userAgent });
  assert.deepEqual([at(1), at(2), at(4), at(8), at(undefined), at(NaN), at('2')], ['low', 'low', 'medium', null, null, null, null]);
  assert.deepEqual([at(undefined, FIRE), at(2, FIRE), at(4, FIRE)], ['low', 'low', 'medium']); assert.equal(screenLimit({}), null);
  assert.equal(at(undefined, PC), null); assert.equal(at(undefined, TABLET + ' KFC'), null, 'not a model name');
  store.clear(); const q = (o) => { device(o); return start(card()); };
  assert.equal(q({}), 'medium'); assert.equal(q({ deviceMemory: 2 }), 'low'); assert.equal(q({ userAgent: FIRE }), 'low');
  assert.equal(q({ userAgent: PC, maxTouchPoints: 0 }), 'ultra'); assert.equal(q({ userAgent: PC, maxTouchPoints: 0, deviceMemory: 4 }), 'medium'); assert.equal(q({ userAgent: PC, maxTouchPoints: 0, deviceMemory: 32 }), 'ultra');
});

test('a chosen quality is never changed: not by the memory, not by what is remembered, not by a slow picture', () => {
  device({ deviceMemory: 1, userAgent: FIRE }); store.clear(); kept({ sg_hus_takt_low: '1' });
  for (const q of ['medium', 'high', 'ultra']) { const k = card({ quality: q }); assert.equal(start(k), q); assert.equal(k._fpsGuard, null, 'not even measured'); k._fpsDecision(); assert.equal(k._q, q); }
  kept({ sg_hus_kvalitet: 'medium' }); const k = card(); assert.equal(start(k), 'medium'); assert.equal(k._fpsGuard, null);
});

function sluggish(k, fps = 12) { Object.assign(k._fpsGuard, { time: 2100, frames: Math.round(fps * 2.1) }); k._fpsDecision(); }
test('Auto goes down in three steps, stays at Low, says so, and Undo keeps Medium for good', async (t) => {
  t.mock.method(console, 'info', () => {}); t.mock.timers.enable({ apis: ['setTimeout'] });
  device({ userAgent: PC, maxTouchPoints: 0 }); store.clear(); const k = card(), said = [], receipts = []; let starts = 0;
  Object.assign(k, { _with: { hidden: true }, _stop() {}, _newCanvas() {}, _message: (m) => said.push(m), _control: { receipt: (m, o) => receipts.push([m, o]) }, _setting: { qualityDone() {} }, _start: async () => { starts++; start(k); } });
  const settle = async () => { for (let i = 0; i < 5; i++) await null; };
  assert.equal(start(k), 'ultra'); sluggish(k); await settle(); assert.equal(k._q, 'high'); sluggish(k); await settle(); assert.equal(k._q, 'medium'); assert.equal(said.length, 2);
  sluggish(k); await settle(); assert.equal(k._q, 'medium', 'once is not enough'); assert.equal(starts, 2); assert.equal(k._fpsGuard.again, true);
  sluggish(k); await settle(); assert.equal(k._q, 'low'); assert.equal(starts, 3); assert.equal(k._fpsGuard, null, 'nothing more to measure'); assert.match(receipts[0][0], /^Switched to Low/); assert.equal(said.length, 2);
  k._fpsDecision(); assert.equal(starts, 3); assert.equal(start(card()), 'low', 'the page is opened again');
  const day = Date.now(); t.mock.method(Date, 'now', () => day + 9 * 864e5); assert.equal(start(card()), 'low', 'also next week: never back and forth');
  await receipts[0][1].undo(); assert.equal(k._q, 'medium'); assert.equal(store.get('sg_hus_kvalitet'), 'medium'); assert.equal(k._fpsGuard, null); assert.equal(start(card()), 'medium');
  await k._qualitySwap('auto'); assert.equal(k._q, 'ultra', 'Auto chosen by hand is a new try');
});
test('Medium that runs well the second time stays', () => {
  const slow = { time: 2100, frames: 25, drag: 0 }; const one = judge('medium', slow); assert.equal(one.to, undefined); assert.deepEqual({ ...one.guard }, frameGuard(true));
  assert.deepEqual([judge('medium', { ...one.guard, time: 2000, frames: 80 }).to, judge('medium', { ...one.guard, time: 2000, frames: 80 }).guard], [null, null]);
  const v = { time: 900, frames: 3 }; assert.equal(judge('medium', v).guard, v, 'too short to say'); assert.equal(autoStep('low'), null);
});
test('the screensaver never goes below Medium, and Low in the 3D view says nothing about it', () => {
  store.clear(); assert.deepEqual(['ultra', 'high', 'medium', 'low'].map(idleStep), ['high', 'medium', null, null]);
  keep('awake', 'low', 'v1'); assert.equal(recall('awake', 'v2'), 'low'); assert.equal(recall('idle', 'v1'), null); keep('awake', 'medium', 'v1'); assert.equal(recall('awake', 'v1'), 'low'); forget(); assert.equal(recall('awake', 'v1'), null);
  const real = globalThis.localStorage; globalThis.localStorage = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); }, removeItem() { throw new Error('no'); } };
  try { keep('awake', 'low', 'v1'); assert.equal(recall('awake', 'v1'), null); forget(); } finally { globalThis.localStorage = real; }
});

/** A home and the card's own setter. now: the clock; put(): Home Assistant tells of one change. */
function home(t, { bunch = true } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1.8e12 });
  const S = (state, a = {}) => ({ state, attributes: a }), P = { device_class: 'power', unit_of_measurement: 'W' };
  let h = { connected: true, entities: {}, language: 'en', states: { 'sensor.meter': S('400', P), 'sensor.plug': S('12', P), 'sensor.lux': S('80', { device_class: 'illuminance' }), 'sensor.link': S('-60', { unit_of_measurement: 'dBm' }), 'sensor.temp': S('21.0', { device_class: 'temperature' }),
    'light.a': S('off'), 'lock.a': S('locked'), 'binary_sensor.door': S('off', { device_class: 'door' }), 'binary_sensor.smoke': S('off', { device_class: 'smoke' }), 'alarm_control_panel.a': S('disarmed') } };
  const k = card(), n = { given: [], free: 0, two: 0, five: 0, colour: 0 }, s = { now: 0 };
  const two = { update(x, f) { if (!strypt(this, x, f)) n.two++; } }, five = { update(x, f) { if (!strypt(this, x, f, 5000)) n.five++; } };
  Object.assign(k, { _modelRefData: {}, _data: { entityList: {} }, _entities: () => ['light.a', 'lock.a', 'binary_sensor.door'], _entHass() {}, _verOf: true, _apply() { n.colour++; }, _fnRetrieved: true, _fn: { update(x) { n.given.push([s.now, x]); n.free++; two.update(x); five.update(x); } } });
  k._gather = { later: () => false };   // only the brake here; what gathers every kind of change in front of it: gather.test.mjs
  k._readings = bunch ? new Readings(k, () => s.now) : { later: () => false };
  Object.assign(s, { k, n, go(ms) { for (let i = 0; i < ms; i += 10) { s.now += 10; t.mock.timers.tick(10); } }, now_: (e) => h.states[e].state, set(o) { h = { ...h, ...o }; k.hass = h; },
    put(id, state, a) { const was = h.states[id]; h = { ...h, states: { ...h.states, [id]: { ...was, state: String(state), attributes: a || was.attributes } } }; k.hass = h; }, seen: (id) => k._hass.states[id].state });
  k.hass = h; return s;
}
test('what counts as a measured value', () => {
  const s = (state, a) => ({ state, attributes: a }), W_ = { device_class: 'power', unit_of_measurement: 'W' }, yes = (id, a, b, x = W_) => isReading(id, s(b, x), s(a, x));
  assert.ok(yes('sensor.p', '1', '2.5')); assert.ok(yes('sensor.p', '1', '-3', { unit_of_measurement: 'dBm' }));
  for (const [id, a, b, x] of [['sensor.p', '1', 'unavailable'], ['sensor.p', 'unknown', '1'], ['sensor.p', '1', ''], ['sensor.co', '1', '90', { device_class: 'carbon_monoxide' }], ['sensor.n', '1', '2', {}], ['number.p', '1', '2'], ['input_number.p', '1', '2'], ['light.p', '1', '2'], ['binary_sensor.p', '0', '1']]) assert.ok(!yes(id, a, b, x), id + b);
  assert.ok(!isReading('sensor.p', s('2', { ...W_, friendly_name: 'New' }), s('1', W_)), 'a new name is shown at once');
});
test('an alarm, a door, a lock and a lamp in the middle of a stream of values go through at once with the newest values, and nothing old comes back', (t) => {
  const s = home(t); s.go(3000); s.put('sensor.meter', 500); assert.equal(s.seen('sensor.meter'), '500', 'the first after a quiet while at once');
  for (const [id, v] of [['binary_sensor.smoke', 'on'], ['alarm_control_panel.a', 'triggered'], ['binary_sensor.door', 'on'], ['lock.a', 'unlocked'], ['light.a', 'on']]) {
    s.go(100); s.put('sensor.meter', s.now); s.go(100); const before = s.n.free, watt = s.now; s.put('sensor.meter', watt); assert.equal(s.n.free, before, 'waits');
    s.put(id, v); assert.equal(s.n.free, before + 1); assert.equal(s.seen(id), v); assert.equal(s.seen('sensor.meter'), String(watt));
  }
  const n = s.n.free; s.go(5000); assert.equal(s.n.free, n, 'nothing was left waiting'); assert.equal(s.seen('light.a'), 'on');
});
test('the last value of a stream always arrives, within two seconds, and never more often', (t) => {
  const s = home(t); s.go(3000); s.n.given.length = 0; for (let i = 0; i < 95; i++) { s.put('sensor.meter', i); s.go(100); }
  s.go(2000); assert.equal(s.seen('sensor.meter'), '94'); const at = s.n.given.map((x) => x[0]); assert.ok(at.length <= 6, String(at)); for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] >= 2000);
});
test('contact that is lost, and comes back, is told at once', (t) => {
  const s = home(t); s.go(3000); s.put('sensor.meter', 1); s.go(50); s.put('sensor.meter', 2); s.set({ connected: false }); assert.equal(s.k._hass.connected, false); assert.equal(s.seen('sensor.meter'), '2');
  s.go(5000); assert.equal(s.k._hass.connected, false, 'nothing from before the break comes after it'); s.set({ connected: true }); assert.equal(s.k._hass.connected, true);
  s.go(50); s.put('sensor.meter', 'unavailable'); assert.equal(s.seen('sensor.meter'), 'unavailable');
});
test('Time travel moves at once while values wait, and shows the time that was chosen when they arrive', (t) => {
  const s = home(t), k = s.k; s.go(3000); s.put('sensor.meter', 1); s.go(100); s.put('sensor.meter', 2);
  let at = 10; k._timeFilter = (live) => ({ ...live, timeTravel: at, states: { ...live.states, 'light.a': { state: at > 15 ? 'on' : 'off', attributes: {} } } });
  k._timeRedraw(); assert.equal(k._hass.timeTravel, 10); at = 20; k._timeRedraw(); assert.equal(k._hass.timeTravel, 20); assert.equal(s.seen('light.a'), 'on');
  s.go(2000); assert.equal(k._hass.timeTravel, 20); assert.equal(s.seen('light.a'), 'on'); assert.equal(s.seen('sensor.meter'), '2', 'and the value has come');
  k._timeFilter = null; k._timeRedraw(); assert.equal(k._hass.timeTravel, undefined); assert.equal(s.seen('light.a'), 'off'); assert.equal(s.seen('sensor.meter'), '2');
});

/** A made-up minute with 500 changes, evenly spread: 460 measured values, 30 temperatures and 10 things that happen. */
function minute(s) {
  const F = ['sensor.meter', 'sensor.plug', 'sensor.lux', 'sensor.link'], E = ['light.a', 'binary_sensor.door', 'lock.a']; s.go(6000); Object.assign(s.n, { free: 0, two: 0, five: 0, colour: 0 }); let late = 0;
  for (let i = 0; i < 500; i++) {
    s.go(120); if (i % 50 === 25) { const e = E[(i / 50 | 0) % 3], v = e === 'lock.a' ? (s.now_(e) === 'locked' ? 'unlocked' : 'locked') : s.now_(e) === 'on' ? 'off' : 'on'; s.put(e, v); if (s.seen(e) !== v) late++; }
    else if (i % 50 === 5 || i % 50 === 20 || i % 50 === 40) s.put('sensor.temp', 20 + i / 100); else s.put(F[i % 4], 100 + i);
  }
  return { free: s.n.free, two: s.n.two, five: s.n.five, colour: s.n.colour, late };
}
test('a minute with 500 changes, before and after', (t) => {
  const before = minute(home(t, { bunch: false })); t.mock.timers.reset(); const after = minute(home(t)); t.diagnostic(JSON.stringify({ before, after }));
  assert.equal(before.free, 500); assert.ok(after.free <= 40 + 30, String(after.free)); assert.deepEqual([before.colour, after.colour], [10, 10], 'each lamp, door and lock is drawn'); assert.equal(after.late, 0); assert.ok(after.two <= before.two && after.five <= before.five);
});
test('Low has the look of the theme, until the screen has shown that it is too slow for it', () => {
  assert.equal(lookTooSlow({ time: 1900, frames: 1 }), null); assert.equal(lookTooSlow({ time: 2000, frames: 40 }), false); assert.equal(lookTooSlow({ time: 2000, frames: 20 }), true);
  const said = [], k = { _q: 'low', _lookOn: 'sketch', _fpsGuard: { time: 2000, frames: 40 }, _drawNow() {}, _control: { receipt: (t) => said.push(t) } }; Card._fpsDecision.call(k); assert.equal(k._fpsGuard, null); assert.deepEqual([slowLook(), said], ['', []], '20 pictures a second is enough');
  k._fpsGuard = { time: 2500, frames: 20 }; Card._fpsDecision.call(k); assert.equal(slowLook(), 'sketch'); assert.match(said[0], /too slow for the theme/);
  const at = (look) => ({ _q: 'low', _lookOn: 'sketch', _scen: null, getAttribute: (a) => (a === 'data-look' ? look : 'bright') }), slow = at('sketch'), other = at('neon'); Card._sceneLook.call(slow); assert.equal(slow._lookOn, ''); Card._sceneLook.call(other); assert.equal(other._lookOn, 'neon'); forget(); assert.equal(slowLook(), '', 'another quality: it is tried again');
});
