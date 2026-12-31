/* Several walls at once in the drawing tool: which ones are selected, the panel for them, and what is said. The new drawing is counted in wall-many.js.
   By finger: Select several walls, then a tap for each wall. By mouse also Ctrl and click. By keyboard Enter on the wall under the cursor, the list of walls, or Ctrl+A.
   rt.many is the set of ids, or null when one thing at a time is selected. rt.manyBy: [right, down] in metres, rt.manyTwin: mirror a copy. */
import { esc, number } from "../overview.js";
import { num } from "./opening-type.js";
import { say } from "./lang.js";
import { LIMIT } from "./planbuild.js";
import { THICK, boxOf, copy, lock, mirror, move, thickness } from "./wall-many.js";

const state = (rt) => ({ walls: rt.plan.wallList, rooms: rt.plan.room, openings: rt.plan.openings }), ids = (rt) => [...rt.many], focus = (rt, id) => rt.dlg.querySelector("#" + id)?.focus({ preventScroll: true });
const count = (n) => say(n === 1 ? "1 wall" : "{n} walls", { n }), chosen = (rt) => rt.plan.wallList.filter((w) => rt.many.has(w.id)), same = (list, f) => (list.length && list.every((x) => f(x) === f(list[0])) ? f(list[0]) : null);
const put = (rt, x) => { rt.plan.wallList = x.walls; rt.plan.room = x.rooms; rt.plan.openings = x.openings; };
const field = (id, key, label, value) => `<label for="${id}">${esc(label)}<input id="${id}" data-mnf="${key}" inputmode="decimal" autocomplete="off" value="${esc(value)}"></label>`;
const button = (id, act, text) => `<button type="button" class="rtk" id="${id}" data-mny="${act}">${esc(text)}</button>`;

/** Doors and windows by name, "Door to Hall, Window in Kitchen", as in the rest of the tool: the first three, and how many more. */
const named = (rt, ids) => { const a = ids.slice(0, 3).map((id) => rt.openingName(rt.plan.openings.find((o) => o.id === id))).join(", "), n = ids.length - 3; return n > 0 ? say("{a} and {n} more", { a, n }) : a; };
/** Why nothing was done, as a sentence. x: the answer from wall-many.js. bare: only the reason, before anybody has tried. */
export function whyText(rt, x, bare = false) {
  const pl = rt.plan, walls = x.walls.map((id) => say("wall {n}", { n: pl.wallList.findIndex((w) => w.id === id) + 1 })).join(", "), rooms = [...new Set(x.rooms.map((id) => pl.room.find((r) => r.id === id)?.nameLabel || say("a room")))].join(", ");
  if (x.why === "many") return x.limit === "walls" ? say("At most {n} walls.", { n: LIMIT.wallList }) : x.limit === "rooms" ? say("At most {n} rooms.", { n: LIMIT.room }) : say("At most {n} doors and windows.", { n: LIMIT.openings });
  const text = { none: "Mark a wall first.", range: "Write how far in metres.", along: "Other walls hold these walls, so they can only go sideways.", locked: "The length is locked: {a}. Unlock it first.", short: "Too short or turned round: {a}.", opening: "No room in the wall for: {a}.",
    room: "Too small or too narrow: {b}.", open: "A side would have no wall: {b}.", overlap: "The rooms would lie on each other: {b}.", loose: "Would come loose: {a}. Select it too.", cross: "Would go through another wall or end up in another room: {a}.", covers: "Would lie on another wall: {a}.", tight: "Too thick for so small an arc: {a}.", far: "That is outside the drawing." }[x.why];
  return (bare || x.why === "none" || x.why === "range" ? "" : say("Nothing is changed.") + " ") + say(text, { a: x.why === "opening" ? named(rt, x.openings) : walls, b: rooms });
}
/** One change, one step back. text(x): what is said afterwards. */
function change(rt, x, text) {
  if (!x.ok) { rt.drawSide(); rt.notify(whyText(rt, x), true); return false; }
  rt.before(); put(rt, x); if (x.madeWalls) rt.many = new Set(x.madeWalls); rt.after(""); rt.notify(text(x)); return true;
}
export function pick(rt, first = null) {
  const v = rt.selected, own = first || (v && v.type === "wall" ? v.id : null); rt.chooseTools("choose"); rt.many = new Set(own ? [own] : []); rt.manyBy = null; rt.selected = null; rt.drawSide(); rt.draw(); if (first) return;
  focus(rt, "rtmn-done"); rt.notify(say("Tap the walls in the drawing."));
}
export function done(rt) { rt.many = null; rt.drawSide(); rt.draw(); rt.cv?.focus({ preventScroll: true }); rt.notify(say("Nothing selected.")); }
/** t: what was tapped. A door counts as its wall. */
export function mark(rt, t) {
  const o = t && t.type === "opening" && rt.plan.openings.find((x) => x.id === t.id), id = t && t.type === "wall" ? t.id : o && o.wall; if (!id) return rt.modeKey(say("Tap a wall."), true);
  const on = !rt.many.has(id); if (on) rt.many.add(id); else rt.many.delete(id); rt.drawSide(); rt.draw();
  rt.modeKey(say(on ? "Wall {n} is marked." : "Wall {n} is not marked.", { n: rt.plan.wallList.findIndex((x) => x.id === id) + 1 }) + " " + say("Selected walls: {n}", { n: rt.many.size }) + ".", true);
}
/** Ctrl or Cmd and a click: true when it was on a wall. The wall that was selected before is one of them. */
export function tap(rt, x, y) {
  if (rt.tools !== "choose" || rt.krMode || rt.facadePick || rt.floorPart || rt.ulMode) return false; const t = rt.hit(x, y); if (!t || t.type === "room") return false;
  if (!rt.many) { const v = rt.selected; pick(rt, v && v.type === "wall" ? v.id : null); if (v?.type === "wall" && v.id === t.id) { rt.modeKey(say("Selected walls: {n}", { n: 1 }) + ".", true); return true; } if (!v || v.type !== "wall") rt.many = new Set(); }
  mark(rt, t); return true;
}
export function everything(rt, house = false) { if (!rt.many) pick(rt, "-"); rt.many = new Set((house ? rt.plan.wallList : rt.vg()).map((w) => w.id)); rt.drawSide(); rt.draw(); rt.modeKey(say("Selected walls: {n}", { n: rt.many.size }) + ".", true); }

