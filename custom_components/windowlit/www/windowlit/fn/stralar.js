// Strålar mot modellens trianglar – en källa för solsimuleringen (fn/varme.js) och kameratäckningen (fn/sensorer.js).
// Hinder: väggar med fönsterhål, tak, takfot, veranda, förråd, staket … – inte glas, fönster/altandörrar, möbler, lampor, träd,
// växter, mark eller ytskikt på väggar (yta_). Byggs en gång per modell (cachas på kortet).
import { THREE } from "../oversikt.js";

const SKIP = /^(fonster_|altandorr_|lampa_|mobel_|trad_|armatur_|mark_|golv_|sockel_|vaxt|spalje_|yta_)/;

export function obstacle(k) {
  if (k._obstacle && k._obstacle.d === k._data) return k._obstacle.occ;
  const occ = [], M = k._data.material || {};
  for (const o of k._data.object || []) {
    if (!o.n || !o.d || SKIP.test(o.n)) continue;
    const tri = [];
    for (const part of o.d) { if (M[part.m] && M[part.m].o != null && M[part.m].o < 1) continue; for (const vi of part.i) tri.push(part.p[vi * 3] / 100, part.p[vi * 3 + 1] / 100, part.p[vi * 3 + 2] / 100); }
    if (!tri.length) continue;
    const box = new THREE.Box3(); for (let j = 0; j < tri.length; j += 3) box.expandByPoint(new THREE.Vector3(tri[j], tri[j + 1], tri[j + 2]));
    occ.push({ n: o.n, box: box.expandByScalar(0.01), tri });
  }
  k._obstacle = { d: k._data, occ };
  return occ;
}

// skyms strålen (ray, från p) av någon triangel mellan minAvst och maxAvst (meter)? maxAvst = Infinity för solen.
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), here = new THREE.Vector3();
export function isObscured(occ, ray, minDist = 0.02, maxDist = Infinity) {
  const min2 = minDist * minDist, max2 = maxDist * maxDist;
  for (const o of occ) {
    if (!ray.intersectsBox(o.box)) continue;
    const t = o.tri;
    for (let j = 0; j < t.length; j += 9) {
      a.set(t[j], t[j + 1], t[j + 2]); b.set(t[j + 3], t[j + 4], t[j + 5]); c.set(t[j + 6], t[j + 7], t[j + 8]);
      if (ray.intersectTriangle(a, b, c, false, here)) { const d2 = here.distanceToSquared(ray.origin); if (d2 > min2 && d2 < max2) return true; }
    }
  }
  return false;
}

// syns punkten q (Vector3) från kameran c ({lage, hojd, mal, fov, rackvidd}; höjd över golvet y 0)?
const ray = new THREE.Ray(), dirVec = new THREE.Vector3();
export function cameraSer(occ, c, q) {
  const dx = q.x - c.modeKey[0], dz = q.z - c.modeKey[1], d = Math.hypot(dx, dz);
  if (d > c.range || d < 0.2) return d < 0.2;
  const mx = c.goal[0] - c.modeKey[0], mz = c.goal[1] - c.modeKey[1], ml = Math.hypot(mx, mz) || 1;
  if ((dx * mx + dz * mz) / (d * ml) < Math.cos(c.fov / 2 * Math.PI / 180)) return false;
  dirVec.set(dx, q.y - c.height, dz); const L = dirVec.length(); dirVec.divideScalar(L);
  ray.origin.set(c.modeKey[0], c.height, c.modeKey[1]); ray.direction.copy(dirVec);
  return !isObscured(occ, ray, 0.15, L - 0.1);
}
