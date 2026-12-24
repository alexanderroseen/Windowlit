/* Catalogue drawings: heating and air. */
import { N, model, ref, disc, wheel } from "./home-templates-base.js";

const { PI, sin, cos, min, max, round } = Math;

/* Round water heater: an insulated tank with a lid over the thermostat and pipes. */
const roundTank = (wall) => model((f, b, d, h) => {
  const u = b / 2, w = d / 2, R = (r, y) => [u, w, u * r, w * r, y], y0 = wall ? min(0.05, h * 0.08) : min(0.03, h * 0.04), y1 = wall ? h : h - min(0.05, h * 0.05), c = u * 0.36, m = wall ? y0 + (h - y0) * 0.16 : h * 0.2;
  f.rings("a", [R(0.9, y0), R(1, y0 + 0.03), R(1, y1 - 0.05), R(0.93, y1 - 0.015), R(0.75, y1)], 24); f.box("b", u - c, u + c, 0, w * 0.4, m - min(0.14, h * 0.07), m + min(0.14, h * 0.07)); disc(f, "dial", u, -0.002, 0.01, m + min(0.07, h * 0.035), 0.028, 12);
  if (wall) { for (const s of [-1, 1]) { f.rings("copper", [[u + s * u * 0.3, w, 0.011, 0.011, 0], [u + s * u * 0.3, w, 0.011, 0.011, y0 + 0.01]], 8); f.box("b", u + s * u * 0.45 - 0.02, u + s * u * 0.45 + 0.02, d * 0.85, d, y0 + (h - y0) * 0.72, y0 + (h - y0) * 0.8); } }
  else { for (const k of N(3, (k) => PI / 2 + 2 * PI * k / 3)) f.rings("b", [[u + u * 0.72 * cos(k), w - w * 0.72 * sin(k), 0.025, 0.025, 0], [u + u * 0.72 * cos(k), w - w * 0.72 * sin(k), 0.025, 0.025, y0 + 0.004]], 8); for (const s of [-1, 1]) f.rings("copper", [[u + s * u * 0.35, w * 1.2, 0.011, 0.011, y1 - 0.01], [u + s * u * 0.35, w * 1.2, 0.011, 0.011, h]], 8); }
});

/* Two brass doors with a frame and a hatch for the draught below them: the front of a tiled stove. u = the middle, w1 is the front. */
const tiledDoors = (f, u, wide, w1, w2, y, high) => {
  f.box("b", u - wide / 2, u + wide / 2, w1 + 0.012, w2, y, y + high); for (const s of [-1, 1]) { const [p, q] = s < 0 ? [u - wide / 2 + 0.015, u - 0.002] : [u + 0.002, u + wide / 2 - 0.015]; f.box("b", p, q, w1 + 0.004, w1 + 0.012, y + 0.015, y + high - 0.015); f.box("dark", p + 0.03, q - 0.03, w1 + 0.003, w1 + 0.005, y + 0.05, y + high - 0.05); f.box("b", p + 0.036, q - 0.036, w1 + 0.001, w1 + 0.004, y + 0.056, y + high - 0.056); }
  f.box("b", u + 0.006, u + 0.022, w1 - 0.014, w1 + 0.004, y + high * 0.46, y + high * 0.54); f.box("b", u - wide * 0.28, u + wide * 0.28, w1 + 0.008, w2, y - 0.13, y - 0.05); f.box("dark", u - wide * 0.24, u + wide * 0.24, w1 + 0.007, w1 + 0.009, y - 0.095, y - 0.085);
};

