// A string of lights is drawn along an edge: press on the eaves, a railing or the edge of a deck and follow it with the pointer. The string goes round the corners by itself.
//   samples(path, screen)              the path as points close together, each with its place on the screen. screen(p) gives [x, y] or null when p is behind the camera
//   nearestAlong(S, x, y, path, from)  the place on it nearest the pointer: { s, off }, metres along the path and pixels from it. from: where the pointer was, so that it does not jump to the other side of the house
//   pick(paths, screen, x, y, eye)     the path under the pointer, or null
//   follow(path, u0, u, s)             the way gone so far when the pointer is at s. A closed path can be gone round in either direction, once
//   stretch(path, u0, u1, snap)        the corners from u0 to u1
const STEP = 0.25, JUMP = 14, LOOSE = 1.5, REACH = 36, FAR = 1.5, CORNER = 0.2, WHOLE = 0.3;   // metres; pixels a metre along the path is worth, beyond so many metres at a time; pixels; pixels a metre further away is worth; metres; metres
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const marks = (l) => l.reduce((m, p, i) => (m.push(i ? m[i - 1] + apart(l[i - 1], p) : 0), m), []);
export const lengthOf = (path) => marks(path.l).at(-1);

export function samples({ l }, screen) {
  const out = [], m = marks(l);
  for (let i = 1; i < l.length; i++) { const d = m[i] - m[i - 1], n = Math.max(1, Math.ceil(d / STEP)); for (let k = i > 1 ? 1 : 0; k <= n; k++) { const p = mix(l[i - 1], l[i], k / n); out.push({ s: m[i - 1] + (d * k) / n, p, q: screen(p) }); } }
  return out;
}
const between = (path, a, b) => { const T = lengthOf(path); let d = b - a; if (path.shut) d -= Math.round(d / T) * T; return d; };
export function nearestAlong(S, x, y, path, from = null) {
  let m = null;
  for (let i = 1; i < S.length; i++) {
    const { q: a, s } = S[i - 1], b = S[i].q; if (!a || !b) continue;
    const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))), off = Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y), at = s + (S[i].s - s) * t;
    const w = off + (from == null ? 0 : JUMP * Math.max(0, Math.abs(between(path, from, at)) - LOOSE)); if (!m || w < m.w) m = { w, s: at, off, p: mix(S[i - 1].p, S[i].p, t) };
  }
  return m;
}
export function pick(paths, screen, x, y, eye) {
  let m = null;
  for (const path of paths) { const S = samples(path, screen), h = nearestAlong(S, x, y, path); if (!h || h.off > REACH) continue; const w = h.off + FAR * apart(h.p, eye); if (!m || w < m.w) m = { w, path, S, s: h.s, p: h.p }; }
  return m;
}
export function follow(path, u0, u, s) {
  if (!path.shut) return s;
  const T = lengthOf(path); return Math.max(u0 - T, Math.min(u0 + T, u + between(path, u, s)));
}
export function stretch(path, u0, u1, snap = true) {
  const { l, shut } = path, m = marks(l), T = m.at(-1), wrap = (u) => (shut ? ((u % T) + T) % T : Math.max(0, Math.min(T, u)));
  const at = (u) => { const w = wrap(u); let i = 1; while (i < l.length - 1 && w > m[i]) i++; return mix(l[i - 1], l[i], Math.min(1, (w - m[i - 1]) / (m[i] - m[i - 1] || 1))); };
  const corners = []; for (let k = shut ? Math.floor(Math.min(u0, u1) / T) - 1 : 0, end = shut ? k + 4 : 0; k <= end; k++) m.forEach((v, i) => { if (!(shut && i === l.length - 1)) corners.push([v + k * T, l[i]]); });
  const near = (u) => { if (!snap) return u; const c = corners.reduce((a, [v]) => (Math.abs(v - u) < Math.abs(a - u) ? v : a), Infinity); return Math.abs(c - u) < CORNER ? c : u; };
  let a = near(u0), b = near(u1); if (shut && Math.abs(b - a) > T - WHOLE) b = a + Math.sign(b - a) * T;
  const way = Math.sign(b - a) || 1, out = [at(a)], put = (p) => { if (apart(p, out.at(-1)) > 0.03) out.push([...p]); };
  // where the height jumps two corners lie above each other, and both belong to the string
  for (const [, p] of corners.filter(([v]) => (v - a) * way > 1e-6 && (b - v) * way > 1e-6).sort((p, q) => (p[0] - q[0]) * way)) put(p); put(at(b));
  return out;
}
