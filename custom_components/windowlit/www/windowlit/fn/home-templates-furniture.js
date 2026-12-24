/* Catalogue drawings: furniture. */
import { N, curve, model, cabinet, ref, disc, wheel, bar, ell } from "./home-templates-base.js";

const { PI, sin, cos, abs, min, max, round, sqrt } = Math;

/* The point on a line where one coordinate has the value v. */
const at = (line, axis, v) => {
  for (let k = 1; k < line.length; k++) { const a = line[k - 1], b = line[k], w = b[axis] - a[axis]; if (abs(w) > 1e-6 && (v - a[axis]) * (v - b[axis]) <= 0) return a.map((q, j) => q + (b[j] - q) * (v - a[axis]) / w); }
  return line.reduce((m, q) => abs(q[axis] - v) < abs(m[axis] - v) ? q : m);
};
/* Places a point (sideways, forward, up) drawn in a W x D x H box in a model with another size; mid = how far forward the middle is. */
const place = (b, d, h, W, D, H, mid = 0) => (u, w, y) => [b / 2 + u * b / W, d / 2 - (w - mid) * d / D, y * h / H];
/* The four outlines of a bevelled box, for cushions that lean. */
const bevel = (u1, w1, y1, u2, w2, y2, r) => { const q = min(r, (u2 - u1) / 3, (w2 - w1) / 3, (y2 - y1) / 3); return [[q, y1], [0, y1 + q], [0, y2 - q], [q, y2]].map(([i, y]) => { const [a, e, g, h] = [u1 + i, w1 + i, u2 - i, w2 - i]; return [[a + q, e, y], [g - q, e, y], [g, e + q, y], [g, h - q, y], [g - q, h, y], [a + q, h, y], [a, h - q, y], [a, e + q, y]]; }); };
/* Four splayed round legs with stretchers at two heights; S places a point (sideways, forward, up) in the model. */
const splayedLegs = (f, S, u, front, rear, h) => {
  const legs = [-1, 1].map((s) => [[rear, -0.1], [front, 0.1]].map(([w, e]) => [[s * u, w, h], [s * (u + 0.09), w + e, 0]])), on = ([a, b], y) => S(...a.map((v, k) => b[k] + (v - b[k]) * y / h));
  for (const l of legs.flat()) f.pipe("b", l.map((q) => S(...q)), [0.022, 0.016], 8);
  for (const y of [h - 0.03, h - 0.11]) for (const [p, q] of [[legs[0][0], legs[1][0]], [legs[0][1], legs[1][1]], [legs[0][0], legs[0][1]], [legs[1][0], legs[1][1]]]) f.pipe("b", [on(p, y), on(q, y)], 0.011, 5);
};
function bow(f, c, u, y, l, e, upright) { f.pipe(c, [[-0.5, e], [-0.36, 0.008], [0, 0.007], [0.36, 0.008], [0.5, e]].map(([q, w]) => (upright ? [u, w, y + q * l] : [u + q * l, w, y])), 0.006, 4); }
/* The same drawing with left and right swapped, seen from the front. */
const mirrored = (f, b) => ({ ...f, box: (c, p, q, ...r) => f.box(c, b - q, b - p, ...r), soft: (c, p, q, ...r) => f.soft(c, b - q, b - p, ...r),
  loft: (c, o) => f.loft(c, o.map((l) => l.map(([u, ...r]) => [b - u, ...r]))), sheet: (c, q, s) => f.sheet(c, q.map((l) => l.map(([u, ...r]) => [b - u, ...r])), s) });
/* end: "" straight, "corner" or "chaise" on the right side; left moves it to the left side. */
const familySofa = (end, left) => model((F, b, d, h) => {
  const f = left ? mirrored(F, b) : F, arm = min(0.2, b * 0.1), back = 0.14, w0 = end ? d - min(1, d * 0.62) : 0, e = end ? b - min(0.96, b * 0.4) : b - arm;
  const seat = min(0.44, h * 0.53), base = seat - 0.15, side = min(0.62, h * 0.75), front = end === "chaise" ? b - arm : b, rear = d - back, corner = end === "corner";
  for (const [u, w] of [[0.05, w0 + 0.05], [0.05, d - 0.1], [b - 0.1, d - 0.1], ...(end ? [[e + 0.04, 0.05], [front - 0.1, 0.05]] : [[b - 0.1, 0.05]])]) f.box("leg", u, u + 0.05, w, w + 0.05, 0, 0.06);
  f.box("a", arm - 0.04, end ? e + 0.02 : e + 0.04, w0 + 0.02, d - 0.05, 0.06, base); if (end) f.box("a", e, corner ? b - 0.05 : front, corner ? 0.05 : 0.01, d - 0.05, 0.06, base);
  f.soft("a", 0, arm, w0, d, 0.05, side, 0.05); f.soft("a", 0, b, rear, d, 0.05, h - 0.07, 0.05);
  if (corner) { f.soft("a", b - back, b, 0, d, 0.05, h - 0.07, 0.05); f.soft("a", e, b, 0, arm, 0.05, side, 0.05); } else f.soft("a", b - arm, b, w0, d, 0.05, side, 0.05);
  const pad = (p, q, r, s) => f.soft("b", p + 0.004, q - 0.004, r + 0.004, s - 0.004, base - 0.01, seat, 0.04), n = max(1, round((e - arm) / 0.75)), s = (e - arm) / n;
  const lean = (p, q) => f.soft("b", p + 0.008, q - 0.008, rear - 0.17, rear + 0.01, seat - 0.02, h, 0.06);
  for (const k of N(n, (k) => k)) { pad(arm + k * s, arm + (k + 1) * s, w0, rear); lean(arm + k * s, arm + (k + 1) * s); }
  if (end === "chaise") { pad(e, b - arm, 0, rear); lean(e, b - arm); }
  if (corner) {
    const m = max(1, round((w0 - arm) / 0.75)), t = (w0 - arm) / m, r = max(1, round((rear - arm) / 0.75)), v = (rear - arm) / r;
    N(m, (k) => pad(e, b - back, arm + k * t, arm + (k + 1) * t)); pad(e, b - back, w0, rear); lean(e, b - back - 0.17);
    N(r, (k) => f.soft("b", b - back - 0.17, b - back + 0.01, arm + k * v + 0.008, arm + (k + 1) * v - 0.008, seat - 0.02, h, 0.06));
  }
});
/* kind: "slats" with a slatted headboard, "drawers" with storage under, "box" without a headboard. One wide or two narrow mattresses. */
const familyBed = (kind) => model((f, b, d, h) => {
  const box = kind === "box", head = box ? 0 : 0.05, D = d - head, top = box ? h - 0.12 : min(0.54, h * 0.55), low = top - 0.2, n = b > 1.5 ? 2 : 1, m = b > 1.25 ? 2 : 1, i = box ? 0 : 0.03;
  if (box) N(n, (k) => { const s = b / n; f.box("a", k * s + 0.004, (k + 1) * s - 0.004, 0, D, min(0.12, h * 0.2), low); for (const u of [k * s + 0.05, (k + 1) * s - 0.1]) for (const w of [0.05, D - 0.1]) f.box("leg", u, u + 0.05, w, w + 0.05, 0, min(0.12, h * 0.2)); });
  else if (kind === "drawers") {
    f.box("gap", 0.02, b - 0.02, 0.02, D, 0.03, low); f.box("a", 0, b, 0, 0.02, 0, low + 0.05); for (const u of [0, b - 0.02]) { f.box("a", u, u + 0.02, 0, D, low, low + 0.05); f.box("a", u, u + 0.02, 0, D, 0, 0.05); N(2, (k) => f.box("a", u, u + 0.02, 0.024 + k * (D - 0.024) / 2, 0.016 + (k + 1) * (D - 0.024) / 2, 0.055, low - 0.03)); }
  } else {
    for (const u of [0, b - 0.03]) f.box("a", u, u + 0.03, 0.03, D, low - 0.09, low + 0.05); f.box("a", 0, b, 0, 0.03, low - 0.09, low + 0.05); f.box("a", 0.03, b - 0.03, 0.03, D, low - 0.03, low);
    for (const u of [0.01, b - 0.07]) f.box("a", u, u + 0.06, 0.01, 0.07, 0, low); if (n > 1) f.box("a", b / 2 - 0.03, b / 2 + 0.03, D / 2, D / 2 + 0.06, 0, low);
  }
  N(n, (k) => { const s = (b - 2 * i) / n; f.soft("linen", i + k * s + 0.003, i + (k + 1) * s - 0.003, i, D, low, top, 0.04); });
  f.soft("b", i, b - i, i ? 0.035 : 0.005, D * 0.66, top - 0.1, top + 0.05, 0.05); f.soft("linen", i + 0.005, b - i - 0.005, D * 0.6, D * 0.69, top - 0.02, top + 0.065, 0.03);
  N(m, (k) => { const s = (b - 2 * i) / m, u = i + (k + 0.5) * s, r = min(0.33, s / 2 - 0.04); f.soft("pillow", u - r, u + r, D - 0.5, D - 0.05, top - 0.01, top + 0.12, 0.05); });
  if (kind === "drawers") f.box("a", 0, b, D, d, 0, h);
  if (kind === "slats") { for (const u of [0, b - 0.06]) f.box("a", u, u + 0.06, D, d, 0, h); f.box("a", 0.06, b - 0.06, D, d, h - 0.08, h - 0.01); f.box("a", 0.06, b - 0.06, D, d, top - 0.08, top); const c = max(3, round((b - 0.12) / 0.11)); N(c - 1, (k) => { const u = 0.06 + (b - 0.12) * (k + 1) / c; f.box("a", u - 0.014, u + 0.014, D + 0.012, d - 0.012, top, h - 0.08); }); }
});
/* Round or oval, whichever the size says. base: "pedestal" or "legs"; shelf adds a board underneath. */
const familyRoundTable = (base, shelf) => model((f, b, d, h) => {
  const t = min(0.035, h * 0.08), u = b / 2, w = d / 2, y = h - t; f.rings("a", [[u, w, u * 0.97, w * 0.97, y], [u, w, u, w, y + t * 0.5], [u, w, u, w, h]], 36);
  if (base === "pedestal") { const r = min(0.05, u * 0.12), q = 0.52; f.rings("b", [[u, w, u * q, w * q, 0], [u, w, u * q, w * q, 0.02], [u, w, r * 2, r * 2, 0.05], [u, w, r, r, h * 0.2], [u, w, r, r, h * 0.8], [u, w, u * 0.4, w * 0.4, y]], 24); return; }
  f.rings("b", [[u, w, u * 0.62, w * 0.62, y - min(0.07, h * 0.12)], [u, w, u * 0.62, w * 0.62, y]], 28); if (shelf) f.rings("a", [[u, w, u * 0.62, w * 0.62, h * 0.34], [u, w, u * 0.62, w * 0.62, h * 0.34 + 0.018]], 28);
  for (const p of [-1, 1]) for (const q of [-1, 1]) f.pipe("b", [[u + p * u * 0.46, w + q * w * 0.46, y], [u + p * u * 0.62, w + q * w * 0.62, 0.002]], [0.026, 0.016], 8);
});
/* A table that grows with leaves: one more for every half metre of length. round = half circles at the ends. */
const familyExtendingTable = (rounded) => model((f, b, d, h) => {
  const t = min(0.035, h * 0.08), y = h - t, g = 0.003, R = rounded ? min(d / 2, b / 2) : 0, w = d / 2, n = max(0, round(rounded ? (b - d) / 0.5 : (b - 1.4) / 0.5)), leaf = n ? min(0.5, (b - 2 * R) / n) : 0, s = (b - n * leaf) / 2;
  if (rounded) for (const q of [0, 1]) { const arc = N(17, (k) => { const a = PI / 2 + PI * k / 16; return [R + R * cos(a), w + w * sin(a)]; }), l = [[s - g, 0], ...arc.reverse(), [s - g, d]].map(([u, v]) => [q ? b - u : u, v]); f.loft("a", [y, h].map((v) => l.map((p) => [...p, v]))); }
  else { f.box("a", 0, s - g, 0, d, y, h); f.box("a", b - s + g, b, 0, d, y, h); }
  N(n, (k) => f.box("a", s + k * leaf + g, s + (k + 1) * leaf - g, 0, d, y, h));
  const i = rounded ? min(0.3, R * 0.55) : 0.05, j = rounded ? d * 0.2 : 0.05, a = min(0.09, h * 0.14), l = min(0.07, d * 0.1); f.box("b", i, b - i, j, d - j, y - 0.012, y - 0.001);
  for (const [p, q, r, e] of [[i, b - i, j, j + 0.022], [i, b - i, d - j - 0.022, d - j], [i, i + 0.022, j, d - j], [b - i - 0.022, b - i, j, d - j]]) f.box("b", p, q, r, e, y - a, y);
  for (const u of [i - 0.01, b - i - l + 0.01]) for (const v of [j - 0.01, d - j - l + 0.01]) f.box("b", u, u + l, v, v + l, 0, y);
});
const familyCornerDesk = (right) => model((F, b, d, h) => {
  const f = right ? mirrored(F, b) : F, s = min(0.7, b * 0.5, d * 0.5), t = 0.028, y = h - t; ell(f, "a", b, d, s, 0, y, h);
  for (const [u, w] of [[0.03, 0.03], [s - 0.08, 0.03], [0.03, d - 0.08], [b - 0.08, d - 0.08], [b - 0.08, d - s + 0.03]]) f.box("b", u, u + 0.05, w, w + 0.05, 0, y);
  f.box("b", 0.08, b - 0.08, d - 0.065, d - 0.045, y - 0.06, y); f.box("b", 0.045, 0.065, 0.08, d - 0.08, y - 0.06, y); f.box("b", 0.08, s - 0.08, 0.045, 0.065, y - 0.06, y); f.box("b", b - 0.065, b - 0.045, d - s + 0.08, d - 0.08, y - 0.06, y);
});
/* Beds up high for children. levels = how many beds, desk = a table top under the bed. */
const familyLoftBed = (levels, desk) => model((f, b, d, h) => {
  const p = 0.055, Y = levels > 1 ? [h * 0.2, h * 0.67] : [h * 0.74], ladder = min(0.4, b * 0.22), u0 = b - p - ladder;
  for (const u of [0, b - p]) for (const w of [0, d - p]) f.box("a", u, u + p, w, w + p, 0, h);
  Y.forEach((y, k) => {
    const up = k === Y.length - 1, m = min(0.13, h * 0.08);
    for (const w of [0.012, d - 0.037]) f.box("a", p, b - p, w, w + 0.025, y - 0.07, y + 0.05); f.box("a", p, b - p, 0.037, d - 0.037, y - 0.02, y);
    f.soft("linen", p, b - p, 0.045, d - 0.045, y, y + m, 0.03); f.soft(desk ? "cover" : "b", p + (b - 2 * p) * 0.36, b - p - 0.01, 0.04, d - 0.04, y + m - 0.05, y + m + 0.035, 0.035); f.soft("pillow", p + 0.04, p + min(0.45, b * 0.22), 0.15, d - 0.15, y + m - 0.01, y + m + 0.08, 0.04);
    for (const u of [0.012, b - 0.037]) { f.box("a", u, u + 0.025, p, d - p, y - 0.07, y + 0.05); f.box("a", u, u + 0.025, p, d - p, y + m + 0.04, y + m + 0.12); }
    if (up) { const g = (h - y - m) / 2; for (const v of [y + m + g * 0.55, h - 0.075]) { f.box("a", p, u0, 0.012, 0.032, v, v + 0.07); f.box("a", p, b - p, d - 0.032, d - 0.012, v, v + 0.07); } f.box("a", u0 - 0.04, u0, 0, 0.045, y - 0.07, h); }
  });
  const top = Y[Y.length - 1], n = max(3, round(top / 0.27)); f.box("a", u0 - 0.04, u0, 0, 0.035, 0, top); N(n, (k) => f.box("a", u0, b - p, 0.004, 0.034, top * (k + 0.75) / n - 0.02, top * (k + 0.75) / n + 0.02));
  if (desk) { const y = min(0.72, h * 0.41); f.box("b", p, b - p, d * 0.36, d - 0.04, y - 0.025, y); f.box("a", p, b - p, d - 0.06, d - 0.04, y - 0.14, y - 0.025); }
});

