/* Catalogue drawings: small things on a worktop, and what stands by it. At most 400 triangles each, because a kitchen has many of them. */
import { N, model, ref, wheel } from "./home-templates-base.js";

const { PI, sin, cos, min, max, round } = Math;

export const drawings = () => ({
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
});

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  kettle: {"group":"Kitchen","m":[23.8,15.8,25.8],"f":["#c9cdd0","#232427"],"modeKey":"surface","pal":{"water":"#8fa9b8"},"template":"kettle"},
  toaster: {"group":"Kitchen","m":[31,19.5,19.8],"f":["#d8dadb","#3a3c40"],"modeKey":"surface","pal":{"slot":"#1b1c1e"},"template":"toaster"},
  airFryer: {"group":"Kitchen","m":[26.4,36,29.5],"f":["#232427","#34363a"],"modeKey":"surface","pal":{"grip":"#4a4d52","screen":"#101113","mark":"#d5dde2"},"template":"airFryer"},
  standMixer: {"group":"Kitchen","m":[24,37,36],"f":["#b23a35","#c3c7cb"],"modeKey":"surface","pal":{"in":"#8f959a"},"template":"standMixer"},
  dishRack: {"group":"Kitchen","m":[51,32,16],"f":["#c3c7cb","#3a3c40"],"modeKey":"surface","pal":{"plate":"#f4f3ef"},"template":"dishRack"},
  recyclingBins: {"group":"Kitchen","m":[60,35,48],"f":["#c9cdd0","#2b2d31"],"modeKey":"floor","pal":{"paper":"#4f79b0","food":"#5c9a5f","rest":"#8d9297"},"template":"recyclingBins"},
};
