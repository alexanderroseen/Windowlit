import { translateData } from "./sv2en.js";
// 29b2: lampor efter modellnummer. En lampa som läggs till i HA (och inte är ritad i husmodellen) känns igen på enhetens
// modellnummer (Govee "H…" via govee2mqtt, Hue via Zigbee2MQTT eller Hue-bryggan) och ritas som rätt formfamilj direkt.
// Formfamiljer med mått + en datatabell modellnummer → familj, mått, segment – inga nedladdade produktmodeller eller logotyper.
// Tabellen är öppen data (29c): fyll gärna på. Mått i meter. "kalla" säger varifrån måtten kommer; "ej kontrollerat" = ungefärligt.
// Igenkänning i tre nivåer: "kand" (rad i tabellen), "serie" (modellnumrets serie eller tillverkarens modelltext), "gissning" (namnet).
import * as THREE from "../three.module.min.js";
import { variant, variantHeight, variantMeasure } from "./lampvarianter.js";   // LM-5e

// ---------- formfamiljer ----------
// d = diameter/bredd, h = höjd, len = längd (linjära), seg = antal ljuspunkter längs linjen. var: "tak" | "golv" | "yta" | "vagg" | "mark" | "list"
export const FAMILIES = {
  lightBulb:  { nameLabel: "Glödlampa", var: "roof", d: 0.06, h: 0.11 },
  spot:       { nameLabel: "Spot", var: "roof", d: 0.05, h: 0.057 },
  panel:      { nameLabel: "Taklampa (platt)", var: "roof", d: 0.3, h: 0.06 },
  list:       { nameLabel: "LED-list", var: "list", line: true, len: 2, d: 0.016, h: 0.004, hidden: true },
  lightString:     { nameLabel: "Ljusslinga", var: "lightString", line: true, len: 10, seg: 15, d: 0.05 },
  floorLamp:  { nameLabel: "Golvlampa", var: "floor", d: 0.4, h: 1.5 },
  cornerLamp:  { nameLabel: "Hörnlampa (stav)", var: "floor", d: 0.22, h: 1.4 },
  tableLamp: { nameLabel: "Bordslampa", var: "surface", d: 0.26, h: 0.4 },
  shell:       { nameLabel: "Liten lampa (skål)", var: "surface", d: 0.15, h: 0.09 },
  lightBar:  { nameLabel: "Ljusstång", var: "surface", d: 0.045, h: 0.25 },
  wallLamp:  { nameLabel: "Vägglampa", var: "wall", d: 0.14, h: 0.16 },
  outdoorLamp:   { nameLabel: "Utelykta", var: "wall", d: 0.14, h: 0.26 },
  outdoorSpot:    { nameLabel: "Utespotar", var: "mark", line: true, len: 3, seg: 4, d: 0.07 },
  groundLamps: { nameLabel: "Marklampor", var: "mark", line: true, len: 4, seg: 6, d: 0.09 },
};

