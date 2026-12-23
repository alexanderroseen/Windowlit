// What Home says about the house, worked out from Home Assistant alone: nothing here draws, so every rule can be tested.
// "Everything is calm" is a promise. It is only made when every lock, door and window has answered, and an answer that is missing is never read as locked or closed.
// The same goes for an alarm: one that is silent cannot warn anyone. And while Home Assistant is starting nothing is promised at all.
import { homeStatus, DEAD, OPENING, ALARM, NOT_PERSON, dom, nameLabel } from "./home-status.js";
import { t, hhmm, loc } from "./lang.js";

const GATES = new Set(["garage", "door", "gate", "window"]);
const START_MS = 2 * 60e3, START_MANY = 5;   // so many states set in the first minutes = Home Assistant has just started (as in quick-room-state.js)
export const entry = (x) => (typeof x === "string" ? { entity: x } : x && typeof x.entity === "string" ? x : null);
export const entries = (l) => (Array.isArray(l) ? l : l ? [l] : []).map(entry).filter(Boolean);
const state = (h, e) => (h.states[e] ? String(h.states[e].state) : "unavailable");   // named in the settings but gone from Home Assistant: that is no answer either
export const dead = (h, e) => DEAD.has(state(h, e));
const cls = (h, e) => ((h.states[e] || {}).attributes || {}).device_class;
/** A lock, or a sensor that says whether something is locked: then "on" means unlocked. */
export const isLock = (h, e) => dom(e) === "lock" || (dom(e) === "binary_sensor" && cls(h, e) === "lock");
export const lockState = (h, e) => { const s = state(h, e); return dom(e) === "lock" || DEAD.has(s) ? s : s === "off" ? "locked" : "unlocked"; };
export const isAlarm = (h, e) => (dom(e) === "binary_sensor" && ALARM.has(cls(h, e))) || dom(e) === "alarm_control_panel";
export const alarming = (h, e) => state(h, e) === (dom(e) === "alarm_control_panel" ? "triggered" : "on");
const members = (h, e) => { const l = ((h.states[e] || {}).attributes || {}).entity_id; return Array.isArray(l) ? l.filter((x) => typeof x === "string") : []; };
/** Those that do not answer. A group answers as long as one of its members does, so the members are asked too, and named. */
export function quietOf(h, list) {
  const out = new Map(); for (const x of list) { if (dead(h, x.entity)) out.set(x.entity, x); else for (const e of members(h, x.entity)) if (dead(h, e) && !out.has(e)) out.set(e, { entity: e }); }
  return [...out.values()];
}
let ran = null;
/** Home Assistant answers before everything in it has started: a lock that is missing then is not a lock that is silent. */
export const starting = (h) => { const s = h && h.config && h.config.state; return typeof s === "string" && s !== "RUNNING" && ran !== h.config; };
/** Asked, and it has started: the settings the page has are old. */
export const hasStarted = (config) => { ran = config; };
export const nameOf = (h, x) => x.name || nameLabel(h, x.entity);
const ms = (iso) => Date.parse(iso || 0) || 0;

const DAY = 864e5, midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
export const daysUntil = (at, now) => Math.round((midnight(new Date(at)) - midnight(new Date(now))) / DAY);
/** 21.40, "yesterday 21.40" or "14 Dec 21.40". */
export function clock(h, at, now = Date.now()) {
  const d = new Date(at), n = daysUntil(at, now), k = hhmm(h, d);
  return n === 0 ? k : n === -1 ? t(h, "yesterday {k}", { k }) : `${d.toLocaleDateString(loc(h), { day: "numeric", month: "short" })} ${k}`;
}

