/* A side, a corner and the whole of something on the plot: what is counted in plot-shape.js. */
import test from "node:test";
import assert from "node:assert/strict";
const F = "../custom_components/windowlit/www/windowlit/fn/", S = await import(F + "plot-shape.js");
const BOX = [[0, 0], [6, 0], [6, 4], [0, 4]], L = [[0, 0], [6, 0], [6, 2], [3, 2], [3, 4], [0, 4]], froze = (p) => Object.freeze(p.map((q) => Object.freeze(q)));

test("a side moves along its normal and the sides beside it follow, whichever way round the shape is drawn and also at the last side", () => {
  const p = froze(BOX.map((q) => q.slice())), r = S.moveSide(p, 1, S.outwards(p) * 1, true); assert.deepEqual(r.p, [[0, 0], [7, 0], [7, 4], [0, 4]]); assert.deepEqual(r.edge, [0, 1, 2, 3]);
  assert.deepEqual(S.moveSide(p, 3, S.outwards(p) * 0.5, true).p, [[-0.5, 0], [6, 0], [6, 4], [-0.5, 4]]); const back = BOX.slice().reverse(); assert.deepEqual(S.moveSide(back, 0, S.outwards(back) * 1, true).p, [[0, 5], [6, 5], [6, 0], [0, 0]]);
  assert.deepEqual(S.moveSide([[0, 0], [4, 0], [6, 2], [0, 2]], 2, S.outwards(BOX) * 1, true).p, [[0, 0], [4, 0], [7, 3], [0, 3]], "a slanting side goes on in its own direction");
});
test("a side between two that go straight on becomes a part that stands out, also over the first corner", () => {
  const p = [[0, 0], [2, 0], [4, 0], [6, 0], [6, 4], [0, 4]], r = S.moveSide(p, 1, S.outwards(p) * 1, true); assert.deepEqual(r.p, [[0, 0], [2, 0], [2, -1], [4, -1], [4, 0], [6, 0], [6, 4], [0, 4]]); assert.equal(r.edge[1], 2); assert.deepEqual(r.place, [0, 1, 4, 5, 6, 7]);
  const q = [[4, 0], [6, 0], [6, 4], [0, 4], [0, 0], [2, 0]], w = S.moveSide(q, 5, S.outwards(q) * 1, true); assert.equal(w.p.length, 8); const [a, b] = S.sideAt(w.p, w.edge[5]); assert.deepEqual([a, b], [[2, -1], [4, -1]]);
});
test("what cannot be is refused: too short, turned round, across itself, too few corners, a side that is not there", () => {
  const o = S.outwards(BOX); assert.equal(S.moveSide(BOX, 1, -o * 5.95, true).why, "small"); assert.equal(S.moveSide(BOX, 1, -o * 7, true).why, "small"); assert.equal(S.moveCorner(L, 0, [5, 3], true).why, "crosses"); assert.equal(S.moveCorner(BOX, 0, [6, 0.05], true).why, "small");
  assert.equal(S.dropCorner([[0, 0], [1, 0], [1, 1]], 0, true).why, "few"); assert.equal(S.dropCorner([[0, 0], [1, 0]], 0, false).why, "few"); assert.equal(S.moveSide(BOX, 9, 1, true).why, "none"); assert.equal(S.moveSide([[0, 0], [1, 0]], 1, 1, false).why, "none"); assert.equal(S.splitSide([[0, 0], [0.1, 0]], 0, null, false).why, "small");
  const many = Array.from({ length: 64 }, (_, k) => [10 * Math.cos(k * Math.PI / 32), 10 * Math.sin(k * Math.PI / 32)]); assert.equal(S.splitSide(many, 3, null, true).why, "many");
});
test("a line: its ends move freely, a new corner, one less, a new length takes the rest of it along", () => {
  const p = [[0, 0], [4, 0], [4, 3]]; assert.deepEqual(S.moveSide(p, 0, 1, false).p, [[0, 1], [4, 1], [4, 3]]); assert.deepEqual(S.splitSide(p, 1, null, false).p, [[0, 0], [4, 0], [4, 1.5], [4, 3]]); assert.deepEqual(S.dropCorner(p, 1, false).p, [[0, 0], [4, 3]]); assert.deepEqual(S.stretch(p, 0, 5).p, [[0, 0], [5, 0], [5, 3]]); assert.deepEqual(S.moveAll(p, [1, -1]).p, [[1, -1], [5, -1], [5, 2]]);
});
test("the stairs of a deck stay where they were on the ground", () => {
  const st = { edge: 2, pos: 1, width: 1.2 }, o = S.outwards(BOX), at = (p, s) => { const [a, b] = S.sideAt(p, s.edge), d = Math.hypot(b[0] - a[0], b[1] - a[1]); return a[0] + (b[0] - a[0]) * (s.pos + s.width / 2) / d; }, was = at(BOX, st);
  for (const r of [S.moveSide(BOX, 1, o, true), S.moveSide(BOX, 3, o, true), S.moveSide(BOX, 2, o, true), S.splitSide(BOX, 2, 3, true), S.splitSide(BOX, 0, 3, true), S.dropCorner([...BOX.slice(0, 2), [6, 2], ...BOX.slice(2)], 2, true)]) { const s = r.p.length === 4 && r.place.length === 5 ? S.stairsAfter({ ...st, edge: 3 }, [...BOX.slice(0, 2), [6, 2], ...BOX.slice(2)], r) : S.stairsAfter(st, BOX, r); assert.ok(Math.abs(at(r.p, s) - was) < 0.002, JSON.stringify([r.p, s])); }
  const s = S.stairsAfter(st, BOX, S.moveSide(BOX, 1, -o * 5.2, true)); assert.equal(s.width, 0.8, "no wider than the edge"); assert.equal(S.stairsAfter(null, BOX, S.moveSide(BOX, 1, o, true)), null);
});
test("what has the same corners as the boundary goes along: the lawn, a hedge along one side, and also when a side becomes a part that stands out", () => {
  const o = S.outwards(BOX), lawn = { p: BOX.slice().reverse(), closed: true }, hedge = { p: [[6, 0], [6, 4]], closed: false }, r = S.moveSide(BOX, 1, o, true); assert.deepEqual(S.follow(BOX, r, lawn), [[0, 4], [7, 4], [7, 0], [0, 0]]); assert.deepEqual(S.follow(BOX, r, hedge), [[7, 0], [7, 4]]); assert.equal(S.follow(BOX, r, { p: [[1, 1], [2, 1], [2, 2]], closed: true }), null);
  const s = S.splitSide(BOX, 1, 2, true); assert.deepEqual(S.follow(BOX, s, hedge), [[6, 0], [6, 2], [6, 4]]); assert.equal(S.follow(BOX, s, lawn).length, 5); assert.deepEqual(S.follow(s.p, S.dropCorner(s.p, 2, true), { p: [[6, 0], [6, 2], [6, 4]], closed: false }), [[6, 0], [6, 4]]);
  const p = [[0, 0], [2, 0], [4, 0], [6, 0], [6, 4], [0, 4]]; assert.deepEqual(S.follow(p, S.moveSide(p, 1, S.outwards(p), true), { p: p.slice().reverse(), closed: true }).length, 8);
});
test("what is on the plot as shapes, with a line that ends where it begins", () => {
  const l = S.shapesOf({ plot: { p: BOX }, mark: [{ id: "m1", p: BOX }], lines: [{ id: "l1", p: [...BOX, BOX[0].slice()] }, { id: "l2", p: BOX.slice(0, 2) }], tree: [{ x: 1, z: 2 }] }); assert.deepEqual(l.map((s) => [s.kind, s.id, s.p.length, s.closed, s.loop]), [["plot", "plot", 4, true, false], ["mark", "m1", 4, true, false], ["lines", "l1", 4, true, true], ["lines", "l2", 2, false, false], ["tree", "0", 1, false, false]]); assert.deepEqual(S.shapesOf({}), []);
});
