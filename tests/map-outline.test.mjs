/* The home's building on the map becomes its outside walls. The outlines are drawn here, in metres, and put on the earth by another way of counting (points in space on the ellipsoid) than the one that reads them. Nothing is fetched. */
import test from "node:test";
import assert from "node:assert/strict";
const F = "../custom_components/windowlit/www/windowlit/fn/";
const M = await import(F + "map-outline.js"), { planForm, planToStorage } = await import(F + "planbuild-format.js"), { buildHouseEverything, normPlan } = await import(F + "planbuild.js"), { sources } = await import(F + "measure-source.js"), { check } = await import(F + "plan-check.js"), { drawnLength } = await import(F + "measure-check.js"), { reviewPlan } = await import(F + "plan-review.js").catch(() => ({}));

// ---------- the earth, counted in space ----------
const A = 6378137, E2 = 0.00669437999014, RAD = Math.PI / 180;
const space = (lat, lon) => { const f = lat * RAD, l = lon * RAD, N = A / Math.sqrt(1 - E2 * Math.sin(f) ** 2); return [N * Math.cos(f) * Math.cos(l), N * Math.cos(f) * Math.sin(l), N * (1 - E2) * Math.sin(f)]; };
const fromHome = (at, lat, lon) => { const o = space(at.lat, at.lon), p = space(lat, lon), d = p.map((v, i) => v - o[i]), f = at.lat * RAD, l = at.lon * RAD; return [-Math.sin(l) * d[0] + Math.cos(l) * d[1], -Math.sin(f) * Math.cos(l) * d[0] - Math.sin(f) * Math.sin(l) * d[1] + Math.cos(f) * d[2]]; };   // metres east and north
/** The place on the earth that lies e metres east and n north, by trying until it does. Seven decimals, as the map has. */
const onEarth = (at, [e, n]) => { let lat = at.lat, lon = at.lon; for (let i = 0; i < 6; i++) { const [x, y] = fromHome(at, lat, lon); lat += (n - y) / 111000; lon += (e - x) / (111000 * Math.cos(at.lat * RAD)); } return [Number(lat.toFixed(7)), Number((((lon + 540) % 360) - 180).toFixed(7))]; };
/** A shape drawn with x right and y down, turned `turn` degrees clockwise and moved, as metres east and north. */
const laid = (P, turn, [mx, my] = [0, 0]) => P.map(([x, y]) => { const c = Math.cos(turn * RAD), s = Math.sin(turn * RAD), X = x + mx, Y = y + my; return [X * c - Y * s, -(X * s + Y * c)]; });
const ringOn = (at, EN) => { const R = EN.map((q) => onEarth(at, q)); return [...R, R[0]]; };
const building = (at, P, turn, move, more = {}) => ({ id: 1, type: "house", p: ringOn(at, laid(P, turn, move)), ...more });

const toSide = (p, a, b) => { const l = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2, k = Math.min(1, Math.max(0, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l)); return Math.hypot(p[0] - a[0] - (b[0] - a[0]) * k, p[1] - a[1] - (b[1] - a[1]) * k); };
const next = (P, i) => P[(i + 1) % P.length], toRing = (p, P) => Math.min(...P.map((a, i) => toSide(p, a, next(P, i))));
const along = (P) => P.flatMap((a, i) => { const b = next(P, i); return Array.from({ length: 21 }, (_, k) => [a[0] + (b[0] - a[0]) * k / 20, a[1] + (b[1] - a[1]) * k / 20]); });
const apart = (P, Q) => Math.max(...along(P).map((p) => toRing(p, Q)), ...along(Q).map((p) => toRing(p, P)));
const area2 = (P) => P.reduce((s, a, i) => { const b = next(P, i); return s + a[0] * b[1] - b[0] * a[1]; }, 0);
/** The outside of the walls of a drawing, as metres east and north of the home: each wall half its thickness out, where they meet. Read from what is saved, and north as 3D has it. */
async function outside(plan, from = 0, to = plan.wallList.length, court = false) {
  const saved = planForm(JSON.parse(JSON.stringify(planToStorage(plan)))), d = await buildHouseEverything(saved, { lat: 0, lon: 0 }), [nx, nz] = d.surroundings.geo.north, W = saved.wallList.slice(from, to), P = W.map((w) => w.a), way = (area2(P) > 0 ? 1 : -1) * (court ? -1 : 1);
  const L = W.map((w) => { const l = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), n = [(w.b[1] - w.a[1]) / l * way, -(w.b[0] - w.a[0]) / l * way]; return { n, c: n[0] * w.a[0] + n[1] * w.a[1] + (w.side === "neighbour" ? 0 : w.t / 2) }; });
  return L.map((b, i) => { const a = L[(i + L.length - 1) % L.length], D = a.n[0] * b.n[1] - a.n[1] * b.n[0], x = (a.c * b.n[1] - b.c * a.n[1]) / D + saved.origin[0], z = (a.n[0] * b.c - b.n[0] * a.c) / D + saved.origin[1]; return [-x * nz + z * nx, x * nx + z * nz]; });
}

