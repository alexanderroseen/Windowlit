// The Home view: the house as finished pictures (the quick card itself, no 3D), and beside it what the house has to say.
import { Few, homeNow, people, temperatures, departures, player, number, clock, dead, entry, entries } from "./dashboard-state.js";
import { Split, rows, outdoorLamps, drawnOutside, lampSum, lampsFrom, lampWords } from "./dashboard-lamps.js";
import { morph } from "./quick-morph.js";
import { icon } from "./icons.js";
import { esc } from "./text.js";
import { t, hhmm, loc } from "./lang.js";

export const HOUSE = "windowlit-quick-card";
const ANSWER_MS = 15e3, RETRY_MS = 10e3, UNDO_MS = 7e3, CAMERA_MS = 10e3, AWAKE_MS = 5 * 60e3, REST_MS = 60e3, WEEK = 7 * 864e5;

export const CSS = `
  .home{height:100%;box-sizing:border-box;display:grid;grid-template-columns:minmax(0,648fr) minmax(0,328fr);gap:16px;padding:16px}
  .home .left,.home .right{min-width:0;min-height:0;display:flex;flex-direction:column;gap:12px;overflow:auto;scrollbar-width:thin;scrollbar-color:var(--d-edge) transparent}
  .home .time{flex:none;display:flex;align-items:center;gap:14px;min-height:52px;padding:0 4px}.home .time b.k{font-size:2.5rem;font-weight:600;line-height:1}.home .time .d{flex:1;min-width:0;color:var(--d-dim)}
  .home .temps{display:flex;flex-wrap:wrap;gap:4px 20px}.home .temps span.v{display:flex;align-items:center;gap:6px;white-space:nowrap}.home .temps b{font-weight:600}.home .temps i{font-style:normal;color:var(--d-dim);font-size:.9375rem}
  .home .house{flex:1 1 0;min-height:200px;max-height:calc((var(--d-w,1024px) - 48px)*.4426);position:relative;border-radius:20px;overflow:hidden;background:var(--d-card)}.home .house>*{position:absolute;inset:0;--sg-r-stor:20px}
  .home .tiles{flex:1 0 auto;max-height:160px;max-height:max(160px,10rem);display:flex;gap:12px}.home .tiles:empty{display:none}
  .home .tile{flex:1;min-width:0;padding:12px 14px;display:flex;flex-direction:column;justify-content:center}.home .tile .n{display:flex;align-items:center;gap:8px;font-size:.9375rem;color:var(--d-dim)}.home .tile .n svg{width:18px;height:18px}
  .home .tile b{font-size:1.25rem;font-weight:600;margin-top:4px}.home .tile small,.home .play small{font-size:.9375rem;color:var(--d-dim)}
  .home .play{flex:2.1;min-width:0;padding:8px 10px 8px 16px;display:flex;align-items:center;gap:4px}.home .play .w{flex:1;min-width:0}.home .play .w>*{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.home .play b{font-weight:600}
  .home .state{flex:none;display:flex;flex-direction:column;gap:12px}.home .state .card{padding:0 16px 4px}.home .head{padding:14px 0 7px}.home .head h1{margin:0;font-size:1.375rem;font-weight:600;line-height:1.2;text-wrap:balance}.home .head p{margin:2px 0 0;font-size:.9375rem;color:var(--d-dim)}
  .home .row{display:flex;align-items:center;gap:12px;min-height:49px;width:100%;box-sizing:border-box;padding:4px 0;margin:0;border:0;border-top:1px solid var(--d-line);background:none;color:inherit;font:inherit;text-align:left}
  .home .row>.sg-i{color:var(--d-dim)}.home .row .n{flex:1;min-width:min-content;font-weight:500;overflow-wrap:break-word}.home .row .v{min-width:0;color:var(--d-dim);font-size:.9375rem;text-align:right}.home .row>.sg-i.ok{width:20px;height:20px;color:var(--d-text)}.home .row>.sg-i.go{width:18px;height:18px}.home .row>.sg-i.lit{color:var(--d-lit)}
  .home .rest .row:first-child{border-top:0}.home .row.all .n{flex:none}.home .row.all .v{flex:1}
  .home .act{display:flex;align-items:center;gap:12px;min-height:60px;border-top:1px solid var(--d-line)}.home .act .more{flex:1;min-width:0;display:flex;align-items:center;gap:12px;min-height:56px;padding:4px 0;border:0;background:none;color:inherit;font:inherit;text-align:left}
  .home .act .more>.sg-i{color:var(--d-dim)}.home .act .more span{min-width:0}.home .act b{display:block;font-weight:500;overflow-wrap:anywhere}.home .act small{display:block;font-size:.9375rem;color:var(--d-dim)}.home .act.alert .sg-i,.home .act.alert small{color:var(--d-alert)}
  .home .people{flex:none;padding:10px 8px;display:flex}.home .people:empty{display:none}.home .who{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;text-align:center;gap:2px;font-size:.9375rem}.home .who>*{max-width:100%;overflow:hidden;text-overflow:ellipsis}
  .home .who i{width:36px;height:36px;box-sizing:border-box;border-radius:50%;border:2px solid var(--d-text);background:var(--d-inset);display:flex;align-items:center;justify-content:center;font-style:normal;font-weight:600}.home .who.away i{border:2px dashed var(--d-edge)}.home .who i svg{width:18px;height:18px}
  .home .who b{font-weight:500}.home .who small{font-size:.9375rem;color:var(--d-dim)}
  .home .cam{flex:1 1 88px;min-height:88px;max-height:260px;position:relative;padding:0;border:0;border-radius:20px;overflow:hidden;background:var(--d-inset);color:var(--d-dim);font:inherit}.home .cam[hidden]{display:none}
  .home .cam img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.home .cam img:not([src]){display:none}.home .cam .c{position:absolute;left:10px;bottom:10px;background:rgba(18,18,18,.86);color:#ecebe8;border-radius:10px;padding:3px 9px;font-size:.9375rem}
  .lost .home .house,.lost .home .cam img,.lost .home .play svg,.lost .home .row>svg,.lost .home .act svg{opacity:.55}.home .head h1:focus{outline:3px solid var(--d-main);outline-offset:2px;border-radius:4px}
  .narrow .home{display:flex;flex-direction:column;gap:12px;height:auto;min-height:100%}.narrow .home .left,.narrow .home .right{display:contents}.narrow .home .time .k,.narrow .home .time .d{display:none}.narrow .home .time{order:1;min-height:24px}
  .narrow .home .house{order:3;flex:none;height:min(calc((var(--d-w,390px) - 32px)*1.3333),calc(var(--d-h,800px)*.64));min-height:260px;max-height:none}.narrow .home .state{order:4}.narrow .home .people{order:5}.narrow .home .cam{order:6;flex:none;height:200px}.narrow .home .tiles{order:7;flex:none;max-height:none;flex-wrap:wrap}.narrow .home .play{flex:1 0 100%;box-sizing:border-box}
  .narrow .home[data-tone=todo] .state,.narrow .home[data-tone=silent] .state,.narrow .home[data-tone=lost] .state{order:2}
`;

