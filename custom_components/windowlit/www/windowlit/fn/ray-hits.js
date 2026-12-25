// The same answer as raycaster.intersectObjects(list, false), without reading every triangle of every mesh.
// A mesh of many triangles is split once into runs of neighbours with a box each; only the runs whose box the ray crosses are read, by three.js itself.
import * as THREE from "../three.module.min.js";

const RUN = 24, MANY = 96;   // triangles in a run, and the fewest a mesh needs for the boxes to pay
const known = new WeakMap(), inv = new THREE.Matrix4(), a = new THREE.Vector3(), b = new THREE.Vector3(), mid = new THREE.Vector3();

function runsOf(g) {
  const p = g.attributes.position, ix = g.index, n = Math.floor((ix ? ix.count : p.count) / 3), k = known.get(g);
  if (k && k.p === p && k.v === p.version && k.ix === ix && k.iv === (ix ? ix.version : 0) && k.n === n) return k;
  const m = Math.ceil(n / RUN), box = new Float64Array(m * 6), P = p.array, I = ix && ix.array;
  for (let r = 0; r < m; r++) {
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let i = r * RUN * 3, e = Math.min(n, (r + 1) * RUN) * 3; i < e; i++) {
      const q = (I ? I[i] : i) * 3, x = P[q], y = P[q + 1], z = P[q + 2];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    const pad = 1e-6 + 1e-6 * Math.max(Math.abs(x0), Math.abs(x1), Math.abs(y0), Math.abs(y1), Math.abs(z0), Math.abs(z1));   // rounding never hides a hit
    box.set([x0 - pad, y0 - pad, z0 - pad, x1 + pad, y1 + pad, z1 + pad], r * 6);
  }
  const out = { p, v: p.version, ix, iv: ix ? ix.version : 0, n, m, box };
  known.set(g, out); return out;
}

const plain = (g) => { const p = g && g.attributes && g.attributes.position; return !!p && !p.isInterleavedBufferAttribute && !p.normalized && p.itemSize === 3 && !Object.keys(g.morphAttributes || {}).length && (g.index ? g.index.count : p.count) >= MANY * 3; };

/** does the way from o along d, t from 0 to far, cross box number r */
function crosses(box, r, o, d, far) {
  let t0 = 0, t1 = far;
  for (let k = 0; k < 3; k++) {
    const O = k ? (k === 1 ? o.y : o.z) : o.x, D = k ? (k === 1 ? d.y : d.z) : d.x, lo = box[r * 6 + k], hi = box[r * 6 + 3 + k];
    if (Math.abs(D) < 1e-12) { if (O < lo || O > hi) return false; continue; }
    let p = (lo - O) / D, q = (hi - O) / D; if (p > q) { const s = p; p = q; q = s; }
    if (p > t0) t0 = p; if (q < t1) t1 = q; if (t0 > t1) return false;
  }
  return true;
}

function one(caster, o, hits) {
  const g = o.geometry;
  if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !o.isBatchedMesh && o.raycast === THREE.Mesh.prototype.raycast && g?.boundingSphere) {   // most meshes are nowhere near: told in the world, before anything is turned around
    const s = g.boundingSphere, r = s.radius * o.matrixWorld.getMaxScaleOnAxis(); mid.copy(s.center).applyMatrix4(o.matrixWorld);
    if (caster.ray.distanceSqToPoint(mid) > r * r * 1.0001 + 1e-9) return;
  }
  if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.isBatchedMesh || o.raycast !== THREE.Mesh.prototype.raycast || !plain(g)) { o.raycast(caster, hits); return; }
  if (!g.boundingSphere) g.computeBoundingSphere();
  const s = g.boundingSphere, e = o.matrixWorld.elements;
  inv.copy(o.matrixWorld).invert();
  // the ray in the space of the mesh; b is not made one long, so that t is still metres in the world
  a.copy(caster.ray.origin).applyMatrix4(inv); b.copy(caster.ray.origin).add(caster.ray.direction).applyMatrix4(inv).sub(a);
  if (!Number.isFinite(a.x + b.x + b.y + b.z) || !e) { o.raycast(caster, hits); return; }
  const l2 = b.lengthSq(), t = Math.max(0, ((s.center.x - a.x) * b.x + (s.center.y - a.y) * b.y + (s.center.z - a.z) * b.z) / l2), dx = a.x + b.x * t - s.center.x, dy = a.y + b.y * t - s.center.y, dz = a.z + b.z * t - s.center.z;
  if (dx * dx + dy * dy + dz * dz > s.radius * s.radius * 1.0001 + 1e-9) return;
  const k = runsOf(g), old = g.drawRange, from0 = old.start, to0 = from0 + old.count, far = caster.far * 1.000001 + 1e-6;
  const read = (r0, r1) => {
    const start = Math.max(from0, r0 * RUN * 3), end = Math.min(to0, Math.min(k.n, r1 * RUN) * 3); if (end <= start) return;
    g.drawRange = { start, count: end - start }; o.raycast(caster, hits);
  };
  let begin = -1;
  try {
    for (let r = 0; r < k.m; r++) {
      if (crosses(k.box, r, a, b, far)) { if (begin < 0) begin = r; } else if (begin >= 0) { read(begin, r); begin = -1; }
    }
    if (begin >= 0) read(begin, k.m);
  } finally { g.drawRange = old; }
}

/** What the ray hits in these objects, nearest first. Their children are not looked at. */
export function rayHits(caster, list) {
  const hits = [];
  for (const o of list) if (o.layers.test(caster.layers)) one(caster, o, hits);
  return hits.sort((p, q) => p.distance - q.distance);
}
