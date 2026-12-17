// En entitet som styr flera spotar (t.ex. light.spotlights_tradgarden, 4 spotar mot träden): varje spot placeras för sig
// med samma flytt-UI som övriga lampor (fn/lampor3d.js). hus.json markerar posten med "enskilda": true (hus/sg_hus.py).
// Lagring: sg_utelampor_pos = { "entitet#n": [x, z] } i meter, n = 1 … antal. Husbygget läser samma nycklar (modell.UTEPUNKTER),
// så husbilden och hus.json visar samma lägen efter nästa ombyggnad.
import * as THREE from "../three.module.min.js";

const M4 = new THREE.Matrix4(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3();

// nyckeln för spot i (0-baserat) i en post
export const spotKey = (ent, i) => `${ent}#${i + 1}`;

// en lamppost per spot i kortets _lampM. meshes[0] är ett tomt föremål (inte i scenen) som bär förskjutningen,
// så att lampor3d:s sparande, pilsteg, Ångra och tvillingexporten fungerar som för andra lampor.
export function spotEntries(u) {
  const a = u.pts && u.pts.isPoints ? u.pts.geometry.attributes.position.array : null;
  if (!a) return [];
  const n = a.length / 3, out = [];
  const pole0 = [];
  if (u.pole) for (let i = 0; i < u.pole.count; i++) { u.pole.getMatrixAt(i, M4); M4.decompose(V, Q, S); pole0.push({ x: V.x, z: V.z }); }
  for (let i = 0; i < n; i++) {
    const keyName = spotKey(u.ent[0], i);
    out.push([keyName, { nameLabel: "ute_" + keyName, meshes: [new THREE.Object3D()], c0: new THREE.Vector3(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]), mark: null, outdoor: u, simple: true,
      spot: { ent: u.ent[0], i, n, pole0: n === (u.pole ? u.pole.count : -1) ? pole0[i] : null } }]);
  }
  return out;
}

// flyttar spotens ljuspunkt och dess ljuspöl till absolut x/z (anropas av _lampSatt)
export function spotAssign(L, x, z) {
  const u = L.outdoor, s = L.spot, attr = u.pts.geometry.attributes.position;
  attr.array[s.i * 3] = x; attr.array[s.i * 3 + 2] = z; attr.needsUpdate = true;
  u.pts.geometry.computeBoundingSphere();
  if (u.body) u.body.relocate(s.i, x, z);
  if (u.pole && s.pole0) {
    u.pole.getMatrixAt(s.i, M4); M4.decompose(V, Q, S);
    V.x = s.pole0.x + (x - L.c0.x); V.z = s.pole0.z + (z - L.c0.z);
    M4.compose(V, Q, S); u.pole.setMatrixAt(s.i, M4); u.pole.instanceMatrix.needsUpdate = true;
  }
}

// panelens rad om spoten: talar om att bara den här spoten flyttas
export function spotObs(L) {
  return `<dt>Obs</dt><dd>Spot ${L.spot.i + 1} av ${L.spot.n} på samma brytare. Bara den här spoten flyttas.</dd>`;
}
