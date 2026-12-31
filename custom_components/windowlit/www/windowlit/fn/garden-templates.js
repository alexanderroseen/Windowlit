const N = (n, f) => Array.from({ length: n }, (_, k) => f(k));

export function solid(rings, c) {
  const p = [], i = [], m = rings[0].length;
  for (const r of rings) for (const q of r) p.push(...q);
  for (let k = 0; k < rings.length - 1; k++) for (let j = 0; j < m; j++) { const a = k * m + j, b = k * m + (j + 1) % m, d = (k + 1) * m + j, e = (k + 1) * m + (j + 1) % m; i.push(a, b, e, a, e, d); }
  const cap = (k, flip) => { for (let j = 1; j < m - 1; j++) i.push(...(flip ? [k * m, k * m + j + 1, k * m + j] : [k * m, k * m + j, k * m + j + 1])); };
  cap(0, false); cap(rings.length - 1, true);
  let v = 0; for (let t = 0; t < i.length; t += 3) { const [a, b, d] = [i[t], i[t + 1], i[t + 2]].map((k) => p.slice(k * 3, k * 3 + 3)); v += (a[0] * (b[1] * d[2] - b[2] * d[1]) - a[1] * (b[0] * d[2] - b[2] * d[0]) + a[2] * (b[0] * d[1] - b[1] * d[0])); }
  if (v < 0) for (let t = 0; t < i.length; t += 3) [i[t + 1], i[t + 2]] = [i[t + 2], i[t + 1]];
  return { f: "mesh", c, p, i };
}

const vault = (x, y, z0, z1, w, h, c, n = 14) => solid([z0, z1].map((z) => [...N(n + 1, (k) => { const a = Math.PI * k / n; return [x + Math.cos(a) * w / 2, y + Math.sin(a) * h, z]; })]), c);

const frustum = (x, y, z, w1, d1, w2, d2, h, c, dz2 = 0) => solid([[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + a * w1 / 2, y, z + b * d1 / 2]), [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + a * w2 / 2, y + h, z + dz2 + b * d2 / 2])], c);

const vaultX = (x0, x1, y, z, d, h, c, n = 12) => solid([x0, x1].map((x) => N(n + 1, (k) => { const a = Math.PI * k / n; return [x, y + Math.sin(a) * h, z + Math.cos(a) * d / 2]; })), c);

/* A log that lies along z. */
const log = (x, y, l, r) => solid([-l / 2, l / 2].map((z) => N(6, (k) => { const a = Math.PI * k / 3 + x * 9; return [x + r * Math.cos(a), y + r * Math.sin(a), z]; })), "a");

