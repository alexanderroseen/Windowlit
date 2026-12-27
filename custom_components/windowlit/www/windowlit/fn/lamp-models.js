import { bulbFamily } from "./lang-terms.js";
import { wordOf } from "./zigbee-shapes.js";
import { say } from "./lang.js";
import { said as saidAtHome } from "./home-words.js";

import * as THREE from "../three.module.min.js";
import { variant, variantHeight, variantMeasure } from "./lamp-variants.js";

export const FAMILIES = {
  lightBulb:  { nameLabel: "Bulb", var: "roof", d: 0.06, h: 0.11 },
  spot:       { nameLabel: "Spot", var: "roof", d: 0.05, h: 0.057 },
  panel:      { nameLabel: "Ceiling light (flat)", var: "roof", d: 0.3, h: 0.06 },
  list:       { nameLabel: "LED strip", var: "list", line: true, len: 2, d: 0.016, h: 0.004, hidden: true },
  lightString:     { nameLabel: "String lights", var: "lightString", line: true, len: 10, seg: 15, d: 0.05 },
  floorLamp:  { nameLabel: "Floor lamp", var: "floor", d: 0.4, h: 1.5 },
  cornerLamp:  { nameLabel: "Corner lamp (rod)", var: "floor", d: 0.22, h: 1.4 },
  tableLamp: { nameLabel: "Table lamp", var: "surface", d: 0.26, h: 0.4 },
  shell:       { nameLabel: "Small lamp (bowl)", var: "surface", d: 0.15, h: 0.09 },
  lightBar:  { nameLabel: "Light bar", var: "surface", d: 0.045, h: 0.25 },
  wallLamp:  { nameLabel: "Wall lamp", var: "wall", d: 0.14, h: 0.16 },
  outdoorLamp:   { nameLabel: "Outdoor lantern", var: "wall", d: 0.14, h: 0.26 },
  outdoorSpot:    { nameLabel: "Outdoor spotlights", var: "mark", line: true, len: 3, seg: 4, d: 0.07 },
  groundLamps: { nameLabel: "Ground lights", var: "mark", line: true, len: 4, seg: 6, d: 0.09 },
};

