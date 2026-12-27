/* Which days a home flies its flag. Five countries have a list of their own, ten more have their national day, and everybody can choose a sensor or a calendar instead.
   SE  Förordning (1982:270) om allmänna flaggdagar  https://lagen.nu/1982:270
   NO  Forskrift 21 Oct 1927 nr. 9733 § 4, as it reads from 1 January 2027 (nr. 2731/2026)  https://lovdata.no/dokument/LTI/forskrift/2026-12-11-2731
   DK  Justitsministeriet, CIS nr 10155 af 19/12/2024  https://www.retsinformation.dk/api/pdf/247503
   FI  Decree 383/1978 as amended by 1259/2025, and the customary days of the State Calendar  https://almanakka.helsinki.fi/en/flag-days-and-holidays/flag-days-in-finland/
   IS  Presidential decree 5/1991  https://www.stjornarradid.is/verkefni/stjornskipan-og-thjodartakn/thjodartakn/fani-islands/notkun-fanans/
   A birthday follows the person: look at the list again when a king, a queen or a president changes. */
import { partEnt } from "./part-on.js";
import { lang, t, zoneOf } from "./lang.js";
import { dateHere } from "./home-date.js";
import { hourIn } from "./night-hours.js";

/** The country of the home, two letters. A Swedish home that has not said where it is counts as Sweden. */
export const landOf = (h) => String((h && h.config && h.config.country) || (h && lang(h) === "sv" ? "SE" : "")).toUpperCase();

export function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
  return new Date(y, Math.floor(n / 31) - 1, (n % 31) + 1);
}
const keyOf = (d) => `${d.getMonth() + 1}-${d.getDate()}`;
const fromEaster = (d) => Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(...((e) => [e.getFullYear(), e.getMonth(), e.getDate()])(easter(d.getFullYear())))) / 864e5);
/* The weekday (0 = Sunday) that falls on one of the seven days from this one: "the second Sunday in May" is Sunday from 8 May. */
const from = (d, month, first, weekday) => d.getMonth() + 1 === month && d.getDay() === weekday && d.getDate() >= first && d.getDate() < first + 7;
const every = (d, years, one) => (d.getFullYear() - one) % years === 0;

const FIXED = {
  SE: { "1-1": "New Year's Day", "1-28": "The King's name day", "3-12": "The Crown Princess's name day", "4-30": "The King's Birthday", "5-1": "May Day", "6-6": "National Day of Sweden",
    "7-14": "Crown Princess's birthday", "8-8": "The Queen's name day", "10-24": "United Nations Day", "11-6": "Gustavus Adolphus Day", "12-10": "Nobel Day", "12-23": "The Queen's Birthday", "12-25": "Christmas Day" },
  NO: { "1-1": "New Year's Day", "1-21": "Crown Princess Ingrid Alexandra's birthday", "2-6": "Sami National Day", "5-1": "May Day", "5-8": "Liberation and Veterans Day", "5-17": "Constitution Day", "6-7": "Dissolution of the union in 1905",
    "7-4": "Queen Sonja's birthday", "7-20": "King Haakon's birthday", "7-29": "Saint Olaf's Day", "8-19": "Queen Mette-Marit's birthday", "12-25": "Christmas Day" },
  DK: { "1-1": "New Year's Day", "2-5": "Queen Mary's birthday", "2-6": "Princess Marie's birthday", "4-9": "Day of the occupation in 1940", "4-16": "Queen Margrethe's birthday", "4-21": "Princess Isabella's birthday", "4-29": "Princess Benedikte's birthday",
    "5-5": "Liberation Day", "5-26": "King Frederik's birthday", "6-5": "Constitution Day", "6-7": "Prince Joachim's birthday", "6-15": "Valdemar's Day and Reunification Day", "6-21": "National Day of Greenland", "7-29": "National Day of the Faroe Islands",
    "9-5": "Flag day for those sent abroad", "10-15": "Crown Prince Christian's birthday", "12-25": "Christmas Day" },
  FI: { "2-5": "Runeberg Day", "2-28": "Kalevala Day", "3-19": "Minna Canth Day", "4-9": "Mikael Agricola Day", "4-27": "National War Veterans' Day", "5-1": "May Day", "5-9": "Europe Day", "5-12": "Snellman Day", "6-4": "Flag Day of the Defence Forces",
    "7-6": "Eino Leino Day", "10-1": "Miina Sillanpää Day", "10-10": "Aleksis Kivi Day", "10-24": "United Nations Day", "11-6": "Finnish Swedish Heritage Day", "11-20": "Children's Day", "12-6": "Independence Day", "12-8": "Sibelius Day" },
  IS: { "1-1": "New Year's Day", "5-1": "May Day", "6-17": "National Day of Iceland", "10-11": "The President's birthday", "11-16": "Icelandic Language Day", "12-1": "Sovereignty Day", "12-25": "Christmas Day" },
};
const midsummer = (d) => from(d, 6, 20, 6) && "Midsummer Day";
/* What moves. In Finland the third Sunday in April is not used when it is Easter Day or the Sunday after: the vote is then the Sunday before Easter (vaalilaki 714/1998).
   Not here, because nobody can work them out: a second round or a new president in Finland, elections to the European Parliament and referendums.
   The day of a Norwegian election is decided each time. It has been the second Monday in September since 2009. */
