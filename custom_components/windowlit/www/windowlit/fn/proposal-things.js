/* The furniture and the lamps of a proposal in the drawing tool: seen from above, moved with a finger or with numbers, added, removed and shown in 3D. Only while a proposal is open: in the house they are changed in 3D, as before.
   rt = the drawing tool. What is changed goes into rt.plan.proposal (house-proposals.js), so Undo, the draft and Save have it like a wall. Nothing here can turn on a lamp: the tool has a card that refuses it. */
import { ceilingOf, bodyIn } from "./storey-heights.js";
import { inside } from "./planbuild.js";
import { axes } from "./wall-surfaces.js";
import { makeFinder } from "./catalogue-search.js";
import { loadWords, withWords } from "./catalogue-words.js";
import { roomFloor } from "./lamps-in-file.js";
import { readPos, writePos } from "./placement.js";
import { shiftOf } from "./house-place.js";
import { straightPlan } from "./round-wall.js";
import { say } from "./lang.js";
import { esc, number } from "../overview.js";

const { abs, hypot, max, min, round } = Math, r2 = (v) => round(v * 100) / 100, r3 = (v) => round(v * 1e3) / 1e3, FLOOR = 0.04, NEAR = 0.25, HITS = 8;   // FLOOR: things stand on top of a floor of 4 cm. NEAR: metres from a wall where a thing goes to it
const lampId = (id) => "lamp:" + id, entOf = (id) => (id.startsWith("lamp:") ? id.slice(5) : null), num = (v) => (String(v).trim() ? Number(String(v).replace(",", ".")) : NaN), turned = (g) => ((round(g) % 360) + 360) % 360;
let K = null, find = null;
/** The catalogue, and its words in the language of the home. */
export async function load(h) { K ||= await import("./kit.js"); await Promise.all([K.types(), loadWords(h)]); find = null; return K; }
export const types = () => K?.TYPES || {};
function search(text) {
  if (!K) return []; if (!find) { const some = Object.fromEntries(Object.entries(K.TYPES).filter(([, t]) => t.shelf && t.m && t.f && t.shelf !== "doorsWindows")); find = withWords(makeFinder(some, K.SHELVES || {}, say)); }
  return find(text).hits.slice(0, HITS);
}

