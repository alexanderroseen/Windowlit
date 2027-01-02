

import { homeWords, said } from "./home-words.js";
import { named } from "./name-words.js";
import { only, validDoor } from "./saved-parts.js";

export const OPENING = new Set(["door", "window", "opening", "garage_door"]);
export const DOOR_KEY = "sg_dorrtyp", DOOR_CHOICE = { outdoor: "Front door", indoor: "Interior door", windowPane: "Window" };
const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
export async function doorRead(k) {
  if (k._doorType) return; k._doorType = {};
  try { k._doorType = only(await k._readOut(DOOR_KEY), validDoor); } catch (e) {   }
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
// The nine languages with files of their own: the word that says what it is decides, "Window by the door" is a window. "none" is what is only at a window: a blind, a curtain, a robot that cleans it.
const atHome = (s) => { const own = said("openings", s); return own && (own.all.has("none") ? "none" : own.kind); };
export const windowWord = (s) => { const own = atHome(s); return own ? own === "window" : WINDOWS(s); }, doorWord = (s) => { const own = atHome(s); return own ? own === "door" : /tür/iu.test(s) || DOORS(s); };
// In a home with a local opening dictionary, do not call a generic contact a door.
export function openingKind(dc, name) {
  if (dc === "window") return "window";
  if (!["door", "garage_door", "opening"].includes(dc) || !homeWords().some((d) => d.openings)) return null;
  if (dc !== "opening") return "door";
  const word = atHome(name);
  if (word) return word === "none" ? "opening" : word;
  const window = WINDOW_NAME.test(name) || windowWord(name), door = DOOR_NAME.test(name) || doorWord(name);
  return window === door ? "opening" : window ? "window" : "door";
}
/** What a sensor sits on, for its icon: "window", "door", "opening" (nobody has said) or null for something else. What the owner has chosen goes first, then the drawing, then its name and what it calls itself. k: the card, when there is one. */
export function openingShape(h, id, k) {
  const s = ((h && h.states) || {})[id], dc = ((s && s.attributes) || {}).device_class, picked = obj(k && k._doorType)[id]; if (!s || !OPENING.has(dc)) return null;
  if (picked) return picked === "windowPane" ? "window" : "door";
  const drawn = (((k && k._data) || {}).openings || []).find((o) => o.ent === id && typeof o.door === "boolean"); if (drawn) return drawn.door ? "door" : "window";
  const name = s.attributes.friendly_name || "";
  if (dc === "window" || (dc !== "garage_door" && namesWindow(name))) return "window";   // most contact sensors call themselves a door, whatever they sit on
  return openingKind(dc, name) || "door";
}
export function windowName(k, id) { return namesWindow((((k._hass && k._hass.states[id]) || {}).attributes || {}).friendly_name); }
function namesWindow(name) { const n = String(name || ""); return WINDOW_NAME.test(n) ? !DOOR_NAME.test(n.replace(WINDOW_NAME, "")) : windowWord(n) && !doorWord(n) && !DOOR_NAME.test(n); }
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

// Seven days of history is much to ask for each time the 3D card is shown, and the answer hardly changes in a day. The browser keeps it: { house: { day, ids: asked about, often } }.
const OFTEN = "windowlit-doors-often", going = new Map(); let mem = {};
const dayOf = (t) => new Date(t).toDateString();
const oftenRead = () => { try { return obj(JSON.parse(localStorage.getItem(OFTEN) || "{}")); } catch (e) { return mem; } };
function oftenSave(house, x) {
  mem = { ...Object.fromEntries(Object.entries(oftenRead()).filter(([, v]) => obj(v).day === x.day)), [house]: x };   // an answer from another day is of no use to any house
  try { localStorage.setItem(OFTEN, JSON.stringify(mem)); } catch (e) { /* private mode: until the page is reloaded */ }
}
/** Drawn doors that stand open for days: probably interior doors. Asked for once a day for each house, and again when a door has come, gone or been given a type: then it is another list. */
export async function doorsOftenOpen(k, h, now = Date.now(), house = "-") {
  const ids = Object.keys(h.states).filter((id) => id.startsWith("binary_sensor.") && ["door", "opening"].includes(h.states[id].attributes.device_class) && !obj(k._doorType)[id] && doorPlaced(k, id)).sort();
  if (!ids.length || !h.callWS) return new Set();
  const day = dayOf(now), list = ids.join(), kept = obj(oftenRead()[house]);
  if (kept.day === day && Array.isArray(kept.ids) && Array.isArray(kept.often) && kept.ids.join() === list) return new Set(kept.often);
  const key = [house, day, list].join("|"); if (!going.has(key)) going.set(key, askOften(h, ids, now, house, day).finally(() => going.delete(key)));   // two cards on a page, or one that is built anew
  return new Set(await going.get(key));
}
async function askOften(h, ids, now, house, day) {
  try {
    const r = await h.callWS({ type: "history/history_during_period", start_time: new Date(now - 7 * 86400000).toISOString(), end_time: new Date(now).toISOString(), entity_ids: ids, minimal_response: true, no_attributes: true, significant_changes_only: false });
    const often = ids.filter((id) => oftenOpen(r && r[id], now));
    if (ids.some((id) => r && r[id] && r[id].length)) oftenSave(house, { day, ids, often });   // no history at all is not "none of them"
    return often;
  } catch (e) { return []; }   // not kept: asked for again the next time
}

export async function doorSave(k, id, type) {
  k._doorType = obj(await k._others(DOOR_KEY, (v) => { if (type) v[id] = type; else delete v[id]; }, obj));
  return k._doorType;
}
