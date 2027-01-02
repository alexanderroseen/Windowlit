


import { connect, place } from "./astro.js";
import * as bodies from "./sky-bodies.js";
import { esc } from "../overview.js";
import { t, hhmm, assign as assignE, zoneOf } from "./lang.js";
import { dateHere } from "./home-date.js";
import { homeDay } from "./idle-bin.js";
import { dayWord } from "./name-words.js";
import { tempC } from "./home-units.js";
import { partOn, partEnt } from "./part-on.js";
import { daysFrom, hourIn, inNight } from "./night-hours.js";
import * as sky from "./idle-sky.js";
import { cardWeather } from "./weather-state.js";
import { flagDay } from "./flag-days.js";
import { draw, homeLine } from "./idle-row.js";
import { cameraNow } from "./idle-camera.js";
import { storeyNames } from "./storey-name.js";
import { eachLamp, houseLamps, outsideLamps } from "./house-lamps.js";


export const fullDay = (c, d = new Date()) => { const h = hourIn(d); return inNight(d, (c || {}).idle_nightFrom, (c || {}).idle_nightTo, 5) ? "night" : h < 10 ? "morgon" : h < 17 ? "day" : "evening"; };
const KL = (d) => hhmm(null, d);
const DAY = 864e5, theDay = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
const empty = (s) => !s || /^(unknown|unavailable|none|ingen|)$/i.test(s.state);
const nameLabel = (st, id) => esc((st[id] && st[id].attributes.friendly_name) || id);

/** The date in a text, as homeDay() writes it, or null. A date without a time zone is that date in the home, wherever the screen is. */
function dateIn(v, zone) {
  let m = /^(\d{4})-(\d\d)-(\d\d)/.exec(v);
  if (m) {
    const calendar = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    if (calendar.getUTCMonth() !== +m[2] - 1 || calendar.getUTCDate() !== +m[3]) return null;
    const d = new Date(v.replace(" ", "T")); if (!Number.isFinite(d.getTime())) return null;
    return /\d\s?(?:z|[+-]\d\d(?::?\d\d)?)$/i.test(v.slice(10)) ? homeDay(d, zone) : Date.UTC(+m[1], m[2] - 1, +m[3]);
  }
  // 27.12.2026 has the day first. With a slash or a hyphen it depends on the country: only what can be read in one way is a date.
  m = /^(\d\d?)([./-])(\d\d?)\2(\d{4})(?:$|[ T,])/.exec(v); if (!m) return null;
  let day = +m[1], month = +m[3];
  if (m[2] !== "." && day !== month) { if (day <= 12 && month <= 12) return null; if (month > 12) [day, month] = [month, day]; }
  const at = new Date(Date.UTC(+m[4], month - 1, day)); return at.getUTCMonth() === month - 1 && at.getUTCDate() === day ? at.getTime() : null;
}

/** Days left until what a sensor or a calendar says. zone = the time zone of the home. */
export function daysTo(s, now = new Date(), zone) {
  if (empty(s)) return null;
  const st = s.attributes && s.attributes.start_time, v = String(st || s.state).trim();
  const rel = !st && /^\d{1,3}$/.test(v) ? Number(v) : dayWord(v);
  if (rel !== null) {   // "tomorrow" said yesterday is today: count from the day the sensor said it
    const said = new Date(s.last_updated || s.last_changed || now); return rel - (Number.isFinite(said.getTime()) ? Math.max(0, Math.round((homeDay(now, zone) - homeDay(said, zone)) / DAY)) : 0);
  }
  const d = dateIn(v, zone);
  return d === null ? null : Math.round((d - homeDay(now, zone)) / DAY);
}


export function week(d) {
  const x = new Date(theDay(d)); x.setUTCDate(x.getUTCDate() + 4 - (x.getUTCDay() || 7));
  return Math.ceil(((x - Date.UTC(x.getUTCFullYear(), 0, 1)) / DAY + 1) / 7);
}


export function advent(d) {
  const christmas = new Date(d.getFullYear(), 11, 24), fourth = theDay(christmas) - christmas.getDay() * DAY, first = fourth - 21 * DAY, now = theDay(d);
  return now >= first && now <= theDay(christmas) ? Math.min(4, Math.floor((now - first) / (7 * DAY)) + 1) : 0;
}



