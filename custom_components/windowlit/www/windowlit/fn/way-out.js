// The ways out of the house when there is smoke or gas: from every room to an outer door, through the doors, open passages and stairs of the drawing, and never through a room where an alarm sounds.
// It says what is drawn and nothing more: smoke moves, so nothing here may sound like a promise. A balcony and a door on an upper floor are no ways out.
import { obstacle, isObscured } from "./rays.js";
import { stairsOf, waysOf } from "./air-paths.js";
import { isOutdoors } from "./room-use.js";
import { roomAt } from "./room-at.js";
import { sensorPlace, name as plain } from "./emergency.js";
import { storeyNames } from "./storey-name.js";
import { THREE } from "../overview.js";
import { homeNow, lang, say } from "./lang.js";

const STEP = 0.1, WIDE_ENOUGH = 0.6, LOW = 0.4, CLOSET = 0.6;   // a room that is less deep than CLOSET is a closet: nobody is in it
const NEAR_FIRE = 20, LAST = 1000;      // metres added for a room that stands open to the alarm, and for a garage door, which may need power: taken only when nothing else is left
const BALCONY = /balk|balc|parveke|loggia|lodżi/i, NORDIC_BALCONY = /altan/i;   // "altan" is a balcony in Danish and Norwegian, a deck at the ground in Swedish
const level = (r) => r.storey || 0;
const isBalcony = (r) => { const s = r.nameLabel || r.id; return BALCONY.test(s) || (/^(da|nb|no)/.test(lang(homeNow())) && NORDIC_BALCONY.test(s)); };

/** Can somebody walk through an opening without a door? The air passes over a counter and a railing, people do not. */
function walkable(k, g) {
  const walls = obstacle(k), y = (g.a.y || 0) + LOW, ray = new THREE.Ray(), dir = new THREE.Vector3(g.n[0], 0, g.n[1]), count = Math.round((g.half * 2) / STEP); let free = 0;
  for (let i = 0; i < count; i++) {
    const s = -g.half + (i + 0.5) * STEP, from = new THREE.Vector3(g.at[0] - g.n[1] * s - g.n[0] * 0.25, y, g.at[2] + g.n[0] * s - g.n[1] * 0.25);
    free = isObscured(walls, ray.set(from, dir), 0.001, 0.25 + (g.far || 0.05) + 0.05) ? 0 : free + 1; if (free * STEP >= WIDE_ENOUGH - 1e-6) return true;
  }
  return false;
}

/** Everything one can walk through: { a, b, from, to, m } between two rooms, and { a, from, garage } out of the house. */
function passages(k) {
  const d = k._data, drawn = d.openingRooms || {}, outdoor = (d.room || []).filter((r) => isOutdoors(d, r)), inner = [], outer = [];
  const typeOf = (w) => w.names.map((n) => drawn[n]?.type).find(Boolean) || "";
  for (const w of waysOf(k)) {
    if (w.kind === "window" || (w.kind === "gap" && !walkable(k, w))) continue;
    if (w.b) { inner.push({ a: w.a, b: w.b, from: w.at, to: w.at, m: 0, open: w.kind === "gap" }); continue; }
    if (level(w.a) !== 0 || w.names.some((n) => drawn[n]?.room?.some((id) => id && !d.room.some((r) => r.id === id)))) continue;
    if (typeOf(w) === "glazing" && !(d.openings || []).some((o) => (o.door || (k._hassLive || k._hass)?.states?.[o.ent]?.attributes?.device_class === "door") && (o.object || []).some((n) => w.names.includes(n)))) continue;   // a wall of glass counts only when its sensor is that of a door
    const beyond = [0.4, 0.8].map((s) => roomAt(outdoor, w.at[0] + w.n[0] * s, w.at[2] + w.n[1] * s, { storey: level(w.a) })).find(Boolean); if (beyond && isBalcony(beyond)) continue;
    outer.push({ a: w.a, from: w.at, garage: typeOf(w) === "garageDoor" || w.names.some((n) => /garageport/i.test(n)) });
  }
  for (const s of stairsOf(k)) inner.push({ a: s.a, b: s.b, from: s.from, to: s.to, m: Math.hypot(...s.from.map((v, i) => v - s.to[i])) });
  return { inner, outer };
}

const middle = (r) => [(r.box[0] + r.box[2]) / 2, r.y || 0, (r.box[1] + r.box[3]) / 2], flat = (p, q) => Math.hypot(p[0] - q[0], p[2] - q[2]);

