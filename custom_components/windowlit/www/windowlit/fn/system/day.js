// The day hour by hour for the curves: electricity (kWh, and what it cost), humidity and carbon dioxide. Data only; the drawing is somewhere else.
//   const d = await electricityDay(hass, bound(card, "energy"), { price: hass.states[id] });
// Both take contract (contract-price.js): what a kWh costs is the price of the contract with its fees. price is what is shown for the hour, cost what is paid.
//   const m = await electricityMonth(hass, parts, { price });      this month so far, and last month to the same day and hour
//   const a = await airDay(hass, "co2", airSensors(hass, "co2", roomOf));
// Water and gas are counted with the same tools in meters.js.
// Both cards ask electricityNow(): it finds the meter and the price in one way, so that they never say different things.
// d.state: "ok" | "empty" (nothing linked) | "nodata" (linked, but no history yet) | "unsupported" (no statistics here) | "error".
// An hour without data is null, never 0. Days with 23 and 25 hours are right. The hour that is going on is partial.
import { askPrices, priceHours, priceUnit, tellsNow } from "./price-list.js";
import { contractOf, payable } from "./contract-price.js";
import { boundParts, deviceOf, isEntity, normSystem, okS, visible } from "./contract.js";
import { isPower, num, watt } from "./units.js";
import { byName, zoneOf } from "../lang.js";
import { dateIn, hourIn, midnight, monthStart } from "../night-hours.js";

const H = 3600e3, KEEP = 5 * 60e3, LONG = 60 * 60e3, RETRY = 60e3, WAIT = 20000;
export const LIMITS = { co2: { good: 1000, poor: 1400 }, humidity: { dry: 30, damp: 60, wet: 70 } };

// z: the time zone the day is counted in, zoneOf(h). Left out here (""), it is that of the screen, so a caller gives it to all of these functions or to none.
/** The hours of the day that now is in (days = −1: the day before). */
export function hoursOf(now, days = 0, z = "") {
  const from = midnight(now, days, z), to = midnight(now, days + 1, z), out = [];
  for (let t = Math.ceil(from / H) * H; t < to; t += H) out.push({ t, to: t + H });   // Home Assistant counts whole UTC hours, also where the clock is half an hour off
  return out;
}
const time = (x) => (typeof x === "number" ? x : Date.parse(x));
const byHour = (rows, field) => { const m = new Map(); for (const r of rows || []) { const t = time(r.start), v = r[field]; if (Number.isFinite(t) && typeof v === "number" && Number.isFinite(v)) m.set(t, v); } return m; };

const CACHE = new WeakMap();   // per connection: another home never sees this one's numbers
async function statistics(h, q, now, keep = KEEP) {
  const c = h.connection || h; if (!CACHE.has(c)) CACHE.set(c, new Map());
  const m = CACHE.get(c), key = JSON.stringify([q.period, q.start_time, q.end_time, q.statistic_ids, q.types]), old = m.get(key);
  if (old && (old.going || now - old.at < (old.error ? RETRY : keep))) return old.going || old;
  let timer; const x = { at: now, rows: old ? old.rows : null, error: null, going: null }; m.delete(key); m.set(key, x);
  if (m.size > 40) m.delete(m.keys().next().value);
  x.going = Promise.race([h.callWS({ type: "recorder/statistics_during_period", ...q }), new Promise((_, no) => { timer = setTimeout(() => no(new Error("timeout")), WAIT); })])
    .then((r) => { x.rows = r || {}; }, (e) => { x.error = e; }).then(() => { clearTimeout(timer); x.going = null; return x; });
  return x.going;
}
const able = (h) => !!(h && h.callWS) && !(h.can && h.can.statistics === false) && !h.mqtt;

