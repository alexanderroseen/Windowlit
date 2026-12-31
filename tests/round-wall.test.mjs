/* Round walls: fn/round-wall.js. The numbers are checked against the circle, and the straight view of a drawing is built by planbuild.js as it is, so that floors, doors and windows are seen to follow. */
import test from "node:test";
import assert from "node:assert/strict";
globalThis.self ??= globalThis;
const F = "../custom_components/windowlit/www/windowlit/fn/";
const { arcOf, arcOfHeight, arcThrough, bendWall, curveOf, cut, faces, fromFile, halves, lengthOf, nearest, openingAt, pieces, pointAt, reach, roomAlong, straightPlan, toFile, tooTight } = await import(F + "round-wall.js");
const { buildHouse, inside, normPlan, readPlan, surface } = await import(F + "planbuild.js"), { planToStorage } = await import(F + "planbuild-format.js"), { check, english, told } = await import(F + "plan-check.js"), { closed } = await import(F + "glb-house.js").catch(() => ({}));
const near = (a, b, by = 1e-6, s = "") => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b} ${s}`), nearP = (p, q, by = 1e-6, s = "") => { near(p[0], q[0], by, s); near(p[1], q[1], by, s); }, far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const W = (a, b, arc, x = {}) => ({ id: "w", a, b, t: 0.15, storey: 0, ...(arc ? { arc } : {}), ...x }), box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const freeze = (x) => { if (x && typeof x === "object") { Object.freeze(x); Object.values(x).forEach(freeze); } return x; };
const ARCS = [-180, -90, -33.3, -1, 1, 20, 90, 135, 180], ENDS = [[[0, 0], [4, 0]], [[1, 2], [-2, 6]], [[5, 5], [5, 1.5]]];

test("which side it stands out to, and how far", () => {
  const w = W([0, 0], [4, 0], 180), c = curveOf(w); near(c.radius, 2); near(c.length, 2 * Math.PI); nearP(c.centre, [2, 0]); near(c.height, 2); nearP(pointAt(w, c.length / 2).p, [2, -2], 1e-9, "above 0 stands out to the left of a to b, up on the drawing");
  nearP(pointAt(W([0, 0], [4, 0], -180), Math.PI).p, [2, 2]); nearP(pointAt(w, 0).u, [0, -1]); nearP(pointAt(w, c.length / 2).u, [1, 0]); nearP(pointAt(w, c.length).u, [0, 1]);
  const q = curveOf(W([0, 0], [4, 0], 90)); near(q.radius, Math.SQRT2 * 2); near(q.height, 2 * Math.SQRT2 - 2); assert.equal(arcOfHeight([0, 0], [4, 0], q.height), 90); assert.equal(arcOfHeight([0, 0], [4, 0], -2), -180);
});
test("a straight wall gives the straight answers", () => {
  for (const arc of [undefined, null, "", 0, 0.5, "x", NaN]) { const w = { ...W([1, 1], [4, 5]), arc }; assert.equal(arcOf(w), 0); assert.equal(lengthOf(w), 5); nearP(pointAt(w, 2.5).p, [2.5, 3]); assert.deepEqual(pieces(w).map((p) => [p.a, p.b]), [[[1, 1], [4, 5]]]); assert.equal(faces(w).inner, null); assert.equal(tooTight(w), false); assert.deepEqual(reach(w, 0.9), [0.5, 4.5]); }
  assert.equal(arcOf({ arc: 400 }), 180); assert.equal(arcOf({ arc: "-45" }), -45);
});
test("points, directions and lengths fit the circle for every turn and place", () => {
  for (const arc of ARCS) for (const [a, b] of ENDS) {
    const w = W(a, b, arc), c = curveOf(w), n = 400; let L = 0, last = pointAt(w, 0); nearP(last.p, a); nearP(pointAt(w, c.length).p, b);
    for (let i = 1; i <= n; i++) { const q = pointAt(w, c.length * i / n); L += far(last.p, q.p); near(far(q.p, c.centre), c.radius, 1e-6); const v = [(q.p[0] - last.p[0]) * n / c.length, (q.p[1] - last.p[1]) * n / c.length]; nearP(v, [(q.u[0] + last.u[0]) / 2, (q.u[1] + last.u[1]) / 2], 1e-3, `direction ${arc}`); last = q; }
    near(L, c.length, c.length * 1e-4); near(c.length, c.radius * Math.abs(arc) * Math.PI / 180, 1e-6);
    nearP(pointAt(w, -1).p, [a[0] - pointAt(w, 0).u[0], a[1] - pointAt(w, 0).u[1]]);
  }
});
test("the nearest place is the nearest one: checked against 2 000 points along the wall", () => {
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (const arc of [...ARCS, 0]) for (const [a, b] of ENDS) {
    const w = W(a, b, arc), L = lengthOf(w), P = Array.from({ length: 2001 }, (_, i) => pointAt(w, L * i / 2000).p);
    for (let k = 0; k < 40; k++) { const q = [a[0] + rnd() * 12 - 6, a[1] + rnd() * 12 - 6], n = nearest(w, q), least = Math.min(...P.map((p) => far(p, q))); near(n.d, least, 0.004, `${arc} ${q}`); near(far(n.p, q), n.d); nearP(pointAt(w, n.s).p, n.p); }
    for (const s of [0, 0.3, L / 2, L]) for (const off of [-0.4, 0, 0.4]) { const { p, n: m } = pointAt(w, s); if (Math.abs(arc) === 180 && L < 1) continue; const r = nearest(w, [p[0] + m[0] * off, p[1] + m[1] * off]); near(r.s, s, 1e-6); near(r.off, off, 1e-6); }
  }
  const out = nearest(W([0, 0], [4, 0], 90), [4.5, 0.5]); assert.equal(out.s, lengthOf(W([0, 0], [4, 0], 90))); near(out.past, Math.SQRT1_2, 1e-9);
});
test("no face of a piece is further from the round one than what was asked for, and there are no more pieces than needed", () => {
  for (const mm of [1, 5, 20]) for (const arc of ARCS) for (const [a, b] of ENDS) for (const t of [0.05, 0.15, 0.4]) {
    const w = W(a, b, arc, { t }), c = curveOf(w), P = pieces(w, { mm }), f = faces(w, { mm }); assert.deepEqual([P[0].a, P.at(-1).b], [a, b]); assert.equal(f.plus.length, P.length + 1); let worst = 0;
    for (const [line, R] of [[f.middle, c.radius], [f.inner, c.radius - t / 2], [f.outer, c.radius + t / 2]]) for (let i = 1; i < line.length; i++) { near(far(line[i], c.centre), R, 1e-6); worst = Math.max(worst, R - far([(line[i][0] + line[i - 1][0]) / 2, (line[i][1] + line[i - 1][1]) / 2], c.centre)); }
    assert.ok(worst <= mm / 1000 + 1e-9, `${worst} ${mm}`); if (P.length > 1) { const R = c.radius + t / 2, one = R * (1 - Math.cos(Math.abs(c.turn) / (P.length - 1) / 2)); assert.ok(one > mm / 1000 - 1e-9, "one piece less would not do"); }
    near(P.at(-1).s1, c.length); for (let i = 1; i < P.length; i++) { assert.equal(P[i].s0, P[i - 1].s1); assert.deepEqual(P[i].a, P[i - 1].b); }
  }
  assert.equal(pieces(W([0, 0], [4, 0], 180)).length, 23); assert.equal(pieces(W([0, 0], [4, 0], 90), { mm: 20 }).length, 7);
});
test("inside and outside, and a wall that is too thick for its circle", () => {
  for (const arc of [120, -120]) { const w = W([0, 0], [4, 0], arc, { t: 0.3 }), f = faces(w), len = (l) => l.slice(1).reduce((s, p, i) => s + far(p, l[i]), 0); assert.ok(len(f.inner) < len(f.middle) && len(f.middle) < len(f.outer)); assert.equal(f.inner, arc > 0 ? f.plus : f.minus); }
  assert.equal(tooTight(W([0, 0], [0.3, 0], 180, { t: 0.3 })), true); assert.equal(tooTight(W([0, 0], [0.5, 0], 180, { t: 0.3 })), false);
});
test("a door is flat between two points on the round line, and is never in the way of the ends", () => {
  for (const arc of [...ARCS, 0]) for (const width of [0.6, 0.9, 2]) {
    const w = W([0, 0], [4, 0], arc), r = reach(w, width); assert.ok(r, `${arc} ${width}`);
    for (const pos of [r[0], (r[0] + r[1]) / 2, r[1]]) { const o = openingAt(w, { pos, width }); near(far(o.a, o.b), width, 1e-9); assert.ok(o.s0 > 0.04999 && o.s1 < lengthOf(w) - 0.04999); near(nearest(w, o.a).d, 0, 1e-9); const u = pointAt(w, pos).u; near(o.u[0] * u[0] + o.u[1] * u[1], 1, 1e-9); }
  }
  assert.ok(reach(W([0, 0], [4, 0], 180), 3.9)); assert.equal(reach(W([0, 0], [4, 0], 180), 3.95), null, "wider than the straight line between the ends: an older version would throw it away"); assert.equal(reach(W([0, 0], [4, 0]), 3.95), null);
});
test("made by its height, by a point it goes through, cut in two, and out of more than half a circle", () => {
  for (const arc of ARCS) for (const [a, b] of ENDS) {
    const w = W(a, b, arc), L = lengthOf(w), c = curveOf(w); near(arcOfHeight(a, b, c.height), arc, 0.002); for (const k of [0.2, 0.5, 0.9]) near(arcThrough(a, b, pointAt(w, L * k).p), arc, 0.01);
    if (Math.abs(arc) < 20) continue; const [x, y] = cut(w, L * 0.3); near(lengthOf(x) + lengthOf(y), L, 0.02); assert.deepEqual([x.a, y.b, x.b], [a, b, y.a]); for (const v of [x, y]) { near(curveOf(v).radius, c.radius, 0.02 * c.radius); near(far(pointAt(v, lengthOf(v) / 2).p, c.centre), c.radius, 0.012); }
  }
  const T = halves([0, 0], [2, 0], 270); assert.equal(T.length, 2); assert.deepEqual(T.map((v) => v.arc), [135, 135]); near(T.reduce((s, v) => s + lengthOf(v), 0), Math.SQRT2 * 1.5 * Math.PI, 1e-3); assert.ok(T[0].b[1] < -2);
  assert.deepEqual(halves([0, 0], [2, 0], 180).map((v) => v.arc), [180]); assert.deepEqual(halves([0, 0], [2, 0], 0), [{ a: [0, 0], b: [2, 0] }]);
});

// ---- a house: 6 x 4 m with a round front. A door and a window stand in it, and a wall between two rooms meets it on the way
const wall = (id, a, b, x = {}) => ({ id, a, b, t: 0.15, storey: 0, ...x }), room = (id, p) => ({ id, nameLabel: id, area_id: null, p, storey: 0 }), open = (id, w, pos, x = {}) => ({ id, wall: w, type: "door", pos, width: 0.9, height: 2, sill: 0, hingeSide: "side", out: 1, ent: null, ...x }), pane = { type: "windowPane", width: 1.4, height: 1.2, sill: 0.9, hingeSide: "peak" };
const HOUSE = freeze({ walls: [wall("n", [0, 0], [6, 0]), wall("e", [6, 0], [6, 4]), wall("s", [6, 4], [0, 4]), wall("v", [0, 4], [0, 0]), wall("m", [3, 0], [3, 4])], rooms: [room("left", box(0, 0, 3, 4)), room("right", box(3, 0, 6, 4))], openings: [open("d", "n", 1.5), open("f", "n", 4.6, pane), open("i", "m", 1)] });
const plan = (s, x = {}) => ({ ceilHeight: 2.4, storeys: 1, roof: "flat", wallList: s.walls, room: s.rooms, openings: s.openings, ...x }), area = (p) => Math.abs(surface(p)), segment = (w) => { const c = curveOf(w); return c.radius ** 2 / 2 * (Math.abs(c.turn) - Math.sin(Math.abs(c.turn))); };
const good = (x) => { assert.equal(x.ok, true, JSON.stringify(x).slice(0, 300)); return x; }, byId = (l, id) => l.find((q) => q.id === id);

test("a wall becomes round: the rooms, the doors and the wall that meets it follow, and back again", () => {
  for (const arc of [60, 120, -30]) {
    const x = good(bendWall(HOUSE, "n", arc)), n = byId(x.walls, "n"), m = byId(x.walls, "m"), way = Math.sign(arc); assert.equal(n.arc, arc); near(nearest(n, m.a).d, 0, 0.0051); near(m.a[0], 3); near(m.a[1], -curveOf(n).height, 0.0051);
    near(area(x.rooms[0].p) + area(x.rooms[1].p), 24 + way * segment(n), 0.08); near(area(x.rooms[0].p), area(x.rooms[1].p), 0.03); for (const r of x.rooms) { assert.ok(r.p.length <= 64); for (const w of [m]) assert.ok(r.p.some((q) => far(q, w.a) < 0.002)); }
    near(byId(x.openings, "i").pos, 1 + far(m.a, m.b) - 4, 0.002, "the door in the wall between stays where it is"); near(byId(x.openings, "d").pos / lengthOf(n), 0.25, 0.001); assert.equal(byId(x.walls, "s"), HOUSE.walls[2], "the rest is the same object");
    const y = good(bendWall(x, "n", 0)); assert.equal("arc" in byId(y.walls, "n"), false); assert.deepEqual(byId(y.walls, "m").a, [3, 0]); for (const r of y.rooms) near(area(r.p), 12, 0.001); for (const o of y.openings) near(o.pos, byId(HOUSE.openings, o.id).pos, 0.003);
    const again = good(bendWall(x, "n", arc / 2)); near(area(again.rooms[0].p) * 2, 24 + way * segment(byId(again.walls, "n")), 0.08);
  }
});
test("one side of a room along two walls in line: only the round one bends", () => {
  const s = freeze({ walls: [wall("p", [0, 0], [4, 0]), wall("q", [4, 0], [10, 0]), wall("e", [10, 0], [10, 5]), wall("s", [10, 5], [0, 5]), wall("v", [0, 5], [0, 0])], rooms: [room("r", box(0, 0, 10, 5))], openings: [] }), x = good(bendWall(s, "p", 90));
  near(area(x.rooms[0].p), 50 + segment(x.walls[0]), 0.06); assert.ok(x.rooms[0].p.some((q) => far(q, [4, 0]) < 1e-9)); assert.ok(x.rooms[0].p.every((q) => q[0] <= 4 || q[1] >= 0));
});
test("what cannot be done is said, and nothing is changed", () => {
  const no = (x, why, more = {}) => { assert.equal(x.ok, false); assert.equal(x.why, why); for (const k in more) assert.deepEqual(x[k], more[k]); };
  no(bendWall(HOUSE, "gone", 90), "none"); no(bendWall({ ...HOUSE, walls: [wall("n", [0, 0], [0.2, 0], { t: 0.4 })], openings: [] }, "n", 180), "tight"); no(bendWall({ ...HOUSE, walls: HOUSE.walls.map((w) => (w.id === "m" ? { ...w, b: [3, 3.3] } : w)), openings: [] }, "n", -180), "short", { walls: ["m"] });
  no(bendWall({ ...HOUSE, walls: [...HOUSE.walls, wall("x", [1, 0.5], [2, 0.5])], openings: [] }, "n", -80), "cross", { walls: ["x"] }); no(bendWall({ ...HOUSE, walls: [...HOUSE.walls, wall("x", [1.5, 0.5], [1.5, 2])], openings: [] }, "n", -80), "cross", { walls: ["x"] }); no(bendWall({ ...HOUSE, rooms: [...HOUSE.rooms, room("wc", box(1.4, 0.4, 2.4, 1.4))], openings: [] }, "n", -80), "room", { rooms: ["wc"] }); const T = { ...HOUSE, openings: [open("i", "m", 0.6)] }; no(bendWall(T, "n", -40), "opening", { openings: ["i"] });
  const close = { ...HOUSE, walls: HOUSE.walls.slice(0, 4), openings: [open("d", "n", 1), open("f", "n", 1.9)] }, r = good(bendWall(close, "n", 180)); assert.ok(openingAt(r.walls[0], r.openings[0]).s1 < openingAt(r.walls[0], r.openings[1]).s0); const flat = { ...r, openings: [r.openings[0], { ...r.openings[1], pos: openingAt(r.walls[0], r.openings[0]).s1 + 0.47 }] }; no(bendWall(flat, "n", 0), "opening", { openings: ["f"] });
});
test("half a circle closed by a straight wall, and a tower of two halves", () => {
  const d = freeze({ walls: [wall("c", [0, 0], [4, 0], { arc: 180 }), wall("f", [0, 0], [4, 0])], rooms: [], openings: [] }), D = roomAlong(Array.from({ length: 9 }, (_, i) => pointAt(d.walls[0], i * Math.PI / 4).p), d.walls); assert.ok(D.length > 12); near(area(D), 2 * Math.PI, 0.05); assert.ok(D.every((q) => q[1] <= 1e-9), "the straight side stays straight");
  const t = [wall("o", [0, 0], [4, 0], { arc: 180 }), wall("u", [4, 0], [0, 0], { arc: 180 })], T = roomAlong(Array.from({ length: 16 }, (_, i) => [2 - 2 * Math.cos(i * Math.PI / 8), -2 * Math.sin(i * Math.PI / 8)]), t); near(area(T), 4 * Math.PI, 4 * Math.PI * 0.015); assert.ok(T.length > 20 && T.length <= 64);
  const big = [wall("o", [0, 0], [60, 0], { arc: 180 }), wall("u", [60, 0], [0, 0], { arc: 180 })], B = roomAlong(Array.from({ length: 60 }, (_, i) => [30 - 30 * Math.cos(i * Math.PI / 30), -30 * Math.sin(i * Math.PI / 30)]), big); assert.ok(B.length <= 64, "never more corners than a room may have"); near(area(B), 900 * Math.PI, 10);
});

// ---- the straight view, read by what is there today
test("a drawing without round walls is the same object", () => { const p = plan(HOUSE); assert.equal(straightPlan(p), p); });
test("the straight view: doors and windows are whole and in place, rooms go along the pieces, and nobody is asked to know of arcs", () => {
  for (const arc of [60, 120, 170, -30]) {
    const s = good(bendWall(HOUSE, "n", arc)), p = plan(s), v = straightPlan(p), n = byId(s.walls, "n"), parts = v.wallList.filter((w) => w.of === "n"); assert.ok(parts.length > 4); assert.ok(v.wallList.every((w) => !("arc" in w))); assert.equal(new Set(v.wallList.map((w) => w.id)).size, v.wallList.length); assert.ok(parts.every((w) => far(w.a, w.b) >= 0.05));
    for (const o of s.openings.filter((q) => q.wall === "n")) { const q = byId(v.openings, o.id), w = byId(v.wallList, q.wall), L = far(w.a, w.b), at = [0, 1].map((i) => w.a[i] + (w.b[i] - w.a[i]) * q.pos / L); nearP(at, openingAt(n, o).p, 0.01); assert.ok(q.pos >= o.width / 2 + 0.0499 && q.pos <= L - o.width / 2 - 0.0499); assert.equal(q.width, o.width); }
    assert.ok(parts.some((w) => far(w.b, byId(s.walls, "m").a) < 0.006), "cut where the other wall meets it"); for (const r of v.room) { const on = r.p.filter((q) => parts.some((w) => far(w.a, q) < 1e-6 || far(w.b, q) < 1e-6)); assert.ok(on.length > 3); }
    const kept = normPlan(v); assert.equal(kept.wallList.length, v.wallList.length); assert.equal(kept.openings.length, 3); for (const o of kept.openings) near(o.pos, byId(v.openings, o.id).pos, 0.012);
    const d = buildHouse(v), named = (re) => d.object.filter((o) => re.test(o.n)); assert.equal(named(/^vagg_n_r/).length, parts.length); assert.equal(d.openings.length, buildHouse(plan(HOUSE)).openings.length); assert.equal(named(/^golv_/).length, 2);
    const floor = named(/^golv_/).flatMap((o) => o.d.flatMap((q) => { const z = []; for (let i = 0; i < q.p.length; i += 3) z.push(q.p[i + 2]); return z; })), walls = named(/^vagg_/).flatMap((o) => o.d.flatMap((q) => { const z = []; for (let i = 0; i < q.p.length; i += 3) z.push(q.p[i + 2]); return z; })), out = Math.min(...walls) - Math.min(...floor); if (arc > 0) assert.ok(out < 0 && out > -12, `the floor ends inside the wall: ${out} cm`);
  }
});
test("two doors edge to edge and one by the end of the wall share or fill the flat place, and no piece is too short to be a wall", () => {
  const s = { walls: [wall("n", [0, 0], [4, 0], { arc: 150 })], rooms: [], openings: [open("a", "n", 0.51), open("b", "n", 1.425), open("c", "n", 2.44), open("e", "n", 4)] }, v = straightPlan(plan(s)); assert.ok(v.wallList.every((w) => far(w.a, w.b) >= 0.05), v.wallList.map((w) => far(w.a, w.b)).join()); for (const o of s.openings) { const q = byId(v.openings, o.id), w = byId(v.wallList, q.wall); assert.ok(q.pos - q.width / 2 > -0.02 && q.pos + q.width / 2 < far(w.a, w.b) + 0.02, o.id); }
});

// ---- the form of the file. What reads a drawing here does not have to know arc: it is a field like any other that a newer version may have written
const FILE = { v: 2, bodies: [{ id: "k1", floors: 1, ceiling: 2.4 }], walls: [{ id: "n", a: [0, 0], b: [4, 0], t: 0.15, floor: 0, arc: 120 }, { id: "e", a: [4, 0], b: [4, 4], t: 0.15, floor: 0 }, { id: "s", a: [4, 4], b: [0, 4], t: 0.15, floor: 0 }, { id: "v", a: [0, 4], b: [0, 0], t: 0.15, floor: 0 }], openings: [{ id: "d", wall: "n", type: "door", pos: 3.473, along: 4.2, width: 0.9, height: 2 }, { id: "f", wall: "n", type: "window", pos: 0.827, along: 1, width: 1.2, height: 1.2, sill: 0.9 }] };
FILE.rooms = [{ id: "r", name: "Room", floor: 0, p: roomAlong([[0, 0], [2, -curveOf(FILE.walls[0]).height], [4, 0], [4, 4], [0, 4]].flatMap((q, i, l) => (i === 0 ? [q, pointAt(FILE.walls[0], 1).p] : i === 1 ? [pointAt(FILE.walls[0], 1.6).p, q, pointAt(FILE.walls[0], 3).p, pointAt(FILE.walls[0], 4).p] : [q])), FILE.walls) }];
test("arc is saved and read again, and an old drawing is saved to the letter as before", async () => {
  const p = await readPlan(FILE), out = planToStorage(p); assert.equal(p.wallList[0].arc, 120); assert.equal(out.v, 2); assert.equal(out.walls[0].arc, 120); assert.deepEqual(out.rooms[0].p, FILE.rooms[0].p); const again = planToStorage(await readPlan(JSON.parse(JSON.stringify(out)))); assert.deepEqual(again, out);
  const old = JSON.stringify(planToStorage(normPlan(plan(HOUSE)))); assert.equal(JSON.stringify(planToStorage(straightPlan(normPlan(plan(HOUSE))))), old); assert.doesNotMatch(old, /arc"/);
});
/** What a version that only knows straight walls makes of a drawing: arc and along are kept as they are, and mean nothing to it. */
const straightOnly = (p) => { const q = normPlan({ ...p, wallList: p.wallList.map(({ arc, ...w }) => w) }), back = (l, from, k) => l.map((x) => { const v = byId(from, x.id)[k]; return v == null ? x : { ...x, [k]: v }; }); return { ...q, wallList: back(q.wallList, p.wallList, "arc"), openings: back(q.openings, p.openings, "along") }; };
test("a door is where it was after a version that only knows straight walls has saved the drawing, and where it was put if it was moved there", () => {
  for (const arc of [60, 120, 180, -30]) {
    const s = good(bendWall(HOUSE, "n", arc)), p = normPlan(plan(s)), full = { ...p, openings: p.openings.map((o) => ({ ...o, pos: byId(s.openings, o.id).pos })) }, saved = toFile(full); assert.deepEqual(fromFile(saved), full);
    const older = straightOnly(saved); assert.deepEqual(older.openings.map((o) => [o.id, o.pos, o.along]), saved.openings.map((o) => [o.id, o.pos, o.along]), "it moves nothing"); assert.deepEqual(fromFile(older).openings.map((o) => o.pos), full.openings.map((o) => o.pos)); assert.ok(fromFile(older).openings.every((o) => !("along" in o)));
    const moved = { ...older, openings: older.openings.map((o) => (o.id === "d" ? { ...o, pos: 3 } : o)) }, n = byId(s.walls, "n"); near(byId(fromFile(moved).openings, "d").pos, lengthOf(n) / 2, 0.002, "the middle is the middle"); assert.equal(byId(fromFile(moved).openings, "f").pos, byId(full.openings, "f").pos);
  }
  const p = plan(HOUSE); assert.equal(toFile(p), p); assert.equal(fromFile(p), p); assert.equal(fromFile(null), null);
});
test("a file with a round wall is taken without anything being thrown away or moved", () => {
  const r = check(FILE), kept = planToStorage(r.plan); assert.deepEqual(r.plan.openings.map((o) => o.pos), [4.2, 1]); assert.deepEqual(kept.openings.map((o) => [o.pos, o.along]), [[3.473, 4.2], [0.827, 1]]); assert.equal(kept.walls[0].arc, 120); assert.deepEqual(r.wrong, []); assert.deepEqual(r.wrong.filter(([s]) => /pos|past/.test(s)), []); assert.equal(r.error, undefined); assert.equal(r.plan.wallList[0].arc, 120); assert.deepEqual(r.count, { walls: 4, rooms: 1, openings: 2 }); assert.ok(told(r.wrong, english).every((s) => !/could not be used/.test(s)));
});