const OFF = ' aria-disabled="true"';
const row = (r, h, lost) => { const inner = `${icon(r.icon, { cls: r.lit ? "lit" : "" })}<span class="n">${esc(r.name)}</span><span class="v">${esc(r.value)}</span>${r.ok ? icon("trestle", { cls: "ok" }) : r.go || r.ent || r.tell ? icon("pil-h", { cls: "go" }) : ""}`;
  return r.go || r.ent || r.tell ? `<button type="button" class="row" data-id="${esc(r.id)}" ${r.go ? `data-go="${r.go}"` : r.tell ? `data-tell="${esc(r.tell)}"` : `data-more="${esc(r.ent)}"`}${lost && !r.go ? OFF : ""}>${inner}</button>` : `<div class="row${r.id === "rest" ? " all" : ""}">${inner}</div>`; };
const act = (r, lost) => `<div class="act ${r.tone}"><button type="button" class="more" data-more="${esc(r.ent)}"${lost ? OFF : ""}>${icon(r.icon)}<span><b>${esc(r.name)}</b>${r.text ? `<small>${esc(r.text)}</small>` : ""}</span></button>${r.button ? `<button type="button" class="btn${r.button.primary ? " main" : ""}" data-act="${r.button.act}" data-e="${esc(r.ent)}" aria-label="${esc(r.button.label)}: ${esc(r.name)}"${r.busy ? OFF + ' aria-busy="true"' : lost ? OFF : ""}>${esc(r.button.label)}</button>` : ""}</div>`;

