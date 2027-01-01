// Which doors and locks belong to the house, and what they are called. A car's doors, a fridge and a letter box have the same
// sensors as a front door, but an open one says nothing about the house. What somebody has chosen in the settings always counts.
//   notHouse(h)          a Set of the locks, openings and frost guards that are something else
//   summed(h, open)      of the openings that are open: a Set of those that only say the same thing once more ("Any door open")
//   openingName(h, e)    "Freezer" instead of "Door sensor freezer Contact"
import { dom, hidden, kindOf, nameLabel } from "./entity-names.js";
import { notADoor, thingIn } from "./name-words.js";

// What Home Assistant says goes before the name: integrations with nothing but machines, keys that say which one, and a window is never a fridge.
const MACHINES = new Set(["home_connect", "miele", "homewhiz", "electrolux"]), HOUSE = new Set(["window", "garage_door"]);
const CHILD = /child(?:ren)?[ -]?(?:proof |safety )?lock|barnl[åa]s|kindersicherung/iu;
function thing(h, e, name) {
  const r = (h.entities || {})[e] || {}, key = r.translation_key || "";
  if (MACHINES.has(r.platform) || /cooler|chiller/.test(key) || thingIn(key)) return true;
  if (dom(e) === "binary_sensor" && (/child_?lock/.test(key) || CHILD.test(name))) return true;   // the buttons of a plug or a radiator, not a door
  return dom(e) !== "cover" && !HOUSE.has(((h.states[e] || {}).attributes || {}).device_class) && notADoor(name);
}
const SENSOR = /^(?:magnet(?:ic)?[ -]?sensor|magnet(?:kontakt|sensor)|(?:door|window|contact|opening)(?: and window)?[ -]?(?:sensor|contact)|dörr(?:sensor|kontakt|givare)|fönster(?:sensor|kontakt|givare)|öppningssensor|türsensor|fenstersensor|capteur (?:de )?(?:porte|fenêtre)|sensor (?:de )?(?:puerta|ventana)|sensore (?:porta|finestra)|(?:deur|raam|dør|vindu|vindue)sensor|(?:ovi|ikkuna)anturi|czujnik (?:drzwi|okna))\s+(?=\S)/iu;
const CLASS = /\s+(?:contact|kontakt|door|dörr|window|fönster|opening|öppning|tür|fenster|porte|contacto|contatto|kosketin)$/iu;

const deviceOf = (h, e) => ((h.entities || {})[e] || {}).device_id || null;
const isOpening = (h, e) => kindOf(e, h.states[e]) === "opening";

let seen = null, cars = null;
/** Devices that move and count their distance: a tracker or an odometer beside doors or a lock. Worked out again only when the registry changes. */
function vehicles(h) {
  if (seen === h.entities && cars) return cars;
  const per = new Map();
  for (const e of Object.keys(h.entities || {})) { const d = deviceOf(h, e); if (d) (per.get(d) || per.set(d, []).get(d)).push(e); }
  const out = new Set();
  for (const [d, list] of per) {
    if (!list.some((e) => /^(lock|opening)$/.test(kindOf(e, h.states[e])))) continue;
    if (list.some((e) => dom(e) === "device_tracker" || (dom(e) === "sensor" && ((h.states[e] || {}).attributes || {}).device_class === "distance"))) out.add(d);
  }
  if (Object.keys(h.states || {}).length) { seen = h.entities; cars = out; }
  return out;
}

let last = {};
/** The locks, doors, windows and gates of the house: what "locked and closed" is about. Every view counts here (Control, Check, Home, the quick cards, the wall), so that the same home never has two numbers.
 *  Not a thermometer, a motion sensor or a smoke alarm: they say nothing about a door. Not what is hidden, a car, a fridge, an inside door, or a sensor beside a lock that already answers for it.
 *  indoor: has(id) for the doors inside the house. ids: only these are looked at. gate(id): a garage door that only the drawing knows. */
export function houseDoors(h, { indoor = new Set(), ids = Object.keys((h && h.states) || {}), gate = () => false } = {}) {
  const locks = [], openings = [], R = (h && h.entities) || {}, other = notHouse(h);
  for (const e of ids) {
    const kind = kindOf(e, h.states[e]) || (gate(e) ? "opening" : ""); if (kind !== "lock" && kind !== "opening") continue;
    if (!hidden(h, e) && !other.has(e) && !(indoor && indoor.has(e)) && (R[e] || {}).platform !== "mobile_app") (kind === "lock" ? locks : openings).push(e);
  }
  const twin = doubled(h, locks); return { locks: locks.filter((e) => !twin.has(e)), openings };
}

export function notHouse(h) {
  const out = new Set(); if (!h || !h.states) return out;
  // several parts of a view ask at the same change: the answer is kept until Home Assistant sends new states or a new registry
  if (last.states === h.states && last.entities === h.entities && last.devices === h.devices) return new Set(last.out);
  const moving = vehicles(h);
  for (const e of Object.keys(h.states)) {
    const kind = kindOf(e, h.states[e]), lock = dom(e) === "lock"; if (kind !== "lock" && kind !== "opening" && kind !== "cold") continue;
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

/** Of these locks: the sensors of a device that also has a lock. The lock speaks for both: such a sensor often tells how it was last turned, and not whether it is locked. */
export function doubled(h, locks) { const own = new Set(locks.filter((e) => dom(e) === "lock").map((e) => deviceOf(h, e)).filter(Boolean)); return new Set(locks.filter((e) => dom(e) !== "lock" && own.has(deviceOf(h, e)))); }

export function openingName(h, e) {
  const all = nameLabel(h, e); if (!isOpening(h, e)) return all;
  const short = all.replace(SENSOR, ""), s = short === all ? all : short.replace(CLASS, "");
  return s ? s[0].toLocaleUpperCase() + s.slice(1) : all;
}
