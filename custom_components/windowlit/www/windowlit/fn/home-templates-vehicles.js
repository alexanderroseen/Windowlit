/* Catalogue drawings: vehicles, bicycles, trailers and parcels, all in the group Outdoor. The nose points to the left, as on suvCar. */
import { N, curve, model, disc, wheel } from "./home-templates-base.js";

const { PI, sin, cos, abs, min, max, round } = Math;

/* The height along a line of [position, height] points. */
const along = (l) => (v) => { for (let k = 0; k + 1 < l.length; k++) if (v <= l[k + 1][0]) return l[k][1] + (l[k + 1][1] - l[k][1]) * max(0, (v - l[k][0]) / (l[k + 1][0] - l[k][0])); return l[l.length - 1][1]; };
/* Flat faces that are seen from one side only: every face is turned away from the point o(u) inside the body. */
const outward = (f, c, faces, o) => f.sheet(c, faces.map((q) => {
  const m = [0, 1, 2].map((k) => q.reduce((s, p) => s + p[k], 0) / q.length), n = [0, 0, 0], i = o(m[0]);
  for (let k = 0; k < q.length; k++) { const a = q[k], e = q[(k + 1) % q.length]; for (const j of [0, 1, 2]) { const x = (j + 1) % 3, y = (j + 2) % 3; n[j] += (a[x] - e[x]) * (a[y] + e[y]); } }
  return n[0] * (m[0] - i[0]) + n[1] * (m[1] - i[1]) + n[2] * (m[2] - i[2]) < 0 ? q.slice().reverse() : q;
}), [0]);

/* One drawing for every car. All measurements are in metres, from the nose and from the ground, for a car of the size [length, width, height]:
   axles, r = the wheels · roof = the outline from the side · waist = the lower edge of the windows · low = the lower edge of the body
   screen, back = where the windscreen and the rear window lie · glass = the side windows · posts = the dark posts between them · doors = the door gaps
   bed = the open load bed of a pickup · tail = the rear lamps: lower edge, upper edge and how far in they reach · slide = a sliding door, on the right side */
const car = (s) => model((f, b, d, h) => {
  const [L, W, H] = s.size, X = b / L, Z = d / W, Y = h / H, half0 = W / 2 - 0.035, P = (v, x, y) => [v * X, d / 2 - x * Z, y * Y];
  const roof = along(s.roof), waist = along(s.waist), low = along(s.low || [[0, 0.3], [0.3, 0.2], [L - 0.35, 0.2], [L, 0.34]]), plan = along(s.plan || [[0, 0.72], [0.1, 0.87], [0.32, 0.96], [0.75, 1], [L - 0.6, 1], [L - 0.12, 0.95], [L, 0.88]]), lean = s.lean ?? 0.27;
  const cut = (v) => {
    const w = half0 * plan(v), a = low(v), r = roof(v), z = min(waist(v), r), g = max(0, r - z), t = min(1, g / 0.25), top = 0.95 * w - g * lean, mix = (p, q) => p + (q - p) * t, y3 = z - (1 - t) * 0.05;
    return { t, w, p: [[0.9 * w, a], [0.985 * w, a + 0.12], [w, max(a + 0.2, y3 - 0.16)], [0.965 * w, max(a + 0.22, y3)], [mix(0.87 * w, top), r - 0.012 - 0.058 * t], [mix(0.6 * w, top - 0.09), r]] };
  };
  const inside = (l, m) => l && m > l[0] && m < l[1], V = [...new Set([0, 0.1, 0.32, L - 0.12, L, ...s.roof.map((q) => q[0]), ...s.waist.map((q) => q[0]), ...s.glass, ...(s.posts || []).flatMap((v) => [v - 0.045, v + 0.045]), ...(s.bed || [])].map((v) => round(v * 1000) / 1000))].sort((p, q) => p - q), C = V.map(cut), F = {}, put = (c, ...q) => (F[c] ||= []).push(q);
  for (let k = 0; k + 1 < V.length; k++) {
    const m = (V[k] + V[k + 1]) / 2, A = C[k].p, B = C[k + 1].p, post = (s.posts || []).some((v) => abs(v - m) < 0.045), open = inside(s.bed, m);
    const colour = (j) => j < 1 ? "b" : j === 2 && m < s.head ? "head" : j === 2 && m > L - 0.13 && !s.standing ? "tail" : j === 3 && inside(s.glass, m) ? (post ? "b" : "pane") : "a";
    for (let j = 0; j < 5; j++) for (const e of [-1, 1]) put(colour(j), P(V[k], e * A[j][0], A[j][1]), P(V[k], e * A[j + 1][0], A[j + 1][1]), P(V[k + 1], e * B[j + 1][0], B[j + 1][1]), P(V[k + 1], e * B[j][0], B[j][1]));
    if (!open) put(inside(s.screen, m) || inside(s.back, m) ? "pane" : "a", P(V[k], -A[5][0], A[5][1]), P(V[k], A[5][0], A[5][1]), P(V[k + 1], B[5][0], B[5][1]), P(V[k + 1], -B[5][0], B[5][1]));
    put("b", P(V[k], -A[0][0], A[0][1]), P(V[k], A[0][0], A[0][1]), P(V[k + 1], B[0][0], B[0][1]), P(V[k + 1], -B[0][0], B[0][1]));
  }
  for (const k of [0, V.length - 1]) put("a", ...C[k].p.map(([x, y]) => P(V[k], x, y)), ...C[k].p.slice().reverse().map(([x, y]) => P(V[k], -x, y)));
  /* Flat details on the nose (e = 0) and the tail (e = 1): x as a part of the half width there. */
  const plate = (c, e, pts, both, o = 0.006) => { const w = cut(e ? L : 0).w, q = pts.map(([x, y]) => [x * w, y]); for (const k of both ? [-1, 1] : [1]) put(c, ...q.map(([x, y]) => P(e ? L + o : -o, k * x, y))); };
  const strip = (c, e, x, y1, y2, o) => plate(c, e, [[-x, y1], [x, y1], [x, y2], [-x, y2]], 0, o), n1 = roof(0), n2 = roof(L);
  strip("b", 0, 0.8, low(0) + 0.03, low(0) + 0.15); if (s.grille) strip("b", 0, s.grille[0], n1 - s.grille[2], n1 - s.grille[1], 0.008); strip("b", 1, 0.86, low(L) + 0.02, low(L) + 0.14);
  plate("head", 0, [[0.62, n1 - 0.17], [0.96, n1 - 0.15], [0.96, n1 - 0.07], [0.62, n1 - 0.09]], 1); const [t1, t2, t3] = s.tail; plate("tail", 1, [[t3, t1], [0.96, t1], [0.96, t2], [t3, t2]], 1);
  strip("head", 0, 0.32, low(0) + 0.17, low(0) + 0.27, 0.012); strip("head", 1, 0.3, s.sign, s.sign + 0.1, 0.012); if (s.rearGlass) strip("pane", 1, 0.8, ...s.rearGlass); if (s.split) strip("b", 1, 0.008, low(L) + 0.15, n2 - 0.04, 0.007);
  /* The side of the body at a height, a little outside it. */
  const side = (v, y) => { const p = cut(v).p; for (let k = 0; k + 1 < p.length; k++) if (y <= p[k + 1][1]) return p[k][0] + (p[k + 1][0] - p[k][0]) * max(0, (y - p[k][1]) / (p[k + 1][1] - p[k][1] || 1)); return p[5][0]; };
  const line = (v, y1, y2, t = 0.012, e = [-1, 1], c = "b") => { const ys = [y1, ...cut(v).p.map((q) => q[1]).filter((y) => y > y1 + 0.02 && y < y2 - 0.02), y2]; for (const k of e) ys.slice(1).forEach((y, j) => put(c, ...[[v - t / 2, ys[j]], [v + t / 2, ys[j]], [v + t / 2, y], [v - t / 2, y]].map(([x, q]) => P(x, k * (side(x, q) + 0.004), q)))); };
  for (const v of s.doors) line(v, low(v) + 0.12, waist(v) - 0.01); for (const v of s.handles || []) line(v, waist(v) - 0.13, waist(v) - 0.1, 0.17);
  if (s.slide) { const [v1, v2, y1, y2] = s.slide; for (const v of [v1, v2]) line(v, y1, y2, 0.012, [-1]); line((v2 + L) / 2 - 0.1, s.rail, s.rail + 0.025, L - v2 - 0.4, [-1]); }
  if (s.flap) line(s.flap, waist(s.flap) - 0.19, waist(s.flap) - 0.06, 0.13, [-1]);
  const R = s.r;
  for (const v of s.axles) for (const e of [-1, 1]) { const y0 = low(v) - 0.01, a0 = -Math.asin((R - y0) / (R * 1.09)), n = 12, x = half0 + 0.003; put("b", ...N(n + 1, (k) => { const a = a0 + (PI - 2 * a0) * k / n, q = P(v, e * x, R + R * 1.09 * sin(a)); return [q[0] + R * 1.09 * Y * cos(a), q[1], q[2]]; })); }
  if (s.bed) {
    const [v1, v2] = s.bed, y = s.floor, n = [v1, v2].map((v) => cut(v).p[5]), x = min(n[0][0], n[1][0]); put("tub", P(v1, -x, y), P(v1, x, y), P(v2, x, y), P(v2, -x, y));
    for (const [v, p] of [[v1, n[0]], [v2, n[1]]]) put("in", P(v, -x, y), P(v, x, y), P(v, p[0], p[1]), P(v, -p[0], p[1])); for (const e of [-1, 1]) put("in", P(v1, e * x, y), P(v2, e * x, y), P(v2, e * n[1][0], n[1][1]), P(v1, e * n[0][0], n[0][1]));
    for (const k of N(5, (k) => (k + 0.5) / 5)) put("in", ...[[v1, -1], [v2, -1], [v2, 1], [v1, 1]].map(([v, e]) => P(v, (2 * k - 1) * x + e * 0.03, y + 0.008)));
  }
  const heart = (u) => { const v = min(L - 0.4, max(0.4, u / X)), [, y, z] = [0, d / 2, (low(v) + min(waist(v), roof(v))) / 2 * Y]; return [v * X, y, z]; };
  for (const [c, q] of Object.entries(F)) if (c === "tub" || c === "in") f.sheet(c === "tub" ? "b" : "bed", q); else outward(f, c, q, heart);
  for (const v of s.axles) for (const e of [-1, 1]) {
    const w = (x) => d / 2 - e * x * Z, u = v * X, r = R * Y, x = half0 + 0.012; disc(f, "b", u, w(x - 0.2), w(x), r, r, 16);
    const flat = (c, q) => f.sheet(c, [q.map(([k, a]) => [u + k * r * cos(a), 0, r + k * r * sin(a)])].map((l) => l.map((p) => [p[0], w(x + (c === "b" ? 0.008 : 0.005)), p[2]])), [0, 1]); flat("rim", N(14, (k) => [s.steel ? 0.6 : 0.68, 2 * PI * k / 14]));
    if (s.steel) flat("b", N(8, (k) => [0.2, 2 * PI * k / 8])); else for (const k of N(5, (k) => 2 * PI * k / 5 + 0.2)) flat("b", [[0.22, k + 0.14], [0.6, k], [0.6, k + 0.8], [0.22, k + 0.7]]);
  }
  for (const e of [-1, 1]) {
    const v = s.mirror, y = waist(v) + 0.07, x = side(v, y), [m, t] = s.tall ? [0.1, 0.13] : [0.055, 0.055], q = [P(v + 0.06, e * (x - 0.04), y - t), P(v - 0.06, e * W / 2, y + t)]; f.box(s.tall ? "b" : "a", min(q[0][0], q[1][0]), max(q[0][0], q[1][0]), min(q[0][1], q[1][1]), max(q[0][1], q[1][1]), q[0][2], q[1][2]);
    if (s.rails) f.pipe("b", [0, 0.04, 0.5, 0.96, 1].map((k) => { const v = s.rails[0] + (s.rails[1] - s.rails[0]) * k; return P(v, e * (cut(v).p[5][0] - 0.03), roof(v) + (k % 1 ? 0.028 : 0)); }), 0.014, 4);
  }
});

