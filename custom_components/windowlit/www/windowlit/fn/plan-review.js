/* Looks through a drawing for what is probably not meant, as a list: review(plan, home) → rows. mend(plan, home, key, choice) does what a row offers and gives a new drawing.
   Only counts: nothing here knows about the page, and what it is given is never changed, so Undo is the drawing that was.
   (plan-check.js is something else: it reads drawings that others have written.)

   A row: { key, sort, sure, storey, at: [x, z] or null, line: [[x, z], [x, z]] or null, text, fix, choices, walls, rooms, openings, items: [id], entity, area, meant }
     sort    gap: walls that nearly meet     double: walls on top of each other     overlap: rooms on top of each other     open: a side of a room without a wall, towards the outside
             outside: a door or a window that reaches out of its wall     noarea: a room without an area     noroom: an area without a room     unplaced: a device that is nowhere in the drawing     gone: a device that Home Assistant no longer has
             swing: a door that hits furniture     passage: a way through a room that is too narrow (clash-marks.js)
     sure    "sure" | "likely" | "maybe": how sure it is that somebody has to do something about it
     fix     { id, text } when there is only one reasonable answer, else null, and then the row is a question
     choices [{ id, text }], what can be answered. "fine" is always there but for what cannot be drawn: it is meant to be so, and the row is not shown again (kept.meant in the drawing)
   home: { hass, placed: entities that have been given a place by hand, links: (type) => the kinds of entity a piece of furniture can have, nameOf: (opening) => its name, clash: what stands in the way (clash-marks.js) }. Without areas or states in hass nothing is said about them:
   Home Assistant has not answered. The furniture that is kept beside the drawing is given in plan.items, as in unlinked.js. */
import { arcOf, lengthOf, nearest, pointAt, reach, straightPlan } from "./round-wall.js";
import { chooseArea, isPlotName, linkedPlan, outdoorAreas } from "./room-areas.js";
import { areaOf } from "./area-of.js";
import { bodyOf, inside } from "./planbuild.js";
import { convex } from "./over-rooms.js";
import { movedHoles } from "./floor-holes.js";
import { drawingItems } from "./drawing-items.js";
import { bodyIn, storeyAt } from "./storey-heights.js";
import { doorLik } from "./opening-type.js";
import { insideRooms } from "./surface-fields.js";
import { lockedHurt, move, no } from "./wall-many.js";
import { differences } from "./measure-choice.js";
import { partLight } from "./light-parts.js";
import { useByName } from "./room-use.js";
import { unlinked } from "./unlinked.js";
import { clashes } from "./clash-marks.js";
import { rows as leftRows } from "./left-behind.js";
import { say } from "./lang.js";

const { abs, cos, hypot, max, min, round, sin, PI } = Math;
/** In metres. NEAR: two points are the same. GAP: the widest gap that is nobody's doorway. SIDE: a room may be drawn this far from its wall. SHIFT: a room that overlaps by less was drawn a little too far. */
const NEAR = 0.02, GAP = 0.3, SIDE = 0.05, SHIFT = 0.5, EDGE = 0.05, REST = 0.1, OUT = 0.006;
const SURE = { sure: 0, likely: 1, maybe: 2 }, SORTS = ["outside", "gap", "double", "overlap", "open", "swing", "passage", "gone", "left", "noarea", "noroom", "unplaced"];
const r2 = (v) => round(v * 100) / 100 + 0, r3 = (v) => round(v * 1000) / 1000 + 0, far = (p, q) => hypot(q[0] - p[0], q[1] - p[1]), dot = (u, v) => u[0] * v[0] + u[1] * v[1], cross = (u, v) => u[0] * v[1] - u[1] * v[0], minus = (p, q) => [p[0] - q[0], p[1] - q[1]];
const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], cm = (v) => max(1, round(v * 100)), level = (x) => x.storey || 0, clamp = (v, a, b) => max(a, min(b, v)), sum = (l) => l.reduce((a, b) => a + b, 0);
const boxOf = (P) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const [x, z] of P) { if (x < a) a = x; if (x > c) c = x; if (z < b) b = z; if (z > d) d = z; } return [a, b, c, d]; }, apart = (a, b, by) => a[2] < b[0] - by || b[2] < a[0] - by || a[3] < b[1] - by || b[3] < a[1] - by;
const centre = (P) => { const [a, b, c, d] = boxOf(P), m = [(a + c) / 2, (b + d) / 2]; return inside(m, P) ? m : P.reduce((s, p) => [s[0] + p[0] / P.length, s[1] + p[1] / P.length], [0, 0]); };
const put = (list, x) => list.map((q) => (q.id === x.id ? x : q)), without = ({ id, a, b, arc, ...x }) => JSON.stringify(Object.entries(x).sort(([p], [q]) => (p < q ? -1 : 1)));

// ---------- the walls as straight pieces ----------
/** Every wall of the drawing in straight pieces, with the wall it is a part of: a round one is many. ends: which of its ends are ends of the wall itself. */
function piecesOf(plan, straight) {
  const W = new Map((plan.wallList || []).map((w) => [w.id, w])), out = [], many = new Map(); for (const x of straight.wallList || []) many.set(x.of || x.id, (many.get(x.of || x.id) || 0) + 1);
  const nr = new Map(); for (const x of straight.wallList || []) {
    const id = x.of || x.id, i = nr.get(id) || 0, L = far(x.a, x.b); nr.set(id, i + 1); if (L < 1e-6) continue; const u = [(x.b[0] - x.a[0]) / L, (x.b[1] - x.a[1]) / L];
    out.push({ w: W.get(id), id, a: x.a, b: x.b, L, u, n: [-u[1], u[0]], t: x.t || 0, storey: level(x), box: boxOf([x.a, x.b]), ends: [i === 0 ? "a" : null, i === many.get(id) - 1 ? "b" : null].filter(Boolean) });
  }
  return out;
}
const along = (e, p) => dot(minus(p, e.a), e.u), off = (e, p) => dot(minus(p, e.a), e.n);
const toward = (e, p) => far(p, [e.a[0] + e.u[0] * clamp(along(e, p), 0, e.L), e.a[1] + e.u[1] * clamp(along(e, p), 0, e.L)]);
const distance = (list, p) => min(...list.map((e) => toward(e, p)));

