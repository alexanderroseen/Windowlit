// What each appliance has used and cost, the last day and the last seven days. Data only; energy-cost-view.js draws it.
//   const a = await applianceCosts(hass, await electricityNow(hass));   { state, periods: { day, week }, silent }
// An appliance is what the Energy dashboard lists, and every meter in kWh on a device. The meter of the house, sums of a month and peaks are none.
// The cost: the appliance's own sensor for money, else each hour's kWh times what the contract says (contract-price.js), else none. Never the exchange price alone.
// Whole hours only, by the clock: the day before a clock change has 23 or 25 of them. A meter that starts over gives neither a minus nor a peak.
import { able, applianceName, electricitySpan, found, statistics } from "./day.js";
import { deviceOf, isEntity, isStat, okS, visible } from "./contract.js";
import { METER, OUTWARD, PHASE, isStore, isSun, panelAppliances } from "./energy-find.js";
import { wholeHome } from "./energy-words.js";
import { name, num, plain, unitOf } from "./units.js";
import { byName, zoneOf } from "../lang.js";
import { midnight, minutesIn } from "../night-hours.js";

const H = 3600e3, CAP = 25, TINY = 0.1;   // no single thing in a home takes more than 25 kWh in an hour; below 0.1 kWh in seven days it is one of the small ones
const LONG = /\b(month\w*|manad\w*|monat\w*|maand\w*|year\w*|arlig\w*|ar|jahr\w*|jaar\w*|week\w*|vecka\w*|veckan|woche\w*)\b/, PEAK = /\b(peak\w*|max|maximum|topp|toppar|effekttopp\w*|demand|forecast|prognos\w*|yesterday|igar|gestern)\b/;
const SHORT = /\b(today|daily|day|dag|idag|dygn\w*|heute|taglich\w*|vandaag|hour\w*|timme\w*|session|last|senaste)\b/, MADE = /\b(thermal|varmemangd|varmeenergi|heat energy|delivered|avgiven|saved|spar\w*)\b/;
const WHOLE = /\b(whole (house|home)|hela (huset|hemmet)|huset|main meter|smart meter|electricity meter|elmatare\w*|grid|p1|hausanschluss)\b/;
const COST_WORDS = /\b(kostnad\w*|cost\w*|kosten|elkostnad\w*|energi\w*|energy|effekt|power|forbrukning\w*|consumption|fjarrstrombrytare|smartplug|plug|switch|kwh|total\w*|denna|this|innevarande|i)\b/g, NOT_COST = /\b(price|pris|yesterday|igar|forra|last|previous|forecast|prognos\w*|saved|spar\w*|rate|tariff)\b/;
const SIGN = { kr: ["SEK", "NOK", "DKK", "ISK"], "€": ["EUR"], "£": ["GBP"], "$": ["USD", "CAD", "AUD", "NZD"], "¥": ["JPY"] };
const at = (h, e) => ((h.states[e] || {}).attributes) || {};
/** The device of a meter, also when the kWh are worked out by a helper from the power of the device. */
const deviceFor = (h, e) => { const a = at(h, e), s = a.source || a.source_entity; return deviceOf(h, e) || (isEntity(s) ? deviceOf(h, s) : null); };
const deviceName = (h, id) => { const d = (h.devices || {})[id]; return (d && (d.name_by_user || d.name)) || ""; };
const LONG_ALL = new RegExp(LONG.source, "g"), SHORT_ALL = new RegExp(SHORT.source, "g");
/** What is left of a name without the words for energy, money and time: "Spabad kostnad denna månad" and "Spabad fjärrströmbrytare" are both "spabad". */
const stem = (s) => plain(s).replace(LONG_ALL, " ").replace(SHORT_ALL, " ").replace(COST_WORDS, " ").replace(/\s+/g, " ").trim();

