// The day hour by hour for the curves: electricity (kWh, and what it cost), humidity and carbon dioxide. Data only; the drawing is somewhere else.
//   const d = await electricityDay(hass, bound(card, "energy"), { price: hass.states[id] });
//   const a = await airDay(hass, "co2", airSensors(hass, "co2", roomOf));
// d.state: "ok" | "empty" (nothing linked) | "nodata" (linked, but no history yet) | "unsupported" (no statistics here) | "error".
// An hour without data is null, never 0. Days with 23 and 25 hours are right. The hour that is going on is partial.
import { powerPriceHours } from "../ui/price-bars.js";
import { isEntity, visible } from "./contract.js";
import { num } from "./units.js";

const H = 3600e3, KEEP = 5 * 60e3, RETRY = 60e3, WAIT = 20000;
export const LIMITS = { co2: { good: 1000, poor: 1400 }, humidity: { dry: 30, damp: 60, wet: 70 } };

const midnight = (t, days = 0) => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + days); return d.getTime(); };
/** The hours of the day that now is in (days = −1: the day before). */
export function hoursOf(now, days = 0) {
  const from = midnight(now, days), to = midnight(now, days + 1), out = [];
  for (let t = Math.ceil(from / H) * H; t < to; t += H) out.push({ t, to: t + H });   // Home Assistant counts whole UTC hours, also where the clock is half an hour off
  return out;
}
const time = (x) => (typeof x === "number" ? x : Date.parse(x));
const byHour = (rows, field) => { const m = new Map(); for (const r of rows || []) { const t = time(r.start), v = r[field]; if (Number.isFinite(t) && typeof v === "number" && Number.isFinite(v)) m.set(t, v); } return m; };

const CACHE = new WeakMap();   // per connection: another home never sees this one's numbers
async function statistics(h, q, now) {
  const c = h.connection || h; if (!CACHE.has(c)) CACHE.set(c, new Map());
  const m = CACHE.get(c), key = JSON.stringify([q.period, q.start_time, q.statistic_ids, q.types]), old = m.get(key);
  if (old && (old.going || now - old.at < (old.error ? RETRY : KEEP))) return old.going || old;
  let timer; const x = { at: now, rows: old ? old.rows : null, error: null, going: null }; m.delete(key); m.set(key, x);
  if (m.size > 40) m.delete(m.keys().next().value);
  x.going = Promise.race([h.callWS({ type: "recorder/statistics_during_period", ...q }), new Promise((_, no) => { timer = setTimeout(() => no(new Error("timeout")), WAIT); })])
    .then((r) => { x.rows = r || {}; }, (e) => { x.error = e; }).then(() => { clearTimeout(timer); x.going = null; return x; });
  return x.going;
}
const able = (h) => !!(h && h.callWS) && !(h.can && h.can.statistics === false) && !h.mqtt;

/** Yesterday and today per hour, with the five-minute values for the hour that is going on. */
async function twoDays(h, ids, types, units, now) {
  const hour = Math.floor(now / H) * H, iso = (t) => new Date(t).toISOString();
  const [a, b] = await Promise.all([statistics(h, { start_time: iso(midnight(now, -1)), statistic_ids: ids, period: "hour", types, units }, now), statistics(h, { start_time: iso(hour), statistic_ids: ids, period: "5minute", types, units }, now)]);
  return { rows: a.rows, going: b.rows || {}, hour, error: a.rows ? null : a.error, stale: !!(a.rows && a.error) };
}

