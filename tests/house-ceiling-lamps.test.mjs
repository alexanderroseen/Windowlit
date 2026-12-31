/* The house's own lamps in the ceiling are moved the same way as those out of the catalogue: from the list under Move, Lights, with Undo, and the connection to Home Assistant follows. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { TYPES, drawn, lampHome, sources } from './lamp-home.mjs';

const W = '../custom_components/windowlit/www/windowlit/fn/';
const { planForm } = await import(W + 'planbuild-format.js'), { planMode } = await import(W + 'planbuild.js'), { movable } = await import(W + 'move-list.js'), { furnitureOf } = await import(W + 'kit.js'), { default: furnish } = await import(W + 'furnish-module.js');
const sq = (x, z, a, b) => [[x, z], [x + a, z], [x + a, z + b], [x, z + b]], R = sq(0, 0, 8, 6), CEIL = 2.4;
const HOUSE = { v: 1, roof: 'flat', storeys: 2, bodyList: [{ id: 'k1', storeys: 2, roof: { form: 'flat' } }], wallList: [0, 1].flatMap((s) => R.map((a, i) => ({ id: `w${s}${i}`, storey: s, a, b: R[(i + 1) % 4], t: 0.2 }))), room: [0, 1].map((s) => ({ id: 'r' + s, nameLabel: s ? 'Bedroom' : 'Kitchen', storey: s, p: R })) };
const { dx, dz } = planMode(HOUSE), at = (x, z) => ({ x: x + dx, z: z + dz });
/* A lamp of the house that hangs from the ceiling of its floor. Some shapes are drawn hanging from 2.5 m, the others from their own lowest point. */
const DRAWN_UP = /^(pendant|recessedSpot|recessedSpotPlate|twinSpotRail)$/;
const lamp = (type, x, z, storey, ent, nameLabel = type) => ({ type, nameLabel, ...at(x, z), y: Math.round((storey * 2.7 + (DRAWN_UP.test(type) ? 0 : CEIL - TYPES[type].m[2] / 100)) * 1000) / 1000, aimDir: 0, m: [...TYPES[type].m], f: [...TYPES[type].f], ent });
const TYPE = ['pendant', 'ceilingLamp', 'chandelier', 'recessedSpot', 'lm_spot'], LAMPS = { fm_pendant1: lamp('pendant', 2, 2, 0, 'light.kitchen', 'Over the table'), fm_ceiling1: lamp('ceilingLamp', 5, 4, 1, 'light.bedroom', 'In the bedroom') };
const house = (items = LAMPS) => drawn(planForm({ ...structuredClone(HOUSE), items: structuredClone(items) }));
const home = async (data, layer) => { const k = await lampHome(data, { items: structuredClone(layer) }); k._lampMove = true; return k; };
const things = (k) => movable(k).filter((x) => x.type === 'thing').map((x) => [x.id, x.name, x.room]).sort();
const top = (k, ent) => { const [, L] = k._lampFm.find(([e]) => e === ent); return Math.max(...L.meshes.map((m) => m.geometry.boundingBox.max.y)); };
const lit = (k, ent) => sources(k).filter((s) => s.ent === ent).map((s) => s.at);
/* The furniture tools on that home. What is saved goes to layer, what Undo needs to undo. */
function tools(k, layer) {
  const undo = [], said = [];
  Object.assign(k, { _isLast: () => false, _collisionText: () => '', _collisionStart() {}, _undoNote: (_, id, entry) => undo.push(entry) });
  const m = Object.assign(Object.create(furnish), { k, turnedOn: true, draft: null, saving: false, catalog: {}, layer: () => layer, notify: (t) => said.push(t), draw() {}, showRatio() {}, clearRatio() {}, saveStart() {}, rebuild: async () => {}, panel: { querySelector: () => null }, furnish: { begin() {}, drawBars() {} } });
  m.write = async (change) => { change(layer); }; k._fmActive = m; m.held = new WeakMap(); k._heldStorey = () => m.heldStorey();
  return { m, undo, said };
}
/* As lampThing in move-mode.js opens it. */
const open = (m, k, id) => (m.layer()[id] ? m.openUp(id) : m.moveOwn(furnitureOf(k._data, id)));
const near = (a, b, why, off = 0.03) => assert.ok(Math.abs(a - b) <= off, `${why}: ${a}, expected ${b}`);

