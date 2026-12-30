// The lamps of the whole house, counted once and in one way: Home, Rooms, Lighting and More all read them here, so that they never say different things.
// A lamp on a wall switch is one of them when it is connected to a drawn lamp (room-lights.js); lampsOnce() counts it once.
// "All off" is only said when every lamp has answered. Nothing here draws.
//   lines(h, rooms)                             one line per room: how many lamps are lit, off, or give no answer
//   outdoorLamps(h, rooms, { chosen, drawn })   the lamps outside: the dashboard's setting, else the picture of the plot and the areas outdoors
//   rows(h, rooms, outside)                     one line per room or outdoor area, with the lamps a slider moves and how bright they are
//   lampSum(h, rows, outside) / lampWords(h, sum)   how many are lit inside, outside and elsewhere, and how many are silent; the same in words
//   drawnOutside(card, house)                   the lamps outside in the picture of the plot, fetched once for every tab
import { countWord, lampsOnce } from "./quick-room-list.js";
import { roomStates } from "./quick-room-state.js";
import { canDim, isOn, pctOf, roomLights } from "./quick-lamp-sheet.js";
import { canControl } from "./quick-model.js";
import { readSaved } from "./quick-files.js";
import { asNew } from "./old-words.js";
import { areaOfEntity, areaOfRoom } from "./room-facts.js";
import { outdoorAreas } from "./room-areas.js";
import { partLight } from "./light-parts.js";
import { DEAD } from "./home-status.js";
import { dom } from "./dashboard-state.js";
import { read } from "./ha-storage.js";
import { Changes, structure } from "./quick-changes.js";
import { t, byName } from "./lang.js";

const silent = (h, e) => DEAD.has(String(h.states[e].state));
// A lamp that has come after the picture was drawn is found through its area, and the picture leaves it out when it stops answering.
// Here it is counted: otherwise its room would be said to be off. An area that two drawn rooms share cannot say which of them it is in.
function gone(h, rooms, states, lights = Object.keys(h.entities || {})) {
  const known = new Set(rooms.flatMap((r) => r.lights || [])), n = new Map(), of = new Map(), shared = new Set();
  for (const s of states) if (s.area) { if (of.has(s.area)) shared.add(s.area); of.set(s.area, s.id); }
  for (const e of lights) {
    if (!e.startsWith("light.") || known.has(e) || (h.states[e] || {}).state !== "unavailable" || Array.isArray(h.states[e].attributes.entity_id) || partLight(h, e)) continue;
    const a = areaOfEntity(h, e); if (of.has(a) && !shared.has(a)) n.set(of.get(a), (n.get(of.get(a)) || 0) + 1);
  }
  return n;
}
const once = (h, r) => { const l = r.lights || [], L = lampsOnce(h, l); return L === l ? r : { ...r, light: undefined, lights: L }; };
const said = (rooms) => rooms.map((r) => [r.id, r.area_id, ...(r.lights || [])].join()).join("|");   // which lamps the rooms have, not whether they are lit
/** What each room has to say. on: lit lamps, off: lamps that answer and are off, quiet: lamps that do not answer (never counted as off). */
export function lines(h, all, C = null, name = "") {
  const rooms = all.map((r) => once(h, r)), by = new Map(rooms.map((r) => [r.id, r])), keep = C ? (n, ...a) => C.keep(name + n, ...a) : (n, key, reads, work) => work(), states = roomStates(h, rooms, { evening: false, events: false, keep }).rooms;
  const lost = keep("lost", [said(rooms)], structure, () => gone(h, rooms, states, C ? C.ids("light").filter((e) => (h.entities || {})[e]) : undefined));
  return states.map((s) => {
    const r = by.get(s.id), L = (r.lights || []).filter((e) => h.states[e]), missing = lost.get(s.id) || 0, quiet = L.filter((e) => silent(h, e)).length + missing, on = s.lamps.on, T = s.temperature;
    return { id: s.id, name: s.name, lights: L, on, quiet, off: L.length + missing - on - quiet, total: L.length + missing, raw: r.raw, usable: L.filter((e) => canControl(h, e)), turnOff: s.turnOff, temperature: T && T.available && Number.isFinite(T.value) ? T.value : null };
  });
}

