// Several spotlights in the ceiling at once: a number, rows and a distance give places in a room, along a wall or along a worktop. Without DOM. Metres.
//   shapeOf(d, room)                     the room between the faces of its walls, with what no spotlight may hang in: walls that stand in the room and roof windows
//   wallLines(shape), benchLines(…)      what a row can go along: [{ line, long }]
//   suggest(shape, plan)                 { count, rows, guess: true }: how many it takes, from the size. Always only a suggestion
//   lay(shape, plan, motion)             { at: [[x, z], …], rows, gap, edge, tight, skipped }. plan: { kind, count, rows, gap, rowGap, edge, off, line }
//   settled(shape, points)               the same places after a move by hand, out of the walls again
//   firstRow, again, loosen, link        a new row, the same row with another number or other measures, one lamp out of it, and which lamps they are in Home Assistant
// A row is ordinary items with a field of their own (spot-row-rule.js). So the light, the list of lamps and undo work as for spotlights that are put there one by one.
import { IN_ROWS, ROW_LIMIT } from "./spot-row-rule.js";
import { ceilOf, inRing, roomAt } from "./room-at.js";
import { insideOutline } from "./room-inside.js";
import { wallSurfaces } from "./wall-surfaces.js";
import { hull } from "./string-edges.js";
import { indoorPaths } from "./indoor-edges.js";

const { abs, atan2, ceil, cos, floor, hypot, max, min, round, sin, PI } = Math;
const CLEAR = 0.05, SIZE = 0.09, WHOLE = 0.88, FROM_WALL = 0.6, APART = 0.15, LEVEL = 0.12;   // between a spotlight and a wall; a spotlight; so much of its hull a room fills and still counts as one piece; a row along a wall; two spotlights; two heights of the same ceiling
const r3 = (v) => round(v * 1000) / 1000 + 0, clamp = (v, a, b) => max(a, min(b, v)), sum = (l) => l.reduce((s, v) => s + v, 0);
const sides = (P) => P.map((p, i) => [p, P[(i + 1) % P.length]]), area2 = (P) => sides(P).reduce((s, [[a, b], [c, e]]) => s + a * e - c * b, 0), areaOf = (P) => abs(area2(P)) / 2;
const toLine = ([x, z], [a, b], [c, e]) => { const dx = c - a, dz = e - b, L = dx * dx + dz * dz, t = L ? clamp(((x - a) * dx + (z - b) * dz) / L, 0, 1) : 0; return hypot(a + t * dx - x, b + t * dz - z); };
const toEdge = (P, p) => min(...sides(P).map(([a, b]) => toLine(p, a, b)));
const longOf = (l) => sum(l.slice(1).map((q, i) => hypot(q[0] - l[i][0], q[1] - l[i][1])));