/** The walls [right, down] metres, from a button or the keyboard. */
export function step(rt, by) { return change(rt, move(state(rt), ids(rt), by), (x) => say("Moved: {a}.", { a: count(rt.many.size) }) + (x.followed.length ? " " + say("Walls in line with them went along: {n}.", { n: x.followed.length }) : "")); }
export const begin = (rt) => ({ from: state(rt), ids: ids(rt), by: [0, 0], done: false, why: "" });
/** A finger or the mouse, x and z metres from where it began. It rests on the grid, and stays at the last place that could be drawn. */
export function drag(rt, g, x, z) {
  const c = rt.gridCell(), by = [x, z].map((v) => Math.round(Math.round(v / c) * c * 1000) / 1000); if (by.join() !== g.last) {
    g.last = by.join(); const still = !by[0] && !by[1], r = still ? { ok: true, ...g.from } : move(g.from, g.ids, by);
    if (r.ok) { if (!g.done && !still) { rt.before(); g.done = true; } put(rt, r); g.by = by; g.why = ""; } else g.why = whyText(rt, r); rt.draw();
  }
  rt.modeKey(g.why || say("Moved {a} m right and {b} m down.", { a: number(g.by[0], 2), b: number(g.by[1], 2) }));
}
export function drop(rt, g, cancelled = false) {
  if (!g.done) { rt.draw(); if (g.why) rt.modeKey(g.why, true); return; }
  if (cancelled || (!g.by[0] && !g.by[1])) { put(rt, g.from); rt.hist.pop(); rt.updTools(); rt.drawSide(); rt.draw(); return; }
  rt.after(""); rt.modeKey(say("Moved: {a}.", { a: count(g.ids.length) }) + (g.why ? " " + g.why : ""), true);
}

/** The panel instead of the one for a single wall. */
export function panel(rt) {
  const W = chosen(rt), n = W.length, off = !n, t = same(W, (w) => w.t), locked = n > 0 && W.every((w) => w.locked === true), floors = new Set(rt.plan.wallList.map((w) => w.storey || 0)).size > 1, cell = (dir) => rt.inSteps(say("10 cm {a}", { a: say(dir) }));
  const box = n ? boxOf(state(rt), ids(rt)) : [0, 0, 0, 0], [x, z] = rt.manyBy || [box[2] - box[0], 0];
  return `<legend><b>${esc(say("Selected walls: {n}", { n }))}</b></legend>
    <p class="rthj" id="rtmn-help">${esc(say("Tap a wall to select it, and again to take it away. Drag a selected wall to move them all."))}</p>
    <div class="rtrad">${button("rtmn-all", "all", say("All walls on this floor"))}${floors ? button("rtmn-house", "house", say("All walls in the house")) : ""}${button("rtmn-done", "done", say("Done"))}</div>
    ${off ? "" : `${field("rtmn-t", "t", say("Thickness (cm)"), t == null ? "" : number(t * 100, 0))}${t == null ? `<p class="rthj">${esc(say("The walls have different thickness. Write one for all of them."))}</p>` : ""}
    <div class="rtpar" role="group" aria-label="${esc(say("Move the walls"))}">${[["left", "-1,0"], ["right", "1,0"], ["up", "0,-1"], ["down", "0,1"]].map(([dir, d]) => button("rtmn-" + dir, "go:" + d, cell(dir))).join("")}</div>
    <p class="rthj">${esc(say("Rooms, doors and windows follow. Walls that others hold go sideways only."))}</p>
    <div class="rtpar">${field("rtmn-x", "x", say("To the right (m)"), number(x, 2))}${field("rtmn-z", "z", say("Down (m)"), number(z, 2))}</div>
    <div class="rtrad">${button("rtmn-move", "move", say("Move"))}${button("rtmn-copy", "copy", say("Copy"))}</div>
    <p class="rthj">${esc(say("A minus sign is left or up. Rooms that the walls surround are copied too."))}</p>
    <label class="rtrad" for="rtmn-twin"><input type="checkbox" id="rtmn-twin" data-mnf="twin"${rt.manyTwin ? " checked" : ""}> ${esc(say("Keep the walls and mirror a copy"))}</label>
    <div class="rtrad">${button("rtmn-mx", "mirror:x", say("Mirror left and right"))}${button("rtmn-mz", "mirror:z", say("Mirror up and down"))}</div>
    <div class="rtrad">${button("rtmn-lock", locked ? "free" : "lock", say(locked ? "Unlock the lengths" : "Lock the lengths"))}</div>
    <p class="rthj">${esc(say("A locked length is not changed when something else in the drawing is."))}</p>`}`;
}
/** For one wall: its lock, and the way to several. */
export function wallHtml(w) {
  return `<label class="rtrad" for="rtmn-one" style="display:flex;flex-direction:row;flex-wrap:nowrap;align-items:center;gap:10px;min-height:44px"><input type="checkbox" id="rtmn-one" data-mnf="one" aria-describedby="rtmn-oneh"${w.locked === true ? " checked" : ""}> ${esc(say("Lock the length"))}</label><p class="rthj" id="rtmn-oneh">${esc(say("A locked length is not changed when something else in the drawing is."))}</p>${pickHtml()}`;
}
export const pickHtml = () => `<div class="rtrad">${button("rtmn-pick", "pick", say("Select several walls …"))}</div>`;

