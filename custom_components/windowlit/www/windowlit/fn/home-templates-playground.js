/* Catalogue drawings: large things to play and do sports with outdoors. */
import { N, model, ref } from "./home-templates-base.js";

const { PI, sin, cos, min, max, round } = Math;

export const drawings = () => ({
  /* Climbing frame: a tower with a roof, a wall with holds, a ladder, and an arm with a climbing net and a rope ladder. */
  climbingFrame: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 318, 149, 303), B = R.B, T = 138, y = 145, r = 4; for (const u of [6, T - 12]) for (const w of [6, 134]) B("a", u, u + 9, w, w + 9, 0, 228); for (const k of N(10, (k) => 7 + k * 12.6)) B("a", k, k + 11.6, 5, 144, y, y + 3); for (const w of [8, 137]) B("a", 6, T - 3, w, w + 4, y - 10, y);
    for (const e of [-1, 1]) R.loft("roof", [0, 149].map((w) => [[69 + e * 69, w, 225], [69, w, 300], [69, w, 303], [69 + e * 69, w, 228.5]])); for (const w of [7, 138]) { R.loft("a", [w, w + 4].map((v) => [[10, v, 226], [128, v, 226], [69, v, 291]])); }
    for (const v of [168, 190]) { B("a", 15, 126, 139, 142, v, v + 9); B("a", 7, 10, 15, 134, v, v + 9); B("a", 128, 131, 15, 134, v, v + 9); } for (const v of [168, 190]) B("a", 78, 126, 7, 10, v, v + 9);
    for (const u of [20, 66]) R.loft("a", [u, u + 5].map((v) => [[v, 0, 0], [v, 7, 0], [v, 12, 178], [v, 7, 178]])); for (const k of N(6, (k) => 20 + k * 24)) B("a", 25, 66, 1.5 + k * 0.03, 6.5 + k * 0.03, k, k + 4);
    for (const k of N(9, (k) => 6 + k * 15.4)) R.loft("a", [24, 124].map((w) => [[0.5 + k * 0.035, w, k], [3.5 + k * 0.035, w, k], [4 + k * 0.035, w, k + 14.6], [1 + k * 0.035, w, k + 14.6]])); [[40, 25], [70, 34], [102, 28], [55, 58], [90, 66], [44, 88], [76, 96], [106, 88], [60, 120], [94, 124]].forEach(([w, v], k) => R.loft(k % 2 ? "b" : "hold", [0, 3.4].map((u, j) => N(6, (i) => [2.9 - u + v * 0.03, w + (j ? 2.6 : 4.4) * cos(PI * i / 3), v + (j ? 2.6 : 4.4) * sin(PI * i / 3)]))));
    B("a", T - 12, 318, 70, 79, 216, 226); for (const e of [-1, 1]) R.loft("a", [306, 314].map((u) => [[u, 74.5 + e * 74.5, 0], [u, 74.5 + e * 66, 0], [u, 74.5, 206], [u, 74.5, 224], [u, 74.5 + e * 6, 222]])); B("a", 307, 313, 35, 114, 96, 104);
    const L = (p, q, c = "rope") => R.pipe(c, [p, q], 0.011, 4); for (const k of N(5, (k) => 150 + k * 18)) L([k, 74.5, 217], [k, 74.5, 6]); for (const v of N(8, (k) => 6 + k * 27)) L([150, 74.5, v], [222, 74.5, v]); for (const u of [246, 282]) L([u, 74.5, 217], [u, 74.5, 28]); for (const v of N(7, (k) => 30 + k * 27)) R.pipe("b", [[243, 74.5, v], [285, 74.5, v]], 0.017, 6);
  }),
  /* Seesaw of wood with one end down: a beam, two seats with handles and a stand. */
  seesaw: model((f, b, d, h) => {
    const m = b / 2, w = d / 2, Y = h / 0.63, s = 0.1 * Y / m, y0 = 0.3 * Y, y = (u) => y0 + (u - m) * s, bar = (c, u1, u2, w1, w2, a, e) => f.loft(c, [w1, w2].map((v) => [[u1, v, y(u1) + a], [u2, v, y(u2) + a], [u2, v, y(u2) + e], [u1, v, y(u1) + e]])); bar("b", 0, b, w - 0.045, w + 0.045, -0.045, 0.045);
    for (const e of [0, 1]) { const k = (u) => (e ? b - u : u), [p, q] = [k(0.02), k(0.26)].sort((x, z) => x - z), g = k(0.36); bar("a", p, q, w - 0.13, w + 0.13, 0.045, 0.07); f.pipe("metal", [[g, w - 0.14, y(g) + 0.225 * Y], [g, w + 0.14, y(g) + 0.225 * Y]], 0.014, 8); f.pipe("metal", [[g, w, y(g) + 0.04], [g, w, y(g) + 0.225 * Y]], 0.014, 8); for (const v of [-1, 1]) f.pipe("grip", [[g, w + v * 0.07, y(g) + 0.225 * Y], [g, w + v * 0.145, y(g) + 0.225 * Y]], 0.018, 8); f.rings("grip", [[k(0.12), w, 0.05, 0.05, 0], [k(0.12), w, 0.05, 0.05, max(0.02, y(0.12) - 0.05)]], 10); }
    for (const v of [w - 0.1, w + 0.055]) f.loft("b", [v, v + 0.045].map((z) => [[m - 0.24, z, 0], [m - 0.15, z, 0], [m, z, y0 - 0.06], [m + 0.15, z, 0], [m + 0.24, z, 0], [m + 0.05, z, y0 + 0.05], [m - 0.05, z, y0 + 0.05]])); for (const u of [m - 0.235, m + 0.165]) f.box("b", u, u + 0.07, 0, d, 0, 0.045); f.pipe("metal", [[m, w - 0.12, y0], [m, w + 0.12, y0]], 0.014, 8);
  }),
  /* Basketball hoop on a stand with a heavy foot on wheels. The ring is in front. */
  basketballHoop: model((f, b, d, h) => {
    const m = b / 2, k = h / 3.66, y = 3.05 * k, r = 0.225, B2 = 0.61, top = 3.62 * k, bot = 2.9 * k, tri = min(1, d / 1.73), pw = d - 0.42 * tri; f.loft("b", [[0, 0], [0.12, 0.02], [0.17, 0.12]].map(([v, i]) => [[m - 0.38 + i, d - 0.95 * tri + i], [m + 0.38 - i, d - 0.95 * tri + i], [m + 0.38 - i, d - i], [m - 0.38 + i, d - i]].map(([u, w]) => [u, w, v]))); for (const e of [-1, 1]) f.loft("b", [m + e * 0.4 - 0.02, m + e * 0.4 + 0.02].map((u) => N(10, (j) => [u, d - 0.98 * tri + 0.06 * cos(PI * j / 5) + 0.06, 0.06 + 0.06 * sin(PI * j / 5)])));
    const bw = 0.03 + 2 * r + 0.13; f.pipe("pole", [[m, pw, 0.1], [m, pw, y * 0.86], [m, pw, h - 0.38 * k]], 0.045, 8); f.pipe("pole", [[m, d - 0.06, 0.12], [m, pw, 0.95]], 0.018, 6); for (const v of [y - 0.02, y + 0.3 * k]) for (const e of [-1, 1]) f.pipe("pole", [[m + e * 0.05, pw, v - 0.14 * k], [m + e * 0.05, bw + 0.03, v]], 0.018, 6);
    f.box("a", 0, b, bw, bw + 0.03, bot, h); f.box("board", 0.03, b - 0.03, bw - 0.004, bw, bot + 0.03, h - 0.03); const g = 0.28, line = (p, q, s, v) => f.box("a", p, q, bw - 0.008, bw - 0.004, s, v), z1 = y + 0.04, z2 = min(h - 0.1, y + 0.45); line(m - g, m + g, z1, z1 + 0.04); line(m - g, m + g, z2 - 0.04, z2); line(m - g, m - g + 0.04, z1, z2); line(m + g - 0.04, m + g, z1, z2);
    const c = 0.012 + r; f.pipe("ring", N(20, (j) => [m + r * cos(PI * j / 10), c + r * sin(PI * j / 10), y]), 0.011, 6, true); f.box("ring", m - 0.07, m + 0.07, c + r - 0.01, bw, y - 0.05, y + 0.012); const net = (j, t) => { const s = r * (1 - 0.42 * t); return [m + s * cos(PI * j / 6), c + s * sin(PI * j / 6), y - 0.42 * t]; };
    f.sheet("net", N(3, (t) => t).flatMap((t) => N(12, (j) => [-1, 1].map((e) => { const p = net(j + (t % 2) / 2, t / 3), q = net(j + (t % 2) / 2 + e / 2, (t + 1) / 3); return [p, [p[0], p[1], p[2] - 0.012], [q[0], q[1], q[2] - 0.012], q]; }))).flat(), [0]);
  }),
  /* Football goal: a frame of round pipe with a net that slopes down at the back. */
  footballGoal: model((f, b, d, h) => {
    const r = min(0.04, h * 0.03), t = d * 0.32, y = h - r, q = 0.02; f.pipe("a", [[r, r, 0], [r, r, y], [b - r, r, y], [b - r, r, 0]], r, 8); for (const u of [r, b - r]) { f.pipe("b", [[u, r, y], [u, t, y], [u, d - q, q], [u, r, q]], q, 6); } f.pipe("b", [[r, d - q, q], [b - r, d - q, q]], q, 6); f.pipe("b", [[r, t, y], [b - r, t, y]], q * 0.7, 6);
    const n = max(6, round(b / 0.19)), m = 11, s = 0.006, prof = [[r, y], [t, y], [d - q, q]], len = [t - r, Math.hypot(d - q - t, y - q)], at = (k) => { let v = k * (len[0] + len[1]); return v <= len[0] ? [r + v, y] : [t + (d - q - t) * (v - len[0]) / len[1], y + (q - y) * (v - len[0]) / len[1]]; };
    const strip = (p, e, g) => [p, e, e.map((v, i) => v + g[i]), p.map((v, i) => v + g[i])]; f.sheet("net", [...N(n - 1, (k) => (k + 1) * b / n).flatMap((u) => [strip([u, ...prof[0]], [u, ...prof[1]], [s, 0, 0]), strip([u, ...prof[1]], [u, ...prof[2]], [s, 0, 0])]), ...N(m, (k) => at((k + 1) / (m + 1))).map(([w, v]) => strip([r, w, v], [b - r, w, v], [0, 0, s]))], [0]);
    const back = (v) => t + (d - q - t) * (y - v) / (y - q); for (const u of [r, b - r]) f.sheet("net", [...N(9, (k) => (k + 1) * y / 10).map((v) => strip([u, r, v], [u, back(v), v], [0, 0, s])), ...N(5, (k) => r + (k + 1) * (d - r) / 6).map((w) => strip([u, w, q], [u, w, w < t ? y : y - (y - q) * (w - t) / (d - q - t)], [0, s, 0]))], [0]);
  }),
});

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  climbingFrame: {"group":"Outdoor","m":[318,149,303],"f":["#b88c60","#c94f3d"],"modeKey":"floor","place":"outdoor","pal":{"roof":"#8a5a38","rope":"#d8cba8","hold":"#e3b23c"},"template":"climbingFrame"},
  seesaw: {"group":"Outdoor","m":[200,58,63],"f":["#2f8f6b","#b88c60"],"modeKey":"floor","pal":{"metal":"#8f959c","grip":"#26282b"},"template":"seesaw"},
  basketballHoop: {"group":"Outdoor","m":[113,173,366],"f":["#b3322f","#26282b"],"modeKey":"floor","pal":{"board":"#f1f3f4","ring":"#d9622b","net":"#f4f4f0","pole":"#4a4d52"},"template":"basketballHoop"},
  footballGoal: {"group":"Outdoor","m":[300,120,200],"f":["#f4f4f0","#b9bec3"],"modeKey":"floor","pal":{"net":"#e6e8e9"},"template":"footballGoal"},
};
