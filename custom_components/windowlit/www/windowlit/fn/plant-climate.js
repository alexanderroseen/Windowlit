// The care of the plants for the place where the home is. plants/care.json is written for northern Sweden: here its months are moved,
// and advice that only cold winters need is left out where the winter is mild. The table itself is never changed.
//
// How much earlier spring comes: it moves north through Europe at 44 km a day and uphill at 32 m a day
// (Chmielewski & Rötzer, Phänologie-Journal 17, Deutscher Wetterdienst 2001, from the International Phenological Gardens;
// the maps are in Rötzer & Chmielewski 2001, Climate Research 18:249-257). Autumn is moved as many days the other way. That half is
// our own reckoning: the rule is about spring. It was compared with NASA POWER temperatures 2001-2020, see tests/plant-climate.test.mjs.
import { fromC, northMonth, south, tempUnit } from "./home-units.js";
export { careUnits } from "./plant-care-units.js";
export { validMonth } from "./saved-parts.js";

/** Where the storage keeps what somebody who knows better has chosen: { earlier: -1 | 0 | 1 }. */
export const MONTHS_KEY = "sg_plant_months";
const WRITTEN_AT = 64;   // the latitude care.json is written for: the coast between Umeå and Luleå, zone V–VI
const KM_A_DEGREE = 111.2, KM_A_DAY = 44, M_A_DAY = 32, MONTH = 30;
const num = (v) => (v === null || v === undefined || v === "" ? NaN : Number(v));

/** Winters without lasting frost, so that nothing has to be covered. Careful on purpose: a cover too many does no harm.
 *  100 m up counts as two thirds of a degree further from the equator. */
function mildWinter(lat, lon, height) {
  const from = Math.abs(lat) + Math.max(0, height) / 150;
  if (lat < 0) return from < 45;
  if (lon < -30) return from < (lon < -115 ? 40 : 30);            // America: only the west coast is mild further north
  return from < (lon < 15 ? 44 : lon < 30 ? 40 : 28);             // western Europe, the eastern Mediterranean, Asia
}

/* How cold the coldest night of a normal year is, for a plant that may have to come indoors: 0 = cold, 1 = above about -13 °C, 2 = about -8, 3 = about -4.
 * Up to a longitude: how far from the equator each begins. Where the covers are left out it is never less than 2. Compared with NASA POWER 2001-2020 in the test. */
const WINTERS = [[-115, 50, 40, 38.8], [-30, 36, 30, 28.5], [13.2, 58.1, 44, 42.3], [19.6, 45, 44, 41.5], [30, 42, 41.5, 39.2], [37, 38, 37.3, 37.6], [129, 33.5, 28, 26], [181, 38.5, 36, 33]], SOUTH = [181, 47, 45, 41];
function winterHere(lat, lon, height, mild) {
  const [, cool, light, soft] = lat < 0 ? SOUTH : WINTERS.find(([to]) => lon < to) || WINTERS[7], from = (step) => Math.abs(lat) + Math.max(0, height) / step;
  return from(75) < soft ? 3 : mild || from(150) < light ? 2 : from(40) < cool ? 1 : 0;
}
/* What a plant needs to stand outside all winter, some degrees on the safe side of the lowest temperature it survives. */
const needs = (row) => (!Number.isFinite(row.lowest) || row.lowest > -8 ? 3 : row.lowest > -14 ? 2 : 1);

/** What the place of the home does to the care. data: the drawn home, whose own place goes first, as for the sun. earlier: what somebody has chosen. */
export function climate(h, data, earlier = 0) {
  const g = data?.surroundings?.geo, own = Number.isFinite(g?.lat) && Number.isFinite(g?.lon), c = h?.config || {};
  const lat = own ? g.lat : num(c.latitude), lon = own ? g.lon : num(c.longitude), height = num(c.elevation) || 0;
  const known = Number.isFinite(lat) && Number.isFinite(lon) && !(lat === 0 && lon === 0);
  if (!known) return { known: false, days: 0, spring: 0, autumn: 0, earlier: 0, mild: false, winter: 0, turn: (m) => m };
  const chosen = Math.max(-1, Math.min(1, Math.round(num(earlier)) || 0));
  const days = ((WRITTEN_AT - Math.abs(lat)) * KM_A_DEGREE) / KM_A_DAY - height / M_A_DAY;
  // Spring counts from 9 days: the table says itself that the Mälaren valley, 11 days by the rule, is most of a month earlier.
  // Autumn needs half a month: to cover too early does less harm than to cover too late.
  const early = Math.floor((days + 21) / MONTH), spring = early + chosen, autumn = (days < 0 ? early : Math.round(days / MONTH)) + chosen;
  const here = south(h, data);
  const mild = chosen >= 0 && mildWinter(lat, lon, height);
  return { known: true, lat, lon, height, days, spring, autumn, earlier: chosen, mild, winter: chosen < 0 ? 0 : winterHere(lat, lon, height, mild), turn: (m) => (here ? northMonth(h, data, m) : m) };   // half a year on is half a year back
}

const inYear = (m) => Math.max(1, Math.min(12, m));   // nothing slips over New Year: pruning before bud break never becomes December
/** A month of the table -> the month here, still counted as in the north. Spring moves whole months, high summer half as many, and autumn the other way. */
function moved(c, m, stays) {
  if (m <= 6) return inYear(m - c.spring);
  if (m <= 8) return m - Math.trunc(c.spring / 2);
  return m === 9 && stays ? 9 : inYear(m + c.autumn);
}
const still = (c) => !c.spring && !c.autumn;

