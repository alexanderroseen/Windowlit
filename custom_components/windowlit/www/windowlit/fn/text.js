

import { lampWord, otherTongue, t } from "./lang.js";

/** A phone or a wall tablet: no mouse and no keyboard, so its help says nothing about them. */
export const touchOnly = () => typeof matchMedia === "function" && matchMedia("(pointer:coarse) and (hover:none)").matches;

export const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export const WORD = { on: "On", off: "Off", unavailable: "Not responding", unknown: "Unknown", locked: "Locked", unlocked: "Unlocked", locking: "Locking", unlocking: "Unlocking", jammed: "Got stuck",
  open: "Open", closed: "Closed", opening: "Opening (state)", closing: "Closing", playing: "Playing", paused: "Paused", idle: "Idle", standby: "Standby", buffering: "Loading", docked: "Docked", cleaning: "Cleaning", returning: "Returning" };
// What a sensor that is on or off means, by its class: [on, off].
const SEEN = ["Detected", "Clear (sensor)"], WAY = ["Open", "Closed"], PANE = ["Open (window)", "Closed (window)"];   // many languages bend the word after the thing: a door is "öppen", a window "öppet"
const SENSOR = { door: WAY, garage_door: WAY, window: PANE, opening: WAY, motion: SEEN, occupancy: SEEN, smoke: SEEN, gas: SEEN, carbon_monoxide: SEEN, sound: SEEN, vibration: SEEN, tamper: SEEN, light: SEEN, power: SEEN,
  moisture: ["Wet", "Dry"], presence: ["Home", "Away"], battery: ["Low", "Normal"], battery_charging: ["Charging", "Not charging"], connectivity: ["Connected", "Disconnected"], lock: ["Unlocked", "Locked"], problem: ["Problem", "OK"],
  plug: ["Plugged in", "Unplugged"], running: ["Running", "Not running"], moving: ["Moving", "Not moving"], safety: ["Unsafe", "Safe (sensor)"], heat: ["Hot", "Normal"], cold: ["Cold", "Normal"], update: ["Update available", "Up to date"] };
const MORE = { home: "Home", not_home: "Away", heat: "Heating", cool: "Cool", error: "Error", mowing: "Mowing" };
const TYPED = /^(input_select|input_text|text)\./;   // what a person has written is left as it is
/** Our own word for a state, or "" when there is none. */
const ownWord = (h, s) => {
  const e = s.entity_id || "", v = s.state, on = v === "on" || v === "off"; if (TYPED.test(e) && v !== "unavailable" && v !== "unknown") return "";
  if (on && e.startsWith("light.")) return lampWord(h, v === "on");
  const w = (on && e.startsWith("binary_sensor.") && (SENSOR[(s.attributes || {}).device_class] || [])[v === "on" ? 0 : 1]) || (Object.hasOwn(WORD, v) && WORD[v]) || (Object.hasOwn(MORE, v) && MORE[v]);
  return w ? t(h, w) : "";
};
/** Open or closed, as it is said of what s stands for: a window or something else. */
export const openWord = (h, s, open = true) => t(h, (((s && s.attributes) || {}).device_class === "window" ? PANE : WAY)[open ? 0 : 1]);
/** Our own word when Home Assistant speaks another language to this person than the card does, else "": then Home Assistant's word is the right one. */
export const cardWord = (h, s) => (otherTongue(h) ? ownWord(h, s) : "");
export const stateWord = (h, s) => { if (/^light\./.test(s.entity_id || "") && (s.state === "on" || s.state === "off")) return lampWord(h, s.state === "on"); const c = cardWord(h, s); if (c) return c; try { if (h && h.formatEntityState) return h.formatEntityState(s); } catch {} return ownWord(h, s) || t(h, s.state); };
/** A name Home Assistant puts together from a device and a thing with the same name ("Left door Left door") is said once. */
export const nameOnce = (n) => { const m = /^(.{3,}?)\s+\1$/i.exec(n); return m ? m[1] : n; };

/* Hebrew, Arabic, Persian and Urdu are written from the right. Windowlit's own words are not, so its pages go from the left everywhere (direction in every :host), and a name in one of those languages is kept together:
   without that "סלון 2 · 40 %" is shown as 40, 2 and the name. U+2068 and U+2069 are signs that are not seen and that say where such a name begins and ends. */
const LETTER = "\\u05BE-\\u05F4\\u0620-\\u065F\\u066E-\\u06D5\\u06E5-\\u06EF\\u06FA-\\u08FF\\uFB1D-\\uFDFF\\uFE70-\\uFEFC", RTL = new RegExp(`[${LETTER}]`);
const PARTS = /(\s+[·•–—|→×]\s+|[,;:]\s+|\n)/, UNIT = "%|°|k?Wh?\\b|[kM]?bit|m²|cm\\b|m\\b|km\\b|lm\\b|lx\\b|ppm\\b|dB|[AVL]\\b|s\\b|min\\b|h\\b|am\\b|pm\\b|AM\\b|PM\\b|kr\\b|[€$£₪]";
// A word in small Latin letters is one of the card's and ends the name. One that begins with a capital can be a part of it: מנורת Hue של דני.
const NAME = new RegExp(`[${LETTER}](?:(?:(?!\\s[a-z]).)*[${LETTER}])?['’]?(?:\\s*\\p{Nd}+(?!\\p{Nd}|[.:,]\\p{Nd}|\\s?(?:${UNIT})))?\\)?`, "gu"), COUNT = /^(\s*)(\p{Nd}+\s+)(?=\u2068)/u;
const together = (x) => (RTL.test(x) ? x.replace(NAME, (s) => { const out = s.endsWith(")") && s.split("(").length < s.split(")").length; return out ? `\u2068${s.slice(0, -1)}\u2069)` : `\u2068${s}\u2069`; }).replace(COUNT, "$1\u2068$2").replace(/^(\s*\u2068\p{Nd}+\s+)\u2068/u, "$1") : x);   // 3 before the name, first in the line, is a part of it
/** A line with every name that is written from the right kept together with its own number. Any other text comes back as it is. */
export const inLine = (s) => (typeof s !== "string" || !RTL.test(s) || s.includes("\u2068") ? s : s.split(PARTS).map(together).join(""));
let MIXED = null;
/** Does this home have names that are written from the right? By the language of the person, the names of the rooms and the things. Asked again when the rooms or the language are others. */
function mixed(h) {
  const l = String((h.locale && h.locale.language) || h.language || ""); if (MIXED && MIXED.areas === h.areas && MIXED.l === l && MIXED.c === h.connection) return MIXED.yes;
  const yes = /^(ar|fa|he|iw|ur)\b/i.test(l) || Object.values(h.areas || {}).some((a) => a && RTL.test(a.name || "")) || Object.values(h.states).some((s) => s && s.attributes && RTL.test(s.attributes.friendly_name || ""));
  MIXED = { areas: h.areas, l, c: h.connection, yes }; return yes;
}
const LINED = new WeakSet();
/** Keeps such names together in everything that is written in root, from now on. In a home without them nothing is fetched and nothing is done. */
export function keepNames(h, root) {
  if (!root || !h || !h.states || LINED.has(root) || !mixed(h)) return; LINED.add(root);
  import("./names-in-line.js").then((m) => m.watch(root)).catch((e) => { LINED.delete(root); console.error("windowlit: names", e); });
}
