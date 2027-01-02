// "What it has cost" in the electricity view: each appliance with its cost, its kWh and its share of the house, the last day or the last seven days, and the contract that decides what a kWh costs.
// The numbers come from system/appliance-cost.js and system/contract-price.js. The page (dashboard-energy.js) fetches this file after the day's curve.
// No colour of its own: the chosen period and contract have a tick, a thicker edge and aria-pressed.
import { applianceCosts } from "./system/appliance-cost.js";
import { contractNow, lacks, normContract, saveContract, typed } from "./system/contract-price.js";
import { priceUnit } from "./system/day.js";
import { blocked } from "./quick-morph.js";
import { saverError } from "./commands.js";
import { icon } from "./icons.js";
import { esc } from "./text.js";
import { dateText, hhmm, listCard, loc, t } from "./lang.js";

const REFRESH = 5 * 60e3, FIRST = 5, NAMES = { hourly: "Hourly price", monthly: "Monthly price", fixed: "Fixed price", unknown: "Don't know" };
export const CSS = `
  .kost .pick{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}.mer .elv .kost .pick .btn,.mer .elv .kost form .btn{margin:0}.kost .pick .btn{display:inline-flex;align-items:center;gap:6px;flex:0 1 auto;min-width:min(100%,44px)}.kost .pick .btn .sg-i{width:18px;height:18px}.kost .btn[aria-pressed=true]{border-color:currentColor;box-shadow:inset 0 0 0 1px currentColor;font-weight:600}
  .kost .r.flat{cursor:default}.kost .n small{display:block;font-size:.875rem;font-weight:400;color:var(--e-dim)}.kost .v b{display:block;font-weight:600;color:var(--e-ink)}
  .kost form{display:grid;gap:12px;justify-items:start;margin-top:4px}.kost label{display:grid;gap:4px;width:100%;max-width:22rem}.kost label span{font-size:.9375rem;color:var(--e-dim)}
  .kost input{box-sizing:border-box;width:100%;min-height:44px;padding:0 12px;border:1px solid var(--e-edge);border-radius:12px;background:transparent;color:inherit;font:inherit}.kost input:focus-visible{outline:3px solid var(--e-focus);outline-offset:2px}.kost input[aria-invalid=true]{border-width:2px}
`;

/** The unit somebody writes a price per kWh in: the one of the price sensor for a contract by the hour, else the currency of the home. */
const unitFor = (h, x, kind) => { const own = (h.config || {}).currency || "", u = kind === "hourly" && x && x.rate ? priceUnit(h, x.rate) : null; return (u && u.unit) || own; };
const BIG = new Set(["SEK", "NOK", "DKK", "EUR", "GBP", "USD", "CHF"]);   // nobody pays 20 of these for a kWh: then it was written in öre or cents
const plainNum = (h, v) => (v == null ? "" : v.toLocaleString(loc(h), { maximumFractionDigits: 5, useGrouping: false }).replace("−", "-"));
/** The contract in words, for the folded row. */
export const contractWords = (h, c) => t(h, "{a}: {b}", { a: t(h, "Electricity contract"), b: c && c.unread ? t(h, "could not be read") : c && c.kind ? t(h, NAMES[c.kind]).toLocaleLowerCase(loc(h)) : t(h, "not chosen") });

/** Why something has no cost, or where the cost comes from. */
function costWords(h, a, x, w) {
  const c = x && x.contract, out = [], some = w.rows.some((r) => r.own);
  if (a.how === "contract") out.push(t(h, c.kind === "hourly" ? "Each hour's kWh times the price of that hour and the fees." : "Each hour's kWh times the price and the fees of the contract."));
  else if (a.how === "unread") out.push(t(h, "The electricity contract could not be read, so the cost is not worked out."));
  else if (a.how === "needs") out.push(t(h, lacks(c) === "price" ? "Enter the price of the contract to see what it costs." : "Enter the fees per kWh to see what it costs."));
  else out.push(t(h, "Choose the electricity contract to see what it costs."));
  if (some) out.push(t(h, "{a}: the cost comes from its own sensor.", { a: listCard(h, w.rows.filter((r) => r.own).map((r) => r.nameLabel), 3) }));
  if (a.how === "contract" && w.unpriced) out.push(t(h, w.unpriced === 1 ? "The price is missing for 1 hour, which is not in the cost." : "The price is missing for {n} hours, which are not in the cost.", { n: w.unpriced }));
  return out;
}
const when = (h, at) => `${dateText(h, at, { day: "numeric", month: "short" })} ${hhmm(h, at)}`;

