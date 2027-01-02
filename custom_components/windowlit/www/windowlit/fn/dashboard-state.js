// What Home says about the house, worked out from Home Assistant alone: nothing here draws, so every rule can be tested.
// "Everything is calm" is a promise. It is only made when every lock, door and window has answered, and an answer that is missing is never read as locked or closed.
// The same goes for an alarm: one that is silent cannot warn anyone. And while Home Assistant is starting nothing is promised at all.
import { restarted } from "./restart-time.js";
import { codeWord } from "./code-rule.js";
import { changed } from "./quick-changes.js";
import { homeStatus, DEAD, NOT_PERSON, nameLabel } from "./home-status.js";
import { amiss, isPhone, kindOf } from "./entity-names.js";
import { openingShape } from "./door-type.js";
import { NEWS, openNews } from "./house-news.js";
import { houseDoors, notHouse } from "./house-openings.js";
import { allAnswer } from "./silent-words.js";
import { weatherSource } from "./weather-state.js";
import { deviceLabel } from "./dashboard-names.js";
import { guestOn, isSitter } from "./home-state.js";
import { t, hhmm, dateText, loc, zoneOf } from "./lang.js";
import { daysFrom, homeTime, midnight } from "./night-hours.js";
import { tempHome } from "./home-units.js";
import { roomStandIn } from "./room-facts.js";
import { leftLabel, leftText, timeLeftList, troubleSources } from "./time-left.js";
/** The kind of an entity. Asked for every entity of a home, several times over: no list is made of the parts of its name. */
export const dom = (e) => { const s = String(e), i = s.indexOf("."); return i < 0 ? s : s.slice(0, i); };

export { restarted, isPhone };
const kind = (h, e) => kindOf(e, h.states[e]);   // what is unlocked, open, ringing and flat is decided in entity-names.js, for every view
export const entry = (x) => (typeof x === "string" ? { entity: x } : x && typeof x.entity === "string" ? x : null);
export const entries = (l) => (Array.isArray(l) ? l : l ? [l] : []).map(entry).filter(Boolean);
const state = (h, e) => (h.states[e] ? String(h.states[e].state) : "unavailable");   // named in the settings but gone from Home Assistant: that is no answer either
export const dead = (h, e) => DEAD.has(state(h, e));
const cls = (h, e) => ((h.states[e] || {}).attributes || {}).device_class;
/** A lock, or a sensor that says whether something is locked: then "on" means unlocked. */
export const isLock = (h, e) => kind(h, e) === "lock";
export const lockState = (h, e) => { const s = state(h, e); return dom(e) === "lock" || DEAD.has(s) ? s : s === "off" ? "locked" : "unlocked"; };
export const isAlarm = (h, e) => kind(h, e) === "alarm";
export const alarming = (h, e) => amiss(e, h.states[e]) === "alarm";
const members = (h, e) => { const l = ((h.states[e] || {}).attributes || {}).entity_id; return Array.isArray(l) ? l.filter((x) => typeof x === "string") : []; };
const STALE_MS = 48 * 36e5, SEEN = /last_?seen|senast_sedd/;   // what runs on a battery reports at least once a day: two days without a word is silence
export const deviceOf = (h, e) => ((h.entities || {})[e] || {}).device_id || "";
/** The sensor some integrations have for when a device was last heard from. */
export const isSeen = (h, e) => dom(e) === "sensor" && cls(h, e) === "timestamp" && SEEN.test(e + " " + (((h.entities || {})[e] || {}).translation_key || ""));
/** A warner or a lock: what has to work on the day it is needed. */
export const isGuard = (h, e) => isAlarm(h, e) || isLock(h, e);
// Device -> its sensor for when it was last heard from. Kept as long as the registry and the number of states are the same.
let seenBy = null;
export function seenSensors(h) {
  if (seenBy && seenBy.states === h.states && seenBy.reg === h.entities) return seenBy.by; const n = Object.keys(h.states).length; if (seenBy && seenBy.reg === h.entities && seenBy.n === n) { seenBy.states = h.states; return seenBy.by; }
  const by = new Map(); for (const e in h.states) if (isSeen(h, e) && deviceOf(h, e)) by.set(deviceOf(h, e), e); seenBy = { states: h.states, reg: h.entities, n, by }; return by;
}
/** When the device was last heard from (ms), or 0 when nothing says so. */
export const heardAt = (h, device) => { const e = device && seenSensors(h).get(device); return e ? Date.parse(state(h, e)) || 0 : 0; };
/** It still shows its last state, but has not been heard from for two days. One that is ringing is not silent. */
export const stale = (h, e, now = Date.now()) => { if (!isGuard(h, e) || dead(h, e) || (isAlarm(h, e) && alarming(h, e))) return false; const at = heardAt(h, deviceOf(h, e)); return at > 0 && now - at > STALE_MS; };
export const isStale = (at, now) => at > 0 && now - at > STALE_MS;
export const isBattery = (h, e) => kind(h, e) === "battery";
export const batteryLimit = (c) => Number(c && c.battery) || 15;
/** { low, left }: left is the percentage when there is one. null: it has not said. */
export function batteryOf(h, e, limit) {
  if (dead(h, e)) return null; if (dom(e) === "binary_sensor") return { low: state(h, e) === "on", left: null };
  const v = parseFloat(state(h, e)); return Number.isFinite(v) ? { low: v < limit, left: Math.round(v) } : null;
}
/** Warners and locks that answer but soon will not: { device, guard, battery, left }, the emptiest first. */
export function weakGuards(h, c) {
  const guards = new Map(), out = new Map(), limit = batteryLimit(c), other = notHouse(h);
  for (const e in h.states) if (isGuard(h, e) && deviceOf(h, e) && !other.has(e)) guards.set(deviceOf(h, e), e);
  if (guards.size) for (const e in h.states) { const d = deviceOf(h, e); if (!guards.has(d) || !isBattery(h, e)) continue; const b = batteryOf(h, e, limit), old = out.get(d); if (b && b.low && (!old || old.left === null)) out.set(d, { device: d, guard: guards.get(d), battery: e, left: b.left }); }
  return [...out.values()].sort((a, b) => (a.left ?? 0) - (b.left ?? 0));
}
/** Those that do not answer. A group answers as long as one of its members does, so the members are asked too, and named. */
export function quietOf(h, list, now = Date.now()) {
  const out = new Map(); for (const x of list) { if (dead(h, x.entity) || stale(h, x.entity, now)) out.set(x.entity, x); else for (const e of members(h, x.entity)) if ((dead(h, e) || stale(h, e, now)) && !out.has(e)) out.set(e, { entity: e }); }
  return [...out.values()];
}
let ran = null;
/** Home Assistant answers before everything in it has started: a lock that is missing then is not a lock that is silent. */
export const starting = (h) => { const s = h && h.config && h.config.state; return typeof s === "string" && s !== "RUNNING" && ran !== h.config; };
/** Asked, and it has started: the settings the page has are old. */
export const hasStarted = (config) => { ran = config; };
/** The camera of the doorbell itself: on the same device, one that answers before one that does not, the large picture before the small one. null for a button without a camera. */
export function bellCamera(h, bell) {
  const R = (h && h.entities) || {}, dev = bell && (R[bell] || {}).device_id; if (!dev) return null;
  const all = Object.keys(R).filter((e) => e.startsWith("camera.") && R[e].device_id === dev && !R[e].hidden && h.states[e]).sort((a, b) => dead(h, a) - dead(h, b) || (a < b ? -1 : 1));
  const e = all.find((x) => dead(h, x) === dead(h, all[0]) && !/_(sub|low|fluent|snapshots?|ext)(_|$)/.test(x)) || all[0]; return e ? { entity: e } : null;
}
export const nameOf = (h, x) => x.name || deviceLabel(h, x.entity);
const ms = (iso) => Date.parse(iso || 0) || 0;

