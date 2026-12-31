/* Catalogue drawings: pets, printers, sewing and the workshop. */
import { N, model, ref, wheel } from "./home-templates-base.js";

const { PI, sin, cos, min, max, round } = Math;

export const drawings = () => ({
  toolBoard: model((f, b, d, h) => {
    const w = min(0.03, d / 2); f.box("a", 0, b, w, d, 0, h);
    for (let i = 0, u = 0.09; u <= b - 0.08; i++, u += 0.17) {
      const k = i % 4;
      if (!k) { f.sheet("metal", [[[u - 0.02, w * 0.7, h - 0.48], [u + 0.02, w * 0.7, h - 0.48], [u + 0.055, w * 0.7, h - 0.17], [u - 0.055, w * 0.7, h - 0.17]]]); f.box("b", u - 0.05, u + 0.05, w * 0.4, w, h - 0.17, h - 0.08); }
      else if (k === 1) { f.box("b", u - 0.012, u + 0.012, w * 0.3, w, h - 0.4, h - 0.12); f.box("metal", u - 0.055, u + 0.055, w * 0.15, w, h - 0.14, h - 0.1); }
      else if (k === 2) { f.sheet("red", [-1, 1].map((s) => [[u + s * 0.03 - 0.009, w * 0.6, h - 0.32], [u + s * 0.03 + 0.009, w * 0.6, h - 0.32], [u + s * 0.006 + 0.008, w * 0.6, h - 0.17], [u + s * 0.006 - 0.008, w * 0.6, h - 0.17]])); f.box("metal", u - 0.015, u + 0.015, w * 0.45, w * 0.85, h - 0.18, h - 0.1); }
      else for (const j of [0, 1, 2]) f.box("metal", u - 0.05 + j * 0.045, u - 0.032 + j * 0.045, w * 0.5, w * 0.9, h - 0.34 + j * 0.05, h - 0.1);
    }
    f.box("metal", 0.04, b - 0.04, 0, w, 0.1, 0.115); for (let i = 0, u = 0.09; u < b - 0.05; i++, u += 0.09) { f.box(["blue", "red", "b"][i % 3], u - 0.011, u + 0.011, w * 0.1, w * 0.85, 0.115, 0.19); f.box("metal", u - 0.004, u + 0.004, w * 0.4, w * 0.7, 0.03, 0.1); }
  }),
  /* Round party cooler with a glass lid, a handle and a small display. */
  partyCooler: model((f, b, d, h) => {
    const m = b / 2, c = d / 2, top = h - 0.032, ring = (k, l) => f.sheet(k, l.slice(1).flatMap((q, j) => N(24, (i) => [[l[j], i], [l[j], i + 1], [q, i + 1], [q, i]].map(([[e, y], v]) => [m + (m - e) * cos(PI * v / 12), c - (c - e) * sin(PI * v / 12), y]))), [0]), plate = (k, u, y1, y2, e, back = 0.026) => f.box(k, m - u, m + u, e, back, y1, y2);
    ring("b", [[0.015, 0], [0.005, 0], [0.005, 0.035]]); ring("a", [[0.012, 0.03], [0.012, top - 0.07]]); ring("b", [[0.012, top - 0.075], [0, top - 0.07], [0, top - 0.005], [0.006, top], [0.03, top], [0.03, top - 0.012]]); f.sheet("glass", [N(24, (i) => [m + (m - 0.03) * cos(PI * i / 12), c - (c - 0.03) * sin(PI * i / 12), top - 0.011])], [0]);
    f.pipe("metal", [[-0.05, top - 0.012], [-0.05, top + 0.022], [-0.044, top + 0.028], [0.044, top + 0.028], [0.05, top + 0.022], [0.05, top - 0.012]].map(([u, y]) => [m + u, c, y]), 0.004);
    plate("b", 0.024, top - 0.27, top - 0.16, 0.006, 0.03); plate("glass", 0.016, top - 0.195, top - 0.172, 0.002); for (const y of [0.228, 0.258]) plate("knob", 0.004, top - y, top - y + 0.008, 0.002);
  }),
  /* Workbench: a painted chipboard top on a frame of joists, a deep front rail and open space below. */
  chipboardWorkbench: model((f, b, d, h) => {
    const t = 0.022, y = h - t, r = min(0.1, h * 0.14), p = 0.045, n = max(1, round(b / 0.6));
    f.box("a", 0, b, 0, d, h - 0.008, h); f.box("board", 0.001, b - 0.001, 0.001, d - 0.001, y, h - 0.008); f.box("a", 0, b, 0.004, p, y - r, y); f.box("b", p, b - p, d - p, d - 0.002, y - r, y);
    for (const u of [0, b - p]) { f.box("a", u, u + p, p, d - 0.002, y - r, y); f.box("a", u, u + p, 0.006, 0.1, 0, y - r); f.box("b", u + 0.004, u + p - 0.004, d - 0.145, d - 0.1, 0, y - r); }
    for (const k of N(n - 1, (k) => k + 1)) f.box("b", b * k / n - p / 2, b * k / n + p / 2, p, d - p, y - r, y);
  }),
  /* Steel shelving: slotted corner posts and shelves with folded edges. */
  slottedSteelShelving: model((f, b, d, h) => {
    const n = max(2, round(h / 0.45) + 1), p = 0.035, t = 0.003, holes = [];
    for (const [u, s] of [[0, 1], [b, -1]]) for (const [w, z] of [[0, 1], [d, -1]]) { f.box("a", min(u, u + s * p), max(u, u + s * p), min(w, w + z * t), max(w, w + z * t), 0, h); f.box("a", min(u, u + s * t), max(u, u + s * t), min(w + z * t, w + z * p), max(w + z * t, w + z * p), 0, h); if (!w) for (let y = 0.06; y < h - 0.03; y += 0.11) holes.push([[u + s * 0.013, -0.001, y], [u + s * 0.021, -0.001, y], [u + s * 0.021, -0.001, y + 0.03], [u + s * 0.013, -0.001, y + 0.03]]); }
    f.sheet("hole", holes, [0]);
    for (const k of N(n, (k) => k)) { const y = 0.08 + (h - 0.12) * k / (n - 1); f.box("b", 0.005, b - 0.005, 0.005, d - 0.005, y - 0.004, y); for (const w of [t, d - t - 0.002]) f.box("a", 0.004, b - 0.004, w, w + 0.002, y - 0.035, y + 0.001); for (const u of [0.004, b - 0.006]) f.box("a", u, u + 0.002, 0.005, d - 0.005, y - 0.035, y + 0.001); }
  }),
  /* Printer with a scanner: a paper tray, an outlet with a sheet in it, a small screen and a feeder on the lid. */
  allInOnePrinter: model((f, b, d, h) => {
    const w = d * 0.05, q = d * 0.34; f.box("b", 0.004, b - 0.004, w, d, 0, h * 0.31); f.box("b", b * 0.14, b * 0.86, 0, w, h * 0.04, h * 0.27); f.box("gap", b * 0.4, b * 0.6, -0.001, 0, h * 0.19, h * 0.24);
    f.box("a", 0, b * 0.13, w, d, h * 0.31, h * 0.5); f.box("a", b * 0.87, b, w, d, h * 0.31, h * 0.5); f.box("gap", b * 0.13, b * 0.87, q, d, h * 0.31, h * 0.5); f.box("paper", b * 0.26, b * 0.74, d * 0.08, q, h * 0.33, h * 0.345);
    f.box("a", 0, b, w, d, h * 0.5, h * 0.7); f.box("gap", 0.003, b - 0.003, w + 0.003, d - 0.003, h * 0.7, h * 0.715); f.box("a", 0, b, w, d, h * 0.715, h * 0.78);
    f.box("b", b * 0.05, b * 0.34, w - 0.006, w, h * 0.51, h * 0.69); f.box("screen", b * 0.07, b * 0.27, w - 0.008, w - 0.006, h * 0.53, h * 0.67);
    f.soft("b", b * 0.05, b * 0.62, d * 0.2, d, h * 0.78, h, 0.014); f.loft("b", [b * 0.62, b * 0.95].map((u) => [[u, d * 0.24, h * 0.78], [u, d * 0.96, h * 0.78], [u, d * 0.96, h * (u > b * 0.8 ? 0.93 : 0.86)], [u, d * 0.24, h * (u > b * 0.8 ? 0.93 : 0.86)]])); f.box("gap", b * 0.62, b * 0.62 + max(b * 0.002, 0.0011), d * 0.28, d * 0.92, h * 0.87, h * 0.93);
  }),
  /* 3D printer in a case: a glass door and a glass lid, a heated plate, a print head on rods and something half printed. */
  enclosedPrinter: model((f, b, d, h) => {
    const p = min(0.03, b * 0.08), y0 = h * 0.12, y1 = h * 0.9, w = 0.008, z = h * 0.42; f.box("a", 0, b, w, d, 0, y0); for (const u of [0, b - p]) for (const e of [w, d - p]) f.box("a", u, u + p, e, e + p, y0, y1);
    for (const u of [0.002, b - 0.008]) f.box("b", u, u + 0.006, w + p, d - p, y0, y1); f.box("b", p, b - p, d - 0.008, d - 0.002, y0, y1); f.box("a", 0, b, w, w + p, y1, h - 0.004); f.box("a", 0, b, d - p, d, y1, h - 0.004); for (const u of [0, b - p]) f.box("a", u, u + p, w + p, d - p, y1, h - 0.004);
    f.box("glass", p * 0.5, b - p * 0.5, p * 0.5 + w, d - p * 0.5, h - 0.004, h); f.box("glass", p * 0.4, b - p * 0.4, 0.002, w, y0 + 0.004, y1 - 0.004); f.box("metal", b - p * 1.2, b - p * 0.8, 0, 0.002, h * 0.48, h * 0.58);
    f.box("screen", p, p + b * 0.2, w - 0.003, w, y1 + h * 0.015, h - h * 0.025); f.box("plate", b * 0.17, b * 0.83, d * 0.17, d * 0.83, z - 0.012, z); f.box("metal", b * 0.17, b * 0.83, d * 0.83, d * 0.87, z - 0.03, z - 0.012); for (const u of [b * 0.2, b * 0.8]) f.pipe("metal", [[u, d * 0.88, y0], [u, d * 0.88, y1]], 0.005, 6);
    f.pipe("metal", [[p, d * 0.5, h * 0.8], [b - p, d * 0.5, h * 0.8]], 0.005, 6); for (const u of [p + 0.012, b - p - 0.012]) f.pipe("metal", [[u, p + w, h * 0.82], [u, d - p, h * 0.82]], 0.005, 6); f.soft("b", b * 0.44, b * 0.6, d * 0.42, d * 0.56, h * 0.7, h * 0.86, 0.012); f.rings("metal", [[b * 0.52, d * 0.49, 0.003, 0.003, h * 0.67], [b * 0.52, d * 0.49, 0.009, 0.009, h * 0.7]], 8);
    f.rings("print", [[b / 2, d / 2, 0.045, 0.045, z], [b / 2, d / 2, 0.055, 0.055, z + h * 0.1], [b / 2, d / 2, 0.038, 0.038, z + h * 0.2]], 12);
  }),
  /* Sewing machine: a base with a free arm, a pillar with a screen and a wheel on the right, and the head with the needle on the left. */
  sewingMachine: model((f, b, d, h) => {
    const B = h * 0.25, p = b * 0.7, e = b * 0.965, w1 = d * 0.12, w2 = d * 0.88; f.plump("a", 0, e, 0, d, 0, B, 0.02); f.box("b", b * 0.02, p, -0.001, 0, B * 0.3, B * 0.36); f.box("metal", b * 0.1, b * 0.3, d * 0.3, d * 0.7, B, B + 0.002);
    f.plump("a", p, e, w1, w2, B - 0.03, h * 0.72, 0.02); f.plump("a", b * 0.05, e, w1, w2, h * 0.63, h, 0.028); f.plump("a", b * 0.08, b * 0.3, d * 0.2, d * 0.8, h * 0.5, h * 0.7, 0.016);
    f.pipe("metal", [[b * 0.19, d * 0.5, B + 0.012], [b * 0.19, d * 0.5, h * 0.5]], 0.004, 6); f.box("metal", b * 0.165, b * 0.215, d * 0.36, d * 0.56, B + 0.004, B + 0.01); f.box("b", b * 0.12, b * 0.14, d * 0.2 - 0.002, d * 0.2, h * 0.55, h * 0.85);
    wheel(f, "b", e, b, d * 0.5, h * 0.74, d * 0.22, d * 0.22, 18); f.box("screen", p + b * 0.04, e - b * 0.04, w1 - 0.002, w1, h * 0.68, h * 0.88); for (const k of N(6, (k) => k)) f.box("b", p + b * (0.045 + 0.062 * (k % 3)), p + b * (0.085 + 0.062 * (k % 3)), w1 - 0.003, w1, h * (0.36 + 0.1 * (k / 3 | 0)), h * (0.42 + 0.1 * (k / 3 | 0)));
    for (const k of N(5, (k) => k)) f.box("b", b * (0.34 + 0.06 * k), b * (0.37 + 0.06 * k), w1 - 0.002, w1, h * 0.68, h * 0.73); f.box("b", b * 0.3, p, w1 - 0.001, w1, h * 0.86, h * 0.875);
  }),
  /* Dog bed: a thick mattress with a soft raised edge at the back and the sides, open at the front. */
  dogBed: model((f, b, d, h) => {
    const s = min(0.12, b * 0.13), k = min(0.16, d * 0.24), y = h * 0.45; f.plump("a", 0, b, 0, d, 0, y, 0.045); f.plump("b", s * 0.8, b - s * 0.8, 0.015, d - k * 0.8, y - 0.03, h * 0.6, 0.03);
    for (const u of [0, b - s]) f.plump("a", u, u + s, 0.01, d - k * 0.4, y - 0.06, h * 0.86, 0.055); f.plump("a", 0, b, d - k, d, y - 0.06, h, 0.07);
  }),
  /* Cat tree: posts wound with sisal, a den with a round door, platforms at different heights and a soft bed at the top. */
  catTree: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 84, 45, 142), post = (u, w, y1, y2) => { R.ring("b", u, w, [[4.75, y1], [4.75, y2]], 12); for (const q of [y1, y2 - 1.5]) R.ring("a", u, w, [[5.3, q], [5.3, q + 1.5]], 12); }, shelf = (u1, u2, w1, w2, y) => f.soft("a", u1 * b / 84, u2 * b / 84, w1 * d / 45, w2 * d / 45, y * h / 142, (y + 3) * h / 142, 0.012);
    f.soft("a", 19 * b / 84, 64 * b / 84, 0, d, 0, 4 * h / 142, 0.012); post(27, 24, 4, 54); shelf(0, 40, 9, 39, 54); post(27, 24, 57, 97); shelf(4, 42, 7, 41, 97); post(27, 24, 100, 137); R.ring("a", 27, 24, [[18, 137], [18, 142], [15, 142]], 20); R.ring("cushion", 27, 24, [[14.8, 141], [14.8, 142.3]], 20);
    post(56, 24, 4, 44); f.soft("a", 41 * b / 84, b, 8 * d / 45, 40 * d / 45, 44 * h / 142, 69 * h / 142, 0.02); f.loft("dark", [7.6, 8.4].map((w) => N(18, (k) => R.P(62.5 + 9 * cos(PI * k / 9), w, 56 + 9 * sin(PI * k / 9))))); post(60, 24, 69, 102); shelf(45, 75, 9, 39, 102);
    R.pipe("cord", [[70, 13, 102], [70, 13, 88]], 0.0025, 4); R.ring("cushion", 70, 13, [[0.8, 83], [2.6, 84.5], [2.6, 87], [0.8, 88.5]], 10);
  }),
  /* Litter box with a hood: a tray that is wider at the top, a lid with a round flap door in front, and a handle. */
  litterBox: model((f, b, d, h) => {
    const y = h * 0.4, box = (i, v, k = 0.05) => { const [u, w, p, q] = [i, i, b - i, d - i]; return [[u + k, w, v], [p - k, w, v], [p, w + k, v], [p, q - k, v], [p - k, q, v], [u + k, q, v], [u, q - k, v], [u, w + k, v]]; };
    f.loft("b", [box(0.03, 0), box(0.006, y - 0.02), box(0, y - 0.02), box(0, y)]); f.loft("a", [box(0.004, y), box(0.02, h * 0.72), box(0.055, h * 0.93), box(0.09, h * 0.96)]);
    const m = b / 2, r = min(b * 0.3, h * 0.3), v = y + r * 0.62, front = (q) => 0.004 + 0.016 * (q - y) / (h * 0.72 - y), arch = (s, w) => [[m - s, v - r * 0.55], ...N(9, (k) => [m - s * cos(PI * k / 8), v + (s - r * 0.12) * sin(PI * k / 8)]), [m + s, v - r * 0.55]].map(([u, q]) => [u, max(0, front(q)) + w, q]); f.loft("b", [arch(r, -0.006), arch(r, 0.004)]); f.loft("flap", [arch(r * 0.84, -0.008), arch(r * 0.84, -0.005)]);
    f.pipe("b", [[b * 0.36, d / 2, h * 0.95], [b * 0.38, d / 2, h - 0.007], [b * 0.62, d / 2, h - 0.007], [b * 0.64, d / 2, h * 0.95]], 0.007, 6); for (const u of [0, b - 0.004]) f.box("b", u, u + 0.004, d * 0.4, d * 0.6, y - 0.03, y + 0.03); for (const k of N(5, (k) => k)) f.box("b", b * 0.3, b * 0.7, d * 0.62 + k * 0.018, d * 0.62 + k * 0.018 + 0.008, h * 0.958, h * 0.964);
  }),
  /* Bird cage on a stand with a shelf: thin bars about 2.5 cm apart, a door, two perches, a cup for seeds and a small bird. */
  birdCage: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 54, 42, 154), n = max(10, round(b / 0.027)), m = max(8, round(d / 0.027)), y1 = h * 92 / 154, y2 = h * 143 / 154, k = 0.0016, bars = [];
    for (const u of [2, 52]) for (const w of [2, 40]) R.pipe("a", [[u, w, 0], [u, w, 84]], 0.009, 6); R.B("b", 2, 52, 2, 40, 22, 23.4); for (const y of [80, 23.4]) { for (const w of [2, 40]) R.B("a", 2, 52, w - 0.6, w + 0.6, y, y + 1.2); for (const u of [2, 52]) R.B("a", u - 0.6, u + 0.6, 2, 40, y, y + 1.2); }
    f.loft("b", [[0.012, h * 83 / 154], [0, h * 85 / 154], [0, y1]].map(([i, y]) => [[i, i, y], [b - i, i, y], [b - i, d - i, y], [i, d - i, y]]));
    for (const i of N(n + 1, (i) => 0.006 + (b - 0.012) * i / n)) for (const w of [0.006, d - 0.006]) bars.push([[i - k, w, y1], [i + k, w, y1], [i + k, w, y2], [i - k, w, y2]]); for (const i of N(m + 1, (i) => 0.006 + (d - 0.012) * i / m)) for (const u of [0.006, b - 0.006]) bars.push([[u, i - k, y1], [u, i + k, y1], [u, i + k, y2], [u, i - k, y2]]);
    for (const i of N(n + 1, (i) => 0.006 + (b - 0.012) * i / n)) { const p = [[0.006, y2], [d * 0.3, h * 0.99], [d * 0.7, h * 0.99], [d - 0.006, y2]]; for (const j of [0, 1, 2]) bars.push([[i - k, ...p[j]], [i + k, ...p[j]], [i + k, ...p[j + 1]], [i - k, ...p[j + 1]]]); } f.sheet("a", bars, [0]);
    for (const y of [y1 + 0.17, y1 + 0.34, y2]) { for (const w of [0.004, d - 0.008]) f.box("a", 0.004, b - 0.004, w, w + 0.004, y - 0.002, y + 0.002); for (const u of [0.004, b - 0.008]) f.box("a", u, u + 0.004, 0.004, d - 0.004, y - 0.002, y + 0.002); } for (const w of [d * 0.3, d * 0.7]) f.box("a", 0.004, b - 0.004, w - 0.003, w + 0.003, h * 0.985, h * 0.993); f.pipe("a", [[b * 0.4, d / 2, h * 0.985], [b * 0.44, d / 2, h - 0.004], [b * 0.56, d / 2, h - 0.004], [b * 0.6, d / 2, h * 0.985]], 0.004, 5);
    for (const [u1, u2, v1, v2] of [[0.38, 0.4, 0.03, 0.2], [0.6, 0.62, 0.03, 0.2], [0.38, 0.62, 0.03, 0.036], [0.38, 0.62, 0.196, 0.202]]) f.box("a", b * u1, b * u2, 0, 0.005, y1 + v1, y1 + v2); for (const [y, w] of [[y1 + 0.12, d * 0.35], [y1 + 0.26, d * 0.62]]) f.pipe("wood", [[0.008, w, y], [b - 0.008, w, y]], 0.006, 6); f.box("b", 0.01, 0.045, d * 0.42, d * 0.62, y1 + 0.02, y1 + 0.07);
    const at = [b * 0.58, d * 0.62, y1 + 0.26]; f.pipe("bird", [[0.075, -0.05], [0.03, -0.01], [0, 0.03], [-0.018, 0.062], [-0.026, 0.078], [-0.034, 0.088]].map(([u, y]) => [at[0] + u, at[1], at[2] + y]), [0.004, 0.012, 0.02, 0.016, 0.017, 0.006], 8); f.box("beak", at[0] - 0.05, at[0] - 0.036, at[1] - 0.004, at[1] + 0.004, at[2] + 0.074, at[2] + 0.082);
  }),
  /* Terrarium for a cabinet: two glass doors in front, a net on top, sand, a stone, a branch and some green. */
  terrarium: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 90, 45, 45), B = R.B; for (const [y1, y2] of [[0, 6], [42, 45]]) { B("a", 0, 90, 0, 1.6, y1, y2); B("a", 0, 90, 43.4, 45, y1, y2); B("a", 0, 1.6, 1.6, 43.4, y1, y2); B("a", 88.4, 90, 1.6, 43.4, y1, y2); } B("a", 1.6, 88.4, 1.6, 43.4, 0, 1.5); B("net", 1.6, 88.4, 1.6, 43.4, 43.4, 44);
    B("b", 1.6, 88.4, 1.6, 43.4, 1.5, 7); B("rock", 1, 89, 43, 44, 6, 42); for (const [p, q, y1, y2] of [[8, 30, 14, 24], [34, 60, 20, 33], [64, 84, 11, 26], [14, 40, 32, 38]]) B("stone", p, q, 41.8, 43, y1, y2); R.loft("stone", [[7, 9, 7], [6, 8, 11], [3.6, 5, 14]].map(([r, q, y], i) => N(8, (k) => [66 + r * 1.5 * cos(PI * k / 4 + i * 0.2), 27 + q * sin(PI * k / 4 + i * 0.2), y])));
    R.pipe("wood", [[10, 30, 7], [24, 26, 17], [42, 28, 21], [58, 32, 31]], [0.026, 0.022, 0.018, 0.01], 6); R.pipe("wood", [[24, 26, 17], [30, 20, 26], [33, 16, 29]], [0.016, 0.012, 0.007], 5);
    for (const [u, w, s] of [[14, 14, 1], [50, 36, 1.5], [80, 34, 1.3], [44, 13, 0.7]]) R.sheet("leaf", N(9, (k) => { const g = 2 * PI * k / 9 + u, c = cos(g), n = sin(g), r = (6 + (k % 3)) * s; return [[u, w, 7], [u + r * 0.5 * c - 1.3 * s * n, w + r * 0.5 * n + 1.3 * s * c, 7 + 7 * s], [u + r * c, w + min(r, 7) * n, 7 + (8 + 2 * (k % 2)) * s], [u + r * 0.5 * c + 1.3 * s * n, w + r * 0.5 * n - 1.3 * s * c, 7 + 7 * s]]; }), [0]);
    for (const [p, q] of [[1.6, 44.8], [45.2, 88.4]]) B("glass", p, q, 0.5, 1, 6, 42); for (const u of [0.3, 89.2]) B("glass", u, u + 0.5, 1.6, 43, 6, 42); B("a", 43, 47, 0, 0.6, 21, 26); B("a", 0, 1.4, 0, 1.4, 6, 42); B("a", 88.6, 90, 0, 1.4, 6, 42);
  }),
  /* Cat flap, seen from inside: a frame, a flap you can see through and a box for the batteries. */
  catFlap: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 21, 3, 21), B = R.B; for (const [p, q, y1, y2] of [[0, 21, 0, 3.4], [0, 21, 17, 21], [0, 3.2, 3.4, 17], [17.8, 21, 3.4, 17]]) B("a", p, q, 0.4, 3, y1, y2); B("a", 3, 18, 0.15, 0.6, 17.8, 20.4); B("dark", 9.6, 11.4, 0, 0.3, 18.6, 19.6); B("b", 3.4, 17.6, 1.4, 1.9, 3.6, 16.8); B("dark", 3.2, 17.8, 1.3, 2, 3.4, 4.2); B("dark", 9, 12, 0.2, 0.8, 2, 2.9);
    for (const u of [1, 19.2]) for (const y of [1, 19.2]) B("dark", u, u + 0.8, 0.2, 0.5, y, y + 0.8);
  }),
  /* Hamster cage: a deep tray with shavings, bars, a wheel, a small house, a shelf with a ladder and a bottle. */
  hamsterCage: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 67, 49, 37.5), n = max(8, round(b / 0.032)), m = max(6, round(d / 0.032)), k = 0.0011, y1 = h * 0.36, y2 = h - 0.006, bars = []; R.loft("a", [[2.4, 0], [0, 11.4], [0, 13.6]].map(([i, y]) => [[i, i, y], [67 - i, i, y], [67 - i, 49 - i, y], [i, 49 - i, y]])); R.B("straw", 1.2, 65.8, 1.2, 47.8, 13.4, 14);
    for (const i of N(n + 1, (i) => 0.012 + (b - 0.024) * i / n)) { for (const w of [0.012, d - 0.012]) bars.push([[i - k, w, y1], [i + k, w, y1], [i + k, w, y2], [i - k, w, y2]]); bars.push([[i - k, 0.012, y2], [i + k, 0.012, y2], [i + k, d - 0.012, y2], [i - k, d - 0.012, y2]]); } for (const i of N(m + 1, (i) => 0.012 + (d - 0.024) * i / m)) for (const u of [0.012, b - 0.012]) bars.push([[u, i - k, y1], [u, i + k, y1], [u, i + k, y2], [u, i - k, y2]]); f.sheet("b", bars, [0]);
    for (const y of [22, 30, 37]) { for (const w of [1, 47.6]) R.B("b", 1, 66, w, w + 0.4, y, y + 0.4); for (const u of [1, 65.6]) R.B("b", u, u + 0.4, 1, 48, y, y + 0.4); } const hoop = (w) => N(18, (i) => [48 + 9.4 * cos(PI * i / 9), w, 24.4 + 9.4 * sin(PI * i / 9)]), A = hoop(27), C = hoop(35); R.sheet("wheel", A.map((q, i) => [q, A[(i + 1) % 18], C[(i + 1) % 18], C[i]])); R.pipe("wheel", A, 0.004, 4, true); R.pipe("wheel", [[48, 27, 24.4], [48, 46.6, 24.4]], 0.005, 6); for (const v of [0, PI / 2]) R.pipe("wheel", [[48 - 9 * cos(v), 35, 24.4 - 9 * sin(v)], [48 + 9 * cos(v), 35, 24.4 + 9 * sin(v)]], 0.003, 4);
    R.B("wood", 5, 21, 28, 44, 14, 23); R.loft("wood", [26.6, 45.4].map((w) => [[3.6, w, 23], [22.4, w, 23], [13, w, 29]])); R.drum("dark", 13, 27.8, 28.1, 18, 3, 12); R.B("wood", 24, 36, 30, 46, 25, 26); R.loft("wood", [25, 31].map((u) => [[u, 10, 14], [u, 30, 26], [u, 30, 25], [u, 11.6, 14]])); R.ring("white", 30, 12, [[3, 14], [4, 16.6]], 12); R.pipe("water", [[63, 26, 34], [63, 26, 22]], 0.018, 8);
  }),
});

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  toolBoard: {"group":"Other","m":[124,7,80],"f":["#2f3033","#b88c60"],"modeKey":"floor","mount":"wall","up":100,"template":"toolBoard","pal":{"metal":"#9aa0a8","red":"#8a2a30","blue":"#6393d4"}},
  partyCooler: {"group":"Other","m":[45,45,93],"f":["#2f3033","#141518"],"modeKey":"floor","template":"partyCooler","pal":{"metal":"#b9bbbf","knob":"#f8f7f3"}},
  chipboardWorkbench: {"group":"Other","m":[150,60,90],"f":["#4d4e52","#d2a871"],"modeKey":"floor","template":"chipboardWorkbench","pal":{"board":"#b88c60"}},
  slottedSteelShelving: {"group":"Other","m":[100,40,200],"f":["#b9bbbf","#9aa0a8"],"modeKey":"floor","template":"slottedSteelShelving","pal":{"hole":"#50525b"}},
  allInOnePrinter: {"group":"Other","m":[43.9,34.3,27.8],"f":["#eceae5","#4a4d52"],"modeKey":"surface","linking":["sensor","binary_sensor"],"pal":{"gap":"#1d1e21","paper":"#ffffff","screen":"#3f6fa3"},"template":"allInOnePrinter"},
  enclosedPrinter: {"group":"Other","m":[38.9,38.9,45.7],"f":["#4a4d52","#2b2c2f"],"modeKey":"surface","linking":["sensor","binary_sensor"],"pal":{"metal":"#b9bbbf","plate":"#6a5d3a","screen":"#3f6fa3","print":"#e07b39"},"template":"enclosedPrinter"},
  sewingMachine: {"group":"Other","m":[50.9,20,31.5],"f":["#f4f3ef","#7f99a8"],"modeKey":"surface","pal":{"metal":"#b9bbbf","screen":"#2f3a48"},"template":"sewingMachine"},
  dogBed: {"group":"Other","m":[105.5,71.5,26.5],"f":["#8b8378","#d8cfc0"],"modeKey":"floor","template":"dogBed"},
  catTree: {"group":"Other","m":[84,45,142],"f":["#a9a39a","#cbb58c"],"modeKey":"floor","pal":{"dark":"#35322e","cushion":"#ece7de","cord":"#6d675e"},"template":"catTree"},
  litterBox: {"group":"Other","m":[39,56,38.5],"f":["#e9e8e3","#6f7d86"],"modeKey":"floor","linking":"sensor","pal":{"flap":"#aebbc2"},"template":"litterBox"},
  birdCage: {"group":"Other","m":[54,42,154],"f":["#3a3c40","#54606a"],"modeKey":"floor","pal":{"wood":"#c39a68","bird":"#e3c53d","beak":"#d9813a"},"template":"birdCage"},
  terrarium: {"group":"Other","m":[90,45,45],"f":["#232427","#c9a877"],"modeKey":"surface","pal":{"net":"#4a4d52","rock":"#6b5f52","stone":"#8a7c6b","wood":"#6b4a31","leaf":"#4f7a45"},"template":"terrarium"},
  catFlap: {"group":"Other","m":[21,3,21],"f":["#f2f1ec","#8d979c"],"modeKey":"floor","linking":"lock","mount":"wall","up":10,"pal":{"dark":"#3a3c40"},"template":"catFlap"},
  hamsterCage: {"group":"Other","m":[67,49,37.5],"f":["#6f9c94","#d4d8da"],"modeKey":"surface","pal":{"straw":"#dcc48f","wheel":"#d9702b","wood":"#c9a271","dark":"#3a2a20","white":"#f4f4f0","water":"#a9c9d8"},"template":"hamsterCage"},
};
