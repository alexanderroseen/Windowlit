/* What lies along a round wall when its ends are moved: the corners of the rooms on it and its doors and windows. A round wall keeps its turn, so it is the same shape in another size. Used by everything that moves walls:
   wall-slide.js, wall-many.js and a corner that is dragged in the drawing tool. Only counts, and what it is given is never changed.
   A wall that ends on the round one, somewhere between its ends, would have to move too. That is not done here: it is said (loose), and whoever asked says no. */
import { arcOf, clamp, curveOf, marks, near, on, openingAt, r3, reach } from "./wall-arc.js";
import { MM_SAVED, roomAlong, tooTight } from "./round-wall.js";

const NEAR = 0.02, LEAST = 0.4, r2 = (v) => Math.round(v * 100) / 100 + 0, storey = (x) => x.storey || 0;
export const bent = (w) => !!w.arc && !!arcOf(w);
/** How far along the curve c the point p is, when it lies on it but not at its ends, or null. */
export function between(c, p) { const q = near(c, p); return q.d < NEAR && q.s > NEAR && q.s < c.length - NEAR ? q.s : null; }
/** The round wall that a corner of a room lies on, between its ends. Such a corner belongs to the wall and is nothing of its own. */
export const wallUnder = (p, walls) => walls.find((w) => bent(w) && between(curveOf(w), p) != null);
/** Is a corner of a room only a place along a round wall, where no wall ends? It goes where that wall goes, whatever else it happens to be in line with. moving: the walls that move as they are, with all that is on them. */
export function onlyAlong(walls, moving = () => false) { const R = walls.filter((w) => bent(w) && !moving(w)).map(curveOf); return R.length ? (p) => R.some((c) => between(c, p) != null) && !walls.some((w) => [w.a, w.b].some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < NEAR)) : () => false; }
/** The corners that are corners: those along a round wall are left out. */
export function realCorners(P, walls) { const C = walls.filter(bent).map(curveOf); return C.length ? P.filter((p) => !C.some((c) => between(c, p) != null)) : P; }
/** The walls that end on wall w between its ends. */
export function endsOn(w, walls) { const c = curveOf(w); return bent(w) ? walls.filter((v) => v !== w && storey(v) === storey(w) && (between(c, v.a) != null || between(c, v.b) != null)) : []; }

/** The doors and windows of w in the wall n, which is the same wall in another size: { list: [opening], hurt: [id] of those without room }. */
function doors(w, n, openings) {
  const L0 = curveOf(w).length, L1 = curveOf(n).length, hurt = [], list = openings.filter((o) => o.wall === w.id).map((o) => { const r = reach(n, o.width); if (!r) { hurt.push(o.id); return o; } return { ...o, pos: r3(clamp(o.pos * L1 / L0, ...r)) }; }).sort((a, b) => a.pos - b.pos);
  list.forEach((o, i) => { const p = i && list[i - 1]; if (p && openingAt(n, o).s0 < openingAt(n, p).s1 - 0.011 && !(p.sill + p.height <= o.sill) && !(o.sill + o.height <= p.sill)) hurt.push(o.id); }); return { list, hurt };
}
/** How short the straight line between the ends of w may get, in metres: its doors and windows have room, and it is not too thick for its circle. */
export function leastChord(w, openings) {
  const c = curveOf(w), fits = (k) => { const n = { ...w, a: [0, 0], b: [c.chord * k, 0] }; return !tooTight(n) && !doors(w, n, openings).hurt.length; }; if (!fits(1)) return c.chord;
  let no = 0, yes = 1; for (let i = 0; i < 20; i++) { const k = (no + yes) / 2; if (fits(k)) yes = k; else no = k; } return Math.max(LEAST, c.chord * yes);
}
/** was: { walls, rooms, openings } before, walls: as they are now, rooms: with the same corners as before, moved or not. skip: ids of round walls that everything on them has followed already.
    { rooms, openings, loose: [id of a wall that would come apart], tight: [id], hurt: [id of an opening] }. fill: the rooms get as many corners along the wall as it needs in its new size. */
