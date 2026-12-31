/* A hole in the floor of a room upstairs: a room can be open to the one below, anywhere in it and not only beside a loft. In a drawing a room has holes: [{ p: corners }], in metres.
   The outline of the room (r.p) stays whole: its walls, its name and its doors are where they were. What asks where there is a floor asks ringOf(r): one ring round the floor that is left. When a hole does not
   reach a side of the room the ring goes in to it and back the same way, so everything that takes a ring (area, inside, triangles) counts without the hole and needs to know nothing about it. No other modules. */
const { abs, atan2, hypot, max, min, round, PI } = Math, EPS = 1e-6, SAME = 1e-4, SLIVER = 0.01;
export const HOLES = 8, LEAST = 0.09, NARROW = 0.3;   // how many in a room, the smallest in m², and the shortest side in metres
const area = (p) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
const within = (q, p) => { let on = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > q[1]) !== (p[j][1] > q[1]) && q[0] < (p[j][0] - p[i][0]) * (q[1] - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) on = !on; return on; };
const list = (v) => (Array.isArray(v) ? v : []);

/** r: the room as it was read, to: the room of the drawing. point() reads a corner and gives null for what is not one. A hole may also be written as its corners only. */
export function holeFields(r, to, point, corners = 64) {
  const holes = list(r.holes).slice(0, HOLES).flatMap((h) => { const raw = Array.isArray(h) ? h : list(h?.p), p = raw.slice(0, corners).map(point).filter(Boolean); return p.length > 2 && abs(area(p)) >= LEAST - EPS ? [{ p }] : []; });
  if (holes.length) to.holes = holes;
}
/** The holes that are built: only a floor with something under it can have one. */
export const holesOf = (r) => (r.storey > 0 && r.type !== "balcony" && r.holes || []);
/** The holes of a room that is moved, turned or copied: what to put on the new one. */
export const movedHoles = (r, to) => (r.holes ? { holes: r.holes.map((h) => ({ ...h, p: h.p.map(to) })) } : {});

