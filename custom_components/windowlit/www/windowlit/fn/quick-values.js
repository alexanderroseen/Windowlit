// Values where the thing itself stands in the plan of the quick card: the time a machine has left, what the electricity meter says, and lines from the meter
// to what uses the most. A tap opens a sheet with the day hour by hour and what uses the most now. Fetched only by a card that has chosen it (image.also).
//   Where a thing stands is what somebody has said: furniture linked to the device (put in, or drawn with the house), or the symbol of the device moved into place.
//   A thing without such a place is not shown. The room it is in is known, but the middle of the room would be a guess.
//   The numbers are those of time-left.js, system/day.js and system/energy-view.js, and the day is drawn by dashboard-energy.js: nothing is worked out anew here.
import { CSS as DAY_CSS, EnergyCurves, usesHtml, wirePlot } from "./dashboard-energy.js";
import { electricityDay, electricitySource, isUsing, usesNow } from "./system/day.js";
import { readEnergy } from "./system/energy-view.js";
import { powerText } from "./system/units.js";
import { leftLabel, leftText, timeLeftList, timeSources } from "./time-left.js";
import { hasTime } from "./item-state.js";
import { planOutOfDrawing } from "./quick-plan.js";
import { readPlan } from "./planbuild.js";
import { onDevice } from "./quick-changes.js";
import { place } from "./quick-badges.js";
import { morph, pieces } from "./quick-morph.js";
import { read } from "./ha-storage.js";
import { icon } from "./icons.js";
import { esc } from "./text.js";
import { t } from "./lang.js";

export const MOST = 5;
const KEEP = 10 * 60e3, AGAIN = 60e3, SAME = 0.4, UP = 2.2, METER = "electricityMeterCabinet";   // SAME: metres between two things that share a sign. UP: higher than this above the lowest floor is another floor
const STEPS = [0, -26, 26, -44, 44, -62, 62], ASIDE = [0, -40, 40, -80, 80], SHIFTED = 12, THIN = 0.5;   // px from the thing to its sign, and from where a thin line shows which thing it is. THIN: a line in the small plan is half as wide as in 3D, or it hides the rooms

export const CSS = `${DAY_CSS}
  .bild .vts,.bild .vlw{position:absolute;inset:0;pointer-events:none}.bild .vts{translate:var(--tx,0) var(--ty,0)}.bild.z2 .vts{z-index:1}
  .bild .vt{position:absolute;transform:translate(-50%,-50%);display:grid;place-items:center;min-width:44px;min-height:44px;margin:0;padding:0;border:0;background:none;font:inherit;cursor:pointer;pointer-events:auto}.bild .vt[hidden]{display:none}
  .bild .vt>span{display:inline-flex;align-items:center;gap:4px;max-width:11em;padding:1px 7px;border-radius:var(--sg-r-pill);background:var(--sg-p-grafit-a92);color:var(--sg-p-grafit-100);font-size:.8em;font-weight:var(--sg-vikt-halv);line-height:1.4;white-space:nowrap;font-variant-numeric:tabular-nums}
  .bild .vt .vn{min-width:0;overflow:hidden;text-overflow:ellipsis}.bild .vt .sg-i{--sg-ikon-storlek:1.15em;flex:none}.bild .vt:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:-3px;border-radius:var(--sg-r)}
  .bild .vts svg.vll{position:absolute;inset:0;width:100%;height:100%;overflow:visible}.vll line{stroke:var(--sg-p-ben,#efe4d0);stroke-width:1.5}.vll line.k{stroke:#14161a;stroke-width:3.5}.vll circle{fill:var(--sg-p-ben,#efe4d0);stroke:#14161a;stroke-width:1.5}
  .bild .vlg{position:absolute;inset:0;width:100%;height:100%;transform:var(--zt,none);transform-origin:0 0}.vlg path{fill:none;vector-effect:non-scaling-stroke;stroke-linecap:round}.vlg .k{stroke:#14161a}.vlg .c{stroke:var(--sg-p-ben,#efe4d0)}
  .vlg .f{stroke:#14161a;stroke-width:1;stroke-dasharray:3 15;opacity:0}@media (prefers-reduced-motion:no-preference){.vlg:not(.still) .f{animation:vl-flow 1.2s linear 25}}@keyframes vl-flow{from{opacity:.8;stroke-dashoffset:0}to{opacity:.8;stroke-dashoffset:-18}}
  .ark .vs .vh{margin:0 0 8px;font-size:1.125rem}.ark .vs .eln+.eln{margin-top:20px}.ark .vs ul.use{list-style:none;margin:4px 0 0;padding:0;display:grid;gap:6px}.ark .vs ul.use li{margin:0}
  .ark .vs .use .r{display:flex;align-items:center;gap:10px;width:100%;text-align:left}.ark .vs .use .n{flex:1;min-width:0;overflow-wrap:anywhere}.ark .vs .use .v{font-variant-numeric:tabular-nums}
`;

