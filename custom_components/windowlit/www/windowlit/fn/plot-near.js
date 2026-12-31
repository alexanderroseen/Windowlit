/* How far something on the plot is from the plot boundary and from the house, a hedge moved in from the boundary, and two decks made into one. Only counts, in metres, and what it is given is never changed. */
import { inside, surface } from "./planbuild.js";
import { moveSide, normalOf, sideAt, sidesOf } from "./plot-shape.js";

const EPS = 0.02, r3 = (v) => Math.round(v * 1000) / 1000 + 0, far = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], sin = (u, v) => u[0] * v[1] - u[1] * v[0], minus = (a, b) => [a[0] - b[0], a[1] - b[1]];
/** How thick what is drawn as a line is in the finished house, the same as in planbuild-ground.js: the line is the middle of it. */
export const thickOf = (l) => ({ hedge: 0.6, masonry: 0.25, fence: 0.1, privacyScreen: 0.08, kerb: l.w || 0.12 })[l.sort] || 0;
const along = (q, a, b) => { const v = minus(b, a), t = Math.max(0, Math.min(1, ((q[0] - a[0]) * v[0] + (q[1] - a[1]) * v[1]) / (v[0] ** 2 + v[1] ** 2 || 1))); return mix(a, b, t); };
const sides = (p, closed) => (p.length === 1 ? [[p[0], p[0]]] : Array.from({ length: sidesOf(p, closed) }, (_, i) => sideAt(p, i)));
/** Where two straight pieces cross: how far along each, or null. */
const crossing = ([a, b], [c, d]) => { const u = minus(b, a), v = minus(d, c), D = sin(u, v); if (Math.abs(D) < 1e-9) return null; const w = minus(c, a), t = sin(w, v) / D, s = sin(w, u) / D; return t >= 0 && t <= 1 && s >= 0 && s <= 1 ? { t, s } : null; };
/** The shortest way between two lists of pieces: { d, from, to }. */
function shortest(A, B) {
  let best = null; const put = (from, to) => { const d = far(from, to); if (!best || d < best.d - 1e-9) best = { d, from, to }; };
  for (const a of A) for (const b of B) { const x = crossing(a, b); if (x) { const q = mix(...a, x.t); return { d: 0, from: q, to: q }; } for (const q of a) put(q, along(q, ...b)); for (const q of b) put(along(q, ...a), q); }
  return best;
}
/** How far outside the plot a point is: less than nought inside it. */
const outside = (q, lot) => { const d = Math.min(...sides(lot, true).map((s) => far(q, along(q, ...s)))); return inside(q, lot) ? -d : d; };
const less = (n, a, b) => { if (!n || n.d < 1e-9) return n; const k = Math.min(n.d, a), m = Math.min(n.d - k, b); return { d: n.d - k - m, from: mix(n.from, n.to, k / n.d), to: mix(n.to, n.from, m / n.d) }; };

/** s: a shape of plot-shape.js. lot: the plot boundary or null, walls: those of the ground floor. Answers { plot, house, over }: the shortest way to each as { d, from, to } or null, and how far it reaches outside the boundary. */
export function nearOf(s, lot, walls) {
  const half = s.kind === "lines" ? thickOf(s.item) / 2 : 0, own = sides(s.p, s.closed), solid = s.closed && !s.loop; let house = null, over = 0;
  for (const w of walls) { if (w.arc) continue; const n = less(shortest(own, [[w.a, w.b]]), half, w.t / 2); if (!house || n.d < house.d) house = n; }
  if (house && solid && walls.some((w) => inside(w.a, s.p))) house = null;   // a lawn has the house on it
  if (!lot || lot.length < 3 || s.kind === "plot") return { plot: null, house, over };
  own.forEach(([a, b], i) => { const N = half ? normalOf(s.p, i) : [0, 0]; for (let k = 0; k <= 8; k++) { const q = mix(a, b, k / 8); for (const h of half ? [half, -half] : [0]) over = Math.max(over, outside([q[0] + N[0] * h, q[1] + N[1] * h], lot)); } });
  return { plot: less(shortest(own, sides(lot, true)), half, 0), house, over: over < EPS ? 0 : r3(over) };
}

