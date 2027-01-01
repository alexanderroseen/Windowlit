// The value of the native slider is elapsed minutes, not a local clock reading.
// There can be two 01:30s or none. Use the same time zone as the date picker.
import { isoTime } from "./home-date.js";
import { dateText, hhmm, t, zoneOf } from "./lang.js";
import { sunMode, sunGeo } from "./sun-position.js";

const MINUTE = 60000;
export function timeSpan(day, zone) {
  const from = isoTime(day, {}, zone), to = isoTime(day, { days: 1 }, zone);
  return { from, to, noon: isoTime(day, { h: 12 }, zone), minutes: Math.round((to - from) / MINUTE) };
}
export const momentAt = (from, minutes) => from + minutes * MINUTE;
export const minutesAt = (from, time) => Math.round((time - from) / MINUTE);

const elevation = (time, g) => sunMode(new Date(time), g.lat, g.lon).elev;
export function lightAt(time, g) {
  if (!Number.isFinite(g?.lat) || !Number.isFinite(g?.lon)) return "";
  const e = elevation(time, g);
  if (e >= -0.833) return "Day";
  if (e < -6) return "Night";
  return e < elevation(time + MINUTE, g) ? "Dawn" : "Dusk";
}

// One sample per five minutes on a day, less detail on a week. No assumption
// about how often the sun crosses the horizon, or in which order.
export function lightBands(from, to, g) {
  const bands = [], step = Math.max(5 * MINUTE, Math.ceil((to - from) / 720));
  for (let at = from; at < to; at += step) {
    const end = Math.min(at + step, to), phase = lightAt((at + end) / 2, g);
    if (!phase) break;
    if (bands.length && bands[bands.length - 1].phase === phase) bands[bands.length - 1].end = end;
    else bands.push({ start: at, end, phase });
  }
  return bands;
}

export function timeKey(key, value, max, step, page = 60) {
  const next = { ArrowLeft: value - step, ArrowDown: value - step, ArrowRight: value + step, ArrowUp: value + step,
    Home: 0, End: max, PageUp: value + page, PageDown: value - page }[key];
  return Number.isFinite(next) ? Math.min(max, Math.max(0, next)) : null;
}

export function timeWords(h, at, g, longDay = false) {
  const phase = lightAt(at, g);
  const clock = hhmm(h, at); let suffix = "";
  if (longDay) {
    // Tell the two occurrences of the same hour apart without relying on colour.
    const options = { timeZoneName: "shortOffset", hour: "numeric" }, zone = zoneOf(h);
    if (zone) options.timeZone = zone;
    const offset = new Intl.DateTimeFormat("en", options).formatToParts(at).find(p => p.type === "timeZoneName");
    if (offset) suffix = offset.value;
  }
  return { clock, phase: [suffix, phase && t(h, phase)].filter(Boolean).join(" · "), date: dateText(h, at, { weekday: "long", day: "numeric", month: "long" }) };
}

export const stripStyle = `<style>
.daytrack{position:relative;display:block;min-width:44px}
.daytrack input.daystrip{display:block;width:100%;margin:0;box-sizing:border-box}
.daytrack.columns{background:var(--day-band,linear-gradient(currentColor,currentColor)) center/100% 14px no-repeat}
.daytrack.columns input.daystrip{background:none;width:calc(100% + 18px - 100%/var(--columns));margin:0 calc(50%/var(--columns) - 9px)}
.daytrack i{position:absolute;top:50%;height:14px;width:3px;transform:translate(-50%,-50%);background:#111;box-shadow:0 0 0 1px white;pointer-events:none}
.tidstyr .tidsp{flex-wrap:wrap}.tidphase,.sdphase{overflow-wrap:anywhere;max-width:100%}
input[type=range].daystrip{direction:ltr;touch-action:none;min-height:44px;min-width:44px;cursor:pointer;appearance:none;background:transparent var(--day-band,linear-gradient(currentColor,currentColor)) center/100% 14px no-repeat}
input[type=range].daystrip:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
.daystrip::-webkit-slider-thumb{appearance:none;box-sizing:border-box;width:18px;height:32px;border-radius:6px;border:3px solid #fff;background:#171717;box-shadow:0 0 0 2px #171717}
.daystrip::-moz-range-thumb{box-sizing:border-box;width:18px;height:32px;border-radius:6px;border:3px solid #fff;background:#171717;box-shadow:0 0 0 2px #171717}
@media (forced-colors:active){input[type=range].daystrip{appearance:auto}}
</style>`;

const colours = { Night: "#253659", Dawn: "#efad86", Day: "#f8dc70", Dusk: "#b090c4" };
export function paintStrip(range, from, to, g, bands) {
  const key = [Math.floor(from / MINUTE), Math.floor(to / MINUTE), g?.lat, g?.lon].join("/");
  if (!range.style || range.dataset.band === key) return;
  range.dataset.band = key;
  range.style.setProperty("--day-band", stripBand(from, to, g, bands));
}
function stripBand(from, to, g, bands) {
  const pct = ms => (100 * (ms - from) / (to - from)).toFixed(3) + "%";
  const stops = (bands || lightBands(from, to, g)).map(b => colours[b.phase] + " " + pct(b.start) + " " + pct(b.end));
  return stops.length ? "linear-gradient(to right," + stops.join(",") + ")" : "";
}

export function bindStrip(range, select, key = timeKey) {
  range.oninput = () => select(Number(range.value));
  range.onkeydown = e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const next = key(e.key, Number(range.value), Number(range.max), Number(range.step));
    if (next == null) return;
    e.preventDefault(); e.stopPropagation();
    range.value = next; select(next);
  };
}

export function readStrip(range, output, phaseText, h, at, g, longDay, now = false) {
  const { date, clock, phase } = timeWords(h, at, g, longDay);
  range.setAttribute("aria-valuetext", now ? t(h, "now") : date + " " + clock);
  range.setAttribute("aria-description", phase);
  if (output && output.textContent !== clock) output.textContent = clock;
  if (phaseText && phaseText.textContent !== phase) phaseText.textContent = phase;
}

// Labels and value text are escaped by the caller, marks are elapsed units.
// columns: every step is one column of the drawing above, and the handle stands under the middle of it.
export function stripHtml(h, label, max, value, text, from, to, marks = [], step = 1, columns = false) {
  const band = to > from && stripBand(from, to, sunGeo(null, h));
  const style = band ? ' style="--day-band:' + band + '"' : "";
  const ticks = marks.map(n => `<i aria-hidden="true" style="left:calc(9px + (100% - 18px) * ${n / (max || 1)})"></i>`).join("");
  const under = columns ? ` columns" style="--columns:${max + 1}${band ? ";--day-band:" + band : ""}` : "";
  return `${stripStyle}<span class="daytrack${under}">${ticks}<input class="daystrip" type="range" role="slider" min="0" max="${max}" step="${step}" value="${value}" aria-valuenow="${value}" aria-valuetext="${text}" aria-label="${label}"${columns ? "" : style}></span>`;
}

export function playLabel(button, h, playing, name = "Play") {
  button.textContent = t(h, playing ? "Pause" : name);
  button.setAttribute("aria-pressed", String(playing));
}