const HUE = "Philips Hue product sheet, not verified 2026-12-07", GOV = "Govee product page, not verified 2026-12-07", IMAGE = "shape from the Zigbee2MQTT product image 2026-12-08, dimensions approximate";
export const MODELS = [

  { mfr: "Philips", nameLabel: "Hue white A60", nr: ["9290011370", "929002469202", "LWB010", "LWB014", "LWA001", "LWA004"], fam: "lightBulb", d: 0.06, h: 0.11, source: HUE },
  { mfr: "Philips", nameLabel: "Hue White and Color Ambiance E27", nr: ["9290012573A", "9290012574", "9290022166", "LCT015", "LCA001", "LCA002", "LCA003"], fam: "lightBulb", d: 0.062, h: 0.11, source: HUE },
  { mfr: "Philips", nameLabel: "Hue GU10", nr: ["8718696485880", "929001953101", "LCG002", "LTG002", "LWG001", "LWG004"], fam: "spot", d: 0.05, h: 0.057, source: HUE },
  { mfr: "Philips", nameLabel: "Hue P45 (candle bulb)", nr: ["9290024406", "LWE002", "LTE002"], fam: "lightBulb", d: 0.045, h: 0.08, source: HUE },
  { mfr: "Philips", nameLabel: "Hue Go", nr: ["7146060PH", "LLC020"], fam: "shell", d: 0.15, h: 0.085, body: "tiltedShell", source: IMAGE },
  { mfr: "Philips", nameLabel: "Hue Bloom", nr: ["7299760PH", "LLC011", "LLC012"], fam: "shell", d: 0.126, h: 0.12, body: "bloom", source: IMAGE },
  { mfr: "Philips", nameLabel: "Hue LightStrip Plus", nr: ["915005106701", "LST002", "LST001"], fam: "list", len: 2, d: 0.016, h: 0.004, source: HUE },

  { mfr: "Philips", nameLabel: "Hue Play", nr: ["7820130P7", "7820230P7", "LCT024"], fam: "lightBar", d: 0.04, h: 0.25, source: HUE },
  { mfr: "Philips", nameLabel: "Hue Play gradient lightstrip", nr: ["LCX001", "LCX002", "LCX003"], fam: "list", len: 2.5, d: 0.018, h: 0.006, source: HUE },
  { mfr: "Philips", nameLabel: "Hue Outdoor lightstrip", nr: ["LCL001", "LCL002"], fam: "list", len: 5, d: 0.02, h: 0.01, source: HUE },
  { mfr: "Philips", nameLabel: "Hue Iris", nr: ["LCT012", "LLC010", "LCI001"], fam: "shell", d: 0.15, h: 0.15, source: HUE },
  { mfr: "Philips", nameLabel: "Hue Signe floor lamp", nr: ["915005987001", "LCT020", "LCX004"], fam: "cornerLamp", d: 0.25, h: 1.45, source: HUE },
  { mfr: "Philips", nameLabel: "Hue Lily outdoor spotlight", nr: ["1741430P7", "LCS001"], fam: "outdoorSpot", len: 0.5, seg: 1, d: 0.07, source: HUE },

  { mfr: "Govee", nameLabel: "Govee H600D GU10-spot", nr: ["H600D"], fam: "spot", d: 0.05, h: 0.057, source: "Govee product page (EU) 2026-12-08: H600D is a GU10 spot; dimensions from the shape family" },
  { mfr: "Govee", nameLabel: "Govee H6022 table lamp", nr: ["H6022"], fam: "tableLamp", d: 0.109, h: 0.224, body: "cylinder", source: "Matter registry and resellers 2026-12-08: 10.9 × 10.9 × 22.4 cm, cylinder" },
  { mfr: "Govee", nameLabel: "Govee H60A1 ceiling light", nr: ["H60A1", "H60A0"], fam: "panel", d: 0.305, h: 0.03, source: "Govee product page (round, 12 inch) and retailer (3 cm thick) for H60A1 2026-12-08; H60A0 not checked" },
  { mfr: "Govee", nameLabel: "Govee H6172 outdoor LED strip", nr: ["H6172"], fam: "list", len: 10, d: 0.012, h: 0.005, body: "list", source: "Govee product image for the series (H6173/H6175/H6176) 2026-12-08: flat strip in transparent silicone; width estimated" },
  { mfr: "Govee", nameLabel: "Govee H61BC LED strip", nr: ["H61BC"], fam: "list", len: 10, d: 0.012, h: 0.004, source: "Govee product page 2026-12-08: 10 m; width approximate" },
  { mfr: "Govee", nameLabel: "Govee H61BE LED strip", nr: ["H61BE"], fam: "list", len: 20, d: 0.012, h: 0.004, source: "Govee product page 2026-12-08: 20 m; width approximate" },
  { mfr: "Govee", nameLabel: "Govee H7020 outdoor string lights", nr: ["H7020", "H7021"], fam: "lightString", len: 15, seg: 15, d: 0.05, body: "pear", source: "Govee H7020: 15 m, 15 lights; shape from product image 2026-12-08" },
  ...[["H7037", 15, "Govee H7037 Outdoor String Lights 2"], ["H7038", 30, "Govee H7038 Outdoor String Lights 2"], ["H7039", 45, "Govee H7039 Outdoor String Lights 2"]].map(([nr, m, nameLabel]) => ({ mfr: "Govee", nameLabel, nr: [nr], fam: "lightString", len: m, seg: m, d: 0.064, body: "taper", source: "Govee product page 2026-12-08: one light per meter; shape from product image" })),
  { mfr: "Govee", nameLabel: "Govee H7051 ground lights", nr: ["H7051"], fam: "groundLamps", len: 15, seg: 15, d: 0.045, body: "groundLayer", source: "Govee comparison image on the H7052 product page 2026-12-08 (Outdoor Ground Lights, older): low puck Ø 4.5 cm with cable clips. Length 15.3 m from the product page; number of lights estimated" },
  { mfr: "Govee", nameLabel: "Govee H7052 ground lights", nr: ["H7052", "H7053"], fam: "groundLamps", len: 14, seg: 15, d: 0.044, body: "mark", source: "Govee product page 2026-12-08: 15 lights on 15 m (H7053: 30 on 30 m), black spike 7.4 cm; puck Ø 4.4 × 2.6 cm according to retailer" },
  { mfr: "Govee", nameLabel: "Govee H7094 outdoor spotlights", nr: ["H7093", "H7094"], fam: "outdoorSpot", len: 3, seg: 4, d: 0.067, body: "spot", source: "Govee product page (Product Size) 2026-12-08: housing 10.2 cm, spike 15 cm; diameter from the image and the owner's photo" },
  { mfr: "Govee", nameLabel: "Govee H70A1 outdoor LED strip", nr: ["H70A1", "H70A2", "H70A3"], fam: "list", len: 10, d: 0.012, h: 0.004, body: "list", source: "Govee product page 2026-12-08: 10 m per roll, transparent silicone tube; width approximate" },
  ...[["H70C1", 10, "Govee H70C1 Christmas lights"], ["H70C2", 20, "Govee H70C2 Christmas lights"]].map(([nr, m, nameLabel]) => ({ mfr: "Govee", nameLabel, nr: [nr], fam: "lightString", len: m, seg: m * 10, d: 0.01, body: "dot", source: "Govee product page and TechRadar 2026-12-08: 10 small square beads per meter; bead size estimated" })),

  { mfr: "IKEA", nameLabel: bulbFamily + " E27", nr: ["LED1623G12", "LED1836G9", "LED1934G3"], fam: "lightBulb", d: 0.06, h: 0.12, source: IMAGE },
  { mfr: "IKEA", nameLabel: bulbFamily + " GU10", nr: ["LED1537R6", "LED1739R5"], fam: "spot", d: 0.05, h: 0.057, source: IMAGE },
  { mfr: "IKEA", nameLabel: "IKEA STOFTMOLN 24 cm", nr: ["T2035"], fam: "panel", d: 0.24, h: 0.066, source: IMAGE },
  { mfr: "Lidl", nameLabel: "Livarno Home floor lamp (rod)", nr: ["14158704L"], fam: "cornerLamp", d: 0.22, h: 1.4, source: IMAGE },
  { mfr: "Lidl", nameLabel: "Livarno Home E14 candle bulb", nr: ["HG07834B", "HG09155B", "HG08131B"], fam: "lightBulb", d: 0.037, h: 0.108, body: "crown", source: IMAGE },
  { mfr: "Lidl", nameLabel: "Livarno E27", nr: ["HG07834C", "HG09155C", "HG08131C", "HG06462A"], fam: "lightBulb", d: 0.06, h: 0.115, source: IMAGE },
  { mfr: "Lidl", nameLabel: "Livarno Home GU10", nr: ["HG07834A", "HG09155A", "HG08131A"], fam: "spot", d: 0.05, h: 0.057, source: IMAGE },
  { mfr: "Lidl", nameLabel: "Livarno Home LED strip 2 m", nr: ["HG06104A"], fam: "list", len: 2, d: 0.01, h: 0.004, source: "Zigbee2MQTT's device list: 2 m; width approximate" },
  { mfr: "Nous", nameLabel: "Nous P3Z E27", nr: ["P3Z"], fam: "lightBulb", d: 0.06, h: 0.115, source: IMAGE },
  { mfr: "Lidl", nameLabel: "Livarno Home floodlight outdoors", nr: ["HG08010"], fam: "outdoorSpot", len: 0.5, seg: 1, d: 0.158, body: "spotlight", source: "Lidl HG08010 manual: 15.8 × 19.8 × 4.6 cm. Shape from product image (zigbee.blakadder.com) 2026-12-08" },

  { mfr: "Govee", nameLabel: "Govee light bars", nr: ["H6046", "H6047", "H6056", "H604A"], fam: "lightBar", d: 0.05, h: 0.3, source: GOV },
  { mfr: "Govee", nameLabel: "Govee floor lamp (corner)", nr: ["H6072", "H6076", "H607C", "H6079"], fam: "cornerLamp", d: 0.22, h: 1.37, source: GOV },
  { mfr: "Govee", nameLabel: "Govee table lamp", nr: ["H6020"], fam: "tableLamp", d: 0.15, h: 0.3, source: GOV },
  { mfr: "Govee", nameLabel: "Govee light bulb", nr: ["H6001", "H6003", "H6004", "H6008", "H6009"], fam: "lightBulb", d: 0.06, h: 0.11, source: GOV },
];

