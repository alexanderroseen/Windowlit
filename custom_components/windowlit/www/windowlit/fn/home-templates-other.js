/* Catalogue drawings: doors, walls, power and small things. */
import { N, curve, model, ref, disc, wheel } from "./home-templates-base.js";

const { PI, sin, cos, min, max, round, sqrt } = Math;

export const drawings = () => ({
  framedSketch: model((f, b, d, h) => {
    const m = min(b, h) * 0.05; f.box("a", 0, b, d * 0.2, d, 0, h); f.box("b", m, b - m, d * 0.1, d * 0.2, m, h - m);
    for (const [u, y, p, q, c] of [[0.5, 0.7, 0.13, 0.11, "ink"], [0.5, 0.5, 0.1, 0.1, "ink"], [0.52, 0.32, 0.16, 0.06, "wash"]]) f.sheet(c, [N(12, (i) => [u * b + p * b * cos(PI * i / 6), 0, y * h + q * h * sin(PI * i / 6)])]);
  }),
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
    const m = b / 2, c = d / 2, top = h - 0.032, ring = (k, l) => f.sheet(k, l.slice(1).flatMap((q, j) => N(24, (i) => [[l[j], i], [l[j], i + 1], [q, i + 1], [q, i]].map(([[e, y], v]) => [m + (m - e) * cos(PI * v / 12), c - (c - e) * sin(PI * v / 12), y]))), [0]), plate = (k, u, y1, y2, e) => f.box(k, m - u, m + u, e, 0.03, y1, y2);
    ring("b", [[0.015, 0], [0.005, 0], [0.005, 0.035]]); ring("a", [[0.012, 0.03], [0.012, top - 0.07]]); ring("b", [[0.012, top - 0.075], [0, top - 0.07], [0, top - 0.005], [0.006, top], [0.03, top], [0.03, top - 0.012]]); f.sheet("glass", [N(24, (i) => [m + (m - 0.03) * cos(PI * i / 12), c - (c - 0.03) * sin(PI * i / 12), top - 0.011])], [0]);
    f.pipe("metal", [[-0.05, top - 0.012], [-0.05, top + 0.022], [-0.044, top + 0.028], [0.044, top + 0.028], [0.05, top + 0.022], [0.05, top - 0.012]].map(([u, y]) => [m + u, c, y]), 0.004);
    plate("b", 0.024, top - 0.27, top - 0.16, 0.004); plate("glass", 0.016, top - 0.195, top - 0.172, 0.002); for (const y of [0.228, 0.258]) plate("knob", 0.004, top - y, top - y + 0.008, 0.002);
  }),
  /* Small things on a wall: a thermometer with a display, a dimmer with four keys, a rocker switch and a socket. */
  wallThermometer: model((f, b, d, h) => { f.box("a", 0, b, d * 0.25, d, 0, h); f.box("a", b * 0.04, b * 0.96, 0.002, d * 0.25, h * 0.04, h * 0.96); f.box("b", b * 0.14, b * 0.86, 0, 0.002, h * 0.24, h * 0.84); }),
  wallDimmer: model((f, b, d, h) => {
    f.box("a", 0, b, d * 0.55, d, 0, h); f.box("a", b * 0.22, b * 0.78, 0.002, d * 0.55, h * 0.11, h * 0.89);
    for (const k of [1, 2, 3]) f.box("b", b * 0.24, b * 0.76, 0, 0.002, h * (0.11 + 0.195 * k) - 0.0007, h * (0.11 + 0.195 * k) + 0.0007); for (const [k, r] of [[0, 0.07], [1, 0.045], [2, 0.06], [3, 0.03]]) f.box("b", b * (0.5 - r), b * (0.5 + r), 0, 0.002, h * (0.2075 + 0.195 * k) - b * r, h * (0.2075 + 0.195 * k) + b * r);
  }),
  rockerSwitch: model((f, b, d, h) => {
    f.box("a", 0, b, d * 0.6, d, 0, h); f.box("gap", b * 0.17, b * 0.83, d * 0.52, d * 0.6, h * 0.17, h * 0.83);
    f.loft("b", [b * 0.19, b * 0.81].map((u) => [[u, d * 0.52, h * 0.19], [u, d * 0.3, h * 0.19], [u, 0, h * 0.81], [u, d * 0.52, h * 0.81]]));
  }),
  wallSocket: model((f, b, d, h) => {
    const n = max(1, round(h / b)), H = h / n, r = min(b, H) * 0.27; f.box("a", 0, b, d * 0.35, d, 0, h);   // a tall plate holds several sockets
    for (const y of N(n, (k) => (k + 0.5) * H)) { f.box("a", b * 0.14, b * 0.86, d * 0.1, d * 0.35, y - H * 0.36, y + H * 0.36); f.pipe("b", [[b / 2, d * 0.1, y], [b / 2, 0, y]], r, 18); for (const s of [-1, 1]) f.pipe("hole", [[b / 2 + s * r * 0.42, 0.001, y], [b / 2 + s * r * 0.42, -0.001, y]], r * 0.13, 8); }
  }),
  /* A cable that hangs down a wall and ends in a plug. */
  hangingCable: model((f, b, d, h) => {
    const r = min(0.0045, b * 0.2, d * 0.4), u = (t) => b / 2 + (b / 2 - r) * sin(t * 7.3) * (0.35 + 0.65 * t), w = d - r;
    f.pipe("a", N(13, (k) => [u(1 - k / 12), w, 0.04 + (h - 0.04) * k / 12]), r, 5); f.box("b", max(0, u(1) - 0.01), min(b, u(1) + 0.01), 0, d, 0, 0.045);
  }),
  /* Round camera on a flared foot, looking forward. */
  babyCamera: model((f, b, d, h) => {
    const m = b / 2, c = d / 2, R = min(b, d) / 2, r = min(R * 0.92, h * 0.36), y = h - r, S = (a, v, k = 1) => [m + k * r * cos(v) * sin(a), c - k * r * cos(v) * cos(a), y + k * r * sin(v)];
    f.rings("a", [[m, c, R, R, 0], [m, c, R, R, h * 0.05], [m, c, r * 0.8, r * 0.8, h * 0.2], [m, c, r * 0.62, r * 0.62, y - r * 0.7]], 18);
    f.rings("a", N(9, (k) => { const v = -1.2 + 2.75 * k / 8; return [m, c, r * cos(v), r * cos(v), y + r * sin(v)]; }), 18);
    const e = (i, k) => { const v = -0.35 + 1.35 * k / 6; return S((-0.42 + 0.84 * i / 4) * sqrt(max(0.12, 1 - ((v - 0.325) / 0.72) ** 2)), v, 1.02); }; f.sheet("b", N(24, (q) => { const i = q % 4, k = (q / 4) | 0; return [e(i, k), e(i + 1, k), e(i + 1, k + 1), e(i, k + 1)]; }), [0]);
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
    const nu = max(3, round(b / 0.085)), nw = max(3, round((d - wt) / 0.075)); for (const i of N(nu, (i) => i)) for (const k of N(nw, (k) => k)) {
      const v = (i * 5 + k * 3) % 7, ru = b / nu * (0.5 + 0.05 * (v % 3)), rw = (d - wt) / nw * 0.55, u = min(b - e - ru, max(e + ru, b * (i + 0.5) / nu)), w = min(d - e - rw, wt + (d - wt) * (k + 0.5) / nw), y = yt - 0.03 + 0.008 * (v % 4);
      f.rings(v % 3 ? "stone" : "stone2", [[u, w, ru * 0.6, rw * 0.6, y - 0.03], [u + 0.004, w, ru, rw, y], [u - 0.004, w + 0.003, ru * 0.75, rw * 0.7, min(h, y + 0.03)], [u, w, ru * 0.3, rw * 0.3, i + k === 2 ? h : min(h, y + 0.042)]], 6);
    }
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
  /* Frame round a loft hatch in the ceiling. */
  loftHatchFrame: model((f, b, d, h, roof) => { const t = min(0.06, b * 0.12, d * 0.12), y = roof - h; f.box("a", 0, b, 0, t, y, roof); f.box("a", 0, b, d - t, d, y, roof); f.box("a", 0, t, t, d - t, y, roof); f.box("a", b - t, b, t, d - t, y, roof); for (const [p, q, v, w] of [[t, b - t, t, t + 0.006], [t, b - t, d - t - 0.006, d - t], [t, t + 0.006, t, d - t], [b - t - 0.006, b - t, t, d - t]]) f.box("b", p, q, v, w, y + h * 0.3, roof); }),
  /* Sloped ceiling clad with boards: it falls towards the front and the back wall and has a trim along the walls. */
  boardedSlopedCeiling: model((f, b, d, h) => {
    const y0 = h * 0.15, y1 = h * 0.94, t = h * 0.06, m = d / 2, Y = (w) => y0 + (y1 - y0) * (1 - Math.abs(w - m) / m), n = max(4, round(d / 0.13)), slab = (w1, w2) => f.loft("a", [0, b].map((u) => [[u, w1, Y(w1)], [u, w2, Y(w2)], [u, w2, Y(w2) + t], [u, w1, Y(w1) + t]]));
    slab(0, m); slab(m, d); f.sheet("groove", N(n - 1, (k) => (k + 1) * d / n).map((w) => [[0, w - 0.003, Y(w) - 0.001], [b, w - 0.003, Y(w) - 0.001], [b, w + 0.003, Y(w) - 0.001], [0, w + 0.003, Y(w) - 0.001]]), [0]);
    f.box("b", 0, b, 0, 0.012, 0, y0 + 0.02); f.box("b", 0, b, d - 0.012, d, 0, y0 + 0.02); for (const u of [0, b - 0.012]) for (const [p, q] of [[0, m], [m, d]]) f.loft("b", [u, u + 0.012].map((v) => [[v, p, Y(p) - y0], [v, q, Y(q) - y0], [v, q, Y(q)], [v, p, Y(p)]]));
  }),
  /* Tablet in a frame on the wall. */
  wallTablet: model((f, b, d, h) => { const e = min(0.012, b * 0.08); f.box("a", 0, b, d * 0.55, d, 0, h); f.box("a", 0.005, b - 0.005, d * 0.05, d * 0.55, 0.005, h - 0.005); f.box("b", e + 0.005, b - e - 0.005, 0, d * 0.05, e + 0.004, h - e - 0.004); }),
  /* Digital clock for the wall with glowing figures. */
  digitalWallClock: model((f, b, d, h) => {
    const g = min(0.003, d * 0.1), lit = { 1: "cf", 2: "abged", 5: "afgcd", 8: "abcdefg" }; f.box("a", 0, b, g, d, 0, h);
    [1, 2, 1, 5].forEach((v, k) => { const u = b * (0.1 + 0.19 * k + (k > 1 ? 0.07 : 0)), W = b * 0.12, y = h * 0.22, H = h * 0.56, t = b * 0.018; const seg = { a: [0, W, H - t, H], d: [0, W, 0, t], g: [0, W, H / 2 - t / 2, H / 2 + t / 2], b: [W - t, W, H / 2, H], c: [W - t, W, 0, H / 2], f: [v === 1 ? W - t : 0, v === 1 ? W : t, H / 2, H], e: [0, t, 0, H / 2] }; for (const s of lit[v]) { const [p, q, r, z] = seg[s]; f.box("b", u + p, u + q, 0, g, y + r, y + z); } });
    for (const q of [0.38, 0.58]) f.box("b", b * 0.485, b * 0.505, 0, g, h * q, h * q + b * 0.02);
  }),
  /* Station for a robot vacuum: water tanks under two lids and a flat plate in front. */
  vacuumDock: model((f, b, d, h) => { const w = d * 0.375, i = b * 0.026; f.box("a", 0, b, w, d, 0, h - 0.01); f.box("b", i, b - i, w - 0.005, w, h * 0.1, h * 0.96); f.box("line", i, b - i, w - 0.01, w - 0.005, h * 0.62, h * 0.64); f.box("b", i, b - i, 0, w, 0, 0.02); for (const u of [b * 0.053, b * 0.526]) f.box("b", u, u + b * 0.42, w + 0.03, d - 0.03, h - 0.01, h); }),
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
  /* Small round sensor on a wall with a slot in the lid. */
  roundWallSensor: model((f, b, d, h) => { disc(f, "a", b / 2, d * 0.3, d, h / 2, min(b, h) / 2, 20); disc(f, "a", b / 2, 0, d * 0.3, h / 2, min(b, h) * 0.44, 20); f.box("b", b * 0.47, b * 0.53, -0.0008, 0.001, h * 0.36, h * 0.64); }),
  /* Inverter on the wall: a rounded metal case with a groove, two small lamps and a dark cover over the cable glands. */
  solarInverter: model((f, b, d, h) => {
    const y = min(0.04, h * 0.09), u = b * 0.69, c = b * 0.07, g = (h - y) * 0.17, r = min(b, h) * 0.06, body = (w, i) => N(4, (k) => { const [cu, cy, a0] = [[b - r, h - r, 0], [r, h - r, 1], [r, y + r, 2], [b - r, y + r, 3]][k]; return N(4, (j) => { const a = (a0 + j / 3) * PI / 2; return [cu + (r - i) * cos(a), w, cy + (r - i) * sin(a)]; }); }).flat();
    f.loft("a", [body(d, 0), body(d * 0.18, 0), body(0.006, min(0.012, r * 0.5))]); f.box("b", u - 0.003, u + 0.003, 0.004, 0.01, y + g, h - 0.004); f.loft("b", [[0, 0.8], [0.02, 1]].map(([w, k]) => [[u - c * 1.05 * k, w, y - 0.002], [u + c * 1.05 * k, w, y - 0.002], [u + c * 0.6 * k, w, y + g], [u - c * 0.6 * k, w, y + g]]));
    f.box("b", u - c * 1.1, u + c * 1.1, d * 0.2, d * 0.7, y - 0.008, y + 0.002); for (const s of [-0.6, 0.6]) f.rings("b", [[u + s * c, d * 0.45, 0.02, 0.02, 0], [u + s * c, d * 0.45, 0.02, 0.02, y]], 10); for (const k of [0.23, 0.32]) f.box("led", u - 0.003, u + 0.003, 0.002, 0.005, y + (h - y) * k, y + (h - y) * k + 0.012);
  }),
  /* Home battery on the floor: a power unit on top of battery modules of 36 cm each. The height decides how many modules. */
  homeBattery: model((f, b, d, h) => {
    const n = max(1, round((h - 0.24) / 0.36)), s = h / (n + 2 / 3), y = min(0.03, h * 0.04), g = 0.003, r = min(0.02, d * 0.15), block = (y1, y2) => f.soft("a", 0, b, 0.004, d, y1 + g, y2 - g, r);
    f.box("b", 0.03, b - 0.03, d * 0.1, d * 0.95, 0, y + 0.01); f.box("b", 0.012, b - 0.012, 0.02, d - 0.01, y, h - 0.02); N(n, (k) => block(k ? k * s : y, (k + 1) * s)); block(n * s, h); f.box("led", b / 2 - 0.004, b / 2 + 0.004, 0, 0.008, n * s + (h - n * s) * 0.3, n * s + (h - n * s) * 0.7);
  }),
  /* Gas meter: two pressed halves with a seam, a counter on the front and two pipe connections on top. */
  gasMeter: model((f, b, d, h) => {
    const p = min(0.02, h * 0.08), t = h - p, m = t * 0.43, w = d * 0.13, i = b * 0.03, r = min(0.035, d * 0.2), half = (y1, y2, up) => { const o = (k, y) => [[i + k + r, w + k], [b - i - k - r, w + k], [b - i - k, w + k + r], [b - i - k, d - k - r], [b - i - k - r, d - k], [i + k + r, d - k], [i + k, d - k - r], [i + k, w + k + r]].map(([u, z]) => [u, z, y]); f.loft("a", up ? [o(0, y1), o(0, y2 - 0.02), o(0.012, y2)] : [o(0.012, y1), o(0, y1 + 0.02), o(0, y2)]); };
    half(0, m, false); half(m, t, true); f.soft("a", 0, b, w - 0.008, d, m - 0.006, m + 0.006, 0.004); f.box("a", b * 0.36, b * 0.68, 0.004, w + 0.004, m + (t - m) * 0.3, m + (t - m) * 0.86); f.box("b", b * 0.38, b * 0.66, 0, 0.006, m + (t - m) * 0.36, m + (t - m) * 0.62); N(6, (k) => f.box(k > 4 ? "red" : "digit", b * 0.395 + k * b * 0.042, b * 0.395 + k * b * 0.042 + b * 0.032, -0.001, 0.002, m + (t - m) * 0.42, m + (t - m) * 0.56));
    for (const q of [0.12, 0.88]) f.rings("metal", [[b * q, (w + d) / 2, 0.018, 0.018, t - 0.004], [b * q, (w + d) / 2, 0.018, 0.018, t + p * 0.4], [b * q, (w + d) / 2, 0.022, 0.022, t + p * 0.4], [b * q, (w + d) / 2, 0.022, 0.022, h]], 12);
  }),
  /* Water meter on its pipe, with a motor valve before it that can shut off the water. */
  waterMeterShutoff: model((f, b, d, h) => {
    const w = d / 2, y = min(0.035, h * 0.24), r = min(0.013, y * 0.5), v = b * 0.25, m = b * 0.7, R = min(d * 0.48, b * 0.12), lie = (c, u1, u2, q, n = 12) => wheel(f, c, u1, u2, w, y, q, q, n), up = (c, u, q, y1, y2, n = 18) => f.rings(c, [[u, w, q, q, y1], [u, w, q, q, y2]], n), top = min(h, y + 0.085);
    lie("metal", 0, b, r); for (const u of [b * 0.09, b * 0.42, b * 0.5, b * 0.88]) lie("metal", u, u + b * 0.045, r * 1.7, 6); lie("metal", v - b * 0.07, v + b * 0.07, r * 1.5); up("metal", v, r * 0.9, y, y + 0.045, 10); f.soft("b", v - min(0.052, b * 0.125), v + min(0.052, b * 0.125), 0, d, y + 0.035, h, 0.012); f.box("led", v - 0.006, v + 0.006, -0.001, 0.002, y + (h - y) * 0.72, y + (h - y) * 0.76);
    f.rings("metal", [[m, w, R * 0.6, R * 0.6, 0], [m, w, R * 0.92, R * 0.92, y * 0.5], [m, w, R * 0.92, R * 0.92, y + 0.02], [m, w, R, R, y + 0.022], [m, w, R, R, y + 0.04]], 18); f.rings("a", [[m, w, R * 0.94, R * 0.94, y + 0.04], [m, w, R * 0.94, R * 0.94, top - 0.006], [m, w, R * 0.86, R * 0.86, top]], 18); up("face", m, R * 0.76, top, top + 0.001); f.box("dark", m - R * 0.5, m + R * 0.5, w - R * 0.1, w + R * 0.22, top + 0.001, top + 0.002);
  }),
});

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  framedSketch: {"group":"Other","m":[35,3,50],"f":["#2f3033","#f2f2ed"],"modeKey":"floor","template":"framedSketch","pal":{"ink":"#50525b","wash":"#a3a8b1"}},
  toolBoard: {"group":"Other","m":[124,7,80],"f":["#2f3033","#b88c60"],"modeKey":"floor","template":"toolBoard","pal":{"metal":"#9aa0a8","red":"#8a2a30","blue":"#6393d4"}},
  partyCooler: {"group":"Other","m":[45,45,93],"f":["#2f3033","#141518"],"modeKey":"floor","template":"partyCooler","pal":{"metal":"#b9bbbf","knob":"#f8f7f3"}},
  wallThermometer: {"group":"Other","m":[6,2,6],"f":["#f6f6f2","#5f6b66"],"modeKey":"floor","template":"wallThermometer"},
  wallDimmer: {"group":"Other","m":[7,2,12],"f":["#f6f6f2","#a3aab3"],"modeKey":"floor","template":"wallDimmer"},
  rockerSwitch: {"group":"Other","m":[8.5,2,8.5],"f":["#f6f6f2","#fdfbf6"],"modeKey":"floor","template":"rockerSwitch","pal":{"gap":"#c4c1b9"}},
  wallSocket: {"group":"Other","m":[8.5,2,8.5],"f":["#f6f6f2","#dfe1da"],"modeKey":"floor","template":"wallSocket","pal":{"hole":"#50525b"}},
  hangingCable: {"group":"Other","m":[4,2,120],"f":["#2f3033","#151517"],"modeKey":"floor","template":"hangingCable"},
  babyCamera: {"group":"Other","m":[9,9,12],"f":["#f6f6f2","#151517"],"modeKey":"floor","template":"babyCamera"},
  tieredSaunaBench: {"group":"Other","m":[160,80,80],"f":["#5f3b26","#d2ccc0"],"modeKey":"floor","template":"tieredSaunaBench"},
  saunaHeater: {"group":"Other","m":[41,30,58],"f":["#2f3033","#b9bbbf"],"modeKey":"floor","template":"saunaHeater","pal":{"guard":"#7c8187","stone":"#a3a8b1","stone2":"#7c8187","knob":"#151517"}},
  chipboardWorkbench: {"group":"Other","m":[150,60,90],"f":["#4d4e52","#d2a871"],"modeKey":"floor","template":"chipboardWorkbench","pal":{"board":"#b88c60"}},
  slottedSteelShelving: {"group":"Other","m":[100,40,200],"f":["#b9bbbf","#9aa0a8"],"modeKey":"floor","template":"slottedSteelShelving","pal":{"hole":"#50525b"}},
  bracketShelf: {"group":"Other","m":[60,22,14],"f":["#fdfbf6","#9aa0a8"],"modeKey":"floor","template":"bracketShelf"},
  framedWhiteboard: {"group":"Other","m":[90,2,60],"f":["#b9bbbf","#f8f7f3"],"modeKey":"floor","template":"framedWhiteboard"},
  fireExtinguisher: {"group":"Other","m":[20,17,56],"f":["#a8242b","#2f3033"],"modeKey":"floor","template":"fireExtinguisher","pal":{"metal":"#b9bbbf","label":"#f2f2ed","label2":"#2f5d73"}},
  windowTrim: {"group":"Other","m":[120,10,120],"f":["#fdfbf6","#e6e4de"],"modeKey":"floor","template":"windowTrim"},
  doorTrim: {"group":"Other","m":[100,2.5,215],"f":["#fdfbf6","#e6e4de"],"modeKey":"floor","template":"doorTrim"},
  glazedWallPanel: {"group":"Other","m":[90,15,240],"f":["#9ccbea","#fdfbf6"],"modeKey":"floor","template":"glazedWallPanel","pal":{"panel":"#f6f1e8"}},
  triangleWindowTrim: {"group":"Other","m":[120,3,60],"f":["#fdfbf6","#e6e4de"],"modeKey":"floor","template":"triangleWindowTrim"},
  triangleWallInfill: {"group":"Other","m":[67,15,100],"f":["#f6f1e8","#e6e4de"],"modeKey":"floor","template":"triangleWallInfill"},
  groovedWallPanel: {"group":"Other","m":[121,1,230],"f":["#f1efe9","#a9a69f"],"modeKey":"floor","template":"groovedWallPanel"},
  runningBondFloor: {"group":"Other","m":[300,180,4],"f":["#b9b3a8","#8a857d"],"modeKey":"floor","template":"runningBondFloor"},
  loftHatchFrame: {"group":"Other","m":[120,79,4],"f":["#fdfbf6","#e9e6df"],"modeKey":"roof","template":"loftHatchFrame"},
  boardedSlopedCeiling: {"group":"Other","m":[530,337,47],"f":["#f0ebe0","#dcd6c8"],"modeKey":"floor","template":"boardedSlopedCeiling","pal":{"groove":"#c9c3b5"}},
  wallTablet: {"group":"Other","m":[25,2,17],"f":["#2f3033","#4a5a6c"],"modeKey":"floor","template":"wallTablet"},
  digitalWallClock: {"group":"Other","m":[30,3,8],"f":["#1b1c1e","#e8e6df"],"modeKey":"floor","template":"digitalWallClock"},
  vacuumDock: {"group":"Other","m":[38,48,47],"f":["#f4f3ef","#dedbd3"],"modeKey":"floor","template":"vacuumDock","pal":{"line":"#a3a39d"}},
  leaningArt: {"group":"Other","m":[100,15,125],"f":["#d9c7a8","#a8553f"],"modeKey":"floor","template":"leaningArt","pal":{"c1":"#5c667c","c2":"#a3a8b1","c3":"#bdbab5","c4":"#7481a0"}},
  logBasket: {"group":"Other","m":[45,40,41],"f":["#8a6a48","#c9a46a"],"modeKey":"floor","template":"logBasket"},
  threePaneDoor: {"group":"Other","m":[90,12,205],"f":["#f7f7f5","#8cbfe6"],"modeKey":"floor","template":"threePaneDoor","pal":{"frame":"#fdfbf6","metal":"#9aa0a8"}},
  doorSidelight: {"group":"Other","m":[30,8,205],"f":["#f7f7f5","#8cbfe6"],"modeKey":"floor","template":"doorSidelight"},
  roundWallSensor: {"group":"Other","m":[4.5,2,4.5],"f":["#f6f6f2","#9aa0a8"],"modeKey":"floor","template":"roundWallSensor"},
  solarInverter: {"group":"Other","m":[54.5,20.5,46.5],"f":["#e4e7ea","#2f3338"],"modeKey":"floor","template":"solarInverter","pal":{"led":"#7fd08a"}},
  homeBattery: {"group":"Other","m":[67,15,96],"f":["#eef0f1","#4d5359"],"modeKey":"floor","template":"homeBattery","pal":{"led":"#7fd08a"}},
  gasMeter: {"group":"Other","m":[32.7,16.3,24.1],"f":["#d3d6d3","#2f3338"],"modeKey":"floor","template":"gasMeter","pal":{"digit":"#f2f2ee","red":"#b5483f","metal":"#a9aeb4"}},
  waterMeterShutoff: {"group":"Other","m":[42,10,17],"f":["#3f6fa3","#eceeef"],"modeKey":"floor","template":"waterMeterShutoff","pal":{"metal":"#b59a62","face":"#f4f4f0","dark":"#2f3338","led":"#7fd08a"}},
};
