/* Several walls in one step: fn/wall-many.js. Every answer is also looked through by the reader of drawings (planbuild.js), so that nothing is thrown away when it is saved. */
import test from "node:test";
import assert from "node:assert/strict";
globalThis.self ??= globalThis;
const F = "../custom_components/windowlit/www/windowlit/fn/";
const { boxOf, copy, lock, lockedHurt, mirror, move, thickness } = await import(F + "wall-many.js"), { lineOf, slide } = await import(F + "wall-slide.js"), { normPlan } = await import(F + "planbuild.js");
const wall = (id, a, b, x = {}) => ({ id, a, b, t: 0.15, storey: 0, ...x }), room = (id, p, x = {}) => ({ id, nameLabel: id, area_id: null, p, storey: 0, ...x }), box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const door = (id, w, pos, x = {}) => ({ id, wall: w, type: "door", pos, width: 0.9, height: 2, sill: 0, hingeSide: "side", out: 1, ent: null, ...x });
const freeze = (x) => { if (x && typeof x === "object") { Object.freeze(x); Object.values(x).forEach(freeze); } return x; };
// Two rooms above a hall. The outer walls are cut where the walls meet.
const HOUSE = freeze({
  walls: [wall("n1", [0, 0], [4, 0]), wall("n2", [4, 0], [10, 0]), wall("e1", [10, 0], [10, 4]), wall("e2", [10, 4], [10, 6]), wall("s", [10, 6], [0, 6]), wall("w2", [0, 6], [0, 4]), wall("w1", [0, 4], [0, 0]), wall("m", [4, 0], [4, 4]), wall("h1", [0, 4], [4, 4]), wall("h2", [4, 4], [10, 4])],
  rooms: [room("a", box(0, 0, 4, 4)), room("b", box(4, 0, 10, 4)), room("hall", box(0, 4, 10, 6))],
  openings: [door("d", "h2", 3), door("in", "m", 1, { handle: "start" }), door("v", "n1", 1.5, { type: "windowPane", sill: 0.9, height: 1.2, width: 1, hingeSide: "peak" })],
});
const LP = [[0, 0], [6, 0], [6, 3], [3, 3], [3, 7], [0, 7]];
const LHOUSE = freeze({ walls: LP.map((a, i) => wall("l" + i, a, LP[(i + 1) % 6])), rooms: [room("L", LP, { area_id: "kitchen", floors: [{ p: box(1, 1, 2, 2), mat: "tile" }] })], openings: [door("front", "l0", 1), door("back", "l3", 3)] });
const all = (s) => s.walls.map((w) => w.id), W = (s, id) => s.walls.find((w) => w.id === id), R = (s, id) => s.rooms.find((r) => r.id === id), O = (s, id) => s.openings.find((o) => o.id === id);
const spot = (s, id) => { const o = O(s, id), w = W(s, o.wall), L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]); return [0, 1].map((k) => Math.round((w.a[k] + (w.b[k] - w.a[k]) * o.pos / L) * 1000) / 1000); };
/** The point 30 cm out on the side a door opens to. */
const opensTo = (s, id) => { const o = O(s, id), w = W(s, o.wall), L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), p = spot(s, id); return [p[0] - (w.b[1] - w.a[1]) / L * o.out * 0.3, p[1] + (w.b[0] - w.a[0]) / L * o.out * 0.3]; };
const inBox = ([x, y], P) => x > Math.min(...P.map((p) => p[0])) && x < Math.max(...P.map((p) => p[0])) && y > Math.min(...P.map((p) => p[1])) && y < Math.max(...P.map((p) => p[1]));
function good(x) {
  assert.equal(x.ok, true, JSON.stringify(x).slice(0, 300)); const n = normPlan({ storeys: 2, wallList: x.walls, room: x.rooms, openings: x.openings });
  assert.deepEqual(n.wallList.map((w) => [w.id, w.a, w.b, w.t]), x.walls.map((w) => [w.id, w.a, w.b, w.t])); assert.deepEqual(n.room.map((r) => [r.id, r.p]), x.rooms.map((r) => [r.id, r.p])); assert.deepEqual(n.openings.map((o) => [o.id, o.wall, o.pos, o.out]), x.openings.map((o) => [o.id, o.wall, o.pos, o.out])); return x;
}
const refused = (x, why, more = {}) => { assert.equal(x.ok, false); assert.equal(x.why, why, JSON.stringify(x)); for (const [k, v] of Object.entries(more)) assert.deepEqual(x[k], v); };

