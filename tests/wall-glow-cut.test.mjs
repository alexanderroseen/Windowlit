/* A lamp that is off when the house is cut has its light on the wall cut too when it is turned on: it hung in the air where the wall had been (LAMP-BYRAN). */
import test from "node:test";
import assert from "node:assert/strict";
import { THREE } from "./lamp-home.mjs";
const { WallSheen } = await import("../custom_components/windowlit/www/windowlit/fn/wall-glow.js"), { snitt, snittAv } = await import("../custom_components/windowlit/www/windowlit/fn/section-cut.js");

const home = () => { const scen = new THREE.Scene(), wall = new THREE.Mesh(new THREE.BoxGeometry(8, 2.4, 0.2).translate(0, 1.2, -0.4), new THREE.MeshLambertMaterial()); wall.name = "vagg_1"; scen.add(wall); const k = { _scen: scen, _data: {}, _renderer: {} }, s = new WallSheen(k); s.tex = new THREE.Texture(); return { k, s }; };
const lamp = (ent = "light.a") => ({ ent, pos: new THREE.Vector3(0, 1.53, -0.1), f: 1, outdoor: false, floor: 0, colour: new THREE.Color(1, 1, 1) });
const glow = (k) => { let m = null; k._scen.traverse((o) => { if (o.name === "vaggsken" && o.visible) m = o.material; }); return m; };
const seen = (m, y) => (m.clippingPlanes || []).every((p) => p.distanceToPoint(new THREE.Vector3(0, y, -0.29)) >= 0);

test("light that comes on after the cut ends where the wall ends, and is whole again afterwards", () => {
  for (const before of [false, true]) {   // before: the lamp has been on earlier, so its light is there but hidden
    const { k, s } = home(); if (before) { s.update([lamp()], 1); s.hide(); }
    snitt(k, { h: 1 }); s.update([lamp()], 1); const m = glow(k);
    assert.equal(seen(m, 1.53), false); assert.equal(seen(m, 0.9), true);
    s.update([lamp()], 1); snittAv(k); assert.equal(seen(m, 1.53), true);
    s.update([lamp()], 1); assert.equal(seen(glow(k), 1.53), true);
  }
});
