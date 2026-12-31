/* Catalogue drawings: homes, food and water for animals in the garden. */
import { N, model, ref } from "./home-templates-base.js";

const { PI, sin, cos, min, max, round } = Math;

/* A pitched roof with the ridge from front to back, given as in ref: left and right edge, front and back edge, the height at the eaves and at the ridge, and how thick it is. */
const gable = (R, u1, u2, w1, w2, y1, y2, t) => { const m = (u1 + u2) / 2; for (const u of [u1, u2]) R.loft("roof", [w1, w2].map((w) => [[u, w, y1], [m, w, y2 - t], [m, w, y2], [u, w, y1 + t]])); };
/* Wire mesh as thin lines on a flat wall: from corner p along q and r, with n and m lines. */
const mesh = (R, c, p, q, r, n, m, t = 0.35) => { const at = (a, b) => p.map((v, k) => v + q[k] * a + r[k] * b), len = (v) => Math.hypot(...v), e = t / len(q), g = t / len(r); R.sheet(c, [...N(n, (k) => (k + 1) / (n + 1)).map((a) => [at(a, 0), at(a + e, 0), at(a + e, 1), at(a, 1)]), ...N(m, (k) => (k + 1) / (m + 1)).map((b) => [at(0, b), at(1, b), at(1, b + g), at(0, b + g)])], [0]); };
/* Dark joints between boards on a wall that faces the front (or the back). */
const joints = (R, u1, u2, w, ys, t = 0.4) => R.sheet("joint", ys.map((y) => [[u1, w, y], [u2, w, y], [u2, w, y + t], [u1, w, y + t]]), [0]);
const round12 = (R, c, u, w, y, r, n = 14) => R.sheet(c, [N(n, (k) => [u + r * cos(2 * PI * k / n), w, y + r * sin(2 * PI * k / n)])], [0]);