export function watched(h, c, indoor = new Set()) {
  const all = Object.keys(h.states);
  const pick = (own, auto) => { const l = entries(own); return l.length ? l : auto().filter((e) => !indoor.has(e)).map((entity) => ({ entity })); };
  return {
    locks: pick(c.locks, () => all.filter((e) => isLock(h, e))),
    openings: pick(c.openings, () => all.filter((e) => (dom(e) === "binary_sensor" && OPENING.has(cls(h, e))) || (dom(e) === "cover" && GATES.has(cls(h, e))))),
    alarms: all.filter((e) => isAlarm(h, e)),
  };
}

const CLOSED = new Set(["off", "closed"]);
/** last = Map(entity -> { state, at }): what a silent lock, door or alarm said last, when that is known. start: until when every time is only that of a restart. */
export function homeNow(h, c = {}, { indoor, last = new Map(), pending = new Map(), now = Date.now(), start = -Infinity } = {}) {
  const { locks, openings, alarms } = watched(h, c, indoor), T = (s, v) => t(h, s, v), at = (e) => clock(h, ms((h.states[e] || {}).last_changed) || now, now);
  // After a restart every state has the time of the restart: that is not when the door was opened, so no time is said.
  const since = (e, words, bare) => (ms((h.states[e] || {}).last_changed) <= start ? T(bare) : T(words, { k: at(e) }));
  const lastText = (e, words) => { const l = last.get(e); return l && words[l.state] ? T(words[l.state], { k: clock(h, l.at, now) }) : h.states[e] ? since(e, "No answer since {k}", "Not responding") : T("Not in Home Assistant"); };
  const busy = (e) => pending.has(e);

  const wait = starting(h), quiet = (l) => (wait ? [] : quietOf(h, l));   // what has not started yet is not silent
  const rang = (x) => /^(on|triggered)$/.test((last.get(x.entity) || {}).state), mute = quiet(alarms.map((entity) => ({ entity }))).sort((a, b) => rang(b) - rang(a));
  const quietLocks = quiet(locks), quietDoors = quiet(openings), quietChores = quiet(entries(c.chores));
  const loose = locks.filter((x) => !dead(h, x.entity) && lockState(h, x.entity) !== "locked"), open = openings.filter((x) => !dead(h, x.entity) && !CLOSED.has(state(h, x.entity)));
  const need = homeStatus(h, { battery: c.battery, robot: c.robot, noRobot: c.robot === false }, now).find((s) => s.id === "need") || {}, weak = need.minor ? need : null;
  const chores = entries(c.chores).filter((x) => (x.state ? state(h, x.entity) === x.state : state(h, x.entity) === "on"));

  const urgent = [
    ...(need.level === "alarm" ? [{ id: "alarm", tone: "alert", icon: "warning", name: need.text, text: need.ents.every((e) => ms(h.states[e].last_changed) <= start) ? "" : need.under, ent: need.ents[0], ents: need.ents, title: need.text }] : []),
    ...quietLocks.map((x) => ({ id: x.entity, kind: "lock", tone: "alert", icon: "ask", name: nameOf(h, x), ent: x.entity, quiet: true, busy: busy(x.entity), button: { act: "retry", label: T("Try again") },
      text: lastText(x.entity, isLock(h, x.entity) && dom(x.entity) !== "lock" ? { off: "Was locked {k}", on: "Was unlocked {k}" } : { locked: "Was locked {k}", unlocked: "Was unlocked {k}", open: "Was open {k}" }) })),
    ...loose.map((x) => { const s = lockState(h, x.entity), moving = s === "locking" || busy(x.entity);
      return { id: x.entity, tone: "alert", icon: "las-oppet", name: nameOf(h, x), ent: x.entity, busy: moving, title: T(s === "jammed" ? "{a} is jammed" : "{a} is unlocked", { a: nameOf(h, x) }), button: dom(x.entity) === "lock" ? { act: "lock", label: T(moving ? "Locking …" : "Lock"), primary: true } : null,
        text: s === "jammed" ? since(x.entity, "Jammed since {k}", "Jammed") : s === "open" ? since(x.entity, "Open since {k}", "Open") : since(x.entity, "Unlocked since {k}", "Unlocked") }; }),
    ...open.map((x) => ({ id: x.entity, tone: "alert", icon: "dorr-oppen", name: nameOf(h, x), ent: x.entity, title: T("{a} is open", { a: nameOf(h, x) }), text: since(x.entity, "Open since {k}", "Open") })),
    ...quietDoors.map((x) => ({ id: x.entity, kind: "door", tone: "alert", icon: "ask", name: nameOf(h, x), ent: x.entity, quiet: true, busy: busy(x.entity), button: { act: "retry", label: T("Try again") },
      text: lastText(x.entity, { off: "Was closed {k}", closed: "Was closed {k}", on: "Was open {k}", open: "Was open {k}" }) })),
    // An alarm that cannot be heard from cannot warn anyone: that is not calm.
    // One that went off first and then fell silent (burnt, drowned) says so, as long as the recorder remembers it.
    ...mute.map((x) => ({ id: x.entity, kind: "alarm", tone: "alert", icon: "ask", name: nameOf(h, x), ent: x.entity, quiet: true, busy: busy(x.entity), button: { act: "retry", label: T("Try again") },
      text: lastText(x.entity, { on: "Gave an alarm {k}, then stopped answering", triggered: "Gave an alarm {k}, then stopped answering" }) })),
    ...(need.level === "warning" && !weak ? [{ id: "help", tone: "", icon: "robot", name: need.text, text: need.under, ent: need.ent, title: need.text }] : []),
    ...chores.map((x) => ({ id: x.entity, tone: "", icon: x.icon || "tasks", name: nameOf(h, x), text: x.text || since(x.entity, "Since {k}", ""), ent: x.entity, busy: busy(x.entity), title: x.title || nameOf(h, x),
      button: /^(input_boolean|switch)\./.test(x.entity) ? { act: "done", label: x.done || T("Done") } : null })),
  ];

  const silent = quietLocks.length + quietDoors.length, others = urgent.length - (quietLocks.length || quietDoors.length || 1);
  const more = (n) => (n > 0 ? T("And {n} more to take care of", { n }) : ""), first = urgent[0];
  let tone = "calm", title, under;
  if (first && first.id === "alarm") { tone = "todo"; title = first.title; under = more(urgent.length - 1); }
  else if (wait) { tone = "start"; title = T("Home Assistant is starting"); under = T("The locks and sensors have not all answered yet."); }
  else if (quietLocks.length) { tone = "silent"; title = quietLocks.length > 1 ? T("{n} locks are not responding", { n: quietLocks.length }) : T("The lock is not responding"); under = [T(quietLocks.length > 1 ? "We cannot tell whether they are locked" : "We cannot tell whether the door is locked"), more(others)].filter(Boolean).join(". "); }
  else if (quietDoors.length && first.quiet) { tone = "silent"; title = quietDoors.length > 1 ? T("{n} doors and windows are not responding", { n: quietDoors.length }) : T("{a} is not responding", { a: nameOf(h, quietDoors[0]) }); under = [T(quietDoors.length > 1 ? "We cannot tell whether they are closed" : "We cannot tell whether it is closed"), more(others)].filter(Boolean).join(". "); }
  else if (mute.length && first.kind === "alarm") { tone = "silent"; title = mute.length > 1 ? T("{n} alarms are not responding", { n: mute.length }) : T("{a} is not responding", { a: first.name }); under = more(urgent.length - mute.length); }
  else if (first) { tone = "todo"; title = first.title; under = more(urgent.length - 1); }
  else {
    const heard = locks.length + openings.length + alarms.length, own = entry(c.silent), gone = own && !dead(h, own.entity) ? Number(state(h, own.entity)) || 0 : 0;
    title = T(locks.length + openings.length ? "Everything is calm" : "Nothing to take care of");
    under = [locks.length + openings.length ? T("According to {n} sensors", { n: heard }) : T("No locks or door sensors"), gone ? T("{n} devices are not responding", { n: gone }) : own && dead(h, own.entity) ? T("{a} is not responding", { a: nameOf(h, own) }) : ""].filter(Boolean).join(". ") + ".";
  }

  const calm = [];
  if (!wait && locks.length && !quietLocks.length && !loose.length) calm.push({ id: "locks", icon: "read", name: locks.length === 1 ? nameOf(h, locks[0]) : T("Locks"), value: T("Locked"), ok: true, ent: locks.length === 1 ? locks[0].entity : "" });
  if (!wait && openings.length && !quietDoors.length && !open.length) calm.push({ id: "doors", icon: "door", name: T("Doors and windows"), value: T("All closed"), ok: true });
  const chore = quietChores.length ? [{ id: "tasks", icon: "tasks", name: T("To do"), value: T("{n} not responding", { n: quietChores.length }), ent: quietChores.length === 1 && h.states[quietChores[0].entity] ? quietChores[0].entity : "", tell: quietChores.length > 1 ? quietChores.map((x) => nameOf(h, x)).join(", ") : "" }] : [];
  return { tone, title, under, urgent, calm, silent, extra: [...bins(h, c, now), ...parcels(h, c), ...chore], tasks: !weak && (wait || chore.length) ? null : weak ? { id: "tasks", icon: "battery", name: weak.ents.length === 1 ? weak.which[0] : T("Batteries"), value: T(weak.ents.length === 1 ? "Replace the battery" : "Replace {n}", { n: weak.ents.length }), ent: weak.ents.length === 1 ? weak.ents[0] : "", tell: weak.ents.length > 1 ? weak.which.join(", ") : "" } : { id: "tasks", icon: "tasks", name: T("To do"), value: T("Nothing right now") } };
}

