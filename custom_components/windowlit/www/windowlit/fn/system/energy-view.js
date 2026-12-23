// What the confirmed energy sensors show right now. Reads, never draws. A value that is not known is null, never 0.
//   const v = readEnergy(hass, bound(card, "energy"));      v.state: "unlinked" | "empty" | "silent" | "ok"
// Signs: grid + = bought, − = sold. battery + = gives, − = charges.
import { t } from "../lang.js";
import { noEnergy } from "./energy-find.js";
import { isPower, name, num, unitOf, watt } from "./units.js";
import { okS } from "./contract.js";

const LIVE = ["total", "house", "sun", "battery", "batteryPower", "gas", "water", "appliances"];

/** The sum of a role's power sensors: null when nothing is linked or when one of them is silent, because part of a sum looks like the whole. */
function power(h, l, dark) {
  if (!l || !l.length) return { w: null, linked: false };
  let w = 0, n = 0;
  for (const x of l) {
    const s = x.id && h.states[x.id], v = s ? watt(s) : null;
    if (v == null) { if (dark && s) { n++; continue; } return { w: null, linked: true }; }   // many inverters switch off at night: that is 0, not a fault
    w += x.inv ? -v : v; n++;
  }
  return { w: n ? w : null, linked: true };
}
const meters = (h, l) => (l || []).filter((x) => x.id && h.states[x.id]).map((x) => { const s = h.states[x.id]; return { id: x.id, value: num(s), unit: unitOf(s) }; });

export function readEnergy(h, b) {
  if (!b) return { state: "unlinked", appliances: [], silent: [], gone: [], empty: noEnergy(h) };
  const p = b.parts, sunS = h.states["sun.sun"], dark = !!sunS && sunS.state === "below_horizon";
  const onlyPower = (l) => (l || []).filter((x) => !(x.id && h.states[x.id] && num(h.states[x.id]) != null && !isPower(h.states[x.id])));   // the first version could save a kWh meter as "sun" and a power sensor as "battery"
  const grid = power(h, p.total), sun = power(h, onlyPower(p.sun), dark), batt = power(h, p.batteryPower || (p.battery || []).filter((x) => x.id && isPower(h.states[x.id]))), whole = power(h, p.house);
  const charge = (p.battery || []).filter((x) => x.id && unitOf(h.states[x.id]) === "%").map((x) => num(h.states[x.id])).filter((v) => v != null);
  const pct = charge.length ? charge.reduce((a, v) => a + v, 0) / charge.length : null;

  // The house = the grid + the sun + the battery. If a part exists but its power is not known, the sum would be wrong: then it is not given.
  const has = { sun: !!(p.sun || p.sunEnergy), battery: !!(p.battery || p.batteryPower || p.batteryOut || p.batteryIn) };
  let house = whole.w, why = null;
  if (house == null && grid.w != null) {
    if (has.sun && sun.w == null) why = "sun"; else if (has.battery && batt.w == null) why = "battery";
    else house = Math.max(0, grid.w + (sun.w || 0) + (batt.w || 0));   // the meters are read a few seconds apart, so the sum can dip below 0
  }
  const appliances = (p.appliances || []).map((x) => {
    const s = x.id && h.states[x.id], energyOnly = !!s && okS(s) && !isPower(s);
    return { id: x.id || x.e, nameLabel: x.n || (x.id ? name(h, x.id) : x.e), w: s && !energyOnly ? watt(s) : null, energyOnly: energyOnly || (!s && x.e.includes(":")), energy: x.s || (energyOnly ? x.id : null), sub: !!x.sub, gone: !x.id };
  });
  const top = appliances.filter((x) => !x.sub), known = top.reduce((a, x) => a + (x.w || 0), 0);
  const other = house != null && top.length && top.every((x) => x.w != null) ? Math.max(0, house - known) : null;

  const silent = [], gone = [];
  for (const role of LIVE) for (const x of p[role] || []) { if (!x.id) gone.push({ role, e: x.e }); else if (h.states[x.id] && !okS(h.states[x.id]) && !(role === "sun" && dark)) silent.push({ role, e: x.id, since: h.states[x.id].last_changed || null }); }
  const linked = LIVE.reduce((n, role) => n + (p[role] || []).filter((x) => !(x.id || x.e).includes(":")).length, 0);
  const state = !linked ? (p.gridIn || p.sunEnergy || p.houseEnergy ? "ok" : "empty") : silent.length + gone.length >= linked ? "silent" : "ok";
  const v = { state, grid, sun, house: { w: house, why }, battery: { pct, w: batt.w, linked: has.battery }, gas: meters(h, p.gas), water: meters(h, p.water), price: ((p.price || [])[0] || {}).id || null,
    appliances, other, silent, gone, empty: state === "empty" ? noEnergy(h) : null };
  v.has = has;
  return v;
}

/** The rows below the sentence about the house: { key, text }. Plain text: escape it where it is drawn. fmt = { power(w), number(v, decimals) } */
export function energyRows(h, v, fmt) {
  const out = [], put = (key, s, x) => out.push({ key, text: t(h, s, x) });
  if (v.grid && v.grid.w != null && v.has && (v.has.sun || v.has.battery)) put("grid", v.grid.w < 0 ? "Sells {p} to the grid" : "Buys {p} from the grid", { p: fmt.power(Math.abs(v.grid.w)) });
  if (v.has && v.has.sun) { if (v.sun.w != null) put("sun", "Solar panels {p}", { p: fmt.power(Math.max(0, v.sun.w)) }); else put("sun", v.sun.linked ? "Solar panels: not responding" : "Solar panels: only energy is measured, not power"); }
  if (v.has && v.has.battery) {
    const { pct, w } = v.battery, level = pct == null ? "" : ` ${fmt.number(pct, 0)} %`;
    if (pct == null && w == null) put("battery", "Home battery: not responding");
    else if (w == null || Math.abs(w) < 10) put("battery", w == null ? "Home battery{level}" : "Home battery{level}, resting", { level });
    else put("battery", w > 0 ? "Home battery{level}, gives {p}" : "Home battery{level}, charges with {p}", { level, p: fmt.power(Math.abs(w)) });
  }
  for (const [key, s, gone] of [["gas", "Gas {v}", "Gas: not responding"], ["water", "Water {v}", "Water: not responding"]]) for (const m of v[key] || []) m.value == null ? put(key, gone) : put(key, s, { v: `${fmt.number(m.value, 1)} ${m.unit}`.trim() });
  return out;
}
