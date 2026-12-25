

import { lampWord, otherTongue, t } from "./lang.js";

/** A phone or a wall tablet: no mouse and no keyboard, so its help says nothing about them. */
export const touchOnly = () => typeof matchMedia === "function" && matchMedia("(pointer:coarse) and (hover:none)").matches;

export const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export const WORD = { on: "On", off: "Off", unavailable: "Not responding", unknown: "Unknown", locked: "Locked", unlocked: "Unlocked", locking: "Locking", unlocking: "Unlocking", jammed: "Got stuck",
  open: "Open", closed: "Closed", opening: "Opening (state)", closing: "Closing", playing: "Playing", paused: "Paused", idle: "Idle", standby: "Standby", buffering: "Loading", docked: "Docked", cleaning: "Cleaning", returning: "Returning" };
// What a sensor that is on or off means, by its class: [on, off].
const SEEN = ["Detected", "Clear (sensor)"], WAY = ["Open", "Closed"];
const SENSOR = { door: WAY, garage_door: WAY, window: WAY, opening: WAY, motion: SEEN, occupancy: SEEN, smoke: SEEN, gas: SEEN, carbon_monoxide: SEEN, sound: SEEN, vibration: SEEN, tamper: SEEN, light: SEEN, power: SEEN,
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
/** Our own word when Home Assistant speaks another language to this person than the card does, else "": then Home Assistant's word is the right one. */
export const cardWord = (h, s) => (otherTongue(h) ? ownWord(h, s) : "");
export const stateWord = (h, s) => { if (/^light\./.test(s.entity_id || "") && (s.state === "on" || s.state === "off")) return lampWord(h, s.state === "on"); const c = cardWord(h, s); if (c) return c; try { if (h && h.formatEntityState) return h.formatEntityState(s); } catch {} return ownWord(h, s) || t(h, s.state); };
/** A name Home Assistant puts together from a device and a thing with the same name ("Left door Left door") is said once. */
export const nameOnce = (n) => { const m = /^(.{3,}?)\s+\1$/i.exec(n); return m ? m[1] : n; };