// ---------- datatabell: modellnummer → familj ----------
// nr = modellnummer (HA:s model_id eller model). Husets egna modeller först, sedan vanliga, sedan resten.
const HUE = "Philips Hue produktblad, ej kontrollerat 2026-12-07", GOV = "Govee produktsida, ej kontrollerat 2026-12-07", IMAGE = "formen ur Zigbee2MQTT:s produktbild 2026-12-08, måtten ungefärliga";
export const MODELS = [
  // Philips Hue – husets egna
  { mfr: "Philips", nameLabel: "Hue white A60", nr: ["9290011370", "929002469202", "LWB010", "LWB014", "LWA001", "LWA004"], fam: "lightBulb", d: 0.06, h: 0.11, source: HUE },
  { mfr: "Philips", nameLabel: "Hue White and Color Ambiance E27", nr: ["9290012573A", "9290012574", "9290022166", "LCT015", "LCA001", "LCA002", "LCA003"], fam: "lightBulb", d: 0.062, h: 0.11, source: HUE },
  { mfr: "Philips", nameLabel: "Hue GU10", nr: ["8718696485880", "929001953101", "LCG002", "LTG002", "LWG001", "LWG004"], fam: "spot", d: 0.05, h: 0.057, source: HUE },
  { mfr: "Philips", nameLabel: "Hue P45 (krona)", nr: ["9290024406", "LWE002", "LTE002"], fam: "lightBulb", d: 0.045, h: 0.08, source: HUE },
  { mfr: "Philips", nameLabel: "Hue Go", nr: ["7146060PH", "LLC020"], fam: "shell", d: 0.15, h: 0.085, body: "tiltedShell", source: IMAGE },
  { mfr: "Philips", nameLabel: "Hue Bloom", nr: ["7299760PH", "LLC011", "LLC012"], fam: "shell", d: 0.126, h: 0.12, body: "bloom", source: IMAGE },
  { mfr: "Philips", nameLabel: "Hue LightStrip Plus", nr: ["915005106701", "LST002", "LST001"], fam: "list", len: 2, d: 0.016, h: 0.004, source: HUE },
  // Philips Hue – vanliga
  { mfr: "Philips", nameLabel: "Hue Play", nr: ["7820130P7", "7820230P7", "LCT024"], fam: "lightBar", d: 0.04, h: 0.25, source: HUE },
  { mfr: "Philips", nameLabel: "Hue Play gradient lightstrip", nr: ["LCX001", "LCX002", "LCX003"], fam: "list", len: 2.5, d: 0.018, h: 0.006, source: HUE },
  { mfr: "Philips", nameLabel: "Hue Outdoor lightstrip", nr: ["LCL001", "LCL002"], fam: "list", len: 5, d: 0.02, h: 0.01, source: HUE },
  { mfr: "Philips", nameLabel: "Hue Iris", nr: ["LCT012", "LLC010", "LCI001"], fam: "shell", d: 0.15, h: 0.15, source: HUE },
  { mfr: "Philips", nameLabel: "Hue Signe golvlampa", nr: ["915005987001", "LCT020", "LCX004"], fam: "cornerLamp", d: 0.25, h: 1.45, source: HUE },
  { mfr: "Philips", nameLabel: "Hue Lily utespot", nr: ["1741430P7", "LCS001"], fam: "outdoorSpot", len: 0.5, seg: 1, d: 0.07, source: HUE },
  // Govee – husets egna (familj ur hur lampan används i huset; måtten ungefärliga)
  { mfr: "Govee", nameLabel: "Govee H600D GU10-spot", nr: ["H600D"], fam: "spot", d: 0.05, h: 0.057, source: "Govee produktsida (EU) 2026-12-08: H600D är en GU10-spot; måtten från formfamiljen" },
  { mfr: "Govee", nameLabel: "Govee H6022 bordslampa", nr: ["H6022"], fam: "tableLamp", d: 0.109, h: 0.224, body: "cylinder", source: "Matter-registret och återförsäljare 2026-12-08: 10,9 × 10,9 × 22,4 cm, cylinder" },
  { mfr: "Govee", nameLabel: "Govee H60A1 taklampa", nr: ["H60A1", "H60A0"], fam: "panel", d: 0.305, h: 0.03, source: "Govee produktsida (rund, 12 tum) och återförsäljare (3 cm tjock) för H60A1 2026-12-08; H60A0 ej kontrollerad" },
  { mfr: "Govee", nameLabel: "Govee H6172 LED-list ute", nr: ["H6172"], fam: "list", len: 10, d: 0.012, h: 0.005, body: "list", source: "Govee produktbild för serien (H6173/H6175/H6176) 2026-12-08: platt list i genomskinlig silikon; bredden uppskattad" },
  { mfr: "Govee", nameLabel: "Govee H61BC LED-list", nr: ["H61BC"], fam: "list", len: 10, d: 0.012, h: 0.004, source: "Govee produktsida 2026-12-08: 10 m; bredden ungefärlig" },
  { mfr: "Govee", nameLabel: "Govee H61BE LED-list", nr: ["H61BE"], fam: "list", len: 20, d: 0.012, h: 0.004, source: "Govee produktsida 2026-12-08: 20 m; bredden ungefärlig" },
  { mfr: "Govee", nameLabel: "Govee H7020 ljusslinga ute", nr: ["H7020", "H7021"], fam: "lightString", len: 15, seg: 15, d: 0.05, body: "pear", source: "Govee H7020: 15 m, 15 lampor; formen ur produktbild 2026-12-08" },
  ...[["H7037", 15], ["H7038", 30], ["H7039", 45]].map(([nr, m]) => ({ mfr: "Govee", nameLabel: `Govee ${nr} Outdoor String Lights 2`, nr: [nr], fam: "lightString", len: m, seg: m, d: 0.064, body: "taper", source: "Govee produktsida 2026-12-08: en lampa per meter; formen ur produktbild" })),
  { mfr: "Govee", nameLabel: "Govee H7051 marklampor", nr: ["H7051"], fam: "groundLamps", len: 15, seg: 15, d: 0.045, body: "groundLayer", source: "Govee jämförelsebild på H7052:s produktsida 2026-12-08 (Outdoor Ground Lights, äldre): låg puck Ø 4,5 cm med kabelfästen. Längden 15,3 m ur produktsidan; antalet lampor uppskattat" },
  { mfr: "Govee", nameLabel: "Govee H7052 marklampor", nr: ["H7052", "H7053"], fam: "groundLamps", len: 14, seg: 15, d: 0.044, body: "mark", source: "Govee produktsida 2026-12-08: 15 lampor på 15 m (H7053: 30 på 30 m), svart spett 7,4 cm; pucken Ø 4,4 × 2,6 cm enligt återförsäljare" },
  { mfr: "Govee", nameLabel: "Govee H7094 utespotar", nr: ["H7093", "H7094"], fam: "outdoorSpot", len: 3, seg: 4, d: 0.067, body: "spot", source: "Govee produktsida (Product Size) 2026-12-08: huset 10,2 cm, spettet 15 cm; diametern ur bilden och ägarens foto" },
  { mfr: "Govee", nameLabel: "Govee H70A1 LED-list ute", nr: ["H70A1", "H70A2", "H70A3"], fam: "list", len: 10, d: 0.012, h: 0.004, body: "list", source: "Govee produktsida 2026-12-08: 10 m per rulle, genomskinlig silikonslang; bredden ungefärlig" },
  ...[["H70C1", 10], ["H70C2", 20]].map(([nr, m]) => ({ mfr: "Govee", nameLabel: `Govee ${nr} julslinga`, nr: [nr], fam: "lightString", len: m, seg: m * 10, d: 0.01, body: "dot", source: "Govee produktsida och TechRadar 2026-12-08: 10 små fyrkantiga pärlor per meter; pärlans storlek uppskattad" })),
  // Ikea, Lidl och Nous – husets egna
  { mfr: "IKEA", nameLabel: "IKEA TRÅDFRI E27", nr: ["LED1623G12", "LED1836G9", "LED1934G3"], fam: "lightBulb", d: 0.06, h: 0.12, source: IMAGE },
  { mfr: "IKEA", nameLabel: "IKEA TRÅDFRI GU10", nr: ["LED1537R6", "LED1739R5"], fam: "spot", d: 0.05, h: 0.057, source: IMAGE },
  { mfr: "IKEA", nameLabel: "IKEA STOFTMOLN 24 cm", nr: ["T2035"], fam: "panel", d: 0.24, h: 0.066, source: IMAGE },
  { mfr: "Lidl", nameLabel: "Livarno Home golvlampa (stav)", nr: ["14158704L"], fam: "cornerLamp", d: 0.22, h: 1.4, source: IMAGE },
  { mfr: "Lidl", nameLabel: "Livarno Home E14 kronljus", nr: ["HG07834B", "HG09155B", "HG08131B"], fam: "lightBulb", d: 0.037, h: 0.108, body: "crown", source: IMAGE },
  { mfr: "Lidl", nameLabel: "Livarno E27", nr: ["HG07834C", "HG09155C", "HG08131C", "HG06462A"], fam: "lightBulb", d: 0.06, h: 0.115, source: IMAGE },
  { mfr: "Lidl", nameLabel: "Livarno Home GU10", nr: ["HG07834A", "HG09155A", "HG08131A"], fam: "spot", d: 0.05, h: 0.057, source: IMAGE },
  { mfr: "Lidl", nameLabel: "Livarno Home LED-list 2 m", nr: ["HG06104A"], fam: "list", len: 2, d: 0.01, h: 0.004, source: "Zigbee2MQTT:s enhetslista: 2 m; bredden ungefärlig" },
  { mfr: "Nous", nameLabel: "Nous P3Z E27", nr: ["P3Z"], fam: "lightBulb", d: 0.06, h: 0.115, source: IMAGE },
  { mfr: "Lidl", nameLabel: "Livarno Home strålkastare ute", nr: ["HG08010"], fam: "outdoorSpot", len: 0.5, seg: 1, d: 0.158, body: "spotlight", source: "Lidls manual HG08010: 15,8 × 19,8 × 4,6 cm; formen ur produktbild (zigbee.blakadder.com) 2026-12-08" },
  // Govee – vanliga
  { mfr: "Govee", nameLabel: "Govee ljusstänger", nr: ["H6046", "H6047", "H6056", "H604A"], fam: "lightBar", d: 0.05, h: 0.3, source: GOV },
  { mfr: "Govee", nameLabel: "Govee golvlampa (hörn)", nr: ["H6072", "H6076", "H607C", "H6079"], fam: "cornerLamp", d: 0.22, h: 1.37, source: GOV },
  { mfr: "Govee", nameLabel: "Govee bordslampa", nr: ["H6020"], fam: "tableLamp", d: 0.15, h: 0.3, source: GOV },
  { mfr: "Govee", nameLabel: "Govee glödlampa", nr: ["H6001", "H6003", "H6004", "H6008", "H6009"], fam: "lightBulb", d: 0.06, h: 0.11, source: GOV },
];

