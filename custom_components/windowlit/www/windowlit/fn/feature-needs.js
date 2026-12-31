// What a feature needs from outside Windowlit, said where the feature is chosen, and whether this home has it.
import { say } from "./lang.js";
import { AUTO, AUTO_MORE } from "./bin-name.js";
import { wasteByName } from "./signs-by-name.js";
import { says } from "./home-words.js";

export const aircraftNumber = (v) => (typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN), inRange = (v, a, b) => Number.isFinite(v) && v >= a && v <= b;
// Recognise a source without loading the flight model and the sky view.
const placed = (f) => !!f && typeof f === "object" && inRange(aircraftNumber(f.latitude), -90, 90) && inRange(aircraftNumber(f.longitude), -180, 180) && "altitude" in f && ("heading" in f || "ground_speed" in f);
/** The list of aircraft in the attributes of an entity, or null. An empty "flights" counts: nothing flies there right now. */
export function aircraftList(s) {
  const a = s && s.attributes; if (!a) return null;
  if (Array.isArray(a.flights) && (!a.flights.length || a.flights.some(placed))) return a.flights;
  for (const k in a) if (k !== "flights" && Array.isArray(a[k]) && a[k].some(placed)) return a[k];
  return null;
}
import { irrigation } from "./water-day.js";

const from = (h, ...names) => names.some((n) => loaded(h, n)) || Object.values(h?.entities || {}).some((e) => names.includes(e?.platform));
const some = (h, f) => Object.entries(h?.states || {}).some(([e, s]) => !!s && f(e, s)), loaded = (h, name) => (h?.config?.components || []).includes(name);
const waste = (h, kinds) => some(h, (e) => { const [d, id] = e.split("."), as = "binary_sensor." + id; return kinds.test(d) && (AUTO.test(as) || AUTO_MORE.test(as) || wasteByName(h, e)); });
/** The integrations the network view reads (network.js, network-mesh.js). */
export const NETS = ["tplink_deco", "tplink_omada", "unifi", "fritz", "asuswrt", "luci", "ubus", "openwrt", "zwave_js", "matter"];
export const NEEDS = {
  aircraft: { what: "the integration Flightradar24 (from HACS), or a sensor with a list of aircraft", has: (h) => some(h, (e, s) => /^(sensor|switch)\./.test(e) && !!aircraftList(s)) },
  weather: { what: "a weather integration, such as Met.no", has: (h) => some(h, (e) => e.startsWith("weather.")) },
  energy: { what: "something that measures power, and for the price an integration such as Nord Pool or Tibber", has: (h) => some(h, (e, s) => e.startsWith("sensor.") && s.attributes?.device_class === "power") },
  zigbee: { what: "ZHA or Zigbee2MQTT", has: (h) => loaded(h, "zha") || Object.values(h?.devices || {}).some((d) => (d.identifiers || []).some((i) => String(i[1]).startsWith("zigbee2mqtt_"))) },
  network: { what: "a router that Home Assistant can read (TP-Link Deco or Omada, UniFi, Fritz!Box, ASUS or OpenWrt), or a Zigbee, Z-Wave or Matter network", has: (h) => NETS.some((n) => loaded(h, n)) || Object.values(h?.entities || {}).some((e) => NETS.includes(e?.platform)) || NEEDS.zigbee.has(h) },
  robots: { what: "a robot vacuum or a robot mower in Home Assistant", has: (h) => some(h, (e) => /^(vacuum|lawn_mower)\./.test(e)) },
  lawn: { what: "a robot mower in Home Assistant", has: (h) => some(h, (e) => e.startsWith("lawn_mower.")) },
  watering: { what: "an irrigation valve in Home Assistant", has: (h) => irrigation(h?.states, 0).length > 0 },
  cameras: { what: "a camera in Home Assistant", has: (h) => some(h, (e) => e.startsWith("camera.")) },
  bus: { what: "an integration for public transport, with a sensor for the departures from your stop", has: (h) => some(h, (e, s) => e.startsWith("sensor.") && !!(Array.isArray(s.attributes?.upcoming) || s.attributes?.scheduled_time || s.attributes?.expected_time)) },
  lightning: { what: "the integration Blitzortung outside the Nordic countries", has: (h) => loaded(h, "blitzortung") },
  aurora: { what: "the integration Aurora", has: (h) => from(h, "aurora") || some(h, (e) => /^binary_sensor\..*(norrsken|aurora)/.test(e)) },
  bins: { what: "a calendar or a sensor with the days for collection, such as from Waste Collection Schedule (HACS)", has: (h) => from(h, "waste_collection_schedule") || waste(h, /^(calendar|sensor|binary_sensor)$/), unsure: (h) => some(h, (e) => e.startsWith("calendar.")) },
  binCalendar: { what: "a calendar with the days for collection, such as from Waste Collection Schedule (HACS)", has: (h) => waste(h, /^calendar$/), unsure: (h) => some(h, (e) => e.startsWith("calendar.")) },
  parcels: { what: "a sensor with the number of parcels, such as from 17TRACK or Mail and Packages (HACS)", has: (h) => from(h, "seventeentrack", "mail_and_packages", "postnord") || some(h, (e) => /^sensor\..*(parcel|package|paket|pakket|pakke|colis|paquete|pacco|pacchi|paczk)/.test(e) || (e.startsWith("sensor.") && says("signs", "parcel", e.slice(7)) && !says("signs", "none", e.slice(7)))) },
};
/** What it needs and whether it is there, or "" for a feature that needs nothing. unsure: there is something that may be it, and only the owner knows. */
export function needText(h, id) { const n = NEEDS[id]; if (!n) return ""; const has = n.has(h); return [say("Needs {a}.", { a: say(n.what) }), has ? say("You have it.") : n.unsure?.(h) ? "" : say("Your Home Assistant does not have it yet.")].filter(Boolean).join(" "); }
/** Those that are not among the choices, because what they need is missing: [{ name, text }]. */
export const missing = (h, features, shown) => features.filter((f) => NEEDS[f.id] && !shown.some((s) => s.id === f.id) && !NEEDS[f.id].has(h)).map((f) => ({ name: f.nameLabel, text: needText(h, f.id) }));
