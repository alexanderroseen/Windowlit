import { DASHBOARD_ROWS, INSET, nextArrow } from "./row-layout.js";
// Electricity as a view of its own: the day hour by hour with the price for the same hours, the month against last month, and what uses the most now.
// Below it water and gas in the same way, when the Energy dashboard has them (system/meters.js, fetched with the page).
// The numbers come from electricityNow() in system/day.js. The 3D card's Energy shows the same markup (EnergyCurves), so the two never say different things.
//   usage and price are two drawings below each other, never two scales in one. What is worked out from the price is said to be "about".
//   Read without colour: today is filled, yesterday is a line across, the hour that is going on is striped, and a missing hour is a cross.
import { irrigation, litres, usualWater, valveAreas } from "./water-day.js";
import { flow, found, hoursOf, twoMonths, electricityNow, isUsing, priceUnit, usesNow } from "./system/day.js";
import { energyRows, readEnergy } from "./system/energy-view.js";
import { breakerHere, fuseOf, phasesNow } from "./system/phases.js";
import { boundParts, normSystem, okS, visible } from "./system/contract.js";
import { powerText, watt } from "./system/units.js";
import { cheapestLeft, payable, typed } from "./system/contract-price.js";
import { stripHtml, timeKey, timeWords } from "./time-strip.js";
import { listNote, priceHours, priceStops } from "./system/price-list.js";
import { saverError } from "./commands.js";
import { CheapMachines } from "./cheap-machines.js";
export { CheapMachines };
import { kronor } from "./lang-terms.js";
import { read } from "./ha-storage.js";
import { morph } from "./quick-morph.js";
import { icon } from "./icons.js";
import { esc } from "./text.js";
import { dateText, hhmm, listCard, loc, t, zoneOf } from "./lang.js";
import { hourIn, midnight, sameDay } from "./night-hours.js";
import { tim } from "./ui/kurva.js";

const REFRESH = 60e3, SAVED = 10 * 60e3, MOST = 5;

// The colours are the dashboard's (--d-…) or the 3D card's (--sg-…).
export const CSS = `
  .eln{--e-ink:var(--d-text,var(--sg-text,currentColor));--e-dim:var(--d-dim,var(--sg-text-2,currentColor));--e-line:var(--d-line,var(--sg-linje,#8886));--e-edge:var(--d-edge,var(--sg-kant,#888));--e-pick:var(--d-inset,var(--sg-yta-svag,#8882));--e-focus:var(--d-main,var(--sg-fokus,currentColor));color:var(--e-ink);font-variant-numeric:tabular-nums;container-type:inline-size}
  .eldygn{flex:1 1 100%;width:100%;min-width:0;box-sizing:border-box}.eldygn .man{margin-top:24px}   /* in the 3D card a row is a flexible box */
  .eln p{margin:0}.eln h2,.eln h3{margin:0;font-weight:600;line-height:1.3}.eln h2{font-size:1rem;color:var(--e-dim)}.eln h3{margin-top:16px;font-size:.9375rem}
  .eln .sum{display:flex;flex-wrap:wrap;align-items:baseline;gap:0 14px;margin:2px 0 4px}.eln .sum b{font-size:1.75rem;font-weight:600;line-height:1.2}.eln .sum span{font-size:1.125rem}
  .eln .dim,.eln .note{font-size:.9375rem;color:var(--e-dim)}.eln .note{margin-top:8px}
  .eln .plot{position:relative;margin-top:8px;outline-offset:4px;border-radius:6px;touch-action:pan-y;cursor:pointer}.eln .plot:focus-visible{outline:3px solid var(--e-focus)}
  .eln .draw{position:relative;height:150px;margin:10px 3.6rem 0 0}.eln .draw.pr{height:84px}.eln .plot h3{margin-top:14px}.eln .plot h3:first-child{margin-top:0}
  .eln .g{position:absolute;left:0;right:0;height:0;border-top:1px solid var(--e-line)}.eln .g.zero{border-color:var(--e-edge)}.eln .g span{position:absolute;left:100%;top:0;transform:translateY(-50%);padding-left:8px;font-size:.875rem;color:var(--e-dim);white-space:nowrap}
  .eln .cols{position:absolute;inset:0;display:flex}.eln .cols>i{flex:1 1 0;min-width:0;position:relative;font-style:normal}.eln .cols>i.on{background:var(--e-pick);box-shadow:inset 1px 0 var(--e-edge),inset -1px 0 var(--e-edge)}
  .eln .cols b{position:absolute;left:1px;right:1px;bottom:0;max-width:24px;margin:0 auto;border-radius:4px 4px 0 0;background:var(--e-ink)}.eln .cols b.part{background:repeating-linear-gradient(135deg,var(--e-ink) 0 2px,transparent 2px 5px);box-shadow:inset 0 0 0 1.5px var(--e-ink)}
  .eln .cols u{position:absolute;left:0;right:0;height:3px;margin-bottom:-1.5px;background:var(--e-dim);box-shadow:0 0 0 1px var(--d-card,var(--sg-yta-panel,transparent))}.eln .cols s{position:absolute;left:0;right:0;bottom:3px;text-align:center;text-decoration:none;font-size:.875rem;line-height:1;color:var(--e-dim)}
  .eln svg.st{position:absolute;inset:0;width:100%;height:100%;overflow:visible}.eln svg.st path{fill:none;stroke:var(--e-ink);stroke-width:2;vector-effect:non-scaling-stroke}
  .eln .now{position:absolute;top:0;bottom:0;width:0;border-left:2px dashed var(--e-edge)}
  .eln .daytrack{margin-right:3.6rem}.eln .hrs{position:relative;height:1.4em;margin:4px 3.6rem 0 0;font-size:.875rem;color:var(--e-dim)}.eln .hrs span{position:absolute;white-space:nowrap;transform:translateX(-50%)}.eln .hrs span:first-child{transform:none}.eln .hrs span:last-child{transform:translateX(-100%)}
  .eln .read{display:flex;flex-wrap:wrap;gap:0 12px;min-height:2.7em;align-content:flex-start;margin-top:8px}.eln .read b{font-weight:600}
  .eln .key{display:flex;flex-wrap:wrap;gap:4px 16px;margin:8px 0 0;padding:0;list-style:none;font-size:.9375rem;color:var(--e-dim)}.eln .key li{display:flex;align-items:center;gap:6px;border:0!important}.eln .key i{position:relative;width:14px;height:14px;flex:none;font-style:normal;text-align:center;line-height:14px}
  .eln .key .a{background:var(--e-ink);border-radius:3px 3px 0 0}.eln .key .p{background:repeating-linear-gradient(135deg,var(--e-ink) 0 2px,transparent 2px 5px);box-shadow:inset 0 0 0 1.5px var(--e-ink);border-radius:3px 3px 0 0}.eln .key .y::before{content:"";position:absolute;left:0;right:0;top:5.5px;height:3px;background:var(--e-dim)}
  .eln .cmp{display:grid;grid-template-columns:max-content minmax(0,1fr) max-content;align-items:center;gap:6px 10px;margin:6px 0 0}.eln .cmp dt{color:var(--e-dim);font-size:.9375rem}.eln .cmp dd{margin:0}.eln .cmp div{display:contents}
  .eln .cmp .br{height:18px}.eln .cmp .br i{display:block;box-sizing:border-box;height:100%;min-width:2px;border-radius:0 4px 4px 0;background:var(--e-ink)}.eln .cmp div+div .br i{background:transparent;border:2px solid var(--e-edge)}
  .eln details{margin-top:6px}.eln summary{min-height:44px;display:flex;align-items:center;cursor:pointer;color:var(--e-dim)}.eln summary:focus-visible,.eln .scroll:focus-visible{outline:3px solid var(--e-focus);outline-offset:2px;border-radius:6px}
  .eln .scroll{overflow-x:auto}.eln table{border-collapse:collapse;width:100%}.eln th,.eln td{padding:6px 12px 6px 0;text-align:right;font-weight:400;border-top:1px solid var(--e-line);white-space:nowrap}.eln th:first-child{text-align:left}.eln thead th{border:0;color:var(--e-dim);font-size:.9375rem}.eln tr[aria-current] th,.eln tr[aria-current] td{font-weight:600}
  .eln .answer{margin-top:4px;font-size:1.125rem}.eln .answer+.evf{margin-top:8px}.eln .ev+.ev{margin-top:12px;padding-top:4px;border-top:1px solid var(--e-line)}.eln .evf{display:grid;gap:12px;justify-items:start}.eln .evf .pick{display:flex;flex-wrap:wrap;gap:8px}.eln .evf .btn.chip{display:inline-flex;align-items:center;gap:6px;min-width:44px;min-height:44px;margin:0}.eln .evf .btn .sg-i{width:18px;height:18px}.eln .evf .btn[aria-pressed=true]{border-color:currentColor;box-shadow:inset 0 0 0 1px currentColor;font-weight:600}
  .eln .evf label{display:grid;gap:4px;width:100%;max-width:22rem}.eln .evf label span{font-size:.9375rem;color:var(--e-dim)}.eln .evf input{box-sizing:border-box;width:100%;min-height:44px;padding:0 12px;border:1px solid var(--e-edge);border-radius:12px;background:transparent;color:inherit;font:inherit;color-scheme:inherit}.eln .evf input:focus-visible{outline:3px solid var(--e-focus);outline-offset:2px}.eln .evf input[aria-invalid=true]{border-width:2px}.eln .evf [role=alert]:empty{display:none}
  .eln .cmp.fas div .br{border-radius:0 4px 4px 0;background:var(--e-pick)}.eln .cmp.fas div .br i{background:var(--e-ink);border:0;max-width:100%}.eln .warn{display:flex;align-items:center;gap:8px;margin:4px 0;font-weight:500}.eln .warn .sg-i{flex:none;color:var(--d-alert,currentColor)}
  @container (max-width:19rem){.eln .hrs span:nth-child(even){display:none}.eln .cmp{grid-template-columns:minmax(0,1fr) max-content}.eln .cmp .br{grid-column:1/-1;grid-row:auto;order:0}.eln .cmp div{display:grid;grid-column:1/-1;grid-template-columns:minmax(0,1fr) max-content;gap:2px 10px;margin-bottom:6px}}
  @media (forced-colors:active){.eln .cols b,.eln .cmp .br i,.eln .key .a{background:CanvasText;forced-color-adjust:none}}
`;
export const PAGE_CSS = DASHBOARD_ROWS + `
  .mer .all[hidden],.mer .elv[hidden]{display:none}.mer .elv .top{align-items:center;gap:4px 12px;margin-bottom:12px}.mer .elv .top h1{flex:1;min-width:min-content}.mer .elv .top p{flex:1 0 100%;margin-left:4px}.mer .elv .top p:empty{display:none}
  .mer .elv .cols2{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(0,1fr);gap:16px;align-items:start}.mer .elv .side{display:grid;gap:16px}.mer .elv .card{padding:16px ${INSET}}.mer .elv h2{margin:0;color:var(--d-dim)}.mer .elv ul.use{padding:0;margin-top:4px}
  .mer .elv .cols2.one{grid-template-columns:minmax(0,1fr)}
  .narrow .mer .elv .cols2{grid-template-columns:minmax(0,1fr)}.mer .elv .own{margin-top:12px;padding-top:12px;border-top:1px solid var(--d-line)}.mer .elv .btn{margin-top:12px}
`;

