/* The least one needs to know of a round wall: how it turns, how long it is, where a door may stand in it, its straight pieces, and how it is kept in a file. Every drawing is read through this, so it is small; the rest is in round-wall.js,
   which also says what arc is. */
const { abs, acos, asin, atan2, ceil, cos, hypot, max, min, sign, sin, sqrt, PI } = Math;
export const RAD = PI / 180, EDGE = 0.05, ARC = { least: 1, most: 180 }, MM = 5;
export const r3 = (v) => Math.round(v * 1000) / 1000 + 0, far = (p, q) => hypot(q[0] - p[0], q[1] - p[1]), clamp = (v, a, b) => max(a, min(b, v));

/** The turn of a wall in degrees as it is saved, 0 for a straight one. */
export function arcOf(w) { const v = r3(w && w.arc != null && w.arc !== "" ? Number(w.arc) : 0); return Number.isFinite(v) && abs(v) >= ARC.least ? clamp(v, -ARC.most, ARC.most) : 0; }

export function circle(a, b, deg) {
  const chord = far(a, b), head = atan2(b[1] - a[1], b[0] - a[0]), turn = chord > 1e-9 ? deg * RAD : 0; if (!turn) return { a, b, chord, length: chord, turn: 0, head, radius: Infinity, centre: null, height: 0 };
  const half = abs(turn) / 2, way = sign(turn), radius = chord / 2 / sin(half), off = way * radius * cos(half);
  return { a, b, chord, length: radius * abs(turn), turn, head, radius, centre: [(a[0] + b[0]) / 2 - sin(head) * off, (a[1] + b[1]) / 2 + cos(head) * off], height: way * radius * (1 - cos(half)) };
}
/** The line in the middle of a wall: { chord: straight from a to b, length: along the wall, radius, centre, height: how far it stands out from the chord, less than 0 to the right }. */
export const curveOf = (w) => circle(w.a, w.b, arcOf(w));
export const lengthOf = (w) => curveOf(w).length;

export function on(c, s) {
  const inside = clamp(s, 0, c.length), phi = c.head - c.turn / 2 + (c.turn ? sign(c.turn) * inside / c.radius : 0), u = [cos(phi), sin(phi)], n = [-u[1], u[0]], over = s - inside;
  const p = inside === 0 ? c.a : inside === c.length ? c.b : c.turn ? [0, 1].map((i) => c.centre[i] - sign(c.turn) * c.radius * n[i]) : [c.a[0] + u[0] * inside, c.a[1] + u[1] * inside];
  return { p: over ? [p[0] + u[0] * over, p[1] + u[1] * over] : [...p], u, n };
}
/** The point s metres along the wall, its direction u and its normal n. Before 0 and after the end it goes straight on. */
export const pointAt = (w, s) => on(curveOf(w), s);

export function near(c, q) {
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

/** Where the straight line through p in the direction u meets the wall, the place nearest to p, or null. */
export function meet(c, p, u) {
  const d = [p[0] - c.a[0], p[1] - c.a[1]]; let T;
  if (!c.turn) { const q = [cos(c.head), sin(c.head)], D = u[0] * q[1] - u[1] * q[0]; if (abs(D) < 0.05) return null; T = [(q[0] * d[1] - q[1] * d[0]) / D]; }
  else { const e = [p[0] - c.centre[0], p[1] - c.centre[1]], h = e[0] * u[0] + e[1] * u[1], D = h * h - e[0] ** 2 - e[1] ** 2 + c.radius ** 2; if (D < 0) return null; T = [-h - sqrt(D), -h + sqrt(D)]; }
  return T.map((t) => [t, [p[0] + u[0] * t, p[1] + u[1] * t]]).filter(([, q]) => near(c, q).d < 0.001).sort((x, y) => abs(x[0]) - abs(y[0])).map(([, q]) => q)[0] || null;
}

// ---- straight pieces
/** The places where the wall is cut. The farthest that a face of the wall comes from the round one is mm, but not at flats, [from, to], which are never cut. */
export function marks(w, c, { mm = MM, flats = [], cuts = [] } = {}) {
  const must = [0, ...flats.flat(), c.length], loose = cuts.filter((s) => must.every((q) => abs(q - s) >= EDGE) && !flats.some(([a, b]) => s > a && s < b)).filter((s, i, l) => l.findIndex((q) => abs(q - s) < EDGE) === i);
  const at = [...must, ...loose].sort((a, b) => a - b).filter((s, i, l) => !i || s - l[i - 1] > 1e-6), out = [0]; if (!c.turn) return at;
  const wide = c.radius + (w.t || 0) / 2, step = c.radius * 2 * acos(max(0, 1 - max(mm, 0.1) / 1000 / wide));
  for (let i = 1; i < at.length; i++) { const a = at[i - 1], b = at[i], flat = flats.some(([p, q]) => a > p - 1e-6 && b < q + 1e-6), n = flat ? 1 : max(1, ceil((b - a) / step - 1e-6)); for (let k = 1; k <= n; k++) out.push(k === n ? b : a + (b - a) * k / n); }
  return out;
}
/** The wall as straight pieces: [{ a, b, s0, s1 }]. o: { mm: the largest error in millimetres, also at the faces, flats: [[from, to]] that stay one piece, cuts: places where another wall meets it }. */
export function pieces(w, o) { const c = curveOf(w), S = marks(w, c, o); return S.slice(1).map((s1, i) => ({ a: on(c, S[i]).p, b: on(c, s1).p, s0: S[i], s1 })); }
/** Does the side a–b of a room lie along this round wall? */
export const sideOf = (w, a, b) => !!arcOf(w) && [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b].every((q) => nearest(w, q).d < 0.02);
/** For those who only ask where a wall is: the wall itself, or the pieces of a round one, each with the fields of the wall. */
export const flat = (w) => (arcOf(w) ? pieces(w).map(({ a, b }) => ({ ...w, a, b })) : [w]);

// ---- doors and windows. They are flat: both edges stand on the round line, and the wall is straight between them
export const halfOf = (c, width) => (c.turn ? c.radius * asin(min(1, width / 2 / c.radius)) : width / 2);
/** The least and the most pos for something this wide, or null when the wall has no room for it. Width counts against the chord, as in a straight wall. */
export function reach(w, width) { const c = curveOf(w), h = halfOf(c, width) + EDGE; return width > c.chord - 2 * EDGE + 1e-9 || h > c.length - h + 1e-9 ? null : [h, max(h, c.length - h)]; }
/** Where an opening is: { s0, s1: its edges along the wall, a, b: the edges as points, p: its middle, u: its direction }. */
export function openingAt(w, o) { const c = curveOf(w), h = halfOf(c, o.width), a = on(c, o.pos - h).p, b = on(c, o.pos + h).p, L = far(a, b) || 1; return { s0: o.pos - h, s1: o.pos + h, a, b, p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], u: [(b[0] - a[0]) / L, (b[1] - a[1]) / L] }; }

/** The measure of a tape along the face of the wall, side 1 on the side of n, -1 on the other: { k: metres at the face for a metre along the wall, half: from the middle of something this wide to its edge there, counted along the wall }. */
export function tape(w, side, width) {
  const c = curveOf(w), e = side * sign(c.turn) * (w.t || 0) / 2; return c.turn ? { k: (c.radius - e) / c.radius, half: c.radius * atan2(width / 2, c.radius * cos(halfOf(c, width) / c.radius) - e) } : { k: 1, half: width / 2 };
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
