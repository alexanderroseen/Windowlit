// Which room of the house a robot means: its own name first, and never every room that is called something with room.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} }); globalThis.location ??= new URL('http://localhost/');
globalThis.document ??= { createElement: () => ({ style: {}, getContext: () => null }), addEventListener() {}, documentElement: { style: {} } };
const { houseRoomFor, fitIn } = await import('../custom_components/windowlit/www/windowlit/fn/robots.js');
const R = [['Kitchen', [0, 0, 6, 4]], ['Living room', [0, 4, 6, 8]], ['Hall', [6, 0, 9, 8]], ["Children's room", [0, 0, 5, 4]], ['Dressing room', [5, 0, 6, 2]], ['Vardagsrum', [20, 0, 26, 4]], ['Kök', [30, 0, 33, 3]]].map(([nameLabel, box]) => ({ nameLabel, box }));

test('A room is the one with its name', () => {
  assert.deepEqual(houseRoomFor('Living room', R), [0, 4, 6, 8]); assert.deepEqual(houseRoomFor('living ROOM ', R), [0, 4, 6, 8]); assert.deepEqual(houseRoomFor('Living', R), [0, 4, 6, 8]);
  assert.deepEqual(houseRoomFor('Vardagsrummet', R), [20, 0, 26, 4]); assert.deepEqual(houseRoomFor('Kök', R), [30, 0, 33, 3]);
});
test('Names that say nothing give no room', () => { for (const n of ['Room', 'Room 3', 'Rum 2', '', null]) assert.equal(houseRoomFor(n, R), null, String(n)); });
test('Two rooms in one name are both meant', () => assert.deepEqual(houseRoomFor('Kitchen and hall', R), [0, 0, 9, 8]));
test('The map of a robot is fitted by the rooms of the same name', () => {
  const map = [['Kitchen', 0, 0, 6000, 4000], ['Living room', 0, 4000, 6000, 8000], ['Hall', 6000, 0, 9000, 8000]].map(([name, x0, y0, x1, y1]) => ({ name, x0, y0, x1, y1 })), fit = fitIn(map, R);
  assert.ok(fit); assert.ok(!fit.error || fit.error < 0.01, JSON.stringify(fit));
});
test('The robot of the pool is not a robot of the house, and the others still are', async () => {
  const { default: robots } = await import('../custom_components/windowlit/www/windowlit/fn/robots.js');
  const st = (entity_id) => [entity_id, { entity_id, state: 'docked', attributes: {} }], h = { states: Object.fromEntries(['vacuum.hall', 'vacuum.pool', 'lawn_mower.lawn'].map(st)), entities: {} };
  const ids = (layer, config = {}) => Object.assign(Object.create(robots), { k: { _config: config, _fmStorage: layer } }).find(h).map((r) => r.id);
  assert.deepEqual(ids({}), ['vacuum.hall', 'vacuum.pool', 'lawn_mower.lawn']);
  assert.deepEqual(ids({ fm_a: { type: 'poolRobot', ent: 'vacuum.pool' }, fm_b: { type: 'robotVacuum', ent: 'vacuum.hall' } }), ['vacuum.hall', 'lawn_mower.lawn']);
  assert.deepEqual(ids({ fm_a: { type: 'poolRobot' } }), ['vacuum.hall', 'vacuum.pool', 'lawn_mower.lawn'], 'one without a connection says nothing about any robot');
});