export function bins(h, c, now) {
  return entries(c.bins).flatMap((x) => {
    if (dead(h, x.entity)) return starting(h) ? [] : [{ id: x.entity, icon: "bin", name: nameOf(h, x), value: t(h, "Not responding"), ent: h.states[x.entity] ? x.entity : "" }];
    const s = h.states[x.entity], a = s && s.attributes, at = a && a.start_time ? new Date(String(a.start_time).replace(" ", "T")).getTime() : NaN;
    if (!Number.isFinite(at)) return [];
    const n = daysUntil(at, now); if (n > 6 || n < 0) return [];
    return [{ id: x.entity, icon: "bin", name: a.message || nameOf(h, x), value: n === 0 ? t(h, "Today") : n === 1 ? t(h, "Tomorrow") : new Date(at).toLocaleDateString(loc(h), { weekday: "long" }), ent: x.entity }];
  });
}
export function parcels(h, c) {
  const x = entry(c.parcels), n = x && !dead(h, x.entity) ? Number(state(h, x.entity)) : 0;
  if (x && dead(h, x.entity)) return starting(h) ? [] : [{ id: x.entity, icon: "parcel", name: t(h, "Parcels"), value: t(h, "Not responding"), ent: h.states[x.entity] ? x.entity : "" }];
  return n > 0 ? [{ id: x.entity, icon: "parcel", name: t(h, "Parcels"), value: t(h, "{n} on the way", { n }), ent: x.entity }] : [];
}

