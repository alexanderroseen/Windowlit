/* Walk around: the panel by what one stands at. Which thing it is, where the panel goes, what its button does, and what it never does by itself or tells to guests. */
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
const W = '../custom_components/windowlit/www/windowlit/', { WalkPanel, likely, nearest, putAt, standing } = await import(W + 'fn/walk-panel.js'), { THREE } = await import(W + 'overview.js'), { Control } = await import(W + 'fn/control.js');
const box = (x, z, r = 0.3, y = 0) => new THREE.Box3(new THREE.Vector3(x - r, y, z - r), new THREE.Vector3(x + r, y + 1, z + r)), q = (id, x, z, kind = 'thing', r) => ({ id, ent: `sensor.${id}`, kind, box: box(x, z, r) });

test('it is the nearest thing in front of one, never one behind, far away or behind a wall', () => {
  const p = { x: 0, z: 0 };   // yaw 0 looks along -z
  assert.equal(nearest([q('a', 0, -1.2), q('b', 0, -1.7)], p, 0).id, 'a'); assert.equal(nearest([q('a', 0, 1.2)], p, 0), null); assert.equal(nearest([q('a', 0, 1.2)], p, Math.PI).id, 'a');
  assert.equal(nearest([q('a', 0, -3)], p, 0), null); assert.equal(nearest([q('a', 0, -3, 'camera')], p, 0).id, 'a', 'a camera is seen from further away');
  assert.equal(nearest([q('a', 0, -1), q('b', 0.5, -1.5)], p, 0, '', (x) => x.id !== 'a').id, 'b'); assert.equal(nearest([], p, 0), null);
  assert.equal(standing(box(0, -4, 2.5), p, 0).far, 1.5, 'to the edge of a car, not to its middle');
});
test('two things side by side do not take turns', () => {
  const l = [q('a', -0.5, -1.2), q('b', 0.5, -1.2)], p = { x: 0.05, z: 0 };
  assert.equal(nearest(l, p, 0).id, 'b'); assert.equal(nearest(l, p, 0, 'a').id, 'a'); assert.equal(nearest(l, { x: 0.9, z: 0 }, 0, 'a').id, 'b');
});
test('the panel is inside the view and clear of the row, the button of a lamp and the map, on every screen', () => {
  for (const [W0, H, map] of [[390, 760, [270, 640, 386, 756]], [760, 360, [576, 172, 752, 352]], [1180, 760, [992, 572, 1172, 752]], [320, 560, [200, 440, 316, 556]]]) for (const h of [110, 170, 260]) for (const x of [-50, W0 / 3, W0 * 0.8, W0 + 90]) for (const y of [-400, 90, H / 2, H + 300]) {
    const w = 260, top = 60, pill = { l: W0 / 2 - 90, r: W0 / 2 + 90, t: H / 2 + 18, b: H / 2 + 62 }, [l, t] = putAt({ w, h, W: W0, H, top, x, y, pill, map: { l: map[0], t: map[1], r: map[2], b: map[3] } }), say = JSON.stringify({ W0, H, h, x, y, l, t });
    assert.ok(l >= 0 && l + w <= W0 && t >= top, say); if (top + 10 + h <= H / 2 - 16) assert.ok(t + h <= H / 2 - 16, 'the middle of the view is free: ' + say);
  }
});