// ---------- changes. Each gives a new drawing, or null when it cannot be done ----------
/** The doors of wall w in the wall it becomes, where they were. null when one has no room left. */
function refit(plan, w, w1, only = () => true) {
  const out = []; for (const o of plan.openings || []) { if (o.wall !== w.id || !only(o)) { out.push(o); continue; } const room = reach(w1, o.width), s = nearest(w1, pointAt(w, o.pos).p).s; if (!room || s < room[0] - NEAR || s > room[1] + NEAR) return null; const pos = r3(clamp(s, ...room)); out.push(abs(pos - o.pos) < 0.0015 && w1.id === w.id ? o : { ...o, wall: w1.id, pos }); }
  return out;
}
/** One end of a wall at another place, and the corners of rooms that lay there. */
function setEnd(plan, id, end, to, { rooms = true } = {}) {
  const w = plan.wallList.find((x) => x.id === id), from = w[end], p = to.map(r2), w1 = { ...w, [end]: p }; if (lengthOf(w1) < REST) return null;
  const openings = refit(plan, w, w1); if (!openings) return null; const go = (q) => (far(q, from) < NEAR ? p : q), hit = (r) => rooms && level(r) === level(w) && r.p.some((q) => far(q, from) < NEAR);
  return { ...plan, wallList: put(plan.wallList, w1), openings, room: (plan.room || []).map((r) => (hit(r) ? { ...r, p: r.p.map(go), ...(r.floors ? { floors: r.floors.map((f) => ({ ...f, p: f.p.map(go) })) } : {}), ...movedHoles(r, go) } : r)) };
}
const collide = (a, b) => abs(a.pos - b.pos) < (a.width + b.width) / 2 - 0.011 && !((a.sill || 0) + a.height <= (b.sill || 0)) && !((b.sill || 0) + b.height <= (a.sill || 0));
/** Doors and windows of wall x in wall y instead. One that is there already, in the same place, is the same one and keeps its device. */
function moveDoors(plan, x, y, which = () => true) {
  let list = plan.openings || []; for (const o of list.filter((q) => q.wall === x.id && which(q))) {
    const s = nearest(y, pointAt(x, o.pos).p).s, room = reach(y, o.width); if (!room || s < room[0] - NEAR || s > room[1] + NEAR) return null;
    // The front of the other wall can be on its other side.
    const turned = dot(pointAt(x, o.pos).n, pointAt(y, s).n) < 0, now = { ...o, wall: y.id, pos: r3(clamp(s, ...room)), ...(turned ? { out: o.out === -1 ? 1 : -1 } : {}) }, there = list.filter((q) => q.wall === y.id && collide(q, now));
    if (!there.length) { list = put(list, now); continue; }
    if (there.length > 1 || there[0].type !== o.type || abs(there[0].pos - now.pos) > 0.1 || (o.ent && there[0].ent && o.ent !== there[0].ent)) return null;
    list = list.filter((q) => q !== o); if (o.ent && !there[0].ent) list = put(list, { ...there[0], ent: o.ent });
  }
  return { ...plan, openings: list };
}
/** Wall x taken away since y stands there. */
function dropWall(plan, x, y) { const next = moveDoors(plan, x, y); return next && { ...next, wallList: next.wallList.filter((w) => w.id !== x.id) }; }
const newId = (pre, list) => { let i = list.length + 1; while (list.some((x) => x.id === pre + i)) i++; return pre + i; };
/** Side i of a ring on another line { a, u }, with the sides beside it longer or shorter. */
function moveSide(P, i, line) {
  const N = P.length, meet = (p, q) => { const v = minus(q, p), D = cross(v, line.u); if (abs(D) < 0.05 * hypot(...v)) return null; const k = cross(minus(line.a, p), line.u) / D; return [r2(p[0] + v[0] * k), r2(p[1] + v[1] * k)]; };
  const a = meet(P[(i + N - 1) % N], P[i]), b = meet(P[(i + 2) % N], P[(i + 1) % N]); if (!a || !b || dot(minus(b, a), minus(P[(i + 1) % N], P[i])) <= 0) return null;
  return P.map((p, k) => (k === i ? a : k === (i + 1) % N ? b : p));
}

// ---------- areas of rings ----------
function clip(P, Q) {
  const way = Math.sign(area2(Q)) || 1; let out = P;
  for (let i = 0; i < Q.length && out.length; i++) {
    const a = Q[i], v = minus(Q[(i + 1) % Q.length], a), at = out.map((p) => cross(v, minus(p, a)) * way), next = [];
    out.forEach((p, k) => { const m = (k + 1) % out.length, q = out[m], s = at[k], t = at[m]; if (s >= 0) next.push(p); if ((s > 0 && t < 0) || (s < 0 && t > 0)) next.push([p[0] + (q[0] - p[0]) * s / (s - t), p[1] + (q[1] - p[1]) * s / (s - t)]); }); out = next;
  }
  return out;
}
function area2(P) { let s = 0; P.forEach((p, i) => { s += cross(p, P[(i + 1) % P.length]); }); return s; }
/** What two rooms share: { area, box }, or null when it is no more than what rounding gives. parts: a room as convex rings. */
function shared(A, B) {
  let area = 0; const P = []; for (const a of A) for (const b of B) { const q = clip(a, b), s = q.length > 2 ? abs(area2(q)) / 2 : 0; if (s > 1e-5) { area += s; P.push(...q); } }
  if (area < 0.03) return null; const box = boxOf(P), wide = area / max(box[2] - box[0], box[3] - box[1]); return wide > 0.025 ? { area, box, wide } : null;
}

