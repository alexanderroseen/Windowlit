// En entitet som styr flera spotar (t.ex. light.spotlights_tradgarden, 4 spotar mot träden): varje spot placeras för sig
// med samma flytt-UI som övriga lampor (fn/lampor3d.js). hus.json markerar posten med "enskilda": true (hus/sg_hus.py).
// Lagring: sg_utelampor_pos = { "entitet#n": [x, z] } i meter, n = 1 … antal. Husbygget läser samma nycklar (modell.UTEPUNKTER),
// så husbilden och hus.json visar samma lägen efter nästa ombyggnad.
import * as THREE from "../three.module.min.js";

const M4 = new THREE.Matrix4(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3();

// nyckeln för spot i (0-baserat) i en post
export const spotNyckel = (ent, i) => `${ent}#${i + 1}`;

// en lamppost per spot i kortets _lampM. meshes[0] är ett tomt föremål (inte i scenen) som bär förskjutningen,
// så att lampor3d:s sparande, pilsteg, Ångra och tvillingexporten fungerar som för andra lampor.
export function spotPoster(u) {
  const a = u.pts && u.pts.isPoints ? u.pts.geometry.attributes.position.array : null;
  if (!a) return [];
  const n = a.length / 3, ut = [];
  const pol0 = [];
  if (u.pol) for (let i = 0; i < u.pol.count; i++) { u.pol.getMatrixAt(i, M4); M4.decompose(V, Q, S); pol0.push({ x: V.x, z: V.z }); }
  for (let i = 0; i < n; i++) {
    const nyckel = spotNyckel(u.ent[0], i);
    ut.push([nyckel, { namn: "ute_" + nyckel, meshes: [new THREE.Object3D()], c0: new THREE.Vector3(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]), mark: null, ute: u, enkel: true,
      spot: { ent: u.ent[0], i, n, pol0: n === (u.pol ? u.pol.count : -1) ? pol0[i] : null } }]);
  }
  return ut;
}

// flyttar spotens ljuspunkt och dess ljuspöl till absolut x/z (anropas av _lampSatt)
export function spotSatt(L, x, z) {
  const u = L.ute, s = L.spot, attr = u.pts.geometry.attributes.position;
  attr.array[s.i * 3] = x; attr.array[s.i * 3 + 2] = z; attr.needsUpdate = true;
  u.pts.geometry.computeBoundingSphere();
  if (u.kropp) u.kropp.flytta(s.i, x, z);
  if (u.pol && s.pol0) {
    u.pol.getMatrixAt(s.i, M4); M4.decompose(V, Q, S);
    V.x = s.pol0.x + (x - L.c0.x); V.z = s.pol0.z + (z - L.c0.z);
    M4.compose(V, Q, S); u.pol.setMatrixAt(s.i, M4); u.pol.instanceMatrix.needsUpdate = true;
  }
}

// panelens rad om spoten: talar om att bara den här spoten flyttas
export function spotObs(L) {
  return `<dt>Obs</dt><dd>Spot ${L.spot.i + 1} av ${L.spot.n} på samma brytare. Bara den här spoten flyttas.</dd>`;
}
