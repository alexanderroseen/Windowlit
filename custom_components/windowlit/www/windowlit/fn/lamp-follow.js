

import { say } from "./lang.js";

const KEY = "sg_lampfolj", r2 = (x) => Math.round(x * 100) / 100;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const nameLabel = (v) => [v.type, v.nameLabel].filter(Boolean).join(" ") || v.id;
const plants = (k) => (k._alwaysReg && k._alwaysReg.plants) || [];
const plantItem = (k, id) => plants(k).find((v) => v.id === id);
function place(k, id) {
  const v = plantItem(k, id), g = v && v.guess;
  const p = v ? k._alwaysMode(id, g && g[0], g && g[1]) : null;
  return p && Number.isFinite(p[0]) && Number.isFinite(p[1]) ? p : null;
}
const lampPlace = (L) => [L.c0.x + L.meshes[0].position.x, L.c0.z + L.meshes[0].position.z];
async function ready(k) { if (!plants(k).length) await k._alwaysStart(); }

export function loosen(L) {
  const u = L && L.follow && L.outdoor;
  if (!u) return false;
  u.follow = null; L.follow = false; L.meshes = [u.pts];
  return true;
}

export async function read(k) {
  try { k._followPlant = (await k._readOut(KEY)) || {}; } catch { k._followPlant = k._followPlant || {}; }
  for (const [ent, f] of Object.entries(k._followPlant)) {
    const q = f && f.loose && loosen(k._lampM && k._lampM.get(ent)) && k._lampPos && k._lampPos[ent];
    if (Array.isArray(q)) k._lampAssign(ent, q[0], q[1]);
  }
  if (Object.keys(k._followPlant).length) { await ready(k); stand(k); }
}

export function stand(k, id) {
  const out = [];
  for (const [ent, f] of Object.entries(k._followPlant || {})) {
    if (!f || (id && f.v !== id)) continue;
    const L = k._lampM && k._lampM.get(ent), p = L && !L.follow && place(k, f.v);
    if (!p) continue;
    const now = lampPlace(L), x = p[0] + f.d[0], z = p[1] + f.d[1];
    if (Math.hypot(now[0] - x, now[1] - z) < 0.02) continue;
    k._lampAssign(ent, x, z); out.push(ent);
  }
  if (out.length) k._drawNow();
  return out;
}
/** The lamp was put here on another screen: from now on it follows its plant from this place. */
export function placed(k, ent) {
  const f = (k._followPlant || {})[ent], L = k._lampM.get(ent), p = f && f.v && L && !L.follow && place(k, f.v); if (!p) return;
  const q = lampPlace(L); k._followPlant[ent] = { ...f, d: [r2(q[0] - p[0]), r2(q[1] - p[1])] };
}
async function write(k, others) {
  const M = { ...((await k._readOut(KEY)) || {}) };
  others(M); await k._writeTo(KEY, M); k._followPlant = M;
}

export async function saved(k, ent) {
  const f = (k._followPlant || {})[ent], L = k._lampM.get(ent), p = f && place(k, f.v);
  if (!p || !L) return;
  const q = lampPlace(L), d = [r2(q[0] - p[0]), r2(q[1] - p[1])];
  if (d[0] !== f.d[0] || d[1] !== f.d[1]) await write(k, (M) => { M[ent] = { v: f.v, d }; });
}

export async function panel(k, ent, choose) {
  if (!k._followPlant) await read(k);
  const L = k._lampM.get(ent), f = k._followPlant[ent];
  if (f || choose) await ready(k);
  const el = k._panel.querySelector(".lfolj");
  if (!el || k._lampSelected !== ent || !L) return;
  const kn = (b, t) => `<button type="button" class="alla" data-act="lfolj" data-b="${esc(b)}" data-key="lf${esc(b)}">${t}</button>`;
  if (L.follow) el.innerHTML = kn("loose", "Detach") + kn("remove", "Remove");
  else if (f && f.v) { const v = plantItem(k, f.v); el.innerHTML = `<p class="sam">${esc(say("Follows the plant: {a}", { a: v ? nameLabel(v) : f.v }))}</p>${kn("of", "Stop following the plant")}`; }
  else if (!choose) el.innerHTML = kn("choose", "Follow a plant");
  else {
    const q = lampPlace(L), near = plants(k).map((v) => ({ v, p: place(k, v.id) })).filter((o) => o.p)
      .map((o) => ({ ...o, a: Math.hypot(o.p[0] - q[0], o.p[1] - q[1]) })).sort((a, b) => a.a - b.a).slice(0, 6);
    el.innerHTML = near.length ? `<p class="sam">Which plant should the lamp follow? Nearest first.</p>${near.map((o) => kn("v:" + o.v.id, `${esc(nameLabel(o.v))} · ${o.a.toFixed(1).replace(".", globalThis.sgD || ",")} m`)).join("")}${kn("undo", "Cancel")}`
      : `<p class="sam">No plants have a place on the map.</p>`;
    const b = el.querySelector("button"); if (b) b.focus();
  }
}
const fail = (k) => { k._message("Could not save. Try again."); setTimeout(() => k._message(""), 2500); };
export async function click(k, button) {
  const ent = k._lampSelected, b = button.dataset.b;
  if (!ent || !k.isAdmin()) return;
  if (b === "remove" || b === "loose") {
    const L = k._lampM.get(ent);
    if (!L?.follow || k._isLast("lamp",ent) || k._multiIds()) return;
    if (b === "remove" && !await k._hiddenAssign("lamp",ent,true,L.nameLabel)) return;
    try { await write(k, (M) => { M[ent] = { loose: true }; }); } catch { return fail(k); }
    if (loosen(L)) await k._lampSave(ent);
    if (b === "remove") return;
    k._showLamp(ent); return;
  }
  try {
    if (b.startsWith("v:")) {
      await ready(k);
      const id = b.slice(2), L = k._lampM.get(ent), p = place(k, id), q = lampPlace(L);
      if (!p) return;
      await write(k, (M) => { M[ent] = { v: id, d: [r2(q[0] - p[0]), r2(q[1] - p[1])] }; });
    } else if (b === "of") await write(k, (M) => { delete M[ent]; });
  } catch { return fail(k); }
  await panel(k, ent, b === "choose");
  if (b !== "choose") { const n = k._panel.querySelector(".lfolj button"); if (n) n.focus(); }
}