/* Bicycles, motorcycles and trailers are drawn in metres too: u from the front, x out from the middle (left side = plus), y up. The wheels stay round when the size changes: axles = the first and the last one. */
const lane = (f, b, d, h, [L, W, H], axles) => {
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

/* One drawing for bicycles. The frame follows the geometry table: bb = the pedal axle, seat and head = the tops of the seat tube and the head tube. */
const cycle = (s) => model((f, b, d, h) => {
  const { L, R, bb, seat, head, low, electric } = s, A = [R, R], B = [L - R, R], t = lane(f, b, d, h, [L, 0.63, 1.08], [A[0], B[0]]), on = (p, q, k, x = 0) => [p[0] + (q[0] - p[0]) * k, x, p[1] + (q[1] - p[1]) * k], neck = [head[0] - 0.052, head[1] - 0.15], sat = [seat[0] + 0.055, 0.93], tube = (p, q, r, n) => t.pipe("a", [on(p, q, 0), on(p, q, 1)], r, n);
  for (const [u] of [A, B]) { t.ring("b", u, 0, R, 0.02, 18, 4); t.spokes("metal", u, 0, R, 0.02, R - 0.035, 14, 0.0022); t.disc("metal", u, -0.045, 0.045, R, 0.022, 6); t.guard("b", u, R, R + 0.022, 0.028, u < 1 ? 0.35 : -0.1, u < 1 ? PI * 0.8 : PI * 0.86); }
  tube(neck, head, 0.019); tube(bb, seat, 0.017); tube(neck, bb, electric ? 0.034 : 0.02); if (low) t.pipe("a", [on(neck, head, 0.5), [neck[0] + 0.2, 0, neck[1] - 0.2], on(bb, seat, 0.42)], 0.017); else tube([neck[0] + 0.04, head[1] - 0.04], [seat[0] - 0.01, seat[1] - 0.03], 0.016);
  t.both("a", [on(bb, B, 0.05, 0.03), on(bb, B, 1, 0.055)], 0.01, 4); t.both("a", [on(seat, B, 0.05, 0.015), on(seat, B, 1, 0.055)], 0.008, 4); t.both("a", [on(neck, A, 0, 0.03), [neck[0] - 0.09, 0.045, neck[1] - 0.2], on(neck, A, 1, 0.05)], 0.012, 4);
  t.pipe("metal", [on(seat, sat, 0), on(seat, sat, 1)], 0.013); t.hull("b", [[sat[0] - 0.15, 0.02, 0.925, 0.955], [sat[0] - 0.02, 0.045, 0.92, 0.965], [sat[0] + 0.08, 0.09, 0.93, 0.985], [sat[0] + 0.125, 0.07, 0.945, 0.98]]);
  const bar = [head[0] - 0.02, 1.05]; t.pipe("metal", [on(head, bar, 0), on(head, bar, 1)], 0.014); t.pipe("metal", [[bar[0] + 0.12, -0.22, 1.045], [bar[0], -0.12, 1.05], [bar[0], 0.12, 1.05], [bar[0] + 0.12, 0.22, 1.045]], 0.011); t.both("b", [[bar[0] + 0.11, 0.21, 1.046], [bar[0] + 0.18, 0.315, 1.04]], 0.017);
  t.disc("metal", bb[0], -0.075, -0.06, bb[1], 0.085, 14); t.pipe("metal", [[bb[0], -0.08, bb[1]], [bb[0] - 0.12, -0.09, bb[1] - 0.115]], 0.01, 4); t.pipe("metal", [[bb[0], 0.06, bb[1]], [bb[0] + 0.12, 0.09, bb[1] + 0.115]], 0.01, 4); t.box("b", bb[0] - 0.165, bb[0] - 0.075, -0.18, -0.09, bb[1] - 0.128, bb[1] - 0.102); t.box("b", bb[0] + 0.075, bb[0] + 0.165, 0.09, 0.18, bb[1] + 0.102, bb[1] + 0.128);
  t.sheet("b", [[on(bb, B, 0, -0.07), on(bb, B, 1, -0.07)].flatMap((p, k) => (k ? [[p[0] + 0.04, p[1], p[2] - 0.045], [p[0] + 0.04, p[1], p[2] + 0.045]] : [[p[0] - 0.02, p[1], p[2] + 0.095], [p[0] - 0.02, p[1], p[2] - 0.095]]))], [0, 1]);
  /* Carrier, stand and lamps. */
  t.both("b", [[B[0] - 0.24, 0.06, 0.74], [B[0] + 0.2, 0.06, 0.745]], 0.008, 4); t.both("b", [[B[0] + 0.1, 0.06, 0.745], [B[0], 0.06, R]], 0.006, 4); for (const k of [0, 1, 2]) t.pipe("b", [-1, 1].map((e) => [B[0] - 0.22 + k * 0.2, e * 0.06, 0.745]), 0.006, 4); t.pipe("metal", [[bb[0] + 0.12, 0.05, bb[1] + 0.01], [bb[0] + 0.2, 0.17, 0.006]], 0.009, 4);
  t.box("light", neck[0] - 0.065, neck[0] - 0.005, -0.03, 0.03, neck[1] + 0.02, neck[1] + 0.08); t.box("tail", B[0] + 0.2, B[0] + 0.225, -0.04, 0.04, 0.71, 0.75);
  if (electric) { t.disc("b", bb[0] - 0.01, -0.055, 0.055, bb[1] + 0.02, 0.095, 12); const g = [neck[0] - bb[0], neck[1] - bb[1]], l = Math.hypot(...g), [p, q] = [g[0] / l, g[1] / l], at = (k, o) => [bb[0] + p * k - q * o, bb[1] + q * k + p * o], c = [[0.13, 0.05], [0.475, 0.05], [0.475, -0.034], [0.13, -0.034]].map(([k, o]) => at(k, -o)); f.loft("b", [-0.036, 0.036].map((x) => c.map(([u, y]) => t.P(u, x, y)))); t.box("b", bar[0] - 0.05, bar[0] + 0.02, -0.035, 0.035, 1.06, 1.075); }
});

/* A cardboard box with tape along the middle of the top and down the ends, and a label. turned = the tape goes the other way. */
const carton = (f, c, u1, u2, w1, w2, y1, y2, turned) => {
  const o = 0.0015, t = 0.025; f.box(c, u1, u2, w1, w2, y1, y2); const [m, n] = [(u1 + u2) / 2, (w1 + w2) / 2], l = min(0.12, (u2 - u1) * 0.4), k = min(0.08, (w2 - w1) * 0.32, (y2 - y1) * 0.6), y = y2 - min(0.09, (y2 - y1) * 0.35);
  f.sheet("b", turned ? [[[m - t, w1, y2 + o], [m + t, w1, y2 + o], [m + t, w2, y2 + o], [m - t, w2, y2 + o]], ...[w1 - o, w2 + o].map((w) => [[m - t, w, y], [m + t, w, y], [m + t, w, y2], [m - t, w, y2]])] : [[[u1, n - t, y2 + o], [u2, n - t, y2 + o], [u2, n + t, y2 + o], [u1, n + t, y2 + o]], ...[u1 - o, u2 + o].map((u) => [[u, n - t, y], [u, n + t, y], [u, n + t, y2], [u, n - t, y2]])], [0, 1]);
  const a = turned ? u1 + 0.02 : u2 - l - 0.03, e = turned ? w1 + 0.02 : w1 + 0.012, v = y2 + 2 * o; f.sheet("label", [[[a, e, v], [a + l, e, v], [a + l, e + k, v], [a, e + k, v]]], [0, 1]); f.sheet("ink", N(3, (j) => [[a + l * 0.1, e + k * (0.2 + j * 0.25), v + o], [a + l * (0.8 - j * 0.15), e + k * (0.2 + j * 0.25), v + o], [a + l * (0.8 - j * 0.15), e + k * (0.28 + j * 0.25), v + o], [a + l * 0.1, e + k * (0.28 + j * 0.25), v + o]]), [0, 1]);
};

export const drawings = () => ({
  /* Five-door hatchback: a short bonnet, a long roof and a steep tail. */
  carHatchback: car({ size: [4.28, 1.79, 1.46], axles: [0.86, 3.49], r: 0.32, head: 0.3, tail: [0.8, 0.94, 0.58], sign: 0.62, grille: [0.6, 0.1, 0.16],
    roof: [[0, 0.7], [0.12, 0.79], [0.45, 0.87], [1.05, 0.96], [1.45, 1.19], [1.85, 1.39], [2.2, 1.45], [2.65, 1.46], [3.4, 1.43], [3.92, 1.36], [4.17, 1.05], [4.28, 1.0]], waist: [[0, 0.84], [1.05, 0.94], [3.3, 1.0], [4.17, 1.04], [4.28, 1.0]],
    screen: [1.05, 1.85], back: [3.92, 4.17], glass: [1.3, 3.56], posts: [2.38, 3.2], doors: [1.32, 2.4, 3.2], handles: [2.24, 3.04], mirror: 1.5 }),
  /* Estate car: low and long, with the roof at full height almost to the tail, and rails. */
  carEstate: car({ size: [4.76, 1.85, 1.43], axles: [0.87, 3.74], r: 0.33, head: 0.32, tail: [0.72, 0.96, 0.78], sign: 0.6, grille: [0.56, 0.06, 0.24],
    roof: [[0, 0.72], [0.12, 0.8], [0.5, 0.88], [1.3, 0.95], [1.7, 1.17], [2.1, 1.35], [2.45, 1.4], [2.9, 1.405], [3.7, 1.38], [4.38, 1.34], [4.65, 1.05], [4.76, 1.01]], waist: [[0, 0.84], [1.3, 0.92], [3.6, 0.98], [4.65, 1.04], [4.76, 1.01]],
    screen: [1.3, 2.1], back: [4.38, 4.65], glass: [1.55, 4.36], posts: [2.66, 3.62], doors: [1.58, 2.68, 3.56], handles: [2.52, 3.4], mirror: 1.76, rails: [2.35, 4.2] }),
  /* Saloon car: three steps from the side, with a boot lid behind the rear window. */
  carSedan: car({ size: [4.71, 1.83, 1.44], axles: [0.81, 3.66], r: 0.33, head: 0.3, tail: [0.78, 0.92, 0.5], sign: 0.62, grille: [0.36, 0.06, 0.22],
    roof: [[0, 0.7], [0.12, 0.78], [0.5, 0.87], [1.4, 0.96], [1.8, 1.2], [2.2, 1.39], [2.6, 1.44], [3.05, 1.42], [3.5, 1.33], [4.05, 1.07], [4.2, 1.05], [4.6, 1.04], [4.71, 0.98]], waist: [[0, 0.84], [1.4, 0.93], [3.6, 0.99], [4.05, 1.03], [4.71, 0.98]],
    screen: [1.4, 2.2], back: [3.5, 4.05], glass: [1.65, 3.78], posts: [2.72, 3.52], doors: [1.66, 2.74, 3.55], handles: [2.58, 3.42], mirror: 1.85 }),
  /* Small electric city car: short, round and tall, with two doors, no grille and a charging flap at the back. */
  carSmallElectric: car({ size: [3.63, 1.68, 1.53], axles: [0.66, 2.98], r: 0.31, head: 0.24, tail: [0.68, 0.86, 0.74], sign: 0.58, flap: 3.12, lean: 0.25,
    roof: [[0, 0.7], [0.1, 0.82], [0.35, 0.94], [0.72, 1.02], [1.05, 1.24], [1.4, 1.44], [1.75, 1.52], [2.1, 1.53], [2.7, 1.47], [3.05, 1.37], [3.4, 1.09], [3.55, 1.0], [3.63, 0.92]], waist: [[0, 0.86], [0.72, 0.98], [2.9, 1.04], [3.4, 1.07], [3.63, 0.92]],
    screen: [0.72, 1.4], back: [3.05, 3.4], glass: [0.98, 3.05], posts: [2.3], doors: [1.0, 2.32], handles: [2.14], mirror: 1.16 }),
  /* Panel van: a short nose, a high flat roof and no windows behind the driver. The sliding door is on the right side. */
  carVan: car({ size: [4.9, 1.9, 1.99], axles: [0.91, 3.91], r: 0.34, head: 0.3, tail: [0.85, 1.4, 0.88], sign: 0.62, grille: [0.6, 0.08, 0.2], lean: 0.11, steel: 1, tall: 1, standing: 1, split: 1, rearGlass: [1.22, 1.72],
    roof: [[0, 0.9], [0.12, 1.02], [0.72, 1.16], [1.1, 1.52], [1.5, 1.86], [1.8, 1.96], [2.4, 1.99], [4.5, 1.98], [4.8, 1.95], [4.9, 1.88]], waist: [[0, 1.02], [0.72, 1.13], [1.8, 1.18], [4.9, 1.2]], plan: [[0, 0.78], [0.12, 0.9], [0.4, 0.98], [0.75, 1], [4.7, 1], [4.9, 0.97]],
    screen: [0.72, 1.5], glass: [0.98, 2.14], posts: [1.32], doors: [1.24, 2.2], handles: [2.02], slide: [2.26, 3.32, 0.34, 1.86], rail: 1.24, mirror: 1.16 }),
  /* Pickup with two rows of seats and an open load bed. */
  carPickup: car({ size: [5.33, 1.86, 1.82], axles: [1, 4.085], r: 0.39, head: 0.3, tail: [0.82, 1.1, 0.8], sign: 0.5, grille: [0.62, 0.06, 0.32], lean: 0.24, standing: 1, bed: [3.72, 5.24], floor: 0.78,
    roof: [[0, 0.94], [0.12, 1.03], [0.5, 1.1], [1.36, 1.17], [1.72, 1.47], [2.1, 1.74], [2.4, 1.81], [2.9, 1.82], [3.38, 1.76], [3.62, 1.2], [3.66, 1.17], [5.33, 1.17]], waist: [[0, 1.05], [1.36, 1.15], [3.62, 1.2], [3.66, 1.17], [5.33, 1.17]], low: [[0, 0.48], [0.35, 0.36], [4.9, 0.4], [5.33, 0.5]], plan: [[0, 0.76], [0.12, 0.88], [0.4, 0.97], [0.8, 1], [5.2, 1], [5.33, 0.97]],
    screen: [1.36, 2.1], back: [3.38, 3.62], glass: [1.62, 3.45], posts: [2.6], doors: [1.66, 2.62, 3.5, 3.68], handles: [2.44, 3.32], mirror: 1.8 }),
  /* Naked motorcycle with a round-shouldered tank, an exhaust on the right and wide tyres. */
  motorcycle: model((f, b, d, h) => {
    const R = 0.3, Q = 0.315, A = 0.3, B = 1.7, t = lane(f, b, d, h, [2.085, 0.78, 1.105], [A, B]);
    for (const [u, r, w] of [[A, R, 0.056], [B, Q, 0.078]]) { t.ring("b", u, 0, r, w, 16, 5); t.ring("rim", u, 0, r, 0.024, 12, 3, r - 2 * w + 0.004); t.spokes("rim", u, 0, r, 0.02, r - 2 * w, 5, 0.018); t.disc("metal", u, -0.085, 0.085, r, 0.035, 6); t.disc("metal", u, 0.066, 0.072, r, u < 1 ? 0.12 : 0.09, 10); }
    t.both("metal", [[A, 0.095, R], [0.47, 0.095, 0.67], [0.592, 0.095, 0.93]], 0.024); t.guard("a", A, R, R + 0.03, 0.07, 0.5, 2.5, 5); t.box("b", 0.5, 0.62, -0.12, 0.12, 0.88, 0.91);
    t.hull("b", [[0.42, 0.06, 0.78, 0.9], [0.5, 0.1, 0.75, 0.95], [0.58, 0.08, 0.78, 0.95]]); t.sheet("light", [[[0.416, -0.05, 0.795], [0.416, 0.05, 0.795], [0.416, 0.05, 0.885], [0.416, -0.05, 0.885]]], [0, 1]); t.box("b", 0.53, 0.61, -0.06, 0.06, 0.97, 1.03);
    t.pipe("metal", [[0.75, -0.3, 1.0], [0.63, -0.14, 0.965], [0.63, 0.14, 0.965], [0.75, 0.3, 1.0]], 0.013); t.both("b", [[0.74, 0.27, 0.997], [0.79, 0.39, 1.0]], 0.019); t.both("b", [[0.72, 0.25, 0.99], [0.69, 0.31, 1.08]], 0.007, 4); for (const e of [-1, 1]) t.box("b", 0.675, 0.7, e * 0.32 - 0.06, e * 0.32 + 0.06, 1.045, 1.105);
    t.hull("a", [[0.64, 0.09, 0.79, 0.92], [0.76, 0.15, 0.73, 0.985], [0.92, 0.15, 0.74, 0.985], [1.06, 0.11, 0.76, 0.9], [1.13, 0.08, 0.77, 0.83]]);
    t.hull("b", [[0.68, 0.12, 0.3, 0.46], [0.84, 0.17, 0.24, 0.52], [1.08, 0.17, 0.26, 0.5], [1.2, 0.12, 0.34, 0.5]]); t.hull("metal", [[0.68, 0.13, 0.48, 0.68], [0.82, 0.14, 0.46, 0.74], [0.96, 0.12, 0.48, 0.72]], 0, 0.12); for (const e of [-1, 1]) t.disc("metal", 1.02, e * 0.18 - 0.012, e * 0.18 + 0.012, 0.39, 0.075, 8);
    t.box("b", 0.61, 0.65, -0.13, 0.13, 0.42, 0.72); t.both("b", [[0.62, 0.05, 0.86], [0.95, 0.15, 0.74], [1.17, 0.13, 0.46]], 0.022); t.both("metal", [[1.16, 0.12, 0.42], [B, 0.12, Q]], 0.026);
    t.pipe("metal", [[0.7, -0.07, 0.52], [0.64, -0.09, 0.34], [0.74, -0.1, 0.18], [1.08, -0.13, 0.17], [1.2, -0.17, 0.21]], 0.03); t.pipe("b", [[1.18, -0.18, 0.21], [1.52, -0.2, 0.32]], 0.052, 8);
    t.hull("b", [[1.06, 0.09, 0.755, 0.815], [1.22, 0.14, 0.735, 0.805], [1.42, 0.13, 0.76, 0.83], [1.48, 0.11, 0.8, 0.885], [1.82, 0.08, 0.86, 0.925]]); t.hull("a", [[1.12, 0.1, 0.62, 0.74], [1.45, 0.1, 0.7, 0.79], [1.88, 0.05, 0.84, 0.885]]); t.box("tail", 1.875, 1.9, -0.05, 0.05, 0.845, 0.885);
    t.pipe("b", [[1.72, 0, 0.8], [2.04, 0, 0.6]], 0.016, 4); t.sheet("light", [[[2.075, -0.09, 0.5], [2.075, 0.09, 0.5], [2.03, 0.09, 0.64], [2.03, -0.09, 0.64]]], [0, 1]); t.both("metal", [[1.18, 0.14, 0.34], [1.18, 0.25, 0.34]], 0.012, 4); t.pipe("metal", [[1.1, 0.13, 0.26], [1.18, 0.25, 0.005]], 0.012, 4);
  }),
  /* Moped with a flat floor for the feet, a shield in front of the legs and small wheels under round covers. */
  moped: model((f, b, d, h) => {
    const R = 0.229, Q = 0.236, A = 0.25, B = 1.58, t = lane(f, b, d, h, [1.87, 0.735, 1.14], [A, B]), post = (c, l, n) => f.rings(c, l.map(([u, ru, x, y]) => { const p = t.P(u, 0, y); return [p[0], p[1], ru * t.Y, x * d / 0.735, p[2]]; }), n);
    for (const [u, r] of [[A, R], [B, Q]]) { t.ring("b", u, 0, r, 0.052, 18, 6); t.disc("rim", u, -0.035, 0.035, r, r - 0.085, 14); t.disc("b", u, -0.05, 0.05, r, 0.035, 8); }
    t.hull("a", [[0, 0.03, 0.27, 0.34], [0.08, 0.075, 0.3, 0.44], [0.24, 0.095, 0.32, 0.52], [0.4, 0.085, 0.3, 0.48], [0.5, 0.04, 0.27, 0.36]], 0, 0.35); t.pipe("metal", [[A, 0.07, R], [0.33, 0.06, 0.4]], 0.022);
    post("a", [[0.52, 0.05, 0.13, 0.27], [0.515, 0.05, 0.2, 0.4], [0.545, 0.05, 0.235, 0.62], [0.585, 0.05, 0.2, 0.82], [0.61, 0.045, 0.09, 0.93]], 12); t.box("b", 0.58, 0.68, -0.15, 0.15, 0.5, 0.74);
    t.hull("a", [[0.52, 0.17, 0.22, 0.29], [0.75, 0.2, 0.2, 0.28], [1.0, 0.18, 0.21, 0.31]], 0, 0.2); t.box("b", 0.6, 0.95, -0.15, 0.15, 0.28, 0.292);
    t.hull("a", [[0.93, 0.12, 0.25, 0.66], [1.06, 0.18, 0.25, 0.7], [1.3, 0.215, 0.27, 0.72], [1.55, 0.205, 0.34, 0.72], [1.74, 0.14, 0.42, 0.71], [1.83, 0.07, 0.5, 0.68]], 0, 0.25); for (const e of [-1, 1]) t.sheet("b", [[[1.12, e * 0.2, 0.44], [1.5, e * 0.217, 0.5], [1.5, e * 0.217, 0.512], [1.12, e * 0.2, 0.452]]], [0, 1]);
    t.hull("b", [[0.9, 0.09, 0.67, 0.74], [1.04, 0.15, 0.7, 0.785], [1.3, 0.15, 0.72, 0.79], [1.42, 0.14, 0.72, 0.81], [1.7, 0.1, 0.71, 0.775]]); t.pipe("metal", [[1.68, -0.1, 0.72], [1.8, -0.09, 0.77], [1.8, 0.09, 0.77], [1.68, 0.1, 0.72]], 0.01, 4);
    t.hull("a", [[0.5, 0.075, 0.92, 1.03], [0.58, 0.11, 0.9, 1.06], [0.7, 0.09, 0.92, 1.04]]); { const p = t.P(0.497, 0, 0.975), r = 0.055; wheel(f, "light", p[0] - 0.012 * t.Y, p[0], p[1], p[2], r * d / 0.735, r * t.Y, 12); }
    t.both("a", [[0.6, 0.08, 0.98], [0.66, 0.24, 0.99]], 0.024); t.both("b", [[0.66, 0.22, 0.99], [0.69, 0.3675, 0.985]], 0.02); t.both("metal", [[0.62, 0.17, 1.0], [0.62, 0.23, 1.08]], 0.007, 4); for (const e of [-1, 1]) { const p = t.P(0.62, e * 0.24, 1.09); wheel(f, "b", p[0], p[0] + 0.02, p[1], p[2], 0.05 * d / 0.735, 0.05 * t.Y, 10); }
    t.sheet("metal", N(3, (k) => { const y = 0.6 + k * 0.05, u = 0.488 + (y - 0.55) * 0.18; return [[u, -0.05, y], [u, 0.05, y], [u + 0.004, 0.05, y + 0.02], [u + 0.004, -0.05, y + 0.02]]; }), [0, 1]);
    t.hull("metal", [[1.25, 0.04, 0.17, 0.27], [1.45, 0.05, 0.17, 0.3], [1.72, 0.045, 0.22, 0.33]], -0.15); t.box("tail", 1.8, 1.85, -0.05, 0.05, 0.6, 0.66); t.sheet("light", [[[1.87, -0.07, 0.36], [1.87, 0.07, 0.36], [1.845, 0.07, 0.5], [1.845, -0.07, 0.5]]], [0, 1]); t.pipe("b", [[1.75, 0, 0.55], [1.855, 0, 0.45]], 0.02, 4); t.pipe("metal", [[1.05, 0.1, 0.25], [1.12, 0.22, 0.005]], 0.011, 4);
  }),
  /* Upright town bicycle with a carrier, mudguards and a chain case. */
  bicycle: cycle({ L: 1.791, R: 0.346, bb: [0.996, 0.276], seat: [1.152, 0.772], head: [0.589, 0.901] }),
  /* Low-step electric bicycle: the battery lies in the thick lower tube and the motor sits at the pedals. */
  electricBicycle: cycle({ L: 1.83, R: 0.349, bb: [1.036, 0.284], seat: [1.165, 0.765], head: [0.577, 0.887], low: 1, electric: 1 }),
  /* Pram with a lying carrycot, a hood at the front end, a basket and a handle to the right. */
  pram: model((f, b, d, h) => {
    const t = lane(f, b, d, h, [1.064, 0.6, 1.085], [0.108, 0.76]);
    for (const [u, r, x] of [[0.108, 0.108, 0.2], [0.76, 0.152, 0.275]]) { for (const e of [-1, 1]) { t.ring("b", u, e * x, r, 0.022, 14, 5); t.disc("metal", u, e * x - 0.012, e * x + 0.012, r, r * 0.3, 8); t.spokes("metal", u, e * x, r, 0.02, r - 0.03, 5, 0.009); } t.pipe("metal", [[u, -x, r], [u, x, r]], 0.01, 4); }
    t.both("metal", [[0.108, 0.17, 0.12], [0.2, 0.225, 0.24], [0.62, 0.25, 0.66], [0.96, 0.245, 1.0], [1.045, 0.225, 1.065]], 0.013); t.both("metal", [[0.76, 0.25, 0.16], [0.42, 0.24, 0.46]], 0.012); t.pipe("b", [[1.045, -0.23, 1.066], [1.045, 0.23, 1.066]], 0.018, 6);
    t.hull("a", [[0.06, 0.13, 0.55, 0.7], [0.12, 0.19, 0.5, 0.735], [0.24, 0.21, 0.48, 0.74], [0.72, 0.21, 0.48, 0.74], [0.84, 0.19, 0.5, 0.735], [0.9, 0.13, 0.55, 0.7]]); t.hull("b", [[0.47, 0.19, 0.725, 0.775], [0.55, 0.212, 0.72, 0.785], [0.8, 0.2, 0.72, 0.765], [0.88, 0.14, 0.7, 0.74]]);
    const rib = (a) => N(9, (k) => { const g = PI * k / 8, r = 0.335 * sin(g) ** 0.5; return [0.4 - r * cos(a), 0.212 * cos(g), 0.735 + r * 0.98 * sin(a)]; }), ribs = [0.02, 0.5, 1.0, 1.5, 1.85].map(rib); t.sheet("b", ribs.slice(1).flatMap((q, j) => N(8, (k) => [ribs[j][k], ribs[j][k + 1], q[k + 1], q[k]])), [0, 1]);
    t.hull("b", [[0.24, 0.17, 0.2, 0.32], [0.45, 0.19, 0.18, 0.33], [0.68, 0.17, 0.2, 0.36]], 0, 0.15);
  }),
  /* Open trailer with one axle, a drawbar with a small support wheel, and a tailgate. */
  utilityTrailer: model((f, b, d, h) => {
    const R = 0.281, u1 = 1, u2 = 3.09, A = 2.13, x = 0.61, y1 = 0.5, y2 = 0.87, w = 0.025, t = lane(f, b, d, h, [3.11, 1.59, 0.87]), k = (u) => t.P(u, 0, 0)[0];
    for (const [c, ...q] of [["a", u1, u1 + w, -x, x, y1, y2], ["a", u2 - w, u2, -x, x, y1, y2], ["a", u1, u2, -x, -x + w, y1, y2], ["a", u1, u2, x - w, x, y1, y2], ["floor", u1, u2, -x, x, y1 - 0.02, y1 + 0.02]]) t.box(c, ...q);
    for (const e of [-1, 1]) { for (const y of [y1, 0.68, y2 - 0.03]) t.box("metal", u1, u2, e > 0 ? x : -x - 0.012, e > 0 ? x + 0.012 : -x, y, y + 0.03); for (const u of [u1, 1.7, 2.36, u2 - 0.04]) t.box("metal", u, u + 0.04, e > 0 ? x : -x - 0.018, e > 0 ? x + 0.018 : -x, y1, y2); t.box("metal", u1 + 0.05, u2, e * 0.42 - 0.03, e * 0.42 + 0.03, 0.4, y1 - 0.02); }
    t.both("metal", [[0.3, 0.03, 0.4], [1.15, 0.45, 0.42]], 0.03, 4); t.pipe("metal", [[0.12, 0, 0.42], [1.0, 0, 0.42]], 0.032, 6); t.hull("b", [[0, 0.03, 0.4, 0.46], [0.06, 0.045, 0.38, 0.48], [0.22, 0.035, 0.4, 0.47]]); t.pipe("b", [[0.1, 0, 0.47], [0.24, 0, 0.55]], 0.014, 4);
    t.pipe("metal", [[0.5, 0.09, 0.16], [0.5, 0.09, 0.66]], 0.022, 6); t.disc("b", 0.5, 0.065, 0.115, 0.09, 0.09, 12); t.pipe("metal", [[A, -0.62, R], [A, 0.62, R]], 0.03, 6);
    for (const e of [-1, 1]) {
      const at = (r, g, x) => { const p = t.P(A, x, 0); return [p[0] + r * t.Y * cos(g), p[1], (R + r * sin(g)) * t.Y]; }, r = R * t.Y, p = (x) => t.P(A, x, 0)[1], [a, c] = [p(e * 0.645), p(e * 0.785)]; disc(f, "b", k(A), a, c, r, r, 18); f.sheet("rim", [N(12, (j) => at(0.175, 2 * PI * j / 12, e * 0.788))], [0, 1]); f.sheet("b", N(5, (j) => 2 * PI * j / 5).map((g) => [[0.1, g], [0.15, g - 0.2], [0.15, g + 0.2]].map(([q, j]) => at(q, j, e * 0.791))), [0, 1]);
      const G = [-0.1, 0.45, 1, PI / 2, 2.14, 2.69, 3.24]; f.sheet("b", G.slice(1).flatMap((g, j) => [[at(0.33, G[j], e * 0.625), at(0.33, g, e * 0.625), at(0.33, g, e * 0.795), at(0.33, G[j], e * 0.795)], [at(0.33, G[j], e * 0.795), at(0.33, g, e * 0.795), at(0.295, g, e * 0.795), at(0.295, G[j], e * 0.795)]]), [0, 1]);
      t.box("tail", u2, 3.11, e > 0 ? 0.42 : -0.6, e > 0 ? 0.6 : -0.42, 0.42, 0.49); t.box("b", u2, 3.105, e * 0.4 - 0.03, e * 0.4 + 0.03, 0.72, 0.8);
    }
    t.box("light", u2, 3.105, -0.26, 0.26, 0.42, 0.52);
  }),
  /* Caravan with one axle: a sloping front with a window, a door on the right side and hatches in the roof. */
  caravan: model((f, b, d, h) => {
    const R = 0.298, A = 4.2, W = 1.15, t = lane(f, b, d, h, [6.63, 2.3, 2.58]), body = [[1.42, 0.44], [1.36, 0.95], [1.42, 1.42], [1.74, 2.22], [2.12, 2.48], [2.5, 2.52], [6.15, 2.52], [6.5, 2.38], [6.63, 1.6], [6.6, 0.55], [6.5, 0.44]], mid = [4, 1.4], small = body.map(([u, y]) => [u + (mid[0] - u) * 0.02, y + (mid[1] - y) * 0.05]);
    f.loft("a", [[-W, small], [-W + 0.06, body], [W - 0.06, body], [W, small]].map(([x, l]) => l.map(([u, y]) => t.P(u, x, y)))); const face = (c, x, l) => t.sheet(c, [l.map(([u, y]) => [u, x, y])], [0, 1]), pane = (e, u1, u2, y1, y2) => { face("frame", e * (W + 0.003), [[u1 - 0.03, y1 - 0.03], [u2 + 0.03, y1 - 0.03], [u2 + 0.03, y2 + 0.03], [u1 - 0.03, y2 + 0.03]]); face("pane", e * (W + 0.006), [[u1, y1], [u2, y1], [u2, y2], [u1, y2]]); };
    pane(1, 1.95, 3.0, 1.35, 1.9); pane(1, 3.45, 4.1, 1.5, 1.9); pane(1, 5.0, 6.0, 1.35, 1.9); pane(-1, 1.95, 3.0, 1.35, 1.9); pane(-1, 5.2, 6.0, 1.35, 1.9);
    face("frame", -W - 0.003, [[3.42, 0.5], [4.02, 0.5], [4.02, 2.24], [3.42, 2.24]]); face("a", -W - 0.006, [[3.45, 0.53], [3.99, 0.53], [3.99, 2.21], [3.45, 2.21]]); face("pane", -W - 0.009, [[3.55, 1.45], [3.89, 1.45], [3.89, 1.95], [3.55, 1.95]]); face("b", -W - 0.009, [[3.89, 1.15], [3.95, 1.15], [3.95, 1.28], [3.89, 1.28]]);
    for (const e of [-1, 1]) { const x = e * (W + 0.004), l = e > 0 ? [[1.5, 6.55]] : [[1.5, 3.38], [4.06, 6.55]]; for (const [p, q] of l) { face("b", x, [[p, 1.02], [q, 1.02], [q, 1.14], [p, 1.14]]); face("frame", x, [[p, 0.5], [q, 0.5], [q, 0.62], [p, 0.62]]); } }
    const slant = (u1, y1, u2, y2, k) => { const at = (q) => [u1 + (u2 - u1) * q - 0.012, y1 + (y2 - y1) * q]; return [[...at(k[0])], [...at(k[1])]]; }; { const [p, q] = slant(1.42, 1.42, 1.74, 2.22, [0.04, 0.92]); t.sheet("pane", [[[p[0], -0.85, p[1]], [p[0], 0.85, p[1]], [q[0], 0.85, q[1]], [q[0], -0.85, q[1]]]], [0, 1]); } { const [p, q] = slant(6.63, 1.6, 6.5, 2.38, [0.05, 0.75]); t.sheet("pane", [[[p[0] + 0.024, -0.7, p[1]], [p[0] + 0.024, 0.7, p[1]], [q[0] + 0.024, 0.7, q[1]], [q[0] + 0.024, -0.7, q[1]]]], [0, 1]); }
    t.box("frame", 2.7, 3.4, -0.35, 0.35, 2.5, 2.58); t.box("frame", 5.0, 5.4, -0.2, 0.2, 2.5, 2.57); t.box("frame", 1.55, 6.45, -1.0, 1.0, 0.34, 0.45);
    for (const e of [-1, 1]) {
      const p = t.P(A, 0, 0)[0], r = R * t.Y, w = (x) => t.P(0, e * x, 0)[1], G = N(13, (k) => -0.35 + (PI + 0.7) * k / 12); f.sheet("frame", [G.map((g) => [p + 0.37 * t.Y * cos(g), w(W + 0.005), max(0.44, R + 0.37 * sin(g)) * t.Y])], [0, 1]); disc(f, "tyre", p, w(0.95), w(1.13), r, r, 18); disc(f, "tyre", p, w(1.13), w(W + 0.007), r, r, 18); f.sheet("rim", [N(12, (k) => [p + 0.19 * t.Y * cos(PI * k / 6), w(W + 0.01), r + 0.19 * t.Y * sin(PI * k / 6)])], [0, 1]);
      for (const u of [1.75, 6.2]) t.pipe("metal", [[u, e * 0.8, 0.4], [u + 0.12, e * 0.8, 0.012]], 0.02, 4); const q = [6.56, 6.625]; t.box("tail", ...q, e > 0 ? 0.88 : -1.06, e > 0 ? 1.06 : -0.88, 0.68, 1.0);
    }
    t.both("metal", [[0.25, 0.04, 0.42], [1.6, 0.55, 0.42]], 0.035, 4); t.hull("tyre", [[0, 0.03, 0.4, 0.46], [0.08, 0.05, 0.38, 0.49], [0.4, 0.04, 0.4, 0.47]]); t.pipe("metal", [[0.62, 0.02, 0.16], [0.62, 0.02, 0.78]], 0.025, 6); t.disc("tyre", 0.62, -0.03, 0.07, 0.1, 0.1, 12); t.box("light", 6.6, 6.63, -0.26, 0.26, 0.72, 0.83);
  }),
  /* Roof box for a car: a lid over a darker lower part, pointed at the front. It is placed at the height of the roof. */
  roofBox: model((f, b, d, h) => {
    const t = lane(f, b, d, h, [2.15, 0.89, 0.43]), l = [[0, 0.24, 0.1, 0.15, 0.17], [0.1, 0.33, 0.06, 0.15, 0.25], [0.4, 0.41, 0.045, 0.15, 0.36], [0.9, 0.44, 0.04, 0.15, 0.42], [1.6, 0.445, 0.04, 0.15, 0.43], [1.98, 0.43, 0.045, 0.15, 0.39], [2.1, 0.4, 0.06, 0.15, 0.33], [2.15, 0.35, 0.09, 0.15, 0.24]];
    t.hull("b", l.map(([u, x, y1, y2]) => [u, x * 0.985, y1, y2 + 0.01]), 0, 0.35); t.hull("a", l.map(([u, x, , y1, y2]) => [u, x, y1, y2]), 0, 0.28); for (const u of [0.62, 1.42]) for (const e of [-1, 1]) t.box("b", u, u + 0.12, e * 0.3 - 0.05, e * 0.3 + 0.05, 0, 0.06);
    for (const e of [-1, 1]) for (const u of [0.55, 1.6]) t.box("metal", u, u + 0.07, e > 0 ? 0.43 : -0.445, e > 0 ? 0.445 : -0.43, 0.12, 0.165); for (const e of [-1, 1]) t.pipe("b", [0.42, 0.95, 1.6, 1.95].map((u, k) => [u, e * 0.2, [0.365, 0.425, 0.435, 0.4][k] - 0.004]), 0.009, 4);
  }),
  /* Bicycle rack on the ground: one pair of bent bars for every front wheel. */
  bikeRack: model((f, b, d, h) => {
    const n = min(22, max(1, round(b / 0.35))), corners = n > 12 ? 3 : 5, s = b / n, r = min(0.011, h * 0.05), g = 0.03; for (const w of [r, d - r]) f.pipe("a", [[0, w, r], [b, w, r]], r, 6);
    for (const k of N(n, (k) => (k + 0.5) * s)) for (const e of [-1, 1]) f.pipe("a", [[k + e * g, r, r], [k + e * g, d * 0.12, h * 0.62], [k + e * g, d * 0.32, h - r], [k + e * g, d * 0.62, h - r], [k + e * g, d * 0.88, h * 0.5], [k + e * g, d - r, r]], r * 0.85, corners); for (const u of [0, b - 0.05]) for (const w of [0, d - 0.05]) f.box("b", u, u + 0.05, w, w + 0.05, 0, 0.006);
  }),
  /* Carport with posts, braces and a flat roof on beams. A longer one gets more posts, a wider one more room between them. */
  carport: model((f, b, d, h) => {
    const p = 0.12, y = h - 0.17, i = min(0.25, b * 0.1), e = d * 0.09, m = max(2, round(d / 2.6) + 1), n = min(20, max(3, round(d / 0.6))), J = (d - 0.1) / (n - 1), q = (u, w1, w2, y1, y2) => { const g = Math.sign(w2 - w1); f.loft("a", [u, u + 0.07].map((v) => [[v, w1, y1], [v, w1 + g * 0.1, y1], [v, w2, y2], [v, w2 - g * 0.1, y2]])); };
    for (const u of [i, b - i - p]) { f.box("a", u + 0.02, u + p - 0.02, 0.03, d - 0.03, y - 0.14, y); N(m, (k) => e + (d - 2 * e - p) * k / (m - 1)).forEach((w, k) => { f.box("metal", u + 0.01, u + p - 0.01, w + 0.01, w + p - 0.01, 0, 0.05); f.box("a", u, u + p, w, w + p, 0.05, y - 0.1); if (k < m - 1) q(u + 0.025, w + p - 0.05, w + p + 0.45, y - 0.6, y - 0.13); if (k) q(u + 0.025, w + 0.05, w - 0.45, y - 0.6, y - 0.13); }); }
    N(n, (k) => f.box("a", 0.03, b - 0.03, 0.03 + J * k, 0.07 + J * k, y, y + 0.1)); for (const u of [0, b - 0.022]) f.box("a", u, u + 0.022, 0, d, y - 0.02, h - 0.012); for (const w of [0, d - 0.022]) f.box("a", 0.022, b - 0.022, w, w + 0.022, y - 0.02, h - 0.012); f.box("wood", 0.022, b - 0.022, 0.022, d - 0.022, h - 0.07, h - 0.04); f.box("b", 0.004, b - 0.004, 0.004, d - 0.004, h - 0.04, h);
    const k = max(1, round(d / 1.1)); f.sheet("seam", N(k - 1, (j) => { const w = (j + 1) * d / k; return [[0.01, w - 0.012, h + 0.001], [b - 0.01, w - 0.012, h + 0.001], [b - 0.01, w + 0.012, h + 0.001], [0.01, w + 0.012, h + 0.001]]; }), [0, 1]);
  }),
  /* Parcel box that stands on the ground: one wide flap that is pulled down, with a handle and a lock, and a sign with a parcel. */
  parcelBox: model((f, b, d, h) => {
    const t = 0.012, w = min(0.32, b * 0.84), z1 = h - 0.24, z2 = h - 0.085, flat = (c, u1, u2, y1, y2, o) => f.sheet(c, [[[u1, o, y1], [u2, o, y1], [u2, o, y2], [u1, o, y2]]], [0, 1]), m = b / 2; f.box("b", 0.02, b - 0.02, 0.03, d - 0.02, 0, 0.03); f.box("a", 0, b, t, d, 0.03, h - 0.035); f.loft("a", [0, b].map((u) => [[u, 0, h - 0.035], [u, d, h - 0.035], [u, d, h], [u, 0, h - 0.02]]));
    flat("b", m - w / 2 - 0.006, m + w / 2 + 0.006, z1 - 0.006, z2 + 0.006, t - 0.002); f.box("a", m - w / 2, m + w / 2, 0.002, t, z1, z2); f.box("metal", m - 0.07, m + 0.07, 0, 0.004, z2 - 0.035, z2 - 0.02); disc(f, "metal", m, 0, 0.004, z1 + 0.035, 0.011, 10);
    const s = min(0.07, b * 0.2), y = h * 0.5; flat("label", m - s, m + s, y - s, y + s, t - 0.002); flat("b", m - s * 0.62, m + s * 0.62, y - s * 0.55, y + s * 0.5, t - 0.003); flat("label", m - s * 0.1, m + s * 0.1, y, y + s * 0.5, t - 0.004); flat("label", m - s * 0.62, m + s * 0.62, y + s * 0.1, y + s * 0.15, t - 0.004);
  }),
  /* One cardboard parcel with tape and an address label. */
  parcel: model((f, b, d, h) => { carton(f, "a", 0, b, 0, d, 0, h); }),
  /* A small heap of parcels in different sizes, as they are left at the door. */
  parcelPile: model((f, b, d, h) => {
    const x = [0, 0.66, 1], y = [0, 0.52, 0.84, 1]; carton(f, "a", 0, b * x[1], d * 0.08, d, 0, h * y[1]); carton(f, "card", b * 0.69, b, d * 0.2, d * 0.86, 0, h * 0.36); carton(f, "card", b * 0.07, b * 0.55, d * 0.18, d * 0.88, h * y[1], h * y[2], 1); carton(f, "a", b * 0.16, b * 0.44, d * 0.3, d * 0.74, h * y[2], h); f.box("bag", b * 0.72, b * 0.96, 0, d * 0.17, 0, h * 0.05); f.box("label", b * 0.79, b * 0.89, d * 0.03, d * 0.11, h * 0.05, h * 0.053);
  }),
  /* Mailboxes for a block of flats: rows of doors with flaps and name plates under a sloping roof, on two posts. */
  mailboxBank: model((f, b, d, h) => {
    const tall = h * 0.32, y0 = h - 0.05 - tall, n = min(8, max(1, round(b / 0.48))), m = min(6, max(1, round(tall / 0.16))), s = b / n, z = tall / m, p = 0.06, e = 0.018; for (const u of [b * 0.12, b * 0.88 - p]) { f.box("b", u, u + p, d * 0.55, d * 0.55 + p, 0.012, y0 + 0.02); f.box("b", u - 0.03, u + p + 0.03, d * 0.55 - 0.03, d * 0.55 + p + 0.03, 0, 0.012); }
    f.box("b", 0.004, b - 0.004, e, d - 0.02, y0, y0 + tall); f.loft("b", [0, b].map((u) => [[u, 0, y0 + tall], [u, d, y0 + tall], [u, d, h], [u, 0, h - 0.035]]));
    for (const u of N(n, (k) => k * s)) for (const y of N(m, (k) => y0 + k * z)) { f.box("a", u + 0.004, u + s - 0.004, e - 0.012, e + 0.002, y + 0.003, y + z - 0.003); const q = (c, p1, p2, q1, q2, o) => f.sheet(c, [[[u + p1, o, y + q1], [u + p2, o, y + q1], [u + p2, o, y + q2], [u + p1, o, y + q2]]], [0, 1]); q("b", s * 0.14, s * 0.86, z * 0.62, z * 0.82, 0.005); q("metal", s * 0.15, s * 0.85, z * 0.67, z * 0.84, 0.004); q("label", s * 0.14, s * 0.5, z * 0.24, z * 0.42, 0.005); q("metal", s * 0.78, s * 0.78 + 0.02, z * 0.27, z * 0.27 + 0.02, 0.004); }
  }),
});

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  carHatchback: {"group":"Outdoor","m":[428,179,146],"f":["#3f5f86","#1f2124"],"modeKey":"floor","template":"carHatchback","pal":{"pane":"#26303a","head":"#e8ebee","tail":"#8f2a2a","rim":"#aeb3b9"}},
  carEstate: {"group":"Outdoor","m":[476,185,143],"f":["#6d7378","#1f2124"],"modeKey":"floor","template":"carEstate","pal":{"pane":"#26303a","head":"#e8ebee","tail":"#8f2a2a","rim":"#aeb3b9"}},
  carSedan: {"group":"Outdoor","m":[471,183,144],"f":["#8a2f2c","#1f2124"],"modeKey":"floor","template":"carSedan","pal":{"pane":"#26303a","head":"#e8ebee","tail":"#8f2a2a","rim":"#aeb3b9"}},
  carSmallElectric: {"group":"Outdoor","m":[363,168,153],"f":["#a9c7c0","#26282b"],"modeKey":"floor","template":"carSmallElectric","pal":{"pane":"#26303a","head":"#e8ebee","tail":"#8f2a2a","rim":"#aeb3b9"}},
  carVan: {"group":"Outdoor","m":[490,190,199],"f":["#eceeef","#2b2d30"],"modeKey":"floor","template":"carVan","pal":{"pane":"#26303a","head":"#e8ebee","tail":"#8f2a2a","rim":"#aeb3b9"}},
  carPickup: {"group":"Outdoor","m":[533,186,182],"f":["#56606a","#1f2124"],"modeKey":"floor","template":"carPickup","pal":{"pane":"#26303a","head":"#e8ebee","tail":"#8f2a2a","rim":"#aeb3b9","bed":"#45484c"}},
  motorcycle: {"group":"Outdoor","m":[208.5,78,110.5],"f":["#2f5fa8","#212327"],"modeKey":"floor","template":"motorcycle","pal":{"metal":"#9aa0a6","rim":"#50555b","light":"#eef0f1","tail":"#a32b2b"}},
  moped: {"group":"Outdoor","m":[187,73.5,114],"f":["#8fb8b5","#26282c"],"modeKey":"floor","template":"moped","pal":{"metal":"#b9bec3","rim":"#c4c8cc","light":"#eef0f1","tail":"#a32b2b"}},
  bicycle: {"group":"Outdoor","m":[179,63,108],"f":["#3d5c4c","#25272a"],"modeKey":"floor","template":"bicycle","pal":{"metal":"#b4b9be","light":"#eef0f1","tail":"#a32b2b"}},
  electricBicycle: {"group":"Outdoor","m":[183,63,108],"f":["#c9ccce","#25272a"],"modeKey":"floor","template":"electricBicycle","pal":{"metal":"#9ea4aa","light":"#eef0f1","tail":"#a32b2b"}},
  pram: {"group":"Outdoor","m":[106,60,108],"f":["#7f8b95","#2a2c30"],"modeKey":"floor","template":"pram","pal":{"metal":"#aab0b6"}},
  utilityTrailer: {"group":"Outdoor","m":[311,159,87],"f":["#b9bec2","#232528"],"modeKey":"floor","template":"utilityTrailer","pal":{"metal":"#8b9197","floor":"#5b4a3a","rim":"#cfd3d6","light":"#eef0f1","tail":"#a32b2b"}},
  caravan: {"group":"Outdoor","m":[663,230,258],"f":["#f1f1ee","#7b8894"],"modeKey":"floor","template":"caravan","pal":{"frame":"#c3c7ca","pane":"#2b3640","metal":"#8b9197","rim":"#cfd3d6","light":"#ffffff","tail":"#a32b2b","tyre":"#232528"}},
  roofBox: {"group":"Outdoor","m":[215,89,43],"f":["#3a3d42","#1f2124"],"modeKey":"surface","template":"roofBox","pal":{"metal":"#9aa0a6"}},
  bikeRack: {"group":"Outdoor","m":[175,39,41.5],"f":["#a9afb4","#6d7277"],"modeKey":"floor","template":"bikeRack"},
  carport: {"group":"Outdoor","m":[360,512,232],"f":["#b08d62","#3a3d41"],"modeKey":"floor","template":"carport","pal":{"wood":"#c9ab80","metal":"#8b9197","seam":"#505459"}},
  parcelBox: {"group":"Outdoor","m":[38,23,105],"f":["#3b3f44","#1f2124"],"modeKey":"floor","template":"parcelBox","pal":{"metal":"#aeb4b9","label":"#f2f2ed"}},
  parcel: {"group":"Outdoor","m":[40,30,25],"f":["#b98d5e","#d8bd8f"],"modeKey":"floor","template":"parcel","pal":{"label":"#f7f7f3","ink":"#3a3a3a"}},
  parcelPile: {"group":"Outdoor","m":[90,50,62],"f":["#b98d5e","#d8bd8f"],"modeKey":"floor","template":"parcelPile","pal":{"card":"#a67c4f","bag":"#6d747b","label":"#f7f7f3","ink":"#3a3a3a"}},
  mailboxBank: {"group":"Outdoor","m":[95.5,31,150],"f":["#8f969c","#33373c"],"modeKey":"floor","template":"mailboxBank","pal":{"metal":"#c3c8cc","label":"#f7f7f3"}},
};
