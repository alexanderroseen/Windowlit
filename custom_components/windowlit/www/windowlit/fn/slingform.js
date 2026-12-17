// L-2: räknedelen för ljusslingor (ingen three.js, inget kort). En slingas form är
//   { d: [[[x, y, z], …], …], cc, s, f }   d = lösa delar, var och en en bruten linje (meter, y uppåt), cc = meter mellan lamporna,
//   s = sicksack åt varje håll (m, 0 = rak), f = vad den är fäst i ("egen" | "tak" | "kant" | "vagg")
// Lagring: sg_utelampor_pos["light.x"] = [x, z, { form, p }]. x/z = mitten (äldre kort läser bara dem), p = de färdiga ljuspunkterna
// som husbygget ritar rakt av (modell.UTESLINGOR), så att bilden och kortet aldrig räknar olika.
import { wallSurfaces } from "./inred.js";

export const FIXED = { own: "Egen höjd", roof: "Under tak", edge: "Takkanten", wall: "Väggen" };
export const MAX_LAMPS = 600, MAX_POINTS = 100;
const r2 = (v) => Math.round(v * 100) / 100, r3 = (v) => Math.round(v * 1000) / 1000;
export const spacing = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const degrees = (a, b) => ((Math.round((Math.atan2(b[2] - a[2], b[0] - a[0]) * 180) / Math.PI) % 360) + 360) % 360;   // som Husritaren
export const copyOf = (f) => f && { ...f, d: f.d.map((l) => l.map((p) => [...p])) };
export const lengthM = (f) => f.d.reduce((s, l) => s + l.slice(1).reduce((t, p, i) => t + spacing(l[i], p), 0), 0);

// ---------- ljuspunkter -> delar ----------
// hörnet mellan två raka sträckor: a0→a och b→b1 förlängda möts strax efter a och strax före b (i planet), annars null
function corner(a0, a, b, b1, max) {
  const ux = a[0] - a0[0], uz = a[2] - a0[2], vx = b[0] - b1[0], vz = b[2] - b1[2], lu = Math.hypot(ux, uz), lv = Math.hypot(vx, vz), D = ux * vz - uz * vx;
  if (lu < 1e-3 || lv < 1e-3 || Math.abs(D) < 0.6 * lu * lv) return null;   // ungefär rak (eller sicksack): inget hörn
  const wx = b[0] - a[0], wz = b[2] - a[2], s = (wx * vz - wz * vx) / D, t = (wx * uz - wz * ux) / D;
  return s * lu > 0.05 && t * lv > 0.05 && s * lu < max && t * lv < max ? [a[0] + ux * s, (a[1] + b[1]) / 2, a[2] + uz * s] : null;
}
const median = (P) => { const d = P.slice(1).map((p, i) => spacing(P[i], p)).sort((a, b) => a - b); return d[d.length >> 1] || 0; };
// delar vid glapp och lägger till hörnen; punkterna i övrigt orörda
export function partsOf(P) {
  if (P.length < 2) return P.length ? [P] : [];
  const max = Math.max(0.3, median(P) * 1.8), parts = [[P[0]]];
  for (let i = 1; i < P.length; i++) { if (spacing(P[i - 1], P[i]) > max) parts.push([]); parts[parts.length - 1].push(P[i]); }
  return parts.map((r) => {
    const l = r.slice(0, 1);
    for (let i = 1; i < r.length; i++) { const h = i > 1 && i < r.length - 1 && spacing(r[i - 1], r[i]) > 0.3 ? corner(r[i - 2], r[i - 1], r[i], r[i + 1], max) : null; if (h) l.push(h); l.push(r[i]); }
    return l;
  });
}
function simplify(l, tol) {   // Douglas–Peucker
  if (l.length < 3) return l;
  const a = l[0], b = l[l.length - 1], v = b.map((x, i) => x - a[i]), q = v.reduce((s, x) => s + x * x, 0) || 1e-9; let m = 0, k = 0;
  for (let i = 1; i < l.length - 1; i++) { const t = Math.max(0, Math.min(1, v.reduce((s, x, j) => s + x * (l[i][j] - a[j]), 0) / q)), d = spacing(l[i], a.map((x, j) => x + v[j] * t)); if (d > m) { m = d; k = i; } }
  return m <= tol ? [a, b] : [...simplify(l.slice(0, k + 1), tol).slice(0, -1), ...simplify(l.slice(k), tol)];
}
function zigzag(r) {   // en rak sträng där varannan lampa sitter på var sida: { l: [a, b], s } eller null
  if (r.length < 5) return null;
  const mit = (w) => { const q = r.filter((_, i) => i % 2 === w); return q.reduce((s, p) => s.map((x, i) => x + p[i] / q.length), [0, 0, 0]); };
  const m0 = r[0], m1 = r[(r.length - 1) & ~1], ux = m1[0] - m0[0], uz = m1[2] - m0[2], l = Math.hypot(ux, uz); if (l < 0.5) return null;
  const n = [-uz / l, ux / l], out = (p) => p[0] * n[0] + p[2] * n[1], j = out(mit(0)), u = out(mit(1)), s = Math.abs(j - u) / 2;
  if (s < 0.05 || r.some((p, i) => Math.abs(out(p) - (i % 2 ? u : j)) > s * 0.4)) return null;
  const middle = (j + u) / 2; return { s, l: [r[0], r[r.length - 1]].map((p) => { const d = middle - out(p); return [p[0] + n[0] * d, p[1], p[2] + n[1] * d]; }) };
}
export function fromPoints(P) {
  const parts = partsOf(P), z = parts.map(zigzag), sick = z.length && z.every(Boolean);
  const d = (sick ? z.map((q) => q.l) : parts.map((l) => simplify(l, 0.05))).map((l) => (l.length < 2 ? [l[0], [l[0][0] + 0.1, l[0][1], l[0][2]]] : l).map((p) => p.map(r3)));
  const s = sick ? r2(z.reduce((t, q) => t + q.s, 0) / z.length) : 0, cc = median(P);
  return { d, cc: r2(Math.max(0.05, s ? Math.sqrt(Math.max(0.0025, cc * cc - 4 * s * s)) : cc) || 0.5), s, f: "own" };
}

