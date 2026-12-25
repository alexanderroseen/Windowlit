// The care of the plants for the place where the home is. plants/care.json is written for northern Sweden: here its months are moved,
// and advice that only cold winters need is left out where the winter is mild. The table itself is never changed.
//
// How much earlier spring comes: it moves north through Europe at 44 km a day and uphill at 32 m a day
// (Chmielewski & Rötzer, Phänologie-Journal 17, Deutscher Wetterdienst 2001, from the International Phenological Gardens;
// the maps are in Rötzer & Chmielewski 2001, Climate Research 18:249-257). Autumn is moved as many days the other way. That half is
// our own reckoning: the rule is about spring. It was compared with NASA POWER temperatures 2001-2020, see tests/plant-climate.test.mjs.
import { fromC, northMonth, south, tempUnit } from "./home-units.js";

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

/** What the place of the home does to the care. data: the drawn home, whose own place goes first, as for the sun. earlier: what somebody has chosen. */
export function climate(h, data, earlier = 0) {
  const g = data?.surroundings?.geo, own = Number.isFinite(g?.lat) && Number.isFinite(g?.lon), c = h?.config || {};
  const lat = own ? g.lat : num(c.latitude), lon = own ? g.lon : num(c.longitude), height = num(c.elevation) || 0;
  const known = Number.isFinite(lat) && Number.isFinite(lon) && !(lat === 0 && lon === 0);
  if (!known) return { known: false, days: 0, spring: 0, autumn: 0, earlier: 0, mild: false, turn: (m) => m };
  const chosen = Math.max(-1, Math.min(1, Math.round(num(earlier)) || 0));
  const days = ((WRITTEN_AT - Math.abs(lat)) * KM_A_DEGREE) / KM_A_DAY - height / M_A_DAY;
  // Spring counts from 9 days: the table says itself that the Mälaren valley, 11 days by the rule, is most of a month earlier.
  // Autumn needs half a month: to cover too early does less harm than to cover too late.
  const early = Math.floor((days + 21) / MONTH), spring = early + chosen, autumn = (days < 0 ? early : Math.round(days / MONTH)) + chosen;
  const here = south(h, data);
  return { known: true, lat, lon, height, days, spring, autumn, earlier: chosen, mild: chosen >= 0 && mildWinter(lat, lon, height), turn: (m) => (here ? northMonth(h, data, m) : m) };   // half a year on is half a year back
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
  const cold = c.mild && !row.indoors ? new Set(row.coldOnly || []) : new Set(), stay = row.indoors || still(c);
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
