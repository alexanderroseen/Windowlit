import { asLight } from "./light-parts.js";

/* The lamps of the home as the 3D card knows them, by one rule for Whole house, the number beside Control, Good night and the screensaver. Home on the dashboard has the same rule for what is outside (outdoorLamps in dashboard-lamps.js). */
/** The lamps in a list one by one, each once: a group in Home Assistant is the lamps in it, and a switch that also is shown as a light is that light. One that does not exist is left out. */
export function eachLamp(k, list) {
  const h = k._hass, st = (h && h.states) || {}, out = new Set(), seen = new Set(), add = (e, depth) => {
    if (seen.has(e)) return; seen.add(e); const s = st[e], m = s && s.attributes && s.attributes.entity_id;
    if (Array.isArray(m) && depth < 4 && m.some((x) => st[x])) m.forEach((x) => add(x, depth + 1)); else if (s) out.add(asLight(h, e));
  };
  for (const e of list) add(e, 0); return [...out];
}
const inRooms = (k) => eachLamp(k, ((k._data && k._data.roomGroups) || []).flatMap((g) => g.light || []));
/** The lamps outside: the ones of the house file, those in an area outdoors, and what is put out from the catalogue where there is no room. A lamp on a balcony belongs to the balcony. What only is connected, such as a grill or a charger, is never in _lampFm. */
export function outsideLamps(k) {
  const d = k._data || {}, rooms = new Set(inRooms(k)), put = [...(k._lampFm || []), ...Object.entries(k._newerL || {})].filter(([, L]) => L.out || L.isOutdoor).map(([e]) => e);
  return [...new Set([...eachLamp(k, [...(d.outdoorLamps || []).flatMap((u) => u.ent || []), ...(d.gardenLamps || [])]), ...eachLamp(k, put).filter((e) => !rooms.has(e))])];
}
/** Every lamp of the home: in the rooms, outside, and one that is put out where no room has it. */
export const houseLamps = (k) => [...new Set([...inRooms(k), ...outsideLamps(k), ...eachLamp(k, (k._lampFm || []).map(([e]) => e))])];
