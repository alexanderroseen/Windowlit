/* Round walls: only counts, no page. A wall with `arc` goes from a to b as a part of a circle. arc is how much the wall turns on the way, in degrees: above 0 it turns to the right as
   you walk from a to b on the drawing (x to the right, y down), so it stands out to the left. No arc, or 0, is a straight wall, and every function here takes that too, so nobody has to ask first.
   Half a circle is the most for one wall: a tower is two. Lengths are in metres, and pos of a door is metres along the wall itself, not along the straight line between its ends (in the file it is not: toFile).
   n is the normal the rest of the drawing uses, [-uy, ux]: to the right. The middle of the circle lies on that side when arc is above 0.
   straightPlan(plan) is for all who can only read straight walls (planbuild.js and what it calls): the same house with every round wall as straight pieces. It is a view and is never saved. */
const { abs, acos, asin, atan, atan2, ceil, cos, hypot, max, min, sign, sin, PI } = Math;
const RAD = PI / 180, NEAR = 0.02, EDGE = 0.05, SHORT = 0.4;
const BESIDE = 0.1;   // a side of a room whose middle is this near a round wall goes along it; further away it is a straight side of its own, as where half a circle is closed by a straight wall
export const ARC = { least: 1, most: 180 }, MM = 5, MM_SAVED = 10, CORNERS = 64, TIGHT = 0.05;
// planbuild.js keeps points in whole centimetres and the pos of a door in millimetres
const r3 = (v) => Math.round(v * 1000) / 1000 + 0, r2 = (v) => Math.round(v * 100) / 100 + 0, far = (p, q) => hypot(q[0] - p[0], q[1] - p[1]), clamp = (v, a, b) => max(a, min(b, v)), storey = (x) => x.storey || 0;

/** The turn of a wall in degrees as it is saved, 0 for a straight one. */
export function arcOf(w) { const v = r3(w && w.arc != null && w.arc !== "" ? Number(w.arc) : 0); return Number.isFinite(v) && abs(v) >= ARC.least ? clamp(v, -ARC.most, ARC.most) : 0; }

function circle(a, b, deg) {
  const chord = far(a, b), head = atan2(b[1] - a[1], b[0] - a[0]), turn = chord > 1e-9 ? deg * RAD : 0; if (!turn) return { a, b, chord, length: chord, turn: 0, head, radius: Infinity, centre: null, height: 0 };
  const half = abs(turn) / 2, way = sign(turn), radius = chord / 2 / sin(half), off = way * radius * cos(half);
  return { a, b, chord, length: radius * abs(turn), turn, head, radius, centre: [(a[0] + b[0]) / 2 - sin(head) * off, (a[1] + b[1]) / 2 + cos(head) * off], height: way * radius * (1 - cos(half)) };
}
/** The line in the middle of a wall: { chord: straight from a to b, length: along the wall, radius, centre, height: how far it stands out from the chord, less than 0 to the right }. */
export const curveOf = (w) => circle(w.a, w.b, arcOf(w));
export const lengthOf = (w) => curveOf(w).length;

function on(c, s) {
  const inside = clamp(s, 0, c.length), phi = c.head - c.turn / 2 + (c.turn ? sign(c.turn) * inside / c.radius : 0), u = [cos(phi), sin(phi)], n = [-u[1], u[0]], over = s - inside;
  const p = inside === 0 ? c.a : inside === c.length ? c.b : c.turn ? [0, 1].map((i) => c.centre[i] - sign(c.turn) * c.radius * n[i]) : [c.a[0] + u[0] * inside, c.a[1] + u[1] * inside];
  return { p: over ? [p[0] + u[0] * over, p[1] + u[1] * over] : [...p], u, n };
}
/** The point s metres along the wall, its direction u and its normal n. Before 0 and after the end it goes straight on. */
export const pointAt = (w, s) => on(curveOf(w), s);

