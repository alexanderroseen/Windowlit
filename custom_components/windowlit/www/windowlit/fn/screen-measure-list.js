// Settings, Advanced: start a measurement of every screen in the home, and what each of them has answered. In words first, the figures after.
import { esc } from "./text.js";
import { hhmm, say, shortDate, why } from "./lang.js";
import { DAY_MS, RESULT, RUN, isOn } from "./screen-measure.js";

const GOOD = 25, POOR = 15, MANY = 40;   // frames a second when somebody turns the house; fewer pictures than MANY say nothing
const QUALITY = ["ultra", "high", "medium", "low"];
const fps = (p) => Math.round(p.n / p.ms * 1000);
const seconds = (ms) => (Math.round(ms / 100) / 10).toLocaleString(globalThis.sgLoc || "en", { minimumFractionDigits: 1 });

/** The rows about one screen. quality: the name of a level. */
export function rowsOf(r, quality = (q) => q) {
  const out = [], parts = r.parts || {}, of = (kind) => QUALITY.filter((q) => parts[`${kind}.${q}`]?.n >= MANY && parts[`${kind}.${q}`].ms > 0).map((q) => [q, parts[`${kind}.${q}`]]);
  for (const [q, p] of of("turn")) {
    const n = fps(p), a = { n, a: quality(q) };
    out.push(n >= GOOD ? say("Turning the house is smooth: {n} frames/s in {a}.", a) : n >= POOR ? say("Turning the house is a little jerky: {n} frames/s in {a}.", a) : say("Turning the house is slow: {n} frames/s in {a}.", a));
  }
  if (!of("turn").length) out.push(say("Nobody has turned the house on this screen yet."));
  for (const [q, p] of of("saver")) out.push(say("The screensaver draws {n} frames/s in {a}.", { n: fps(p), a: quality(q) }));
  if (r.starts?.length) { const l = r.starts.map((s) => s.ms).sort((a, b) => a - b); out.push(say("The house opens in {a} s.", { a: seconds(l[Math.floor(l.length / 2)]) })); }
  const b = r.busy; if (b?.ms > 0) out.push(say("Busy {n} % of the time. The longest stop was {a} s.", { n: Math.round(b.late / b.ms * 100), a: seconds(b.worst) }));
  if (r.lost) out.push(say("The 3D graphics were lost: {n}.", { n: r.lost }));
  return out;
}
/** The newest first. names: { [id]: name } */
export function listHtml(all, names, date, quality) {
  const l = Object.entries(all || {}).filter(([, r]) => r?.busy && r.at).sort((a, b) => b[1].at - a[1].at);
  if (!l.length) return `<p class="fnom">${esc(say("No screen has answered yet. The first numbers come after a minute."))}</p>`;
  return `<dl>${l.map(([id, r]) => `<dt>${esc(names[id] || say("Screen without a name, {a} × {b}", { a: r.px?.[0] || "?", b: r.px?.[1] || "?" }))}</dt><dd>${rowsOf(r, quality).map(esc).join("<br>")}<br><small>${esc(say("Answered {a}.", { a: date(r.at) }))}</small></dd>`).join("")}</dl>`;
}

/** setting: k (the card), o.qualityName and status(text). */
export async function mount(setting, el) {
  const k = setting.k, K = await k._source(); if (!K.follow || K.type !== "ha") return;
  let run = null, all = null, busy = false;
  const time = (t) => `${shortDate(k._hass, t)} ${hhmm(k._hass, t)}`;
  const draw = () => {
    const on = isOn(run), names = Object.fromEntries(Object.entries(k._fn?.data.displays || {}).map(([id, x]) => [id, x.nameLabel])), focus = el.contains(k.shadowRoot.activeElement);
    el.innerHTML = `<fieldset><legend>${esc(say("How well the screens manage"))}</legend>
      <p class="fnom">${esc(on ? say("Measuring until {a}. Use the screens as usual.", { a: time(run.until) }) : say("Every screen that shows the house measures itself for a day, also a tablet on the wall. Only numbers are saved, in your Home Assistant."))}</p>
      <div class="fnval"><button type="button" data-measure${busy ? " disabled" : ""}>${esc(on ? say("Stop measuring") : say("Measure all screens for a day"))}</button></div>
      ${on || Object.keys(all || {}).length ? listHtml(all, names, time, (q) => say(setting.o.qualityName[q] || q)) : ""}</fieldset>`;
    if (focus) el.querySelector("[data-measure]")?.focus({ preventScroll: true });
  };
  el.addEventListener("click", async (e) => {
    if (!e.target.closest("[data-measure]") || busy) return;
    e.stopPropagation(); const on = isOn(run), t = Date.now(); busy = true;
    try { await K.writeTo(RUN, run = on ? { t: run.t, until: 0 } : { t, until: t + DAY_MS }); setting.status(on ? say("The measurement has stopped.") : say("Measuring. Look here again tomorrow.")); }
    catch (x) { setting.status(say("Could not save ({a}). The choice is unchanged.", { a: why(x) })); run = await K.readOut(RUN).catch(() => null); }
    busy = false; draw();
  });
  const follow = (key, put) => { const of = K.follow(key, (v) => { if (!el.isConnected) return of?.(); put(v); draw(); }); return of; };
  follow(RUN, (v) => { run = v; }); follow(RESULT, (v) => { all = v; }); draw();
}
