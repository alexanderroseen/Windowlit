/* A sheen that is seen from its edge has an endless slope: with a factor in its depth offset it was drawn through the roof above it (TAK-KANT-RELAX).
   The sheen of a window on the resting screen stays on the glass: larger than that it lay on the wall and the frame (LJUS-KOKSFONSTER). */
import test from "node:test";
import assert from "node:assert/strict";
import { THREE } from "./lamp-home.mjs";
const { WallSheen } = await import("../custom_components/windowlit/www/windowlit/fn/wall-glow.js");
const { Board } = await import("../custom_components/windowlit/www/windowlit/fn/idle-board.js").then((m) => ({ Board: Object.values(m).find((c) => typeof c === "function" && c.prototype?.buildSheen) }));

test("the sheen on a wall is not moved forward by its slope", () => {
  const s = new WallSheen({ _scen: new THREE.Scene(), _data: {} }); s.tex = new THREE.Texture();
  const m = s._network("light.a|v").material; assert.equal(m.polygonOffsetFactor, 0); assert.ok(m.polygonOffsetUnits < 0);
});
test("the sheen of a window covers the glass, just outside it, on every side of the house", () => {
  assert.ok(Board);
  for (const [x, z, w, d] of [[2, 4, 1.2, 0.02], [2, -4, 1.2, 0.02], [6, 0, 0.02, 1.2], [-6, 0, 0.02, 1.2]]) {
    const scen = new THREE.Scene(), glass = new THREE.Mesh(new THREE.BoxGeometry(w, 0.6, d).translate(x, 1.7, z), new THREE.MeshLambertMaterial()); glass.material.userData.baseTrans = true; scen.add(glass);
    const k = { _scen: scen, _windowPane: [{ m: glass.material, room: { id: "a" } }], _meshPerName: { window_1: [glass] }, _room: [{ id: "a", box: [-6, -4, 6, 4] }], _data: { room: [{ id: "a", box: [-6, -4, 6, 4] }] } };
    const b = new Board(k); b.tex = new THREE.Texture(); b.buildSheen(); assert.equal(b.sheen.length, 1);
    const box = new THREE.Box3().setFromObject(b.sheen[0].sp), g = new THREE.Box3().setFromObject(glass).expandByScalar(0.021); assert.ok(g.containsBox(box), JSON.stringify([box, g]));
    const p = b.sheen[0].sp.position; assert.ok(Math.abs(p.x) > Math.abs(x) || Math.abs(p.z) > Math.abs(z));
  }
});
