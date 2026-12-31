/* What somebody has measured in a room with a tape, against what is drawn: how many centimetres too wide, whether the measures agree with each other, what is
   measured and what is still a guess, and which measure to take next. Everything is counted between the faces of the walls (room-inside.js).
   Only counts: nothing here knows about the page, and what it is given is left alone.

   A measure is kept on its room: room.measured = [{ what: "width", m: 4.01 }, { what: "depth", m: 3.45 }, { what: [0, 2], corners: 4, m: 5.29 }].
   what: the width or depth of a room with four corners, or two corners by their number in corners(). corners: how many the room had then, so that a measure is
   never put on another corner when the room has got a new shape. */
import { corners, insideOutline, insideSize } from "./room-inside.js";
import { sideOf } from "./wall-arc.js";

const { abs, hypot, min, max, round, PI } = Math, MOST = 24, NEAR = 0.02, LEAN = 3, LEAN_PROVEN = 30, r3 = (v) => round(v * 1000) / 1000;
const dist = (a, b) => hypot(b[0] - a[0], b[1] - a[1]), dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0), sum = (l) => l.reduce((s, x) => s + x, 0);
const area = (P) => abs(sum(P.map(([a, b], i) => { const [c, d] = P[(i + 1) % P.length]; return a * d - c * b; }))) / 2;

/** How much a measure may differ and still be right, in metres: 1 cm, since both the drawing and what is read off the tape are rounded to the centimetre, and 1 mm more for each metre, for the tape and the plaster. */
export const limitOf = (m) => 0.01 + 0.001 * m;
/** The name of corner i: A, B … Z, A2 … */
export const cornerName = (i) => String.fromCharCode(65 + (i % 26)) + (i > 25 ? 1 + Math.floor(i / 26) : "");
const isPair = (w) => Array.isArray(w) && w.length === 2 && w.every((i) => Number.isInteger(i) && i >= 0) && w[0] !== w[1];
const keyOf = (w) => (isPair(w) ? [...w].sort((a, b) => a - b).join("-") : w);
/** Two ways of saying what is measured are the same: from A to C is from C to A. */
export const same = (a, b) => keyOf(a) === keyOf(b);

// ---------- what is kept ----------
/** The measures of a room that can be read, each thing once (the last one counts). What a newer Windowlit has written there is passed by. */
export function readMeasured(r) {
  const out = new Map();
  for (const x of Array.isArray(r?.measured) ? r.measured : []) {
    if (!x || typeof x !== "object" || typeof x.m !== "number" || !(x.m >= 0.1 && x.m <= 300)) continue;
    if (x.what === "width" || x.what === "depth") out.set(x.what, { what: x.what, m: r3(x.m) });
    else if (isPair(x.what) && Number.isInteger(x.corners) && max(...x.what) < x.corners) out.set(keyOf(x.what), { what: [...x.what].sort((a, b) => a - b), corners: x.corners, m: r3(x.m) });
  }
  return [...out.values()].slice(0, MOST);
}
/** The list to keep on the room when one thing has been measured, or null when nothing is left. m = null takes the measure away. An entry that cannot be read here is kept. */
export function withMeasure(r, what, m) {
  const known = readMeasured(r), unread = (Array.isArray(r.measured) ? r.measured : []).filter((x) => x && typeof x === "object" && !readMeasured({ measured: [x] }).length), rest = known.filter((x) => !same(x.what, what));
  if (m != null) rest.push(isPair(what) ? { what: [...what].sort((a, b) => a - b), corners: corners(r.p).length, m: r3(m) } : { what, m: r3(m) });
  const all = [...unread, ...rest]; return all.length ? all : null;
}

