import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

// A sink on a worktop goes down into it (worktop-sinks.js): deep enough, with nothing of the cabinet in the bowl, and with no hole left when it is gone.
globalThis.self ??= globalThis;
const base = new URL("../custom_components/windowlit/www/windowlit/fn/", import.meta.url), load = (n) => import(new URL(n + ".js", base));
const kit = await load("kit"), { BOWLS, DEPTH, inHand } = await load("worktop-sinks");
const registry = await kit.types(async (path) => JSON.parse(await readFile(new URL(path, base), "utf8")));
await Promise.all(["insetSink", "drawerBaseRow", "photoFridge"].map((t) => kit.templates({ fm_a: { type: t } })));

const EMPTY = { object: [], material: {}, room: [] };
const put = (type, x, z, y = 0, more = {}) => ({ type, nameLabel: type, x, z, y, aimDir: 0, m: registry[type].m, f: registry[type].f, ...more });
const lay = (house, layer) => kit.layerOn(house, layer).d;
const get = (d, n) => d.object.find((o) => o.n === n);
const shape = (o) => JSON.stringify(o.d);
/** What is seen straight from above at a point, in metres: { n, y } of the highest thing. */
function above(d, x, z) {
  let top = { n: null, y: -Infinity };
  for (const o of d.object) for (const { p, i } of o.d) for (let t = 0; t < i.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => i[t + k] * 3).map((k) => [p[k] / 100, p[k + 1] / 100, p[k + 2] / 100]), q = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]); if (Math.abs(q) < 1e-9) continue;
    const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / q, v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / q; if (u < -1e-9 || v < -1e-9 || u + v > 1 + 1e-9) continue;
    const y = u * a[1] + v * b[1] + (1 - u - v) * c[1]; if (y > top.y) top = { n: o.n, y };
  }
  return top;
}
/** The middle and a grid of points in each bowl, in the house. */
const points = (f) => BOWLS[f.type](f.m[0] / 100, f.m[1] / 100).map(([u1, u2, w1, w2]) => [0.5, 0.03, 0.2, 0.36, 0.65, 0.81, 0.97].flatMap((i) => [0.5, 0.03, 0.35, 0.65, 0.97].map((j) => {
  const v = (f.aimDir || 0) * Math.PI / 180, x = u1 + (u2 - u1) * i - f.m[0] / 200, z = f.m[1] / 200 - w1 - (w2 - w1) * j; return [f.x + x * Math.cos(v) + z * Math.sin(v), f.z - x * Math.sin(v) + z * Math.cos(v)];
})));
function isSunk(d, id, f, top, least = 0.12) {
  for (const bowl of points(f)) {
    const [x, z] = bowl[0], floor = above(d, x, z); assert.ok(top - floor.y >= least, `${id}: the bowl is ${Math.round((top - floor.y) * 1000) / 10} cm deep`);
    for (const [x, z] of bowl) { const q = above(d, x, z); assert.equal(q.n, id, "only the sink is seen in the bowl, not " + q.n); }
  }
}
const slab = (n, m, x1, x2, y1, y2, z1, z2) => { const p = [], i = []; for (const y of [y1, y2]) p.push(x1, y, z1, x2, y, z1, x2, y, z2, x1, y, z2); for (const [a, b, c, e] of [[0, 1, 2, 3], [4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]]) i.push(a, b, c, a, c, e); return { n, d: [{ m, p, i }] }; };
const bench = (x, z, more = {}) => put("drawerBaseRow", x, z, 0, { m: [240, 63, 88], ...more });

for (const type of ["insetSink", "doubleInsetSink"]) for (const aimDir of [0, 90, 37]) test(`${type} is at least 12 cm deep in a worktop, turned ${aimDir} degrees`, () => {
  const layer = { fm_bench1: bench(3, 3, { aimDir }), fm_sink01: put(type, 3, 3, 0.88, { aimDir }) }, d = lay(EMPTY, layer);
  isSunk(d, "fm_sink01", layer.fm_sink01, 0.88); assert.equal(d.sunkIn.length, 1); assert.equal(d.sunkIn[0].on, "fm_bench1"); assert.equal(d.sunkIn[0].depth, DEPTH);
  /* The rim still lies on the worktop, and the outside of the bench is untouched. */
  const box = (o) => { const l = [0, 1, 2].map((k) => o.d.flatMap((q) => q.p.filter((_, j) => j % 3 === k))); return l.flatMap((v) => [Math.min(...v), Math.max(...v)]).map((v) => Math.round(v * 10) / 10); };
  assert.deepEqual(box(get(d, "fm_bench1")), box(get(lay(EMPTY, { fm_bench1: layer.fm_bench1 }), "fm_bench1")));
});

