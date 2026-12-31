/* A house with round walls, for those who build it. roundView(plan) is the drawing with every round wall as straight pieces (straightPlan in round-wall.js), and with what the pieces need so that the wall is one wall:
     w.cut   [at a, at b]: the end of the wall is cut askew, [c0, c1]: it goes c0 + c1 · out metres further along itself, out metres to the side of its normal [-uy, ux]. null: the end is as in any other house (wallEnds).
             Two pieces are cut in the plane between them, so they meet without a gap, a step or an overlap. So are the ends of a round wall, and a wall that meets it on the way ends in its middle.
     w.of, w.from, w.long   the round wall a piece belongs to, where it begins along it and how long all of it is; w.wide: how long the piece is, w.last: the one at b
     plan.round   { place: what planMode() says of the drawing itself, so that the house stands where everything else thinks it does, arcs: the round walls, and bays() and outside() for the roof }
   askew() reads the cut. joinRound(d, plan) makes one object of the pieces of each wall when the house is built. A drawing without round walls never comes here. */
import { planMode } from "./planbuild.js";
import { straightPlan } from "./round-wall.js";
import { arcOf, curveOf, nearest } from "./wall-arc.js";
import { outerSide } from "./planbuild-materials.js";

const { abs, atan2, cos, hypot, max, min, sin, tan, PI } = Math, NEAR = 0.02, STEEP = 0.3, BACK = 150 * PI / 180;
const level = (w) => w.storey || 0, far = (p, q) => hypot(q[0] - p[0], q[1] - p[1]), x2 = (p, q) => p[0] * q[1] - p[1] * q[0], dot = (p, q) => p[0] * q[0] + p[1] * q[1];
const dir = (w) => { const L = far(w.a, w.b) || 1; return [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L]; };

/** How askew two ends that meet are cut. go: the way one goes to the corner, on: the way the other goes from it, h: half their thickness. Gives c1 of both, or null when they fold back on each other. */
function corner(go, on, h1, h2) {
  const v = atan2(x2(go, on), dot(go, on)); if (abs(v) > BACK) return null;
  if (abs(h1 - h2) < 1e-6 || abs(sin(v)) < STEEP) return [-tan(v / 2), tan(v / 2)];   // of unlike thickness but nearly in a line: the same plane, and the thicker one shows its end
  return [-(h2 - h1 * cos(v)) / (h1 * sin(v)), (h1 - h2 * cos(v)) / (h2 * sin(v))];
}
/** The cut of a wall in the direction u whose end is at p, so that it ends on the line through q in the direction along. */
const onto = (u, p, q, along) => { const D = x2(u, along); return abs(D) < STEEP ? null : [x2([q[0] - p[0], q[1] - p[1]], along) / D, x2(along, [-u[1], u[0]]) / D]; };

