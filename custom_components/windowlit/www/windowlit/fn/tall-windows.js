/* A window that goes up past the ceiling of its floor. In a room that is open to the floor above, as beside a loft or in a hall of double height, it may go on up to the ceiling
   of that room, and then the wall above has the same hole. Everywhere else a window ends under its own ceiling as it always has. In metres, along the wall it is drawn in. */
import { bodyOf, inside } from "./planbuild.js";
import { openAbove } from "./over-rooms.js";
import { bodyIn, ceilingOf, riseOf } from "./storey-heights.js";
import { SLOPING } from "./roof-form.js";
import { leanIn } from "./wall-top.js";
import { roofOver, roofReach } from "./roof-reach.js";

const { abs, hypot, max, min } = Math, UNDER = 0.05, NEAR = 0.06, SLIP = 0.02;
export const LINTEL = 0.3;   // a window begins at least this far under the ceiling of its own floor
const MAY = /^(windowPane|glazing|free)$/;
const line = (w) => { const L = hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) || 1; return { L, u: [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L] }; };
const along = (w, { u }, p) => (p[0] - w.a[0]) * u[0] + (p[1] - w.a[1]) * u[1], off = (w, { u }, p) => abs((p[1] - w.a[1]) * u[0] - (p[0] - w.a[0]) * u[1]);

/** The rooms on one side of a wall, d = 1 or -1, s metres from its start. */
function beside(plan, w, k, s, d) {
  const { u } = line(w), o = (w.t / 2 + 0.15) * d, p = [w.a[0] + u[0] * s - u[1] * o, w.a[1] + u[1] * s + u[0] * o];
  return { p, rooms: plan.room.filter((r) => (r.storey || 0) === (w.storey || 0) && r.type !== "balcony" && bodyOf(plan, r) === k && inside(p, r.p)) };
}
/** Where the foot of a wall stands: over the floor of its storey, when all its rooms have a higher floor, or under it. */
export function footOf(plan, w, k = bodyOf(plan, w)) {
  const { L } = line(w), R = [0.2, 0.5, 0.8].flatMap((t) => [1, -1].flatMap((d) => beside(plan, w, k, L * t, d).rooms)); return R.length ? min(...R.map((r) => r.floor || 0)) : 0;
}
/** The walls of a storey that stand straight over a wall: { v, a, b }, from a to b along the wall below. */
function over(plan, w, k, storey) {
  const l = line(w);
  return plan.wallList.filter((v) => (v.storey || 0) === storey && bodyOf(plan, v) === k && off(w, l, v.a) < NEAR && off(w, l, v.b) < NEAR).map((v) => { const p = along(w, l, v.a), q = along(w, l, v.b); return { v, a: min(p, q), b: max(p, q) }; }).filter((x) => x.b > SLIP && x.a < l.L - SLIP).sort((p, q) => p.a - q.a);
}

