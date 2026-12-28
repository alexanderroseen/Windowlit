// What a string of lights can be attached to: the ceiling above it, the eaves, a railing or a screen, the edge of a deck and a wall. Only reads the model.
//   fixed(d, kind, p, max)   the nearest place of that kind, or null. kind as in FIXED (string-shape.js)
//   around(d, kind, p)       the way round the roof ("edge"), the deck ("deck") or the door or window ("opening") that lies nearest p: [[[x, y, z], …], …], closed when nothing is in the way
//   edgePaths(d)             every eaves, edge of a deck and railing as one line, to draw a string along
//   roofSurfaces(d)          every roof: the house's own, drawn or given as panels, and things that carry one (a shed, a patio roof)
// indoor-edges.js finds the edges in a room with the same outlines, sides and chains.
import { wallSurfaces } from "./wall-surfaces.js";
import { roomAt } from "./room-at.js";
import { shapeOf } from "./yard-surfaces.js";

// A drawn roof is called tak_<shape>_<part>, one with panels of its own roof_<part>, a flat one after its room. In a ready-made model "tak" stands somewhere in the name.
const DRAWN = /^(?:roof|tak_(?:sadel|valm|pulpet))_(?:(.+)_)?\d+$/, READY = /(^|_)tak(_|$)/, NOT_READY = /^(armatur|lampa|granne)|_(kant|gavel|fasad|profil|u)(_|$)|^tak_(gavel|fasad|inne)/;
const RAIL = /^(racke|staket|protection|masonry)_/, BOARD = /^tak_fasad_kant_(.+)$/;
// metres: how far out from the roof the string hangs, and how far under it; ROOF_STEP and DECK_STEP: two that meet with less between them are gone round as one
const EDGE_OUT = 0.07, AIR = 0.02, DECK_OUT = 0.02, DECK_DOWN = 0.04, RIM = 0.06, RAIL_UP = 0.04, ROOF_STEP = 1.2, DECK_STEP = 0.1, BESIDE = 0.15, THIN = 0.25;
const { hypot, abs, min, max } = Math, r2 = (v) => Math.round(v * 100) / 100;

