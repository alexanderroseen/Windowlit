/* Catalogue drawings: bathroom. */
import { N, few, curve, frame, model, ref, wheel } from "./home-templates-base.js";

const { PI, sin, cos, abs, min, max, round } = Math;

const TAP = 0.125;   // how far the tap reaches above the basin

const basin = (f, b, d, c, u1, u2, w1, w2, y, deep) => {
  const i = 0.05, g = y - deep, Y = [[u1, w1], [u2, w1], [u2, w2], [u1, w2]], I = [[u1 + i, w1 + i], [u2 - i, w1 + i], [u2 - i, w2 - i], [u1 + i, w2 - i]];
  f.sheet(c, [[0, b, 0, w1], [0, b, w2, d], [0, u1, w1, w2], [u2, b, w1, w2]].map(([p, q, r, s]) => [[p, r, y], [q, r, y], [q, s, y], [p, s, y]]).concat(N(4, (k) => { const j = (k + 1) % 4; return [[...Y[k], y], [...Y[j], y], [...I[j], g], [...I[k], g]]; }), [I.map((q) => [...q, g])]));
  for (const [p, q, r, s] of [[0, b, 0, 0.005], [0, b, d - 0.005, d], [0, 0.005, 0, d], [b - 0.005, b, 0, d]]) f.box(c, p, q, r, s, y - deep - 0.01 < 0 ? 0 : y - max(0.05, deep), y);
};
const tap = (f, c, u, w, y) => { f.rings(c, [[u, w, 0.022, 0.022, y], [u, w, 0.02, 0.02, y + 0.11]], 10); f.box(c, u - 0.012, u + 0.012, w - 0.13, w, y + 0.075, y + 0.097); f.box(c, u - 0.008, u + 0.008, w - 0.05, w + 0.03, y + 0.115, y + 0.125); };