// --- where things stand --------------------------------------------------------------------------------------------------
const num = Number.isFinite, there = (v) => (Array.isArray(v) ? { x: v[0], z: v[1], y: v[2]?.h } : v && typeof v === "object" ? { x: v.x, z: v.z, y: v.h } : null);
/** From what is saved: things: [{ ent, type, x, y, z }], symbols: entity → { x, z, y }, drawing: the plan of a drawn home or null, storeys: it has more than one floor. */
export function placesFrom({ layer, symbols, links, plan }, h) {
  const own = layer && typeof layer === "object" ? layer : {}, drawing = plan ? planOutOfDrawing(plan, h) : null, byId = new Map(), gone = new Set(Object.values(own).map((f) => f && f.replaces).filter(Boolean));
  const put = (id, f, at = f) => { if (f && f.type && num(at.x) && num(at.z)) byId.set(id, { ent: f.ent || f.entity || "", type: f.type, x: at.x, y: num(at.y) ? at.y : 0, z: at.z }); };
  // what the house was drawn with is moved, hidden and replaced under a name of its own (houseFurniture in kit.js)
  if (drawing) for (const [id, f] of Object.entries(plan.items || {})) { const as = "item_" + id.slice(3), m = own[as]; if (!(m && m.hidden) && !gone.has(as)) put(id, f, m && num(m.x) ? m : f); }
  for (const [id, f] of Object.entries(own)) if (f && !f.hidden) put(id, f);
  const things = [...byId.values()], pos = new Map();
  for (const [ent, id] of Object.entries(links || {})) if (byId.has(id)) things.push({ ...byId.get(id), ent });
  for (const [ent, v] of Object.entries(symbols || {})) { const p = there(v); if (p && num(p.x) && num(p.z)) pos.set(ent, p); }
  return { things, symbols: pos, drawing, storeys: new Set(((drawing && plan.room) || []).map((r) => r.storey || 0)).size > 1 };
}
export async function readPlaces(h) {
  let bad = false; const [layer, symbols, links, raw] = await Promise.all(["sg_foremal", "sg_enheter_pos", "sg_enheter_koppling", "sg_planritning"].map((k) => read(h, k).catch(() => { bad = true; return null; })));
  return { ...placesFrom({ layer, symbols, links, plan: raw ? await readPlan(raw) : null }, h), bad };
}
const deviceOf = (h, e) => ((h.entities || {})[e] || {}).device_id || null;
/** Where the device stands, or null. likes(type): the thing to choose when more than one is linked to it. */
export function whereIs(h, P, { entity = "", device = null }, likes = () => false) {
  const mine = (e) => !!e && (e === entity || (!!device && deviceOf(h, e) === device)), low = (y) => y > -1 && y < UP, on = P.things.filter((x) => mine(x.ent) && low(x.y)), thing = on.find((x) => likes(x.type)) || on[0]; if (thing) return thing;
  const ok = (p) => p && (num(p.y) ? low(p.y) : !P.storeys); if (ok(P.symbols.get(entity))) return P.symbols.get(entity);
  for (const [e, p] of P.symbols) if (mine(e) && ok(p)) return p; return null;
}
/** The meter by its own link, or the only meter cabinet of the home: that is what it is, whoever measures. */
export function whereIsMeter(h, P, b) {
  const p = (b && b.parts) || {}; for (const r of ["total", "house", "gridIn", "houseEnergy", "gridOut"]) for (const { id } of p[r] || []) { const at = id && whereIs(h, P, { entity: id, device: deviceOf(h, id) }, (type) => type === METER); if (at) return at; }
  const l = P.things.filter((x) => x.type === METER && x.y > -1 && x.y < UP); return l.length === 1 ? l[0] : null;
}

