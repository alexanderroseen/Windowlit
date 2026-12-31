/* What there is over a room: a room on the floor above, the open air above, or nothing up to the roof, as beside a loft. planbuild.js lays the flat roofs with it,
   planbuild-roof.js the railings of a loft and draw3d.js the preview in the drawing tool. */
import { bodyOf, inside, triangles } from "./planbuild.js";
import { holeAt, holesOf, ringOf } from "./floor-holes.js";

const { abs, hypot, min, max, cos, sin, PI } = Math, SLIVER = 0.35;
const middle = (R) => [0, 1].map((k) => R.reduce((s, q) => s + q[k], 0) / R.length);
const area = (R) => abs(R.reduce((s, p, i) => { const q = R[(i + 1) % R.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
const sides = (R) => R.map((a, i) => [a, R[(i + 1) % R.length]]);

/** A convex ring cut in two where the line from a to b goes through it, or null when it goes past. */
function split(R, [a, b]) {
  const L = hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-6) return null;
  const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], off = (p) => (p[0] - a[0]) * u[1] - (p[1] - a[1]) * u[0], along = (p) => (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1];
  const one = [], two = [], cross = [];
  R.forEach((p, i) => {
    const q = R[(i + 1) % R.length], s = off(p), t = off(q);
    if (s >= -1e-6) one.push(p); if (s <= 1e-6) two.push(p); if (abs(s) <= 1e-6) cross.push(along(p));
    if (s > 1e-6 && t < -1e-6 || s < -1e-6 && t > 1e-6) { const c = p.map((v, k) => v + (q[k] - v) * s / (s - t)); one.push(c); two.push(c); cross.push(along(c)); }
  });
  if (cross.length < 2 || min(L, max(...cross)) - max(0, min(...cross)) < 0.01 || area(one) < 1e-4 || area(two) < 1e-4) return null;
  return [one, two];
}
/** The point on the outline of a room that is nearest to p. */
const nearest = (R, p) => sides(R).map(([a, b]) => { const v = [b[0] - a[0], b[1] - a[1]], t = max(0, min(1, ((p[0] - a[0]) * v[0] + (p[1] - a[1]) * v[1]) / (v[0] ** 2 + v[1] ** 2 || 1))); return [a[0] + v[0] * t, a[1] + v[1] * t]; })
  .sort((a, b) => hypot(a[0] - p[0], a[1] - p[1]) - hypot(b[0] - p[0], b[1] - p[1]))[0];
/** Walls all the way round a point: it is indoors there, also where no room is drawn. */
const walled = (p, walls) => walls.length > 2 && [...Array(8).keys()].every((i) => {
  const d = [cos((i * 45 + 7) * PI / 180), sin((i * 45 + 7) * PI / 180)];
  return walls.some(({ a, b }) => { const v = [b[0] - a[0], b[1] - a[1]], n = d[0] * v[1] - d[1] * v[0]; if (abs(n) < 1e-9) return false; const w = [a[0] - p[0], a[1] - p[1]], t = (w[0] * v[1] - w[1] * v[0]) / n, s = (w[0] * d[1] - w[1] * d[0]) / n; return t > 0 && s >= 0 && s <= 1; });
});
const upstairs = (plan, k, storey) => ({ rooms: plan.room.filter((q) => q.storey === storey && bodyOf(plan, q) === k).map((q) => (holesOf(q).length ? { ...q, p: ringOf(q) } : q)), walls: plan.wallList.filter((w) => w.storey === storey && bodyOf(plan, w) === k) });

/** The part of a convex ring where f is 0 or less; f is even, as the height of a slope less that of another. */
export function lowerPart(R, f) {
  const out = []; R.forEach((p, i) => { const q = R[(i + 1) % R.length], s = f(p), t = f(q); if (s <= 1e-9) out.push(p); if (s > 1e-9 && t < -1e-9 || s < -1e-9 && t > 1e-9) out.push(p.map((v, k) => v + (q[k] - v) * s / (s - t))); });
  return out.length > 2 && area(out) > 1e-4 ? out : null;
}
export const convex = (R) => { const t = triangles(R), out = []; for (let i = 0; i < t.length; i += 3) out.push(t.slice(i, i + 3).map((j) => R[j])); return out; };

/** Where nothing is built over a room: [{ storey, rings }]. covered, when it is given, gets the rings that have a floor over them. storey is the floor whose ceiling there is over it: its own, or a higher one where the room is open up to it, as beside a loft. */
export function openAbove(plan, r, covered = []) {
  const k = bodyOf(plan, r), out = new Map(), put = (s, R) => out.set(s, [...(out.get(s) || []), ...R]);
  const rise = (R, s) => {
    const { rooms, walls } = upstairs(plan, k, s + 1); if (!rooms.length && !walls.length) return put(s, [R]);
    let cells = convex(R);
    for (const e of [...rooms.flatMap((q) => sides(q.p)), ...walls.map((w) => [w.a, w.b])]) cells = cells.flatMap((c) => split(c, e) || [c]);
    const open = [], up = [];
    for (const c of cells) {
      const p = middle(c); if (rooms.some((q) => inside(p, q.p))) { covered.push(c); continue; }
      // a strip no wider than a wall is the wall between two rooms that are drawn to the inside of it
      const n = rooms.map((q) => nearest(q.p, p)).sort((a, b) => hypot(a[0] - p[0], a[1] - p[1]) - hypot(b[0] - p[0], b[1] - p[1]))[0], far = n ? hypot(p[0] - n[0], p[1] - n[1]) : SLIVER;
      if (far < SLIVER) { const q = n.map((v, i) => v + (p[i] - v) / (far || 1) * SLIVER); if (!inside(q, R) || rooms.some((x) => inside(q, x.p))) { covered.push(c); continue; } }
      (walled(p, walls) ? up : open).push(c);
    }
    if (open.length === cells.length) return put(s, [R]);
    if (open.length) put(s, open); for (const c of up) rise(c, s + 1);
  };
  rise(ringOf(r), r.storey);
  return [...out].map(([storey, rings]) => ({ storey, rings }));
}

/** True where one can fall from the floor of a room upstairs: p is just outside it, indoors, with a room below and no room beside it. */
export function overEdge(plan, r, p) {
  if (holeAt(r, p) >= 0) return inside(p, r.p);   // a hole always has an edge to fall from
  const k = bodyOf(plan, r), { rooms, walls } = upstairs(plan, k, r.storey);
  return !rooms.some((q) => inside(p, q.p)) && upstairs(plan, k, r.storey - 1).rooms.some((q) => inside(p, q.p)) && walled(p, walls);
}
/** The rooms upstairs that can have such an edge, as a loft. */
export const lofts = (plan) => plan.room.filter((r) => r.storey > 0 && r.type !== "balcony" && (holesOf(r).length > 0 || sides(r.p).some(([a, b]) => { const L = hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [(b[1] - a[1]) / L * 0.25, -(b[0] - a[0]) / L * 0.25]; return [0.2, 0.5, 0.8].some((t) => [1, -1].some((s) => overEdge(plan, r, [a[0] + (b[0] - a[0]) * t + n[0] * s, a[1] + (b[1] - a[1]) * t + n[1] * s]))); })));