/** Yesterday and today per hour, with the five-minute values for the hour that is going on. */
async function twoDays(h, ids, types, units, now, z = "") {
  const hour = Math.floor(now / H) * H, iso = (t) => new Date(t).toISOString();
  const [a, b] = await Promise.all([statistics(h, { start_time: iso(midnight(now, -1, z)), statistic_ids: ids, period: "hour", types, units }, now), statistics(h, { start_time: iso(hour), statistic_ids: ids, period: "5minute", types, units }, now)]);
  return { rows: a.rows, going: b.rows || {}, hour, error: a.rows ? null : a.error, stale: !!(a.rows && a.error) };
}

const FLOWS = [["gridIn", 1], ["sunEnergy", 1], ["batteryOut", 1], ["gridOut", -1], ["batteryIn", -1]];
/** One role over the hours of a day: the sum of its meters. null where one of them has no value. */
function flow(role, ids, d, hours, now, z = "") {
  if (!hours.length) return [];
  const each = ids.map((id) => { const m = byHour(d.rows[id], "change"), five = [...byHour(d.going[id], "change").values()]; if (!m.has(d.hour) && five.length) m.set(d.hour, five.reduce((a, v) => a + v, 0)); return m; });
  const out = hours.map((x) => { if (x.t > now) return null; let s = 0; for (const m of each) { if (!m.has(x.t)) return null; s += m.get(x.t); } return s; });
  if (role !== "sunEnergy") return out;
  // An inverter that is off at night has no value then: 0 outside the hours it worked, today or yesterday. A gap in the day stays a gap.
  const clock = (t) => hourIn(t, z), a = midnight(hours[0].t, -1, z), b = midnight(hours[0].t, 2, z), up = each.flatMap((m) => [...m.keys()].filter((t) => t >= a && t < b).map(clock)), first = Math.min(...up), last = Math.max(...up);
  return up.length ? out.map((v, i) => (v == null && hours[i].t <= now && (clock(hours[i].t) < first || clock(hours[i].t) > last) ? 0 : v)) : out;
}
const sum = (l) => { const k = l.filter((v) => v != null); return k.length ? k.reduce((a, v) => a + v, 0) : null; };

const only = (p, role) => (p[role] || []).filter((x) => x.id);
/** Which statistics to read, and how the hours follow from them. */
function planOf(b) {
  const p = (b && b.parts) || {}, ids = (role) => only(p, role).map((x) => x.id), whole = ids("houseEnergy"), roles = whole.length ? [["houseEnergy", 1]] : FLOWS.filter(([r]) => ids(r).length);
  const energy = roles.some(([r]) => r === "gridIn" || r === "houseEnergy"), watts = energy ? [] : (only(p, "house").length ? only(p, "house") : only(p, "total")).filter((x) => isEntity(x.id));
  const sun = !!(p.sun || p.sunEnergy || p.gridOut), battery = !!(p.battery || p.batteryPower || p.batteryOut || p.batteryIn), own = sun || battery;
  // Sun or a battery that is not measured in kWh: then only what comes from the grid is known, not what the home uses.
  const gridOnly = energy ? !whole.length && ((sun && !ids("sunEnergy").length) || (battery && !ids("batteryOut").length && !ids("batteryIn").length)) : own && !only(p, "house").length;
  const used = gridOnly && energy ? [["gridIn", 1]] : roles;
  // What was bought costs money, not what the sun gave. Without either, all that is used is bought.
  const bought = ids("gridIn").length ? "gridIn" : own && !(gridOnly && !energy) ? null : "all";
  return { ids, roles: used, energy, watts, gridOnly, bought, types: energy ? ["change"] : ["mean"], units: energy ? { energy: "kWh" } : { power: "kW" },
    list: energy ? [...new Set([...used.flatMap(([r]) => ids(r)), ...(bought === "gridIn" ? ids("gridIn") : [])])] : watts.map((x) => x.id) };
}
/** The hours of one day with what was used (v) and bought, in kWh. */
function usage(plan, d, hours, now, z) {
  if (plan.energy) {
    const f = Object.fromEntries(plan.roles.map(([r]) => [r, flow(r, plan.ids(r), d, hours, now, z)])), buys = plan.bought === "gridIn" ? f.gridIn || flow("gridIn", plan.ids("gridIn"), d, hours, now, z) : null;
    return hours.map((x, i) => {
      const l = plan.roles.map(([r, sign]) => (f[r][i] == null ? null : sign * f[r][i])), parts = Object.fromEntries(plan.roles.map(([r]) => [r, f[r][i]])), v = l.includes(null) ? null : Math.max(0, l.reduce((a, y) => a + y, 0));
      return { ...x, v, parts, bought: buys ? buys[i] : plan.bought ? v : null };
    });
  }
  // Only a power sensor: the mean power of the hour, times the part of it that has passed.
  const each = plan.watts.map((x) => { const m = byHour(d.rows[x.id], "mean"), five = [...byHour(d.going[x.id], "mean").values()]; if (!m.has(d.hour) && five.length) m.set(d.hour, five.reduce((a, v) => a + v, 0) / five.length); return { m, inv: x.inv }; });
  return hours.map((x) => { const v = x.t > now || each.some((e) => !e.m.has(x.t)) ? null : Math.max(0, each.reduce((a, e) => a + (e.inv ? -1 : 1) * e.m.get(x.t), 0) * Math.min(1, (now - x.t) / H)); return { ...x, v, parts: null, bought: plan.bought ? v : null }; });
}