test("five walls get another thickness in one step", () => {
  const five = ["n1", "n2", "e1", "e2", "s"], x = good(thickness(HOUSE, five, 0.3));
  assert.deepEqual(x.walls.filter((w) => w.t === 0.3).map((w) => w.id), five); assert.equal(x.walls.filter((w) => w.t === 0.15).length, 5);
  assert.equal(W(x, "m"), W(HOUSE, "m"), "the rest is the same object"); assert.deepEqual(x.rooms, HOUSE.rooms); assert.deepEqual(x.near, []); assert.equal(W(HOUSE, "n1").t, 0.15);
});
test("a thickness that leaves no floor, or is no thickness, is not set", () => {
  const s = { walls: [...HOUSE.walls], rooms: HOUSE.rooms.map((r) => (r.id === "hall" ? r : r)), openings: [] }, narrow = { walls: box(0, 0, 0.9, 3).map((a, i, P) => wall("c" + i, a, P[(i + 1) % 4])), rooms: [room("wc", box(0, 0, 0.9, 3))], openings: [] };
  refused(thickness(narrow, all(narrow), 0.9), "room", { rooms: ["wc"] }); good(thickness(narrow, all(narrow), 0.3)); for (const t of [0.04, 1.1, NaN, undefined]) refused(thickness(s, ["m"], t), "range"); refused(thickness(s, ["gone"], 0.2), "none"); refused(thickness(s, [], 0.2), "none");
});
test("a door at a corner that the thicker wall reaches in over is told", () => {
  const s = { ...HOUSE, openings: [door("d", "n1", 0.55)] }; assert.deepEqual(good(thickness(s, ["w1"], 0.3)).near, ["d"]); assert.deepEqual(good(thickness(s, ["w1"], 0.18)).near, []); assert.deepEqual(good(thickness(s, ["n1"], 0.4)).near, [], "its own wall");
});