const SERIES_LIST = [
  { re: /^H61[0-9A-F]{2}$/i, fam: "list", text: "Govee H61xx are LED strips" },
  { re: /^H60[0-1][0-9A-F]$/i, fam: "lightBulb", text: "Govee H600x are light bulbs" },
  { re: /^H607[0-9A-F]$/i, fam: "cornerLamp", text: "Govee H607x are floor lamps" },
  { re: /^H604[0-9A-F]$/i, fam: "lightBar", text: "Govee H604x are light bars" },
  { re: /^H60A[0-9A-F]$/i, fam: "panel", text: "Govee H60Ax are ceiling lights" },
  { re: /^H70[23][0-9A-F]$/i, fam: "lightString", text: "Govee H702x–H703x are string lights" },
  { re: /^H705[0-9A-F]$/i, fam: "groundLamps", text: "Govee H705x are ground lamps" },
  { re: /^H70[69][0-9A-F]$/i, fam: "outdoorSpot", text: "Govee H706x/H709x are outdoor spotlights" },
  { re: /^H70[AB][0-9A-F]$/i, fam: "list", text: "Govee H70Ax are outdoor LED strips" },
  { re: /^L[CTW][AB]\d/i, fam: "lightBulb", text: "Hue LxA/LxB are bulbs" },
  { re: /^L[CTW]G\d/i, fam: "spot", text: "Hue LxG are GU10 spotlights" },
  { re: /^L[CTW]E\d/i, fam: "lightBulb", text: "Hue LxE are pendant lights" },
  { re: /^L[CTW]V\d|^LWO\d/i, fam: "lightBulb", text: "Hue LxV/LWO are filament bulbs" },
  { re: /^LST|^LCL|^LCX/i, fam: "list", text: "Hue LST/LCL/LCX are lightstrips" },
  { re: /^L[CTW]C\d|^L[CTW]F\d|^L[CTW]P\d/i, fam: "panel", text: "Hue LxC/LxF/LxP are ceiling and panel lights" },
];

