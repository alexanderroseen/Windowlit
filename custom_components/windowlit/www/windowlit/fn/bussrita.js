// SL-33: rita bussens väg och hållplatsen direkt i 3D, för hus utan karta i modellen (eller när kartans väg är fel).
// Bara admin. Sparas för alla skärmar i sg_buss = { rutt: [[x, z], …] i körriktningen, hall: index }. Inget hämtas utifrån.
import { THREE, release, geom } from "../oversikt.js";
import { write } from "./halager.js";

const button = (act, text, of) => `<button type="button" data-act="${act}"${of ? " disabled" : ""}>${text}</button>`;

export function begin(mod) {
  const k = mod.k;
  mod.drawing = { p: [], hold: null, text: "Tryck längs vägen i bussens körriktning, gärna en bit förbi huset åt båda håll." };
  mod.drawing.esc = (e) => { if (e.key === "Escape") finish(mod); };
  document.addEventListener("keydown", mod.drawing.esc);
  mod.drawing.hook = k._pressHook = (e) => {
    const r = mod.drawing, p = k._groundPoint(e, mark(k));
    if (!p) { r.text = "Tryck på marken."; mod.text(); return true; }
    const q = [Math.round(p.x * 100) / 100, Math.round(p.z * 100) / 100], f = r.p[r.p.length - 1];
    if (!f || Math.hypot(q[0] - f[0], q[1] - f[1]) >= 1) { r.p.push(q); r.text = "Fortsätt längs vägen. Vid hållplatsen: tryck Hållplats här."; }
    show(mod);
    return true;
  };
  show(mod);
}

const mark = (k) => (k._data.mark && k._data.mark.level) || 0;

export const rowHtml = (r, saved) => `<span class="ovt" role="status"><b>Rita bussvägen:</b> <span>${r.text}</span></span><span class="ovk">`
  + button("rit-hall", "Hållplats här", !r.p.length) + button("rit-angra", "Ångra", !r.p.length)
  + button("rit-spara", "Spara", r.p.length < 2 || r.hold == null) + button("rit-avbryt", "Avbryt")
  + (saved ? button("rit-bort", "Ta bort ritad väg") : "") + "</span>";

export async function click(mod, act) {
  const r = mod.drawing;
  if (act === "rit") return begin(mod);
  if (!r) return;
  if (act === "rit-avbryt") return finish(mod);
  if (act === "rit-hall") { r.hold = r.p.length - 1; r.text = "Hållplatsen är satt. Rita vidare eller tryck Spara."; }
  else if (act === "rit-angra") { r.p.pop(); if (r.hold >= r.p.length) r.hold = null; r.text = "Senaste punkten är borttagen."; }
  else if (act === "rit-spara" || act === "rit-bort") {
    const v = act === "rit-bort" ? null : { route: r.p, hold: r.hold };
    try { await write(mod.k._hass, "sg_buss", v); } catch (e) { r.text = "Kunde inte spara. Försök igen."; return mod.text(); }
    finish(mod);
    return mod.assign(v);
  }
  show(mod);
}

// förhandsvisningen: band längs vägen, punkter och hållplatsen (syns genom huset)
function show(mod) {
  const k = mod.k, r = mod.drawing, g0 = mark(k) + 0.1;
  clear(mod);
  const g = r.grp = new THREE.Group(); g.name = "bussrit";
  const m = (c) => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, depthTest: false, transparent: true, opacity: 0.85, toneMapped: false });
  const add = (geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.renderOrder = 20; g.add(o); };
  const yellow = m(0xffb020), green = m(0x1d9a4e);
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
