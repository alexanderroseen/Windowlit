/* The list Check the drawing in the drawing tool: what plan-review.js finds, with a button that shows the place, and one that puts it right. One step in the history, so Undo takes it back.
   check(rt, host) is called when the side panel is drawn again. rt = the drawing tool, host = the place in the panel. */
import { review, mend } from "./plan-review.js";
import { whyText } from "./drawer-many.js";
import { alongText } from "./drawer-known.js";
import { CLASHES } from "./clash-marks.js";
import { detail, mark as markClash, measure } from "./drawer-clearance.js";
import { clashOf, goBack, remember } from "./drawer-told.js";
import { itemsOf, thingsIn } from "./drawer-stays.js";
import { say } from "./lang.js";

const SURE = { sure: "Has to be put right", likely: "Probably a mistake", maybe: "Perhaps meant" }, FEW = 3, CLOSE = 60;
/** What is about Home Assistant and not about a place in the drawing. A home has many of them until its rooms are linked. */
const HOME = new Set(["noarea", "noroom", "unplaced", "gone"]);
const homeOf = (rt) => ({ hass: rt.k._hassLive || rt.k._hass, placed: Object.keys(rt.k._lampPos || {}), things: rt.plan.kept?.left ? thingsIn(rt) : null, nameOf: (o) => rt.openingName(o), clash: clashOf(rt, () => check(rt)) });
/** The furniture is kept beside the drawing. It is looked at here and changed under Furnish. */
const planOf = (rt) => ({ ...rt.plan, items: itemsOf(rt) });

/** Does what a row offers. True when the drawing is another one. */
export function answer(rt, row, choice) {
  const x = mend(planOf(rt), homeOf(rt), row.key, choice);
  if (!x.ok) { rt.notify(x.why === "locked" ? whyText(rt, x) : say(x.why === "worse" ? "Not done: something else in the drawing would be wrong then. Change it by hand." : "Not done: the drawing has changed since. The list is new."), true); check(rt); return false; }
  rt.before(); const { items, ...next } = x.plan; for (const k of ["wallList", "room", "openings", "lines", "tree"]) if (next[k]) rt.plan[k] = next[k]; rt.plan.kept = next.kept || null; rt.selected = null; rt.reviewAt = rt.reviewWas = null;
  rt.after(""); const n = x.fresh.length; rt.notify(choice === "fine" ? say("Not shown again. Undo brings it back.") : [say("Done. Undo brings it back."), x.follows.rooms.length + x.follows.openings.length ? alongText(rt, x) : ""].filter(Boolean).join(" ") + (n ? " " + say("New in the list: {n}.", { n }) : "")); return true;
}
/** Shows where it is: the right floor, the place in the middle, near enough for a gap of some centimetres, and a ring round it. */
export function show(rt, row) {
  if (rt.reviewAt?.key === row.key) return goBack(rt); if (row.at) { rt.r3Aside?.(); remember(rt); } rt.reviewAt = row; if (!row.at) return rt.draw(); if (row.storey !== rt.storey) rt.swapStorey(row.storey); rt.reviewAt = row; if (rt.view) { [rt.view.cx, rt.view.cz] = row.at; rt.view.s = Math.max(rt.view.s, CLOSE); } rt.draw();
}
/** The ring in the drawing, light and dark so that it is seen on any ground. x: the canvas, toSk: from metres to the canvas. */
export function mark(row, x, toSk) {
  if (row.hit) return markClash(row.hit, x, toSk);
  if (!row.at) return; const [u, v] = toSk(row.at); x.save();
  for (const [colour, width] of [["#fff", 7], ["#101820", 3]]) { x.strokeStyle = colour; x.lineWidth = width; x.beginPath(); x.arc(u, v, 22, 0, 7); if (row.line) { const [a, b] = row.line.map(toSk); x.moveTo(...a); x.lineTo(...b); } x.stroke(); }
  x.restore();
}

