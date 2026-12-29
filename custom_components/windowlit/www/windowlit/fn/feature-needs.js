// What a feature needs from outside Windowlit, said where the feature is chosen, and whether this home has it.
import { say } from "./lang.js";
import { listIn } from "./aircraft-data.js";

const some = (h, f) => Object.entries(h?.states || {}).some(([e, s]) => !!s && f(e, s)), loaded = (h, name) => (h?.config?.components || []).includes(name);
export const NEEDS = {
  aircraft: { what: "the integration Flightradar24 (from HACS), or a sensor with a list of aircraft", has: (h) => some(h, (e, s) => /^(sensor|switch)\./.test(e) && !!listIn(s)) },
  weather: { what: "a weather integration, such as Met.no", has: (h) => some(h, (e) => e.startsWith("weather.")) },
  energy: { what: "something that measures power, and for the price an integration such as Nord Pool or Tibber", has: (h) => some(h, (e, s) => e.startsWith("sensor.") && s.attributes?.device_class === "power") },
  zigbee: { what: "ZHA or Zigbee2MQTT", has: (h) => loaded(h, "zha") || Object.values(h?.devices || {}).some((d) => (d.identifiers || []).some((i) => String(i[1]).startsWith("zigbee2mqtt_"))) },
  lightning: { what: "the integration Blitzortung outside the Nordic countries", has: (h) => loaded(h, "blitzortung") },
};
/** One sentence, or "" for a feature that needs nothing. */
export function needText(h, id) { const n = NEEDS[id]; return n ? `${say("Needs {a}.", { a: say(n.what) })} ${say(n.has(h) ? "You have it." : "Your Home Assistant does not have it yet.")}` : ""; }
/** Those that are not among the choices, because what they need is missing: [{ name, text }]. */
export const missing = (h, features, shown) => features.filter((f) => NEEDS[f.id] && !shown.some((s) => s.id === f.id) && !NEEDS[f.id].has(h)).map((f) => ({ name: f.nameLabel, text: needText(h, f.id) }));
