

import { say } from "./lang.js";

export const FIXED = { own: "Custom height", roof: "Under roof", edge: "The eaves", rail: "Railing or screen", deck: "Edge of the deck", wall: "The wall" };
export const MAX_LAMPS = 600, MAX_POINTS = 100;
const r2 = (v) => Math.round(v * 100) / 100, r3 = (v) => Math.round(v * 1000) / 1000;
export const spacing = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const degrees = (a, b) => ((Math.round((Math.atan2(b[2] - a[2], b[0] - a[0]) * 180) / Math.PI) % 360) + 360) % 360;
export const copyOf = (f) => f && { ...f, d: f.d.map((l) => l.map((p) => [...p])) };
export const lengthM = (f) => f.d.reduce((s, l) => s + l.slice(1).reduce((t, p, i) => t + spacing(l[i], p), 0), 0);

function corner(a0, a, b, b1, max) {
  const ux = a[0] - a0[0], uz = a[2] - a0[2], vx = b[0] - b1[0], vz = b[2] - b1[2], lu = Math.hypot(ux, uz), lv = Math.hypot(vx, vz), D = ux * vz - uz * vx;
  if (lu < 1e-3 || lv < 1e-3 || Math.abs(D) < 0.6 * lu * lv) return null;
  const wx = b[0] - a[0], wz = b[2] - a[2], s = (wx * vz - wz * vx) / D, t = (wx * uz - wz * ux) / D;
  return s * lu > 0.05 && t * lv > 0.05 && s * lu < max && t * lv < max ? [a[0] + ux * s, (a[1] + b[1]) / 2, a[2] + uz * s] : null;
}
const median = (P) => { const d = P.slice(1).map((p, i) => spacing(P[i], p)).sort((a, b) => a - b); return d[d.length >> 1] || 0; };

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
export function simplify(l, tol) {
  if (l.length < 3) return l;
  const a = l[0], b = l[l.length - 1], v = b.map((x, i) => x - a[i]), q = v.reduce((s, x) => s + x * x, 0) || 1e-9; let m = 0, k = 0;
  for (let i = 1; i < l.length - 1; i++) { const t = Math.max(0, Math.min(1, v.reduce((s, x, j) => s + x * (l[i][j] - a[j]), 0) / q)), d = spacing(l[i], a.map((x, j) => x + v[j] * t)); if (d > m) { m = d; k = i; } }
  return m <= tol ? [a, b] : [...simplify(l.slice(0, k + 1), tol).slice(0, -1), ...simplify(l.slice(k), tol)];
}
function zigzag(r) {
  if (r.length < 5) return null;
  const mit = (w) => { const q = r.filter((_, i) => i % 2 === w); return q.reduce((s, p) => s.map((x, i) => x + p[i] / q.length), [0, 0, 0]); };
  const m0 = r[0], m1 = r[(r.length - 1) & ~1], ux = m1[0] - m0[0], uz = m1[2] - m0[2], l = Math.hypot(ux, uz); if (l < 0.5) return null;
  const n = [-uz / l, ux / l], out = (p) => p[0] * n[0] + p[2] * n[1], j = out(mit(0)), u = out(mit(1)), s = Math.abs(j - u) / 2;
  if (s < 0.05 || r.some((p, i) => Math.abs(out(p) - (i % 2 ? u : j)) > s * 0.4)) return null;
  const middle = (j + u) / 2; return { s, l: [r[0], r[r.length - 1]].map((p) => { const d = middle - out(p); return [p[0] + n[0] * d, p[1], p[2] + n[1] * d]; }) };
}
export function fromPoints(P, tol = 0.05) {
  const parts = partsOf(P), z = parts.map(zigzag), sick = z.length && z.every(Boolean);
  const d = (sick ? z.map((q) => q.l) : parts.map((l) => simplify(l, tol))).map((l) => (l.length < 2 ? [l[0], [l[0][0] + 0.1, l[0][1], l[0][2]]] : l).map((p) => p.map(r3)));
  const s = sick ? r2(z.reduce((t, q) => t + q.s, 0) / z.length) : 0, cc = median(P);
  return { d, cc: r2(Math.max(0.05, s ? Math.sqrt(Math.max(0.0025, cc * cc - 4 * s * s)) : cc) || 0.5), s, f: "own" };
}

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

