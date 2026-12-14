// SL-33: rita bussens väg och hållplatsen direkt i 3D, för hus utan karta i modellen (eller när kartans väg är fel).
// Bara admin. Sparas för alla skärmar i sg_buss = { rutt: [[x, z], …] i körriktningen, hall: index }. Inget hämtas utifrån.
import { THREE, frigor, geom } from "../oversikt.js";
import { skriv } from "./halager.js";

const knapp = (act, text, av) => `<button type="button" data-act="${act}"${av ? " disabled" : ""}>${text}</button>`;

export function borja(mod) {
  const k = mod.k;
  mod.rit = { p: [], hall: null, text: "Tryck längs vägen i bussens körriktning, gärna en bit förbi huset åt båda håll." };
  mod.rit.esc = (e) => { if (e.key === "Escape") avsluta(mod); };
  document.addEventListener("keydown", mod.rit.esc);
  mod.rit.krok = k._tryckKrok = (e) => {
    const r = mod.rit, p = k._markPunkt(e, mark(k));
    if (!p) { r.text = "Tryck på marken."; mod.text(); return true; }
    const q = [Math.round(p.x * 100) / 100, Math.round(p.z * 100) / 100], f = r.p[r.p.length - 1];
    if (!f || Math.hypot(q[0] - f[0], q[1] - f[1]) >= 1) { r.p.push(q); r.text = "Fortsätt längs vägen. Vid hållplatsen: tryck Hållplats här."; }
    visa(mod);
    return true;
  };
  visa(mod);
}

const mark = (k) => (k._data.mark && k._data.mark.niva) || 0;

export const radHtml = (r, sparad) => `<span class="ovt" role="status"><b>Rita bussvägen:</b> <span>${r.text}</span></span><span class="ovk">`
  + knapp("rit-hall", "Hållplats här", !r.p.length) + knapp("rit-angra", "Ångra", !r.p.length)
  + knapp("rit-spara", "Spara", r.p.length < 2 || r.hall == null) + knapp("rit-avbryt", "Avbryt")
  + (sparad ? knapp("rit-bort", "Ta bort ritad väg") : "") + "</span>";

export async function klick(mod, act) {
  const r = mod.rit;
  if (act === "rit") return borja(mod);
  if (!r) return;
  if (act === "rit-avbryt") return avsluta(mod);
  if (act === "rit-hall") { r.hall = r.p.length - 1; r.text = "Hållplatsen är satt. Rita vidare eller tryck Spara."; }
  else if (act === "rit-angra") { r.p.pop(); if (r.hall >= r.p.length) r.hall = null; r.text = "Senaste punkten är borttagen."; }
  else if (act === "rit-spara" || act === "rit-bort") {
    const v = act === "rit-bort" ? null : { rutt: r.p, hall: r.hall };
    try { await skriv(mod.k._hass, "sg_buss", v); } catch (e) { r.text = "Kunde inte spara. Försök igen."; return mod.text(); }
    avsluta(mod);
    return mod.satt(v);
  }
  visa(mod);
}

// förhandsvisningen: band längs vägen, punkter och hållplatsen (syns genom huset)
function visa(mod) {
  const k = mod.k, r = mod.rit, g0 = mark(k) + 0.1;
  rensa(mod);
  const g = r.grp = new THREE.Group(); g.name = "bussrit";
  const m = (c) => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, depthTest: false, transparent: true, opacity: 0.85, toneMapped: false });
  const lagg = (geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.renderOrder = 20; g.add(o); };
  const gul = m(0xffb020), gron = m(0x1d9a4e);
  r.p.forEach((q, i) => {
    const hall = i === r.hall;
    lagg(new THREE.CylinderGeometry(hall ? 1.4 : 0.5, hall ? 1.4 : 0.5, hall ? 1.2 : 0.2, 20), hall ? gron : gul, q[0], g0 + (hall ? 0.6 : 0), q[1]);
    if (!i) return;
    const a = r.p[i - 1], dx = q[0] - a[0], dz = q[1] - a[1], l = Math.hypot(dx, dz), nx = -dz / l * 0.2, nz = dx / l * 0.2;
    lagg(geom([a[0] + nx, g0, a[1] + nz, a[0] - nx, g0, a[1] - nz, q[0] + nx, g0, q[1] + nz, q[0] - nx, g0, q[1] - nz], [0, 1, 2, 1, 3, 2]), gul, 0, 0, 0);
  });
  k._scen.add(g);
  mod.text(); k._ritaNu();
}

function rensa(mod) { if (mod.rit && mod.rit.grp) { frigor(mod.rit.grp); mod.rit.grp = null; } }

export function avsluta(mod) {
  const r = mod.rit; if (!r) return;
  document.removeEventListener("keydown", r.esc);
  if (mod.k._tryckKrok === r.krok) mod.k._tryckKrok = null;
  rensa(mod); mod.rit = null;
  mod.text(); mod.k._ritaNu();
}