// --- from metres to the picture ------------------------------------------------------------------------------------------
const TURN = [(x, z) => [x, z], (x, z) => [-z, x], (x, z) => [-x, -z], (x, z) => [z, -x]], union = (l) => [0, 1, 2, 3].map((i) => Math[i < 2 ? "min" : "max"](...l.map((b) => b[i]))), WRONG = 0.03;
function straight(p) {   // the line through [from, to], least squares, and how far off it is
  const n = p.length, a = p.reduce((s, q) => s + q[0], 0) / n, b = p.reduce((s, q) => s + q[1], 0) / n, v = p.reduce((s, q) => s + (q[0] - a) ** 2, 0), k = v ? p.reduce((s, q) => s + (q[0] - a) * (q[1] - b), 0) / v : 0;
  return { k, m: b - k * a, off: p.reduce((s, q) => s + Math.abs(q[1] - k * q[0] - b + k * a), 0) / n };
}
/** The plan is seen from straight above and turned a quarter at most a few times, so the rooms themselves say how metres lie in the picture: (x, z) → [x, y] as shares of it.
 *  groups: the rooms in metres ([{ id, room: [box, …] }]). rooms: the same rooms in the picture ([{ id, box }]). null when they do not agree, or fit in more than one way. */
export function planFit(groups, rooms) {
  const by = new Map((rooms || []).filter((r) => Array.isArray(r.box)).map((r) => [r.id, r.box])), pairs = (groups || []).filter((g) => by.has(g.id) && (g.room || []).length).map((g) => [union(g.room), by.get(g.id)]); if (!pairs.length) return null;
  const all = TURN.map((turn) => { const l = pairs.map(([w, q]) => { const a = turn(w[0], w[1]), b = turn(w[2], w[3]); return [[Math.min(a[0], b[0]), q[0]], [Math.max(a[0], b[0]), q[2]], [Math.min(a[1], b[1]), q[1]], [Math.max(a[1], b[1]), q[3]]]; });
    const X = straight(l.flatMap((p) => p.slice(0, 2))), Y = straight(l.flatMap((p) => p.slice(2))); return { turn, X, Y, off: X.k > 0 && Y.k > 0 ? X.off + Y.off : Infinity }; }).sort((a, b) => a.off - b.off);
  const [f, next] = all; if (!(f.off < WRONG) || next.off < f.off * 2 + 0.01) return null;
  return (x, z) => { const [a, b] = f.turn(x, z); return [f.X.k * a + f.X.m, f.Y.k * b + f.Y.m]; };
}
/** The plan that is drawn straight from the drawing. */
export const boxFit = ([x0, z0, x1, z1]) => (x, z) => [(x - x0) / (x1 - x0), (z - z0) / (z1 - z0)];

