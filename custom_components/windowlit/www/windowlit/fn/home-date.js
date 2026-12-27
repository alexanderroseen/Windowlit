// The date where times are told (zoneOf() in lang.js decides: this screen or the home), for what reads the month, the date and the weekday, and for a date field.
// z: as in night-hours.js. In the zone of the screen the answers are those of Date itself.
import { zoneOf } from "./lang.js";
import { daysFrom, minutesIn, wallTime } from "./night-hours.js";

/** Whole days by the calendar there since 1 January 2000. */
const dayNumber = (t, z) => daysFrom(wallTime(2000, 0, 1, 0, 0, z), t, z);
/** The day that t is in there, as midnight of the same date on this screen: getFullYear(), getMonth(), getDate() and getDay() are those of the day there. A date, no moment. */
export const dateHere = (t, z = zoneOf()) => new Date(2000, 0, 1 + dayNumber(t, z));
/** The same year and time of day on another date (m: 0–11), as setMonth(m, d): the season chosen in the menu. */
export const inSeason = (t, m, d, z = zoneOf()) => wallTime(dateHere(t, z).getFullYear(), m, d, 0, minutesIn(t, z), z) + (+t % 6e4);
/** 2026-07-10, as a date field wants it. */
export const isoDay = (t, z = zoneOf()) => new Date(Date.UTC(2000, 0, 1 + dayNumber(t, z))).toISOString().slice(0, 10);
/** The time when the clock there shows this on the day of a date field, or some days later. The minutes may run over: 90 is half past one. */
export const isoTime = (day, { days = 0, h = 0, min = 0 } = {}, z = zoneOf()) => { const [y, m, d] = day.split("-").map(Number); return wallTime(y, m - 1, d + days, h, min, z); };
