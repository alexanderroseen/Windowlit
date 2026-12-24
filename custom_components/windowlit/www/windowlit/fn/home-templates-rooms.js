/* Catalogue drawings: things that stand in a hall, a bedroom or a living room. */
import { N, model, ref, disc } from "./home-templates-base.js";

const { PI, sin, cos, min, max, round } = Math;

export const drawings = () => ({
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
});

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  rockingChair: {"group":"Furniture","m":[60.5,82,114],"f":["#8a5a38","#d8cdb8"],"modeKey":"floor","template":"rockingChair"},
  floorMirror: {"group":"Furniture","m":[50,40,160],"f":["#bcd3dd","#2b2c2f"],"modeKey":"floor","pal":{"back":"#4a4d52"},"template":"floorMirror"},
  umbrellaStand: {"group":"Furniture","m":[26.5,26.5,85],"f":["#3a3c40","#8f3438"],"modeKey":"floor","pal":{"in":"#1d1e20","cloth":"#2f4a6b"},"template":"umbrellaStand"},
  suitcase: {"group":"Furniture","m":[45,27,67],"f":["#5a6f78","#26282b"],"modeKey":"floor","template":"suitcase"},
  safe: {"group":"Furniture","m":[35,25,25],"f":["#2b2d31","#8f959a"],"modeKey":"floor","pal":{"gap":"#121315","screen":"#7fa08a","key":"#d3d6d8"},"template":"safe"},
  grandfatherClock: {"group":"Furniture","m":[48,25,196],"f":["#6b4226","#c9a45c"],"modeKey":"floor","pal":{"in":"#1f1a17","dial":"#f4f1e6"},"template":"grandfatherClock"},
};