const pointsOf = (o) => (o.d || []).flatMap(({ p }) => partPts(p));
export const partPts = (p = []) => { const l = []; for (let i = 0; i + 2 < p.length; i += 3) l.push([p[i] / 100, p[i + 1] / 100, p[i + 2] / 100]); return l; };
export const trianglesOf = (o) => (o.d || []).flatMap(({ p, i = [] }) => { const P = partPts(p), l = []; for (let k = 0; k + 2 < i.length; k += 3) l.push([P[i[k]], P[i[k + 1]], P[i[k + 2]]]); return l; });
const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
export const areaOf = (R) => R.reduce((s, a, i) => { const b = R[(i + 1) % R.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;

/* The outline seen from above, [x, z], with the outside to the right of each side. */
export function hull(P) {
  const p = [...new Map(P.map((q) => [`${r2(q[0])},${r2(q[2])}`, [q[0], q[2]]])).values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (p.length < 3) return [];
  const half = (l) => { const h = []; for (const q of l) { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], q) <= 1e-4) h.pop(); h.push(q); } h.pop(); return h; };
  return [...half(p), ...half([...p].reverse())];
}
/* Sides [a, b] in any order made into one ring, or null when they do not close. */
function ringOf(sides) {
  const key = (q) => q.map((v) => Math.round(v * 50)).join(), at = new Map(); for (const [a, b] of sides) for (const [q, r] of [[a, b], [b, a]]) at.set(key(q), [...(at.get(key(q)) || []), r]);
  if (sides.length < 3 || [...at.values()].some((l) => l.length !== 2)) return null;
  const R = [sides[0][0]]; let next = sides[0][1], from = R[0]; while (key(next) !== key(R[0]) && R.length <= sides.length) { R.push(next); const [p, q] = at.get(key(next)), to = key(p) === key(from) ? q : p; from = next; next = to; }
  if (R.length !== sides.length) return null; return areaOf(R) < 0 ? R.reverse() : R;
}
const straight = (R) => R.filter((q, i) => { const a = R[(i + R.length - 1) % R.length], b = R[(i + 1) % R.length]; return abs(turn(a, q, b)) > 1e-3 * hypot(b[0] - a[0], b[1] - a[1]); });
/* A roof with a corner that goes in is not its hull: the sides that only one triangle has, seen from above, are its outline. */
function outline(T, H) {
  const k2 = (q) => `${Math.round(q[0] * 50)},${Math.round(q[2] * 50)}`, seen = new Set(), sides = new Map(); let area = 0;
  for (const t of T) {
    const a = abs(turn([t[0][0], t[0][2]], [t[1][0], t[1][2]], [t[2][0], t[2][2]])) / 2, id = t.map(k2).sort().join(" "); if (a < 1e-3 || seen.has(id)) continue; seen.add(id); area += a;
    for (const [a1, b1] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) { const k = [k2(a1), k2(b1)].sort().join(" "); sides.set(k, sides.has(k) ? null : [[a1[0], a1[2]], [b1[0], b1[2]]]); }
  }
  if (area > 0.98 * areaOf(H)) return H;
  const R = ringOf([...sides.values()].filter(Boolean)); return R && areaOf(R) > 0.98 * area ? straight(R) : H;
}
export const within = (R, x, z) => { let c = false; for (let i = 0, j = R.length - 1; i < R.length; j = i++) { const [x1, z1] = R[i], [x2, z2] = R[j]; if ((z1 > z) !== (z2 > z) && x < ((x2 - x1) * (z - z1)) / (z2 - z1) + x1) c = !c; } return c; };
export const toSide = (a, b, x, z) => { const vx = b[0] - a[0], vz = b[1] - a[1], t = max(0, min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / (vx * vx + vz * vz || 1))); return hypot(a[0] + vx * t - x, a[1] + vz * t - z); };
const toRing = (R, x, z) => min(...R.map((a, i) => toSide(a, R[(i + 1) % R.length], x, z)));
function heights(T, x, z) {
  const out = [];
  for (const [a, b, c] of T) {
    const D = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]); if (abs(D) < 1e-6) continue;
    const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / D, v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / D; if (u < -1e-3 || v < -1e-3 || u + v > 1.001) continue;
    out.push(u * a[1] + v * b[1] + (1 - u - v) * c[1]);
  }
  return out;
}
/* The height at a point on the outline too, where rounding can leave it just outside. */
const nearIn = (k, x, z) => k.h(x, z) ?? k.h(x + (k.c[0] - x) * 0.01, z + (k.c[1] - z) * 0.01) ?? k.h(x + (k.c[0] - x) * 0.04, z + (k.c[1] - z) * 0.04);
const middle = (R) => R.reduce((s, q) => [s[0] + q[0] / R.length, s[1] + q[1] / R.length], [0, 0]);

const cached = (d, name, make) => { if (!d) return []; if (!d[name]) Object.defineProperty(d, name, { value: make(), enumerable: false, configurable: true }); return d[name]; };

