// Everything Home Assistant knows about one room, for the room sheet. Pure: reads hass, sends nothing, draws nothing.
//   const maps = await readVacuumMaps(hass);          // once, when the sheet opens
//   const facts = roomFacts(hass, room, maps);        // on every change
// A room is found through its Home Assistant area, never through names of rooms or devices.
import { partLight } from "./light-parts.js";
import { fromC, tempUnit, tempUnitOf, toC } from "./home-units.js";
import { byNumber } from "./lang.js";

const CLEAN_AREA = 16384;                              // VacuumEntityFeature.CLEAN_AREA, Home Assistant 2026.3 and later
const OPENINGS = new Set(["door", "window", "garage_door", "opening"]);
// Not things in a room: rules, news, people and services.
const NOT_DEVICES = new Set(["ai_task", "automation", "calendar", "conversation", "device_tracker", "event", "image", "notify", "person", "scene", "script", "stt", "sun", "tag", "todo", "tts", "update", "wake_word", "weather", "zone"]);
// A thermometer inside something that does a job measures that thing, not the room.
const WORKERS = new Set(["camera", "climate", "cover", "fan", "humidifier", "light", "lock", "media_player", "siren", "switch", "vacuum", "valve", "water_heater"]);
const domainOf = (id) => id.split(".")[0];
const byId = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
export const number = (v) => (v === null || v === undefined || typeof v === "boolean" || String(v).trim() === "" || !Number.isFinite(Number(v)) ? null : Number(v));

// The entity's own area wins; without one it stands where its device stands.
export const areaOfEntity = (h, id) => { const e = h?.entities?.[id]; return e ? e.area_id || h.devices?.[e.device_id]?.area_id || null : null; };

// room: an area id, or { area_id }, or { light: [...] } as in the quick card's picture data (the area most of its lamps are in).
// room.area is the outline of the floor in that data, so it is never read as an area.
export function areaOfRoom(h, room) {
  if (typeof room === "string") return room || null;
  if (typeof room?.area_id === "string" && room.area_id) return room.area_id;
  const seen = new Set(), count = new Map();
  const add = (id) => {
    if (typeof id !== "string" || seen.has(id)) return; seen.add(id);
    const a = areaOfEntity(h, id), m = h?.states?.[id]?.attributes?.entity_id;
    if (a) count.set(a, (count.get(a) || 0) + 1);
    if (Array.isArray(m)) m.forEach(add);
  };
  (Array.isArray(room?.light) ? room.light : []).forEach(add);
  return [...count].sort((a, b) => b[1] - a[1] || byId(a[0], b[0]))[0]?.[0] || null;
}

const entry = (h, id) => { const s = h.states[id]; return { entity: id, name: String(s.attributes?.friendly_name || id), state: s.state, available: s.state !== "unavailable" }; };
const sorted = (list) => list.sort((a, b) => byNumber(a.name, b.name) || byId(a.entity, b.entity));
// A group stands aside when all its members are in the list anyway; a group whose members are elsewhere is kept.
const withoutGroups = (h, ids) => ids.filter((id) => { const m = h.states[id].attributes?.entity_id, live = Array.isArray(m) ? m.filter((x) => h.states[x]) : []; return !live.length || !live.every((x) => ids.includes(x)); });

// One reading for the room. Order: the sensor chosen for the area in Home Assistant, a room sensor that measures both temperature
// and humidity, any other separate sensor, the thermostat's own reading, a sensor inside a lamp, plug or appliance.
// Temperatures no room has (a freezer, a boiler) come last. Equal ones: first entity id, so the number never jumps between two sensors.
// A sensor without a value is passed over; if none has one, the best is returned with value null.
function reading(h, area, ids, kind, onDevice) {
  const chosen = h.areas?.[area]?.[`${kind}_entity_id`];
  const is = (id, k) => domainOf(id) === "sensor" && h.states[id].attributes?.device_class === k;
  const mates = (id) => onDevice.get(h.entities[id].device_id) || [id];
  const found = [];
  const add = (id, raw, unit, rank) => {
    const s = h.states[id].state, read = s === "unavailable" ? null : number(raw), warm = kind === "temperature" && read !== null, own = warm && tempUnitOf(h, { attributes: { unit_of_measurement: unit } }), c = warm ? toC(read, own) : read;
    const value = warm && own !== tempUnit(h) ? fromC(h, c) : read; if (warm && unit) unit = tempUnit(h);   // told in the unit of the home
    found.push({ value, unit: unit || null, entity: id, available: value !== null, rank: kind === "temperature" && rank && c !== null && (c < 5 || c > 40) ? 5 : rank });
  };
  if (typeof chosen === "string" && h.states[chosen]) add(chosen, h.states[chosen].state, h.states[chosen].attributes?.unit_of_measurement, 0);
  for (const id of ids) {
    const a = h.states[id].attributes || {};
    if (id === chosen) continue;
    if (is(id, kind)) {
      const m = mates(id), other = kind === "temperature" ? "humidity" : "temperature";
      add(id, h.states[id].state, a.unit_of_measurement, m.some((x) => WORKERS.has(domainOf(x))) ? 4 : m.some((x) => is(x, other)) ? 1 : 2);
    } else if (domainOf(id) === "climate" && a[`current_${kind}`] !== undefined && a[`current_${kind}`] !== null) {
      add(id, a[`current_${kind}`], kind === "humidity" ? "%" : tempUnit(h), 3);
    }
  }
  const best = found.sort((a, b) => b.available - a.available || a.rank - b.rank || byId(a.entity, b.entity))[0];
  if (!best) return null;
  const { rank, ...rest } = best; return rest;
}

