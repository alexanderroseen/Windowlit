/* The measures over the outside of a building in the drawing tool: the same numbers and the same sides as the print, each measure once. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
globalThis.self ??= globalThis; globalThis.window ??= globalThis;
const W = new URL("../custom_components/windowlit/www/windowlit/", import.meta.url), { buildHouse, normPlan } = await import(W + "fn/planbuild.js"), { dimensionsOf } = await import(W + "fn/dimensions.js"), O = await import(W + "fn/drawer-outside.js");
const near = (a, b, t = 0.011) => assert.ok(Math.abs(a - b) <= t, `${a} is not ${b}`), wall = (id, a, b, t = 0.3, more = {}) => ({ id, a, b, t, storey: 0, ...more }), room = (id, x0, z0, x1, z1, more = {}) => ({ id, nameLabel: id, storey: 0, p: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], ...more });
const box = (w, d) => ({ bodyList: [{ id: "k1" }], room: [room("a", 0, 0, w, d)], wallList: [wall("n", [0, 0], [w, 0]), wall("e", [w, 0], [w, d]), wall("s", [w, d], [0, d]), wall("w", [0, d], [0, 0])], openings: [] });

test("a house of 12 metres between the middles of its walls is 12.30 outside, below and to the left", () => {
  const l = O.outsideOf(box(12, 8), 0); assert.equal(l.length, 2); near(l[0].m, 12.3); near(l[1].m, 8.3); assert.deepEqual(l.map((q) => q.n.map((v) => Math.round(v) + 0)), [[0, 1], [-1, 0]]); near(l[0].a[0], -0.15); near(l[0].a[1], 8.15);
});
test("every example home has the numbers of the print, on every floor", async () => {
  const dir = new URL("demo_homes/", W); let n = 0;
  for (const f of readdirSync(dir)) {
    const raw = JSON.parse(readFileSync(new URL(f, dir), "utf8")), plan = normPlan(raw.plan || raw.drawing || raw), data = buildHouse(plan);
    for (const storey of new Set(plan.room.map((r) => r.storey || 0))) {
      const own = dimensionsOf(O.houseOf(plan, storey), storey).bodies, print = dimensionsOf(data, storey).bodies; assert.equal(own.length, print.length, f);
      own.forEach((k, i) => { near(k.w, print[i].w); near(k.d, print[i].d); n++; });
    }
  }
  assert.ok(n >= 5, `${n} buildings`);
});
test("a wall along a whole side has its measure on the line, a shorter one and one inside have their own", () => {
  const p = box(12, 8); p.room = [room("a", 0, 0, 6, 8), room("b", 6, 0, 12, 8)]; p.wallList.push(wall("mid", [6, 0], [6, 8], 0.1)); const l = O.outsideOf(p, 0), of = (id) => O.spanOf(p, p.wallList.find((w) => w.id === id), l);
  near(of("n").m, 12.3); near(of("s").m, 12.3); near(of("e").m, 8.3); assert.equal(of("mid"), null); p.wallList[0].b = [6, 0]; assert.equal(of("n"), null);
});
test("two walls as long opposite each other in a room are said once", () => {
  const p = box(4, 3); assert.deepEqual([...O.twins(p.room, p.wallList)].sort(), ["s", "w"]); p.wallList[2].a = [3.5, 3]; assert.deepEqual([...O.twins(p.room, p.wallList)], ["w"]);
});
const tool = (plan, s, off = [100, 100]) => ({ plan, storey: 0, vg: () => plan.wallList, rm: () => plan.room, toSk: ([x, z]) => [off[0] + x * s, off[1] + z * s], krName: () => "The house" });
const look = (rt, w, h, taken) => O.layout(rt, { w, h, taken, wide: (t) => t.length * 7, text: (m) => `${m.toFixed(2)} m` });
test("without room for a line the walls keep their own measures, and the drawing says it in the list", () => {
  const rt = tool(box(12, 8), 40); let L = look(rt, 800, 600); assert.ok(L.lines.every((l) => l.room)); assert.equal(L.quiet.size, 4);
  L = look(rt, 800, 440); assert.deepEqual(L.lines.map((l) => l.room), [false, true]); assert.ok(!L.quiet.has("n")); assert.ok(L.quiet.has("e"));
  L = look(rt, 800, 600, [[90, 430, 200, 470]]); assert.equal(L.lines[0].room, false);
  const got = []; const label = { add: (t) => got.push(t), keep() {} }; O.labels(rt, L, label, "#fff", "#000"); assert.deepEqual(got.map((t) => [t.text, t.small]), [["12.30 m", true], ["8.30 m", false]]); assert.equal(got[0].of.title, "Over the outside walls"); rt.plan.bodyList.push({ id: "k2" }); got.length = 0; O.labels(rt, L, label, "#fff", "#000"); assert.match(got[0].of.title, /^The house, over/); assert.equal(got[0].of.type, "");
});
test("a building that stands askew has its lines along its own walls", () => {
  const t = 0.4, turn = ([x, z]) => [x * Math.cos(t) - z * Math.sin(t), x * Math.sin(t) + z * Math.cos(t)], p = box(6, 3); p.room[0].p = p.room[0].p.map(turn); for (const w of p.wallList) { w.a = turn(w.a); w.b = turn(w.b); }
  const l = O.outsideOf(p, 0); assert.deepEqual(l.map((q) => q.m.toFixed(1)).sort(), ["3.3", "6.3"]); for (const q of l) near(q.n[0] * (q.b[0] - q.a[0]) + q.n[1] * (q.b[1] - q.a[1]), 0); assert.ok(p.wallList.every((w) => O.spanOf(p, w, l)));
});
test("a large drawing is worked out well within a picture", () => {
  const p = { bodyList: [{ id: "k1" }], room: [], wallList: [], openings: [] }; for (let i = 0; i < 10; i++) for (let j = 0; j < 5; j++) { const b = box(3, 3); p.room.push({ ...b.room[0], id: `${i}/${j}`, p: b.room[0].p.map(([x, z]) => [x + i * 3, z + j * 3]) }); for (const w of b.wallList) p.wallList.push({ ...w, id: `${w.id}${i}/${j}`, a: [w.a[0] + i * 3, w.a[1] + j * 3], b: [w.b[0] + i * 3, w.b[1] + j * 3] }); }
  const rt = tool(p, 20); look(rt, 900, 700); let ms = Infinity; for (let i = 0; i < 8; i++) { const t = performance.now(); look(rt, 900, 700); ms = Math.min(ms, performance.now() - t); }   // the fastest: other tests run beside this one console.log(`50 rooms, 200 walls: ${ms.toFixed(1)} ms`); assert.ok(ms < 60, `${ms} ms`);
});
