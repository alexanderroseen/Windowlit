// The rain, the thunder and the northern lights in one line for the views that have no map: Home and Check. Silent as long as there is nothing to say.
// One question every five minutes for the whole page, and none while the page is hidden.
import { command } from "./commands.js";
import { distance, wayWord } from "./aircraft-data.js";
import { say } from "./lang.js";
import { words } from "./rain-words.js";
import { cloudCover, weatherSource } from "./weather-state.js";
import { south, tempC } from "./home-units.js";

const EVERY = 5 * 60e3, CLOSE_M = 30e3, FRESH_S = 20 * 60;
const kept = { said: null, at: 0, none: false }, waiting = new Set();

/** Asks when it is time, and calls redraw when there is an answer. */
export function askRain(h, redraw, now = Date.now()) {
  if (kept.none || !h?.callWS || !h.config || document.hidden) return; if (redraw) waiting.add(redraw); if (kept.busy || now - kept.at < EVERY) return; kept.busy = true; kept.at = now;
  command(h, "area_rain_home").then((r) => { kept.said = r; }).catch((e) => { if (e?.code === "unknown_command") kept.none = true; else kept.said = null; }).finally(() => { kept.busy = false; const all = [...waiting]; waiting.clear(); for (const f of all) f(); });
}
export const snowing = (h) => { const s = h.states?.[weatherSource(h)]; return !!s && (/snow/.test(s.state) || (Number.isFinite(s.attributes?.temperature) && tempC(h, s, s.attributes.temperature) <= 0.5)); };

/** Lightning from the Blitzortung integration, when it is installed: [{ lat, lon, t }] with the newest first. */
export function strikes(h) {
  return Object.entries(h.states || {}).filter(([id, s]) => id.startsWith("geo_location.") && s?.attributes?.source === "blitzortung" && Number.isFinite(s.attributes.latitude) && Number.isFinite(s.attributes.longitude))
    .map(([, s]) => ({ lat: s.attributes.latitude, lon: s.attributes.longitude, far: Number(s.state), unit: s.attributes.unit_of_measurement, t: Date.parse(s.attributes.publication_date || s.last_changed) / 1000 })).sort((a, b) => b.t - a.t);
}
const R = Math.PI / 180;
export function farAndWay(a, b) {
  const p = a.lat * R, q = b.lat * R, d = (b.lon - a.lon) * R, s = Math.sin((q - p) / 2) ** 2 + Math.cos(p) * Math.cos(q) * Math.sin(d / 2) ** 2;
  return { far: 12742e3 * Math.asin(Math.min(1, Math.sqrt(s))), way: (Math.atan2(Math.sin(d) * Math.cos(q), Math.cos(p) * Math.sin(q) - Math.sin(p) * Math.cos(q) * Math.cos(d)) / R + 360) % 360 };
}
/** The closest lightning of the last twenty minutes within 30 km, or null: [metres, degrees, seconds]. */
export function thunder(h, said, now) {
  const home = { lat: h.config?.latitude, lon: h.config?.longitude }, own = strikes(h).map((s) => { const x = farAndWay(home, s); return [x.far, x.way, s.t]; }), all = said?.lightning ? [...own, [said.lightning[0] * 1000, said.lightning[1], said.lightning[2]]] : own;
  return all.filter((x) => x[0] <= CLOSE_M && now - x[2] <= FRESH_S && now - x[2] > -120).sort((a, b) => a[0] - b[0])[0] || null;
}
/** The nearest flash of the last half hour within 200 km, in words: how far, which way and how long ago. flashes: [[seconds, lat, lon]]. "" when there is none. */
export function flashSaid(h, flashes, now) {
  const home = { lat: h.config?.latitude, lon: h.config?.longitude }; let best = null;
  for (const [t, lat, lon] of flashes) { if (now - t > 1800 || now - t < -120) continue; const x = farAndWay(home, { lat, lon }); if (x.far <= 200e3 && (!best || x.far < best.far)) best = { ...x, t }; }
  if (!best) return ""; const n = Math.floor((now - best.t) / 60), v = say("{v} to the {d}", { v: distance(h, best.far), d: wayWord(h, best.way) });
  return n < 1 ? say("Nearest lightning {v}, just now.", { v }) : say("Nearest lightning {v}, {n} min ago.", { v, n });
}
/** The northern lights: Home Assistant's own Aurora integration says that they can be seen, it is dark and the sky is not covered. */
export function aurora(h) {
  const is = (id, s, d) => id.startsWith(d) && (h.entities?.[id]?.platform === "aurora" || /aurora/.test(id)), all = Object.entries(h.states || {}), on = all.find(([id, s]) => is(id, s, "binary_sensor.") && s.state === "on"); if (!on) return null;
  const sun = h.states["sun.sun"]?.attributes?.elevation; if (Number.isFinite(sun) && sun > -6) return null;
  const s = h.states[weatherSource(h)]; if (s && (cloudCover(s.state, s.attributes) ?? 0) > 0.7) return null;
  const p = all.find(([id, q]) => is(id, q, "sensor.") && q.attributes.unit_of_measurement === "%" && Number.isFinite(Number(q.state))); return { id: on[0], percent: p ? Math.round(Number(p[1].state)) : null };
}

