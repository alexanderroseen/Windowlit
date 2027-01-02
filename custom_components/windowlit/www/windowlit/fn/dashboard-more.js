// The More view: everything that has no tab of its own, in four groups. A row has an icon, a name, how it is right now, and leads on.
// The rows come from the dashboard's setting. Without it they are worked out from what the home has, and a row with nothing behind it is not shown.
//   groups: [{ title, rows: [{ name, icon, path, phone_path, entity, state }] }]
//     path     a view in this dashboard ("plants" or "/my-dashboard/plants") or a tab ("#lighting"). Without it a press shows the entities.
//     phone_path   the same for a narrow card, as on a phone held upright. Without it path is used there too.
//     entity   one entity or a list; how it is read follows from what it is
//     state    how to read it instead (a key in KINDS). Without entity the home's own are used, as in a home without the setting.
//     calm     words for a state that means all is well: { "None": "All are fine" }. The key is the state as Home Assistant has it, or as it is shown
//     A row that needs someone wears a mark, and its group comes first. The order is settled when the view is opened and then left alone.
//   pages: [{ name, icon, cards, guests }]   pages of the home's own with any cards (dashboard-pages.js), in a group below the others. Guests and the babysitter only get one with guests: true
//   groupsOf(h, c, x)   the groups with their entities, seldom worked out anew      stateOf(h, row, now)   what a row says right now
import { canAsk } from "./ask-house.js";
import { dom, watched, starting, quietOf, isLock, lockState, isAlarm, alarming, bins, player, number, temperature, clock, daysUntil, dead, entries, nameOf } from "./dashboard-state.js";
import { CarePage, careThings, careCount, quietDevice, CSS as CARE } from "./dashboard-care.js";
import { outdoorLamps } from "./dashboard-lamps.js";
import { menuWord, TABS } from "./dashboard-card.js";
import { OPENING } from "./home-status.js";
import { isOn } from "./quick-lamp-sheet.js";
import { morph } from "./quick-morph.js";
import { ICONS, icon } from "./icons.js";
import { cardWord, esc } from "./text.js";
import { OWN, foldHtml, labels, phrases, pic } from "./dashboard-names.js";
import { dateText, t, lang, lampWord } from "./lang.js";
import { THEMES, lookFor } from "./themes.js";
import { homeTime } from "./night-hours.js";
import { leftText, steady, timeLeft } from "./time-left.js";

const PLAN_MS = 6e4, GOOD_AIR = 15;   // fine particles, µg/m³: the World Health Organization's limit for a day

export const CSS = `
  .mer{box-sizing:border-box;padding:12px 24px}.mer .all{display:flex;flex-direction:column;gap:12px}.mer .top{display:flex;flex-wrap:wrap;align-items:baseline;gap:0 16px}.mer h1{margin:0;font-size:1.75rem;font-weight:600;line-height:1.15}.mer .top p{margin:0;color:var(--d-dim)}
  .mer .groups{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px 20px;align-items:start}.mer h2.fh{margin:0 0 0 4px}.mer h2{margin:0 0 6px 4px;font-size:1rem;font-weight:600;line-height:1.3;color:var(--d-dim)}
  .mer ul{container-type:inline-size;margin:0;padding:0 16px;list-style:none}.mer li+li{border-top:1px solid var(--d-line)}
  .mer .r{display:flex;align-items:center;gap:12px;width:100%;min-height:48px;padding:4px 0;border:0;background:none;color:inherit;font:inherit;text-align:left}.mer .r>.sg-i{color:var(--d-dim)}.mer .r>.sg-i.lit{color:var(--d-lit)}.mer .r>.sg-i.go{width:18px;height:18px}
  .mer .r .n{flex:1 1 auto;min-width:min-content;font-weight:500;overflow-wrap:break-word}.mer .r .v{flex:0 1 auto;max-width:62%;min-width:min-content;font-size:.9375rem;color:var(--d-dim);text-align:right;overflow-wrap:break-word}.mer .r .v.alert{color:var(--d-alert)}
  .mer .r .v.mark{display:inline-flex;align-items:center;gap:6px;padding:3px 10px;border:1px solid var(--d-alert);border-radius:14px;color:var(--d-alert);font-weight:500}.mer .r .v.mark svg{width:16px;height:16px}.mer .r .v.fine{display:inline-flex;align-items:center;gap:6px}.mer .r .v.fine svg{flex:none;width:18px;height:18px;color:var(--d-ok)}
  .lost .mer .r{cursor:default}.lost .mer .r>.sg-i{opacity:.6}
  .mer dialog{box-sizing:border-box;width:min(560px,calc(100vw - 32px));max-height:min(640px,calc(100vh - 48px));padding:16px 0;border:0;border-radius:20px;background:var(--d-card);color:var(--d-text);font:inherit;overflow:auto;overscroll-behavior:contain}.mer dialog::backdrop{background:rgba(0,0,0,.6)}
  .mer dialog .h{display:flex;align-items:center;gap:12px;padding:0 16px;margin-bottom:4px}.mer dialog h2{flex:1;margin:0;font-size:1.375rem;color:inherit}
  .narrow .mer dialog{width:100%;max-width:100%;max-height:calc(100% - max(48px,var(--safe-area-inset-top,env(safe-area-inset-top,0px)) + 16px));margin:auto 0 0;border-radius:20px 20px 0 0;padding-bottom:calc(16px + var(--d-low))}
  .narrow .mer{padding:16px}.narrow .mer .groups{grid-template-columns:minmax(0,1fr);gap:18px}.narrow .mer .r{min-height:52px}
  @container (max-width:17rem){.mer .r{flex-wrap:wrap;gap:0 12px}.mer .r .n{flex:1 1 calc(100% - 34px)}.mer .r .v{flex:1;max-width:none;text-align:left}.mer .r>.sg-i:first-child~.v{padding-left:34px}.mer .r>.sg-i:first-child~.v.mark{flex:0 1 auto;margin-left:34px;padding-left:10px}}   /* large text on a phone: the value below the name */
${CARE}
  .mer .elv[hidden]{display:none}.mer .r>ha-icon{flex:none;width:22px;height:22px;--mdc-icon-size:22px;color:var(--d-dim)}`;

