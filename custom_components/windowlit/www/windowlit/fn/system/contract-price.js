// What a kWh really costs in this home. The exchange price alone is never the answer: the contract decides which price counts, and the fees come on top.
//   const c = await contractOf(hass);   { kind: "hourly" | "monthly" | "fixed" | "unknown" | null, price, fees, unit, unread }
//   const T = payable(T, c, currency);  adds T.pay (hour → what a kWh costs) and T.how to the price per hour of day.js
//   cheapestLeft(hass, sensor, c)       the cheapest hour that remains today, only for a contract by the hour. The screensaver and the electricity view both ask here.
// Somebody has written the numbers: price and fees per kWh in the currency itself, never in öre. An administrator saves them for the whole home.
import { read } from "../ha-storage.js";
import { priceHours } from "./price-list.js";

export const KEY = "sg_electricity_contract", KINDS = ["hourly", "monthly", "fixed", "unknown"];
const KEEP = 60e3, WAIT = 10000, MOST = 1000;
const amount = (v) => (typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= MOST ? v : null);
export function normContract(v) {
  const x = v && typeof v === "object" ? v : {}, kind = KINDS.includes(x.kind) ? x.kind : null;
  return { kind, price: kind === "monthly" || kind === "fixed" ? amount(x.price) : null, fees: kind && kind !== "unknown" ? amount(x.fees) : null, unit: typeof x.unit === "string" && x.unit ? x.unit.slice(0, 8) : null };
}
/** A number as somebody writes it: 0,85 or 0.85. null when it is no amount. */
export const typed = (s) => { const v = String(s ?? "").trim().replace(/\s/g, "").replace("−", "-").replace(",", "."); return /^-?(\d+\.?\d*|\.\d+)$/.test(v) ? amount(Number(v)) : null; };

const KEPT = new WeakMap(), NONE = normContract(null), of = (h) => h.connection || h;
/** The contract of the home. Without a storage it is not chosen; unread: there is one, but it did not answer, and then nothing is counted from a guess. */
export function contractOf(h, now = Date.now()) {
  if (!h || !h.callWS || h.mqtt) return Promise.resolve(NONE);
  const c = of(h); let x = KEPT.get(c); if (!x) KEPT.set(c, (x = { at: -Infinity, v: null, going: null, turn: 0 }));
  if (x.going) return x.going; if (x.v && now - x.at < KEEP) return Promise.resolve(x.v);
  let timer; const turn = x.turn;
  x.going = Promise.race([Promise.resolve().then(() => read(h, KEY)), new Promise((_, no) => { timer = setTimeout(() => no(new Error("timeout")), WAIT); })])
    .then((v) => normContract(v), (e) => (x.v && !x.v.unread ? x.v : e && /^(unknown_command|not_found)$/.test(e.code) ? NONE : { ...NONE, unread: true }))
    .then((v) => { clearTimeout(timer); x.going = null; if (turn !== x.turn) return x.v; x.at = now; return (x.v = v); });
  return x.going;
}
/** The same without waiting, for something that is drawn again and again. null until it is known. */
export function contractNow(h) { contractOf(h); const x = h && KEPT.get(of(h)); return (x && x.v) || null; }
/** Saves for the whole home and is known here at once. Throws when Home Assistant says no.
 *  Only what differs from the contract known here is changed, so that another screen's new fees stay when this one saves a new price. */
export async function saveContract(h, v) {
  const mine = normContract(v), known = (KEPT.get(of(h)) || {}).v, base = known && !known.unread ? known : null, L = await import(new URL("../../datasource.js" + new URL(import.meta.url).search, import.meta.url).href); let n = mine;
  await L.readAndWrite(L.haSource(() => h), KEY, (was) => {
    const now = normContract(was); n = mine;
    if (base && now.kind) n = normContract(Object.fromEntries(Object.keys(mine).map((k) => [k, mine[k] === base[k] ? now[k] : mine[k]])));
    return { write: { ver: 1, ...n } };
  });
  const x = KEPT.get(of(h)) || { going: null, turn: 0 }; x.turn++; x.v = n; x.at = Date.now(); KEPT.set(of(h), x); return n;
}

/** What the contract still needs before anything can be counted: "price", "fees" or null. unit: the currency of the price sensor. */
export function lacks(c, unit) {
  if (!c || !c.kind || c.kind === "unknown") return null;
  if (c.kind !== "hourly" && c.price == null) return "price"; if (c.fees == null) return "fees";
  return c.kind === "hourly" && unit && c.unit && c.unit !== unit ? "fees" : null;   // fees in one currency are never added to a price in another
}
/** T: { map, unit } from day.js. pay: what is paid per kWh in each hour, has() and get() as a Map.
 *  how: "contract" (price and fees), "needs" (a contract is chosen, a number is missing), "spot" (no contract chosen: the price of the sensor), "unread". */
export function payable(T, c, currency) {
  if (c && c.unread) return { ...T, pay: new Map(), how: "unread" };
  if (!c || !c.kind || c.kind === "unknown") return { ...T, pay: T.map, how: "spot" };
  const flat = c.kind !== "hourly", unit = flat ? c.unit || currency || null : T.unit;
  if (flat) { const v = lacks(c) ? null : c.price + c.fees, all = { has: () => v != null, get: () => v ?? undefined, size: v == null ? 0 : 1 }; return { map: all, unit, pay: all, how: v == null ? "needs" : "contract", flat: true }; }   // the price of the exchange is not what this home pays: it is not shown
  if (lacks(c, unit)) return { ...T, pay: new Map(), how: "needs" };
  return { ...T, pay: new Map([...T.map].map(([t, v]) => [t, v + c.fees])), how: "contract" };
}

/** The cheapest hour of today that is not over: { t, to, v, now }, or null. Only with a contract by the hour is there anything to gain. */
export function cheapestLeft(h, s, c, now = Date.now()) {
  if (!c || c.kind !== "hourly") return null; const l = priceHours(h, s, "today", now); if (l.length < 12) return null;
  const q = l.filter((x) => x.to > now).sort((a, b) => a.v - b.v)[0]; return q ? { ...q, now: now >= q.t } : null;
}