// ---------- the list ----------
/** What is probably not meant in a drawing, what is most sure first. all: also the rows that somebody has said are meant, with meant: true. */
export function review(plan, home = {}, { all = false } = {}) { return build(plan, home).filter((r) => all || !r.meant).map(({ acts, ...r }) => r); }

/** Does what a row offers. choice: the id of its fix or of one of its choices, or "ask" for a row that was meant and is to be asked about again.
    The answer is as in wall-many.js and measure-choice.js: { ok: true, walls, rooms, openings, follows, sizes, breaks, mends }, and here also plan: the whole drawing, and fresh: rows that are there since then.
    Or { ok: false, why, walls, rooms, openings } with what is in the way: "gone" the row is not there any more, "no" it has no such answer, "worse" it would break something else, "locked" a wall with a locked length would get another one. */
export function mend(plan, home, key, choice) {
  const was = build(plan, home), row = was.find((r) => r.key === key); if (!row) return no("gone"); const parts = (q) => ({ walls: q.wallList || [], rooms: q.room || [], openings: q.openings || [] }), yes = (next, fresh = []) => ({ ok: true, ...parts(next), ...differences(parts(plan), parts(next)), plan: next, fresh });
  const meant = plan.kept?.meant || []; if (choice === "fine" || choice === "ask") return row.choices.some((c) => c.id === "fine") ? yes(keepMeant(plan, choice === "fine" ? [...new Set([...meant, key])] : meant.filter((k) => k !== key))) : no("no");
  const act = row.acts[choice ?? row.fix?.id], next = act && act(); if (!next) return no("no"); const held = lockedHurt(parts(plan).walls, parts(next).walls); if (held.length) return no("locked", { walls: held });
  insideRoomsOf(next, plan); const had = new Set(was.map((r) => r.key)), fresh = build(next, home).filter((r) => !had.has(r.key) && !r.meant);
  const bad = fresh.filter((r) => ["outside", "double", "overlap"].includes(r.sort)), every = (k) => [...new Set(bad.flatMap((r) => r[k]))];
  return bad.length ? no("worse", { walls: every("walls"), rooms: every("rooms"), openings: every("openings") }) : yes(next, fresh.map(({ acts, ...r }) => r));
}
function keepMeant(plan, list) { const { meant, ...kept } = plan.kept || {}; if (list.length) kept.meant = list; const next = { ...plan, kept }; if (!Object.keys(kept).length) delete next.kept; return next; }
/** A side of a wall that was painted for a room that is gone. The walls are new objects first: the old drawing is left alone. */
function insideRoomsOf(next, plan) { if (next.room.length === plan.room.length) return; next.wallList = next.wallList.map((w) => (w.inside ? { ...w } : w)); insideRooms(next); }

function build(plan, home) {
  const p = { ...plan, wallList: plan?.wallList || [], room: plan?.room || [], openings: plan?.openings || [] }, straight = straightPlan(p), all = piecesOf(p, straight), rows = [], meant = new Set(Array.isArray(p.kept?.meant) ? p.kept.meant : []);
  const nr = new Map(p.wallList.map((w, i) => [w.id, i + 1])), c = {
    p, home, straight, all, floors: new Map(), wall: (w) => say("wall {n}", { n: nr.get(w.id) }), room: (r) => say(r.nameLabel || "a room without a name"),
    door: (o) => home.nameOf?.(o) || say(doorLik(o.type) ? "Door {n}" : "Window {n}", { n: p.openings.filter((x) => doorLik(x.type) === doorLik(o.type)).indexOf(o) + 1 }),
    /** acts: { id: [text, what it does] }. one: the act that is the only reasonable answer. */
    add(sort, sure, id, row, acts = {}, one = null, fine = "It is meant to be so") {
      const key = sort + ":" + id; if (rows.some((r) => r.key === key)) return; const list = Object.entries(acts).filter(([, a]) => a).map(([k, [text]]) => ({ id: k, text }));
      const text = row.entity ? row.text : row.text.charAt(0).toUpperCase() + row.text.slice(1);   // "Wall 5 and wall 3 …". A device is written as it is called
      rows.push({ key, sort, sure, storey: 0, at: null, line: null, walls: [], rooms: [], openings: [], items: [], entity: null, area: null, ...row, text, fix: one && acts[one] ? { id: one, text: acts[one][0] } : null, choices: [...list, ...(fine ? [{ id: "fine", text: say(fine) }] : [])], meant: meant.has(key), acts: Object.fromEntries(Object.entries(acts).filter(([, a]) => a).map(([k, a]) => [k, a[1]])) });
    } };
  for (const e of all) { if (!c.floors.has(e.storey)) c.floors.set(e.storey, []); c.floors.get(e.storey).push(e); }
  doors(c); gaps(c); doubles(c); overlaps(c); openSides(c, rows); clashes(c); areas(c); devices(c); leftRows(c);
  return rows.map((r, i) => [r, i]).sort(([a, i], [b, j]) => SURE[a.sure] - SURE[b.sure] || SORTS.indexOf(a.sort) - SORTS.indexOf(b.sort) || a.storey - b.storey || i - j).map(([r]) => r);
}