// ---------- the room as drawn ----------
/** The room at the faces of its walls, or null when there is no room between them. n and c: the line of each side. wall: the side has a wall to measure to. */
function shapeOf(r, walls) {
  const C = corners(r.p); if (C.length < 3) return null;
  const Q = insideOutline(r.p, walls), N = C.length;
  const side = C.map((a, i) => { const b = C[(i + 1) % N], L = dist(a, b), n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L], turned = (Q[(i + 1) % N][0] - Q[i][0]) * n[1] - (Q[(i + 1) % N][1] - Q[i][1]) * n[0]; return { a, b, L, n, turned, c: dot(n, Q[i]), wall: abs(dot(n, Q[i]) - dot(n, a)) > 1e-6 && !walls.some((w) => sideOf(w, a, b)) }; });
  if (side.some((s) => s.turned <= 0.01)) return null;   // thicker walls than room
  return { C, Q, N, side, flat: abs(C[1][0] - C[0][0]) >= abs(C[1][1] - C[0][1]) ? 0 : 1, square: !!insideSize(r.p, walls) };
}
/** The pairs of corners that a measure lies between: the width and the depth are the same along two walls. null: the room has got another shape since. */
function pairsOf(S, x) {
  if (isPair(x.what)) return (x.corners ?? S.N) === S.N && max(...x.what) < S.N ? [x.what] : null;
  if (S.N !== 4) return null; const i = x.what === "width" ? S.flat : 1 - S.flat; return [[i, i + 1], [i + 2, (i + 3) % 4]];
}
const lengthIn = (Q, pairs) => sum(pairs.map(([i, j]) => dist(Q[i], Q[j]))) / pairs.length;
/** The corners of a room to measure between: { i, name, at: the point at the walls, where: ["upper" | "lower", "left" | "right"] }. */
export function cornerList(r, walls) {
  const S = shapeOf(r, walls); if (!S) return [];
  const mid = [0, 1].map((k) => (min(...S.Q.map((q) => q[k])) + max(...S.Q.map((q) => q[k]))) / 2);
  return S.Q.map((at, i) => ({ i, name: cornerName(i), at, where: [at[1] < mid[1] ? "upper" : "lower", at[0] < mid[0] ? "left" : "right"] }));
}
const within = (p, Q) => Q.reduce((on, a, i) => { const b = Q[(i + 1) % Q.length]; return (a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0] ? !on : on; }, false);
const turn = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
/** A tape goes straight from corner i to corner j without a wall in between. */
function sees(Q, i, j) {
  const N = Q.length, a = Q[i], b = Q[j]; if ((i + 1) % N === j || (j + 1) % N === i) return true;
  for (let k = 0; k < N; k++) { const l = (k + 1) % N; if ([k, l].some((x) => x === i || x === j)) continue; if (turn(a, b, Q[k]) * turn(a, b, Q[l]) <= 0 && turn(Q[k], Q[l], a) * turn(Q[k], Q[l], b) <= 0) return false; }
  return within([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], Q);
}
/** The pairs of corners [i, j] that can be measured between across the floor, longest first. */
export function diagonals(r, walls) {
  const S = shapeOf(r, walls), out = []; if (!S) return out;
  for (let i = 0; i < S.N; i++) for (let j = i + 2; j < S.N; j++) if (!(i === 0 && j === S.N - 1) && sees(S.Q, i, j)) out.push([i, j]);
  return out.sort((a, b) => dist(S.Q[b[0]], S.Q[b[1]]) - dist(S.Q[a[0]], S.Q[a[1]]));
}
/** A length in the drawing, in metres, or null. */
export function drawnLength(r, walls, what) { const S = shapeOf(r, walls), p = S && pairsOf(S, { what }); return p ? r3(lengthIn(S.Q, p)) : null; }