/** The state card(s): the headline first, then what needs someone, then what is fine. lamps: from lampSum(), a number (those lit in the rooms), or null while the rooms are not known. */
export function stateHtml(h, s, lamps, lost = "") {
  const L = typeof lamps === "number" ? lampsFrom(h, lamps) : lamps, lamp = { id: "lamps", icon: "lampItem", lit: !!L && L.on + L.out + L.other > 0, name: t(h, "Lights"), value: L ? lampWords(h, L, true) : "–", go: "lighting" };
  const head = (a, b) => `<div class="head" role="status"><h1 tabindex="-1">${esc(a)}</h1>${b ? `<p>${esc(b)}</p>` : ""}</div>`;
  if (lost) return `<div class="card">${head(t(h, "No contact with Home Assistant"), t(h, "This is how it was {k}. The buttons work again when the contact is back.", { k: lost }))}${s.urgent.map((r) => act(r, true)).join("")}${[...s.calm.map((r) => ({ ...r, ok: false })), lamp, ...s.extra].map((r) => row(r, h, true)).join("")}</div>`;
  const top = head(s.title, s.under);
  if (s.tone === "todo") { const rest = s.extra.map((r) => (r.icon === "parcel" ? r.name + ": " + r.value : r.name + " " + r.value.toLowerCase())).join(", ");
    return `<div class="card">${top}${s.urgent.map((r) => act(r)).join("")}</div><div class="card rest">${row(lamp, h)}${s.calm.length && !s.urgent.some((r) => r.id === "alarm" || r.kind === "alarm") ? row({ id: "rest", icon: "trestle", name: t(h, "The rest is calm"), value: rest }, h) : [...s.calm, ...s.extra].map((r) => row(r, h)).join("")}</div>`; }
  return `<div class="card">${top}${s.urgent.map((r) => act(r)).join("")}${[...s.calm, lamp, ...s.extra, ...(s.urgent.length || !s.tasks ? [] : [s.tasks])].map((r) => row(r, h)).join("")}</div>`;
}

export function tilesHtml(h, c, now, lost = 0) {
  const tile = (ik, name, a, b) => `<div class="card tile"><span class="n">${icon(ik)}${esc(name)}</span><b>${esc(a)}</b><small>${esc(b)}</small></div>`, p = player(h, c);
  const btn = (a, ik, label, on, bg = "") => (on ? `<button type="button" class="round${bg}" data-act="${a}" data-e="${esc(p.ent)}" aria-label="${esc(label)}"${lost ? OFF : ""}>${icon(ik)}</button>` : "");
  const there = entries(c.media).filter((x) => h.states[x.entity]), silent = there.length > 0 && there.every((x) => dead(h, x.entity));
  const play = !entries1(c.media) ? "" : p ? `<div class="card play"><span class="w"><small>${esc(p.room)}</small><b>${esc(p.title)}</b><small>${esc(p.artist)}</small></span>${btn("previous", "previous", t(h, "Previous track"), p.previous)}${btn("play", p.playing ? "pause" : "play", t(h, p.playing ? "Pause" : "Play"), p.pause, " fill")}${btn("next", "next", t(h, "Next track"), p.next)}</div>`
    : `<div class="card play"><span class="w"><small>${esc(t(h, "Music"))}</small><b>${esc(t(h, silent ? "Not responding" : "Nothing is playing"))}</b></span></div>`;
  const b = c.bus && departures(h, c.bus, now), e = c.energy || {}, power = entry(e.power), cost = entry(e.cost);
  return play + (b ? tile("bus", c.bus.name || t(h, "Bus"), b.now, b.then) : "") + (power ? tile("lightning", t(h, "Power now"), dead(h, power.entity) ? t(h, "Not responding") : number(h, power.entity), cost && !dead(h, cost.entity) ? t(h, "{v} in {m}", { v: number(h, cost.entity), m: new Date(now).toLocaleDateString(loc(h), { month: "short" }).replace(".", "") }) : "") : "");
}
const entries1 = (m) => !!(m && (Array.isArray(m) ? m.length : 1));

export const peopleHtml = (h, c) => people(h, c).map((p) => `<div class="who${p.home ? "" : " away"}"><i aria-hidden="true">${p.car ? icon("car") : esc([...p.name][0] || "?")}</i><b>${esc(p.name)}</b><small>${esc(p.text)}</small></div>`).join("");

