/* When a thing from the catalogue stands there: all year, in summer or winter, or in months that somebody chose. Garden furniture that is put away for the winter is hidden
   by seasonal-objects.js. Summer and winter follow the half of the earth that the home lies on; chosen months are those months. */
import { esc } from "../overview.js";
import { dateText, say } from "./lang.js";
import { south } from "./home-units.js";
import { inSeason, seasonMonth } from "./seasonal-objects.js";

const NAMED = { summer: [4, 10], winter: [11, 3] }, month = (v) => Number.isInteger(v) && v >= 1 && v <= 12;

const nameOf = (h, m) => dateText(h, new Date(2026, m - 1, 15, 12), { month: "long" });
const half = (k, m) => (south(k._hass, k._data) ? ((m + 5) % 12) + 1 : m);
/** [first, last] month, here where the home lies. */
export const monthsOf = (k, season) => (Array.isArray(season) ? season : (NAMED[season] || [1, 12]).map((m) => half(k, m)));
const now = (k) => seasonMonth(k._seasonDate ? k._seasonDate(k._sunTime) : new Date());
/** What is said when a thing is saved out of its season: it is gone from the picture at once. "" when it is seen. */
export function hiddenText(k, season) {
  return !season || inSeason(season, now(k), south(k._hass, k._data)) ? "" : say("It is put away now and comes back in {a}.", { a: nameOf(k._hass, monthsOf(k, season)[0]) });
}

const option = (v, t, on) => `<option value="${v}"${on ? " selected" : ""}>${esc(t)}</option>`;
export function seasonHtml(k, u, along = 0) {
  const own = Array.isArray(u.season), v = own ? "own" : u.season || "", h = k._hass, [a, b] = monthsOf(k, u.season), list = (m) => Array.from({ length: 12 }, (_, i) => option(i + 1, nameOf(h, i + 1), m === i + 1)).join("");
  return `<fieldset><legend>When it stands there</legend>
    <label>Shown<select data-f="season">${option("", say("All year"), !v)}${option("summer", say("In summer"), v === "summer")}${option("winter", say("In winter"), v === "winter")}${option("own", say("In months I choose"), own)}</select></label>
    ${own ? `<label>First month<select data-f="seasonFrom">${list(a)}</select></label><label>Last month<select data-f="seasonTo">${list(b)}</select></label>` : ""}
    ${v ? `<p>${esc(say("Shown from {a} to {b}, and put away the rest of the year. Then you find it in the list of added items.", { a: nameOf(h, a), b: nameOf(h, b) }))}</p>` : ""}
    ${along ? `<label class="rad"><input type="checkbox" data-f="seasonAll"${u.seasonAll ? " checked" : ""}> ${esc(say(along === 1 ? "The same for the one that comes along" : "The same for the {n} that come along", { n: along }))}</label>` : ""}
  </fieldset>`;
}
/** A field of the panel. True when it was one of these. */
export function seasonField(k, u, f, el) {
  if (f === "seasonAll") { if (el.checked) u.seasonAll = true; else delete u.seasonAll; return true; }
  if (f === "season") { if (el.value === "own") u.season = [5, 9].map((m) => half(k, m)); else if (el.value) u.season = el.value; else delete u.season; return true; }
  if (f !== "seasonFrom" && f !== "seasonTo") return false;
  const [a, b] = monthsOf(k, u.season), n = Number(el.value); if (month(n)) u.season = f === "seasonFrom" ? [n, b] : [a, n]; return true;
}
/** The saved thing with the season of the one in the hand. */
export const withSeason = (entry, season) => { const { season: was, ...rest } = entry; return season ? { ...rest, season } : rest; };
