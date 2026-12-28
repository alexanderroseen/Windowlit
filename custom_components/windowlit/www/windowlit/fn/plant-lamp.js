// A lamp that is let go over a plant. A spotlight stands beside the plant, turned to its crown, and follows it when it is moved. A string or a strip is wound round it, as under Plant string lights.
// Fetched the first time a lamp is let go in the garden, or when a home has a lamp that was put beside a plant this way.
//   plantsOf(k)                      every plant that can be lit: { key, name, x, z, y, r, h, under, foot }, metres. under = how high the crown begins, foot = how near a lamp can stand to its middle
//   plantAt(plants, ray, p)          the plant under the pointer: the first one the ray meets before the ground at p, else the one that stands there. Null when there is none
//   standAt(P, towards, blocked)     where a lamp stands: { x, z, aimDir, tilt }. towards = the side it would like to be on, in degrees. Null when there is no room on any side
//   blockedFor(k, P, plants, half)   says whether a place is in a wall, behind one, in a thing or in another plant. half = half the length of a row of spots
import { THREE } from "../overview.js";
import { alternating } from "./edit.js";
import { groundRise, groundUnder } from "./ground-height.js";
import { say } from "./lang.js";
import { isLamp } from "./lamp-choices.js";
import { crownRadius, speciesOf } from "./tree-shapes.js";
import { placedKind, plantSize } from "./plant-heights.js";
import { SPOT_ITEM, STRING_ITEM, itemsOf, placeOf } from "./plant-place.js";
import { StringBatch, plantType, shapeFor, targets } from "./plant-strings.js";
import { wallSurfaces } from "./wall-surfaces.js";
import * as follow from "./lamp-follow.js";

const RAD = Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), r2 = (v) => Math.round(v * 100) / 100, turn = (v) => ((Math.round(v) % 360) + 360) % 360;
const CLEAR = 0.15, LENS = 0.15, WOOD = 9;   // metres: from a wall to the lamp; from the ground to its light; a crown that is wider than this is a wood drawn in one piece
const BARE = { tree: 0.25, pine: 0.5 };      // how much of the height is a bare trunk, as in plant-heights.js

/** How high and how wide the plant is, and how near its middle a lamp can stand. */
function sized(k, t) {
  let h, r, kind;
  if (t.tree) { const s = speciesOf(t.tree); h = t.tree.height || 6; r = t.tree.r || crownRadius(s, h); kind = s === "pine" ? "pine" : placedKind(s) === "dense" ? "dense" : "tree"; }
  else if (t.item) { const [b, d, up] = t.item.m; h = up / 100; r = (b + d) / 400; kind = placedKind(t.item.type) || "bush"; }
  else {
    const id = t.key.slice(6), a = (k._data.always || {})[id], reg = k._plantOn ? k._plantFil : k._alwaysReg, v = t.plant || (reg?.plants || []).find((q) => q.id === id) || { id, type: a?.type, category: a?.type === "shrub" ? "Shrub" : "Tree", nameLabel: a?.nameLabel };
    const s = plantSize(a?.height && !v.heightCm ? { ...v, heightCm: a.height * 100 } : v); h = s.h; r = s.w / 2; kind = s.kind;
  }
  const under = (BARE[kind] || 0) * h; return { key: t.key, name: t.name, x: t.x, z: t.z, y: t.y, h, r, under, foot: under ? Math.max(0.15, h * 0.03) : r, target: t };
}
export function plantsOf(k) { return [...targets(k).values()].map((t) => sized(k, t)).filter((p) => p.h > 0 && p.r > 0 && p.r < WOOD); }

/** Where a ray comes into a standing cylinder, counted along the ray, or null. */
function into({ x, z }, r, y1, y2, { origin: o, direction: d }) {
  const ox = o.x - x, oz = o.z - z, a = d.x * d.x + d.z * d.z, b = ox * d.x + oz * d.z, c = ox * ox + oz * oz - r * r; let from = 0, to = Infinity;
  if (a < 1e-9) { if (c > 0) return null; } else { const q = b * b - a * c; if (q < 0) return null; from = Math.max(0, (-b - Math.sqrt(q)) / a); to = (-b + Math.sqrt(q)) / a; }
  if (Math.abs(d.y) < 1e-9) { if (o.y < y1 || o.y > y2) return null; } else { const s = (y1 - o.y) / d.y, t = (y2 - o.y) / d.y; from = Math.max(from, Math.min(s, t)); to = Math.min(to, Math.max(s, t)); }
  return from <= to ? from : null;
}
export function plantAt(plants, ray, p) {
  let best = null, least = p && ray ? Math.hypot(p.x - ray.origin.x, p.z - ray.origin.z, (p.y ?? 0) - ray.origin.y) + 0.01 : Infinity;
  if (ray) for (const q of plants) {
    if (q.target?.model?.visible === false) continue;   // a tree that has stepped aside is not what the pointer is on
    for (const t of [into(q, q.r, q.y + q.under, q.y + q.h, ray), q.under ? into(q, q.foot, q.y, q.y + q.under, ray) : null]) if (t != null && t < least) { least = t; best = q; }
  }
  if (best || !p) return best;
  let near = Infinity; for (const q of plants) { const a = Math.hypot(p.x - q.x, p.z - q.z) - (q.under ? Math.max(0.5, q.foot) : q.r); if (a <= 0 && a < near) { near = a; best = q; } }
  return best;
}

