/* Which openings lead out of the home, and which of the doors is the front door: the only place that decides it.

   A drawn home calls every door dorr_<id>, so there the shape decides: a door that leads out has a room on one side only. A balcony, a carport and a patio
   roof are outdoors. A ready-made model says it with the name (ytterdorr, altandorr_, dorr_ute_). What the shape does not answer is left out: nobody is told
   that an inner door is missing a sensor. Only reads the model and the choices, saves nothing. */
import { within } from "./ground-height.js";
import { doorRead } from "./door-type.js";
import { hidden, nameLabel } from "./entity-names.js";
import { listsOf } from "./home-lists.js";
import { notHouse } from "./house-openings.js";
import { say } from "./lang.js";
import { said } from "./home-words.js";
import { useByArea } from "./area-icon.js";
import { swedish } from "./land.js";
import { PLACES, named as saysOne, notADoor, thingIn } from "./name-words.js";
import { groundStorey } from "./storey-name.js";

const NAMED = /^(ytterdorr$|entre_?dorr|altandorr_|dorr_ute_)/, OTHER = /^(fonster_|garageport_)/, FRONT = /^(ytterdorr$|entre_?dorr)/;
const ENTRANCE = /(^|[^a-zåäöé])(entr(?!e(?:p[oô]t|sol))[eéya]|hall|foyer|foaj|farstu|förstu|tambur|vestibul|diele|flur|windfang|vindf|mudroom|porch)/i;
const ENTRY = saysOne(PLACES.entry), HALL = saysOne(PLACES.hall), BACK_WAY = saysOne(PLACES.backWay);
/* How well the name of a room fits the one inside the front door, the best first: the hall itself, a passage, the room for boots and washing. room-use.js knows every
   room but is not here when the page starts, so this asks the same words. In a language with a file of its own (home-words.js) that file has the last word. */
const own = (name) => said("rooms", name)?.kind, INSIDE = [(s, name) => (own(name) ? own(name) === "hall" : ENTRANCE.test(s) || ENTRY(s)), (s, name) => !own(name) && HALL(s), (s, name) => !own(name) && BACK_WAY(s)];
const SIDE = [0.6, 0.35], SHARED = 0.3, CLEAR = 1;   // metres: how far from the leaf the rooms are looked for, how much of the height a door shares with a room beside it, how much nearer the street the front door must be

export const cornersOf = (r) => (Array.isArray(r.poly) && r.poly.length > 2 && Array.isArray(r.poly[0]) ? r.poly : [[r.box[0], r.box[1]], [r.box[2], r.box[1]], [r.box[2], r.box[3]], [r.box[0], r.box[3]]]);
const floorOf = (r) => r.y || 0, topOf = (d, r) => floorOf(r) + (r.ceilHeight || d.ceilHeight || 2.4);
const isBalcony = (r) => !!r.outdoor || r.type === "balcony";

/** The upright leaf of an opening: its middle, its lowest and highest point, its width and the way it faces (degrees). The largest surface gives the
 *  direction, so a slanting wall and a door that stands open work too. */
export function leaf(o) {
  const P = (o.d || []).flatMap((d) => (d.i || []).map((i) => [d.p[i * 3] / 100, d.p[i * 3 + 1] / 100, d.p[i * 3 + 2] / 100])), by = {};
  for (let i = 0; i + 2 < P.length; i += 3) {
    const [a, b, c] = [P[i], P[i + 1], P[i + 2]], u = b.map((v, j) => v - a[j]), w = c.map((v, j) => v - a[j]);
    const x = u[1] * w[2] - u[2] * w[1], y = u[2] * w[0] - u[0] * w[2], z = u[0] * w[1] - u[1] * w[0], s = Math.hypot(x, z); if (s < 1e-6 || Math.abs(y) > s) continue;
    const g = Math.round(((Math.atan2(z, x) * 180 / Math.PI) % 180 + 180) % 180) % 180; by[g] = (by[g] || 0) + s;
  }
  const angle = Number(Object.keys(by).sort((a, b) => by[b] - by[a])[0]); if (!Number.isFinite(angle)) return null;
  const t = angle * Math.PI / 180, nx = Math.cos(t), nz = Math.sin(t), span = (f) => { let a = Infinity, b = -Infinity; for (const p of P) { const v = f(p); if (v < a) a = v; if (v > b) b = v; } return [a, b]; };
  const [u0, u1] = span((p) => p[0] * nz - p[2] * nx), [n0, n1] = span((p) => p[0] * nx + p[2] * nz), [low, high] = span((p) => p[1]), u = (u0 + u1) / 2, n = (n0 + n1) / 2;
  return { n: o.n, x: u * nz + n * nx, z: n * nz - u * nx, low, high, angle, width: u1 - u0 };
}

