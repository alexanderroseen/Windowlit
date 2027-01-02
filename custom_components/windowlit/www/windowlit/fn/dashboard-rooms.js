import { INSET, nextArrow } from "./row-layout.js";
// The Rooms view: the same house as on Home, and beside it every room, the lit ones first. On a narrow card only the list is seen.
// Below the rooms: the air in those that measure humidity or carbon dioxide, and behind each its day (dashboard-air.js, fetched only when a room has such a sensor).
// A press on a room, in the list or in the house, opens the same room sheet: the one that belongs to the picture of the house (quick-room-sheet.js).
//   lines(h, rooms)              one line per room, in the order of roomStates
//   arrange(lines, before)       the groups; with "before" every room stays where it was
//   asItWas(h, lamps)            the calls that give each lamp back its brightness and colour
import { send } from "./send.js";
import { HomeView, tilesHtml, CSS as HOME_CSS } from "./dashboard-home.js";
import { temperatures, clock } from "./dashboard-state.js";
import { lines } from "./dashboard-lamps.js";
import { menuWord } from "./dashboard-card.js";
import { turnOffRoom } from "./quick-room-state.js";
import { choices, risky, question, outdated } from "./ask-first.js";
import { countWord } from "./quick-room-list.js";
import { crop } from "./quick-room-sheet.js";
import { DASH, isOn, lampRow, lampSwitch, roomWord, rowCss } from "./lamp-row.js";
import { icon } from "./icons.js";
import { phrases } from "./dashboard-names.js";
import { esc } from "./text.js";
import { t, hhmm, dateText, loc, listCard, why } from "./lang.js";
export { lines };

export const SETTLE_MS = 3e3, UNDO_MS = 12e3, ANSWER_MS = 8e3, ASK_MS = 20e3, LOOK_MS = 400;
const PIC_W = 60, PIC_H = 46;

export const CSS = HOME_CSS + `
  .home.rooms{position:relative}.rooms .rooms-c{flex:1;min-height:0;display:flex;flex-direction:column;padding:16px 0 0 ${INSET}}
  .rooms .rooms-h{flex:none;display:flex;align-items:center;gap:12px;padding-right:${INSET}}.rooms .rooms-h>div{flex:1;min-width:0}.rooms h1{margin:0;font-size:1.75rem;font-weight:600;line-height:1.15}.rooms .rooms-h p{margin:0;font-size:.9375rem;color:var(--d-dim)}
  .rooms .rooms-l{container-type:inline-size;flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;padding:0 ${INSET} 8px 0;scrollbar-width:thin;scrollbar-color:var(--d-edge) transparent}
  .rooms h2{margin:16px 0 2px;font-size:.9375rem;font-weight:600;color:var(--d-dim)}.rooms ul{margin:0;padding:0;list-style:none}
  .rooms li{display:flex;align-items:center;gap:12px;min-height:62px;border-top:1px solid var(--d-line)}.rooms li:first-child{border-top:0}${rowCss(".rooms", DASH)}
  .rooms li>.ln{flex:1;min-width:0;flex-wrap:nowrap}.rooms .ln .to[data-room]{min-width:0;min-height:56px;flex-wrap:nowrap}.rooms .ln .to[data-room] .n{min-width:0;overflow-wrap:anywhere}.big .rooms .ln .to[data-room]{flex-wrap:wrap}.big .rooms .ln .to[data-room] .n{min-width:min-content}
  @container (max-width:340px){.rooms .ln,.rooms .ln .to[data-room]{column-gap:6px}.rooms .ln:not(.on) .to[data-room] .v,.rooms li.quiet .to[data-room] .v{display:none}}   /* beside the house on a tablet: the name of a room stays in one piece. That it is off is said by the heading and the switch, and where a lamp does not answer that takes the place of the level */
  .rooms .pic{flex:none;position:relative;width:${PIC_W}px;height:${PIC_H}px;border-radius:10px;overflow:hidden;background:var(--d-inset);color:var(--d-dim);display:flex;align-items:center;justify-content:center}.rooms .pic img{position:absolute;max-width:none;display:block;-webkit-mask-size:100% 100%;mask-size:100% 100%;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat}
  .lost .rooms .sw{opacity:.5}
  .big .rooms .pic{display:none}
  @container (max-width:16rem){.rooms .rooms-l .pic{display:none}.rooms li>.ln{flex-wrap:wrap}.rooms .ln .to[data-room]{flex-wrap:wrap;min-width:min-content}.rooms .ln .to[data-room] .n{min-width:min-content;max-width:100%;overflow-wrap:break-word}}   /* large text in a narrow column, also on a phone on its side: whole words, and what does not fit goes to the next row */
  .rooms .rooms-l .none{display:none}.narrow .rooms .rooms-l .none{display:flex;flex-direction:column;align-items:flex-start;gap:10px;padding:20px 0}.narrow .rooms .rooms-l .none+.wait{display:none}   /* on a phone the frame of the house is not seen: the list says it */
  .low .rooms .rooms-c{padding:8px 0 0 ${INSET}}
  .narrow .home.rooms .right{display:block}.narrow .rooms .rooms-c{display:block;padding:0;background:none;border-radius:0}.narrow .rooms .rooms-h{padding:0}.narrow .rooms .rooms-l{overflow:visible;padding:0}
  .narrow .home.rooms .left{display:block;position:absolute;left:0;top:0;width:100%;height:300px;overflow:hidden;visibility:hidden;pointer-events:none}.narrow .home.rooms .house{height:max(480px,calc(var(--d-w,390px)*1.2));min-height:0;max-height:none}.narrow .rooms .left>:not(.house){display:none}
`;

