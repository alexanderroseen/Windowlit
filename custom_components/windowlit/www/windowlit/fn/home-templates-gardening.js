/* Catalogue drawings: gates, garden tools and what stands in a garden. */
import { N, model, ref, disc, wheel } from "./home-templates-base.js";
import { lane } from "./home-templates-lane.js";

const { PI, sin, cos, min, max, round } = Math;

/* One leaf of a gate between u1 and u2. The boards, the rails and the height above the ground are those of the model Fence, so that a gate goes on where a fence ends. side = where its hinges are. */
const leaf = (f, d, h, u1, u2, side) => {
  const t = d / 3, n = max(3, round((u2 - u1) / 0.13)), s = (u2 - u1) / n, y1 = h * 0.22, y2 = h * 0.75, r = min(0.07, h * 0.1), k = 0.035, [p, q] = side === "left" ? [u1 + 0.05, u2 - 0.05] : [u2 - 0.05, u1 + 0.05];
  for (const v of N(n, (v) => u1 + (v + 0.5) * s)) f.box("a", v - s * 0.35, v + s * 0.35, 0, t, h * 0.06, h);
  for (const y of [y1, y2]) f.box("b", u1 + 0.01, u2 - 0.01, t, 2 * t, y, y + r);
  f.loft("b", [t, 2 * t].map((w) => [[p, w, y1 + r], [p, w, y1 + r + 2 * k], [q, w, y2], [q, w, y2 - 2 * k]]));
};
const hinges = (f, d, h, u, e) => { for (const y of [0.22, 0.75]) f.box("metal", min(u, u + e * 0.3), max(u, u + e * 0.3), d * 0.66, d * 0.66 + 0.006, h * y + 0.02, h * y + 0.05); };
const logs = (f, u, w, y, l, r, n) => { for (const k of N(n, (k) => k)) { const g = PI * k / n + 0.3, x = l * cos(g) / 2, z = l * sin(g) / 2, v = y + r + r * 1.1 * k; f.pipe("log", [[u - x, w - z, v], [u + x, w + z, v + r * 0.5]], r, 7); } };

