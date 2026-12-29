// What the rain radar means at home, in words. The sure thing first: how long it stays the way it is now. What comes after half an hour is only "perhaps".
import { hhmm, say } from "./lang.js";

const MIN = 60;
const WORDS = { rain: ["", "Light rain", "Rain", "Heavy rain"], snow: ["", "Light snow", "Snow", "Heavy snow"] };
const LOWER = { rain: ["", "light rain", "rain", "heavy rain"], snow: ["", "light snow", "snow", "heavy snow"] };
export const strength = (level, kind = "rain") => (level ? say((WORDS[kind] || WORDS.rain)[level]) : say("Dry"));

/** The rain at home as [[seconds, level]] → { level, until, next, sure, end }. until: when it changes, or null within what is known.
 *  A single light drop in the forecast is no rain, and ten minutes without rain in the middle of it is not dry. */
export function outlook(said, now) {
  const all = said?.rain || [], past = all.filter(([t]) => t <= now), ahead = all.filter(([t]) => t > now); if (!past.length) return null;
  const level = past.at(-1)[1], wet = level > 0; let at = -1;
  for (let i = 0; i < ahead.length && at < 0; i++) {
    const v = ahead[i][1], more = ahead.slice(i + 1, i + 3).map((p) => p[1]);
    if (!wet && v > 0 && (v > 1 || more[0] > 0)) at = i;
    if (wet && !v && more.length === 2 && more.every((x) => !x)) at = i;
  }
  const end = ahead.length ? ahead.at(-1)[0] : now, sureTo = now + (said.sure_minutes || 30) * MIN;
  if (at < 0) return { level, until: null, next: 0, sure: false, end };
  return { level, until: ahead[at][0], next: wet ? 0 : Math.max(...ahead.slice(at, at + 4).map((p) => p[1])), sure: ahead[at][0] <= sureTo, end };
}
/** Always the earlier side, so that nobody is surprised: to five minutes when it is near, to a quarter when it is not. */
export const about = (t, sure) => { const s = (sure ? 5 : 15) * MIN; return Math.floor(t / s) * s; };

/** { head, more, wet, coming } or null when there is nothing to say. h: Home Assistant, now: seconds, kind: "rain" or "snow". */
export function words(h, said, now, kind = "rain") {
  if (!said || !said.source) return null;
  if (said.latest && now - said.latest > 30 * MIN || (!said.latest && said.failed_since)) return { head: say("The radar does not answer"), more: said.latest ? say("The latest picture is from {t}.", { t: hhmm(h, said.latest * 1000) }) : say("Tries again by itself."), wet: false, coming: false, down: true };
  if (said.covered === false) return { head: say("No radar sees your home"), more: said.credit ? say("{a} has no picture of this place right now.", { a: said.credit }) : "", wet: false, coming: false, down: true };
  const o = outlook(said, now); if (!o) return null;
  const wet = o.level > 0, low = LOWER[kind] || LOWER.rain, what = strength(o.level, kind);
  if (o.until === null) {
    const m = Math.floor((o.end - now) / MIN / 15) * 15;
    if (m < 15) return { head: wet ? say("{rain} at home right now", { rain: what }) : say("Dry at home right now"), more: "", wet, coming: false };
    return { head: wet ? say("{rain} at home", { rain: what }) : say("Dry at home"), more: wet ? say("It looks set to go on for at least {n} min.", { n: m }) : say("No rain in sight for the next {n} min.", { n: m }), wet, coming: false };
  }
  let t = about(o.until, o.sure); if (t <= now) t = Math.ceil(now / 300) * 300;
  const time = hhmm(h, t * 1000);
  if (wet) return { head: say("{rain} at home until about {t}", { rain: what, t: time }), more: o.sure ? say("Then dry.") : say("Then perhaps dry."), wet, coming: false, at: t };
  if (o.until - now < 7 * MIN) return { head: say("{rain} at home any minute", { rain: strength(o.next, kind) }), more: "", wet, coming: true, at: t };
  return { head: say("Dry at home until about {t}", { t: time }), more: o.sure ? say("Then {rain}.", { rain: say(low[o.next]) }) : say("Then perhaps {rain}.", { rain: say(low[o.next]) }), wet, coming: true, at: t };
}