/** row: the level stands beside it (lamp-row.js), so that all are off is not said twice. */
export function lineText(h, l, row = false) {
  const o = l.temperature === null ? [] : [new Intl.NumberFormat(loc(h), { maximumFractionDigits: 1 }).format(l.temperature).replace("-", "−") + "°"];
  if (!l.total) o.push(t(h, "no lights"));
  else if (l.on) o.push(l.quiet ? t(h, "{n} lit", { n: l.on }) : countWord(h, l.on));   // with lamps that do not answer the words are the short ones, as on Home: beside the picture there is room for two rows
  else if (l.off && (l.quiet || !row)) o.push(l.quiet ? t(h, "{n} off", { n: l.off }) : t(h, "off (light)"));
  if (l.quiet && l.on + l.off) o.push(t(h, "{n} not responding", { n: l.quiet }));
  else if (l.quiet) o.push(t(h, l.quiet === 1 ? "{n} light is not responding" : "{n} lights are not responding", { n: l.quiet }));
  return o.join(", ");
}

const groupOf = (l) => (l.on ? "lit" : l.off ? "off" : "other");   // a room without lamps, or where no lamp answers, is not said to be off
export const GROUPS = [["lit", "Lit now"], ["off", "Off (light)"], ["other", "Other rooms"]];
/** Which room stands where: { lit, off, other } with room ids. before: the places to keep; a room that is new comes last in its group. */
export function arrange(list, before) {
  const o = { lit: [], off: [], other: [] }, left = new Map(list.map((l) => [l.id, l]));
  if (before) for (const [g] of GROUPS) for (const id of before[g]) if (left.delete(id)) o[g].push(id);
  for (const l of left.values()) o[groupOf(l)].push(l.id);
  return o;
}

const COLOUR = { hs: "hs_color", rgb: "rgb_color", rgbw: "rgbw_color", rgbww: "rgbww_color", xy: "xy_color" };
/** One call per way of being lit: lamps that shone alike share one. */
export function asItWas(h, lamps) {
  const calls = new Map();
  for (const e of lamps) {
    const a = h.states[e].attributes || {}, m = a.color_mode, d = e.startsWith("light.") ? "light" : "homeassistant", data = {}, level = Number(a.brightness);
    if (d === "light") {
      if (a.brightness != null && level > 0) data[m === "white" ? "white" : "brightness"] = level;
      if (m === "color_temp" && Number(a.color_temp_kelvin) > 0) data.color_temp_kelvin = Number(a.color_temp_kelvin);
      else if (Array.isArray(a[COLOUR[m]])) data[COLOUR[m]] = [...a[COLOUR[m]]];
      if (a.effect && !/^(none|off)$/i.test(a.effect) && (a.effect_list || []).includes(a.effect)) data.effect = a.effect;
    }
    const k = d + JSON.stringify(data); if (!calls.has(k)) calls.set(k, { domain: d, service: "turn_on", data, target: { entity_id: [] } });
    calls.get(k).target.entity_id.push(e);
  }
  return [...calls.values()];
}

