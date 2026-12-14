// Strålar mot modellens trianglar – en källa för solsimuleringen (fn/varme.js) och kameratäckningen (fn/sensorer.js).
// Hinder: väggar med fönsterhål, tak, takfot, veranda, förråd, staket … – inte glas, fönster/altandörrar, möbler, lampor, träd,
// växter, mark eller ytskikt på väggar (yta_). Byggs en gång per modell (cachas på kortet).
import { THREE } from "../oversikt.js";

const SKIP = /^(fonster_|altandorr_|lampa_|mobel_|trad_|armatur_|mark_|golv_|sockel_|vaxt|spalje_|yta_)/;

export function hinder(k) {
  if (k._hinder && k._hinder.d === k._data) return k._hinder.occ;
  const occ = [], M = k._data.material || {};
  for (const o of k._data.objekt || []) {
    if (!o.n || !o.d || SKIP.test(o.n)) continue;
    const tri = [];
    for (const del of o.d) { if (M[del.m] && M[del.m].o != null && M[del.m].o < 1) continue; for (const vi of del.i) tri.push(del.p[vi * 3] / 100, del.p[vi * 3 + 1] / 100, del.p[vi * 3 + 2] / 100); }
    if (!tri.length) continue;
    const box = new THREE.Box3(); for (let j = 0; j < tri.length; j += 3) box.expandByPoint(new THREE.Vector3(tri[j], tri[j + 1], tri[j + 2]));
    occ.push({ n: o.n, box: box.expandByScalar(0.01), tri });
  }
  k._hinder = { d: k._data, occ };
  return occ;
}

// skyms strålen (ray, från p) av någon triangel mellan minAvst och maxAvst (meter)? maxAvst = Infinity för solen.
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), hit = new THREE.Vector3();
export function skyms(occ, ray, minAvst = 0.02, maxAvst = Infinity) {
  const min2 = minAvst * minAvst, max2 = maxAvst * maxAvst;
  for (const o of occ) {
    if (!ray.intersectsBox(o.box)) continue;
    const t = o.tri;
    for (let j = 0; j < t.length; j += 9) {
      a.set(t[j], t[j + 1], t[j + 2]); b.set(t[j + 3], t[j + 4], t[j + 5]); c.set(t[j + 6], t[j + 7], t[j + 8]);
      if (ray.intersectTriangle(a, b, c, false, hit)) { const d2 = hit.distanceToSquared(ray.origin); if (d2 > min2 && d2 < max2) return true; }
    }
  }
  return false;
}

// syns punkten q (Vector3) från kameran c ({lage, hojd, mal, fov, rackvidd}; höjd över golvet y 0)?
const ray = new THREE.Ray(), riktn = new THREE.Vector3();
export function kameraSer(occ, c, q) {
  const dx = q.x - c.lage[0], dz = q.z - c.lage[1], d = Math.hypot(dx, dz);
  if (d > c.rackvidd || d < 0.2) return d < 0.2;
  const mx = c.mal[0] - c.lage[0], mz = c.mal[1] - c.lage[1], ml = Math.hypot(mx, mz) || 1;
  if ((dx * mx + dz * mz) / (d * ml) < Math.cos(c.fov / 2 * Math.PI / 180)) return false;
  riktn.set(dx, q.y - c.hojd, dz); const L = riktn.length(); riktn.divideScalar(L);
  ray.origin.set(c.lage[0], c.hojd, c.lage[1]); ray.direction.copy(riktn);
  return !skyms(occ, ray, 0.15, L - 0.1);
}