export function houseConfig(c) {
  const own = c.house || {}, image = { aspect: "fill", fit: "contain", names: false, weather_chip: false, weather: false, effects: "off", room_sheet: "picture", hide: ["people", "climate", "warnings", "latest_event", "names_button", "zoom_buttons", "lamp_button", "lamp_dots"], ...own.image };
  return { title: "", layout: "image_only", ...own, image, ...(c.view3d ? { footer: { view3d: c.view3d } } : {}) };
}

/** What a silent lock or door said last. The recorder knows; without it the row says since when there has been no answer. */
export async function lastWords(h, ents, now = Date.now()) {
  const r = await h.callWS({ type: "history/history_during_period", start_time: new Date(now - WEEK).toISOString(), end_time: new Date(now).toISOString(), entity_ids: ents, minimal_response: true, no_attributes: true, significant_changes_only: false }), out = new Map();
  for (const e of ents) { const l = (r && r[e]) || []; for (let i = l.length - 1; i >= 0; i--) { const s = l[i].s; if (s === "unavailable" || s === "unknown" || s === undefined) continue; const next = l[i + 1] || l[i]; out.set(e, { state: s, at: (next.lu || next.lc) * 1000 }); break; } }
  return out;
}

export class HomeView {
  constructor(card) {
    this.card = card; this.last = new Map(); this.pending = new Map(); this.asked = new Set(); this.html = {}; this.few = new Few(card.config, card.seen); this.split = new Split();
    const el = this.el = document.createElement("div"); el.className = "home";
    el.innerHTML = `<div class="left"><div class="time"></div><div class="house"></div><div class="tiles"></div></div><div class="right"><div class="state"></div><div class="card people"></div><button type="button" class="cam" aria-label="${esc(t(card.hass, "Camera"))}" hidden><img alt=""><span class="c"></span></button></div>`;
    this.$ = (s) => el.querySelector(s);
    // The rows are reused, so a button can become another row's while a finger is on it: such a press is not meant for what stands there now.
    const key = (b) => (b ? [b.dataset.act, b.dataset.e, b.dataset.more, b.dataset.go].join() : ""); el.addEventListener("pointerdown", (ev) => { this.down = key(ev.target.closest("button")); });
    el.addEventListener("click", (ev) => { const d = this.down; this.down = null; if (d && ev.detail !== 0 && d !== key(ev.target.closest("button"))) return; this.click(ev); });
    const cam = this.$(".cam img"); this.cam = cam;
  }
  async start() { await this.load(); }
  /** Fetches the house. It is asked for again by a press, and by itself when the contact is back. */
  async load() {
    if (this.house || this.loading) return; this.loading = true; this.failed = false;
    try { await import("./quick-card.js"); await customElements.whenDefined(HOUSE); } catch (e) { console.error("windowlit dashboard:", e); this.failed = true; this.loading = false; this.$(".house").innerHTML = this.againHtml("The house could not be loaded"); return this.card.redraw(); }
    this.loading = false; this.$(".house").replaceChildren(); const k = this.house = document.createElement(HOUSE); k.setConfig(houseConfig(this.card.config)); if (this.card.hass) k.hass = this.card.hass; this.$(".house").append(k);
    drawnOutside(this.card, () => this.house).then((l) => { this.card.drawn = l; this.outsideKnown = true; this.card.redraw(); });
    [400, 1500, 4000].forEach((ms) => setTimeout(() => this.card.redraw(), ms));   // the house reads its rooms after it is drawn: then the number of lit lamps is known
    this.card.redraw();
  }
  againHtml(s) { const h = this.card.hass; return `<div class="wait"><p>${esc(t(h, s))}</p><button type="button" class="btn" data-again>${esc(t(h, "Try again"))}</button></div>`; }
  // Some browsers remember that a file could not be fetched. Then only a new page helps.
  async again() { await this.load(); if (this.failed && !this.card.lost) location.reload?.(); }
  show() { this.woken = Date.now(); this.late = 0; this.snap(); clearInterval(this.camT); this.camT = setInterval(() => this.beat(), CAMERA_MS); }
  hide() { clearInterval(this.camT); }
  // Every ten seconds while someone is there, once a minute when nobody has touched the page for five minutes: the wall is alone most of the day.
  beat() {
    const now = Date.now(); if (this.snapping) { if (++this.late < 2) return; this.unanswered(); }   // twenty seconds without a picture or a no
    if (now - Math.max(this.woken || 0, this.card.touched || 0) > AWAKE_MS && now - (this.askedAt || 0) < REST_MS - 500) return; this.snap();
  }

