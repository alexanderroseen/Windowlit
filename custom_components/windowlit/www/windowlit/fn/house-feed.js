// What has happened in the home, what is coming and what needs a hand: one source for the panel, the quick card and the screensaver.
//   const f = houseFeed(hass, { config, bus, forecast, priceEnt, indoor, reminders });   // on every change, and again at f.next
// Pure: reads hass, draws nothing, sends nothing. All texts are plain and have to be escaped where they are drawn.
// The fields are described in projekt/KONTO2-HANDELSER.md. Must not import overview.js: the quick card runs without THREE.
import { t, hhmm } from "./lang.js";
import { quietOf } from "./quiet-sensors.js";
import { dom, homeStatus, nameLabel, DEAD, NOT_PERSON } from "./home-status.js";
import { changedSince } from "./home-state.js";
import { partEnt } from "./part-on.js";
import { inNight } from "./night-hours.js";
import { doneList, doneText } from "./done.js";
import { leftLabel, leftText, timeLeftList, timeSources } from "./time-left.js";
import { canControl } from "./quick-model.js";
import { recentEvents } from "./quick-room-state.js";
import { upcoming } from "./ui/kommande.js";
import { powerPriceFmt, powerPriceHours } from "./ui/price-bars.js";
import { weatherName } from "./weather-labels.js";
import { frost } from "./weather-state.js";
import { legacyWarnings } from "./lang-terms.js";

export const EVENING_HOUR = 18, MORNING_HOUR = 7;      // when "this evening" and "tomorrow morning" remind
const STILL_UP = 4;                                    // before this hour the evening goes on, and the next morning is today's
const WASTE_DONE = 17, BUS_MS = 3 * 3600e3, HOUR = 3600e3, KEEP_MS = 12 * HOUR;
const WASTE = /^binary_sensor\..*(sophamt|sopor|waste|garbage|refuse|trash)/, SLIPPERY = /^binary_sensor\..*(halka|frost)/;
const GATES = new Set(["garage", "door", "gate"]);
const CLOSE_COVER = 2, ARM_HOME = 1, ARM_NIGHT = 4;    // supported_features in Home Assistant

const dead = (s) => !s || !s.state || DEAD.has(s.state);
const ms = (v) => { const x = v instanceof Date ? v.getTime() : Date.parse(v || ""); return Number.isFinite(x) ? x : null; };
const dayNo = (d) => { const x = new Date(d); return Date.UTC(x.getFullYear(), x.getMonth(), x.getDate()) / 864e5; };
const at = (now, days, hour = 0) => { const d = new Date(now); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, hour).getTime(); };   // by the calendar: a day can be 23 or 25 hours
const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const list = (v) => (v ? [].concat(v) : []);

/** "morning" | "day" | "evening" | "night". The night's hours are the ones chosen for the screensaver. */
export function partOfDay(now = Date.now(), c = {}) {
  const d = new Date(now), h = d.getHours();
  if (inNight(d, c.idle_nightFrom, c.idle_nightTo, 5)) return "night";
  return h < STILL_UP || h >= 17 ? "evening" : h < 10 ? "morning" : "day";
}
const nextMorning = (now) => (new Date(now).getHours() < STILL_UP ? 0 : 1);

// ---------- sentences that can be acted on ----------
/** What can be done about an entity right now: { id: "lock" | "close" | "arm" | "show", entity, label, confirm, question }. Never unlocks, opens or disarms. */
export function actionFor(h, id) {
  const s = h?.states?.[id]; if (!s) return null;
  const a = s.attributes || {}, d = dom(id), n = nameLabel(h, id), can = canControl(h, id), f = Number(a.supported_features) || 0;
  const make = (act, label, question) => ({ id: act, entity: id, label: t(h, label), confirm: true, question: t(h, question, { n }) });
  if (can && d === "lock" && ["unlocked", "open"].includes(s.state) && !a.code_format) return make("lock", "Lock", "Lock {n}?");
  if (can && d === "cover" && GATES.has(a.device_class) && s.state === "open" && f & CLOSE_COVER) return make("close", "Close", "Close {n}? Check that the way is clear.");
  if (can && d === "alarm_control_panel" && s.state === "disarmed" && f & (ARM_NIGHT | ARM_HOME) && (!a.code_format || a.code_arm_required === false)) return make("arm", "Arm", "Arm {n}?");
  return { id: "show", entity: id, label: t(h, "Show"), confirm: false, question: "" };
}
/** The call for a press, checked against the state right now: { call, why }. call is null until confirmed is exactly true;
 *  why = "confirm" | "changed" (already done, or not possible any more) | "show" (nothing to send) | "". */
