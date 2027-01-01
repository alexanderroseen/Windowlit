import { carParts } from "./car-template.js";
import { ring } from "./former-delar.js";
import { few, solid } from "./home-templates-base.js";

/* A round disc standing on edge, with its axis along x. */
const circle = (n, f) => Array.from({ length: n }, (_, k) => f(Math.cos((2 * Math.PI * k) / n), Math.sin((2 * Math.PI * k) / n)));
const discX = (x1, x2, y, z, r, c, n = 16) => solid([x1, x2].map((x) => circle(n, (p, q) => [x, y + r * q, z + r * p])), c);
const NN = (n, f) => Array.from({ length: n }, (_, k) => f(k));
export const furnitureTemplates = ({ drawer, cyl }) => ({
  islandFull(b, d, h) {
    const o = [], top = Math.min(0.07, h * 0.08), pl = h * 0.045, cw = b - 0.25, cd = d - 0.14, cols = Math.max(2, Math.round(cw / 0.59)), colw = cw / cols;
    o.push(drawer(0, 0, 0, cw - 0.2, pl, cd - 0.2, "b"), drawer(0, pl, 0, cw, h - top - pl, cd, "a"), drawer(0, h - top, 0, b, top, d, "b"));
    for (const k of NN(cols, (k) => k)) {
      const x = -cw / 2 + (k + 0.5) * colw, fh = h - top - pl;
      for (const r of [0, 1, 2]) { const y = pl + r * fh / 3; o.push(drawer(x, y + 0.004, cd / 2 + 0.004, colw - 0.012, fh / 3 - 0.008, 0.012, "a"), drawer(x, y + fh / 6 - 0.01, cd / 2 + 0.014, colw * 0.6, 0.02, 0.02, "b")); }
      o.push(drawer(x, pl + 0.004, -cd / 2 - 0.004, colw - 0.012, fh - 0.008, 0.012, "a"), drawer(x + colw * 0.4, pl + fh * 0.3, -cd / 2 - 0.014, 0.02, fh * 0.35, 0.02, "b"));
    }
    return o;
  },
  powerRack(b, d, h) {
    /* b is the length of the bar; the rack stands between the weights. */
    const o = [], t = 0.05, w = Math.max(b * 0.5, b - 0.5), x = w / 2 - t / 2, z = d / 2 - t / 2;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) o.push(drawer(sx * x, 0, sz * z, t, h, t, "b"));
    for (const sx of [-1, 1]) o.push(drawer(sx * x, h - t, 0, t, t, d, "b"), drawer(sx * x, 0, 0, t, 0.04, d, "b"));
    o.push(drawer(0, h - t, z, w, t, t, "b"), drawer(0, h - t, -z, w, t, t, "b"), drawer(0, h - 0.2, -z, w - 2 * t, 0.035, 0.035, "a"));
    const by = h * 0.62; for (const sx of [-1, 1]) o.push(drawer(sx * (x - 0.07), by - 0.05, 0, 0.08, 0.05, 0.1, "a"));
    o.push(drawer(0, by, 0, b, 0.03, 0.03, "a"));
    for (const sx of [-1, 1]) for (const k of [0, 1]) o.push(discX(sx * (w / 2 + 0.03 + k * 0.05), sx * (w / 2 + 0.07 + k * 0.05), by + 0.015, 0, 0.2, "b"));
    return o;
  },
  weightBench(b, d, h) {
    return [drawer(0, h * 0.7, 0, b, h * 0.3, d, "a"), drawer(0, h * 0.62, 0, b * 0.9, h * 0.08, d * 0.3, "b"), drawer(-b * 0.4, 0, 0, 0.05, h * 0.62, d, "b"), drawer(b * 0.4, 0, 0, 0.05, h * 0.62, d, "b"), drawer(0, h * 0.45, 0, b * 0.8, 0.04, 0.04, "b")];
  },
  legPress(b, d, h) {
    const o = [drawer(-b / 2 + 0.04, 0, 0, 0.06, 0.05, d, "b"), drawer(b / 2 - 0.04, 0, 0, 0.06, 0.05, d, "b"), drawer(0, 0, -d / 2 + 0.05, b, 0.05, 0.1, "b"), drawer(0, 0, d / 2 - 0.05, b, 0.05, 0.1, "b")];
    o.push(drawer(0, h * 0.28, -d * 0.1, b * 0.45, 0.12, d * 0.3, "a"));
    for (const k of NN(4, (k) => k)) o.push(drawer(0, h * 0.4 + k * h * 0.12, -d * 0.4 + k * 0.05 - 0.05, b * 0.45, h * 0.12, 0.1, "a"));
    o.push(drawer(0, h * 0.3, d * 0.28, b * 0.75, h * 0.55, 0.05, "b"));
    for (const sx of [-1, 1]) { o.push(drawer(sx * (b / 2 - 0.1), 0.05, d * 0.28, 0.05, h - 0.05, 0.05, "b")); for (const k of [0, 1]) o.push(discX(sx * (b / 2 - 0.07 + k * 0.035), sx * (b / 2 - 0.04 + k * 0.035), h * 0.42, d * 0.28, Math.min(0.17, d * 0.2), "b")); }
    return o;
  },
  treadmill(b, d, h) {
    /* The belt runs along the longer side, with the panel at the left end or at the back. */
    const wide = b >= d, L = wide ? b : d, W = wide ? d : b, P = (l, y, s, len, high, w, c) => (wide ? drawer(l, y, s, len, high, w, c) : drawer(s, y, l, w, high, len, c));
    const o = [P(0, 0.08, 0, L, 0.1, W * 0.85, "b"), P(0.02, 0.18, 0, L * 0.9, 0.025, W * 0.7, "a")];
    for (const s of [-1, 1]) {
      o.push(P(0, 0.18, s * (W / 2 - 0.03), L * 0.95, 0.05, 0.06, "b"), P(-L * 0.38, 0.2, s * (W / 2 - 0.05), 0.04, h * 0.66, 0.04, "b"));
      for (const e of [-1, 1]) o.push(P(e * L * 0.42, 0, s * W * 0.36, 0.08, 0.08, 0.05, "b"));
    }
    o.push(P(-L * 0.4, h * 0.82, 0, 0.05, 0.05, W * 0.92, "b"), P(-L * 0.4, h * 0.8, 0, 0.08, h * 0.2, W * 0.55, "a"));
    return o;
  },
  dumbbellRack(b, d, h) {
    const o = [drawer(0, h * 0.35, 0, b, 0.03, d, "b"), drawer(0, h * 0.8, 0, b, 0.03, d, "b")];
    for (const sx of [-1, 1]) o.push(drawer(sx * (b / 2 - 0.03), 0, 0, 0.04, h * 0.85, d, "b"));
    const n = Math.max(2, Math.floor(b / 0.17)); for (const lv of [0.38, 0.83]) for (const k of NN(n, (k) => k)) o.push(drawer(-b / 2 + 0.1 + k * (b - 0.2) / Math.max(1, n - 1), h * lv, 0, 0.12, 0.1, d * 0.8, "a"));
    return o;
  },
  gymRings(b, d, h) {
    const o = [drawer(0, h - 0.04, 0, b, 0.04, 0.05, "b")], R = Math.min(d / 2, h * 0.25);
    for (const sx of [-1, 1]) {
      const { p, i } = ring(0, 0, 0, R, 0.03, 0.03, "a", 18), x = sx * b * 0.3, q = [];
      for (let k = 0; k < p.length; k += 3) q.push(x + p[k + 1] - 0.015, R + p[k], p[k + 2]);   // stood on edge
      for (let k = 0; k < i.length; k += 3) [i[k + 1], i[k + 2]] = [i[k + 2], i[k + 1]];
      o.push(drawer(x, 2 * R - 0.035, 0, 0.035, h - 2 * R, 0.01, "b"), { f: "mesh", c: "a", p: q, i });
    }
    return o;
  },
  carModel: (b, d, h) => carParts(b, d, h, { along: "x" }),
    logRack(b, d, h) {
      const o = [drawer(0, 0.06, 0, b, 0.03, d, "b")];
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) o.push(drawer(sx * (b / 2 - 0.015), 0, sz * (d / 2 - 0.015), 0.03, h, 0.03, "b"));
      const count = [Math.max(2, Math.round(b / 0.085)), Math.max(3, Math.round((h - 0.15) / 0.095))], [cols, rows] = few(1500, ...count), w = (b - 0.08) / cols, up = rows < count[1] ? (h - 0.15) / rows : 0.095;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) o.push(drawer(-b / 2 + 0.04 + w * (c + 0.5) + (r % 2 ? w * 0.18 : 0), 0.1 + r * up, 0, w * 0.7, up === 0.095 ? 0.066 : up * 0.7, d - 0.08, "a"));
      return o;
    },
    framedSofa(b, d, h) {
      const leg = 0.1, t = 0.04, sit = Math.min(0.4, h * 0.5), arm = 0.06, back = Math.min(0.16, d * 0.2), w = b - 2 * arm - 0.01;
      const o = [drawer(0, leg, 0, b, t, d, "a"), drawer(0, leg, -(d / 2 - 0.02), b, h - leg, 0.04, "a")];
      for (const sx of [-1, 1]) { o.push(drawer(sx * (b / 2 - arm / 2), leg, 0, arm, sit - leg + 0.12, d, "a")); for (const sz of [-1, 1]) o.push(drawer(sx * (b / 2 - 0.03), 0, sz * (d / 2 - 0.03), 0.04, leg, 0.04, "a")); }
      const n = b > 1.2 ? 2 : 1, cw = w / n;
      for (let k = 0; k < n; k++) { const x = -w / 2 + cw * (k + 0.5); o.push(drawer(x, leg + t, back / 2, cw - 0.01, 0.12, d - back - 0.06, "b"), drawer(x, leg + t + 0.12, -(d / 2 - back / 2 - 0.04), cw - 0.01, h - leg - t - 0.14, back, "b")); }
      return o;
    },
    cookerHood(b, d, h) {
      return [drawer(0, 0, 0, b, Math.min(0.15, h * 0.3), d, "a"), drawer(0, Math.min(0.15, h * 0.3), 0, Math.min(0.32, b * 0.4), h - Math.min(0.15, h * 0.3), Math.min(0.24, d * 0.6), "a")];
    },
    roundTub(b, d, H) {
      const h = H - 0.055;   // the lid and its handle lie on top
      const r = Math.min(b, d) / 2 - 0.02, o = [cyl(0, 0, 0, r - 0.02, r - 0.02, h * 0.82, "a", 32)];
      for (const t of [0.14, 0.36, 0.58]) o.push(cyl(0, h * t, 0, r + 0.015, r + 0.015, h * 0.17, "a", 32));
      o.push(cyl(0, h * 0.74, 0, r + 0.02, r + 0.02, h * 0.26, "b", 32), cyl(0, h, 0, r * 0.86, r * 0.86, 0.008, "water", 32), cyl(0, h, 0, r * 0.88, r * 0.88, 0.03, "q1", 32), drawer(0, h + 0.03, 0, r * 1.3, 0.025, 0.07, "q1"), drawer(r * 0.82, h * 0.45, 0, 0.05, 0.14, 0.2, "a"));
      return o;
    },
    spaPump(b, d, h) {
      return [drawer(0, 0, 0, b, h, d, "a"), drawer(0, h, 0, b * 0.8, 0.02, d * 0.8, "b"), drawer(b / 2 + 0.005, h * 0.45, 0, 0.01, h * 0.3, d * 0.5, "b")];
    },
    plateStack(b, d, h) {
    const o = [drawer(0, 0, 0, b, 0.03, d, "b"), cyl(0, 0, 0, 0.02, 0.02, h, "b", 8)];
    for (const k of NN(Math.max(2, Math.floor((h - 0.1) / 0.06)), (k) => k)) o.push(cyl(0, 0.05 + k * 0.06, 0, b * (k % 3 ? 0.36 : 0.45), b * (k % 3 ? 0.36 : 0.45), 0.04, "a", 14));
    return o;
  },
  liftPlatform(b, d, h) {
    return [drawer(0, 0, 0, b, h, d, "b"), drawer(0, h * 0.3, 0, b * 0.34, h * 0.7 + 0.005, d - 0.02, "a")];
  },
});
