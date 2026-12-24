

import { THREE } from "../overview.js";
import { partOn } from "./parts.js";
import { showMarker, hideMarker } from "./bin-markers.js";

export function placeBox(k, ent) {
  let p = null;
  try { p = k._entAnchor(ent)[ent]; } catch (e) {   }
  if (!p) { const m = k._entMesh && k._entMesh.get(ent); p = m && m.position; }
  if (!p || ![p.x, p.y, p.z].every(Number.isFinite)) return null;
  return new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(p.x, p.y, p.z), new THREE.Vector3(0.6, 0.6, 0.6));
}

export function ringFor(k, ent) {
  const want = ent && partOn(k._config || {}, "ring") ? ent : "";
  if (want === (k._ringEnt || "") && (!want || k._ringScene === k._scen)) return;
  if (k._ringEnt) hideMarker(k, "ring:" + k._ringEnt, "vila");
  k._ringEnt = ""; k._ringScene = k._scen;
  const box = want && k._scen && placeBox(k, want);
  if (box) { showMarker(k, "ring:" + want, "vila", box); k._ringEnt = want; }
  k._drawNow();
}
