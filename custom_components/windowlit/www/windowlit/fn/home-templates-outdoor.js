/* Catalogue drawings: outdoors. */
import { N, curve, frame, model, ref, disc, wheel } from "./home-templates-base.js";

const { PI, sin, cos, abs, floor, min, max, round, sqrt } = Math;

/* A stack of split firewood, its ends towards the front: halves, wedges and a few round branches in three tones, with dark gaps between them
   and an uneven top that is lower to the right. The same stack every time. The logs are about 10 cm wide, and wider in a big stack so that it stays light to draw. */
const splitLogs = (f, u1, u2, w1, w2, y1, y2) => {
  let seed = 7; const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };
  const W = u2 - u1, H = y2 - y1, s = max(0.1, sqrt(W * H / 255)), rows = max(2, round(H / (s * 0.8))), rh = H / rows, ends = { cut: [], cut2: [], cut3: [] }, bark = [];
  const reach = (r) => r >= rows ? 0 : W * (rows < 5 ? 1 : r === rows - 1 ? 0.58 : r === rows - 2 ? 0.8 : 1);
  for (let r = 0; r < rows; r++) {
    const wide = reach(r), next = reach(r + 1), n = max(1, round(wide / s) + (r % 2)), k = N(n, () => rnd(0.72, 1.28)), sum = k.reduce((a, v) => a + v, 0); let u = u1;
    f.box("log", u1, u1 + (next && next < wide ? next : wide - (wide < W ? s * 0.3 : 0)), w1 + 0.05, w2 - 0.01, y1 + r * rh, y1 + (r + (next ? 1 : 0.45)) * rh);
    if (next && next < wide) f.box("log", u1 + next, u1 + wide - s * 0.3, w1 + 0.05, w2 - 0.01, y1 + r * rh, y1 + (r + 0.45) * rh);
    k.forEach((v, i) => {
      const own = wide * v / sum, cu = u + own / 2, y = y1 + (r + 0.5) * rh, ru = own * 0.57, ry = rh * 0.62, kind = rnd(), rad = PI / 180; let p;
      if (kind < 0.42) { const a = (rnd() < 0.5 ? 0 : 180) + rnd(-16, 16), side = cos(a * rad) < 0 ? 0.8 : -0.8; p = N(5, (j) => [cos((a + 45 * j) * rad), 1.7 * sin((a + 45 * j) * rad) + side]); }
      else if (kind < 0.88) { const a = (rnd() < 0.5 ? 90 : 270) + rnd(-38, 38); p = [180, -58, -18, 22, 60].map((g) => [cos((a + g) * rad), sin((a + g) * rad)]); }
      else p = N(6, (j) => [0.8 * cos((60 * j + 12) * rad), 0.9 * sin((60 * j + 12) * rad)]);
      const q = p.map(([a, c]) => [min(u2, max(u1, cu + ru * max(-1, min(1, a)))), max(y1, y + ry * max(-1, min(1, c)))]), w = w1 + rnd(0, 0.035), t = rnd();
      ends[t < 0.42 ? "cut" : t < 0.78 ? "cut2" : "cut3"].push(q.map(([a, c]) => [a, w, c]));
      if (u + own > u1 + next + 0.01 || (wide < W && i === n - 1)) {   // bark on what is seen of a log that lies open: its upper side and the side towards the lower part
        const e = w2 - rnd(0.01, 0.05); q.forEach(([a, c], j) => { const [g, m] = q[(j + 1) % q.length]; if (g - a < 0.004) bark.push([[a, w, c], [a, e, c], [g, e, m], [g, w, m]]); });
      }
      u += own;
    });
  }
  for (const [c, l] of Object.entries(ends)) f.sheet(c, l, [0]); f.sheet("log", bark, [0]);
};
/* A flat board between two points in the front plane, t wide. */
const plank = (f, c, [u1, y1], [u2, y2], t, w1, w2) => { const l = Math.hypot(u2 - u1, y2 - y1), x = -(y2 - y1) / l * t / 2, y = (u2 - u1) / l * t / 2; f.loft(c, [w1, w2].map((w) => [[u1 + x, w, y1 + y], [u1 - x, w, y1 - y], [u2 - x, w, y2 - y], [u2 + x, w, y2 + y]])); };
const cross = (f, c, u1, u2, y1, y2, t, w1, w2) => { plank(f, c, [u1 + t / 2, y1], [u2 - t / 2, y2], t, w1, w2); plank(f, c, [u2 - t / 2, y1], [u1 + t / 2, y2], t, w1, w2); };
/* A flat body that leans: its length, angle and thickness from the depth and the height it fills. Low side at the front. */
const slope = (d, h, thick) => {
  const t = min(thick, d, h); if (h <= t * 1.001) return { t, a: 0, l: d }; if (d <= t * 1.001) return { t, a: PI / 2, l: h };
  let lo = 0, hi = PI / 2 - 1e-6; const high = (a) => (d - t * sin(a)) * sin(a) / cos(a) + t * cos(a);
  for (let k = 0; k < 50; k++) { const a = (lo + hi) / 2; if (high(a) < h) lo = a; else hi = a; }
  return { t, a: lo, l: (d - t * sin(lo)) / cos(lo) };
};
/* s runs up along the slope and n out from it. */
const leaning = (f, { t, a }, y0 = 0) => {
  const S = (u, s, n) => [u, t * sin(a) + s * cos(a) - n * sin(a), y0 + s * sin(a) + n * cos(a)];
  return { S, slab: (c, u1, u2, s1, s2, n1, n2) => f.loft(c, [u1, u2].map((u) => [S(u, s1, n1), S(u, s2, n1), S(u, s2, n2), S(u, s1, n2)])), face: (u1, u2, s1, s2, n) => [S(u1, s1, n), S(u2, s1, n), S(u2, s2, n), S(u1, s2, n)] };
};
/* Solar panels of about 113 x 176 cm with 2 cm between them. The width decides how many side by side, the length of the slope how many
   above each other, and depth with height the angle: a height of 10 cm lies flat. They lie down when that fits the size better. */
const solarPanels = (ground) => model((f, b, d, h) => {
  const c = ground ? max(0, min(0.7, h - 0.1)) : 0, tilt = slope(d, h - c, 0.1), { t, l } = tilt, { S, slab, face } = leaning(f, tilt, c), gap = 0.02, one = [1.134, 1.762];
  const many = (size, side) => max(1, round((size + gap) / (side + gap))), part = (size, side) => (size + gap) / many(size, side) - gap, off = (size, side) => abs(Math.log(part(size, side) / side));
  const lying = off(b, one[1]) + off(l, one[0]) + 0.03 < off(b, one[0]) + off(l, one[1]), [pb, pl] = lying ? [one[1], one[0]] : one, nb = many(b, pb), nl = many(l, pl), w = part(b, pb), v = part(l, pl), n = nb * nl, e = 0.014;
  const U = (k) => k * (w + gap), V = (k) => k * (v + gap), top = t + 0.002, glass = [], cells = [], few = n <= 40; if (!few) slab("a", 0, b, 0, l, t * 0.7, t);
  const cut = n <= 8 ? [6, 18] : n <= 24 ? [6, 2] : [1, 2], [cu, cs] = lying ? [cut[1], cut[0]] : cut;
  N(nb, (i) => N(nl, (j) => {
    const u1 = U(i) + e, u2 = U(i) + w - e, s1 = V(j) + e, s2 = V(j) + v - e; if (few) slab("a", U(i), U(i) + w, V(j), V(j) + v, t * 0.7, t); glass.push(face(u1, u2, s1, s2, top));
    N(cu - 1, (k) => { const u = u1 + (u2 - u1) * (k + 1) / cu, r = lying && 2 * (k + 1) === cu ? 0.007 : 0.002; cells.push(face(u - r, u + r, s1, s2, top + 0.002)); }); N(cs - 1, (k) => { const s = s1 + (s2 - s1) * (k + 1) / cs, r = !lying && 2 * (k + 1) === cs ? 0.007 : 0.002; cells.push(face(u1, u2, s - r, s + r, top + 0.002)); });
  }));
  f.sheet("b", glass, [0]); f.sheet("line", cells, [0]);
  for (const j of N(nl, (j) => j)) for (const q of [0.22, 0.78]) slab("rail", 0.01, b - 0.01, V(j) + v * q - 0.02, V(j) + v * q + 0.02, t * 0.35, t * 0.7);
  const m = max(2, round(b / (ground ? 2.3 : 1.3)) + 1), r = ground ? 0.03 : 0.02;
  for (const u of N(m, (k) => 0.12 + (b - 0.24) * k / (m - 1))) { slab("rail", u - r, u + r, 0, l, 0, t * 0.35); if (ground) for (const q of [0.2, 0.8]) { const [, z, y] = S(u, l * q, 0); f.box("rail", u - r, u + r, z - 0.03, z + 0.03, 0, y + 0.01); } }
});
/* Flat ring that faces the front. */
const hoop = (f, c, u, w, y, r1, r2, n = 20) => f.sheet(c, N(n, (k) => [k, k + 1].flatMap((q, j) => (j ? [r2, r1] : [r1, r2]).map((r) => [u + r * cos(2 * PI * q / n), w, y + r * sin(2 * PI * q / n)]))), [0]);
/* A rounded square that faces the front, as an outline. */
const softSquare = (u, w, y, ru, ry, n = 20, p = 0.55) => N(n, (k) => { const a = 2 * PI * (k + 0.5) / n, g = (v) => Math.sign(v) * abs(v) ** p; return [u + ru * g(cos(a)), w, y + ry * g(sin(a))]; });

/* Garden seat of woven plastic: closed sides down to the ground, a leaning back that is higher than the arms, and the weave as lines. */
const wickerSeat = model((f, b, d, h) => {
  const arm = min(0.12, b * 0.18), y0 = 0.045, s = h * 0.47, top = h * 0.72, lean = d * 0.2, t = 0.06, foot = 0.05, back = d * 0.94 - t - lean, pitch = 0.055;
  const lines = (from, to, u1, u2, w) => f.bands("b", N(max(1, floor((to - from) / pitch)), (k) => from + (k + 0.5) * pitch).map((y) => [[u1, w, y], [u2, w, y]]), [0, 0, 0.014]);
  for (const u of [0.01, b - foot - 0.01]) for (const w of [0.02, d - foot - 0.02]) f.box("a", u, u + foot, w, w + foot, 0, y0);
  for (const u of [0, b - arm]) { f.box("a", u, u + arm, 0, d * 0.94, y0, top - 0.02); f.soft("a", u - 0.004, u + arm + 0.004, 0, d * 0.94, top - 0.05, top, 0.018); lines(y0, top - 0.05, u + 0.006, u + arm - 0.006, -0.002); }
  for (const [u, side] of [[-0.002, 0], [b + 0.002, 1]]) f.sheet("b", N(max(1, floor((top - 0.05 - y0) / pitch)), (k) => y0 + (k + 0.5) * pitch).map((y) => [[u, 0.01, y - 0.007], [u, d * 0.93, y - 0.007], [u, d * 0.93, y + 0.007], [u, 0.01, y + 0.007]]), [side]);
  f.box("a", arm, b - arm, 0.03, d * 0.94, y0 + 0.03, s - 0.02); f.soft("a", arm, b - arm, 0.012, back + t, s - 0.05, s, 0.018); lines(y0 + 0.03, s - 0.05, arm, b - arm, 0.028);
  /* The back: its lower edge is behind the seat, its upper edge is the rear edge of the model. */
  const at = (y) => back + lean * ((y - s + 0.06) / (h - s + 0.06)) ** 1.15, Y = [s - 0.06, s + (h - s) * 0.35, s + (h - s) * 0.7, h - 0.02, h], thin = [0, 0, 0, 0, 0.018];
  f.loft("a", Y.map((y, k) => [[0.03, at(y) + thin[k], y], [b - 0.03, at(y) + thin[k], y], [b - 0.03, at(y) + t + d * 0.06 - thin[k], y], [0.03, at(y) + t + d * 0.06 - thin[k], y]]));
  f.bands("b", N(max(1, floor((h - s - 0.04) / pitch)), (k) => s + 0.02 + k * pitch).map((y) => [[arm * 0.5, at(y) - 0.004, y], [b - arm * 0.5, at(y) - 0.004, y]]), [0, 0, 0.014]);
});

