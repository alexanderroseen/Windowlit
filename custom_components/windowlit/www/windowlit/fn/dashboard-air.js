// The air in the rooms, for the Rooms view: one line per room that measures humidity or carbon dioxide, and behind it the day hour by hour.
// The numbers and the limits come from airDay() and LIMITS in system/day.js. Whether the air is good is always said in words; the drawing has no colours that mean anything.
//   airRooms(h, rooms)     the rooms with a sensor: [{ id, nameLabel, co2, humidity }]. humidity is the same sensor as in the room's own sheet
//   rowsHtml(h, list)      the lines below the rooms: those that are not good, and the good ones behind one line when they are many
//   new AirPage(...)       the day of one room, closed with Back. The drawing is dashboard-energy.js, fetched when the first room is opened
import { airOut } from "./air-out.js";
import { airDay, airNow, airSensors } from "./system/day.js";
import { areaOfEntity, areaOfRoom, roomFacts } from "./room-facts.js";
import { morph } from "./quick-morph.js";
import { icon } from "./icons.js";
import { foldHtml, phrases } from "./dashboard-names.js";
import { esc } from "./text.js";
import { hhmm, loc, t, byName } from "./lang.js";

const REFRESH = 60e3, KINDS = ["co2", "humidity"], UNIT = { co2: "ppm", humidity: "%" };
const NAME = { co2: "Carbon dioxide", humidity: "Humidity" }, HOURS = { co2: "Carbon dioxide hour by hour", humidity: "Humidity hour by hour" };
const WORD = { co2: { good: "The air is good", stuffy: "The air is stuffy", poor: "The air is poor" }, humidity: { good: "Good humidity", dry: "Dry air", damp: "Damp air", wet: "Very damp air" } };
const LINE = { co2: [["good", "Stuffy above {v}"], ["poor", "Poor above {v}"]], humidity: [["dry", "Dry below {v}"], ["damp", "Damp above {v}"], ["wet", "Very damp above {v}"]] };
const FRAME = { co2: [400, 1200, 200], humidity: [20, 70, 10] };   // always seen, so that a calm day does not look dramatic; and the step the frame grows by

export const CSS = `
  .rooms .rooms-c.in>.rooms-h,.rooms .rooms-c.in>.rooms-l{display:none}.rooms .rooms-a[hidden]{display:none}
  .rooms .rooms-a{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;margin:-4px 0 0 -4px;padding:4px 16px 12px 4px;scrollbar-width:thin;scrollbar-color:var(--d-edge) transparent}.narrow .rooms .rooms-a{overflow:visible;margin:0;padding:0 0 12px}.narrow .rooms .rooms-a .top{padding:6px 0 0 6px}
  .rooms .rooms-a .top{display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px}.rooms .rooms-a h1{flex:1;min-width:min-content;overflow-wrap:anywhere}.rooms .rooms-a .top p{flex:1 0 100%;margin:0;color:var(--d-dim)}.rooms .rooms-a .top p:empty{display:none}
  .rooms .rooms-a .eln{margin-top:16px}.rooms .rooms-a .eln h2{margin:0;font-size:1rem}.rooms .rooms-a .eln ul{margin-top:8px}.rooms .rooms-a .eln li{min-height:0}
  .rooms .rm .air{flex:none;width:60px;display:flex;justify-content:center;color:var(--d-dim)}.big .rooms .rm .air{display:none}
  .eln .cols em{position:absolute;left:50%;width:4px;margin-left:-2px;min-height:4px;border-radius:2px;background:var(--e-edge)}
  .eln .cols q{position:absolute;left:50%;width:10px;height:10px;margin:0 0 -5px -5px;box-sizing:border-box;border-radius:50%;background:var(--e-ink);quotes:none}.eln .cols q.part{background:var(--d-card);border:2.5px solid var(--e-ink)}
  .eln caption{padding:4px 0;text-align:left;color:var(--e-dim);font-size:.9375rem}
  .rooms-a .eln .draw{height:max(150px,11rem)}   /* the numbers beside it grow with the text */
  .eln .w{text-align:left}
  .eln .lim{position:absolute;left:0;right:0;border-top:2px dashed var(--e-dim)}
  .eln .key .dot::before{content:"";position:absolute;left:2px;top:2px;width:10px;height:10px;border-radius:50%;background:var(--e-ink)}.eln .key .run::before{content:"";position:absolute;left:5px;top:0;width:4px;height:14px;border-radius:2px;background:var(--e-edge)}.eln .key .lm::before{content:"";position:absolute;left:0;right:0;top:6px;border-top:2px dashed var(--e-dim)}
  @media (forced-colors:active){.eln .cols q,.eln .cols em{background:CanvasText;forced-color-adjust:none}}
`;