// ---------- the room ----------
const every = (d) => wallSurfaces({ object: d.object, groups: { wall: [...((d.groups && d.groups.wall) || []), ...((d.groups && d.groups.roof) || []).filter((n) => /^(vagg|tak_gavel)_/.test(n))] } });   // the walls upstairs are lifted off with the roof
/** The room as spot-rows.js sees it, or null for what is no room. */
export function shapeOf(d, room) {
  if (!d || !room || room.outdoor) return null;
  const P = room.poly && room.poly.length > 2 ? room.whole || room.poly : room.box && [[room.box[0], room.box[1]], [room.box[2], room.box[1]], [room.box[2], room.box[3]], [room.box[0], room.box[3]]]; if (!P) return null;
  const y = room.y || 0, top = y + ceilOf(d, room), F = every(d).filter((f) => f.y1 < top - 0.05 && f.y2 > top - 0.25);   // only what reaches the ceiling: over a low wall a spotlight can hang
  const way = Math.sign(area2(P)) || 1;
  const walls = sides(P).map(([a, b]) => {   // a face that looks into the room, along this side: so thick is the wall on this side
    const L = hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-u[1] * way, u[0] * way]; let off = 0; if (L < 1e-6) return null;
    for (const f of F) { if (f.n[0] * n[0] + f.n[1] * n[1] < 0.999) continue; const s = (f.a[0] - a[0]) * n[0] + (f.a[1] - a[1]) * n[1], t = [f.a, f.b].map((p) => (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1]); if (s > off && s < 0.35 && min(L, max(...t)) - max(0, min(...t)) > 0.1) off = s; }
    return { a, b, t: off * 2 };
  }).filter(Boolean);
  const slabs = [];   // a wall between two faces that look away from each other
  for (const f of F) for (const g of F) {
    if (f === g || f.n[0] * g.n[0] + f.n[1] * g.n[1] > -0.999) continue; const t = (f.a[0] - g.a[0]) * f.n[0] + (f.a[1] - g.a[1]) * f.n[1]; if (t < 0.01 || t > 0.6) continue;
    const u = [-f.n[1], f.n[0]], at = (p) => p[0] * u[0] + p[1] * u[1], [a, b] = [f.a, f.b].map(at).sort((p, q) => p - q), [c, e] = [g.a, g.b].map(at).sort((p, q) => p - q), i = max(a, c), j = min(b, e); if (j - i < 0.02) continue;
    const s = f.a[0] * f.n[0] + f.a[1] * f.n[1], P = (l, m) => [u[0] * l + f.n[0] * m, u[1] * l + f.n[1] * m]; slabs.push([P(i, s), P(j, s), P(j, s - t), P(i, s - t)]);
  }
  const over = (d.room || []).filter((r) => r !== room && (r.storey || 0) > (room.storey || 0) && r.poly);   // with a floor over it, the roof window is in another room
  const glass = (d.object || []).filter((o) => /^skylight_/.test(o.n)).map((o) => hull(o.d.flatMap(({ p }) => p.flatMap((_, i) => (i % 3 ? [] : [[p[i] / 100, p[i + 1] / 100, p[i + 2] / 100]]))))).filter((R) => R.length > 2);
  return { id: room.id, y, ring: insideOutline(P, walls), slabs, glass, over: over.map((r) => r.poly) };
}
const inside = (S, p) => inRing(S.ring, p[0], p[1]);
/** Can a spotlight hang here? size: its width. */
export function allowed(S, p, size = SIZE) {
  const r = size / 2 + CLEAR, near = (R) => inRing(R, p[0], p[1]) || toEdge(R, p) < r - 1e-6;
  return inside(S, p) && toEdge(S.ring, p) >= r - 1e-6 && !S.slabs.some(near) && !(S.glass.some(near) && !S.over.some((R) => inRing(R, p[0], p[1])));
}
/** The walls of a room that a row can go along, the longest first. */
export const wallLines = (S) => sides(S.ring).map(([a, b]) => ({ line: [a, b].map((p) => p.map(r3)), long: hypot(b[0] - a[0], b[1] - a[1]) })).filter((l) => l.long >= 0.4).sort((a, b) => b.long - a.long);
/** The worktops of a room, the longest first: the front edge, and for an island the middle of it. saved: what is furnished. */
export function benchLines(d, saved, room) {
  return indoorPaths(d, saved, room).filter((p) => p.kind === "front").map(({ l, shut }) => { const P = l.map(([x, , z]) => [x, z]); return shut ? middle(P) : P; }).map((line) => ({ line: line.map((p) => p.map(r3)), long: longOf(line) })).sort((a, b) => b.long - a.long);
}
/** The line through the middle of an island, from end to end. */
const middle = (P) => { const B = boxOf(P); return [[0, B.deep / 2], [B.long, B.deep / 2]].map(B.at); };

