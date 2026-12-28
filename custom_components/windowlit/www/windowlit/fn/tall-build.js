/* What only a home with a window through two storeys needs when it is built (tall-windows.js): the window is cut at the top of each storey, and what is over the first cut goes away
   with the roof, as the wall it sits in does. All parts keep the name of the window, so it is still one window. In centimetres. Fetched only then. */
import { cutPart } from "./planbuild-roof.js";
import { through, wantsUp } from "./tall-windows.js";
import { SLAB, riseOf } from "./storey-heights.js";

export { through, wantsUp };
const mirror = (q) => ({ ...q, p: q.p.map((v, i) => (i % 3 === 1 ? -v : v)) });
/** What is left of a part under a height, and over it: null when nothing is. */
const under = (q, y) => (q.p.some((v, i) => i % 3 === 1 && v < y - 0.01) ? cutPart(q, () => y) : null);
const above = (q, y) => { const r = under(mirror(q), -y); return r && mirror(r); };
/** The parts of something between two heights. */
export const between = (parts, low, high) => parts.map((q) => above(q, low)).filter(Boolean).map((q) => under(q, high)).filter(Boolean);
/** The heights at which a window of a wall is cut: the ceilings of its storey and of those over it. */
export const cuts = (k, storey) => Array.from({ length: Math.max(0, k.storeys - 1 - storey) }, (_, i) => Math.round((k.floor + riseOf(k, storey + 1 + i) - SLAB) * 100));
/** The parts with those that pass a height cut in two there. What is over the first of them is over the ceiling. */
export function split(parts, heights) {
  let out = parts.map((q) => ({ ...q }));
  for (const y of heights) out = out.flatMap((q) => { const a = under(q, y), b = above(q, y); return [...(a ? [a] : []), ...(b ? [{ ...b, over: true }] : [])]; });
  return out;
}