export function check(rt, host = rt.reviewBox) {
  if (!host?.ownerDocument) return; rt.reviewBox = host; const about = homeOf(rt), rows = rt.plan.wallList.length || rt.plan.room.length ? review(planOf(rt), about, { all: true }) : [], open = rows.filter((r) => !r.meant), meant = rows.length - open.length;
  if (rt.reviewAt && !open.some((r) => r.key === rt.reviewAt.key)) rt.reviewAt = rt.reviewWas = null; rt.markReview = mark; const had = (rt.marks || []).map((r) => r.key + r.seen).join(), marks = open.filter((r) => CLASHES.has(r.sort)); rt.marks = marks; if (had !== marks.map((r) => r.key + r.seen).join()) rt.draw(); host.hidden = !rows.length; const active = rt.k.shadowRoot?.activeElement, held = !!active && host.contains(active), was = held ? { ...active.dataset } : {}, doc = host.ownerDocument; host.replaceChildren(); if (!rows.length) return;
  const make = (into, tag, text, more = {}) => { const e = doc.createElement(tag); if (text) e.textContent = text; Object.assign(e, more); into.append(e); return e; };
  const button = (into, text, does, about) => { const b = make(into, "button", text, { type: "button", className: "rtk", onclick: (e) => { e.stopPropagation(); does(); } }); b.style.cssText = "max-width:100%;white-space:normal;overflow-wrap:anywhere;text-align:start;padding:6px 12px"; if (about) b.setAttribute("aria-label", `${text}: ${about}`); return b; };
  const all = make(host, "details", "", { className: "rtlv", open: !!rt.folds?.review }); all.dataset.fall = "review"; const head = make(all, "summary", say("Check the drawing")); make(head, "small", open.length ? String(open.length) : say("Nothing to put right")); const list = make(all, "div", "", { className: "rtfas" });
  const drawn = open.filter((r) => !HOME.has(r.sort)), linked = open.filter((r) => HOME.has(r.sort)), apart = linked.length > FEW; let n = 0;
  /** One field for each degree of certainty, with its rows. */
  const rowsIn = (into, rows) => { for (const sure of Object.keys(SURE)) { const some = rows.filter((r) => r.sure === sure); if (!some.length) continue; const field = make(into, "fieldset", ""); make(field, "legend", say(SURE[sure])); some.forEach((r, i) => rowIn(field, r, i > 0)); } };
  const rowIn = (into, r, line) => {
    const field = make(into, "div", ""), at = String(n++), clash = CLASHES.has(r.sort), own = clash || !r.items.length || !(r.items[0] in (planOf(rt).items || {})), choices = r.choices.filter((c) => c.id !== r.fix?.id && (own || c.id === "fine")), ways = choices.filter((c) => c.id !== "fine" && c.id !== "none"), last = choices.filter((c) => !ways.includes(c));
    field.style.cssText = `display:grid;gap:8px;min-width:0${line ? ";border-top:1px solid var(--sg-linje);padding-top:12px;margin-top:4px" : ""}`; field.setAttribute("role", "group"); field.setAttribute("aria-label", r.text);
    const keep = (e, what) => { e.dataset.row = r.key; e.dataset.at = at; e.dataset.what = what; return e; };
    if (r.at) keep(button(field, r.text, () => { show(rt, r); check(rt); }), "show").setAttribute("aria-pressed", String(rt.reviewAt?.key === r.key)); else make(field, "p", r.text);
    if (r.hit && rt.reviewAt?.key === r.key) { const p = make(field, "div", ""); p.innerHTML = detail(r.hit, rt.plan, about.clash.items(planOf(rt))); p.append(measure(r.hit)); keep(button(field, say("Back where I was"), () => { goBack(rt); check(rt); }), "back"); }
    if (!own || (clash && r.items.length)) make(field, "p", say(clash ? "The furniture is moved under Furnish." : "Change it under Furnish."), { className: "rthj" }); const row = make(field, "div", "", { className: "rtrad" });
    if (r.fix) keep(button(row, r.fix.text, () => answer(rt, r, r.fix.id), r.text), "fix");
    if (ways.length > FEW) { const s = keep(make(row, "select", ""), "choose"); s.setAttribute("aria-label", r.text); make(s, "option", say("Choose …"), { value: "" }); for (const c of ways) make(s, "option", c.text, { value: c.id }); s.onchange = (e) => { e.stopPropagation(); if (s.value) answer(rt, r, s.value); }; } else for (const c of ways) keep(button(row, c.text, () => answer(rt, r, c.id), r.text), c.id);
    for (const c of last) keep(button(row, c.text, () => answer(rt, r, c.id), r.text), c.id);
  };
  rowsIn(list, apart ? drawn : open);
  if (apart) {
    const more = make(list, "details", "", { className: "rtlv", open: !!rt.folds?.reviewHome }); more.dataset.fall = "reviewHome"; const title = make(more, "summary", say("Areas and devices")); make(title, "small", String(linked.length)); rowsIn(make(more, "div", "", { className: "rtfas" }), linked);
  }
  if (meant) button(list, say(meant === 1 ? "Ask again about the one that is meant" : "Ask again about the {n} that are meant", { n: meant }), () => { rt.before(); const { meant: _, ...kept } = rt.plan.kept || {}; rt.plan.kept = Object.keys(kept).length ? kept : null; rt.after(""); });
  if (!held) return;
  // The same button when it is still there, else the row that came in its place: the next one to look at.
  const fields = host.querySelectorAll ? [...host.querySelectorAll("[data-row]")] : [], next = fields.find((e) => e.dataset.row === was.row && e.dataset.what === was.what) || fields.find((e) => was.at != null && Number(e.dataset.at) >= Number(was.at) && !e.closest("details:not([open])")); (next || head).focus({ preventScroll: next?.dataset.row === was.row });
}
