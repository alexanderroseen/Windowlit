// LM-1: ljusslingornas kropp – svart kabel, sockel och kupa – så att slingan syns även när den är släckt (ägaren 2026-12-08).
// Skenet (u.pts) ritas av kortet som förut och finns bara när lampan är tänd. Kroppens form kommer ur lampans modellnummer i HA
// (lampmodeller.js, fältet kropp). Måtten är uppskattade ur produktbilder; Govee anger dem inte.
import * as THREE from "../three.module.min.js";
import { kannIgen } from "./lampmodeller.js";
import { SLINGPROFIL, arSma } from "./lampvarianter.js";

// profiler [radie, höjd] i meter, y = 0 mitt i kupan (där skenet sitter); topp = kabelns höjd
export const FORM = {
  kona: { topp: 0.088, sockel: [[0.032, 0.008], [0.031, 0.02], [0.019, 0.072], [0.018, 0.08], [0, 0.08]],                              // H7037–H7039
    kupa: [[0, -0.032], [0.013, -0.029], [0.023, -0.022], [0.03, -0.011], [0.032, 0], [0.032, 0.008]] },
  paron: { topp: 0.098, sockel: [[0.016, 0.042], [0.0185, 0.044], [0.0185, 0.062], [0.016, 0.066], [0.016, 0.088], [0, 0.09]],          // H7020/H7021
    kupa: [[0, -0.036], [0.012, -0.033], [0.021, -0.023], [0.0245, -0.008], [0.023, 0.008], [0.017, 0.028], [0.015, 0.044]] },
};
FORM.prick = { topp: 0.005, sockel: [[0.003, 0.003], [0.003, 0.006], [0, 0.006]], kupa: [[0, -0.005], [0.005, -0.005], [0.005, 0.004], [0, 0.004]] };   // H70C1/H70C2
Object.assign(FORM, SLINGPROFIL);   // LM-5e: permanent (takfot), glob
const LUCKA = 2.6, BITAR = 6;   // längre avstånd än så (m) = nästa delsträcka, ingen kabel emellan
const geo = {};
const svarv = (namn, del) => (geo[namn + del] ||= new THREE.LatheGeometry(FORM[namn][del].map(([r, y]) => new THREE.Vector2(r, y)), 14));
const ejTraff = () => {};   // trycket på slingan sköts punkt för punkt av kortet

export const iRegistret = (kort, ent) => !!(kort._hass && kort._hass.entities && kort._hass.entities[ent]);
// lampans modell ur HA:s enhetsregister
export function modellAv(kort, ent) {
  const h = kort._hass || {}, e = h.entities && h.entities[ent];
  return kannIgen(e && e.device_id && h.devices ? h.devices[e.device_id] : null, ent);
}
// null = lampan är ingen slinga
export function kroppForm(kort, u) {
  const m = modellAv(kort, u.ent[0]);
  if (m.fam !== "slinga" && !/slinga$/.test(u.stil)) return null;
  return FORM[m.kropp] ? m.kropp : arSma(m.kropp) ? "prick" : "paron";
}

export function byggSlinga(kort, u) {
  if (!u.pts.isPoints || u.enskilda) return null;
  const a = u.pts.geometry.attributes.position, n = a.count, namn = n > 2 && kroppForm(kort, u); if (!namn) return null;
  const F = FORM[namn], P = []; for (let i = 0; i < n; i++) P.push(new THREE.Vector3().fromBufferAttribute(a, i));
  const svart = new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.6 }), vit = new THREE.MeshStandardMaterial({ color: 0xe9e8e3, roughness: 0.35, emissive: 0x000000 });
  const trad = new THREE.LineBasicMaterial({ color: 0x17181a }), mat = [svart, vit, trad];
  const g = new THREE.Group(); g.name = "slingkropp";
  Object.defineProperty(g, "position", { configurable: true, enumerable: true, value: u.pts.position });   // följer med när slingan flyttas
  const M = new THREE.Matrix4(), inst = (gm, m, antal) => { const x = new THREE.InstancedMesh(gm, m, antal); x.frustumCulled = false; x.raycast = ejTraff; g.add(x); return x; };
  const sockel = inst(svarv(namn, "sockel"), svart, n), kupa = inst(svarv(namn, "kupa"), vit, n);
  P.forEach((p, i) => { M.makeTranslation(p.x, p.y, p.z); sockel.setMatrixAt(i, M); kupa.setMatrixAt(i, M); });
  // kabeln hänger lite mellan lamporna. Linjen är alltid minst en bildpunkt bred (syns på håll), rören ger tjocklek på nära håll
  const L = [], sida = new THREE.Vector3();
  for (let i = 1; i < n; i++) {
    const d = P[i].distanceTo(P[i - 1]); if (d > LUCKA || d < 0.02) continue;
    const v = Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z), lod = v < 0.3 * d; let f = null;   // häng bara på vågräta sträckor; lodrätt går kabeln bakom lamporna
    if (!lod) sida.set(P[i].x - P[i - 1].x, 0, P[i].z - P[i - 1].z).normalize();
    for (let j = 0; j <= BITAR; j++) { const t = j / BITAR, q = P[i - 1].clone().lerp(P[i], t); q.y += F.topp - (lod || F.rak ? 0 : 0.16 * v * t * (1 - t)); if (lod) q.addScaledVector(sida, 0.04 * Math.min(1, 4 * t, 4 * (1 - t))); if (f) L.push(f, q); f = q; }
  }
  if (L.length) {
    const ror = inst(geo.ror ||= new THREE.CylinderGeometry(0.0035, 0.0035, 1, 5, 1, true), svart, L.length / 2), upp = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), v = new THREE.Vector3();
    for (let i = 0; i < L.length; i += 2) { v.subVectors(L[i + 1], L[i]); const l = v.length(); q.setFromUnitVectors(upp, v.divideScalar(l)); M.compose(L[i].clone().lerp(L[i + 1], 0.5), q, new THREE.Vector3(1, l, 1)); ror.setMatrixAt(i / 2, M); }
    const linje = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(L), trad); linje.frustumCulled = false; linje.raycast = ejTraff; g.add(linje);
  }
  kort._allaMat.push(...mat); kort._scen.add(g);
  let vet = iRegistret(kort, u.ent[0]), form = namn;   // modellnumret kan komma först efter att scenen byggts
  return {
    grupp: g,
    satt(hex, br) {
      if (!vet && iRegistret(kort, u.ent[0])) { vet = true; const f = kroppForm(kort, u); if (f && f !== form) { form = f; sockel.geometry = svarv(f, "sockel"); kupa.geometry = svarv(f, "kupa"); } }
      g.visible = !kort._arDold("lamp", u.ent[0]); vit.emissive.setHex(br ? hex : 0); vit.emissiveIntensity = br ? 0.35 + 0.9 * br : 0;
    },
    bort() {
      kort._scen.remove(g); const bortM = new Set(mat); kort._allaMat = kort._allaMat.filter((m) => !bortM.has(m));
      for (const x of g.children) { if (x.isInstancedMesh) x.dispose(); else x.geometry.dispose(); }   // svarvade former och rör delas
      for (const m of mat) m.dispose();
    },
  };
}
