// LM-12: en tillagd slinga eller list med hörn. Fältet horn = [[x, y, z], …] i meter i lampans egna axlar (före vridningen), y = underkanten.
// Punkterna ligger runt (0, 0) i planet med lägsta punkten på y = 0, så att läge, vridning och höjd fungerar som för alla andra föremål.
// Räknedel utan gränssnitt: byggs i lampbygge.js, ändras i lamphorn.js.
import * as THREE from "../three.module.min.js";

export const MAX_CORNER = 30;
const r3 = (v) => Math.round(v * 1000) / 1000, spacing = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const cs = (u) => { const v = ((u.aimDir || 0) * Math.PI) / 180; return [Math.cos(v), Math.sin(v)]; };
export const validOnesCorner = (P) => Array.isArray(P) && P.length >= 2 && P.length <= MAX_CORNER && P.every((p, i) => Array.isArray(p) && p.length === 3 && p.every((v) => Number.isFinite(v) && Math.abs(v) <= 60) && (!i || spacing(P[i - 1], p) > 0.005));
export const cornerLength = (P) => P.slice(1).reduce((s, p, i) => s + spacing(P[i], p), 0);
const drawer = (P) => [0, 1, 2].map((i) => { const l = P.map((p) => p[i]); return [Math.min(...l), Math.max(...l)]; });
export const cornerMeasure = (P) => drawer(P).map(([a, b]) => b - a);
// hörnen i huset (även en rak lampa: de två ändarna)
export function cornerWorld(u) {
  const [c, s] = cs(u), l = u.m[0] / 200;
  return (u.corner || [[-l, 0, 0], [l, 0, 0]]).map(([x, y, z]) => [u.x + x * c + z * s, u.y + y, u.z - x * s + z * c]);
}
// tvärtom: hörnen i huset -> fälten i posten. Två punkter på samma höjd är en vanlig rak lampa
export function cornerField(u, P) {
  const m = [Math.round(cornerLength(P) * 1000) / 10, u.m[1], u.m[2]], [a, b] = P;
  if (P.length === 2 && Math.abs(a[1] - b[1]) < 0.005) return { x: (a[0] + b[0]) / 2, z: (a[2] + b[2]) / 2, y: a[1], m, corner: undefined, aimDir: (Math.round((Math.atan2(a[2] - b[2], b[0] - a[0]) * 1800) / Math.PI) / 10 + 360) % 360 };
  const [c, s] = cs(u), L = P.map(([x, y, z]) => [x * c - z * s, y, x * s + z * c]), B = drawer(L), mx = (B[0][0] + B[0][1]) / 2, mz = (B[2][0] + B[2][1]) / 2;
  return { x: mx * c + mz * s, z: -mx * s + mz * c, y: B[1][0], m, aimDir: u.aimDir || 0, corner: L.map(([x, y, z]) => [r3(x - mx), r3(y - B[1][0]), r3(z - mz)]) };
}
// en ruta per sträcka, som inred.matt(): krockar räknas längs lampan, inte i den tomma ytan innanför hörnet
export function cornerCells(u) {
  const P = cornerWorld(u), d = u.m[1] / 100;
  return P.slice(1).map((b, i) => { const a = P[i], y1 = Math.min(a[1], b[1]); return { x: (a[0] + b[0]) / 2, z: (a[2] + b[2]) / 2, aimDir: (Math.atan2(a[2] - b[2], b[0] - a[0]) * 180) / Math.PI, b: Math.hypot(b[0] - a[0], b[2] - a[2]), d, y1, y2: Math.max(a[1], b[1]) + u.m[2] / 100 }; });
}
// skenet bakom en list: en remsa per sträcka (lampor3d.js), runt mitten (mx, mz)
export const cornerSheen = (f, mx, mz) => cornerCells(f).filter((q) => q.b > 0.05).map((q) => ({ x: q.x - mx, z: q.z - mz, len: q.b, v: (q.aimDir * Math.PI) / 180 }));
// närmaste ställe på lampan till en punkt på skärmen: { a: px, v: [x, y, z] }. skarm(x, y, z) -> [px, py] eller null
export function cornerNear(P, display, x, y) {
  let m = { a: Infinity, v: null };
  P.slice(1).forEach((q, i) => {
    const p = P[i], A = display(...p), B = display(...q); if (!A || !B) return;
    const dx = B[0] - A[0], dy = B[1] - A[1], t = Math.max(0, Math.min(1, ((x - A[0]) * dx + (y - A[1]) * dy) / (dx * dx + dy * dy || 1))), a = Math.hypot(A[0] + dx * t - x, A[1] + dy * t - y);
    if (a < m.a) m = { a, v: p.map((v, j) => v + (q[j] - v) * t) };
  });
  return m;
}

