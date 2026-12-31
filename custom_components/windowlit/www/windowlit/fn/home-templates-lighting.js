/* Catalogue drawings: lamps. */
import { N, model, ref } from "./home-templates-base.js";

const { PI, sin, cos, min, max, round, sqrt } = Math;

export const drawings = () => ({
  featherPendant: model((f, b, d, h, roof) => {
    const u = b / 2, w = d / 2, R = min(b, d) / 2 / 1.05, H = R * 0.7, c = roof - h + H * 1.05, q = (a, v, s) => [u + s * R * cos(v) * cos(a), w - s * R * cos(v) * sin(a), c + s * H * sin(v)], quads = [];
    f.rings("l", [-1.3, -0.7, 0, 0.7, 1.3].map((v) => [u, w, R * 0.78 * cos(v), R * 0.78 * cos(v), c + H * 0.78 * sin(v)]));
    for (const j of N(8, (j) => j)) { const v = -1.25 + 2.5 * j / 7, n = max(7, round(20 * cos(v))), e = 0.62 * PI / n; for (const i of N(n, (i) => i)) { const a = 2 * PI * (i + 0.5 * (j % 2)) / n; quads.push([q(a - e, v + 0.22, 0.8), q(a - e, v - 0.26, 1.05), q(a + e, v - 0.3, 1), q(a + e, v + 0.22, 0.82)]); } }
    f.sheet("a", quads); f.tube("b", [[u, w, c + H * 0.8], [u, w, roof - 0.02]], 0.004, 5); f.rings("b", [[u, w, 0.02, 0.02, roof - 0.07], [u, w, 0.05, 0.05, roof]], 12);
  }),
  /* Baroque table lamp in clear plastic: the shade is see-through, the foot has its own colour. */
  baroqueTableLamp: model((f, b, d, h) => {
    const u = b / 2, w = d / 2, r = min(b, d) / 2, y = (k) => h * k / 0.68, tier = (c, q, y1, y2, n) => f.rings(c, [[u, w, r * q, r * q, y(y1)], [u, w, r * q, r * q, y(y2)]], n);
    tier("b", 0.567, 0, 0.12, 14); tier("b", 0.233, 0.12, 0.38, 10); [1, 0.913, 0.827].forEach((q, k) => tier("glass", q, 0.38 + 0.1 * k, 0.48 + 0.1 * k, 24)); tier("l", 0.2, 0.42, 0.5, 10);
  }),
  /* Wall lamp with a black tube that shines both up and down. */
  upDownWallLamp: model((f, b, d, h) => {
    const u = b / 2, r = min(b, d - 0.03) / 2, tier = (c, q, y1, y2) => f.rings(c, [[u, r, r * q, r * q, h * y1], [u, r, r * q, r * q, h * y2]], 16);
    f.box("b", u - r * 0.85, u + r * 0.85, r * 1.7, d, h * 0.275, h * 0.725); tier("a", 0.95, 0.19, 0.81); tier("a", 1, 0.485, 0.515); tier("a", 1, 0, 0.04); tier("a", 1, 0.96, 1); tier("l", 0.98, 0.04, 0.19); tier("l", 0.98, 0.81, 0.96);
  }),
  /* Wall lamp with a black tube and a clear band at the bottom: shines down. */
  downWallLamp: model((f, b, d, h) => {
    const u = b / 2, r = min(b, d - 0.03) / 2, tier = (c, q, y1, y2) => f.rings(c, [[u, r, r * q, r * q, h * y1], [u, r, r * q, r * q, h * y2]], 16);
    f.box("b", u - r * 0.85, u + r * 0.85, r * 1.7, d, h * 0.19, h * 0.97); tier("a", 0.96, 0, 0.07); tier("l", 1, 0.07, 0.24); tier("a", 0.96, 0.24, 1);
  }),
  /* Six-sided outdoor wall lantern: glass that narrows downwards, a bell-shaped roof with a finial and a cup below. */
  sixSidedWallLantern: model((f, b, d, h) => {
    const at = (q, y) => [b / 2, d / 2, q * b / 2, q * d / 1.732, y * h], body = (c, l) => f.rings(c, l.map((q) => at(...q)), 6), corner = (k, q, y) => [b / 2 + q * b / 2 * cos(PI * k / 3), d / 2 - q * d / 1.732 * sin(PI * k / 3), y * h];
    body("a", [[0.2, 0], [0.26, 0.09], [0.22, 0.11], [0.5, 0.17], [0.58, 0.2]]); body("glass", [[0.54, 0.2], [0.86, 0.6]]); body("a", [[0.9, 0.6], [1, 0.62], [1, 0.65]]);
    for (const k of N(6, (k) => k)) f.pipe("a", [corner(k, 0.56, 0.19), corner(k, 0.9, 0.61)], min(b, d) * 0.035, 4);
    body("b", [[0.98, 0.65], [0.62, 0.71], [0.38, 0.79], [0.27, 0.87], [0.32, 0.88], [0.24, 0.92], [0.15, 1]]);
    f.rings("a", [[b / 2, d / 2, b * 0.1, b * 0.1, h * 0.2], [b / 2, d / 2, b * 0.1, b * 0.1, h * 0.32]], 10); f.rings("l", [[0.09, 0.32], [0.15, 0.4], [0.17, 0.46], [0.12, 0.53], [0.03, 0.56]].map(([q, y]) => [b / 2, d / 2, b * q, b * q, h * y]), 10);
  }),
  /* Round lamp sunk in a deck: a steel rim with a white glass in it. Only what shows above the boards is drawn. */
  deckLight: model((f, b, d, h) => {
    const ring = (c, l, n) => f.rings(c, l.map(([q, y]) => [b / 2, d / 2, b / 2 * q, d / 2 * q, h * y]), n);
    ring("b", [[0.94, 0], [0.94, 0.3]], 14); ring("a", [[1, 0.3], [1, 0.6], [0.93, 0.85]], 14); ring("l", [[0.6, 0.8], [0.57, 1]], 14);
  }),
  /* The same lamp in the edge of a deck: it lies on its side with the glass outwards. */
  deckEdgeLight: model((f, b, d, h) => {
    const ring = (q, s) => N(12, (k) => { const a = 2 * PI * k / 12; return [b / 2 + q * b / 2 * cos(a), d * s, h / 2 + q * h / 2 * sin(a)]; });
    f.loft("a", [ring(1, 1), ring(1, 0.4), ring(0.92, 0.15)]); f.loft("l", [ring(0.62, 0.15), ring(0.58, 0)]);
  }),
  /* Square lamp sunk in a wall beside a step: a frame, a hollow that slopes outwards and a light under its upper edge that shines down. */
  stepLight: model((f, b, d, h) => {
    const u = b * 0.14, y = h * 0.14, t = d * 0.45; f.box("a", 0, u, 0, d, 0, h); f.box("a", b - u, b, 0, d, 0, h); f.box("a", u, b - u, 0, d, 0, y); f.box("a", u, b - u, 0, d, h - y, h);
    f.sheet("b", [[[u, d * 0.12, y], [b - u, d * 0.12, y], [b - u, d * 0.96, h - y], [u, d * 0.96, h - y]]]); f.box("l", u, b - u, d * 0.15, d * 0.15 + t, h * 0.8, h - y);
  }),
  /* Spotlight on a short stand in the ground, tilted up towards what it lights. The spike is below the ground and is not drawn. */
  groundSpotlight: model((f, b, d, h, _roof, tilt) => {   // tilt: how many degrees up it looks, when it lights a plant
    const u = b / 2, r = b / 2, v = tilt == null ? 0.7 : tilt * PI / 180, C = [d * 0.55, h * 0.8], turn = (s, q) => N(12, (k) => { const a = 2 * PI * k / 12, e = q * r * sin(a); return [u + q * r * cos(a), C[0] - s * cos(v) + e * sin(v), C[1] + s * sin(v) + e * cos(v)]; }), L = d * 0.42;
    f.rings("b", [[u, C[0], u * 0.55, u * 0.55, 0], [u, C[0], u * 0.55, u * 0.55, h * 0.03]], 10); f.rings("b", [[u, C[0], u * 0.16, u * 0.16, h * 0.03], [u, C[0], u * 0.16, u * 0.16, h * 0.7]], 6);
    f.loft("a", [turn(-L, 0.55), turn(-L * 0.6, 0.9), turn(L * 0.75, 1)]); f.loft("l", [turn(L * 0.75, 0.84), turn(L * 0.84, 0.8)]);
  }),
  /* Bollard beside a path: four posts between a foot and a cap, with the light under the cap. */
  bollardLight: model((f, b, d, h) => {
    const t = b * 0.17, s = d * 0.17; f.box("b", 0, b, 0, d, 0, h * 0.02); for (const u of [0, b - t]) for (const w of [0, d - s]) f.box("a", u, u + t, w, w + s, h * 0.02, h * 0.96); f.box("a", 0, b, 0, d, h * 0.96, h);
    f.box("b", b * 0.3, b * 0.7, d * 0.3, d * 0.7, h * 0.93, h * 0.96); f.rings("l", [[b / 2, d / 2, b * 0.22, d * 0.22, h * 0.87], [b / 2, d / 2, b * 0.25, d * 0.25, h * 0.93]], 12);
  }),
  /* Chandelier: a tube on a cord with twelve arms in three tiers, a round bulb on each arm. */
  tieredChandelier: model((f, b, d, h, roof) => {
    const u = b / 2, w = d / 2, s = min(b, d) / 0.436, R = min(0.5, h * 0.62), low = roof - h, k = R / 0.5, ring = (c, x, z, l, n) => f.rings(c, l.map(([r, y]) => [x, z, r, r, y]), n);
    ring("b", u, w, [[0.005, low + R], [0.005, roof - 0.02]], 6); ring("b", u, w, [[0.045, roof - 0.025], [0.045, roof]], 14); ring("a", u, w, [[0.025, low], [0.025, low + R]], 14);
    [[0.14, 0, 0.17], [0.27, 30, 0.22], [0.365, 60, 0.2]].forEach(([y, turn, l]) => { for (const j of N(4, (j) => j)) {
      const a = (turn + 90 * j) * PI / 180, x = u + s * l * cos(a), z = w - s * l * sin(a), t = low + R - y * k;
      f.pipe("a", [[u, w, t], [x, z, t]], 0.006, 4); ring("a", x, z, [[0.02, t - 0.07 * k], [0.02, t + 0.03 * k]], 8); ring("l", x, z, [[0.014, t + 0.03 * k], [0.027, t + 0.05 * k], [0.027, t + 0.075 * k], [0.012, t + 0.1 * k]], 8);
    } });
  }),
  /* Basket pendant: flat metal ribs from a ceiling cup to a ring round the opening. */
  ribbedBasketPendant: model((f, b, d, h, roof) => {
    const u = b / 2, w = d / 2, c = roof - 0.02 - (h - 0.02) * 0.52, H = (h - 0.02) * 0.52, t0 = Math.asin(0.35), t1 = PI - Math.asin(0.4), q = (a, t) => [u + u * sin(t) * cos(a), w - w * sin(t) * sin(a), c + H * cos(t)], quads = [];
    for (const k of N(24, (k) => 2 * PI * k / 24)) { const e = [-0.009 * sin(k), -0.009 * cos(k), 0]; for (const j of N(8, (j) => j)) { const p = q(k, t0 + (t1 - t0) * j / 8), r = q(k, t0 + (t1 - t0) * (j + 1) / 8); quads.push([p.map((v, i) => v - e[i]), r.map((v, i) => v - e[i]), r.map((v, i) => v + e[i]), p.map((v, i) => v + e[i])]); } }
    f.sheet("a", quads); f.pipe("a", N(20, (k) => q(2 * PI * k / 20, t1)), 0.008, 4, true); f.rings("b", [[u, w, u * 0.35, w * 0.35, roof - 0.025], [u, w, u * 0.35, w * 0.35, roof]], 16);
    f.rings("b", [[u, w, 0.018, 0.018, c + 0.02], [u, w, 0.018, 0.018, roof - 0.02]], 8); f.rings("l", [[0.012, -0.075], [0.026, -0.06], [0.03, -0.035], [0.024, -0.01], [0.016, 0.02]].map(([r, y]) => [u, w, r, r, c + y]), 12);
  }),
  /* Ceiling light like a clover: three round lobes, each with its own light, and a small knob in the middle. */
  cloverCeilingLight: model((f, b, d, h, roof) => {
    const L = [[0.5, 0.24], [0.76, 0.76], [0.24, 0.76]], low = roof - h * 0.84, disc = (c, x, z, r, y1, y2, n) => f.rings(c, [[x * b, z * d, r * b, r * d, y1], [x * b, z * d, r * b, r * d, y2]], n);
    for (const [x, z] of L) { disc("a", x, z, 0.24, low, roof, 24); disc("l", x, z, 0.112, low - 0.006, low, 16); }
    disc("a", 0.5, 0.58, 0.19, low, roof, 18); disc("b", 0.5, 0.58, 0.02, roof - h, low, 8);
  }),
  /* White glass globe on a short rod from a metal ceiling cup. */
  globeRodCeilingLight: model((f, b, d, h, roof) => {
    const u = b / 2, w = d / 2, H = min(b, d, h * 0.6), low = roof - h, cup = min(0.1, h * 0.22), ring = (c, l, n) => f.rings(c, l.map(([q, y]) => [u, w, q, q, y]), n);
    f.rings("l", N(11, (k) => PI * (k + 0.25) / 10.5).map((a) => [u, w, u * sin(a), w * sin(a), low + H / 2 - H / 2 * cos(a)]), 20); ring("b", [[0.006, low + H - 0.004], [0.006, roof - cup]], 8); ring("a", [[0.02, roof - cup], [0.046, roof - cup + 0.012], [0.05, roof - cup + 0.03], [0.05, roof]], 18);
  }),
  /* Round glass ceiling light with grooves round the side. */
  groovedGlassCeilingLight: model((f, b, d, h, roof) => {
    const u = b / 2, w = d / 2, ring = (c, l, n) => f.rings(c, l.map(([q, y]) => [u, w, u * q, w * q, roof - h * (1 - y)]), n);
    ring("glass", [[0.93, 0], [1, 0.05], [1, 0.32], ...N(13, (k) => [k % 2 ? 1 : 0.965, 0.36 + 0.045 * k]), [0.97, 0.95]], 24); ring("l", [[0.86, 0.06], [0.92, 0.12], [0.92, 0.94]], 20); ring("b", [[0.99, 0.95], [0.99, 1]], 24);
  }),
  /* Table lamp with an open cage of thin metal wire on three legs. */
  wireCageTableLamp: model((f, b, d, h) => {
    const P = (r, a, y) => [b / 2 + r * b / 2 * cos(a), d / 2 - r * d / 2 * sin(a), y * h], R = [[0.45, 0.52], [0.95, 0.635], [1, 0.84], [0.55, 0.994]].map(([r, y], k) => N(5, (i) => P(r, 2 * PI * (i + k / 2) / 5, y))), wire = (p, q, r = 0.0022, n = 3) => f.pipe("a", [p, q], r, n);
    R.forEach((l, k) => l.forEach((p, i) => { wire(p, l[(i + 1) % 5]); if (k) { wire(R[k - 1][i], p); wire(R[k - 1][(i + 1) % 5], p); } }));
    for (const i of [0, 1, 2]) { const a = 2 * PI * i / 3 + 0.5; wire(P(0.85, a, 0), P(0.35, a, 0.52), 0.005, 6); }
    const ring = (c, l, n) => f.rings(c, l.map(([q, y]) => [b / 2, d / 2, q, q, y * h]), n); ring("a", [[0.045, 0.505], [0.045, 0.52]], 12); ring("b", [[0.016, 0.52], [0.016, 0.69]], 10); ring("l", [[0.0135, 0.69], [0.0135, 0.74], [0.021, 0.8], [0.022, 0.84], [0.015, 0.885], [0.003, 0.897]], 12);
  }),
  /* Table lamp with a round foot of upright wood staves and a rounded white glass shade. */
  staveFootTableLamp: model((f, b, d, h) => {
    const u = b / 2, w = d / 2, q = (k, y) => [u + u * 0.5 * cos(2 * PI * k / 28), w - w * 0.5 * sin(2 * PI * k / 28), y], low = h * 0.44, staves = { a: [], b: [] };
    for (const k of N(28, (k) => k)) staves[k % 7 === 1 || k % 7 === 4 ? "b" : "a"].push([q(k, 0), q(k + 1, 0), q(k + 1, low + 0.01), q(k, low + 0.01)]);
    f.sheet("a", staves.a); f.sheet("b", staves.b); f.sheet("a", [N(28, (k) => q(k, 0))]);
    f.rings("l", [[0.53, 0.444], [0.776, 0.475], [0.93, 0.53], [1, 0.61], [1, 0.834], [0.94, 0.915], [0.8, 0.97], [0.56, 0.993], [0.1, 1]].map(([r, y]) => [u, w, u * r, w * r, y * h]), 28);
  }),
  /* A tall round shade that stands on a short foot of its own colour: in a window or on a bedside table. */
  cylinderTableLamp: model((f, b, d, h) => { const c = [b / 2, d / 2], R = (k, y) => [...c, b / 2 * k, d / 2 * k, y], y = h * .2; f.rings("b", [R(.64, 0), R(.64, y)], 16); f.rings("a", [R(1, y), R(1, h)], 20); }),
  /* Mushroom table lamp: a cone-shaped wooden foot with a felt pad and a domed white glass shade. */
  mushroomTableLamp: model((f, b, d, h) => {
    const u = b / 2, w = d / 2, low = h * 0.57, ring = (c, l, n) => f.rings(c, l.map(([q, y]) => [u, w, u * q, w * q, y]), n);
    ring("b", [[0.5, 0], [0.5, 0.004]], 24); ring("a", [[0.522, 0.004], [0.452, low + 0.004]], 28); ring("l", [[0.93, low], ...N(10, (k) => PI / 2 * (k + 0.05) / 9.4).map((a) => [cos(a), low + h * 0.04 + (h * 0.96 - low) * sin(a)])], 28);
  }),
  /* Architect floor lamp: two thin rods with springs and a joint, a heavy foot and a wide metal dome. */
  /* Floor lamp on three wooden legs with a round shade of cloth. */
  tripodFloorLamp: model((f, b, d, h) => {
    const u = b / 2, w = d / 2, y = h - min(.26, h * .2), s = .3, foot = (a) => [u + (u - .013) * sin(a) / sin(PI / 3), w + (w - .013) * (cos(a) - .25) / .75];
    for (const k of [0, 1, 2, 3]) { const a = PI / 4 + k * PI / 2; if (k < 3) f.pipe("b", [[u + u * .07 * sin(2 * PI * k / 3), w + w * .07 * cos(2 * PI * k / 3), y - .03], [...foot(2 * PI * k / 3), 0]], .014, 8); else f.rings("metal", [[u, w, .035, .035, y - .06], [u, w, .035, .035, y - .02]], 12); }
    f.rings("metal", [[u, w, .009, .009, y - .02], [u, w, .009, .009, h - .04]], 8); const shade = (c, k1, k2, o) => f.rings(c, [k1, k2].map((k) => [u, w, u * (s * 2 - .06 * k + o), w * (s * 2 - .06 * k + o), y + (h - y) * k]), 28); shade("l", .01, .99, 0); shade("a", 0, .05, .008); shade("a", .95, 1, .008);
    f.rings("b", [[u, w, u * .3, w * .3, h * .42], [u, w, u * .3, w * .3, h * .42 + .012]], 16);
  }),
  /* Slim LED lamp for a corner: a foot along both walls and a stick that lights the corner behind it. */
  cornerLightStick: model((f, b, d, h) => {
    const t = min(.02, b * .06), e = b * .22, w = d - d * .22; f.box("a", 0, b, w - t / 2, w + t / 2, .04, .06); f.box("a", e - t / 2, e + t / 2, 0, d, .04, .06); for (const [u, v] of [[0, w - t / 2], [b - t, w - t / 2], [e - t / 2, 0], [e - t / 2, d - t]]) f.box("a", u, u + t, v, v + t, 0, .042);
    f.box("a", e - t / 2, e + t / 2, w - t / 2, w + t / 2, .06, h); f.box("l", e - t / 2 - .008, e + t / 2 - .006, w - t / 2 + .006, w + t / 2 + .008, .1, h - .02); for (const y of [.085, h - .02]) f.box("b", e - t / 2 - .009, e + t / 2 - .006, w - t / 2 + .006, w + t / 2 + .009, y, y + .015);
  }),
  architectFloorLamp: model((f, b, d, h) => {
    const S = (u, w, y) => [b / 2 + u * b / 0.45, d - (w + 0.125) * d / 0.75, y * h / 1.86], k = min(b / 0.45, d / 0.75), turn = (c, l, w0, n) => f.rings(c, l.map(([r, y]) => [...S(0, w0, 0).slice(0, 2), r * b / 0.45, r * d / 0.75, y * h / 1.86]), n);
    turn("a", [[0.125, 0], [0.122, 0.015], [0.09, 0.035], [0.045, 0.06], [0.02, 0.085], [0.016, 0.11]], 0, 20);
    for (const u of [-0.012, 0.012]) f.pipe("a", [S(u, 0, 0.1), S(u, 0.05, 1), S(u, 0.37, 1.83)], 0.006 * k, 6);
    f.pipe("b", [S(0, -0.014, 0.45), S(0, 0.022, 0.88)], 0.009 * k, 8); f.pipe("b", [S(0, 0.072, 1.12), S(0, 0.232, 1.55)], 0.009 * k, 8); f.pipe("a", [S(-0.022, 0.05, 1), S(0.022, 0.05, 1)], 0.012 * k, 8); f.pipe("a", [S(0, 0.37, 1.83), S(0, 0.34, 1.74)], 0.01 * k, 6);
    const dome = [[0.225, 1.41], [0.222, 1.44], [0.205, 1.5], [0.17, 1.56], [0.12, 1.61], [0.09, 1.64], [0.09, 1.71], [0.06, 1.79], [0.03, 1.84], [0.004, 1.86]], P = (r, y, j) => { const a = 2 * PI * j / 24, [u, w, v] = S(r * cos(a), 0.4 + r * sin(a), y); return [u, w, v]; };
    const wall = (l) => l.slice(1).flatMap((q, i) => N(24, (j) => [P(...l[i], j), P(...l[i], j + 1), P(...q, j + 1), P(...q, j)])); f.sheet("a", wall(dome), [0]); f.sheet("b", wall(dome.slice(0, 6).map(([r, y]) => [r - 0.006, y - 0.003])), [1]);
    turn("l", [[0.21, 1.42], [0.21, 1.424]], 0.4, 24);
  }),
  /* Wall light with one curved sheet of frosted glass. */
  curvedGlassWallLight: model((f, b, d, h) => {
    const back = min(0.025, d * 0.45), P = (t, e) => [b / 2 + t * b / 2, e + (d - back - 0.006) * t * t, 0], S = N(9, (k) => -1 + k / 4), wall = (e, i) => S.slice(1).map((t, k) => [[S[k], i], [t, i], [t, h - i], [S[k], h - i]].map(([q, y]) => { const [u, w] = P(q, e); return [u, w, y]; }));
    f.sheet("glass", wall(0, 0)); f.sheet("l", wall(0.005, 0.004)); f.box("b", b / 2 - 0.05, b / 2 + 0.05, d - back, d, h * 0.26, h * 0.74);
  }),
  /* Two flat clouds on the wall that glow from the front. */
  cloudWallLights: model((f, b, d, h) => {
    const C = [[-0.075, -0.02, 0.06], [0, 0.025, 0.085], [0.075, -0.015, 0.065]], line = N(28, (k) => 2 * PI * k / 28).map((v) => {
      const x = cos(v), y = sin(v), r = C.reduce((m, [p, q, e]) => { const s = p * x + q * y, t = s * s - (p * p + q * q - e * e); return t >= 0 ? max(m, s + sqrt(t)) : m; }, 0), l = y < 0 ? min(r, 0.075 / -y) : r; return [l * x, l * y];
    });
    for (const [u, y] of [[0.226, 0.6], [0.774, 0.23]]) { const cloud = (c, w1, w2, q) => f.loft(c, [w1, w2].map((w) => line.map(([p, r]) => [b * u + p * q * b / 0.62, w * d, h * y + r * q * h / 0.325]))); cloud("l", 0, 0.45, 0.98); cloud("a", 0.3, 0.75, 1); cloud("b", 0.75, 1, 0.8); }
  }),
  /* Ceiling fitting with a round cup, a short rail and two spotlights. */
  twinSpotRail: model((f, b, d, h, roof) => {
    const u = b / 2, w = d / 2, y = roof - h * 0.42, r = min(0.035, b * 0.1), ring = (c, x, q, y1, y2, n) => f.rings(c, [[x, w, q, q, y1], [x, w, q, q, y2]], n);
    ring("a", u, w, roof - h * 0.337, roof, 18); f.box("a", 0, b, w - 0.008, w + 0.008, y - h * 0.045, y + h * 0.09);
    for (const x of [max(r, 0.03), b - max(r, 0.03)]) { f.box("b", x - 0.006, x + 0.006, w - 0.006, w + 0.006, roof - h * 0.82, y); ring("a", x, r, roof - h * 0.955, roof - h * 0.393 - 0.02, 14); ring("l", x, r * 0.86, roof - h, roof - h * 0.955, 14); }
  }),
  /* Thin light pole on a round foot. */
  lightPole: model((f, b, d, h) => { const u = b / 2, w = d / 2, t = 0.011; f.rings("a", [[u, w, u, w, 0], [u, w, u, w, min(0.035, h * 0.1)]], 18); f.box("l", u - t, u + t, w - t, w, min(0.035, h * 0.1), h); f.box("b", u - t, u + t, w, w + t, min(0.035, h * 0.1), h); }),
  /* Plate in the ceiling with sunken spots in a row; a round size gives a single spot in a ring. */
  recessedSpotPlate: model((f, b, d, h, roof) => {
    const n = max(1, round(b / d)), y = roof - h, r = min(b / n, d) * 0.3, c = d / 2; if (n > 1) f.box("a", 0, b, 0, d, y + h * 0.25, roof); else f.rings("a", [[b / 2, c, b / 2, c, y + h * 0.25], [b / 2, c, b / 2, c, roof]], 16);
    for (const k of N(n, (k) => (k + 0.5) * b / n)) { f.rings("b", [[k, c, r, r, y + h * 0.1], [k, c, r, r, y + h * 0.3]], 14); f.rings("l", [[k, c, r * 0.8, r * 0.8, y], [k, c, r * 0.8, r * 0.8, y + h * 0.12]], 14); }
  }),
  /* Lava lamp: a foot and a cap of metal, a bottle of glass, and wax that rises in it. Only the wax shines. */
  lavaLamp: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 10, 10, 36.8), ring = (c, l, n = 16, u = 5, w = 5) => R.ring(c, u, w, l, n), blob = (u, w, y, r, q = r) => ring("a", [[r * 0.4, y - q], [r * 0.9, y - q * 0.45], [r, y + q * 0.1], [r * 0.75, y + q * 0.65], [r * 0.25, y + q]], 10, u, w);
    ring("b", [[5, 0], [4.7, 1], [2.7, 9], [2.9, 10], [4.4, 15.4]]); ring("a", [[4.1, 15.5], [4.2, 16.6], [2.4, 18.2], [0.9, 19.4]], 12); blob(5.4, 4.8, 21.6, 1.8, 2); blob(4.5, 5.2, 26, 1.7, 1.5); blob(5.2, 5, 30.2, 1.3, 1.1); ring("glass", [[4.35, 15.4], [4.5, 17], [2.6, 32.4]]); ring("b", [[2.75, 32.2], [2, 36.4], [1.7, 36.8]]);
  }),
  /* Lantern for a candle: a metal frame with glass on four sides, a candle inside, a roof and a ring to carry it by. */
  candleLantern: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 24, 24, 44), B = R.B, roof = (i, y) => [[i, i, y], [24 - i, i, y], [24 - i, 24 - i, y], [i, 24 - i, y]]; B("b", 0, 24, 0, 24, 0, 1.6); for (const u of [1, 21.6]) for (const w of [1, 21.6]) B("b", u, u + 1.4, w, w + 1.4, 1.6, 31); for (const [p, q] of [[1, 2.4], [21.6, 23]]) { B("b", 2.4, 21.6, p, q, 29.8, 31); B("b", p, q, 2.4, 21.6, 29.8, 31); } B("glass", 2.4, 21.6, 1.5, 1.8, 1.6, 29.8); B("glass", 2.4, 21.6, 22.2, 22.5, 1.6, 29.8); B("glass", 1.5, 1.8, 2.4, 21.6, 1.6, 29.8); B("glass", 22.2, 22.5, 2.4, 21.6, 1.6, 29.8);
    R.loft("b", [roof(0, 31), roof(0, 32), roof(7.4, 37), roof(8.4, 38.4), roof(9.4, 39)]); R.pipe("b", N(16, (k) => [12 + 3 * cos(PI * k / 8), 12, 40.6 + 3 * sin(PI * k / 8)]), 0.0035, 5, true); R.ring("a", 12, 12, [[3.8, 1.6], [3.8, 14], [3.2, 14.6]], 16); R.ring("b", 12, 12, [[0.15, 14.4], [0.15, 15.6]], 5); R.ring("l", 12, 12, [[0.4, 15], [1, 16.4], [0.7, 18], [0.1, 20]], 8);
  }),
  /* Scented candle in a glass jar with a label. */
  scentedCandle: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 7.5, 7.5, 8.5), at = (c, l, n) => R.ring(c, 3.75, 3.75, l, n), P = (v, y) => [3.75 + 3.8 * sin(v), 3.75 - 3.8 * cos(v), y]; at("a", [[3.4, 0.6], [3.4, 5.4], [3.1, 5.5]], 18); at("b", [[3.6, 0], [3.75, 0.7]], 20); at("glass", [[3.75, 0.6], [3.75, 8.5]], 20); at("b", [[0.12, 5.4], [0.12, 6.2]], 4); at("l", [[0.2, 5.9], [0.5, 6.7], [0.3, 7.5], [0.04, 8.3]], 8); R.sheet("b", N(4, (k) => { const v = (q) => -0.6 + q * 0.3; return [P(v(k), 1.6), P(v(k + 1), 1.6), P(v(k + 1), 4.6), P(v(k), 4.6)]; }));
  }),
});

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  featherPendant: {"group":"Lighting","m":[66,66,60],"f":["#f3efe6","#f0f0ee"],"modeKey":"roof","template":"featherPendant","linking":"light"},
  baroqueTableLamp: {"group":"Lighting","m":[30,30,68],"f":["#b9cdd8","#dfe8ee"],"modeKey":"surface","template":"baroqueTableLamp","linking":"light"},
  upDownWallLamp: {"group":"Lighting","m":[8.4,12.2,20],"f":["#1b1c1e","#2a2c2f"],"modeKey":"floor","mount":"wall","shines":"upDown","up":160,"template":"upDownWallLamp","linking":"light"},
  downWallLamp: {"group":"Lighting","m":[9.8,14.4,18],"f":["#1b1c1e","#2a2c2f"],"modeKey":"floor","mount":"wall","shines":"down","up":160,"template":"downWallLamp","linking":"light"},
  sixSidedWallLantern: {"group":"Lighting","m":[23,19,48],"f":["#f1f0ec","#cfcac2"],"modeKey":"floor","mount":"wall","up":150,"template":"sixSidedWallLantern","linking":"light"},
  deckLight: {"group":"Lighting","m":[6,6,1.5],"f":["#b9bbbf","#8f959c"],"modeKey":"floor","template":"deckLight","linking":"light"},
  deckEdgeLight: {"group":"Lighting","m":[6,2,6],"f":["#b9bbbf","#8f959c"],"modeKey":"floor","mount":"wall","up":15,"edge":"deck","template":"deckEdgeLight","linking":"light"},
  stepLight: {"group":"Lighting","m":[9,3,9],"f":["#b9bbbf","#8f959c"],"modeKey":"floor","mount":"wall","up":15,"template":"stepLight","linking":"light"},
  groundSpotlight: {"group":"Lighting","m":[6,9,20],"f":["#1b1c1e","#2f3033"],"modeKey":"floor","template":"groundSpotlight","linking":"light"},
  bollardLight: {"group":"Lighting","m":[15.1,15.1,80],"f":["#3b3e42","#2a2c2f"],"modeKey":"floor","template":"bollardLight","linking":"light"},
  tieredChandelier: {"group":"Lighting","m":[43.6,43.6,78],"f":["#b9975b","#1b1c1e"],"modeKey":"roof","template":"tieredChandelier","linking":"light"},
  ribbedBasketPendant: {"group":"Lighting","m":[40,40,28],"f":["#1b1c1e","#232427"],"modeKey":"roof","template":"ribbedBasketPendant","linking":"light"},
  cloverCeilingLight: {"group":"Lighting","m":[58,59,19],"f":["#f4f3ef","#b8bcc0"],"modeKey":"roof","template":"cloverCeilingLight","linking":"light"},
  globeRodCeilingLight: {"group":"Lighting","m":[25,25,47],"f":["#a9a49c","#8f8b84"],"modeKey":"roof","template":"globeRodCeilingLight","linking":"light"},
  groovedGlassCeilingLight: {"group":"Lighting","m":[28,28,12],"f":["#f4f6f4","#e9e8e3"],"modeKey":"roof","template":"groovedGlassCeilingLight","linking":"light"},
  wireCageTableLamp: {"group":"Lighting","m":[20,20,39],"f":["#c9a85c","#a88a48"],"modeKey":"surface","template":"wireCageTableLamp","linking":"light"},
  staveFootTableLamp: {"group":"Lighting","m":[19.6,19.6,29.5],"f":["#d9bd94","#b99768"],"modeKey":"surface","template":"staveFootTableLamp","linking":"light"},
  mushroomTableLamp: {"group":"Lighting","m":[23,23,29],"f":["#5b3f2c","#2a2522"],"modeKey":"surface","template":"mushroomTableLamp","linking":"light"},
  cylinderTableLamp: {"group":"Lighting","m":[13,13,28],"f":["#f1ece0","#b9c5ca"],"modeKey":"surface","template":"cylinderTableLamp","linking":"light"},
  architectFloorLamp: {"group":"Lighting","m":[45,75,186],"f":["#1b1c1e","#e6e5e0"],"modeKey":"floor","template":"architectFloorLamp","linking":"light"},
  tripodFloorLamp: {"group":"Lighting","m":[62,62,151],"f":["#f4efe3","#a57f55"],"modeKey":"floor","template":"tripodFloorLamp","linking":"light","pal":{"metal":"#b9bbbf"}},
  cornerLightStick: {"group":"Lighting","m":[36.5,36.5,140],"f":["#2f3033","#f2efe6"],"modeKey":"floor","template":"cornerLightStick","linking":"light"},
  curvedGlassWallLight: {"group":"Lighting","m":[34,6,34],"f":["#dfe8ea","#f0f0ee"],"modeKey":"floor","mount":"wall","up":150,"template":"curvedGlassWallLight","linking":"light"},
  cloudWallLights: {"group":"Lighting","m":[62,3,32],"f":["#f3f3f0","#d9d8d3"],"modeKey":"floor","mount":"wall","up":140,"template":"cloudWallLights","linking":"light"},
  twinSpotRail: {"group":"Lighting","m":[44,15,17.8],"f":["#1b1c1e","#2a2c2f"],"modeKey":"roof","template":"twinSpotRail","linking":"light"},
  recessedSpotPlate: {"group":"Lighting","m":[48,16,1.6],"f":["#b9bbbf","#50525b"],"modeKey":"roof","template":"recessedSpotPlate","linking":"light"},
  recessedSpot: {"group":"Lighting","m":[9,9,1],"f":["#f4f3ef","#50525b"],"modeKey":"roof","template":"recessedSpotPlate","linking":"light"},
  lightPole: {"group":"Lighting","m":[20,20,145],"f":["#b9bbbf","#8f959c"],"modeKey":"floor","template":"lightPole","linking":"light"},
  lavaLamp: {"group":"Lighting","m":[10,10,36.8],"f":["#e0563f","#b9bec3"],"modeKey":"surface","linking":"light","template":"lavaLamp"},
  candleLantern: {"group":"Lighting","m":[24,24,44],"f":["#f1ead8","#26282b"],"modeKey":"surface","linking":"light","template":"candleLantern"},
  scentedCandle: {"group":"Lighting","m":[7.5,7.5,8.5],"f":["#efe6d2","#c9b28a"],"modeKey":"surface","linking":"light","template":"scentedCandle"},
};
