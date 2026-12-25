

import { CARD_THEMES } from "./themes.js";

export const PRIMITIVE = {
  "grafit-950": "#121212", "grafit-900": "#161617", "grafit-850": "#1c1c1e", "grafit-800": "#26262a", "grafit-700": "#3a3a3f",
  "grafit-500": "#85858b", "grafit-400": "#a8a6a1", "grafit-300": "#b9b7b2", "grafit-200": "#d6d5d1", "grafit-100": "#ecebe8",
  "kalk-50": "#ffffff", "kalk-100": "#f4f3f1", "kalk-200": "#f0efec", "kalk-300": "#eae9e6",
  "kalk-600": "#74726d", "kalk-700": "#5a5853", "kalk-800": "#4a4945", "kalk-850": "#2e2e30", "kalk-900": "#232325", "kalk-950": "#1c1c1e",
  "ben": "#e9e6df", "ben-ink": "#151515",
  "barnsten-300": "#ffc574", "barnsten-400": "#ffb54a", "barnsten-500": "#f0a12b", "barnsten-700": "#c27a12", "barnsten-900": "#7f4a00", "barnsten-ink": "#1d1200",
  "korall-300": "#ff9a80", "korall-400": "#ff7d5c", "korall-800": "#a8380f", "korall-900": "#7a1d08", "korall-yta-mork": "#4a1d14", "korall-yta-ljus": "#fbe6df",
  "salvia-300": "#9fd3a8", "salvia-800": "#2d6b43",
  "skiffer-300": "#c4cfdc", "skiffer-800": "#3a5672",
  "white": "#ffffff", "natt-950": "#070605", "natt-900": "#0d0b09", "natt-200": "#cfc6b8", "natt-300": "#a99f91", "natt-barnsten": "#e09a3c",
  "ljus-a06": "rgba(255,255,255,.06)", "ljus-a12": "rgba(255,255,255,.12)", "ljus-a28": "rgba(255,255,255,.28)", "ljus-a50": "rgba(255,255,255,.5)",
  "mork-a14": "rgba(28,28,30,.14)", "mork-a35": "rgba(28,28,30,.35)",
  "grafit-a88": "rgba(22,22,23,.88)", "grafit-a96": "rgba(22,22,23,.96)", "kalk-a92": "rgba(244,243,241,.92)", "kalk-a97": "rgba(244,243,241,.97)",
  "natt-a92": "rgba(13,11,9,.92)", "natt-a97": "rgba(13,11,9,.97)",
  "grafit-a78": "rgba(18,18,18,.78)", "grafit-a85": "rgba(18,18,18,.85)", "grafit-a92": "rgba(18,18,18,.92)", "grafit-yta-a90": "rgba(58,58,63,.9)",
  "barnsten-yta": "#2a1f0e", "korall-yta": "#3a1a10",
  "skugga-a35": "rgba(5,4,3,.35)", "skugga-a55": "rgba(5,4,3,.55)", "skugga-ljus-a12": "rgba(60,45,30,.12)", "skugga-ljus-a20": "rgba(60,45,30,.2)",
};

const IS_DARK = {
  "bakgrund": "@grafit-950", "yta": "@grafit-a88", "yta-panel": "@grafit-a96", "yta-rad": "@grafit-850", "kontroll": "@grafit-800",
  "yta-0": "@grafit-950", "yta-1": "@grafit-900", "yta-2": "@grafit-850", "yta-3": "@grafit-800",
  "text": "@grafit-100", "text-2": "@grafit-200", "text-3": "@grafit-300", "text-gra": "@grafit-400",
  "kant": "@grafit-500", "kant-yta": "@ljus-a50", "kant-svag": "@ljus-a28", "linje": "@ljus-a12", "harlinje": "@ljus-a12", "yta-svag": "@ljus-a06",
  "aktiv": "@ben", "aktiv-text": "@ben-ink", "handling": "@ben", "handling-text": "@ben-ink", "fokus": "@ben", "fokus-inre": "@grafit-950",
  "ljus-pa": "@barnsten-400", "ljus-text": "@barnsten-300", "ljus-ink": "@barnsten-ink", "tand": "@barnsten-400", "tand-kant": "@barnsten-400",
  "varning": "@korall-400", "fara": "@korall-400", "fara-yta": "@korall-yta-mork", "fara-text": "@white", "fara-kant": "@korall-300",
  "info": "@skiffer-300", "ok": "@salvia-300",
  "skugga-1": "0 1px 2px @skugga-a35", "skugga-2": "0 6px 18px @skugga-a35", "skugga-3": "0 18px 48px @skugga-a55",
  "schema": "dark",
};
const BRIGHT = {
  "bakgrund": "@kalk-300", "yta": "@kalk-a92", "yta-panel": "@kalk-a97", "yta-rad": "@kalk-50", "kontroll": "@kalk-200",
  "yta-0": "@kalk-300", "yta-1": "@kalk-100", "yta-2": "@kalk-50", "yta-3": "@white",
  "text": "@kalk-950", "text-2": "@kalk-850", "text-3": "@kalk-800", "text-gra": "@kalk-700",
  "kant": "@kalk-600", "kant-yta": "@kalk-600", "kant-svag": "@mork-a35", "linje": "@mork-a14", "harlinje": "@mork-a14", "yta-svag": "@mork-a14",
  "aktiv": "@kalk-900", "aktiv-text": "@kalk-100", "handling": "@kalk-900", "handling-text": "@kalk-100", "fokus": "@kalk-900", "fokus-inre": "@white",
  "ljus-pa": "@barnsten-500", "ljus-text": "@barnsten-900", "ljus-ink": "@barnsten-ink", "tand": "@barnsten-500", "tand-kant": "@barnsten-900",
  "varning": "@korall-800", "fara": "@korall-800", "fara-yta": "@korall-yta-ljus", "fara-text": "@korall-900", "fara-kant": "@korall-800",
  "info": "@skiffer-800", "ok": "@salvia-800",
  "skugga-1": "0 1px 2px @skugga-ljus-a12", "skugga-2": "0 6px 18px @skugga-ljus-a12", "skugga-3": "0 18px 48px @skugga-ljus-a20",
  "schema": "light",
};

