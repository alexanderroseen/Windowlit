/* Several walls in one step: move, copy, mirror, another thickness, and walls whose length is locked. Goes on from wall-slide.js, where one wall is pulled.
   Only counts. s = { walls, rooms, openings } of the drawing, all storeys or one. It is never changed: the answer has new lists, and what did not change is the same object as before.
   The answer is { ok: true, walls, rooms, openings, … }, or { ok: false, why, walls: [id], rooms: [id], openings: [id] } with what is in the way, and then nothing is done.
     range: the thickness or the distance is not a number that can be used     none: no wall is chosen       along: walls that others hold can only go sideways
     locked: a wall with a locked length would get another one                short: a wall would be shorter than 0.4 m or turned round
     opening: a door or a window would have no room in its wall               room: a room would be too small, too narrow or cross itself
     open: a room would lose the wall on one side                             overlap: two rooms would lie on each other
     loose: walls that meet would come apart                                  cross: a wall would go through another or end up in another room
     covers: a wall would lie on another one                                  far: outside the largest drawing      many: more than the drawing can hold
     tight: a round wall would be too thick for its circle
   A round wall (round-wall.js) keeps its turn: it is the same shape in another size when one of its ends is moved, and mirrored it stands out the other way. bend-wall.js makes one. */
import { curveOf, lengthOf, nearest, pointAt, flat, reach, openingAt, sideOf } from "./wall-arc.js";
import { bent, between, filled, follow, onlyAlong } from "./round-follow.js";
import { tooTight, topsPart } from "./round-wall.js";
import { movedHoles } from "./floor-holes.js";
import { lineOf } from "./wall-slide.js";
import { corners, insideArea, insideOutline } from "./room-inside.js";

