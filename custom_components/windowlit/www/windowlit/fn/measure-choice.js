/* A measure in a room is not what is drawn. There are three answers: move the wall on one side, move the one on the other side, or keep the difference with a note.
   Every answer is counted before anything is changed, in the same form as in wall-many.js: { ok: true, walls, rooms, openings, … } is a whole new drawing, { ok: false, why, walls, rooms, openings } says what is in the way.
   The walls are found with wall-slide.js and moved by move() in wall-many.js, so a wall whose length is locked, a door without room and a room that gets too small are refused here too. What it is given is left alone. */
import { corners, insideArea, insideSize, wallOn } from "./room-inside.js";
import { checkRoom, drawnLength, same } from "./measure-check.js";
import { standing, withAccepted } from "./measure-source.js";
import { lineOf } from "./wall-slide.js";
import { move } from "./wall-many.js";

const { abs, hypot } = Math, r2 = (v) => Math.round(v * 100) / 100 + 0, floorOf = (x) => x.storey || 0;
const no = (why, x = {}) => ({ ok: false, why, walls: [], rooms: [], openings: [], ...x });
/** The side of the room that a measure lies along, by its first corner, or -1 for one that goes across the floor. */
function sideOf(C, what) {
  const N = C.length, flat = abs(C[1][0] - C[0][0]) >= abs(C[1][1] - C[0][1]) ? 0 : 1; if (what === "width" || what === "depth") return N !== 4 ? -1 : what === "width" ? flat : 1 - flat;
  const [i, j] = what; return (i + 1) % N === j ? i : (j + 1) % N === i ? j : -1;
}
/** Where an opening is in the drawing. */
const spot = (o, walls) => { const w = walls.get(o.wall), L = hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) || 1; return [0, 1].map((k) => w.a[k] + (w.b[k] - w.a[k]) * o.pos / L); };
const byId = (l) => new Map(l.map((x) => [x.id, x]));

/** What else is another one in the drawing after than before. id: the room that was measured.
    follows: { rooms, openings } that go along · sizes: [{ id, what: "width" | "depth" | "area", from, to }] of the other rooms
    breaks: [{ id, what, m, now, by: "measured" | "written" }] what was right in the drawing and no longer is · mends: the same for what gets right in the other rooms */
export function differences(before, after, id) {
  const W0 = byId(before.walls), W1 = byId(after.walls), R0 = byId(before.rooms), at = (s, r) => s.walls.filter((w) => floorOf(w) === floorOf(r)), rooms = [], sizes = [], breaks = [], mends = [];
  const openings = after.openings.filter((o) => { const old = before.openings.find((x) => x.id === o.id); if (!old || (o === old && W0.get(o.wall) === W1.get(o.wall))) return false; const a = spot(old, W0), b = spot(o, W1); return hypot(b[0] - a[0], b[1] - a[1]) > 0.004; }).map((o) => o.id);
  for (const r of after.rooms) {
    const old = R0.get(r.id); if (!old || old === r) continue; const w0 = at(before, r), w1 = at(after, r);
    if (r.id !== id) {
      rooms.push(r.id); const a = insideSize(old.p, w0), b = insideSize(r.p, w1);
      if (a && b) { for (const what of ["width", "depth"]) if (abs(a[what] - b[what]) > 0.004) sizes.push({ id: r.id, what, from: a[what], to: b[what] }); }
      else { const from = r2(insideArea(old.p, w0)), to = r2(insideArea(r.p, w1)); if (from !== to) sizes.push({ id: r.id, what: "area", from, to }); }
    }
    const A = checkRoom(old, w0)?.items || [], B = checkRoom(r, w1)?.items || [];
    for (const i of B) { const was = A.find((x) => same(x.what, i.what)); if (was?.ok && !i.ok) breaks.push({ id: r.id, what: i.what, m: i.m, now: i.drawn, by: "measured" }); else if (was && !was.ok && i.ok && r.id !== id) mends.push({ id: r.id, what: i.what, m: i.m, now: i.drawn, by: "measured" }); }
    const still = standing({ ...r, written: old.written }, w1); for (const x of standing(old, w0)) if (!still.some((y) => same(x.what, y.what)) && !B.some((i) => same(i.what, x.what))) breaks.push({ id: r.id, what: x.what, m: x.m, now: drawnLength(r, w1, x.what), by: "written" });
  }
  return { follows: { rooms, openings }, sizes, breaks, mends };
}

