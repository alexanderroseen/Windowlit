// What every room in the quick card has to show right now. Pure: reads hass and the rooms of the picture, draws nothing, sends nothing.
//   const s = roomStates(hass, L.room, { width, height, zoom, evening });
// How it looks is decided where it is drawn. The fields are described in projekt/KONTO2-RUMSLAGE.md.
import { t } from "./lang.js";
import { dom, nameLabel } from "./home-status.js";
import { canControl } from "./quick-model.js";
import { isOn, lampName, pctOf, roomLights } from "./quick-lamp-sheet.js";
import { roomRows, counts } from "./quick-room-list.js";
import { EVENT_MS, MIN_H, MIN_W } from "./quick-badges.js";
import { ZOOM_DOTS } from "./quick-dots.js";
import { areaOfEntity, areaOfRoom, roomFacts } from "./room-facts.js";
import { any, classed, of, structure } from "./quick-changes.js";

export const MAX_POOLS = 8;                            // light pools in the whole picture: each one is a mask the tablet has to blend
export const DIMMEST = 0.35;                           // a lamp at 1 % still has to be seen
const CLIMATE = any(of("climate"), classed("sensor", new Set(["temperature", "humidity"])));
const START_MS = 2 * 60e3, START_MANY = 5;             // so many states set in the first minutes = Home Assistant has just started
const SAME_PCT = 10, SAME_COLOUR = 40;
const GATES = new Set(["garage", "door", "gate"]), OPENINGS = new Set(["door", "window", "opening", "garage_door"]);

const complete = (h) => ({ ...h, states: h?.states || {}, entities: h?.entities || {}, devices: h?.devices || {}, areas: h?.areas || {} });
const isPlace = (l) => typeof l?.entity === "string" && Array.isArray(l.xy) && l.xy.length === 2 && l.xy.every(Number.isFinite);
// The same home with only these entities in the registry, so that asking once per room does not go through all of it every time.
const onlyEntities = (h, want) => { const entities = {}; for (const id in h.entities) if (want(id)) entities[id] = h.entities[id]; return { ...h, entities }; };
const strengthOf = (pct) => (pct > 0 ? Math.round((DIMMEST + (1 - DIMMEST) * Math.min(100, pct) / 100) * 100) / 100 : 0);

// colour null = the lamp does not say: use the picture's own light. white = a shade of white, no colour anyone has chosen.
export function lampColour(S) {
  const a = S?.attributes || {}, c = Array.isArray(a.rgb_color) && a.rgb_color.length === 3 && a.rgb_color.every(Number.isFinite) ? a.rgb_color.map((v) => Math.max(0, Math.min(255, Math.round(v)))) : null;
  const top = c ? Math.max(...c) : 0, colour = top ? c : null;
  return { colour, white: !colour || a.color_mode === "color_temp" || (top - Math.min(...c)) / top < 0.15 };
}
const alike = (a, b) => (a.colour && b.colour ? Math.hypot(...a.colour.map((v, i) => v - b.colour[i])) <= SAME_COLOUR : a.white && b.white);

// ---------- what has happened ----------
const EVENTFUL = /^(person|lock|cover|binary_sensor)\./;
function eventKey(h, id) {
  const { state, attributes: a = {} } = h.states[id], d = dom(id);
  if (d === "person") return { home: "{n} came home", not_home: "{n} left home" }[state];
  if (d === "lock") return { locked: "{n} was locked", unlocked: "{n} was unlocked" }[state];
  if (d === "cover" && GATES.has(a.device_class)) return { open: "{n} was opened", closed: "{n} was closed" }[state];
  if (d === "binary_sensor" && OPENINGS.has(a.device_class)) return { on: "{n} was opened", off: "{n} was closed" }[state];
  return undefined;
}
// Every state gets a new time when Home Assistant starts, and nothing is older than the start. Those are readings, not events.
// The times are compared as text (UTC, down to the second): reading thousands of dates on every change is slow on a tablet.
function startOver(states) {
  const second = (id) => String(states[id].last_changed || "").slice(0, 19); let first = "";
  for (const id in states) { const s = second(id); if (s && (!first || s < first)) first = s; }
  const from = Date.parse(first + "Z"); if (!Number.isFinite(from)) return -Infinity;
  const end = new Date(from + START_MS).toISOString().slice(0, 19); let n = 0;
  for (const id in states) { const s = second(id); if (s && s <= end && ++n >= START_MANY) return from + START_MS; }
  return -Infinity;
}
/** Events of the last 30 minutes, newest first: { at, entity, area, text }. The text has no time in it. */
export function recentEvents(hass, now = Date.now()) {
  const h = complete(hass), out = [];
  for (const id in h.states) {
    if (!EVENTFUL.test(id) || h.entities[id]?.hidden) continue;
    const key = eventKey(h, id), at = key ? Date.parse(h.states[id].last_changed || "") : NaN;
    if (at > now - EVENT_MS && at <= now + 6e4) out.push({ at, entity: id, area: dom(id) === "person" ? null : areaOfEntity(h, id), text: t(hass, key, { n: nameLabel(h, id) }) });
  }
  const start = out.length ? startOver(h.states) : 0;
  return out.filter((e) => e.at > start).sort((a, b) => b.at - a.at || (a.entity < b.entity ? -1 : 1));
}