// ---------- delar -> ljuspunkter ----------
export function partPoints(l, cc, s = 0) {
  const L = l.slice(1).map((p, i) => spacing(l[i], p)), T = L.reduce((a, b) => a + b, 0), n = Math.max(1, Math.round(T / cc)), out = [];
  for (let k = 0, i = 0, before = 0; k <= n; k++) {
    const t = (T * k) / n; while (i < L.length - 1 && t > before + L[i] + 1e-9) before += L[i++];
    const a = l[i], b = l[i + 1], q = L[i] ? Math.min(1, (t - before) / L[i]) : 0, h = Math.hypot(b[0] - a[0], b[2] - a[2]), w = s && h > 0.01 ? ((k % 2 ? 1 : -1) * s) / h : 0;
    out.push([r2(a[0] + (b[0] - a[0]) * q - (b[2] - a[2]) * w), r2(a[1] + (b[1] - a[1]) * q), r2(a[2] + (b[2] - a[2]) * q + (b[0] - a[0]) * w)]);
  }
  return out;
}
export const toPoints = (f) => f.d.flatMap((l) => partPoints(l, f.cc, f.s));

// null = går bra, annars vad som är fel (på svenska, visas för användaren)
export function slingError(f) {
  if (!f.d.length) return "Slingan behöver minst en sträcka.";
  if (f.d.reduce((s, l) => s + l.length, 0) > MAX_POINTS) return `Slingan får ha högst ${MAX_POINTS} hörn.`;
  if (f.d.reduce((s, l) => s + l.slice(1).reduce((t, p, i) => t + spacing(l[i], p), 0) / f.cc + 2, 0) > MAX_LAMPS) return `Det blir fler än ${MAX_LAMPS} lampor. Öka avståndet mellan dem.`;
  return null;
}
const number = (v, a, b) => typeof v === "number" && Number.isFinite(v) && v >= a && v <= b, point = (p) => Array.isArray(p) && p.length === 3 && p.every((v) => number(v, -1000, 1000));
// det sparade värdet -> form eller null (allt som inte är en hel, rimlig form läses som ett vanligt läge)
export function readForm(v) {
  const f = Array.isArray(v) && v[2] && typeof v[2] === "object" && v[2].form;
  if (!f || typeof f !== "object" || !Array.isArray(f.d) || !f.d.length || !f.d.every((l) => Array.isArray(l) && l.length >= 2 && l.every(point)) || !number(f.cc, 0.05, 20)) return null;
  const out = { d: f.d.map((l) => l.map((p) => [...p])), cc: f.cc, s: number(f.s, 0, 5) ? f.s : 0, f: Object.prototype.hasOwnProperty.call(FIXED, f.f) ? f.f : "own" };
  return slingError(out) ? null : out;
}
export function writeForm(f, x, z) { return [r2(x), r2(z), { form: { d: f.d.map((l) => l.map((p) => p.map(r3))), cc: r3(f.cc), s: r3(f.s || 0), f: f.f || "own" }, p: toPoints(f) }]; }
export function validLightString(v) {   // tvillingimporten: true eller en kort orsak
  if (!readForm(v)) return "slingans form är felaktig";
  if (!number(v[0], -1000, 1000) || !number(v[1], -1000, 1000) || Object.keys(v[2]).some((k) => k !== "form" && k !== "p")) return "okänt fält i slingans läge";
  return Array.isArray(v[2].p) && v[2].p.length <= MAX_LAMPS + 100 && v[2].p.every(point) ? true : "slingans ljuspunkter är felaktiga";
}

