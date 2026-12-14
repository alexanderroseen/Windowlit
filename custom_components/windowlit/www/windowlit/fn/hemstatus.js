// YT-3a (REGISTER YT-3): de tre statusfrågorna (Hemma · Lås och dörrar · Behöver dig) på ett ställe – samma ord, ikoner och
// nivåer i snabbkortet (fn/snabbkort.js), skärmsläckaren (fn/viloinfo.js) och 3D-vyn (YT-3b). Ren, utan three.js/oversikt.js.
import { sedanTxt } from "./berattelse.js";
import { t, lista, listaKort as kort } from "./sprak.js";   // HX-3a: svenska = nyckel, engelska efter HA-språket

export const DOD = new Set(["unavailable", "unknown"]);
const OPPNING = new Set(["door", "window", "garage_door", "opening"]);
const LARM = new Set(["smoke", "gas", "moisture", "carbon_monoxide"]);
export const INTE_PERSON = /mqtt|tablet|platta|surf|kiosk|gast/i;
const INTE_BATTERI = /telefon|phone|iphone|ipad|pixel|galaxy|watch|klocka|surfplatta|tablet/i;

export const dom = (e) => String(e).split(".")[0];
export const namn = (h, e) => { const s = h && h.states[e]; return String((s && s.attributes.friendly_name) || e.split(".")[1].replace(/_/g, " ")).trim(); };
export const stor = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const valt = (a) => a && a.length ? a : null;   // GUI-1a: tom lista ur redigeraren = automatiskt
const ms = (iso) => Date.parse(iso || 0) || 0;

/** Samma ikonregel överallt: info = frågans egen ikon, annars bock (ok) eller varning med ord som skärmläsaren läser. */
export const nivaIkon = (s, h) => s.niva === "info" ? [s.ikon, {}] : [s.niva === "ok" ? "bock" : "varning", { etikett: t(h, s.niva === "ok" ? "Bra" : s.niva === "larm" ? "Larm" : "Behöver uppmärksamhet") }];   // ikon(...nivaIkon(s))

/** De tre statusfrågorna. Ren funktion: hass + konfig → [{id, fraga, ikon, niva, text, under}]. konfig: personer, las, oppningar, batteri (+ inne = Set med innerdörrar). */
export function hemStatus(h, c = {}, nu = Date.now()) {
  const st = (h && h.states) || {};
  const alla = Object.keys(st);
  // 1. hemma
  const pers = (valt(c.personer) || alla.filter((e) => dom(e) === "person" && !INTE_PERSON.test(e + " " + namn(h, e)))).filter((e) => st[e]);
  const hemma = pers.filter((e) => st[e].state === "home"), borta = pers.filter((e) => st[e].state !== "home" && !DOD.has(st[e].state));
  const senP = Math.max(0, ...pers.map((e) => ms(st[e].last_changed)));
  const hem = !pers.length ? { niva: "info", text: t(h, "Ingen person är kopplad"), under: t(h, "lägg till personer i Home Assistant") }
    : !hemma.length ? { niva: "info", text: t(h, "Ingen är hemma"), under: sedanTxt(senP, nu, h) }
    : { niva: "info", text: t(h, "{a} är hemma", { a: lista(h, hemma.map((e) => namn(h, e))), n: hemma.length }), under: [borta.length ? t(h, "{a} borta", { a: lista(h, borta.map((e) => namn(h, e))), n: borta.length }) : "", sedanTxt(senP, nu, h)].filter(Boolean).join(" · ") };
  // 2. öppet eller olåst
  const las = (valt(c.las) || alla.filter((e) => dom(e) === "lock")).filter((e) => st[e]);
  const opp = (valt(c.oppningar) || alla.filter((e) => (dom(e) === "binary_sensor" && OPPNING.has(st[e].attributes.device_class)) || (dom(e) === "cover" && ["garage", "door", "gate"].includes(st[e].attributes.device_class)))).filter((e) => st[e] && !(c.inne && c.inne.has(e)));   // YT-3b: innerdörrar (hushållets svar) räknas inte, som i 3D
  const olast = las.filter((e) => ["unlocked", "open", "jammed"].includes(st[e].state));
  const oppna = opp.filter((e) => ["on", "open", "opening"].includes(st[e].state));
  const tysta = [...las, ...opp].filter((e) => DOD.has(st[e].state)).length;
  const fel = [...olast.map((e) => t(h, st[e].state === "jammed" ? "{a} har fastnat" : "{a} olåst", { a: namn(h, e) })), ...oppna.map((e) => t(h, "{a} öppen", { a: namn(h, e) }))];
  const aldst = Math.min(...[...olast, ...oppna].map((e) => ms(st[e].last_changed)).filter(Boolean));
  const tyst = tysta ? t(h, "{n} givare svarar inte", { n: tysta }) : "";
  const sakert = !las.length && !opp.length ? { niva: "info", text: t(h, "Inga lås eller dörrgivare"), under: "" }
    : fel.length ? { niva: "varning", text: stor(kort(h, fel)), under: [Number.isFinite(aldst) ? (fel.length > 1 ? t(h, "äldst ") : "") + sedanTxt(aldst, nu, h) : "", tyst].filter(Boolean).join(" · ") }
    : { niva: tysta ? "info" : "ok", text: t(h, las.length && opp.length ? "Allt är låst och stängt" : las.length ? "Allt är låst" : "Allt är stängt"),
      under: [t(h, "{a} lås, {b} dörrar och fönster", { a: las.length, b: opp.length }), tyst].filter(Boolean).join(" · ") };
  // 3. behöver mig: larm (rök, gas, vatten) före batterier
  const larm = alla.filter((e) => dom(e) === "binary_sensor" && LARM.has(st[e].attributes.device_class) && st[e].state === "on")
    .concat(alla.filter((e) => dom(e) === "alarm_control_panel" && st[e].state === "triggered"));
  const grans = Number(c.batteri) || 15;
  const batt = alla.filter((e) => dom(e) === "sensor" && st[e].attributes.device_class === "battery" && st[e].attributes.unit_of_measurement === "%"
    && !INTE_BATTERI.test(e + " " + namn(h, e)) && Number.isFinite(parseFloat(st[e].state)) && parseFloat(st[e].state) <= grans)
    .sort((a, b) => parseFloat(st[a].state) - parseFloat(st[b].state));
  const battNamn = (e) => namn(h, e).replace(/\s*(batteri|battery)\s*$/i, "");
  const behov = larm.length ? { niva: "larm", text: t(h, "Larm: {a}", { a: kort(h, larm.map((e) => namn(h, e))) }), under: sedanTxt(Math.max(...larm.map((e) => ms(st[e].last_changed))), nu, h) }
    : batt.length ? { niva: "varning", vilka: batt.map(battNamn), text: batt.length === 1 ? t(h, "Byt batteri: {a}", { a: battNamn(batt[0]) }) : t(h, "{n} batterier behöver bytas", { n: batt.length }),
      under: batt.length === 1 ? t(h, "{n} % kvar", { n: Math.round(parseFloat(st[batt[0]].state)) }) : kort(h, batt.map((e) => `${battNamn(e)} ${Math.round(parseFloat(st[e].state))} %`)) }
    : { niva: "ok", text: t(h, "Inget behöver dig"), under: t(h, "inga larm, inga batterier under {n} %", { n: grans }) };
  return [{ id: "hemma", fraga: t(h, "Hemma"), ikon: "folk", ...hem }, { id: "sakert", fraga: t(h, "Lås och dörrar"), ikon: "las", ...sakert }, { id: "behov", fraga: t(h, "Behöver dig"), ikon: "notis", ...behov }];
}