export function roundView(drawn) {
  if (drawn.round || !drawn.wallList.some(arcOf)) return drawn;
  const s = straightPlan(drawn), arcs = drawn.wallList.filter(arcOf), W = s.wallList.map((w) => ({ ...w, cut: [null, null] })), by = new Map(arcs.map((w) => [w.id, W.filter((v) => v.of === w.id)]));
  for (const w of arcs) by.get(w.id).forEach((v, i, l) => { v.long = curveOf(w).length; v.wide = far(v.a, v.b); if (i === l.length - 1) v.last = true; });
  const U = new Map(W.map((w) => [w, dir(w)])), end = (w, i) => (i ? w.b : w.a), away = (w, i) => { const u = U.get(w); return i ? [-u[0], -u[1]] : u; }, join = (w, i, v, j) => {
    if (!w.glass !== !v.glass) return;   // beside a wall of glass there is nothing to fill the corner but the other wall: it goes on past it as in any other house
    const back = away(w, i), c = corner([-back[0], -back[1]], away(v, j), w.t / 2, v.t / 2); if (c) { w.cut[i] = [0, c[0]]; v.cut[j] = [0, c[1]]; }
  };
  for (const l of by.values()) for (let i = 1; i < l.length; i++) join(l[i - 1], 1, l[i], 0);
  const inner = new Map(), isOuter = (w) => { const l = by.get(w.of) || [w], o = l[0]; if (!inner.has(o)) inner.set(o, w.side === "outdoor" || l.some((q) => outerSide(q, s.room) !== 0)); return inner.get(o); }, done = (w, i) => !!w.cut[i];
  /** The wall that goes past a point, and which way it goes there; the end of a wall is not past it. */
  const past = (w, p) => {
    for (const v of W) {
      if (v === w || level(v) !== level(w) || (w.of && v.of === w.of)) continue; const u = U.get(v), L = far(v.a, v.b), q = [p[0] - v.a[0], p[1] - v.a[1]], t = dot(q, u); if (abs(x2(u, q)) > NEAR || t < -NEAR || t > L + NEAR) continue;
      const i = t < NEAR ? 0 : t > L - NEAR ? 1 : -1; if (i < 0) return { v, at: v.a, u }; if (!v.of) continue;
      const l = by.get(v.of), next = l[l.indexOf(v) + (i ? 1 : -1)]; if (!next) continue; const n = U.get(next); return { v, at: end(v, i), u: [u[0] + n[0], u[1] + n[1]] };
    }
    return null;
  };
  // the ends of the round walls: first where they meet the end of another wall, then where they meet the side of one
  for (const l of by.values()) for (const [w, i] of [[l[0], 0], [l.at(-1), 1]]) {
    if (done(w, i)) continue; const p = end(w, i), across = past(w, p); if (across) { w.cut[i] = onto(U.get(w), p, across.at, across.u); continue; }
    const here = W.flatMap((v) => (v === w || level(v) !== level(w) ? [] : [0, 1].filter((j) => far(end(v, j), p) < NEAR && !done(v, j)).map((j) => [v, j])));
    const line = here.flatMap((x, k) => here.slice(k + 1).filter((y) => dot(away(...x), away(...y)) < -0.999)); if (here.length > 1 && line.length) { w.cut[i] = onto(U.get(w), p, p, U.get(here.find(([v]) => line.some(([q]) => q === v))[0])); continue; }
    const mates = here.length > 1 ? here.filter(([v]) => isOuter(v) === isOuter(w)) : here; if (mates.length !== 1) continue;
    join(w, i, ...mates[0]); if (done(w, i)) for (const [v, j] of here) if (!done(v, j)) v.cut[j] = [0, 0];   // a wall inside the house that ends in the same corner
  }
  // the straight walls that end on the way along a round one
  for (const w of W) if (!w.of) for (const i of [0, 1]) if (!done(w, i)) { const x = past(w, end(w, i)); if (x?.v.of) w.cut[i] = onto(U.get(w), end(w, i), x.at, x.u); }
  // a door or a window that stands so near the corner that the cut would go into it: then the corner is as in any other house
  for (const w of W) for (const i of [0, 1]) if (w.cut[i]) {
    const L = far(w.a, w.b), into = max(...[-1, 1].map((e) => (i ? -1 : 1) * (w.cut[i][0] + w.cut[i][1] * e * w.t / 2))), hole = min(...s.openings.filter((o) => o.wall === w.id).map((o) => (i ? L - o.pos : o.pos) - o.width / 2), L);
    if (into > hole - 0.002) { const p = end(w, i); if (!w.of || w === by.get(w.of).at(i ? -1 : 0)) for (const v of W) if (level(v) === level(w)) for (const j of [0, 1]) if (far(end(v, j), p) < NEAR && v.cut[j]) v.cut[j] = null; }
  }
  for (const w of W) if (!w.cut[0] && !w.cut[1]) delete w.cut;
  return { ...s, wallList: W, round: { place: planMode(drawn), arcs, bays, outside } };
}

/** The highest floor of a building with round walls, for a roof that slopes. Such a roof lies over the house between the ends of its round walls, and what stands out from there has a flat roof of its own.
 *  walls: the walls with the round ones straight, chords: those that stand out as [a, b]. null when little would be left between the ends, as in a round tower: then the roof goes over all of it. */
export function bays(plan, VW, m, hv) {
  const ids = new Set(VW.map((w) => w.of).filter(Boolean)), arcs = plan.round.arcs.filter((w) => ids.has(w.id)); if (!arcs.length) return null;
  const box = (l) => { const P = l.flatMap((w) => [w.a, w.b]).map(m), x = P.map((q) => q[0]), z = P.map((q) => q[1]); return [min(...x), min(...z), max(...x), max(...z)]; }, size = ([x0, z0, x1, z1]) => (x1 - x0) * (z1 - z0);
  // a wall inside the house that goes out to a round one ends between the ends of that one here
  const on = (p, w) => { for (const v of arcs) if (level(v) === level(w) && far(p, v.a) > NEAR && far(p, v.b) > NEAR && nearest(v, p).d < NEAR) return v; }, back = (w) => {
    const [i, j] = [on(w.a, w), on(w.b, w)]; if (i && j) return []; const v = i || j, c = v && onto(dir(w), i ? w.a : w.b, v.a, dir(v)); if (!c) return [w]; const u = dir(w), p = (i ? w.a : w.b).map((x, k) => x + u[k] * c[0]); return [i ? { ...w, a: p } : { ...w, b: p }];
  };
  const walls = [...VW.filter((w) => !w.of).flatMap(back), ...arcs.map(({ arc: _, ...w }) => w)], B = box(walls); if (size(B) < 0.6 * size(box(VW))) return null;
  const over = (q) => max(B[0] - q[0], B[1] - q[1], q[0] - B[2], q[1] - B[3]), out = new Map();
  for (const w of arcs) { const P = VW.filter((v) => v.of === w.id).flatMap((v) => [v.a, v.b]).map(m), q = P.sort((a, b) => over(b) - over(a))[0]; if (over(q) > hv / 4) out.set(w.id, { q, depth: over(q), chord: [m(w.a), m(w.b)] }); }
  return { walls, box: B, out };
}
/** What of a ring lies outside a box: [ring], one for each part that stands out through one of its sides. */
export function outside(R, [x0, z0, x1, z1]) {
  const res = []; let left = R;
  for (const f of [(q) => q[0] - x0, (q) => q[1] - z0, (q) => x1 - q[0], (q) => z1 - q[1]]) {
    const P = left.flatMap((p, i) => { const q = left[(i + 1) % left.length], s = f(p), t = f(q); return s * t < 0 && min(abs(s), abs(t)) > 1e-7 ? [p, p.map((v, k) => v + (q[k] - v) * s / (s - t))] : [p]; }), N = P.length, off = P.map((q) => f(q) < -1e-6), from = off.findIndex((o, i) => o && !off[(i + N - 1) % N]);
    if (from < 0) continue; let run = null; for (let k = 0; k <= N; k++) { const i = (from + k) % N; if (off[i] && k < N) (run ||= [P[(i + N - 1) % N]]).push(P[i]); else if (run) { run.push(P[i]); if (run.length > 2) res.push(run); run = null; } }
    left = P.filter((_, i) => !off[i]); if (left.length < 3) break;
  }
  return res;
}

