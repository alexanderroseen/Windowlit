import { info, fileUrl, languages } from "./datadir.js";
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
let LAST = null, ASKED = "";   // ASKED: the language last asked for
const chosen = (c) => (/^[a-z]{2,3}$/.test(c || "") && (!languages() || languages().includes(c)) ? c : "");   // a choice whose file is gone is no choice
export function displayLanguage() {
  try { return chosen(localStorage.getItem("sg_hus_sprak")); } catch { return ""; }
}
/** The languages to choose between, each in its own words: [["en", "English"], ["sv", "Svenska"]]. */
export const languageChoices = () => [...new Set(["en", ...(languages() || []), displayLanguage()])].filter(Boolean).map((c) => {
  try { const s = new Intl.DisplayNames([c], { type: "language" }).of(c); return [c, s[0].toLocaleUpperCase(c) + s.slice(1)]; } catch { return [c, c]; }
});
const code = (h) => { options(h); if (h) LAST = h; return String(CFG || displayLanguage() || (OPT && OPT.language !== "auto" && chosen(OPT.language)) || (h && h.locale && h.locale.language) || (h && h.language) || "en").toLowerCase().split(/[-_]/)[0]; };
/** The language that is asked for, whether its pack has come or not: a card that draws again when it changes compares this. */
export const wanted = (h) => code(h);
/** Home Assistant speaks another language to this person than the card does: then its words would stand among ours. */
export const otherTongue = (h) => { const own = String((h && ((h.locale && h.locale.language) || h.language)) || "").toLowerCase().split(/[-_]/)[0]; return !!own && own !== code(h); };
export const setLanguage = (v) => { CFG = String(v || ""); ORDER = null; };
export const isSv = () => false;
export const lang = (h) => {
  const c = code(h); if (PACK && PACKCODE === c) return c;
  if (ASKED && c !== ASKED && h && h.connection) { ASKED = c; loadPack(h, c); }   // Home Assistant has changed language: the pack is fetched, and the card sees it at its next change
  return "en";
};
export const loc = (h) => { const l = lang(h); return l === "en" ? "en-GB" : l === "sv" ? "sv-SE" : l; };
// Names are sorted as in the language of the home: å, ä and ö come last in Swedish, ä stands by a in German. Also when there are no texts in it.
let ORDER = null;
function order(numeric) {
  if (!ORDER) {   // asked for once per list, not for every pair
    const c = code(LAST); ORDER = [false, true].map((n) => { try { return new Intl.Collator(c, { numeric: n }); } catch { return new Intl.Collator("en", { numeric: n }); } });
    queueMicrotask(() => { ORDER = null; });
  }
  return ORDER[+numeric];
}
/** For sort(): two names. */
export const byName = (a, b) => order(false).compare(String(a), String(b));
/** The same, and Lamp 2 before Lamp 10. */
export const byNumber = (a, b) => order(true).compare(String(a), String(b));
/** Clock times follow Home Assistant's time format (locale.time_format: 24 / 12 / language / system). h may be null (last seen hass). */
export function cycle(h) {
  const x = h || LAST, tf = x && x.locale && x.locale.time_format;
  let c = tf === "12" ? "h12" : tf === "24" ? "h23" : "";
  // the hour has to be asked for: without it the browser never says which clock a language has. A home that says nothing about its clock has 24 hours.
  if (!c && !tf) return "h23";
  if (!c) { try { c = new Intl.DateTimeFormat(tf === "system" ? undefined : x.locale.language || "en", { hour: "numeric" }).resolvedOptions().hourCycle; } catch { c = "h23"; } c = /h1[12]/.test(c) ? "h12" : "h23"; }
  return c;
}
const ZONES = new Map();   // name → whether this browser knows it
/** The time zone that times are told in, by the rule of Home Assistant: locale.time_zone in the profile is "server" (the time zone of the home) or "local" (that of the screen).
 *  "" = that of the screen, also when nothing is chosen or the browser does not know the zone. h may be null, as in hhmm(). Midnights and hours: night-hours.js. */