export const roofSurfaces = (d) => cached(d, "_slingRoof", () => {
  const T = [], rooms = new Set((d.room || []).map((r) => "tak_" + r.id)), all = d.object || [];
  for (const o of all) {
    const item = !!o.carries; if (!item && !DRAWN.test(o.n) && !rooms.has(o.n) && (!READY.test(o.n) || NOT_READY.test(o.n))) continue;
    const P = pointsOf(o), H0 = hull(P); if (H0.length < 3) continue; const t = trianglesOf(o), H = item ? H0 : outline(t, H0);
    // under a thing that carries a roof there are walls, shelves and a floor: only what lies close to its top is the roof
    const h = (x, z) => { const l = heights(t, x, z); if (!l.length) return null; const top = item ? max(...l) - 0.35 : -Infinity; return min(...l.filter((v) => v > top)); };
    T.push({ n: o.n, P, H, h, c: middle(H), item, down: 0, edges: [], ...(item ? { rim: (x, z, c = middle(H)) => max(...heights(t, x + (c[0] - x) * 0.03, z + (c[1] - z) * 0.03)) - RIM } : {}) });
  }
  for (const k of T) {
    if (k.item) continue;
    const pre = k.n.startsWith("roof") ? k.n + "_" : k.n.slice(0, k.n.search(/_tak(_|$)/)) + "_", part = DRAWN.exec(k.n);
    for (const o of all) {
      const board = BOARD.exec(o.n);
      if (board) {   // the board round the roof: the string goes under it
        if (part && part[1] && part[1] !== board[1]) continue;
        const V = pointsOf(o), low = min(...V.map((q) => q[1])), top = max(...V.map((q) => q[1]));
        for (const [x, y, z] of V) { if (toRing(k.H, x, z) > BESIDE) continue; const h = nearIn(k, x, z); if (h != null && h - y < 0.6 && (part || (top - h < 0.3 && h - low > 0))) k.down = max(k.down, h - y); }
        continue;
      }
      if (!o.n.startsWith(pre) || T.some((q) => q.n === o.n)) continue; let m = 0, peak = Infinity, ok = true; const V = pointsOf(o), wide = (j) => max(...V.map((q) => q[j])) - min(...V.map((q) => q[j])); if (!V.length || max(wide(0), wide(2)) < 1) continue;
      for (const [x, y, z] of V) { const h = k.h(x + (k.c[0] - x) * 0.01, z + (k.c[1] - z) * 0.01); if (h == null || h - y > 0.4 || y - h > 0.6) { ok = false; break; } m = max(m, h - y); peak = min(peak, h - y); }
      if (ok && peak < 0.1) k.down = max(k.down, m);
    }
  }
  // A roof that lies lower hides nothing: the string passes above it. A thing in the garden hides nothing of the house.
  for (const k of T) k.edges = sidesOf(k, T, (q, x, z, y) => (!q.item || k.item) && (nearIn(q, x, z) ?? Infinity) >= y - 0.3).filter((s) => long(s) > 0.3).map((s) => hungFrom(k, s, EDGE_OUT));
  return T;
});
const levelAt = (k, x, z) => k.rim ? k.rim(x, z) : min(...k.P.filter((q) => hypot(q[0] - x, q[2] - z) < 0.06).map((q) => q[1]), (nearIn(k, x, z) ?? Infinity)) - k.down - AIR;

const long = ({ a, b }) => hypot(b[0] - a[0], b[1] - a[1]);
/* The sides of k's outline that no other one hides, cut where another outline crosses: { a, b, u, n, ends }, u along and n out from it. ends: which ends are corners of k. */
export function sidesOf(k, all, hides) {
  const out = [], T = all.filter((q) => q !== k), place = all.indexOf(k);
  k.H.forEach((a, i) => {
    const b = k.H[(i + 1) % k.H.length], l = hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.02) return;
    const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n = [u[1], -u[0]], cut = [0, l];
    for (const q of T) q.H.forEach((c, j) => {
      const e = q.H[(j + 1) % q.H.length], s = (p) => (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1], away = (p) => (p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1], x = away(c), y = away(e);
      if (abs(x) < BESIDE) cut.push(s(c)); if (abs(x - y) > 1e-6 && (x > 0) !== (y > 0)) cut.push(s(c) + ((s(e) - s(c)) * x) / (x - y));
    });
    const C = cut.filter((v) => v >= 0 && v <= l).sort((x, y) => x - y).filter((v, j, L) => !j || v - L[j - 1] > 0.02); if (l - C[C.length - 1] > 1e-6) C[C.length - 1] = l;
    let last = null;
    for (let j = 0; j + 1 < C.length; j++) {
      const [s, e] = [C[j], C[j + 1]], at = (t, o) => [a[0] + u[0] * t + n[0] * o, a[1] + u[1] * t + n[1] * o];
      const gone = [0.1, 0.3, 0.5, 0.7, 0.9].filter((t) => { const v = s + (e - s) * t, [x, z] = at(v, 0), y = nearIn(k, x, z) ?? 0;
        return T.some((q) => ([0.02, BESIDE].some((o) => within(q.H, ...at(v, o))) || (all.indexOf(q) < place && within(q.H, ...at(v, -0.02)) && toRing(q.H, x, z) < 0.03)) && hides(q, x, z, y)); });
      if (gone.length > 2) { last = null; continue; }
      if (last) { last.b = at(e, 0); last.ends[1] = e === l; } else out.push((last = { k, a: at(s, 0), b: at(e, 0), u, n, ends: [s === 0, e === l] }));
    }
  });
  return out.filter((s) => long(s) > 0.03);
}
const hungFrom = (k, { a, b, u, n, ends }, out) => { const put = (p, w) => [p[0] + n[0] * out + u[0] * w, levelAt(k, ...p), p[1] + n[1] * out + u[1] * w]; return { a: put(a, ends[0] ? -out : 0), b: put(b, ends[1] ? out : 0) }; };

