

import * as THREE from "../three.module.min.js";
import { say } from "./lang.js";

const M4 = new THREE.Matrix4(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3();

export const spotKey = (ent, i) => `${ent}#${i + 1}`;

export function spotEntries(u) {
  const a = u.pts && u.pts.isPoints ? u.pts.geometry.attributes.position.array : null;
  if (!a) return [];
  const n = a.length / 3, out = [];
  const pole0 = [];
  if (u.pole) for (let i = 0; i < u.pole.count; i++) { u.pole.getMatrixAt(i, M4); M4.decompose(V, Q, S); pole0.push({ x: V.x, y: V.y, z: V.z }); }
  for (let i = 0; i < n; i++) {
    const keyName = spotKey(u.ent[0], i);
    out.push([keyName, { nameLabel: "ute_" + keyName, meshes: [new THREE.Object3D()], c0: new THREE.Vector3(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]), mark: null, outdoor: u, simple: true,
      spot: { ent: u.ent[0], i, n, pole0: n === (u.pole ? u.pole.count : -1) ? pole0[i] : null } }]);
  }
  return out;
}

/** dy: how much higher the ground is here than where the spot is drawn in the model. */
export function spotAssign(L, x, z, dy = 0) {
  const u = L.outdoor, s = L.spot, attr = u.pts.geometry.attributes.position;
  attr.array[s.i * 3] = x; attr.array[s.i * 3 + 2] = z; attr.array[s.i * 3 + 1] = (s.y0 ??= attr.array[s.i * 3 + 1]) + dy; attr.needsUpdate = true;
  u.pts.geometry.computeBoundingSphere();
  if (u.body) u.body.relocate(s.i, x, z);
  if (u.pole && s.pole0) {
    u.pole.getMatrixAt(s.i, M4); M4.decompose(V, Q, S);
    V.x = s.pole0.x + (x - L.c0.x); V.y = s.pole0.y + dy; V.z = s.pole0.z + (z - L.c0.z);
    M4.compose(V, Q, S); u.pole.setMatrixAt(s.i, M4); u.pole.instanceMatrix.needsUpdate = true;
  }
}

export function spotObs(L) {
  return `<dt>Note</dt><dd>${say("Spot {a} of {n} on the same switch. Only this spot is moved.", { a: L.spot.i + 1, n: L.spot.n })}</dd>`;
}