// ---------- do the measures agree ----------
function solve(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let k = 0; k < n; k++) {
    let p = k; for (let i = k + 1; i < n; i++) if (abs(M[i][k]) > abs(M[p][k])) p = i; [M[k], M[p]] = [M[p], M[k]]; if (abs(M[k][k]) < 1e-14) return null;
    for (let i = k + 1; i < n; i++) { const f = M[i][k] / M[k][k]; if (f) for (let j = k; j <= n; j++) M[i][j] -= f * M[k][j]; }
  }
  const x = Array(n).fill(0); for (let i = n - 1; i >= 0; i--) { let s = M[i][n]; for (let j = i + 1; j < n; j++) s -= M[i][j] * x[j]; x[i] = s / M[i][i]; } return x;
}
/** What is left of v when what the basis already says is taken away. */
const beyond = (v, basis) => { let w = v; for (const q of basis) { const k = dot(w, q); if (k) w = w.map((x, i) => x - k * q[i]); } return w; };
function basisOf(rows) { const Q = []; for (const r of rows) { const l = hypot(...r); if (l < 1e-9) continue; const w = beyond(beyond(r.map((x) => x / l), Q), Q), k = hypot(...w); if (k > 1e-3) Q.push(w.map((x) => x / k)); } return Q; }
/** The room that comes nearest to the measures and otherwise stays as it is drawn. turns: the group of each side, sides in the same group turn together; null: every corner keeps its angle.
    { Q, miss: how badly it fits (1 = as much as chance allows), spare: how many measures there are more than needed, lean: the most a corner has turned, in degrees, at: that corner, by: how much each corner has turned } */
function fit(S, list, turns) {
  const { N, side, Q } = S, size = max(1, sum(side.map((s) => s.L)) / N), T = turns ? max(...turns) + 1 : 0, mid = Q.map((q, i) => [(q[0] + Q[(i + 1) % N][0]) / 2, (q[1] + Q[(i + 1) % N][1]) / 2]);
  const place = (x) => {
    const l = side.map((s, i) => { const v = turns ? x[N + turns[i]] / size : 0, c = Math.cos(v), z = Math.sin(v), n = [s.n[0] * c - s.n[1] * z, s.n[0] * z + s.n[1] * c]; return { n, c: dot(n, mid[i]) + x[i] }; });
    return l.map((b, i) => { const a = l[(i + N - 1) % N], D = a.n[0] * b.n[1] - a.n[1] * b.n[0]; return [(a.c * b.n[1] - b.c * a.n[1]) / D, (a.n[0] * b.c - b.n[0] * a.c) / D]; });
  };
  const miss = (x) => { const P = place(x); return list.map((m) => (lengthIn(P, m.pairs) - m.m) / limitOf(m.m)); }, HOLD = 0.05;   // a weak hold on the drawing, for what no measure says
  const cost = (f, x) => dot(f, f) + HOLD * HOLD * dot(x, x), slopes = (x) => { const cols = x.map((v, k) => { const up = [...x], down = [...x]; up[k] = v + 1e-5; down[k] = v - 1e-5; const a = miss(up), b = miss(down); return a.map((y, i) => (y - b[i]) / 2e-5); }); return list.map((_, i) => cols.map((c) => c[i])); };
  let x = Array(N + T).fill(0), f = miss(x), J = slopes(x), k = 1e-6;
  for (let step = 0; step < 40; step++) {
    const A = x.map((_, i) => x.map((_, j) => sum(J.map((r) => r[i] * r[j])) + (i === j ? HOLD * HOLD + k : 0))), g = x.map((v, i) => -sum(J.map((r, l) => r[i] * f[l])) - HOLD * HOLD * v), d = solve(A, g); if (!d) break;
    const y = x.map((v, i) => v + d[i]), h = miss(y);
    if (h.every(Number.isFinite) && cost(h, y) <= cost(f, x)) { x = y; f = h; J = slopes(x); k = max(1e-9, k / 10); if (hypot(...d) < 1e-7) break; } else { k = max(k, 1e-6) * 10; if (k > 1e8) break; }
  }
  const spare = list.length - basisOf(J).length, by = side.map((_, i) => (turns ? (x[N + turns[i]] - x[N + turns[(i + N - 1) % N]]) / size * 180 / PI : 0)), at = by.reduce((m, v, i) => (abs(v) > abs(by[m]) + 1e-6 ? i : m), 0);
  return { Q: place(x), miss: hypot(...f) / Math.sqrt((max(spare, 1) + 1) / 2), spare, lean: abs(by[at]), at, by };   // the more to spare, the more chance has to add up: about 19 times out of 20 for what is within the limit
}
/** The angle inside the room at corner i of Q, in degrees. */
const angleAt = (Q, i) => { const N = Q.length, a = Q[(i + N - 1) % N], b = Q[i], c = Q[(i + 1) % N], w = sum(Q.map(([x, y], k) => { const q = Q[(k + 1) % N]; return x * q[1] - q[0] * y; })) > 0 ? 1 : -1, v = Math.atan2((a[0] - b[0]) * (c[1] - b[1]) - (a[1] - b[1]) * (c[0] - b[0]), (a[0] - b[0]) * (c[0] - b[0]) + (a[1] - b[1]) * (c[1] - b[1])) * -w * 180 / PI; return (v + 360) % 360; };
/** Do the measures of a room agree with each other, whatever the drawing says?
    state: "none" nothing measured · "open" nothing to compare yet · "agree" · "crooked" the room leans: the corners are not as drawn · "wrong" one measure is wrong (suspects, most likely first; one alone is certain)
    · "unsure" crooked or wrong, next tells which measure settles it · "several" more than one is wrong.
    corner: { i, name, angle, drawn } where the room leans most. suspects: [{ what, m, should }]. */