  /** The lamps outside, by the setting, the picture of the plot and the areas. */
  outside(h, rooms) {
    const k = this.outKey, d = this.card.drawn || []; if (k && k.e === h.entities && k.a === h.areas && k.r === rooms && k.d === this.card.drawn) return k.v;
    const v = outdoorLamps(h, rooms, { chosen: this.card.config.outdoor, drawn: d }); this.outKey = { e: h.entities, a: h.areas, r: rooms, d: this.card.drawn, v }; return v;
  }
  put(sel, html) { if (this.html[sel] === html) return; this.html[sel] = html; morph(this.$(sel), html); }
  // Worked out only when something in the house has changed: a power reading has nothing to do with the lamps.
  lamps(h, changed) {
    const R = this.house && this.house.rooms; if (!R) return null; if (!changed && this.sum && this.sumOf === R) return this.sum;
    const out = this.outside(h, R); this.sumOf = R; return (this.sum = lampSum(h, rows(h, R, out, this.split), out));
  }
  draw(full, lost, force = true) {
    const c = this.card.config, now = Date.now(), lang = loc(full), f = this.few.take(full, now), h = f.h, minute = Math.floor(now / 6e4), sheet = this.house && this.house._sheet;
    if (this.house && !lost && (f.house || sheet || force)) this.house.hass = full;   // an open room shows more than the picture does: then it follows everything
    if (lost) this.cut = true; else if (this.cut) { this.cut = false; if (this.failed) this.load(); }
    if (!force && !f.own && !f.house && minute === this.minute) return; this.minute = minute;
    this.$(".house").inert = !!lost;
    for (const [e, p] of this.pending) if (p.met(h)) this.settle(e);
    const s = this.state = homeNow(h, c, { start: f.start, indoor: this.card.indoor, last: this.last, pending: this.pending, now });
    this.askLast(h, s); this.el.dataset.tone = lost ? "lost" : s.tone;
    this.stay(() => this.put(".state", stateHtml(h, s, this.lamps(full, f.house || force || sheet), lost ? clock(h, lost, now) : "")));
    const temps = temperatures(h, c).map((x) => `<span class="v">${icon(x.icon)}<span><b>${esc(x.value)}</b> <i>${esc(x.label)}</i></span></span>`).join("");
    this.put(".time", `<b class="k">${esc(hhmm(h, now))}</b><span class="d">${esc(new Date(now).toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long" }))}</span><span class="temps">${temps}</span>`);
    this.put(".tiles", tilesHtml(h, c, now, lost)); this.put(".people", peopleHtml(h, c)); if (lost) this.$(".cam").setAttribute("aria-disabled", "true"); else this.$(".cam").removeAttribute("aria-disabled");
    const cam = entry(c.camera); this.$(".cam").hidden = !cam; if (cam && !this.cam.src && !this.snapping) this.snap();
  }
  // The rows are reused, and one can go away under the keyboard's place: it follows its button, else it goes to the next one, else to the headline.
  stay(put) {
    const box = this.$(".state"), root = this.el.getRootNode(), key = (b) => (b && b.dataset ? [b.dataset.act, b.dataset.e, b.dataset.more, b.dataset.go].join() : ""), at = root && root.activeElement, all = () => [...box.querySelectorAll("button")];
    if (!at || !box.contains(at)) return put(); const was = key(at), i = all().indexOf(at); put(); if (i < 0 || (at.isConnected && key(at) === was)) return;
    const l = all(), to = l.find((b) => key(b) === was) || l[Math.min(i, l.length - 1)] || this.$("h1"); if (to) to.focus();
  }
  askLast(h, s) {
    const quiet = s.urgent.filter((r) => r.quiet && h.states[r.ent]).map((r) => r.ent), now = new Set(quiet);
    for (const e of this.asked) if (!now.has(e)) { this.asked.delete(e); this.last.delete(e); }
    const fresh = quiet.filter((e) => !this.asked.has(e)); if (!fresh.length || !h.callWS) return;
    fresh.forEach((e) => this.asked.add(e));
    lastWords(h, fresh).then((m) => { m.forEach((v, e) => this.last.set(e, v)); this.card.redraw(); }).catch(() => {});
  }
  // A still every ten seconds, and only while someone can see it. The label says when it was taken; a press opens the live view.
  snap() {
    const h = this.card.hass, x = entry(this.card.config.camera), s = x && h && h.states[x.entity]; if (!x || !h || this.card.lost || document.hidden || this.snapping || !this.el.isConnected) return;
    const name = x.name || (s && s.attributes.friendly_name) || x.entity, label = this.$(".cam .c"), btn = this.$(".cam"), src = s && s.attributes.entity_picture;
    const say = (text) => { label.textContent = text; btn.setAttribute("aria-label", `${text}. ${t(h, "Show live")}`); };
    const fail = () => { this.snapping = false; if (this.cam.src) say(`${name}, ${t(h, "not responding")} · ${hhmm(h, this.camAt)}`); else say(`${name}: ${t(h, "not responding")}`); };
    btn.dataset.more = x.entity; this.askedAt = Date.now(); this.unanswered = () => { this.asked1 = null; fail(); }; if (!src || s.state === "unavailable") return fail();
    const u = src + (src.includes("?") ? "&" : "?") + "t=" + Date.now(), img = this.asked1 = new Image(), mine = (f) => () => { if (this.asked1 === img) f(); }; this.snapping = true; this.late = 0;
    img.onload = mine(() => { this.snapping = false; this.cam.src = img.src; this.camAt = Date.now(); say(`${name} ${hhmm(h, this.camAt)}`); }); img.onerror = mine(fail); img.src = h.hassUrl ? h.hassUrl(u) : u;
  }

