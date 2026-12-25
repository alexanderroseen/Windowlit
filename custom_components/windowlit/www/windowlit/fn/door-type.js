

import { named } from "./name-words.js";

export const OPENING = new Set(["door", "window", "opening", "garage_door"]);
export const DOOR_KEY = "sg_dorrtyp", DOOR_CHOICE = { outdoor: "Front door", indoor: "Interior door", windowPane: "Window" };
const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
export async function doorRead(k) {
  if (k._doorType) return; k._doorType = {};
  try { k._doorType = obj(await k._readOut(DOOR_KEY)); } catch (e) {   }
}

export function doorPlaced(k, id) {
  const d = k._data || {}, kl = d.clickable || {}, ob = (k._entConn || {})[id];
  return (d.openings || []).some((o) => o.ent === id || (ob && (o.object || []).includes(ob))) || Object.values(kl).includes(id) || !!(ob && kl[ob]);
}
// "Bathroom window" has said where it sits, also when the sensor calls itself a door
const WINDOW_NAME = /(?:fönster|window|fenster)/iu, DOOR_NAME = /(?:dörr|door|tür)/iu;
// The same in the other languages. Whole words: "dor" stands in "corridor", and "tur" (how "tür" is read here) in "temperatur".
const WINDOWS = named("*fenster*|(?!kraam)*raam(?:contact|sensor)*|(?!kraam)*raam|vindue*|(?!vindunder)*vindu(?:er|et|s*)?|*ikkuna*|fenêtres?|ventan(?:a|as|al)|finestr*|okn(?:a|o|ie)|okien*");
const DOORS = named("haustür*|tür(?:kontakt|sensor|öffner)*|(?:voor|achter|schuif|garage|balkon|terras|keuken|kelder|tuin|zij|schuur)?deur(?:en|contact*|sensor*)?|(?:yder|hoved|ytter|inngangs|balkon|balkong|terrasse|altan|bag|skyde|skyve|garage|kælder|kjeller)?dør(?:en|a|kontakt*|sensor*)?|(?:etu|taka|sisä|väli|liuku|lasi)?ovi|ovi(?:anturi|kontakt|tunnist)*|portes?|puertas?|port(?:a|e|one)|drzwi*");
export const windowWord = (s) => WINDOWS(s), doorWord = (s) => /tür/iu.test(s) || DOORS(s);
export function windowName(k, id) { const n = String((((k._hass && k._hass.states[id]) || {}).attributes || {}).friendly_name || ""); return WINDOW_NAME.test(n) ? !DOOR_NAME.test(n.replace(WINDOW_NAME, "")) : windowWord(n) && !doorWord(n) && !DOOR_NAME.test(n); }
/** Which sensors to ask about: not a car, a fridge or a group of doors, and not what the name already answers. One that has an answer stays, so that it can be changed. */
export function whereAsked(k, ids, others) {
  return ids.filter((id) => obj(k._doorType)[id] || !(others.has(id) || windowName(k, id)));
}
export function doorType(k, id, dc) {
  if (!k._doorType && k._readOut) doorRead(k);
  const v = obj(k._doorType)[id];
  if (v) return v === "indoor" ? "indoor" : "outdoor";
  return doorPlaced(k, id) || dc === "window" || dc === "garage_door" || windowName(k, id) ? "outdoor" : "unknown";
}

export async function doorAuto(k, id, innerWall) {
  const dc = ((k._hass && k._hass.states[id]) || { attributes: {} }).attributes.device_class;
  if (!innerWall || !["door", "opening"].includes(dc)) return "";
  await doorRead(k);
  if (k._doorType[id] || doorPlaced(k, id)) return "";
  try { await doorSave(k, id, "indoor"); } catch (e) { return ""; }
  return " Now counts as an interior door (change under Sensors).";
}

export function oftenOpen(list, now = Date.now()) {
  const days = new Set(); let from = null;
  const span = (to) => { for (let t = from + 12 * 3600000; t <= to; t += 86400000) days.add(Math.floor(t / 86400000)); };
  for (const x of list || []) { const t = (x.lc != null ? x.lc : x.lu) * 1000; if (x.s === "on") { if (from == null) from = t; } else if (from != null) { span(t); from = null; } }
  if (from != null) span(now);
  return [...days].some((d) => days.has(d + 1) && days.has(d + 2));
}

export async function doorsOftenOpen(k, h, now = Date.now()) {
  const ids = Object.keys(h.states).filter((id) => id.startsWith("binary_sensor.") && ["door", "opening"].includes(h.states[id].attributes.device_class) && !obj(k._doorType)[id] && doorPlaced(k, id));
  if (!ids.length || !h.callWS) return new Set();
  try {
    const r = await h.callWS({ type: "history/history_during_period", start_time: new Date(now - 7 * 86400000).toISOString(), end_time: new Date(now).toISOString(), entity_ids: ids, minimal_response: true, no_attributes: true, significant_changes_only: false });
    return new Set(ids.filter((id) => oftenOpen(r && r[id], now)));
  } catch (e) { return new Set(); }
}

export async function doorSave(k, id, type) {
  k._doorType = obj(await k._others(DOOR_KEY, (v) => { if (type) v[id] = type; else delete v[id]; }, obj));
  return k._doorType;
}
