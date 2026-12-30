/* The list Check the drawing in the drawing tool: what plan-review.js finds, with a button that shows the place, and one that puts it right. One step in the history, so Undo takes it back.
   check(rt, host) is called when the side panel is drawn again. rt = the drawing tool, host = the place in the panel. */
import { review, mend } from "./plan-review.js";
import { say } from "./lang.js";

const SURE = { sure: "Has to be put right", likely: "Probably a mistake", maybe: "Perhaps meant" }, FEW = 3;
const homeOf = (rt) => ({ hass: rt.k._hassLive || rt.k._hass, placed: Object.keys(rt.k._lampPos || {}), nameOf: (o) => rt.openingName(o) });
/** The furniture is kept beside the drawing. It is looked at here and changed under Furnish. */
const planOf = (rt) => ({ ...rt.plan, items: { ...(rt.k._data?.planItems || rt.plan.items), ...rt.k._fmStorage } });

/** Does what a row offers. True when the drawing is another one. */
export function answer(rt, row, choice) {
  const x = mend(planOf(rt), homeOf(rt), row.key, choice);
  if (!x.ok) { rt.notify(say(x.why === "worse" ? "Not done: something else in the drawing would be wrong then. Change it by hand." : "Not done: the drawing has changed since. The list is new."), true); check(rt); return false; }
  rt.before(); const { items, ...next } = x.plan; for (const k of ["wallList", "room", "openings", "lines", "tree"]) if (next[k]) rt.plan[k] = next[k]; rt.plan.kept = next.kept || null; rt.selected = null; rt.reviewAt = null;
  rt.after(""); const n = x.fresh.length; rt.notify(choice === "fine" ? say("Not shown again. Undo brings it back.") : say("Done. Undo brings it back.") + (n ? " " + say("New in the list: {n}.", { n }) : "")); return true;
}
/** Shows where it is: the right floor, the place in the middle and a ring round it. */
export function show(rt, row) {
  const same = rt.reviewAt?.key === row.key; rt.reviewAt = same ? null : row; if (same || !row.at) return rt.draw(); if (row.storey !== rt.storey) rt.swapStorey(row.storey); rt.reviewAt = row; if (rt.view) [rt.view.cx, rt.view.cz] = row.at; rt.draw();
}
/** The ring in the drawing, light and dark so that it is seen on any ground. x: the canvas, toSk: from metres to the canvas. */
export function mark(row, x, toSk) {
  if (!row.at) return; const [u, v] = toSk(row.at); x.save();
  for (const [colour, width] of [["#fff", 7], ["#101820", 3]]) { x.strokeStyle = colour; x.lineWidth = width; x.beginPath(); x.arc(u, v, 22, 0, 7); if (row.line) { const [a, b] = row.line.map(toSk); x.moveTo(...a); x.lineTo(...b); } x.stroke(); }
  x.restore();
}

export function check(rt, host = rt.reviewBox) {
  if (!host?.ownerDocument) return; rt.reviewBox = host; const rows = rt.plan.wallList.length || rt.plan.room.length ? review(planOf(rt), homeOf(rt), { all: true }) : [], open = rows.filter((r) => !r.meant), meant = rows.length - open.length;
  if (rt.reviewAt && !open.some((r) => r.key === rt.reviewAt.key)) rt.reviewAt = null; rt.markReview = mark; host.hidden = !rows.length; const active = rt.k.shadowRoot?.activeElement, held = !!active && host.contains(active), doc = host.ownerDocument; host.replaceChildren(); if (!rows.length) return;
  const make = (into, tag, text, more = {}) => { const e = doc.createElement(tag); if (text) e.textContent = text; Object.assign(e, more); into.append(e); return e; };
  const button = (into, text, does, about) => { const b = make(into, "button", text, { type: "button", className: "rtk", onclick: (e) => { e.stopPropagation(); does(); } }); b.style.cssText = "max-width:100%;white-space:normal;overflow-wrap:anywhere;text-align:start;padding:6px 12px"; if (about) b.setAttribute("aria-label", `${text}: ${about}`); return b; };
  const all = make(host, "details", "", { className: "rtlv", open: !!rt.folds?.review }); all.dataset.fall = "review"; const head = make(all, "summary", say("Check the drawing")); make(head, "small", open.length ? String(open.length) : say("Nothing to put right")); const list = make(all, "div", "", { className: "rtfas" });
  for (const r of open) {
    const field = make(list, "fieldset", ""), own = !r.items.length || !(r.items[0] in (planOf(rt).items || {})), choices = r.choices.filter((c) => c.id !== r.fix?.id && (own || c.id === "fine")), ways = choices.filter((c) => c.id !== "fine" && c.id !== "none"), last = choices.filter((c) => !ways.includes(c));
    make(field, "legend", say(SURE[r.sure])); if (r.at) button(field, r.text, () => { show(rt, r); check(rt); }).setAttribute("aria-pressed", String(rt.reviewAt?.key === r.key)); else make(field, "p", r.text);
    if (!own) make(field, "p", say("Change it under Furnish."), { className: "rthj" }); const row = make(field, "div", "", { className: "rtrad" });
    if (r.fix) button(row, r.fix.text, () => answer(rt, r, r.fix.id), r.text);
    if (ways.length > FEW) { const s = make(row, "select", ""); s.setAttribute("aria-label", r.text); make(s, "option", say("Choose …"), { value: "" }); for (const c of ways) make(s, "option", c.text, { value: c.id }); s.onchange = (e) => { e.stopPropagation(); if (s.value) answer(rt, r, s.value); }; } else for (const c of ways) button(row, c.text, () => answer(rt, r, c.id), r.text);
    for (const c of last) button(row, c.text, () => answer(rt, r, c.id), r.text);
  }
  if (meant) button(list, say(meant === 1 ? "Ask again about the one that is meant" : "Ask again about the {n} that are meant", { n: meant }), () => { rt.before(); const { meant: _, ...kept } = rt.plan.kept || {}; rt.plan.kept = Object.keys(kept).length ? kept : null; rt.after(""); });
  if (held) head.focus();
}
