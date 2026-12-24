

import { THREE } from "../overview.js";
import { t } from "./lang.js";
import { partOn } from "./part-on.js";
import { showMarker, hideMarker } from "./bin-markers.js";

export function placeBox(k, ent) {
  let p = null;
  try { p = k._entAnchor(ent)[ent]; } catch (e) {   }
  if (!p) { const m = k._entMesh && k._entMesh.get(ent); p = m && m.position; }
  if (!p || ![p.x, p.y, p.z].every(Number.isFinite)) return null;
  return new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(p.x, p.y, p.z), new THREE.Vector3(0.6, 0.6, 0.6));
}

// What stands open or unlocked says so on the same small tag as the bin: a word is read from across the room, an arrow has to be guessed.
// Everything else the row is about (an alarm, a battery) keeps the arrow: the row says what it is.
export function tagFor(h, ent) {
  const s = h && h.states && h.states[ent], dom = String(ent).split(".")[0], dc = s && s.attributes && s.attributes.device_class; if (!s) return "";
  if (dom === "lock") return s.state === "jammed" ? t(h, "Jammed") : s.state === "unlocked" ? t(h, "Unlocked") : "";
  if (dom === "binary_sensor" && s.state === "on") return dc === "window" ? t(h, "Window open") : ["door", "opening", "garage_door"].includes(dc) ? t(h, "Open") : "";
  return dom === "cover" && s.state === "open" ? t(h, "Open") : "";
}

// ents: everything the row is about, one entity or several. Each open door and window has a mark of its own.
export function ringFor(k, ents) {
  const h = k._hassLive || k._hass, want = new Map((partOn(k._config || {}, "ring") ? [].concat(ents || []).filter(Boolean) : []).map((e) => [e, tagFor(h, e)]));
  if (!k._ringEnts || k._ringScene !== k._scen) { k._ringEnts = new Map(); k._ringScene = k._scen; }
  let modified = false;
  for (const [e, title] of k._ringEnts) if (want.get(e) !== title) { hideMarker(k, "ring:" + e, "vila"); k._ringEnts.delete(e); modified = true; }
  for (const [e, title] of want) {
    if (k._ringEnts.has(e)) continue;
    const box = k._scen && placeBox(k, e); if (!box) continue;
    showMarker(k, "ring:" + e, "vila", box, title ? { title, ring: false } : undefined); k._ringEnts.set(e, title); modified = true;
  }
  if (modified) k._drawNow();
}