/** o: { a: from applianceCosts() or null while it is fetched, x: from electricityNow(), period, all, lost, draft, F: { kwh, money, digits } } */
export function costHtml(h, { a, x, period = "week", all = false, lost = 0, draft = null, open = false, error = "", busy = false, F }) {
  const c = (x && x.contract) || null, w = a && a.periods && a.periods[period], about = (v) => t(h, "about {v}", { v }), up = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const share = (v) => (v == null ? "" : v > 0 && v < 0.01 ? t(h, "under 1 % of the house") : t(h, "{n} % of the house", { n: Math.round(v * 100) }));
  const line = (name, r, e, under = "") => {
    const there = e && h.states[e], unknown = r.kwh == null, cost = r.cost == null ? "" : up(about(F.money(h, r.cost, r.unit))), rest = unknown ? t(h, "no value") : [cost ? F.kwh(h, r.kwh) : "", share(r.share)].filter(Boolean).join(", ");
    const text = `<span class="n">${esc(name)}${under ? ` <small>${esc(under)}</small>` : ""}</span> <span class="v">${unknown ? "" : `<b>${esc(cost || F.kwh(h, r.kwh))}</b> `}${esc(rest)}</span>`;
    return `<li>${there ? `<button type="button" class="r" data-e="${esc(e)}"${lost ? ' aria-disabled="true"' : ""}>${text}${icon("pil-h", { cls: "go" })}</button>` : `<div class="r flat">${text}</div>`}</li>`;
  };
  let body = "";
  if (!a) body = `<p class="dim" role="status">${esc(t(h, "Loading …"))}</p>`;
  else if (a.state !== "ok") {
    const [p, q] = { empty: ["No appliance measures its energy.", "Add appliances to the Energy dashboard in Home Assistant, or use a plug that measures kWh."], nodata: ["The appliances have no history yet.", "The first hour is shown when it has passed."], unsupported: ["The history needs Home Assistant.", ""] }[a.state] || ["The history could not be fetched.", "Try again in a while."];
    body = `<p><b>${esc(t(h, p))}</b></p>${q ? `<p class="dim">${esc(t(h, q))}</p>` : ""}${a.state === "error" ? `<button type="button" class="btn chip" data-again>${esc(t(h, "Try again"))}</button>` : ""}`;
  } else {
    const hours = a.periods.day ? (a.periods.day.to - a.periods.day.from) / 3600e3 : 24;
    const pick = [["day", hours === 24 ? t(h, "Last 24 hours") : new Intl.NumberFormat(h.language || "en", { style: "unit", unit: "hour", unitDisplay: "long" }).format(hours)], ["week", t(h, "Last 7 days")]].map(([k, s]) => `<button type="button" class="btn" data-period="${k}" aria-pressed="${k === period}">${k === period ? icon("tick") : ""}${esc(s)}</button>`).join("");
    const rows = w.rows.map((r) => line(r.nameLabel, r, r.e, r.sub ? t(h, "part of {a}", { a: r.sub }) : "")), few = all || rows.length <= FIRST + 1 ? rows : rows.slice(0, FIRST), tail = [];
    if (few.length < rows.length) tail.push(`<li><button type="button" class="r" data-all><span class="n">${esc(t(h, "Show {n} more", { n: rows.length - few.length }))}</span></button></li>`);
    if (w.small) tail.push(line(t(h, w.small.n === 1 ? "1 appliance under 0.1 kWh in 7 days" : "{n} appliances under 0.1 kWh in 7 days", { n: w.small.n }), w.small));
    if (w.lamps) tail.push(line(t(h, "Lamps that measure energy"), w.lamps)); if (w.rest) tail.push(line(t(h, "Other, not measured"), { ...w.rest, cost: null }));
    const notes = [t(h, "Only appliances that measure energy are included."), ...costWords(h, a, x, w)];
    if (a.stale) notes.unshift(t(h, "The latest values could not be fetched. This is what was known before."));
    if (a.silent.length) notes.push(t(h, "Not responding now: {a}.", { a: listCard(h, a.silent.map((q) => q.nameLabel), 3) })); if (a.fresh) notes.push(t(h, a.fresh === 1 ? "1 appliance has no history yet." : "{n} appliances have no history yet.", { n: a.fresh }));
    if (w.missing) notes.push(t(h, "Hours without a value are not counted."));
    body = `<div class="pick" role="group" aria-label="${esc(t(h, "Period"))}">${pick}</div><p class="dim">${esc(`${when(h, w.from)} – ${when(h, w.to)}`)}</p><ul class="use">${few.join("")}${tail.join("")}</ul>${a.monthly.map((m) => `<p class="note">${esc(t(h, "{a}: {b}", { a: (h.states[m.e].attributes || {}).friendly_name || m.nameLabel, b: F.money(h, Number(h.states[m.e].state), m.unit) }))}</p>`).join("")}<p class="note">${esc(notes.join(" "))}</p>`;
  }
  return `<h2>${esc(t(h, w && !w.hasCost ? "What the appliances have used" : "What it has cost"))}</h2>${body}${x ? formHtml(h, { c, x, draft, open, error, busy, lost }) : ""}`;
}
/** The contract: read by everybody, changed by an administrator. */
function formHtml(h, { c, x, draft, open, error, busy, lost }) {
  const boss = !!(h.user || {}).is_admin, d = draft || { kind: c && c.kind, price: plainNum(h, c && c.price), fees: plainNum(h, c && c.fees) }, unit = unitFor(h, x, d.kind), bad = (f) => error && error.field === f;
  const field = (f, name) => `<label><span id="el-${f}">${esc(t(h, name, { a: unit }))}</span><input type="text" inputmode="decimal" autocomplete="off" data-field="${f}" value="${esc(d[f])}" aria-labelledby="el-${f}"${bad(f) ? ' aria-invalid="true" aria-describedby="el-fel"' : ""}></label>`;
  const inside = !boss ? `<p class="dim">${esc(t(h, "Only an administrator can change this."))}</p>`
    : `<form novalidate><div class="pick" role="group" aria-label="${esc(t(h, "Electricity contract"))}">${Object.entries(NAMES).map(([k, s]) => `<button type="button" class="btn" data-kind="${k}" aria-pressed="${k === d.kind}">${k === d.kind ? icon("tick") : ""}${esc(t(h, s))}</button>`).join("")}</div>
    ${d.kind === "monthly" || d.kind === "fixed" ? field("price", "Price of the contract, {a} per kWh with VAT") : ""}${d.kind && d.kind !== "unknown" ? field("fees", "Grid fee, energy tax and other fees, {a} per kWh with VAT") : ""}
    ${d.kind === "monthly" ? `<p class="dim">${esc(t(h, "Change the price when a new month has its price."))}</p>` : ""}<p id="el-fel" role="alert">${error ? esc(t(h, error.text, { a: unit })) : ""}</p>${draft ? `<button type="button" class="btn main" data-save${busy || lost ? ' aria-disabled="true"' : ""}${busy ? ' aria-busy="true"' : ""}>${esc(t(h, "Save"))}</button>` : ""}</form>`;
  return `<details data-fold="contract"${open ? " open" : ""}><summary>${esc(contractWords(h, c))}</summary>${inside}</details>`;
}