// ---------- tak, takkanter och väggar ur modellen ----------
const ROOF = /(^|_)tak(_|$)/, NOT_ROOF = /^(armatur|lampa|granne)|_(kant|gavel|fasad|profil|u)(_|$)|^tak_(gavel|fasad)/, AIR = 0.02;
const EDGE_OUT = 0.07;   // slingan sitter strax utanför takkanten
const horns = (P) => {   // konvext hölje i planet
  const p = [...new Map(P.map((q) => [`${r2(q[0])},${r2(q[2])}`, q])).values()].sort((a, b) => a[0] - b[0] || a[2] - b[2]), X = (o, a, b) => (a[0] - o[0]) * (b[2] - o[2]) - (a[2] - o[2]) * (b[0] - o[0]);
  const half = (l) => { const h = []; for (const q of l) { while (h.length > 1 && X(h[h.length - 2], h[h.length - 1], q) <= 1e-4) h.pop(); h.push(q); } h.pop(); return h; };
  return p.length < 3 ? [] : [...half(p), ...half([...p].reverse())];
};
const iCasing = (H, x, z, m = 0) => H.every((a, i) => { const b = H[(i + 1) % H.length], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return ((b[0] - a[0]) * (z - a[2]) - (b[2] - a[2]) * (x - a[0])) / l >= -m; });
function heightOf(t, x, z) {   // lägsta ytan rakt ovanför/under (x, z) i takets trianglar
  let y = null;
  for (const [a, b, c] of t) {
    const D = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]); if (Math.abs(D) < 1e-6) continue;
    const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / D, v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / D; if (u < -1e-3 || v < -1e-3 || u + v > 1.001) continue;
    const h = u * a[1] + v * b[1] + (1 - u - v) * c[1]; if (y == null || h < y) y = h;
  }
  return y;
}
export function roofSurfaces(d) {   // [{ n, H: hölje, t: trianglar, ned: hur långt bjälkar och kantbräda sticker ned, kanter }]
  if (!d) return []; if (d._slingRoof) return d._slingRoof;
  const corner3 = (o) => (o.d || []).flatMap(({ p }) => { const l = []; for (let i = 0; i + 2 < (p || []).length; i += 3) l.push([p[i] / 100, p[i + 1] / 100, p[i + 2] / 100]); return l; });
  const tri = (o) => (o.d || []).flatMap(({ p, i: ix }) => { const l = [], q = (n) => [p[n * 3] / 100, p[n * 3 + 1] / 100, p[n * 3 + 2] / 100]; for (let i = 0; i + 2 < (ix || []).length; i += 3) l.push([q(ix[i]), q(ix[i + 1]), q(ix[i + 2])]); return l; });
  const T = [];
  for (const o of d.object || []) { if (!ROOF.test(o.n) || NOT_ROOF.test(o.n)) continue; const P = corner3(o), H = horns(P); if (H.length > 2) T.push({ n: o.n, P, H, t: tri(o), down: 0, edges: [] }); }
  for (const k of T) {
    const pre = k.n.startsWith("roof") ? k.n + "_" : k.n.slice(0, k.n.search(/_tak(_|$)/)) + "_", c = k.H.reduce((s, p) => [s[0] + p[0] / k.H.length, s[1] + p[2] / k.H.length], [0, 0]);
    for (const o of d.object || []) {
      if (!o.n.startsWith(pre) || T.some((q) => q.n === o.n)) continue; let m = 0, peak = Infinity, ok = true; const V = corner3(o), wide = (j) => Math.max(...V.map((q) => q[j])) - Math.min(...V.map((q) => q[j])); if (!V.length || Math.max(wide(0), wide(2)) < 1) continue;
      for (const [x, y, z] of V) { const h = heightOf(k.t, x + (c[0] - x) * 0.01, z + (c[1] - z) * 0.01); if (h == null || h - y > 0.4 || y - h > 0.6) { ok = false; break; } m = Math.max(m, h - y); peak = Math.min(peak, h - y); }   // hela delen sitter i taket: bjälke, kantbräda
      if (ok && peak < 0.1) k.down = Math.max(k.down, m);
    }
  }
  for (const k of T) k.H.forEach((a, i) => {
    const b = k.H[(i + 1) % k.H.length], l = Math.hypot(b[0] - a[0], b[2] - a[2]); if (l < 0.3) return;
    const u = [(b[0] - a[0]) / l, (b[2] - a[2]) / l], n = [u[1], -u[0]];
    const covered = [0.1, 0.3, 0.5, 0.7, 0.9].filter((t) => { const x = a[0] + (b[0] - a[0]) * t + n[0] * 0.15, z = a[2] + (b[2] - a[2]) * t + n[1] * 0.15; return T.some((q) => q !== k && iCasing(q.H, x, z)); });
    if (covered.length > 2) return;   // nästa takyta tar vid (nock, skarv)
    const y = (p) => Math.min(...k.P.filter((q) => Math.hypot(q[0] - p[0], q[2] - p[2]) < 0.06).map((q) => q[1]), (heightOf(k.t, p[0], p[2]) ?? Infinity) - k.down) - AIR;
    k.edges.push({ a: [a[0] + (n[0] - u[0]) * EDGE_OUT, y(a), a[2] + (n[1] - u[1]) * EDGE_OUT], b: [b[0] + (n[0] + u[0]) * EDGE_OUT, y(b), b[2] + (n[1] + u[1]) * EDGE_OUT] });
  });
  Object.defineProperty(d, "_slingRoof", { value: T, enumerable: false, configurable: true });
  return T;
}
export function underRoof(d, x, z, now = -Infinity) {   // höjden strax under taket ovanför (x, z), null = inget tak. Där tak överlappar (altantaket under takfoten): det närmast höjden nu
  const L = []; for (const k of roofSurfaces(d)) { const h = iCasing(k.H, x, z, 0.02) ? heightOf(k.t, x, z) : null; if (h != null) L.push(h - k.down - AIR); }
  return L.length ? L.sort((a, b) => (Number.isFinite(now) ? Math.abs(a - now) - Math.abs(b - now) : a - b))[0] : null;
}
function nearest(L, p, max) {   // närmaste punkt på sträckorna [{ a, b }]; nära en ände = hörnet
  let m = null;
  for (const { a, b } of L) {
    const vx = b[0] - a[0], vz = b[2] - a[2], l = Math.hypot(vx, vz); if (l < 0.05) continue;
    let t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[2] - a[2]) * vz) / (l * l))); const corner = Math.min(0.2, l / 4) / l; if (t < corner) t = 0; else if (t > 1 - corner) t = 1;
    const q = [a[0] + vx * t, a[1] + (b[1] - a[1]) * t, a[2] + vz * t], s = Math.hypot(q[0] - p[0], q[2] - p[2]); if (s <= max && (!m || s < m.s - 1e-6)) m = { s, q };
  }
  return m && m.q;
}
// punkten fäst enligt f, null = det finns inget att fästa i där
export function fixed(d, f, p, max = 0.6) {
  if (f === "roof") { const y = underRoof(d, p[0], p[2], p[1]); return y == null ? null : [p[0], y, p[2]]; }
  if (f === "edge") return nearest(roofSurfaces(d).flatMap((k) => k.edges), p, max);
  if (f === "wall") {
    const L = wallSurfaces(d).filter((w) => (p[0] - w.a[0]) * w.n[0] + (p[2] - w.a[1]) * w.n[1] > -0.1).map(({ a, b, n }) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, o = 0.03, ux = ((b[0] - a[0]) / l) * o, uz = ((b[1] - a[1]) / l) * o; return { a: [a[0] + n[0] * o - ux, p[1], a[1] + n[1] * o - uz], b: [b[0] + n[0] * o + ux, p[1], b[1] + n[1] * o + uz] }; });
    return nearest(L, p, max);
  }
  return p;
}
