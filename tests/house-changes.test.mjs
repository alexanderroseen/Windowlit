// A ready-made house file with its drawing: what is changed in the drawing tool is put on the file, and the rest of the file stays.
import { test } from 'node:test';
import assert from 'node:assert/strict';
const W = '../custom_components/windowlit/www/windowlit/fn/', { buildHouseEverything, planMode, normPlan } = await import(W + 'planbuild.js');
const { planForm, planToStorage } = await import(W + 'planbuild-format.js'), { drawingOf, startFrom, unchanged, withChanges, merge } = await import(W + 'house-changes.js');

const wall = (id, a, b) => ({ id, a, b, t: 0.2 });
const plan = normPlan({ use: true, origin: [3, 4], wallList: [wall('w1', [0, 0], [6, 0]), wall('w2', [6, 0], [6, 4]), wall('w3', [6, 4], [0, 4]), wall('w4', [0, 4], [0, 0])],
  room: [{ id: 'r1', nameLabel: 'Kitchen', p: [[0, 0], [6, 0], [6, 4], [0, 4]] }], openings: [{ id: 'o1', wall: 'w1', type: 'windowPane', pos: 1, width: 1, height: 1, sill: 1 }] });
const built = await buildHouseEverything(plan), copy = (v) => JSON.parse(JSON.stringify(v));
const file = { ...copy(built), drawing: planToStorage(plan), homeData: true, plants: { fern: 1 } };
file.object.push({ n: 'lamp_own', d: [] }); file.lamps = [...(file.lamps || []), { object: 'lamp_own', ent: 'light.own' }]; file.room[0].temp = 'sensor.kitchen';
const change = async (f) => { const p = copy(plan); f(p); return withChanges(file, built, await buildHouseEverything(normPlan(p))); };
const names = (d) => d.object.map((o) => o.n), object = (d, n) => d.object.find((o) => o.n === n);

test('the drawing of a file is found, and an unchanged one is the file', () => {
  const start = drawingOf(file); assert.equal(start.wallList.length, 4); assert.deepEqual(start.origin, [3, 4]);
  assert.ok(unchanged(copy(start), start)); const other = copy(start); other.room[0].nameLabel = 'Hall'; assert.ok(!unchanged(other, start));
  assert.equal(drawingOf({}), null); assert.equal(drawingOf(null), null);
});
test('a saved drawing goes before that of the file', () => {
  const saved = planForm(planToStorage(plan)), none = normPlan(null);
  assert.equal(startFrom(saved, file), saved); assert.equal(startFrom(none, file).wallList.length, 4); assert.equal(startFrom(none, {}), none); assert.equal(startFrom(null, {}), null);
});
test('a drawing with an origin keeps its place when it grows', () => {
  const p = copy(plan); assert.equal(planMode(p).dx, 3); p.wallList[1].b = [9, 4]; assert.equal(planMode(p).dx, 3); assert.equal(planMode(p).dz, 4);
  assert.deepEqual(planForm(planToStorage(plan)).origin, [3, 4]); assert.equal(normPlan({ origin: ['a', 1] }).origin, undefined);
});
test('nothing changed: every object of the file is the same', async () => { const d = await change(() => {}); assert.deepEqual(d.object, file.object); assert.deepEqual(d.lamps, file.lamps); });
test('a new deck is added and the own lamp, the sensor and the plants stay', async () => {
  const d = await change((p) => { p.deck = [{ id: 'd1', p: [[0, 5], [4, 5], [4, 7], [0, 7]], h: 0.2 }]; });
  assert.ok(names(d).some((n) => /d1/.test(n))); assert.ok(object(d, 'lamp_own')); assert.ok(d.lamps.some((l) => l.ent === 'light.own')); assert.equal(d.room[0].temp, 'sensor.kitchen'); assert.deepEqual(d.plants, { fern: 1 });
  assert.equal(object(d, 'vagg_w3'), object(file, 'vagg_w3')); for (const o of d.object) for (const { m } of o.d) assert.ok(d.material[m], m);
});
test('a new name of a room reaches the room, and its sensor stays', async () => { const d = await change((p) => { p.room[0].nameLabel = 'Hall'; }); assert.equal(d.room[0].nameLabel, 'Hall'); assert.equal(d.room[0].temp, 'sensor.kitchen'); });
test('a window that is taken away goes, and only its wall is changed', async () => {
  const d = await change((p) => { p.openings = []; }); assert.ok(!names(d).includes('fonster_o1')); assert.notDeepEqual(object(d, 'vagg_w1').d, object(file, 'vagg_w1').d); assert.equal(object(d, 'vagg_w3'), object(file, 'vagg_w3'));
});
test('a changed thing on sloping ground keeps its height there', () => {
  const o = (x, y) => ({ n: 'a', d: [{ m: 'm', p: [x, y, 0], i: [] }] }), house = (q) => ({ material: { m: {} }, object: [q] });
  assert.deepEqual(withChanges(house(o(0, -50)), house(o(0, 0)), house(o(9, 0))).object[0].d[0].p, [9, -50, 0]);
});
test('merge: lists of names, coordinates and what the file took away', () => {
  assert.deepEqual(merge(['a', 'b', 'own'], ['a', 'b'], ['a', 'c']), ['a', 'own', 'c']); assert.deepEqual(merge([[1, 1]], [[1, 2]], [[3, 4]]), [[3, 4]]);
  assert.deepEqual(merge({ own: 1 }, { gone: 1 }, { gone: 2 }), { own: 1 }); assert.deepEqual(merge([{ id: 'a', v: 1, own: 1 }], [{ id: 'a', v: 1 }], [{ id: 'a', v: 2 }, { id: 'b' }]), [{ id: 'a', v: 2, own: 1 }, { id: 'b' }]);
});