const drawn = (n) => typeof n === "string" && (Object.hasOwn(OWN, n) || Object.hasOwn(ICONS, n));

const st = (h, e) => (h.states[e] ? String(h.states[e].state) : "unavailable"), cls = (h, e) => ((h.states[e] || {}).attributes || {}).device_class;
// Home Assistant's words follow the user's profile there and are fetched later than the page. Until they are in our language a robot is told in our own words.
const ROBOT = { docked: "Docked", cleaning: "Cleaning", mowing: "Mowing", returning: "Returning", paused: "Paused", idle: "Idle", error: "Error" };
// The same for the states that integrations share. An integration without words of its own sends "completed" as it is, and Home Assistant shows that.
const SHARED = { ...ROBOT, completed: "Done", complete: "Done", finished: "Done", done: "Done", running: "Running", in_progress: "Running", cancelled: "Cancelled", canceled: "Cancelled",
  on: "On", off: "Off", open: "Open", closed: "Closed", locked: "Locked", unlocked: "Unlocked", playing: "Playing", standby: "Standby", unknown: "Unknown" };
const plainWord = (s) => String(s).replace(/_/g, " ").trim().toLowerCase();
/** Home Assistant's word, or ours when it has none in the language of the dashboard: then it says the state itself, or its English word. */
const ourWord = (h, state, said, lamp) => (lang(h) !== "en" && Object.hasOwn(SHARED, state) && [state, SHARED[state]].some((w) => plainWord(w) === plainWord(said)) ? (lamp && (state === "on" || state === "off") ? lampWord(h, state === "on") : t(h, SHARED[state])) : said);
const UPDATE = { on: "Update available", off: "Up to date" };
const words = (h, e) => {
  if (dom(e) === "update" && Object.hasOwn(UPDATE, st(h, e))) return t(h, UPDATE[st(h, e)]);
  const s = h.states[e], own = !Object.hasOwn(SHARED, s.state) && cardWord(h, s); if (own) return own; let w = s.state; try { w = (h.formatEntityState && h.formatEntityState(s)) || w; } catch (err) { /* the state itself */ }
  return lang(h) !== "en" && /^(vacuum|lawn_mower)$/.test(dom(e)) && Object.hasOwn(ROBOT, s.state) && w === "Returning to dock" ? t(h, ROBOT[s.state]) : ourWord(h, s.state, w, dom(e) === "light");
};
const silent = (h) => ({ value: t(h, "Not responding"), dead: true });

// The setting's own word for a state that means all is well. No answer is never that.
function calmWord(h, x) {
  const c = x.calm; if (!c || typeof c !== "object" || dead(h, x.entity)) return ""; const is = new Set([st(h, x.entity), words(h, x.entity)].map((s) => String(s).trim().toLowerCase()));
  for (const [k, v] of Object.entries(c)) if (typeof v === "string" && v.trim() && is.has(k.trim().toLowerCase())) return v.trim(); return "";
}
// What happened, in words people use: buttons, doorbells, cameras, smoke alarms and the backup, by the names Home Assistant's integrations send ("press_release").
// Its own words follow the user's profile there, and are missing in many languages.
const PRESSED = "pressed", TWICE = "pressed twice", HELD = "held down", TOLD = { single: PRESSED, press: PRESSED, pressed: PRESSED, press_release: PRESSED, short_release: PRESSED, initial_press: PRESSED, single_press: PRESSED, double: TWICE, double_press: TWICE, triple: "pressed three times", quadruple: "pressed four times", many: "pressed many times",
  hold: HELD, hold_release: HELD, long: HELD, long_press: HELD, long_release: HELD, long_press_release: HELD, hold_press: HELD, long_press_start: HELD, long_press_end: HELD, double_click: TWICE, double_short_release: TWICE, multi_press_1: PRESSED, multi_press_2: TWICE, multi_press_3: "pressed three times", triple_press: "pressed three times", click: PRESSED, button_press: PRESSED, short_press_release: PRESSED, press_start: PRESSED, release: "released", brightness_stop: "released", ring: "rang", on: "pressed On", off: "pressed Off", brightness_move_up: "brighter", brightness_move_down: "dimmer",
  motion: "motion seen", camera_motion: "motion seen", person: "someone was seen", human: "someone was seen", camera_person: "someone was seen", sound: "a sound was heard", camera_sound: "a sound was heard", package: "a parcel was seen", package_detected: "a parcel was seen", vehicle: "a vehicle was seen", vehicle_detected: "a vehicle was seen", pet: "an animal was seen", animal: "an animal was seen",
  smoke: "smoke detected", co: "carbon monoxide detected", glass_break: "breaking glass was heard", battery_low: "the battery is low", tamper: "someone has tampered with it", entry_opened: "opened", entry_closed: "closed", triggered: "triggered" };
// The backup's event. The words are its own, since "completed" can mean other things in other integrations.
const BACKUP = { completed: "the backup is done", in_progress: "the backup is running", failed: "the backup failed" };
const isBackup = (h, e) => { if (dom(e) !== "event") return false; const l = ((h.states[e] || {}).attributes || {}).event_types; return ((h.entities || {})[e] || {}).platform === "backup" || (Array.isArray(l) && Object.keys(BACKUP).every((k) => l.includes(k))); };
/** The last backup failed: something to do, until one has been made. */
const backupFailed = (h, e) => isBackup(h, e) && !dead(h, e) && h.states[e].attributes.event_type === "failed";
function happened(h, e) {
  const s = h.states[e], k = s.attributes.event_type; if (typeof k !== "string" || !k) return ""; if (isBackup(h, e) && Object.hasOwn(BACKUP, k)) return t(h, BACKUP[k]); if (Object.hasOwn(TOLD, k)) return t(h, TOLD[k]);
  let w = k; try { w = (h.formatEntityAttributeValue && h.formatEntityAttributeValue(s, "event_type")) || k; } catch (err) { /* the word itself */ } const own = ourWord(h, k, w); return own === w ? String(w).replace(/_/g, " ") : own.toLowerCase();
}
const clocked = (h, e) => dom(e) === "event" || cls(h, e) === "timestamp";
/** When it last happened (ms). 0: not yet, or it does not say. */
const eventAt = (h, e) => Date.parse(clocked(h, e) ? st(h, e) : dead(h, e) ? "" : h.states[e].last_changed) || 0;
/** An event that has not happened is not silent: only "unavailable" is no answer. */
const told = (h, e, at, now) => { if (!at) return t(h, st(h, e) === "unavailable" ? "Not responding" : "None yet"); const w = dom(e) === "event" ? happened(h, e) : clocked(h, e) ? "" : words(h, e); return clock(h, at, now) + (w ? ", " + w : ""); };