// --- words and numbers ---------------------------------------------------------------------------------------------------
const digits = (v) => (Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : 2), num = (h, v, d = digits(v), min = 0) => v.toLocaleString(loc(h), { maximumFractionDigits: d, minimumFractionDigits: min }).replace("-", "−");
const about = (h, on, v) => (on ? t(h, "about {v}", { v }) : v), up = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const kwh = (h, v) => num(h, v) + "\u00a0kWh";
/** An amount in the unit of the meter. A thousand litres and more are told in cubic metres; like: the largest of the numbers that stand beside each other, so that they share a unit. */
export const amount = (h, v, unit = "kWh", like = v) => (unit === "L" && Math.abs(like) >= 1000 ? num(h, v / 1000) + "\u00a0m³" : num(h, v) + (unit ? "\u00a0" + unit : ""));
const CENTS = new Map();   // how many decimals a currency has: none in yen
const cents = (unit) => { if (!CENTS.has(unit)) { let n = 2; try { n = new Intl.NumberFormat("en", { style: "currency", currency: unit }).resolvedOptions().maximumFractionDigits; } catch (e) { /* no currency */ } CENTS.set(unit, n); } return CENTS.get(unit); };
/** An amount in the currency of the price. exact: a price per kWh, which has decimals in every currency. */
export function money(h, v, unit, exact = false) {
  const d = Math.abs(v) >= 10 ? 0 : exact ? 2 : Math.min(2, cents(unit));   // it is worked out: ören say nothing in a larger amount
  if (/^[A-Z]{3}$/.test(unit || "")) { try { return v.toLocaleString(loc(h), { style: "currency", currency: unit, maximumFractionDigits: d, minimumFractionDigits: d }).replace("-", "−"); } catch (e) { /* three capitals that are no currency */ } }
  return num(h, v, d, d) + "\u00a0" + (unit || "");
}
/** The price per kWh. Swedish, Norwegian and Danish prices below two kronor are said in öre, as in the price curve in the 3D view. */
export function priceFmt(h, l, unit) {
  const kr = /^[A-Z]{3}$/.test(unit || "") && kronor(unit), small = kr && Math.max(...l.map(Math.abs), 0) < 2;
  return (v) => (small ? `${num(h, v * 100, 0)}\u00a0${kr.minor}/kWh` : money(h, v, unit, true) + "/kWh");
}
const nice = (v) => { if (!(v > 0)) return 1; const p = 10 ** Math.floor(Math.log10(v)); return [1, 2, 3, 4, 5, 6, 8, 10].map((k) => k * p).find((k) => k >= v * 0.999); };
const clockOf = (x) => hourIn(x), month = (h, at, o) => dateText(h, at, { month: "long", ...o }), date = (h, at) => dateText(h, at, { day: "numeric", month: "long" });
export const span = (h, x) => `${hhmm(h, x.t)}–${hhmm(h, x.to)}`;
/** Yesterday's hour at the same clock time, also when one of the days has 23 or 25 hours. */
function before(d, x) { const same = (l) => l.filter((y) => clockOf(y.t) === clockOf(x.t)), l = same(d.yesterday || []), i = same(d.hours).findIndex((y) => y.t === x.t); return l[i] || null; }

/** The day as it is shown. In the first minutes of an hour nothing is counted yet, and the data says null. A meter that had values just before is not missing one: it is 0 so far.
 *  Without this the whole day said "no value" just after midnight. Home Assistant counts every five minutes and an answer is kept for five, so it can take ten. */
export function begun(d) {
  const i = d.index, x = d.hours[i]; if (d.state !== "ok" || !x || x.v != null || d.now - x.t >= 600e3) return d;
  const near = [...d.yesterday, ...d.hours.slice(0, i)].filter((y) => y.t >= x.t - 3 * 3600e3), zero = (f) => f(x) ?? (near.some((y) => f(y) != null) ? 0 : null); if (zero((y) => y.v) == null) return d;
  const parts = x.parts && Object.fromEntries(Object.keys(x.parts).map((r) => [r, zero((y) => y.parts && y.parts[r])])), bought = zero((y) => y.bought), cost = x.cost ?? (x.pay != null && bought === 0 ? 0 : null);
  return { ...d, hours: d.hours.map((y, j) => (j === i ? { ...y, v: 0, parts, bought, cost } : y)), total: d.total ?? 0, cost: d.cost ?? cost };
}

/** One hour in words: for the line below the drawing, and for a screen reader. */
export function hourWords(h, d, i) {
  const x = d.hours[i]; if (!x) return [];
  const y = before(d, x), P = priceFmt(h, d.hours.map((q) => q.price).filter((v) => v != null), d.costUnit), later = d.now < x.t, out = [span(h, x)];
  if (d.state === "ok") out.push(later ? t(h, "has not been yet") : x.v == null ? t(h, "no value") : about(h, d.estimated, amount(h, x.v, d.unit)) + (x.partial ? " " + t(h, "so far") : ""));
  if (x.price != null) out.push(P(x.price)); if (x.cost != null) out.push(t(h, "about {v}", { v: money(h, x.cost, d.costUnit) }));
  if (y && y.v != null) out.push(t(h, "yesterday {v}", { v: about(h, d.estimated, amount(h, y.v, d.unit)) }));
  return out;
}

