// N13 / REGISTER PRODUKT-I34 (förebild bild 47): rörelse som vågor. När en rörelsegivare ändras (någon kommer in eller går) sprids
// blå ringar från rummets mitt och tonar ut på 3 minuter – "här rörde sig någon nyss". Golvglöden i fn/hemma.js finns kvar (30 min)
// och säger samma sak utan rörelse; vågorna är förstärkningen. Bara med designflaggan och inte vid reducerad rörelse.
// Kostnad: egen takt 15 bilder/s och bara de 3 minuterna efter en ändring (en givare som står "på" i en timme ger inga vågor).
// Ingen identitet: vågorna säger att något rörde sig, inte vem (samma princip som hemma.js).
import { THREE } from "../oversikt.js";

const VAG_MS = 3 * 60e3, PERIOD = 2600, LIVS = 3400, FARG = 0x6f9bff, MAX_RUM = 6, TAKT = 66;
const minskad = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };

export class Vagor {
  constructor(k) { this.k = k; this.rum = new Map(); this.ringar = []; this.geo = null; }

  /** poster: [{ gid, t }] – t = senaste ändringen (ms) per rumsgrupp. Anropas från hemma.glod(). */
  satt(poster) {
    const k = this.k;
    const pa = k._scen && k.getAttribute("data-design") === "2" && !minskad();
    const nu = Date.now(), nya = new Map();
    if (pa) for (const p of poster) if (nu - p.t > -60e3 && nu - p.t < VAG_MS)   // HA:s klocka kan gå före webbläsarens
      { const f = nya.get(p.gid); if (!f || f < p.t) nya.set(p.gid, p.t); }
    const urval = [...nya.entries()].sort((a, b) => b[1] - a[1]).slice(0, MAX_RUM);
    this.rum = new Map(urval.map(([gid, t]) => [gid, { t, plats: (this.rum.get(gid) || {}).plats || this.plats(gid), nasta: (this.rum.get(gid) || {}).nasta || 0 }]));
    if (this.rum.size) this.starta();
  }

  // mitten och storleken av rumsgruppens största golv (världskoordinater)
  plats(gid) {
    let bast = null, yta = -1;
    for (const g of this.k._golv || []) {
      if (!g.grupp || g.grupp.id !== gid) continue;
      const mesh = g.rum && (this.k._meshPerNamn[g.rum.golv] || [])[0]; if (!mesh) continue;   // g.m är materialet
      const b = new THREE.Box3().setFromObject(mesh), a = (b.max.x - b.min.x) * (b.max.z - b.min.z);
      if (a > yta) { yta = a; bast = b; }
    }
    if (!bast) return null;
    return { x: (bast.min.x + bast.max.x) / 2, y: bast.max.y + 0.03, z: (bast.min.z + bast.max.z) / 2, r: Math.max(0.6, Math.min(bast.max.x - bast.min.x, bast.max.z - bast.min.z) / 2) };
  }

  starta() {
    const k = this.k;
    if (!this.grp) { this.grp = new THREE.Group(); this.grp.name = "narvaro_vagor"; k._scen.add(this.grp); }
    if (!this.timer) this.tick();
  }

  tick() {
    this.timer = 0;
    const k = this.k, nu = Date.now(), pn = performance.now();
    if (!k._scen) return this.stopp();
    for (const [gid, r] of this.rum) {
      const alder = Math.max(0, nu - r.t);
      if (alder >= VAG_MS || !r.plats) { this.rum.delete(gid); continue; }   // utan golv: ingen våg, ingen tom takt
      if (pn >= r.nasta) { r.nasta = pn + PERIOD; this.ring(r.plats, 1 - alder / VAG_MS, pn); }
    }
    for (let i = this.ringar.length - 1; i >= 0; i--) {
      const q = this.ringar[i], p = (pn - q.t0) / LIVS;
      if (p >= 1) { this.grp.remove(q.m); q.m.material.dispose(); this.ringar.splice(i, 1); continue; }
      const s = q.r * (0.12 + 0.88 * (1 - (1 - p) * (1 - p)));   // bromsar in mot kanten
      q.m.scale.set(s, s, s); q.m.material.opacity = q.a * Math.pow(1 - p, 1.4);
    }
    if (k._synlig !== false) k._ritaNu();
    if (this.rum.size || this.ringar.length) this.timer = setTimeout(() => this.tick(), TAKT);
  }

  ring(pl, styrka, pn) {
    if (!this.geo) { this.geo = new THREE.RingGeometry(0.9, 1, 56); this.geo.rotateX(-Math.PI / 2); }
    const mat = new THREE.MeshBasicMaterial({ color: FARG, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    const m = new THREE.Mesh(this.geo, mat); m.position.set(pl.x, pl.y, pl.z); m.renderOrder = 18; m.raycast = () => {};   // går inte att träffa (pekaren ska nå rummet)
    this.grp.add(m); this.ringar.push({ m, t0: pn, r: pl.r, a: 0.25 + 0.45 * Math.max(0, styrka) });
  }

  stopp() {
    clearTimeout(this.timer); this.timer = 0; this.rum.clear();
    for (const q of this.ringar) q.m.material.dispose(); this.ringar = [];
    if (this.grp && this.grp.parent) this.grp.parent.remove(this.grp); this.grp = null;
    if (this.geo) { this.geo.dispose(); this.geo = null; }
    if (this.k._scen) this.k._ritaNu();
  }
}
