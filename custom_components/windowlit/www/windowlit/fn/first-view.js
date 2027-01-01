/* The first view of a new home: the roof and the floors above are off, the whole floor is in the picture, and the floor of a room with a lamp is seen. plot-fit.js decides who gets it and fetches this file.
   Which way to look from is counted and never a fixed angle: rays from the floors to the camera, against the lowered walls. Nothing is drawn, no lamp is asked to do anything, and nothing is saved.
   The view depends on the house and the shape of the picture, not on what happens to be lit, so that Reset view leads to the same place every time. */
import { groundStorey } from "./storey-name.js";
import { startView } from "./house-frame.js";
import { useByArea } from "./area-icon.js";
import { isOutdoors, useByName } from "./room-use.js";
import { roomAt } from "./room-at.js";
import { LOWERED } from "./wall-items.js";

const { abs, cos, hypot, max, min, sin, tan } = Math, RAD = Math.PI / 180;
const TURNS = Array.from({ length: 16 }, (_, i) => i * 22.5 - 187.5), TILTS = [35, 45, 55, 65], USUAL = -30;   // degrees: round the house, 0 = from the south of the drawing and never straight at a wall, and up from the ground; where the home is seen from otherwise
const WIDE = 0.92, HIGH = 0.86, NEAREST = 7;   // the share of the picture that the floor may fill, there are buttons along the top; metres
export const ENOUGH = 0.8, LEAST = 0.7;       // the share of a floor that is to be seen, counted with thin walls, and the least that is good enough
const THICK = 0.15, STEPS = 8, FEW = 4, FULL = 0.9, LATE = 1500;    // metres on the inner side of the line of a wall; points across a floor each way, for the room that is looked at and for the others; more than this much of a floor is not worth a worse view; milliseconds after the first picture when it is too late to change it
const RANK = { living: 0, relax: 1, kitchen: 1, office: 2, bedroom: 3, gym: 3, hall: 4, bath: 4, stairs: 5, laundry: 5, garage: 8, storage: 8, sauna: 8 }, COLD = 8;   // where people are comes first
const UPRIGHT = { aspect: 0.65, fov: 54 }, LYING = { aspect: 1.6, fov: 30 };   // the way to look is chosen for one of these, so that it is the same when a panel is folded out

const outline = (r) => (r.poly?.length > 2 ? r.poly : [[r.box[0], r.box[1]], [r.box[2], r.box[1]], [r.box[2], r.box[3]], [r.box[0], r.box[3]]]);
const holds = (P, x, z) => { let s = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [c, e] = P[j]; if ((b > z) !== (e > z) && x < (c - a) * (z - b) / (e - b) + a) s = !s; } return s; };
const areaOf = (P) => abs(P.reduce((s, [x, z], i) => { const [a, b] = P[(i + 1) % P.length]; return s + x * b - a * z; }, 0)) / 2;

/** What is seen from inside: { rooms: [{ id, name, area, spots, few, use: by the icon of its area }], walls: [[x, z, x, z, top]], corners }. Null for a home that does not say where its walls are. */
export function floorPlan(d, h) {
  const storey = groundStorey(d), shown = (d?.room || []).filter((r) => r.box && (r.storey || 0) === storey); if (!shown.length || !d.lightWalls?.length) return null;
  const inside = shown.filter((r) => !isOutdoors(d, r)), base = storey > 0 ? min(...inside.map((r) => r.y || 0)) : 0, low = (y) => base + (y - base) * LOWERED, high = d.ceilHeight || 2.5;
  const walls = d.lightWalls.filter((w) => w[4] < base + 1.2 && w[5] > base + 0.3).map(([a, b, c, e, , top]) => [a, b, c, e, low(top)]);
  for (const s of d.doorSwings || []) if ((s.storey || 0) === storey) walls.push([...s.a, ...s.b, low(base + high)]);   // a door that is shut
  const rooms = inside.map((r) => {
    const P = outline(r), [x0, z0, x1, z1] = r.box, y = r.y || 0;
    const grid = (n) => { const out = []; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = x0 + (x1 - x0) * (i + 0.5) / n, z = z0 + (z1 - z0) * (j + 0.5) / n; if (holds(P, x, z)) out.push([x, y, z]); } return out; }, spots = grid(STEPS), few = grid(FEW);
    return { id: r.id, name: String(r.nameLabel || r.id || ""), area: areaOf(P), spots, few: few.length ? few : spots, use: useByArea(h, d, r) };
  }).filter((r) => r.spots.length);
  return rooms.length ? { rooms, walls, corners: shown.flatMap((r) => outline(r).flatMap(([x, z]) => [[x, r.y || 0, z], [x, low(base + high), z]])), eye: base + 0.6 } : null;
}