/** One entity in words: the number, the temperature, the time, or Home Assistant's own word for the state. */
export function plain(h, x, now = Date.now()) {
  const e = x.entity, d = dom(e), v = Number(st(h, e)); if (dead(h, e)) return t(h, "Not responding"); const fine = calmWord(h, x); if (fine) return fine;
  if (/^(climate|water_heater|weather)$/.test(d) || cls(h, e) === "temperature") { const T = temperature(h, x); return T === "–" ? words(h, e) : T; }
  if (backupFailed(h, e)) return told(h, e, eventAt(h, e), now);
  if (d === "event" || cls(h, e) === "timestamp") { const at = Date.parse(st(h, e)); return Number.isFinite(at) ? clock(h, at, now) : words(h, e); }
  if (/^(sensor|number|input_number)$/.test(d) && st(h, e) !== "" && Number.isFinite(v)) return number(h, e, Math.abs(v) < 10 ? 1 : 0);
  return words(h, e);
}
/** Nobody answers: that is all there is to say. Some do: what they say, and how many are missing. */
const answered = (h, l, say, count = true) => {
  const live = l.filter((x) => !dead(h, x.entity)), n = l.length - live.length; if (!live.length) return silent(h);
  const r = say(live); return n && count ? { ...r, ok: false, value: `${r.value}, ${t(h, "{n} not responding", { n })}` } : r;
};
const BUSY = new Set(["cleaning", "mowing", "returning"]);
const machine = (order) => (h, l) => answered(h, l, (live) => {
  const at = (x) => { const i = order.indexOf(st(h, x.entity)); return i < 0 ? order.length : i; }, x = [...live].sort((a, b) => at(a) - at(b))[0];
  return { value: words(h, x.entity), alert: st(h, x.entity) === "error", lit: BUSY.has(st(h, x.entity)) };
});
const timeOf = (h, x, now) => { const r = timeLeft(h, x.entity, now); return leftText(h, steady(r, (r && r.device) || x.entity, now)); };   // "25 min left, done 18:40", or ""
const CLOSED = new Set(["off", "closed"]), RUNS = new Set(["on", "run", "running", "in_use"]);
const loose = (h, x) => (isAlarm(h, x.entity) ? alarming(h, x.entity) : isLock(h, x.entity) ? lockState(h, x.entity) !== "locked" : !CLOSED.has(st(h, x.entity)));
const ONOFF = new Set(["light", "switch", "input_boolean", "fan", "humidifier", "siren", "update"]);   // where "on" says that something is on, or that there is something to see
const notYet = (h) => ({ value: t(h, "Starting …"), dead: true });   // while Home Assistant is starting nothing is promised, and nothing is called silent
const nextBin = (h, l, now) => l.map((x) => { const a = (h.states[x.entity] || {}).attributes || {}, at = a.start_time ? homeTime(h, a.start_time) : NaN; return { x, at, name: a.message || nameOf(h, x) }; }).filter((b) => !dead(h, b.x.entity) && Number.isFinite(b.at) && daysUntil(b.at, now) >= 0).sort((a, b) => a.at - b.at)[0];

