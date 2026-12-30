/* A thing that stands in one of two places: the car in the garage or on the driveway, the boat on land or by the water. The thing itself says the first place (x, z, y, aimDir), and
   second: { x, z, y, aimDir, ent, when } the other one. ent is what is asked, and when is the answer that means the second place: home, away, open, closed, a zone, or one choice of a list (is:…).
   The thing is one thing and is drawn once, so it is never seen in both. No answer means the first place, and so does a guest: where the car is belongs to those who live here. */
import { listsOf } from "./home-lists.js";
import { GUESTS, guestOn, resident, sitterOn } from "./home-state.js";
import { VEHICLES } from "./inred-ha.js";

export const ASKED = ["device_tracker", "person", "binary_sensor", "cover", "input_select", "input_boolean"];
const NO_ANSWER = /^(unknown|unavailable|none|)$/, WHEN = /^(home|away|open|closed|zone\.[a-z0-9_]{1,200}|is:[^\n]{1,200})$/, ENTITY = /^[a-z0-9_]+\.[a-z0-9_]+$/;
const number = (v, min, max) => typeof v === "number" && Number.isFinite(v) && v >= min && v <= max, word = (v) => String(v ?? "").trim().toLowerCase();
const domain = (e) => String(e || "").split(".")[0], KNOWN = new Set(["x", "z", "y", "aimDir", "ent", "when"]);

export function validSecond(s) {
  if (!s || typeof s !== "object" || Array.isArray(s) || Object.keys(s).some((k) => !KNOWN.has(k))) return false;
  if (!number(s.x, -1000, 1000) || !number(s.z, -1000, 1000) || !number(s.y, -20, 50) || !number(s.aimDir, -3600, 3600)) return false;
  if (!("ent" in s)) return !("when" in s);
  return typeof s.ent === "string" && ENTITY.test(s.ent) && ASKED.includes(domain(s.ent)) && typeof s.when === "string" && WHEN.test(s.when);
}

/** Does what is asked say the second place? null when there is no answer. states: hass.states. */
export function saysSecond(states, { ent, when } = {}) {
  const x = ent && (states || {})[ent], s = word(x && x.state); if (!x || !when || NO_ANSWER.test(s)) return null;
  if (when.startsWith("is:")) return s === word(when.slice(3));
  if (when.startsWith("zone.")) { if (when === "zone.home") return s === "home"; const zone = states[when]; return zone ? s === word(zone.attributes && zone.attributes.friendly_name) : null; }   // a tracker says the name of the zone it is in
  const says = (yes, no) => (yes.includes(s) ? true : no.includes(s) ? false : null), moves = /^(device_tracker|person)$/.test(domain(ent));
  if (when === "home" || when === "away") { const home = moves ? s === "home" : says(["home", "on"], ["not_home", "away", "off"]); return home === null ? null : home === (when === "home"); }
  const open = says(["open", "opening", "closing", "on"], ["closed", "off"]); return open === null ? null : open === (when === "open");   // a door on its way down is not shut yet
}

/** Somebody who does not live here looks at the home. */
export function guestLooks(h, config) {
  if (!h || !h.states || resident(h)) return false; const l = listsOf(h).of(GUESTS); return sitterOn(h.states, config, l) || guestOn(h.states, config, l);
}
/** Is the thing in its second place now? The same answer in 3D and in the pictures of the house. */
export const secondNow = (h, second, config) => !!second && saysSecond(h && h.states, second) === true && !guestLooks(h, config);
export const atSecond = (k, f) => !!f && secondNow(k._hass, f.second, k._config);
/** The thing where it is now. seen: the answer that puts it there comes from what it is connected to, so that a car that is "away" is seen where it stands when it is away. */
export function placed(k, f) {
  if (!f || !f.second || !atSecond(k, f)) return f;
  return inSecond(f);
}
export const inSecond = (f) => { const { x, z, y, aimDir, ent } = f.second; return { ...f, x, z, y, aimDir, seen: ent === f.ent }; };
/** Which place it is drawn in right now, 0 or 1. A car that leaves drives from there: it is not moved yet when its sensors say something new. */
export const drawnIn = (k, id) => (((k._data || {}).object || []).find((q) => q.n === id) || {}).at || 0;

/* ---- the house file: the same car once for each place it can stand in, with the name of the place ---- */
const key = (f) => JSON.stringify([f.type, f.m, f.f]);
/** "The car on the driveway" and "The car in the garage" are the car. */
export function sameName(a, b) {
  const p = String(a || "").split(/\s+/), q = String(b || "").split(/\s+/); let n = 0; while (n < p.length && n < q.length && p[n] === q[n]) n++;
  return p.slice(0, n).join(" ") || String(a || "");
}
/** items: { id: thing }. Two cars alike, each with its place by name, are read as one with two places: the one that comes first in the file is the first place. Two cars that are followed by
 *  a tracker each are two cars, and two chairs alike are two chairs. The file is not touched. */
export function pairPlaces(items) {
  const groups = new Map(); for (const [id, f] of Object.entries(items || {})) if (f && typeof f === "object" && typeof f.place === "string" && f.place && !f.second && !f.hidden && VEHICLES.includes(f.type)) (groups.get(key(f)) || groups.set(key(f), []).get(key(f))).push([id, f]);
  const second = new Map(), gone = new Set();
  for (const l of groups.values()) {
    const places = [...new Set(l.map(([, f]) => f.place))]; if (places.length !== 2) continue;
    const [a, b] = places.map((p) => l.filter(([, f]) => f.place === p)); for (const same of [true, false]) for (const [id, f] of a) {   // those with the same tracker first, then the first of the one place with the first of the other
      const o = !second.has(id) && b.find(([n, g]) => !gone.has(n) && ((f.ent || "") === (g.ent || "") || (!same && (!f.ent || !g.ent)))); if (o) { second.set(id, o[1]); gone.add(o[0]); }
    }
  }
  if (!gone.size) return items;
  return Object.fromEntries(Object.entries(items).filter(([id]) => !gone.has(id)).map(([id, f]) => { const s = second.get(id); return [id, s ? { ...f, nameLabel: sameName(f.nameLabel, s.nameLabel), ...(f.ent || s.ent ? { ent: f.ent || s.ent } : {}), second: { x: s.x, z: s.z, y: s.y, aimDir: s.aimDir || 0 } } : f]; }));
}