const CSS = `
  .vilo-info{text-shadow:0 0 3px var(--sg-vila-skugga,rgba(2,4,9,.6)),0 1px 14px var(--sg-vila-skugga,rgba(2,4,9,.6));position:absolute;pointer-events:none;box-sizing:border-box;color:var(--sg-vila-ljus,#fff);line-height:1.25;overflow-wrap:break-word}
  /* No layer of their own for the clock and the weather: the shade of the one reaches the other, and every shade lies under all the words. */
  .vilo-info{top:18px;max-width:min(32em,calc(100% - 36px));padding:6px 10px}
  .vilo-info>*,.vilo-info::before{transition:opacity var(--sg-t-scen) ease}
  .vilo-info>*{position:relative;z-index:2}
  .vilo-info::before{content:"";position:absolute;z-index:1;top:-18px;bottom:-120px;left:-22px;right:-220px;background:radial-gradient(ellipse 100% 100% at 0 0,var(--sg-vila-toning,rgba(2,4,9,.72)) 0,var(--sg-vila-toning-mitt,rgba(2,4,9,.72)) 60%,var(--sg-vila-toning-kant,rgba(2,4,9,.36)) 80%,transparent 100%)}
  .vilo-info.vh-no::before{left:-220px;right:-22px;background:radial-gradient(ellipse 100% 100% at 100% 0,var(--sg-vila-toning,rgba(2,4,9,.72)) 0,var(--sg-vila-toning-mitt,rgba(2,4,9,.72)) 60%,var(--sg-vila-toning-kant,rgba(2,4,9,.36)) 80%,transparent 100%)}
  .vilo-info.byter>*,.vilo-info.byter::before{opacity:0}
  .vilo-info.vh-nv{left:22px} .vilo-info.vh-no{right:22px;text-align:right}
  .vilo-info .vt{display:block;font-size:min(8rem,22cqw);font-weight:300;letter-spacing:-.03em;line-height:1;font-variant-numeric:tabular-nums;overflow-wrap:normal}
  @media (max-width:640px){.vilo-info .vt{font-size:min(8rem,18cqw)}}
  .vilo-info .vd{display:block;margin-top:4px;font-size:max(1.35rem,var(--sg-fs-l))}
  .vilo-info .vr{display:block;margin-top:8px;font-size:max(1.35rem,var(--sg-fs-l))}
  .vilo-info .vr+.vr{margin-top:2px}
  .vilo-info .v2{color:var(--sg-vila-dampad,#dcd8cf)}
`;