/** The rooms that stand on posts, as a carport: most of the outline that faces the open has no wall. */
export function openRooms(d, rooms) {
  const out = new Set(); if (!d.drawn) return out;
  const walls = (d.object || []).filter((o) => /^(vagg_|fonster_|dorr_|garageport_|glas_)/.test(o.n)).flatMap((o) => (o.d || []).map(({ p }) => {
    const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]; for (let i = 0; i < p.length; i++) { const v = p[i] / 100, j = i % 3; if (v < b[j]) b[j] = v; if (v > b[j + 3]) b[j + 3] = v; } return b;
  }));
  for (const r of rooms) {
    const P = cornersOf(r), y = floorOf(r) + 1; let all = 0, bare = 0;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const [ax, az] = P[j], ex = P[i][0] - ax, ez = P[i][1] - az, L = Math.hypot(ex, ez); if (L < 0.5) continue;
      for (let s = 0.4; s < L; s += 0.4) {
        const x = ax + (ex * s) / L, z = az + (ez * s) / L, beside = (m) => rooms.some((q) => q !== r && floorOf(q) < y && topOf(d, q) > y && within(x - (ez / L) * m, z + (ex / L) * m, cornersOf(q)));
        if (beside(0.4) || beside(-0.4)) continue;
        all++; if (!walls.some((b) => x > b[0] - 0.1 && x < b[3] + 0.1 && z > b[2] - 0.1 && z < b[5] + 0.1 && b[1] < y && b[4] > y)) bare++;
      }
    }
    if (all && bare > all / 2) out.add(r);
  }
  return out;
}

const known = new WeakMap();
/** { doors: [{ n, x, z, low, high, angle, width, room, outside }], inner: Set } of a model. room = the room inside, or null when only the name says that the
 *  door leads out; outside = the balcony or the carport it leads to; angle = the way out. inner = the names of what has a room on both sides. */
export function readOpenings(d) {
  if (!d) return { doors: [], inner: new Set() };
  const had = known.get(d); if (had && had.object === d.object && had.room === d.room) return had;
  const rooms = (d.room || []).filter((r) => r.box), solid = rooms.filter((r) => !isBalcony(r)), open = openRooms(d, solid), own = d.entityList && d.entityList.read_object;
  const now = { object: d.object, room: d.room, doors: [], inner: new Set() };
  for (const o of d.object || []) {
    const named = NAMED.test(o.n) || o.n === own, door = named || /^dorr_/.test(o.n); if (!door && !(d.drawn && OTHER.test(o.n))) continue;
    const q = leaf(o); if (!q) continue;
    const nx = Math.cos(q.angle * Math.PI / 180), nz = Math.sin(q.angle * Math.PI / 180), beside = rooms.filter((r) => Math.min(q.high, topOf(d, r)) - Math.max(q.low, floorOf(r)) > SHARED);
    const at = (m) => { const all = beside.filter((r) => within(q.x + nx * m, q.z + nz * m, cornersOf(r))); return [all.find((r) => !isBalcony(r) && !open.has(r)) || null, all[0] || null]; };
    let plus, minus; for (const m of SIDE) { plus = at(m); minus = at(-m); if (plus[0] || minus[0]) break; }
    if (plus[0] && minus[0]) { if (!named) now.inner.add(o.n); if (!named || !door) continue; }
    if (!door) continue;
    if (!plus[0] === !minus[0]) { if (named) now.doors.push({ ...q, room: null, outside: null }); continue; }   // the shape says nothing: only a name counts
    now.doors.push({ ...q, angle: plus[0] ? q.angle + 180 : q.angle, room: plus[0] || minus[0], outside: plus[0] ? minus[1] : plus[1] });
  }
  if (now.doors.some((o) => !o.room)) {   // away from the middle of the house
    const b = solid.length ? solid : [{ box: [0, 0, 0, 0] }], mx = (Math.min(...b.map((r) => r.box[0])) + Math.max(...b.map((r) => r.box[2]))) / 2, mz = (Math.min(...b.map((r) => r.box[1])) + Math.max(...b.map((r) => r.box[3]))) / 2;
    for (const o of now.doors) if (!o.room && (o.x - mx) * Math.cos(o.angle * Math.PI / 180) + (o.z - mz) * Math.sin(o.angle * Math.PI / 180) < 0) o.angle += 180;
  }
  known.set(d, now); return now;
}

