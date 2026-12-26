// An example home in the measures of the person who looks at it: °F and mph, what a kWh costs in their money, and the sun and the seasons where they live.
// home is what Home Assistant calls hass.config: { unit_system, currency, country, latitude, longitude, time_zone }. Without it the example stays as it is written: °C, km/h, EUR and a made-up place.
import { fromC, tempUnit, toC, windHome, windMs, windUnit } from "../fn/home-units.js";

/* About what a home pays for a kWh, fees and all, in the currency itself. The example is written for 0.18 EUR. Only money whose price is about the same from year to year: every other home sees EUR. */
const PER_KWH = { EUR: 0.18, SEK: 1.5, NOK: 1.4, DKK: 2.4, ISK: 22, GBP: 0.27, CHF: 0.28, PLN: 1.1, CZK: 6, HUF: 37, RON: 1.5, UAH: 4.3, USD: 0.18, CAD: 0.17, AUD: 0.34, NZD: 0.36, JPY: 31, KRW: 160, SGD: 0.3, THB: 4.2, INR: 7, ILS: 0.62, ZAR: 3.4, BRL: 0.9 };
export const moneyOf = (home) => (Object.hasOwn(PER_KWH, home?.currency || "") ? home.currency : "EUR");
/** A price in EUR per kWh -> what is paid in this money, with as many decimals as such a price is written with. */
export function priceIn(currency, eur) { const by = PER_KWH[currency] / PER_KWH.EUR, n = PER_KWH[currency] < 10 ? 1000 : PER_KWH[currency] < 100 ? 100 : 10; return Math.round(eur * by * n) / n; }

const finite = (v) => typeof v === "number" && Number.isFinite(v);
/** Where the home is, to a tenth of a degree: enough for the sun and the seasons, and a picture of the example says nothing about where somebody lives. */
export function placeOf(home) { const { latitude: a, longitude: b } = home || {}; return finite(a) && finite(b) && (a || b) ? { latitude: Math.round(a * 10) / 10, longitude: Math.round(b * 10) / 10 } : null; }
/** The config of the example. madeUp: the place the example is written for, or null. */
export function configOf(home, madeUp) {
  if (!home) return madeUp || undefined;
  const c = { currency: moneyOf(home) };
  for (const k of ["unit_system", "country", "time_zone", "elevation"]) if (home[k] != null) c[k] = home[k];
  return Object.assign(c, placeOf(home) || madeUp);
}

/** A made-up neighbourhood somewhere else: the same houses and streets, as many metres apart. */
export function movedTo(around, place) {
  if (!place || !Array.isArray(around?.at)) return around;
  const [lat, lon] = around.at, cos = (v) => Math.cos(Math.max(-85, Math.min(85, v)) * Math.PI / 180), wide = cos(lat) / cos(place.latitude), n = (v) => Math.round(v * 1e8) / 1e8;
  const at = ([a, b]) => [n(place.latitude + a - lat), n(place.longitude + (b - lon) * wide)], all = (l) => (l || []).map((x) => ({ ...x, p: x.p.map(at) }));
  return { ...around, at: [place.latitude, place.longitude], buildings: all(around.buildings), roads: all(around.roads), woods: all(around.woods) };
}

const HEAT = ["temperature", "current_temperature", "target_temp_high", "target_temp_low", "min_temp", "max_temp"], AIR = ["temperature", "templow", "apparent_temperature", "dew_point"], WIND = ["wind_speed", "wind_gust_speed"];
const HPA = 0.02953;   // inHg in one hPa
const asWritten = (v, like) => (typeof like === "string" ? String(v) : v), round = (v, n) => Math.round(v * n) / n;
/* What Home Assistant writes a weather in. A home with metric measures gets km/h and hPa, though its wind is m/s elsewhere. */
const weatherWind = (h) => { const u = windUnit(h); return u === "m/s" ? "km/h" : u; };
const inches = (h) => /^(psi|inHg)$/.test(h?.config?.unit_system?.pressure || "") || h?.config?.unit_system?.length === "mi";
/** A temperature in °C as this home writes it: whole degrees in °F. */
export const degrees = (h, c) => (tempUnit(h) === "°F" ? Math.round(fromC(h, c)) : c);
/** A wind in km/h in the unit that the weather of this home has. */
export const weatherWindOf = (h, kmh) => { const u = weatherWind(h); return u === "km/h" ? kmh : round(windHome(h, kmh / 3.6), 10); };

/** The states of the example, from the measures of one home to those of another. The numbers are counted, not only the signs. What is written in the right unit already is left as it is. */
export function measure(states, from, to) {
  const was = tempUnit(from), unit = tempUnit(to);
  for (const s of Object.values(states)) {
    const a = s.attributes, kind = s.entity_id.split(".")[0];
    const heat = (keys, u, whole) => { for (const k of keys) if (Number.isFinite(parseFloat(a[k]))) { const c = toC(a[k], u); a[k] = asWritten(unit === "°F" ? Math.round(fromC(to, c)) : round(c, whole), a[k]); } };
    if (/^(climate|water_heater)$/.test(kind)) { if (was !== unit) heat(HEAT, was, 2); continue; }   // a thermostat has no unit of its own: its numbers are in that of the home
    if (kind === "weather") {
      const u = a.temperature_unit || was, wind = weatherWind(to), hg = inches(to) ? "inHg" : "hPa";
      if (u !== unit) { heat(AIR, u, 1); a.temperature_unit = unit; }
      if (a.wind_speed != null && a.wind_speed_unit !== wind) { for (const k of WIND) if (a[k] != null) a[k] = round(wind === "km/h" ? windMs(from, a, a[k]) * 3.6 : windHome(to, windMs(from, a, a[k])), 10); a.wind_speed_unit = wind; }
      if (a.pressure != null && /^(hPa|inHg)$/.test(a.pressure_unit) && a.pressure_unit !== hg) { a.pressure = hg === "inHg" ? round(a.pressure * HPA, 100) : Math.round(a.pressure / HPA); a.pressure_unit = hg; }
      continue;
    }
    const u = a.unit_of_measurement; if (!/^°[CF]$/.test(u || "") || u === unit) continue;
    if (Number.isFinite(parseFloat(s.state))) s.state = String(round(unit === "°F" ? fromC(to, toC(s.state, u)) : toC(s.state, u), 10));
    a.unit_of_measurement = unit;
  }
}
