/* The drawing tool says and shows more: what Undo and Redo changed (plan-diff.js), marks where a door hits something or a passage is too narrow (clash-marks.js), and which measures of doors, windows and ceilings are guesses (opening-source.js).
   rt = the drawing tool. The counting is in those files; here is what has to do with the page. */
import { flat } from "./wall-arc.js";
import { esc, number } from "../overview.js";
import { CLASHES, holds, markAt, source, texts } from "./clash-marks.js";
import { drawingItems } from "./drawer-clearance.js";
import { OPENING_NAME } from "./drawer-openings.js";
import { sameHouse, waiting } from "./plan-furniture.js";
import { difference } from "./plan-diff.js";
import { ceilingGuessed, ceilingKnown, guessed, left, noted } from "./opening-source.js";
import { bodyOf } from "./planbuild.js";
import { say } from "./lang.js";

// ---------- what was undone ----------
const same = (a, b) => (a?.type || "") === (b?.type || "") && (a?.id ?? "") === (b?.id ?? ""), listOf = (plan, type) => (type === "wall" ? plan.wallList : type === "room" ? plan.room : plan.openings) || [];
const there = (plan, x) => !!x && listOf(plan, x.type).some((y) => y.id === x.id);
/** What has the keyboard, so that it can be found again when the panel is written anew. */
function holder(rt) { const e = rt.k.shadowRoot?.activeElement; return e && e !== rt.cv && rt.dlg.contains(e) ? { e, tag: e.tagName, id: e.id, data: { ...e.dataset }, inPanel: !!e.closest?.(".rtval") } : null; }
function giveBack(rt, h, moved) {
  if (!h) return; const now = rt.k.shadowRoot?.activeElement; if (h.e.isConnected && now === h.e && !(h.inPanel && moved)) return;
  // The same field of another wall is not the same thing: then the drawing has the keyboard, with what was changed chosen in it.
  const like = (e) => e.tagName === h.tag && e.id === h.id && Object.entries(h.data).every(([k, v]) => e.dataset[k] === v) && (h.id || Object.keys(h.data).length), next = h.inPanel && moved ? null : h.e.isConnected ? h.e : [...rt.dlg.querySelectorAll(h.tag)].find(like);
  (next || rt.cv || rt.dlg.querySelector("#rth"))?.focus?.({ preventScroll: true });
}
/** What is different from drawing a to drawing b, in words (plan-diff.js). Both are texts or drawings. */
export function toldOf(rt, a, b) {
  const whole = (x) => (typeof x === "string" ? { ...rt.plan, ...JSON.parse(x) } : x), named = (plan, o) => rt.openingName.call(Object.create(rt, { plan: { value: plan } }), o);
  try { return difference(whole(a), whole(b), { nameOf: named, kindOf: (o) => say(o.passage ? "Passage" : OPENING_NAME[o.type]), areaOf: (id) => rt.homeAreas?.()?.[id]?.name }); }
  catch (e) { rt.k._error("what was changed", e); return null; }   // the step is taken all the same
}
/** After a step back or forward: says what it was, chooses it and shows it. left: the drawing before the step, as text. back: it was Undo. The step is told as it was made, also when it is taken back. */
export function stepped(rt, before, back) {
  const d = back ? toldOf(rt, rt.plan, before) : toldOf(rt, before, rt.plan);
  const held = holder(rt), was = rt.selectedWas || null, at = (d?.at || []).filter((x) => there(rt.plan, x)), first = at.find((x) => x.storey === rt.storey) || at[0]; rt.selectedWas = null;
  if (first && !rt.many && !rt.facadePick) { if (first.storey !== rt.storey && first.storey < (rt.plan.storeys || 1)) { rt.storey = first.storey; rt.chain = null; rt.ulCancel?.(); } rt.selected = { type: first.type, id: first.id }; inSight(rt, first); }
  else if (!rt.many && !d?.at.length && there(rt.plan, was)) rt.selected = was;   // nothing that can be chosen, as the roof: what was chosen still is
  rt.after(d ? say(back ? "Undone: {a}." : "Redone: {a}.", { a: d.text }) : back ? "Undone." : "Redone."); giveBack(rt, held, !same(was, rt.selected));
}
/** Moves the drawing only when what was changed is outside the screen. */
function inSight(rt, x) {
  if (!rt.view || !rt.cv?.getBoundingClientRect) return; const s = rt.size(), y = listOf(rt.plan, x.type).find((q) => q.id === x.id), w = x.type === "opening" ? rt.plan.wallList.find((q) => q.id === y.wall) : y, P = w && (w.p || flat(w).flatMap((q) => [q.a, q.b])); if (!P || !s.w) return;
  if (P.some((p) => { const [a, b] = rt.toSk(p); return a >= 0 && b >= 0 && a <= s.w && b <= s.h; })) return; [rt.view.cx, rt.view.cz] = [0, 1].map((k) => (Math.min(...P.map((p) => p[k])) + Math.max(...P.map((p) => p[k]))) / 2);
}
/** A field in the tab Rooms: what it is called, and what was written. x: { from, to }. */
export function fieldText(el, x) {
  const shown = (v) => (el.tagName === "SELECT" ? [...el.options].find((o) => o.value === v)?.textContent : v) || say("nothing"), name = (el.getAttribute("aria-label") || el.labels?.[0]?.querySelector(".rtlab")?.textContent || el.labels?.[0]?.firstChild?.textContent || "").trim();
  return name ? say("{a} from {b} to {c}", { a: name, b: shown(x.from), c: shown(x.to) }) : say("{a} to {b}", { a: shown(x.from), b: shown(x.to) });
}

