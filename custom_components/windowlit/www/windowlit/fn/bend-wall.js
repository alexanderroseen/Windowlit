/* A wall that is bent, and a bay of three straight walls in its place, as whole steps in the drawing. Goes on from round-wall.js, where one wall gets its turn, and gives the same answers as wall-many.js:
   { ok: true, walls, rooms, openings, … }, or { ok: false, why, walls: [id], rooms: [id], openings: [id] } with what is in the way, and then nothing is done. The reasons are those of wall-many.js, and
     deep: further out than half a circle, or than the wall allows. most: how far it can go, in metres
     width: a bay has to be from 1.2 m wide and as wide as the wall at the most, and least: 0.2 m deep
   How far a wall stands out is in metres from the straight line between its ends to the middle of the round wall. More than 0 is to the left on the way from a to b, less is to the right. Only counts. */
import { circle, curveOf, far, marks, near, on, r3 } from "./wall-arc.js";
import { MM_SAVED, arcOfHeight, arcThrough, bendWall, roomAlong } from "./round-wall.js";
import { between, bent } from "./round-follow.js";
import { broken, each, no } from "./wall-many.js";

const { abs, hypot, max, min, sign } = Math, NEAR = 0.02, EDGE = 0.05, LEAST = 0.4, r2 = (v) => Math.round(v * 100) / 100 + 0;
export const BAY = { width: [1.2, 100], depth: 0.2, usual: 0.6 };
/** How far the wall stands out, and how far it can: { out, most }. */
export const outOf = (w) => { const c = curveOf(w); return { out: c.height + 0, most: c.chord / 2 }; };

/** The wall stands out so many metres. 0 makes it straight. What meets it on the way follows: the rooms, its doors and windows, and the walls that end on it. followed: the walls that did. */
export function bend(s, id, out) {
  const w = s.walls.find((x) => x.id === id); if (!w) return no("none"); if (!Number.isFinite(out)) return no("range"); const { most } = outOf(w); if (abs(out) > most + 0.006) return no("deep", { walls: [id], most });
  return turn(s, id, arcOfHeight(w.a, w.b, max(-most, min(most, out))));
}
/** The same with how many degrees the wall turns, from -180 to 180. */
export function turn(s, id, arc) {
  return each(s, [id], (p) => {
    const x = bendWall(p, id, arc); if (!x.ok) return no(x.why === "room" ? "overlap" : x.why, { walls: x.why === "room" ? [] : x.walls, openings: x.openings, rooms: x.rooms || [] });
    const old = new Map(p.walls.map((v) => [v.id, v])); return broken(p, x) || { ...x, more: { followed: x.walls.filter((v) => v.id !== id && old.get(v.id) !== v).map((v) => v.id) } };
  });
}

/** Three straight walls instead of one, or instead of a part of it: out, along and back. out: how deep, as in bend(). width: how wide where it leaves the wall, all of the wall when it is left out. at: its middle, metres from the start of the wall.
    The one in front keeps the id and the doors and windows that stand there. most: how many walls the drawing can hold. made: the ids of the new walls. */
export function bay(s, id, { out = BAY.usual, width = null, at = null, most = Infinity } = {}) {
  const w0 = s.walls.find((x) => x.id === id); if (!w0) return no("none"); if (w0.locked === true) return no("locked", { walls: [id] }); if (bent(w0)) { const x = turn(s, id, 0); return x.ok ? bay(x, id, { out, width, at, most }) : x; }
  const L = far(w0.a, w0.b), wide = width == null ? L : width; if (![out, wide, at ?? 0].every(Number.isFinite)) return no("range"); if (wide < BAY.width[0] - 1e-6 || wide > L + 0.006) return no("width", { walls: [id], most: L }); if (abs(out) < BAY.depth - 1e-6) return no("width", { walls: [id], least: BAY.depth });
  return each(s, [id], (p, [w], now) => {
    // Where it leaves the wall. What would be left of the wall beside it is no wall when it is too short, so then the bay begins at the end
    let from = max(0, min(L - wide, (at ?? L / 2) - wide / 2)), to = min(L, from + wide); if (from < LEAST) from = 0; if (L - to < LEAST) to = L;
    const u = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L], left = [u[1], -u[0]], slant = min(abs(out), (to - from) / 4), spot = (k, o = 0) => [0, 1].map((i) => r2(w.a[i] + u[i] * k + left[i] * o)), along = (q) => (q[0] - w.a[0]) * u[0] + (q[1] - w.a[1]) * u[1], off = (q) => (q[0] - w.a[0]) * left[0] + (q[1] - w.a[1]) * left[1];
    const P = [from ? spot(from) : w.a, spot(from + slant, out), spot(to - slant, out), to < L ? spot(to) : w.b], taken = new Set([...now.walls, ...now.rooms, ...now.openings].map((x) => x.id)); let n = now.walls.length; const made = [], fresh = () => { do n++; while (taken.has("v" + n)); taken.add("v" + n); made.push("v" + n); return "v" + n; };
    const c = circle(w.a, w.b, 0), stand = p.walls.filter((v) => v !== w && [v.a, v.b].some((q) => { const k = between(c, q); return k != null && k > from + NEAR && k < to - NEAR; })); if (stand.length) return no("loose", { walls: stand.map((v) => v.id) });
    const { locked, ...rest } = w, own = () => JSON.parse(JSON.stringify(rest)), parts = [...(from ? [{ ...own(), id: fresh(), b: P[0], k0: 0, k1: from }] : []), { ...own(), id: fresh(), a: P[0], b: P[1] }, { ...own(), a: P[1], b: P[2], k0: from + slant, k1: to - slant }, { ...own(), id: fresh(), a: P[2], b: P[3] }, ...(to < L ? [{ ...own(), id: fresh(), a: P[3], k0: to, k1: L }] : [])];
    if (now.walls.length + parts.length - 1 > most) return no("many", { limit: "walls" });
    const hurt = [], openings = p.openings.map((o) => { if (o.wall !== id) return o; const q = parts.find((x) => x.k0 != null && o.pos - o.width / 2 >= x.k0 + (x.k0 ? EDGE : 0) - 0.001 && o.pos + o.width / 2 <= x.k1 - (x.k1 < L ? EDGE : 0) + 0.001); if (!q) { hurt.push(o.id); return o; } const pos = r3(o.pos - q.k0); return q.id === o.wall && pos === o.pos ? o : { ...o, wall: q.id, pos }; });
    if (hurt.length) return no("opening", { openings: hurt, walls: [id] });
    const open = [], rooms = p.rooms.map((r) => {
      let any = false; const ring = r.p.flatMap((a, i) => {
        const b = r.p[(i + 1) % r.p.length], [k0, k1] = [along(a), along(b)], lo = min(k0, k1), hi = max(k0, k1); if (abs(off(a)) > NEAR || abs(off(b)) > NEAR || hi < from + NEAR || lo > to - NEAR) return [a];
        if (lo > from + NEAR || hi < to - NEAR) { open.push(r.id); return [a]; } any = true; const l = [...(lo < from - NEAR ? [P[0]] : []), P[1], P[2], ...(hi > to + NEAR ? [P[3]] : [])]; return [a, ...(k0 < k1 ? l : l.reverse())];
      }); return any ? { ...r, p: ring } : r;
    }); if (open.length) return no("open", { rooms: open });
    // Between the wall as it was and the bay nothing may stand: it would end up on the other side
    const inIt = (q) => { const o = off(q) * sign(out), k = along(q), e = slant * o / abs(out); return o > NEAR && o < abs(out) - NEAR && k > from + e + NEAR && k < to - e - NEAR; };
    const walls = p.walls.filter((v) => v !== w && (inIt(v.a) || inIt(v.b))).map((v) => v.id), beside = p.rooms.filter((r) => r.p.some(inIt)).map((r) => r.id); if (walls.length) return no("cross", { walls }); if (beside.length) return no("overlap", { rooms: beside });
    const x = { walls: p.walls.flatMap((v) => (v === w ? parts.map(({ k0, k1, ...q }) => q) : [v])), rooms, openings }; return broken(p, x, { mirror: true }) || { ok: true, ...x, more: { made } };
  });
}

