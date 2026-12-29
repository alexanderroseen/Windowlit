/* The first corner closes a half-drawn room or floor part wherever it stands, and a tree gets its lamps in the drawing tool. */
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis; globalThis.location ??= { search: '' };
const F = '../custom_components/windowlit/www/windowlit/fn/';
const { default: planner } = await import(F + 'drawer.js'), { greeneryMethods } = await import(F + 'drawer-green.js');
const { planForm, planToStorage } = await import(F + 'planbuild-format.js');
const proto = planner.prototype || Object.getPrototypeOf(planner);

const drawing = (over = {}) => ({ __proto__: over.proto || {}, tools: 'room', roomP: [[3.27, 1.91], [4.13, 1.88], [4.4, 2.6]], view: { s: 50 }, finger: false, corner: () => [], vg: () => [], toSk: ([x, y]) => [x * 50, y * 50], toV: (x, y) => [x / 50, y / 50], ...over });
const snapOf = () => { for (const o of [planner, planner.methods, proto]) if (o && typeof o.snap === 'function') return o; return null; };

test('a tap on the first corner is that corner, off the grid and at any angle', () => {
  const o = snapOf(); assert.ok(o, 'the snapping is reachable');
  const me = drawing(); for (const k of ['snap', 'whenCorner', 'reach', 'toWall', 'align']) me[k] = o[k];
  const [x, y] = me.toSk(me.roomP[0]);
  assert.deepEqual(me.snap(x, y, me.roomP.at(-1)).p, [3.27, 1.91]);
  assert.deepEqual(me.snap(x + 9, y - 6, me.roomP.at(-1)).p, [3.27, 1.91]);
  assert.notDeepEqual(me.snap(x + 40, y, me.roomP.at(-1)).p, [3.27, 1.91], 'not from afar');
  me.finger = true; assert.deepEqual(me.snap(x + 20, y, me.roomP.at(-1)).p, [3.27, 1.91], 'a finger reaches further');
  me.finger = false; me.roomP.length = 2; assert.notDeepEqual(me.snap(x, y, me.roomP.at(-1)).p, [3.27, 1.91], 'two corners do not make a room');
  me.roomP.push([4.4, 2.6]); me.tools = 'wall'; assert.notDeepEqual(me.snap(x, y, me.roomP.at(-1)).p, [3.27, 1.91]);
  me.tools = 'room'; me.corner = () => [[3.35, 1.91]]; assert.deepEqual(me.snap(3.35 * 50, y, null).p, [3.35, 1.91], 'the corner of a wall that is nearer wins');
});

test('a part of a floor can be a strip in a doorway, a room can not', () => {
  const strip = '4.69; 5.35\n6.16; 5.35\n6.16; 5.42\n4.69; 5.42', o = snapOf();
  assert.equal(o.readCorner(strip), null); assert.deepEqual(o.readCorner(strip, 0.01)[2], [6.16, 5.42]); assert.equal(o.readCorner('0; 0\n0.1; 0\n0.1; 0.05', 0.01), null);
});

