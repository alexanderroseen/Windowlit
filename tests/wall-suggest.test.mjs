// The wall suggestions read a scanned drawing (G-23b): a drawing with known walls goes in, the same walls must come out.
import test from "node:test";
import assert from "node:assert/strict";

globalThis.self = globalThis;
const { findSegment } = await import("../custom_components/windowlit/www/windowlit/fn/wall-suggest.js");

const P = 0.02, W = 600, H = 500;   // metres per pixel, a 12 x 10 m sheet
const sheet = (paper = 255) => {
  const d = new Uint8ClampedArray(W * H * 4).fill(paper); for (let i = 3; i < d.length; i += 4) d[i] = 255;
  const box = (x0, z0, x1, z1, v = 20) => { for (let y = Math.round(z0 / P); y < Math.round(z1 / P); y++) for (let x = Math.round(x0 / P); x < Math.round(x1 / P); x++) d.fill(v, 4 * (y * W + x), 4 * (y * W + x) + 3); };
  const hollow = (x0, z0, x1, z1) => { box(x0, z0, x1, z1); box(x0 + P, z0 + P, x1 - P, z1 - P, paper); };
  return { d, box, hollow };
};
// outer walls 0.3 m round 1..11 x 1..9 (outer edges) and one inner wall 0.12 m at x = 6 with a 0.9 m door opening
const house = (draw) => { draw(1, 1, 11, 1.3); draw(1, 8.7, 11, 9); draw(1, 1, 1.3, 9); draw(10.7, 1, 11, 9); draw(5.94, 1.3, 6.06, 4); draw(5.94, 4.9, 6.06, 8.7); };
const metres = (S) => S.map((s) => ({ o: s.o, c: s.c * P, t: s.t * P, s0: s.s0 * P, s1: s.s1 * P }));
const at = (S, o, c, tol = 0.05) => S.filter((s) => s.o === o && Math.abs(s.c - c) <= tol);
const check = (S) => {
  for (const [o, c, s0, s1, t] of [["h", 1.15, 1.15, 10.85, 0.3], ["h", 8.85, 1.15, 10.85, 0.3], ["v", 1.15, 1.15, 8.85, 0.3], ["v", 10.85, 1.15, 8.85, 0.3], ["v", 6, 1.15, 8.85, 0.12]]) {
    const w = at(S, o, c); assert.equal(w.length, 1, `one ${o} wall at ${c}, got ${JSON.stringify(S)}`);
    assert.ok(Math.abs(w[0].s0 - s0) < 0.08 && Math.abs(w[0].s1 - s1) < 0.08, `${o} ${c} runs ${w[0].s0}..${w[0].s1}`);
    assert.ok(Math.abs(w[0].t - t) < 0.05, `${o} ${c} is ${w[0].t} thick`);
  }
  assert.equal(S.length, 5, "nothing else is suggested: " + JSON.stringify(S));
};

test("filled walls come out in the right place, length and thickness, across a door opening", () => {
  const s = sheet(); house(s.box); check(metres(findSegment(s.d, W, H, P, false)));
});
test("a yellowed sheet with paler ink gives the same walls", () => {
  const s = sheet(225); house((...b) => s.box(...b, 95)); check(metres(findSegment(s.d, W, H, P, false)));
});
test("dimension lines, letters and grain are not walls", () => {
  const s = sheet(); house(s.box);
  s.box(1, 9.5, 11, 9.52); for (let i = 0; i < 12; i++) s.box(3 + i * 0.15, 5, 3.08 + i * 0.15, 5.2);
  let r = 7; for (let i = 0; i < 900; i++) { r = (r * 16807) % 2147483647; const q = r % (W * H); s.d.fill(40, 4 * q, 4 * q + 3); }
  check(metres(findSegment(s.d, W, H, P, false)));
});
test("walls drawn as two thin lines are found as one wall each", () => {
  const s = sheet(); house(s.hollow); const S = metres(findSegment(s.d, W, H, P, false));
  for (const [o, c] of [["h", 1.15], ["h", 8.85], ["v", 1.15], ["v", 10.85]]) assert.equal(at(S, o, c, 0.08).length, 1, `${o} ${c}: ${JSON.stringify(S)}`);
});
test("an empty sheet gives no walls", () => assert.deepEqual(findSegment(sheet().d, W, H, P, false), []));

