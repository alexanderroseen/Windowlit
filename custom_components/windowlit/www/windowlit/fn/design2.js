// PR-2 (PLAN-PRODUKT §4, REGISTER PRODUKT-I1/I5/I6): ny grund för utseendet, riktning C Lampljus, bakom designflaggan.
// Flaggan: kortkonfig `design: 1|2` > adressen `?sg_design=1|2` (sparas) > localStorage `sg_design`. N12 (ägaren 2026-12-10): nya designen är standard;
// `?sg_design=1`, konfig `design: 1` eller Inställningar → Utseende tar tillbaka det tidigare utseendet (sparas som "1").
// Med flaggan får värdelementet data-design="2" och tokens nedan ersätter den semantiska nivån i fn/stil.js. Utan flaggan: inget ändras.
// Tokens i tre nivåer: primitiva (bara här), semantiska (teman byter bara dem), komponent. Plus rörelse, typ och radier.
// En färgkälla: scripts/design_tokens.mjs skriver design-tokens.json (2D-vyerna och Python) och mäter kontrasten.

/* ---------- primitiva: paletten (grafit/kalk, bärnsten = ljus på, korall = varning, ben-vitt = val/fokus) ---------- */
export const PRIMITIVE = {
  "grafit-950": "#0f0d0b", "grafit-900": "#171512", "grafit-850": "#1d1a16", "grafit-800": "#2a2621", "grafit-700": "#3a352e",
  "grafit-500": "#8a8174", "grafit-400": "#a59c8f", "grafit-300": "#bdb5a8", "grafit-200": "#ddd5c8", "grafit-100": "#f3eee6",
  "kalk-50": "#faf8f4", "kalk-100": "#f4f1ec", "kalk-200": "#ebe6de", "kalk-300": "#e7e3dc",
  "kalk-600": "#7a7166", "kalk-700": "#5c554b", "kalk-800": "#4b453d", "kalk-850": "#2f2a25", "kalk-900": "#2b2723", "kalk-950": "#1c1916",
  "ben": "#efe4d0", "ben-ink": "#1a1714",
  "barnsten-300": "#ffc574", "barnsten-400": "#ffb54a", "barnsten-500": "#f0a12b", "barnsten-700": "#c27a12", "barnsten-900": "#7f4a00", "barnsten-ink": "#1d1200",
  "korall-300": "#ff9a80", "korall-400": "#ff7d5c", "korall-800": "#a8380f", "korall-900": "#7a1d08", "korall-yta-mork": "#4a1d14", "korall-yta-ljus": "#fbe6df",
  "salvia-300": "#9fd3a8", "salvia-800": "#2d6b43",
  "skiffer-300": "#c4cfdc", "skiffer-800": "#3a5672",
  "white": "#ffffff", "natt-950": "#070605", "natt-900": "#0d0b09", "natt-200": "#cfc6b8", "natt-300": "#a99f91", "natt-barnsten": "#e09a3c",
  "ljus-a06": "rgba(255,244,228,.06)", "ljus-a12": "rgba(255,244,228,.12)", "ljus-a28": "rgba(255,244,228,.28)", "ljus-a50": "rgba(255,244,228,.5)",
  "mork-a14": "rgba(40,30,20,.14)", "mork-a35": "rgba(40,30,20,.35)",
  "grafit-a88": "rgba(23,21,18,.88)", "grafit-a96": "rgba(23,21,18,.96)", "kalk-a92": "rgba(244,241,236,.92)", "kalk-a97": "rgba(244,241,236,.97)",
  "natt-a92": "rgba(13,11,9,.92)", "natt-a97": "rgba(13,11,9,.97)",
  "grafit-a78": "rgba(15,13,11,.78)", "grafit-a85": "rgba(15,13,11,.85)", "grafit-a92": "rgba(15,13,11,.92)", "grafit-yta-a90": "rgba(58,53,46,.9)",
  "barnsten-yta": "#2a1f0e", "korall-yta": "#3a1a10",
  "skugga-a35": "rgba(5,4,3,.35)", "skugga-a55": "rgba(5,4,3,.55)", "skugga-ljus-a12": "rgba(60,45,30,.12)", "skugga-ljus-a20": "rgba(60,45,30,.2)",
};