function near(c, q) {
  let s;
  if (!c.turn) s = (q[0] - c.a[0]) * cos(c.head) + (q[1] - c.a[1]) * sin(c.head);
  else {
    const way = sign(c.turn), n = [0, 1].map((i) => way * (c.centre[i] - q[i])), half = abs(c.turn) / 2, from = way * (atan2(-n[0], n[1]) - c.head);   // from: the angle from the middle of the wall
    s = c.radius * (atan2(sin(from), cos(from)) + half);
  }
  s = clamp(s, 0, c.length); const { p, u, n } = on(c, s), d = [q[0] - p[0], q[1] - p[1]];
  return { s, d: hypot(...d), p, u, n, off: d[0] * n[0] + d[1] * n[1], past: s === 0 ? max(0, -(d[0] * u[0] + d[1] * u[1])) : s === c.length ? max(0, d[0] * u[0] + d[1] * u[1]) : 0 };
}
/** The place on the wall that is nearest to a point: { s: metres along the wall, d: how far away, p, u, n, off: the same distance across the wall, above 0 on the side of n, past: how far beyond an end }. */
export const nearest = (w, q) => near(curveOf(w), q);

// ---- straight pieces
/** The places where the wall is cut. The farthest that a face of the wall comes from the round one is mm, but not at flats, [from, to], which are never cut. */
function marks(w, c, { mm = MM, flats = [], cuts = [] } = {}) {
  const must = [0, ...flats.flat(), c.length], loose = cuts.filter((s) => must.every((q) => abs(q - s) >= EDGE) && !flats.some(([a, b]) => s > a && s < b)).filter((s, i, l) => l.findIndex((q) => abs(q - s) < EDGE) === i);
  const at = [...must, ...loose].sort((a, b) => a - b).filter((s, i, l) => !i || s - l[i - 1] > 1e-6), out = [0]; if (!c.turn) return at;
  const wide = c.radius + (w.t || 0) / 2, step = c.radius * 2 * acos(max(0, 1 - max(mm, 0.1) / 1000 / wide));
  for (let i = 1; i < at.length; i++) { const a = at[i - 1], b = at[i], flat = flats.some(([p, q]) => a > p - 1e-6 && b < q + 1e-6), n = flat ? 1 : max(1, ceil((b - a) / step - 1e-6)); for (let k = 1; k <= n; k++) out.push(k === n ? b : a + (b - a) * k / n); }
  return out;
}
/** The wall as straight pieces: [{ a, b, s0, s1 }]. o: { mm: the largest error in millimetres, also at the faces, flats: [[from, to]] that stay one piece, cuts: places where another wall meets it }. */
export function pieces(w, o) { const c = curveOf(w), S = marks(w, c, o); return S.slice(1).map((s1, i) => ({ a: on(c, S[i]).p, b: on(c, s1).p, s0: S[i], s1 })); }
/** Both faces of the wall, from a to b, cut at the same places, so that the pieces between them meet without a gap or a step: { middle, plus: on the side of n, minus, inner, outer }. inner is the shorter one, null for a straight wall. */
export function faces(w, o) {
  const c = curveOf(w), P = marks(w, c, o).map((s) => on(c, s)), side = (e) => P.map(({ p, n }) => [p[0] + n[0] * e * w.t / 2, p[1] + n[1] * e * w.t / 2]), plus = side(1), minus = side(-1);
  return { middle: P.map((q) => q.p), plus, minus, inner: c.turn ? (c.turn > 0 ? plus : minus) : null, outer: c.turn ? (c.turn > 0 ? minus : plus) : null };
}
/** True when the wall is so thick that its inner face would have next to no radius. */
export const tooTight = (w) => curveOf(w).radius < (w.t || 0) / 2 + TIGHT;

