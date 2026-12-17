// VILA-RING: ring och pil i 3D vid dörren, låset eller larmgivaren som skärmsläckarens rad handlar om. Samma märke som sopkärlet
// (fn/sopmarkor.js) och det följer kameran eftersom det står i scenen. Saknar saken en plats i huset märks inget.
import { THREE } from "../oversikt.js";
import { partOn } from "./delar.js";
import { showMarker, hideMarker } from "./sopmarkor.js";

/** låda runt sakens plats i scenen, eller null; hellre ingen ring än en på fel ställe (ett rums mitt räknas inte) */
export function placeBox(k, ent) {
  let p = null;
  try { p = k._entAnchor()[ent]; } catch (e) { /* huset utan enhetsankare */ }
  if (!p) { const m = k._entMesh && k._entMesh.get(ent); p = m && m.position; }
  if (!p || ![p.x, p.y, p.z].every(Number.isFinite)) return null;
  return new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(p.x, p.y, p.z), new THREE.Vector3(0.6, 0.6, 0.6));
}

/** flytta märket till `ent` (eller ta bort det); ritar bara om när något ändras */
export function ringFor(k, ent) {
  const want = ent && partOn(k._config || {}, "ring") ? ent : "";
  if (want === (k._ringEnt || "") && (!want || k._ringScene === k._scen)) return;
  if (k._ringEnt) hideMarker(k, "ring:" + k._ringEnt, "vila");
  k._ringEnt = ""; k._ringScene = k._scen;
  const box = want && k._scen && placeBox(k, want);
  if (box) { showMarker(k, "ring:" + want, "vila", box); k._ringEnt = want; }
  k._drawNow();
}