test('a tree: a lamp is added, shown by name, taken away, and kept in the file', () => {
  const t = { species: 'spruce', x: 1, z: 1, h: 9 }, said = [], me = Object.assign(Object.create(greeneryMethods), { plan: { tree: [t] }, k: { _hass: { states: { 'light.spot': { attributes: { friendly_name: 'Spot <1>' } }, 'light.b': { attributes: {} } } } }, fold: () => '', before() {}, outdoorNewItem() {}, notify: (s) => said.push(s), drawSide() {} });
  assert.match(me.greeneryList(''), /<label for="rtug-tl-0">Lamp at the tree/);
  me.greeneryOthers('gtl', '0', { value: 'light.spot' }); me.greeneryOthers('gtl', '0', { value: 'light.spot' }); me.greeneryOthers('gtl', '0', { value: '' }); assert.deepEqual(t.lamps, ['light.spot']);
  const html = me.greeneryList(''); assert.match(html, /gtlbort:0\.0">Remove Spot &lt;1&gt;/); assert.match(html, /One more lamp/); assert.doesNotMatch(html.match(/<select id="rtug-tl-0"[\s\S]*?<\/select>/)[0], /light\.spot/);
  const file = planToStorage(planForm({ v: 2, use: true, name: 'T', walls: [], rooms: [], openings: [], trees: [{ species: 'spruce', x: 1, z: 1, h: 9, lights: ['light.spot'] }] }));
  assert.deepEqual(file.trees[0].lights, ['light.spot']);
  t.lamps = Array.from({ length: 8 }, (_, i) => 'light.l' + i); assert.doesNotMatch(me.greeneryList(''), /rtug-tl-0/, 'eight at most');
  me.greeneryClick('gtlbort', '0.3'); assert.equal(t.lamps.length, 7); assert.ok(!t.lamps.includes('light.l3')); assert.equal(said.length, 1);
});

test('a tree can be one of the home\'s own plants, and only one tree can be it', () => {
  const plants = [{ id: 'V062', type: 'Spruce', nameLabel: 'by the gate' }, { id: 'V063', nameLabel: 'Rowan <2>' }, { id: 'V064' }], trees = [{ species: 'spruce', x: 1, z: 1, h: 9, ent: 'V062' }, { species: 'rowan', x: 4, z: 1, h: 5 }];
  const me = Object.assign(Object.create(greeneryMethods), { plan: { tree: trees }, k: { _alwaysReg: { plants }, _hass: { states: { 'sensor.soil_rowan': { attributes: { friendly_name: 'Rowan soil', device_class: 'moisture' } } } } }, fold: () => '', before() {}, outdoorNewItem() {}, notify() {}, drawSide() {} });
  const one = me.treePlant(trees[0], 0), two = me.treePlant(trees[1], 1); assert.match(one, /value="V062" selected>Spruce by the gate</); assert.match(two, /value="" selected>Not chosen</);
  assert.ok(!two.includes('V062'), 'taken by the other tree'); assert.match(two, /Rowan &lt;2>|Rowan &lt;2&gt;/); assert.match(two, />V064</); assert.match(two, /value="sensor.soil_rowan"/); assert.match(two, /The plant, or a sensor in the soil/);
  me.greeneryOthers('gte', '1', { value: 'V063' }); assert.equal(trees[1].ent, 'V063'); me.greeneryOthers('gte', '1', { value: '' }); assert.equal(trees[1].ent, null);
  me.k._alwaysReg = { plants: [] }; assert.match(me.treePlant({ ent: 'sensor.gone' }, 1), /Plant sensor<select[^>]*>.*No sensor.*value="sensor.gone" selected/);
});
test('the plant of a tree is kept in the drawing and reaches the 3D view; what is no name of anything is left out', async () => {
  const { normPlan, buildHouseEverything } = await import(F + 'planbuild.js'), tree = (ent) => ({ species: 'birch', x: 9, z: 9, h: 6, ...(ent == null ? {} : { ent }) });
  const p = normPlan({ use: true, wallList: [[0, 0, 5, 0], [5, 0, 5, 4], [5, 4, 0, 4], [0, 4, 0, 0]].map(([a, b, c, d]) => ({ a: [a, b], b: [c, d], t: 0.2 })), room: [{ nameLabel: 'Room', p: [[0, 0], [5, 0], [5, 4], [0, 4]] }], tree: [tree('V062'), tree('sensor.soil'), tree('light.x'), tree('<b>'), tree(7), tree()] });
  for (const q of [p, normPlan(planForm(planToStorage(p)))]) assert.deepEqual((await buildHouseEverything(q)).tree.map((t) => t.plantItem), ['V062', 'sensor.soil', undefined, undefined, undefined, undefined]);
});
test('Show full drawing shows the house, and on The plot everything out to the boundary, also a large one', () => {
  const o = snapOf(), plan = { wallList: [{ a: [0, 0], b: [12, 0] }, { a: [12, 0], b: [12, 8] }], room: [], plot: { p: [[-40, -30], [90, -30], [90, 60], [-40, 60]] }, deck: [{ p: [[0, 8], [6, 8], [6, 12]] }], mark: [] };
  const seen = (krMode) => { const me = { plan, krMode, cv: {}, ul: () => null, size: () => ({ w: 400, h: 500, d: 1 }), adapt: o.adapt, toSk: o.toSk }; me.adapt(); return (q) => { const [x, y] = me.toSk(q); return x >= 0 && x <= 400 && y >= 0 && y <= 500; }; };
  const house = seen(''), plot = seen('plot'); assert.ok(house([0, 0]) && house([12, 8])); assert.ok(!house([-40, -30]), 'the house fills the picture'); for (const q of plan.plot.p) assert.ok(plot(q), String(q));
});
