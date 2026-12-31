import test from "node:test";
import assert from "node:assert/strict";
const F = "../custom_components/windowlit/www/windowlit/fn/";
const { betweenEnds, corners, insideArea, insideSize, ontoWall, wallAtEnd, wallOn } = await import(F + "room-inside.js"), { lineOf, slide } = await import(F + "wall-slide.js"), D = await import(F + "draw-draft.js");
const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], walls = (P, t = 0.15) => P.map((a, i) => ({ id: "w" + i, a, b: P[(i + 1) % P.length], t }));

test("a room is measured between the faces of its walls", () => {
  const P = box(1, 1, 5.2, 4.6), z = insideSize(P, walls(P)); assert.equal(z.width, 4.05); assert.equal(z.depth, 3.45); assert.ok(Math.abs(insideArea(P, walls(P)) - 4.05 * 3.45) < 1e-9);
  assert.ok(Math.abs(insideArea([...P].reverse(), walls(P)) - 4.05 * 3.45) < 1e-9, "the other way round is the same room"); assert.equal(insideSize(P, []).width, 4.2, "no walls: the drawing itself");
});
test("walls of different thickness, and a wall that ends in the middle of a side", () => {
  const P = box(0, 0, 4, 3), W = walls(P); W[1].t = 0.35; assert.equal(insideSize(P, W).width, 3.75);
  const Q = [[0, 0], [2, 0], [4, 0], [4, 3], [0, 3]]; assert.equal(corners(Q).length, 4); assert.equal(insideSize(Q, W).width, 3.75);
});
test("no width and depth for a room that is not square, but an area", () => {
  const L = [[0, 0], [4, 0], [4, 2], [2, 2], [2, 4], [0, 4]]; assert.equal(insideSize(L, walls(L)), null); assert.ok(Math.abs(insideArea(L, walls(L)) - (3.85 * 1.85 + 1.85 * 2)) < 1e-9);
  assert.equal(insideSize([[0, 0], [4, 0], [4.3, 3], [0, 3]], []), null); assert.equal(insideArea(box(0, 0, 0.1, 3), walls(box(0, 0, 0.1, 3))), 0);
});
test("the side that moves is the right or lower one first", () => {
  const P = box(0, 0, 4, 3), W = walls(P), z = insideSize(P, W); assert.deepEqual(z.across.width.map((s) => wallOn(s, W, lineOf)), ["w1", "w3"]); assert.deepEqual(z.across.depth.map((s) => wallOn(s, W, lineOf)), ["w2", "w0"]);
  const up = insideSize([P[1], P[2], P[3], P[0]], W); assert.deepEqual([up.width, up.depth], [z.width, z.depth]); assert.deepEqual(up.across.width.map((s) => wallOn(s, W, lineOf)), ["w1", "w3"]);
});
test("a wall that is written longer takes the wall at its end along, square", () => {
  const P = box(0, 0, 4, 3), W = walls(P), x = wallAtEnd(W[0], W, lineOf), l = lineOf(W, x.id), s = slide(l, 0.5 * x.s, W, [{ id: "r", p: P }], []);
  assert.deepEqual(s.rooms[0].p, box(0, 0, 4.5, 3)); assert.deepEqual([s.walls[2].a, s.walls[1].b], [[4.5, 3], [4.5, 3]]);
  assert.equal(wallAtEnd({ id: "free", a: [0, 9], b: [3, 9] }, W, lineOf), null); assert.deepEqual(wallAtEnd({ id: "slant", a: [1, 1], b: [4, 2] }, W, lineOf), { id: null });
});
test("a drawing that is not saved is kept, until it is saved or thrown away: not when it is old or when somebody else has saved", () => {
  const m = new Map(), S = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; let now = 1000; const tool = (store = S, house = "") => new D.Drafts(house, store, () => now);
  const a = tool(); assert.equal(a.left("a"), null); assert.equal(a.keep("a", "{}"), true); assert.equal(a.left("a"), null, "one's own is not asked about"); now = 400 * 864e5; const b = tool(), d = b.left("a"); assert.deepEqual([d.plan, d.at, d.changed], ["{}", 1000, false]);
  assert.equal(b.left("b").changed, true); assert.equal(m.size, 1); assert.equal(tool(S, "cabin").left("a"), null, "each house has its own"); b.keep("a", "[1]"); assert.deepEqual(tool().all().map((x) => x.plan), ["[1]", "{}"]);
  b.goOn(d); b.keep("a", "[2]"); assert.deepEqual(tool().all().map((x) => x.plan), ["[2]"]); b.undone(); assert.deepEqual(tool().all().map((x) => x.plan), ["{}"], "as it was taken up"); b.throwAway(d.id); assert.equal(m.size, 0);
  m.set("windowlit-drawing", JSON.stringify({ base: "a", plan: "{}", at: 5 })); assert.equal(tool().left("a").plan, "{}", "kept by an earlier Windowlit"); m.set("windowlit-drawing", "{"); assert.equal(tool().left("a"), null);
  const full = { getItem: () => null, setItem() { throw new Error("full"); }, removeItem() {} }, f = tool(full, "full"); assert.equal(f.keep("a", "x"), false); assert.equal(tool(full, "full").left("a").plan, "x", "the page has it"); f.drop(); assert.equal(tool(full, "full").left("a"), null);
  const none = new D.Drafts("none"); assert.equal(none.keep("a", "x"), false, "no storage at all"); none.drop(); assert.deepEqual(none.all(), []);
});
test("a wall that is drawn against a wall off the grid ends on it", () => {
  const g = (v) => Math.round(v * 10) / 10, W = [{ id: "s", a: [0, 4.75], b: [6, 4.75] }], near = (q, p) => assert.ok(q && Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-9, JSON.stringify(q));
  near(ontoWall([3.22, 4.6], W, 0.3, g), [3.2, 4.75]); near(ontoWall([3.2, 4.9], W, 0.3, g, [3.2, 1]), [3.2, 4.75]); near(ontoWall([4, 4.7], W, 0.3, g, [1, 1.7]), [4.05, 4.75]);
  assert.equal(ontoWall([3.2, 4.3], W, 0.3, g), null, "a wall can stand beside another"); assert.equal(ontoWall([5, 4.9], W, 0.3, g, [1, 4.9]), null, "along it"); assert.equal(ontoWall([7, 4.75], W, 0.3, g), null);
});
const { cornersAlong } = await import(F + "room-inside.js"), { openingMethods } = await import(F + "drawer-openings.js"), { normPlan } = await import(F + "planbuild.js");
const near = (a, b, why) => assert.ok(Math.abs(a - b) < 1e-9, `${why || ""} ${a} is not ${b}`);
test("from the corner of the room along a wall, also when the wall is cut where another one meets it from outside", () => {
  const P = box(0, 0, 4, 3), W = walls(P), c = cornersAlong(W[0], 2, P, W); near(c.start, 0.075); near(c.end, 3.925);
  const cut = [{ id: "a", a: [0, 0], b: [2, 0], t: 0.15 }, { id: "b", a: [2, 0], b: [4, 0], t: 0.15 }, ...W.slice(1)], d = cornersAlong(cut[1], 0.5, P, cut); near(d.start, -1.925); near(d.end, 1.925);
  assert.equal(cornersAlong({ id: "x", a: [0, 9], b: [4, 9], t: 0.15 }, 2, P, W), null);
});
test("a door is put by the measure from the corner, to the centimetre, whichever way its wall was drawn", () => {
  for (const P of [box(0, 0, 4, 3), [...box(0, 0, 4, 3)].reverse()]) for (const k of ["start", "end"]) {
    const W = walls(P).map((w) => ({ ...w, storey: 0 })), o = { id: "o1", wall: "w0", type: "door", pos: 2, width: 0.9, height: 2, sill: 0, out: 1 };
    const plan = { wallList: W, room: [{ id: "r", p: P, storey: 0 }], openings: [o] }, said = [], t = { dataset: { ov: k }, value: "0.35", setAttribute() {}, removeAttribute() {} };
    const rt = { ...openingMethods, plan, vg: () => W, lengthM: (w) => Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), collision: () => false, before() {}, after() {}, notify: (x) => said.push(x), openingText: () => "Door", drawSide() {},
      normOpening: (q, w) => normPlan({ ceilHeight: 2.4, wallList: [w], openings: [q] }).openings[0] };
    rt.openingOthers(t, "o1"); near(plan.openings[0].pos, k === "start" ? 0.875 : 3.125, k); near(rt.toCorners(plan.openings[0], W[0])[k], 0.35); assert.deepEqual(said, ["Door."]);
  }
});
const { wallsAlong } = await import(F + "room-inside.js");
test("where a room ends in the open the measure goes on to the next wall that stands there", () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`), O = walls(box(0, 0, 10, 8), 0.3), mid = { id: "mid", a: [6, 0], b: [6, 8], t: 0.12 }, W = [...O, mid];
  for (const m of [mid, { ...mid, a: mid.b, b: mid.a }]) for (const P of [box(0, 3.6, 6, 8), [...box(0, 3.6, 6, 8)].reverse()]) {
    const all = [...O, m], pos = m === mid ? 5 : 3, c = wallsAlong(m, pos, P, all); near(c.start, 0.15); near(c.end, 7.85);
    const other = { id: "x", a: [6, 2], b: [9, 2], t: 0.1 }, own = { id: "y", a: [3, 2], b: [6, 2], t: 0.1 };
    assert.deepEqual(wallsAlong(m, pos, P, [...all, other]), c, "a wall on the other side is not in the way");
    const d = wallsAlong(m, pos, P, [...all, own]); if (m === mid) near(d.start, 2.05); else near(d.end, 5.95);
  }
  const free = { ...mid, a: [6, 1] }; near(wallsAlong(free, 4, box(0, 3.6, 6, 8), [...O, free]).start, 0);
  const two = [{ ...mid, id: "m1", b: [6, 3] }, { ...mid, id: "m2", a: [6, 3] }]; near(wallsAlong(two[1], 2, box(0, 3.6, 6, 8), [...O, ...two]).start, -2.85);
  const P = box(0, 0, 6, 8), closed = cornersAlong(mid, 4, P, W); assert.deepEqual(wallsAlong(mid, 4, P, W), closed); assert.equal(wallsAlong({ id: "q", a: [0, 99], b: [4, 99], t: 0.1 }, 2, P, W), null);
});

test("a wall says what a tape gives between the walls at its ends", () => {
  const w = (id, a, b, t) => ({ id, a, b, t }), top = w("n", [0, 0], [8, 0], 0.3), left = w("w", [0, 0], [0, 5], 0.3), right = w("e", [8, 0], [8, 5], 0.3);
  assert.equal(betweenEnds(top, [top, left, right]), 7.7); assert.equal(betweenEnds({ ...top, a: [8, 0], b: [0, 0] }, [top, left, right]), 7.7);
  const mid = w("m", [0, 3], [5, 3], 0.1), door = w("d", [5, 2], [5, 5], 0.1); assert.equal(betweenEnds(mid, [mid, left, door]), 4.8, "a wall that ends in the middle of others");
  assert.equal(betweenEnds(top, [top, left]), null, "a free end"); assert.equal(betweenEnds(top, [top, left, w("s", [8, 0], [10, 3], 0.3)]), null, "a wall that leans");
  assert.equal(betweenEnds(top, [top, left, w("g", [8, 0], [12, 0], 0.3)]), null, "it goes on in the same line");
});