const FLOWS = [["gridIn", 1], ["sunEnergy", 1], ["batteryOut", 1], ["gridOut", -1], ["batteryIn", -1]];
/** One role over the hours: the sum of its meters. null where one of them has no value. */
function flow(role, ids, d, hours, now) {
  const each = ids.map((id) => { const m = byHour(d.rows[id], "change"), five = [...byHour(d.going[id], "change").values()]; if (!m.has(d.hour) && five.length) m.set(d.hour, five.reduce((a, v) => a + v, 0)); return m; });
  const out = hours.map((x) => { if (x.t > now) return null; let s = 0; for (const m of each) { if (!m.has(x.t)) return null; s += m.get(x.t); } return s; });
  if (role !== "sunEnergy") return out;
  // An inverter that is off at night has no value then: 0 outside the hours it worked, today or yesterday. A gap in the day stays a gap.
  const clock = (t) => new Date(t).getHours(), up = each.flatMap((m) => [...m.keys()].map(clock)), first = Math.min(...up), last = Math.max(...up);
  return up.length ? out.map((v, i) => (v == null && hours[i].t <= now && (clock(hours[i].t) < first || clock(hours[i].t) > last) ? 0 : v)) : out;
}
const sum = (l) => { const k = l.filter((v) => v != null); return k.length ? k.reduce((a, v) => a + v, 0) : null; };

/** Electricity: { state, now, index, hours: [{ t, to, v, parts, partial, cost }], yesterday: [{ t, to, v }], total, soFar, peak, cost, costUnit, estimated, stale } in kWh. */
export async function electricityDay(h, b, { now = Date.now(), price = null } = {}) {
  const p = (b && b.parts) || {}, base = { now, unit: "kWh", hours: [], yesterday: [] }, ids = (role) => (p[role] || []).map((x) => x.id).filter(Boolean);
  const whole = ids("houseEnergy"), roles = whole.length ? [["houseEnergy", 1]] : FLOWS.filter(([r]) => ids(r).length);
  const energy = roles.some(([r]) => r === "gridIn" || r === "houseEnergy"), watts = energy ? [] : p.house && ids("house").length ? p.house : p.total || [];
  const l = energy ? roles.flatMap(([r]) => ids(r)) : watts.filter((x) => x.id && isEntity(x.id)).map((x) => x.id);
  if (!l.length) return { ...base, state: "empty" };
  if (!able(h)) return { ...base, state: "unsupported" };
  const d = await twoDays(h, l, energy ? ["change"] : ["mean"], energy ? { energy: "kWh" } : { power: "kW" }, now);
  if (d.error) return { ...base, state: "error" };
  const day = (days) => {
    const hours = hoursOf(now, days);
    if (energy) {
      const f = Object.fromEntries(roles.map(([r]) => [r, flow(r, ids(r), d, hours, now)]));
      return hours.map((x, i) => { const v = roles.map(([r, sign]) => (f[r][i] == null ? null : sign * f[r][i])), parts = Object.fromEntries(roles.map(([r]) => [r, f[r][i]])); return { ...x, v: v.includes(null) ? null : Math.max(0, v.reduce((a, y) => a + y, 0)), parts }; });
    }
    // Only a power sensor: the mean power of the hour, times the part of it that has passed.
    const each = watts.filter((x) => x.id).map((x) => { const m = byHour(d.rows[x.id], "mean"), five = [...byHour(d.going[x.id], "mean").values()]; if (!m.has(d.hour) && five.length) m.set(d.hour, five.reduce((a, v) => a + v, 0) / five.length); return { m, inv: x.inv }; });
    return hours.map((x) => ({ ...x, parts: null, v: x.t > now || each.some((e) => !e.m.has(x.t)) ? null : Math.max(0, each.reduce((a, e) => a + (e.inv ? -1 : 1) * e.m.get(x.t), 0) * Math.min(1, (now - x.t) / H)) }));
  };
  const hours = day(0), yesterday = day(-1), index = hours.findIndex((x) => now >= x.t && now < x.to);
  const u = price && price.attributes ? String(price.attributes.unit_of_measurement || "") : "", tariff = /\/\s*kWh$/i.test(u) && !price.attributes.price_in_cents ? new Map(["raw_today"].flatMap((f) => powerPriceHours(price, f)).map((x) => [x.t, x.v])) : new Map();
  for (const [i, x] of hours.entries()) { x.partial = i === index; const bought = x.parts ? x.parts.gridIn : null; x.cost = bought != null && tariff.has(x.t) ? bought * tariff.get(x.t) : null; }
  if (!hours.some((x) => x.v != null) && !yesterday.some((x) => x.v != null)) return { ...base, state: "nodata", stale: d.stale };
  // Compare like with like: only whole hours that both days have.
  let a = 0, y = 0, same = 0; for (let i = 0; i < index; i++) { const q = yesterday[i]; if (hours[i].v != null && q && q.v != null) { a += hours[i].v; y += q.v; same++; } }
  const whole1 = hours.filter((x, i) => i < index && x.v != null);
  return { ...base, state: "ok", index, hours, yesterday, total: sum(hours.map((x) => x.v)), yesterdayTotal: sum(yesterday.map((x) => x.v)), soFar: same ? { today: a, yesterday: y, hours: same } : null,
    peak: whole1.reduce((m, x) => (!m || x.v > m.v ? { t: x.t, v: x.v } : m), null), cost: sum(hours.map((x) => x.cost)), costUnit: tariff.size ? u.replace(/\s*\/\s*kWh$/i, "") : null,
    missing: hours.filter((x, i) => i < index && x.v == null).length, estimated: !energy, stale: d.stale };
}

