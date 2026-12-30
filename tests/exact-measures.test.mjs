/* A measure that is written becomes exactly that, whatever the walls are: half a wall of 15 cm is 7.5 cm, so walls stand on the millimetre in the file and are shown in whole centimetres. */
import test from "node:test";
import assert from "node:assert/strict";
import { HOMES, Tool, play, steps } from "./drawing-promises.mjs";
import { SAVED } from "./drawing-saved-files.mjs";
import fs from "node:fs";
const F = "../custom_components/windowlit/www/windowlit/fn/", { normPlan, buildHouseEverything } = await import(F + "planbuild.js"), { asNew, asNow } = await import(F + "old-words.js"), { planForm, planToStorage } = await import(F + "planbuild-format.js"), { insideSize } = await import(F + "room-inside.js"), { default: designer } = await import(F + "drawer.js");
const { edit, seen, stamp } = await import(F + "plan-edit.js"), { choices } = await import(F + "measure-choice.js"), { withMeasure } = await import(F + "measure-check.js"), { check } = await import(F + "plan-check.js"), { readFeet } = await import(F + "feet.js"), { writeIfc } = await import(F + "plan-export-ifc.js"), { homeOf } = await import(F + "plan-home-text.js");
const box = (x, z, w, d) => [[x, z], [x + w, z], [x + w, z + d], [x, z + d]], copy = (v) => JSON.parse(JSON.stringify(v)), read = (v) => planForm(asNow(copy(v))), saved = (p) => read(planToStorage(p));
await asNew({ vaggar: [{ id: "a", van: 0 }], rum: [], oppningar: [] });   // the names of the first versions are fetched once
/** Two rooms side by side with a wall between them, and a door in the wall above the second. t: the walls to the left, between, to the right, above and below. */
const HOUSE = (t) => normPlan({ v: 1, use: true, wallList: [["v1", [0, 0], [4, 0], t[3]], ["v2", [4, 0], [8, 0], t[3]], ["v3", [8, 0], [8, 4], t[2]], ["v4", [8, 4], [4, 4], t[4]], ["v5", [4, 4], [0, 4], t[4]], ["v6", [0, 4], [0, 0], t[0]], ["v7", [4, 0], [4, 4], t[1]]].map(([id, a, b, t]) => ({ id, a, b, t })),
  room: [{ id: "r1", nameLabel: "One", p: box(0, 0, 4, 4) }, { id: "r2", nameLabel: "Two", p: box(4, 0, 4, 4) }], openings: [{ id: "o1", wall: "v2", type: "door", pos: 1, width: 0.9, height: 2.1 }] });
const T = [0.07, 0.1, 0.12, 0.15, 0.17, 0.2, 0.25, 0.3, 0.33, 0.4], WALLS = T.flatMap((a, i) => [[a, a, a, a, a], [a, T[(i + 3) % 10], T[(i + 7) % 10], T[(i + 1) % 10], T[(i + 5) % 10]]]);
const inside = (p, id) => insideSize(p.room.find((r) => r.id === id).p, p.wallList, true), near = (a, b, why, e = 0.001) => assert.ok(Math.abs(a - b) <= e + 1e-9, `${why}: ${a} is not ${b}`);
/** Every corner of a room is on an end of a wall, to the last digit. */
const joined = (p, why) => { for (const r of p.room) for (const q of r.p) assert.ok(p.wallList.some((w) => [w.a, w.b].some((e) => e[0] === q[0] && e[1] === q[1])), `${why}: the corner ${q} of ${r.id} has left its wall`); };
function tool(plan, f) { const X = new Tool("show-home"); Object.assign(X.rt, { plan, hist: [], forward: [], view: { s: 60, cx: 4, cz: 2 } }); try { return f(X, X.rt); } finally { X.stop(); } }