const DAY = 864e5;
export const daysUntil = (at, now, z = zoneOf()) => daysFrom(now, at, z);
/** 21.40, "yesterday 21.40" or "14 Dec 21.40". */
export function clock(h, at, now = Date.now()) {
  const n = daysUntil(at, now, zoneOf(h)), k = hhmm(h, at);
  return n === 0 ? k : n === -1 ? t(h, "yesterday {k}", { k }) : `${dateText(h, at, { day: "numeric", month: "short" })} ${k}`;
}

/** What is watched: what is chosen, or every lock, door and window of the house. The car, the fridge and the like (notHouse) are listed with every = true, and are never what the house needs. */
export function watched(h, c, indoor = new Set(), every = false) {
  const all = Object.keys(h.states), house = every ? null : houseDoors(h, { indoor, ids: all });
  const pick = (own, auto) => { const l = entries(own); return l.length ? l : (every ? auto().filter((e) => !indoor.has(e)) : auto()).map((entity) => ({ entity })); };
  return {
    locks: pick(c.locks, () => (house ? house.locks : all.filter((e) => isLock(h, e)))),
    openings: pick(c.openings, () => (house ? house.openings : all.filter((e) => kind(h, e) === "opening"))),
    alarms: all.filter((e) => isAlarm(h, e)),
  };
}

/** last = Map(entity -> { state, at }): what a silent lock, door or alarm said last, when that is known. start: until when every time is only that of a restart.
 *  moved(entity): when it really changed, by the recorder (last-move.js), 0 while that is not known. Without it the time of the state is taken, which also moves when a sensor comes back after a gap. */
