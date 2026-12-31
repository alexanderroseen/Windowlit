/* The drawing tool: a wall that is not as high at one end as at the other. Two fields in the panel of the wall, and what is said. What the heights do to the ceiling and the other walls is counted in wall-top.js.
   Where two walls that both have heights of their own meet they have the same one: the corner is one place, so it is written once. rt = the drawing tool. */
import { esc, number } from "../overview.js";
import { say } from "./lang.js";
import { num } from "./opening-type.js";
import { bodyOf } from "./planbuild.js";
import { bodyIn, ceilingOf } from "./storey-heights.js";
import { TOPS, leanIn, leanOf } from "./wall-top.js";

const { abs, hypot, max, min, round } = Math, m2 = (v) => number(v, 2), NEAR = 0.02, SAME = 0.001;
const wallOf = (rt) => { const v = rt.selected; return v && v.type === "wall" ? rt.plan.wallList.find((w) => w.id === v.id) : null; }, place = (rt, w) => rt.plan.wallList.indexOf(w) + 1;
const usual = (plan, w) => ceilingOf(bodyIn(plan, w), w.storey || 0), level = (x) => x.storey || 0;
const WHY = { roof: "The roof decides how high the walls are on this floor. With a flat roof the ends of a wall can have heights of their own.", floor: "There is a floor above this wall, so it goes up to that one along all of it.", open: "A building without walls has no heights for them." };
/** Why the two heights of a wall do not count, or would not if it had them: a sentence, or "". null for a round wall, which has none. */
export function reason(plan, w) {
  if (w.arc) return null; const own = w.tops ? w : { ...w, tops: [usual(plan, w), usual(plan, w)] }, why = w.tops ? leanIn(plan).why(w) : leanOf({ ...plan, wallList: plan.wallList.map((x) => (x === w ? own : x)) }).why(own); return why === "round" ? null : WHY[why] || "";
}
/** The two ends, in the order somebody reads the drawing: [{ i: 0 for a and 1 for b, label }]. */
export function endsOf(w) {
  const x = w.b[0] - w.a[0], z = w.b[1] - w.a[1], across = abs(x) >= abs(z), first = (across ? x : z) >= 0 ? 0 : 1, names = across ? ["Height at the left end (m)", "Height at the right end (m)"] : ["Height at the upper end (m)", "Height at the lower end (m)"];
  return [first, 1 - first].map((i, k) => ({ i, label: names[k] }));
}
/** How high the wall is at its ends now, over the floor of its storey. */
export function heightsOf(plan, w) { const u = usual(plan, w), lean = leanIn(plan); if (w.tops) return w.tops; const L = hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]); return [0, L].map((s) => round((lean?.top(w, s) ?? u) * 100) / 100); }