export function zoneOf(h) {
  const x = h || LAST, z = x && x.locale && x.locale.time_zone === "server" && x.config && x.config.time_zone; if (!z) return "";
  if (!ZONES.has(z)) { let ok = true; try { new Intl.DateTimeFormat("en", { timeZone: z }); } catch { ok = false; } ZONES.set(z, ok); }
  return ZONES.get(z) ? z : "";
}
const inZone = (z, o) => (z ? { ...o, timeZone: z } : o);
/* Where the home is, for what is written in one way in one country and in another way in the next. tag: the language of the card with the country. dayFirst: 3 February, and not February 3. zero: the clock keeps the zero in 03:05 pm.
   A country that has no English of its own (en-EG) would be answered as the US: then the order is that of the language the person has chosen. */
const PLACES = new Map(), dayBefore = (f) => { const p = f.formatToParts(0).map((y) => y.type); return p.indexOf("day") < p.indexOf("month"); }, SHORT = { day: "numeric", month: "short" };
function place(h) {
  const x = h || LAST || {}, l = loc(h || LAST), base = l.split("-")[0], own = String((x.locale || {}).language || x.language || "").replace(/_/g, "-"), mine = own.split("-")[0].toLowerCase() === base, land = String((x.config || {}).country || "");
  const id = `${l}|${own}|${land}`; let p = PLACES.get(id); if (p) return p;
  const tag = mine && own.includes("-") ? own : /^[A-Z]{2}$/.test(land) ? `${base}-${land}` : mine ? own : l, make = (q) => { try { return new Intl.DateTimeFormat(q, SHORT); } catch { return null; } }, f = make(tag) || make(l), theirs = !mine && own && f.resolvedOptions().locale === base ? make(own) : null;
  PLACES.set(id, (p = { l, tag, zero: /^(SE|DE)$/.test(land) || (!land && /^(sv|de)\b/i.test(own)), dayFirst: dayBefore(theirs || f), other: !!theirs })); return p;
}
/** What the date format chosen in Home Assistant says of the order: true for the day first, false for the month, null when it says nothing. A format that begins with the year says nothing. */
function wished(h) {
  const L = (h || LAST || {}).locale || {}, wish = L.date_format || "", form = wish === "custom" ? String(L.date_format_custom || "") : wish;
  return wish === "system" ? dayBefore(new Intl.DateTimeFormat(undefined, SHORT)) : /^[^Y]*D[^Y]*M/.test(form) ? true : /^[^Y]*M[^Y]*D/.test(form) ? false : null;
}
/** The locale for a date that is written in words: that of the card, and in English the one that has the day and the month in the same order as shortDate(). */
export function dateLoc(h) { const p = place(h); return !/^en\b/.test(p.l) || (wished(h) ?? p.dayFirst) ? p.l : p.dayFirst ? "en-US" : p.tag; }
/** The locale for a clock with am and pm: 3:05 PM in the US, 3:05 p.m. in Canada, 3:05 pm in Britain. */
export function clockLoc(h) { const p = place(h); return !/^en\b/.test(p.l) || p.dayFirst ? p.l : p.tag; }
/** A date in other forms than shortDate(): toLocaleDateString() with the words of the card, in the right time zone and in the order of the home. */
export const dateText = (h, d, o) => new Date(d).toLocaleDateString(dateLoc(h), inZone(zoneOf(h), o));
const CLOCKS = new Map();   // to make a formatter takes far longer than to use it
function clockText(h, l, c, d, z) {
  if (Number.isNaN(d.getTime())) return d.toLocaleTimeString(l);
  // With am and pm English has no zero before the hour. A home in Sweden or Germany is answered as before (assignment 255).
  const hour = c === "h12" && /^en\b/.test(l) && !place(h).zero ? "numeric" : "2-digit"; if (hour === "numeric") l = clockLoc(h);
  const id = `${l}|${c}|${hour}|${z || d.getTimezoneOffset()}`; let f = CLOCKS.get(id);
  if (!f) CLOCKS.set(id, (f = new Intl.DateTimeFormat(l, inZone(z, { hour, minute: "2-digit", hourCycle: c }))));
  return f.format(d);
}
// A clock time from a setting is no moment, so no time zone moves it: it is written as a Date on 1 January 2026 (parts.js, patterns.js, extension.js).
const isSetting = (d) => d instanceof Date && d.getFullYear() === 2026 && d.getMonth() === 0 && d.getDate() === 1;
/** 21:40, and 21.40 in Swedish. In the time zone of zoneOf(). */
export const hhmm = (h, d) => { const l = loc(h || LAST), k = clockText(h, l, cycle(h), new Date(d), isSetting(d) ? "" : zoneOf(h)); return l === "sv-SE" || wanted(h || LAST) === "sv" ? k.replace(":", ".") : k; };   // also before the language pack has come
const DATES = new Map();
/** 3 Apr, or Apr 3 where the month is said first: a short date to stand beside hhmm(). The month has its name, so that 3/4 is never read as another day.
 *  The words are the card's. The order is the one chosen in Home Assistant (locale.date_format), else that of the person's language and the country of the home. h may be null, as in hhmm().
 *  In the time zone of zoneOf(). A Date at exactly midnight on this screen is a day in the calendar (new Date(2026, 8, 15)) and no moment: it is the same day everywhere. */
