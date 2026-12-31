/* Distances on the plot, a hedge moved inside the boundary and two decks made into one: what is counted in plot-near.js. */
import test from "node:test";
import assert from "node:assert/strict";
const F = "../custom_components/windowlit/www/windowlit/fn/", N = await import(F + "plot-near.js"), S = await import(F + "plot-shape.js"), { surface } = await import(F + "planbuild.js");
const box = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], LOT = box(-8, -8, 14, 12), H = box(0, 0, 6, 4), walls = H.map((a, i) => ({ id: "w" + i, a, b: H[(i + 1) % 4], t: 0.2 }));
const near = (a, b, what = "") => assert.ok(Math.abs(a - b) < 0.002, `${a} is not ${b} ${what}`), shape = (kind, item) => S.shapesOf({ [kind]: [{ id: "x", ...item }] })[0], hedge = (p, sort = "hedge") => shape("lines", { sort, p });
test("to the boundary and to the outside of the house, straight and at a slant", () => {
  let n = N.nearOf(shape("deck", { p: box(9, 1, 11, 3) }), LOT, walls); near(n.plot.d, 3); near(n.house.d, 2.9); assert.equal(n.over, 0); assert.deepEqual(n.plot.to[0], 14);
  n = N.nearOf(shape("deck", { p: box(9, 8, 11, 10) }), LOT, walls); near(n.house.d, 5 - 0.1); near(n.plot.d, 2);
  n = N.nearOf(shape("tree", { x: 10, z: 8 }), LOT, walls); near(n.plot.d, 4); near(n.house.d, Math.hypot(4, 4) - 0.1);
  n = N.nearOf(shape("deck", { p: box(1, 4, 5, 7) }), LOT, walls); near(n.house.d, 0); assert.equal(N.nearOf(shape("mark", { p: LOT }), LOT, walls).house, null, "the house stands on the lawn"); assert.equal(N.nearOf(shape("deck", { p: H }), null, []).plot, null);
});
test("what goes outside the boundary, and a hedge that stands half on the neighbour's side", () => {
  near(N.nearOf(shape("deck", { p: box(12, 1, 15, 3) }), LOT, walls).over, 1); near(N.nearOf(hedge([[14, -8], [14, 12]]), LOT, walls).over, 0.3); near(N.nearOf(hedge([[13.7, -8], [13.7, 12]]), LOT, walls).over, 0); near(N.nearOf(hedge([[10, -5], [10, 5]]), LOT, walls).plot.d, 3 - 0.3 + 0 * 1);
});
for (const back of [false, true]) test(`a hedge round three sides goes in by half its thickness, whichever way it is drawn (${back})`, () => {
  const p = [[-8, 12], [-8, -8], [14, -8], [14, 12]], s = hedge(back ? p.slice().reverse() : p), r = N.moveIn(s, LOT), q = back ? r.p.slice().reverse() : r.p; assert.deepEqual(q, [[-7.7, 12], [-7.7, -7.7], [13.7, -7.7], [13.7, 12]]);
  const now = { ...s, p: r.p }; assert.equal(N.moveIn(now, LOT), null, "once is enough"); assert.equal(N.nearOf(now, LOT, []).over, 0); assert.deepEqual(N.moveBack(now, LOT).p, s.p);
});
test("only what lies on the boundary is moved, also all the way round and at a slant", () => {
  assert.equal(N.moveIn(hedge([[0, 8], [6, 8]]), LOT), null); assert.deepEqual(N.moveIn(hedge([[14, 0], [14, 12], [5, 12], [5, 8]]), LOT).p, [[13.7, 0], [13.7, 11.7], [5, 11.7], [5, 8]]);
  assert.deepEqual(N.moveIn(hedge([...LOT, LOT[0]], "masonry"), LOT).p, box(-7.875, -7.875, 13.875, 11.875)); const T = [[0, 0], [10, 0], [0, 10]], r = N.moveIn(hedge([[10, 0], [0, 10]]), T); near(r.p[0][0], 10 - 0.3 * Math.SQRT1_2); near(r.p[0][1], -0.3 * Math.SQRT1_2); assert.equal(N.moveIn(shape("deck", { p: LOT }), LOT), null);
});
const A = { id: "d1", p: box(6, 0, 9, 4), h: 0.3 }, area = (p) => Math.abs(surface(p)), join = (a, b) => N.joinsOf(a, [a, b])[0];
test("decks edge to edge, on each other and round a corner become one outline, whichever way round they are drawn", () => {
  for (const turn of [(p) => p, (p) => p.slice().reverse()]) {
    const L = join(A, { id: "d2", p: turn(box(2, 4, 9, 7)), h: 0.3 }); assert.equal(L.p.length, 6); near(area(L.p), 12 + 21); assert.equal(join(A, { id: "d2", p: turn(box(6, 4, 9, 7)), h: 0.3 }).p.length, 4);
    near(area(join(A, { id: "d2", p: turn(box(5, 3, 9, 7)), h: 0.3 }).p), 12 + 16 - 3); near(area(join(A, { id: "d2", p: turn(box(8.98, 1, 11, 2)), h: 0.3 }).p), 12 + 2); const X = join({ ...A, p: box(0, 4, 9, 5) }, { id: "d2", p: turn(box(3, 0, 5, 9)) , h: 0.3 }); assert.equal(X.p.length, 12); near(area(X.p), 9 + 18 - 2);
  }
});
test("no when they are apart, meet in a corner only, lie at different heights, one is in the other, or there would be a hole", () => {
  for (const [p, h] of [[box(10, 0, 12, 4), 0.3], [box(9, 4, 12, 7), 0.3], [box(6, 4, 9, 7), 0.5], [box(7, 1, 8, 2), 0.3]]) assert.equal(join(A, { id: "d2", p, h }), undefined, JSON.stringify(p));
  const U = [[0, 0], [6, 0], [6, 6], [4, 6], [4, 2], [2, 2], [2, 6], [0, 6]]; assert.equal(N.unite(U, box(0, 5, 6, 7)), null);
});
test("the stairs stay where they are on the ground, and those of the other deck are used when they are gone", () => {
  const st = (d) => { const [a, b] = S.sideAt(d.p, d.stairs.edge), L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = (d.stairs.pos + d.stairs.width / 2) / L; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  const a = { ...A, stairs: { edge: 1, pos: 1, width: 1 } }, b = { id: "d2", h: 0.3, p: box(2, 4, 9, 7), stairs: { edge: 2, pos: 2, width: 1.2 } }; let r = join(a, b); st(r).forEach((v, k) => near(v, st(a)[k])); r = join({ ...A, stairs: { edge: 2, pos: 1, width: 1 } }, b); st(r).forEach((v, k) => near(v, st(b)[k])); assert.equal(join(A, { ...b, stairs: null }).stairs, null);
});
