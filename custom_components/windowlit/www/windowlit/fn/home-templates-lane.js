/* A drawing tool for the parts of the catalogue with things on wheels. */
import { N, disc } from "./home-templates-base.js";

const { PI, sin, cos, min, max } = Math;

/* Bicycles, motorcycles and trailers are drawn in metres too: u from the front, x out from the middle (left side = plus), y up. The wheels stay round when the size changes: axles = the first and the last one. */
export const lane = (f, b, d, h, [L, W, H], axles) => {
  const Y = h / H, Z = d / W, [p, q] = axles || [0, L], k = max(0.05, b - (p + L - q) * Y) / (q - p), U = axles ? (u) => (u < p ? u * Y : u > q ? b - (L - u) * Y : p * Y + (u - p) * k) : (u) => u * b / L, P = (u, x, y) => [U(u), d / 2 - x * Z, y * Y];
  const t = {
    P, Y, pipe: (c, pts, r, n = 5, closed) => f.pipe(c, pts.map((v) => P(...v)), r, n, closed), both: (c, pts, r, n) => { for (const e of [-1, 1]) t.pipe(c, pts.map(([u, x, y]) => [u, e * x, y]), r, n); },
    box: (c, u1, u2, x1, x2, y1, y2) => { const [p, q] = [P(u1, x2, y1), P(u2, x1, y2)]; f.box(c, p[0], q[0], p[1], q[1], p[2], q[2]); }, sheet: (c, quads, sides = [0]) => f.sheet(c, quads.map((l) => l.map((v) => P(...v))), sides),
    /* A rounded body through [u, half width, lower edge, upper edge]; x = its middle. */
    hull: (c, l, x = 0, e = 0.3) => f.loft(c, l.map(([u, w, y1, y2]) => { const i = min(w * 0.6, (y2 - y1) * e), g = (y2 - y1) * e; return [[-w, y1 + g], [-w + i, y1], [w - i, y1], [w, y1 + g], [w, y2 - g], [w - i, y2], [-w + i, y2], [-w, y2 - g]].map(([q, y]) => P(u, x + q, y)); })),
    ring: (c, u, x, R, r, n = 20, m = 5, at = R - r) => { const [a, w] = P(u, x, 0), s = at * Y; f.pipe(c, N(n, (k) => [a + s * cos(2 * PI * k / n), w, R * Y + s * sin(2 * PI * k / n)]), r * Y, m, true); },
    disc: (c, u, x1, x2, y, r, n = 12) => { const [a, w1, z] = P(u, x2, y), w2 = P(u, x1, y)[1]; disc(f, c, a, w1, w2, z, r * Y, n); },
    spokes: (c, u, x, R, r1, r2, n, wide) => { const [a, w] = P(u, x, 0); f.sheet(c, N(n, (k) => { const g = 2 * PI * k / n, at = (r, o) => [a + (r * cos(g) - o * sin(g)) * Y, w, (R + r * sin(g) + o * cos(g)) * Y]; return [at(r1, -wide), at(r2, -wide), at(r2, wide), at(r1, wide)]; }), [0, 1]); },
    /* A mudguard: a strip around the wheel from one angle to another, seen from the left with 0 to the right. */
    guard: (c, u, R, r, x, a1, a2, n = 7) => { const [a] = P(u, 0, 0), p = (g, e) => [a + r * Y * cos(g), d / 2 - e * x * Z, (R + r * sin(g)) * Y]; f.sheet(c, N(n, (k) => { const [g, j] = [k, k + 1].map((q) => a1 + (a2 - a1) * q / n); return [p(g, -1), p(j, -1), p(j, 1), p(g, 1)]; }), [0, 1]); },
  };
  return t;
};
