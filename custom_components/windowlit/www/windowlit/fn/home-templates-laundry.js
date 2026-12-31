/* Catalogue drawings: laundry room. */
import { N, few, curve, model, ref } from "./home-templates-base.js";

const { PI, sin, cos, min, max, round } = Math;

export const drawings = () => ({
  /* Washing machine with a tumble dryer on top. */
  /* Drying cabinet for clothes: a tall box with a door that opens, three racks of rails to hang things on and a timer at the top. */
  dryingCabinet: model((f, b, d, h) => {
    const t = .025, top = h - .14; for (const u of [0, b - t]) f.box("a", u, u + t, .022, d, .05, h); f.box("a", t, b - t, d - t, d, .05, h); f.box("a", t, b - t, .022, d - t, .05, .11); f.box("a", t, b - t, .022, d - t, top, h); f.box("dark", .02, b - .02, .05, d - .02, 0, .05);
    f.box("inside", t, b - t, d - t - .004, d - t, .11, top); for (const k of N(3, (k) => top - .1 - k * (top - .3) * .32)) { for (const u of [t, b - t - .015]) f.box("b", u, u + .015, .06, d - .05, k - .012, k); N(6, (i) => { const w = .08 + i * (d - .16) / 5; f.pipe("b", [[t, w, k - .006], [b - t, w, k - .006]], .005, 5); }); }
    f.box("a", 0, b, 0, .022, top + .003, h); f.knob("b", b - .1, (top + h) / 2); f.box("dark", .06, .2, -.001, .001, (top + h) / 2 - .02, (top + h) / 2 + .02); f.part("left", () => { f.box("a", 0, b, 0, .02, .052, top - .003); f.box("b", b - .05, b - .03, -.02, 0, h * .48, h * .62); });
  }),
  /* Washing machine that is filled from the top: a glass lid on a deck that slopes, and a panel at the back with a knob and a display. */
  topLoadWasher: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 69, 67, 108), B = R.B, Y = (w) => 94.6 + (w - 4) * 0.0756, side = (c, u1, u2, l) => R.loft(c, [u1, u2].map((u) => l.map(([w, y]) => [u, w, y]))), on = (t, o) => [49 + 8 * t - 0.755 * o, 98 + 9.2 * t + 0.656 * o];   // on: t of the way up the panel, o in front of it
    for (const u of [2, 62]) for (const w of [3, 60]) B("b", u, u + 5, w, w + 5, 0, 1.5); B("a", 0, 69, 1, 67, 1.5, 91); B("b", 0.6, 68.4, 1.6, 66.4, 91, 91.6); side("a", 0, 69, [[1.2, 91.6], [67, 91.6], [67, 98], [49, 98], [4, 94.6], [1.2, 93.2]]);
    side("b", 4.4, 64.6, [[4.6, Y(4.6)], [48, Y(48)], [48, Y(48) + 0.5], [4.6, Y(4.6) + 0.5]]); f.part("back", () => { side("a", 5, 64, [[5, Y(5) + 0.5], [47.6, Y(47.6) + 0.5], [47.6, Y(47.6) + 1.8], [5, Y(5) + 1.6]]); side("b", 7.6, 61.4, [[9, Y(9) + 1.4], [45, Y(45) + 1.4], [45, Y(45) + 2.1], [9, Y(9) + 1.95]]); });
    R.loft("a", [[3, 66, 49, 67, 98], [5, 64, 57, 67, 107.2], [6.4, 62.6, 58.4, 66.4, 108]].map(([u1, u2, w1, w2, y]) => [[u1, w1, y], [u2, w1, y], [u2, w2, y], [u1, w2, y]])); R.pipe("metal", [on(0.5, 0), on(0.5, 2.6)].map(([w, y]) => [34.5, w, y]), 0.027, 18); side("b", 44, 56.5, [on(0.2, -0.2), on(0.84, -0.2), on(0.84, 0.35), on(0.2, 0.35)]);
  }),
  washerDryerStack: model((f, b, d, h) => {
    const y = (v) => v * h / 1.75, m = b / 2, disc = (c, u, v, r, w1, w2, n = 24) => f.pipe(c, [[u, w1, y(v)], [u, w2, y(v)]], r * min(b / 0.61, h / 1.75), n), box = (c, u1, u2, w1, w2, v1, v2) => f.box(c, u1, u2, w1, w2, y(v1), y(v2));
    box("a", 0, b, 0.01, d, 0, 0.85); box("metal", 0, b, 0.005, d, 0.85, 0.88); box("a", 0.005, b - 0.005, 0.01, d, 0.88, 1.75);
    box("panel", 0.02, b - 0.02, -0.002, 0.01, 0.72, 0.83); box("b", 0.06, m + 0.02, -0.006, -0.002, 0.75, 0.8); disc("metal", b - 0.16, 0.775, 0.025, -0.002, -0.02, 12);
    f.part("left", () => { disc("panel", m, 0.42, 0.22, 0.01, -0.02); disc("b", m, 0.42, 0.18, -0.02, -0.025); disc("window", m, 0.42, 0.13, -0.025, -0.03); });
    box("grille", 0.03, b - 0.03, 0.002, 0.01, 0.92, 1.06); for (const k of N(6, (k) => 0.935 + 0.021 * k)) box("gap", 0.05, b - 0.05, -0.002, 0.002, k, k + 0.008);
    box("gap", 0.04, b - 0.04, 0.006, 0.01, 1.09, 1.59); box("panel", 0.05, b - 0.05, -0.015, 0.006, 1.1, 1.58); box("panel", 0.02, b - 0.02, -0.002, 0.01, 1.62, 1.73); disc("metal", b - 0.2, 1.675, 0.025, -0.002, -0.02, 12); box("b", 0.06, 0.16, -0.006, -0.002, 1.66, 1.7);
  }),
  /* Steel laundry sink on a white stand, with a mixer tap and a tiled splashback. */
  standingLaundrySink: model((f, b, d, h) => {
    const { B, ring } = ref(f, b, d, h, 73, 55.5, 150); for (const u of [13.6, 60.6]) { for (const w of [2.5, 49.5]) B("b", u, u + 2.8, w, w + 3, 0, 73); B("b", u, u + 2.8, 5.5, 49.5, 18, 20.8); } for (const w of [2.5, 49.5]) B("b", 16.4, 60.6, w, w + 3, 18, 20.8);
    for (const [p, q, r, s] of [[12, 65, 1, 3], [12, 65, 53, 54.5], [12, 14, 3, 53], [63, 65, 3, 53]]) B("a", p, q, r, s, 73, 90); B("a", 12, 65, 1, 54.5, 73, 74.2); B("a", 11, 66, 0, 1, 89.2, 90); ring("a", 38.5, 50.5, [[1.7, 90], [1.7, 106]], 10); B("a", 37.5, 39.5, 19, 50.5, 103, 105);
    B("grout", 0, 73, 54.9, 55.5, 90, 150); const [n, m] = few(1200, max(2, round(b / 0.146)), max(2, round(h * 0.4 / 0.15))); for (const i of N(n, (i) => i)) for (const j of N(m, (j) => j)) B("tile", 73 * i / n + 0.2, 73 * (i + 1) / n - 0.2, 54.5, 54.9, 90 + 60 * j / m + 0.2, 90 + 60 * (j + 1) / m - 0.2);
  }),
  /* Laundry sorter: a tube frame with wire baskets that pull out. */
  wireBasketTower: model((f, b, d, h) => {
    const t = 0.02, n = max(2, round(h / 0.21)), s = h / n; for (const u of [0, b - t]) for (const w of [0, d - t]) f.box("a", u, u + t, w, w + t, 0, h); for (const y of [0, h - t]) { for (const w of [0, d - t]) f.box("a", t, b - t, w, w + t, y, y + t); for (const u of [0, b - t]) f.box("a", u, u + t, t, d - t, y, y + t); }
    for (const k of N(n, (k) => k)) { const y = k * s + s * 0.2, z = y + s * 0.75, e = 0.025; f.sheet("b", [[[e, e, y], [b - e, e, y], [b - e, d - e, y], [e, d - e, y]]]); f.pipe("b", [[e, e, z], [b - e, e, z], [b - e, d - e, z], [e, d - e, z]], 0.004, 4, true);
      const wire = (u, w, v, x) => f.sheet("b", [[[u, w, y], [v, x, y], [v, x, z], [u, w, z]]]); for (const q of N(11, (q) => (q + 0.5) / 11)) for (const w of [e, d - e]) wire(b * q, w, b * q + 0.004, w); for (const q of N(9, (q) => (q + 0.5) / 9)) for (const u of [e, b - e]) wire(u, d * q, u, d * q + 0.004); }
  }),
  /* Wall-hung sink for a utility room with a tap and a waste pipe. */
  utilitySink: model((f, b, d, h) => {
    const rim = h - 0.18, g = min(0.15, h * 0.16), O = (i, j, y) => { const q = min(b, d) * 0.2, u1 = b * i, u2 = b - u1, w1 = d * j; return [[u1 + q, w1, y], [u2 - q, w1, y], [u2, w1 + q, y], [u2, d, y], [u1, d, y], [u1, w1 + q, y]]; }, I = (i, y) => [[i * 2, i, y], [b - i * 2, i, y], [b - i, i * 2, y], [b - i, d - 0.1, y], [i, d - 0.1, y], [i, i * 2, y]];
    f.loft("a", [O(0.2, 0.4, rim - g), O(0.03, 0.05, rim - g * 0.45), O(0, 0, rim - 0.02), O(0, 0, rim), I(0.03, rim), I(0.06, rim - g * 0.7)]); f.rings("b", [[b / 2, d * 0.42, 0.022, 0.022, rim - g * 0.7], [b / 2, d * 0.42, 0.022, 0.022, rim - g * 0.7 + 0.004]], 12);
    const w = d - 0.045, H = 0.168, r = d * 0.45; f.pipe("b", curve([[b / 2, w, rim], [b / 2, w, rim + H * 0.8], [b / 2, w - r * 0.35, rim + H], [b / 2, w - r * 0.8, rim + H * 0.94], [b / 2, w - r, rim + H * 0.76]], 4), 0.011, 12); for (const s of [-1, 1]) f.box("b", b / 2 + s * 0.055 - 0.025, b / 2 + s * 0.055 + 0.025, w - 0.01, w + 0.01, rim, rim + 0.025);
    f.rings("a", [[b / 2, d * 0.7, 0.02, 0.02, 0], [b / 2, d * 0.7, 0.02, 0.02, rim - g]], 10);
  }),
  dryingRack: model((f, b, d, h) => {
    const y = h * 0.86, p = b * 0.29, q = b - p, r = 0.008, e = 0.02, Z = [e, d - e]; for (const w of Z) { f.pipe("b", [[0.01, w, h - r], [p, w, y], [q, w, y], [b - 0.01, w, h - r]], r, 5); f.pipe("b", [[p + 0.02, w, y], [q + b * 0.03, w, r]], r, 5); f.pipe("b", [[q - 0.02, w, y], [p - b * 0.03, w, r]], r, 5); }
    for (const [u, v] of [[0.01, h - r], [p, y], [q, y], [b - 0.01, h - r], [q + b * 0.03, r], [p - b * 0.03, r]]) f.pipe("b", [[u, e, v], [u, d - e, v]], r, 5);
    const n = max(3, round(d / 0.09)); N(n - 1, (k) => { const w = e + (d - 2 * e) * (k + 1) / n; f.pipe("a", [[0.01, w, h - r], [p, w, y], [q, w, y], [b - 0.01, w, h - r]], 0.0045, 4); });
  }),
  ironingBoard: model((f, b, d, h) => {
    const w = d / 2, T = min(1.05, b * 0.8), line = [[0, 0.06], [b * 0.05, 0.3], [b * 0.16, 0.6], [b * 0.34, 0.92], [b * 0.5, 1], [T, 1]], y = h - 0.035, o = [...line.map(([u, k]) => [u, w - k * w]), ...line.slice().reverse().map(([u, k]) => [u, w + k * w])];
    f.loft("a", [[0.012, y], [0, y + 0.012], [0, h - 0.008], [0.008, h]].map(([i, v]) => o.map(([u, z]) => [min(T - i, max(i, u)), z + (z < w ? i : -i), v]))); f.box("b", T, b, w - w * 0.7, w + w * 0.7, y, y + 0.012); for (const z of [-0.7, 0.62]) f.box("b", T - 0.05, b, w + z * w, w + z * w + 0.015, y - 0.012, y + 0.03);
    const foot = (u) => f.pipe("b", [[u, 0.02, 0.012], [u, d - 0.02, 0.012]], 0.012, 6); foot(b * 0.12); foot(b * 0.82); for (const z of [w - 0.06, w + 0.06]) f.pipe("b", [[b * 0.12, z, 0.012], [T * 0.86, z * 0.6 + w * 0.4, y]], 0.011, 6); f.pipe("b", [[b * 0.82, w, 0.012], [b * 0.24, w, y]], 0.013, 6);
  }),
  laundryBasket: model((f, b, d, h) => {
    const u = b / 2, w = d / 2, n = min(200, max(5, round(h / 0.075))), y = h - 0.03, R = (k) => 0.84 + 0.13 * k; f.rings("a", N(2 * n, (j) => { const k = (j >> 1) + (j % 2 ? 0.86 : 0.06), q = R(k / n) - (j % 2 ? 0 : 0.03); return [u, w, u * q, w * q, y * k / n]; }), 22);
    f.rings("b", [[u, w, u * 0.97, w * 0.97, y - 0.012], [u, w, u, w, y], [u, w, u, w, h - 0.006], [u, w, u * 0.96, w * 0.96, h]], 22); f.sheet("shade", [N(22, (k) => [u + u * 0.88 * cos(2 * PI * k / 22), w + w * 0.88 * sin(2 * PI * k / 22), h + 0.001])], [0]);
    f.soft("cloth", u - u * 0.62, u + u * 0.3, w - w * 0.5, w + w * 0.55, h - 0.03, h + 0.012, 0.012); for (const s of [-1, 1]) f.box("b", u + s * u * 0.95 - 0.006, u + s * u * 0.95 + 0.006, w - 0.055, w + 0.055, h - 0.1, h - 0.07);
  }),
  wallDryingRack: model((f, b, d, h) => {
    const r = 0.008, n = max(3, round(d / 0.12)), s = (d - 0.03) / n, y = [r, h - r]; f.box("b", 0, b, d - 0.018, d, 0, h);
    for (const u of [0.03, b - 0.03]) for (const o of [0, 1]) f.pipe("b", N(n + 1, (k) => [u + (o ? 0.008 : -0.008), d - 0.02 - k * s, y[(k + o) % 2]]), 0.007, 4);
    N(n, (k) => { for (const o of [0, 1]) f.pipe("a", [[0.004, d - 0.02 - (k + 1) * s, y[(k + 1 + o) % 2]], [b - 0.004, d - 0.02 - (k + 1) * s, y[(k + 1 + o) % 2]]], r, 6); });
  }),
  /* Cleaning trolley: a tray on castors with two buckets and a press on the left, a sack with a lid and a shelf on the right, a mop and a rail to push it by. */
  cleaningTrolley: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 99, 54, 114), B = R.B, tub = (c, u1, u2, w1, w2, y1, y2) => R.loft(c, [[2, y1], [0, y2 - 2], [-0.8, y2 - 2], [-0.8, y2]].map(([i, y]) => [[u1 + i, w1 + i, y], [u2 - i, w1 + i, y], [u2 - i, w2 - i, y], [u1 + i, w2 - i, y]])); B("a", 0, 94, 0, 54, 12, 16); for (const u of [10, 84]) for (const w of [7, 47]) { R.roll("dark", u - 1.6, u + 1.6, w, 5, 5, 14); B("metal", u - 2.4, u + 2.4, w - 2, w + 2, 9, 12); }
    tub("blue", 5, 31, 10, 44, 16, 42); tub("red", 33, 57, 10, 44, 16, 42); B("water", 7, 29, 12, 42, 41.6, 42.3); B("water", 35, 55, 12, 24, 41.6, 42.3); B("dark", 34, 56, 24, 43, 42, 58); for (const k of N(5, (k) => k)) B("metal", 36 + k * 4, 37.4 + k * 4, 23.6, 24.2, 43, 57); R.pipe("metal", [[56.4, 30, 56], [58, 30, 78], [58, 20, 86]], 0.009, 6);
    for (const w of [7, 47]) { R.pipe("metal", [[60, w, 14], [60, w, 104]], 0.012, 8); R.pipe("metal", [[91, w, 14], [91, w, 98], [94, w, 104], [97.6, w, 106]], 0.012, 8); } R.pipe("metal", [[97.6, 7, 106], [97.6, 47, 106]], 0.013, 8); for (const y of [92, 104]) R.pipe("metal", [[60, 7, y], [60, 47, y]], 0.01, 6);
    tub("a", 61, 90, 7, 47, 98, 106); R.loft("b", [[5, 20], [1, 30], [1, 84], [0, 88]].map(([i, y]) => [[63 + i, 9 + i, y], [89 - i, 9 + i, y], [89 - i, 45 - i, y], [63 + i, 45 - i, y]])); B("a", 61.5, 90, 8, 46, 88, 91); R.pipe("metal", [[8, 47, 16], [8, 47, 114]], 0.011, 8); B("blue", 4, 12, 45, 49, 44, 52); for (const [c, u] of [["blue", 67], ["red", 76], ["white", 84]]) R.ring(c, u, 26, [[2.8, 100], [2.8, 109], [1, 111], [1, 113.4]], 10);
  }),
  /* Mop bucket on castors with a press over the back half and the handle of the press sticking up. */
  mopBucket: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 38, 52, 96), B = R.B, O = (i, y, w2 = 52) => [[i + 5, i, y], [33 - i, i, y], [38 - i, i + 5, y], [38 - i, w2 - i - 5, y], [33 - i, w2 - i, y], [i + 5, w2 - i, y], [i, w2 - i - 5, y], [i, i + 5, y]]; for (const u of [8, 30]) for (const w of [9, 43]) { R.roll("dark", u - 1.4, u + 1.4, w, 3.8, 3.8, 12); B("dark", u - 2, u + 2, w - 2, w + 2, 6.4, 9); }
    R.loft("a", [O(5, 8), O(1, 36), O(0, 36.4), O(0, 39)]); R.loft("water", [O(2.4, 38.9), O(2.4, 39.2)]); R.loft("b", [[7, 30, 6], [5, 34, 3], [5, 56, 1], [4, 58, 0]].map(([i, y, q]) => [[i, 22 + q, y], [38 - i, 22 + q, y], [38 - i, 48, y], [i, 48, y]])); B("dark", 6.4, 31.6, 24.6, 46, 57.4, 58.2); B("a", 8, 30, 27, 30, 50, 62); R.pipe("b", [[33.4, 40, 48], [33.4, 40, 62], [33.4, 34, 92]], 0.011, 8); R.pipe("a", [[33.4, 35.6, 83], [33.4, 33.6, 94.6]], 0.015, 8); R.pipe("metal", [[1, 10, 37], [1, 4, 45], [10, 1.4, 48], [28, 1.4, 48], [37, 4, 45], [37, 10, 37]], 0.004, 5);
  }),
});

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  washerDryerStack: {"group":"Laundry","m":[60,69,175],"f":["#fdfbf6","#2f3033"],"linking":["binary_sensor","sensor"],"modeKey":"floor","template":"washerDryerStack","pal":{"metal":"#b9bbbf","window":"#56677f","grille":"#a3aab3","gap":"#a3a39d"}},
  topLoadWasher: {"group":"Laundry","m":[69,67,108],"f":["#f4f4f2","#3a3d42"],"linking":["binary_sensor","sensor"],"modeKey":"floor","template":"topLoadWasher","pal":{"metal":"#c4c8cc"}},
  dryingCabinet: {"group":"Laundry","m":[59.5,61,190],"f":["#f4f4f2","#8a9099"],"linking":["binary_sensor","sensor"],"modeKey":"floor","template":"dryingCabinet","pal":{"inside":"#dcdedd","dark":"#4a4e54"}},
  standingLaundrySink: {"group":"Laundry","m":[73,55.5,150],"f":["#b9bdc2","#fdfbf6"],"modeKey":"floor","template":"standingLaundrySink","pal":{"tile":"#ecebe6","grout":"#a3a39d"}},
  wireBasketTower: {"group":"Laundry","m":[42,36,85],"f":["#8f959c","#b9bdc2"],"modeKey":"floor","template":"wireBasketTower"},
  utilitySink: {"group":"Laundry","m":[45,35,110],"f":["#fdfbf6","#9aa0a8"],"modeKey":"floor","template":"utilitySink"},
  dryingRack: {"group":"Laundry","m":[180,55,105],"f":["#f2f0ea","#9aa0a8"],"modeKey":"floor","template":"dryingRack"},
  ironingBoard: {"group":"Laundry","m":[112,37,75],"f":["#8a97a5","#c9ccd1"],"modeKey":"floor","template":"ironingBoard"},
  laundryBasket: {"group":"Laundry","m":[45,36,58],"f":["#c9a77c","#8f7350"],"modeKey":"floor","template":"laundryBasket","pal":{"shade":"#4f4234","cloth":"#e9e6df"}},
  wallDryingRack: {"group":"Laundry","m":[78,46,18.6],"f":["#f2f0ea","#9aa0a8"],"modeKey":"floor","mount":"wall","up":150,"template":"wallDryingRack"},
  cleaningTrolley: {"group":"Laundry","m":[99,54,114],"f":["#d3d7da","#e0b23a"],"modeKey":"floor","pal":{"blue":"#3f6fa3","red":"#b3322f","white":"#f4f4f0","dark":"#33363a","metal":"#a9aeb4","water":"#a9c3cc"},"template":"cleaningTrolley"},
  mopBucket: {"group":"Laundry","m":[38,52,96],"f":["#e0b23a","#4a4d52"],"modeKey":"floor","pal":{"water":"#a9c3cc","dark":"#26282b","metal":"#a9aeb4"},"template":"mopBucket"},
};
