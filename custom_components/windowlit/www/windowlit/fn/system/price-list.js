// The price of electricity hour by hour, whichever integration the home has. A sensor in, hours out: [{ t, to, v }] in the unit of the sensor.
//   priceHours(h, s, "today")        what is known now, without waiting. [] when the sensor has no list, or one in a form that is not known here.
//   await askPrices(h, id)           for integrations without a list: asks their action. Called only by what shows the price. true: there is something new.
//   priceUnit(h, s)  unitText(h, s)  priceNow(h, s)  sourceName(h, s)
//   unknownList(h, s)                the sensor has a list that cannot be read here: that is said (listNote), and never passed over in silence
// First the lists in the attributes, then those of a sensor beside it (Octopus Energy, ENTSO-e, Amber), last the answer of the action.
// The answer is kept until tomorrow's prices can be out, and those until they are used up. What went wrong is tried again after a while.
// The action wants the id of the integration's settings. Everybody who is signed in may read it from the entity registry, and may call the action.
import { hourIn, midnight } from "../night-hours.js";
import { t as tr, zoneOf } from "../lang.js";
import { swedish } from "../land.js";
import { kronor } from "../lang-terms.js";
const H = 3600e3, RETRY = 5 * 60e3, AGAIN = 20 * 60e3, OUT_FROM = 11, WAIT = 10000;   // tomorrow's prices come around 13 in Central Europe, 11–12 in Portugal

const dateOf = (t) => new Date(t).toLocaleDateString("en-CA", { timeZone: zoneOf() || undefined });   // 2026-12-08, as the actions want it
const time = (x) => (typeof x === "string" ? Date.parse(x.replace(" ", "T")) : typeof x === "number" ? x : NaN);
const amount = (v) => (typeof v === "number" || (typeof v === "string" && v.trim()) ? Number(v) : NaN);   // an hour without a price is not a free hour

// The lists that are known, by the field, the start and the price of a row. days: the fields themselves say which day it is.
const LISTS = [
  { days: ["raw_today", "raw_tomorrow"], t: "start", v: "value" },          // Nord Pool (HACS), and templates made like it
  { days: ["raw_today", "raw_tomorrow"], t: "hour", v: "price" },           // Energi Data Service
  { all: ["prices_today", "prices_tomorrow"], t: "time", v: "price" },      // ENTSO-e
  { all: ["data"], t: "start_time", v: "price_per_kwh" },                   // EPEX Spot
  { all: ["rates"], t: "start", v: "value_inc_vat" },                       // Octopus Energy, on its events
  // Read 2026-12-31 in the integrations' own code:
  { all: ["forecasts"], t: "start_time", v: "per_kwh" },                    // Amber, from the next interval on: github.com/home-assistant/core/blob/dev/homeassistant/components/amberelectric/sensor.py
  { all: ["prices"], t: "from", v: "price" },                               // Frank Energie, "from" and "till": github.com/HiDiHo01/python-frank-energie/blob/main/python_frank_energie/models.py (asdict), used by github.com/bajansen/home-assistant-frank_energie and github.com/HiDiHo01/home-assistant-frank_energie
  // aWATTar has no integration of its own: a sensor of the kind "rest", or a template, with the answer of api.awattar.de/v1/marketdata (and .at) as it is, under any name. Milliseconds, and the price of the exchange in "Eur/MWh" (read there 2026-12-31),
  // whatever unit the sensor itself has: github.com/mampfes/ha_epex_spot/blob/main/custom_components/epex_spot/EPEXSpot/Awattar/__init__.py divides it by 1000 in the same way.
  { any: true, t: "start_timestamp", v: "marketprice", mega: true },
];
// PVPC has an attribute for each hour and no list: price_00h … price_23h and price_next_day_00h …, by the clock of the home; the hour that comes twice in October has _d the second time.
// github.com/home-assistant/core/blob/dev/homeassistant/components/pvpc_hourly_pricing/sensor.py and github.com/azogue/aiopvpc/blob/master/aiopvpc/prices.py
const byClock = (a) => "price_12h" in a;
function clockRows(a, now, zone) {
  const out = [];
  for (const n of [0, 1]) { const to = midnight(now, n + 1, zone), seen = new Set(); for (let t = midnight(now, n, zone); t < to; t += H) { const k = `price_${n ? "next_day_" : ""}${String(hourIn(t, zone)).padStart(2, "0")}h`, key = seen.has(k) ? k + "_d" : k; seen.add(k); if (a[key] != null) out.push({ start: new Date(t).toISOString(), value: a[key] }); } }
  return out;
}
const rowsOf = (a, f) => (Array.isArray(a[f]) ? a[f] : []);
const formOf = (a) => (byClock(a) ? { clock: true } : null) || LISTS.find((l) => (l.any ? Object.keys(a) : l.days || l.all).some((f) => rowsOf(a, f).some((r) => r && r[l.t] != null && l.v in r))) || null;
const EURO = "EUR", perKwh = (r) => (/\/\s*kWh$/i.test(r.unit || "") ? 1 : 0.001);   // a template may have counted it over, and then it says so
/** The rows of such a list, in the unit of the sensor. by: what turns the sensor's number into the currency per kWh. */
const megaRows = (a, l, by) => Object.keys(a).flatMap((f) => rowsOf(a, f)).filter((r) => r && r[l.t] != null && l.v in r).map((r) => ({ start: r[l.t], end: r.end_timestamp, value: amount(r[l.v]) * perKwh(r) / by }));