// ---------- where everything is, in the metres of the drawing ----------
const storeyOf = (plan, x, z, y) => plan.room.filter((r) => inside([x, z], r.p)).map((r) => [roomFloor(plan, { x, z, storey: r.storey || 0 }), r.storey || 0]).sort((a, b) => b[0] - a[0]).find(([f]) => f <= y + 0.3)?.[1] ?? 0;
export function footprint({ x, z, w, d, aimDir }) { const { ax, az } = axes(aimDir), p = (u, v) => [x + ax[0] * u * w / 2 + az[0] * v * d / 2, z + ax[1] * u * w / 2 + az[1] * v * d / 2]; return [p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)]; }
/** Every thing and every lamp with a place: { id, name, x, z, y, w, d, h, aimDir, storey, lamp, f }. things, lamps: as they are saved, nameOf: what a lamp is called. */
export function piecesOf(plan, things, lamps, nameOf = (e) => e) {
  const [dx, dz] = shiftOf(plan), out = [];
  for (const [id, f] of Object.entries(things || {})) { if (!f || f.hidden || !f.type || !Array.isArray(f.m) || ![f.x, f.z].every(Number.isFinite)) continue; const x = f.x - dx, z = f.z - dz, y = f.y || 0; out.push({ id, name: f.nameLabel || say(types()[f.type]?.nameLabel || f.type), x, z, y, w: f.m[0] / 100, d: f.m[1] / 100, h: f.m[2] / 100, aimDir: f.aimDir || 0, storey: storeyOf(plan, x, z, y), f }); }
  for (const [ent, v] of Object.entries(lamps || {})) { const p = readPos(v); if (!p) continue; const x = p.x - dx, z = p.z - dz, y = p.h ?? 0; out.push({ id: lampId(ent), name: nameOf(ent), x, z, y, w: 0.2, d: 0.2, h: 0.1, aimDir: 0, storey: storeyOf(plan, x, z, p.h ?? 0), lamp: ent, f: v }); }
  return out;
}
export const nameOf = (rt) => { const S = (rt.k._hassLive || rt.k._hass)?.states || {}; return (e) => S[e]?.attributes?.friendly_name || e; };
export function pieces(rt) { const now = rt.proposal && rt.proposal.view.now(), key = now && JSON.stringify([rt.plan.proposal, rt.plan.origin, rt.plan.room.map((r) => [r.p, r.storey, r.floor]), !!K]); if (!now) return []; if (rt.proposal.seen?.key !== key) rt.proposal.seen = { key, list: piecesOf(rt.plan, now.things, now.lamps, nameOf(rt)) }; return rt.proposal.seen.list; }
const here = (rt) => pieces(rt).filter((q) => q.storey === (rt.storey || 0)), chosen = (rt) => (rt.selected?.type === "thing" && pieces(rt).find((q) => q.id === rt.selected.id)) || null;
/** What is another one: [{ what: "new" | "gone" | "moved" | "changed", name, by, was, now }]. a, b: from piecesOf(). */
export function apart(a, b) {
  const A = new Map(a.map((q) => [q.id, q])), B = new Map(b.map((q) => [q.id, q])), out = [], look = (q) => JSON.stringify(q.lamp ? 0 : { ...q.f, x: 0, z: 0, y: 0, aimDir: 0 });
  for (const q of a) if (!B.has(q.id)) out.push({ what: "gone", name: q.name, was: q });
  for (const q of b) { const p = A.get(q.id); if (!p) { out.push({ what: "new", name: q.name, now: q }); continue; } const by = hypot(q.x - p.x, q.z - p.z, q.y - p.y); if (look(p) !== look(q)) out.push({ what: "changed", name: q.name, by, was: p, now: q }); else if (by >= 0.005 || abs(q.aimDir - p.aimDir) >= 0.5) out.push({ what: "moved", name: q.name, by, was: p, now: q }); }
  return out;
}
const WORD = { new: "New: {a}", gone: "Not there: {a}", moved: "Moved: {a}", turned: "Turned: {a}", changed: "Another size, colour or name: {a}" };
/** As rows for changePicture(): { t, at: [], own: the marks }. */
export const rows = (list) => list.map((q) => { const s = (p) => p && { p: footprint(p), closed: true }, far = q.what === "moved" && q.by >= 0.005; return { t: say(WORD[q.what === "moved" && !far ? "turned" : q.what], { a: q.name }) + (far ? `, ${number(q.by, 2)} m` : ""), at: [], own: [{ id: (q.now || q.was).id, storey: (q.now || q.was).storey, was: s(q.was), now: s(q.now) }] }; });

