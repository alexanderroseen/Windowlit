

import { NEAR_SIGN, THREE } from "../overview.js";

export function occupied(rad) {
  const p = rad.querySelector(".upptaget") || rad.appendChild(Object.assign(document.createElement("p"), { className: "ovstatus upptaget" })); p.setAttribute("role", "status");
  p.textContent = "Get off the robot or end Walk around first."; clearTimeout(p._t); p._t = setTimeout(() => p.remove(), 5000);
}

export class Inside {
  constructor(card) { this.k = card; }

  take({ whenMin, fov }) {
    const k = this.k, c = k._controls, f2 = k._view2d && k._view2dOf(1);
    this.before = { p: k._cam.position.clone(), t: c.target.clone(), min: c.minDistance, max: c.maxDistance, pmin: c.minPolarAngle, pmax: c.maxPolarAngle, damp: c.enableDamping, shown: k._displayMode, en: c.enabled };
    if (f2) Object.assign(this.before, { p: f2.p, t: f2.t, shown: f2.shown });
    k._viewBefore = this.before;
    NEAR_SIGN.on = true; k._cctv = null; k._whenMin = whenMin; k._gaOn = true; c.enabled = false; c.enableDamping = false; c.update();
    c.minDistance = 0.01; c.maxDistance = 1000; c.minPolarAngle = 0.001; c.maxPolarAngle = Math.PI - 0.001;
    k._limit = () => {};
    const org = Object.getPrototypeOf(k)._size;
    k._size = function () { org.call(this); const f = fov(); if (f) { this._cam.fov = f; this._cam.updateProjectionMatrix(); } };
    return this.before;
  }
  release() {
    const k = this.k, c = k._controls, f = this.before; if (!f) return;
    this.before = null; k._viewBefore = null; clearTimeout(this.lightT); this.lightT = 0;
    delete k._limit; delete k._size; k._gaNear = null; k._whenMin = 0; k._gaOn = false; NEAR_SIGN.on = false;
    c.minDistance = f.min; c.maxDistance = f.max; c.minPolarAngle = f.pmin; c.maxPolarAngle = f.pmax; c.enableDamping = f.damp; c.enabled = f.en;
    k._cam.position.copy(f.p); c.target.copy(f.t); k._cam.lookAt(f.t); c.update();
    this.ceiling(false); this.depth(false);
    k._assignDisplayMode(f.shown, false); k._floorColor();
    this.showTheCard();
    k._size(); k._apply();
  }

  ceiling(turnedOn) {
    const k = this.k;
    if (!turnedOn) { if (this.roof) { k._scen.remove(this.roof); this.roof.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); this.roofMat.dispose(); this.roof = null; } return; }
    if (this.roof) return;
    const over = (r) => (r.y || 0) + (r.ceilHeight || k._data.ceilHeight || 2.4) - 0.005;
    this.roofMat = new THREE.MeshLambertMaterial({ color: 0xf2f0ea, side: THREE.DoubleSide });
    this.roof = new THREE.Group(); this.roof.name = "ga_innertak";
    for (const r of k._room || []) {
      if (!r.box) continue;
      if (r.vault) {   // it follows the roof, and is open beside a loft
        for (const { ring, y } of r.vault) {
          const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(ring.slice(2).flatMap((_, i) => [0, i + 1, i + 2].flatMap((n) => [ring[n][0], y[n], ring[n][1]])), 3)); g.computeVertexNormals();
          const v = new THREE.Mesh(g, this.roofMat); v.userData = { room: r, ring, level: Math.max(...y) - Math.min(...y) < 0.01 }; v.receiveShadow = false; v.castShadow = false; this.roof.add(v);
        }
        continue;
      }
      const [x1, z1, x2, z2] = r.box, m = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, z2 - z1), this.roofMat);
      m.rotation.x = Math.PI / 2; m.position.set((x1 + x2) / 2, over(r), (z1 + z2) / 2); m.receiveShadow = false; m.castShadow = false; m.userData = { room: r };
      this.roof.add(m);
    }
    k._scen.add(this.roof);
  }

  depth(turnedOn) {
    if (turnedOn) { this.depthL = this.depthL || []; this.k._scen.traverse((o) => { const m = o.material; if (o.isSprite && m && m.depthTest === false) { m.depthTest = true; m.needsUpdate = true; this.depthL.push(m); } }); return; }
    for (const m of this.depthL || []) { m.depthTest = false; m.needsUpdate = true; }
    this.depthL = null;
  }

  light(x, z, force) {
    const k = this.k, n = k._gaNear, within = !!(k._iRoom && k._iRoom(x, z)), through = within !== this.within;   // the windows look different from the two sides of a door
    if (!force && !through && n && Math.hypot(n.x - x, n.z - z) <= 1.5) return;
    this.within = within;
    k._gaNear = new THREE.Vector3(x, 1.5, z);
    if (!this.lightT) this.lightT = setTimeout(() => { this.lightT = 0; if (this.before) { k._apply(); this.depth(true); k._drawNow(); } }, force ? 0 : 400);
  }

  hideTheCard(out) {
    const k = this.k; this.hiddenOnes = [...k._frame_el.children].filter((e) => e !== k._canvas && e.tagName !== "STYLE");
    this.style = document.createElement("style"); this.style.textContent = ".gadolj{visibility:hidden!important}"; k._frame_el.append(this.style);
    for (const e of this.hiddenOnes) { e.classList.add("gadolj"); e.inert = true; }
    this.tab = k._canvas.tabIndex; k._canvas.tabIndex = -1;
    this.escF = (e) => { if (e.key === "Escape" && !k._fnOpen && (e.target === k._canvas || !k._frame_el.contains(e.target))) { e.preventDefault(); e.stopPropagation(); out(); } };
    k.shadowRoot.addEventListener("keydown", this.escF, true);
  }
  showTheCard() {
    if (this.escF) { this.k.shadowRoot.removeEventListener("keydown", this.escF, true); this.escF = null; this.k._canvas.tabIndex = this.tab; }
    for (const e of this.hiddenOnes || []) { e.classList.remove("gadolj"); e.inert = false; } this.hiddenOnes = null; if (this.style) { this.style.remove(); this.style = null; }
  }
}
