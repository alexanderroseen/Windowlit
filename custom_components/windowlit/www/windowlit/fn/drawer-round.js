/* Round walls and bays in the drawing tool: the handle in the middle of the chosen wall, the fields for its shape, and what is said. The new drawing is counted in bend-wall.js.
   By finger or mouse: drag the round handle beside the middle of the wall. By keyboard: B goes to the field for how far the wall stands out. A bay is three straight walls, from two fields and a button.
   rt = the drawing tool. rt.bayOf: { width, out } as they were written last. */
import { esc, number } from "../overview.js";
import { num } from "./opening-type.js";
import { say } from "./lang.js";
import { LIMIT, inside } from "./planbuild.js";
import { curveOf, on } from "./wall-arc.js";
import { BAY, bay, bend, outOf } from "./bend-wall.js";
import { whyText } from "./drawer-many.js";

// SCALE: the longest line of the scale in the drawing, near and far, in metres or feet
const m2 = (v) => number(v, 2), { abs, hypot, max, min, round, sign } = Math, AWAY = 26, FINE = 150, EVEN = 0.005, SCALE = [1, 5];
const state = (rt) => ({ walls: rt.plan.wallList, rooms: rt.plan.room, openings: rt.plan.openings }), put = (rt, x) => { rt.plan.wallList = x.walls; rt.plan.room = x.rooms; rt.plan.openings = x.openings; };
const wallOf = (rt) => { const v = rt.selected; return v && v.type === "wall" ? rt.plan.wallList.find((w) => w.id === v.id) : null; }, place = (rt, id) => rt.plan.wallList.findIndex((w) => w.id === id) + 1;
export const isRound = (w) => abs(outOf(w).out) >= EVEN;
/** The middle of the wall and its left side, on the way from a to b. */
function middle(w) { const c = curveOf(w), q = on(c, c.length / 2); return { p: q.p, left: [-q.n[0], -q.n[1]] }; }
/** The room beside the middle of the wall. side: 1 on the left, -1 on the right. */
function beside(rt, w, side) { const { p, left } = middle(w), d = side * (w.t / 2 + 0.2), q = [p[0] + left[0] * d, p[1] + left[1] * d]; return rt.plan.room.find((r) => (r.storey || 0) === (w.storey || 0) && inside(q, r.p)); }
/** Where a wall that is straight goes first: out of the house when only one side has a room. */
function sideOf(rt, w) { const { out } = outOf(w); if (abs(out) >= EVEN) return sign(out); if (rt.bendSide?.id === w.id) return rt.bendSide.side; return beside(rt, w, 1) && !beside(rt, w, -1) ? -1 : 1; }

/** Why it was not done, as a sentence: what wall-many.js knows, and what only a round wall can say no to. bare: without "Nothing is changed.". */
export function why(rt, x, bare = false) {
  const walls = x.walls.map((id) => say("wall {n}", { n: place(rt, id) })).join(", "), own = { loose: "Another wall ends on this one and cannot follow: {a}. Move that wall first.", deep: "It can stand out {b} m at the most, which is half a circle.",
    width: x.least ? "A bay stands out at least {b} m." : "A bay is from 1.2 m wide and as wide as the wall at the most: {b} m." }[x.why];
  return own ? (bare ? "" : say("Nothing is changed.") + " ") + say(own, { a: walls, b: m2(x.least ?? x.most ?? 0) }) : whyText(rt, x, bare);
}
/** "4.41 m · 0.80 m deep" for the drawing. */
export const label = (rt, w) => { const { out } = outOf(w); return `${m2(rt.lengthM(w))} m${abs(out) >= EVEN ? " · " + say("{a} m deep", { a: m2(abs(out)) }) : ""}`; };
/** What stands where the length goes to the middle of other walls: a round wall is measured along itself. */
export function lengthText(w) { const c = curveOf(w); return say("{a} m along the wall. Straight between its ends it is {b} m.", { a: m2(c.length), b: m2(c.chord) }); }
const told = (rt, id) => { const w = rt.plan.wallList.find((x) => x.id === id), { out } = outOf(w); return abs(out) < EVEN ? say("Wall {n} is straight, {a} m.", { n: place(rt, id), a: m2(rt.lengthM(w)) }) : say("Wall {n} is round: {a} m along the wall, {b} m deep.", { n: place(rt, id), a: m2(rt.lengthM(w)), b: m2(abs(out)) }); };