export function callFor(h, action, confirmed) {
  if (!action || action.id === "show") return { call: null, why: "show" };
  const fresh = actionFor(h, action.entity);
  if (!fresh || fresh.id !== action.id) return { call: null, why: "changed" };
  if (confirmed !== true) return { call: null, why: "confirm" };
  const night = Number(h.states[action.entity].attributes.supported_features) & ARM_NIGHT;
  const service = { lock: "lock", close: "close_cover", arm: night ? "alarm_arm_night" : "alarm_arm_home" }[fresh.id];
  return { call: { domain: dom(fresh.entity), service, data: { entity_id: fresh.entity } }, why: "" };
}

// ---------- the sources: each gives a list of items, and tells silent() when it has no answer ----------
function needsHand(h, o, silent) {
  const S = h.states, out = [], shown = {};
  for (const id in S) if (!h.entities?.[id]?.hidden) shown[id] = S[id];
  const [, safe, need] = homeStatus({ ...h, states: shown }, { indoor: o.indoor, read: o.config.read, openings: o.config.openings, noRobot: true, quiet: quietOf(h) }, o.now);
  if (need.level === "alarm") for (const id of need.ents) out.push({ key: `alarm:${id}`, kind: "alarm", level: "alarm", entity: id, since: ms(S[id].last_changed), text: t(h, "Alarm: {a}", { a: nameLabel(h, id) }), action: actionFor(h, id) });
  for (const id of safe.ents || []) {
    const s = S[id], lock = dom(id) === "lock", word = s.state === "jammed" ? "Lock jammed" : lock && s.state === "unlocked" ? "Unlocked" : "Open", a = nameLabel(h, id);
    out.push({ key: `open:${id}`, kind: "open", level: lock || dom(id) === "cover" ? "warning" : "info", entity: id, since: ms(s.last_changed),
      text: s.state === "jammed" ? `${a}: ${lower(t(h, word))}` : word === "Open" ? t(h, "{a} is open", { a }) : t(h, "{a} is {b}", { a, b: lower(t(h, word)) }), action: actionFor(h, id) });
  }
  if (safe.mute) silent("openings", null, "unavailable", safe.mute);
  return out;
}
function alarmOff(h) {
  return Object.keys(h.states).filter((id) => dom(id) === "alarm_control_panel" && h.states[id].state === "disarmed" && !h.entities?.[id]?.hidden)
    .map((id) => ({ key: `open:${id}`, kind: "alarm-off", level: "info", entity: id, since: ms(h.states[id].last_changed), text: t(h, "{a} is off", { a: nameLabel(h, id) }), action: actionFor(h, id) }));
}