/** The doors one cannot see through on a floor, as it is drawn now: { x, z, nx, nz, half }. A glazed door lets the eye through, and so does one that its sensor says is open. */
export function shutDoors(k, floor = 0) {
  const d = k._data || {}, open = new Set((d.openings || []).filter((o) => o.ent && k._hass?.states?.[o.ent]?.state === "on").flatMap((o) => o.object || [])), out = [];
  for (const o of d.object || []) {
    if (!(/^dorr_/.test(o.n) || NAMED.test(o.n)) || open.has(o.n) || (o.d || []).some((p) => /glas/i.test(p.m || ""))) continue;
    const q = leaf(o); if (q && q.low < floor + 1 && q.high > floor + 1) out.push({ x: q.x, z: q.z, nx: Math.cos(q.angle * Math.PI / 180), nz: Math.sin(q.angle * Math.PI / 180), half: q.width / 2 });
  }
  return out;
}

/** Does the opening with this name lead out? A window and a gate do, unless the drawing has a room on both sides of it. */
export function leadsOut(d, n) {
  if (NAMED.test(n)) return true;
  if (OTHER.test(n)) return !readOpenings(d).inner.has(n);
  return /^dorr_/.test(n) && readOpenings(d).doors.some((o) => o.n === n);
}
/** The outer door with that name in a drawn home, or undefined. A ready-made model has its own names and its own way of being read. */
export const drawnDoor = (d, n) => (/^dorr_/.test(n) && !NAMED.test(n) ? readOpenings(d).doors.find((o) => o.n === n) : undefined);

function toStreet(d, x, z) {
  let best = Infinity;
  for (const w of (d.surroundings && d.surroundings.roads) || []) for (let i = 1; i < (w.p || []).length; i++) {
    const [ax, az] = w.p[i - 1], ex = w.p[i][0] - ax, ez = w.p[i][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1)));
    best = Math.min(best, Math.hypot(ax + t * ex - x, az + t * ez - z));
  }
  return best;
}

/** What in Home Assistant is connected to each opening: Map of its name -> entities. */
function wired(k) {
  const d = k._data || {}, on = new Map(), add = (ent, n) => { if (ent && n) on.set(n, [...(on.get(n) || []), ent]); };
  for (const o of d.openings || []) for (const n of o.object || []) add(o.ent, n);
  for (const [n, ent] of Object.entries(d.clickable || {})) add(ent, n);
  for (const [ent, n] of Object.entries(k._entConn || {})) add(ent, n);
  return on;
}

/** The front door, or null in a home without an outer door. sure = the home says which one it is; otherwise it is only one of the doors, and a text must name
 *  it after its room. sensor = something in Home Assistant is connected to it. What somebody has chosen counts first, then the entrance, then the street.
 *  byLock = false: as if no door had a lock. */