/* Surfaces that meet, with at most step between them where they do, belong together. */
function groupsOf(T, step) {
  const of = T.map((_, i) => i), top = (i) => (of[i] === i ? i : top(of[i]));
  T.forEach((k, i) => T.forEach((q, j) => {
    if (i === j || k.item !== q.item || top(i) === top(j)) return;
    const meet = k.H.some((a, m) => { const b = k.H[(m + 1) % k.H.length], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, N = max(2, Math.ceil(l / 0.4)); for (let t = 0; t <= N; t++) { const f = t / N, x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f, X = x + ((b[1] - a[1]) / l) * BESIDE, Z = z - ((b[0] - a[0]) / l) * BESIDE; if (within(q.H, X, Z) && abs((nearIn(k, x, z) ?? Infinity) - (nearIn(q, X, Z) ?? 0)) <= step) return true; } return false; });
    if (meet) of[top(i)] = top(j);
  }));
  const by = new Map(); T.forEach((k, i) => by.set(top(i), [...(by.get(top(i)) || []), k])); return [...by.values()];
}
/* The sides one after another, each starting where the one before ended, at most 0.4 m away. */
export function chains(S) {
  const left = [...S], out = [], far = (p, q) => hypot(p[0] - q[0], p[1] - q[1]);
  while (left.length) {
    const c = [left.shift()]; let shut = false;
    for (;;) {
      const end = c[c.length - 1].b; let best = -1, least = 0.4; left.forEach((s, i) => { const w = far(s.a, end); if (w < least) { least = w; best = i; } });
      if (c.length > 1 && far(c[0].a, end) <= least) { shut = true; break; } if (best < 0) break; c.push(...left.splice(best, 1));
    }
    if (!shut) for (;;) { const i = left.findIndex((s) => far(s.b, c[0].a) < 0.4); if (i < 0) break; c.unshift(...left.splice(i, 1)); }
    out.push({ c, shut });
  }
  return out;
}
/* A chain as the corners of a string that hangs out from it. y(side, corner) is its height there; where the height jumps the string goes straight up or down. */
export function lineOf({ c, shut }, out, y) {
  const line = (s) => [s.a[0] + s.n[0] * out, s.a[1] + s.n[1] * out], L = [], put = (x, z, h) => { const p = L[L.length - 1], q = [x, h, z]; if (!p || hypot(p[0] - x, p[1] - h, p[2] - z) > 0.03) L.push(q); };
  const corner = (s, t) => {
    const D = s.u[0] * t.u[1] - s.u[1] * t.u[0], p = line(s), q = line(t); let x, z;
    if (abs(D) > 0.05) { const w = ((q[0] - p[0]) * t.u[1] - (q[1] - p[1]) * t.u[0]) / D; x = p[0] + s.u[0] * w; z = p[1] + s.u[1] * w; }
    if (x == null || hypot(x - s.b[0], z - s.b[1]) > 0.6) { x = (s.b[0] + t.a[0]) / 2 + s.n[0] * out; z = (s.b[1] + t.a[1]) / 2 + s.n[1] * out; }
    const h = y(s, s.b), g = y(t, t.a); if (abs(h - g) < 0.06) put(x, z, min(h, g)); else { put(x, z, h); put(x, z, g); }
  };
  if (!shut) put(c[0].a[0] + c[0].n[0] * out, c[0].a[1] + c[0].n[1] * out, y(c[0], c[0].a));
  for (let i = 0; i + 1 < c.length; i++) corner(c[i], c[i + 1]);
  const e = c[c.length - 1]; if (shut) { corner(e, c[0]); L.unshift([...L[L.length - 1]]); if (hypot(...L[0].map((v, i) => v - L[1][i])) < 0.03) L.shift(); } else put(e.b[0] + e.n[0] * out, e.b[1] + e.n[1] * out, y(e, e.b));
  return tidy(L);
}
/* Corners on a straight line between their neighbours are taken away. */
function tidy(L) {
  for (let i = L.length - 2; i > 0; i--) { const [a, p, b] = [L[i - 1], L[i], L[i + 1]], v = b.map((x, j) => x - a[j]), q = v.reduce((s, x) => s + x * x, 0); if (q < 1e-6) continue; const t = v.reduce((s, x, j) => s + x * (p[j] - a[j]), 0) / q; if (t > 0 && t < 1 && hypot(...p.map((x, j) => x - a[j] - v[j] * t)) < 0.02) L.splice(i, 1); }
  return L;
}

