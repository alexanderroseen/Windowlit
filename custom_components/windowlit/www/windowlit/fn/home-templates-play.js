/* Catalogue drawings: games, music and large toys. */
import { N, model, ref, disc, curve } from "./home-templates-base.js";

const { PI, sin, cos, min, max, round } = Math;

export const drawings = () => ({
  /* Billiard table with the long side in front: a frame on four legs, cushions, six pockets, a rack of balls and a cue. The rails and the balls keep their size. */
  billiardTable: model((f, b, d, h) => {
    const r = 0.13, y = h - 0.045, ball = (c, u, w) => f.rings(c, [[0.5, 0.13], [1, 1], [0.5, 1.87]].map(([k, q]) => [u, w, 0.026 * k, 0.026 * k, y + 0.026 * q]), 6);
    for (const u of [0.16, b - 0.16]) for (const w of [0.16, d - 0.16]) f.loft("a", [[0.06, 0], [0.06, 0.03], [0.045, 0.04], [0.075, y - 0.2]].map(([s, v]) => [[u - s, w - s, v], [u + s, w - s, v], [u + s, w + s, v], [u - s, w + s, v]]));
    f.box("a", 0.05, b - 0.05, 0.05, d - 0.05, y - 0.22, y - 0.02); f.box("b", r - 0.01, b - r + 0.01, r - 0.01, d - r + 0.01, y - 0.03, y);
    for (const [p, q, v, w] of [[0, b, 0, r - 0.045], [0, b, d - r + 0.045, d], [0, r - 0.045, r - 0.045, d - r + 0.045], [b - r + 0.045, b, r - 0.045, d - r + 0.045]]) f.box("a", p, q, v, w, y - 0.07, h);
    const g = 0.055, m = b / 2; for (const [p, q] of [[r + g, m - g], [m + g, b - r - g]]) for (const [v, w] of [[r - 0.045, r], [d - r, d - r + 0.045]]) f.box("b", p, q, v, w, y - 0.03, h - 0.006); for (const [p, q] of [[r - 0.045, r], [b - r, b - r + 0.045]]) f.box("b", p, q, r + g, d - r - g, y - 0.03, h - 0.006);
    for (const [u, w] of [[r - 0.02, r - 0.02], [m, r - 0.045], [b - r + 0.02, r - 0.02], [r - 0.02, d - r + 0.02], [m, d - r + 0.045], [b - r + 0.02, d - r + 0.02]]) f.rings("hole", [[u, w, 0.052, 0.052, y - 0.03], [u, w, 0.052, 0.052, h + 0.002]], 14);
    const c = ["red", "gold", "red", "gold", "black", "red", "gold", "red", "gold", "red"]; let i = 0; for (const k of N(4, (k) => k)) for (const j of N(k + 1, (j) => j)) ball(c[i++], b * 0.7 + k * 0.047, d / 2 + (j - k / 2) * 0.054); ball("white", b * 0.27, d * 0.46);
    f.pipe("cue", [[b * 0.2, d * 0.24, y + 0.045], [b * 0.2 + min(1.4, b * 0.55), d * 0.36, y + 0.012]], [0.014, 0.006], 6);
  }),
  /* Table tennis table, the long side in front: a top with white lines, a net with its posts outside the edge, and a folding frame on wheels. */
  tableTennisTable: model((f, b, d, h) => {
    const top = h - 0.1525, out = min(0.1525, d * 0.1), w1 = out, w2 = d - out, t = 0.02, m = b / 2, line = (p, q, v, w) => f.box("line", p, q, v, w, top - 0.001, top + 0.001); for (const [p, q] of [[0, m - 0.004], [m + 0.004, b]]) { f.box("a", p, q, w1, w2, top - 0.022, top); f.box("b", p + 0.02, q - 0.02, w1 + 0.02, w1 + 0.05, top - 0.07, top - 0.022); f.box("b", p + 0.02, q - 0.02, w2 - 0.05, w2 - 0.02, top - 0.07, top - 0.022); }
    line(0, b, w1, w1 + t); line(0, b, w2 - t, w2); line(0, t, w1, w2); line(b - t, b, w1, w2); line(0, b, d / 2 - 0.0015, d / 2 + 0.0015);
    f.box("net", m - 0.002, m + 0.002, 0.01, d - 0.01, top + 0.005, h - 0.015); f.box("line", m - 0.003, m + 0.003, 0.01, d - 0.01, h - 0.015, h); for (const w of [0, d - 0.012]) f.box("b", m - 0.012, m + 0.012, w, w + 0.012, top - 0.03, h); for (const [v, w] of [[0, w1 + 0.03], [w2 - 0.03, d]]) f.box("b", m - 0.012, m + 0.012, v, w, top - 0.04, top - 0.024);
    for (const u of [b * 0.08, b * 0.37, b * 0.63, b * 0.92]) { const inner = Math.abs(u - m) < b * 0.2; for (const w of [w1 + 0.2, w2 - 0.2]) { f.pipe("b", [[u, w, inner ? 0.11 : 0.01], [u, w, top - 0.03]], 0.018, 8); if (inner) f.loft("wheel", [w - 0.018, w + 0.018].map((q) => N(14, (k) => [u + 0.06 * cos(PI * k / 7), q, 0.06 + 0.06 * sin(PI * k / 7)]))); } f.box("b", u - 0.012, u + 0.012, w1 + 0.2, w2 - 0.2, inner ? 0.1 : 0.24, inner ? 0.125 : 0.265); }
    for (const w of [w1 + 0.2, w2 - 0.2]) f.pipe("b", [[b * 0.37, w, 0.112], [b * 0.63, w, 0.112]], 0.014, 6);
  }),
  /* Guitar on a stand: a body with a waist, a round hole, a long neck with frets and a head with six pegs. */
  guitar: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 37, 30, 106), half = curve([[0, 7], [9, 7.6], [17, 13], [18.5, 21], [15.6, 30], [11.8, 37], [12.6, 44], [14, 49], [11.5, 54], [5, 56.4], [0, 56.6]], 2), edge = [...half, ...half.slice(1, -1).map(([u, y]) => [-u, y]).reverse()], body = (c, k, w1, w2) => R.loft(c, [w1, w2].map((w) => edge.map(([u, y]) => [18.5 + u * k, w, 31.8 + (y - 31.8) * k])));
    body("b", 1, 6.4, 15.6); body("a", 0.985, 6, 6.4); R.loft("hole", [5.9, 6.05].map((w) => N(18, (k) => [18.5 + 4.6 * cos(PI * k / 9), w, 42 + 4.6 * sin(PI * k / 9)]))); R.loft("a", [5.86, 5.95].map((w) => N(18, (k) => [18.5 + 3.1 * cos(PI * k / 9), w, 42 + 3.1 * sin(PI * k / 9)]))); R.loft("hole", [5.8, 5.87].map((w) => N(18, (k) => [18.5 + 2.9 * cos(PI * k / 9), w, 42 + 2.9 * sin(PI * k / 9)])));
    R.B("b", 11, 26, 5.2, 6.1, 22.6, 25); R.loft("b", [[46.5, 2.9], [92, 2.5]].map(([y, s]) => [[18.5 - s, 5, y], [18.5 + s, 5, y], [18.5 + s, 6.4, y], [18.5 + s * 0.5, 7.8, y], [18.5 - s * 0.5, 7.8, y], [18.5 - s, 6.4, y]])); for (const k of N(12, (k) => 92 - 45 * (1 - 2 ** (-(k + 1) / 12)) * 1.42)) R.B("wire", 15.8, 21.2, 4.92, 5.05, k, k + 0.25);
    R.loft("b", [[91.5, 5.2, 2.6], [94, 6, 3.6], [106, 8.6, 3.4]].map(([y, w, s]) => [[18.5 - s, w, y], [18.5 + s, w, y], [18.5 + s, w + 1.6, y], [18.5 - s, w + 1.6, y]])); for (const s of [-1, 1]) for (const k of [0, 1, 2]) R.B("wire", 18.5 + s * 4.6 - 1.1, 18.5 + s * 4.6 + 1.1, 7.2 + k * 0.7, 8 + k * 0.7, 95.6 + k * 3.4, 97 + k * 3.4);
    R.sheet("wire", N(6, (k) => (k - 2.5) * 0.85).map((s) => [[18.5 + s - 0.07, 4.85, 23.6], [18.5 + s + 0.07, 4.85, 23.6], [18.5 + s * 0.85 + 0.07, 4.85, 92], [18.5 + s * 0.85 - 0.07, 4.85, 92]]), [0]);
    const leg = (p) => R.pipe("stand", p, 0.007, 6); for (const s of [-1, 1]) { leg([[18.5, 17.5, 60], [18.5 + s * 8, 16.6, 8], [18.5 + s * 13, 2, 0.7]]); leg([[18.5 + s * 9, 16.2, 9], [18.5 + s * 9, 5, 8], [18.5 + s * 9, 4, 11]]); } leg([[18.5, 17.5, 60], [18.5, 29.3, 0.7]]); leg([[10, 16.4, 13], [27, 16.4, 13]]); R.B("stand", 14, 23, 16, 18, 48, 51);
  }),
  /* Rocking horse, seen from the side with its head to the left: two runners, a round body with a saddle, a mane and a handle. */
  rockingHorse: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 74, 30, 64), run = (u) => 1.6 + 7 * ((u - 37) / 36) ** 2;
    for (const w of [1.7, 28.3]) { R.pipe("a", N(8, (k) => 1.6 + k * 70.8 / 7).map((u) => [u, w, run(u)]), 0.016, 6); for (const [u, q] of [[22, 25], [54, 50]]) R.pipe("a", [[u, w, run(u)], [q, 15 + (w - 15) * 0.45, 30]], [0.016, 0.024], 8); } for (const u of [12, 37, 62]) R.B("a", u - 2.5, u + 2.5, 1.7, 28.3, run(u) + 0.6, run(u) + 2.4);
    R.loft("a", [[16, 3], [18, 6.5], [26, 8.4], [38, 7.8], [50, 8.6], [57, 6.4], [59, 3]].map(([u, r]) => N(12, (k) => [u, 15 + r * 0.92 * cos(PI * k / 6), 34 + r * sin(PI * k / 6)])));
    R.loft("a", [[[17, 35], [30, 37], 4.6], [[12, 47], [22, 50], 3.6], [[9.5, 55], [18, 60], 3]].map(([[u1, y1], [u2, y2], s]) => [[u1, 15 - s * 0.6, y1], [(u1 + u2) / 2, 15 - s, (y1 + y2) / 2], [u2, 15 - s * 0.6, y2], [u2, 15 + s * 0.6, y2], [(u1 + u2) / 2, 15 + s, (y1 + y2) / 2], [u1, 15 + s * 0.6, y1]])); R.loft("a", [[19, 3.2, 61.5, 53.5], [9, 3.3, 59, 49.5], [1.5, 2.4, 50.5, 45], [0, 1.6, 49, 46]].map(([u, s, y2, y1]) => [[u, 15 - s, y1], [u, 15 - s, y2], [u, 15 + s, y2], [u, 15 + s, y1]]));
    for (const w of [13, 17]) R.loft("a", [[[16, w - 1.1, 60], [18.4, w - 1.1, 60], [18.4, w + 1.1, 60], [16, w + 1.1, 60]], [[17.4, w - 0.3, 64], [18, w - 0.3, 64], [18, w + 0.3, 64], [17.4, w + 0.3, 64]]]); for (const w of [11.9, 17.9]) R.B("eye", 9.4, 10.8, w - 0.1, w + 0.3, 55, 56.4);
    R.loft("b", [[14, 63, 2.2], [20.5, 61, 2.2], [25, 51, 2], [31, 42, 1.4]].map(([u, y, s]) => [[u, 15 - s, y], [u + 3, 15 - s * 0.5, y + 0.6], [u + 3, 15 + s * 0.5, y + 0.6], [u, 15 + s, y], [u - 2, 15, y - 3]])); R.pipe("b", [[58, 15, 37], [64, 15, 38], [67, 15, 30], [66, 15, 21]], [0.012, 0.028, 0.026, 0.008], 7);
    R.loft("b", [31, 34, 45, 49].map((u, i) => { const e = [1.8, 0.2, 0.2, 2.6][i]; return N(9, (k) => { const a = PI * (-0.02 + 1.04 * k / 8); return [u, 15 + 8.7 * cos(a), 34.4 + (8 + e) * sin(a)]; }); })); R.pipe("eye", [[19.5, 4.5, 48], [19.5, 25.5, 48]], 0.011, 8);
  }),
  /* Doll's house, open in front: three floors with two rooms each, a pitched roof, windows, a staircase and some furniture. */
  dollhouse: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 60, 30, 73.4), { B } = R, t = 1; B("a", 0, 60, 0, 30, 0, 1.2); B("a", 2, 3, 1.5, 29, 1.2, 46); B("a", 57, 58, 1.5, 29, 1.2, 46); for (const y of [23, 45]) B("a", 2, 58, 1, 28.6, y, y + t); B("wall", 3, 57, 28, 29, 1.2, 45); B("a", 33, 33.8, 4, 28, 1.2, 45);
    R.loft("wall", [28, 29].map((w) => [[3, w, 46], [57, w, 46], [30, w, 72]])); for (const s of [-1, 1]) R.loft("b", [0, 30].map((w) => [[30, w, 73.4], [30 + s * 30, w, 44.6], [30 + s * 30, w, 43], [30, w, 71.4]])); B("b", 44, 48, 18, 22, 56, 71);
    for (const [u, y] of [[13, 9], [43, 9], [13, 31], [43, 31], [26, 53]]) { B("a", u - 0.8, u + 7.8, 27.6, 28, y - 0.8, y + 8.8); B("sky", u, u + 7, 27.4, 27.6, y, y + 8); B("a", u + 3.2, u + 3.8, 27.2, 27.4, y, y + 8); }
    for (const k of N(6, (k) => k)) B("wood", 27 - k * 3.4, 30.4 - k * 3.4, 21, 26.5, 1.2 + k * 3.6, 3 + k * 3.6);
    B("wood", 38, 50, 12, 20, 7, 8); for (const [u, w] of [[38.6, 12.6], [48.4, 12.6], [38.6, 18.4], [48.4, 18.4]]) B("wood", u, u + 1, w, w + 1, 1.2, 7); B("red", 5, 14, 8, 14, 1.2, 5); B("red", 5, 14, 13, 15, 5, 9); B("wood", 6, 22, 8, 17, 24, 26.4); B("sky", 6.4, 18, 8.4, 16.6, 26.4, 28); B("wall", 18.4, 21.6, 9, 16, 26.4, 28.6); B("wood", 40, 50, 20, 26, 24, 35); B("red", 40.4, 49.6, 19.7, 20, 24.6, 29); B("red", 22, 38, 10, 18, 46, 47.4);
  }),
  /* Play tent on four poles that cross near the top, with the cloth held aside at the door in front and a mat inside. */
  teepee: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 120, 120, 150), P = (s, q, y) => [60 + s * (57 - 57 * y / 128), 60 - q * (57 - 57 * y / 128), y], top = 118, base = 1.2, mix = (p, q, t) => p.map((v, k) => v + (q[k] - v) * t); for (const s of [-1, 1]) for (const q of [-1, 1]) R.pipe("b", [P(s, q, 0.8), P(s, q, 149.6)], [0.014, 0.012], 8);
    const [A, B, C, D] = [P(-1, 1, base), P(1, 1, base), P(1, -1, base), P(-1, -1, base)], [a, e, c, g] = [P(-1, 1, top), P(1, 1, top), P(1, -1, top), P(-1, -1, top)], peak = mix(mix(A, B, 0.5), mix(a, e, 0.5), 0.8);
    R.sheet("a", [[B, C, c, e], [C, D, g, c], [D, A, a, g], [mix(A, a, 0.8), peak, mix(B, e, 0.8), e, a], [A, mix(A, B, 0.1), mix(A, B, 0.13).map((v, k) => (k === 2 ? 42 : v + [7.5, 17, 0][k])), peak, mix(A, a, 0.8)], [B, mix(B, e, 0.8), peak, mix(A, B, 0.87).map((v, k) => (k === 2 ? 42 : v + [-7.5, 17, 0][k])), mix(A, B, 0.9)]]);
    for (const [u, w] of [[17, 14], [103, 14]]) R.pipe("b", [[u, w, 41], [u + (u < 60 ? 6 : -6), w - 0.6, 42]], 0.014, 6); R.B("mat", 6, 114, 6, 114, 0, 1.6); R.pipe("b", [[56, 57, 124], [64, 57, 126], [64, 64, 128], [56, 64, 126]], 0.01, 5, true);
    const flags = N(7, (k) => k); R.sheet("flag", flags.map((k) => { const p = mix(P(-1, 1, 96), P(1, 1, 96), (k + 0.12) / 7), q = mix(P(-1, 1, 96), P(1, 1, 96), (k + 0.88) / 7); return [[p[0], p[1] - 1, 96], [q[0], q[1] - 1, 96], [(p[0] + q[0]) / 2, p[1] - 1.6, 90]]; }));
  }),
  /* Playpen: bars about 8 cm apart between two rails, corner posts and a soft floor a little above the ground. */
  playpen: model((f, b, d, h) => {
    const p = 0.045, y = min(0.12, h * 0.2), n = max(5, round((b - 2 * p) / 0.085)), m = max(5, round((d - 2 * p) / 0.085)); for (const u of [0, b - p]) for (const w of [0, d - p]) f.soft("a", u, u + p, w, w + p, 0, h, 0.008);
    for (const [v, w] of [[y - 0.05, y], [h - 0.055, h - 0.01]]) { for (const q of [0.008, d - 0.038]) f.box("a", p, b - p, q, q + 0.03, v, w); for (const u of [0.008, b - 0.038]) f.box("a", u, u + 0.03, p, d - p, v, w); }
    for (const k of N(n - 1, (k) => p + (b - 2 * p) * (k + 1) / n)) for (const w of [0.023, d - 0.023]) f.box("a", k - 0.007, k + 0.007, w - 0.007, w + 0.007, y, h - 0.055); for (const k of N(m - 1, (k) => p + (d - 2 * p) * (k + 1) / m)) for (const u of [0.023, b - 0.023]) f.box("a", u - 0.007, u + 0.007, k - 0.007, k + 0.007, y, h - 0.055);
    f.box("a", 0.04, b - 0.04, 0.04, d - 0.04, y - 0.03, y - 0.015); f.plump("b", 0.042, b - 0.042, 0.042, d - 0.042, y - 0.015, y + 0.035, 0.02); f.soft("toy", b * 0.24, b * 0.34, d * 0.6, d * 0.6 + b * 0.1, y + 0.035, y + 0.035 + b * 0.1, 0.01); disc(f, "ball", b * 0.66, d * 0.4 - 0.05, d * 0.4 + 0.05, y + 0.085, 0.05, 12);
  }),
  /* Keyboard with 61 keys on a stand like an X. The keys keep their order: 36 white ones and 25 black. */
  stageKeyboard: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 98.4, 35, 92), B = R.B; for (const [w, s] of [[7, 1], [28, 1], [9.4, -1], [25.6, -1]]) R.pipe("b", [[49.2 - s * 32, w, 1.6], [49.2 + s * 30, w, 79]], 0.0125, 6); for (const s of [-1, 1]) { R.pipe("b", [[49.2 + s * 32, 0.8, 1.6], [49.2 + s * 32, 34.2, 1.6]], 0.0155, 6); R.pipe("b", [[49.2 + s * 30, 2, 79], [49.2 + s * 30, 32, 79]], 0.014, 6); } R.pipe("metal", [[49.2, 5, 41], [49.2, 30, 41]], 0.016, 8);
    B("a", 0, 98.4, 2, 32, 80.4, 87); B("a", 0, 98.4, 16, 32, 87, 91.4); B("a", 0, 8.6, 2, 16, 87, 90); B("a", 95.6, 98.4, 2, 16, 87, 90); B("white", 8.6, 95.6, 1.8, 16, 87, 89); const s = 87 / 36; R.sheet("b", N(35, (k) => 8.6 + (k + 1) * s).map((u) => [[u - 0.08, 1.8, 89.05], [u + 0.08, 1.8, 89.05], [u + 0.08, 16, 89.05], [u - 0.08, 16, 89.05]]), [0]);
    for (const k of N(36, (k) => k)) if (k < 35 && ![2, 6].includes(k % 7)) B("dark", 8.6 + (k + 1) * s - 0.65, 8.6 + (k + 1) * s + 0.65, 7, 16, 89, 90.2);
    B("screen", 40, 56, 20, 27, 91.4, 91.6); for (const k of N(6, (k) => k)) R.ring("metal", 9 + k * 4.6, 24, [[1.1, 91.4], [1, 92]], 7); for (const k of N(7, (k) => k)) B("white", 62 + k * 4.4, 65 + k * 4.4, 22, 24.4, 91.4, 91.8); for (const u of [2, 5]) B("dark", u, u + 1.6, 6, 12, 90, 90.8);
  }),
  /* Baby gym: two pairs of legs with a bar between them, and a ring, a star and a ball that hang from it. */
  babyGym: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 70, 59, 56); for (const u of [3, 67]) { for (const [w, q] of [[1.6, 30.5], [57.4, 28.5]]) R.pipe("a", [[u, w, 0.65 / h], [u, q, 55]], 0.013, 8); R.pipe("a", [[u, 10.6, 17], [u, 48.4, 17]], 0.008, 6); } R.pipe("a", [[0, 29.5, 52], [70, 29.5, 52]], 0.014, 10);
    const cord = (u, y) => R.pipe("cord", [[u, 29.5, 52], [u, 29.5, y]], 0.0025, 4), y = 26, flat = (c, u, y, l) => R.loft(c, [28.3, 30.7].map((w) => l.map(([p, q]) => [u + p, w, y + q]))); for (const [u, e] of [[17, 33], [35, 32], [53, 33]]) { cord(u, e); R.ring("a", u, 29.5, [[1.2, e + 8], [1.6, e + 9.2], [1.2, e + 10.4]], 8); }
    R.pipe("b", N(14, (k) => [17 + 4.6 * cos(PI * k / 7), 29.5, y + 2.4 + 4.6 * sin(PI * k / 7)]), 0.009, 6, true); for (const k of N(5, (k) => k)) { const g = PI / 2 + k * PI * 0.4, p = (a, r) => [r * cos(a), r * sin(a)]; flat("star", 35, y, [[0, 0], p(g - PI / 5, 3.1), p(g, 6.6), p(g + PI / 5, 3.1)]); } R.ring("ball", 53, 29.5, [[1.8, y - 3], [4.2, y - 0.6], [4.8, y + 2], [4.2, y + 4.6], [1.8, y + 7]], 12); R.ring("b", 53, 29.5, [[4.95, y + 1.2], [4.95, y + 2.8]], 12);
  }),
});

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  billiardTable: {"group":"Other","m":[214,122,83],"f":["#6b4226","#2f7a55"],"modeKey":"floor","pal":{"hole":"#141416","white":"#f7f6f0","red":"#b3322f","gold":"#dcae3c","black":"#1a1a1c","cue":"#d2a871"},"template":"billiardTable"},
  tableTennisTable: {"group":"Other","m":[274,183,91],"f":["#2f5f8f","#34363a"],"modeKey":"floor","pal":{"line":"#f4f5f5","net":"#5a6068","wheel":"#1d1e20"},"template":"tableTennisTable"},
  guitar: {"group":"Other","m":[37,30,106],"f":["#d9a55f","#5b3421"],"modeKey":"floor","pal":{"hole":"#17110d","wire":"#d5d2c8","stand":"#26282b"},"template":"guitar"},
  rockingHorse: {"group":"Other","m":[74,30,64],"f":["#d2a871","#8f4a3a"],"modeKey":"floor","pal":{"eye":"#2b2420"},"template":"rockingHorse"},
  dollhouse: {"group":"Other","m":[60,30,73.4],"f":["#f6f3ec","#b5524a"],"modeKey":"floor","pal":{"wall":"#f0d9c6","wood":"#c39a68","sky":"#a9cbdc","red":"#d98a8f"},"template":"dollhouse"},
  teepee: {"group":"Other","m":[120,120,150],"f":["#efe8da","#c9a77c"],"modeKey":"floor","pal":{"mat":"#b9c7c0","flag":"#d08a6a"},"template":"teepee"},
  playpen: {"group":"Other","m":[100,100,70],"f":["#e2c79c","#d9dfe0"],"modeKey":"floor","pal":{"toy":"#d98a6a","ball":"#6f9fc0"},"template":"playpen"},
  stageKeyboard: {"group":"Other","m":[98.4,35,92],"f":["#2b2d31","#17181a"],"modeKey":"floor","pal":{"metal":"#8f959a","white":"#f4f4f0","dark":"#101113","screen":"#7fa8bf"},"template":"stageKeyboard"},
  babyGym: {"group":"Other","m":[70,59,56],"f":["#d2b48c","#6f9c94"],"modeKey":"floor","pal":{"cord":"#e6e0d3","star":"#e3b23c","ball":"#d98a7a"},"template":"babyGym"},
};