function home(states, { allows = () => true, time = false, buttons } = {}) {
  const sent = [], menu = [], k = { _hass: { connected: true, states, callService: async (...a) => { sent.push(a.slice(0, 3)); } }, _stat: (e) => states[e], _name: (e) => e, profileAllows: allows, _menu: { openUp: (e) => menu.push(e) }, _fn: null, _data: {}, _interlockMedd() {} }; k._hassLive = k._hass;
  k._control = Object.assign(Object.create(Control.prototype), { k, waiting: new Map(), timeTravel: () => time, blocked: () => false, receipt() {} }); return { k, sent, menu, card: buttons && { buttons } };
}
const S = (state, attributes = {}) => ({ state, attributes });
test('the button is what one most likely wants, and a lock, a door and a gate ask first', () => {
  const { k, card } = home({ 'lock.a': S('locked'), 'cover.g': S('open'), 'cover.m': S('opening'), 'vacuum.r': S('docked', { supported_features: 8192 | 4 }), 'vacuum.old': S('docked', { supported_features: 0 }), 'lawn_mower.l': S('mowing', { supported_features: 7 }), 'fan.f': S('on'), 'camera.c': S('idle', { entity_picture: '/x' }), 'lock.dead': S('unavailable') }, { buttons: [{ ent: 'fan.f' }] });
  const say = (ent, kind, c) => { const a = likely(k, { ent, kind }, c); return a && [a.what, a.word]; };
  assert.deepEqual(say('lock.a', 'door'), ['menu', 'Unlock …']); assert.deepEqual(say('cover.g', 'door'), ['menu', 'Close …']); assert.equal(say('cover.m', 'door'), null); assert.equal(say('lock.dead', 'door'), null);
  assert.deepEqual(say('vacuum.r', 'robot'), ['call', 'Start']); assert.equal(say('vacuum.old', 'robot'), null); assert.deepEqual(say('lawn_mower.l', 'robot'), ['call', 'Pause']);
  assert.deepEqual(say('fan.f', 'thing', card), ['switch', 'Switch off']); assert.equal(say('fan.f', 'thing'), null); assert.deepEqual(say('camera.c', 'camera'), ['live', 'Show live']);
});
test('there is no button in another time, nor for what this screen may not control', () => {
  for (const o of [{ time: true }, { allows: () => false }]) { const { k } = home({ 'lock.a': S('locked') }, o); assert.equal(likely(k, { ent: 'lock.a', kind: 'door' }), null); }
});
test('a press sends one order, and nothing when the home has changed since the word was read', async () => {
  const states = { 'vacuum.r': S('docked', { supported_features: 8196 }), 'lock.a': S('locked') }, { k, sent, menu } = home(states), P = new WalkPanel({ k }); let looked = 0; P.show = () => {}; P.aim = () => looked++; P.el = {};
  const at = (ent, kind) => { P.q = { id: ent, ent, kind }; P.c = { act: likely(k, P.q) }; };
  at('vacuum.r', 'robot'); await P.press('act'); await P.press('act'); assert.deepEqual(sent, [['vacuum', 'start', { entity_id: 'vacuum.r' }]]); P.stop(); P.el = {};
  at('vacuum.r', 'robot'); states['vacuum.r'] = S('cleaning', { supported_features: 8196 }); await P.press('act'); assert.equal(sent.length, 1); assert.equal(looked, 1);
  at('lock.a', 'door'); await P.press('act'); assert.deepEqual(menu, ['lock.a']); assert.equal(sent.length, 1, 'a lock never moves by the press itself'); P.stop();
});
test('guests, children and a screen with less to say have no panel for what is hidden from them', () => {
  const shown = (o) => { const { k } = home({ 'lock.a': S('locked') }, o); Object.assign(k, { _pickGoal: [], _hides: o.hides || (() => false), _config: {}, shadowRoot: null }); const P = new WalkPanel({ k, panelOn: o.on !== false, p: { x: 0, z: 0 }, yaw: 0, y: 1.6 }); let got; P.el = { contains: () => false }; P.show = (x) => (got = x); P.places = () => [{ id: 'd', ent: 'lock.a', kind: 'door', box: box(0, -1), own: [] }]; P.robots = () => []; P.sees = () => true; P.aim(); return got?.id || null; };
  assert.equal(shown({}), 'd'); assert.equal(shown({ allows: () => false }), null); assert.equal(shown({ hides: () => true }), null); assert.equal(shown({ on: false }), null, 'turned off under Help');
});