/** What the list remembers and does. on: { hass(), lost(), say(text, undo), redraw() }. Nothing here touches the page. */
export class RoomList {
  constructor(on, now = Date.now) { this.on = on; this.now = now; this.pending = new Map(); this.order = null; this.touched = 0; this.list = []; this.undo = null; this.asked = null; choices(on.hass()); }
  /** Someone is using the list: the rooms stay where they are until it has been left alone for ten seconds. */
  touch() { this.touched = this.now(); clearTimeout(this.rest); this.rest = setTimeout(() => this.on.redraw(), SETTLE_MS + 50); }
  opened() { this.touched = 0; this.order = null; }
  closed() { clearTimeout(this.rest); }
  read(h, rooms) {
    choices(h);
    this.list = lines(h, rooms);
    for (const l of this.list) if (this.pending.has(l.id) && this.pending.get(l.id).want === l.on > 0) this.settle(l.id);
    this.order = arrange(this.list, this.now() - this.touched < SETTLE_MS ? this.order : null);
    return this;
  }
  settle(id) { clearTimeout((this.pending.get(id) || {}).timer); this.pending.delete(id); }
  shown(l) { const p = this.pending.get(l.id); return p ? p.want : l.on > 0; }
  // A message never takes the way back with it: while Undo is offered it stands beside every other text as well.
  tell(text) { this.asked = null; const left = this.undo ? this.undo.until - this.now() : 0; this.on.say(text, left > 0 ? this.offer(left) : undefined); }
  offer(ms) { const u = this.undo; return { label: t(this.on.hass(), "Undo"), ms, run: () => this.restore(u) }; }
  send(c) { return Promise.resolve().then(() => send(this.on.hass(), c.domain, c.service, c.data, c.target, { hides: this.on.hides?.(), rooms: this.list.map((l) => ({ id: l.id, nameLabel: l.name, lights: l.usable })) })); }

