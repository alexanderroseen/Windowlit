import { info, fileUrl } from "./datadir.js";
import { command, lostContact } from "./commands.js";
globalThis.sgLoc = "en-GB";
globalThis.sgD = ".";
const WROTE = new WeakMap();
let OPT = null; const OPTP = new WeakMap();
export function options(h) {   // Windowlit's own settings, fetched once per connection (same as the source module)
  const c = h && h.connection;
  if (!c || typeof h.callWS !== "function") return Promise.resolve(OPT);
  if (!OPTP.has(c)) OPTP.set(c, command(h, "options").then((r) => (OPT = r || {}), (e) => { if (!lostContact(e)) return (OPT = {}); OPTP.delete(c); return OPT; }));
  return OPTP.get(c);
}
// Language: card option `language:` > display preference > Windowlit setting > Home Assistant's language. English is built in; any other
// language comes from a language pack in the data area (lang/<code>.json, keys = the English texts). No pack = English.
let CFG = "", PACK = null, PACKCODE = "";
const TRIED = {};
let LAST = null;
export function displayLanguage() {
  try {
    const choice = localStorage.getItem("sg_hus_sprak");
    return choice === "sv" || choice === "en" ? choice : "";
  } catch { return ""; }
}
const code = (h) => { options(h); if (h) LAST = h; return String(CFG || displayLanguage() || (OPT && OPT.language !== "auto" && OPT.language) || (h && h.locale && h.locale.language) || (h && h.language) || "en").toLowerCase().split(/[-_]/)[0]; };
/** The language that is asked for, whether its pack has come or not: a card that draws again when it changes compares this. */
export const wanted = (h) => code(h);
export const setLanguage = (v) => { CFG = String(v || ""); };
export const isSv = () => false;
export const lang = (h) => (PACK && PACKCODE === code(h) ? PACKCODE : "en");
export const loc = (h) => { const l = lang(h); return l === "en" ? "en-GB" : l === "sv" ? "sv-SE" : l; };
/** Clock times follow Home Assistant's time format (locale.time_format: 24 / 12 / language / system). h may be null (last seen hass). */
export function cycle(h) {
  const x = h || LAST, tf = x && x.locale && x.locale.time_format;
  let c = tf === "12" ? "h12" : tf === "24" ? "h23" : "";
  if (!c) { try { c = new Intl.DateTimeFormat(tf === "system" ? undefined : (x && x.locale && x.locale.language) || "en").resolvedOptions().hourCycle; } catch { c = "h23"; } c = /h1[12]/.test(c) ? "h12" : "h23"; }
  return c;
}
/** 21:40, and 21.40 in Swedish. */
export const hhmm = (h, d) => { const l = loc(h || LAST), k = new Date(d).toLocaleTimeString(l, { hour: "2-digit", minute: "2-digit", hourCycle: cycle(h) }); return l === "sv-SE" ? k.replace(":", ".") : k; };
const PLURAL = {"{n} rooms lit": ["{n} room lit", "{n} rooms lit"], "{a} are home": ["{a} is home", "{a} are home"], "{a} are away": ["{a} is away", "{a} are away"], "{n} sensors not responding": ["{n} sensor not responding", "{n} sensors not responding"], "+ {n} more rooms with lights on": ["+ {n} more room with lights on", "+ {n} more rooms with lights on"], "Turn all off · {n} rooms": ["Turn all off · {n} room", "Turn all off · {n} rooms"], "{n} lights": ["{n} light", "{n} lights"], "{n} things to check": ["{n} thing to check", "{n} things to check"], "{r} · {n} lights": ["{r} · {n} light", "{r} · {n} lights"], "{n} lights turned off.": ["{n} light turned off.", "{n} lights turned off."], "{n} lights without a room": ["{n} light without a room", "{n} lights without a room"], "{n} locks": ["{n} lock", "{n} locks"], "{n} doors and windows": ["{n} door or window", "{n} doors and windows"], "{n} devices are not responding": ["{n} device is not responding", "{n} devices are not responding"], "{n} lit": ["{n} on", "{n} on"], "According to {n} sensors": ["According to {n} sensor", "According to {n} sensors"]};
// A lamp is lit or dark, a fan is on or off. English has one word for both, many languages have two, so the lamp has keys of its own.
const LAMP = { "On (light)": "On", "Off (light)": "Off", "on (light)": "on", "off (light)": "off" };
/** The word for a lamp that is on or off, in the language of h. small: inside a sentence. */
export const lampWord = (h, on, small) => t(h, on ? (small ? "on (light)" : "On (light)") : small ? "off (light)" : "Off (light)");
export function t(h, s, v) {
  let r = PACK && PACKCODE === code(h) && Object.hasOwn(PACK, s) ? PACK[s] : Object.hasOwn(PLURAL, s) ? PLURAL[s] : Object.hasOwn(LAMP, s) ? LAMP[s] : s;
  if (Array.isArray(r)) r = r[v && v.n === 1 ? 0 : 1];
  if (v) r = r.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
  return r;
}
/** t() for text that is put together where no hass is at hand: the language of the one last seen. */
export const say = (s, v) => t(LAST, s, v);
/** Loads the language pack once per language; resolves to true when the texts changed (the caller redraws). */
export function loadLanguage(h) {
  const c = code(h), first = loadPack(h, c);
  if (OPT || !h || !h.connection) return first;
  // Windowlit's own language setting comes after the first drawing: when it says something else, that language is fetched too.
  return first.then((changed) => options(h).then(() => { const own = code(h); return own === c ? changed : loadPack(h, own).then(() => true); }, () => changed));
}
function loadPack(h, c) {
  if (c === "en") { if (PACKCODE) use(null, ""); return Promise.resolve(false); }
  return (TRIED[c] ||= info(h).then((i) => {
    const u = fileUrl(i, "lang/" + c + ".json");   // listed by the integration: no request (and no 404) when there is no pack
    return u ? fetch(u).then((r) => (r.ok ? r.json() : null)).then((d) => (d && typeof d === "object" ? d : null), () => { delete TRIED[c]; return null; }) : null;
  })).then((d) => {   // fetched once, and taken into use again when the language is changed back
    if (!d || PACKCODE === c || code(LAST || h) !== c) return false; use(d, c); return true;
  });
}
function use(d, c) { PACK = d; PACKCODE = c; self.sgLoc = loc(LAST); self.sgD = (1.5).toLocaleString(self.sgLoc)[1]; }
/** Text that is written straight into the page (not through t()) follows the pack too: exact matches only. */
export function followLanguage(h, root) {
  return loadLanguage(h).then((changed) => {
    if (!PACK || PACKCODE !== code(h) || !root || root.__sgFollow) return false;
    const attrs = ["aria-label", "title", "placeholder"], tr = (s) => (Object.hasOwn(PACK, s) && typeof PACK[s] === "string" ? PACK[s] : null);
    const done = new WeakMap(), own = (n, a, s) => done.get(n)?.[a] === s, keep = (n, a, s) => done.set(n, { ...done.get(n), [a]: s });   // what is written here is seen again: "Lid" is "Lock" in Swedish, which is not the English "Lock"
    const one = (n) => {
      if (n.nodeType === 3) { if (own(n, "", n.nodeValue)) return; const x = n.nodeValue.trim(), y = x && tr(x); if (y && y !== x) { n.nodeValue = n.nodeValue.replace(x, y); keep(n, "", n.nodeValue); } return; }
      if (n.nodeType === 11) { for (const child of n.childNodes) one(child); return; }
      if (n.nodeType !== 1 || /^(SCRIPT|STYLE)$/.test(n.tagName)) return;
      for (const a of attrs) { const x = n.getAttribute(a), y = x && !own(n, a, x) && tr(x); if (y && y !== x) { keep(n, a, y); n.setAttribute(a, y); } }
      for (const c of n.childNodes) one(c);
    };
    const on = () => PACK && PACKCODE === code(LAST);   // the language can change later: then the page is left as the card writes it
    root.__sgFollow = new MutationObserver((ms) => { if (!on()) return; for (const m of ms) { if (m.type === "characterData" || m.type === "attributes") one(m.target); else for (const n of m.addedNodes) one(n); } root.__sgFollow.takeRecords(); });
    root.__sgFollow.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: attrs }); one(root);
    return changed || true;
  });
}
export function assign(e, s, a = "") { if (!e) return; const m = WROTE.get(e) || {}; if (m[a] === s) return; m[a] = s; WROTE.set(e, m); a === "html" ? (e.innerHTML = s) : a ? e.setAttribute(a, s) : (e.textContent = s); }
export const itemList = (h, a) => (a.length <= 1 ? a.join("") : a.slice(0, -1).join(", ") + t(h, " and ") + a[a.length - 1]);
export const listCard = (h, a, n = 2) => (a.length <= n + 1 ? itemList(h, a) : t(h, "{a} and {n} more", { a: a.slice(0, n).join(", "), n: a.length - n }));
