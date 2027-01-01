/* Catalogue drawings: games that stand in a games room or hang on its wall. */
import { N, model, ref, disc } from "./home-templates-base.js";

const { PI, sin, cos, max, round } = Math;

export const drawings = () => ({
  /* Dartboard in a cabinet with its doors open: a board with twenty fields, the rings for double and treble, the bull, slates for the score and three darts. */
  dartboard: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 101, 9, 63), B = R.B, U = b / 101, Y = h / 63, r = Math.min(U, Y), c = [b / 2, h / 2], at = (q, a, w) => [c[0] + q * r * sin(a), d * w / 9, c[1] + q * r * cos(a)], face = (k, n, q) => disc(f, k, c[0], d * q / 9, d * (q + 0.2) / 9, c[1], n * r, 20);
    B("a", 25.5, 75.5, 8, 9, 0, 63); for (const [p, q, y1, y2] of [[25.5, 75.5, 0, 1.5], [25.5, 75.5, 61.5, 63], [25.5, 27, 1.5, 61.5], [74, 75.5, 1.5, 61.5]]) B("a", p, q, 2, 8, y1, y2); for (const u of [0, 76]) { B("a", u, u + 25, 7.2, 9, 0, 63); B("b", u + 2.5, u + 22.5, 6.9, 7.3, 9, 58); B("a", u + 3, u + 22, 5.4, 7.2, 5.6, 7); B("white", u + 12.3, u + 12.7, 6.8, 7, 12, 54); }
    disc(f, "dark", c[0], d * 4 / 9, d * 8 / 9, c[1], 22.5 * r, 24); const s = PI / 10, field = (k, w, l) => f.sheet(k, l.map(([i, p, q]) => [at(p, (i - 0.5) * s, w), at(q, (i - 0.5) * s, w), at(q, (i + 0.5) * s, w), at(p, (i + 0.5) * s, w)]), [0]), some = (o) => N(10, (k) => 2 * k + o);
    field("cream", 3.9, some(1).map((i) => [i, 1.6, 17])); for (const [k, o] of [["red", 0], ["green", 1]]) field(k, 3.8, some(o).flatMap((i) => [[i, 9.9, 10.9], [i, 16, 17]])); face("green", 1.6, 3.65); face("red", 0.7, 3.5); f.pipe("wire", N(20, (k) => at(17.2, k * s, 3.8)), 0.0015, 3, true);
    for (const [u, y] of [[1.6, 10.2], [-1.4, 9.6], [0.2, 0.2]]) { const [x, , v] = at(Math.hypot(u, y), Math.atan2(u, y), 0); f.pipe("wire", [[x, d * 3.8 / 9, v], [x, d * 1.4 / 9, v + 0.004]], 0.003, 4); f.pipe("red", [[x, d * 1.5 / 9, v + 0.004], [x, 0, v + 0.006]], [0.002, 0.008], 4); }
  }),
  /* Football table, the long side in front: a green field between raised walls, eight rods with players in two colours, and grips on the side of the team. The rods are the same size in a longer table. */
  footballTable: model((f, b, d, h) => {
    const Y = h / 0.88, out = d * 0.155, w1 = out, w2 = d - out, y = 0.745 * Y, wall = 0.03, v = 0.835 * Y; for (const u of [0.05, b - 0.15]) for (const w of [w1 + 0.02, w2 - 0.12]) { f.box("a", u, u + 0.1, w, w + 0.1, 0.03, y - 0.1); f.box("b", u + 0.02, u + 0.08, w + 0.02, w + 0.08, 0, 0.03); }
    for (const w of [w1 + 0.04, w2 - 0.09]) f.box("a", 0.15, b - 0.15, w, w + 0.05, 0.18, 0.26); for (const [p, q, r, s] of [[0, b, w1, w1 + wall], [0, b, w2 - wall, w2], [0, wall, w1 + wall, w2 - wall], [b - wall, b, w1 + wall, w2 - wall]]) { f.box("a", p, q, r, s, y - 0.16, h - 0.012); f.box("b", p, q, r, s, h - 0.012, h); } f.box("field", wall, b - wall, w1 + wall, w2 - wall, y - 0.02, y);
    const m = d / 2, line = (p, q, r, s) => f.box("white", p, q, r, s, y, y + 0.001); line(b / 2 - 0.003, b / 2 + 0.003, w1 + wall, w2 - wall); for (const e of [0, 1]) { const u = (x) => (e ? b - x : x); for (const [p, q, r, s] of [[wall, 0.2, m - 0.16, m - 0.154], [wall, 0.2, m + 0.154, m + 0.16], [0.194, 0.2, m - 0.154, m + 0.154]]) line(Math.min(u(p), u(q)), max(u(p), u(q)), r, s); f.box("dark", e ? b - wall - 0.002 : wall, e ? b - wall : wall + 0.002, m - 0.1, m + 0.1, y, y + 0.08); }
    f.sheet("white", N(16, (k) => { const p = (r, j) => [b / 2 + r * cos(PI * j / 8), m + r * sin(PI * j / 8), y + 0.0012]; return [p(0.095, k), p(0.1, k), p(0.1, k + 1), p(0.095, k + 1)]; }), [0]);
    [1, 2, 3, 5, 5, 3, 2, 1].forEach((n, k) => { const one = [0, 1, 3, 5].includes(k), u = b / 2 + (k - 3.5) * (b - 0.37) / 7, c = one ? "red" : "blue", inner = w2 - w1 - 2 * wall, s = inner / (n + 0.6 - (n === 5 ? 0.3 : 0)), [p, q] = one ? [0.13, d - 0.03] : [0.03, d - 0.13]; f.pipe("rod", [[u, p, v], [u, q, v]], 0.008, 5); f.pipe("b", one ? [[u, 0, v], [u, 0.135, v]] : [[u, d - 0.135, v], [u, d, v]], 0.016, 6);
      for (const j of N(n, (j) => j)) { const w = m + (j - (n - 1) / 2) * s; f.box(c, u - 0.011, u + 0.011, w - 0.017, w + 0.017, v - 0.055, v + 0.022); f.box("skin", u - 0.009, u + 0.009, w - 0.009, w + 0.009, v + 0.022, v + 0.042); } });
  }),
  /* Pinball machine, seen from where you stand and play: a sloping field with bumpers and flippers between two rails, a plunger and a coin door in front, and a cabinet with a picture and a display behind. */
  pinballMachine: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 72, 130, 192), { B } = R, top = (w) => 84 + (w - 4) * 0.16, slope = (c, u1, u2, w1, w2, y1, y2) => R.loft(c, [u1, u2].map((u) => [[u, w1, top(w1) + y1], [u, w2, top(w2) + y1], [u, w2, top(w2) + y2], [u, w1, top(w1) + y2]]));
    for (const u of [2, 65]) for (const [w, y] of [[2, 66], [120, 72]]) { B("steel", u, u + 5, w, w + 5, 3, y); R.ring("steel", u + 2.5, w + 2.5, [[2.6, 0], [2.6, 1], [1, 1], [1, 3]], 8); } R.loft("a", [4, 68].map((u) => [[u, 4, 60], [u, 126, 68], [u, 126, top(126)], [u, 4, top(4)]])); slope("field", 7, 65, 9, 100, 0, 0.6);
    for (const u of [2.6, 65.6]) slope("steel", u, u + 3.8, 3, 106, 0, 7.4); B("steel", 2.6, 69.4, 1.4, 6, top(4) - 2, top(4) + 7); R.loft("art", [7, 65].map((u) => [[u, 78, top(78) + 0.6], [u, 101, top(101) + 0.6], [u, 101, top(101) + 6.6]]));
    for (const [u, w, c] of [[26, 66, "red"], [44, 70, "gold"], [35, 56, "blue"]]) { const y = top(w) + 0.6; R.ring("white", u, w, [[4, y], [4, y + 2]], 10); R.ring(c, u, w, [[5.2, y + 2], [4.4, y + 4.4]], 12); } for (const [u, e] of [[24, 1], [44, -1]]) R.loft("red", [1, 3].map((y) => [[u, 23.4, 23.6], [u + e * 8.4, 18.4, 18.4], [u + e * 8.4, 20, 20], [u, 27, 27]].map(([p, w]) => [p, w, top(w) + y])));
    for (const [u, e] of [[13, 1], [55, -1]]) { slope("white", Math.min(u, u + e * 1.4), max(u, u + e * 1.4), 24, 46, 0.6, 3.4); for (const w of [40, 52]) R.ring("gold", u + e * 5, w + 14, [[1.6, top(w + 14) + 0.6], [1.6, top(w + 14) + 1.2]], 8); } slope("steel", 59.4, 60.2, 9, 82, 0.6, 3.4); R.ring("steel", 62.6, 14, [[1.3, top(14) + 1], [1.3, top(14) + 3.2]], 8);
    B("dark", 24, 48, 3.4, 4.2, 62, 80); B("steel", 34.4, 37.6, 3, 3.6, 66, 72); R.pipe("steel", [[61, 4.4, 76], [61, 0.6, 76]], 0.012, 8); disc(f, "red", b * 61 / 72, 0, d * 0.8 / 130, h * 76 / 192, b * 0.03, 10); for (const u of [3.2, 68]) B("red", u, u + 0.8, 12, 15, 78, 81);
    B("a", 4, 68, 104, 126, 100, 112); B("a", 1, 71, 104, 129, 110, 192); B("b", 0, 1, 103, 130, 110, 192); B("b", 71, 72, 103, 130, 110, 192); B("dark", 3, 69, 103.4, 104, 112, 126); B("light", 20, 52, 103, 103.5, 114.5, 123.5); B("art", 4, 68, 103.2, 104, 129, 188); R.loft("gold", [102.8, 103.2].map((w) => N(16, (k) => { const q = k % 2 ? 11 : 23, a = PI * k / 8; return [36 + q * 1.15 * cos(a), w, 158 + q * sin(a)]; }).filter((_, k) => k % 2 === 0))); disc(f, "red", b / 2, d * 102.4 / 130, d * 102.8 / 130, h * 158 / 192, b * 0.17, 16); B("white", 27, 45, 102.1, 102.5, 155, 161);
  }),
  /* Arcade machine: two shaped sides, a lit sign at the top, a sloping screen, sticks and buttons for two and a coin door. */
  arcadeMachine: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 60, 76, 178), { B } = R, side = (l) => { for (const [p, q] of [[0, 2.4], [57.6, 60]]) R.loft("b", [p, q].map((u) => l.map(([w, y]) => [u, w, y]))); }; side([[13, 0], [76, 0], [76, 88], [10, 88]]); side([[10, 88], [76, 88], [76, 106], [19, 106], [1, 97], [1, 92]]); side([[19, 106], [76, 106], [76, 148], [31, 148]]); side([[31, 148], [76, 148], [70, 178], [5, 178], [2, 160]]);
    B("a", 2.4, 57.6, 17, 74, 5, 88); B("dark", 2.4, 57.6, 20, 74, 0, 5); B("a", 2.4, 57.6, 72, 74, 88, 172); R.loft("a", [2.4, 57.6].map((u) => [[u, 3, 91], [u, 18, 88], [u, 20, 104], [u, 3, 96.4]])); R.loft("dark", [2.4, 57.6].map((u) => [[u, 20, 104], [u, 70, 104], [u, 70, 150], [u, 32, 150]]));
    R.sheet("screen", [[[8, 22.4, 110], [52, 22.4, 110], [52, 30, 144], [8, 30, 144]]], [0]); R.sheet("game", [[[27, 23.2, 115], [33, 23.2, 115], [30, 24.4, 120]], ...[0, 1, 2, 3].flatMap((k) => [0, 1].map((j) => { const u = 14 + k * 9.4, y = 130 + j * 6, w = 26.4 + j * 1.35; return [[u, w, y], [u + 4.4, w, y], [u + 4.4, w + 0.7, y + 3.2], [u, w + 0.7, y + 3.2]]; }))], [0]);
    B("sign", 2.4, 57.6, 6, 8, 160, 175); B("a", 2.4, 57.6, 8, 72, 172, 176); R.loft("a", [2.4, 57.6].map((u) => [[u, 5, 157], [u, 34, 149], [u, 34, 151], [u, 5, 160]])); B("game", 12, 48, 5.6, 6, 164.6, 170.4); for (const [u, c] of [[14, "red"], [39, "gold"]]) { R.pipe("steel", [[u - 3, 9, 98], [u - 3, 8.6, 104]], 0.005, 5); R.ring(c, u - 3, 8.6, [[1, 103.4], [2, 105], [1, 106.6]], 8); for (const k of [0, 1, 2]) R.ring(c, u + 4 + k * 4.4, 10.6 + (k % 2) * 1.6, [[1.6, 98.6 + (k % 2) * 0.7], [1.6, 100.8 + (k % 2) * 0.7]], 8); }
    B("dark", 18, 42, 16, 17, 34, 66); for (const u of [21, 32]) { B("steel", u, u + 7, 15.4, 16, 50, 62); B("red", u + 2.6, u + 4.4, 15.1, 15.4, 55, 58); }
  }),
  /* Grand piano with its lid down: a black body with the long side on the left, 52 white and 36 black keys, three legs on castors and three pedals. */
  grandPiano: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 146, 151, 99), B = R.B, O = [[0, 22], [146, 22], [146, 58], [143, 74], [133, 88], [118, 99], [106, 111], [98, 126], [88, 140], [72, 149], [54, 151], [30, 149], [10, 141], [0, 126]], body = (c, k, y1, y2) => R.loft(c, [y1, y2].map((y) => O.map(([u, w]) => [62 + (u - 62) * k, 84 + (w - 84) * k, y]))), key = 130 / 52;
    body("a", 0.985, 66, 94.6); body("b", 0.98, 94.6, 95.4); body("a", 1, 95.4, 99); B("a", 0, 146, 1, 26, 62, 70); for (const u of [0, 138]) B("a", u, u + 8, 0, 24, 70, 84); B("a", 8, 138, 20, 26, 70, 92); B("b", 62, 84, 19.8, 20, 84, 85.4); B("white", 8, 138, 3, 20, 70, 71.6);
    R.sheet("dark", N(51, (k) => { const u = 8 + key * (k + 1); return [[u - 0.12, 2.9, 71.7], [u + 0.12, 2.9, 71.7], [u + 0.12, 20, 71.7], [u - 0.12, 20, 71.7]]; }), [0]); R.sheet("dark", N(51, (k) => k).filter((k) => [0, 2, 3, 5, 6].includes(k % 7)).map((k) => { const u = 8 + key * (k + 1); return [[u - 0.7, 9, 72.8], [u + 0.7, 9, 72.8], [u + 0.7, 20, 72.8], [u - 0.7, 20, 72.8]]; }));
    for (const [u, w] of [[15, 36], [131, 36], [60, 132]]) { R.ring("a", u, w, [[3, 7], [5.4, 40], [6.4, 62], [6.4, 66]], 12); R.ring("b", u, w, [[2.4, 0], [3.4, 2], [3.4, 5], [2.4, 7]], 12); } for (const u of [66, 80]) R.pipe("a", [[u, 46, 12], [u, 46, 67]], 0.016, 8); B("a", 60, 86, 42, 50, 8, 14); for (const u of [65, 73, 81]) R.pipe("b", [[u, 44, 10], [u, 36, 8.4], [u, 31, 8]], [0.007, 0.01, 0.014], 6);
  }),
  /* Drum kit seen by those who listen: a bass drum in front with two toms on it, a floor tom, a snare, three kinds of cymbal and a stool behind. */
  drumKit: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 191, 140, 130), rod = (c, p, q, r = 0.011) => R.pipe(c, [p, q], r, 4), feet = (u, w, y, r) => N(3, (k) => { const v = PI * (0.5 + 2 * k / 3); rod("b", [u, w, y], [u + r * cos(v), w - r * sin(v), 1]); }), drum = (u, w, y1, y2, r) => { R.ring("a", u, w, [[r, y1], [r, y2 - 1.4]], 12); R.ring("b", u, w, [[r + 0.7, y2 - 1.6], [r + 0.7, y2]], 12); R.ring("skin", u, w, [[r - 0.8, y2 - 0.4], [r - 0.8, y2 + 0.4]], 12); }, cymbal = (u, w, y, r, y2 = y + 3) => { R.ring("brass", u, w, [[r, y], [r * 0.28, y + 1.2], [1.4, y2]], 12); rod("b", [u, w, 22], [u, w, y2 + 0.4]); feet(u, w, 24, r * 0.9); };
    R.drum("a", 95.5, 46, 86, 28, 27.4, 16); for (const w of [44, 85]) R.drum("b", 95.5, w, w + 3, 28, 28, 16); R.drum("skin", 95.5, 43.6, 44.6, 28, 26, 16); R.drum("a", 95.5, 43.3, 43.7, 28, 9, 10); rod("b", [95.5, 66, 54], [95.5, 66, 84], 0.016); for (const s of [-1, 1]) { rod("b", [95.5, 66, 80], [95.5 + s * 10, 68, 80], 0.012); rod("b", [95.5 + s * 26, 50, 22], [95.5 + s * 36, 42, 1], 0.01); }
    drum(77, 70, 70, 90, 14); drum(114, 70, 69, 90, 15); drum(153, 104, 24, 64, 20); for (const k of N(3, (k) => PI * (0.17 + 2 * k / 3))) rod("b", [153 + 21 * cos(k), 104 - 21 * sin(k), 44], [153 + 21.5 * cos(k), 104 - 21.5 * sin(k), 0]); drum(48, 102, 56, 70, 18); rod("b", [48, 102, 20], [48, 102, 56]); feet(48, 102, 22, 18);
    cymbal(18, 76, 88, 18, 90); R.ring("brass", 18, 76, [[1.4, 85], [18, 87.4]], 12); cymbal(42, 21, 126, 21); cymbal(165.5, 56, 108, 25.5); R.ring("seat", 98, 122, [[16, 47], [18, 49], [17, 54]], 14); rod("b", [98, 122, 18], [98, 122, 48], 0.014); feet(98, 122, 22, 17);
  }),
  /* Music stand: a desk that leans back with an open sheet of music, a pole and three feet. */
  musicStand: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 65, 57, 120), lean = (s) => [29 + 14 * s, 87 + 32.6 * s], slab = (c, u1, u2, s1, s2, o, t) => R.loft(c, [u1, u2].map((u) => [[s1, o], [s2, o], [s2, o + t], [s1, o + t]].map(([s, q]) => { const [w, y] = lean(s); return [u, w + q, y - q * 0.43]; })));
    for (const p of [[32.5, 1, 1], [1, 56, 1], [64, 56, 1]]) { R.pipe("b", [[32.5, 37.5, 24], p], 0.009, 6); R.pipe("dark", [p.map((v, k) => v + ([32.5, 37.5, 24][k] - v) * 0.08), p], 0.011, 6); } R.pipe("b", [[32.5, 37.5, 12], [32.5, 37.5, 66]], 0.013, 8); R.pipe("b", [[32.5, 37.5, 64], [32.5, 37.5, 104]], 0.009, 8); R.ring("dark", 32.5, 37.5, [[2.2, 62], [2.2, 67]], 10);
    slab("a", 8, 57, 0, 1, 0, 1); slab("a", 8, 57, 0, 0.05, -5, 6); for (const [u1, u2] of [[11, 32], [33, 54]]) { slab("white", u1, u2, 0.06, 0.94, -0.5, 0.4); R.sheet("dark", N(6, (k) => { const s = 0.18 + 0.13 * k, P = (u, t) => { const [w, y] = lean(t); return [u, w - 0.62, y + 0.27]; }; return [P(u1 + 2, s), P(u2 - 2, s), P(u2 - 2, s + 0.03), P(u1 + 2, s + 0.03)]; })); }
  }),
  /* Microphone on a straight stand with a round foot. */
  microphoneStand: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 25, 25, 150), at = (s) => [12.5, 15 - 13 * s, 137.5 + 10.6 * s]; R.ring("a", 12.5, 12.5, [[12.5, 0], [12.5, 1.4], [11, 2.4], [2, 3.4]], 24); R.pipe("a", [[12.5, 12.5, 3], [12.5, 12.5, 84]], 0.011, 10); R.ring("dark", 12.5, 12.5, [[1.9, 80], [1.9, 88]], 12); R.pipe("a", [[12.5, 12.5, 86], [12.5, 12.5, 138.6]], 0.008, 10); R.pipe("dark", [[12.5, 12.5, 136], at(0.15), at(0.5)], 0.016, 8);
    R.pipe("dark", [at(0), at(0.7)], [0.011, 0.016], 10); R.pipe("b", [at(0.7), at(0.76), at(0.9), at(0.98)], [0.018, 0.025, 0.025, 0.014], 12);
  }),
  /* Jukebox with a round top: glowing tubes in an arch, a window with records, the list of songs, buttons and a golden grille. */
  jukebox: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 84, 68, 152), B = R.B, arch = (i, w, y = 8) => [[84 - i, w, y], ...N(17, (k) => [42 + (42 - i) * cos(PI * k / 16), w, 104 + (48 - i) * sin(PI * k / 16)]), [i, w, y]], flat = (i, w, y) => R.sheet("window", [arch(i, w, y)], [0, 1]); B("dark", 3, 81, 6, 66, 0, 8); R.loft("a", [arch(0, 3), arch(0, 68)]);
    for (const [c, i, r] of [["amber", 4.5, 0.026], ["green", 10.5, 0.02], ["red", 15, 0.016]]) R.pipe(c, arch(i, 2.6, 14), r, 6); flat(18, 2.9, 80); R.drum("dark", 42, 2, 2.8, 108, 14, 20); R.drum("red", 42, 1.8, 2.1, 108, 5, 12); R.pipe("b", [[59, 2, 122], [57, 1.6, 110], [50, 1.6, 104]], 0.007, 5);
    B("b", 18, 66, 0.6, 3.2, 76, 80); B("white", 20, 64, 1.6, 3.2, 62, 75); for (const k of N(5, (k) => k)) B("dark", 20 + 8.8 * k + 8.2, 20 + 8.8 * k + 8.8, 1.4, 1.7, 62, 75); for (const y of [66, 70.4]) B("dark", 20, 64, 1.4, 1.7, y, y + 0.5); for (const k of N(9, (k) => k)) B("b", 21 + k * 4.9, 24 + k * 4.9, 0.4, 3.2, 57.4, 60); B("window", 20, 64, 2, 3.2, 16, 54); for (const k of N(7, (k) => k)) B("b", 21 + k * 6.8, 22.8 + k * 6.8, 1, 2.6, 16, 54); B("b", 19.6, 64.4, 0.8, 2.8, 33, 37);
  }),
  /* Chess board in the middle of a game: 64 squares and pieces in the two woods of the board. */
  chessSet: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 45, 45, 8.6); R.B("b", 0, 45, 0, 45, 0, 1.2); R.sheet("a", N(32, (k) => { const y = k >> 2, x = (k % 4) * 2 + (y + 1) % 2, u = 2.5 + 5 * x, w = 2.5 + 5 * y; return [[u, w, 1.28], [u + 5, w, 1.28], [u + 5, w + 5, 1.28], [u, w + 5, 1.28]]; }), [0]);
    const piece = (c, x, y, t) => R.ring(c, 5 + 5 * x, 5 + 5 * y, t > 7 ? [[1.7, 1.2], [0.8, 4], [1.2, 7.4], [0.3, 8.6]] : [[t > 4 ? 1.6 : 1.3, 1.2], [t > 4 ? 0.9 : 0.6, 1.2 + t]], 5); for (const [x, y, t] of [[4, 0, 7.4], [3, 0, 6.4], [0, 0, 4.6], [2, 2, 5], [5, 2, 5], [0, 1, 3.4], [1, 1, 3.4], [4, 3, 3.4], [6, 1, 3.4]]) piece("a", x, y, t); for (const [x, y, t] of [[4, 7, 7.4], [3, 6, 6.4], [7, 7, 4.6], [2, 5, 5], [1, 6, 3.4], [4, 4, 3.4], [6, 6, 3.4], [7, 6, 3.4]]) piece("b", x, y, t);
  }),
});

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = Object.fromEntries([
  ["dartboard",[101,9,63],["#8a5f3c","#2b2f2e"],{"mount":"wall","up":142,"pal":{"dark":"#1f2022","cream":"#e6dcc0","red":"#b3322f","green":"#2f7a55","white":"#f4f4f0","wire":"#b9bec3"}}],
  ["footballTable",[142,110,88],["#5a3d2a","#232427"],{"pal":{"field":"#3a8a55","white":"#f4f4f0","dark":"#17181a","rod":"#c3c7cb","red":"#b3322f","blue":"#2f5f9c","skin":"#d9b08c"}}],
  ["pinballMachine",[72,130,192],["#26304a","#1d1e20"],{"pal":{"steel":"#b9bec3","field":"#d9b98a","art":"#35558f","red":"#c0392f","gold":"#e3b23c","blue":"#3f7fa8","white":"#f4f4f0","dark":"#17181a","light":"#e08a3c"}}],
  ["arcadeMachine",[60,76,178],["#26282b","#2f4f8f"],{"pal":{"dark":"#17181a","screen":"#1f2f45","game":"#e3b23c","sign":"#f0e6c0","red":"#c0392f","gold":"#e3a03c","steel":"#a9aeb4"}}],
  ["grandPiano",[146,151,99],["#17181a","#b9955a"],{"pal":{"white":"#f4f3ec","dark":"#101113"}}],
  ["drumKit",[191,140,130],["#8a2a30","#b9bec3"],{"pal":{"skin":"#f1efe6","brass":"#c9a24a","seat":"#232427"}}],
  ["musicStand",[65,57,120],["#26282b","#8f959a"],{"pal":{"dark":"#17181a","white":"#f6f5f0"}}],
  ["microphoneStand",[25,25,150],["#26282b","#a9aeb4"],{"pal":{"dark":"#17181a"}}],
  ["jukebox",[84,68,152],["#7a4326","#c9a45c"],{"pal":{"dark":"#17181a","window":"#2c2730","amber":"#e8a33d","green":"#4f9a6a","red":"#c0392f","white":"#f6f1e0"}}],
  ["chessSet",[45,45,8.6],["#dcc39a","#5a3a28"],{"modeKey":"surface"}],
].map(([template, m, f, before, after]) => [template, f ? { group: "Other", m, f, modeKey: "floor", ...before, template, ...after } : m]));