// ---------- the light in the evening picture ----------
// Where the lamp stands. A lamp without a place of its own stands where a group it belongs to has been placed.
function placesOf(h, id, placed) {
  const own = placed.filter((l) => l.entity === id);
  return (own.length ? own : placed.filter((l) => h.states[l.entity]?.attributes?.entity_id?.includes?.(id))).map((l) => l.xy);
}
function glowOf(h, lights, placed) {
  const lit = lights.filter((e) => isOn(h.states[e])).map((e) => ({ entity: e, pct: pctOf(h.states[e]), ...lampColour(h.states[e]), at: placesOf(h, e, placed) }));
  if (!lit.length) return { whole: { mode: "none", strength: 0, colour: null, white: true, pools: [] }, pools: [], partly: false };
  // One light for the whole room: a lamp that is off, or does not answer, takes its share away.
  const sum = lit.reduce((n, l) => n + l.pct, 0), mix = lit.every((l) => l.colour) ? [0, 1, 2].map((i) => Math.round(lit.reduce((n, l) => n + l.colour[i] * l.pct, 0) / sum)) : null;
  const whole = { mode: "room", strength: strengthOf(sum / lights.length), colour: mix, white: lit.every((l) => l.white), pools: [] };
  const partly = lit.length < lights.length, pct = lit.map((l) => l.pct), even = Math.max(...pct) - Math.min(...pct) < SAME_PCT && lit.every((l) => alike(l, lit[0]));
  if ((!partly && even) || lit.some((l) => !l.at.length)) return { whole, pools: [], partly };
  const at = new Map();                                // several lamps on one spot make one pool: the strongest
  for (const l of lit) for (const xy of l.at) { const k = xy.join(); if (!at.has(k) || at.get(k).pct < l.pct) at.set(k, { entity: l.entity, xy, pct: l.pct, strength: strengthOf(l.pct), colour: l.colour, white: l.white }); }
  return { whole, partly, pools: [...at.values()].map(({ pct: _, ...p }) => p) };
}
// The pools go first to rooms where one light for the whole room would be wrong, then to the largest. A room gets all its pools or none.
function sharePools(glows, rooms, most) {
  const size = (r) => Number(r.surface) || (Array.isArray(r.box) ? (r.box[2] - r.box[0]) * (r.box[3] - r.box[1]) : 0), out = glows.map((g) => g.whole); let left = most;
  glows.map((g, i) => ({ g, i, size: size(rooms[i]) })).filter((x) => x.g.pools.length)
    .sort((a, b) => b.g.partly - a.g.partly || b.size - a.size || a.i - b.i)
    .forEach(({ g, i }) => { if (g.pools.length > left) return; left -= g.pools.length; out[i] = { ...g.whole, mode: "pools", pools: g.pools }; });
  return out;
}

// ---------- the action ----------
/** Turn off everything that is lit in the room, or null when there is nothing to turn off. */
export function turnOffRoom(hass, lights) {
  const ids = lights.filter((e) => canControl(hass, e) && isOn(hass.states[e]));
  return ids.length ? { count: ids.length, call: { domain: ids.every((e) => dom(e) === "light") ? "light" : "homeassistant", service: "turn_off", data: {}, target: { entity_id: ids } } } : null;
}

