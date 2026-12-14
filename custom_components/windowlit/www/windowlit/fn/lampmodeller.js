// 29b2: lampor efter modellnummer. En lampa som läggs till i HA (och inte är ritad i husmodellen) känns igen på enhetens
// modellnummer (Govee "H…" via govee2mqtt, Hue via Zigbee2MQTT eller Hue-bryggan) och ritas som rätt formfamilj direkt.
// Formfamiljer med mått + en datatabell modellnummer → familj, mått, segment – inga nedladdade produktmodeller eller logotyper.
// Tabellen är öppen data (29c): fyll gärna på. Mått i meter. "kalla" säger varifrån måtten kommer; "ej kontrollerat" = ungefärligt.
// Igenkänning i tre nivåer: "kand" (rad i tabellen), "serie" (modellnumrets serie eller tillverkarens modelltext), "gissning" (namnet).
import * as THREE from "../three.module.min.js";
import { variant, variantHojd, variantMatt } from "./lampvarianter.js";   // LM-5e

// ---------- formfamiljer ----------
// d = diameter/bredd, h = höjd, len = längd (linjära), seg = antal ljuspunkter längs linjen. var: "tak" | "golv" | "yta" | "vagg" | "mark" | "list"
export const FAMILJER = {
  glodlampa:  { namn: "Glödlampa", var: "tak", d: 0.06, h: 0.11 },
  spot:       { namn: "Spot", var: "tak", d: 0.05, h: 0.057 },
  panel:      { namn: "Taklampa (platt)", var: "tak", d: 0.3, h: 0.06 },
  list:       { namn: "LED-list", var: "list", linje: true, len: 2, d: 0.016, h: 0.004, dold: true },
  slinga:     { namn: "Ljusslinga", var: "slinga", linje: true, len: 10, seg: 15, d: 0.05 },
  golvlampa:  { namn: "Golvlampa", var: "golv", d: 0.4, h: 1.5 },
  hornlampa:  { namn: "Hörnlampa (stav)", var: "golv", d: 0.22, h: 1.4 },
  bordslampa: { namn: "Bordslampa", var: "yta", d: 0.26, h: 0.4 },
  skal:       { namn: "Liten lampa (skål)", var: "yta", d: 0.15, h: 0.09 },
  ljusstang:  { namn: "Ljusstång", var: "yta", d: 0.045, h: 0.25 },
  vagglampa:  { namn: "Vägglampa", var: "vagg", d: 0.14, h: 0.16 },
  utelampa:   { namn: "Utelykta", var: "vagg", d: 0.14, h: 0.26 },
  utespot:    { namn: "Utespotar", var: "mark", linje: true, len: 3, seg: 4, d: 0.07 },
  marklampor: { namn: "Marklampor", var: "mark", linje: true, len: 4, seg: 6, d: 0.09 },
};

