// What can be done about a thing that needs a hand, and when to be reminded of it. One source for the rows under "Needs you" in Control.
// Pure: reads hass, draws nothing, sends nothing. All texts are plain and have to be escaped where they are drawn.
// What needs a hand is decided by all-ok.js, what is coming up by ui/kommande.js and what the screensaver says by idle-row.js: it is not worked out again here.
// The fields are described in projekt/KONTO2-HANDELSER.md. Must not import overview.js: a view without THREE can use it.
import { t } from "./lang.js";
import { wantsCode } from "./code-rule.js";

export const EVENING_HOUR = 18, MORNING_HOUR = 7;      // when "this evening" and "tomorrow morning" remind
const STILL_UP = 4;                                    // before this hour the evening goes on, and the next morning is today's
const HOUR = 3600e3, CLOSE_COVER = 2;                  // CLOSE_COVER: supported_features in Home Assistant
const DEAD = new Set(["unavailable", "unknown"]), ENTITY = /^[a-z0-9_]+\.[a-z0-9_]+$/;

const dead = (s) => !s || !s.state || DEAD.has(s.state);
const ms = (v) => { const x = v instanceof Date ? v.getTime() : Date.parse(v || ""); return Number.isFinite(x) ? x : 0; };
const lost = (h) => !h?.states || h.connected === false || h.connection?.connected === false;
const at = (now, days, hour) => { const d = new Date(now); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, hour).getTime(); };   // by the calendar: a day can be 23 or 25 hours

/** A bath that is not in the list can be one that waits for its history, and a reminder must not be lost at every start: it ends when the bath is within a degree of its goal, or turned off (frost: turned on). */
const bathWaits = (key, { state, attributes: a = {} }) => (key.startsWith("frost:") ? state === "off" : key.startsWith("bath:") && state !== "off" && a.current_temperature < a.temperature - 1);

// ---------- what can be done ----------
/** What can be done about a lock or a gate right now: { id: "lock" | "close", entity, name, label, question }, or null. Never unlocks or opens.
 *  A lock that wants a code gives null: Home Assistant's own dialog asks for it. */
export function actionFor(h, id, name) {
  const s = h?.states?.[id]; if (lost(h) || dead(s)) return null;
  const a = s.attributes || {}, dom = id.split(".")[0], n = name || a.friendly_name || id.split(".")[1].replace(/_/g, " ");
  const make = (act, label, question) => ({ id: act, entity: id, name: n, label: t(h, label), question: t(h, question, { n }) });
  if (dom === "lock" && ["unlocked", "open"].includes(s.state) && !wantsCode(h, id, "lock")) return make("lock", "Lock", "Lock {n}?");
  if (dom === "cover" && s.state === "open" && Number(a.supported_features) & CLOSE_COVER) return make("close", "Close", "Close {n}? Check that the way is clear.");
  return null;
}
/** The call for a press, checked against the state right now: { call, why }. call is null until confirmed is exactly true;
 *  why = "confirm" | "changed" (already done, or not possible any more) | "". */
export function callFor(h, action, confirmed) {
  const fresh = action && actionFor(h, action.entity, action.name);
  if (!fresh || fresh.id !== action.id) return { call: null, why: "changed" };
  if (confirmed !== true) return { call: null, why: "confirm" };
  return { call: { domain: fresh.entity.split(".")[0], service: fresh.id === "lock" ? "lock" : "close_cover", data: { entity_id: fresh.entity } }, why: "" };
}

// ---------- reminders: { key: { at, set, ent } }, kept by the screen that somebody stands at ----------
/** What is stored, without what has passed. A plain number is how it was stored when an hour was the only choice. */
export function readReminders(text, now = Date.now()) {
  let o; try { o = JSON.parse(text || "{}"); } catch (e) { return {}; }
  const out = {}; if (!o || typeof o !== "object" || Array.isArray(o)) return out;
  for (const [key, v] of Object.entries(o)) {
    const r = typeof v === "number" ? { at: v, set: v - HOUR } : v;
    if (r && Number.isFinite(r.at) && Number.isFinite(r.set) && r.at > now) out[key] = { at: r.at, set: r.set, ent: r.ent || (ENTITY.test(key) ? key : null) };
  }
  return out;
}
/** The choices that are still ahead, the soonest first: [{ id: "hour" | "evening" | "tomorrow", at, text }]. An alarm cannot be put off.
 *  item: a row from all-ok.js ({ keyName, ent, order, t }), where order 0 is smoke, gas and water. */
export function remindChoices(h, item, now = Date.now()) {
  if (!item || item.order === 0) return [];
  const night = new Date(now).getHours() < STILL_UP;     // "this evening" is over although the date is new
  return [["hour", now + HOUR, "In 1 hour"], ...(night ? [] : [["evening", at(now, 0, EVENING_HOUR), "This evening"]]), ["tomorrow", at(now, night ? 0 : 1, MORNING_HOUR), "Tomorrow morning"]]
    .filter(([, when]) => when > now).map(([id, when, text]) => ({ id, at: when, text: t(h, text) })).sort((a, b) => a.at - b.at);
}
/** The reminders with one more. A new one for the same thing replaces the old. An id that is not among the choices changes nothing. */
export function addReminder(reminders, item, id, now = Date.now()) {
  const c = remindChoices(null, item, now).find((x) => x.id === id); if (!c) return reminders;
  return { ...reminders, [item.keyName]: { at: c.at, set: Math.max(now, ms(item.t)), ent: item.ent || null } };   // the clock of the screen can be behind the one in Home Assistant
}
/** The reminders that still hold against the list from all-ok.js. One ends when its thing is closed or locked, also if it is opened again later, and when it has become an alarm.
 *  A thing that does not answer keeps its reminder: nobody knows that it is solved. */
export function holding(h, reminders, items) {
  if (lost(h) || h.timeTravel != null || !Array.isArray(items)) return reminders;
  const by = new Map(items.map((x) => [x.keyName, x]));
  return Object.fromEntries(Object.entries(reminders).filter(([key, r]) => {
    const item = by.get(key); if (!item) return !!r.ent && (dead(h.states[r.ent]) || bathWaits(key, h.states[r.ent]));
    return item.order !== 0 && !(ms(item.t) > r.set);
  }));
}