/** The share of the points of a floor that nothing stands in front of, 0 to 1. Plain loops: this is where the time goes, and it is run once, before the browser has made it quick. */
export function seen(spots, walls, pos) {
  const cx = pos[0], cy = pos[1], cz = pos[2], n = walls.length; let free = 0;
  for (let p = 0; p < spots.length; p++) {
    const x = spots[p][0], y = spots[p][1], z = spots[p][2], dx = cx - x, dz = cz - z, up = cy - y, thin = THICK / (Math.sqrt(dx * dx + dz * dz) || 1e-6); let i = 0;
    for (; i < n; i++) {
      const w = walls[i], ax = w[0] - x, az = w[1] - z, bx = w[2] - x, bz = w[3] - z, a = ax * dz - az * dx, b = bx * dz - bz * dx; if ((a > 0) === (b > 0)) continue;   // both ends on the same side of the ray
      const t = (ax * bz - az * bx) / (dx * (bz - az) - dz * (bx - ax)); if (t > 0 && t < 1 && y + up * (t - thin) < w[4]) break;
    }
    if (i === n) free++;
  }
  return free / spots.length;
}

/** The nearest place in one direction with every corner in the picture. turn and tilt: degrees, lens: { aspect, fov }. */
export function fit(corners, turn, tilt, { aspect, fov }, eye = 0.6) {
  const a = turn * RAD, e = tilt * RAD, f = [-sin(a) * cos(e), -sin(e), -cos(a) * cos(e)], r = [cos(a), 0, -sin(a)], u = [-sin(a) * sin(e), cos(e), -cos(a) * sin(e)];
  const half = tan(fov * RAD / 2), tx = half * aspect * WIDE, ty = half * HIGH, dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
  let l = -Infinity, m = -Infinity, o = -Infinity, q = -Infinity;
  for (const p of corners) { const x = dot(p, r), y = dot(p, u), z = dot(p, f); l = max(l, x - tx * z); m = max(m, -x - tx * z); o = max(o, y - ty * z); q = max(q, -y - ty * z); }
  let back = min(-(l + m) / (2 * tx), -(o + q) / (2 * ty)); const x = (l - m) / 2, y = (o - q) / 2, at = (b) => r.map((v, i) => v * x + u[i] * y + f[i] * b);
  let pos = at(back), far = (pos[1] - eye) / sin(e); if (far < NEAREST) { back -= NEAREST - far; pos = at(back); far = NEAREST; }
  return { pos, goal: pos.map((v, i) => v + f[i] * far), far };
}
/** Is every corner in the picture? */
export function whole(corners, { pos, goal }, { aspect, fov }) {
  const d = goal.map((g, i) => g - pos[i]), n = hypot(...d), f = d.map((v) => v / n), flat = hypot(f[0], f[2]) || 1, r = [-f[2] / flat, 0, f[0] / flat], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], t = tan(fov * RAD / 2);
  return corners.every((c) => { const p = c.map((v, i) => v - pos[i]), z = p[0] * f[0] + p[1] * f[1] + p[2] * f[2]; return z > 0 && abs(p[0] * r[0] + p[2] * r[2]) <= t * aspect * z && abs(p[0] * u[0] + p[1] * u[1] + p[2] * u[2]) <= t * z; });
}

/** Which way to look. lamps: Map of room id to true when a lamp is lit there, false when one can be. { turn, tilt, room } or null when no room has a lamp. */
export function choose(plan, lamps, lens) {
  const lit = plan.rooms.filter((r) => lamps.has(r.id)); if (!lit.length) return null;
  // The largest room of the best kind. A name takes some milliseconds to understand, in all the languages, so nobody asks for more of them than it takes to find the living room.
  const first = (l) => { let top = null; for (const r of [...l].sort((a, b) => b.area - a.area)) { r.rank ??= RANK[useByName(r.name) ?? r.use] ?? 3; if (!top || r.rank < top.rank) top = r; if (!top.rank) break; } return top; };
  const lived = first(lit), all = lived.rank < COLD ? lit.filter((r) => !(r.rank >= COLD)) : lit;
  const ways = TILTS.flatMap((tilt) => TURNS.map((turn) => ({ turn, tilt, seen: new Map(), ...fit(plan.corners, turn, tilt, lens, plan.eye) }))), near = min(...ways.map((w) => w.far));
  const area = all.reduce((s, r) => s + r.area, 0), turned = (t) => { const x = abs(t - USUAL) % 360; return min(x, 360 - x) / 180; };
  for (const w of ways) w.easy = 0.9 * near / w.far - 0.3 * (w.tilt - TILTS[0]) / 30 - 0.1 * turned(w.turn);   // near, not from too high up, and from the usual side when that is as good
  ways.sort((a, b) => b.easy - a.easy);
  const see = (w, r, spots = r.few) => { const id = spots === r.few ? r.id : r; if (!w.seen.has(id)) w.seen.set(id, seen(spots, plan.walls, w.pos)); return w.seen.get(id); }, worth = (v) => (v >= ENOUGH ? 10 : v * 10) + min(v, FULL);
  const best = (room) => {
    let top = null, most = -Infinity;
    for (const w of ways) {   // the easy ones first: what cannot be better than the best so far is not counted
      if (10 + 2 * FULL + w.easy <= most) break;
      const own = worth(see(w, room, room.spots)) + w.easy; if (own + FULL <= most) continue;
      const score = own + all.reduce((s, r) => s + min(FULL, see(w, r)) * r.area, 0) / area; if (score > most) { most = score; top = w; }
    }
    return { turn: top.turn, tilt: top.tilt, room: room.id, seen: (r) => see(top, r, r.spots) };
  };
  // The room where people live, lit or not. Only when no lit room is seen from there is a lit one looked at instead.
  const way = best(lived), on = all.filter((r) => lamps.get(r.id)); return on.length && !on.some((r) => way.seen(r) >= LEAST) ? best(first(on)) : way;
}