// --- which rooms, and what they say --------------------------------------------------------------------------------------
export function airRooms(h, rooms) {
  const by = new Map(), out = new Map();
  for (const r of rooms || []) { if (r.id === "outdoor" || r.id === "ute") continue; const a = areaOfRoom(h, { area_id: r.area_id, light: r.lights }); if (a) by.set(a, [...(by.get(a) || []), r]); }
  // An area that two drawn rooms share cannot say which of them it is in: then the area has the name.
  const roomOf = (a) => (by.has(a) ? { id: a, nameLabel: by.get(a).length > 1 ? ((h.areas || {})[a] || {}).name || by.get(a)[0].nameLabel : by.get(a)[0].nameLabel } : null), of = (e) => roomOf(areaOfEntity(h, e));
  const put = (r, kind, e) => out.set(r.id, { co2: null, humidity: null, ...r, ...out.get(r.id), [kind]: e });
  for (const x of airSensors(h, "co2", of)) put(x, "co2", x.e);
  const damp = new Set(airSensors(h, "humidity", of).map((x) => x.id)); for (const a of by.keys()) if (((h.areas || {})[a] || {}).humidity_entity_id) damp.add(a);
  for (const a of damp) { const f = roomFacts(h, a).humidity; if (f && f.entity.startsWith("sensor.")) put(roomOf(a), "humidity", f.entity); }   // a thermostat's own reading has no history
  return [...out.values()].sort((x, y) => byName(x.nameLabel, y.nameLabel));
}
const value = (h, kind, v) => `${v.toLocaleString(loc(h), { maximumFractionDigits: 0 })}\u00a0${UNIT[kind]}`;
export const levelWord = (h, kind, level) => t(h, WORD[kind][level]);
const small = (s) => s.charAt(0).toLocaleLowerCase() + s.slice(1);
/** "The air is stuffy, 1 120 ppm": what one sensor says now. */
export function nowWords(h, kind, e) { const n = airNow(h, kind, e); return n.v == null ? t(h, "{a}: {b}", { a: t(h, NAME[kind]), b: t(h, "not responding") }) : `${levelWord(h, kind, n.level)}, ${value(h, kind, n.v)}`; }
const FEW = 3;   // so many good ones are shown as they are
/** Nothing it measures is out of the ordinary. A sensor that does not respond is not good: nobody knows. */
export const airGood = (h, r) => KINDS.every((k) => { if (!r[k]) return true; const n = airNow(h, k, r[k]); return n.v != null && n.level === "good"; });
function airing(h,list) {
  const hit = airOut(h,list);
  if (!hit) return "";
  const reading = v => v.toLocaleString(loc(h),{maximumFractionDigits:1});
  const label = id => h.states[id].attributes?.friendly_name || id;
  const summary = t(h,hit.brief
    ? "Air out {room} for just a minute or two. Humidity is {n}% inside and the air is drier outside."
    : "Open a window in {room}. Humidity is {n}% inside and the air is drier outside.",
    { room:hit.room.nameLabel, n:Math.round(hit.damp) });
  const detail = t(h,"Inside {a} g/m³ ({sensors}). Outside {b} g/m³ ({weather}).",
    { a:reading(hit.content), b:reading(hit.water), sensors:hit.sensors.map(label).join(", "), weather:label(hit.weather) });
  return '<p style="overflow-wrap:anywhere"><strong>' + esc(summary) + '</strong><br><small style="color:var(--d-dim);font-size:.9375rem">' + esc(detail) + '</small></p>';
}
export function rowsHtml(h, list, lost = 0, open = false) {
  if (!list.length) return ""; const good = list.filter((r) => airGood(h, r)), fold = good.length > FEW, first = fold ? list.filter((r) => !good.includes(r)) : list;
  const ul = (l) => (l.length ? `<ul>${l.map((r) => rowHtml(h, r, lost)).join("")}</ul>` : "");
  return `<h2>${esc(t(h, "The air in the rooms"))}</h2>${lost ? "" : airing(h,list)}${ul(first)}${fold ? foldHtml(t(h, "Good air"), t(h, "{n} rooms", { n: good.length }), open, "air") + (open ? ul(good) : "") : ""}`;
}
function rowHtml(h, r, lost) {
  return `<li><button type="button" class="rm" data-air="${esc(r.id)}"${lost ? ' aria-disabled="true"' : ""}><span class="air">${icon("wind")}</span><span><b>${esc(r.nameLabel)}</b><small>${phrases(KINDS.filter((k) => r[k]).map((k, i) => (i ? small : String)(nowWords(h, k, r[k]))).join(", "))}</small></span></button></li>`;
}