export function follow(was, walls, rooms, openings = was.openings, { skip = new Set(), fill = true } = {}) {
  const now = new Map(walls.map((w) => [w.id, w])), loose = [], tight = [], hurt = [], O = new Map(); let R = rooms;
  for (const w of was.walls) {
    const n = now.get(w.id); if (!bent(w) || !n || n === w || skip.has(w.id)) continue; const A = [n.a[0] - w.a[0], n.a[1] - w.a[1]], B = [n.b[0] - w.b[0], n.b[1] - w.b[1]]; if (n.arc === w.arc && Math.hypot(A[0] - B[0], A[1] - B[1]) < 1e-6) continue;
    const c0 = curveOf(w), c1 = curveOf(n); if (c1.chord < 0.05) continue; if (tooTight(n) && !tooTight(w)) tight.push(w.id);
    for (const v of endsOn(w, was.walls)) { const x = now.get(v.id); if (x && ["a", "b"].some((k) => between(c0, v[k]) != null && near(c1, x[k]).d >= NEAR)) loose.push(v.id); }
    const d = doors(w, n, was.openings); hurt.push(...d.hurt); for (const o of d.list) if (o.pos !== was.openings.find((x) => x.id === o.id).pos) O.set(o.id, o.pos);
    const old = new Map(was.rooms.map((r) => [r.id, r]));
    R = R.map((r) => {
      const o = old.get(r.id); if (!o || storey(r) !== storey(w) || o.p.length !== r.p.length) return r; let any = false;
      const p = r.p.map((q, i) => { const s = between(c0, o.p[i]); if (s == null) return q; any = true; return on(c1, s * c1.length / c0.length).p.map(r2); }); return any ? { ...r, p } : r;
    });
  }
  if (fill) R = filled(was.rooms, R, walls);
  return { rooms: R, openings: O.size ? openings.map((o) => (O.has(o.id) ? { ...o, pos: O.get(o.id) } : o)) : openings, loose: [...new Set(loose)], tight, hurt: [...new Set(hurt)] };
}
/** One corner of the drawing is moved, with everything that has it: { walls, rooms, openings, loose, tight, hurt } as in follow(). On a round wall it slides along the wall, and the rooms beside it go on following the wall to where it is now. */
export function cornerMoved(was, from, to) {
  const same = (q) => Math.abs(q[0] - from[0]) < 1e-6 && Math.abs(q[1] - from[1]) < 1e-6, at = (q) => (same(q) ? [...to] : q), walls = was.walls.map((w) => (same(w.a) || same(w.b) ? { ...w, a: at(w.a), b: at(w.b) } : w));
  const f = follow(was, walls, was.rooms.map((r) => (r.p.some(same) ? { ...r, p: r.p.map(at) } : r)), was.openings, { fill: false }), old = new Map(was.rooms.map((r) => [r.id, r]));
  const under = was.walls.filter((w, i) => bent(w) && walls[i] === w && between(curveOf(w), from) != null).map((w) => ({ w, c: curveOf(w), ends: was.walls.filter((v) => v !== w).flatMap((v) => [v.a, v.b]) }));
  for (const { w, c, ends } of under) {
    const t = near(c, to), t0 = near(c, from).s; if (t.d >= NEAR) continue;   // taken away from the wall
    f.rooms = f.rooms.map((r) => {
      const P = old.get(r.id).p, i = P.findIndex(same), N = P.length; if (i < 0 || storey(r) !== storey(w) || r.p.length !== N) return r; const loose = (q) => between(c, q) != null && !ends.some((e) => Math.hypot(e[0] - q[0], e[1] - q[1]) < 0.005);
      const side = (d) => { let n = 1; while (n < N && loose(P[(i + d * n + n * N) % N])) n++; const e = near(c, P[(i + d * n + n * N) % N]); return n > 1 && e.d < NEAR ? { n, s: e.s } : { n: 1, s: null }; }, A = side(-1), B = side(1); if (A.s == null && B.s == null) return r; if (A.s != null && B.s != null && (A.s - t0) * (B.s - t0) < 0) return { ...r, p: P };   // the room goes on along the wall on both sides: nothing meets it here
     
      const S = marks({ ...w, t: 0 }, c, { mm: MM_SAVED }), fill = (s0, s1) => { const l = S.filter((s) => s > Math.min(s0, s1) + 0.005 && s < Math.max(s0, s1) - 0.005); return (s1 < s0 ? l.reverse() : l).map((s) => on(c, s).p.map(r2)); };
      const rest = []; for (let k = B.n; k <= N - A.n; k++) rest.push(r.p[(i + k) % N]); return { ...r, p: [r.p[i], ...(B.s == null ? [] : fill(t.s, B.s)), ...rest, ...(A.s == null ? [] : fill(A.s, t.s))] };
    });
  }
  return { ...f, walls, rooms: filled(was.rooms, f.rooms, walls) };
}
/** The rooms that are other ones than before, with the corners along their round walls laid again: a larger circle needs more of them. */
export function filled(was, rooms, walls) {
  const W = walls.filter(bent), old = new Map(was.map((r) => [r.id, r])); if (!W.length) return rooms;
  return rooms.map((r) => { if (old.get(r.id) === r) return r; const mine = W.filter((w) => storey(w) === storey(r)), p = mine.length ? roomAlong(r.p, mine) : r.p; return p === r.p ? r : { ...r, p }; });
}