// ---------- doors and windows ----------
function doors(c) {
  const { p } = c, W = new Map(p.wallList.map((w) => [w.id, w])), away = (o) => ({ ...p, openings: p.openings.filter((x) => x !== o) });
  for (const o of p.openings) {
    const w = W.get(o.wall); if (!w) { c.add("outside", "sure", o.id, { openings: [o.id], text: say("{a} belongs to a wall that is no longer there.", { a: c.door(o) }) }, { away: [say("Remove it"), () => away(o)] }, null, null); continue; }
    const L = lengthOf(w), room = reach(w, o.width), h = o.width / 2, out = max(h - o.pos, o.pos + h - L); if (out <= OUT) continue;   // a chord is a little shorter than its part of a round wall: nothing that counts here
    const at = pointAt(w, o.pos).p, free = (list, x) => !list.some((q) => q.id !== x.id && q.wall === x.wall && collide(q, x)), acts = {};
    // Where it is drawn another wall can go on: then it belongs there, all of it.
    const next = p.wallList.find((v) => { if (v === w || level(v) !== level(w)) return false; const q = nearest(v, at), r = reach(v, o.width); return q.d < NEAR && !q.past && r && q.s >= r[0] - 0.001 && q.s <= r[1] + 0.001 && abs(dot(q.u, pointAt(w, o.pos).u)) > 0.999; });
    if (next) { const y = moveDoors(p, w, next, (q) => q === o); if (y && y.openings.length === p.openings.length) acts.next = [say("Put it in {a}, where it is drawn", { a: c.wall(next) }), () => y]; }
    const pos = room && r3(clamp(o.pos, ...room)), x = room && { ...o, pos }; if (x && free(p.openings, x)) acts.slide = [say("Move it {n} cm, into the wall", { n: cm(abs(pos - o.pos)) }), () => ({ ...p, openings: put(p.openings, x) })];
    // The wall that goes on from this one has a place for it too when it stands across the end between them.
    if (!acts.next && x) { const end = o.pos > L / 2 ? w.b : w.a, on = p.wallList.find((v) => v !== w && level(v) === level(w) && [v.a, v.b].some((q) => far(q, end) < NEAR) && abs(dot(nearest(v, end).u, nearest(w, end).u)) > 0.999), r = on && reach(on, o.width), s = r && r3(clamp(nearest(on, at).s, ...r)), y = r && { ...o, wall: on.id, pos: s, ...(dot(nearest(on, end).n, nearest(w, end).n) < 0 ? { out: o.out === -1 ? 1 : -1 } : {}) }; if (y && free(p.openings, y)) acts.over = [say("Put it in {a}", { a: c.wall(on) }), () => ({ ...p, openings: put(p.openings, y) })]; }
    acts.away = [say("Remove it"), () => away(o)]; const ways = ["next", "slide", "over"].filter((k) => acts[k]);
    c.add("outside", "sure", o.id, { storey: level(w), at, openings: [o.id], walls: [w.id], text: room ? say("{a} reaches {n} cm out of {b}.", { a: c.door(o), n: cm(out), b: c.wall(w) }) : say("{a} is wider than {b}.", { a: c.door(o), b: c.wall(w) }) }, acts, acts.next ? "next" : ways.length === 1 ? ways[0] : null, null);
  }
}

// ---------- walls that nearly meet ----------
function gaps(c) {
  const { p } = c;
  for (const list of c.floors.values()) {
    const of = new Map(); for (const e of list) { if (!of.has(e.w)) of.set(e.w, []); of.get(e.w).push(e); }
    const entries = [...of].map(([w, l]) => [w, l, boxOf(l.flatMap((e) => [e.a, e.b]))]);
    const close = (w, q, by, candidates = entries) => candidates.filter(([v, , b]) => {
      return v !== w && q[0] >= b[0] - by && q[0] <= b[2] + by && q[1] >= b[1] - by && q[1] <= b[3] + by;
    });
    const free = (w, q, candidates) => !close(w, q, NEAR, candidates).some(([, l]) => distance(l, q) <= NEAR), joined = (w, v) => [w.a, w.b].some((q) => distance(of.get(v), q) <= NEAR) || [v.a, v.b].some((q) => distance(of.get(w), q) <= NEAR);
    for (const [w] of of) for (const end of ["a", "b"]) {
      const q = w[end], round0 = close(w, q, GAP); if (!round0.length || !free(w, q, round0)) continue;
      const all = round0.map(([v, l]) => [v, distance(l, q)]).filter(([v, d]) => d <= GAP + 1e-6 && !joined(w, v)).sort((x, y) => x[1] - y[1]).filter(([, d], i, l) => d < l[0][1] + NEAR); if (!all.length) continue;
      // Where two walls meet both are as near: the one that this wall can be joined to counts.
      const tries = all.map(([v, d]) => {
        const near = nearest(v, q), end2 = far(near.p, v.a) < NEAR ? "a" : far(near.p, v.b) < NEAR ? "b" : null, loose = end2 && free(v, v[end2]), acts = {}, join = joinWalls(p, w, end, v, end2, loose); if (join) return { v, d, near, one: "join", acts: { join: [say("Let them meet"), () => join] }, good: 2 };
        for (const [k, x, y] of [["first", w, v], ["second", v, w]]) { const to = slideOnto(p, x, y, w, end, v, end2); if (to) acts[k] = [say("Move {a} {n} cm", { a: c.wall(x), n: cm(to.by) }), () => to.plan]; }
        const good = Object.keys(acts).length ? 1 : 0, turn = !arcOf(w) && setEnd(p, w.id, end, near.p); if (turn) acts.turn = [say("Move only the end of {a}", { a: c.wall(w) }), () => turn]; return { v, d, near, one: null, acts, good };
      }), { v, d, near, one, acts } = tries.reduce((x, y) => (y.good > x.good ? y : x)), n = cm(d);
      const pair = [w, v].sort((x, y) => c.all.findIndex((e) => e.w === x) - c.all.findIndex((e) => e.w === y));
      c.add("gap", d <= 0.12 ? "sure" : "likely", `${pair[0].id}|${pair[1].id}|${n}`, { storey: level(w), at: mid(q, near.p), line: [q, near.p], walls: [w.id, v.id], text: say("There is a gap of {n} cm between {a} and {b}.", { n, a: c.wall(w), b: c.wall(v) }) }, acts, one);
    }
  }
}
/** Two walls that nearly meet, joined in the only way that turns neither of them: along their own lines. null when they lie beside each other, or when something is in the way. */
function joinWalls(p, w, end, v, end2, loose) {
  const at = (x, e) => ({ a: x[e], u: nearest(x, x[e]).u }), P = at(w, end), near = nearest(v, w[end]), Q = { a: near.p, u: near.u }, D = cross(P.u, Q.u), side = minus(w[end], near.p);
  if (abs(D) < 0.1) { if (!end2 || abs(dot(side, near.n)) > NEAR) return null; return arcOf(w) ? (loose && !arcOf(v) ? setEnd(p, v.id, end2, w[end]) : null) : setEnd(p, w.id, end, v[end2]); }   // one straight line: the first wall goes on to the second
  if (arcOf(w)) return loose && !arcOf(v) ? joinRound(p, v, end2, w, end) : null;
  const k = cross(minus(Q.a, P.a), Q.u) / D, X = [P.a[0] + P.u[0] * k, P.a[1] + P.u[1] * k], on = nearest(v, X); if (abs(k) > 2 * GAP) return null;
  if (on.d < NEAR) return setEnd(p, w.id, end, on.past || on.s < NEAR || lengthOf(v) - on.s < NEAR ? v[on.s < lengthOf(v) / 2 ? "a" : "b"] : on.p);
  if (!loose || arcOf(v) || far(X, v[end2]) > 2 * GAP) return null; const one = setEnd(p, w.id, end, X); return one && setEnd(one, v.id, end2, X);
}
/** A straight wall that goes on to the end of a round one, which stays. */
function joinRound(p, v, end, w, end2) { const u = nearest(v, v[end]).u, d = minus(w[end2], v[end]); return abs(cross(u, d)) < NEAR ? setEnd(p, v.id, end, w[end2]) : null; }
/** Walls beside each other: x sideways onto the line of y, with the rooms and the walls it holds, and then the ends together. */
function slideOnto(p, x, y, w, end, v, end2) {
  if (arcOf(x) || arcOf(y) || !end2) return null; const { n } = nearest(y, y.a), by = dot(minus(y.a, x.a), n), go = [n[0] * by, n[1] * by]; if (abs(cross(nearest(x, x.a).u, nearest(y, y.a).u)) > 0.02 || abs(by) < 0.01) return null;
  const m = move({ walls: p.wallList, rooms: p.room, openings: p.openings }, [x.id], go); if (!m.ok) return null; const next = { ...p, wallList: m.walls, room: m.rooms, openings: m.openings }, W = m.walls.find((q) => q.id === w.id), V = m.walls.find((q) => q.id === v.id);
  const plan = far(W[end], V[end2]) < 0.005 ? next : setEnd(next, w.id, end, V[end2]); return plan && { plan, by: abs(by) };
}