test("a sink across two cabinets, and one in the worktop of the house's own kitchen", () => {
  const two = { fm_bench1: bench(2, 3, { m: [200, 63, 88] }), fm_bench2: bench(4, 3, { m: [200, 63, 88] }), fm_sink01: put("doubleInsetSink", 3, 3, 0.88) };
  isSunk(lay(EMPTY, two), "fm_sink01", two.fm_sink01, 0.88);
  const house = { ...EMPTY, material: { stone: { c: "#222222" }, wood: { c: "#eeeeee" } }, object: [slab("mobel_kitchen_worktop", "stone", 100, 400, 86, 90, 200, 262), slab("mobel_kitchen_cabinet", "wood", 102, 398, 0, 86, 203, 262)] }, before = JSON.stringify(house.object);
  const own = { fm_sink01: put("insetSink", 2.5, 2.31, 0.9) }, d = lay(house, own); isSunk(d, "fm_sink01", own.fm_sink01, 0.9);
  assert.equal(d.sunkIn[0].m, "stone"); assert.equal(JSON.stringify(house.object), before, "the house itself is not changed");
});

const b = bench(3, 3), plain = shape(get(lay(EMPTY, { fm_bench1: b }), "fm_bench1")), sinkAt = (x, more) => ({ fm_bench1: b, fm_sink01: put("insetSink", x, 3, 0.88, more) });
test("no hole is left when the sink is moved, hidden or removed", () => {
  const first = lay(EMPTY, sinkAt(2.6)); assert.notEqual(shape(get(first, "fm_bench1")), plain); assert.equal(shape(kit.orgObject(first, "fm_bench1")), plain, "measured, copied and moved without the hole");
  const layer = sinkAt(3.4), moved = lay(EMPTY, layer); isSunk(moved, "fm_sink01", layer.fm_sink01, 0.88); assert.notEqual(shape(get(moved, "fm_bench1")), shape(get(first, "fm_bench1")));
  for (const gone of [sinkAt(2.6, { hidden: true }), { fm_bench1: b }, { fm_bench1: b, fm_sink01: put("insetSink", 8, 8) }]) { const d = lay(EMPTY, gone); assert.equal(shape(get(d, "fm_bench1")), plain); assert.equal(d.sunkIn, undefined); }
});

test("a sink and a worktop that come with the drawn home: the saved layer moves or hides the sink", () => {
  const plan = sinkAt(2.6), home = { ...lay(EMPTY, plan), planItems: plan }, m = kit.furnitureMeasure(kit.layerOn(home, { fm_other1: put("photoFridge", 7, 3) }).d, "item_sink01");
  isSunk(lay(home, { fm_other1: put("photoFridge", 7, 3) }), "fm_sink01", plan.fm_sink01, 0.88);
  const d = lay(home, { item_sink01: { x: m.x + 0.8, z: m.z, y: m.y, aimDir: 0 } }), at = sinkAt(3.4).fm_sink01; isSunk(d, "fm_sink01", at, 0.88); assert.equal(d.sunkIn.length, 1);
  for (const [x, z] of points(plan.fm_sink01)[1]) { const q = above(d, x, z); assert.ok(q.y > 0.87, "the worktop is whole where the sink was"); }
  assert.equal(shape(get(lay(home, { item_sink01: { hidden: true } }), "fm_bench1")), plain);
});