export function homeNow(h, c = {}, { indoor, last = new Map(), pending = new Map(), now = Date.now(), start = -Infinity, moved } = {}) {
  const { locks, openings, alarms } = watched(h, c, indoor), T = (s, v) => t(h, s, v);
  // After a restart every state has the time of the restart: that is not when the door was opened, so no time is said.
  const since = (e, words, bare, ask = moved) => { const own = ms((h.states[e] || {}).last_changed), at = ask ? ask(e) : own || now; return !at || (at === own && own <= start) ? T(bare) : T(words, { k: clock(h, at, now) }); };
  const lastText = (e, words) => { const l = last.get(e); if (stale(h, e, now)) return T("No answer since {k}", { k: clock(h, heardAt(h, deviceOf(h, e)), now) }); return l && words[l.state] ? T(words[l.state], { k: clock(h, l.at, now) }) : h.states[e] ? since(e, "No answer since {k}", "Not responding", null) : T("Not in Home Assistant"); };
  const busy = (e) => pending.has(e), again = (e) => (stale(h, e, now) ? null : { act: "retry", label: T("Try again") });   // one that still shows its last state would seem to have answered at once

  const wait = starting(h), quiet = (l) => (wait ? [] : quietOf(h, l, now));   // what has not started yet is not silent
  const rang = (x) => /^(on|triggered)$/.test((last.get(x.entity) || {}).state), mute = quiet(alarms.map((entity) => ({ entity }))).sort((a, b) => rang(b) - rang(a));
  const quietLocks = quiet(locks), quietDoors = quiet(openings), quietChores = quiet(entries(c.chores));
  const loose = locks.filter((x) => !dead(h, x.entity) && !stale(h, x.entity, now) && amiss(x.entity, h.states[x.entity], 0, "lock")), open = openings.filter((x) => amiss(x.entity, h.states[x.entity], 0, "opening"));
  const news = openNews(h, open.map((x) => x.entity), { weather: c.weather, now }), wet = (x) => news.get(x.entity) === "rain";   // rain in through a window cannot wait: before a door that is unlocked
  const need = homeStatus(h, { battery: c.battery, robot: c.robot, noRobot: c.robot === false }, now).find((s) => s.id === "need") || {}, weak = need.level === "alarm" ? null : need.flat || null;
  const chores = entries(c.chores).filter((x) => (x.state ? state(h, x.entity) === x.state : state(h, x.entity) === "on"));

  const silentDevices = new Set([...mute, ...quietLocks].map((x) => deviceOf(h, x.entity)).filter(Boolean)), low = wait ? [] : weakGuards(h, c).filter((x) => !silentDevices.has(x.device));
  const guardName = (x) => { const own = locks.find((l) => l.entity === x.guard && l.name), d = (h.devices || {})[x.device] || {}; return own ? own.name : d.name_by_user || d.name || nameLabel(h, x.guard); }, flat = (weak ? weak.ents : []).map((e, i) => { const s = deviceLabel(h, e); return s === nameLabel(h, e) ? weak.which[i] : s; });

  const openRow = (x) => ({ id: x.entity, tone: "alert", opened: true, icon: openingShape(h, x.entity) === "window" ? "fonster-oppet" : "dorr-oppen", name: nameOf(h, x), ent: x.entity, title: T(NEWS[news.get(x.entity)] || "{a} is open", { a: nameOf(h, x) }), text: [{ rain: T("It is raining"), heat: T("The heating is on") }[news.get(x.entity)], since(x.entity, "Open since {k}", (h.states[x.entity].attributes || {}).device_class === "window" ? "Open (window)" : "Open")].filter(Boolean).join(" · ") });
  const urgent = [
    ...(need.level === "alarm" ? [{ id: "alarm", tone: "alert", icon: "warning", name: need.text, text: need.ents.every((e) => ms(h.states[e].last_changed) <= start) ? "" : need.under, ent: need.ents[0], ents: need.ents, title: need.text }] : []),
    ...(need.waits || []).map((e) => ({ id: "waits:" + e, tone: "alert", icon: "warning", name: (need.waits.length > 1 || alarms.filter((x) => dom(x) === "alarm_control_panel").length > 1 ? nameOf(h, { entity: e }) + ": " : "") + T("The alarm waits for the code"), text: "", ent: e, title: T("The alarm waits for the code") })),
    ...quietLocks.map((x) => ({ id: x.entity, kind: "lock", tone: "alert", icon: "ask", name: nameOf(h, x), ent: x.entity, quiet: true, busy: busy(x.entity), button: again(x.entity),
      text: lastText(x.entity, isLock(h, x.entity) && dom(x.entity) !== "lock" ? { off: "Was locked {k}", on: "Was unlocked {k}" } : { locked: "Was locked {k}", unlocked: "Was unlocked {k}", open: "Was open {k}" }) })),
    ...open.filter(wet).map(openRow),
    ...loose.map((x) => { const s = lockState(h, x.entity), moving = s === "locking" || busy(x.entity), code = codeWord(h, x.entity, "lock");   // with a code: Home Assistant's own dialog
      return { id: x.entity, tone: "alert", icon: "las-oppet", name: nameOf(h, x), ent: x.entity, busy: moving, title: T(s === "jammed" ? "{a} is jammed" : "{a} is unlocked", { a: nameOf(h, x) }), button: dom(x.entity) === "lock" ? { act: code ? "code" : "lock", label: moving ? T("Locking …") : code || T("Lock"), primary: true } : null,
        text: s === "jammed" ? since(x.entity, "Jammed since {k}", "Jammed") : s === "open" ? since(x.entity, "Open since {k}", "Open") : since(x.entity, "Unlocked since {k}", "Unlocked") }; }),
    ...open.filter((x) => !wet(x)).map(openRow),
    ...quietDoors.map((x) => ({ id: x.entity, kind: "door", tone: "alert", icon: "ask", name: nameOf(h, x), ent: x.entity, quiet: true, busy: busy(x.entity), button: { act: "retry", label: T("Try again") },
      text: lastText(x.entity, { off: "Was closed {k}", closed: "Was closed {k}", on: "Was open {k}", open: "Was open {k}" }) })),
    // An alarm that cannot be heard from cannot warn anyone: that is not calm.
    // One that went off first and then fell silent (burnt, drowned) says so, as long as the recorder remembers it.
    ...mute.map((x) => ({ id: x.entity, kind: "alarm", tone: "alert", icon: "ask", name: nameOf(h, x), ent: x.entity, quiet: true, busy: busy(x.entity), button: again(x.entity),
      text: lastText(x.entity, { on: "Gave an alarm {k}, then stopped answering", triggered: "Gave an alarm {k}, then stopped answering" }) })),
    // It still works, but soon it will not: told here while there is time, and not only when all else is calm.
    ...low.map((x) => ({ id: x.battery, kind: "battery", tone: "", icon: "battery", name: guardName(x), ent: x.battery, title: T("Replace battery: {a}", { a: guardName(x) }), text: [T("Replace the battery"), x.left === null ? "" : T("{n} % left", { n: x.left })].filter(Boolean).join(" · ") })),
    ...(need.cold || []).map((e) => { const name = nameOf(h, { entity: e }); return { id: e, tone: "", icon: "thermometer", name, text: T("Cold"), ent: e, title: `${T("Cold")}: ${name}` }; }),
    ...(need.stuck ? [{ id: "help", tone: "", icon: "robot", name: need.stuck.text, text: need.stuck.under, ent: need.stuck.ent, title: need.stuck.text }] : []),
    ...(need.machines || []).map((m) => ({ id: "machine:" + m.ent, tone: "", icon: m.kind === "charger" ? "car" : "laundry", name: t(h, "{a} needs help", { a: m.name }), text: m.under, ent: m.ent, title: t(h, "{a} needs help", { a: m.name }) })),
    ...chores.map((x) => ({ id: x.entity, tone: "", icon: x.icon || "tasks", name: nameOf(h, x), text: x.text || since(x.entity, "Since {k}", ""), ent: x.entity, busy: busy(x.entity), title: x.title || nameOf(h, x),
      button: /^(input_boolean|switch)\./.test(x.entity) ? { act: "done", label: x.done || T("Done") } : null })),
  ];

  const silent = quietLocks.length + quietDoors.length, others = urgent.length - (quietLocks.length || quietDoors.length || 1);
  const more = (n) => (n > 0 ? T("{n} more to take care of", { n }) : ""), first = urgent[0];
  let tone = "calm", title, under;
  if (first && /^(alarm$|waits:)/.test(first.id)) { tone = "todo"; title = first.title; under = more(urgent.length - 1); }
  else if (wait) { tone = "start"; title = T("Home Assistant is starting"); under = T("The locks and sensors have not all answered yet."); }
  else if (quietLocks.length) { tone = "silent"; title = quietLocks.length > 1 ? T("{n} locks are not responding", { n: quietLocks.length }) : T("The lock is not responding"); under = [T(quietLocks.length > 1 ? "We cannot tell whether they are locked" : "We cannot tell whether the door is locked"), more(others)].filter(Boolean).join(". "); }
  else if (quietDoors.length && first.quiet) { tone = "silent"; title = quietDoors.length > 1 ? T("{n} doors and windows are not responding", { n: quietDoors.length }) : T("{a} is not responding", { a: nameOf(h, quietDoors[0]) }); under = [T(quietDoors.length > 1 ? "We cannot tell whether they are closed" : "We cannot tell whether it is closed"), more(others)].filter(Boolean).join(". "); }
  else if (mute.length && first.kind === "alarm") { tone = "silent"; title = mute.length > 1 ? T("{n} alarms are not responding", { n: mute.length }) : T("{a} is not responding", { a: first.name }); under = more(urgent.length - mute.length); }
  else if (first) { tone = "todo"; title = first.title; under = more(urgent.length - 1); }
  else {
    const own = entry(c.silent), gone = own && !dead(h, own.entity) ? Number(state(h, own.entity)) || 0 : 0;
    title = T(locks.length + openings.length ? "Everything is calm" : "Nothing to take care of");
    if (c.hides === "guest") title = T("Nothing to take care of");   // the locks are left out, so nothing is promised about them
    under = [c.hides === "guest" ? T("Locks are not shown in guest mode") : locks.length + openings.length ? allAnswer(h, locks.length + openings.length) : T("No locks or door sensors"), gone ? T("{n} devices are not responding", { n: gone }) : own && dead(h, own.entity) ? T("{a} is not responding", { a: nameOf(h, own) }) : ""].filter(Boolean).join(". ") + ".";
  }

  // A lock can be locked in a door that stands open: the bolt is out and nothing is shut. That is never a green tick.
  const same = (l, o) => { const d = deviceOf(h, l.entity); return (!!d && d === deviceOf(h, o.entity)) || nameOf(h, l).trim().toLowerCase() === nameOf(h, o).trim().toLowerCase(); }, ajar = locks.some((l) => open.some((o) => same(l, o)));
  const calm = [];
  if (!wait && locks.length && !quietLocks.length && !loose.length) calm.push({ id: "locks", icon: "read", name: locks.length === 1 ? nameOf(h, locks[0]) : T("Locks"), value: T(ajar ? "Locked, but the door is open" : "Locked"), ok: !ajar, ent: locks.length === 1 ? locks[0].entity : "" });
  if (!wait && openings.length && !quietDoors.length && !open.length) calm.push({ id: "doors", icon: "door", name: T("Doors and windows"), value: T("All closed"), ok: true });
  const chore = quietChores.length ? [{ id: "tasks", icon: "tasks", name: T("To do"), value: T("{n} not responding", { n: quietChores.length }), ent: quietChores.length === 1 && h.states[quietChores[0].entity] ? quietChores[0].entity : "", tell: quietChores.length > 1 ? quietChores.map((x) => nameOf(h, x)).join(", ") : "" }] : [];
  const out = { tone, title, under, urgent, calm, silent, extra: [...machines(h, now), ...bins(h, c, now), ...parcels(h, c), ...chore], tasks: !weak && (wait || chore.length) ? null : weak ? { id: "tasks", icon: "battery", lit: true, name: weak.ents.length === 1 ? flat[0] : T("Batteries"), value: T(weak.ents.length === 1 ? "Replace the battery" : "Replace {n}", { n: weak.ents.length }), ent: weak.ents.length === 1 ? weak.ents[0] : "", tell: weak.ents.length > 1 ? flat.join(", ") : "" } : { id: "tasks", icon: "tasks", name: T("To do"), value: T("Nothing right now") } };
  if (!c.hides) return out; const plain = (x) => ({ ...x, ent: "" });
  // In guest mode a row leads nowhere: behind it lies Home Assistant's own dialog, with the history and the button of the lock.
  return { ...out, urgent: urgent.map((x) => ({ ...x, still: true, button: x.button && /^(lock|code)$/.test(x.button.act) ? null : x.button })), calm: calm.map(plain), extra: out.extra.map(plain), tasks: out.tasks && plain(out.tasks) };
}

