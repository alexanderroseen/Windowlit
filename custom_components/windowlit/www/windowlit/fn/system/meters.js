// Water and gas hour by hour, and the month so far: only what Home Assistant's Energy dashboard has. Data only; dashboard-energy.js draws it.
//   for (const m of await metersNow(hass)) …      m: { key, role: "gas" | "water", unit, day, month, silent: [{ e, since }] }
// day and month have the same form as electricityDay() and electricityMonth(); the month's sums are called used instead of kwh.
// The unit comes from the statistics, never from a guess: gas can be a volume or energy, and the two are never added together.
// The cost is only what Home Assistant itself has counted from a price somebody has given it. Nothing here turns a volume into money.
import { KEEP, RETRY, WAIT, able, against, clockOf, compare, flow, found, hoursOf, monthHours, sum, twoDays, twoMonths, whole } from "./day.js";
import { okS } from "./contract.js";
import { unitOf } from "./units.js";
import { zoneOf } from "../lang.js";
import { monthStart } from "../night-hours.js";

const ROLES = ["gas", "water"], VOLUME = /^(m³|ft³|CCF|MCF|MMCF|L|mL|gal|fl\. oz\.)$/, ENERGY = /^([mkMGT]?Wh|[kMG]?J|[kMG]?cal)$/;

const KEPT = new WeakMap();   // per connection, as in day.js
/** An answer that seldom changes. null when it could not be had; then it is asked for again after a minute. */
function ask(h, q, now) {
  const c = h.connection || h, k = JSON.stringify(q); if (!KEPT.has(c)) KEPT.set(c, new Map());
  const m = KEPT.get(c), old = m.get(k); if (old && now - old.at < (old.bad ? RETRY : 2 * KEEP)) return old.p;
  let timer; const x = { at: now, bad: false }; m.set(k, x);
  x.p = Promise.race([Promise.resolve().then(() => h.callWS(q)), new Promise((_, no) => { timer = setTimeout(() => no(new Error("timeout")), WAIT); })]).catch(() => { x.bad = true; return null; }).then((r) => { clearTimeout(timer); return r; });
  return x.p;
}

/** The units a home reads: litres and cubic metres, or gallons and cubic feet. */
export function volumeUnit(h, role) { const miles = ((h.config || {}).unit_system || {}).length === "mi"; return role === "water" ? (miles ? "gal" : "L") : miles ? "ft³" : "m³"; }
/** The meters of a role in groups that can be added together: [{ unit, units, ids }]. */
async function groups(h, role, ids, now) {
  const meta = await ask(h, { type: "recorder/get_statistics_metadata", statistic_ids: ids }, now), by = new Map((Array.isArray(meta) ? meta : []).map((x) => [x.statistic_id, x])), out = new Map();
  for (const id of ids) {
    const x = by.get(id) || {}, own = x.statistics_unit_of_measurement || x.display_unit_of_measurement || (h.states[id] ? unitOf(h.states[id]) : "") || "", cls = x.unit_class || (VOLUME.test(own) ? "volume" : ENERGY.test(own) ? "energy" : "");
    const unit = cls === "volume" ? volumeUnit(h, role) : cls === "energy" ? "kWh" : own, units = cls === "volume" ? { volume: unit } : cls === "energy" ? { energy: unit } : undefined;
    if (!out.has(unit)) out.set(unit, { unit, units, ids: [] }); out.get(unit).ids.push(id);
  }
  return [...out.values()];
}
/** meter → the statistic with what it has cost, for the meters that have a price in the Energy dashboard. */
async function costs(h, prefs, now) {
  const out = new Map(), wants = [];
  for (const k of [...((prefs || {}).energy_sources || []), ...((prefs || {}).sources || [])]) if (k && k.stat_energy_from && k.type !== "grid") {
    if (typeof k.stat_cost === "string" && k.stat_cost) out.set(k.stat_energy_from, k.stat_cost); else if (k.entity_energy_price || typeof k.number_energy_price === "number") wants.push(k.stat_energy_from);
  }
  if (wants.length) { const r = await ask(h, { type: "energy/info" }, now), c = (r && r.cost_sensors) || {}; for (const e of wants) if (c[e]) out.set(e, c[e]); }
  return out;
}

