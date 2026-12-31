/* A wall whose top leans between two heights: wall.tops = [the height at a, the height at b], in metres over the floor of its storey. The ceiling of the rooms beside it follows, and with it the other walls round them.
   Where three walls meet the ceiling is as high as the highest of them. This module only counts, in the measures of the drawing; the house is built with it in top-build.js, and the drawing tool draws with it too.
   It counts only where nothing else says how high a wall goes: not under a roof that slopes, and not under another floor. The field is kept then, and why() says it. */
import { bodyOf, inside, triangles } from "./planbuild.js";
import { openAbove } from "./over-rooms.js";
import { bodyIn, ceilingOf } from "./storey-heights.js";
import { SLOPING } from "./roof-form.js";

const { abs, hypot, max, min, round, sign } = Math, NEAR = 0.1, EVEN = 0.005, UNDER = 0.05, HAIR = 0.01, MOST = 60;
export const TOPS = [0.5, 8];   // metres: the lowest and the highest end of a wall
export const topsFrom = (v) => { const n = Array.isArray(v) && v.length === 2 ? v.map((x) => (x == null || x === "" || typeof x === "boolean" ? NaN : Number(x))) : []; return n.length && n.every(Number.isFinite) ? n.map((x) => round(min(TOPS[1], max(TOPS[0], x)) * 1000) / 1000) : null; };
export const hasTops = (plan) => plan.wallList.some((w) => w.tops);
const level = (x) => x.storey || 0, size = (w) => hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) || 1e-9, way = (w) => { const L = size(w); return [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L]; };
const along = (w, u, q) => (q[0] - w.a[0]) * u[0] + (q[1] - w.a[1]) * u[1], off = (w, u, q) => (q[1] - w.a[1]) * u[0] - (q[0] - w.a[0]) * u[1];
const peakOf = (plan, k) => max(0, ...plan.wallList.filter((w) => bodyOf(plan, w) === k).map(level));
/** The shape of the roof over a building, also in a drawing that somebody is working on: there the roof of the house itself lies on the drawing. */
export const roofIn = (plan, k) => (k === (plan.bodyList || [])[0] ? { ...k.roof, form: plan.roof ?? k.roof?.form, slope: plan.roofPitch ?? k.roof?.slope, ridge: plan.ridge ?? k.roof?.ridge } : k.roof || {});