// ---------- from across the room ----------
/** What is read from three metres, and what the screensaver says: a headline and at most one line. s: from homeNow(). lost: since when there has been no contact. */
export function sentence(h, s, lost = 0, now = Date.now()) {
  if (lost) return { tone: "lost", title: t(h, "No connection to Home Assistant"), under: t(h, "Since {k}", { k: clock(h, lost, now) }), first: null, alarm: false };
  const first = s.urgent[0] || null; return { tone: s.tone, title: s.title, under: s.under || (first && first.text && !s.title.toLowerCase().includes(first.text.toLowerCase()) ? first.text : ""), first, alarm: !!first && first.id === "alarm", opened: s.urgent.filter((x) => x.opened && x.ent).map((x) => x.ent) };
}
// The screensaver belongs to the 3D card, which does not have the dashboard's settings. The ones the sentence is made from are kept in the browser, so that both say the same.
const SHARED = "windowlit-dashboard", SHARES = ["locks", "openings", "chores", "battery", "robot", "silent", "guest", "guest_ent", "vila_guest", "childGuard_entity"];
export function share(c) { const s = JSON.stringify(Object.fromEntries(SHARES.filter((k) => c[k] !== undefined).map((k) => [k, c[k]]))); try { if (localStorage.getItem(SHARED) !== s) localStorage.setItem(SHARED, s); } catch (e) { /* a browser that keeps nothing: the home's own answers are used */ } }
export function shared() { try { const c = JSON.parse(localStorage.getItem(SHARED) || "{}"); return c && typeof c === "object" ? c : {}; } catch (e) { return {}; } }
/** The sentence for a page without the dashboard: the same rules, guest mode included. */
export class Says {
  take(h, { c = {}, indoor, now = Date.now() } = {}) {
    const own = { ...c, ...shared() }, hides = (this.hides = hidesNow(h, own, this.hides)), k = JSON.stringify(own) + hides;
    if (k !== this.k) { this.k = k; this.conf = hiddenConf(h, own, hides); this.few = new Few(this.conf); this.min = 0; }
    const f = this.few.take(hiddenHome(h, hides), now), m = Math.floor(now / 6e4); if (this.last && !f.own && m === this.min) return this.last; this.min = m;
    return (this.last = { ...sentence(f.h, homeNow(f.h, this.conf, { indoor, start: f.start, now }), 0, now), hides });
  }
}