// ---------- changing them ----------
function write(rt, id, to) {
  const [dx, dz] = shiftOf(rt.plan), now = rt.proposal.view.now(), ent = entOf(id), all = { ...now[ent ? "lamps" : "things"] };
  if (!to) delete all[ent || id]; else if (ent) all[ent] = writePos({ ...readPos(all[ent]), x: to.x + dx, z: to.z + dz }); else all[id] = { ...all[id], ...to.f, x: r3(to.x + dx), z: r3(to.z + dz), y: r3(to.y), aimDir: turned(to.aimDir) };
  rt.proposal.view.set(ent ? "lamps" : "things", all);
}
/** A thing near a wall stands with its back against it, and beside the next one when they nearly meet. What hangs from the ceiling or lies on the floor goes where the finger is. */
export function toWall(plan, q, others = [], walls = straightPlan(plan).wallList) {
  const t = types()[q.f?.type] || {}; if (q.lamp || t.modeKey === "roof" || t.mount === "ceiling" || /rug/i.test(q.f?.type || "")) return q; let best = null;
  for (const w of walls) {
    if ((w.storey || 0) !== q.storey) continue; const L = hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]); if (L < 0.2) continue;
    const u = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L], s = (q.x - w.a[0]) * u[0] + (q.z - w.a[1]) * u[1]; if (s < 0 || s > L) continue; let n = [-u[1], u[0]], off = (q.x - w.a[0]) * n[0] + (q.z - w.a[1]) * n[1]; if (off < 0) { off = -off; n = [-n[0], -n[1]]; }
    const gap = off - w.t / 2 - q.d / 2; if (gap < NEAR && off > 0.01 && (!best || abs(gap) < abs(best.gap))) best = { gap, w, u, n, s, L };
  }
  if (!best) return q; const { w, u, n, L } = best, half = q.w / 2, aimDir = turned(Math.atan2(n[0], n[1]) * 180 / Math.PI), off = w.t / 2 + q.d / 2; let s = best.s;
  const near = others.filter((o) => o.id !== q.id && !o.lamp && abs(turned(o.aimDir) - aimDir) < 1 && abs((o.x - w.a[0]) * n[0] + (o.z - w.a[1]) * n[1] - w.t / 2 - o.d / 2) < 0.1 && o.y < q.y + q.h && q.y < o.y + o.h).map((o) => ({ at: (o.x - w.a[0]) * u[0] + (o.z - w.a[1]) * u[1], half: o.w / 2 }));
  const edge = near.flatMap((o) => [o.at - o.half - half, o.at + o.half + half]).sort((a, b) => abs(a - s) - abs(b - s))[0]; if (edge != null && abs(edge - s) < 0.12) s = edge; else s = r2(s);
  return { ...q, x: w.a[0] + u[0] * s + n[0] * off, z: w.a[1] + u[1] * s + n[1] * off, aimDir: L ? aimDir : q.aimDir };
}
/** A new thing on the floor that is shown: in the room that is chosen, else where the marker is. */
export async function add(rt, type) {
  const { places } = await import("./plan-furniture.js"), t = K.TYPES[type], room = rt.selected?.type === "room" && rt.plan.room.find((r) => r.id === rt.selected.id); if (!t) return;
  const at = room ? [0, 1].map((k) => (min(...room.p.map((p) => p[k])) + max(...room.p.map((p) => p[k]))) / 2) : rt.mark || [0, 0], name = say(t.nameLabel), [dx, dz] = shiftOf(rt.plan);
  const { fresh } = places(rt.plan, { list: [{ type, name, m: t.m.slice(), x: at[0], z: at[1], storey: rt.storey || 0, aimDir: 0 }], walls: new Set(rt.plan.wallList.map((w) => JSON.stringify([w.a, w.b]))) }, {}, K), [id, f] = Object.entries(fresh)[0] || []; if (!id) return rt.notify("Draw at least one wall first.", true);
  rt.before(); const q = { id, name, x: f.x - dx, z: f.z - dz, y: f.y, w: f.m[0] / 100, d: f.m[1] / 100, h: f.m[2] / 100, aimDir: 0, storey: rt.storey || 0, f }; write(rt, id, q);
  rt.selected = { type: "thing", id }; rt.chooseTools("choose"); rt.selected = { type: "thing", id }; rt.after(say("{a} is added to the proposal. Drag it to its place: near a wall it stands against it.", { a: name })); await show(rt);
}
export function away(rt) { const q = chosen(rt); if (!q || q.lamp) return; rt.before(); write(rt, q.id, null); rt.selected = null; rt.after(say("{a} removed.", { a: q.name })); }

// ---------- the finger ----------
/** Everything that stands at a point, the one on top first: a lamp, then the smallest. */
export const standing = (rt, [x, z]) => here(rt).filter((q) => { const { ax, az } = axes(q.aimDir), more = q.lamp ? 14 / rt.view.s : 0, dx = x - q.x, dz = z - q.z; return abs(dx * ax[0] + dz * ax[1]) <= max(q.w / 2, more) && abs(dx * az[0] + dz * az[1]) <= max(q.d / 2, more); }).sort((a, b) => (!!b.lamp - !!a.lamp) || a.w * a.d - b.w * b.d);
export function hit(rt, p) { const q = standing(rt, p)[0]; return q ? { type: "thing", id: q.id } : null; }
export function begin(rt, id) { const q = pieces(rt).find((x) => x.id === id); if (!q) return null; rt.before(); rt.selected = { type: "thing", id }; return { ...q, from: [q.x, q.z] }; }
export function drag(rt, q, dx, dz) { const to = toWall(rt.plan, { ...q, x: r2(q.from[0] + dx), z: r2(q.from[1] + dz) }, here(rt)); q.to = to; write(rt, q.id, to); rt.draw(); rt.modeKey(say("{a}: {b} m.", { a: q.name, b: number(hypot(to.x - q.from[0], to.z - q.from[1]), 2) })); }
export function drop(rt, q, cancelled) { if (cancelled || !q.to || hypot(q.to.x - q.from[0], q.to.z - q.from[1]) < 0.005) { rt.undoQuiet(); rt.drawSide(); rt.draw(); return; } rt.after(""); rt.modeKey(say("{a} moved {b} m.", { a: q.name, b: number(hypot(q.to.x - q.from[0], q.to.z - q.from[1]), 2) }), true); }