const TEXT = [
  [/strip|lightstrip|list/i, "list"], [/gu10|mr16|spot(?!light)/i, "spot"], [/floor|golv/i, "floorLamp"], [/table|bord/i, "tableLamp"],
  [/ceiling|panel|tak/i, "panel"], [/string|slinga/i, "lightString"], [/spotlight|flood/i, "outdoorSpot"], [/bulb|(e27|e26|e14|b22|a60|g9)|candle/i, "lightBulb"],
];

const NAME = [
  [/ledlist|led-list|\blist|sockel|lightstrip|strip/i, "list"], [/slinga/i, "lightString"], [/marklamp/i, "groundLamps"], [/strålkastare|stralkastare|spotlights? (vid|i) träd|tradet/i, "outdoorSpot"],
  [/golv/i, "floorLamp"], [/hörn|horn|stav/i, "cornerLamp"], [/spot/i, "spot"], [/vägg|vagg/i, "wallLamp"], [/lykta/i, "outdoorLamp"],
  [/byrå|byra|bord|fönster|fonster|hylla|bänk|bank/i, "tableLamp"], [/tak/i, "lightBulb"],
];

/* English names, word by word. A PLACE says where the lamp is, a KIND is a lamp of its own. "Strip" and "spot" are the same word in both languages and are in NAME. */
const PLACE = { floor: "floorLamp", table: "tableLamp", desk: "tableLamp", bedside: "tableLamp", nightstand: "tableLamp", dresser: "tableLamp", bench: "tableLamp", shelf: "tableLamp", bookshelf: "tableLamp", bookcase: "tableLamp", window: "tableLamp", windowsill: "tableLamp",
  wall: "wallLamp", ceiling: "lightBulb", corner: "cornerLamp", path: "groundLamps", pathway: "groundLamps" };
const KIND = { string: "lightString", strings: "lightString", fairy: "lightString", lantern: "outdoorLamp", lanterns: "outdoorLamp", flood: "outdoorSpot", floods: "outdoorSpot", floodlight: "outdoorSpot", floodlights: "outdoorSpot",
  pendant: "lightBulb", pendants: "lightBulb", sconce: "wallLamp", sconces: "wallLamp" };
const LAMP = /^(lamps?|lights?|led)$/, own = (o, w) => (Object.hasOwn(o, w) ? o[w] : null);
/** The shape an English name tells of, or null. sure = the word belongs to the lamp ("table lamp by the wall"), otherwise it only says where it is ("lamp by the wall"). */
function englishShape(name) {
  const text = String(name || "").toLowerCase().replace(/[_.]+/g, " ").replace(/\b(ground|first|second|third|top|upper|lower|main|1st|2nd|3rd) floor\b|\bfloor \d+\b/g, "|");   // a storey, not a floor lamp
  if (/strips?\b/.test(text)) return null;
  if (/\bspot(light)?s?\b/.test(text)) return /\b(tree|garden) spot|\bspot(light)?s? (by|in|on|at|under) the (\w+ )?tree\b/.test(text) ? { fam: "outdoorSpot", sure: true } : null;
  const runs = [[]];   // words that stand together: "wall string lights" is one lamp, "table lamp by the wall" is a lamp and a place
  for (const w of text.match(/[^\s\-,/()]+/g) || []) { if (own(PLACE, w) || own(KIND, w) || LAMP.test(w)) runs[runs.length - 1].push(w); else if (runs[runs.length - 1].length) runs.push([]); }
  let where = null;
  for (const run of runs) {
    const kind = run.filter((w) => own(KIND, w)).pop(), place = run.filter((w) => own(PLACE, w)), last = place.filter((w) => w !== "corner").pop() || place[0];
    if (kind) return { fam: /^lantern/.test(kind) && last && PLACE[last] === "tableLamp" ? "tableLamp" : KIND[kind], sure: true };
    if (!last) continue;
    if (run.slice(run.indexOf(last)).some((w) => LAMP.test(w))) return { fam: PLACE[last], sure: true };
    where ||= { fam: PLACE[last], sure: false };
  }
  return where;
}
/* A Swedish name: the word the lamp is made of ("taklampa") goes before the place it is at ("över matbordet"). A light of its own kind, such as a strip or a spot, is still found by NAME. */
const LAMP_WORD = /(tak|bords?|golv|vägg|vagg|fönster|fonster|hörn|horn|\bstav|byrå|byra|bänk|bank|hyll?)(?:lamp|belysning|ljus|armatur|[ -]lamp(?:a|an|or|orna)\b)/, HANGING = /pendel|plafond|(ljus|kristall|tak)kron/;
const MADE_OF = { tak: "lightBulb", golv: "floorLamp", vägg: "wallLamp", vagg: "wallLamp", hörn: "cornerLamp", horn: "cornerLamp", stav: "cornerLamp" };   // the rest stand on something
const WHERE = /(^|\s)(över|over|ovanför|ovanfor|ovan|vid|på|pa|i|under|bakom|bredvid|intill|mot|hos|till|från|fran|nära|nara|framför|framfor|mellan|utanför|utanfor|runt|längs|langs|med(?!\s+spot))(?=\s|$).*/;
const PLACED = new Set(["floorLamp", "cornerLamp", "wallLamp", "tableLamp", "lightBulb"]);
function swedishShape(name) {
  const all = String(name || "").toLowerCase().replace(/[_.]+/g, " ").split(","), lamp = all.map((s) => s.replace(WHERE, "")).join(" ");
  const text = /lamp|belysning|ljus|armatur|spot|slinga|list|strip|lykta|kastare|pendel|plafond|kron/.test(lamp) ? lamp : all.join(" "), kind = NAME.find(([re]) => re.test(text));   // "Vid bordet: taklampa" has the lamp last
  if (kind && !PLACED.has(kind[1])) return null;
  const word = LAMP_WORD.exec(text);
  return word ? own(MADE_OF, word[1]) || "tableLamp" : HANGING.test(text) ? "lightBulb" : null;
}
/* What can be where its owner has saved it. At a height of its own nothing new is put: it could end up in the air. */
const FITS = { roof: ["roof"], wall: ["wall"], floor: ["floor", "surface"], auto: ["floor", "surface"] };
function shapeByName(name, saved) {
  const fits = (fam) => fam && (!saved || (own(FITS, saved) || []).includes(FAMILIES[fam].var)), home = saidAtHome("lamps", name)?.kind; if (fits(home)) return home;   // the language of the home, home-words.js
  const made = swedishShape(name); if (fits(made)) return made;
  const sv = NAME.find(([re]) => re.test(name || "")), en = saved === "roof" ? null : englishShape(name); if (en && en.sure) return en.fam;
  const word = wordOf("lamp", name); if (fits(word)) return word;   // the other languages
  const place = word || sv || en ? null : wordOf("place", name);
  return sv ? sv[1] : en ? en.fam : fits(place) ? place : null;
}

