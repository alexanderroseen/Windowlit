/* Catalogue drawings: things that stand in a hall, a bedroom or a living room. */
import { N, model, ref, disc } from "./home-templates-base.js";

const { PI, sin, cos, min, max, round } = Math;

export const drawings = () => ({
  /* Wall bed that is folded up: a white cabinet whose front is the underside of the bed, in five boards with a handle. */
  wallBedClosed: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 177, 40, 221.3), B = R.B; for (const u of [0, 174.8]) B("a", u, u + 2.2, 2.6, 40, 0, 221.3); B("a", 2.2, 174.8, 2.6, 40, 219.1, 221.3); B("a", 2.2, 174.8, 3.4, 40, 0, 5); B("gap", 2.2, 174.8, 5, 40, 5, 219.1);
    N(5, (k) => B("b", 2.6, 174.4, 3, 5, 5.3 + 42.7 * k, 47.7 + 42.7 * k)); R.pipe("metal", [[70, 0.7, 170], [107, 0.7, 170]], 0.006, 8); for (const u of [72, 104]) B("metal", u, u + 1, 0.7, 3, 169.5, 170.5);
  }),
  /* Wall bed that is folded down: the open cabinet, the front under the bed, a mattress with a bedspread and pillows, and a bent tube to stand on. */
  wallBedOpen: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 177, 231.8, 221.3), B = R.B, z = 194.4; for (const u of [0, 174.8]) B("a", u, u + 2.2, z, 231.8, 0, 221.3); B("a", 2.2, 174.8, z, 231.8, 219.1, 221.3); B("a", 2.2, 174.8, 229.8, 231.8, 0, 219.1); B("a", 2.2, 174.8, z + 0.8, 229.8, 0, 5); for (const y of [92, 142, 192]) B("b", 2.2, 174.8, 228.6, 229.8, y, y + 20);
    B("b", 3, 174, 7, 219, 22, 24); for (const u of [6, 168]) B("a", u, u + 3, 9, 217, 24, 31); B("a", 9, 168, 9, 12, 24, 31); R.soft("linen", 8.5, 168.5, 13, 213, 26, 47, 0.04); R.soft("cover", 6.6, 170.4, 11, 158, 31.5, 50, 0.04); R.soft("cover", 7.6, 169.4, 140, 160, 48, 52.4, 0.02);
    for (const u of [16, 92]) { R.soft("pillow", u, u + 69, 174, 214, 46, 58, 0.05); R.soft("linen", u + 4, u + 65, 165, 192, 46, 55, 0.045); } R.pipe("metal", [[5, 16, 27], [3, 2.6, 13], [9, 1.3, 1.3], [168, 1.3, 1.3], [174, 2.6, 13], [172, 16, 27]], 0.012, 8);
  }),
  /* Wooden rocking chair: two runners, turned legs, arms, and a high back with one spindle for every 7 cm. */
  rockingChair: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 60.5, 82, 114), run = (w) => 1.6 + 9 * ((w - 38) / 44) ** 2, back = (y) => 57 + 21 * (y - 44) / 70, n = max(4, round(b * 0.7 / 0.07));
    for (const u of [3, 57.5]) {
      R.pipe("a", N(8, (k) => k * 82 / 7).map((w) => [u, w, run(w)]), 0.016, 6); R.pipe("a", [[u, 15, run(15)], [u, 15, 40], [u, 15, 64]], [0.013, 0.019, 0.014], 8); R.pipe("a", [[u, 58, run(58)], [u, 57, 44]], [0.013, 0.018], 8);
      R.pipe("a", [[u, 57, 42], [u, back(108), 108]], [0.018, 0.013], 8); R.loft("a", [[[u - 3, 9, 64], [u + 3, 9, 64], [u + 2, 65, 65], [u - 2, 65, 65]], [[u - 3, 9, 66.2], [u + 3, 9, 66.2], [u + 2, 65, 67.2], [u - 2, 65, 67.2]]]); R.pipe("a", [[u, 15, 21], [u, 58, 23]], 0.009, 6);
    }
    for (const [w, y] of [[15, 25], [58, 27]]) R.pipe("a", [[3, w, y], [57.5, w, y]], 0.01, 6); R.soft("a", 2, 58.5, 11, 60, 40, 43, 0.012); R.soft("b", 6, 54.5, 13, 56, 43, 47, 0.018);
    for (const k of N(n, (k) => (k + 0.5) / n)) { const u = 6 + 48.5 * k; R.pipe("a", [[u, 57.5, 43], [u, back(101), 101]], 0.007, 5); }
    R.loft("a", [[1.5, 0], [15, 1.6], [30.25, 2.4], [45.5, 1.6], [59, 0]].map(([u, w]) => [[u, back(100) + w - 1.4, 100 - w], [u, back(100) + w + 1.4, 100 - w], [u, back(110) + w + 1.4, 110 + w * 1.6], [u, back(110) + w - 1.4, 110 + w * 1.6]]));
  }),
  /* Tall mirror that stands on the floor: a frame that leans back a little on a leg behind it. */
  floorMirror: model((f, b, d, h) => {
    const lean = min(0.13, d * 0.35), t = 0.022, w = (y) => lean * y / h, slab = (c, u1, u2, y1, y2, from, to) => f.loft(c, [u1, u2].map((u) => [[u, w(y1) + from, y1], [u, w(y1) + to, y1], [u, w(y2) + to, y2], [u, w(y2) + from, y2]])), e = 0.025;
    slab("b", 0, e, 0, h, 0, t); slab("b", b - e, b, 0, h, 0, t); slab("b", e, b - e, 0, e, 0, t); slab("b", e, b - e, h - e, h, 0, t); slab("a", e, b - e, e, h - e, 0.006, 0.01); slab("back", e, b - e, e, h - e, 0.011, 0.016);
    const y = h * 0.72; f.box("b", b * 0.2, b * 0.8, w(y) + t - 0.004, w(y) + t + 0.012, y - 0.02, y + 0.02); for (const [p, q] of [[0.3, 0.16], [0.7, 0.84]]) f.pipe("b", [[b * p, w(y) + t + 0.006, y], [b * q, d - 0.012, 0.009]], 0.009, 6); f.pipe("b", [[b * 0.2, d - 0.012 - (d - lean) * 0.26, h * 0.2], [b * 0.8, d - 0.012 - (d - lean) * 0.26, h * 0.2]], 0.006, 6);
  }),
  /* Umbrella stand: a round can with a dark inside, and two umbrellas in it. */
  umbrellaStand: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 26.5, 26.5, 85), c = 13.25, ring = (r, y, n = 20) => N(n, (k) => [c + r * cos(2 * PI * k / n), c - r * sin(2 * PI * k / n), y]), wall = (col, r, y1, y2) => { const p = ring(r, y1), q = ring(r, y2); R.sheet(col, N(20, (k) => [p[k], p[(k + 1) % 20], q[(k + 1) % 20], q[k]])); };
    R.ring("a", c, c, [[12.6, 0], [12.6, 1.5]], 20); wall("a", 12.7, 1.5, 58.5); wall("in", 12.3, 1.5, 58.5); for (const y of [3, 58]) R.pipe("a", ring(12.7, y), 0.006, 5, true);
    const brolly = (col, u, w, du, dw) => { const at = (y, k = 0) => [u + du * y / 60, w + dw * y / 60, y + k]; R.pipe(col, [at(4), at(12), at(46), at(66), at(68)], [0.006, 0.014, 0.03, 0.013, 0.006], 8); R.pipe("in", [at(67), at(80), [at(80)[0] + 1, at(80)[1], 83.4], [at(80)[0] + 3.6, at(80)[1], 84], [at(80)[0] + 5.6, at(80)[1], 82], [at(80)[0] + 5.8, at(80)[1], 79]], 0.0085, 6); };
    brolly("b", 9, 10, -4, -2); brolly("cloth", 17, 16, -1, 3);
  }),
  /* Suitcase that stands on four wheels: a hard shell with ribs, a zip round the middle, and handles on the top and the side. */
  suitcase: model((f, b, d, h) => {
    const foot = min(0.055, h * 0.1), m = d / 2, n = max(3, round(b / 0.075)); f.plump("a", 0, b, 0.004, m - 0.004, foot - 0.008, h - 0.012, 0.045); f.plump("a", 0, b, m + 0.004, d - 0.004, foot - 0.008, h - 0.012, 0.045); f.box("b", 0.012, b - 0.012, m - 0.008, m + 0.008, foot + 0.004, h - 0.022);
    for (const k of N(n, (k) => (k + 0.5) / n)) { const u = b * (0.1 + 0.8 * k); for (const [p, q] of [[0, 0.006], [d - 0.006, d]]) f.box("a", u - 0.012, u + 0.012, p, q, foot + 0.05, h - 0.07); }
    for (const u of [0.05, b - 0.05]) for (const w of [0.05, d - 0.05]) { f.box("b", u - 0.02, u + 0.02, w - 0.02, w + 0.02, foot * 0.7, foot + 0.004); for (const s of [-0.014, 0.004]) f.loft("b", [s, s + 0.01].map((e) => N(10, (k) => [u + e, w + foot * 0.45 * cos(PI * k / 5), foot * 0.45 + foot * 0.45 * sin(PI * k / 5)]))); }
    f.box("b", b * 0.3, b * 0.7, d - 0.06, d - 0.03, h - 0.014, h); f.pipe("b", [[b * 0.36, m, h - 0.014], [b * 0.38, m, h - 0.003], [b * 0.62, m, h - 0.003], [b * 0.64, m, h - 0.014]], 0.004, 5); f.pipe("b", [[b - 0.004, m, h * 0.42], [b + 0.004, m, h * 0.44], [b + 0.004, m, h * 0.6], [b - 0.004, m, h * 0.62]], 0.005, 5);
  }),
  /* Safe: a steel box with a thick door, a keypad, a turning knob and hinges on the left. */
  safe: model((f, b, d, h) => {
    const w = 0.022, y = h * 0.62, u = b * 0.72, s = min(b, h) * 0.055; f.box("a", 0, b, w, d, 0, h); f.box("gap", 0.012, b - 0.012, w - 0.002, w, 0.012, h - 0.012); f.box("a", 0.016, b - 0.016, 0.009, w - 0.001, 0.016, h - 0.016);
    f.box("b", u - s * 2.6, u + s * 2.6, 0.005, 0.01, y - s * 1.2, y + s * 4.2); f.box("screen", u - s * 2, u + s * 2, 0.004, 0.006, y + s * 2.6, y + s * 3.7); for (const k of N(9, (k) => k)) f.box("key", u + (k % 3 - 1) * s * 1.35 - s * 0.45, u + (k % 3 - 1) * s * 1.35 + s * 0.45, 0.0035, 0.006, y + ((k / 3 | 0) - 0.5) * s * 1.15 - s * 0.1, y + ((k / 3 | 0) - 0.5) * s * 1.15 + s * 0.65);
    disc(f, "b", b * 0.34, 0.003, 0.01, h * 0.5, min(b, h) * 0.13, 20); disc(f, "key", b * 0.34, 0, 0.004, h * 0.5, min(b, h) * 0.1, 20); f.box("b", b * 0.34 - 0.006, b * 0.34 + 0.006, -0.012, 0, h * 0.5 - min(b, h) * 0.1, h * 0.5 + min(b, h) * 0.1); for (const q of [0.2, 0.72]) f.box("b", 0.002, 0.014, 0.004, w + 0.002, h * q, h * (q + 0.1));
  }),
  /* Floor clock: a foot, a narrow case with a pendulum and three weights behind glass, and a dial at the top. */
  grandfatherClock: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 48, 25, 196), { B } = R; B("a", 0, 48, 0, 25, 0, 6); B("a", 2, 46, 1.5, 25, 6, 40); B("a", 0.8, 47.2, 0.6, 25, 40, 43); B("b", 9, 39, 1.2, 1.6, 12, 34);
    B("a", 6, 42, 20, 24, 43, 146); B("a", 6, 11, 3, 24, 43, 146); B("a", 37, 42, 3, 24, 43, 146); B("a", 11, 37, 3, 6, 43, 50); B("a", 11, 37, 3, 6, 139, 146); B("in", 11, 37, 19.6, 20, 50, 139);
    B("a", 0.8, 47.2, 0.6, 25, 146, 149.5); B("a", 3, 45, 2, 25, 149.5, 187); B("a", 1.5, 46.5, 1, 25, 187, 190); R.loft("a", [1.2, 25].map((w) => [[1.5, w, 190], [46.5, w, 190], [38, w, 193], [24, w, 196], [10, w, 193]]));
    disc(f, "b", b / 2, d * 0.06, d * 0.09, h * 168 / 196, b * 0.36, 28); disc(f, "dial", b / 2, d * 0.054, d * 0.062, h * 168 / 196, b * 0.31, 28); for (const k of N(12, (k) => k * PI / 6)) { const [u, y] = [24 + 13 * sin(k), 168 + 13 * cos(k)]; B("in", u - 0.5, u + 0.5, 1.28, 1.4, y - 0.9, y + 0.9); }
    R.sheet("in", [[[23.4, 1.2, 167], [24.6, 1.2, 167], [24.2, 1.2, 179.5], [23.8, 1.2, 179.5]], [[23.5, 1.25, 168.6], [24, 1.25, 167.4], [32, 1.25, 172], [31.8, 1.25, 172.6]]]);
    B("b", 23.6, 24.4, 13, 13.6, 66, 139); f.loft("b", [12.4, 14].map((w) => N(20, (k) => R.P(24 + 6.4 * cos(PI * k / 10), w, 66 + 6.4 * sin(PI * k / 10))))); for (const [u, y] of [[16, 92], [24, 100], [32, 86]]) { R.ring("b", u, 9.5, [[2.2, y], [2.2, y + 20]], 12); B("b", u - 0.2, u + 0.2, 9.3, 9.7, y + 20, 139); }
    B("glass", 11, 37, 3.6, 4, 50, 139); B("b", 36.2, 37, 2.6, 3, 90, 96);
  }),
  /* Bar cabinet: two doors at the bottom, bottles on a shelf with glasses hanging over them, and places for wine at the top. A wider one gets more of everything. */
  barCabinet: model((f, b, d, h) => {
    const Y = h / 1.2, t = 0.02, n = max(2, round(b / 0.4)), m = min(100, max(3, round(b / 0.16))), y = [0.12, 0.62, 0.94, 1.18].map((v) => v * Y); for (const u of [0, b - 0.025]) for (const w of [0.012, d - 0.025]) f.box("b", u, u + 0.025, w, w + 0.025, 0, h - 0.003); for (const v of y) f.box("a", 0.003, b - 0.003, 0.015, d - 0.003, v, v + t); f.box("a", 0.01, b - 0.01, d - 0.022, d - 0.01, y[0], h - t);
    for (const u of [0.004, b - 0.02]) f.box("a", u, u + 0.016, 0.03, d - 0.02, y[0], y[1]); f.doors("a", n, 0.026, b - 0.026, y[0] + t, y[1]).forEach((u, k) => f.box("metal", u + ((b - 0.05) / n / 2 - 0.04) * (k % 2 ? -1 : 1) - 0.005, u + ((b - 0.05) / n / 2 - 0.04) * (k % 2 ? -1 : 1) + 0.005, -0.012, 0.002, y[1] - 0.17, y[1] - 0.07));
    const s = (b - 0.05) / m, at = (k) => 0.025 + (k + 0.5) * s, end = d * 0.5; for (const k of N(m, (k) => k)) { const u = at(k); if (k) f.box("a", u - s / 2 - 0.005, u - s / 2 + 0.005, 0.03, d - 0.02, y[2] + t, y[3]); disc(f, "bottle", u, 0.05, 0.3, (y[2] + t + y[3]) / 2 - 0.03, 0.04, 8); disc(f, k % 2 ? "red" : "gold", u, 0.02, 0.06, (y[2] + t + y[3]) / 2 - 0.03, 0.017, 6);
      if (k % 2 === 0) f.rings(k % 4 ? "amber" : "bottle", [[0.038, 0], [0.038, 0.19], [0.014, 0.225], [0.013, 0.28]].map(([r, v]) => [u, end + 0.1, r, r, y[1] + t + v * Y]), 8); f.rings("glass", [[0.034, 0], [0.032, -0.006], [0.004, -0.012], [0.004, -0.07], [0.032, -0.1], [0.028, -0.15]].map(([r, v]) => [u, d * 0.24, r, r, y[2] + v]), 8); }
  }),
  /* Magazine rack: two sides that lean out with magazines between them, a board with a grip in the middle and legs of steel. */
  magazineRack: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 40, 35, 39), slab = (c, u1, u2, [w1, y1], [w2, y2], t) => R.loft(c, [u1, u2].map((u) => [[u, w1, y1], [u, w1 + t, y1], [u, w2 + t, y2], [u, w2, y2]])); slab("a", 1.5, 38.5, [11, 8], [2, 33], 1.2); slab("a", 1.5, 38.5, [22.8, 8], [31.8, 33], 1.2); R.B("a", 1.5, 38.5, 11, 24, 7, 8.2); R.B("a", 3, 37, 17, 18, 8, 33); for (const u of [12, 25.6]) R.B("a", u, u + 2.4, 17, 18, 33, 37.4); R.B("a", 12, 28, 16.6, 18.4, 37, 39);
    for (const u of [0.8, 39.2]) { R.pipe("b", [[u, 1.4, 0.8], [u, 10, 7.4], [u, 1, 34]], 0.006, 5); R.pipe("b", [[u, 33.6, 0.8], [u, 25, 7.4], [u, 34, 34]], 0.006, 5); R.pipe("b", [[u, 10, 7.4], [u, 25, 7.4]], 0.006, 5); } R.pipe("b", [[0.8, 1, 34], [39.2, 1, 34]], 0.006, 5); R.pipe("b", [[0.8, 34, 34], [39.2, 34, 34]], 0.006, 5);
    for (const [c, u, l, w, x] of [["red", 5, 21, 13, 7.2], ["paper", 8, 23, 14.6, 10.4], ["blue", 6, 22, 19, 22.4], ["paper", 12, 21, 20.6, 25.6]]) slab(c, u, u + l, [w, 8.4], [x, 35.4], 0.9);
  }),
  /* Key cabinet on the wall: a small box with a framed door, a knob and a key on the front. */
  keyCabinet: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 19.8, 9.5, 25), B = R.B; B("a", 0, 19.8, 1.8, 9.5, 0, 25); for (const [p, q, y1, y2] of [[0.3, 19.5, 0.3, 3], [0.3, 19.5, 22, 24.7], [0.3, 3, 3, 22], [16.8, 19.5, 3, 22]]) B("a", p, q, 0.6, 1.7, y1, y2); B("b", 3, 16.8, 1.1, 1.8, 3, 22); R.pipe("metal", N(12, (k) => [9.9 + 2.2 * cos(PI * k / 6), 0.9, 17 + 2.2 * sin(PI * k / 6)]), 0.0032, 5, true); B("metal", 9.5, 10.3, 0.6, 1.2, 6, 15); B("metal", 10.3, 12.4, 0.6, 1.2, 6.2, 7.2); B("metal", 10.3, 11.8, 0.6, 1.2, 8.4, 9.4); B("metal", 17.6, 18.8, 0, 0.6, 11.8, 13);
  }),
  /* Folding screen with four panels in a zigzag: a wooden frame round a pale cloth in each. */
  foldingScreen: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 146, 18, 170), p = (k) => [0.4 + k * 36.3, k % 2 ? 1 : 17], bar = (k, c, s1, s2, y1, y2, t) => { const A = p(k), B = p(k + 1), u = B[0] - A[0], w = B[1] - A[1], l = Math.hypot(u, w), at = (s, o, y) => [A[0] + u * s - w / l * o, A[1] + w * s + u / l * o, y]; R.loft(c, [y1, y2].map((y) => [at(s1, -t, y), at(s2, -t, y), at(s2, t, y), at(s1, t, y)])); };
    for (const k of [0, 1, 2, 3]) { bar(k, "a", 0.01, 0.07, 0, 170, 0.85); bar(k, "a", 0.93, 0.99, 0, 170, 0.85); for (const y of [6, 58, 112, 165]) bar(k, "a", 0.07, 0.93, y, y + 4, 0.7); bar(k, "b", 0.07, 0.93, 9, 166, 0.2); for (const s of [0.36, 0.64]) bar(k, "a", s - 0.01, s + 0.01, 10, 165, 0.45); }
  }),
  /* Bar cart: two shelves between four thin posts, castors, a rail to push it by, and bottles and glasses. */
  barCart: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 69.5, 38.5, 69.5), B = R.B; for (const u of [3, 66.5]) { for (const w of [1.4, 37.1]) { R.pipe("a", [[u, w, 6], [u, w, 66]], 0.008, 8); R.drum("dark", u, w - 1.2, w + 1.2, 3, 3, 12); } R.pipe("a", [[u, 1.4, 66], [u, 5, 68.6], [u, 33.5, 68.6], [u, 37.1, 66]], 0.008, 8); }
    for (const y of [14, 50]) { B("b", 2.4, 67.1, 0.8, 37.7, y, y + 1.4); for (const w of [1.4, 37.1]) R.pipe("a", [[3, w, y + 7], [66.5, w, y + 7]], 0.005, 6); for (const w of [0, 37.7]) B("a", 0.4, 69.1, w, w + 0.8, y - 0.4, y + 1.7); }
    const bottle = (c, u, w, y, r, t) => R.ring(c, u, w, [[r, y], [r, y + t * 0.55], [r * 0.36, y + t * 0.72], [r * 0.36, y + t]], 10); bottle("green", 12, 25, 51.4, 3.7, 17.4); bottle("amber", 22, 27, 51.4, 4, 16); bottle("red", 31, 24, 51.4, 3.6, 17.4); for (const u of [44, 51, 58]) R.ring("glass", u, 15, [[2.6, 51.4], [3.4, 60]], 12); bottle("green", 14, 18, 15.4, 3.8, 28); bottle("green", 24, 18, 15.4, 3.8, 28); B("a", 40, 60, 10, 28, 15.4, 17); R.ring("white", 50, 19, [[7, 17], [9, 30]], 16);
  }),
  /* Pedestal for a vase or a bust: a square foot, a round shaft with mouldings and a square top. */
  pedestal: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 30, 30, 90), at = (c, l, n = 24) => R.ring(c, 15, 15, l, n); R.B("a", 0, 30, 0, 30, 0, 7); at("b", [[13.6, 7], [14.2, 8.6], [13.6, 10.2], [11.6, 11.4], [12, 13]]); at("a", [[10.6, 13], [10.2, 76]]); f.sheet("b", N(12, (k) => { const v = PI * k / 6, q = (o, r, y) => R.P(15 + r * cos(v + o), 15 - r * sin(v + o), y); return [q(-0.07, 10.65, 16), q(0.07, 10.65, 16), q(0.07, 10.3, 73), q(-0.07, 10.3, 73)]; }), [0, 1]); at("b", [[10.8, 75], [11.4, 77], [13, 79], [14, 82]]); R.B("a", 0, 30, 0, 30, 82, 90);
  }),
  /* Writing bureau: three drawers below, a sloping front that folds down to write on, and a shelf on top. */
  writingBureau: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 82, 38, 117), B = R.B, at = (y) => 1.6 + (y - 76) * 15 / 34; R.loft("a", [0, 82].map((u) => [[u, 1.6, 10], [u, 38, 10], [u, 38, 117], [u, 15.4, 117], [u, 15.4, 109], [u, 1.6, 76]])); for (const u of [1, 76]) for (const w of [2.6, 32]) R.loft("a", [[u + 0.8, u + 4.2, w + 0.6, w + 4, 0], [u, u + 5, w, w + 5, 10]].map(([p, q, v, z, y]) => [[p, v, y], [q, v, y], [q, z, y], [p, z, y]]));
    for (const y of [13, 33.5, 54]) { B("b", 3, 79, 0.6, 2, y, y + 18.5); for (const u of [22, 60]) R.drum("metal", u, 0, 0.8, y + 9.4, 1.2, 10); } B("dark", 2, 80, 1.3, 1.7, 73.6, 76); R.loft("b", [3, 79].map((u) => [[u, at(78), 78], [u, at(107), 107], [u, at(107) - 0.9, 107.4], [u, at(78) - 0.9, 78.4]])); R.drum("metal", 41, at(102) - 1.6, at(102) - 0.5, 102, 1.1, 10); B("a", 0, 82, 14.6, 38, 115.4, 117);
  }),
});

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  rockingChair: {"group":"Furniture","m":[60.5,82,114],"f":["#8a5a38","#d8cdb8"],"modeKey":"floor","template":"rockingChair"},
  wallBedClosed: {"group":"Furniture","m":[177,40,221.3],"f":["#f4f3ef","#fdfcf8"],"modeKey":"floor","template":"wallBedClosed","pal":{"gap":"#8d8a83","metal":"#26282b"}},
  wallBedOpen: {"group":"Furniture","m":[177,231.8,221.3],"f":["#f4f3ef","#fdfcf8"],"modeKey":"floor","template":"wallBedOpen","pal":{"linen":"#e9e8e4","cover":"#55585e","pillow":"#74777d","metal":"#d5d6d6"}},
  floorMirror: {"group":"Furniture","m":[50,40,160],"f":["#bcd3dd","#2b2c2f"],"modeKey":"floor","pal":{"back":"#4a4d52"},"template":"floorMirror"},
  umbrellaStand: {"group":"Furniture","m":[26.5,26.5,85],"f":["#3a3c40","#8f3438"],"modeKey":"floor","pal":{"in":"#1d1e20","cloth":"#2f4a6b"},"template":"umbrellaStand"},
  suitcase: {"group":"Furniture","m":[45,27,67],"f":["#5a6f78","#26282b"],"modeKey":"floor","template":"suitcase"},
  safe: {"group":"Furniture","m":[35,25,25],"f":["#2b2d31","#8f959a"],"modeKey":"floor","pal":{"gap":"#121315","screen":"#7fa08a","key":"#d3d6d8"},"template":"safe"},
  grandfatherClock: {"group":"Furniture","m":[48,25,196],"f":["#6b4226","#c9a45c"],"modeKey":"floor","pal":{"in":"#1f1a17","dial":"#f4f1e6"},"template":"grandfatherClock"},
  barCabinet: {"group":"Furniture","m":[80,45,120],"f":["#8a6242","#2b2c2f"],"modeKey":"floor","pal":{"metal":"#b9955a","bottle":"#26402f","amber":"#a86a2c","red":"#8a2a30","gold":"#c9a45c"},"template":"barCabinet"},
  magazineRack: {"group":"Furniture","m":[40,35,39],"f":["#a87a4f","#2b2c2f"],"modeKey":"floor","pal":{"red":"#b0483c","paper":"#ece8dc","blue":"#4a7391"},"template":"magazineRack"},
  keyCabinet: {"group":"Furniture","m":[19.8,9.5,25],"f":["#c9a271","#e6d6b8"],"modeKey":"floor","mount":"wall","up":140,"pal":{"metal":"#8a8f94"},"template":"keyCabinet"},
  foldingScreen: {"group":"Furniture","m":[146,18,170],"f":["#5a3d2a","#efe9dc"],"modeKey":"floor","template":"foldingScreen"},
  barCart: {"group":"Furniture","m":[69.5,38.5,69.5],"f":["#b9955a","#3a2a20"],"modeKey":"floor","pal":{"dark":"#26282b","green":"#26402f","amber":"#a86a2c","red":"#8a2a30","white":"#f4f4f0"},"template":"barCart"},
  pedestal: {"group":"Furniture","m":[30,30,90],"f":["#ece8df","#d6d0c4"],"modeKey":"floor","template":"pedestal"},
  writingBureau: {"group":"Furniture","m":[82,38,117],"f":["#7a5236","#8d6243"],"modeKey":"floor","pal":{"metal":"#b9955a","dark":"#33231a"},"template":"writingBureau"},
};
