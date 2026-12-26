// Which entities are persons, doors, motion sensors and so on. That changes only when one comes, goes or becomes another sort, and not a hundred times a second:
// the ids are found once, and after that only their states are read.
//   listsOf(h).of(RULE)   the ids that fit, in the order of the home. Shared by everyone who asks with the same rule: never change it (it is frozen).
//   listsOf(h).size       how many entities there are
// A rule: { kinds: { lock: true, binary_sensor: new Set(["door"]) }, state?: (state object) => true, id?: (id) => true }. Make it once, outside the function that asks.
// Names, areas and the registry are never kept here: whoever needs them reads them as they are now.
// Home Assistant never changes a state object, it puts a new one in its place (as in quick-changes.js).
import { changed } from "./quick-changes.js";

const kind = (e) => e.slice(0, e.indexOf(".")), cls = (s) => (s && s.attributes ? s.attributes.device_class : undefined);
const fits = (rule, k, s) => { const c = rule.kinds[k]; return !!c && (c === true || c.has(cls(s))) && (!rule.state || rule.state(s)); };

// What tells that somebody is there. The only list of it: every part of the card asks here.
export const TOUCHES = new Set(["motion", "occupancy", "presence", "moving"]);
// "moving" is also what a garage door, a car, a robot and a phone say of themselves. Then it is the thing that moves, and nobody is in the room.
const GOES = new Set(["cover", "valve", "vacuum", "lawn_mower", "device_tracker"]), going = new WeakMap();
const itself = (h, id) => { const R = h.entities, dev = R && R[id] && R[id].device_id; if (!dev) return false; let l = going.get(R); if (!l) { l = new Set(); for (const e in R) if (R[e].device_id && GOES.has(kind(e))) l.add(R[e].device_id); going.set(R, l); } return l.has(dev); };
/** This sensor tells that somebody is there. */
export const seesPeople = (h, id) => { if (!id.startsWith("binary_sensor.")) return false; const c = cls((h.states || {})[id]); return TOUCHES.has(c) && !(c === "moving" && itself(h, id)); };
export const PERSONS = { kinds: { person: true } }, ROBOTS = { kinds: { vacuum: true, lawn_mower: true } }, PLAYERS = { kinds: { media_player: true } };
export const MOTION = { kinds: { binary_sensor: TOUCHES } }, OPENINGS = { kinds: { binary_sensor: new Set(["door", "window", "opening", "garage_door"]) } };

export class HomeLists {
  constructor() { this.by = new Map(); }
  get size() { return this.all.length; }
  take(st) {
    const was = this.st; if (st === was) return this; const d = was && changed(st, was); this.st = st;
    if (!d || d.whole || d.ids.length * 2 > this.all.length) {   // something has come or gone, or it is a new connection, where the order can be another
      this.all = Object.keys(st); this.kinds = this.all.map(kind); this.by.clear();
    } else if (this.by.size) for (const e of d.ids) { const k = kind(e); for (const r of this.by.keys()) if (r.kinds[k] && fits(r, k, st[e]) !== fits(r, k, was[e])) this.by.delete(r); }
    return this;
  }
  of(rule) {
    let ids = this.by.get(rule); if (ids) return ids; ids = [];
    for (let i = 0; i < this.all.length; i++) { const e = this.all[i], k = this.kinds[i]; if (rule.kinds[k] && fits(rule, k, this.st[e]) && (!rule.id || rule.id(e))) ids.push(e); }
    this.by.set(rule, Object.freeze(ids)); return ids;
  }
}

// One for each connection. Time travel has other states, and gets a connection of its own at every step: it has lists of its own, and those of now are left alone.
const homes = new WeakMap(), other = new HomeLists(), past = new HomeLists();
export function listsOf(h) {
  const st = (h && h.states) || {}, key = h && h.connection; if (h && h.timeTravel != null) return past.take(st);
  if (!key || typeof key !== "object") return other.take(st);
  let l = homes.get(key); if (!l) homes.set(key, (l = new HomeLists())); return l.take(st);
}
