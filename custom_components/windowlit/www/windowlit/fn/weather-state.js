// The one weather interpreter: every view (3D card, quick card, rest-mode screensaver, plot images, everything-ok) reads a HA weather
// condition through here, so the same input gives the same precipitation, cloud cover, fog and frost everywhere.
// Pure functions, no DOM, no THREE.
export const PRECIP = { rainy: "rain", pouring: "rain", "lightning-rainy": "rain", hail: "rain", snowy: "snow", "snowy-rainy": "snow" };
export const CLOUD = { cloudy: 0.9, fog: 0.9, rainy: 0.85, pouring: 0.95, snowy: 0.85, "snowy-rainy": 0.9, "lightning-rainy": 0.95, hail: 0.9, lightning: 0.9, exceptional: 0.9, partlycloudy: 0.45, "windy-variant": 0.6 };
const OVERCAST = /cloudy|rainy|pouring|snowy|fog|hail|lightning|exceptional/;

import { toC } from "./home-units.js";
import { DEAD, hidden } from "./entity-names.js";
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

/** How long a source that was silent has to answer before it is used again. Integrations ask for the weather every ten minutes to an hour, and after a restart
    they come back one by one: half an hour is longer than that unrest, and a source that comes and goes moves the views at most twice in it. */
export const SETTLED = 30 * 6e4;
const inUse = new WeakMap();   // connection -> { id, since }: the same for every view on the page. since: when the ones before it began to answer again
const answers = (s) => !!s && !!s.state && !DEAD.has(s.state);

/** Which weather entity a view reads, or null. wanted: the chosen ones, most important first. A chosen one that exists is never exchanged for another, also when it is silent.
    Otherwise the first that answers, not hidden or switched off in Home Assistant. When none answers: the first, and the view says what it says about a silent one.
    The one in use is kept as long as it answers, until one before it has answered for SETTLED. The past (time.js) is told by the source that is in use now. */
export function weatherSource(hass, ...wanted) {
  const h = (hass && hass.liveHome) || hass, st = (h && h.states) || {}, chosen = wanted.find((e) => e && st[e]); if (chosen) return chosen;
  const list = Object.keys(st).filter((e) => e.startsWith("weather.") && !hidden(h, e)), first = list.find((e) => answers(st[e]));
  if (!first) return list[0] || null;
  if (!h.connection) return first;
  const m = inUse.get(h.connection), now = Date.now();
  if (!m || !list.includes(m.id) || !answers(st[m.id])) { inUse.set(h.connection, { id: first, since: new Map() }); return first; }
  for (const e of list.slice(0, list.indexOf(m.id))) {
    if (!answers(st[e])) { m.since.delete(e); continue; }
    if (!m.since.has(e)) m.since.set(e, Math.min(now, Date.parse(st[e].last_changed) || now));   // a page that slept did not see it come back
    if (now - m.since.get(e) >= SETTLED) { m.id = e; m.since.clear(); break; }
  }
  return m.id;
}
/** The same for a card with a model: the one chosen in the card, then the one the model names. */
export const cardWeather = (k, h) => weatherSource(h, k._config?.weather, k._data?.surroundings?.weather);

/** 0 = new moon, 0.5 = full moon. */
export const moonPhase = (d = new Date()) => { const p = ((d.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 864e5 / 29.530589) % 1; return p < 0 ? p + 1 : p; };