// ---------- one piece of a room ----------
/** The smallest box round an outline, the long side first. at(s, t) gives a point from its corner. */
function boxOf(P) {
  let best = null;
  for (const [a, b] of sides(P)) {
    const L = hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.05) continue; let u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; if (u[0] < -1e-9 || (abs(u[0]) < 1e-9 && u[1] < 0)) u = [-u[0], -u[1]];
    const span = (v) => { const s = P.map((p) => p[0] * v[0] + p[1] * v[1]); return [min(...s), max(...s)]; }; let w = [-u[1], u[0]], U = span(u), W = span(w);
    if (W[1] - W[0] > U[1] - U[0] + 1e-6) [u, w, U, W] = [w, [-w[1], w[0]], W, span([-w[1], w[0]])];
    const long = U[1] - U[0], deep = W[1] - W[0]; if (!best || long * deep < best.long * best.deep - 1e-6) { const [i, j, s0, t0] = [u, w, U[0], W[0]]; best = { long, deep, u: i, at: ([s, t]) => [i[0] * (s0 + s) + j[0] * (t0 + t), i[1] * (s0 + s) + j[1] * (t0 + t)], of: (p) => [p[0] * i[0] + p[1] * i[1] - s0, p[0] * j[0] + p[1] * j[1] - t0] }; }
  }
  return best;
}
const flat = (P) => hull(P.map(([x, z]) => [x, 0, z]));
/** An L is two rooms beside each other, and each gets rows of its own. The cut is the shortest one from an inner corner, so a corridor round a corner is cut across. A chimney in a corner is no reason to cut. */
function pieces(P, depth = 0) {
  const H = flat(P); if (H.length < 3) return []; if (depth > 6 || areaOf(P) > WHOLE * areaOf(H)) return [H];
  const way = Math.sign(area2(P)), n = P.length; let cut = null;
  for (let i = 0; i < n; i++) {
    const a = P[(i + n - 1) % n], p = P[i], b = P[(i + 1) % n], turn = (p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]); if (turn * way > -1e-6) continue;
    for (const from of [a, b]) {
      const L = hypot(p[0] - from[0], p[1] - from[1]), u = [(p[0] - from[0]) / L, (p[1] - from[1]) / L]; let hit = null;
      for (let j = 0; j < n; j++) { if (j === i || (j + 1) % n === i) continue; const c = P[j], e = P[(j + 1) % n], v = [e[0] - c[0], e[1] - c[1]], D = u[0] * v[1] - u[1] * v[0]; if (abs(D) < 1e-9) continue; const t = ((c[0] - p[0]) * v[1] - (c[1] - p[1]) * v[0]) / D, s = ((c[0] - p[0]) * u[1] - (c[1] - p[1]) * u[0]) / D; if (t > 1e-6 && s >= -1e-9 && s <= 1 + 1e-9 && (!hit || t < hit.t)) hit = { t, j }; }
      if (hit && (!cut || hit.t < cut.t - 1e-6)) cut = { t: hit.t, i, j: hit.j, q: [p[0] + u[0] * hit.t, p[1] + u[1] * hit.t] };
    }
  }
  if (!cut) return [H];
  const walk = (i, j) => { const l = []; for (let k = i; ; k = (k + 1) % n) { l.push(P[k]); if (k === j) return l; } }, tidy = (l) => l.filter((p, k) => { const q = l[(k + 1) % l.length]; return hypot(p[0] - q[0], p[1] - q[1]) > 1e-6; });
  const A = tidy([...walk(cut.i, cut.j), cut.q]), B = tidy([cut.q, ...walk((cut.j + 1) % n, cut.i)]).filter((p, k, l) => k === 0 || p !== l[0]); if (A.length < 3 || B.length < 3) return [H];
  return [...pieces(A, depth + 1), ...pieces(B, depth + 1)];
}
/** n shared out after size: whole numbers, and what is left over goes to the largest remainder, of two alike to the one nearest the middle. */
function share(n, sizes) {
  const T = sum(sizes) || 1, w = sizes.map((s) => (s / T) * n), out = w.map((v) => floor(v + 1e-9)), mid = (sizes.length - 1) / 2;
  const order = w.map((v, i) => [v - out[i], i]).sort((a, b) => (abs(a[0] - b[0]) > 1e-6 ? b[0] - a[0] : abs(a[1] - mid) - abs(b[1] - mid)));
  for (let k = 0, left = n - sum(out); k < left; k++) out[order[k % order.length][1]]++; return out;
}
/** n places along a length. Without a measure each has as far to its neighbour as twice to the wall. */
function along(L, n, { gap, edge }, least) {
  if (n < 1) return { at: [], gap: 0, edge: 0 }; if (n === 1) return { at: [L / 2], gap: 0, edge: L / 2 };
  const most = max(0, (L - 2 * least) / (n - 1)), want = gap ?? (edge != null ? (L - 2 * edge) / (n - 1) : L / n), g = clamp(want, 0, most);
  return { at: Array.from({ length: n }, (_, i) => L / 2 + (i - (n - 1) / 2) * g), gap: g, edge: (L - g * (n - 1)) / 2, tight: (gap != null || edge != null) && abs(g - want) > 0.005 };
}
/** The parts of a line across an outline that are inside it, as distances along the line. */
function chords(P, o, u) {
  const s = []; for (const [a, b] of sides(P)) { const f = (p) => (p[1] - o[1]) * u[0] - (p[0] - o[0]) * u[1], i = f(a), j = f(b); if (i > 0 === j > 0) continue; const t = i / (i - j), q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; s.push((q[0] - o[0]) * u[0] + (q[1] - o[1]) * u[1]); }
  s.sort((a, b) => a - b); return s.flatMap((v, i) => (i % 2 ? [[s[i - 1], v]] : []));
}
/** The number of rows that puts them about as far apart both ways. Rows with a different number in them have to win clearly. */
function rowsFor({ long, deep }, n) {
  let best = 1, least = Infinity; for (let r = 1; r <= min(n, ROW_LIMIT.rows[1]); r++) { const w = abs(Math.log((long * r * r) / (n * deep))) + (n % r ? 0.25 : 0); if (w < least - 1e-9) { least = w; best = r; } } return best;
}
function inPiece(H, n, plan, least) {
  const B = boxOf(H), rows = clamp(plan.rows || rowsFor(B, n), 1, n), T = along(B.deep, rows, { gap: plan.rowGap, edge: plan.rowGap == null ? plan.edge : undefined }, least);
  const C = T.at.map((t) => { const o = B.at([0, t]); return { o, c: chords(H, o, B.u)[0] }; }).filter((q) => q.c), counts = share(n, C.map((q) => q.c[1] - q.c[0])), out = [];
  C.forEach(({ o, c }, i) => { const A = along(c[1] - c[0], counts[i], plan, least); for (const s of A.at) out.push({ p: [o[0] + B.u[0] * (c[0] + s), o[1] + B.u[1] * (c[0] + s)], u: B.u, gap: A.gap || B.long / n, edge: A.edge, tight: A.tight || T.tight, own: counts[i] > 1 }); });
  return { out, rows, rowGap: T.gap };
}
/** A line moved to the side that looks into the room. */
function shifted(S, l, off) {
  if (!off) return l;
  const N = l.slice(1).map((q, i) => { const p = l[i], L = hypot(q[0] - p[0], q[1] - p[1]) || 1; return [-(q[1] - p[1]) / L, (q[0] - p[0]) / L]; }), way = sum(l.slice(1).map((q, i) => { const m = [(l[i][0] + q[0]) / 2, (l[i][1] + q[1]) / 2], far = (s) => { const p = [m[0] + N[i][0] * s, m[1] + N[i][1] * s]; return inside(S, p) ? toEdge(S.ring, p) : -toEdge(S.ring, p); }; return (far(0.05) - far(-0.05)) * hypot(q[0] - l[i][0], q[1] - l[i][1]); })) < 0 ? -1 : 1;
  return l.map((p, i) => { const a = N[max(0, i - 1)], b = N[min(N.length - 1, i)], m = 1 + a[0] * b[0] + a[1] * b[1]; return [0, 1].map((k) => p[k] + (way * off * (a[k] + b[k])) / max(m, 0.3)); });
}
/** How far a room reaches from a wall, straight in from its middle. */
const reachIn = (S, [a, b]) => { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], L = hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L]; return max(0, ...chords(S.ring, m, n).filter(([s, t]) => s < 0.05 && t > -0.05).map(([s, t]) => max(-s, t))); };
function onLine(S, n, plan, least) {
  let l = plan.line;
  if (plan.kind === "wall") {
    const off = plan.off ?? min(FROM_WALL, reachIn(S, [l[0], l.at(-1)]) / 2), [a, b] = shifted(S, [l[0], l.at(-1)], off), L = hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    const own = chords(S.ring, a, u).map(([s, t]) => [max(s, -0.01), min(t, L + 0.01)]).sort((p, q) => q[1] - q[0] - p[1] + p[0])[0]; if (own && own[1] - own[0] > 0.1) l = own.map((s) => [a[0] + u[0] * s, a[1] + u[1] * s]); else l = [a, b];   // in a slanted room the row ends where the room does
  } else l = shifted(S, l, plan.off);
  const L = longOf(l), A = along(L, n, plan, least);
  return { rows: 1, rowGap: 0, out: A.at.map((s) => { let i = 1, left = s; for (; i < l.length - 1; i++) { const d = hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); if (left <= d) break; left -= d; } const p = l[i - 1], q = l[i], d = hypot(q[0] - p[0], q[1] - p[1]) || 1, u = [(q[0] - p[0]) / d, (q[1] - p[1]) / d]; return { p: [p[0] + u[0] * left, p[1] + u[1] * left], u, gap: A.gap || L, edge: A.edge, tight: A.tight, own: n > 1 }; }) };
}

