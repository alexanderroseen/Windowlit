/* The room as somebody measures it with a tape: between the faces of its walls. The drawing itself lies in the middle of the walls, so a room drawn 4.20 m wide
   with walls of 15 cm is 4.05 m inside. Only counts, and leaves what it is given alone. */
import { arcOf, curveOf, meet, near as nearOn, on, sideOf } from "./wall-arc.js";
const NEAR = 0.02, SHARE = 0.1, r2 = (v) => Math.round(v * 100) / 100, r4 = (v) => Math.round(v * 1e4) / 1e4;
const area2 = (P) => P.reduce((s, [a, b], i) => { const [c, d] = P[(i + 1) % P.length]; return s + a * d - c * b; }, 0);

/** The corners without those in the middle of a straight side, where another wall meets it. */
export function corners(P) {
  return P.filter((p, i) => {
    const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length], u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]], l = Math.hypot(...u) * Math.hypot(...v);
    return l > 1e-9 && !(Math.abs(u[0] * v[1] - u[1] * v[0]) / l < 1e-3 && u[0] * v[0] + u[1] * v[1] > 0);
  });
}
/** Half the thickest wall along the side a–b, 0 where there is none. */
function halfWall(a, b, walls) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], along = (p) => (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1], off = (p) => Math.abs((p[1] - a[1]) * u[0] - (p[0] - a[0]) * u[1]);
  let t = 0;
  for (const w of walls) { if (arcOf(w)) { if (sideOf(w, a, b)) t = Math.max(t, w.t); continue; } if (off(w.a) > NEAR || off(w.b) > NEAR) continue; const s = [along(w.a), along(w.b)].sort((x, y) => x - y); if (Math.min(L, s[1]) - Math.max(0, s[0]) > SHARE) t = Math.max(t, w.t); }
  return t / 2;
}
/** The outline of the room at the faces of its walls. */
export function insideOutline(P, walls) {
  const C = corners(P); if (C.length < 3) return P;
  const way = Math.sign(area2(C)) || 1;
  const side = C.map((a, i) => { const b = C[(i + 1) % C.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / L * way, (b[0] - a[0]) / L * way]; return { n, c: n[0] * a[0] + n[1] * a[1] + halfWall(a, b, walls) }; });
  return C.map((p, i) => {
    const a = side[(i + C.length - 1) % C.length], b = side[i], D = a.n[0] * b.n[1] - a.n[1] * b.n[0];
    return Math.abs(D) < 0.02 ? p : [(a.c * b.n[1] - b.c * a.n[1]) / D, (a.n[0] * b.c - b.n[0] * a.c) / D];
  });
}
/** Square metres of floor between the walls. */
export function insideArea(P, walls) {
  const Q = insideOutline(P, walls), v = area2(Q) / 2;
  return v * area2(P) > 0 ? Math.abs(v) : 0;   // turned inside out: the walls are thicker than the room
}
/** Width and depth inside a room with four square corners, or null. Each has the two sides it lies between, the right or lower one first. In whole centimetres, as it is shown, or fine: as it is, to count with: { width, depth, across: { width: [side, side], depth: [side, side] } }. */
export function insideSize(P, walls, fine = false) {
  const C = corners(P); if (C.length !== 4) return null;
  const v = C.map((a, i) => { const b = C[(i + 1) % 4]; return [b[0] - a[0], b[1] - a[1]]; }), l = v.map((x) => Math.hypot(...x));
  if (v.some((x, i) => { const y = v[(i + 1) % 4]; return Math.abs(x[0] * y[0] + x[1] * y[1]) / (l[i] * l[(i + 1) % 4]) > 0.005; })) return null;
  const sides = C.map((a, i) => [a, C[(i + 1) % 4]]), t = sides.map(([a, b]) => halfWall(a, b, walls)), flat = Math.abs(v[0][0]) >= Math.abs(v[0][1]) ? 0 : 1;   // the side that lies across the picture is the width
  const at = (i, k) => sides[i][0][k] + sides[i][1][k], pair = (i, k) => (at(i, k) >= at(i + 2, k) ? [sides[i], sides[i + 2]] : [sides[i + 2], sides[i]]);
  const w = flat, d = 1 - flat;   // side w runs along the width, so the width lies between the two others
  return { width: (fine ? r4 : r2)(l[w] - t[d] - t[d + 2]), depth: (fine ? r4 : r2)(l[d] - t[w] - t[w + 2]), across: { width: pair(d, 0), depth: pair(w, 1) } };
}
/** Where the corners of the room are along wall w, measured from its start: the side of the room that lies on the wall by the point pos. { start, end } in metres, or null. */
export function cornersAlong(w, pos, P, walls) { const c = sideAlong(w, pos, P, walls); return c && { start: c.start, end: c.end }; }
/** beside: 1 or -1, the side of w that the room is on. */
function sideAlong(w, pos, P, walls) {
  const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), u = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L], Q = insideOutline(P, walls);
  const along = (p) => (p[0] - w.a[0]) * u[0] + (p[1] - w.a[1]) * u[1], off = (p) => (p[1] - w.a[1]) * u[0] - (p[0] - w.a[0]) * u[1];
  for (let i = 0; i < Q.length; i++) {
    const a = Q[i], b = Q[(i + 1) % Q.length], [start, end] = [along(a), along(b)].sort((x, y) => x - y);
    if (Math.abs(off(a) - off(b)) < NEAR && Math.abs(off(a)) < w.t / 2 + 0.2 && start < pos && end > pos) return { start, end, beside: Math.sign(along(b) - along(a)) * (Math.sign(area2(P)) || 1) };
  }
  return null;
}
/** The same, but where the room ends in the open (a kitchen without a wall towards the living room) it goes on along wall w to the next wall that stands there, or to where w ends:
    a tape needs something to be held against. */
