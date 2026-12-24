// Electricity as a view of its own: the day hour by hour with the price for the same hours, the month against last month, and what uses the most now.
// The numbers come from electricityNow() in system/day.js. The 3D card's Energy shows the same markup (EnergyCurves), so the two never say different things.
//   usage and price are two drawings below each other, never two scales in one. What is worked out from the price is said to be "about".
//   Read without colour: today is filled, yesterday is a line across, the hour that is going on is striped, and a missing hour is a cross.
import { electricityNow, isUsing, usesNow } from "./system/day.js";
import { readEnergy } from "./system/energy-view.js";
import { powerText, watt } from "./system/units.js";
import { minorUnit } from "./lang-terms.js";
import { read } from "./ha-storage.js";
import { morph } from "./quick-morph.js";
import { icon } from "./icons.js";
import { esc } from "./text.js";
import { hhmm, loc, t } from "./lang.js";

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
  .eln .hrs{position:relative;height:1.4em;margin:4px 3.6rem 0 0;font-size:.875rem;color:var(--e-dim)}.eln .hrs span{position:absolute;transform:translateX(-50%)}.eln .hrs span:first-child{transform:none}.eln .hrs span:last-child{transform:translateX(-100%)}
  .eln .read{display:flex;flex-wrap:wrap;gap:0 12px;min-height:2.7em;align-content:flex-start;margin-top:8px}.eln .read b{font-weight:600}
  .eln .key{display:flex;flex-wrap:wrap;gap:4px 16px;margin:8px 0 0;padding:0;list-style:none;font-size:.9375rem;color:var(--e-dim)}.eln .key li{display:flex;align-items:center;gap:6px;border:0!important}.eln .key i{position:relative;width:14px;height:14px;flex:none;font-style:normal;text-align:center;line-height:14px}
  .eln .key .a{background:var(--e-ink);border-radius:3px 3px 0 0}.eln .key .p{background:repeating-linear-gradient(135deg,var(--e-ink) 0 2px,transparent 2px 5px);box-shadow:inset 0 0 0 1.5px var(--e-ink);border-radius:3px 3px 0 0}.eln .key .y::before{content:"";position:absolute;left:0;right:0;top:5.5px;height:3px;background:var(--e-dim)}
  .eln .cmp{display:grid;grid-template-columns:max-content minmax(0,1fr) max-content;align-items:center;gap:6px 10px;margin:6px 0 0}.eln .cmp dt{color:var(--e-dim);font-size:.9375rem}.eln .cmp dd{margin:0}.eln .cmp div{display:contents}
  .eln .cmp .br{height:18px}.eln .cmp .br i{display:block;box-sizing:border-box;height:100%;min-width:2px;border-radius:0 4px 4px 0;background:var(--e-ink)}.eln .cmp div+div .br i{background:transparent;border:2px solid var(--e-edge)}
  .eln details{margin-top:6px}.eln summary{min-height:44px;display:flex;align-items:center;cursor:pointer;color:var(--e-dim)}.eln summary::before{content:"";width:7px;height:7px;margin:0 10px 0 3px;border:solid currentColor;border-width:2px 2px 0 0;transform:rotate(45deg)}.eln[open]>summary::before,.eln details[open]>summary::before{transform:rotate(135deg)}.eln summary:focus-visible,.eln .scroll:focus-visible{outline:3px solid var(--e-focus);outline-offset:2px;border-radius:6px}
  .eln .scroll{overflow-x:auto}.eln table{border-collapse:collapse;width:100%}.eln th,.eln td{padding:6px 12px 6px 0;text-align:right;font-weight:400;border-top:1px solid var(--e-line);white-space:nowrap}.eln th:first-child{text-align:left}.eln thead th{border:0;color:var(--e-dim);font-size:.9375rem}.eln tr[aria-current] th,.eln tr[aria-current] td{font-weight:600}
  @container (max-width:19rem){.eln .hrs span:nth-child(even){display:none}.eln .cmp{grid-template-columns:minmax(0,1fr) max-content}.eln .cmp .br{grid-column:1/-1;grid-row:auto;order:0}.eln .cmp div{display:grid;grid-column:1/-1;grid-template-columns:minmax(0,1fr) max-content;gap:2px 10px;margin-bottom:6px}}
  @media (forced-colors:active){.eln .cols b,.eln .cmp .br i,.eln .key .a{background:CanvasText;forced-color-adjust:none}}