export function people(h, c) {
  const list = entries(c.persons).length ? entries(c.persons) : Object.keys(h.states).filter((e) => dom(e) === "person" && !NOT_PERSON.test(e + " " + nameLabel(h, e))).map((entity) => ({ entity }));
  const out = list.filter((x) => h.states[x.entity]).map((x) => { const s = state(h, x.entity), home = s === "home";
    return { id: x.entity, name: nameOf(h, x), home, text: home ? t(h, "Home") : DEAD.has(s) ? t(h, "Unknown") : s === "not_home" ? t(h, "Away") : s }; });
  const car = entry(c.car);
  if (car) out.push({ id: car.entity, name: car.name || t(h, "Car"), car: true, home: true, text: dead(h, car.entity) ? t(h, "Not responding") : t(h, "{v} left", { v: number(h, car.entity) }) });
  return out;
}

/** The value as Home Assistant writes it, without decimals nobody reads from across a room. */
export function number(h, e, digits = 0) {
  const s = h.states[e], v = s && Number(s.state); if (!s || !Number.isFinite(v)) return s && !DEAD.has(s.state) ? String(s.state) : "–";
  const u = s.attributes.unit_of_measurement || "", f = (o) => v.toLocaleString(loc(h), { maximumFractionDigits: digits, minimumFractionDigits: 0, ...o });
  if (/^[A-Z]{3}$/.test(u)) { try { return f({ style: "currency", currency: u }); } catch (err) { /* three capitals that are no currency */ } }
  return f() + (u ? "\u00a0" + u : "");
}