// ---------- walls on top of each other ----------
function doubles(c) {
  const { p } = c, pairs = new Map();
  for (const list of c.floors.values()) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const e = list[i], f = list[j], wide = (e.t + f.t) / 2; if (e.w === f.w || apart(e.box, f.box, wide) || abs(cross(e.u, f.u)) > 0.02) continue;
    const [s0, s1] = [along(e, f.a), along(e, f.b)].sort((x, y) => x - y), from = max(0, s0), to = min(e.L, s1); if (to - from < 0.01) continue;
    const m = [e.a[0] + e.u[0] * (from + to) / 2, e.a[1] + e.u[1] * (from + to) / 2], d = abs(off(f, m)); if (d >= wide - NEAR && d > NEAR) continue;
    if (bodyOf(p, e.w) !== bodyOf(p, f.w)) continue;   // a garage beside the house has a wall of its own there
    const key = e.id + "|" + f.id, q = pairs.get(key) || { x: e.w, y: f.w, long: 0, d: 0, at: m, best: 0, ends: [] }; q.long += to - from; q.d = max(q.d, d); if (to - from > q.best) { q.best = to - from; q.at = m; } q.ends.push([e.a[0] + e.u[0] * from, e.a[1] + e.u[1] * from], [e.a[0] + e.u[0] * to, e.a[1] + e.u[1] * to]); pairs.set(key, q);
  }
  for (const [key, { x, y, long, d, at, ends }] of pairs) {
    if (long < (arcOf(x) || arcOf(y) ? SHIFT : 0.1) + NEAR) continue;   // a round wall that goes on from a straight one lies along it for a while
    const line = d <= NEAR, within = (a, b) => [a.a, a.b, pointAt(a, lengthOf(a) / 2).p].every((q) => { const r = nearest(b, q); return r.d <= d + NEAR && r.past <= NEAR; }), same = without(x) === without(y), acts = {}, xin = within(x, y), yin = within(y, x);
    const drop = (a, b) => { const next = dropWall(p, a, b); return next && [say("Keep {a}, remove {b}", { a: c.wall(b), b: c.wall(a) }), () => next]; }; let one = null;
    if (yin) acts.first = drop(y, x); if (xin) acts.second = drop(x, y);
    if (line && same) { if (acts.first) one = "first"; else if (acts.second && !yin) one = "second"; }
    if (line && !xin && !yin) { const next = shorten(p, y, x) || shorten(p, x, y); if (next) { acts.short = [say("Let one end where the other begins"), () => next]; if (same) one = "short"; } }
    c.add("double", line ? "sure" : "likely", key, { storey: level(x), at, line: [ends[0], ends[ends.length - 1]], walls: [x.id, y.id], text: line ? say("{a} and {b} are on top of each other for {n} cm.", { a: c.wall(x), b: c.wall(y), n: cm(long) }) : say("{a} and {b} are only {n} cm apart, so one stands in the other.", { a: c.wall(x), b: c.wall(y), n: cm(d) }) }, acts, one);
  }
}
/** Wall x made shorter, so that it ends where y begins. Its doors in the part that y has go to y. */
function shorten(p, x, y) {
  if (arcOf(x) || arcOf(y)) return null; const end = nearest(y, x.a).past <= NEAR && nearest(y, x.a).d <= NEAR ? "a" : "b", stop = [y.a, y.b].find((q) => { const r = nearest(x, q); return r.d <= NEAR && r.s > NEAR && r.s < lengthOf(x) - NEAR; }); if (!stop) return null;
  const s = nearest(x, stop).s, mine = (o) => (end === "a" ? o.pos < s : o.pos > s), next = moveDoors(p, x, y, mine); return next && setEnd(next, x.id, end, stop, { rooms: false });
}