/** The shortest way from a room to an outer door: { rooms: [...], exit } or null. closed: rooms that are not walked through; one that stands in such a room may leave it. */
function shortest({ inner, outer }, start, closed, near) {
  const queue = [{ room: start, at: middle(start), m: 0, rooms: [start] }], done = new Set();
  while (queue.length) {
    queue.sort((p, q) => p.m - q.m); const s = queue.shift(); if (s.exit) return s;
    const key = s.by ? s.room.id + "|" + s.by : ""; if (done.has(key)) continue; done.add(key);
    for (const x of outer) if (x.a === s.room) queue.push({ ...s, m: s.m + flat(s.at, x.from) + (x.garage ? LAST : 0), exit: x });
    inner.forEach((w, i) => {
      const back = w.b === s.room, to = back ? w.a : w.a === s.room ? w.b : null; if (!to || closed.has(to) || s.rooms.includes(to)) return;
      queue.push({ room: to, by: String(i), at: back ? w.from : w.to, m: s.m + flat(s.at, back ? w.to : w.from) + w.m + (near.has(to) ? NEAR_FIRE : 0), rooms: [...s.rooms, to] });
    });
  }
  return null;
}

/** The way from every room indoors. alarms: the rooms where an alarm sounds.
    [{ room, rooms, exit, way: "clear" | "past" | "none" }]: "past" when the only way that is drawn goes through an alarm, "none" when no way is drawn. */
export function waysOut(k, alarms = []) {
  const d = k._data, P = passages(k), closed = new Set(alarms), near = new Set(P.inner.filter((w) => w.open).flatMap((w) => (closed.has(w.a) ? [w.b] : closed.has(w.b) ? [w.a] : [])));
  return (d.room || []).filter((r) => r.box && Math.min(r.box[2] - r.box[0], r.box[3] - r.box[1]) >= CLOSET && !isOutdoors(d, r)).map((room) => {
    const clear = shortest(P, room, closed, near), found = clear || shortest(P, room, new Set(), new Set());
    return { room, rooms: found ? found.rooms : [room], exit: found ? found.exit : null, way: clear ? "clear" : found ? "past" : "none" };
  });
}

/** The same in words for the alarm: { lines: short ones, one for each place to leave by; each: the whole way from every room }. null when the drawing has no way out at all. */
export function wayOutWords(k, ids) {
  const places = ids.map((id) => sensorPlace(k, id)?.room);
  if (places.some((r) => !r || !r.box || !k._data.room.includes(r))) return { lines: [say("It is not known in which room an alarm sounds. A way may go past it."), say("No route found.")], each: [] };
  const list = waysOut(k, places); if (!list.some((x) => x.exit)) return null;
  const floor = storeyNames(k._data, k._hass), same = (r, q) => q !== r && plain(q) === plain(r) && level(q) !== level(r), twice = new Set(list.map((x) => x.room).filter((r) => list.some((y) => same(r, y.room))));
  const name = (r) => plain(r) + (twice.has(r) ? ` (${floor(level(r))})` : ""), names = (l) => [...new Set(l.map((x) => name(x.room)))].join(", ");   // two bedrooms on two floors are not the same bedroom
  const by = new Map(); for (const x of list) if (x.way === "clear") { const key = x.exit.a.id + (x.exit.garage ? "|garage" : ""); by.set(key, [...(by.get(key) || []), x]); }
  const lines = [...by.values()].sort((a, b) => a[0].exit.garage - b[0].exit.garage || b.length - a.length).map((l) => say(l[0].exit.garage ? "Out from {a}, if the garage door opens: {rooms}" : "Out from {a}: {rooms}", { a: name(l[0].exit.a), rooms: names(l) }));
  const past = list.filter((x) => x.way === "past"), none = list.filter((x) => x.way === "none");
  if (past.length) lines.push(say("Only past the alarm: {rooms}. If there is smoke on the way, stay, close the door and call for help from a window.", { rooms: names(past) }));
  if (none.length) lines.push(say("No way out is drawn: {rooms}", { rooms: names(none) }));
  const step = (x) => x.rooms.flatMap((r, i) => (i && level(r) !== level(x.rooms[i - 1]) ? [say("Stairs"), name(r)] : [name(r)]));
  const each = list.filter((x) => x.way === "clear").map((x) => ({ past: false, text: [...step(x), x.exit.garage ? say("Garage door") : say("Out")].join(" → ") }));
  return { lines, each };
}
