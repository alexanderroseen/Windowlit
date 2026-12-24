/* Catalogue drawings: tools and things for work in the garden, on the house and when somebody moves. */
import { N, model, ref, curve, disc } from "./home-templates-base.js";

const { PI, sin, cos, max, round } = Math;

export const drawings = () => ({
  /* Log splitter that lies down: a motor and a tank on the left, a beam with a pusher, a log against the wedge on the right, a cage over it and two wheels. */
  logSplitter: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 94, 27, 51), { B } = R, across = (c, u, w1, w2, y, r, n = 14) => disc(f, c, b * u / 94, d * w1 / 27, d * w2 / 27, h * y / 51, h * r / 51, n), along = (c, l, w, y, n = 12) => R.loft(c, l.map(([u, r]) => N(n, (k) => [u, w + r * cos(2 * PI * k / n), y + r * sin(2 * PI * k / n)])));
    for (const w of [0, 23]) { across("tyre", 13, w, w + 4, 9, 9, 16); across("steel", 13, w ? 26.9 : -0.1, w ? 27.1 : 0.1, 9, 4.6, 10); } R.pipe("b", [[13, 3, 9], [13, 24, 9]], 0.012, 6); B("b", 78, 82, 3, 24, 0, 3); B("b", 78, 82, 11.5, 15.5, 3, 19); B("a", 8, 92, 9.5, 17.5, 17, 25); B("b", 8, 92, 7.5, 19.5, 25, 26.4);
    along("b", [[0, 6], [1.4, 7], [22, 7], [23.4, 6]], 13.5, 34); for (const u of [4, 7, 10, 13]) along("steel", [[u, 7.3], [u + 1, 7.3]], 13.5, 34); along("a", [[23, 5], [44, 5]], 13.5, 33); along("steel", [[44, 2], [50, 2]], 13.5, 33, 8); B("steel", 49, 51, 8, 19, 26.4, 40); along("wood", [[51.4, 6], [83, 6.4]], 13.5, 33, 10); along("cut", [[51.2, 5.4], [51.5, 5.4]], 13.5, 33, 10);
    R.loft("steel", [26.4, 41].map((y) => [[82, 13.2, y], [82, 13.8, y], [90, 16, y], [90, 11, y]])); for (const w of [4, 23]) { R.pipe("a", [[46, w, 27], [46, w, 47], [50, w, 50], [84, w, 50], [88, w, 47], [88, w, 27]], 0.006, 5); R.pipe("a", [[46, w, 38], [88, w, 38]], 0.005, 5); } for (const u of [50, 61, 72, 84]) R.pipe("a", [[u, 4, 50], [u, 23, 50]], 0.005, 5); B("b", 20, 27, 17, 22, 38, 43); R.pipe("b", [[2, 13.5, 40], [2, 13.5, 47], [12, 13.5, 47], [12, 13.5, 40]], 0.01, 6);
  }),
  /* Chain saw that lies on the ground, the bar to the left: a body, a handle over it, a guard for the hand and a grip behind. */
  chainsaw: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 90, 20, 22), bar = (e, w1, w2) => [w1, w2].map((w) => [[43, 5.4 - e], [6, 5.4 - e], [2.4, 6.6 - e * 0.7], [0.4 + 0.5 - e, 9], [2.4, 11.4 + e * 0.7], [6, 12.6 + e], [43, 12.6 + e]].map(([u, y]) => [u, w, y])); R.loft("steel", bar(-0.4, 7.7, 8.3)); R.pipe("chain", bar(0.1, 8, 8)[0], 0.0045, 4);
    R.loft("a", [[4, 0.94], [5, 1], [15, 1], [16.4, 0.92]].map(([w, k]) => [[41, 2], [66, 0.4], [69, 3], [69, 13], [62, 17], [48, 17.6], [41, 13]].map(([u, y]) => [55 + (u - 55) * k, w, 9 + (y - 9) * k]))); R.loft("b", [3, 4.2].map((w) => [[42, 3.4], [58, 3.4], [60, 8], [57, 14], [43, 14]].map(([u, y]) => [u, w, y]))); R.ring("steel", 50, 3.6, [[0.1, 8], [0.1, 8.2]], 4); disc(f, "steel", b * 50 / 90, d * 2.4 / 20, d * 3 / 20, h * 8.6 / 22, h * 0.06, 6);
    R.pipe("b", curve([[66, 10, 14], [74, 10, 17], [84, 10, 15.4], [89, 10, 10], [86, 10, 3], [76, 10, 1.2], [66, 10, 3]], 2), 0.0135, 7); R.pipe("b", curve([[50, 1.4, 6], [51, 1.4, 16], [52, 4, 21], [52, 14, 21], [51, 18.6, 17], [50, 18.6, 6], [50, 15, 4]], 2), 0.0115, 7); R.loft("b", [[42.4, 16.6], [43.6, 16.6]].map(([u]) => [[u + 1, 5, 14], [u + 1, 15, 14], [u - 2.4, 15.6, 21.6], [u - 2.4, 4.4, 21.6]]));
    for (const u of [46, 49, 52, 55, 58]) R.B("b", u, u + 1.2, 16, 16.8, 5, 12); R.B("b", 73, 78, 9.4, 10.6, 12.6, 15); R.ring("b", 63, 11, [[2.4, 15.4], [2.4, 18]], 8);
  }),
  /* Scaffold on wheels: two ends like ladders, a floor of wood with an edge round it, rails and crossed braces. A higher one gets more rungs, and the floor stays a metre under the top. */
  scaffold: model((f, b, d, h) => {
    const e = 0.06, u1 = e, u2 = b - e, w1 = 0.044, w2 = d - 0.044, y = max(0.4, h - 0.97), r = 0.024, n = max(2, round((h - 0.2) / 0.3)); for (const u of [u1, u2]) { for (const w of [w1, w2]) { f.pipe("a", [[u, w, 0.12], [u, w, h]], r, 8); disc(f, "tyre", u, w - 0.018, w + 0.018, 0.06, 0.06, 12); f.box("lock", u - 0.03, u + 0.03, w - 0.03, w + 0.03, 0.105, 0.135); } for (const k of N(n, (k) => 0.24 + k * (h - 0.28) / (n - 1))) f.pipe("a", [[u, w1, k], [u, w2, k]], 0.016, 6); }
    f.box("b", u1 - 0.01, u2 + 0.01, w1 + 0.01, w2 - 0.01, y - 0.03, y); for (const [p, q, v, w] of [[u1, u2, w1 + 0.01, w1 + 0.03], [u1, u2, w2 - 0.03, w2 - 0.01], [u1 + 0.03, u1 + 0.05, w1 + 0.03, w2 - 0.03], [u2 - 0.05, u2 - 0.03, w1 + 0.03, w2 - 0.03]]) f.box("b", p, q, v, w, y, y + 0.15); f.box("dark", b * 0.56, b * 0.56 + 0.004, w1 + 0.04, w2 - 0.04, y, y + 0.002);
    for (const w of [w1, w2]) { for (const k of [y + 0.5, h - 0.03]) f.pipe("a", [[u1, w, k], [u2, w, k]], 0.018, 6); f.pipe("a", [[u1, w, 0.24], [u2, w, 0.24]], 0.018, 6); if (y > 0.9) f.pipe("a", w === w1 ? [[u1, w - 0.03, 0.3], [u2, w - 0.03, y - 0.1]] : [[u2, w + 0.03, 0.3], [u1, w + 0.03, y - 0.1]], 0.014, 6); }
  }),
  /* Moving boxes: one for every 40 cm of height, a little turned, with tape, holes to carry them in and a label. */
  movingBoxes: model((f, b, d, h) => {
    const n = max(1, round(h / 0.4)), s = h / n; for (const k of N(n, (k) => k)) { const i = k % 2 ? 0.018 : 0, y = k * s, turn = (k % 2 ? 0.045 : -0.01), P = (u, w, v) => { const p = u - b / 2, q = w - d / 2, z = k % 2 ? 0.94 : 0.985; return [b / 2 + (p * cos(turn) - q * sin(turn)) * z, d / 2 + (p * sin(turn) + q * cos(turn)) * z, v]; }, B = (c, u1, u2, w1, w2, y1, y2) => f.loft(c, [y1, y2].map((v) => [P(u1, w1, v), P(u2, w1, v), P(u2, w2, v), P(u1, w2, v)]));
      B("a", 0, b, 0, d, y, y + s - 0.003); B("b", -0.001, b + 0.001, d / 2 - 0.025, d / 2 + 0.025, y + s - 0.1, y + s - 0.001 + i * 0); B("line", 0.004, b - 0.004, d / 2 - 0.0275, d / 2 - 0.0255, y + s - 0.003, y + s - 0.0022); for (const [p, q] of [[-0.001, 0.002], [b - 0.002, b + 0.001]]) B("line", p, q, d / 2 - 0.045, d / 2 + 0.045, y + s * 0.62, y + s * 0.62 + 0.028); B("label", b * 0.08, b * 0.34, -0.001, 0.002, y + s * 0.3, y + s * 0.56); for (const v of [0.36, 0.42, 0.48]) B("line", b * 0.11, b * (0.3 - (v - 0.36)), -0.0015, 0.002, y + s * v, y + s * v + 0.006); }
  }),
  /* Hand pump on a stand: a foot, a column, a spout to the left and a long curved handle to the right. */
  handWaterPump: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 53, 24, 131), c = [21, 12], ring = (k, l, n = 14) => R.ring(k, ...c, l, n); ring("b", [[12, 0], [12, 2], [6.4, 6], [4.6, 12], [4.4, 52], [5.6, 60], [8, 64], [8, 66]], 16); for (const y of [12, 50]) ring("b", [[5.6, y], [5.6, y + 2]]);
    ring("a", [[8, 66], [8, 68], [5, 71], [4.6, 76], [6.6, 80], [6.6, 101], [8, 103], [8, 105.4], [5, 108], [2, 111]], 16); R.pipe("a", curve([[17, 12, 90], [8, 12, 91.6], [2.6, 12, 88], [2.2, 12, 79]], 2), [0.034, 0.033, 0.03, 0.027, 0.025, 0.024, 0.026], 9); R.pipe("steel", [[21, 12, 110], [21, 12, 125]], 0.008, 6);
    R.loft("a", [10.6, 13.4].map((w) => [[25, 104], [29, 104], [31, 119], [28.6, 119]].map(([u, y]) => [u, w, y]))); R.pipe("a", curve([[19.4, 12, 125], [30, 12, 119], [38, 12, 113], [45, 12, 100], [48, 12, 84], [51.6, 12, 74]], 2), [0.011, 0.013, 0.015, 0.014, 0.013, 0.012, 0.012, 0.011, 0.011, 0.012, 0.014], 7); R.pipe("a", [[21, 12, 124], [21, 12, 131]], [0.014, 0.008], 7);
  }),
  /* Watering can: a round body, a long spout with a rose to the left, and a handle over the top and down behind. */
  wateringCan: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 54.5, 22, 37); R.ring("a", 32.5, 11, [[10.6, 0], [10.9, 0.8], [10.4, 1.4], [10.4, 22], [10.9, 22.6], [10.4, 23.4], [9, 25]], 18); R.sheet("b", [[[24, 4.4, 25.05], [41, 4.4, 25.05], [41, 11, 25.05], [22.6, 11, 25.05]]], [0]); R.pipe("a", [[23.6, 11, 5], [12, 11, 19], [4.6, 11, 30]], [0.028, 0.016, 0.0125], 8); R.pipe("a", [[5, 11, 29.4], [2.8, 11, 32]], [0.013, 0.036], 12); R.pipe("b", [[2.75, 11, 32.05], [2.6, 11, 32.25]], 0.034, 12); R.pipe("b", [[10, 11, 21.6], [24, 11, 24.4]], 0.004, 5);
    R.pipe("b", curve([[24, 11, 24], [26.5, 11, 33], [34, 11, 36.4], [44, 11, 34], [52, 11, 26.6], [53.8, 11, 18], [50, 11, 9.6], [42.4, 11, 6]], 2), 0.0062, 6);
  }),
  /* Polytunnel: arches of steel with a clear cover, a door at the front and a strip in the ground. A longer one gets more arches. */
  growTunnel: model((f, b, d, h) => {
    const n = max(2, round(d / 0.7)), s = h * 0.48, r = 0.016, arch = (w, k = 1) => [[b / 2 - (b / 2 - r) * k, w, 0], ...N(11, (j) => [b / 2 - (b / 2 - r) * k * cos(PI * j / 10), w, s + (h - s - r) * k * sin(PI * j / 10)]), [b / 2 + (b / 2 - r) * k, w, 0]], at = (k) => r + k * (d - 2 * r) / n;
    for (const k of N(n + 1, (k) => k)) f.pipe("b", arch(at(k)), r, 5); for (const u of [r, b - r]) f.pipe("b", [[u, r, s], [u, d - r, s]], r * 0.8, 5); f.pipe("b", [[b / 2, r, h - r * 2], [b / 2, d - r, h - r * 2]], r * 0.8, 5);
    const p = arch(at(0), 1.01), q = arch(at(n), 1.01); f.sheet("glass", p.slice(1).map((v, k) => [p[k], v, q[k + 1], q[k]]), [0]); const x = b * 0.26, up = (l) => l.filter(([u]) => u <= x), left = up(p), over = [[x, at(0), h * 0.86], [b - x, at(0), h * 0.86], ...p.filter(([u]) => u > x && u < b - x).reverse()]; f.sheet("glass", [q, [...left, [x, at(0), h * 0.86], [x, at(0), 0]], [...left, [x, at(0), h * 0.86], [x, at(0), 0]].map(([u, w, y]) => [b - u, w, y]), over], [0]);
    for (const u of [x - 0.012, b - x - 0.012]) f.box("a", u, u + 0.024, 0, 0.012, 0, h * 0.86); f.box("a", x, b - x, 0, 0.012, h * 0.86 - 0.024, h * 0.86); f.pipe("a", [[x + 0.02, 0.05, h * 0.82], [b - x - 0.02, 0.05, h * 0.82]], 0.045, 8); for (const [u1, u2, w1, w2] of [[0, 0.025, 0, d], [b - 0.025, b, 0, d], [0.025, b - 0.025, d - 0.025, d], [0.025, x, 0, 0.025], [b - x, b - 0.025, 0, 0.025]]) f.box("a", u1, u2, w1, w2, 0, 0.14);
  }),
});

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  logSplitter: {"group":"Outdoor","m":[94,27,51],"f":["#c4561f","#26282b"],"modeKey":"floor","pal":{"tyre":"#1d1e20","steel":"#a9aeb4","wood":"#7a5a3e","cut":"#d9b98a"},"template":"logSplitter"},
  chainsaw: {"group":"Outdoor","m":[90,20,22],"f":["#d9702b","#26282b"],"modeKey":"floor","pal":{"steel":"#c3c7cb","chain":"#4a4d52"},"template":"chainsaw"},
  scaffold: {"group":"Outdoor","m":[150,80,300],"f":["#b9bec3","#b88c60"],"modeKey":"floor","pal":{"tyre":"#26282b","lock":"#c4561f","dark":"#5a4630"},"template":"scaffold"},
  movingBoxes: {"group":"Other","m":[60,40,80],"f":["#b98d5c","#dcc9a3"],"modeKey":"floor","pal":{"line":"#5f4526","label":"#f2efe6"},"template":"movingBoxes"},
  handWaterPump: {"group":"Outdoor","m":[53,24,131],"f":["#2f5a45","#26402f"],"modeKey":"floor","pal":{"steel":"#8f959a"},"template":"handWaterPump"},
  wateringCan: {"group":"Outdoor","m":[54.5,22,37],"f":["#9aa3a6","#7c8589"],"modeKey":"floor","template":"wateringCan"},
  growTunnel: {"group":"Outdoor","m":[192,285,194],"f":["#6f8f6a","#b9bec3"],"modeKey":"floor","template":"growTunnel"},
};