test("one wall goes as when it is pulled", () => {
  for (const [id, d] of [["m", [1, 0]], ["h1", [0, -1]], ["n2", [0, -0.7]], ["w1", [0.5, 0]], ["s", [0, 1.23]]]) {
    const l = lineOf(HOUSE.walls, id), one = slide(l, l.n[0] * d[0] + l.n[1] * d[1], HOUSE.walls, HOUSE.rooms, HOUSE.openings), x = good(move(HOUSE, [id], d));
    assert.deepEqual(x.walls, one.walls, id); assert.deepEqual(x.rooms, one.rooms, id); assert.deepEqual(x.openings, one.openings, id);
  }
  assert.deepEqual(move(HOUSE, ["h1"], [0, -1]).followed, ["h2"]);
});
test("two walls that are not in line go in one step, the rooms follow and the doors come along", () => {
  const x = good(move(HOUSE, ["m", "h1"], [1, 0.5]));
  assert.deepEqual([W(x, "m").a, W(x, "m").b, W(x, "h1").a, W(x, "h2").b], [[5, 0], [5, 4.5], [0, 4.5], [10, 4.5]]);
  assert.deepEqual(R(x, "a").p, box(0, 0, 5, 4.5)); assert.deepEqual(R(x, "b").p, box(5, 0, 10, 4.5)); assert.deepEqual(R(x, "hall").p, box(0, 4.5, 10, 6));
  assert.deepEqual(spot(HOUSE, "in"), [4, 1]); assert.deepEqual(spot(x, "in"), [5, 1], "the door in the wall goes with it"); assert.deepEqual(spot(x, "d"), [7, 4.5], "the door in the other wall only goes down"); assert.deepEqual(spot(x, "v"), [1.5, 0], "the window stays");
});
test("a house that nothing holds goes all the way, with floors and doors, and the way back is the same drawing", () => {
  const x = good(move(LHOUSE, all(LHOUSE), [2.5, -1.25])); assert.deepEqual(R(x, "L").p, LP.map(([a, b]) => [a + 2.5, b - 1.25])); assert.deepEqual(R(x, "L").floors[0].p, box(3.5, -0.25, 4.5, 0.75)); assert.deepEqual(x.openings, LHOUSE.openings);
  const back = good(move(x, all(x), [-2.5, 1.25])); assert.deepEqual({ walls: back.walls, rooms: back.rooms, openings: back.openings }, { ...LHOUSE });
});
test("an open plan: the corners where no wall stands go along with the house", () => {
  const s = { walls: box(0, 0, 8, 5).map((a, i, P) => wall("o" + i, a, P[(i + 1) % 4])), rooms: [room("k", [[0, 0], [4, 0], [4, 3], [0, 3]]), room("l", [[4, 0], [8, 0], [8, 5], [0, 5], [0, 3], [4, 3]])], openings: [] };
  const x = good(move(s, all(s), [1, 1])); assert.deepEqual(R(x, "k").p, [[1, 1], [5, 1], [5, 4], [1, 4]]); assert.deepEqual(R(x, "l").p[5], [5, 4]); assert.deepEqual(good(mirror(s, all(s))).rooms[0].p, [[8, 0], [4, 0], [4, 3], [8, 3]]);
  assert.equal(good(copy(s, all(s), [20, 0])).madeRooms.length, 2);
});
test("what would break a room, a door or a joint is not done, and the reason is told", () => {
  refused(move(HOUSE, ["m"], [-3.7, 0]), "short", { walls: ["n1", "h1"] }); refused(move(HOUSE, ["m"], [-2.1, 0]), "opening", { openings: ["v"] }); refused(move(HOUSE, ["m"], [2.7, 0]), "opening", { openings: ["d"] }); refused(move(HOUSE, ["m"], [-8, 0]), "short");
  refused(move(HOUSE, ["m"], [0, 1]), "along"); refused(move(HOUSE, ["m"], [NaN, 1]), "range"); refused(move(HOUSE, all(HOUSE), [300, 0]), "far");
  const s = { ...HOUSE, openings: [], walls: [...HOUSE.walls, wall("u", [2, 4], [2, 6])] }; refused(move({ ...s, walls: s.walls.map((w) => (w.id === "u" ? wall("u", [4, 2], [7, 2]) : w)) }, ["h1"], [0, -2.5]), "loose", { walls: ["u"] });
  refused(move({ ...s, walls: [...HOUSE.walls, wall("post", [5, 1], [5, 3])] }, ["m"], [2, 0]), "cross", { walls: ["post"] });
  const two = { walls: [...HOUSE.walls, ...box(12, 0, 15, 3).map((a, i, P) => wall("g" + i, a, P[(i + 1) % 4]))], rooms: [...HOUSE.rooms, room("garage", box(12, 0, 15, 3))], openings: [] }, g = ["g0", "g1", "g2", "g3"];
  good(move(two, g, [1, 1])); assert.equal(move(two, g, [-4, 0]).ok, false); refused(move(two, g, [-7, 0.5]), "overlap", { rooms: ["garage", "b"] });
});
test("an L-shaped room is not pinched off", () => {
  const U = [[0, 0], [6, 0], [6, 5], [4, 5], [4, 2], [2, 2], [2, 5], [0, 5]], s = { walls: U.map((a, i) => wall("u" + i, a, U[(i + 1) % 8])), rooms: [room("U", U)], openings: [] };
  good(move(s, ["u4"], [0, -1])); refused(move(s, ["u4"], [0, -1.95]), "room", { rooms: ["U"] }); refused(move(s, ["u4"], [0, -3]), "room");
});