  /** Something here must not go out without a question: it is asked where the messages stand, and "again" is done only when someone presses its button. */
  ask(h, ents, again) {
    const l = this.sure ? [] : risky(h, ents); if (!l.length) return false; const q = this.asked = question(h, l);
    this.on.say(`${q.q} ${q.text}`, { label: q.yes, ms: ASK_MS, run: () => { this.asked = null; if (outdated(this.on.hass(), q)) return; this.sure = true; try { return again(); } finally { this.sure = false; } } });
    const end = this.now() + ASK_MS, look = setInterval(() => {   // the lists of the tabs are read in ways of their own, so the question looks for itself
      if (this.asked === q && !outdated(this.on.hass(), q) && this.now() < end) return; clearInterval(look); if (this.asked === q) { this.asked = null; this.on.say(""); }
    }, LOOK_MS);
    return true;
  }
  toggle(id) {
    const h = this.on.hass(), l = this.list.find((x) => x.id === id); if (!l) return; this.touch();
    if (this.on.lost()) return this.tell(t(h, "No connection to Home Assistant"));
    if (!l.usable.length) return;
    const want = !this.shown(l); if (!want && this.ask(h, l.usable, () => this.toggle(id))) return; this.leave(l.usable); const c = want ? { domain: l.usable.every((e) => e.startsWith("light.")) ? "light" : "homeassistant", service: "turn_on", data: {}, target: { entity_id: l.usable } } : (turnOffRoom(h, l.usable) || { call: { domain: "homeassistant", service: "turn_off", data: {}, target: { entity_id: l.usable } } }).call;
    this.settle(id); const p = { want }; this.pending.set(id, p);
    p.timer = setTimeout(() => { if (this.pending.get(id) !== p) return; this.pending.delete(id); this.tell(t(this.on.hass(), "The lights in {a} did not answer", { a: l.name })); this.on.redraw(); }, ANSWER_MS);
    this.on.redraw();
    return this.send(c).catch((err) => { if (this.pending.get(id) === p) this.settle(id); this.tell(t(h, "Could not change {n}: {f}.", { n: l.name, f: why(err) })); this.on.redraw(); });
  }
  allOff() {
    const h = this.on.hass(); this.touch(); if (this.on.lost()) return this.tell(t(h, "No connection to Home Assistant"));
    const off = turnOffRoom(h, [...new Set(this.list.flatMap((l) => l.usable))]); if (!off || this.ask(h, off.call.target.entity_id, () => this.allOff())) return; this.asked = null;
    // Pressed again while some lamps are still going out: Undo still brings back the ones that went out first.
    const was = this.undo && this.undo.until > this.now() ? this.undo.calls : [], known = new Set(was.flatMap((c) => c.target.entity_id));
    const u = this.undo = { calls: [...was, ...asItWas(h, off.call.target.entity_id.filter((e) => !known.has(e)))], until: this.now() + UNDO_MS };
    for (const id of [...this.pending.keys()]) this.settle(id);
    this.on.say(t(h, "{n} lights turned off.", { n: off.count }), this.offer(UNDO_MS));
    clearTimeout((this.going || {}).timer); const g = this.going = { ids: new Set(u.calls.flatMap((c) => c.target.entity_id)), timer: setTimeout(() => this.lookAgain(g, u), ANSWER_MS) };
    return this.send(off.call).catch((err) => { clearTimeout(g.timer); if (this.undo === u) this.tell(t(h, "Could not turn off: {f}.", { f: why(err) })); });
  }
  /** Someone has lit these on purpose since: they are not lamps that stayed lit. Without ids: all of them. */
  leave(ids) { const g = this.going; if (!g) return; if (ids) for (const e of ids) g.ids.delete(e); else { clearTimeout(g.timer); this.going = null; } }
  // "12 lights turned off" was said before any lamp had answered. Those that are still lit are named, and there is time to press Undo again.
  lookAgain(g, u) {
    if (this.going !== g) return; this.going = null; if (this.on.lost()) return; const h = this.on.hass(), lit = this.list.filter((l) => l.usable.some((e) => g.ids.has(e) && isOn(h.states[e]))).map((l) => l.name); if (!lit.length) return;
    if (this.undo === u) u.until = this.now() + UNDO_MS; this.tell(t(h, "Still lit: {a}", { a: listCard(h, lit, 4) }));
  }
  restore(u) {
    const h = this.on.hass(); this.touch(); this.leave();
    if (this.on.lost()) { u.until = this.now() + UNDO_MS; this.undo = u; return this.tell(t(h, "No connection to Home Assistant")); }
    if (this.undo === u) this.undo = null; for (const id of [...this.pending.keys()]) this.settle(id);
    return Promise.allSettled(u.calls.map((c) => this.send(c))).then((r) => { const bad = r.find((x) => x.status === "rejected"); if (bad) this.tell(t(h, "Some lights could not be turned on again: {f}.", { f: why(bad.reason) })); });
  }
}

/** pic(id) -> { fa, src, lit } or null when the home has no picture: the house in the dark, and on top of it the light that is on in this room. */
export function thumb(l, pic) {
  const p = pic && pic(l.id); if (!p) return `<span class="pic">${icon("rooms")}</span>`;
  const c = crop(l.raw, p.fa, PIC_W, PIC_H, 0);
  const at = `width:${(100 / c.w).toFixed(2)}%;left:${((-c.x / c.w) * 100).toFixed(2)}%;top:${((-c.y / c.h) * 100).toFixed(2)}%`, img = (src, css = "") => `<img alt="" decoding="async" src="${esc(src)}" style="${at}${css && ";" + esc(css)}">`;
  return `<span class="pic">${img(p.src)}${p.lit ? img(p.lit.src, p.lit.css) : ""}</span>`;
}
export function headHtml(h, S, lost = 0) {
  const lamps = S.list.filter((l) => l.total), lit = lamps.filter((l) => l.on).length;
  return `<div><h1>${esc(menuWord(h, "Rooms"))}</h1><p>${lost ? esc(t(h, "No connection. Last known {k}", { k: clock(h, lost) })) : lamps.length ? esc(t(h, "Lit in {a} of {b} rooms", { a: lit, b: lamps.length })) : ""}</p></div>${lamps.length ? `<button type="button" class="btn" data-all${lit && !lost ? "" : ' aria-disabled="true"'}>${esc(t(h, "Turn everything off"))}</button>` : ""}`;
}
export function listHtml(h, S, pic, lost = 0) {
  const by = new Map(S.list.map((l) => [l.id, l]));
  const row = (id) => { const l = by.get(id), on = S.shown(l), busy = S.pending.has(id);
    return `<li${l.quiet ? ' class="quiet"' : ""}>${lampRow({ on, lead: thumb(l, pic), name: esc(l.name), note: phrases(lineText(h, l, l.usable.length > 0)), level: l.usable.length ? roomWord(h, l.usable, on) : "", open: `data-room="${esc(id)}" aria-haspopup="dialog"`, arrow: nextArrow(),
      sw: l.usable.length ? lampSwitch(on, `data-sw="${esc(id)}"`, t(h, "Lights in {a}", { a: l.name }), { busy, off: !!lost }) : "" })}</li>`; };
  return GROUPS.filter(([g]) => S.order[g].length).map(([g, name]) => `<h2>${esc(t(h, name))}</h2><ul>${S.order[g].map(row).join("")}</ul>`).join("");
}