export function slingError(f) {
  if (!f.d.length) return "The string needs at least one segment.";
  if (f.d.reduce((s, l) => s + l.length, 0) > MAX_POINTS) return say("The string may have at most {n} corners.", { n: MAX_POINTS });
  if (f.d.reduce((s, l) => s + l.slice(1).reduce((t, p, i) => t + spacing(l[i], p), 0) / f.cc + 2, 0) > MAX_LAMPS) return say("There will be more than {n} lamps. Increase the distance between them.", { n: MAX_LAMPS });
  return null;
}
const number = (v, a, b) => typeof v === "number" && Number.isFinite(v) && v >= a && v <= b, point = (p) => Array.isArray(p) && p.length === 3 && p.every((v) => number(v, -1000, 1000));

export function readForm(v) {
  const f = Array.isArray(v) && v[2] && typeof v[2] === "object" && v[2].form;
  if (!f || typeof f !== "object" || !Array.isArray(f.d) || !f.d.length || !f.d.every((l) => Array.isArray(l) && l.length >= 2 && l.every(point)) || !number(f.cc, 0.05, 20)) return null;
  const out = { d: f.d.map((l) => l.map((p) => [...p])), cc: f.cc, s: number(f.s, 0, 5) ? f.s : 0, f: Object.prototype.hasOwnProperty.call(FIXED, f.f) ? f.f : "own" };
  return slingError(out) ? null : out;
}
/** The light points saved beside a shape that can no longer be read, and a shape made from them: { form, p }. Null when no shape was ever saved. */
export function savedPoints(v) {
  const o = Array.isArray(v) && v[2] && typeof v[2] === "object" ? v[2] : null;
  if (!o || !("form" in o) || readForm(v) || !Array.isArray(o.p) || o.p.length < 2 || o.p.length > MAX_LAMPS + 100 || !o.p.every(point)) return null;
  for (let tol = 0.05; tol < 2; tol *= 2) { const form = fromPoints(o.p, tol); if (!slingError(form)) return { form, p: o.p.map((q) => [...q]) }; }
  return null;
}
/** The shape moved and turned with the thing it stands on. m is the size of the thing (b, d, h). Null when less than half of the lights are on it. */
export function carried(f, m, from, to) {
  const rad = (v) => ((v.aimDir || 0) * Math.PI) / 180, c = Math.cos(rad(from)), s = Math.sin(rad(from)), C = Math.cos(rad(to)), S = Math.sin(rad(to)), y0 = from.y || 0, dy = (to.y || 0) - y0;
  const local = (p) => { const x = p[0] - from.x, z = p[2] - from.z; return [x * c - z * s, x * s + z * c]; };
  const on = (p) => { const [x, z] = local(p); return Math.abs(x) <= m.b / 2 + 0.15 && Math.abs(z) <= m.d / 2 + 0.15 && p[1] >= y0 - 0.05 && p[1] <= y0 + m.h + 0.15; };
  const P = toPoints(f); if (P.filter(on).length * 2 < P.length) return null;
  return { ...f, d: f.d.map((l) => l.map((p) => { const [x, z] = local(p); return [r3(to.x + x * C + z * S), r3(p[1] + dy), r3(to.z - x * S + z * C)]; })) };
}
export function writeForm(f, x, z) { return [r2(x), r2(z), { form: { d: f.d.map((l) => l.map((p) => p.map(r3))), cc: r3(f.cc), s: r3(f.s || 0), f: f.f || "own" }, p: toPoints(f) }]; }
export function validLightString(v) {
  if (!readForm(v) && !savedPoints(v)) return "the string's shape is invalid";
  if (!number(v[0], -1000, 1000) || !number(v[1], -1000, 1000) || Object.keys(v[2]).some((k) => k !== "form" && k !== "p")) return "unknown field in the string's position";
  return Array.isArray(v[2].p) && v[2].p.length <= MAX_LAMPS + 100 && v[2].p.every(point) ? true : "the string's light points are faulty";
}