export const drawings = () => ({
  tallCisternToilet: model((f, b, d, h) => {
    const u = b / 2, c = (d - 0.16) / 2, a = min(0.19, b / 2), s = min(0.42, h * 0.55), t = min(0.19, b / 2), r = d - 0.09;
    f.rings("a", [[u, c + 0.06, a * 0.55, c * 0.55, 0], [u, c + 0.05, a * 0.6, c * 0.62, s * 0.48], [u, c + 0.01, a * 0.95, c * 0.95, s * 0.9], [u, c, a, c, s]], 18);
    f.rings("a", [[u, c, a * 1.02, c, s + 0.002], [u, c, a * 1.02, c, s + 0.024], [u, c, a * 0.86, c * 0.86, s + 0.038]], 18); f.box("a", u - 0.11, u + 0.11, d - 0.22, d - 0.02, 0, s + 0.02);
    f.box("a", u - t, u + t, d - 0.19, d, s, h - 0.025); f.box("a", u - t - 0.006, u + t + 0.006, d - 0.196, d, h - 0.022, h); f.rings("b", [[u, r, 0.032, 0.02, h], [u, r, 0.032, 0.02, h + 0.008]], 10);
  }),
  /* The height of a washbasin includes its tap (TAP). */
  vanityUnit: model((f, b, d, H) => {
    const h = H - TAP, y = h - 0.055, z = max(0, h - 0.092), B = d - 0.004, [q1, q2, r1, r2] = [b * 0.2 + 0.03, b * 0.8 - 0.03, 0.08, d - 0.16]; f.box("b", 0.012, b - 0.012, 0.024, B, 0, z);
    for (const [p, q, r, s] of [[0.012, q1, 0.024, B], [q2, b - 0.012, 0.024, B], [q1, q2, 0.024, r1], [q1, q2, r2, B]]) f.box("b", p, q, r, s, z, y);   // room for the basin: the cabinet is not seen in it
    f.box("a", 0.01, b - 0.01, 0.002, 0.024, 0, y - 0.006); for (const u of [0.01, b - 0.016]) f.box("a", u, u + 0.006, 0.01, B, 0, y);
    basin(f, b, d, "basin", b * 0.2, b * 0.8, 0.05, d - 0.13, h, 0.09); tap(f, "metal", b / 2, d - 0.07, h);
  }),
  mirrorLightShelf: model((f, b, d, h) => {
    f.box("a", 0, b, d - 0.02, d, 0.02, h - 0.03); f.box("b", 0.03, b - 0.03, d - 0.024, d - 0.02, 0.06, h - 0.06); f.box("a", 0, b, d * 0.2, d, 0, 0.02); f.box("a", 0, b, 0, d, h - 0.03, h);
    const n = b > 0.6 ? 4 : 2; for (const k of N(n, (k) => k)) f.spot("light", b * (k + 0.5) / n, d * 0.4, h - 0.03);
  }),
  mirrorCabinet: model((f, b, d, h) => { f.box("a", 0, b, 0.006, d, 0, h); f.doors("b", max(1, round(b / 0.6)), 0, b, 0, h, 0.002, 0.006); }),
  rainShower: model((f, b, d, h) => {
    const u = b / 2, r = min(b / 2, 0.13); f.box("a", u - 0.01, u + 0.01, d - 0.04, d - 0.02, 0.04, h); f.box("a", u - 0.01, u + 0.01, r, d - 0.02, h - 0.02, h);
    f.rings("a", [[u, r, r, r, h - 0.05], [u, r, r, r, h - 0.035], [u, r, 0.02, 0.02, h - 0.01]], 16); f.box("a", 0, b, d - 0.06, d, 0, 0.04); f.box("b", u - 0.02, u + 0.02, d - 0.1, d - 0.04, h * 0.66, h * 0.69); f.tube("b", [[u + 0.03, d - 0.05, 0.04], [u + 0.09, d - 0.07, h * 0.3], [u + 0.02, d - 0.07, h * 0.67]], 0.006, 5);
  }),
  mosaicPanel: model((f, b, d, h) => {
    const [n, m] = few(5000, max(2, round(b / 0.06)), max(2, round(h / 0.06))), p = b / n, q = h / m, key = ["a", "a", "grey", "light", "b", "a", "a"]; f.box("grout", 0, b, d * 0.4, d, 0, h);
    for (const c of ["a", "grey", "light", "b"]) f.out.push(...(() => { const g = frame(b, d); g.sheet(c, N(n * m, (k) => k).filter((k) => key[((k % n) * 5 + ((k / n) | 0) * 3 + (k % n) * ((k / n) | 0)) % 7] === c).map((k) => { const u = (k % n) * p, y = ((k / n) | 0) * q; return [[u + 0.002, 0, y + 0.002], [u + p - 0.002, 0, y + 0.002], [u + p - 0.002, 0, y + q - 0.002], [u + 0.002, 0, y + q - 0.002]]; })); return g.out.filter((x) => x.p.length); })());
  }),
  compactBasin: model((f, b, d, H) => { const h = H - TAP; f.box("b", 0.02, b - 0.02, 0.03, d, 0, h - 0.14); f.box("a", 0, b, 0, d, h - 0.14, h - 0.105); basin(f, b, d, "a", 0.05, b - 0.05, 0.03, d - 0.07, h, 0.1); tap(f, "metal", b / 2, d - 0.035, h); }),
  bathShelfRail: model((f, b, d, h) => {
    f.box("a", 0, b, 0, d, h * 0.72, h * 0.75); f.box("a", 0, b, 0, 0.01, h * 0.75, h * 0.79); f.box("light", b * 0.55, b * 0.85, d * 0.5, d * 0.65, h * 0.75, h);
    f.box("metal", b * 0.45, b, d * 0.45, d * 0.6, h * 0.48, h * 0.505); f.box("b", b * 0.55, b * 0.9, d * 0.35, d * 0.7, 0, h * 0.5); f.box("metal", b * 0.08, b * 0.36, d * 0.1, d, h * 0.42, h * 0.445); f.box("light", b * 0.1, b * 0.34, 0, d * 0.85, h * 0.25, h * 0.42);
  }),
  /* Glass sauna door in a wooden frame with a long wooden handle. */
  saunaDoor: model((f, b, d, h) => {
    const { B } = ref(f, b, d, h, 71.2, 9.5, 205); B("a", 0, 6, 3.5, 9.5, 0, 205); B("a", 65.2, 71.2, 3.5, 9.5, 0, 205); B("a", 6, 65.2, 3.5, 9.5, 199, 205); B("a", 6, 65.2, 3.5, 9.5, 0, 8);
    B("b", 6, 65.2, 5.9, 7.1, 8, 199); B("a", 12, 59.3, 0, 2.5, 100, 109); for (const u of [13.4, 54.8]) B("a", u, u + 3, 2.5, 3.5, 103, 106);
  }),
  /* Bathtub built in behind a tiled front, with a shelf along the front and a white rim. */
  builtInBathtub: model((f, b, d, h) => {
    const { B } = ref(f, b, d, h, 148.7, 69.8, 57); B("a", 74.4, 148.7, 2, 69.8, 0, 52); B("a", 0, 74.4, 14, 69.8, 0, 52); B("shelf", 74.4, 148.7, 0, 22, 52, 55); B("shelf", 0, 74.4, 12, 22, 52, 55); B("b", 2, 146.7, 22, 29, 52, 57); B("b", 2, 146.7, 60.8, 67.8, 52, 57); B("b", 2, 8, 29, 60.8, 52, 57); B("b", 140.7, 146.7, 29, 60.8, 52, 57); B("inside", 8, 140.7, 29, 60.8, 52, 56);
  }),
  /* Thermostat mixer with a round knob at each end and a riser pipe. */
  thermostatMixer: model((f, b, d, h) => {
    const y = min(0.03, h * 0.05), r = min(d * 0.35, y); wheel(f, "a", b * 0.04, b * 0.96, d * 0.6, y, d * 0.32, y, 12); for (const [u, v] of [[0, 0.25], [0.75, 1]]) wheel(f, "b", b * u, b * v, d * 0.5, y, d * 0.5, y, 14);
    f.rings("a", [[b / 2, d * 0.65, 0.011, 0.011, y + r * 0.6], [b / 2, d * 0.65, 0.011, 0.011, h]], 10);
  }),
  /* Shower curtain on a quarter-round rail between two walls; the curtain is drawn to one side. */
  cornerShowerCurtain: model((f, b, d, h) => {
    const Q = (a, r = 1) => [b * r * 0.985 * sin(a), d - d * r * 0.985 * cos(a)], low = h * 0.98, n = 24, S = N(n + 1, (k) => Q(PI / 4 * (1 + k / n), k % 2 ? 0.93 : 1));
    f.pipe("b", N(13, (k) => [...Q(PI / 2 * k / 12, 0.99), h - 0.01]), 0.009, 6); f.sheet("a", S.slice(1).map((q, k) => [[...S[k], 0], [...q, 0], [...q, low], [...S[k], low]]));
  }),
  /* Bathrobe on a hook: sleeves along the sides and a belt round the waist. */
  bathrobeHook: model((f, b, d, h) => {
    const u = b / 2, y = h - 0.05, w = d * 0.52, R = (k, g, v) => [u, w, b * k, d * g, y * v]; f.box("b", u - 0.012, u + 0.012, d - 0.006, d, h - 0.06, h); f.pipe("b", [[u, d - 0.006, h - 0.04], [u, w, h - 0.045], [u, w - 0.015, h - 0.015]], 0.005, 6);
    f.rings("a", [R(0.38, 0.42, 0), R(0.4, 0.44, 0.03), R(0.36, 0.42, 0.3), R(0.3, 0.38, 0.56), R(0.33, 0.44, 0.76), R(0.27, 0.42, 0.9), R(0.1, 0.24, 0.985), R(0.03, 0.1, 1)], 16);
    f.rings("belt", [R(0.315, 0.4, 0.55), R(0.325, 0.42, 0.565), R(0.325, 0.42, 0.585), R(0.315, 0.4, 0.6)], 16); for (const s of [-1, 1]) { f.pipe("a", curve([[u + s * b * 0.24, w, y * 0.9], [u + s * b * 0.38, w, y * 0.76], [u + s * b * 0.415, w - d * 0.06, y * 0.58], [u + s * b * 0.4, w - d * 0.1, y * 0.42]], 2), min(0.05, b * 0.085), 8); f.pipe("belt", [[u + s * 0.025, w - d * 0.44, y * 0.57], [u + s * 0.05, w - d * 0.48, y * 0.3]], 0.008, 5); }
    f.sheet("belt", [[[u - 0.045, w - d * 0.27, y * 0.96], [u + 0.045, w - d * 0.27, y * 0.96], [u + 0.012, w - d * 0.45, y * 0.62], [u - 0.012, w - d * 0.45, y * 0.62]]], [0]);
  }),
  /* Round hooks in a row on the wall, with towels on every second one. */
  towelHooks: model((f, b, d, h) => {
    const n = max(1, round(b / (h > 0.75 ? 0.3 : 0.12))), s = b / n, y = h - 0.018, q = min(n > 1 ? s * 1.05 : b / 2, 0.17), row = (u, k, v, g) => [[-1, d], [-0.45, d * 0.3], [0, 0], [0.5, d * 0.34], [1, d]].map(([a, w]) => [u + a * k, d - (d - w) * g, v]);
    for (const k of N(n, (k) => k)) {
      const u = n > 1 ? q + k * ((n % 2 ? b - q : b - 0.018) - q) / (n - 1) : b / 2, on = k % 2 === 0; f.pipe("b", [[u, d, y], [u, d - 0.03, y]], 0.006, 6); f.pipe("b", [[u, d - 0.03, y], [u, d - 0.045, y]], 0.018, 12); if (!on) continue;
      const low = n > 1 && k % 4 ? h * 0.18 : 0, H = y - low, P = (v) => row(u, q * (v > 0.75 ? 0.16 + (1 - v) * 2.9 : 0.885 + (0.75 - v) * 0.153), low + H * v, v > 0.75 ? 0.45 + (1 - v) * 1.4 : 0.8 + (0.75 - v) * 0.267); f.loft("a", [0, 0.2, 0.75, 0.9, 1].map(P));
      for (const v of [0.08, 0.2, 0.32, 0.44, 0.56, 0.68]) f.sheet("stripe", N(4, (j) => { const [l, m] = [P(v), P(v + 0.03)], o = (z) => [z[0], z[1] - 0.002, z[2]]; return [o(l[j]), o(l[j + 1]), o(m[j + 1]), o(m[j])]; }), [0]);
    }
  }),
  /* Toilet roll on a holder with a bent arm. */
  toiletRollHolder: model((f, b, d, h) => {
    const r = min(d * 0.5, h * 0.42), y = r, w = r, l = min(0.1, b * 0.75); f.pipe("a", [[b - 0.02, d, h - 0.02], [b - 0.02, d - 0.008, h - 0.02]], 0.02, 12); f.pipe("a", [[b - 0.02, d, h - 0.02], [b - 0.02, w + 0.01, h - 0.02], [b - 0.014, w, h - 0.035], [b - 0.008, w, y + 0.012], [b - 0.02, w, y], [0, w, y]], 0.005, 6);
    wheel(f, "b", 0.012, 0.012 + l, w, y, r, r, 18); for (const u of [0.0115, 0.0125 + l]) wheel(f, "core", u - 0.0005, u + 0.0005, w, y, r * 0.38, r * 0.38, 12);
  }),
  /* Toilet brush in a round cup. */
  toiletBrush: model((f, b, d, h) => { const c = (r, y) => [b / 2, d / 2, b / 2 * r, d / 2 * r, y]; f.rings("a", [c(0.86, 0), c(1, h * 0.03), c(1, h * 0.3), c(0.9, h * 0.32), c(0.3, h * 0.325)], 16); f.rings("b", [c(0.14, h * 0.32), c(0.14, h * 0.6), c(0.2, h * 0.64), c(0.2, h * 0.97), c(0.1, h)], 10); }),
  /* Round pedal bin with a domed lid. */
  pedalBin: model((f, b, d, h) => {
    const e = min(0.03, d * 0.13), D = d - e, c = (r, y) => [b / 2, e + D / 2, b / 2 * r, D / 2 * r, y]; f.rings("b", [c(0.94, 0), c(0.94, h * 0.05)], 20); f.rings("a", [c(0.92, h * 0.05), c(0.96, h * 0.8)], 20); f.rings("b", [c(0.97, h * 0.8), c(0.97, h * 0.82)], 20);
    f.rings("a", [c(1, h * 0.82), c(1, h * 0.88), c(0.86, h * 0.95), c(0.5, h * 0.99), c(0.12, h)], 20); f.box("b", b / 2 - 0.025, b / 2 + 0.025, 0, e + D * 0.12, h * 0.03, h * 0.055);
  }),
  /* Low step stool with splayed sides. */
  stepStool: model((f, b, d, h) => {
    const t = 0.012, i = b * 0.08, j = d * 0.08, y = h - 0.025; f.soft("a", i / 2, b - i / 2, j / 2, d - j / 2, y, h, 0.01); f.box("b", i + 0.015, b - i - 0.015, j + 0.015, d - j - 0.015, h - 0.001, h + 0.001);
    for (const s of [0, 1]) { const U = (u) => (s ? b - u : u), leg = (g) => [[U(g), 0, 0], [U(g), d * 0.26, 0], [U(g + i * 0.45), d * 0.34, h * 0.5], [U(g + i * 0.45), d * 0.66, h * 0.5], [U(g), d * 0.74, 0], [U(g), d, 0], [U(g + i), d - j, y], [U(g + i), j, y]], [o, q] = [leg(0), leg(t)], face = (l) => [[0, 1, 2, 7], [4, 5, 6, 3], [2, 3, 6, 7]].map((k) => k.map((v) => l[v])); f.sheet("a", [...face(o), ...face(q), ...o.map((v, k) => [v, o[(k + 1) % 8], q[(k + 1) % 8], q[k]])]); }
    f.box("a", i, b - i, j, j + t, h * 0.55, y); f.box("a", i, b - i, d - j - t, d - j, h * 0.55, y);
  }),
  /* Fixed glass beside a shower: a profile at the wall and a thin stay from the free corner up to the ceiling. */
  showerGlassStay: model((f, b, d, h) => {
    const y = h * 5 / 6, e = min(0.02, b * 0.05), w = d / 2, t = min(0.006, d * 0.4); f.box("glassb", e, b - 0.002, w - t / 2, w + t / 2, 0.006, y); f.box("a", 0, e, 0, d, 0, y); f.box("a", 0, b, w - t, w + t, 0, 0.012); f.box("a", b - 0.03, b, 0, d, y - 0.035, y + 0.005); f.pipe("a", [[b - 0.015, w, y], [b - 0.015, w, h - 0.006]], 0.006, 8); f.pipe("a", [[b - 0.015, w, h - 0.006], [b - 0.015, w, h]], min(0.018, max(0.008, d / 2)), 12);
  }),
  /* Bidet that stands on the floor against the wall: a bowl with a round front, a tap and a drain. */
  bidet: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 37, 56, 52), o = (s, front, back, y) => [...N(13, (k) => [18.5 - 18.5 * s * cos(PI * k / 12), 22 - (22 - front) * sin(PI * k / 12), y]), [18.5 + 18.5 * s, back, y], [18.5 - 18.5 * s, back, y]];
    R.loft("a", [o(0.66, 12, 56, 0), o(0.64, 13, 56, 5), o(0.74, 9, 56, 20), o(0.96, 1.6, 56, 34), o(1, 0, 56, 38.4), o(0.97, 0.8, 56, 40), o(0.78, 4.6, 42, 40), o(0.7, 6.4, 40, 36), o(0.42, 13, 32, 29)]);
    R.ring("b", 18.5, 24, [[2.4, 29], [2.4, 29.6]], 12); R.ring("b", 18.5, 49, [[2.6, 40], [2.2, 41], [2, 47.6], [2, 48.6]], 12); R.pipe("b", [[18.5, 48.4, 45], [18.5, 38, 46.6], [18.5, 36.8, 44.6]], [0.013, 0.011, 0.01], 8); R.loft("b", [[[17.4, 50, 48.4], [19.6, 50, 48.4], [19.6, 50.8, 48.4], [17.4, 50.8, 48.4]], [[17.8, 42, 51.4], [19.2, 42, 51.4], [19.2, 42.4, 52], [17.8, 42.4, 52]]]);
  }),
  /* Urinal on the wall: a bowl with a lip, two sides that slope back and a drain. */
  urinal: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 35.5, 38.5, 62), D = 38.5, o = (s, front, back, y) => [...N(11, (k) => [17.75 - 17.75 * s * cos(PI * k / 10), 20 - (20 - front) * sin(PI * k / 10), y]), [17.75 + 17.75 * s, back, y], [17.75 - 17.75 * s, back, y]];
    R.loft("a", [o(0.5, 15, D, 0), o(0.74, 8, D, 5), o(0.94, 1.4, D, 14), o(1, 0, D, 19), o(0.98, 0.6, D, 20.4), o(0.82, 4, 33, 20.4), o(0.72, 6.4, 32, 15), o(0.4, 13, 28, 9)]); R.ring("b", 17.75, 20, [[2.6, 9], [2.6, 9.5]], 12);
    for (const [p, q] of [[0, 3.4], [32.1, 35.5]]) R.loft("a", [p, q].map((u) => { const i = u < 1 || u > 35 ? 0.8 : 0; return [[u, 17 + i, 20], [u, D, 20], [u, D, 62 - i], [u, 27 + i, 62 - i], [u, 19 + i, 42]]; })); R.B("a", 3.2, 32.3, 33, D, 19, 62); R.loft("a", [3.2, 32.3].map((u) => [[u, 27, 57], [u, 34, 54], [u, 34, 62], [u, 27, 62]]));
    R.ring("b", 17.75, 30.5, [[2.2, 54.4], [1.8, 57]], 10);
  }),
  /* Bathroom scale: a plate of glass on four feet with a display and two fields for the feet. */
  bathroomScale: model((f, b, d, h) => {
    const R = ref(f, b, d, h, 30, 30, 2); for (const u of [5, 25]) for (const w of [5, 25]) R.ring("b", u, w, [[2.6, 0], [2.6, 1.2]], 10); R.soft("a", 0, 30, 0, 30, 1.1, 1.7, 0.006); R.B("b", 9.5, 20.5, 23, 28, 1.6, 1.86); R.B("digit", 12, 18, 24.2, 26.8, 1.8, 2); for (const u of [3.5, 19]) R.B("b", u, u + 7.5, 4, 20, 1.6, 1.86);
  }),
  /* Squat toilet: a pan with ribbed places for the feet on both sides of the bowl. In a floor, only the top is seen: make it lower. */
  squatToilet: model((f, b, d, h) => {
    const u = b / 2, w = d * .5, y = h - .008, ru = b * .16, rw = d * .37, c = Math.atan2(d / 2, b / 2), A = [...N(24, (k) => 2 * PI * k / 24), c, PI - c, PI + c, 2 * PI - c].sort((p, q) => p - q), n = A.length, deep = min(h * .75, .17);
    const edge = (a, z) => { const k = 1 / max(abs(cos(a)) / (b / 2), abs(sin(a)) / (d / 2)); return [u + k * cos(a), d / 2 + k * sin(a), z]; }, oval = (a, k, z) => [u + ru * k * cos(a), w + rw * k * sin(a), z], band = (p, q) => A.map((a, k) => { const g = A[(k + 1) % n]; return [p(a), p(g), q(g), q(a)]; });
    f.sheet("a", [...band((a) => edge(a, 0), (a) => edge(a, y)), ...band((a) => edge(a, y), (a) => oval(a, 1.12, y)), ...band((a) => oval(a, 1.12, y), (a) => oval(a, 1.06, h)), ...band((a) => oval(a, 1.06, h), (a) => oval(a, 1, y)), ...band((a) => oval(a, 1, y), (a) => oval(a, .72, h - deep))], [0]); f.sheet("water", [A.map((a) => oval(a, .72, h - deep))], [0]);
    f.sheet("dark", [N(12, (k) => [u + .03 * cos(2 * PI * k / 12), d * .75 + .03 * sin(2 * PI * k / 12), h - deep + .002])], [0]);
    for (const q of [0, 1]) N(8, (k) => { const v = d * (.36 + .045 * k), p = q ? b * .73 : b * .06; f.box("b", p, p + b * .21, v, v + d * .025, y, y + .006); });
  }),
});