export class RoomsView extends HomeView {
  constructor(card) {
    super(card); this.el.className = "home rooms"; this.pics = {};
    this.$(".right").innerHTML = `<section class="card rooms-c"><div class="rooms-h"></div><div class="rooms-l"></div><section class="rooms-a" aria-labelledby="rooms-air" hidden></section></section>`;
    this.S = new RoomList({ hass: () => card.hass, hides: () => card.hides, lost: () => !!card.lost, say: (text, undo) => card.say(text, undo), redraw: () => { if (this.seen) card.redraw(); } });
    for (const ev of ["pointerdown", "keydown", "wheel", "touchmove"]) this.$(".right").addEventListener(ev, () => this.S.touch(), { passive: true });
  }
  // The frame also says "show" when Back closes a dialog on this tab: then nothing is put in a new order.
  show() { if (this.seen) return; this.seen = true; this.S.opened(); }
  hide() { this.seen = false; this.airAll = false; this.S.closed(); if (this.air) this.air.close(); if (this.many) this.many.close(); }
  /** The rooms that measure the air. The module is fetched the first time a home turns out to have such a sensor. */
  airList(h, rooms, minute) {
    if (this.airOf !== h.entities || this.airStates !== Object.keys(h.states).length) { this.airOf = h.entities; this.airStates = Object.keys(h.states).length; this.airKey = ""; this.hasAir = Object.values(h.states).some((s) => /^(humidity|carbon_dioxide)$/.test((s.attributes || {}).device_class || "")); }
    if (!this.hasAir) return [];
    if (!this.airLib) {
      this.airLoad ||= import("./dashboard-air.js").then((m) => {
        this.airLib = m; const st = document.createElement("style"); st.textContent = m.CSS; this.el.prepend(st);
        this.air = this.dialog = new m.AirPage(this.$(".rooms-a"), { redraw: () => { if (this.seen) this.card.redraw(); }, closed: (id) => this.airClosed(id) }); if (this.seen) this.card.redraw();
      }).catch((e) => { this.airLoad = null; console.error("windowlit: the air in the rooms", e); });
      return [];
    }
    const key = minute + "|" + rooms.map((r) => [r.id, r.area_id, r.nameLabel, ...(r.lights || [])].join()).join("|"); if (key !== this.airKey) { this.airKey = key; this.airs = this.airLib.airRooms(h, rooms); } return this.airs;
  }
  airShown(on) { this.$(".rooms-c").classList.toggle("in", on); this.$(".rooms-a").hidden = !on; }
  openAir(id) { this.air.show(id); this.airShown(true); this.airTop = [this.main().scrollTop, this.$(".rooms-l").scrollTop]; this.main().scrollTop = 0; this.$(".rooms-a").scrollTop = 0; this.$("[data-air-back]")?.focus(); }
  airClosed(id) { this.airShown(false); if (!this.seen) return; [this.main().scrollTop, this.$(".rooms-l").scrollTop] = this.airTop || [0, 0]; [...this.el.querySelectorAll("[data-air]")].find((b) => b.dataset.air === id)?.focus({ preventScroll: true }); }
  main() { return this.el.parentNode || this.el; }
  picture(id) { const p = this.house && this.house.roomPicture(id); if (p) this.pics[id] = p; return p || this.pics[id] || null; }   // the last one stays while the house changes between section and plan