test("a size inside that is written is that size within a millimetre, with walls from 7 to 40 cm, also when it is saved and read again", () => {
  for (const t of WALLS) for (const want of [2.1, 3.33, 4.05]) for (const what of ["width", "depth"]) for (const far of ["far", "near"]) tool(HOUSE(t), (X, rt) => {
    const why = `${t} ${want} ${what} ${far}`, was = X.text(); rt.insideFar = far; X.select("room", { id: "r1" }); X.field({ rv: what }, want, what === "width" ? "rtib" : "rtid"); near(inside(rt.plan, "r1")[what], want, why); joined(rt.plan, why);
    const p = saved(rt.plan); near(inside(p, "r1")[what], want, why + " saved"); joined(p, why); assert.equal(insideSize(p.room[0].p, p.wallList)[what], want, "and that is what is shown"); rt.undo(); assert.equal(X.text(), was);
  });
});
test("the same in feet and inches, to less than an eighth of an inch", () => {
  for (const t of WALLS) for (const text of ["6' 10 3/8\"", "10' 1/8\"", "12 ft 11 in"]) tool(HOUSE(t), (X, rt) => { const want = readFeet(text); X.select("room", { id: "r2" }); X.field({ rv: "width" }, Math.round(want * 1e4) / 1e4, "rtib"); near(inside(saved(rt.plan), "r2").width, want, `${t} ${text}`, 0.0254 / 8); near(inside(rt.plan, "r2").width, want, `${t} ${text}`); });
});
test("a length, a door and its place that are written stay as they were written", () => {
  for (const L of [3.275, 4.005]) tool(HOUSE(WALLS[7]), (X, rt) => { X.select("wall", { id: "v1" }); X.field({ vv: "lengthM" }, L); const w = saved(rt.plan).wallList[0]; near(Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), L, "the wall", 1e-9); joined(rt.plan, "length"); });
  tool(HOUSE(WALLS[7]), (X, rt) => { X.select("opening", { id: "o1" }); X.field({ ov: "width" }, 0.813); X.field({ ov: "height" }, 2.032); X.field({ ov: "pos" }, 1.655); const o = saved(rt.plan).openings[0]; assert.deepEqual([o.width, o.height, o.pos], [0.813, 2.032, 1.655]); });
});
test("an assistant's size, and a measure from a tape, move the wall to exactly there", () => {
  for (const t of WALLS) for (const want of [2.1, 3.33]) {
    const p = HOUSE(t), r = edit(p, JSON.stringify({ drawing: stamp(seen(p)), changes: [{ do: "size_room", room: "One", width: want, moves: "right" }] })); assert.ok(r.ok, JSON.stringify(r.faults)); near(inside(saved(r.plan), "r1").width, want, `${t}`); near(r.sized[0].to, want, "and it says so");
    const s = { walls: p.wallList, rooms: p.room.map((q) => (q.id === "r1" ? { ...q, measured: withMeasure(q, "width", want) } : q)), openings: p.openings }; for (const a of choices(s, "r1", "width").answers.slice(0, 2)) { assert.ok(a.ok); near(insideSize(a.rooms[0].p, a.walls, true).width, want, `${t} ${a.side}`); }
  }
  const p = HOUSE(WALLS[7]), half = edit(p, JSON.stringify({ drawing: stamp(seen(p)), changes: [{ do: "size_room", room: "One", width: inside(p, "r1").width + 0.005 - 1e-9, moves: "right" }] })); assert.ok(half.ok, "half a centimetre is a change too");
});
test("a drawing that is only opened and saved is the same text as before, for the example homes and what older versions have saved", () => {
  const old = Object.values(SAVED).flatMap((v) => Object.values(v).map((h) => JSON.parse(h.stored))), homes = HOMES.map((n) => JSON.parse(fs.readFileSync(new URL(`../demo_homes/${n}.json`, import.meta.url), "utf8")));
  for (const d of [...old, ...homes]) {
    const p = read(d), whole = (v) => Math.round(v * 100) / 100; for (const v of [...p.wallList.flatMap((w) => [...w.a, ...w.b]), ...p.room.flatMap((r) => r.p.flat()), ...p.openings.flatMap((o) => [o.width, o.height, o.sill])]) assert.equal(v, whole(v), "nothing gets millimetres by itself");
    const text = JSON.stringify(planToStorage(p)); assert.equal(JSON.stringify(planToStorage(read(JSON.parse(text)))), text);
  }
});
test("a drawing with millimetres is read, saved, copied to an assistant and exported without losing them, and the house is built in whole centimetres", async () => {
  const p = tool(HOUSE([0.15, 0.25, 0.1, 0.15, 0.1]), (X, rt) => { X.select("room", { id: "r1" }); X.field({ rv: "width" }, 2.1, "rtib"); X.field({ rv: "depth" }, 3.33, "rtid"); return rt.plan; }), x = p.wallList.find((w) => w.id === "v7").a[0]; assert.equal(x, 2.3);
  const q = tool(HOUSE([0.15, 0.1, 0.1, 0.15, 0.1]), (X, rt) => { X.select("room", { id: "r1" }); X.field({ rv: "width" }, 2.1, "rtib"); return rt.plan; }), at = q.wallList.find((w) => w.id === "v7").a[0]; assert.equal(at, 2.225);
  const once = JSON.stringify(planToStorage(q)); assert.equal(JSON.stringify(planToStorage(read(JSON.parse(once)))), once); assert.match(once, /2\.225/); assert.match(JSON.stringify(homeOf(q)), /2\.225/); const ifc = writeIfc(q); assert.match(typeof ifc === "string" ? ifc : JSON.stringify(ifc), /2\.225/);
  q.wallList[0].facade = "brick"; const file = JSON.stringify(planToStorage(q)), c = check(JSON.parse(file)); assert.equal(c.plan.wallList.find((w) => w.id === "v7").a[0], 2.225, "pasted back"); const askew = JSON.parse(file); askew.walls.find((w) => w.id === "v7").b[0] += 0.003; assert.equal(new Set(["a", "b"].map((e) => check(askew).plan.wallList.find((w) => w.id === "v7")[e][0])).size, 1, "a wall that is a hair askew is straight");
  const D = await buildHouseEverything(q), points = D.object.flatMap((o) => o.d).flatMap((d) => d.p || d.v || []).flat(3).filter(Number.isFinite); assert.ok(points.every((v) => Number.isInteger(v) || Math.abs(v * 100 - Math.round(v * 100)) < 1e-6));
});
test("one corner that is changed among the corners of a room leaves the others where their walls are", () => tool(HOUSE([0.15, 0.1, 0.1, 0.15, 0.1]), (X, rt) => {
  X.select("room", { id: "r1" }); X.field({ rv: "width" }, 2.1, "rtib"); const P = rt.plan.room[0].p, text = P.map((c) => c.map((v) => v.toFixed(2)).join("; ")); assert.ok(P.some((c) => c[0] === 2.225));
  text[3] = "0; 3.5"; X.select("room", { id: "r1" }); X.field({ rv: "corner" }, text.join("\n")); assert.deepEqual(rt.plan.room[0].p, [P[0], P[1], P[2], [0, 3.5]]); text.push("0; 2"); X.select("room", { id: "r1" }); X.field({ rv: "corner" }, text.join("\n")); assert.equal(rt.plan.room[0].p[1][0], P[1][0]);
}));
test("the whole-centimetre texts stay: nothing in the drawing tool says a millimetre", () => tool(HOUSE([0.15, 0.1, 0.1, 0.15, 0.1]), (X, rt) => { X.select("room", { id: "r1" }); X.field({ rv: "width" }, 2.1, "rtib"); const said = [...X.said, rt.wallText(rt.plan.wallList[6], 6), rt.insideHtml(rt.plan.room[0]), rt.roomText(rt.plan.room[1])].join(" "); assert.match(said, /2\.10/); assert.doesNotMatch(said.replace(/<[^>]*>/g, " "), /\d\.\d{3}/); }));
test("after hundreds of changes with written measures no two corners lie almost on each other, saved or not", async () => {
  const pairs = (p) => { const P = p.wallList.flatMap((w) => [w.a, w.b].map((q) => [w.storey || 0, ...q])), bad = []; for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const d = Math.hypot(P[i][1] - P[j][1], P[i][2] - P[j][2]); if (P[i][0] === P[j][0] && d > 1e-6 && d < 0.0045) bad.push([P[i], P[j]]); } return bad; };
  const only = /size inside|length|thickness|drag a wall|move a wall|drag a corner/; for (const [i, home] of HOMES.entries()) for (let n = 0; n < 6; n++) { let last; const list = steps(9000 + i * 100 + n, 120).filter((s) => only.test(s[0] ?? s.name)); await play(home, list, { sabotage: (rt) => { last = rt; } }); assert.deepEqual(pairs(last.plan), [], `${home} ${n}`); assert.deepEqual(pairs(saved(last.plan)), []); }
});
