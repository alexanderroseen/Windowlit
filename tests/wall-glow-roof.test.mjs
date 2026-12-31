/* The light of a wall lamp lies on the wall, not on the edge of the roof beside it: there it stood up through the roof (LJUS-ENTRETAK). */
import test from "node:test";
import assert from "node:assert/strict";
import { THREE } from "./lamp-home.mjs";
const { WallSheen } = await import("../custom_components/windowlit/www/windowlit/fn/wall-glow.js");

const block = (name, x, y, z, w, h, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(x, y, z), new THREE.MeshLambertMaterial()); m.name = name; return m; };
test("the edge of a roof is no wall, and the wall further in is found", () => {
  const scen = new THREE.Scene(); scen.add(block("roof_1", 0, 3.2, -2, 8, 2.2, 4)); const s = new WallSheen({ _scen: scen, _data: {} });
  const lamp = new THREE.Vector3(0, 2.15, 0.3); assert.equal(s.surfaceFor("light.a", lamp).wall, null);
  scen.add(block("vagg_1", 0, 1.2, -0.4, 8, 2.4, 0.2)); const t = new WallSheen({ _scen: scen, _data: {} }), wall = t.surfaceFor("light.a", lamp).wall; assert.ok(Math.abs(wall.point.z + 0.3) < 1e-3); assert.ok(wall.n.z > 0.99);
});
test("under a roof the light ends below it, and under the open sky it is as before", () => {
  const roof = { n: "roof_1", d: [{ p: [-400, 230, -200, 400, 230, -200, 400, 230, 100, -400, 230, 100], i: [0, 1, 2, 0, 2, 3] }] };
  const lit = (object) => { const scen = new THREE.Scene(); scen.add(block("vagg_1", 0, 1.2, -0.4, 8, 2.4, 0.2)); const s = new WallSheen({ _scen: scen, _data: { object } }); s.tex = new THREE.Texture(); s.update([{ ent: "light.a", pos: new THREE.Vector3(0, 2.15, 0.3), f: 1, outdoor: true, colour: new THREE.Color(1, 1, 1) }], 1); const m = [...s.mesh.values()][0]; return { y: m.position.y, high: m.scale.y }; };
  const free = lit([]), under = lit([roof]); assert.equal(free.y, 2.15); assert.ok(under.y + under.high / 2 <= 2.3 + 1e-6); assert.ok(under.high >= free.high / 2);
});
