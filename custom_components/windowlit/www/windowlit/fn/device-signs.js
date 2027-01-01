/* The common devices that are neither a lamp nor a player nor a door: alarms for gas and carbon monoxide, sirens, the air, valves, humidifiers and water heaters. What they are, what they say and how their symbol in 3D is drawn. */
import { airLevel, AIR_WORDS, reading } from "./item-state.js";
import { say } from "./lang.js";

const AIR = { carbon_dioxide: "CO₂", pm25: "PM2.5", pm10: "PM10", humidity: "%" };   // of several in one device, the first is the one that is shown
const DANGER = { smoke: "smoke", carbon_monoxide: "co", gas: "gas" };
/** The layer a kind belongs to, and what one of them is called. */
const KINDS = { smoke: ["brand", "Smoke alarm"], co: ["brand", "Carbon monoxide alarm"], gas: ["brand", "Gas alarm"], siren: ["brand", "Siren"], air: ["air", "Air quality"], valve: ["valve", "Valve"],
  moist: ["climate", "Humidifier"], dry: ["climate", "Dehumidifier"], boiler: ["climate", "Water heater"] };

/** Which of these it is, or "" when it is something else. */
export function kindOfDevice(id, st) {
  const dom = id.split(".")[0], dc = (st && st.attributes && st.attributes.device_class) || "";
  if (dom === "binary_sensor") return DANGER[dc] || "";
  if (dom === "sensor") return Object.hasOwn(AIR, dc) ? "air" : "";
  if (dom === "humidifier") return dc === "dehumidifier" ? "dry" : "moist";
  return dom === "siren" || dom === "valve" ? dom : dom === "water_heater" ? "boiler" : "";
}
export const layerOf = (kind) => (KINDS[kind] || [null])[0];
export const kindName = (kind) => (KINDS[kind] || [])[1] || "";
/** Devices with the same key share one symbol. An alarm for smoke and for carbon monoxide is two: neither may hide the other. Every valve of a watering computer sits in its own place. */
export const shareKey = (id, cat, kind, device) => (kind === "valve" ? `${cat}|${id}` : `${cat}${["co", "gas", "siren", "boiler"].includes(kind) ? ":" + kind : ""}|${device}`);
/** The lower, the sooner it is the one that is shown for its device. */
export const rank = (kind, st) => (kind === "air" ? 50 * Object.keys(AIR).indexOf(st.attributes.device_class) : kind === "moist" || kind === "dry" ? -5 : 0);

const ALARM = { smoke: ["SMOKE – alarm", "no smoke"], co: ["CARBON MONOXIDE – alarm", "no carbon monoxide"], gas: ["GAS – alarm", "no gas"], siren: ["the siren is sounding", "silent"] };
/** What it says, written into out. */
export function deviceSays(kind, st, out, h) {
  const s = st ? st.state : "unavailable", a = (st && st.attributes) || {};
  if (ALARM[kind]) { out.active = out.alarm = s === "on"; out.desc = s === "on" ? ALARM[kind][0] : s === "off" ? ALARM[kind][1] : s; }   // one that has not said anything has not said that all is well
  else if (kind === "valve") { out.active = ["open", "opening", "closing"].includes(s); }
  else if (kind === "air") {
    const v = s.trim() ? Number(s) : NaN, level = airLevel(st); out.unit = AIR[a.device_class] || "";
    out.text = Number.isFinite(v) ? String(Math.round(v)) : "–"; out.active = level === 2;
    if (Number.isFinite(v)) out.desc = [reading(h, st), level >= 0 ? say(AIR_WORDS[level]) : ""].filter(Boolean).join(" · ");
  } else if (s !== "unknown" && s !== "unavailable") {
    const does = String(a.hvac_action ?? a.action ?? "").toLowerCase();
    out.active = s !== "off"; out.desc = s === "off" ? "off" : { humidifying: "humidifying", drying: "drying", heating: "heating", idle: "idle" }[does] || "on";
  }
  return out;
}

/** The picture in the ring of 128 points. Returns false when the kind has no picture of its own. */
export function drawDevice(x, kind, t) {
  const line = (...p) => { x.beginPath(); p.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); };
  const words = (s, size, y) => { x.font = `bold ${size}px system-ui, sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.direction = "ltr"; x.fillText(s, 64, y); };
  const drop = (y) => { x.beginPath(); x.moveTo(64, y); x.bezierCurveTo(78, y + 20, 88, y + 32, 88, y + 46); x.arc(64, y + 46, 24, 0, Math.PI); x.bezierCurveTo(40, y + 32, 50, y + 20, 64, y); x.closePath(); x.stroke(); };
  if (kind === "air") { words(t.text, t.text.length > 4 ? 26 : t.text.length > 3 ? 32 : 42, 56); words(t.unit || "", 25, 87); }
  else if (kind === "co") words("CO", 50, 67);
  else if (kind === "gas") { x.beginPath(); x.moveTo(66, 24); x.bezierCurveTo(70, 44, 92, 52, 92, 74); x.bezierCurveTo(92, 92, 80, 102, 64, 102); x.bezierCurveTo(48, 102, 36, 92, 36, 75); x.bezierCurveTo(36, 62, 44, 56, 48, 48); x.bezierCurveTo(52, 54, 54, 56, 57, 57); x.bezierCurveTo(60, 46, 58, 34, 66, 24); x.closePath(); x.stroke(); }
  else if (kind === "siren") { x.beginPath(); x.moveTo(46, 84); x.lineTo(46, 66); x.arc(64, 66, 18, Math.PI, 0); x.lineTo(82, 84); x.closePath(); x.fill(); line([38, 96], [90, 96]); line([64, 26], [64, 36]); line([34, 40], [41, 46]); line([94, 40], [87, 46]); }
  else if (kind === "valve") { x.beginPath(); x.moveTo(30, 58); x.lineTo(98, 94); x.lineTo(98, 58); x.lineTo(30, 94); x.closePath(); x.stroke(); line([64, 76], [64, 40]); line([46, 38], [82, 38]); }
  else if (kind === "moist") { for (const a of [46, 64, 82]) { x.beginPath(); x.moveTo(a, 66); x.bezierCurveTo(a - 12, 54, a + 12, 44, a, 30); x.stroke(); } x.beginPath(); x.moveTo(36, 78); x.lineTo(92, 78); x.lineTo(86, 100); x.lineTo(42, 100); x.closePath(); x.stroke(); }
  else if (kind === "dry") { drop(28); line([34, 34], [94, 94]); }
  else if (kind === "boiler") { x.beginPath(); x.moveTo(42, 40); x.bezierCurveTo(42, 22, 86, 22, 86, 40); x.lineTo(86, 88); x.bezierCurveTo(86, 104, 42, 104, 42, 88); x.closePath(); x.stroke(); x.beginPath(); x.moveTo(56, 78); x.bezierCurveTo(46, 66, 66, 60, 56, 46); x.moveTo(72, 78); x.bezierCurveTo(62, 66, 82, 60, 72, 46); x.stroke(); }
  else return false;
  return true;
}