const NR = new Map(); for (const r of MODELS) for (const n of r.nr) NR.set(n.toUpperCase(), r);

export const modelRefRow = (nr) => { const s = String(nr).toUpperCase(), all = rows(), k = all && all[s]; return NR.get(s) || (k && k[4] && FAMILIES[k[0]] ? { fam: k[0], body: k[4], ...variantMeasure(k[0], k[4]) } : null); };

/* The whole catalogue (names, sources, links) is only fetched for a search or for the details of a lamp. To draw a lamp SHAPE is enough: the same
   rows without the name and the source, from the small file that tests/lamp-catalogue-shapes.mjs writes. */
let CAT = null, catP = null, SHAPE = null, shapeP = null, COLD = {}, REF = [], SIDES = {}, ZM = {};
const SOURCES = { z: "Zigbee2MQTT device list", g: "govee2mqtt", gp: "Govee product page", gt: "Govee specifications", gw: "a search result or certification list", gb: "product image", gs: "Govee SKU series", "g?": "" };
const rows = () => CAT || SHAPE, address = (file) => new URL(file + new URL(import.meta.url).search, import.meta.url);
/* The numbers of a row stand in order. The small letter before each says how many characters it shares with the number before (a = none, b = one), and the rest
   follows: "aLWA001f4" is LWA001 and LWA004. A browser may still have the older file (j.shapes), where | stands between whole numbers. */
function shapeRows(j) {
  const out = {};
  for (const [fam, code, len, body, count, numbers] of j.rows || j.shapes) {
    const row = [fam, code, "", len, body, count]; let nr = "";
    if (j.rows) for (const [, same, rest] of numbers.matchAll(/([a-z])([^a-z]*)/g)) out[nr = nr.slice(0, same.charCodeAt(0) - 97) + rest] = row;
    else for (nr of numbers.split("|")) out[nr] = row;
  }
  return out;
}
export function loadShapes() {
  if (rows()) return Promise.resolve(rows());
  return (shapeP ||= fetch(address("./lamp-catalog-shapes.json")).then((r) => (r.ok ? r.json() : null)).then((j) => {
    return (SHAPE = shapeRows(j));
  }).catch(() => { shapeP = null; return loadCatalog(); }));   // without the small file the whole catalogue still answers
}
export function loadCatalog() {
  if (CAT) return Promise.resolve(CAT);
  return (catP ||= fetch(address("./lamp-catalog.json")).then((r) => (r.ok ? r.json() : null))
    .then((j) => { if (!j || !j.k) throw new Error("no catalogue"); COLD = j.sources && typeof j.sources === "object" ? j.sources : {}; REF = Array.isArray(j.r) ? j.r : []; SIDES = j.sides || {}; ZM = j.zm || {}; return (CAT = j.k); })
    .catch(() => { catP = null; return {}; }));
}
const catKey = (nr) => (CAT && nr && parts(String(nr)).find((s) => CAT[s])) || null, catRow = (nr) => { const s = catKey(nr); return s ? CAT[s] : null; };

