/* What hangs from a high ceiling belongs to the room it hangs in. A thing may stand a little below its floor, as on a stair, but a lamp a hand's breadth under the ceiling is not in the room above. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { TYPES, drawn, lampHome, sources } from './lamp-home.mjs';

const W = '../custom_components/windowlit/www/windowlit/fn/';
const { planForm } = await import(W + 'planbuild-format.js'), { planMode } = await import(W + 'planbuild.js'), { furnitureOf } = await import(W + 'kit.js'), { default: furnish } = await import(W + 'furnish-module.js'), { roomAt } = await import(W + 'room-at.js');
const R = [[0, 0], [8, 0], [8, 6], [0, 6]], HIGH = [[2.4, 2.35], [2.7, 2.2], [2.7, 2.5], [2.7, 2.6], [2.7, 2.65], [3, 2.9], [4, 3.5], [4, 3.95]], KIND = ['pendant', 'ceilingLamp', 'chandelier', 'recessedSpot', 'lm_panel', 'lm_spot', 'smokeAlarm', 'ceilingFan', 'sofa'];
/* The floors are over apart, and the rooms have a ceiling of their own at ceil. */
const plan = (over, ceil, storeys, items = {}, cellar = 0) => planForm({ v: 1, roof: 'flat', storeys, bodyList: [{ id: 'k1', storeys, ceilHeight: over - 0.3, floor: cellar, roof: { form: 'flat' } }], wallList: [...Array(storeys).keys()].flatMap((s) => R.map((a, i) => ({ id: `w${s}${i}`, storey: s, a, b: R[(i + 1) % 4], t: 0.2 }))), room: [...Array(storeys).keys()].map((s) => ({ id: 'r' + s, nameLabel: 'R' + s, storey: s, p: R, ceilHeight: ceil })), items });
/** The house with its floors as far apart as asked: { data, at }. */
async function home(over, ceil, storeys, items, cellar) { const p = plan(over, ceil, storeys, {}, cellar), { dx, dz } = planMode(p), bare = await drawn(p), floor = bare.room.map((r) => r.y || 0); return { floor, at: (x, z) => ({ x: x + dx, z: z + dz }), data: items ? await drawn(plan(over, ceil, storeys, items(floor, (x, z) => ({ x: x + dx, z: z + dz })), cellar)) : bare }; }
const thing = (type, floor, ceil, at) => ({ type, nameLabel: type, ...at, y: Math.round((floor + (TYPES[type].modeKey === 'floor' || TYPES[type].modeKey === 'roof' && TYPES[type].upDrawn === undefined ? 0 : ceil - TYPES[type].m[2] / 100)) * 1000) / 1000, aimDir: 0, m: [...TYPES[type].m], f: [...TYPES[type].f] });
function tools(k, layer) {
  Object.assign(k, { _isLast: () => false, _collisionText: () => '', _collisionStart() {}, _undoNote() {}, _lampMove: true });
  const m = Object.assign(Object.create(furnish), { k, turnedOn: true, draft: null, saving: false, catalog: {}, layer: () => layer, notify() {}, draw() {}, showRatio() {}, clearRatio() {}, saveStart() {}, rebuild: async () => {}, panel: { querySelector: () => null }, furnish: { begin() {}, drawBars() {} } });
  m.write = async (change) => { change(layer); }; k._fmActive = m; m.held = new WeakMap(); k._heldStorey = () => m.heldStorey(); return m;
}

test('nothing that hangs is taken for a thing upstairs, and what stands on a stair still is', () => {
  const box = [0, 0, 8, 6];
  for (const over of [2.4, 2.6, 2.7, 3, 4]) for (const ceil of [2.2, 2.4, 2.5, 2.6, 2.9, 3.5]) {
    if (ceil > over) continue; const rooms = [{ id: 'low', box, y: 0 }, { id: 'up', box, y: over, storey: 1 }];
    for (const under of [0.05, 0.1, 0.3]) assert.equal(roomAt(rooms, 2, 2, { y: ceil - under, hangs: true }).id, 'low', `${under} m under ${ceil}, floors ${over} apart`);
    assert.equal(roomAt(rooms, 2, 2, { y: over, hangs: true }).id, 'up'); assert.equal(roomAt(rooms, 2, 2, { y: over - 0.12 }).id, 'up', 'a step down');
  }
});
for (const [over, ceil] of HIGH) test(`with ${ceil} m to the ceiling and the floors ${over} m apart every kind stays on its floor when it is moved, and its light too`, async () => {
  for (const type of KIND) for (const s of [0, 1, 2]) {
    const { data, at, floor } = await home(over, ceil, 3, (F, at) => ({ fm_own1: { ...thing(type, F[s], ceil, at(2, 2)), ent: 'light.a' } })), layer = {}, own = !!TYPES[type].lm || !/Alarm|Fan|sofa/.test(type), a = await lampHome(data, { items: layer }), m = tools(a, layer), why = `${type} on floor ${s}, floors at ${floor}`;
    if (own) m.moveOwn(furnitureOf(a._data, 'fm_own1')); else { layer.fm_own1 = { ...thing(type, floor[s], ceil, at(2, 2)) }; m.openUp('fm_own1'); } assert.ok(m.draft, why); const y0 = m.draft.y; assert.equal(m.heldStorey(), s, why); Object.assign(m.draft, at(6, 4)); m.land(true); assert.equal(m.heldStorey(), s, why); await m.save();
    const [id] = Object.keys(layer), b = await lampHome(data, { items: structuredClone(layer) }), L = b._lampFm.find(([e]) => e === 'light.a')?.[1]; assert.ok(Math.abs(layer[id].y - y0) < 0.06, `${why}: ${y0} became ${layer[id].y}`);
    if (L) assert.equal(L.room?.id, 'r' + s, why); for (const q of sources(b).filter((q) => q.ent === 'light.a')) assert.ok(q.at[1] > floor[s] && q.at[1] < floor[s] + ceil + 0.01, `${why}: light at ${q.at[1]}`);
  }
});
test('in a cellar and in a home on one floor it is as before', async () => {
  for (const [n, cellar] of [[2, -2.6], [1, 0]]) { const { data, floor } = await home(2.8, 2.5, n, (F, at) => ({ fm_own1: { ...thing('ceilingLamp', F[0], 2.5, at(2, 2)), ent: 'light.a' } }), cellar), k = await lampHome(data, { items: {} }); assert.equal(k._lampFm.find(([e]) => e === 'light.a')[1].room.id, 'r0', String(floor)); }
});
