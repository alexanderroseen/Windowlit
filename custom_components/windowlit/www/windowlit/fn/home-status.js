

import { notHouse, summed } from "./house-openings.js";
import { guestOn, robotState } from "./home-state.js";
import { sinceTxt } from "./summary.js";
import { changedAt } from "./restart-time.js";
import { t, itemList, listCard as card } from "./lang.js";
import { WAIT_MS } from "./quiet-sensors.js";

export const DEAD = new Set(["unavailable", "unknown"]);
export const OPENING = new Set(["door", "window", "garage_door", "opening"]);
export const ALARM = new Set(["smoke", "gas", "moisture", "carbon_monoxide", "heat", "safety"]);
export const NOT_PERSON = /mqtt|tablet|platta|surf|kiosk|gast/i;
const NOT_BATTERY = /telefon|phone|iphone|ipad|pixel|galaxy|watch|klocka|surfplatta|tablet/i;

export const dom = (e) => String(e).split(".")[0];
export const nameLabel = (h, e) => { const s = h && h.states[e]; return String((s && s.attributes?.friendly_name) || e.split(".")[1].replace(/_/g, " ")).trim(); };
export const large = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const picked = (a) => a && a.length ? a : null;
const ms = (iso) => Date.parse(iso || 0) || 0;


export const levelIcon = (s, h) => s.level === "info" ? [s.icon, {}] : [s.level === "ok" ? "trestle" : "warning", { label: t(h, s.level === "ok" ? "Good" : s.level === "alarm" ? "Alarm" : "Needs attention") }];


