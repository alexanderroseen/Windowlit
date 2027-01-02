// What makes an open window or door matter right now: it rains, or the heating in the same room is on (SEN-REGN, SEN-VARME).
// One rule for Home, the quick card and the 3D view. Pure functions: nothing is sent and nothing is stored.
import { offline } from "./contact-state.js";
import { precipitation, weatherSource } from "./weather-state.js";
import { goalRange, tempC } from "./home-units.js";
import { DEAD, hidden } from "./entity-names.js";
import { openingShape } from "./door-type.js";
import { areaOfEntity, number } from "./room-facts.js";

/** A door that somebody walks through lets out no heat worth a word: it has to have stood open this long. */
export const HEAT_MS = 2 * 60000;


/** Does it rain here and now? A rain sensor of the home's own that answers knows better than the weather service. Snow does not count: it does not run in over the sill. */
export function rainsNow(h, weather) {
  let local = false;
  for (const [id,s] of Object.entries(h.states)) {
    if (s.attributes?.device_class !== "precipitation" || !id.startsWith("binary_sensor.") || DEAD.has(s.state) || hidden(h,id)) continue;
    if (s.state === "on") return true;
    local = true;
  }
  return !local && precipitation(h.states[weather]?.state) === "rain";
}

/** Is this thermostat heating the room now? By what it says it does, and otherwise by its goal. */
export function heats(h, id) {
  const s = h.states[id], a = s?.attributes || {}; if (!s || DEAD.has(s.state) || s.state === "off" || hidden(h, id)) return false;
  if (a.hvac_action) return /^(pre)?heating$/.test(String(a.hvac_action).toLowerCase());
  if (!/^(heat|auto|heat_cool)$/.test(s.state)) return false;
  const g = goalRange(s) || {}, goal = number(g.low ?? g.t ?? a.temperature), now = number(a.current_temperature);
  return goal !== null && now !== null && goal > now;
}

/** open: the windows and doors of the house that are open now. Gives Map(id -> "rain" | "heat"), with only those that something can be said about.
 *  shape(id): "window" or "door" where the drawing knows. area(id): the room, the same for a window and a thermostat. */
export function openNews(h, open, { weather, now = Date.now(), shape = (id) => openingShape(h, id), area = (id) => areaOfEntity(h, id) } = {}) {
  const out = new Map(); if (!open.length || h.timeTravel != null || offline(h)) return out;
  const celsius = (s,v) => number(v) === null ? null : tempC(h,s,v);
  const sky = weatherSource(h, weather), rain = rainsNow(h, sky), w = h.states[sky], outside = celsius(w,w?.attributes?.temperature);
  let warm = null;
  for (const id of open) {
    const s = h.states[id]; if (!s || DEAD.has(s.state)) continue;
    if (rain && shape(id) === "window") { out.set(id, "rain"); continue; }
    if (/^(garage|garage_door|gate)$/.test(s.attributes?.device_class || "") || !(now - Date.parse(s.last_changed) >= HEAT_MS)) continue;
    const room = area(id); if (!room) continue;
    if (!warm) {
      warm = new Set();
      for (const [e,s] of Object.entries(h.states)) if (e.startsWith("climate.") && heats(h,e)) {
        const t = celsius(s,s.attributes?.current_temperature);
        if (outside === null || t === null || outside < t) warm.add(area(e));
      }
    }
    if (warm.has(room)) out.set(id, "heat");
  }
  return out;
}

export const NEWS = { rain: "It is raining, and {a} is open", heat: "The heating is on, and {a} is open" };
/** Several at once: the number, and no names that would be cut short. */
export const NEWS_MANY = { rain: "It is raining, and {n} windows are open", heat: "The heating is on, and {n} doors or windows are open" };