// ---------- rooms on top of each other ----------
function overlaps(c) {
  const R = c.straight.room.map((r, i) => ({ r: c.p.room[i], P: r.p, box: boxOf(r.p), parts: null })), parts = (x) => (x.parts ||= convex(x.P));
  for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) {
    const A = R[i], B = R[j]; if (level(A.r) !== level(B.r) || apart(A.box, B.box, -NEAR)) continue; const s = shared(parts(A), parts(B)); if (!s) continue;
    const size = (x) => abs(area2(x.P)) / 2, small = size(A) < size(B) ? A : B, big = small === A ? B : A, all = s.area > 0.95 * size(small), acts = {}, one = all ? null : follow(c, A, B, s, acts);
    c.add("overlap", all ? "likely" : "sure", `${A.r.id}|${B.r.id}`, { storey: level(A.r), at: [(s.box[0] + s.box[2]) / 2, (s.box[1] + s.box[3]) / 2], rooms: [A.r.id, B.r.id], text: all ? say("{a} lies inside {b}, so that floor is counted twice.", { a: c.room(small.r), b: c.room(big.r) }) : say("{a} and {b} are on top of each other: {n} m².", { a: c.room(A.r), b: c.room(B.r), n: r2(s.area) }) }, acts, one);
  }
}
const sidesOf = (P) => P.map((a, i) => { const b = P[(i + 1) % P.length], L = far(a, b) || 1; return { i, a, b, L, u: [(b[0] - a[0]) / L, (b[1] - a[1]) / L] }; });
/** A room that goes a little too far: its side goes to the side of the other one. The one that has a wall is right. */
function follow(c, A, B, s, acts) {
  if (s.wide > SHIFT || A.P !== A.r.p || B.P !== B.r.p) return null; const list = c.floors.get(level(A.r)) || [], hasWall = (e) => sum(bareOf(e, list).map(([x, y]) => y - x)) < e.L / 2, ways = [];
  for (const e of sidesOf(A.P)) for (const f of sidesOf(B.P)) {
    if (e.L < 0.1 || f.L < 0.1 || abs(cross(e.u, f.u)) > 0.02) continue; const n = [-e.u[1], e.u[0]], d = abs(dot(minus(f.a, e.a), n)); if (d < 0.01 || d > SHIFT + NEAR || abs(d - s.wide) > 0.1) continue;
    const [x, y] = [dot(minus(f.a, e.a), e.u), dot(minus(f.b, e.a), e.u)].sort((p, q) => p - q); if (min(e.L, y) - max(0, x) < 0.1) continue;
    for (const [me, side, line, other] of [[A, e, f, B], [B, f, e, A]]) { const P = moveSide(me.P, side.i, line); if (P && !shared(convex(P), other.parts) && abs(area2(P)) > 0.5) ways.push({ me, P, d, stands: hasWall(line), mine: hasWall(side) }); }
  }
  const best = (x) => ways.filter((q) => q.me === x).sort((p, q) => p.d - q.d)[0], a = best(A), b = best(B), act = (q) => q && [say("Make {a} {n} cm smaller", { a: c.room(q.me.r), n: cm(q.d) }), () => ({ ...c.p, room: put(c.p.room, { ...q.me.r, p: q.P }) })];
  acts.first = act(a); acts.second = act(b); const right = (q) => q && q.stands && !q.mine; return right(a) && !right(b) ? "first" : right(b) && !right(a) ? "second" : null;
}