// ---------- temperature ----------
// The same reading as in the room sheet. roomFacts goes through and sorts every entity it is given, so each room is only given its
// thermometers and what sits in the same device.
function temperatures(h, areas) {
  const inArea = new Map(), onDevice = new Map(), put = (m, k, v) => { if (k) { if (!m.has(k)) m.set(k, []); m.get(k).push(v); } };
  for (const id in h.entities) {
    if (!h.states[id]) continue; put(onDevice, h.entities[id].device_id, id);
    if (id.startsWith("climate.") || (id.startsWith("sensor.") && h.states[id].attributes?.device_class === "temperature")) put(inArea, areaOfEntity(h, id), id);
  }
  return areas.map((area) => {
    if (!area) return null;
    const own = inArea.get(area) || [], ids = new Set([...own, ...own.flatMap((id) => onDevice.get(h.entities[id].device_id) || []), h.areas[area]?.temperature_entity_id]);
    const part = (all) => Object.fromEntries([...ids].filter((id) => id && all[id]).map((id) => [id, all[id]]));
    return roomFacts({ ...h, states: part(h.states), entities: part(h.entities) }, area).temperature;
  });
}

/**
 * rooms: the rooms of the picture ({ id, nameLabel, light or lights, lamps: [{ entity, xy }], box, surface, area_id }), 0-1 of the picture.
 * view: width and height of the picture in px before zoom, zoom, evening (false = the day picture), now, maxPools,
 * events (false = nobody shows them), keep (from Changes in quick-changes.js: what has not changed is not worked out again).
 */
export function roomStates(hass, rooms, view = {}) {
  const h = complete(hass), list = (Array.isArray(rooms) ? rooms : []).filter((r) => r?.id), { width = 0, height = 0, zoom = 1, now = Date.now(), maxPools = MAX_POOLS, events: tell = true, keep = (name, key, reads, work) => work() } = view;
  const evening = view.evening ?? h.states["sun.sun"]?.state === "below_horizon";
  const given = list.map((r) => (r.light || r.lights || []).filter((e) => typeof e === "string")), lights = keep("lights", [given.join("|")], structure, () => roomLights(onlyEntities(h, (id) => id.startsWith("light.") || given.some((l) => l.includes(id))), given)).map((l) => l.filter((e) => h.states[e]));
  const areas = list.map((r, i) => areaOfRoom(h, { area_id: r.area_id, light: given[i] })), temps = keep("temperatures", [areas.join("|")], CLIMATE, () => temperatures(h, areas)), events = tell ? recentEvents(hass, now) : [];
  const placed = list.map((r) => (r.lamps || []).filter((l) => isPlace(l) && h.states[l.entity]));
  const glows = sharePools(list.map((r, i) => glowOf(h, evening ? lights[i] : [], placed[i])), list, maxPools);
  const named = list.map((r, i) => ({ id: r.id, nameLabel: String(r.nameLabel || r.id), lights: lights[i] }));

  const states = list.map((r, i) => {
    const L = lights[i], T = temps[i], box = Array.isArray(r.box) && r.box.length === 4 ? r.box : null;
    const roomy = !!box && (box[2] - box[0]) * width * zoom >= MIN_W && (box[3] - box[1]) * height * zoom >= MIN_H;
    return {
      id: r.id, name: named[i].nameLabel, area: areas[i],
      lamps: { on: L.filter((e) => isOn(h.states[e])).length, total: L.length, unavailable: L.filter((e) => h.states[e].state === "unavailable").length },
      temperature: T && { ...T, show: T.available && roomy },
      event: (areas[i] && events.find((e) => e.area === areas[i])) || null,
      glow: glows[i],
      dots: placed[i].map((l) => {
        const S = h.states[l.entity], available = S.state !== "unavailable", on = isOn(S);
        return { entity: l.entity, name: lampName(h, l.entity, named[i].nameLabel), xy: l.xy, on, available, show: zoom >= ZOOM_DOTS || (!evening && on) };
      }),
      turnOff: turnOffRoom(h, L),
    };
  });
  // Lit rooms first, in the same order as the list of lights; rooms without lamps last.
  const rank = new Map(roomRows(h, named).map((r, i) => [r.id, i])), at = (s) => rank.get(s.id) ?? Infinity;
  states.sort((a, b) => (at(a) === at(b) ? a.name.localeCompare(b.name) : at(a) - at(b)));
  return { rooms: states, lamps: counts(h, named), event: events[0] || null, evening };
}