export function frontDoor(k, byLock = true) {
  const d = k && k._data; let D = readOpenings(d).doors; if (!D.length) return null;
  if (!k._doorType && k._readOut) doorRead(k);
  const own = d.entityList && d.entityList.read_object, type = k._doorType || {}, on = wired(k);
  const ents = (o) => on.get(o.n) || [], tell = (o, sure) => ({ ...o, sure, sensor: ents(o).length > 0 });
  const name = D.find((o) => o.n === own) || D.find((o) => FRONT.test(o.n)); if (name) return tell(name, true);
  const keep = (f) => { const l = D.filter(f); if (l.length) D = l; return l.length; };
  keep((o) => !ents(o).some((e) => type[e] === "indoor" || type[e] === "windowPane"));
  const ground = keep((o) => !(o.outside && isBalcony(o.outside))), lock = byLock && keep((o) => ents(o).some((e) => e.startsWith("lock."))), chosen = keep((o) => ents(o).some((e) => type[e] === "outdoor"));
  const level = (o) => (o.room && o.room.storey) || 0, low = Math.min(...D.map(level)), g = groundStorey(d); if (!keep((o) => level(o) === g)) keep((o) => level(o) === low); if (D.length === 1) return tell(D[0], !!(ground || lock || chosen));
  for (const fits of INSIDE) if (keep((o) => fits(o.n.replace(/^dorr_/, "")) || (o.room && fits(`${o.room.id} ${o.room.nameLabel || ""}`, o.room.nameLabel)))) break;
  // A name always goes first. When none of them says it, the room whose area has the icon of a hall.
  if (D.length > 1 && !D.some((o) => INSIDE.some((fits) => fits(o.n.replace(/^dorr_/, "")) || (o.room && fits(`${o.room.id} ${o.room.nameLabel || ""}`, o.room.nameLabel)))) && !swedish(k._hass)) keep((o) => o.room && !said("rooms", o.room.nameLabel) && useByArea(k._hass, d, o.room) === "hall");
  if (D.length === 1) return tell(D[0], true);
  const way = D.map((o) => [toStreet(d, o.x, o.z), o]).sort((a, b) => a[0] - b[0]); if (way[1][0] - way[0][0] >= CLEAR) return tell(way[0][1], true);
  return tell(D.find((o) => ents(o).length) || D[0], false);
}

// ---------- the lock on the front door ----------
/** A rule for home-lists.js. */
export const LOCKS = { kinds: { lock: true } };
const SHUT = new Set(["locked", "unavailable", "unknown"]);
/** The locks of the house: not the one of the car, the freezer or the letter box, and not one that is hidden in Home Assistant. */
function houseLocks(h) {
  const all = listsOf(h).of(LOCKS); if (!all.length) return all;   // the rest goes through every door of the home
  const R = h.entities || {}, other = notHouse(h), thing = (e) => { const r = R[e] || {}; return thingIn(r.translation_key || "") || notADoor(`${nameLabel(h, e)} ${((h.devices || {})[r.device_id] || {}).name || ""}`); };
  return all.filter((e) => !hidden(h, e) && !other.has(e) && !thing(e)).sort();
}
/** Which outer door a lock sits on: the one it is connected to, the one with a sensor in the same device, or the one in the room of its area. sure = no other
 *  door fits as well. room = the room of its area. inner = it is connected to a door inside the home. */
function doorOf(k, e, front, on) {
  const d = k._data, h = k._hass, R = h.entities || {}, { doors, inner } = readOpenings(d), r = R[e] || {}, dev = r.device_id, ents = (n) => on.get(n) || [];
  const room = (d.regions || {})[r.area_id || ((h.devices || {})[dev] || {}).area_id] || null, one = (l) => ({ door: l.find((o) => front && o.n === front.n) || l[0], sure: l.length === 1, room });
  const tied = doors.filter((o) => ents(o.n).includes(e)); if (tied.length) return one(tied);
  if ([...inner].some((n) => ents(n).includes(e))) return { door: null, sure: false, room, inner: true };
  const same = dev ? doors.filter((o) => ents(o.n).some((x) => (R[x] || {}).device_id === dev)) : []; if (same.length === 1) return one(same);
  const beside = room ? doors.filter((o) => o.room && o.room.id === room && !(o.outside && isBalcony(o.outside))) : []; return beside.length ? one(beside) : { door: null, sure: false, room };
}
/** The lock on the front door: { ent, door, room, sure, open }, or null when no lock can be told to be it. What somebody has chosen in the settings goes first, then
 *  the lock a ready-made model names, then the lock on the door frontDoor() finds, and last the only lock of the house. door and room = the names of the door and of
 *  the room inside it, null when they are not known. sure = it is the front door that is locked by it; otherwise a text says the name of the lock (lockText). */
