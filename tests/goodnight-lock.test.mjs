import test from 'node:test';
import assert from 'node:assert/strict';
// Good night asks about the doors that are unlocked before the lights go out. Tried without a browser and without a real lock: the question itself is a stand-in dialog.
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/');
globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
const W = '../custom_components/windowlit/www/windowlit/fn/';
const made = []; let reply = true;
const node = () => ({ dataset: {}, style: {}, isConnected: false, on: {}, setAttribute() {}, append() {}, appendChild() {}, remove() {}, focus() {}, classList: { add() {}, toggle() {} }, querySelector: () => node(), querySelectorAll: () => [], getAnimations: () => [],
  addEventListener(n, f) { (this.on[n] ||= []).push(f); }, dispatchEvent(e) { for (const f of this.on[e.type] || []) f(e); }, close() {}, getRootNode() { return this; },
  showModal() { made.push(this); setTimeout(() => this.on.click[0]({ target: { closest: () => ({ dataset: { i: reply ? '0' : '1' } }) } }), 0); } });
globalThis.document = { hidden: false, addEventListener() {}, body: node(), createElement: node, querySelectorAll: () => [] };
const goodnight = (await import(W + 'goodnight.js')).default, { unlockedNow } = await import(W + 'goodnight.js');
const { Control } = await import(W + 'control.js');

const L = (state, extra = {}) => ({ state, attributes: { friendly_name: 'Front door', ...extra } });
const house = (states, more = {}) => ({ states, entities: {}, devices: {}, ...more });

test('only what is unlocked and can be locked is offered', () => {
  const h = house({ 'lock.a': L('unlocked'), 'lock.b': L('locked'), 'lock.c': L('jammed'), 'lock.d': L('unavailable'), 'lock.e': L('open'), 'lock.f': L('locking'), 'binary_sensor.g': L('on', { device_class: 'lock' }) });
  assert.deepEqual(unlockedNow(h), ['lock.a', 'lock.e']);
  assert.deepEqual(unlockedNow(h, { hidden: new Set(['lock.a']) }), ['lock.e']); assert.deepEqual(unlockedNow(h, { picked: ['lock.a', 'lock.b'] }), ['lock.a']); assert.deepEqual(unlockedNow(null), []);
});
test('the lock of a car and one hidden in Home Assistant are left out', () => {
  const h = house({ 'lock.car': L('unlocked'), 'device_tracker.car': L('home'), 'lock.old': L('unlocked') }, { entities: { 'lock.car': { device_id: 'car' }, 'device_tracker.car': { device_id: 'car' }, 'lock.old': { hidden: true } }, devices: { car: { name: 'Car' } } });
  assert.deepEqual(unlockedNow(h), []);
});

function run({ states = { 'lock.a': L('unlocked') }, lights = [], profile = 'alla', works = true, time = false } = {}) {
  const calls = [], said = [], k = { _hass: house(states), _config: {}, _data: { roomGroups: lights.length ? [{ id: 'g', nameLabel: 'Kitchen', light: lights }] : [] }, _name: (e) => (states[e] || L('')).attributes.friendly_name, _stat: (e) => k._hass.states[e], profileAllows: () => true,
    _on: (e) => k._hass.states[e]?.state === 'on', _fn: { profile: () => profile, only: () => false, kidGroups: () => [], activeOnes: new Map() }, _withoutMotion: () => true, _displayMode: 1, _room: [], _controls: { target: { clone() {} } }, _cam: { position: { clone() {} } }, _fly() {}, _drawNow() {}, shadowRoot: { activeElement: null, appendChild() {}, querySelector: () => null, nodeType: 11, querySelectorAll: () => [] } };
  k._hass.callService = async (d, s, { entity_id: e }) => { calls.push(`${d}.${s} ${e}`); if (d === 'lock' && works) states[e] = { ...states[e], state: 'locked' }; if (d === 'light') states[e] = { ...states[e], state: 'off' }; };
  k._hassLive = k._hass; k._control = new Control(k); k._control.timeTravel = () => time; k._control.receipt = (x) => said.push(x); k._call = (d, s, e, x) => k._control.service(d, s, e, x);
  const g = Object.assign(Object.create(goodnight), { k, run: 0, running: false, rad: node(), sign: {}, draw(x) { if (x) said.push(x); } });
  return { g, calls, said, k };
}
test('yes locks the door, says so, and asks one question only', async () => {
  made.length = 0; reply = true; const x = run({ states: { 'lock.a': L('unlocked'), 'lock.b': L('unlocked', { friendly_name: 'Back door' }) } }); await x.g.startUp();
  assert.equal(made.length, 1); assert.deepEqual(x.calls, ['lock.lock lock.a', 'lock.lock lock.b']); assert.match(x.said.at(-1), /^Locked/); assert.equal(x.g.running, false);
});
test('no leaves the door alone and still turns the lights off; "Sleep well" is not said over an open door', async () => {
  made.length = 0; reply = false; const x = run({ states: { 'lock.a': L('unlocked'), 'light.k': L('on') }, lights: ['light.k'] }); await x.g.startUp();
  assert.equal(made.length, 1); assert.deepEqual(x.calls, ['light.turn_off light.k']);
  const y = run(); await y.g.startUp(); assert.deepEqual(y.calls, []); assert.equal(y.said.at(-1), 'Everything is already off.');
});
test('everything locked: no question', async () => { made.length = 0; reply = true; const x = run({ states: { 'lock.a': L('locked') } }); await x.g.startUp(); assert.equal(made.length, 0); assert.deepEqual(x.calls, []); assert.match(x.said.at(-1), /Sleep well/); });
test('a child and a look back in time are never asked and lock nothing', async () => {
  made.length = 0; reply = true; for (const o of [{ profile: 'barn' }, { time: true }]) { const x = run(o); await x.g.startUp(); assert.deepEqual(x.calls, []); } assert.equal(made.length, 0);
});
test('a lock that does not turn is named, and nothing is called well', async (t) => {
  reply = true; const x = run({ works: false }), real = Date.now; let add = 0; t.after(() => { Date.now = real; }); Date.now = () => real() + (add += 4000);
  await x.g.startUp(); assert.match(x.said.at(-1), /Front door did not answer\. Check that the door is locked/); assert.doesNotMatch(x.said.join(' '), /Sleep well/);
});
test('the question of the lock itself remains everywhere else', async () => {
  made.length = 0; reply = false; const x = run(); assert.equal(await x.k._control.service('lock', 'unlock', 'lock.a'), false); assert.equal(made.length, 1); assert.deepEqual(x.calls, []);
});