export function click(rt, what) {
  const [a, v] = what.split(":"); if (a === "pick") return pick(rt); if (!rt.many) return; if (a === "done") return done(rt); if (a === "all" || a === "house") return everything(rt, a === "house");
  const n = rt.many.size, s = state(rt), list = ids(rt); if (!n) return rt.notify(say("Mark a wall first."), true);
  if (a === "go") return step(rt, v.split(",").map((d) => d * rt.gridCell()));
  if (a === "lock" || a === "free") return change(rt, lock(s, list, a === "lock"), () => say(a === "lock" ? "The length is locked: {a}." : "The length is free: {a}.", { a: count(n) }));
  const made = (x) => (x.madeRooms?.length ? " " + say("New rooms: {n}. Give them a name and an area.", { n: x.madeRooms.length }) : "") + (x.left?.length ? " " + say("Not copied, since a wall stood there: {a}.", { a: named(rt, x.left) }) : "");
  const names = new Set(rt.plan.room.map((r) => r.nameLabel)), more = { most: { walls: LIMIT.wallList, rooms: LIMIT.room, openings: LIMIT.openings }, name: () => { let i = 1; while (names.has(say("Room {n}", { n: i }))) i++; const t = say("Room {n}", { n: i }); names.add(t); return t; } };
  if (a === "mirror") return change(rt, mirror(s, list, { axis: v, copy: !!rt.manyTwin, ...more }), (x) => say(rt.manyTwin ? "{a} copied and mirrored." : "{a} mirrored.", { a: count(n) }) + made(x));
  const by = ["x", "z"].map((k) => { const t = rt.dlg.querySelector("#rtmn-" + k), q = num(t.value); t[Number.isFinite(q) && t.value.trim() ? "removeAttribute" : "setAttribute"]("aria-invalid", "true"); return t.value.trim() ? q : NaN; });
  if (!by.every(Number.isFinite)) return rt.notify(say("Write how far in metres."), true); rt.manyBy = by;
  return a === "move" ? step(rt, by) : a === "copy" ? change(rt, copy(s, list, by, more), (x) => say("{a} copied. The copy is selected.", { a: count(n) }) + made(x)) : undefined;
}
export function others(rt, t) {
  const f = t.dataset.mnf;
  if (f === "one") { const v = rt.selected; if (v?.type !== "wall") return; const x = lock(state(rt), [v.id], t.checked); if (x.ok) { rt.before(); put(rt, x); rt.after(""); rt.notify(say(t.checked ? "The length is locked: {a}." : "The length is free: {a}.", { a: say("wall {n}", { n: rt.plan.wallList.findIndex((w) => w.id === v.id) + 1 }) })); } return; }
  if (!rt.many) return; if (f === "twin") { rt.manyTwin = t.checked; return; }
  if (f === "x" || f === "z") { const [x, z] = ["x", "z"].map((k) => num(rt.dlg.querySelector("#rtmn-" + k).value)); if (Number.isFinite(x) && Number.isFinite(z)) rt.manyBy = [x, z]; return; }
  const v = num(t.value) / 100; if (!(v >= THICK[0] && v <= THICK[1])) { t.setAttribute("aria-invalid", "true"); return rt.notify(say("The thickness must be between 5 and 100 cm."), true); }
  change(rt, thickness(state(rt), ids(rt), v), (x) => say("{a}: {b} cm thick.", { a: count(rt.many.size), b: number(v * 100, 0) }) + (x.near.length ? " " + say("A thicker wall reaches in over: {a}. Move what it covers a little.", { a: named(rt, x.near) }) : ""));
}
