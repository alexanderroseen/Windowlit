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
  /* Snowman: three balls, a carrot, eyes and buttons of coal, a hat, a scarf and two sticks for arms. */
  snowman: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 110, 70, 165), ball = (y, r, n, low = 0) => R.ring("a", 55, 35, N(n + 1, (k) => { const v = -PI / 2 + low + (PI - low) * k / n; return [max(0.5, r * cos(v)), y + r * 0.94 * sin(v)]; }), 16), coal = (u, w, y, r = 1.8) => R.drum("coal", u, w - 1.2, w + 1.4, y, r, 8); ball(31, 35, 6, 0.35); ball(79, 26, 6); ball(119, 18, 6);
    for (const u of [48.6, 61.4]) coal(u, 19.4, 124); for (const [y, w] of [[92, 11.6], [81, 9], [69, 12]]) coal(55, w, y, 2.2); for (const k of N(5, (k) => k - 2)) coal(55 + k * 3.4, 19.4 + Math.abs(k) * 0.8, 110.4 + k * k * 0.7, 1); R.pipe("carrot", [[55, 20, 118.6], [55, 2, 116]], [0.024, 0.003], 8);
    R.ring("hat", 55, 35, [[21, 134], [21, 135.6]], 16); R.ring("hat", 55, 35, [[13, 135], [13.6, 165]], 16); R.ring("b", 55, 35, [[13.8, 136], [13.9, 141]], 16); R.pipe("b", N(16, (k) => [55 + 17.4 * cos(PI * k / 8), 35 - 17.4 * sin(PI * k / 8), 103 + sin(PI * k / 8) * 0.6]), 0.032, 5, true); R.loft("b", [[62, 15, 103], [63, 8.4, 92], [63, 7, 76]].map(([u, w, y]) => [[u, w, y], [u + 8, w + 1, y], [u + 8, w + 3.4, y], [u, w + 2.4, y]]));
    for (const s of [-1, 1]) { R.pipe("stick", [[55 + s * 23, 33, 86], [55 + s * 40, 31, 97], [55 + s * 54.4, 30, 110]], [0.014, 0.011, 0.007], 5); R.pipe("stick", [[55 + s * 43, 31, 99.4], [55 + s * 53, 26, 101]], [0.008, 0.005], 4); }
  }),
  /* Swedish midsummer pole: a pole dressed in leaves with a crossbar, two slanting arms, two wreaths and flowers. */
  maypole: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 200, 36, 400), green = (p, q, r, m) => R.pipe("a", N(m + 1, (k) => p.map((v, j) => v + (q[j] - v) * k / m)), N(m + 1, (k) => r * (k % 2 ? 1.22 : 0.86)), 5), flower = (c, u, w, y, r) => R.drum(c, u, w - 0.8, w + 0.8, y, r, 6); R.ring("stone", 100, 18, [[18, 0], [16, 5], [9, 9]], 14); green([100, 18, 6], [100, 18, 392], 0.06, 19); green([14, 18, 286], [186, 18, 286], 0.05, 14); for (const s of [-1, 1]) green([100 + s * 74, 18, 286], [100 + s * 4, 18, 350], 0.042, 8);
    for (const s of [-1, 1]) { const u = 100 + s * 67; R.pipe("a", N(18, (k) => [u + 27 * sin(PI * k / 9), 18, 246 + 27 * cos(PI * k / 9)]), N(18, (k) => (k % 2 ? 0.06 : 0.044)), 5, true); R.pipe("a", [[u, 18, 272], [u, 18, 286]], 0.012, 5); for (const k of N(6, (k) => k)) flower(k % 2 ? "b" : "yellow", u + 27 * sin(PI * k / 3), 11.6, 246 + 27 * cos(PI * k / 3), 4.4); }
    for (const [k, y] of [40, 90, 140, 190, 240, 310, 360].entries()) flower(k % 2 ? "b" : "yellow", 100 + (k % 2 ? 2 : -2), 10.6, y, 4.6); for (const [k, u] of [30, 60, 140, 170].entries()) flower(k % 2 ? "b" : "yellow", u, 11.6, 286, 4.2); flower("yellow", 100, 11, 286, 7); R.loft("b", [[96, 104, 392], [94, 106, 396], [98, 102, 400]].map(([p, q, y]) => [[p, 14, y], [q, 14, y], [q, 22, y], [p, 22, y]]));
  }),
});

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  adventCandlestick: {"group":"Lighting","m":[37,4,30],"f":["#b23a35","#f7f4ea"],"modeKey":"surface","linking":"light","template":"adventCandlestick"},
  adventStar: {"group":"Lighting","m":[60,16,80],"f":["#f7efdc","#3a3c40"],"modeKey":"floor","mount":"wall","up":120,"linking":"light","template":"adventStar"},
  christmasTree: {"group":"Lighting","m":[110,110,180],"f":["#2f5a3c","#b3322f"],"modeKey":"floor","linking":"light","template":"christmasTree"},
  snowman: {"group":"Outdoor","m":[110,70,165],"f":["#f4f7fa","#b3322f"],"modeKey":"floor","place":"outdoor","pal":{"coal":"#1d1e20","carrot":"#d9702b","hat":"#232427","stick":"#5a4630"},"template":"snowman"},
  maypole: {"group":"Outdoor","m":[200,36,400],"f":["#4f7a45","#f4f4f0"],"modeKey":"floor","place":"outdoor","pal":{"yellow":"#e6c94a","stone":"#8a8880"},"template":"maypole"},
};
