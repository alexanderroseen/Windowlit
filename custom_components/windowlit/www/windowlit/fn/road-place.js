// Puts the streets from OpenStreetMap right against a drawn plot. The map can be a few metres off, so:
// 1. a road never runs onto the plot: that stretch moves out to the boundary, the rest stays, with a soft transition;
// 2. a road can be given its measured distance from the plot boundary to the road's edge.
// Everything is in the model's metres [x, z]. Without a drawn boundary the roads come back untouched.

export const PLACE = { min: 0, max: 20, reach: 40, count: 20 };
const STEP = 1, NEAR = 60, SPARE = 0.03, FINE = 0.015, ERROR = 4;   // ERROR: a way that ends deeper inside the plot than this is a real way in, not a map error

const r2 = (v) => Math.round(v * 100) / 100 || 0;
const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const soft = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

function onSegment(q, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return { t, p: [a[0] + dx * t, a[1] + dz * t] };
}
function nearest(q, line, closed) {
  let d = Infinity, p = null;
  for (let i = closed ? 0 : 1; i < line.length; i++) { const s = onSegment(q, line[i ? i - 1 : line.length - 1], line[i]), l = len(q, s.p); if (l < d) { d = l; p = s.p; } }
  return { d, p };
}
const within = (q, ring) => { let ok = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a[1] > q[1]) !== (b[1] > q[1]) && q[0] < (b[0] - a[0]) * (q[1] - a[1]) / (b[1] - a[1]) + a[0]) ok = !ok; } return ok; };
const signed = (q, ring) => (within(q, ring) ? -1 : 1) * nearest(q, ring, true).d;
const crosses = (a, b, c, d) => { const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0; };
function apart(a, b, c, d) {   // two segments
  if (crosses(a, b, c, d)) return 0;
  return Math.min(len(a, onSegment(a, c, d).p), len(b, onSegment(b, c, d).p), len(c, onSegment(c, a, b).p), len(d, onSegment(d, a, b).p));
}
function sides(p, width) {   // the two edges of the road, as the 3D view draws them
  const L = [], R = [];
  p.forEach((q, i) => {
    const a = p[Math.max(0, i - 1)], c = p[Math.min(p.length - 1, i + 1)], l = len(a, c) || 1, nx = -(c[1] - a[1]) / l * width / 2, nz = (c[0] - a[0]) / l * width / 2;
    L.push([q[0] + nx, q[1] + nz]); R.push([q[0] - nx, q[1] - nz]);
  });
  return [L, R];
}

/** The shortest distance from the plot boundary to the road's edge. Below zero: so far in on the plot the road runs. */
export function roadGap(p, width, ring) {
  const [L, R] = sides(p, width), n = p.length - 1, outline = [[L[0], R[0]], [L[n], R[n]]];
  let d = Infinity, deep = 0, over = false;
  const away = p.map((q) => nearest(q, ring, true).d);
  const look = (a, b) => ring.forEach((c, k) => { d = Math.min(d, apart(a, b, c, ring[(k + 1) % ring.length])); });
  for (const [a, b] of outline) look(a, b);
  for (let i = 1; i <= n; i++) {
    const near = Math.max(0, (away[i - 1] + away[i] - len(p[i - 1], p[i])) / 2 - width / 2);
    if (near > d) continue;
    look(L[i - 1], L[i]); look(R[i - 1], R[i]);
    if (within(p[i], ring) || within(p[i - 1], ring) || ring.some((c) => onSegment(c, p[i - 1], p[i]).t % 1 && len(c, onSegment(c, p[i - 1], p[i]).p) < width / 2)) over = true;
  }
  if (d > 0 && !over) return d;
  const dip = (a, b) => { const m = Math.max(1, Math.ceil(len(a, b) / 0.5)); for (let k = 0; k <= m; k++) { const q = mix(a, b, k / m); if (within(q, ring)) deep = Math.max(deep, nearest(q, ring, true).d); } };
  for (const [a, b] of outline) dip(a, b);
  for (let i = 1; i <= n; i++) if (Math.min(away[i - 1], away[i]) < width + len(p[i - 1], p[i])) { dip(L[i - 1], L[i]); dip(R[i - 1], R[i]); }
  return -deep;
}

