/* The light of a lamp upstairs on the floor below: through a hole in the floor, and past the edge of a loft. The light map (light-map.js) lies on one floor and stops there; here is worked out where a floor
   is open to the one above, and which lamps are over it. Only the room under the opening gets any: what the lamp sees through it, past the walls on both floors. A home without an opening gives null, and nothing else is asked. */
import { convex, openAbove } from "./over-rooms.js";
import { planMode } from "./planbuild.js";
import { ceilOf, roomAt } from "./room-at.js";
import { regionOf } from "./room-light-mask.js";

const GAIN = 2.2;   // as for the light that goes on into the next room (_lightMap in lamps3d.js)
const known = new WeakMap(), level = (r) => r.storey || 0, standing = (all, y) => (all || []).filter((w) => w[4] <= y + 0.3 && w[5] > y + 1.2);
/** Where the rooms of a drawn home are open to the floor above: [{ room, y, under, over, cells, region, walls, above }]. y: the floor the light falls on, under and over: the ceiling and the floor that the opening goes through, cells: convex pieces of it, walls and above: those of the two floors. */
export function openings(card) {
  const data = card._data, plan = card._plan; if (!data?.drawn || !plan?.wallList || new Set(plan.room?.map(level)).size < 2) return null;
  const rooms = card._room || data.room, kept = known.get(data); if (kept && kept.plan === plan && kept.rooms === rooms) return kept.list;
  const { dx, dz } = planMode(plan), out = [];
  for (const r of plan.room) {
    if (r.type === "balcony" || !plan.room.some((q) => level(q) === level(r) + 1)) continue;
    const cells = openAbove(plan, r).filter((q) => q.storey > level(r)).flatMap((q) => q.rings).flatMap(convex).map((R) => R.map(([x, z]) => [x + dx, z + dz])), room = cells.length && rooms.find((q) => q.id === r.id); if (!room?.box) continue;
    const next = rooms.filter((q) => level(q) === level(r) + 1 && q.box).map((q) => q.y || 0); if (!next.length) continue;
    const y = room.y || 0, over = Math.min(...next), box = room.box, [a, b, c, d] = box, ring = room.poly?.length > 2 ? room.poly : [[a, b], [c, b], [c, d], [a, d]];
    const region = regionOf({ _data: data, _room: rooms }, { pos: { x: 0, y, z: 0 }, sourceRoom: room }) || { box, low: y - 0.015, high: over, edges: ring.map((p, i) => [...p, ...ring[(i + 1) % ring.length]]), fade: 0.12 };
    out.push({ room, y, under: Math.min(over, y + ceilOf(data, room)), over, cells, region, walls: standing(data.lightWalls, y), above: standing(data.lightWalls, over) });
  }
  const list = out.length ? out : null; known.set(data, { plan, rooms, list }); return list;
}
/** The storey a lamp hangs on. */
const roomOf = (card, k) => k.sourceRoom || roomAt(card._room, k.pos.x, k.pos.z, { y: k.pos.y, hangs: true });
const inRing = (R, x, z) => { let s = false; R.forEach(([a, b], i) => { const [c, d] = R[(i + 1) % R.length]; if ((b > z) !== (d > z) && x < (c - a) * (z - b) / (d - b) + a) s = !s; }); return s; };
/** A lamp that hangs in the opening itself, as over a stairwell, has the room below under it and was pulled down to its ceiling. It hangs where it was put, and belongs to the floor it hangs on: that of the room around the hole, or of the nearest one beside it. */
export function hangInOpening(card, lamps) {
  const O = openings(card); if (!O) return;
  for (const k of lamps) {
    if (k.outdoor || !k.L || k.sourceRoom) continue; const { x, z } = k.pos, y = k.L.c0.y + (k.L.meshes[0].position.y || 0), o = O.find((q) => y > q.over + 0.1 && y < q.over + 4 && level(roomOf(card, k) || q.room) === level(q.room) && q.cells.some((R) => inRing(R, x, z))); if (!o) continue;
    const far = ({ box: b }) => Math.hypot(Math.max(b[0] - x, 0, x - b[2]), Math.max(b[1] - z, 0, z - b[3])), room = card._room.filter((r) => r.box && level(r) === level(o.room) + 1).sort((a, b) => far(a) - far(b))[0], to = y - (k.roof ? 0.2 : 0), up = to - k.pos.y;
    k.pos.y = to; k.sourceRoom = room; k.floor = room.y || 0; if (k.strip) k.strip = k.strip.map(([a, h, b]) => [a, h + up, b]);
  }
}
/** Which of the lamps the light map of one floor counts: those on that floor, and those outside. The light of the others comes through the openings (lightDown) and nowhere else: a closed floor lets nothing through. A step down inside a floor is the same floor. */
export function onFloor(card, lamps, floor) {
  const rooms = (card._room || card._data?.room || []).filter((r) => r.box), near = (r) => Math.abs((r.y || 0) - floor) < 1; if (new Set(rooms.map(level)).size < 2) return lamps;
  const here = new Set(rooms.filter(near).map(level)); if (!here.size) return lamps;
  return lamps.filter((k) => { if (k.outdoor) return true; const r = roomOf(card, k); return r ? near(r) || here.has(level(r)) : !k.L || here.has(k.L.storey ?? card._lampBase?.(k.L).storey ?? 0); });   // no room under it: the lamp itself knows its floor
}
/** The lamps over each opening, as light for the map: [{ y, region, cells, under, over, above, walls, light }]. lights(lamps) gives them as light-map.js wants them (_lightPoints). */
export function lightDown(card, lamps, lights) {
  const O = openings(card); if (!O) return null; const out = [];
  for (const o of O) {
    const mine = lamps.filter((k) => { if (k.outdoor || !(k.pos.y > o.over + 0.1)) return false; const r = roomOf(card, k); return !!r && level(r) === level(o.room) + 1; }); if (!mine.length) continue;
    const own = new Set(mine.map((k) => k.ent)), light = lights(mine).filter((l) => !l.outdoor && own.has(l.ent)).map(({ rect, region, ...l }) => ({ ...l, rad: l.rad || 6, f: l.f * GAIN })); if (light.length) out.push({ y: o.y, region: o.region, cells: o.cells, under: o.under, over: o.over, above: o.above, walls: o.walls, light });
  }
  return out.length ? out : null;
}
/** One map for each floor that gets such light, over the rooms under the openings. step: the finest square, most: as many squares to a side. */
export function mapsDown(down, most, finest = 0.1) {
  const floors = new Map(); for (const d of down || []) { const k = d.y.toFixed(2); floors.set(k, [...(floors.get(k) || []), d]); }
  return [...floors.values()].map((l, n) => {
    const side = (i, pick) => pick(...l.map((d) => d.region.box[i])), [x0, z0, x1, z1] = [side(0, Math.min), side(1, Math.min), side(2, Math.max), side(3, Math.max)], step = Math.max(finest, Math.max(x1 - x0, z1 - z0) / most);
    return { id: "below" + n, x0, z0, step, nx: Math.ceil((x1 - x0) / step), nz: Math.ceil((z1 - z0) / step), y: l[0].y, mask: l.map((d) => d.region.box), regions: l.map((d) => d.region), walls: l[0].walls, through: l.flatMap(({ light, region, cells, under, over, above }) => light.map((x) => ({ ...x, region, cells, span: [0, 1].flatMap((i) => [Math.min, Math.max].map((f) => f(...cells.flat().map((q) => q[i])))), under, over, above }))) };
  });
}
/** How much of a lamp at p is seen from x, y, z through an opening: 0 to 1. The light has to go through both its ceiling and its floor, and past the walls. blocked(walls, x, z, x, z): is one of them between? Written into the worker, so it uses nothing from outside. */
export function seenThrough(L, walls, p, x, y, z, blocked) {
  const within = (a, b) => L.cells.some((R) => { let s = 0; for (let i = 0; i < R.length; i++) { const u = R[i], v = R[(i + 1) % R.length], t = (v[0] - u[0]) * (b - u[1]) - (v[1] - u[1]) * (a - u[0]); if (Math.abs(t) < 1e-9) continue; if (s && Math.sign(t) !== s) return false; s = Math.sign(t); } return true; });
  const m = (p[1] - L.over) / (p[1] - y), mx = p[0] + (x - p[0]) * m, mz = p[2] + (z - p[2]) * m, S = L.span; if (S && (mx < S[0] - 0.1 || mx > S[1] + 0.1 || mz < S[2] - 0.1 || mz > S[3] + 0.1)) return 0;   // most squares are nowhere near an opening
  let n = 0;
  for (const [u, v] of [[0, 0], [0.09, 0.05], [-0.05, 0.09], [-0.09, -0.05], [0.05, -0.09]]) {   // a lamp is no point: the edge of the light is soft
    const px = p[0] + u, pz = p[2] + v, t = (p[1] - L.over) / (p[1] - y), s = (p[1] - L.under) / (p[1] - y), a = px + (x - px) * t, b = pz + (z - pz) * t, c = px + (x - px) * s, d = pz + (z - pz) * s;
    if (within(a, b) && within(c, d) && !blocked(L.above, px, pz, a, b) && !blocked(walls || [], c, d, x, z)) n++;
  }
  return n / 5;
}

export const throughWorker = () => `${seenThrough.toString()}`;