// --- the drawing ---------------------------------------------------------------------------------------------------------
/** One hour in words: for the line below the drawing, and for a screen reader. */
export function hourWords(h, E, kind, r, i, now) {
  const x = r.hours[i]; if (!x) return []; if (x.v == null) return [E.span(h, x), t(h, now < x.t ? "has not been yet" : "no value")];
  const out = [E.span(h, x), value(h, kind, x.v) + (x.partial ? " " + t(h, "so far") : ""), small(levelWord(h, kind, x.level))]; if (Math.round(x.min) !== Math.round(x.max)) out.push(t(h, "between {a} and {b}", { a: Math.round(x.min).toLocaleString(loc(h)), b: value(h, kind, x.max) }));
  return out;
}
/** The frame of the drawing: at least what is ordinary, and the whole day. */
export function frame(kind, r) {
  const [a, b, step] = FRAME[kind], known = r.hours.filter((x) => x.v != null); let lo = Math.min(a, ...known.map((x) => Math.floor(x.min / step) * step)), hi = Math.max(b, ...known.map((x) => Math.ceil(x.max / step) * step));
  if (kind === "humidity") { lo = Math.max(0, lo); hi = Math.min(100, hi); } return [lo, hi];
}
function plotHtml(h, E, a, r, at) {
  const kind = a.kind, [lo, hi] = frame(kind, r), pc = (v) => (((Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)) * 100).toFixed(2), n = (v) => v.toLocaleString(loc(h)), words = hourWords(h, E, kind, r, at, a.now);
  const lim = LINE[kind].filter(([k]) => a.limits[k] > lo && a.limits[k] < hi), d = { hours: r.hours, index: a.index, now: a.now }, gap = r.hours.some((x) => x.v == null && x.to <= a.now);
  const cols = r.hours.map((x, i) => `<i class="${i === at ? "on" : ""}">${x.v != null ? `<em style="bottom:${pc(x.min)}%;height:${(pc(x.max) - pc(x.min)).toFixed(2)}%"></em><q class="${x.partial ? "part" : ""}" style="bottom:${pc(x.v)}%"></q>` : x.to <= a.now ? "<s>×</s>" : ""}</i>`).join("");
  // The numbers beside the drawing: the ends and the limits, but not a limit so near an end that they would stand on each other.
  const marks = [[0, n(hi) + (kind === "humidity" ? " %" : "")], [100, n(lo), true]], seen = [0, 100]; for (const [k] of lim) { const y = 100 - pc(a.limits[k]); if (seen.every((q) => Math.abs(q - y) >= 16)) { marks.push([y, n(a.limits[k])]); seen.push(y); } }
  return `<div class="plot" role="slider" tabindex="0" data-of="${kind}" aria-label="${esc(t(h, HOURS[kind]))}" aria-valuemin="0" aria-valuemax="${r.hours.length - 1}" aria-valuenow="${at}" aria-valuetext="${esc(words.join(", "))}"><div class="draw">${E.lines(marks)}${lim.map(([k]) => `<div class="lim" style="top:${(100 - pc(a.limits[k])).toFixed(2)}%"></div>`).join("")}<div class="cols">${cols}</div>${E.nowLine(d)}</div><div class="hrs" aria-hidden="true">${E.axis(d)}</div></div>
    <p class="read" aria-hidden="true">${words.map((s, i) => (i ? `<span>${esc(s)}</span>` : `<b>${esc(s)}</b>`)).join("")}</p>
    <ul class="key"><li><i class="dot" aria-hidden="true"></i>${esc(t(h, "Average of the hour"))}</li><li><i class="run" aria-hidden="true"></i>${esc(t(h, "Lowest to highest"))}</li>${lim.map(([k, s]) => `<li><i class="lm" aria-hidden="true"></i>${esc(t(h, s, { v: value(h, kind, a.limits[k]) }))}</li>`).join("")}${gap ? `<li><i aria-hidden="true">×</i>${esc(t(h, "The value is missing"))}</li>` : ""}</ul>`;
}
function tableHtml(h, E, a, r, open) {
  const cell = (v) => `<td>${v == null ? `<span aria-label="${esc(t(h, "no value"))}">–</span>` : esc(Math.round(v).toLocaleString(loc(h)))}</td>`;
  return `<details data-fold="table" data-of="${a.kind}"${open ? " open" : ""}><summary>${esc(t(h, "Show as table"))}</summary><div class="scroll" role="region" tabindex="0" aria-label="${esc(t(h, HOURS[a.kind]))}"><table><caption>${esc(t(h, NAME[a.kind]))}, ${UNIT[a.kind]}</caption><thead><tr>${["Hour", "The air", "Average", "Lowest", "Highest"].map((s, i) => `<th scope="col"${i === 1 ? ' class="w"' : ""}>${esc(t(h, s))}</th>`).join("")}</tr></thead><tbody>${r.hours.map((x) => `<tr${x.partial ? ' aria-current="time"' : ""}><th scope="row">${esc(E.span(h, x))}</th><td class="w">${x.level ? esc(levelWord(h, a.kind, x.level)) : `<span aria-label="${esc(t(h, "no value"))}">–</span>`}</td>${cell(x.v)}${cell(x.min)}${cell(x.max)}</tr>`).join("")}</tbody></table></div></details>`;
}
/** One kind over the day. a: from airDay() with this room alone; E: dashboard-energy.js. */
export function kindHtml(h, E, kind, e, a, { at = null, open = false } = {}) {
  const n = airNow(h, kind, e), r = a && a.rooms[0], head = `<h2>${esc(t(h, NAME[kind]))}</h2><p class="sum"><b>${esc(n.v == null ? t(h, "Not responding") : value(h, kind, n.v))}</b>${n.v == null ? "" : `<span>${esc(levelWord(h, kind, n.level))}</span>`}</p>`;
  if (!a) return `${head}<p class="dim" role="status">${esc(t(h, "Loading …"))}</p>`;
  if (a.state !== "ok") return `${head}<p class="dim">${esc(t(h, a.state === "nodata" ? "The sensor has no history from today yet." : a.state === "unsupported" ? "The history needs Home Assistant." : "The history could not be fetched."))}</p>${a.state === "error" ? `<button type="button" class="btn chip" data-air-again>${esc(t(h, "Try again"))}</button>` : ""}`;
  const known = r.hours.filter((x) => x.v != null).length, clock = (x) => hhmm(h, x.t), notes = []; if (a.stale) notes.push(t(h, "The latest values could not be fetched. This is what was known before.")); if (r.missing) notes.push(t(h, r.missing === 1 ? "1 hour today has no value." : "{n} hours today have no value.", { n: r.missing }));
  const day = r.over ? t(h, kind === "co2" ? "Stuffy or poor air in {n} of {m} hours today." : "Too dry or too damp in {n} of {m} hours today.", { n: r.over, m: known }) : t(h, kind === "co2" ? "Good air in every hour measured today." : "Good humidity in every hour measured today.");
  return `${head}<p class="dim">${esc(day)} ${esc(t(h, "Highest {a} around {k}, lowest {b} around {l}.", { a: value(h, kind, r.high.v), k: clock(r.high), b: value(h, kind, r.low.v), l: clock(r.low) }))}</p>${plotHtml(h, E, a, r, at == null ? Math.max(0, a.index) : Math.min(at, r.hours.length - 1))}${tableHtml(h, E, a, r, open)}${notes.map((s) => `<p class="note">${esc(s)}</p>`).join("")}`;
}

