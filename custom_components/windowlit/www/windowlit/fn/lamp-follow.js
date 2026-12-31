

import { say } from "./lang.js";
import { groundRise } from "./ground-height.js";
import { itemsOf, placeOf } from "./plant-place.js";
import { readPos } from "./placement.js";
import { only, validFollow } from "./saved-parts.js";

const KEY = "sg_lampfolj", r2 = (x) => Math.round(x * 100) / 100;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const nameLabel = (v) => [v.type, v.nameLabel].filter(Boolean).join(" ") || v.id;
const plants = (k) => (k._alwaysReg && k._alwaysReg.plants) || [];
const plantItem = (k, id) => plants(k).find((v) => v.id === id);
const place = placeOf;
// Saved: { v: plant, d: [x, z] from it }. a = put beside its plant by hand, so it is that plant's spotlight: 1 looks at it by itself, 0 has been turned by hand. { w: plant } = a string that is wound round it.
const plantLamp = (k) => (k._plP ||= import("./plant-lamp.js").then((m) => (k._plM = m)).catch((e) => { k._plP = null; throw e; }));
const itemsBy = (k) => Object.entries(itemsOf(k)).filter(([, f]) => f && f.by && !f.hidden);
const lampPlace = (L) => [L.c0.x + L.meshes[0].position.x, L.c0.z + L.meshes[0].position.z];
async function ready(k) { if (!plants(k).length) await k._alwaysStart(); }

export function loosen(L) {
  const u = L && L.follow && L.outdoor;
  if (!u) return false;
  u.follow = null; L.follow = false; L.meshes = [u.pts];
  return true;
}

export async function read(k) {
  try { k._followPlant = only(await k._readOut(KEY), validFollow); } catch { k._followPlant = k._followPlant || {}; }
  for (const [ent, f] of Object.entries(k._followPlant)) {
    const q = f && f.loose && loosen(k._lampM && k._lampM.get(ent)) && k._lampPos && k._lampPos[ent];
    if (Array.isArray(q)) k._lampAssign(ent, q[0], q[1]);
  }
  const by = itemsBy(k), near = Object.values(k._followPlant).some((f) => f && ("a" in f || f.w));
  if (near || by.length) await plantLamp(k).catch(() => {});   // without it they still follow, but do not step aside for a wall
  if (Object.keys(k._followPlant).length || by.length) { if (by.some(([, f]) => f.by.v.startsWith("plant:")) || Object.values(k._followPlant).some((f) => f && !/^(tree|bed|item):/.test(f.v || f.w))) await ready(k); stand(k); }
}

/** The place of a lamp by its plant at p, kept until the plant moves again. d and half: plant-lamp.js. */
function keep(k, id, key, p, d, half) {
  const C = (k._standAt ||= new Map()), was = C.get(id), sign = [key, p[0], p[1], d[0], d[1], !!k._plM].join(); if (was && was.sign === sign && was.data === k._data) return was.at;
  const at = (k._plM && k._plM.kept(k, key, d, half, { x: p[0], z: p[1] })) || { x: p[0] + d[0], z: p[1] + d[1], aimDir: null }; C.set(id, { sign, data: k._data, at }); return at;
}
const longKey = (v) => (/^(plant|tree|bed|item):/.test(v) ? v : "plant:" + v);
const halfItem = (f) => (f.type === "lm_outdoorSpot" && f.seg !== 1 ? f.m[0] / 200 : 0);
/** Where a lamp from the catalogue that follows a plant stands now: { x, z, aimDir }, or null when it follows none, or its plant is gone. */
export function itemPlace(k, id, f) {
  const p = f && f.by && place(k, f.by.v); if (!p) return null;
  const at = keep(k, id, f.by.v, p, f.by.d, halfItem(f)), straight = Math.hypot(at.x - p[0] - f.by.d[0], at.z - p[1] - f.by.d[1]) < 0.03; return { x: at.x, z: at.z, aimDir: straight || at.aimDir == null ? f.aimDir || 0 : at.aimDir };
}
/** The lamps from the catalogue go with their plants at once. They are drawn where they stood when the house was built, so they are moved from there. */
function standItems(k, id) {
  if (!k._meshPerName) return; if (!k._byBase || k._byBase.of !== k._meshPerName) k._byBase = { of: k._meshPerName, at: {} };
  for (const [n, f] of itemsBy(k)) {
    if (id && longKey(id) !== f.by.v) continue; const q = itemPlace(k, n, f), l = k._meshPerName[n]; if (!q || !l || !l.length) continue;
    const b = (k._byBase.at[n] ||= [f.x, f.z]), x = q.x - b[0], z = q.z - b[1], o = l[0].position, dx = x - o.x, dz = z - o.z; if (Math.hypot(dx, dz) < 0.01) continue;
    const y = groundRise(k._data, q.x, q.z) - groundRise(k._data, b[0], b[1]); for (const m of l) { m.position.set(x, y, z); m.updateMatrix?.(); }
    const L = ((k._lampFm || []).find(([, L]) => L.nameLabel === n) || [])[1]; if (L && L.row) for (const t of [L.row.pts, L.row.pole]) if (t) { t.position.x += dx; t.position.z += dz; }
    if (f.ent && k._glowMoved) k._glowMoved(f.ent);
  }
}
/** The plant has been put down and saved: its lamps from the catalogue are saved where they stand now. */
export async function itemsSaved(k, id) {
  const next = {}; for (const [n, f] of itemsBy(k)) { if (longKey(id) !== f.by.v || !(k._fmStorage || {})[n]) continue; const q = itemPlace(k, n, f); if (q && Math.hypot(q.x - f.x, q.z - f.z) > 0.01) next[n] = moved(k, f, q); }
  if (!Object.keys(next).length) return true;
  const before = k._fmStorage; if (k._byBase) for (const n of Object.keys(next)) k._byBase.at[n] ||= [before[n].x, before[n].z];
  k._fmStorage = { ...before, ...next };   // first, so that the answer from Home Assistant is no news and the house is not built again
  try { k._fmStorage = await k._others("sg_foremal", (v) => { for (const [n, f] of Object.entries(next)) if (v[n]) v[n] = f; }); return true; } catch { k._fmStorage = before; fail(k); return false; }
}
const r3 = (v) => Math.round(v * 1000) / 1000;
const moved = (k, f, q) => ({ ...JSON.parse(JSON.stringify(f)), x: r2(q.x), z: r2(q.z), y: r3((f.y || 0) + groundRise(k._data, q.x, q.z) - groundRise(k._data, f.x, f.z)), aimDir: q.aimDir });
/** Plants from the catalogue are being moved: their lamps are saved together with them, and undone with them. list = [{ id, now }], M = furnish-module.js, takeAlong. */
export function itemsGo(k, M, layer, list, mine) {
  for (const { id, now } of list) if (now && !now.hidden) for (const [n, f] of Object.entries(layer)) {
    if (!f.by || f.by.v !== "item:" + id || f.hidden || n === mine || n in M.poster) continue;
    const at = keep(k, n, f.by.v, [now.x, now.z], f.by.d, halfItem(f)), next = moved(k, f, { ...at, aimDir: at.aimDir ?? f.aimDir }); next.y = r3(f.y + (now.y || 0) - (layer[id]?.y ?? now.y ?? 0));
    if (next.x === f.x && next.z === f.z && next.y === f.y) continue; M.before[n] = JSON.parse(JSON.stringify(f)); M.poster[n] = next;
  }
}

