import test from "node:test";
import assert from "node:assert/strict";
const { lineOf, reachOf, slide, settle } = await import("../custom_components/windowlit/www/windowlit/fn/wall-slide.js");
// Two rooms above a hall: the walls are cut where they meet
const W = [["n1", [0, 0], [4, 0]], ["n2", [4, 0], [10, 0]], ["e1", [10, 0], [10, 4]], ["e2", [10, 4], [10, 6]], ["s", [10, 6], [0, 6]], ["w2", [0, 6], [0, 4]], ["w1", [0, 4], [0, 0]], ["m", [4, 0], [4, 4]], ["h1", [0, 4], [4, 4]], ["h2", [4, 4], [10, 4]]].map(([id, a, b]) => ({ id, a, b, t: 0.1 }));
const R = [{ id: "a", p: [[0, 0], [4, 0], [4, 4], [0, 4]] }, { id: "b", p: [[4, 0], [10, 0], [10, 4], [4, 4]] }, { id: "hall", p: [[0, 4], [10, 4], [10, 6], [0, 6]] }];
const O = [{ id: "d", wall: "h2", pos: 3, width: 0.8 }, { id: "v", wall: "n1", pos: 1, width: 1 }];
const wall = (s, id) => s.walls.find((w) => w.id === id), room = (s, id) => s.rooms.find((r) => r.id === id).p;

test("the wall between two rooms: both rooms follow, the hall keeps its shape, doors stay where they are", () => {
  const l = lineOf(W, "m"), before = JSON.stringify([W, R, O]), s = slide(l, -1, W, R, O);   // the normal points left
  assert.deepEqual([...l.ids], ["m"]); assert.deepEqual([wall(s, "m").a, wall(s, "m").b], [[5, 0], [5, 4]]);
  assert.deepEqual(room(s, "a"), [[0, 0], [5, 0], [5, 4], [0, 4]]); assert.deepEqual(room(s, "b"), [[5, 0], [10, 0], [10, 4], [5, 4]]); assert.deepEqual(room(s, "hall"), R[2].p);
  assert.equal(s.openings[0].pos, 2, "the door is still 7 m from the left"); assert.equal(s.openings[1].pos, 1); assert.equal(JSON.stringify([W, R, O]), before);
});
test("a wall that goes on moves in one piece", () => {
  const l = lineOf(W, "h1"); assert.deepEqual([...l.ids].sort(), ["h1", "h2"]);
  const s = slide(l, -1, W, R, O); assert.deepEqual([wall(s, "h2").a, wall(s, "m").b, wall(s, "w1").a, wall(s, "e2").a], [[4, 3], [4, 3], [0, 3], [10, 3]]);
  assert.deepEqual(room(s, "hall"), [[0, 3], [10, 3], [10, 6], [0, 6]]);
});
test("it stops before a room is gone and before a door has no wall", () => {
  assert.equal(slide(lineOf(W, "h1"), 9, W, R, O).d, 1.6);
  const l = lineOf(W, "m"); assert.ok(Math.abs(slide(l, -9, W, R, O).d + 2.55) < 1e-9, "the door in h2 begins 2.6 m from the wall"); assert.ok(Math.abs(slide(l, 9, W, R, O).d - 2.45) < 1e-9, "the window in n1 ends at 1.5 m");
});
test("a wall that ends in the middle of another slides along it", () => {
  const w = [{ id: "o", a: [0, 0], b: [10, 0] }, { id: "i", a: [4, 0], b: [4, 5] }], s = slide(lineOf(w, "i"), 1, w, [], []); assert.deepEqual([s.walls[0], s.walls[1].a], [w[0], [3, 0]]); assert.deepEqual(reachOf(lineOf(w, "i"), w, [], []), [-Infinity, Infinity]);
});
test("it rests on whole decimetres, or in line with the floor below", () => {
  const l = lineOf(W, "m"); assert.ok(Math.abs(settle(l, 0.33, []) - 0.3) < 1e-9); assert.ok(Math.abs(settle(l, 0.33, [{ a: [3.57, 0], b: [3.57, 4] }]) - 0.43) < 1e-9); assert.ok(Math.abs(settle(l, 0.33, [{ a: [0, 3], b: [9, 3] }]) - 0.3) < 1e-9);
});
test("a slanted wall keeps its slant", () => {
  const w = [{ id: "x", a: [0, 0], b: [3, 4] }], s = slide(lineOf(w, "x"), 1, w, [], []); assert.deepEqual([s.walls[0].a, s.walls[0].b], [[-0.8, 0.6], [2.2, 4.6]]);
});
