// YT-3a (REGISTER YT-3): de tre statusfrågorna (Hemma · Lås och dörrar · Behöver dig) på ett ställe – samma ord, ikoner och
// nivåer i snabbkortet (fn/snabbkort.js), skärmsläckaren (fn/viloinfo.js) och 3D-vyn (YT-3b). Ren, utan three.js/oversikt.js.
import { guestOn, robotState } from "./hemlage.js";
import { sinceTxt } from "./berattelse.js";
import { t, itemList, listCard as card } from "./sprak.js";   // HX-3a: svenska = nyckel, engelska efter HA-språket

export const DEAD = new Set(["unavailable", "unknown"]);
const OPENING = new Set(["door", "window", "garage_door", "opening"]);
const ALARM = new Set(["smoke", "gas", "moisture", "carbon_monoxide"]);
export const NOT_PERSON = /mqtt|tablet|platta|surf|kiosk|gast/i;
const NOT_BATTERY = /telefon|phone|iphone|ipad|pixel|galaxy|watch|klocka|surfplatta|tablet/i;

export const dom = (e) => String(e).split(".")[0];
export const nameLabel = (h, e) => { const s = h && h.states[e]; return String((s && s.attributes.friendly_name) || e.split(".")[1].replace(/_/g, " ")).trim(); };
export const large = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const picked = (a) => a && a.length ? a : null;   // GUI-1a: tom lista ur redigeraren = automatiskt
const ms = (iso) => Date.parse(iso || 0) || 0;

/** Samma ikonregel överallt: info = frågans egen ikon, annars bock (ok) eller varning med ord som skärmläsaren läser. */
export const levelIcon = (s, h) => s.level === "info" ? [s.icon, {}] : [s.level === "ok" ? "trestle" : "warning", { label: t(h, s.level === "ok" ? "Bra" : s.level === "alarm" ? "Larm" : "Behöver uppmärksamhet") }];   // ikon(...nivaIkon(s))