// ---------- sides without a wall ----------
/** The stretches of a side where no wall stands, in metres from its start. */
function bareOf(e, list, near = SIDE) {
  const n = [-e.u[1], e.u[0]], box = boxOf([e.a, e.b]); let left = [[0, e.L]];
  for (const w of list) {
    if (apart(box, w.box, near)) continue;
    const [[from, p], [to, q]] = [w.a, w.b].map((v) => [dot(minus(v, e.a), e.u), dot(minus(v, e.a), n)]).sort((x, y) => x[0] - y[0]); if (min(abs(p), abs(q)) > near && p * q > 0) continue;
    const x0 = max(0, from), x1 = min(e.L, to), at = (v) => abs(p + (q - p) * (v - from) / (to - from)); if (x1 - x0 < 1e-6 || max(at(x0), at(x1)) > near) continue;   // how far apart they are where they lie beside each other
    left = left.flatMap(([x, y]) => (to <= x || from >= y ? [[x, y]] : [[x, from], [to, y]].filter(([p, q]) => q - p > SIDE)));
  }
  return left;
}
/** Out in the open: from here one can look away past all walls in more than one direction out of four. */
function outdoors(q, list) {
  let away = 0; const N = 24; for (let i = 0; i < N; i++) { const v = (i + 0.37) / N * 2 * PI, d = [cos(v), sin(v)]; if (!list.some((e) => { const D = cross(d, e.u); if (abs(D) < 1e-9) return false; const g = minus(e.a, q), t = cross(g, e.u) / D, s = cross(g, d) / D; return t > 0 && s >= -NEAR && s <= e.L + NEAR; })) away++; }
  return away > N / 4;
}
function openSides(c, rows) {
  const { p } = c;
  c.straight.room.forEach((s, i) => {
    const r = p.room[i], list = c.floors.get(level(r)), k = bodyOf(p, r); if (!list || r.type === "balcony" || k?.open || k?.type === "carport" || k?.type === "patioRoof" || useByName(r.nameLabel) === "outdoors") return;   // no walls at all on a floor: nobody has begun with them
    const way = Math.sign(area2(s.p)) || 1, mates = c.straight.room.filter((x) => x !== s && level(x) === level(s)); let whole = null;
    for (const e of sidesOf(s.p)) for (const [from, to] of bareOf(e, list)) {
      if (to - from <= REST) continue; const at = (v, d = 0) => [e.a[0] + e.u[0] * v + e.u[1] * d * way, e.a[1] + e.u[1] * v - e.u[0] * d * way], N = max(3, Math.ceil((to - from) / 0.25)), open = [];
      for (let m = 0; m < N; m++) { const v = from + (to - from) * (m + 0.5) / N, q = at(v, 0.15); if (!mates.some((x) => inside(q, x.p)) && outdoors(q, list)) open.push(v); } if (!open.length) continue;
      const step = (to - from) / N / 2, x = max(from, open[0] - step), y = min(to, open[open.length - 1] + step), A = at(x), B = at(y), M = mid(A, B); if (y - x <= REST) continue;
      if (y - x <= GAP + SIDE && rows.some((g) => g.sort === "gap" && g.storey === level(r) && far(g.at, M) < GAP + 0.1)) continue;   // the gap says it already
      const beside = list.find((w) => !arcOf(w.w) && abs(cross(w.u, e.u)) < 0.02 && abs(off(w, M)) <= GAP && min(w.L, max(along(w, A), along(w, B))) - max(0, min(along(w, A), along(w, B))) > 0.8 * (y - x)), acts = {}, id = `${r.id}|${round(M[0] * 10)}|${round(M[1] * 10)}`, place = { storey: level(r), at: M, line: [A, B], rooms: [r.id] };
      if (beside) { const P = s.p === r.p && moveSide(r.p, e.i, beside), next = P && !mates.some((q) => shared(convex(P), convex(q.p))) && { ...p, room: put(p.room, { ...r, p: P }) }; if (next) acts.side = [say("Let the room go to the wall"), () => next]; c.add("open", "likely", id, { ...place, walls: [beside.id], text: say("A side of {a} is {n} cm from {b}.", { a: c.room(r), n: cm(abs(off(beside, M))), b: c.wall(beside.w) }) }, acts, "side"); continue; }
      whole ||= usualWall(list); acts.wall = [say("Add a wall there"), () => ({ ...p, wallList: [...p.wallList, { id: newId("v", p.wallList), a: A.map(r2), b: B.map(r2), t: whole, storey: level(r), ...(r.body ? { body: r.body } : {}) }] })];
      c.add("open", "likely", id, { ...place, text: say("{a} has no wall towards the outside for {n} cm.", { a: c.room(r), n: cm(y - x) }) }, acts, null, "It is open there");
    }
  });
}
/** The thickness most metres of wall have on a floor. */
function usualWall(list) { const by = new Map(); for (const e of list) by.set(e.t, (by.get(e.t) || 0) + e.L); return [...by].sort((a, b) => b[1] - a[1])[0]?.[0] || 0.15; }

// ---------- rooms and areas ----------
const plain = (s) => " " + String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim() + " ";
/** One name is a part of the other, in whole words: "Hall" and "Hall downstairs". */
const alike = (a, b) => { const x = plain(a), y = plain(b); return x.trim() && y.trim() ? x.includes(y) || y.includes(x) : false; };
/** A light that is drawn or waits to be placed as a lamp of its own, as lamps3d.js counts them. */
const isLamp = (h, e) => e.startsWith("light.") && !!h.states?.[e] && !h.states[e].attributes?.entity_id && !partLight(h, e);
function areas(c) {
  const { p } = c, h = c.home.hass, list = Object.values(h?.areas || {}).filter((a) => a && a.area_id); if (!list.length) return;
  const now = linkedPlan(p, h.areas), byId = new Map(list.map((a) => [a.area_id, a])), taken = new Set(now.room.map((r) => r.area_id).filter(Boolean)), plot = new Set([...outdoorAreas(p, h.areas), ...(p.plot?.area_id ? [p.plot.area_id] : [])]);
  const lost = p.room.filter((r, i) => r.type !== "balcony" && (now.room[i].area_id ? !byId.has(now.room[i].area_id) : !r.noArea)), none = p.room.filter((r, i) => r.noArea && !now.room[i].area_id);
  // An area with the name of a room that is to have no area is left alone, as are the garden and the plot.
  const vacant = list.filter((a) => !taken.has(a.area_id) && !plot.has(a.area_id) && !isPlotName(a.name) && !none.some((r) => plain(r.nameLabel) === plain(a.name)));
  const link = (r, a) => () => { const x = { ...r }; chooseArea(x, a); return { ...p, room: put(p.room, x) }; }, names = (r) => vacant.filter((a) => alike(r.nameLabel, a.name)), only = (r) => { const l = names(r); return l.length === 1 && lost.filter((q) => alike(q.nameLabel, l[0].name)).length === 1 ? l[0] : null; };
  for (const r of lost) {
    const a = only(r), first = names(r), acts = Object.fromEntries([...first, ...vacant.filter((x) => !first.includes(x))].map((x) => ["area:" + x.area_id, [x.name || x.area_id, link(r, x.area_id)]])); acts.none = [say("No area"), link(r, "")];
    c.add("noarea", r.area_id ? "sure" : first.length ? "likely" : "maybe", r.id, { storey: level(r), at: centre(r.p), rooms: [r.id], area: r.area_id || null, text: r.area_id ? say("The area of {a} is no longer in Home Assistant.", { a: c.room(r) }) : say("{a} has no area, so its lights are not in the room.", { a: c.room(r) }) }, acts, a ? "area:" + a.area_id : null, null);
  }
  const lights = new Map(); for (const e of Object.keys(h.entities || {})) if (isLamp(h, e)) { const a = areaOf(h, e); if (a) lights.set(a, (lights.get(a) || 0) + 1); }
  for (const a of vacant) {
    const n = lights.get(a.area_id) || 0, r = lost.find((q) => only(q) === a), acts = Object.fromEntries(lost.map((q) => ["room:" + q.id, [c.room(q), link(q, a.area_id)]]));
    c.add("noroom", n ? "likely" : "maybe", a.area_id, { area: a.area_id, storey: r ? level(r) : 0, rooms: r ? [r.id] : [], at: r ? centre(r.p) : null, text: n ? say(n === 1 ? "The area {a} has no room, and one light waits for it." : "The area {a} has no room, and {n} lights wait for it.", { a: a.name || a.area_id, n }) : say("The area {a} has no room.", { a: a.name || a.area_id }) }, acts, r ? "room:" + r.id : null, "It is not to be drawn");
  }
}