/** Rows to whole hours, start → { t, to, sum, n }. Quarters and half hours become the mean of the hour; a row longer than an hour counts in each. */
function perHour(rows, kt, kv, per = new Map()) {
  for (const r of rows) {
    const t = time(r && r[kt]), v = amount(r && r[kv]); if (!Number.isFinite(t) || !Number.isFinite(v)) continue;
    const first = Math.floor(t / H) * H, end = time(r.end ?? r.end_time ?? r.till);
    for (let x = first, i = 0; i < 48 && (x === first || x < end); x += H, i++) { const p = per.get(x) || { t: x, to: x + H, sum: 0, n: 0 }; p.sum += v; p.n++;
      (p.samples ??= []).push([Math.max(t, x), v, end]); per.set(x, p); }
  }
  return per;
}
const sorted = (per) => [...per.values()].sort((a, b) => a.t - b.t);
const within = (l, day, now) => { const i = day === "tomorrow" ? 1 : 0, from = midnight(now, i), to = midnight(now, i + 1); return l.filter((p) => p.t >= from && p.t < to); };

const platformOf = (h, id) => { const r = h && h.entities && h.entities[id]; return (r && r.platform) || null; };
/** The attributes that hold the list of a sensor: its own, or those of a sensor or event of the same device. */
function holders(h, s) {
  const a = (s && s.attributes) || {}, id = s && s.entity_id; if (formOf(a) || !h || !id || !h.states) return [a];
  const p = platformOf(h, id), S = h.states, there = (e) => S[e] && S[e].attributes && formOf(S[e].attributes);
  if (p === "amberelectric") {   // the price now has its own interval, and the forecast of the same channel the ones after it. They have no device.
    const key = h.entities[id].translation_key, all = Object.values(h.entities).filter((r) => r.platform === p && r.translation_key === key && r.entity_id !== id && there(r.entity_id)), pair = all.find((r) => r.entity_id === id.replace(/_price$/, "_forecast")) || (all.length === 1 ? all[0] : null);
    return pair && a.per_kwh != null ? [{ forecasts: [{ start_time: a.start_time, end_time: a.end_time, per_kwh: a.per_kwh }] }, S[pair.entity_id].attributes] : [a];
  }
  if (p !== "octopus_energy" && p !== "entsoe") return [a];
  const base = p === "octopus_energy" && /^sensor\.(.+)_current_rate$/.exec(id), named = base ? ["current", "next"].map((d) => `event.${base[1]}_${d}_day_rates`).filter(there) : [];
  if (named.length) return named.map((e) => S[e].attributes);
  const dev = h.entities[id].device_id, kind = p === "entsoe" ? "sensor." : "event.";
  return dev ? Object.values(h.entities).filter((r) => r.device_id === dev && r.entity_id.startsWith(kind) && there(r.entity_id)).map((r) => S[r.entity_id].attributes) : [a];
}
// Statistics use UTC hours. Quarter prices belong to their own local date,
// including the part of a UTC hour before or after local midnight.
function found(h, s, day, now, samples = false) {
  function choose(list) {
    if (!samples) return within(list, day, now);
    const i = day === "tomorrow" ? 1 : 0, zone = zoneOf(h);
    const from = midnight(now, i, zone), to = midnight(now, i + 1, zone);
    return list.filter(p => p.to > from && p.t < to).map(p => ({
      ...p, samples: p.samples?.filter(([at]) => at >= from && at < to)
    }));
  }
  if (!s) return []; const per = new Map(); let known = false, split = true;
  for (const a of holders(h, s)) {
    const l = formOf(a); if (!l) continue; known = true;
    if (l.clock) perHour(clockRows(a, now, h?.config?.time_zone), "start", "value", per); else if (l.mega) perHour(megaRows(a, l, (priceUnit(h, s) || { by: 1 }).by), "start", "value", per); else if (l.days) { split = false; if (day !== "tomorrow" || a.tomorrow_valid !== false) perHour(rowsOf(a, l.days[day === "tomorrow" ? 1 : 0]), l.t, l.v, per); } else for (const f of l.all) perHour(rowsOf(a, f), l.t, l.v, per);
  }
  if (known) return split ? choose(sorted(per)) : sorted(per);
  const x = h && KEPT.get(h.connection || h), y = x && x.get(s.entity_id), u = y && y.hours.size && canAsk(h, s.entity_id) ? priceUnit(h, s) : null;
  return u ? choose(sorted(y.hours)).map((p) => ({ ...p, sum: p.sum / u.by, samples: p.samples?.map(([at, v, end]) => [at, v / u.by, end]) })) : [];
}
// A missing quarter stays empty. The hourly mean continues to drive bills and bars.
export function priceStops(h, s, day, now) {
  const rows = found(h, s, day, now, true), map = new Map();
  const quarter = rows.some(p => p.samples?.some(([at, , end]) => (at - p.t) % (H / 2) === H / 4 || end - at === H / 4));
  if (quarter) {
    for (const p of rows) for (const [at, v] of p.samples || []) map.set(at, v);
  }
  return map;
}
export const priceHours = (h, s, day = "today", now = Date.now()) => found(h, s, day, now).map((p) => ({ t: p.t, to: p.to, v: p.sum / p.n }));
/** The prices are written for every quarter of an hour. */
export const inQuarters = (h, s, day = "today", now = Date.now()) => found(h, s, day, now).some((p) => p.n === 4);
export const hasList = (h, s) => holders(h, s).some((a) => !!formOf(a));
const priced = (v) => Number.isFinite(amount(v)), looksPriced = (x) => { const l = Array.isArray(x) ? x : x && typeof x === "object" ? Object.values(x) : []; return l.length >= 12 && l.every((r) => priced(r) || (r && typeof r === "object" && Object.values(r).some(priced))); };
/** The names of the attributes that look like prices hour by hour and that nothing here can read, or null. A Swedish home is answered as before (assignment 248). */
export function unknownList(h, s) {
  if (!h || !s || !s.attributes || swedish(h) || hasList(h, s) || canAsk(h, s.entity_id)) return null; const l = Object.keys(s.attributes).filter((k) => looksPriced(s.attributes[k])); return l.length ? l : null;
}
/** That it cannot be read, in words, or "". */
export const listNote = (h, s) => { const l = unknownList(h, s); return l ? tr(h, "The price sensor has a list that Windowlit cannot read ({a}), so only the price now is shown.", { a: l.slice(0, 3).join(", ") }) : ""; };
/** What is not the price of the electricity the home buys, by the integration's own words: what is paid for sold electricity, a tax, or the price for the water heater alone. */
export function notBought(h, id) {
  const p = platformOf(h, id), key = (p && h.entities[id].translation_key) || "";
  return p === "amberelectric" ? key !== "general" : p === "pvpc_hourly_pricing" ? /injection|mag_tax/.test(id) : false;
}