export function formSource(nr) {
  const r = nr && NR.get(String(nr).toUpperCase());
  if (r) return { code: "m", text: say("Source: {a}.", { a: say(r.source) }), url: "", date: "" };
  const k = catRow(nr); if (!k) return null;
  const code = k[1], ref = Number.isInteger(k[6]) && Array.isArray(REF[k[6]]) ? REF[k[6]] : null, s = catKey(nr), side = SIDES[code] || "",
    adr = code === "g?" ? "" : (ref && /^https:/.test(ref[1]) && ref[1]) || (side.endsWith("=") ? side + encodeURIComponent(ZM[s] || s) : side), url = /^https:\/\/[^\s"<>]+$/.test(adr) ? adr : "", date = ref && typeof ref[2] === "string" ? ref[2] : "";
  const var_ = (ref && typeof ref[0] === "string" && ref[0]) || COLD[code] || SOURCES[code] || "";
  const text = code === "gb" ? say(date ? "The shape has been checked against the product image {a}." : "The shape has been checked against the product image.", { a: date })
    : code === "gs" ? say("{a}, not checked against an image.", { a: say(COLD.gs || "Estimated from the model series") })
    : code === "g?" ? "No source shows what the light looks like, so the shape is a guess."
    : say("Type based on {a}. The details are approximate.", { a: say(var_ || "the lamp catalogue") });
  const search = !!url && !(ref && url === ref[1]) && /[?&]q=/.test(side);
  return { code, text, url, date, search };
}
export const catalogEntries = () => CAT;
const parts = (t) => { const s = t.trim().toUpperCase(); return [s, ...s.split(/\s*\/\s*/).filter((x) => x && x !== s)]; };

/** What a lamp looks like: what somebody has chosen, then the model, then the name. saved = how its owner has saved it (roof, wall, floor, auto or own): a new reading of the name does not leave it in the air. */
export function feelAgain(device, nameLabel, choice, saved) {
  const e = choice && typeof choice.nr === "string" ? { model: choice.nr } : device || {}, known = [e.model_id, e.model].filter((t) => typeof t === "string" && t.trim()),
    look = /^\s*\d{1,5}\s*$/.test(known[0]) ? [...known].reverse() : known;   // a short number (LIFX and Matter count their products) says less than the name of the model
  let fam = null, rad = null, level = "guess", text = "";
  for (const t of look) { for (const s of parts(t)) { rad = NR.get(s); if (rad) break; } if (rad) break; }
  if (rad) { fam = rad.fam; level = "known"; text = `${rad.nameLabel} (${known[0]})`; }
  let cat = null, catLen = null, catNr = null, catExtra = {};
  const all = rows();
  if (!fam && all) for (const t of look) { for (const s of parts(t)) { cat = all[s]; if (cat) { catNr = s; break; } } if (cat) break; }
  if (cat && FAMILIES[cat[0]]) {
    fam = cat[0]; catLen = Number.isFinite(cat[3]) ? cat[3] : null;
    if (typeof cat[4] === "string" && cat[4]) catExtra.body = cat[4];
    if (Number.isInteger(cat[5]) && cat[5] > 0 && FAMILIES[fam].seg) catExtra.seg = Math.min(cat[5], 500);
    level = cat[1] === "g?" ? "guess" : cat[1] === "gs" ? "series" : "known";
    const called = cat[2] || [e.manufacturer, known[0]].filter(Boolean).join(" ");
    text = cat[1] === "g?" ? say("{a} is a lamp, but the shape is unknown", { a: called }) : called.toUpperCase().endsWith(known[0].trim().toUpperCase()) ? called : `${called} (${known[0]})`;
  }
  if (!fam) for (const t of known) { const s = SERIES_LIST.find((q) => q.re.test(t.trim())); if (s) { fam = s.fam; level = "series"; text = `${t.trim()} – ${say(s.text)}`; break; } }
  if (!fam && /plug|uttag|switch|dimmer/i.test(known.join(" "))) text = say("{a} is an outlet or a dimmer: the shape is guessed from the name", { a: [e.manufacturer, known[0]].filter(Boolean).join(" ") });
  else if (!fam) for (const t of known) { const m = TEXT.find(([re]) => re.test(t)); if (m) { fam = m[1]; level = "series"; text = say("{a} – shape based on the manufacturer's description", { a: [e.manufacturer, t].filter(Boolean).join(" ") }); break; } }
  if (!fam) { fam = shapeByName(nameLabel, saved) || "lightBulb"; if (!text) text = known.length ? say("{a} not recognised", { a: [e.manufacturer, known[0]].filter(Boolean).join(" ") }) : say("No model given in Home Assistant"); }
  const measure = Object.assign({}, FAMILIES[fam], rad && rad.fam === fam ? pick(rad) : {}, cat && cat[0] === fam ? variantMeasure(fam, catExtra.body, catLen || undefined) : {}, cat && cat[0] === fam ? catExtra : {});
  const picked = choice && FAMILIES[choice.fam] ? choice.fam : null;
  if (picked && picked !== fam) Object.assign(measure, FAMILIES[picked], { body: undefined });
  const f = picked || fam;
  if (choice && Number.isFinite(choice.len) && FAMILIES[f].line) measure.len = choice.len;
  const source = f !== fam ? null : rad ? formSource(rad.nr[0]) : catNr ? formSource(catNr) : null;
  return { fam: f, suggested: fam, body: f === fam ? (rad ? rad.body : catExtra.body) : undefined, measure, level: picked ? "selected" : level, text, source, nr: catNr || undefined };
}
function pick(r) { const o = {}; for (const k of ["d", "h", "len", "seg"]) if (Number.isFinite(r[k])) o[k] = r[k]; if (r.body) o.body = r.body; return o; }

export function heightFor(fam, measure, { outdoor, roof = 2.5 } = {}) {
  const v = FAMILIES[fam].var, h = measure.h || measure.d || 0.1, own = variantHeight(fam, measure.body, h, outdoor, roof);
  if (own != null) return own;
  if (v === "roof") return outdoor ? 2.2 : roof - h / 2 - 0.12;
  if (v === "floor") return 0.02 + h / 2;
  if (v === "surface") return 0.9 + h / 2;
  if (v === "wall") return outdoor ? 2.0 : 1.7;
  if (v === "mark") return 0.12;
  if (v === "list") return outdoor ? 2.3 : 0.12;
  if (v === "lightString") return outdoor ? 2.3 : 2.0;
  return 1;
}

const lathe = (pts, seg = 16) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
function strikeTogether(parts) {
  let n = 0; const gs = parts.map((g) => { const q = g.index ? g.toNonIndexed() : g; if (!q.attributes.normal) q.computeVertexNormals(); n += q.attributes.position.count; return q; });
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3); let o = 0;
  for (const g of gs) { P.set(g.attributes.position.array, o); N.set(g.attributes.normal.array, o); o += g.attributes.position.array.length; g.dispose(); }
  const out = new THREE.BufferGeometry(); out.setAttribute("position", new THREE.BufferAttribute(P, 3)); out.setAttribute("normal", new THREE.BufferAttribute(N, 3));
  out.userData.lengthM = gs.map((g) => g.attributes.position.array.length);
  out.computeBoundingBox(); const c = out.boundingBox.getCenter(new THREE.Vector3()); out.translate(-c.x, -c.y, -c.z); out.computeBoundingBox();
  return out;
}
const at = (g, x, y, z) => { g.translate(x, y, z); return g; };
const cyl = (r1, r2, h, s = 12) => new THREE.CylinderGeometry(r1, r2, h, s);
const glob = (r, s = 10) => new THREE.SphereGeometry(r, s, Math.max(6, s - 4));

