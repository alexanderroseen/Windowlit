/* What solar panels, a home battery, the meter, what heats the home and a car charger are called, for a home that has not filled in the Energy dashboard: energy-find.js, heat-find.js and ev-find.js.
   Swedish and English are here. The other languages have a small file each, ../energy-words/<code>.json, fetched only in a home that speaks the language, in the same way as home-words.js, and written in the same way (| * and the rest).
   A word counts only in its own language: "red" is the grid in Spain and a colour in England. Nobody with the other languages as a mother tongue has read the words. What a name says is always a guess.
   sun and notSun, store: panels, what only looks like them, a home battery. meter: the grid. house: what the whole house uses. fill: what may stand beside those two, and nothing else may.
   pump ground exhaust airWater airAir gas oil boiler electricBoiler wood hearth electric district: as in heat-find.js. else: heats something else. charger and notCar: ev-find.js. */
import { inLatin, nameCodes, tongues, wordRule } from "../home-words.js";
import { withLanguage } from "../lang.js";
import { thingIn } from "../name-words.js";
import { deviceOf } from "./contract.js";
import { letters, name, plain } from "./units.js";

const HERE = {
  sun: "sun ?power|solkraft*|solenergi*|sol(?:el)?produktion*|sol(?:el|ar)?anläggning*|solpanel*",
  store: "battery (?:bank|system)|(?:home |house )?energy storage|(?:batteri|energi)lager*|(?:solcells?|sol|villa)batteri*|husets batteri",
  meter: "grid|mains|(?:smart|electricity|electric|energy|power|main|utility|house|home) ?meter|p1|dsmr|main (?:panel|breaker)|elnät*|el ?mätar*|huvudmätar*|smart ?mätar*|nätuttag*|nätimport*|nät ?effekt*|från nätet|elcentral*",
  house: "whole (?:house|home)|(?:house|home|household) (?:power|consumption|usage|load|electricity)|total (?:house|home|power|electricity)(?: consumption| usage)?|total consumption|(?:husets|hemmets|hushållets) (?:el)?(?:förbrukning*|effekt)|husförbrukning*|(?:el)?förbrukning (?:i )?(?:huset|hemmet|hushållet)|hela (?:huset|hemmet)|total ?förbrukning*",
  fill: "power|consumption|usage|use|import*|active|current|now|real ?time|instant*|total|net|of|the|from|to|watts?|w|kw|sensor|electricity|electric|energy|home|house|household|my|our|load|demand|live|digital|main|meter|effekt|aktuell*|momentan*|just nu|nu|förbrukning*|elförbrukning*|aktiv*|el|elen|ström|energi|hus|huset|husets|hem|hemmet|hemma|från|till|uttag|mätare*",
  gas: "gas (?:furnace|heater|fire|fireplace)|propane (?:furnace|heater|boiler)|lpg boiler",
  oil: "oil (?:furnace|fired)|kerosene heater",
  boiler: "combi(?:nation)? ?boiler|condensing boiler|(?<!electric )furnace(?! (?:room|filter|closet))",
  electricBoiler: "electric furnace",
  wood: "(?:log|wood|wood burning|pellet|multi ?fuel) (?:stove|furnace|heater)",
  electric: "baseboard*|electric baseboard*|storage heater*|space heater|oil filled radiator",
  airAir: "mini ?splits?|ductless*",
  district: "heat network|heat interface unit|communal heating",
  charger: "(?:tesla|ev|e car|electric car|electric vehicle|polestar) (?:charger|charging|charge)|(?:ev|electric car) (?:outlet|socket)|(?:ev|tesla|elbils?|polestar) ?laddar*|(?:ev|tesla|elbil) ?laddning*|laddar*(?: till| för)? (?:bil|bilen|elbil|elbilen|tesla*)|laddning(?: av)? (?:bil|bilen|elbil|elbilen)|laddplats*",
  notCar: "e ?bikes?|bicycles?|phones?|iphones?|ipads?|laptops?|smartphones?|robots?|scooters?|toothbrush|shaver|power tools?|elcyk*|cyk(?:el|eln|lar)|mobil|mobilen|mobiltelefon*|robot*|*dammsugar*|*gräsklippar*|elspark*|verktyg*|surfplatt*|tandborst*",
  apart: "*heat ?pump*|*värmepump*|vp|boiler|elpann*|elpatron*|*berede?re*|car|bil|elbil*|charger|laddbox*|laddstolp*|laddstation*|wallbox|pump|pump(?:en)|fläkt*|server*|computer|dator*|tv|heater|element|dehumidifier|avfuktar*|aircon|air conditioner",
};
const FILES = new Set("bg ca cs da de el es et fi fr he hr hu it ja ko lt lv nb nl pl pt ro ru sk sl tr uk zh".split(" ")), WAIT_MS = 5000;
let now = [HERE], key = "", coming = null;
const asked = new Map(), rules = new WeakMap();
/** The words in use: the same list until the home speaks something else. */
export const energyWords = () => now;
/** Is there a language here whose words are not all in the lists that all homes have had? German has had most of its own from the start. */
export const isAbroad = () => now.some((d) => d !== HERE && d.code !== "de");
export const energyCodes = (h) => [...new Set([...tongues(h), ...nameCodes(h)])].filter((l) => FILES.has(l));
const get = (c) => { if (!asked.has(c)) asked.set(c, fetch(new URL(`../energy-words/${c}.json` + new URL(import.meta.url).search, import.meta.url)).then((r) => (r.ok ? r.json() : null)).then((d) => (d && typeof d === "object" ? { ...d, code: c } : null)).catch(() => null).then((d) => { if (!d) asked.delete(c); return d; })); return asked.get(c); };
/** Fetches the words of this home. null when there is nothing to wait for, otherwise a promise that never fails and never takes long: true when names may be read in another way than before. */
export function loadEnergyWords(h) {
  if (!h) return null;
  const codes = energyCodes(h), k = codes.join(); if (k === key) return coming; key = k;
  if (!codes.length) { now = [HERE]; return coming = null; }
  let timer; const late = new Promise((done) => { timer = setTimeout(() => done(false), WAIT_MS); });
  const all = Promise.all(codes.map(get)).then((l) => {
    clearTimeout(timer); if (key !== k) return false; const got = l.filter(Boolean); if (got.length < codes.length) key = "?";   // asked for again the next time
    coming = null; now = [HERE, ...got]; return got.length > 0;
  });
  return coming = Promise.race([all, late]);
}

