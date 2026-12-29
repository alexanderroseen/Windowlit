/* The room as somebody measures it with a tape: between the faces of its walls. The drawing itself lies in the middle of the walls, so a room drawn 4.20 m wide
   with walls of 15 cm is 4.05 m inside. Only counts, and leaves what it is given alone. */
const NEAR = 0.02, SHARE = 0.1, r2 = (v) => Math.round(v * 100) / 100;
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
  for (const w of walls) { if (off(w.a) > NEAR || off(w.b) > NEAR) continue; const s = [along(w.a), along(w.b)].sort((x, y) => x - y); if (Math.min(L, s[1]) - Math.max(0, s[0]) > SHARE) t = Math.max(t, w.t); }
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
/** Width and depth inside a room with four square corners, or null. Each has the two sides it lies between, the right or lower one first: { width, depth, across: { width: [side, side], depth: [side, side] } }. */
export function insideSize(P, walls) {
  const C = corners(P); if (C.length !== 4) return null;
  const v = C.map((a, i) => { const b = C[(i + 1) % 4]; return [b[0] - a[0], b[1] - a[1]]; }), l = v.map((x) => Math.hypot(...x));
  if (v.some((x, i) => { const y = v[(i + 1) % 4]; return Math.abs(x[0] * y[0] + x[1] * y[1]) / (l[i] * l[(i + 1) % 4]) > 0.005; })) return null;
  const sides = C.map((a, i) => [a, C[(i + 1) % 4]]), t = sides.map(([a, b]) => halfWall(a, b, walls)), flat = Math.abs(v[0][0]) >= Math.abs(v[0][1]) ? 0 : 1;   // the side that lies across the picture is the width
  const at = (i, k) => sides[i][0][k] + sides[i][1][k], pair = (i, k) => (at(i, k) >= at(i + 2, k) ? [sides[i], sides[i + 2]] : [sides[i + 2], sides[i]]);
  const w = flat, d = 1 - flat;   // side w runs along the width, so the width lies between the two others
  return { width: r2(l[w] - t[d] - t[d + 2]), depth: r2(l[d] - t[w] - t[w + 2]), across: { width: pair(d, 0), depth: pair(w, 1) } };
}
/** Where the corners of the room are along wall w, measured from its start: the side of the room that lies on the wall by the point pos. { start, end } in metres, or null. */
export function cornersAlong(w, pos, P, walls) {
  const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), u = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L], Q = insideOutline(P, walls);
  const along = (p) => (p[0] - w.a[0]) * u[0] + (p[1] - w.a[1]) * u[1], off = (p) => (p[1] - w.a[1]) * u[0] - (p[0] - w.a[0]) * u[1];
  for (let i = 0; i < Q.length; i++) {
    const a = Q[i], b = Q[(i + 1) % Q.length], [start, end] = [along(a), along(b)].sort((x, y) => x - y);
    if (Math.abs(off(a) - off(b)) < NEAR && Math.abs(off(a)) < w.t / 2 + 0.2 && start < pos && end > pos) return { start, end };
  }
  return null;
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