// ---------- devices ----------
/** Everything in the drawing that names an entity: [{ ent, list, at: index or id, field, x }]. */
function linksIn(p) {
  const out = [], see = (list, at, x) => { if (!x || typeof x !== "object" || (list === "openings" && x.passage)) return; for (const field of ["ent", "entity", "entity_id"]) if (typeof x[field] === "string" && x[field].includes(".")) out.push({ ent: x[field], list, at, field, x }); if (Array.isArray(x.lamps)) for (const e of x.lamps) if (typeof e === "string" && e.includes(".")) out.push({ ent: e, list, at, field: "lamps", x }); };
  for (const list of ["openings", "items", "lines", "tree", "mark", "lamps", "cameras", "robots", "appliances", "radiators", "furniture"]) for (const [i, x] of Object.entries(p[list] || {})) see(list, Array.isArray(p[list]) ? +i : i, x);
  return out;
}
function relink(p, q, id) {
  const x = { ...q.x }; if (q.field === "lamps") x.lamps = x.lamps.flatMap((e) => (e !== q.ent ? [e] : id ? [id] : [])); else if (id) x[q.field] = id; else if (q.list === "openings") x[q.field] = null; else delete x[q.field];
  return { ...p, [q.list]: Array.isArray(p[q.list]) ? p[q.list].map((y, i) => (i === q.at ? x : y)) : { ...p[q.list], [q.at]: x } };
}
function devices(c) {
  const { p, home } = c, h = home.hass, S = h?.states || {}; if (!Object.keys(S).length || (h.config?.state && h.config.state !== "RUNNING") || h.connected === false) return;   // while it starts everything is missing
  const links = linksIn(p), used = new Set(links.map((q) => q.ent)), W = new Map(p.wallList.map((w) => [w.id, w])), known = unlinked(p, h, { links: home.links, used: home.placed }); let moved = null;
  const place = (q) => {
    if (q.list === "openings") { const w = W.get(q.x.wall); return w ? { storey: level(w), at: pointAt(w, q.x.pos).p } : {}; }
    const x = q.list === "items" ? (moved ||= drawingItems(p))[q.at] : q.x; return Number.isFinite(x?.x) && Number.isFinite(x?.z) ? { storey: x.storey ?? storeyAt(bodyIn(p, x), x.y || 0), at: [x.x, x.z] } : {};
  };
  const nameOf = (q) => (q.list === "openings" ? c.door(q.x) : q.x.nameLabel || q.x.name || say(q.list === "tree" ? "A tree" : q.list === "lines" ? "A line in the garden" : q.list === "mark" ? "A ground surface" : "A thing in the drawing")), title = (e) => S[e]?.attributes?.friendly_name || e;
  for (const q of links) {
    if (S[q.ent]) continue; const off0 = !!h.entities?.[q.ent], id = q.x.id ?? q.at, row = known.find((r) => r.group === q.list && String(r.id) === String(id)), acts = {};
    for (const s of row?.missing === q.ent ? row.suggestions : []) if (!used.has(s.id)) acts["ent:" + s.id] = [s.label, () => relink(p, q, s.id)]; acts.unlink = [say("Leave it without a device"), () => relink(p, q, null)];
    c.add("gone", off0 ? "likely" : "sure", `${q.list}|${id}|${q.ent}`, { ...place(q), entity: q.ent, openings: q.list === "openings" ? [q.x.id] : [], walls: [], items: q.list === "openings" ? [] : [String(id)], text: off0 ? say("{a} is linked to {b}, which is turned off in Home Assistant.", { a: nameOf(q), b: q.ent }) : say("{a} is linked to {b}, which is not in Home Assistant.", { a: nameOf(q), b: q.ent }) }, acts);
  }
  // A light in an area with a room is shown there by itself, and one in an area without a room waits with that area. One without an area is nowhere.
  const placed = new Set(home.placed || []); for (const e of Object.keys(h.entities || {})) if (isLamp(h, e) && !used.has(e) && !placed.has(e) && !areaOf(h, e)) c.add("unplaced", "likely", e, { entity: e, text: say("{a} has no area in Home Assistant, so it is in no room.", { a: title(e) }) }, {}, null, "It is not to be drawn");
  // A sensor on a door or a window is nowhere until the door is linked to it. Said only when it can be no other.
  for (const r of known) if (r.group === "openings" && r.safe && !r.missing) { const q = { list: "openings", at: +r.index, field: "ent", x: p.openings[r.index] }, at = place(q); c.add("unplaced", "maybe", r.safe, { ...at, entity: r.safe, openings: [r.id], text: say("{a} is not in the drawing. {b} is the only one it can belong to.", { a: title(r.safe), b: c.door(q.x) }) }, { link: [say("Link it to {a}", { a: c.door(q.x) }), () => relink(p, q, r.safe)] }, "link"); }
}