/** The corners of a room that somebody drew corner by corner, or by a finger from one corner to the other. A side between two places on one round wall goes along that wall, when no other wall stands straight between them. */
export function ringAlong(P, walls) {
  const R = walls.filter(bent).map((w) => [w, curveOf(w)]); if (!R.length) return P; const straight = walls.filter((w) => !bent(w)).map(curveOf);
  const Q = P.flatMap((a, i) => {
    const b = P[(i + 1) % P.length], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (far(a, b) < EDGE || straight.some((c) => [a, m, b].every((q) => near(c, q).d < NEAR))) return [a];
    const on1 = R.find(([, c]) => near(c, a).d < NEAR && near(c, b).d < NEAR); if (!on1) return [a]; const [w, c] = on1, [s, t] = [near(c, a).s, near(c, b).s], l = marks({ ...w, t: 0 }, c, { mm: MM_SAVED }).filter((k) => k > min(s, t) + 0.005 && k < max(s, t) - 0.005); return [a, ...(t < s ? l.reverse() : l).map((k) => on(c, k).p.map(r2))];
  });
  return roomAlong(Q, R.map(([w]) => w));
}
/** Sides without a wall, [[a, b], …] in order round a room, as the walls they want: [{ a, b, arc }]. Sides that follow each other on one circle are one round wall, or two or three when it goes further than half round, not one for every bit of it. */
export function wallsFor(sides) {
  const v = (x) => [x[1][0] - x[0][0], x[1][1] - x[0][1]], turnAt = (p, q) => { const [a, b] = [v(p), v(q)]; return Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]) * 180 / Math.PI; }, n = sides.length;
  const goesOn = (p, q) => !!p && far(p[1], q[0]) < 0.005 && abs(turnAt(p, q)) < 25 && abs(turnAt(p, q)) > 0.2, start = sides.findIndex((s, i) => !goesOn(sides[(i + n - 1) % n], s)), S = start > 0 ? [...sides.slice(start), ...sides.slice(0, start)] : sides;
  // One round wall through l, or null when they are not on one circle
  const one = (l) => { const a = l[0][0], b = l[l.length - 1][1]; if (far(a, b) < NEAR) return null; const arc = arcThrough(a, b, l[l.length >> 1][0]), c = circle(a, b, arc); return arc && l.every(([p, q]) => near(c, p).d < 0.015 && near(c, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]).d < 0.03) ? { a, b, arc } : null; };
  const out = [];
  for (let i = 0; i < n;) {
    let j = i + 1; while (j < n && goesOn(S[j - 1], S[j]) && sign(turnAt(S[j - 1], S[j])) === sign(turnAt(S[i], S[i + 1]))) j++;
    let found = null;
    for (let k = j; k >= i + 3 && !found; k--) { const l = S.slice(i, k), all = l.slice(1).reduce((m, q, x) => m + abs(turnAt(l[x], q)), 0), parts = Math.ceil((all * l.length / (l.length - 1)) / 182), size = Math.ceil(l.length / parts); const w = Array.from({ length: parts }, (_, x) => one(l.slice(x * size, (x + 1) * size))); if (w.every(Boolean)) found = { w, k }; }
    if (found) { out.push(...found.w); i = found.k; } else { out.push({ a: S[i][0], b: S[i][1] }); i++; }
  }
  return out;
}
