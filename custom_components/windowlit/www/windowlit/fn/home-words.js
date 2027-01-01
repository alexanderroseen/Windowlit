/* What a room, a lamp, a machine, the filter of a robot, a doorbell, a parcel or the waste is called in the languages that are not in the big lists of light-level.js, zigbee-shapes.js and name-words.js: Portuguese, Czech, Slovak,
   Hungarian, Romanian, Turkish, Russian, Ukrainian and Greek. Eleven more have a file with the doorbell, the waste and the washing machine only: what a room is, the icon of its area says (area-icon.js). A small file for each, names/<code>.json, is fetched only in a home that speaks the language. "Baie" is a
   bathroom in Romania and a bay in France: so the words of one home never change an answer in another.
   In the file: | between words, * any letters, ~ the endings of a noun but not of an adjective made of it, "none" for what only looks like one, "last" when the last word says what it is,
   "as" a word that would be another without its accents.
   Cyrillic and Greek are read in Latin letters, as Home Assistant writes them in an id. */
import { withLanguage } from "./lang.js";

const FILES = new Set("pt cs sk hu ro tr ru uk el".split(" ").concat("bg hr sl lt lv et ca zh ja ko he".split(" ")));
const COUNTRY = { BG: "bg", HR: "hr", SI: "sl", LT: "lt", LV: "lv", EE: "et", CN: "zh", TW: "zh", HK: "zh", JP: "ja", KR: "ko", IL: "he", PT: "pt", BR: "pt", CZ: "cs", SK: "sk", HU: "hu", RO: "ro", MD: "ro", TR: "tr", RU: "ru", BY: "ru", UA: "uk", GR: "el", CY: "el" };
const LATIN = new Map([..."ıабвгґдеєжзиіклмнопрстуфхцчшщъыьэюяαβγδεζηθικλμνξοπρσςτυφχψω"].map((c, i) => [c, "i a b v g g d e ie zh z i i k l m n o p r s t u f kh ts ch sh shch - y - e iu ia a b g d e z e th i k l m n x o p r s s t u ph kh ps o".split(" ")[i].replace("-", "")]));
const plain = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").normalize("NFC").replace(/[^\x00-\x7f]/g, (c) => LATIN.get(c) ?? c);   // together again: Korean and Japanese letters are taken apart too
const rule = (list) => new RegExp("(?<![a-z\u05d0-\u05ea])(?:" + plain(list).replace(/~/g, "(?!sk|ov[aeioy]|n[aiy])*").replace(/\*/g, "[a-z]*") + ")(?![a-z\u05d0-\u05ea])", "g");
export { plain as inLatin, rule as wordRule };   // for the words about electricity and heating: system/energy-words.js

let now = [], key = "", coming = null;
const asked = new Map(), seen = new Map();
/** The words in use: the same list until the home speaks something else. */
export const homeWords = () => now;
/** The languages of a home that have a file. The country counts too, for many have Home Assistant in English, but not where it speaks a language with words of its own. */
export function nameCodes(h) {
  const c = h?.config, said = [h?.locale?.language, h?.language, c?.language].filter(Boolean).map((l) => String(l).toLowerCase().split(/[-_]/)[0]), land = COUNTRY[c?.country];
  return [...new Set([...said, said.every((l) => l === "en" || FILES.has(l)) ? land : null])].filter((l) => FILES.has(l));
}
const get = (c) => { if (!asked.has(c)) asked.set(c, fetch(new URL(`./names/${c}.json` + new URL(import.meta.url).search, import.meta.url)).then((r) => (r.ok ? r.json() : null)).then((d) => (d && typeof d === "object" ? d : null)).catch(() => null).then((d) => { if (!d) asked.delete(c); return d; })); return asked.get(c); };
/** Fetches the words of this home. null when there is nothing to wait for, otherwise a promise that never fails: true when names may be read in another way than before. */
export function loadNames(h) {
  if (!h) return null;
  const codes = nameCodes(h), k = codes.join(); if (k === key) return coming; key = k;
  if (!codes.length) { now = []; seen.clear(); return coming = null; }
  const mine = coming = Promise.all(codes.map(get)).then((l) => {
    if (key !== k) return false; const list = l.filter(Boolean); if (list.length < codes.length) key = "?";   // asked for again the next time
    coming = null; now = list; seen.clear(); return list.length > 0;
  });
  return mine;
}

