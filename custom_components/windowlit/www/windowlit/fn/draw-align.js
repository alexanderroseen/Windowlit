/* A point that is drawn lines up with the corners that are there already, however far away they are, and the line to that corner is shown. */

const closest = (list, k, v, near, p) => {
  let best = null, bd = near, far = Infinity;
  for (const q of list) {
    const d = Math.abs(q[k] - v), away = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (d > near || d > bd + 1e-6 || (d > bd - 1e-6 && away >= far)) continue;   // the straightest line first, then the nearest corner on it
    bd = d; far = away; best = q;
  }
  return best;
};
/** p in metres, corners = [[x, z], …], near = metres. from and angle: a wall that goes from there at that angle keeps it, and only its length is adjusted.
 *  { p, lines: [the corners it lines up with] }, or null when there is nothing to line up with. grid rounds what does not line up. */
export function alignTo(p, corners, near, grid, from, angle) {
  const X = closest(corners, 0, p[0], near, p), Z = closest(corners, 1, p[1], near, p);
  if (!from) return X || Z ? { p: [X ? X[0] : grid(p[0]), Z ? Z[1] : grid(p[1])], lines: [X, Z].filter(Boolean) } : null;
  const u = [Math.cos(angle), Math.sin(angle)], ways = [[X, 0], [Z, 1]].filter(([q, k]) => q && Math.abs(u[k]) > 0.2 && Math.abs(q[k] - from[k]) > 0.05)
    .map(([q, k]) => ({ q, L: (q[k] - from[k]) / u[k] })).filter((x) => x.L > 0.05).map((x) => ({ ...x, p: [from[0] + u[0] * x.L, from[1] + u[1] * x.L] }))
    .map((x) => ({ ...x, d: Math.hypot(x.p[0] - p[0], x.p[1] - p[1]) })).filter((x) => x.d <= near * 1.5).sort((a, b) => a.d - b.d);
  if (!ways.length) return null;
  const at = ways[0].p; return { p: at, lines: ways.filter((x) => Math.hypot(x.p[0] - at[0], x.p[1] - at[1]) < 0.006).map((x) => x.q) };
}