// ---- doors and windows. They are flat: both edges stand on the round line, and the wall is straight between them
const halfOf = (c, width) => (c.turn ? c.radius * asin(min(1, width / 2 / c.radius)) : width / 2);
/** The least and the most pos for something this wide, or null when the wall has no room for it. Width counts against the chord, as in a straight wall. */
export function reach(w, width) { const c = curveOf(w), h = halfOf(c, width) + EDGE; return width > c.chord - 2 * EDGE + 1e-9 || h > c.length - h + 1e-9 ? null : [h, max(h, c.length - h)]; }
/** Where an opening is: { s0, s1: its edges along the wall, a, b: the edges as points, p: its middle, u: its direction }. */
export function openingAt(w, o) { const c = curveOf(w), h = halfOf(c, o.width), a = on(c, o.pos - h).p, b = on(c, o.pos + h).p, L = far(a, b) || 1; return { s0: o.pos - h, s1: o.pos + h, a, b, p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], u: [(b[0] - a[0]) / L, (b[1] - a[1]) / L] }; }
/** The flat places of the openings, each with 5 cm of wall on both sides where there is room for it. Those that touch share one. */
function flatsOf(c, list) {
  const S = list.map((o) => { const h = halfOf(c, o.width); return [max(0, o.pos - h), min(c.length, o.pos + h), halfOf(c, o.width + 2 * EDGE) - h]; }).sort((a, b) => a[0] - b[0]), out = [];
  for (const [a, b, e] of S) { const last = out[out.length - 1]; if (last && a < last[1] + 0.005) { last[1] = max(last[1], b); last[2] = max(last[2], e); } else out.push([a, b, e]); }
  // what would be left beside it is no wall when it is under 5 cm: then the flat place goes all the way, or half the way to the next one
  const more = (gap, e, share) => (gap < (e + EDGE) * share ? gap / share : e);
  return out.map(([a, b, e], i) => { const last = i === out.length - 1; return [a - more(a - (i ? out[i - 1][1] : 0), e, i ? 2 : 1), b + more((last ? c.length : out[i + 1][0]) - b, e, last ? 1 : 2)]; });
}

// ---- in the file. An older Windowlit draws the wall straight, and would throw pos about if it were longer than that wall. So pos is saved as the place in the straight wall,
// and along is the real one. Both are kept by the older version. When they no longer say the same, somebody has moved the door there, and then pos is right
const flatPos = (c, pos, width) => { const e = width / 2 + EDGE; return r3(clamp(pos * c.chord / c.length, e, max(e, c.chord - e))); };
const eachRound = (plan, f) => {
  const W = new Map((Array.isArray(plan?.wallList) ? plan.wallList : []).filter((w) => arcOf(w) && Array.isArray(w.a) && Array.isArray(w.b) && far(w.a, w.b) >= EDGE).map((w) => [w.id, curveOf(w)]));
  return W.size && Array.isArray(plan.openings) ? { ...plan, openings: plan.openings.map((o) => (o && W.has(o.wall) ? f(o, W.get(o.wall)) : o)) } : plan;
};
/** The drawing as it is saved. One without round walls is given back as it is. */
export const toFile = (plan) => eachRound(plan, (o, c) => ({ ...o, pos: flatPos(c, o.pos, o.width), along: o.pos }));
/** The drawing as it was before toFile, also when an older version has been there in between. */
export const fromFile = (plan) => eachRound(plan, ({ along, ...o }, c) => {
  const real = Number(along), kept = along != null && Number.isFinite(real) && (o.pos == null || abs(flatPos(c, real, Number(o.width) || 0) - o.pos) < 0.0015);
  return kept ? { ...o, pos: real } : o.pos == null ? o : { ...o, pos: r3(Number(o.pos) * c.length / c.chord) };
});

// ---- to make one
/** The turn of a wall from a to b that stands out h metres to the left, less than 0 to the right. */
export const arcOfHeight = (a, b, h) => arcOf({ arc: 4 * atan(2 * h / (far(a, b) || 1)) / RAD });
/** The turn of a wall from a to b that goes through q, as when somebody pulls in its middle. */
export function arcThrough(a, b, q) { const x = [a[0] - q[0], a[1] - q[1]], y = [b[0] - q[0], b[1] - q[1]], v = atan2(x[0] * y[1] - x[1] * y[0], x[0] * y[0] + x[1] * y[1]); return v ? arcOf({ arc: 2 * (v - sign(v) * PI) / RAD }) : 0; }
/** The same wall cut in two s metres from a. Both go on along the same circle. */
export function cut(w, s) { const c = curveOf(w), p = on(c, s).p.map(r2), arc = arcOf(w), { arc: _, ...x } = w, part = (k) => (arc && abs(arc * k) >= ARC.least ? { arc: r3(arc * k) } : {}); return [{ ...x, b: p, ...part(s / c.length) }, { ...x, a: p, ...part(1 - s / c.length) }]; }
/** Walls for a part of a circle of any size, as other programs have them: [{ a, b, arc }], each at most half a circle. */
export function halves(a, b, deg) {
  const c = circle(a, b, clamp(deg, -359, 359)), n = abs(deg) < ARC.least || c.chord < 0.01 ? 1 : ceil(abs(deg) / ARC.most - 1e-4), P = Array.from({ length: n + 1 }, (_, i) => (i === 0 ? a : i === n ? b : on(c, c.length * i / n).p)), arc = arcOf({ arc: c.turn / RAD / n });
  return P.slice(1).map((q, i) => ({ a: P[i], b: q, ...(arc ? { arc } : {}) }));
}