/** Every side that lies along the boundary, with its middle from metres inside it, is put to metres inside it. null when no side does or it cannot be done. */
function shift(s, lot, from, to, eps) {
  let p = s.p, map = p.map((_, i) => i), n = 0;
  for (let i = 0; i < sidesOf(s.p, s.closed); i++) {
    const k = map[i], [a, b] = sideAt(p, k), N = normalOf(p, k), at = [0.02, 0.5, 0.98].map((t) => mix(a, b, t)); if (at.some((q) => Math.abs(outside(q, lot) + from) > eps)) continue;
    const m = at[1], way = [1, -1].find((v) => outside([m[0] + N[0] * v * 0.05, m[1] + N[1] * v * 0.05], lot) < outside(m, lot) - 0.02 || (from < 0.03 && inside([m[0] + N[0] * v * 0.05, m[1] + N[1] * v * 0.05], lot))); if (!way) continue;
    const r = moveSide(p, k, way * (to + outside(m, lot)), s.closed); if (!r.ok) return null; p = r.p; map = map.map((e) => r.edge[e]); n++;
  }
  return n ? { ok: true, p, place: s.p.map((_, i) => i), edge: map } : null;
}
/** A hedge, a wall or a fence on the boundary, moved in so that all of it stands on the own plot. */
export const moveIn = (s, lot) => (s.kind === "lines" && lot?.length > 2 && thickOf(s.item) ? shift(s, lot, 0, thickOf(s.item) / 2, 0.03) : null);
/** The other way: back to the line of the boundary, for what was moved in. */
export const moveBack = (s, lot) => (s.kind === "lines" && lot?.length > 2 && thickOf(s.item) ? shift(s, lot, thickOf(s.item) / 2, 0, 0.004) : null);

// ---- two decks into one
const onto = (q, P) => { for (const c of P) if (far(q, c) < 0.03) return c.slice(); for (const s of sides(P, true)) { const c = along(q, ...s); if (far(q, c) < 0.03) return c; } return q.slice(); };
/** The outline round two shapes that lie against each other or on each other, or null when they do not, or when there would be a hole in the middle. */
export function unite(a, b) {
  const right = (p) => (surface(p) < 0 ? p.slice().reverse() : p), A = right(a), B = right(b).map((q) => onto(q, A)), left = [];
  for (const [P, Q, first] of [[A, B, true], [B, A, false]]) for (const e of sides(P, true)) {
    const at = [0, 1], L = far(...e); if (L < 1e-6) continue;
    for (const f of sides(Q, true)) { const x = crossing(e, f); if (x) at.push(x.t); if (far(f[0], along(f[0], ...e)) < 0.005) at.push(far(e[0], along(f[0], ...e)) / L); }
    at.sort((x, y) => x - y);
    for (let i = 1; i < at.length; i++) {
      if ((at[i] - at[i - 1]) * L < 0.005) continue; const m = mix(...e, (at[i] + at[i - 1]) / 2), shared = sides(Q, true).find((f) => far(m, along(m, ...f)) < 0.005);
      if (shared) { const u = minus(e[1], e[0]), v = minus(shared[1], shared[0]); if (!first || u[0] * v[0] + u[1] * v[1] < 0) continue; } else if (inside(m, Q)) continue;
      left.push([mix(...e, at[i - 1]), mix(...e, at[i])]);
    }
  }
  if (!left.length) return null; const ring = [left[0][0]]; let now = left.shift();
  while (left.length) { const k = left.findIndex((s) => far(s[0], now[1]) < 0.01); if (k < 0) return null; now = left.splice(k, 1)[0]; ring.push(now[0]); }
  if (far(now[1], ring[0]) > 0.01) return null;
  if (ring.some((q, i) => ring.some((c, k) => k > i && far(q, c) < 0.01))) return null;   // only a corner in common, or a hole
  const p = ring.filter((q, i) => { const c = ring[(i + ring.length - 1) % ring.length], d = ring[(i + 1) % ring.length]; return far(q, along(q, c, d)) > 0.005; }).map((q) => q.map(r3));
  return p.length > 2 && p.length <= 64 && Math.abs(surface(p)) > Math.max(Math.abs(surface(a)), Math.abs(surface(b))) + 0.01 ? p : null;
}
/** The stairs of a deck on another outline: where they were on the ground, or null when that edge is gone. */
function stairsOn(d, p) {
  const t = d.stairs; if (!t || !d.p[t.edge]) return null; const [a, b] = sideAt(d.p, t.edge), at = mix(a, b, (t.pos + t.width / 2) / (far(a, b) || 1));
  for (let e = 0; e < p.length; e++) { const [c, f] = sideAt(p, e), L = far(c, f), q = along(at, c, f); if (far(at, q) < 0.03 && Math.abs(sin(minus(b, a), minus(f, c))) < 0.02 * L * far(a, b) && L >= 0.5) { const width = Math.min(t.width, L); return { ...t, edge: e, width: r3(width), pos: r3(Math.min(L - width, Math.max(0, far(c, q) - width / 2))) }; } }
  return null;
}
/** The decks that deck d can be made one with: those just as high that lie against it. [{ other, p, stairs }] */
export function joinsOf(d, decks) {
  const h = (x) => x.h ?? 0.3; return decks.filter((x) => x !== d && Math.abs(h(x) - h(d)) < 0.005).flatMap((other) => { const p = unite(d.p, other.p); return p ? [{ other, p, stairs: stairsOn(d, p) || stairsOn(other, p) }] : []; });
}
