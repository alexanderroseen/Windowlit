

import { THREE } from "../overview.js";

const SKIP = /^(fonster_|altandorr_|lampa_|mobel_|trad_|armatur_|mark_|golv_|sockel_|vaxt|spalje_|yta_)/;

/* Furniture in a room is no obstacle, whether it was drawn with the house (mobel_) or is an item (fm_). A fence or a pavilion outside still is. */
const within = ([x, z], p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const furniture = (k, n) => {
  const it = /^fm_/.test(n) && ((k._fmStorage && k._fmStorage[n]) || (k._data.planItems && k._data.planItems[n])); if (!it) return false;
  return (k._data.room || []).some((r) => !r.outdoor && (Array.isArray(r.poly) && r.poly.length > 2 ? within([it.x, it.z], r.poly) : r.box && it.x > r.box[0] && it.x < r.box[2] && it.z > r.box[1] && it.z < r.box[3]));
};
export function obstacle(k) {
  if (k._obstacle && k._obstacle.d === k._data) return k._obstacle.occ;
  const occ = [], M = k._data.material || {};
  for (const o of k._data.object || []) {
    if (!o.n || !o.d || o.airy || SKIP.test(o.n) || furniture(k, o.n)) continue;
    const s = solid(o, M); if (s) occ.push(s);
  }
  k._obstacle = { d: k._data, occ };
  return occ;
}

/* The opaque triangles of one object, in metres, with the box around them. A wall with a facade has a core: the same wall without it. */
export function solid(o, M) {
  const tri = [];
  for (const part of o.core || o.d) { if (M[part.m] && M[part.m].o != null && M[part.m].o < 1) continue; for (const vi of part.i) tri.push(part.p[vi * 3] / 100, part.p[vi * 3 + 1] / 100, part.p[vi * 3 + 2] / 100); }
  if (!tri.length) return null;
  const box = new THREE.Box3(); for (let j = 0; j < tri.length; j += 3) box.expandByPoint(new THREE.Vector3(tri[j], tri[j + 1], tri[j + 2]));
  return { n: o.n, box: box.expandByScalar(0.01), tri };
}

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