export { priceUnit };
/** The price per hour (start → price). Today's and tomorrow's list first, then the recorder's hourly mean, then what the sensor says now. */
async function tariff(h, price, from, now, { to = null, going = true } = {}) {
  const u = priceUnit(h, price); if (!u) return { map: new Map(), unit: null };
  const map = new Map(), fixed = price.fixed ? num(price) : null; if (fixed != null) { for (let t = Math.floor(from / H) * H; t < midnight(now, 1, zoneOf(h)); t += H) map.set(t, fixed * u.by); return { map, unit: u.unit }; }
  const asked = price.entity_id ? askPrices(h, price.entity_id, now) : null, tells = tellsNow(price);
  if (price.entity_id && tells && able(h)) {
    const x = await statistics(h, { start_time: new Date(from).toISOString(), ...(to ? { end_time: new Date(to).toISOString() } : {}), statistic_ids: [price.entity_id], period: "hour", types: ["mean", "state"] }, now, to ? LONG : KEEP), l = (x.rows || {})[price.entity_id];
    for (const f of ["state", "mean"]) for (const [t, v] of byHour(l, f)) map.set(t, v * u.by);   // a sensor of the kind "total" has no mean, only its last value of the hour
  }
  await asked;
  for (const day of ["today", "tomorrow"]) for (const x of priceHours(h, price, day, now)) map.set(x.t, x.v * u.by);
  const hour = Math.floor(now / H) * H, v = tells ? num(price) : null; if (going && !map.has(hour) && v != null) map.set(hour, v * u.by);
  return { map, unit: u.unit };
}
const priced = (l, T) => l.map((x) => { const p = T.map.has(x.t) ? T.map.get(x.t) : null, k = T.pay.has(x.t) ? T.pay.get(x.t) : null; return { ...x, price: p, pay: k, cost: k != null && x.bought != null ? x.bought * k : null }; });
const cur = (h) => (h && h.config && h.config.currency) || null;

