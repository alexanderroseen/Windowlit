/* Several things lie in the same place in the drawing: a door in a wall between two rooms, a wall drawn on another, a deck on a lawn with a flowerbed, a table on a rug in a proposal. A press takes the one on top. Here is everything else that was under it, by name, as buttons under Selected.
   The lists in the panel have every wall, door and room of the floor, and that on the plot everything outdoors: they do not say what lies where. */
import { esc, number } from "../overview.js";
import { say } from "./lang.js";
import { inside, surface } from "./planbuild.js";
import { nearest, openingAt } from "./wall-arc.js";

const { abs, hypot, max, min } = Math, key = (t) => `${t.type}:${t.id}`;
const toLine = (p, [a, b]) => { const u = b[0] - a[0], v = b[1] - a[1], t = max(0, min(1, ((p[0] - a[0]) * u + (p[1] - a[1]) * v) / (u * u + v * v || 1))); return hypot(p[0] - a[0] - u * t, p[1] - a[1] - v * t); };
const onPlot = (rt) => !!rt._plot?.on(rt), chosen = (rt) => { const v = onPlot(rt) ? rt.plotPick : rt.selected; return v && (onPlot(rt) ? { type: v.kind, id: v.id } : v); };
/** The furniture and the lamps of a proposal at a point. The house itself has none in its drawing. */
const things = (rt, p) => (rt.proposal && !rt.krMode && rt._prop?.things?.standing(rt, p)) || [];
/** Everything under a press, the one on top first: [{ type, id }]. u = { p: where it was, in metres, near: how close a line has to be }. */
export function lying(rt, u) {
  if (onPlot(rt)) return rt._plot.under(rt, u.p, u.near).map((s) => ({ type: s.kind, id: s.id }));
  const by = (l) => l.filter(([d]) => d != null).sort((a, b) => a[0] - b[0]).map(([, t]) => t), wallOf = (o) => rt.plan.wallList.find((w) => w.id === o.wall);
  return [...by(rt.op().map((o) => { const w = wallOf(o); if (!w) return [null]; const { a, b } = openingAt(w, o), d = toLine(u.p, [a, b]); return [d < max(u.near, w.t / 2) ? d : null, { type: "opening", id: o.id }]; })),
    ...things(rt, u.p).map((q) => ({ type: "thing", id: q.id })),
    ...by(rt.vg().map((w) => { const { d } = nearest(w, u.p); return [d < max(u.near, w.t / 2) ? d : null, { type: "wall", id: w.id }]; })),
    ...rt.rm().filter((r) => inside(u.p, r.p)).reverse().map((r) => ({ type: "room", id: r.id }))];
}
function name(rt, t) {
  if (onPlot(rt)) return rt._plot.nameOf(rt, t); const { plan } = rt;
  if (t.type === "opening") return rt.openingName(plan.openings.find((o) => o.id === t.id)); if (t.type === "wall") return say("Wall {n}", { n: plan.wallList.findIndex((w) => w.id === t.id) + 1 });
  if (t.type === "thing") return things(rt, rt.under.p).find((q) => q.id === t.id).name;
  const i = plan.room.findIndex((r) => r.id === t.id); return plan.room[i].nameLabel || say("Room {n}", { n: i + 1 });
}
/** The names of what lies there. Two with the same name are told apart by their size. */
function named(rt, list) {
  const all = list.map((t) => ({ t, text: name(rt, t) })), m = (v) => number(v, 2);
  for (const x of all) if (all.some((q) => q !== x && q.text === x.text)) { const { t } = x, r = t.type === "room" && rt.plan.room.find((q) => q.id === t.id), o = t.type === "opening" && rt.plan.openings.find((q) => q.id === t.id), f = t.type === "thing" && things(rt, rt.under.p).find((q) => q.id === t.id); x.more = f && !f.lamp ? `${number(f.w * 100, 0)} × ${number(f.d * 100, 0)} cm` : r ? `${number(abs(surface(r.p)), 1)} m²` : o ? `${m(o.width)} m` : ""; }
  return all.map(({ t, text, more }) => ({ t, text: more ? `${text}, ${more}` : text }));
}
/** Do two straight walls lie on each other along a part of them, and not only meet? */
function twins(v, w) {
  const way = ({ a, b }) => { const l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }, [c, s] = way(v), [e, f] = way(w); if (abs(c * f - s * e) > 0.1) return false;
  const on = (x, y) => [0.1, 0.3, 0.5, 0.7, 0.9].some((t) => nearest(y, [x.a[0] + (x.b[0] - x.a[0]) * t, x.a[1] + (x.b[1] - x.a[1]) * t]).d < max(v.t, w.t) / 2); return on(v, w) || on(w, v);
}
/** A press at x, y on the screen: remembered, so that the panel can show what else is there. Gives words for what cannot be seen in the picture: two of one kind on each other. A door in its wall and the room beside it need none. */
export function press(rt, x, y) {
  rt.under = { p: rt.toV(x, y), near: rt.reach() / rt.view.s }; const list = here(rt), of = (type) => list.filter((t) => t.type === type), W = of("wall").map((t) => rt.plan.wallList.find((w) => w.id === t.id));
  const same = W.some((v, i) => W.slice(i + 1).some((w) => twins(v, w))) || [...new Set(list.map((t) => t.type))].some((k) => k !== "wall" && of(k).length > 1);
  return same ? " " + say("{n} things lie here. Choose another under Selected.", { n: list.length }) : "";
}
/** What lies there now, or nothing when something else has been chosen since. */
function here(rt) { if (!rt.under) return []; const v = chosen(rt), l = lying(rt, rt.under); return v && l.length > 1 && l.some((t) => key(t) === key(v)) ? l : []; }
export function html(rt) {
  const l = rt.many || rt.facadePick ? [] : here(rt); if (!l.length) return ""; const v = key(chosen(rt));
  return `<div class="rtrad" role="group" aria-label="${esc(say("In the same place"))}"><span class="rthj">${esc(say("In the same place"))}:</span>${named(rt, l).map(({ t, text }, i) => `<button type="button" class="rtk" id="rtunder-${i}" data-under="${esc(key(t))}" aria-pressed="${key(t) === v}">${esc(text)}</button>`).join("")}</div>`;
}
/** One of the buttons. The keyboard stays on it. */
export function choose(rt, value) {
  const i = value.indexOf(":"), type = value.slice(0, i), id = value.slice(i + 1);
  if (onPlot(rt)) rt._plot.choose(rt, { kind: type, id }); else { rt.selected = { type, id }; rt.drawSide(); rt.draw(); rt.modeKey(rt.pickedText(rt.selected), true); }
  [...rt.dlg.querySelectorAll("[data-under]")].find((b) => b.dataset.under === value)?.focus({ preventScroll: true });
}
