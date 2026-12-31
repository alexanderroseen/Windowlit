/* What only a home with a window through two storeys needs when it is built (tall-windows.js): the window is cut at the top of each storey, and what is over the first cut goes away
   with the roof, as the wall it sits in does. All parts keep the name of the window, so it is still one window. In centimetres. Fetched only then. */
import { cutPart, halfPart } from "./planbuild-roof.js";
import { bodyOf, planMode } from "./planbuild.js";
import { roofOver } from "./roof-reach.js";
import { footOf, through, wantsUp } from "./tall-windows.js";
import { SLAB, riseOf } from "./storey-heights.js";

export { through, wantsUp };
const mirror = (q) => ({ ...q, p: q.p.map((v, i) => (i % 3 === 1 ? -v : v)) });
/** What is left of a part under a height, and over it: null when nothing is. */
const under = (q, y) => (q.p.some((v, i) => i % 3 === 1 && v < y - 0.01) ? cutPart(q, () => y) : null);
const above = (q, y) => { const r = under(mirror(q), -y); return r && mirror(r); };
/** The parts of something between two heights. */
export const between = (parts, low, high) => parts.map((q) => above(q, low)).filter(Boolean).map((q) => under(q, high)).filter(Boolean);
/** A window that goes up past the ceiling into a gable: the gable has the same hole. What stands round a shape of its own is put back, under the roof. */
export function pierce(d, plan, opening) {
  const { m } = planMode(plan), out = [];
  for (const o of plan.openings) {
    const w = plan.wallList.find((x) => x.id === o.wall); if (!w || !wantsUp(plan, o, w)) continue; const k = bodyOf(plan, w), R = roofOver(plan, k), foot = k.floor + riseOf(k, w.storey) + footOf(plan, w, k), top = foot + o.sill + o.height; if (!R || top <= k.floor + riseOf(k, R.peak) + R.ceil + 0.001) continue;
    const a = m(w.a), b = m(w.b), L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], s0 = o.pos - o.width / 2, s1 = o.pos + o.width / 2, y0 = Math.round((foot + o.sill) * 100), y1 = Math.round(top * 100);
    out.push({ o, w, a, u, s0, s1, y0, y1, R, k, s: (q) => (q[0] / 100 - a[0]) * u[0] + (q[2] / 100 - a[1]) * u[1], off: (q) => (q[2] / 100 - a[1]) * u[0] - (q[0] / 100 - a[0]) * u[1], Y: Math.round(foot * 100) });
  }
  for (const g of d.object) if (/^tak_gavel_/.test(g.n)) for (const x of out) g.d = g.d.flatMap((part) => {
    const P = Array.from({ length: part.p.length / 3 }, (_, i) => part.p.slice(i * 3, i * 3 + 3)); if (P.some((q) => Math.abs(x.off(q)) > x.w.t / 2 + 0.06) || P.every((q) => x.s(q) < x.s0) || P.every((q) => x.s(q) > x.s1) || P.every((q) => q[1] < x.y0) || P.every((q) => q[1] > x.y1)) return [part];
    const side = (q, f) => q && halfPart(q, f, 100), before = side(part, (q) => (x.s(q) - x.s0) * 100), after = side(part, (q) => (x.s1 - x.s(q)) * 100), mid = side(side(part, (q) => (x.s0 - x.s(q)) * 100), (q) => (x.s(q) - x.s1) * 100);
    const low = side(mid, (q) => q[1] - x.y0), high = side(mid, (q) => x.y1 - q[1]), own = [];
    if (x.o.type === "free" && opening) {   // the corners round the shape, as thick as this part of the gable
      const O = P.map(x.off), [o0, o1] = [Math.min(...O), Math.max(...O)], up = Math.min(...P.map((q) => q[1])), beacon = (s0, s1) => [[s0, o1], [s0, o0], [s1, o0], [s1, o1]].map(([s, v]) => [(x.a[0] + x.u[0] * s - x.u[1] * v) * 100, (x.a[1] + x.u[1] * s + x.u[0] * v) * 100]);
      const { m: move } = planMode(plan), dx = move([0, 0]), roof = (X, Z) => (x.k.floor + riseOf(x.k, x.R.peak) + x.R.height(X / 100 - dx[0], Z / 100 - dx[1]) - 0.1) * 100;
      for (const q of between(opening.buildOpening(x.o, { s0: x.s0, s1: x.s1, y0: x.y0 - x.Y, y1: x.y1 - x.Y, Y: x.Y, t: x.w.t, beacon, out: x.o.out }).wallPieces, up, Infinity)) { const c = cutPart(q, roof); if (c) own.push({ ...c, m: part.m }); }
    }
    return [before, after, low, high].filter(Boolean).concat(own);
  });
}
/** The heights at which a window of a wall is cut: the ceilings of its storey and of those over it. */
export const cuts = (k, storey) => Array.from({ length: Math.max(storey === k.storeys - 1 ? 1 : 0, k.storeys - 1 - storey) }, (_, i) => Math.round((k.floor + riseOf(k, storey + 1 + i) - SLAB) * 100));
/** The parts with those that pass a height cut in two there. What is over the first of them is over the ceiling. */
export function split(parts, heights) {
  let out = parts.map((q) => ({ ...q }));
  for (const y of heights) out = out.flatMap((q) => { const a = under(q, y), b = above(q, y); return [...(a ? [a] : []), ...(b ? [{ ...b, over: true }] : [])]; });
  return out;
}