const I = {

  day(now, st) {
    if (!this.iC) this.iC = this.el.insertAdjacentHTML("beforeend", `<style>${CSS}${sky.CSS}</style>`) || 1;
    const c = this.k._config || {}, out = [];
    const hh = this.k._hassLive || this.k._hass, here = dateHere(now, zoneOf(hh));
    if (partOn(c, "vecka")) out.push(t(hh, "wk {n}", { n: week(here) }));
    const h = this.k._hassLive || this.k._hass, fd = partOn(c, "flaggdag") && flagDay(now, h, c);
    if (fd) out.push(t(h, fd));
    const a = partOn(c, "advent", h) ? advent(here) : 0;
    if (a) out.push(t(h, (here.getDay() ? ["1st week of Advent", "2nd week of Advent", "3rd week of Advent", "4th week of Advent"] : ["1st Sunday of Advent", "2nd Sunday of Advent", "3rd Sunday of Advent", "4th Sunday of Advent"])[a - 1]));
    return out.join(" · ");
  },


  rows() {
    const k = this.k, h = k._hassLive || k._hass, st = (h && h.states) || {}, out = [], c = k._config || {};
    const now = new Date(), atPos = cardWeather(k, h);
    const v = atPos && st[atPos], temp = v ? tempC(h, v, v.attributes.temperature) : NaN;

    const ad = partOn(c, "advent", h) ? advent(dateHere(now, zoneOf(h))) : 0;
    if (ad) out.unshift({ t: sky.light(ad), c: "vljus" });
    I.frost.call(this, partOn(c, "frost") && Number.isFinite(temp) && temp <= sky.FROST_DEGREES);
    I.skyDome.call(this, st, atPos && st[atPos]);
    if (partOn(c, "sun")) { const s = I.sun(st, h), p = sky.sunMode(st["sun.sun"]); if (s) out.push({ t: s[0].toUpperCase() + s.slice(1), c: "v2", el: p === null ? "" : `<span class="vbage">${sky.arc(p)}</span>` }); }
    if (partOn(c, "moon") && !bodies.moonInView(this.k)) { const m = sky.moon(st["sun.sun"], atPos && st[atPos], new Date(), place(h)); if (m) out.push({ t: m, c: "v2 vman" }); }

    if (partOn(c, "atHome")) {
      const atHome = homeLine(h, st, c, (e) => nameLabel(st, e).split(" ")[0]);
      if (atHome) out.push({ t: esc(atHome), c: "v2" });
    }
    if (this.T?.floorsOf?.(k).length > 1 && k._storey != null) out.push({ t: esc(storeyNames(k._data, h, (s, o) => t(h, s, o))(k._storey)), c: "v2" });
    return partOn(c, "dygn") && fullDay(c) === "night" ? [] : out;
  },

  camera() { return cameraNow(this); },


  aside() {
    const k = this.k, b = k._fn && k._fn.activeOnes && k._fn.activeOnes.get("bus"), g = b && ((b.bus && b.bus.visible) ? b.bus : b.against && b.against.bus);
    if (!g || !g.visible || !partOn(k._config || {}, "bussbild")) return;
    const p = g.position.clone().project(k._cam), info = this.el.querySelector(".vilo-info");
    if (p.y < 0 || Math.abs(p.x) > 1) return;
    const bra = p.x < 0 ? "vh-no" : "vh-nv";
    if (!info.classList.contains(bra)) info.className = "vilo-info " + bra;
  },


  skyDome(st, v) {
    const c = this.k._config || {};
    let el = this.el.querySelector(".vilo-himmel");
    if (!partOn(c, "skyDome") || this.T?.noGround(this.k)) { if (el) el.remove(); bodies.clear(this.k); return; }
    if (!el) { this.el.insertAdjacentHTML("afterbegin", '<div class="vilo-himmel" aria-hidden="true"><div></div><div></div></div>'); el = this.el.firstElementChild; }
    const choice = partEnt(c, "norrsken"), ids = choice ? [].concat(choice) : Object.keys(st).filter((e) => e.startsWith("binary_sensor.") && /norrsken|aurora/.test(e));
    connect(this.k); bodies.update(this.k);
    const sun = st["sun.sun"], seen = sun && this.k._nightOn ? { ...sun, state: "below_horizon", attributes: { ...sun.attributes, elevation: -20 } } : sun;   // the house always as at night (night-mode.js): stars, and no evening red
    const h = sky.skyDome(seen, v, partOn(c, "norrsken") && ids.some((id) => st[id] && st[id].state === "on"), new Date());
    assignE(el.firstElementChild, h.backdrop, "html"); assignE(el.lastElementChild, h.body, "html");
  },


  frost(turnedOn) {
    let f = this.el.querySelector(".vilo-frost");
    if (turnedOn && !f) this.el.insertAdjacentHTML("afterbegin", '<div class="vilo-frost" aria-hidden="true"></div>');
    else if (!turnedOn && f) f.remove();
  },


  sun(st, h) {
    const a = st["sun.sun"] && st["sun.sun"].attributes; if (!a) return "";
    const up = st["sun.sun"].state === "below_horizon", down = new Date(a.next_setting), opening = new Date(a.next_rising), next = up ? opening : down;
    if (!Number.isFinite(next.getTime())) return "";
    let l = (down - opening) % DAY; if (l < 0) l += DAY;
    const m = Math.round(l / 6e4);
    return `${t(h, up ? "sunrise" : "sunset")}${up && daysFrom(Date.now(), next, zoneOf(h)) > 0 ? t(h, " tomorrow") : ""} ${KL(next)}${Number.isFinite(m) ? ` · ${t(h, "daylight {h} h {m} min", { h: Math.floor(m / 60), m: m % 60 })}` : ""}`;
  },


  rad(lost) {
    const k = this.k, h = k._hassLive || k._hass;
    draw.call(this, (s, now) => daysTo(s, now, h?.config?.time_zone), partOn(k._config || {}, "dygn") && fullDay(k._config) === "night", lost);
    this.room = "";

    const outside = new Set(outsideLamps(k)), out = [...outside].filter((e) => k._on(e)).length;   // a lamp outside is told as outside, also when a room has it, as on Home
    const grp = ((k._data && k._data.roomGroups) || []).map((g) => eachLamp(k, g.light || []).filter((e) => !outside.has(e))).filter((l) => l.length);
    if (grp.length) {
      const turnedOn = grp.filter((l) => l.some((e) => k._on(e))).length, inside = turnedOn ? t(h, "Lights on in {a} of {b} rooms", { a: turnedOn, b: grp.length }) : t(h, out ? "Off indoors" : "All lights are off");
      this.room = out ? `${inside}, ${t(h, "{n} outside", { n: out })}` : inside;
    }
    else {
      const no = new Set((k._thingFm || []).map(([e]) => e)), ents = [...new Set([...eachLamp(k, (k._lamps || []).map((l) => l.ent).filter((e) => e && !no.has(e))), ...houseLamps(k)])], n = ents.length;
      if (n) { const turnedOn = ents.filter((e) => k._on(e)).length; this.room = turnedOn === 0 ? t(h, "All {n} lights off", { n }) : turnedOn === n ? t(h, "All {n} lights on", { n }) : t(h, "{a} of {n} lights on", { a: turnedOn, n }); }
    }
  }
};
export default I;