// A road being moved is a list of samples: o = where the map has it, q = where it is now, v = a corner of the map's own line.
const line = (s) => s.map((x) => x.q);
const arc = (p) => { const s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + len(p[i - 1], p[i])); return s; };
function sample(p, ring) {
  const out = [{ o: p[0], q: p[0], v: true }];
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], b = p[i], close = ring.some((c, k) => apart(a, b, c, ring[(k + 1) % ring.length]) < NEAR) || within(a, ring), n = close ? Math.max(1, Math.ceil(len(a, b) / STEP)) : 1;
    for (let k = 1; k <= n; k++) { const q = k === n ? b : mix(a, b, k / n); out.push({ o: q, q, v: k === n }); }
  }
  return out;
}
function normals(p) {   // across the road, evened out over a few metres so that a bend fans out softly
  const s = arc(p);
  return p.map((_, i) => {
    let a = i, b = i; while (a > 0 && s[i] - s[a] < 3) a--; while (b < p.length - 1 && s[b] - s[i] < 3) b++;
    const l = len(p[a], p[b]) || 1; return [-(p[b][1] - p[a][1]) / l, (p[b][0] - p[a][0]) / l];
  });
}
function moved(s, by, N) {   // moves every sample across the road and drops the ones that end up in reverse order in a tight bend
  const out = [];
  s.forEach((x, i) => {
    const y = by[i] ? { ...x, q: [x.q[0] + N[i][0] * by[i], x.q[1] + N[i][1] * by[i]] } : x, z = out[out.length - 1];
    if (z && i < s.length - 1 && by[i] && (y.q[0] - z.q[0]) * N[i][1] - (y.q[1] - z.q[1]) * N[i][0] < 0) return;
    out.push(y);
  });
  return out;
}
function wayOut(q, n, h, ring, max) {   // how far along n the road has to go to be clear of the plot
  const bad = (t) => signed([q[0] + n[0] * t, q[1] + n[1] * t], ring) < h;
  if (!bad(0)) return 0;
  for (let t = 0.5; t < max; t += 0.5) if (!bad(t) && !bad(t + 1) && !bad(t + 2)) { let a = t - 0.5, b = t; for (let i = 0; i < 9; i++) { const m = (a + b) / 2; if (bad(m)) a = m; else b = m; } return b; }
  return max;
}
function cutEnd(s, width, ring, gap) {   // shortens the end of the road until it stops `gap` from the boundary
  const S = arc(line(s)), part = (m) => { const i = Math.max(1, S.findIndex((v) => v >= m)), t = (m - S[i - 1]) / (S[i] - S[i - 1] || 1), q = mix(s[i - 1].q, s[i].q, t); return [...s.slice(0, i), { o: mix(s[i - 1].o, s[i].o, t), q, v: false, end: true }]; };
  let a = 0, b = S[S.length - 1];
  for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (roadGap(line(part(m)), width, ring) >= gap) a = m; else b = m; }
  return a < 0.5 ? null : part(a);
}
const turn = (s) => s.slice().reverse();