export const drawings = () => ({
  /* Garden gate in the same boards as the model Fence, between two posts of its own. */
  gardenGate: model((f, b, d, h) => {
    const p = min(0.09, b * 0.12); for (const u of [0, b - p]) f.box("b", u, u + p, 0, d, 0, h); f.part("left", () => { leaf(f, d, h, p + 0.008, b - p - 0.008, "left"); hinges(f, d, h, p, 1); f.box("metal", b - p - 0.1, b - p + 0.05, d * 0.66, d * 0.66 + 0.01, h * 0.75 + 0.02, h * 0.75 + 0.045); });
  }),
  /* Double gate for a driveway: two leaves that meet in the middle, with a bolt down into the ground. */
  doubleGate: model((f, b, d, h) => {
    const p = min(0.1, b * 0.06), m = b / 2, w = d * 0.66; for (const u of [0, b - p]) f.box("b", u, u + p, 0, d, 0, h); f.part("left", () => leaf(f, d, h, p + 0.008, m - 0.006, "left")); leaf(f, d, h, m + 0.006, b - p - 0.008, "right");
    hinges(f, d, h, p, 0.25); hinges(f, d, h, b - p, -0.25); f.box("metal", m - 0.02, m + 0.12, w, w + 0.01, h * 0.75 + 0.02, h * 0.75 + 0.045); f.pipe("metal", [[m + 0.05, w + 0.012, 0], [m + 0.05, w + 0.012, h * 0.4], [m + 0.09, w + 0.012, h * 0.4]], 0.007, 5);
  }),
  /* Wheelbarrow with the wheel to the left: a deep tray, a bent frame of pipe and two grips. */
  wheelbarrow: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 140, 60, 64), r = 0.013, y = 0.19 * h / 0.64, W = min(y, b * 0.14); f.pipe("tyre", N(16, (k) => [W + (W - 0.035) * cos(PI * k / 8), d / 2, y + (y - 0.035) * sin(PI * k / 8)]), 0.035, 6, true); disc(f, "rim", W, d / 2 - 0.02, d / 2 + 0.02, y, y - 0.055, 12); disc(f, "b", W, d / 2 - 0.05, d / 2 + 0.05, y, 0.018, 8);
    const T = [[23, 4, 64], [100, 1, 57], [100, 59, 57], [23, 56, 64]], G = [[46, 15, 32], [88, 14, 32], [88, 46, 32], [46, 45, 32]]; R.sheet("a", [G, ...N(4, (k) => [T[k], T[(k + 1) % 4], G[(k + 1) % 4], G[k]])]); R.pipe("a", T.map(([u, w, v]) => [u, min(58.8, max(1.2, w)), v - 1]), 0.011, 5, true);
    for (const e of [-1, 1]) { const w = (v) => 30 + e * v; R.pipe("b", [[19, w(5), 19], [40, w(10), 29.5], [88, w(15), 31], [112, w(22), 44], [126, w(24), 51]], r, 6); R.pipe("tyre", [[124, w(23.8), 50], [139.6, w(25), 57.5]], 0.018, 6); R.pipe("b", [[72, w(13), 30], [82, w(18), 1.3], [97, w(18), 1.3], [101, w(18.5), 38]], r, 6); R.pipe("b", [[42, w(10), 29], [27, w(13), 47]], 0.009, 5); }
    R.pipe("b", [[82, 12, 2], [82, 48, 2]], 0.008, 5);
  }),
  /* Garden tractor: a bonnet, large wheels at the back, a seat, a steering wheel and a deck with the chute on its right side. */
  rideOnMower: model((f, b, d, h) => {
    const Q = 0.19, R = 0.25, A = 0.3, B = 1.34, c = 0.084, t = lane(f, b, d, h, [1.665, 1.127, 1.1], [A, B]);
    for (const e of [-1, 1]) { t.ring("b", A, c + e * 0.36, Q, 0.065, 12, 4); t.disc("rim", A, c + e * 0.36 - 0.045, c + e * 0.36 + 0.045, Q, 0.085, 10); t.ring("b", B, c + e * 0.355, R, 0.09, 14, 5); t.disc("rim", B, c + e * 0.355 - 0.075, c + e * 0.355 + 0.075, R, 0.11, 12); }
    t.pipe("b", [[A, c - 0.34, Q], [A, c + 0.34, Q]], 0.022, 5); t.hull("dark", [[0.2, 0.16, 0.22, 0.4], [1.5, 0.17, 0.22, 0.4]], c, 0.15);
    t.hull("a", [[0.015, 0.17, 0.4, 0.6], [0.06, 0.23, 0.35, 0.68], [0.3, 0.255, 0.35, 0.74], [0.66, 0.26, 0.36, 0.79], [0.72, 0.24, 0.36, 0.78]], c, 0.22); t.box("dark", 0, 0.03, c - 0.14, c + 0.14, 0.42, 0.52); for (const e of [-1, 1]) t.box("light", 0.018, 0.045, c + e * 0.14 - 0.05, c + e * 0.14 + 0.05, 0.545, 0.6); t.box("b", 0, 0.05, c - 0.24, c + 0.24, 0.26, 0.33);
    t.hull("dark", [[0.68, 0.2, 0.36, 0.84], [0.8, 0.17, 0.36, 0.86]], c, 0.12); t.pipe("dark", [[0.76, c, 0.82], [0.9, c, 0.96]], 0.024, 6); t.pipe("dark", N(16, (k) => { const g = PI * k / 8; return [0.9 - 0.135 * sin(g), c + 0.18 * cos(g), 0.965 + 0.1 * sin(g)]; }), 0.014, 4, true); t.box("dark", 0.87, 0.92, c - 0.17, c + 0.17, 0.955, 0.975);
    t.box("a", 0.7, 1.16, c - 0.43, c + 0.43, 0.3, 0.33); t.hull("a", [[1.06, 0.26, 0.33, 0.52], [1.14, 0.43, 0.42, 0.6], [1.34, 0.45, 0.5, 0.62], [1.56, 0.43, 0.42, 0.6], [1.655, 0.3, 0.34, 0.54]], c, 0.25);
    t.hull("dark", [[1.05, 0.19, 0.63, 0.7], [1.12, 0.23, 0.62, 0.74], [1.4, 0.22, 0.62, 0.73], [1.44, 0.18, 0.62, 0.72]], c); t.hull("dark", [[1.37, 0.2, 0.68, 1.04], [1.43, 0.21, 0.68, 1.1], [1.49, 0.16, 0.72, 1.07]], c); t.box("b", 1.6, 1.665, c - 0.05, c + 0.05, 0.27, 0.3);
    t.hull("b", [[0.5, 0.3, 0.08, 0.2], [0.6, 0.46, 0.07, 0.25], [0.98, 0.4795, 0.07, 0.25], [1.08, 0.36, 0.08, 0.2]], c); t.hull("b", [[0.66, 0.09, 0.07, 0.22], [0.94, 0.09, 0.07, 0.22]], -0.4735, 0.1); for (const e of [0.68, 0.92]) t.disc("rim", e, c + 0.3, c + 0.36, 0.26, 0.04, 8);
  }),
  /* Pressure washer on two wheels: a body, a pull handle, a hose on a reel and a lance at the side. */
  pressureWasher: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 41.7, 34.6, 66.8), U = b / 41.7, V = d / 34.6, Y = h / 66.8; f.plump("a", 7 * U, 34.7 * U, 5 * V, 27 * V, 4 * Y, 44 * Y, 0.05); f.plump("b", 9 * U, 32.7 * U, 3 * V, 26 * V, 1 * Y, 13 * Y, 0.03); f.plump("b", 10 * U, 31.7 * U, 8 * V, 27 * V, 42 * Y, 49 * Y, 0.02);
    for (const u of [2.5, 34.2]) { wheel(f, "b", u * U, (u + 5) * U, 25.6 * V, 9 * Y, 9 * V, 9 * Y, 16); wheel(f, "metal", (u < 9 ? 2 : 34) * U, (u < 9 ? 7 : 39.7) * U, 25.6 * V, 9 * Y, 4.5 * V, 4.5 * Y, 10); }
    R.pipe("metal", [[11, 27, 40], [11, 29, 60], [13.5, 29.4, 65.6], [28.2, 29.4, 65.6], [30.7, 29, 60], [30.7, 27, 40]], 0.011, 6); R.pipe("b", [[14, 29.4, 65.6], [27.7, 29.4, 65.6]], 0.0125, 6);
    disc(f, "b", 20.85 * U, 0, 0.008, 28 * Y, 0.095 * Y, 18); disc(f, "b", 20.85 * U, 0.045, 0.055, 28 * Y, 0.095 * Y, 18); for (const w of [0.016, 0.034]) f.pipe("hose", N(18, (k) => [(20.85 + 7.6 * cos(PI * k / 9)) * U, w, (28 + 7.6 * sin(PI * k / 9)) * Y]), 0.009, 5, true); f.box("metal", 19.6 * U, 22.1 * U, 0, 0.012, 21 * Y, 35 * Y);
    R.pipe("b", [[39, 15, 8], [39, 15, 52]], 0.009, 6); R.pipe("metal", [[39, 15, 10], [39, 15, 38]], 0.0105, 6); f.box("b", 37.2 * U, 40.8 * U, 11 * V, 16.5 * V, 47 * Y, 58 * Y); f.box("b", 34 * U, 39.5 * U, 13.5 * V, 16.5 * V, 18 * Y, 20 * Y); f.box("b", 34 * U, 39.5 * U, 13.5 * V, 16.5 * V, 40 * Y, 42 * Y);
    R.pipe("metal", [[41.2, 11, 57], [40.9, 10, 50]], 0.004, 4); f.box("light", 18 * U, 23.7 * U, 7 * V, 8.1 * V, 45 * Y, 47 * Y);
  }),
  /* Lawn sprinkler that swings from side to side: a bent pipe with a row of nozzles between two feet. */
  lawnSprinkler: model((f, b, d, h) => {
    const m = d / 2, y = h * 0.52; for (const u of [0, b - 0.03]) { f.soft("a", u, u + 0.03, 0, d, 0, h * 0.24, 0.008); f.loft("a", [u + 0.004, u + 0.026].map((v) => [[v, m - 0.035, h * 0.2], [v, m + 0.035, h * 0.2], [v, m + 0.02, h * 0.74], [v, m - 0.02, h * 0.74]])); }
    for (const w of [d * 0.12, d * 0.88]) f.pipe("b", [[0.015, w, 0.012], [b - 0.015, w, 0.012]], 0.007, 6); const p = (k) => [0.05 + (b - 0.12) * k, m, y + (h - 0.014 - y) * sin(PI * k)]; f.pipe("b", N(9, (k) => p(k / 8)), 0.013, 8);
    for (const k of N(13, (k) => 0.1 + 0.8 * k / 12)) { const [u, w, v] = p(k); f.rings("a", [[u, w, 0.004, 0.004, v + 0.008], [u, w, 0.004, 0.004, min(h, v + 0.017)]], 6); }
    f.rings("a", [[b - 0.055, m, 0.028, 0.03, h * 0.24], [b - 0.055, m, 0.028, 0.03, h * 0.86]], 12); f.pipe("a", [[b - 0.055, m, h * 0.4], [b - 0.055, d * 0.93, h * 0.3]], 0.011, 8);
  }),
  /* Fire bowl of steel on three legs, with wood in it. */
  fireBowl: model((f, b, d, h) => {
    const u = b / 2, w = d / 2, P = [[0.12, 0.38], [0.6, 0.48], [0.88, 0.7], [0.99, 0.96], [1, 1], [0.965, 1], [0.94, 0.94], [0.84, 0.74], [0.56, 0.54], [0.1, 0.45]]; f.rings("a", P.map(([r, y]) => [u, w, r * u, r * w, y * h]), 28);
    for (const k of [0, 1, 2]) { const g = PI * (0.5 + 2 * k / 3), at = (r, y) => [u + r * u * cos(g), w + r * w * sin(g), y * h]; f.pipe("b", [at(0.6, 0.48), at(0.68, 0.03)], 0.014, 6); f.rings("b", [[...at(0.68, 0).slice(0, 2), 0.03, 0.03, 0], [...at(0.68, 0).slice(0, 2), 0.03, 0.03, 0.008]], 8); }
    for (const e of [-1, 1]) f.pipe("b", [[u + e * u * 0.94, w - 0.06, h * 0.86], [u + e * (u - 0.008), w - 0.05, h * 0.9], [u + e * (u - 0.008), w + 0.05, h * 0.9], [u + e * u * 0.94, w + 0.06, h * 0.86]], 0.006, 5);
    f.rings("ash", [[u, w, u * 0.72, w * 0.72, h * 0.62], [u, w, u * 0.5, w * 0.5, h * 0.67]], 16); logs(f, u, w, h * 0.62, min(b, d) * 0.52, 0.03, 2);
  }),
  /* Fire basket: upright bars that lean outwards, three hoops and a plate for the ash. */
  fireBasket: model((f, b, d, h) => {
    const u = b / 2, w = d / 2, n = 14, y1 = h * 0.24, R = (y) => 0.7 + 0.3 * max(0, (y - y1) / (h - y1)), hoop = (y, r) => f.pipe("a", N(20, (k) => [u + (u * R(y) - r) * cos(PI * k / 10), w + (w * R(y) - r) * sin(PI * k / 10), y]), r, 5, true); hoop(h - 0.009, 0.009); hoop(h * 0.62, 0.007); hoop(y1, 0.009);
    for (const k of N(n, (k) => 2 * PI * k / n)) f.pipe("a", [y1, h - 0.006].map((y) => [u + (u * R(y) - 0.009) * cos(k), w + (w * R(y) - 0.009) * sin(k), y]), 0.006, 4); f.rings("b", [[u, w, u * 0.7, w * 0.7, y1 - 0.004], [u, w, u * 0.7, w * 0.7, y1 + 0.006]], 18);
    for (const k of [0, 1, 2]) { const g = PI * (0.5 + 2 * k / 3); f.pipe("a", [[u + u * 0.62 * cos(g), w + w * 0.62 * sin(g), y1], [u + u * 0.8 * cos(g), w + w * 0.8 * sin(g), 0.006]], 0.009, 5); } f.rings("b", [[u, w, u * 0.72, w * 0.72, h * 0.04], [u, w, u * 0.8, w * 0.8, h * 0.07], [u, w, u * 0.78, w * 0.78, h * 0.07], [u, w, u * 0.7, w * 0.7, h * 0.05]], 18);
    for (const g of N(3, (g) => 2 * PI * g / 3 + 0.5)) f.pipe("log", [[u + u * 0.42 * cos(g), w + w * 0.42 * sin(g), y1 + 0.02], [u - u * 0.3 * cos(g), w - w * 0.3 * sin(g), h * 0.93]], 0.034, 7); logs(f, u, w, y1 + 0.006, min(b, d) * 0.55, 0.03, 2);
  }),
  /* Shower for the garden: a pipe from a floor of wooden slats, bent over at the top, with a mixer and a tap for the feet. */
  outdoorShower: model((f, b, d, h) => {
    const m = b / 2, w = d - 0.09, n = max(3, round(d / 0.1)), s = d / n; for (const u of [0.02, b - 0.07]) f.box("b", u, u + 0.05, 0.01, d - 0.01, 0, 0.022); for (const k of N(n, (k) => k * s)) f.box("b", 0, b, k + 0.004, k + s - 0.004, 0.022, 0.045);
    const q = max(0.12, w - min(0.36, d * 0.6)), r = 0.021, y = h - r, t = min(0.12, h * 0.06); f.rings("a", [[m, w, 0.055, 0.055, 0.045], [m, w, 0.055, 0.055, 0.057]], 14); f.pipe("a", [[m, w, 0.05], [m, w, y - t], [m, w - t * 0.3, y - t * 0.3], [m, w - t, y], [m, q, y], [m, q, y - 0.03]], r, 10); f.rings("a", [[m, q, 0.02, 0.02, y - 0.02], [m, q, 0.1, 0.1, y - 0.055], [m, q, 0.1, 0.1, y - 0.07]], 18); f.rings("dark", [[m, q, 0.088, 0.088, y - 0.073], [m, q, 0.088, 0.088, y - 0.07]], 18);
    const c = min(1.08, h * 0.5); f.box("a", m - 0.035, m + 0.035, w - 0.05, w, c - 0.05, c + 0.05); f.pipe("a", [[m, w - 0.05, c], [m, w - 0.075, c], [m + 0.002, w - 0.095, c + 0.09]], 0.009, 6); f.pipe("a", [[m, w, 0.38], [m, w - 0.12, 0.38], [m, w - 0.13, 0.35]], 0.012, 6); f.box("a", m + 0.018, m + 0.05, w - 0.012, w + 0.012, 0.37, 0.39);
  }),
  /* Garden pond: water inside a ring of stones, and a few water lilies. The ground has no hole, so the water lies just above the grass. */
  gardenPond: model((f, b, d, h) => {
    const n = 26, raw = N(n, (k) => { const g = 2 * PI * k / n, r = 1 - 0.27 * Math.exp(-(((g - 1.45) / 0.62) ** 2)) + 0.05 * sin(2 * g); return [r * cos(g), -r * sin(g)]; }), lim = [0, 1].map((i) => [min(...raw.map((p) => p[i])), max(...raw.map((p) => p[i]))]), s = min(0.13, b / 9, d / 7), at = raw.map((p) => p.map((v, i) => s + ([b, d][i] - 2 * s) * (v - lim[i][0]) / (lim[i][1] - lim[i][0]))), c = [b * 0.5, d * 0.56], y = h * 0.55;
    f.sheet("b", at.map((p, k) => { const q = at[(k + 1) % n]; return [[...c, y], [...p, y], [...q, y]]; }), [0]);
    at.forEach(([u, w], k) => { const g = 0.86 + 0.14 * sin(k * 2.4), z = k % 5 ? h * (0.72 + 0.2 * sin(k * 1.7)) : h, r = s * (k % 2 ? 1 : 0.94), e = k % 3 === 1 ? "stone" : "a", l = [[r, 0], [r, z * 0.5], [r * 0.62, z]]; f.rings(e, l.map(([q, v]) => [min(b - r, max(r, u)), min(d - r, max(r, w)), q, q * (at.some(([, x]) => x === w && (w <= s + 1e-6 || w >= d - s - 1e-6)) ? 1 : g), v]), 7); });
    for (const [u, w, r, q] of [[0.3, 0.55, 0.1, 0.4], [0.37, 0.68, 0.075, 2.1], [0.66, 0.6, 0.095, 4], [0.24, 0.68, 0.06, 5.2], [0.72, 0.71, 0.065, 1]]) { const k = min(1, b / 2.4), i = [u * b, w * d]; f.sheet("leaf", [[...N(11, (j) => [i[0] + r * k * cos(q + 0.3 + j * 0.57), i[1] + r * k * sin(q + 0.3 + j * 0.57), y + 0.005]), [...i, y + 0.005]]], [0]); }
    for (const [u, w] of [[0.3, 0.55], [0.66, 0.6]]) f.rings("flower", [[u * b, w * d, 0.012, 0.012, y + 0.005], [u * b, w * d, 0.035, 0.035, y + 0.028], [u * b, w * d, 0.008, 0.008, y + 0.03]], 7);
  }),
  /* Fountain with three bowls on a column, water in each of them. */
  gardenFountain: model((f, b, d, h) => {
    const u = b / 2, w = d / 2, ring = (c, l, n = 16) => f.rings(c, l.map(([r, y]) => [u, w, r * u, r * w, y * h]), n), bowl = (r, y, t) => { ring("a", [[0.16, y - t], [r * 0.6, y - t * 0.62], [r * 0.93, y - t * 0.2], [r, y - t * 0.12], [r, y], [r * 0.92, y], [r * 0.84, y - t * 0.24], [0.1, y - t * 0.3]]); ring("b", [[r * 0.89, y - t * 0.14], [r * 0.89, y - t * 0.08]]); };
    ring("a", [[0.62, 0], [0.62, 0.035], [0.46, 0.05], [0.3, 0.1], [0.24, 0.17], [0.3, 0.24]]); bowl(1, 0.4, 0.19); ring("a", [[0.3, 0.34], [0.26, 0.39], [0.15, 0.44], [0.18, 0.52], [0.2, 0.6]], 12); bowl(0.65, 0.68, 0.13); ring("a", [[0.2, 0.64], [0.1, 0.7], [0.13, 0.78], [0.14, 0.83]], 12); bowl(0.42, 0.875, 0.09); ring("a", [[0.11, 0.85], [0.06, 0.9], [0.11, 0.94], [0.1, 0.965], [0.02, 1]], 10);
  }),
  /* Hanging chair: a basket of ribs open to the front, a cushion, and a stand that bends over it from behind. */
  hangingChair: model((f, b, d, h) => {
    const m = b / 2, c = d * 0.45, r = 0.022, top = h - r, w = d - 0.08; f.pipe("b", N(20, (k) => [m + (m - r) * cos(PI * k / 10), d / 2 + (d / 2 - r) * sin(PI * k / 10), r]), r, 5, true); f.pipe("b", [[m, r, r], [m, d - r, r]], r, 6); f.pipe("b", [[m, w, r], [m, d - 0.045, h * 0.4], [m, d - 0.05, h * 0.72], [m, d * 0.84, h * 0.9], [m, d * 0.68, h * 0.975], [m, d * 0.55, top], [m, c, top - 0.02]], 0.027, 7);
    f.pipe("b", [[m, c, top - 0.02], [m, c, h * 0.865]], 0.008, 5); const y1 = h * 0.17, y2 = h * 0.87, y0 = (y1 + y2) / 2, H = (y2 - y1) / 2, X = b * 0.43, Z = d * 0.36, at = (g, a) => { const s = cos(a) ** 0.8; return [m + X * s * cos(g), c + Z * s * sin(g), y0 + H * sin(a)]; };
    const L = PI / 2 * 0.98; for (const g of N(11, (k) => -0.35 + (PI + 0.7) * k / 10)) f.pipe("a", N(8, (k) => at(g, -L + 2 * L * k / 7)), 0.007, 3); f.pipe("a", [...N(9, (k) => at(-0.35, -L + 2 * L * k / 8)), ...N(9, (k) => at(PI + 0.35, L - 2 * L * k / 8))], 0.015, 5, true);
    for (const a of [-1.15, -0.85, -0.55, -0.2, 0.15, 0.5, 0.85]) f.sheet("a", N(12, (k) => { const [p, q] = [k, k + 1].map((j) => at(-0.35 + (PI + 0.7) * j / 12, a)); return [p, q, [...q.slice(0, 2), q[2] + 0.02], [...p.slice(0, 2), p[2] + 0.02]]; }), [0]);
    const s = y0 - H * 0.52; f.plump("cushion", m - X * 0.72, m + X * 0.72, c - Z * 0.5, c + Z * 0.72, s, s + 0.13, 0.055); f.plump("cushion", m - X * 0.62, m + X * 0.62, c + Z * 0.42, c + Z * 0.84, s + 0.1, s + 0.6 * h / 1.97, 0.06);
  }),
  /* Extension ladder that leans on a wall behind it: two sections that slide on each other, and a bar on the ground. */
  extensionLadder: model((f, b, d, h) => {
    const L = Math.hypot(d, h), W = min(0.41, b), t = 0.055, [dw, dy] = [d / L, h / L], a = b / 2 - W / 2, e = b / 2 + W / 2, y0 = 0.04, P = (u, s, o) => [u, min(d, max(0, s * dw + o * dy)), max(0, s * dy - o * dw)], rail = (c, u, s1, s2, o) => f.loft(c, [s1, s2].map((s) => [P(u, s, o), P(u + 0.025, s, o), P(u + 0.025, s, o + t), P(u, s, o + t)]));
    const l1 = L * 0.63, s2 = L * 0.37, k = max(4, round(l1 / 0.28)), g = l1 / k; for (const [s, q, o, w] of [[0.02, l1, 0, 0], [s2, L, t + 0.006, 0.028]]) { for (const u of [a + w, e - 0.025 - w]) rail("a", u, s, q, o); for (const j of N(k, (j) => s + (j + 0.6) * g).filter((v) => v < q - 0.05)) f.pipe("rung", [P(a + w + 0.02, j, o + t / 2), P(e - w - 0.02, j, o + t / 2)], 0.014, 5); }
    f.box("b", 0.003, b - 0.003, 0.003, 0.055, 0, y0); for (const u of [0, b - 0.06]) f.box("grip", u, u + 0.06, 0, 0.06, 0, y0 + 0.004); for (const u of [a - 0.004, e - 0.024]) f.box("b", u, u + 0.028, 0, 0.05, 0.02, 0.16); for (const u of [a + 0.028, e - 0.053]) f.loft("grip", [L - 0.07, L].map((s) => [P(u - 0.003, s, t), P(u + 0.028, s, t), P(u + 0.028, s, 2 * t + 0.012), P(u - 0.003, s, 2 * t + 0.012)]));
  }),
});

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  gardenGate: {"group":"Outdoor","m":[100,8,110],"f":["#e9e6dd","#d6d2c6"],"modeKey":"floor","linking":"binary_sensor","pal":{"metal":"#3a3c40"},"template":"gardenGate"},
  doubleGate: {"group":"Outdoor","m":[300,8,110],"f":["#e9e6dd","#d6d2c6"],"modeKey":"floor","linking":"binary_sensor","pal":{"metal":"#3a3c40"},"template":"doubleGate"},
  wheelbarrow: {"group":"Outdoor","m":[140,60,64],"f":["#4f6b4a","#8f959c"],"modeKey":"floor","pal":{"tyre":"#1d1e20","rim":"#c3c7cb"},"template":"wheelbarrow"},
  rideOnMower: {"group":"Outdoor","m":[166.5,112.7,110],"f":["#c4561f","#2a2c2f"],"modeKey":"floor","pal":{"dark":"#1d1e20","rim":"#d8d3c4","light":"#eef0f1"},"template":"rideOnMower"},
  pressureWasher: {"group":"Outdoor","m":[41.7,34.6,66.8],"f":["#d9b429","#26282b"],"modeKey":"floor","pal":{"metal":"#a9afb4","hose":"#3f4347","light":"#e6e8e9"},"template":"pressureWasher"},
  lawnSprinkler: {"group":"Outdoor","m":[58,21.5,8.5],"f":["#3f4a50","#8fa3ad"],"modeKey":"floor","linking":["valve","binary_sensor"],"template":"lawnSprinkler"},
  fireBowl: {"group":"Outdoor","m":[80,80,34],"f":["#4a3a33","#2b2c2f"],"modeKey":"floor","pal":{"log":"#6b4a31","ash":"#8a857e"},"template":"fireBowl"},
  fireBasket: {"group":"Outdoor","m":[42,42,60],"f":["#2b2c2f","#4a4d52"],"modeKey":"floor","pal":{"log":"#6b4a31"},"template":"fireBasket"},
  outdoorShower: {"group":"Outdoor","m":[50,50,220],"f":["#b9bec3","#a57f55"],"modeKey":"floor","pal":{"dark":"#6b7176"},"template":"outdoorShower"},
  gardenPond: {"group":"Outdoor","m":[240,140,15],"f":["#8f8c86","#4f7f8c"],"modeKey":"floor","pal":{"stone":"#a7a39b","leaf":"#4f7a45","flower":"#f2dfe6"},"template":"gardenPond"},
  gardenFountain: {"group":"Outdoor","m":[71,71,135],"f":["#b5b0a6","#7fb0c0"],"modeKey":"floor","template":"gardenFountain"},
  hangingChair: {"group":"Outdoor","m":[104,100,197],"f":["#a88b62","#3a3c40"],"modeKey":"floor","pal":{"cushion":"#e6e0d3"},"template":"hangingChair"},
  extensionLadder: {"group":"Outdoor","m":[120,103,383],"f":["#b4b9be","#8f959c"],"modeKey":"floor","pal":{"rung":"#c9cdd1","grip":"#26282b"},"template":"extensionLadder"},
};