// ---------- marks ----------
let kit = null, coming = null;
/** What plan-review.js asks about the furniture, or null as long as the catalogue has not come, or when there is none. again: when it has come. */
export function clashOf(rt, again) {
  const own = rt.k._fmStorage, from = rt.newFurniture, list = from?.list; if (!list?.length && !from?.own && !rt.plan.items && !rt.k._data?.planItems && !Object.keys(own || {}).length) return null;
  if (!kit) { if (!rt.waitsForKit) { rt.waitsForKit = true; (coming ||= import("./kit.js").then(async (m) => { await m.types(); kit = m; })).then(() => { rt.waitsForKit = false; if (rt.dlg?.open) again(); }).catch((e) => { coming = null; rt.waitsForKit = false; rt.k._error("clearance", e); }); } return null; }
  const layer = kit.normLayer(own); return source((p) => drawingItems(p, { ...layer, ...waiting(p, from, { ...p.items, ...layer }) }, rt.k._data).concat(list && sameHouse(p, from) ? list : []), kit.TYPES);   // what came with a file is not saved yet, and is in the way all the same
}
/** While the drawing is drawn: the marks of this floor among the other texts. */
export function marks(rt, label) {
  rt.markSpots = []; if (!rt.marks?.length || rt.krMode || rt.facadePick || rt.many) return;
  for (const t of texts(rt.marks, rt.plan, rt.storey, (p) => rt.toSk(p), (row, x, y) => rt.markSpots.push({ row, x, y }))) label.add({ ...t, draw: (c, a, b) => t.draw(c, a, b, rt.reviewAt?.key === t.row.key) });
}
/** The place of the row that is shown is drawn only as long as the drawing is the one it was counted for. */
export const stands = (rt, row) => !CLASHES.has(row.sort) || holds(row, rt.plan);
/** A finger, the mouse or the cursor of the keyboard on a mark: the advice is shown, and once more goes back. True when there was one. */
export function tap(rt, x, y) {
  const row = markAt(rt.markSpots, x, y, rt.finger); if (!row) return false; const on = rt.reviewAt?.key !== row.key;
  import("./plan-review-view.js").then((v) => {
    if (on) (rt.folds ||= {}).review = true; v.show(rt, row); v.check(rt); rt.modeKey(on ? row.text + " " + say("Tap the mark again, or press Escape, to go back.") : say("Back where you were."), true);
    const side = on && rt.dlg.querySelector(".rtsida"), at = side && rt.reviewBox?.querySelector?.('[aria-pressed="true"]'); if (at?.getBoundingClientRect) side.scrollTop += at.getBoundingClientRect().top - side.getBoundingClientRect().top - 8;   // only the panel: the drawing stays where it is
  }).catch((e) => rt.k._error("a mark in the drawing", e)); return true;
}
/** Where one was before the first place was shown: the floor, the zoom and what was chosen. */
export function remember(rt) { if (rt.reviewWas?.plan !== rt.plan) rt.reviewWas = { plan: rt.plan, view: rt.view && { ...rt.view }, storey: rt.storey, selected: rt.selected && { ...rt.selected } }; }
export function goBack(rt) {
  const w = rt.reviewWas; rt.reviewAt = rt.reviewWas = null; if (w?.plan !== rt.plan) return rt.draw();
  if (w.storey !== rt.storey && w.storey < (rt.plan.storeys || 1)) rt.swapStorey(w.storey); if (w.view && rt.view) Object.assign(rt.view, w.view); if (!same(w.selected, rt.selected)) { rt.selected = there(rt.plan, w.selected) ? w.selected : null; rt.drawSide(); } rt.draw();
}