// ---------- the panel ----------
const field = (key, label, v, more = "") => `<label for="rtpt${key}">${esc(label)}<input id="rtpt${key}" data-prp="${key}" inputmode="decimal" value="${esc(v)}" autocomplete="off"${more}></label>`, cm = (v) => number(v * 100, 0);
export function panel(rt) {
  const q = chosen(rt); if (!q) return ""; const low = roomFloor(rt.plan, q) + (q.lamp ? 0 : FLOOR);
  return `${rt.selectedHead(q.name)}<div class="rtpar">${field("x", say("To the right (m)"), number(q.x, 2))}${field("z", say("Down (m)"), number(q.z, 2))}</div>${q.lamp ? `<p class="rthj">${esc(say("A lamp in your home. The proposal has a place of its own for it, and never turns it on or off."))}</p>`
    : `<div class="rtpar">${field("w", say("Width (cm)"), cm(q.w))}${field("d", say("Depth (cm)"), cm(q.d))}${field("h", say("Height (cm)"), cm(q.h))}</div><div class="rtpar">${field("up", say("Above the floor (cm)"), cm(q.y - low))}${field("turn", say("Angle (degrees)"), number(turned(q.aimDir), 0))}</div>
    <div class="rtrad"><button type="button" class="rtk" data-prp="quarter">${esc(say("Turn a quarter"))}</button><button type="button" class="rtk" data-rt="tabort">${esc(say("Remove {a}", { a: q.name }))}</button></div>`}`;
}
/** Under what is chosen: what stands in the room or on the floor, and the field where one more is found. */
export function list(rt) {
  const r = rt.selected?.type === "room" && rt.plan.room.find((q) => q.id === rt.selected.id), all = here(rt).filter((q) => !r || inside([q.x, q.z], r.p)); if (!r && rt.selected && rt.selected.type !== "thing") return "";
  return `<details class="rtlv"${rt.fold("prothings", true)}><summary>${esc(say(r ? "Furniture and lamps in the room" : "Furniture and lamps on this floor"))}<small>${all.length}</small></summary><div class="rtfas">
    <label for="rtptfind">${esc(say("Add a thing"))}<input id="rtptfind" type="search" data-prp="find" value="${esc(rt.proposal.find || "")}" placeholder="${esc(say("For example kitchen island"))}" autocomplete="off"></label><div class="rtrad" data-prfound>${found(rt)}</div>
    ${all.length ? `<ul class="rtlista">${all.map((q) => `<li><button type="button" class="rtk" data-prp="pick" data-id="${esc(q.id)}">${esc(q.name)}</button></li>`).join("")}</ul>` : `<p class="rthj">${esc(say("Nothing stands here."))}</p>`}</div></details>`;
}
/** Both, in the panel of the tool. */
export function side(rt, f) { if (rt.krMode || rt.many || rt.facadePick) return; const q = chosen(rt); if (q) f.innerHTML = panel(rt); f.insertAdjacentHTML?.("beforeend", list(rt)); }
export const found = (rt) => { const s = rt.proposal.find; if (!s) return ""; const l = search(s); return l.length ? l.map((t) => `<button type="button" class="rtk" data-prp="add" data-type="${esc(t)}">${esc(say(K.TYPES[t].nameLabel))}</button>`).join("") : `<p class="rthj">${esc(say("Nothing like that was found."))}</p>`; };
export function click(rt, b) {
  const a = b.dataset.prp, q = chosen(rt); if (a === "pick") { rt.selected = { type: "thing", id: b.dataset.id }; rt.drawSide(); rt.draw(); return rt.dlg.querySelector(".rtval input")?.focus(); } if (a === "add") return add(rt, b.dataset.type);
  if (a === "quarter" && q) { rt.before(); write(rt, q.id, { ...q, aimDir: q.aimDir + 90 }); rt.after(say("{a} is turned to {n}°.", { a: q.name, n: turned(q.aimDir + 90) })); }
}
const LIMITS = { x: [-200, 200], z: [-200, 200], w: [1, 2000], d: [1, 2000], h: [1, 600], up: [0, 600], turn: [-360, 360] };
export function change(rt, t) {
  const a = t.dataset.prp, q = chosen(rt); if (a === "find") return typed(rt, t); if (!q || !LIMITS[a]) return; const v = num(t.value), [lo, hi] = LIMITS[a]; if (!(v >= lo && v <= hi)) { t.setAttribute("aria-invalid", "true"); return rt.notify(say("Enter a number between {a} and {b}.", { a: lo, b: hi }), true); }
  rt.before(); const i = { w: 0, d: 1, h: 2 }[a], m = q.f.m?.slice(), low = roomFloor(rt.plan, q) + FLOOR; if (i != null) m[i] = v;
  write(rt, q.id, { ...q, ...(a === "x" ? { x: v } : a === "z" ? { z: v } : a === "up" ? { y: low + v / 100 } : a === "turn" ? { aimDir: v } : {}), ...(i != null && { f: { m } }) }); rt.after(say("{a} is changed.", { a: q.name })); return i != null ? show(rt) : undefined;
}
export function typed(rt, t) { rt.proposal.find = t.value.trim(); const box = rt.dlg.querySelector("[data-prfound]"); if (box) box.innerHTML = found(rt); }