test("without a worktop under it a sink is drawn as it always was", () => {
  const alone = (layer) => shape(get(lay(EMPTY, layer), "fm_sink01")), high = put("insetSink", 3, 3, 0.88), before = shape(kit.buildObject("fm_sink01", high).o);
  assert.equal(alone({ fm_sink01: high }), before); assert.equal(alone({ fm_sink01: high, fm_bench1: bench(3, 3.4) }), before, "partly beside the worktop"); assert.equal(alone({ fm_sink01: high, fm_bench1: bench(3, 3, { m: [240, 63, 60] }) }), before, "a bench far below");
  const low = { fm_sink01: put("insetSink", 3, 3, 0.05), fm_bench1: bench(3, 3, { m: [240, 63, 5] }) }; assert.equal(lay(EMPTY, low).sunkIn, undefined, "no room for a bowl");
});

test("in the hand: deep where its hole is, otherwise the hole is covered", () => {
  const f = put("insetSink", 2.6, 3, 0.88), d = lay(EMPTY, { fm_bench1: bench(3, 3), fm_sink01: f }), hand = (more) => inHand(d, { id: "fm_sink01", ...f, ...more });
  assert.deepEqual(hand(), { sunk: DEPTH }); assert.equal(hand({ x: 2.7 }).lids[0].rings.length, 2); assert.equal(hand({ y: 1.2 }).lids.length, 1); assert.deepEqual(inHand(d, { id: "fm_other1", ...f }), {}); assert.deepEqual(inHand(EMPTY, { id: "fm_sink01", ...f }), {});
});

test("the bowls of an island, a vanity unit and a kitchen row are drawn deep and closed", () => {
  for (const [type, least, w] of [["islandHobSink", 0.12, null], ["vanityUnit", 0.08, null], ["kitchenRow", 0.12, null], ["outdoorkitchen", 0.12, null]]) {
    const f = put(type, 0, 0), d = { object: [kit.buildObject("fm_a", f).o] }, [b, dd] = f.m.map((v) => v / 100), grid = Array.from({ length: 60 }, (_, i) => Array.from({ length: 24 }, (_, j) => above(d, (i + 0.5) / 60 * b - b / 2, (j + 0.5) / 24 * dd - dd / 2).y));
    const counts = {}; for (const y of grid.flat()) if (y > 0) counts[y.toFixed(2)] = (counts[y.toFixed(2)] || 0) + 1; const top = +Object.entries(counts).sort((p, q) => q[1] - p[1])[0][0];   // the worktop is the largest level
    const deep = grid.flat().filter((y) => y < top - least); assert.ok(deep.length > 5, `${type}: a bowl ${least * 100} cm deep`); assert.ok(Math.min(...deep) > top - 0.25, type + ": the bowl has a bottom");
  }
});

test("two fridges beside each other have different notes, and one alone looks as before", () => {
  for (const type of ["photoFridge", "twinDoorFridge"]) {
    const f = put(type, 3, 3), w = f.m[0] / 100, moved = (o, x) => JSON.stringify(o.d.map((q) => ({ ...q, m: q.m.replace(/fm_[a-z]+\d/, "fm_"), p: q.p.map((v, j) => Math.round((j % 3 ? v : v - x * 100) * 10) / 10) })));
    const layer = { fm_fridge1: f, fm_fridge2: { ...f, x: 3 + w }, fm_fridge3: { ...f, x: 3 + 2 * w }, fm_fridge4: { ...f, x: 12 } }, d = lay(EMPTY, layer), l = Object.entries(layer).map(([id, q]) => moved(get(d, id), q.x)), plain = moved(kit.buildObject("fm_fridge1", f).o, 3);
    assert.equal(l[0], plain); assert.equal(l[3], plain, "far away"); assert.equal(new Set(l.slice(0, 3)).size, 3, type); assert.deepEqual(d.unlike, { fm_fridge2: 1, fm_fridge3: 2 });
  }
});

test("what is round is round close by, within the limit for a model", () => {
  const triangles = (type) => kit.buildObject("fm_a", put(type, 0, 0)).o.d.reduce((n, q) => n + q.i.length / 3, 0);
  for (const [type, least] of [["spottedRug", 400], ["insetSink", 700], ["doubleInsetSink", 700], ["islandHobSink", 1300], ["utilitySink", 500]]) { const n = triangles(type); assert.ok(n >= least && n <= 1500, `${type}: ${n} triangles`); }
});

test("a sink from the catalogue lands on the worktop and not on the floor under it", () => { for (const type of Object.keys(BOWLS)) assert.equal(registry[type].modeKey, "surface", type); });
