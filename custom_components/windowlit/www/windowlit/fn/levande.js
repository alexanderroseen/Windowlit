// N15 / REGISTER PRODUKT-I45 (förebild bild 39, 40): "Möbler som lever" – ett föremål i modellen visar vad en entitet gör.
// Laddas av fn/visanar.js först när kortet har regler (startvikten, KS-1d). Regler: kortkonfig `levande` (eller hus.json
// omgivning.levande), föremålets namn i modellen → { entity, typ, ... }:
//   typ "lucka"  – kontaktsensor (on/open): föremålet vrids upp kring ett gångjärn. gangjarn: "vanster" (standard) | "hoger" | "ned",
//                  vinkel: grader (standard 70). Kyl, skåp, ugnslucka.
//   typ "glod"   – på (on/heat/heating) eller ett tal över `over` (t.ex. spisens effekt i W): föremålet glöder orange. Spishäll, ugn.
//   typ "sopor"  – tömningsschema (HA-sensor vars attribut är datum → text, t.ex. waste_collection_schedule): föremålet glöder gult dagen före och på tömningsdagen när
//                  texten innehåller `matchar` (t.ex. "Kärl A"); `inom` = dagar i förväg (standard 1). Sopkärl.
//   typ "klimat" – climate-entitet: värmer → röd ton, kyler → blå ton, annars som vanligt. AC, värmepump.
// Allt gäller bara bilden; ingen regel ändrar HA. Okänd entitet: föremålet står som vanligt. Inställning i Föremål-panelen: N13-6.
import { THREE } from "../oversikt.js";

const PA = new Set(["on", "open", "heat", "heating", "true"]);
const FARG = { glod: 0xff6a1a, varm: 0xe0412b, kall: 0x2f7fe0, sopor: 0xffc21a };

export class Levande {
  constructor(k) { this.k = k; this.orig = new Map(); this.lage = {}; }   // orig: mesh → { pos, quat, mat }

  uppdatera(h, R) {
    const k = this.k; if (!h || !h.states || !k._meshPerNamn) return;
    let andrat = false;
    for (const n of Object.keys(this.lage)) if (!(n in R)) { this.satt(n, null, {}); andrat = true; }   // regeln togs bort
    for (const [n, r] of Object.entries(R)) {
      const s = r && r.entity && h.states[r.entity], l = s ? this.tolka(r, s) : null;
      if ((this.lage[n] || null) === l) continue;
      this.satt(n, l, r); andrat = true;
    }
    if (andrat) k._ritaNu();
  }

  // Vad entiteten säger, som ett kort läge (null = som vanligt).
  tolka(r, s) {
    const t = r.typ || "lucka", v = s.state;
    if (t === "klimat") { const a = s.attributes.hvac_action || v; return a === "heating" || a === "heat" ? "varm" : a === "cooling" || a === "cool" ? "kall" : null; }
    if (t === "sopor") { const d0 = new Date().setHours(0, 0, 0, 0); for (const [d, x] of Object.entries(s.attributes)) { const n = /^\d{4}-\d\d-\d\d$/.test(d) ? Math.round((new Date(d + "T00:00") - d0) / 864e5) : -1; if (n >= 0 && n <= (r.inom != null ? r.inom : 1) && String(x).includes(r.matchar)) return "sopor"; } return null; }
    const pa = r.over != null ? Number(v) > Number(r.over) : PA.has(v);
    return pa ? (t === "glod" ? "glod" : "oppen") : null;
  }

  satt(n, l, r) {
    const P = this.k._meshPerNamn, ms = (r.delar || [n]).flatMap((d) => P[d] || []), M = this.ms ||= {};
    for (const m of M[n] || ms) this.aterstall(m);   // N15-8: delar = hela möbeln (regel från Föremål-panelen)
    M[n] = ms;
    if (l) this.lage[n] = l; else delete this.lage[n];
    if (!l || !ms.length) return;
    if (l === "oppen") return this.vrid(ms, r);
    for (const m of ms) this.ton(m, FARG[l], l === "glod" ? 1.4 : l === "sopor" ? 0.9 : 0.55);
  }

  spara(m) { if (!this.orig.has(m)) this.orig.set(m, { pos: m.position.clone(), quat: m.quaternion.clone(), mat: m.material }); return this.orig.get(m); }

  aterstall(m) {
    const o = this.orig.get(m); if (!o) return;
    m.position.copy(o.pos); m.quaternion.copy(o.quat);
    if (m.material !== o.mat) { for (const x of [].concat(m.material)) x.dispose(); m.material = o.mat; }
    this.orig.delete(m);
  }

  // Lucka: alla delar vrids tillsammans kring en kant av deras gemensamma låda (i förälderns rum).
  vrid(ms, r) {
    const box = new THREE.Box3(), b = new THREE.Box3();
    for (const m of ms) { if (!m.geometry) continue; m.geometry.boundingBox || m.geometry.computeBoundingBox(); m.updateMatrix(); box.union(b.copy(m.geometry.boundingBox).applyMatrix4(m.matrix)); }
    if (box.isEmpty()) return;
    const g = r.gangjarn || "vanster", vinkel = THREE.MathUtils.degToRad(r.vinkel != null ? +r.vinkel : 70);
    const p = new THREE.Vector3(g === "hoger" ? box.max.x : box.min.x, box.min.y, g === "ned" ? box.max.z : box.min.z);
    const q = new THREE.Quaternion().setFromAxisAngle(g === "ned" ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), g === "hoger" ? -vinkel : vinkel);
    for (const m of ms) { this.spara(m); m.position.sub(p).applyQuaternion(q).add(p); m.quaternion.premultiply(q); }
  }

  // Ton: egen kopia av materialet (material delas ofta mellan föremål), självlysande i lägets färg.
  ton(m, farg, styrka) {
    const o = this.spara(m);
    m.material = [].concat(o.mat).map((x) => { const c = x.clone(); if (c.emissive) { c.emissive.setHex(farg); c.emissiveIntensity = styrka; } else if (c.color) c.color.setHex(farg); return c; });
    if (!Array.isArray(o.mat)) m.material = m.material[0];
  }

  stopp() { for (const m of [...this.orig.keys()]) this.aterstall(m); this.lage = {}; if (this.k && this.k._scen) this.k._ritaNu(); this.k = null; }
}
export default Levande;