// --- the drawings --------------------------------------------------------------------------------------------------------
export const axis = (d) => { const n = d.hours.length, at = (i) => ((i / n) * 100).toFixed(2); return [0, 6, 12, 18].map((c) => d.hours.findIndex((x) => clockOf(x.t) === c)).filter((i) => i >= 0).map((i) => `<span style="left:${at(i)}%">${tim(d.hours[i].t)}</span>`).join("") + (n ? `<span style="left:100%">${tim(d.hours[n - 1].to, true)}</span>` : ""); };
export const lines = (l) => l.map(([y, s, zero]) => `<div class="g${zero ? " zero" : ""}" style="top:${y.toFixed(2)}%">${s ? `<span>${esc(s)}</span>` : ""}</div>`).join("");
export const nowLine = (d) => (d.index >= 0 ? `<div class="now" style="left:${(((d.index + Math.min(1, (d.now - d.hours[d.index].t) / 3600e3)) / d.hours.length) * 100).toFixed(2)}%"></div>` : "");
function usageDraw(h, d, at) {
  const ys = d.hours.map((x) => before(d, x)), top = nice(Math.max(0, ...d.hours.map((x) => x.v || 0), ...ys.map((y) => (y && y.v) || 0))), pc = (v) => ((v / top) * 100).toFixed(2);
  const cols = d.hours.map((x, i) => `<i class="${i === at ? "on" : ""}">${x.v != null ? `<b class="${x.partial ? "part" : ""}" style="height:${x.v > 0 ? Math.max(1, pc(x.v)) : 0}%"></b>` : x.to <= d.now ? "<s>×</s>" : ""}${ys[i] && ys[i].v != null ? `<u style="bottom:${pc(ys[i].v)}%"></u>` : ""}</i>`).join("");
  return `<div class="draw">${lines([[0, amount(h, top, d.unit, 0)], [50, num(h, top / 2)], [100, "0", true]])}<div class="cols">${cols}</div></div>`;
}
function priceDraw(h, d, at) {
  const vs = d.hours.map((x) => x.price).filter((v) => v != null), P = priceFmt(h, vs, d.costUnit), hi = nice(Math.max(0, ...vs)), low = Math.min(0, ...vs), lo = low < 0 ? -nice(-low) : 0, n = d.hours.length, y = (v) => ((hi - v) / (hi - lo)) * 100;
  let path = "", was = null; d.hours.forEach((x, i) => { if (x.price == null) { was = null; return; } const k = y(x.price).toFixed(2); path += `${was == null ? "M" : "L"}${i} ${k}L${i + 1} ${k}`; was = x.price; });
  const short = (v) => P(v).replace("/kWh", "");
  return `<div class="draw pr">${lines([[0, short(hi)], [y(0), "0", true], ...(lo < 0 ? [[100, -lo / (hi - lo) > 0.25 ? short(lo) : ""]] : [])])}<div class="cols">${d.hours.map((x, i) => `<i class="${i === at ? "on" : ""}"></i>`).join("")}</div>${nowLine(d)}<svg class="st" aria-hidden="true" viewBox="0 0 ${n} 100" preserveAspectRatio="none" focusable="false"><path d="${path}"/></svg></div>`;
}
/** Both drawings above one row of hours. One stop for the keyboard: the arrows go from hour to hour. */
function plotHtml(h, d, at, prices, name = "Electricity hour by hour", of = "", sensor = null, stop = null) {
  const use = d.state === "ok", cost = prices && !d.flat && d.hours.some((x) => x.price != null);   // one price all day needs no drawing
  if (!use && !cost) return "";
  const missing = d.hours.some((x) => x.v == null && x.to <= d.now), key = [["a", t(h, "Today")], ["y", t(h, "Yesterday")], ["p", t(h, "The hour that is going on")]];
  const q = prices && !d.flat && priceStops(h, sensor, "today", d.now);
  const per = q?.size ? 4 : 1, hour = d.hours[at], words = hourWords(h, d, at);
  const pos = per === 1 ? at : Math.min(d.hours.length * per - 1, stop ?? (at * per + Math.max(0, Math.min(3, Math.floor((d.now - hour.t) / 900000)))));
  const instant = hour.t + pos % per * 900000;
  const { clock, phase } = timeWords(h, instant, null, d.hours.length > 24);
  if (per === 4) words.unshift(clock + " · " + (q.has(instant) ? priceFmt(h, [...q.values()], d.costUnit)(q.get(instant) * (priceUnit(h, sensor)?.by ?? 1)) : t(h, "no value")));
  if (phase) words.push(phase);
  if (instant <= d.now && d.now < instant + 3600000 / per) words.push(t(h, "now"));
  return `<div class="plot" data-of="${esc(of)}" data-per="${per}">${use ? `<h3 aria-hidden="true">${esc(t(h, d.gridOnly ? "Bought per hour" : "Used per hour"))}</h3>${usageDraw(h, d, at)}` : ""}${cost ? `<h3 aria-hidden="true">${esc(t(h, "Price per hour"))}</h3>${priceDraw(h, d, at)}` : ""}<div class="hrs" aria-hidden="true">${axis(d)}</div>${stripHtml(h, esc(t(h, use ? name : "Electricity price hour by hour")), d.hours.length * per - 1, pos, esc(words.join(", ")), d.hours[0].t, d.hours.at(-1).to, [], 1, true)}</div>
    <p class="read" aria-hidden="true">${words.map((s, i) => (i ? `<span>${esc(s)}</span>` : `<b>${esc(s)}</b>`)).join("")}</p>
    ${use ? `<ul class="key">${key.map(([c, s]) => `<li><i class="${c}" aria-hidden="true"></i>${esc(s)}</li>`).join("")}${missing ? `<li><i aria-hidden="true">×</i>${esc(t(h, "The value is missing"))}</li>` : ""}</ul>` : ""}`;
}
function tableHtml(h, d, open, name = "Electricity hour by hour", of = "") {
  const use = d.state === "ok", cost = d.hours.some((x) => x.price != null), P = priceFmt(h, d.hours.map((x) => x.price).filter((v) => v != null), d.costUnit), cell = (v, f) => `<td>${v == null ? `<span aria-label="${esc(t(h, "no value"))}">–</span>` : esc(f(v))}</td>`, K = (v) => about(h, d.estimated, amount(h, v, d.unit));
  return `<details data-fold="table" data-of="${esc(of)}"${open ? " open" : ""}><summary>${esc(t(h, "Show as table"))}</summary><div class="scroll" role="region" tabindex="0" aria-label="${esc(t(h, name))}"><table><thead><tr><th scope="col">${esc(t(h, "Hour"))}</th>${use ? `<th scope="col">${esc(t(h, "Today"))}</th><th scope="col">${esc(t(h, "Yesterday"))}</th>` : ""}${cost ? `<th scope="col">${esc(t(h, "Price"))}</th>${use ? `<th scope="col">${esc(t(h, "Cost, about"))}</th>` : ""}` : ""}</tr></thead><tbody>${d.hours.map((x) => { const y = before(d, x);
    return `<tr${x.partial ? ' aria-current="time"' : ""}><th scope="row">${esc(span(h, x))}</th>${use ? cell(x.v, K) + cell(y && y.v, K) : ""}${cost ? cell(x.price, P) + (use ? cell(x.cost, (v) => money(h, v, d.costUnit)) : "") : ""}</tr>`; }).join("")}</tbody></table></div></details>`;
}