async function read(h, role, g, cost, now) {
  const paid = g.ids.every((e) => cost.has(e)) ? [...new Set(g.ids.map((e) => cost.get(e)))] : [], costUnit = paid.length ? (h.config || {}).currency || null : null, list = [...g.ids, ...(costUnit ? paid : [])], z = zoneOf(h);
  const start = monthStart(now, 0, z), lastStart = monthStart(now, -1, z), base = { now, unit: g.unit, hours: [], yesterday: [], index: -1 }, monthly = { now, start, lastStart, unit: g.unit };
  const [d, all] = await Promise.all([twoDays(h, list, ["change"], g.units, now, z), twoMonths(h, list, ["change"], g.units, now, z)]);
  const read1 = (x, hours) => { const v = flow(role, g.ids, x, hours, now, z), c = costUnit ? flow("cost", paid, x, hours, now, z) : null; return hours.map((y, i) => ({ ...y, v: v[i] == null ? null : Math.max(0, v[i]), cost: c ? c[i] : null })); };
  // A sum of money is only told when every hour that used something has its cost: a part of it would look like all of it.
  const money = (l) => (costUnit && l.some((x) => x.v != null) && l.every((x) => !x.v || x.cost != null) ? sum(l.map((x) => x.cost)) : null);
  let day = { ...base, state: "error" }, month = { ...monthly, state: "error" };
  if (!d.error) {
    const hours = read1(d, hoursOf(now, 0, z)), yesterday = read1(d, hoursOf(now, -1, z)), index = hours.findIndex((x) => now >= x.t && now < x.to); for (const [i, x] of hours.entries()) x.partial = i === index;
    const some = hours.some((x) => x.v != null) || yesterday.some((x) => x.v != null), c = index > 0 ? compare(hours, yesterday, "v", 0, clockOf(hours[index].t, z), (t) => clockOf(t, z)) : null, cost1 = money(hours);
    day = !some ? { ...base, state: "nodata", stale: d.stale } : { ...base, state: "ok", index, hours, yesterday, total: sum(hours.map((x) => x.v)), yesterdayTotal: sum(yesterday.map((x) => x.v)), soFar: c ? { today: c.now, yesterday: c.last, hours: c.hours } : null,
      cost: cost1, costUnit: cost1 == null ? null : costUnit, missing: hours.filter((x, i) => i < index && x.v == null).length, stale: d.stale };
  }
  if (!all.error) {
    const hoursIn = (from, end) => read1(all, monthHours(from, end, z).flat()), mine = hoursIn(start, now), last = hoursIn(lastStart, start), used = whole(mine, "v", start, now), before = whole(last, "v", lastStart, now), { cmp, short, days } = against(mine, last, start, now, z), cost1 = money(mine);
    month = !used && !before ? { ...monthly, state: "nodata" } : { ...monthly, state: "ok", used, cost: cost1 == null ? null : { sum: cost1, since: null, missing: 0 }, last: { used: before, cost: null }, compare: { used: cmp("v"), cost: null }, short, lastDays: days, costUnit, stale: all.stale };
  }
  return { key: role + "-" + g.unit, role, unit: g.unit, day, month, silent: g.ids.filter((e) => h.states[e] && !okS(h.states[e])).map((e) => ({ e, since: h.states[e].last_changed || null })) };
}

/** Every water and gas meter of the Energy dashboard. [] when it has none, when there is no such dashboard, and where there are no statistics. */
export async function metersNow(h, { now = Date.now() } = {}) {
  if (!able(h)) return [];
  const f = await found(h, now); if (!f || f.source !== "panel") return [];
  const roles = ROLES.map((role) => [role, ((f.parts.find((p) => p.role === role) || {}).itemList) || []]).filter(([, l]) => l.length); if (!roles.length) return [];
  const [cost, ...l] = await Promise.all([costs(h, f.prefs, now), ...roles.map(([role, ids]) => groups(h, role, ids, now))]);
  return Promise.all(l.flatMap((gs, i) => gs.map((g) => read(h, roles[i][0], g, cost, now))));
}