// ---------- the places ----------
const turned = (g, [x, z], [mx, mz]) => { const v = (g * PI) / 180, c = cos(v), s = sin(v), a = x - mx, b = z - mz; return [mx + a * c + b * s, mz - a * s + b * c]; };   // the same way round as aimDir
const mean = (l) => [0, 1].map((k) => sum(l.map((p) => p[k])) / (l.length || 1));
/** The nearest place where it can hang: first along its row, then to the side, at most half the way to its neighbour. */
function nudge(S, q, taken, size) {
  const free = (p) => allowed(S, p, size) && taken.every((t) => hypot(t[0] - p[0], t[1] - p[1]) > APART); if (free(q.p)) return q.p;
  const far = max(0.3, min(q.gap / 2, 1)), w = [-q.u[1], q.u[0]];
  for (const v of [q.u, w]) for (let k = 1; k <= ceil(far / 0.05); k++) for (const e of [1, -1]) { const p = [q.p[0] + v[0] * e * k * 0.05, q.p[1] + v[1] * e * k * 0.05]; if (free(p)) return p; }
  for (let k = 1; k <= ceil(far / 0.05); k++) for (let a = 0; a < 16; a++) { const p = [q.p[0] + cos((a * PI) / 8) * k * 0.05, q.p[1] + sin((a * PI) / 8) * k * 0.05]; if (free(p)) return p; }
  return null;
}
/** The places. motion: how the whole row has been moved, { by: [x, z], turn, about: [x, z] }. from: the room the row was laid in, when it has been moved to another one. plain: where they would hang if it had not been moved, for each one in at. skipped: so many had no place. */
export function lay(S, plan, { motion, from = S, size = SIZE } = {}) {
  const n = clamp(round(plan.count) || 1, ...ROW_LIMIT.count), least = size / 2 + CLEAR; let G;
  if (plan.kind === "room") {
    const P = pieces(from.ring), counts = share(n, P.map(areaOf)), all = P.map((H, i) => (counts[i] ? inPiece(H, counts[i], plan, least) : { out: [], rows: 0, rowGap: 0 }));
    G = { out: all.flatMap((a) => a.out), rows: max(...all.map((a) => a.rows)), rowGap: max(...all.map((a) => a.rowGap)) };
  } else G = onLine(from, n, plan, least);
  const mid = motion?.about || mean(G.out.map((q) => q.p)), g = motion?.turn || 0, by = motion?.by || [0, 0], at = [], plain = [];
  for (const q of G.out) { const p = turned(g, q.p, mid), u = turned(g, q.u, [0, 0]), to = nudge(S, { ...q, p: [p[0] + by[0], p[1] + by[1]], u }, at, size); if (to) { at.push(to.map(r3)); plain.push(q.p.map(r3)); } }
  const gaps = G.out.filter((q) => q.own).map((q) => q.gap);
  return { at, plain, rows: G.rows, rowGap: r3(G.rowGap), gap: gaps.length ? r3(min(...gaps)) : 0, edge: G.out.length ? r3(min(...G.out.map((q) => q.edge))) : 0, tight: G.out.some((q) => q.tight), skipped: n - at.length };
}
/** After a move by hand: each place that ended up in a wall, outside the room or in a roof window goes to the nearest one where a spotlight can hang. Null when one of them has none near. */
export function settled(S, points, size = SIZE) {
  const out = []; if (!S) return null;
  for (const p of points) { const to = allowed(S, p, size - 0.02) ? p : nudge(S, { p, u: [1, 0], gap: 1 }, out, size); if (!to) return null; out.push(to.map(r3)); }
  return out;
}
/** How many, from the size: about 1.3 m between them in a room, 0.6 m over a worktop where somebody works. It is a rule of thumb and nobody has measured the light: say that it is a suggestion. */
export function suggest(S, plan) {
  const most = ROW_LIMIT.count[1], line = (L, s) => ({ count: clamp(round(L / s), 1, most), rows: 1, guess: true });
  if (plan.kind === "bench") return line(longOf(plan.line), 0.6); if (plan.kind === "wall") return line(longOf(plan.line), 1.3);
  const all = pieces(S.ring).map(boxOf).map((B) => { const rows = max(1, round(B.deep / 1.5)); return { rows, count: max(1, round(B.long / 1.3)) * rows }; });
  return { count: clamp(sum(all.map((a) => a.count)), 1, most), rows: max(...all.map((a) => a.rows)), guess: true };
}

