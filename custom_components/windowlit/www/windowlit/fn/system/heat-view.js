// What the confirmed heating shows right now: sources, thermostats, hot water, supply and return. Reads, never draws or controls.
//   const v = readHeating(hass, bound(card, "heat"), { room: (entity) => "Kitchen" });   v.state: "unlinked" | "empty" | "silent" | "ok"
import { t } from "../lang.js";
import { okS } from "./contract.js";
import { noHeating } from "./heat-find.js";
import { HEAT_SOURCES, mainKind } from "./heat-sources.js";
import { name, num, tempHome, watt } from "./units.js";

const n = (v) => (v == null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const LIVE = ["thermostats", "hotWater", "hotWaterTemp", "supply", "returnTemp", "power", "heatPower", "cop", "thermometers"];
const DOES = { heating: "heating", preheating: "preheating", cooling: "cooling", drying: "drying", defrosting: "defrosting", fan: "fan only", idle: "resting", off: "off" };
const WATER = { off: "off", eco: "eco", electric: "electric", gas: "gas", heat_pump: "heat pump", high_demand: "high demand", performance: "performance" };

function thermostat(h, x, room) {
  const s = x.id && h.states[x.id], a = (s && s.attributes) || {}, there = okS(s);
  const low = n(a.target_temp_low), high = n(a.target_temp_high), one = n(a.temperature), m = Array.isArray(a.hvac_modes) ? a.hvac_modes : [];
  const does = !there ? null : s.state === "off" ? "off" : Object.hasOwn(DOES, a.hvac_action) ? a.hvac_action : null;   // no hvac_action: the device does not say, and the card does not guess
  return { id: x.id || x.e, nameLabel: x.id ? name(h, x.id) : x.e, room: (x.id && room && room(x.id)) || null, kind: m.includes("dry") || m.includes("fan_only") ? "air" : "thermostat",
    now: there ? n(a.current_temperature) : null, goal: !there || s.state === "off" ? null : one != null ? { t: one } : low != null || high != null ? { low, high } : null,
    mode: there ? s.state : null, does, silent: !there, since: s && !there ? s.last_changed || null : null };
}
function heater(h, x) {
  const s = x.id && h.states[x.id], a = (s && s.attributes) || {}, there = okS(s);
  return { id: x.id || x.e, nameLabel: x.id ? name(h, x.id) : x.e, now: there ? n(a.current_temperature) : null, goal: there && s.state !== "off" ? n(a.temperature) : null, mode: there ? s.state : null, silent: !there, since: s && !there ? s.last_changed || null : null };
}
const values = (h, l) => (l || []).map((x) => x.id && num(h.states[x.id])).filter((v) => typeof v === "number");
const warmth = (h, l) => (l || []).map((x) => x.id && okS(h.states[x.id]) ? tempHome(h, h.states[x.id]) : NaN).filter(Number.isFinite);   // in the unit of the home
const mean = (l) => (l.length ? l.reduce((a, v) => a + v, 0) / l.length : null);
const watts = (h, l) => { const v = (l || []).map((x) => x.id && watt(h.states[x.id])); return v.length && v.every((w) => typeof w === "number") ? v.reduce((a, w) => a + w, 0) : null; };

export function readHeating(h, b, o = {}) {
  if (!b) return { state: "unlinked", sources: [], thermostats: [], hotWater: [], silent: [], gone: [], empty: noHeating(h) };
  const p = b.parts, sources = b.sources.map((id) => ({ id, nameLabel: t(h, HEAT_SOURCES[id].nameLabel) }));
  const thermostats = (p.thermostats || []).map((x) => thermostat(h, x, o.room)), hotWater = (p.hotWater || []).map((x) => heater(h, x));
  for (const x of p.hotWaterTemp || []) { const s = x.id && h.states[x.id], v = s && num(s) != null ? tempHome(h, s) : null; hotWater.push({ id: x.id || x.e, nameLabel: x.id ? name(h, x.id) : x.e, now: v, goal: null, mode: null, silent: v == null, since: s && v == null ? s.last_changed || null : null }); }
  const silent = [], gone = []; let linked = 0;
  for (const role of LIVE) for (const x of p[role] || []) { linked++; if (!x.id) gone.push({ role, e: x.e }); else if (!okS(h.states[x.id])) silent.push({ role, e: x.id, since: (h.states[x.id] || {}).last_changed || null }); }
  const supply = mean(warmth(h, p.supply)), back = mean(warmth(h, p.returnTemp)), on = thermostats.filter((x) => x.does === "heating" || x.does === "preheating");
  const state = !linked ? (sources.length ? "ok" : "empty") : silent.length + gone.length >= linked ? "silent" : "ok";
  return { state, sources, kind: mainKind(b.sources), thermostats, heating: on.length, says: thermostats.filter((x) => x.does).length, hotWater, supply, returnTemp: back, drop: supply != null && back != null ? supply - back : null,
    power: watts(h, p.power), heatPower: watts(h, p.heatPower), cop: values(h, p.cop)[0] ?? null, silent, gone, empty: state === "empty" ? noHeating(h) : null, unmeasured: !linked && sources.length > 0 };
}

/** The rows of the heating: { key, id, text }. Plain text: escape it where it is drawn. fmt = { number(v, decimals), power(w) } */
export function heatingRows(h, v, fmt) {
  const out = [], put = (key, text, id = null) => out.push({ key, id, text }), g = (x) => `${fmt.number(x, 1)}°`;
  if (v.sources.length) put("sources", t(h, "Heated by {l}", { l: v.sources.map((s) => s.nameLabel.toLowerCase()).join(", ") }));
  if (v.unmeasured) put("unmeasured", t(h, "No sensor for the heating is linked."));
  if (v.says) put("heating", v.heating ? t(h, "{n} of {m} are heating now", { n: v.heating, m: v.says }) : t(h, "Nothing is heating right now"));
  for (const x of v.thermostats) {
    const goal = !x.goal ? "" : x.goal.t != null ? t(h, "target {t}", { t: g(x.goal.t) }) : t(h, "target {t}", { t: `${[x.goal.low, x.goal.high].filter((y) => y != null).map((y) => fmt.number(y, 1)).join("–")}°` });
    put("thermostat", `${x.room || x.nameLabel}: ${x.silent ? t(h, "not responding") : [x.now == null ? "" : g(x.now), goal, x.does ? t(h, DOES[x.does]) : ""].filter(Boolean).join(", ") || x.mode}`, x.id);
  }
  for (const x of v.hotWater) put("hotWater", `${x.nameLabel}: ${x.silent ? t(h, "not responding") : [x.now == null ? "" : g(x.now), x.goal == null ? "" : t(h, "target {t}", { t: g(x.goal) }), x.mode ? t(h, WATER[x.mode] || x.mode) : ""].filter(Boolean).join(", ")}`, x.id);
  if (v.supply != null) put("supply", v.returnTemp == null ? t(h, "Heating water {s}", { s: g(v.supply) }) : t(h, "Heating water {s} out, {r} back", { s: g(v.supply), r: g(v.returnTemp) }));
  if (v.power != null) put("power", t(h, "The heating uses {p}", { p: fmt.power(v.power) }));
  if (v.heatPower != null) put("heatPower", t(h, "Gives {p} of heat", { p: fmt.power(v.heatPower) }));
  if (v.cop != null) put("cop", t(h, "Efficiency (COP) {v}", { v: fmt.number(v.cop, 1) }));
  return out;
}