/** The sides of all rings, cut wherever two of them meet. */
function pieces(rings) {
  const S = rings.flatMap((p) => p.map((a, i) => [a, p[(i + 1) % p.length]])), out = new Map(), key = (q) => round(q[0] / SAME) + "," + round(q[1] / SAME);
  for (const [a, b] of S) {
    const v = [b[0] - a[0], b[1] - a[1]], L = hypot(...v); if (L < SAME) continue; const at = [0, 1], put = (t) => { if (t > SAME / L && t < 1 - SAME / L) at.push(t); };
    for (const [c, d] of S) {
      const w = [d[0] - c[0], d[1] - c[1]], e = [c[0] - a[0], c[1] - a[1]], D = v[0] * w[1] - v[1] * w[0];
      if (abs(D) > EPS * L * hypot(...w)) { const t = (e[0] * w[1] - e[1] * w[0]) / D, s = (e[0] * v[1] - e[1] * v[0]) / D, near = SAME / (hypot(...w) || 1); if (s > -near && s < 1 + near) put(t); }
      for (const q of [c, d]) if (abs((q[0] - a[0]) * v[1] - (q[1] - a[1]) * v[0]) / L < SAME) put(((q[0] - a[0]) * v[0] + (q[1] - a[1]) * v[1]) / (L * L));
    }
    at.sort((p, q) => p - q); const P = at.map((t) => (t === 0 ? a : t === 1 ? b : [a[0] + v[0] * t, a[1] + v[1] * t]));
    for (let i = 0; i + 1 < P.length; i++) { const k = [key(P[i]), key(P[i + 1])]; if (k[0] !== k[1]) out.set([...k].sort().join("|"), [P[i], P[i + 1], ...k]); }
  }
  return [...out.values()];
}
/** The rings round what is in p and in none of the holes: the outer ones to the left of the way they go (area > 0), those round a hole the other way. */
function around(p, holes) {
  const is = (q) => within(q, p) && !holes.some((h) => within(q, h)), from = new Map();
  for (const [a, b, ka, kb] of pieces([p, ...holes])) {
    const L = hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / L * 5 * SAME, (b[0] - a[0]) / L * 5 * SAME], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], left = is([m[0] + n[0], m[1] + n[1]]), right = is([m[0] - n[0], m[1] - n[1]]);
    if (left === right) continue; const [s, t, ks, kt] = left ? [a, b, ka, kb] : [b, a, kb, ka]; from.set(ks, [...(from.get(ks) || []), { s, t, kt }]);
  }
  const rings = [];
  for (const [k0, l] of from) while (l.length) {
    const ring = []; let k = k0, was = null;
    for (;;) {
      const L = from.get(k); if (!L?.length) break;
      let best = 0; if (was && L.length > 1) { const back = atan2(was.s[1] - was.t[1], was.s[0] - was.t[0]), turn = (e) => (back - atan2(e.t[1] - e.s[1], e.t[0] - e.s[0]) + 4 * PI) % (2 * PI); L.forEach((e, i) => { if (turn(e) < turn(L[best]) - EPS) best = i; }); }   // where two corners meet it turns as sharply as it can, so that no ring crosses itself
      const e = L.splice(best, 1)[0]; ring.push(e.s); was = e; k = e.kt; if (k === k0) break;
    }
    const q = ring.filter((a, i) => { const b = ring[(i + ring.length - 1) % ring.length], c = ring[(i + 1) % ring.length], l = hypot(c[0] - b[0], c[1] - b[1]); return l < SAME || abs((a[0] - b[0]) * (c[1] - b[1]) - (a[1] - b[1]) * (c[0] - b[0])) / l > SAME || (a[0] - b[0]) * (c[0] - a[0]) + (a[1] - b[1]) * (c[1] - a[1]) < 0; });
    if (q.length > 2 && abs(area(q)) > SLIVER) rings.push(q);
  }
  return rings;
}
const crosses = (a, b, c, d) => { const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return o(a, b, c) * o(a, b, d) < -EPS * EPS && o(c, d, a) * o(c, d, b) < -EPS * EPS; };
/** One ring out of several: in to the nearest corner of the next one, round it and back the same way. */
function joined(rings) {
  let [one, ...rest] = [...rings].sort((a, b) => abs(area(b)) - abs(area(a)));
  while (rest.length) {
    let best = null; const sides = [one, ...rest].flatMap((r) => r.map((a, i) => [a, r[(i + 1) % r.length]]));
    rest.forEach((r, k) => one.forEach((a, i) => r.forEach((b, j) => { const d = hypot(a[0] - b[0], a[1] - b[1]); if ((!best || d < best.d - EPS) && !sides.some(([c, e]) => crosses(a, b, c, e))) best = { d, k, i, j }; })));
    if (!best) return null; const r = rest.splice(best.k, 1)[0];
    one = [...one.slice(0, best.i + 1), ...r.slice(best.j), ...r.slice(0, best.j + 1), ...one.slice(best.i)];
  }
  return one;
}
const seen = new WeakMap();
/** The floor of a room as one ring, the same way round as its outline: r.p itself when it has no holes, or when nothing would be left of it. */
export function ringOf(r) {
  const holes = holesOf(r); if (!holes.length) return r.p;
  const key = JSON.stringify([r.p, holes.map((h) => h.p)]), old = seen.get(r); if (old?.key === key) return old.ring;
  const rings = around(r.p, holes.map((h) => h.p)), whole = rings.some((q) => area(q) > 0) ? joined(rings) : null, ring = !whole ? r.p : area(r.p) < 0 ? whole.reverse() : whole;
  seen.set(r, { key, ring }); return ring;
}
/** The floor that is left, as { p, holes } for each part of it: the outline of the part and the rings round the holes in it. */
export function partsOf(r) {
  const holes = holesOf(r), rings = holes.length ? around(r.p, holes.map((h) => h.p)) : [], out = rings.filter((q) => area(q) > 0).map((p) => ({ p, holes: [] })); if (!out.length) return [{ p: r.p, holes: [] }];
  for (const q of rings) if (area(q) < 0) (out.find((x) => q.some((c) => within(c, x.p))) || out[0]).holes.push(q); return out;
}
/** The square metres of the floor that is left. */
export const floorArea = (r) => abs(area(ringOf(r)));
/** The hole of a room that a point is in, or -1. */
export const holeAt = (r, q) => holesOf(r).findIndex((h) => within(q, h.p));
/** The sides of a ring that somebody can see: not the way in to a hole and back. */
export function seenSides(ring) {
  const S = ring.map((a, i) => [a, ring[(i + 1) % ring.length]]), key = ([a, b]) => [a, b].map((q) => round(q[0] * 1000) + "," + round(q[1] * 1000)), all = new Set(S.map((s) => key(s).join("|")));
  return S.filter((s) => { const [a, b] = key(s); return a !== b && !all.has(b + "|" + a); });
}
/** A ring as the closed lines that somebody can see: the outline first, then the holes that do not reach it. Just the ring itself when it goes in to no hole. */
export function loopsOf(ring) {
  if (new Set(ring.map((q) => q[0] + "," + q[1])).size === ring.length) return [ring]; const S = seenSides(ring), same = (a, b) => hypot(a[0] - b[0], a[1] - b[1]) < 0.002, out = [];
  while (S.length) { const [a, b] = S.shift(), loop = [a]; let end = b; for (let i; !same(end, a) && (i = S.findIndex((s) => same(s[0], end))) >= 0;) { loop.push(S[i][0]); [[, end]] = S.splice(i, 1); } if (loop.length > 2) out.push(loop); }
  return out.length ? out.sort((p, q) => abs(area(q)) - abs(area(p))) : [ring];
}
/** Why a hole is not built as it is drawn, or "": "under" on the lowest floor, "balcony", "out" when all of it is outside its room, "all" when it takes the whole floor, "part" when some of it is outside, "over" when it lies on another hole, "small" when it is narrower than a hole can be. */
export function holeFault(r, i) {
  const h = (r.holes || [])[i]; if (!h) return ""; if (r.type === "balcony") return "balcony"; if (!(r.storey > 0)) return "under";
  const own = abs(area(h.p)), left = (holes) => around(r.p, holes).reduce((s, q) => s + area(q), 0), here = abs(area(r.p)) - left([h.p]);
  if (here < SLIVER) return "out"; if (left(r.holes.map((x) => x.p)) < 0.25) return "all"; if (here < own - SLIVER) return "part";
  const others = r.holes.filter((_, k) => k !== i).map((x) => x.p); if (others.length && abs(left(others) - left([...others, h.p]) - here) > SLIVER) return "over";
  const x = h.p.map((q) => q[0]), z = h.p.map((q) => q[1]); return min(max(...x) - min(...x), max(...z) - min(...z)) < NARROW ? "small" : "";
}
/** The triangles of a ring that goes in to a hole, or over to another part of the floor, and back the same way. The usual count (triangles in planbuild.js) can lay one over such a way. This one goes by the real sides only: it draws the shortest
 *  lines between corners that cross nothing, and takes the triangles between them. Slower, so it is asked only when the usual one has the wrong area. */
