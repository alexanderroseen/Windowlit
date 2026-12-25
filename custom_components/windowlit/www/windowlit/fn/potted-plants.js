import { solid } from "./home-templates-base.js";
/* The potted plants have a file of their own, so that a home with one plant in the window does not fetch every tree and shrub in garden-plants.js.
 * random and box are the same functions as in tree-shapes.js and garden-plants.js. */
const NN = (n, f) => Array.from({ length: n }, (_, k) => f(k)), TAU = Math.PI * 2;
export function random(fro) {
  let s = (Number(fro) * 2654435761) >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
export function box(p) { const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (let k = 0; k < p.length; k++) { const j = k % 3; if (p[k] < lo[j]) lo[j] = p[k]; if (p[k] > hi[j]) hi[j] = p[k]; } return { lo, hi }; }

/* Potted plants. Each species is drawn once, in metres with y = 0 at the soil, and is then stretched to the chosen measure while the pot keeps its
 * shape. The leaves and the way they grow follow photos of real plants, or the pages in the field source of the catalogue row. Colours: "b" = pot, "a" = leaves, or
 * the flowers on a plant that is bought for them; the rest stand in the row's palette. */
const DEG = Math.PI / 180, GOLDEN = 137.5;
function pencil(seed) {
  const out = {}, rnd = random(seed), about = (v, off) => v + off * (2 * rnd() - 1), add = (p, ...on) => p.map((v, k) => on.reduce((s, [q, f]) => s + q[k] * f, v));
  const tri = (c, ...p) => (out[c] ||= []).push(...p.flat()), quad = (c, p, q, r, s) => { tri(c, p, q, r); tri(c, p, r, s); };
  // Directions of a leaf that points towards the compass direction a and rises up degrees: forward, to the side and out of its upper face.
  const axes = (a, up) => { const c = Math.cos(a * DEG), s = Math.sin(a * DEG), f = Math.cos(up * DEG), h = Math.sin(up * DEG); return [[c * f, h, s * f], [-s, 0, c], [-h * c, f, -h * s]]; };
  const arc = (from, a, up, length, bend, n) => { const line = [from]; for (let k = 0; k < n; k++) line.push(add(line[k], [axes(a, up + bend * (k + 0.5) / n)[0], length / n])); return line; };
  const on = (line, t) => { const n = line.length - 1, k = Math.min(n - 1, Math.floor(t * n)); return add(line[k], [line[k + 1], t * n - k], [line[k], k - t * n]); };
  const pipe = (c, line, r0, r1, n, a = 0) => {
    const side = axes(a, 0)[1], rings = line.map((p, k) => {
      const q = line[Math.min(k + 1, line.length - 1)], o = line[Math.max(k - 1, 0)], v = q.map((x, j) => x - o[j]), l = Math.hypot(...v), w = [(v[1] * side[2] - v[2] * side[1]) / l, (v[2] * side[0] - v[0] * side[2]) / l, (v[0] * side[1] - v[1] * side[0]) / l], r = r0 + (r1 - r0) * k / (line.length - 1);
      return NN(n, (j) => add(p, [side, r * Math.cos(j / n * TAU)], [w, r * Math.sin(j / n * TAU)]));
    });
    for (let k = 1; k < rings.length; k++) for (let j = 0; j < n; j++) quad(c, rings[k - 1][j], rings[k - 1][(j + 1) % n], rings[k][(j + 1) % n], rings[k][j]);
  };
  // A long leaf in an arc, folded along the middle. form(t) = share of the width from the foot (0) to the tip (1); rib = width of a light middle rib.
  const blade = (from, a, up, length, width, form, { bend = -40, fold = 18, twist = 0, n = 6, rib = 0, c = "a", border = 0 } = {}) => {
    const line = arc(from, a, up, length, bend, n), cut = line.map((p, k) => {
      const [, side, face] = axes(a, up + bend * k / n), c = Math.cos(twist * DEG), s = Math.sin(twist * DEG), sd = add([0, 0, 0], [side, c], [face, s]), fc = add([0, 0, 0], [face, c], [side, -s]), w = width / 2 * (k === n ? 0 : form(k / n)), x = w * Math.cos(fold * DEG), y = w * Math.sin(fold * DEG);
      return [add(p, [sd, -x], [fc, y]), add(p, [sd, x], [fc, y]), add(p, [sd, -rib * (1 - 0.7 * k / n)], [fc, 0.004]), add(p, [sd, rib * (1 - 0.7 * k / n)], [fc, 0.004])];
    });
    for (let k = 0; k < n; k++) {
      for (const j of [0, 1]) {
        const inner = (i) => add([0, 0, 0], [cut[i][j], 1 - border], [line[i], border]);
        if (k === n - 1) tri(c, cut[k][j], line[k], line[n]);
        else if (border) { quad(c, inner(k), line[k], line[k + 1], inner(k + 1)); quad("edge", cut[k][j], inner(k), inner(k + 1), cut[k + 1][j]); }
        else quad(c, cut[k][j], line[k], line[k + 1], cut[k + 1][j]);
      }
      if (rib && k < n - 1) quad("vein", cut[k][2], cut[k][3], cut[k + 1][3], cut[k + 1][2]);
    }
  };
  // A broad leaf fastened inside its own edge. edge = half the outline as [to the side, forward]; slits = deep cuts between the lobes; veins = light side veins.
  const heart = (from, a, up, size, edge, { slits = 0, veins = 0 } = {}) => {
    const [ahead, side, face] = axes(a, up), n = edge.length - 1;
    const at = (t, r, s, lift = 0) => { const k = Math.min(n - 1, Math.floor(t * n)), w = t * n - k, x = (edge[k][0] + (edge[k + 1][0] - edge[k][0]) * w) * r, y = (0.02 + 0.93 * t ** 1.25) * (1 - r) + (edge[k][1] + (edge[k + 1][1] - edge[k][1]) * w) * r; return add(from, [ahead, size * y], [side, size * s * x], [face, size * (0.05 * x - 0.28 * x * x - 0.16 * Math.max(0, y) ** 2) + lift]); };
    for (const s of [-1, 1]) {
      const m = slits || n;
      for (let k = 0; k < m; k++) {
        const t = k / m, u = (k + 1) / m, g = slits && k ? 0.016 : 0, e = slits && k < m - 1 ? 0.016 : 0;
        if (!slits) { quad("a", at(t, 0, s), at(u, 0, s), at(u, 0.6, s), at(t, 0.6, s)); if (k < m - 1) quad("a", at(t, 0.6, s), at(u, 0.6, s), at(u, 1, s), at(t, 1, s)); else tri("a", at(t, 0.6, s), at(u, 0.6, s), at(t, 1, s)); continue; }
        const p = [at(t + g, 0.5, s), at(u - e, 0.5, s), at(u - e * 1.4, 0.95, s), at((t + u) / 2, 1.02, s), at(t + g * 1.4, 0.95, s)];
        quad("a", at(t, 0, s), at(u, 0, s), p[1], p[0]); quad("a", p[0], p[1], p[2], p[4]); tri("a", p[4], p[2], p[3]);
      }
      for (let k = 1; k <= veins; k++) { const t = 0.08 + 0.72 * k / (veins + 1), p = at(t, 0, s, 0.004), q = at(t, 0.9, s, 0.004); tri("vein", p, add(p, [ahead, size * 0.018]), q); }
    }
    for (const [t, u] of [[0, 0.5], [0.5, 0.96]]) { const w = size * 0.012 * (1.4 - t), v = size * 0.012 * (1.4 - u) * (u > 0.9 ? 0.3 : 1), p = at(t, 0, 1, 0.005), q = at(u, 0, 1, 0.005); quad("vein", add(p, [side, -w]), add(p, [side, w]), add(q, [side, v]), add(q, [side, -v])); }
  };
  // A small leaf or petal of four triangles, folded along the middle. dirs = [forward, side, face]; wide = half its width; at = where it is widest.
  const leaf = (c, from, [ahead, side, face], length, wide, { at = 0.45, cup = 0.15, droop = 0 } = {}) => {
    const mid = add(from, [ahead, length * at], [face, -droop * length * 0.2]), tip = add(from, [ahead, length], [face, -droop * length]);
    for (const j of [-1, 1]) { const edge = add(mid, [side, wide * j], [face, wide * cup * 2]); tri(c, from, edge, mid); tri(c, mid, edge, tip); }
  };
  // A narrow leaf without a fold, for tufts of many.
  const ribbon = (c, from, a, up, length, wide, bend, n) => {
    const line = arc(from, a, up, length, bend, n), side = axes(a, 0)[1], w = (k) => wide / 2 * (1 - (k / n) ** 2);
    for (let k = 0; k < n; k++) { const p = add(line[k], [side, -w(k)]), q = add(line[k], [side, w(k)]); if (k === n - 1) tri(c, p, q, line[n]); else quad(c, p, q, add(line[k + 1], [side, w(k + 1)]), add(line[k + 1], [side, -w(k + 1)])); }
  };
  // A round body around an upright axis: [radius, y] from the bottom up. ribs > 0 makes a star of it, with that many ridges.
  const lathe = (c, [x, z], rings, n, ribs = 0) => {
    const m = ribs ? ribs * 2 : n, R = rings.map(([r, y]) => NN(m, (j) => { const q = ribs && j % 2 ? r * 0.7 : r; return [x + q * Math.cos(j / m * TAU), y, z + q * Math.sin(j / m * TAU)]; }));
    for (let k = 1; k < R.length; k++) for (let j = 0; j < m; j++) { const i = (j + 1) % m; if (rings[k][0] < 1e-4) tri(c, R[k - 1][j], R[k - 1][i], R[k][0]); else quad(c, R[k - 1][j], R[k - 1][i], R[k][i], R[k][j]); }
  };
  return { out, rnd, about, add, tri, quad, axes, arc, on, pipe, blade, heart, leaf, ribbon, lathe };
}

const POTTED = {
  /* A bare stem with a tuft of stiff sword leaves: the upper ones stand, the lower ones hang. */
  yucca: { pot: [0.12, 0.155, 0.29], draw() {
    const { out, about, on, pipe, blade } = pencil(5), stem = [[0, -0.02, 0], [0.015, 0.25, 0.01], [-0.01, 0.5, 0.02], [0.004, 0.74, 0.004], [0, 0.98, 0]], n = 42;
    pipe("trunk", stem, 0.03, 0.015, 7);
    for (let k = 0; k < n; k++) { const t = k / (n - 1); blade(on(stem, 0.66 + 0.33 * t), GOLDEN * k + about(0, 10), -14 + 98 * t ** 0.8 + about(0, 6), 0.56 + 0.12 * Math.sin(Math.PI * t) + about(0, 0.05), 0.074, (x) => Math.min(1, 0.5 + 1.6 * x) * (1 - x ** 2.6), { bend: -72 + 64 * t, fold: 22, twist: about(0, 12), n: 6 }); }
    return out;
  } },
  /* Feather leaves in high arcs from a short, thick stem; stiff narrow leaflets in a V along each one. */
  palm: { pot: [0.115, 0.18, 0.33], draw() {
    const { out, about, add, tri, axes, arc, on, pipe } = pencil(11), n = 14, pairs = 21;
    pipe("trunk", [[0, -0.02, 0], [0, 0.06, 0], [0, 0.14, 0], [0, 0.2, 0]], 0.062, 0.03, 7);
    for (let k = 0; k < n; k++) {
      const t = k / (n - 1), a = GOLDEN * k + about(0, 8), up = 86 - 40 * t, bend = -22 - 44 * t, line = arc([0, 0.13, 0], a, up, 1.14 - 0.16 * t, bend, 8), side = axes(a, 0)[1];
      for (const j of [0, 2, 4, 6]) { const w = 0.007 * (1 - j / 9), v = 0.007 * (1 - (j + 2) / 9), p = line[j], q = line[j + 2]; tri("trunk", add(p, [side, -w]), add(p, [side, w]), add(q, [side, v])); tri("trunk", add(p, [side, -w]), add(q, [side, v]), add(q, [side, -v])); }
      for (let m = 0; m < pairs; m++) {
        const u = 0.2 + 0.8 * m / (pairs - 1), p = on(line, u), [ahead, sd, face] = axes(a, up + bend * u), L = 0.27 * Math.sin(Math.PI * Math.min(1, 0.2 + 0.72 * u)) ** 0.8 * about(1, 0.1);
        for (const s of [-1, 1]) {
          const go = add([0, 0, 0], [sd, 0.74 * s], [ahead, 0.42 + 0.5 * u], [face, 0.34]), l = L / Math.hypot(...go), tip = add(p, [go, l], [[0, -1, 0], 0.13 * L]), mid = add(p, [go, l * 0.4]);
          tri("a", p, add(mid, [ahead, 0.011]), tip); tri("a", p, tip, add(mid, [ahead, -0.011]));
        }
      }
    }
    return out;
  } },
  /* Climbs a moss pole. Big heart-shaped leaves with deep slits, held out on long stalks and hanging a little; a few air roots. */
  monstera: { pot: [0.14, 0.165, 0.32], draw() {
    const { out, about, arc, pipe, heart } = pencil(3), edge = [[0.03, -0.03], [0.16, -0.17], [0.34, -0.19], [0.5, -0.09], [0.58, 0.09], [0.59, 0.29], [0.54, 0.48], [0.44, 0.66], [0.3, 0.82], [0.14, 0.94], [0, 1]];
    pipe("pole", [[0, -0.02, 0], [-0.01, 0.5, -0.01], [-0.02, 1.0, -0.01]], 0.034, 0.03, 7);
    pipe("trunk", [[0.035, -0.02, 0.03], [0.03, 0.5, 0.03], [0.01, 1.02, 0.02]], 0.014, 0.01, 5);
    for (const [y, a, up, stalk, tilt, size] of [[1.02, 200, 78, 0.4, -46, 0.56], [0.98, 20, 40, 0.46, -56, 0.52], [0.92, 300, 34, 0.46, -56, 0.5], [0.86, 110, 30, 0.46, -58, 0.48], [0.72, 245, 24, 0.46, -58, 0.46], [0.66, 350, 20, 0.46, -60, 0.46], [0.56, 65, 20, 0.46, -60, 0.44], [0.46, 155, 22, 0.44, -54, 0.44], [0.32, 275, 26, 0.38, -48, 0.4], [0.2, 30, 34, 0.32, -46, 0.36], [0.14, 190, 38, 0.24, -44, 0.3]]) {
      const line = arc([0.01, y, 0.01], a, up + 14, stalk, -30, 3); pipe("trunk", line, 0.009, 0.005, 3, a); heart(line[3], a + about(0, 12), tilt, size, edge, { slits: 6 });
    }
    for (const [a, y] of [[40, 0.6], [150, 0.45], [265, 0.7]]) { const [x, z] = [Math.cos(a * DEG), Math.sin(a * DEG)]; pipe("trunk", [[0.03 * x, y, 0.03 * z], [0.07 * x, y * 0.5, 0.07 * z], [0.06 * x, -0.01, 0.06 * z]], 0.004, 0.003, 3); }
    return out;
  } },
  /* Paddle leaves, each on a stalk of its own straight from the soil. The tall ones bow over, the young ones stand. On a thin stand, as on the photo. */
  strelitzia: { pot: [0.135, 0.15, 0.3], stand: 0.17, draw() {
    const { out, about, arc, pipe, blade } = pencil(7), form = (t) => Math.min(1, (t * 7) ** 0.5) * (1 - t ** 3.2) ** 0.75;
    for (const [a, up, stalk, length, width, bend, fold] of [[150, 78, 0.98, 0.56, 0.23, -40, 14], [60, 84, 1.04, 0.5, 0.21, -88, 20], [275, 83, 0.8, 0.56, 0.25, 8, 10], [195, 66, 0.82, 0.56, 0.22, -52, 22], [335, 66, 0.7, 0.5, 0.21, -46, 20], [20, 56, 0.5, 0.46, 0.19, -56, 18], [225, 50, 0.36, 0.42, 0.19, -62, 14], [310, 48, 0.34, 0.38, 0.17, -56, 16], [110, 62, 0.52, 0.42, 0.17, -48, 18], [170, 82, 0.62, 0.42, 0.12, 4, 34]]) {
      const c = Math.cos(a * DEG), s = Math.sin(a * DEG), line = arc([0.035 * c, -0.02, 0.035 * s], a, up + 6, stalk, -14, 4); pipe("trunk", line, 0.015, 0.006, 4, a);
      blade(line[4], a, up - 8, length, width, form, { bend, fold, twist: about(0, 16), n: 8, rib: 0.007 });
    }
    return out;
  } },
  /* Shield-shaped leaves with light veins, hung from the top of long upright stalks that all start in the middle. On a stand, like the strelitzia. */
  alocasia: { pot: [0.16, 0.2, 0.32], stand: 0.2, draw() {
    const { out, about, arc, pipe, heart } = pencil(9), edge = [[0.02, -0.03], [0.14, -0.24], [0.29, -0.25], [0.39, -0.06], [0.41, 0.16], [0.34, 0.46], [0.19, 0.76], [0, 1]], n = 14;
    pipe("trunk", [[0, -0.02, 0], [0.01, 0.1, 0], [0, 0.2, 0.01]], 0.035, 0.022, 6);
    for (let k = 0; k < n; k++) { const t = k / (n - 1), a = GOLDEN * k, line = arc([0.015 * Math.cos(a * DEG), 0.16 - 0.1 * t, 0.015 * Math.sin(a * DEG)], a, 85 - 50 * t + about(0, 4), 0.88 - 0.46 * t + about(0, 0.05), -24 - 16 * t, 3); pipe("trunk", line, 0.009, 0.005, 3, a); heart(line[3], a, about(-34, 14), 0.4 - 0.13 * t, edge, { veins: 3 }); }
    return out;
  } },
  /* A dense tuft of arching feather fronds; the outer ones hang over the edge of the pot. */
  fern: { pot: [0.095, 0.125, 0.18], draw() {
    const { out, about, add, tri, axes, arc, on } = pencil(13), n = 28, pairs = 23;
    for (let k = 0; k < n; k++) {
      const t = k / (n - 1), a = GOLDEN * k + about(0, 10), up = 84 - 48 * t ** 0.7 + about(0, 6), bend = -62 - 58 * t, line = arc([0.03 * Math.cos(a * DEG) * t, -0.01, 0.03 * Math.sin(a * DEG) * t], a, up, 0.5 - 0.06 * t + about(0, 0.03), bend, 7);
      for (let m = 0; m < pairs; m++) {
        const u = 0.08 + 0.92 * m / pairs, p = on(line, u), q = on(line, u + 0.92 / pairs), [ahead, sd, face] = axes(a, up + bend * u), L = 0.068 * Math.min(1, 0.35 + 2.6 * u) * (1 - u ** 2.4) ** 0.8 + 0.004;
        for (const s of [-1, 1]) tri("a", p, q, add(p, [sd, L * s], [ahead, L * 0.35], [face, m % 2 ? L * 0.2 : L * 0.05]));
      }
    }
    return out;
  } },
  /* Stiff sword leaves straight up from the soil, each a little turned, with a yellow border. */
  snakePlant: { pot: [0.065, 0.085, 0.15], share: 0.34, sides: 10, draw() {
    const { out, about, blade } = pencil(21), n = 13;
    for (let k = 0; k < n; k++) { const t = k / (n - 1), a = GOLDEN * k, r = 0.012 + 0.042 * t ** 0.6; blade([r * Math.cos(a * DEG), -0.01, r * Math.sin(a * DEG)], a + about(0, 25), 88 - 13 * t, 0.52 - 0.24 * t + about(0, 0.04), 0.056 - 0.008 * t, (x) => Math.min(1, 0.55 + 1.1 * x) * (1 - x ** 5), { bend: -4 + about(0, 4), fold: 20, twist: about(0, 40), n: 5, border: 0.26 }); }
    return out;
  } },
  /* Thick stalks like long feathers in a wide vase, with glossy leaflets in pairs from a third of the way up. */
  zzPlant: { pot: [0.07, 0.09, 0.16], share: 0.24, sides: 10, draw() {
    const { out, about, add, axes, arc, on, pipe, leaf } = pencil(23), n = 9, pairs = 8;
    for (let k = 0; k < n; k++) {
      const t = k / (n - 1), a = GOLDEN * k, up = 86 - 26 * t, bend = -12 - 26 * t, L = 0.56 - 0.14 * t + about(0, 0.02), line = arc([0.03 * Math.cos(a * DEG), -0.01, 0.03 * Math.sin(a * DEG)], a, up, L, bend, 4); pipe("trunk", line, 0.009, 0.003, 3, a);
      for (let m = 0; m < pairs; m++) {
        const u = 0.3 + 0.7 * m / (pairs - 1), p = on(line, u), [ahead, sd, face] = axes(a, up + bend * u), size = 0.078 * (1 - 0.3 * (2 * u - 1.25) ** 2);
        for (const s of [-1, 1]) { const f = add([0, 0, 0], [sd, 0.72 * s], [ahead, 0.6], [face, 0.34]); leaf("a", p, [f, add([0, 0, 0], [ahead, 0.8 * s], [sd, -0.6]), add([0, 0, 0], [face, 0.94], [sd, -0.34 * s])], size, 0.019, { at: 0.5 }); }
      }
    }
    return out;
  } },
  /* Moth orchid: a few broad leaves at the foot and two bare stalks that bow over, with flat flowers in a row, the largest first. */
  mothOrchid: { pot: [0.045, 0.06, 0.115], share: 0.26, sides: 10, draw() {
    const { out, about, add, axes, arc, on, pipe, blade, leaf } = pencil(25);
    for (const [a, up, L, W] of [[10, 30, 0.19, 0.07], [185, 34, 0.18, 0.068], [100, 40, 0.15, 0.062], [285, 38, 0.15, 0.06], [55, 58, 0.1, 0.05]]) blade([0, 0, 0], a, up, L, W, (x) => Math.min(1, 0.45 + 1.7 * x) * (1 - x ** 5), { bend: -52, fold: 14, n: 5, c: "leaf" });
    for (const [a, up, L, count] of [[25, 87, 0.34, 7], [160, 85, 0.29, 6]]) {
      const straight = arc([0, 0, 0], a, up, L, -10, 2), line = straight.concat(arc(straight[2], a, up - 10, 0.27, -92, 5).slice(1)); pipe("cane", line, 0.0035, 0.002, 3, a);
      for (let m = 0; m < count; m++) {
        const u = 0.4 + 0.58 * m / (count - 1), size = 0.046 * (1 - 0.35 * m / count), p0 = on(line, u), turn = 90 + (m % 2 ? 34 : -34) + about(0, 8), [out1, side, face] = axes(turn, 8), p = add(p0, [out1, 0.022], [[0, -1, 0], 0.012]);
        for (const [q, wide, long] of [[90, 0.42, 1], [210, 0.4, 0.95], [330, 0.4, 0.95], [20, 0.62, 1.05], [160, 0.62, 1.05]]) { const c = Math.cos(q * DEG), s = Math.sin(q * DEG); leaf("a", p, [add([0, 0, 0], [side, c], [face, s], [out1, 0.12]), add([0, 0, 0], [side, -s], [face, c]), out1], size * long, size * wide, { at: 0.55 }); }
        leaf("lip", p, [add([0, 0, 0], [face, -0.8], [out1, 0.6]), side, out1], size * 0.6, size * 0.24, { cup: 0.6 });
      }
    }
    return out;
  } },
  /* Zonal pelargonium: a bush of round leaves with a darker ring, and balls of flowers on bare stalks above them. */
  pelargonium: { pot: [0.055, 0.075, 0.13], share: 0.26, sides: 10, draw() {
    const { out, about, add, tri, axes, pipe } = pencil(27), n = 22;
    const round = (c, p, side, ahead, r, corners, from = 0) => { const R = NN(corners, (k) => { const v = (from + 360 * k / corners) * DEG; return add(p, [side, r * Math.cos(v)], [ahead, r * Math.sin(v)]); }); for (let k = 1; k < corners - 1; k++) tri(c, R[0], R[k], R[k + 1]); };
    for (const a of [20, 140, 260]) pipe("cane", [[0.01 * Math.cos(a * DEG), -0.01, 0.01 * Math.sin(a * DEG)], [0.045 * Math.cos(a * DEG), 0.12, 0.045 * Math.sin(a * DEG)]], 0.006, 0.004, 4);
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n, a = GOLDEN * k + about(0, 9), out1 = 0.145 * Math.sin(Math.PI * (0.06 + 0.5 * t)) ** 0.8, y = 0.2 - 0.19 * t ** 1.5 + about(0, 0.012), tilt = -8 - 46 * t, p = [out1 * Math.cos(a * DEG), y, out1 * Math.sin(a * DEG)], [ahead, side, face] = axes(a, tilt), r = 0.05 + about(0, 0.006);
      const foot = [p[0] * 0.25, y * 0.55, p[2] * 0.25]; tri("cane", add(foot, [side, -0.003]), add(foot, [side, 0.003]), p);
      round("leaf", p, side, ahead, r, 8, a); round("zone", add(p, [face, 0.0015]), side, ahead, r * 0.66, 6, a); round("leaf", add(p, [face, 0.003]), side, ahead, r * 0.42, 5, a);
    }
    for (const [a, r, y, size] of [[40, 0.03, 0.31, 0.043], [165, 0.075, 0.27, 0.04], [285, 0.085, 0.285, 0.042], [345, 0.11, 0.235, 0.034], [100, 0.1, 0.24, 0.036]]) {
      const c = [r * Math.cos(a * DEG), y, r * Math.sin(a * DEG)], m = 15; pipe("cane", [[c[0] * 0.4, 0.1, c[2] * 0.4], c], 0.0022, 0.0022, 3);
      for (let k = 0; k < m; k++) { const up = Math.asin(1 - 1.65 * (k + 0.5) / m) / DEG, [f, sd, fc] = axes(GOLDEN * k, up); round("a", add(c, [f, size * about(0.93, 0.12)]), sd, fc, size * 0.47, 5, 40 * k); }
    }
    return out;
  } },
  /* Fiddle-leaf fig: a thin trunk with big leaves all the way up, broad at the tip and narrow in the waist, like a violin. */
  fiddleLeafFig: { pot: [0.11, 0.14, 0.26], share: 0.21, draw() {
    const { out, about, arc, pipe, heart } = pencil(29), edge = [[0.03, -0.02], [0.2, 0.05], [0.19, 0.32], [0.33, 0.62], [0.29, 0.9], [0, 1]], n = 23, stem = [[0, -0.02, 0], [0.012, 0.35, 0.006], [-0.006, 0.75, 0.01], [0, 1.12, 0]];
    pipe("trunk", stem, 0.014, 0.007, 6);
    for (let k = 0; k < n; k++) {
      const t = k / (n - 1), y = 0.26 + 0.86 * t, a = GOLDEN * k + about(0, 10), line = arc([0, y, 0], a, 46 + 22 * t, 0.055, -20, 1); pipe("trunk", line, 0.004, 0.003, 3, a);
      heart(line[1], a, 2 + 62 * t ** 1.6 + about(0, 10), (0.36 - 0.13 * t ** 2) * about(1, 0.08), edge, { veins: 3 });
    }
    return out;
  } },
  /* Peace lily: a tuft of pointed, glossy leaves on stalks of their own, and white sails with a knobbly spike above them. */
  peaceLily: { pot: [0.06, 0.08, 0.14], share: 0.24, sides: 10, draw() {
    const { out, about, add, axes, arc, pipe, blade } = pencil(31), n = 18, form = (x) => Math.min(1, 0.3 + 2.4 * x) * (1 - x ** 2.6);
    for (let k = 0; k < n; k++) { const t = k / (n - 1), a = GOLDEN * k + about(0, 8), up = 82 - 34 * t, line = arc([0.02 * Math.cos(a * DEG), -0.01, 0.02 * Math.sin(a * DEG)], a, up, 0.2 - 0.06 * t, -14, 1); pipe("cane", line, 0.0035, 0.002, 3, a); blade(line[1], a, up - 12, 0.235 - 0.03 * t, 0.078, form, { bend: -62 - 12 * t, fold: 16, twist: about(0, 10), n: 5 }); }
    for (const [a, up, L] of [[30, 84, 0.46], [150, 80, 0.4], [265, 78, 0.42], [330, 72, 0.35]]) {
      const line = arc([0.01 * Math.cos(a * DEG), 0, 0.01 * Math.sin(a * DEG)], a, up, L, -8, 2), top = line[2], [ahead, , face] = axes(a, 62); pipe("cane", line, 0.003, 0.002, 3, a);
      blade(top, a + 180, 70, 0.115, 0.066, form, { bend: 34, fold: 30, n: 4, c: "sail" }); pipe("cream", [add(top, [face, 0.004]), add(top, [ahead, 0.02], [[0, 1, 0], 0.05])], 0.0055, 0.004, 5);
    }
    return out;
  } },
  /* Golden pothos in a hanging pot: heart-shaped leaves with a yellow splash, a crown over the edge and long vines below the pot. */
  goldenPothos: { pot: [0.055, 0.075, 0.13], share: 0.21, sides: 12, hang: 0.46, draw() {
    const { out, about, add, tri, axes, pipe, on, arc } = pencil(33); let turn = 0;
    const heartLeaf = (p, a, up, size) => { const [ahead, side, face] = axes(a, up), at = (x, y, z = 0) => add(p, [side, x * size], [ahead, y * size], [face, z * size]), root = at(0, 0), mid = at(0, 0.5, -0.03), tip = at(0, 1, -0.12); for (const s of [-1, 1]) { const q = at(0.34 * s, -0.12, 0.05), e = at(0.42 * s, 0.3, 0.07); tri("a", root, q, e); tri("a", root, e, mid); tri("a", mid, e, tip); } turn++; const s = turn % 2 ? 1 : -1; tri("vein", at(0.04 * s, 0.06, 0.02), at(0.33 * s, 0.22, 0.07), at(0.07 * s, 0.72, 0.01)); };
    for (let k = 0; k < 15; k++) { const t = k / 14, a = GOLDEN * k, line = arc([0.02 * Math.cos(a * DEG), 0, 0.02 * Math.sin(a * DEG)], a, 80 - 62 * t, 0.075 + 0.035 * t, -40, 1); pipe("cane", line, 0.002, 0.0015, 3, a); heartLeaf(line[1], a, 16 - 46 * t, 0.095); }
    for (const [a, L] of [[15, 0.62], [62, 0.38], [118, 0.52], [170, 0.7], [222, 0.36], [268, 0.56], [322, 0.44]]) {
      const c = Math.cos(a * DEG), s = Math.sin(a * DEG), P = (r, y) => [r * c, y, r * s], sway = about(0, 0.012), line = [P(0.05, 0.02), P(0.088, 0.055), P(0.112, 0), P(0.112 + sway, -L * 0.5), P(0.104 - sway, -L)], m = Math.round(L / 0.068); pipe("cane", line, 0.002, 0.0015, 3, a);
      for (let k = 0; k < m; k++) { const u = 0.3 + 0.7 * k / (m - 1), side = k % 2 ? 58 : -58; heartLeaf(on(line, u), a + side + about(0, 14), -44 - 10 * u + about(0, 8), 0.09 - 0.03 * u); }
    }
    return out;
  } },
  /* Spider plant: a fountain of narrow, arching leaves with a pale stripe, and runners with small new plants. */
  spiderPlant: { pot: [0.05, 0.065, 0.11], share: 0.2, sides: 10, draw() {
    const { out, about, arc, blade, ribbon } = pencil(35), n = 20, form = (x) => Math.min(1, 0.6 + 1.6 * x) * (1 - x ** 3);
    for (let k = 0; k < n; k++) { const t = k / (n - 1), a = GOLDEN * k + about(0, 8); blade([0.014 * Math.cos(a * DEG), -0.005, 0.014 * Math.sin(a * DEG)], a, 88 - 40 * t, 0.36 - 0.07 * t + about(0, 0.025), 0.019, form, { bend: -84 - 26 * t, fold: 12, n: 5, rib: 0.0034 }); }
    for (const [a, L] of [[35, 0.4], [160, 0.34], [285, 0.38]]) { const line = arc([0, 0.01, 0], a, 66, L, -132, 5); ribbon("cane", [0, 0.01, 0], a, 66, L, 0.005, -132, 5); for (let k = 0; k < 6; k++) ribbon("a", line[5], a + 60 * k, 34, 0.07, 0.01, -70, 2); }
    return out;
  } },
  /* Dwarf umbrella tree: a few thin stems, and leaves whose leaflets stand out from one point like the ribs of an umbrella. */
  umbrellaTree: { pot: [0.08, 0.105, 0.19], share: 0.23, draw() {
    const { out, about, add, axes, arc, on, pipe, leaf } = pencil(37);
    for (const [a, lean, H, count] of [[20, 0.05, 0.66, 11], [150, 0.07, 0.5, 9], [265, 0.08, 0.38, 7]]) {
      const c = Math.cos(a * DEG), s = Math.sin(a * DEG), stem = [[0.02 * c, -0.02, 0.02 * s], [0.03 * c + 0.01, H * 0.5, 0.03 * s], [lean * c, H, lean * s]]; pipe("trunk", stem, 0.008, 0.005, 4);
      for (let k = 0; k < count; k++) {
        const t = k / (count - 1), b = GOLDEN * k + a + about(0, 10), up = 20 + 52 * t ** 2, line = arc(on(stem, 0.34 + 0.66 * t), b, up, 0.17 - 0.07 * t, -18, 1), m = 8, tilt = 62 * (1 - t) ** 0.7, [ahead, side, top] = axes(b, 90 - tilt); pipe("cane", line, 0.0025, 0.002, 3, b);
        for (let j = 0; j < m; j++) { const v = (j + 0.5) / m * TAU, x = Math.cos(v), z = Math.sin(v); leaf("a", line[1], [add([0, 0, 0], [side, x * 0.97], [top, -z * 0.97], [ahead, -0.16]), add([0, 0, 0], [side, -z], [top, -x]), ahead], 0.102 - 0.02 * t, 0.018, { at: 0.58, droop: 0.12 }); }
      }
    }
    return out;
  } },
  /* Ponytail palm: a swollen, cracked foot that narrows to a thin trunk, with a mop of long, narrow leaves that hang down around it. */
  ponytailPalm: { pot: [0.085, 0.115, 0.13], share: 0.21, sides: 12, draw() {
    const { out, about, lathe, ribbon } = pencil(39), n = 72;
    lathe("trunk", [0, 0], [[0.062, -0.02], [0.082, 0.015], [0.08, 0.05], [0.052, 0.095], [0.026, 0.15], [0.019, 0.28], [0.021, 0.42], [0.012, 0.45]], 9);
    for (let k = 0; k < n; k++) { const t = k / (n - 1), a = GOLDEN * k + about(0, 12), c = Math.cos(a * DEG), s = Math.sin(a * DEG); ribbon("a", [0.012 * c, 0.44 - 0.03 * t, 0.012 * s], a, 86 - 52 * t + about(0, 6), 0.5 - 0.06 * t + about(0, 0.05), 0.0125, -128 - 12 * t, 6); }
    return out;
  } },
  /* Aloe vera: a rosette of thick, pointed leaves with a keel below and small pale teeth along the edges. */
  aloeVera: { pot: [0.055, 0.075, 0.13], share: 0.27, sides: 10, draw() {
    const { out, about, add, tri, quad, axes, arc } = pencil(41), n = 15;
    for (let k = 0; k < n; k++) {
      const t = k / (n - 1), a = GOLDEN * k + about(0, 6), up = 84 - 56 * t, bend = 6 + 20 * t, m = 3, line = arc([0.012 * Math.cos(a * DEG), -0.01, 0.012 * Math.sin(a * DEG)], a, up, 0.35 - 0.1 * t + about(0, 0.02), bend, m);
      const cut = line.map((p, j) => { const [, side, face] = axes(a, up + bend * j / m), w = 0.024 * (1 - (j / m) ** 1.5); return [add(p, [side, -w], [face, w * 0.5]), add(p, [side, w], [face, w * 0.5]), add(p, [face, -w * 0.75]), p, side]; });
      for (let j = 0; j < m; j++) for (const [x, y] of [[0, 3], [3, 1], [1, 2], [2, 0]]) if (j === m - 1) tri("a", cut[j][x], cut[j][y], line[m]); else quad("a", cut[j][x], cut[j][y], cut[j + 1][y], cut[j + 1][x]);
      for (let j = 0; j < m - 1; j++) for (const e of [0, 1]) { const p = cut[j][e], q = cut[j + 1][e], u = add([0, 0, 0], [p, 0.45], [q, 0.55]), v = add([0, 0, 0], [p, 0.58], [q, 0.42]); tri("edge", u, v, add(add([0, 0, 0], [u, 0.6], [v, 0.4]), [cut[j][4], e ? 0.005 : -0.005])); }
    }
    return out;
  } },
  /* Column cactus: a ribbed pillar with a rounded top and two younger arms that turn upwards, and a tuft of pale spines on every ridge. */
  columnCactus: { pot: [0.055, 0.075, 0.13], share: 0.5, sides: 12, draw() {
    const { out, tri, quad, lathe } = pencil(43);
    const spines = (x, z, r, from, to, ribs) => { const rows = Math.max(2, Math.round((to - from) / 0.05)); for (let j = 0; j < ribs; j++) for (let k = 0; k < rows; k++) { const a = j / ribs * TAU, c = Math.cos(a), s = Math.sin(a), y = from + (to - from) * (k + 0.5) / rows, P = (d, e, v) => [x + (r + d) * c - e * s, y + v, z + (r + d) * s + e * c]; tri("spine", P(-0.002, -0.0045, 0), P(-0.002, 0.0045, 0), P(0.009, 0, 0.006)); } };
    lathe("a", [0, 0], [[0.032, -0.01], [0.039, 0.06], [0.039, 0.35], [0.029, 0.386], [0, 0.4]], 0, 9); spines(0, 0, 0.039, 0.02, 0.36, 9);
    for (const [a, r, foot, H] of [[12, 0.022, 0.1, 0.27], [188, 0.02, 0.17, 0.32]]) {
      const c = Math.cos(a * DEG), s = Math.sin(a * DEG), x = 0.066 * c, z = 0.066 * s, y = foot + 0.034;
      // the elbow: from the side of the pillar out to the arm
      const from = NN(8, (k) => { const v = k / 8 * TAU; return [0.03 * c - 0.7 * r * Math.cos(v) * s, foot + 0.7 * r * Math.sin(v), 0.03 * s + 0.7 * r * Math.cos(v) * c]; }), to = NN(8, (k) => { const v = k / 8 * TAU, e = -r * Math.sin(v) * 0.9, w = r * Math.cos(v) * 0.9; return [x + e * c - w * s, y, z + e * s + w * c]; });
      for (let k = 0; k < 8; k++) quad("a", from[k], from[(k + 1) % 8], to[(k + 1) % 8], to[k]);
      lathe("a", [x, z], [[r * 0.9, y - 0.004], [r, y + 0.03], [r, H * 0.88], [r * 0.72, H * 0.965], [0, H]], 0, 7); spines(x, z, r, y + 0.01, H * 0.9, 7);
    }
    return out;
  } },
  /* Poinsettia: a low bush of pointed green leaves, each branch topped with a star of coloured bracts around small yellow buds. */
  poinsettia: { pot: [0.05, 0.068, 0.12], share: 0.2, sides: 10, draw() {
    const { out, about, add, axes, pipe, leaf, tri } = pencil(45);
    for (const [a, r, y, size] of [[0, 0, 0.235, 0.105], [25, 0.1, 0.195, 0.092], [97, 0.095, 0.205, 0.09], [169, 0.1, 0.19, 0.094], [241, 0.095, 0.2, 0.09], [313, 0.1, 0.195, 0.092]]) {
      const top = [r * Math.cos(a * DEG), y, r * Math.sin(a * DEG)], tilt = r ? 22 : 0; pipe("cane", [[top[0] * 0.15, -0.01, top[2] * 0.15], [top[0] * 0.7, y * 0.6, top[2] * 0.7], top], 0.004, 0.003, 3);
      const star = (c, n, from, up, long, wide, down) => { for (let k = 0; k < n; k++) { const b = from + 360 * k / n + about(0, 9), lift = up - tilt * Math.cos((b - a) * DEG); leaf(c, add(top, [[0, -1, 0], down]), axes(b, lift), size * long * about(1, 0.08), size * wide, { at: 0.42, droop: 0.12 }); } };
      star("a", 6, a, 6, 1, 0.27, 0.004); star("a", 5, a + 30, 32, 0.66, 0.2, 0); star("leaf", 5, a + 14, -18, 1.02, 0.3, 0.03);
      for (let k = 0; k < 3; k++) { const v = k * 120 * DEG, p = add(top, [[Math.cos(v), 0, Math.sin(v)], 0.006]); tri("yellow", add(p, [[-0.005, 0.006, 0.003], 1]), add(p, [[0.005, 0.006, 0.003], 1]), add(p, [[0, 0.013, -0.004], 1])); }
    }
    return out;
  } },
  /* Hyacinth: the top of the bulb in the soil, a few upright, channelled leaves and one thick spike, dense with small stars. */
  hyacinth: { pot: [0.042, 0.055, 0.095], share: 0.4, sides: 10, draw() {
    const { out, about, add, tri, axes, pipe, blade, lathe } = pencil(47), n = 38; lathe("a", [0, 0], [[0.008, 0.085], [0.017, 0.105], [0.016, 0.17], [0.006, 0.205]], 6);
    lathe("bulb", [0, 0], [[0.026, -0.012], [0.027, 0.006], [0.014, 0.024], [0, 0.03]], 8); pipe("cane", [[0, 0.015, 0], [0, 0.2, 0]], 0.0055, 0.004, 5);
    for (const [a, up, L] of [[20, 80, 0.17], [85, 70, 0.16], [150, 76, 0.175], [215, 68, 0.15], [280, 74, 0.165], [335, 66, 0.15]]) blade([0.008 * Math.cos(a * DEG), 0.015, 0.008 * Math.sin(a * DEG)], a, up, L, 0.024, (x) => Math.min(1, 0.7 + x) * (1 - x ** 6), { bend: -16, fold: 34, n: 3, c: "leaf" });
    for (let k = 0; k < n; k++) {
      const t = k / (n - 1), a = GOLDEN * k + about(0, 6), up = -14 + 74 * t ** 2.2, [f, sd, fc] = axes(a, up), r = 0.026 * (1 - 0.35 * t ** 3), p = add([0, 0.095 + 0.105 * t, 0], [f, r * 0.55]), size = 0.0215 * (1 - 0.22 * t);
      for (let j = 0; j < 5; j++) { const v = (j / 5 * 360 + 30 * k) * DEG, w = 0.62, at = (q, l) => add(p, [sd, size * l * Math.cos(q)], [fc, size * l * Math.sin(q)], [f, l === 1 ? r * 0.42 : r * 0.62]); tri("a", at(v - w, 0.42), at(v + w, 0.42), at(v, 1)); if (j === 0) tri("a", at(v, 0.42), at(v + 2.1, 0.42), at(v + 4.2, 0.42)); }
    }
    return out;
  } },
  /* Amaryllis: a big bulb half out of the soil, strap-shaped leaves, and a thick hollow stalk with four large trumpets turned to four sides. */
  amaryllis: { pot: [0.055, 0.07, 0.13], share: 0.27, sides: 10, draw() {
    const { out, about, add, tri, axes, arc, pipe, blade, lathe } = pencil(49), top = [0.006, 0.4, 0.004];
    lathe("bulb", [0, 0], [[0.036, -0.012], [0.041, 0.014], [0.03, 0.042], [0.014, 0.058], [0, 0.06]], 9); pipe("cane", [[0, 0.04, 0], [0.004, 0.22, 0], top], 0.0115, 0.009, 7);
    for (const [a, up, L] of [[60, 74, 0.33], [235, 70, 0.35], [140, 62, 0.27], [320, 64, 0.25]]) blade([0.01 * Math.cos(a * DEG), 0.05, 0.01 * Math.sin(a * DEG)], a, up, L, 0.036, (x) => Math.min(1, 0.7 + x) * (1 - x ** 5), { bend: -58, fold: 16, n: 5, c: "leaf" });
    for (const [a, up] of [[20, 10], [112, 16], [200, 8], [290, 18]]) {
      const line = arc(top, a, 46, 0.045, -30, 1), p = line[1], [f, sd, fc] = axes(a, up); pipe("cane", line, 0.004, 0.005, 4, a);
      const at = (r, v, l) => add(p, [f, l], [sd, r * Math.cos(v)], [fc, r * Math.sin(v)]);
      for (let k = 0; k < 6; k++) {
        const v = k / 6 * TAU, w = 0.56, big = k % 2 ? 1 : 0.9, [q, r, m, s, e] = [at(0.007, v - 0.5, 0), at(0.007, v + 0.5, 0), at(0.028 * big, v, 0.06), at(0.044 * big, v - w, 0.066), at(0.044 * big, v + w, 0.066)], tip = at(0.082 * big, v, 0.078);
        tri("a", q, r, m); tri("a", q, m, s); tri("a", r, e, m); tri("a", m, tip, s); tri("a", m, e, tip);
      }
      for (const v of [4.2, 4.7, 5.2]) { const q = at(0.004, v, 0.02), z = at(0.024, v, 0.09); tri("yellow", q, add(z, [sd, -0.0025]), add(z, [sd, 0.0025])); }
    }
    return out;
  } },
  /* Dragon tree (Dracaena marginata): bare, slightly crooked canes of different heights, each with a tuft of narrow leaves edged in red. */
  dragonTree: { pot: [0.1, 0.13, 0.25], share: 0.24, draw() {
    const { out, about, on, pipe, blade } = pencil(53);
    for (const [a, tall, n, r] of [[20, 1.12, 26, 0.05], [150, 0.78, 21, 0.055], [265, 0.5, 16, 0.05]]) {
      const x = Math.cos(a * DEG), z = Math.sin(a * DEG), stem = [[0.03 * x, -0.02, 0.03 * z], [r * x, 0.3 * tall, r * z], [r * 0.6 * x, 0.62 * tall, r * 1.5 * z], [r * 1.5 * x, tall, r * 1.3 * z]]; pipe("trunk", stem, 0.0125, 0.009, 6);
      for (let k = 0; k < n; k++) { const t = k / (n - 1); blade(on(stem, 0.84 + 0.16 * t), GOLDEN * k + about(0, 10), -24 + 108 * t ** 0.85 + about(0, 6), 0.35 + about(0, 0.03), 0.025, (u) => Math.min(1, 0.6 + 2 * u) * (1 - u ** 3), { bend: -62 + 50 * t, fold: 14, n: 3, border: 0.2 }); }
    }
    return out;
  } },
  /* Rubber plant (Ficus elastica): straight stems with large, thick, oval leaves with a pale midrib, and a red sheath round the newest one. */
  rubberPlant: { pot: [0.1, 0.13, 0.25], share: 0.23, draw() {
    const { out, about, on, arc, pipe, blade } = pencil(55), form = (u) => Math.sin(Math.PI * (0.06 + 0.94 * u) ** 0.85) ** 0.72;
    for (const [a, tall, n] of [[40, 1.12, 13], [190, 0.82, 10], [300, 0.58, 7]]) {
      const x = Math.cos(a * DEG), z = Math.sin(a * DEG), stem = [[0.03 * x, -0.02, 0.03 * z], [0.06 * x, 0.4 * tall, 0.06 * z], [0.075 * x, 0.75 * tall, 0.08 * z], [0.1 * x, tall, 0.1 * z]]; pipe("trunk", stem, 0.0115, 0.006, 6);
      for (let k = 0; k < n; k++) { const t = k / (n - 1), b = GOLDEN * k + a + about(0, 10), line = arc(on(stem, 0.16 + 0.83 * t), b, 52 + 16 * t, 0.045, -16, 1); pipe("trunk", line, 0.0036, 0.003, 3, b); blade(line[1], b, 14 + 50 * t ** 1.5 + about(0, 8), 0.26 - 0.06 * t + about(0, 0.015), 0.122 - 0.02 * t, form, { bend: -34, fold: 13, twist: about(0, 8), n: 6, rib: 0.0034 }); }
      pipe("sheath", [stem[3], [stem[3][0] + 0.006 * x, tall + 0.06, stem[3][2] + 0.006 * z], [stem[3][0] + 0.01 * x, tall + 0.12, stem[3][2] + 0.01 * z]], 0.007, 0.0012, 5);
    }
    return out;
  } },
};
export const POTTED_TYPES = Object.keys(POTTED);
const drawn = new Map(), RIM = 0.045;
function pottedPlant(type, b, d, h, roof = h) {
  const { pot: [foot, top, tall], stand = 0, share = 0.2, sides = 14, hang = 0, draw } = POTTED[type];   // hang = from the soil up to the hook in the ceiling
  if (!drawn.has(type)) { const g = draw(); drawn.set(type, { g, ...box(Object.values(g).flat()) }); }
  const { g, lo, hi } = drawn.get(type), rim = Math.min(RIM, tall * 0.16 + 0.008), up = stand + tall - (tall < 0.17 ? rim : RIM), whole = hang ? hang - lo[1] : hi[1] + up;
  const s = Math.min(h / whole, share * Math.min(b, d) / top), base = hang ? roof - h - lo[1] * h / whole - up * s : 0, soil = base + up * s;   // the pot follows the height and its radius is at most the share of the width
  const ring = (r, y) => NN(sides, (k) => [r * s * Math.cos(k / sides * TAU), base + y * s, r * s * Math.sin(k / sides * TAU)]), out = [];
  out.push({ f: "mesh", ...solid([ring(foot, stand), ring(foot + (top - foot) * 0.6, stand + tall * 0.45), ring(top, stand + tall), ring(top - 0.012, stand + tall), ring(top - 0.02, up - 0.01)], "b") });
  const earth = ring(top - 0.016, up); out.push({ f: "mesh", p: [...[0, soil, 0], ...earth.flat()], i: NN(sides, (k) => [0, 1 + (k + 1) % sides, 1 + k]).flat(), c: "soil" });
  if (stand) {
    const { out: legs, pipe } = pencil(1), r = top + 0.012; for (const a of [45, 135, 225, 315]) { const x = r * Math.cos(a * DEG), z = r * Math.sin(a * DEG); pipe("stand", [[x, 0, z], [x * 0.96, stand + 0.12, z * 0.96]], 0.006, 0.006, 4); }
    out.push({ f: "mesh", p: legs.stand.map((v) => v * s), i: NN(legs.stand.length / 3, (k) => k), c: "stand" }, { f: "mesh", ...solid([ring(foot * 0.6, stand - 0.012), ring(r - 0.002, stand - 0.012), ring(r - 0.002, stand), ring(foot * 0.6, stand)], "stand") });
  }
  if (hang) {
    const { out: cords, pipe } = pencil(1), knot = roof - 0.12 * s, y = base + (stand + tall) * s; for (const a of [90, 210, 330]) pipe("cord", [[top * s * Math.cos(a * DEG), y - 0.02 * s, top * s * Math.sin(a * DEG)], [0, knot, 0]], 0.0018, 0.0018, 3); pipe("cord", [[0, knot, 0], [0, roof, 0]], 0.003, 0.003, 4);
    out.push({ f: "mesh", p: cords.cord, i: NN(cords.cord.length / 3, (k) => k), c: "cord" });
  }
  // The stem stays in the middle of the pot: each side of it is stretched on its own.
  const wide = (v, k, size) => v * size / 2 / (v < 0 ? -lo[k] : hi[k]);
  for (const [c, p] of Object.entries(g)) out.push({ f: "mesh", c, i: NN(p.length / 3, (k) => k), p: p.map((v, k) => (k % 3 === 1 ? (hang ? soil + v * h / whole : Math.max(0.005, soil + v * (v > 0 ? (h - soil) / hi[1] : s))) : wide(v, k % 3, k % 3 ? d : b))) });
  return out;
}

export const pottedTemplates = () => Object.fromEntries(POTTED_TYPES.map((type) => [type, (b, d, h, roof) => pottedPlant(type, b, d, h, roof)]));