/* The smallest rectangle round a thing seen from above: { a, b } along the middle of it, and how wide it is. */
export function lengthwise(P) {
  let best = null; const H = hull(P); if (H.length < 3) return null;
  H.forEach((p, i) => { const q = H[(i + 1) % H.length], l = hypot(q[0] - p[0], q[1] - p[1]); if (l < 0.01) return; const u = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], s = H.map((r) => r[0] * u[0] + r[1] * u[1]), t = H.map((r) => r[1] * u[0] - r[0] * u[1]), S = [min(...s), max(...s)], W = [min(...t), max(...t)], area = (S[1] - S[0]) * (W[1] - W[0]); if (!best || area < best.area - 1e-6) best = { u, S, W, area }; });
  let { u, S, W } = best; if (S[1] - S[0] < W[1] - W[0]) { [S, W] = [W, [-S[1], -S[0]]]; u = [-u[1], u[0]]; }
  const m = (W[0] + W[1]) / 2, at = (s) => [s * u[0] - m * u[1], s * u[1] + m * u[0]], tops = (s) => { const near = P.filter((q) => abs(q[0] * u[0] + q[2] * u[1] - s) < 0.3); return max(...(near.length ? near : P).map((q) => q[1])); };
  return { a: at(S[0]), b: at(S[1]), width: W[1] - W[0], length: S[1] - S[0], tops: [tops(S[0]), tops(S[1])] };
}
/** The top of every railing, fence, screen and trellis outdoors: [{ a, b }]. */
export const railLines = (d) => cached(d, "_slingRail", () => {
  const out = [], add = (r) => out.push({ a: [r.a[0], r.tops[0] + RAIL_UP, r.a[1]], b: [r.b[0], r.tops[1] + RAIL_UP, r.b[1]] });
  for (const o of d.object || []) {
    if (RAIL.test(o.n)) {
      const own = [];   // posts and slats: the highest of what lies in one line is the rail
      for (const r of (o.d || []).map(({ p }) => lengthwise(partPts(p))).filter((r) => r && r.length > 0.4 && r.width < 0.4).sort((a, b) => max(...b.tops) - max(...a.tops))) if (!own.some((q) => [r.a, r.b].every((p) => toSide(q.a, q.b, ...p) < 0.1))) own.push(r);
      for (const r of own) {
        const last = own.find((q) => q !== r && !q.gone && !r.gone && abs((q.b[0] - q.a[0]) * (r.b[1] - r.a[1]) - (q.b[1] - q.a[1]) * (r.b[0] - r.a[0])) < 0.02 * q.length * r.length && [[q.a, r.a], [q.a, r.b], [q.b, r.a], [q.b, r.b]].some(([x, y]) => hypot(x[0] - y[0], x[1] - y[1]) < 0.12) && abs(q.tops[0] - r.tops[0]) + abs(q.tops[1] - r.tops[1]) < 0.02);
        if (!last) continue; const E = [[last.a, r.a], [last.a, r.b], [last.b, r.a], [last.b, r.b]].map(([x, y]) => [x, y, hypot(x[0] - y[0], x[1] - y[1])]).sort((x, y) => y[2] - x[2])[0]; Object.assign(last, { a: E[0], b: E[1], length: E[2] }); r.gone = true;
      }
      own.filter((r) => !r.gone).forEach(add); continue;
    }
    if (!o.fm || o.wall || o.roof || o.carries) continue;
    const P = pointsOf(o); if (!P.length) continue; const low = min(...P.map((q) => q[1])), high = max(...P.map((q) => q[1])) - low; if (high < 0.5 || high > 2.6) continue;
    const r = lengthwise(P); if (r && r.width <= THIN && r.length >= 0.8 && !roomAt(d.room, (r.a[0] + r.b[0]) / 2, (r.a[1] + r.b[1]) / 2, { y: low + 0.2 }) && !wallSurfaces(d).some((w) => toSide(w.a, w.b, (r.a[0] + r.b[0]) / 2, (r.a[1] + r.b[1]) / 2) < 0.4)) add(r);
  }
  return out;
});