/** Moves the stretches that touch the plot out to its boundary. Gives a list of pieces: usually one, none when the whole way lies on the plot. */
function clear(s, width, ring) {
  if (roadGap(line(s), width, ring) >= 0) return [s];
  const h = width / 2 + SPARE, xs = ring.map((q) => q[0]), zs = ring.map((q) => q[1]), max = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) + 2 * h;
  const p = line(s), N = normals(p), S = arc(p), bad = p.map((q) => signed(q, ring) < h), plus = p.map(() => 0), minus = p.map(() => 0);
  for (let i = 0; i < p.length; i++) {
    if (!bad[i]) continue;
    let j = i; while (j + 1 < p.length && bad[j + 1]) j++;
    const ways = [1, -1].map((side) => { const t = []; for (let k = i; k <= j; k++) t.push(wayOut(p[k], [N[k][0] * side, N[k][1] * side], h, ring, max)); return { side, t, most: Math.max(...t) }; });
    const w = ways[0].most <= ways[1].most ? ways[0] : ways[1], stops = [i === 0 && 0, j === p.length - 1 && j].filter((k) => k !== false).map((k) => -signed(p[k], ring)), inIt = stops.filter((d) => d > 0);
    // a driveway or a path that ends on the plot stops at the boundary instead of being pushed aside
    if (inIt.length && (Math.max(...inIt) > ERROR || S[j] - S[i] < 1.5 * w.most)) {
      if (stops.length === 2) return [];
      const rest = i === 0 ? cutEnd(turn(s), width, ring, SPARE) : cutEnd(s, width, ring, SPARE);
      return rest ? clear(i === 0 ? turn(rest) : rest, width, ring) : [];
    }
    const to = w.side > 0 ? plus : minus;
    w.t.forEach((t, k) => { const at = S[i + k], L = Math.max(12, 8 * t); p.forEach((_, m) => { to[m] = Math.max(to[m], t * soft(1 - Math.abs(S[m] - at) / L)); }); });
    i = j;
  }
  return settle(moved(s, plus.map((v, i) => v - minus[i]), N), h, ring);
}
function settle(s, h, ring) {   // the last centimetres round the corners of the plot
  const push = (q) => { const g = nearest(q, ring, true), k = (within(q, ring) ? -1 : 1) / (g.d || 1); return g.d < 1e-6 ? q : [g.p[0] + (q[0] - g.p[0]) * k * h, g.p[1] + (q[1] - g.p[1]) * k * h]; };
  for (let turnNo = 0, more = true; more && turnNo < 12; turnNo++) {
    more = false; const out = [];
    s.forEach((x, i) => {
      const a = s[i - 1];
      if (a) for (const c of ring) { const m = onSegment(c, a.q, x.q); if (m.t > 0.02 && m.t < 0.98 && len(c, m.p) < h - 0.005) { out.push({ o: mix(a.o, x.o, m.t), q: push(m.p), v: false }); more = true; break; } }
      if (signed(x.q, ring) < h - 0.005) { out.push({ ...x, q: push(x.q) }); more = true; } else out.push(x);
    });
    s = out;
  }
  if (roadGap(line(s), 2 * h - 2 * SPARE, ring) >= 0) return [s];
  const parts = [[]]; for (const x of s) if (signed(x.q, ring) < h - 0.02) parts.push([]); else parts[parts.length - 1].push(x);   // never on the plot, even if the road has to be cut
  return parts.filter((q) => q.length > 1 && roadGap(line(q), 2 * h - 2 * SPARE, ring) >= 0);
}

/** Moves the stretch along the plot sideways until the road's edge is `want` metres from the boundary where it is nearest. */
function place(s, width, ring, want) {
  const goal = Math.max(want, 0.02), p = line(s), gap = roadGap(p, width, ring);
  if (Math.abs(gap - goal) < 0.005) return s;
  const far = p.map((q) => signed(q, ring)), i0 = far.indexOf(Math.min(...far)), N = normals(p), S = arc(p), g = nearest(p[i0], ring, true).p, l = len(p[i0], g) || 1, u = [(g[0] - p[i0][0]) / l, (g[1] - p[i0][1]) / l];
  const across = u[0] * N[i0][0] + u[1] * N[i0][1];
  if ((i0 === 0 || i0 === p.length - 1) && Math.abs(across) < 0.6) {   // a road that ends towards the plot becomes shorter or longer
    const e = i0 === 0 ? turn(s) : s, n = e.length - 1, q = e[n].q, b = e[Math.max(0, n - 3)].q, d = len(b, q) || 1, long = [...e, { o: e[n].o, q: mix(q, [q[0] + (q[0] - b[0]) / d, q[1] + (q[1] - b[1]) / d], Math.max(0, gap - goal) * 1.7 + 0.01), v: false, end: true }];
    const cut = cutEnd(long, width, ring, goal) || e; return i0 === 0 ? turn(cut) : cut;
  }
  const out = across > 0 ? -1 : 1, low = far[i0], hold = far.map((d) => d <= low + 2.5);
  for (let i = 0, last = -1; i < hold.length; i++) if (hold[i]) { if (last >= 0 && far.slice(last, i).every((d) => d <= low + 8)) hold.fill(true, last, i); last = i; }
  const at = S.filter((_, i) => hold[i]), dist = S.map((v) => Math.min(...at.map((w) => Math.abs(v - w))));
  const go = (by) => { const L = Math.max(12, 8 * Math.abs(by)); return moved(s, dist.map((d) => out * by * soft(1 - d / L)), N); }, f = (by) => roadGap(line(go(by)), width, ring) - goal;
  let a = goal - gap - 0.5, b = goal - gap + 0.5;
  for (let i = 0; i < 8 && f(a) > 0; i++) a -= 1; for (let i = 0; i < 8 && f(b) < 0; i++) b += 1;
  for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (f(m) < 0) a = m; else b = m; }
  return go(b);
}

