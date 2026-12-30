/* Pull a wall and the rooms follow. The whole straight wall moves sideways, with the walls that continue it; the walls that meet it get longer or shorter, and doors
   and windows on them stay where they are. Only counts: gives new walls, rooms and openings and leaves those it was given alone. */
const NEAR = 0.02, LEAST = 0.4, EDGE = 0.05, r3 = (v) => Math.round(v * 1000) / 1000;

/** The straight wall that wall id is a part of: its direction u, its normal n, its place c along n, and how far it reaches along u. */
export function lineOf(walls, id) {
  const w = walls.find((x) => x.id === id), L = w && Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]); if (!L) return null;
  const u = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L], n = [-u[1], u[0]], along = (p) => p[0] * u[0] + p[1] * u[1], off = (p) => p[0] * n[0] + p[1] * n[1], c = off(w.a);
  const same = walls.filter((x) => Math.abs(off(x.a) - c) < NEAR && Math.abs(off(x.b) - c) < NEAR).map((x) => { const s = [along(x.a), along(x.b)].sort((a, b) => a - b); return { id: x.id, s0: s[0], s1: s[1] }; });
  let s0 = Math.min(along(w.a), along(w.b)), s1 = Math.max(along(w.a), along(w.b)); const ids = new Set([id]);
  for (let more = true; more;) { more = false; for (const x of same) if (!ids.has(x.id) && x.s0 <= s1 + NEAR && x.s1 >= s0 - NEAR) { ids.add(x.id); s0 = Math.min(s0, x.s0); s1 = Math.max(s1, x.s1); more = true; } }
  return { u, n, c, s0, s1, ids, off, on: (p) => Math.abs(off(p) - c) < NEAR && along(p) > s0 - NEAR && along(p) < s1 + NEAR };
}
/** How far the wall can go each way, [least, most], before a wall or a room it pulls on is shorter than 0.4 m, or a door on it no longer fits. */
export function reachOf(line, walls, rooms, openings) {
  let lo = -Infinity, hi = Infinity;
  const pulled = (still, moved, need) => { const v = line.off(moved) - line.off(still); if (Math.abs(v) < NEAR) return; const slope = Math.abs(v) / Math.hypot(moved[0] - still[0], moved[1] - still[1]), room = Math.max(0, Math.abs(v) - need * slope); if (v > 0) lo = Math.max(lo, -room); else hi = Math.min(hi, room); };
  for (const w of walls) {
    const a = line.on(w.a), b = line.on(w.b); if (a === b) continue; const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
    const far = Math.max(0, ...openings.filter((o) => o.wall === w.id).map((o) => (a ? L - o.pos : o.pos) + o.width / 2 + EDGE)); pulled(a ? w.b : w.a, a ? w.a : w.b, Math.max(LEAST, far));
  }
  for (const r of rooms) r.p.forEach((p, i) => { const q = r.p[(i + 1) % r.p.length], a = line.on(p), b = line.on(q); if (a !== b) pulled(a ? q : p, a ? p : q, LEAST); });
  return [lo, hi];
}
/** The wall moved d metres along its normal, as far as it can. { d, walls, rooms, openings } */
export function slide(line, d, walls, rooms, openings) {
  const [lo, hi] = reachOf(line, walls, rooms, openings), by = Math.min(hi, Math.max(lo, d)) || 0, to = (p) => (line.on(p) ? [r3(p[0] + line.n[0] * by), r3(p[1] + line.n[1] * by)] : p), longer = {};
  const W = walls.map((w) => { const a = to(w.a), b = to(w.b); if (a === w.a && b === w.b) return w; if (a !== w.a && b === w.b) longer[w.id] = Math.hypot(b[0] - a[0], b[1] - a[1]) - Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]); return { ...w, a, b }; });
  return { d: by, walls: W, rooms: rooms.map((r) => (r.p.some(line.on) ? { ...r, p: r.p.map(to), ...(r.floors ? { floors: r.floors.map((f) => ({ ...f, p: f.p.map(to) })) } : {}) } : r)), openings: openings.map((o) => (longer[o.wall] ? { ...o, pos: r3(o.pos + longer[o.wall]) } : o)) };
}
/** Where it wants to stop: in line with a wall on the floor above or below within 15 cm, else on whole decimetres. */
export function settle(line, d, others) {
  const straight = Math.abs(line.n[0]) < 1e-6 || Math.abs(line.n[1]) < 1e-6; let best = null;
  for (const w of others) { const a = line.off(w.a), b = line.off(w.b); if (Math.abs(a - b) > NEAR) continue; const v = a - line.c; if (Math.abs(v - d) < 0.15 && (best == null || Math.abs(v - d) < Math.abs(best - d))) best = v; }
  return best ?? (straight ? Math.round((line.c + d) * 10) / 10 - line.c : Math.round(d * 10) / 10);
}