const lampsOf = (l) => (Array.isArray(l) ? l : []).filter((e) => typeof e === "string");
const NONE = {}, none = (h) => ({ ...h, entities: NONE });
/** chosen: entities and area ids from the setting; when given, nothing is guessed. drawn: the lamps outside in the picture of the plot. */
export function outdoorLamps(h, rooms, { chosen, drawn } = {}) {
  const given = [].concat(chosen || []).map((x) => (typeof x === "string" ? x : (x && (x.entity || x.area)) || "")).filter(Boolean), own = given.filter((x) => x.includes("."));
  const known = rooms.map((r) => ({ id: r.id, nameLabel: r.nameLabel, area_id: areaOfRoom(h, { area_id: r.area_id, light: r.lights }) }));
  const areas = new Set(given.length ? given.filter((x) => !x.includes(".")) : outdoorAreas({ room: known }, h.areas));
  const inArea = areas.size ? Object.keys(h.entities || {}).filter((e) => e.startsWith("light.") && h.states[e] && !partLight(h, e) && !Array.isArray(h.states[e].attributes.entity_id) && areas.has(areaOfEntity(h, e))) : [];
  return new Set(roomLights(none(h), [lampsOnce(h, [...(given.length ? own : lampsOf(drawn)), ...inArea])])[0].filter((e) => h.states[e]));   // a group counts as its lamps
}

// Which rooms and lamps there are changes seldom: it is worked out again only when the registry, the rooms or the lamps outside have changed.
export class Split {
  constructor() { this.C = new Changes(); }
  /** The lamps outside, by the setting, the picture of the plot and the areas. */
  out(h, rooms, chosen, drawn) {
    const k = [h.entities, h.areas, said(rooms), drawn, chosen]; if (this.outOf && this.outOf.every((x, i) => x === k[i])) return this.outs;
    this.outOf = k; return (this.outs = outdoorLamps(h, rooms, { chosen, drawn: drawn || [] }));
  }
  take(h, rooms, outside) {
    if (this.h !== h.entities || this.outside !== outside || this.areas !== h.areas) {
      Object.assign(this, { h: h.entities, rooms: null, outside, areas: h.areas });
      // A lamp on the outer wall can belong to the room behind it. Neither the room's switch nor "Turn everything off" may reach it.
      this.inside = Object.fromEntries(Object.entries(h.entities || {}).filter(([e]) => !outside.has(e)));
      const by = new Map(); for (const e of outside) { const a = areaOfEntity(h, e) || ""; if (!by.has(a)) by.set(a, []); by.get(a).push(e); }
      this.yard = [...by].map(([a, lights]) => ({ id: "out:" + a, area: a, lights }));
    }
    if (this.rooms !== rooms) {
      this.rooms = rooms; this.indoor = rooms.filter((r) => r.id !== "outdoor" && r.id !== "ute").map((r) => ({ ...r, light: undefined, lights: lampsOnce(h, r.lights || []).filter((e) => !outside.has(e)) }));
    }
    return this;
  }
}
const dimmable = (h, L) => L.filter((e) => isOn(h.states[e]) && canDim(h.states[e]) && canControl(h, e));
export const levelOf = (h, L) => Math.max(0, ...L.map((e) => pctOf(h.states[e])));
export function rows(h, rooms, outside, split = new Split()) {
  const s = split.take(h, rooms, outside), out = s.yard.map((r) => ({ ...r, nameLabel: ((h.areas || {})[r.area] || {}).name || t(h, s.yard.length > 1 ? "Other lamps outside" : "Lamps outside") }));
  const more = (l, out) => { const dim = dimmable(h, l.usable); return { ...l, outside: out, dim, dims: l.usable.some((e) => canDim(h.states[e])), level: levelOf(h, dim) }; };
  const inside = { ...h, entities: s.inside }, C = s.C.take(inside);
  return [...lines(inside, s.indoor, C, "in ").map((l) => more(l, false)), ...lines(none(h), out, C, "out ").map((l) => more(l, true)).sort((a, b) => (b.on > 0) - (a.on > 0) || byName(a.name, b.name))].filter((l) => l.total);
}