const CENT = /^(öre|øre|cents?|ct|c|¢|p|pence)$/i, MAJOR = { "öre": "SEK", "€": "EUR", "£": "GBP" };
/** "$" is the dollar or the peso of the home, else that of the US. */
const dollar = (own) => { try { return own && new Intl.NumberFormat("en", { style: "currency", currency: own, currencyDisplay: "narrowSymbol" }).formatToParts(1).some((x) => x.type === "currency" && x.value === "$") ? own : "USD"; } catch (e) { return "USD"; } };
/** The unit as it is written. A sensor that says nothing has the currency of the home, never one of ours. */
export function unitText(h, s) {
  const a = (s && s.attributes) || {}, own = a.currency || (h && h.config && h.config.currency);
  if (!a.unit_of_measurement && formOf(a)?.mega) return Object.values(a).some((l) => Array.isArray(l) && l.some((r) => r && r.marketprice != null && perKwh(r) !== 1 && Number(r.marketprice) === Number(s.state))) ? `${EURO}/MWh` : `${EURO}/kWh`;   // the number of the sensor is one of the list, or it has been counted over
  return String(a.unit_of_measurement || (/\//.test(a.unit || "") && a.unit) || (own ? `${own}/kWh` : "")).trim();
}
/** What one kWh costs in the currency itself: { unit: "SEK", by } where by turns the sensor's number into it. null: the sensor does not give a price per kWh. */
export function priceUnit(h, s) {
  const a = (s && s.attributes) || {}, says = a.unit_of_measurement || (a.current_price != null || formOf(a) ? unitText(h, s) : ""), m = /^(.+?)\s*\/\s*([kM])Wh$/i.exec(String(says).trim()); if (!m) return null;
  const cents = CENT.test(m[1]) || !!a.price_in_cents, own = h && h.config && h.config.currency, by = (cents ? 0.01 : 1) * (/M/.test(m[2]) ? 0.001 : 1);
  return { by, unit: CENT.test(m[1]) ? own || MAJOR[m[1].toLowerCase()] || m[1] : /^kr$/i.test(m[1]) ? kronor("kr", own).code : m[1] === "$" ? dollar(own) : MAJOR[m[1]] || (formOf(a)?.mega && /^eur$/i.test(m[1]) ? EURO : m[1]) };
}
/** ENTSO-e has its list on the sensor for the average of the day: its state is not what electricity costs now. */
export const tellsNow = (s) => !(s && s.attributes && Array.isArray(s.attributes.prices_today));
export function priceNow(h, s, now = Date.now()) {
  const a = (s && s.attributes) || {}; if (a.current_price != null) return Number(a.current_price); if (tellsNow(s)) return s ? Number(s.state) : NaN;
  const p = priceHours(h, s, "today", now).find((x) => now >= x.t && now < x.to); return p ? p.v : NaN;
}

const NAMES = { nordpool: "Nord Pool", energidataservice: "Energi Data Service", entsoe: "ENTSO-e", epex_spot: "EPEX Spot", octopus_energy: "Octopus Energy", tibber: "Tibber", energyzero: "EnergyZero", easyenergy: "easyEnergy", zonneplan: "Zonneplan", omie: "OMIE", green_planet_energy: "Green Planet Energy", pvpc_hourly_pricing: "PVPC", amberelectric: "Amber Electric", frank_energie: "Frank Energie" };
/** Who the price comes from: the integration with the sensor's name, or only the name when the integration is not known. */
export function sourceName(h, s, label) { const p = platformOf(h, s && s.entity_id), n = p && Object.hasOwn(NAMES, p) ? NAMES[p] : null; return n ? `${n} (${label})` : label; }
/** Only the price of the exchange, as far as the integration says. Tibber, Zonneplan, Octopus Energy and others give what is paid, with taxes. */
export function isSpot(h, s) {
  const id = (s && s.entity_id) || "", p = platformOf(h, id), key = `${id} ${(p && h.entities[id].translation_key) || ""}`;
  return !!formOf((s && s.attributes) || {})?.mega || ["nordpool", "omie", "entsoe"].includes(p) || (["energyzero", "easyenergy"].includes(p) && !/all_in|invoice/.test(key)) || (p === "epex_spot" && /market/.test(key)) || (p === "frank_energie" && /market_?price/.test(key)) || (p === "pvpc_hourly_pricing" && /omie/.test(id));
}

const only = (r, fits) => { const k = Object.keys(r || {}), hit = k.length === 1 ? k[0] : k.find(fits); if (hit === undefined) throw new Error("the answer has no prices for this sensor"); return r[hit]; };
const country = (q) => { const c = /^(es|pt)_/.exec(q.key); if (!c) throw new Error("unknown country"); return c[1]; };
// The actions. entry: the field for the integration's settings. data: what else is asked, for one date, or for all there is (whole). rows: the list in the answer. per: MWh becomes kWh.
const ACTIONS = {
  nordpool: { service: "get_prices_for_date", entry: "config_entry", data: (q, date) => ({ date }), rows: (r, q) => only(r, (area) => `-${q.key}-`.includes(`-${area}-`)), t: "start", per: 1000 },
  omie: { service: "get_prices_for_date", data: (q, date) => ({ date, countries: [country(q)] }), rows: (r, q) => r[country(q)], t: "start" },
  energyzero: { service: "get_energy_prices", entry: "config_entry", data: (q, date) => ({ incl_vat: true, start: date, end: date, ...(/all_in/.test(q.key) ? { price_type: "all_in" } : {}) }), rows: (r) => r.prices, t: "timestamp" },
  easyenergy: { service: "get_energy_usage_prices", entry: "config_entry", data: (q, date) => ({ incl_vat: true, start: date, end: date }), rows: (r) => r.prices, t: "timestamp" },
  tibber: { service: "get_prices", whole: true, data: (q, now) => ({ start: new Date(midnight(now)).toISOString(), end: new Date(midnight(now, 2)).toISOString() }), rows: (r, q) => only(r.prices, (home) => home === q.device), t: "start_time" },
  zonneplan: { service: "get_electricity_prices", entry: "config_entry", whole: true, data: () => ({ interval: "hour" }), rows: (r) => r.prices, t: "start" },
  green_planet_energy: { service: "get_prices", entry: "config_entry_id", whole: true, data: () => ({ hours: 24 }), rows: (r) => r.prices, t: "start" },   // from now on, never the hours that have passed
};
const KEPT = new WeakMap();   // per connection: another home never sees this one's prices
/** The integration of the sensor answers with a list, and the sensor has none itself. */
export function canAsk(h, id) {
  const p = platformOf(h, id), A = p && Object.hasOwn(ACTIONS, p) ? ACTIONS[p] : null, s = h && h.states && h.states[id]; if (!A || !s || !h.callWS || h.mqtt) return false;
  if ("raw_today" in s.attributes || (p === "easyenergy" && /return/.test(`${id} ${h.entities[id].translation_key || ""}`))) return false;   // Nord Pool from HACS has the same name and its own list; what is paid for sold electricity is another price
  return !!priceUnit(h, s) && !(h.services && !(h.services[p] && h.services[p][A.service]));
}
const inTime = (p) => { let timer; return Promise.race([p, new Promise((_, no) => { timer = setTimeout(() => no(new Error("timeout")), WAIT); })]).finally(() => clearTimeout(timer)); };
const has = (x, t) => x.hours.has(Math.floor(t / H) * H), late = (now) => hourIn(now) >= OUT_FROM;
const due = (x, now) => (has(x, now) ? late(now) && !has(x, midnight(now, 2) - 2 * H) && now - x.at >= AGAIN : now - x.at >= RETRY);
async function fetchPrices(h, id, x, now) {
  const p = platformOf(h, id), A = ACTIONS[p];
  if (!x.q) { const r = await inTime(h.callWS({ type: "config/entity_registry/get", entity_id: id })), d = h.devices && h.devices[r.device_id]; x.q = { entry: r.config_entry_id, key: String(r.unique_id || ""), device: (d && d.name) || null }; }
  if (A.entry && !x.q.entry) throw new Error("the sensor has no settings to ask with");
  const ask = async (what) => {
    const r = await inTime(h.callWS({ type: "call_service", domain: p, service: A.service, service_data: { ...(A.entry ? { [A.entry]: x.q.entry } : {}), ...A.data(x.q, what) }, return_response: true })), l = A.rows((r && r.response) || {}, x.q);
    for (const [t, y] of perHour(Array.isArray(l) ? l : [], A.t, "price")) if (y.to > midnight(now) && !((x.hours.get(t) || {}).n > y.n)) { if (!x.hours.has(t)) x.fresh = true; x.hours.set(t, { ...y, sum: y.sum / (A.per || 1), samples: y.samples.map(([at, v, end]) => [at, v / (A.per || 1), end]) }); }   // half of the hour going on never replaces the whole
  };
  for (const t of [...x.hours.keys()]) if (t + H <= midnight(now)) x.hours.delete(t);
  if (A.whole) return ask(now);
  const date = (n) => dateOf(midnight(now, n)), start = Math.ceil(midnight(now) / H) * H;
  // The day of the exchange is that of Central Europe: in Finland the first hour of the day belongs to the date before, in Portugal the last one to the date after.
  if (!has(x, now) || !has(x, start)) { await ask(date(0)); if (!has(x, start)) await ask(date(-1)).catch(() => {}); }
  if (late(now)) await ask(date(1)).catch(() => {});   // not out yet, or an error: both are tried again after a while
}
/** Fetches the list when it is needed and time to. Never throws. true when there is something new to draw. */
export function askPrices(h, id, now = Date.now()) {
  if (!id || !canAsk(h, id)) return Promise.resolve(false);
  const c = h.connection || h; if (!KEPT.has(c)) KEPT.set(c, new Map()); const m = KEPT.get(c); let x = m.get(id); if (!x) m.set(id, (x = { at: -Infinity, hours: new Map(), q: null, going: null, told: false, fresh: false }));
  if (x.going) return x.going; if (!due(x, now)) return Promise.resolve(false);
  x.at = now; x.fresh = false;
  x.going = fetchPrices(h, id, x, now).catch((e) => { if (!x.told) console.warn("windowlit: the prices of", id, "could not be read", e); x.told = true; }).then(() => { x.going = null; return x.fresh; });
  return x.going;
}