function judge(S, list) {
  if (!list.length) return { state: "none" };
  const straight = fit(S, list, null); if (straight.miss <= 1) return { state: straight.spare ? "agree" : "open" };
  const alone = list.map((x, i) => [x, fit(S, list.filter((_, k) => k !== i), null)]).filter(([, f]) => f.miss <= 1).map(([x, f]) => ({ x, Q: f.Q, should: r3(lengthIn(f.Q, x.pairs)), drawn: lengthIn(S.Q, x.pairs) }));
  const suspects = alone.sort((a, b) => abs(a.should - a.drawn) - abs(b.should - b.drawn)).map(({ x, should }) => ({ what: x.what, m: x.m, should }));
  const way = []; const together = S.side.map((s) => { let g = way.findIndex((n) => abs(n[0] * s.n[1] - n[1] * s.n[0]) < 0.01); if (g < 0) g = way.push(s.n) - 1; return g; });
  let lean = null;   // first the whole room pushed over, where walls that are parallel stay so, then each wall for itself
  for (const turns of [together, S.side.map((_, i) => i)]) { const f = fit(S, list, turns); if (f.miss <= 1 && f.lean <= (f.spare ? LEAN_PROVEN : LEAN)) { lean = f; break; } }
  const corner = lean && { i: lean.at, name: cornerName(lean.at), angle: round(angleAt(lean.Q, lean.at) * 10) / 10, drawn: round(angleAt(S.Q, lean.at) * 10) / 10 };
  if (lean?.spare && !suspects.length) return { state: "crooked", corner, Q: lean.Q };
  if (lean) {   // the measure where a room that leans and a room with a wrong measure differ the most
    let next = null, most = 0; const taken = new Set(list.flatMap((x) => x.pairs.map(keyOf)));
    for (let i = 0; i < S.N; i++) for (let j = i + 1; j < S.N; j++) if (!taken.has(i + "-" + j) && sees(S.Q, i, j)) { const d = min(...alone.map((a) => abs(dist(a.Q[i], a.Q[j]) - dist(lean.Q[i], lean.Q[j]))), 9); if (d > most + 1e-6) { most = d; next = [i, j]; } }
    return { state: "unsure", corner, suspects, next: most > 0.02 ? next : suspects[0]?.what ?? null, Q: lean.Q };
  }
  return suspects.length ? { state: "wrong", suspects, next: suspects[0].what } : { state: "several", next: [...list].sort((a, b) => off(S, b) - off(S, a))[0].what };
}
const off = (S, x) => abs(lengthIn(S.Q, x.pairs) - x.m) / limitOf(x.m);

const WAY = { width: ["wide", "narrow"], depth: ["deep", "shallow"] };
/** The measures of one room against the drawing. { items: [{ what, m, drawn, ok, cm, way }], loose: measures the room has no place for since it got another shape, verdict } or null when the room has no inside.
    cm: whole centimetres that the drawing is off, 0 when ok. way: the drawing is too "wide" | "narrow" | "deep" | "shallow" | "long" | "short", "" when ok. */