// ---- rooms along a round wall. The corners of a room are saved as points on the round line, so everybody who reads a room gets the right floor without knowing of round walls
/** What goes along a wall in a ring of corners: [{ i: the first corner, n: how many sides, s0, s1: from and to along the wall }]. */
function runs(P, c) {
  const N = P.length, at = P.map((q) => near(c, q)), along = P.map((a, i) => { const j = (i + 1) % N, b = P[j]; if (at[i].d > NEAR || at[j].d > NEAR || abs(at[i].s - at[j].s) < 0.005) return 0; return near(c, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]).d <= BESIDE ? sign(at[j].s - at[i].s) : 0; });
  const out = []; for (let i = 0; i < N; i++) if (along[i] && along[i] !== along[(i + N - 1) % N]) { let n = 1; while (n < N - 1 && along[(i + n) % N] === along[i]) n++; out.push({ i, n, s0: at[i].s, s1: at[(i + n) % N].s }); }
  return out;
}
/** The ring with other corners along the wall: fill(run) gives those between the first and the last corner of the run, which stay. */
function refill(P, c, fill) {
  const R = runs(P, c); if (!R.length) return P; const by = new Map(R.map((r) => [r.i, r])), out = [], N = P.length;
  for (let k = 0, i = R[0].i; k < N;) { const r = by.get(i); out.push(P[i]); if (r) out.push(...fill(r)); const go = r ? r.n : 1; k += go; i = (i + go) % N; }
  return out;
}
const between = (S, s0, s1) => { const l = S.filter((s) => s > min(s0, s1) + 0.005 && s < max(s0, s1) - 0.005); return s1 < s0 ? l.reverse() : l; };
/** The corners of a room to save, with those along its round walls put where they belong. When that is too many for a room the error may be larger. */
export function roomAlong(P, walls, { mm = MM_SAVED, most = CORNERS } = {}) {
  const C = walls.filter(arcOf).map((w) => [w, curveOf(w)]);
  for (let e = mm; ; e *= 1.5) { const Q = C.reduce((ring, [w, c]) => refill(ring, c, (r) => between(marks({ ...w, t: 0 }, c, { mm: e }), r.s0, r.s1).map((s) => on(c, s).p.map(r2))), P); if (Q.length <= most || e > 500) return Q; }
}

// ---- the whole drawing, for those who read straight walls
/** The drawing with every round wall as straight pieces, with its doors, windows and rooms on them. A drawing without round walls is given back as it is. A piece has the fields of its wall, an id of its own, of: the id of the wall and from: where it begins along it. */
export function straightPlan(plan, { mm = MM } = {}) {
  const bent = (plan.wallList || []).filter(arcOf); if (!bent.length) return plan;
  const W = new Map(), O = new Map(), rings = [];
  for (const w of bent) {
    const c = curveOf(w), mine = (plan.openings || []).filter((o) => o.wall === w.id), cuts = plan.wallList.filter((v) => v !== w && storey(v) === storey(w)).flatMap((v) => [v.a, v.b]).map((q) => near(c, q)).filter((q) => q.d < NEAR).map((q) => q.s);
    const S = marks(w, c, { mm, flats: flatsOf(c, mine), cuts }), { arc: _, ...x } = w; let pre = w.id + "_r"; while (plan.wallList.some((v) => v.id.startsWith(pre))) pre += "r";
    const parts = S.slice(1).map((s1, i) => ({ ...x, id: pre + (i + 1), a: on(c, S[i]).p, b: on(c, s1).p, of: w.id, from: S[i] })); W.set(w.id, parts); rings.push([w, c, S]);
    for (const o of mine) { const i = clamp(S.findIndex((s) => s > o.pos) - 1, 0, parts.length - 1), v = parts[i], L = far(v.a, v.b) || 1, { p } = openingAt(w, o); O.set(o.id, { ...o, wall: v.id, pos: ((p[0] - v.a[0]) * (v.b[0] - v.a[0]) + (p[1] - v.a[1]) * (v.b[1] - v.a[1])) / L }); }
  }
  return { ...plan, wallList: plan.wallList.flatMap((w) => W.get(w.id) || [w]), openings: (plan.openings || []).map((o) => O.get(o.id) || o),
    room: (plan.room || []).map((r) => { const p = rings.reduce((P, [w, c, S]) => (storey(w) === storey(r) ? refill(P, c, (q) => between(S, q.s0, q.s1).map((s) => on(c, s).p)) : P), r.p); return p === r.p ? r : { ...r, p }; }) };
}