const NIGHT = Object.assign({}, IS_DARK, {
  "bakgrund": "@natt-950", "yta": "@natt-a92", "yta-panel": "@natt-a97", "yta-rad": "@natt-900", "yta-0": "@natt-950", "yta-1": "@natt-900",
  "text": "@natt-200", "text-2": "@natt-200", "text-3": "@natt-300", "text-gra": "@natt-300",
  "aktiv": "@natt-200", "handling": "@natt-200", "fokus": "@natt-200", "fokus-inre": "@natt-950", "fara-text": "@natt-200",
  "ljus-pa": "@natt-barnsten", "tand": "@natt-barnsten", "tand-kant": "@natt-barnsten", "ljus-text": "@natt-barnsten",
});
export const THEMES = { isDark: IS_DARK, bright: BRIGHT, night: NIGHT };

export const COMPONENT = {
  "knapp-h": "48px", "knapp-r": "var(--sg-r)", "knapp-bg": "var(--sg-kontroll)", "knapp-text": "var(--sg-text)", "knapp-kant": "var(--sg-kant)",
  "knapp-primar-bg": "var(--sg-handling)", "knapp-primar-text": "var(--sg-handling-text)", "knapp-fara-bg": "var(--sg-fara-yta)", "knapp-fara-text": "var(--sg-fara-text)",
  "panel-bg": "var(--sg-yta-panel)", "panel-r": "var(--sg-r-stor)", "panel-skugga": "var(--sg-skugga-3)", "panel-blur": "blur(14px) saturate(1.1)", "panel-pad": "16px",
  "rad-h": "48px", "chip-h": "36px",

  "bild-punkt": "@grafit-100", "bild-punkt-bg": "@grafit-a78", "bild-punkt-ring": "@grafit-a85", "bild-ink": "@barnsten-ink",
  "bild-pa": "@barnsten-400", "bild-pa-bg": "@barnsten-yta", "bild-oppen": "@korall-400", "bild-oppen-bg": "@korall-yta",
  "bild-okand-bg": "@grafit-yta-a90", "rityta": "@grafit-950", "bild-list": "@grafit-a92", "bild-list-kant": "@ljus-a28",
};

export const MOTION = {
  "t-snabb": "150ms", "t-mellan": "250ms", "t-scen": "600ms",
  "ease-ut": "cubic-bezier(.2,.7,.1,1)", "ease-in-ut": "cubic-bezier(.45,0,.2,1)", "fjader": "cubic-bezier(.34,1.4,.64,1)",
};
export const TYPE = {
  "typ-text": '"SG Geist","SG Geist reserv","SG Geist reserv 2",system-ui,-apple-system,"Segoe UI",sans-serif',
  "typ-rubrik": '"SG Instrument Serif",Georgia,"Times New Roman",serif',
  "typ-siffror": '"SG Geist","SG Geist reserv","SG Geist reserv 2",system-ui,sans-serif',
  "fs-s": ".8125rem", "fs": ".9375rem", "fs-l": "1.125rem", "fs-xl": "1.5rem", "fs-rubrik": "1.75rem", "fs-ikon": "1.25rem",
  "vikt": "400", "vikt-normal": "400", "vikt-halv": "500", "vikt-fet": "600",
};
export const RADIUS = { "r-data": "6px", "r": "14px", "r-stor": "28px", "r-pill": "999px" };