// ---------- guesses ----------
const NAMES = { width: () => say("the width"), height: () => say("the height"), sill: () => say("the sill"), pos: () => say("the place in the wall") };
const button = (what, id) => `<button type="button" class="rtk" id="rt-${what}" data-rt="${what}" data-id="${esc(id)}">${esc(say("It is right"))}</button>`, line = (t) => `<p class="rthj"><span aria-hidden="true">≈ </span>${esc(t)}</p>`;
/** Before a measure in the drawing, and after the size in a list. */
export const sign = (o, what) => (guessed(o).includes(what) ? "≈ " : "");
export const words = (o) => (guessed(o).some((k) => k !== "pos") ? ", " + say("guessed size") : "");
/** Under the fields of a chosen door or window. */
export function openingHtml(o) { const G = guessed(o); return G.length ? line(say("Guessed: {a}. Measure it and write it here, or say that it is right.", { a: G.map((k) => NAMES[k]()).join(", ") })) + button("sureopening", o.id) : ""; }
export const ceilingHtml = (k) => (ceilingGuessed(k) ? line(say("The ceiling height is a guess. Measure from floor to ceiling and write it here, or say that it is right.")) + button("sureceiling", k.id) : "");
/** The line under the field for the whole house, which is not written anew after every change. */
export function ceilingLine(rt) { const e = rt.dlg?.querySelector(".rtceil"), t = ceilingHtml(rt.plan.bodyList?.[0]); if (e && e._html !== t) e.innerHTML = e._html = t; }
export function ceilingSure(plan, k = plan.bodyList?.[0]) { if (ceilingGuessed(k)) plan.bodyList = plan.bodyList.map((x) => (x === k ? ceilingKnown(k) : x)); }
export { noted };
/** One of the two buttons. false: it is another one. */
export function sure(rt, b) {
  const what = b.dataset.rt, id = b.dataset.id; if (what !== "sureopening" && what !== "sureceiling") return false; const p = rt.plan; rt.before();
  if (what === "sureopening") p.openings = p.openings.map((o) => (o.id === id ? noted(o) : o)); else ceilingSure(p, bodyOf(p, { body: id }));
  rt.after(""); rt.notify(say("Noted. It is no longer a guess.")); rt.dlg.querySelector(what === "sureopening" ? "#rtob" : id === "k1" ? "#rtth" : "#rtkh")?.focus?.({ preventScroll: true }); return true;
}
/** In the measuring guide, after what is said about the rooms. */
export function leftText(plan) {
  const L = left(plan); if (!L) return ""; return [L.doors ? say("Doors with a guessed measure: {n}.", { n: number(L.doors, 0) }) : "", L.windows ? say("Windows with a guessed measure: {n}.", { n: number(L.windows, 0) }) : "", L.ceilings ? say("The ceiling height is a guess.") : ""].filter(Boolean).join(" ");
}
export const allKnown = (plan) => !left(plan)?.all;