// --- what is shown -------------------------------------------------------------------------------------------------------
const calm = (w) => (w < 100 ? Math.round(w) : w < 1000 ? Math.round(w / 10) * 10 : Math.round(w / 100) * 100);   // as the signs in 3D: a number that trembles is not a new number
const shortTime = (h, n) => (n < 60 ? t(h, "{n} min", { n }) : `${Math.floor(n / 60)} h${n % 60 ? " " + t(h, "{n} min", { n: n % 60 }) : ""}`);
export const houseNow = (h, b) => { const v = b ? readEnergy(h, b) : null, w = v ? v.house.w ?? v.grid.w : null; return { w, gridOnly: !!v && v.house.w == null && v.grid.w != null }; };
/** Width in px: as the lines in 3D (lineWidth in energy-lines.js, which needs the whole 3D engine; a test keeps them alike). */
export const lineWidth = (w) => 2 + 5 * Math.sqrt(Math.min(Math.max(w, 0), 3000) / 3000);
/** The signs: { from: where the lines start or null, list: [{ key, icon, short, name, label, x, z, line, sheet }] }. also: what the card has chosen. b: the meter, from electricitySource(). */
export function signs(h, P, b, also, now = Date.now()) {
  const list = [], near = (p) => list.find((q) => q.key !== "meter" && Math.hypot(q.x - p.x, q.z - p.z) < SAME), meter = also.includes("meter") || also.includes("power_lines") ? whereIsMeter(h, P, b) : null, all = meter ? houseNow(h, b) : { w: null };
  if (also.includes("machines")) for (const x of timeLeftList(h, null, now)) {
    const p = whereIs(h, P, x, hasTime); if (!p) continue; const nameLabel = leftLabel(h, x);
    list.push({ key: "m " + (x.device || x.entity), icon: /^(oven|print)$/.test(x.kind) ? "clock" : "laundry", short: shortTime(h, x.minutes), name: "", label: `${nameLabel}: ${leftText(h, x)}`, x: p.x, z: p.z, line: 0, sheet: { device: x.device, entity: x.entity, title: nameLabel } });
  }
  if (also.includes("meter") && meter && all.w != null) { const s = powerText(calm(Math.abs(all.w)) * Math.sign(all.w)); list.unshift({ key: "meter", icon: "powerMeter", short: s, name: "", label: `${t(h, "Power right now")}: ${all.w < 0 ? powerText(calm(-all.w)) : s} ${t(h, all.w < 0 ? "sold to the grid" : all.gridOnly ? "bought from the grid" : "in the whole home")}`, x: meter.x, z: meter.z, line: 0, sheet: { meter: true, title: t(h, "Electricity") } }); }
  if (also.includes("power_lines") && meter && all.w != null) {
    const ends = []; for (const x of usesNow(h, b)) { if (!isUsing(x) || x.sub) continue; const device = deviceOf(h, x.id), p = whereIs(h, P, { entity: x.id, device }); if (!p || Math.hypot(p.x - meter.x, p.z - meter.z) < SAME) continue;
      const e = ends.find((q) => Math.hypot(q.p.x - p.x, q.p.z - p.z) < SAME); if (e) { e.w += x.w; e.names.push(x.nameLabel); } else ends.push({ p, w: x.w, names: [x.nameLabel], id: x.id, device }); }
    for (const e of ends.sort((a, c) => c.w - a.w).slice(0, MOST)) {
      const s = powerText(calm(e.w)), m = near(e.p), said = `${e.names.join(", ")}: ${s}`; if (m) { m.short += " · " + s; m.label += ". " + said; m.line = calm(e.w); continue; }
      list.push({ key: "u " + e.id, icon: "lightning", short: s, name: e.names[0] + (e.names.length > 1 ? ` +${e.names.length - 1}` : ""), label: said, x: e.p.x, z: e.p.z, line: calm(e.w), sheet: { device: e.device, entity: e.id, title: e.names[0] } });
    }
  }
  return { from: list.some((x) => x.line) ? { x: meter.x, z: meter.z } : null, list };
}
/** What the machine itself says that it has used, for electricityDay(): what somebody has confirmed, its meter in kWh, or its power. null when it measures nothing. */
export function ownMeter(h, b, { device, entity }) {
  const mine = (e) => !!e && (e === entity || (!!device && deviceOf(h, e) === device)), said = ((b && b.parts && b.parts.appliances) || []).find((x) => mine(x.id) && x.s), S = h.states, ids = device ? onDevice(h, device) : [entity], is = (e, c) => S[e] && S[e].attributes.device_class === c && e.startsWith("sensor.");
  const kwh = (said && said.s) || ids.find((e) => is(e, "energy") && S[e].attributes.state_class === "total_increasing"); if (kwh) return { parts: { houseEnergy: [{ e: kwh, id: kwh }] } };
  const w = is(entity, "power") ? entity : ids.find((e) => is(e, "power") && S[e].attributes.state_class); return w ? { parts: { house: [{ e: w, id: w }] } } : null;
}