const deckSurfaces = (d) => cached(d, "_slingDeck", () => {
  const T = [];
  for (const o of d.object || []) {
    const drawn = /^dack_/.test(o.n) && !/_mobel_/.test(o.n); if (!drawn && !o.deck && d.planItems?.[o.n]?.type !== "plankDeck") continue;   // one from the catalogue is a deck too, also when it was put there in the picture
    const P = pointsOf(o), s = drawn && shapeOf(o), H = (s && ringOf(s.lines.map(([a, b, c, e]) => [[a, b], [c, e]]))) || hull(P); if (H.length < 3) continue;
    const top = max(...P.map((q) => q[1])); T.push({ n: o.n, source: o, P: [], H: straight(H), h: () => top, c: middle(H), item: false, down: DECK_DOWN - AIR });
  }
  return T;
});
/* The side towards the house has a wall behind it, and is no edge. */
const freeSide = (d, k, s) => { const y = k.h(), W = wallSurfaces(d).filter((w) => w.y2 > y + 0.5 && w.y1 < y + 2.6); return [0.1, 0.3, 0.5, 0.7, 0.9].filter((t) => W.some((w) => toSide(w.a, w.b, s.a[0] + (s.b[0] - s.a[0]) * t, s.a[1] + (s.b[1] - s.a[1]) * t) < 0.45)).length < 3; };
const deckEdges = (d) => cached(d, "_slingDeckEdge", () => { const T = deckSurfaces(d); return T.flatMap((k) => sidesOf(k, T, (q) => q.h() >= k.h() - DECK_STEP).filter((s) => long(s) > 0.3 && freeSide(d, k, s)).map((s) => hungFrom(k, s, DECK_OUT))); });

// Vertical faces on the rim, excluding the thin top planks and inset legs.
function fasciaSides(d) {
  const decks = deckSurfaces(d);
  return cached(d, "_fasciaSides", () => {
    const steps = (d.object || []).filter(o => /^trappa_/.test(o.n)).flatMap(o => o.d.map(part => {
      const p = partPts(part.p);
      return { H: hull(p), top: max(...p.map(v => v[1])) };
    }));
    return decks.flatMap(k => {
      const faces = trianglesOf(k.source);
      return sidesOf(k, decks, q => q.h() >= k.h() - .02).filter(s => freeSide(d, k, s)).flatMap(s => {
        const { a, u, n } = s, length = long(s);
        const bands = [];
        for (const tri of faces) {
          if (tri.some(([x, , z]) => abs((x - a[0]) * n[0] + (z - a[1]) * n[1]) > .002)) continue;
          const along = tri.map(([x, , z]) => (x - a[0]) * u[0] + (z - a[1]) * u[1]);
          const ys = tri.map(v => v[1]), top = max(...ys), bottom = min(...ys);
          if (top - bottom >= .035 && max(...along) - min(...along) > .04)
            bands.push({ start: min(...along), end: max(...along), top, bottom });
        }
        return bands.length ? [{ ...s, length, bands, steps }] : [];
      });
    });
  });
}

// The first exposed riser, measured on the model. A narrow tread just
// below it is a support for the lamp, not a second candidate in front.
export function deckFascia(card, x, z, near = .15, free = 0) {
  const d = card._data, decks = deckSurfaces(d), candidates = [];
  for (const { a, u, n, length, k, bands, steps } of fasciaSides(d)) {
    if (length < 2 * free) continue;
    const t = max(free, min(length - free, (x - a[0]) * u[0] + (z - a[1]) * u[1]));
    const px = a[0] + t * u[0], pz = a[1] + t * u[1], m = hypot(x - px, z - pz);
    if (m > near || card._roomAt?.(px + n[0] * .4, pz + n[1] * .4, k.h())) continue;
    const band = bands.filter(q => t >= q.start - .001 && t <= q.end + .001).sort((a, b) => b.top - a.top)[0];
    if (!band) continue;
    const below = q => within(q.H, px + n[0] * .02, pz + n[1] * .02);
    const lower = decks.filter(q => q !== k && below(q));
    const bottom = max(band.bottom, ...lower.map(q => q.h()), ...steps.filter(below).map(q => q.top));
    if (band.top - bottom < .035) continue;
    candidates.push({ x: px, z: pz, m, out: n, top: band.top, thick: band.top - bottom, k, lower });
  }
  candidates.sort((a, b) => a.m - b.m);
  return candidates.find(c => !candidates.some(h => h.lower.includes(c.k) && h.m <= c.m + .36 &&
    h.out[0] * c.out[0] + h.out[1] * c.out[1] > .99)) || null;
}

