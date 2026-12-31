/* A wall that is higher at one end than at the other (wall-top.js, top-build.js), measured in the finished house: the walls, the ceiling and the roof meet without a gap, and what hangs, stands and is painted there follows. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { finite, heights, triangles } from "./house-measure.mjs";
const F = "../custom_components/windowlit/www/windowlit/fn/", load = (n) => import(F + n + ".js"), { planForm, planToStorage } = await load("planbuild-format"), { buildHouseEverything: build, planMode, inside } = await load("planbuild"), { leanOf, topsFrom } = await load("wall-top"), { ceilAt } = await load("room-at"), { amountsOf } = await load("room-amounts"), { writeIfc } = await load("plan-export-ifc"), { leaningBody } = await load("draw3d-tops");
const { asNew } = await load("old-words"), again = async (p) => planForm(await asNew(JSON.parse(JSON.stringify(planToStorage(p)))));   // saved, and read as the card reads it
const BOX = [[0, 0], [6, 0], [6, 4], [0, 4]], ELL = [[0, 0], [8, 0], [8, 4], [5, 4], [5, 7], [0, 7]], SKEW = [[0, 0], [6, 0.7], [5.4, 5], [-0.6, 4.2]], near = (a, b, e = 0.001, what = "") => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b} ${what}`);
const house = (R, H, more = {}) => ({ v: 1, roof: "flat", wallList: R.map((a, i) => ({ id: "w" + i, a, b: R[(i + 1) % R.length], t: more.t?.[i % 2] || 0.2, tops: [H[i], H[(i + 1) % R.length]] })), room: [{ id: "r", nameLabel: "Room", p: R }], openings: [], ...more.plan });
const RIDGE = { v: 1, roof: "flat", wallList: [[[0, 0], [6, 0], 2.4, 2.4], [[6, 0], [6, 2], 2.4, 3.5], [[6, 2], [6, 4], 3.5, 2.4], [[6, 4], [0, 4], 2.4, 2.4], [[0, 4], [0, 2], 2.4, 3.5], [[0, 2], [0, 0], 3.5, 2.4]].map(([a, b, p, q], i) => ({ id: "w" + i, a, b, t: 0.2, tops: [p, q] })), room: [{ id: "r", nameLabel: "Room", p: BOX }], openings: [] };
const CASES = { "one slope": house(BOX, [2.2, 2.2, 3.4, 3.4]), "four heights": house(BOX, [2.2, 2.6, 3.4, 2.9]), "one high corner": house(BOX, [2.4, 2.4, 2.4, 3.6]), "no right angles": house(SKEW, [2.3, 3.1, 3.4, 2.2]), "an L": house(ELL, [2.4, 2.4, 3, 3.2, 3.6, 3.6]), "walls of two thicknesses": house(BOX, [2.2, 2.2, 3.4, 3.4], { t: [0.2, 0.3] }), "a ridge": RIDGE };
for (const [name, raw] of Object.entries(CASES)) test(`${name}: no gap of a millimetre between a wall and the ceiling over it, and each wall is as high as it was drawn`, async () => {
  const p = planForm(structuredClone(raw)), d = await build(p), { dx, dz } = planMode(p), W = triangles(d, /^vagg_w/), C = triangles(d, /^tak_r$/); let n = 0; assert.ok(finite(d));
  p.wallList.forEach((w, k) => { const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), u = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L];
    for (let s = 0.12; s < L - 0.11; s += 0.0671) for (const o of [-w.t / 2 + 0.012, 0.007, w.t / 2 - 0.012]) {
      const x = w.a[0] + u[0] * s - u[1] * o, z = w.a[1] + u[1] * s + u[0] * o, top = heights(W, x + dx, z + dz), lid = heights(C, x + dx, z + dz), [p0, p1] = raw.wallList[k].tops; assert.ok(top.length, `${w.id} at ${s}`); if (!lid.length) { assert.ok(!inside([x, z], raw.room[0].p), `a ceiling at ${x}, ${z}`); continue; }
      const gap = Math.min(...lid) - Math.max(...top); assert.ok(gap < 0.001, `${w.id} at ${s.toFixed(2)}, ${o}: a gap of ${gap}`); if (Math.abs(o) < 0.01) near(Math.max(...top), p0 + (p1 - p0) * s / L, 0.02, `${w.id} at ${s.toFixed(2)}`); n++;
    } }); assert.ok(n > 300);
  assert.deepEqual(planToStorage(await again(p)), planToStorage(p), "saved and read again");
});
test("the room knows its ceiling: at a point, for the paint, for the air of the export and on the drawing", async () => {
  const raw = house(BOX, [2.4, 2.4, 4, 4]); raw.openings = [{ id: "o", wall: "w2", type: "windowPane", pos: 3, width: 1, height: 1, sill: 2.6 }]; const p = planForm(raw), d = await build(p), { dx, dz } = planMode(p), r = d.room[0]; assert.equal(p.openings[0].sill, 2.6);
  for (const z of [0.5, 2, 3.5]) near(ceilAt(d, r, 3 + dx, z + dz) - (r.y || 0), 2.4 + 0.4 * z, 0.02, `at ${z}`); globalThis.self ??= globalThis;
  const [a] = amountsOf({ _data: d, _hass: { states: {}, entities: {}, devices: {}, areas: {}, language: "en", config: {} }, config: {}, _conf: {}, _items: {} }); near(a.floor, 5.8 * 3.8, 0.02); near(a.wall, 5.8 * (2.44 + 3.96) - 1 + 2 * 3.8 * 3.2, 0.15); near(a.openings, 1, 0.01);
  const { p: P, i } = leaningBody(p, p.room[0], () => 0, (h) => h); let v = 0; for (let k = 0; k < i.length; k += 3) { const [q, s, t] = [0, 1, 2].map((j) => P.slice(i[k + j] * 3, i[k + j] * 3 + 3)); v += (q[0] * (s[1] * t[2] - s[2] * t[1]) - q[1] * (s[0] * t[2] - s[2] * t[0]) + q[2] * (s[0] * t[1] - s[1] * t[0])) / 6; } near(v, 24 * 3.2, 0.001, "m³, turned outwards");
  const ifc = writeIfc(p); assert.match(ifc, /IFCTRIANGULATEDFACESET/); assert.match(ifc, /'Tessellation'/); assert.match(ifc, /IFCROOF\([^\n]*FLAT_ROOF/);
});
test("a lamp in the ceiling hangs from the ceiling where it is", async () => {
  const W = new URL("../custom_components/windowlit/www/windowlit/fn/", import.meta.url), K = await load("kit"); await K.types(async (f) => JSON.parse(await readFile(new URL(f, W), "utf8"))); const kinds = Object.keys(K.TYPES).filter((k) => K.TYPES[k].modeKey === "roof" && K.TYPES[k].upDrawn === undefined); assert.ok(kinds.length > 0);
  const p = planForm(house(BOX, [2.4, 2.4, 4, 4])), d = await build(p), { dx, dz } = planMode(p); for (const type of kinds.slice(0, 5)) for (const z of [0.6, 2, 3.4]) near(K.ceilingOver(d, { type, x: 3 + dx, z: z + dz, y: d.room[0].y || 0 }), 2.4 + 0.4 * z, 0.02, `${type} at ${z}`);
});
test("where something else says how high a wall goes the heights are kept and do not count", () => {
  const why = (raw) => { const p = planForm(raw); return leanOf(p).why(p.wallList.find((w) => w.tops)); }, one = (more) => { const h = house(BOX, [2.4, 2.4, 3, 3]); return { ...h, ...more(h) }; };
  assert.equal(why(one(() => ({}))), ""); assert.equal(why(one(() => ({ roof: "gableRoof", bodyList: [{ id: "k1", roof: { form: "gableRoof" } }] }))), "roof"); assert.equal(why(one((h) => ({ storeys: 2, bodyList: [{ id: "k1", storeys: 2 }], wallList: [...h.wallList, ...h.wallList.map(({ tops, ...w }) => ({ ...w, id: "u" + w.id, storey: 1 }))], room: [...h.room, { ...h.room[0], id: "u", storey: 1 }] }))), "floor");
  assert.deepEqual([topsFrom([2, 3]), topsFrom(["2.5", 20]), topsFrom([null, 3]), topsFrom(3), topsFrom([1, 2, 3])], [[2, 3], [2.5, 8], null, null, null]);
});
test("a house without such walls is built exactly as before: none of this is fetched or stored", async () => {
  const raw = house(BOX, [2.4, 2.4, 2.4, 2.4]); for (const w of raw.wallList) delete w.tops; const p = planForm(raw), d = await build(p); assert.equal(JSON.stringify(planToStorage(p)).includes("tops"), false); assert.equal(d.room.some((r) => r.leans || r.holes || r.whole), false);
  const q = planForm(house(BOX, [2.4, 2.4, 2.4, 2.4])), e = await build(q), top = (x) => Math.max(...x.object.flatMap((o) => o.d.flatMap((g) => g.p.filter((_, i) => i % 3 === 1)))); near(top(e), top(d), 0.01, "level tops are a level house");
});
