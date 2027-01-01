/* Catalogue drawings: cars, and what a home with a car has. The nose points to the left, as on suvCar. */
import { N, model, disc } from "./home-templates-base.js";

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
   bed = the open load bed of a pickup · tail = the rear lamps: lower edge, upper edge and how far in they reach · slide = a sliding door, on the right side or on both */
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
  if (s.slide) { const [v1, v2, y1, y2] = s.slide; const e = s.both ? [-1, 1] : [-1]; for (const v of [v1, v2]) line(v, y1, y2, 0.012, e); line((v2 + L) / 2 - 0.1, s.rail, s.rail + 0.025, L - v2 - 0.4, e); }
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
  /* Carport with posts, braces and a flat roof on beams. A longer one gets more posts, a wider one more room between them. */
  carport: model((f, b, d, h) => {
    const p = 0.12, y = h - 0.17, i = min(0.25, b * 0.1), e = d * 0.09, m = max(2, round(d / 2.6) + 1), n = min(20, max(3, round(d / 0.6))), J = (d - 0.1) / (n - 1), q = (u, w1, w2, y1, y2) => { const g = Math.sign(w2 - w1); f.loft("a", [u, u + 0.07].map((v) => [[v, w1, y1], [v, w1 + g * 0.1, y1], [v, w2, y2], [v, w2 - g * 0.1, y2]])); };
    for (const u of [i, b - i - p]) { f.box("a", u + 0.02, u + p - 0.02, 0.03, d - 0.03, y - 0.14, y); N(m, (k) => e + (d - 2 * e - p) * k / (m - 1)).forEach((w, k) => { f.box("metal", u + 0.01, u + p - 0.01, w + 0.01, w + p - 0.01, 0, 0.05); f.box("a", u, u + p, w, w + p, 0.05, y - 0.1); if (k < m - 1) q(u + 0.025, w + p - 0.05, w + p + 0.45, y - 0.6, y - 0.13); if (k) q(u + 0.025, w + 0.05, w - 0.45, y - 0.6, y - 0.13); }); }
    N(n, (k) => f.box("a", 0.03, b - 0.03, 0.03 + J * k, 0.07 + J * k, y, y + 0.1)); for (const u of [0, b - 0.022]) f.box("a", u, u + 0.022, 0, d, y - 0.02, h - 0.012); for (const w of [0, d - 0.022]) f.box("a", 0.022, b - 0.022, w, w + 0.022, y - 0.02, h - 0.012); f.box("wood", 0.022, b - 0.022, 0.022, d - 0.022, h - 0.07, h - 0.04); f.box("b", 0.004, b - 0.004, 0.004, d - 0.004, h - 0.04, h);
    const k = max(1, round(d / 1.1)); f.sheet("seam", N(k - 1, (j) => { const w = (j + 1) * d / k; return [[0.01, w - 0.012, h + 0.001], [b - 0.01, w - 0.012, h + 0.001], [b - 0.01, w + 0.012, h + 0.001], [0.01, w + 0.012, h + 0.001]]; }), [0, 1]);
  }),
  /* Minivan: a short sloping nose, a long flat roof, windows all the way back and a sliding door on both sides. */
  carMinivan: car({ size: [5.17, 1.99, 1.74], axles: [0.98, 4.04], r: 0.35, head: 0.34, tail: [0.95, 1.12, 0.62], sign: 0.72, grille: [0.56, 0.16, 0.36], lean: 0.2, both: 1,
    roof: [[0, 0.8], [0.12, 0.92], [0.5, 1.02], [1.12, 1.12], [1.6, 1.4], [2.1, 1.63], [2.6, 1.72], [3.2, 1.74], [4.3, 1.71], [4.75, 1.65], [5.06, 1.2], [5.17, 1.13]], waist: [[0, 0.95], [1.12, 1.05], [3.6, 1.08], [4.75, 1.14], [5.06, 1.18], [5.17, 1.13]],
    screen: [1.12, 2.1], back: [4.75, 5.06], glass: [1.36, 4.66], posts: [2.5, 3.66], doors: [1.6, 2.54, 3.68], handles: [2.38, 2.72], slide: [2.54, 3.68, 0.36, 1.0], rail: 1.0, mirror: 1.82, rails: [2.55, 4.4] }),
  /* Electric crossover: a low closed nose, a windscreen that lies far back, a roof of glass and one long slope down to a short lip at the tail. */
  carCrossover: car({ size: [4.75, 1.92, 1.62], axles: [0.874, 3.764], r: 0.355, head: 0.3, tail: [0.9, 1.0, 0.46], sign: 0.62, flap: 4.28, lean: 0.27,
    roof: [[0, 0.66], [0.1, 0.77], [0.4, 0.89], [0.8, 0.98], [1.12, 1.05], [1.5, 1.29], [1.9, 1.49], [2.25, 1.59], [2.6, 1.62], [3.0, 1.605], [3.4, 1.54], [3.8, 1.42], [4.15, 1.27], [4.44, 1.13], [4.6, 1.12], [4.75, 1.02]], waist: [[0, 0.82], [1.12, 1.0], [2.6, 1.05], [3.6, 1.1], [4.44, 1.12], [4.6, 1.12], [4.75, 1.02]], low: [[0, 0.28], [0.3, 0.19], [4.35, 0.2], [4.75, 0.38]],
    plan: [[0, 0.66], [0.1, 0.83], [0.32, 0.95], [0.75, 1], [3.9, 1], [4.55, 0.95], [4.75, 0.87]], screen: [1.12, 3.4], back: [3.5, 4.44], glass: [1.4, 4.0], posts: [2.64, 3.62], doors: [1.5, 2.66, 3.6], handles: [2.5, 3.42], mirror: 1.72 }),
});

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = Object.fromEntries([
  ["carHatchback",[428,179,146],["#3f5f86","#1f2124"],{},{"pal":{"pane":"#26303a","head":"#e8ebee","tail":"#8f2a2a","rim":"#aeb3b9"},"linking":"device_tracker"}],
  ["carEstate",[476,185,143],["#6d7378","#1f2124"],{},{"pal":{"pane":"#26303a","head":"#e8ebee","tail":"#8f2a2a","rim":"#aeb3b9"},"linking":"device_tracker"}],
  ["carSedan",[471,183,144],["#8a2f2c","#1f2124"],{},{"pal":{"pane":"#26303a","head":"#e8ebee","tail":"#8f2a2a","rim":"#aeb3b9"},"linking":"device_tracker"}],
  ["carSmallElectric",[363,168,153],["#a9c7c0","#26282b"],{},{"pal":{"pane":"#26303a","head":"#e8ebee","tail":"#8f2a2a","rim":"#aeb3b9"},"linking":"device_tracker"}],
  ["carVan",[490,190,199],["#eceeef","#2b2d30"],{},{"pal":{"pane":"#26303a","head":"#e8ebee","tail":"#8f2a2a","rim":"#aeb3b9"},"linking":"device_tracker"}],
  ["carPickup",[533,186,182],["#56606a","#1f2124"],{},{"pal":{"pane":"#26303a","head":"#e8ebee","tail":"#8f2a2a","rim":"#aeb3b9","bed":"#45484c"},"linking":"device_tracker"}],
  ["carport",[360,512,232],["#b08d62","#3a3d41"],{"carries":"roof"},{"pal":{"wood":"#c9ab80","metal":"#8b9197","seam":"#505459"}}],
  ["carMinivan",{"linking":"device_tracker","group":"Outdoor","m":[517,199,174],"f":["#7f8890","#232528"],"modeKey":"floor","pal":{"pane":"#26303a","head":"#e8ebee","tail":"#8f2a2a","rim":"#aeb3b9"},"template":"carMinivan"}],
  ["carCrossover",{"linking":"device_tracker","group":"Outdoor","m":[475,192,162],"f":["#31475e","#1f2124"],"modeKey":"floor","pal":{"pane":"#1d242c","head":"#e8ebee","tail":"#8f2a2a","rim":"#9a9fa5"},"template":"carCrossover"}],
].map(([template, m, f, before, after]) => [template, f ? { group: "Outdoor", m, f, modeKey: "floor", ...before, template, ...after } : m]));
