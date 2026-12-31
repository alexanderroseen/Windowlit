/* Snow evens out the sides of what lies on the ground (snow-depth.js), and an edging stone is not lost in the gravel (kit.js). */
import test from "node:test";
import assert from "node:assert/strict";
const F = "../custom_components/windowlit/www/windowlit/", T = await import(F + "three.module.min.js"), { coverSides } = await import(F + "fn/snow-depth.js"), { buildObject } = await import(F + "fn/kit.js");

const slab = (name) => { const mesh = new T.Mesh(new T.BoxGeometry(1, 0.02, 1), new T.MeshLambertMaterial()); mesh.name = name; return mesh; };
/* Is everything that is drawn level? The area of the sides, seen from the side, is nothing. */
const flat = (g, from = 0, to = g.getAttribute("position").count) => {
  const a = g.getAttribute("position"), ix = g.index, v = (i) => new T.Vector3().fromBufferAttribute(a, ix ? ix.getX(i) : i); if (ix) to = ix.count;
  for (let i = from; i < to; i += 3) { const n = v(i + 1).sub(v(i)).cross(v(i + 2).sub(v(i))); if (Math.hypot(n.x, n.z) > 1e-9) return false; }
  return true;
};
const home = (...meshes) => ({ _snow_on: true, _snow: meshes.map((x) => ({ m: x.material, n: x.name })), _meshPerName: Object.fromEntries(meshes.map((x) => [x.name, [x]])) });
const points = (g) => [...g.getAttribute("position").array];

test("in snow the sides of a paving stone are not drawn, and without snow they are as they were", () => {
  const a = slab("mark_tiles_step"), k = home(a), before = points(a.geometry);
  for (let i = 0; i < 2; i++) { coverSides(k); assert.ok(flat(a.geometry)); }
  k._snow_on = false; for (let i = 0; i < 2; i++) { coverSides(k); assert.deepEqual(points(a.geometry), before); }
});
test("what is cleared and a kerb keep their sides", () => {
  const path = slab("mark_tiles_path"), kerb = slab("mark_kerb_drive"), k = home(path, kerb), cleared = new Set(["mark_tiles_path"]);
  coverSides(k, cleared); assert.ok(!flat(path.geometry)); assert.ok(!flat(kerb.geometry));
  coverSides(k, new Set()); assert.ok(flat(path.geometry)); coverSides(k, cleared); assert.ok(!flat(path.geometry));
});
test("the copy that is drawn together with others follows, and only its own part of it", () => {
  const a = slab("mark_tiles_a"), b = slab("mark_kerb_b"), k = home(a, b), parts = [a, b].map((m) => m.geometry.toNonIndexed().getAttribute("position").array), n = parts[0].length;
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array([...parts[0], ...parts[1]]), 3)); const before = points(g), it = [{ m: a, from: 0, to: n }, { m: b, from: n, to: 2 * n }];
  k._pSam = { resolve: new Set(), groups: new Map([["x", { me: { geometry: g }, it }]]) };
  coverSides(k); assert.ok(flat(g, 0, n / 3)); assert.ok(!flat(g, n / 3, 2 * n / 3)); k._snow_on = false; coverSides(k); assert.deepEqual(points(g), before);
  g.getAttribute("position").array.fill(0, 0, n); k._pSam.resolve.add(it[0]); k._snow_on = true; coverSides(k); assert.ok(points(g).slice(0, n).every((x) => x === 0), "a part that has left the copy does not come back in it");
});
test("a low edging stone is drawn as far forward as the gravel it stands in, a high one as before", () => {
  const parts = (h) => buildObject("fm_x", { type: "gardenEdging", x: 0, z: 0, y: 0, aimDir: 0, m: [300, 10, h], f: ["#aaaaaa", "#888888"] }).o.d;
  assert.ok(parts(7).length && parts(7).every((p) => p.po === 2)); assert.ok(parts(40).every((p) => p.po === undefined));
});
