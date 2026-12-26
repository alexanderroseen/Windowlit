/* Catalogue drawings: what stands about in the garden. */
import { N, curve, model, ref, wheel, disc } from "./home-templates-base.js";
import { squares } from "./bin-name.js";

const { PI, sin, cos, min, max, round } = Math;

export const drawings = () => ({
  /* A long low step along the edge of a deck: boards the long way on a closed base. */
  deckStep: model((f, b, d, h) => { const n = max(1, round(d / .145)), t = min(.028, h * .3), g = d / n; f.box("b", .01, b - .01, .012, d, 0, h - t); for (const k of N(n, (k) => k)) f.box("a", 0, b, k * g + (k ? .003 : 0), (k + 1) * g - (k < n - 1 ? .003 : 0), h - t, h); }),
  /* Edging of cast stones in a row, about a metre each, with a narrow joint between them: around a flower bed, a path or gravel, and as a threshold in front of a garage. */
  gardenEdging: model((f, b, d, h) => { const n = max(1, round(b)), g = min(.006, b / n * .1), t = min(.004, h * .1), s = b / n; if (n > 1) f.box("b", s / 2, b - s / 2, t, d - t, 0, h - t); for (const k of N(n, (k) => k)) f.box("a", k * s + (k ? g / 2 : 0), (k + 1) * s - (k < n - 1 ? g / 2 : 0), 0, d, 0, h); }),
  /* Fitted cover for a round spa: a slightly domed lid and a skirt that falls in folds. */
  roundSpaCover: model((f, b, d, h) => {
    const n = 48, ring = (k, fold, y) => N(n, (i) => { const a = 2 * PI * i / n, q = k - fold * (.5 + .5 * sin(9 * a + 1.3 * sin(4 * a))); return [b / 2 + b / 2 * q * cos(a), d / 2 - d / 2 * q * sin(a), y]; });
    f.loft("a", [ring(1, .035, 0), ring(1, .02, h * .45), ring(1, .006, h * .8), ring(1, 0, h * .84), ring(.985, 0, h * .89), ring(.9, 0, h * .94), ring(.55, 0, h * .985), ring(.15, 0, h)]);
    const [p, q] = [h * .82, h * .84].map((y) => ring(1.004, 0, y)); f.sheet("b", N(n, (i) => [p[i], p[(i + 1) % n], q[(i + 1) % n], q[i]]), [0]);
  }),
  /* Large wheeled bin with four compartments, a flat lid and labels on the front; the letter in its name is on the small label. */
  sortingBin: model((f, b, d, h, _roof, letter) => {
    const { B, P } = ref(f, b, d, h, 82, 106, 110); B("a", 6, 76, 5, 96, 3, 52); B("a", 1, 81, 2, 99, 52, 56); B("a", 2, 80, 3, 98, 56, 102); B("b", 0, 82, 0, 100, 102, 105); B("b", 8, 74, 94, 106, 100, 110); for (const u of [11, 63]) B("b", u, u + 8, 6, 16, 0, 3); for (const u of [0, 78]) wheel(f, "wheel", u * b / 82, (u + 4) * b / 82, d * .849, h * .127, d * .132, h * .124, 14);
    const flat = (c, u1, u2, y1, y2, w) => f.sheet(c, [[P(u1, w, y1), P(u2, w, y1), P(u2, w, y2), P(u1, w, y2)]], [0]); flat("label1", 12, 28, 74, 90, 1.8); flat("label2", 54, 70, 74, 90, 1.8); flat("paper", 12, 28, 70, 74, 1.8); flat("paper", 54, 70, 70, 74, 1.8); flat("paper", 64, 71, 59, 66, 1.8);
    for (const [k, row] of squares(letter)) flat("wheel", 65.7 + k * 1.2, 66.9 + k * 1.2, 63.9 - row * 1.1, 65 - row * 1.1, 1.3);
  }),
  /* Trellis of thin bars between posts, with a few climbing plants. */
  climbingTrellis: model((f, b, d, h) => {
    const p = min(.092, d * .6), m = d / 2, n = max(1, round(b / 2.45)), q = .008, c = max(2, round(b / .445)), r = max(2, round(h / .288)), y1 = h * .03, y2 = h * .967; for (const k of N(n + 1, (k) => k * (b - p) / n)) f.box("a", k, k + p, m - p / 2, m + p / 2, 0, h);
    for (const k of N(c + 1, (k) => .045 + k * (b - .09) / c)) f.box("b", k - q, k + q, m - q, m + q, y1, y2); for (const k of N(r, (k) => (k + 1) * (y2 - y1) / r + y1)) f.box("b", .045, b - .045, m - q, m + q, k - q, k);
    for (const [u, y, s] of [[.05, .38, .07], [.06, .57, .06], [.42, .13, .08], [.66, .65, .14], [.72, .78, .2], [.79, .51, .12], [.85, .72, .18], [.89, .3, .1], [.95, .59, .13], [.755, .2, .08]]) f.box("leaf", max(0, u * b - s), min(b, u * b + s), 0, d, y * h - s * .4 * 2, y * h + s * .8);
  }),
  /* Long low planter with tufts of ornamental grass. */
  grassPlanter: model((f, b, d, h) => {
    const y = h * .18, t = min(.05, d * .2), n = max(2, round(b / .3)); f.box("a", 0, b, 0, t, 0, y); f.box("a", 0, b, d - t, d, 0, y); for (const u of [0, b - t]) f.box("a", u, u + t, t, d - t, 0, y); f.box("soil", t, b - t, t, d - t, 0, y - .02); const leaf = [], plume = [], stem = [];
    N(n, (k) => { const u = .17 + (b - .34) * k / (n - 1), w = d / 2 + (k % 3 - 1) * d * .05; N(12, (j) => { const a = 2 * PI * (j + k * .37) / 12, r = min(d * .42, .13) * (.7 + .3 * sin(j * 5 + k)), z = y - .02 + (h - y) * (.5 + .12 * cos(j * 3 + k)), c = cos(a), s = sin(a); leaf.push([[u - s * .008, w + c * .008, y - .02], [u + s * .008, w - c * .008, y - .02], [u + c * r, w + s * r, z]]); });
      N(6, (j) => { const a = 2 * PI * j / 6 + k, x = u + .05 * cos(a), v = w + min(.045, d * .12) * sin(a), z = h - (h - y) * .09 * ((j * 2 + k) % 4) / 2; stem.push([[u - .002, w, y - .02], [u + .002, w, y - .02], [x, v, z - .1]]); plume.push([[x - .012, v, z - .1], [x, v, z - .2], [x + .012, v, z - .1], [x, v, z]]); }); });
    f.sheet("b", leaf, [0]); f.sheet("b", stem, [0]); f.sheet("plume", plume, [0]);
  }),
  /* Privacy screen of lying slats between two posts. */
  lyingSlatScreen: model((f, b, d, h) => { const t = min(.07, b * .2), n = max(2, round((h - .08) / .065)), s = (h - .08) / n, e = d * .14; for (const u of [0, b - t]) f.box("a", u, u + t, 0, d, 0, h); for (const k of N(n, (k) => .04 + k * s)) f.box("b", t, b - t, e, d - e, k, k + s * .69); }),
  /* Concrete planting box filled with soil. */
  concretePlanter: model((f, b, d, h) => { const t = min(.1, b * .15, d * .15); f.box("a", 0, b, 0, t, 0, h); f.box("a", 0, b, d - t, d, 0, h); f.box("a", 0, t, t, d - t, 0, h); f.box("a", b - t, b, t, d - t, 0, h); f.box("b", t, b - t, t, d - t, h * .7, h - .002); }),
  /* Automatic hose reel on the wall: a round drum under a ribbed half-round hood, a carry handle and a bit of hose. */
  hoseReel: model((f, b, d, h) => {
    const m = d * .46, r = min((h - .05) / 2, d * .45), y = h - .05 - r, q = m / r * .98, W = b - .02, D = (c, u1, u2, k, a0 = 0, a1 = 2 * PI, n = 22) => f.loft(c, [u1, u2].map((u) => N(n, (i) => { const a = a0 + (a1 - a0) * i / (a1 - a0 > 6 ? n : n - 1); return [u, m + r * k * q * cos(a), y + r * k * sin(a)]; })));
    D("a", b / 2 - W * .42, b / 2 + W * .42, .93); D("a", .01, b - .01, .98, -.3, PI + .3); for (const k of [-.3, 0, .3]) D("a", b / 2 + W * (k - .07), b / 2 + W * (k + .07), 1.01, .15, PI - .15, 14); for (const u of [.004, b - .008]) D("b", u, u + .004, .42, 0, 2 * PI, 16);
    f.pipe("a", [[b * .18, m, y + r - .005], [b * .24, m, h - .01], [b * .76, m, h - .01], [b * .82, m, y + r - .005]], .01, 6); f.box("a", b / 2 - .05, b / 2 + .05, d - .016, d, y - r * .7, y + r * .7); f.pipe("b", curve([[b * .62, .02, y - r * .44], [b * .62, .012, max(.03, y - r * .8)], [b * .55, d * .25, .01], [b * .2, m, .01]], 2), .008, 6); f.box("stop", b * .62 - .018, b * .62 + .018, .004, .04, y - r * .44, y - r * .28);
  }),
  /* Garden slide: a wavy chute from a wooden platform with a ladder. The chute goes to the right. */
  gardenSlide: model((f, b, d, h) => {
    const { P, B, pipe } = ref(f, b, d, h, 272, 60, 156), t = 4.5, u1 = 40, u2 = 88, top = 118; for (const u of [u1, u2]) for (const w of [0, 60 - t]) B("b", u, u + t, w, w + t, 0, 156);
    B("b", u1, u2 + t, 0, 60, top - 3, top); for (const w of [0, 60 - 2.5]) { B("b", u1 + t, u2, w, w + 2.5, top - 12, top - 3); B("b", u1 + t, u2, w, w + 2.5, 146, 154); B("b", u1 + t, u2, w, w + 2.5, 128, 135); B("b", u1 + t, u2, w, w + 2.5, 20, 28); } B("b", u2, u2 + 2.5, t, 60 - t, 20, 28);
    for (const w of [6, 50]) f.loft("b", [w, w + 4].map((v) => [P(0, v, 0), P(8, v, 0), P(u1 + 5, v, top - 3), P(u1 - 3, v, top - 3)])); for (const k of N(5, (k) => (k + 1) / 6)) B("b", 1 + 41 * k, 11 + 41 * k, 8, 52, 115 * k - 1.2, 115 * k + 1.2);
    const l = curve([[88, 118.5], [104, 117], [124, 101], [146, 84], [168, 73], [192, 52], [216, 29], [240, 16.5], [271, 14]], 2), H = 11, q = (k, w, y = 0) => P(l[k][0], w, l[k][1] + y), strip = (w1, y1, w2, y2) => l.slice(1).map((_, k) => [q(k, w1, y1), q(k + 1, w1, y1), q(k + 1, w2, y2), q(k, w2, y2)]);
    f.sheet("a", [...strip(13, 0, 47, 0), ...strip(13, 0, 10, H), ...strip(47, 0, 50, H), ...strip(10, H, 6, H - 3), ...strip(50, H, 54, H - 3)], [0]); for (const w of [10, 50]) pipe("a", l.filter((_, k) => k % 2 === 0).map(([u, y]) => [u, w, y + H]), .014, 4);
    B("a", 255, 262, 13, 47, 0, 14); for (const w of [15, 41]) B("b", 164, 168, w, w + 4, 0, 70); B("b", 164, 168, 19, 41, 40, 46); for (const w of [8, 52]) pipe("a", [[92, w, 119], [92, w, 146], [100, w, 150], [112, w, 122]], .014, 5);
  }),
  /* Flagpole with a tilting foot, a knob and a pennant that hangs along the pole when there is no wind. The pole stands in the middle. */
  flagpole: model((f, b, d, h) => {
    const u = b / 2, w = d / 2, k = min(b, d) / .35, y = h - .14, r = (v) => (.0575 + (.025 - .0575) * v / h) * k; f.rings("base", [[u, w, u, w, 0], [u, w, u, w, .05]], 18); f.rings("a", [[u, w, r(0), r(0), .05], [u, w, r(h * .5), r(h * .5), h * .5], [u, w, r(h), r(h), y]], 12);
    f.rings("knob", [[u, w, .02, .02, y], [u, w, .05, .05, y + .03], [u, w, .066, .066, y + .07], [u, w, .05, .05, y + .11], [u, w, .012, .012, h]].map(([a, e, p, q, z]) => [a, e, p * k, q * k, z]), 12);
    for (const s of [-1, 1]) f.box("metal", u + s * .075 * k - .006, u + s * .075 * k + .006, w - .05 * k, w + .05 * k, .05, .62); for (const z of [.18, .52]) f.pipe("metal", [[u - .09 * k, w, z], [u + .09 * k, w, z]], .012, 6);
    const x = u + r(h) + .012; f.pipe("cord", [[u + r(1.2) + .012, w, 1.2], [x, w, y - .03]], .004, 3); f.box("metal", u + r(1.2), u + r(1.2) + .03, w - .012, w + .012, 1.12, 1.28);
    /* The folds of the cloth: narrower and narrower towards the tip. */
    const l = min(2.6, h * .34), n = 9, at = (j, s) => { const v = j / n, z = y - .08 - l * v, g = (b - .004 - x) * (1 - .8 * v) * (j ? 1 - .12 * (j % 2) : .55); return [x + g * s, w + d * .3 * (1 - v * .7) * sin(s * 5.5 + j * .5) * (s > 0 ? 1 : 0), z - s * .12 * (1 - v)]; };
    for (const [c, s1, s2] of [["b", 0, .38], ["a", .38, .62], ["b", .62, 1]]) f.sheet(c, N(n, (j) => N(2, (i) => [s1 + (s2 - s1) * i / 2, s1 + (s2 - s1) * (i + 1) / 2]).map(([p, q]) => [at(j, p), at(j, q), at(j + 1, q), at(j + 1, p)])).flat(), [0]);
  }),
  /* Rotary dryer, unfolded: four arms that point to the sides, and the line in squares between them. */
  rotaryDryer: model((f, b, d, h) => {
    const u = b / 2, w = d / 2, y1 = h * .69, tip = h - .02, A = N(4, (k) => [[1, 0], [0, 1], [-1, 0], [0, -1]][k]), at = (k, v) => [u + A[k][0] * (u - .012) * v, w + A[k][1] * (w - .012) * v, y1 + (tip - y1) * v]; f.rings("a", [[u, w, .0225, .0225, 0], [u, w, .0225, .0225, h * .95]], 10);
    f.rings("b", [[u, w, .045, .045, 0], [u, w, .03, .03, .09]], 10); for (const [y, r] of [[y1 - .05, .05], [h * .46, .042]]) f.rings("b", [[u, w, r, r, y], [u, w, r, r, y + .1]], 10); f.rings("b", [[u, w, .028, .028, h * .95], [u, w, .02, .02, h * .965]], 10); f.pipe("b", [[u + .04, w, h * .5], [u + .14, w, h * .53]], .012, 5);
    N(4, (k) => { f.pipe("a", [at(k, .02), at(k, 1)], .012, 5); f.pipe("a", [[u + A[k][0] * .03, w + A[k][1] * .03, h * .48], at(k, .42)], .009, 5); f.rings("b", [[...at(k, 1).slice(0, 2), .012, .012, tip - .02], [...at(k, 1).slice(0, 2), .012, .012, h]], 6); });
    const n = max(4, round(b / .36)); for (const j of N(n, (j) => .3 + .69 * j / (n - 1))) N(4, (k) => f.pipe("line", [k, (k + 1) % 4].map((i) => { const p = at(i, j); p[2] += .012; return p; }), .005, 3));
  }),
  /* Low retaining wall of blocks in a half bond, with a flat stone on top and every course set back a little. */
  gardenWall: model((f, b, d, h) => {
    const top = min(0.06, h * 0.15), n = max(1, round((h - top) / 0.18)), y = (h - top) / n, m = max(2, round(b / 0.4)), s = b / m, back = (k) => min(0.012 * (n - 1), d * 0.12) * k / max(1, n - 1), g = 0.003;
    for (const k of N(n, (k) => k)) { const at = k % 2 ? [0, ...N(m, (i) => (i + 0.5) * s), b] : N(m + 1, (i) => i * s); f.box("joint", 0.004, b - 0.004, back(k) + 0.022, d - 0.004, k * y, (k + 1) * y); at.slice(1).forEach((u, i) => { const c = (i * 3 + k * 2) % 5 < 2 ? "b" : "a", u1 = at[i] + (i ? g : 0), u2 = u - (u < b - 1e-6 ? g : 0), w = back(k) + 0.008; f.loft(c, [[w - 0.008, 0.012], [w, 0], [d, 0]].map(([v, i2]) => [[u1 + i2, v, k * y + g + i2], [u2 - i2, v, k * y + g + i2], [u2 - i2, v, (k + 1) * y - g - i2], [u1 + i2, v, (k + 1) * y - g - i2]])); }); }
    const c = max(1, round(b / 0.8)); N(c, (k) => f.soft("b", b * k / c + (k ? 0.002 : 0), b * (k + 1) / c - (k < c - 1 ? 0.002 : 0), 0, d, h - top, h, 0.008));
  }),
  /* Irrigation valve: a pipe with a thread at each end, a round bonnet with six screws, a knob to bleed it, and the coil that opens it standing beside with its lever. */
  irrigationValve: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 11.1, 8.4, 11.4), C = [6.3, 4.2], w = 4.2;
    R.roll("a", 0.5, 10.6, w, 2.2, 1.7, 14); for (const [p, q] of [[0.08, 1.8], [9.3, 11.02]]) R.roll("a", p, q, w, 2.2, 2.2, 14); for (const [p, q] of [[0, 0.4], [10.7, 11.1]]) R.roll("hole", p, q, w, 2.2, 1.65, 14);
    R.ring("a", ...C, [[2.6, 0], [3.5, 1.4], [3.7, 3.6]], 18); R.ring("b", ...C, [[3.9, 3.6], [3.9, 4.6], [3.4, 5.4]], 18); R.ring("a", ...C, [[2.9, 5.4], [2.9, 5.6]], 18);
    N(6, (k) => { const a = 2 * PI * (k + 0.5) / 6, u = C[0] + 3.55 * cos(a), v = C[1] + 3.55 * sin(a); R.ring("a", u, v, [[0.62, 2], [0.62, 4.9]], 8); R.ring("screw", u, v, [[0.45, 4.9], [0.3, 5.15]], 8); });
    R.ring("b", 7.6, 4.2, [[0.45, 5.6], [0.45, 6.7]], 8); R.B("b", 6.9, 8.3, 3.9, 4.5, 6.7, 7.3);
    R.ring("a", 2.6, 5.6, [[1.5, 3.4], [1.5, 5.6]], 14); R.ring("b", 2.6, 5.6, [[1.75, 5.6], [1.75, 10]], 8); R.ring("b", 2.6, 5.6, [[2, 10], [2, 11.3]], 8); R.ring("hole", 2.6, 5.6, [[1.2, 11.2], [1.2, 11.4]], 8); R.B("b", 1.9, 3.3, 1.2, 4, 10.3, 11.4);
    R.pipe("hole", [[4.3, 6, 10.8], [5.2, 6.4, 11.1], [5.7, 7, 10], [5.5, 7.6, 8.4]], 0.0012, 5);
  }),
  /* Submersible pump: a steel can on a foot with holes for the water, the outlet and a handle on top, and a float on its cable that starts it. */
  submersiblePump: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 18.5, 17.5, 22.5), C = [7.45, 10.05], s = Math.SQRT1_2, F = [14.6, 3.9];
    R.ring("a", ...C, [[6.7, 0], [7, 0.3], [7, 3.4], [7.3, 3.7], [7.45, 9.6], [7.2, 17], [6.3, 18.6]], 24);
    N(14, (k) => { const a = 2 * PI * k / 14, o = [cos(a), sin(a)], P = (q, y) => [C[0] + 7.04 * o[0] - o[1] * q, C[1] + 7.04 * o[1] + o[0] * q, y]; R.sheet("hole", [[P(-0.4, 0.8), P(0.4, 0.8), P(0.4, 2.7), P(-0.4, 2.7)]], [0, 1]); });
    R.ring("a", 3.1, 10.05, [[2.3, 18], [2.3, 21.4]], 16); R.ring("hole", 3.1, 10.05, [[1.9, 21.3], [1.9, 21.5]], 16);
    R.loft("b", [[4.9, 20.2, 21], [14, 21.7, 22.5]].map(([u, p, q]) => [[u, 9.2, p], [u, 10.9, p], [u, 10.9, q], [u, 9.2, q]])); R.B("b", 12.6, 13.4, 9.6, 10.5, 17, 21.6);
    R.ring("b", 7.6, 7.6, [[1.3, 18.4], [0.8, 20.4]], 10); R.pipe("b", [[7.6, 7.6, 20.3], [8.6, 6.8, 21.7], [11.4, 5.2, 21.8], [14, 4.2, 19], [14.6, 3.9, 11.4]], 0.0042, 6);
    const disk = (c, r, t) => R.loft(c, [-t, t].map((q) => N(20, (k) => { const a = 2 * PI * k / 20, v = r * cos(a); return [F[0] + s * (v + q), F[1] + s * (v - q), 7.7 + r * sin(a)]; }))); disk("b", 3.9, 1.1); disk("float", 3.2, 1.5);
  }),
  /* Upright water tank of plastic: ribs all round, a domed top with a lid, and an outlet near the ground. */
  waterTank: model((f, b, d, h) => {
    const u = b / 2, w = d / 2, y = h * .78, n = min(5, max(3, round(y / .22))), R = (r, v) => [u, w, u * r, w * r, v], L = min(.225, b * .3) / b * 2;
    f.rings("a", [R(.97, 0), R(1, .02), ...N(n, (k) => { const a = .03 + (y - .03) * k / n, s = (y - .03) / n; return [R(1, a + s * .1), R(1, a + s * .62), R(.965, a + s * .72), R(.965, a + s * .92)]; }).flat(), R(1, y), R(.93, y + (h - y) * .35), R(.72, y + (h - y) * .66), R(L * 1.06, y + (h - y) * .8)], 24);
    f.rings("b", [R(L * 1.06, y + (h - y) * .78), R(L * 1.06, h - .03), R(L * .9, h)], 24); disc(f, "b", u, 0, .05, .11, .035, 12); disc(f, "metal", u, -.001, .02, .11, .018, 10);
  }),
});