/** Electricity: { state, now, index, hours: [{ t, to, v, bought, parts, partial, price, cost }], yesterday: the same, total, soFar, peak, cost, costUnit, unpriced, estimated, gridOnly, stale } in kWh. */
export async function electricityDay(h, b, { now = Date.now(), price = null, contract = null } = {}) {
  const z = zoneOf(h), base = { now, unit: "kWh", hours: [], yesterday: [] }, plan = planOf(b), rates = () => tariff(h, price, midnight(now, -1, z), now).then((T) => payable(T, contract, cur(h)));
  // Without a meter or its history the price is still known.
  const rest = (state, T) => { const l = priced(hoursOf(now, 0, z).map((x) => ({ ...x, v: null, bought: null, parts: null, partial: now >= x.t && now < x.to })), T), some = l.some((x) => x.price != null); return { ...base, state, hours: some ? l : [], index: some ? l.findIndex((x) => x.partial) : -1, costUnit: some ? T.unit : null, how: T.how, flat: !!T.flat }; };
  if (!plan.list.length) return rest("empty", await rates());
  if (!able(h)) return rest("unsupported", await rates());
  const [d, T] = await Promise.all([twoDays(h, plan.list, plan.types, plan.units, now, z), rates()]);
  if (d.error) return rest("error", T);
  const day = (days) => priced(usage(plan, d, hoursOf(now, days, z), now, z), T), hours = day(0), yesterday = day(-1), index = hours.findIndex((x) => now >= x.t && now < x.to);
  for (const [i, x] of hours.entries()) x.partial = i === index;
  if (!hours.some((x) => x.v != null) && !yesterday.some((x) => x.v != null)) return { ...rest("nodata", T), stale: d.stale };
  // Compare like with like: only whole hours that both days have, by the clock, also when one of the days has 23 or 25 hours.
  const c = index > 0 ? compare(hours, yesterday, "v", 0, clockOf(hours[index].t, z), (t) => clockOf(t, z)) : null;
  const whole1 = hours.filter((x, i) => i < index && x.v != null);
  return { ...base, state: "ok", index, hours, yesterday, total: sum(hours.map((x) => x.v)), yesterdayTotal: sum(yesterday.map((x) => x.v)), soFar: c ? { today: c.now, yesterday: c.last, hours: c.hours } : null,
    peak: whole1.reduce((m, x) => (!m || x.v > m.v ? { t: x.t, v: x.v } : m), null), cost: sum(hours.map((x) => x.cost)), costUnit: T.map.size ? T.unit : null, how: T.how, flat: !!T.flat, unpriced: T.pay.size ? hours.filter((x) => x.bought != null && x.pay == null).length : 0,
    missing: hours.filter((x, i) => i < index && x.v == null).length, estimated: !plan.energy, gridOnly: plan.gridOnly, stale: d.stale };
}