// Days until the date a source gives. "Tomorrow" and "2" count from the day the source said it, so an answer from yesterday is not a day wrong.
function daysUntil(value, saidAt, now) {
  const v = String(value ?? "").trim(), rel = /^(i ?dag|today)$/i.test(v) ? 0 : /^(i ?morgon|tomorrow)$/i.test(v) ? 1 : /^\d{1,3}$/.test(v) ? Number(v) : null;
  if (rel !== null) return rel - (saidAt ? Math.max(0, dayNo(now) - dayNo(saidAt)) : 0);
  if (!/^\d{4}-\d\d-\d\d/.test(v)) return null;
  const d = ms(v.length === 10 ? v + "T00:00:00" : v.replace(" ", "T")); return d === null ? null : dayNo(d) - dayNo(now);
}
const wasteIds = (h, c) => { const chosen = list(partEnt(c, "waste")); return chosen.length ? chosen : Object.keys(h.states).filter((e) => WASTE.test(e)); };
function waste(h, o, silent) {
  const chosen = !!partEnt(o.config, "waste"), out = [];
  for (const id of wasteIds(h, o.config)) {
    const s = h.states[id]; if (dead(s)) { silent("waste", id, "unavailable"); continue; }
    const a = s.attributes || {}, binary = dom(id) === "binary_sensor"; if (binary && s.state !== "on") continue;
    const days = daysUntil(binary ? a.nar ?? a.when : a.start_time || s.state, ms(s.last_updated || s.last_changed), o.now);
    if (days !== null && days < 0 && (chosen || !binary)) silent("waste", id, "old");
    if (days !== 0 && days !== 1) continue;
    const until = at(o.now, days, WASTE_DONE); if (until <= o.now) continue;
    const type = list(a.typ || a.type || a.message || (/^(on|off|\d+|\d{4}-.*|i ?dag|i ?morgon|today|tomorrow)$/i.test(s.state) ? "" : s.state)).join(", ");
    out.push({ key: `waste:${id}:${dayNo(at(o.now, days))}`, kind: "waste", at: at(o.now, days), until, allDay: true, entity: id, text: [t(h, days ? "Bin collection tomorrow" : "Bin collection today"), type].filter(Boolean).join(": ") });
  }
  return out;
}

function departures(h, o, silent) {
  if (Array.isArray(o.bus)) return o.bus;
  const id = o.config.bus; if (!id) return [];
  const s = h.states[id]; if (dead(s)) { silent("bus", id, "unavailable"); return []; }
  const a = s.attributes || {};
  return (Array.isArray(a.upcoming) && a.upcoming.length ? a.upcoming : [a]).map((x) => ({ line: x.line, plan: x.scheduled_time, time: x.expected_time || x.scheduled_time, setting: !!x.canceled }));
}
function bus(h, o, silent) {
  const walk = Math.max(0, Number(o.walk) || 0) * 60e3;
  const all = departures(h, o, silent).map((x) => ({ ...x, at: ms(x.time) })).filter((x) => x.at !== null && x.at - walk > o.now - 30e3 && x.at < o.now + 24 * HOUR).sort((a, b) => a.at - b.at);
  const next = all.find((x) => !x.setting), gone = all.find((x) => x.setting && (!next || x.at < next.at)), entity = o.config.bus || null;
  const text = (x) => (x.line ? t(h, "Bus {l}", { l: x.line }) : t(h, "The bus")), cancelled = gone ? t(h, "{k} is cancelled", { k: hhmm(h, gone.at) }) : "";
  if (!next) return gone ? [{ key: `bus:${ms(gone.plan) ?? gone.at}`, kind: "bus", at: gone.at, entity, cancelled: true, text: text(gone), note: cancelled }] : [];
  const leave = !walk ? "" : next.at - walk - o.now < 60e3 ? t(h, "leave now") : t(h, "leave by {k}", { k: hhmm(h, next.at - walk) });
  return [{ key: `bus:${ms(next.plan) ?? next.at}`, kind: "bus", at: next.at, leaveBy: next.at - walk, entity, text: text(next), note: [leave, cancelled].filter(Boolean).join(" · ") }];
}

const number = (v) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const degrees = (v) => String(Math.round(v)).replace("-", "−") + "°";
function weather(h, o, silent) {
  const id = o.config.weather && h.states[o.config.weather] ? o.config.weather : Object.keys(h.states).find((e) => e.startsWith("weather.")) || o.config.weather, out = [];
  const s = h.states[id], temp = dead(s) ? null : number(s.attributes?.temperature), c = temp !== null && /F/.test(s.attributes.temperature_unit || "") ? (temp - 32) / 1.8 : temp;
  if (id && dead(s)) silent("weather", id, "unavailable");
  if (temp !== null) {
    const f = list(o.forecast).find((x) => x && ms(x.datetime) !== null && dayNo(ms(x.datetime)) === dayNo(o.now)), high = f ? number(f.temperature) : null, low = f ? number(f.templow) : null;
    out.push({ key: "weather", kind: "weather", entity: id, text: `${weatherName(h, s.state)} ${degrees(temp)}`.replace(/^./, (x) => x.toUpperCase()), note: high === null ? "" : `${t(h, "Today")} ${[high, low].filter((x) => x !== null).map(degrees).join(" / ")}` });
  }
  const chosen = list(partEnt(o.config, "warning")), ids = chosen.length ? chosen : Object.keys(h.states).filter((e) => SLIPPERY.test(e)), risk = [];
  for (const e of ids) if (dead(h.states[e])) silent("frost", e, "unavailable"); else if (h.states[e].state === "on") risk.push(e);
  for (const e of risk) { const n = nameLabel(h, e); out.push({ key: `frost:${e}`, kind: "frost", entity: e, text: t(h, legacyWarnings.get(n) || n) }); }
  if (!risk.length && c !== null && frost(c)) out.push({ key: "frost", kind: "frost", entity: id, text: t(h, "Risk of frost") });
  return out;
}

