/* Catalogue drawings: alarms, cameras and locks, the home network, the weather station and the robot vacuum. */
import { N, model, disc, ref } from "./home-templates-base.js";

const { PI, abs, sin, cos, min, max, round } = Math;

/* A plate or a box with round corners seen from the front, from w1 (front) to w2. e = how much the front edge is bevelled. */
const plate = (f, c, u1, u2, y1, y2, w1, w2, r, e = 0) => {
  const q = min(r, (u2 - u1) / 2.01, (y2 - y1) / 2.01), at = (w, i) => N(16, (k) => { const s = [k < 4 || k > 11 ? 1 : -1, k < 8 ? 1 : -1], a = PI / 2 * ((k / 4 | 0) + (k % 4) / 3); return [(s[0] > 0 ? u2 - q : u1 + q) + (q - i) * cos(a), w, (s[1] > 0 ? y2 - q : y1 + q) + (q - i) * sin(a)]; });
  f.loft(c, e ? [at(w2, 0), at(w1 + e, 0), at(w1, e)] : [at(w2, 0), at(w1, 0)]);
};
/* Round about the middle of the thing: rows of [part of the radius, height]. */
const round2 = (f, b, d) => (c, l, n = 24) => f.rings(c, l.map(([r, y]) => [b / 2, d / 2, r * b / 2, r * d / 2, y]), n);
/* Drops from the middle of a ball out towards the front and down: the face of a camera. */
const eye = (f, u, w, y, r, down) => (c, from, to, size, n = 16) => f.pipe(c, [from, to].map((k) => [u, w - k * r * cos(down), y - k * r * sin(down)]), size, n);