/** The plane through three points [x, y, z] as a function of x and z. */
function plane([a, b, c]) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], D = u[0] * v[2] - u[2] * v[0], p = (u[1] * v[2] - u[2] * v[1]) / D, q = (u[0] * v[1] - u[1] * v[0]) / D;
  return Object.assign((x, z) => a[1] + p * (x - a[0]) + q * (z - a[2]), { p, q });
}
const flat = (h) => Object.assign(() => h, { p: 0, q: 0 });
/** The triangles of a ring with a height at each corner, as [i, j, k]: turned so that the ceiling is as high as it can be between its corners, as over a ridge. */
function folded(V, H) {
  const T = triangles(V), tri = []; for (let i = 0; i < T.length; i += 3) tri.push(T.slice(i, i + 3));
  const turn = (a, b, c) => (V[b][0] - V[a][0]) * (V[c][1] - V[a][1]) - (V[b][1] - V[a][1]) * (V[c][0] - V[a][0]), way = sign(V.reduce((s, a, i) => { const b = V[(i + 1) % V.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) || 1, thin = (t) => abs(turn(...t)) < 1e-6;
  for (let n = 0, any = true; any && n < 400; n++) {
    any = false; const at = new Map(); tri.forEach((t, i) => t.forEach((a, k) => { const b = t[(k + 1) % 3], key = [min(a, b), max(a, b)].join(); at.set(key, [...(at.get(key) || []), [i, t[(k + 2) % 3]]]); }));
    for (const [key, l] of at) {
      if (l.length !== 2) continue; const [i, j] = key.split(",").map(Number), [[s, k], [t, m]] = l, dull = thin(tri[s]) || thin(tri[t]); if (k === m) continue;
      const A = turn(k, m, i), B = turn(k, m, j); if (A * B > -1e-12) continue;   // the four corners are no convex shape
      const f = A / (A - B), C = turn(i, j, k), D = turn(i, j, m); if (C * D > -1e-12 && !dull) continue; const g = abs(C - D) < 1e-12 ? 0.5 : C / (C - D), now = H[i] + (H[j] - H[i]) * f, then = H[k] + (H[m] - H[k]) * g;
      const next = [[k, m, i], [m, k, j]].map((q) => (turn(...q) * way < 0 ? [q[0], q[2], q[1]] : q)); if (next.some(thin) || !(dull || then > now + 1e-6)) continue;
      tri[s] = next[0]; tri[t] = next[1]; any = true; break;
    }
  }
  return tri.filter((t) => !thin(t));
}
/** The highest that a ceiling over some points can be at x, z, stretched between them: null outside them. P: [[x, z, height]]. */
function stretched(P, x, z) {
  let best = null; const put = (h) => { if (best == null || h > best) best = h; };
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
    const a = P[i], b = P[j], v = [b[0] - a[0], b[1] - a[1]], L = hypot(...v); if (L < 1e-6) continue; const s = ((x - a[0]) * v[0] + (z - a[1]) * v[1]) / (L * L); if (s > -1e-6 && s < 1 + 1e-6 && abs((x - a[0]) * v[1] - (z - a[1]) * v[0]) / L < NEAR) put(a[2] + (b[2] - a[2]) * s);
    for (let k = j + 1; k < P.length; k++) { const c = P[k], D = v[0] * (c[1] - a[1]) - v[1] * (c[0] - a[0]); if (abs(D) < 1e-6) continue; const q = ((x - a[0]) * (c[1] - a[1]) - (z - a[1]) * (c[0] - a[0])) / D, r = (v[0] * (z - a[1]) - v[1] * (x - a[0])) / D; if (q > -1e-6 && r > -1e-6 && q + r < 1 + 1e-6) put(a[2] + (b[2] - a[2]) * q + (c[2] - a[2]) * r); }
  }
  return best;
}

const kept = new WeakMap();
/** The same as leanOf() for a drawing that is asked many times: worked out again when something in it that counts has changed. */
export function leanIn(plan) {
  if (!hasTops(plan)) return null; const key = JSON.stringify([plan.wallList.map((w) => [w.id, w.a, w.b, w.t, w.storey, w.body, w.tops, w.arc, w.side]), plan.room.map((r) => [r.id, r.p, r.storey, r.body, r.type, r.ceilHeight, r.floor]), plan.bodyList, plan.ceilHeight, plan.storeys, plan.roof, plan.building]), old = kept.get(plan);
  if (old?.key === key) return old.lean; const lean = leanOf(plan); kept.set(plan, { key, lean }); return lean;
}
/** What the walls with two heights do to a drawing, or null when none has them. snap: where a corner is built, when that is not where it is drawn.
 *  why(w): why the heights of a wall do not count, or "": "roof", "floor", "round", "open". rooms: by id, { r, V, H, tri, planes, low, high, at(x, z) } for each room whose ceiling follows. cells(w): how the top of a wall goes, or null for a level one. */
export function leanOf(plan, snap = (q) => q) {
  if (!hasTops(plan)) return null;
  const free = new Map(), K = new Map(), info = (k) => { if (!K.has(k)) K.set(k, { peak: peakOf(plan, k), roof: roofIn(plan, k) }); return K.get(k); }, reasons = new Map();
  /** Nothing is built over any part of the room. */
  const open = (r) => { if (!free.has(r)) { const covered = [], up = openAbove(plan, r, covered); free.set(r, !covered.length && up.length === 1 && up[0].storey === level(r)); } return free.get(r); };
  const beside = (w, k) => { const u = way(w), L = size(w), d = w.t / 2 + 0.15, S = [1, -1].map((s) => { const at = [0.1, 0.3, 0.5, 0.7, 0.9].map((t) => [w.a[0] + u[0] * L * t - u[1] * d * s, w.a[1] + u[1] * L * t + u[0] * d * s]); return plan.room.filter((r) => level(r) === level(w) && r.type !== "balcony" && bodyOf(plan, r) === k && at.some((q) => inside(q, r.p))); }); return S; };
  const why = (w) => {
    if (!w.tops) return ""; if (reasons.has(w.id)) return reasons.get(w.id); const k = bodyOf(plan, w), { peak, roof } = info(k); let out = "";
    if (k?.open) out = "open"; else if (w.arc || w.of) out = "round"; else if (level(w) >= peak && (SLOPING.includes(roof.form) || roof.panels) && plan.building?.type !== "apartment") out = "roof";
    else if (beside(w, k).flat().some((r) => !open(r))) out = "floor";
    else { const u = way(w), L = size(w); if (plan.wallList.some((v) => level(v) === level(w) + 1 && bodyOf(plan, v) === k && [v.a, v.b].every((q) => abs(off(w, u, q)) < 0.06) && min(L, max(along(w, u, v.a), along(w, u, v.b))) - max(0, min(along(w, u, v.a), along(w, u, v.b))) > NEAR)) out = "floor"; }
    reasons.set(w.id, out); return out;
  };
  const usual = (r) => (r.floor || 0) + (r.ceilHeight ?? ceilingOf(bodyIn(plan, r), level(r))), line = (w, s) => w.tops[0] + (w.tops[1] - w.tops[0]) * min(1, max(0, s / size(w)));
  const active = plan.wallList.filter((w) => w.tops && !why(w)).map((w) => { const k = bodyOf(plan, w), S = beside(w, k), n = S.filter((l) => l.length).length; return { w, k, u: way(w), L: size(w), rooms: S.flat(), out: n === 1, none: !n }; });
  const rooms = new Map();
  for (const r of plan.room) {
    if (r.type === "balcony" || !open(r)) continue; const k = bodyOf(plan, r), low = usual(r), mine = active.filter((q) => q.k === k && level(q.w) === level(r) && !q.none && (q.out || max(...q.w.tops) > low + EVEN)); if (!mine.length) continue;
    const near = ({ w, u, L }, q, more = 0) => { const s = along(w, u, q); return abs(off(w, u, q)) < w.t / 2 + NEAR && s > -w.t / 2 - NEAR + more && s < L + w.t / 2 + NEAR - more ? s : null; };
    // a corner of the room where a wall begins or ends beside one of its sides, as under a ridge
    const V = r.p.flatMap((a, i) => { const b = r.p[(i + 1) % r.p.length], l = hypot(b[0] - a[0], b[1] - a[1]) || 1e-9, v = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], at = [];
      for (const { w, u } of mine) if (abs(u[0] * v[1] - u[1] * v[0]) < 0.02) for (const e of [w.a, w.b]) { const s = (e[0] - a[0]) * v[0] + (e[1] - a[1]) * v[1]; if (abs((e[1] - a[1]) * v[0] - (e[0] - a[0]) * v[1]) < w.t / 2 + NEAR && s > w.t / 2 + NEAR && s < l - w.t / 2 - NEAR && !at.some((x) => abs(x - s) < 0.02)) at.push(s); }
      return [a, ...at.sort((x, y) => x - y).map((s) => [a[0] + v[0] * s, a[1] + v[1] * s])]; }).map(snap);
    const own = V.map((q) => mine.reduce((h, x) => { const s = near(x, q); return s == null ? h : max(h ?? -1, line(x.w, s)); }, null));
    const touched = V.some((q, i) => { const b = V[(i + 1) % V.length]; return mine.some((x) => abs(x.u[0] * (b[1] - q[1]) - x.u[1] * (b[0] - q[0])) < 0.02 * hypot(b[0] - q[0], b[1] - q[1]) && near(x, q) != null && near(x, b) != null && min(x.L, max(near(x, q), near(x, b))) - max(0, min(near(x, q), near(x, b))) > NEAR); });
    const P = mine.flatMap(({ w }) => [[...w.a, w.tops[0]], [...w.b, w.tops[1]]]), H = own.map((h, i) => h ?? (P.length <= MOST ? stretched(P, ...V[i]) : null));
    if (!touched && (r.ceilHeight != null || H.some((h) => h == null))) continue;
    const at = H.map((h) => h ?? low); if (at.every((h) => abs(h - low) < EVEN / 5)) continue;
    const tri = folded(V, at), planes = tri.map((t) => plane(t.map((i) => [V[i][0], at[i], V[i][1]]))); if (!tri.length) continue;
    const over = (x, z) => { let h = null, far = Infinity; tri.forEach((t, i) => { const T = t.map((j) => V[j]); if (inside([x, z], T)) { h = max(h ?? -Infinity, planes[i](x, z)); far = 0; } else if (far > 0) { const c = [0, 1].map((e) => (T[0][e] + T[1][e] + T[2][e]) / 3), d = hypot(c[0] - x, c[1] - z); if (d < far) { far = d; h = planes[i](x, z); } } }); return h; };
    rooms.set(r.id, { r, V, H: at, tri, planes, low: min(...at), high: max(...at), at: over });   // at: the highest where two parts of the ceiling meet
  }
  const done = new Map();
  /** The top of a wall in pieces along it: [{ s0, s1, side, planes }], in order. side: 1 or -1 when it is only the half of the wall on that side of a to b, 0 for all of its thickness. planes: the top is under all of them. */
  const cells = (w) => {
    if (done.has(w.id)) return done.get(w.id); done.set(w.id, null); const k = bodyOf(plan, w), mine = active.find((q) => q.w === w || q.w.id === w.id), u = way(w), L = size(w); if (k?.open || w.arc || w.of) return null;
    const runs = [], any = plan.room.filter((r) => level(r) === level(w) && r.type !== "balcony" && bodyOf(plan, r) === k);
    for (const r of any) {
      const f = rooms.get(r.id), V = f ? f.V : r.p, turn = sign(V.reduce((s, a, i) => { const b = V[(i + 1) % V.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) || 1;
      V.forEach((a, i) => { const j = (i + 1) % V.length, b = V[j], l = hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.02 || [a, b].some((q) => abs(off(w, u, q)) > w.t / 2 + NEAR)) return;
        const s = [along(w, u, a), along(w, u, b)], s0 = max(0, min(...s)), s1 = min(L, max(...s)); if (s1 - s0 < 0.02) return;
        const n = f ? f.tri.findIndex((t) => t.some((x, q) => (x === i && t[(q + 1) % 3] === j) || (x === j && t[(q + 1) % 3] === i))) : -1; if (f && n < 0) return;
        runs.push({ s0, s1, side: sign(s[1] - s[0]) * turn, plane: f ? f.planes[n] : flat(usual(r)), follows: !!f, f }); });
    }
    const leaning = runs.some((q) => q.follows); if (!leaning && !mine) return null;
    const self = mine ? Object.assign((x, z) => line({ ...w, tops: w.tops }, 0) + (w.tops[1] - w.tops[0]) * along(w, u, [x, z]) / L, { p: (w.tops[1] - w.tops[0]) / L * u[0], q: (w.tops[1] - w.tops[0]) / L * u[1] }) : null;
    const middle = (s) => [w.a[0] + u[0] * s, w.a[1] + u[1] * s], marks = [0, L, ...runs.flatMap((q) => [q.s0, q.s1])].sort((a, b) => a - b).filter((s, i, l) => !i || s - l[i - 1] > 0.02); let out = [];
    for (let i = 0; i + 1 < marks.length; i++) {
      const [s0, s1] = [marks[i], marks[i + 1]], m = (s0 + s1) / 2, h = (q) => q.plane(...middle(m)), on = (side) => runs.filter((q) => q.side === side && q.s0 < m && q.s1 > m).sort((a, b) => h(b) - h(a))[0], [l, r] = [on(1), on(-1)]; if (!l && !r) continue;
      const same = l && r && abs(h(l) - h(r)) < EVEN && [s0, s1].every((s) => abs(l.plane(...middle(s)) - r.plane(...middle(s))) < 2 * EVEN), more = self && mine && !mine.out ? [self] : [];
      const by = !r || (l && h(l) >= h(r)) ? l : r;
      if (same && (hypot(l.plane.p - r.plane.p, l.plane.q - r.plane.q) > 1e-6 || max(l.f?.tri.length || 0, r.f?.tri.length || 0) > 1)) out.push({ s0, s1, side: 1, planes: [l.plane, ...more], more, lid: l.f, by: 1 }, { s0, s1, side: -1, planes: [r.plane, ...more], more, lid: r.f, by: -1 });
      else out.push({ s0, s1, side: 0, planes: [by.plane, ...more], more, lid: by.f, by: by.side });
    }
    if (!out.length) { if (!self) return null; out = [{ s0: 0, s1: L, side: 0, planes: [self] }]; }
    // what no room stands beside goes on as the piece next to it, and so do the ends, out over the corners
    const S = [...new Set(out.map((c) => c.s0))]; for (const [i, s] of S.entries()) for (const c of out) if (c.s0 === s || c.from === s) { c.from = s; if (!i) c.s0 = -Infinity; }
    for (const c of out) { const next = S[S.indexOf(c.from) + 1]; if (next == null) c.s1 = Infinity; else if (next - c.s1 > 1e-9) { const m = (c.s1 + next) / 2; c.s1 = m; for (const d of out) if (d.from === next) d.s0 = m; } }
    done.set(w.id, out); return out;
  };
  /** How high a piece of a wall reaches at a point, o to the left of its middle: under the very part of the ceiling that lies over it, which near a corner is another one than along its side. */
  const reach = (c, q, o) => min(...(c.lid && o && sign(o) === c.by && inside(q, c.lid.V) ? [c.lid.at(...q), ...c.more.map((f) => f(...q))] : c.planes.map((f) => f(...q))));
  /** How high a wall reaches at s along it, in its middle, or null for a level wall. o: so far to the left of its middle. */
  const top = (w, s, o = 0) => { const c = cells(w); if (!c) return null; const u = way(w), q = [w.a[0] + u[0] * s - u[1] * o, w.a[1] + u[1] * s + u[0] * o], l = c.filter((x) => s >= x.s0 - 1e-9 && s <= x.s1 + 1e-9 && (!x.side || !o || x.side === sign(o))); return l.length ? min(...l.map((x) => reach(x, q, o))) : null; };
  /** The places along a wall where its top bends. */
  const bends = (w) => [...new Set((cells(w) || []).map((c) => c.s0))].filter((s) => s > 0 && s < size(w)).sort((a, b) => a - b);
  /** How high a door or a window may go from s0 to s1, over the floor of the storey, or null for a level wall. */
  const room = (w, s0, s1) => { if (!cells(w)) return null; const S = [s0, s1, ...bends(w).filter((s) => s > s0 && s < s1)], h = w.t / 2; return min(...S.map((s) => min(top(w, s) - UNDER, top(w, s, h) - HAIR, top(w, s, -h) - HAIR))); };
  /** The highest point of any wall of a building and a storey whose top leans, with its ends and its thickness. */
  const most = (k, s) => { let m = null; for (const w of plan.wallList) if (level(w) === s && bodyOf(plan, w) === k) { const c = cells(w); if (!c) continue; const u = way(w), L = size(w); for (const x of c) for (const e of [max(x.s0, -w.t), min(x.s1, L + w.t)]) for (const o of [-w.t / 2, w.t / 2]) m = max(m ?? 0, min(...x.planes.map((f) => f(w.a[0] + u[0] * e - u[1] * o, w.a[1] + u[1] * e + u[0] * o)))); } return m; };
  return { why, rooms, cells, top, bends, room, most, active: new Set(active.map((q) => q.w.id)) };
}