/** Every lamp in the house. other: lit lamps that no drawn room has and that are not known to be outside. list: from rows(). */
export function lampSum(h, list, outside = new Set(), lights = Object.keys(h.states)) {
  const n = (k, out) => list.reduce((a, l) => a + (l.outside === out ? l[k] : 0), 0), seen = new Set(outside); for (const l of list) for (const e of l.lights) seen.add(e);
  let other = 0; for (const e of lights) if (e.startsWith("light.") && !seen.has(e) && isOn(h.states[e]) && lampItself(h, e)) other++;
  return { on: n("on", false), out: n("on", true), other, quiet: n("quiet", false) + n("quiet", true) };
}
// A group counts as its lamps, a part of a lamp as the lamp, and a device's own indicator light is not a lamp.
const lampItself = (h, e) => { const r = (h.entities || {})[e] || {}; return !r.hidden && !r.entity_category && !Array.isArray(h.states[e].attributes.entity_id) && !partLight(h, e); };
/** Only the number of lit lamps in the rooms is known: the rest is read from Home Assistant. */
export function lampsFrom(h, on) {
  const l = Object.keys(h.states).filter((e) => dom(e) === "light" && lampItself(h, e));
  return { on, out: 0, other: Math.max(0, l.filter((e) => isOn(h.states[e])).length - on), quiet: l.filter((e) => DEAD.has(String(h.states[e].state))).length };
}
/** In a home without drawn rooms every lamp is only a lamp. */
export function lampsAll(h) { const x = lampsFrom(h, 0); return { ...x, on: x.other, other: 0, none: !Object.keys(h.states).some((e) => dom(e) === "light") }; }
/** short: "3 on" instead of "3 lights on". With lamps lit outside as well the inside is named too, "3 indoors, 2 outside": otherwise the second number reads as a part of the first. */
export function lampWords(h, s, short = false) {
  if (s.none) return t(h, "No lights");
  const away = [s.out && t(h, "{n} outside", { n: s.out }), s.other && t(h, "{n} elsewhere", { n: s.other })].filter(Boolean), quiet = s.quiet ? t(h, "{n} not responding", { n: s.quiet }) : "";
  return [s.on ? s.out ? t(h, short ? "{n} indoors" : s.on === 1 ? "{n} light on indoors" : "{n} lights on indoors", { n: s.on }) : (short ? t(h, "{n} lit", { n: s.on }) : countWord(h, s.on)) : quiet ? "" : t(h, away.length ? "Off indoors" : "All off"), ...away, quiet].filter(Boolean).join(", ");
}

const OUTSIDE_MS = 8000;
/** The lamps outside in the picture of the plot, saved at home or delivered with the model. Resolves to [] when there are none, or no answer in time. */
export function drawnOutside(card, house) {
  if (card.config.outdoor) return Promise.resolve([]);
  const h = card.hass, pick = (d) => { const r = d && Array.isArray(d.room) && d.room.find((x) => x.id === "outdoor" || x.id === "ute"); return r ? r.light || r.lights : null; };
  const look = async () => {
    const saved = h && pick(((await readSaved(h, "plot", read, async () => "").catch(() => null)) || {}).room); if (saved) return saved;
    for (let i = 0; i < 40 && !(house() && house()._base); i++) await new Promise((r) => setTimeout(r, 200));
    const k = house(), url = k && k._base && k._base("quick-plot-rooms.json"), r = url && (await fetch(url, { cache: "no-cache" })); return r && r.ok ? pick(await asNew(await r.json())) : null;
  };
  let timeout;
  return (card.plotLamps ||= Promise.race([look(), new Promise((r) => { timeout = setTimeout(r, OUTSIDE_MS); })]).finally(() => clearTimeout(timeout)).then((l) => { if (!l) card.plotLamps = null; return l || []; }, () => { card.plotLamps = null; return []; }));
}