test("an L-shaped house is mirrored, with its doors, its floor and its area", () => {
  const x = good(mirror(LHOUSE, all(LHOUSE))); assert.deepEqual(R(x, "L").p, [[6, 0], [0, 0], [0, 3], [3, 3], [3, 7], [6, 7]]); assert.deepEqual(R(x, "L").floors[0].p, [[5, 1], [4, 1], [4, 2], [5, 2]]); assert.equal(R(x, "L").area_id, "kitchen");
  assert.deepEqual(spot(x, "front"), [5, 0]); assert.deepEqual(spot(x, "back"), [3, 6]);
  const inL = ([a, b]) => a > 0 && b > 0 && (b < 3 ? a < 6 : a > 3 && a < 6), was = ([a, b]) => inL([6 - a, b]); for (const id of ["front", "back"]) assert.equal(inL(opensTo(x, id)), was(opensTo(LHOUSE, id)), id + " opens to the same side");
  const up = good(mirror(LHOUSE, all(LHOUSE), { axis: "z" })); assert.deepEqual(R(up, "L").p, LP.map(([a, b]) => [a, 7 - b]));
  const back = good(mirror(x, all(x))); assert.deepEqual({ walls: back.walls, rooms: back.rooms, openings: back.openings }, { ...LHOUSE }, "twice is as before");
});
test("a mirrored wall inside a house takes its rooms and its door with it", () => {
  const x = good(mirror(HOUSE, ["m"], { at: 5 })); assert.deepEqual([W(x, "m").a, W(x, "m").b], [[6, 0], [6, 4]]); assert.deepEqual(R(x, "a").p, box(0, 0, 6, 4)); assert.deepEqual(R(x, "b").p, box(6, 0, 10, 4));
  assert.deepEqual(spot(x, "in"), [6, 1]); assert.equal(inBox(opensTo(HOUSE, "in"), R(HOUSE, "a").p), true); assert.equal(inBox(opensTo(x, "in"), R(x, "b").p), true, "mirrored it opens the other way"); assert.deepEqual(spot(x, "d"), spot(HOUSE, "d"));
});
test("two walls inside that change places: the rooms change places too", () => {
  const s = { walls: [wall("n", [0, 0], [10, 0]), wall("e", [10, 0], [10, 4]), wall("s", [10, 4], [0, 4]), wall("w", [0, 4], [0, 0]), wall("p", [3, 0], [3, 4]), wall("q", [5, 0], [5, 4])], rooms: [room("a", box(0, 0, 3, 4)), room("b", box(3, 0, 5, 4)), room("c", box(5, 0, 10, 4))], openings: [] };
  const x = good(mirror(s, ["p", "q"], { at: 5 })); assert.deepEqual([W(x, "p").a[0], W(x, "q").a[0]], [7, 5]); assert.deepEqual(["a", "b", "c"].map((id) => R(x, id).p[0][0] + R(x, id).p[1][0]), [17, 12, 5]);
});
test("a mirrored wall that others hold does not come loose", () => {
  refused(mirror(HOUSE, ["w1"], { at: 5 }), "loose", { walls: ["w2"] }); refused(mirror(HOUSE, ["m"], { axis: "z", at: 3 }), "loose"); refused(mirror(HOUSE, []), "none");
});