// find(h, c, x): the entities this home has for it. say(h, entities, now): how it is right now.
export const KINDS = {
  // The alarms belong here also when the setting only names locks and doors: a silent one is not "Locked and closed".
  security: { icon: "read", name: "Security", find: (h, c, x) => { const w = watched(h, c, x.indoor, true); return [...w.locks, ...w.openings]; }, also: (h) => watched(h, {}).alarms.map((entity) => ({ entity })),
    say(h, l) {
      const live = l.filter((x) => !dead(h, x.entity)), bad = live.filter((x) => loose(h, x)), rings = bad.filter((x) => isAlarm(h, x.entity)), of = (is) => l.filter((x) => is(h, x.entity)).length, locks = of(isLock), alarms = of(isAlarm), doors = l.length - locks - alarms;
      if (!rings.length && starting(h)) return notYet(h);
      const quiet = quietOf(h, l).length; if (!live.length) return { ...silent(h), alert: true };
      const un = bad.filter((x) => isLock(h, x.entity)).length, open = bad.length - un - rings.length;
      const parts = [rings.length && t(h, "Alarm: {a}", { a: rings.map((x) => nameOf(h, x)).join(", ") }), un && t(h, "{n} unlocked", { n: un }), open && t(h, "{n} open", { n: open }), quiet && t(h, "{n} not responding", { n: quiet })].filter(Boolean);
      return parts.length ? { value: parts.join(", "), alert: true } : { value: t(h, locks && doors ? "Locked and closed" : locks ? "Locked" : doors ? "All closed" : "No alarm"), ok: true };
    }, first: (h, x) => quietOf(h, [x]).length > 0 || loose(h, x) },
  cameras: { icon: "camera", name: "Cameras", domain: "camera", say: (h, l) => answered(h, l, (live) => ({ value: t(h, "{n} live", { n: live.length }) })) },
  cleaning: { icon: "robot", name: "House cleaning", domain: "vacuum", say: machine(["error", "cleaning", "returning", "paused", "idle"]) },
  air: { icon: "wind", name: "Air", find: (h) => own(h, (e) => dom(e) === "sensor" && cls(h, e) === "pm25"),
    say: (h, l) => answered(h, l, (live) => { const x = [...live].sort((a, b) => Number(st(h, b.entity)) - Number(st(h, a.entity)))[0], v = Number(st(h, x.entity)), unit = h.states[x.entity].attributes.unit_of_measurement || "";
      const known = cls(h, x.entity) === "pm25" && /^[µμ]g\/m³$/.test(unit) && Number.isFinite(v), ok = known && v <= GOOD_AIR; return { value: ok ? t(h, "The air is good") : plain(h, x), ok, lit: known && !ok }; }) },
  events: { icon: "clock", name: "Events", find: (h) => own(h, (e) => dom(e) === "event" && cls(h, e) !== "button"),
    say(h, l, now) { if (l.every((x) => st(h, x.entity) === "unavailable")) return silent(h); const bad = l.find((x) => backupFailed(h, x.entity)); if (bad) return { value: t(h, "The backup failed {k}", { k: clock(h, eventAt(h, bad.entity), now) }), alert: true }; const at = Math.max(...l.map((x) => eventAt(h, x.entity))); return { value: at ? t(h, "Latest {k}", { k: clock(h, at, now) }) : t(h, "None yet") }; },
    // The latest first, then what has not happened yet, and last what does not answer.
    list: (h, l, now) => l.map((x) => ({ x, at: eventAt(h, x.entity), gone: st(h, x.entity) === "unavailable" })).sort((a, b) => a.gone - b.gone || b.at - a.at).map(({ x, at }) => ({ ...x, said: told(h, x.entity, at, now) })), first: (h, x) => backupFailed(h, x.entity) },
  todo: { icon: "tasks", name: "To do", find: (h, c) => [...entries(c.chores), ...own(h, (e) => dom(e) === "todo" && !/^(shopping_list|bring|ourgroceries)$/.test(((h.entities || {})[e] || {}).platform || ""))],
    say: (h, l) => answered(h, l, (live) => { const n = live.reduce((a, x) => a + (dom(x.entity) === "todo" ? Number(st(h, x.entity)) || 0 : (x.state ? st(h, x.entity) === x.state : st(h, x.entity) === "on") ? 1 : 0), 0); return { value: n ? t(h, "{n} to do", { n }) : t(h, "Nothing right now"), lit: n > 0 }; }) },
  appliances: { icon: "laundry", name: "Appliances", find: (h) => own(h, (e) => dom(e) === "sensor" && cls(h, e) === "enum" && [].concat(h.states[e].attributes.options || []).some((o) => o === "run" || o === "in_use")),
    say: (h, l, now) => answered(h, l, (live) => { const on = live.filter((x) => RUNS.has(st(h, x.entity))); return { value: on.length > 1 ? t(h, "{n} running", { n: on.length }) : on.length ? [t(h, "Running: {a}", { a: nameOf(h, on[0]) }), timeOf(h, on[0], now)].filter(Boolean).join(", ") : t(h, "Nothing running"), lit: on.length > 0 }; }),
    list: (h, l, now) => l.map((x) => { const said = timeOf(h, x, now); return said ? { ...x, said: `${plain(h, x, now)}, ${said}` } : x; }) },
  music: { icon: "music", name: "Music", find: (h, c) => (entries(c.media).length ? entries(c.media) : own(h, (e) => dom(e) === "media_player" && cls(h, e) !== "tv")),
    say: (h, l) => answered(h, l, () => { const p = player(h, { media: l }); return { value: p && p.playing ? t(h, "Playing: {a}", { a: p.room }) : t(h, "Nothing is playing"), lit: !!(p && p.playing) }; }, false) },   // a speaker without power says nothing, and plays nothing
  parcels: { icon: "parcel", name: "Parcels", find: (h, c) => entries(c.parcels).slice(0, 1), say: (h, l) => answered(h, l, ([x]) => { const n = Number(st(h, x.entity)); return { value: n > 0 ? t(h, "{n} on the way", { n }) : n === 0 ? t(h, "None on the way") : words(h, x.entity), lit: n > 0 }; }) },
  bins: { icon: "bin", name: "Bins", find: (h, c) => entries(c.bins),
    say(h, l, now) { if (l.every((x) => dead(h, x.entity))) return silent(h); const b = nextBin(h, l, now); if (!b) return { value: t(h, "None planned") };
      const soon = bins(h, { bins: b.x }, now)[0]; return { value: `${b.name} ${soon ? soon.value.toLowerCase() : dateText(h, b.at, { day: "numeric", month: "short" })}`, lit: daysUntil(b.at, now) < 2 }; } },
  car: { icon: "car", name: "Car", find: (h, c) => entries(c.car), say: (h, l) => answered(h, l, ([x]) => ({ value: t(h, "{v} left", { v: number(h, x.entity) }) })) },
  outdoor: { icon: "sun", name: "Outdoor lighting", go: "lighting", find: (h, c, x) => [...outdoorLamps(h, [], { chosen: c.outdoor, drawn: x.drawn })].map((entity) => ({ entity })),
    say: (h, l) => { const on = l.some((x) => isOn(h.states[x.entity])); return answered(h, l, () => ({ value: t(h, on ? "Lit" : "Off (light)"), lit: on }), !on); } },
  bath: { icon: "spa", name: "Hot tub", find: (h) => own(h, (e) => dom(e) === "climate" && /^(balboa|gecko|smarttub|bestway)$/.test(((h.entities || {})[e] || {}).platform || "")), say: (h, l, now) => answered(h, l, ([x]) => ({ value: plain(h, x, now), lit: h.states[x.entity].attributes.hvac_action === "heating" })) },
  plants: { icon: "plantItem", name: "Plants", domain: "plant", say: (h, l) => answered(h, l, (live) => { const n = live.filter((x) => !/^(ok|off)$/.test(st(h, x.entity))).length; return n ? { value: t(h, "{n} to look after", { n }), alert: true } : { value: t(h, "All are fine"), ok: true }; }) },
  garden: { icon: "tree", name: "Garden", domain: "lawn_mower", say: machine(["error", "mowing", "returning", "paused"]) },
  // Its own page, from every device in the home: entities in the setting would only hide some.
  care: { icon: "care", name: "Care", whole: true, find: (h, c, x) => x.things(),
    say(h, l, now) { const n = careCount(h, l, now); return n.wait ? notYet(h) : n.count ? { value: t(h, "{n} to do", { n: n.count }), alert: n.urgent, lit: !n.urgent } : { value: t(h, "Nothing right now"), ok: true }; } },
  // Leads to a page of its own (dashboard-energy.js). Without the setting the row has no number: the page finds the meter, or says that there is none.
  power: { icon: "lightning", name: "Electricity", find: (h, c) => { const l = entries((c.energy || {}).power); return l.length ? l : own(h, (e) => dom(e) === "sensor" && /^(power|energy)$/.test(cls(h, e) || "")).slice(0, 1).map((x) => ({ ...x, unsaid: true })); }, say: (h, l, now) => (l[0].unsaid ? { value: "" } : answered(h, l, ([x]) => ({ value: plain(h, x, now) }))) },
  // The same devices and the same count as in Care. A sensor in the setting that counts by itself is only read in a home without devices: two numbers for one thing help nobody.
  devices: { icon: "wifi", name: "Devices", whole: true, find: (h, c, x) => { const l = x.things(); return l.some((d) => (h.devices || {})[d.id]) ? l : entries(c.silent); },
    say(h, l, now) {
      if (starting(h)) return notYet(h); const one = l.find((x) => !x.all); if (one && dead(h, one.entity)) return silent(h); const c = one ? null : careCount(h, l, now), n = one ? Number(st(h, one.entity)) || 0 : c.silent.length;
      return { value: n ? t(h, "{n} not responding", { n }) : c && c.long.length ? t(h, "{n} gone for a long time", { n: c.long.length }) : t(h, "All are responding"), ok: !n && !(c && c.long.length) };   // the silent ones are counted in Care, and coloured there
    }, list(h, l, now) { if (l.some((x) => !x.all)) return l; const c = careCount(h, l, now); return [...c.silent.map((r) => ({ ...r, said: t(h, "Not responding") })), ...c.long.map((r) => ({ ...r, said: t(h, "Gone for a long time") }))]; } },
  lights: { icon: "lightBulb", name: "Lights", say: (h, l) => { const n = l.filter((x) => isOn(h.states[x.entity])).length; return answered(h, l, () => ({ value: n ? t(h, "{n} lit", { n }) : t(h, "All off"), lit: n > 0 }), !n); } },
  plain: { icon: "info", name: "", say: (h, l, now) => (l.every((x) => dead(h, x.entity)) ? silent(h) : { value: (l.every((x) => calmWord(h, x)) ? [...new Set(l.map((x) => calmWord(h, x)))] : l.slice(0, 3).map((x) => plain(h, x, now))).join(", "), ok: l.every((x) => calmWord(h, x)), lit: l.some((x) => ONOFF.has(dom(x.entity)) && isOn(h.states[x.entity]) && !calmWord(h, x)), ...(l.some((x) => backupFailed(h, x.entity)) ? { alert: true, ok: false, lit: false } : {}) }) },
};
const own = (h, is) => Object.keys(h.states).filter((e) => { const r = (h.entities || {})[e] || {}; return is(e) && !r.hidden && !r.entity_category; }).map((entity) => ({ entity }));
export function kindFor(h, l) {
  const e = l[0].entity, d = dom(e), all = (f) => l.every((x) => f(x.entity));
  if (all((x) => isLock(h, x) || isAlarm(h, x) || (dom(x) === "binary_sensor" && OPENING.has(cls(h, x))) || (dom(x) === "cover" && /^(garage|door|gate|window)$/.test(cls(h, x) || "")))) return "security";
  if (!all((x) => dom(x) === d)) return "plain";
  if (d === "sensor" && all((x) => cls(h, x) === "pm25")) return "air"; if (d === "sensor" && l.length === 1 && cls(h, e) === "power") return "power";
  if (d === "calendar") return h.states[e] && !h.states[e].attributes.start_time ? "plain" : "bins";
  return { light: "lights", camera: "cameras", vacuum: "cleaning", lawn_mower: "garden", media_player: "music", plant: "plants", todo: "todo", event: "events" }[d] || "plain";
}