export function trianglesRound(pp) {
  const X = pp.map((q) => q[0]), Z = pp.map((q) => q[1]), tol = 1e-6 * max(max(...X) - min(...X), max(...Z) - min(...Z)), first = pp.map((q) => pp.findIndex((o) => hypot(o[0] - q[0], o[1] - q[1]) < tol)), P = [...new Set(first)];
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), off = (a, b, c) => { const v = cross(a, b, c) / (hypot(b[0] - a[0], b[1] - a[1]) || 1); return abs(v) < tol ? 0 : v; }, key = (i, j) => min(i, j) + "," + max(i, j);
  const on = (c, a, b) => c !== a && c !== b && !off(pp[a], pp[b], pp[c]) && (pp[c][0] - pp[a][0]) * (pp[c][0] - pp[b][0]) + (pp[c][1] - pp[a][1]) * (pp[c][1] - pp[b][1]) < 0, real = new Map();
  first.forEach((a, i) => { const b = first[(i + 1) % first.length]; if (a === b) return; const at = [a, ...P.filter((c) => on(c, a, b)).sort((c, d) => hypot(pp[c][0] - pp[a][0], pp[c][1] - pp[a][1]) - hypot(pp[d][0] - pp[a][0], pp[d][1] - pp[a][1])), b];
    for (let k = 0; k + 1 < at.length; k++) { const n = key(at[k], at[k + 1]); real.set(n, (real.get(n) || 0) + (at[k] < at[k + 1] ? 1 : -1)); } });   // there and back again is no side
  const E = [...real].filter(([, n]) => n % 2).map(([n]) => n.split(",").map(Number)), sides = E.slice(), has = new Set(E.map((e) => key(...e))), indoor = (q) => { let is = false; for (const [a, b] of sides) if ((pp[a][1] > q[1]) !== (pp[b][1] > q[1]) && q[0] < (pp[b][0] - pp[a][0]) * (q[1] - pp[a][1]) / (pp[b][1] - pp[a][1]) + pp[a][0]) is = !is; return is; };
  const lines = []; for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) if (!has.has(key(P[i], P[j]))) lines.push([P[i], P[j], hypot(pp[P[i]][0] - pp[P[j]][0], pp[P[i]][1] - pp[P[j]][1])]);
  for (const [a, b] of lines.sort((c, d) => c[2] - d[2])) {
    if (E.some(([c, d]) => { if (c === a || c === b || d === a || d === b) return false; return off(pp[a], pp[b], pp[c]) * off(pp[a], pp[b], pp[d]) < 0 && off(pp[c], pp[d], pp[a]) * off(pp[c], pp[d], pp[b]) < 0; }) || P.some((c) => on(c, a, b)) || !indoor([(pp[a][0] + pp[b][0]) / 2, (pp[a][1] + pp[b][1]) / 2])) continue;
    E.push([a, b]); has.add(key(a, b));
  }
  const way = area(pp) > 0, out = [], done = new Set();
  for (const e of E) for (const [a, b] of [e, [e[1], e[0]]]) {
    const c = P.filter((q) => has.has(key(a, q)) && has.has(key(b, q)) && off(pp[a], pp[b], pp[q]) > 0).sort((p, q) => off(pp[a], pp[p], pp[q]) || 0).find((q, _, l) => !l.some((o) => o !== q && off(pp[a], pp[b], pp[o]) > 0 && off(pp[b], pp[q], pp[o]) >= 0 && off(pp[q], pp[a], pp[o]) >= 0)); if (c == null) continue;
    const T = [a, b, c], n = [...T].sort((p, q) => p - q).join(); if (done.has(n) || !indoor([0, 1].map((k) => (pp[a][k] + pp[b][k] + pp[c][k]) / 3))) continue; done.add(n); out.push(...(way ? T : [a, c, b]));
  }
  return out;
}
