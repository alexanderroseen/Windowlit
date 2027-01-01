/* Which room a point belongs to, on which floor: the only place that decides it. Rooms on different floors lie over each other, so x and z are not enough.
   Truth is the drawing: room.box, room.poly, room.storey, room.y (the floor, metres) and room.ceilHeight. Nothing here is saved. */

import { nearestGround } from "./storey-name.js";

const STAIRS = 0.15, HANGING = 0.03, EDGE = 0.011;   // a thing may stand this much below its floor, but what hangs that high is under the ceiling of the room below; a point on the outline belongs to the room
const storeyOf = (r) => r.storey || 0, floorOf = (r) => r.y || 0;

/** Inside the outline, or on it. */
function holds(P, x, z) {
  let inside = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [a, b] = P[i], [c, e] = P[j], dx = c - a, dz = e - b, L = dx * dx + dz * dz, t = L ? Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / L)) : 0;
    if (Math.hypot(a + t * dx - x, b + t * dz - z) <= EDGE) return true;
    if ((b > z) !== (e > z) && x < (dx * (z - b)) / dz + a) inside = !inside;
  }
  return inside;
}

/** The room at x, z, or null outdoors. With y (metres): the floor nearest below, and hangs says that it is something that never stands on a stair: a lamp, a smoke alarm, a thing on a wall. Else with storey: that floor, or the nearest below it. Else the floor at the ground.
    Where the boxes of several rooms overlap the outline decides; where only one box is there, the box is enough. */
export function roomAt(rooms, x, z, { y, storey, hangs } = {}) {
  let all = (rooms || []).filter((r) => r.box && x >= r.box[0] && x <= r.box[2] && z >= r.box[1] && z <= r.box[3]);
  if (all.length < 2 && !(all.length && Number.isFinite(storey) && !Number.isFinite(y))) return all[0] || null;
  const own = all.filter((r) => !(r.poly && r.poly.length > 2) || holds(r.poly, x, z)); if (own.length) all = own;
  if (Number.isFinite(y)) {
    const under = all.filter((r) => floorOf(r) <= y + (hangs ? HANGING : STAIRS)), level = under.length ? Math.max(...under.map(floorOf)) : Math.min(...all.map(floorOf));
    return all.find((r) => floorOf(r) === level);
  }
  if (Number.isFinite(storey)) all = all.filter((r) => storeyOf(r) <= storey);
  if (!Number.isFinite(storey)) all.sort((a, b) => storeyOf(a) - storeyOf(b));
  const level = Number.isFinite(storey) ? Math.max(...all.map(storeyOf)) : storeyOf(all[nearestGround(all.map(floorOf))]);
  return all.find((r) => storeyOf(r) === level) || null;
}

/** The floor of the furniture in the hand, or undefined. */
export const heldStorey = (card) => (card._heldStorey && card._heldStorey()) ?? undefined;
/** The floor somebody works on: that of the furniture in the hand, else the one chosen beside the picture, else undefined. */
export const storeyNow = (card) => heldStorey(card) ?? card._storey ?? undefined;
/** The room in the middle of the view, on the chosen floor. */
export const viewRoom = (card) => { const t = card._controls && card._controls.target; return t && card._data ? roomAt(card._data.room, t.x, t.z, { storey: card._storey ?? undefined }) : null; };

/** Somebody has gone up to a room or into it, and does not look at the whole house from afar: 9 metres is about the length of a large room. */
export const looksIn = (card) => { const p = card._cam?.position, t = card._controls?.target; return !!p && !!t && Math.hypot(p.x - t.x, p.y - t.y, p.z - t.z) < 9; };

export const ceilOf = (d, r) => (r && r.ceilHeight) || (d && d.ceilHeight) || 2.5;
/** The same over a point in it: in a room whose walls end at two heights the ceiling leans (room.leans, top-build.js), and what hangs there hangs lower at the low side. */
export function ceilAt(d, r, x, z) {
  if (!r?.leans || !r.vault?.length) return ceilOf(d, r); let best = null, far = Infinity;
  for (const { ring: R, y } of r.vault) {
    const [a, b] = R, turn = (q) => (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]), c = R.reduce((m, q, i) => (Math.abs(turn(q)) > Math.abs(turn(R[m])) ? i : m), 2), D = turn(R[c]); if (Math.abs(D) < 1e-9) continue;
    const away = holds(R, x, z) ? 0 : Math.min(...R.map((p, i) => { const q = R[(i + 1) % R.length], dx = q[0] - p[0], dz = q[1] - p[1], t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(p[0] + t * dx - x, p[1] + t * dz - z); })); if (away >= far) continue;
    const v = turn([x, z]) / D, u = ((x - a[0]) * (R[c][1] - a[1]) - (z - a[1]) * (R[c][0] - a[0])) / D; far = away; best = y[0] + u * (y[1] - y[0]) + v * (y[c] - y[0]) - floorOf(r);
  }
  return best == null ? ceilOf(d, r) : Math.round(best * 1000) / 1000;
}
/** Height of the ceiling over a room, from the same zero as everything else; without a room that of the house. */
export const ceilingY = (d, r) => (r ? floorOf(r) : 0) + ceilOf(d, r);

const tops = new WeakMap();
/** The top of the floor of a room as it is drawn: what stands on an upper floor stands here, also when that floor is hidden or lifted off the picture. */
export function floorTop(d, r) {
  if (!tops.has(d)) tops.set(d, new Map());
  const m = tops.get(d); if (m.has(r.id)) return m.get(r.id);
  let y = -Infinity; for (const o of d.object || []) if (o.n === r.floor) for (const { p = [], strip } of o.d || []) for (let i = 1; !strip && i < p.length; i += 3) if (p[i] > y) y = p[i];
  y = Number.isFinite(y) ? y / 100 : floorOf(r) + 0.04; m.set(r.id, y); return y;
}

/** Whether a tap on a lamp in this room is meant for the room: from afar the lamps cover it, and a finger cannot choose between them. rooms: those of the group, at: a point in the house to [x, y] on the screen in pixels.
 *  Near enough, or in the room that is chosen already, the lamp itself is the button. */
export const ROOM_FIRST = 220;
export function roomFirst(rooms, at) {
  const P = rooms.filter((r) => r.box).flatMap((r) => [[0, 1], [2, 1], [2, 3], [0, 3]].map(([i, j]) => at(r.box[i], floorOf(r), r.box[j]))); if (!P.length) return false;
  const wide = (k) => Math.max(...P.map((p) => p[k])) - Math.min(...P.map((p) => p[k])); return Math.max(wide(0), wide(1)) < ROOM_FIRST;
}

/* What fn/planbuild-roof.js builds: it is over the floors, also when it is low, as the chimney of a garage beside the house. */
export const OF_ROOF = /^(tak|(roof|gable|chimney|skylight|dormer)_)/;

/** Is a point in a ring of [x, z]? */
export const inRing = (P, x, z) => { let s = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [c, e] = P[j]; if ((b > z) !== (e > z) && x < (c - a) * (z - b) / (e - b) + a) s = !s; } return s; };