function finnishVote(d, e) {
  const y = d.getFullYear(), near = (n) => { const p = easter(y); p.setDate(p.getDate() + n); return from(p, 4, 15, 0); };
  if (y % 2) return (near(0) || near(7) ? e === -7 : from(d, 4, 15, 0)) && "Election Day";   // parliament 2027, 2031 … and municipalities 2025, 2029 …
  return every(d, 6, 2024) && from(d, 1, 22, 0) && "Election Day";                              // president 2024, 2030 …
}
const MOVING = {
  SE: (d, e) => (e === 0 ? "Easter Day" : e === 49 ? "Whit Sunday" : midsummer(d) || (every(d, 4, 2022) && from(d, 9, 8, 0) && "Election Day")),
  NO: (d, e) => (e === 0 ? "Easter Day" : e === 49 ? "Whit Sunday" : every(d, 4, 2025) && from(d, 9, 8, 1) && "Election Day"),
  DK: (d, e) => ({ "-2": "Good Friday", 0: "Easter Day", 39: "Ascension Day", 49: "Whit Sunday" })[e],
  FI: (d, e) => finnishVote(d, e) || midsummer(d) || (from(d, 5, 8, 0) && "Mother's Day") || (from(d, 5, 15, 0) && "Remembrance Day") || (from(d, 8, 25, 6) && "Finnish Nature Day") || (from(d, 11, 8, 0) && "Father's Day"),
  // Seamen's Day is the first Sunday in June, or the Sunday after when that is Whit Sunday (law 20/1987)
  IS: (d, e) => ({ "-2": "Good Friday", 0: "Easter Day", 49: "Whit Sunday" })[e] || (from(d, 4, 19, 4) && "First Day of Summer") || ((from(d, 6, 1, 0) || (e === 56 && from(d, 6, 8, 0))) && "Seamen's Day"),
};
/* Ten more countries, by the law or the official page of each. Only the national day: most of them have no list for homes, and a public holiday is not a day for the flag everywhere.
   DE Einigungsvertrag art. 2 · US 5 U.S.C. § 6103 · CA Holidays Act, R.S.C. 1985 c. H-5 · AU australiaday.org.au · NL rijksoverheid.nl, vlaginstructie (26 April when the 27th is a Sunday)
   FR elysee.fr, la fête nationale du 14 juillet · BE law of 27 May 1890 · IT legge 260/1949 · CH Bundesverfassung art. 110 · AT BGBl. 298/1965 */
const NATIONAL = { DE: ["10-3", "Day of German Unity"], US: ["7-4", "Independence Day"], CA: ["7-1", "Canada Day"], AU: ["1-26", "Australia Day"], NL: ["4-27", "King's Day"],
  FR: ["7-14", "National Day of France"], BE: ["7-21", "National Day of Belgium"], IT: ["6-2", "Republic Day"], CH: ["8-1", "Swiss National Day"], AT: ["10-26", "National Day of Austria"] };
function national(land, d) {
  const [day, name] = NATIONAL[land] || [];
  if (land === "NL" && d.getMonth() === 3 && d.getDate() > 25) return (d.getDate() === 26 ? d.getDay() === 6 : d.getDate() === 27 && d.getDay() !== 0) ? name : null;
  return keyOf(d) === day ? name : null;
}
export const LISTED = Object.keys(FIXED), WITH_NATIONAL_DAY = Object.keys(NATIONAL);