const LEVEL = {
  co2: (v) => (v > LIMITS.co2.poor ? "poor" : v > LIMITS.co2.good ? "stuffy" : "good"),
  humidity: (v) => (v > LIMITS.humidity.wet ? "wet" : v > LIMITS.humidity.damp ? "damp" : v < LIMITS.humidity.dry ? "dry" : "good"),
};
/** Humidity ("humidity") or carbon dioxide ("co2") per room and hour: { state, index, rooms: [{ id, nameLabel, e, state, hours: [{ t, to, v, min, max, level, partial }], now, level, low, high, over }] } */
export async function airDay(h, kind, rooms, { now = Date.now() } = {}) {
  const base = { now, kind, unit: kind === "co2" ? "ppm" : "%", limits: LIMITS[kind], rooms: [] }, l = (rooms || []).filter((r) => r && isEntity(r.e));
  if (!LEVEL[kind]) throw new Error("Unknown kind: " + kind);
  if (!l.length) return { ...base, state: "empty" };
  if (!able(h)) return { ...base, state: "unsupported" };
  const d = await twoDays(h, [...new Set(l.map((r) => r.e))], ["mean", "min", "max"], undefined, now);
  if (d.error) return { ...base, state: "error" };
  const hours = hoursOf(now), index = hours.findIndex((x) => now >= x.t && now < x.to), level = LEVEL[kind];
  const out = l.map((r) => {
    const m = Object.fromEntries(["mean", "min", "max"].map((f) => [f, byHour(d.rows[r.e], f)])), five = Object.fromEntries(["mean", "min", "max"].map((f) => [f, [...byHour(d.going[r.e], f).values()]]));
    if (!m.mean.has(d.hour) && five.mean.length) { m.mean.set(d.hour, five.mean.reduce((a, v) => a + v, 0) / five.mean.length); if (five.min.length) m.min.set(d.hour, Math.min(...five.min)); if (five.max.length) m.max.set(d.hour, Math.max(...five.max)); }
    const list = hours.map((x, i) => { const v = x.t > now ? undefined : m.mean.get(x.t); return { ...x, v: v ?? null, min: v == null ? null : m.min.get(x.t) ?? v, max: v == null ? null : m.max.get(x.t) ?? v, level: v == null ? null : level(v), partial: i === index }; });
    const known = list.filter((x) => x.v != null), at = num(h.states[r.e]);
    return { id: r.id, nameLabel: r.nameLabel, e: r.e, state: known.length ? "ok" : "nodata", hours: list, now: at, level: at == null ? null : level(at),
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