// ---------- datatabell: modellnummer → familj ----------
// nr = modellnummer (HA:s model_id eller model). Husets egna modeller först, sedan vanliga, sedan resten.
const HUE = "Philips Hue produktblad, ej kontrollerat 2026-12-07", GOV = "Govee produktsida, ej kontrollerat 2026-12-07", BILD = "formen ur Zigbee2MQTT:s produktbild 2026-12-08, måtten ungefärliga";
export const MODELLER = [
  // Philips Hue – husets egna
  { tillv: "Philips", namn: "Hue white A60", nr: ["9290011370", "929002469202", "LWB010", "LWB014", "LWA001", "LWA004"], fam: "glodlampa", d: 0.06, h: 0.11, kalla: HUE },
  { tillv: "Philips", namn: "Hue White and Color Ambiance E27", nr: ["9290012573A", "9290012574", "9290022166", "LCT015", "LCA001", "LCA002", "LCA003"], fam: "glodlampa", d: 0.062, h: 0.11, kalla: HUE },
  { tillv: "Philips", namn: "Hue GU10", nr: ["8718696485880", "929001953101", "LCG002", "LTG002", "LWG001", "LWG004"], fam: "spot", d: 0.05, h: 0.057, kalla: HUE },
  { tillv: "Philips", namn: "Hue P45 (krona)", nr: ["9290024406", "LWE002", "LTE002"], fam: "glodlampa", d: 0.045, h: 0.08, kalla: HUE },
  { tillv: "Philips", namn: "Hue Go", nr: ["7146060PH", "LLC020"], fam: "skal", d: 0.15, h: 0.085, kropp: "lutadskal", kalla: BILD },
  { tillv: "Philips", namn: "Hue Bloom", nr: ["7299760PH", "LLC011", "LLC012"], fam: "skal", d: 0.126, h: 0.12, kropp: "bloom", kalla: BILD },
  { tillv: "Philips", namn: "Hue LightStrip Plus", nr: ["915005106701", "LST002", "LST001"], fam: "list", len: 2, d: 0.016, h: 0.004, kalla: HUE },
  // Philips Hue – vanliga
  { tillv: "Philips", namn: "Hue Play", nr: ["7820130P7", "7820230P7", "LCT024"], fam: "ljusstang", d: 0.04, h: 0.25, kalla: HUE },
  { tillv: "Philips", namn: "Hue Play gradient lightstrip", nr: ["LCX001", "LCX002", "LCX003"], fam: "list", len: 2.5, d: 0.018, h: 0.006, kalla: HUE },
  { tillv: "Philips", namn: "Hue Outdoor lightstrip", nr: ["LCL001", "LCL002"], fam: "list", len: 5, d: 0.02, h: 0.01, kalla: HUE },
  { tillv: "Philips", namn: "Hue Iris", nr: ["LCT012", "LLC010", "LCI001"], fam: "skal", d: 0.15, h: 0.15, kalla: HUE },
  { tillv: "Philips", namn: "Hue Signe golvlampa", nr: ["915005987001", "LCT020", "LCX004"], fam: "hornlampa", d: 0.25, h: 1.45, kalla: HUE },
  { tillv: "Philips", namn: "Hue Lily utespot", nr: ["1741430P7", "LCS001"], fam: "utespot", len: 0.5, seg: 1, d: 0.07, kalla: HUE },
  // Govee – husets egna (familj ur hur lampan används i huset; måtten ungefärliga)
  { tillv: "Govee", namn: "Govee H600D GU10-spot", nr: ["H600D"], fam: "spot", d: 0.05, h: 0.057, kalla: "Govee produktsida (EU) 2026-12-08: H600D är en GU10-spot; måtten från formfamiljen" },
  { tillv: "Govee", namn: "Govee H6022 bordslampa", nr: ["H6022"], fam: "bordslampa", d: 0.109, h: 0.224, kropp: "cylinder", kalla: "Matter-registret och återförsäljare 2026-12-08: 10,9 × 10,9 × 22,4 cm, cylinder" },
  { tillv: "Govee", namn: "Govee H60A1 taklampa", nr: ["H60A1", "H60A0"], fam: "panel", d: 0.305, h: 0.03, kalla: "Govee produktsida (rund, 12 tum) och återförsäljare (3 cm tjock) för H60A1 2026-12-08; H60A0 ej kontrollerad" },
  { tillv: "Govee", namn: "Govee H6172 LED-list ute", nr: ["H6172"], fam: "list", len: 10, d: 0.012, h: 0.005, kropp: "list", kalla: "Govee produktbild för serien (H6173/H6175/H6176) 2026-12-08: platt list i genomskinlig silikon; bredden uppskattad" },
  { tillv: "Govee", namn: "Govee H61BC LED-list", nr: ["H61BC"], fam: "list", len: 10, d: 0.012, h: 0.004, kalla: "Govee produktsida 2026-12-08: 10 m; bredden ungefärlig" },
  { tillv: "Govee", namn: "Govee H61BE LED-list", nr: ["H61BE"], fam: "list", len: 20, d: 0.012, h: 0.004, kalla: "Govee produktsida 2026-12-08: 20 m; bredden ungefärlig" },
  { tillv: "Govee", namn: "Govee H7020 ljusslinga ute", nr: ["H7020", "H7021"], fam: "slinga", len: 15, seg: 15, d: 0.05, kropp: "paron", kalla: "Govee H7020: 15 m, 15 lampor; formen ur produktbild 2026-12-08" },
  ...[["H7037", 15], ["H7038", 30], ["H7039", 45]].map(([nr, m]) => ({ tillv: "Govee", namn: `Govee ${nr} Outdoor String Lights 2`, nr: [nr], fam: "slinga", len: m, seg: m, d: 0.064, kropp: "kona", kalla: "Govee produktsida 2026-12-08: en lampa per meter; formen ur produktbild" })),
  { tillv: "Govee", namn: "Govee H7051 marklampor", nr: ["H7051"], fam: "marklampor", len: 15, seg: 15, d: 0.045, kropp: "marklag", kalla: "Govee jämförelsebild på H7052:s produktsida 2026-12-08 (Outdoor Ground Lights, äldre): låg puck Ø 4,5 cm med kabelfästen. Längden 15,3 m ur produktsidan; antalet lampor uppskattat" },
  { tillv: "Govee", namn: "Govee H7052 marklampor", nr: ["H7052", "H7053"], fam: "marklampor", len: 14, seg: 15, d: 0.044, kropp: "mark", kalla: "Govee produktsida 2026-12-08: 15 lampor på 15 m (H7053: 30 på 30 m), svart spett 7,4 cm; pucken Ø 4,4 × 2,6 cm enligt återförsäljare" },
  { tillv: "Govee", namn: "Govee H7094 utespotar", nr: ["H7093", "H7094"], fam: "utespot", len: 3, seg: 4, d: 0.067, kropp: "spot", kalla: "Govee produktsida (Product Size) 2026-12-08: huset 10,2 cm, spettet 15 cm; diametern ur bilden och ägarens foto" },
  { tillv: "Govee", namn: "Govee H70A1 LED-list ute", nr: ["H70A1", "H70A2", "H70A3"], fam: "list", len: 10, d: 0.012, h: 0.004, kropp: "list", kalla: "Govee produktsida 2026-12-08: 10 m per rulle, genomskinlig silikonslang; bredden ungefärlig" },
  ...[["H70C1", 10], ["H70C2", 20]].map(([nr, m]) => ({ tillv: "Govee", namn: `Govee ${nr} julslinga`, nr: [nr], fam: "slinga", len: m, seg: m * 10, d: 0.01, kropp: "prick", kalla: "Govee produktsida och TechRadar 2026-12-08: 10 små fyrkantiga pärlor per meter; pärlans storlek uppskattad" })),
  // Ikea, Lidl och Nous – husets egna
  { tillv: "IKEA", namn: "IKEA TRÅDFRI E27", nr: ["LED1623G12", "LED1836G9", "LED1934G3"], fam: "glodlampa", d: 0.06, h: 0.12, kalla: BILD },
  { tillv: "IKEA", namn: "IKEA TRÅDFRI GU10", nr: ["LED1537R6", "LED1739R5"], fam: "spot", d: 0.05, h: 0.057, kalla: BILD },
  { tillv: "IKEA", namn: "IKEA STOFTMOLN 24 cm", nr: ["T2035"], fam: "panel", d: 0.24, h: 0.066, kalla: BILD },
  { tillv: "Lidl", namn: "Livarno Home golvlampa (stav)", nr: ["14158704L"], fam: "hornlampa", d: 0.22, h: 1.4, kalla: BILD },
  { tillv: "Lidl", namn: "Livarno Home E14 kronljus", nr: ["HG07834B", "HG09155B", "HG08131B"], fam: "glodlampa", d: 0.037, h: 0.108, kropp: "kron", kalla: BILD },
  { tillv: "Lidl", namn: "Livarno E27", nr: ["HG07834C", "HG09155C", "HG08131C", "HG06462A"], fam: "glodlampa", d: 0.06, h: 0.115, kalla: BILD },
  { tillv: "Lidl", namn: "Livarno Home GU10", nr: ["HG07834A", "HG09155A", "HG08131A"], fam: "spot", d: 0.05, h: 0.057, kalla: BILD },
  { tillv: "Lidl", namn: "Livarno Home LED-list 2 m", nr: ["HG06104A"], fam: "list", len: 2, d: 0.01, h: 0.004, kalla: "Zigbee2MQTT:s enhetslista: 2 m; bredden ungefärlig" },
  { tillv: "Nous", namn: "Nous P3Z E27", nr: ["P3Z"], fam: "glodlampa", d: 0.06, h: 0.115, kalla: BILD },
  { tillv: "Lidl", namn: "Livarno Home strålkastare ute", nr: ["HG08010"], fam: "utespot", len: 0.5, seg: 1, d: 0.158, kropp: "stralkastare", kalla: "Lidls manual HG08010: 15,8 × 19,8 × 4,6 cm; formen ur produktbild (zigbee.blakadder.com) 2026-12-08" },
  // Govee – vanliga
  { tillv: "Govee", namn: "Govee ljusstänger", nr: ["H6046", "H6047", "H6056", "H604A"], fam: "ljusstang", d: 0.05, h: 0.3, kalla: GOV },
  { tillv: "Govee", namn: "Govee golvlampa (hörn)", nr: ["H6072", "H6076", "H607C", "H6079"], fam: "hornlampa", d: 0.22, h: 1.37, kalla: GOV },
  { tillv: "Govee", namn: "Govee bordslampa", nr: ["H6020"], fam: "bordslampa", d: 0.15, h: 0.3, kalla: GOV },
  { tillv: "Govee", namn: "Govee glödlampa", nr: ["H6001", "H6003", "H6004", "H6008", "H6009"], fam: "glodlampa", d: 0.06, h: 0.11, kalla: GOV },
];