// ---- one step in the drawing tool
/** Where the straight line through p in the direction u meets the wall, the place nearest to p, or null. */
function meet(c, p, u) {
  const d = [p[0] - c.a[0], p[1] - c.a[1]]; let T;
  if (!c.turn) { const q = [cos(c.head), sin(c.head)], D = u[0] * q[1] - u[1] * q[0]; if (abs(D) < 0.05) return null; T = [(q[0] * d[1] - q[1] * d[0]) / D]; }
  else { const e = [p[0] - c.centre[0], p[1] - c.centre[1]], h = e[0] * u[0] + e[1] * u[1], D = h * h - e[0] ** 2 - e[1] ** 2 + c.radius ** 2; if (D < 0) return null; T = [-h - Math.sqrt(D), -h + Math.sqrt(D)]; }
  return T.map((t) => [t, [p[0] + u[0] * t, p[1] + u[1] * t]]).filter(([, q]) => near(c, q).d < 0.001).sort((x, y) => abs(x[0]) - abs(y[0])).map(([, q]) => q)[0] || null;
}
const crosses = (a, b, p, q) => { const side = (u, v, w) => (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]); return side(a, b, p) * side(a, b, q) < 0 && side(p, q, a) * side(p, q, b) < 0; };
const within = (q, P) => P.reduce((is, a, i) => { const b = P[(i + 1) % P.length]; return (a[1] > q[1]) !== (b[1] > q[1]) && q[0] < (b[0] - a[0]) * (q[1] - a[1]) / (b[1] - a[1]) + a[0] ? !is : is; }, false);
/** Gives a wall another turn. Its ends stay, and the rooms, the doors and windows and the walls that meet it on the way follow. s = { walls, rooms, openings } and is never changed; what did not change is the same object.
    { ok: true, walls, rooms, openings }, or { ok: false, why, walls, openings } with what is in the way, and then nothing is done:
      none: there is no such wall     tight: the wall is too thick for so small a circle     loose: a wall that meets it would come apart from it     short: such a wall would be shorter than 0.4 m
      opening: a door or a window would have no room     cross: another wall is in the way     room: a corner of a room is, rooms: [id] */