// A plan as an estate agent draws it: an L of 11 x 8 m, windows as three thin lines, doors with their leaf and its swing.
const agent = () => {
  const s = sheet(), line = (x0, z0, x1, z1) => s.box(Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1, Math.min(x0, x1) + P), Math.max(z0, z1, Math.min(z0, z1) + P));
  const wall = (x0, z0, x1, z1, t) => s.box(x0 - t / 2, z0 - t / 2, x1 + t / 2, z1 + t / 2), clear = (x0, z0, x1, z1) => s.box(x0, z0, x1, z1, 255);
  for (const w of [[.3, 1, 11.3, 1], [11.3, 1, 11.3, 6], [6.3, 6, 11.3, 6], [6.3, 6, 6.3, 9], [.3, 9, 6.3, 9], [.3, 1, .3, 9]]) wall(...w, .3);
  for (const w of [[4.3, 1, 4.3, 6], [.3, 6, 6.3, 6], [7.8, 1, 7.8, 6], [3.3, 6, 3.3, 9]]) wall(...w, .12);
  const across = (x0, x1, z) => { clear(x0, z - .16, x1, z + .16); for (const d of [-.15, -.01, .13]) line(x0, z + d, x1, z + d); }, down = (x, z0, z1) => { clear(x - .16, z0, x + .16, z1); for (const d of [-.15, -.01, .13]) line(x + d, z0, x + d, z1); };
  across(1.3, 3.3, 1); across(5.3, 6.8, 1); across(8.8, 10.5, 1); across(4.3, 5.5, 9); down(.3, 2.5, 4.5); down(.3, 7, 8.2); down(11.3, 2.5, 4.2);
  const swing = (x, z, L, dx, dz, ax, az) => { line(x, z, x + dx * L, z + dz * L); for (let i = 0; i <= 90; i += 1) { const g = i * Math.PI / 180, X = x + L * (dx * Math.cos(g) + ax * Math.sin(g)), Z = z + L * (dz * Math.cos(g) + az * Math.sin(g)); s.box(X, Z, X + P, Z + P); } };
  clear(4.22, 4.5, 4.38, 5.4); swing(4.3, 4.5, .9, 1, 0, 0, 1); clear(7.72, 4.5, 7.88, 5.4); swing(7.8, 5.4, .9, 1, 0, 0, -1);
  clear(1.8, 5.92, 2.7, 6.08); swing(1.8, 6, .9, 0, 1, 1, 0); clear(4.7, 5.92, 5.6, 6.08); swing(4.7, 6, .9, 0, -1, 1, 0); clear(6.14, 7, 6.46, 8); swing(6.3, 7, 1, 1, 0, 0, 1);
  return s;
};
test("a plan with windows and doors: every wall is whole, and what stands in it is told apart", () => {
  const S = findSegment(agent().d, W, H, P, false), r = (x) => Math.round(x * P * 10) / 10;
  assert.deepEqual(S.map((s) => [s.o, r(s.c), r(s.s0), r(s.s1), Math.round(s.t * P * 100) > 20 ? "thick" : "thin"].join(" ")).sort(), ["h 1 0.3 11.3 thick", "h 6 0.3 6.3 thin", "h 6 6.3 11.3 thick", "h 9 0.3 6.3 thick", "v 0.3 1 9 thick", "v 11.3 1 6 thick", "v 3.3 6 9 thin", "v 4.3 1 6 thin", "v 6.3 6 9 thick", "v 7.8 1 6 thin"].sort());
  const holes = S.flatMap((s) => (s.holes || []).map((h) => ({ ...h, w: s, L: (h.s1 - h.s0) * P })));
  assert.equal(holes.filter((h) => h.type === "window").length, 7); const doors = holes.filter((h) => h.type === "door"); assert.equal(doors.length, 5);
  for (const d of doors) assert.ok(d.leaf && Math.abs(d.L - (d.w.t * P > 0.2 ? 1 : 0.9)) < 0.07, JSON.stringify(d));
  const at = (c, o) => doors.find((d) => d.w.o === o && Math.abs(d.w.c * P - c) < 0.06).leaf;
  assert.deepEqual(at(4.3, "v"), { side: 1, end: "start" }); assert.deepEqual(at(7.8, "v"), { side: 1, end: "end" });
});
test("the walls that are used have their doors and windows, and close every room", async () => {
  const { Tool } = await import("./drawing-promises.mjs"), { normPlan } = await import("../custom_components/windowlit/www/windowlit/fn/planbuild.js");
  const T = new Tool("show-home"), { rt } = T; rt.plan = normPlan({ v: 1, use: true, wallList: [], room: [], openings: [], underlay: [] }); rt.storey = 0;
  const u = { b: W, h: H, mpp: P, x: 0, z: 0, rotation: 0 }, S = rt.vfToWorld(u, findSegment(agent().d, W, H, P, false), 1);
  let n = 0; for (const f of S.itemList) n += rt.vfHoles(rt.addWall(f.a, f.b, f.t), f);
  assert.equal(n, 12); assert.equal(rt.plan.openings.filter((o) => o.type === "door").length, 5);
  const wall = (o) => rt.plan.wallList.find((w) => w.id === o.wall), d = rt.plan.openings.find((o) => o.type === "door" && Math.abs(wall(o).a[0] - (7.8 - 6)) < 0.06 && Math.abs(wall(o).b[0] - 1.8) < 0.06);
  assert.equal(d.out, -1); assert.equal(d.handle, "start"); rt.after(""); assert.equal(rt.suggestion.length, 5); for (const w of rt.plan.wallList) for (const [k, c] of [[w.a, w.b], [w.b, w.a]].flat().entries()) assert.ok(c.every((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6), String(k));
  const xs = rt.plan.wallList.flatMap((w) => [w.a[0], w.b[0]]), zs = rt.plan.wallList.flatMap((w) => [w.a[1], w.b[1]]); assert.ok(Math.abs(Math.max(...xs) - Math.min(...xs) - 11) < 0.03 && Math.abs(Math.max(...zs) - Math.min(...zs) - 8) < 0.03, "the house is as long and wide as in the picture"); T.stop?.();
});
