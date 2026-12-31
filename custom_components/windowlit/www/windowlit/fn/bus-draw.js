

import { THREE, release, geom } from "../overview.js";
import { conflict, readVersion, write } from "./ha-storage.js";
import { saveCollected } from "../datasource.js";

const KEY = "sg_buss", CHANGED = "Not saved. The drawing has been changed on another screen since you opened this one. If you save yours, the other screen's changes are lost.", UNREAD = "Not saved. The route that is there now could not be read when you began. Save again to replace it.";

const button = (act, text, of) => `<button type="button" data-act="${act}"${of ? " disabled" : ""}>${text}</button>`;

export function begin(mod) {
  const k = mod.k;
  mod.drawing = { p: [], hold: null, text: "Tap along the road in the direction the bus drives, preferably some way past the house both ways." };
  mod.drawing.keyName = mod.keyName || KEY;   // the house the card shows, also if another tab changes house meanwhile
  mod.drawing.seen = readVersion(k._hass, mod.drawing.keyName).catch(() => ({ unread: true }));   // what this drawing replaces
  mod.drawing.esc = (e) => { if (e.key === "Escape") finish(mod); };
  document.addEventListener("keydown", mod.drawing.esc);
  mod.drawing.hook = k._pressHook = (e) => {
    const r = mod.drawing, p = k._groundPoint(e, mark(k));
    if (!p) { r.text = "Tap the ground."; mod.text(); return true; }
    const q = [Math.round(p.x * 100) / 100, Math.round(p.z * 100) / 100], f = r.p[r.p.length - 1];
    if (!f || Math.hypot(q[0] - f[0], q[1] - f[1]) >= 1) { r.p.push(q); r.text = "Keep going along the road. At the stop, press Stop here."; }
    show(mod);
    return true;
  };
  show(mod);
}

const mark = (k) => (k._data.mark && k._data.mark.level) || 0;

export const rowHtml = (r, saved) => `<span class="ovt" role="status"><b>Draw the bus route:</b> <span>${r.text}</span></span><span class="ovk">`
  + button("rit-hall", "Stop here", !r.p.length) + button("rit-angra", "Undo", !r.p.length)
  + button("rit-spara", "Save", r.p.length < 2 || r.hold == null) + button("rit-avbryt", "Cancel")
  + (saved ? button("rit-bort", "Remove the drawn route") : "") + "</span>";

export async function click(mod, act) {
  const r = mod.drawing;
  if (act === "rit") return begin(mod);
  if (!r) return;
  if (act === "rit-avbryt") return finish(mod);
  if (act === "rit-hall") { r.hold = r.p.length - 1; r.text = "The stop is set. Keep drawing or press Save."; }
  else if (act === "rit-angra") { r.p.pop(); if (r.hold >= r.p.length) r.hold = null; r.text = "The last point was removed."; }
  else if (act === "rit-spara" || act === "rit-bort") {
    const from = mod.own && mod.o.sensor, v = act === "rit-bort" ? null : { route: r.p, hold: r.hold, ...(from && { sensor: from }) };   // a new route keeps its departures
    let was; try { was = await save(mod.k._hass, r, v); } catch (e) { r.text = e === UNREAD ? UNREAD : conflict(e) ? CHANGED : "Could not save. Try again."; return mod.text(); }
    finish(mod); mod.assign(v);
    return undo(mod.k, was, v);
  }
  show(mod);
}

/** A route is saved whole. Has another screen saved one since this drawing began, it is told once; saving again then replaces that one.
 *  After a restart the version is new although the route is the same: then there is nothing to tell. */
async function save(h, r, v) {
  let seen = await r.seen; const key = r.keyName;
  if (seen.unread) {   // read now. An empty place is safe to write in; a route that nobody here has seen is told about once
    seen = await readVersion(h, key); r.seen = seen; if (seen.value !== null && seen.value !== undefined) throw UNREAD;
  }
  try { await write(h, key, v, seen.version); } catch (e) {
    if (!conflict(e)) throw e;
    const now = await readVersion(h, key); r.seen = now;
    if (JSON.stringify(now.value ?? null) !== JSON.stringify(seen.value ?? null)) throw e;
    await write(h, key, v, now.version);
  }
  return seen.value;
}
/** The route is saved: here it only gets a place in Undo changes, also when it was removed. */
async function undo(k, before, after) { const source = await k._source?.(); if (source) await saveCollected(source, [{ keyName: KEY, before: before ?? {}, after: after ?? {} }], { display: k.displayName?.() }); }

function show(mod) {
  const k = mod.k, r = mod.drawing, g0 = mark(k) + 0.1;
  clear(mod);
  const g = r.grp = new THREE.Group(); g.name = "bussrit";
  const m = (c) => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, depthTest: false, transparent: true, opacity: 0.85, toneMapped: false });
  const add = (geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.renderOrder = 20; g.add(o); };
  const yellow = m(0xefe4d0), green = m(0x1d9a4e);
  r.p.forEach((q, i) => {
    const hold = i === r.hold;
    add(new THREE.CylinderGeometry(hold ? 1.4 : 0.5, hold ? 1.4 : 0.5, hold ? 1.2 : 0.2, 20), hold ? green : yellow, q[0], g0 + (hold ? 0.6 : 0), q[1]);
    if (!i) return;
    const a = r.p[i - 1], dx = q[0] - a[0], dz = q[1] - a[1], l = Math.hypot(dx, dz), nx = -dz / l * 0.2, nz = dx / l * 0.2;
    add(geom([a[0] + nx, g0, a[1] + nz, a[0] - nx, g0, a[1] - nz, q[0] + nx, g0, q[1] + nz, q[0] - nx, g0, q[1] - nz], [0, 1, 2, 1, 3, 2]), yellow, 0, 0, 0);
  });
  k._scen.add(g);
  mod.text(); k._drawNow();
}

function clear(mod) { if (mod.drawing && mod.drawing.grp) { release(mod.drawing.grp); mod.drawing.grp = null; } }

export function finish(mod) {
  const r = mod.drawing; if (!r) return;
  document.removeEventListener("keydown", r.esc);
  if (mod.k._pressHook === r.hook) mod.k._pressHook = null;
  clear(mod); mod.drawing = null;
  mod.text(); mod.k._drawNow();
}