`;
export const PAGE_CSS = `
  .mer .all[hidden],.mer .elv[hidden]{display:none}.mer .elv .top{align-items:center;gap:4px 12px;margin-bottom:12px}.mer .elv .top h1{flex:1;min-width:min-content}.mer .elv .top p{flex:1 0 100%;margin-left:4px}.mer .elv .top p:empty{display:none}
  .mer .elv .cols2{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(0,1fr);gap:16px;align-items:start}.mer .elv .side{display:grid;gap:16px}.mer .elv .card{padding:16px 18px}.mer .elv h2{margin:0;color:var(--d-dim)}.mer .elv ul.use{padding:0;margin-top:4px}
  .narrow .mer .elv .cols2{grid-template-columns:minmax(0,1fr)}.mer .elv .own{margin-top:12px;padding-top:12px;border-top:1px solid var(--d-line)}.mer .elv .btn{margin-top:12px}
`;

// --- words and numbers ---------------------------------------------------------------------------------------------------
const digits = (v) => (Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : 2), num = (h, v, d = digits(v), min = 0) => v.toLocaleString(loc(h), { maximumFractionDigits: d, minimumFractionDigits: min }).replace("-", "−");
const about = (h, on, v) => (on ? t(h, "about {v}", { v }) : v), up = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const kwh = (h, v) => num(h, v) + "\u00a0kWh";
/** An amount in the currency of the price. */
export function money(h, v, unit) {
  const d = Math.abs(v) >= 10 ? 0 : 2;   // it is worked out: ören say nothing in a larger amount
  if (/^[A-Z]{3}$/.test(unit || "")) { try { return v.toLocaleString(loc(h), { style: "currency", currency: unit, maximumFractionDigits: d, minimumFractionDigits: d }).replace("-", "−"); } catch (e) { /* three capitals that are no currency */ } }
  return num(h, v, d, d) + "\u00a0" + (unit || "");
}
/** The price per kWh. Swedish prices below two kronor are said in öre, as in the price curve in the 3D view. */
export function priceFmt(h, l, unit) {
  const small = unit === "SEK" && Math.max(...l.map(Math.abs), 0) < 2;
  return (v) => (small ? `${num(h, v * 100, 0)}\u00a0${minorUnit}/kWh` : money(h, v, unit) + "/kWh");
}
const nice = (v) => { if (!(v > 0)) return 1; const p = 10 ** Math.floor(Math.log10(v)); return [1, 2, 3, 4, 5, 6, 8, 10].map((k) => k * p).find((k) => k >= v * 0.999); };
const clockOf = (x) => new Date(x).getHours(), month = (h, at, o) => new Date(at).toLocaleDateString(loc(h), { month: "long", ...o }), date = (h, at) => new Date(at).toLocaleDateString(loc(h), { day: "numeric", month: "long" });
const span = (h, x) => `${hhmm(h, x.t)}–${hhmm(h, x.to)}`;
/** Yesterday's hour at the same clock time, also when one of the days has 23 or 25 hours. */
function before(d, x) { const same = (l) => l.filter((y) => clockOf(y.t) === clockOf(x.t)), l = same(d.yesterday || []), i = same(d.hours).findIndex((y) => y.t === x.t); return l[i] || null; }

/** One hour in words: for the line below the drawing, and for a screen reader. */
export function hourWords(h, d, i) {
  const x = d.hours[i]; if (!x) return [];
  const y = before(d, x), P = priceFmt(h, d.hours.map((q) => q.price).filter((v) => v != null), d.costUnit), later = d.now < x.t, out = [span(h, x)];
  if (d.state === "ok") out.push(later ? t(h, "has not been yet") : x.v == null ? t(h, "no value") : about(h, d.estimated, kwh(h, x.v)) + (x.partial ? " " + t(h, "so far") : ""));
  if (x.price != null) out.push(P(x.price)); if (x.cost != null) out.push(t(h, "about {v}", { v: money(h, x.cost, d.costUnit) }));
  if (y && y.v != null) out.push(t(h, "yesterday {v}", { v: about(h, d.estimated, kwh(h, y.v)) }));
  return out;
}

// --- the drawings --------------------------------------------------------------------------------------------------------
const axis = (d) => { const n = d.hours.length, at = (i) => ((i / n) * 100).toFixed(2); return [0, 6, 12, 18].map((c) => d.hours.findIndex((x) => clockOf(x.t) === c)).filter((i) => i >= 0).map((i) => `<span style="left:${at(i)}%">${String(clockOf(d.hours[i].t)).padStart(2, "0")}</span>`).join("") + '<span style="left:100%">24</span>'; };
const lines = (l) => l.map(([y, s, zero]) => `<div class="g${zero ? " zero" : ""}" style="top:${y.toFixed(2)}%">${s ? `<span>${esc(s)}</span>` : ""}</div>`).join("");
const nowLine = (d) => (d.index >= 0 ? `<div class="now" style="left:${(((d.index + Math.min(1, (d.now - d.hours[d.index].t) / 3600e3)) / d.hours.length) * 100).toFixed(2)}%"></div>` : "");
function usageDraw(h, d, at) {
  const ys = d.hours.map((x) => before(d, x)), top = nice(Math.max(0, ...d.hours.map((x) => x.v || 0), ...ys.map((y) => (y && y.v) || 0))), pc = (v) => ((v / top) * 100).toFixed(2);
  const cols = d.hours.map((x, i) => `<i class="${i === at ? "on" : ""}">${x.v != null ? `<b class="${x.partial ? "part" : ""}" style="height:${x.v > 0 ? Math.max(1, pc(x.v)) : 0}%"></b>` : x.to <= d.now ? "<s>×</s>" : ""}${ys[i] && ys[i].v != null ? `<u style="bottom:${pc(ys[i].v)}%"></u>` : ""}</i>`).join("");
  return `<div class="draw">${lines([[0, num(h, top) + " kWh"], [50, num(h, top / 2)], [100, "0", true]])}<div class="cols">${cols}</div></div>`;
}
function priceDraw(h, d, at) {
  const vs = d.hours.map((x) => x.price).filter((v) => v != null), P = priceFmt(h, vs, d.costUnit), hi = nice(Math.max(0, ...vs)), low = Math.min(0, ...vs), lo = low < 0 ? -nice(-low) : 0, n = d.hours.length, y = (v) => ((hi - v) / (hi - lo)) * 100;
  let path = "", was = null; d.hours.forEach((x, i) => { if (x.price == null) { was = null; return; } const k = y(x.price).toFixed(2); path += `${was == null ? "M" : "L"}${i} ${k}L${i + 1} ${k}`; was = x.price; });
  const short = (v) => P(v).replace("/kWh", "");
  return `<div class="draw pr">${lines([[0, short(hi)], [y(0), "0", true], ...(lo < 0 ? [[100, -lo / (hi - lo) > 0.25 ? short(lo) : ""]] : [])])}<div class="cols">${d.hours.map((x, i) => `<i class="${i === at ? "on" : ""}"></i>`).join("")}</div>${nowLine(d)}<svg class="st" aria-hidden="true" viewBox="0 0 ${n} 100" preserveAspectRatio="none" focusable="false"><path d="${path}"/></svg></div>`;
}
/** Both drawings above one row of hours. One stop for the keyboard: the arrows go from hour to hour. */
function plotHtml(h, d, at, prices) {
  const use = d.state === "ok", cost = prices && d.hours.some((x) => x.price != null); if (!use && !cost) return "";
  const missing = d.hours.some((x) => x.v == null && x.to <= d.now), key = [["a", t(h, "Today")], ["y", t(h, "Yesterday")], ["p", t(h, "The hour that is going on")]];
  return `<div class="plot" role="slider" tabindex="0" aria-label="${esc(t(h, use ? "Electricity hour by hour" : "Electricity price hour by hour"))}" aria-valuemin="0" aria-valuemax="${d.hours.length - 1}" aria-valuenow="${at}" aria-valuetext="${esc(hourWords(h, d, at).join(", "))}">${use ? `<h3 aria-hidden="true">${esc(t(h, d.gridOnly ? "Bought per hour" : "Used per hour"))}</h3>${usageDraw(h, d, at)}` : ""}${cost ? `<h3 aria-hidden="true">${esc(t(h, "Price per hour"))}</h3>${priceDraw(h, d, at)}` : ""}<div class="hrs" aria-hidden="true">${axis(d)}</div></div>
    <p class="read" aria-hidden="true">${hourWords(h, d, at).map((s, i) => (i ? `<span>${esc(s)}</span>` : `<b>${esc(s)}</b>`)).join("")}</p>
    ${use ? `<ul class="key">${key.map(([c, s]) => `<li><i class="${c}" aria-hidden="true"></i>${esc(s)}</li>`).join("")}${missing ? `<li><i aria-hidden="true">×</i>${esc(t(h, "The value is missing"))}</li>` : ""}</ul>` : ""}`;
}
function tableHtml(h, d, open) {
  const use = d.state === "ok", cost = d.hours.some((x) => x.price != null), P = priceFmt(h, d.hours.map((x) => x.price).filter((v) => v != null), d.costUnit), cell = (v, f) => `<td>${v == null ? `<span aria-label="${esc(t(h, "no value"))}">–</span>` : esc(f(v))}</td>`, K = (v) => about(h, d.estimated, kwh(h, v));
  return `<details data-fold="table"${open ? " open" : ""}><summary>${esc(t(h, "Show as table"))}</summary><div class="scroll" role="region" tabindex="0" aria-label="${esc(t(h, "Electricity hour by hour"))}"><table><thead><tr><th scope="col">${esc(t(h, "Hour"))}</th>${use ? `<th scope="col">${esc(t(h, "Today"))}</th><th scope="col">${esc(t(h, "Yesterday"))}</th>` : ""}${cost ? `<th scope="col">${esc(t(h, "Price"))}</th>${use ? `<th scope="col">${esc(t(h, "Cost, about"))}</th>` : ""}` : ""}</tr></thead><tbody>${d.hours.map((x) => { const y = before(d, x);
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
  const d = x.day; if (!d.costUnit) return t(h, "No electricity price per kWh was found, so the cost is not shown.");
  if (d.state !== "ok") return ""; if (d.cost == null) return t(h, "What was bought is not measured by itself, so the cost is not shown.");
  return t(h, "The cost is what was bought each hour times the price of that hour. Fees that are not in the price are not counted.") + (d.unpriced ? " " + t(h, d.unpriced === 1 ? "The price is missing for 1 hour." : "The price is missing for {n} hours.", { n: d.unpriced }) : "");
}
export function dayHtml(h, x, { at = null, open = false, prices = true } = {}) {
  const d = x.day, i = at == null ? Math.max(0, d.index) : Math.min(at, d.hours.length - 1), K = (v) => about(h, d.estimated, kwh(h, v)), s = d.soFar, notes = [];
  if (d.state === "ok") {
    if (d.stale) notes.push(t(h, "The latest values could not be fetched. This is what was known before.")); if (d.missing) notes.push(t(h, d.missing === 1 ? "1 hour today has no value." : "{n} hours today have no value.", { n: d.missing }));
    if (d.gridOnly) notes.push(t(h, "What the solar panels or the battery give is not measured in kWh, so only bought electricity is shown.")); if (d.estimated) notes.push(t(h, "Worked out from the power, since no meter in kWh was found."));
    if (x.from === "guess") notes.push(t(h, "The meter was found by its name. Check that it is right in the settings of the 3D view."));
  }
  const cost = costNote(h, x); if (cost) notes.push(cost);
  const until = d.index > 0 ? hhmm(h, d.hours[d.index].t) : "";
  return `<h2>${esc(t(h, d.gridOnly ? "Bought today" : "Today"))}</h2>${d.state === "ok" ? `<p class="sum"><b>${esc(d.total == null ? t(h, "no value") : up(K(d.total)))}</b>${d.cost != null ? `<span>${esc(t(h, "about {v}", { v: money(h, d.cost, d.costUnit) }))}</span>` : ""}</p>
    <p class="dim">${esc(s ? `${t(h, "Until {k}: {a} today, {b} yesterday.", { k: until, a: K(s.today), b: K(s.yesterday) })} ${verdict(h, { now: s.today, last: s.yesterday }, (v) => kwh(h, v), ["{v} more", "{v} less", "About the same"])}.` : t(h, "There is nothing from yesterday to compare with."))}</p>` : lacks(h, x)}
    ${plotHtml(h, d, i, prices)}${d.hours.length ? tableHtml(h, d, open) : ""}${notes.map((n) => `<p class="note">${esc(n)}</p>`).join("")}`;
}
export function monthHtml(h, x) {
  const m = x.month, name = month(h, m.start), K = (v) => about(h, m.estimated, kwh(h, v)), M = (v) => t(h, "about {v}", { v: money(h, v, m.costUnit) }), head = `<h2>${esc(up(t(h, "{m} so far", { m: name })))}</h2>`;
  if (m.state !== "ok") return x.day.state === "ok" || m.state === "error" ? `${head}<p class="dim">${esc(t(h, m.state === "error" ? "The history of the month could not be fetched." : "There is no history for the month yet."))}</p>` : "";
  const c = m.compare, notes = [], bars = (z, f) => { const top = Math.max(z.now, z.last, 1e-9), row = (at, v) => `<div><dt>${esc(`${z.from === z.to ? z.from : z.from + "–" + z.to} ${month(h, at, { month: "short" })}`)}</dt><dd class="br" aria-hidden="true"><i style="width:${Math.max(0, (v / top) * 100).toFixed(1)}%"></i></dd><dd>${esc(f(v))}</dd></div>`; return `<dl class="cmp">${row(m.start, z.now)}${row(m.lastStart, z.last)}</dl>`; };
  const part = (title, z, f, words) => (z ? `<h3>${esc(title)}</h3><p>${esc(up(verdict(h, z, f, words)))}</p>${bars(z, f)}` : "");
  const k = c.kwh || c.cost;
  if (!k) notes.push(t(h, "There is nothing from last month to compare with yet."));
  else {
    if (k.hour < 24) notes.push(t(h, "Both months are counted up to day {d} at {k}.", { d: k.to, k: hhmm(h, new Date(m.now).setHours(k.hour, 0, 0, 0)) }));
    if (m.short) notes.push(t(h, "{m} had only {n} days. Only the days that both months have are compared.", { m: up(month(h, m.lastStart)), n: m.lastDays }));
    if (k.from > 1) notes.push(t(h, "The comparison starts on day {d}. Before that one of the months has no history.", { d: k.from }));
    if (k.left) notes.push(t(h, k.left === 1 ? "1 hour is missing in one of the months and is left out of both." : "{n} hours are missing in one of the months and are left out of both.", { n: k.left }));
    if (c.cost && c.kwh && c.cost.from > c.kwh.from) notes.push(t(h, "The cost is compared from day {d}: the price has no history before that.", { d: c.cost.from }));
    else if (c.cost && c.cost.left > k.left) notes.push(t(h, "The price is missing for some hours. They are left out of both months.")); else if (!c.cost && m.cost) notes.push(t(h, "The price has no history from last month, so the cost cannot be compared."));
  }
  const l = m.last, wholeLast = l.kwh && !l.kwh.since && !l.kwh.missing ? `<p class="note">${esc(up(t(h, "{m} in all: {v}", { m: month(h, m.lastStart), v: K(l.kwh.sum) + (l.cost && !l.cost.since && !l.cost.missing ? ", " + M(l.cost.sum) : "") })))}</p>` : "";
  const since = (z) => (z && z.since ? ` <small class="dim">${esc(t(h, "since {k}", { k: date(h, z.since) }))}</small>` : "");
  return `${head}<p class="sum">${m.kwh ? `<b>${esc(up(K(m.kwh.sum)))}</b>${since(m.kwh)}` : `<b>${esc(t(h, "no value"))}</b>`}${m.cost ? `<span>${esc(M(m.cost.sum))}${m.cost.since && !(m.kwh && m.kwh.since === m.cost.since) ? since(m.cost) : ""}</span>` : ""}</p>${m.kwh && m.kwh.missing ? `<p class="dim">${esc(t(h, m.kwh.missing === 1 ? "1 hour has no value and is not counted." : "{n} hours have no value and are not counted.", { n: m.kwh.missing }))}</p>` : ""}
    ${part(t(h, "Against last month"), c.kwh, K, ["{v} more than last month", "{v} less than last month", "About as much as last month"])}${part(t(h, "Cost"), c.cost, M, ["{v} dearer than last month", "{v} cheaper than last month", "About the same cost as last month"])}${notes.map((n) => `<p class="note">${esc(n)}</p>`).join("")}${wholeLast}`;
}
/** One line for a folded view: the day and the month in numbers. */
export function shortWords(h, x) {
  const d = x.day, m = x.month, one = (name, est, sum, cost, unit) => t(h, "{a}: {b}", { a: name, b: about(h, est, kwh(h, sum)) + (cost != null ? ", " + t(h, "about {v}", { v: money(h, cost, unit) }) : "") });
  return [d.state === "ok" && d.total != null ? one(t(h, "Today"), d.estimated, d.total, d.cost, d.costUnit) : "", m.state === "ok" && m.kwh ? one(up(month(h, m.start)), m.estimated, m.kwh.sum, m.cost && m.cost.sum, m.costUnit) : ""].filter(Boolean).join(" · ");
}

/** The answer, the chosen hour and the open table, for the one that draws. */
export class EnergyCurves {
  constructor(redraw) { this.redraw = redraw; this.at = null; this.open = false; this.x = null; this.asked = 0; }
  /** Asks again after a minute, and at once when what it asks about is another. o: { saved, power } */
  ask(h, o = {}, force = false) {
    const now = Date.now(), key = JSON.stringify([o.power || null, o.saved || null]); if (!force && this.key === key && (this.asking || now - this.asked < REFRESH)) return;
    const turn = (this.turn = (this.turn || 0) + 1); this.key = key; this.asked = now; this.asking = true;
    electricityNow(h, { ...o, now }).then((x) => { if (turn !== this.turn) return; const was = this.x; if (was && was.day.hours.length !== x.day.hours.length) this.at = null; this.x = x; }, (e) => { console.error("windowlit: electricity", e); if (turn === this.turn) this.x ||= { from: null, b: null, day: { state: "error", hours: [], yesterday: [], index: -1, now }, month: { state: "error", start: now, lastStart: now, now } }; })
      .then(() => { if (turn === this.turn) { this.asking = false; this.redraw(); } });
  }
  day(h, o) { return dayHtml(h, this.x, { at: this.at, open: this.open, ...o }); }
  pick(i) { const n = this.x ? this.x.day.hours.length : 0; if (!n) return; const k = Math.max(0, Math.min(n - 1, i)); if (k === this.at) return; this.at = k; this.redraw(); }
  /** A finger, a mouse and the keys choose an hour. */
  wire(el) {
    const hit = (e) => { const p = e.target.closest && e.target.closest(".plot"); if (!p || !el.contains(p)) return; const r = p.querySelector(".draw").getBoundingClientRect(); if (r.width) this.pick(Math.floor(((e.clientX - r.left) / r.width) * this.x.day.hours.length)); };
    el.addEventListener("pointerdown", hit); el.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse" || e.buttons) hit(e); });
    el.addEventListener("keydown", (e) => {
      if (!e.target.closest(".plot") || !this.x) return; const d = this.x.day, now = this.at == null ? Math.max(0, d.index) : this.at, to = { ArrowRight: now + 1, ArrowUp: now + 1, ArrowLeft: now - 1, ArrowDown: now - 1, PageUp: now + 6, PageDown: now - 6, Home: 0, End: d.hours.length - 1 }[e.key];
      if (to == null) return; e.preventDefault(); e.stopPropagation(); this.pick(to);
    });
    el.addEventListener("toggle", (e) => { if (e.target.dataset && e.target.dataset.fold === "table") this.open = e.target.open; }, true);
  }
}

// --- the page in the dashboard -------------------------------------------------------------------------------------------
const total = (h, b, power) => { const v = b && readEnergy(h, b), w = v ? v.house.w ?? v.grid.w : null; return { w: w == null && power && h.states[power] ? watt(h.states[power]) : w, gridOnly: !!(v && v.house.w == null && v.grid.w != null) }; };
export function usesHtml(h, b, power, lost = 0) {
  const all = usesNow(h, b, { total: power }), on = all.filter(isUsing), house = total(h, b, power), share = (x) => (house.w > 0 && !house.gridOnly && x.w <= house.w ? t(h, "{n} % of the house", { n: Math.round((x.w / house.w) * 100) }) : "");
  const say = !all.length ? t(h, "No appliance measures its power.") : !on.length ? t(h, "No measured appliance uses more than 5 W.") : "";
  return `<h2>${esc(t(h, "Uses the most right now"))}</h2>${house.w != null ? `<p class="sum"><b>${esc(powerText(Math.abs(house.w)))}</b><span class="dim">${esc(t(h, house.w < 0 ? "sold to the grid" : house.gridOnly ? "bought from the grid" : "in the whole home"))}</span></p>` : ""}${say ? `<p class="dim">${esc(say)}</p>` : `<ul class="use">${on.slice(0, MOST).map((x) => `<li><button type="button" class="r" data-e="${esc(x.id)}"${lost ? ' aria-disabled="true"' : ""}><span class="n">${esc(x.nameLabel)}</span> <span class="v">${esc([powerText(x.w), share(x)].filter(Boolean).join(", "))}</span>${icon("pil-h", { cls: "go" })}</button></li>`).join("")}</ul>`}`;
}
/** The home's own sensor for the month's cost, when the settings name one: it may count fees that the price does not have. */
function ownCost(h, e) {
  const s = e && h.states[e], v = s ? Number(s.state) : NaN; if (!s || s.state === "" || !Number.isFinite(v)) return "";
  return `<p class="own">${esc(t(h, "{a}: {b}", { a: s.attributes.friendly_name || e, b: money(h, v, s.attributes.unit_of_measurement) }))}<br><span class="dim">${esc(t(h, "The home's own sensor. It can count more than the price per kWh, such as grid fees."))}</span></p>`;
}
/** The view inside More, as Care is. The card closes it with Back. */
export class EnergyPage {
  constructor(card, el, done) { this.card = card; this.el = el; this.done = done; this.open = false; this.curves = new EnergyCurves(() => { if (this.open) this.card.redraw(); }); this.curves.wire(el); }
  show() { this.open = true; this.curves.at = null; this.curves.asked = 0; }
  close() { if (!this.open) return; this.open = false; this.done(); }
  again() { this.savedAt = 0; this.curves.asked = 0; this.curves.x = null; this.card.redraw(); }
  // What an administrator has confirmed in the 3D view. Without an answer the Energy dashboard is asked.
  known(h) {
    const now = Date.now(); if (this.saved === undefined || now - (this.savedAt || 0) > SAVED) { if (!this.reading) { this.reading = true; this.savedAt = now; Promise.resolve().then(() => read(h, "sg_system")).then((v) => { this.saved = v || null; }, () => { this.saved ??= null; }).then(() => { this.reading = false; if (this.open) this.card.redraw(); }); } }
    return this.saved !== undefined;
  }
  draw(h, lost, now) {
    const c = this.card.config.energy || {}, one = (e) => (Array.isArray(e) ? one(e[0]) : typeof e === "string" ? e : (e && e.entity) || null), power = one(c.power);
    if (!lost && this.known(h)) this.curves.ask(h, { saved: this.saved, power });
    const x = this.curves.x, told = lost ? t(h, "No contact since {k}", { k: hhmm(h, lost) }) : "", wait = `<p class="dim" role="status">${esc(t(h, "Loading …"))}</p>`, m = x ? monthHtml(h, x) : "";
    const html = `<div class="top"><button type="button" class="round fill" data-back aria-label="${esc(t(h, "Back"))}">${icon("returnTo")}</button><h1 id="mer-power">${esc(t(h, "Electricity"))}</h1><p role="status">${esc(told)}</p></div><div class="cols2"><section class="card eln">${x ? this.curves.day(h) : wait}</section><div class="side"><section class="card eln">${usesHtml(h, x && x.b, power, lost)}</section>${m ? `<section class="card eln">${m}${ownCost(h, one(c.cost))}</section>` : ""}</div></div>`;
    if (html !== this.html) { this.html = html; morph(this.el, html); }
  }
}