// serieregler när numret inte står i tabellen (niva "serie")
const SERIES_LIST = [
  { re: /^H61[0-9A-F]{2}$/i, fam: "list", text: "Govee H61xx är LED-lister" },
  { re: /^H60[0-1][0-9A-F]$/i, fam: "lightBulb", text: "Govee H600x är glödlampor" },
  { re: /^H607[0-9A-F]$/i, fam: "cornerLamp", text: "Govee H607x är golvlampor" },
  { re: /^H604[0-9A-F]$/i, fam: "lightBar", text: "Govee H604x är ljusstänger" },
  { re: /^H60A[0-9A-F]$/i, fam: "panel", text: "Govee H60Ax är taklampor" },
  { re: /^H70[23][0-9A-F]$/i, fam: "lightString", text: "Govee H702x–H703x är ljusslingor" },
  { re: /^H705[0-9A-F]$/i, fam: "groundLamps", text: "Govee H705x är marklampor" },
  { re: /^H70[69][0-9A-F]$/i, fam: "outdoorSpot", text: "Govee H706x/H709x är utespotar" },
  { re: /^H70[AB][0-9A-F]$/i, fam: "list", text: "Govee H70Ax är LED-lister ute" },
  { re: /^L[CTW][AB]\d/i, fam: "lightBulb", text: "Hue LxA/LxB är glödlampor" },
  { re: /^L[CTW]G\d/i, fam: "spot", text: "Hue LxG är GU10-spotar" },
  { re: /^L[CTW]E\d/i, fam: "lightBulb", text: "Hue LxE är kronlampor" },
  { re: /^L[CTW]V\d|^LWO\d/i, fam: "lightBulb", text: "Hue LxV/LWO är glödtrådslampor" },
  { re: /^LST|^LCL|^LCX/i, fam: "list", text: "Hue LST/LCL/LCX är lightstrips" },
  { re: /^L[CTW]C\d|^L[CTW]F\d|^L[CTW]P\d/i, fam: "panel", text: "Hue LxC/LxF/LxP är tak- och panellampor" },
];
// tillverkarens modelltext (t.ex. "TRADFRI bulb GU10", "LED light strip 2m", "LED floor lamp") – samma nivå som serien
const TEXT = [
  [/strip|lightstrip|list/i, "list"], [/gu10|mr16|spot(?!light)/i, "spot"], [/floor|golv/i, "floorLamp"], [/table|bord/i, "tableLamp"],
  [/ceiling|panel|tak/i, "panel"], [/string|slinga/i, "lightString"], [/spotlight|flood/i, "outdoorSpot"], [/bulb|(e27|e26|e14|b22|a60|g9)|candle/i, "lightBulb"],
];
// namnet (svenska) när inget annat finns (niva "gissning")
const NAME = [
  [/ledlist|led-list|\blist|sockel|lightstrip|strip/i, "list"], [/slinga/i, "lightString"], [/marklamp/i, "groundLamps"], [/strålkastare|stralkastare|spotlights? (vid|i) träd|tradet/i, "outdoorSpot"],
  [/golv/i, "floorLamp"], [/hörn|horn|stav/i, "cornerLamp"], [/spot/i, "spot"], [/vägg|vagg/i, "wallLamp"], [/lykta/i, "outdoorLamp"],
  [/byrå|byra|bord|fönster|fonster|hylla|bänk|bank/i, "tableLamp"], [/tak/i, "lightBulb"],
];

