// The plot in the 3D preview of the drawing tool is the one that is drawn, not a green plate (TOMT-3D).
import test from "node:test";
import assert from "node:assert/strict";
const F = "../custom_components/windowlit/www/windowlit/fn/", { THREE } = await import("./lamp-home.mjs"), D = await import(F + "draw3d-plot.js"), { r3Methods } = await import(F + "draw3d.js");
const box = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], W = box(0, 0, 8, 6);
const plan = (more = {}) => ({ use: true, ceilHeight: 2.4, roof: "none", building: { type: "house" }, wallList: W.map((a, i) => ({ id: "w" + i, storey: 0, a, b: W[(i + 1) % 4], t: 0.2 })), openings: [], room: [{ id: "r", storey: 0, p: W, type: "room", nameLabel: "Hall" }],
  plot: { p: box(-8, -8, 16, 14) }, mark: [{ id: "m1", sort: "tiles", p: box(3, 6.5, 4, 13) }], deck: [{ id: "d1", p: box(8.1, 0, 11, 6), h: 0.9, railing: "alla", stairs: { edge: 1, pos: 1, width: 1.2 } }],
  lines: [{ id: "l1", sort: "hedge", p: [[-8, 14], [-8, -8]], h: 1.4 }, { id: "l2", sort: "lightString", p: [[0, 9], [3, 9]], h: 2 }], tree: [{ species: "birch", x: -5, z: 10, h: 7 }, { species: "spruce", x: 13, z: -5, h: 9 }], beds: [{ id: "b1", p: box(-4, 1, -2.5, 5), plants: [] }], ...more });
const reach = (list) => { const b = new THREE.Box3(); for (const q of list) for (let k = 0; k < q.p.length; k += 3) b.expandByPoint(new THREE.Vector3(q.p[k], q.p[k + 1], q.p[k + 2])); return b; };
const near = (a, b, e = 0.03) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`);
test("each thing lies where it is drawn, and as high as it is", () => {
  const { parts, tree, lights } = D.plotPieces(plan()), of = (kind, id) => parts.filter((q) => q.of?.kind === kind && q.of.id === id);
  const g = reach(of("plot", "plot")); near(g.min.x, -8); near(g.max.x, 16); near(g.min.z, -8); near(g.max.z, 14); near(g.max.y, -0.45);
  const path = reach(of("mark", "m1")); near(path.min.x, 3); near(path.max.z, 13); assert.ok(path.max.y > g.max.y);
  const names = of("deck", "d1").map((q) => q.n); for (const n of ["dack_d1", "racke_d1", "trappa_d1", "dackben_d1"]) assert.ok(names.includes(n), n); near(reach(of("deck", "d1").filter((q) => q.n === "dack_d1")).max.y, 0.45);
  near(reach(of("lines", "l1")).max.y, 0.95); assert.equal(of("beds", "b1").length > 0, true);
  assert.deepEqual(tree.map((t) => [t.needles, t.h, t.of.id]), [[false, 7, "0"], [true, 9, "1"]]); near(tree[0].x, -5); near(tree[0].z, 10); assert.ok(lights.length > 4); assert.ok(parts.some((q) => q.n.startsWith("sockel_")), "the house stands on its foundation");
});
test("a tree that is put out has the crown of its kind, not a stick", () => {
  const { tree } = D.plotPieces(plan({ tree: [{ species: "birch", x: -5, z: 10, h: 12, r: 0 }, { species: "birch", x: 0, z: 10, h: 12, r: 2 }] })); assert.ok(tree[0].r > 2.5, String(tree[0].r)); assert.equal(tree[1].r, 2);
});
test("a slope is a slope, and a plot without a boundary has ground too", () => {
  const { parts } = D.plotPieces(plan({ height: [{ x: -7, z: 13, h: 1 }] })), g = reach(parts.filter((q) => q.n === "ground_plot")); assert.ok(g.max.y > g.min.y + 0.4, `${g.min.y} to ${g.max.y}`);
  const bare = D.plotPieces(plan({ plot: null, mark: [], deck: [], lines: [], tree: [], beds: [] })); assert.equal(bare.parts.filter((q) => q.n === "ground_plot").length, 1); assert.equal(bare.parts.find((q) => q.n === "ground_plot").of, null);
});
const preview = () => { const mat = new Proxy({}, { get: (o, n) => (o[n] ||= Object.assign(new THREE.MeshBasicMaterial(), { name: String(n) })), }); return { group: new THREE.Group(), mat }; };
test("few to draw, nothing of it is taken for the house, and what is chosen is seen", () => {
  const r = preview(), b = D.putPlot(r, plan(), { kind: "deck", id: "d1" }), L = r.group.children; assert.ok(L.length < 25, String(L.length)); assert.ok(L.every((c) => c.userData.v === null)); near(b.min.x, -8.3, 0.4); near(b.max.x, 16);
  assert.ok(L.filter((c) => c.userData.plot?.id === "d1").every((c) => c.material.name === "choice")); assert.ok(L.filter((c) => c.userData.plot?.id !== "d1").every((c) => c.material.name !== "choice"));
});
test("the plot is on in the step The plot until it is turned off there", () => {
  const store = new Map(); globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
  const t = { ...r3Methods, notify() {}, r3Upd() {}, r3: null, dlg: null, plan: {}, krMode: "plot" }; assert.equal(t.r3Option().plot, true); t.r3Toggle2("roof"); assert.equal(t.r3Option().plot, true); assert.equal(t.r3Kept().plot, undefined, "only what was tapped is kept"); t.r3Toggle2("plot"); assert.equal(t.r3Option().plot, false); t.r3Toggle2("plot"); assert.equal(t.r3Option().plot, true);
  store.clear(); t.krMode = ""; assert.equal(t.r3Option().plot, false);
});
test("the heights that are drawn are seen, as high as they are, and are what a tap there selects", () => {
  const { heights } = D.plotPieces(plan({ height: [{ x: -7, z: 13, h: 1 }, { h: 0.5, p: box(-7, -6, -1, -1) }, { h: -0.2, p: [[9, 9], [12, 9]], line: true }] })); assert.deepEqual(heights.map((h) => [h.p.length, h.closed, h.of.id]), [[1, false, "0"], [4, true, "1"], [2, false, "2"]]); near(heights[0].p[0][1], 0.6); near(heights[1].p[0][1], 0.1); near(heights[2].p[0][1], -0.6);
  const group = new THREE.Group(), choice = new THREE.MeshBasicMaterial(), r = { group, mat: { choice } }; D.putPlot(r, plan({ height: [{ h: 0.5, p: box(-7, -6, -1, -1) }] }), { kind: "height", id: "0" }); const rods = group.children.filter((m) => m.userData.plot?.kind === "height"); assert.equal(rods.length, 4); assert.ok(rods.every((m) => m.material === choice));
  const b = new THREE.Box3(); for (const m of rods) b.expandByObject(m); near(b.min.x, -7, 0.06); near(b.max.x, -1, 0.06); near(b.min.z, -6, 0.06); near(b.max.z, -1, 0.06);
});
