/* What is different between two drawings, in words. What the drawing tool itself does with it is tried in drawer-told.test.mjs. */
import test from "node:test";
import assert from "node:assert/strict";
globalThis.self ??= globalThis;
const { difference } = await import("../custom_components/windowlit/www/windowlit/fn/plan-diff.js");
const wall = (id, a, b, x = {}) => ({ id, a, b, t: 0.1, storey: 0, ...x }), clone = (p) => JSON.parse(JSON.stringify(p));
const PLAN = { storeys: 1, ceilHeight: 2.5, north: 0, roof: "flat", building: { type: "villa" }, bodyList: [{ id: "k1" }], plot: null, tree: [], openings: [{ id: "d", wall: "m", type: "door", pos: 1, width: 0.9, height: 2.1, sill: 0, out: 1 }, { id: "f", wall: "a", type: "windowPane", pos: 1, width: 1, height: 1.2, sill: 0.9 }],
  wallList: [wall("a", [0, 0], [6, 0]), wall("b", [6, 0], [6, 4]), wall("c", [6, 4], [0, 4]), wall("d", [0, 4], [0, 0]), wall("m", [3, 0], [3, 4])], room: [{ id: "r1", nameLabel: "Hall", p: [[0, 0], [3, 0], [3, 4], [0, 4]] }, { id: "r2", nameLabel: "Kitchen", p: [[3, 0], [6, 0], [6, 4], [3, 4]] }] };
const by = (f) => { const was = clone(PLAN), now = clone(PLAN); f(now); const a = JSON.stringify(was), b = JSON.stringify(now), d = difference(was, now); assert.equal(JSON.stringify(was), a); assert.equal(JSON.stringify(now), b); return d; };
const w = (p, id) => p.wallList.find((x) => x.id === id);

/** Both ways: what Undo tells and the same change made backwards. */
const CASES = [
  ["nothing", () => {}, null],
  ["a wall between two rooms, that both rooms and the walls beside it follow", (p) => { w(p, "m").a = [3.3, 0]; w(p, "m").b = [3.3, 4]; p.room[0].p = [[0, 0], [3.3, 0], [3.3, 4], [0, 4]]; p.room[1].p = [[3.3, 0], [6, 0], [6, 4], [3.3, 4]]; }, "wall 5 moved 30 cm", ["wall m"]],
  ["an outer wall, that makes two others longer", (p) => { w(p, "b").a = [6.05, 0]; w(p, "b").b = [6.05, 4]; w(p, "a").b = [6.05, 0]; w(p, "c").a = [6.05, 4]; }, "wall 2 moved 5 cm", ["wall b"]],
  ["one end along the wall", (p) => { w(p, "m").b = [3, 3]; }, "wall 5 1.00 m shorter", ["wall m"]],
  ["two walls and a door", (p) => { w(p, "m").t = 0.2; p.openings[0].width = 0.8; }, "the thickness of wall 5 from 10 cm to 20 cm, the width of door 1 from 0.90 m to 0.80 m", ["wall m", "opening d"]],
  ["a wall goes, and its door with it", (p) => { p.wallList.pop(); p.openings.shift(); }, "wall 5 removed with a door or window", ["wall m"]],
  ["a room in two", (p) => { p.room[0].p = [[0, 0], [3, 0], [3, 2], [0, 2]]; p.room.push({ id: "r3", nameLabel: "Bath", p: [[0, 2], [3, 2], [3, 4], [0, 4]] }); p.wallList.push(wall("n", [0, 2], [3, 2])); }, "the room Hall split into 2 rooms", ["room r1", "room r3"]],
  ["a millimetre of rounding", (p) => { w(p, "m").a = [3.002, 0]; }, "the drawing changed", []],
  ["a floor with what is on it", (p) => { p.storeys = 2; p.wallList.push(wall("u", [0, 0], [6, 0], { storey: 1 })); p.room.push({ id: "u1", nameLabel: "Attic", storey: 1, p: PLAN.room[0].p }); }, "a floor added", []],
  ["much at once", (p) => { p.north = 10; p.ceilHeight = 2.4; p.roof = "gable"; p.nameLabel = "Cabin"; }, "the home named Cabin, the ceiling height from 2.50 m to 2.40 m and 2 more", []],
];
for (const [name, act, text, at = []] of CASES) test(name, () => { const d = by(act); assert.equal(d?.text ?? null, text); assert.deepEqual((d?.at || []).map((x) => `${x.type} ${x.id}`), at); });

test("the name of a door comes from the home, and stands as it should inside a sentence", () => {
  const now = clone(PLAN); now.openings[0].type = "slidingDoor"; assert.equal(difference(PLAN, now, { nameOf: () => "Door to Hall", kindOf: () => "Sliding door" }).text, "door to Hall became sliding door"); const other = clone(PLAN); other.openings[0].out = -1; assert.equal(difference(PLAN, other, { nameOf: () => "TV door" }).text, "TV door opens the other way");
});