/** The lines right now, the most important first: [{ id, icon, name, value, warn, ent }]. */
export function skyLines(h, now = Date.now() / 1000) {
  if (!h?.states || h.timeTravel != null) return []; const out = [], said = kept.said, bolt = thunder(h, said, now), snow = snowing(h);
  if (bolt) out.push({ id: "thunder", icon: "lightning", warn: true, name: say("Thunder close by"), value: say("{v} to the {d}", { v: distance(h, bolt[0]), d: wayWord(h, bolt[1]) }), t: bolt[2] });
  const w = words(h, said, now, snow ? "snow" : "rain"); if (w && !w.down && (w.wet || w.coming)) out.push({ id: "rain", icon: snow ? "snow" : "rain", name: w.head, value: w.more, t: w.at });
  const a = aurora(h); if (a) out.push({ id: "aurora", icon: "moon", name: say("Northern lights possible"), value: (a.percent === null ? "" : say("{n}% chance", { n: a.percent }) + ". ") + say(south(h) ? "Look to the south." : "Look to the north."), ent: a.id });
  return out;
}
/** The same lines as one row for Home: the most important in words, and how many more. The whole of it stands in a sheet, where the lamps outside can be turned off too. */
export function skyRow(h, lines, lit) {
  if (!lines.length) return []; const { t: _, ...first } = lines[0], dark = lit && lines.some((r) => r.id === "aurora"); if (lines.length === 1 && !dark) return [first];
  const more = lines.length > 1 ? say("{n} more", { n: lines.length - 1 }) : ""; return [{ ...first, id: "sky", ent: "", act: "sky", value: [more ? (first.value || "").replace(/\.$/, "") : first.value, more].filter(Boolean).join(" · ") }];
}
export async function openSky(h, lines, lamps, ask, tell) {
  if (!lines.length) return; const dark = lamps.length && lines.some((r) => r.id === "aurora"), text = lines.map((r) => r.name + (r.value ? " · " + r.value : "")).join("\n"), title = say("Weather");
  if (!dark) return ask({ title, text, choice: [{ id: false, text: say("Close") }] });
  if (await ask({ title, text: text + "\n\n" + darkText(lamps), ja: say("Turn off outside for {n} min", { n: DARK_MIN }), no: say("Close") })) return rest(h, lamps, tell);
}
const darkText = (lamps) => say("Lamps that go out: {n}. They are lit again after {m} minutes, also if you close this page.", { n: lamps.length, m: DARK_MIN });
/** Turns off the lamps outside after a question, and Home Assistant lights them again by itself, also when this screen has been closed. */
export const DARK_MIN = 30;
export async function goDark(h, lamps, ask, tell) {
  if (!lamps.length) return tell(say("Everything outside is already off.")); if (!(await ask({ title: say("Turn off outside?"), text: darkText(lamps), ja: say("Turn off") }))) return; return rest(h, lamps, tell);
}
async function rest(h, lamps, tell) {
  try { const r = await command(h, "lights_rest", { lamps, minutes: DARK_MIN }); tell(r.off ? say("Off outside. The lamps are lit again in {m} minutes.", { m: DARK_MIN }) : say("Nothing was turned off. You may not have the right to these lamps.")); }
  catch (e) { tell(say("The lamps could not be turned off. Try again.")); }
}
export const forTest = kept;