/** The way out from any deck, drawn or from the catalogue, at a point on its edge: [x, z], or null when the point is not at one. */
export function deckOut(d, x, z, near = 0.15) {
  let m = null; const T = deckSurfaces(d);
  for (const k of T) for (const s of sidesOf(k, T, (q) => q.h() >= k.h() - DECK_STEP)) { const w = toSide(s.a, s.b, x, z); if (w <= near && (!m || w < m.w)) m = { w, n: s.n }; }
  return m && m.n;
}

const KINDS = { edge: { of: roofSurfaces, step: ROOF_STEP, below: 0.3, out: EDGE_OUT }, deck: { of: deckSurfaces, step: DECK_STEP, below: DECK_STEP, out: DECK_OUT } };
export const OPENING = /^(garageport|ytterdorr|altandorr|dorr|fonster)_/;
/* The doors and windows in the outer walls: { a, b, low, high, sill }, a and b on the outside of the wall. sill: a window that does not reach the floor. */
const outerOpenings = (d) => cached(d, "_slingOpening", () => {
  const out = [], W = wallSurfaces(d);
  for (const o of d.object || []) {
    if (!OPENING.test(o.n)) continue; const P = pointsOf(o), r = lengthwise(P); if (!r || r.length < 0.4) continue;
    const ys = P.map((q) => q[1]), low = min(...ys), high = max(...ys), u = [(r.b[0] - r.a[0]) / r.length, (r.b[1] - r.a[1]) / r.length], m = [(r.a[0] + r.b[0]) / 2, (r.a[1] + r.b[1]) / 2], room = (s) => roomAt(d.room, m[0] - u[1] * s, m[1] + u[0] * s, { y: low + 0.2 }), one = room(0.5), two = room(-0.5); if (!one === !two) continue;
    const n = one ? [u[1], -u[0]] : [-u[1], u[0]], side = (q) => (q[0] - m[0]) * n[0] + (q[1] - m[1]) * n[1], own = r.width / 2;
    const face = max(own, ...W.filter((w) => w.n[0] * n[0] + w.n[1] * n[1] > 0.99 && abs(side(w.a)) < 0.5 && min(toSide(w.a, w.b, ...r.a), toSide(w.a, w.b, ...r.b)) < 0.6).map((w) => side(w.a))) + 0.03, at = (q, s) => [q[0] + u[0] * s + n[0] * face, q[1] + u[1] * s + n[1] * face];
    out.push({ a: at(r.a, -0.06), b: at(r.b, 0.06), low, high: high + 0.07, sill: low - ((one || two).y || 0) > 0.3 });
  }
  return out;
});
/* Up one side, over and down the other. A window has a side below it too. */
function roundOpening(d, p) {
  const k = outerOpenings(d).map((q) => ({ q, w: hypot(toSide(q.a, q.b, p[0], p[2]), max(0, q.low - p[1], p[1] - q.high)) })).sort((x, y) => x.w - y.w)[0]; if (!k) return null;
  const { a, b, low, high, sill } = k.q, y = sill ? low - 0.07 : low, L = [[a[0], y, a[1]], [a[0], high, a[1]], [b[0], high, b[1]], [b[0], y, b[1]]]; return [sill ? [...L, [...L[0]]] : L];
}
/** Is there a roof, a deck or an opening to go round? */
export const canGoRound = (d, kind) => (kind === "opening" ? (d.object || []).some((o) => OPENING.test(o.n)) : KINDS[kind].of(d).length > 0);
export function around(d, kind, p) {
  if (kind === "opening") return roundOpening(d, p);
  const { of, step } = KINDS[kind], T = of(d), size = (G) => G.reduce((s, k) => s + abs(areaOf(k.H)), 0), far = (G) => min(...G.map((k) => (within(k.H, p[0], p[2]) ? 0 : toRing(k.H, p[0], p[2]))));
  // under two roofs at once it is the smaller one: the patio roof below the eaves
  for (const { G } of groupsOf(T, step).map((G) => ({ G, w: far(G), m: size(G) })).sort((a, b) => a.w - b.w || a.m - b.m)) {
    const L = linesOf(d, kind, G); if (L.length) return L;
  }
  return null;
}
/* The free sides of surfaces that belong together, as strings that hang out from them. */
function linesOf(d, kind, G) {
  const { of, below, out } = KINDS[kind], T = of(d), S = G.flatMap((k) => sidesOf(k, T, (q, x, z, y) => G.includes(q) || ((!q.item || k.item) && (nearIn(q, x, z) ?? Infinity) >= y - below)).filter((s) => kind !== "deck" || freeSide(d, k, s)));
  return chains(S).filter(({ c, shut }) => !shut || areaOf(c.map((s) => s.a)) > 0)   // a yard inside the house goes the other way round
    .map((c) => lineOf(c, out, (s, q) => levelAt(s.k, ...q))).filter((l) => l.length > 1 && lengthOf(l) > 0.5);
}
const apart = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), lengthOf = (l) => l.slice(1).reduce((s, q, i) => s + apart(q, l[i]), 0);
/* Railings that meet are one line. */
function joined(R) {
  const left = R.map(({ a, b }) => [a, b]), out = [];
  while (left.length) {
    const l = left.shift();
    for (let more = true; more;) { more = false; for (const end of [true, false]) { const e = end ? l[l.length - 1] : l[0], i = left.findIndex(([a, b]) => apart(a, e) < BESIDE || apart(b, e) < BESIDE); if (i < 0) continue; const [a, b] = left.splice(i, 1)[0], p = apart(a, e) < apart(b, e) ? b : a; if (end) l.push(p); else l.unshift(p); more = true; } }
    out.push(l);
  }
  return out;
}
/** Every edge that a string can be drawn along (string-along.js): [{ kind, l, shut }], kind as in FIXED, l the corners. */
export const edgePaths = (d) => cached(d, "_slingPaths", () => [
  ...Object.keys(KINDS).flatMap((kind) => groupsOf(KINDS[kind].of(d), KINDS[kind].step).flatMap((G) => linesOf(d, kind, G)).map((l) => ({ kind, l }))),
  ...joined(railLines(d)).map((l) => ({ kind: "rail", l })),
].map((p) => ({ ...p, shut: p.l.length > 3 && apart(p.l[0], p.l[p.l.length - 1]) < 0.02 })));