const BUILD = {
  lightBulb: ({ d, h }) => { const r = d / 2, s = Math.min(0.0135, r * 0.45), g = lathe([[0, 0], [s, 0], [s, h * 0.25], [r * 0.55, h * 0.4], ...arc(r, h - r, Math.PI * 0.75, 0)]); g.rotateX(Math.PI); return strikeTogether([g]); },
  spot: ({ d, h }) => lathe([[0, h], [0.01, h], [0.01, h * 0.8], [d * 0.3, h * 0.6], [d / 2, h * 0.1], [d / 2, 0], [0, 0]]),
  panel: ({ d, h }) => lathe([[0, h], [d * 0.48, h], [d / 2, h * 0.5], [d * 0.46, 0], [0, 0]], 24),
  list: ({ len, d, h }) => new THREE.BoxGeometry(len, h, d),
  lightString: ({ len, seg = 10, d }) => { const parts = [], n = Math.max(2, seg), said = Math.min(0.25, len * 0.03);
    for (let i = 0; i < n; i++) { const t = n === 1 ? 0.5 : i / (n - 1), x = -len / 2 + t * len, y = -4 * said * t * (1 - t); parts.push(at(glob(d / 2, 6), x, y - d * 0.6, 0)); }
    for (let i = 0; i < 24; i++) { const t0 = i / 24, t1 = (i + 1) / 24, y0 = -4 * said * t0 * (1 - t0), y1 = -4 * said * t1 * (1 - t1), dx = len / 24;
      const b = new THREE.BoxGeometry(Math.hypot(dx, y1 - y0), 0.006, 0.006); b.rotateZ(Math.atan2(y1 - y0, dx)); parts.push(at(b, -len / 2 + (t0 + t1) / 2 * len, (y0 + y1) / 2, 0)); }
    return strikeTogether(parts); },
  floorLamp: ({ d, h }) => strikeTogether([at(cyl(0.14, 0.15, 0.025, 16), 0, 0.0125, 0), at(cyl(0.012, 0.012, h - 0.3, 8), 0, (h - 0.3) / 2, 0), at(cyl(d * 0.3, d / 2, 0.32, 16), 0, h - 0.16, 0)]),
  cornerLamp: ({ d, h }) => strikeTogether([at(cyl(d / 2, d / 2, 0.02, 16), 0, 0.01, 0), at(new THREE.BoxGeometry(0.035, h - 0.02, 0.035), 0.02, h / 2, 0)]),
  tableLamp: ({ d, h }) => strikeTogether([at(cyl(d * 0.25, d * 0.28, 0.02, 14), 0, 0.01, 0), at(cyl(0.008, 0.008, h * 0.55, 6), 0, h * 0.3, 0), at(cyl(d * 0.38, d / 2, h * 0.42, 16), 0, h * 0.79, 0)]),
  shell: ({ d, h }) => lathe([[0, h], ...arc(d / 2, 0, Math.PI / 2, 0).map(([x, y]) => [x, y * (h / (d / 2))]).reverse(), [d / 2, 0], [0, 0]], 18),
  lightBar: ({ d, h }) => strikeTogether([at(new THREE.BoxGeometry(d * 1.6, 0.012, d * 1.6), 0, 0.006, 0), at(new THREE.BoxGeometry(d, h, d), 0, h / 2 + 0.012, 0)]),
  wallLamp: ({ d, h }) => strikeTogether([at(new THREE.BoxGeometry(0.1, 0.1, 0.02), 0, h / 2, -0.06), at(cyl(d * 0.35, d / 2, h, 14), 0, h / 2, 0.02)]),
  outdoorLamp: ({ d, h }) => strikeTogether([at(new THREE.BoxGeometry(d, h * 0.7, d), 0, h * 0.35, 0), at(new THREE.ConeGeometry(d * 0.6, h * 0.3, 4), 0, h * 0.85, 0)]),
  outdoorSpot: ({ len, seg = 1, d }) => strikeTogether(rad(len, seg, (x) => [at(cyl(0.008, 0.008, 0.15, 6), x, 0.075, 0), at((() => { const g = cyl(d / 2, d * 0.35, d * 1.4, 12); g.rotateX(-0.9); return g; })(), x, 0.17, 0.02)])),
  groundLamps: ({ len, seg = 4, d }) => strikeTogether(rad(len, seg, (x) => [at(cyl(0.008, 0.008, 0.12, 6), x, 0.06, 0), at(cyl(d / 2, d * 0.4, 0.05, 12), x, 0.145, 0)])),
};