const clockOf = (t, z = "") => hourIn(t, z);
/** All the hours of a month up to a time, day by day. */
function monthHours(start, end, z = "") { const out = []; for (let i = 0; i < 32; i++) { const d = midnight(start, i, z); if (d >= end) break; out.push(hoursOf(d, 0, z).filter((x) => x.t < end)); } return out; }
/** What is known of a month: the sum, since when, and how many hours after that are missing. */
function whole(l, field, start, now) {
  const i = l.findIndex((x) => x[field] != null); if (i < 0) return null; const k = l.slice(i);
  return { sum: sum(k.map((x) => x[field])), since: l[i].t - start >= H ? l[i].t : null, missing: k.filter((x) => x[field] == null && x.to <= now).length };   // the hour that has just begun has no value yet, and is not missing
}
/** Two months hour by hour, by day and clock, or two days by the clock (day 0). An hour is counted when both have it. The hour a clock change takes away or gives belongs to its month: 0 where there was none, both where there were two. */
function compare(a, b, field, day, hour, key) {
  const by = (l) => { const m = new Map(); for (const x of l) { const k = key(x.t), v = x[field], was = m.get(k); m.set(k, m.has(k) ? (was == null || v == null ? null : was + v) : v); } return m; };
  const A = by(a), B = by(b); let now = 0, last = 0, from = null, to = null, left = 0, waits = 0, hours = 0;
  for (let d = Math.min(1, day); d <= day; d++) for (let c = 0; c < (d === day ? hour : 24); c++) {
    const k = d * 100 + c; if (!A.has(k) && !B.has(k)) continue; const x = A.has(k) ? A.get(k) : 0, y = B.has(k) ? B.get(k) : 0;
    if (x == null || y == null || (from == null && (!A.has(k) || !B.has(k)))) { if (from != null) waits++; continue; }
    now += x; last += y; if (from == null) from = d; to = d; hours++; left += waits; waits = 0;
  }
  return from == null ? null : { now, last, from, to, hour: to === day ? hour : 24, hours, left: left + waits };
}
/** The hours since the first of last month, and the hour that is going on. Today comes from the same answer as the day's curve, so that the month never disagrees with it. */
async function twoMonths(h, ids, types, units, now, z = "") {
  const today = midnight(now, 0, z), iso = (t) => new Date(t).toISOString(), from = monthStart(now, -1, z);
  const [old, d] = await Promise.all([statistics(h, { start_time: iso(from), end_time: iso(today), statistic_ids: ids, period: "hour", types, units }, now, LONG), twoDays(h, ids, types, units, now, z)]), rows = {};
  if (!old.rows || d.error) return { ...d, error: d.error || old.error };
  for (const id of ids) rows[id] = [...(old.rows[id] || []).filter((r) => time(r.start) < today), ...(d.rows[id] || []).filter((r) => time(r.start) >= today)];
  return { ...d, rows, stale: d.stale || !!old.error };
}
/** This month against last month to the same day and hour. short: last month had fewer days, and then only the days that both have are compared. */
function against(mine, last, start, now, z = "") {
  const hour = Math.floor(now / H) * H, days = dateIn(midnight(monthStart(now, 0, z), -1, z), z), late = hour >= start ? dateIn(hour, z) : 0, short = late > days, key = (t) => dateIn(t, z) * 100 + clockOf(t, z);
  return { days, short, cmp: (f) => (late ? compare(mine, last, f, short ? days : late, short ? 24 : clockOf(hour, z), key) : null) };
}
/** This month so far and last month to the same day and hour: { state, start, lastStart, kwh, cost, last: { kwh, cost }, compare: { kwh, cost }, short, costUnit, estimated, gridOnly }.
 *  kwh and cost: { sum, since, missing }. compare: { now, last, from, to, hour, left }: the days that were counted, up to which hour on the last of them, and the hours left out because one month lacks them.
 *  short: last month was shorter, and only the days that both have are compared. */
export async function electricityMonth(h, b, { now = Date.now(), price = null, contract = null } = {}) {
  const z = zoneOf(h), plan = planOf(b), today = midnight(now, 0, z), start = monthStart(now, 0, z), lastStart = monthStart(now, -1, z), base = { now, start, lastStart, unit: "kWh" };
  if (!plan.list.length) return { ...base, state: "empty" };
  if (!able(h)) return { ...base, state: "unsupported" };
  const [all, T0, T] = await Promise.all([twoMonths(h, plan.list, plan.types, plan.units, now, z), tariff(h, price, lastStart, now, { to: today, going: false }), tariff(h, price, midnight(now, -1, z), now)]);
  if (all.error) return { ...base, state: "error" };
  const prices = payable({ map: new Map([...T0.map, ...T.map]), unit: T.unit }, contract, cur(h)), read = (from, end) => monthHours(from, end, z).flatMap((l) => priced(usage(plan, all, l, now, z), prices));
  const mine = read(start, now), last = read(lastStart, start).map((x) => (contract && contract.kind === "monthly" ? { ...x, cost: null } : x)), kwh = whole(mine, "v", start, now), lastKwh = whole(last, "v", lastStart, now); if (!kwh && !lastKwh) return { ...base, state: "nodata" };
  const { cmp, short, days } = against(mine, last, start, now, z);   // a price for the month that is written now says nothing of what last month cost
  return { ...base, state: "ok", kwh, cost: whole(mine, "cost", start, now), last: { kwh: lastKwh, cost: whole(last, "cost", lastStart, now) }, compare: { kwh: cmp("v"), cost: cmp("cost") }, short, lastDays: days,
    costUnit: prices.pay.size ? prices.unit : null, how: prices.how, estimated: !plan.energy, gridOnly: plan.gridOnly, stale: all.stale };
}
/** Whole hours from one time to another with what the home used (v) and what a kWh cost (pay): for what each appliance has used of it. { state, hours, costUnit, how, gridOnly, estimated } */
export async function electricitySpan(h, b, { from, to, now = Date.now(), price = null, contract = null }) {
  const z = zoneOf(h), plan = planOf(b), iso = (t) => new Date(t).toISOString(), ask = plan.list.length && able(h) ? statistics(h, { start_time: iso(from), end_time: iso(to), statistic_ids: plan.list, period: "hour", types: plan.types, units: plan.units }, now) : null;
  const [x, T] = await Promise.all([ask, tariff(h, price, from, now).then((q) => payable(q, contract, cur(h)))]), d = { rows: (x && x.rows) || {}, going: {}, hour: to };
  const hours = monthHours(from, to, z).flatMap((l) => priced(usage(plan, d, l, to, z), T)).filter((q) => q.t >= from);
  return { state: !ask ? "empty" : x.rows ? "ok" : "error", hours, costUnit: T.pay.size ? T.unit : null, how: T.how, gridOnly: plan.gridOnly, estimated: !plan.energy };
}

