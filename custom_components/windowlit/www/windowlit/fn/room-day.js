// What has happened in one room between two times. Pure: reads the history it is given, draws nothing, sends nothing, has no texts.
//   const room = roomSources(hass, area);                      // on every change
//   const day = roomDay(history, room, from, to);              // history as in time.js: entity id -> [{ t, s, a?, start? }], oldest first
// What nobody has measured is null, "not known", and never zero. The fields are described in projekt/KONTO2-RUMSDAG.md.
// People are not in it: who came and went is for administrators, and is shown by time.js.
import { number, roomFacts } from "./room-facts.js";
import { lampPower } from "./summary.js";
import { fromC, tempUnitOf, toC } from "./home-units.js";

export const BRIDGE_MS = 5 * 60e3;                     // silent for a moment with the same state on both sides (a restart) is not a hole
export const USED_GAP_MS = 10 * 60e3;                  // motion again within this time is the same visit, as in the Motion track
const LIVE_MS = 60e3;                                  // an interval that ends this close to now is still going on
const MOTION = new Set(["motion", "occupancy", "presence"]);
const time = (v) => { const x = Date.parse(v || ""); return Number.isFinite(x) ? x : null; };
const onOff = (e) => (e.on !== undefined ? e.on : e.s === "on" ? true : e.s === "off" ? false : null);