/** The answer, the chosen period and what is being written, for the page that draws. */
export class CostPart {
  constructor(card, redraw, F) { this.card = card; this.redraw = redraw; this.F = F; this.period = "week"; this.asked = 0; this.a = null; }
  /** Asked again when the hour has turned, when the contract is another, and after five minutes. x: from electricityNow() */
  ask(h, x) {
    const now = Date.now(), key = JSON.stringify([x.contract, x.price, x.from, Math.floor(now / 3600e3)]); if (this.key === key && (this.asking || now - this.asked < REFRESH)) return;
    const turn = (this.turn = (this.turn || 0) + 1); this.key = key; this.asked = now; this.asking = true;
    applianceCosts(h, x, { now }).catch((e) => { console.error("windowlit: the cost of the appliances", e); return this.a && this.a.state === "ok" ? { ...this.a, stale: true } : { state: "error", silent: [], periods: null }; }).then((a) => { if (turn !== this.turn) return; this.asking = false; this.a = a; this.redraw(); });
  }
  again() { this.asked = 0; this.key = ""; this.a = null; }
  html(h, x, lost) { return costHtml(h, { ...this, x: x && { ...x, contract: contractNow(h) || x.contract }, lost }); }
  /** What is written stands in the field and not in the markup: the field follows the draft when nobody is writing in it. */
  after(el) { for (const i of el.querySelectorAll("input[data-field]")) { const v = i.getAttribute("value") || ""; if (i.value !== v) i.value = v; } }
  wire(el) {
    const start = () => { const c = contractNow(this.card.hass) || normContract(null), h = this.card.hass; this.draft ||= { kind: c.kind, price: plainNum(h, c.price), fees: plainNum(h, c.fees) }; return this.draft; };
    el.addEventListener("toggle", (e) => { if ((e.target.dataset || {}).fold === "contract") this.open = e.target.open; }, true);
    el.addEventListener("input", (e) => { const f = (e.target.dataset || {}).field; if (!f) return; const fresh = !this.draft; start()[f] = e.target.value; if (fresh || this.error) { this.error = ""; this.redraw(); } });
    el.addEventListener("submit", (e) => { e.preventDefault(); this.save(el, start()); });
    el.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.target.dataset || {}).field) { e.preventDefault(); this.save(el, start()); } });
    el.addEventListener("click", (e) => {
      const b = e.target.closest && e.target.closest("button"), d = b && b.dataset; if (!d) return;
      if (d.period) this.period = d.period; else if (d.all !== undefined) this.all = true; else if (d.kind) { start().kind = d.kind; this.error = ""; } else if (d.save === undefined) return;   // the rest belongs to the page
      e.stopPropagation(); if (d.save !== undefined) { if (!blocked(b)) this.save(el, start()); return; } this.redraw();
      if (d.all !== undefined) { const r = el.querySelectorAll(".kost .use .r")[FIRST]; if (r && r.focus) r.focus({ preventScroll: true }); }   // the button is gone: on to the first row that came
    });
  }
  async save(el, d) {
    if (this.busy || this.card.lost) return; const h = this.card.hass, x = this.x, unit = unitFor(h, x, d.kind), n = { kind: d.kind, price: null, fees: null, unit: unit || null }, stop = (field, text) => { this.error = { field, text }; this.redraw(); const i = el.querySelector(`input[data-field="${field}"]`); if (i) i.focus(); };
    if (!d.kind) return;
    for (const f of d.kind === "unknown" ? [] : d.kind === "hourly" ? ["fees"] : ["price", "fees"]) {
      if (!String(d[f]).trim()) continue;   // without it there is no cost, and that is said
      n[f] = typed(d[f]); if (n[f] == null) return stop(f, "Enter a number, for example 0.85."); if (BIG.has(unit) && Math.abs(n[f]) > 20) return stop(f, "That is very much for a kWh. Enter it in {a}, not in hundredths.");
    }
    this.busy = true; this.error = ""; this.redraw();
    try { await saveContract(h, n); this.draft = null; this.card.say(t(h, "Saved")); this.saved(); } catch (e) { console.warn("windowlit: the electricity contract", e); this.error = { field: "", text: saverError(e) }; }
    this.busy = false; this.redraw(); if (!this.draft) { const s = el.querySelector(".kost summary"); if (s && s.focus) s.focus({ preventScroll: true }); }
  }
}