// ---- the handle
/** In the drawing, and not on the scale or the arrow to the north. */
function clear(rt, [x, y]) { const { w, h } = rt.size(), s = rt.view.s; return x > 16 && y > 16 && x < w - 16 && y < h - 16 && !(y > h - 48 && x < 82 + SCALE[s >= 40 ? 0 : 1] * s) && !(x > w - 80 && y < 82); }
/** Where the handle is on the screen, on the other side of the wall when there is no room for it on the first: { at, from: the middle of the wall }, or null when no single wall is chosen or it is too short to have one. */
export function knob(rt) {
  if (rt.tools !== "choose" || rt.many || rt.krMode || rt.ulMode || rt.facadePick || rt.floorPart || !rt.view) return null; const w = wallOf(rt); if (!w || !rt.turnedOn(w) || curveOf(w).chord * rt.view.s < 48) return null;
  const { p, left } = middle(w), [x, y] = rt.toSk(p), side = rt.bending || sideOf(rt, w), at = (k) => { const d = k * (max(3, w.t * rt.view.s) / 2 + AWAY); return [x + left[0] * d, y + left[1] * d]; }, free = clear(rt, at(side)) || !clear(rt, at(-side)) ? side : -side;
  return { at: at(rt.bending ? side : free), from: [x, y], side: free };
}
export function grab(rt, x, y) { const k = knob(rt); return !!k && hypot(k.at[0] - x, k.at[1] - y) < (rt.finger ? 22 : 14); }
export function begin(rt) { const w = wallOf(rt), { out, most } = outOf(w); rt.bending = knob(rt)?.side;   /* it stays on its side while it is pulled */ return { id: w.id, from: state(rt), left: middle(w).left, out, most, now: out, done: false, why: "" }; }
/** What a finger rests on: 5 cm, and 1 cm when the drawing is close. In feet 3 inches, and one. */
const step = (rt) => { const c = rt.gridCell(), feet = abs(c - 0.1) > 1e-9; return rt.view.s >= FINE ? (feet ? c / 6 : c / 10) : c / 2; };
/** x and z: metres from where the finger took hold. The wall stays in the last shape that could be drawn. */
export function drag(rt, g, x, z) {
  const c = step(rt), v = g.out + x * g.left[0] + z * g.left[1], to = max(-g.most, min(g.most, abs(v) >= g.most ? v : round(v / c) * c)); if (to !== g.last) {
    g.last = to; const still = abs(to - g.out) < 1e-9, r = still ? { ok: true, ...g.from } : bend(g.from, g.id, to);
    if (r.ok) { if (!g.done && !still) { rt.before(); g.done = true; } put(rt, r); g.now = to; g.why = ""; } else g.why = why(rt, r); rt.draw();
  }
  rt.modeKey(g.why || told(rt, g.id));
}
export function drop(rt, g, cancelled = false) {
  rt.bending = null;
  if (!g.done) { rt.draw(); if (g.why) rt.modeKey(g.why, true); else if (!cancelled) rt.modeKey(say("Drag the round handle to bend the wall."), true); return; }
  if (cancelled || abs(g.now - g.out) < 1e-9) { put(rt, g.from); rt.hist.pop(); rt.updTools(); rt.drawSide(); rt.draw(); return; }
  rt.after(""); rt.modeKey(told(rt, g.id) + (g.why ? " " + g.why : ""), true);
}
/** The handle, with a line to the wall. Gives the box that it takes, so that no measure is written there. */
export function draw(rt, x, RF) {
  const k = knob(rt); if (!k) return null; const [a, b] = k.at; x.strokeStyle = RF.current; x.lineWidth = 1.5; x.setLineDash([2, 3]); x.beginPath(); x.moveTo(...k.from); x.lineTo(a, b); x.stroke(); x.setLineDash([]);
  x.fillStyle = RF.dark; x.lineWidth = 2; x.beginPath(); x.arc(a, b, 9, 0, 7); x.fill(); x.stroke(); x.beginPath(); x.arc(a, b + 5, 6, 3.6, 5.8); x.stroke(); return [a - 12, b - 12, a + 12, b + 12];
}

