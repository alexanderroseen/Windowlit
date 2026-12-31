// Does snow lie on the ground? The one rule for the house in 3D, its screensaver and the quick card. What somebody has chosen in Season, or for a day, goes first and is known by
// the view itself. After that comes the entity that is chosen for snow, as long as it answers, and last the weather of the last ten days. Nobody guesses from the month.
import { mergedSnow, paintGroundSnow, snowFraction } from "./snow-depth.js";
import { options } from "./lang.js";
import { tempC } from "./home-units.js";
import { cardWeather } from "./weather-state.js";

const HOUR = 36e5, DAYS = 10;   // the recorder keeps ten days unless somebody has said otherwise
const AGAIN = HOUR / 6, LOOK = HOUR / 12, BEFORE = 48 * HOUR;   // after a failure; how often the cards look; the history there has to be before an hour that is said to be without snow
/** Does snow lie on the ground? l: [{ t, s, temp }] in order, in °C or null. About half a centimetre falls in an hour, and a degree above zero takes a tenth in an hour.
    Snow that fell in the last day counts at once, and older snow until it has had time to melt. */
export function snowLies(l, now = Date.now()) {
  let pack = 0, fresh = 0, temp = null;
  l.forEach((x, i) => {
    const to = Math.min(now, i + 1 < l.length ? l[i + 1].t : now), h = Math.max(0, to - x.t) / HOUR; if (Number.isFinite(x.temp)) temp = x.temp;
    if (/^snowy/.test(x.s)) { pack = Math.min(30, pack + h * (x.s === "snowy" ? 0.5 : 0.15)); fresh += Math.max(0, to - Math.max(x.t, now - 24 * HOUR)) / HOUR; }
    else if (temp > 0) pack = Math.max(0, pack - 0.1 * temp * h);
  });
  return fresh >= 0.5 || pack >= 1;
}
const ENOUGH = { "": 1, cm: 1, "%": 20, mm: 10, m: 0.01, in: 0.4, '"': 0.4 };
/** What an entity says about snow: true, false, or null when it does not answer. A share or a depth counts from a fifth of the ground or one centimetre. A number in another unit, such as °C, is no answer. */
export function snowSaid(x) {
  const s = String(x?.state ?? "").trim().toLowerCase(), n = Number(s), least = ENOUGH[String(x?.attributes?.unit_of_measurement ?? "").trim()]; if (!s || s === "unknown" || s === "unavailable") return null;
  if (s === "on" || s === "true") return true; if (s === "off" || s === "false") return false;
  return Number.isFinite(n) && least ? n >= least : null;
}

const HOMES = new WeakMap(), NOBODY = {};   // connection -> weather entity -> { t, p, rows, now, failed }: the same for every card on the page
/** The history of a weather entity, asked for once an hour. now: is there snow, null as long as nobody knows. wait: how long a failure is left alone. */
function recorded(hass, e, wait) {
  const h = hass.liveHome || hass, home = h.connection || NOBODY; if (!HOMES.has(home)) HOMES.set(home, new Map());
  const all = HOMES.get(home), m = all.get(e) || { t: -Infinity, rows: null, now: null }, t = Date.now();
  if (t - m.t < (m.failed ? wait : HOUR)) return m;
  all.set(e, m); m.t = t; m.failed = false;
  m.p = (async () => {
    try {
      const r = await h.callWS({ type: "history/history_during_period", start_time: new Date(t - DAYS * 24 * HOUR).toISOString(), entity_ids: [e], minimal_response: false, no_attributes: false, significant_changes_only: false });
      let a = {}; m.rows = ((r && r[e]) || []).map((x) => { a = x.a || x.attributes || a; return { t: x.lu ? x.lu * 1e3 : Date.parse(x.last_updated || x.last_changed), s: x.s ?? x.state ?? "", temp: tempC(h, { attributes: a }, a.temperature) }; });
      m.now = snowLies(m.rows);
    } catch { m.failed = true; }   // what was known before is still the best there is
    look(); return m.now;
  })();
  return m;
}
/** The same at an earlier hour. When the history does not reach far enough before it: as it is now. */
function snowAt(m, t) {
  const l = (m.rows || []).filter((x) => x.t <= t);
  return l.length ? snowLies(l, t) || (t - l[0].t < BEFORE && m.now) : m.now;
}

/** For the quick card, which has asked its own entity already: the one chosen in the settings of Windowlit, then the weather e. null: nobody knows. */
export async function snowCover(h, e) {
  const own = h.demo ? null : (await options(h))?.links?.snow, said = own ? snowSaid(h.states?.[own]) : null;
  return said ?? recorded(h, e, 0).p;
}
/** For a card with a model, at once: the hour it shows, or now. While the first answer is on its way the ground is left as it is. */
export function snowOf(k) {
  const h = k._hass; if (!h?.states) return false;
  const said = snowSaid(h.states[k._data?.entityList?.snow]); if (said !== null) return said;
  const e = cardWeather(k, h); if (!e) return false;
  const m = recorded(h, e, AGAIN);
  return !!(m.now === null && !m.failed ? k._snow_on : h.timeTravel != null ? snowAt(m, h.timeTravel) : m.now);
}

const cards = new Set(); let timer = 0;
/** Every card that has a house, when an answer has come and now and then: the hour goes by also when nothing happens in the home. */
function look() {
  if (globalThis.document?.hidden) return;
  for (const k of [...cards]) {
    if (!k._scen) { cards.delete(k); continue; }   // taken down: it says so itself when it is back
    try { if (snowOf(k) !== !!k._snow_on || (k._snowFraction ?? null) !== snowFraction(k)) k._apply(); } catch (e) { console.error("windowlit: ground-snow.js", e); }
  }
  if (!cards.size) { clearInterval(timer); timer = 0; }
}
/** The card fetches this when its house has been drawn, and asks _groundSnow from then on. */
export function connect(k) {
  if (!k._scen) return;
  k._paintGroundSnow = paintGroundSnow;
  k._mergedSnow = mergedSnow;
  if (k._snow_on) k._apply();   // the house was painted before this was here
  k._groundSnow = snowOf; cards.add(k); timer ||= setInterval(look, LOOK); look();
}