/* ---------- semantiska: det kortet använder. "@namn" = primitiv. Gamla namn (--sg-bakgrund …) behålls så att alla vyer följer med. ---------- */
const IS_DARK = {
  "bakgrund": "@grafit-950", "surface": "@grafit-a88", "yta-panel": "@grafit-a96", "yta-rad": "@grafit-850", "verification": "@grafit-800",
  "yta-0": "@grafit-950", "yta-1": "@grafit-900", "yta-2": "@grafit-850", "yta-3": "@grafit-800",
  "text": "@grafit-100", "text-2": "@grafit-200", "text-3": "@grafit-300", "text-gra": "@grafit-400",
  "edge": "@grafit-500", "kant-yta": "@ljus-a50", "kant-svag": "@ljus-a28", "line": "@ljus-a12", "harlinje": "@ljus-a12", "yta-svag": "@ljus-a06",
  "active": "@ben", "aktiv-text": "@ben-ink", "handling": "@ben", "handling-text": "@ben-ink", "focus": "@ben", "fokus-inre": "@grafit-950",
  "ljus-pa": "@barnsten-400", "ljus-text": "@barnsten-300", "ljus-ink": "@barnsten-ink", "tand": "@barnsten-400", "tand-kant": "@barnsten-400",
  "warning": "@korall-400", "fara": "@korall-400", "fara-yta": "@korall-yta-mork", "fara-text": "@white", "fara-kant": "@korall-300",
  "info": "@skiffer-300", "ok": "@salvia-300",
  "skugga-1": "0 1px 2px @skugga-a35", "skugga-2": "0 6px 18px @skugga-a35", "skugga-3": "0 18px 48px @skugga-a55",
  "schema": "dark",
};
const BRIGHT = {
  "bakgrund": "@kalk-300", "surface": "@kalk-a92", "yta-panel": "@kalk-a97", "yta-rad": "@kalk-50", "verification": "@kalk-200",
  "yta-0": "@kalk-300", "yta-1": "@kalk-100", "yta-2": "@kalk-50", "yta-3": "@white",
  "text": "@kalk-950", "text-2": "@kalk-850", "text-3": "@kalk-800", "text-gra": "@kalk-700",
  "edge": "@kalk-600", "kant-yta": "@kalk-600", "kant-svag": "@mork-a35", "line": "@mork-a14", "harlinje": "@mork-a14", "yta-svag": "@mork-a14",
  "active": "@kalk-900", "aktiv-text": "@kalk-100", "handling": "@kalk-900", "handling-text": "@kalk-100", "focus": "@kalk-900", "fokus-inre": "@white",
  "ljus-pa": "@barnsten-500", "ljus-text": "@barnsten-900", "ljus-ink": "@barnsten-ink", "tand": "@barnsten-500", "tand-kant": "@barnsten-900",
  "warning": "@korall-800", "fara": "@korall-800", "fara-yta": "@korall-yta-ljus", "fara-text": "@korall-900", "fara-kant": "@korall-800",
  "info": "@skiffer-800", "ok": "@salvia-800",
  "skugga-1": "0 1px 2px @skugga-ljus-a12", "skugga-2": "0 6px 18px @skugga-ljus-a12", "skugga-3": "0 18px 48px @skugga-ljus-a20",
  "schema": "light",
};
// Väggplattan på natten (PR-7 kopplar in den): mörkare, lägre ljushet, inget vitt.
const NIGHT = Object.assign({}, IS_DARK, {
  "bakgrund": "@natt-950", "surface": "@natt-a92", "yta-panel": "@natt-a97", "yta-rad": "@natt-900", "yta-0": "@natt-950", "yta-1": "@natt-900",
  "text": "@natt-200", "text-2": "@natt-200", "text-3": "@natt-300", "text-gra": "@natt-300",
  "active": "@natt-200", "handling": "@natt-200", "focus": "@natt-200", "fokus-inre": "@natt-950", "fara-text": "@natt-200",
  "ljus-pa": "@natt-barnsten", "tand": "@natt-barnsten", "tand-kant": "@natt-barnsten", "ljus-text": "@natt-barnsten",
});
export const THEMES = { isDark: IS_DARK, bright: BRIGHT, night: NIGHT };

