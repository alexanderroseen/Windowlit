/* Catalogue drawings: Christmas. The candles, the star and the lights on the tree are lamps, and only the colour "l" shines when they are connected. */
import { N, model, ref } from "./home-templates-base.js";

const { PI, sin, cos, min, max, round } = Math;

export const drawings = () => ({
  /* Advent candlestick: seven electric candles on a wooden arch, the highest in the middle. A wider one keeps seven, as they are sold. */
  adventCandlestick: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 37, 4, 30), top = (k) => 13.4 - 3.1 * Math.abs(k - 3), at = (k) => 2.2 + k * 32.6 / 6; R.B("a", 6, 31, 0, 4, 0, 2); R.B("a", 17.4, 19.6, 1.2, 2.8, 2, 11);
    for (const s of [0, 1]) R.loft("a", [1.1, 2.9].map((w) => [[s ? 37 : 0, w, 2.6], [s ? 34.4 : 2.6, w, 2.6], [18.5, w, 11.2], [18.5, w, 13.2]]));
    for (const k of N(7, (k) => k)) { const u = at(k), y = top(k); R.B("a", u - 1.4, u + 1.4, 0.7, 3.3, y - 0.8, y + 0.6); R.ring("b", u, 2, [[0.8, y + 0.6], [0.8, y + 12]], 5); R.ring("l", u, 2, [[0.5, y + 12], [0.95, y + 13.8], [0.2, y + 16.6]], 4); }
  }),
  /* Paper star with seven points that hangs in a window: the whole star shines, the cord and the hook do not. */
  adventStar: model((f, b, d, h) => {
    const r = min(b / 1.95, (h - 0.02) / 1.9), y = r * 0.9 + 0.001, u = b / 2, p = (k, q, w) => [u + q * sin(PI * k / 7), w, y + q * cos(PI * k / 7)], ring = N(14, (k) => p(k, k % 2 ? r * 0.44 : r, d / 2)), tri = (m) => N(14, (k) => [ring[k], ring[(k + 1) % 14], m]);
    f.sheet("a", tri([u, 0, y]), [0]); f.sheet("a", tri([u, d, y]), [1]); f.pipe("b", [[u, d / 2, y + r * 0.96], [u, d / 2, h - 0.012]], 0.0035, 6); f.rings("b", [[u, d / 2, 0.012, 0.012, y + r * 0.95], [u, d / 2, 0.009, 0.009, y + r + 0.012]], 8); f.box("b", u - 0.008, u + 0.008, d / 2 - 0.004, d, h - 0.014, h);
  }),
  /* Decorated Christmas tree in a stand: tiers of branches, baubles, small lights in a line round the tree and a star at the top. */
  christmasTree: model((f, b, d, h) => {
    const m = [b / 2, d / 2], foot = min(0.24, h * 0.14), star = min(0.2, h * 0.11), top = h - star * 0.72, n = min(7, max(5, round((top - foot) / 0.2))), wide = (y) => 0.06 + 0.94 * (1 - (y - foot) / (top - foot)), at = (a, k, y) => [m[0] + b / 2 * k * cos(a), m[1] - d / 2 * k * sin(a), y];
    f.rings("b", [[...m, b * 0.21, d * 0.21, 0], [...m, b * 0.2, d * 0.2, 0.02], [...m, b * 0.06, d * 0.06, 0.05], [...m, b * 0.05, d * 0.05, 0.12]], 16); f.rings("a", [[...m, 0.03, 0.03, 0.12], [...m, 0.025, 0.025, foot + 0.1]], 8);
    const step = (top - foot) / n; for (const k of N(n, (k) => k)) { const y = foot + k * step, r = wide(y), up = min(top, y + step * 1.55), e = k * 0.4, q = k === n - 1 ? 0.012 : wide(up) * 0.4; f.loft("a", [N(20, (j) => at(e + PI * j / 10, j % 2 ? r * 0.74 : r, y + (j % 2 ? step * 0.2 : 0))), N(20, (j) => at(e + PI * j / 10, q, up))]); }
    const ball = (c, p, r, s) => f.loft(c, [[0.6, -0.8], [1, 0], [0.6, 0.8]].map(([k, v]) => N(s, (j) => [p[0] + r * k * cos(2 * PI * j / s), p[1] + r * k * sin(2 * PI * j / s), p[2] + r * v]))), on = (t, turn, out) => { const y = foot + step * 0.35 + (top - foot) * 0.86 * t; return at(turn * 2 * PI, wide(y) * out, y); };
    for (const k of N(15, (k) => (k + 0.5) / 15)) ball("b", on(1 - Math.sqrt(1 - k * 0.94), k * 15 * 0.382, 0.89), 0.034, 6); for (const k of N(34, (k) => (k + 0.5) / 34)) { const p = on(1 - Math.sqrt(1 - k * 0.97), k * 5.5, 0.91); f.loft("l", [[0.011, -0.012], [0.009, 0.014]].map(([r, v]) => N(3, (j) => [p[0] + r * cos(2 * PI * j / 3), p[1] + r * sin(2 * PI * j / 3), p[2] + v]))); }
    const s = star / 2, c = h - s, tip = N(10, (k) => [m[0] + (k % 2 ? s * 0.45 : s) * sin(PI * k / 5), m[1], c + (k % 2 ? s * 0.45 : s) * cos(PI * k / 5)]); for (const [q, side] of [[-0.025, 0], [0.025, 1]]) f.sheet("l", N(10, (k) => [tip[k], tip[(k + 1) % 10], [m[0], m[1] + q, c]]), [side]);
  }),
});

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  adventCandlestick: {"group":"Lighting","m":[37,4,30],"f":["#b23a35","#f7f4ea"],"modeKey":"surface","linking":"light","template":"adventCandlestick"},
  adventStar: {"group":"Lighting","m":[60,16,80],"f":["#f7efdc","#3a3c40"],"modeKey":"floor","mount":"wall","up":120,"linking":"light","template":"adventStar"},
  christmasTree: {"group":"Lighting","m":[110,110,180],"f":["#2f5a3c","#b3322f"],"modeKey":"floor","linking":"light","template":"christmasTree"},
};
