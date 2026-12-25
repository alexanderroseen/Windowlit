// Which doors and locks belong to the house, and what they are called. A car's doors, a fridge and a letter box have the same
// sensors as a front door, but an open one says nothing about the house. What somebody has chosen in the settings always counts.
//   notHouse(h)          a Set of the locks and openings that are something else
//   summed(h, open)      of the openings that are open: a Set of those that only say the same thing once more ("Any door open")
//   openingName(h, e)    "Freezer" instead of "Door sensor freezer Contact"
import { dom, nameLabel } from "./entity-names.js";
import { notADoor, thingIn } from "./name-words.js";

const OPENING = new Set(["door", "window", "opening", "garage_door"]), COVER = new Set(["garage", "door", "gate"]);
// What Home Assistant says goes before the name: integrations with nothing but machines, keys that say which one, and a window is never a fridge.
const MACHINES = new Set(["home_connect", "miele", "homewhiz", "electrolux"]), HOUSE = new Set(["window", "garage_door"]);
function thing(h, e, name) {
  const r = (h.entities || {})[e] || {}, key = r.translation_key || "";
  if (MACHINES.has(r.platform) || /cooler|chiller/.test(key) || thingIn(key)) return true;
  return dom(e) !== "cover" && !HOUSE.has(((h.states[e] || {}).attributes || {}).device_class) && notADoor(name);
}
const SENSOR = /^(?:magnet(?:ic)?[ -]?sensor|magnet(?:kontakt|sensor)|(?:door|window|contact|opening)(?: and window)?[ -]?(?:sensor|contact)|dörr(?:sensor|kontakt|givare)|fönster(?:sensor|kontakt|givare)|öppningssensor|türsensor|fenstersensor)\s+(?=\S)/iu;
const CLASS = /\s+(?:contact|kontakt|door|dörr|window|fönster|opening|öppning|tür|fenster)$/iu;

const deviceOf = (h, e) => ((h.entities || {})[e] || {}).device_id || null;
const isOpening = (h, e) => { const c = ((h.states[e] || {}).attributes || {}).device_class; return c ? (OPENING.has(c) && dom(e) === "binary_sensor") || (COVER.has(c) && dom(e) === "cover") : false; };

let seen = null, cars = null;
/** Devices that move and count their distance: a tracker or an odometer beside doors or a lock. Worked out again only when the registry changes. */
function vehicles(h) {
  if (seen === h.entities && cars) return cars;
  const per = new Map();
  for (const e of Object.keys(h.entities || {})) { const d = deviceOf(h, e); if (d) (per.get(d) || per.set(d, []).get(d)).push(e); }
  const out = new Set();
  for (const [d, list] of per) {
    if (!list.some((e) => dom(e) === "lock" || isOpening(h, e))) continue;
    if (list.some((e) => dom(e) === "device_tracker" || (dom(e) === "sensor" && ((h.states[e] || {}).attributes || {}).device_class === "distance"))) out.add(d);
  }
  if (Object.keys(h.states || {}).length) { seen = h.entities; cars = out; }
  return out;
}

let last = {};
export function notHouse(h) {
  const out = new Set(); if (!h || !h.states) return out;
  // several parts of a view ask at the same change: the answer is kept until Home Assistant sends new states or a new registry
  if (last.states === h.states && last.entities === h.entities && last.devices === h.devices) return new Set(last.out);
  const moving = vehicles(h);
  for (const e of Object.keys(h.states)) {
    const lock = dom(e) === "lock"; if (!lock && !isOpening(h, e)) continue;
    const d = deviceOf(h, e), name = `${nameLabel(h, e)} ${(d && ((h.devices || {})[d] || {}).name) || ""}`;
    if ((d && moving.has(d)) || (!lock && thing(h, e, name))) out.add(e);
  }
  last = { states: h.states, entities: h.entities, devices: h.devices, out: new Set(out) };
  return out;
}

// A group, or a helper without a device. It is left out only while a door of its own stands open as well: a home is never shown as closed because of this.
export const helper = (h, e) => { const r = (h.entities || {})[e] || {}; return Array.isArray(((h.states[e] || {}).attributes || {}).entity_id) || (["template", "group"].includes(r.platform) && !r.device_id); };
export const helpers = (h) => Object.keys(h.states).filter((e) => isOpening(h, e) && helper(h, e));
export function summed(h, open) { const l = [...open], more = l.filter((e) => helper(h, e)); return new Set(more.length < l.length ? more : more.slice(1)); }

export function openingName(h, e) {
  const all = nameLabel(h, e); if (!isOpening(h, e)) return all;
  const short = all.replace(SENSOR, ""), s = short === all ? all : short.replace(CLASS, "");
  return s ? s[0].toLocaleUpperCase() + s.slice(1) : all;
}