export const DERIVED = [["In the house", ["security", "cameras", "cleaning", "air", "events"]], ["Everyday", ["todo", "appliances", "music", "parcels", "bins"]], ["Outside", ["car", "outdoor", "bath", "plants", "garden"]], ["Technology", ["care", "power", "devices"]]];
/** x: { indoor: doors inside the house, drawn: lamps in the picture of the plot }. A row leads to a path or a tab, or shows its entities; one that does neither is left out. */
export function groupsOf(h, c = {}, at = {}) {
  let things = null; const x = { ...at, things: () => (things ||= careThings(h, c)) };   // Care and Devices share the list
  const find = (k) => { const K = KINDS[k]; return K.find ? K.find(h, c, x) : K.domain ? own(h, (e) => dom(e) === K.domain) : []; };
  const make = (r) => {
    const list = entries(r.entity).map((x) => (r.calm ? { calm: r.calm, ...x } : x)), said = typeof r.state === "string" && Object.hasOwn(KINDS, r.state) ? r.state : "", kind = said || (list.length ? kindFor(h, list) : ""), K = KINDS[kind] || {}, all = K.whole ? find(said) : [], ents = all.length || said === "care" ? all : list.length ? [...list] : said ? find(said) : [];
    if (said && K.also) { const has = new Set(ents.map((x) => x.entity)); ents.push(...K.also(h).filter((x) => !has.has(x.entity))); }
    const text = (s) => (typeof s === "string" ? s.trim() : ""), phone = text(r.phone_path), path = text(r.path) || (ents.length ? "" : phone), name = r.name || (K.name ? t(h, K.name) : list.length ? nameOf(h, list[0]) : "");
    return name && (path || ents.length) ? { name: String(name), icon: drawn(r.icon) ? r.icon : K.icon || "info", path: path || (K.go && !list.length ? "#" + K.go : ""), ...(phone ? { phone } : {}), kind: ents.length ? kind : "", ents } : null;
  };
  const groups = Array.isArray(c.groups) && c.groups.length ? c.groups.filter((g) => g && typeof g === "object").map((g) => ({ title: String(g.title || ""), rows: (Array.isArray(g.rows) ? g.rows : []).filter((r) => r && typeof r === "object").map(make) }))
    : DERIVED.map(([title, kinds]) => ({ title: t(h, title), rows: [...kinds.map((state) => make({ state })), title === "Technology" && c.view3d ? make({ name: t(h, "The house in 3D"), icon: "layer", path: c.view3d }) : null] }));
  return groups.map((g) => ({ ...g, rows: g.rows.filter(Boolean) })).filter((g) => g.rows.length);
}
/** { value, alert, lit, ok, dead }: the colours of the dashboard, at most one of alert, lit and ok. Never throws: what cannot be read has not answered. */
export function stateOf(h, r, now = Date.now()) {
  if (!r.kind) return { value: r.value || "" };
  try { return KINDS[r.kind].say(h, r.ents, now); } catch (e) { console.error("windowlit dashboard:", r.name, e); return silent(h); }
}
/** Where a row leads: a tab, or a view. A path without a slash is a view in the dashboard we are in. */
export function target(path, here = location.pathname) {
  if (path.startsWith("#")) { const id = path.slice(1); return { tab: TABS.some((x) => x[0] === id) ? id : "home" }; }
  return { url: "/" + (path.startsWith("/") ? path : (here.split("/")[1] || "") + "/" + path).replace(/^\/+/, "") };
}