/** The room's thermometer: the same reading wherever a room is told. Only what may measure the room is looked at, since roomFacts goes through every
    entity it is given. own: the thermometers and thermostats of the area. mates: the entities of a device. */
export function roomThermometer(h, area, own, mates) {
  const chosen = h.areas?.[area]?.temperature_entity_id; if (!area || (!own.length && !chosen)) return null;
  const ids = [...new Set([...own, ...own.flatMap((id) => mates(h.entities[id].device_id) || []), chosen])], part = (all) => Object.fromEntries(ids.filter((id) => id && all[id]).map((id) => [id, all[id]]));
  return roomFacts({ ...h, states: part(h.states), entities: part(h.entities) }, area).temperature;
}
/** The room's thermometer without one that has stopped answering: { value, entity } or null. The same reading as the room itself shows then. */
const thermometersIn = new WeakMap();
export function roomStandIn(h, id) {
  const reg = h.entities || {}, area = areaOfEntity(h, id); if (!area) return null;
  let by = thermometersIn.get(reg); if (!by) thermometersIn.set(reg, by = new Map());
  if (!by.has(area)) {
    const own = Object.keys(reg).filter((e) => areaOfEntity(h, e) === area && (e.startsWith("climate.") || isThermometer(h, e))), on = {};
    for (const e in reg) { const d = reg[e].device_id; if (d) (on[d] ||= []).push(e); }
    by.set(area, { own, mates: Object.fromEntries(own.map((e) => [reg[e].device_id, on[reg[e].device_id]])) });
  }
  const at = by.get(area), { own, mates } = at, chosen = h.areas?.[area]?.temperature_entity_id, seen = [id, h.areas, h.config, h.states[chosen], ...own.map((e) => h.states[e])];
  if (at.seen && at.seen.length === seen.length && at.seen.every((x, i) => x === seen[i])) return at.found;   // Home asks at every change in the home: only a new reading is worked out
  const T = roomThermometer(h, area, own.filter((e) => e !== id && h.states[e]), (d) => mates[d]); at.seen = seen;
  return (at.found = T && T.available && T.entity !== id ? { value: T.value, entity: T.entity } : null);
}
export const isThermometer = (h, id) => id.startsWith("sensor.") && !!h.states[id] && (h.states[id].attributes || {}).device_class === "temperature";

// Which segments of the robot's map belong to which area. The user sets it in the settings of the vacuum; it is kept in the entity
// registry and is not part of hass.entities. Any user may read it. No answer means no button.
export async function readVacuumMaps(h) {
  const ids = Object.keys(h?.states || {}).filter((id) => domainOf(id) === "vacuum" && Number(h.states[id].attributes?.supported_features) & CLEAN_AREA);
  if (!ids.length || typeof h.callWS !== "function") return {};
  try {
    const r = await h.callWS({ type: "config/entity_registry/get_entries", entity_ids: ids });
    return Object.fromEntries(ids.filter((id) => r?.[id]?.options?.vacuum?.area_mapping).map((id) => [id, r[id].options.vacuum]));
  } catch (e) { return {}; }
}

/** The robots that may be able to clean one room: whether they can is known when readVacuumMaps has answered. */
const robotsIn = new WeakMap();
export function roomRobots(h) {
  const reg = h?.entities; if (!reg) return []; let l = robotsIn.get(reg); if (!l) robotsIn.set(reg, l = Object.keys(reg).filter((id) => domainOf(id) === "vacuum" && !reg[id].hidden));
  return l.filter((id) => h.states[id] && (Number(h.states[id].attributes?.supported_features) & CLEAN_AREA || reg[id].platform === "sharkiq"));
}