// serieregler när numret inte står i tabellen (niva "serie")
const SERIER = [
  { re: /^H61[0-9A-F]{2}$/i, fam: "list", text: "Govee H61xx är LED-lister" },
  { re: /^H60[0-1][0-9A-F]$/i, fam: "glodlampa", text: "Govee H600x är glödlampor" },
  { re: /^H607[0-9A-F]$/i, fam: "hornlampa", text: "Govee H607x är golvlampor" },
  { re: /^H604[0-9A-F]$/i, fam: "ljusstang", text: "Govee H604x är ljusstänger" },
  { re: /^H60A[0-9A-F]$/i, fam: "panel", text: "Govee H60Ax är taklampor" },
  { re: /^H70[23][0-9A-F]$/i, fam: "slinga", text: "Govee H702x–H703x är ljusslingor" },
  { re: /^H705[0-9A-F]$/i, fam: "marklampor", text: "Govee H705x är marklampor" },
  { re: /^H70[69][0-9A-F]$/i, fam: "utespot", text: "Govee H706x/H709x är utespotar" },
  { re: /^H70[AB][0-9A-F]$/i, fam: "list", text: "Govee H70Ax är LED-lister ute" },
  { re: /^L[CTW][AB]\d/i, fam: "glodlampa", text: "Hue LxA/LxB är glödlampor" },
  { re: /^L[CTW]G\d/i, fam: "spot", text: "Hue LxG är GU10-spotar" },
  { re: /^L[CTW]E\d/i, fam: "glodlampa", text: "Hue LxE är kronlampor" },
  { re: /^L[CTW]V\d|^LWO\d/i, fam: "glodlampa", text: "Hue LxV/LWO är glödtrådslampor" },
  { re: /^LST|^LCL|^LCX/i, fam: "list", text: "Hue LST/LCL/LCX är lightstrips" },
  { re: /^L[CTW]C\d|^L[CTW]F\d|^L[CTW]P\d/i, fam: "panel", text: "Hue LxC/LxF/LxP är tak- och panellampor" },
];
// tillverkarens modelltext (t.ex. "TRADFRI bulb GU10", "LED light strip 2m", "LED floor lamp") – samma nivå som serien
const TEXT = [
  [/strip|lightstrip|list/i, "list"], [/gu10|mr16|spot(?!light)/i, "spot"], [/floor|golv/i, "golvlampa"], [/table|bord/i, "bordslampa"],
  [/ceiling|panel|tak/i, "panel"], [/string|slinga/i, "slinga"], [/spotlight|flood/i, "utespot"], [/bulb|(e27|e26|e14|b22|a60|g9)|candle/i, "glodlampa"],
];
// namnet (svenska) när inget annat finns (niva "gissning")
const NAMN = [
  [/ledlist|led-list|\blist|sockel|lightstrip|strip/i, "list"], [/slinga/i, "slinga"], [/marklamp/i, "marklampor"], [/strålkastare|stralkastare|spotlights? (vid|i) träd|tradet/i, "utespot"],
  [/golv/i, "golvlampa"], [/hörn|horn|stav/i, "hornlampa"], [/spot/i, "spot"], [/vägg|vagg/i, "vagglampa"], [/lykta/i, "utelampa"],
  [/byrå|byra|bord|fönster|fonster|hylla|bänk|bank/i, "bordslampa"], [/tak/i, "glodlampa"],
];

