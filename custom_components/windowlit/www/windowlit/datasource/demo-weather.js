// The sun and the weather of an example home: worked out from the clock and the place, so that it is evening when it is evening, winter in January north of the equator and in July south of it.
// Nothing is random: the same moment at the same place always has the same weather, so what is shown now, the hours before it and the forecast belong together.
import { sunMode } from "../fn/sun.js";

const HOUR = 3600e3, DAY = 86400e3, UP = -0.833, TURN = 2 * Math.PI;
const round = (v, n = 1) => Math.round(v * n) / n, within = (v, a, b) => Math.min(b, Math.max(a, v));

/** A made-up place with day and night by the clock of the screen, for a home that says nothing about where it is. Summer time is not in it. */
export function clockPlace(latitude = 58, year = new Date().getFullYear()) {
  const west = Math.max(new Date(year, 0, 1).getTimezoneOffset(), new Date(year, 6, 1).getTimezoneOffset());
  return { latitude, longitude: Math.max(-180, Math.min(180, -west / 4)) };
}
/** The place an example is written for, or the same latitude where the clock of the screen is right: somebody on the other side of the earth sees the day by day too. */
export function nearClock(place) {
  if (!place) return place; const c = clockPlace(place.latitude), off = Math.abs(c.longitude - place.longitude);
  return Math.min(off, 360 - off) > 30 ? c : place;
}

const isUp = (t, p) => sunMode(new Date(t), p.latitude, p.longitude).elev >= UP;
/** The next time the sun rises (up) or sets: within a day, or months ahead where it is dark or light around the clock, as Home Assistant says it. */
export function nextSun(t, p, up) {
  const STEP = 10 * 60e3; let was = isUp(t, p);
  for (let a = t; a < t + 367 * DAY; a += STEP) {
    const now = isUp(a + STEP, p);
    if (now !== was && now === up) { let lo = a, hi = a + STEP; while (hi - lo > 1000) { const m = (lo + hi) / 2; if (isUp(m, p) === up) hi = m; else lo = m; } return Math.round(hi / 1000) * 1000; }
    was = now;
  }
  return null;
}
/** A sun that remembers its next times until they have passed: they are only looked for once a day. */
export function sunClock() {
  let kept = null;
  return (t, p) => {
    const key = p.latitude + "," + p.longitude;
    if (!kept || kept.key !== key || t < kept.from || t >= Math.min(kept.rise ?? Infinity, kept.set ?? Infinity)) kept = { key, from: t, rise: nextSun(t, p, true), set: nextSun(t, p, false) };
    const s = sunMode(new Date(t), p.latitude, p.longitude), a = { elevation: round(s.elev, 100), azimuth: round(s.az, 100) };
    if (kept.rise) a.next_rising = new Date(kept.rise).toISOString(); if (kept.set) a.next_setting = new Date(kept.set).toISOString();
    return { state: s.elev >= UP ? "above_horizon" : "below_horizon", attributes: a };
  };
}

/* Numbers between 0 and 1 that go softly from one to the next, one for every "wide" hours. */
const dice = (n) => { let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const wave = (t, wide, seed) => { const x = t / (wide * HOUR), i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f); return dice(i * 7 + seed) * (1 - s) + dice((i + 1) * 7 + seed) * s; };
/** How much of the sky is covered, 0 to 1. More fair days than grey ones. */
export const cloudAt = (t) => within(1.2 * (0.6 * wave(t, 9, 1) + 0.4 * wave(t, 40, 2)) - 0.1, 0, 1);
/** What is left of the light of the sun under those clouds. */
export const lightThrough = (cloud) => 1 - 0.7 * cloud ** 3;

/** The weather at a moment, in °C, km/h and hPa: { state, temperature, humidity, pressure, wind_speed, wind_bearing, cloud_coverage }. The sky changes on the hour. */
export function weatherAt(t, p) {
  const { latitude: lat, longitude: lon } = p, cloud = cloudAt(Math.floor(t / HOUR) * HOUR), day = (t / DAY + 2440587.5 - 2451545) % 365.25, sunHour = ((t / HOUR + lon / 15) % 24 + 24) % 24;
  const year = Math.cos((day - 205) / 365.25 * TURN) * Math.sign(lat), swing = (2.2 + 2.2 * (1 + year) / 2) * (1.2 - 0.8 * cloud);
  const temperature = round(27 - 0.0058 * Math.min(62, Math.abs(lat)) ** 2 + 0.18 * Math.abs(lat) * year + swing * Math.cos((sunHour - 15) / 24 * TURN) + 6 * (wave(t, 60, 3) - 0.5), 10);
  const wet = cloud > 0.8, dark = !isUp(t, p);
  return { state: wet ? (temperature <= 1 ? "snowy" : "rainy") : cloud > 0.62 ? "cloudy" : cloud > 0.3 ? "partlycloudy" : dark ? "clear-night" : "sunny", temperature,
    humidity: Math.round(within(48 + 38 * cloud - 8 * Math.cos((sunHour - 15) / 24 * TURN), 25, 98)), pressure: Math.round(1024 - 22 * cloud), wind_speed: round(4 + 16 * wave(t, 14, 4) + 6 * cloud, 10),
    wind_bearing: Math.round(160 + 140 * wave(t, 30, 5)), cloud_coverage: Math.round(cloud * 100) };
}

const GRADE = ["clear-night", "sunny", "partlycloudy", "cloudy", "rainy", "snowy"];
/** The forecast as weather.get_forecasts gives it: "hourly" for two days or "daily" for a week, from the same weather as above. */
export function forecastFrom(t, p, type = "daily") {
  if (type === "hourly") return Array.from({ length: 48 }, (_, i) => { const at = (Math.floor(t / HOUR) + i + 1) * HOUR, { state, pressure, ...w } = weatherAt(at, p); return { datetime: new Date(at).toISOString(), condition: state, ...w, precipitation: /rainy|snowy/.test(state) ? 0.6 : 0 }; });
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + i); const all = Array.from({ length: 24 }, (_, h) => weatherAt(+d + h * HOUR, p)), light = all.slice(7, 21), heat = all.map((w) => w.temperature), wet = all.filter((w) => /rainy|snowy/.test(w.state)).length;
    const seen = light.map((w) => (w.state === "clear-night" ? "sunny" : w.state)), most = GRADE.reduce((a, g) => (seen.filter((s) => s === g).length >= seen.filter((s) => s === a).length ? g : a), "sunny");
    return { datetime: d.toISOString(), condition: seen.filter((s) => /rainy|snowy/.test(s)).length >= 4 ? (seen.includes("snowy") ? "snowy" : "rainy") : most, temperature: Math.max(...heat), templow: Math.min(...heat), precipitation: round(wet * 0.6, 10), wind_speed: Math.max(...light.map((w) => w.wind_speed)), wind_bearing: light[7].wind_bearing };
  });
}
