/* The heights that are drawn on the plot: a point, a line (a ridge, a ditch, the edge of a slope) or a level area (a terrace, a hollow, a bed that lies low).
   In the drawing: { x, z, h } for a point, { h, p, line: true } for a line and { h, p } for a level area; h = metres above the house, p = [[x, z], ...].
   Here they get the common form that ground-height.js reads. */
import { drawnHeights } from "./ground-height.js";
import { groundStorey, planLevel, SLAB } from "./storey-name.js";

export const HEIGHT_MAX = 10, HEIGHT_CORNERS = 64;
const point = (q) => Array.isArray(q) && [q[0], q[1]].every((v) => Number.isFinite(v) && Math.abs(v) <= 200);
const metres = (h) => { const n = Number(h); return h == null || h === "" || !Number.isFinite(n) ? 0 : Math.min(HEIGHT_MAX, Math.max(-HEIGHT_MAX, n)); };
export const kindOf = (h) => (Array.isArray(h.p) ? (h.line === true ? "line" : "area") : "point");

export function normHeights(list) {
  return (Array.isArray(list) ? list : []).filter((h) => h && typeof h === "object").flatMap((h) => {
    if (!Array.isArray(h.p)) return point([h.x, h.z]) ? [{ x: h.x, z: h.z, h: metres(h.h) }] : [];
    const p = h.p.filter(point).slice(0, HEIGHT_CORNERS).map((q) => [q[0], q[1]]), line = h.line === true; return p.length < (line ? 2 : 3) ? [] : [{ h: metres(h.h), p, ...(line ? { line: true } : {}) }];
  });
}
const size = (p) => Math.abs(p.reduce((s, [x, z], i) => { const [a, b] = p[(i + 1) % p.length]; return s + x * b - a * z; }, 0) / 2);
const FREE = 0.3;   // the ground is level this far out from a wall, so that no edge of the house hangs in the air

/** The marks for data.mark.heights. m = from the drawing to the scene, house = the box round the walls, [x0, z0, x1, z1].
 *  With points alone the rule is the one it always was. A level area or a line may lie close to the house, in the corner of an L too, so then the house itself is level
 *  and not the box round it. A level area at the height of another floor than the ground floor goes all the way to the wall: there the house stands in a slope, and that floor has
 *  its own way out. Of two areas that lie on each other the smaller one counts: a hollow in a terrace. */
export function groundMarks(heights, plan, m, house) {
  const points = heights.filter((h) => !h.p).map((h) => { const [x, z] = m([h.x, h.z]); return { x, z, h: h.h }; });
  if (points.length === heights.length) return drawnHeights(points, house);
  const ground = groundStorey(plan), inside = (plan.room || []).filter((r) => (r.storey || 0) <= ground && r.type !== "balcony").map((r) => r.p.map(m)), under = [...inside];
  for (const w of plan.wallList || []) {
    if ((w.storey || 0) > ground) continue;
    const a = m(w.a), b = m(w.b), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], o = (w.t || 0.15) / 2 + FREE, at = (q, s, t) => [q[0] + u[0] * s - u[1] * t, q[1] + u[1] * s + u[0] * t];
    under.push([at(a, -o, -o), at(b, o, -o), at(b, o, o), at(a, -o, o)]);
  }
  const shapes = heights.filter((h) => h.p).map((h) => ({ h: h.h, line: h.line, p: h.p.map(m) })), areas = shapes.filter((h) => !h.line).sort((a, b) => size(a.p) - size(b.p));
  const k = (plan.bodyList || [])[0] || {}, high = (plan.ceilHeight || k.ceilHeight || 2.4) + SLAB, others = Array.from({ length: plan.storeys || 1 }, (_, i) => (k.floor || 0) + i * high).filter((_, i) => i !== ground);
  const byDoor = areas.filter((h) => others.some((y) => Math.abs(y - (planLevel(plan) + h.h)) < 1)), house0 = under.length ? [{ h: 0, p: under }] : [];
  if (byDoor.length && inside.length) house0.unshift({ h: 0, p: inside }, ...byDoor.map((h) => ({ h: h.h, p: [h.p] })));
  return [...house0, ...areas.filter((h) => !(inside.length && byDoor.includes(h))).map((h) => ({ h: h.h, p: [h.p] })),
    ...shapes.filter((h) => h.line).map((h) => ({ h: h.h, p: h.p.slice(1).map((q, i) => [h.p[i], q]) })), ...points.map((q) => ({ h: q.h, p: [[[q.x, q.z]]] }))];
}