test('every kind of lamp in the ceiling is in the list, in its room, on both floors', async () => {
  const items = Object.fromEntries(TYPE.flatMap((t, i) => [0, 1].map((s) => [`fm_own${i}${s}`, lamp(t, 1 + i, 2, s, `light.a${i}${s}`)])));
  const k = await home(await house(items), {}); assert.deepEqual(things(k), Object.keys(items).sort().map((id) => [id, items[id].type, id.endsWith('1') ? 'Bedroom' : 'Kitchen']));
  k._storey = 1; assert.equal(things(k).length, 5, 'only the floor that is shown');
});
test('a lamp of the house is moved, saved with its connection, lights the new place and comes back with Undo', async () => {
  const data = await house(), layer = {}, k = await home(data, layer), { m, undo, said } = tools(k, layer), before = lit(k, 'light.kitchen');
  open(m, k, 'fm_pendant1'); assert.ok(m.draft?.moves, said.join()); assert.equal(m.draft.ent, 'light.kitchen');
  Object.assign(m.draft, at(6, 5)); m.land(true); await m.save();
  const [[id, saved], ...rest] = Object.entries(layer); assert.equal(rest.length, 0); assert.equal(saved.replaces, 'item_pendant1'); assert.equal(saved.ent, 'light.kitchen'); assert.equal(saved.nameLabel, 'Over the table');
  near(saved.x, at(6, 5).x, 'x');
  const k2 = await home(data, layer); assert.deepEqual(things(k2), [['fm_ceiling1', 'In the bedroom', 'Bedroom'], [id, 'Over the table', 'Kitchen']]);
  const now = lit(k2, 'light.kitchen'); assert.equal(now.length, before.length); near(now[0][0] - before[0][0], 4, 'the light moved in x'); near(now[0][2] - before[0][2], 3, 'the light moved in z'); near(now[0][1], before[0][1], 'the same height', 0.08);
  assert.equal(undo.length, 1); const redo = await undo[0].restore(); assert.deepEqual(layer, {}); assert.deepEqual(lit(await home(data, layer), 'light.kitchen'), before);
  await redo.restore(true); assert.deepEqual(layer, { [id]: saved }, 'and Redo moves it again');
});
test('moved a second time it is the same thing that is saved', async () => {
  const data = await house(), layer = {}, a = await home(data, layer), A = tools(a, layer); open(A.m, a, 'fm_ceiling1'); Object.assign(A.m.draft, at(2, 2)); A.m.land(true); await A.m.save(); const [id] = Object.keys(layer);
  const b = await home(data, layer), B = tools(b, layer); open(B.m, b, id); Object.assign(B.m.draft, at(3, 5)); B.m.land(true); await B.m.save();
  assert.deepEqual(Object.keys(layer), [id]); near(layer[id].x, at(3, 5).x, 'x'); assert.equal(layer[id].ent, 'light.bedroom'); assert.equal(layer[id].replaces, 'item_ceiling1');
});
test('every kind keeps its height under the ceiling on both floors when it is moved', async () => {
  for (const type of [...TYPE, 'lm_panel', 'lm_lightBulb', 'trackRail', 'twinSpotRail', 'lightFrame', 'hangLantern', 'recessedSpotPlate']) for (const s of [0, 1]) {
    const data = await house({ fm_ownlamp1: lamp(type, 2, 2, s, 'light.a') }), layer = {}, a = await home(data, layer), { m, said } = tools(a, layer); open(m, a, 'fm_ownlamp1'); assert.ok(m.draft, type + said);
    Object.assign(m.draft, at(6, 4)); m.land(true); await m.save(); const b = await home(data, layer); near(top(b, 'light.a'), top(a, 'light.a'), `${type} on floor ${s}`, 0.06);
  }
});
const MOVED = { fm_moved1: { ...lamp('pendant', 6, 5, 0, 'light.kitchen', 'Over the table'), replaces: 'item_pendant1' } };
const one = (k, ent) => k._lampFm.filter(([e]) => e === ent).map(([, L]) => L.nameLabel);
test('the move stays when the house file is changed, also when the lamp has got another id or another place there', async () => {
  for (const [why, items] of [['the same file', LAMPS], ['another place', { ...LAMPS, fm_pendant1: lamp('pendant', 3, 3, 0, 'light.kitchen') }], ['another id', { fm_ceiling1: LAMPS.fm_ceiling1, fm_overtable1: lamp('pendant', 3, 3, 0, 'light.kitchen') }], ['another kind', { fm_newlamp1: lamp('ceilingLamp', 3, 3, 0, 'light.kitchen') }], ['gone from the file', { fm_ceiling1: LAMPS.fm_ceiling1 }]]) {
    const k = await home(await house(items), MOVED); assert.deepEqual(one(k, 'light.kitchen'), ['fm_moved1'], why); near(lit(k, 'light.kitchen')[0][0], at(6, 5).x, why);
    assert.equal(k._data.hooks.lampObject.fm_moved1, 'light.kitchen', why);
  }
});
test('two lamps with the same light: nobody can say which one was moved, so both in the new file are kept', async () => {
  const two = { fm_newone1: lamp('pendant', 2, 2, 0, 'light.kitchen'), fm_newone2: lamp('pendant', 4, 2, 0, 'light.kitchen') };
  assert.deepEqual(one(await home(await house(two), MOVED), 'light.kitchen').sort(), ['fm_moved1', 'fm_newone1', 'fm_newone2']);
  const same = { fm_pendant1: LAMPS.fm_pendant1, fm_newone2: two.fm_newone2 }; assert.deepEqual(one(await home(await house(same), MOVED), 'light.kitchen').sort(), ['fm_moved1', 'fm_newone2'], 'the one that was moved is still known by its id');
});