// --- one way to find the meter and the price, and what uses the most ------------------------------------------------------
const FOUND = new WeakMap();
/** The price written as a number in the Energy dashboard, for a home with a fixed price. */
function fixedPrice(prefs) {
  for (const k of [...((prefs || {}).energy_sources || []), ...((prefs || {}).sources || [])]) for (const x of [k, ...((k && k.flow_from) || [])]) if (k && (k.type === "grid" || (k.type === "meter" && k.resource === "electricity")) && typeof x.number_energy_price === "number") return x.number_energy_price;
  return null;
}
/** What Home Assistant's own Energy dashboard says, or else a guess by name. Kept for ten minutes. */
function found(h, now) {
  const c = h.connection || h, old = FOUND.get(c); if (old && now - old.at < (old.bad ? RETRY : 2 * KEEP)) return old.p; const x = { at: now, bad: false };
  x.p = import("./energy-find.js").then((m) => Promise.all([m.findEnergy(h), m.readPrefs(h)])).then(([f, r]) => { f.prefs = r.prefs; f.fixed = fixedPrice(r.prefs); x.bad = f.panel === "unreadable"; return f; }, () => { x.bad = true; return null; }); FOUND.set(c, x); return x.p;
}
/** { b, price, fixed, from }: the confirmed answer (saved: sg_system), else the Energy dashboard, else the power sensor that the settings name, else one that sounds like the meter.
 *  from: "confirmed" | "panel" | "setting" | "guess" | null. */
export async function electricitySource(h, { saved = null, power = null, now = Date.now() } = {}) {
  const mine = boundParts(h, normSystem(saved).modules.energy), has = (b) => !!b && planOf(b).list.length > 0;
  let b = mine, from = has(mine) ? "confirmed" : null, price = mine && ((only(mine.parts, "price")[0] || {}).id || null), f = null;
  if (!from || !price) f = await found(h, now);
  const parts = {}; for (const p of (f && f.parts) || []) parts[p.role] = p.itemList.map((e) => ({ e, id: e, ...(p.more[e] || {}) }));
  if (!from) {
    const known = f && f.source === "panel" && has({ parts });
    if (known) { b = { parts, sources: [] }; from = "panel"; }
    else if (power && h.states[power]) { b = { parts: { ...parts, total: [{ e: power, id: power }] }, sources: [] }; from = "setting"; }
    else if (has({ parts })) { b = { parts, sources: [] }; from = "guess"; }
  }
  const fixed = !price && f && f.fixed != null && h.config && h.config.currency ? f.fixed : null;   // somebody has written it: that is worth more than a sensor found by its unit
  price ||= fixed == null ? ((parts.price || [])[0] || {}).id || null : null;
  return { b, price: price && h.states[price] ? price : null, fixed, from, unread: !!f && f.panel === "unreadable" };
}
/** The day and the month, the same in both cards: { b, price, from, contract, rate (the price as day and month read it), day, month }. */
export async function electricityNow(h, o = {}) {
  const now = o.now || Date.now(), [s, contract] = await Promise.all([electricitySource(h, { ...o, now }), contractOf(h, now)]), x = { now, contract, price: s.price ? { entity_id: s.price, ...h.states[s.price] } : s.fixed != null ? { fixed: true, state: String(s.fixed), attributes: { unit_of_measurement: h.config.currency + "/kWh" } } : null };
  const [day, month] = await Promise.all([electricityDay(h, s.b, x), electricityMonth(h, s.b, x)]);
  return { ...s, contract, rate: x.price, day, month };
}