/** Is this string wound round a plant right now? The list under Plant string lights has the last word. */
export function woundOn(k, ent) { const f = (k._followPlant || {})[ent], real = k._plantStrings && k._plantStrings.real; return !!(f && f.w && (!real || !real.ready || real.links[f.w] === ent) && place(k, f.w)); }
/** Back to its own place, as it is when the lamps are read. */
export function home(k, ent) {
  let L = k._lampM.get(ent); if (!L || k._slingRead(ent)) return; if (L.form) { k._slingAssign(ent, null); L = k._lampM.get(ent); }
  const q = readPos((k._lampPos || {})[ent]); k._lampAssign(ent, ...(q ? [q.x, q.z] : L.start || [L.c0.x, L.c0.z]));
}
function standWound(k) {
  const now = new Set(Object.keys(k._followPlant || {}).filter((ent) => k._lampM && k._lampM.get(ent) && woundOn(k, ent))), was = k._woundE || new Set(); k._woundE = now; let again = false;
  for (const ent of now) { const p = place(k, k._followPlant[ent].w), q = lampPlace(k._lampM.get(ent)); if (Math.hypot(q[0] - p[0], q[1] - p[1]) >= 0.02) { k._lampAssign(ent, p[0], p[1]); again = true; } }
  for (const ent of was) if (!now.has(ent) && k._lampM && k._lampM.get(ent)) { home(k, ent); const L = k._lampM.get(ent); for (const o of k._lampCustom(L)) o.visible = true; if (L.outline && L.mark) L.outline.visible = L.mark.visible; again = true; }
  if (again && k._apply) k._apply(); return again;
}
/** Before every picture: the string is seen round its plant and not as a line beside it. Its mark is left, so that it can be dragged away again. */
export function hideWound(k) { for (const ent of k._woundE || []) { const L = k._lampM && k._lampM.get(ent); if (L) for (const o of k._lampParts(L)) if (o !== L.mark) o.visible = false; } }

/** The way a lamp that was put beside a plant looks, as aimDir in the catalogue: 0 towards larger z, 90 towards larger x. Null for every other lamp, and for one that has been turned by hand. */
export function aimOf(k, ent) {
  const f = (k._followPlant || {})[ent], L = f && f.a && k._lampM && k._lampM.get(ent), p = L && !L.follow && place(k, f.v); if (!p) return null;
  const q = lampPlace(L); return ((Math.round((Math.atan2(p[0] - q[0], p[1] - q[1]) * 180) / Math.PI) % 360) + 360) % 360;
}
/** Somebody turns it by hand: from now on it keeps the direction it is given. */
export function unaim(k, ent) { const f = (k._followPlant || {})[ent]; if (!f || !f.a) return; f.a = 0; write(k, (M) => { if (M[ent]) M[ent].a = 0; }).catch(() => fail(k)); }