// An hour without a price is no free hour: empty values are taken away before anyone counts.
function priced(s) {
  const a = s.attributes || {}, clean = (v) => (Array.isArray(v) ? v.filter((x) => x && number(x.value) !== null) : []);
  return { ...s, attributes: { ...a, raw_today: clean(a.raw_today), raw_tomorrow: a.tomorrow_valid === false ? [] : clean(a.raw_tomorrow) } };
}
const priceId = (o) => o.priceEnt || o.config.energy?.price;
function price(h, o, silent) {
  const id = priceId(o), s = id && h.states[id]; if (!id) return [];
  if (dead(s)) { silent("price", id, "unavailable"); return []; }
  const clean = priced(s), out = upcoming({ ...h, states: { [id]: clean } }, id, o.now).map((x) => ({ key: `cheap:${x.t}`, kind: "cheap", at: x.t, to: x.to, entity: id, text: x.text, note: x.note }));
  if (partOfDay(o.now, o.config) !== "evening") return out;
  // By date, not by field: after midnight yesterday's "tomorrow" is today.
  const day = nextMorning(o.now), all = [...powerPriceHours(clean, "raw_today"), ...powerPriceHours(clean, "raw_tomorrow")], on = (n) => all.filter((q) => dayNo(q.t) === dayNo(at(o.now, n)));
  const p = on(day), before = on(day - 1), mean = (l) => l.reduce((x, q) => x + q.v, 0) / l.length;
  if (p.length < 12) { silent("price", id, "not published"); return out; }
  const { fmt } = powerPriceFmt(s, p), low = p.reduce((a, b) => (b.v < a.v ? b : a)), high = p.reduce((a, b) => (b.v > a.v ? b : a)), average = mean(p);
  out.push({ key: `price:${dayNo(p[0].t)}`, kind: "price", at: at(o.now, day), allDay: true, entity: id, text: t(h, day ? "Electricity tomorrow: {v}" : "Electricity today: {v}", { v: fmt(average) }),
    note: high.v > low.v ? t(h, "cheapest at {a}, most expensive at {b}", { a: hhmm(h, low.t), b: hhmm(h, high.t) }) : "", average, before: before.length >= 12 ? mean(before) : null, cheapest: low, dearest: high });
  return out;
}

function sun(h, o, silent) {
  const s = h.states["sun.sun"]; if (!s) return [];
  if (dead(s) || !(ms(s.attributes?.next_rising) > o.now)) { silent("sun", "sun.sun", dead(s) ? "unavailable" : "old"); return []; }
  return upcoming({ ...h, states: { "sun.sun": s } }, null, o.now).map((x) => ({ key: `${x.icon}:${dayNo(x.t)}`, kind: x.icon === "sunUp" ? "sunrise" : "sunset", at: x.t, entity: "sun.sun", text: x.text, note: x.note }));
}
// Timers, calendars and other times: the panel's own rules, asked one entity at a time because its list ends at four.
function planned(h, o) {
  const not = new Set([...wasteIds(h, o.config), o.config.bus, ...timeSources(h)]), out = [];   // a machine is told by running(), with the minutes
  for (const id in h.states) {
    if (not.has(id) || !/^(timer|calendar|input_datetime|sensor)\./.test(id)) continue;
    const s = h.states[id], a = s.attributes || {}; if (dom(id) === "sensor" && a.device_class !== "timestamp") continue;
    for (const x of upcoming({ ...h, states: { [id]: { ...s, attributes: a } } }, null, o.now)) out.push({ key: `${id}:${x.t}`, kind: dom(id) === "calendar" ? "calendar" : "time", at: x.t, entity: id, text: String(x.text), note: x.note, ...(x.allDay ? { allDay: true } : {}) });
  }
  return out;
}