export function temperature(h, x) {
  const s = h.states[x.entity]; if (!s || DEAD.has(s.state)) return "–";
  const a = s.attributes, v = Number(a.current_temperature ?? a.temperature ?? s.state);
  return Number.isFinite(v) ? v.toLocaleString(loc(h), { maximumFractionDigits: 1 }).replace("-", "−") + "°" : "–";
}
export function temperatures(h, c) {
  const own = entries(c.temperatures); if (own.length) return own.slice(0, 3).map((x) => ({ icon: x.icon || "thermometer", label: nameOf(h, x), value: temperature(h, x) }));
  const w = Object.keys(h.states).find((e) => dom(e) === "weather" && !dead(h, e));
  return w ? [{ icon: "thermometer", label: t(h, "outdoors"), value: temperature(h, { entity: w }) }] : [];
}

/** Departures: a sensor with a list (attribute upcoming) and, if there is one, a sensor with later clock times ("11:00, 12:00"). */
export function departures(h, b, now = Date.now()) {
  const s = h.states[b.entity], a = (s && s.attributes) || {}, out = new Map();
  if (s && !DEAD.has(s.state)) for (const x of Array.isArray(a.upcoming) ? a.upcoming : a.expected_time ? [a] : []) {
    const at = new Date(x.expected_time || x.scheduled_time).getTime();
    if (Number.isFinite(at) && !x.canceled && (!b.direction || x.destination === b.direction || x.direction === b.direction)) out.set(Math.round(at / 6e4), at);
  }
  const later = b.later && h.states[b.later]; if (later && !DEAD.has(later.state)) for (const m of String(later.state).matchAll(/(\d{1,2}):(\d{2})/g)) {
    const d = new Date(now); d.setHours(+m[1], +m[2], 0, 0); let at = d.getTime(); if (at < now - DAY / 2) at += DAY; out.set(Math.round(at / 6e4), at);
  }
  const list = [...out.values()].filter((x) => x > now - 3e4).sort((x, y) => x - y), silent = !s || DEAD.has(s.state);
  const say = (x) => (x - now < 36e5 ? t(h, "In {n} min", { n: Math.max(0, Math.floor((x - now) / 6e4 + 0.01)) }) : (daysUntil(x, now) ? t(h, "Tomorrow") + " " : "") + hhmm(h, x));
  return { now: list.length ? say(list[0]) : t(h, silent ? "Not responding" : "None right now"), then: list[1] ? t(h, "Next {k}", { k: hhmm(h, list[1]) }) : "" };
}

/** The player to show: the first that plays, else the first that is paused. Players that are off say nothing. */
export function player(h, c) {
  const l = entries(c.media).filter((x) => h.states[x.entity]), by = (s) => l.find((x) => state(h, x.entity) === s), x = by("playing") || by("paused"); if (!x) return null;
  const a = h.states[x.entity].attributes, f = Number(a.supported_features) || 0;
  return { ent: x.entity, room: nameOf(h, x), title: a.media_title || t(h, "Playing"), artist: a.media_artist || a.media_series_title || "", playing: state(h, x.entity) === "playing", previous: !!(f & 16), next: !!(f & 32), pause: !!(f & 1) || !!(f & 16384) };
}