// ---- the panel
const field = (id, key, text, value, more = "") => `<label for="${id}">${esc(text)}<input id="${id}" data-rnd="${key}" inputmode="decimal" autocomplete="off" value="${esc(value)}"${more}></label>`;
const button = (id, act, text, more = "") => `<button type="button" class="rtk" id="${id}" data-rnd="${act}"${more}>${esc(text)}</button>`;
/** The two ways a wall can go, by the room that is there: [left, right]. */
function ways(rt, w) {
  const R = [beside(rt, w, 1), beside(rt, w, -1)], name = (r) => say("Into {a}", { a: r.nameLabel ? say(r.nameLabel) : say("the room") }), { left } = middle(w);
  const dir = (k) => say(abs(left[0]) > abs(left[1]) ? (left[0] * k > 0 ? "To the right" : "To the left") : left[1] * k > 0 ? "Downwards" : "Upwards");
  return R.map((r, i) => (r && r !== R[1 - i] ? name(r) : R[1 - i] && !r ? say("Outwards") : dir(i ? -1 : 1)));
}
export function html(rt, w) {
  const { out, most } = outOf(w), side = sideOf(rt, w), L = curveOf(w).chord, b = rt.bayOf || {}, wide = b.width != null && b.width <= L ? b.width : L, [l, r] = ways(rt, w), bent = abs(out) >= EVEN;
  return `<details class="rtlv" id="rtrnd"${rt.fold("wallshape", bent)}><summary>${esc(say("Shape of the wall"))}<small>${esc(bent ? say("Round, {a} m deep", { a: m2(abs(out)) }) : say("Straight"))}</small></summary><div class="rtfas">
    <div class="rtpar">${field("rtrnd-out", "out", say("How far it stands out (m)"), m2(abs(out)), ' aria-describedby="rtrnd-h"')}<label for="rtrnd-side">${esc(say("Which way"))}<select id="rtrnd-side" data-rnd="side">${[[1, l], [-1, r]].map(([k, t]) => `<option value="${k}"${k === side ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></label></div>
    <p class="rthj" id="rtrnd-h">${esc(say("In the middle of the wall. 0 is a straight wall, and {a} m is half a circle. Or drag the round handle in the drawing.", { a: m2(most) }))} <span class="rtmus">${esc(say("The key B comes here."))}</span></p>
    <div class="rtrad">${button("rtrnd-half", "half", say("Half a circle"))}${bent ? button("rtrnd-flat", "flat", say("Straight wall")) : ""}</div>
    <div class="rtpar">${field("rtrnd-wide", "wide", say("Width of the bay (m)"), m2(wide))}${field("rtrnd-deep", "deep", say("Depth of the bay (m)"), m2(b.out ?? BAY.usual))}</div>
    <div class="rtrad">${button("rtrnd-bay", "bay", say("Make a bay"), ' aria-describedby="rtrnd-b"')}</div>
    <p class="rthj" id="rtrnd-b">${esc(say("A bay is three straight walls in the middle of this one. It goes the way that is chosen above."))}</p></div></details>`;
}
const focus = (rt, id) => { const e = rt.dlg.querySelector("#" + id); if (e) e.focus({ preventScroll: true }); return !!e; };
/** One change, one step back. */
function change(rt, x, text) { if (!x.ok) { rt.drawSide(); rt.notify(why(rt, x), true); return false; } rt.before(); put(rt, x); rt.after(""); rt.notify(text(x)); return true; }
const went = (x) => (x.followed?.length ? " " + say("Walls that end on it followed: {n}.", { n: x.followed.length }) : "");
function bendTo(rt, w, out) { if (abs(out - outOf(w).out) < 1e-4) return rt.drawSide(); return change(rt, bend(state(rt), w.id, out), (x) => told(rt, w.id) + went(x)); }
export function click(rt, what) {
  const w = wallOf(rt); if (!w) return; const { out, most } = outOf(w), side = sideOf(rt, w);
  if (what === "half") { bendTo(rt, w, side * most); return void focus(rt, "rtrnd-half"); }
  if (what === "flat") { rt.bendSide = { id: w.id, side }; bendTo(rt, w, 0); return void focus(rt, "rtrnd-out"); }
  if (what !== "bay") return; const [a, b] = ["rtrnd-wide", "rtrnd-deep"].map((id) => { const t = rt.dlg.querySelector("#" + id), v = t.value.trim() ? num(t.value) : NaN; t[Number.isFinite(v) && v > 0 ? "removeAttribute" : "setAttribute"]("aria-invalid", "true"); return v; });
  if (!(a > 0 && b > 0)) return rt.notify(say("Enter the width and the depth of the bay in metres."), true); const L = curveOf(w).chord; rt.bayOf = { width: abs(a - L) < 0.006 ? null : a, out: b };
  change(rt, bay(state(rt), w.id, { out: side * b, width: rt.bayOf.width, most: LIMIT.wallList }), (x) => { for (const l of Object.values(rt.cameWith || {})) if (l.includes(w.id)) l.push(...x.made); return say("The wall has a bay, {a} m wide and {b} m deep. The wall in front is selected.", { a: m2(a), b: m2(b) }); });
  focus(rt, "rtrnd-bay");
}
export function others(rt, t) {
  const w = wallOf(rt), f = t.dataset.rnd; if (!w) return; const { out } = outOf(w);
  if (f === "side") { const side = Number(t.value) === -1 ? -1 : 1; rt.bendSide = { id: w.id, side }; if (abs(out) >= EVEN) bendTo(rt, w, side * abs(out)); else rt.draw(); return; }
  if (f === "wide" || f === "deep") { const v = num(t.value); if (Number.isFinite(v) && v > 0) { t.removeAttribute("aria-invalid"); rt.bayOf = { ...rt.bayOf, [f === "wide" ? "width" : "out"]: v }; } return; }
  const v = t.value.trim() ? num(t.value) : NaN; if (!Number.isFinite(v)) { t.setAttribute("aria-invalid", "true"); return rt.notify(say("Write how far in metres."), true); }
  bendTo(rt, w, sideOf(rt, w) * v);   // less than 0 is the other way
}
/** The key B. */
export function key(rt) {
  if (rt.many || !wallOf(rt)) return rt.modeKey(say("Select a wall first, and press B to bend it."), true);
  const d = rt.dlg.querySelector("#rtrnd"); if (d) { d.open = true; (rt.folds ||= {}).wallshape = true; } const e = rt.dlg.querySelector("#rtrnd-out"); if (e) { e.focus(); e.select?.(); }
}