export function html(rt, w) {
  const why = reason(rt.plan, w); if (why == null || (why && !w.tops && why === WHY.open)) return ""; const H = heightsOf(rt.plan, w), own = !!w.tops, lean = leanIn(rt.plan), u = usual(rt.plan, w);
  const field = ({ i, label }) => `<label for="rttp${i}">${esc(say(label))}<input id="rttp${i}" data-tps="${i}" inputmode="decimal" autocomplete="off" aria-describedby="rttph" value="${own ? esc(m2(w.tops[i])) : ""}" placeholder="${esc(m2(H[i]))}"></label>`;
  const rooms = lean && !why ? [...lean.rooms.values()].filter((f) => level(f.r) === level(w) && bodyOf(rt.plan, f.r) === bodyOf(rt.plan, w)) : [], say1 = (f) => say("The ceiling in {a} goes from {b} to {c} m.", { a: f.r.nameLabel ? say(f.r.nameLabel) : say("the room"), b: m2(f.low - (f.r.floor || 0)), c: m2(f.high - (f.r.floor || 0)) });
  return `<details class="rtlv" id="rttp"${rt.fold("walltops", own)}><summary>${esc(say("Height at each end"))}<small>${esc(own ? `${m2(w.tops[endsOf(w)[0].i])} – ${m2(w.tops[endsOf(w)[1].i])} m` : say("The same"))}</small></summary><div class="rtfas">
    ${why && !own ? "" : `<div class="rtpar">${endsOf(w).map(field).join("")}</div>`}
    <p class="rthj" id="rttph">${esc(why ? (own ? "⚠ " + say("The heights are kept, but they do not count now.") + " " : "") + say(why) : say("Over the floor. The ceiling and the other walls round the room follow. Empty is the ceiling height, {a} m.", { a: m2(u) }))}${rooms.length ? " " + esc(rooms.slice(0, 3).map(say1).join(" ")) : ""}</p>
    ${own ? `<div class="rtrad"><button type="button" class="rtk" id="rttp-flat" data-tps="flat">${esc(say("The same height again"))}</button></div>` : ""}</div></details>`;
}
/** Sets the height at one end: the wall itself, and the walls with heights of their own that meet it there. Gives how many others. */
export function setEnd(plan, w, i, h) {
  const other = heightsOf(plan, w), q = i ? w.b : w.a; w.tops = [other[0], other[1]]; w.tops[i] = h; let n = 0;
  for (const v of plan.wallList) if (v !== w && v.tops && level(v) === level(w) && bodyOf(plan, v) === bodyOf(plan, w)) for (const [k, p] of [v.a, v.b].entries()) if (hypot(p[0] - q[0], p[1] - q[1]) < NEAR && abs(v.tops[k] - h) > SAME) { v.tops = v.tops.map((x, j) => (j === k ? h : x)); n++; }
  return n;
}
const focus = (rt, id) => rt.dlg?.querySelector?.("#" + id)?.focus({ preventScroll: true });
/** A field in the panel. */
export function others(rt, t) {
  const w = wallOf(rt), i = Number(t.dataset.tps); if (!w || !(i === 0 || i === 1)) return; const empty = !t.value.trim(), v = empty ? usual(rt.plan, w) : num(t.value);
  if (!(v >= TOPS[0] && v <= TOPS[1])) { t.setAttribute("aria-invalid", "true"); return rt.notify(say("The height must be between {a} and {b} metres.", { a: number(TOPS[0], 1), b: TOPS[1] }), true); }
  t.removeAttribute("aria-invalid"); const h = round(v * 1000) / 1000; if (w.tops ? abs(w.tops[i] - h) < SAME : empty) return;
  rt.before(); const n = setEnd(rt.plan, w, i, h), u = usual(rt.plan, w); if (w.tops.every((x) => abs(x - u) < SAME) && !rt.plan.wallList.some((x) => x !== w && x.tops)) delete w.tops;   // as high as all the others
  const [p, q] = endsOf(w).map((e) => (w.tops ? w.tops[e.i] : u)), why = w.tops && reason(rt.plan, w);
  rt.after(say("Wall {n}: {a} m high at one end and {b} m at the other.", { n: place(rt, w), a: m2(p), b: m2(q) }) + (n ? " " + say("Walls that meet it there got the same height: {n}.", { n }) : "") + (why ? " " + say(why) : ""));
}
/** The button. */
export function click(rt, what) {
  const w = wallOf(rt); if (what !== "flat" || !w?.tops) return;
  rt.before(); delete w.tops; const still = leanIn(rt.plan)?.cells(w); rt.after(say(still ? "Wall {n} has no height of its own now. It follows the ceiling, which the other walls decide." : "Wall {n} goes up to the ceiling along all of it.", { n: place(rt, w) })); focus(rt, "rttp0");
}
/** What the wall looks like from the front when its top is not level: [[metres along it, height], …] from a to b, or null. roof: the roof over it (roof-reach.js), for a wall that goes on up into it. */
export function outline(plan, w, L, roof = null, thick = 0) {
  const lean = leanIn(plan); if (lean?.cells(w)) return [0, ...lean.bends(w), L].map((s) => [s, max(0, lean.top(w, s))]); if (!roof) return null;
  const u = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L], N = 60, h = (s) => max(0, min(...[w.t / 2, -w.t / 2].map((o) => roof.height(w.a[0] + u[0] * s - u[1] * o, w.a[1] + u[1] * s + u[0] * o))) - thick), P = Array.from({ length: N + 1 }, (_, k) => [L * k / N, h(L * k / N)]);
  // two slopes meet between two places: where the lines through them cross
  const out = [P[0]], d = L / N, slope = (k) => (P[k][1] - P[k - 1][1]) / d;
  for (let k = 1; k < N; k++) if (abs(slope(k) - slope(k + 1)) > 1e-6) {
    if (k + 1 < N && abs(slope(k + 1) - slope(k + 2)) > 1e-6) { const s = (P[k + 1][1] - P[k][1] + slope(k) * P[k][0] - slope(k + 2) * P[k + 1][0]) / (slope(k) - slope(k + 2)); if (s >= P[k][0] && s <= P[k + 1][0]) { out.push([s, P[k][1] + slope(k) * (s - P[k][0])]); k++; continue; } }
    out.push(P[k]);
  }
  out.push(P[N]); return out;
}
