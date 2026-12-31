/* The drawing tool: the colour of a floor, another floor in a part of a room, and the sides of a wall towards the rooms. Fields and buttons come here through
 * drawer-materials.js (data-fas and data-fasc), and the same shapes as in the house are seen in the drawing and in its 3D preview. */
import { curveOf, on } from "./wall-arc.js";
import { esc, number } from "../overview.js";
import { say } from "./lang.js";
import { num } from "./opening-type.js";
import { drawerY, surface } from "./planbuild.js";
import { FLOOR_MAT } from "./planbuild-materials.js";
import { BOARD, MAX, TRIM } from "./surface-fields.js";
import { floorOf, insideOf } from "./surface-build.js";
import { inRing } from "./room-at.js";
import { cutPart, halfPart } from "./planbuild-roof.js";
import { outline } from "./drawer-tops.js";

const PLAIN = { parquet: "#dcbd90", concrete: "#c8c5bc" }, WALL = "#f6f1e8", UNUSUAL = /[^0-9a-f#]/i;
const usual = (mat) => (FLOOR_MAT[mat] || FLOOR_MAT.parquet)[2] || PLAIN[mat] || PLAIN.parquet, m2 = (v) => number(v, 2), r2 = (v) => Math.round(v * 100) / 100, r3 = (v) => Math.round(v * 1000) / 1000;
const colourField = (id, what, label, value) => `<label for="${id}">${label}<input id="${id}" type="color" style="min-height:44px" data-fasc="${what}" value="${esc(value)}"></label>`;
const numberField = (id, what, label, value) => `<label for="${id}">${label}<input id="${id}" data-fasc="${what}" inputmode="decimal" autocomplete="off" value="${esc(value)}"></label>`;
const away = (id, what, label, name) => `<button type="button" class="rtk" id="${id}" data-fas="${what}" aria-label="${esc(name)}">${label}</button>`;
const materials = (now) => Object.entries(FLOOR_MAT).map(([k, [n]]) => `<option value="${k}"${(now || "parquet") === k ? " selected" : ""}>${n}</option>`).join("");

/** Under Floor in the panel of a room. */
export function floorHtml(r, picking = false) {
  if (r.type === "balcony") return "";
  const part = (f, i) => { const name = say("Floor in part {n}", { n: i + 1 }), t = f.trim; return `<div class="rtsk" role="group" aria-label="${esc(name)}"><p><b>${esc(name)}</b></p>
    <div class="rtpar"><label for="rtgd${i}m">Floor<select id="rtgd${i}m" data-fasc="part:${i}:mat">${materials(f.mat)}</select></label>${colourField(`rtgd${i}f`, `part:${i}:colour`, "Colour of the floor", f.colour || usual(f.mat))}</div>
    <div class="rtpar">${numberField(`rtgd${i}b`, `part:${i}:strip`, "Strip between the floors (cm), 0 for none", number(t ? t.b * 100 : 0, 1))}${t ? colourField(`rtgd${i}l`, `part:${i}:stripcolour`, "Colour of the strip", t.colour) : ""}</div>
    <label for="rtgd${i}h">Corners (x; y in metres, one per line)<textarea id="rtgd${i}h" data-fasc="part:${i}:corners" rows="4">${esc(f.p.map((q) => `${m2(q[0])}; ${m2(q[1])}`).join("\n"))}</textarea></label>
    <div class="rtrad">${f.colour ? away(`rtgd${i}v`, `part:${i}:usual`, "The usual colour", say("{a}: the usual colour", { a: name })) : ""}${away(`rtgd${i}x`, `part:${i}:away`, "Remove this floor", say("Remove {a}", { a: name }))}</div></div>`; };
  return `${colourField("rtgf", "floor:colour", "Colour of the floor", r.floor_colour || usual(r.floor_mat))}
    ${r.floor_colour ? `<div class="rtrad">${away("rtgfv", "floor:usual", "The usual colour", say("The floor: the usual colour"))}</div>` : ""}
    ${(r.floors || []).map(part).join("")}
    ${picking ? `<p class="rthj" role="status">Tap the corners of the part in the drawing, then the first one again.</p><div class="rtrad"><button type="button" class="rtk" id="rtgd-stop" data-fas="floor:stop">Cancel</button></div>`
      : (r.floors || []).length < MAX.floors ? `<div class="rtrad"><button type="button" class="rtk" id="rtgd-new" data-fas="floor:new">Another floor in part of the room …</button></div>` : ""}`;
}

/** The rooms that lie along a wall. */
export function roomsBeside(plan, w) {
  const c = curveOf(w), d = w.t / 2 + 0.15, at = [];
  for (let i = 0; i < 12; i++) for (const side of [d, -d]) { const { p, n } = on(c, (c.length * (i + 0.5)) / 12); at.push([p[0] + n[0] * side, p[1] + n[1] * side]); }
  return plan.room.filter((r) => (r.storey || 0) === (w.storey || 0) && r.type !== "balcony" && at.some((q) => inRing(r.p, q[0], q[1])));
}
const nameOf = (r) => r.nameLabel || say("room");
/** Under the facade in the panel of a wall: a colour or boards towards each room beside it. */
export function sidesHtml(rt, w) {
  const rooms = roomsBeside(rt.plan, w), all = w.inside || []; if (!rooms.length) return "";
  const entry = (s, i, r, more) => { const name = more ? say("Towards {a}, {n}", { a: nameOf(r), n: more }) : say("Towards {a}", { a: nameOf(r) }); return `<div class="rtsk" role="group" aria-label="${esc(name)}"><p><b>${esc(name)}</b></p>
    <div class="rtpar"><label for="rtvi${i}k">Surface<select id="rtvi${i}k" data-fasc="side:${i}:kind"><option value="paint"${s.panel ? "" : " selected"}>Paint</option><option value="panel"${s.panel ? " selected" : ""}>Vertical boards</option></select></label>${colourField(`rtvi${i}f`, `side:${i}:colour`, "Colour of the wall", s.colour || WALL)}</div>
    ${s.panel ? numberField(`rtvi${i}b`, `side:${i}:board`, "Width of a board (cm)", number(s.panel * 100, 1)) : ""}
    <div class="rtpar">${numberField(`rtvi${i}n`, `side:${i}:from`, "From the floor (m)", m2(s.from || 0))}${numberField(`rtvi${i}t`, `side:${i}:to`, "Up to (m), empty for the whole wall", s.to == null ? "" : m2(s.to))}</div>
    <div class="rtrad">${away(`rtvi${i}x`, `side:${i}:away`, "Remove", say("Remove {a}", { a: name }))}</div></div>`; };
  return `<div class="rtfas">${rooms.map((r) => {
    const own = all.map((s, i) => [s, i]).filter(([s]) => s.room === r.id);
    return own.map(([s, i], k) => entry(s, i, r, own.length > 1 ? k + 1 : 0)).join("") + (all.length < MAX.inside ? `<div class="rtrad"><button type="button" class="rtk" id="rtvi-${esc(r.id)}" data-fas="side:new:${esc(r.id)}">${esc(say(own.length ? "One more surface towards {a}" : "Colour or boards towards {a}", { a: nameOf(r) }))}</button></div>` : "");
  }).join("")}</div>`;
}

const selected = (rt, type, l) => { const v = rt.selected; return v && v.type === type ? l.find((x) => x.id === v.id) || null : null; };
const focus = (rt, id) => rt.dlg?.querySelector?.("#" + id)?.focus({ preventScroll: true });
/** One change: a step to undo, the panel and the drawing again, and what happened in words. */
function change(rt, f, message, id) { rt.before(); f(); rt.after(""); rt.drawSide(); rt.draw(); if (id) focus(rt, id); rt.notify(message); }
/** The part of a floor that is being drawn, when its room is still there and on this floor. */
export function partRoom(rt) { const r = rt.floorPart && rt.plan.room.find((x) => x.id === rt.floorPart); return r && (r.storey || 0) === (rt.storey || 0) ? r : null; }

/** A button in the panel. Gives false when it is not one of these. */
export function surfaceClick(rt, what) {
  const [a, b, c] = what.split(":"); if (!/^(floor|part|side)$/.test(a)) return false;
  const r = selected(rt, "room", rt.plan.room), w = selected(rt, "wall", rt.plan.wallList);
  if (a === "side" && w) {
    if (b === "new") { const i = (w.inside || []).length; change(rt, () => { (w.inside ||= []).push({ room: c, colour: WALL }); }, say("Choose a colour or boards for the wall."), `rtvi${i}k`); }
    else if (c === "away" && w.inside?.[b]) change(rt, () => { w.inside.splice(b, 1); if (!w.inside.length) delete w.inside; }, say("The surface is removed."), `rtvi-${w.inside[b].room}`);
  } else if (r && a === "floor") {
    if (b === "usual") change(rt, () => { delete r.floor_colour; }, say("The floor has its usual colour."), "rtgf");
    if (b === "new") { rt.chooseTools("room"); rt.floorPart = r.id; rt.drawSide(); rt.draw(); rt.cv?.focus?.({ preventScroll: true }); rt.modeKey(say("Tap the corners of the part of {a} that has another floor.", { a: nameOf(r) }), true); }
    if (b === "stop") { rt.floorPart = null; rt.chooseTools("choose"); rt.drawSide(); rt.draw(); focus(rt, "rtgd-new"); rt.modeKey(say("Cancelled."), true); }
  } else if (r && a === "part" && r.floors?.[b]) {
    if (c === "usual") change(rt, () => { delete r.floors[b].colour; }, say("The floor has its usual colour."), `rtgd${b}f`);
    if (c === "away") change(rt, () => { r.floors.splice(b, 1); if (!r.floors.length) delete r.floors; }, say("The floor is removed."), "rtgd-new");
  }
  return true;
}
/** A field in the panel. Gives false when it is not one of these. */
export function surfaceField(rt, t) {
  const [a, b, c] = String(t.dataset.fasc || "").split(":"); if (!/^(floor|part|side)$/.test(a)) return false;
  const r = selected(rt, "room", rt.plan.room), w = selected(rt, "wall", rt.plan.wallList), v = t.value, wrong = (s) => { t.setAttribute("aria-invalid", "true"); rt.notify(s, true); return true; };
  const colour = UNUSUAL.test(v) ? null : v.toLowerCase(), done = say("The colour is changed.");
  /** A length between two limits. lo and hi are in the unit of the field. */
  const size = (lo, hi) => { const n = v.trim() ? num(v) : NaN; return n >= lo && n <= hi ? n : null; }, outside = (lo, hi, unit) => wrong(say("Enter a number between {a} and {b} {c}.", { a: lo, b: hi, c: unit }));
  if (a === "floor" && r && colour) change(rt, () => { r.floor_colour = colour; }, done);
  if (a === "part" && r?.floors?.[b]) {
    const f = r.floors[b];
    if (c === "mat") change(rt, () => { if (v === "parquet") delete f.mat; else f.mat = v; }, say("Floor: {a}.", { a: say(FLOOR_MAT[v][0]) }));
    if (c === "colour" && colour) change(rt, () => { f.colour = colour; }, done);
    if (c === "stripcolour" && colour && f.trim) change(rt, () => { f.trim.colour = colour; }, done);
    if (c === "strip") { const n = size(0, 30); if (n == null || (n > 0 && n < 1)) return outside(1, 30, "cm"); change(rt, () => { if (n) f.trim = { b: Math.round(n * 10) / 1000, colour: f.trim?.colour || TRIM.colour }; else delete f.trim; }, n ? say("The strip is {a} cm.", { a: number(n, 1) }) : say("There is no strip.")); }
    if (c === "corners") { const p = rt.sameCorners(rt.readCorner(v, 0.01), f.p); if (!p) return wrong("The corners could not be read: at least three lines of x; y in metres."); change(rt, () => { f.p = p.map((q) => q.map(r3)); }, `${m2(Math.abs(surface(p)))} m².`); }
  }
  if (a === "side" && w?.inside?.[b]) {
    const s = w.inside[b];
    if (c === "kind") change(rt, () => { if (v === "panel") s.panel = BOARD; else { delete s.panel; s.colour ||= WALL; } }, say(v === "panel" ? "The wall has vertical boards." : "The wall is painted."));
    if (c === "colour" && colour) change(rt, () => { s.colour = colour; }, done);
    if (c === "board") { const n = size(3, 100); if (n == null) return outside(3, 100, "cm"); change(rt, () => { s.panel = Math.round(n * 10) / 1000; }, say("A board is {a} cm wide.", { a: number(n, 1) })); }
    if (c === "from" || c === "to") {
      const whole = c === "to" && !v.trim(), n = whole ? null : size(0, 5); if (!whole && n == null) return outside(0, 5, "m");
      const from = c === "from" ? n : s.from || 0, to = c === "to" ? n : s.to ?? null; if (to != null && to - from < 0.01) return wrong(say("The surface has to end higher up than it begins."));
      change(rt, () => { if (from) s.from = r2(from); else delete s.from; if (to != null) s.to = r2(to); else delete s.to; }, say("The height of the surface is changed."));
    }
  }
  return true;
}
/** The corners are tapped: the part gets a floor that is not the one around it. */
export function closePart(rt) {
  const r = partRoom(rt), p = rt.roomP; if (!r) { rt.floorPart = null; return rt.closeRoom(); }
  if (!p || p.length < 3) return rt.modeKey("An area needs at least three corners.", true);
  if (Math.abs(surface(p)) < 0.01) return rt.modeKey(say("The area is too small."), true);
  rt.before(); (r.floors ||= []).push({ p: p.map((q) => q.map(r3)), mat: r.floor_mat === "tile" ? "slate" : "tile", trim: { ...TRIM } });
  rt.chooseTools("choose"); rt.selected = { type: "room", id: r.id }; rt.after(""); rt.drawSide(); rt.draw(); focus(rt, `rtgd${r.floors.length - 1}m`);
  rt.modeKey(say("A part of {a} has another floor, {b} m². Choose the floor and the strip under Selected.", { a: nameOf(r), b: m2(Math.abs(surface(p))) }), true);
}

/** The floors in the drawing seen from above: x is the canvas, over a room that is filled already. */
export function drawFloors(rt, x, r) {
  const ring = (p) => { x.beginPath(); p.forEach((q, i) => { const [a, b] = rt.toSk(q); if (i) x.lineTo(a, b); else x.moveTo(a, b); }); x.closePath(); };
  if (r.type === "balcony") return; x.save(); ring(r.p); x.clip(); x.globalAlpha = 0.5;
  if (r.floor_colour) { x.fillStyle = r.floor_colour; x.fill(); }
  for (const f of r.floors || []) { ring(f.p); x.fillStyle = f.colour || usual(f.mat); x.fill(); if (f.trim) { x.strokeStyle = f.trim.colour; x.lineWidth = Math.max(1.5, f.trim.b * rt.view.s); x.stroke(); } }
  x.restore();
}

/** The same in the 3D preview of the drawing tool, a hair in front of its plain floors and walls. */
export function preview(rt, THREE, group, rooms, walls, high) {
  const { mat } = rt.r3, plan = rt.plan, storey = rt.storey || 0;
  const add = (d, material, y) => { for (const part of d) {
    const g = new THREE.BufferGeometry(), c = material[part.m]?.c || (part.m === "floor" ? usual() : usual(Object.keys(FLOOR_MAT).find((k) => FLOOR_MAT[k][1] === part.m)));
    g.setAttribute("position", new THREE.Float32BufferAttribute(part.p.map((v) => v / 100), 3)); g.setIndex(part.i); const flat = g.toNonIndexed(); g.dispose(); flat.computeVertexNormals();
    const me = new THREE.Mesh(flat, (mat["surface" + c] ||= new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide }))); me.position.y = y; me.raycast = () => {}; group.add(me);
  } };
  for (const r of rooms) {
    if ((!r.floors && !r.floor_colour) || r.type === "balcony" || r.p.length < 3) continue;
    const extraMat = {}, cm = (q) => [q[0] * 100, q[1] * 100], area = { ...r, floors: [...(r.floors || [])] }; add(floorOf(area, { m: "floor", p: [], i: [] }, { cm, y0: 1, y1: 2, extraMat }), extraMat, (r.storey || 0) * high);
  }
  for (const w of walls) {
    if (!w.inside || (w.storey || 0) !== storey) continue;
    const L = rt.lengthM(w), u = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L], top = outline(plan, w, L), H = (top ? Math.max(...top.map((q) => q[1])) : plan.ceilHeight) * 100, h = w.t / 2, parts = [], extraMat = {};
    const bit = (s0, s1, y0, y1) => { if (s1 - s0 > 0.005 && y1 - y0 > 0.5) parts.push(drawerY([[s0, h], [s0, -h], [s1, -h], [s1, h]].map(([s, o]) => [(w.a[0] + u[0] * s - u[1] * o) * 100, (w.a[1] + u[1] * s + u[0] * o) * 100]), y0, y1)); };
    let s = 0; for (const o of plan.openings.filter((q) => q.wall === w.id).sort((p, q) => p.pos - q.pos)) { const s0 = o.pos - o.width / 2, s1 = o.pos + o.width / 2; bit(s, s0, 0, H); bit(s0, s1, 0, o.sill * 100); bit(s0, s1, (o.sill + o.height) * 100, H); s = Math.max(s, s1); }
    bit(s, L, 0, H); const side = insideOf(w, parts, plan, { m: (q) => q, a: w.a, u, base: () => 0, extraMat }); if (!side) continue;
    // a wall whose top leans: each stretch between two bends is cut along its own line
    if (top) side.d = top.slice(1).flatMap((q, i) => { const p = top[i], along = (x, z) => (x / 100 - w.a[0]) * u[0] + (z / 100 - w.a[1]) * u[1], first = !i, last = i === top.length - 2; return side.d.map((d) => { let c = cutPart(d, (x, z) => (p[1] + (q[1] - p[1]) * (along(x, z) - p[0]) / (q[0] - p[0])) * 100); if (c && !first) c = halfPart(c, (v) => (p[0] - along(v[0], v[2])) * 100); if (c && !last) c = halfPart(c, (v) => (along(v[0], v[2]) - q[0]) * 100); return c; }).filter(Boolean); });
    add(side.d, extraMat, storey * high);
  }
}