// ---------- the row as saved items ----------
const CHOICE = ["kind", "room", "line", "rows", "gap", "rowGap", "edge", "off"], pick = (r) => Object.fromEntries(CHOICE.filter((k) => r[k] !== undefined && r[k] !== null).map((k) => [k, r[k]]));
const copy = (v) => JSON.parse(JSON.stringify(v));
/** The lamps of the row that id belongs to, in order. A lamp outside a row: []. */
export function rowOf(layer, id) { const r = layer[id] && layer[id].row; return r ? Object.keys(layer).filter((k) => layer[k].row && layer[k].row.id === r.id).sort((a, b) => layer[a].row.nr - layer[b].row.nr) : []; }
/** What was chosen for a row, with the number it has now. */
export const planOf = (layer, ids) => ({ ...pick(layer[ids[0]].row), count: ids.length });
/** How the whole row has been moved since it was laid. */
export function motionOf(layer, ids) {
  const turn = layer[ids[0]].aimDir || 0, M = ids.map((k) => layer[k]), a = mean(M.map((f) => f.row.p)), b = mean(M.map((f) => [f.x, f.z])), by = [b[0] - a[0], b[1] - a[1]], still = hypot(...by) < 0.02;
  return { turn, about: a, by: still ? [0, 0] : by, moved: !still || !!turn };
}
const lampFor = (r) => (r.link === "one" ? r.one : r.own ?? r.one) || "";
/** The item with the lamp that its row says. */
function linked(f) { const e = lampFor(f.row); if (e) f.ent = e; else delete f.ent; return f; }
/** A new row. item: a spotlight without a place. names: (nr) => its name. yAt: ([x, z]) => the floor. Gives { poster, laid }, poster: { id: item }. */
export function firstRow(S, plan, { item, newId, rowId, names, yAt }) {
  const laid = lay(S, plan, { size: item.m[0] / 100 }), poster = {}, one = item.ent, base = copy(item); delete base.ent;
  laid.at.forEach((p, nr) => { poster[newId()] = linked({ ...copy(base), nameLabel: names(nr), x: p[0], z: p[1], y: r3(yAt(p)), aimDir: 0, row: { id: rowId, nr, ...pick(plan), ...(plan.kind === "room" ? { room: S.id } : {}), p: laid.plain[nr], link: "one", ...(one ? { one } : {}) } }); });
  return { poster, laid };
}
/** The same row with another number, other rows or other measures, in one step. It stays where it has been moved and turned to. Each lamp goes to the nearest new place, so that a spotlight with a lamp of its own is still over the same spot.
    keep: the lamp that is held, which is never the one that is taken away. Gives { poster, before, laid }: null takes a lamp away, or was not there before. */
