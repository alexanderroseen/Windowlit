import test from "node:test";
import assert from "node:assert/strict";
const F = "../custom_components/windowlit/www/windowlit/fn/";
const M = await import(F + "measure-check.js"), { insideSize } = await import(F + "room-inside.js"), { normPlan } = await import(F + "planbuild.js"), { planForm, planToStorage } = await import(F + "planbuild-format.js");
const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], walls = (P, t = 0.15, pre = "w") => P.map((a, i) => ({ id: pre + i, a, b: P[(i + 1) % P.length], t }));
const near = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
/** A room with measures written as { width, depth, "0-2": … }. */
const room = (p, got = {}, id = "r1", more = {}) => { const r = { id, nameLabel: id, p, ...more }; for (const [k, m] of Object.entries(got)) r.measured = M.withMeasure(r, k.includes("-") ? k.split("-").map(Number) : k, m); return r; };
const verdict = (p, got, W = walls(p)) => M.checkRoom(room(p, got), W).verdict;
const P = box(0, 0, 4.2, 3.6);   // 4.05 × 3.45 inside, 5.320 across

test("a room that is drawn 4 cm too wide says so", () => {
  const Q = box(0, 0, 4.24, 3.6), c = M.checkRoom(room(Q, { width: 4.05, depth: 3.45 }), walls(Q));
  assert.deepEqual(c.items, [{ what: "width", m: 4.05, drawn: 4.09, ok: false, cm: 4, way: "wide" }, { what: "depth", m: 3.45, drawn: 3.45, ok: true, cm: 0, way: "" }]);
  const one = (p, what, m) => { const x = M.checkRoom(room(p, { [what]: m }), walls(p)).items[0]; return [x.cm, x.way]; };
  assert.deepEqual(one(P, "width", 4.09), [4, "narrow"]); assert.deepEqual(one(P, "depth", 3.41), [4, "deep"]); assert.deepEqual(one(P, "depth", 3.49), [4, "shallow"]);
  assert.deepEqual(one(P, "0-2", 5.28), [4, "long"]); assert.deepEqual(one(P, "1-3", 5.36), [4, "short"]);
});
test("the width and the depth are the ones in the fields of the drawing tool, however the room was drawn", () => {
  for (let k = 0; k < 4; k++) for (const back of [false, true]) {
    let Q = [...P.slice(k), ...P.slice(0, k)]; if (back) Q = Q.reverse(); const W = walls(Q), z = insideSize(Q, W);
    near(M.drawnLength(room(Q), W, "width"), z.width); near(M.drawnLength(room(Q), W, "depth"), z.depth); near(M.drawnLength(room(Q), W, [0, 2]), 5.32, 1e-3);
  }
});
test("one centimetre is not a fault, two are, and a long wall may differ a little more", () => {
  const off = (m) => M.checkRoom(room(P, { width: m }), walls(P)).items[0].ok;
  assert.ok(off(4.06) && off(4.04) && off(4.05)); assert.ok(!off(4.07) && !off(4.03)); near(M.limitOf(4), 0.014); near(M.limitOf(10), 0.02);
});
test("walls of different thickness: from face to face, not from the middle", () => {
  const W = walls(P); W[1].t = 0.35; W[0].t = 0.1; const c = M.checkRoom(room(P, { width: 3.95, depth: 3.475, "0-2": Math.hypot(3.95, 3.475) }), W);
  assert.deepEqual(c.items.map((x) => x.ok), [true, true, true]); assert.equal(c.verdict.state, "agree");
  assert.deepEqual(M.checkRoom(room(P, { width: 4.05 }), W).items[0], { what: "width", m: 4.05, drawn: 3.95, ok: false, cm: 10, way: "narrow" });
  const cut = [{ id: "a", a: [0, 0], b: [2, 0], t: 0.15 }, { id: "b", a: [2, 0], b: [4.2, 0], t: 0.15 }, ...walls(P).slice(1)], T = [P[0], [2, 0], ...P.slice(1)];
  assert.equal(M.drawnLength(room(T), cut, "width"), 4.05); assert.equal(M.cornerList(room(T), cut).length, 4, "where another wall meets it is no corner");
});
test("a square room: the measures agree, and one alone has nothing to agree with", () => {
  assert.equal(verdict(P, {}).state, "none"); assert.equal(verdict(P, { width: 4.05 }).state, "open"); assert.equal(verdict(P, { width: 4.05, depth: 3.45 }).state, "open");
  assert.equal(verdict(P, { width: 4.05, depth: 3.45, "0-2": 5.32 }).state, "agree"); assert.equal(verdict(P, { width: 4.05, depth: 3.45, "0-2": 5.33, "1-3": 5.31 }).state, "agree");
  assert.equal(verdict(P, { width: 4.5, depth: 3.8, "0-2": Math.hypot(4.5, 3.8) }).state, "agree", "the measures agree with each other, though the drawing is wrong");
});
/** The lengths across a room of 4.05 × 3.45 that leans g degrees. */
const lean = (g) => { const v = Math.sin(g * Math.PI / 180) * 2 * 4.05 * 3.45, s = 4.05 ** 2 + 3.45 ** 2, cm = (x) => Math.round(x * 100) / 100; return [cm(Math.sqrt(s + v)), cm(Math.sqrt(s - v))]; };
test("a room that leans: both diagonals show it, and by how much", () => {
  for (const g of [1.5, 3, 8, -2]) {
    const [a, b] = lean(g), v = verdict(P, { width: 4.05, depth: 3.45, "0-2": a, "1-3": b });
    assert.equal(v.state, "crooked", g + "°"); assert.equal(v.corner.drawn, 90); near(Math.abs(v.corner.angle - 90), Math.abs(g), 0.25); assert.equal(v.suspects, undefined);
  }
  const [a, b] = lean(2), v = verdict([...P].reverse(), { width: 4.05, depth: 3.45, "0-2": a, "1-3": b }); assert.equal(v.state, "crooked", "drawn the other way round");
});
test("the angle belongs to the corner that is named", () => {
  const [a, b] = lean(3), v = verdict(P, { width: 4.05, depth: 3.45, "0-2": a, "1-3": b }), wide = [1, 3].includes(v.corner.i);   // A–C is the long way, so the corners B and D are open
  assert.equal(v.corner.angle > 90, wide, JSON.stringify(v.corner)); assert.equal(v.corner.name, "ABCD"[v.corner.i]);
});
test("one diagonal cannot tell a room that leans from a wrong measure: it asks for the other one", () => {
  const [a, b] = lean(1.5), v = verdict(P, { width: 4.05, depth: 3.45, "0-2": a }); assert.equal(v.state, "unsure"); assert.deepEqual(v.next, [1, 3]); assert.equal(v.suspects.length, 3);
  assert.equal(verdict(P, { width: 4.05, depth: 3.45, "0-2": a, "1-3": b }).state, "crooked");
  const wrong = verdict(P, { width: 4.05, depth: 3.45, "0-2": a, "1-3": 5.32 }); assert.notEqual(wrong.state, "crooked"); assert.deepEqual(wrong.suspects[0], { what: [0, 2], m: a, should: 5.32 });
});
test("a wrong measure is pointed out, with what it should be", () => {
  const far = verdict(P, { width: 4.05, depth: 3.45, "0-2": 5.52, "1-3": 5.32 }); assert.equal(far.state, "wrong"); assert.deepEqual(far.suspects, [{ what: [0, 2], m: 5.52, should: 5.32 }]); assert.deepEqual(far.next, [0, 2]);
  const side = verdict(P, { width: 4.25, depth: 3.45, "0-2": 5.32, "1-3": 5.32 }); assert.equal(side.state, "wrong", "both diagonals are the same, so the corners are square"); assert.equal(side.suspects[0].what, "width"); near(side.suspects[0].should, 4.05, 0.005);
  assert.equal(verdict(P, { width: 4.05, depth: 3.45, "0-2": 6.32 }).state, "wrong", "no room leans that much");
  assert.equal(verdict(P, { width: 4.05, depth: 3.45, "0-2": 6.4, "1-3": 7.9, "0-1": 5.2, "1-2": 2 }).state, "several");
});
const L = [[0, 0], [5, 0], [5, 2], [2, 2], [2, 4], [0, 4]];
test("an L-shaped room is measured along its walls and across", () => {
  const W = walls(L), side = (i, j) => M.drawnLength(room(L), W, [i, j]); assert.deepEqual([side(0, 1), side(1, 2), side(2, 3), side(3, 4), side(4, 5), side(5, 0)], [4.85, 1.85, 3, 2, 1.85, 3.85]);
  assert.equal(M.drawnLength(room(L), W, "width"), null); assert.equal(M.checkRoom(room(L, { "0-1": 4.81 }), W).items[0].cm, 4);
  const D = M.diagonals(room(L), W).map(String); assert.ok(D.includes("0,2") && D.includes("0,3") && D.includes("1,3")); assert.ok(!D.includes("2,4") && !D.includes("1,4"), "no tape goes through a wall: " + D);
  const all = { "0-1": 4.85, "2-3": 3, "4-5": 1.85, "1-2": 1.85, "3-4": 2, "0-5": 3.85 }; assert.equal(verdict(L, all).state, "agree");
  const bad = verdict(L, { ...all, "2-3": 3.6, "0-2": Math.hypot(4.85, 1.85), "0-3": Math.hypot(1.85, 1.85) }); assert.equal(bad.state, "wrong"); assert.deepEqual(bad.suspects, [{ what: [2, 3], m: 3.6, should: 3 }]);
  assert.ok(verdict(L, { "0-1": 4.85, "2-3": 3.1, "4-5": 1.85 }).suspects.length === 3, "the three that should add up");
});
test("a room with slanted walls keeps its angles", () => {
  const T = [[0, 0], [5, 0], [4, 3], [0, 3]], W = walls(T), r = room(T), d = (i, j) => M.drawnLength(r, W, [i, j]);
  assert.equal(verdict(T, { "0-1": d(0, 1), "1-2": d(1, 2), "2-3": d(2, 3), "0-3": d(0, 3), "0-2": d(0, 2), "1-3": d(1, 3) }).state, "agree"); assert.deepEqual(M.checkHouse({ wallList: W, room: [r] }).rooms[0].spans.map((s) => s.what), [[0, 1], [1, 2], [2, 3], [3, 0]]);
});
// Kitchen and hall side by side, the living room across them: 4 + 2 and 6 m.
const K = box(0, 0, 4, 3), H = box(4, 0, 6, 3), V = box(0, 3, 6, 8);
const house = (k = {}, h = {}, v = {}) => ({ wallList: [["a", [0, 0], [6, 0]], ["b", [6, 0], [6, 8]], ["c", [6, 8], [0, 8]], ["d", [0, 8], [0, 0]], ["e", [4, 0], [4, 3]], ["f", [0, 3], [6, 3]]].map(([id, a, b]) => ({ id, a, b, t: 0.15, storey: 0 })), room: [room(K, k, "kitchen", { storey: 0 }), room(H, h, "hall", { storey: 0 }), room(V, v, "living", { storey: 0 })] });
test("what is measured and what is a guess, in each room and in the house", () => {
  const none = M.checkHouse(house()); assert.equal(none.share, 0); assert.deepEqual(none.rooms.map((r) => r.state), ["guessed", "guessed", "guessed"]);
  const c = M.checkHouse(house({ width: 3.85, depth: 2.85 }, { width: 1.85 })), state = Object.fromEntries(c.rooms.map((r) => [r.id, r.spans.map((s) => s.state)]));
  assert.deepEqual(state, { kitchen: ["measured", "measured"], hall: ["measured", "follows"], living: ["follows", "guessed"] }, "kitchen + hall + the wall between them = the living room");
  assert.deepEqual(c.rooms.map((r) => r.state), ["measured", "measured", "part"]); near(c.share, (3.85 + 2.85 + 1.85 + 2.85 + 5.85) / (3.85 + 2.85 + 1.85 + 2.85 + 5.85 + 4.85), 1e-9);
});
test("the next measure is the one that makes the most of the house known", () => {
  const at = (...x) => M.checkHouse(house(...x)).next, first = at(); assert.deepEqual([first.room, first.what, first.why, first.settles], ["living", "width", "most", 1]);
  const then = at({}, {}, { width: 5.85 }); assert.deepEqual([then.room, then.what, then.settles, then.metres], ["kitchen", "width", 2, 5.7], "with the living room known, the kitchen gives the hall too");
  const after = at({ width: 3.85 }, {}, { width: 5.85 }); assert.deepEqual([after.what, after.settles, after.metres], ["depth", 2, 5.7], "the kitchen and the hall have the same depth");
  const full = [{ width: 3.85, depth: 2.85 }, {}, { width: 5.85, depth: 4.85 }], done = at(...full); assert.deepEqual([done.why, done.room, done.what], ["square", "living", [0, 2]]);
  const across = (w, d) => ({ "0-2": Math.hypot(w, d) }); assert.equal(at({ ...full[0], ...across(3.85, 2.85) }, across(1.85, 2.85), { ...full[2], ...across(5.85, 4.85) }), null, "nothing left");
  const odd = at({ width: 3.85, depth: 2.85, "0-2": 4.9 }); assert.deepEqual([odd.why, odd.room], ["disagree", "kitchen"], "first what does not agree");
});
test("another floor, a balcony, a side without a wall and a home without rooms", () => {
  const pl = house({ width: 3.85 }); pl.wallList.push(...walls(K, 0.15, "u").map((w) => ({ ...w, storey: 1 }))); pl.room.push(room(K, {}, "upstairs", { storey: 1 }), room(box(6, 0, 8, 3), {}, "balcony", { storey: 0, type: "balcony" }));
  const c = M.checkHouse(pl); assert.equal(c.rooms.find((r) => r.id === "upstairs").state, "guessed", "a wall upstairs is a wall of its own"); assert.ok(!c.rooms.some((r) => r.id === "balcony"));
  const open = house(); open.wallList = open.wallList.filter((w) => w.id !== "e"); assert.deepEqual(M.checkHouse(open).rooms[0].spans.map((s) => s.what), ["depth"], "no tape stops where there is no wall");
  assert.deepEqual(M.checkHouse({ wallList: [], room: [] }), { rooms: [], share: null, next: null }); assert.equal(M.checkRoom(room(box(0, 0, 0.1, 3), { width: 1 }), walls(box(0, 0, 0.1, 3))), null);
});
test("a measure is kept on the room and never moves to another corner", () => {
  let r = room(P, { width: 4.05, "2-0": 5.32 }); assert.deepEqual(r.measured, [{ what: "width", m: 4.05 }, { what: [0, 2], corners: 4, m: 5.32 }]);
  assert.deepEqual(M.withMeasure(r, [0, 2], 5.3).at(-1), { what: [0, 2], corners: 4, m: 5.3 }); assert.deepEqual(M.withMeasure(r, "width", null), [{ what: [0, 2], corners: 4, m: 5.32 }]); assert.equal(M.withMeasure({ p: P, measured: [{ what: "width", m: 4 }] }, "width", null), null);
  r = { ...r, p: L }; const c = M.checkRoom(r, walls(L)); assert.equal(c.items.length, 0); assert.equal(c.loose.length, 2); assert.equal(c.verdict.state, "none");
  const odd = { p: P, measured: [null, 7, { what: "width", m: "4" }, { what: "ceiling", m: 2.4 }, { what: [0, 0], corners: 4, m: 2 }, { what: [0, 9], corners: 4, m: 2 }, { what: "width", m: 4.05 }] }; assert.deepEqual(M.readMeasured(odd), [{ what: "width", m: 4.05 }]);
  assert.ok(M.withMeasure(odd, "depth", 3.45).some((x) => x.what === "ceiling"), "what a newer Windowlit has written stays"); for (const x of [undefined, null, {}, "x"]) assert.deepEqual(M.readMeasured({ measured: x }), []);
});
test("a drawing with measures goes through the file, and one without them is as before", () => {
  const plain = { use: true, wallList: walls(P).map((w) => ({ ...w, storey: 0 })), room: [{ id: "r1", nameLabel: "Kitchen", p: P, storey: 0 }], openings: [] }, was = JSON.stringify(planToStorage(normPlan(plain))); assert.ok(!was.includes("measured"));
  const mine = normPlan({ ...plain, room: [room(P, { width: 4.01, "0-2": 5.29 }, "r1", { storey: 0 })] }), file = JSON.parse(JSON.stringify(planToStorage(mine))), back = planForm(file);
  assert.deepEqual(back.room[0].measured, mine.room[0].measured); assert.deepEqual(M.readMeasured(back.room[0]).map((x) => x.m), [4.01, 5.29]); assert.equal(file.rooms[0].measured.length, 2);
  assert.deepEqual({ ...back.room[0], nameLabel: "", measured: undefined }, { ...normPlan(plain).room[0], nameLabel: "", measured: undefined });
});
test("nothing that is given is changed, and a big house is counted at once", () => {
  const pl = house({ width: 3.8, depth: 2.85, "0-2": 4.9 }, { width: 1.85 }), was = JSON.stringify(pl); M.checkHouse(pl); M.checkRoom(pl.room[0], pl.wallList); assert.equal(JSON.stringify(pl), was);
  const big = { wallList: [], room: [] }; for (let i = 0; i < 100; i++) { const x = i % 10 * 4, y = Math.floor(i / 10) * 3, p = box(x, y, x + 4, y + 3); big.wallList.push(...walls(p, 0.15, i + "w")); big.room.push(room(p, i % 3 ? {} : { width: 3.85, depth: 2.85, "0-2": 4.79 }, "r" + i)); }
  const t = performance.now(), c = M.checkHouse(big); assert.equal(c.rooms.length, 100); assert.ok(performance.now() - t < 3000, "ms: " + (performance.now() - t));
});