/** De tre statusfrågorna. Ren funktion: hass + konfig → [{id, fraga, ikon, niva, text, under}]. konfig: personer, las, oppningar, batteri (+ inne = Set med innerdörrar). */
export function homeStatus(h, c = {}, now = Date.now()) {
  const st = (h && h.states) || {};
  const alla = Object.keys(st);
  // 1. hemma
  const pers = (picked(c.persons) || alla.filter((e) => dom(e) === "person" && !NOT_PERSON.test(e + " " + nameLabel(h, e)))).filter((e) => st[e]);
  const atHome = pers.filter((e) => st[e].state === "home"), gone = pers.filter((e) => st[e].state !== "home" && !DEAD.has(st[e].state));
  const laterP = Math.max(0, ...pers.map((e) => ms(st[e].last_changed)));
  const home = !atHome.length && guestOn(st, c) ? { level: "info", text: t(h, "Gäster hemma"), under: "" }
    : !pers.length ? { level: "info", text: t(h, "Ingen person är kopplad"), under: t(h, "lägg till personer i Home Assistant") }
    : !atHome.length && gone.length !== pers.length ? { level: "info", text: t(h, "Okänt"), under: "" }
    : !atHome.length ? { level: "info", text: t(h, "Ingen är hemma"), under: sinceTxt(laterP, now, h) }
    : { level: "info", text: t(h, "{a} är hemma", { a: itemList(h, atHome.map((e) => nameLabel(h, e))), n: atHome.length }) + (guestOn(st, c) ? t(h, " + gäster") : ""), under: [gone.length ? t(h, "{a} borta", { a: itemList(h, gone.map((e) => nameLabel(h, e))), n: gone.length }) : "", sinceTxt(laterP, now, h)].filter(Boolean).join(" · ") };
  // 2. öppet eller olåst
  const read = (picked(c.read) || alla.filter((e) => dom(e) === "lock")).filter((e) => st[e] && !(c.indoor && c.indoor.has(e)));
  const opening = (picked(c.openings) || alla.filter((e) => (dom(e) === "binary_sensor" && OPENING.has(st[e].attributes.device_class)) || (dom(e) === "cover" && ["garage", "door", "gate"].includes(st[e].attributes.device_class)))).filter((e) => st[e] && !(c.indoor && c.indoor.has(e)));   // YT-3b: innerdörrar (hushållets svar) räknas inte, som i 3D
  const unlocked = read.filter((e) => ["unlocked", "open", "jammed"].includes(st[e].state));
  const openUp = opening.filter((e) => ["on", "open", "opening"].includes(st[e].state));
  const mute = [...read, ...opening].filter((e) => DEAD.has(st[e].state)).length;
  const error = [...unlocked.map((e) => t(h, st[e].state === "jammed" ? "{a} har fastnat" : "{a} olåst", { a: nameLabel(h, e) })), ...openUp.map((e) => t(h, "{a} öppen", { a: nameLabel(h, e) }))];
  const oldest = Math.min(...[...unlocked, ...openUp].map((e) => ms(st[e].last_changed)).filter(Boolean));
  const silent = mute ? t(h, "{n} givare svarar inte", { n: mute }) : "";
  const safely = !read.length && !opening.length ? { level: "info", text: t(h, "Inga lås eller dörrgivare"), under: "" }
    : error.length ? { level: "warning", text: large(card(h, error)), under: [Number.isFinite(oldest) ? (error.length > 1 ? t(h, "äldst ") : "") + sinceTxt(oldest, now, h) : "", silent].filter(Boolean).join(" · ") }
    : { mute, level: mute ? "info" : "ok", text: t(h, read.length && opening.length ? "Allt är låst och stängt" : read.length ? "Allt är låst" : "Allt är stängt"),
      under: [t(h, "{a} lås, {b} dörrar och fönster", { a: read.length, b: opening.length }), silent].filter(Boolean).join(" · ") };
  // 3. behöver mig: larm (rök, gas, vatten) före batterier
  const alarm = alla.filter((e) => dom(e) === "binary_sensor" && ALARM.has(st[e].attributes.device_class) && st[e].state === "on")
    .concat(alla.filter((e) => dom(e) === "alarm_control_panel" && st[e].state === "triggered"));
  const limit = Number(c.battery) || 15;
  const batteryCell = alla.filter((e) => dom(e) === "sensor" && st[e].attributes.device_class === "battery" && st[e].attributes.unit_of_measurement === "%"
    && !NOT_BATTERY.test(e + " " + nameLabel(h, e)) && Number.isFinite(parseFloat(st[e].state)) && parseFloat(st[e].state) <= limit)
    .sort((a, b) => parseFloat(st[a].state) - parseFloat(st[b].state));
  const batteryCellName = (e) => nameLabel(h, e).replace(/\s*(batteri|battery)\s*$/i, "");
  // en klippare eller dammsugare som fastnat går före batterier; vilan visar den på egen rad (noRobot)
  const robot = c.noRobot ? null : robotState(st, c), stuck = robot && robot.error ? robot.ent : null;
  const need = !alarm.length && stuck ? { level: "warning", ent: stuck, text: t(h, "{a} behöver hjälp", { a: nameLabel(h, stuck) }), under: sinceTxt(ms(st[stuck].last_changed), now, h) }
    : alarm.length ? { level: "alarm", text: t(h, "Larm: {a}", { a: card(h, alarm.map((e) => nameLabel(h, e))) }), under: sinceTxt(Math.max(...alarm.map((e) => ms(st[e].last_changed))), now, h) }
    : batteryCell.length ? { level: "warning", which: batteryCell.map(batteryCellName), text: batteryCell.length === 1 ? t(h, "Byt batteri: {a}", { a: batteryCellName(batteryCell[0]) }) : t(h, "{n} batterier behöver bytas", { n: batteryCell.length }),
      under: batteryCell.length === 1 ? t(h, "{n} % kvar", { n: Math.round(parseFloat(st[batteryCell[0]].state)) }) : card(h, batteryCell.map((e) => `${batteryCellName(e)} ${Math.round(parseFloat(st[e].state))} %`)) }
    : { level: "ok", text: t(h, "Inget behöver dig"), under: t(h, "inga larm, inga batterier under {n} %", { n: limit }) };
  return [{ id: "atHome", ask: t(h, "Hemma"), icon: "crowd", ...home }, { id: "sakert", ask: t(h, "Lås och dörrar"), icon: "read", ...safely }, { id: "need", ask: t(h, "Behöver dig"), icon: "notice", ...need }];
}
