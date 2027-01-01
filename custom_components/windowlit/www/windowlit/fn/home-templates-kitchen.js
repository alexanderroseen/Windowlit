/* Catalogue drawings: kitchen. */
import { N, few, curve, model, cabinet, disc, bar, ell, ref } from "./home-templates-base.js";
import { BOWLS, insetSinks, whole } from "./worktop-sinks.js";

const { PI, sin, cos, min, max, round } = Math;

function island(f, b, d, h, sunk) {
  const t = min(0.06, h * 0.07), p = min(0.18, h * 0.2), H = h - 0.007, y0 = H - t, i = 0.055, e = 0.07, w1 = e, w2 = d - e, B = y0 - p, k = b - 2 * i; f.box("a", i + 0.12, b - i - 0.12, w1 + 0.12, w2 - 0.12, 0, p); const sw = sunk ? min(0.56, b * 0.3) : 0, sd = min(0.42, d * 0.5), s2 = b - 0.16, s1 = s2 - sw, wa = (d - sd) / 2, wb = d - wa, yb = max(p + 0.02, H - 0.16);   // yb: the bottom of the bowl
  if (sunk) { f.box("b", i + 0.02, b - i - 0.02, w1 + 0.004, w2 - 0.004, p, yb - 0.002); for (const [p1, p2, q1, q2] of [[i + 0.02, s1, w1 + 0.004, w2 - 0.004], [s2, b - i - 0.02, w1 + 0.004, w2 - 0.004], [s1, s2, w1 + 0.004, wa], [s1, s2, wb, w2 - 0.004]]) f.box("b", p1, p2, q1, q2, yb - 0.002, y0 - 0.004); } else f.box("b", i + 0.02, b - i - 0.02, w1 + 0.004, w2 - 0.004, p, y0 - 0.004);
  for (const u of [i, b - i - 0.02]) f.box("a", u, u + 0.02, w1, w2, p, y0);
  const l = k - 0.05, n = max(1, round(l / 0.8)), s = l / n, u0 = i + 0.025; for (const c of N(n, (c) => c)) { let y = p; for (const q of [0.4, 0.36, 0.24]) { const g = B * q, u = u0 + (c + 0.5) * s, a = min(0.34, s * 0.45), z = y + g - min(0.07, g * 0.36); f.box("a", u0 + c * s + 0.0055, u0 + (c + 1) * s - 0.0055, w1, w1 + 0.004, y + 0.0055, y + g - 0.0055); f.box("metal", u - a / 2, u + a / 2, w1 - 0.03, w1 - 0.018, z - 0.006, z + 0.006); for (const x of [-1, 1]) f.box("metal", u + x * (a / 2 - 0.02) - 0.006, u + x * (a / 2 - 0.02) + 0.006, w1 - 0.018, w1, z - 0.006, z + 0.006); y += g; } }
  const m = max(1, round(l / 0.6)), q = l / m; for (const c of N(m, (c) => c)) { const u = u0 + (c + 0.5) * q + (c % 2 ? -1 : 1) * (q / 2 - 0.05), y = p + B * 0.78; f.box("a", u0 + c * q + 0.0055, u0 + (c + 1) * q - 0.0055, w2 - 0.004, w2, p + 0.0055, y0 - 0.0055); f.box("metal", u - 0.006, u + 0.006, w2 + 0.018, w2 + 0.03, y - 0.09, y + 0.09); for (const x of [-0.07, 0.07]) f.box("metal", u - 0.006, u + 0.006, w2, w2 + 0.018, y + x - 0.006, y + x + 0.006); }
  if (sunk) { f.box("b", 0, s1, 0, d, y0, H); f.box("b", s2, b, 0, d, y0, H); f.box("b", s1, s2, 0, wa, y0, H); f.box("b", s1, s2, wb, d, y0, H); const R = (g, y) => [[s1 + g, wa + g, y], [s2 - g, wa + g, y], [s2 - g, wb - g, y], [s1 + g, wb - g, y]], T = R(-0.015, H + 0.003), Q = R(0.03, yb); f.sheet("metal", [...N(4, (c) => [T[c], T[(c + 1) % 4], Q[(c + 1) % 4], Q[c]]), Q]); f.rings("b", [[(s1 + s2) / 2, d / 2, 0.045, 0.045, yb], [(s1 + s2) / 2, d / 2, 0.045, 0.045, yb + 0.004]], 20); const u = (s1 + s2) / 2, w = wb + 0.05; f.pipe("metal", curve([[u, w, H], [u, w, H + 0.27], [u, w - 0.08, H + 0.33], [u, w - 0.18, H + 0.31], [u, w - 0.22, H + 0.25]], 3), 0.011, 12); } else f.box("b", 0, b, 0, d, y0, H);
  const room = sunk ? s1 : b, hu = room / 2, gw = min(0.8, room - 0.2) / 2, gd = min(0.52, d - 0.24) / 2, z = min(gw / 0.4, gd / 0.26), r = 0.012, c = d / 2; f.box("b", hu - gw + r, hu + gw - r, c - gd + r, c + gd - r, H, H + 0.005); for (const x of [-1, 1]) { f.box("metal", hu - gw, hu + gw, c + x * (gd - r / 2) - r / 2, c + x * (gd - r / 2) + r / 2, H, h); f.box("metal", hu + x * (gw - r / 2) - r / 2, hu + x * (gw - r / 2) + r / 2, c - gd + r, c + gd - r, H, h); }
  for (const [u, w, q] of [[-0.245, 0.115, 0.08], [-0.24, -0.125, 0.095], [0, -0.005, 0.135], [0.245, 0.115, 0.08], [0.24, -0.125, 0.095]]) f.sheet("metal", N(16, (j) => { const V = (g, o) => [hu + u * z + g * z * cos(PI * o / 8), c + w * z + g * z * sin(PI * o / 8), H + 0.0065]; return [V(q, j), V(q, j + 1), V(q - 0.006, j + 1), V(q - 0.006, j)]; }), [0]);
}
const KITCHEN = (h) => ({ p: min(0.1, h * 0.12), t: min(0.04, h * 0.06), e: 0.03 });
const kitchenBody = (f, b, d, h) => { const { p, t, e } = KITCHEN(h); f.box("a", 0, b, e + 0.018, d, p, h - t); f.box("plinth", 0.004, b - 0.004, e + 0.06, d, 0, p); f.box("b", 0, b, 0, d, h - t, h); return { p, t, e, y: h - t }; };

