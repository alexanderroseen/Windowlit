// A house with walls that are higher at one end and floors with holes, out as IFC and in again: the same drawing within a centimetre, and the same ceilings. And how other programs write the same things.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { house as other } from "./plan-ifc-house.mjs";
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL("http://localhost/");
const F = "../custom_components/windowlit/www/windowlit/fn/", D = new URL(F + "../demo_homes/", import.meta.url), load = (n) => import(F + n + ".js");
const { planForm } = await load("planbuild-format"), { translateData } = await load("field-names"), { writeIfc } = await load("plan-export-ifc"), { readHome } = await load("plan-import"), { read } = await load("plan-import-ifc"), { leanOf } = await load("wall-top"), { ringOf } = await load("floor-holes"), { ceilingOf, floorOf, bodyIn } = await load("storey-heights");
const sq = (x, z, a, b) => [[x, z], [x + a, z], [x + a, z + b], [x, z + b]], BOX = sq(0, 0, 8, 6), SKEW = [[0, 0], [8, 0], [8.6, 6], [0, 6]], L = [[0, 0], [9, 0], [9, 4], [5, 4], [5, 8], [0, 8]];
const round = (p, s, tops = {}, more = {}) => p.map((a, i) => ({ id: `w${s}${i}`, a, b: p[(i + 1) % p.length], t: 0.2, storey: s, ...(tops[i] ? { tops: tops[i] } : {}), ...more }));
export const HOUSES = {
  "one floor that rises to the south, with a high window": { v: 1, roof: "flat", ceilHeight: 2.5, wallList: [...round(BOX, 0, { 0: [2.4, 2.4], 1: [2.4, 4.1], 2: [4.1, 4.1], 3: [4.1, 2.4] }), { id: "in", a: [5, 0], b: [5, 6], t: 0.1 }], room: [{ id: "a", nameLabel: "Studio", p: sq(0, 0, 5, 6) }, { id: "b", nameLabel: "Bath", p: sq(5, 0, 3, 6), floor: -0.2, ceilHeight: 2.2 }],
    openings: [{ id: "o1", wall: "w02", type: "windowPane", pos: 4, width: 1.6, height: 1.2, sill: 2.6 }, { id: "o2", wall: "w00", type: "door", pos: 2, width: 0.9, height: 2.1 }, { id: "o3", wall: "in", type: "door", pos: 3, width: 0.8, height: 2 }] },
  "two floors, with holes in the middle and at the side, under a ceiling with a ridge": { v: 1, roof: "flat", storeys: 2, ceilHeight: 2.7, bodyList: [{ id: "k1", storeys: 2, ceilHeight: 2.7, ceilings: [2.7, 2.3], roof: { form: "flat" } }],
    wallList: [...round(BOX, 0), ...round(BOX, 1).filter((w) => !["w11", "w13"].includes(w.id)), { id: "e1", a: [8, 0], b: [8, 3], t: 0.2, storey: 1, tops: [2.3, 3.9] }, { id: "e2", a: [8, 3], b: [8, 6], t: 0.2, storey: 1, tops: [3.9, 2.3] }, { id: "x1", a: [0, 6], b: [0, 3], t: 0.2, storey: 1, tops: [2.3, 3.9] }, { id: "x2", a: [0, 3], b: [0, 0], t: 0.2, storey: 1, tops: [3.9, 2.3] }],
    room: [{ id: "low", nameLabel: "Hall", p: BOX }, { id: "up", nameLabel: "Loft", storey: 1, p: BOX, holes: [{ p: sq(2, 2, 2, 1.5) }, { p: sq(6, 0, 2, 2.2) }, { p: [[0.4, 4.2], [1.6, 4.4], [1, 5.6]] }] }], openings: [{ id: "o1", wall: "e1", type: "windowPane", pos: 1.8, width: 0.8, height: 1, sill: 1 }] },
  "a slanting floor upstairs with a hole like an L, turned and with a skew wall": { v: 1, roof: "flat", storeys: 2, ceilHeight: 2.6, north: 112, wallList: [...round(SKEW, 0), ...round(SKEW, 1, { 0: [2.1, 2.1], 1: [2.1, 3.9], 2: [3.9, 3.9], 3: [3.9, 2.1] })],
    room: [{ id: "a", nameLabel: "Hall", p: SKEW }, { id: "b", nameLabel: "Attic", storey: 1, p: SKEW, holes: [{ p: [[2, 2], [5, 2], [5, 3], [3.5, 3], [3.5, 4.5], [2, 4.5]] }] }], openings: [{ id: "d", type: "door", wall: "w00", pos: 2, width: 0.9, height: 2.1 }] },
  "an L with two buildings, a round wall and a hole over two rooms": { v: 1, roof: "flat", storeys: 2, north: 37, bodyList: [{ id: "k1", storeys: 2, ceilHeight: 2.6, floor: 0.3, roof: { form: "flat" } }, { id: "k2", type: "garage", storeys: 1, ceilHeight: 2.4, roof: { form: "flat" } }], ceilHeight: 2.6,
    wallList: [...round(L, 0), ...round(L, 1, { 0: [2.6, 3.4], 5: [2.2, 2.6] }).map((w) => (w.id === "w14" ? { ...w, arc: 60 } : w)), { id: "mid", a: [5, 0], b: [5, 4], t: 0.1, storey: 1 }, ...round(sq(12, 0, 4, 6), 0, { 1: [2.4, 3], 2: [3, 3], 3: [3, 2.4] }, { body: "k2" }).map((w) => ({ ...w, id: "g" + w.id }))],
    room: [{ id: "low", nameLabel: "Hall", p: L }, { id: "u1", nameLabel: "West", storey: 1, p: [[0, 0], [5, 0], [5, 8], [0, 8]], holes: [{ p: sq(3.5, 1, 1.5, 2) }] }, { id: "u2", nameLabel: "East", storey: 1, p: sq(5, 0, 4, 4), holes: [{ p: sq(5, 1, 1, 2) }] }, { id: "gar", nameLabel: "Garage", body: "k2", p: sq(12, 0, 4, 6) }], openings: [{ id: "o1", wall: "gw01", type: "garageDoor", pos: 3, width: 2.4, height: 2.1 }] },
};
const near = (a, b, what) => { [a, b] = [a, b].map((x) => [x].flat(4).map((v) => v ?? 0)); assert.equal(a.length, b.length, `${what}: ${a} and ${b}`); a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 0.01, `${what}: ${a} and ${b}`)); };
/** Everything about the house that a file can say, one by one. */
export function same(p, q) {
  for (const k of ["wallList", "room", "openings", "bodyList"]) assert.equal(q[k].length, p[k].length, k); near(q.north || 0, p.north || 0, "north");
  p.bodyList.forEach((k, i) => { const m = q.bodyList[i]; assert.equal(m.storeys, k.storeys); assert.equal(m.roof.form, k.roof.form); for (let s = 0; s < k.storeys; s++) { near(floorOf(m, s), floorOf(k, s), "floor"); near(ceilingOf(m, s), ceilingOf(k, s), "ceiling of storey " + s); } });
  const house = (P, x) => P.bodyList.findIndex((k) => k.id === (x.body || P.bodyList[0].id)), walls = new Map(), [A, B] = [leanOf(p), leanOf(q)]; let least = 0; assert.equal(!A, !B);
  for (const w of p.wallList) { const v = q.wallList.find((x) => x.storey === w.storey && house(q, x) === house(p, w) && [...x.a, ...x.b].every((n, i) => Math.abs(n - [...w.a, ...w.b][i]) < 0.01) && ![...walls.values()].includes(x)); assert.ok(v, "wall " + w.id); walls.set(w.id, v); near(v.t, w.t, "thickness of " + w.id); near(v.arc || 0, w.arc || 0, "arc"); near(v.tops || [], w.tops || [], "tops of " + w.id);
    if (A) { const len = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]); assert.equal(B.why(v), A.why(w)); for (let i = 0; i <= 10; i++) { const [a, b] = [A.top(w, len * i / 10), B.top(v, len * i / 10)]; assert.equal(a == null, b == null, "top of " + w.id); near(a, b, `top of ${w.id} at ${i}`); least += a != null; } } }
  for (const r of p.room) { const s = q.room.find((x) => x.nameLabel === r.nameLabel && x.storey === r.storey && house(q, x) === house(p, r) && Math.abs(x.p[0][0] - r.p[0][0]) + Math.abs(x.p[0][1] - r.p[0][1]) < 0.01); assert.ok(s, "room " + r.nameLabel); near(s.p, r.p, "room " + r.id); near(s.floor || 0, r.floor || 0, "its floor"); near(s.ceilHeight ?? ceilingOf(bodyIn(q, s), s.storey), r.ceilHeight ?? ceilingOf(bodyIn(p, r), r.storey), "its ceiling"); assert.equal(s.ceilHeight == null, r.ceilHeight == null || Math.abs(r.ceilHeight - ceilingOf(bodyIn(p, r), r.storey)) < 0.002, "a ceiling of its own");
    assert.equal(s.holes?.length, r.holes?.length, "holes of " + r.nameLabel); near((s.holes || []).map((h) => h.p), (r.holes || []).map((h) => h.p), "holes"); near(ringOf(s), ringOf(r), "the floor that is left"); const [a, b] = [A?.rooms.get(r.id), B?.rooms.get(s.id)]; assert.equal(!a, !b, "the ceiling of " + r.id); if (a) near([b.low, b.high], [a.low, a.high], "the ceiling of " + r.id); }
  for (const o of p.openings) { const v = q.openings.find((x) => x.wall === walls.get(o.wall).id && ["pos", "width", "height", "sill"].every((f) => Math.abs((x[f] || 0) - (o[f] || 0)) < 0.01)); assert.ok(v, "opening " + o.id + JSON.stringify([o, q.openings])); }
  return least;
}
const back = async (p) => { const r = await readHome(new File([writeIfc(p)], "home.ifc")); return { r, q: planForm(r.plan) }; };
for (const [name, raw] of Object.entries(HOUSES)) test("the same after IFC: " + name, async () => {
  const p = planForm(raw), { r, q } = await back(p); assert.ok(same(p, q) > 0, "some wall leans"); assert.deepEqual(r.left, []); assert.ok(p.room.some((x) => leanOf(p).rooms.has(x.id)));
  const again = await back(q); same(p, again.q);   // and once more
});
test("the example homes are the same after IFC, and their files say nothing new", async () => {
  const L = readdirSync(D).filter((n) => n.endsWith(".json")); assert.equal(L.length, 5);
  for (const n of L) { const p = planForm(translateData(JSON.parse(readFileSync(new URL(n, D))))), { q } = await back(p); try { same(p, q); } catch (e) { e.message = n + ": " + e.message; throw e; } assert.doesNotMatch(writeIfc(p), /'top_a'|'hole_|'FootPrint'/); }
});
test("heights that the roof rules over, and holes on the lowest floor, are kept in the file", async () => {
  const p = planForm({ v: 1, roof: "gableRoof", roofPitch: 30, bodyList: [{ id: "k1", roof: { form: "gableRoof", slope: 30 } }], wallList: round(BOX, 0, { 1: [2.4, 4] }), room: [{ id: "a", nameLabel: "Hall", p: BOX, holes: [{ p: sq(1, 1, 1, 1) }] }], openings: [] }), { q } = await back(p); same(p, q); assert.equal(leanOf(q).why(q.wallList.find((w) => w.tops)), "roof");
});

// ---- as other programs write it
const foreign = async (extra) => (await read(new File([other("IFC4", "m", extra)], "a.ifc"))).drawing;
test("a wall cut by a leaning plane, and one drawn from the front, have two heights", async () => {
  const d = await foreign(({ add, place, point, n, level, storey, product, rel, rep, shape, box, dir, frame }) => {
    const plane = (z) => add("PLANE", add("AXIS2PLACEMENT3D", point(0, 0, z), dir(-0.2, 0, 1), dir(1, 0, 0.2))), half = (z) => add("HALFSPACESOLID", plane(z), ".F."), cut = (b, h) => add("BOOLEANCLIPPINGRESULT", ".DIFFERENCE.", b, h), w = [];
    w.push(product("WALL", "Cut", place(level, 0, 20, 0), shape(rep(cut(box(5, 0.2, 5), half(2.4))))));
    const ring = [[0, 0], [5, 0], [5, 3.4], [0, 2.4]], line = add("POLYLINE", "(" + [...ring, ring[0]].map((q) => point(...q)) + ")"), at = add("AXIS2PLACEMENT3D", point(0, 0.1, 0), dir(0, -1, 0), dir(1, 0, 0));
    w.push(product("WALL", "Front", place(level, 0, 25, 0), shape(rep(add("EXTRUDEDAREASOLID", add("ARBITRARYCLOSEDPROFILEDEF", ".AREA.", null, line), at, dir(0, 0, 1), n(0.2))))));
    const ridge = [[0, 0], [5, 0], [5, 2.4], [2.5, 4], [0, 2.4]], bend = add("POLYLINE", "(" + [...ridge, ridge[0]].map((q) => point(...q)) + ")"); w.push(product("WALL", "Gable", place(level, 0, 30, 0), shape(rep(add("EXTRUDEDAREASOLID", add("ARBITRARYCLOSEDPROFILEDEF", ".AREA.", null, bend), at, dir(0, 0, 1), n(0.2))))));
    rel("CONTAINEDINSPATIALSTRUCTURE", "(" + w + ")", storey);
  }), t = d.walls.filter((w) => w.tops && Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) > 4); assert.equal(t.length, 2); assert.equal(d.walls.filter((w) => w.tops).length, 4);   // the gable is two walls: plan-ifc-gable.test.mjs
  for (const w of t) { const h = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]); near(h, 5, "length"); near(w.t, 0.2, "thickness"); near([...w.tops].sort(), [2.4, 3.4], "its heights"); }
});
test("rooms written as faces are read, and an opening in a floor is a hole in the room over it", async () => {
  const faces = (o, ring, h) => { const P = [...ring.map((q) => [...q, 0]), ...ring.map((q) => [...q, h])].map((q) => o.point(...q)), n = ring.length, up = ring.map((_, i) => i + n), F = [ring.map((_, i) => n - 1 - i), up, ...ring.map((_, i) => [i, (i + 1) % n, (i + 1) % n + n, i + n])]; return o.add("FACETEDBREP", o.add("CLOSEDSHELL", "(" + F.map((f) => o.add("FACE", "(" + o.add("FACEOUTERBOUND", o.add("POLYLOOP", "(" + f.map((i) => P[i]) + ")"), ".T.") + ")")) + ")")); };
  let S; const ell = [[0, 0], [3, 0], [3, 2], [1, 2], [1, 3], [0, 3]];
  const d = await foreign((o) => { S = o.product("SPACE", "Ell", o.place(o.level, 20, 0, 0), o.shape(o.rep(faces(o, ell, 2.5))), "'Ell'", ".ELEMENT."); o.rel("AGGREGATES", o.storey, "(" + S + ")");
    const slab = o.product("SLAB", "Slab", o.place(o.level, 0, 0, 2.7), o.shape(o.rep(o.box(8, 6, 0.3, 4, 3))), null, ".FLOOR."), hole = o.product("OPENINGELEMENT", "Stair", o.place(o.level, 1, 1, 2.6), o.shape(o.rep(faces(o, [[0, 0], [2, 0], [2, 1.5], [0, 1.5]], 0.6)))); o.rel("CONTAINEDINSPATIALSTRUCTURE", "(" + slab + ")", o.storey); o.rel("VOIDSELEMENT", slab, hole); });
  const r = d.rooms.find((x) => x.name === "Ell"); assert.equal(r.p.length, 6); const w = Math.max(...r.p.map((q) => q[0])) - Math.min(...r.p.map((q) => q[0])), h = Math.max(...r.p.map((q) => q[1])) - Math.min(...r.p.map((q) => q[1])); near([w, h].sort(), [3, 3], "its size");
  const holes = d.rooms.flatMap((x) => (x.holes || []).map((q) => [x.floor, q])); assert.equal(holes.length, 1); assert.equal(holes[0][0], 1); assert.equal(holes[0][1].p.length, 4); assert.equal(d.rooms.filter((x) => !x.floor && x.holes).length, 0);
});