/** The money of a sensor in the currency of the home, or null when it is no sum of money. */
function moneyOf(h, e) { const u = unitOf(h.states[e]), own = (h.config || {}).currency || null; if (!u || u.includes("/")) return null; if (u === own || (SIGN[u] || []).includes(own)) return own; return at(h, e).device_class === "monetary" ? u : null; }
/** The appliance's own sensor for what it costs: on its device, else one with its name. */
function costSensor(h, x, money) {
  const mine = stem(x.nameLabel), near = x.dev ? money.filter((m) => m.dev === x.dev) : [], l = near.length ? near : mine.length > 2 ? money.filter((m) => !m.dev && m.stems.includes(mine)) : [];
  return [...l].sort((a, b) => a.long - b.long || a.e.length - b.e.length)[0] || null;
}
/** Every appliance that measures its energy, each once: [{ e, dev, nameLabel, lamp, sub, cost: { e, unit } | null }]. b: the parts that are the meter of the house. */
export function measured(h, prefs, b) {
  const S = h.states || {}, R = h.entities || {}, parts = (b && b.parts) || {}, house = new Set(["total", "house", "sun", "battery", "batteryPower", "gridIn", "gridOut", "houseEnergy", "sunEnergy", "batteryOut", "batteryIn"].flatMap((r) => (parts[r] || []).map((x) => x.id || x.e))), of = new Set([...house].map((e) => e && deviceOf(h, e)).filter(Boolean));
  const kinds = new Map(), out = [], devs = new Map(); for (const [e, r] of Object.entries(R)) if (r && r.device_id) { if (!kinds.has(r.device_id)) kinds.set(r.device_id, new Set()); kinds.get(r.device_id).add(e.split(".")[0]); }
  const lampOf = (d, e) => { const k = kinds.get(d); return !!k && k.has("light") && !["climate", "media_player", "cover", "vacuum", "lawn_mower", "fan", "humidifier", "water_heater"].some((x) => k.has(x)); };
  const add = (x) => { out.push(x); if (x.dev) devs.set(x.dev, [...(devs.get(x.dev) || []), x]); };
  const panel = panelAppliances(prefs), known = new Map();   // meter → the row that shows it
  for (const x of panel) {
    const e = x.stat_consumption; if (!(isEntity(e) || isStat(e)) || house.has(e) || known.has(e)) continue;
    const dev = deviceFor(h, e), said = typeof x.name === "string" && x.name.trim() ? x.name.trim().slice(0, 60) : "", was = (dev && devs.get(dev)) || [], nameLabel = said || applianceName(String(deviceName(h, dev) || name(h, e)));
    const twin = was.find((y) => !said || !y.said || y.nameLabel === said) || out.find((y) => (!dev || !y.dev) && stem(y.nameLabel) && stem(y.nameLabel) === stem(nameLabel)); if (twin) { known.set(e, twin); continue; }   // two meters on one thing: the first of them. Two with a name of their own are two things on one device
    const row = { e, dev, nameLabel, said, lamp: lampOf(dev), up: x.included_in_stat || null }; known.set(e, row); add(row);
  }
  const per = new Map();
  for (const [e, s] of Object.entries(S)) {
    const a = (s && s.attributes) || {}; if (!e.startsWith("sensor.") || a.device_class !== "energy" || !/^[kM]?Wh$/.test(a.unit_of_measurement || "") || !/^total/.test(a.state_class || "") || Array.isArray(a.entity_id) || a.last_period !== undefined || a.meter_period !== undefined || a.cron_pattern !== undefined || !visible(R[e]) || house.has(e)) continue;
    const dev = deviceFor(h, e); if (!dev || of.has(dev) || devs.has(dev)) continue;
    const own = plain(deviceName(h, dev)), n = plain(e.slice(7), name(h, e)), rest = own ? n.replaceAll(own, " ") : n;
    if (LONG.test(rest) || PEAK.test(rest) || MADE.test(rest) || OUTWARD.test(rest) || WHOLE.test(n) || METER.test(e.slice(7)) || wholeHome(h, e) || isStore(n) || isSun(n)) continue;
    if (!per.has(dev)) per.set(dev, []); per.get(dev).push({ e, bad: (PHASE.test(rest) ? 4 : 0) + (SHORT.test(rest) ? 2 : 0) + (a.state_class === "total_increasing" ? 0 : 1) });
  }
  for (const [dev, l] of per) {
    const e = l.sort((x, y) => x.bad - y.bad || x.e.length - y.e.length || (x.e < y.e ? -1 : 1))[0].e, nameLabel = applianceName(String(deviceName(h, dev) || name(h, e)));
    if (l[0].bad >= 4 || out.some((y) => !y.dev && stem(y.nameLabel) && stem(y.nameLabel) === stem(nameLabel))) continue;   // one phase is not all of it; and a helper in the Energy dashboard can be the same thing
    add({ e, dev, nameLabel, lamp: lampOf(dev), up: null });
  }
  const money = Object.keys(S).filter((e) => e.startsWith("sensor.") && visible(R[e]) && moneyOf(h, e) && !NOT_COST.test(plain(e.slice(7), name(h, e)))).map((e) => ({ e, unit: moneyOf(h, e), dev: deviceFor(h, e), long: LONG.test(plain(e, name(h, e))) ? 1 : 0, stems: [stem(e.slice(7)), stem(name(h, e))].filter(Boolean) }));
  return out.map(({ e, dev, nameLabel, lamp, up }) => { const over = up && known.get(up), c = costSensor(h, { nameLabel, dev }, money); return { e, dev, nameLabel, lamp, sub: over && over.e !== e ? over.nameLabel : null, cost: c ? { e: c.e, unit: c.unit } : null }; });
}