const line = (key, name, ik, s, extra = "", mark = false) => `<li><button type="button" class="r" ${key}${extra}>${ik ? (ik.includes(":") ? `<ha-icon icon="${esc(ik)}" aria-hidden="true"></ha-icon>` : pic(ik, s.lit && !s.alert ? "lit" : "")) : ""}<span class="n">${esc(name)}</span>${s.value ? ` <span class="v${s.alert ? (mark ? " mark" : " alert") : s.ok && mark ? " fine" : ""}">${s.alert && mark ? icon("warning") : s.ok && mark ? icon("trestle") : ""}${mark ? `<span>${phrases(s.value)}</span>` : phrases(s.value)}</span>` : ""}${icon("pil-h", { cls: "go" })}</button></li>`;
const shown = (h, r, now) => { const K = KINDS[r.kind] || {}, l = K.list ? K.list(h, r.ents, now) : r.ents; return K.first ? [...l].sort((a, b) => K.first(h, b) - K.first(h, a)) : l; };
/** The groups in the order they are shown: those with a row that needs someone first, else as they are written. */
export const orderOf = (h, groups, now = Date.now()) => { const need = groups.map((g) => g.rows.some((r) => stateOf(h, r, now).alert)); return groups.map((g, i) => i).sort((a, b) => need[b] - need[a] || a - b); };
/** order: from orderOf(), by title, so that it holds when a group comes or goes. */
/** A long group is one line that opens. A row in it that needs someone is shown all the same. */
export const LONG = 8;
export function moreHtml(h, groups, lost = 0, now = Date.now(), order = groups.map((g) => g.title), open = null) {
  const says = (r) => { const s = stateOf(h, r, now); return lost ? { ...s, ok: false, lit: false } : s; };   // without contact it is only what was last known: no check mark, and no lamp is said to be lit
  const place = (i) => { const n = order.indexOf(groups[i].title); return n < 0 ? order.length : n; };
  const off = lost ? ' aria-disabled="true"' : "";
  return `<div class="top"><h1>${esc(menuWord(h, "More"))}</h1><p role="status">${lost ? esc(t(h, "No connection. Last known {k}", { k: clock(h, lost, now) })) : ""}</p></div>${groups.length ? `<div class="groups">${groups.map((g, i) => i).sort((a, b) => place(a) - place(b) || a - b).map((i) => [groups[i], i]).map(([g, i]) => { const fold = !!open && !!g.title && g.rows.length > LONG, out = !fold || open.has(g.title), rows = g.rows.map((r, j) => (out || stateOf(h, r, now).alert ? line(`data-r="${i}.${j}"`, r.name, r.icon, says(r), (r.path || r.kind === "care" || r.kind === "power" || r.ents.length < 2 ? "" : ' aria-haspopup="dialog"') + off, true) : "")).join("");
    return `<section>${fold ? foldHtml(g.title, t(h, "{n} rows", { n: g.rows.length }), out, g.title) : g.title ? `<h2>${esc(g.title)}</h2>` : ""}${rows ? `<ul class="card">${rows}</ul>` : ""}</section>`; }).join("")}</div>`
    : `<p class="wait">${esc(t(h, "There is nothing to show here yet."))}</p>`}`;
}
export function listHtml(h, r, lost = 0, now = Date.now()) {
  const l = shown(h, r, now), K = KINDS[r.kind] || {}, name = labels(h, l);
  return `<div class="h"><h2 id="mer-list">${esc(r.name)}</h2><button type="button" class="round fill" data-close aria-label="${esc(t(h, "Close"))}">${icon("x")}</button></div><ul>${l.map((x) => line(`data-e="${esc(x.entity)}"`, name.get(x.entity), "", { value: x.said || plain(h, x, now), alert: !!(K.first && K.first(h, x)) }, lost ? ' aria-disabled="true"' : "")).join("")}</ul>${l.length ? "" : `<p class="wait">${esc(t(h, "All are responding"))}</p>`}`;
}