export function stand(k, id) {
  const out = []; standItems(k, id); if (standWound(k)) k._drawNow();
  for (const [ent, f] of Object.entries(k._followPlant || {})) {
    if (!f || (id && f.v !== id)) continue;
    const L = k._lampM && k._lampM.get(ent), p = L && !L.follow && place(k, f.v);
    if (!p) continue;
    const now = lampPlace(L), { x, z } = "a" in f ? keep(k, ent, longKey(f.v), p, f.d, 0) : { x: p[0] + f.d[0], z: p[1] + f.d[1] }, v = f.a && L.fresh ? aimOf(k, ent) : null;
    if (v != null && L.meshes[0].rotation) L.meshes[0].rotation.y = (v * Math.PI) / 180;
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
export async function write(k, others) {
  k._followPlant = only(await k._others(KEY, (M) => { others(M); }), validFollow);
}

export async function saved(k, ent) {
  const f = (k._followPlant || {})[ent], L = k._lampM.get(ent), p = f && place(k, f.v);
  if (!p || !L) return;
  const q = lampPlace(L), d = [r2(q[0] - p[0]), r2(q[1] - p[1])];
  if (d[0] !== f.d[0] || d[1] !== f.d[1]) { k._standAt?.delete(ent); await write(k, (M) => { M[ent] = { ...f, d }; }); }
}
/** A lamp was let go in the garden: over a plant it is put beside it, or wound round it. True when that was done. */
export async function drop(k, ent, before, e) { const m = await plantLamp(k); await ready(k); return m.drop(k, ent, before, e); }

export async function panel(k, ent, choose) {
  if (!k._followPlant) await read(k);
  const L = k._lampM.get(ent), f = k._followPlant[ent];
  if (f || choose) await ready(k);
  const el = k._panel.querySelector(".lfolj");
  const stale = () => !el.isConnected || k._lampSelected !== ent; if (!el || k._lampSelected !== ent || !L) return;
  const kn = (b, t) => `<button type="button" class="alla" data-act="lfolj" data-b="${esc(b)}" data-key="lf${esc(b)}">${t}</button>`;
  if (L.follow) el.innerHTML = kn("loose", "Detach") + kn("remove", "Remove");
  else if (f && f.w) { const v = await nameOf(k, f.w); if (stale()) return; el.innerHTML = `<p class="sam">${esc(say("Wound round {a}. Drag it away, or:", { a: v }))}</p>${kn("unwind", "Take it off the plant")}`; }
  else if (f && f.v) { const v = plantItem(k, f.v), n = v ? nameLabel(v) : await nameOf(k, f.v); if (stale()) return; el.innerHTML = `<p class="sam">${esc(say("Follows the plant: {a}", { a: n }))}</p>${k._plM && k._plM.kindOf(k, ent) === "spot" ? kn("beside", "Put it beside the plant, turned to it") : ""}${kn("of", "Stop following the plant")}`; }
  else if (!choose) el.innerHTML = kn("choose", "Follow a plant");
  else {
    const m = await plantLamp(k).catch(() => null), q = lampPlace(L); if (stale()) return;
    const near = (m ? m.plantsOf(k).map((o) => ({ v: { id: o.key.replace(/^plant:/, ""), nameLabel: o.name }, p: [o.x, o.z] })) : plants(k).map((v) => ({ v, p: place(k, v.id) }))).filter((o) => o.p)
      .map((o) => ({ ...o, a: Math.hypot(o.p[0] - q[0], o.p[1] - q[1]) })).sort((a, b) => a.a - b.a).slice(0, 6);
    el.innerHTML = near.length ? `<p class="sam">Which plant should the lamp follow? Nearest first.</p>${near.map((o) => kn("v:" + o.v.id, `${esc(nameLabel(o.v))} · ${o.a.toFixed(1).replace(".", globalThis.sgD || ",")} m`)).join("")}${kn("undo", "Cancel")}`
      : `<p class="sam">No plants have a place on the map.</p>`;
    const b = el.querySelector("button"); if (b) b.focus();
  }
}
const nameOf = async (k, key) => { const m = await plantLamp(k).catch(() => null), l = longKey(key); return (m && m.plantsOf(k).find((q) => q.key === l) || {}).name || key; };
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
  if (b === "beside" || b === "unwind") { const m = await plantLamp(k); await ready(k); return b === "beside" ? m.stepBeside(k, ent) : m.unwind(k, ent); }
  try {
    if (b.startsWith("v:")) {
      await ready(k);
      const id = b.slice(2), L = k._lampM.get(ent), p = place(k, id), q = lampPlace(L);
      if (!p) return; await plantLamp(k).catch(() => {});
      await write(k, (M) => { M[ent] = { v: id, d: [r2(q[0] - p[0]), r2(q[1] - p[1])] }; });
    } else if (b === "of") await write(k, (M) => { delete M[ent]; });
  } catch { return fail(k); }
  await panel(k, ent, b === "choose");
  if (b !== "choose") { const n = k._panel.querySelector(".lfolj button"); if (n) n.focus(); }
}