export function wallsAlong(w, pos, P, walls) {
  if (arcOf(w)) return roundAlong(w, pos, P, walls); const c = sideAlong(w, pos, P, walls); if (!c) return null;
  const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), u = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L];
  const along = (p) => (p[0] - w.a[0]) * u[0] + (p[1] - w.a[1]) * u[1], off = (p) => (p[1] - w.a[1]) * u[0] - (p[0] - w.a[0]) * u[1];
  const face = c.beside * (w.t / 2 + 0.01), hit = [], straight = [];
  for (const x of walls) {
    if (x.id === w.id) continue; const [p, q] = [off(x.a), off(x.b)];
    if (Math.abs(p) < NEAR && Math.abs(q) < NEAR) { straight.push([along(x.a), along(x.b)].sort((a, b) => a - b)); continue; }
    const D = q - p, len = Math.hypot(x.b[0] - x.a[0], x.b[1] - x.a[1]); if (Math.abs(D) < 0.05 * len || face < Math.min(p, q) - 0.05 || face > Math.max(p, q) + 0.05) continue;   // nearly along w, or it does not reach this side
    const s = along(x.a) + (along(x.b) - along(x.a)) * (face - p) / D, half = x.t / 2 * len / Math.abs(D); hit.push([s - half, s + half]);
  }
  let [from, to] = [0, L]; for (let more = true; more;) { more = false; for (const [a, b] of straight) if (a <= to + NEAR && b >= from - NEAR && (a < from || b > to)) { from = Math.min(from, a); to = Math.max(to, b); more = true; } }   // walls in a row are one wall for a tape
  const SAME = 0.05, before = hit.map((h) => h[1]).filter((s) => s <= c.start + SAME && s >= from - SAME), after = hit.map((h) => h[0]).filter((s) => s >= c.end - SAME && s <= to + SAME);
  const start = before.length ? Math.max(...before) : from, end = after.length ? Math.min(...after) : to;
  return { start: start < c.start - SAME ? start : c.start, end: end > c.end + SAME ? end : c.end };
}
/** The same along a round wall: a tape is held along its face, from the first wall it meets on both sides of pos, or from where the round wall ends. start and end are along the middle of the wall, as pos is. */
function roundAlong(w, pos, P, walls) {
  const c = curveOf(w), inIt = (q) => P.reduce((is, a, i) => { const b = P[(i + 1) % P.length]; return (a[1] > q[1]) !== (b[1] > q[1]) && q[0] < (b[0] - a[0]) * (q[1] - a[1]) / (b[1] - a[1]) + a[0] ? !is : is; }, false);
  const at = (s, d) => { const { p, n } = on(c, s); return [p[0] + n[0] * d, p[1] + n[1] * d]; }, beside = [1, -1].find((d) => inIt(at(pos, d * (w.t / 2 + 0.2)))); if (!beside) return null;
  const others = walls.filter((x) => x.id !== w.id).map((x) => [curveOf(x), x.t / 2 - 1e-6]), free = (s) => { const q = at(s, beside * w.t / 2); return !others.some(([x, half]) => { const m = nearOn(x, q); return !m.past && m.d < half; }); };
  const go = (way) => { const last = way < 0 ? 0 : c.length; let ok = pos; for (let s = pos; s !== last;) { s = way < 0 ? Math.max(last, s - 0.02) : Math.min(last, s + 0.02); if (free(s)) { ok = s; continue; } let no = s; for (let i = 0; i < 14; i++) { const m = (ok + no) / 2; if (free(m)) ok = m; else no = m; } break; } return ok; };
  return { start: go(-1), end: go(1), beside };
}
/** The wall to pull when wall w gets another length and its end b follows: one that meets it squarely there, or null when the end is free or the corner slants. */
export function wallAtEnd(w, walls, lineOf) {
  const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), u = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L]; let met = false;
  for (const x of walls) {
    if (x.id === w.id) continue; const l = lineOf(walls, x.id); if (!l || !l.on(w.b) || l.on(w.a)) continue;
    const s = l.n[0] * u[0] + l.n[1] * u[1]; if (Math.abs(s) > 0.9999) return { id: x.id, s: Math.sign(s) }; met = true;
  }
  return met ? { id: null } : null;
}
/** From face to face between the walls that wall w ends at, which is what a tape gives. Null where an end is free or meets nothing but walls that lean. */
export function betweenEnds(w, walls) {
  if (arcOf(w)) return null;   // a tape does not go along a round wall
  const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), u = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L];
  const half = (p) => walls.reduce((t, x) => {
    const l = Math.hypot(x.b[0] - x.a[0], x.b[1] - x.a[1]); if (x.id === w.id || !l || arcOf(x)) return t;
    const v = [(x.b[0] - x.a[0]) / l, (x.b[1] - x.a[1]) / l], d = [p[0] - x.a[0], p[1] - x.a[1]], s = d[0] * v[0] + d[1] * v[1];
    return Math.abs(u[0] * v[0] + u[1] * v[1]) < 0.01 && Math.abs(d[0] * v[1] - d[1] * v[0]) < NEAR && s > -NEAR && s < l + NEAR ? Math.max(t, x.t / 2) : t;
  }, 0), a = half(w.a), b = half(w.b), z = r2(L - a - b);
  return a && b && z > 0 ? z : null;
}
/** The wall that lies along a side of a room. */
export function wallOn([a, b], walls, lineOf) {
  for (const x of walls) { const l = lineOf(walls, x.id); if (l && l.on(a) && l.on(b)) return x.id; }
  return null;
}
/** Where a point p goes when it is near a wall: on the middle of that wall, also where the wall is off the grid, so that a wall that ends there meets it. from: the wall is drawn from here and keeps its direction.
    near: metres; round: a coordinate to the grid. null: no wall near. */
