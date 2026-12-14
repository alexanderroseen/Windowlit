// Kameran inne i huset: det gemensamma för Gå runt (fn/ga.js) och Åk med roboten (fn/ak.js).
// Sparar vyn, släpper kamerans gränser, sätter närgräns och synfält, lägger innertak, låter väggar skymma skyltar och döljer kortets övriga gränssnitt.
// Ett läge i taget: kort._gaPa är på så länge något av dem har kameran.
import { THREE } from "../oversikt.js";

// svar i funktionens egen rad när ett annat läge redan har kameran (kortets meddelanderuta är dold då)
export function upptaget(rad) {
  const p = rad.querySelector(".upptaget") || rad.appendChild(Object.assign(document.createElement("p"), { className: "ovstatus upptaget" })); p.setAttribute("role", "status");
  p.textContent = "Kliv av roboten eller avsluta Gå runt först."; clearTimeout(p._t); p._t = setTimeout(() => p.remove(), 5000);
}

export class Inifran {
  constructor(kort) { this.k = kort; }
  // narMin = närgränsen (m), fov() = synfältet just nu
  ta({ narMin, fov }) {
    const k = this.k, c = k._controls, f2 = k._vy2d && k._vy2dAv(1);   // VY2D-1-F1: lämna 2D, tillbaka till vyn före 2D
    this.fore = { p: k._cam.position.clone(), t: c.target.clone(), min: c.minDistance, max: c.maxDistance, pmin: c.minPolarAngle, pmax: c.maxPolarAngle, damp: c.enableDamping, vis: k._visning, en: c.enabled };
    if (f2) Object.assign(this.fore, { p: f2.p, t: f2.t, vis: f2.vis });
    k._vyFore = this.fore;   // fn/foremal.js: byggs scenen om under tiden är det den här vyn som ska tillbaka
    k._kam = null; k._narMin = narMin; k._gaPa = true; c.enabled = false; c.enableDamping = false; c.update();
    c.minDistance = 0.01; c.maxDistance = 1000; c.minPolarAngle = 0.001; c.maxPolarAngle = Math.PI - 0.001;
    k._begransa = () => {};
    const org = Object.getPrototypeOf(k)._storlek;
    k._storlek = function () { org.call(this); const f = fov(); if (f) { this._cam.fov = f; this._cam.updateProjectionMatrix(); } };
    return this.fore;
  }
  slapp() {
    const k = this.k, c = k._controls, f = this.fore; if (!f) return;
    this.fore = null; k._vyFore = null; clearTimeout(this.ljusT); this.ljusT = 0;
    delete k._begransa; delete k._storlek; k._gaNara = null; k._narMin = 0; k._gaPa = false;
    c.minDistance = f.min; c.maxDistance = f.max; c.minPolarAngle = f.pmin; c.maxPolarAngle = f.pmax; c.enableDamping = f.damp; c.enabled = f.en;
    k._cam.position.copy(f.p); c.target.copy(f.t); k._cam.lookAt(f.t); c.update();
    this.innertak(false); this.djup(false);
    k._sattVisning(f.vis, false); k._golvFarg();   // tända golv får tillbaka full färg
    this.visaKortet();
    k._storlek(); k._tillamp();
  }
  // en platta per rum i takhöjd
  innertak(pa) {
    const k = this.k;
    if (!pa) { if (this.tak) { k._scen.remove(this.tak); this.tak.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); this.takMat.dispose(); this.tak = null; } return; }
    if (this.tak) return;
    const h = (k._data.takhojd || 2.4) - 0.005;
    this.takMat = new THREE.MeshLambertMaterial({ color: 0xf2f0ea, side: THREE.DoubleSide });
    this.tak = new THREE.Group(); this.tak.name = "ga_innertak";
    for (const r of k._rum || []) {
      if (!r.box) continue;
      const [x1, z1, x2, z2] = r.box, m = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, z2 - z1), this.takMat);
      m.rotation.x = Math.PI / 2; m.position.set((x1 + x2) / 2, h, (z1 + z2) / 2); m.receiveShadow = false; m.castShadow = false;
      this.tak.add(m);
    }
    k._scen.add(this.tak);
  }
  // symboler och skyltar ritas annars överst (syns genom väggarna): här skyms de av väggarna som allt annat
  djup(pa) {
    if (pa) { this.djupL = this.djupL || []; this.k._scen.traverse((o) => { const m = o.material; if (o.isSprite && m && m.depthTest === false) { m.depthTest = true; m.needsUpdate = true; this.djupL.push(m); } }); return; }
    for (const m of this.djupL || []) { m.depthTest = false; m.needsUpdate = true; }
    this.djupL = null;
  }
  // de närmaste lamporna får de riktiga ljusen (fn/lampor3d.js läser _gaNara): följer med var 1,5 m, högst en omräkning per 0,4 s
  ljus(x, z, tvinga) {
    const k = this.k, n = k._gaNara;
    if (!tvinga && n && Math.hypot(n.x - x, n.z - z) <= 1.5) return;
    k._gaNara = new THREE.Vector3(x, 1.5, z);
    if (!this.ljusT) this.ljusT = setTimeout(() => { this.ljusT = 0; if (this.fore) { k._tillamp(); this.djup(true); k._ritaNu(); } }, tvinga ? 0 : 400);
  }
  // ut() = lämna läget. Esc fungerar även med fokus utanför bilden (raderna under den går att använda)
  doljKortet(ut) {
    const k = this.k; this.dolda = [...k._ram_el.children].filter((e) => e !== k._canvas && e.tagName !== "STYLE");
    this.stil = document.createElement("style"); this.stil.textContent = ".gadolj{visibility:hidden!important}"; k._ram_el.append(this.stil);
    for (const e of this.dolda) { e.classList.add("gadolj"); e.inert = true; }
    this.tab = k._canvas.tabIndex; k._canvas.tabIndex = -1;
    this.escF = (e) => { if (e.key === "Escape" && !k._fnOppen && (e.target === k._canvas || !k._ram_el.contains(e.target))) { e.preventDefault(); e.stopPropagation(); ut(); } };
    k.shadowRoot.addEventListener("keydown", this.escF, true);
  }
  visaKortet() {
    if (this.escF) { this.k.shadowRoot.removeEventListener("keydown", this.escF, true); this.escF = null; this.k._canvas.tabIndex = this.tab; }
    for (const e of this.dolda || []) { e.classList.remove("gadolj"); e.inert = false; } this.dolda = null; if (this.stil) { this.stil.remove(); this.stil = null; }
  }
}