/** The home's own pages. An icon is one of Home Assistant's ("mdi:sofa") or one of ours. In guest and babysitter mode only those an administrator has let through: nobody knows what such a card shows. */
export function pagesOf(h, c, hides = "") {
  if (!Array.isArray(c.pages)) return []; const text = (v) => (typeof v === "string" ? v.trim() : "");
  return c.pages.map((p, i) => ({ p, i })).filter(({ p }) => p && typeof p === "object" && (!hides || p.guests === true)).map(({ p, i }) => ({ name: text(p.name) || t(h, "Page {n}", { n: i + 1 }), icon: drawn(p.icon) || /^[\w-]+:[\w-]+$/.test(text(p.icon)) ? text(p.icon) : "monitoring", path: "", kind: "", ents: [], cards: Array.isArray(p.cards) ? p.cards : [] }));
}
const pagesGroup = (h, card) => { const rows = pagesOf(h, card.config, card.hides); return rows.length ? [{ title: t(h, "Your own pages"), rows }] : []; };
/** The last group, also below rows of the home's own: what is chosen for the screen itself (dashboard-settings.js). */
/** Home Assistant's own box for its assistant, where one can also speak. Not for guests: they get no such group. */
const askRow = (h, card) => (canAsk(h, card.hides) ? [{ name: t(h, "Ask Home Assistant"), icon: "ask", path: "", kind: "", ents: [], ask: true }] : []);
const ASK = { action: "tap", config: { tap_action: { action: "assist", pipeline_id: "preferred", start_listening: false } } };   // the microphone is opened by the one who wants to speak
const screenGroup = (h, card) => ({ title: t(h, "This screen"), rows: [...askRow(h, card), { name: t(h, "Settings"), icon: "settings", path: "", kind: "", ents: [], settings: true, get value() { return t(h, THEMES[lookFor(card.config)].name); } }] });