const NR = new Map(); for (const r of MODELS) for (const n of r.nr) NR.set(n.toUpperCase(), r);
// handskriven rad, annars katalogradens variant (LM-5): { fam, kropp } – okänd kropp ritas som familjens grundform
export const modelRefRow = (nr) => { const s = String(nr).toUpperCase(), k = CAT && CAT[s]; return NR.get(s) || (k && k[4] && FAMILIES[k[0]] ? { fam: k[0], body: k[4], ...variantMeasure(k[0], k[4]) } : null); };

// ---------- lampkatalogen (fn/lampkatalog.json, ~3 400 modellnummer): Zigbee2MQTT:s enhetslista + Govee (govee2mqtt, homebridge-govee) ----------
// Byggs av projekt/scripts/lampkatalog/ (LASMIG.md). Laddas först när en lampa utan ritad modell finns. Handskrivna MODELLER går före.
// Format 2 (LM-5, projekt/LM5-KATALOG.md): nr -> [fam, källa, namn, längd|null, kropp|null, antal|null, ref|null], kallor = källkodernas text, r = [text, adress, datum]
let CAT = null, catP = null, COLD = {}, REF = [], SIDES = {}, ZM = {};   // LM-17: sida per källa, Zigbee-namn -> produktnummer
const SOURCES = { z: "Zigbee2MQTT:s enhetslista", g: "govee2mqtt", gp: "Govees produktsida", gt: "Govees spec-tabell", gw: "en sökträff eller certifieringslista", gb: "produktbilden", gs: "Govees SKU-serie", "g?": "" };
export function loadCatalog() {
  if (CAT) return Promise.resolve(CAT);
  return (catP ||= fetch(new URL("./lampkatalog.json" + new URL(import.meta.url).search, import.meta.url)).then((r) => (r.ok ? r.json().then(translateData) : null))
    .then((j) => { if (!j || !j.k) throw new Error("ingen katalog"); COLD = j.sources && typeof j.sources === "object" ? j.sources : {}; REF = Array.isArray(j.r) ? j.r : []; SIDES = j.sides || {}; ZM = j.zm || {}; return (CAT = j.k); })
    .catch(() => { catP = null; return {}; }));
}
const catKey = (nr) => (CAT && nr && parts(String(nr)).find((s) => CAT[s])) || null, catRow = (nr) => { const s = catKey(nr); return s ? CAT[s] : null; };
// var formen kommer ifrån, i ord (LM-5): { kod, text, url, datum }. Ingen uppmaning här: panelerna lägger till sin egen. null = okänt nummer
export function formSource(nr) {
  const r = nr && NR.get(String(nr).toUpperCase());
  if (r) return { code: "m", text: `Källa: ${r.source}.`, url: "", date: "" };
  const k = catRow(nr); if (!k) return null;
  const code = k[1], ref = Number.isInteger(k[6]) && Array.isArray(REF[k[6]]) ? REF[k[6]] : null, s = catKey(nr), side = SIDES[code] || "",
    adr = code === "g?" ? "" : (ref && /^https:/.test(ref[1]) && ref[1]) || (side.endsWith("=") ? side + encodeURIComponent(ZM[s] || s) : side), url = /^https:\/\/[^\s"<>]+$/.test(adr) ? adr : "", date = ref && typeof ref[2] === "string" ? ref[2] : "";
  const var_ = (ref && typeof ref[0] === "string" && ref[0]) || COLD[code] || SOURCES[code] || "";
  const text = code === "gb" ? `Formen är kontrollerad mot produktbilden${date ? ` ${date}` : ""}.`
    : code === "gs" ? `${COLD.gs || "Gissad ur modellserien"}, inte kontrollerad mot en bild.`
    : code === "g?" ? "Ingen källa visar hur lampan ser ut, så formen är en gissning."
    : `Typen enligt ${var_ || "lampkatalogen"}. Detaljerna är ungefärliga.`;
  const search = !!url && !(ref && url === ref[1]) && /[?&]q=/.test(side);   // LM-5g: ingen egen adress, länken är en sökning på numret
  return { code, text, url, date, search };
}
export const catalogEntries = () => CAT;   // null = inte hämtad
const parts = (t) => { const s = t.trim().toUpperCase(); return [s, ...s.split(/\s*\/\s*/).filter((x) => x && x !== s)]; };   // "HG07834A/HG09155A" → varje nummer

// enhet = HA:s device ({ manufacturer, model, model_id }), namn = lampans namn, val = sparat val ({ nr, fam, len }); nr (LM-4) går före enhetens modell
export function feelAgain(device, nameLabel, choice) {
  const e = choice && typeof choice.nr === "string" ? { model: choice.nr } : device || {}, known = [e.model_id, e.model].filter((t) => typeof t === "string" && t.trim());
  let fam = null, rad = null, level = "guess", text = "";
  for (const t of known) { for (const s of parts(t)) { rad = NR.get(s); if (rad) break; } if (rad) break; }
  if (rad) { fam = rad.fam; level = "known"; text = `${rad.nameLabel} (${known[0]})`; }
  let cat = null, catLen = null, catNr = null, catExtra = {};
  if (!fam && CAT) for (const t of known) { for (const s of parts(t)) { cat = CAT[s]; if (cat) { catNr = s; break; } } if (cat) break; }
  if (cat && FAMILIES[cat[0]]) {
    fam = cat[0]; catLen = Number.isFinite(cat[3]) ? cat[3] : null;
    if (typeof cat[4] === "string" && cat[4]) catExtra.body = cat[4];   // okänd variant: grundformen ritas (byggGeometri, lampbygge.form)
    if (Number.isInteger(cat[5]) && cat[5] > 0 && FAMILIES[fam].seg) catExtra.seg = Math.min(cat[5], 500);
    level = cat[1] === "g?" ? "guess" : cat[1] === "gs" ? "series" : "known";
    text = cat[1] === "g?" ? `${cat[2]} är en lampa, men formen är okänd` : cat[2].toUpperCase().endsWith(known[0].trim().toUpperCase()) ? cat[2] : `${cat[2]} (${known[0]})`;
  }
  if (!fam) for (const t of known) { const s = SERIES_LIST.find((q) => q.re.test(t.trim())); if (s) { fam = s.fam; level = "series"; text = `${t.trim()} – ${s.text}`; break; } }
  if (!fam && /plug|uttag|switch|dimmer/i.test(known.join(" "))) text = `${[e.manufacturer, known[0]].filter(Boolean).join(" ")} är ett uttag eller en dimmer: formen gissas från namnet`;
  else if (!fam) for (const t of known) { const m = TEXT.find(([re]) => re.test(t)); if (m) { fam = m[1]; level = "series"; text = `${[e.manufacturer, t].filter(Boolean).join(" ")} – formen ur tillverkarens modelltext`; break; } }
  if (!fam) { const m = NAME.find(([re]) => re.test(nameLabel || "")); fam = m ? m[1] : "lightBulb"; if (!text) text = known.length ? `${[e.manufacturer, known[0]].filter(Boolean).join(" ")} känns inte igen` : "Ingen modell angiven i Home Assistant"; }
  const measure = Object.assign({}, FAMILIES[fam], rad && rad.fam === fam ? pick(rad) : {}, cat && cat[0] === fam ? variantMeasure(fam, catExtra.body, catLen || undefined) : {}, cat && cat[0] === fam ? catExtra : {});
  const picked = choice && FAMILIES[choice.fam] ? choice.fam : null;
  if (picked && picked !== fam) Object.assign(measure, FAMILIES[picked], { body: undefined });
  const f = picked || fam;
  if (choice && Number.isFinite(choice.len) && FAMILIES[f].line) measure.len = choice.len;
  const source = f !== fam ? null : rad ? formSource(rad.nr[0]) : catNr ? formSource(catNr) : null;   // vald annan form: källan gäller inte längre
  return { fam: f, suggested: fam, body: f === fam ? (rad ? rad.body : catExtra.body) : undefined, measure, level: picked ? "selected" : level, text, source };
}
function pick(r) { const o = {}; for (const k of ["d", "h", "len", "seg"]) if (Number.isFinite(r[k])) o[k] = r[k]; if (r.body) o.body = r.body; return o; }

// mitthöjd (m över golvet) där lampan hamnar innan någon flyttat den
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

// ---------- geometri (en sammanslagen BufferGeometry med mitten i origo; linjära längs x) ----------
const lathe = (pts, seg = 16) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
function strikeTogether(parts) {
  let n = 0; const gs = parts.map((g) => { const q = g.index ? g.toNonIndexed() : g; if (!q.attributes.normal) q.computeVertexNormals(); n += q.attributes.position.count; return q; });
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3); let o = 0;
  for (const g of gs) { P.set(g.attributes.position.array, o); N.set(g.attributes.normal.array, o); o += g.attributes.position.array.length; g.dispose(); }
  const out = new THREE.BufferGeometry(); out.setAttribute("position", new THREE.BufferAttribute(P, 3)); out.setAttribute("normal", new THREE.BufferAttribute(N, 3));
  out.userData.lengthM = gs.map((g) => g.attributes.position.array.length);   // LM-4: vilken del som lyser (lampbygge.js)
  out.computeBoundingBox(); const c = out.boundingBox.getCenter(new THREE.Vector3()); out.translate(-c.x, -c.y, -c.z); out.computeBoundingBox();
  return out;
}
const at = (g, x, y, z) => { g.translate(x, y, z); return g; };
const cyl = (r1, r2, h, s = 12) => new THREE.CylinderGeometry(r1, r2, h, s);
const glob = (r, s = 10) => new THREE.SphereGeometry(r, s, Math.max(6, s - 4));

const BUILD = {
  lightBulb: ({ d, h }) => { const r = d / 2, s = Math.min(0.0135, r * 0.45), g = lathe([[0, 0], [s, 0], [s, h * 0.25], [r * 0.55, h * 0.4], ...arc(r, h - r, Math.PI * 0.75, 0)]); g.rotateX(Math.PI); return strikeTogether([g]); },   // sockeln uppåt (hänger i en armatur)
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
// varianter inom en familj (fältet kropp i MODELLER), fler i lampvarianter.js; utan variant gäller familjens form. Utelampornas kroppar ritas av utekropp.js och slingkropp.js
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
  if (v) { const { k, l } = v(M), g = strikeTogether([...k, ...l]); g.userData.lightFrom = k.length; return g; }   // delarna från ljusFran och framåt lyser
  const f = (!FAMILIES[fam]?.line && VARIANT[body]) || BUILD[fam] || BUILD.lightBulb, g = f(M);
  return g.attributes.uv || g.index ? strikeTogether([g]) : g;
}