export function checkRoom(r, walls) {
  const S = shapeOf(r, walls); if (!S) return null;
  const all = readMeasured(r).map((x) => ({ ...x, pairs: pairsOf(S, x) })), list = all.filter((x) => x.pairs);
  const items = list.map(({ what, m, pairs }) => { const drawn = r3(lengthIn(S.Q, pairs)), d = drawn - m, ok = abs(d) <= limitOf(m) + 1e-6; return { what, m, drawn, ok, cm: ok ? 0 : max(1, round(abs(d) * 100)), way: ok ? "" : (WAY[what] || ["long", "short"])[d > 0 ? 0 : 1] }; });
  const { Q, ...verdict } = judge(S, list); return { items, loose: all.filter((x) => !x.pairs).map(({ pairs, ...x }) => x), verdict };
}

// ---------- measured and guessed ----------
/** What there is to measure in a room, wall to wall: the width and the depth, or its sides when it is not square. */
const spansOf = (S) => (S.square ? ["width", "depth"] : S.side.map((_, i) => [i, (i + 1) % S.N])).map((what) => ({ what, pairs: pairsOf(S, { what }) })).filter(({ pairs: [[i, j]] }) => S.side[(i + S.N - 1) % S.N].wall && S.side[j].wall);
/** What is measured and what is a guess, in rooms on any floors. A wall is one unknown for all the rooms along it, so a measure in one room can settle another one: with the kitchen and the hall measured, the room across them is known.
    rooms: [{ id, state: "measured" | "part" | "guessed", share, spans: [{ what, m, state: "measured" | "follows" | "guessed" }], verdict }] · share: of the metres to measure, 0–1, or null when there is no wall to measure to
    next: { room, what, m, why: "disagree" | "most" | "square", settles: how many of the spans it makes known, metres } or null when all is done. */
