// LM-1: ljusslingornas kropp – svart kabel, sockel och kupa – så att slingan syns även när den är släckt (ägaren 2026-12-08).
// Skenet (u.pts) ritas av kortet som förut och finns bara när lampan är tänd. Kroppens form kommer ur lampans modellnummer i HA
// (lampmodeller.js, fältet kropp). Måtten är uppskattade ur produktbilder; Govee anger dem inte.
import * as THREE from "../three.module.min.js";
import { feelAgain } from "./lampmodeller.js";
import { STRING_PROFILE, isSmall } from "./lampvarianter.js";

// profiler [radie, höjd] i meter, y = 0 mitt i kupan (där skenet sitter); topp = kabelns höjd
export const FORM = {
  taper: { peak: 0.088, plinth: [[0.032, 0.008], [0.031, 0.02], [0.019, 0.072], [0.018, 0.08], [0, 0.08]],                              // H7037–H7039
    shade: [[0, -0.032], [0.013, -0.029], [0.023, -0.022], [0.03, -0.011], [0.032, 0], [0.032, 0.008]] },
  pear: { peak: 0.098, plinth: [[0.016, 0.042], [0.0185, 0.044], [0.0185, 0.062], [0.016, 0.066], [0.016, 0.088], [0, 0.09]],          // H7020/H7021
    shade: [[0, -0.036], [0.012, -0.033], [0.021, -0.023], [0.0245, -0.008], [0.023, 0.008], [0.017, 0.028], [0.015, 0.044]] },
};
FORM.dot = { peak: 0.005, plinth: [[0.003, 0.003], [0.003, 0.006], [0, 0.006]], shade: [[0, -0.005], [0.005, -0.005], [0.005, 0.004], [0, 0.004]] };   // H70C1/H70C2
Object.assign(FORM, STRING_PROFILE);   // LM-5e: permanent (takfot), glob
const HATCH = 2.6, PIECES = 6;   // längre avstånd än så (m) = nästa delsträcka, ingen kabel emellan
const geo = {};
const lathe = (nameLabel, part) => (geo[nameLabel + part] ||= new THREE.LatheGeometry(FORM[nameLabel][part].map(([r, y]) => new THREE.Vector2(r, y)), 14));
const notHit = () => {};   // trycket på slingan sköts punkt för punkt av kortet

export const iRegistry = (card, ent) => !!(card._hass && card._hass.entities && card._hass.entities[ent]);
// lampans modell ur HA:s enhetsregister
export function modelRefOf(card, ent) {
  const h = card._hass || {}, e = h.entities && h.entities[ent];
  return feelAgain(e && e.device_id && h.devices ? h.devices[e.device_id] : null, ent);
}
// null = lampan är ingen slinga
export function bodyForm(card, u) {
  const m = modelRefOf(card, u.ent[0]);
  if (m.fam !== "lightString" && !/slinga$/.test(u.style)) return null;
  return FORM[m.body] ? m.body : isSmall(m.body) ? "dot" : "pear";
}

export function buildLightString(card, u) {
  if (!u.pts.isPoints || u.individual) return null;
  const a = u.pts.geometry.attributes.position, n = a.count, nameLabel = n > 2 && bodyForm(card, u); if (!nameLabel) return null;
  const F = FORM[nameLabel], P = []; for (let i = 0; i < n; i++) P.push(new THREE.Vector3().fromBufferAttribute(a, i));
  const black = new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.6 }), white = new THREE.MeshStandardMaterial({ color: 0xe9e8e3, roughness: 0.35, emissive: 0x000000 });
  const tree = new THREE.LineBasicMaterial({ color: 0x17181a }), mat = [black, white, tree];
  const g = new THREE.Group(); g.name = "slingkropp";
  Object.defineProperty(g, "position", { configurable: true, enumerable: true, value: u.pts.position });   // följer med när slingan flyttas
  const M = new THREE.Matrix4(), setting = (gm, m, count) => { const x = new THREE.InstancedMesh(gm, m, count); x.frustumCulled = false; x.raycast = notHit; g.add(x); return x; };
  const plinth = setting(lathe(nameLabel, "plinth"), black, n), shade = setting(lathe(nameLabel, "shade"), white, n);
  P.forEach((p, i) => { M.makeTranslation(p.x, p.y, p.z); plinth.setMatrixAt(i, M); shade.setMatrixAt(i, M); });
  // kabeln hänger lite mellan lamporna. Linjen är alltid minst en bildpunkt bred (syns på håll), rören ger tjocklek på nära håll
  const L = [], side = new THREE.Vector3();
  for (let i = 1; i < n; i++) {
    const d = P[i].distanceTo(P[i - 1]); if (d > HATCH || d < 0.02) continue;
    const v = Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z), lod = v < 0.3 * d; let f = null;   // häng bara på vågräta sträckor; lodrätt går kabeln bakom lamporna
    if (!lod) side.set(P[i].x - P[i - 1].x, 0, P[i].z - P[i - 1].z).normalize();
    for (let j = 0; j <= PIECES; j++) { const t = j / PIECES, q = P[i - 1].clone().lerp(P[i], t); q.y += F.peak - (lod || F.straight ? 0 : 0.16 * v * t * (1 - t)); if (lod) q.addScaledVector(side, 0.04 * Math.min(1, 4 * t, 4 * (1 - t))); if (f) L.push(f, q); f = q; }
  }
  if (L.length) {
    const touch = setting(geo.touch ||= new THREE.CylinderGeometry(0.0035, 0.0035, 1, 5, 1, true), black, L.length / 2), up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), v = new THREE.Vector3();
    for (let i = 0; i < L.length; i += 2) { v.subVectors(L[i + 1], L[i]); const l = v.length(); q.setFromUnitVectors(up, v.divideScalar(l)); M.compose(L[i].clone().lerp(L[i + 1], 0.5), q, new THREE.Vector3(1, l, 1)); touch.setMatrixAt(i / 2, M); }
    const line = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(L), tree); line.frustumCulled = false; line.raycast = notHit; g.add(line);
  }
  card._allMat.push(...mat); card._scen.add(g);
  let know = iRegistry(card, u.ent[0]), form = nameLabel;   // modellnumret kan komma först efter att scenen byggts
  return {
    group: g,
    assign(hex, br) {
      if (!know && iRegistry(card, u.ent[0])) { know = true; const f = bodyForm(card, u); if (f && f !== form) { form = f; plinth.geometry = lathe(f, "plinth"); shade.geometry = lathe(f, "shade"); } }
      g.visible = !card._isHidden("lamp", u.ent[0]); white.emissive.setHex(br ? hex : 0); white.emissiveIntensity = br ? 0.35 + 0.9 * br : 0;
    },
    away() {
      card._scen.remove(g); const awayM = new Set(mat); card._allMat = card._allMat.filter((m) => !awayM.has(m));
      for (const x of g.children) { if (x.isInstancedMesh) x.dispose(); else x.geometry.dispose(); }   // svarvade former och rör delas
      for (const m of mat) m.dispose();
    },
  };
}