function tidy(s) {   // back to few corners; the map's own corners stay where nothing has moved
  const still = (x) => len(x.o, x.q) < 0.001, out = [], keep = (x) => { const q = still(x) && x.v ? x.o : x.q.map(r2), z = out[out.length - 1]; if (!z || len(z, q) > 0.005) out.push(q); };
  const thin = (a, b) => { let w = -1, d = FINE; for (let i = a + 1; i < b; i++) { const m = len(s[i].q, onSegment(s[i].q, s[a].q, s[b].q).p); if (m > d) { d = m; w = i; } } if (w > 0) { thin(a, w); keep(s[w]); thin(w, b); } };
  let a = 0; keep(s[0]);
  for (let i = 1; i < s.length; i++) if (i === s.length - 1 || (s[i].v && still(s[i]))) { thin(a, i); keep(s[i]); a = i; }
  return out;
}

const kindOf = (v) => v.nameLabel + "|" + v.width + "|" + (v.nameLabel ? "" : v.type || "");
function streets(roads) {   // the map cuts one street into several ways: put them together where exactly two ends meet
  const list = roads.map((v, i) => ({ nameLabel: v.nameLabel, type: v.type, width: v.width, p: v.p, src: [i] })), ends = (v) => [v.p[0], v.p[v.p.length - 1]];
  for (let more = true; more;) {
    more = false;
    search: for (const a of list) for (const e of ends(a)) {
      const met = list.filter((b) => kindOf(b) === kindOf(a) && ends(b).some((q) => len(q, e) < 0.05)), b = met.find((x) => x !== a);
      if (met.length !== 2 || !b || len(...ends(a)) < 0.05 || len(...ends(b)) < 0.05) continue;
      const first = len(a.p[a.p.length - 1], e) < 0.05 ? a.p : a.p.slice().reverse(), then = len(b.p[0], e) < 0.05 ? b.p : b.p.slice().reverse();
      a.p = [...first, ...then.slice(1)]; a.src = [...a.src, ...b.src]; list.splice(list.indexOf(b), 1); more = true; break search;
    }
  }
  return list;
}

/** The saved distances, checked: [{ name, at: [metres east, metres north of the home], d }]. */
export const placesOf = (v) => (Array.isArray(v) ? v : []).filter((x) => x && typeof x.name === "string" && Array.isArray(x.at) && x.at.length === 2 && x.at.every(Number.isFinite) && Number.isFinite(x.d))
  .slice(0, PLACE.count).map((x) => ({ name: x.name.slice(0, 60), at: [x.at[0], x.at[1]], d: Math.min(PLACE.max, Math.max(PLACE.min, x.d)) }));
// A place is stored as metres east and north, so that it is still the same place when the drawing's north is turned.
export const toEN = ([x, z], [nx, nz] = [0, -1]) => [r2(-nz * x + nx * z), r2(nx * x + nz * z)];
const toModel = ([e, n], [nx, nz] = [0, -1]) => [-nz * e + nx * n, nx * e + nz * n];

/** roads: [{ nameLabel, type, width, p }] · ring: the plot boundary · places: the saved distances · north: the model's north.
 *  Gives { roads, near }: the roads to draw, and the streets close enough to be adjusted, nearest on the map first (saved = which of the places it has, or -1). */