/** What a counter counted in each hour: start → amount. rows: change and state per hour, from the hour before the first.
 *  It may start over (0 again), fall away for a while and come back, or step a little back: never a minus, never the whole reading at once. cap: more than this in an hour is no answer.
 *  down(t): whether the counter may go down in that hour, as a cost does when the price is below zero. */
export function counted(rows, { cap = Infinity, down = () => false } = {}) {
  const out = new Map(); let top = null, lost = null, last = null;   // top: the highest reading that counts; lost: the reading before it fell to nothing
  for (const r of rows || []) {
    const t = typeof r.start === "number" ? r.start : Date.parse(r.start), ch = Number.isFinite(r.change) ? r.change : null, q = Number.isFinite(r.state) ? r.state : null; let v = ch;
    if (q != null && top != null) {
      if (q >= top) { v = q - top; if (lost != null && top <= lost * 0.01 && q >= lost && q <= lost * 1.1 + 1) v = q - lost; if (ch != null && ch >= 0 && ch < v) v = ch; top = q; if (lost != null && q >= lost) lost = null; }
      else if (down(t) && ch != null && ch < 0) { v = ch; top = q; }
      else if (q >= 0.9 * top) v = 0;   // it stepped a little back: noise, and what follows counts from the highest
      else { v = ch != null && ch >= 0 && ch <= Math.max(0, q) + cap ? ch : Math.max(0, q); lost = top; top = q; }
    } else if (q != null) top = q;
    if (v != null && ((v < 0 && !down(t)) || v > cap * Math.max(1, last == null ? 1 : (t - last) / H))) v = null;
    out.set(t, v); last = t;
  }
  return out;
}

const add = (l) => { const k = l.filter((v) => v != null); return k.length ? k.reduce((a, v) => a + v, 0) : null; };
/** One appliance over some hours. cost is null when nothing is known of it; unpriced: the hours it used something without a price. */
function sumOf(x, hours) {
  let kwh = null, cost = null, missing = 0, used = 0; const unpriced = [];
  for (const q of hours) {
    const v = x.v.has(q.t) ? x.v.get(q.t) : null; if (v == null) { missing++; continue; } kwh = (kwh || 0) + v; if (!v) continue; used++;
    const c = x.money ? (x.money.has(q.t) ? x.money.get(q.t) : null) : q.pay != null ? v * q.pay : null; if (c == null) unpriced.push(q.t); else cost = (cost || 0) + c;
  }
  if (kwh != null && !used && (x.money || hours.some((q) => q.pay != null))) cost = 0;
  return { kwh, cost, missing, unpriced };
}
/** The rows of a period: the dearest first, then what is small, the lamps together and what no appliance measures. */
function period(list, all, from, to, S) {
  const hours = all.filter((q) => q.t >= from), told = hours.filter((q) => q.v != null), whole = S.gridOnly || told.length < hours.length / 2 ? null : add(told.map((q) => q.v));   // with sun that is not measured nobody knows what the house used
  const share = (l) => { if (!(whole > 0)) return null; const v = add(l.flatMap((x) => told.map((q) => (x.v.has(q.t) ? x.v.get(q.t) : null)))); return v == null || v > whole * 1.005 ? null : v / whole; };   // more than the house: one of the two is wrong, and no share is told
  const rows = list.map((x) => ({ x, ...sumOf(x, hours) })), one = ({ x, kwh, cost, missing, unpriced }) => ({ e: x.e, nameLabel: x.nameLabel, sub: x.sub, own: x.money ? x.cost.e : null, kwh, cost, unit: x.money ? x.cost.unit : S.costUnit, share: share([x]), missing, unpriced: unpriced.length });
  const together = (l) => { if (!l.length) return null; const top = l.filter((r) => !r.x.sub), k = top.length ? top : l, units = new Set(k.map((r) => (r.x.money ? r.x.cost.unit : S.costUnit))), full = units.size === 1 && k.every((r) => r.kwh == null || r.cost != null); return { n: l.length, kwh: add(k.map((r) => r.kwh)), cost: full ? add(k.map((r) => r.cost)) : null, unit: [...units][0], share: share(k.map((r) => r.x)) }; };
  const big = rows.filter((r) => !r.x.lamp && !r.x.tiny && r.kwh != null), priced = big.every((r) => r.cost != null), tops = list.filter((x) => !x.sub), rest = whole == null ? null : whole - (add(tops.flatMap((x) => told.map((q) => (x.v.has(q.t) ? x.v.get(q.t) : null)))) || 0);
  big.sort((a, b) => (priced ? b.cost - a.cost : 0) || b.kwh - a.kwh || byName(a.x.nameLabel, b.x.nameLabel));
  return { from, to, rows: big.map(one), small: together(rows.filter((r) => !r.x.lamp && r.x.tiny)), lamps: together(rows.filter((r) => r.x.lamp && r.kwh != null)), rest: rest != null && rest > 0.005 ? { kwh: rest, share: rest / whole } : null, whole,
    hasCost: rows.some((r) => r.cost != null), unpriced: new Set(rows.flatMap((r) => r.unpriced)).size, missing: rows.some((r) => r.kwh != null && r.missing) };
}

