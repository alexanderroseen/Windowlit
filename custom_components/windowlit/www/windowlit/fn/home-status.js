

import { batteryLabel, DEAD, OPENING, ALARM, NOT_PERSON, amiss, dom, flatOnes, hidden as aside, kindOf, nameLabel, large } from "./entity-names.js";
export { DEAD, OPENING, ALARM, NOT_PERSON, dom, nameLabel, large };
import { houseDoors, notHouse, summed } from "./house-openings.js";
import { guestOn, robotState } from "./home-state.js";
import { sinceTxt } from "./summary.js";
import { changedAt } from "./restart-time.js";
import { t, itemList, listCard as card } from "./lang.js";
import { WAIT_MS } from "./quiet-sensors.js";
import { silentWords } from "./silent-words.js";
import { NEWS, NEWS_MANY, openNews } from "./house-news.js";
import { amissList } from "./time-left.js";

const picked = (a) => a && a.length ? a : null;
const ms = (iso) => Date.parse(iso || 0) || 0;


export const levelIcon = (s, h) => s.level === "info" ? [s.icon, {}] : [s.level === "ok" ? "trestle" : "warning", { label: t(h, s.level === "ok" ? "Good" : s.level === "alarm" ? "Alarm" : "Needs attention") }];


export function homeStatus(h, c = {}, now = Date.now()) {
  const st = (h && h.states) || {};
  const alla = Object.keys(st);

  const pers = (picked(c.persons) || alla.filter((e) => dom(e) === "person" && !NOT_PERSON.test(e + " " + nameLabel(h, e)))).filter((e) => st[e]);
  const atHome = pers.filter((e) => st[e].state === "home"), gone = pers.filter((e) => st[e].state !== "home" && !DEAD.has(st[e].state));
  const laterP = Math.max(0, ...pers.map((e) => changedAt(h, e, now)));
  const home = !atHome.length && guestOn(st, c, alla) ? { level: "info", text: t(h, "Guests at home"), under: "" }
    : !pers.length ? { level: "info", text: t(h, "No person linked"), under: t(h, "add people in Home Assistant") }
    : !atHome.length && gone.length !== pers.length ? { level: "info", text: t(h, "Unknown"), under: "" }
    : !atHome.length ? { level: "info", text: t(h, "Nobody is home"), under: sinceTxt(laterP, now, h) }
    : { level: "info", text: t(h, "{a} are home", { a: itemList(h, atHome.map((e) => nameLabel(h, e))), n: atHome.length }) + (guestOn(st, c, alla) ? t(h, " + guests") : ""), under: [gone.length ? t(h, "{a} are away", { a: itemList(h, gone.map((e) => nameLabel(h, e))), n: gone.length }) : "", sinceTxt(laterP, now, h)].filter(Boolean).join(" · "), people: atHome };

  const other = notHouse(h);   // the car and the freezer have doors too, but they are not the doors of the house
  const by = { lock: [], opening: [], alarm: [], siren: [], cold: [], battery: [] }; for (const e of alla) { const k = kindOf(e, st[e]); if (k) by[k].push(e); }
  const doors = houseDoors(h, { indoor: c.indoor, ids: by.lock.concat(by.opening) });   // hidden in Home Assistant: not counted, unless it is chosen in the settings
  const read = (picked(c.read) || doors.locks).filter((e) => !(c.indoor && c.indoor.has(e)));
  const opening = (picked(c.openings) || doors.openings).filter((e) => !(c.indoor && c.indoor.has(e)));
  const unlocked = read.filter((e) => amiss(e, st[e], 0, "lock"));
  const allOpen = opening.filter((e) => amiss(e, st[e], 0, "opening")), twice = picked(c.openings) ? new Set() : summed(h, allOpen), still = allOpen.filter((e) => !twice.has(e)), news = openNews(h, still, { weather: c.weather, now });
  const openUp = [...still].sort((a, b) => (news.get(b) === "rain") - (news.get(a) === "rain")), rained = openUp.filter((e) => news.get(e) === "rain"), newsText = (e) => t(h, NEWS[news.get(e)] || "{a} open", { a: nameLabel(h, e) });
  const inWords = (l) => { const warm = l.filter((e) => news.get(e) === "heat"), many = (k, x) => t(h, NEWS_MANY[k], { n: x.length }); return l === rained ? (l.length > 1 ? [many("rain", l)] : l.map(newsText)) : [...(warm.length > 1 ? [many("heat", warm)] : warm.map(newsText)), ...l.filter((e) => !warm.includes(e)).map(newsText)]; };   // several are their number: it is not said twice that it rains
  // Silent sensors: some have just gone silent (wait), some are silenced by an administrator (until they answer), the rest are told about by name.
  const total = read.length + opening.length, silents = [...read, ...opening].filter((e) => !st[e] || DEAD.has(st[e].state));
  const hushed = silents.filter((e) => dom(e) !== "lock" && c.quiet && c.quiet.has(h, e)), told = silents.filter((e) => !hushed.includes(e) && !(now - ms(st[e]?.last_changed) < WAIT_MS)), mute = told.length;
  const error = [...inWords(rained), ...unlocked.map((e) => t(h, st[e].state === "jammed" ? "{a} jammed" : "{a} unlocked", { a: nameLabel(h, e) })), ...inWords(openUp.filter((e) => !rained.includes(e)))];
  const oldest = Math.min(...[...unlocked, ...openUp].map((e) => changedAt(h, e, now)));   // 0 when one of them has been open since before a restart
  const silent = [silentWords(h, told), hushed.length ? t(h, "{n} silenced", { n: hushed.length }) : ""].filter(Boolean).join(" · ");
  const quietly = { mute, missing: silents.length, told, hushed };   // missing: how many gave no answer, whether they are told about or not
  const safely = !read.length && !opening.length ? { level: "info", text: t(h, "No locks or door sensors"), under: "" }
    : silents.length === total ? { ...quietly, unheard: true, level: "info", text: t(h, "No lock or door sensor is responding"), under: silent }
    : error.length ? { told, hushed, level: "warning", news, ents: [...rained, ...unlocked, ...openUp.filter((e) => !rained.includes(e))], text: large(card(h, error)), under: [Number.isFinite(oldest) && oldest ? (error.length > 1 ? t(h, "oldest ") : "") + sinceTxt(oldest, now, h) : "", silent].filter(Boolean).join(" · ") }
    : { ...quietly, level: silents.length ? "info" : "ok", text: t(h, silents.length ? (opening.length ? "Nothing is open among those that respond" : "Nothing is unlocked among those that respond") : read.length && opening.length ? "Everything is locked and closed" : read.length ? "Everything is locked" : "Everything is closed"),
      under: [[read.length ? t(h, "{n} locks", { n: read.length }) : "", opening.length ? t(h, "{n} doors and windows", { n: opening.length }) : ""].filter(Boolean).join(", "), silent].filter(Boolean).join(" · ") };

  // A siren that sounds is an alarm, whoever turned it on. Frost where somebody has put a guard for it is a warning: there is time, but not for long.
  const rings = [...by.alarm.filter((e) => dom(e) !== "alarm_control_panel"), ...by.alarm.filter((e) => dom(e) === "alarm_control_panel")];
  const alarm = [...rings, ...by.siren.filter((e) => !aside(h, e))].filter((e) => amiss(e, st[e]) === "alarm"), waits = rings.filter((e) => amiss(e, st[e]) === "waits"), cold = by.cold.filter((e) => !aside(h, e) && !other.has(e) && amiss(e, st[e]));
  // An alarm that does not answer cannot warn anyone. A restart or a short break is waited out, as for the doors.
  const deaf = by.alarm.filter((e) => DEAD.has(st[e].state) && !(now - ms(st[e].last_changed) < WAIT_MS));
  const limit = Number(c.battery) || 15;
  // "Nothing needs you" is a promise: at least one alarm or battery has to answer first.
  const watch = by.alarm.concat(by.battery);
  const batteryCell = flatOnes(h, by.battery, limit);
  const batteryCellName = (e) => batteryLabel(nameLabel(h, e)), left = (e) => (dom(e) === "sensor" ? Math.round(parseFloat(st[e].state)) : null);   // null: it only says that it is low

  const robot = c.noRobot ? null : robotState(st, c, h), stuck = robot && robot.error ? robot.ent : null;
  // A washing machine or a car charger that has stopped and says that somebody is needed.
  const broken = amissList(h, now).map((m) => ({ ent: m.id, name: m.name, kind: m.kind, why: m.why ? t(h, m.why) : "", text: [t(h, "{a} needs help", { a: m.name }), m.why && t(h, m.why)].filter(Boolean).join(": ") }));
  // The alarm that waits for the code comes first: there are seconds left. Then an alarm that cannot warn, a robot that is stuck, frost, a machine that needs somebody and a flat battery; what stands behind is kept in `also`, so that nothing hides anything.
  const batteryText = batteryCell.length === 1 ? t(h, "Replace battery: {a}", { a: batteryCellName(batteryCell[0]) }) : t(h, "{n} batteries need replacing", { n: batteryCell.length });
  const unheard = deaf.length > 0 && !watch.every((e) => DEAD.has(st[e].state)), deafText = deaf.length === 1 ? t(h, "{a} is not responding", { a: nameLabel(h, deaf[0]) }) : t(h, "{n} alarms are not responding", { n: deaf.length });
  const rest = [unheard && { id: "deaf", ents: deaf, text: deafText }, stuck && { id: "stuck", ents: [stuck], text: t(h, "{a} needs help", { a: nameLabel(h, stuck) }) }, cold.length && { id: "cold", ents: cold, text: `${t(h, "Cold")}: ${card(h, cold.map((e) => nameLabel(h, e)))}` }, broken.length && { id: "machine", ents: broken.map((m) => m.ent), text: broken.length === 1 ? broken[0].text : t(h, "{n} machines need help", { n: broken.length }) }, batteryCell.length && { id: "flat", ents: batteryCell, text: batteryText }].filter(Boolean);
  const behind = (l) => ({ ents: l.flatMap((x) => x.ents), also: l.map((x) => x.text) }), long = (l) => sinceTxt(Math.max(...l.map((e) => changedAt(h, e, now))), now, h);
  const first = alarm.length || waits.length ? null : rest[0], after = behind(rest.slice(1));
  const need = !alarm.length && waits.length ? { level: "warning", ents: [...waits, ...behind(rest).ents], also: behind(rest).also, text: t(h, "The alarm waits for the code") + (by.alarm.filter((e) => dom(e) === "alarm_control_panel").length > 1 ? `: ${card(h, waits.map((e) => nameLabel(h, e)))}` : ""), under: long(waits) }
    : first && first.id === "deaf" ? { mute: deaf.length, level: "warning", minor: !stuck && !cold.length && !broken.length, ents: [...deaf, ...after.ents], also: after.also, text: deafText, under: after.also.join(" · ") }
    : first && first.id !== "flat" ? { level: "warning", ...(first.id === "stuck" ? { ent: stuck } : {}), ents: [...first.ents, ...after.ents], also: after.also, text: first.text, under: [long(first.ents), ...after.also].filter(Boolean).join(" · ") }
    : alarm.length ? { level: "alarm", ents: alarm, text: t(h, "Alarm: {a}", { a: card(h, alarm.map((e) => nameLabel(h, e))) }), under: sinceTxt(Math.max(...alarm.map((e) => changedAt(h, e, now))), now, h) }
    : batteryCell.length ? { level: "warning", minor: true, which: batteryCell.map(batteryCellName), ents: batteryCell, text: batteryText,
      under: batteryCell.length === 1 ? (left(batteryCell[0]) === null ? "" : t(h, "{n} % left", { n: left(batteryCell[0]) })) : card(h, batteryCell.map((e) => batteryCellName(e) + (left(e) === null ? "" : ` ${left(e)} %`))) }
    : !watch.length ? { mute: safely.level === "ok" ? 0 : 1, level: "info", text: t(h, "No alarms or battery sensors"), under: "" }   // mute: the quick card then lists the rows instead of "All calm"
    : watch.every((e) => DEAD.has(st[e].state)) ? { mute: watch.length, level: "info", text: t(h, "No alarm or battery sensor is responding"), under: "" }
    : { level: "ok", text: t(h, "Nothing needs you"), under: t(h, "no alarms, no batteries below {n} %", { n: limit }) };
  return [{ id: "atHome", ask: t(h, "Home"), icon: "crowd", ...home }, { id: "sakert", ask: t(h, "Locks and doors"), icon: "read", ...safely, ...(waits.length ? { minor: true } : {}) }, { id: "need", ask: t(h, "Needs you"), icon: "notice", ...need, alarm, waits, cold, stuck: stuck ? { ent: stuck, text: t(h, "{a} needs help", { a: nameLabel(h, stuck) }), under: long([stuck]) } : null, machines: broken.map((m) => ({ ...m, under: [m.why, long([m.ent])].filter(Boolean).join(" · ") })), flat: batteryCell.length ? { ents: batteryCell, which: batteryCell.map(batteryCellName), text: batteryText } : null }];
}