export const drawings = () => ({
  /* Wall-hung boiler with pipes below, copper pipes above and two insulated pipes beside it. */
  pipedWallBoiler: model((f, b, d, h) => {
    const { B, P } = ref(f, b, d, h, 73, 32.6, 229); B("a", 28, 73, 0.6, 32.6, 90, 162); B("panel", 29, 72, 0, 0.6, 91, 161); const up = (c, u, w, y1, y2, r, n = 8) => f.rings(c, [y1, y2].map((y) => { const q = P(u, w, y); return [q[0], q[1], r * b / 0.73, r * d / 0.326, q[2]]; }), n);
    for (const u of [43, 53, 63]) up("steel", u, 25.6, 25, 90, 0.01); up("copper", 61, 25.6, 162, 190, 0.01); up("copper", 40, 25.6, 162, 196, 0.01); B("copper", 12, 61, 24.6, 26.6, 189, 191); B("copper", 12, 40, 24.6, 26.6, 195, 197); up("b", 16, 25.6, 0, 229, 0.04, 12); up("b", 4, 23.6, 0, 229, 0.04, 12);
  }),
  /* Panel radiator with upright ribs, a valve and a pipe at the right end. */
  ribbedRadiator: model((f, b, d, h) => {
    const e = b - 0.042, t = min(0.01, d * 0.15), n = max(3, round(e / 0.065)), s = e / n; f.box("a", 0, e, t, d, 0, h); for (const k of N(n, (k) => k)) f.box("b", (k + 0.5) * s - 0.012, (k + 0.5) * s + 0.012, 0, t, h * 0.05, h * 0.95);
    f.rings("b", [[b - 0.014, d * 0.55, 0.008, 0.008, 0], [b - 0.014, d * 0.55, 0.008, 0.008, h - 0.1]], 8); f.rings("metal", [[b - 0.014, d * 0.55, 0.014, 0.014, h - 0.1], [b - 0.014, d * 0.55, 0.014, 0.014, h]], 10);
  }),
  /* Air vent on the wall with slanted slats in a frame. */
  slattedAirVent: model((f, b, d, h) => { const t = min(b, h) * 0.16, g = d * 0.2, n = max(3, round((h - 2 * t) / 0.034)), s = (h - 2 * t) / n; f.box("a", 0, b, g, d, 0, h); f.box("a", 0, b, 0, g, 0, t); f.box("a", 0, b, 0, g, h - t, h); f.box("a", 0, t, 0, g, t, h - t); f.box("a", b - t, b, 0, g, t, h - t); for (const k of N(n, (k) => k)) f.box("b", t, b - t, g * 0.35, g * 0.95, t + k * s + 0.002, t + (k + 1) * s - 0.002); }),
  /* Free-standing open fire: a plinth, a hearth, side panels with slots, brass doors at the back, a wide hood and a flue to the ceiling. */
  hoodedFireplace: model((f, b, d, h) => {
    const { B, P } = ref(f, b, d, h, 70.7, 59.1, 238.8); B("a", 9, 61.7, 11, 59.1, 0, 34.8); B("a", 2, 68.7, 2, 59.1, 34.8, 46.8); B("stone", 5, 65.7, 5, 57.1, 46.8, 48.8); for (const u of [4, 57.7]) { B("a", u, u + 9, 21, 59.1, 48.8, 96.8); for (const k of N(11, (k) => k)) B("slot", u + 0.5, u + 8.5, 20, 21, 52.2 + 4 * k, 52.8 + 4 * k); }
    B("b", 13, 57.7, 22, 24, 48.8, 96.8); B("a", 29.3, 41.3, 19, 22, 70.8, 72.8); B("a", 13, 57.7, 57.1, 59.1, 48.8, 96.8); f.loft("a", [0, 59.1].map((w) => [P(0, w, 96.8), P(70.7, w, 96.8), P(70.7, w, 98.8), P(54.3, w, 140.8), P(16.3, w, 140.8), P(0, w, 98.8)])); B("a", 16.3, 54.3, 17, 59.1, 140.8, 238.8); B("a", 22.3, 48.3, 16, 17, 186.8, 194.8);
  }),
  /* Stone slabs on the floor in front of and under a fire, with a wooden strip round three sides. */
  slabHearth: model((f, b, d, h) => {
    const t = min(0.045, b * 0.1), n = max(2, round((b - 2 * t) / 0.196)), s = (b - 2 * t) / n, y = h * 0.9; f.box("b", 0, b, 0, t, 0, h); for (const u of [0, b - t]) f.box("b", u, u + t, t, d, 0, h); f.box("a", t, b - t, t, d, 0, y);
    for (const k of N(n - 1, (k) => k + 1)) f.box("joint", t + k * s - 0.002, t + k * s + 0.002, t, d, y, y + 0.003); for (const k of N(n, (k) => k)) { const w = t + (d - t) * [0.36, 0.52, 0.42, 0.56][k % 4]; f.box("joint", t + k * s, t + (k + 1) * s, w - 0.002, w + 0.002, y, y + 0.003); }
  }),
  /* Painted brick fireplace in a corner: two pillars, a raised hearth, a deep mantel and a stepped hood. The walls are at the back and on the right. */
  cornerBrickFireplace: model((f, b, d, h) => {
    const { B } = ref(f, b, d, h, 125, 125, 240), S = 9.5, course = (k, u, w1, u2, w2, y) => { for (const i of N(k, (i) => i)) { B("a", u, u2, w1, w2, y + i * S, y + i * S + 8.5); B("b", u + 1, u2 - (u2 < 125 ? 1 : 0), w1 + 1, w2, y + i * S + 8.5, y + (i + 1) * S); } };
    B("floor", 0, 125, 0, 125, 0, 4.5); for (const i of N(8, (i) => (i + 1) * 13.9)) { B("joint", i - 0.2, i + 0.2, 0, 125, 4.5, 4.8); B("joint", 0, 125, i - 0.2, i + 0.2, 4.5, 4.8); }
    course(10, 35, 83, 55, 125, 4); course(10, 83, 35, 125, 55, 4); B("a", 37, 125, 37, 125, 32, 43); B("soot", 36, 125, 36, 125, 43, 45); B("soot", 115, 123, 55, 123, 45, 99); B("soot", 55, 115, 115, 123, 45, 99); B("screen", 41, 42, 41, 81, 45, 91); B("screen", 41, 81, 41, 42, 45, 91);
    B("a", 30, 125, 30, 125, 99, 113); for (const i of N(7, (i) => i)) { const u = 39 + i * 6; B("a", u, 125, u, 125, 113 + i * S, 113 + i * S + 8.5); B("b", u + 2, 125, u + 2, 125, 113 + i * S + 8.5, 113 + (i + 1) * S); } B("a", 81, 125, 81, 125, 179.5, 240);
  }),
  /* Room thermostat: a square box with a round dial low on the right. */
  dialThermostat: model((f, b, d, h) => {
    const w = d * 0.35, u = b * 0.63, y = h * 0.34, r = min(b, h) * 0.23; f.box("a", 0, b, w, d, 0, h); f.pipe("b", [[u, w, y], [u, 0, y]], r, 18); f.box("mark", u - r * 0.06, u + r * 0.06, -0.0005, 0.001, y + r * 0.45, y + r * 0.9);
    f.box("mark", b * 0.13, b * 0.24, w - 0.001, w, h * 0.15, h * 0.3); f.box("mark", b * 0.48, b * 0.52, w - 0.001, w, h * 0.76, h * 0.8);
  }),
  /* Round air valve in the ceiling: a ring and a disc below it. */
  ceilingAirValve: model((f, b, d, h, roof) => { const y = roof - h, c = (r, v) => [b / 2, d / 2, b / 2 * r, d / 2 * r, y + h * v]; f.rings("a", [c(0.8, 0.45), c(1, 0.6), c(1, 1)], 22); f.rings("b", [c(0.62, 0.4), c(0.62, 0.46)], 22); f.rings("a", [c(0.3, 0), c(0.56, 0.12), c(0.6, 0.3), c(0.2, 0.42)], 22); }),
  /* Indoor part of an air heat pump, high on the wall: a rounded front with an air flap at the bottom. */
  airHeatPumpIndoorUnit: model((f, b, d, h) => {
    const e = min(0.012, b * 0.02), P = (o) => [[d, 0], [d * 0.45, 0], [d * 0.12, h * 0.2], [0.004, h * 0.4], [0, h * 0.62], [d * 0.03, h * 0.84], [d * 0.14, h * 0.96], [d * 0.28, h], [d, h]].map(([w, y]) => [w + (w < d * 0.5 ? o : 0), y]), skin = (c, u1, u2, o) => f.loft(c, [u1, u2].map((u) => P(o).map(([w, y]) => [u, w, y])));
    skin("a", e, b - e, 0); skin("b", 0, e, 0.003); skin("b", b - e, b, 0.003); const flap = (c, u1, u2, k1, k2, o) => f.loft(c, [u1, u2].map((u) => [[d * 0.45 - d * 0.33 * k1, h * 0.2 * k1], [d * 0.45 - d * 0.33 * k2, h * 0.2 * k2], [d * 0.45 - d * 0.33 * k2 - o, h * 0.2 * k2 - o * 0.6], [d * 0.45 - d * 0.33 * k1 - o, h * 0.2 * k1 - o * 0.6]].map(([w, y]) => [u, w, max(0, y)])));
    flap("dark", b * 0.05, b * 0.95, 0.06, 0.98, 0.002); flap("b", b * 0.055, b * 0.945, 0.2, 0.86, 0.006); const n = max(8, round(b / 0.05)); for (const k of N(n, (k) => (k + 0.5) / n)) f.box("dark", b * (0.04 + 0.92 * k) - 0.017, b * (0.04 + 0.92 * k) + 0.017, d * 0.4, d * 0.9, h - 0.001, h + 0.002); f.box("led", b * 0.86, b * 0.9, -0.001, 0.004, h * 0.48, h * 0.5);
  }),
  /* Ground source heat pump, a cabinet as tall as a fridge with the water heater inside: two front panels and a display between them. */
  groundSourceHeatPump: model((f, b, d, h) => {
    const y = min(0.03, h * 0.02), e = 0.02, m = h * 0.55, s = min(0.2, h * 0.11); for (const u of [0.05, b - 0.05]) for (const w of [0.07, d - 0.05]) f.rings("dark", [[u, w, 0.02, 0.02, 0], [u, w, 0.02, 0.02, y + 0.002]], 8);
    f.box("b", 0, b, e, d, y, h); f.box("a", 0.004, b - 0.004, 0, e + 0.002, y + 0.01, m - 0.004); f.box("a", 0.004, b - 0.004, 0, e + 0.002, m + s + 0.004, h - 0.006); f.box("dark", 0.004, b - 0.004, 0.004, e + 0.002, m, m + s); f.box("screen", b * 0.3, b * 0.58, 0.001, 0.006, m + s * 0.2, m + s * 0.8); disc(f, "a", b * 0.72, -0.012, 0.006, m + s / 2, min(0.03, s * 0.25), 16);
    for (const [u, w] of [[0.2, 0.86], [0.36, 0.86], [0.64, 0.86], [0.8, 0.86]]) f.rings("copper", [[b * u, d * w, 0.014, 0.014, h - 0.01], [b * u, d * w, 0.014, 0.014, h + 0.012]], 8);
  }),
  waterHeater: roundTank(false), wallWaterHeater: roundTank(true),
  /* Round air purifier: air in all round through the lower part, and out through the top. */
  airPurifier: model((f, b, d, h) => {
    const u = b / 2, w = d / 2, R = (r, y) => [u, w, u * r, w * r, y], g1 = h * 0.08, g2 = h * 0.62, n = 40; f.rings("b", [R(0.86, 0), R(0.93, 0.012), R(0.93, h * 0.9)], 28); f.rings("a", [R(0.94, 0.01), R(1, 0.022), R(1, g1), R(0.94, g1 + 0.002)], 28); f.rings("a", [R(0.94, g2 - 0.002), R(1, g2), R(1, h * 0.93), R(0.95, h * 0.96), R(0.78, h * 0.965)], 28);
    f.sheet("a", N(n, (k) => { const a = 2 * PI * k / n, e = 0.05, p = (z, y) => [u + u * 0.985 * cos(z), w - w * 0.985 * sin(z), y]; return [p(a - e, g1), p(a + e, g1), p(a + e, g2), p(a - e, g2)]; }), [0]); f.rings("b", [R(0.76, h * 0.95), R(0.76, h * 0.975)], 24); f.rings("a", [R(0.6, h * 0.95), R(0.6, h * 0.99), R(0.5, h)], 22); f.box("led", u - 0.02, u + 0.02, -0.001, 0.004, h * 0.8, h * 0.808);
  }),
  /* Dehumidifier on castors: a grille on the upper front, the water tank below, a panel and a handle on top. */
  dehumidifier: model((f, b, d, h) => {
    const y = min(0.035, h * 0.07), t = h - min(0.02, h * 0.04), m = y + (t - y) * 0.42, e = 0.012, n = max(4, round((t - m) * 0.62 / 0.022)); for (const u of [b * 0.15, b * 0.85]) for (const w of [d * 0.22, d * 0.8]) wheel(f, "b", u - 0.01, u + 0.01, w, y * 0.55, y * 0.55, y * 0.55, 10);
    f.soft("a", 0, b, e, d, y, t, 0.03); f.soft("a", b * 0.05, b * 0.95, 0, e + 0.03, y + 0.012, m - 0.006, 0.01); f.box("water", b * 0.42, b * 0.58, -0.001, 0.006, y + (m - y) * 0.25, y + (m - y) * 0.8); f.box("b", b * 0.1, b * 0.9, e - 0.003, e + 0.004, m + 0.02, m + 0.02 + (t - m) * 0.68); N(n, (k) => { const v = m + 0.03 + ((t - m) * 0.68 - 0.02) * (k + 0.5) / n; f.box("a", b * 0.1, b * 0.9, e - 0.008, e, v - 0.004, v + 0.004); });
    f.box("b", b * 0.2, b * 0.8, d * 0.14, d * 0.34, t - 0.002, t + 0.003); f.pipe("b", [[b * 0.24, d * 0.62, t - 0.004], [b * 0.27, d * 0.62, h - 0.008], [b * 0.73, d * 0.62, h - 0.008], [b * 0.76, d * 0.62, t - 0.004]], 0.008, 6);
  }),
  /* Portable air conditioner on castors: a flap for the cold air at the top, a panel, a grille low on the side and the start of the hose at the back. */
  portableAirConditioner: model((f, b, d, h) => {
    const y = min(0.03, h * 0.06), e = d * 0.88, n = 7; for (const u of [b * 0.14, b * 0.86]) for (const w of [d * 0.14, d * 0.74]) wheel(f, "b", u - 0.01, u + 0.01, w, y * 0.6, y * 0.6, y * 0.6, 10);
    f.plump("a", 0, b, 0.006, e, y, h, min(0.05, d * 0.16)); f.box("b", b * 0.14, b * 0.86, 0.003, 0.02, h * 0.76, h * 0.9); for (const k of N(3, (k) => k)) f.box("a", b * 0.15, b * 0.85, 0, 0.012, h * (0.775 + 0.04 * k), h * (0.785 + 0.04 * k)); f.box("b", b * 0.24, b * 0.76, d * 0.1, d * 0.34, h - 0.002, h + 0.001); f.box("led", b * 0.46, b * 0.54, d * 0.18, d * 0.24, h, h + 0.002);
    for (const k of N(n, (k) => k)) f.box("b", b * 0.2, b * 0.8, 0.004, 0.008, h * (0.14 + 0.035 * k), h * (0.15 + 0.035 * k)); for (const u of [[-0.001, 0.006], [b - 0.006, b + 0.001]]) f.box("b", ...u, d * 0.3, d * 0.6, h * 0.66, h * 0.7);
    disc(f, "b", b / 2, e - 0.01, e + d * 0.03, h * 0.6, min(b * 0.2, 0.085), 18); for (const k of N(3, (k) => k)) disc(f, "hose", b / 2, e + d * (0.03 + 0.03 * k), e + d * (0.048 + 0.03 * k + (k > 1 ? 0.012 : 0)), h * 0.6, min(b * 0.18, 0.075), 18); disc(f, "hose", b / 2, e, d * 0.99, h * 0.6, min(b * 0.165, 0.068), 14);
  }),
  /* Patio heater on gas: a round foot for the bottle, a pole, a burner behind a metal net and a wide shade that throws the heat down. */
  patioHeater: model((f, b, d, h) => {
    const u = b / 2, w = d / 2, R = (r, y) => [u, w, r, r, y], H = min(0.8, h * 0.36), r = min(b, d) * 0.28, t = h - 0.16, g = h - 0.42;
    f.rings("a", [R(r, 0), R(r, 0.03), R(r * 0.86, 0.035)], 24); f.rings("a", [R(r * 0.8, 0.03), R(r * 0.8, H - 0.04), R(r * 0.72, H), R(0.05, H + 0.02)], 24); f.box("line", u - 0.002, u + 0.002, w - r * 0.803, w - r * 0.78, 0.05, H - 0.05); f.rings("a", [R(0.032, H), R(0.032, g)], 14); f.rings("a", [R(0.05, g - 0.12), R(0.085, g - 0.08), R(0.085, g)], 18); disc(f, "line", u, w - 0.1, w - 0.08, g - 0.04, 0.02, 10);
    f.rings("glow", [R(0.078, g), R(0.092, t - 0.05)], 20); for (const k of N(4, (k) => k / 3)) f.rings("b", [R(0.082 + 0.014 * k, g + (t - g - 0.05) * k - 0.003), R(0.082 + 0.014 * k, g + (t - g - 0.05) * k + 0.003)], 18); for (const k of N(8, (k) => k * PI / 4)) f.pipe("b", [[u + 0.082 * cos(k), w + 0.082 * sin(k), g], [u + 0.096 * cos(k), w + 0.096 * sin(k), t - 0.05]], 0.003, 4); f.rings("a", [R(0.11, t - 0.05), R(0.11, t - 0.03), R(0.03, t)], 18); f.rings("a", [R(0.012, t - 0.02), R(0.012, h - 0.03)], 8);
    f.rings("b", [[u, w, b / 2, d / 2, h - 0.11], [u, w, b / 2, d / 2, h - 0.1], [u, w, b * 0.36, d * 0.36, h - 0.04], [u, w, b * 0.16, d * 0.16, h - 0.008], [u, w, 0.03, 0.03, h]], 32);
  }),
  /* Infrared heater on a wall: a long case that points down, with a glowing pipe in front of a bright reflector. */
  infraredHeater: model((f, b, d, h) => {
    const e = min(0.02, b * 0.05), P = (u) => [[u, d * 0.84, h * 0.3], [u, d * 0.1, 0], [u, 0, h * 0.12], [u, d * 0.34, h], [u, d * 0.84, h * 0.94]], at = (k, o) => [d * (0.34 * (k - 0.12) / 0.88) + o, h * k];
    f.loft("a", [P(e), P(b - e)]); for (const u of [[0, e], [b - e, b]]) f.loft("b", u.map(P)); f.box("b", b / 2 - 0.05, b / 2 + 0.05, d * 0.8, d, h * 0.4, h * 0.85);
    const face = (c, u1, u2, k1, k2, o) => f.sheet(c, [[[u1, ...at(k1, o)], [u2, ...at(k1, o)], [u2, ...at(k2, o)], [u1, ...at(k2, o)]]], [0, 1]); face("shine", e * 1.6, b - e * 1.6, 0.2, 0.92, -0.001); for (const k of [0.42, 0.7]) { const [w, y] = at(k, -0.0022); f.pipe("glow", [[e * 2, w, y], [b - e * 2, w, y]], 0.0045, 8); } for (const k of N(max(3, round(b / 0.045)), (k) => k)) { const n = max(3, round(b / 0.045)), u = e * 1.6 + (b - e * 3.2) * (k + 0.5) / n; face("b", u - 0.0012, u + 0.0012, 0.16, 0.96, -0.0068); }
  }),
  /* Humidifier: an oval foot with a panel, a tank you can see the water in and a nozzle on top. */
  humidifier: model((f, b, d, h) => {
    const u = b / 2, w = d / 2, O = (r, y) => [u, w, u * r, w * r, y], m = h * 0.26; f.rings("a", [O(0.86, 0), O(0.94, h * 0.03), O(0.98, m)], 28); f.rings("b", [O(0.95, m - 0.001), O(0.95, m + h * 0.012)], 28); f.rings("water", [O(0.98, m + h * 0.01), O(1, h * 0.5), O(0.95, h * 0.72), O(0.8, h * 0.88)], 28); f.rings("a", [O(0.81, h * 0.875), O(0.72, h * 0.93), O(0.4, h * 0.96)], 28); f.rings("b", [[u, w, 0.024, 0.024, h * 0.95], [u, w, 0.02, 0.02, h]], 14); f.box("b", u - 0.004, u + 0.004, -0.001, w * 0.1, h * 0.34, h * 0.64);
    disc(f, "b", u, 0.001, w * 0.12, h * 0.14, h * 0.055, 18); f.box("led", u - 0.012, u + 0.012, 0, 0.002, h * 0.137, h * 0.146);
  }),
  /* Ceiling fan with a lamp: a cup against the ceiling, a rod, the motor and four blades that are twisted a little. */
  ceilingFan: model((f, b, d, h) => {
    const u = b / 2, w = d / 2, R = (r, y) => [u, w, r, r, y], y = min(h * 0.42, 0.16), k = min(b, d) / 1.32, n = 4; f.rings("a", [R(0.035, h - 0.06), R(0.07, h - 0.045), R(0.075, h)], 20); f.rings("a", [R(0.013, y), R(0.013, h - 0.05)], 10); f.rings("a", [R(0.1 * k, y - 0.055), R(0.12 * k, y - 0.03), R(0.12 * k, y + 0.03), R(0.05 * k, y + 0.055)], 26);
    f.rings("shade", [R(0.03 * k, 0), R(0.075 * k, 0.012), R(0.1 * k, 0.04), R(0.1 * k, y - 0.052)], 24);
    for (const q of N(n, (q) => PI / 2 + 2 * PI * q / n)) { const at = (r, s, z) => [u + u * r * cos(q) - w * s * sin(q), w - w * r * sin(q) - u * s * cos(q), z], blade = (r, s, l) => [at(r, -s, y + l), at(r, s, y - l), at(r, s, y - l + 0.007), at(r, -s, y + l + 0.007)]; f.loft("b", [blade(0.15, 0.05, 0.008), blade(0.3, 0.1, 0.016), blade(0.85, 0.115, 0.014), blade(0.97, 0.085, 0.01), blade(0.994, 0.03, 0.004)]); }
  }),
  /* Round tiled stove: a plinth, rows of tiles with every other joint moved half a tile, brass doors and a crown. A higher one has more rows. */
  roundTiledStove: model((f, b, d, h) => {
    const R = (c, l, n = 24) => f.rings(c, l.map(([r, y]) => [b / 2, d / 2, r * b / 2, r * d / 2, y]), n), y1 = 0.2, y2 = h - 0.26, n = max(3, round((y2 - y1) / 0.22)), s = (y2 - y1) / n, at = (k, r, y) => { const a = 2 * PI * k / 24; return [b / 2 + b / 2 * r * cos(a), d / 2 - d / 2 * r * sin(a), y]; };
    R("a", [[0.98, 0], [1, 0.03], [1, 0.13], [0.94, 0.17], [0.9, y1]]); R("a", [[0.88, y1], [0.88, y2]]); R("a", [[0.9, y2], [0.95, y2 + 0.05], [0.93, y2 + 0.09], [0.93, h - 0.1], [1, h - 0.05], [1, h - 0.02], [0.94, h]]);
    f.sheet("joint", N(n - 1, (i) => y1 + (i + 1) * s).flatMap((y) => N(24, (k) => [at(k, 0.884, y - 0.0025), at(k + 1, 0.884, y - 0.0025), at(k + 1, 0.884, y + 0.0025), at(k, 0.884, y + 0.0025)])), [0]);
    f.sheet("joint", N(n, (i) => i).flatMap((i) => N(12, (k) => { const q = 2 * k + i % 2; return [at(q - 0.03, 0.885, y1 + i * s), at(q + 0.03, 0.885, y1 + i * s), at(q + 0.03, 0.885, y1 + (i + 1) * s), at(q - 0.03, 0.885, y1 + (i + 1) * s)]; })), [0]);
    tiledDoors(f, b / 2, min(0.36, b * 0.46), 0.02, d * 0.16, min(0.62, h * 0.3), min(0.42, h * 0.2));
  }),
  /* Tiled stove for a corner: straight along the walls and slanted in front. The walls are at the back and on the right, as for the brick fireplace. */
  cornerTiledStove: model((f, b, d, h) => {
    const shape = (i, y) => { const k = 0.46; return [[b, i, y], [b, d, y], [i, d, y], [i, d * k + i * 0.41, y], [b * k + i * 0.41, i, y]]; }, tier = (c, l) => f.loft(c, l.map(([i, y]) => shape(i, y))), y1 = 0.2, y2 = h - 0.26, n = max(3, round((y2 - y1) / 0.22)), s = (y2 - y1) / n, g = 0.045, F = shape(g, 0), O = shape(g - 0.002, 0);
    tier("a", [[0.005, 0], [0, 0.03], [0, 0.13], [0.03, 0.17], [0.035, y1]]); tier("a", [[g, y1], [g, y2]]); tier("a", [[0.035, y2], [0.012, y2 + 0.05], [0.025, y2 + 0.09], [0.025, h - 0.1], [0, h - 0.05], [0, h - 0.02], [0.02, h]]);
    const sides = [[O[2], O[3], 1], [O[3], O[4], 2], [O[4], O[0], 1]], on = ([p, q], t, y) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, y];
    f.sheet("joint", sides.flatMap((e) => N(n - 1, (i) => y1 + (i + 1) * s).map((y) => [on(e, 0, y - 0.0025), on(e, 1, y - 0.0025), on(e, 1, y + 0.0025), on(e, 0, y + 0.0025)]))); f.sheet("joint", sides.flatMap((e) => N(n, (i) => i).flatMap((i) => N(e[2] + 1, (k) => (k + (i % 2) / 2) / e[2]).filter((t) => t > 0.01 && t < 0.99).map((t) => [on(e, t - 0.004, y1 + i * s), on(e, t + 0.004, y1 + i * s), on(e, t + 0.004, y1 + (i + 1) * s), on(e, t - 0.004, y1 + (i + 1) * s)]))));
    /* the doors sit on the slanted side */
    const [p, q] = [F[3], F[4]], l = Math.hypot(q[0] - p[0], q[1] - p[1]), e = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], turn = ([u, w, y]) => [(p[0] + q[0]) / 2 + u * e[0] - w * e[1], (p[1] + q[1]) / 2 + u * e[1] + w * e[0], y], box = (c, u1, u2, w1, w2, y1, y2) => f.loft(c, [y1, y2].map((y) => [[u1, w1, y], [u2, w1, y], [u2, w2, y], [u1, w2, y]].map(turn)));
    tiledDoors({ box }, 0, min(0.36, l * 0.8), -0.025, 0.01, min(0.62, h * 0.3), min(0.42, h * 0.2));
  }),
});

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  pipedWallBoiler: {"group":"Heating","m":[73,32.6,229],"f":["#f4f3ef","#d8d5cc"],"linking":["water_heater","climate","binary_sensor","sensor"],"modeKey":"floor","template":"pipedWallBoiler","pal":{"panel":"#f6f6f2","steel":"#9aa0a8","copper":"#c9a85c"}},
  ribbedRadiator: {"group":"Heating","m":[120,8,52],"f":["#fdfbf6","#efede7"],"linking":["climate","switch","binary_sensor","sensor"],"modeKey":"floor","mount":"wall","up":12,"template":"ribbedRadiator","pal":{"metal":"#9aa0a8"}},
  slattedAirVent: {"group":"Heating","m":[25,5,25],"f":["#f1efe9","#c9c6be"],"modeKey":"floor","mount":"wall","up":195,"template":"slattedAirVent"},
  hoodedFireplace: {"group":"Heating","m":[70.7,59.1,238.8],"f":["#2f3033","#b9975b"],"modeKey":"floor","template":"hoodedFireplace","pal":{"stone":"#9c9085","slot":"#17181a"}},
  slabHearth: {"group":"Heating","m":[176,89,4],"f":["#8f8b84","#b98d5e"],"modeKey":"floor","template":"slabHearth","pal":{"joint":"#a3a39d"}},
  cornerBrickFireplace: {"group":"Heating","m":[125,125,240],"f":["#fdfbf6","#d9d6cd"],"modeKey":"floor","template":"cornerBrickFireplace","pal":{"floor":"#4a3230","joint":"#a3a39d","soot":"#50525b","screen":"#141518"}},
  dialThermostat: {"group":"Heating","m":[8,3,8],"f":["#f6f6f2","#fdfbf6"],"modeKey":"floor","mount":"wall","up":140,"template":"dialThermostat","linking":"climate","pal":{"mark":"#6b6f76"}},
  ceilingAirValve: {"group":"Heating","m":[16,16,5],"f":["#f6f6f2","#50525b"],"modeKey":"roof","template":"ceilingAirValve"},
  airHeatPumpIndoorUnit: {"group":"Heating","m":[82,21.5,30],"f":["#f7f7f5","#e2e3e2"],"linking":["climate","water_heater","binary_sensor","sensor"],"modeKey":"floor","mount":"wall","up":200,"template":"airHeatPumpIndoorUnit","pal":{"dark":"#4a4e54","led":"#7fc3d8"}},
  groundSourceHeatPump: {"group":"Heating","m":[60,62,180],"f":["#f2f2f0","#c9ccce"],"linking":["climate","water_heater","binary_sensor","sensor"],"modeKey":"floor","template":"groundSourceHeatPump","pal":{"dark":"#33373c","screen":"#7fa9c4","copper":"#b98a5e"}},
  waterHeater: {"group":"Heating","m":[58,58,164],"f":["#f2f2f0","#8b9096"],"linking":["water_heater","climate","binary_sensor","sensor"],"modeKey":"floor","template":"waterHeater","pal":{"dial":"#2f3338","copper":"#b98a5e"}},
  wallWaterHeater: {"group":"Heating","m":[44,44,94.5],"f":["#f2f2f0","#8b9096"],"linking":["water_heater","climate","binary_sensor","sensor"],"modeKey":"floor","mount":"wall","up":110,"template":"wallWaterHeater","pal":{"dial":"#2f3338","copper":"#b98a5e"}},
  airPurifier: {"group":"Heating","m":[34.3,34.3,58.7],"f":["#f4f4f2","#5a5f66"],"linking":["fan","switch","binary_sensor","sensor"],"modeKey":"floor","template":"airPurifier","pal":{"led":"#7fd0a8"}},
  dehumidifier: {"group":"Heating","m":[35.5,25.9,56.7],"f":["#f4f4f2","#5a5f66"],"linking":["humidifier","switch","binary_sensor","sensor"],"modeKey":"floor","template":"dehumidifier","pal":{"water":"#8fb7cc"}},
  portableAirConditioner: {"group":"Heating","m":[42.5,34.5,70],"f":["#f4f4f2","#4a4e54"],"modeKey":"floor","linking":["climate","binary_sensor","sensor"],"pal":{"hose":"#d4d6d6","led":"#7fc3d8"},"template":"portableAirConditioner"},
  patioHeater: {"group":"Heating","m":[81.5,81.5,225],"f":["#b4b9bd","#c9cdd0"],"modeKey":"floor","linking":["climate","binary_sensor","sensor"],"place":"outdoor","pal":{"line":"#6d7278","glow":"#d9793a"},"template":"patioHeater"},
  infraredHeater: {"group":"Heating","m":[50,7.7,16.9],"f":["#d9dcde","#3a3d42"],"modeKey":"floor","linking":["climate","binary_sensor","sensor"],"mount":"wall","up":220,"pal":{"shine":"#eceff0","glow":"#d9793a"},"template":"infraredHeater"},
  humidifier: {"group":"Heating","m":[24.5,19.2,34],"f":["#f4f4f2","#33373c"],"modeKey":"surface","linking":["humidifier","switch","binary_sensor","sensor"],"pal":{"water":"#a9c3d2","led":"#7fc3d8"},"template":"humidifier"},
  ceilingFan: {"group":"Heating","m":[132,132,33.3],"f":["#f4f4f2","#b88c60"],"modeKey":"roof","linking":["fan","switch","binary_sensor","sensor"],"upDrawn":0,"mount":"ceiling","place":"indoor","pal":{"shade":"#fbf6e6"},"template":"ceilingFan"},
  roundTiledStove: {"group":"Heating","m":[77,77,230],"f":["#f4f2ea","#b9954f"],"modeKey":"floor","pal":{"joint":"#cfcabd","dark":"#7a5f2e"},"template":"roundTiledStove"},
  cornerTiledStove: {"group":"Heating","m":[72,72,239],"f":["#f4f2ea","#b9954f"],"modeKey":"floor","pal":{"joint":"#cfcabd","dark":"#7a5f2e"},"template":"cornerTiledStove"},
};