export function bendWall(s, id, arc) {
  const no = (why, walls = [], openings = []) => ({ ok: false, why, walls, openings }), w = s.walls.find((x) => x.id === id); if (!w) return no("none");
  const { arc: _, ...x } = w, turn = arcOf({ arc }), w1 = turn ? { ...x, arc: turn } : x, c0 = curveOf(w), c1 = curveOf(w1); if (tooTight(w1)) return no("tight", [id]);
  const moved = [], to = (q) => { const m = moved.find((k) => far(k[0], q) < NEAR); return m ? m[1] : on(c1, near(c0, q).s / c0.length * c1.length).p.map(r2); }, W = new Map([[id, w1]]), O = new Map(), hurt = [];
  for (const v of s.walls) {
    if (v === w || storey(v) !== storey(w)) continue; const ends = ["a", "b"].filter((k) => { const q = near(c0, v[k]); return q.d < NEAR && q.s > NEAR && q.s < c0.length - NEAR; }); if (!ends.length) continue;
    if (ends.length > 1 || arcOf(v)) return no("loose", [v.id]);
    const k = ends[0], still = v[k === "a" ? "b" : "a"], L = far(v.a, v.b), q = meet(c1, v[k], [(v[k][0] - still[0]) / L, (v[k][1] - still[1]) / L]); if (!q) return no("loose", [v.id]);
    const p = q.map(r2), v1 = { ...v, [k]: p }, L1 = far(v1.a, v1.b); if (L1 < SHORT || (p[0] - still[0]) * (v[k][0] - still[0]) + (p[1] - still[1]) * (v[k][1] - still[1]) < 0) return no("short", [v.id]);
    moved.push([v[k], p]); W.set(v.id, v1);
    for (const o of s.openings) if (o.wall === v.id) { const pos = k === "a" ? r3(o.pos + L1 - L) : o.pos; if (pos < o.width / 2 + EDGE - 0.001 || pos > L1 - o.width / 2 - EDGE + 0.001) hurt.push(o.id); else if (pos !== o.pos) O.set(o.id, { ...o, pos }); }
  }
  const mine = s.openings.filter((o) => o.wall === id).map((o) => { const r = reach(w1, o.width); if (!r) { hurt.push(o.id); return o; } return { ...o, pos: r3(clamp(o.pos / c0.length * c1.length, ...r)) }; }).sort((a, b) => a.pos - b.pos);
  for (const [i, o] of mine.entries()) { const p = i && openingAt(w1, mine[i - 1]), q = openingAt(w1, o), was = s.openings.find((y) => y.id === o.id); if (p && q.s0 < p.s1 - 0.011 && !(mine[i - 1].sill + mine[i - 1].height <= o.sill) && !(o.sill + o.height <= mine[i - 1].sill)) hurt.push(o.id); O.set(o.id, o.pos === was.pos ? was : o); }
  if (hurt.length) return no("opening", [id], [...new Set(hurt)]);
  const walls = s.walls.map((v) => W.get(v.id) || v), own = pieces(w1), joints = [w.a, w.b, ...moved.map((m) => m[1])], touch = (p, e) => near(circle(p.a, p.b, 0), e).d < NEAR;
  const through = walls.filter((v) => v.id !== id && storey(v) === storey(w) && pieces(v).some((p) => own.some((q) => crosses(q.a, q.b, p.a, p.b) && !joints.some((e) => touch(p, e) && touch(q, e)))));
  // between the line as it was and as it becomes nothing may stand: it would end up on the other side of the wall
  const swept = [...pieces(w).map((p) => p.a), ...own.map((p) => p.b).reverse()], caught = (q) => within(q, swept) && near(c0, q).d > NEAR && near(c1, q).d > NEAR, on1 = (x) => storey(x) === storey(w);
  const over = walls.filter((v) => v.id !== id && on1(v) && !through.includes(v) && (caught(v.a) || caught(v.b))); if (through.length + over.length) return no("cross", [...through, ...over].map((v) => v.id));
  const rooms0 = s.rooms.filter((r) => on1(r) && r.p.some(caught)); if (rooms0.length) return { ...no("room", [id]), rooms: rooms0.map((r) => r.id) };
  const S = marks({ ...w1, t: 0 }, c1, { mm: MM_SAVED });
  const rooms = s.rooms.map((r) => {
    if (storey(r) !== storey(w)) return r;
    // a side that goes on past the wall, along another one in the same line, gets a corner at the end of this one
    const P = r.p.flatMap((a, i) => { const c = circle(a, r.p[(i + 1) % r.p.length], 0), l = c0.turn ? [] : [w.a, w.b].map((q) => [near(c, q), q]).filter(([n]) => n.d < NEAR && n.s > NEAR && n.s < c.length - NEAR).sort((p, q) => p[0].s - q[0].s); return [a, ...l.map(([, q]) => q)]; });
    if (!runs(P, c0).length) return r; const first = new Map(runs(P, c0).map((q) => [q.i, q])), out = [], N = P.length;
    for (let k = 0, i = [...first.keys()][0]; k < N;) { const q = first.get(i); if (q) { const s0 = near(c1, to(P[i])).s, s1 = near(c1, to(P[(i + q.n) % N])).s; out.push(to(P[i]), ...between(S, s0, s1).map((v) => on(c1, v).p.map(r2))); } else out.push(near(c0, P[i]).d < NEAR ? to(P[i]) : P[i]); const go = q ? q.n : 1; k += go; i = (i + go) % N; }
    return { ...r, p: roomAlong(out, [w1]) };
  });
  return { ok: true, walls, rooms, openings: s.openings.map((o) => O.get(o.id) || o) };
}