/* ---------- komponent: knappar och paneler (PR-3 bygger fn/ui/ på dem) ---------- */
export const COMPONENT = {
  "knapp-h": "48px", "knapp-r": "var(--sg-r)", "knapp-bg": "var(--sg-kontroll)", "knapp-text": "var(--sg-text)", "knapp-kant": "var(--sg-kant)",
  "knapp-primar-bg": "var(--sg-handling)", "knapp-primar-text": "var(--sg-handling-text)", "knapp-fara-bg": "var(--sg-fara-yta)", "knapp-fara-text": "var(--sg-fara-text)",
  "panel-bg": "var(--sg-yta-panel)", "panel-r": "var(--sg-r-stor)", "panel-skugga": "var(--sg-skugga-3)", "panel-blur": "blur(14px) saturate(1.1)", "panel-pad": "16px",
  "rad-h": "48px", "chip-h": "36px",
  // Bildläget: punkter på ett foto – samma i alla teman
  "bild-punkt": "@grafit-100", "bild-punkt-bg": "@grafit-a78", "bild-punkt-ring": "@grafit-a85", "bild-ink": "@barnsten-ink",
  "bild-pa": "@barnsten-400", "bild-pa-bg": "@barnsten-yta", "bild-oppen": "@korall-400", "bild-oppen-bg": "@korall-yta",
  "bild-okand-bg": "@grafit-yta-a90", "bild-list": "@grafit-a92", "bild-list-kant": "@ljus-a28",
};

/* ---------- rörelse, typ, radier (gemensamt för alla teman) ---------- */
export const MOTION = {
  "t-snabb": "150ms", "t-mellan": "250ms", "t-scen": "600ms",
  "ease-ut": "cubic-bezier(.2,.7,.1,1)", "ease-in-ut": "cubic-bezier(.45,0,.2,1)", "fjader": "cubic-bezier(.34,1.4,.64,1)",
};
export const TYPE = {
  "typ-text": '"SG Geist","SG Geist reserv","SG Geist reserv 2",system-ui,-apple-system,"Segoe UI",sans-serif',
  "typ-rubrik": '"SG Instrument Serif",Georgia,"Times New Roman",serif',
  "typ-siffror": '"SG Geist","SG Geist reserv","SG Geist reserv 2",system-ui,sans-serif',
  "fs-s": ".8125rem", "fs": ".9375rem", "fs-l": "1.125rem", "fs-xl": "1.5rem", "fs-rubrik": "1.75rem", "fs-ikon": "1.25rem",
  "weight": "400", "vikt-halv": "500", "vikt-fet": "600",
};
export const RADIUS = { "r-data": "6px", "r": "14px", "r-stor": "28px", "r-pill": "999px" };

/* ---------- CSS ---------- */
const varName = (k) => "--sg-" + k;
const loosePrim = (v) => String(v).replace(/@([a-z0-9-]+)/g, (_, n) => `var(--sg-p-${n})`);
const looseValue = (v) => String(v).replace(/@([a-z0-9-]+)/g, (_, n) => PRIMITIVE[n]);   // för JSON och kontrastmätning
const block = (obj, fn = (v) => v) => Object.entries(obj).map(([k, v]) => `${varName(k)}:${fn(v)}`).join(";");

export const DESIGN2_CSS = `
  :host([data-design="2"]){
    ${Object.entries(PRIMITIVE).map(([k, v]) => `--sg-p-${k}:${v}`).join(";")};
    ${block(IS_DARK, loosePrim)};${block(COMPONENT, loosePrim)};${block(MOTION)};${block(TYPE)};${block(RADIUS)};
    font-family:var(--sg-typ-text);font-feature-settings:"tnum" 1,"cv11" 1;color-scheme:var(--sg-schema)}
  :host([data-design="2"][data-tema=bright]){${block(BRIGHT, loosePrim)}}
  :host([data-design="2"][data-tema=night]){${block(NIGHT, loosePrim)}}
  :host([data-design="2"]) .kort{container:sg-kort / inline-size;color:var(--sg-text)}   /* PR-7: texten följer kortets tema, inte sidans (ljust kort på mörk HA-sida gav vit text på kalk) */   /* på den inre ramen: :host med inline-size kan krympa till 0 i en flexrad */
  @media (prefers-reduced-motion:reduce){:host([data-design="2"]){--sg-t-mellan:150ms;--sg-t-scen:150ms;--sg-fjader:linear;--sg-ease-ut:linear}}
  .sg-i{width:var(--sg-ikon-storlek,24px);height:var(--sg-ikon-storlek,24px);flex:none;fill:none;stroke:currentColor;stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round;vertical-align:middle}
`;