test("a copy has its own ids, doors and rooms, and leaves the first ones alone", () => {
  const x = good(copy(LHOUSE, all(LHOUSE), [10, 0], { name: (r) => r.nameLabel + " 2" })); assert.equal(x.walls.length, 12); assert.equal(new Set([...x.walls, ...x.rooms, ...x.openings].map((q) => q.id)).size, 12 + 2 + 4);
  assert.deepEqual(x.walls.slice(0, 6), LHOUSE.walls); const r = R(x, x.madeRooms[0]); assert.deepEqual([r.nameLabel, r.area_id, r.p[1]], ["L 2", null, [16, 0]]); assert.deepEqual(r.floors[0].p, box(11, 1, 12, 2)); assert.deepEqual(x.madeOpenings.map((id) => spot(x, id)), [[11, 0], [13, 6]]); assert.deepEqual(x.left, []);
});
test("a copy beside the first one shares the wall between them", () => {
  const s = { walls: box(0, 0, 4, 3).map((a, i, P) => wall("q" + i, a, P[(i + 1) % 4], { inside: [{ room: "A", colour: "#ffffff" }], locked: true })), rooms: [room("A", box(0, 0, 4, 3), { measured: [{ what: "width", m: 4 }] })], openings: [door("x", "q3", 1), door("y", "q0", 1, { ent: "binary_sensor.door" })] };
  const x = good(copy(s, all(s), [4, 0])); assert.equal(x.madeWalls.length, 3); assert.deepEqual(x.left, ["x"]); assert.deepEqual(R(x, x.madeRooms[0]).p, box(4, 0, 8, 3)); assert.equal(O(x, x.madeOpenings[0]).ent, null); assert.equal(R(x, x.madeRooms[0]).measured, undefined);
  for (const id of x.madeWalls) { assert.equal(W(x, id).locked, undefined); assert.deepEqual(W(x, id).inside, [{ room: x.madeRooms[0], colour: "#ffffff" }]); }
  const twin = good(mirror(s, all(s), { copy: true })); assert.equal(twin.madeWalls.length, 3); assert.deepEqual(R(twin, twin.madeRooms[0]).p, [[8, 0], [4, 0], [4, 3], [8, 3]]); assert.deepEqual(spot(twin, twin.madeOpenings[0]), [7, 0]);
});
test("only the stretch without a wall is built, and what stands in the way is told", () => {
  const s = { walls: [wall("k", [0, 0], [4, 0]), wall("f", [0, 2], [1.5, 2])], rooms: [], openings: [door("x", "k", 0.8), door("y", "k", 3)] }, x = good(copy(s, ["k"], [0, 2]));
  assert.deepEqual([W(x, x.madeWalls[0]).a, W(x, x.madeWalls[0]).b], [[1.5, 2], [4, 2]]); assert.deepEqual(x.madeOpenings.map((id) => spot(x, id)), [[3, 2]]); assert.deepEqual(x.left, ["x"]);
  refused(copy(LHOUSE, all(LHOUSE), [1, 1]), "overlap", { rooms: ["L", "L"] }); refused(copy(LHOUSE, all(LHOUSE), [0, 0]), "range"); refused(copy(LHOUSE, all(LHOUSE), [10, 0], { most: { walls: 11 } }), "many", { limit: "walls" }); refused(copy({ walls: [wall("k", [0, 0], [4, 0]), wall("f", [-1, 2], [5, 2])], rooms: [], openings: [] }, ["k"], [0, 2]), "covers");
});

