/* Catalogue drawings: small things on a worktop, and what stands by it. At most 400 triangles each, because a kitchen has many of them. */
import { N, model, ref, wheel, disc } from "./home-templates-base.js";

const { PI, sin, cos, min, max, round } = Math;

export const drawings = () => ({
  /* Wall oven with two ovens above each other: a panel with a clock at the top, two doors with a window and a round handle each, and a grille at the bottom. */
  doubleWallOven: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 75.6, 68, 129.2), B = R.B; B("case", 1.4, 74.2, 9.6, 68, 0.4, 128.8); B("a", 0, 75.6, 6.1, 9.6, 118.7, 129.2); B("b", 5.2, 70.4, 5.7, 6.1, 119.9, 128); B("screen", 33.6, 41.6, 5.3, 5.7, 121.6, 125.4); B("a", 0.3, 75.3, 6.8, 9.6, 0, 3.4); B("case", 5, 70.6, 6.4, 6.8, 1.2, 2.2);
    const door = (y1, y2) => { B("a", 0.3, 75.3, 6.1, 9.4, y1, y2); B("b", 5.2, 70.4, 5.7, 6.1, y1 + 17.3, y2 - 7); R.pipe("a", [[4.6, 1.5, y2 - 2.8], [71, 1.5, y2 - 2.8]], 0.013, 10); for (const u of [5.4, 67.2]) B("a", u, u + 3, 1.5, 6.1, y2 - 3.7, y2 - 1.9); }; door(4, 60.2); f.part("down", () => door(61, 118));
  }),
  /* Tall cabinet for an oven and a microwave: two drawers, a place for each of them and a cupboard door over the microwave. The fronts have a groove to hold instead of handles. */
  ovenMicroHousing: model((f, b, d, h) => {
    const { B } = ref(f, b, d, h, 60, 62, 208), front = (y1, y2, low) => { B("a", 0.2, 59.8, 0, 1.9, low ? y1 + 3 : y1, low ? y2 : y2 - 3); B("groove", 0.2, 59.8, 1.1, 1.9, low ? y1 : y2 - 3, low ? y1 + 3 : y2); };
    for (const u of [0, 58.2]) B("b", u, u + 1.8, 2, 62, 8, 208); B("b", 1.8, 58.2, 61, 62, 8, 208); for (const y of [8, 67.2, 127.2, 167.2, 206.2]) B("b", 1.8, 58.2, 2, 61, y, y + 1.8); B("b", 0.4, 59.6, 7, 61, 0, 8);
    front(8.2, 47.8); front(48.2, 67.8); front(168.2, 207.8, true);
  }),
  /* Base cabinet with a drawer over its doors. What one holds is a groove along the top of every front, and the plinth is white. */
  topHandleBaseCabinet: model((f, b, d, h) => {
    const t = min(0.04, h * 0.06), p = min(0.1, h * 0.12), e = 0.03, y = h - t, m = y - (y - p) * 0.27, g = min(0.03, h * 0.05), n = max(1, round(b / 0.45)), s = b / n; f.box("b", 0, b, 0, d, y, h); f.box("carcass", 0, b, e + 0.02, d, p, y); f.box("plinth", 0.004, b - 0.004, e + 0.06, d, 0, p);
    const front = (u1, u2, y1, y2) => { f.box("a", u1 + 0.002, u2 - 0.002, e, e + 0.019, y1 + 0.002, y2 - g); f.box("groove", u1 + 0.002, u2 - 0.002, e + 0.011, e + 0.019, y2 - g, y2 - 0.002); }; front(0, b, m, y); N(n, (k) => front(k * s, (k + 1) * s, p, m));
  }),
  /* Kettle on its round base: a body that gets narrower, a spout on the left and a handle on the right. */
  kettle: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 23.8, 15.8, 25.8), u = 9.9, w = 7.9;
    R.ring("b", u, w, [[7.9, 0], [7.6, 2]], 16); R.ring("a", u, w, [[7.3, 2.2], [7.4, 6], [6, 22]], 16); R.ring("b", u, w, [[5.9, 22], [4.7, 23.6]], 14); R.ring("b", u, w, [[1.3, 23.5], [1.6, 25.8]], 8);
    R.loft("a", [[[4.4, 5.8, 14.5], [4.4, 10, 14.5], [3.8, 7.9, 14.5]], [[5, 4.6, 22], [5, 11.2, 22], [0, 7.9, 22.4]]]);
    R.pipe("b", [[14, 7.9, 20.6], [20.6, 7.9, 21.6], [22.8, 7.9, 18.5], [22, 7.9, 8], [16.6, 7.9, 5]], [0.009, 0.01, 0.01, 0.009, 0.008], 6); R.B("water", 9.3, 10.5, 0.45, 1.6, 7, 16);
  }),
  /* Toaster for two slices, side by side with the long way across: two slots, a lever and a dial on the right. */
  toaster: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 31, 19.5, 19.8); R.B("b", 1.5, 28.7, 1.5, 18, 0, 2); f.plump("a", 0, b * 30.2 / 31, 0, d, h * 0.08, h * 0.97, 0.045); R.B("b", 3, 27.2, 3.4, 16.1, 19, 19.5);
    for (const w of [5.2, 11.2]) R.B("slot", 5, 25.2, w, w + 3.1, 19.3, 19.8); R.B("slot", 30, 30.3, 9.5, 10, 6, 15); R.B("b", 30, 31, 7.8, 11.7, 13.6, 15); wheel(f, "b", b * 30.1 / 31, b * 30.8 / 31, d * 0.22, h * 0.36, d * 0.085, h * 0.085, 10);
  }),
  /* Air fryer: a rounded body with a sloping screen above a drawer with a handle. */
  airFryer: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 26.4, 36, 29.5); f.plump("a", 0, b, d * 0.09, d, h * 0.02, h, min(b, d) * 0.24); R.B("b", 4, 22.4, 8, 32, 0, 1.2); R.soft("b", 3.4, 23, 1.8, 6, 3, 15.5, 0.015);
    R.B("grip", 11.2, 15.2, 0, 2.4, 8.2, 11); R.loft("grip", [[[11.6, 0, 9], [14.8, 0, 9], [14.8, 2, 14.2], [11.6, 2, 14.2]], [[11.6, 0.6, 9], [14.8, 0.6, 9], [14.8, 3, 14.2], [11.6, 3, 14.2]]]); R.B("screen", 7.2, 19.2, 3, 3.6, 17.4, 22.4); R.B("mark", 11.6, 14.8, 2.9, 3.1, 19.2, 20.6); R.B("grip", 8, 18.4, 35.6, 36.3, 14, 22);
  }),
  /* Kitchen machine with a head that tips up: a foot, a column, a long rounded head and a steel bowl under it. The front is where the head ends. */
  standMixer: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 24, 37, 36), u = 11; R.soft("a", 3, 19, 1, 36, 0, 4, 0.015); R.loft("a", [[[7, 26, 3.6], [15, 26, 3.6], [15.6, 36, 3.6], [6.4, 36, 3.6]], [[8, 27, 25], [14, 27, 25], [14, 35, 25], [8, 35, 25]]]);
    f.loft("a", [[1, 4], [2.5, 5.3], [9, 6], [28, 6.2], [35, 5], [37, 2.4]].map(([w, r]) => N(10, (k) => R.P(u + r * 0.95 * cos(PI * (k + 0.5) / 5), w, 29.7 + r * sin(PI * (k + 0.5) / 5)))));
    f.loft("b", [0, 1.2].map((w) => N(8, (k) => R.P(u + 2.8 * cos(PI * k / 4), w, 29.7 + 2.8 * sin(PI * k / 4)))));
    R.ring("b", u, 12.6, [[5, 4], [7.6, 6], [10.4, 12.5], [10.8, 19]], 12); R.ring("in", u, 12.6, [[10.2, 19], [10.2, 19.1]], 12); R.pipe("b", [[u, 11, 19], [u, 11, 25]], 0.012, 6); R.pipe("b", [[21.4, 12.6, 17], [23.6, 12.6, 16], [23.4, 12.6, 9.5], [19.6, 12.6, 8.5]], 0.005, 4);
  }),
  /* Dish rack: a tray, a steel frame with a row of plates on edge, and a box for the cutlery on the right. */
  dishRack: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 51, 32, 16), t = 0.6, wire = (c, u1, u2, w1, w2, y1, y2) => R.B(c, u1, u2, w1, w2, y1, y2); R.B("b", 0, 51, 0, 32, 0, 1.6);
    for (const y of [3, 9.4]) { for (const w of [2, 30 - t]) wire("a", 2, 49, w, w + t, y, y + t); for (const u of [2, 49 - t]) wire("a", u, u + t, 2, 30, y, y + t); } for (const u of [2, 49 - t]) for (const w of [2, 30 - t]) wire("a", u, u + t, w, w + t, 1.6, 10);
    for (const i of N(6, (i) => 6 + i * 4.6)) wire("a", i, i + t * 0.7, 9, 9 + t * 0.7, 3, 11.5); wire("a", 2, 40, 9, 9 + t, 3, 3 + t);
    for (const i of [0, 1, 2, 4]) f.loft("plate", [7.6, 8.4].map((q) => N(8, (k) => R.P(q + i * 4.6 + 0.6 * sin(PI * k / 4), 16 + 7.2 * cos(PI * k / 4), 8.8 + 7.2 * sin(PI * k / 4)))));
    R.B("b", 41.5, 48, 5, 27, 3, 13); for (const w of [8, 17]) wire("a", 44, 45.4, w, w + 0.5, 12, 16);
  }),
  /* Bins for sorting: one lid, one pedal and one label for every 20 cm, so a wider one has room for more. */
  recyclingBins: model((f, b, d, h) => {
    const n = max(2, round(b / 0.2)), s = b / n, y = h * 0.87; f.box("b", 0.01, b - 0.01, d * 0.1, d - 0.01, 0, 0.03); f.box("a", 0, b, d * 0.06, d, 0.025, y);
    for (const k of N(n, (k) => k)) { const u = k * s; f.soft("b", u + 0.002, u + s - 0.002, d * 0.045, d, y, h, 0.02); f.box("b", u + s * 0.32, u + s * 0.68, 0, d * 0.12, 0.012, 0.024); f.box(["paper", "food", "rest"][k % 3], u + s * 0.32, u + s * 0.68, d * 0.06 - 0.001, d * 0.07, y - 0.13, y - 0.13 + s * 0.36); if (k) f.box("b", u - 0.0015, u + 0.0015, d * 0.06 - 0.001, d * 0.07, 0.03, y); }
  }),
  /* Espresso machine, seen from where you stand and make coffee: a drip tray, a group with its handle, a steam pipe on the right and a rail for cups. */
  espressoMachine: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 29, 39, 34), B = R.B; B("b", 2, 27, 5, 36, 0, 1.6); B("a", 0, 29, 2, 39, 1.6, 6.6); B("steel", 2, 27, 3, 15, 6.6, 7); for (const w of [7, 11]) B("b", 4, 25, w, w + 1, 7, 7.2);
    B("a", 1, 28, 17, 38, 6.6, 23); B("steel", 2.5, 26.5, 16.7, 17, 8, 22); R.soft("a", 0, 29, 6, 39, 22.4, 31.6, 0.012); B("steel", 2, 27, 8, 37, 31.6, 31.9); R.pipe("steel", [[2, 8, 33.6], [27, 8, 33.6], [27, 37, 33.6], [2, 37, 33.6]], 0.004, 4, true); for (const u of [2, 27]) B("steel", u - 0.4, u + 0.4, 7.6, 8.4, 31.6, 33.6);
    R.ring("steel", 13, 11, [[3.8, 17.6], [3.8, 22.6]], 8); R.ring("b", 13, 11, [[3.3, 15.4], [3.5, 17.6]], 8); R.pipe("b", [[13, 8, 16.4], [13, 0, 15.6]], [0.009, 0.013], 6); B("steel", 12, 14, 10, 12, 13.6, 15.4);
    R.pipe("steel", [[24.5, 9, 22.6], [25, 7, 19], [25.4, 6, 9.5]], 0.004, 5); disc(f, "dial", b * 5.5 / 29, d * 5.7 / 39, d * 6.1 / 39, h * 0.8, b * 0.075, 12); for (const u of [17, 21.5]) B("b", u, u + 1.8, 5.4, 6.2, 26.2, 28);
  }),
  /* Rice cooker: a rounded pot with a lid that has a steam vent and a catch, and a panel in front. */
  riceCooker: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 26.1, 38.6, 24), r = min(b, d) * 0.3; R.B("b", 4, 22, 7, 34, 0, 1); f.plump("a", 0, b, d * 0.03, d, h * 0.035, h * 0.72, r); f.plump("b", b * 0.02, b * 0.98, d * 0.05, d * 0.98, h * 0.6, h * 0.96, r); R.B("steel", 9.5, 16.5, 26, 32, 23, 24);
    R.loft("panel", [[[7, 0, 5], [19, 0, 5], [19, 3, 5], [7, 3, 5]], [[7, 0.6, 14], [19, 0.6, 14], [19, 3, 14], [7, 3, 14]]]); R.B("light", 9.6, 16.4, 0, 0.7, 9.4, 12.6); for (const u of [8.4, 11.8, 15.2]) R.B("steel", u, u + 2.4, 0, 0.5, 6.2, 7.6); R.B("steel", 11, 15, 1.4, 4, 15.6, 17.6);
  }),
  /* Blender: a base with a dial, a jug of glass with something red in it, a lid and a handle on the right. */
  blender: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 18.6, 20, 42.5), u = 8, w = 10.4; R.loft("a", [[8, 9.6, 0], [8, 9.6, 5], [6.2, 7, 13.4], [5.2, 5.6, 14.2]].map(([p, q, y]) => { const i = p * 0.3; return [[u - p, w - q + i, y], [u - p + i, w - q, y], [u + p - i, w - q, y], [u + p, w - q + i, y], [u + p, w + q - i, y], [u + p - i, w + q, y], [u - p + i, w + q, y], [u - p, w + q - i, y]]; }));
    disc(f, "b", b * u / 18.6, 0, d * 0.09, h * 0.12, b * 0.13, 12); R.ring("b", u, w, [[5.1, 14.2], [5.3, 16.6]], 12); R.ring("berry", u, w, [[4.6, 16.7], [5.9, 27.5]], 10); R.ring("glass", u, w, [[5.2, 16.6], [7.4, 37]], 14); R.ring("b", u, w, [[7.6, 36.6], [7.5, 39.4]], 14); R.ring("b", u, w, [[3, 39.4], [2.6, 42.5]], 8);
    R.pipe("b", [[14.6, w, 34.6], [17.4, w, 34], [17.8, w, 29], [16.4, w, 21.6], [13.4, w, 20.6]], 0.008, 5);
  }),
  /* Fruit bowl with apples, an orange, a lemon and a banana. */
  fruitBowl: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 28, 28, 10), ball = (c, u, w, y, r) => R.ring(c, u, w, [[r * 0.55, y - r * 0.85], [r, y - r * 0.25], [r * 0.92, y + r * 0.45], [r * 0.35, y + r * 0.95]], 6); R.ring("a", 14, 14, [[5.5, 0], [6, 1], [11.4, 3.4], [14, 7.2], [13.3, 7.4], [10.4, 4], [4, 2.2]], 12);
    ball("red", 9.4, 10.4, 5.8, 3.7); ball("red", 18, 9.6, 5.7, 3.6); ball("orange", 14.6, 18, 5.9, 3.9); ball("lemon", 8, 17.4, 5.8, 3.1); R.pipe("lemon", [[21, 20.5, 5.6], [22.6, 16, 8.2], [20.6, 11.6, 9], [17, 9, 9.3]], [0.006, 0.016, 0.016, 0.006], 5); R.B("b", 9.1, 9.6, 10.1, 10.6, 9, 9.9);
  }),
  /* Ice maker: a rounded box with a lid that has a window, a panel in front and slots for the air on the sides. */
  iceMaker: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 22, 29, 27); R.B("b", 2, 20, 3, 27, 0, 1); f.plump("a", 0, b, d * 0.01, d, h * 0.03, h * 0.88, 0.03); R.soft("b", 0.8, 21.2, 0.8, 28.4, 23.4, 26.7, 0.008); R.B("window", 4, 18, 8, 23, 26.5, 27); R.B("panel", 3, 19, 0, 0.6, 16.5, 21.5); for (const u of [5, 9.8, 14.6]) R.B("light", u, u + 2.4, -0.05, 0.2, 18, 20);
    for (const u of [-0.15, 21.85]) for (const y of [7, 9.4, 11.8, 14.2]) R.B("b", u, u + 0.3, 8, 22, y, y + 1);
  }),
  /* Water dispenser on the floor: a cabinet with one tap for cold and one for room temperature over a drip tray, and a big bottle upside down on top. */
  waterCooler: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 33, 33, 139), B = R.B; f.plump("a", 0, b, d * 0.1, d, 0, h * 101 / 139, 0.035); B("b", 5, 28, 2.8, 3.4, 60, 93); B("a", 5.5, 27.5, 2.6, 2.9, 88, 92.4); B("b", 6, 27, 0, 3.4, 56, 58.4); B("tray", 7.4, 25.6, 0.6, 3, 58.4, 58.7);
    for (const [c, u] of [["cold", 11], ["b", 22]]) { B("tray", u - 1.4, u + 1.4, 0.8, 3, 78, 82); B(c, u - 1.1, u + 1.1, 0.2, 2.8, 82, 84); B("tray", u - 0.7, u + 0.7, 1, 2.2, 75.6, 78); } B("b", 4, 29, 3, 3.4, 51.6, 52); B("b", 4, 29, 3, 3.4, 8, 8.4); B("b", 26, 27.4, 2.6, 3.4, 38, 46);
    R.ring("b", 16.5, 18, [[12, 100.6], [11, 103]], 16); R.ring("water", 16.5, 18, [[4, 101], [6, 104], [13, 109], [13.6, 112], [13.6, 119], [12.7, 120.4], [13.6, 122], [13.6, 133], [12, 137.4], [7, 139]], 18);
  }),
  /* Teapot: a round pot with its lid, the spout on the left and the handle on the right. */
  teapot: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 24, 11, 13.5), at = (c, l, n) => R.ring(c, 12.4, 5.5, l, n); at("a", [[3.6, 0], [5, 2], [5.5, 5.2], [4.7, 8.6], [3.2, 10.2]], 14); at("b", [[3.4, 10], [3.3, 10.6], [1.6, 11.6], [0.5, 11.8]], 12); at("b", [[0.5, 11.6], [1, 12.6], [0.5, 13.5]], 8); R.pipe("a", [[8, 5.5, 3.6], [4.8, 5.5, 5], [2.6, 5.5, 8.6], [0.9, 5.5, 10.2]], [0.013, 0.011, 0.008, 0.007], 6); R.pipe("a", [[16.4, 5.5, 8.8], [21, 5.5, 9.4], [23.3, 5.5, 6.8], [21.6, 5.5, 3.6], [17.2, 5.5, 2.4]], 0.0055, 5);
  }),
  /* Bread bin with a front that rolls up under its rounded lid. */
  breadBin: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 44.5, 26.2, 17.3), side = (i) => [[26.2 - i, 0.4 + i], [26.2 - i, 16 - i], [25 - i, 17.3 - i], [12, 17.3 - i], [7, 16 - i], [3, 12.6], [0.9 + i, 7.6], [0.9 + i, 0.4 + i]], body = (c, u1, u2, i) => R.loft(c, [u1, u2].map((u) => side(i).map(([w, y]) => [u, w, y]))); body("b", 0, 1.4, 0); body("b", 43.1, 44.5, 0); body("a", 1.4, 43.1, 0.35); R.B("b", 14, 30.5, 0, 1.4, 4, 5.4); R.B("b", 1.4, 43.1, 1, 1.35, 1.6, 2.1); for (const u of [3, 38.5]) R.B("dark", u, u + 3, 3, 23, 0, 0.8);
  }),
  /* Knife block: a leaning wooden block with six handles that point up and forwards. */
  knifeBlock: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 9.5, 16.5, 32.2); R.loft("a", [0, 9.5].map((u) => [[u, 3.4, 0], [u, 15.6, 0], [u, 16.5, 1], [u, 11.4, 22.4], [u, 2.6, 17], [u, 2.6, 1]]));
    for (const [u, s, l, t] of [[2.4, 0.84, 9.6, 1.1], [7, 0.84, 9.4, 1.1], [2.4, 0.55, 9.4, 1], [7, 0.55, 9, 1], [2.4, 0.24, 8.6, 0.8], [7, 0.24, 8.2, 0.8]]) { const w = 2.6 + 8.8 * s, y = 17 + 5.4 * s, at = (k, q, v) => [[u - v, w - q, y + k - q * 0.6], [u + v, w - q, y + k - q * 0.6], [u + v, w + q, y + k + q * 0.6], [u - v, w + q, y + k + q * 0.6]].map(([p, z, g]) => [p, z - k * 0.42, g]); R.loft("steel", [at(-0.6, t * 0.9, 0.5), at(0.8, t * 0.9, 0.5)]); R.loft("b", [at(0.8, t, 0.7), at(l * 0.55, t * 0.8, 0.7), at(l, t * 1.1, 0.7)]); }
  }),
  /* Wine rack: a wooden grid that lets the bottles lie down. The size decides how many. */
  wineRack: model((f, b, d, h) => {
    const n = max(1, round(b / .11)), m = max(1, round(h / .113)), s = (b - .016) / n, v = (h - .012) / m, r = min(s, v) * .36;
    for (const w of [.02, d - .038]) { N(n + 1, (k) => f.box("a", k * s, k * s + .016, w, w + .018, 0, h)); N(m, (k) => f.box("b", .002, b - .002, w - .008, w, k * v + .004, k * v + .016)); }
    for (const u of [0, b - .016]) for (const y of [.004, h - .02]) f.box("a", u, u + .016, 0, d, y, y + .014);
    N(n * m, (q) => { const i = q % n, k = (q / n) | 0; if ((i * 2 + k) % 3 === 1 || n * m > 24) return; const u = i * s + s / 2 + .008, y = k * v + .016 + r; f.pipe("bottle", [[u, .001, y], [u, d * .28, y], [u, d * .4, y], [u, d - .002, y]], [r * .38, r * .38, r, r], 8); });
  }),
});

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  kettle: {"group":"Kitchen","m":[23.8,15.8,25.8],"f":["#c9cdd0","#232427"],"modeKey":"surface","pal":{"water":"#8fa9b8"},"template":"kettle"},
  doubleWallOven: {"group":"Kitchen","m":[75.6,68,129.2],"f":["#b9bdc1","#141518"],"modeKey":"floor","template":"doubleWallOven","pal":{"case":"#2b2d30","screen":"#1c2d5c"},"linking":"binary_sensor"},
  ovenMicroHousing: {"group":"Kitchen","m":[60,62,208],"f":["#fdfbf6","#e9e6df"],"modeKey":"floor","template":"ovenMicroHousing","pal":{"groove":"#c9c6be"}},
  topHandleBaseCabinet: {"group":"Kitchen","m":[80,62,90],"f":["#fdfbf6","#b88c60"],"modeKey":"floor","template":"topHandleBaseCabinet","pal":{"carcass":"#f1efe9","plinth":"#f7f5f0","groove":"#c9c6be"}},
  toaster: {"group":"Kitchen","m":[31,19.5,19.8],"f":["#d8dadb","#3a3c40"],"modeKey":"surface","pal":{"slot":"#1b1c1e"},"template":"toaster"},
  airFryer: {"group":"Kitchen","m":[26.4,36,29.5],"f":["#232427","#34363a"],"modeKey":"surface","pal":{"grip":"#4a4d52","screen":"#101113","mark":"#d5dde2"},"template":"airFryer"},
  standMixer: {"group":"Kitchen","m":[24,37,36],"f":["#b23a35","#c3c7cb"],"modeKey":"surface","pal":{"in":"#8f959a"},"template":"standMixer"},
  dishRack: {"group":"Kitchen","m":[51,32,16],"f":["#c3c7cb","#3a3c40"],"modeKey":"surface","pal":{"plate":"#f4f3ef"},"template":"dishRack"},
  recyclingBins: {"group":"Kitchen","m":[60,35,48],"f":["#c9cdd0","#2b2d31"],"modeKey":"floor","pal":{"paper":"#4f79b0","food":"#5c9a5f","rest":"#8d9297"},"template":"recyclingBins"},
  espressoMachine: {"group":"Kitchen","m":[29,39,34],"f":["#c9cdd0","#232427"],"modeKey":"surface","pal":{"steel":"#a9aeb4","dial":"#f4f2ea"},"template":"espressoMachine"},
  riceCooker: {"group":"Kitchen","m":[26.1,38.6,24],"f":["#f2f1ec","#c9cdd0"],"modeKey":"surface","pal":{"steel":"#8f959a","panel":"#2b2c2f","light":"#8fb0bf"},"template":"riceCooker"},
  blender: {"group":"Kitchen","m":[18.6,20,42.5],"f":["#2b2c2f","#b9bec3"],"modeKey":"surface","pal":{"berry":"#a83a55"},"template":"blender"},
  fruitBowl: {"group":"Kitchen","m":[28,28,10],"f":["#e9e6dd","#6b4a31"],"modeKey":"surface","pal":{"red":"#b3322f","orange":"#dd8a34","lemon":"#e6c94a"},"template":"fruitBowl"},
  iceMaker: {"group":"Kitchen","m":[22,29,27],"f":["#d8dadc","#3a3c40"],"modeKey":"surface","pal":{"window":"#7f98a5","panel":"#26282b","light":"#8fb0bf"},"template":"iceMaker"},
  waterCooler: {"group":"Kitchen","m":[33,33,139],"f":["#eceeee","#3a3c40"],"modeKey":"floor","pal":{"water":"#a9cfe0","tray":"#9aa0a6","cold":"#3f7fa8"},"template":"waterCooler"},
  teapot: {"group":"Kitchen","m":[24,11,13.5],"f":["#e6e2d6","#6f9c94"],"modeKey":"surface","template":"teapot"},
  breadBin: {"group":"Kitchen","m":[44.5,26.2,17.3],"f":["#c9cdd0","#3a3c40"],"modeKey":"surface","pal":{"dark":"#26282b"},"template":"breadBin"},
  knifeBlock: {"group":"Kitchen","m":[9.5,16.5,32.2],"f":["#c9a271","#26282b"],"modeKey":"surface","pal":{"steel":"#c3c7cb"},"template":"knifeBlock"},
  wineRack: {"group":"Kitchen","m":[33,30,34],"f":["#d3b083","#c9a77c"],"modeKey":"surface","pal":{"bottle":"#2f4a38"},"template":"wineRack"},
};