// --- on the picture ------------------------------------------------------------------------------------------------------
const inner = (x) => `${icon(x.icon)}${x.name ? `<span class="vn">${esc(x.name)}</span>` : ""}<b>${esc(x.short)}</b>`;
const button = (x) => `<button type="button" class="vt" data-value="${esc(x.key)}" data-f="v ${esc(x.key)}" aria-haspopup="dialog" aria-label="${esc(x.label)}"><span>${inner(x)}</span></button>`;
const r4 = (v) => +v.toFixed(4), r1 = (v) => +v.toFixed(1);
/** A light bow, so that two lines the same way do not lie on each other. */
const bow = ([a, b], [c, d]) => `M${r4(a)} ${r4(b)}Q${r4((a + c) / 2 + (d - b) * 0.12)} ${r4((b + d) / 2 - (c - a) * 0.12)} ${r4(c)} ${r4(d)}`;
export const linesHtml = (list, still, css = "") => (list.length ? `<svg class="vlg${still ? " still" : ""}" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true" focusable="false" style="${esc(css)}">${list.map((l) => { const d = bow(l.from, l.to), w = r1(lineWidth(l.w) * THIN); return `<path class="k" d="${d}" style="stroke-width:${r1(w + 2)}px"/><path class="c" d="${d}" style="stroke-width:${w}px"/><path class="f" d="${d}"/>`; }).join("")}</svg>` : "");
function boxes(b) {
  const svg = b.querySelector("svg"); let tags = b.querySelector(".vts"), lines = b.querySelector(".vlw");
  if (!tags) { tags = document.createElement("div"); tags.className = "vts"; b.appendChild(tags); tags._signs = document.createElement("div"); tags._leads = document.createElement("div"); tags.appendChild(tags._leads); tags.appendChild(tags._signs); }
  if (!lines) { lines = document.createElement("span"); lines.className = "vlw"; svg.after(lines); }   // under the names, the signs and the buttons
  return { svg, tags, lines };
}
export function clear(b) { for (const q of [".vts", ".vlw"]) { const x = b && b.querySelector(q); if (x) x.remove(); } }
/** Puts the signs where the things are, or as near as names, lamps and buttons let them. One that finds no room is left out, and its line with it: a line never stands without its value. */
export function lay(b, v, fit, still = false) {
  if (!v || !v.list.length || !fit) return clear(b);
  const { svg, tags, lines } = boxes(b), B = b.getBoundingClientRect(), S = svg.getBoundingClientRect(); if (!S.width) return;
  const px = ([x, y]) => [S.left - B.left + x * S.width, S.top - B.top + y * S.height], at = new Map(v.list.map((x) => [x.key, fit(x.x, x.z)]));
  pieces(tags._signs, v.list.map((x) => [x.key, button(x)]));
  const all = [...tags._signs.childNodes]; all.forEach((el, i) => { const [x, y] = px(at.get(v.list[i].key)); el._at = [x, y]; el.hidden = !(x >= 0 && y >= 0 && x <= B.width && y <= B.height); el.style.left = x.toFixed(1) + "px"; el.style.top = y.toFixed(1) + "px"; });
  place(b, B, STEPS, null, { list: all.filter((el) => !el.hidden), aside: ASIDE, beside: ",.tb,.prick i,.skpl circle", gone: (el) => { el.hidden = true; } });
  const lead = all.filter((el) => !el.hidden).map((el) => [...el._at, parseFloat(el.style.left), parseFloat(el.style.top)].map(r1)).filter(([x, y, x1, y1]) => Math.hypot(x1 - x, y1 - y) > SHIFTED);
  morph(tags._leads, lead.length ? `<svg class="vll" aria-hidden="true" focusable="false">${lead.map(([x, y, x1, y1]) => { const p = `x1="${x}" y1="${y}" x2="${x1}" y2="${y1}"`; return `<line class="k" ${p}/><line ${p}/><circle cx="${x}" cy="${y}" r="3"/>`; }).join("")}</svg>` : "");
  const from = v.from && fit(v.from.x, v.from.z); morph(lines, linesHtml(from ? v.list.filter((x, i) => x.line && !all[i].hidden).map((x) => ({ from, to: at.get(x.key), w: x.line })) : [], still, svg.style.cssText || ""));
}

