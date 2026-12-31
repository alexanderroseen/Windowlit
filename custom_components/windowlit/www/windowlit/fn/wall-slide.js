/* Pull a wall and the rooms follow. The whole straight wall moves sideways, with the walls that continue it; the walls that meet it get longer or shorter, and doors
   and windows on them stay where they are. Only counts: gives new walls, rooms and openings and leaves those it was given alone. */
import { curveOf, meet, near, nearest, sideOf } from "./wall-arc.js";
import { bent, between, cornerMoved, endsOn, follow, leastChord, onlyAlong } from "./round-follow.js";
import { movedHoles } from "./floor-holes.js";

const NEAR = 0.02, LEAST = 0.4, EDGE = 0.05, r3 = (v) => Math.round(v * 1000) / 1000;

/** The straight wall that wall id is a part of. A round wall is where the straight line between its ends is, and all that stands on it is on it: its direction u, its normal n, its place c along n, and how far it reaches along u. */
export function lineOf(walls, id) {
  const w = walls.find((x) => x.id === id), L = w && Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]); if (!L) return null;
  const u = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L], n = [-u[1], u[0]], along = (p) => p[0] * u[0] + p[1] * u[1], off = (p) => p[0] * n[0] + p[1] * n[1], c = off(w.a);
  const same = walls.filter((x) => Math.abs(off(x.a) - c) < NEAR && Math.abs(off(x.b) - c) < NEAR).map((x) => { const s = [along(x.a), along(x.b)].sort((a, b) => a - b); return { id: x.id, s0: s[0], s1: s[1] }; });
  let s0 = Math.min(along(w.a), along(w.b)), s1 = Math.max(along(w.a), along(w.b)); const ids = new Set([id]);
  for (let more = true; more;) { more = false; for (const x of same) if (!ids.has(x.id) && x.s0 <= s1 + NEAR && x.s1 >= s0 - NEAR) { ids.add(x.id); s0 = Math.min(s0, x.s0); s1 = Math.max(s1, x.s1); more = true; } }
  const round = walls.filter((x) => ids.has(x.id) && bent(x));
  return { u, n, c, s0, s1, ids, off, on: (p) => (Math.abs(off(p) - c) < NEAR && along(p) > s0 - NEAR && along(p) < s1 + NEAR) || round.some((x) => nearest(x, p).d < NEAR) };
}
/** The walls that hold the line still: they end on a round wall that would get another size, since one of its ends is on the line and the other is not. */
export const heldBy = (line, walls) => walls.filter((w) => bent(w) && line.on(w.a) !== line.on(w.b)).flatMap((w) => endsOn(w, walls)).map((w) => w.id);
/** How far the wall can go each way, [least, most], before a wall or a room it pulls on is shorter than 0.4 m, or a door on it no longer fits. */
export function reachOf(line, walls, rooms, openings) {
  let lo = -Infinity, hi = Infinity;
  const pulled = (still, moved, need) => { const v = line.off(moved) - line.off(still); if (Math.abs(v) < NEAR) return; const slope = Math.abs(v) / Math.hypot(moved[0] - still[0], moved[1] - still[1]), room = Math.max(0, Math.abs(v) - need * slope); if (v > 0) lo = Math.max(lo, -room); else hi = Math.min(hi, room); };
  if (heldBy(line, walls).length) return [0, 0]; const round = walls.filter(bent);
  for (const w of walls) {
    const a = line.on(w.a), b = line.on(w.b); if (a === b) continue; if (bent(w)) { pulled(a ? w.b : w.a, a ? w.a : w.b, leastChord(w, openings)); continue; } const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
    const far = Math.max(0, ...openings.filter((o) => o.wall === w.id).map((o) => (a ? L - o.pos : o.pos) + o.width / 2 + EDGE)); pulled(a ? w.b : w.a, a ? w.a : w.b, Math.max(LEAST, far));
  }
  for (const r of rooms) r.p.forEach((p, i) => { const q = r.p[(i + 1) % r.p.length], a = line.on(p), b = line.on(q); if (a !== b && !round.some((w) => sideOf(w, p, q))) pulled(a ? q : p, a ? p : q, LEAST); });
  return [lo, hi];
}
/** The ends of the walls in the line that rest on a round wall between its ends: they slide along it. So do the ends of a round wall that rest on any other wall. { p: the end, c: the wall it rests on, stops: the places on it that it cannot pass } */
function resting(line, walls) {
  const L = walls.filter((w) => line.ids.has(w.id)), out = []; if (!walls.some(bent)) return out;
  for (const w of L) for (const p of [w.a, w.b]) for (const v of walls) {
    if (line.ids.has(v.id) || !(bent(w) || bent(v)) || out.some((o) => o.p[0] === p[0] && o.p[1] === p[1])) continue; const c = curveOf(v); if (between(c, p) == null) continue;
    const ends = walls.filter((x) => x !== v).flatMap((x) => [x.a, x.b]).filter((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > NEAR).map((q) => between(c, q)).filter((s) => s != null); out.push({ p, c, stops: [0, c.length, ...ends] });
  }
  return out;
}
/** What slide() gives when ends rest on other walls, or null when the wall cannot go that far. */
function slid(line, d, was, rests) {
  let s = was; const { n, u } = line, moved = [], along = (p) => p[0] * u[0] + p[1] * u[1], same = (p, q) => Math.abs(p[0] - q[0]) < 1e-6 && Math.abs(p[1] - q[1]) < 1e-6;
  for (const { p, c, stops } of rests) {
    const q0 = meet(c, [p[0] + n[0] * d, p[1] + n[1] * d], u); if (!q0) return null; const q = q0.map(r3), [k0, k1] = [near(c, p).s, near(c, q).s]; if (stops.some((k) => k > Math.min(k0, k1) - 0.1 && k < Math.max(k0, k1) + 0.1 && (k - k0) * (k1 - k0) > 0)) return null;
    const x = cornerMoved(s, p, q); if (x.loose.length || x.tight.length || x.hurt.length) return null; s = x; moved.push([p, q]);
  }
  const still = (p) => moved.some((m) => m.some((q) => same(p, q))), to = (p) => (still(p) || !line.on(p) ? p : [r3(p[0] + n[0] * d), r3(p[1] + n[1] * d)]), at = (p) => { const m = moved.find(([a]) => same(a, p)); return m ? m[1] : line.on(p) ? [r3(p[0] + n[0] * d), r3(p[1] + n[1] * d)] : p; }, shift = {}; let short = false;
  const old = new Map(was.walls.map((w) => [w.id, w])), walls = s.walls.map((w) => {
    const o = old.get(w.id), a = to(w.a), b = to(w.b); if (same(a, o.a) && same(b, o.b)) return w; const L0 = Math.hypot(o.b[0] - o.a[0], o.b[1] - o.a[1]), L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < Math.min(LEAST, L0) - 0.001 || (along(b) - along(a)) * (along(o.b) - along(o.a)) < 0 && line.ids.has(w.id)) short = true;
    if (!bent(w)) shift[w.id] = { by: (a[0] - o.a[0]) * (o.a[0] - o.b[0]) / L0 + (a[1] - o.a[1]) * (o.a[1] - o.b[1]) / L0, L }; return { ...w, a, b };
  });
  const openings = s.openings.map((o) => { const x = shift[o.wall]; if (!x) return o; const pos = r3(o.pos + x.by); if (pos < o.width / 2 + EDGE - 0.002 || pos > x.L - o.width / 2 - EDGE + 0.002) short = true; return pos === o.pos ? o : { ...o, pos }; }); if (short) return null;
  const free = onlyAlong(s.walls, (w) => to(w.a) !== w.a && to(w.b) !== w.b), put = (p) => (free(p) ? p : to(p)), rooms = s.rooms.map((r) => (r.p.some((p) => put(p) !== p) || [...(r.floors || []), ...(r.holes || [])].some((f) => f.p.some((p) => at(p) !== p)) ? { ...r, p: r.p.map(put), ...(r.floors ? { floors: r.floors.map((f) => ({ ...f, p: f.p.map(at) })) } : {}), ...movedHoles(r, at) } : r));
  const x = follow(s, walls, rooms, openings); return x.loose.length || x.tight.length || x.hurt.length ? null : { d, walls, rooms: x.rooms, openings: x.openings };
}
/** The wall moved d metres along its normal, as far as it can. { d, walls, rooms, openings } */
export function slide(line, d, walls, rooms, openings, limits = reachOf(line, walls, rooms, openings)) {
  const [lo, hi] = limits, by = Math.min(hi, Math.max(lo, d)) || 0, rests = by ? resting(line, walls) : [];
  if (rests.length) { const s = { walls, rooms, openings }, x = slid(line, by, s, rests); if (x) return x; let ok = null, k0 = 0, k1 = 1; for (let i = 0; i < 9; i++) { const k = (k0 + k1) / 2, y = slid(line, r3(by * k), s, rests); if (y) { ok = y; k0 = k; } else k1 = k; } return ok || { d: 0, walls, rooms, openings }; }
  const to = (p) => (line.on(p) ? [r3(p[0] + line.n[0] * by), r3(p[1] + line.n[1] * by)] : p), longer = {};
  const W = walls.map((w) => { const a = to(w.a), b = to(w.b); if (a === w.a && b === w.b) return w; if (a !== w.a && b === w.b && !bent(w)) longer[w.id] = Math.hypot(b[0] - a[0], b[1] - a[1]) - Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]); return { ...w, a, b }; });
  const free = onlyAlong(walls, (w) => line.on(w.a) && line.on(w.b)), put = (p) => (free(p) ? p : to(p)), R = rooms.map((r) => (r.p.some(line.on) ? { ...r, p: r.p.map(put), ...(r.floors ? { floors: r.floors.map((f) => ({ ...f, p: f.p.map(to) })) } : {}), ...movedHoles(r, to) } : r)), O = openings.map((o) => (longer[o.wall] ? { ...o, pos: r3(o.pos + longer[o.wall]) } : o));
  if (!by || !walls.some(bent)) return { d: by, walls: W, rooms: R, openings: O }; const x = follow({ walls, rooms, openings }, W, R, O); return { d: by, walls: W, rooms: x.rooms, openings: x.openings };
}
/** Where it wants to stop: in line with a wall on the floor above or below within 15 cm, else on whole decimetres. */
export function settle(line, d, others) {
  const straight = Math.abs(line.n[0]) < 1e-6 || Math.abs(line.n[1]) < 1e-6; let best = null;
  for (const w of others) { const a = line.off(w.a), b = line.off(w.b); if (Math.abs(a - b) > NEAR) continue; const v = a - line.c; if (Math.abs(v - d) < 0.15 && (best == null || Math.abs(v - d) < Math.abs(best - d))) best = v; }
  return best ?? (straight ? Math.round((line.c + d) * 10) / 10 - line.c : Math.round(d * 10) / 10);
}