// --- the day and the month -----------------------------------------------------------------------------------------------
/** What is missing, and what to do about it. */
function lacks(h, x) {
  const s = x.day.state; if (s === "ok") return "";
  const [a, b] = s === "empty" ? (x.unread ? ["The Energy dashboard could not be read.", "Try again in a while."] : ["No electricity meter found in Home Assistant.", "Add the meter to the Energy dashboard in Home Assistant and the card finds it."])
    : s === "nodata" ? ["The electricity meter has no history yet.", "The first hour is shown when it has passed."] : s === "unsupported" ? ["The history needs Home Assistant.", ""] : ["The history could not be fetched.", "Try again in a while."];
  return `<p><b>${esc(t(h, a))}</b></p>${b ? `<p class="dim">${esc(t(h, b))}</p>` : ""}${s === "error" || x.unread ? `<button type="button" class="btn chip" data-again>${esc(t(h, "Try again"))}</button>` : ""}`;
}
/** More or less than before, in words: { text } where three per cent either way is "about the same". */
export function verdict(h, c, f, words) {
  const by = c.now - c.last, part = c.last > 0 ? by / c.last : null; if (Math.abs(by) < 0.005 || (part != null && Math.abs(part) < 0.03)) return t(h, words[2]);
  const s = t(h, words[by > 0 ? 0 : 1], { v: f(Math.abs(by)) }); return part == null || part > 9.99 ? s : `${s} (${num(h, Math.abs(part) * 100, 0)}\u00a0%)`;
}
/** Why some of it cannot be told in kronor, and how the rest was worked out. */
function costNote(h, x) {
  const d = x.day; if (d.how === "unread") return t(h, "The electricity contract could not be read, so the cost is not worked out."); if (d.how === "needs") return t(h, "The price or the fees of the electricity contract are not written in, so the cost is not shown."); if (!d.costUnit) return t(h, "No electricity price per kWh was found, so the cost is not shown.");
  if (d.state !== "ok") return ""; if (d.cost == null) return t(h, "What was bought is not measured by itself, so the cost is not shown.");
  return t(h, d.how === "contract" ? "The cost is what was bought each hour times the price and the fees of the electricity contract." : "The cost is what was bought each hour times the price of that hour. Fees that are not in the price are not counted.") + (d.unpriced ? " " + t(h, d.unpriced === 1 ? "The price is missing for 1 hour." : "The price is missing for {n} hours.", { n: d.unpriced }) : "");
}
/** The cheapest hour that remains today, for a contract by the hour: the same hour as the screensaver says. */
function cheapest(h, x) { const c = x.price ? cheapestLeft(h, h.states[x.price], x.contract, x.day.now) : null; return c ? `<p class="dim">${esc(c.now ? t(h, "The cheapest hour left today is now.") : t(h, "Cheapest hour left today: {k}", { k: span(h, c) }))}</p>` : ""; }
/** Today against yesterday to the same clock time, in words. */
function sinceYesterday(h, d, K) {
  if (d.index === 0 && d.yesterday.some((x) => x.v != null)) return "";   // the first hour of the day: there is no whole hour to compare yet
  const s = d.soFar, until = d.index > 0 ? hhmm(h, d.hours[d.index].t) : ""; if (!s) return t(h, "There is nothing from yesterday to compare with.");
  return `${t(h, "Until {k}: {a} today, {b} yesterday.", { k: until, a: K(s.today), b: K(s.yesterday) })} ${verdict(h, { now: s.today, last: s.yesterday }, (v) => amount(h, v, d.unit), ["{v} more", "{v} less", "About the same"])}.`;
}
const sinceLine = (h, d, K) => { const s = sinceYesterday(h, d, K); return s && `<p class="dim">${esc(s)}</p>`; };
const FROM = [["sunEnergy", "Solar panels"], ["gridOut", "Sold electricity"], ["batteryOut", "Out of the home battery"], ["batteryIn", "Into the home battery"]];
/** What the sun and the battery did today, from the same hours as the drawing. "" without them. A gap in the hours is told below, as for the rest. */
function partsLine(h, d) {
  return FROM.map(([role, name]) => { const l = d.hours.map((x) => x.parts && x.parts[role]).filter((v) => v != null); return l.length ? t(h, "{a}: {b}", { a: t(h, name), b: kwh(h, l.reduce((a, v) => a + v, 0)) }) : ""; }).filter(Boolean).join(" · ");
}
export function dayHtml(h, x, { at = null, open = false, prices = true } = {}) {
  x = { ...x, day: begun(x.day) };
  const per = prices && !x.day.flat && priceStops(h, h.states?.[x.price], "today", x.day.now).size ? 4 : 1; const d = x.day, i = at == null ? Math.max(0, d.index) : Math.min(Math.floor(at / per), d.hours.length - 1), K = (v) => about(h, d.estimated, kwh(h, v)), notes = [], parts = d.state === "ok" ? partsLine(h, d) : "";
  if (d.state === "ok") {
    if (d.stale) notes.push(t(h, "The latest values could not be fetched. This is what was known before.")); if (d.missing) notes.push(t(h, d.missing === 1 ? "1 hour today has no value." : "{n} hours today have no value.", { n: d.missing }));
    if (d.gridOnly) notes.push(t(h, "What the solar panels or the battery give is not measured in kWh, so only bought electricity is shown.")); if (d.estimated) notes.push(t(h, "Worked out from the power, since no meter in kWh was found."));
    if (x.from === "guess") notes.push(t(h, "The meter was found by its name. Check that it is right in the settings of the 3D view."));
  }
  const cost = costNote(h, x), list = x.price ? listNote(h, h.states[x.price]) : ""; if (cost) notes.push(cost); if (list) notes.push(list);
  return `<h2>${esc(t(h, d.gridOnly ? "Bought today" : "Today"))}</h2>${d.state === "ok" ? `<p class="sum"><b>${esc(d.total == null ? t(h, "no value") : up(K(d.total)))}</b>${d.cost != null ? `<span>${esc(t(h, "about {v}", { v: money(h, d.cost, d.costUnit) }))}</span>` : ""}</p>
    ${sinceLine(h, d, K)}${parts ? `<p class="dim">${esc(parts)}</p>` : ""}` : lacks(h, x)}
    ${plotHtml(h, d, i, prices, undefined, "", h.states?.[x.price], at)}${cheapest(h, x)}${d.hours.length ? tableHtml(h, d, open) : ""}${notes.map((n) => `<p class="note">${esc(n)}</p>`).join("")}`;
}
const OF = { water: { name: "Water", today: "Water today", hours: "Water hour by hour", none: "The water meter has no history yet.", silent: "The water meter is not responding." }, gas: { name: "Gas", today: "Gas today", hours: "Gas hour by hour", none: "The gas meter has no history yet.", silent: "The gas meter is not responding." } };
/** Since when a meter has been silent: the time today, else the day. */
const sinceWhen = (h, at) => { const d = Date.parse(at || ""); return Number.isFinite(d) ? " " + t(h, "since {k}", { k: sameDay(d, Date.now(), zoneOf(h)) ? hhmm(h, d) : date(h, d) }) : ""; };
// Use the existing Energy dashboard sources and cached hourly changes. Never infer a meter by name.
async function waterReference(h,meters,now) {
  const water=meters.filter(m=>m.role==="water");
  if(water.length!==1) return;
  const m=water[0],d=m.day,z=zoneOf(h);
  if(d.state!=="ok"||d.stale||m.silent.length||!["gal","L"].includes(d.unit)) return;
  const ids=(await found(h,now))?.parts?.find(p=>p.role==="water")?.itemList;
  if(!ids?.length) return;
  const history=await twoMonths(h,ids,["change"],{volume:d.unit},now,z);
  if(history.error||history.stale) return;
  const prior=Array.from({length:14},(_,i)=>hoursOf(now,-i-1,z));
  const values=flow("water",ids,history,prior.flat(),now,z);
  let index=0;
  m.usual=usualWater(d.hours,prior.map(day=>day.map(hour=>({...hour,v:values[index++]}))),d.unit,now);
}

export function irrigationHtml(h,now,plan) {
  const zones=irrigation(h.states,now,valveAreas(plan));
  if(!zones.length) return "";
  const rows=zones.map(q=>{
    const parts=[t(h,q.running?"Running":q.closed?"Closed":"Valve status unknown")];
    if(q.pause) parts.push(t(h,"Rain pause"));
    if(q.elapsed!=null) parts.push(t(h,"Calculated time running: {n} min",{n:Math.floor(q.elapsed/60)}));
    if(q.running) parts.push(q.remaining==null?t(h,"Time left unknown"):t(h,q.estimated?"Estimated time left: {n} min":"Time left: {n} min",{n:Math.ceil(q.remaining/60)}));
    if(q.guessed) parts.push(t(h,"Zone guessed from the name"));
    return `<li><b>${esc(q.name)}</b> · ${esc(parts.join(" · "))}</li>`;
  });
  return `<section class="card eln"><h2>${esc(t(h,"Irrigation"))}</h2><ul style="overflow-wrap:anywhere">${rows.join("")}</ul></section>`;
}