const NAMES = ["vagg_", "vagg_glas_", "vagg_foder_", "yta_", "yta_fog_", "sockel_wall_", "tak_fasad_", "tak_fasad_fog_"], ON = 0.16;   // ON: in cm, a facade is put in whole millimetres
/** One object of the pieces of each round wall, under the name of the wall, and without the sides that two pieces have against each other: they would be seen through glass. */
export function joinRound(d, plan) {
  const { m } = plan.round.place, all = new Map(d.object.map((o) => [o.n, o])), to = new Map(), gone = new Set();
  for (const arc of plan.round.arcs) {
    const P = plan.wallList.filter((w) => w.of === arc.id);
    for (const pre of NAMES) {
      const own = P.map((w) => all.get(pre + w.id)), first = own.find(Boolean); if (!first) continue;
      for (const e of ["d", "core"]) for (let i = 1; i < P.length; i++) if (own[i - 1] && own[i]) open(own[i - 1][e] || own[i - 1].d, own[i][e] || own[i].d, P[i], m(P[i].a));
      if (own.some((o) => o?.core)) first.core = own.flatMap((o) => (o ? o.core || o.d.map((q) => ({ ...q })) : [])); first.d = own.flatMap((o) => o?.d || []);
      for (const o of own) if (o) { to.set(o.n, pre + arc.id); if (o !== first) gone.add(o); } first.n = pre + arc.id;
    }
  }
  const name = (n) => to.get(n) || n, once = (l) => [...new Set(l.map(name))];
  d.object = d.object.filter((o) => !gone.has(o)); for (const k of Object.keys(d.groups)) d.groups[k] = once(d.groups[k]); for (const r of d.room) r.windowPane = once(r.windowPane);
  const of = new Map(plan.wallList.filter((w) => w.of).map((w) => [w.id, w.of]));
  for (const [n, x] of Object.entries(d.openingRooms)) if (to.has(n)) { delete d.openingRooms[n]; const y = d.openingRooms[name(n)]; if (!y) d.openingRooms[name(n)] = { ...x, id: of.get(x.id) || x.id }; else { y.room = [...new Set([...y.room, ...x.room])]; if (!x.inner) delete y.inner; } }
  return d;
}
/** Takes away the sides that the parts of two pieces have against each other, where w begins, when they cover each other. */
function open(A, B, w, [x, z]) {
  if (!w.cut?.[0]) return; const u = dir(w), k = w.cut[0][1], n = [u[1] * k + u[0], -u[0] * k + u[1]], l = hypot(...n);   // n: across the plane between them
  const on = (q, i) => abs((q.p[i * 3] - x * 100) * n[0] + (q.p[i * 3 + 2] - z * 100) * n[1]) / l < ON, find = (parts) => { let area = 0; const T = parts.map((q) => { const keep = []; for (let t = 0; t < q.i.length; t += 3) { const c = [q.i[t], q.i[t + 1], q.i[t + 2]]; if (!c.every((i) => on(q, i))) { keep.push(...c); continue; } const [a, b, e] = c.map((i) => q.p.slice(i * 3, i * 3 + 3)), v = b.map((y, j) => y - a[j]), s = e.map((y, j) => y - a[j]); area += hypot(v[1] * s[2] - v[2] * s[1], v[2] * s[0] - v[0] * s[2], v[0] * s[1] - v[1] * s[0]) / 2; } return keep; }); return { area, T }; };
  const p = find(A), q = find(B); if (!(p.area > 0) || abs(p.area - q.area) > 0.02 * max(p.area, q.area)) return; A.forEach((o, i) => { o.i = p.T[i]; }); B.forEach((o, i) => { o.i = q.T[i]; });
}