/** The care of a species as it is here: flowering and calendar in the months of this home, without what only cold winters need. A row that needs no change comes back as it is. */
export function careHere(row, c) {
  if (!row || !c?.known) return row;
  const cold = (row.pot ? c.winter >= needs(row) : c.mild) && !row.indoors ? new Set(row.coldOnly || []) : new Set(), stay = row.indoors || still(c);
  if (stay && !cold.size && c.turn(1) === 1) return row;
  const stays = new Set(row.stays || []), out = { ...row, kalender: {} };
  for (const [m, tasks] of Object.entries(row.kalender || {})) for (const task of tasks) {
    if (cold.has(task)) continue;
    const here = c.turn(stay ? +m : moved(c, +m, stays.has(task))); (out.kalender[here] ||= []).includes(task) || out.kalender[here].push(task);
  }
  const first = (row.blom || [])[0], step = stay || !first ? 0 : moved(c, first, true) - first;   // the months of flowering keep together
  out.blom = (row.blom || []).map((m) => c.turn(inYear(m + step)));
  if (cold.has("vinter")) out.vinter = "";
  return out;
}

/* ---------- the picture ----------
 * The plants are drawn from tables for northern Sweden too: leaves from May to October, bare from November to April. The picture moves by the same months as the advice, so that
 * the almond in Athens is in flower in the month the advice tells. Snow and frost are not counted here: they come from Home Assistant. */
const TROPIC = 23.44;   // between the tropics no month is a winter, however high up
/** The month of the tables that shows how plants look here in month m of the calendar: moved() backwards, so spring and autumn each go their own way. */
export function lookMonth(c, m) {
  const n = c.turn(m); if (!c.known) return n;
  const high = Math.max(6, Math.min(8, n + Math.trunc(c.spring / 2))), spring = n + c.spring;
  const look = n <= 6 ? (spring <= 6 ? Math.max(1, spring) : high) : n <= 8 ? high : Math.min(12, Math.max(8, n - c.autumn));
  return Math.abs(c.lat) < TROPIC ? Math.max(5, Math.min(8, look)) : look;
}
/** The same for a card and a date. A season chosen in the menu shows that season as it always did, wherever the home is. */
export function plantMonth(card, date) {
  const m = date.getMonth() + 1, c = card._season ? null : climate(card._hass, card._data, card._plantEarlier);
  return c?.known ? lookMonth(c, m) : northMonth(card._hass, card._data, m);
}

/** The months the sun is counted over here, for soltimmar() in plants/plant-sun.js: the growing season of the table (May to September) moved like the advice.
 *  summer = the month with the longest day, 0 between the tropics, where every month counts. */
export function sunSeason(c) {
  if (c?.known && Math.abs(c.lat) < TROPIC) return { summer: 0, months: Array.from({ length: 12 }, (_, i) => i + 1) };
  const from = c?.known ? Math.min(6, moved(c, 5)) : 5, to = c?.known ? Math.max(7, moved(c, 9)) : 9;
  return { summer: c?.known ? c.turn(6) : 6, months: Array.from({ length: to - from + 1 }, (_, i) => (c?.known ? c.turn(from + i) : from + i)) };
}

/* The zones I–VIII are a Swedish scale. Abroad the lowest temperature says the same thing in degrees. */
const SWEDISH_ZONE = /\b[IVX]+–[IVX]+\b|\bzone? [IVX]+\b|northern Sweden/;
const inSweden = (h, c) => { const land = h?.config?.country; return land ? land === "SE" : !c?.known || (c.lat > 55.3 && c.lat < 69.1 && c.lon > 11 && c.lon < 24.2); };   // an older Home Assistant may have no country
export const hardinessHere = (h, row, c) => (SWEDISH_ZONE.test(row?.zon || "") && !inSweden(h, c) ? null : row?.zon);

const NAMES = new Map();
function monthNames(locale) {
  if (!NAMES.has(locale)) { const f = new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" }); NAMES.set(locale, Array.from({ length: 12 }, (_, m) => f.format(new Date(Date.UTC(2026, m, 15))))); }
  return NAMES.get(locale);
}
/** The months a text names, moved like the calendar. The text is in the language of locale already. field: which part of the care it is, for those that stay. */
export function monthsHere(text, row, c, locale = "en", field = "") {
  if (!text || !c?.known || ((row?.indoors || still(c)) && c.turn(1) === 1)) return text;
  const names = monthNames(locale), big = names.map((n) => n[0].toLocaleUpperCase(locale) + n.slice(1)), stays = (row?.stays || []).includes(field || text);
  const one = `(?<!\\p{L})(?:${[...new Set([...names, ...big])].sort((a, b) => b.length - a.length).join("|")})(?!\\p{L})`;
  const here = (word) => { const i = names.indexOf(word), at = (i < 0 ? big.indexOf(word) : i) + 1, m = c.turn(row?.indoors ? at : moved(c, at, stays)); return (i < 0 ? big : names)[m - 1]; };
  return String(text).replace(new RegExp(one, "gu"), here).replace(new RegExp(`(${one})–(${one})`, "gu"), (all, a, b) => (a.toLocaleLowerCase(locale) === b.toLocaleLowerCase(locale) ? a : all));
}

/** The lowest temperature the species survives, in the unit of the home, or null when no source tells. */
export const lowestHere = (h, row) => (Number.isFinite(row?.lowest) ? `${Math.round(fromC(h, row.lowest))} ${tempUnit(h)}`.replace("-", "−") : null);
/** The place the months are worked out for. feet: a home that measures in miles. */
export function placeHere(h, c) {
  if (!c?.known) return null;
  const feet = h?.config?.unit_system?.length === "mi", degree = (Math.round(Math.abs(c.lat) * 10) / 10).toFixed(1);
  return { degree, south: c.lat < 0, height: Math.round(feet ? c.height / 0.3048 : c.height), unit: feet ? "ft" : "m" };
}