const NR = new Map(); for (const r of MODELLER) for (const n of r.nr) NR.set(n.toUpperCase(), r);
// handskriven rad, annars katalogradens variant (LM-5): { fam, kropp } – okänd kropp ritas som familjens grundform
export const modellRad = (nr) => { const s = String(nr).toUpperCase(), k = KAT && KAT[s]; return NR.get(s) || (k && k[4] && FAMILJER[k[0]] ? { fam: k[0], kropp: k[4], ...variantMatt(k[0], k[4]) } : null); };

// ---------- lampkatalogen (fn/lampkatalog.json, ~3 400 modellnummer): Zigbee2MQTT:s enhetslista + Govee (govee2mqtt, homebridge-govee) ----------
// Byggs av projekt/scripts/lampkatalog/ (LASMIG.md). Laddas först när en lampa utan ritad modell finns. Handskrivna MODELLER går före.
// Format 2 (LM-5, projekt/LM5-KATALOG.md): nr -> [fam, källa, namn, längd|null, kropp|null, antal|null, ref|null], kallor = källkodernas text, r = [text, adress, datum]
let KAT = null, katP = null, KALL = {}, REF = [], SIDOR = {}, ZM = {};   // LM-17: sida per källa, Zigbee-namn -> produktnummer
const KALLOR = { z: "Zigbee2MQTT:s enhetslista", g: "govee2mqtt", gp: "Govees produktsida", gt: "Govees spec-tabell", gw: "en sökträff eller certifieringslista", gb: "produktbilden", gs: "Govees SKU-serie", "g?": "" };
export function laddaKatalog() {
  if (KAT) return Promise.resolve(KAT);
  return (katP ||= fetch(new URL("./lampkatalog.json" + new URL(import.meta.url).search, import.meta.url)).then((r) => (r.ok ? r.json() : null))
    .then((j) => { if (!j || !j.k) throw new Error("ingen katalog"); KALL = j.kallor && typeof j.kallor === "object" ? j.kallor : {}; REF = Array.isArray(j.r) ? j.r : []; SIDOR = j.sidor || {}; ZM = j.zm || {}; return (KAT = j.k); })
    .catch(() => { katP = null; return {}; }));
}
const katNyckel = (nr) => (KAT && nr && delar(String(nr)).find((s) => KAT[s])) || null, katRad = (nr) => { const s = katNyckel(nr); return s ? KAT[s] : null; };
// var formen kommer ifrån, i ord (LM-5): { kod, text, url, datum }. Ingen uppmaning här: panelerna lägger till sin egen. null = okänt nummer
export function formKalla(nr) {
  const r = nr && NR.get(String(nr).toUpperCase());
  if (r) return { kod: "m", text: `Källa: ${r.kalla}.`, url: "", datum: "" };
  const k = katRad(nr); if (!k) return null;
  const kod = k[1], ref = Number.isInteger(k[6]) && Array.isArray(REF[k[6]]) ? REF[k[6]] : null, s = katNyckel(nr), sida = SIDOR[kod] || "",
    adr = kod === "g?" ? "" : (ref && /^https:/.test(ref[1]) && ref[1]) || (sida.endsWith("=") ? sida + encodeURIComponent(ZM[s] || s) : sida), url = /^https:\/\/[^\s"<>]+$/.test(adr) ? adr : "", datum = ref && typeof ref[2] === "string" ? ref[2] : "";
  const var_ = (ref && typeof ref[0] === "string" && ref[0]) || KALL[kod] || KALLOR[kod] || "";
  const text = kod === "gb" ? `Formen är kontrollerad mot produktbilden${datum ? ` ${datum}` : ""}.`
    : kod === "gs" ? `${KALL.gs || "Gissad ur modellserien"}, inte kontrollerad mot en bild.`
    : kod === "g?" ? "Ingen källa visar hur lampan ser ut, så formen är en gissning."
    : `Typen enligt ${var_ || "lampkatalogen"}. Detaljerna är ungefärliga.`;
  const sok = !!url && !(ref && url === ref[1]) && /[?&]q=/.test(sida);   // LM-5g: ingen egen adress, länken är en sökning på numret
  return { kod, text, url, datum, sok };
}
export const katalogPoster = () => KAT;   // null = inte hämtad
const delar = (t) => { const s = t.trim().toUpperCase(); return [s, ...s.split(/\s*\/\s*/).filter((x) => x && x !== s)]; };   // "HG07834A/HG09155A" → varje nummer

// enhet = HA:s device ({ manufacturer, model, model_id }), namn = lampans namn, val = sparat val ({ nr, fam, len }); nr (LM-4) går före enhetens modell
export function kannIgen(enhet, namn, val) {
  const e = val && typeof val.nr === "string" ? { model: val.nr } : enhet || {}, kand = [e.model_id, e.model].filter((t) => typeof t === "string" && t.trim());
  let fam = null, rad = null, niva = "gissning", text = "";
  for (const t of kand) { for (const s of delar(t)) { rad = NR.get(s); if (rad) break; } if (rad) break; }
  if (rad) { fam = rad.fam; niva = "kand"; text = `${rad.namn} (${kand[0]})`; }
  let kat = null, katLen = null, katNr = null, katExtra = {};
  if (!fam && KAT) for (const t of kand) { for (const s of delar(t)) { kat = KAT[s]; if (kat) { katNr = s; break; } } if (kat) break; }
  if (kat && FAMILJER[kat[0]]) {
    fam = kat[0]; katLen = Number.isFinite(kat[3]) ? kat[3] : null;
    if (typeof kat[4] === "string" && kat[4]) katExtra.kropp = kat[4];   // okänd variant: grundformen ritas (byggGeometri, lampbygge.form)
    if (Number.isInteger(kat[5]) && kat[5] > 0 && FAMILJER[fam].seg) katExtra.seg = Math.min(kat[5], 500);
    niva = kat[1] === "g?" ? "gissning" : kat[1] === "gs" ? "serie" : "kand";
    text = kat[1] === "g?" ? `${kat[2]} är en lampa, men formen är okänd` : kat[2].toUpperCase().endsWith(kand[0].trim().toUpperCase()) ? kat[2] : `${kat[2]} (${kand[0]})`;
  }
  if (!fam) for (const t of kand) { const s = SERIER.find((q) => q.re.test(t.trim())); if (s) { fam = s.fam; niva = "serie"; text = `${t.trim()} – ${s.text}`; break; } }
  if (!fam && /plug|uttag|switch|dimmer/i.test(kand.join(" "))) text = `${[e.manufacturer, kand[0]].filter(Boolean).join(" ")} är ett uttag eller en dimmer: formen gissas från namnet`;
  else if (!fam) for (const t of kand) { const m = TEXT.find(([re]) => re.test(t)); if (m) { fam = m[1]; niva = "serie"; text = `${[e.manufacturer, t].filter(Boolean).join(" ")} – formen ur tillverkarens modelltext`; break; } }
  if (!fam) { const m = NAMN.find(([re]) => re.test(namn || "")); fam = m ? m[1] : "glodlampa"; if (!text) text = kand.length ? `${[e.manufacturer, kand[0]].filter(Boolean).join(" ")} känns inte igen` : "Ingen modell angiven i Home Assistant"; }
  const matt = Object.assign({}, FAMILJER[fam], rad && rad.fam === fam ? pick(rad) : {}, kat && kat[0] === fam ? variantMatt(fam, katExtra.kropp, katLen || undefined) : {}, kat && kat[0] === fam ? katExtra : {});
  const valt = val && FAMILJER[val.fam] ? val.fam : null;
  if (valt && valt !== fam) Object.assign(matt, FAMILJER[valt], { kropp: undefined });
  const f = valt || fam;
  if (val && Number.isFinite(val.len) && FAMILJER[f].linje) matt.len = val.len;
  const kalla = f !== fam ? null : rad ? formKalla(rad.nr[0]) : katNr ? formKalla(katNr) : null;   // vald annan form: källan gäller inte längre
  return { fam: f, foreslagen: fam, kropp: f === fam ? (rad ? rad.kropp : katExtra.kropp) : undefined, matt, niva: valt ? "vald" : niva, text, kalla };
}
function pick(r) { const o = {}; for (const k of ["d", "h", "len", "seg"]) if (Number.isFinite(r[k])) o[k] = r[k]; if (r.kropp) o.kropp = r.kropp; return o; }

// mitthöjd (m över golvet) där lampan hamnar innan någon flyttat den
export function hojdFor(fam, matt, { ute, tak = 2.5 } = {}) {
  const v = FAMILJER[fam].var, h = matt.h || matt.d || 0.1, egen = variantHojd(fam, matt.kropp, h, ute, tak);
  if (egen != null) return egen;
  if (v === "tak") return ute ? 2.2 : tak - h / 2 - 0.12;
  if (v === "golv") return 0.02 + h / 2;
  if (v === "yta") return 0.9 + h / 2;
  if (v === "vagg") return ute ? 2.0 : 1.7;
  if (v === "mark") return 0.12;
  if (v === "list") return ute ? 2.3 : 0.12;
  if (v === "slinga") return ute ? 2.3 : 2.0;
  return 1;
}

// ---------- geometri (en sammanslagen BufferGeometry med mitten i origo; linjära längs x) ----------
const lathe = (pts, seg = 16) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
function slaIhop(delar) {
  let n = 0; const gs = delar.map((g) => { const q = g.index ? g.toNonIndexed() : g; if (!q.attributes.normal) q.computeVertexNormals(); n += q.attributes.position.count; return q; });
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3); let o = 0;
  for (const g of gs) { P.set(g.attributes.position.array, o); N.set(g.attributes.normal.array, o); o += g.attributes.position.array.length; g.dispose(); }
  const ut = new THREE.BufferGeometry(); ut.setAttribute("position", new THREE.BufferAttribute(P, 3)); ut.setAttribute("normal", new THREE.BufferAttribute(N, 3));
  ut.userData.langd = gs.map((g) => g.attributes.position.array.length);   // LM-4: vilken del som lyser (lampbygge.js)
  ut.computeBoundingBox(); const c = ut.boundingBox.getCenter(new THREE.Vector3()); ut.translate(-c.x, -c.y, -c.z); ut.computeBoundingBox();
  return ut;
}
const at = (g, x, y, z) => { g.translate(x, y, z); return g; };
const cyl = (r1, r2, h, s = 12) => new THREE.CylinderGeometry(r1, r2, h, s);
const glob = (r, s = 10) => new THREE.SphereGeometry(r, s, Math.max(6, s - 4));