export const drawings = () => ({
  builtInWardrobe: model((f, b, d, h) => {
    const n = max(1, round(b / 0.56)), m = h > 2.05 ? h * 0.78 : h, s = b / n;
    f.box("b", 0.004, b - 0.004, 0.018, d, 0.1, h); f.box("a", 0, b, 0.07, d, 0, 0.1); f.shell("a", 0.1, h);
    const side = n === 1 ? "right" : "left";   // the first door is the one that opens
    f.part(side, () => f.doors("a", n, 0, b, 0.1, m, 0.004), 1).forEach((u, k) => {
      const v = u + (k % 2 || n === 1 ? -1 : 1) * (s / 2 - 0.035); f.part(side, () => f.bow("metal", v, 1.05, 0.13), k ? 0 : 1); if (m < h) f.bow("metal", v, m + 0.12, 0.11);
    });
    if (m < h) f.doors("a", n, 0, b, m, h, 0.004);
  }),
  /* The duvet hangs over the edge, and b and d are measured outside it. */
  boxSpringBed: model((f, b, d, h) => {
    const g = 0.13, D = d - g, e = 0.02, n = b > 1.3 ? 2 : 1, s = (b - 2 * e) / n, top = min(0.58, h * 0.5);
    for (const k of N(n, (k) => k)) {
      const p = e + k * s + 0.006, q = e + (k + 1) * s - 0.006;
      f.box("a", p, q, e + 0.012, D, 0.09, top * 0.52); f.box("a", p, q, e + 0.012, D, top * 0.53, top * 0.86);
      for (const u of [p + 0.06, q - 0.1]) for (const w of [0.1, D - 0.12]) f.box("leg", u, u + 0.04, w, w + 0.04, 0, 0.09);
    }
    f.box("linen", e, b - e, e, D, top * 0.86, top);
    const nu = 12, nd = 9, L = 0.7 * D, t = (i, k) => [b * i / nu, L * k / nd, min(i, nu - i, k) === 0 ? top - 0.18 : top + 0.075 + 0.018 * sin(i * 1.7 + k * 0.9) + 0.014 * cos(k * 1.9 - i * 0.6) - (k === nd ? 0.05 : 0)];
    f.sheet("linen", N(nu * nd, (q) => { const i = q % nu, k = (q / nu) | 0; return [t(i, k), t(i + 1, k), t(i + 1, k + 1), t(i, k + 1)]; }), [0]);
    for (const k of N(n, (k) => k)) { const u = e + (k + 0.5) * s, w = D - 0.27, r = min(0.36, s * 0.42); f.rings("pillow", [[u, w, r * 0.9, 0.2, top], [u, w, r, 0.24, top + 0.06], [u, w, r * 0.9, 0.2, top + 0.12], [u, w, r * 0.5, 0.1, top + 0.15]]); }
    const c = 0.18, nx = 2 * min(18, round(b / 0.09)), rows = 10, arch = (u) => h - 0.13 * (1 - min(1, min(u, b - u) / 0.42)) ** 2, low = top - 0.06;
    const tuft = (i, k) => { const u = b * i / nx, y = low + (arch(u) - low) * k / rows, p = u / c, q = y / c, e = k % rows === 0 || i % nx === 0 ? 0.4 : 1; return [u, D + 0.055 - 0.045 * e * sqrt(abs(sin(PI * (p + q) / 2) * sin(PI * (p - q) / 2))), y]; };
    f.sheet("b", N(nx * rows, (q) => { const i = q % nx, k = (q / nx) | 0; return [tuft(i, k), tuft(i + 1, k), tuft(i + 1, k + 1), tuft(i, k + 1)]; }), [0]);
    for (const i of N(nx, (i) => i)) { const p = b * i / nx, q = b * (i + 1) / nx, y = [arch(p), arch(q)]; f.sheet("b", [[[p, D + 0.05, y[0]], [q, D + 0.05, y[1]], [q, d, y[1]], [p, d, y[0]]], [[q, d, h - 0.14], [p, d, h - 0.14], [p, d, y[0]], [q, d, y[1]]]], [0]); }
    f.box("b", 0, b, D + 0.056, d, 0, h - 0.13);
  }),
  slattedCot: model((f, b, d, h) => {
    const t = h - 0.04, n = max(6, round((b - 0.06) / 0.095));
    for (const u of [0, b - 0.03]) { f.box("a", u, u + 0.03, 0.04, d - 0.04, 0.12, t - 0.02); for (const w of [0, d - 0.045]) f.box("a", u - 0.004, u + 0.041, w, w + 0.045, 0, t); }
    for (const w of [0.008, d - 0.036]) {
      f.box("a", 0.03, b - 0.03, w, w + 0.028, t - 0.06, t - 0.02); f.box("a", 0.03, b - 0.03, w, w + 0.028, 0.22, 0.27);
      for (let i = 1; i < n; i++) { const u = 0.03 + (b - 0.06) * i / n; f.box("a", u - 0.014, u + 0.014, w + 0.008, w + 0.02, 0.27, t - 0.06); }
    }
    f.box("b", 0.035, b - 0.035, 0.04, d - 0.04, 0.27, min(0.42, t - 0.1));
    const y = min(0.42, t - 0.1); f.box("b", 0.035, b - 0.035, 0.04, 0.055, y, y + 0.17); for (const u of [0.035, b - 0.05]) f.box("b", u, u + 0.015, 0.055, d * 0.75, y, y + 0.17);   // padded bumper on the wall side
  }),
  ladderBackChair: model((f, b, d, h) => {
    const t = 0.035, s = min(0.46, h * 0.55);
    for (const u of [0, b - t]) { f.box("b", u, u + t, 0.02, 0.02 + t, 0, s - 0.04); f.box("b", u, u + t, d - t, d, 0, h); }
    f.box("a", 0, b, 0, d, s - 0.04, s); for (const k of [0.36, 0.63, 0.9]) f.box("a", t, b - t, d - 0.028, d - 0.008, s + (h - s) * k - 0.025, s + (h - s) * k + 0.025);
  }),
  doorCabinet: cabinet(true),
  drawerWardrobe: model((f, b, d, h) => {
    const s = min(0.23, h * 0.12), y = 0.05 + 3 * s; f.box("b", 0.005, b - 0.005, 0.018, d, 0, h); f.shell("a", 0, h); f.part("left", () => { f.doors("a", 1, 0, b, y, h); f.knob("knob", b - 0.05, h * 0.52); });
    for (const k of [0, 1, 2]) { f.doors("a", 1, 0, b, 0.05 + s * k, 0.05 + s * (k + 1)); f.knob("knob", b / 2, 0.05 + s * (k + 0.7)); }
  }),
  /* Toy kitchen: hob, sink and tap on a wooden top, an oven with three knobs, a small microwave over an open shelf, and a patterned back with a window, a shelf and hooks. */
  playKitchen: model((f, b, d, h) => {
    const t = h * 0.5, p = h * 0.07, s = 0.012, c = b * 0.49, y = t - h * 0.08, m = p + (y - p) * 0.44, top = t + 0.014, k = max(d * 0.6, d - 0.13), sink = [c + b * 0.06, b - b * 0.08, d * 0.2, d * 0.62], g = t - 0.05;
    for (const u of [0, b - s]) { f.box("a", u, u + s, 0.012, d, 0, t); f.box("a", u, u + s, k, d, t, h); } f.box("base", s, b - s, 0.02, 0.03, 0, p); f.box("base", s, b - s, d - 0.012, d - 0.004, p, t);
    f.box("a", s, c, 0.02, d - 0.012, p, t); f.box("a", c, b - s, 0.02, d - 0.012, m, g); f.box("b", c, b - s, 0.016, d - 0.012, p - 0.01, p); f.box("a", 0, b, 0.002, 0.02, y, t);
    for (const [u1, u2, w1, w2] of [[-0.006, sink[0], -0.008, d], [sink[1], b + 0.006, -0.008, d], [sink[0], sink[1], -0.008, sink[2]], [sink[0], sink[1], sink[3], d]]) f.box("b", u1, u2, w1, w2, t, top);
    const [q, r, v, w] = sink, i = 0.02, rim = [[q, v], [r, v], [r, w], [q, w]], low = [[q + i, v + i], [r - i, v + i], [r - i, w - i], [q + i, w - i]];
    f.sheet("metal", [...N(4, (n) => { const e = (n + 1) % 4; return [[...rim[n], top + 0.002], [...rim[e], top + 0.002], [...low[e], g + 0.006], [...low[n], g + 0.006]]; }), low.map((e) => [...e, g + 0.006])]);
    for (const u of [b * 0.14, b * 0.36]) { const e = [u, d * 0.4], z = min(0.058, b * 0.1); f.rings("metal", [[...e, z, z, top], [...e, z * 0.92, z * 0.92, top + 0.006]], 8); f.rings("dark", [[...e, z * 0.62, z * 0.62, top + 0.006], [...e, z * 0.62, z * 0.62, top + 0.008]], 12); f.rings("metal", [[...e, z * 0.28, z * 0.28, top + 0.008], [...e, z * 0.24, z * 0.24, top + 0.014]], 8); }
    for (const u of [0.1, 0.23, 0.36]) f.tube("metal", [[b * u, 0.002, (y + t) / 2], [b * u, -0.016, (y + t) / 2]], h * 0.021, 10);
    f.box("metal", b * 0.67, b * 0.82, -0.002, 0.002, y + h * 0.018, t - h * 0.016); f.box("dark", b * 0.69, b * 0.8, -0.004, -0.002, y + h * 0.026, t - h * 0.024);
    f.box("a", s + 0.003, c - 0.003, 0, 0.018, p + 0.003, y - 0.004); f.pull("metal", (s + c) / 2, y - h * 0.045, b * 0.36, true, 0.016, 0.008); const o = [p + (y - p) * 0.33, p + (y - p) * 0.68]; f.box("metal", b * 0.075, b * 0.435, -0.003, 0, o[0], o[1]); f.box("dark", b * 0.09, b * 0.42, -0.005, -0.003, o[0] + 0.007, o[1] - 0.007);
    f.box("a", c + 0.003, b - s - 0.003, 0, 0.018, m + 0.003, y - 0.004); f.pull("metal", c + b * 0.05, (m + y) / 2, (y - m) * 0.7, false, 0.012, 0.009); f.box("metal", c + b * 0.1, b - b * 0.09, -0.003, 0, m + (y - m) * 0.36, y - (y - m) * 0.18); f.box("dark", c + b * 0.115, b - b * 0.105, -0.005, -0.003, m + (y - m) * 0.4, y - (y - m) * 0.22); f.box("metal", c + b * 0.1, b - b * 0.09, -0.003, 0, m + (y - m) * 0.16, m + (y - m) * 0.27);
    /* The back: tiles in a diamond pattern on both sides of the post in the middle. */
    const z1 = h * 0.94, e = d - 0.012; f.box("tile", s, b - s, e, d - 0.004, top, h - 0.006); f.box("a", c - s / 2, c + s / 2, k + 0.01, e, top, h); f.box("a", 0, b, k + 0.004, k + 0.018, z1, h); f.box("a", 0, b, k, d, h - 0.008, h);
    for (const [u1, u2] of [[s, c - s / 2], [c + s / 2, b - s]]) {
      const gap = h * 0.075, lines = []; for (let a = -(z1 - top); a < u2 - u1; a += gap) for (const turn of [0, 1]) { const from = max(0, a), to = min(u2 - u1, a + z1 - top); if (to - from > 0.01) lines.push([from, to].map((x) => [turn ? u2 - x : u1 + x, e - 0.002, top + x - a])); }
      f.bands("a", lines, [0.006, 0, 0]);
    }
    const x1 = c + b * 0.09, x2 = b - b * 0.09, n1 = top + (z1 - top) * 0.24, n2 = top + (z1 - top) * 0.86, xm = (x1 + x2) / 2, nm = (n1 + n2) / 2, l = 0.012; f.box("pane", x1, x2, e - 0.008, e - 0.003, n1, n2); f.box("a", x1 - l, x2 + l, e - 0.022, e, n1 - l, n1); f.box("a", x1 - l, x2 + l, e - 0.022, e, n2, n2 + l);
    for (const u of [x1, xm - l / 2, x2 - l]) f.box("a", u, u + l, e - 0.014, e, n1, n2); f.box("a", x1, x2, e - 0.014, e, nm - l / 2, nm + l / 2);
    f.box("b", s, c - s / 2, k + 0.02, e, h * 0.875, h * 0.888); f.box("metal", s, c - s / 2, e - 0.01, e, h * 0.815, h * 0.86); for (const u of [0.1, 0.24, 0.38]) f.box("a", b * u - 0.006, b * u + 0.006, e - 0.028, e - 0.01, h * 0.822, h * 0.838);
    const u = (q + r) / 2 - b * 0.02, tap = sink[3] + 0.018; f.rings("metal", [[u, tap, 0.017, 0.017, top], [u, tap, 0.014, 0.014, top + h * 0.13]], 10); f.pipe("dark", curve([[u, tap, top + h * 0.12], [u + 0.012, tap - 0.012, top + h * 0.165], [u + 0.045, tap - 0.035, top + h * 0.15], [u + 0.055, tap - 0.06, top + h * 0.06]], 3), 0.0075, 6);
  }),
  /* Table with rounded corners and one or two chairs on its right side: posts that kick back under the seat, one wide board as the back, and a stretcher on every side. */
  kidsTableSet: model((f, b, d, H) => {
    const h = H / 1.12, p = b - 0.32, t = 0.028, e = 0.28;
    const board = (c, u1, u2, w1, w2, y1, y2, left, right) => f.loft(c, [y1, y2].map((y) => [[u2, w1, right, -1, 1], [u2, w2, right, 0, 0], [u1, w2, left, 1, 0], [u1, w1, left, 2, 1]].flatMap(([u, w, r, q, near]) => N(4, (k) => { const a = q * PI / 2 + k * PI / 6; return [u + (u === u2 ? -r : r) + r * cos(a), w + (near ? r : -r) + r * sin(a), y]; }))));
    board("a", 0, p, 0, d, h - 0.022, h, 0.035, 0.035); f.box("a", 0.05, p - 0.05, 0.05, d - 0.05, h - 0.075, h - 0.022); for (const u of [0.018, p - 0.058]) for (const w of [0.018, d - 0.058]) f.box("a", u, u + 0.04, w, w + 0.04, 0, h - 0.022);
    for (const w0 of d > 0.62 ? [d * 0.25 - e / 2, d * 0.75 - e / 2] : [d / 2 - e / 2]) {
      const u0 = p + 0.02, u1 = b - 0.04, s = h * 0.58, foot = 0.018, leg = (u, w, k) => f.loft("b", [[0, k], [s, 0]].map(([y, o]) => [[u + o, w, y], [u + t + o, w, y], [u + t + o, w + t, y], [u + o, w + t, y]]));
      for (const w of [w0, w0 + e - t]) { leg(u0 + 0.012, w, -foot); leg(u1 - t, w, 0.04); f.box("b", u1 - t, u1, w, w + t, s, H); f.box("b", u0 + 0.02, u1 - 0.008, w + 0.006, w + t - 0.006, s * 0.4, s * 0.4 + 0.03); }
      f.box("b", u0 + 0.006, u0 + 0.022, w0 + t, w0 + e - t, s * 0.5, s * 0.5 + 0.03); f.box("b", u1 - 0.006, u1 + 0.01, w0 + t, w0 + e - t, s * 0.4, s * 0.4 + 0.03);
      board("b", u0 - 0.008, u1 - t, w0 - 0.004, w0 + e + 0.004, s, s + 0.018, 0.035, 0.002); f.box("b", u1 - t + 0.006, u1 - 0.008, w0 + t, w0 + e - t, h * 0.79, h * 1.07);
    }
  }),
  /* U-shaped sofa seen from its open side: armrest and chaise on the left, an open end on the right. */
  chaiseSofa: model((f, b, d, h) => {
    const arm = min(0.25, b * 0.09), D = min(0.95, d * 0.45), long = min(1.6, d * 0.75), wide = min(0.85, b * 0.26), corner = b - min(0.95, b * 0.3), seat = min(0.42, h * 0.52), base = seat - 0.17, top = h - 0.2, r = 0.2;
    const end = d - D, chaise = d - long, stop = min(0.6, d * 0.28), n = max(1, round((corner - arm - wide) / 0.7)), s = (corner - arm - wide) / n, edge = [arm, arm + wide, ...N(n, (k) => arm + wide + (k + 1) * s)];
    for (const [u, w] of [[0.06, d - 0.08], [0.06, end + 0.12], [arm + 0.06, chaise + 0.12], [arm + wide - 0.1, chaise + 0.12], [corner - 0.1, end + 0.12], [corner + 0.06, 0.12], [b - 0.1, 0.12], [b - 0.1, d - 0.08]]) f.box("leg", u, u + 0.05, w - 0.05, w, 0, 0.06);
    f.box("a", 0, b, end, d, 0.06, base); f.box("a", arm, arm + wide, chaise, end, 0.06, base); f.box("a", corner, b, 0, end, 0.06, base);
    f.box("a", 0, b, d - 0.1, d, base, top); f.box("a", b - 0.1, b, stop, d - 0.1, base, top); f.soft("a", 0, arm, end - 0.06, d - 0.02, base - 0.02, min(0.6, h * 0.74), 0.07);
    const pad = (u1, u2, w1, w2) => f.soft("b", u1 + 0.005, u2 - 0.005, w1 + 0.005, w2 - 0.005, base - 0.01, seat, 0.035);
    pad(arm, arm + wide, chaise, d - 0.12); N(n, (k) => pad(edge[k + 1], edge[k + 2], end, d - 0.12)); pad(corner, b - 0.12, end, d - 0.12); pad(corner, b - 0.02, 0, end);
    [...edge, b - 0.1 - r].slice(1).forEach((u, k) => f.soft("b", edge[k] + 0.008, u - 0.008, d - 0.1 - r, d - 0.1, seat - 0.02, h, 0.06));
    const m = max(1, round((d - 0.1 - stop) / 0.75)), t = (d - 0.1 - stop) / m; N(m, (k) => f.soft("b", b - 0.1 - r, b - 0.1, stop + k * t + 0.008, stop + (k + 1) * t - 0.008, seat - 0.02, h, 0.06));
  }),
  /* Wing chair with a rope-wound frame in one piece, stretched ropes, a seat cushion and splayed legs. */
  ropeWingChair: model((f, b, d, h) => {
    const S = place(b, d, h, 0.82, 0.83, 1.09, 0.36), span = (l) => l.map((q) => S(...q)), rear = (y) => 0.22 - 0.25 * (y - 0.42) / 0.6, half = (y) => 0.12 + 0.06 * (y - 0.4) / 0.6;
    const low = curve([[0, 0.74, 0.36], [0.18, 0.73, 0.36], [0.28, 0.69, 0.385], [0.35, 0.62, 0.45], [0.385, 0.54, 0.55], [0.39, 0.44, 0.62], [0.36, 0.36, 0.625], [0.31, 0.31, 0.58], [0.275, 0.285, 0.53]]);
    const high = curve([[0.275, 0.285, 0.53], [0.285, 0.25, 0.62], [0.315, 0.19, 0.76], [0.345, 0.12, 0.9], [0.355, 0.07, 1], [0.33, 0.03, 1.05], [0.27, 0, 1.065], [0.15, -0.025, 1.045], [0, -0.035, 1.035]]);
    const line = [...low, ...high.slice(1)], side = high.filter(([u, , y]) => u > 0.2 && y <= 1.051), arm = low.filter(([u, w]) => w >= 0.31 || u < 0.32);
    f.pipe("a", span([...line, ...line.slice(1, -1).reverse().map(([u, w, y]) => [-u, w, y])]), 0.02, 5, true);
    const across = ([u, w, y], r, w2, y2) => span([[u, w, y], [r, w2, y2], [-r, w2, y2], [-u, w, y]]);
    f.bands("a", N(44, (k) => 0.4 + 0.0145 * k).map((y) => across(y > 0.53 ? at(side, 2, y) : [0.275, 0.285 + 0.15 * (0.53 - y), 0.53 - 0.5 * (0.53 - y)], half(y), rear(y), y)), [0, 0, 0.007]);
    f.bands("a", N(33, (k) => 0.25 + 0.0145 * k).map((w) => { const q = at(arm, 1, max(w, 0.29)); return across(q, min(0.23, q[0] * 0.62), w, 0.345 + 0.015 * (0.7 - w)); }), [0, 0.007, 0]);
    f.bands("a", [-1, 1].flatMap((s) => [...[[1, 0], [1.45, 0.045]].map(([k, e]) => span([0.38, 0.6, 0.8, 1.035].map((y) => [s * k * half(y), rear(y) + e - 0.004, y]))), span([[s * 0.215, 0.24, 0.348], [s * 0.215, 0.62, 0.342]])]), [0.024, 0, 0]);
    const pad = (i, y) => [[-0.16, 0.25], [0.16, 0.25], [0.21, 0.3], [0.21, 0.63], [0.15, 0.68], [-0.15, 0.68], [-0.21, 0.63], [-0.21, 0.3]].map(([u, w]) => S(u - Math.sign(u) * i, w + (w < 0.46 ? i : -i), y));
    f.loft("cushion", [pad(0, 0.355), pad(0, 0.375), pad(0.025, 0.4)]); splayedLegs(f, S, 0.19, 0.6, 0.24, 0.335);
  }),
  /* Footstool to the rope wing chair: a rounded rope-wound frame with raised sides. */
  ropeFootstool: model((f, b, d, h) => {
    const S = place(b, d, h, 0.66, 0.54, 0.456), B = 0.31, D = 0.25, e = 0.55, pot = (t) => Math.sign(t) * abs(t) ** e, rise = (u) => 0.36 + 0.075 * (abs(u) / B) ** 2.6;
    f.pipe("a", N(40, (k) => { const u = B * pot(cos(PI * k / 20)); return S(u, D * pot(sin(PI * k / 20)), rise(u)); }), 0.019, 6, true);
    f.bands("a", N(33, (k) => -D + 0.02 + 0.0145 * k).map((w) => { const u = B * max(0, 1 - (abs(w) / D) ** (2 / e)) ** (e / 2), r = min(0.17, u * 0.6); return [[u, w, rise(u)], [r, w, 0.345], [-r, w, 0.345], [-u, w, rise(u)]].map((q) => S(...q)); }), [0, 0.007, 0]);
    f.bands("a", [-0.225, -0.165, 0.165, 0.225].map((u) => [S(u, -D + 0.015, rise(u) - 0.02), S(u, D - 0.015, rise(u) - 0.02)]), [0.02, 0, 0]); splayedLegs(f, S, 0.16, 0.13, -0.13, 0.335);
  }),
  /* Small round table on three splayed legs. */
  tripodSideTable: model((f, b, d, h) => {
    const t = min(0.022, h * 0.1), P = (k, r, y) => { const a = PI / 2 + 2 * PI * k / 3; return [b / 2 + r * b / 2 * cos(a), d / 2 - r * d / 2 * sin(a), y]; };
    f.rings("a", [[b / 2, d / 2, b / 2, d / 2, h - t], [b / 2, d / 2, b / 2, d / 2, h]], 28); for (const k of [0, 1, 2]) f.pipe("b", [P(k, 0.5, h - t), P(k, 0.88, 0)], [0.019, 0.013], 8);
  }),
  /* Tall cabinet on legs with herringbone grooves in the doors. */
  herringboneCabinet: model((f, b, d, h) => {
    const leg = min(0.3, h * 0.24), n = max(1, round(b / 0.48)), low = leg + 0.024, high = h - 0.024, s = (b - 0.043) / n, grooves = [];
    f.box("a", 0, b, 0.02, d, leg, h); for (const [p, q, y1, y2] of [[0, b, h - 0.02, h], [0, b, leg, leg + 0.02], [0, 0.02, leg + 0.02, h - 0.02], [b - 0.02, b, leg + 0.02, h - 0.02]]) f.box("a", p, q, 0, 0.02, y1, y2);
    const cut = (u1, y1, u2, y2) => { const l = Math.hypot(u2 - u1, y2 - y1), p = -(y2 - y1) / l * 0.0022, q = (u2 - u1) / l * 0.0022; grooves.push([[u1 + p, 0.003, y1 + q], [u1 - p, 0.003, y1 - q], [u2 - p, 0.003, y2 - q], [u2 + p, 0.003, y2 + q]]); };
    for (const k of N(n, (k) => k)) {
      const p = 0.0215 + k * s + 0.0015, q = p + s - 0.003, m = (p + q) / 2; f.box("door", p, q, 0.004, 0.02, low, high); cut(m, low, m, high);
      for (let y = high; y > low + 0.004; y -= 0.235) { const t = min((q - p) / 2, y - low); cut(m, y, m - t, y - t); cut(m, y, m + t, y - t); }
      const u = k % 2 || n === 1 ? p + 0.045 : q - 0.045, y = low + (high - low) * 0.456; f.pipe("knob", [[u, 0.004, y], [u, -0.018, y]], 0.012, 12);
    }
    f.sheet("b", grooves, [0]);
    for (const u of [0.04, b - 0.08]) for (const w of [0.02, d - 0.06]) f.box("a", u, u + 0.04, w, w + 0.04, 0, leg);
    for (const [p, q, r, t] of [[0.04, b - 0.04, 0.02, 0.04], [0.04, b - 0.04, d - 0.04, d - 0.02], [0.04, 0.06, 0.02, d - 0.02], [b - 0.06, b - 0.04, 0.02, d - 0.02]]) f.box("a", p, q, r, t, leg - 0.04, leg);
  }),
  /* Round coffee table: a slim ring around a glass top, four thin legs and a shelf below. */
  roundGlassTable: model((f, b, d, h) => {
    const P = (e, k, y) => { const a = PI * k / 16; return [b / 2 + (b / 2 - e) * cos(a), d / 2 - (d / 2 - e) * sin(a), y]; }, disc = (c, e, y1, y2) => f.rings(c, [y1, y2].map((y) => [b / 2, d / 2, b / 2 - e, d / 2 - e, y]), 32), low = h * 0.26;
    f.sheet("b", N(32, (k) => k).flatMap((k) => [[0, h - 0.025], [0, h], [0.02, h], [0.02, h - 0.025]].map(([e, y], j, q) => { const [g, z] = q[(j + 1) % 4]; return [P(e, k, y), P(e, k + 1, y), P(g, k + 1, z), P(g, k, z)]; })), [0]);
    disc("glass", 0.02, h - 0.018, h - 0.008); disc("b", 0.03, low, low + 0.015);
    for (const k of [4, 12, 20, 28]) { const [u, w] = P(0.012, k, 0); f.box("b", u - 0.01, u + 0.01, w - 0.01, w + 0.01, 0, h - 0.02); }
  }),
  /* Gaming chair: five-star base on castors, winged seat, high waisted back with two pillows, bent armrests and a footrest. */
  gamingChair: model((f, b, d, h) => {
    const S = place(b, d, h, 0.702, 0.812, 1.27, -0.062), span = (l) => l.map((q) => S(...q)), lean = 13 * PI / 180, T = ([u, w, y]) => [u, -0.235 - y * sin(lean) + w * cos(lean), 0.46 + y * cos(lean) + w * sin(lean)], pad = (c, l, t = (q) => q) => f.loft(c, l.map((o) => o.map((q) => S(...t(q)))));
    for (const k of N(5, (k) => k)) {
      const a = (160 - 72 * k) * PI / 180, c = cos(a), s = sin(a); f.pipe("b", span([[0.03 * c, 0.03 * s, 0.125], [0.17 * c, 0.17 * s, 0.11], [0.31 * c, 0.31 * s, 0.07]]), [0.026, 0.02, 0.015]);
      for (const e of [-0.017, 0.017]) { const [u, w] = [0.315 * c - s * e, 0.315 * s + c * e]; f.pipe("castor", span([[u + s * 0.011, w - c * 0.011, 0.028], [u - s * 0.011, w + c * 0.011, 0.028]]), 0.028, 8); }
    }
    f.pipe("b", span([[0, 0, 0.1], [0, 0, 0.4]]), 0.027, 10); pad("a", bevel(-0.205, -0.24, 0.4, 0.205, 0.28, 0.5, 0.04)); pad("side", bevel(-0.15, 0.02, 0.335, 0.15, 0.31, 0.385, 0.015));
    for (const u of [-0.275, 0.19]) pad("side", bevel(u, -0.22, 0.395, u + 0.085, 0.25, 0.525, 0.035));
    const edge = curve([[0.195, 0], [0.235, 0.09], [0.225, 0.22], [0.25, 0.36], [0.262, 0.47], [0.235, 0.56], [0.175, 0.645], [0.15, 0.72], [0.128, 0.785], [0.075, 0.825]]), layers = [[-0.05, 0.84], [-0.03, 1], [0.02, 1], [0.045, 0.86]], last = edge.length - 1;
    const Q = (i, j, s) => { const [e, k] = layers[j]; return S(...T([s * edge[i][0] * k, e, k === 1 ? edge[i][1] : edge[i][1] * 0.985 + 0.005])); }, rows = N(last, (i) => i);
    f.sheet("a", rows.map((i) => [Q(i, 3, -1), Q(i, 3, 1), Q(i + 1, 3, 1), Q(i + 1, 3, -1)]), [0]);
    f.sheet("side", [...rows.flatMap((i) => [[Q(i, 0, 1), Q(i, 0, -1), Q(i + 1, 0, -1), Q(i + 1, 0, 1)], ...[-1, 1].flatMap((s) => [0, 1, 2].map((j) => [Q(i, j, s), Q(i + 1, j, s), Q(i + 1, j + 1, s), Q(i, j + 1, s)]))]), ...[0, last].flatMap((i) => [0, 1, 2].map((j) => [Q(i, j, -1), Q(i, j, 1), Q(i, j + 1, 1), Q(i, j + 1, -1)]))], [0]);
    for (const [c, u, e, y, t] of [["castor", 0.135, 0.047, [0.02, 0.2, 0.4, 0.55], 0.005], ["band", 0.06, 0.049, [0.16, 0.5], 0.018]]) f.bands(c, [-1, 1].map((s) => y.map((v) => S(...T([s * u, e, v])))), [t, 0, 0]);
    pad("a", bevel(-0.125, 0.035, 0.47, 0.125, 0.115, 0.61, 0.03), T); pad("a", bevel(-0.15, 0.035, 0.06, 0.15, 0.125, 0.19, 0.035), T);
    for (const s of [-1, 1]) {
      f.pipe("a", span(curve([[s * 0.275, -0.25, 0.655], [s * 0.31, -0.12, 0.7], [s * 0.315, 0.03, 0.7], [s * 0.305, 0.15, 0.655]])), [0.018, 0.026, 0.034, 0.036, 0.036, 0.034, 0.028], 8);
      f.pipe("b", span([[s * 0.308, 0.1, 0.66], [s * 0.315, 0.09, 0.57], [s * 0.28, 0.02, 0.45], [s * 0.18, 0, 0.395]]), 0.016);
    }
  }),
  /* Dining chair with a curved back rail and a rounded upholstered seat. */
  curvedBackChair: model((f, b, d, h) => {
    const S = place(b, d, h, 0.48, 0.524, 0.768, -0.027), span = (l) => l.map((q) => S(...q)), half = curve([[0, 0.235], [0.13, 0.225], [0.205, 0.165], [0.228, 0.06], [0.195, -0.08], [0.125, -0.18], [0, -0.215]]), rim = [...half, ...half.slice(1, -1).reverse().map(([u, w]) => [-u, w])];
    f.loft("a", [[0.93, 0.402], [1, 0.412], [1, 0.428], [0.86, 0.441]].map(([k, y]) => rim.map(([u, w]) => S(u * k, w * k, y))));
    for (const s of [-1, 1]) { f.pipe("b", span([[s * 0.165, 0.145, 0.41], [s * 0.195, 0.195, 0]]), [0.023, 0.014], 4); f.pipe("b", span([[s * 0.205, -0.275, 0], [s * 0.175, -0.175, 0.4], [s * 0.16, -0.245, 0.73]]), [0.014, 0.025, 0.014], 4); f.pipe("b", span([[s * 0.172, -0.165, 0.385], [s * 0.165, 0.145, 0.388]]), 0.014, 4); }
    f.loft("b", N(13, (k) => { const u = -0.24 + 0.04 * k, q = abs(u) / 0.24, w = -0.262 + 1.35 * u * u, e = 0.073 - 0.034 * q ** 3, m = 0.695 + 0.012 * q * q, t = 0.01 * (1 - 0.35 * q ** 4); return span([[u, w - t + 0.012, m - e], [u, w + t + 0.012, m - e], [u, w + t - 0.012, m + e], [u, w - t - 0.012, m + e]]); }));
  }),
  /* High chair that grows with the child: leaning sides on runners, seat, footplate and two bent back rails. */
  growingHighChair: model((f, b, d, h) => {
    const S = place(b, d, h, 0.46, 0.54, 0.79), F = (y) => 0.2 - 0.4 * y / 0.79, slab = (c, u1, u2, o) => f.loft(c, [u1, u2].map((u) => o.map(([w, y]) => S(u, w, y))));
    for (const u of [-0.23, 0.195]) { slab("a", u, u + 0.035, [[0.22, 0], [F(0.79) + 0.03, 0.79], [F(0.79) - 0.05, 0.79], [0.12, 0]]); slab("a", u, u + 0.035, [[0.22, 0], [0.22, 0.035], [-0.27, 0.035], [-0.27, 0]]); }
    for (const [y, w] of [[0.53, 0.24], [0.27, 0.27]]) slab("b", -0.195, 0.195, [[F(y) - 0.09, y], [w, y], [w, y + 0.018], [F(y) - 0.09, y + 0.018]]);
    slab("a", -0.195, 0.195, [[-0.22, 0.01], [-0.18, 0.01], [-0.18, 0.04], [-0.22, 0.04]]);
    for (const y of [0.64, 0.735]) f.loft("a", N(9, (k) => { const u = -0.195 + 0.39 * k / 8, w = F(y) - 0.01 - 0.055 * (1 - (u / 0.195) ** 2); return [[w, y], [w, y + 0.055], [w - 0.012, y + 0.055], [w - 0.012, y]].map(([e, z]) => S(u, e, z)); }));
  }),
  /* Solid wood dining table: a thick top of glued staves on a dark apron and four sturdy legs. */
  solidWoodTable: model((f, b, d, h) => {
    const t = min(0.045, h * 0.1), low = h - t, tones = ["a", "s1", "a", "s2"], n = max(4, round(d / 0.0475)), s = (d - 0.004) / n, m = max(1, round(b / 1.15)), parts = {}, leg = min(0.09, b * 0.2, d * 0.2);
    f.box("edge", 0, b, 0, d, low, h - 0.001);
    for (const k of N(n, (k) => k)) { const cuts = [0.002, ...N(m - 1, (j) => b * (j + 0.5 + ((k * 7) % 11) / 11) / m), b - 0.002], w = 0.002 + k * s; cuts.slice(1).forEach((u, j) => (parts[tones[(k * 5 + j * 3 + ((k * k) % 7)) % 4]] ||= []).push([[cuts[j], w, h], [cuts[j], w + s, h], [u, w + s, h], [u, w, h]])); }
    for (const [c, quads] of Object.entries(parts)) f.sheet(c, quads, [0]);
    for (const [p, q, r, e] of [[0.03, b - 0.03, 0.03, 0.06], [0.03, b - 0.03, d - 0.06, d - 0.03], [0.03, 0.06, 0.03, d - 0.03], [b - 0.06, b - 0.03, 0.03, d - 0.03]]) f.box("b", p, q, r, e, low - 0.09, low);
    for (const u of [0.01, b - leg - 0.01]) for (const w of [0.01, d - leg - 0.01]) f.box("b", u, u + leg, w, w + leg, 0, low);
  }),
  /* Flush chest of drawers without handles: a gap above each drawer; a tall one gets two small drawers at the top. */
  flushChest: model((f, b, d, h) => {
    const base = min(0.08, h * 0.2), top = h - 0.02, gap = 0.012, n = max(1, round((h - 0.1) / 0.22)), r = (top - base) / n, m = max(1, round(b / 0.8));
    f.box("a", 0, b, 0.025, d, 0, top); f.box("a", 0, b, 0, d, top, h); f.box("a", 0, b, 0.002, 0.025, 0, base);
    for (const k of N(n, (k) => k)) { const y = base + k * r, c = m * (n > 4 && k === n - 1 ? 2 : 1), s = (b - 0.001) / c; f.box("b", 0.012, b - 0.012, 0.02, 0.025, y + r - gap, y + r); for (const i of N(c, (i) => i)) f.box("front", 0.0005 + i * s + 0.0015, 0.0005 + (i + 1) * s - 0.0015, 0.002, 0.025, y, y + r - gap); }
  }),
  /* Deep sofa with loose seat and back cushions on four legs; more width gives more cushions. */
  looseCushionSofa: model((f, b, d, h) => {
    const leg = min(0.12, h * 0.15), seat = min(0.45, h * 0.55), base = seat - 0.15, arm = min(0.2, b * 0.12), n = max(1, round((b - 2 * arm) / 0.62)), s = (b - 2 * arm) / n, back = d - 0.18;
    for (const u of [0.06, b - 0.1]) for (const w of [0.06, d - 0.1]) f.box("leg", u, u + 0.04, w, w + 0.04, 0, leg);
    f.box("a", 0, b, 0, d, leg, base); f.box("a", 0, b, back, d, base, h - 0.14); for (const u of [0, b - arm]) f.box("a", u, u + arm, 0, d, base, h - 0.22);
    for (const k of N(n, (k) => arm + k * s)) { f.box("b", k + 0.005, k + s - 0.005, 0.01, back, base, seat); f.box("b", k + 0.01, k + s - 0.01, back - 0.18, back, seat, h); }
  }),
  /* Low storage bench: doors in pairs with small knobs under one top. */
  doorBench: model((f, b, d, h) => {
    const t = 0.02, y = h - t, n = 2 * max(1, round(b / 0.64)), s = b / n;
    f.box("b", 0.005, b - 0.005, 0.018, d, 0, y); for (const u of [0, b - 0.005]) f.box("a", u, u + 0.005, 0, d, 0, y); f.box("a", 0, b, 0, d, y, h);
    f.doors("a", n, 0, b, 0, y).forEach((u, k) => f.knob("knob", u + (k % 2 ? -1 : 1) * (s / 2 - 0.035), y - 0.06, 0.009));
  }),
  /* Bedside table: one drawer with a round knob under an overhanging top, on four slim legs. */
  drawerNightTable: model((f, b, d, h) => {
    const o = 0.015, t = 0.018, y = h - t, low = y - min(0.15, h * 0.3), g = 0.034, slim = (u, w) => f.loft("a", [[0, 0.007], [low, 0]].map(([v, i]) => [[u + i, w + i, v], [u + g - i, w + i, v], [u + g - i, w + g - i, v], [u + i, w + g - i, v]]));
    f.box("a", 0, b, 0, d, y, h); for (const u of [o, b - o - g]) for (const w of [o, d - o - g]) { slim(u, w); f.box("a", u, u + g, w, w + g, low, y); }
    for (const u of [o + 0.006, b - o - 0.021]) f.box("a", u, u + 0.015, o + g, d - o - g, low, y); f.box("a", o + g, b - o - g, d - o - 0.02, d - o - 0.005, low, y); f.box("a", o + g, b - o - g, o + 0.004, d - o - 0.02, low, low + 0.018);
    f.box("gap", o + g, b - o - g, o + 0.014, o + 0.018, low + 0.018, y); f.box("a", o + g + 0.004, b - o - g - 0.004, o + 0.004, o + 0.014, low + 0.023, y - 0.005);
    const c = (low + y) / 2 + 0.008; f.pipe("b", [[b / 2, o + 0.004, c], [b / 2, o - 0.008, c], [b / 2, o - 0.012, c], [b / 2, o - 0.022, c]], [0.006, 0.006, 0.015, 0.012], 10);
  }),
  /* Shaggy rug: an uneven pile in two close tones. */
  shaggyRug: model((f, b, d, h) => {
    const cells = (l) => max(4, min(25, round(l / 0.1))), nx = cells(b), nd = cells(d), rnd = (i, k) => { const v = sin(i * 12.99 + k * 78.23) * 43758.55; return v - Math.floor(v); }, parts = { a: [], b: [] };
    const q = (i, k) => { const rim = !i || !k || i === nx || k === nd; return [b * (rim ? i : i + (rnd(k, i) - 0.5) * 0.5) / nx, d * (rim ? k : k + (rnd(i + 5, k) - 0.5) * 0.5) / nd, h * (rim ? 0.45 : 0.55 + 0.45 * rnd(i, k))]; };
    for (const i of N(nx, (i) => i)) for (const k of N(nd, (k) => k)) parts[rnd(i + 3, k + 7) < 0.6 ? "a" : "b"].push([q(i, k), q(i + 1, k), q(i + 1, k + 1), q(i, k + 1)]);
    f.box("b", 0, b, 0, d, 0, h * 0.44); for (const [c, quads] of Object.entries(parts)) f.sheet(c, quads, [0]);
  }),
  /* Low bench of wooden slats on two plain ends. */
  slattedBench: model((f, b, d, h) => { const n = max(2, round(d / 0.078)), s = d / n; for (const k of N(n, (k) => k)) f.box("a", 0, b, k * s + 0.005, (k + 1) * s - 0.005, h - 0.03, h); for (const u of [b * 0.045, b * 0.955 - 0.04]) f.box("b", u, u + 0.04, 0.02, d - 0.02, 0, h - 0.035); f.box("b", b * 0.045 + 0.04, b * 0.955 - 0.04, d * 0.77, d * 0.77 + 0.02, h * 0.7, h * 0.88); }),
  /* Low bed on a closed base with a quilted cover and pillows in a row. */
  lowPlatformBed: model((f, b, d, h) => {
    const y = h * 0.4, n = max(1, round(b / 0.4)), s = (b - 0.12) / n; f.box("a", 0, b, 0, d, 0, y); f.box("a", 0, b, d - 0.04, d, y, h); f.box("b", 0.02, b - 0.02, 0.02, d - 0.04, y, h * 0.69); f.soft("b", 0, b, 0, d * 0.73, h * 0.545, h * 0.765, 0.02);
    for (const k of N(20, (k) => k + 1)) f.box("line", 0.015, b - 0.015, d * 0.73 * k / 21 - 0.004, d * 0.73 * k / 21 + 0.004, h * 0.765, h * 0.765 + 0.003); for (const k of N(n, (k) => k)) f.soft("b", 0.06 + k * s + 0.01, 0.06 + (k + 1) * s - 0.01, d - 0.42, d - 0.07, h * 0.69, h * 0.91, 0.05);
  }),
  /* Wardrobe with doors and a row of short cupboard doors above them. */
  topCupboardWardrobe: model((f, b, d, h) => {
    const w = 0.026, t = 0.02, n = max(1, round(b / 0.55)), s = b / n, y = h * 0.808; f.box("a", 0, b, w + t, d, 0, h); f.box("gap", 0, b, w + t - 0.001, w + t, h * 0.034, h - 0.01);
    for (const k of N(n, (k) => k)) { const u = k * s, g = u + (k % 2 || n === 1 ? 0.05 : s - 0.05); const first = (draw) => (k ? draw() : f.part(n === 1 ? "right" : "left", draw));
      first(() => f.box("a", u + 0.003, u + s - 0.003, w, w + t - 0.001, h * 0.034, y - 0.003)); f.box("a", u + 0.003, u + s - 0.003, w, w + t - 0.001, y + 0.003, h - 0.01); first(() => bar(f, "b", g, h * 0.447, 0.2, w, true)); bar(f, "b", g, y + 0.075, 0.08, w, true); }
  }),
  /* Wall shelf divided into cubbies with a loose box in each. */
  cubbyWallShelf: model((f, b, d, h) => {
    const t = 0.015, n = max(1, round(b / 0.32)), m = max(1, round(h / 0.15)); f.box("a", 0, b, d - 0.01, d, 0, h); for (const j of N(m + 1, (j) => j)) f.box("a", 0, b, 0, d - 0.01, j * (h - t) / m, j * (h - t) / m + t); for (const i of N(n + 1, (i) => i)) f.box("a", i * (b - t) / n, i * (b - t) / n + t, 0.001, d - 0.01, t, h - t);
    for (const i of N(n, (i) => i)) for (const j of N(m, (j) => j)) f.box("b", i * (b - t) / n + t + 0.006, (i + 1) * (b - t) / n - 0.006, 0.005, d * 0.8, j * (h - t) / m + t + 0.004, (j + 1) * (h - t) / m - 0.004);
  }),
  /* Narrow ledges above each other for picture books, each with an edge that holds the books. */
  pictureLedges: model((f, b, d, h) => { const e = 0.06, n = max(2, round((h - e) / 0.35) + 1); for (const k of N(n, (k) => k * (h - e) / (n - 1))) { f.box("a", 0, b, 0, d, k, k + 0.02); f.box("b", 0, b, 0, 0.012, k + 0.02, k + e); } }),
  /* Shallow shoe cabinet with fronts that tip out. */
  flapShoeCabinet: model((f, b, d, h) => { const w = 0.025, n = max(1, round(h / 0.31)), s = (h - 0.045) / n; f.box("a", 0, b, w, d, 0, h - 0.02); f.box("a", 0, b, 0, d, h - 0.02, h); for (const k of N(n, (k) => k)) { const y = 0.05 + k * s; f.box("a", 0.004, b - 0.004, 0.01, w, y, y + s * 0.9 - 0.012); f.box("b", 0.004, b - 0.004, 0.004, w, y + s * 0.9 - 0.012, y + s * 0.98 - 0.012); } }),
  /* Low open rack for shoes with two shelves. */
  openShoeRack: model((f, b, d, h) => { f.box("a", 0, 0.015, 0, d, 0, h); f.box("a", b - 0.015, b, 0, d, 0, h); for (const q of [0.3, 0.82]) f.box("b", 0.015, b - 0.015, 0, d, h * q, h * q + 0.015); }),
  /* Coat hooks along a wall board, with jackets on some of them. */
  coatHookRail: model((f, b, d, h) => {
    const w = d * 0.29, y = h * 0.665, n = max(2, round(b / 0.5)), c = ["coat1", "coat2", "coat3", "coat4"]; f.box("a", 0, b, w, d, h * 0.73, h);
    for (const k of N(n, (k) => k)) { const u = b * 0.27 + b * 0.47 * k / (n - 1), i = n - 1 - k; f.box("b", u - 0.006, u + 0.006, w, d, y, y + 0.03); f.box("b", u - 0.006, u + 0.006, w, w + 0.012, y + 0.03, y + 0.05);
      if (i < 4) { const low = h * [0.09, 0.04, 0.13, 0][i], q = min(0.16, b * 0.24 / (n - 1) + 0.09); f.loft(c[i], [0, d * 0.94].map((v) => [[u - 0.04, v, y], [u - q, v, y - 0.09], [u - q, v, low], [u + q, v, low], [u + q, v, y - 0.09], [u + 0.04, v, y]])); } }
  }),
  /* Shelf of slats between two thin brackets. */
  slattedWallShelf: model((f, b, d, h) => { const n = max(3, round(d / 0.036)), s = d / n; for (const k of N(n, (k) => k)) f.box("a", 0, b, k * s + (k ? 0.007 : 0), (k + 1) * s - (k < n - 1 ? 0.007 : 0), h / 2, h); for (const u of [b * 0.07, b * 0.93 - 0.02]) f.box("b", u, u + 0.02, 0, d, 0, h / 2); }),
  /* Round pouffe with a loose lid. */
  lidPouffe: model((f, b, d, h) => { const r = (q, y) => [b / 2, d / 2, b / 2 * q, d / 2 * q, y]; f.rings("a", [r(0.947, 0), r(0.947, h * 0.79)], 16); f.rings("b", [r(1, h * 0.803), r(1, h * 0.97), r(0.96, h)], 16); }),
  /* Clothes rail on curved feet, full of garments on hangers. */
  clothesRail: model((f, b, d, h) => {
    const r = 0.0125, m = d / 2, H = h - r, n = max(3, round((b - 0.22) / 0.083) + 1), c = ["dark", "b", "cloth1", "cloth2", "cloth3"]; f.pipe("a", curve([[r, m, 0.12], [r, m, H - 0.08], [0.09, m, H], [b - 0.09, m, H], [b - r, m, H - 0.08], [b - r, m, 0.12]], 2), r, 6);
    for (const u of [r, b - r]) f.pipe("a", [[u, r, 0], [u, r, 0.08], [u, 0.053, 0.12], [u, d - 0.053, 0.12], [u, d - r, 0.08], [u, d - r, 0]], r, 6); for (const s of [-0.11, 0.11]) f.pipe("a", [[r, m + s, 0.12], [b - r, m + s, 0.12]], 0.009, 5);
    for (const k of N(n, (k) => k)) { const u = 0.123 + k * (b - 0.246) / (n - 1), t = 0.015 + 0.004 * (k * 7 % 3), l = (H - 0.2) * (0.5 + 0.06 * (k * 5 % 6)), q = min(0.2, d * 0.43), y = H - 0.07; f.loft(c[(k * 3 + (k > 4)) % 5], [u - t, u + t].map((v) => [[v, m + 0.05, y], [v, m + q, y - 0.07], [v, m + q, y - 0.28], [v, m + q - 0.02, y - l], [v, m - q + 0.02, y - l], [v, m - q, y - 0.28], [v, m - q, y - 0.07], [v, m - 0.05, y]])); f.box("a", u - 0.002, u + 0.002, m - 0.002, m + 0.002, y, H); }
  }),
  /* Walk-in store built into a corner of a room: a door in the right-hand part of the front and shelves on the wall inside. */
  cornerStoreRoom: model((f, b, d, h) => {
    const t = 0.06, u2 = b - 0.12, dw = min(0.72, b * 0.7), u1 = u2 - dw, y = min(2.05, h * 0.9), e = 0.045; f.box("a", 0, t, e, d, 0, h); f.box("a", t, u1, e, e + t, 0, h); f.box("a", u2, b, e, e + t, 0, h); f.box("a", u1, u2, e, e + t, y, h); f.box("b", u1 + 0.005, u2 - 0.005, e + 0.002, e + 0.04, 0.01, y - 0.005);
    for (const u of [u1 - 0.06, u2]) f.box("b", u, u + 0.06, e - 0.015, e, 0, y + 0.06); f.box("b", u1, u2, e - 0.015, e, y, y + 0.06); f.box("metal", u1 + 0.05, u1 + 0.17, 0, 0.015, h * 0.45, h * 0.45 + 0.02); f.box("metal", u1 + 0.05, u1 + 0.07, 0.015, e, h * 0.45, h * 0.45 + 0.02); for (const q of [0.29, 0.45, 0.6, 0.75]) f.box("shelf", t, b - 0.005, d - min(0.4, d * 0.42), d - 0.005, h * q, h * q + 0.02);
  }),
  /* Shelves on angled brackets, one above the other. */
  bracketWallShelves: model((f, b, d, h) => {
    const n = max(1, round((h - 0.17) / 0.35) + 1), s = (h - 0.17) / max(1, n - 1); for (const k of N(n, (k) => (n === 1 ? h - 0.02 : 0.15 + k * s))) { f.box("a", 0, b, 0, d, k, k + 0.02); for (const u of [b * 0.1, b * 0.9 - 0.02]) f.loft("b", [u, u + 0.02].map((v) => [[v, d, k], [v, d, max(0, k - 0.15)], [v, d - 0.02, max(0, k - 0.15)], [v, d * 0.15, k - 0.02], [v, d * 0.15, k]])); }
  }),
  /* Narrow wall shelf with a round vase and a small leaning mirror. */
  vaseWallShelf: model((f, b, d, h) => {
    const { B, ring, P } = ref(f, b, d, h, 145, 24, 58); B("a", 0, 145, 0, 24, 18, 20); for (const u of [28.8, 113.8]) { B("a", u, u + 2.4, 0, 19, 16, 18); B("a", u, u + 2.4, 0, 2, 0, 16); }
    ring("b", 62, 12, [[3, 20], ...N(7, (k) => PI * (0.12 + 0.78 * k / 6)).map((a) => [11 * sin(a), 31 - 11 * cos(a)]), [3.5, 41]], 16); const Q = (u, w, y) => P(u, w, y); f.loft("frame", [[112, 139]].flatMap(([p, q]) => [[Q(p, 5, 20), Q(q, 5, 20), Q(q, 18, 58), Q(p, 18, 58)], [Q(p, 6, 20), Q(q, 6, 20), Q(q, 19, 58), Q(p, 19, 58)]])); f.sheet("glass", [[Q(112.6, 4.8, 21), Q(138.4, 4.8, 21), Q(138.4, 17.6, 57.2), Q(112.6, 17.6, 57.2)]], [0]);
  }),
  /* Small-parts organiser: many little drawers, larger ones at the top. */
  partsOrganiser: model((f, b, d, h) => {
    const w = 0.006, y = h * 0.36; f.box("b", 0, b, w, d, 0, y); f.box("a", 0, b, w, d, y, h); const n = max(2, round(b / 0.083)), rows = (y1, y2, m, k) => { for (const i of N(k, (i) => i)) for (const j of N(m, (j) => j)) f.box("face", b * 0.04 + i * b * 0.92 / k + 0.004, b * 0.04 + (i + 1) * b * 0.92 / k - 0.004, 0, w, y1 + 0.01 + j * (y2 - y1 - 0.02) / m + 0.004, y1 + 0.01 + (j + 1) * (y2 - y1 - 0.02) / m - 0.004); };
    rows(0, y, max(1, round(y / 0.047)), n); rows(y, h, max(1, round((h - y) / 0.05)), n);
  }),
  /* Standing desk with two monitors on one arm, a mat, a keyboard, a mouse and a closed laptop. */
  monitorDesk: model((f, b, d, h) => {
    const y = h * 0.528, m = b / 2 + 0.08, w = d - 0.2, s = min(0.61, b * 0.38), H = min(0.365, h * 0.27), z = y + min(0.16, h * 0.12); f.box("a", 0, b, 0, d, y - 0.025, y); for (const u of [0.24, b - 0.24]) { f.box("b", u - 0.035, u + 0.035, d / 2 - 0.05, d / 2 + 0.05, 0.03, y - 0.025); f.box("b", u - 0.035, u + 0.035, 0.04, d - 0.06, 0, 0.03); } f.box("b", 0.2, b - 0.2, d / 2 - 0.03, d / 2 + 0.03, y - 0.07, y - 0.026);
    f.box("mat", b - 0.96 * b / 1.6, b - 0.08, 0.05, 0.37, y, y + 0.004); f.box("a", b - 0.82 * b / 1.6, b - 0.38 * b / 1.6, 0.13, 0.27, y + 0.004, y + 0.022); f.box("a", b - 0.29 * b / 1.6, b - 0.22 * b / 1.6, 0.14, 0.25, y + 0.004, y + 0.035); f.box("a", 0.12, 0.12 + b * 0.225, d - 0.38, d - 0.14, y, y + 0.02);
    f.rings("b", [[m, w + 0.07, 0.02, 0.02, y], [m, w + 0.07, 0.02, 0.02, y + 0.42]], 10); f.box("b", m - 0.06, m + 0.06, w + 0.02, w + 0.13, y, y + 0.012); f.box("b", m - s / 2, m + s / 2, w + 0.02, w + 0.05, y + 0.35, y + 0.38); f.box("camera", m + s * 0.44, m + s * 0.54, w - 0.03, w + 0.01, h - 0.063, h); f.box("camera", m + s * 0.48, m + s * 0.5, w - 0.015, w - 0.003, z + H - 0.03, h - 0.063);
    for (const k of [-1, 1]) { const Q = (e, g, v) => [m + k * s * 0.515 + e * 0.9925 - k * g * 0.122, w - 0.01 + k * e * 0.122 * k * k + g * 0.9925, v], face = (g, i) => [Q(-s / 2 + i, g, z + i), Q(s / 2 - i, g, z + i), Q(s / 2 - i, g, z + H - i), Q(-s / 2 + i, g, z + H - i)]; f.loft("b", [face(-0.012, 0), face(0.02, 0)]); f.sheet("screen", [face(-0.0135, 0.01)], [0]); }
  }),
  /* Clothes rail of black pipe with two round wall plates, full of coats on wire hangers. */
  pipeCoatRail: model((f, b, d, h) => {
    const r = 0.0165, R = 0.045, y = h - R, w = min(d - 0.12, max(d * 0.45, 0.06)), u1 = R, u2 = b - R, n = max(3, min(12, round((b - 0.3) / 0.075))), q = min(w - 0.005, d - w - 0.03, 0.3), c = ["b", "coat1", "b", "coat2", "coat3"];
    for (const u of [u1, u2]) { f.pipe("a", [[u, d, y], [u, d - 0.008, y]], R, 16); f.pipe("a", [[u, d - 0.008, y], [u, d - 0.03, y]], 0.024, 10); }
    f.pipe("a", [[u1, d - 0.01, y], [u1, w + 0.05, y], [u1 + 0.015, w + 0.015, y], [u1 + 0.05, w, y], [u2 - 0.05, w, y], [u2 - 0.015, w + 0.015, y], [u2, w + 0.05, y], [u2, d - 0.01, y]], r, 8);
    for (const k of N(n, (k) => k)) {
      const u = u1 + 0.1 + k * (u2 - u1 - 0.2) / (n - 1), t = 0.02 + 0.006 * (k * 7 % 3), top = y - 0.11, low = k === 1 ? 0 : (top * 0.3) * (k * 5 % 4) / 4, z = (v) => top - (top - low) * v;
      f.pipe("a", [[u, w, top], [u, w - 0.02, y - 0.006], [u, w, y + r + 0.004], [u, w + 0.02, y]], 0.003, 3);
      f.loft(c[(k * 3 + (k > 4)) % 5], [[-0.6, 0.94], [-1, 1], [1, 1], [0.6, 0.94]].map(([s, v]) => [[0.05, 0], [q * v, 0.09], [q * v, 0.5], [q * v * 0.94, 1], [-q * v * 0.94, 1], [-q * v, 0.5], [-q * v, 0.09], [-0.05, 0]].map(([g, a]) => [u + s * t, w + g, z(a)])));
      if (k % 4 === 2) f.rings("fur", [[u, w, t, 0.05, top - 0.05], [u, w, t + 0.02, 0.1, top - 0.02], [u, w, t + 0.02, 0.09, top + 0.02], [u, w, t, 0.05, top + 0.04]], 10);
    }
  }),
  /* Row of wall cabinets with doors in pairs, bow handles and a wooden rail below. */
  wallCabinetRow: model((f, b, d, h) => {
    const e = 0.036, n = max(1, round(b / 0.51)), s = b / n, y = 0.045, H = h - y - min(0.12, h * 0.13); f.box("b", 0, b, e + 0.012, d, 0.02, h); f.box("wood", 0, b, e, e + 0.02, 0, 0.035);
    for (const k of N(n, (k) => k)) { const l = k * s + (k % 2 ? 0.006 : 0.015), r = (k + 1) * s - (k % 2 || k === n - 1 ? 0.015 : 0.006); f.box("a", l, r, e, e + 0.02, y, y + H); bow(f, "metal", k % 2 ? l + 0.05 : r - 0.05, y + 0.15, 0.13, e, true); }
  }),
  /* Tall storage cabinet: doors in a light frame on a low plinth. */
  tallCabinet: model((f, b, d, h) => {
    const e = 0.036, n = max(1, round(b / 0.42)), s = b / n, y = 0.06, g = 0.016; f.box("b", 0.02, b - 0.02, e + 0.04, d, 0, y); f.box("b", 0, b, e + 0.004, d, y, h); for (const k of N(n, (k) => k)) { f.box("a", k * s + g / 2, (k + 1) * s - g / 2, e, e + 0.02, y + g, h - g); bow(f, "metal", (k + 0.5) * s + (k % 2 ? -1 : 1) * (s / 2 - 0.055), h * 0.55, 0.14, e, true); }
  }),
  /* Steel drawer unit for tools with an overhanging top. */
  toolDrawers: model((f, b, d, h) => {
    const e = 0.036, t = 0.03, y = 0.06, n = max(2, round((h - t - y) / 0.175)), s = (h - t - y) / n; f.box("top", 0, b, 0.016, d, h - t, h); f.box("a", 0.01, b - 0.01, e + 0.016, d - 0.02, 0, h - t); f.box("metal", 0.006, b - 0.006, e + 0.004, e + 0.016, y, h - t); for (const k of N(n, (k) => k)) { f.box("a", 0.006, b - 0.006, e, e + 0.004, y + k * s + 0.005, y + (k + 1) * s - 0.005); bow(f, "b", b / 2, y + (k + 0.62) * s, min(0.15, b * 0.4), e, false); }
  }),
  /* Families: seats, mattresses, leaves, doors and shelves follow the size. */
  familySofa: familySofa(""),
  cornerSofaLeft: familySofa("corner", true), cornerSofaRight: familySofa("corner"),
  chaiseSofaLeft: familySofa("chaise", true), chaiseSofaRight: familySofa("chaise"),
  slatHeadBed: familyBed("slats"), drawerBed: familyBed("drawers"), boxBed: familyBed("box"),
  roundPedestalTable: familyRoundTable("pedestal"), roundLegTable: familyRoundTable("legs"), ovalDiningTable: familyRoundTable("legs"), ovalCoffeeTable: familyRoundTable("legs", true),
  extendingTable: familyExtendingTable(false), roundExtendingTable: familyExtendingTable(true),
  cubeShelf: model((f, b, d, h) => {
    const T = 0.035, t = 0.016, n = max(1, round((b - T) / 0.37)), m = max(1, round((h - T) / 0.37)), s = (b - 2 * T) / n, v = (h - 2 * T) / m;
    f.box("a", 0, b, 0, d, 0, T); f.box("a", 0, b, 0, d, h - T, h); for (const u of [0, b - T]) f.box("a", u, u + T, 0, d, T, h - T);
    N(n - 1, (k) => f.box("a", T + (k + 1) * s - t / 2, T + (k + 1) * s + t / 2, 0.004, d - 0.004, T, h - T)); N(m - 1, (k) => f.box("a", T, b - T, 0.004, d - 0.004, T + (k + 1) * v - t / 2, T + (k + 1) * v + t / 2));
    N(n, (k) => { const u = T + k * s, g = t / 2 + 0.006; f.box("b", u + g, u + s - g, 0.012, d - 0.02, T + 0.003, T + v - g - 0.01); f.box("gap", u + s / 2 - 0.035, u + s / 2 + 0.035, 0.01, 0.013, T + v * 0.72, T + v * 0.72 + 0.022); });
  }),
  doorBookcase: model((f, b, d, h) => {
    const t = 0.02, e = 0.025, cut = h * 0.4, n = max(1, round(b / 0.45)), m = max(1, round((h - cut) / 0.34));
    for (const u of [0, b - t]) f.box("a", u, u + t, e, d, 0, h); f.box("a", 0, b, e, d, h - t, h); f.box("a", t, b - t, d - 0.008, d, 0, h - t); f.box("a", t, b - t, e + 0.03, d, 0, 0.06); f.box("a", t, b - t, e + 0.02, d, 0.06, 0.08); f.box("a", t, b - t, e, d, cut, cut + t);
    N(m - 1, (k) => { const y = cut + (h - cut) * (k + 1) / m; f.box("a", t, b - t, e + 0.015, d, y - t / 2, y + t / 2); });
    N(n, (k) => { const s = (b - 0.004) / n, u = 0.002 + k * s, v = u + (k % 2 || n === 1 ? 0.04 : s - 0.04); f.box("b", u + 0.002, u + s - 0.002, e - 0.001, e + 0.018, 0.064, cut - 0.003); bar(f, "metal", v, cut - 0.12, 0.13, e, true); });
  }),
  ladderShelf: model((f, b, d, h) => {
    const n = max(3, round(h / 0.38)), t = 0.045, at = (y) => (d - t) * y / h;
    for (const u of [0, b - 0.028]) f.loft("b", [u, u + 0.028].map((v) => [[v, 0, 0], [v, t, 0], [v, d, h], [v, d - t, h]]));
    N(n, (k) => { const y = h * (k + 0.55) / n; f.box("a", 0.028, b - 0.028, at(y), d, y, y + 0.02); f.box("a", 0.028, b - 0.028, d - 0.015, d, y + 0.02, y + 0.06); });
  }),
  bunkbed: familyLoftBed(2), loftBed: familyLoftBed(1, true),
  juniorBed: model((f, b, d, h) => {
    const y = h * 0.36, m = 0.1, r = 0.05, p = 0.03, end = (u, k) => f.loft("a", [u, u + p].map((v) => [[v, 0, 0], [v, d, 0], [v, d, h * k - r], [v, d - r, h * k], [v, r, h * k], [v, 0, h * k - r]])); end(0, 1); end(b - p, 0.8);
    for (const w of [0.01, d - 0.03]) f.box("a", p, b - p, w, w + 0.02, y - 0.1, y + 0.03); f.box("a", p, b - p, 0.03, d - 0.03, y - 0.02, y); f.soft("linen", p, b - p, 0.03, d - 0.03, y, y + m, 0.03);
    f.soft("b", p + (b - 2 * p) * 0.38, b - p - 0.01, 0.03, d - 0.03, y + m - 0.05, y + m + 0.04, 0.035); f.soft("pillow", p + 0.04, p + min(0.42, b * 0.26), 0.12, d - 0.12, y + m - 0.01, y + m + 0.07, 0.035);
    for (const w of [0.01, d - 0.03]) { const q = w < 0.02 ? b * 0.5 : b - p; f.box("a", p, q, w, w + 0.02, h * 0.68, h * 0.76); f.box("a", q - 0.05, q, w, w + 0.02, y + 0.03, h * 0.68); }
  }),
  toyStorage: model((f, b, d, h) => {
    const p = 0.022, m = max(2, round(h / 0.31)), n = max(2, round((b - 2 * p) / 0.3)), s = (b - 2 * p) / n, v = (h - 0.05) / m, tones = ["b", "binA", "binB"];
    for (const u of [0, b - p]) f.box("a", u, u + p, 0, d, 0, h); f.box("a", p, b - p, d - 0.012, d, 0.05, h); f.box("a", p, b - p, 0, d, h - p, h); f.box("a", p, b - p, 0.03, d, 0.02, 0.04);
    N(m, (j) => { const y = 0.05 + j * v; for (const [w, q] of [[0.05, 0], [d * 0.72, 0.07]]) f.box("a", p, b - p, w, w + 0.02, y + q, y + q + 0.02); N(n, (k) => {
      const u = p + k * s, g = 0.012, c = tones[(j + k * 2) % 3], H = min(0.17, v * 0.6), w2 = d - 0.03, i = 0.018, low = y + 0.02, back = y + 0.09;
      f.loft(c, [[g + 0.02, 0], [g, 1]].map(([x, t]) => [[u + x, 0.02 + 0.02 * (1 - t), low + H * t], [u + s - x, 0.02 + 0.02 * (1 - t), low + H * t], [u + s - x, w2 - 0.02 * (1 - t), back + H * t], [u + x, w2 - 0.02 * (1 - t), back + H * t]]));
      const z = (w) => low + H + (back - low) * (w - 0.02) / (w2 - 0.02) + 0.001; f.sheet("shade", [[[u + g + i, 0.02 + i, z(0.02 + i)], [u + s - g - i, 0.02 + i, z(0.02 + i)], [u + s - g - i, w2 - i, z(w2 - i)], [u + g + i, w2 - i, z(w2 - i)]]], [0]); }); });
  }),
  sitStandDesk: model((f, b, d, h) => {
    const t = 0.025, y = h - t, i = min(0.22, b * 0.16); f.box("a", 0, b, 0, d, y, h); f.box("b", i, b - i, d / 2 - 0.03, d / 2 + 0.03, y - 0.045, y - 0.005);
    for (const u of [i, b - i]) { f.box("b", u - 0.035, u + 0.035, 0.05, d - 0.05, 0, 0.03); f.box("b", u - 0.04, u + 0.04, d / 2 - 0.03, d / 2 + 0.03, 0.03, y * 0.55); f.box("b", u - 0.032, u + 0.032, d / 2 - 0.022, d / 2 + 0.022, y * 0.55, y - 0.04); f.box("b", u - 0.025, u + 0.025, 0.08, d - 0.08, y - 0.03, y); }
    f.box("panel", b - i - 0.02, b - i + 0.08, 0.004, 0.05, y - 0.022, y);
  }),
  cornerDeskLeft: familyCornerDesk(false), cornerDeskRight: familyCornerDesk(true),
  drawerDesk: model((f, b, d, h) => {
    const t = 0.028, y = h - t, c = min(0.42, b * 0.36), e = 0.025, v = (y - 0.05) / 3; f.box("a", 0, b, 0, d, y, h); f.box("a", 0.01, 0.035, 0.03, d - 0.02, 0, y); f.box("a", 0.035, b - c, d - 0.06, d - 0.04, y * 0.45, y);
    f.box("a", b - c, b - 0.01, e + 0.016, d - 0.02, 0.05, y); f.box("a", b - c + 0.02, b - 0.03, 0.07, d - 0.04, 0, 0.05); N(3, (k) => { f.box("b", b - c + 0.003, b - 0.013, e, e + 0.018, 0.05 + k * v + 0.003, 0.05 + (k + 1) * v - 0.003); bar(f, "metal", b - c / 2 - 0.005, 0.05 + (k + 1) * v - 0.05, min(0.16, c * 0.45), e); });
  }),
  officechair: model((f, b, d, h) => {
    const u = b / 2, w = d / 2, seat = min(0.48, h * 0.44), R = [(u - 0.023) / 0.951, w - 0.03], half = min(0.25, max(b * 0.2, b / 2 - 0.075)), dep = min(0.24, d * 0.4), top = h - 0.02;
    for (const k of N(5, (k) => 2 * PI * k / 5 - PI / 2)) { const p = [u + R[0] * cos(k), w + R[1] * sin(k)]; f.pipe("b", [[u, w, 0.115], [...p, 0.075]], [0.026, 0.016], 6); wheel(f, "b", p[0] - 0.022, p[0] + 0.022, p[1], 0.03, 0.03, 0.03, 10); }
    f.rings("b", [[u, w, 0.035, 0.035, 0.08], [u, w, 0.035, 0.035, 0.17], [u, w, 0.02, 0.02, 0.175], [u, w, 0.02, 0.02, seat - 0.08]], 10); f.box("b", u - 0.09, u + 0.09, w - 0.1, w + 0.12, seat - 0.09, seat - 0.06);
    f.soft("a", u - half, u + half, w - dep, max(w + dep * 0.92, d - 0.1), seat - 0.065, seat + 0.02, 0.035); const r = [[seat + 0.09, 0.82, 0], [seat + 0.2, 0.9, 0.012], [seat + (top - seat) * 0.6, 0.92, 0.03], [top, 0.76, 0.05]], W = max(w + dep * 0.78, d - 0.13);
    f.loft("a", r.map(([y, k, q]) => N(8, (j) => { const x = -1 + 2 * (j % 4) / 3, s = j < 4 ? 1 : -1; return [u + s * x * half * k, W + q - 0.03 * (1 - x * x) + (j < 4 ? 0.03 : 0.075), y]; }))); f.pipe("b", [[u, w + dep * 0.5, seat - 0.07], [u, W + 0.1, seat - 0.02], [u, W + 0.095, seat + 0.3]], 0.018, 6);
    for (const s of [-1, 1]) { f.pipe("b", [[u + s * half * 0.8, w, seat - 0.07], [u + s * (half + 0.04), w, seat - 0.05], [u + s * (half + 0.04), w + 0.02, seat + 0.17]], 0.014, 6); f.soft("b", u + s * (half + 0.04) - 0.035, u + s * (half + 0.04) + 0.035, w - 0.13, w + 0.12, seat + 0.165, seat + 0.195, 0.012); }
  }),
  drawerPedestal: model((f, b, d, h) => {
    const e = 0.025, r = 0.05, n = max(2, round((h - r) / 0.18)), v = (h - r - 0.02) / n; f.box("a", 0, b, e + 0.016, d, r, h - 0.02); f.box("a", 0, b, e - 0.005, d, h - 0.02, h);
    N(n, (k) => { f.box("b", 0.003, b - 0.003, e, e + 0.018, r + k * v + 0.002, r + (k + 1) * v - 0.003); bar(f, "metal", b / 2, r + (k + 1) * v - 0.045, min(0.16, b * 0.4), e); }); for (const u of [0.05, b - 0.05]) for (const w of [0.08, d - 0.06]) wheel(f, "metal", u - 0.014, u + 0.014, w, r / 2, r / 2, r / 2, 10);
  }),
  /* Dressing table: a wide drawer under the top, a small one below the mirror, and the mirror fixed at the back. */
  dressingTable: model((f, b, d, h) => {
    const y = h * 0.47, t = 0.022, low = y - 0.13, o = 0.03, g = 0.05, W = b * 0.62, box = min(0.1, h * 0.07), w = d - 0.17; f.box("b", 0, b, 0, d, y - t, y); f.box("a", o, b - o, o, d - 0.015, low, y - t);
    for (const u of [o, b - o - g]) for (const v of [o, d - 0.015 - g]) f.loft("a", [[0, 0.01], [low, 0]].map(([z, i]) => [[u + i, v + i, z], [u + g - i, v + i, z], [u + g - i, v + g - i, z], [u + i, v + g - i, z]]));
    const front = (u1, u2, v, y1, y2, k) => { f.box("gap", u1, u2, v - 0.002, v, y1, y2); f.box("a", u1 + 0.003, u2 - 0.003, v - 0.014, v - 0.002, y1 + 0.003, y2 - 0.003); for (const p of k) disc(f, "metal", u1 + (u2 - u1) * p, v - 0.032, v - 0.014, (y1 + y2) / 2, 0.012, 10); };
    front(o + g, b - o - g, o, low + 0.012, y - t - 0.006, [0.22, 0.78]); const u1 = (b - W) / 2, u2 = u1 + W; f.box("a", u1, u2, w, d - 0.02, y, y + box); front(u1 + 0.02, u2 - 0.02, w, y + 0.01, y + box - 0.008, [0.5]);
    const k = 0.055, z = y + box, H = h - 0.02, e = d - 0.05; for (const u of [u1, u2 - k]) f.box("a", u, u + k, e, d - 0.02, z, H); f.box("a", u1, u2, e, d - 0.02, z, z + k); f.box("a", u1, u2, e, d - 0.02, H - k, H); f.box("a", u1 - 0.015, u2 + 0.015, e - 0.012, d, H, h); f.box("mirror", u1 + k, u2 - k, e + 0.01, e + 0.014, z + k, H - k); f.box("a", u1 + k, u2 - k, e + 0.014, d - 0.02, z + k, H - k);
  }),
  /* Square pouffe: a soft cube with piping along the edges. */
  squarePouffe: model((f, b, d, h) => {
    const r = min(0.03, b * 0.1, h * 0.12), i = r * 0.32, k = r * 0.75, ring = (y) => [[k, i], [b - k, i], [b - i, k], [b - i, d - k], [b - k, d - i], [k, d - i], [i, d - k], [i, k]].map(([u, w]) => [u, w, y]); f.plump("a", 0, b, 0, d, 0, h, r);
    for (const y of [i, h - i]) f.pipe("b", ring(y), 0.005, 6, true); for (const u of [i, b - i]) for (const w of [i, d - i]) f.pipe("b", [[u, w, i], [u, w, h - i]], 0.005, 6);
  }),
});

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  builtInWardrobe: {"group":"Furniture","m":[340,65,235],"f":["#f4eee0","#c4c1b9"],"modeKey":"floor","template":"builtInWardrobe","pal":{"metal":"#9aa0a8"},"linking":"binary_sensor"},
  boxSpringBed: {"group":"Furniture","m":[180,220,125],"f":["#6b6d72","#66686d"],"modeKey":"floor","template":"boxSpringBed","pal":{"linen":"#f3f3ef","pillow":"#b4b5b7","leg":"#2f3033"}},
  slattedCot: {"group":"Furniture","m":[125,66,90],"f":["#fdfbf6","#f3f3ef"],"modeKey":"floor","template":"slattedCot"},
  ladderBackChair: {"group":"Furniture","m":[42,42,85],"f":["#2f3033","#2f3033"],"modeKey":"floor","template":"ladderBackChair"},
  doorCabinet: {"group":"Furniture","m":[80,35,200],"f":["#fbf9f4","#c4c1b9"],"modeKey":"floor","template":"doorCabinet","pal":{"metal":"#9aa0a8"}},
  drawerWardrobe: {"group":"Furniture","m":[93,35,210],"f":["#fbf9f4","#c4c1b9"],"modeKey":"floor","template":"drawerWardrobe","pal":{"knob":"#151517"},"linking":"binary_sensor"},
  playKitchen: {"group":"Furniture","m":[56,34,100],"f":["#fdfbf6","#cfb595"],"modeKey":"floor","template":"playKitchen","pal":{"metal":"#9aa0a8","dark":"#141518","tile":"#cfc8bb","pane":"#a9b9c0","base":"#a8a196"}},
  kidsTableSet: {"group":"Furniture","m":[98,67,50],"f":["#fdfbf6","#fdfbf6"],"modeKey":"floor","template":"kidsTableSet"},
  roundGlassTable: {"group":"Furniture","m":[75,75,46],"f":["#5c666e","#f0f0ee"],"modeKey":"floor","template":"roundGlassTable"},
  gamingChair: {"group":"Furniture","m":[70,81,127],"f":["#2c2e36","#3a3b3f"],"modeKey":"floor","template":"gamingChair","pal":{"castor":"#2f3033","band":"#54565c"}},
  curvedBackChair: {"group":"Furniture","m":[48,52,77],"f":["#3f424a","#cfb595"],"modeKey":"floor","template":"curvedBackChair"},
  growingHighChair: {"group":"Furniture","m":[46,54,79],"f":["#ebe7e2","#ebe7e2"],"modeKey":"floor","template":"growingHighChair"},
  solidWoodTable: {"group":"Furniture","m":[230,100,72],"f":["#d2a871","#2f3033"],"modeKey":"floor","template":"solidWoodTable"},
  flushChest: {"group":"Furniture","m":[80,48,96],"f":["#fdfbf6","#a9a69f"],"modeKey":"floor","template":"flushChest"},
  looseCushionSofa: {"group":"Furniture","m":[224,105,82],"f":["#bdab8c","#cdbc9e"],"modeKey":"floor","template":"looseCushionSofa","pal":{"leg":"#2f3033"}},
  chaiseSofa: {"group":"Furniture","m":[340,220,82],"f":["#66686d","#75777d"],"modeKey":"floor","template":"chaiseSofa","pal":{"leg":"#2f3033"}},
  ropeWingChair: {"group":"Furniture","m":[82,83,109],"f":["#24252a","#97806a"],"modeKey":"floor","template":"ropeWingChair","pal":{"cushion":"#4a4c52"}},
  ropeFootstool: {"group":"Furniture","m":[66,54,45],"f":["#24252a","#97806a"],"modeKey":"floor","template":"ropeFootstool"},
  tripodSideTable: {"group":"Furniture","m":[52,52,46],"f":["#7c8187","#5f3b26"],"modeKey":"floor","template":"tripodSideTable"},
  herringboneCabinet: {"group":"Furniture","m":[96,40,126],"f":["#fdfbf6","#c4c1b9"],"modeKey":"floor","template":"herringboneCabinet","pal":{"knob":"#c9a85c"}},
  doorBench: {"group":"Furniture","m":[130,40,50],"f":["#fbf9f4","#c4c1b9"],"modeKey":"floor","template":"doorBench","pal":{"knob":"#151517"}},
  drawerNightTable: {"group":"Furniture","m":[46,38,60],"f":["#fdfbf6","#b9bbbf"],"modeKey":"floor","template":"drawerNightTable","pal":{"gap":"#a9a69f"}},
  shaggyRug: {"group":"Furniture","m":[200,250,2],"f":["#bdbab5","#b1aea9"],"modeKey":"floor","template":"shaggyRug"},
  slattedBench: {"group":"Furniture","m":[66,31,42],"f":["#b98d5e","#8a6a48"],"modeKey":"floor","template":"slattedBench"},
  lowPlatformBed: {"group":"Furniture","m":[121,202,55],"f":["#8c8f94","#e9e6df"],"modeKey":"floor","template":"lowPlatformBed","pal":{"line":"#f0f0ee"}},
  topCupboardWardrobe: {"group":"Furniture","m":[110,67,235],"f":["#fdfbf6","#9aa0a8"],"modeKey":"floor","template":"topCupboardWardrobe","pal":{"gap":"#c9c6be"},"linking":"binary_sensor"},
  cubbyWallShelf: {"group":"Furniture","m":[95,30,30],"f":["#fdfbf6","#8fa3b0"],"modeKey":"floor","mount":"wall","up":120,"template":"cubbyWallShelf"},
  pictureLedges: {"group":"Furniture","m":[60,9,76],"f":["#fdfbf6","#e9e6df"],"modeKey":"floor","mount":"wall","up":95,"template":"pictureLedges"},
  flapShoeCabinet: {"group":"Furniture","m":[80,24,126],"f":["#fdfbf6","#c9c6be"],"modeKey":"floor","template":"flapShoeCabinet"},
  openShoeRack: {"group":"Furniture","m":[80,30,45],"f":["#2f3033","#b98d5e"],"modeKey":"floor","template":"openShoeRack"},
  coatHookRail: {"group":"Furniture","m":[312,17,140],"f":["#fdfbf6","#2f3033"],"modeKey":"floor","mount":"wall","up":75,"template":"coatHookRail","pal":{"coat1":"#55575c","coat2":"#5a573f","coat3":"#8a2a30","coat4":"#57483c"}},
  slattedWallShelf: {"group":"Furniture","m":[119,25,4],"f":["#b98d5e","#2f3033"],"modeKey":"floor","mount":"wall","up":160,"template":"slattedWallShelf"},
  lidPouffe: {"group":"Furniture","m":[45,45,42],"f":["#a9a69f","#8a6a48"],"modeKey":"floor","template":"lidPouffe"},
  clothesRail: {"group":"Furniture","m":[99,46,149],"f":["#2f3033","#e9e6df"],"modeKey":"floor","template":"clothesRail","pal":{"dark":"#2c2e36","cloth1":"#50525b","cloth2":"#cec6b7","cloth3":"#f8f7f3"}},
  cornerStoreRoom: {"group":"Furniture","m":[103,94,226],"f":["#f1efe9","#fdfbf6"],"modeKey":"floor","template":"cornerStoreRoom","pal":{"metal":"#9aa0a8","shelf":"#f8f7f3"}},
  bracketWallShelves: {"group":"Furniture","m":[122,28,87],"f":["#b98d5e","#2f3033"],"modeKey":"floor","mount":"wall","up":120,"template":"bracketWallShelves"},
  vaseWallShelf: {"group":"Furniture","m":[145,24,58],"f":["#b98d5e","#5b6f7c"],"modeKey":"floor","mount":"wall","up":130,"template":"vaseWallShelf","pal":{"frame":"#b9bbbf","glass":"#7d8790"}},
  partsOrganiser: {"group":"Furniture","m":[35,15,56],"f":["#2f3033","#4a4c52"],"modeKey":"floor","mount":"wall","up":135,"template":"partsOrganiser","pal":{"face":"#2f3033"}},
  monitorDesk: {"group":"Furniture","m":[160,80,137],"f":["#d8d2c4","#2f3033"],"modeKey":"floor","template":"monitorDesk","pal":{"mat":"#54565c","screen":"#141518","camera":"#ebe7e2"}},
  wallCabinetRow: {"group":"Furniture","m":[206,23,92],"f":["#4a4c52","#fdfbf6"],"modeKey":"floor","mount":"wall","up":135,"template":"wallCabinetRow","pal":{"metal":"#9aa0a8","wood":"#b88c60"}},
  tallCabinet: {"group":"Furniture","m":[76,48,186],"f":["#a8a7a3","#fdfbf6"],"modeKey":"floor","template":"tallCabinet","pal":{"metal":"#9aa0a8"}},
  toolDrawers: {"group":"Furniture","m":[51,63,96],"f":["#4a4c52","#fdfbf6"],"modeKey":"floor","template":"toolDrawers","pal":{"metal":"#9aa0a8","top":"#2f3033"}},
  officechair: {"group":"Furniture","m":[60,60,110],"f":["#2f2f33","#555a60"],"modeKey":"floor","template":"officechair"},
  bunkbed: {"group":"Furniture","m":[210,100,165],"f":["#f2f0ea","#8fb3b0"],"modeKey":"floor","template":"bunkbed","pal":{"linen":"#f4f3ef","pillow":"#ffffff"}},
  familySofa: {"group":"Furniture","m":[210,92,83],"f":["#8b8f96","#a3a7ad"],"modeKey":"floor","template":"familySofa","pal":{"leg":"#2f3033"}},
  cornerSofaLeft: {"group":"Furniture","m":[270,215,83],"f":["#8b8f96","#a3a7ad"],"modeKey":"floor","template":"cornerSofaLeft","pal":{"leg":"#2f3033"}},
  cornerSofaRight: {"group":"Furniture","m":[270,215,83],"f":["#8b8f96","#a3a7ad"],"modeKey":"floor","template":"cornerSofaRight","pal":{"leg":"#2f3033"}},
  chaiseSofaLeft: {"group":"Furniture","m":[250,160,83],"f":["#8b8f96","#a3a7ad"],"modeKey":"floor","template":"chaiseSofaLeft","pal":{"leg":"#2f3033"}},
  chaiseSofaRight: {"group":"Furniture","m":[250,160,83],"f":["#8b8f96","#a3a7ad"],"modeKey":"floor","template":"chaiseSofaRight","pal":{"leg":"#2f3033"}},
  slatHeadBed: {"group":"Furniture","m":[160,208,100],"f":["#c9a77c","#8a97a5"],"modeKey":"floor","template":"slatHeadBed","pal":{"linen":"#f4f3ef","pillow":"#ffffff"}},
  drawerBed: {"group":"Furniture","m":[140,205,95],"f":["#f2f0ea","#8a97a5"],"modeKey":"floor","template":"drawerBed","pal":{"linen":"#f4f3ef","pillow":"#ffffff","gap":"#8d8a83"}},
  boxBed: {"group":"Furniture","m":[90,200,58],"f":["#8b8f96","#d8d4c8"],"modeKey":"floor","template":"boxBed","pal":{"linen":"#f4f3ef","pillow":"#ffffff","leg":"#2f3033"}},
  roundPedestalTable: {"group":"Furniture","m":[110,110,74],"f":["#f2f0ea","#2f3033"],"modeKey":"floor","template":"roundPedestalTable"},
  roundLegTable: {"group":"Furniture","m":[120,120,74],"f":["#c9a77c","#c9a77c"],"modeKey":"floor","template":"roundLegTable"},
  ovalDiningTable: {"group":"Furniture","m":[200,105,74],"f":["#b98d5e","#2f3033"],"modeKey":"floor","template":"ovalDiningTable"},
  ovalCoffeeTable: {"group":"Furniture","m":[120,65,42],"f":["#b98d5e","#6f5238"],"modeKey":"floor","template":"ovalCoffeeTable"},
  extendingTable: {"group":"Furniture","m":[190,90,74],"f":["#c9a77c","#f2f0ea"],"modeKey":"floor","template":"extendingTable"},
  roundExtendingTable: {"group":"Furniture","m":[160,110,74],"f":["#f2f0ea","#c9a77c"],"modeKey":"floor","template":"roundExtendingTable"},
  cubeShelf: {"group":"Furniture","m":[148,39,148],"f":["#f2f0ea","#a58f73"],"modeKey":"floor","template":"cubeShelf","pal":{"gap":"#5b5148"}},
  doorBookcase: {"group":"Furniture","m":[80,32,202],"f":["#f2f0ea","#d9d4c8"],"modeKey":"floor","template":"doorBookcase","pal":{"metal":"#9aa0a8"}},
  ladderShelf: {"group":"Furniture","m":[60,40,180],"f":["#b98d5e","#2f3033"],"modeKey":"floor","template":"ladderShelf"},
  loftBed: {"group":"Furniture","m":[208,98,185],"f":["#f2f0ea","#c9a77c"],"modeKey":"floor","template":"loftBed","pal":{"linen":"#f4f3ef","pillow":"#ffffff","cover":"#8fb3b0"}},
  juniorBed: {"group":"Furniture","m":[168,78,72],"f":["#f2f0ea","#8fb3b0"],"modeKey":"floor","template":"juniorBed","pal":{"linen":"#f4f3ef","pillow":"#ffffff"}},
  toyStorage: {"group":"Furniture","m":[99,44,94],"f":["#e3cfae","#f2f0ea"],"modeKey":"floor","template":"toyStorage","pal":{"binA":"#d98f6b","binB":"#7fa7b8","shade":"#6b6a66"}},
  sitStandDesk: {"group":"Furniture","m":[140,70,74],"f":["#c9a77c","#3a3c41"],"modeKey":"floor","template":"sitStandDesk","pal":{"panel":"#1d1e21"}},
  cornerDeskLeft: {"group":"Furniture","m":[160,140,74],"f":["#f2f0ea","#3a3c41"],"modeKey":"floor","template":"cornerDeskLeft"},
  cornerDeskRight: {"group":"Furniture","m":[160,140,74],"f":["#f2f0ea","#3a3c41"],"modeKey":"floor","template":"cornerDeskRight"},
  drawerDesk: {"group":"Furniture","m":[140,65,75],"f":["#c9a77c","#f2f0ea"],"modeKey":"floor","template":"drawerDesk","pal":{"metal":"#9aa0a8"}},
  drawerPedestal: {"group":"Furniture","m":[42,58,56],"f":["#f2f0ea","#e2ded5"],"modeKey":"floor","template":"drawerPedestal","pal":{"metal":"#9aa0a8"}},
  pipeCoatRail: {"group":"Furniture","m":[110,50,100],"f":["#2f3033","#23252d"],"modeKey":"floor","template":"pipeCoatRail","pal":{"coat1":"#50525b","coat2":"#3a2f33","coat3":"#8b8d92","fur":"#c5a880"}},
  dressingTable: {"group":"Furniture","m":[100,50,159],"f":["#f7f5f0","#e6e9ea"],"modeKey":"floor","pal":{"mirror":"#b9cdd8","metal":"#9aa0a8","gap":"#a9a69f"},"template":"dressingTable"},
  squarePouffe: {"group":"Furniture","m":[45,45,45],"f":["#c9bfae","#8f8472"],"modeKey":"floor","template":"squarePouffe"},
};