/** What runs and says when it is done: "Washing: 25 min left, done 18:40". */
const running = (h, o) => timeLeftList(h, partEnt(o.config, "done"), o.now).map((x) => ({ key: `left:${x.device || x.entity}`, kind: "time-left", at: x.end, entity: x.entity, text: `${leftLabel(h, x)}: ${leftText(h, x)}` }));

function happened(h, o) {
  const S = h.states, c = o.config, out = recentEvents(h, o.now).map((e) => ({ key: `event:${e.entity}:${e.at}`, kind: "event", at: e.at, entity: e.entity, text: e.text })), seen = new Set(out.map((x) => x.entity));
  const people = Object.keys(S).filter((e) => dom(e) === "person" && !list(c.persons_not).includes(e) && !NOT_PERSON.test(`${e} ${nameLabel(h, e)}`));
  for (const id of changedSince(S, people, c)) {
    const when = ms(S[id].last_changed); if (seen.has(id) || when > o.now) continue;
    out.push({ key: `event:${id}:${when}`, kind: "away", at: when, entity: id, text: t(h, "Since you left: {a} at {k}", { a: nameLabel(h, id), k: hhmm(h, when) }) });
  }
  const choice = partEnt(c, "done");
  for (const x of doneList(S, choice, o.now)) out.push({ key: `done:${x.id}:${x.at}`, kind: "done", at: x.at, entity: x.id, text: doneText(h, { [x.id]: S[x.id] }, x.id, o.now) });
  return out.sort((a, b) => b.at - a.at);
}

// ---------- reminders: a plain list that the caller keeps in Home Assistant, the same for all screens ----------
const valid = (r) => !!r && typeof r.key === "string" && Number.isFinite(r.at) && Number.isFinite(r.set);
/** The choices that make sense for this item: [{ id: "hour" | "evening" | "tomorrow", at, text }]. An alarm cannot be put off. */
export function remindChoices(h, item, now = Date.now()) {
  if (!item || item.level === "alarm") return [];
  const end = item.until ?? item.leaveBy ?? item.at ?? Infinity;
  return [["hour", now + HOUR, "In 1 hour"], ["evening", at(now, 0, EVENING_HOUR), "This evening"], ["tomorrow", at(now, nextMorning(now), MORNING_HOUR), "Tomorrow morning"]]
    .filter(([, when]) => when > now && when < end).map(([id, when, text]) => ({ id, at: when, text: t(h, text) }));
}
/** The list with one reminder more. A new one for the same thing replaces the old. An id that is not among the choices changes nothing. */
export function addReminder(h, reminders, item, id, now = Date.now()) {
  const old = list(reminders).filter(valid), c = remindChoices(h, item, now).find((x) => x.id === id); if (!c) return old;
  return [...old.filter((r) => r.key !== item.key), { key: item.key, at: c.at, set: now, text: item.text, entity: item.entity || null, until: item.until ?? item.at ?? null }];
}
export const removeReminder = (reminders, key) => list(reminders).filter((r) => valid(r) && r.key !== key);

function sortReminders(h, reminders, items, now) {
  const keep = [], waiting = [], due = [], by = new Map(items.map((x) => [x.key, x]));
  for (const r of list(reminders).filter(valid)) {
    const item = by.get(r.key), state = r.key.startsWith("open:");
    if (r.at > now) { keep.push(r); waiting.push(r); continue; }
    if (!item) {
      const unsure = state && (dead(h.states[r.entity]) || h.connected === false);
      if (state && !unsure) continue;                    // it has been closed or locked: nothing to remind of
      if (now >= (r.until ?? r.at + KEEP_MS)) continue;  // it is over
    }
    keep.push(r); due.push({ ...(item || { key: r.key, kind: "reminder", level: "info", entity: r.entity, text: String(r.text || ""), action: null, answers: !state }), reminder: r });
  }
  return { keep, waiting, due };
}

