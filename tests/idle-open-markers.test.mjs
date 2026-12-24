// The screensaver points at every door and window that stands open, not only at the one its row names.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const F = '../custom_components/windowlit/www/windowlit/fn/';
const { ringFor, tagFor } = await import(F + 'idle-ring.js'), { theMode } = await import(F + 'idle-row.js'), { Says } = await import(F + 'dashboard-state.js'), THREE = await import(F + '../three.module.min.js');

const { spread } = await import(F + 'bin-markers.js');
const PLACE = { 'binary_sensor.left': { x: 0, y: 1, z: 0 }, 'binary_sensor.right': { x: 3, y: 1, z: 0 }, 'lock.car': { x: 9, y: 1, z: 0 } };
const card = () => { const c = { _config: {}, _scen: new THREE.Scene(), _data: {}, drawn: 0, _drawNow() { this.drawn++; }, _entAnchor: (e) => PLACE[e] ? { [e]: PLACE[e] } : {} }; return c; };
const marked = (k) => [...(k._binMarks ? k._binMarks.map.keys() : [])].sort();
const home = (states) => ({ language: 'en', config: { time_zone: 'Europe/Stockholm' }, locale: {}, entities: {}, devices: {}, areas: {}, services: {}, callService() {},
  states: Object.fromEntries(Object.entries(states).map(([id, [state, attributes]]) => [id, { entity_id: id, state, attributes, last_changed: '2026-12-24T08:00:00Z', last_updated: '2026-12-24T08:00:00Z' }])) });
const WINDOW = (state, name) => [state, { device_class: 'window', friendly_name: name }];
const row = (states) => { const h = home(states); return theMode({ k: { _hass: h, _config: {}, _fn: null }, cctvList: [], say: new Says().take(h) }); };

test('two open windows are both marked, and a closed one loses its mark', () => {
  const k = card();
  ringFor(k, ['binary_sensor.left', 'binary_sensor.right']); assert.deepEqual(marked(k), ['ring:binary_sensor.left', 'ring:binary_sensor.right']);
  const drawn = k.drawn; ringFor(k, ['binary_sensor.right', 'binary_sensor.left']); assert.equal(k.drawn, drawn);
  ringFor(k, ['binary_sensor.right']); assert.deepEqual(marked(k), ['ring:binary_sensor.right']);
  ringFor(k, ''); assert.deepEqual(marked(k), []);
});
test('one without a place does not stop the other, and is marked when it gets its place', () => {
  const k = card(); ringFor(k, ['binary_sensor.new', 'binary_sensor.left']); assert.deepEqual(marked(k), ['ring:binary_sensor.left']);
  PLACE['binary_sensor.new'] = { x: 5, y: 1, z: 0 }; ringFor(k, ['binary_sensor.new', 'binary_sensor.left']); assert.equal(marked(k).length, 2); delete PLACE['binary_sensor.new'];
});
test('marks turned off: nothing is marked; a new scene is marked again', () => {
  const k = card(); k._config.vila_ring = false; ringFor(k, ['binary_sensor.left']); assert.deepEqual(marked(k), []);
  k._config = {}; ringFor(k, ['binary_sensor.left']); k._scen = new THREE.Scene(); ringFor(k, ['binary_sensor.left']); assert.equal(k._binMarks.scene, k._scen); assert.equal(marked(k).length, 1);
});
test('the row gives every open window, also when an unlocked lock is named first', () => {
  const both = { 'binary_sensor.left': WINDOW('on', 'Left window'), 'binary_sensor.right': WINDOW('on', 'Right window'), 'binary_sensor.third': WINDOW('off', 'Third window') };
  assert.deepEqual([...row(both).ents].sort(), ['binary_sensor.left', 'binary_sensor.right']);
  const m = row({ ...both, 'lock.car': ['unlocked', { friendly_name: 'Car' }] });
  assert.equal(m.ent, 'lock.car'); assert.deepEqual([...m.ents].sort(), ['binary_sensor.left', 'binary_sensor.right', 'lock.car']);
});
test('the tag says what is wrong in a word; an alarm keeps the arrow', () => {
  const h = home({ 'binary_sensor.w': WINDOW('on', 'W'), 'binary_sensor.d': ['on', { device_class: 'door' }], 'lock.a': ['unlocked', {}], 'lock.b': ['jammed', {}], 'cover.g': ['open', { device_class: 'garage' }], 'binary_sensor.s': ['on', { device_class: 'smoke' }] });
  assert.deepEqual(['binary_sensor.w', 'binary_sensor.d', 'lock.a', 'lock.b', 'cover.g', 'binary_sensor.s', 'lock.gone'].map((e) => tagFor(h, e)), ['Window open', 'Open', 'Unlocked', 'Jammed', 'Open', '', '']);
});
test('a tag follows its lock from unlocked to jammed', () => {
  const at = (state) => home({ 'lock.car': [state, {}] }), k = card(), ctx = new Proxy({}, { get: (_, n) => n === 'measureText' ? () => ({ width: 90 }) : () => {}, set: () => true });
  globalThis.document ??= {}; document.body ??= {}; document.createElement = () => ({ getContext: () => ctx }); globalThis.getComputedStyle = () => ({ fontFamily: 'x' });
  k._hass = at('unlocked'); ringFor(k, 'lock.car'); assert.equal(k._binMarks.map.get('ring:lock.car').label.title, 'Unlocked');
  k._hass = at('jammed'); ringFor(k, 'lock.car'); assert.equal(k._binMarks.map.get('ring:lock.car').label.title, 'Jammed');
});
test('before the shared sentence is there: the open ones, not a sensor that does not answer', () => {
  const h = home({ 'binary_sensor.left': WINDOW('on', 'Left'), 'binary_sensor.right': WINDOW('on', 'Right'), 'binary_sensor.mail': ['unavailable', { device_class: 'door' }] });
  const poster = Object.keys(h.states).map((ent) => ({ type: 'windowPane', ent, heading: ent, modeKey: 'Open', important: true }));
  const m = theMode({ k: { _hass: h, _config: { vila_isOpen: true }, _fn: { activeOnes: new Map([['everythingOk', { poster }]]) } }, cctvList: [], say: null });
  assert.deepEqual(m.ents, ['binary_sensor.left', 'binary_sensor.right']);
});
test('tags that would cover each other step up, the others stay', () => {
  assert.deepEqual(spread([{ x: 0, y: 0, w: 2 }, { x: 5, y: 0, w: 2 }]), [0, 0]);
  const free = (tags) => { const l = spread(tags), p = tags.map((t, i) => ({ ...t, y: t.y + l[i] })); return l.every((x) => x >= 0) && p.every((a, i) => p.every((b, j) => i === j || Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) >= 1.239)); };
  assert.ok(free([{ x: 0, y: 0.5, w: 2 }, { x: 1.7, y: 0, w: 2 }])); assert.equal(spread([{ x: 0, y: 0.5, w: 2 }, { x: 1.7, y: 0, w: 2 }])[1], 0);
  assert.ok(free([{ x: 0, y: 0, w: 2 }, { x: 1, y: 0.2, w: 2 }, { x: 0.5, y: 1.3, w: 3 }, { x: 1.5, y: 0.1, w: 2 }]));
});