const rules = new WeakMap();
const read = (d, part) => { let all = rules.get(d); if (!all) rules.set(d, all = {}); return (all[part] ||= Object.entries(d[part] || {}).map(([kind, list]) => [kind, rule(list)])); };
/** What a name says in the language of the home: { kind, all: every kind that is in it }, or null. part: rooms, lamps or machines. kind is "none" when the name is known to be something else. */
export function said(part, name) {
  if (!now.length || !name) return null;
  const id = part + name; let hit = seen.get(id); if (hit !== undefined) return hit; hit = null;
  for (const d of now) {
    let raw = String(name).toLowerCase().normalize("NFC"); for (const [a, b] of Object.entries(d.as || {})) raw = raw.replaceAll(a, b);
    const s = plain(raw).replace(/[^\p{L}\p{N}]+/gu, " ").trim(), all = new Set(); let kind = null, first = Infinity;
    for (const [k, re] of read(d, part)) for (const m of s.matchAll(re)) { all.add(k); const at = d.last ? -m.index - m[0].length : m.index; if (at < first) { first = at; kind = k; } }
    if (kind) { hit = { kind, all }; break; }
  }
  if (seen.size > 3000) seen.clear(); seen.set(id, hit); return hit;
}

const tests = new WeakMap(), EDGE = { "": ["", ""], end: ["", "$"], all: ["^", "$"] };
const words = (d, text) => { let raw = String(text ?? "").toLowerCase().normalize("NFC"); for (const [a, b] of Object.entries(d.as || {})) raw = raw.replaceAll(a, b); return plain(raw).replace(/[^\p{L}\p{N}]+/gu, " ").trim(); };
const testOf = (list, edge) => new RegExp(EDGE[edge][0] + "(?:" + rule(list).source + ")" + EDGE[edge][1]);
const testsOf = (d) => { let all = tests.get(d); if (!all) tests.set(d, all = {}); return all; };
const oneSays = (d, part, kind, text, edge) => !!d[part]?.[kind] && (testsOf(d)[part + kind + edge] ||= testOf(d[part][kind], edge)).test(words(d, text));
let told = new Map(), toldIn = now;
/** Is one of the words of the home in this text? part and kind: as in the files. edge: "" anywhere, "end" last, "all" nothing else. An id is asked about without its domain. */
export function says(part, kind, text, edge = "") {
  if (!now.length) return false; if (toldIn !== now || told.size > 5000) { told = new Map(); toldIn = now; }   // asked about every sensor again and again
  const id = [part, kind, edge, text].join("|"); let hit = told.get(id); if (hit === undefined) told.set(id, hit = now.some((d) => oneSays(d, part, kind, text, edge))); return hit;
}
/** The same for a list that is not in a file. edge: as above. */
export const wordTest = (list, edge = "") => { let re; return (text) => (re ||= testOf(list, edge)).test(words({}, text)); };
/** The words of the home for a part, one set for each of its languages: { kind: test }. */
export const homeTests = (part) => now.filter((d) => d[part]).map((d) => (testsOf(d)["*" + part] ||= Object.fromEntries(Object.keys(d[part]).map((k) => [k, (text) => oneSays(d, part, k, text, "")]))));
const LAND = { DE: "de", AT: "de", LI: "de", CH: "de fr it", BE: "nl fr", LU: "fr de", NL: "nl", NO: "nb", DK: "da", FI: "fi", FR: "fr", MC: "fr", ES: "es", MX: "es", AR: "es", CL: "es", CO: "es", PE: "es", UY: "es", IT: "it", SM: "it", PL: "pl" };
/** The languages of a home among those with lists in the code. The country counts only beside English, as in nameCodes(). */
export function tongues(h) {
  const c = h?.config, said = [h?.locale?.language, h?.language, c?.language].filter(Boolean).map((l) => String(l).toLowerCase().split(/[-_]/)[0]).map((l) => (l === "no" || l === "nn" ? "nb" : l));
  return [...new Set([...said, ...(said.every((l) => l === "en") ? (LAND[c?.country] || "").split(" ") : [])])].filter((l) => l && l !== "en");
}
withLanguage(loadNames);