/** Platta värden per tema (för design-tokens.json och kontrastmätning). */
export function tokensJson() {
  const theme = {};
  for (const [t, obj] of Object.entries(THEMES)) theme[t] = Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, looseValue(v)]));
  return { version: 1, direction: "C Lampljus", source: "hus/ut/sg-hus/fn/design2.js", primitive: PRIMITIVE, theme, component: Object.fromEntries(Object.entries(COMPONENT).map(([k, v]) => [k, looseValue(v)])), motion: MOTION, type: TYPE, radius: RADIUS };
}

/* ---------- flaggan ---------- */
const LS = "sg_design";
let lsValue = null, latestSearch = null;
// Adressen läses om när den ändras (HA är en enkelsidig app); ?sg_design=1 sparas på webbläsaren tills ?sg_design=2 eller Inställningar.
function readFlag() {
  let search = ""; try { search = location.search; } catch (e) { /* ingen location */ }
  if (lsValue !== null && search === latestSearch) return lsValue;
  latestSearch = search;
  let v = lsValue === "1" ? "1" : "";
  try {
    const q = new URLSearchParams(search).get(LS);
    if (q === "1" || q === "0") localStorage.setItem(LS, "1"); else if (q === "2") localStorage.removeItem(LS);
    v = localStorage.getItem(LS) || "";
  } catch (e) { /* privat läge */ }
  lsValue = v === "1" ? "1" : "2";   // N12: standard = nya designen
  return lsValue;
}
/** Sparar valet på den här webbläsaren (Inställningar → Utseende). */
export function saveDesign(turnedOn) {
  lsValue = turnedOn ? "2" : "1";
  try { if (turnedOn) localStorage.removeItem(LS); else localStorage.setItem(LS, "1"); } catch (e) { /* gäller tills sidan laddas om */ }
}
/** Konfig går före webbläsarens val. */
export function designFrom(config) {
  const c = config && config.design;
  if (c != null && c !== "" && c !== "auto") return String(c) === "2" ? "2" : "1";
  return readFlag();
}
export const designLast = (config) => !!(config && config.design != null && config.design !== "" && config.design !== "auto");

/** Sätter/tar bort data-design på värdelementet bara när det ändras; laddar typsnitten första gången flaggan är på. */
export function assignDesign(el, config) {
  const d = designFrom(config), hasKey = el.getAttribute("data-design");
  if (d === "2") { if (hasKey !== "2") el.setAttribute("data-design", "2"); loadTypeface(); }
  else if (hasKey !== null) el.removeAttribute("data-design");
  return d;
}

/* ---------- typsnitt (PRODUKT-I5): @font-face måste ligga i document.head – deklarationer i en skuggrot används inte ---------- */
// Geist (variabel 100–900) och Instrument Serif, latin-delen, OFL. Filerna ligger i ../typ/ bredvid kortet.
// "reserv" = systemtypsnitt med size-adjust så att texten inte hoppar när Geist kommer (font-display: swap).
let typeLoaded = false;
export function loadTypeface(base) {
  if (typeLoaded || typeof document === "undefined") return;
  typeLoaded = true;
  if (document.getElementById("sg-typsnitt")) return;
  let rotation;
  try { rotation = new URL(base || "../typ/", import.meta.url).href; } catch (e) { return; }
  const s = document.createElement("style");
  s.id = "sg-typsnitt";
  s.textContent = `
@font-face{font-family:"SG Geist";src:url("${rotation}geist.woff2") format("woff2");font-weight:100 900;font-style:normal;font-display:swap}
@font-face{font-family:"SG Instrument Serif";src:url("${rotation}instrument-serif.woff2") format("woff2");font-weight:400;font-style:normal;font-display:swap}
@font-face{font-family:"SG Geist reserv";src:local("Segoe UI");size-adjust:103%}
@font-face{font-family:"SG Geist reserv 2";src:local("Arial"),local("Helvetica Neue"),local("Helvetica");size-adjust:100.9%}`;
  document.head.append(s);
}
// size-adjust mätt 2026-12-09 i Chrome: en svensk provmening är 3,0 % bredare i Geist än i Segoe UI och 0,9 % bredare än i Arial (REGISTER PRODUKT-I5).
