/* Catalogue drawings: a jetty and small boats without an engine. */
import { N, model, disc, curve, ref, wheel } from "./home-templates-base.js";
import { lane } from "./home-templates-lane.js";

const { PI, sin, cos, min, max, round } = Math;

export const drawings = () => ({
  /* Sea kayak on the ground: a slender hull with raised ends, a cockpit with a seat, two round hatches and lines on the deck. The bow is to the left. */
  kayak: model((f, b, d, h) => {
    const m = d / 2, Y = h / 0.4, S = curve([[0, 0.012, 0.36, 0.4], [0.05, 0.07, 0.19, 0.37], [0.14, 0.3, 0.06, 0.335], [0.28, 0.72, 0.008, 0.335], [0.42, 0.97, 0, 0.35], [0.54, 1, 0, 0.33], [0.68, 0.85, 0.004, 0.29], [0.82, 0.48, 0.03, 0.28], [0.93, 0.13, 0.12, 0.295], [1, 0.012, 0.29, 0.32]], 2), at = (k) => { const x = max(0, S.findIndex((s) => s[0] >= k) - 1), [p, q] = [S[x], S[x + 1]], v = (k - p[0]) / (q[0] - p[0]); return p.map((a, i) => a + (q[i] - a) * v); };
    const half = (s) => s[1] * m, seam = (s) => s[2] + (s[3] - s[2]) * 0.6, low = (s) => [[-1, seam(s)], [-0.88, s[2] + (s[3] - s[2]) * 0.22], [-0.4, s[2]], [0.4, s[2]], [0.88, s[2] + (s[3] - s[2]) * 0.22], [1, seam(s)]], up = (s) => [[1, seam(s)], [0.6, s[3] - (s[3] - s[2]) * 0.1], [0, s[3]], [-0.6, s[3] - (s[3] - s[2]) * 0.1], [-1, seam(s)]], pt = (s, [x, y]) => [s[0] * b, m + x * half(s), y * Y];
    for (const [c, l] of [["b", low], ["a", up]]) f.sheet(c, S.slice(1).flatMap((s, k) => { const [p, q] = [l(S[k]), l(s)]; return N(p.length - 1, (j) => [pt(S[k], p[j]), pt(S[k], p[j + 1]), pt(s, q[j + 1]), pt(s, q[j])]); }), [0]);
    const top = (k, x = 0) => { const s = at(k); return (s[3] - (s[3] - s[2]) * 0.1 * min(1, Math.abs(x) / 0.6)) * Y; }, C = 0.5, L = 0.42 / b, oval = (r, e) => N(20, (k) => { const g = PI * k / 10, u = C + L * r * cos(g); return [u * b, m + 0.21 * d / 0.6 * r * sin(g), top(u, 0.5) + e]; }); f.sheet("dark", [oval(1, 0.012)], [0]); f.pipe("dark", oval(1, 0.02), 0.014, 5, true); f.plump("dark", (C + L * 0.45) * b, (C + L * 0.62) * b, m - 0.13, m + 0.13, top(C) - 0.05, min(h, top(C) + 0.055), 0.015);
    for (const k of [0.27, 0.74]) { const s = at(k), r = min(0.12, half(s) * 0.72), y = s[3] * Y; f.rings("dark", [[k * b, m, r, r, y - 0.02], [k * b, m, r, r, min(h, y + 0.012)], [k * b, m, r * 0.8, r * 0.8, min(h, y + 0.018)]], 14); }
    const cord = (l) => f.pipe("line", l.map(([k, x]) => [k * b, m + x * half(at(k)), top(k, x) + 0.004]), 0.004, 4); cord([[0.33, -0.55], [0.38, 0.5]]); cord([[0.33, 0.55], [0.38, -0.5]]); cord([[0.63, -0.5], [0.68, 0.5]]); cord([[0.63, 0.5], [0.68, -0.5]]); for (const e of [-1, 1]) cord([[0.1, e * 0.6], [0.2, e * 0.72], [0.33, e * 0.72]]); for (const k of [0.035, 0.965]) f.pipe("line", [[k * b, m - 0.04, top(k) - 0.005], [k * b, m + 0.04, top(k) - 0.005]], 0.009, 5);
  }),
  /* Open canoe: two raised ends, two seats, a yoke in the middle and a rail along the edge. */
  /* Small sailing dinghy: a hull that is cut off at both ends, a thwart, a daggerboard case, a mast, and a sail held out by a sprit and a boom. */
  sailingDinghy: model((f, b, d, h) => {
    const m = d / 2, H = h * .165, n = 8, sec = (k) => { const w = m * (.52 + .48 * sin(PI * min(1, .12 + k * .72)) ** .8), low = H * (.42 * max(0, 1 - k / .45) ** 2 + .12 * max(0, k - .6) / .4); return [[-w, H], [-w * .84, low + H * .12], [-w * .5, low], [w * .5, low], [w * .84, low + H * .12], [w, H]].map(([z, y]) => [k * b, m + z, y]); }, S = N(n + 1, (i) => sec(i / n));
    const wide = max(...S.map((s) => s[5][1] - m)), Z = (p) => [p[0], m + (p[1] - m) * m / wide, p[2]], P = S.map((s) => s.map(Z)), inner = P.map((s) => s.map(([u, w, y]) => [min(b - .02, max(.02, u)), m + (w - m) * .955, min(H, y + .018)]));
    for (const [c, Q] of [["a", P], ["in", inner]]) f.sheet(c, [...N(n, (i) => i).flatMap((i) => N(5, (j) => [Q[i][j], Q[i][j + 1], Q[i + 1][j + 1], Q[i + 1][j]])), Q[0], Q[n]]);
    for (const e of [0, 5]) f.pipe("wood", P.map((s) => [min(b - .012, max(.012, s[e][0])), m + (s[e][1] - m) * (1 - .014 / m), H - .012]), .012, 5);
    const at = (k) => (P[round(k * n)][5][1] - m) * .93, u = b * .27, top = h - .01; f.box("wood", u - .09, u + .09, m - at(.25), m + at(.25), H * .84, H * .9); f.box("wood", b * .5 - .11, b * .5 + .11, m - at(.5), m + at(.5), H * .62, H * .68); f.box("wood", b * .34, b * .5, m - .02, m + .02, H * .2, H * .86);
    f.rings("spar", [[u, m, .022, .022, H * .15], [u, m, .02, .02, h]], 8); const y = h * .32, L = b * .7, out = d * .16, p = (s, q) => [u + .03 + (L - .03) * s * (1 - .12 * q), m + out * s + d * .05 * sin(PI * s) * (1 - .4 * q), y + (top - y) * q * (.86 + .14 * (1 - s)) + .1 * s * q];
    f.sheet("b", N(5, (i) => i / 5).flatMap((s) => N(4, (j) => j / 4).map((q) => [p(s, q), p(s + .2, q), p(s + .2, q + .25), p(s, q + .25)]))); f.pipe("spar", [[u, m, y - .02], [u + L, m + out, y - .02]], .016, 6); const tip = p(1, 1); f.pipe("spar", [[u, m + .034, y + .25], [tip[0], tip[1] + .02, tip[2]]], .012, 5);
  }),
  canoe: model((f, b, d, h) => {
    const m = d / 2, Y = h / 0.546, n = 14, M = 5, sec = (k) => { const x = 2 * k - 1, a = Math.abs(x), wide = max(0.012, (1 - a ** 2.3) ** 0.9), y1 = 0.02 * a + 0.16 * max(0, a - 0.86) / 0.14 * a, y2 = 0.343 + 0.203 * a ** 3.2, keel = a > 0.99 ? y1 + 0.02 : y1; return { u: k * b, wide, y1: keel - 0.02 * a, y2 }; }, K = N(n + 1, (i) => 0.5 - 0.5 * cos(PI * i / n)), pt = (s, j) => { const g = j / M, x = Math.abs(g) < 1e-9 ? 0 : Math.sign(g) * min(1, Math.abs(g) ** 0.45 * 1.0), v = Math.abs(g) ** 2.2; return [s.u, m + x * s.wide * (m - 0.012), (s.y1 + (s.y2 - s.y1) * v) * Y]; };
    f.sheet("a", K.slice(1).flatMap((k, i) => { const [s, t] = [sec(K[i]), sec(k)]; return N(2 * M, (j) => j - M).map((j) => [pt(s, j), pt(s, j + 1), pt(t, j + 1), pt(t, j)]); }), [0]);
    for (const e of [-1, 1]) f.pipe("b", K.map((k) => { const s = sec(k); return [min(b - 0.004, max(0.004, s.u)), m + e * (s.wide * (m - 0.012)), min(h - 0.012, s.y2 * Y - 0.004)]; }), 0.012, 5); const w = (k) => sec(k).wide * (m - 0.012), y = (k) => sec(k).y2 * Y;
    for (const [k, l] of [[0.24, 0.24], [0.76, 0.22]]) { const v = w(k) * 0.93; for (const e of [-1, 1]) f.box("b", k * b + e * l / 2 - 0.015, k * b + e * l / 2 + 0.015, m - v, m + v, y(k) - 0.09, y(k) - 0.065); f.box("seat", k * b - l / 2, k * b + l / 2, m - v * 0.72, m + v * 0.72, y(k) - 0.068, y(k) - 0.058); }
    f.loft("b", [0, 0.022].map((o) => [[0.5, -1], [0.515, -0.4], [0.525, 0], [0.515, 0.4], [0.5, 1], [0.488, 1], [0.488, 0.4], [0.5, 0], [0.488, -0.4], [0.488, -1]].map(([k, x]) => [k * b, m + x * w(0.5) * 0.97, y(0.5) - 0.04 + o]))); f.box("b", 0.63 * b, 0.63 * b + 0.05, m - w(0.63) * 0.95, m + w(0.63) * 0.95, y(0.63) - 0.04, y(0.63) - 0.018);
    for (const e of [0, 1]) { const k = (v) => (e ? 1 - v : v) * b; f.sheet("b", [[[k(0.002), m, h - 0.004], [k(0.06), m - w(0.06), y(0.06)], [k(0.06), m + w(0.06), y(0.06)]]], [0, 1]); }
  }),
  /* Floating jetty: boards along its length on a frame with floats, and iron rings to tie a boat to. */
  jetty: model((f, b, d, h) => {
    const n = min(40, max(4, round(b / 0.125))), s = b / n, y = h - 0.028, g = 0.045; for (const k of N(n, (k) => k * s)) f.box("a", k + 0.004, k + s - 0.004, 0, d, y, h); for (const u of [0.01, b - g - 0.01]) f.box("b", u, u + g, 0.01, d - 0.01, y - 0.145, y); const c = max(2, round(d / 1.2)); for (const k of N(c + 1, (k) => 0.012 + k * (d - 0.07) / c)) f.box("b", g, b - g, k, k + g, y - 0.145, y);
    const p = min(6, max(2, round(d / 2))), l = d / p; for (const k of N(p, (k) => k * l)) for (const u of [0.1, b - 0.1 - min(0.55, b * 0.32)]) f.soft("float", u, u + min(0.55, b * 0.32), k + l * 0.1, k + l * 0.9, 0, y - 0.1, 0.05);
    for (const u of [0.09, b - 0.09]) for (const w of [0.35, d - 0.35]) { f.box("metal", u - 0.035, u + 0.035, w - 0.05, w + 0.05, h - 0.004, h + 0.003); f.pipe("metal", N(10, (k) => [u + 0.05 * cos(PI * k / 5), w + 0.05 * sin(PI * k / 5), h + 0.009]), 0.006, 4, true); }
  }),
  /* Surfboard put down the way it should be, on its deck: the bottom and the fin are up. The nose is to the left. */
  surfboard: model((f, b, d, h) => {
    const m = d / 2, T = h * 0.3, S = curve([[0, 0.02, 0, 0.12], [0.03, 0.34, 0.02, 0.4], [0.12, 0.7, 0.16, 0.75], [0.3, 0.95, 0.3, 1], [0.48, 1, 0.32, 1], [0.7, 0.92, 0.28, 1], [0.88, 0.7, 0.14, 0.84], [0.97, 0.46, 0.03, 0.55], [1, 0.32, 0, 0.42]], 2);
    f.loft("a", S.map(([k, w, y1, y2]) => [[-1, 0.55], [-0.8, 0.12], [0, 0], [0.8, 0.12], [1, 0.55], [0.86, 0.94], [0, 1], [-0.86, 0.94]].map(([x, v]) => [k * b, m + x * w * m, (y1 + (y2 - y1) * v) * T])));
    const top = (s, x) => [s[0] * b, m + x, s[3] * T + 0.003]; f.sheet("line", S.slice(1).map((s, k) => [top(S[k], -0.004), top(S[k], 0.004), top(s, 0.004), top(s, -0.004)]), [0]); for (const [p, q] of [[4, 5], [6, 7]]) { const [s, r] = [S[p], S[q]]; f.sheet("b", [[top(s, -s[1] * m * 0.84), top(s, s[1] * m * 0.84), top(r, r[1] * m * 0.84), top(r, -r[1] * m * 0.84)]], [0]); }
    const fin = [[0, 0.28], [0.03, 0.62], [0.085, 0.9], [0.15, 1], [0.13, 0.78], [0.135, 0.5], [0.15, 0.26]]; f.loft("b", [-0.005, 0.005].map((x) => fin.map(([u, y]) => [b * 0.86 + u, m + x, y * h])));
  }),
  /* Water scooter for three: a hull with a step at the back, a nose with a hood, a long seat and handlebars. The bow is to the left. */
  waterScooter: model((f, b, d, h) => {
    const t = lane(f, b, d, h, [3.05, 1.18, 1.045]); f.loft("b", [[0, 0.03, 0.42, 0.52], [0.2, 0.22, 0.2, 0.52], [0.6, 0.46, 0.05, 0.5], [1.2, 0.57, 0, 0.47], [2.3, 0.59, 0, 0.45], [3.02, 0.55, 0.04, 0.44]].map(([u, w, y1, y2]) => [[-w, y2], [-w, y1 + (y2 - y1) * 0.6], [-w * 0.55, y1 + (y2 - y1) * 0.24], [0, y1], [w * 0.55, y1 + (y2 - y1) * 0.24], [w, y1 + (y2 - y1) * 0.6], [w, y2]].map(([x, y]) => t.P(u, x, y))));
    t.hull("trim", [[0.03, 0.05, 0.46, 0.56], [0.2, 0.25, 0.45, 0.56], [0.6, 0.49, 0.43, 0.54], [1.2, 0.59, 0.41, 0.51], [2.3, 0.59, 0.39, 0.49], [3.04, 0.56, 0.38, 0.47]], 0, 0.4); t.hull("a", [[0.12, 0.08, 0.5, 0.6], [0.36, 0.26, 0.48, 0.74], [0.75, 0.36, 0.46, 0.86], [1.05, 0.34, 0.46, 0.92], [1.25, 0.24, 0.46, 0.86], [1.5, 0.19, 0.46, 0.72]]); t.hull("trim", [[0.44, 0.16, 0.74, 0.8], [0.72, 0.2, 0.84, 0.9], [0.96, 0.17, 0.9, 0.955]]);
    t.hull("a", [[1.3, 0.2, 0.44, 0.7], [2, 0.21, 0.44, 0.7], [2.56, 0.2, 0.44, 0.76], [2.62, 0.17, 0.44, 0.72]]); t.hull("seat", [[1.26, 0.1, 0.7, 0.82], [1.45, 0.15, 0.68, 0.8], [1.95, 0.17, 0.68, 0.79], [2.05, 0.17, 0.68, 0.86], [2.52, 0.16, 0.7, 0.87], [2.6, 0.12, 0.72, 0.84]]);
    t.pipe("trim", [[1.02, 0, 0.9], [1.1, 0, 0.99]], 0.04, 6); t.pipe("trim", [[1.24, -0.4, 0.985], [1.1, -0.16, 1.01], [1.1, 0.16, 1.01], [1.24, 0.4, 0.985]], 0.017, 6); t.box("trim", 1.04, 1.14, -0.09, 0.09, 1, 1.045); for (const e of [-1, 1]) { t.pipe("trim", [[0.8, e * 0.33, 0.8], [0.86, e * 0.43, 0.9]], 0.013); t.hull("trim", [[0.8, 0.05, 0.88, 0.97], [0.9, 0.07, 0.87, 0.98]], e * 0.45); t.box("mat", 1.3, 2.95, e * 0.38 - 0.1, e * 0.38 + 0.1, 0.45, 0.5); } t.box("mat", 2.66, 3, -0.45, 0.45, 0.45, 0.485);
    t.pipe("trim", [[2.6, -0.14, 0.74], [2.7, -0.12, 0.84], [2.7, 0.12, 0.84], [2.6, 0.14, 0.74]], 0.014); t.pipe("trim", [[2.98, 0, 0.17], [3.05, 0, 0.17]], [0.08, 0.06], 10);
  }),
  /* Pool ladder: two bent rails that go over the edge, three steps in the water in front and a flange where each rail stands on the deck. */
  poolLadder: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 64, 55, 147), arc = curve([[3, 0], [3, 60], [3, 112], [8, 136], [24, 145], [41, 136], [48, 116], [48, 77]], 3); for (const u of [5, 59]) { R.pipe("a", arc.map(([w, y]) => [u, w, y]), 0.0215, 8); R.ring("a", u, 48, [[5, 77], [5, 78], [3, 80]], 12); R.pipe("b", [[u, 3, 3.6 / h], [u, 9, 3.6 / h]], 0.025, 8); R.pipe("b", [[u, 3, 58], [u, 9, 58]], 0.025, 8); } for (const y of [14, 39, 64]) { R.soft("b", 7, 57, 0, 7.5, y, y + 2.6, 0.008); R.B("a", 5, 59, 2, 4, y - 0.6, y); }
  }),
  /* Robot that cleans a pool: a belt on each side, a brush in front and one behind, a lid you can see through and a handle. */
  poolRobot: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 43, 38, 23), belt = [[4, 0], [34, 0], [37.4, 3], [38, 7], [35, 11.4], [30, 13], [9, 13], [3, 11.4], [0, 7], [0.6, 3]]; for (const [p, q] of [[0.4, 5.4], [37.6, 42.6]]) { R.loft("b", [p, q].map((u) => belt.map(([w, y]) => [u, w, y]))); for (const w of [7, 19, 31]) wheel(f, "wheel", b * (p > 1 ? 42.4 : 0) / 43, b * (p > 1 ? 43 : 0.6) / 43, d * w / 38, h * 6.4 / 23, d * 4.4 / 38, h * 4.4 / 23, 10); }
    f.plump("a", b * 6 / 43, b * 37 / 43, d * 3.4 / 38, d * 34.6 / 38, h * 2.4 / 23, h * 18 / 23, 0.035); R.soft("lid", 11, 32, 9, 29, 17, 19.6, 0.012); for (const w of [2.6, 35.4]) R.pipe("brush", [[6, w, 3.4], [37, w, 3.4]], 0.024, 8); R.pipe("b", [[9, 19, 16.5], [11, 19, 21.6], [32, 19, 21.6], [34, 19, 16.5]], 0.012, 6); R.B("light", 19, 24, 3, 3.6, 10, 11.6);
  }),
  /* Pool pump: a strainer with a clear lid, the pump house with its outlet upwards, and a motor with cooling fins and its control on top. */
  poolPump: model((f, b, d, h) => {
    const w = d / 2, y = h * .46, S = b * .2, R = d * .36; f.box("a", b * .1, b * .52, d * .14, d * .86, 0, h * .06); f.box("a", b * .62, b * .86, d * .2, d * .8, 0, h * .06); f.box("a", b * .68, b * .8, d * .32, d * .68, h * .06, y);
    f.rings("a", [[S, w, R * .8, R * .8, h * .06], [S, w, R, R, h * .2], [S, w, R, R, h * .7]], 20); f.rings("b", [[S, w, R * 1.12, R * 1.12, h * .68], [S, w, R * 1.12, R * 1.12, h * .79]], 20); f.rings("lid", [[S, w, R * .86, R * .86, h * .79], [S, w, R * .7, R * .7, h * .87]], 20); for (const q of [-1, 1]) f.box("b", S - .012, S + .012, min(w + q * R * .7, w + q * R * 1.3), max(w + q * R * .7, w + q * R * 1.3), h * .72, h * .78);
    wheel(f, "a", .02, S, w, h * .5, .032, .032, 14); wheel(f, "b", 0, .03, w, h * .5, .04, .04, 14); wheel(f, "hole", -.002, .01, w, h * .5, .028, .028, 14); wheel(f, "a", S, b * .4, w, y, d * .22, h * .22, 16); wheel(f, "a", b * .38, b * .5, w, y, d * .5, h * .455, 24);
    f.rings("a", [[b * .44, w, .032, .032, y], [b * .44, w, .032, .032, h - .02]], 14); f.rings("b", [[b * .44, w, .04, .04, h - .03], [b * .44, w, .04, .04, h]], 14); f.rings("hole", [[b * .44, w, .028, .028, h - .01], [b * .44, w, .028, .028, h + .002]], 14);
    wheel(f, "b", b * .5, b * .95, w, y, d * .3, h * .29, 20); N(6, (k) => { const u = b * (.55 + .055 * k); wheel(f, "a", u, u + b * .012, w, y, d * .33, h * .32, 16); }); wheel(f, "a", b * .93, b, w, y, d * .32, h * .31, 20); f.soft("b", b * .58, b * .9, d * .25, d * .75, y + h * .26, h * .94, .012); f.sheet("screen", [[[b * .64, d * .3, h * .942], [b * .84, d * .3, h * .942], [b * .84, d * .55, h * .942], [b * .64, d * .55, h * .942]]], [0]);
  }),
});

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  kayak: {"group":"Outdoor","m":[430,60,40],"f":["#d97a2b","#f1efe8"],"modeKey":"floor","pal":{"dark":"#1f2124","line":"#2f3236"},"template":"kayak"},
  canoe: {"group":"Outdoor","m":[480,90,54.6],"f":["#3f6b4f","#a57f55"],"modeKey":"floor","pal":{"seat":"#d9c08f"},"template":"canoe"},
  sailingDinghy: {"group":"Outdoor","m":[236,112,246],"f":["#f2f0ea","#f7f7f4"],"modeKey":"floor","place":"outdoor","template":"sailingDinghy","pal":{"in":"#d9d4c8","spar":"#8b9197","wood":"#a57f55"}},
  jetty: {"group":"Outdoor","m":[250,600,50],"f":["#b59a6a","#8a6a48"],"modeKey":"floor","pal":{"float":"#3f4347","metal":"#a9afb4"},"template":"jetty"},
  surfboard: {"group":"Outdoor","m":[274.3,58.4,27],"f":["#f1efe8","#3f7fa8"],"modeKey":"floor","pal":{"line":"#a57f55"},"template":"surfboard"},
  waterScooter: {"group":"Outdoor","m":[305,118,104.5],"f":["#e8ebec","#2f6f9c"],"modeKey":"floor","pal":{"trim":"#1f2124","seat":"#2f3236","mat":"#4a4d52"},"template":"waterScooter"},
  poolLadder: {"group":"Outdoor","m":[64,55,147],"f":["#c3c7cb","#e6e8e9"],"modeKey":"floor","template":"poolLadder"},
  poolRobot: {"linking":["vacuum","binary_sensor","sensor"],"group":"Outdoor","m":[43,38,23],"f":["#e9ecee","#2f6f9c"],"modeKey":"floor","pal":{"wheel":"#1d1e20","lid":"#4a4d52","brush":"#8fb0bf","light":"#6fbf73"},"template":"poolRobot"},
  poolPump: {"linking":["sensor","binary_sensor"],"group":"Outdoor","m":[63.3,27,29.7],"f":["#2b2e32","#4a5058"],"modeKey":"floor","pal":{"lid":"#b9cdd4","hole":"#121315","screen":"#7fa8bf"},"template":"poolPump"},
};
