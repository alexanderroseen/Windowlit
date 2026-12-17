// R6 (R-12): sakerna på tomten i katalogen (gruppen Utomhus). byggsats.js lägger ihop dem med MALL och ger
// formdelarna (lada, cyl, klot). Måtten i katalog.json är cm, i mallarna meter. Allt ryms inom bredd × djup × höjd.
export const LIES = new Set(["tiles"]);   // "ligger på marken", inte "står"

const count = (lengthM, step, max) => Math.max(1, Math.min(max, Math.round(lengthM / step)));
export const outdoorTemplates = ({ drawer, cyl, sphere }) => ({
  deciduous(b, d, h) {
    const R = Math.min(b, d) / 2, r = Math.min(R * 0.62, h * 0.3), st = Math.max(0.03, Math.min(0.16, h * 0.02)), y = h - 2 * r, out = [cyl(0, 0, 0, st * 1.3, st, y + r, "b", 8), sphere(0, y, 0, r)];
    for (let k = 0; k < 4; k++) { const v = k * 1.57 + 0.5, a = R - r * 0.85; out.push(sphere(Math.cos(v) * a, Math.max(0, y - r * (k % 2 ? 0.55 : 0.2)), Math.sin(v) * a, r * 0.85)); }
    return out;
  },
  conifer(b, d, h) {
    const R = Math.min(b, d) / 2, st = Math.min(0.6, h * 0.1), n = 4, hk = h - st, out = [cyl(0, 0, 0, Math.max(0.03, R * 0.09), Math.max(0.03, R * 0.09), st + 0.1, "b", 8)];
    for (let k = 0; k < n; k++) { const y = st + (hk * k) / (n + 0.6), r = R * (1 - k / (n + 0.3)); out.push(cyl(0, y, 0, r, k === n - 1 ? 0.01 : r * 0.3, k === n - 1 ? h - y : (hk / n) * 1.25, "a", 12)); }
    return out;
  },
  shrub(b, d, h) {
    const r = Math.min(b / 2, d / 2, h / 2), out = [sphere(0, h - 2 * r, 0, r)];
    for (const [sx, sz, s] of [[-1, -1, 0.7], [1, -0.6, 0.65], [0.7, 1, 0.7], [-0.8, 0.8, 0.6]]) out.push(sphere(sx * (b / 2 - r * s), 0, sz * (d / 2 - r * s), r * s));
    return out;
  },
  hedge(b, d, h) {   // sektioner med lite olika höjd, så att raden inte blir en slät låda
    const n = count(b, 0.5, 40), out = [];
    for (let k = 0; k < n; k++) out.push(drawer(-b / 2 + ((k + 0.5) * b) / n, 0, 0, b / n, h * (1 - 0.03 * ((k * 7) % 3)), d * (1 - 0.06 * ((k * 5) % 3))));
    return out;
  },
  flowerbed(b, d, h) {
    const j = Math.min(0.1, h * 0.35), nx = count(b, 0.4, 12), nz = count(d, 0.4, 4), r = Math.min((h - j) / 2, b / nx / 2, d / nz / 2) * 0.95, out = [drawer(0, 0, 0, b, j, d)];
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { const s = 1 - 0.12 * ((i * 3 + k * 5) % 4); out.push(sphere(-b / 2 + ((i + 0.5) * b) / nx, j - r * 0.15, -d / 2 + ((k + 0.5) * d) / nz, r * s, "b")); }
    return out;
  },
  raisedBed(b, d, h) {
    const t = Math.min(0.025, b / 6, d / 6);
    return [drawer(0, 0, d / 2 - t / 2, b, h, t), drawer(0, 0, -(d / 2 - t / 2), b, h, t), drawer(b / 2 - t / 2, 0, 0, t, h, d - 2 * t), drawer(-(b / 2 - t / 2), 0, 0, t, h, d - 2 * t), drawer(0, 0, 0, b - 2 * t, h * 0.82, d - 2 * t, "b")];
  },
  tiles(b, d, h) {
    const nx = count(b, 0.4, 30), nz = count(d, 0.4, 30), f = 0.012, out = [drawer(0, 0, 0, b, h * 0.6, d, "b")];
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) out.push(drawer(-b / 2 + ((i + 0.5) * b) / nx, 0, -d / 2 + ((k + 0.5) * d) / nz, b / nx - f, h, d / nz - f));
    return out;
  },
  fence(b, d, h) {
    const n = count(b, 0.13, 120), st = count(b, 2, 12), t = d / 3, out = [];
    for (let k = 0; k < n; k++) out.push(drawer(-b / 2 + ((k + 0.5) * b) / n, h * 0.06, d / 2 - t / 2, (b / n) * 0.7, h * 0.94, t));
    for (const y of [0.22, 0.75]) out.push(drawer(0, h * y, 0, b, Math.min(0.07, h * 0.1), t, "b"));
    for (let k = 0; k <= st; k++) out.push(drawer(-b / 2 + 0.04 + (k * (b - 0.08)) / st, 0, -(d / 2 - t / 2), Math.min(0.08, b / 4), h * 0.96, t, "b"));
    return out;
  },
  picnic(b, d, h) {
    const sk = d * 0.48, bd = d * 0.18, sh = h * 0.6, out = [drawer(0, h - 0.04, 0, b, 0.04, sk)];
    for (const s of [-1, 1]) {
      out.push(drawer(0, sh - 0.04, s * (d / 2 - bd / 2), b, 0.04, bd));
      const x = s * b * 0.36; out.push(drawer(x, sh - 0.12, 0, 0.05, 0.08, d - 0.04, "b"), drawer(x, 0, -sk * 0.35, 0.05, h - 0.04, 0.09, "b"), drawer(x, 0, sk * 0.35, 0.05, h - 0.04, 0.09, "b"));
      for (const z of [-1, 1]) out.push(drawer(x, 0, z * (d / 2 - bd / 2), 0.05, sh - 0.04, 0.07, "b"));
    }
    return out;
  },
  sunLounger(b, d, h) {   // ryggen i trappsteg bakåt (formdelarna kan inte luta)
    const sh = Math.min(0.32, h * 0.5), rd = d * 0.34, n = 5, out = [drawer(0, sh - 0.07, rd / 2, b, 0.07, d - rd)];
    for (let k = 0; k < n; k++) out.push(drawer(0, sh - 0.07 + ((h - sh) * k) / n, -d / 2 + rd - ((k + 0.5) * rd) / n, b, 0.07 + (h - sh) / n, rd / n));
    for (const sx of [-1, 1]) for (const z of [-d / 2 + 0.2 * d, d / 2 - 0.1 * d]) out.push(drawer(sx * (b / 2 - 0.04), 0, z, 0.04, sh - 0.07, 0.04, "b"));
    return out;
  },
  // HB-2e: lek och förråd på tomten
  trampoline(b, d, h) {
    const r = Math.min(b, d) / 2, y = h * 0.4, out = [cyl(0, y - 0.04, 0, r, r, 0.04, "b", 16), cyl(0, y, 0, r * 0.82, r * 0.82, 0.02, "a", 16)];
    for (let k = 0; k < 6; k++) { const x = Math.cos(k * 1.047) * (r - 0.04), z = Math.sin(k * 1.047) * (r - 0.04); out.push(cyl(x, 0, z, 0.025, 0.025, h, "b", 6)); }
    return out;
  },
  swing(b, d, h) {
    const out = [drawer(0, h - 0.08, 0, b, 0.08, 0.08, "b")];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) out.push(drawer(sx * (b / 2 - 0.05), 0, sz * (d / 2 - 0.05), 0.08, h - 0.08, 0.08, "b"));
    for (const x of [-b * 0.2, b * 0.2]) { out.push(drawer(x, 0.45, 0, 0.45, 0.04, 0.18)); for (const s of [-1, 1]) out.push(cyl(x + s * 0.2, 0.49, 0, 0.008, 0.008, h - 0.57, "b", 5)); }
    return out;
  },
  playhouse(b, d, h) {
    const wall = h * 0.65, out = [drawer(0, 0, 0, b * 0.9, wall, d * 0.9), drawer(0, 0, d * 0.45, b * 0.25, wall * 0.75, 0.02, "b")], n = 4;
    for (let k = 0; k < n; k++) out.push(drawer(0, wall + (k * (h - wall)) / n, 0, b * (1 - k / n), (h - wall) / n, d, "b"));
    return out;
  },
  sandbox(b, d, h) {
    const t = 0.1, out = [drawer(0, 0, 0, b - 2 * t, h * 0.7, d - 2 * t)];
    for (const s of [-1, 1]) out.push(drawer(0, 0, s * (d - t) / 2, b, h, t, "b"), drawer(s * (b - t) / 2, 0, 0, t, h, d - 2 * t, "b"));
    return out;
  },
  woodshed(b, d, h) {
    const r = 0.09, out = [drawer(0, h - 0.08, 0, b, 0.08, d, "b")];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) out.push(drawer(sx * (b / 2 - 0.05), 0, sz * (d / 2 - 0.05), 0.08, h - 0.08, 0.08, "b"));
    const cols = Math.max(2, Math.min(8, Math.floor((b - 0.2) / (2 * r)))), rows = Math.max(1, Math.min(6, Math.floor((h - 0.3) / (2 * r))));
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) out.push(drawer(-b / 2 + 0.1 + (i + 0.5) * ((b - 0.2) / cols), 0.04 + j * 2 * r, 0, 1.8 * r, 1.8 * r, d * 0.75));
    return out;
  },
  parasol(b, d, h) {
    const r = Math.min(b, d) / 2, t = Math.min(0.5, h * 0.2);
    return [cyl(0, 0, 0, Math.min(0.28, r), Math.min(0.28, r), 0.06, "b"), cyl(0, 0, 0, 0.022, 0.022, h - 0.03, "b", 8), cyl(0, h - t, 0, r, 0.03, t, "a", 8)];
  },
  kettleGrill(b, d, h) {
    const r = Math.min(b / 2, d / 2, h * 0.32), y = h - 2 * r - 0.04, out = [sphere(0, y, 0, r), cyl(0, y + 2 * r - 0.01, 0, 0.02, 0.02, 0.05, "b", 8), cyl(0, y + r - 0.01, 0, r * 1.0, r * 1.0, 0.02, "b", 16)];
    for (let k = 0; k < 3; k++) out.push(cyl(Math.cos(k * 2.09) * r * 0.6, 0, Math.sin(k * 2.09) * r * 0.6, 0.015, 0.015, y + r * 0.5, "b", 6));
    return out;
  },
});