/** The three answers when a measure and the drawing differ, or null when they do not. s = { walls, rooms, openings }, all storeys. what: as in room.measured.
    { what, m, drawn, cm, wayOff, answers: [one wall, the other wall, keep] }, each { way: "after" | "before" | "keep", ok, … }. after: the wall to the right or below, as far as the room lies straight.
      side: "right" | "left" | "lower" | "upper", as the wall lies in the drawing · wall: the one that moves · by: [x, z] metres · walls, rooms, openings: the new drawing · followed: walls in line with it that go along
      follows, sizes, breaks, mends: as in differences() · apart: walls on the floor above or below that stood in line with it and stay
      why, when it cannot be done: as in wall-many.js, and "across": corner to corner is not decided by one wall · "nowall": there is none along that side · "shape": the room would not get the measure that way */
export function choices(s, id, what, note = "") {
  const r = s.rooms.find((x) => x.id === id), W = r && s.walls.filter((w) => floorOf(w) === floorOf(r)), item = r && checkRoom(r, W)?.items.find((x) => same(x.what, what)); if (!item || item.ok) return null;
  const C = corners(r.p), N = C.length, i = sideOf(C, what), need = item.m - item.drawn;
  const wall = (end) => {
    if (i < 0) return no("across"); const [a, b] = end ? [C[(i + 1) % N], C[(i + 2) % N]] : [C[(i + N - 1) % N], C[i]], from = C[i], to = C[(i + 1) % N], L = hypot(to[0] - from[0], to[1] - from[1]), u = [(to[0] - from[0]) / L * (end ? 1 : -1), (to[1] - from[1]) / L * (end ? 1 : -1)];
    const side = abs(u[0]) >= abs(u[1]) ? (u[0] > 0 ? "right" : "left") : u[1] > 0 ? "lower" : "upper", w = wallOn([a, b], W, lineOf); if (!w) return no("nowall", { side });
    const line = lineOf(W, w), lean = line.n[0] * u[0] + line.n[1] * u[1], by = line.n.map((v) => r2(v * need * lean)), x = move(s, [w], by); if (!x.ok) return { ...x, side, wall: w, by };   // a wall that stands askew moves less than the measure grows
    const now = x.rooms.find((q) => q.id === id), done = checkRoom(now, x.walls.filter((q) => floorOf(q) === floorOf(r)))?.items.find((q) => same(q.what, what)); if (!done?.ok) return no("shape", { side, wall: w, by, rooms: [id] });
    const apart = s.walls.filter((q) => { const at = [q.a, q.b].map((p) => p[0] * line.u[0] + p[1] * line.u[1]); return abs(floorOf(q) - floorOf(r)) === 1 && [q.a, q.b].every((p) => abs(line.off(p) - line.c) < 0.02) && Math.min(Math.max(...at), line.s1) - Math.max(Math.min(...at), line.s0) > 0.1; }).map((q) => q.id);
    return { ...x, side, wall: w, by, apart, ...differences(s, x, id) };
  };
  const pair = [wall(true), wall(false)], turned = /left|upper/.test(pair[0].side || ""); if (turned) pair.reverse();
  const keep = { ok: true, way: "keep", walls: s.walls, rooms: s.rooms.map((x) => (x === r ? withAccepted(r, W, what, note) : x)), openings: s.openings, follows: { rooms: [], openings: [] }, sizes: [], breaks: [], mends: [] };
  return { what: item.what, m: item.m, drawn: item.drawn, cm: item.cm, wayOff: item.way, answers: [{ ...pair[0], way: "after" }, { ...pair[1], way: "before" }, keep] };
}