// A home can have thousands of entities, and most changes (power, signal strength) mean nothing here. The few that do are picked out once a minute,
// and after that only those are read. house: what the picture of the house shows as well.
const OWN = new Set(["lock", "person", "alarm_control_panel", "weather", "vacuum", "lawn_mower"]), IN_HOUSE = new Set([...OWN, "light", "switch", "climate", "cover", "binary_sensor", "sun", "fan", "media_player", "input_boolean"]), CLIMATE = new Set(["temperature", "humidity"]);
export const mentioned = (v, out = new Set()) => { if (typeof v === "string") { if (/^[a-z_]+\.[a-z0-9_]+$/.test(v)) out.add(v); } else if (v && typeof v === "object") Object.values(v).forEach((x) => mentioned(x, out)); return out; };
// Until when every time in the home is only that of a restart. The times are compared as text (UTC, down to the second): thousands of dates are slow to read on a tablet.
export function restarted(states) {
  const second = (e) => String(states[e].last_changed || "").slice(0, 19); let first = "";
  for (const e in states) { const s = second(e); if (s && (!first || s < first)) first = s; }
  const from = Date.parse(first + "Z"); if (!Number.isFinite(from)) return -Infinity;
  const end = new Date(from + START_MS).toISOString().slice(0, 19); let n = 0;
  for (const e in states) { const s = second(e); if (s && s <= end && ++n >= START_MANY) return from + START_MS; }
  return -Infinity;
}
/** seen: the locks, doors and alarms there have been since the page was loaded. One that disappears from Home Assistant has not answered: it is kept as silent. */
export class Few {
  constructor(c, seen = new Map()) { this.named = mentioned(c); this.seen = seen; this.n = -1; this.at = 0; this.old = {}; }
  /** { h: Home Assistant with only what the state cards need, own, house: whether anything they show has changed, start: see restarted(), gone: the states of those that have disappeared } */
  take(h, now = Date.now()) {
    const st = h.states, all = Object.keys(st); let own = false, house = false;
    if (all.length !== this.n || now - this.at > 6e4) {
      this.n = all.length; this.at = now; this.own = new Set([...this.named].filter((e) => st[e])); this.house = [];
      this.start = restarted(st);
      for (const e of all) { const d = dom(e), c = st[e].attributes.device_class, safe = isLock(h, e) || isAlarm(h, e) || (d === "binary_sensor" && OPENING.has(c)) || (d === "cover" && GATES.has(c));
        if (safe && !this.named.has(e)) this.seen.set(e, st[e]);
        if (safe || OWN.has(d) || (d === "sensor" && c === "battery")) this.own.add(e);
        if (IN_HOUSE.has(d) || (d === "sensor" && CLIMATE.has(c))) this.house.push(e); }
      for (const e of [...this.own]) for (const m of members(h, e)) if (st[m]) this.own.add(m);
      this.gone = {}; for (const [e, s] of this.seen) if (!st[e]) this.gone[e] = s.gone ? s : { ...s, state: "unavailable", last_changed: new Date(now).toISOString(), gone: true };
      for (const e in this.gone) this.seen.set(e, this.gone[e]);
      own = house = true;
    }
    const next = {}, states = { ...this.gone }; for (const e of this.own) if (st[e]) { next[e] = states[e] = st[e]; if (this.old[e] !== st[e]) own = true; }
    for (const e of this.house) { next[e] = st[e]; if (this.old[e] !== st[e]) house = true; }
    this.old = next; return { h: Object.assign(Object.create(h), { states }), own, house, start: this.start, gone: this.gone };
  }
}