const BYGG = {
  glodlampa: ({ d, h }) => { const r = d / 2, s = Math.min(0.0135, r * 0.45), g = lathe([[0, 0], [s, 0], [s, h * 0.25], [r * 0.55, h * 0.4], ...båge(r, h - r, Math.PI * 0.75, 0)]); g.rotateX(Math.PI); return slaIhop([g]); },   // sockeln uppåt (hänger i en armatur)
  spot: ({ d, h }) => lathe([[0, h], [0.01, h], [0.01, h * 0.8], [d * 0.3, h * 0.6], [d / 2, h * 0.1], [d / 2, 0], [0, 0]]),
  panel: ({ d, h }) => lathe([[0, h], [d * 0.48, h], [d / 2, h * 0.5], [d * 0.46, 0], [0, 0]], 24),
  list: ({ len, d, h }) => new THREE.BoxGeometry(len, h, d),
  slinga: ({ len, seg = 10, d }) => { const delar = [], n = Math.max(2, seg), sag = Math.min(0.25, len * 0.03);
    for (let i = 0; i < n; i++) { const t = n === 1 ? 0.5 : i / (n - 1), x = -len / 2 + t * len, y = -4 * sag * t * (1 - t); delar.push(at(glob(d / 2, 6), x, y - d * 0.6, 0)); }
    for (let i = 0; i < 24; i++) { const t0 = i / 24, t1 = (i + 1) / 24, y0 = -4 * sag * t0 * (1 - t0), y1 = -4 * sag * t1 * (1 - t1), dx = len / 24;
      const b = new THREE.BoxGeometry(Math.hypot(dx, y1 - y0), 0.006, 0.006); b.rotateZ(Math.atan2(y1 - y0, dx)); delar.push(at(b, -len / 2 + (t0 + t1) / 2 * len, (y0 + y1) / 2, 0)); }
    return slaIhop(delar); },
  golvlampa: ({ d, h }) => slaIhop([at(cyl(0.14, 0.15, 0.025, 16), 0, 0.0125, 0), at(cyl(0.012, 0.012, h - 0.3, 8), 0, (h - 0.3) / 2, 0), at(cyl(d * 0.3, d / 2, 0.32, 16), 0, h - 0.16, 0)]),
  hornlampa: ({ d, h }) => slaIhop([at(cyl(d / 2, d / 2, 0.02, 16), 0, 0.01, 0), at(new THREE.BoxGeometry(0.035, h - 0.02, 0.035), 0.02, h / 2, 0)]),
  bordslampa: ({ d, h }) => slaIhop([at(cyl(d * 0.25, d * 0.28, 0.02, 14), 0, 0.01, 0), at(cyl(0.008, 0.008, h * 0.55, 6), 0, h * 0.3, 0), at(cyl(d * 0.38, d / 2, h * 0.42, 16), 0, h * 0.79, 0)]),
  skal: ({ d, h }) => lathe([[0, h], ...båge(d / 2, 0, Math.PI / 2, 0).map(([x, y]) => [x, y * (h / (d / 2))]).reverse(), [d / 2, 0], [0, 0]], 18),
  ljusstang: ({ d, h }) => slaIhop([at(new THREE.BoxGeometry(d * 1.6, 0.012, d * 1.6), 0, 0.006, 0), at(new THREE.BoxGeometry(d, h, d), 0, h / 2 + 0.012, 0)]),
  vagglampa: ({ d, h }) => slaIhop([at(new THREE.BoxGeometry(0.1, 0.1, 0.02), 0, h / 2, -0.06), at(cyl(d * 0.35, d / 2, h, 14), 0, h / 2, 0.02)]),
  utelampa: ({ d, h }) => slaIhop([at(new THREE.BoxGeometry(d, h * 0.7, d), 0, h * 0.35, 0), at(new THREE.ConeGeometry(d * 0.6, h * 0.3, 4), 0, h * 0.85, 0)]),
  utespot: ({ len, seg = 1, d }) => slaIhop(rad(len, seg, (x) => [at(cyl(0.008, 0.008, 0.15, 6), x, 0.075, 0), at((() => { const g = cyl(d / 2, d * 0.35, d * 1.4, 12); g.rotateX(-0.9); return g; })(), x, 0.17, 0.02)])),
  marklampor: ({ len, seg = 4, d }) => slaIhop(rad(len, seg, (x) => [at(cyl(0.008, 0.008, 0.12, 6), x, 0.06, 0), at(cyl(d / 2, d * 0.4, 0.05, 12), x, 0.145, 0)])),
};
// varianter inom en familj (fältet kropp i MODELLER), fler i lampvarianter.js; utan variant gäller familjens form. Utelampornas kroppar ritas av utekropp.js och slingkropp.js
const VARIANT = {
  cylinder: ({ d, h }) => slaIhop([at(cyl(d * 0.42, d * 0.42, 0.012, 24), 0, 0.006, 0), at(cyl(d / 2, d / 2, h - 0.012, 24), 0, h / 2 + 0.006, 0)]),
  kron: ({ d, h }) => { const r = d / 2, g = lathe([[0, 0], [0.007, 0], [0.007, h * 0.2], [r * 0.6, h * 0.24], [r * 0.85, h * 0.4], [r, h * 0.55], [r * 0.9, h * 0.72], [r * 0.55, h * 0.89], [r * 0.2, h * 0.98], [0, h]]); g.rotateX(Math.PI); return g; },
  lutadskal: ({ d, h }) => { const r = d / 2, g = lathe([...båge(r, 0, Math.PI, Math.PI / 2).map(([x, y]) => [x, y * (h / r)]), [r * 0.94, 0], [0, -0.006]], 24); g.rotateX(0.87); return g; },
  bloom: () => { const g = lathe([[0, 0], [0.028, 0], [0.063, 0.062], [0.063, 0.072], [0.055, 0.072], [0.05, 0.064], [0, 0.064]], 24); g.rotateX(0.87); return slaIhop([at(g, 0, 0.052, 0), at(cyl(0.02, 0.034, 0.055, 12), 0, 0.0275, 0)]); },
};
function båge(r, cy, a0, a1, n = 8) { const ut = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * (i / n); ut.push([Math.max(0, r * Math.sin(a)), cy + r * Math.cos(a)]); } return ut; }
function rad(len, seg, f) { const ut = [], n = Math.max(1, seg); for (let i = 0; i < n; i++) ut.push(...f(n === 1 ? 0 : -len / 2 + (i / (n - 1)) * len)); return ut; }

export function byggGeometri(fam, matt) {
  const kropp = matt && matt.kropp, M = Object.assign({}, FAMILJER[fam] || FAMILJER.glodlampa, matt), v = variant(fam, kropp);
  if (v) { const { k, l } = v(M), g = slaIhop([...k, ...l]); g.userData.ljusFran = k.length; return g; }   // delarna från ljusFran och framåt lyser
  const f = (!FAMILJER[fam]?.linje && VARIANT[kropp]) || BYGG[fam] || BYGG.glodlampa, g = f(M);
  return g.attributes.uv || g.index ? slaIhop([g]) : g;
}