function loungeSeat(b, d, h, drawer, arms) {
  const sh = h * 0.5, out = [], arm = arms ? Math.min(0.13, b * 0.15) : 0, n = Math.max(1, Math.round((b - 2 * arm) / 0.7)), iw = b - 2 * arm;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) out.push(drawer(sx * (b / 2 - 0.04), 0, sz * (d / 2 - 0.04), 0.05, sh * 0.6, 0.05));
  out.push(drawer(0, sh * 0.6, 0, b, sh * 0.4 - 0.04, d));
  for (const k of N(4, (k) => k)) out.push(drawer(0, sh * 0.6 + 0.02 + k * (sh * 0.4 - 0.08) / 4, d / 2 + 0.003, b - 0.04, 0.012, 0.004, "b"));
  for (const k of N(n, (k) => k)) out.push(drawer(-iw / 2 + (k + 0.5) * iw / n, sh - 0.04, 0.08, iw / n - 0.012, 0.13, d - 0.2, "b"));
  out.push(drawer(0, sh - 0.04, -d / 2 + 0.02, b, h - sh + 0.04, 0.05));
  for (const k of N(n, (k) => k)) for (const j of N(3, (j) => j)) out.push(drawer(-iw / 2 + (k + 0.5) * iw / n, sh + 0.09 + j * (h - sh - 0.12) / 3, -d / 2 + 0.07 + j * 0.035, iw / n - 0.012, (h - sh - 0.12) / 3 + 0.01, 0.1 - j * 0.02, "b"));
  if (arms) for (const sx of [-1, 1]) out.push(drawer(sx * (b / 2 - arm / 2), sh - 0.04, 0, arm, 0.2, d, "a"), drawer(sx * (b / 2 - arm / 2), sh + 0.16, 0, arm + 0.02, 0.04, d - 0.04, "b"));
  return out;
}
export const gardenTemplates = ({ drawer, cyl, sphere, beam, ring }) => ({
  plankDeck(b, d, h) {
    const out = [], bw = 0.12, gap = 0.006, rows = Math.max(1, Math.floor(d / (bw + gap))), pitch = d / rows, top = 0.028, segs = Math.max(1, Math.ceil(b / 2.4));
    for (const r of N(rows, (r) => r)) { const z = -d / 2 + (r + 0.5) * pitch; for (const k of N(segs, (k) => k)) { const off = (r % 2) * (b / segs) / 2, a = -b / 2 + (k * b) / segs, e = -b / 2 + ((k + 1) * b) / segs; const x0 = Math.max(-b / 2, a + (k ? off : 0)), x1 = Math.min(b / 2, e + (k < segs - 1 ? off : 0)); if (x1 - x0 > 0.05) out.push(drawer((x0 + x1) / 2, h - top, z, x1 - x0 - gap, top, pitch - gap)); } }
    const fh = Math.min(0.16, h - top);
    out.push(drawer(0, h - top - fh, d / 2 - 0.012, b, fh, 0.024, "b"), drawer(0, h - top - fh, -d / 2 + 0.012, b, fh, 0.024, "b"), drawer(-b / 2 + 0.012, h - top - fh, 0, 0.024, fh, d - 0.048, "b"), drawer(b / 2 - 0.012, h - top - fh, 0, 0.024, fh, d - 0.048, "b"));
    const jn = Math.max(2, Math.round(b / 0.45)); for (const k of N(jn, (k) => k)) out.push(drawer(-b / 2 + 0.03 + (k * (b - 0.06)) / (jn - 1), h - top - fh, 0, 0.045, fh, d - 0.05, "b"));
    const px = Math.max(2, Math.ceil(b / 1.5) + 1), pz = Math.max(2, Math.ceil(d / 1.5) + 1); for (const i of N(px, (i) => i)) for (const j of N(pz, (j) => j)) if (i === 0 || j === 0 || i === px - 1 || j === pz - 1) out.push(drawer(-b / 2 + 0.07 + (i * (b - 0.14)) / (px - 1), 0, -d / 2 + 0.07 + (j * (d - 0.14)) / (pz - 1), 0.1, h - top - fh, 0.1, "b"));
    return out;
  },
  deckRail(b, d, h) {
    const out = [], n = Math.max(1, Math.ceil(b / 1.2)), bal = Math.max(3, Math.round(b / 0.11));
    for (const k of N(n + 1, (k) => k)) { const x = -b / 2 + 0.04 + (k * (b - 0.08)) / n; out.push(drawer(x, 0, 0, 0.07, h, 0.07, "b"), drawer(x, h, 0, 0.09, 0.025, 0.09, "b")); }
    out.push(drawer(0, h - 0.05, 0, b, 0.05, 0.06), drawer(0, 0.12, 0, b, 0.04, 0.05));
    for (const k of N(bal, (k) => k)) out.push(drawer(-b / 2 + 0.08 + (k + 0.5) * (b - 0.16) / bal, 0.16, 0, 0.025, h - 0.21, 0.025));
    return out;
  },
  deckStairs(b, d, h) {
    const n = Math.max(1, Math.round(h / 0.16)), rise = h / n, run = d / n, out = [];
    for (const k of N(n, (k) => k)) out.push(drawer(0, h - k * rise - 0.03, -d / 2 + (k + 0.5) * run, b, 0.03, run), drawer(0, 0, -d / 2 + (k + 1) * run - 0.03, b - 0.1, h - k * rise - 0.03, 0.02, "b"));
    for (const sx of [-1, 1]) for (const k of N(n, (k) => k)) out.push(drawer(sx * (b / 2 - 0.025), 0, -d / 2 + (k + 0.5) * run, 0.05, h - k * rise - 0.029, run - 0.01, "b"));
    return out;
  },
  plinthTrim(b, d, h) {
    const t = d, out = [drawer(0, 0, 0, b, h * 0.16, t * 0.94, "b"), drawer(0, h * 0.16, -t * 0.02, b, h * 0.52, t * 0.9), drawer(0, h * 0.68, 0, b, h * 0.1, t * 0.98), drawer(0, h * 0.78, t * 0.03, b, h * 0.08, t * 1.0, "b"), drawer(0, h * 0.86, t * 0.06, b, h * 0.06, t * 1.06), drawer(0, h * 0.92, t * 0.02, b, h * 0.08, t * 0.9, "b")];
    return out;
  },
  loungeSofa: (b, d, h) => loungeSeat(b, d, h, drawer, true),
  loungeArmchair: (b, d, h) => loungeSeat(b, d, h, drawer, true),
  loungeTable(b, d, h) {
    const out = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) out.push(drawer(sx * (b / 2 - 0.03), 0, sz * (d / 2 - 0.03), 0.05, h - 0.04, 0.05));
    out.push(drawer(0, h * 0.25, 0, b - 0.08, 0.025, d - 0.08), drawer(0, h - 0.07, d / 2 - 0.02, b, 0.06, 0.03), drawer(0, h - 0.07, -d / 2 + 0.02, b, 0.06, 0.03), drawer(-b / 2 + 0.02, h - 0.07, 0, 0.03, 0.06, d), drawer(b / 2 - 0.02, h - 0.07, 0, 0.03, 0.06, d), drawer(0, h - 0.03, 0, b - 0.02, 0.012, d - 0.02, "glass"));
    return out;
  },
  gasGrill(b, d, h) {
    const cw = b * 0.58, sh = h * 0.72, out = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) out.push(drawer(sx * (cw / 2 - 0.03), 0.1, sz * (d / 2 - 0.05), 0.04, sh - 0.1, 0.04, "b"));
    out.push(drawer(0, 0.18, 0, cw - 0.06, 0.02, d - 0.1, "b"), drawer(0, sh - 0.3, 0, cw, 0.3, d, "a"));
    out.push(drawer(0, sh, 0, cw, 0.1, d, "b"), vaultX(-cw / 2 + 0.02, cw / 2 - 0.02, sh + 0.1, 0, d * 0.96, h - sh - 0.1, "a", 14));
    out.push(drawer(0, h - 0.17, d / 2 + 0.02, cw * 0.7, 0.025, 0.025, "b"));
    for (const sx of [-1, 1]) out.push(drawer(sx * (b / 2 - (b - cw) / 4), sh - 0.02, 0, (b - cw) / 2 - 0.02, 0.03, d * 0.8, "b"), drawer(sx * (cw / 2 + 0.01), sh - 0.1, 0, 0.02, 0.1, d * 0.7, "b"));
    for (const k of N(4, (k) => k)) out.push(cyl(-cw * 0.33 + k * cw * 0.22, sh - 0.2, d / 2, 0.022, 0.022, 0.03, "b", 10));
    for (const sx of [-1, 1]) out.push(drawer(sx * (cw / 2 - 0.08), 0, -d / 2 + 0.06, 0.04, 0.12, 0.12, "b"));
    return out;
  },
  slatFence(b, d, h) {
    const out = [], n = Math.max(3, Math.floor(b / 0.095)), pitch = (b - 0.1) / n, spans = Math.max(1, Math.ceil(b / 2.4)), H = h - 0.025, post = Math.min(0.1, d * 0.8), pz = d / 2 - 0.03;
    for (const k of N(n, (k) => k)) out.push(drawer(-b / 2 + 0.05 + (k + 0.5) * pitch, 0.07, -d * 0.1, pitch * 0.72, h - 0.13 - 0.025 * (k % 3), d * 0.35));
    for (const y of [0.18, 0.52, 0.86, 1.2, 1.55].filter((v) => v < h - 0.12)) out.push(drawer(0, y, d * 0.22, b - 0.08, 0.07, 0.035, "b"));
    for (const k of N(spans + 1, (k) => k)) { const x = -b / 2 + 0.05 + (k * (b - 0.1)) / spans; out.push(drawer(x, 0, 0, 0.1, H, post, "b"), drawer(x, H, 0, 0.13, 0.025, Math.min(0.13, d), "b")); }
    const m = Math.max(2, Math.round(b / 0.55)), top = Math.min(h - 0.2, 1.55) + 0.08;
    for (const k of N(m, (k) => k)) { const x = -b / 2 + 0.1 + (k + 0.5) * (b - 0.2) / m; out.push(cyl(x, top - 0.07, pz, 0.004, 0.004, 0.07, "b", 4), cyl(x, top - 0.14, pz, 0.018, 0.03, 0.035, "bulb", 8), cyl(x, top - 0.105, pz, 0.03, 0.014, 0.035, "bulb", 8)); }
    return out;
  },
  pizzaOven2(b, d, h) {
    const bh = h * 0.12, vh = h * 0.42, out = [drawer(0, 0, 0, b, bh, d * 0.92, "a"), drawer(0, 0, d * 0.5 - 0.06, b * 0.96, 0.04, 0.12, "a")];
    out.push(vault(0, bh, -d * 0.46, d * 0.44, b * 0.94, vh, "a", 16));
    out.push(vault(0, bh + 0.01, d * 0.44, d * 0.455, b * 0.56, vh * 0.7, "b", 14), drawer(0, bh + vh * 0.7 + 0.005, d * 0.46, b * 0.5, 0.012, 0.014, "a"));
    out.push(cyl(b * 0.3, bh + vh * 0.55, d * 0.05, 0.012, 0.012, 0.03, "b", 8), cyl(0, bh + 0.02, d * 0.462, 0.012, 0.012, 0.005, "b", 8));
    const fx = -b * 0.12, fz = d * 0.12, fy = bh + vh * 0.85;
    out.push(cyl(fx, fy - 0.02, fz, 0.07, 0.055, 0.06, "a", 14), cyl(fx, fy + 0.04, fz, 0.052, 0.052, h - fy - 0.04 - 0.07, "a", 14), cyl(fx, h - 0.075, fz, 0.052, 0.085, 0.03, "a", 14), cyl(fx, h - 0.045, fz, 0.085, 0.0, 0.045, "a", 14));
    return out;
  },
  stoneGrill2(b, d, h) {
    const out = [drawer(0, 0, 0, b, 0.1, d, "a")], w = b * 0.14, dk = h * 0.37;
    out.push(drawer(-b / 2 + w / 2, 0.1, 0, w, dk - 0.1, d * 0.95), drawer(b / 2 - w / 2, 0.1, 0, w, dk - 0.1, d * 0.95), drawer(0, 0.1, -d * 0.42, b - 2 * w, dk - 0.1, d * 0.12));
    out.push(drawer(0, 0.12, 0, b - 2 * w, 0.02, d * 0.7, "b"));
    out.push(drawer(0, dk - 0.02, 0, b * 0.98, 0.09, d, "a"), drawer(0, dk + 0.07, d * 0.12, b - 2 * w, 0.03, d * 0.7, "b"));
    for (const k of N(9, (k) => k)) out.push(drawer(-(b - 2 * w) / 2 + (k + 0.5) * (b - 2 * w) / 9, dk + 0.1, d * 0.12, 0.012, 0.012, d * 0.7, "b"));
    out.push(drawer(0, dk + 0.1, d * 0.46, b - 2 * w, 0.012, 0.012, "b"));
    const hy = dk + 0.07, hh = h * 0.2;
    out.push(drawer(-b / 2 + w / 2, hy, 0, w, hh, d * 0.95), drawer(b / 2 - w / 2, hy, 0, w, hh, d * 0.95), drawer(0, hy, -d * 0.42, b - 2 * w, hh, d * 0.12), vault(0, hy + hh * 0.65, -d * 0.475, d * 0.475, b * 0.98, hh * 0.55, "a", 14));
    const y1 = hy + hh * 0.99, up = h - y1;   // the hood, the chimney and its arch share the height that is left
    out.push(frustum(0, y1, -d * 0.02, b * 0.98, d * 0.95, b * 0.42, d * 0.5, up * 0.55, "a", -d * 0.13));
    out.push(drawer(0, y1 + up * 0.55, -d * 0.15, b * 0.42, up * 0.25, d * 0.5, "a"));
    out.push(vault(0, y1 + up * 0.8, -d * 0.4, d * 0.1, b * 0.46, up * 0.2, "a", 14));
    out.push(vault(0, y1 + up * 0.81, d * 0.1, d * 0.105, b * 0.2, up * 0.13, "b", 12));
    return out;
  },
  workBench(b, d, h) {
    const l = 0.07, top = 0.07, y0 = h - top, out = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) out.push(drawer(sx * (b / 2 - l / 2), 0, sz * (d / 2 - l / 2), l, y0, l));
    for (const sz of [-1, 1]) out.push(drawer(0, 0.12, sz * (d / 2 - l / 2), b - 2 * l, 0.07, 0.04), drawer(0, y0 - 0.1, sz * (d / 2 - l / 2), b - 2 * l, 0.1, 0.03));
    for (const sx of [-1, 1]) out.push(drawer(sx * (b / 2 - l / 2), 0.12, 0, 0.04, 0.07, d - 2 * l));
    const n = Math.max(4, Math.round((d - 2 * l) / 0.1)); for (const k of N(n, (k) => k)) out.push(drawer(0, 0.17, -d / 2 + l + (k + 0.5) * (d - 2 * l) / n, b - 2 * l, 0.02, (d - 2 * l) / n - 0.02));
    out.push(drawer(0, y0, 0, b, top, d), drawer(0, h - 0.005, 0, b - 0.1, 0.01, d - 0.1, "b"));
    out.push(drawer(-b * 0.18, h - 0.02, 0, b * 0.3, 0.025, d * 0.6, "b"), drawer(-b * 0.18, h - 0.015, 0, b * 0.27, 0.03, d * 0.52));
    out.push(cyl(b * 0.05, h, -d * 0.3, 0.015, 0.012, 0.3, "b", 8), beam(b * 0.05, h + 0.3, -d * 0.3, b * 0.05, h + 0.3, -d * 0.08, 0.022, "b"));
    out.push(cyl(-b * 0.18, 0.28, -d * 0.1, 0.022, 0.022, y0 - 0.28, "b", 8), cyl(-b * 0.18, 0.2, -d * 0.1, 0.022, 0.022, 0.1, "b", 8), beam(-b * 0.18, 0.22, -d * 0.1, b * 0.08, 0.22, -d * 0.1, 0.03, "b"));
    out.push(cyl(b * 0.3, 0.17, d * 0.1, 0.11, 0.1, 0.24, "b", 14));
    return out;
  },
  blockCounter(b, d, h) {
    /* Piers of blocks about every metre, a worktop with a raised edge at the back, firewood in the first gap and a shelf in the others. */
    const top = 0.06, edge = Math.min(0.05, h * 0.06), y = h - edge, n = Math.max(2, Math.round((b - 0.4) / 1.02) + 1), pw = Math.min(0.24, b * 0.16), courses = Math.min(30, Math.max(2, Math.round((y - top) / 0.2))), ch = (y - top) / courses, out = [];
    const at = N(n, (k) => -b / 2 + 0.1 + pw / 2 + k * (b - 0.2 - pw) / (n - 1)), D = d * 0.88, r = 0.055;
    for (const x of at) for (const k of N(courses, (k) => k)) { const m = k % 2 ? [-D / 4, D / 4] : [0]; for (const z of m) out.push(drawer(x, k * ch, z, pw, ch - 0.008, D / m.length - 0.006, "b")); }
    out.push(drawer(0, y - top, 0, b, top, d), drawer(0, y, -d / 2 + 0.015, b, edge, 0.03));
    for (const k of N(n - 1, (k) => k)) {
      const x1 = at[k] + pw / 2, x2 = at[k + 1] - pw / 2, w = x2 - x1;
      if (k) { out.push(drawer((x1 + x2) / 2, y * 0.62, 0, w, 0.035, D * 0.8)); continue; }
      const rows = Math.min(30, Math.max(1, Math.floor((y * 0.72) / (r * 1.8)))), cols = Math.max(2, Math.min(7, Math.floor(w / (2 * r))));
      for (const j of N(rows, (j) => j)) for (const i of N(cols - j % 2, (i) => i)) out.push(log((x1 + x2) / 2 + (i - (cols - 1 - j % 2) / 2) * w / cols, 0.01 + r + j * r * 1.75, D * 0.7, r * (0.86 + 0.14 * ((i * 7 + j * 3) % 5) / 4)));
    }
    return out;
  },
  pizzaOven(b, d, h) {
    const sh = h * 0.42, out = [drawer(0, 0, 0, b * 0.92, sh, d * 0.9, "b"), drawer(0, sh, 0, b, 0.05, d, "b")];
    out.push(cyl(0, sh + 0.05, 0, d * 0.46, d * 0.34, h * 0.22, "a", 20), cyl(0, sh + 0.05 + h * 0.22, 0, d * 0.34, d * 0.18, h * 0.12, "a", 20), sphere(0, sh + 0.05 + h * 0.34 - d * 0.1, 0, d * 0.18, "a"));
    out.push(drawer(0, sh + 0.08, d * 0.43, b * 0.34, h * 0.2, 0.03, "b"), drawer(0, sh + 0.08 + h * 0.2, d * 0.43, b * 0.2, 0.05, 0.03, "b"));
    out.push(cyl(-b * 0.18, sh + 0.05 + h * 0.3, -d * 0.1, 0.055, 0.055, h - sh - h * 0.3 - 0.1, "a", 12), cyl(-b * 0.18, h - 0.1, -d * 0.1, 0.09, 0.03, 0.1, "a", 12));
    return out;
  },
  stoneGrill(b, d, h) {
    const base = h * 0.45, up = h - base - 0.06, out = [drawer(0, 0, 0, b, base * 0.45, d), drawer(-b * 0.43, base * 0.45, 0, b * 0.16, base * 0.55, d), drawer(b * 0.43, base * 0.45, 0, b * 0.16, base * 0.55, d), drawer(0, base * 0.45, -d * 0.4, b * 0.72, base * 0.55, d * 0.2)];
    out.push(drawer(0, base, 0, b * 1.0, 0.06, d), drawer(0, base - 0.12, d * 0.1, b * 0.7, 0.012, d * 0.55, "b"));
    out.push(drawer(0, base + 0.06, -d * 0.1, b * 0.9, up * 0.34, d * 0.8), drawer(0, base + 0.06 + up * 0.34, -d * 0.1, b * 0.62, up * 0.27, d * 0.55), drawer(0, base + 0.06 + up * 0.61, -d * 0.1, b * 0.32, up * 0.27, d * 0.3));
    out.push(cyl(0, base + 0.06 + up * 0.88, -d * 0.1, 0.1, 0.09, up * 0.12, "a", 12), drawer(0, h - 0.06, -d * 0.1, 0.3, 0.06, 0.3));
    return out;
  },
  paellaGrill(b, d, h) {
    /* A wide pan on a steel drum with three legs, a gas tap on the left and two bottles under it. */
    const R = Math.min(b / 2 - 0.05, d / 2), y = h * 0.93 - 0.02, u = y - h * 0.2, out = [cyl(0, y, 0, R * 0.86, R, h * 0.07, "b", 28), ring(0, y + h * 0.07, 0, R, 0.02, 0.02, "b", 28), cyl(0, u, 0, R * 0.84, R * 0.84, h * 0.2, "a", 28)];
    for (const k of N(3, (k) => k)) { const a = k * 2.094 + Math.PI / 2 + 0.5; out.push(beam(Math.cos(a) * R * 0.7, u + 0.02, Math.sin(a) * R * 0.7, Math.cos(a) * R * 0.92, 0.012, Math.sin(a) * R * 0.92, 0.03, "a")); }
    for (const s of [-1, 1]) out.push(drawer(s * R, y + h * 0.04, 0, 0.1, 0.03, 0.04, "a"), drawer(0, y + h * 0.06, s * (R - 0.03), 0.12, 0.03, 0.03, "b"));
    out.push(drawer(0, u + h * 0.08, R * 0.84, 0.14, 0.03, 0.03, "b"), drawer(-R * 0.72, u + h * 0.06, R * 0.5, 0.16, 0.07, 0.12, "a"), cyl(-R * 0.72, u + h * 0.06 + 0.07, R * 0.5, 0.018, 0.018, 0.02, "b", 8));
    const r = Math.min(0.15, R * 0.3), l = h * 0.4; for (const [x, z] of [[-R * 0.3, R * 0.18], [R * 0.34, -R * 0.12]]) out.push(cyl(x, 0, z, r * 0.94, r * 0.94, l * 0.08, "a", 14), cyl(x, l * 0.08, z, r, r, l * 0.68, "a", 14), cyl(x, l * 0.76, z, r, r * 0.45, l * 0.14, "a", 14), cyl(x, l * 0.9, z, r * 0.62, r * 0.62, l * 0.1, "a", 14), cyl(x, l, z, 0.02, 0.02, l * 0.06, "b", 8));
    return out;
  },
  foldingChair(b, d, h) {
    const sh = h * 0.47, t = 0.024, x = b / 2 - t / 2, z = d / 2 - t / 2, out = [], bar = (line, w) => line.slice(1).map((q, k) => beam(w, line[k][0], line[k][1], w, q[0], q[1], t, "a"));
    /* The posts of the back go on, bent, down to the front feet. The other pair goes from the rear feet to the front of the seat. */
    const post = [[0.012, z], [sh * 0.45, z * 0.2], [sh * 0.8, -z * 0.28], [sh * 1.15, -z * 0.55], [h * 0.76, -z * 0.8], [Math.max(h - 0.03, h * 0.9), -z]], rear = [[0.012, -z * 0.92], [sh - 0.03, z * 0.62]];
    for (const s of [-1, 1]) out.push(...bar(post, s * x), ...bar(rear, s * (x - t - 0.004)), drawer(s * (x - t - 0.004), sh - 0.035, z * 0.1, t, 0.03, z * 1.3));
    for (const k of N(8, (k) => k)) out.push(drawer(0, sh - 0.005, -z * 0.5 + (k + 0.5) * z * 1.32 / 8, b - 2 * t - 0.012, 0.016, z * 1.32 / 8 - 0.012));
    const at = (y) => { const over = post.findIndex((q) => q[0] > y), k = over < 0 ? post.length - 1 : Math.max(1, over), [a, e] = [post[k - 1], post[k]]; return a[1] + (e[1] - a[1]) * (y - a[0]) / (e[0] - a[0]); }, low = Math.min(sh + 0.09, h * 0.7), top = Math.max(h - 0.05, h * 0.8);
    out.push(drawer(0, low - 0.035, at(low - 0.02), b - 2 * t, 0.035, 0.022), drawer(0, h - 0.055, -d / 2 + 0.014, b, 0.055, 0.028));
    for (const k of N(8, (k) => k)) { const w = -b / 2 + t + (k + 0.5) * (b - 2 * t) / 8, mid = (low + top) / 2; out.push(beam(w, low - 0.01, at(low), w, mid, at(mid), 0.02, "b"), beam(w, mid, at(mid), w, top + 0.01, at(top), 0.02, "b")); }
    for (const [y, w] of [[sh * 0.22, z * 0.62], [sh * 0.22, -z * 0.55]]) out.push(drawer(0, y, w, b - 2 * t - 0.02, 0.03, 0.018));
    return out;
  },
  octagonTable(b, d, h) {
    /* The size is across the corners. A frame of eight boards, and slats that change direction in every quarter. */
    const t = 0.03, y = h - t, c = Math.cos(Math.PI / 8), P = (k, q) => { const a = Math.PI / 8 + k * Math.PI / 4; return [Math.cos(a) / c * b / 2 * q, Math.sin(a) / c * d / 2 * q]; }, q = 0.86, out = [];
    for (const k of N(8, (k) => k)) { const o = [P(k, 1), P(k + 1, 1), P(k + 1, q), P(k, q)]; out.push(solid([y, h].map((v) => o.map(([x, z]) => [x, v, z])), "a")); }
    const u = b / 2 * q, w = d / 2 * q, g = 0.006, T = Math.tan(Math.PI / 8), far = (v) => (v < T ? 1 : 1 + T - v);   // how far a slat reaches at v, both as parts of half the size
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const along = sx * sz > 0, [l, r] = along ? [u, w] : [w, u], n = Math.max(3, Math.round(r / 0.075));
      for (const k of N(n, (k) => k)) {
        const v0 = k / n + g / 2 / r, v1 = (k + 1) / n - g / 2 / r, o = [[g / l, v0], [far(v0), v0], [far(v1), v1], [g / l, v1]].map(([p, v]) => (along ? [sx * p * u, sz * v * w] : [sx * v * u, sz * p * w]));
        out.push(solid([y + 0.004, h - 0.002].map((e) => o.map(([x, z]) => [x, e, z])), "a"));
      }
    }
    out.push(cyl(0, y - 0.004, 0, 0.03, 0.03, t + 0.005, "b", 10));
    for (const sx of [-1, 1]) for (const s of [-1, 1]) out.push(beam(sx * (b * 0.27 + s * 0.016), 0.016, s * d * 0.3, sx * (b * 0.27 + s * 0.016), y, -s * d * 0.27, 0.032, "a"));
    out.push(drawer(0, h * 0.2, d * 0.185, b * 0.52, 0.04, 0.025), drawer(0, h * 0.2, -d * 0.185, b * 0.52, 0.04, 0.025));
    for (const s of [-1, 1]) out.push(drawer(0, y - 0.035, s * d * 0.27, b * 0.6, 0.035, 0.025));
    return out;
  },
  cantileverParasol(b, d, h) {
    const R = Math.min(d / 2, b * 0.43), px = -b / 2 + 0.35, cx = b / 2 - R, out = [drawer(px, 0, 0, 0.7, 0.04, 0.7, "b"), drawer(px, 0.04, 0, 0.55, 0.04, 0.55, "b"), cyl(px, 0.08, 0, 0.03, 0.03, h - 0.1, "b", 10)];
    out.push(beam(px, h - 0.06, 0, cx, h * 0.96, 0, 0.035, "b"), cyl(cx, h * 0.78, 0, R, 0.04, h * 0.2, "a", 8));
    for (const k of N(8, (k) => k)) { const a = k * Math.PI / 4; out.push(beam(cx, h * 0.98, 0, cx + Math.cos(a) * R, h * 0.78, Math.sin(a) * R, 0.012, "b")); }
    return out;
  },
  trampoline(b, d, h) {
    const R = Math.min(b, d) / 2 - 0.02, y = h * 0.34, n = 18, out = [ring(0, y, 0, R, 0.04, 0.05, "b", 24), cyl(0, y + 0.02, 0, R * 0.8, R * 0.8, 0.015, "a", 24), ring(0, y + 0.02, 0, R * 0.9, R * 0.1, 0.02, "b", 24)];
    for (const k of N(n, (k) => k)) { const a = (k * 2 * Math.PI) / n; out.push(beam(Math.cos(a) * R * 0.81, y + 0.03, Math.sin(a) * R * 0.81, Math.cos(a) * R * 0.9, y + 0.03, Math.sin(a) * R * 0.9, 0.01, "b")); }
    for (const k of N(6, (k) => k)) { const a = (k * 2 * Math.PI) / 6 + 0.26, x = Math.cos(a) * (R - 0.05), z = Math.sin(a) * (R - 0.05); out.push(beam(x, y, z, Math.cos(a) * (R + 0.04), 0, Math.sin(a) * (R + 0.04), 0.04, "b"), cyl(x, y, z, 0.016, 0.016, h - y, "b", 8)); }
    out.push(ring(0, h - 0.04, 0, R - 0.03, 0.025, 0.025, "b", 24));
    for (const k of N(24, (k) => k)) { const a = (k * 2 * Math.PI) / 24; out.push(drawer(Math.cos(a) * (R - 0.04), y + 0.05, Math.sin(a) * (R - 0.04), 0.008, h - y - 0.09, 0.008, "b")); }
    return out;
  },
  playhouse(B, D, h) {
    const b = B - 0.13, d = D - 0.184;   // the roof reaches outside the walls, most of all at the front
    const pd = Math.min(1.15, d * 0.3), zf = d / 2 - pd, zb = -d / 2 + 0.04, dw = zf - zb, zc = (zf + zb) / 2, wall = h * 0.54, out = [];
    out.push(drawer(0, 0, 0, b, 0.08, d, "deck"), drawer(0, 0.08, zc, b - 0.1, wall - 0.08, dw));
    for (const k of N(Math.max(4, Math.round(wall / 0.1)), (k) => k)) out.push(drawer(0, 0.08 + (k + 1) * (wall - 0.08) / (Math.max(4, Math.round(wall / 0.1)) + 1), zf + 0.002, b - 0.1, 0.006, 0.006, "b"));
    for (const sx of [-1, 1]) out.push(drawer(sx * (b / 2 - 0.08), 0.08, zf + 0.012, 0.06, wall - 0.08, 0.02, "b"));
    const dwid = Math.min(0.55, b * 0.22), dh = Math.min(wall * 0.85, 0.95);
    out.push(drawer(0, 0.08, zf + 0.01, dwid + 0.14, dh, 0.016, "b"), drawer(0, 0.08, zf + 0.022, dwid, dh - 0.07, 0.012, "door"), ...N(5, (k) => drawer(-dwid / 2 + (k + 0.5) * dwid / 5, 0.1, zf + 0.034, 0.02, dh - 0.12, 0.006, "door")), cyl(dwid * 0.38, 0.08 + dh * 0.45, zf + 0.034, 0.012, 0.012, 0.03, "b", 8));
    const rb = b + 0.1, z0 = -d / 2 - 0.05, z1 = d / 2 + 0.08, ry = wall;
    out.push(solid([z0, z1].map((z) => [[-rb / 2, ry, z], [rb / 2, ry, z], [0, h, z]]), "roof"));
    for (const [za, zz] of [[z1, z1 + 0.012], [z0 - 0.012, z0]]) out.push(solid([za, zz].map((z) => [[-rb / 2 + 0.06, ry + 0.001, z], [rb / 2 - 0.06, ry + 0.001, z], [0, h - 0.07, z]]), "a"));
    for (const sx of [-1, 1]) for (const k of N(Math.max(4, Math.round(rb / 0.22)), (k) => k)) { const x = Math.min(rb / 2, 0.12 + k * 0.22) * sx; out.push(beam(x * 0.97, ry + 0.02, z0 + 0.02, x * 0.97, ry + 0.02, z1 - 0.02, 0.016, "roof")); }
    for (const sx of [-1, 1]) out.push(beam(sx * rb / 2, ry, z1 - 0.01, 0, h, z1 - 0.01, 0.05, "b"), ...N(5, (k) => drawer(sx * (rb / 2) * (1 - (k + 1) / 6), ry + (h - ry) * (k + 1) / 6 - 0.05, z1 + 0.023, 0.04, 0.04, 0.04, "b")));
    out.push(vault(0, ry + 0.02, z1 - 0.02, z1 + 0.005, rb * 0.5, (h - ry) * 0.6, "fan", 14), drawer(0, ry - 0.02, z1 - 0.01, b * 0.95, 0.06, 0.02, "b"));
    for (const sx of [-1, 1]) out.push(drawer(sx * (b / 2 - 0.05), 0.08, z1 - 0.2, 0.06, ry - 0.08, 0.06, "b"));
    out.push(drawer(0, 0.08 + wall * 0.7, z1 - 0.2, b - 0.1, 0.04, 0.05, "b"), drawer(0, 0.08, z1 - 0.2, b - 0.1, 0.04, 0.03, "b"), ...N(Math.max(4, Math.round(b / 0.11)), (k) => drawer(-b / 2 + 0.1 + (k + 0.5) * (b - 0.2) / Math.max(4, Math.round(b / 0.11)), 0.12, z1 - 0.2, 0.025, wall * 0.7 - 0.04, 0.025, "b")));
    const ww = Math.min(0.7, dw * 0.45), wy = wall * 0.35, wh = wall * 0.4;
    out.push(drawer(b / 2 - 0.045, wy, zc, 0.014, wh, ww + 0.1, "b"), drawer(b / 2 - 0.035, wy + 0.05, zc, 0.014, wh - 0.1, ww, "glass"), drawer(b / 2 - 0.03, wy + 0.05, zc, 0.014, wh - 0.1, 0.03, "b"), drawer(b / 2 - 0.03, wy - 0.04, zc, 0.03, 0.04, ww + 0.14, "b"));
    out.push(drawer(-b / 2 + 0.3, wall, zb + 0.4, 0.14, h - wall, 0.14, "b"));
    for (const part of out) { if (part.f === "mesh") for (let k = 2; k < part.p.length; k += 3) part.p[k] -= 0.03; else part.z -= 0.03; }
    return out;
  },
  swing(b, d, h) {
    const out = [];
    for (const sx of [-1, 1]) { const x = sx * b / 2 * 0.92; out.push(beam(x, 0.03, d / 2 - 0.05, x, h - 0.03, 0, 0.04, "b"), beam(x, 0.03, -d / 2 + 0.05, x, h - 0.03, 0, 0.04, "b"), drawer(x, 0, 0, 0.05, 0.03, d, "foot")); }
    out.push(drawer(0, h - 0.06, 0, b, 0.06, 0.06, "b"), drawer(0, 0.35, d * 0.3, b * 0.92, 0.03, 0.03, "b"));
    for (const [x, seat] of [[-b * 0.22, "baby"], [b * 0.2, "flat"]]) {
      for (const s of [-1, 1]) out.push(beam(x + s * 0.17, 0.5, 0, x + s * 0.13, h - 0.06, 0, 0.012, "rope"));
      out.push(seat === "baby" ? drawer(x, 0.38, 0, 0.36, 0.1, 0.34, "baby") : drawer(x, 0.46, 0, 0.42, 0.04, 0.16, "foot"));
      if (seat === "baby") out.push(drawer(x, 0.48, -0.15, 0.36, 0.3, 0.04, "baby"));
    }
    return out;
  },
});