/** The day of one room. on: { redraw(), closed(id) } */
export class AirPage {
  constructor(el, on) { this.el = el; this.on = on; this.open = false; this.room = null; this.is = {}; this.wired = false; }
  async show(id) {
    this.room = id; this.open = true; this.asked = 0; this.html = ""; this.failed = false; this.turn = (this.turn || 0) + 1; this.is = Object.fromEntries(KINDS.map((k) => [k, { a: null, at: null, open: false }])); this.on.redraw();
    if (!this.E) { try { this.E = await import("./dashboard-energy.js"); } catch (e) { console.error("windowlit: the drawing of the air", e); this.failed = true; } if (!this.wired && this.E) this.wire(); if (this.open) this.on.redraw(); }
  }
  wire() {
    this.wired = true; const st = document.createElement("style"); st.textContent = this.E.CSS; this.el.parentNode.insertBefore(st, this.el);
    const n = (k) => { const a = this.is[k] && this.is[k].a; return a && a.rooms[0] ? a.rooms[0].hours.length : 0; };
    this.E.wirePlot(this.el, { count: n, at: (k) => this.is[k].at ?? Math.max(0, this.is[k].a.index), pick: (k, i) => { if (!n(k)) return; const to = Math.max(0, Math.min(n(k) - 1, i)); if (to !== this.is[k].at) { this.is[k].at = to; this.on.redraw(); } } });
    this.el.addEventListener("toggle", (e) => { const d = e.target.dataset; if (d && d.fold === "table" && this.is[d.of]) this.is[d.of].open = e.target.open; }, true);
  }
  close() { if (!this.open) return; const id = this.room; this.open = false; this.turn++; this.on.closed(id); }
  again() { this.asked = 0; if (!this.E) return this.show(this.room); this.on.redraw(); }
  ask(h, r) {
    const now = Date.now(); if (now - this.asked < REFRESH) return; this.asked = now; const turn = this.turn;
    for (const k of KINDS) if (r[k]) airDay(h, k, [{ id: r.id, nameLabel: r.nameLabel, e: r[k] }], { now }).catch((e) => { console.error("windowlit: the air", e); return { kind: k, state: "error", rooms: [] }; }).then((a) => { if (turn !== this.turn || !this.open) return; const was = this.is[k].a; if (was && was.rooms[0] && a.rooms[0] && was.rooms[0].hours.length !== a.rooms[0].hours.length) this.is[k].at = null; this.is[k].a = a; this.on.redraw(); });
  }
  draw(h, list, lost) {
    const r = list.find((x) => x.id === this.room); if (!r) return this.close();   // the sensors have left the room
    if (!lost && this.E) this.ask(h, r);
    const told = lost ? t(h, "No connection. Last known {k}", { k: hhmm(h, lost) }) : "", body = this.failed ? `<p class="dim">${esc(t(h, "The view could not be loaded"))}</p><button type="button" class="btn" data-air-again>${esc(t(h, "Try again"))}</button>` : KINDS.filter((k) => r[k]).map((k) => `<section class="eln">${kindHtml(h, this.E, k, r[k], this.E && this.is[k].a, this.is[k])}</section>`).join("");
    const html = `<div class="top"><button type="button" class="round fill" data-air-back aria-label="${esc(t(h, "Back"))}">${icon("returnTo")}</button><h1 id="rooms-air">${esc(t(h, "The air in {a}", { a: r.nameLabel }))}</h1><p role="status">${esc(told)}</p></div>${body}`;
    if (html !== this.html) { this.html = html; morph(this.el, html); }
  }
}