  draw(h, lost, force = true) {
    const c = this.card.config, now = Date.now(), k = this.house, f = this.few.take(h, now), minute = Math.floor(now / 6e4), due = !this.S.list.length || (k && k.sheetOpen);
    if (lost) this.cut = true; else if (this.cut) { this.cut = false; if (this.failed) this.load(); }
    if (!force && !due && !f.own && !f.house && minute === this.minute) return; this.minute = minute;   // most changes in a home mean nothing here
    if (k && !lost && k.hass !== h) k.hass = h; this.nothing(h); this.$(".house").inert = !!lost;
    const temps = temperatures(h, c).map((x) => `<span class="v">${icon(x.icon)}<span><b>${esc(x.value)}</b> <i>${esc(x.label)}</i></span></span>`).join("");
    this.put(".time", `<b class="k">${esc(hhmm(h, now))}</b><span class="d">${esc(dateText(h, now, { weekday: "long", day: "numeric", month: "long" }))}</span><span class="temps">${temps}</span>`);
    this.put(".tiles", tilesHtml(h, c, now, lost));
    if (k && k.sheetOpen) this.S.touch();   // someone is in a room: the list behind it waits
    const rooms = k && k.rooms; if (!rooms || !rooms.length) { const s = this.bare || now - (this.since ||= now) > 8e3 ? "There are no rooms to show. They come from the picture of the house." : "Loading the rooms …";
      this.S.list = []; this.S.order = null; this.put(".rooms-h", headHtml(h, this.S)); return this.put(".rooms-l", this.failed ? this.againHtml("The rooms could not be loaded") : `${this.bare ? this.noneHtml(h) : ""}<p class="wait">${esc(t(h, s))}</p>`); }
    this.S.read(h, rooms); this.put(".rooms-h", headHtml(h, this.S, lost)); const airs = this.airList(h, rooms, minute); this.list(listHtml(h, this.S, (id) => this.picture(id), lost) + (this.airLib ? this.airLib.rowsHtml(h, airs, lost, this.airAll) : ""));
    if (this.air && this.air.open) this.air.draw(h, airs, lost);
  }
  // The rows are reused in their new order, so the keyboard's place follows the room and not the row.
  list(html) {
    if (this.html[".rooms-l"] === html) return; const at = this.el.getRootNode().activeElement, d = at && this.$(".rooms-l").contains(at) ? at.dataset : null, key = d && (d.room !== undefined ? ["room", d.room] : ["sw", d.sw]);
    this.put(".rooms-l", html); if (!key || at.dataset[key[0]] === key[1]) return;
    const to = [...this.el.querySelectorAll(`[data-${key[0]}]`)].find((b) => b.dataset[key[0]] === key[1]); if (to) to.focus();
  }
  click(ev) {
    const b = ev.target.closest("button"); if (!b || b.dataset.again !== undefined || !this.$(".right").contains(b)) return super.click(ev);
    if (b.getAttribute("aria-disabled") === "true" && !this.card.lost) return;
    if (b.dataset.make !== undefined) return this.make();
    if (b.dataset.all !== undefined) return this.S.allOff();
    if (b.dataset.sw !== undefined) return this.S.toggle(b.dataset.sw);
    if (b.dataset.fold !== undefined) { this.airAll = !this.airAll; this.S.touch(); return this.card.redraw(); }
    if (b.dataset.airBack !== undefined) return this.air.close(); if (b.dataset.airAgain !== undefined) return this.air.again();
    if (b.dataset.air !== undefined) return this.card.lost ? this.S.tell(t(this.card.hass, "No connection to Home Assistant")) : this.openAir(b.dataset.air);
    if (b.dataset.room === undefined) return;
    if (this.card.lost) return this.S.tell(t(this.card.hass, "No connection to Home Assistant"));
    this.S.touch(); this.house.openRoom(b.dataset.room, b);
  }
}
export const open = (card) => new RoomsView(card);