// The area has segments of its own, and they are not the robot's whole map. When the size of the map is unknown, that is a no.
function coversOnly(map, area) {
  const segments = (a) => (Array.isArray(map?.area_mapping?.[a]) ? map.area_mapping[a].map(String) : []), own = new Set(segments(area));
  if (!own.size) return false;
  const others = Object.keys(map.area_mapping).filter((a) => a !== area && segments(a).length);
  const seen = Array.isArray(map.last_seen_segments) ? map.last_seen_segments.map((s) => String(s?.id)) : [], all = new Set([...seen, ...own, ...others.flatMap(segments)]);
  return own.size < all.size || (seen.length === 1 && all.size === 1 && !others.length);
}

// Shark IQ has an action of its own that takes the room names of its app. The integration rewrites a name like Python's title() and
// refuses names it does not know, so only a name that survives that is used.
const title = (s) => s.replace(/_/g, " ").replace(/\p{L}+/gu, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase());
const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

function roomCall(h, id, area, maps) {
  const a = h.states[id].attributes || {}, target = { entity_id: id };
  if (Number(a.supported_features) & CLEAN_AREA) {
    return h.services?.vacuum?.clean_area && coversOnly(maps?.[id], area) ? { domain: "vacuum", service: "clean_area", data: { cleaning_area_id: [area] }, target } : null;
  }
  const label = h.areas?.[area]?.name;
  if (h.entities?.[id]?.platform === "sharkiq" && h.services?.sharkiq?.clean_room && typeof label === "string" && Array.isArray(a.rooms)) {
    const r = a.rooms.filter((x) => typeof x === "string" && same(x, label) && title(x) === x);
    if (r.length === 1) return { domain: "sharkiq", service: "clean_room", data: { rooms: r }, target };
  }
  return null;
}

// Several robots can reach the room: one that is free goes before one that is out cleaning, and that before one that has stopped with a fault.
const TURN = { docked: 0, idle: 0, paused: 1, returning: 1, cleaning: 2, error: 3 };
export function vacuumFor(h, area, maps, ids = Object.keys(h.states)) {
  const list = ids.filter((id) => domainOf(id) === "vacuum" && h.states[id] && !h.entities?.[id]?.hidden && h.states[id].state in TURN)
    .map((id) => ({ id, call: roomCall(h, id, area, maps) })).filter((x) => x.call)
    .sort((a, b) => TURN[h.states[a.id].state] - TURN[h.states[b.id].state] || byId(a.id, b.id));
  return list.length ? { entity: list[0].id, room: area, start: () => structuredClone(list[0].call) } : null;
}

export function roomFacts(h, room, maps = {}) {
  const out = { temperature: null, humidity: null, lights: [], climate: [], covers: [], media: [], openings: [], others: [], vacuum: null };
  const area = h?.states && h.entities ? areaOfRoom(h, room) : null;
  if (!area) return out;
  // Hidden entities, settings and diagnostics are left out. Unavailable ones stay, marked: a lamp that has lost contact is still in the room.
  const ids = Object.keys(h.entities).filter((id) => h.states[id] && !h.entities[id].hidden && !h.entities[id].entity_category && areaOfEntity(h, id) === area);
  const onDevice = new Map();                           // device -> its entities, also those that are not listed
  for (const id of Object.keys(h.entities)) { const d = h.entities[id].device_id; if (d && h.states[id]) { if (!onDevice.has(d)) onDevice.set(d, []); onDevice.get(d).push(id); } }
  out.temperature = reading(h, area, ids, "temperature", onDevice);
  out.humidity = reading(h, area, ids, "humidity", onDevice);
  const used = new Set([out.temperature?.entity, out.humidity?.entity]);
  const LIST = { light: "lights", climate: "climate", cover: "covers", media_player: "media" };
  for (const id of withoutGroups(h, ids)) {
    const d = domainOf(id), e = entry(h, id);
    if (LIST[d]) { if (d !== "light" || !partLight(h, id)) out[LIST[d]].push(e); }
    else if (d === "binary_sensor" && OPENINGS.has(h.states[id].attributes?.device_class)) out.openings.push({ ...e, open: e.state === "on" ? true : e.state === "off" ? false : null });
    else if (!NOT_DEVICES.has(d) && !used.has(id)) out.others.push(e);
  }
  for (const k of ["lights", "climate", "covers", "media", "openings", "others"]) sorted(out[k]);
  out.vacuum = vacuumFor(h, area, maps);
  return out;
}
