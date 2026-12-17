// Kameran inne i huset: det gemensamma för Gå runt (fn/ga.js) och Åk med roboten (fn/ak.js).
// Sparar vyn, släpper kamerans gränser, sätter närgräns och synfält, lägger innertak, låter väggar skymma skyltar och döljer kortets övriga gränssnitt.
// Ett läge i taget: kort._gaPa är på så länge något av dem har kameran.
import { THREE } from "../oversikt.js";

// svar i funktionens egen rad när ett annat läge redan har kameran (kortets meddelanderuta är dold då)
export function occupied(rad) {
  const p = rad.querySelector(".upptaget") || rad.appendChild(Object.assign(document.createElement("p"), { className: "ovstatus upptaget" })); p.setAttribute("role", "status");
  p.textContent = "Kliv av roboten eller avsluta Gå runt först."; clearTimeout(p._t); p._t = setTimeout(() => p.remove(), 5000);
}

export class Inside {
  constructor(card) { this.k = card; }
  // narMin = närgränsen (m), fov() = synfältet just nu
  take({ whenMin, fov }) {
    const k = this.k, c = k._controls, f2 = k._view2d && k._view2dOf(1);   // VY2D-1-F1: lämna 2D, tillbaka till vyn före 2D
    this.before = { p: k._cam.position.clone(), t: c.target.clone(), min: c.minDistance, max: c.maxDistance, pmin: c.minPolarAngle, pmax: c.maxPolarAngle, damp: c.enableDamping, shown: k._displayMode, en: c.enabled };
    if (f2) Object.assign(this.before, { p: f2.p, t: f2.t, shown: f2.shown });
    k._viewBefore = this.before;   // fn/foremal.js: byggs scenen om under tiden är det den här vyn som ska tillbaka
    k._cctv = null; k._whenMin = whenMin; k._gaOn = true; c.enabled = false; c.enableDamping = false; c.update();
    c.minDistance = 0.01; c.maxDistance = 1000; c.minPolarAngle = 0.001; c.maxPolarAngle = Math.PI - 0.001;
    k._limit = () => {};
    const org = Object.getPrototypeOf(k)._size;
    k._size = function () { org.call(this); const f = fov(); if (f) { this._cam.fov = f; this._cam.updateProjectionMatrix(); } };
    return this.before;
  }
  release() {
    const k = this.k, c = k._controls, f = this.before; if (!f) return;
    this.before = null; k._viewBefore = null; clearTimeout(this.lightT); this.lightT = 0;
    delete k._limit; delete k._size; k._gaNear = null; k._whenMin = 0; k._gaOn = false;
    c.minDistance = f.min; c.maxDistance = f.max; c.minPolarAngle = f.pmin; c.maxPolarAngle = f.pmax; c.enableDamping = f.damp; c.enabled = f.en;
    k._cam.position.copy(f.p); c.target.copy(f.t); k._cam.lookAt(f.t); c.update();
    this.ceiling(false); this.depth(false);
    k._assignDisplayMode(f.shown, false); k._floorColor();   // tända golv får tillbaka full färg
    this.showTheCard();
    k._size(); k._apply();
  }
  // en platta per rum i takhöjd
  ceiling(turnedOn) {
    const k = this.k;
    if (!turnedOn) { if (this.roof) { k._scen.remove(this.roof); this.roof.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); this.roofMat.dispose(); this.roof = null; } return; }
    if (this.roof) return;
    const h = (k._data.ceilHeight || 2.4) - 0.005;
    this.roofMat = new THREE.MeshLambertMaterial({ color: 0xf2f0ea, side: THREE.DoubleSide });
    this.roof = new THREE.Group(); this.roof.name = "ga_innertak";
    for (const r of k._room || []) {
      if (!r.box) continue;
      const [x1, z1, x2, z2] = r.box, m = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, z2 - z1), this.roofMat);
      m.rotation.x = Math.PI / 2; m.position.set((x1 + x2) / 2, h, (z1 + z2) / 2); m.receiveShadow = false; m.castShadow = false;
      this.roof.add(m);
    }
    k._scen.add(this.roof);
  }
  // symboler och skyltar ritas annars överst (syns genom väggarna): här skyms de av väggarna som allt annat
  depth(turnedOn) {
    if (turnedOn) { this.depthL = this.depthL || []; this.k._scen.traverse((o) => { const m = o.material; if (o.isSprite && m && m.depthTest === false) { m.depthTest = true; m.needsUpdate = true; this.depthL.push(m); } }); return; }
    for (const m of this.depthL || []) { m.depthTest = false; m.needsUpdate = true; }
    this.depthL = null;
  }
  // de närmaste lamporna får de riktiga ljusen (fn/lampor3d.js läser _gaNara): följer med var 1,5 m, högst en omräkning per 0,4 s
  light(x, z, force) {
    const k = this.k, n = k._gaNear;
    if (!force && n && Math.hypot(n.x - x, n.z - z) <= 1.5) return;
    k._gaNear = new THREE.Vector3(x, 1.5, z);
    if (!this.lightT) this.lightT = setTimeout(() => { this.lightT = 0; if (this.before) { k._apply(); this.depth(true); k._drawNow(); } }, force ? 0 : 400);
  }
  // ut() = lämna läget. Esc fungerar även med fokus utanför bilden (raderna under den går att använda)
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