const rect = (w, d) => [[0, 0], [w, 0], [w, d], [0, d]];
/** Ten homes, from Svalbard to Tierra del Fuego. The last one has walls that are not square to the others. */
const HOMES = [
  ["Longyearbyen", 78.22, 15.63, rect(9.2, 7.4), 12, [-4, -3]],
  ["Umeå, an L", 63.83, 20.26, [[0, 0], [14.3, 0], [14.3, 6.1], [7.2, 6.1], [7.2, 11.8], [0, 11.8]], 31, [-3, -4]],
  ["Malmö, a T", 55.6, 13, [[0, 0], [15, 0], [15, 6], [10, 6], [10, 11.5], [5, 11.5], [5, 6], [0, 6]], -22.5, [-7, -3]],
  ["Lisbon, a U", 38.72, -9.14, [[0, 0], [16, 0], [16, 12], [11, 12], [11, 5], [5, 5], [5, 12], [0, 12]], 44, [-8, -2]],
  ["Honolulu", 21.31, -157.86, rect(18.4, 9.1), 80, [-15, -2]],
  ["Quito, on the equator", -0.18, -78.47, [[0, 0], [12, 0], [12, 8], [8, 8], [8, 9.5], [4, 9.5], [4, 8], [0, 8]], 5, [-6, -4]],
  ["Suva, where the day begins", -18.14, 179.99999, rect(11, 8), -40, [-5, -4]],
  ["Johannesburg, a Z", -26.2, 28.05, [[0, 0], [9, 0], [9, 5], [15, 5], [15, 12], [6, 12], [6, 7], [0, 7]], 63, [-7, -6]],
  ["Melbourne, a bay window", -37.81, 144.96, [[0, 0], [13, 0], [13, 9], [9, 9], [7.8, 10.2], [5.2, 10.2], [4, 9], [0, 9]], -11, [-6, -5]],
  ["Ushuaia, a slanting wall", -54.8, -68.3, [[0, 0], [12, 0], [16, 8], [0, 8]], 27, [-8, -4]],
];
for (const [name, lat, lon, P, turn, move] of HOMES) test(`${name}: the outside of the walls is within 2 cm of the map, and north is right`, async () => {
  const at = { lat, lon }, truth = laid(P, turn, move), N = M.buildingsNear({ own: building(at, P, turn, move), buildings: [] }, at); assert.ok(N.ok && N.sure, N.why);
  const o = M.outlineOf(building(at, P, turn, move), at); assert.ok(o.ok, o.why); assert.equal(o.p.length, P.length); assert.ok(o.off.most <= 0.02, `it says ${o.off.most}`);
  const made = M.planFrom(o), plan = normPlan(made.plan), out = await outside(plan), d = apart(out, truth); assert.ok(made.ok && d < 0.02, `${d} m from the map`);
  // North, from the walls themselves: the longest wall has the same bearing in the drawing as on the earth.
  const bearing = (a, b) => (Math.atan2(b[0] - a[0], b[1] - a[1]) / RAD + 360) % 180, long = (Q) => Q.map((a, i) => [a, next(Q, i)]).sort((a, b) => Math.hypot(b[1][0] - b[0][0], b[1][1] - b[0][1]) - Math.hypot(a[1][0] - a[0][0], a[1][1] - a[0][1]))[0];
  const w = long(plan.wallList.map((x) => x.a)), drawn = (Math.atan2(w[1][0] - w[0][0], -(w[1][1] - w[0][1])) / RAD - plan.north + 720) % 180, real = bearing(...long(truth)), off = Math.abs(((drawn - real + 270) % 180) - 90); assert.ok(off < 0.1, `${off} degrees`);
  const flat = plan.wallList.filter((x) => Math.abs(x.a[0] - x.b[0]) < 0.001 || Math.abs(x.a[1] - x.b[1]) < 0.001).length; assert.ok(flat >= P.length - (/bay/.test(name) ? 2 : /slant/.test(name) ? 1 : 0), "its walls lie along the drawing");
  assert.ok(plan.wallList.length === P.length && plan.room.length === 1);
});