  click(ev) {
    const b = ev.target.closest("button"); if (!b) return; if (b.dataset.again !== undefined) return this.again(); if (this.$(".house").contains(b)) return;
    if (b.dataset.go) return this.card.go(b.dataset.go);
    if (this.card.lost) return this.card.say(t(this.card.hass, "No contact with Home Assistant"));
    if (b.getAttribute("aria-disabled") === "true") return;
    if (b.dataset.tell) return this.card.say(b.dataset.tell);
    if (b.dataset.more) return this.card.more(b.dataset.more);
    const h = this.card.hass, e = b.dataset.e, a = b.dataset.act; if (!a) return;
    if (a === "play") return this.play(e);
    const media = { previous: "media_previous_track", next: "media_next_track" }[a];
    if (media) return this.call("media_player", media, e);
    const name = (this.state.urgent.find((r) => r.ent === e) || {}).name || e, is = (v) => (x) => (x.states[e] || {}).state === v;
    if (a === "lock") { this.wait(e, is("locked"), ANSWER_MS, () => (dead(this.card.hass, e) ? t(h, "{a} is not responding", { a: name }) : t(h, "{a} did not answer. It is not locked.", { a: name }))); return this.call("lock", "lock", e); }
    if (a === "retry") { const dom = e.split(".")[0]; this.wait(e, (x) => !dead(x, e), RETRY_MS, t(h, "{a} is still not responding", { a: name })); return this.call("homeassistant", "update_entity", e, dom); }
    if (a === "done") { const dom = e.split(".")[0]; this.wait(e, is("off"), ANSWER_MS, t(h, "{a} could not be marked as done", { a: name }), () => this.card.say(t(h, "{a}: done", { a: name }), { label: t(h, "Undo"), ms: UNDO_MS, run: () => this.call(dom, "turn_on", e) })); return this.call(dom, "turn_off", e); }
  }
  // Pause means pause: a second press before the player has answered does not start the music again.
  play(e) {
    const s = this.card.hass.states[e] || { attributes: {} }, on = s.state === "playing", now = Date.now(), p = this.played, f = Number(s.attributes.supported_features) || 0; if (p && p.e === e && p.state === s.state && now - p.at < 3e3) return;
    this.played = { e, state: s.state, at: now }; return this.call("media_player", f & (on ? 1 : 16384) ? (on ? "media_pause" : "media_play") : "media_play_pause", e);
  }
  call(domain, service, e) {
    return Promise.resolve(this.card.hass.callService(domain, service, { entity_id: e })).catch((err) => { clearTimeout((this.pending.get(e) || {}).timer); this.pending.delete(e); this.card.say(t(this.card.hass, "Home Assistant said no: {m}", { m: (err && err.message) || err })); this.card.redraw(); });
  }
  wait(e, met, ms, failed, then) {
    const timer = setTimeout(() => { this.pending.delete(e); this.card.say(typeof failed === "function" ? failed() : failed); this.card.redraw(); }, ms);
    this.pending.set(e, { met, timer, then }); this.card.redraw();
  }
  settle(e) { const p = this.pending.get(e); clearTimeout(p.timer); this.pending.delete(e); if (p.then) p.then(); }
}
export const open = (card) => new HomeView(card);