/** The flag day in a country, or null. half: the flag flies at half-mast. land: another flag than that of the country. */
export function dayIn(land, d) {
  if (!FIXED[land]) { const name = national(land, d); return name ? { name } : null; }
  const moving = MOVING[land](d, fromEaster(d)) || null, fixed = FIXED[land][keyOf(d)] || null, name = land === "SE" ? fixed || moving : moving || fixed;
  if (!name) return null;
  if (name === "Good Friday" || (land === "DK" && keyOf(d) === "4-9" && d.getHours() < 12)) return { name, half: true };
  return land === "DK" && name === FIXED.DK["6-21"] ? { name, land: "GL" } : land === "DK" && name === FIXED.DK["7-29"] ? { name, land: "FO" } : { name };
}

const says = (s) => (s && !/^(unknown|unavailable|none|ingen|nej|off|)$/i.test(s.state) ? s.state : null);
const event = (s) => (s && s.state === "on" ? (s.attributes && (s.attributes.message || s.attributes.friendly_name)) || null : null);
export function ownSource(h, c) {
  const st = (h && h.states) || {};
  return [].concat(partEnt(c, "flaggdag") || Object.keys(st).find((e) => e.startsWith("sensor.") && e.includes("flaggdag")) || [])[0] || null;
}
/** The calendar of the integration Holiday for the country of the home. It keeps the name of its country as its location, in the language Home Assistant had then. */
export function holidays(h) {
  const land = landOf(h), names = new Set();
  if (!/^[A-Z]{2}$/.test(land)) return null;
  for (const l of [h.config && h.config.language, h.language, "en"]) if (l) try { names.add(new Intl.DisplayNames([l], { type: "region" }).of(land)); } catch { /* a language that the browser does not know */ }
  return Object.keys(h.states || {}).find((e) => e.startsWith("calendar.") && ((h.entities || {})[e] || {}).platform === "holiday" && [...names].some((n) => { const at = String((h.states[e].attributes || {}).location || ""); return at === n || at.startsWith(n + ","); })) || null;
}

/** What today is: { name, flag, land, half } or null. flag: whether the flag goes up, not only the name after the date.
    A source of one's own goes first, then the list of the country. In other countries the name of a holiday comes from the calendar, and the flag goes up on the national day. */
export function today(now, h, c) {
  const land = landOf(h), own = ownSource(h, c), st = (h && h.states) || {};
  if (own) { const name = (own.startsWith("calendar.") ? event : says)(st[own]); return name ? { name, flag: true, land, half: false } : null; }
  const z = zoneOf(h), at = dateHere(now, z); at.setHours(hourIn(now, z));   // the date there, and the hour: a flag can go to the top at noon
  const day = dayIn(land, at), calendar = !FIXED[land] && holidays(h), name = (calendar && event(st[calendar])) || (day && day.name);
  return name ? { name, flag: !!day, land: (day && day.land) || land, half: !!(day && day.half) } : null;
}
export const flagDay = (now, h, c) => (today(now, h, c) || {}).name || null;

/** What the settings say below "Flag day" (part "flaggdag") and "Flag pole" ("flaggstang") when the country gives less than all of it. Empty: nothing to say. drawn: whether the flag of the country can be drawn. */
export function flagNote(h, c, part, drawn) {
  const land = landOf(h), own = ownSource(h, c), pole = part === "flaggstang", known = !!(FIXED[land] || NATIONAL[land]);
  if (pole && land && !drawn && (own || known)) return t(h, "The flag of your country is not drawn here, so no flag is shown.");
  if (own) return pole && !land ? t(h, "Home Assistant does not know which country the home is in, so no flag is shown.") : "";
  if (!land) return t(h, "Home Assistant does not know which country the home is in, so there are no flag days. Choose the country in Home Assistant, or a sensor or a calendar under Where the information comes from.");
  if (FIXED[land]) return "";
  if (NATIONAL[land]) return t(h, "In your country only the national day is a flag day here: {day}. For more days, choose a sensor or a calendar under Where the information comes from.", { day: t(h, NATIONAL[land][1]) });
  return t(h, "There are no flag days for your country here. Choose a sensor or a calendar under Where the information comes from.");
}