export function checkHouse(plan, only = null) {
  const inFloor = new Map(), wallsOf = (r) => { const f = r.storey || 0; if (!inFloor.has(f)) inFloor.set(f, (plan.wallList || []).filter((w) => (w.storey || 0) === f)); return inFloor.get(f); };
  const R = (plan.room || []).filter((r) => r.type !== "balcony" && (!only || r.id === only)).map((r) => ({ r, S: shapeOf(r, wallsOf(r)) })).filter((x) => x.S);
  // The sides that lie on the same straight wall, also in different rooms, are one unknown.
  const sides = R.flatMap(({ r, S }) => S.side.map((s) => ({ s, f: r.storey || 0 }))), up = sides.map((_, i) => i), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < sides.length; i++) for (let j = i + 1; j < sides.length; j++) {
    const { s, f } = sides[i], o = sides[j]; if (f !== o.f || abs(s.n[0] * o.s.n[1] - s.n[1] * o.s.n[0]) > 0.01 || abs(dot(s.n, o.s.a) - dot(s.n, s.a)) > NEAR || abs(dot(s.n, o.s.b) - dot(s.n, s.a)) > NEAR) continue;
    const u = [s.n[1], -s.n[0]], at = (p) => dot(u, p), [a, b, c, d] = [s.a, s.b, o.s.a, o.s.b].map(at); if (min(max(a, b), max(c, d)) >= max(min(a, b), min(c, d)) - NEAR) up[root(j)] = root(i);
  }
  const nr = new Map(); sides.forEach((_, i) => { const k = root(i); if (!nr.has(k)) nr.set(k, nr.size); });
  let from = 0; for (const x of R) { x.unknown = x.S.side.map((s, i) => { const k = root(from + i); return [nr.get(k), Math.sign(dot(s.n, sides[k].s.n))]; }); from += x.S.N; }
  /** How a length changes when each of the walls moves. */
  const slope = ({ S, unknown }, pairs) => {
    const v = Array(nr.size).fill(0), corner = (i, u, k) => { const h = (i + S.N - 1) % S.N, a = S.side[h].n, b = S.side[i].n, D = a[0] * b[1] - a[1] * b[0], add = (q, x) => { v[unknown[q][0]] += x * unknown[q][1] * k / D; }; add(h, b[1] * u[0] - b[0] * u[1]); add(i, a[0] * u[1] - a[1] * u[0]); };
    for (const [i, j] of pairs) { const L = dist(S.Q[i], S.Q[j]), u = [(S.Q[j][0] - S.Q[i][0]) / L, (S.Q[j][1] - S.Q[i][1]) / L]; corner(j, u, 1 / pairs.length); corner(i, u, -1 / pairs.length); }
    return v;
  };
  const known = []; for (const x of R) { x.list = readMeasured(x.r).map((m) => ({ ...m, pairs: pairsOf(x.S, m) })).filter((m) => m.pairs); x.verdict = checkRoom(x.r, wallsOf(x.r)).verdict; for (const m of x.list) known.push(slope(x, m.pairs)); }
  const basis = basisOf(known), groups = [];
  for (const x of R) x.spans = spansOf(x.S).map(({ what, pairs }) => {
    const s = slope(x, pairs), l = hypot(...s) || 1, rest = beyond(s.map((v) => v / l), basis), k = hypot(...rest), m = r3(lengthIn(x.S.Q, pairs)), direct = x.list.some((y) => same(y.what, what) || (y.pairs.length === 1 && pairs.some((p) => same(p, y.what))));
    const state = direct ? "measured" : k < 1e-3 ? "follows" : "guessed";
    if (state === "guessed") { const u = rest.map((v) => v / k), g = groups.find((q) => abs(dot(q.u, u)) > 1 - 1e-6), one = { room: x.r.id, what, m }; if (g) { g.all.push(one); g.metres += m; } else groups.push({ u, all: [one], metres: m }); }
    return { what, m, state };
  });
  const metres = (l) => sum(l.map((s) => s.m)), sure = (x) => x.spans.filter((s) => s.state !== "guessed"), shareOf = (l) => { const t = metres(l.flatMap((x) => x.spans)); return t ? metres(l.flatMap(sure)) / t : null; };
  const rooms = R.map((x) => { const n = sure(x).length; return { id: x.r.id, state: n && n === x.spans.length ? "measured" : n ? "part" : "guessed", share: shareOf([x]), spans: x.spans, verdict: x.verdict }; });
  return { rooms, share: shareOf(R), next: nextOf(R, groups) };
}
function nextOf(R, groups) {
  const lengthOf = (x, what) => r3(lengthIn(x.S.Q, pairsOf(x.S, { what }))), bad = R.find((x) => x.verdict.next);
  if (bad) return { room: bad.r.id, what: bad.verdict.next, m: lengthOf(bad, bad.verdict.next), why: "disagree", settles: 0, metres: 0 };
  const best = groups.reduce((a, g) => (!a || g.metres > a.metres + 1e-6 ? g : a), null);   // the one that turns the most metres from a guess into something known
  if (best) { const w = best.all.reduce((a, b) => (b.m > a.m + 1e-6 ? b : a)); return { ...w, why: "most", settles: best.all.length, metres: r3(best.metres) }; }
  const across = (x, [i, j]) => abs(i - j) > 1 && abs(i - j) < x.S.N - 1, open = R.filter((x) => x.spans.length && !x.list.some((m) => isPair(m.what) && across(x, m.what))).map((x) => ({ x, d: longest(x.S) })).filter((y) => y.d).sort((a, b) => area(b.x.S.Q) - area(a.x.S.Q))[0];   // all is known, but nothing says that the corners are square
  return open ? { room: open.x.r.id, what: open.d, m: lengthOf(open.x, open.d), why: "square", settles: 0, metres: 0 } : null;
}
function longest(S) { let best = null, L = 0; for (let i = 0; i < S.N; i++) for (let j = i + 2; j < S.N; j++) if (!(i === 0 && j === S.N - 1) && sees(S.Q, i, j) && dist(S.Q[i], S.Q[j]) > L + 1e-6) { L = dist(S.Q[i], S.Q[j]); best = [i, j]; } return best; }
