import { solid } from "./garden-templates.js";
const NN = (n, f) => Array.from({ length: n }, (_, k) => f(k));

function leaf(x, y, z, a, L, W, up, drop, c = "a", w0 = 0.55) {
  const ca = Math.cos(a), sa = Math.sin(a), n = 6, th = 0.006;
  const rings = NN(n + 1, (k) => {
    const t = k / n, r = L * t, w = (W / 2) * Math.pow(Math.sin(Math.PI * (w0 + (1 - w0) * t) * Math.min(1, t * 1.25 + 0.05)), 0.8) * (k === n ? 0.02 : 1), yy = y + up * t - drop * t * t;
    const cx = x + ca * r, cz = z + sa * r, px = -sa * w, pz = ca * w;
    return [[cx + px, yy, cz + pz], [cx, yy + th, cz], [cx - px, yy, cz - pz], [cx, yy - th, cz]];
  });
  return { f: "mesh", ...solid(rings, c) };
}
const fan = (n, f) => NN(n, (k) => f(k, (k / n) * Math.PI * 2 + (k % 2) * 0.2));
export const plantTemplates = ({ cyl }) => {
  const pot = (r, h, c = "b") => [cyl(0, 0, 0, r * 0.7, r, h, c, 16), cyl(0, h - 0.015, 0, r * 0.92, r * 0.92, 0.02, "b", 16)];
  return {
    monstera(b, d, h) {
      const r = Math.min(b, d) / 2, ph = Math.min(0.3, h * 0.25), out = pot(r * 0.5, ph);
      fan(9, (k, a) => { const hh = ph + (h - ph) * (0.35 + 0.55 * ((k * 5) % 9) / 8), L = r * (0.9 + 0.2 * (k % 3) / 2);
        out.push(cyl(Math.cos(a) * r * 0.1, ph, Math.sin(a) * r * 0.1, 0.012, 0.008, hh - ph, "y0", 5), leaf(Math.cos(a) * r * 0.12, hh, Math.sin(a) * r * 0.12, a, L, L * 0.95, 0.05, 0.2 * L, "a", 0.3)); });
      return out;
    },
    palm(b, d, h) {
      const r = Math.min(b, d) / 2, ph = Math.min(0.35, h * 0.22), th = h * 0.34, out = [...pot(r * 0.45, ph), cyl(0, ph, 0, 0.05, 0.07, th - ph, "y0", 10)];
      const fronds = 14;
      for (let k = 0; k < fronds; k++) {
        const a = (k / fronds) * Math.PI * 2 + (k % 2) * 0.15, L = r * (1.25 + 0.3 * (k % 3) / 2), up = h * (0.62 - 0.12 * (k % 4)), drop = L * 0.45, ca = Math.cos(a), sa = Math.sin(a);
        for (let m = 1; m <= 15; m++) {
          const t = m / 15, rr = L * t, yy = th + up * t - drop * t * t, x = ca * rr, z = sa * rr, ll = L * 0.3 * Math.sin(Math.PI * (0.25 + 0.75 * (1 - t) * 0.9 + 0.1));
          for (const sd of [-1, 1]) out.push(leaf(x, yy, z, a + sd * 0.95, ll, 0.04, 0.05, ll * 0.15, "a", 0.2));
        }
        out.push(leaf(0, th, 0, a, L * 0.97, 0.012, up, drop, "y0", 0.9));
      }
      return out;
    },
    yucca(b, d, h) {
      const r = Math.min(b, d) / 2, ph = Math.min(0.3, h * 0.2), th = h * 0.55, out = [...pot(r * 0.5, ph), cyl(0, ph, 0, 0.045, 0.05, th - ph, "y0", 8)];
      fan(18, (k, a) => out.push(leaf(0, th, 0, a, r * (0.7 + 0.3 * (k % 3) / 2), r * 0.1, h * (0.4 - 0.1 * (k % 3)), r * 0.25, "a", 0.2)));
      return out;
    },
    strelitzia(b, d, h) {
      const r = Math.min(b, d) / 2, ph = Math.min(0.3, h * 0.2), out = pot(r * 0.5, ph);
      fan(7, (k, a) => { const sh = h * (0.55 + 0.1 * (k % 3)); out.push(cyl(Math.cos(a) * r * 0.2, ph, Math.sin(a) * r * 0.2, 0.012, 0.01, sh - ph, "y0", 5), leaf(Math.cos(a) * r * 0.2, sh, Math.sin(a) * r * 0.2, a, r * 0.95, r * 0.5, h * 0.3, r * 0.1, "a", 0.35)); });
      return out;
    },
    alocasia(b, d, h) {
      const r = Math.min(b, d) / 2, ph = Math.min(0.28, h * 0.2), out = pot(r * 0.5, ph);
      fan(6, (k, a) => { const sh = h * (0.6 + 0.1 * (k % 3)); out.push(cyl(Math.cos(a) * r * 0.15, ph, Math.sin(a) * r * 0.15, 0.014, 0.01, sh - ph, "y0", 5), leaf(Math.cos(a) * r * 0.18, sh, Math.sin(a) * r * 0.18, a, r * 0.85, r * 0.7, 0.03, r * 0.25, "a", 0.25)); });
      return out;
    },
    fern(b, d, h) {
      const r = Math.min(b, d) / 2, ph = Math.min(0.25, h * 0.25), out = pot(r * 0.5, ph);
      fan(16, (k, a) => out.push(leaf(0, ph, 0, a, r * (0.85 + 0.3 * (k % 3) / 2), r * 0.2, (h - ph) * (0.55 + 0.25 * (k % 2)), r * 0.6, "a", 0.1)));
      return out;
    },
    thujaSmaragd(b, d, h) {
      const r = Math.min(b, d) / 2, out = [cyl(0, 0, 0, 0.04, 0.05, h * 0.12, "y0", 6)], n = 7;
      for (let k = 0; k < n; k++) { const y0 = h * 0.08 + (k / n) * h * 0.9, rr = r * (1 - 0.75 * (k / n)) * (0.92 + 0.08 * (k % 2)); out.push(cyl(0, y0, 0, rr, rr * 0.55, h * 0.9 / n * 1.7, "a", 12)); }
      out.push(cyl(0, h * 0.94, 0, r * 0.2, 0.01, h * 0.06, "a", 8));
      return out;
    },
    deciduous(b, d, h) {
      const r = Math.min(b, d) / 2, th = h * 0.42, out = [cyl(0, 0, 0, 0.1 * (h / 5), 0.14 * (h / 5), th, "y0", 8)];
      [[0.0, 0.62], [0.18, 0.9], [0.36, 1], [0.56, 0.82], [0.76, 0.5]].forEach(([f, k]) => out.push(cyl(0, th * 0.8 + f * (h - th * 0.8), 0, r * k, r * k * 0.8, (h - th * 0.8) * 0.26, "a", 12)));
      return out;
    },
    conifer(b, d, h) {
      const r = Math.min(b, d) / 2, n = 9, out = [cyl(0, 0, 0, 0.06 * (h / 6), 0.1 * (h / 6), h * 0.3, "y0", 8)];
      for (let k = 0; k < n; k++) { const f = k / n, rr = r * (1 - 0.88 * f) * (0.92 + 0.08 * (k % 2)); out.push(cyl(0, h * 0.18 + f * h * 0.78, 0, rr, rr * 0.45, h * 0.78 / n * 1.8, "a", 12)); }
      return out;
    },
  };
};