test("a locked length is not changed by anything else, but the wall can go along whole", () => {
  const s = freeze({ ...HOUSE, ...lock(HOUSE, ["n1", "w1"]) }); assert.equal(W(s, "n1").locked, true); assert.equal(W(HOUSE, "n1").locked, undefined);
  refused(move(s, ["m"], [1, 0]), "locked", { walls: ["n1"] }); assert.equal(W(good(mirror(s, ["m"], { at: 4.5 })), "n1"), W(s, "n1"), "the mirrored wall stands on the next one"); good(move(s, ["n1"], [0, 0])); refused(move(s, ["h1"], [0, 0.5]), "locked", { walls: ["w1"] });
  good(move(s, all(s), [3, 3])); good(mirror(s, all(s))); good(thickness(s, all(s), 0.2)); const free = good(lock(s, ["n1"], false)); good(move(free, ["m"], [1, 0])); assert.equal("locked" in W(free, "n1"), false);
  const l = lineOf(s.walls, "m"); assert.deepEqual(lockedHurt(s.walls, slide(l, -1, s.walls, s.rooms, s.openings).walls), ["n1"]); assert.deepEqual(lockedHurt(s.walls, s.walls), []);
});
test("a mirrored inner wall does not stretch a locked one", () => {
  const s = { walls: [wall("n", [0, 0], [10, 0]), wall("e", [10, 0], [10, 4]), wall("s", [10, 4], [0, 4]), wall("w", [0, 4], [0, 0]), wall("m", [4, 0], [4, 4]), wall("h", [10, 2], [4, 2], { locked: true })], rooms: [], openings: [] };
  refused(mirror(s, ["m"], { at: 5 }), "locked", { walls: ["h"] }); assert.deepEqual(W(good(mirror(lock(s, ["h"], false), ["m"], { at: 5 })), "h").b, [6, 2], "free it follows");
});
test("a slanted wall keeps its slant and its length", () => {
  const P = [[0, 0], [5, 0], [7, 3], [0, 3]], s = { walls: P.map((a, i) => wall("t" + i, a, P[(i + 1) % 4])), rooms: [room("T", P)], openings: [door("x", "t1", 1.8)] };
  const x = good(move(s, ["t1"], [1, 0])), w = W(x, "t1"); assert.deepEqual([w.b[0] - w.a[0], w.b[1] - w.a[1]].map((v) => Math.round(v * 1e4) / 1e4), [2, 3]); assert.deepEqual(R(x, "T").p[1], w.a); assert.equal(O(x, "x").pos, 1.8); good(mirror(s, all(s))); good(move(s, all(s), [0.33, 0.77]));
});
test("a measure in feet, or a mirror between two centimetres, comes out in whole centimetres", () => {
  const x = good(move(HOUSE, ["m"], [0.1524, 0])); assert.deepEqual(W(x, "m").a, [4.15, 0]); assert.deepEqual(R(x, "a").p[1], [4.15, 0]); good(copy(HOUSE, all(HOUSE), [12.192, 0])); good(mirror(HOUSE, all(HOUSE), { at: 5.0033 })); good(mirror(HOUSE, all(HOUSE), { at: 5.005 }));
});
test("a copy shares nothing with what it was made from", () => {
  const s = { ...LHOUSE, walls: LHOUSE.walls.map((w) => ({ ...w, joints: { step: 0.2 } })) }, x = good(copy(s, all(s), [10, 0])); W(x, x.madeWalls[0]).joints.step = 1; R(x, x.madeRooms[0]).p[0][0] = 9; assert.equal(s.walls[0].joints.step, 0.2); assert.equal(LHOUSE.rooms[0].p[0][0], 0);
});
test("both storeys at once, and one that cannot stops the other", () => {
  const up = (x) => ({ ...x, id: "u" + x.id, storey: 1 }), s = freeze({ walls: [...LHOUSE.walls, ...LHOUSE.walls.map(up)], rooms: [...LHOUSE.rooms, ...LHOUSE.rooms.map(up)], openings: [...LHOUSE.openings, ...LHOUSE.openings.map((o) => ({ ...o, id: "u" + o.id, wall: "u" + o.wall }))] });
  const x = good(mirror(s, all(s))); assert.deepEqual(R(x, "uL").p, R(x, "L").p); const one = good(move(s, all(LHOUSE), [1, 0])); assert.equal(R(one, "uL"), R(s, "uL")); assert.deepEqual(boxOf(s, ["l0", "l3"]), [0, 0, 6, 7]);
  assert.equal(new Set(good(copy(s, all(s), [9, 0])).walls.map((w) => w.id)).size, 24); const bad = { ...s, walls: s.walls.map((w) => (w.id === "ul1" ? { ...w, locked: true } : w)) }; refused(move(bad, ["l2", "ul2"], [0, 1]), "locked", { walls: ["ul1"] });
});
test("a large drawing: a whole line of walls goes through a hundred rooms", () => {   // how long it takes depends on what else the computer does, so that is not measured here
  const walls = [], rooms = []; for (let i = 0; i < 100; i++) { const x = (i % 10) * 4, y = Math.floor(i / 10) * 4, P = box(x, y, x + 4, y + 4); rooms.push(room("r" + i, P)); walls.push(wall("a" + i, P[0], P[1]), wall("b" + i, P[3], P[0])); }
  const s = { walls, rooms, openings: [] }, x = good(move(s, walls.filter((w) => w.id.startsWith("b") && w.a[0] === 16).map((w) => w.id), [0.5, 0])); assert.equal(x.rooms.filter((r, i) => r !== rooms[i]).length, 20); assert.equal(x.walls.filter((w, i) => w !== walls[i]).length, 30);
});
