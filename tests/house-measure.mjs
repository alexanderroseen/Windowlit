/* Measuring in a finished house, for the tests: its triangles in metres, what a line goes through, and the heights over a point. */
export const triangles = (d, name) => d.object.filter((o) => name.test(o.n)).flatMap((o) => o.d.flatMap(({ p, i }) => Array.from({ length: i.length / 3 }, (_, k) => [0, 1, 2].map((j) => p.slice(i[k * 3 + j] * 3, i[k * 3 + j] * 3 + 3).map((x) => x / 100)))));
/** Where a line from p in the direction v goes through the triangles: metres along it, in order. */
export function along(T, p, v) {
  const cross = (u, w) => [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], dot = (u, w) => u[0] * w[0] + u[1] * w[1] + u[2] * w[2], out = [];
  for (const [a, b, c] of T) {
    const e = b.map((x, i) => x - a[i]), f = c.map((x, i) => x - a[i]), h = cross(v, f), k = dot(e, h); if (Math.abs(k) < 1e-9) continue;
    const s = p.map((x, i) => x - a[i]), u = dot(s, h) / k; if (u < 0 || u > 1) continue; const q = cross(s, e), w = dot(v, q) / k; if (w >= 0 && u + w <= 1) out.push(dot(f, q) / k);
  }
  return out.sort((x, y) => x - y);
}
/** The heights of all triangles over or under a point on the floor. */
export const heights = (T, x, z) => T.flatMap(([a, b, c]) => {
  const n = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]); if (Math.abs(n) < 1e-9) return []; const u = ((x - a[0]) * (c[2] - a[2]) - (z - a[2]) * (c[0] - a[0])) / n, v = ((b[0] - a[0]) * (z - a[2]) - (b[2] - a[2]) * (x - a[0])) / n;
  return u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6 ? [] : [a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1])];
});
/** How far a point is from the sides of a ring. */
export const toRing = (q, ring) => Math.min(...ring.map((a, i) => { const b = ring[(i + 1) % ring.length], u = b[0] - a[0], v = b[1] - a[1], t = Math.max(0, Math.min(1, ((q[0] - a[0]) * u + (q[1] - a[1]) * v) / (u * u + v * v))); return Math.hypot(q[0] - a[0] - u * t, q[1] - a[1] - v * t); }));
export const finite = (d) => d.object.every((o) => o.d.every((q) => q.p.every(Number.isFinite)));