const at = { lat: -33.87, lon: 151.21 }, L = [[0, 0], [14, 0], [14, 6], [8, 6], [8, 11], [0, 11]], LMOVE = [-4, -4], outline = (P = L, turn = 20, move = LMOVE, more) => M.outlineOf(building(at, P, turn, move, more), at);
const drawingOf = (o, x) => { const m = M.planFrom(o, x); assert.ok(m.ok, m.why); return normPlan(m.plan); };

test("nearly square corners are made square, and it says how far from the map the walls are", async () => {
  const crooked = [[0, 0], [14.1, 0.5], [13.8, 6.3], [8.1, 5.8], [8, 11.3], [-0.3, 11]], o = outline(crooked), out = await outside(drawingOf(o)), d = apart(out, laid(crooked, 20, LMOVE));
  assert.ok(o.straightened >= 5 && o.left === 0, JSON.stringify([o.straightened, o.left])); assert.ok(Math.abs(o.off.most - d) < 0.02 && d > 0.05 && d < 0.3, `says ${o.off.most}, is ${d}`); assert.ok(o.off.mean < o.off.most);
  const W = drawingOf(o).wallList; assert.ok(W.every((w) => w.a[0] === w.b[0] || w.a[1] === w.b[1]));
});
test("a corner that is far from square is left, and so is a wall that would move too far", () => {
  const o = outline([[0, 0], [12, 0], [15, 8], [0, 8]]); assert.deepEqual([o.straightened, o.left], [0, 2]);
  const long = outline([[0, 0], [30, 0], [30, 8], [0, 10.4]], 0); assert.equal(long.straightened, 0, "4.6 degrees on 30 m is 1.2 m at its end"); assert.ok(long.off.most <= 0.02);
});
test("every size is a guess, it is told where it comes from, and both are there after it is saved", () => {
  const plan = planForm(JSON.parse(JSON.stringify(planToStorage(drawingOf({ ...outline(), fetched: "2026-12-30" }))))), S = sources(plan);
  assert.ok(S.all > 0 && S.left === S.all, "nothing is known"); assert.match(plan.kept.outline.from, /OpenStreetMap contributors/); assert.equal(plan.kept.outline.fetched, "2026-12-30"); assert.deepEqual(plan.origin, M.planFrom(outline()).plan.origin);
  const text = JSON.stringify(planToStorage(plan)); assert.ok(!/"(lat|lon|at|osm|key)"/.test(text) && !text.includes("151.2") && !text.includes("33.8"), "the drawing says nothing of where on the earth it is");
  const c = check(plan); assert.deepEqual([c.wrong, c.fixed, c.count.rooms], [[], [], 1]);
});
test("one measure on the outside puts all of the house right: the eaves, or the scale", async () => {
  const wide = L.map(([x, y]) => [x + (x > 7 ? 0.5 : -0.5) * (x === 8 ? 1 : 1), y + (y > 5.5 ? 0.5 : -0.5)]), o = outline(wide), top = M.sidesOf(o)[0]; assert.equal(top.long, 15);
  const f = M.fit(o, top.side, 14); assert.deepEqual([f.ok, f.way, f.was], [true, "eaves", 15]); assert.ok(Math.abs(f.by - 0.5) < 0.01); assert.ok(apart(await outside(drawingOf(f.outline)), laid(L, 20, LMOVE)) < 0.02, "every wall is where it is");
  const small = outline(L.map((q) => q.map((v) => v * 0.95))), s = M.fit(small, M.sidesOf(small)[0].side, 14); assert.equal(s.way, "scale"); assert.ok(Math.abs(s.by - 1 / 0.95) < 0.002); const B = await outside(drawingOf(s.outline)), size = (k) => Math.max(...laidBack(B).map((q) => q[k])) - Math.min(...laidBack(B).map((q) => q[k])); assert.ok(Math.abs(size(0) - 14) < 0.02 && Math.abs(size(1) - 11) < 0.02);
  const forced = M.fit(o, top.side, 14, "scale"); assert.equal(forced.way, "scale"); assert.equal(M.fit(o, top.side, 15).way, "none");
  assert.deepEqual([M.fit(o, top.side, 6).why, M.fit(o, top.side, NaN).why, M.fit(o, 99, 10).why], ["far", "range", "range"]);
});
const laidBack = (EN) => EN.map(([e, n]) => { const c = Math.cos(20 * RAD), s = Math.sin(20 * RAD); return [e * c - n * s, -e * s - n * c]; });
test("one measure inside, in the drawing: doors follow, and it is refused when more is drawn", () => {
  const o = outline(rect(12, 8)), plan = drawingOf(o), long = plan.wallList.find((w) => Math.abs(w.a[0] - w.b[0]) > 9); plan.openings.push({ id: "o1", wall: long.id, type: "windowPane", pos: 3, width: 1, height: 1.2, sill: 0.9 }); long.facade = "brick";
  const before = JSON.stringify(plan), r = M.refit(plan, "r1", "width", 11), W = r.plan.wallList; assert.equal(r.ok, true, r.why); assert.equal(JSON.stringify(plan), before, "what it is given is left alone");
  assert.equal(drawnLength(r.plan.room[0], W, "width"), 11); assert.equal(r.way, "eaves"); assert.equal(drawnLength(r.plan.room[0], W, "depth"), 7); assert.deepEqual(r.plan.origin, plan.origin); assert.equal(W.find((w) => w.id === long.id).facade, "brick");
  const q = r.plan.openings[0]; assert.ok(Math.abs(q.pos / Math.hypot(...[0, 1].map((k) => W.find((w) => w.id === long.id).a[k] - W.find((w) => w.id === long.id).b[k])) - 3 / 11.7) < 0.01);
  const again = M.refit(r.plan, "r1", "depth", 7.3); assert.ok(again.ok && again.way === "scale", "and once more"); assert.ok(M.keptOutline(planForm(planToStorage(r.plan))));
  const more = structuredClone(plan); more.wallList.push({ id: "v9", a: [5, 0], b: [5, 7.7], t: 0.12, storey: 0 }); assert.equal(M.refit(more, "r1", "width", 11).why, "changed"); assert.equal(M.refit({ ...plan, wallList: plan.wallList.map((w) => ({ ...w, locked: true })) }, "r1", "width", 11).why, "locked"); assert.equal(M.refit({ ...plan, kept: null }, "r1", "width", 11).why, "changed");
});
test("a row of homes that the map has as one building: one of them, with the walls it shares", async () => {
  const row = outline(rect(36, 9), 20, [-14, -4], { type: "terrace" }), N = M.buildingsNear({ own: building(at, rect(36, 9), 20, [-14, -4], { type: "terrace" }) }, at); assert.equal(N.list[0].homes, 3);
  const o = M.shareOf(row, 6, 3), plan = drawingOf(o), shared = plan.wallList.filter((w) => w.side === "neighbour"); assert.equal(shared.length, 2); assert.ok(shared.every((w) => Math.abs(Math.abs(w.a[1] - w.b[1]) - 8.7) < 0.011));
  assert.ok(apart(await outside(plan), laid(rect(6, 9), 20, [-14 + 12, -4])) < 0.02); assert.equal(drawingOf(M.shareOf(row, 6, 1)).wallList.filter((w) => w.side === "neighbour").length, 1);
  assert.deepEqual([M.shareOf(row, 6, 7).why, M.shareOf(row, 1, 1).why, M.shareOf(row, 2.5, 1).why, M.shareOf(outline(rect(20, 20), 0, [-1, -1], { holes: [ringOn(at, laid(rect(6, 6), 0, [6, 6]))] }), 2, 1).why], ["range", "range", "range", "hole"]);
  const pair = M.shareOf(outline(rect(18, 9)), 2, 2), f = M.fit(pair, M.sidesOf(pair)[0].side, 8.2); assert.equal(f.way, "eaves", "no eaves over the wall that is shared: 9 m less 0.4 on two sides, or one"); assert.ok(!M.sidesOf(pair).some((s) => s.party));
});
test("a garage in the same outline: a wall in between, or left out", async () => {
  const o = outline(), W = M.wingsOf(o); assert.ok(W.length === 2 && W[0].area === 36 || W.some((w) => Math.abs(w.area - 36) < 0.2)); const w = W.find((x) => Math.abs(x.area - 36) < 0.2), plan = drawingOf(M.withWing(o, w), { garage: "Garage" });
  assert.deepEqual(plan.room.map((r) => r.nameLabel), ["", "Garage"]); assert.equal(plan.wallList.length, 7); assert.ok(apart(await outside(plan, 0, 6), laid(L, 20, LMOVE)) < 0.02); assert.equal(sources(plan).left, sources(plan).all);
  const out = M.withWing(o, w, true); assert.ok(apart(await outside(drawingOf(out)), laid(rect(8, 11), 20, LMOVE)) < 0.02); assert.deepEqual(M.wingsOf(outline(rect(12, 8))), []);
  const g = M.refit(plan, "r1", "width", drawnLength(plan.room[0], plan.wallList, "width") - 0.6); assert.ok(g.ok && g.plan.wallList.length === 7, g.why);
});
test("a courtyard has walls round it, and the room goes round it in two halves that are one", async () => {
  const hole = rect(6, 5).map(([x, y]) => [x + 5, y + 6]), b = building(at, rect(18, 16), 20, LMOVE, { holes: [ringOn(at, laid(hole, 20, LMOVE))] }), o = M.outlineOf(b, at), plan = drawingOf(o); assert.equal(plan.wallList.length, 8); assert.equal(o.holes.length, 1);
  assert.ok(apart(await outside(plan, 0, 4), laid(rect(18, 16), 20, LMOVE)) < 0.02); assert.ok(apart(await outside(plan, 4, 8, true), laid(hole, 20, LMOVE)) < 0.02);
  assert.equal(plan.room.length, 2); assert.equal(plan.room[0].group, plan.room[1].group); const m2 = plan.room.reduce((s, r) => s + Math.abs(area2(r.p)) / 2, 0); assert.ok(Math.abs(m2 - (17.7 * 15.7 - 6.3 * 5.3)) < 0.2, String(m2)); assert.deepEqual(check(plan).wrong, []);
});
test("a round house keeps its shape", async () => {
  const P = Array.from({ length: 24 }, (_, i) => [5 + 5 * Math.cos(i * 15 * RAD), 5 + 5 * Math.sin(i * 15 * RAD)]), o = outline(P); assert.equal(o.round, true); assert.equal(o.straightened, 0); assert.ok(apart(await outside(drawingOf(o)), laid(P, 20, LMOVE)) < 0.03);
  const fine = outline(Array.from({ length: 200 }, (_, i) => [5 + 5 * Math.cos(i * 1.8 * RAD), 5 + 5 * Math.sin(i * 1.8 * RAD)])); assert.ok(fine.ok && fine.p.length <= 40 && fine.off.most <= 0.1, JSON.stringify(fine.off));
});
test("what is thinner than a wall is left out, and it is told", () => { const o = outline([[0, 0], [5, 0], [5, -0.4], [5.2, -0.4], [5.2, 0], [12, 0], [12, 8], [0, 8]]); assert.equal(o.p.length, 4); assert.ok(Math.abs(o.off.most - 0.4) < 0.02); });
test("which building it is: said when it is certain, otherwise somebody chooses", () => {
  const house = building(at, rect(10, 8), 0, [-5, -4]), shed = building(at, rect(4, 3), 0, [12, 0], { type: "garage" }), next_ = building(at, rect(10, 8), 0, [-5, 20]), away = building(at, rect(10, 8), 0, [400, 0]);
  const N = M.buildingsNear({ own: house, buildings: [next_, shed, away] }, at); assert.deepEqual([N.sure, N.list.map((x) => x.key)], [true, ["own", "0", "1"]]); assert.deepEqual([N.list[0].long, N.list[0].wide, N.list[1].towards, N.list[1].away].map(Math.round), [10, 8, 180, 20]);
  const out = M.buildingsNear({ buildings: [next_, shed] }, at); assert.deepEqual([out.ok, out.sure, out.why, out.list[0].other], [true, false, "outside", false]);
  assert.equal(M.buildingsNear({ own: building(at, rect(4, 3), 0, [-2, -2], { type: "garage" }), buildings: [next_] }, at).why, "other"); assert.equal(M.buildingsNear({ own: house, buildings: [building(at, rect(20, 20), 0, [-10, -10])] }, at).why, "several");
  assert.deepEqual([M.buildingsNear({ buildings: [away] }, at).why, M.buildingsNear({ buildings: [] }, at).why, M.buildingsNear(null, at).why, M.buildingsNear({ own: house }, {}).why], ["none", "none", "unfetched", "unfetched"]);
});
test("an outline that cannot be a house is refused with why", () => {
  assert.equal(outline([[0, 0], [10, 8], [10, 0], [0, 8]]).why, "shape"); assert.equal(outline([[0, 0], [10, 0]]).why, "shape"); assert.equal(outline(rect(2.5, 2.5)).why, "small"); assert.equal(outline(rect(180, 20)).why, "large"); assert.equal(M.outlineOf(null, at).why, "shape");
  assert.equal(M.outlineOf(building(at, rect(10, 8), 0, [0, 0]), at).coarse, false); const b = building(at, rect(10, 8), 10, [0, 0]); b.p = b.p.map((q) => q.map((v) => Number(v.toFixed(6)))); assert.equal(M.outlineOf(b, at).coarse, true, "fetched before the map was read finely enough");
});
test("nothing that is drawn is replaced without a yes", () => {
  const made = M.planFrom(outline()).plan, empty = normPlan({ nameLabel: "Home", building: { type: "villa", tr: 0 }, underlay: [] }), mine = drawingOf(outline(rect(9, 9))), before = JSON.stringify(mine);
  const ok = M.intoDrawing(empty, made); assert.equal(ok.ok, true); assert.equal(ok.plan.nameLabel, "Home"); assert.deepEqual(M.intoDrawing(mine, made), { ok: false, why: "drawn", walls: 4, rooms: 1 });
  for (const yes of [1, "yes", {}, undefined, null]) assert.equal(M.intoDrawing(mine, made, yes).ok, false); assert.equal(M.intoDrawing({ ...empty, plot: { p: rect(9, 9) } }, made).why, "drawn", "a plot is drawn too"); assert.equal(M.intoDrawing(mine, made, true).ok, true); assert.equal(JSON.stringify(mine), before);
});
