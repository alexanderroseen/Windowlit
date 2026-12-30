import test from "node:test";
import assert from "node:assert/strict";
const { deckPoint, deckSides, deckStart, setDeckSide } = await import("../custom_components/windowlit/www/windowlit/fn/deck-measure.js");
const freeze = (o) => { if (o && typeof o === "object") { Object.values(o).forEach(freeze); Object.freeze(o); } return o; };
const house = (P, t) => freeze(P.map((a, i) => ({ id: "v" + i, a, b: P[(i + 1) % P.length], t }))), FOOT6 = 0.1524;
const BOX = [[0, 0], [6, 0], [6, 4.75], [0, 4.75]], near = (a, b, e = 0.0011) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`);

test("a free corner is whole decimetres or whole 6 inches out from the face of the wall, however thick it is", () => {
  for (const t of [0.1, 0.15, 0.2, 0.33]) for (const step of [0.1, FOOT6]) for (const k of [1, 5, 13, 20]) {
    const walls = house(BOX, t), out = 4.75 + t / 2 + k * step, q = deckPoint([3.02, out + 0.04], { walls, rooms: [BOX], corners: [[3, 4.75]], step }); near(q[1], out);
    near(deckPoint([-t / 2 - k * step - 0.03, 2], { walls, rooms: [BOX], step })[0], -t / 2 - k * step);   // the first corner too, and beside the house
  }
});
test("round the corner of the house each side is measured from the wall it lies outside", () => {
  const walls = house(BOX, 0.2), C = [[3, 4.75], [3, 6.85]], q = deckPoint([-2.13, 6.87], { walls, rooms: [BOX], corners: C, step: 0.1 }); assert.deepEqual(q, [-2.1, 6.85]);
  const r = deckPoint([-2.08, 1.02], { walls, rooms: [BOX], corners: [...C, q], step: 0.1 }); assert.deepEqual(r, [-2.1, 1.05]);   // whole decimetres from the corner before
  assert.deepEqual(deckStart([0.1, 1.09], walls, 0.3, (v, k) => (k ? 1.05 : NaN)), [0, 1.05]);
  assert.deepEqual(deckSides([...C, q, r, [0, 1.05], [0, 4.75]], walls).map((s) => [s.length, s.house]), [[2, false], [5.1, false], [5.8, false], [2, false], [3.7, true], [3, true]]);
});
test("a deck in the notch of an L is measured from both walls, and a wall that lies behind another part of the house is not asked", () => {
  const P = [[0, 0], [8.33, 0], [8.33, 7.1], [4.07, 7.1], [4.07, 3.41], [0, 3.41]], walls = house(P, 0.2), q = deckPoint([1.6, 5.4], { walls, rooms: [P], corners: [[4.07, 5.41]], step: 0.1 });
  near((4.07 - 0.1 - q[0]) * 10 % 1, 0, 0.02); near(q[1] - 3.51, 1.9); near(deckPoint([6, 9.3], { walls, rooms: [P], corners: [[6, 7.1]], step: 0.1 })[0], 6);
});
test("a house that is turned has the same measures, and without a house there is nothing to measure from", () => {
  const g = 0.35, turn = ([x, z]) => [x * Math.cos(g) - z * Math.sin(g), x * Math.sin(g) + z * Math.cos(g)], P = BOX.map(turn), walls = house(P, 0.2), a = turn([2, 4.75]), q = deckPoint(turn([2.03, 6.88]), { walls, rooms: [P], corners: [a], step: 0.1 }), want = turn([2, 6.85]);
  near(q[0], want[0]); near(q[1], want[1]); near(deckSides([a, q, turn([5, 6.85]), turn([5, 4.75])], walls)[0].length, 2);
  assert.equal(deckPoint([1, 1], { walls: [] }), null); assert.equal(deckPoint([1, 1], { walls: [{ id: "r", a: [0, 0], b: [4, 0], t: 0.2, arc: 90 }] }), null); assert.equal(deckStart([1, 3], house(BOX, 0.2), 0.3, (v) => v), null);
});

const W = house(BOX, 0.2), deck = freeze({ id: "d1", p: [[1, 4.75], [1, 6.85], [5, 6.85], [5, 4.75]], stairs: { edge: 1, pos: 1.4, width: 1.2 } });
test("a written side is as long as the tape says, and it is told which side moved", () => {
  const S = deckSides(deck.p, W); assert.deepEqual(S.map((s) => s.length), [2, 4, 2, 4]); assert.deepEqual(S.map((s) => s.moves), [1, 2, 1, 0]); assert.deepEqual(S.map((s) => s.house), [false, false, false, true]);
  for (let i = 0; i < 4; i++) for (const L of [0.5, 1.37, 3.28, 7.62]) { const r = setDeckSide(deck, i, L, W); assert.equal(r.ok, true); near(deckSides(r.p, W)[i].length, L); assert.equal(r.moved, S[i].moves); near(r.by, L - S[i].length); assert.equal(deckSides(r.p, W)[3].house, true); }
  assert.deepEqual(setDeckSide(deck, 0, 3, W).p, [[1, 4.75], [1, 7.85], [5, 7.85], [5, 4.75]]); assert.deepEqual(setDeckSide(deck, 2, 3, W).p, [[1, 4.75], [1, 7.85], [5, 7.85], [5, 4.75]]);
});
test("the stairs stay where they are on the ground, and on the edge", () => {
  assert.deepEqual(setDeckSide(deck, 3, 5, W).stairs, { edge: 1, pos: 2.4, width: 1.2 });   // the first corner went 1 m to the left
  assert.deepEqual(setDeckSide(deck, 1, 2, W).stairs, { edge: 1, pos: 0.8, width: 1.2 }); assert.deepEqual(setDeckSide(deck, 1, 0.9, W).stairs, { edge: 1, pos: 0, width: 0.9 }); assert.equal(setDeckSide({ ...deck, stairs: null }, 1, 2, W).stairs, null);
});
test("a corner in the middle of a straight side goes along, and a slanting side keeps its slant", () => {
  const p = [[1, 4.75], [1, 6.85], [3, 6.85], [5, 6.85], [5, 4.75]], r = setDeckSide({ p, stairs: null }, 0, 2.5, W); assert.deepEqual(r.p, [[1, 4.75], [1, 7.35], [3, 7.35], [5, 7.35], [5, 4.75]]);
  const s = setDeckSide({ p: [[1, 4.75], [1, 6.85], [4, 6.85], [5, 4.75]], stairs: null }, 0, 1, W); assert.equal(s.ok, true); near(s.p[2][1], 5.85); near((s.p[2][0] - 4) / (6.85 - 5.85), 1 / 2.1);
});
test("what cannot be done is said why, and nothing is changed", () => {
  const why = (d, i, L, walls = W) => { const r = setDeckSide(d, i, L, walls); assert.deepEqual(Object.keys(r), ["ok", "why"]); assert.equal(r.ok, false); return r.why; };
  assert.equal(why(deck, 9, 2), "none"); for (const L of [0, 0.05, 101, NaN, undefined]) assert.equal(why(deck, 0, L), "size");
  const N = house([[0, 0], [9, 0], [9, 6], [6, 6], [6, 3], [3, 3], [3, 6], [0, 6]], 0.2), between = freeze({ p: [[3, 3], [6, 3], [6, 5], [3, 5]], stairs: null }); assert.equal(why(between, 0, 4, N), "house"); assert.equal(setDeckSide(between, 1, 2.5, N).ok, true);
  const U = freeze({ p: [[0, 10], [0, 14], [6, 14], [6, 10], [4, 10], [4, 13], [2, 13], [2, 10]], stairs: null }); assert.equal(why(U, 1, 3), "small"); assert.equal(setDeckSide(U, 0, 5, W).ok, true);
  assert.ok(["small", "crosses"].includes(why(U, 0, 2)));
});
test("a thousand decks at random: the written length comes out, the others keep their direction and the same length again gives the same deck", () => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; let ok = 0;
  for (let i = 0; i < 1000; i++) {
    const t = 0.05 + rnd() * 0.4, walls = house(BOX, t), x = rnd() * 2.5, w = 1 + rnd() * 3, z = 4.75 + t / 2 + 0.5 + rnd() * 4, p = [[x, 4.75], [x, z], [x + w, z], [x + w, 4.75]].map((q) => q.map((v) => Math.round(v * 1000) / 1000)), k = Math.floor(rnd() * 4), L = 0.3 + rnd() * 6, r = setDeckSide({ p, stairs: null }, k, L, walls);
    if (!r.ok) continue; ok++; near(deckSides(r.p, walls)[k].length, L, 0.003); const back = setDeckSide(r, k, deckSides(p, walls)[k].length, walls); back.p.forEach((q, m) => { near(q[0], p[m][0], 0.003); near(q[1], p[m][1], 0.003); });
  }
  assert.ok(ok > 950, String(ok));
});