// ---------- guest mode ----------
// The home's own guest mode (guestOn in home-state.js) and babysitter mode (isSitter there) decide; there is no switch of the dashboard's own.
// Guests: no locks, cameras, calendars, people or history. The babysitter: the same, but sees whether the doors are locked, as in the 3D card's babysitter panel, and cannot change it.
// Alarms are always shown. It hides, it does not protect: whoever can use the screen can still open Home Assistant.
const SITTER = "input_boolean.barnvaktslage", PRIVATE = new Set(["lock", "camera", "image", "calendar", "person", "device_tracker", "event"]);
const LOOK_MS = 250, asked = new Map(), isSwitch = (e) => e.startsWith("input_boolean.");
/** { guest, sitter }: the switches guestOn() listens to, and those of the babysitter mode. The whole home is looked through for new ones when its registry or its settings have changed, and otherwise at most every 250 ms: never for each change.
    One that the settings name, or that the registry knows, is seen at once when it comes, also after a restart. */
function switches(h, c) {
  const k = [c.guest, c.guest_ent, c.vila_guest, c.childGuard_entity].map((x) => JSON.stringify(x)).join("|"), now = performance.now(); let a = asked.get(k);
  if (!a || a.entities !== h.entities || a.config !== h.config || !(now - a.at < LOOK_MS)) {
    const own = entries(c.guest_ent || c.guest).map((x) => x.entity), says = (e, name) => guestOn({ [e]: { state: "on", attributes: { friendly_name: name } } }, c);
    const named = (f) => (e) => f(e, ((h.states[e] || {}).attributes || {}).friendly_name) || f(e, ((h.entities || {})[e] || {}).name), listens = named(says);   // the registry has the name before the switch has come back
    const all = [...new Set([...Object.keys(h.entities || {}).filter(isSwitch), ...Object.keys(h.states).filter(isSwitch)])].sort(), sitter = entries(c.childGuard_entity).map((x) => x.entity);
    if (asked.size > 8) asked.clear(); asked.set(k, (a = { entities: h.entities, config: h.config, at: now, own: own.filter(listens), may: all.filter((e) => !own.includes(e) && listens(e)), sitter: sitter.length ? sitter : all.filter(named(isSitter)) }));
  }
  return { guest: [...new Set([...a.own, ...a.may.filter((e) => h.states[e])])], sitter: h.states[SITTER] && !c.childGuard_entity && !a.sitter.includes(SITTER) ? [...a.sitter, SITTER] : a.sitter };   // the first name the mode had is seen at once, as always
}
/** The next question looks through the whole home. */
export const lookAgain = () => asked.clear();
/** "", "guest" or "sitter". was: the last answer, kept while the switch gives none, as in a restart: that is not when everything should be shown. */
export function hidesNow(h, c, was = "") {
  const { guest: l, sitter } = switches(h, c), here = sitter.filter((e) => h.states[e]); if (sitter.some((e) => state(h, e) === "on")) return "sitter"; if (guestOn(Object.fromEntries(l.map((e) => [e, h.states[e]])), c)) return "guest";
  return (was === "guest" && (l.length ? l.some((e) => dead(h, e)) : starting(h))) || (was === "sitter" && (here.length ? here.some((e) => dead(h, e)) : sitter.length > 0 || starting(h))) ? was : "";
}
/** Since when: "Show everything here" holds until the mode is turned on the next time. */
export const hidesSince = (h, c) => Object.values(switches(h, c)).flat().filter((e) => state(h, e) === "on").map((e) => e + h.states[e].last_changed).join();
export { resident } from "./home-state.js";
let away = null;
/** What is not shown: the kinds above, and what else a lock or a camera says about itself (its battery, "person seen"). Never an alarm, and never a lamp. */
export function hiddenOnes(h) {
  const n = Object.keys(h.states).length; if (away && away.reg === h.entities && away.n === n) return away.set;
  const all = Object.keys(h.states), set = new Set(all.filter((e) => PRIVATE.has(dom(e)) || isLock(h, e))), devices = new Set([...set].filter((e) => dom(e) === "camera" || isLock(h, e)).map((e) => deviceOf(h, e)).filter(Boolean));
  for (const e of all) if (devices.has(deviceOf(h, e)) && !["light", "switch", "scene"].includes(dom(e)) && !isAlarm(h, e)) set.add(e); for (const e of set) if (isAlarm(h, e)) set.delete(e);
  away = { reg: h.entities, n, set }; return set;
}
/** Home Assistant without what is hidden. locks: they stay, for the babysitter's Home. */
export function hiddenHome(h, hides, locks = hides === "sitter") {
  if (!hides) return h; const states = { ...h.states }; for (const e of hiddenOnes(h)) if (!locks || !isLock(h, e)) delete states[e]; return Object.assign(Object.create(h), { states });
}
/** The dashboard's settings without what is hidden. */
export function hiddenConf(h, c, hides) {
  if (!hides) return c; const gone = hiddenOnes(h), out = { ...c, hides, evening: false, away: false }, keep = (v, k) => (Array.isArray(v) ? v : [v]).filter((x) => { const e = (entry(x) || {}).entity; return !e || !(gone.has(e) || PRIVATE.has(dom(e))) || (k === "locks" && hides === "sitter"); });
  for (const k of ["camera", "calendars", "doorbell", "persons", "car", "view3d", "silent"]) delete out[k];
  for (const k of ["locks", "openings", "chores", "bins", "temperatures", "media", "parcels"]) if (out[k]) { const l = keep(out[k], k); if (!l.length) delete out[k]; else out[k] = Array.isArray(out[k]) ? l : l[0]; }
  if (out.house) { out.house = { ...out.house }; delete out.house.view3d; } out.house = { ...out.house, footer: { show: false, show_view3d: false } }; if (out.energy) out.energy = { power: out.energy.power }; return out;
}