/** kit.js lets the sinks down into their worktops when the kitchen is fetched. */
export const sinks = { insetSinks, whole };
const LIP = 0.015;   // how far the rim is folded down into the bowl
/* A bowl in a worktop: its sides lean in a little, and it is closed all round, so that nothing of the cabinet is seen in it. */
const bowl = (f, [u1, u2, w1, w2], y, deep) => {
  const i = 0.02, T = [[u1, w1, y], [u2, w1, y], [u2, w2, y], [u1, w2, y]], B = [[u1 + i, w1 + i, -deep], [u2 - i, w1 + i, -deep], [u2 - i, w2 - i, -deep], [u1 + i, w2 - i, -deep]];
  f.sheet("bowl", [...N(4, (k) => [T[k], T[(k + 1) % 4], B[(k + 1) % 4], B[k]]), B]);
};

export const drawings = () => ({
  handlelessCabinet: cabinet(false),
  glassOven: model((f, b, d, h) => {
    f.box("a", 0, b, 0, d, 0, h); f.part("down", () => f.box("b", 0.05, b - 0.05, -0.004, 0, 0.05, h - 0.17)); f.box("screen", b * 0.38, b * 0.62, -0.004, 0, h - 0.05, h - 0.015);
    for (const u of [b * 0.2, b * 0.8]) f.knob("metal", u, h - 0.032, 0.018); f.part("down", () => f.pull("metal", b / 2, h - 0.11, b * 0.82, true));
  }),
  builtInMicrowave: model((f, b, d, h) => { f.box("a", 0, b, 0, d, 0, h); f.part("left", () => f.box("b", 0.03, b * 0.72, -0.004, 0, 0.03, h - 0.03)); f.box("screen", b * 0.77, b - 0.03, -0.004, 0, h - 0.09, h - 0.04); f.part("left", () => f.pull("metal", b * 0.745, h / 2, h * 0.7, false, 0.018)); f.knob("metal", b * 0.87, h * 0.25, 0.02); }),
  photoFridge: model((f, b, d, h, _roof, _letter, _sunk, v) => {   // v: the notes on a fridge beside another one hang differently
    const w = 0.048, t = min(0.04, (d - w) / 2), y0 = h * 0.44; f.box("a", 0, b, w + t, d, 0, h); f.box("a", 0, b, w, w + t, 0, y0);   // the upper door is a part of its own; the handle is part of the depth
    const keys = ["light", "p1", "p2", "p3", "light", "p4"], n = max(1, Math.floor((b - 0.2) / 0.105));
    f.part("left", () => { f.box("a", 0, b, w, w + t, y0, h); bar(f, "b", b - 0.05, h * 0.68, h * 0.42, w, true); for (const k of N(4 * n, (k) => k).filter((k) => !v || (k * 7 + v * 5) % 6)) { const row = (k / n) | 0, u = 0.07 + 0.105 * (k % n) + 0.012 * ((k + v) % 3), y = h * 0.58 + 0.145 * row + 0.02 * ((k * 5 + v * 2) % 3), wide = (k + v * 2) % 3 === 1; f.box(keys[(k * 5 + 1 + v * (1 + row)) % 6], u, u + (wide ? 0.09 : 0.07), w - 0.003, w, y, y + (wide ? 0.07 : 0.1)); } });
  }),
  chimneyHood: model((f, b, d, h) => {
    const p = min(0.187, b / 3), q = min(0.115, d / 3), t = min(0.055, h * 0.2); f.box("a", 0, b, 0, d, 0.004, t); f.box("a", b / 2 - p, b / 2 + p, d / 2 - q, d / 2 + q, t, h); f.box("b", 0.14, b - 0.14, 0.07, d - 0.07, 0, 0.004);
    for (const u of [0.08, b - 0.08]) f.spot("light", u, d / 2, 0.004); for (const k of N(4, (k) => k)) f.box("b", b / 2 - 0.06 + k * 0.035, b / 2 - 0.045 + k * 0.035, -0.003, 0, t * 0.35, t * 0.65);
    for (const w of [d / 2 - q - 0.002, d / 2 + q]) for (const k of N(5, (k) => k)) f.box("b", b / 2 - 0.06, b / 2 + 0.06, w, w + 0.002, h - 0.22 + k * 0.025, h - 0.21 + k * 0.025);
  }),
  /* Kitchen base units in a row: three drawers each, bar handles, a plinth and a worktop. */
  drawerBaseRow: model((f, b, d, h) => {
    const top = min(0.06, h * 0.07), p = h * 0.16, y2 = h - top, w = 0.038, n = max(1, round(b / 0.59)), s = b / n, H = y2 - p;
    f.box("b", 0, b, 0, d, y2, h); f.box("a", 0, b, w, d, p, y2); f.box("a", 0, b, w + 0.07, d, 0, p); for (const k of N(n - 1, (k) => k + 1)) f.box("gap", k * s - 0.002, k * s + 0.002, w - 0.002, w, p, y2);
    for (const q of [0.395, 0.765]) f.box("gap", 0, b, w - 0.002, w, p + H * q - 0.002, p + H * q + 0.002); for (const k of N(n, (k) => k)) for (const q of [0.31, 0.68, 0.925]) bar(f, "metal", (k + 0.5) * s, p + H * q, s * 0.6, w);
  }),
  /* Tall kitchen cabinet with a long door, a cupboard door above it and a plinth. */
  tallPantryCabinet: model((f, b, d, h) => {
    const w = 0.034, y = h * 0.61; f.box("b", 0, b, w + 0.048, d, 0, h); f.box("a", 0.005, b - 0.005, w, w + 0.048, h * 0.043, y); f.box("a", 0.005, b - 0.005, w, w + 0.048, y + 0.02, h - 0.02);
    f.box("metal", b * 0.28, b * 0.72, 0, w, y - 0.08, y - 0.06); f.box("metal", b - 0.055, b - 0.045, 0.004, w, y + 0.08, y + 0.3);
  }),
  /* Tall housing for built-in ovens: two drawers below, an open niche with the cabinet behind it. */
  ovenHousing: model((f, b, d, h) => {
    const w = 0.025, y1 = h * 0.078, y2 = h * 0.34, m = (y1 + y2) / 2; f.box("b", 0, b, w + 0.07, d, y1, h); f.box("b", 0, b, w + 0.14, d, 0, y1); f.box("a", 0.005, b - 0.005, w, w + 0.07, y1, m - 0.002); f.box("a", 0.005, b - 0.005, w, w + 0.07, m + 0.002, y2);
    for (const y of [m - 0.06, y2 - 0.06]) bar(f, "metal", b / 2, y, b * 0.6, w);
  }),
  /* Drying cabinet on a worktop: metal sides, two shelves, plates in a rack and a roller shutter that is nearly up. */
  rollShutterCabinet: model((f, b, d, h) => {
    const t = 0.03, i = d - 0.02, y = h * 0.68; f.box("a", 0, t, 0.01, d, 0, h); f.box("a", b - t, b, 0.01, d, 0, h); f.box("a", t, b - t, 0.014, d, h * 0.942, h); f.box("b", t, b - t, i, i + 0.01, 0, h * 0.942); f.box("b", t, b - t, 0.03, i, 0, 0.012);
    for (const q of [0.261, 0.471]) f.box("a", t, b - t, 0.035, i, h * q, h * q + 0.016); f.box("b", t, b - t, 0.032, 0.036, y, h * 0.942); const n = max(4, round((h * 0.942 - y) / 0.022)), s = (h * 0.942 - y) / n; for (const k of N(n, (k) => k)) f.box("a", t, b - t, 0.024, 0.032, y + k * s + 0.002, y + (k + 1) * s - 0.002);
    f.box("a", t, b - t, 0.02, 0.036, y - 0.028, y); f.rings("a", [[b / 2, 0.012, 0.012, 0.012, y - 0.024], [b / 2, 0.012, 0.012, 0.012, y - 0.002]], 8);
    for (const k of N(9, (k) => k)) { const u = t + (b - 2 * t) * (k + 1) / 10; f.pipe("a", [[u, d * 0.27, 0.02], [u, d * 0.27, h * 0.2], [u, d * 0.75, h * 0.2], [u, d * 0.75, 0.02]], 0.003, 3); }
  }),
  /* Tall cabinet with a white side by side fridge and freezer, long handles and magnets on one door. */
  twinDoorFridge: model((f, b, d, h, _roof, _letter, _sunk, v) => {
    const w = 0.055, m = b / 2, t = min(0.04, (d - w) / 2), y1 = h * 0.033, y2 = h * 0.945; f.box("a", 0, b, w + t, d, 0, h); f.box("a", 0, m, w, w + t, 0, h); f.box("a", m, b, w, w + t, 0, y1); f.box("a", m, b, w, w + t, y2, h);
    f.box("gap", m - 0.002, m + 0.002, w - 0.002, w, y1, h); f.box("gap", 0, b, w - 0.003, w, y2, h * 0.948); const handle = (s) => f.pipe("b", curve([[m + s * 0.05, w, h * 0.5], [m + s * 0.05, 0.008, h * 0.52], [m + s * 0.05, 0.008, h * 0.62], [m + s * 0.05, w, h * 0.64]], 2), 0.008, 6);
    handle(-1); const c = ["m1", "m2", "m3", "m4"]; f.part("right", () => { f.box("a", m, b, w, w + t, y1, y2); handle(1); for (const i of N(5, (i) => i)) for (const j of N(9, (j) => j)) if (!v || (i * 3 + j + v) % 4) { const u = m + m * (0.17 + 0.155 * i), y = h * (0.25 + 0.068 * j + 0.02 * ((i + v) % 3)); f.box(c[(i * 2 + j * 3 + v * (1 + i)) % 4], u, u + 0.06, w - 0.002, w, y, y + 0.05); } });
  }),
  /* Kitchen island: drawers on the front, cupboards on the back, an overhanging worktop and a hob. */
  islandHob: model((f, b, d, h) => island(f, b, d, h, false)),
  /* The same island with a sunk sink at the right end. The height includes the tap. */
  islandHobSink: model((f, b, d, h) => island(f, b, d, h - 0.332, true)),
  /* Sink for a worktop: a thin rim, a bowl and a half bowl, draining grooves and a tap at the back. */
  insetSink: model((f, b, d, h, _roof, _letter, sunk) => {
    const l = 0.014, [[x2, x1, w1, w2], [x4, x3]] = BOWLS.insetSink(b, d), e = x4 - 0.03, y = sunk ? -LIP : 0.003, g = sunk ? -sunk : 0.007; f.box("a", 0, sunk ? e : b, 0, d, 0, 0.003); if (sunk) for (const q of BOWLS.insetSink(b, d)) bowl(f, q, -LIP, sunk); else f.box("bowl", x4, x1, w1, w2, 0.003, 0.007);
    for (const [p, q] of [[x1, b], [x3, x2], [e, x4]]) f.box("a", p, q, w1, w2, y, l); f.box("a", e, b, 0, w1, y, l); f.box("a", e, b, w2, d, y, l);
    const n = max(3, round((x4 - 0.03) / 0.05)), s = (x4 - 0.03) / n; for (const k of N(n, (k) => (k + 0.5) * s)) f.box("a", k - 0.009, k + 0.009, d * 0.07, d * 0.93, 0.003, l * 0.7); for (const u of [(x1 + x2) / 2, (x3 + x4) / 2]) f.rings("b", [[u, d * 0.45, 0.035, 0.035, g], [u, d * 0.45, 0.035, 0.035, g + 0.004]], 20);
    const u = (x2 + x3) / 2, H = h - l - 0.011, w = d - 0.045, r = d * 0.42; f.pipe("b", curve([[u, w, l], [u, w, l + H * 0.8], [u, w - r * 0.35, l + H], [u, w - r * 0.8, l + H * 0.94], [u, w - r, l + H * 0.76]], 4), 0.011, 12); f.box("b", u + 0.015, u + 0.085, w - 0.009, w + 0.009, l + 0.02, l + 0.038);
  }),
  /* Sink for a worktop with two bowls of the same size, a wide ledge at the back and the tap in the middle of it. */
  doubleInsetSink: model((f, b, d, h, _roof, _letter, sunk) => {
    const l = 0.014, two = BOWLS.doubleInsetSink(b, d), g = two[0][0], m = b / 2, [, , w1, w2] = two[0], c = (w1 + w2) / 2, y = sunk ? -LIP : 0.003, low = sunk ? -sunk : 0.007; if (!sunk) f.box("a", 0, b, 0, d, 0, 0.003);
    for (const [p, q] of [[0, g], [m - g / 2, m + g / 2], [b - g, b]]) f.box("a", p, q, w1, w2, y, l); f.box("a", 0, b, 0, w1, y, l); f.box("a", 0, b, w2, d, y, l);
    for (const q of two) { const u = (q[0] + q[1]) / 2; if (sunk) bowl(f, q, -LIP, sunk); else f.box("bowl", q[0], q[1], w1, w2, 0.003, 0.007); f.rings("b", [[u, c, 0.045, 0.045, low], [u, c, 0.045, 0.045, low + 0.004]], 20); }
    const H = h - l - 0.011, w = d - 0.045, r = d * 0.42; f.rings("b", [[m, w, 0.024, 0.024, l], [m, w, 0.024, 0.024, l + 0.03]], 20);
    f.pipe("b", curve([[m, w, l], [m, w, l + H * 0.8], [m, w - r * 0.35, l + H], [m, w - r * 0.8, l + H * 0.94], [m, w - r, l + H * 0.76]], 4), 0.011, 12); f.box("b", m + 0.015, m + 0.085, w - 0.009, w + 0.009, l + 0.035, l + 0.053);
  }),
  doorBaseCabinet: model((f, b, d, h) => {
    const { p, e, y } = kitchenBody(f, b, d, h), n = max(1, round(b / 0.5)), s = b / n;
    N(n, (k) => { f.box("a", k * s + 0.002, (k + 1) * s - 0.002, e, e + 0.016, p + 0.002, y - 0.004); bar(f, "metal", k * s + (k % 2 || n === 1 ? 0.05 : s - 0.05), y - 0.14, min(0.16, h * 0.2), e, true); }); f.box("gap", 0.003, b - 0.003, e + 0.014, e + 0.02, p + 0.003, y);
  }),
  ovenBaseCabinet: model((f, b, d, h) => {
    const { p, t, e, y } = kitchenBody(f, b, d, h), g = min(0.6, b), u = (b - g) / 2, k = y - 0.11, r = min(0.56, b - 0.03) / 2, q = min(0.5, d - 0.08) / 2;
    f.box("a", 0.002, b - 0.002, e, e + 0.018, p + 0.002, p + 0.09); f.box("metal", u + 0.003, u + g - 0.003, e, e + 0.02, k, y - 0.004); f.part("down", () => { f.box("dark", u + 0.003, u + g - 0.003, e, e + 0.02, p + 0.095, k - 0.004); f.box("pane", u + 0.07, u + g - 0.07, e - 0.002, e, p + 0.16, k - 0.11); });
    if (u > 0.01) for (const v of [0, b - u]) f.box("a", v + 0.002, v + u - 0.002, e, e + 0.018, p + 0.095, y - 0.004);
    f.part("down", () => bar(f, "metal", b / 2, k - 0.05, g * 0.76, e)); for (const v of [-0.36, -0.2, 0.2, 0.36]) disc(f, "dark", b / 2 + v * g, e - 0.02, e, (k + y) / 2, 0.018, 8);
    f.box("dark", b / 2 - r, b / 2 + r, d / 2 - q, d / 2 + q, h - 0.001, h + 0.004); for (const [v, w, z] of [[-0.5, -0.5, 0.09], [0.5, -0.45, 0.075], [-0.5, 0.5, 0.075], [0.5, 0.45, 0.1]]) f.sheet("metal", N(16, (j) => { const P = (l, i) => [b / 2 + v * r + l * r / 0.28 * cos(PI * i / 8), d / 2 + w * q + l * q / 0.25 * sin(PI * i / 8), h + 0.006]; return [P(z, j), P(z, j + 1), P(z - 0.006, j + 1), P(z - 0.006, j)]; }), [0]);
  }),
  openBaseCabinet: model((f, b, d, h) => {
    const { p, t } = KITCHEN(h), y = h - t, s = 0.018, n = max(1, round((y - p) / 0.32)); f.box("b", 0, b, 0, d, y, h); f.box("plinth", 0.004, b - 0.004, 0.08, d, 0, p);
    for (const u of [0, b - s]) f.box("a", u, u + s, 0.03, d, p, y); f.box("a", s, b - s, d - 0.01, d, p, y); N(n, (k) => f.box("a", s, b - s, 0.034, d, p + (y - p) * k / n, p + (y - p) * k / n + s));
  }),
  cornerBaseCabinet: model((f, b, d, h) => {
    const { p, t, e } = KITCHEN(h), y = h - t, s = min(0.62, b * 0.7, d * 0.7), z = d - s; ell(f, "b", b, d, s, 0, y, h); ell(f, "a", b, d, s, e + 0.018, p, y); ell(f, "plinth", b, d, s, 0.09, 0, p);
    f.box("a", s - e, b - 0.002, z + e, z + e + 0.016, p + 0.002, y - 0.004); f.box("a", s - e - 0.016, s - e, 0.002, z + e, p + 0.002, y - 0.004);
    f.box("metal", b - 0.056, b - 0.044, z + 0.005, z + e, y - 0.22, y - 0.06); f.box("metal", s - e, s - 0.005, 0.044, 0.056, y - 0.22, y - 0.06);
  }),
  cornerWallCabinet: model((f, b, d, h) => {
    const s = min(0.37, b * 0.62, d * 0.62), l = Math.hypot(b - s, d - s), U = (b - s) / l, W = (d - s) / l, P = (k, o, y) => [s + U * k * l - W * o, W * k * l + U * o, y];
    f.loft("a", [0, h].map((y) => [P(0, 0.02, y), P(1, 0.02, y), [b, d, y], [0, d, y], [0, 0, y], [s - 0.02, 0, y]])); const slab = (c, k1, k2, o1, o2, y1, y2) => f.loft(c, [y1, y2].map((y) => [P(k1, o1, y), P(k2, o1, y), P(k2, o2, y), P(k1, o2, y)]));
    slab("b", 0.02, 0.98, 0, 0.018, 0.004, h - 0.004); slab("metal", 0.1, 0.13, -0.022, 0, 0.05, min(0.2, h * 0.4));
  }),
  glassWallCabinet: model((f, b, d, h) => {
    const t = 0.018, e = 0.025, n = max(1, round(b / 0.45)), m = max(1, round(h / 0.32)), s = b / n, r = 0.05;
    for (const u of [0, b - t]) f.box("a", u, u + t, e + t, d, 0, h); for (const y of [0, h - t]) f.box("a", 0, b, e + t, d, y, y + t); f.box("b", t, b - t, d - 0.01, d, t, h - t); N(m - 1, (k) => f.box("b", t, b - t, e + 0.04, d, h * (k + 1) / m - 0.008, h * (k + 1) / m + 0.008));
    N(n, (k) => { const p = k * s + 0.002, q = (k + 1) * s - 0.002; for (const u of [p, q - r]) f.box("a", u, u + r, e, e + t, 0.002, h - 0.002); for (const y of [0.002, h - r]) f.box("a", p + r, q - r, e, e + t, y, y + r - 0.002); f.sheet("glass", [[[p + r, e + 0.009, r], [q - r, e + 0.009, r], [q - r, e + 0.009, h - r], [p + r, e + 0.009, h - r]]]); bar(f, "metal", k % 2 || n === 1 ? p + 0.025 : q - 0.025, min(0.14, h * 0.3), 0.12, e, true); });
  }),
  /* Wine fridge with two zones: a glass door in a frame, shelves with wooden fronts, some bottles and a lit panel between the zones. */
  wineFridge: model((f, b, d, h) => {
    const w = 0.065, t = 0.028, s = min(0.035, b * 0.07), q = 0.055, y0 = min(0.1, h * 0.13), y1 = h - q, m = y0 + (y1 - y0) * 0.6, i = b - 2 * s, g = 0.03;
    f.box("a", 0, b, w, d, 0, y0); f.box("a", 0, b, w, d, y1, h); for (const u of [0, b - s]) f.box("a", u, u + s, w, d, y0, y1); f.box("dark", s, b - s, d - 0.03, d, y0, y1); f.box("dark", s, b - s, w + 0.02, d - 0.03, m - g / 2, m + g / 2); f.box("led", b / 2 - 0.03, b / 2 + 0.03, w + 0.018, w + 0.02, m - 0.007, m + 0.007);
    for (const [low, high, k] of [[y0, m - g / 2, 1], [m + g / 2, y1, 0]]) { const [n, c] = few(300, max(1, round((high - low) / 0.11)), max(2, Math.floor(i / 0.095))), z = (high - low) / n; for (const j of N(n, (j) => j)) { const y = low + j * z + 0.012; f.box("b", s, b - s, w + 0.02, w + 0.038, y - 0.012, y + 0.012); f.box("b", s, b - s, w + 0.038, d - 0.03, y - 0.004, y + 0.004); if ((j + k) % 2) for (const v of N(c, (v) => v)) disc(f, "bottle", s + (v + 0.5) * i / c, w + 0.05, d - 0.08, y + 0.004 + min(0.037, z * 0.36), min(0.037, z * 0.36), h > 1.2 ? 6 : 8); } }
    f.part("left", () => { const v = w - t, k = 0.045; f.box("a", 0, b, v, w - 0.002, y0 - 0.02, y0 - 0.02 + k); f.box("a", 0, b, v, w - 0.002, h - k, h); for (const u of [0, b - k]) f.box("a", u, u + k, v, w - 0.002, y0 - 0.02 + k, h - k); f.box("glass", k, b - k, v + 0.008, v + 0.014, y0 - 0.02 + k, h - k); bar(f, "metal", b - k / 2, (y0 + h) / 2, (h - y0) * 0.62, v, true); });
  }),
  /* Filter coffee maker: a tall column with the water tank on top, an arm out over the filter, and a glass jug on a hot plate. */
  coffeeMaker: model((f, b, d, h) => {
    const w = d / 2, t = min(0.035, h * 0.1), u1 = b * 0.36, j = b * 0.7, r = min(b * 0.2, d * 0.44), y = h * 0.49, g = h * 0.86, R = (c, l, n = 20) => f.rings(c, l.map(([k, v]) => [j, w, r * k, r * k, v]), n);
    f.soft("a", 0, b, d * 0.03, d * 0.97, 0, t, 0.008); f.box("a", b * 0.03, u1, d * 0.12, d * 0.88, t, h * 0.6); f.box("water", b * 0.04, u1 - 0.004, d * 0.13, d * 0.87, h * 0.6, h * 0.95); f.soft("b", b * 0.02, u1 + 0.004, d * 0.1, d * 0.9, h * 0.94, h, 0.006);
    f.pipe("metal", [[b * 0.2, w, h * 0.93], [b * 0.24, w, h * 0.985], [j - 0.02, w, h * 0.985], [j, w, h * 0.93], [j, w, g]], 0.007, 8); R("b", [[0.55, y + 0.006], [0.66, y + 0.03], [0.98, g - 0.012], [0.98, g]]); R("b", [[0.5, g - 0.002], [0.5, g + 0.008]], 16); f.box("b", u1 - 0.004, j - r * 0.6, w - 0.02, w + 0.02, h * 0.74, h * 0.78);
    R("b", [[0.92, t - 0.002], [0.92, t + 0.004]]); R("coffee", [[0.72, t + 0.006], [0.9, t + 0.03], [0.93, t + (y - t) * 0.5]]); R("glass", [[0.74, t + 0.004], [0.93, t + 0.03], [1, t + (y - t) * 0.6], [0.7, y - 0.02]]); R("b", [[0.72, y - 0.022], [0.72, y]]); f.pipe("b", [[j + r * 0.7, w, y - 0.012], [min(b - 0.01, j + r * 1.42), w, y - 0.02], [min(b - 0.01, j + r * 1.42), w, t + (y - t) * 0.42], [j + r * 0.94, w, t + (y - t) * 0.3]], 0.008, 6);
    f.box("b", b * 0.1, b * 0.28, d * 0.1, d * 0.125, h * 0.12, h * 0.22); f.part("led", () => f.box("led", b * 0.12, b * 0.17, d * 0.085, d * 0.11, h * 0.14, h * 0.2));
  }),
  /* Cooker that burns wood: a firebox with a window and an ash drawer on the left, an oven with a thermometer on the right, an iron top with two rings, a rail in front and a collar for the flue at the back. */
  woodCooker: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 90, 60, 87), B = R.B, dial = (c, u, w, y, r) => disc(f, c, b * u / 90, d * w / 60, d * (w + 0.5) / 60, h * y / 87, h * r / 87, 14); B("b", 3, 87, 9, 58, 0, 7); B("a", 0, 90, 6, 60, 7, 81); B("b", 0, 90, 3, 60, 81, 84.6); B("steel", 0, 90, 2.4, 3, 81.4, 84.2);
    B("b", 5, 35, 4.6, 6, 41, 76); B("fire", 8.5, 31.5, 4.2, 4.6, 46, 71); B("steel", 32, 33.4, 2.4, 4.6, 52, 65); B("b", 5, 35, 5.2, 6, 11, 37); B("a", 6.4, 33.6, 4.6, 5.2, 12.4, 35.6); B("steel", 15, 25, 2.8, 4.6, 29, 30.6);
    B("b", 40, 85, 5.2, 6, 25, 76); B("a", 41.6, 83.4, 4.4, 5.2, 26.6, 74.4); B("steel", 48, 77, 2.4, 4.4, 68, 69.6); dial("steel", 62.5, 3.9, 55, 5); dial("face", 62.5, 3.6, 55, 4); B("b", 62.2, 62.8, 3.4, 3.7, 55, 58.4); B("b", 40, 85, 5.2, 6, 11, 21.6); B("a", 41.4, 83.6, 4.6, 5.2, 12.2, 20.4); B("steel", 57, 68, 2.8, 4.6, 16.6, 18);
    for (const [u, r] of [[25, 11.5], [58, 10]]) { R.ring("ring", u, 28, [[r, 84.6], [r, 85]], 20); R.ring("b", u, 28, [[r * 0.62, 85], [r * 0.62, 85.3]], 16); R.ring("ring", u, 28, [[r * 0.25, 85.3], [r * 0.25, 85.6]], 10); } R.ring("b", 41, 50, [[7.6, 84.6], [7.6, 85.6], [6.6, 85.6], [6.6, 87]], 16);
    R.pipe("steel", [[4, 0.9, 79], [86, 0.9, 79]], 0.008, 6); for (const u of [8, 82]) B("steel", u - 0.7, u + 0.7, 0.6, 6, 78.3, 79.7);
  }),
});

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  handlelessCabinet: {"group":"Kitchen","m":[90,38,40],"f":["#8d8983","#4d4e52"],"modeKey":"floor","mount":"wall","up":150,"template":"handlelessCabinet"},
  glassOven: {"group":"Kitchen","m":[60,55,60],"f":["#50525b","#141518"],"modeKey":"floor","template":"glassOven","pal":{"metal":"#9aa0a8","screen":"#1c2d5c"},"linking":"binary_sensor"},
  builtInMicrowave: {"group":"Kitchen","m":[60,40,36],"f":["#9aa0a8","#141518"],"modeKey":"floor","template":"builtInMicrowave","pal":{"metal":"#7c8187","screen":"#1c2d5c"},"linking":"binary_sensor"},
  photoFridge: {"group":"Kitchen","m":[60,65,185],"f":["#9aa0a8","#7c8187"],"modeKey":"floor","linking":"binary_sensor","template":"photoFridge","pal":{"light":"#f2f2ed","p1":"#7481a0","p2":"#c7a97f","p3":"#cca87d","p4":"#a3a8b1"}},
  chimneyHood: {"group":"Kitchen","m":[124,51,70],"f":["#9aa0a8","#7c8187"],"modeKey":"roof","linking":["fan","switch","binary_sensor","sensor"],"upDrawn":0,"template":"chimneyHood","pal":{"light":"#fff3d6"}},
  drawerBaseRow: {"group":"Kitchen","m":[513,63,88],"f":["#fdfbf6","#4d4e52"],"modeKey":"floor","template":"drawerBaseRow","pal":{"metal":"#9aa0a8","gap":"#c9c6be"}},
  tallPantryCabinet: {"group":"Kitchen","m":[60,63,232],"f":["#fdfbf6","#e9e6df"],"modeKey":"floor","template":"tallPantryCabinet","pal":{"metal":"#9aa0a8"}},
  ovenHousing: {"group":"Kitchen","m":[60,63,232],"f":["#fdfbf6","#e9e6df"],"modeKey":"floor","template":"ovenHousing","pal":{"metal":"#9aa0a8"}},
  rollShutterCabinet: {"group":"Kitchen","m":[56,59,138],"f":["#c9ccd0","#8f959c"],"modeKey":"floor","mount":"wall","up":92,"template":"rollShutterCabinet"},
  twinDoorFridge: {"group":"Kitchen","m":[115,63.5,181],"f":["#fdfbf6","#c9ccd0"],"modeKey":"floor","linking":"binary_sensor","template":"twinDoorFridge","pal":{"gap":"#a9a69f","m1":"#c8574b","m2":"#5b83a8","m3":"#e0b64e","m4":"#6f9a62"}},
  islandHob: {"group":"Kitchen","m":[240,100,92],"f":["#fdfbf6","#4d4e52"],"modeKey":"floor","template":"islandHob","pal":{"metal":"#9aa0a8"}},
  islandHobSink: {"group":"Kitchen","m":[260,100,125],"f":["#fdfbf6","#4d4e52"],"modeKey":"floor","template":"islandHobSink","pal":{"metal":"#9aa0a8"}},
  insetSink: {"group":"Kitchen","m":[100,50,34],"f":["#5b5d62","#9aa0a8"],"modeKey":"surface","template":"insetSink","pal":{"bowl":"#1f2023"}},
  doubleInsetSink: {"group":"Kitchen","m":[79,50,34],"f":["#5b5d62","#9aa0a8"],"modeKey":"surface","template":"doubleInsetSink","pal":{"bowl":"#1f2023"}},
  doorBaseCabinet: {"group":"Kitchen","m":[80,62,90],"f":["#ece9e2","#b88c60"],"modeKey":"floor","template":"doorBaseCabinet","pal":{"metal":"#9aa0a8","plinth":"#4a4c52","gap":"#8d8a83"}},
  ovenBaseCabinet: {"group":"Kitchen","m":[60,62,90],"f":["#ece9e2","#b88c60"],"modeKey":"floor","template":"ovenBaseCabinet","pal":{"metal":"#9aa0a8","plinth":"#4a4c52","dark":"#1d1e21","pane":"#33363b"},"linking":"binary_sensor"},
  openBaseCabinet: {"group":"Kitchen","m":[30,62,90],"f":["#ece9e2","#b88c60"],"modeKey":"floor","template":"openBaseCabinet","pal":{"plinth":"#4a4c52"}},
  cornerBaseCabinet: {"group":"Kitchen","m":[87.5,89.5,88],"f":["#ece9e2","#b88c60"],"modeKey":"floor","template":"cornerBaseCabinet","pal":{"metal":"#9aa0a8","plinth":"#4a4c52"}},
  cornerWallCabinet: {"group":"Kitchen","m":[65,65,80],"f":["#ece9e2","#e2ded5"],"modeKey":"floor","mount":"wall","up":140,"template":"cornerWallCabinet","pal":{"metal":"#9aa0a8"}},
  glassWallCabinet: {"group":"Kitchen","m":[80,37,80],"f":["#ece9e2","#b88c60"],"modeKey":"floor","mount":"wall","up":140,"template":"glassWallCabinet","pal":{"metal":"#9aa0a8"}},
  wineFridge: {"group":"Kitchen","m":[59,56.3,88.5],"f":["#232427","#c39a68"],"modeKey":"floor","linking":"binary_sensor","pal":{"dark":"#2f3136","bottle":"#3f5a45","metal":"#b9bbbf","led":"#9fc4e8"},"template":"wineFridge"},
  coffeeMaker: {"group":"Kitchen","m":[32,17,36],"f":["#c9cdd0","#232427"],"modeKey":"surface","linking":["switch","binary_sensor"],"pal":{"water":"#b9ccd6","metal":"#a9aeb4","coffee":"#3a2418","led":"#e8a33d"},"template":"coffeeMaker"},
  woodCooker: {"linking":["sensor","binary_sensor","climate"],"group":"Kitchen","m":[90,60,87],"f":["#eeebe2","#2b2c2f"],"modeKey":"floor","pal":{"steel":"#b9bec3","fire":"#7a3a1c","ring":"#3b3c40","face":"#f4f2ea"},"template":"woodCooker"},
};
