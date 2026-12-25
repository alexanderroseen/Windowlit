/* Catalogue drawings: gym. */
import { N, model, ref, disc, wheel } from "./home-templates-base.js";

const { PI, sin, cos, min, max, round } = Math;

export const drawings = () => ({
  /* Large wall mirror that stands on a rail, with thin edge strips. */
  railMirror: model((f, b, d, h) => {
    const r = min(0.055, h * 0.08), e = 0.012; f.box("a", 0, b, 0, d, 0, r); f.box("b", e, b - e, d * 0.6, d - 0.002, r, h - e);
    for (const u of [0, b - e]) f.box("edge", u, u + e, d * 0.45, d, r, h); f.box("edge", e, b - e, d * 0.45, d, h - e, h);
  }),
  /* Rubber floor for a gym: large tiles with a visible joint. */
  rubberTiles: model((f, b, d, h) => {
    const n = max(1, min(12, round(b))), m = max(1, min(8, round(d))), g = 0.003;
    f.box("b", 0, b, 0, d, 0, h * 0.6); for (const i of N(n, (i) => i)) for (const k of N(m, (k) => k)) f.box("a", b * i / n + (i ? g : 0), b * (i + 1) / n - (i < n - 1 ? g : 0), d * k / m + (k ? g : 0), d * (k + 1) / m - (k < m - 1 ? g : 0), h * 0.6, h);
  }),
  /* Training board on the wall with hooks, resistance bands and handles. */
  resistanceBandBoard: model((f, b, d, h) => {
    const w = d * 0.5, n = max(2, round(b / 0.18)), y = h * 0.86; f.box("a", 0, b, w, d, 0, h); const rope = (c, u, low) => f.pipe(c, [[u - 0.025, w * 0.6, y], [u - 0.025, w * 0.6, low + 0.02], [u, w * 0.6, low], [u + 0.025, w * 0.6, low + 0.02], [u + 0.025, w * 0.6, y]], 0.011, 5);
    for (const k of N(n, (k) => k)) { const u = (k + 0.5) * b / n; f.box("b", u - 0.006, u + 0.006, 0, w, y, y + 0.012); if (k % 3 === 1) { wheel(f, "b", u - 0.06, u + 0.06, w * 0.5, h * 0.47, min(0.014, w * 0.5), 0.014, 8); f.box("dark", u - 0.006, u + 0.006, w * 0.35, w * 0.65, h * 0.49, y); } else rope(k % 6 === 3 || k % 6 === 5 ? "dark" : "rope", u, h * (k % 6 === 3 || k % 6 === 5 ? 0.17 : 0.27)); }
  }),
  /* Strength rack with a loaded bar, a bench in front, a weight stack and spare plates at the back. */
  rackWithBench: model((f, b, d, h) => {
    const { B, P } = ref(f, b, d, h, 220, 175, 219.5), pole = (u, w, y1, y2, r) => f.rings("b", [y1, y2].map((y) => { const q = P(u, w, y); return [q[0], q[1], r, r, q[2]]; }), 8), disk = (c, u1, u2, w, y, r) => { const [a, v, z] = P(u1, w, y), e = P(u2, w, y)[0]; wheel(f, c, a, e, v, z, r * d / 1.75, r * h / 2.195, 18); };
    for (const u of [47, 165.5]) { B("a", u, u + 7.5, 52.5, 60, 0, 219.5); B("a", u, u + 7.5, 167.5, 175, 0, 219.5); B("a", u, u + 7.5, 15, 167.5, 0, 7.5); B("a", u, u + 7.5, 60, 167.5, 212, 219.5); B("a", u + 1, u + 6.5, 15, 52.5, 66.5, 73.5); B("a", u, u + 7.5, 45, 53, 139.5, 143); }
    for (const w of [52.5, 167.5]) B("a", 54.5, 165.5, w, w + 7.5, 212, 219.5); B("a", 54.5, 165.5, 167.5, 175, 0, 7.5); B("stack", 100, 120, 155, 173, 5, 99.5); for (const k of N(11, (k) => 13 + 8 * k)) B("line", 99.9, 120.1, 154.9, 173.1, k, k + 0.4); for (const u of [103, 117]) pole(u, 164, 99.5, 212, 0.009);
    disk("b", 0, 220, 48, 144.5, 0.014); for (const [u1, u2, w, y] of [[34, 40, 48, 144.5], [180, 186, 48, 144.5], [30, 46, 145, 36.5], [174, 190, 145, 36.5]]) disk("plate", u1, u2, w, y, 0.225);
    B("pad", 96, 124, 0, 43.5, 32.5, 40.5); B("pad", 96, 124, 46.5, 133, 32.5, 40.5); B("a", 107, 113, 10, 123, 24.5, 32.5); for (const w of [12, 115]) { B("a", 107, 113, w, w + 6, 5, 24.5); B("a", 85, 135, w, w + 6, 0, 5); }
  }),
  /* Seated leg machine: a padded seat and back on a frame, two foot rollers and a pin for plates. */
  seatedLegMachine: model((f, b, d, h) => {
    const { B, P } = ref(f, b, d, h, 85, 107, 96.5), roll = (c, u1, u2, w, y, q) => { const [a, v, z] = P(u1, w, y); wheel(f, c, a, P(u2, w, y)[0], v, z, q * d / 1.07, q * h / 0.965, 12); }; B("a", 37, 43, 0, 107, 0, 6); for (const w of [10, 95]) { B("a", 0, 37, w, w + 6, 0, 5); B("a", 43, 80, w, w + 6, 0, 5); } B("a", 37, 43, 28, 34, 6, 40.5); B("a", 37, 43, 85, 91, 6, 69.5);
    B("b", 23, 57, 22, 81, 40.5, 48.5); f.loft("b", [24, 56].map((u) => [P(u, 79, 48.5), P(u, 88, 48.5), P(u, 101, 95), P(u, 92, 96.5)])); roll("b", 15, 65, 8, 16.5, 0.055); roll("b", 15, 65, 20, 36.5, 0.055); roll("metal", 43, 85, 25, 24.5, 0.024); B("a", 38, 42, 6, 24, 15, 38);
  }),
  /* Treadmill seen from behind: a long belt, a motor cover, leaning posts with handrails and a tilted panel. */
  leaningTreadmill: model((f, b, d, h) => {
    const { B, P } = ref(f, b, d, h, 77, 183, 126.5); B("a", 0.5, 76.5, 0, 183, 0, 10.5); B("belt", 12.5, 64.5, 3, 143, 10.5, 11); f.loft("b", [6.5, 70.5].map((u) => [P(u, 143, 10.5), P(u, 178, 10.5), P(u, 178, 14), P(u, 150, 19.5), P(u, 143, 18)]));
    for (const u of [0, 70]) { f.loft("b", [u, u + 7].map((v) => [P(v, 166, 6), P(v, 174.4, 6), P(v, 165, 62), P(v, 150, 113.4), P(v, 143.6, 112), P(v, 157, 60)])); B("a", u + 1.7, u + 5.3, 111, 149, 105.5, 110.5); }
    f.loft("panel", [0.5, 76.5].map((u) => [P(u, 137, 107), P(u, 141, 105.5), P(u, 164, 125), P(u, 160, 126.5)]));
  }),
  /* Training bench with a long and a short pad with piping, on two feet. */
  /* Cable machine: two towers with weights behind a cover, a rail each where the pulley slides, a beam with bars for pull-ups and two handles. */
  cableMachine: model((f, b, d, h) => {
    const t = .07, q = min(.2, b * .13), w = d * .62; f.box("a", 0, b, d - t, d, 0, t); f.box("a", q, b - q, d - t, d, h - t, h);
    for (const e of [0, 1]) {
      const g = (v) => (e ? b - v : v), box = (c, u1, u2, ...r) => f.box(c, min(g(u1), g(u2)), max(g(u1), g(u2)), ...r); box("a", 0, t, 0, d - t, 0, t); box("a", 0, q, w, d - t, 0, .1); for (const v of [w, d - t]) box("a", 0, q, v, v + t, .1, h - (v > w ? 0 : t)); box("a", 0, q, w, d, h - t, h - .001);
      box("stack", q * .2, q * .8, w + t + .02, d - t - .02, .12, h * .42); N(9, (k) => box("line", q * .2 - .002, q * .8 + .002, w + t + .018, d - t - .018, .15 + k * (h * .42 - .17) / 9, .156 + k * (h * .42 - .17) / 9)); f.pipe("b", [[g(q * .5), (w + d) / 2, h * .42], [g(q * .5), (w + d) / 2, h - t]], .012, 6);
      const p = w - .09; f.pipe("b", [[g(q * .5), p, t * .4], [g(q * .5), p, h * .93]], .022, 10); box("a", q * .5 - .02, q * .5 + .02, p, w, h * .9, h * .93); box("a", q * .5 - .02, q * .5 + .02, p, w, .1, .14);
      const y = h * (e ? .72 : .46); box("a", q * .5 - .035, q * .5 + .035, p - .05, p + .04, y - .06, y + .06); f.pipe("stack", [[g(q * .5 + .01), p - .1, y - .045], [g(q * .5 + .01), p - .1, y + .045]], .04, 10); f.pipe("line", [[g(q * .5 + .01), p - .13, y], [g(q * .5 + .03), p - .16, y - .16]], .005, 5); f.pipe("stack", [[g(q * .5 - .03), p - .16, y - .2], [g(q * .5 + .09), p - .16, y - .2]], .014, 8); f.sheet("line", [[[g(q * .5 - .03), p - .16, y - .2], [g(q * .5 + .09), p - .16, y - .2], [g(q * .5 + .03), p - .16, y - .15]]]);
    }
    for (const u of [b * .32, b * .68]) f.pipe("b", [[u, d - t, h - t * .5], [u, d - t - .28, h - t * .5 - .02]], .016, 8);
  }),
  twoPadBench: model((f, b, d, h) => {
    const { B } = ref(f, b, d, h, 126, 50, 40.8); for (const [p, q] of [[0, 84.5], [87.5, 126]]) { B("a", p, q, 9, 41, 32.5, 40.5); for (const w of [9, 40]) B("piping", p, q, w, w + 1, 40.5, 40.8); for (const u of [p, q - 1]) B("piping", u, u + 1, 10, 40, 40.5, 40.8); } B("b", 10, 116, 22, 28, 24.5, 32.5); for (const u of [12, 108]) { B("b", u, u + 6, 22, 28, 5, 24.5); B("b", u, u + 6, 0, 50, 0, 5); }
  }),
  /* Two wooden rings hanging in straps with buckles. The height covers rings and straps. */
  hangingRings: model((f, b, d, h) => {
    const R = d / 2 - 0.012, t = min(0.03, b * 0.05), n = 20; for (const u of [t, b - t]) { f.pipe("a", N(n, (k) => [u, d / 2 + R * cos(2 * PI * k / n), d / 2 + R * sin(2 * PI * k / n)]), 0.012, 6, true); f.box("b", u - t / 2, u + t / 2, d / 2 - 0.002, d / 2 + 0.002, d * 0.91, h); f.box("b", u - t, u + t, d / 2 - 0.02, d / 2 + 0.02, d + (h - d) * 0.05, d + (h - d) * 0.32); }
  }),
  /* Low stand with a pair of dumbbells on top. */
  dumbbellStand: model((f, b, d, h) => {
    const { B, P } = ref(f, b, d, h, 75, 44, 73.5), disk = (c, u, w1, w2, y, q, m) => { const [a, v, z] = P(u, w1, y), e = P(u, w2, y)[1]; f.loft(c, [v, e].map((w) => N(m, (k) => [a + q * b / 0.75 * cos(2 * PI * k / m), w, z + q * h / 0.735 * sin(2 * PI * k / m)]))); }; for (const u of [8, 62]) { B("a", u, u + 5, 0, 44, 0, 5); B("a", u, u + 5, 19, 25, 5, 49.5); } B("a", 0, 75, 8, 36, 49.5, 53.5);
    for (const u of [17, 58]) { disk("metal", u, 0, 44, 63.5, 0.017, 8); for (const w of [0, 30]) disk("b", u, w + 0.2, w + 13.8, 63.5, 0.1, 16); }
  }),
  /* Weight plates of three sizes on pins on the wall. */
  wallPlateHolder: model((f, b, d, h) => { const D = [[0.16, 0.5], [0.555, 0.42], [0.916, 0.263]]; for (const [y, q] of D) { disc(f, "a", b / 2, 0, d * 0.56, y * h, q * b, 20); disc(f, "b", b / 2, d * 0.56, d, y * h, b * 0.065, 10); } }),
  /* Exercise machine under a fabric cover. */
  coveredMachine: model((f, b, d, h) => {
    const n = 9, side = (q, y, e) => { const c = [[0, 0], [1, 0], [1, 1], [0, 1]], i = (1 - q) / 2; return c.flatMap(([u1, w1], k) => { const [u2, w2] = c[(k + 1) % 4]; return N(n, (j) => { const t = j / n, o = j % 2 ? e : 0, u = u1 + (u2 - u1) * t, w = w1 + (w2 - w1) * t; return [i * b + (1 - 2 * i) * b * u + (u2 === u1 ? (u ? -o : o) : 0), i * d + (1 - 2 * i) * d * w + (w2 === w1 ? (w ? -o : o) : 0), y]; }); }); };
    f.loft("a", [side(1, 0, 0.045), side(0.985, h * 0.5, 0.025), side(0.95, h * 0.97, 0.004), side(0.93, h, 0)]); f.sheet("b", [[[b * 0.04, d * 0.04, h - 0.002], [b * 0.96, d * 0.04, h - 0.002], [b * 0.96, d * 0.96, h - 0.002], [b * 0.04, d * 0.96, h - 0.002]].map(([u, w]) => [u, w, h + 0.0005])], [0]);
  }),
  /* Exercise bike seen from the side, the handlebar to the left: a heavy flywheel, a frame on two crossbars, a saddle and pedals. */
  exerciseBike: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 124, 54, 132), c = 27, wheelAt = (col, u, y, w, r, s, n = 22) => R.loft(col, [w - s, w + s].map((q) => N(n, (k) => [u + r * cos(2 * PI * k / n), q, y + r * sin(2 * PI * k / n)]))), tube = (p, r, n = 8, col = "a") => R.pipe(col, p, r, n);
    for (const u of [10, 119]) { R.soft("a", u - 4, u + 4, 0, 54, 2, 8, 0.015); for (const w of [5, 49]) R.B("dark", u - 3, u + 3, w - 4, w + 4, 0, 2.4); } tube([[10, c, 8], [58, c, 14], [119, c, 8]], 0.035); wheelAt("b", 32, 38, c, 24, 2.4, 28); wheelAt("a", 32, 38, c, 6, 4.6, 14);
    for (const w of [c - 6, c + 6]) tube([[14, w, 9], [32, w, 38], [62, w, 42]], 0.014, 6); tube([[30, c, 62], [26, c, 90], [24, c, 112]], [0.034, 0.03, 0.022]); tube([[31, c, 62], [60, c, 42]], 0.03); tube([[60, c, 14], [60, c, 42], [84, c, 78], [89, c, 92]], [0.03, 0.036, 0.032, 0.02]); tube([[60, c, 42], [84, c, 42], [112, c, 10]], 0.026);
    R.loft("a", [c - 4.4, c - 3.2].map((w) => [...N(8, (k) => [32 + 11 * cos(PI / 2 + PI * k / 7), w, 38 + 11 * sin(PI / 2 + PI * k / 7)]), ...N(8, (k) => [64 + 10 * cos(-PI / 2 + PI * k / 7), w, 42 + 10 * sin(-PI / 2 + PI * k / 7)])])); wheelAt("b", 64, 42, c - 4.6, 4, 0.8, 14);
    for (const [s, u, y] of [[-1, 74, 28], [1, 54, 56]]) { tube([[64, c + s * 7, 42], [u, c + s * 8, y]], 0.012, 6, "b"); R.B("dark", u - 5, u + 5, c + s * 9, c + s * 9 + 8.5 * (s > 0 ? 1 : 0) + (s < 0 ? 0 : 0) + 0.01, y - 1.4, y + 1.4); if (s < 0) R.B("dark", u - 5, u + 5, c - 17.5, c - 9, y - 1.4, y + 1.4); }
    R.loft("dark", [[76, 2, 98.4, 96], [84, 3, 99.4, 95.6], [96, 8, 100, 95.4], [104, 11, 101, 96.4], [108, 8, 101, 98]].map(([u, s, y2, y1]) => [[u, c - s, y1], [u, c + s, y1], [u, c + s, y2], [u, c - s, y2]])); tube([[84, c, 93], [98, c, 93]], 0.018, 6);
    R.pipe("dark", [[2, 8, 119], [4, 8, 113], [20, 9, 112], [24, 16, 112], [24, 38, 112], [20, 45, 112], [4, 46, 113], [2, 46, 119]], 0.015, 7); R.loft("dark", [[15, 118], [19, 131.6]].map(([u, y]) => [[u, c - 10, y], [u + 2.4, c - 10, y - 0.6], [u + 2.4, c + 10, y - 0.6], [u, c + 10, y]])); R.loft("screen", [[17.6, 118.6], [21.2, 130.4]].map(([u, y]) => [[u, c - 9, y], [u + 0.5, c - 9, y], [u + 0.5, c + 9, y], [u, c + 9, y]])); tube([[22, c, 111], [18, c, 119]], 0.014, 6);
    tube([[29, c, 70], [29, c, 76]], 0.012, 6, "b"); wheelAt("b", 27, 80, c, 2.4, 2, 10);
  }),
  /* Rowing machine seen from the side, the flywheel to the left: a long rail with a sliding seat, foot plates, a handle on a chain and a screen on an arm. */
  rowingMachine: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 244, 61, 105), c = 30.5, turn = (col, u, y, w1, w2, r, n) => R.loft(col, [w1, w2].map((q) => N(n, (k) => [u + r * cos(2 * PI * k / n), q, y + r * sin(2 * PI * k / n)])));
    turn("a", 28, 36, c - 9, c + 9, 26, 30); turn("dark", 28, 36, c - 9.6, c - 9, 21, 26); turn("dark", 28, 36, c + 9, c + 9.6, 21, 26); for (const r of [16, 11]) { turn("a", 28, 36, c - 9.9, c - 9.5, r, 22); turn("dark", 28, 36, c - 10.1, c - 9.8, r - 1.6, 22); }
    for (const [u, y] of [[18, 16], [48, 18]]) R.pipe("a", [[u, c, y + 4], [u - (u < 30 ? 8 : -4), c, 3]], 0.026, 8); R.B("a", 6, 13, 0, 61, 0, 5); R.B("a", 49, 55, 10, 51, 0, 5);
    R.loft("b", [[52, 30, 23], [240, 33, 27]].map(([u, y2, y1]) => [[u, c - 2.6, y1], [u, c + 2.6, y1], [u, c + 3.4, y2], [u, c - 3.4, y2]])); R.pipe("a", [[228, c, 28], [232, c, 4]], 0.026, 8); R.B("a", 228, 236, 8, 53, 0, 4.4); R.B("dark", 240, 244, c - 4, c + 4, 26, 34);
    R.loft("dark", [[136, 5, 37.6, 36], [146, 14, 39.4, 35.6], [162, 16, 41, 36], [167, 10, 42.6, 38.6]].map(([u, s, y2, y1]) => [[u, c - s, y1], [u, c + s, y1], [u, c + s, y2], [u, c - s, y2]])); R.B("a", 144, 162, c - 6, c + 6, 31.5, 36);
    for (const s of [-1, 1]) { R.loft("dark", [c + s * 5, c + s * 16].map((w) => [[66, w, 24], [68, w, 22], [80, w, 50], [78, w, 51]])); R.B("b", 71, 77, c + s * 10.5 - 6, c + s * 10.5 + 6, 37, 39); }
    R.pipe("dark", [[58, 8, 47], [56, 20, 48], [56, 41, 48], [58, 53, 47]], 0.015, 8); R.pipe("b", [[42, c, 48], [56, c, 48]], 0.004, 4); R.pipe("a", [[40, c, 58], [54, c, 86], [64, c, 96]], 0.018, 8); R.loft("dark", [[60, 91], [68, 105]].map(([u, y]) => [[u, c - 10, y], [u + 3, c - 10, y - 1.4], [u + 3, c + 10, y - 1.4], [u, c + 10, y]])); R.loft("screen", [[64.2, 93], [70, 102.6]].map(([u, y]) => [[u, c - 7, y], [u + 0.7, c - 7, y], [u + 0.7, c + 7, y], [u, c + 7, y]]));
  }),
  /* Inflated ball to sit on or train with: round, with two moulded grooves around it. */
  exerciseBall: model((f, b, d, h) => {
    const at = (v, k = 1) => [b / 2, d / 2, b / 2 * cos(v) * k, d / 2 * cos(v) * k, h / 2 + h / 2 * sin(v)], n = 20;
    f.rings("a", N(11, (k) => at(-PI / 2 + PI * k / 10)).map((q) => q.map((v, k) => (k === 2 || k === 3 ? max(0.004, v) : v))), n);
    for (const v of [-0.32, 0.32]) f.rings("b", [at(v - 0.02, 1.008), at(v + 0.02, 1.008)], n);
  }),
  /* Punching bag that stands on the floor: a wide foot to fill with water or sand, a neck and a padded bag with two bands. */
  punchingBag: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 50, 50, 156), ring = (c, l, n = 20) => R.ring(c, 25, 25, l, n); ring("b", [[24.4, 0], [25, 2], [25, 8], [22.5, 20], [15, 29], [9, 31]]); ring("neck", [[6.5, 31], [6.5, 70]], 12); ring("neck", [[8, 31], [8, 36]], 12); ring("a", [[11, 68], [15.4, 71], [15.4, 151], [13.6, 154.6], [9, 156]]); for (const y of [84, 134]) ring("b", [[15.6, y], [15.6, y + 7]]); R.ring("neck", 40.5, 25, [[2.4, 17], [2.4, 20.6]], 8);
  }),
  /* Yoga mat, spread out: a line along the middle and one across each end. */
  yogaMat: model((f, b, d, h) => {
    const y = h * 0.85, t = 0.006, m = b / 2, L = (p, q, v, w) => f.box("b", p, q, v, w, y, h); f.box("a", 0, b, 0, d, 0, y); L(m - t / 2, m + t / 2, 0.1, d - 0.1); for (const w of [0.1, d - 0.1 - t]) L(0.06, b - 0.06, w, w + t); L(m - 0.12, m + 0.12, d / 2 - t / 2, d / 2 + t / 2);
  }),
  /* Wall bars: two uprights with a bar for every 15 cm, and the one at the top further out. */
  wallBars: model((f, b, d, h) => {
    const s = 0.035, n = max(4, round((h - 0.28) / 0.15)), r = min(0.018, d * 0.17), rung = (y, w) => f.pipe("b", [[s * 0.4, w, y], [b - s * 0.4, w, y]], r, 8); for (const u of [0, b - s]) { f.box("a", u, u + s, d * 0.3, d, 0, h); f.box("a", u, u + s, 0, d * 0.4, h - 0.12, h - 0.02); } N(n, (k) => rung(0.12 + (h - 0.36) * k / (n - 1), d * 0.6)); rung(h - 0.07, d * 0.2); f.box("b", s, b - s, d * 0.86, d, h - 0.02, h); f.box("b", s, b - s, d * 0.86, d, 0.02, 0.06);
  }),
  /* Speed ball on a spring: a heavy round foot, a pole, the spring and the ball at the height of the head. */
  speedBall: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 48, 48, 172), at = (c, l, n) => R.ring(c, 24, 24, l, n); at("b", [[22, 0], [24, 3], [24, 15], [20, 20], [7, 23]], 28); at("b", [[5, 22], [4, 28]], 14); at("metal", [[1.6, 26], [1.6, 128]], 12); for (const k of N(7, (k) => k)) at("dark", [[2.6, 126 + k * 3], [2.6, 128 + k * 3]], 12); at("metal", [[1.4, 126], [1.4, 152]], 10);
    at("a", N(9, (k) => { const v = PI * (0.06 + 0.94 * k / 8) - PI / 2; return [max(0.6, 11 * cos(v)), 160.4 + 11.6 * sin(v)]; }), 18); R.pipe("b", N(18, (k) => [24 + 11.1 * cos(PI * k / 9), 24 - 11.1 * sin(PI * k / 9), 160.4]), 0.003, 4, true);
  }),
});

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  railMirror: {"group":"Fitness","m":[200,5,155],"f":["#50525b","#b9cdd8"],"modeKey":"floor","mount":"wall","up":30,"template":"railMirror","pal":{"edge":"#f6f6f2"}},
  rubberTiles: {"group":"Fitness","m":[300,200,2],"f":["#2a2b30","#17181b"],"modeKey":"floor","template":"rubberTiles"},
  resistanceBandBoard: {"group":"Fitness","m":[110,6,73],"f":["#b98d5e","#8f959c"],"modeKey":"floor","mount":"wall","up":120,"template":"resistanceBandBoard","pal":{"dark":"#8a2a30","rope":"#17181b"}},
  rackWithBench: {"group":"Fitness","m":[220,175,219.5],"f":["#2f3033","#b9bbbf"],"modeKey":"floor","template":"rackWithBench","pal":{"plate":"#2a2b30","stack":"#141518","line":"#54565c","pad":"#2c2e36"}},
  seatedLegMachine: {"group":"Fitness","m":[85,107,96.5],"f":["#2f3033","#2c2e36"],"modeKey":"floor","template":"seatedLegMachine","pal":{"metal":"#b9bbbf"}},
  hangingRings: {"group":"Fitness","m":[61,26,55.5],"f":["#cfb595","#17181b"],"modeKey":"roof","upDrawn":0,"template":"hangingRings"},
  dumbbellStand: {"group":"Fitness","m":[75,44,73.5],"f":["#2f3033","#2a2b30"],"modeKey":"floor","template":"dumbbellStand","pal":{"metal":"#b9bbbf"}},
  wallPlateHolder: {"group":"Fitness","m":[38,9,119],"f":["#2a2b30","#b9bbbf"],"modeKey":"floor","mount":"wall","up":75,"template":"wallPlateHolder"},
  leaningTreadmill: {"group":"Fitness","m":[77,183,126.5],"f":["#2f3033","#4a4c52"],"modeKey":"floor","template":"leaningTreadmill","pal":{"belt":"#17181b","panel":"#141518"}},
  twoPadBench: {"group":"Fitness","m":[126,50,40.8],"f":["#2c2e36","#2f3033"],"modeKey":"floor","template":"twoPadBench","pal":{"piping":"#f8f7f3"}},
  cableMachine: {"group":"Fitness","m":[158,112,242],"f":["#2a2b30","#8f9499"],"modeKey":"floor","template":"cableMachine","pal":{"stack":"#141518","line":"#54565c"}},
  coveredMachine: {"group":"Fitness","m":[100,88,165],"f":["#3a3d42","#4d5056"],"modeKey":"floor","template":"coveredMachine"},
  exerciseBike: {"group":"Fitness","m":[124,54,132],"f":["#2a2b30","#9aa0a6"],"modeKey":"floor","pal":{"dark":"#17181b","screen":"#3b5568"},"template":"exerciseBike"},
  rowingMachine: {"group":"Fitness","m":[244,61,105],"f":["#2a2b30","#b4b9be"],"modeKey":"floor","pal":{"dark":"#17181b","screen":"#3b5568"},"template":"rowingMachine"},
  exerciseBall: {"group":"Fitness","m":[55,55,55],"f":["#3fa79b","#368f85"],"modeKey":"floor","template":"exerciseBall"},
  punchingBag: {"group":"Fitness","m":[50,50,156],"f":["#b3322f","#232427"],"modeKey":"floor","pal":{"neck":"#4a4d52"},"template":"punchingBag"},
  yogaMat: {"group":"Fitness","m":[61,183,0.6],"f":["#7c6f9c","#5c5078"],"modeKey":"floor","template":"yogaMat"},
  wallBars: {"group":"Fitness","m":[85,11,230],"f":["#d9b98a","#e6cfa6"],"modeKey":"floor","template":"wallBars"},
  speedBall: {"group":"Fitness","m":[48,48,172],"f":["#b3322f","#232427"],"modeKey":"floor","pal":{"metal":"#a9aeb4","dark":"#4a4d52"},"template":"speedBall"},
};