const NEAR = 0.02, LEAST = 0.4, EDGE = 0.05, SAME = 0.006, NARROW = 0.2, SMALLEST = 0.25, PIECE = 0.1, FAR = 200;
export const THICK = [0.05, 1];
const round = (v, n) => Math.round(v * n) / n + 0, r3 = (v) => round(v, 1000), r4 = (v) => round(v, 1e4);
const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), long = (w) => (bent(w) ? lengthOf(w) : len(w.a, w.b)), dot = (a, b, c, d) => (b[0] - a[0]) * (d[0] - c[0]) + (b[1] - a[1]) * (d[1] - c[1]);
/** The answer that says no, for every change of the drawing: why, and what is in the way. */
export const no = (why, x = {}) => ({ ok: false, why, walls: [], rooms: [], openings: [], ...x });
const area = (P) => P.reduce((n, a, i) => { const b = P[(i + 1) % P.length]; return n + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
const sides = (P) => P.map((a, i) => [a, P[(i + 1) % P.length]]);

/** From p to the line between a and b, not further than its ends. */
function away(p, a, b) { const L2 = dot(a, b, a, b), k = L2 ? Math.min(1, Math.max(0, dot(a, b, a, p) / L2)) : 0; return Math.hypot(p[0] - a[0] - (b[0] - a[0]) * k, p[1] - a[1] - (b[1] - a[1]) * k); }
const touches = (p, w, near = NEAR) => (bent(w) ? nearest(w, p).d : away(p, w.a, w.b)) < near, middle = (w) => (bent(w) ? pointAt(w, long(w) / 2).p : [(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2]);
/** The points a wall goes through: its ends, and those of the pieces of a round one. */
const line = (w) => (bent(w) ? [w.a, ...flat(w).map((p) => p.b)] : [w.a, w.b]);
const off = (p, a, b) => ((p[1] - a[1]) * (b[0] - a[0]) - (p[0] - a[0]) * (b[1] - a[1])) / (len(a, b) || 1);
/** The two lines go through each other. One that only ends on the other does not. */
function crosses(a, b, c, d, least = NEAR) { const apart = (x, y) => (x > least && y < -least) || (x < -least && y > least); return apart(off(c, a, b), off(d, a, b)) && apart(off(a, c, d), off(b, c, d)); }
/** The stretches of a–b where none of the walls stands, in metres from a. */
function bare(a, b, walls) {
  const L = len(a, b); let left = L ? [[0, L]] : [];
  for (const w of walls) {
    if (bent(w)) { if (sideOf(w, a, b)) return []; continue; }
    if (Math.abs(off(w.a, a, b)) > NEAR || Math.abs(off(w.b, a, b)) > NEAR) continue;
    const [from, to] = [w.a, w.b].map((q) => dot(a, b, a, q) / L).sort((x, y) => x - y);
    left = left.flatMap(([x, y]) => (to <= x || from >= y ? [[x, y]] : [[x, from], [to, y]].filter(([u, v]) => v - u > EDGE)));
  }
  return left;
}
const bareOf = (P, walls) => sides(P).reduce((n, [a, b]) => n + bare(a, b, walls).reduce((m, [x, y]) => m + y - x, 0), 0);
function contains(P, p) { let inside = false; for (const [a, b] of sides(P)) if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside; return inside; }
const well = (P, p) => contains(P, p) && sides(P).every(([a, b]) => away(p, a, b) > NEAR);
/** Points just inside each side of a room. */
const within = (P) => { const way = Math.sign(area(P)) * 0.05; return sides(P).flatMap(([a, b]) => { const L = len(a, b); if (L < EDGE) return []; const p = [(a[0] + b[0]) / 2 - (b[1] - a[1]) / L * way, (a[1] + b[1]) / 2 + (b[0] - a[0]) / L * way]; return contains(P, p) ? [p] : []; }); };
/** The boxes round two lists of points are clear of each other, so nothing in them can meet. */
function clear(P, Q) { return [0, 1].some((k) => { let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity; for (const p of P) { if (p[k] < a) a = p[k]; if (p[k] > b) b = p[k]; } for (const q of Q) { if (q[k] < c) c = q[k]; if (q[k] > d) d = q[k]; } return b < c + NEAR / 2 || d < a + NEAR / 2; }); }
const overlap = (P, Q) => !clear(P, Q) && (sides(P).some(([a, b]) => sides(Q).some(([c, d]) => crosses(a, b, c, d))) || within(P).some((p) => well(Q, p)) || within(Q).some((p) => well(P, p)));
/** The narrowest place between a corner and a side it is not a part of. The corners along a round wall lie close to each other and are no narrow place. */
function neck(P, round = []) {
  const on = P.map((p) => round.filter((w) => touches(p, w))), S = sides(P); let least = Infinity;
  P.forEach((p, i) => S.forEach(([a, b], j) => { const k = (j + 1) % P.length; if (j !== i && k !== i && !on[i].some((w) => on[j].includes(w) || on[k].includes(w))) least = Math.min(least, away(p, a, b)); })); return least;
}
/** There is floor between the walls on every side. */
function hasFloor(P, walls) { const C = corners(P), Q = insideOutline(P, walls), round = walls.filter(bent); return insideArea(P, walls) >= SMALLEST && sides(C).every(([a, b], i) => round.some((w) => sideOf(w, a, b)) || dot(a, b, Q[i], Q[(i + 1) % Q.length]) / len(a, b) > PIECE); }

/** The part of the drawing on one storey. */
function part(s, storey) { const walls = s.walls.filter((w) => (w.storey || 0) === storey), ids = new Set(walls.map((w) => w.id)); return { walls, rooms: s.rooms.filter((r) => (r.storey || 0) === storey), openings: s.openings.filter((o) => ids.has(o.wall)) }; }
/** Does it storey by storey, and nothing at all when one of them cannot. */
export function each(s, ids, does) {
  const chosen = s.walls.filter((w) => ids.includes(w.id)); if (!chosen.length) return no("none");
  let now = { walls: s.walls, rooms: s.rooms, openings: s.openings }; const more = {};
  for (const storey of new Set(chosen.map((w) => w.storey || 0))) {
    const x = does(part(now, storey), chosen.filter((w) => (w.storey || 0) === storey), now); if (!x.ok) return x;
    const put = (list, fresh) => { const m = new Map(fresh.map((q) => [q.id, q])); return [...list.map((q) => m.get(q.id) || q), ...fresh.filter((q) => !list.some((o) => o.id === q.id))]; };
    now = { walls: put(now.walls, x.walls), rooms: put(now.rooms, x.rooms), openings: put(now.openings, x.openings) };
    for (const [k, v] of Object.entries(x.more || {})) more[k] = Array.isArray(v) ? [...(more[k] || []), ...v] : v;
  }
  return { ok: true, ...now, ...more };
}

/** Takes the rooms and the walls along. to(p) is how a point that a wall stands on goes, { key, at(q) }, or null when it stays. hold(w, p): this end of wall w stays all the same. */
function carry(s, go, hold = () => false) {
  // What stands on a round wall between its ends goes the way both ends go. When they go different ways it follows the wall into its new size: round-follow.js
  const round = s.walls.filter(bent).map((w) => { const [A, B] = [w.a, w.b].map((p) => (hold(w, p) ? null : go(p))); return { w, c: curveOf(w), way: A?.key === B?.key ? A : undefined }; });
  const to = (p) => go(p) || round.find((r) => between(r.c, p) != null)?.way || null;
  const walls = s.walls.map((w) => {
    const [A, B] = [w.a, w.b].map((p) => (hold(w, p) ? null : to(p))); if (!A && !B) return w;
    return { ...w, a: A ? A.at(w.a) : w.a, b: B ? B.at(w.b) : w.b };
  });
  // A corner where no wall stands, as in an open plan, goes along when all the rest of every room that has it goes the same way.
  const alone = onlyAlong(s.walls), free = new Map(), key = (p) => p.map((v) => Math.round(v * 100)).join(), ways = new Map(s.rooms.map((r) => {
    const way = r.p.map((p) => (alone(p) ? round.find((x) => between(x.c, p) != null)?.way || null : s.walls.some((w) => touches(p, w)) ? to(p) : undefined)), known = way.filter((x) => x !== undefined), one = known.length && known.every((x) => x?.key === known[0]?.key) ? known[0] : null;
    r.p.forEach((p, i) => { if (way[i] === undefined) free.set(key(p), [...(free.get(key(p)) || []), one]); }); return [r, way];
  }));
  const freeWay = (p) => { const L = free.get(key(p)); return L[0] && L.every((x) => x?.key === L[0].key) ? L[0] : null; }, whole = new Set();
  const rooms = s.rooms.map((r) => {
    const way = ways.get(r).map((x, i) => (x === undefined ? freeWay(r.p[i]) : x)); if (!way.some(Boolean)) return r;
    const all = way.every((x) => x?.key === way[0]?.key) && way[0]; if (all) whole.add(r.id);
    const floor = (q) => { const x = all || (s.walls.some((w) => touches(q, w)) ? to(q) : null); return x ? x.at(q) : q; };
    return { ...r, p: r.p.map((p, i) => (way[i] ? way[i].at(p) : p)), ...(r.floors ? { floors: r.floors.map((f) => ({ ...f, p: f.p.map(floor) })) } : {}), ...movedHoles(r, floor) };
  });
  return { walls, rooms, whole };
}
/** Doors and windows after their walls have got new ends: where they were along the wall. One in a mirrored wall opens to the same room as before. */
function openingsIn(s, walls, turned = new Set()) {
  const was = new Map(s.walls.map((w) => [w.id, w])), now = new Map(walls.map((w) => [w.id, w]));
  return s.openings.map((o) => {
    const w = was.get(o.wall), n = now.get(o.wall); if (w === n) return o; if (turned.has(w.id)) return { ...o, out: o.out === -1 ? 1 : -1 };
    if (bent(w)) return o;   // follow() puts them where they belong
    const A = [n.a[0] - w.a[0], n.a[1] - w.a[1]], B = [n.b[0] - w.b[0], n.b[1] - w.b[1]], L = long(w), M = long(n); if (Math.hypot(A[0] - B[0], A[1] - B[1]) < 1e-6 || !Math.hypot(...A)) return o;
    const p = [w.a[0] + (w.b[0] - w.a[0]) * o.pos / L, w.a[1] + (w.b[1] - w.a[1]) * o.pos / L], pos = r3(Math.hypot(...B) ? dot(n.a, n.b, n.a, p) / (M || 1) : o.pos + M - L);
    return pos === o.pos ? o : { ...o, pos };
  });
}

/** The walls whose length is locked and is another one afterwards. For every change of the drawing, also those that are made elsewhere. */
export function lockedHurt(before, after) { const now = new Map(after.map((w) => [w.id, w])); return before.filter((w) => w.locked === true && now.has(w.id) && Math.abs(long(now.get(w.id)) - long(w)) > SAME).map((w) => w.id); }

/** What is broken in b that was whole in a, as an answer that says no, or null. whole: rooms that only got another place. turned: walls that are mirrored. mirror: a wall that ended on one may end on another one now.
    b can have walls that a does not have, and rooms with more or fewer corners: bend-wall.js. */
export function broken(a, b, { whole = new Set(), turned = new Set(), mirror = false } = {}) {
  const W = new Map(a.walls.map((w) => [w.id, w])), all = b.walls.filter((w) => W.get(w.id) !== w), changed = all.filter((w) => W.has(w.id)), round = [a.walls.filter(bent), b.walls.filter(bent)], isNew = new Set(all.map((w) => w.id)), at = (list, fails) => list.filter(fails).map((x) => x.id);
  let bad = lockedHurt(a.walls, b.walls); if (bad.length) return no("locked", { walls: bad });
  bad = at(changed, (w) => [...w.a, ...w.b].some((v) => Math.abs(v) > FAR)); if (bad.length) return no("far", { walls: bad });
  bad = at(changed, (w) => { const o = W.get(w.id), L = long(o); return long(w) < Math.min(LEAST, L) - 0.001 || (!turned.has(w.id) && dot(o.a, o.b, w.a, w.b) <= 0); }); if (bad.length) return no("short", { walls: bad });
  bad = at(changed, (w) => bent(w) && tooTight(w) && !tooTight(W.get(w.id))); if (bad.length) return no("tight", { walls: bad });
  const O = new Map(a.openings.map((o) => [o.id, o])), now = new Map(b.walls.map((w) => [w.id, w])), left = (o, w) => { if (!bent(w)) return Math.min(o.pos, long(w) - o.pos) - o.width / 2; const r = reach(w, o.width); return r ? Math.min(o.pos - r[0], r[1] - o.pos) + EDGE : -1; };
  bad = b.openings.filter((o) => isNew.has(o.wall) && left(o, now.get(o.wall)) < Math.min(EDGE, left(O.get(o.id), W.get(O.get(o.id).wall))) - 0.002);
  for (const w of round[1]) if (isNew.has(w.id)) { const l = b.openings.filter((o) => o.wall === w.id).sort((p, q) => p.pos - q.pos), s = l.map((o) => openingAt(w, o)); l.forEach((o, i) => { if (i && s[i].s0 < s[i - 1].s1 - 0.011 && O.get(o.id) !== o && o.sill < l[i - 1].sill + l[i - 1].height && l[i - 1].sill < o.sill + o.height && !bad.includes(o)) bad.push(o); }); } if (bad.length) return no("opening", { openings: bad.map((o) => o.id), walls: [...new Set(bad.map((o) => o.wall))] });

  const R = new Map(a.rooms.map((r) => [r.id, r])), other = b.rooms.filter((r) => R.get(r.id) !== r);
  bad = at(other.filter((r) => !whole.has(r.id)), (r) => {
    const P = r.p, was = R.get(r.id).p, S = sides(was), alike = P.length === was.length, along = (p, q) => round[1].some((w) => sideOf(w, p, q));
    return area(P) * area(was) <= 0 || Math.abs(area(P)) < SMALLEST || sides(P).some(([p, q], i) => alike && !along(p, q) && (len(p, q) < Math.min(LEAST, len(...S[i])) - 0.001 || (len(...S[i]) > NEAR && dot(...S[i], p, q) <= 0)))
      || sides(P).some(([p, q], i) => sides(P).some(([c, d], j) => j > i && crosses(p, q, c, d, 0.001))) || neck(P, round[1]) < Math.min(NARROW, neck(was, round[0])) - 0.001;
  });
  bad = bad.length ? bad : at(other, (r) => hasFloor(R.get(r.id).p, a.walls) && !hasFloor(r.p, b.walls)); if (bad.length) return no("room", { rooms: bad });

  // Where an end stood on a wall it stands on one still. A mirrored one may have come to another wall.
  bad = at(a.walls, (w) => [["a", w.a], ["b", w.b]].some(([k, p]) => a.walls.some((x) => x !== w && (isNew.has(w.id) || isNew.has(x.id)) && touches(p, x) && !(mirror ? b.walls.some((y) => y.id !== w.id && touches(now.get(w.id)[k], y, NEAR * 1.5)) : touches(now.get(w.id)[k], now.get(x.id), NEAR * 1.5)))));
  if (bad.length) return no("loose", { walls: bad });
  bad = at(other, (r) => bareOf(R.get(r.id).p, a.walls) < EDGE && bareOf(r.p, b.walls) > 0.1); if (bad.length) return no("open", { rooms: bad });
  const on = (x, y) => (bent(x) || bent(y) ? [y.a, y.b, middle(y)].every((q) => touches(q, x)) || [x.a, x.b, middle(x)].every((q) => touches(q, y)) : Math.abs(off(y.a, x.a, x.b)) < NEAR && Math.abs(off(y.b, x.a, x.b)) < NEAR && long(x) - bare(x.a, x.b, [y]).reduce((n, [p, q]) => n + q - p, 0) > EDGE);
  const through = (x, y) => (bent(x) || bent(y) ? flat(x).some((p) => flat(y).some((q) => crosses(p.a, p.b, q.a, q.b))) : crosses(x.a, x.b, y.a, y.b));
  for (const w of all) for (const x of b.walls) {
    if (x === w || (bent(w) || bent(x) ? clear(line(w), line(x)) && !touches(w.a, x) && !touches(w.b, x) : Math.min(w.a[0], w.b[0]) > Math.max(x.a[0], x.b[0]) + NEAR || Math.max(w.a[0], w.b[0]) < Math.min(x.a[0], x.b[0]) - NEAR || Math.min(w.a[1], w.b[1]) > Math.max(x.a[1], x.b[1]) + NEAR || Math.max(w.a[1], w.b[1]) < Math.min(x.a[1], x.b[1]) - NEAR)) continue;
    const o = W.get(w.id), y = W.get(x.id);
    if (through(w, x) && !(o && y && through(o, y))) return no("cross", { walls: [w.id, x.id] }); if (on(w, x) && !(o && y && on(o, y))) return no("covers", { walls: [w.id, x.id] });
  }
  for (const r of other) for (const q of b.rooms) if (q !== r && overlap(r.p, q.p) && !overlap(R.get(r.id).p, R.get(q.id).p)) return no("overlap", { rooms: [r.id, q.id] });
  // A wall that stayed is still in the same room, also one that stands by itself
  bad = at(b.walls, (w) => { if (isNew.has(w.id)) return false; const m = middle(w); return other.some((r) => { const P = R.get(r.id).p; return (well(P, m) && !contains(r.p, m) && !sides(r.p).some(([p, q]) => away(m, p, q) < NEAR)) || (well(r.p, m) && !contains(P, m) && !sides(P).some(([p, q]) => away(m, p, q) < NEAR)); }); });
  return bad.length ? no("cross", { walls: bad }) : null;
}

/** Another thickness, in metres. near: doors and windows that the thicker wall at a corner now reaches in over. */
export function thickness(s, ids, t) {
  if (!(t >= THICK[0] && t <= THICK[1])) return no("range"); t = r3(t);
  return each(s, ids, (p, chosen) => {
    const mine = new Set(chosen.map((w) => w.id)), walls = p.walls.map((w) => (mine.has(w.id) && w.t !== t ? { ...w, t } : w)), tight = walls.filter((w) => mine.has(w.id) && bent(w) && tooTight(w)).map((w) => w.id); if (tight.length) return no("tight", { walls: tight });
    const bad = p.rooms.filter((r) => hasFloor(r.p, p.walls) && !hasFloor(r.p, walls)).map((r) => r.id); if (bad.length) return no("room", { rooms: bad });
    const near = p.openings.filter((o) => { const w = p.walls.find((x) => x.id === o.wall), L = long(w); return chosen.some((x) => { if (x === w) return false; const gaps = [[w.a, o.pos], [w.b, L - o.pos]].filter(([e]) => touches(e, x)).map(([, g]) => g - o.width / 2); return gaps.some((g) => g < t / 2 - 0.001 && g >= x.t / 2 - 0.001); }); }).map((o) => o.id);
    return { ok: true, walls, rooms: p.rooms, openings: p.openings, more: { near } };
  });
}

/** The walls moved by [x, z] metres. A wall that others hold only goes sideways, with the walls that continue it, as in wall-slide.js; walls that nothing else holds go all the way.
    followed: walls that were not chosen and went along since they continue one that was. */
export function move(s, ids, by) {
  const d = (by || []).map(r3); if (d.length !== 2 || !d.every(Number.isFinite)) return no("range");   // a drawing is saved to the millimetre
  return each(s, ids, (p, chosen) => {
    const lines = [], line = new Set(); for (const w of chosen) if (!line.has(w.id)) { const l = lineOf(p.walls, w.id); if (!l) continue; lines.push(l); for (const id of l.ids) line.add(id); }
    const loose = new Set(), seen = new Set(), meet = (w, x) => touches(w.a, x) || touches(w.b, x) || touches(x.a, w) || touches(x.b, w);
    for (const w of p.walls) { if (seen.has(w)) continue; const group = [w]; seen.add(w); for (const x of group) for (const y of p.walls) if (!seen.has(y) && meet(x, y)) { seen.add(y); group.push(y); } if (group.every((x) => line.has(x.id))) for (const x of group) loose.add(x); }
    const go = (v) => (v[0] || v[1] ? { key: v.join(), at: (q) => [r4(q[0] + v[0]), r4(q[1] + v[1])] } : null), all = go(d), free = [...loose];
    const to = (q) => {
      if (free.some((w) => touches(q, w))) return all; const N = [];
      for (const l of lines) if (l.on(q) && !N.some((n) => Math.abs(n[0] * l.n[1] - n[1] * l.n[0]) < NEAR)) N.push(l.n);
      const k = N.length === 1 ? N[0][0] * d[0] + N[0][1] * d[1] : 0; return N.length > 1 ? all : N.length ? go([r3(N[0][0] * k), r3(N[0][1] * k)]) : null;
    };
    const x = carry(p, to), f = follow(p, x.walls, x.rooms, openingsIn(p, x.walls), { fill: false }), openings = f.openings; x.rooms = f.rooms; if ((d[0] || d[1]) && x.walls.every((w, i) => w === p.walls[i])) return no("along", { walls: chosen.map((w) => w.id) });
    const mine = new Set(chosen.map((w) => w.id));
    if (f.loose.length || f.hurt.length) return f.loose.length ? no("loose", { walls: f.loose }) : no("opening", { openings: f.hurt }); return broken(p, { ...x, openings }, x) || { ok: true, walls: x.walls, rooms: filled(p.rooms, x.rooms, x.walls), openings, more: { followed: [...line].filter((id) => !mine.has(id)) } };
  });
}

/** The corners of the box round the walls: [x0, z0, x1, z1]. ends: without how far a round wall stands out. */
export function boxOf(s, ids, ends = false) { const P = s.walls.filter((w) => ids.includes(w.id)).flatMap((w) => (ends ? [w.a, w.b] : line(w))), X = P.map((p) => p[0]), Z = P.map((p) => p[1]); return [Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z)]; }
/** Over an upright line at x = at (axis "x": left and right change places) or a lying one at z = at. */
function over(axis, at) { const k = axis === "z" ? 1 : 0; return (q) => { const u = [q[0], q[1]]; u[k] = r4(r3(2 * at) - q[k]); return u; }; }

/** The walls mirrored: axis "x" changes left and right, "z" up and down. at: where the line is, the middle of the walls when it is left out.
    copy: the walls are left and a mirrored copy is made; the line is then along the right or lower side when at is left out. */
export function mirror(s, ids, { axis = "x", at = null, copy: twin = false, ...more } = {}) {
  const box = boxOf(s, ids, !twin), k = axis === "z" ? 1 : 0; if (!Number.isFinite(box[0])) return no("none");
  const M = over(axis, Number.isFinite(at) ? at : twin ? box[k + 2] : (box[k] + box[k + 2]) / 2); if (twin) return copies(s, ids, M, true, more);
  return each(s, ids, (p, chosen) => {
    const mine = new Set(chosen), rest = p.walls.filter((w) => !mine.has(w)), way = { key: "m", at: M }, on = (q) => chosen.some((w) => touches(q, w));
    // Where a straight wall that is not chosen is cut in two at a chosen one, the cut may stay: the mirrored wall stands on it all the same
    const runs = new Map(), run = (w) => { if (!runs.has(w)) { const l = lineOf(rest, w.id); runs.set(w, (q) => !!l && l.on(q)); } return runs.get(w); };
    const hold = (w, q) => !mine.has(w) && run(w)(M(q)) && rest.some((x) => x !== w && touches(q, x));
    const x = carry(p, (q) => (on(q) ? way : null), hold), turned = new Set(p.walls.filter((w) => mine.has(w) || (on(w.a) && on(w.b) && !hold(w, w.a) && !hold(w, w.b))).map((w) => w.id)), f = follow(p, x.walls, x.rooms, openingsIn(p, x.walls, turned), { fill: false, skip: turned }), openings = f.openings;
    x.rooms = f.rooms; x.walls = x.walls.map((w) => (turned.has(w.id) && bent(w) ? { ...w, arc: -w.arc } : w)); if (f.loose.length || f.hurt.length) return f.loose.length ? no("loose", { walls: f.loose }) : no("opening", { openings: f.hurt });
    // First the rooms on both sides keep their place and get another size. When that cannot be done the rooms along the walls change places with each other.
    const beside = p.rooms.filter((r) => bareOf(r.p, chosen) < bareOf(r.p, []) - PIECE), swap = new Set(beside.map((r) => r.id));
    const swapped = p.rooms.map((r) => (swap.has(r.id) ? { ...r, p: r.p.map(M), ...(r.floors ? { floors: r.floors.map((f) => ({ ...f, p: f.p.map(M) })) } : {}), ...movedHoles(r, M) } : r));
    let first = null;
    for (const [rooms, whole] of [[x.rooms, x.whole], [swapped, swap]]) {
      const slant = x.walls.find((w, i) => { const o = p.walls[i]; return o !== w && !turned.has(w.id) && Math.abs(off(w.b, o.a, o.b) - off(w.a, o.a, o.b)) > NEAR; });
      const bad = slant ? no("loose", { walls: [slant.id] }) : broken(p, { walls: x.walls, rooms, openings }, { whole, turned, mirror: true }); first ||= bad;
      if (!bad) return { ok: true, walls: x.walls, rooms: filled(p.rooms, rooms, x.walls), openings };
    }
    return first;
  });
}

/** Copies of the walls [x, z] metres away, with their doors and windows and the rooms they are round. Where a wall stands already no other one is put on it.
    made: the ids of what is new. left: doors and windows that were not copied since a wall stood there. name(room): the name of the copy, or "". most: how many { walls, rooms, openings } the drawing can hold. */
export function copy(s, ids, by, more = {}) {
  const d = (by || []).map(r3); if (d.length !== 2 || !d.every(Number.isFinite) || !(d[0] || d[1])) return no("range");
  return copies(s, ids, (q) => [r4(q[0] + d[0]), r4(q[1] + d[1])], false, more);
}
function copies(s, ids, to, turned, { name = () => "", most = {} } = {}) {
  const own = (x) => JSON.parse(JSON.stringify(x));   // nothing in a copy is shared with what it was made from
  return each(s, ids, (p, chosen, now) => {
    const taken = new Set([...now.walls, ...now.rooms, ...now.openings].map((x) => x.id)), count = { v: now.walls.length, r: now.rooms.length, o: now.openings.length };
    const newId = (pre) => { let i = count[pre] + 1; while (taken.has(pre + i)) i++; taken.add(pre + i); return pre + i; };
    const round_ = p.rooms.filter((r) => { const open = bareOf(r.p, p.walls); return open < bareOf(r.p, []) / 2 + EDGE && bareOf(r.p, chosen) < open + EDGE; }), idOf = new Map(round_.map((r) => [r.id, newId("r")]));
    const walls = [], openings = [], left = [];
    for (const w of chosen) {
      const a = to(w.a), b = to(w.b), L = long(w), its = p.openings.filter((o) => o.wall === w.id), parts = bent(w) ? (p.walls.some((x) => bent(x) && [a, b, to(middle(w))].every((q) => touches(q, x))) ? [] : [[0, L]]) : bare(a, b, p.walls).filter(([x, y]) => y - x > PIECE), at = (v) => (v <= 0 ? a : v >= L ? b : [r4(a[0] + (b[0] - a[0]) * v / L), r4(a[1] + (b[1] - a[1]) * v / L)]), done = new Set();
      const inside = (w.inside || []).filter((x) => idOf.has(x.room)).map((x) => ({ ...x, room: idOf.get(x.room) }));
      for (const [x, y] of parts) {
        const { locked, inside: _, ...rest } = w, id = newId("v"), all = x <= 0 && y >= L; walls.push({ ...rest, id, a: at(x), b: at(y), ...(turned && bent(w) ? { arc: -w.arc } : {}), ...topsPart(w, x / L, y / L), ...(inside.length ? { inside } : {}) });
        for (const o of its) if (all || (o.pos - o.width / 2 >= x + EDGE - 0.001 && o.pos + o.width / 2 <= y - EDGE + 0.001)) { done.add(o); openings.push({ ...o, id: newId("o"), wall: id, pos: r3(o.pos - x), ent: null, ...(turned ? { out: o.out === -1 ? 1 : -1 } : {}) }); }
      }
      for (const o of its) if (!done.has(o)) left.push(o.id);
    }
    if (!walls.length) return no("covers", { walls: chosen.map((w) => w.id) });
    if (walls.some((w) => [...w.a, ...w.b].some((v) => Math.abs(v) > FAR))) return no("far", { walls: chosen.map((w) => w.id) });
    const rooms = round_.map((r) => { const { measured, written, accepted, ...rest } = r; return { ...rest, id: idOf.get(r.id), nameLabel: name(r) || "", area_id: null, p: r.p.map(to), ...(r.floors ? { floors: r.floors.map((f) => ({ ...f, p: f.p.map(to) })) } : {}), ...movedHoles(r, to) }; });
    for (const r of rooms) { const q = p.rooms.find((x) => overlap(r.p, x.p)); if (q) return no("overlap", { rooms: [round_.find((x) => idOf.get(x.id) === r.id).id, q.id] }); }
    for (const [k, n] of [["walls", walls.length], ["rooms", rooms.length], ["openings", openings.length]]) if (now[k].length + n > (most[k] ?? Infinity)) return no("many", { limit: k });
    return { ok: true, walls: [...p.walls, ...own(walls)], rooms: [...p.rooms, ...own(rooms)], openings: [...p.openings, ...own(openings)], more: { left, madeWalls: walls.map((w) => w.id), madeRooms: rooms.map((r) => r.id), madeOpenings: openings.map((o) => o.id) } };
  });
}

/** The length of the walls locked, or free again. */
export function lock(s, ids, on = true) {
  return each(s, ids, (p, chosen) => ({ ok: true, rooms: p.rooms, openings: p.openings, walls: p.walls.map((w) => { if (!chosen.includes(w) || (w.locked === true) === on) return w; const { locked, ...rest } = w; return on ? { ...rest, locked: true } : rest; }) }));
}