export function underRoof(d, x, z, now = -Infinity) {
  const L = []; for (const k of roofSurfaces(d)) { const h = within(k.H, x, z) || toRing(k.H, x, z) < 0.02 ? nearIn(k, x, z) : null; if (h != null) L.push(h - k.down - AIR); }
  return L.length ? L.sort((a, b) => (Number.isFinite(now) ? abs(a - now) - abs(b - now) : a - b))[0] : null;
}
function nearest(L, p, most) {
  let m = null;
  for (const { a, b } of L) {
    const vx = b[0] - a[0], vz = b[2] - a[2], l = hypot(vx, vz); if (l < 0.05) continue;
    let t = max(0, min(1, ((p[0] - a[0]) * vx + (p[2] - a[2]) * vz) / (l * l))); const corner = min(0.2, l / 4) / l; if (t < corner) t = 0; else if (t > 1 - corner) t = 1;
    const q = [a[0] + vx * t, a[1] + (b[1] - a[1]) * t, a[2] + vz * t], s = hypot(q[0] - p[0], q[2] - p[2]); if (s <= most && (!m || s < m.s - 1e-6)) m = { s, q };
  }
  return m && m.q;
}

export function fixed(d, f, p, most = 0.6) {
  if (f === "roof") { const y = underRoof(d, p[0], p[2], p[1]); return y == null ? null : [p[0], y, p[2]]; }
  if (f === "edge") return nearest(roofSurfaces(d).flatMap((k) => k.edges), p, most);
  if (f === "deck") return nearest(deckEdges(d), p, most);
  if (f === "rail") return nearest(railLines(d), p, most);
  if (f === "wall") {
    const L = wallSurfaces(d).filter((w) => (p[0] - w.a[0]) * w.n[0] + (p[2] - w.a[1]) * w.n[1] > -0.1).map(({ a, b, n }) => { const l = hypot(b[0] - a[0], b[1] - a[1]) || 1, o = 0.03, ux = ((b[0] - a[0]) / l) * o, uz = ((b[1] - a[1]) / l) * o; return { a: [a[0] + n[0] * o - ux, p[1], a[1] + n[1] * o - uz], b: [b[0] + n[0] * o + ux, p[1], b[1] + n[1] * o + uz] }; });
    return nearest(L, p, most);
  }
  return p;
}