export const drawings = () => ({
  /* Smoke alarm under the ceiling: a round base, a dark slot all the way round for the smoke, a button and a lamp. */
  smokeAlarm: model((f, b, d, h) => {
    const R = round2(f, b, d); R("a", [[1, h * 0.72], [1, h]], 28); R("b", [[0.86, h * 0.5], [0.86, h * 0.73]], 28); R("a", [[0.4, h * 0.04], [0.74, h * 0.1], [0.93, h * 0.3], [0.96, h * 0.54]], 28);
    for (const k of N(10, (k) => k * PI / 5)) f.box("a", b / 2 + b * 0.45 * cos(k) - 0.002, b / 2 + b * 0.45 * cos(k) + 0.002, d / 2 + d * 0.45 * sin(k) - 0.002, d / 2 + d * 0.45 * sin(k) + 0.002, h * 0.5, h * 0.74);
    R("b", [[0.27, h * 0.02], [0.27, h * 0.06]], 18); R("a", [[0.23, 0], [0.24, h * 0.04]], 18); f.part("led", () => f.box("led", b * 0.5 - 0.003, b * 0.5 + 0.003, d * 0.2 - 0.003, d * 0.2 + 0.003, h * 0.06, h * 0.13));
  }),
  /* Bullet camera: a foot on the wall, a joint, and a long round body under a sun shield. */
  bulletCamera: model((f, b, d, h) => {
    const u = b / 2, r = min(b * 0.42, h * 0.36), y = h - r - h * 0.06, back = d * 0.76;
    disc(f, "a", u, d * 0.94, d, h * 0.42, min(b, h) * 0.46, 20); f.pipe("a", [[u, d * 0.95, h * 0.42], [u, d * 0.8, h * 0.28], [u, d * 0.62, h * 0.24], [u, d * 0.55, y - r * 0.8]], b * 0.12, 10);
    disc(f, "a", u, d * 0.03, back, y, r, 20); disc(f, "b", u, d * 0.012, d * 0.03, y, r * 0.93, 20); disc(f, "glass2", u, d * 0.004, d * 0.012, y, r * 0.42, 16); for (const a of N(6, (k) => k * PI / 3 + PI / 6)) disc(f, "ir", u + r * 0.68 * cos(a), d * 0.006, d * 0.012, y + r * 0.68 * sin(a), r * 0.12, 8);
    const arc = (R, w) => N(9, (k) => { const a = PI * (0.02 + 0.96 * k / 8); return [u + R * b / 2 / r * 0.95 * cos(a) * r / (b / 2) * 1.12, w, y + R * 1.12 * sin(a)]; }), top = (w) => [...arc(r, w), ...arc(r * 0.93, w).reverse()];
    f.sheet("a", N(8, (k) => { const [p, q] = [top(0), top(back * 1.02)]; return [p[k], p[k + 1], q[k + 1], q[k]]; }), [0, 1]); f.sheet("a", N(8, (k) => { const p = top(0); return [p[k], p[k + 1], p[16 - k], p[17 - k]]; }), [0, 1]);
  }),
  /* Dome camera under a ceiling or an eave: a round foot and a ball in a socket that looks forward and down. */
  domeCamera: model((f, b, d, h) => {
    const R = round2(f, b, d), r = min(min(b, d) * 0.4, h * 0.42), y = r, look = eye(f, b / 2, d / 2, y, r, 0.45);
    R("a", [[0.8, h * 0.42], [0.95, h * 0.5], [1, h * 0.62], [1, h]], 28); f.rings("b", [0.44, 0.52].map((k) => [b / 2, d / 2, b * 0.405, d * 0.405, h * k - h * 0.03]), 24);
    f.rings("a", N(9, (k) => { const v = -1.45 + 2.2 * k / 8; return [b / 2, d / 2, r * cos(v), r * cos(v), y + r * sin(v)]; }), 22);
    look("b", 0.6, 1.02, r * 0.6, 20); look("glass2", 1, 1.05, r * 0.27); for (const s of [-1, 1]) f.pipe("ir", [1, 1.04].map((k) => [b / 2 + s * r * 0.42, d / 2 - k * r * cos(0.45), y - k * r * sin(0.45)]), r * 0.1, 8);
  }),
  /* Doorbell with a camera: a tall plate with a camera behind dark glass at the top and a button with a ring that lights up. */
  videoDoorbell: model((f, b, d, h) => {
    const u = b / 2, r = b * 0.45, y = h * 0.27, k = b * 0.33; plate(f, "a", 0, b, 0, h, d * 0.14, d, r, d * 0.12); plate(f, "b", b * 0.07, b * 0.93, h * 0.46, h * 0.975, d * 0.06, d * 0.2, r, d * 0.04);
    disc(f, "rim", u, d * 0.035, d * 0.08, h * 0.79, b * 0.24, 18); disc(f, "glass2", u, 0, d * 0.05, h * 0.79, b * 0.16, 16); disc(f, "rim", u, d * 0.05, d * 0.08, h * 0.58, b * 0.04, 8);
    f.part("led", () => disc(f, "led", u, d * 0.09, d * 0.16, y, k, 22)); disc(f, "a", u, d * 0.03, d * 0.15, y, k * 0.84, 20);
  }),
  /* Smart lock on the inside of a door: a plate over the lock cylinder and a large knob with a ring of light. */
  smartLock: model((f, b, d, h) => {
    const u = b / 2, r = b / 2, y = h - r; plate(f, "a", 0, b, 0, h, d * 0.45, d, r * 0.98, d * 0.06); f.part("led", () => disc(f, "led", u, d * 0.4, d * 0.46, y, r * 0.86, 24)); disc(f, "b", u, d * 0.04, d * 0.42, y, r * 0.8, 24); disc(f, "b", u, 0, d * 0.05, y, r * 0.74, 24);
    f.box("mark", u - r * 0.05, u + r * 0.05, -0.0006, 0.001, y + r * 0.3, y + r * 0.66); f.box("b", b * 0.3, b * 0.7, d * 0.44, d * 0.46, h * 0.1, h * 0.14);
  }),
  /* Control panel of a burglar alarm: twelve keys behind dark glass, four large keys for on, off and night, and a lamp. */
  alarmPanel: model((f, b, d, h) => {
    const g = d * 0.12, key = (u, y, s) => { const t = min(b, h) * 0.006, a = s / 2; for (const [p, q, v, z] of [[-a, a, a - t, a], [-a, a, -a, -a + t], [-a, -a + t, -a, a], [a - t, a, -a, a]]) f.box("mark", u + p, u + q, g - 0.0006, g, y + v, y + z); };
    plate(f, "a", 0, b, 0, h, d * 0.25, d, min(b, h) * 0.1, d * 0.12); plate(f, "b", b * 0.05, b * 0.95, h * 0.04, h * 0.96, g, d * 0.3, min(b, h) * 0.07);
    for (const i of N(12, (i) => i)) key(b * (0.18 + 0.19 * (i % 3)), h * (0.16 + 0.17 * (i / 3 | 0)), b * 0.13); for (const i of N(4, (i) => i)) f.box(["on", "off", "night", "mark"][i], b * 0.76, b * 0.88, g - 0.0006, g, h * (0.16 + 0.17 * i) - b * 0.03, h * (0.16 + 0.17 * i) + b * 0.03);
    f.part("led", () => f.box("led", b * 0.12, b * 0.88, 0, g, h * 0.86, h * 0.875));
  }),
  /* Router: a low box that rises towards the back, with a row of lamps and four aerials. */
  wifiRouter: model((f, b, d, h) => {
    const y = min(0.05, h * 0.5), t = 0.005, back = d * 0.88, n = max(2, round(b / 0.07) + 1);
    f.loft("a", [[t, 0], [b - t, 0]].map(([u]) => [[u, 0, t], [u, 0, y * 0.45], [u, d * 0.1, y * 0.6], [u, back, y], [u, back, t]])); f.box("b", b * 0.02, b * 0.98, d * 0.02, back - 0.004, 0, t + 0.001);
    f.sheet("b", [[[b * 0.32, d * 0.3, y * 0.716], [b * 0.68, d * 0.3, y * 0.716], [b * 0.58, d * 0.82, y * 0.984], [b * 0.42, d * 0.82, y * 0.984]]], [0, 1]);
    f.part("led", () => { for (const k of N(6, (k) => k)) f.box("led", b * (0.3 + 0.075 * k), b * (0.3 + 0.075 * k) + 0.008, -0.001, 0.002, y * 0.24, y * 0.24 + 0.004); });
    for (const k of N(n, (k) => k / (n - 1))) { const u = b * (0.06 + 0.88 * k), s = (k - 0.5) * b * 0.1; f.box("b", u - 0.006, u + 0.006, back - 0.004, d - 0.003, y * 0.35, y * 0.75); f.loft("b", [[y * 0.4, 0, 0.007], [y * 0.95, 0, 0.0075], [h, 1, 0.006]].map(([v, m, r]) => { const c = u + s * m; return [[c - r, d - 0.009, v], [c + r, d - 0.009, v], [c + r, d, v], [c - r, d, v]]; })); }
  }),
  /* Mesh node: a white cylinder with a dark band under a lid that is cut on the slant. */
  meshNode: model((f, b, d, h) => {
    const R = round2(f, b, d), top = (k, y, e) => N(28, (j) => { const a = 2 * PI * j / 28; return [b / 2 + b / 2 * k * cos(a), d / 2 - d / 2 * k * sin(a), y + e * h * 0.055 * sin(a + 0.8)]; });
    R("b", [[0.86, 0], [0.86, h * 0.03]], 28); f.loft("a", [N(28, (j) => { const a = 2 * PI * j / 28; return [b / 2 + b * 0.48 * cos(a), d / 2 - d * 0.48 * sin(a), h * 0.02]; }), top(1, h * 0.07, 0), top(1, h * 0.8, 1)]); f.loft("b", [top(0.97, h * 0.79, 1), top(0.97, h * 0.86, 1)]); f.loft("a", [top(1, h * 0.85, 1), top(1, h * 0.93, 0.9), top(0.94, h * 0.965, 0.6)]);
    f.part("led", () => f.box("led", b / 2 - 0.004, b / 2 + 0.004, -0.0008, 0.004, h * 0.1, h * 0.115));
  }),
  /* Network cabinet with a glass door: patch panel, switch, a shelf and a power strip. It is as high as it has room for, 4.45 cm for each unit. */
  networkCabinet: model((f, b, d, h) => {
    const t = 0.02, u1 = max(t + 0.01, b / 2 - 0.2413), u2 = b - u1, U = 0.04445, from = 0.08, n = max(3, ((h - 0.12) / U) | 0), y = (k) => h - 0.05 - (k + 1) * U;
    f.box("a", 0, t, 0.02, d, 0, h); f.box("a", b - t, b, 0.02, d, 0, h); f.box("a", t, b - t, d - t, d, 0, h); f.box("a", t, b - t, 0.02, d - t, 0, t); f.box("a", t, b - t, 0.02, d - t, h - t, h);
    for (const [p, q, r, z] of [[0, 0.045, 0, h], [b - 0.045, b, 0, h], [0.045, b - 0.045, 0, 0.045], [0.045, b - 0.045, h - 0.045, h]]) f.box("a", p, q, 0, 0.018, r, z); f.box("metal", b - 0.032, b - 0.014, -0.006, 0, h * 0.5 - 0.03, h * 0.5 + 0.03);
    const unit = (c, k, m, deep) => f.box(c, u1, u2, from, from + deep, y(k + m - 1) + 0.002, y(k) + U - 0.002), ports = (k, c, w) => { for (const i of N(12, (i) => i)) f.box(c, u1 + 0.05 + i * 0.032, u1 + 0.05 + i * 0.032 + 0.018, from - w, from, y(k) + 0.012, y(k) + 0.026); };
    unit("b", 0, 1, 0.05); ports(0, "gap", 0.001); unit("unit", 1, 1, min(0.25, d * 0.45)); ports(1, "gap", 0.001); f.part("led", () => { for (const i of N(6, (i) => i)) f.box("led", u1 + 0.053 + i * 0.064, u1 + 0.061 + i * 0.064, from - 0.002, from, y(1) + 0.03, y(1) + 0.034); });
    for (const i of N(5, (i) => i)) f.pipe("cord", [[u1 + 0.059 + i * 0.064, from - 0.001, y(0) + 0.018], [u1 + 0.062 + i * 0.064, from - 0.03, y(0) - 0.002], [u1 + 0.059 + i * 0.064, from - 0.001, y(1) + 0.018]], 0.003, 5);
    if (n > 5) { f.box("b", u1, u2, from, min(d - 0.05, from + 0.3), y(5), y(5) + 0.004); f.box("unit", u1 + 0.03, u1 + 0.23, from + 0.02, from + 0.2, y(5) + 0.004, y(5) + 0.034); } unit("b", n - 1, 1, 0.045); for (const i of N(6, (i) => i)) f.box("gap", u1 + 0.05 + i * 0.062, u1 + 0.09 + i * 0.062, from - 0.001, from, y(n - 1) + 0.008, y(n - 1) + 0.036);
    f.box("glass", 0.045, b - 0.045, 0.007, 0.011, 0.045, h - 0.045);
  }),
  /* Network storage: a box with one drawer for every disk, side by side, and a row of lamps. */
  nasBox: model((f, b, d, h) => {
    const n = max(1, round((b - 0.05) / 0.037)), side = b * 0.05, y1 = h * 0.12, y2 = h * 0.76, s = (b - 2 * side) / n, w = 0.006; f.box("a", 0, b, w, d, 0.008, h); f.box("a", 0, b, 0, w, y2 + 0.004, h - 0.002); f.box("a", 0, b, 0.002, w, 0.01, y1 - 0.003); for (const u of [b * 0.12, b * 0.88]) for (const v of [d * 0.14, d * 0.86]) f.box("gap", u - 0.01, u + 0.01, v - 0.01, v + 0.01, 0, 0.009);
    f.box("gap", side * 0.5, b - side * 0.5, w - 0.001, w, y1 - 0.003, y2 + 0.004); for (const k of N(n, (k) => side + k * s)) { f.box("b", k + 0.0015, k + s - 0.0015, 0.001, w, y1, y2); f.box("gap", k + s * 0.3, k + s * 0.7, 0, 0.001, y1 + (y2 - y1) * 0.08, y1 + (y2 - y1) * 0.3); }
    f.part("led", () => { for (const k of N(n + 1, (k) => k)) f.box("led", b * 0.1 + k * 0.016, b * 0.1 + k * 0.016 + 0.008, -0.001, 0.001, h * 0.865, h * 0.865 + 0.004); }); disc(f, "b", b * 0.9, -0.001, 0.002, h * 0.88, h * 0.035, 12);
  }),
  /* Weather station on a pole: cups for the wind, a vane, a rain funnel with a solar panel and a screen for the thermometer. Only the pole follows the height. */
  weatherStation: model((f, b, d, h) => {
    const w = d / 2, H = min(0.207, h * 0.45), y = h - H, m = b * 0.5, r = min(d * 0.46, b * 0.12), a1 = r + 0.002, a2 = b - d * 0.36, arm = y + H * 0.42;
    f.pipe("metal", [[m, w, 0], [m, w, arm]], 0.016, 12); f.loft("a", [a1, a2].map((u) => [[u, w - 0.014, arm - 0.014], [u, w + 0.014, arm - 0.014], [u, w + 0.014, arm + 0.014], [u, w - 0.014, arm + 0.014]])); f.rings("a", [[m, w, 0.024, 0.024, arm - 0.06], [m, w, 0.024, 0.024, arm]], 12);
    f.rings("a", [[m, w, r * 0.8, r * 0.8, arm + 0.01], [m, w, r, r, arm + 0.05], [m, w, r, r, h]], 22); f.rings("b", [[m, w, r * 0.88, r * 0.88, h - 0.002], [m, w, r * 0.88, r * 0.88, h + 0.0005]], 20); f.box("cell", m + r * 1.05, m + r * 1.05 + b * 0.13, w - 0.03, w + 0.03, arm + 0.014, arm + 0.019);
    f.rings("a", [[a1, w, 0.013, 0.013, arm - 0.02], [a1, w, 0.013, 0.013, arm + 0.045]], 10); for (const k of N(3, (k) => 0.4 + 2 * PI * k / 3)) { const R = r * 0.68, p = [a1 + R * cos(k), w - R * sin(k), arm + 0.036], t = [-sin(k), -cos(k)]; f.pipe("b", [[a1, w, arm + 0.036], p], 0.003, 5); f.pipe("b", [[0, 0.004], [0.4, 0.27], [0.85, 0.32]].map(([q]) => [p[0] + t[0] * r * 0.3 * (q - 0.4), p[1] + t[1] * r * 0.3 * (q - 0.4), p[2]]), [0.004, r * 0.24, r * 0.31], 9); }
    f.pipe("b", [[a2, w, arm - 0.03], [a2, w, y + 0.005]], 0.008, 8); f.box("b", a2 - d * 0.36, a2 + d * 0.34, w - 0.002, w + 0.002, y, y + H * 0.2); for (const k of N(4, (k) => k)) f.rings("a", [[b * 0.68, w, 0.026, 0.026, arm - 0.022 - k * 0.013], [b * 0.68, w, 0.034, 0.034, arm - 0.026 - k * 0.013]], 14);
  }),
  /* Robot vacuum: a low disc with a bumper round the front, a turret that sees the room, and two buttons. */
  robotVacuum: model((f, b, d, h) => {
    const R = round2(f, b, d), t = h * 0.82, half = (r, y) => N(17, (k) => { const a = PI * k / 16; return [b / 2 + b / 2 * r * cos(a), d / 2 - d / 2 * r * sin(a), y]; }); R("b", [[0.94, h * 0.08], [0.97, h * 0.14]], 32); R("a", [[0.965, h * 0.13], [0.975, t - 0.004], [0.95, t]], 32); f.loft("b", [half(1, h * 0.16), half(1, t * 0.86)]);
    for (const u of [b * 0.2, b * 0.8]) f.box("b", u - 0.012, u + 0.012, d * 0.42, d * 0.58, 0, h * 0.2); f.rings("b", [[b / 2, d * 0.2, 0.012, 0.012, 0], [b / 2, d * 0.2, 0.012, 0.012, h * 0.1]], 10);
    const w = d * 0.66, r = min(b, d) * 0.135; f.rings("b", [[b / 2, w, r * 0.9, r * 0.9, t - 0.001], [b / 2, w, r * 0.9, r * 0.9, h * 0.93]], 22); f.rings("a", [[b / 2, w, r, r, h * 0.92], [b / 2, w, r, r, h * 0.98], [b / 2, w, r * 0.92, r * 0.92, h]], 22);
    for (const s of [-1, 1]) f.rings("b", [[b / 2 + s * b * 0.055, d * 0.3, 0.012, 0.012, t - 0.001], [b / 2 + s * b * 0.055, d * 0.3, 0.012, 0.012, t + 0.0012]], 12);
  }),
  /* Backup power for a computer or a router: a narrow box with a display and a button in front, slots on the sides and sockets at the back. */
  backupPower: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 9.1, 31, 19), B = R.B; B("b", 0.6, 8.5, 1.5, 29.5, 0, 0.8); f.plump("a", 0, b, d * 0.012, d * 0.985, h * 0.04, h, 0.012); B("b", 1, 8.1, 0, 0.8, 8.6, 17.6); B("screen", 1.8, 7.3, -0.05, 0.4, 12, 16.6); R.ring("led", 4.55, 0.4, [[0.8, 9.6], [0.8, 11]], 8); for (const u of [-0.05, 8.95]) for (const y of [4, 5.6, 7.2]) B("b", u, u + 0.2, 17, 27, y, y + 0.7);
    for (const k of N(6, (k) => k)) B("b", k % 2 ? 5 : 1.3, k % 2 ? 7.8 : 4.1, 30.4, 31, 5 + (k >> 1) * 4, 8 + (k >> 1) * 4);
  }),
  /* Hub for smart things: a low square box with round corners, a round button on top and three small lamps. */
  smartHub: model((f, b, d, h) => {
    const e = (v) => Math.sign(v) * Math.abs(v) ** 0.5, ring = (i, y) => N(20, (k) => { const v = PI * k / 10; return [b / 2 + (b / 2 - i) * e(cos(v)), d / 2 - (d / 2 - i) * e(sin(v)), y]; }), t = h - 0.001; f.loft("a", [ring(0.004, 0), ring(0, 0.004), ring(0, t - 0.006), ring(0.006, t)]);
    f.rings("b", [t - 0.001, h].map((y) => [b / 2, d / 2, b * 0.19, d * 0.19, y]), 18); f.part("led", () => { for (const k of [-1, 0, 1]) f.box("led", b / 2 + k * b * 0.13 - 0.0025, b / 2 + k * b * 0.13 + 0.0025, d * 0.14, d * 0.14 + 0.005, t - 0.001, h); });
  }),
  /* Siren for a wall: a flat square box with slots for the sound and a red light along the bottom. */
  siren: model((f, b, d, h) => {
    plate(f, "a", 0, b, 0, h, 0.0008, d, b * 0.16, 0.004); N(5, (k) => { const y = h * (0.44 + 0.085 * k), l = b * [0.18, 0.26, 0.29, 0.26, 0.18][k]; f.box("b", b / 2 - l, b / 2 + l, 0, 0.002, y, y + h * 0.035); }); f.part("led", () => f.box("led", b * 0.24, b * 0.76, 0, 0.002, h * 0.16, h * 0.24));
  }),
  /* Sensor for a door or a window: a slim box with its battery hatch and a lamp. The magnet beside it is too small to draw. */
  doorSensor: model((f, b, d, h) => {
    plate(f, "a", 0, b, 0, h, 0.0012, d, b * 0.2, 0.002); f.box("b", b * 0.1, b * 0.9, 0.0004, d * 0.5, h * 0.3, h * 0.312); f.part("led", () => f.box("led", b * 0.44, b * 0.56, 0, 0.0014, h * 0.8, h * 0.86));
  }),
  /* Irrigation controller on a wall: a flat box with a lid over the wires below, one small lamp for every zone and three buttons. The width decides how many zones. */
  irrigationController: model((f, b, d, h) => {
    const n = min(16, max(4, round(b / 0.029))), s = b * 0.76 / n, y = h * 0.62; plate(f, "a", 0, b, 0, h, d * 0.12, d, min(b, h) * 0.12, d * 0.14); plate(f, "b", b * 0.03, b * 0.97, h * 0.045, h * 0.3, d * 0.04, d * 0.16, min(b, h) * 0.06, 0.001);
    f.box("strip", b * 0.1, b * 0.9, d * 0.06, d * 0.13, y - h * 0.05, y + h * 0.05); f.part("led", () => N(n, (k) => f.box("led", b * 0.12 + (k + 0.3) * s, b * 0.12 + (k + 0.7) * s, d * 0.02, d * 0.06, y - h * 0.018, y + h * 0.018)));
    for (const k of [-1, 0, 1]) disc(f, "b", b / 2 + k * b * 0.1, d * 0.04, d * 0.13, h * 0.42, h * 0.042, 14); f.sheet("strip", [[[b * 0.5 - h * 0.05, d * 0.08, h * 0.82], [b * 0.5, d * 0.08, h * 0.76], [b * 0.5 + h * 0.05, d * 0.08, h * 0.82], [b * 0.5, d * 0.08, h * 0.92]]], [0]);
    N(3, (k) => f.pipe("cord", [[b * (0.35 + 0.15 * k), d * 0.6, h * 0.02], [b * (0.35 + 0.15 * k), d * 0.6, 0]], 0.004, 6));
  }),
  /* Motion sensor for a wall: a square box with round corners and a round, slightly domed lens, and a small light under it that shines while something moves. */
  motionSensor: model((f, b, d, h) => {
    const r = min(b, h); plate(f, "a", 0, b, 0, h, d * 0.24, d, r * 0.2, d * 0.1); disc(f, "a", b / 2, d * 0.18, d * 0.24, h * 0.54, r * 0.36, 24);
    f.loft("b", [[1, 0.18], [0.93, 0.09], [0.72, 0.03], [0.4, 0]].map(([k, w]) => N(24, (j) => [b / 2 + r * 0.32 * k * cos(PI * j / 12), d * w, h * 0.54 + r * 0.32 * k * sin(PI * j / 12)])));
    f.part("led", () => f.box("led", b * 0.44, b * 0.56, d * 0.2, d * 0.25, h * 0.13, h * 0.155));
  }),
  /* Motion sensor in a corner, turned 45 degrees: the back and the left side are the two walls. The width and the depth are how far it reaches along them, 8.2 cm for a box of 6.9 x 5.8 cm. */
  cornerMotionSensor: model((f, b, d, h) => {
    const w = 0.0345, E = 0.058, L = 0.0823, at = (s, t, y) => [b * (t + s) / 2 ** 0.5 / L, d - d * (t - s) / 2 ** 0.5 / L, h * y];   // s along the front, t out from the corner, in metres of the real one
    const front = (s, k) => w + E * (k - 0.18 * (s / w) ** 2), S = [1, 0.5, 0, -0.5, -1].map((v) => v * w), ring = (y, k, i = 0) => [[-w + i, w], [w - i, w], ...S.map((s) => [s * (1 - i / w), front(s, k)])].map(([s, t]) => at(s, t, y));
    f.loft("a", [ring(0, 0.66, 0.002), ring(0.03, 0.72), ring(0.42, 1), ring(0.95, 1), ring(1, 0.88, 0.002)]); f.loft("a", [0.3, 0.7].map((y) => [at(-0.002, 0.003, y), at(0.002, 0.003, y), at(w * 0.45, w, y), at(-w * 0.45, w, y)]));
    const face = (c, y1, y2, k1, k2, a) => f.sheet(c, N(4, (k) => { const [p, q] = [S[k] * a, S[k + 1] * a], z = (s, k) => front(0, k) - E * 0.18 * (abs(s) / w * 0.5 + (abs(s) > w / 2 ? abs(s) / w - 0.5 : 0)) + 0.0012; return [at(p, z(p, k1), y1), at(q, z(q, k1), y1), at(q, z(q, k2), y2), at(p, z(p, k2), y2)]; }), [0]);
    face("b", 0.5, 0.9, 1, 1, 0.78); face("b", 0.08, 0.32, 0.76, 0.93, 0.62); f.part("led", () => face("led", 0.44, 0.47, 1, 1, 0.4));
  }),
  /* Motion sensor flat under the ceiling: a low round housing with a small round lens in the middle, seen from below. */
  ceilingMotionSensor: model((f, b, d, h) => {
    const R = round2(f, b, d); R("a", [[0.4, h * 0.1], [0.86, h * 0.13], [0.96, h * 0.24], [1, h * 0.45], [1, h * 0.72]], 32); R("a", [[0.96, h * 0.74], [0.96, h]], 32); R("a", [[0.4, h * 0.02], [0.46, h * 0.04], [0.48, h * 0.12]], 32); R("b", [[0.2, 0], [0.34, h * 0.03], [0.39, h * 0.1]], 24);
    f.part("led", () => f.rings("led", [0, 0.03].map((y) => [b / 2, d * 0.2, b * 0.025, d * 0.025, h * (y + 0.09)]), 10));
  }),
});

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  smokeAlarm: {"group":"Other","m":[11.5,11.5,5],"f":["#f6f6f2","#5c6066"],"modeKey":"roof","upDrawn":0,"mount":"ceiling","linking":"binary_sensor","pal":{"led":"#d8432f"},"template":"smokeAlarm"},
  bulletCamera: {"group":"Other","m":[6.8,19.2,8.1],"f":["#f4f4f2","#1d1e21"],"linking":"camera","modeKey":"floor","mount":"wall","up":230,"pal":{"glass2":"#35445c","ir":"#4a4d52"},"template":"bulletCamera"},
  domeCamera: {"group":"Other","m":[10.5,10.5,9.3],"f":["#f4f4f2","#1d1e21"],"linking":"camera","modeKey":"roof","upDrawn":0,"mount":"ceiling","pal":{"glass2":"#35445c","ir":"#4a4d52"},"template":"domeCamera"},
  videoDoorbell: {"group":"Other","m":[4.8,2.3,13.3],"f":["#d9dbdc","#1d1e21"],"modeKey":"floor","mount":"wall","up":120,"linking":"binary_sensor","pal":{"glass2":"#35445c","rim":"#4a4d52","led":"#6fa8dc"},"template":"videoDoorbell"},
  smartLock: {"group":"Other","m":[6,6,11],"f":["#3a3c40","#c9ccce"],"modeKey":"floor","linking":["lock","binary_sensor"],"mount":"wall","up":95,"pal":{"led":"#e8a33d","mark":"#2b2c2f"},"template":"smartLock"},
  alarmPanel: {"group":"Other","m":[10.3,1.4,15],"f":["#f6f6f2","#1b1c1f"],"modeKey":"floor","linking":["alarm_control_panel"],"mount":"wall","up":135,"pal":{"mark":"#c8ccd0","on":"#c8483a","off":"#5fae72","night":"#5b7fc0","led":"#7fd08a"},"template":"alarmPanel"},
  wifiRouter: {"group":"Other","m":[22.4,12.9,16],"f":["#232427","#17181a"],"modeKey":"surface","linking":"binary_sensor","pal":{"led":"#8fc7f0"},"template":"wifiRouter"},
  meshNode: {"group":"Other","m":[11,11,11.4],"f":["#f6f6f3","#2b2d31"],"modeKey":"surface","linking":"binary_sensor","pal":{"led":"#7fd08a"},"template":"meshNode"},
  networkCabinet: {"group":"Other","m":[60,60,64.3],"f":["#26282b","#3a3d42"],"modeKey":"floor","mount":"wall","up":140,"linking":"binary_sensor","pal":{"unit":"#aeb3b8","gap":"#141517","metal":"#9aa0a8","cord":"#3f6fa3","led":"#7fd08a"},"template":"networkCabinet"},
  nasBox: {"group":"Other","m":[19.9,22.3,16.6],"f":["#26282b","#34363a"],"modeKey":"surface","linking":"binary_sensor","pal":{"gap":"#111214","led":"#7fd08a"},"template":"nasBox"},
  weatherStation: {"group":"Outdoor","m":[47.5,11.8,200],"f":["#f4f4f2","#2b2d31"],"modeKey":"floor","linking":"sensor","place":"outdoor","pal":{"metal":"#a9aeb4","cell":"#27344a"},"template":"weatherStation"},
  robotVacuum: {"group":"Other","m":[35,35.3,9.7],"f":["#f4f3ef","#2b2c2f"],"linking":"vacuum","modeKey":"floor","template":"robotVacuum"},
  backupPower: {"group":"Other","m":[9.1,31,19],"f":["#26282b","#3a3d42"],"modeKey":"floor","linking":"sensor","pal":{"screen":"#7fa8bf","led":"#6fbf73"},"template":"backupPower"},
  smartHub: {"group":"Other","m":[9.1,9.1,2.6],"f":["#f4f4f2","#dcdedf"],"modeKey":"surface","linking":"binary_sensor","pal":{"led":"#7fb4e0"},"template":"smartHub"},
  siren: {"group":"Other","m":[7.6,2.7,7.5],"f":["#f4f4f2","#4a4d52"],"modeKey":"floor","mount":"wall","up":200,"linking":"binary_sensor","pal":{"led":"#d8432f"},"template":"siren"},
  doorSensor: {"group":"Other","m":[2.2,1.1,4.1],"f":["#f4f4f2","#c9cccd"],"modeKey":"floor","mount":"wall","up":190,"linking":"binary_sensor","pal":{"led":"#7fb4e0"},"template":"doorSensor"},
  irrigationController: {"linking":["valve","binary_sensor"],"group":"Other","m":[23.1,3.6,14],"f":["#f4f4f2","#c9cdd0"],"modeKey":"floor","mount":"wall","up":135,"pal":{"strip":"#4d5359","led":"#6fb3e0","cord":"#5c6166"},"template":"irrigationController"},
  motionSensor: {"group":"Other","m":[5.5,3,5.5],"f":["#f4f4f2","#c3c8cd"],"modeKey":"floor","mount":"wall","up":210,"linking":"binary_sensor","pal":{"led":"#7fb4e0"},"template":"motionSensor"},
  cornerMotionSensor: {"group":"Other","m":[8.2,8.2,12.7],"f":["#f4f4f2","#c3c8cd"],"modeKey":"floor","mount":"wall","up":210,"linking":"binary_sensor","pal":{"led":"#7fb4e0"},"template":"cornerMotionSensor"},
  ceilingMotionSensor: {"group":"Other","m":[11.7,11.7,3.1],"f":["#f4f4f2","#c3c8cd"],"modeKey":"roof","upDrawn":0,"mount":"ceiling","linking":"binary_sensor","pal":{"led":"#7fb4e0"},"template":"ceilingMotionSensor"},
};