/** Midnight to midnight by the calendar: 23 or 25 hours when the clocks change. */
export function dayOf(t = Date.now()) { const d = new Date(t), at = (n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime(); return { from: at(0), to: at(1) }; }

/* The history is in the unit of the sensor, the day is told in the unit of the home. null: the same. */
const reader = (h, s, unit) => { const own = tempUnitOf(h, s); return !unit || own === unit ? null : (v) => fromC(h, toC(v, own)); };

/** The sensors of a room and how they are right now. room: what roomFacts takes, an area id or { area_id } or { light: [...] }. */
export function roomSources(h, room) {
  const f = roomFacts(h, room), S = h?.states || {}, R = h?.entities || {};
  const now = (x) => ({ entity: x.entity, name: x.name, on: x.state === "on" ? true : x.state === "off" ? false : null, changed: time(S[x.entity].last_changed) });
  // A phone that is "present" is a person, not motion in the room.
  const phones = new Set(Object.keys(R).filter((id) => id.startsWith("device_tracker.") && R[id].device_id).map((id) => R[id].device_id));
  const lights = f.lights.map(now);
  return { lights, motion: f.others.filter((x) => x.entity.startsWith("binary_sensor.") && MOTION.has(S[x.entity].attributes?.device_class) && !phones.has(R[x.entity]?.device_id)).map(now),
    openings: f.openings.map((x) => ({ ...now(x), kind: S[x.entity].attributes.device_class })),
    temperature: f.temperature && { entity: f.temperature.entity, unit: f.temperature.unit, read: reader(h, S[f.temperature.entity], f.temperature.unit) }, power: lampPower(h, lights.map((x) => x.entity)) };
}

// The state all the way from `from` to `to`: [{ from, to, v, t }] without holes. v null = not known. t = when it really began, also before `from`.
function spans(list, from, to, read) {
  const out = [], add = (a, b, v, t) => { const last = out[out.length - 1]; if (b <= a) return; if (last && last.v === v) last.to = b; else out.push({ from: a, to: b, v, t }); };
  const l = (Array.isArray(list) ? list : []).filter((e) => e && Number.isFinite(e.t)).sort((a, b) => a.t - b.t);
  let at = from, v = null, t = null;
  l.forEach((e, i) => {
    const when = i === 0 && e.start ? Math.min(e.t, from) : e.t, next = read(e);
    if (when > at) { const end = Math.min(when, to); add(at, end, v, t); at = end; }
    if (next !== v || t === null) t = when;
    v = next;
  });
  add(at, to, v, t);
  for (let i = 1; i < out.length - 1; i++) {
    const [a, hole, b] = [out[i - 1], out[i], out[i + 1]];
    if (hole.v !== null || hole.to - hole.from > BRIDGE_MS) continue;
    if (a.v === b.v) { a.to = b.to; out.splice(i, 2); i--; } else if (typeof a.v === "number") { a.to = hole.to; out.splice(i, 1); }
  }
  return out;
}
// Several sensors as one: true when one of them is, false only when all of them are known to be.
function together(all, from, to) {
  const cuts = [...new Set([from, to, ...all.flatMap((l) => l.map((x) => x.from))])].sort((a, b) => a - b), at = all.map(() => 0), out = [];
  for (let i = 0; i < cuts.length - 1; i++) {
    let v = false, t = null;
    all.forEach((l, n) => { while (l[at[n]].to <= cuts[i]) at[n]++; const x = l[at[n]]; if (x.v === true) { t = v === true ? Math.min(t, x.t) : x.t; v = true; } else if (x.v === null && v !== true) v = null; });
    const last = out[out.length - 1]; if (last && last.v === v) last.to = cuts[i + 1]; else out.push({ from: cuts[i], to: cuts[i + 1], v, t });
  }
  return out;
}
const lengthOf = (l, v) => l.reduce((n, x) => n + (x.v === v ? x.to - x.from : 0), 0);
// ms: how long it was on. null = not known; atLeast = that long or longer, because some of the time is missing.
function measure(l, from, to, gap = 0) {
  const periods = [];
  for (const x of l) if (x.v === true) { const last = periods[periods.length - 1]; if (last && x.from - last.to < gap) last.to = x.to; else periods.push({ from: x.from, to: x.to, before: x.t <= from, after: false }); }
  if (periods.length) periods[periods.length - 1].after = periods[periods.length - 1].to >= to;
  const ms = periods.reduce((n, p) => n + p.to - p.from, 0), missingMs = to > from ? lengthOf(l, null) : 0;
  return { ms: ms || (to > from && !missingMs) ? ms : null, atLeast: ms > 0 && missingMs > 0, missingMs, periods, gaps: l.filter((x) => x.v === null).map((x) => ({ from: x.from, to: x.to })) };
}
// Since when something that is on right now has been on. The history knows better than last_changed, which starts over with Home Assistant;
// last_changed knows better when it began before the history does. known = false: since then or earlier.
function sinceOf(l, x, from, news) {
  const last = l[l.length - 1], hole = l.length > 1 && l[l.length - 2].v === null, changed = x.changed;
  if (last?.v !== true || (news && changed !== null)) return { since: changed, sinceKnown: changed !== null };
  if (changed !== null && changed < last.t) return { since: changed, sinceKnown: true };
  return { since: last.t, sinceKnown: last.t !== from && !hole };
}

/** The room between two times. An end in the future is cut at now. A kind of sensor the room does not have is null (openings: []). */
export function roomDay(history, room, from, to, now = Date.now()) {
  const end = Math.max(from, Math.min(to, now)), live = to >= now - LIVE_MS && end > from, r = room || {}, silent = [];
  const of = (id) => (typeof history?.get === "function" ? history.get(id) : history?.[id]);
  const track = (x, read = onOff) => {
    // What the sensor says right now, when the history has not got it: fetched a while ago, or the sensor is not recorded.
    const old = of(x.entity) || [], news = live && Number.isFinite(x.changed) && !(old.length && x.changed <= old[old.length - 1].t + 1000);
    const l = spans(news ? [...old, { t: x.changed, on: x.on }] : old, from, end, read); l.news = news;
    silent.push({ entity: x.entity, ms: lengthOf(l, null), l }); return l;
  };
  const one = (x, l) => { const { periods, gaps, ...m } = measure(l, from, end), on = live ? x.on : null; return { entity: x.entity, name: x.name, on, ...m, periods, ...(on ? sinceOf(l, x, from, l.news) : { since: null, sinceKnown: false }) }; };
  const group = (list) => { const l = list.map((x) => track(x)); return { each: list.map((x, i) => one(x, l[i])), all: end > from && l.length ? together(l, from, end) : [] }; };

  const motion = group(r.motion || []), lights = group(r.lights || []), openings = group(r.openings || []);
  let used = null, lit = null, temperature = null;
  if (motion.each.length) { const m = measure(motion.all, from, end, USED_GAP_MS), p = m.periods; used = { first: p[0]?.from ?? null, last: p[p.length - 1]?.to ?? null, now: live ? motion.each.some((x) => x.on) || (motion.each.some((x) => x.on === null) ? null : false) : null, ...m }; }
  if (lights.each.length) {
    const on = lights.each.filter((x) => x.on), first = on.length ? on.reduce((a, b) => ((b.since ?? Infinity) < (a.since ?? Infinity) ? b : a)) : null;
    lit = { ...measure(lights.all, from, end), on: live ? on.length : null, since: first?.since ?? null, sinceKnown: first?.sinceKnown ?? false, watts: live && on.length ? r.power?.watts ?? null : null, lamps: lights.each };
  }
  if (r.temperature) {
    const inside = r.temperature.entity.startsWith("climate."), of1 = (v) => (v === null || !r.temperature.read ? v : r.temperature.read(v)), l = track(r.temperature, (e) => of1(number(inside ? e.a?.current_temperature : e.s))), known = l.filter((x) => x.v !== null);
    const pick = (better) => (known.length ? (({ v, from: at }) => ({ value: v, at }))(known.reduce((a, b) => (better(b.v, a.v) ? b : a))) : null);
    temperature = { entity: r.temperature.entity, unit: r.temperature.unit, low: pick((a, b) => a < b), high: pick((a, b) => a > b), missingMs: lengthOf(l, null) };
  }
  // allMs: when nothing in the room answered. ms: when at least one did not. A sensor that is not recorded at all makes ms the whole time: see sources.
  const holes = end > from && silent.length ? silent.map((x) => x.l.map((y) => ({ ...y, v: y.v === null, t: y.from }))) : null;
  const missing = { ms: holes ? lengthOf(together(holes, from, end), true) : null, allMs: holes ? lengthOf(together(holes.map((l) => l.map((x) => ({ ...x, v: !x.v }))), from, end), false) : null,
    sources: silent.filter((x) => x.ms).map(({ entity, ms }) => ({ entity, ms })).sort((a, b) => b.ms - a.ms) };
  return { from, to: end, live, used, lights: lit, temperature, openings: openings.each.map((x, i) => ({ ...x, kind: r.openings[i].kind })), missing };
}