/** x: the answer of electricityNow(). state: "ok" | "empty" (nothing measures its energy) | "nodata" (no whole hour yet) | "unsupported" | "error".
 *  periods: { day, week }: { from, to, rows: [{ e, nameLabel, sub, own, kwh, cost, unit, share, missing, unpriced }], small, lamps, rest, whole, hasCost, unpriced }.
 *  fresh: how many have no history yet. silent: the appliances that do not answer now. monthly: a sensor for the cost that has no history: { nameLabel, e }. how: where the price comes from. */
export async function applianceCosts(h, x, { now = Date.now() } = {}) {
  const base = { now, how: null, silent: [], periods: null }; if (!able(h)) return { ...base, state: "unsupported" };
  const f = await found(h, now); if (f && f.panel === "unreadable") return { ...base, state: "error" };
  const b = x && x.b, list = measured(h, f && f.prefs, b), silent = list.filter((q) => h.states[q.e] && !okS(h.states[q.e])).map((q) => ({ e: q.e, nameLabel: q.nameLabel }));
  if (!list.length) return { ...base, state: "empty" };
  // The meter supplies whole UTC hours. Match the wall clock in the chosen zone.
  const zone = zoneOf(h);
  const back = (t, n) => Math.ceil(midnight(t, -n, zone, 0, minutesIn(t, zone)) / H) * H; let to = Math.floor(now / H) * H; const from = back(to, 7), paid = [...new Set(list.map((q) => q.cost && q.cost.e).filter(Boolean))];
  const [d, S] = await Promise.all([statistics(h, { start_time: new Date(from - H).toISOString(), end_time: new Date(to).toISOString(), statistic_ids: [...new Set([...list.map((q) => q.e), ...paid])], period: "hour", types: ["change", "state"], units: { energy: "kWh" } }, now), electricitySpan(h, b, { from, to, now, price: x && x.rate, contract: x && x.contract })]);
  if (S.how === "spot") { S.costUnit = null; for (const q of S.hours) q.pay = null; }   // no contract chosen: the price of the exchange alone is not what an appliance costs
  if (!d.rows) return { ...base, state: "error", how: S.how, silent };
  const has = (e) => (d.rows[e] || []).length > 0, below = new Set(S.hours.filter((q) => q.pay < 0 || q.price < 0).map((q) => q.t));
  for (const q of list) { q.v = counted(d.rows[q.e], { cap: CAP }); q.money = q.cost && has(q.cost.e) ? counted(d.rows[q.cost.e], { down: (t) => below.has(t) }) : null; const w = add(S.hours.map((y) => (q.v.has(y.t) ? q.v.get(y.t) : null))); q.tiny = w != null && w < TINY; }
  if (!list.some((q) => S.hours.some((y) => q.v.get(y.t) != null))) return { ...base, state: "nodata", how: S.how, silent };
  // Just after the hour has turned, the recorder has not summed it up yet: then the periods end an hour earlier.
  const end = to - H; if (now - to < 10 * 60e3 && !list.some((q) => q.v.has(end))) { to = end; S.hours = S.hours.filter((q) => q.t < to); }
  return { ...base, state: "ok", how: S.how, stale: !!d.error, silent, fresh: list.filter((q) => okS(h.states[q.e]) && !S.hours.some((y) => q.v.get(y.t) != null)).length, monthly: list.filter((q) => q.cost && !q.money && num(h.states[q.cost.e]) != null).map((q) => ({ e: q.cost.e, nameLabel: q.nameLabel, unit: q.cost.unit })), periods: { day: period(list, S.hours, back(to, 1), to, S), week: period(list, S.hours, back(to, 7), to, S) } };
}