const VARIANT = {
  cylinder: ({ d, h }) => strikeTogether([at(cyl(d * 0.42, d * 0.42, 0.012, 24), 0, 0.006, 0), at(cyl(d / 2, d / 2, h - 0.012, 24), 0, h / 2 + 0.006, 0)]),
  crown: ({ d, h }) => { const r = d / 2, g = lathe([[0, 0], [0.007, 0], [0.007, h * 0.2], [r * 0.6, h * 0.24], [r * 0.85, h * 0.4], [r, h * 0.55], [r * 0.9, h * 0.72], [r * 0.55, h * 0.89], [r * 0.2, h * 0.98], [0, h]]); g.rotateX(Math.PI); return g; },
  tiltedShell: ({ d, h }) => { const r = d / 2, g = lathe([...arc(r, 0, Math.PI, Math.PI / 2).map(([x, y]) => [x, y * (h / r)]), [r * 0.94, 0], [0, -0.006]], 24); g.rotateX(0.87); return g; },
  bloom: () => { const g = lathe([[0, 0], [0.028, 0], [0.063, 0.062], [0.063, 0.072], [0.055, 0.072], [0.05, 0.064], [0, 0.064]], 24); g.rotateX(0.87); return strikeTogether([at(g, 0, 0.052, 0), at(cyl(0.02, 0.034, 0.055, 12), 0, 0.0275, 0)]); },
};
function arc(r, cy, a0, a1, n = 8) { const out = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * (i / n); out.push([Math.max(0, r * Math.sin(a)), cy + r * Math.cos(a)]); } return out; }
function rad(len, seg, f) { const out = [], n = Math.max(1, seg); for (let i = 0; i < n; i++) out.push(...f(n === 1 ? 0 : -len / 2 + (i / (n - 1)) * len)); return out; }

export function buildGeometry(fam, measure) {
  const body = measure && measure.body, M = Object.assign({}, FAMILIES[fam] || FAMILIES.lightBulb, measure), v = variant(fam, body);
  if (v) { const { k, l } = v(M), g = strikeTogether([...k, ...l]); g.userData.lightFrom = k.length; return g; }
  const f = (!FAMILIES[fam]?.line && VARIANT[body]) || BUILD[fam] || BUILD.lightBulb, g = f(M);
  return g.attributes.uv || g.index ? strikeTogether([g]) : g;
}