/** The rooms with a lamp that can be lit: by the house, by the area in Home Assistant, and by where a lamp stands. Map of room id to whether one is lit. */
export function lampRooms(k) {
  const d = k._data || {}, h = k._hass || {}, S = h.states, out = new Map(), add = (id, e) => { const s = S?.[e]; if (!id || typeof e !== "string" || (S && (!s || s.state === "unavailable"))) return; out.set(id, out.get(id) || s?.state === "on"); };
  const groups = d.roomGroups || [], own = new Set((d.room || []).map((r) => r.id)), roomsOf = (id) => groups.find((g) => g.id === id)?.room || (own.has(id) ? [id] : []);
  for (const r of d.room || []) for (const e of r.light || []) add(r.id, e);
  for (const g of groups) if (g.room?.length === 1) for (const e of g.light || []) add(g.room[0], e);
  for (const [e, x] of Object.entries(h.entities || {})) if (e.startsWith("light.") && !x?.hidden) { const a = x?.area_id || h.devices?.[x?.device_id]?.area_id, L = a ? roomsOf(d.regions?.[a] ?? a) : []; if (L.length === 1) add(L[0], e); }
  const at = (p, e) => { if (Number.isFinite(p?.x) && Number.isFinite(p?.z)) add(roomAt(d.room, p.x, p.z, { y: p.y, hangs: true })?.id, e); };
  for (const [id, e] of Object.entries(d.hooks?.lampObject || {})) at(d.planItems?.[id], e);
  for (const l of d.lamps || []) at(l, l.entity);
  return out;
}

export class FirstView {
  constructor(k) { this.k = k; this.on = false; }
  /** Finds the rooms. False as long as no lamp is known: then the home is shown as it always was. */
  look() {
    const d = this.k._data; if (this.d !== d) { this.d = d; this.plan = floorPlan(d, this.k._hass); this.lamps = null; this.ways = {}; this.views = new Map(); this.on = false; }
    if (this.on || !this.plan) return this.on;
    const lamps = lampRooms(this.k); if (!this.plan.rooms.some((r) => lamps.has(r.id))) return false; this.lamps = lamps; return (this.on = true);
  }
  /** Opens the home with the rooms in view, once, and never for somebody who has begun to look round. */
  begin() {
    const k = this.k; if (!this.look() || k._roomsStarted) return; k._roomsStarted = true;
    if (!k._scen) { k._displayMode = k._e = 1; return; }
    const at = k._startAt, p = k._cam?.position; if (k._displayModeNr || !at || !p || hypot(p.x - at[0], p.y - at[1], p.z - at[2]) > 0.05 || (k._readyMs && performance.now() - k._t0 > k._readyMs + LATE)) return;
    if (k._displayMode === 1) k._restoreView(true); else k._assignDisplayMode(1, false);
  }
  /** Back to the rooms after the screensaver, which shows the house from outside. */
  back() { const k = this.k; if (this.on && k._displayMode !== 1) k._assignDisplayMode(1, false); }
  /** { pos, goal } for the picture as it is now, or null. */
  view() {
    const k = this.k, w = k._frame_el?.clientWidth || 0, h = k._frame_el?.clientHeight || 0; if (this.d !== k._data) this.look(); if (!this.on || !w || !h) return null;
    const c = k._cam, aspect = w / h, busy = k._plan2d || k._view2d || k._gaOn || k._rest?.idling; if (busy && this.last) return this.last;   // those have a lens of their own
    const own = c && !busy && abs(c.aspect - aspect) < 0.01, lens = { aspect, fov: own ? c.fov : aspect < 1.1 ? 40 : 30 }, key = `${aspect.toFixed(3)}/${lens.fov.toFixed(2)}`;
    if (!this.views.has(key)) { if (this.views.size > 40) this.views.clear(); this.views.set(key, this.count(lens)); }
    return (this.last = this.views.get(key));
  }
  count(lens) {
    const shape = lens.aspect < 1.1 ? "upright" : "lying", way = (this.ways[shape] ||= choose(this.plan, this.lamps, shape === "upright" ? UPRIGHT : LYING));
    if (this.d.type === "apartment") {   // a flat opens from inside already: it is only changed when it can be seen better
      const v = startView(this.d), room = this.plan.rooms.find((r) => r.id === way.room); if (whole(this.plan.corners, v, lens) && seen(room.spots, this.plan.walls, v.pos) >= ENOUGH) return v;
    }
    const { pos, goal } = fit(this.plan.corners, way.turn, way.tilt, lens, this.plan.eye); return { pos, goal };
  }
}
export function begin(k) { (k._firstView ||= new FirstView(k)).begin(); }