export function homeStatus(h, c = {}, now = Date.now()) {
  const st = (h && h.states) || {};
  const alla = Object.keys(st);

  const pers = (picked(c.persons) || alla.filter((e) => dom(e) === "person" && !NOT_PERSON.test(e + " " + nameLabel(h, e)))).filter((e) => st[e]);
  const atHome = pers.filter((e) => st[e].state === "home"), gone = pers.filter((e) => st[e].state !== "home" && !DEAD.has(st[e].state));
  const laterP = Math.max(0, ...pers.map((e) => changedAt(h, e, now)));
  const home = !atHome.length && guestOn(st, c) ? { level: "info", text: t(h, "Guests at home"), under: "" }
    : !pers.length ? { level: "info", text: t(h, "No person linked"), under: t(h, "add people in Home Assistant") }
    : !atHome.length && gone.length !== pers.length ? { level: "info", text: t(h, "Unknown"), under: "" }
    : !atHome.length ? { level: "info", text: t(h, "Nobody is home"), under: sinceTxt(laterP, now, h) }
    : { level: "info", text: t(h, "{a} are home", { a: itemList(h, atHome.map((e) => nameLabel(h, e))), n: atHome.length }) + (guestOn(st, c) ? t(h, " + guests") : ""), under: [gone.length ? t(h, "{a} are away", { a: itemList(h, gone.map((e) => nameLabel(h, e))), n: gone.length }) : "", sinceTxt(laterP, now, h)].filter(Boolean).join(" · "), people: atHome };

  const hidden = (e) => { const r = (h.entities || {})[e]; return !!r && !!(r.hidden || r.hidden_by); };   // hidden in Home Assistant: not counted, unless it is chosen in the settings
  const other = notHouse(h);   // the car and the freezer have doors too, but they are not the doors of the house
  const read = (picked(c.read) || alla.filter((e) => dom(e) === "lock" && !hidden(e) && !other.has(e))).filter((e) => st[e] && !(c.indoor && c.indoor.has(e)));
  const opening = (picked(c.openings) || alla.filter((e) => !hidden(e) && !other.has(e) && ((dom(e) === "binary_sensor" && OPENING.has(st[e].attributes.device_class)) || (dom(e) === "cover" && ["garage", "door", "gate"].includes(st[e].attributes.device_class))))).filter((e) => st[e] && !(c.indoor && c.indoor.has(e)));
  const unlocked = read.filter((e) => ["unlocked", "open", "jammed"].includes(st[e].state));
  const allOpen = opening.filter((e) => ["on", "open", "opening"].includes(st[e].state)), twice = picked(c.openings) ? new Set() : summed(h, allOpen), openUp = allOpen.filter((e) => !twice.has(e));
  // Silent sensors: some have just gone silent (wait), some are silenced by an administrator (until they answer), the rest are told about by name.
  const total = read.length + opening.length, silents = [...read, ...opening].filter((e) => DEAD.has(st[e].state));
  const hushed = silents.filter((e) => dom(e) !== "lock" && c.quiet && c.quiet.has(h, e)), told = silents.filter((e) => !hushed.includes(e) && !(now - ms(st[e].last_changed) < WAIT_MS)), mute = told.length;
  const error = [...unlocked.map((e) => t(h, st[e].state === "jammed" ? "{a} jammed" : "{a} unlocked", { a: nameLabel(h, e) })), ...openUp.map((e) => t(h, "{a} open", { a: nameLabel(h, e) }))];
  const oldest = Math.min(...[...unlocked, ...openUp].map((e) => changedAt(h, e, now)));   // 0 when one of them has been open since before a restart
  const silent = [mute === 1 ? t(h, "{a} is not responding", { a: nameLabel(h, told[0]) }) : mute ? t(h, "{n} sensors not responding", { n: mute }) : "", hushed.length ? t(h, "{n} silenced", { n: hushed.length }) : ""].filter(Boolean).join(" · ");
  const quietly = { mute, missing: silents.length, told, hushed };   // missing: how many gave no answer, whether they are told about or not
  const safely = !read.length && !opening.length ? { level: "info", text: t(h, "No locks or door sensors"), under: "" }
    : silents.length === total ? { ...quietly, unheard: true, level: "info", text: t(h, "No lock or door sensor is responding"), under: silent }
    : error.length ? { told, hushed, level: "warning", ents: [...unlocked, ...openUp], text: large(card(h, error)), under: [Number.isFinite(oldest) && oldest ? (error.length > 1 ? t(h, "oldest ") : "") + sinceTxt(oldest, now, h) : "", silent].filter(Boolean).join(" · ") }
    : { ...quietly, level: silents.length ? "info" : "ok", text: t(h, silents.length ? (opening.length ? "Nothing is open among those that respond" : "Nothing is unlocked among those that respond") : read.length && opening.length ? "Everything is locked and closed" : read.length ? "Everything is locked" : "Everything is closed"),
      under: [[read.length ? t(h, "{n} locks", { n: read.length }) : "", opening.length ? t(h, "{n} doors and windows", { n: opening.length }) : ""].filter(Boolean).join(", "), silent].filter(Boolean).join(" · ") };

  const alarm = alla.filter((e) => dom(e) === "binary_sensor" && ALARM.has(st[e].attributes.device_class) && st[e].state === "on")
    .concat(alla.filter((e) => dom(e) === "alarm_control_panel" && st[e].state === "triggered"));
  // An alarm that does not answer cannot warn anyone. A restart or a short break is waited out, as for the doors.
  const deaf = alla.filter((e) => ((dom(e) === "binary_sensor" && ALARM.has(st[e].attributes.device_class)) || dom(e) === "alarm_control_panel") && DEAD.has(st[e].state) && !(now - ms(st[e].last_changed) < WAIT_MS));
  const limit = Number(c.battery) || 15;
  // "Nothing needs you" is a promise: at least one alarm or battery has to answer first.
  const watch = alla.filter((e) => (dom(e) === "binary_sensor" && ALARM.has(st[e].attributes.device_class)) || dom(e) === "alarm_control_panel" || (dom(e) === "sensor" && st[e].attributes.device_class === "battery"));
  const batteryCell = alla.filter((e) => dom(e) === "sensor" && st[e].attributes.device_class === "battery" && st[e].attributes.unit_of_measurement === "%"
    && !NOT_BATTERY.test(e + " " + nameLabel(h, e)) && Number.isFinite(parseFloat(st[e].state)) && parseFloat(st[e].state) <= limit)
    .sort((a, b) => parseFloat(st[a].state) - parseFloat(st[b].state));
  const batteryCellName = (e) => nameLabel(h, e).replace(/\s*(batteri|battery)\s*$/i, "");

  const robot = c.noRobot ? null : robotState(st, c), stuck = robot && robot.error ? robot.ent : null;
  // An alarm that cannot warn comes before a flat battery and a robot that is stuck; what stands behind it is kept in `also`, so that nothing hides anything.
  const batteryText = batteryCell.length === 1 ? t(h, "Replace battery: {a}", { a: batteryCellName(batteryCell[0]) }) : t(h, "{n} batteries need replacing", { n: batteryCell.length });
  const unheard = deaf.length > 0 && !watch.every((e) => DEAD.has(st[e].state)), also = [stuck ? t(h, "{a} needs help", { a: nameLabel(h, stuck) }) : "", batteryCell.length ? batteryText : ""].filter(Boolean);
  const need = !alarm.length && unheard ? { mute: deaf.length, level: "warning", minor: !stuck, ents: [...deaf, ...(stuck ? [stuck] : []), ...batteryCell], also, text: deaf.length === 1 ? t(h, "{a} is not responding", { a: nameLabel(h, deaf[0]) }) : t(h, "{n} alarms are not responding", { n: deaf.length }), under: also.join(" · ") }
    : !alarm.length && stuck ? { level: "warning", ent: stuck, ents: [stuck], text: t(h, "{a} needs help", { a: nameLabel(h, stuck) }), under: sinceTxt(changedAt(h, stuck, now), now, h) }
    : alarm.length ? { level: "alarm", ents: alarm, text: t(h, "Alarm: {a}", { a: card(h, alarm.map((e) => nameLabel(h, e))) }), under: sinceTxt(Math.max(...alarm.map((e) => changedAt(h, e, now))), now, h) }
    : batteryCell.length ? { level: "warning", minor: true, which: batteryCell.map(batteryCellName), ents: batteryCell, text: batteryText,
      under: batteryCell.length === 1 ? t(h, "{n} % left", { n: Math.round(parseFloat(st[batteryCell[0]].state)) }) : card(h, batteryCell.map((e) => `${batteryCellName(e)} ${Math.round(parseFloat(st[e].state))} %`)) }
    : !watch.length ? { mute: safely.level === "ok" ? 0 : 1, level: "info", text: t(h, "No alarms or battery sensors"), under: "" }   // mute: the quick card then lists the rows instead of "All calm"
    : watch.every((e) => DEAD.has(st[e].state)) ? { mute: watch.length, level: "info", text: t(h, "No alarm or battery sensor is responding"), under: "" }
    : { level: "ok", text: t(h, "Nothing needs you"), under: t(h, "no alarms, no batteries below {n} %", { n: limit }) };
  return [{ id: "atHome", ask: t(h, "Home"), icon: "crowd", ...home }, { id: "sakert", ask: t(h, "Locks and doors"), icon: "read", ...safely }, { id: "need", ask: t(h, "Needs you"), icon: "notice", ...need, flat: batteryCell.length ? { ents: batteryCell, which: batteryCell.map(batteryCellName), text: batteryText } : null }];
}