const cross = (ax, az, bx, bz, cx, cz) => (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
const meets = (p, q, a, b) => cross(...p, ...q, ...a) * cross(...p, ...q, ...b) <= 0 && cross(...a, ...b, ...p) * cross(...a, ...b, ...q) <= 0;
const beside = (p, a, b) => { const x = b[0] - a[0], z = b[1] - a[1], t = clamp(((p[0] - a[0]) * x + (p[1] - a[1]) * z) / (x * x + z * z || 1), 0, 1); return Math.hypot(a[0] + x * t - p[0], a[1] + z * t - p[1]); };
export function blockedFor(k, P, plants, half = 0) {
  const d = k._data || {}, walls = wallSurfaces(d).filter((w) => w.y1 < P.y + 1 && w.y2 > P.y + 0.05), room = (x, z) => (k._roomAt ? (k._roomAt(x, z, P.y + 0.1) || {}).id ?? null : null), home = room(P.x, P.z);
  const things = Object.entries(itemsOf(k)).filter(([id, f]) => f && !f.hidden && Array.isArray(f.m) && "item:" + id !== P.key && !SPOT_ITEM.has(f.type) && !plantType(f.type) && (f.m[2] > 25 || /pond|pool|tub/i.test(f.type)) && Math.abs((f.y || 0) - P.y) < 1)
    .map(([, f]) => { const a = (f.aimDir || 0) * RAD, c = Math.cos(a), s = Math.sin(a); return (x, z) => { const X = x - f.x, Z = z - f.z; return Math.abs(X * c - Z * s) < f.m[0] / 200 + 0.1 && Math.abs(X * s + Z * c) < f.m[1] / 200 + 0.1; }; }).filter((inside) => !inside(P.x, P.z));   // a plant in a greenhouse is lit from inside it
  const others = plants.filter((q) => q.key !== P.key && Math.hypot(q.x - P.x, q.z - P.z) > 0.05);
  const one = (x, z) => room(x, z) !== home || walls.some((w) => meets([P.x, P.z], [x, z], w.a, w.b) || beside([x, z], w.a, w.b) < CLEAR) || things.some((inside) => inside(x, z)) || others.some((q) => Math.hypot(q.x - x, q.z - z) < (q.under ? q.foot : q.r * 0.7));
  return (x, z, v = 0) => { const c = Math.cos(v * RAD) * half, s = Math.sin(v * RAD) * half; return one(x, z) || (half > 0 && (one(x + c, z - s) || one(x - c, z + s))); };
}

/** The lamp looks at the middle of the crown: from near by a high tree, and from outside a bush that is green all the way down. */
export function standAt(P, towards = 0, blocked = () => false) {
  const far = P.under ? clamp(P.h * 0.28, 0.6, 2.2) : P.r + clamp(P.h * 0.35, 0.15, 1.5), least = P.foot + CLEAR, up = P.under + (P.h - P.under) * 0.55 - LENS;
  const steps = [...new Set([1, 0.75, 0.5, 0].map((f) => Math.max(least, far * f)))], sides = Array.from({ length: 24 }, (_, i) => (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 15);
  for (const front of [true, false]) for (const dist of steps) for (const s of sides) {
    if (Math.abs(s) <= 90 !== front) continue;
    const v = (towards + s) * RAD, x = P.x + Math.sin(v) * dist, z = P.z + Math.cos(v) * dist, aimDir = turn(towards + s + 180); if (blocked(x, z, aimDir)) continue;
    return { x: r2(x), z: r2(z), aimDir, tilt: Math.round(clamp(Math.atan2(up, dist) / RAD, 10, 80)) };
  }
  return null;
}
/** The side the lamp was let go on. Over the crown the pointer is not beside the plant: then it is the side one looks from, or the light would stand behind the tree. */
export function sideOf(k, P, p) {
  const c = k._cam?.position, x = p.x - P.x, z = p.z - P.z, a = Math.hypot(x, z);
  if (a > 0.1 && a <= P.r + 1 && (!c || !P.under || a <= 1.5 || Math.hypot(c.x - P.x, c.z - P.z) < (c.y - P.y) * 0.4)) return Math.atan2(x, z) / RAD;   // and from above every side is seen
  return c ? Math.atan2(c.x - P.x, c.z - P.z) / RAD : a > 0.1 ? Math.atan2(x, z) / RAD : 0;
}
export const angleTo = (P, x, z) => turn(Math.atan2(P.x - x, P.z - z) / RAD);

/** The place of a lamp that follows a plant: as far from it as when it was put there, or round the plant when a wall has come between. at = where the plant is now, when it has not been saved yet. */
export function kept(k, key, d, half = 0, at = null) {
  const plants = plantsOf(k), P0 = plants.find((q) => q.key === key), P = P0 && at ? { ...P0, ...at } : P0; if (!P) return null;
  const x = P.x + d[0], z = P.z + d[1], v = Math.atan2(d[0], d[1]) / RAD, no = blockedFor(k, P, plants, half); if (!no(x, z, turn(v + 180))) return { x: r2(x), z: r2(z), aimDir: turn(v + 180) };
  return standAt(P, v, no) || { x: r2(x), z: r2(z), aimDir: turn(v + 180) };
}

/* ---- a lamp that Home Assistant has, or that the house has outdoors: Design → Move → Lamps ---- */
const at = (L) => ({ x: L.c0.x + L.meshes[0].position.x, z: L.c0.z + L.meshes[0].position.z });
/** "spot", "string" or null. A lamp on a pole, on a wall or in a ceiling lights no plant from below, and a row of ground lights is not wound round anything. */
export function kindOf(k, id) {
  const L = k._lampM && k._lampM.get(id); if (!L || L.follow) return null;
  const fam = (L.newL || L).modelRef?.fam; if (fam) return fam === "outdoorSpot" ? (L.form ? null : "spot") : /^(lightString|list)$/.test(fam) ? "string" : null;
  if (!L.outdoor) return null;
  if (L.simple) return L.c0.y - groundUnder(k._data, L.c0.x, L.c0.z) < 0.8 ? "spot" : null;
  return /slinga|string|strip|list/i.test(L.outdoor.style || "") ? "string" : null;
}
const halfOf = (L) => { const m = L.modelRef?.fam === "outdoorSpot" && L.modelRef.measure; return m && m.seg !== 1 ? (m.len || 3) / 2 : 0; };
const strings = async (k) => { const real = await k._plantStrings?.load(); if (!real) throw new Error("Could not save. Try again."); return real; };
const told = (k, text) => { k._message(text); setTimeout(() => k._message(""), 4500); };

/** Everything a lamp has by its plant, to go back to: f = what it follows, saved = its own place, links = the strings of the plants it has to do with. */
async function put(k, id, s) {
  try {
    await follow.write(k, (M) => { if (s.f) M[id] = s.f; else delete M[id]; });
    if (s.links) await (await strings(k)).change(s.links);
    if (s.pos) { if (!(await k._redAssign("lamp", id, s.pos))) return false; }
    else { await k._lampWrite((pos) => { if (s.saved) pos[id] = JSON.parse(JSON.stringify(s.saved)); else delete pos[id]; }, k._lampKey(id)); if (!s.f?.w) follow.home(k, id); }
    follow.stand(k); const L = k._lampM.get(id); if (L?.fresh && !s.f?.a) L.meshes[0].rotation.y = ((k._lampModChoice || {})[id]?.aimDir || 0) * RAD;
    if (k._lampSelected === id && !k._panel.hidden) k._showLamp(id);
    return true;
  } catch (e) { console.warn("sg-hus-3d: the lamp by a plant", e); return false; }
}
async function done(k, id, text, was, now, message) {
  if (!(await put(k, id, now))) { await put(k, id, was); told(k, "Could not save. Try again."); return; }
  const small = text.charAt(0).toLowerCase() + text.slice(1), go = (s, t) => async () => { const ok = await put(k, id, s); k._redSaid(ok ? say(t, { a: small }) : "Could not save. Try again."); return ok; };
  k._undoNote("lamp", id, alternating(text, go(was, "Undone: {a}."), go(now, "Redone: {a}.")));
  told(k, message);
}
const short = (key) => key.replace(/^plant:/, "");   // as it has always been saved
async function besideIt(k, id, P, plants, p, before) {
  const L = k._lampM.get(id), s = standAt(P, sideOf(k, P, p), blockedFor(k, P, plants, halfOf(L))); if (!s) { told(k, say("There is no room for the light beside {a}.", { a: P.name })); return false; }
  const was = { f: (k._followPlant || {})[id] || null, pos: before }; k._lampAssign(id, s.x, s.z); (k._redTouched ||= new Set()).add(`lamp|${id}`);
  const now = { f: { v: short(P.key), d: [r2(s.x - P.x), r2(s.z - P.z)], a: 1 }, pos: { ...k._undoPos("lamp", id), std: false } };
  await done(k, id, say("Put {a} beside {b}", { a: k._name(id), b: P.name }), was, now, say("It stands beside {a}, turned to it, and follows when the plant is moved.", { a: P.name })); return true;
}
/** A lamp was let go. True when that was taken care of here, false when it is to stay where it is and be saved as always. */
export async function drop(k, id, before, e) {
  const kind = k.isAdmin() && k._snapNow(e) ? kindOf(k, id) : null, f = (k._followPlant || {})[id] || null; if (!kind && !f?.w) return false;
  const plants = plantsOf(k), p = at(k._lampM.get(id)); k._beam(e);
  const P = kind ? plantAt(plants, k._ray.ray, { ...p, y: groundUnder(k._data, p.x, p.z) }) : null;
  if (kind === "spot") return !!P && !(f && "a" in f && f.v === short(P.key)) && besideIt(k, id, P, plants, p, before);   // it is only moved a little round the plant it has
  if (!P && !f?.w) return false;
  if (P && f?.w === P.key) { follow.stand(k); return true; }
  if (P && !isLamp(id)) return false;
  const saved = (k._lampPos || {})[id] || null, had = (await strings(k)).links, was = { f, saved, links: { ...(P ? { [P.key]: had[P.key] ?? null } : {}), ...(f?.w ? { [f.w]: id } : {}) } }, away = f?.w ? { [f.w]: null } : {};
  if (P) { await done(k, id, say("Wound {a} round {b}", { a: k._name(id), b: P.name }), was, { f: { w: P.key }, saved, links: { ...away, [P.key]: id } }, say("It goes round {a}. Drag it away to take it off.", { a: P.name })); return true; }
  const L = k._lampM.get(id), q = at(L), o = L.meshes[0].position, value = L.form ? k._slingValue(L) : L.outdoor ? [r2(q.x), r2(q.z)] : [r2(L.c0.x + o.x), r2(L.c0.z + o.z)];
  await done(k, id, say("Took {a} off the plant", { a: k._name(id) }), was, { f: null, saved: value, links: away }, "Saved."); return true;
}
/** The same without dragging: the buttons in the panel of the lamp. */
export async function stepBeside(k, id) {
  const f = (k._followPlant || {})[id], plants = plantsOf(k), P = f && plants.find((q) => short(q.key) === f.v); if (P) return besideIt(k, id, P, plants, at(k._lampM.get(id)), k._undoPos("lamp", id));
}
export async function unwind(k, id) {
  const f = (k._followPlant || {})[id], saved = (k._lampPos || {})[id] || null; if (!f?.w) return;
  await done(k, id, say("Took {a} off the plant", { a: k._name(id) }), { f, saved, links: { [f.w]: id } }, { f: null, saved, links: { [f.w]: null } }, "It is back where it was.");
}

/* ---- a lamp out of the catalogue: m = the module of the objects, u = the one in the hand ---- */
export const itemKind = (u) => (!u || !u.type ? null : SPOT_ITEM.has(u.type) ? "spot" : STRING_ITEM.has(u.type) && !u.corner ? "string" : null);
const halfItem = (u) => (u.type === "lm_outdoorSpot" && u.seg !== 1 ? u.m[0] / 200 : 0);
function preview(m, P) {
  m.woundRatio = () => {
    const cache = {}, round = shapeFor(m.k, targets(m.k).get(P.key) || P.target, cache), g = new THREE.Group(); for (const o of Object.values(cache)) o.dispose?.(); if (!round) return g;
    const batch = new StringBatch({ add() {} }, [{ ...round, entity: "preview" }]); batch.update({ preview: { state: "on", attributes: {} } }, () => ({ c: [255, 183, 99], br: 0.8 })); return batch.group;
  };
}
/** Puts the lamp in the hand by a plant. p = where it is now. Nothing is saved before Save is pressed. */
export function giveItem(m, P, plants, p) {
  const u = m.draft, k = m.k;
  if (itemKind(u) === "string") {
    u.wound = P.key; u.x = P.x; u.z = P.z; preview(m, P); m.land(true); m.showRatio(); m.draw();
    m.notify(u.ent ? say("It goes round {a}. Press Save.", { a: P.name }) : say("It goes round {a}. Choose its lamp under Connect to Home Assistant, then press Save.", { a: P.name })); return true;
  }
  const s = standAt(P, sideOf(k, P, p), blockedFor(k, P, plants, halfItem(u))); if (!s) { m.notify(say("There is no room for the light beside {a}.", { a: P.name })); return false; }
  Object.assign(u, { x: s.x, z: s.z, aimDir: s.aimDir, by: { v: P.key, d: [r2(s.x - P.x), r2(s.z - P.z)], t: s.tilt } }); m.land(true); m.showRatio(); m.draw();
  m.notify(say("It stands beside {a}, turned to it, and follows when the plant is moved.", { a: P.name })); return true;
}
export function dropItem(m, e) {
  const u = m.draft, k = m.k, kind = itemKind(u); if (!kind) return false;
  const plants = plantsOf(k).filter((q) => q.key !== "item:" + u.id), P = plantAt(plants, e && m.furnish.theRay(e).ray, { x: u.x, z: u.z, y: groundUnder(k._data, u.x, u.z) });
  if (P && !(u.by && u.by.v === P.key)) return giveItem(m, P, plants, u);
  const own = u.by && plants.find((q) => q.key === u.by.v); if (!own) return false;
  u.aimDir = angleTo(own, u.x, u.z); u.by.t = Math.round(clamp(Math.atan2(own.under + (own.h - own.under) * 0.55 - LENS, Math.max(0.1, Math.hypot(u.x - own.x, u.z - own.z))) / RAD, 10, 80)); m.showRatio(); m.draw(); return false;   // moved by hand: it still looks at its plant
}
/** The plants for the list, nearest first: [[key, text], …]. */
export function choicesFor(m) {
  const u = m.draft, now = u.wound || (u.by || {}).v; return plantsOf(m.k).filter((q) => q.key !== "item:" + u.id).map((q) => ({ q, a: Math.hypot(q.x - u.x, q.z - u.z) })).sort((a, b) => a.a - b.a).filter((o, i) => i < 30 || o.q.key === now)
    .map(({ q, a }) => [q.key, `${q.name} · ${a.toFixed(1).replace(".", globalThis.sgD || ",")} m`]);
}
export function chooseItem(m, key) {
  const u = m.draft; if (!u) return;
  if (!key) { delete u.by; u.wound = null; m.showRatio(); m.draw(); m.notify(m.placeText()); return; }
  const plants = plantsOf(m.k), P = plants.find((q) => q.key === key); if (P) giveItem(m, P, plants, u);
}
/** Save, for a string that goes round a plant: it is kept with the other strings of the plants, not among the objects. */
export async function saveWound(m) {
  const u = m.draft, k = m.k, P = plantsOf(k).find((q) => q.key === u.wound); if (!P) { u.wound = null; m.showRatio(); m.draw(); return; }
  if (!u.ent || !isLamp(u.ent)) return m.notify(say("Choose the lamp first, under Connect to Home Assistant. Then it goes round {a}.", { a: P.name }));
  const old = m.layer()[u.id] ? JSON.parse(JSON.stringify(m.layer()[u.id])) : null, ent = u.ent; let had;
  m.saveStart(); m.notify("Saving …");
  const item = async (f) => { if (old) await m.write((v) => { if (f) v[u.id] = f; else delete v[u.id]; }); };
  try { had = await (await strings(k)).change({ [P.key]: ent }); await item(null); } catch (e) { if (had) await (await strings(k)).change(had).catch(() => {}); return m.saverError(e); }
  m.saving = false; m.draft = null; m.concealedOwnOne = null; m.clearRatio();
  const text = say("Wound {a} round {b}", { a: k._name(ent), b: P.name }), go = (links, f) => async () => {
    const n = k._fmActive; if (!n || n.stop_ || n.busy()) return false;
    try { await (await strings(k)).change(links); if (old) await n.write((v) => { if (f) v[u.id] = f; else delete v[u.id]; }); } catch (e) { return false; }
    if (old) await n.rebuild("", n.turnedOn); return true;
  };
  k._undoNote("fm", u.id, alternating(text, go(had, old), go({ [P.key]: ent }, null)));
  if (old) return m.rebuild(say("{a} goes round {b}.", { a: k._name(ent), b: P.name }), true);
  m.draw(true); m.notify(say("{a} goes round {b}.", { a: k._name(ent), b: P.name }));
}