export function ontoWall(p, walls, near, round, from) {
  let best = null, bd = near;
  for (const w of walls) {
    const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]); if (L < 0.05) continue;
    if (arcOf(w)) { const c = curveOf(w), m = nearOn(c, p), v = from && [p[0] - from[0], p[1] - from[1]], l = v && Math.hypot(...v); if (m.past || m.d >= bd || l === 0) continue; const q = v ? meet(c, p, [v[0] / l, v[1] / l]) : m.p; if (!q || (v && ((q[0] - from[0]) * v[0] + (q[1] - from[1]) * v[1] <= 0 || Math.hypot(q[0] - from[0], q[1] - from[1]) < 0.05))) continue; best = q; bd = m.d; continue; }
    const u = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L], s = (p[0] - w.a[0]) * u[0] + (p[1] - w.a[1]) * u[1], d = Math.abs((p[1] - w.a[1]) * u[0] - (p[0] - w.a[0]) * u[1]);
    if (s < 0 || s > L || d >= bd) continue;
    let q;
    if (from) {
      const v = [p[0] - from[0], p[1] - from[1]], D = v[0] * u[1] - v[1] * u[0]; if (Math.abs(D) < 0.05 * Math.hypot(...v)) continue;   // along the wall
      const k = ((w.a[0] - from[0]) * u[1] - (w.a[1] - from[1]) * u[0]) / D; q = [from[0] + v[0] * k, from[1] + v[1] * k];
      const t = (q[0] - w.a[0]) * u[0] + (q[1] - w.a[1]) * u[1]; if (k <= 0 || t < -1e-6 || t > L + 1e-6 || Math.hypot(q[0] - from[0], q[1] - from[1]) < 0.05) continue;
    } else q = Math.abs(u[1]) < 1e-6 ? [round(p[0]), w.a[1]] : Math.abs(u[0]) < 1e-6 ? [w.a[0], round(p[1])] : [w.a[0] + u[0] * s, w.a[1] + u[1] * s];
    best = q; bd = d;
  }
  return best;
}