// lägger en rak bit (längs x, mitten i 0, underkanten på y = 0) från a till b; plant = luta inte
function add(l, a, b, out, plant) {
  const h = Math.hypot(b[0] - a[0], b[2] - a[2]), ux = h > 1e-4 ? (b[0] - a[0]) / h : 1, uz = h > 1e-4 ? (b[2] - a[2]) / h : 0, w = plant ? 0 : Math.atan2(b[1] - a[1], h), c = Math.cos(w), s = Math.sin(w), m = a.map((v, i) => (v + b[i]) / 2);
  for (let i = 0; i < l.length; i += 3) { const x = l[i] * c - l[i + 1] * s; out.push(m[0] + x * ux - l[i + 2] * uz, m[1] + l[i] * s + l[i + 1] * c, m[2] + x * uz + l[i + 2] * ux); }
}
// rak(m, seg) = trianglarna för en rak lampa med de måtten. lampa = måtten för en ensam lampa när de sitter en och en på en kabel eller i rad
export function bent(f, straight, lampItem, cable) {
  const P = f.corner, n = P.length - 1, T = cornerLength(P), a = [], b = [], [, d, h] = f.m;
  if (!lampItem) {   // list: en bit per sträcka, lite längre i hörnen så att de möts
    for (let i = 0; i < n; i++) {
      const p = P[i], q = P[i + 1], l = spacing(p, q), e = q.map((v, j) => ((v - p[j]) / l) * d / 200), A = i ? p.map((v, j) => v - e[j]) : p, B = i < n - 1 ? q.map((v, j) => v + e[j]) : q;
      const r = straight([spacing(A, B) * 100, d, h], f.seg && Math.max(2, Math.round((f.seg * l) / T))); add(r.a, A, B, a); add(r.b, A, B, b);
    }
    return { a, b };
  }
  const en = straight([lampItem[0], d, h], 1), g = cable && new THREE.BoxGeometry(1, 0.007, 0.007).toNonIndexed(), K = g && [...g.attributes.position.array], y = h / 100 - 0.0035; if (g) g.dispose();
  const tree = (p, q) => { const l = spacing(p, q); if (l > 1e-4) add(K.map((v, i) => (i % 3 ? v : v * l)), [p[0], p[1] + y, p[2]], [q[0], q[1] + y, q[2]], b); };
  for (let k = 0, i = 0, before = 0, last = P[0]; k < f.seg; k++) {
    const t = (T * k) / (f.seg - 1);
    while (i < n - 1 && t > before + spacing(P[i], P[i + 1]) + 1e-9) { if (K) tree(last, P[i + 1]); last = P[i + 1]; before += spacing(P[i], P[i + 1]); i++; }
    const l = spacing(P[i], P[i + 1]), q = Math.min(1, (t - before) / l), p = P[i].map((v, j) => v + (P[i + 1][j] - v) * q), e = P[i + 1].map((v, j) => (v - P[i][j]) * 1e-3);
    if (K) tree(last, p); last = p;
    const A = p.map((v, j) => v - e[j]), B = p.map((v, j) => v + e[j]); add(en.a, A, B, a, true); add(en.b, A, B, b, true);
  }
  return { a, b };
}