const MIN_W = 5;
/** The name of an appliance without the words of the plug that measures it. */
export const applianceName = (s) => { const n = s.replace(/\s+(effekt|power|energi|energy)$/i, "").replace(/\s+fjärrströmbrytare$/i, "").replace(/^smartplug\s+/i, "").trim(); return n.charAt(0).toUpperCase() + n.slice(1); };
/** What uses power right now, the most first: [{ id, nameLabel, w, energyOnly }]. The appliances that somebody has confirmed, else every power sensor that is not the meter, the sun or the battery. */
export function usesNow(h, b, { total = null, nameOf = null } = {}) {
  const S = h.states, R = h.entities || {}, D = h.devices || {}, p = (b && b.parts) || {}, said = p.appliances || [];
  const called = (id) => (nameOf ? nameOf(id) : (S[id].attributes || {}).friendly_name || id), out = [];
  if (said.length) for (const x of said) { const s = x.id && S[x.id], energyOnly = !!s && okS(s) && !isPower(s); out.push({ id: x.id || x.e, nameLabel: x.n || (s ? called(x.id) : x.e), w: s && !energyOnly ? watt(s) : null, energyOnly: energyOnly || (!s && x.e.includes(":")), sub: !!x.sub }); }
  else {
    const meters = new Set([total, ...["total", "house", "sun", "battery", "batteryPower"].flatMap((r) => (p[r] || []).map((x) => x.id))].filter(Boolean)), on = new Set([...meters, ...["gridIn", "houseEnergy", "sunEnergy"].flatMap((r) => (p[r] || []).map((x) => x.id))].map((id) => id && deviceOf(h, id)).filter(Boolean));
    for (const [id, s] of Object.entries(S)) {
      if (!id.startsWith("sensor.") || !s.attributes || s.attributes.device_class !== "power" || meters.has(id) || Array.isArray(s.attributes.entity_id) || !visible(R[id])) continue;
      const dv = D[deviceOf(h, id)]; if (dv && on.has(deviceOf(h, id))) continue;   // the meter's own phases are not appliances
      out.push({ id, nameLabel: applianceName(String((dv && (dv.name_by_user || dv.name)) || called(id))), w: watt(s) });
    }
  }
  return out.sort((x, y) => (y.w || 0) - (x.w || 0) || byName(x.nameLabel, y.nameLabel));
}
export const isUsing = (x) => x.w != null && x.w >= MIN_W;