/** Water or gas today, drawn as the electricity. m: from metersNow() */
export function meterDayHtml(h, m, { at = null, open = false } = {}) {
  const d = begun(m.day), w = OF[m.role], i = at == null ? Math.max(0, d.index) : Math.min(at, d.hours.length - 1), K = (v) => amount(h, v, d.unit), notes = [];
  const silent = m.silent.length ? t(h, w.silent).replace(/\.$/, "") + sinceWhen(h, m.silent.map((x) => x.since).filter(Boolean).sort()[0]) + ". " + t(h, "Hours without a value are not counted.") : "";
  if (d.state !== "ok") { const [a, b] = d.state === "nodata" ? [w.none, "The first hour is shown when it has passed."] : ["The history could not be fetched.", "Try again in a while."]; return `<h2>${esc(t(h, w.today))}</h2><p><b>${esc(t(h, a))}</b></p><p class="dim">${esc(silent || t(h, b))}</p>`; }
  if (m.role==="water") {
    const total=litres(m.day.total,d.unit);
    if(total!==null && (d.unit!=="L" || total>=1000)) notes.push(t(h,"Calculated volume: {n} L",{n:num(h,total)}));
    if(m.usual) notes.push(t(h,"Calculated through the last full hour: {a} L today, usually {b} L (median of {n} days).",{a:num(h,m.usual.current),b:num(h,m.usual.usual),n:m.usual.days}));
  }
  if (silent) notes.push(silent); if (d.stale) notes.push(t(h, "The latest values could not be fetched. This is what was known before."));
  if (d.missing) notes.push(t(h, d.missing === 1 ? "1 hour today has no value." : "{n} hours today have no value.", { n: d.missing })); if (d.cost != null || (m.month && m.month.cost)) notes.push(t(h, "The cost is counted by Home Assistant from the price in the Energy dashboard."));
  return `<h2>${esc(t(h, w.today))}</h2><p class="sum"><b>${esc(d.total == null ? t(h, "no value") : K(d.total))}</b>${d.cost != null ? `<span>${esc(t(h, "about {v}", { v: money(h, d.cost, d.costUnit) }))}</span>` : ""}</p>${sinceLine(h, d, K)}
    ${plotHtml(h, d, i, false, w.hours, m.key)}${tableHtml(h, d, open, w.hours, m.key)}${notes.map((n) => `<p class="note">${esc(n)}</p>`).join("")}`;
}
/** x: { day, month }, and role for water and gas. */
export function monthHtml(h, x) {
  const m = x.month, name = month(h, m.start), used = m.used || m.kwh, K = (v, like) => about(h, m.estimated, amount(h, v, m.unit, like)), M = (v) => t(h, "about {v}", { v: money(h, v, m.costUnit) }), so = t(h, "{m} so far", { m: name }), head = `<h2>${esc(x.role ? t(h, "{a}: {b}", { a: t(h, OF[x.role].name), b: so }) : up(so))}</h2>`;
  if (m.state !== "ok") return x.day.state === "ok" || m.state === "error" ? `${head}<p class="dim">${esc(t(h, m.state === "error" ? "The history of the month could not be fetched." : "There is no history for the month yet."))}</p>` : "";
  const c = m.compare, both = c.used || c.kwh, notes = [], bars = (z, f) => { const top = Math.max(z.now, z.last, 1e-9), row = (at, v) => `<div><dt>${esc(`${z.from === z.to ? z.from : z.from + "–" + z.to} ${month(h, at, { month: "short" })}`)}</dt><dd class="br" aria-hidden="true"><i style="width:${Math.max(0, (v / top) * 100).toFixed(1)}%"></i></dd><dd>${esc(f(v, top))}</dd></div>`; return `<dl class="cmp">${row(m.start, z.now)}${row(m.lastStart, z.last)}</dl>`; };
  const part = (title, z, f, words) => (z ? `<h3>${esc(title)}</h3><p>${esc(up(verdict(h, z, f, words)))}</p>${bars(z, f)}` : "");
  const k = both || c.cost;
  if (!k) notes.push(t(h, "There is nothing from last month to compare with yet."));
  else {
    if (k.hour < 24) notes.push(t(h, "Both months are counted up to day {d} at {k}.", { d: k.to, k: hhmm(h, midnight(m.now, 0, zoneOf(h), k.hour)) }));
    if (m.short) notes.push(t(h, "{m} had only {n} days. Only the days that both months have are compared.", { m: up(month(h, m.lastStart)), n: m.lastDays }));
    if (k.from > 1) notes.push(t(h, "The comparison starts on day {d}. Before that one of the months has no history.", { d: k.from }));
    if (k.left) notes.push(t(h, k.left === 1 ? "1 hour is missing in one of the months and is left out of both." : "{n} hours are missing in one of the months and are left out of both.", { n: k.left }));
    if (c.cost && both && c.cost.from > both.from) notes.push(t(h, "The cost is compared from day {d}: the price has no history before that.", { d: c.cost.from }));
    else if (c.cost && c.cost.left > k.left) notes.push(t(h, "The price is missing for some hours. They are left out of both months.")); else if (!c.cost && m.cost && !x.role) notes.push(t(h, "The price has no history from last month, so the cost cannot be compared."));
  }
  const l = m.last, was = l.used || l.kwh, wholeLast = was && !was.since && !was.missing ? `<p class="note">${esc(up(t(h, "{m} in all: {v}", { m: month(h, m.lastStart), v: K(was.sum) + (l.cost && !l.cost.since && !l.cost.missing ? ", " + M(l.cost.sum) : "") })))}</p>` : "";
  const since = (z) => (z && z.since ? ` <small class="dim">${esc(t(h, "since {k}", { k: date(h, z.since) }))}</small>` : "");
  return `${head}<p class="sum">${used ? `<b>${esc(up(K(used.sum)))}</b>${since(used)}` : `<b>${esc(t(h, "no value"))}</b>`}${m.cost ? `<span>${esc(M(m.cost.sum))}${m.cost.since && !(used && used.since === m.cost.since) ? since(m.cost) : ""}</span>` : ""}</p>${used && used.missing ? `<p class="dim">${esc(t(h, used.missing === 1 ? "1 hour has no value and is not counted." : "{n} hours have no value and are not counted.", { n: used.missing }))}</p>` : ""}
    ${part(t(h, "Against last month"), both, K, ["{v} more than last month", "{v} less than last month", "About as much as last month"])}${part(t(h, "Cost"), c.cost, M, ["{v} dearer than last month", "{v} cheaper than last month", "About the same cost as last month"])}${notes.map((n) => `<p class="note">${esc(n)}</p>`).join("")}${wholeLast}`;
}
/** One line for a folded view: the day and the month in numbers. */
export function shortWords(h, x) {
  const d = begun(x.day), m = x.month, one = (name, est, sum, cost, unit) => t(h, "{a}: {b}", { a: name, b: about(h, est, kwh(h, sum)) + (cost != null ? ", " + t(h, "about {v}", { v: money(h, cost, unit) }) : "") });
  return [d.state === "ok" && d.total != null ? one(t(h, "Today"), d.estimated, d.total, d.cost, d.costUnit) : "", m.state === "ok" && m.kwh ? one(up(month(h, m.start)), m.estimated, m.kwh.sum, m.cost && m.cost.sum, m.costUnit) : ""].filter(Boolean).join(" · ");
}

/** A finger, a mouse and the keys choose an hour in a drawing. The drawing says whose hours it shows (data-of). on: { count(of), at(of), pick(of, hour) } */
export function wirePlot(el, on) {
  const plot = (e) => { const p = e.target.closest && e.target.closest(".plot"); return p && el.contains(p) ? p : null; };
  const hit = (e) => { const p = plot(e); if (!p || e.target.closest(".daytrack")) return; const of = p.dataset.of || "", r = p.querySelector(".draw").getBoundingClientRect(); if (r.width) on.pick(of, Math.floor(((e.clientX - r.left) / r.width) * on.count(of))); };
  el.addEventListener("input", e => {
    const p = plot(e);
    if (p && e.target.classList.contains("daystrip")) on.pick(p.dataset.of || "", Number(e.target.value));
  });
  el.addEventListener("pointerdown", hit); el.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse" || e.buttons) hit(e); });
  el.addEventListener("keydown", (e) => {
    const p = plot(e), of = p && (p.dataset.of || ""), n = p ? on.count(of) : 0;
    if (!n || e.altKey || e.ctrlKey || e.metaKey) return;
    const to = timeKey(e.key, on.at(of), n - 1, 1, Number(p.dataset.per || 6));
    if (to == null) return; e.preventDefault(); e.stopPropagation(); on.pick(of, to);
  });
}
/** The answer, the chosen hour and the open table, for the one that draws. more: the other drawings beside it, key → { hours, index, at, open }. */
export class EnergyCurves {
  constructor(redraw) { this.redraw = redraw; this.at = null; this.open = false; this.more = {}; this.x = null; this.asked = 0; }
  /** Asks again after a minute, and at once when what it asks about is another. o: { saved, power } */
  ask(h, o = {}, force = false) {
    const now = Date.now(), key = JSON.stringify([o.power || null, o.saved || null]); if (!force && this.key === key && (this.asking || now - this.asked < REFRESH)) return;
    const turn = (this.turn = (this.turn || 0) + 1); this.key = key; this.asked = now; this.asking = true;
    electricityNow(h, { ...o, now }).then((x) => { if (turn !== this.turn) return; const was = this.x; if (was && was.day.hours.length !== x.day.hours.length) this.at = null; this.per = !x.day.flat && priceStops(h, h.states?.[x.price], "today", x.day.now).size ? 4 : 1; this.x = x; }, (e) => { console.error("windowlit: electricity", e); if (turn === this.turn) this.x ||= { from: null, b: null, day: { state: "error", hours: [], yesterday: [], index: -1, now }, month: { state: "error", start: now, lastStart: now, now } }; })
      .then(() => { if (turn === this.turn) { this.asking = false; this.redraw(); } });
  }
  day(h, o) { this.factor = o?.prices === false ? 1 : this.per || 1; return dayHtml(h, this.x, { at: this.at, open: this.open, ...o }); }
  _of(of) { return of ? this.more[of] : this.x && { hours: this.x.day.hours, index: this.x.day.index, at: this.at }; }
  _at(o) { return o.at == null ? Math.max(0, o.index) : o.at; }
  pick(i, of = "") { const o = this._of(of), n = o ? o.hours.length * (of ? 1 : this.factor || 1) : 0; if (!n) return; const k = Math.max(0, Math.min(n - 1, i)); if (k === o.at) return; if (of) o.at = k; else this.at = k; this.redraw(); }
  wire(el) {
    wirePlot(el, { count: (of) => { const o = this._of(of); return o ? o.hours.length * (of ? 1 : this.factor || 1) : 0; }, at: (of) => Number(el.querySelector(`.plot[data-of="${of}"] input`)?.getAttribute("aria-valuenow") ?? this._at(this._of(of))), pick: (of, i) => this.pick(i, of) });
    el.addEventListener("toggle", (e) => { const d = e.target.dataset; if (!d || d.fold !== "table") return; if (d.of) { if (this.more[d.of]) this.more[d.of].open = e.target.open; } else this.open = e.target.open; }, true);
  }
}

