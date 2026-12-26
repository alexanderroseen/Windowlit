// Days and hours where times are told: midnight, the hour and the date, on this screen or in the home (zoneOf() in lang.js decides).
// z: a time zone, or "" for the one of the screen. Left out, it is that of the home last seen. In the zone of the screen the answers are those of Date itself.
import { zoneOf } from "./lang.js";

const DAY = 864e5, QUARTER = 9e5, ZONES = new Map();
/** How far the clocks of a zone are ahead of Greenwich at a time, in ms. null: a zone this browser does not know. Asked once per quarter of an hour, where every clock change falls: a month has some thousand hours to place. */
function ahead(t, z) {
  let x = ZONES.get(z);
  if (!x) { x = { form: null, known: new Map() }; ZONES.set(z, x); try { x.form = new Intl.DateTimeFormat("en-US", { timeZone: z, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" }); } catch { /* not known here */ } }
  if (!x.form) return null;
  const n = Math.floor(t / QUARTER), was = x.known.get(n); if (was !== undefined) return was;
  const p = {}; for (const y of x.form.formatToParts(n * QUARTER)) p[y.type] = +y.value;
  const v = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - n * QUARTER; if (x.known.size > 5000) x.known.clear(); x.known.set(n, v); return v;
}
/** The calendar and the clock on the wall at a time: { y, m (0–11), d, h, min }. */
function wall(t, z) {
  const at = new Date(t), more = z && !Number.isNaN(at.getTime()) ? ahead(at.getTime(), z) : null;
  if (more === null) return { y: at.getFullYear(), m: at.getMonth(), d: at.getDate(), h: at.getHours(), min: at.getMinutes() };
  const u = new Date(at.getTime() + more); return { y: u.getUTCFullYear(), m: u.getUTCMonth(), d: u.getUTCDate(), h: u.getUTCHours(), min: u.getUTCMinutes() };
}
/** The time when the wall shows this. Days and months run over as in new Date(y, m, d, h, min), and an hour that a clock change takes away or gives twice is chosen in the same way. */
export function wallTime(y, m, d, h = 0, min = 0, z = zoneOf()) {
  const utc = Date.UTC(y, m, d, h, min); if (!z || ahead(utc, z) === null) return new Date(y, m, d, h, min).getTime();
  const before = utc - ahead(utc - DAY, z), after = utc - ahead(utc + DAY, z);
  return before !== after && ahead(before, z) !== utc - before && ahead(after, z) === utc - after ? after : before;
}
export const hourIn = (t, z = zoneOf()) => wall(t, z).h;
/** Minutes since the clock showed midnight, 0–1439. */
export const minutesIn = (t, z = zoneOf()) => { const p = wall(t, z); return p.h * 60 + p.min; };
/** The day of the month. */
export const dateIn = (t, z = zoneOf()) => wall(t, z).d;
/** Midnight of the day that t is in, or some days later (−1: the day before), or another hour of that day. By the calendar: a day can be 23 or 25 hours. */
export const midnight = (t, days = 0, z = zoneOf(), hour = 0, min = 0) => { const p = wall(t, z); return wallTime(p.y, p.m, p.d + days, hour, min, z); };
/** A time that Home Assistant writes without a zone ("2026-12-26 18:00:00") is the clock at home, whatever the profile says. */
export function homeTime(h, text) { const s = String(text), m = /^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)(:\d\d(\.\d+)?)?$/.exec(s); return m ? wallTime(+m[1], m[2] - 1, +m[3], +m[4], +m[5], h?.config?.time_zone || "") : Date.parse(s.replace(" ", "T")); }
/** The first midnight of the month that t is in, or some months later. */
export const monthStart = (t, months = 0, z = zoneOf()) => { const p = wall(t, z); return wallTime(p.y, p.m + months, 1, 0, 0, z); };
/** How many days from now to t by the calendar: 0 today, 1 tomorrow, −1 yesterday. */
export const daysFrom = (now, t, z = zoneOf()) => { const a = wall(now, z), b = wall(t, z); return (Date.UTC(b.y, b.m, b.d) - Date.UTC(a.y, a.m, a.d)) / DAY; };
export const sameDay = (a, b, z = zoneOf()) => daysFrom(a, b, z) === 0;

const hourOf = (v, std) => { const h = v === "" || v == null ? NaN : Number(v); return Number.isInteger(h) && h >= 0 && h < 24 ? h : std; };
export const inNight = (d, start, stop, end = 6, z = zoneOf()) => {
  const from = hourOf(start, 22), to = hourOf(stop, end), h = hourIn(d, z);
  return from <= to ? h >= from && h < to : h >= from || h < to;
};