export function placeRoads(roads, ring, places, north) {
  if (!Array.isArray(ring) || ring.length < 3 || !roads.length) return { roads, near: [] };
  const all = streets(roads).map((v) => { const mapGap = roadGap(v.p, v.width, ring); return { ...v, mapGap, s: [sample(v.p, ring)], d: null }; });
  placesOf(places).forEach((x, i) => {
    const q = toModel(x.at, north), fit = all.filter((v) => v.d == null && v.nameLabel === x.name && v.mapGap <= PLACE.reach).map((v) => ({ v, l: nearest(q, v.p).d })).filter((c) => x.name || c.l < 25).sort((a, b) => a.l - b.l)[0];
    if (fit) { fit.v.d = x.d; fit.v.saved = i; }
  });
  const fix = (v) => { v.s = v.s.flatMap((s) => clear(s, v.width, ring)); if (v.d != null && v.s.length) { const g = v.s.map((s) => roadGap(line(s), v.width, ring)), i = g.indexOf(Math.min(...g)); v.s[i] = place(v.s[i], v.width, ring, v.d); } };
  all.forEach(fix);
  // where a moved road meets another one, the other one comes along, or there would be a hole in the crossing
  const pulls = all.map((v) => { const out = []; for (const w of all) if (w !== v) for (const s of w.s) for (const x of s) { if (!x.v || len(x.o, x.q) < 0.02) continue; for (const t of v.s) for (const y of t) if (y.v && len(x.o, y.o) < 0.05) out.push([y.o, [x.q[0] - x.o[0], x.q[1] - x.o[1]]]); } return out; });
  all.forEach((v, i) => {
    if (!pulls[i].length) return;
    v.s = v.s.map((s) => {
      const S = arc(line(s)), add = s.map(() => [0, 0]);
      for (const [o, by] of pulls[i]) { const k = s.findIndex((y) => y.v && y.o === o); if (k < 0) continue; const L = Math.max(8, 4 * Math.hypot(...by)); s.forEach((_, m) => { const w = soft(1 - Math.abs(S[m] - S[k]) / L); add[m][0] += by[0] * w; add[m][1] += by[1] * w; }); }
      return s.map((x, m) => (add[m][0] || add[m][1] ? { ...x, q: [x.q[0] + add[m][0], x.q[1] + add[m][1]] } : x));
    });
    const g = Math.min(...v.s.map((s) => roadGap(line(s), v.width, ring)));
    if (g < 0 || (v.d != null && Math.abs(g - v.d) > 0.05)) fix(v);
  });
  const out = [], near = [];
  for (const v of all) {
    const same = v.s.length === 1 && !v.s[0].some((x) => x.end || len(x.o, x.q) > 0.001), lines = same ? [v.p] : v.s.map(tidy).filter((p) => p.length > 1);
    if (same) for (const i of v.src) out.push([i, roads[i]]); else lines.forEach((p, k) => out.push([v.src[0] + k / 100, { ...roads[v.src[0]], p }]));
    if (v.mapGap > PLACE.reach || !lines.length) continue;
    const first = v.p.reduce((b, q, i) => { if (!i) return b; for (const c of [q, ...ring.map((r) => onSegment(r, v.p[i - 1], q).p)]) { const d = signed(c, ring); if (d < b.d) b = { d, q: c }; } return b; }, { d: signed(v.p[0], ring), q: v.p[0] }).q;
    near.push({ nameLabel: v.nameLabel, type: v.type, width: v.width, d: v.d, saved: v.saved ?? -1, map: v.p, mapGap: v.mapGap, lines, gap: Math.min(...lines.map((p) => roadGap(p, v.width, ring))), moved: !same, at: toEN(first, north) });
  }
  return { roads: out.sort((a, b) => a[0] - b[0]).map((x) => x[1]), near: near.sort((a, b) => a.mapGap - b.mapGap) };
}

/** Where the road's edge is nearest the boundary: the two ends of the measuring line. */
export function measureLine(p, width, ring) {
  let best = null; const [L, R] = sides(p, width);
  const look = (a, b, turned) => { const d = len(a, b); if (!best || d < best.d) best = { d, from: turned ? b : a, to: turned ? a : b }; };
  for (const E of [L, R]) for (let i = 1; i < E.length; i++) ring.forEach((c, k) => { look(c, onSegment(c, E[i - 1], E[i]).p); const e = ring[(k + 1) % ring.length]; for (const q of [E[i - 1], E[i]]) look(q, onSegment(q, c, e).p, true); });
  return best;
}