// --- when to charge the car ----------------------------------------------------------------------------------------------
// Advice only: there is no button, automation or action here that starts or stops the charging. Shown for a contract by the hour in a home with a charger, in the dashboard and in the 3D card alike.
/** Every hour that has a price: what is paid with the contract, else (paid: false) the price without the fees, which still says which hours are cheapest. */
export function pricesFor(h, x, now = Date.now()) {
  const s = x.price && h.states[x.price], u = s ? priceUnit(h, s) : null, map = new Map(); if (!u) return { prices: [], unit: null, paid: false };
  for (const y of x.day.yesterday || []) if (y.price != null) map.set(y.t, y.price);   // the hours before midnight, for a night that has begun
  for (const day of ["today", "tomorrow"]) for (const p of priceHours(h, s, day, now)) map.set(p.t, p.v * u.by);
  const T = payable({ map, unit: u.unit }, x.contract, (h.config || {}).currency), paid = T.how === "contract"; return { prices: [...(paid ? T.pay : map)].map(([from, v]) => ({ t: from, to: from + 3600e3, v })), unit: u.unit, paid };
}
/** The advice in words: the sentence first, then what there is to say about it. p: from planCharge() */
export function chargeWords(h, p, c, { unit = null, paid = true, boss = true } = {}) {
  const at = (x, end) => (new Date(x).getMinutes() ? hhmm(h, x) : tim(x, end)), hours = (from, to) => `${from <= p.now ? t(h, "now") : at(from)}–${at(to, true)}`, by = p.end ? at(p.end) : "", M = p.cost == null ? "" : t(h, "about {v}", { v: money(h, p.cost, unit) }), n = (v) => num(h, v, 1);
  const over = p.over ? [t(h, "Some of the hours cost more than your highest price. That the car is ready comes first.")] : [];
  const free = p.from && p.cost == null ? [t(h, paid ? "Enter the power of the charger to see what it costs." : "Enter the fees per kWh to see what it costs.")] : [];
  if (!paid && c && c.max != null) free.push(t(h, "Your highest price counts when the fees are written in."));
  if (p.state === "ask") return p.what === "level" ? [t(h, "The car does not say how full it is. Choose hours or kWh instead.")] : [t(h, "Choose when the car is to be ready and how much it needs. Then the cheapest hours are shown here."), ...(boss ? [] : [t(h, "Only an administrator can change this.")])];
  if (p.state === "none") return [t(h, "There is no price per hour to go by.")];
  if (p.state === "away") return [t(h, "The car is away. The cheapest hours are shown when it is home.")];
  if (p.state === "full") return [t(h, "The car has {n} % and does not need to be charged.", { n: num(h, p.level, 0) })];
  if (p.state === "short") return [p.reach != null ? t(h, "There is not time to reach {n} % by {k}. Charging from now gives about {m} %.", { n: num(h, c.level, 0), k: by, m: num(h, p.reach, 0) }) : t(h, "There is time for {n} of the {m} hours before {k}. If the car has been charged already, nothing is needed.", { n: n(Math.floor(p.time / 360e3) / 10), m: n(p.ms / 3600e3), k: by }), ...(M ? [up(M) + "."] : []), ...over];
  if (p.state === "wait") return [t(h, p.missing === "tomorrow" ? "Tomorrow's prices have not come yet. They usually come in the early afternoon." : "The price is missing for some of the hours before {k}.", { k: by }), t(h, "Start by {a} at the latest to be ready by {k}.", { a: hhmm(h, p.latest), k: by }), ...(p.from ? [t(h, M ? "Of the hours that have a price, {a} is cheapest, {v}." : "Of the hours that have a price, {a} is cheapest.", { a: hours(p.from, p.to), v: M }), ...over, ...free] : [])];
  return [t(h, M ? "Cheapest {a}, {v}. Ready by {k}." : "Cheapest {a}. Ready by {k}.", { a: p.going ? `${at(p.from)}–${at(p.to, true)}` : hours(p.from, p.to), v: M, k: by }), ...(p.going ? [t(h, "Those hours have begun.")] : []), ...over, ...free];
}
const EV_FIELDS = { battery: "Size of the battery, kWh", level: "Lowest level, %", hours: "How many hours", kwh: "How many kWh", power: "Power of the charger, kW", max: "Highest price, {a} per kWh with VAT and fees. May be left empty" };
const EV_MODES = { level: "To a level", hours: "Hours", kwh: "kWh" }, fieldsOf = (mode) => (mode === "level" ? ["battery", "level", "power", "max"] : mode ? [mode, "power", "max"] : []);
const DEAR = new Set(["SEK", "NOK", "DKK", "EUR", "GBP", "USD", "CHF"]);   // nobody means 20 of these for a kWh: then it was written in öre or cents
/** The chargers with their advice, and the choices that an administrator makes. Both cards have one. on: { hass(), redraw(), said(text) } */
export class ChargePart {
  constructor(on) { this.on = on; this.drafts = {}; this.open = {}; this.error = {}; this.busy = null; }
  /** x: from electricityNow(). uses: from usesNow(). card: the 3D card, which knows what is placed in the drawing. "" when there is nothing to say. */
  html(h, x, uses, { card = null, lost = 0, now = Date.now() } = {}) {
    this.list = []; this.x = x; if (!x || !x.contract || x.contract.kind !== "hourly") return "";
    if (!this.F) { this.load ||= Promise.all([import("./system/ev-find.js"), import("./system/ev-plan.js")]).then(([F, P]) => { this.F = F; this.P = P; this.on.redraw(); }, (e) => { this.load = null; console.error("windowlit: the advice for the car could not be loaded", e); }); return ""; }
    const { F, P } = this, items = (this.items = card ? F.placed(card) : []); let l = F.chargersOf(h, uses, items); const kept = F.choicesNow(h, () => this.on.redraw(), now); if (!kept.v && !kept.unread) return "";   // the answer has not come: nobody is asked to choose what is chosen
    if (kept.v) l = F.chargersOf(h, uses, items, Object.keys(kept.v)); if (!l.length) return "";
    const cars = F.carsToAsk(h, items), rates = pricesFor(h, x, now), boss = !!(h.user || {}).is_admin; this.list = l;
    return `<h2>${esc(t(h, "Charge the car"))}</h2>${kept.v ? l.map((q, i) => {
      const c = kept.v[q.key] || null, car = c && c.mode === "level" ? cars.find((y) => y.device === c.car) : cars.length === 1 && l.length === 1 && !(q.w >= P.CHARGES_FROM) ? cars[0] : null;
      const some = rates.prices.some((y) => y.to > now), p = { now, ...(c && c.by && !some ? { state: "none" } : P.planCharge(c, { prices: rates.prices, now, wall: (at, days, hour, min) => midnight(at, days, zoneOf(h), hour, min), level: car && c && c.mode === "level" ? car.level : null, away: !!(car && car.away), w: q.w, paid: rates.paid })) }, [first, ...more] = chargeWords(h, p, c, { ...rates, boss });
      return `<div class="ev" data-ev="${esc(q.key)}">${l.length > 1 ? `<h3>${esc(q.nameLabel)}</h3>` : ""}<p class="answer">${esc(first)}</p>${more.map((s) => `<p class="dim">${esc(s)}</p>`).join("")}${boss ? this.form(h, q, i, c, cars, rates.unit, lost) : ""}</div>`;
    }).join("") : `<p class="dim">${esc(t(h, "What is chosen for the charging could not be read. Try again in a while."))}</p>`}`;
  }
  /** What stands in the fields: what is being written, else what is saved. */
  values(h, c, cars) {
    const w = (v) => (v == null ? "" : v.toLocaleString(loc(h), { maximumFractionDigits: 5, useGrouping: false }).replace("-", "−")), x = c || {};
    return { by: x.by || "", mode: x.mode || null, car: x.car || (cars.length === 1 ? cars[0].device : null), ...Object.fromEntries(Object.keys(EV_FIELDS).map((k) => [k, w(x[k])])) };
  }
  form(h, q, i, c, cars, unit, lost) {
    const draft = this.drafts[q.key], d = draft || this.values(h, c, cars), er = this.error[q.key], bad = (f) => (er && er.field === f ? ` aria-invalid="true" aria-describedby="ev${i}-err"` : ""), busy = this.busy === q.key;
    const pick = (name, list, attr, on) => `<div class="pick" role="group" aria-label="${esc(t(h, name))}">${list.map(([k, s]) => `<button type="button" class="btn chip" data-${attr}="${esc(k)}" aria-pressed="${k === on}">${k === on ? icon("tick") : ""}${esc(s)}</button>`).join("")}</div>`;
    const modes = Object.entries(EV_MODES).filter(([k]) => k !== "level" || cars.length || d.mode === "level").map(([k, s]) => [k, t(h, s)]);
    return `<details data-fold="ev"${this.open[q.key] ? " open" : ""}><summary>${esc(t(h, "Settings for the charging"))}</summary><div class="evf">
      <label><span>${esc(t(h, "Ready by"))}</span><input type="time" data-evf="by" value="${esc(d.by)}"${bad("by")}></label>
      <p class="dim">${esc(t(h, "How much is to be charged"))}</p>${pick("How much is to be charged", modes, "evmode", d.mode)}${d.mode === "level" && cars.length > 1 ? `<p class="dim">${esc(t(h, "Car"))}</p>${pick("Car", cars.map((y) => [y.device, y.nameLabel]), "evcar", d.car)}` : ""}
      ${fieldsOf(d.mode).map((f) => `<label><span>${esc(t(h, EV_FIELDS[f], { a: unit || (h.config || {}).currency || "" }))}</span><input type="text" inputmode="decimal" autocomplete="off" data-evf="${f}" value="${esc(d[f])}"${bad(f)}></label>`).join("")}
      <p id="ev${i}-err" role="alert">${er ? esc(t(h, er.text, er.v)) : ""}</p>${draft ? `<button type="button" class="btn chip main" data-evsave${busy || lost ? ' aria-disabled="true"' : ""}${busy ? ' aria-busy="true"' : ""}>${esc(t(h, "Save"))}</button>` : ""}
      <p class="note">${esc(t(h, "This is only advice. Windowlit never starts or stops the charging."))}</p></div></details>`;
  }
  /** The field follows what is written, as the markup only holds what it began with. */
  after(el) { for (const i of el.querySelectorAll("input[data-evf]")) { const v = i.getAttribute("value") || ""; if (i.value !== v) i.value = v; } }
  wire(el) {
    const keyOf = (e) => { const b = e.target.closest && e.target.closest("[data-ev]"); return b ? b.dataset.ev : null; };
    const start = (key) => { const h = this.on.hass(); return (this.drafts[key] ||= this.values(h, (this.F.choicesNow(h).v || {})[key], this.F.carsToAsk(h, this.items))); };
    el.addEventListener("toggle", (e) => { if ((e.target.dataset || {}).fold === "ev") this.open[keyOf(e)] = e.target.open; }, true);
    el.addEventListener("input", (e) => { const f = (e.target.dataset || {}).evf, key = f && keyOf(e); if (!key) return; const fresh = !this.drafts[key] || this.error[key]; start(key)[f] = e.target.value; if (fresh) { delete this.error[key]; this.on.redraw(); } });
    el.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.target.dataset || {}).evf) { e.preventDefault(); this.save(el, keyOf(e)); } });
    el.addEventListener("click", (e) => {
      const b = e.target.closest && e.target.closest("button"), d = b && b.dataset, key = b && keyOf(e); if (!key || !(d.evmode || d.evcar || d.evsave !== undefined)) return;
      e.stopPropagation(); if (d.evsave !== undefined) { if (b.getAttribute("aria-disabled") !== "true") this.save(el, key); return; }
      if (d.evmode) start(key).mode = d.evmode; else start(key).car = d.evcar; delete this.error[key]; this.on.redraw();
    });
  }
  async save(el, key) {
    const d = this.drafts[key], h = this.on.hass(), P = this.P; if (!d || this.busy || !(h.user || {}).is_admin) return;
    const box = () => [...el.querySelectorAll("[data-ev]")].find((x) => x.dataset.ev === key), stop = (field, text, v) => { this.error[key] = { field, text, v }; this.on.redraw(); const i = box() && box().querySelector(`[data-evf="${field}"]`); if (i) i.focus(); };
    if (!P.isClock(d.by)) return stop("by", "Enter when the car is to be ready."); if (!d.mode) return stop("", "Choose how much is to be charged."); if (d.mode === "level" && !d.car) return stop("", "Choose which car.");
    const unit = pricesFor(h, this.x).unit || (h.config || {}).currency || null, n = { by: d.by, mode: d.mode, car: d.mode === "level" ? d.car : null, unit };
    for (const f of fieldsOf(d.mode)) {
      const s = String(d[f]).trim(), v = typed(s), [lo, hi] = P.RANGE[f] || []; if (!s && (f === "max" || (f === "power" && d.mode === "hours"))) continue;
      if (f === "max" ? v == null : v == null || v < lo || v > hi) return f === "max" ? stop(f, "Enter a number, for example 0.85.") : stop(f, "Enter a number between {a} and {b}.", { a: num(h, lo, 1), b: num(h, hi, 1) });
      if (f === "max" && DEAR.has(unit) && Math.abs(v) > 20) return stop(f, "That is very much for a kWh. Enter it in {a}, not in hundredths.", { a: unit }); n[f] = v;
    }
    this.busy = key; delete this.error[key]; this.on.redraw();
    try { await this.F.saveChoice(h, key, n); delete this.drafts[key]; this.on.said(t(h, "Saved")); } catch (e) { console.warn("windowlit: the choices for the car", e); this.error[key] = { field: "", text: saverError(e) }; }
    this.busy = null; this.on.redraw(); if (!this.drafts[key]) { const s = box() && box().querySelector("summary"); if (s && s.focus) s.focus({ preventScroll: true }); }
  }
}

