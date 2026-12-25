// What the home measures in, and which half of the earth it lies on. The only place that knows: every view asks here before it shows or compares a number.
// Inside, a temperature is counted in °C and a wind in m/s. On the screen it is written in the unit of the home. A home with °C gets its own number back untouched.
// The unit comes from the entity. A thermostat has none, for Home Assistant already gives its numbers in the unit of the home.
// Nothing is imported here: the quick card and the screensaver read this file at the start.
const NUM = (v) => (v === null || v === undefined || v === "" ? NaN : typeof v === "number" ? v : parseFloat(v));
const tidy = (v, n = 1e6) => Math.round(v * n) / n + 0;   // 60.8 °F is 16 °C, not 15.999999999999998

// ---------- temperature ----------
/** "°C" or "°F": what this home reads. */
export const tempUnit = (h) => (/F/.test(h?.config?.unit_system?.temperature || "") ? "°F" : "°C");
/** The unit of the temperature that this entity tells. */
export function tempUnitOf(h, s) { const a = s?.attributes || {}, u = String(a.temperature_unit || a.unit_of_measurement || "").trim(); return /^(°C|°F|K)$/.test(u) ? u : tempUnit(h); }
export const toC = (v, unit) => { const n = NUM(v); return unit === "°F" ? tidy((n - 32) / 1.8, 1e9) : unit === "K" ? tidy(n - 273.15, 1e9) : n; };
/** From °C to the unit of the home. */
export const fromC = (h, c) => (tempUnit(h) === "°F" ? tidy(NUM(c) * 1.8 + 32) : NUM(c));
/** The temperature an entity tells, in °C: to compare. NaN when there is none. */
export const tempC = (h, s, v = s?.state) => toC(v, tempUnitOf(h, s));
/** The same in the unit of the home: to show. */
export function tempHome(h, s, v = s?.state) { const u = tempUnitOf(h, s); return u === tempUnit(h) ? NUM(v) : fromC(h, toC(v, u)); }
/** A difference between two temperatures, from °C to the unit of the home. */
export const deltaHome = (h, d) => (tempUnit(h) === "°F" ? tidy(d * 1.8) : d);
/** A text that says °C, for this home. The number in it has to be in the unit of the home already. */
export const tempWords = (h, text) => (tempUnit(h) === "°F" ? String(text).replaceAll("°C", "°F") : text);
/** A text with fixed limits in °C, such as "good (18–24°)". delta: the numbers are differences, such as "within ±0.5°". */
export const limitWords = (h, text, delta) => (tempUnit(h) === "°F" ? tempWords(h, String(text).replace(/(^|\D)([−-]?\d+(?:[.,]\d+)?)/g, (_, before, x) => { const v = NUM(x.replace(",", ".").replace("−", "-")); return before + String(delta ? Math.round(deltaHome(h, v)) || 1 : Math.round(fromC(h, v))).replace("-", "−"); })) : text);
/** What a thermostat can be set to when it does not say so itself, in the unit of the home. */
export const dial = (h, a = {}) => { const f = tempUnit(h) === "°F"; return { min: Number(a.min_temp) || (f ? 41 : 5), max: Number(a.max_temp) || (f ? 86 : 30), step: Number(a.target_temp_step) || (f ? 1 : 0.5) }; };

// ---------- wind ----------
const WIND = { "m/s": 1, "km/h": 1 / 3.6, mph: 0.44704, kn: 1852 / 3600, "ft/s": 0.3048 };
const windName = (u) => { const x = String(u || "").trim().toLowerCase(); return WIND[x] ? x : /^km/.test(x) ? "km/h" : /^(mi\/h|mph)$/.test(x) ? "mph" : /^(kt|kts|knots?)$/.test(x) ? "kn" : ""; };
/** What this home reads the wind in. */
export const windUnit = (h) => windName(h?.config?.unit_system?.wind_speed) || (tempUnit(h) === "°F" ? "mph" : "m/s");
/** The wind in m/s, from the attributes of a weather entity. Home Assistant always gives the unit. Without one it is the unit of the home, and km/h when the home does not say. NaN when there is none. */
export const windMs = (h, a, v = a?.wind_speed) => { const n = NUM(v), u = windName(a?.wind_speed_unit) || windName(h?.config?.unit_system?.wind_speed) || "km/h"; return u === "km/h" ? n / 3.6 : n * WIND[u]; };
export const windHome = (h, ms) => { const u = windUnit(h); return u === "km/h" ? ms * 3.6 : ms / WIND[u]; };
/** A text that says m/s, for this home. */
export const windWords = (h, text) => { const u = windUnit(h); return u === "m/s" ? text : String(text).replaceAll("m/s", u); };

// ---------- the seasons ----------
/** Is the home south of the equator? The place in the drawing goes before the one in Home Assistant, as for the sun. Without a place: no. */
export function south(h, data) { const g = data?.surroundings?.geo, own = Number.isFinite(g?.lat) && Number.isFinite(g?.lon); return (own ? g.lat : NUM(h?.config?.latitude)) < 0; }
/** The month that looks the same in the north: what the tables of grass, leaves and flowers are written for. January in Australia is July. */
export const northMonth = (h, data, month) => (south(h, data) ? ((month + 5) % 12) + 1 : month);
const isSeason = (l) => Array.isArray(l) && l.length === 2;
/** First and last month that the lawn is mowed: what somebody has chosen, else April to October, and October to April in the south. */
export const mowSeason = (h, chosen, data) => (isSeason(chosen) ? chosen : south(h, data) ? [10, 4] : [4, 10]);
/** Is the mower put away for the winter? */
export function mowRest(h, chosen, data, now = new Date()) { const [a, b] = mowSeason(h, chosen, data), m = now.getMonth() + 1; return a <= b ? m < a || m > b : m < a && m > b; }

// ---------- limits somebody has saved ----------
// { tmin, tmax, coolRooms: { house: { room: limit } } }. In a home with °F they are kept in °F, and say so: tempUnit "°F". Without that they are in °C, as they always were.
const eachLimit = (v, f) => { const o = { ...v }; for (const k of ["tmin", "tmax"]) if (Number.isFinite(o[k])) o[k] = f(o[k]);
  const map = (m, g) => (m && typeof m === "object" && !Array.isArray(m) ? Object.fromEntries(Object.entries(m).map(([k, x]) => [k, g(x)])) : m); if (o.coolRooms) o.coolRooms = map(o.coolRooms, (house) => map(house, (x) => (Number.isFinite(x) ? f(x) : x))); return o; };
/** As they were saved -> in °C. */
export function limitsC(v) { if (!v || !v.tempUnit) return v || {}; const { tempUnit: u, ...o } = v; return u === "°F" ? eachLimit(o, (x) => toC(x, u)) : o; }
/** In °C -> as they are saved in this home. */
export const limitsHome = (h, v) => (tempUnit(h) === "°F" ? { ...eachLimit(v, (x) => fromC(h, x)), tempUnit: "°F" } : v);
/** A limit as it is written: a home with °F gets whole degrees, or as many decimals as asked for. */
export const limitShown = (h, c, dec = 0) => (tempUnit(h) === "°F" ? Number(fromC(h, c).toFixed(dec)) : c);