let asked1 = null, told1 = "";
const fold = (s) => (s === asked1 ? told1 : (told1 = inLatin(plain((asked1 = s)))));   // the same text is asked about for one kind after the other
const ruleOf = (d, kind) => { let all = rules.get(d); if (!all) rules.set(d, all = {}); return (all[kind] ||= new RegExp(wordRule(letters(d[kind])).source, "g")); };
const inIt = (s, kind) => now.some((d) => d[kind] && s.search(ruleOf(d, kind)) >= 0);
/** Is one of the words of the home for this in the text? */
export const says = (kind, text) => inIt(fold(text), kind);
/** An appliance, a pump, a car charger or something else that is a part of what the house uses, never all of it. */
export const isApart = (text) => { const s = fold(text); return ["apart", "pump", "charger", "else"].some((k) => inIt(s, k)) || thingIn(text) || thingIn(text, "pool water"); };
/** "grid" when the name of a sensor says the meter of the home, "house" when it says what the whole house uses, otherwise null. Every word of the name has to be about that: "Contador" is the meter, "Contador lavadora", "Contador L1" and "Contador garaje" are not. */
export function wholeHome(h, e) {
  let s = fold(name(h, e)); const is = inIt(s, "meter") ? "grid" : inIt(s, "house") ? "house" : null; if (!is) return null;
  const d = (h.devices || {})[deviceOf(h, e)]; if (isApart(name(h, e)) || (d && isApart(plain(d.name_by_user || d.name)))) return null;
  for (const k of ["meter", "house", "fill"]) for (const x of now) if (x[k]) s = s.replace(ruleOf(x, k), " ");
  const maker = new Set(fold(d ? [d.manufacturer, d.model].filter(Boolean).join(" ") : "").split(" "));   // "Shelly EM"
  return s.split(/[ |]+/).every((w) => !w || maker.has(w)) ? is : null;
}
withLanguage(loadEnergyWords);