// --- one for each card ---------------------------------------------------------------------------------------------------
export class PlanValues {
  /** told: something has been read, draw again. sheet: only the open sheet is different. */
  constructor(told, sheet) { this.told = told; this.P = null; this.b = null; this.turn = 0; this.home = new EnergyCurves(sheet); this.own = new EnergyCurves(sheet); this.sheetTold = sheet; this.read = new Set(); this.reads = (e, now, was) => this.read.has(e) || [now, was].some((s) => s && s.attributes && s.attributes.device_class === "power"); }
  /** Reads where things are and which the meter is, now and then. */
  ask(h, now = Date.now()) {
    if (this.reg !== h.entities || this.of !== this.b) { this.reg = h.entities; this.of = this.b; this.read = new Set([...timeSources(h), ...Object.values((this.b && this.b.parts) || {}).flat().map((x) => x.id).filter(Boolean)]); }
    if (this.going || !h.callWS || now < (this.next || 0)) return; this.going = true;
    Promise.all([readPlaces(h), read(h, "sg_system").then((v) => v || null, () => null).then((saved) => electricitySource(h, { saved }).then((s) => ({ ...s, saved })))])
      .then(([P, s]) => { this.next = Date.now() + (P.bad || s.unread ? AGAIN : KEEP); if (!P.bad || !this.P) this.P = P; this.source = s; this.b = s.b; this.saved = s.saved; }, (e) => { console.error("windowlit: values in the plan", e); this.next = Date.now() + AGAIN; })
      .then(() => { this.going = false; this.turn++; this.told(); });
  }
  signs(h, also) { return this.P ? signs(h, this.P, this.b, also) : null; }
  style(sr) { if (sr.querySelector("style[data-values]")) return; const s = document.createElement("style"); s.setAttribute("data-values", ""); s.textContent = CSS; sr.appendChild(s); }
  lay(sr, b, v, fit, still) { this.style(sr); lay(b, v, fit, still); }
  // The day of the machine alone, from the same function as the day of the home.
  askOwn(h, b, key, force) {
    const now = Date.now(); if (this.ownKey !== key) { this.ownKey = key; this.own.x = null; this.own.at = null; this.own.open = false; this.ownAt = 0; } if (!force && now - (this.ownAt || 0) < AGAIN) return; this.ownAt = now;
    const s = this.source || {}, price = s.price && h.states[s.price] ? { entity_id: s.price, ...h.states[s.price] } : s.fixed != null ? { fixed: true, state: String(s.fixed), attributes: { unit_of_measurement: h.config.currency + "/kWh" } } : null;
    electricityDay(h, b, { price, now }).catch((e) => { console.error("windowlit: the day of the machine", e); return { state: "error", hours: [], yesterday: [], index: -1, now }; }).then((day) => { if (this.ownKey === key) { this.own.x = { day, from: "confirmed" }; this.sheetTold(); } });
  }
  /** s: what the sign that was tapped gave (sheet). */
  html(h, s, force = false) {
    const own = s.meter ? null : ownMeter(h, this.b, s), curves = (this.now = own ? this.own : this.home); if (own) this.askOwn(h, own, s.key, force); else if (this.source) this.home.ask(h, { saved: this.saved }, force);
    const x = !s.meter && timeLeftList(h, null).find((q) => (s.device ? q.device === s.device : q.entity === s.entity)), w = s.meter ? houseNow(h, this.b).w : null;
    const say = s.meter ? (w == null ? t(h, "The electricity meter is not responding") : "") : [x ? leftText(h, x) : "", own ? "" : t(h, "It does not measure its own electricity. This is the whole home.")].filter(Boolean).join(". ");
    return `<div class="panel vs"><div class="topp"><h3>${esc(s.title)}</h3><button type="button" class="stang" data-sheet="close">${icon("x")}${esc(t(h, "Close"))}</button></div>${say ? `<p class="vh" role="status">${esc(say)}</p>` : ""}<section class="eln">${curves.x ? curves.day(h) : `<p class="dim" role="status">${esc(t(h, "Loading …"))}</p>`}</section><section class="eln">${usesHtml(h, this.b, null)}</section></div>`;
  }
  /** A finger, a mouse and the keys choose an hour, as in the dashboard. */
  bind(ark) {
    if (ark._values) return; ark._values = true; const c = () => this.now || this.home, hours = () => (c().x ? c().x.day.hours.length : 0);
    wirePlot(ark, { count: hours, at: () => c()._at(c()._of("")), pick: (of, i) => c().pick(i) }); ark.addEventListener("toggle", (e) => { if (e.target.dataset && e.target.dataset.fold === "table") c().open = e.target.open; }, true);
  }
}