/** The highest floor that a room is open up to at a point: its own when something is built over it, or nothing at all. As if the floors over that one were not there: they are its ceiling. seen: what is worked out already. */
function openTo(plan, r, p, last, seen) {
  for (let j = last; j > (r.storey || 0); j--) {
    const key = r.id + "/" + j, low = (x) => (x.storey || 0) <= j; if (!seen.has(key)) seen.set(key, openAbove({ ...plan, room: plan.room.filter(low), wallList: plan.wallList.filter(low) }, r).filter((x) => x.storey === j).flatMap((x) => x.rings));
    if (seen.get(key).some((R) => inside(p, R))) return j;
  }
  return r.storey || 0;
}
/** The lowest ceiling of the rooms beside a wall, over the floor of the storey. null when there is none, or something is built over one of them. */
function ownCeiling(plan, w, k) {
  const { L } = line(w), R = [0.2, 0.5, 0.8].flatMap((t) => [1, -1].flatMap((d) => beside(plan, w, k, L * t, d).rooms)); if (!R.length || !R.some((r) => r.ceilHeight)) return null;
  return min(...R.map((r) => (r.floor || 0) + (r.ceilHeight || ceilingOf(bodyIn(plan, w), w.storey || 0))));
}
/** How high over the foot of its wall a window may go, and why not higher: { top, why }. why: "room" when no room there is open to the floor above, "wall" when no wall stands straight above, "opening" when that wall has another door or window there. */
export function tallLimit(plan, o, w) {
  const k = bodyOf(plan, w), h = bodyIn(plan, w), own = w.storey || 0, usual = ceilingOf(h, own), s0 = o.pos - o.width / 2, s1 = o.pos + o.width / 2, foot = footOf(plan, w, k);
  const lean = leanIn(plan)?.room(w, s0, s1); if (lean != null) return { top: lean + UNDER - foot, why: "top" };
  const roof = MAY.test(o.type) && !w.glass && w.side !== "neighbour" && !k.open && !w.arc ? roofReach(plan, w, s0, s1, ownCeiling(plan, w, k)) : null;   // a gable, or the high side of a mono-pitched roof
  if (roof != null) return { top: roof + UNDER - foot, why: "roof" };
  const stop = (why) => ({ top: usual, why }); if (!MAY.test(o.type) || w.glass || w.side === "neighbour" || k.open) return stop("");
  const sky = new Map(); let S = Infinity, H = Infinity, any = false, free = true;
  const last = max(...plan.wallList.filter((v) => bodyOf(plan, v) === k).map((v) => v.storey || 0)), alone = own < last ? "room" : "";   // nobody needs to hear about the floor above when there is none
  for (const s of [s0 + SLIP, o.pos, s1 - SLIP]) for (const d of [1, -1]) {
    const { p, rooms } = beside(plan, w, k, s, d); if (!rooms.length) continue; any = true;
    const r = rooms[0], up = openTo(plan, r, p, last, sky); S = min(S, up); if (up === own) free &&= openAbove(plan, r).some((x) => x.rings.some((R) => inside(p, R)));
    H = min(H, (r.floor || 0) + (r.ceilHeight || usual) - foot);
  }
  if (!any) return stop(alone);
  if (S <= own) {   // nothing is built over the room: a ceiling of its own that is higher counts, but not one that a sloping roof cuts
    return free && H > usual && !(SLOPING.includes(k === plan.bodyList[0] && plan.roof || k.roof.form) && own >= last) && !over(plan, w, k, own + 1).length ? { top: H, why: "" } : stop(free ? alone : "room");
  }
  let top = usual, why = "";
  for (let j = own + 1; j <= S; j++) {
    const walls = over(plan, w, k, j).filter((x) => !x.v.glass && x.v.side !== "neighbour"); let at = s0 + SLIP; for (const x of walls) if (x.a <= at + SLIP) at = max(at, x.b);
    if (at < s1 - SLIP) { why = "wall"; break; }
    if (walls.some(({ v }) => plan.openings.some((q) => { if (q === o || q.id === o.id || q.wall !== v.id) return false; const l = line(v), l0 = line(w), c = along(w, l0, [v.a[0] + l.u[0] * q.pos, v.a[1] + l.u[1] * q.pos]); return abs(c - o.pos) < (q.width + o.width) / 2 - 0.011; }))) { why = "opening"; break; }
    top = riseOf(h, j, own) + ceilingOf(h, j) - foot;
  }
  return { top, why };
}
/** Does somebody want this window higher than the ceiling of its floor lets it be? Quick to ask: only then is the rest worked out. */
export const wantsUp = (plan, o, w) => MAY.test(o.type) && Number(o.sill || 0) + Number(o.height || 0) > ceilingOf(bodyIn(plan, w), w.storey || 0) - UNDER + 0.006;
const WHY = { top: "The top of the wall is lower there, so it was moved down or made lower.", roof: "The roof is lower there, so it was moved down or made lower.", room: "It stops at the ceiling of its floor: the room there is not open to the floor above.", wall: "It stops at the ceiling of its floor: no wall stands straight above it.", opening: "It stops at the ceiling of its floor: there is a door or a window in the wall above." };
/** Why a window that wanted to be higher is not, as a text to say. Empty when it is for the usual reasons. */
export const whyLower = (plan, want, got, w) => ((wantsUp(plan, want, w) || leanIn(plan)?.cells(w)) && got.height + (got.sill || 0) < want.height + (want.sill || 0) - 0.005 ? WHY[tallLimit(plan, { ...want, pos: got.pos, width: got.width }, w).why] || (!w.arc && roofOver(plan, bodyOf(plan, w))?.goesUp(w) ? WHY.roof : "") : "");
/** Does an opening stand in the way of a window that comes up through its wall from the floor below? */
export const inTheWay = (plan, o) => (through(plan).get(o.wall) || []).some((x) => abs((x.s0 + x.s1) / 2 - o.pos) < (x.s1 - x.s0 + o.width) / 2 - 0.011);
/** The height and the sill that a window may have, of those that it wants. null when it is one like the others. */
export function tallSize(plan, o, w, want) {
  const { top, why } = tallLimit(plan, o, w), usual = ceilingOf(bodyIn(plan, w), w.storey || 0), roof = why === "roof"; if (top <= usual + 0.001 && !roof) return null;
  // up in a gable it stays where it is drawn, also all of it over the ceiling. Through the floor above it begins under the ceiling of its own floor
  const height = min(max(0.3, want.height), top - UNDER), sill = max(0, min(want.sill, roof ? Infinity : usual - LINTEL, top - UNDER - height)); return { height, sill };
}

/** The holes that windows on the floors below make in the walls above them, by the id of the wall: [{ o, w, s0, s1, y0, y1 }], over the foot of the wall above. y0 is the bottom of the window and often far below it. */
export function through(plan) {
  const out = new Map();
  for (const o of plan.openings) {
    const w = MAY.test(o.type) && plan.wallList.find((x) => x.id === o.wall); if (!w || !wantsUp(plan, o, w)) continue;
    const k = bodyOf(plan, w), h = bodyIn(plan, w), own = w.storey || 0, l = line(w), foot = footOf(plan, w, k);
    for (let j = own + 1; j < (h.storeys || 1); j++) for (const { v } of over(plan, w, k, j)) {
      const lift = foot - riseOf(h, j, own) - footOf(plan, v, k), y1 = o.sill + o.height + lift; if (y1 < -0.45) continue;   // it ends under the edge of the floor, which the wall above covers
      const lv = line(v), [p, q] = [o.pos - o.width / 2, o.pos + o.width / 2].map((s) => along(v, lv, [w.a[0] + l.u[0] * s, w.a[1] + l.u[1] * s])), s0 = max(0, min(p, q)), s1 = min(lv.L, max(p, q));
      if (s1 - s0 > SLIP) out.set(v.id, [...(out.get(v.id) || []), { o, w, s0, s1, y0: o.sill + lift, y1 }].sort((x, y) => x.s0 - y.s0));
    }
  }
  return out;
}
