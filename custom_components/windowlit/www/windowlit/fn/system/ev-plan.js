// When it is cheapest to charge the car. Counting only: nothing is read, asked or saved here, and nothing is ever started or stopped.
//   normChoice(v)                      what an administrator has chosen for a charger, or null where it is not chosen
//   planCharge(c, { prices, now, … })  the hours to charge, about what they cost, and what stands in the way
// The hours are always in a row: one time to start, and nobody has to get up at night to stop and start again. Split hours were tried on 61 nights of real prices (SE3, 2025):
// they cost 1 % less, about 0.40 kr for 44 kWh, and were the same hours in a row on more than half of the nights.
// Is the time or the highest price not enough for what the car needs, then the car comes first, and the answer says so. An hour without a price is never guessed at.
const H = 3600e3, FIVE = 5 * 60e3, TINY = 1e-9;
export const CHARGES_FROM = 500;   // W: less is a charger that waits. A car takes at least 6 A when it charges, which is 1.4 kW
export const MODES = ["level", "hours", "kwh"];
/** What can be true: the power of the charger (kW), the size of the battery (kWh), the lowest level (%), hours and kWh. */
export const RANGE = { power: [1, 50], battery: [1, 300], level: [1, 100], hours: [0.5, 24], kwh: [1, 300] };
const number = (v, [lo, hi]) => (typeof v === "number" && v >= lo && v <= hi ? v : null);
export const isClock = (v) => typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const text = (v, n) => (typeof v === "string" && v ? v.slice(0, n) : null);
export function normChoice(v) {
  const x = v && typeof v === "object" ? v : {};
  return { by: isClock(x.by) ? x.by : null, mode: MODES.includes(x.mode) ? x.mode : null, ...Object.fromEntries(Object.entries(RANGE).map(([k, r]) => [k, number(x[k], r)])), max: number(x.max, [-1000, 1000]), unit: text(x.unit, 8), car: text(x.car, 64) };
}
const screen = (t, days, h, m) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, h, m).getTime(); };
/** The next time the clock shows this, also when the clocks are changed on the way. wall(t, days, hour, minute): the clock on the wall, that of the screen when it is left out. */
export function nextClock(by, now, wall = screen) { const [h, m] = by.split(":").map(Number), at = wall(now, 0, h, m); return at > now ? at : wall(now, 1, h, m); }

/** What has to go into the car: { ask } when something is not known, { full } or { ms, kwh }. level: how full the car is now in %, or null. */
export function needOf(c, level = null) {
  if (!c || !c.by || !c.mode || c[c.mode] == null) return { ask: "choice" };
  if (c.mode === "hours") return { ms: c.hours * H, kwh: c.power == null ? null : c.hours * c.power };
  if (c.power == null || (c.mode === "level" && c.battery == null)) return { ask: "choice" };
  if (c.mode === "kwh") return { ms: (c.kwh / c.power) * H, kwh: c.kwh };
  if (level == null) return { ask: "level" };
  const kwh = ((c.level - level) / 100) * c.battery; return kwh <= TINY ? { full: true } : { ms: (kwh / c.power) * H, kwh };
}

/** The price of a stretch of time per kW, and its dearest hour. null when an hour in it has no price. */
export function stretch(map, from, to) {
  let sum = 0, top = -Infinity; for (let t = Math.floor(from / H) * H; t < to; t += H) { const v = map.get(t); if (v == null) return null; sum += (v * (Math.min(to, t + H) - Math.max(from, t))) / H; if (v > top) top = v; }
  return { sum, top };
}
/** The cheapest start from a time on: now, or on a whole hour. First among those where no hour is dearer than max, then among all. */
function cheapest(map, from, ms, end, max) {
  let best = null; for (let s = from; s + ms <= end + 1; s = (Math.floor(s / H) + 1) * H) {
    const x = stretch(map, s, s + ms); if (!x) continue; const over = max != null && x.top > max + TINY;
    if (!best || (best.over && !over) || (best.over === over && x.sum < best.sum - TINY)) best = { from: s, sum: x.sum, over };
  }
  return best;
}
/** prices: [{ t, to, v }] in whole hours, v per kWh. paid: v has the fees in it, so that it is what is paid; without them the order is right, but no cost and no highest price.
 *  level: how full the car is in %. away: the car is known to be somewhere else. w: what the charger draws in W, null when nobody knows.
 *  → { state, end, from, to, kwh, cost, over, going, latest, missing, reach, time }
 *  state: "ask" (what: "choice" | "level") | "away" | "full" | "ok" | "short" (the time is not enough) | "wait" (prices are missing; from and to are then the best of the hours that have one, or null). */
export function planCharge(c, { prices = [], now = Date.now(), level = null, away = false, w = null, paid = true, wall = screen } = {}) {
  if (needOf(c, 0).ask) return { state: "ask", what: "choice" };
  if (away) return { state: "away" }; const need = needOf(c, level); if (need.ask) return { state: "ask", what: need.ask }; if (need.full) return { state: "full", level };
  const map = new Map(prices.filter((p) => Number.isFinite(p.v)).map((p) => [p.t, p.v])), end = nextClock(c.by, now, wall), ms = need.ms, max = paid ? c.max : null, kw = c.power;
  const money = (sum) => (paid && kw != null && sum != null ? sum * kw : null), up = (t) => Math.min(end, Math.ceil(t / H - TINY) * H);
  if (now + ms > end + 1) {
    const x = stretch(map, now, end), time = end - now; return { state: "short", end, from: now, to: end, time, ms, kwh: kw == null ? null : (time / H) * kw, cost: money(x && x.sum), over: !!x && max != null && x.top > max + TINY, reach: c.mode === "level" ? Math.floor(level + (((time / H) * kw) / c.battery) * 100) : null };
  }
  const answer = (b, long) => ({ from: b.from, to: up(b.from + long), cost: money(b.sum), over: b.over, kwh: kw == null ? null : (long / H) * kw });
  // Has the charging begun at the cheapest hour, then that is still the answer. Counted anew from now, the hours would move for as long as it goes on.
  if (c.mode === "level" ? w >= CHARGES_FROM : w == null || w >= CHARGES_FROM)
    for (let s = Math.ceil((end - 24 * H) / H) * H; s <= now; s += H) { const long = c.mode === "level" ? ms + now - s : ms; if (s + long <= now || !stretch(map, s, end)) continue; const b = cheapest(map, s, long, end, max); if (b && b.from === s) return { state: "ok", end, going: true, ...answer(b, long) }; }
  const b = cheapest(map, now, ms, end, max), gap = (() => { for (let t = Math.floor(now / H) * H; t < end; t += H) if (!map.has(t)) return t; return null; })();
  if (gap == null) return { state: "ok", end, going: false, ...answer(b, ms) };
  // The day of the exchange is that of Central Europe: in Finland the first hour of tomorrow is there already today.
  const tomorrow = wall(now, 1, 0, 0);
  return { state: "wait", end, missing: gap >= tomorrow && [...map.keys()].filter((t) => t >= tomorrow).length < 3 ? "tomorrow" : "some", latest: Math.floor((end - ms) / FIVE) * FIVE, ...(b ? answer(b, ms) : { from: null, to: null, cost: null, over: false, kwh: need.kwh }) };
}