/* Copied from catalog.json by: node tests/check-catalogue.mjs --write */
export const rows = {
  roundSpaCover: {"group":"Outdoor","m":[186,186,74],"f":["#4a4c52","#2f3033"],"modeKey":"floor","template":"roundSpaCover"},
  lyingSlatScreen: {"group":"Outdoor","m":[324,7,190],"f":["#b88c60","#b88c60"],"modeKey":"floor","template":"lyingSlatScreen"},
  sortingBin: {"group":"Outdoor","m":[82,106,110],"f":["#4a6650","#2f3033"],"modeKey":"floor","template":"sortingBin","pal":{"wheel":"#2a2b30","label1":"#cca87d","label2":"#54a854","paper":"#f2f2ed"}},
  climbingTrellis: {"group":"Outdoor","m":[499,17,240],"f":["#5a4a3a","#6d7075"],"modeKey":"floor","template":"climbingTrellis","pal":{"leaf":"#6b7540"}},
  grassPlanter: {"group":"Outdoor","m":[446,35,90],"f":["#6d7075","#7d8f55"],"modeKey":"floor","template":"grassPlanter","pal":{"soil":"#4a382a","plume":"#c7a97f"}},
  concretePlanter: {"group":"Outdoor","m":[100,40,50],"f":["#a9a69f","#4a3b2e"],"modeKey":"floor","template":"concretePlanter"},
  hoseReel: {"group":"Outdoor","m":[34,20,34],"f":["#2f3033","#4a6650"],"modeKey":"floor","mount":"wall","up":90,"template":"hoseReel","pal":{"stop":"#8a4a4e"}},
  gardenSlide: {"group":"Outdoor","m":[272,60,156],"f":["#2f8f6b","#b88c60"],"modeKey":"floor","template":"gardenSlide"},
  flagpole: {"group":"Outdoor","m":[35,35,800],"f":["#f7f7f4","#2f5fa8"],"modeKey":"floor","pal":{"base":"#9b9c98","knob":"#c9a24a","metal":"#8b9197","cord":"#dcdcd6"},"template":"flagpole"},
  rotaryDryer: {"group":"Outdoor","m":[290,290,192.5],"f":["#b3b9be","#3d4247"],"modeKey":"floor","pal":{"line":"#7fa08a"},"template":"rotaryDryer"},
  gardenWall: {"group":"Outdoor","m":[200,30,60],"f":["#a9a59c","#969289"],"modeKey":"floor","place":"outdoor","pal":{"joint":"#5f5c56"},"template":"gardenWall"},
  deckStep: {"group":"Outdoor","m":[300,30,18],"f":["#b88c60","#7d5d3c"],"modeKey":"floor","place":"outdoor","template":"deckStep"},
  gardenEdging: {"group":"Outdoor","m":[300,10,7],"f":["#aeb1b3","#8b8f92"],"modeKey":"floor","place":"outdoor","template":"gardenEdging"},
  irrigationValve: {"linking":["valve","binary_sensor"],"group":"Other","m":[11.1,8.4,11.4],"f":["#26282a","#33363a"],"modeKey":"floor","pal":{"screw":"#b9bdc1","hole":"#0f1011"},"template":"irrigationValve"},
  submersiblePump: {"linking":["sensor","binary_sensor"],"group":"Other","m":[18.5,17.5,22.5],"f":["#b9bdc1","#2b2e32"],"modeKey":"floor","pal":{"float":"#2f74c8","hole":"#121315"},"template":"submersiblePump"},
  waterTank: {"linking":"sensor","group":"Outdoor","m":[110,110,140],"f":["#3a4047","#22252a"],"modeKey":"floor","pal":{"metal":"#b4b8bc"},"template":"waterTank"},
};