const varName = (k) => "--sg-" + k;
const loosePrim = (v) => String(v).replace(/@([a-z0-9-]+)/g, (_, n) => `var(--sg-p-${n})`);
const looseValue = (v) => String(v).replace(/@([a-z0-9-]+)/g, (_, n) => PRIMITIVE[n]);
const block = (obj, fn = (v) => v) => Object.entries(obj).map(([k, v]) => `${varName(k)}:${fn(v)}`).join(";");

export const DESIGN2_CSS = `
  :host([data-design="2"]){
    ${Object.entries(PRIMITIVE).map(([k, v]) => `--sg-p-${k}:${v}`).join(";")};
    ${block(IS_DARK, loosePrim)};${block(COMPONENT, loosePrim)};${block(MOTION)};${block(TYPE)};${block(RADIUS)};
    font-family:var(--sg-typ-text);font-feature-settings:"tnum" 1,"cv11" 1;color-scheme:var(--sg-schema);accent-color:var(--sg-aktiv)}
  :host([data-design="2"][data-tema=bright]){${block(BRIGHT, loosePrim)}}
  :host([data-design="2"][data-tema=night]){${block(NIGHT, loosePrim)}}
  ${CARD_THEMES}
  :host([data-design="2"]) .kort{container:sg-kort / inline-size;color:var(--sg-text)}      
  @media (prefers-reduced-motion:reduce){:host([data-design="2"]){--sg-t-mellan:150ms;--sg-t-scen:150ms;--sg-fjader:linear;--sg-ease-ut:linear}}
  :host([data-design="2"]) ::placeholder{color:var(--sg-text-gra);opacity:1}
  .sg-i{width:var(--sg-ikon-storlek,24px);height:var(--sg-ikon-storlek,24px);flex:none;fill:none;stroke:currentColor;stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round;vertical-align:middle}
`;

export function tokensJson() {
  const theme = {};
  for (const [t, obj] of Object.entries(THEMES)) theme[t] = Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, looseValue(v)]));
  return { version: 1, direction: "C Lampljus", source: "hus/ut/sg-hus/fn/design2.js", primitive: PRIMITIVE, theme, component: Object.fromEntries(Object.entries(COMPONENT).map(([k, v]) => [k, looseValue(v)])), motion: MOTION, type: TYPE, radius: RADIUS };
}

const LS = "sg_design";
let lsValue = null, latestSearch = null;

function readFlag() {
  let search = ""; try { search = location.search; } catch (e) {   }
  if (lsValue !== null && search === latestSearch) return lsValue;
  latestSearch = search;
  let v = lsValue === "1" ? "1" : "";
  try {
    const q = new URLSearchParams(search).get(LS);
    if (q === "1" || q === "0") localStorage.setItem(LS, "1"); else if (q === "2") localStorage.removeItem(LS);
    v = localStorage.getItem(LS) || "";
  } catch (e) {   }
  lsValue = v === "1" ? "1" : "2";
  return lsValue;
}

export function saveDesign(turnedOn) {
  lsValue = turnedOn ? "2" : "1";
  try { if (turnedOn) localStorage.removeItem(LS); else localStorage.setItem(LS, "1"); } catch (e) {   }
}

export function designFrom(config) {
  const c = config && config.design;
  if (c != null && c !== "" && c !== "auto") return String(c) === "2" ? "2" : "1";
  return readFlag();
}
export const designLast = (config) => !!(config && config.design != null && config.design !== "" && config.design !== "auto");

export function assignDesign(el, config) {
  const d = designFrom(config), hasKey = el.getAttribute("data-design");
  if (d === "2") { if (hasKey !== "2") el.setAttribute("data-design", "2"); loadTypeface(); }
  else if (hasKey !== null) el.removeAttribute("data-design");
  return d;
}

let typeLoaded = false;
export function loadTypeface(base) {
  if (typeLoaded || typeof document === "undefined") return;
  typeLoaded = true;
  if (document.getElementById("sg-typsnitt")) return;
  let rotation;
  try { rotation = new URL(base || "../fonts/", import.meta.url).href; } catch (e) { return; }
  const s = document.createElement("style");
  s.id = "sg-typsnitt";
  s.textContent = `
@font-face{font-family:"SG Geist";src:url("${rotation}geist.woff2") format("woff2");font-weight:100 900;font-style:normal;font-display:swap}
@font-face{font-family:"SG Instrument Serif";src:url("${rotation}instrument-serif.woff2") format("woff2");font-weight:400;font-style:normal;font-display:swap}
@font-face{font-family:"SG Geist reserv";src:local("Segoe UI");size-adjust:103%}
@font-face{font-family:"SG Geist reserv 2";src:local("Arial"),local("Helvetica Neue"),local("Helvetica");size-adjust:100.9%}`;
  document.head.append(s);
}

