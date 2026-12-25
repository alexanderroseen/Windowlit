// The one weather interpreter: every view (3D card, quick card, rest-mode screensaver, plot images, everything-ok) reads a HA weather
// condition through here, so the same input gives the same precipitation, cloud cover, fog and frost everywhere.
// Pure functions, no DOM, no THREE.
export const PRECIP = { rainy: "rain", pouring: "rain", "lightning-rainy": "rain", hail: "rain", snowy: "snow", "snowy-rainy": "snow" };
export const CLOUD = { cloudy: 0.9, fog: 0.9, rainy: 0.85, pouring: 0.95, snowy: 0.85, "snowy-rainy": 0.9, "lightning-rainy": 0.95, hail: 0.9, lightning: 0.9, exceptional: 0.9, partlycloudy: 0.45, "windy-variant": 0.6 };
const OVERCAST = /cloudy|rainy|pouring|snowy|fog|hail|lightning|exceptional/;

import { toC } from "./home-units.js";
const clamp01 = (x) => Math.max(0, Math.min(1, x));

/** cloud cover 0..1: the entity's cloud_coverage attribute (percent) when present, otherwise the condition's typical cover */
export function cloudCover(state, attrs) {
  const c = attrs && attrs.cloud_coverage;
  return clamp01(c != null && c !== "" && Number.isFinite(Number(c)) ? Number(c) / 100 : CLOUD[state] || 0);
}

/** "rain" | "snow" | "" */
export const precipitation = (state) => PRECIP[state] || "";

/** sky covered enough to hide sun and moon (partly cloudy does not) */
export const covered = (state) => !!state && state !== "partlycloudy" && OVERCAST.test(state);

/** frost weather: around or just below freezing. temp in °C */
export const frost = (temp) => Number.isFinite(temp) && temp <= 1 && temp >= -5;

/** the full reading of one weather state: { cond, precip, snowing, raining, cloud, fog, covered, frost }. temp: in °C. Without it: the entity's own, in the unit it says */
export function weatherState(state, attrs, temp) {
  const t = temp != null ? Number(temp) : toC(attrs?.temperature, attrs?.temperature_unit);
  const p = precipitation(state);
  return { cond: state, precip: p, snowing: p === "snow", raining: p === "rain", cloud: cloudCover(state, attrs), fog: state === "fog", covered: covered(state), frost: frost(t) };
}

/** 0 = new moon, 0.5 = full moon. */
export const moonPhase = (d = new Date()) => { const p = ((d.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 864e5 / 29.530589) % 1; return p < 0 ? p + 1 : p; };