export function shortDate(h, d) {
  const at = new Date(d), { l, tag, dayFirst, other } = place(h);
  if (Number.isNaN(at.getTime())) return at.toLocaleDateString(l);
  const z = d instanceof Date && !(d.getHours() || d.getMinutes() || d.getSeconds() || d.getMilliseconds()) ? "" : zoneOf(h);
  const wish = wished(h) ?? (other ? dayFirst : null), id = `${tag}|${wish}|${z || at.getTimezoneOffset()}`; let f = DATES.get(id);
  if (!f) {
    const make = (q) => { try { return new Intl.DateTimeFormat(q, inZone(z, { day: "numeric", month: "short" })); } catch { return new Intl.DateTimeFormat(l, inZone(z, { day: "numeric", month: "short" })); } };
    const own1 = make(tag); DATES.set(id, (f = { own: own1, turn: wish !== null && wish !== dayBefore(own1), first: wish }));
  }
  if (!f.turn) return f.own.format(at);
  const p = f.own.formatToParts(at), v = (k) => p.find((y) => y.type === k).value, day = v("day"), month = v("month");
  if (!/^\d+$/.test(month)) return f.first ? `${day} ${month}` : `${month} ${day}`;
  return p.some((y) => y.type === "literal" && /\p{L}/u.test(y.value)) ? f.own.format(at) : p.map((y) => (y.type === "day" ? month : y.type === "month" ? day : y.value)).join("");   // 3.4. in Finnish; 4月3日 says itself which is which
}
/** The locale for a number: with the digits 0 to 9 also in Arabic and Persian, for the words around it are those of the card. */
export const latin = (l) => (/^(ar|fa|ur)\b/i.test(l) && !/-u-/.test(l) ? `${l}-u-nu-latn` : l);
const PLURAL = {"{n} rooms lit": ["{n} room lit", "{n} rooms lit"], "{a} are home": ["{a} is home", "{a} are home"], "{a} are away": ["{a} is away", "{a} are away"], "{n} sensors not responding": ["{n} sensor not responding", "{n} sensors not responding"], "{a}, {b} and {n} more rooms": ["{a}, {b} and {n} more room", "{a}, {b} and {n} more rooms"], "+ {n} more rooms with lights on": ["+ {n} more room with lights on", "+ {n} more rooms with lights on"], "Turn all off · {n} rooms": ["Turn all off · {n} room", "Turn all off · {n} rooms"], "{n} lights": ["{n} light", "{n} lights"], "{n} things to check": ["{n} thing to check", "{n} things to check"], "{r} · {n} lights": ["{r} · {n} light", "{r} · {n} lights"], "{n} lights turned off.": ["{n} light turned off.", "{n} lights turned off."], "{n} lights without a room": ["{n} light without a room", "{n} lights without a room"], "{n} locks": ["{n} lock", "{n} locks"], "{n} alarms": ["{n} alarm", "{n} alarms"], "{n} other sensors": ["{n} other sensor", "{n} other sensors"], "{n} doors and windows": ["{n} door or window", "{n} doors and windows"], "{n} devices are not responding": ["{n} device is not responding", "{n} devices are not responding"], "{n} lit": ["{n} on", "{n} on"], "According to {n} sensors": ["According to {n} sensor", "According to {n} sensors"], "{n} rooms": ["{n} room", "{n} rooms"], "{n} rows": ["{n} row", "{n} rows"], "{n} lights together": ["{n} light", "{n} lights together"], "All {n} nodes are wireless": ["The only node is wireless", "All {n} nodes are wireless"], "Measuring position … ±{a} m ({n} measurements). Stand still.": ["Measuring position … ±{a} m ({n} measurement). Stand still.", "Measuring position … ±{a} m ({n} measurements). Stand still."], "History fetched – {n} events.": ["History fetched – {n} event.", "History fetched – {n} events."], "{n} positions are locked.": ["{n} position is locked.", "{n} positions are locked."], "{n} positions are unlocked.": ["{n} position is unlocked.", "{n} positions are unlocked."], "The 3D file is ready ({n} parts, {m} MB).": ["The 3D file is ready ({n} part, {m} MB).", "The 3D file is ready ({n} parts, {m} MB)."], "Restore {n} parts more before {b}": ["Restore {n} part more before {b}", "Restore {n} parts more before {b}"], "{n} rooms are drawn. Drag a wall and the rooms beside it follow. Then save.": ["{n} room is drawn. Drag a wall and the room follows. Then save.", "{n} rooms are drawn. Drag a wall and the rooms beside it follow. Then save."], "{n} things are in their rooms.": ["{n} thing is in its room.", "{n} things are in their rooms."], "All {n} lights off": ["The light is off", "All {n} lights off"], "All {n} lights on": ["The light is on", "All {n} lights on"], "{n} blocks saved as a file.": ["{n} block saved as a file.", "{n} blocks saved as a file."], "{n} blocks loaded.": ["{n} block loaded.", "{n} blocks loaded."], "{a} long, {n} lamps.": ["{a} long, {n} lamp.", "{a} long, {n} lamps."], "{n} corners": ["{n} corner", "{n} corners"], "{n} devices": ["{n} device", "{n} devices"], "Flowerbed ({n} plants)": ["Flowerbed ({n} plant)", "Flowerbed ({n} plants)"], "Doors and locks used by somebody at home are not counted ({n} times).": ["Doors and locks used by somebody at home are not counted ({n} time).", "Doors and locks used by somebody at home are not counted ({n} times)."], "{m} had only {n} days. Only the days that both months have are compared.": ["{m} had only {n} day. Only the days that both months have are compared.", "{m} had only {n} days. Only the days that both months have are compared."], "{a} has never run. It was made {n} days ago.": ["{a} has never run. It was made {n} day ago.", "{a} has never run. It was made {n} days ago."], "Tied to {n} things": ["Tied to {n} thing", "Tied to {n} things"], "No rooms were drawn on floor {a}. {n} were found between its walls.": ["No rooms were drawn on floor {a}. {n} was found between its walls.", "No rooms were drawn on floor {a}. {n} were found between its walls."], "{n} links are only in the list.": ["{n} link is only in the list.", "{n} links are only in the list."], "This roof has a shape of its own from the file, {n} surfaces, and stays as it is when you move walls. Choose a shape above to draw a new roof in its place.": ["This roof has a shape of its own from the file, {n} surface, and stays as it is when you move walls. Choose a shape above to draw a new roof in its place.", "This roof has a shape of its own from the file, {n} surfaces, and stays as it is when you move walls. Choose a shape above to draw a new roof in its place."]};
// A lamp is lit or dark, a fan is on or off. English has one word for both, many languages have two, so the lamp has keys of its own.
// The same for a door on its way ("Opening" is also the hole in the wall) and for a sensor that has found nothing or that all is well.
const LAMP = {
  // Two or three numbers in one text: the thing stands before its number, which is right also for one
  "{a} blocks loaded, {b} skipped (already existed or are invalid).": "Blocks loaded: {a}. Skipped: {b} (already existed or are invalid).",
  "{a} walls and {b} rooms will be removed. You can undo until you close.": "Walls: {a}. Rooms: {b}. They will be removed. You can undo until you close.",
  "The file has {a} walls and {b} rooms. You can undo until you close.": "In the file: walls {a}, rooms {b}. You can undo until you close.",
  "{a} has been loaded: {b} walls, {c} rooms, {d} doors and windows, {e} underlays.": "{a} has been loaded. Walls: {b}, rooms: {c}, doors and windows: {d}, underlays: {e}.",
  "{a} lines, {b} trees, {c} heights": "Lines: {a}, trees: {b}, heights: {c}",
  "The twin file is ready ({a} items, {b} entities, {c} kB).": "The twin file is ready (items: {a}, entities: {b}, {c} kB).",
  "{a} walls, {b} rooms, {c} doors and windows.": "Walls: {a}, rooms: {b}, doors and windows: {c}.",
  "{a} walls, {b} rooms and {c} doors and windows are in the drawing.": "In the drawing: walls {a}, rooms {b}, doors and windows {c}.",
  "Found {a} walls and {b} rooms on {c} floors. The model has {d} triangles. The converted file is {e} and the original is {f}.": "Found walls: {a}, rooms: {b}, floors: {c}. The model has {d} triangles. The converted file is {e} and the original is {f}.",
   "Unauthorized": "your Home Assistant account may not do this", "On (light)": "On", "Off (light)": "Off", "on (light)": "on", "off (light)": "off", "Opening (state)": "Opening", "Clear (sensor)": "Clear", "Open (window)": "Open", "Closed (window)": "Closed", "Safe (sensor)": "Safe",
  "Plan (view)": "Plan",   // the overhead view, separate from the Design tab and the apartment floor selector
  // Swedish has one word for a lamp and another for a freezer. English says Turn on and Turn off for both, as Home Assistant does.
  "Switched off": "Turned off",
  "Switch on": "Turn on",
  "Switch off": "Turn off",
  "Switch on {a}?": "Turn on {a}?",
  "Switch off {a}?": "Turn off {a}?",
  "Switch on {n}": "Turn on {n}",
  "Switch off {n}": "Turn off {n}",
  "Switching on …": "Turning on …",
  "Switching off …": "Turning off …",
  "Could not switch on {n}: {f}.": "Could not turn on {n}: {f}.",
  "Could not switch off {n}: {f}.": "Could not turn off {n}: {f}.",
  "Switched on at {t}": "Turned on at {t}",
  "Switched off at {t}": "Turned off at {t}",
  "switched off, water {a}°": "turned off, water {a}°" };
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
/** The home that was seen last, or null. */
export const homeNow = () => LAST;
/** Why something failed, to stand inside a sentence: what the error says, in the language of the home, or other when it says nothing. */
export const why = (e, other = "unknown error") => say(String((e && e.message) || (typeof e === "string" && e) || other)).replace(/([^.])\.$/, "$1");   // the sentence has its own full stop
const ALSO = new Set();
/** Something else that has to come with the language, for the module that needs it (home-words.js). f(h) is null when there is nothing to wait for, or a promise that never fails: true when the card has to draw again. */
export const withLanguage = (f) => { ALSO.add(f); if (LAST) f(LAST); };
/** Loads the language pack once per language; resolves to true when the texts changed (the caller redraws). */
export function loadLanguage(h) {
  const texts = loadTexts(h), more = [...ALSO].map((f) => f(h)).filter(Boolean); return more.length ? Promise.all([texts, ...more]).then((l) => l.includes(true)) : texts;
}
function loadTexts(h) {
  const c = code(h), first = loadPack(h, c);
  if (OPT || !h || !h.connection) return first;
  // Windowlit's own language setting comes after the first drawing: when it says something else, that language is fetched too.
  return first.then((changed) => options(h).then(() => { const own = code(h); return own === c ? changed : loadPack(h, own).then(() => true); }, () => changed));
}
function loadPack(h, c) {
  if (!h) return Promise.resolve(false);   // a file that is loaded before there is a home: nothing to ask, and no answer to remember
  ASKED = c;
  if (PACKCODE && PACKCODE !== c && c !== "en") use(null, "");
  if (c === "en") { if (PACKCODE) use(null, ""); return Promise.resolve(false); }
  return (TRIED[c] ||= info(h).then((i) => {
    const u = fileUrl(i, "lang/" + c + ".json");   // listed by the integration: no request (and no 404) when there is no pack
    if (!i && !u) delete TRIED[c];   // the list itself did not come: that says nothing about the pack, so it is asked for again
    return u ? fetch(u).then((r) => (r.ok ? r.json() : null)).then((d) => (d && typeof d === "object" ? d : null), () => { delete TRIED[c]; return null; }) : null;
  })).then((d) => {   // fetched once, and taken into use again when the language is changed back
    if (!d && languages() && !languages().includes(c) && code(LAST || h) !== c) return loadPack(h, code(LAST || h));   // it was chosen once and its file is gone: what is wished for next counts
    if (!d || PACKCODE === c || code(LAST || h) !== c) return false; use(d, c); return true;
  });
}
// Literal buttons and t() must switch in the same task, even if name dictionaries
// or settings have not arrived. Each connected root keeps its own observer.
const followers = new Set(), registered = new WeakSet();
function use(d, c) {
  PACK = d; PACKCODE = c; ORDER = null; self.sgLoc = loc(LAST); self.sgD = (1.5).toLocaleString(self.sgLoc)[1];
  for (const ref of followers) {
    const root = ref.deref();
    if (!root) { followers.delete(ref); continue; }
    translateRoot(root, c || "en");   // also one that is not in the page yet: Home Assistant gives a card its home before it is put there
  }
}
/** Text that is written straight into the page (not through t()) follows the pack too: exact matches only. data-word on the element: the key of a word that English has in two meanings. */
export function followLanguage(h, root) {
  if (root && !registered.has(root)) {
    registered.add(root); followers.add(new WeakRef(root));
  }
  const texts = loadLanguage(h), now = lang(LAST || h);
  const updated = translateRoot(root, now);
  return texts.then(() => {
    const current = lang(LAST || h);
    return translateRoot(root, current) || updated || current !== now;
  });
}
function translateRoot(root, now) {
    const before = root && root.__sgFollow;
    if (before) { if (before.code === now) return false; before.code = now; before.back(root); if (now !== "en") before.one(root); before.takeRecords(); return true; }   // another language than last time
    if (now === "en" || !root) return false;
    const attrs = ["aria-label", "title", "placeholder"], tr = (s) => (Object.hasOwn(PACK, s) && typeof PACK[s] === "string" ? PACK[s] : null);
    const done = new WeakMap(), own = (n, a, s) => done.get(n)?.[a] === s, keep = (n, a, s, was) => done.set(n, { ...done.get(n), [a]: s, ["<" + a]: was });   // what is written here is seen again: "Lid" is "Lock" in Swedish, which is not the English "Lock"
    const one = (n) => {
      if (n.nodeType === 3) { if (own(n, "", n.nodeValue) || n.parentNode?.isContentEditable || n.parentNode?.tagName === "TEXTAREA") return; const x = n.nodeValue.trim(), y = x && tr(n.parentNode?.dataset?.word || x); if (y && y !== x) { const was = n.nodeValue; n.nodeValue = was.replace(x, y); keep(n, "", n.nodeValue, was); } return; }
      if (n.nodeType === 11) { for (const child of n.childNodes) one(child); return; }
      if (n.nodeType !== 1 || /^(SCRIPT|STYLE)$/.test(n.tagName)) return;
      for (const a of attrs) { const x = n.getAttribute(a), y = x && !own(n, a, x) && tr(x); if (y && y !== x) { keep(n, a, y, x); n.setAttribute(a, y); } }
      if (n.tagName !== "TEXTAREA" && !n.isContentEditable) for (const c of n.childNodes) one(c);   // what somebody has written
    };
    const back = (n) => {   // the English texts again, where the translation still stands
      const d = done.get(n); if (d) { if (n.nodeType === 3) { if (own(n, "", n.nodeValue)) n.nodeValue = d["<"]; } else for (const a of attrs) if (d[a] != null && own(n, a, n.getAttribute(a))) n.setAttribute(a, d["<" + a]); done.delete(n); }
      for (const c of n.childNodes || []) back(c);
    };
    const on = () => PACK && PACKCODE === code(LAST);   // the language can change later: then the page is left as the card writes it
    root.__sgFollow = new MutationObserver((ms) => { if (!on()) return; for (const m of ms) { if (m.type === "characterData" || m.type === "attributes") one(m.target); else for (const n of m.addedNodes) one(n); } root.__sgFollow.takeRecords(); });
    Object.assign(root.__sgFollow, { code: now, one, back }); root.__sgFollow.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: attrs }); one(root);
    return true;
}
export function assign(e, s, a = "") { if (!e) return; const m = WROTE.get(e) || {}; if (m[a] === s) return; m[a] = s; WROTE.set(e, m); a === "html" ? (e.innerHTML = s) : a ? e.setAttribute(a, s) : (e.textContent = s); }
export const itemList = (h, a) => (a.length <= 1 ? a.join("") : a.slice(0, -1).join(", ") + t(h, " and ") + a[a.length - 1]);
export const listCard = (h, a, n = 2) => (a.length <= n + 1 ? itemList(h, a) : t(h, "{a} and {n} more", { a: a.slice(0, n).join(", "), n: a.length - n }));
