/* Shows a house that came as a finished .glb (glb-house.js) in place of the drawn walls. The drawing is still there, unseen: rooms, lamps, taps and pictures work as in a drawn home.
   Looking in, the building is cut at the height the drawn walls are lowered to, and what lies above is put away. */
import { THREE } from "../overview.js";
import { say, why } from "./lang.js";

export class Shell {
  constructor(card, low) { this.k = card; this.low = low; this.plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e3); this.g = new THREE.Group(); this.g.name = "shell"; this.ready = this.load(card._data.shell, card._scen); }

  async load(s, scene) {
    const k = this.k;
    try {
      const { interpret, sourceBytes } = await import("./glb-view.js"), { LIMITS } = await import("./glb-house.js"), model = await interpret(await sourceBytes(k, s.file), LIMITS.file);
      if (k._scen !== scene) return;   // another home was loaded meanwhile
      const pbr = !!(k._level && k._level.pbr);
      for (const m of [...model.children]) this.part(m, pbr);
      this.g.position.set(s.x, s.y, s.z); scene.add(this.g); if (k._renderer) k._renderer.localClippingEnabled = true; this.caps(s); this.on = true; this.step(); k._apply(); k._drawNow();
    } catch (e) {
      console.error("windowlit: the 3D model of the house", e); if (k._scen !== scene) return;
      for (const m of k._allMat) if (m.userData.nameLabel === "shell") m.visible = true;   // the drawn walls and floors instead
      if (k._error) k._error("the 3D model of the house", null); if (k._message) k._message(say("The 3D model of the house could not be shown: {a}. The drawn walls are shown instead.", { a: why(e) })); k._drawNow();
    }
  }

  part(m, pbr) {
    const where = (m.name.split("|")[1] || "c").replace(/_\d+$/, ""), o = m.material; m.updateMatrix();
    const mat = pbr ? o : new THREE.MeshLambertMaterial({ color: o.color, map: o.map, emissive: o.emissive, emissiveIntensity: o.emissiveIntensity, side: o.side, transparent: o.transparent, opacity: o.opacity, alphaTest: o.alphaTest });
    if (!pbr) o.dispose(); if (where === "c") { mat.clippingPlanes = [this.plane]; mat.clipShadows = true; mat.side = THREE.DoubleSide; }
    if (mat.transparent) mat.depthWrite = false; m.material = mat; m.userData.where = where; m.castShadow = !mat.transparent && !!this.k._level?.shadows; m.receiveShadow = !!this.k._level?.shadows; m.raycast = () => {}; this.g.add(m);   // taps go to the rooms of the drawing
  }

  /** A cut wall is solid: a lid on every wall of the drawing, seen when one looks in. The walls are given where they stand, the lid lies in the group of the model. */
  caps(s) {
    this.lids = (s.levels || []).map((l, storey) => {
      const p = []; for (const [ax, az, bx, bz, t, k] of s.walls || []) if (k === storey) { const L = Math.hypot(bx - ax, bz - az) || 1, ux = ((bx - ax) / L) * (t / 2), uz = ((bz - az) / L) * (t / 2), a = [ax - ux - uz, az - uz + ux], b = [ax - ux + uz, az - uz - ux], c = [bx + ux + uz, bz + uz - ux], d = [bx + ux - uz, bz + uz + ux]; for (const [x, z] of [a, d, c, a, c, b]) p.push(x - s.x, 0, z - s.z); }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0xeee8dc, side: THREE.DoubleSide })); m.raycast = () => {}; m.receiveShadow = true; this.g.add(m); return m;
    });
  }

  /** Follows the way between outside and inside, and the storey that is chosen. */
  step() {
    if (!this.on) return; const k = this.k, s = k._data.shell, e = k._e, ease = e * e * (3 - 2 * e), L = s.levels || [], n = Number.isInteger(k._storey) ? Math.min(k._storey, L.length - 1) : L.length - 1, l = L[n] || { y: 0, h: 2.4 };
    this.plane.constant = (s.top + 0.5) * (1 - ease) + (l.y + l.h * this.low) * ease;
    for (const m of this.g.children) if (m.userData.where) m.visible = e < 0.5 || (m.userData.where !== "t" && (m.userData.where === "c" || +m.userData.where.slice(1) <= n));
    this.lids.forEach((m, i) => { m.visible = i === n && e > 0.95; m.position.y = l.y + l.h * this.low + 0.002 - s.y; });
  }

  away() { this.on = false; this.g.removeFromParent(); this.g.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); }
}