// ---------- seen from above, and in 3D ----------
export function draw(rt, x, RF) {
  const mine = rt.selected?.type === "thing" && rt.selected.id;
  for (const q of here(rt)) {
    const on = q.id === mine; x.lineWidth = on ? 3 : 1.5; x.strokeStyle = on ? RF.current : RF.text; x.beginPath();
    if (q.lamp) { const [a, b] = rt.toSk([q.x, q.z]); x.arc(a, b, 7, 0, 7); x.moveTo(a - 4, b); x.lineTo(a + 4, b); x.moveTo(a, b - 4); x.lineTo(a, b + 4); x.stroke(); continue; }
    const P = footprint(q).map((p) => rt.toSk(p)); P.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); x.closePath(); x.globalAlpha = on ? 0.3 : 0.12; x.fillStyle = on ? RF.current : RF.text; x.fill(); x.globalAlpha = 1; x.stroke();
    const front = (i, j) => P[i].map((v, k) => v + (P[j][k] - v) * 0.12); x.beginPath(); x.moveTo(...front(3, 0)); x.lineTo(...front(2, 1)); x.stroke();   // the line is where its front is
  }
}
/** The shapes of the things are fetched, and then the 3D beside the drawing is built once more. */
export async function show(rt) { try { await load(rt.k._hassLive || rt.k._hass); await K.templates(rt.proposal?.view.now().things || {}); if (rt.proposal) { rt.proposal.shapes = true; if (rt.r3) { rt.r3Build(); rt.r3Draw(); } } } catch (e) { rt.k._error("the furniture of the proposal", e); } }
/** The furniture up to the floor that is shown, as { id, parts: [{ p: [metres of the drawing], c: "#rrggbb", o: opacity }] }. */
export function solids(rt) {
  if (!rt.proposal?.shapes) return []; const [dx, dz] = shiftOf(rt.plan), out = [], shift = (p) => p.map((v, i) => v / 100 - (i % 3 === 0 ? dx : i % 3 === 2 ? dz : 0));
  for (const q of pieces(rt)) {
    if (q.storey > (rt.storey || 0)) continue; if (q.lamp) { out.push({ id: q.id, lamp: [q.x, q.y || ceilingOf(bodyIn(rt.plan, { storey: q.storey }), q.storey) - 0.1, q.z], parts: [] }); continue; } if (!K.TYPES[q.f.type]) continue;
    try { const { o, material } = K.buildObject(q.id, { ...q.f, ent: undefined }, ceilingOf(bodyIn(rt.plan, { storey: q.storey }), q.storey)); out.push({ id: q.id, parts: o.d.filter((s) => s.i.length).map((s) => { const at = shift(s.p); return { p: s.i.flatMap((k) => at.slice(k * 3, k * 3 + 3)), c: material[s.m]?.c || "#9aa0a6", o: material[s.m]?.o ?? 1 }; }) }); } catch (e) { rt.k._error("a piece of furniture in the proposal", e); }
  }
  return out;
}
/** Puts them in the group of the preview. A tap chooses the thing. No light comes from a lamp here. */
export function preview(rt, THREE, g, mats) {
  const mat = (c, o) => (mats[`thing${c}${o}`] ||= new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide, ...(o < 1 && { transparent: true, opacity: o }) })), mine = rt.selected?.type === "thing" && rt.selected.id;
  for (const s of solids(rt)) {
    const v = { type: "thing", id: s.id }; if (s.lamp) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), s.id === mine ? mats.choice : mat("#b9b2a4", 1)); m.position.set(...s.lamp); m.userData.v = v; g.add(m); continue; }
    for (const { p, c, o } of s.parts) { const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); geo.computeVertexNormals(); const m = new THREE.Mesh(geo, s.id === mine ? mats.choice : mat(c, o)); m.userData.v = v; g.add(m); }
  }
}
export const said = (rt, id) => pieces(rt).find((x) => x.id === id)?.name || say("The thing");