/* Copied from catalog.json by: node tests/check-catalogue.mjs --write */
export const rows = {
  tallCisternToilet: {"group":"Bathroom","m":[38,67,80],"f":["#f6f6f2","#9aa0a8"],"modeKey":"floor","template":"tallCisternToilet"},
  vanityUnit: {"group":"Bathroom","m":[100,50,55],"f":["#fbf9f4","#c4c1b9"],"modeKey":"floor","mount":"wall","up":32,"template":"vanityUnit","pal":{"basin":"#f6f6f2","metal":"#9aa0a8"}},
  mirrorLightShelf: {"group":"Bathroom","m":[80,16,80],"f":["#fbf9f4","#b9cdd8"],"modeKey":"floor","mount":"wall","up":110,"template":"mirrorLightShelf","pal":{"light":"#fff3d6"}},
  mirrorCabinet: {"group":"Bathroom","m":[60,14,80],"f":["#fbf9f4","#b9cdd8"],"modeKey":"floor","mount":"wall","up":115,"template":"mirrorCabinet"},
  rainShower: {"group":"Bathroom","m":[26,42,120],"f":["#9aa0a8","#9aa0a8"],"modeKey":"floor","mount":"wall","up":95,"template":"rainShower"},
  mosaicPanel: {"group":"Bathroom","m":[36,2,240],"f":["#2f3033","#f2f2ed"],"modeKey":"floor","template":"mosaicPanel","pal":{"grey":"#74767b","light":"#a3a8b1","grout":"#8a857d"}},
  compactBasin: {"group":"Bathroom","m":[54,26,70],"f":["#f6f6f2","#151517"],"modeKey":"floor","template":"compactBasin","pal":{"metal":"#9aa0a8"}},
  bathShelfRail: {"group":"Bathroom","m":[40,11,65],"f":["#151517","#b4b5b7"],"modeKey":"floor","mount":"wall","up":120,"template":"bathShelfRail","pal":{"light":"#f2f2ed","metal":"#9aa0a8"}},
  saunaDoor: {"group":"Bathroom","m":[71.2,9.5,205],"f":["#b98d5e","#6f757c"],"modeKey":"floor","template":"saunaDoor"},
  builtInBathtub: {"group":"Bathroom","m":[148.7,69.8,57],"f":["#d9d6cd","#ffffff"],"modeKey":"floor","template":"builtInBathtub","pal":{"shelf":"#f6f6f2","inside":"#a3aab3"}},
  thermostatMixer: {"group":"Bathroom","m":[22,8,110],"f":["#b9bdc2","#8f959c"],"modeKey":"floor","mount":"wall","up":85,"template":"thermostatMixer"},
  cornerShowerCurtain: {"group":"Bathroom","m":[80,80,190],"f":["#f4f3ef","#9aa0a8"],"modeKey":"floor","template":"cornerShowerCurtain"},
  bathrobeHook: {"group":"Bathroom","m":[45,18,125],"f":["#ece9e0","#9aa0a8"],"modeKey":"floor","mount":"wall","up":55,"template":"bathrobeHook","pal":{"belt":"#d6d1c4"}},
  towelHooks: {"group":"Bathroom","m":[60,10,60],"f":["#f6f6f2","#2f3033"],"modeKey":"floor","mount":"wall","up":110,"template":"towelHooks","pal":{"stripe":"#50525b"}},
  toiletRollHolder: {"group":"Bathroom","m":[14,11,14],"f":["#9aa0a8","#fdfbf6"],"modeKey":"floor","mount":"wall","up":65,"template":"toiletRollHolder","pal":{"core":"#b9ab95"}},
  toiletBrush: {"group":"Bathroom","m":[10,10,38],"f":["#f6f6f2","#2f3033"],"modeKey":"floor","template":"toiletBrush"},
  pedalBin: {"group":"Bathroom","m":[20,24,29],"f":["#f6f6f2","#50525b"],"modeKey":"floor","template":"pedalBin"},
  stepStool: {"group":"Bathroom","m":[38,28,22],"f":["#fdfbf6","#dfe1da"],"modeKey":"floor","template":"stepStool"},
  showerGlassStay: {"group":"Bathroom","m":[90,3,240],"f":["#9aa0a8","#9ccbea"],"modeKey":"floor","template":"showerGlassStay"},
  bidet: {"group":"Bathroom","m":[37,56,52],"f":["#f4f4f2","#b9bec3"],"modeKey":"floor","template":"bidet"},
  urinal: {"group":"Bathroom","m":[35.5,38.5,62],"f":["#f4f4f2","#b9bec3"],"modeKey":"floor","mount":"wall","up":45,"template":"urinal"},
  bathroomScale: {"group":"Bathroom","m":[30,30,2],"f":["#e6ecee","#9aa3a8"],"modeKey":"floor","pal":{"digit":"#2b3236"},"template":"bathroomScale"},
  squatToilet: {"group":"Bathroom","m":[45,60,21],"f":["#f4f4f2","#dfe1e2"],"modeKey":"floor","pal":{"water":"#c3d6dc","dark":"#5a6066"},"template":"squatToilet"},
};