/** What runs and says when it is done, the soonest first. */
export const machines = (h, now = Date.now()) => timeLeftList(h, null, now).map((x) => ({ id: "left:" + (x.device || x.entity), icon: /^(oven|print)$/.test(x.kind) ? "clock" : "laundry", lit: true, name: leftLabel(h, x), value: leftText(h, x), ent: x.entity }));
export function bins(h, c, now) {
  return entries(c.bins).flatMap((x) => {
    if (dead(h, x.entity)) return starting(h) ? [] : [{ id: x.entity, icon: "bin", name: nameOf(h, x), value: t(h, "Not responding"), ent: h.states[x.entity] ? x.entity : "" }];
    const s = h.states[x.entity], a = s && s.attributes, at = a && a.start_time ? homeTime(h, a.start_time) : NaN;
    if (!Number.isFinite(at)) return [];
    const n = daysUntil(at, now); if (n > 6 || n < 0) return [];
    return [{ id: x.entity, icon: "bin", lit: n < 2, name: a.message || nameOf(h, x), value: n === 0 ? t(h, "Today") : n === 1 ? t(h, "Tomorrow") : dateText(h, at, { weekday: "long" }), ent: x.entity }];
  });
}
export function parcels(h, c) {
  const x = entry(c.parcels), n = x && !dead(h, x.entity) ? Number(state(h, x.entity)) : 0;
  if (x && dead(h, x.entity)) return starting(h) ? [] : [{ id: x.entity, icon: "parcel", name: t(h, "Parcels"), value: t(h, "Not responding"), ent: h.states[x.entity] ? x.entity : "" }];
  return n > 0 ? [{ id: x.entity, icon: "parcel", lit: true, name: t(h, "Parcels"), value: t(h, "{n} on the way", { n }), ent: x.entity }] : [];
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

const degrees = (h, v) => (Number.isFinite(v) ? v.toLocaleString(loc(h), { maximumFractionDigits: 1 }).replace("-", "−") + "°" : "–");
export function temperature(h, x) {
  const s = h.states[x.entity]; if (!s || DEAD.has(s.state)) return "–";
  const a = s.attributes; return degrees(h, tempHome(h, s, a.current_temperature ?? a.temperature ?? s.state));
}
/** The same, and when the chosen thermometer is silent another one in its room answers instead. */
function roomTemperature(h, x) { const own = temperature(h, x), r = own === "–" && /^(sensor|climate)$/.test(dom(x.entity)) ? roomStandIn(h, x.entity) : null; return r ? degrees(h, r.value) : own; }
export function temperatures(h, c) {
  const own = entries(c.temperatures); if (own.length) return own.slice(0, 3).map((x) => ({ icon: x.icon || "thermometer", label: nameOf(h, x), value: roomTemperature(h, x) }));
  const w = weatherSource(h);   // the same source as the pictures and the screensaver read
  return w && !dead(h, w) ? [{ icon: "thermometer", label: t(h, "outdoors"), value: temperature(h, { entity: w }) }] : [];
}

/** Departures: a sensor with a list (attribute upcoming) and, if there is one, a sensor with later clock times ("11:00, 12:00"). */
export function departures(h, b, now = Date.now()) {
  const s = h.states[b.entity], a = (s && s.attributes) || {}, out = new Map();
  if (s && !DEAD.has(s.state)) for (const x of Array.isArray(a.upcoming) ? a.upcoming : a.expected_time ? [a] : []) {
    const at = new Date(x.expected_time || x.scheduled_time).getTime();
    if (Number.isFinite(at) && !x.canceled && (!b.direction || x.destination === b.direction || x.direction === b.direction)) out.set(Math.round(at / 6e4), at);
  }
  const later = b.later && h.states[b.later]; if (later && !DEAD.has(later.state)) for (const m of String(later.state).matchAll(/(\d{1,2}):(\d{2})/g)) {
    const z = h.config?.time_zone || ""; let at = midnight(now, 0, z, +m[1], +m[2]); if (at < now - DAY / 2) at = midnight(now, 1, z, +m[1], +m[2]); out.set(Math.round(at / 6e4), at);
  }
  const list = [...out.values()].filter((x) => x > now - 3e4).sort((x, y) => x - y), silent = !s || s.state === "unavailable";   // unknown is a timetable with nothing in it: the night
  const say = (x) => (x - now < 36e5 ? t(h, "In {n} min", { n: Math.max(0, Math.floor((x - now) / 6e4 + 0.01)) }) : (daysUntil(x, now) ? t(h, "Tomorrow") + " " : "") + hhmm(h, x));
  return { now: list.length ? say(list[0]) : t(h, silent ? "Not responding" : "None right now"), then: list[1] ? t(h, "Next {k}", { k: hhmm(h, list[1]) }) : "" };
}

/** The players in the setting. Without one: every speaker in the home, so that music that plays can be paused here. A television is not music. */
export const speakers = (h, c) => (entries(c.media).length ? entries(c.media) : Object.keys(h.states).filter((e) => { const r = (h.entities || {})[e] || {}; return dom(e) === "media_player" && !["tv", "receiver"].includes(cls(h, e)) && !r.hidden && !r.entity_category; }).map((entity) => ({ entity })));
/** The player to show: the first that plays, else the first that is paused. Players that are off say nothing. */
export function player(h, c) {
  const l = speakers(h, c).filter((x) => h.states[x.entity]), by = (s) => l.find((x) => state(h, x.entity) === s), x = by("playing") || by("paused"); if (!x) return null;
  const a = h.states[x.entity].attributes, f = Number(a.supported_features) || 0;
  return { ent: x.entity, room: nameOf(h, x), title: a.media_title || t(h, state(h, x.entity) === "playing" ? "Playing" : "Paused"), artist: a.media_artist || a.media_series_title || "", playing: state(h, x.entity) === "playing", previous: !!(f & 16), next: !!(f & 32), pause: !!(f & 1) || !!(f & 16384) };
}

// A home can have thousands of entities, and most changes (power, signal strength) mean nothing here. The few that do are picked out once a minute,
// and after that only those are read. house: what the picture of the house shows as well.
const OWN = new Set(["lock", "person", "alarm_control_panel", "weather", "vacuum", "lawn_mower"]), IN_HOUSE = new Set([...OWN, "light", "switch", "climate", "cover", "binary_sensor", "sun", "fan", "media_player", "input_boolean"]), CLIMATE = new Set(["temperature", "humidity"]);
export const mentioned = (v, out = new Set()) => { if (typeof v === "string") { if (/^[a-z_]+\.[a-z0-9_]+$/.test(v)) out.add(v); } else if (v && typeof v === "object") Object.values(v).forEach((x) => mentioned(x, out)); return out; };
/** seen: the locks, doors and alarms there have been since the page was loaded. One that disappears from Home Assistant has not answered: it is kept as silent. */
export class Few {
  constructor(c, seen = new Map()) { this.named = mentioned({ ...c, groups: null }); this.music = !entries(c.media).length;   // the rows of More are read there
     this.seen = seen; this.at = 0; this.st = null; }
  /** { h: Home Assistant with only what the state cards need, own, house: whether anything they show has changed, start: see restarted(), gone: the states of those that have disappeared } */
  take(h, now = Date.now()) {
    const st = h.states, d = this.st && this.st !== st ? changed(st, this.st) : null; let own = false, house = false;
    if (!this.st || (d && d.whole) || now - this.at > 6e4) {
      const all = Object.keys(st); this.at = now; this.own = new Set([...this.named].filter((e) => st[e])); this.house = new Set();
      this.start = restarted(st);
      for (const e of all) { const d = dom(e), c = st[e].attributes.device_class, what = kindOf(e, st[e]), safe = /^(lock|opening|alarm)$/.test(what);
        if (safe && !this.named.has(e)) this.seen.set(e, st[e]);
        if (what || OWN.has(d) || d === "climate" || c === "precipitation" || (this.music && d === "media_player")) this.own.add(e);
        if (IN_HOUSE.has(d) || (d === "sensor" && CLIMATE.has(c))) this.house.add(e); }
      for (const e of [...this.own]) if (dom(e) !== "scene") for (const m of members(h, e)) if (st[m]) this.own.add(m);   // a scene says nothing about its lamps: they are in the house
      for (const e of troubleSources(h)) if (st[e]) this.own.add(e);
      const guards = new Set([...this.own].filter((e) => isGuard(h, e)).map((e) => deviceOf(h, e)).filter(Boolean)); for (const e of all) if (guards.has(deviceOf(h, e)) && (isSeen(h, e) || isBattery(h, e))) this.own.add(e);
      this.gone = {}; for (const [e, s] of this.seen) if (!st[e]) this.gone[e] = s.gone ? s : { ...s, state: "unavailable", last_changed: new Date(now).toISOString(), gone: true };
      for (const e in this.gone) this.seen.set(e, this.gone[e]);
      own = house = true; this.few = { ...this.gone }; for (const e of this.own) if (st[e]) this.few[e] = st[e];
    } else if (d) for (const e of d.ids) {
      if (this.house.has(e)) house = true;
      if (this.own.has(e)) { if (!own) this.few = { ...this.few }; own = true; this.few[e] = st[e]; }
    }
    this.st = st; return { h: Object.assign(Object.create(h), { states: this.few, liveHome: h.liveHome || h }), own, house, start: this.start, gone: this.gone };
  }
}