export function again(S, layer, ids, plan, { newId, names, yAt, from = S, keep }) {
  const M = ids.map((k) => layer[k]), old = motionOf(layer, ids), other = plan.kind === "room" && plan.room !== S.id;
  const same = plan.kind === M[0].row.kind && JSON.stringify(plan.line) === JSON.stringify(M[0].row.line), next = other ? { ...plan, room: S.id } : plan;   // it has been moved to another room: there it is laid in the middle, as it is turned
  const motion = !same || (other && plan.kind === "room") ? { turn: 0, by: [0, 0] } : old, laid = lay(S, next, { motion, from: same ? from : S, size: M[0].m[0] / 100 }), poster = {}, before = {}, place = new Map(), pairs = [];
  if (!laid.at.length) return { poster, before, laid };
  M.forEach((f, i) => laid.at.forEach((p, j) => pairs.push([hypot(f.x - p[0], f.z - p[1]), i, j]))); const held = ids.indexOf(keep); pairs.sort((a, b) => (b[1] === held) - (a[1] === held) || a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
  for (const [, i, j] of pairs) if (![...place.values()].includes(i) && !place.has(j)) place.set(j, i);
  const first = M[0].row, used = new Set();
  laid.at.forEach((p, nr) => {
    const i = place.get(nr), id = i === undefined ? newId() : ids[i], f = copy(i === undefined ? M[0] : M[i]), row = { id: first.id, nr, ...pick(next), p: laid.plain[nr], link: f.row.link, ...(f.row.one ? { one: f.row.one } : {}), ...(i !== undefined && f.row.own !== undefined ? { own: f.row.own } : {}) };
    if (i === undefined) f.nameLabel = names(nr); else used.add(id); before[id] = i === undefined ? null : copy(layer[id]); poster[id] = linked({ ...f, x: p[0], z: p[1], y: r3(yAt(p)), aimDir: motion.turn, row });
  });
  for (const id of ids) if (!used.has(id)) { poster[id] = null; before[id] = copy(layer[id]); }
  return { poster, before, laid };
}
/** One spotlight out of its row. It hangs where it is and keeps its lamp; the others are the row. */
export function loosen(layer, id) {
  const ids = rowOf(layer, id), poster = {}, before = {}; if (!ids.length) return { poster, before };
  const put = (k, f) => { before[k] = copy(layer[k]); poster[k] = f; }, f = copy(layer[id]); delete f.row; put(id, f);
  ids.filter((k) => k !== id).forEach((k, nr) => { if (layer[k].row.nr !== nr) put(k, { ...copy(layer[k]), row: { ...copy(layer[k].row), nr } }); });
  return { poster, before };
}
/** Which lamps they are. how: { link: "one" | "each", one, own: { id: lamp } }; what is left out stays as it was, "" is no lamp. Both answers are kept, so going there and back changes nothing. */
export function link(layer, ids, how) {
  const poster = {}, before = {};
  for (const id of ids) {
    const f = copy(layer[id]), r = f.row; if (how.link) r.link = how.link;
    if (how.one !== undefined) { if (how.one) r.one = how.one; else delete r.one; } if (how.own && how.own[id] !== undefined) r.own = how.own[id];
    before[id] = copy(layer[id]); poster[id] = linked(f);
  }
  return { poster, before };
}
/** A lamp has been chosen or taken away on a spotlight itself: the row has to say the same. The other lamps of a row with one lamp follow. */
export const follow = (layer, ids, id, ent) => link(layer, ids, layer[id].row.link === "one" ? { one: ent || "" } : { own: { [id]: ent || "" } });
/** Copies of a row, or a block with one in it: they are a row of their own, with its middle where they hang now. poster: { id: item }. */
export function asOwn(poster, newRow) {
  const ids = new Map(), known = Object.values(poster).filter((f) => f && f.row); for (const f of known) if (!ids.has(f.row.id)) ids.set(f.row.id, newRow());
  for (const f of known) f.row.id = ids.get(f.row.id); return poster;
}
/** The room a row hangs in now: that of its middle, else the one it was laid in. */
export function roomOfRow(d, layer, ids) { const M = ids.map((k) => layer[k]), [x, z] = mean(M.map((f) => [f.x, f.z])), y = M[0].y; return roomAt(d.room, x, z, { y: y + LEVEL }) || roomAt(d.room, M[0].x, M[0].z, { y: y + LEVEL }) || (d.room || []).find((r) => r.id === M[0].row.room) || null; }
/** The room a row hangs in, and the one that its wall or worktop is in: { room, S, from }. */
export function placeOf(d, layer, ids) {
  const room = roomOfRow(d, layer, ids), S = shapeOf(d, room), l = layer[ids[0]].row.line; if (!S || !l) return { room, S, from: S };
  const m = [0, 1].map((k) => (l[0][k] + l[1][k]) / 2), on = (q) => q && (inside(q, m) || toEdge(q.ring, m) < 0.03); if (on(S)) return { room, S, from: S };
  return { room, S, from: (d.room || []).filter((r) => abs((r.y || 0) - S.y) < LEVEL).map((r) => shapeOf(d, r)).find(on) || S };
}
export { IN_ROWS, ROW_LIMIT };