export const drawings = () => ({
  /* Bird table: a tray with an edge under a pitched roof, on a post with a cross for a foot. */
  birdTable: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 55, 55, 144), B = R.B; B("b", 0, 55, 25, 30, 0, 5); B("b", 25, 30, 0, 55, 0.2, 5.2); B("b", 25, 30, 25, 30, 5, 100); for (const e of [-1, 1]) { R.loft("b", [25.5, 29.5].map((w) => [[27.5 + e * 2, w, 24], [27.5 + e * 18, w, 5], [27.5 + e * 22, w, 5], [27.5 + e * 2, w, 29]])); R.loft("b", [25.5, 29.5].map((u) => [[u, 27.5 + e * 2, 24], [u, 27.5 + e * 18, 5], [u, 27.5 + e * 22, 5], [u, 27.5 + e * 2, 29]])); }
    B("a", 6, 49, 6, 49, 100, 102); for (const [p, q, r, s] of [[6, 49, 6, 7.6], [6, 49, 47.4, 49], [6, 7.6, 7.6, 47.4], [47.4, 49, 7.6, 47.4]]) B("a", p, q, r, s, 102, 105.5); for (const u of [8, 44.5]) for (const w of [9, 43.5]) B("b", u, u + 2.5, w, w + 2.5, 102, 125);
    for (const w of [9, 45]) R.loft("a", [w, w + 1.2].map((v) => [[7.5, v, 123], [47.5, v, 123], [27.5, v, 140.5]])); gable(R, 2, 53, 3, 52, 121, 144, 2); R.loft("seed", [102, 103.2].map((y, k) => N(9, (j) => [27.5 + (11 - 5 * k) * cos(PI * j / 4.5), 27.5 + (9 - 4 * k) * sin(PI * j / 4.5), y])));
  }),
  /* Nest box for small birds, to hang on a wall or a tree: a round hole in a plate, and a pitched roof. */
  nestBox: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 26, 17, 31); R.loft("a", [3.4, 15.6].map((w) => [[4, w, 2], [22, w, 2], [22, w, 19.5], [13, w, 28], [4, w, 19.5]])); R.B("a", 3, 23, 2.6, 16, 1, 2.4); R.B("b", 10.5, 15.5, 15.6, 17, 0, 25); joints(R, 4, 22, 3.25, [7.5, 13], 0.25);
    round12(R, "b", 13, 3, 16.8, 3.1); round12(R, "hole", 13, 2.6, 16.8, 1.7); gable(R, 0, 26, 0, 16.6, 16.4, 31, 1.5);
  }),
  /* Bird bath: a shallow bowl of stone on a turned foot. */
  birdBath: model((f, b, d, h) => {
    const u = b / 2, w = d / 2, ring = (c, l, n = 22) => f.rings(c, l.map(([r, y]) => [u, w, r * u, r * w, y * h]), n); ring("a", [[0.66, 0], [0.66, 0.06], [0.52, 0.09], [0.4, 0.14], [0.27, 0.24], [0.24, 0.42], [0.29, 0.62], [0.42, 0.74], [0.36, 0.78], [0.62, 0.84], [0.93, 0.93], [1, 0.965], [1, 1], [0.9, 1], [0.8, 0.965], [0.5, 0.92], [0.1, 0.91]]); ring("b", [[0.86, 0.975], [0.86, 0.98]]);
  }),
  /* Dog kennel with the opening in front under a pitched roof. */
  dogKennel: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 83, 87, 101), B = R.B, ys = [18, 31, 44, 57], wall = (w1, w2) => R.loft("a", [w1, w2].map((w) => [[8, w, 5], [75, w, 5], [75, w, 66], [41.5, w, 95], [8, w, 66]])); for (const u of [10, 66]) B("b", u, u + 7, 8, 80, 0, 5); wall(8, 80); joints(R, 8, 75, 7.94, ys); joints(R, 8, 75, 80.06, ys); for (const u of [7.94, 75.06]) R.sheet("joint", ys.map((y) => [[u, 8, y], [u, 80, y], [u, 80, y + 0.4], [u, 8, y + 0.4]]), [0]);
    const arch = (r, y) => [[41.5 - r, 9], [41.5 + r, 9], ...N(11, (k) => [41.5 + r * cos(PI * k / 10), y + r * sin(PI * k / 10)])]; R.loft("b", [6.8, 7.9].map((w) => arch(18.5, 42).map(([u, y]) => [u, w, y]))); R.sheet("dark", [arch(15, 42).map(([u, y]) => [u, 6.7, y])], [0]); for (const u of [6.4, 72.6]) for (const w of [6.6, 77.6]) B("b", u, u + 4, w, w + 4, 5, 66);
    for (const e of [-1, 1]) R.loft("b", [6.4, 7.8].map((w) => [[41.5 + e * 40, w, 58], [41.5, w, 92.5], [41.5, w, 98], [41.5 + e * 40, w, 63.5]])); gable(R, 0, 83, 0, 87, 60, 101, 2.6);
  }),
  /* Hen house on legs with nests at the side, a ramp and a run with wire mesh. */
  chickenCoop: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 225, 95, 143), B = R.B, y0 = 45, H = 100; for (const u of [30, 105]) for (const w of [8, 82]) B("b", u, u + 5, w, w + 5, 0, y0); R.loft("a", [30, 110].map((u) => [[u, 8, y0], [u, 87, y0], [u, 87, H], [u, 47.5, 133], [u, 8, H]])); joints(R, 30, 110, 7.9, [56, 67, 78, 89]); joints(R, 30, 110, 87.1, [56, 67, 78, 89]);
    for (const e of [-1, 1]) R.loft("roof", [25, 115].map((u) => [[u, 47.5 + e * 47.5, 92.5], [u, 47.5, 140], [u, 47.5, 143], [u, 47.5 + e * 47.5, 95.5]]));
    B("b", 50, 88, 6.4, 8, 52, 94); B("a", 53, 85, 5.6, 6.4, 55, 91); R.pipe("metal", [[82, 5, 68], [82, 5, 78]], 0.007, 5);
    B("a", 2, 30, 16, 79, 52, 76); R.loft("roof", [13, 82].map((w) => [[0, w, 76], [30, w, 88], [30, w, 90], [0, w, 78.5]])); B("b", 1, 2.2, 46.5, 48.5, 52, 76);
    R.sheet("dark", [[[110.2, 30, 48], [110.2, 56, 48], [110.2, 56, 82], [110.2, 30, 82]]], [0]); R.loft("b", [30, 56].map((w) => [[110, w, 46], [168, w, 0], [170, w, 1.5], [111, w, 48.5]])); for (const k of N(6, (k) => k + 0.6)) { const u = 111 + k * 8.9, y = 47.5 - k * 7.1; B("a", u, u + 1.6, 30, 56, y, y + 1.6); }
    const T = 88; for (const u of [110, 164, 221]) for (const w of [8, 83]) B("b", u, u + 4, w, w + 4, 0, T); for (const y of [0, T - 4]) { for (const w of [8, 83]) B("b", 110, 225, w, w + 4, y, y + 4); B("b", 221, 225, 8, 87, y, y + 4); } B("b", 164, 168, 12, 83, T - 4, T);
    for (const w of [10, 85]) mesh(R, "wire", [114, w, 4], [107, 0, 0], [0, 0, 80], 13, 9); mesh(R, "wire", [223, 12, 4], [0, 71, 0], [0, 0, 80], 9, 9); mesh(R, "wire", [114, 12, T - 2], [107, 0, 0], [0, 71, 0], 13, 8); for (const w of [10, 85]) mesh(R, "wire", [35, w, 0], [70, 0, 0], [0, 0, 45], 9, 5); mesh(R, "wire", [32, 13, 0], [0, 69, 0], [0, 0, 45], 9, 5);
  }),
  /* Rabbit hutch with two floors: a closed room and wire mesh above, and a run with a ramp below. */
  rabbitHutch: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 147, 53, 86), B = R.B, y = 38; for (const u of [4, 139]) for (const [w, t] of [[4, 78.5], [45, 75]]) B("b", u, u + 4, w, w + 4, 0, t); for (const v of [0, y - 3]) { for (const w of [4, 45]) B("b", 8, 139, w, w + 4, v, v + 4); for (const u of [4, 139]) B("b", u, u + 4, 8, 45, v, v + 4); } B("a", 5, 142, 6, 48, y, y + 1.6);
    B("a", 5, 55, 5.5, 48, y, 76); joints(R, 8, 55, 5.4, [48, 57, 66]); B("a", 55, 142, 46.5, 48, y, 76); B("a", 140.5, 142, 8, 46, y, 76); B("b", 55, 59, 4, 8, y, 78); B("b", 59, 139, 4, 7, 73, 78); B("b", 59, 139, 4, 7, y + 1, y + 5);
    B("b", 13, 47, 4.4, 5.5, 43, 71); B("a", 16, 44, 3.6, 4.4, 46, 68); B("b", 97, 100, 4.2, 6.6, 43, 73); for (const u of [40, 95]) B("metal", u, u + 2, 2.6, 3.8, 55, 60); mesh(R, "wire", [59, 5.5, 43], [80, 0, 0], [0, 0, 30], 11, 5, 0.3);
    for (const w of [6, 47]) mesh(R, "wire", [8, w, 4], [131, 0, 0], [0, 0, 31], 17, 5, 0.3); for (const u of [6, 141]) mesh(R, "wire", [u, 8, 4], [0, 37, 0], [0, 0, 31], 6, 5, 0.3);
    R.loft("a", [20, 38].map((w) => [[60, w, y + 1.6], [118, w, 1], [120, w, 2], [62, w, y + 3]])); for (const k of N(6, (k) => k + 1)) B("b", 60 + k * 8.4, 61.4 + k * 8.4, 20, 38, y + 2.4 - k * 5.35, y + 3.8 - k * 5.35); R.loft("roof", [0, 147].map((u) => [[u, 0, 81], [u, 53, 73.5], [u, 53, 76], [u, 0, 86]]));
  }),
  /* Beehive: boxes on top of each other on a stand, a flight board, handles and a flat roof of sheet metal. */
  beehive: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 46, 56, 100), B = R.B; for (const u of [4, 38]) for (const w of [6, 46]) B("b", u, u + 4, w, w + 4, 0, 24); for (const u of [4, 38]) B("b", u, u + 4, 3, 53, 20, 25); for (const w of [10, 44]) B("b", 8, 38, w, w + 3, 20, 24); B("a", 2.4, 43.6, 0, 53.2, 25, 27); B("dark", 8, 38, 2.6, 2.9, 27, 28.6);
    for (const [y, t, k] of [[28.6, 24.2, 0], [53, 24.2, 1], [77.4, 16.4, 0]]) { B(k ? "second" : "a", 2.4, 43.6, 2.8, 53.2, y, y + t); for (const w of [2, 53.2]) B("dark", 17, 29, w, w + 0.8, y + t * 0.62, y + t * 0.62 + 2.2); for (const u of [1.6, 43.6]) B("dark", u, u + 0.8, 22, 34, y + t * 0.62, y + t * 0.62 + 2.2); } B("a", 2.4, 43.6, 2.8, 53.2, 27, 27.1);
    for (const u of [2.4, 40]) B("a", u, u + 3.6, 2.8, 5, 27, 28.6); B("a", 2.4, 43.6, 50, 53.2, 27, 28.6); B("roof", 0, 46, 0.6, 56, 92, 100); B("dark", 0.6, 45.4, 1.2, 55.4, 91.6, 92);
  }),
  /* Insect hotel: a tall case with rooms for bamboo, drilled wood, cones and straw under a pitched roof. */
  insectHotel: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 45.5, 15, 99), B = R.B, y3 = 72, g = max(0.1, 0.0151 / d); B("a", 4, 41.5, 13, 14.4, 0, y3); for (const u of [3, 41]) B("a", u, u + 1.5, 2, 14.4, 0, y3); for (const y of [0, 24, 48, 70.5]) B("a", 4.5, 41, 2, 13, y, y + 1.5); B("a", 22, 23.5, 2.4, 13, 25.5, 48); R.loft("a", [2, 14.4].map((w) => [[3, w, y3], [42.5, w, y3], [22.75, w, 92.5]]));
    const rows = (u1, u2, y1, y2, r, c) => { const n = Math.floor((u2 - u1) / (2 * r)), m = Math.floor((y2 - y1) / (r * 1.8)); for (const i of N(m, (i) => i)) for (const k of N(n - (i % 2), (k) => k)) c(u1 + r + k * 2 * r + (i % 2) * r, y1 + r + i * r * 1.8, i + k); }, end = (c, u, w, y, r, n = 6) => R.sheet(c, [N(n, (k) => [u + r * cos(2 * PI * k / n), w, y + r * sin(2 * PI * k / n)])], [0]);
    B("dark", 4.5, 22, 9, 10, 25.5, 48); rows(4.8, 21.8, 26, 47.5, 1.9, (u, y, k) => { end(k % 3 ? "reed" : "b", u, 3.2, y, 1.8); end("dark", u, 3.2 - g, y, 0.9, 5); });
    B("b", 24, 40.6, 4, 12, 25.6, 47.8); rows(25.6, 39.6, 27, 47, 2.3, (u, y, k) => end("dark", u, 4 - g, y, k % 2 ? 0.8 : 0.5, 5));
    B("dark", 4.5, 41, 9, 10, 1.5, 24); rows(5, 40.6, 1.8, 24, 4.4, (u, y) => { end("log", u, 3.4, y, 4.2, 9); end("reed", u, 3.4 - g, y, 3.5, 9); for (const [i, v] of [[0, 0.8], [1.5, -1], [-1.5, -1]]) end("dark", u + i, 3.4 - 2 * g, y + v, i ? 0.4 : 0.5, 5); });
    B("dark", 4.5, 41, 9, 10, 49.5, 70.5); for (const i of [0, 1, 2]) for (const k of N(5 - (i % 2), (k) => k)) { const u = 8.6 + k * 7.1 + (i % 2) * 3.5, y = 49.6 + i * 6.6; R.ring("log", u, 6.5, [[1.2, y], [3.4, y + 1.6], [2.8, y + 4.4], [0.6, y + 7]], 6); }
    end("b", 22.75, 2 - g, 79, 5, 12); end("dark", 22.75, 2 - 2 * g, 79, 3.4, 12); gable(R, 0, 45.5, 0, 15, 68, 99, 2.2);
  }),
  /* Automatic pet feeder: a foot with a bowl in front, a round body and a hopper that is seen through, with food in it under a lid. */
  petFeeder: model((f, b, d, h) => {
    const u = b / 2, w = d * 0.58, y1 = h * 0.4, y2 = h * 0.9, R = (c, l, n = 24) => f.rings(c, l.map(([r, y]) => [u, w, b / 2 * r, d * 0.42 * r, y]), n);
    f.plump("a", b * 0.16, b * 0.84, d * 0.02, d * 0.98, 0, h * 0.07, 0.012); f.loft("a", [[h * 0.06, 0.62, 0.3], [h * 0.2, 0.6, 0.29], [y1, 0.76, 0.33]].map(([y, p, q]) => N(20, (k) => { const v = 2 * PI * k / 20, e = (x) => Math.sign(x) * Math.abs(x) ** 0.6; return [u + b / 2 * p * e(cos(v)), w - d * q * e(sin(v)), y]; })));
    R("b", [[0.72, y1 - 0.004], [0.98, h * 0.56], [1, y2]]); R("food", [[0.68, y1], [0.92, h * 0.56], [0.94, h * 0.7], [0.4, h * 0.735]], 18); R("a", [[1, y2 - 0.004], [1, h * 0.95], [0.9, h * 0.985], [0.5, h]]);
    const v = d * 0.2, r = min(b * 0.27, d * 0.19); f.rings("steel", [[u, v, r * 0.8, r * 0.8, h * 0.066], [u, v, r, r, h * 0.15]], 22); f.rings("food", [[u, v, r * 0.86, r * 0.86, h * 0.148], [u, v, r * 0.5, r * 0.5, h * 0.165]], 14); f.box("dark", u - b * 0.12, u + b * 0.12, d * 0.255, d * 0.3, h * 0.2, h * 0.34); f.part("led", () => f.box("led", u - 0.004, u + 0.004, d * 0.19, d * 0.27, h * 0.365, h * 0.378));
  }),
  /* Dog crate of steel wire: frames, thin bars, a tray in the bottom and a door with two latches at the short end in front. A larger one gets more bars. */
  dogCrate: model((f, b, d, h) => {
    const r = 0.004, t = 0.0016, nb = max(4, round(b / 0.045)), nd = max(4, round(d / 0.045)), nh = max(3, round(h / 0.12)), Q = [], bar = (p, q, o) => Q.push([p.map((v, k) => v - o[k]), q.map((v, k) => v - o[k]), q.map((v, k) => v + o[k]), p.map((v, k) => v + o[k])]);
    for (const w of [0, d]) { N(nb - 1, (k) => bar([b * (k + 1) / nb, w, 0], [b * (k + 1) / nb, w, h], [t, 0, 0])); N(nh - 1, (k) => bar([0, w, h * (k + 1) / nh], [b, w, h * (k + 1) / nh], [0, 0, t])); } for (const u of [0, b]) { N(nd - 1, (k) => bar([u, d * (k + 1) / nd, 0], [u, d * (k + 1) / nd, h], [0, t, 0])); N(nh - 1, (k) => bar([u, 0, h * (k + 1) / nh], [u, d, h * (k + 1) / nh], [0, 0, t])); }
    N(nb - 1, (k) => bar([b * (k + 1) / nb, 0, h], [b * (k + 1) / nb, d, h], [t, 0, 0])); N(max(2, round(d / 0.2)) - 1, (k, n = max(2, round(d / 0.2))) => bar([0, d * (k + 1) / n, h], [b, d * (k + 1) / n, h], [0, t, 0])); f.sheet("a", Q, [0]);
    for (const y of [r, h - r]) f.pipe("a", [[r, r, y], [b - r, r, y], [b - r, d - r, y], [r, d - r, y]], r, 5, true); for (const u of [r, b - r]) for (const w of [r, d - r]) f.pipe("a", [[u, w, 0], [u, w, h]], r, 5);
    const u1 = b * 0.18, u2 = b * 0.82, y1 = h * 0.1, y2 = h * 0.86; f.pipe("a", [[u1, 0, y1], [u2, 0, y1], [u2, 0, y2], [u1, 0, y2]], r, 5, true); for (const y of [0.3, 0.66]) { f.pipe("a", [[u2 - b * 0.12, -0.004, h * y], [u2 + b * 0.05, -0.004, h * y]], 0.0035, 5); f.pipe("a", [[u2 - b * 0.1, -0.004, h * y], [u2 - b * 0.1, -0.008, h * y - 0.03]], 0.003, 5); }
    f.box("b", 0.01, b - 0.01, 0.01, d - 0.01, 0.006, 0.012); for (const [p, q, w1, w2] of [[0.01, b - 0.01, 0.01, 0.014], [0.01, b - 0.01, d - 0.014, d - 0.01], [0.01, 0.014, 0.014, d - 0.014], [b - 0.014, b - 0.01, 0.014, d - 0.014]]) f.box("b", p, q, w1, w2, 0.012, 0.04);
  }),
});

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  birdTable: {"group":"Outdoor","m":[55,55,144],"f":["#a9774a","#7d5d3c"],"modeKey":"floor","place":"outdoor","pal":{"roof":"#4a4d52","seed":"#c9a45c"},"template":"birdTable"},
  nestBox: {"group":"Outdoor","m":[26,17,31],"f":["#7f8f98","#b88c60"],"modeKey":"floor","mount":"wall","up":200,"place":"outdoor","pal":{"roof":"#4a4d52","joint":"#66757d","hole":"#17181a"},"template":"nestBox"},
  birdBath: {"group":"Outdoor","m":[47,47,69],"f":["#b5a98f","#7fb0c0"],"modeKey":"floor","template":"birdBath"},
  dogKennel: {"group":"Outdoor","m":[83,87,101],"f":["#b88c60","#f2efe6"],"modeKey":"floor","place":"outdoor","pal":{"roof":"#5a3a35","joint":"#9a7249","dark":"#1f1a17"},"template":"dogKennel"},
  chickenCoop: {"group":"Outdoor","m":[225,95,143],"f":["#8a3b34","#efeadf"],"modeKey":"floor","place":"outdoor","pal":{"roof":"#4a4d52","joint":"#6f2f2a","dark":"#1f1a17","wire":"#8f959c","metal":"#3a3c40"},"template":"chickenCoop"},
  rabbitHutch: {"group":"Outdoor","m":[147,53,86],"f":["#b88c60","#f2efe6"],"modeKey":"floor","place":"outdoor","pal":{"roof":"#4f6b52","joint":"#9a7249","wire":"#8f959c","metal":"#3a3c40"},"template":"rabbitHutch"},
  beehive: {"group":"Outdoor","m":[46,56,100],"f":["#f0ece0","#a57f55"],"modeKey":"floor","place":"outdoor","pal":{"roof":"#b9bec3","second":"#8fb0bf","dark":"#26221e"},"template":"beehive"},
  insectHotel: {"group":"Outdoor","m":[45.5,15,99],"f":["#b88c60","#d9bd8a"],"modeKey":"floor","place":"outdoor","pal":{"roof":"#5a4a3a","dark":"#2a211b","reed":"#e3cd9c","log":"#7a5a3e"},"template":"insectHotel"},
  petFeeder: {"linking":"sensor","group":"Other","m":[33,31.8,38.1],"f":["#f1f1ee","#8d949a"],"modeKey":"floor","pal":{"food":"#8a5f3c","steel":"#c3c8cb","dark":"#33363a","led":"#7fb4e0"},"template":"petFeeder"},
  dogCrate: {"group":"Other","m":[71,107,76],"f":["#2b2d31","#3c3f45"],"modeKey":"floor","template":"dogCrate"},
};