// --- the page in the dashboard -------------------------------------------------------------------------------------------
const total = (h, b, power) => { const v = b && readEnergy(h, b), w = v ? v.house.w ?? v.grid.w : null; return { w: w == null && power && h.states[power] ? watt(h.states[power]) : w, gridOnly: !!(v && v.house.w == null && v.grid.w != null) }; };
export function usesHtml(h, b, power, lost = 0) {
  const all = usesNow(h, b, { total: power }), on = all.filter(isUsing), house = total(h, b, power), share = (x) => (house.w > 0 && !house.gridOnly && x.w <= house.w ? t(h, "{n} % of the house", { n: Math.round((x.w / house.w) * 100) }) : "");
  const say = !all.length ? t(h, "No appliance measures its power.") : !on.length ? t(h, "No measured appliance uses more than 5 W.") : "";
  return `<h2>${esc(t(h, "Uses the most right now"))}</h2>${house.w != null ? `<p class="sum"><b>${esc(powerText(Math.abs(house.w)))}</b><span class="dim">${esc(t(h, house.w < 0 ? "sold to the grid" : house.gridOnly ? "bought from the grid" : "in the whole home"))}</span></p>` : ""}${energyRows(h, readEnergy(h, b), { power: powerText, number: (v, d) => num(h, v, d) }).filter((x) => /^(sun|battery)$/.test(x.key) || (x.key === "grid" && !house.gridOnly)).map((x) => `<p class="dim">${esc(x.text)}</p>`).join("")}${say ? `<p class="dim">${esc(say)}</p>` : `<ul class="use">${on.slice(0, MOST).map((x) => `<li><button type="button" class="r" data-e="${esc(x.id)}"${lost ? ' aria-disabled="true"' : ""}><span class="n">${esc(x.nameLabel)}</span> <span class="v">${esc([powerText(x.w), share(x)].filter(Boolean).join(", "))}</span>${nextArrow()}</button></li>`).join("")}</ul>`}`;
}
/** The current in each phase, or in the one there is, against the main fuse. "" when the meter does not tell it. */
export function phasesHtml(h, b, power, fuse) {
  const p = (b && b.parts) || {}, v = phasesNow(h, [power, ...["total", "house", "gridIn"].flatMap((r) => (p[r] || []).map((x) => x.id))], fuse); if (!v) return "";
  const amp = (a) => num(h, a, 1) + "\u00a0A", pct = (x) => num(h, x, 0) + "\u00a0%", m = v.most, us = breakerHere(h), say = (us ? { near: "{p} is close to what the main breaker is made for", over: "{p} takes more than the main breaker is made for" } : { near: "{p} is close to what the main fuse is made for", over: "{p} takes more than the main fuse is made for" })[v.level];
  return `<section class="card eln"><h2>${esc(t(h, us ? (v.one ? "Current through the main breaker" : "Current per leg") : v.one ? "Current through the main fuse" : "Current per phase"))}</h2>${say ? `<p class="warn">${icon("warning")}<span>${esc(t(h, say, { p: m.name || t(h, "The whole home") }))}</span></p>` : ""}<dl class="cmp fas">${v.list.map((x) => `<div><dt>${esc(x.name || t(h, "The whole home"))}</dt>${fuse ? `<dd class="br" aria-hidden="true">${x.a === null ? "" : `<i style="width:${Math.min(100, x.share).toFixed(1)}%"></i>`}</dd>` : '<dd class="br" aria-hidden="true" style="background:none"></dd>'}<dd>${x.a === null ? esc(t(h, "not responding")) : esc(amp(x.a) + (fuse ? `, ${pct(x.share)}` : ""))}</dd></div>`).join("")}</dl><p class="note">${esc(fuse ? t(h, us ? "The main breaker is {a}." : "The main fuse is {a}.", { a: num(h, fuse) + "\u00a0A" }) : t(h, us ? "Choose the main breaker in the settings of the card to see how much is left." : "Choose the main fuse in the settings of the card to see how much is left."))}</p></section>`;
}
/** The home's own sensor for the month's cost, when the settings name one: it may count fees that the price does not have. */
function ownCost(h, e) {
  const s = e && h.states[e], v = s ? Number(s.state) : NaN; if (!s || s.state === "" || !Number.isFinite(v)) return "";
  return `<p class="own">${esc(t(h, "{a}: {b}", { a: s.attributes.friendly_name || e, b: money(h, v, s.attributes.unit_of_measurement) }))}<br><span class="dim">${esc(t(h, "The home's own sensor. It can count more than the price per kWh, such as grid fees."))}</span></p>`;
}
/** Hot water: what somebody has confirmed in the 3D view, else the water heaters of the home. null without any. */
function hotWater(h, saved) {
  const b = boundParts(h, normSystem(saved).modules.heat), p = (b && b.parts) || {}, mine = [...(p.hotWater || []), ...(p.hotWaterTemp || [])];
  if (b) return mine.length ? { parts: { hotWater: p.hotWater || [], hotWaterTemp: p.hotWaterTemp || [] }, sources: [] } : null;
  const l = Object.keys(h.states).filter((e) => e.startsWith("water_heater.") && visible((h.entities || {})[e])); return l.length ? { parts: { hotWater: l.map((e) => ({ e, id: e })) }, sources: [] } : null;
}
/** The view inside More, as Care is. The card closes it with Back. */
export class EnergyPage {
  constructor(card, el, done) { this.card = card; this.el = el; this.done = done; this.open = false; const redraw = () => { if (this.open) this.card.redraw(); }; this.curves = new EnergyCurves(redraw); this.curves.wire(el); this.car = new ChargePart({ hass: () => this.card.hass, redraw, said: (s) => this.card.say(s) }); this.car.wire(el); this.cheap = new CheapMachines({ hass: () => this.card.hass, redraw, said: (s) => this.card.say(s), rates: pricesFor }); this.cheap.wire(el); }
  // What each appliance has cost, in a file of its own that is fetched when the view is.
  costHtml(h, x, lost) {
    if (!this.cost) { this.costLoad ||= import("./energy-cost-view.js").then((m) => { const st = document.createElement("style"); st.textContent = m.CSS; this.el.parentElement.prepend(st); const redraw = () => { if (this.open) this.card.redraw(); }; this.cost = new m.CostPart(this.card, redraw, { money, kwh }); this.cost.saved = () => { this.curves.asked = 0; redraw(); }; this.cost.wire(this.el); redraw(); }, (e) => { this.costLoad = null; console.error("windowlit: the cost of the appliances could not be loaded", e); }); return ""; }
    this.cost.x = x; if (x && !lost) this.cost.ask(h, x); return `<section class="card eln kost">${this.cost.html(h, x, lost)}</section>`;
  }
  show() { this.open = true; this.curves.at = null; this.curves.asked = 0; this.metersAt = 0; for (const m of Object.values(this.curves.more)) m.at = null; }
  close() { if (!this.open) return; this.open = false; this.done(); }
  // Water and gas are asked for beside the electricity: that they are slow or fail never holds up the rest.
  askMeters(h) {
    const now = Date.now(); if (this.reads || now - (this.metersAt || 0) < REFRESH) return; this.reads = true; this.metersAt = now;
    import("./system/meters.js").then((m) => m.metersNow(h, { now })).then((l) => {
      waterReference(h,l,now).then(()=>{ if(this.open && this.meters===l && l.some(m=>m.usual)) this.card.redraw(); }).catch(()=>{ /* The comparison is optional. */ });
      const was = this.curves.more; this.meters = l; this.curves.more = Object.fromEntries(l.map((m) => { const o = was[m.key] || { at: null, open: false }, same = !o.hours || o.hours.length === m.day.hours.length; return [m.key, { hours: m.day.hours, index: m.day.index, at: same ? o.at : null, open: o.open }]; }));
    }, (e) => console.error("windowlit: water and gas", e)).then(() => { this.reads = false; if (this.open) this.card.redraw(); });
  }
  hotHtml(h, lost) {
    const b = hotWater(h, this.saved); if (!b) return ""; if (!this.heatLib) { this.heatLoad ||= import("./system/heat-view.js").then((m) => { this.heatLib = m; if (this.open) this.card.redraw(); }, () => { this.heatLoad = null; }); return ""; }
    const v = this.heatLib.readHeating(h, b), rows = this.heatLib.heatingRows(h, v, { power: powerText, number: (x, d) => num(h, x, d) }).filter((x) => x.key === "hotWater"); if (!rows.length) return "";
    return `<section class="card eln"><h2>${esc(t(h, "Hot water"))}</h2><ul class="use">${rows.map((x) => { const i = x.text.indexOf(": "), there = okS(h.states[x.id]); return `<li>${there ? `<button type="button" class="r" data-e="${esc(x.id)}"${lost ? ' aria-disabled="true"' : ""}>` : '<div class="r">'}<span class="n">${esc(x.text.slice(0, i))}</span> <span class="v">${esc(x.text.slice(i + 2))}</span>${there ? nextArrow() + "</button>" : "</div>"}</li>`; }).join("")}</ul></section>`;
  }
  again() { this.metersAt = 0; this.savedAt = 0; this.curves.asked = 0; this.curves.x = null; if (this.cost) this.cost.again(); this.card.redraw(); }
  // What an administrator has confirmed in the 3D view. Without an answer the Energy dashboard is asked.
  known(h) {
    const now = Date.now(); if (this.saved === undefined || now - (this.savedAt || 0) > SAVED) { if (!this.reading) { this.reading = true; this.savedAt = now; Promise.resolve().then(() => read(h, "sg_system")).then((v) => { this.saved = v || null; }, () => { this.saved ??= null; }).then(() => { this.reading = false; if (this.open) this.card.redraw(); }); } }
    return this.saved !== undefined;
  }
  draw(h, lost, now) {
    const c = this.card.config.energy || {}, one = (e) => (Array.isArray(e) ? one(e[0]) : typeof e === "string" ? e : (e && e.entity) || null), power = one(c.power);
    if (!lost && this.known(h)) this.curves.ask(h, { saved: this.saved, power });
    if (!lost) this.askMeters(h);
    const more = this.meters || [], title = more.length ? listCard(h, ["Electricity", ...new Set(more.map((m) => OF[m.role].name))].map((n, i) => (i && !/^de/.test(loc(h)) ? t(h, n).toLocaleLowerCase(loc(h)) : t(h, n))), 3) : t(h, "Electricity");
    const x = this.curves.x, told = lost ? t(h, "No connection. Last known {k}", { k: hhmm(h, lost) }) : "", wait = `<p class="dim" role="status">${esc(t(h, "Loading …"))}</p>`, m = x ? monthHtml(h, x) : "", car = x ? this.car.html(h, x, usesNow(h, x.b, { total: power }), { lost }) : "", waits = x ? this.cheap.html(h, x, { lost }) : "";
    // Without a meter the page begins with what is known: what is used right now, then that the meter is missing and the price.
    const uses = `<section class="card eln">${usesHtml(h, x && x.b, power, lost)}</section>`, today = `<section class="card eln">${x ? this.curves.day(h) : wait}</section>`;
    const known = !!x && x.day.state === "empty" && (total(h, x.b, power).w != null || usesNow(h, x.b, { total: power }).some(isUsing));
    const rest = `${known ? "" : uses}${x ? phasesHtml(h, x.b, power, fuseOf(this.card.config, h)) : ""}${car ? `<section class="card eln">${car}</section>` : ""}${waits ? `<section class="card eln">${waits}</section>` : ""}${lost ? "" : irrigationHtml(h,now,this.card._plan)}${this.costHtml(h, x, lost)}${this.saved === undefined ? "" : this.hotHtml(h, lost)}${m ? `<section class="card eln">${m}${ownCost(h, one(c.cost))}</section>` : ""}`;
    const html = `<div class="top"><button type="button" class="round fill" data-back aria-label="${esc(t(h, "Back"))}">${icon("returnTo")}</button><h1 id="mer-power">${esc(title)}</h1><p role="status">${esc(told)}</p></div><div class="cols2${rest || more.length ? "" : " one"}">${known ? `<div class="side">${uses}${today}</div>` : today}${rest || more.length ? `<div class="side">${rest}</div>` : ""}${more.map((q) => { const o = this.curves.more[q.key], mm = monthHtml(h, q); return `<section class="card eln" data-meter="${esc(q.key)}">${meterDayHtml(h, q, o)}</section>${mm ? `<div class="side"><section class="card eln">${mm}</section></div>` : "<div></div>"}`; }).join("")}</div>`;
    if (html !== this.html) { this.html = html; morph(this.el, html); if (this.cost) this.cost.after(this.el); this.car.after(this.el); this.cheap.after(this.el); }
  }
}