// Where the list was when a row led away, so that Back returns to the same row. It outlives the card: Home Assistant may build a new one.
let left = null;
export class MoreView {
  constructor(card) {
    this.card = card; this.el = document.createElement("div"); this.el.className = "mer-v"; this.el.innerHTML = '<div class="mer"><div class="all"></div><section class="care" aria-labelledby="mer-care" hidden></section><section class="elv" aria-labelledby="mer-power" hidden></section><section class="inst" aria-labelledby="mer-settings" hidden></section><section class="pages" aria-labelledby="mer-pages" hidden></section><dialog aria-labelledby="mer-list"></dialog></div>';
    this.box = this.el.querySelector(".all"); this.list = this.el.querySelector("dialog"); this.at = -Infinity; this.x = {}; this.order = null; this.out = new Set();
    this.care = new CarePage(card, this.el.querySelector(".care"), () => this.closed(this.care));
    for (const [k, c] of [["power", ".elv"], ["settings", ".inst"], ["pages", ".pages"]]) this[k] = { open: false, el: this.el.querySelector(c), close() {} };   // fetched when they are opened
    // The rows are reused, so one can become another while a finger is on it: such a press is not meant for what stands there now.
    const key = (ev) => { const b = ev.target.closest("button"); return b ? [b.dataset.r, b.dataset.e, b.dataset.c, b.dataset.fold].join() : ""; }; this.el.addEventListener("pointerdown", (ev) => { this.down = key(ev); });
    this.el.addEventListener("click", (ev) => { const d = this.down; this.down = null; if (d && ev.detail !== 0 && d !== key(ev)) return; this.click(ev); }); this.list.addEventListener("close", () => { this.open = null; });
  }
  /** What lies open above the rows: the card closes it with Back. */
  get dialog() { return this.care.open ? this.care : this.power.open ? this.power : this.settings.open ? this.settings : this.pages.open ? this.pages : this.list; }
  show() { this.back = !!left && left.from === location.pathname; if (this.away !== false) { this.away = false; this.order = this.back ? left.order : null; this.out = new Set(this.back ? left.out : []); } if (this.html) this.restore(); if (this.card.want === "power") { this.card.want = ""; this.openPower(null); } }   // a card put back on the page is not drawn again until something changes
  hide() { if (this.dialog.open) { this.leaving = true; this.dialog.close(); this.leaving = false; } this.away = true; if (left && left.from === location.pathname) left = null; }
  plan(h, now) {
    const n = Object.keys(h.states).length, drawnNow = this.card.drawn, indoor = this.card.indoor;
    if (n !== this.n || h.entities !== this.reg || h.devices !== this.dev || drawnNow !== this.x.drawn || indoor !== this.x.indoor || now - this.at > PLAN_MS || now < this.at) { Object.assign(this, { n, reg: h.entities, dev: h.devices, at: now }); Object.assign(this.x, { drawn: drawnNow, indoor }); this.groups = this.card.hides ? pagesGroup(h, this.card) : [...groupsOf(h, this.card.config, this.x), ...pagesGroup(h, this.card), screenGroup(h, this.card)]; this.watch(h); }
    return this.groups;
  }
  // What the rows read. Of a device only whether it answers is shown, and that is all that is asked about it.
  watch(h) { this.seen = new Set(); this.whole = new Set(); for (const g of this.groups) for (const r of g.rows) for (const x of r.ents) { if (x.all) this.whole.add(x); else this.seen.add(x.entity); if (x.read) x.read.forEach((e) => this.seen.add(e)); } this.look(h); }
  /** Reads them anew, and says whether any had changed. */
  look(h) {
    let changed = false; const old = this.read || {}, next = {}, one = (e) => { next[e] = h.states[e]; if (old[e] !== next[e]) changed = true; };
    for (const e of this.seen) { one(e); const l = next[e] && next[e].attributes.entity_id; if (Array.isArray(l)) l.forEach(one); }
    let quiet = 0; for (const x of this.whole) if (quietDevice(h, x)) quiet++; if (quiet !== this.quiet) changed = true;
    this.read = next; this.quiet = quiet; return changed;
  }
  same(h, lost, now) {
    const m = Math.floor(now / 6e4), due = !this.groups || this.open || lost !== this.lost || m !== this.minute || h.entities !== this.reg || h.devices !== this.dev || this.card.drawn !== this.x.drawn || this.card.indoor !== this.x.indoor || h.formatEntityState !== this.words || h.config !== this.conf || now - this.at > PLAN_MS || now < this.at;
    Object.assign(this, { minute: m, lost, words: h.formatEntityState, conf: h.config }); return !due && Object.keys(h.states).length === this.n && !this.look(h);
  }
  draw(full, lost, force = true) {
    const gone = this.card.gone, h = gone && Object.keys(gone).length ? Object.assign(Object.create(full), { states: { ...gone, ...full.states } }) : full;   // a lock that has disappeared has not answered
    if (this.pages.open) this.pages.draw(full, lost);   // its cards may read anything in the home
    const now = Date.now(); if (this.same(h, lost, now) && !force) return; if (force) this.at = -Infinity; const groups = this.plan(h, now); if (!lost) this.care.ask(h, this.things(), now); this.order ||= orderOf(h, groups, now).map((i) => groups[i].title);
    if (this.care.open) { const x = this.care.html(h, this.things(), lost, now); if (x !== this.cared) { this.cared = x; morph(this.care.el, x); } }
    if (this.power.open) this.power.draw(h, lost, now); if (this.settings.open) this.settings.draw(h, lost, now);
    const html = moreHtml(h, groups, lost, now, this.order, this.out); if (html !== this.html) { this.html = html; morph(this.box, html); }
    if (this.open) { const x = listHtml(h, this.open, lost, now); if (x !== this.listed) { this.listed = x; morph(this.list, x); } }
    this.restore();
  }
  restore() {
    if (!this.back || !left) return; this.back = false; const b = this.box.querySelector(`[data-r="${left.row}"]`), m = this.el.parentElement; if (m) m.scrollTop = left.top; if (b) b.focus({ preventScroll: true }); left = null;
  }
  click(ev) {
    if (ev.target === this.list) return this.list.close(); if (this.pages.open) return void (this.pages.top.contains(ev.target) && ev.target.closest("[data-back]") && this.pages.close());   // a press in a card is the card's own
    const b = ev.target.closest("button"), h = this.card.hass; if (!b) return; if (b.dataset.close !== undefined || b.dataset.back !== undefined) return this.dialog.close(); if (this.settings.open) return;   // its page hears its own
    if (b.dataset.fold !== undefined) { if (!this.out.delete(b.dataset.fold)) this.out.add(b.dataset.fold); return this.card.redraw(); }
    if (b.dataset.long !== undefined) return this.care.fold(); if (b.dataset.again !== undefined) return this.power.again();
    if (this.card.lost) { if (this.list.open) this.list.close(); return this.card.say(t(h, "No connection to Home Assistant")); }
    if (b.dataset.c) return this.card.more(b.dataset.e); if (b.dataset.e) { this.list.close(); return this.card.more(b.dataset.e); }   // Home Assistant's own box would open behind this one
    const [i, j] = b.dataset.r.split("."), r = this.groups[i] && this.groups[i].rows[j]; if (!r) return;
    if (r.ask) return void this.card.dispatchEvent(new CustomEvent("hass-action", { bubbles: true, composed: true, detail: ASK }));
    if (r.settings) return this.openSettings(b.dataset.r); if (r.cards) return this.openOwn(r, b.dataset.r);
    const path = (this.card.narrow && r.phone) || r.path; if (path) return this.go(path, b.dataset.r);
    if (r.kind === "care") return this.openPage(this.care, b.dataset.r); if (r.kind === "power") return this.openPower(b.dataset.r);
    if (r.ents.length === 1 && !r.ents[0].all) return this.card.more(r.ents[0].entity);
    this.open = r; this.listed = listHtml(h, r); morph(this.list, this.listed); this.list.showModal(); this.list.scrollTop = 0;
  }
  things() { for (const g of this.groups) for (const r of g.rows) if (r.kind === "care" || (r.kind === "devices" && r.ents[0].all)) return r.ents; return []; }
  openPower(row) { this.openLate("power", () => import("./dashboard-energy.js"), (m, ...a) => new m.EnergyPage(...a), row); }
  openSettings(row) { this.openLate("settings", () => import("./dashboard-settings.js"), (m, ...a) => new m.SettingsPage(...a), row); }
  openOwn(page, row) { this.chosen = page; this.openLate("pages", () => import("./dashboard-pages.js"), (m, ...a) => new m.OwnPages(...a, () => this.chosen), row); }
  /** A page that is fetched the first time. A press on something else meanwhile takes its place. */
  openLate(k, load, make, row) {
    if (this[k].draw) return this.openPage(this[k], row); const turn = (this.turn = (this.turn || 0) + 1);
    load().then((m) => {
      if (!this[k].draw) { const st = document.createElement("style"); st.textContent = [m.CSS, m.PAGE_CSS].join(""); this.el.prepend(st); this[k] = make(m, this.card, this[k].el, () => this.closed(this[k])); }
      if (turn === this.turn && !this.away && !this.dialog.open) this.openPage(this[k], row);
    }).catch((e) => { console.error("windowlit dashboard:", e); if (turn === this.turn) this.card.say(t(this.card.hass, "The view could not be loaded")); });
  }
  /** A page in place of the rows. row: the one that led there; null when it was opened from Home. */
  openPage(page, row) {
    const m = this.el.parentElement; this.from = { row, top: m ? m.scrollTop : 0 }; page.show(); this.cared = ""; this.box.hidden = true; page.el.hidden = false; this.card.redraw();
    if (m) m.scrollTop = 0; page.el.querySelector("[data-back]")?.focus({ preventScroll: true });
    this.el.dispatchEvent(new CustomEvent("windowlit-sheet", { bubbles: true, composed: true }));   // opened after the press: the card hears of it here, so that Back closes it
  }
  closed(page) {
    this.box.hidden = false; page.el.hidden = true; const f = this.from, m = this.el.parentElement; if (this.leaving || !f) return; if (f.row == null) return this.card.backHome();
    if (m) m.scrollTop = f.top; this.box.querySelector(`[data-r="${f.row}"]`)?.focus({ preventScroll: true });
  }
  go(path, row) {
    const to = target(path); if (to.tab) return this.card.go(to.tab);
    left = { from: location.pathname, row, order: this.order, out: [...this.out], top: this.el.parentElement ? this.el.parentElement.scrollTop : 0 };
    // The address we leave ends in #more, so Back comes back here and not to Home.
    this.card.step(to.url); window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
  }
}
export const open = (card) => new MoreView(card);