export const drawings = () => ({
  /* Quilted hammock with pointed ends on a straight steel stand; the long side is b. */
  quiltedHammock: model((f, b, d, h) => {
    const e = b / 2, c = 0.855 * d / 2, foot = e - 0.31 * e, top = h - 0.03, tip = e - 0.2, V = (x, y, z) => [e + y, d / 2 + x, z], T = (k, pts, r, n) => f.tube(k, pts.map((q) => V(...q)), r, n), half = c * 0.9;
    T("b", [[0, -foot, 0.045], [0, foot, 0.045]], 0.03, 8);
    for (const s of [-1, 1]) {
      T("b", [[0, s * foot, 0.045], [0, s * (foot + 0.09), 0.17], [0, s * (e - 0.03), top]], 0.03, 8); T("b", [[-half, s * foot, 0.045], [half, s * foot, 0.045]], 0.03, 8);
      for (const k of [-1, 1]) T("b", [[k * (half - 0.04), s * foot, 0.045], [k * c, s * foot, 0.045]], 0.043, 10);
      T("metal", [[0, s * (e - 0.03), top], [0, s * (tip + 0.05), top - 0.11]], 0.008, 5); T("trim", [[0, s * (tip + 0.06), top - 0.1], [0, s * (tip - 0.03), top - 0.16]], 0.026, 6);
    }
    const R = min(10, max(4, round(b / 0.32))), S = 3, M = 8, L = R * S, side = c * 1.06, wide = (t) => { t = abs(t); return t > 0.6 ? 0.04 + (side - 0.04) * (1 - t) / 0.4 : side + 0.05 * cos(PI / 2 * t / 0.6); };
    const pt = (i, k, puff = 1, down = 0) => { const t = -1 + 2 * i / L, v = -1 + 2 * k / M, a = sin(PI * (i % S) / S) * sqrt(max(0, 1 - v * v)) * (k === M / 2 ? 0.55 : 1) * min(1, 3 * (1 - abs(t))); return V(v * wide(t), t * tip, top - 0.15 - h * 0.49 * (1 - t * t) + 0.2 * v * v * (1 - t * t) + 0.045 * puff * a - down); };
    f.sheet("a", N(L * M, (q) => { const i = (q / M) | 0, k = q % M; return [pt(i, k), pt(i, k + 1), pt(i + 1, k + 1), pt(i + 1, k)]; }), [0]);
    for (let i = S; i < L; i += S) f.sheet("trim", N(M, (k) => { const p = pt(i, k, 0, -0.004), q = pt(i, k + 1, 0, -0.004); return [[p[0] - 0.006, p[1], p[2]], [p[0] + 0.006, p[1], p[2]], [q[0] + 0.006, q[1], q[2]], [q[0] - 0.006, q[1], q[2]]]; }), [0]);
    for (const k of [0, M]) f.tube("trim", N((L / 2 | 0) + 1, (i) => pt(min(L, i * 2), k)), 0.02, 6);
    f.sheet("red", [[V(0.03, -tip + 0.1, top - 0.13), V(0.11, -tip + 0.16, top - 0.1), V(0.11, -tip + 0.12, top - 0.07), V(0.03, -tip + 0.06, top - 0.1)]]);
  }),
  /* Fitted cover for a round spa: a slightly domed lid and a skirt that falls in folds. */
  roundSpaCover: model((f, b, d, h) => {
    const n = 48, ring = (k, fold, y) => N(n, (i) => { const a = 2 * PI * i / n, q = k - fold * (0.5 + 0.5 * sin(9 * a + 1.3 * sin(4 * a))); return [b / 2 + b / 2 * q * cos(a), d / 2 - d / 2 * q * sin(a), y]; });
    f.loft("a", [ring(1, 0.035, 0), ring(1, 0.02, h * 0.45), ring(1, 0.006, h * 0.8), ring(1, 0, h * 0.84), ring(0.985, 0, h * 0.89), ring(0.9, 0, h * 0.94), ring(0.55, 0, h * 0.985), ring(0.15, 0, h)]);
    const [p, q] = [h * 0.82, h * 0.84].map((y) => ring(1.004, 0, y)); f.sheet("b", N(n, (i) => [p[i], p[(i + 1) % n], q[(i + 1) % n], q[i]]), [0]);
  }),
  /* Picnic table for children: a plank top and two fixed benches on splayed legs. */
  kidsPicnicTable: model((f, b, d, h) => {
    const c = d / 2, T = d * 0.29, t = 0.022, y = h - t, s = d * 0.19, bh = h * 0.58, planks = (w1, w2, n, v) => N(n, (k) => f.box("a", 0, b, w1 + (w2 - w1) * k / n + 0.003, w1 + (w2 - w1) * (k + 1) / n - 0.003, v - t, v));
    planks(c - T, c + T, 4, h); planks(0, s, 2, bh); planks(d - s, d, 2, bh);
    for (const u of [b * 0.13, b * 0.87]) {
      const g = 0.011; f.box("b", u - g, u + g, c - T * 0.85, c + T * 0.85, y - 0.05, y); f.box("b", u - g, u + g, d * 0.02, d * 0.98, bh - t - 0.055, bh - t);
      for (const z of [-1, 1]) { const x = u + (u < b / 2 ? 1 : -1) * 2 * g; f.loft("b", [x - g, x + g].map((v) => [[c + z * T * 0.5, y], [c + z * (T * 0.5 + 0.055), y], [c + z * (d * 0.42 + 0.028), 0], [c + z * (d * 0.42 - 0.028), 0]].map(([w, e]) => [v, w, e]))); }
    }
  }),
  /* Garden table of thick planks on square posts with steel brackets. */
  plankGardenTable: model((f, b, d, h) => {
    const t = min(0.045, h * 0.08), y = h - t, n = max(3, round(d / 0.16)), p = 0.095, i = 0.05;
    for (const k of N(n, (k) => k)) f.box("a", 0, b, d * k / n + 0.003, d * (k + 1) / n - 0.003, y, h); for (const u of [i, b / 2 - p / 2, b - i - p]) f.box("a", u, u + p, 0.02, d - 0.02, y - t, y);
    for (const u of [i, b - i - p]) for (const w of [i, d - i - p]) { f.box("a", u, u + p, w, w + p, 0, y - t); f.box("b", u - 0.003, u + p + 0.003, w - 0.003, w + p + 0.003, y - t - 0.1, y - t); }
  }),
  /* Steel prep table for an outdoor kitchen with a gas bottle on the lower shelf. */
  gasPrepTable: model((f, b, d, h) => {
    const p = 0.035, s = min(0.1, h * 0.14), r = min(0.15, d * 0.36, b * 0.24), u = b - p - r - 0.03, w = d / 2, l = min(0.55, (h - s) * 0.78), at = (k, y) => [u, w, r * k, r * k, s + l * y];
    for (const x of [0, b - p]) { for (const z of [0, d - p]) f.box("a", x, x + p, z, z + p, 0, h - 0.03); f.box("a", x + 0.004, x + p - 0.004, p, d - p, h * 0.52, h * 0.52 + 0.03); }
    f.box("b", 0, b, 0, d, h - 0.03, h); f.box("a", p, b - p, 0.004, 0.02, h - 0.07, h - 0.03); f.box("a", p, b - p, d - 0.02, d - 0.004, h - 0.07, h - 0.03); f.box("a", 0.004, b - 0.004, 0.004, d - 0.004, s - 0.04, s);
    f.rings("bottle", [at(0.95, 0), at(0.95, 0.1), at(1, 0.13), at(1, 0.68), at(0.9, 0.77), at(0.45, 0.82), at(0.2, 0.83)], 18); f.rings("valve", [at(0.12, 0.82), at(0.12, 0.93), at(0.3, 0.95), at(0.3, 1)], 8); for (const z of [-1, 1]) f.box("bottle", u + z * r * 0.6 - 0.02, u + z * r * 0.6 + 0.02, w - 0.004, w + 0.004, s + l * 0.76, s + l * 0.92);
  }),
  /* Shed or stable door: a frame, a plain leaf and two crossed boards. */
  crossBracedDoor: model((f, b, d, h) => { const t = min(0.09, b * 0.1), e = d * 0.35; f.box("a", 0, t, e, d, 0, h - t); f.box("a", b - t, b, e, d, 0, h - t); f.box("a", 0, b, e, d, h - t, h); f.box("a", t, b - t, e, d, 0.005, h - t); cross(f, "b", t, b - t, 0.06, h - t - 0.02, 0.09, 0, e); }),
  /* Wall clad with lying boards: a thin surface with a joint every 21 cm. */
  lyingBoardCladding: model((f, b, d, h) => { const n = max(1, round(h / 0.21)), t = min(0.004, d * 0.4), e = 0.015; f.box("a", 0, b, t, d, 0, h); f.sheet("b", N(n + 1, (k) => k * (h - e) / n).map((y) => [[0, 0, y], [b, 0, y], [b, 0, y + e], [0, 0, y + e]]), [0]); }),
  /* Entrance porch: a floor with steps, two posts, railings with balusters and a flat roof. The steps are in the left part of the front. */
  entrancePorch: model((f, b, d, h) => {
    const { B } = ref(f, b, d, h, 270.4, 214, 279); B("b", 17.3, 234.3, 60, 214, 32, 44); B("b", 32.7, 149.3, 30, 60, 0, 30); B("step", 24.7, 157.3, 0, 30, 0, 16); for (const u of [17.3, 221]) B("a", u, u + 12, 60, 72, 0, 259); B("a", 0, 270.4, 30, 214, 259, 279);
    for (const u of [17.3, 228.3]) { B("a", u, u + 6, 60, 209, 129, 137); const n = max(4, round(d * 0.7 / 0.12)); for (const k of N(n, (k) => 64 + 139 * k / (n - 1) - 0)) B("a", u + 1, u + 5, k, k + 7, 44, 129); }
    B("a", 23.3, 32.7, 60, 66, 129, 137); B("a", 23.3, 30.3, 61, 65, 44, 129); B("a", 149.3, 228.3, 60, 66, 129, 137); const m = max(2, round(b * 0.29 / 0.12)); for (const k of N(m, (k) => 155.3 + 72 * k / m)) B("a", k, k + 7, 61, 65, 44, 129);
  }),
  /* Flat patio roof of translucent sheets on rafters, a beam and posts along the front. */
  sheetPatioRoof: model((f, b, d, h) => {
    const t = min(0.12, b * 0.04), y = h * 0.967, n = max(2, round(b / 1.45) + 1), m = max(2, round(b / 0.6)); for (const k of N(n, (k) => k)) f.box("a", k * (b - t) / (n - 1), k * (b - t) / (n - 1) + t, d * 0.094, d * 0.094 + t, 0, y); f.box("a", 0, b, d * 0.094, d * 0.094 + 0.1, y - 0.16, y); f.box("b", 0, b, 0, d, y, y + 0.06);
    for (const k of N(m, (k) => (k + 0.5) * b / m)) f.box("a", k - 0.025, k + 0.025, 0, d, y - 0.12, y); const q = max(1, round(b / 1.05) - 1); for (const k of N(q, (k) => (k + 1) * b / (q + 1))) f.box("metal", k - 0.025, k + 0.025, 0, d, y + 0.06, h);
  }),
  /* Shed with a roof that slopes one way, corner boards and a door with crossed boards in the left end. The low side is the front. */
  pitchedShed: model((f, b, d, h) => {
    const e = b * 0.0445, w = d * 0.1, y = h * 0.845, r = h * 0.1, t = h * 0.056, Y = (v) => y + r * (v / d), u2 = b - e; f.loft("a", [e, u2].map((u) => [[u, w, 0], [u, d - 0.01, 0], [u, d - 0.01, Y(d - 0.01)], [u, w, Y(w)]])); f.loft("roof", [0, b].map((u) => [[u, 0, Y(0)], [u, d, Y(d)], [u, d, Y(d) + t], [u, 0, Y(0) + t]]));
    const D1 = d * 0.56, D2 = min(D1 + 1.14, d * 0.95), T = 0.07, H = min(2.04, y * 0.96), board = (c, w1, y1, w2, y2, o, q) => { const l = Math.hypot(w2 - w1, y2 - y1), p = -(y2 - y1) / l * T * 0.7, s = (w2 - w1) / l * T * 0.7; f.loft(c, [e - o, e - q].map((u) => [[u, w1 + p, y1 + s], [u, w1 - p, y1 - s], [u, w2 - p, y2 - s], [u, w2 + p, y2 + s]])); };
    f.box("b", e - 0.042, e, D1, D2, 0, H); f.box("a", e - 0.062, e - 0.042, D1 + T, D2 - T, 0, H - T); board("b", D1 + T + 0.05, 0.06, D2 - T - 0.05, H - T - 0.04, 0.08, 0.062); board("b", D2 - T - 0.05, 0.06, D1 + T + 0.05, H - T - 0.04, 0.08, 0.062);
  }),
  /* Playhouse with a pitched roof over a small veranda, a scalloped gable board, railings, a door and a side window. */
  porchPlayhouse: model((f, b, d, h) => {
    const { B, P } = ref(f, b, d, h, 304.2, 389.6, 232), G = (c, w, u1, u2, y1, y2) => f.sheet(c, [[P(u1, w, y1), P(u2, w, y1), P((u1 + u2) / 2, w, y2)]]); B("a", 22, 282.2, 112, 369.6, 0, 152); G("a", 112, 22, 282.2, 152, 232); G("a", 369.6, 22, 282.2, 152, 232);
    f.loft("b", [0, 389.6].map((w) => [P(2, w, 147), P(152.1, w, 231), P(152.1, w, 232), P(2, w, 148)])); f.loft("b", [0, 389.6].map((w) => [P(302.2, w, 147), P(152.1, w, 231), P(152.1, w, 232), P(302.2, w, 148)])); for (const u of [0, 302.2]) B("trim", u, u + 2, 0, 389.6, 134, 147);
    B("deck", 22, 282.2, 10, 112, 0, 7); B("door", 122.1, 182.1, 108, 112, 0, 132); for (const u of [22, 275.2]) { B("trim", u, u + 7, 5, 12, 7, 132); B("trim", u + 1.5, u + 5.5, 12, 112, 57, 64); } B("trim", 22, 282.2, 2, 8, 132, 142); B("trim", 149.1, 155.1, 2, 8, 142, 222);
    f.sheet("trim", [2, 302.2].map((u) => [P(u, 4.9, 132), P(152.1, 4.9, 217), P(152.1, 4.9, 232), P(u, 4.9, 147)])); for (const k of N(14, (k) => 22 + 18.586 * k)) G("trim", 5, k + 18.586, k, 132, 123);
    B("glass", 282.2, 283.7, 190.8, 290.8, 62, 117); for (const [p, q, r, s] of [[185.8, 295.8, 56, 62], [185.8, 295.8, 117, 122], [185.8, 190.8, 62, 117], [290.8, 295.8, 62, 117], [238.4, 243.4, 62, 117]]) B("trim", 282.2, 286.2, p, q, r, s);
  }),
  /* Large wheeled bin with four compartments, a flat lid and labels on the front. */
  sortingBin: model((f, b, d, h) => {
    const { B, P } = ref(f, b, d, h, 82, 106, 110); B("a", 6, 76, 5, 96, 3, 52); B("a", 1, 81, 2, 99, 52, 56); B("a", 2, 80, 3, 98, 56, 102); B("b", 0, 82, 0, 100, 102, 105); B("b", 8, 74, 94, 106, 100, 110); for (const u of [11, 63]) B("b", u, u + 8, 6, 16, 0, 3); for (const u of [0, 78]) wheel(f, "wheel", u * b / 82, (u + 4) * b / 82, d * 0.849, h * 0.127, d * 0.132, h * 0.124, 14);
    const flat = (c, u1, u2, y1, y2, w) => f.sheet(c, [[P(u1, w, y1), P(u2, w, y1), P(u2, w, y2), P(u1, w, y2)]], [0]); flat("label1", 12, 28, 74, 90, 1.8); flat("label2", 54, 70, 74, 90, 1.8); flat("paper", 12, 28, 70, 74, 1.8); flat("paper", 54, 70, 70, 74, 1.8); flat("paper", 64, 71, 59, 66, 1.8);
  }),
  /* Trellis of thin bars between posts, with a few climbing plants. */
  climbingTrellis: model((f, b, d, h) => {
    const p = min(0.092, d * 0.6), m = d / 2, n = max(1, round(b / 2.45)), q = 0.008, c = max(2, round(b / 0.445)), r = max(2, round(h / 0.288)), y1 = h * 0.03, y2 = h * 0.967; for (const k of N(n + 1, (k) => k * (b - p) / n)) f.box("a", k, k + p, m - p / 2, m + p / 2, 0, h);
    for (const k of N(c + 1, (k) => 0.045 + k * (b - 0.09) / c)) f.box("b", k - q, k + q, m - q, m + q, y1, y2); for (const k of N(r, (k) => (k + 1) * (y2 - y1) / r + y1)) f.box("b", 0.045, b - 0.045, m - q, m + q, k - q, k);
    for (const [u, y, s] of [[0.05, 0.38, 0.07], [0.06, 0.57, 0.06], [0.42, 0.13, 0.08], [0.66, 0.65, 0.14], [0.72, 0.78, 0.2], [0.79, 0.51, 0.12], [0.85, 0.72, 0.18], [0.89, 0.3, 0.1], [0.95, 0.59, 0.13], [0.755, 0.2, 0.08]]) f.box("leaf", max(0, u * b - s), min(b, u * b + s), 0, d, y * h - s * 0.4 * 2, y * h + s * 0.8);
  }),
  /* Long low planter with tufts of ornamental grass. */
  grassPlanter: model((f, b, d, h) => {
    const y = h * 0.18, t = min(0.05, d * 0.2), n = max(2, round(b / 0.3)); f.box("a", 0, b, 0, t, 0, y); f.box("a", 0, b, d - t, d, 0, y); for (const u of [0, b - t]) f.box("a", u, u + t, t, d - t, 0, y); f.box("soil", t, b - t, t, d - t, 0, y - 0.02); const leaf = [], plume = [], stem = [];
    for (const k of N(n, (k) => k)) { const u = 0.17 + (b - 0.34) * k / (n - 1), w = d / 2 + (k % 3 - 1) * d * 0.05; for (const j of N(12, (j) => j)) { const a = 2 * PI * (j + k * 0.37) / 12, r = min(d * 0.42, 0.13) * (0.7 + 0.3 * sin(j * 5 + k)), z = y - 0.02 + (h - y) * (0.5 + 0.12 * cos(j * 3 + k)), c = cos(a), s = sin(a); leaf.push([[u - s * 0.008, w + c * 0.008, y - 0.02], [u + s * 0.008, w - c * 0.008, y - 0.02], [u + c * r, w + s * r, z]]); }
      for (const j of N(6, (j) => j)) { const a = 2 * PI * j / 6 + k, x = u + 0.05 * cos(a), v = w + min(0.045, d * 0.12) * sin(a), z = h - (h - y) * 0.09 * ((j * 2 + k) % 4) / 2; stem.push([[u - 0.002, w, y - 0.02], [u + 0.002, w, y - 0.02], [x, v, z - 0.1]]); plume.push([[x - 0.012, v, z - 0.1], [x, v, z - 0.2], [x + 0.012, v, z - 0.1], [x, v, z]]); } }
    f.sheet("b", leaf, [0]); f.sheet("b", stem, [0]); f.sheet("plume", plume, [0]);
  }),
  /* Open wood store with slats at the back, a sloping roof and stacked split logs. The open side is the front. */
  slopedWoodStore: model((f, b, d, h) => {
    const { B, P } = ref(f, b, d, h, 279, 109.6, 170); B("a", 12, 267, 12, 97.6, 0, 17); for (const u of [12, 262]) f.loft("a", [u, u + 5].map((v) => [P(v, 12, 17), P(v, 97.6, 17), P(v, 97.6, 153), P(v, 12, 152)])); const n = max(2, round(h * 0.7 / 0.3)); for (const k of N(n, (k) => 32 + 90 * k / (n - 1))) B("a", 17, 262, 93.6, 97.6, k, k + 10);
    f.loft("b", [0, 279].map((u) => [P(u, 0, 169), P(u, 109.6, 151), P(u, 109.6, 152), P(u, 0, 170)])); B("a", 17, 262, 12, 16, 138, 151);
    const [u1, w1, y1] = P(17.5, 20, 17), [u2, w2, y2] = P(261.5, 92, 131); splitLogs(f, u1, u2, w1, w2, y1, y2);
  }),
  /* Privacy screen of lying slats between two posts. */
  lyingSlatScreen: model((f, b, d, h) => { const t = min(0.07, b * 0.2), n = max(2, round((h - 0.08) / 0.065)), s = (h - 0.08) / n, e = d * 0.14; for (const u of [0, b - t]) f.box("a", u, u + t, 0, d, 0, h); for (const k of N(n, (k) => 0.04 + k * s)) f.box("b", t, b - t, e, d - e, k, k + s * 0.69); }),
  /* Folded parasol: cloth round the pole; a wide size also gets a round base. */
  foldedParasol: model((f, b, d, h) => {
    const u = b / 2, w = d / 2, base = b > 0.5, r = base ? 0.18 : u, q = base ? 0.17 : w, ring = (c, l, n) => f.rings(c, l.map(([k, y]) => [u, w, r * k, q * k, y]), n); if (base) f.rings("a", [[u, w, u, w, 0], [u, w, u, w, min(0.1, h * 0.05)]], 16); f.rings("a", [[u, w, 0.03, 0.03, 0], [u, w, 0.03, 0.03, h]], 8);
    ring("b", [[1, h * (base ? 0.042 : 0.397)], [1, h * (base ? 0.4 : 0.6)], [0.9, h * 0.93], [0.3, h * (base ? 1 : 0.935)]], 10);
  }),
  /* Concrete planting box filled with soil. */
  concretePlanter: model((f, b, d, h) => { const t = min(0.1, b * 0.15, d * 0.15); f.box("a", 0, b, 0, t, 0, h); f.box("a", 0, b, d - t, d, 0, h); f.box("a", 0, t, t, d - t, 0, h); f.box("a", b - t, b, t, d - t, 0, h); f.box("b", t, b - t, t, d - t, h * 0.7, h - 0.002); }),
  /* Outdoor sofa or armchair: a dark frame, ropes across the back and the sides, wooden armrests and thick cushions. */
  ropeLoungeSeat: model((f, b, d, h) => {
    const t = 0.04, e = 0.03, y = h * 0.42, D = d - 0.02; for (const u of [e - t / 2, b - e - t / 2]) for (const w of [0.02, D - t]) f.box("a", u, u + t, w, w + t, 0, h * 0.765); f.box("a", e, b - e, 0.04, D, h * 0.37, y); f.box("b", e + 0.04, b - e - 0.04, 0.04, D - 0.1, y, h * 0.568); f.box("b", e + 0.05, b - e - 0.05, D - 0.15, D - 0.03, h * 0.568, h * 0.963); f.box("a", e, b - e, D - 0.02, d, h * 0.963, h);
    for (const u of [0, b - 0.06]) f.box("arm", u, u + 0.06, 0, D, h * 0.765, h * 0.802); for (const k of N(9, (k) => h * (0.469 + 0.0617 * k))) f.tube("a", [[e, D - 0.02, k], [b - e, D - 0.02, k]], 0.006, 4); for (const u of [e, b - e]) for (const k of N(4, (k) => h * (0.469 + 0.074 * k))) f.tube("a", [[u, 0.04, k], [u, D, k]], 0.006, 4);
  }),
  /* Round lounge chair with a bowl of bands, a cushion and three thin legs. */
  bandedBowlChair: model((f, b, d, h) => {
    const u = b / 2, w = d / 2, R = (r, y) => [u, w, u * r, w * r, y * h], n = 18; const shell = [R(0.02, 0.33), R(0.49, 0.35), R(0.878, 0.55), R(0.976, 0.985)]; f.sheet("a", shell.slice(1).flatMap((q, i) => N(n, (k) => { const V = (s, j) => [s[0] + s[2] * cos(2 * PI * j / n), s[1] + s[3] * sin(2 * PI * j / n), s[4]]; return [V(shell[i], k), V(shell[i], k + 1), V(q, k + 1), V(q, k)]; })));
    f.pipe("a", N(16, (k) => [u + (u - 0.012) * cos(PI * k / 8), w + (w - 0.012) * sin(PI * k / 8), h - 0.012]), 0.012, 5, true); f.rings("b", [R(0.63, 0.43), R(0.63, 0.52)], 16); for (const k of [0, 1, 2]) { const a = 2 * PI * k / 3; f.pipe("a", [[u, w, h * 0.33], [u + u * 0.8 * cos(a), w + w * 0.8 * sin(a), 0]], 0.012, 5); }
  }),
  /* Outdoor sofa or armchair of square tubes with loose cushions. */
  squareTubeSofa: model((f, b, d, h) => {
    const t = 0.04, y = h * 0.827; for (const u of [0, b - t]) { f.box("a", u, u + t, 0, t, 0, y); f.box("a", u, u + t, d - t, d, 0, h); f.box("a", u, u + t, t, d - t, y - t, y); f.box("a", u, u + t, t, d - t, h * 0.053, h * 0.053 + t); } f.box("a", t, b - t, d - t, d, h - t, h); f.box("a", t, b - t, 0, d, h * 0.267, h * 0.32);
    f.soft("b", t, b - t, 0, d - 0.14, h * 0.32, h * 0.533, 0.02); f.soft("b", t, b - t, d - 0.16, d - t, h * 0.32, h * 0.96, 0.02);
  }),
  /* Wheeled steel table with a shelf below and a gas bottle on it. */
  wheeledPrepCart: model((f, b, d, h) => {
    const { B, ring } = ref(f, b, d, h, 92, 57, 82); B("a", 0, 92, 0, 57, 80, 82); B("b", 0, 92, 0, 57, 76, 80); B("b", 2, 90, 2, 55, 16, 18); for (const u of [1, 88]) for (const w of [1, 53]) { B("b", u, u + 3, w, w + 3, 8, 76); B("wheel", u - 0.5, u + 3.5, w - 1, w + 4, 0, 8); } ring("bottle", 24, 28.5, [[13, 18], [15, 21], [15, 60], [9, 69], [6, 70]], 14); ring("a", 24, 28.5, [[4, 70], [4, 76]], 10);
  }),
  /* Chimney clad with sheet metal: the stack, a wider cover, a short pipe and a low hat with two sloping sides. */
  coveredChimney: model((f, b, d, h) => {
    const e = min(0.03, b * 0.06), H = min(0.255, h * 0.5), y = h - H, r = min(0.1, b * 0.2, d * 0.2), Y = (q) => y + H * q; f.box("a", e, b - e, e, d - e, 0, y); f.box("b", 0, b, 0, d, y - H * 0.02, Y(0.22)); f.rings("a", [[b / 2, d / 2, r, r, Y(0.22)], [b / 2, d / 2, r, r, Y(0.75)]], 14);
    f.sheet("b", [[[b * 0.17, d * 0.21, Y(0.63)], [b * 0.83, d * 0.21, Y(0.63)], [b * 0.83, d / 2, h], [b * 0.17, d / 2, h]], [[b * 0.17, d * 0.79, Y(0.63)], [b * 0.83, d * 0.79, Y(0.63)], [b * 0.83, d / 2, h], [b * 0.17, d / 2, h]]]);
  }),
  /* Ventilation pipe with a round cap. */
  roofVentPipe: model((f, b, d, h) => { const R = (r, y) => [b / 2, d / 2, b / 2 * r, d / 2 * r, h * y]; f.rings("a", [R(0.75, 0), R(0.75, 0.88)], 12); f.rings("b", [R(1, 0.84), R(1, 0.97), R(0.7, 1)], 14); }),
  /* Hatch in a sloping roof: a frame and a raised lid. The low side is the front; depth and height give the pitch, and a height of 13 cm lies flat. */
  roofHatch: model((f, b, d, h) => {
    const t = min(0.13, max(h * 0.3, min(h, 0.26 - h))), e = min(0.07, b * 0.1, d * 0.1), s = (h - t) / d, part = (c, u1, u2, w1, w2, o1, o2) => f.loft(c, [u1, u2].map((u) => [[u, w1, w1 * s + o1], [u, w2, w2 * s + o1], [u, w2, w2 * s + o2], [u, w1, w1 * s + o2]])); part("a", 0, b, 0, d, 0, t * 0.9); part("b", e, b - e, e, d - e, t * 0.9, t);
  }),
  /* Ladder that lies on the roof. The size follows the slope: depth and height give the pitch. */
  roofLadder: model((f, b, d, h) => { const t = 0.04, y = 0.05, bar = (u) => f.loft("a", [u, u + t].map((v) => [[v, 0, 0], [v, d, h - y], [v, d, h], [v, 0, y]])), n = max(2, round(Math.hypot(d, h) / 0.36)); bar(0); bar(b - t); for (const k of N(n, (k) => (k + 0.5) / n)) f.box("b", t, b - t, k * d - 0.015, k * d + 0.015, k * (h - y), k * (h - y) + 0.04); }),
  /* Automatic hose reel on the wall: a round drum under a ribbed half-round hood, a carry handle and a bit of hose. */
  hoseReel: model((f, b, d, h) => {
    const m = d * 0.46, r = min((h - 0.05) / 2, d * 0.45), y = h - 0.05 - r, q = m / r * 0.98, W = b - 0.02, D = (c, u1, u2, k, a0 = 0, a1 = 2 * PI, n = 22) => f.loft(c, [u1, u2].map((u) => N(n, (i) => { const a = a0 + (a1 - a0) * i / (a1 - a0 > 6 ? n : n - 1); return [u, m + r * k * q * cos(a), y + r * k * sin(a)]; })));
    D("a", b / 2 - W * 0.42, b / 2 + W * 0.42, 0.93); D("a", 0.01, b - 0.01, 0.98, -0.3, PI + 0.3); for (const k of [-0.3, 0, 0.3]) D("a", b / 2 + W * (k - 0.07), b / 2 + W * (k + 0.07), 1.01, 0.15, PI - 0.15, 14); for (const u of [0.004, b - 0.008]) D("b", u, u + 0.004, 0.42, 0, 2 * PI, 16);
    f.pipe("a", [[b * 0.18, m, y + r - 0.005], [b * 0.24, m, h - 0.01], [b * 0.76, m, h - 0.01], [b * 0.82, m, y + r - 0.005]], 0.01, 6); f.box("a", b / 2 - 0.05, b / 2 + 0.05, d - 0.016, d, y - r * 0.7, y + r * 0.7); f.pipe("b", curve([[b * 0.62, 0.02, y - r * 0.44], [b * 0.62, 0.012, max(0.03, y - r * 0.8)], [b * 0.55, d * 0.25, 0.01], [b * 0.2, m, 0.01]], 2), 0.008, 6); f.box("stop", b * 0.62 - 0.018, b * 0.62 + 0.018, 0.004, 0.04, y - r * 0.44, y - r * 0.28);
  }),
  /* Large family car (SUV) with windows, lamps, mirrors, roof rails and five-spoke wheels. The nose points to the left. */
  suvCar: model((f, b, d, h) => {
    const L = 4.63, P = (u, v, y) => [v * b / L, d / 2 - u * d / 1.98, y * h / 1.75], S = (l) => (v) => { for (let k = 0; k + 1 < l.length; k++) { const [p, a] = l[k], [q, e] = l[k + 1]; if (v <= q) { let t = max(0, (v - p) / (q - p)); t = t * t * (3 - 2 * t); return a + (e - a) * t; } } return l[l.length - 1][1]; };
    const roof = S([[0, .76], [.12, .88], [.55, .97], [1.12, 1.03], [1.55, 1.38], [1.98, 1.66], [2.35, 1.71], [3.3, 1.68], [3.85, 1.58], [4.25, 1.36], [4.5, 1.14], [L, 1.06]]), waist = S([[0, .84], [1.15, 1], [3.2, 1.06], [4.05, 1.2], [4.4, 1.12], [L, 1.06]]), low = S([[0, .44], [.35, .36], [4.33, .36], [L, .46]]), half = S([[0, .74], [.18, .9], [.5, .95], [4.2, .95], [L, .88]]), belt = (v) => min(waist(v), roof(v));
    const cut = (v) => { const w = half(v), a = low(v), z = belt(v), g = max(0, roof(v) - z), t = S([[0, 0], [1, 1]])(min(1, g / 0.2)), e = 0.12 + 0.12 * min(1, min(v, L - v) / 0.6), i = 0.95 * w - g * 0.255, o = min(0.758 * w, i - 0.03), H = [[0.88 * w, z + 0.018], [0.5 * w, z + 0.035]], G = [[i, z + g * 0.85], [o, roof(v)]]; return { t, p: [[0.86 * w, a], [w, a + e], [w, max(a + e + 0.02, z - 0.17)], [0.95 * w, z], ...H.map((q, k) => q.map((x, j) => x + (G[k][j] - x) * t))] }; };
    const V = [0, .05, .18, .55, 1.12, 1.3, 1.55, 1.98, 2.45, 3.2, 3.85, 4.05, 4.22, 4.35, 4.5, 4.58, L], C = V.map(cut), F = {}, put = (c, ...q) => (F[c] ||= []).push(q); const side = (v, y) => { const p = cut(v).p; for (let k = 0; k + 1 < p.length; k++) if (y <= p[k + 1][1]) return p[k][0] + (p[k + 1][0] - p[k][0]) * max(0, (y - p[k][1]) / (p[k + 1][1] - p[k][1] || 1)); return p[p.length - 1][0]; };
    for (let k = 0; k + 1 < V.length; k++) {
      const m = (V[k] + V[k + 1]) / 2, A = C[k].p, B = C[k + 1].p, glazed = min(C[k].t, C[k + 1].t) > 0.6, slope = (m > 1.12 && m < 1.98) || (m > 3.85 && m < 4.5);
      for (let j = 0; j < 5; j++) { const c = j < 1 ? "b" : m > 4.5 && j > 1 && j < 4 ? "tail" : j === 3 && glazed && m > 1.3 && m < 4.22 ? "pane" : "a"; for (const s of [-1, 1]) put(c, P(s * A[j][0], V[k], A[j][1]), P(s * A[j + 1][0], V[k], A[j + 1][1]), P(s * B[j + 1][0], V[k + 1], B[j + 1][1]), P(s * B[j][0], V[k + 1], B[j][1])); }
      for (const [j, c] of [[5, slope ? "pane" : "a"], [0, "b"]]) put(c, P(-A[j][0], V[k], A[j][1]), P(A[j][0], V[k], A[j][1]), P(B[j][0], V[k + 1], B[j][1]), P(-B[j][0], V[k + 1], B[j][1]));
    }
    for (const k of [0, V.length - 1]) put("a", ...C[k].p.map(([u, y]) => P(u, V[k], y)), ...C[k].p.slice().reverse().map(([u, y]) => P(-u, V[k], y)));
    const plate = (c, back, pts, both, o = 0.006) => { for (const s of both ? [-1, 1] : [1]) put(c, ...pts.map(([u, y]) => P(s * u, back ? L + o : -o, y))); }; plate("b", 0, [[-.36, .56], [.36, .56], [.38, .75], [-.38, .75]]); plate("b", 0, [[-.42, .46], [.42, .46], [.4, .53], [-.4, .53]]); plate("head", 0, [[.4, .665], [.69, .69], [.7, .745], [.42, .755]], 1); plate("tail", 1, [[.6, .8], [.86, .8], [.85, 1.03], [.64, 1.04]], 1); plate("b", 1, [[-.8, .465], [.8, .465], [.84, .58], [-.84, .58]]); for (const e of [0, 1]) plate("head", e, e ? [[-.26, .72], [.26, .72], [.26, .83], [-.26, .83]] : [[-.26, .5], [.26, .5], [.26, .61], [-.26, .61]], 0, 0.012);
    for (const s of [-1, 1]) { for (const v of [2.41, 3.5]) put("b", ...[[v, .01], [v + .08, .01], [v + .08, .8], [v, .8]].map(([x, k]) => { const y = belt(x) + k * (roof(x) - belt(x)) * 0.95; return P(s * (side(x, y) + .008), x, y); })); for (const v of [1.4, 2.455, 3.42]) put("b", ...[[v - .006, .25], [v + .006, .25], [v + .006, 1], [v - .006, 1]].map(([x, k]) => { const y = k < 1 ? low(x) + k : belt(x) - .02; return P(s * (side(x, y) + .005), x, y); })); }
    for (const [c, q] of Object.entries(F)) f.sheet(c, q);
    for (const s of [-1, 1]) {
      f.pipe("rim", [2.05, 2.8, 3.55, 3.85].map((v) => P(s * .625, v, roof(v) + .02)), 0.018, 4); const M = P(s * .92, 1.5, belt(1.43) + .06), e = [0.065 * b / L, 0.07 * d / 1.98, 0.06 * h / 1.75]; f.box("a", M[0] - e[0], M[0] + e[0], M[1] - e[1], M[1] + e[1], M[2] - e[2], M[2] + e[2]);
      for (const v of [0.92, 3.694]) { const [u, , y] = P(0, v, .37), r = .37 * h / 1.75, W = (x) => P(s * x, 0, 0)[1]; disc(f, "b", u, W(.74), W(.945), y, r, 16); disc(f, "rim", u, W(.945), W(.955), y, r * .66, 14); for (const k of N(5, (k) => 2 * PI * k / 5 + 0.2)) f.sheet("b", [[[.2, k + .12], [.58, k], [.58, k + .85], [.2, k + .73]].map(([q, a]) => [u + q * r * cos(a), W(.957), y + q * r * sin(a)])]); }
    }
  }),
  solarRoofPanels: solarPanels(false), solarGroundPanels: solarPanels(true),
  /* Car charger on the wall with its cable wound around it and the plug in a holder below. */
  evCharger: model((f, b, d, h) => {
    const r = min(0.008, b * 0.03), U = min(b * 0.28, h * 0.2), u = b / 2, y = h - 2 * r - 0.004 - U, w = d * 0.38, sq = (z, k) => softSquare(u, z, y, U * k, U * k), v = y - U - h * 0.17;
    f.loft("a", [sq(d, 0.94), sq(d * 0.8, 1), sq(w + 0.02, 1), sq(w, 0.9)]); f.loft("b", [sq(w + 0.004, 0.74), sq(w - 0.004, 0.7)]); f.part("led", () => f.box("led", u - U * 0.16, u + U * 0.16, w - 0.006, w, y + U * 0.6, y + U * 0.66));
    N(3, (k) => { const o = [0, 0.05, 0.1][k] * h, ru = b / 2 - r - k * 0.004, ry = (h - o) / 2 - r, z = d - r - 0.004 - k * 2.2 * r; f.pipe("cable", N(22, (j) => { const a = 2 * PI * j / 22, g = (q) => Math.sign(q) * abs(q) ** 0.72; return [u + ru * g(sin(a)), z, o + r + ry + ry * g(cos(a))]; }), r, 5, true); });
    f.box("b", u - 0.04, u + 0.04, d * 0.62, d, v - 0.045, v + 0.045); f.pipe("b", [[u, d * 0.62, v], [u, d * 0.34, v - 0.004], [u, d * 0.16, v - 0.04], [u, 0.02, v - 0.1]], [0.034, 0.03, 0.022, 0.018], 10); f.pipe("cable", curve([[u, 0.022, v - 0.095], [u + b * 0.04, d * 0.2, v - 0.17], [u + b * 0.2, d * 0.5, v - 0.2], [u + b * 0.34, d - 0.02, v - 0.1]], 2), r, 5); f.pipe("cable", [[u - U * 0.5, d * 0.7, y - U * 0.8], [u - b * 0.3, d - 0.02, y - U * 1.6], [u - b * 0.42, d - 0.02, y - U * 2.1]], r, 5);
  }),
  /* Outdoor part of a heat pump: a fan behind a guard, or two above each other when it is tall, and the pipe valves on the right. */
  heatPumpOutdoorUnit: model((f, b, d, h) => {
    const y = min(0.04, h * 0.08), n = h / b > 1.2 ? 2 : 1, s = (h - y) / n, r = min(b * 0.34, s * 0.44), u = min(b * 0.41, r + b * 0.05), e = 0.014, x = b - 0.028; for (const q of [0.14, 0.78]) f.box("b", b * q, b * q + 0.05, 0, d, 0, y);
    f.soft("a", 0, x, e, d - 0.02, y, h, 0.012); f.box("b", 0.03, x - 0.03, d - 0.021, d - 0.012, y + 0.05, h - 0.05); f.box("b", b * 0.8, b * 0.8 + 0.004, e - 0.002, e + 0.004, y + 0.01, h - 0.01);
    N(n, (k) => { const v = y + (k + 0.5) * s; disc(f, "dark", u, e - 0.002, e + 0.004, v, r, 22); N(3, (j) => { const a = 2 * PI * j / 3 + 0.4; f.sheet("b", [[[u, e - 0.004, v], [u + r * 0.86 * cos(a), e - 0.004, v + r * 0.86 * sin(a)], [u + r * 0.9 * cos(a + 0.5), e - 0.004, v + r * 0.9 * sin(a + 0.5)], [u + r * 0.5 * cos(a + 0.8), e - 0.004, v + r * 0.5 * sin(a + 0.8)]]], [0]); }); for (const q of [0.3, 0.52, 0.74, 0.97]) hoop(f, "guard", u, 0.002, v, r * q - 0.004, r * q + 0.004); N(6, (j) => { const a = PI * j / 6 + 0.2, p = [r * cos(a), r * sin(a)]; f.sheet("guard", [[[u - p[0] - p[1] / r * 0.003, 0.001, v - p[1] + p[0] / r * 0.003], [u - p[0] + p[1] / r * 0.003, 0.001, v - p[1] - p[0] / r * 0.003], [u + p[0] + p[1] / r * 0.003, 0.001, v + p[1] - p[0] / r * 0.003], [u + p[0] - p[1] / r * 0.003, 0.001, v + p[1] + p[0] / r * 0.003]]], [0]); }); disc(f, "b", u, 0, e, v, r * 0.14, 12); });
    f.box("a", x, b - 0.006, d * 0.35, d * 0.85, y + 0.06, y + 0.06 + min(0.2, h * 0.3)); for (const q of [0.5, 0.7]) f.rings("copper", [[b - 0.016, d * q, 0.012, 0.012, y + 0.005], [b - 0.016, d * q, 0.012, 0.012, y + 0.065]], 8);
  }),
  /* Meter cabinet on the outside wall: a steel box with a plain door, hinges on the left and a lock. */
  electricityMeterCabinet: model((f, b, d, h) => {
    const e = 0.02, i = min(0.035, b * 0.07); f.box("a", i * 0.4, b - i * 0.4, e, d, 0, h - 0.012); f.box("a", 0, b, 0, d, h - 0.012, h); f.box("b", i - 0.004, b - i + 0.004, e - 0.003, e, i - 0.004, h - i + 0.004 - 0.012); f.box("a", i, b - i, 0.006, e - 0.002, i, h - i - 0.012);
    for (const q of [0.17, 0.83]) f.box("b", i - 0.012, i + 0.004, 0.002, e, h * q - 0.03, h * q + 0.03); disc(f, "b", b - i - 0.04, 0, 0.008, h * 0.5, 0.014, 12); f.box("dark", b - i - 0.043, b - i - 0.037, -0.001, 0.002, h * 0.5 - 0.007, h * 0.5 + 0.007); f.box("b", b * 0.42, b * 0.58, d * 0.35, d * 0.65, -0.001, 0.003);
  }),
  /* Folding arm awning. The size is the whole awning when it is out: the height decides how much it slopes. */
  awningOpen: model((f, b, d, h) => {
    const H = min(0.155, h * 0.6), D = min(0.24, d * 0.3), y = h - H, w0 = d - D, rail = [min(0.054, d * 0.1), min(0.089, h * 0.4)], s = b / max(2, round(b / 2.6)), fall = (w) => rail[1] + (y + H * 0.35 - rail[1]) * (w - rail[0] / 2) / (w0 - rail[0] / 2);
    f.soft("b", 0, b, w0, d, y, h, 0.035); f.soft("b", 0.02, b - 0.02, 0, rail[0], 0, rail[1], 0.014); f.loft("a", [0.05, b - 0.05].map((u) => [[rail[0] * 0.5, 0.008], [w0 + 0.02, 0.008], [w0 + 0.02, 0], [rail[0] * 0.5, 0]].map(([w, o]) => [u, w, fall(w) + o])));
    for (const k of [0, 1]) { const g = (u) => (k ? b - u : u), arm = min(1.6, d * 0.55), out = min(b * 0.3, sqrt(max(0.01, arm ** 2 - ((w0 - rail[0]) / 2) ** 2)) + 0.1), mid = (w0 + rail[0]) / 2, low = (w) => max(0.03, fall(w) - 0.06); f.pipe("b", [[g(b * 0.08), w0 + 0.03, low(w0)], [g(b * 0.08 + out), mid, low(mid)]], 0.024, 6); f.pipe("b", [[g(b * 0.08 + out), mid, low(mid)], [g(b * 0.1), rail[0] * 0.8, min(rail[1] * 0.7, low(rail[0]))]], 0.019, 6); f.rings("b", [[g(b * 0.08 + out), mid, 0.034, 0.034, max(0, low(mid) - 0.032)], [g(b * 0.08 + out), mid, 0.034, 0.034, low(mid) + 0.032]], 10); }
    N(round(b / s) - 1, (k) => f.sheet("seam", [[[(k + 1) * s - 0.004, rail[0], fall(rail[0]) + 0.01], [(k + 1) * s + 0.004, rail[0], fall(rail[0]) + 0.01], [(k + 1) * s + 0.004, w0, fall(w0) + 0.01], [(k + 1) * s - 0.004, w0, fall(w0) + 0.01]]], [0]));
  }),
  /* The same awning rolled in: the case with the front rail closing it. */
  awningClosed: model((f, b, d, h) => {
    const r = min(0.054, d * 0.22), t = min(0.089, h * 0.6); f.soft("b", 0, b, r * 0.7, d, 0, h, 0.035); f.soft("b", 0.02, b - 0.02, 0, r, h * 0.12, h * 0.12 + t, 0.014); f.box("a", 0.05, b - 0.05, r * 0.45, r + 0.004, h * 0.12 + t - 0.002, h * 0.12 + t + min(0.012, h * 0.08));
    for (const u of [0.02, b - 0.17]) f.box("b", u, u + 0.15, d - 0.012, d, 0, h);
  }),
  /* Outside venetian blind, lowered: a case above the window, rails at the sides and wide slats. The height decides the number of slats and the size of the case. */
  externalBlind: model((f, b, d, h) => {
    const H = min(h < 2.12 ? 0.22 : h < 2.86 ? 0.26 : 0.3, h * 0.25), y = h - H, w = d * 0.62, q = min(0.045, d * 0.32), foot = 0.03, n = max(3, round((y - foot) / 0.08)), s = (y - foot) / n; f.box("b", 0, b, 0, d, y, h);
    for (const u of [0, b - 0.025]) f.box("b", u, u + 0.025, w - 0.02, w + 0.02, 0, y); f.part("up", () => { f.box("b", 0.03, b - 0.03, w - q * 0.9, w + q * 0.9, 0.004, foot); N(n, (k) => { const v = foot + (k + 0.5) * s, a = s * 0.2; f.loft("a", [0.028, b - 0.028].map((u) => [[u, w - q, v - a - 0.008], [u, w - q, v - a + 0.004], [u, w, v + 0.008], [u, w + q, v + a], [u, w, v + 0.002]])); }); });
  }),
  /* Greenhouse with a sliding door in the gable that faces the front. The floor is open, so that plants can stand in it. In winter the roof is covered with snow. */
  greenhouse: (b, d, h, roof, lift, open, season) => {
    const f = frame(b, d), E = h * 0.622, t = 0.03, r = 0.014, m = b / 2, top = h - r, Y = (u) => E + (top - E) * (1 - abs(u - m) / m), n = max(2, round(d / 0.62)), W = N(n + 1, (k) => r + (d - 2 * r) * k / n), rod = (p, q) => f.pipe("b", [p, q], r, 4);
    for (const w of W) f.pipe("b", [[r, w, 0], [r, w, E], [m, w, top], [b - r, w, E], [b - r, w, 0]], r, 4);
    for (const u of [r, b - r]) for (const y of [0.05, E * 0.52, E]) rod([u, 0, y], [u, d, y]); rod([m, 0, top], [m, d, top]);
    const dw = min(0.62, b * 0.42), u1 = m - dw / 2, u2 = m + dw / 2, dh = min(1.66, Y(u1) - 0.05); for (const y of [0.05, E]) rod([0, d - r, y], [b, d - r, y]); for (const y of [0.05, dh]) { if (y > 1) rod([r + (y - E) / (top - E) * m, r, y], [b - r - (y - E) / (top - E) * m, r, y]); else { rod([0, r, y], [u1, r, y]); rod([u2, r, y], [b, r, y]); } }
    for (const u of [u1, u2]) rod([u, r, 0], [u, r, Y(u)]); for (const u of [b * 0.33, b * 0.67]) rod([u, d - r, 0], [u, d - r, Y(u)]);
    const g = 0.004, z = d - r; f.sheet("glass", [
      ...[g, b - g].map((u) => [[u, 0, 0.05], [u, d, 0.05], [u, d, E], [u, 0, E]]), ...[0, b].map((u) => [[u, 0, E], [u, d, E], [m, d, top], [m, 0, top]]), [[0, z, 0.05], [b, z, 0.05], [b, z, E], [m, z, top], [0, z, E]],
      [[0, r, 0.05], [u1, r, 0.05], [u1, r, Y(u1)], [0, r, E]], [[u2, r, 0.05], [b, r, 0.05], [b, r, E], [u2, r, Y(u2)]], [[u1, r, dh], [u2, r, dh], [u2, r, Y(u2)], [m, r, top], [u1, r, Y(u1)]]], [0]);
    { const o = 0.012, w = 0.004, a = u1 + o, e = u2 - o; f.pipe("b", [[a, w, 0.04], [a, w, dh - 0.02], [e, w, dh - 0.02], [e, w, 0.04]], 0.011, 4, true); f.pipe("b", [[a, w, dh * 0.48], [e, w, dh * 0.48]], 0.011, 4); f.sheet("glass", [[[a, w, 0.04], [e, w, 0.04], [e, w, dh - 0.02], [a, w, dh - 0.02]]], [0]); }
    /* A roof vent on the right side. */
    const [p, q] = [W[min(1, n - 1)], W[min(2, n)]], S = (k) => [m + m * k, E + (top - E) * (1 - k) + 0.02]; f.pipe("b", [[S(0.06)[0], p, S(0.06)[1]], [S(0.06)[0], q, S(0.06)[1]], [S(0.6)[0], q, S(0.6)[1]], [S(0.6)[0], p, S(0.6)[1]]], 0.012, 4, true);
    if (season?.snow) { const c = 0.05; f.loft("snow", [0, d].map((w) => [[m, w, h + c], [b + 0.01, w, E + c], [b + 0.01, w, E + 0.012], [m, w, h + 0.004], [-0.01, w, E + 0.012], [-0.01, w, E + c]])); }
    return f.out;
  },
  /* Garden slide: a wavy chute from a wooden platform with a ladder. The chute goes to the right. */
  gardenSlide: model((f, b, d, h) => {
    const { P, B, pipe } = ref(f, b, d, h, 272, 60, 156), t = 4.5, u1 = 40, u2 = 88, top = 118; for (const u of [u1, u2]) for (const w of [0, 60 - t]) B("b", u, u + t, w, w + t, 0, 156);
    B("b", u1, u2 + t, 0, 60, top - 3, top); for (const w of [0, 60 - 2.5]) { B("b", u1 + t, u2, w, w + 2.5, top - 12, top - 3); B("b", u1 + t, u2, w, w + 2.5, 146, 154); B("b", u1 + t, u2, w, w + 2.5, 128, 135); B("b", u1 + t, u2, w, w + 2.5, 20, 28); } B("b", u2, u2 + 2.5, t, 60 - t, 20, 28);
    for (const w of [6, 50]) f.loft("b", [w, w + 4].map((v) => [P(0, v, 0), P(8, v, 0), P(u1 + 5, v, top - 3), P(u1 - 3, v, top - 3)])); for (const k of N(5, (k) => (k + 1) / 6)) B("b", 1 + 41 * k, 11 + 41 * k, 8, 52, 115 * k - 1.2, 115 * k + 1.2);
    const l = curve([[88, 118.5], [104, 117], [124, 101], [146, 84], [168, 73], [192, 52], [216, 29], [240, 16.5], [271, 14]], 2), H = 11, q = (k, w, y = 0) => P(l[k][0], w, l[k][1] + y), strip = (w1, y1, w2, y2) => l.slice(1).map((_, k) => [q(k, w1, y1), q(k + 1, w1, y1), q(k + 1, w2, y2), q(k, w2, y2)]);
    f.sheet("a", [...strip(13, 0, 47, 0), ...strip(13, 0, 10, H), ...strip(47, 0, 50, H), ...strip(10, H, 6, H - 3), ...strip(50, H, 54, H - 3)], [0]); for (const w of [10, 50]) pipe("a", l.filter((_, k) => k % 2 === 0).map(([u, y]) => [u, w, y + H]), 0.014, 4);
    B("a", 255, 262, 13, 47, 0, 14); for (const w of [15, 41]) B("b", 164, 168, w, w + 4, 0, 70); B("b", 164, 168, 19, 41, 40, 46); for (const w of [8, 52]) pipe("a", [[92, w, 119], [92, w, 146], [100, w, 150], [112, w, 122]], 0.014, 5);
  }),
  /* Flagpole with a tilting foot, a knob and a pennant that hangs along the pole when there is no wind. The pole stands in the middle. */
  flagpole: model((f, b, d, h) => {
    const u = b / 2, w = d / 2, k = min(b, d) / 0.35, y = h - 0.14, r = (v) => (0.0575 + (0.025 - 0.0575) * v / h) * k; f.rings("base", [[u, w, u, w, 0], [u, w, u, w, 0.05]], 18); f.rings("a", [[u, w, r(0), r(0), 0.05], [u, w, r(h * 0.5), r(h * 0.5), h * 0.5], [u, w, r(h), r(h), y]], 12);
    f.rings("knob", [[u, w, 0.02, 0.02, y], [u, w, 0.05, 0.05, y + 0.03], [u, w, 0.066, 0.066, y + 0.07], [u, w, 0.05, 0.05, y + 0.11], [u, w, 0.012, 0.012, h]].map(([a, e, p, q, z]) => [a, e, p * k, q * k, z]), 12);
    for (const s of [-1, 1]) f.box("metal", u + s * 0.075 * k - 0.006, u + s * 0.075 * k + 0.006, w - 0.05 * k, w + 0.05 * k, 0.05, 0.62); for (const z of [0.18, 0.52]) f.pipe("metal", [[u - 0.09 * k, w, z], [u + 0.09 * k, w, z]], 0.012, 6);
    const x = u + r(h) + 0.012; f.pipe("cord", [[u + r(1.2) + 0.012, w, 1.2], [x, w, y - 0.03]], 0.004, 3); f.box("metal", u + r(1.2), u + r(1.2) + 0.03, w - 0.012, w + 0.012, 1.12, 1.28);
    /* The folds of the cloth: narrower and narrower towards the tip. */
    const l = min(2.6, h * 0.34), n = 9, at = (j, s) => { const v = j / n, z = y - 0.08 - l * v, g = (b - 0.004 - x) * (1 - 0.8 * v) * (j ? 1 - 0.12 * (j % 2) : 0.55); return [x + g * s, w + d * 0.3 * (1 - v * 0.7) * sin(s * 5.5 + j * 0.5) * (s > 0 ? 1 : 0), z - s * 0.12 * (1 - v)]; };
    for (const [c, s1, s2] of [["b", 0, 0.38], ["a", 0.38, 0.62], ["b", 0.62, 1]]) f.sheet(c, N(n, (j) => N(2, (i) => [s1 + (s2 - s1) * i / 2, s1 + (s2 - s1) * (i + 1) / 2]).map(([p, q]) => [at(j, p), at(j, q), at(j + 1, q), at(j + 1, p)])).flat(), [0]);
  }),
  /* Rotary dryer, unfolded: four arms that point to the sides, and the line in squares between them. */
  rotaryDryer: model((f, b, d, h) => {
    const u = b / 2, w = d / 2, y1 = h * 0.69, tip = h - 0.02, A = N(4, (k) => [[1, 0], [0, 1], [-1, 0], [0, -1]][k]), at = (k, v) => [u + A[k][0] * (u - 0.012) * v, w + A[k][1] * (w - 0.012) * v, y1 + (tip - y1) * v]; f.rings("a", [[u, w, 0.0225, 0.0225, 0], [u, w, 0.0225, 0.0225, h * 0.95]], 10);
    f.rings("b", [[u, w, 0.045, 0.045, 0], [u, w, 0.03, 0.03, 0.09]], 10); for (const [y, r] of [[y1 - 0.05, 0.05], [h * 0.46, 0.042]]) f.rings("b", [[u, w, r, r, y], [u, w, r, r, y + 0.1]], 10); f.rings("b", [[u, w, 0.028, 0.028, h * 0.95], [u, w, 0.02, 0.02, h * 0.965]], 10); f.pipe("b", [[u + 0.04, w, h * 0.5], [u + 0.14, w, h * 0.53]], 0.012, 5);
    for (const k of N(4, (k) => k)) { f.pipe("a", [at(k, 0.02), at(k, 1)], 0.012, 5); f.pipe("a", [[u + A[k][0] * 0.03, w + A[k][1] * 0.03, h * 0.48], at(k, 0.42)], 0.009, 5); f.rings("b", [[...at(k, 1).slice(0, 2), 0.012, 0.012, tip - 0.02], [...at(k, 1).slice(0, 2), 0.012, 0.012, h]], 6); }
    const n = max(4, round(b / 0.36)); for (const j of N(n, (j) => 0.3 + 0.69 * j / (n - 1))) for (const k of N(4, (k) => k)) f.pipe("line", [k, (k + 1) % 4].map((i) => { const p = at(i, j); p[2] += 0.012; return p; }), 0.005, 3);
  }),
  /* Barrel sauna: lying staves with steel bands, shingles over the upper part, and a glass door behind a small porch. The door is in the front. */
  barrelSauna: model((f, b, d, h) => {
    const m = b / 2, y0 = 0.07, t = 0.025, rx = b / 2, ry = (h - y0 - t) / 2, c = y0 + ry, n = 32, P = (a, w, e = 0) => [m + (rx + e) * cos(a), w, c + (ry + e) * sin(a)], G = (k) => 2 * PI * k / n, wall = min(0.4, d * 0.18), arc = (a1, a2, q) => N(q, (k) => [a1 + (a2 - a1) * k / q, a1 + (a2 - a1) * (k + 1) / q]);
    for (const [col, odd] of [["a", 0], ["seam", 1]]) f.sheet(col, N(n, (k) => k).filter((k) => k % 2 === odd).map((k) => [P(G(k), 0), P(G(k), d), P(G(k + 1), d), P(G(k + 1), 0)]), [0]);
    f.sheet("a", arc(0, 2 * PI, n).map(([p, q]) => [P(p, 0), P(q, 0), P(q, 0, -0.045), P(p, 0, -0.045)]), [0]); f.sheet("a", arc(0, 2 * PI, n).map(([p, q]) => [P(p, 0, -0.045), P(q, 0, -0.045), P(q, wall, -0.045), P(p, wall, -0.045)]), [0]);
    const bars = max(8, round(b / 0.16)), R = 0.99, Z = (u) => ry * R * Math.sqrt(max(0, 1 - ((u - m) / (rx * R)) ** 2)), end = (w) => { for (const [col, odd] of [["a", 0], ["seam", 1]]) f.sheet(col, N(bars, (k) => k).filter((k) => k % 2 === odd).map((k) => { const [p, q] = [k, k + 1].map((v) => m - rx * R + 2 * rx * R * v / bars), x = (p + q) / 2; return [[p, w, c - Z(p)], [x, w, c - Z(x)], [q, w, c - Z(q)], [q, w, c + Z(q)], [x, w, c + Z(x)], [p, w, c + Z(p)]]; }), [0]); };
    end(wall); end(d - 0.03);
    const dw = min(0.7, b * 0.34), u1 = m - dw / 2, u2 = m + dw / 2, y1 = c - Z(u1 - 0.1) + 0.05, y2 = min(y1 + 1.8, c + Z(u1) - 0.04); f.box("b", u1, u2, wall - 0.03, wall, y1, y2); f.box("pane", u1 + 0.06, u2 - 0.06, wall - 0.038, wall - 0.03, y1 + 0.06, y2 - 0.06); f.box("metal", u2 - 0.055, u2 - 0.035, wall - 0.075, wall - 0.055, (y1 + y2) / 2 - 0.17, (y1 + y2) / 2 + 0.17); for (const v of [-0.14, 0.14]) f.box("metal", u2 - 0.055, u2 - 0.035, wall - 0.055, wall - 0.03, (y1 + y2) / 2 + v - 0.01, (y1 + y2) / 2 + v + 0.01); f.box("a", u1 - 0.08, u2 + 0.08, 0.03, wall, y1 - 0.045, y1 - 0.01);
    f.rings("metal", [[m + b * 0.27, wall - 0.012, 0.05, 0.012, c + ry * 0.36], [m + b * 0.27, wall - 0.012, 0.05, 0.012, c + ry * 0.46]], 8);
    for (const w of [wall * 0.55, d / 2, d - 0.16]) f.sheet("metal", arc(PI * 0.86, PI * 2.14, 18).map(([p, q]) => [P(p, w - 0.02, 0.003), P(p, w + 0.02, 0.003), P(q, w + 0.02, 0.003), P(q, w - 0.02, 0.003)]), [0]);
    const A = arc(PI * 0.13, PI * 0.87, 14); f.sheet("roof", [...A.map(([p, q]) => [P(p, 0, t), P(p, d, t), P(q, d, t), P(q, 0, t)]), ...[0, d].flatMap((w) => A.map(([p, q]) => [P(p, w, t), P(q, w, t), P(q, w, 0), P(p, w, 0)])), ...[PI * 0.13, PI * 0.87].map((a) => [P(a, 0, t), P(a, d, t), P(a, d), P(a, 0)])], [0]);
    for (const w of [d * 0.14, d / 2, d * 0.86]) f.loft("b", [w - 0.05, w + 0.05].map((v) => [[m, v, 0], [m + rx * 0.6, v, 0], ...[0.6, 0.45, 0.25, 0, -0.25, -0.45, -0.6].map((x) => [m + rx * x, v, c - ry * Math.sqrt(1 - x * x) + 0.004]), [m - rx * 0.6, v, 0]]));
  }),
  /* Kettle grill on three splayed legs, with two wheels at the back, an ash tray and a bracket for tools on the left. */
  tripodKettleGrill: model((f, b, d, h) => {
    const r = min(b / 2, d * 0.452), k = r / 0.285, Y = h, u = b / 2, w = d - 0.02 - r - 0.02, y = 0.725 * Y, ring = (c, l, n = 20) => f.rings(c, l.map(([q, z]) => [u, w, q * b / 0.57, q * k, z * Y]), n);
    ring("a", [[0.05, 0.49], [0.13, 0.508], [0.205, 0.552], [0.255, 0.612], [0.277, 0.675], [0.28, 0.725]]); ring("a", [[0.285, 0.725], [0.285, 0.745]]); ring("a", [[0.28, 0.745], [0.268, 0.795], [0.232, 0.848], [0.17, 0.893], [0.09, 0.92], [0.02, 0.927]]);
    ring("grip", [[0.012, 0.925], [0.012, 0.965]], 6); f.box("grip", u - 0.06, u + 0.06, w - 0.016, w + 0.016, 0.965 * Y, Y); f.rings("b", [[u + 0.1 * k, w + 0.11 * k, 0.045, 0.045, 0.885 * Y], [u + 0.1 * k, w + 0.11 * k, 0.04, 0.04, 0.907 * Y]], 10);
    const foot = [[0, -1], [-0.86, 0.72], [0.86, 0.72]].map(([p, q]) => [[u + p * 0.17 * k, w + q * 0.17 * k, 0.545 * Y], [u + p * (b / 2 - 0.02), q < 0 ? 0.045 : d - 0.09, q < 0 ? 0.012 : 0.085]]); for (const l of foot) f.pipe("b", l, 0.013, 6);
    const [, L, R] = foot.map((l) => l[1]), mix = (l, v) => l[0].map((q, i) => q + (l[1][i] - q) * v); f.pipe("b", [L, R], 0.008, 5); for (const [s, p] of [[-1, L], [1, R]]) wheel(f, "grip", p[0] - 0.018 * (s > 0 ? 1 : 0) - 0.004, p[0] + 0.018 * (s > 0 ? 0 : 1) + 0.004, p[1], 0.085, 0.085, 0.085, 14);
    f.pipe("b", foot.map((l) => mix(l, 0.55)), 0.006, 4, true); f.rings("b", [[u, w, 0.05, 0.05, 0.36 * Y], [u, w, 0.14 * k, 0.14 * k, 0.375 * Y], [u, w, 0.145 * k, 0.145 * k, 0.39 * Y]], 14); f.rings("b", [[u, w, 0.022, 0.022, 0.385 * Y], [u, w, 0.022, 0.022, 0.5 * Y]], 8);
    f.pipe("grip", [[u - 0.07, w - r * 0.99, y - 0.06], [u - 0.07, 0.015, y - 0.045], [u + 0.07, 0.015, y - 0.045], [u + 0.07, w - r * 0.99, y - 0.06]], 0.013, 6); f.pipe("b", [[u - r * 0.8, w - r * 0.55, y - 0.02], [u - r * 0.9, w - r * 0.7, y - 0.03], [u - r * 0.9, w + r * 0.1, y - 0.06]], 0.006, 4);
  }),
  wickerSofa: wickerSeat,
  wickerArmchair: wickerSeat,
  /* Low garden table of the same weave: two closed sides, a thick shelf between them and a sheet of glass on top. */
  wickerTable: model((f, b, d, h) => {
    const t = min(0.08, b * 0.1), y0 = 0.04, g = 0.008, top = h - g, low = h * 0.2, high = h * 0.46, lines = (from, to, draw) => N(max(1, floor((to - from) / 0.05)), (k) => draw(from + (k + 0.5) * 0.05));
    for (const u of [0, b - t]) { f.box("a", u, u + t, 0.002, d - 0.002, y0, top); for (const w of [0.01, d - 0.05]) f.box("a", u + t / 2 - 0.02, u + t / 2 + 0.02, w, w + 0.04, 0, y0); }
    f.box("a", t, b - t, 0.01, d - 0.01, low, high); f.box("a", t, b - t, 0.01, 0.03, top - 0.03, top); f.box("a", t, b - t, d - 0.03, d - 0.01, top - 0.03, top); f.box("glass", 0.004, b - 0.004, 0.004, d - 0.004, top, h);
    for (const w of [0, d]) f.sheet("b", [...lines(low, high, (y) => [[t, w ? d - 0.008 : 0.008, y - 0.006], [b - t, w ? d - 0.008 : 0.008, y - 0.006], [b - t, w ? d - 0.008 : 0.008, y + 0.006], [t, w ? d - 0.008 : 0.008, y + 0.006]]), ...[0, b - t].flatMap((u) => lines(y0, top, (y) => [[u + 0.006, w, y - 0.006], [u + t - 0.006, w, y - 0.006], [u + t - 0.006, w, y + 0.006], [u + 0.006, w, y + 0.006]]))], [w ? 1 : 0]);
    for (const [u, side] of [[-0.001, 0], [b + 0.001, 1]]) f.sheet("b", lines(y0, top, (y) => [[u, 0.01, y - 0.006], [u, d - 0.01, y - 0.006], [u, d - 0.01, y + 0.006], [u, 0.01, y + 0.006]]), [side]);
  }),
});

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  quiltedHammock: {"group":"Outdoor","m":[330,125,119],"f":["#6a6373","#50525b"],"modeKey":"floor","template":"quiltedHammock","pal":{"trim":"#2f3033","metal":"#9aa0a8","red":"#8a2a30"}},
  roundSpaCover: {"group":"Outdoor","m":[186,186,74],"f":["#4a4c52","#2f3033"],"modeKey":"floor","template":"roundSpaCover"},
  kidsPicnicTable: {"group":"Outdoor","m":[90,104,50],"f":["#fdfbf6","#f2f2ed"],"modeKey":"floor","template":"kidsPicnicTable"},
  plankGardenTable: {"group":"Outdoor","m":[180,90,74],"f":["#5c4232","#9aa0a8"],"modeKey":"floor","template":"plankGardenTable"},
  gasPrepTable: {"group":"Outdoor","m":[80,50,85],"f":["#2f3033","#9aa0a8"],"modeKey":"floor","template":"gasPrepTable","pal":{"bottle":"#dfe1da","valve":"#8a2a30"}},
  crossBracedDoor: {"group":"Outdoor","m":[100,8,205],"f":["#8a3b34","#fdfbf6"],"modeKey":"floor","template":"crossBracedDoor"},
  lyingBoardCladding: {"group":"Outdoor","m":[411,1.5,170],"f":["#8a3b34","#a3a39d"],"modeKey":"floor","template":"lyingBoardCladding"},
  lyingSlatScreen: {"group":"Outdoor","m":[324,7,190],"f":["#b88c60","#b88c60"],"modeKey":"floor","template":"lyingSlatScreen"},
  entrancePorch: {"group":"Outdoor","m":[270.4,214,279],"f":["#fdfbf6","#8f8b84"],"modeKey":"floor","template":"entrancePorch","pal":{"step":"#c8c5bc"}},
  sheetPatioRoof: {"group":"Outdoor","m":[435,320,269],"f":["#fdfbf6","#cfd6da"],"modeKey":"floor","carries":"roof","template":"sheetPatioRoof","pal":{"metal":"#9aa0a8"}},
  pitchedShed: {"group":"Outdoor","m":[442,300,254],"f":["#8a3b34","#fdfbf6"],"modeKey":"floor","carries":"roof","template":"pitchedShed","pal":{"roof":"#6c707b"}},
  porchPlayhouse: {"group":"Outdoor","m":[304.2,389.6,232],"f":["#8a3b34","#3a3d42"],"modeKey":"floor","template":"porchPlayhouse","pal":{"trim":"#fdfbf6","deck":"#b88c60","door":"#6393d4","glass":"#9ccbea"}},
  sortingBin: {"group":"Outdoor","m":[82,106,110],"f":["#4a6650","#2f3033"],"modeKey":"floor","template":"sortingBin","pal":{"wheel":"#2a2b30","label1":"#cca87d","label2":"#54a854","paper":"#f2f2ed"}},
  climbingTrellis: {"group":"Outdoor","m":[499,17,240],"f":["#5a4a3a","#6d7075"],"modeKey":"floor","template":"climbingTrellis","pal":{"leaf":"#6b7540"}},
  grassPlanter: {"group":"Outdoor","m":[446,35,90],"f":["#6d7075","#7d8f55"],"modeKey":"floor","template":"grassPlanter","pal":{"soil":"#4a382a","plume":"#c7a97f"}},
  slopedWoodStore: {"group":"Outdoor","m":[279,109.6,170],"f":["#8a6a48","#3a3d42"],"modeKey":"floor","carries":"roof","template":"slopedWoodStore","pal":{"log":"#43342a","cut":"#c79c69","cut2":"#a27d54","cut3":"#7a6652"}},
  foldedParasol: {"group":"Outdoor","m":[90,90,240],"f":["#4d5056","#d8d2c4"],"modeKey":"floor","template":"foldedParasol"},
  concretePlanter: {"group":"Outdoor","m":[86,110,63],"f":["#a9a69f","#4a3b2e"],"modeKey":"floor","template":"concretePlanter"},
  ropeLoungeSeat: {"group":"Outdoor","m":[180,80,81],"f":["#3a3d42","#b9b5aa"],"modeKey":"floor","template":"ropeLoungeSeat","pal":{"arm":"#b88c60"}},
  bandedBowlChair: {"group":"Outdoor","m":[82,82,92],"f":["#3a3d42","#b9b5aa"],"modeKey":"floor","template":"bandedBowlChair"},
  squareTubeSofa: {"group":"Outdoor","m":[180,75,75],"f":["#3a3d42","#b9b5aa"],"modeKey":"floor","template":"squareTubeSofa"},
  wheeledPrepCart: {"group":"Outdoor","m":[92,57,82],"f":["#b9bdc2","#6d7075"],"modeKey":"floor","template":"wheeledPrepCart","pal":{"wheel":"#2a2b30","bottle":"#8d8983"}},
  coveredChimney: {"group":"Outdoor","m":[51,51,188],"f":["#50525b","#3a3d42"],"modeKey":"floor","mount":"roof","template":"coveredChimney"},
  roofVentPipe: {"group":"Outdoor","m":[20,20,45],"f":["#4d5056","#3a3d42"],"modeKey":"floor","mount":"roof","template":"roofVentPipe"},
  roofHatch: {"group":"Outdoor","m":[95,72,44.6],"f":["#2f3033","#4d5056"],"modeKey":"floor","mount":"roof","template":"roofHatch"},
  roofLadder: {"group":"Outdoor","m":[40,300,150],"f":["#4d5056","#8f959c"],"modeKey":"floor","mount":"roof","template":"roofLadder"},
  hoseReel: {"group":"Outdoor","m":[34,20,34],"f":["#2f3033","#4a6650"],"modeKey":"floor","mount":"wall","up":90,"template":"hoseReel","pal":{"stop":"#8a4a4e"}},
  suvCar: {"group":"Outdoor","m":[463,198,175],"f":["#4a4e55","#1f2023"],"modeKey":"floor","template":"suvCar","pal":{"pane":"#26303a","head":"#e8ebee","tail":"#8f2a2a","rim":"#aeb3b9"},"linking":"device_tracker"},
  solarRoofPanels: {"group":"Outdoor","m":[460,320,170],"f":["#23262b","#16202e"],"modeKey":"floor","mount":"roof","template":"solarRoofPanels","pal":{"line":"#4a5a70","rail":"#a9aeb4"}},
  solarGroundPanels: {"group":"Outdoor","m":[460,312,256],"f":["#a9aeb4","#16202e"],"modeKey":"floor","template":"solarGroundPanels","pal":{"line":"#4a5a70","rail":"#8a9097"}},
  evCharger: {"group":"Outdoor","m":[36,16,70],"f":["#f0f1f2","#2f3338"],"modeKey":"floor","mount":"wall","up":90,"template":"evCharger","pal":{"cable":"#26292d","led":"#6fc6d8"},"linking":["binary_sensor","sensor"]},
  heatPumpOutdoorUnit: {"group":"Outdoor","m":[79,28.5,55],"f":["#ecebe6","#8b9096"],"linking":["climate","water_heater","binary_sensor","sensor"],"modeKey":"floor","template":"heatPumpOutdoorUnit","pal":{"dark":"#2b2e32","guard":"#c9ccd0","copper":"#b98a5e"}},
  electricityMeterCabinet: {"group":"Outdoor","m":[58.5,22,81],"f":["#f1efe6","#8b9096"],"modeKey":"floor","mount":"wall","up":100,"template":"electricityMeterCabinet","pal":{"dark":"#33373c"}},
  awningOpen: {"group":"Outdoor","m":[400,300,95],"f":["#d9cdb4","#e9e9e6"],"modeKey":"floor","mount":"wall","up":180,"template":"awningOpen","pal":{"seam":"#c2b598"},"linking":"cover"},
  awningClosed: {"group":"Outdoor","m":[400,27,15.5],"f":["#d9cdb4","#e9e9e6"],"modeKey":"floor","mount":"wall","up":260,"template":"awningClosed","linking":"cover"},
  externalBlind: {"group":"Outdoor","m":[120,14,160],"f":["#b9bdc1","#5a5f66"],"modeKey":"floor","mount":"wall","up":60,"template":"externalBlind","linking":"cover"},
  greenhouse: {"group":"Outdoor","m":[193,319,196],"f":["#cfe6e4","#8f9a96"],"modeKey":"floor","seasons":true,"pal":{"snow":"#f4f8fd"},"template":"greenhouse"},
  gardenSlide: {"group":"Outdoor","m":[272,60,156],"f":["#2f8f6b","#b88c60"],"modeKey":"floor","template":"gardenSlide"},
  flagpole: {"group":"Outdoor","m":[35,35,800],"f":["#f7f7f4","#2f5fa8"],"modeKey":"floor","pal":{"base":"#9b9c98","knob":"#c9a24a","metal":"#8b9197","cord":"#dcdcd6"},"template":"flagpole"},
  rotaryDryer: {"group":"Outdoor","m":[290,290,192.5],"f":["#b3b9be","#3d4247"],"modeKey":"floor","pal":{"line":"#7fa08a"},"template":"rotaryDryer"},
  barrelSauna: {"group":"Outdoor","m":[220,240,220],"f":["#c08d5a","#5b4330"],"modeKey":"floor","place":"outdoor","pal":{"seam":"#ab7947","roof":"#3b3d41","pane":"#3c4a4f","metal":"#a9afb4"},"template":"barrelSauna"},
  tripodKettleGrill: {"group":"Outdoor","m":[57,63.5,100],"f":["#1d1e20","#b4b9bd"],"modeKey":"floor","pal":{"grip":"#2b2c2f"},"template":"tripodKettleGrill"},
  wickerSofa: {"group":"Outdoor","m":[170,75,78],"f":["#2f3033","#45474c"],"modeKey":"floor","template":"wickerSofa"},
  wickerArmchair: {"group":"Outdoor","m":[70,72,78],"f":["#2f3033","#45474c"],"modeKey":"floor","template":"wickerArmchair"},
  wickerTable: {"group":"Outdoor","m":[95,52,40],"f":["#2f3033","#45474c"],"modeKey":"floor","template":"wickerTable"},
};