// ---------- all of it ----------
const ORDER = { morning: ["bus", "weather", "waste", "frost"], day: ["waste"], evening: ["open", "alarm-off", "price", "sunrise", "waste"], night: [] };
/** { part, focus, attention, conditions, coming, happened, reminders, silent, stale, next } */
export function houseFeed(hass, options = {}) {
  const now = options.now ?? Date.now(), o = { ...options, now, config: options.config || {} }, silentOnes = [];
  const h = { ...hass, states: hass?.states || {}, entities: hass?.entities || {} }, stale = !hass?.states || h.connected === false || h.connection?.connected === false;
  const silent = (source, entity, why, count = 1) => silentOnes.push({ source, entity, why, count });
  // One source that breaks must not take the others with it.
  const ask = (name, f) => { try { return f(h, o, silent); } catch (e) { silent(name, null, "error"); return []; } };
  const part = partOfDay(now, o.config), today = dayNo(now);
  const dress = (x) => ({ level: "info", note: "", action: null, ...x, days: x.at === undefined ? null : dayNo(x.at) - today });   // days: -1 yesterday, 0 today, 1 tomorrow
  const attention = [...ask("openings", needsHand), ...(part === "evening" ? ask("alarm", alarmOff) : [])].map(dress).sort((a, b) => rank(a) - rank(b) || (b.since || 0) - (a.since || 0));
  const conditions = ask("weather", weather).map(dress);
  const coming = [...ask("waste", waste), ...ask("bus", bus), ...ask("price", price), ...ask("sun", sun), ...ask("calendar", planned), ...ask("appliances", running)].map(dress).sort((a, b) => a.at - b.at);
  const past = ask("events", happened).map(dress), all = [...attention, ...conditions, ...coming, ...past], reminders = sortReminders(h, o.reminders, all, now);

  // Put off = out of focus until then, but not when it has been opened or unlocked again since.
  const off = (x) => x.level !== "alarm" && reminders.waiting.some((r) => r.key === x.key && !(x.since > r.set)), due = new Set(reminders.due.map((x) => x.key));
  const wanted = (x) => (x.kind === "bus" ? x.at <= now + BUS_MS : x.kind !== "waste" || x.days === (part === "evening" ? nextMorning(now) : 0));
  const urgent = attention.filter((x) => rank(x) < 2), usual = ORDER[part].flatMap((kind) => [...attention, ...conditions, ...coming].filter((x) => x.kind === kind && wanted(x)));
  const alarms = urgent.filter((x) => x.level === "alarm");
  const focus = [...new Set([...alarms, ...reminders.due, ...[...urgent, ...usual].filter((x) => !due.has(x.key) && !off(x))])];

  const later = [new Date(now).setMinutes(60, 0, 0), ...(coming.some((x) => x.kind === "time-left") ? [(Math.floor(now / 6e4) + 1) * 6e4] : []), ...reminders.waiting.map((r) => r.at), ...coming.flatMap((x) => [x.at, x.to, x.until, x.leaveBy])].filter((x) => x > now);
  return { part, focus, attention, conditions, coming, happened: past, reminders, silent: silentOnes, stale, next: Math.min(...later) };
}
const rank = (x) => (x.level === "alarm" ? 0 : x.level === "warning" ? 1 : 2);

/** The daily forecast for options.forecast. No answer, or none in time, gives []: the feed is then shown without it. */
export async function readForecast(h, id, wait = 10e3) {
  if (!id || typeof h?.callWS !== "function") return [];
  let timer;
  const late = new Promise((r) => { timer = setTimeout(r, wait); });
  try {
    const r = await Promise.race([h.callWS({ type: "call_service", domain: "weather", service: "get_forecasts", service_data: { type: "daily" }, target: { entity_id: id }, return_response: true }), late]);
    return list(r?.response?.[id]?.forecast);
  } catch (e) { return []; } finally { clearTimeout(timer); }
}
