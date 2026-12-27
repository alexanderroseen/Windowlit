// A cheap tablet on a wall: which picture quality Auto may start with there, the last step down, and measured values in bunches.
// What somebody has chosen, on the screen or in the card's settings, is never touched here: the card asks only while the quality is Auto.
import * as memory from "./quality-memory.js";
import { changed } from "./quick-changes.js";

/** The most Auto starts with, "low", "medium" or null for no limit. Browsers tell the memory only over https, and Safari and Firefox never do: without it nothing is changed. */
export function screenLimit(nav = navigator) {
  const gb = nav.deviceMemory, known = typeof gb === "number" && gb > 0, fire = /\bKF[A-Z]{2,6}\b/.test(nav.userAgent || "");   // the model names of Amazon's Fire tablets: KFTRWI, KFMAWI …
  if (known && gb <= 2) return "low";
  if (fire) return known && gb >= 4 ? "medium" : "low";
  return known && gb <= 4 ? "medium" : null;
}

const STEP = { ultra: "high", high: "medium", medium: "low" }, ENOUGH = 30;   // frames a second
export const autoStep = (q) => STEP[q] || null;
/** The screensaver stops at Medium: after that it shows still images. */
export const idleStep = (q) => (q === "medium" ? null : autoStep(q));
export const frameGuard = (again = false) => ({ time: 0, frames: 0, drag: 0, again });
/** After two seconds of turning the house: { to } the level to go to, { guard } to go on measuring with, or neither when it runs well enough.
    Low looks different, so one bad moment is not enough for it: Medium has to be too slow twice in a row. */
export function judge(q, v) {
  if (v.time < 2000) return { guard: v };
  const fps = v.frames / v.time * 1000, to = fps < ENOUGH ? autoStep(q) : null;
  return to === "low" && !v.again ? { guard: frameGuard(true), fps } : { to, guard: null, fps };
}

/** Low has no step below it, but a theme that is drawn in the house can be left out. true or false after two seconds of turning, null before that. */
export const lookTooSlow = (v) => (v.time < 2000 ? null : v.frames / v.time * 1000 < 12);
// Kept for that theme until another quality is chosen, so that the house does not change its look at every start.
const SLOW_LOOK = "sg_hus_look_slow"; let slow = null;
export const slowLook = () => { if (slow === null) try { slow = localStorage.getItem(SLOW_LOOK) || ""; } catch (e) { slow = ""; } return slow; };
export function keepSlowLook(look) { slow = look; try { look ? localStorage.setItem(SLOW_LOOK, look) : localStorage.removeItem(SLOW_LOOK); } catch (e) {} }

// The other levels are tried again after a day. Low stays until somebody chooses a quality on the screen, otherwise a weak tablet would go back and forth every day.
const KEY = "sg_hus_takt_low";
const lowKept = () => { try { return localStorage.getItem(KEY) === "1"; } catch (e) { return false; } };
export const recall = (kind, version) => (kind === "awake" && lowKept() ? "low" : memory.recall(kind, version));
export function keep(kind, level, version) { if (level !== "low") return memory.keep(kind, level, version); try { localStorage.setItem(KEY, "1"); } catch (e) {} }
export function forget() { memory.forget(); try { localStorage.removeItem(KEY); } catch (e) {} keepSlowLook(""); }

const PAUSE = 2000;
const FAST = new Set(["power", "apparent_power", "reactive_power", "current", "voltage", "power_factor", "frequency", "energy", "illuminance", "irradiance", "signal_strength", "sound_pressure", "data_rate", "data_size"]);
const UNITS = /^(k?W|VA|var|m?[AV]|Hz|k?Wh|lx|dBm?|lqi)$/;
const number = (s) => typeof s === "string" && s.trim() !== "" && Number.isFinite(+s);
/** A measured value that went from one number to another. Everything else, also a sensor that stops answering, is news. */
export function isReading(id, now, was) {
  if (!now || !was || !id.startsWith("sensor.") || !number(now.state) || !number(was.state)) return false;
  const a = now.attributes || {}, b = was.attributes || {};
  return (a.device_class ? FAST.has(a.device_class) : UNITS.test(a.unit_of_measurement || "")) && (a === b || (a.device_class === b.device_class && a.unit_of_measurement === b.unit_of_measurement && a.friendly_name === b.friendly_name));
}
/** true = nothing but measured values differ. The connection, the user, the language or the devices of the home are never only that. */
export function onlyReadings(h, was) {
  if (!h?.states || !was?.states || h.states === was.states) return false;
  for (const k in h) if (k !== "states" && h[k] !== was[k]) return false;
  for (const k in was) if (!(k in h)) return false;
  const d = changed(h.states, was.states); return !d.whole && d.ids.length > 0 && d.ids.every((e) => isReading(e, h.states[e], was.states[e]));
}

/** Measured values reach the card at most every other second. A lamp, a lock, a door or an alarm goes through at once and takes the newest values with it. */
export class Readings {
  constructor(k, clock = () => performance.now()) { this.k = k; this.clock = clock; this.told = -Infinity; }
  /** true = these states wait; the newest ones win */
  later(h) {
    const was = this.k._hassLive, now = this.clock();
    if (h === was) return false;   // the card draws again with what it has (time travel, a press, a new language): what waits goes on waiting
    if (this.giving || !onlyReadings(h, was) || now - this.told >= PAUSE) { this.clear(); this.told = now; return false; }
    this.states = h; this.timer ||= setTimeout(() => this.give(), PAUSE - (now - this.told));
    return true;
  }
  clear() { clearTimeout(this.timer); this.timer = 0; this.states = null; }
  give() { const h = this.states; this.clear(); if (!h) return; this.giving = true; try { this.k.hass = h; } finally { this.giving = false; } }
}
