// N13 / REGISTER PRODUKT-I34 (förebild bild 47): rörelse som vågor. När en rörelsegivare ändras (någon kommer in eller går) sprids
// blå ringar från rummets mitt och tonar ut på 3 minuter – "här rörde sig någon nyss". Golvglöden i fn/hemma.js finns kvar (30 min)
// och säger samma sak utan rörelse; vågorna är förstärkningen. Bara med designflaggan och inte vid reducerad rörelse.
// Kostnad: egen takt 15 bilder/s och bara de 3 minuterna efter en ändring (en givare som står "på" i en timme ger inga vågor).
// Ingen identitet: vågorna säger att något rörde sig, inte vem (samma princip som hemma.js).
import { THREE } from "../oversikt.js";

const ROAD_MS = 3 * 60e3, PERIOD = 2600, LIFE = 3400, COLOR = 0x6f9bff, MAX_ROOM = 6, PACE = 66;
const reduced = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };

export class Waves {
  constructor(k) { this.k = k; this.room = new Map(); this.rings = []; this.geo = null; }

  /** poster: [{ gid, t }] – t = senaste ändringen (ms) per rumsgrupp. Anropas från hemma.glod(). */
  assign(poster) {
    const k = this.k;
    const turnedOn = k._scen && k.getAttribute("data-design") === "2" && !reduced();
    const now = Date.now(), freshOnes = new Map();
    if (turnedOn) for (const p of poster) if (now - p.t > -60e3 && now - p.t < ROAD_MS)   // HA:s klocka kan gå före webbläsarens
      { const f = freshOnes.get(p.gid); if (!f || f < p.t) freshOnes.set(p.gid, p.t); }
    const subset = [...freshOnes.entries()].sort((a, b) => b[1] - a[1]).slice(0, MAX_ROOM);
    this.room = new Map(subset.map(([gid, t]) => [gid, { t, place: (this.room.get(gid) || {}).place || this.place(gid), next: (this.room.get(gid) || {}).next || 0 }]));
    if (this.room.size) this.startUp();
  }

  // mitten och storleken av rumsgruppens största golv (världskoordinater)
  place(gid) {
    let bestOf = null, surface = -1;
    for (const g of this.k._floor || []) {
      if (!g.group || g.group.id !== gid) continue;
      const mesh = g.room && (this.k._meshPerName[g.room.floor] || [])[0]; if (!mesh) continue;   // g.m är materialet
      const b = new THREE.Box3().setFromObject(mesh), a = (b.max.x - b.min.x) * (b.max.z - b.min.z);
      if (a > surface) { surface = a; bestOf = b; }
    }
    if (!bestOf) return null;
    return { x: (bestOf.min.x + bestOf.max.x) / 2, y: bestOf.max.y + 0.03, z: (bestOf.min.z + bestOf.max.z) / 2, r: Math.max(0.6, Math.min(bestOf.max.x - bestOf.min.x, bestOf.max.z - bestOf.min.z) / 2) };
  }

  startUp() {
    const k = this.k;
    if (!this.grp) { this.grp = new THREE.Group(); this.grp.name = "narvaro_vagor"; k._scen.add(this.grp); }
    if (!this.timer) this.tick();
  }

  tick() {
    this.timer = 0;
    const k = this.k, now = Date.now(), pn = performance.now();
    if (!k._scen) return this.stop();
    for (const [gid, r] of this.room) {
      const age = Math.max(0, now - r.t);
      if (age >= ROAD_MS || !r.place) { this.room.delete(gid); continue; }   // utan golv: ingen våg, ingen tom takt
      if (pn >= r.next) { r.next = pn + PERIOD; this.ring(r.place, 1 - age / ROAD_MS, pn); }
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const q = this.rings[i], p = (pn - q.t0) / LIFE;
      if (p >= 1) { this.grp.remove(q.m); q.m.material.dispose(); this.rings.splice(i, 1); continue; }
      const s = q.r * (0.12 + 0.88 * (1 - (1 - p) * (1 - p)));   // bromsar in mot kanten
      q.m.scale.set(s, s, s); q.m.material.opacity = q.a * Math.pow(1 - p, 1.4);
    }
    if (k._visible !== false) k._drawNow();
    if (this.room.size || this.rings.length) this.timer = setTimeout(() => this.tick(), PACE);
  }

  ring(pl, strength, pn) {
    if (!this.geo) { this.geo = new THREE.RingGeometry(0.9, 1, 56); this.geo.rotateX(-Math.PI / 2); }
    const mat = new THREE.MeshBasicMaterial({ color: COLOR, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    const m = new THREE.Mesh(this.geo, mat); m.position.set(pl.x, pl.y, pl.z); m.renderOrder = 18; m.raycast = () => {};   // går inte att träffa (pekaren ska nå rummet)
    this.grp.add(m); this.rings.push({ m, t0: pn, r: pl.r, a: 0.25 + 0.45 * Math.max(0, strength) });
  }

  stop() {
    clearTimeout(this.timer); this.timer = 0; this.room.clear();
    for (const q of this.rings) q.m.material.dispose(); this.rings = [];
    if (this.grp && this.grp.parent) this.grp.parent.remove(this.grp); this.grp = null;
    if (this.geo) { this.geo.dispose(); this.geo = null; }
    if (this.k._scen) this.k._drawNow();
  }
}
