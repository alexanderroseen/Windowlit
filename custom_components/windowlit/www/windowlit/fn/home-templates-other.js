/* Catalogue drawings: doors, walls, sauna and other parts of a house. */
import { N, few, curve, model, ref } from "./home-templates-base.js";

const { PI, sin, cos, min, max, round } = Math;

export const drawings = () => ({
  framedSketch: model((f, b, d, h) => {
    const m = min(b, h) * 0.05; f.box("a", 0, b, d * 0.2, d, 0, h); f.box("b", m, b - m, d * 0.1, d * 0.2, m, h - m);
    for (const [u, y, p, q, c] of [[0.5, 0.7, 0.13, 0.11, "ink"], [0.5, 0.5, 0.1, 0.1, "ink"], [0.52, 0.32, 0.16, 0.06, "wash"]]) f.sheet(c, [N(12, (i) => [u * b + p * b * cos(PI * i / 6), 0, y * h + q * h * sin(PI * i / 6)])]);
  }),
  /* Sauna benches in two tiers: slats with gaps, the upper one with a ribbed bench cloth that hangs over the edge. */
  tieredSaunaBench: model((f, b, d, h) => {
    const L = d * 0.42, y1 = h * 0.47, t = 0.028, leg = 0.045;
    const tier = (w1, w2, y) => {
      const n = max(3, round((w2 - w1) / 0.07)), s = (w2 - w1 + 0.012) / n; for (const k of N(n, (k) => k)) f.box("a", 0, b, w1 + k * s, w1 + (k + 1) * s - 0.012, y - t, y);
      f.box("a", 0.004, b - 0.004, w1 + 0.012, w1 + 0.034, y - t - 0.1, y - t);
      for (const u of [0.01, ...(b > 1.8 ? [b / 2 - leg / 2] : []), b - 0.01 - leg]) { f.box("a", u, u + leg, w1 + 0.034, w2 - 0.01, y - t - 0.07, y - t); for (const w of [w1 + 0.036, w2 - 0.012 - leg]) f.box("a", u + 0.002, u + leg - 0.002, w, w + leg, 0, y - t - 0.07); }
    };
    tier(0, L, y1); tier(L + 0.02, d, h - 0.012);
    const m = 2 * max(6, min(48, round((b - 0.06) / 0.05))), e = 0.02, q = (j, k) => { const o = j % 2 ? 0 : 0.008, u = 0.03 + (b - 0.06) * j / m; return [[u, d - 0.03, h - o], [u, L + e + 0.002, h - o], [u, L + 0.002 + o, h - e], [u, L + o - 0.004, h - 0.2 - 0.012 * sin(j * 0.9)]][k]; };
    f.sheet("b", N(3 * m, (i) => { const j = i % m, k = (i / m) | 0; return [q(j, k), q(j + 1, k), q(j + 1, k + 1), q(j, k + 1)]; }));
  }),
  /* Electric sauna heater for a wall: a tall case with a sloping guard, loose stones on top and two knobs below. */
  saunaHeater: model((f, b, d, h) => {
    const y0 = h * 0.12, ym = h * 0.7, yt = h * 0.93, wt = d * 0.34, e = 0.008, side = (u) => f.loft("a", [u, u + e].map((v) => [[v, 0.012, y0], [v, 0.012, ym], [v, wt, yt], [v, d, yt], [v, d, y0]]));
    side(0); side(b - e); f.box("a", e, b - e, d - e, d, y0, yt); f.box("a", e, b - e, 0.012, d - e, y0, ym - 0.02); f.loft("a", [[y0, 0], [ym, 0]].map(([y]) => [[0.012, 0.012, y], [b * 0.25, 0, y], [b * 0.75, 0, y], [b - 0.012, 0.012, y]]));
    f.loft("guard", [e, b - e].map((u) => [[u, 0.012, ym], [u, wt, yt], [u, wt + e, yt - e], [u, 0.03, ym - 0.012]]));
    f.box("b", 0.004, b - 0.004, 0.012, d - 0.01, 0, y0); for (const k of [0.32, 0.68]) f.pipe("knob", [[b * k, 0.012, y0 / 2], [b * k, -0.008, y0 / 2]], min(0.022, y0 * 0.36), 12);
    for (const u of [-0.002, b]) for (const k of N(4, (k) => k)) f.box("knob", u, u + 0.002, d * 0.3, d * 0.5, y0 + 0.03 + k * h * 0.1, y0 + 0.03 + k * h * 0.1 + h * 0.055);
    const [nu, nw] = few(400, max(3, round(b / 0.085)), max(3, round((d - wt) / 0.075))); for (const i of N(nu, (i) => i)) for (const k of N(nw, (k) => k)) {
      const v = (i * 5 + k * 3) % 7, ru = b / nu * (0.5 + 0.05 * (v % 3)), rw = (d - wt) / nw * 0.55, u = min(b - e - ru, max(e + ru, b * (i + 0.5) / nu)), w = min(d - e - rw, wt + (d - wt) * (k + 0.5) / nw), y = yt - 0.03 + 0.008 * (v % 4);
      f.rings(v % 3 ? "stone" : "stone2", [[u, w, ru * 0.6, rw * 0.6, y - 0.03], [u + 0.004, w, ru, rw, y], [u - 0.004, w + 0.003, ru * 0.75, rw * 0.7, min(h, y + 0.03)], [u, w, ru * 0.3, rw * 0.3, i + k === 2 ? h : min(h, y + 0.042)]], 6);
    }
  }),
  /* Small shelf on metal brackets. */
  bracketShelf: model((f, b, d, h) => {
    const t = min(0.02, h * 0.3), y = h - t; f.box("a", 0, b, 0, d, y, h);
    for (const u of b < 0.45 ? [b / 2] : [min(0.12, b * 0.15), b - min(0.12, b * 0.15)]) { f.box("b", u - 0.012, u + 0.012, d - 0.004, d, 0, y - 0.004); f.box("b", u - 0.012, u + 0.012, d * 0.2, d, y - 0.004, y); f.loft("b", [u - 0.002, u + 0.002].map((v) => [[v, d - 0.004, h * 0.25], [v, d - 0.004, y - 0.004], [v, d * 0.45, y - 0.004]])); }
  }),
  framedWhiteboard: model((f, b, d, h) => {
    const e = min(0.015, b * 0.05); f.box("b", e, b - e, d * 0.35, d, e, h - e);
    for (const u of [0, b - e]) f.box("a", u, u + e, 0, d, 0, h); for (const y of [0, h - e]) f.box("a", e, b - e, 0, d, y, y + e);
  }),
  /* Powder extinguisher: cylinder with a label, a valve with two levers and a hose down the left side. */
  fireExtinguisher: model((f, b, d, h) => {
    const R = min(b * 0.42, d / 2), u = b - R, w = d / 2, s = h * 0.74, on = (c, y1, y2, k) => { const q = (i, y) => { const a = -0.95 + 1.9 * i / 8; return [u + R * k * sin(a), w - R * k * cos(a), y]; }; f.sheet(c, N(8, (i) => [q(i, y1), q(i + 1, y1), q(i + 1, y2), q(i, y2)]), [0]); };
    f.rings("a", [[0.86, 0], [0.98, 0.025], [1, 0.05], [1, 0.9], [0.93, 0.95], [0.7, 0.99], [0.3, 1.01]].map(([k, y]) => [u, w, R * k, R * k, s * y]), 20);
    on("label", s * 0.2, s * 0.78, 1.012); on("label2", s * 0.3, s * 0.66, 1.024);
    f.rings("metal", [[u, w, R * 0.24, R * 0.24, s], [u, w, R * 0.24, R * 0.24, s + h * 0.15]], 10); f.pipe("metal", [[u, w - R * 0.2, s + h * 0.035], [u, w - R * 0.45, s + h * 0.035]], R * 0.16, 10);
    for (const [y1, y2, l] of [[0.055, 0.075, 0.85], [0.095, 0.26, 0.8]]) f.loft("b", [w - R * 0.13, w + R * 0.13].map((v) => [[u - R * 0.45, v, s + h * y1], [u + R * l, v, s + h * (y2 - 0.03)], [u + R * l, v, s + h * y2], [u - R * 0.45, v, s + h * (y1 + 0.03)]]));
    const r = min(0.011, b * 0.07); f.pipe("b", curve([[u - R * 0.2, w, s + h * 0.04], [u - R * 0.8, w, s + h * 0.03], [r + b * 0.02, w, s * 0.84], [r, w, s * 0.55], [r + b * 0.03, w, s * 0.2]], 3), r, 7);
  }),
  /* Boards round a window: two sides, a head and a sloping sill that reaches a little further. */
  windowTrim: model((f, b, d, h) => {
    const o = min(0.02, b * 0.02), t = min(0.09, b * 0.12, h * 0.12), s = min(0.03, h * 0.05), w1 = d * 0.44, w2 = d * 0.75;
    f.box("b", 0, b, 0, d, 0, s); f.box("a", o, o + t, w1, w2, s, h - t); f.box("a", b - o - t, b - o, w1, w2, s, h - t); f.box("a", o, b - o, w1, w2, h - t, h);
  }),
  /* Boards round a door, from the floor and over the head. */
  doorTrim: model((f, b, d, h) => { const t = min(0.09, b * 0.14); f.box("a", 0, t, 0, d, 0, h - t); f.box("a", b - t, b, 0, d, 0, h - t); f.box("b", 0, b, 0, d, h - t, h); }),
  /* Part of a glazed wall ("a" tints the glass): a post at each end, glass from the floor and a panel up to the ceiling. */
  glazedWallPanel: model((f, b, d, h) => {
    const t = min(0.1, b * 0.2), y = h * 205 / 240, g = min(0.02, d * 0.2); f.box("b", 0, t, d / 6, d * 5 / 6, 0, h); f.box("b", b - t, b, d / 6, d * 5 / 6, 0, h); f.box("panel", t, b - t, 0, d, y, h);
    f.box("glass", t, b - t, d / 2 - g, d / 2 + g, h * 0.02, y);
  }),
  /* Wooden trim round a three-cornered window: upright on the left, head on top, the slope down to the right. */
  triangleWindowTrim: model((f, b, d, h) => { const t = min(0.045, b * 0.1); f.box("a", 0, t, 0, d, 0, h); f.box("a", t, b, 0, d, h - t, h); f.loft("b", [0, d].map((w) => [[0, w, 0], [t * h / b, w, 0], [b, w, h - t], [b - t * b / h, w, h]])); }),
  /* Three-cornered piece of wall below a sloping window: full height on the right, down to nothing on the left. */
  triangleWallInfill: model((f, b, d, h) => { f.loft("a", [0, d].map((w) => [[0, w, 0], [b, w, 0], [b, w, h]])); f.box("b", 0.002, b, -0.001, 0.001, 0, 0.012); }),
  /* Panelled wall surface: a thin board with upright grooves. */
  groovedWallPanel: model((f, b, d, h) => { const n = max(1, round(b / 0.1)), t = min(0.002, d * 0.4); f.box("a", 0, b, t, d, 0, h); f.sheet("b", N(n, (k) => k * (b - 0.006) / n).map((u) => [[u, 0, 0], [u + 0.006, 0, 0], [u + 0.006, 0, h], [u, 0, h]]), [0]); }),
  /* Tiled floor in running bond: rows of 60 x 30 tiles, every other row moved half a tile. */
  runningBondFloor: model((f, b, d, h) => {
    const k0 = max(1, Math.sqrt(b * d / 0.18 / 300)), L = 0.6 * k0, W = 0.3 * k0, g = 0.005, t = min(0.003, h * 0.2), y = h, J = []; f.box("a", 0, b, 0, d, 0, h - t); const put = (u1, u2, w1, w2) => J.push([[max(0, u1), w1, y], [min(b, u2), w1, y], [min(b, u2), w2, y], [max(0, u1), w2, y]]);
    for (let r = 0; r * W < d - 0.01; r++) { const w = r * W, e = min(d, w + W); if (r) put(0, b, w - g, w + g); for (let u = r % 2 ? L / 2 : L; u < b - 0.01; u += L) put(u - g, u + g, w, e); } if (J.length) f.sheet("b", J, [0]);
  }),
  /* Chest freezer: a box with a lid. */
  freezerchest: model((f, b, d, h) => { const y = h - min(0.08, h * 0.2); f.box("a", 0, b, 0, d, 0, y); f.part("back", () => f.box("a", 0, b, 0, d, y, h)); }),
  /* Frame round a loft hatch in the ceiling. */
  loftHatchFrame: model((f, b, d, h, roof) => { const t = min(0.06, b * 0.12, d * 0.12), y = roof - h; f.box("a", 0, b, 0, t, y, roof); f.box("a", 0, b, d - t, d, y, roof); f.box("a", 0, t, t, d - t, y, roof); f.box("a", b - t, b, t, d - t, y, roof); for (const [p, q, v, w] of [[t, b - t, t, t + 0.006], [t, b - t, d - t - 0.006, d - t], [t, t + 0.006, t, d - t], [b - t - 0.006, b - t, t, d - t]]) f.box("b", p, q, v, w, y + h * 0.3, roof); }),
  /* Sloped ceiling clad with boards: it falls towards the front and the back wall and has a trim along the walls. It is put away with the roof. */
  boardedSlopedCeiling: model((f, b, d, h) => {
    const y0 = h * 0.15, y1 = h * 0.94, t = h * 0.06, m = d / 2, Y = (w) => y0 + (y1 - y0) * (1 - Math.abs(w - m) / m), n = max(4, round(d / 0.13)), slab = (w1, w2) => f.loft("a", [0, b].map((u) => [[u, w1, Y(w1)], [u, w2, Y(w2)], [u, w2, Y(w2) + t], [u, w1, Y(w1) + t]]));
    f.part("roof", () => { slab(min(0.003, d / 9), m); slab(m, d - min(0.003, d / 9)); f.sheet("groove", N(n - 1, (k) => (k + 1) * d / n).map((w) => [[0, w - 0.003, Y(w) - 0.001], [b, w - 0.003, Y(w) - 0.001], [b, w + 0.003, Y(w) - 0.001], [0, w + 0.003, Y(w) - 0.001]]), [0]);
    f.box("b", 0, b, 0, 0.012, 0, y0 + 0.02); f.box("b", 0, b, d - 0.012, d, 0, y0 + 0.02); for (const u of [0, b - 0.012]) for (const [p, q] of [[0, m], [m, d]]) f.loft("b", [u, u + 0.012].map((v) => [[v, p, Y(p) - y0], [v, q, Y(q) - y0], [v, q, Y(q)], [v, p, Y(p)]])); });
  }),
  /* Large picture that stands on the floor and leans against the wall: soft colour fields and three round shapes. */
  leaningArt: model((f, b, d, h) => {
    const t = min(0.02, d * 0.2), Q = (u, y, o = 0) => [u * b, (d - t) * y + o, y * h], q = (c, u1, u2, y1, y2, o = -0.0015) => f.sheet(c, [[Q(u1, y1, o), Q(u2, y1, o), Q(u2, y2, o), Q(u1, y2, o)]], [0]); f.loft("a", [0, t].map((o) => [Q(0, 0, o), Q(1, 0, o), Q(1, 1, o), Q(0, 1, o)]));
    q("c1", 0.035, 0.6, 0.03, 0.15); q("c2", 0.6, 0.965, 0.03, 0.15); q("c3", 0.035, 0.965, 0.15, 0.41); q("c1", 0.035, 0.47, 0.28, 0.41, -0.002); q("c2", 0.47, 0.965, 0.41, 0.55); q("c3", 0.035, 0.965, 0.55, 0.71); q("c4", 0.035, 0.965, 0.71, 0.97); for (const [u, y] of [[0.24, 0.744], [0.52, 0.768], [0.78, 0.816]]) f.sheet("b", [N(18, (k) => Q(u + 0.11 * cos(2 * PI * k / 18), y + 0.095 * sin(2 * PI * k / 18), -0.003))], [0]);
  }),
  /* Basket with split logs. */
  logBasket: model((f, b, d, h) => { const { B } = ref(f, b, d, h, 45, 40, 41); B("a", 0, 45, 0, 40, 0, 27); for (const [w, y] of [[3, 36], [15, 41], [27, 36]]) B("b", 2, 43, w, w + 10, 27, y); }),
  /* Front door with three small windows in a row, a lever and a lock on both sides. */
  threePaneDoor: model((f, b, d, h) => {
    const e = min(0.045, d * 0.3), W = min(0.36, b * 0.5), H = min(0.17, h * 0.1), u1 = (b - W) / 2, u2 = u1 + W, y1 = h * 0.735, y2 = y1 + H, r = 0.028, m = 0.02, s = (W - 2 * r - 2 * m) / 3;
    for (const [p, q, y, z] of [[0, b, 0, y1], [0, b, y2, h], [0, u1, y1, y2], [u2, b, y1, y2]]) f.box("a", p, q, e, d - e, y, z);
    for (const [y, z] of [[y1, y1 + r], [y2 - r, y2]]) f.box("frame", u1, u2, e - 0.008, d - e + 0.008, y, z); for (const [u, w] of [[u1, r], [u1 + r + s, m], [u1 + r + 2 * s + m, m], [u2 - r, r]]) f.box("frame", u, u + w, e - 0.008, d - e + 0.008, y1 + r, y2 - r);
    f.box("b", u1 + r, u2 - r, d / 2 - 0.006, d / 2 + 0.006, y1 + r, y2 - r); const u = 0.06, y = h * 0.48, k = min(0.13, b * 0.2);
    for (const [w0, g] of [[e, -1], [d - e, 1]]) { const w = (q) => w0 + g * q; f.pipe("metal", [[u, w0, y], [u, w(0.008), y]], 0.024, 12); f.pipe("metal", [[u, w0, y], [u, w(e - 0.009), y]], 0.009, 8); f.pipe("metal", [[u - 0.008, w(e - 0.009), y], [u + k, w(e - 0.009), y]], 0.009, 8); f.pipe("metal", [[u, w0, y + 0.11], [u, w(0.014), y + 0.11]], 0.024, 12); }
  }),
  /* Narrow window beside a front door: a panel at the bottom and glass above it. */
  doorSidelight: model((f, b, d, h) => {
    const s = min(0.03, b * 0.15), y1 = h * 0.11, y2 = h * 0.94; f.box("a", 0, b, 0, d, 0, y1); f.box("a", 0, b, 0, d, y2, h); for (const u of [0, b - s]) f.box("a", u, u + s, 0, d, y1, y2); f.box("b", s, b - s, d / 2 - 0.008, d / 2 + 0.008, y1, y2);
  }),
  /* Fire blanket in a flat red case, with two straps to pull it out by. */
  fireBlanket: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 17.7, 4.3, 20.3), S = (l) => R.sheet("b", l.map((q) => q.map(([u, y]) => [u, 0.1, y]))); f.plump("a", 0, b, d * 0.06, d, h * 0.17, h, 0.008); for (const u of [3.4, 12]) { R.B("b", u, u + 2.3, 1.7, 2.3, 0, 3.8); R.B("tip", u - 0.12, u + 2.42, 1.5, 2.5, -0.05, 1); } S([[[2, 15.6], [15.7, 15.6], [15.7, 17.8], [2, 17.8]], [[3, 6], [8, 6], [8, 13.6], [3, 13.6]], [[9.8, 12.4], [15, 12.4], [15, 13.4], [9.8, 13.4]], [[9.8, 10.2], [15, 10.2], [15, 11.2], [9.8, 11.2]], [[9.8, 8], [13.6, 8], [13.6, 9], [9.8, 9]]]);
    R.sheet("tip", [[[4, 7], [7, 7], [7.2, 9.4], [5.6, 12.8], [3.9, 9.6]].map(([u, y]) => [u, 0, y])]);
  }),
  /* First-aid cabinet for a wall: a flat door with a cross, a lock and two hinges. */
  firstAidCabinet: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 30, 14, 46), B = R.B; B("a", 0, 30, 1.4, 14, 0, 46); R.soft("a", 0.2, 29.8, 0.3, 1.5, 0.3, 45.7, 0.006); B("dark", 0.1, 29.9, 1.3, 1.6, 0.1, 45.9); B("b", 11.6, 18.4, 0.1, 0.5, 14, 34); B("b", 5, 11.6, 0.1, 0.5, 20.6, 27.4); B("b", 18.4, 25, 0.1, 0.5, 20.6, 27.4); R.drum("metal", 26.6, 0, 0.4, 23, 1.1, 12); B("dark", 26.4, 26.8, -0.02, 0.1, 22.4, 23.6); for (const y of [6, 36]) B("metal", -0.2, 0.8, 0.1, 2, y, y + 4);
  }),
});

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  framedSketch: {"group":"Other","m":[35,3,50],"f":["#2f3033","#f2f2ed"],"modeKey":"floor","mount":"wall","up":130,"template":"framedSketch","pal":{"ink":"#50525b","wash":"#a3a8b1"}},
  tieredSaunaBench: {"group":"Other","m":[160,80,80],"f":["#5f3b26","#d2ccc0"],"modeKey":"floor","template":"tieredSaunaBench"},
  saunaHeater: {"group":"Other","m":[41,30,58],"f":["#2f3033","#b9bbbf"],"modeKey":"floor","linking":["climate","sensor"],"template":"saunaHeater","pal":{"guard":"#7c8187","stone":"#a3a8b1","stone2":"#7c8187","knob":"#151517"}},
  bracketShelf: {"group":"Other","m":[60,22,14],"f":["#fdfbf6","#9aa0a8"],"modeKey":"floor","mount":"wall","up":150,"template":"bracketShelf"},
  framedWhiteboard: {"group":"Other","m":[90,2,60],"f":["#b9bbbf","#f8f7f3"],"modeKey":"floor","mount":"wall","up":110,"template":"framedWhiteboard"},
  fireExtinguisher: {"group":"Other","m":[20,17,56],"f":["#a8242b","#2f3033"],"modeKey":"floor","mount":"wall","up":60,"template":"fireExtinguisher","pal":{"metal":"#b9bbbf","label":"#f2f2ed","label2":"#2f5d73"}},
  windowTrim: {"group":"Other","m":[120,10,120],"f":["#fdfbf6","#e6e4de"],"modeKey":"floor","mount":"wall","up":90,"template":"windowTrim"},
  doorTrim: {"group":"Other","m":[100,2.5,215],"f":["#fdfbf6","#e6e4de"],"modeKey":"floor","template":"doorTrim"},
  glazedWallPanel: {"group":"Other","m":[90,15,240],"f":["#9ccbea","#fdfbf6"],"modeKey":"floor","template":"glazedWallPanel","pal":{"panel":"#f6f1e8"}},
  triangleWindowTrim: {"group":"Other","m":[120,3,60],"f":["#fdfbf6","#e6e4de"],"modeKey":"floor","mount":"wall","up":150,"template":"triangleWindowTrim"},
  triangleWallInfill: {"group":"Other","m":[67,15,100],"f":["#f6f1e8","#e6e4de"],"modeKey":"floor","template":"triangleWallInfill"},
  groovedWallPanel: {"group":"Other","m":[121,1,230],"f":["#f1efe9","#a9a69f"],"modeKey":"floor","template":"groovedWallPanel"},
  runningBondFloor: {"group":"Other","m":[300,180,4],"f":["#b9b3a8","#8a857d"],"modeKey":"floor","template":"runningBondFloor"},
  loftHatchFrame: {"group":"Other","m":[120,79,4],"f":["#fdfbf6","#e9e6df"],"modeKey":"roof","template":"loftHatchFrame"},
  boardedSlopedCeiling: {"group":"Other","m":[530,337,47],"f":["#f0ebe0","#dcd6c8"],"modeKey":"roof","upDrawn":0,"template":"boardedSlopedCeiling","pal":{"groove":"#c9c3b5"}},
  leaningArt: {"group":"Other","m":[100,15,125],"f":["#d9c7a8","#a8553f"],"modeKey":"floor","template":"leaningArt","pal":{"c1":"#5c667c","c2":"#a3a8b1","c3":"#bdbab5","c4":"#7481a0"}},
  logBasket: {"group":"Other","m":[44.5,37,50],"f":["#8a6a48","#c9a46a"],"modeKey":"floor","template":"logBasket"},
  threePaneDoor: {"group":"Other","m":[90,12,205],"f":["#f7f7f5","#8cbfe6"],"modeKey":"floor","template":"threePaneDoor","pal":{"frame":"#fdfbf6","metal":"#9aa0a8"}},
  doorSidelight: {"group":"Other","m":[30,8,205],"f":["#f7f7f5","#8cbfe6"],"modeKey":"floor","template":"doorSidelight"},
  freezerchest: {"group":"Other","m":[112,70,84.5],"f":["#e9ecef","#9aa0a6"],"modeKey":"floor","linking":"binary_sensor","template":"freezerchest"},
  fireBlanket: {"group":"Other","m":[17.7,4.3,20.3],"f":["#b3282c","#f4f4f0"],"modeKey":"floor","mount":"wall","up":130,"pal":{"tip":"#26282b"},"template":"fireBlanket"},
  firstAidCabinet: {"group":"Other","m":[30,14,46],"f":["#f4f5f3","#1f8a55"],"modeKey":"floor","mount":"wall","up":130,"pal":{"metal":"#b9bec3","dark":"#6d7278"},"template":"firstAidCabinet"},
};