const LEVEL = {
  co2: (v) => (v > LIMITS.co2.poor ? "poor" : v > LIMITS.co2.good ? "stuffy" : "good"),
  humidity: (v) => (v > LIMITS.humidity.wet ? "wet" : v > LIMITS.humidity.damp ? "damp" : v < LIMITS.humidity.dry ? "dry" : "good"),
};
// No room has air without carbon dioxide: a sensor that says 0 is warming up. Air without any damp is a fault as well.
const real = (v) => (typeof v === "number" && v > 0 ? v : null);
/** What a sensor for the air says now: { v, level }, both null when it says nothing that can be true. */
export function airNow(h, kind, e) { const v = real(num(h.states[e])); return { v, level: v == null ? null : LEVEL[kind](v) }; }
/** The hour has just begun and its first five minutes are not counted yet. Only for a sensor that had values just before. An answer is kept for five minutes, so it can take ten. */
const justBegun = (m, d, now) => now >= d.hour && now - d.hour < 2 * KEEP && [1, 2, 3].some((n) => m.has(d.hour - n * H));
/** Humidity ("humidity") or carbon dioxide ("co2") per room and hour: { state, index, rooms: [{ id, nameLabel, e, state, hours: [{ t, to, v, min, max, level, partial }], now, level, low, high, over }] } */
export async function airDay(h, kind, rooms, { now = Date.now() } = {}) {
  const base = { now, kind, unit: kind === "co2" ? "ppm" : "%", limits: LIMITS[kind], rooms: [] }, l = (rooms || []).filter((r) => r && isEntity(r.e));
  if (!LEVEL[kind]) throw new Error("Unknown kind: " + kind);
  if (!l.length) return { ...base, state: "empty" };
  if (!able(h)) return { ...base, state: "unsupported" };
  const z = zoneOf(h), d = await twoDays(h, [...new Set(l.map((r) => r.e))], ["mean", "min", "max"], undefined, now, z);
  if (d.error) return { ...base, state: "error" };
  const hours = hoursOf(now, 0, z), index = hours.findIndex((x) => now >= x.t && now < x.to), level = LEVEL[kind];
  const out = l.map((r) => {
    const m = Object.fromEntries(["mean", "min", "max"].map((f) => [f, byHour(d.rows[r.e], f)])), five = Object.fromEntries(["mean", "min", "max"].map((f) => [f, [...byHour(d.going[r.e], f).values()]]));
    if (!m.mean.has(d.hour) && five.mean.length) { m.mean.set(d.hour, five.mean.reduce((a, v) => a + v, 0) / five.mean.length); if (five.min.length) m.min.set(d.hour, Math.min(...five.min)); if (five.max.length) m.max.set(d.hour, Math.max(...five.max)); }
    const at = airNow(h, kind, r.e); if (!m.mean.has(d.hour) && at.v != null && justBegun(m.mean, d, now)) m.mean.set(d.hour, at.v);   // until then the hour is what the sensor says now
    const list = hours.map((x, i) => { const v = x.t > now ? null : real(m.mean.get(x.t)); return { ...x, v, min: v == null ? null : real(m.min.get(x.t)) ?? v, max: v == null ? null : m.max.get(x.t) ?? v, level: v == null ? null : level(v), partial: i === index }; });
    const known = list.filter((x) => x.v != null);
    return { id: r.id, nameLabel: r.nameLabel, e: r.e, state: known.length ? "ok" : "nodata", hours: list, now: at.v, level: at.level, missing: list.filter((x, i) => i < index && x.v == null).length,
      low: known.reduce((a, x) => (!a || x.min < a.v ? { t: x.t, v: x.min } : a), null), high: known.reduce((a, x) => (!a || x.max > a.v ? { t: x.t, v: x.max } : a), null), over: known.filter((x) => x.level !== "good").length };
  });
  return { ...base, state: out.some((r) => r.state === "ok") ? "ok" : "nodata", index, rooms: out, stale: d.stale };
}
/** One sensor of the kind per room. roomOf(entity) → { id, nameLabel } or null; a sensor outside the rooms is left out. */
export function airSensors(h, kind, roomOf) {
  const cls = kind === "co2" ? "carbon_dioxide" : "humidity", out = new Map();
  for (const [e, s] of Object.entries(h.states || {})) {
    if (!e.startsWith("sensor.") || !s.attributes || s.attributes.device_class !== cls || !visible((h.entities || {})[e])) continue;
    const r = roomOf(e); if (!r) continue;
    const was = out.get(r.id); if (!was || (num(h.states[was.e]) == null && num(s) != null)) out.set(r.id, { id: r.id, nameLabel: r.nameLabel, e });
  }
  return [...out.values()];
}
// For the other meters (meters.js): the same hours, months and comparisons.
export { KEEP, RETRY, WAIT, able, against, clockOf, compare, flow, found, monthHours, statistics, sum, twoDays, twoMonths, whole };