export function frontLock(k) {
  const h = k && k._hass, d = k && k._data; if (!h || !h.states || !d) return null;
  const E = d.entityList || {}, chosen = [(k._config || {}).lock, E.lock].find((e) => typeof e === "string" && e.startsWith("lock.")), own = chosen || E.read, on = wired(k), front = frontDoor(k);
  const open = (e) => !!h.states[e] && !SHUT.has(h.states[e].state), give = (e, o, room, sure) => ({ ent: e, door: o ? o.n : null, room: (o && o.room && o.room.id) || room, sure: !!sure, open: open(e) });
  const alone = (e, x, sure) => give(e, x.door || (!x.room && front && front.sure ? front : null), x.room, sure);
  if (own) {
    const x = doorOf(k, own, front, on); if (own === E.read) return give(own, x.door || front, x.room, true);   // the model says that it is the front door
    return alone(own, x, x.sure && front && front.sure && x.door.n === front.n);
  }
  const all = houseLocks(h).map((e) => ({ e, ...doorOf(k, e, front, on) })).filter((x) => !x.inner), there = front && front.sure ? all.filter((x) => x.door && x.door.n === front.n) : [];
  if (there.length) {   // two locks on it, and only one of them is open: that one is named, the door is not unlocked
    const loose = there.filter((x) => open(x.e)), x = loose[0] || there[0], other = all.length > there.length && frontDoor(k, false);
    return give(x.e, front, x.room, x.sure && (!loose.length || loose.length === there.length) && (!other || (other.sure && other.n === front.n)));   // other: a lock on another door, so having a lock does not make this the front door
  }
  return all.length === 1 ? alone(all[0].e, all[0], false) : null;
}
/** What is said when it is unlocked, else "". */
export const lockText = (k, l = frontLock(k)) => (!l || !l.open ? "" : l.sure ? say("The front door is unlocked.") : `${say("{a} is unlocked", { a: k._name(l.ent) })}.`);

/** Where a sign about the outdoors hangs: above the front door, else on the outer wall nearest the street (the longest one without a street), else nowhere (null). */
export function outdoorSpot(k) {
  const o = frontDoor(k), d = k._data || {}, UP = 0.9, OUT = 0.3; if (o) { const a = o.angle * Math.PI / 180; return { x: o.x + Math.cos(a) * OUT, y: o.high + UP, z: o.z + Math.sin(a) * OUT }; }
  const solid = (d.room || []).filter((r) => r.box && !isBalcony(r)), g = groundStorey(d), rooms = solid.filter((r) => (r.storey || 0) === g); let best = null;
  for (const r of rooms) {
    const P = cornersOf(r);
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const [ax, az] = P[j], ex = P[i][0] - ax, ez = P[i][1] - az, L = Math.hypot(ex, ez); if (L < 0.5) continue;
      const x = ax + ex / 2, z = az + ez / 2, inside = (s) => rooms.some((q) => within(x + (-ez / L) * s, z + (ex / L) * s, cornersOf(q))), a = inside(0.4), b = inside(-0.4); if (a === b) continue;
      const s = a ? -1 : 1, way = toStreet(d, x, z), score = Number.isFinite(way) ? -way : L; if (!best || score > best.score + 1e-6) best = { score, x: x + (-ez / L) * s * OUT, y: floorOf(r) + 2.1 + UP, z: z + (ex / L) * s * OUT };
    }
  }
  return best && { x: best.x, y: best.y, z: best.z };
}
