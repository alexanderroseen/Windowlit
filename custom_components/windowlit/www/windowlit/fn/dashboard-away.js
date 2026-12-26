// "While you were away" on Home: one line when you have just come home, and a sheet with at most five things. The rules and the words are in away.js.
// Shown once for every time you come home: until it has been read or closed, and for half an hour at most. Fetched only when the account has a person in
// Home Assistant: a wall tablet's account has none, and it does not know who is looking. away: false in the settings turns it off.
import { Away, watch, personOf } from "./away.js";
import { doorRead } from "./door-type.js";
import { TOUCH_KEY } from "./motion-control.js";
import { read } from "./ha-storage.js";
import { deviceLabel } from "./dashboard-names.js";
import { entry, entries, people, starting } from "./dashboard-state.js";
import { CSS as SHEET_CSS } from "./dashboard-evening.js";
import { morph } from "./quick-morph.js";
import { icon } from "./icons.js";
import { esc } from "./text.js";
import { t } from "./lang.js";

const ROOMS_MS = 8000, SAME_VISIT = 2 * 60e3;   // so long is waited for the rooms: without them nothing is said about the lamps
export const CSS = SHEET_CSS + `
  .home .back{flex:none}.home .back:empty{display:none}.home .back .card{display:flex;align-items:center;gap:4px;padding:4px 6px 4px 16px}
  .home .back .open{flex:1;min-width:0;display:flex;align-items:center;gap:12px;min-height:56px;padding:4px 0;border:0;background:none;color:inherit;font:inherit;text-align:left}.home .back .open span{flex:1;min-width:0}.home .back .open .sg-i{color:var(--d-dim)}.home .back .open .sg-i.go{width:18px;height:18px}
  .home .back b{display:block;font-weight:600;overflow-wrap:break-word}.home .back small{display:block;font-size:.9375rem;color:var(--d-dim)}
  .home .eve.away .act{flex-wrap:nowrap}.home .eve.away .act .more{flex:1 1 0;min-width:0}.home .eve.away .act .more span{flex:1}.home .eve.away .act .sg-i.go{width:18px;height:18px}.home .eve.away .act .more>.sg-i.lit{color:var(--d-lit)}.home .eve.away .act .more>.sg-i.alert{color:var(--d-alert)}.home .eve.away .act i{font-style:normal;font-weight:600;color:var(--d-text)}
  .home .eve.away .in .foot{padding-top:12px;border-top:1px solid var(--d-line);font-size:.9375rem;color:var(--d-dim)}.home .eve.away .in .foot p+p{margin-top:6px}.home .eve.away .in .btn{margin:0 0 12px}
  .narrow .home .back{order:1}
`;

/** The line on Home. w: from Away.words() */
export const lineHtml = (h, w) => `<div class="card" role="group" aria-labelledby="back-h"><button type="button" class="open" data-away="open" aria-haspopup="dialog">${icon("home")}<span><b id="back-h">${esc(w.title)}</b><small>${esc(w.answer)}</small></span>${icon("pil-h", { cls: "go" })}</button><button type="button" class="round" data-away="close" aria-label="${esc(t(h, "Close {a}", { a: w.title }))}">${icon("x")}</button></div>`;
/** Several windows in one row have no page of their own to open. */
const leads = (x) => x.row.key !== "windows" || x.row.names.length < 2;
/** What is still so: an alarm, a lock or a door has to be seen to, anything else is worth seeing. What is over has no colour. */
const toneOf = (r) => (!r.word ? "" : r.order === 0 || r.order === 2 ? "alert" : "lit");
export function sheetHtml(h, w, lost = false) {
  const row = (x, i) => { const inner = `${icon(x.icon, { cls: toneOf(x.row) })}<span><b>${esc(x.text)}</b><small>${x.word ? `<i>${esc(x.word)}</i> · ` : ""}${esc(x.sub)}</small></span>`; return `<div class="act">${leads(x) ? `<button type="button" class="more" data-away="row" data-i="${i}" data-e="${esc(x.row.key)}"${lost ? ' aria-disabled="true"' : ""}>${inner}${icon("pil-h", { cls: "go" })}</button>` : `<div class="more">${inner}</div>`}</div>`; };
  return `<div class="say1" role="status"><p class="mening">${esc(w.answer)}</p>${lost ? `<p class="under">${esc(t(h, "No connection to Home Assistant"))}</p>` : ""}</div>${w.retry ? `<button type="button" class="btn main" data-away="again"${lost ? ' aria-disabled="true"' : ""}>${esc(t(h, "Try again"))}</button>` : ""}`
    + w.rows.map(row).join("") + `<div class="foot">${[w.more, ...w.lines].filter(Boolean).map((x) => `<p>${esc(x)}</p>`).join("")}</div>`;
}

export class HomeAgain {
  /** view: { card, el, lamps() -> the rows of the rooms or null while they are not known, stay(box, put, other) } */
  constructor(view) {
    this.view = view; const card = (this.card = view.card), c = card.config, one = (x) => (entry(x) || {}).entity, ids = (l) => entries(l).map((x) => x.entity); this.born = Date.now(); this.doors = { _doorType: null, _readOut: (key) => read(card.hass, key) }; this.always = new Set();
    this.names = new Map([...entries(c.locks), ...entries(c.openings), ...entries(c.persons)].filter((x) => x.name).map((x) => [x.entity, x.name]));
    this.away = new Away({ homeOnly: true, least: true, hass: () => card.hass, admin: () => !!((card.hass || {}).user || {}).is_admin, conf: () => c, changed: () => { if (!this.gone) card.redraw(); }, name: (id) => this.name(id),
      persons: (h) => people(h, c).filter((p) => !p.car).map((p) => p.id), visits: () => (card.bell ? card.bell.list.map((v) => v.at) : []),
      prepare: (h) => Promise.all([doorRead(this.doors), read(h, TOUCH_KEY).then((v) => { this.always = new Set((v && v.always) || []); }, () => {})]),
      watch: (h) => watch(h, { doors: this.doors, name: (id) => this.name(id), locks: ids(c.locks), openings: ids(c.openings), bell: one((c.doorbell || {}).entity ? c.doorbell : null), parcel: one(c.parcels),
        lamps: (view.lamps() || []).filter((l) => !l.outside).map((l) => ({ room: l.name, ids: l.lights.filter((e) => h.states[e] && !this.always.has(e)) })) }) });
  }
  name(id) { const n = this.names.get(id) || deviceLabel(this.card.hass, id); return id.startsWith("lock.") ? n.replace(/(\S)\s+(lås|las|lock|dörrlås|door lock)$/i, "$1") : n; }
  get open() { return !!(this.dialog && this.dialog.open); }
  /** With every drawing of Home while there is contact. Asks once for every time you come home. rings: an alarm goes first. */
  take(rings) {
    const h = this.card.hass; if (starting(h)) return; const s = h.states[personOf(h)], to = s && s.state === "home" ? Date.parse(s.last_changed) || 0 : 0, minute = Math.floor(Date.now() / 6e4);
    if (to !== this.to) { if (to && !this.view.lamps() && Date.now() - this.born < ROOMS_MS) return; this.to = to; if (to) this.away.run(); else { this.hide(); this.away.clear(); } }
    else if (this.away.over && !this.open) this.away.clear(); else if (this.away.hist) this.away.follow();
    if (minute !== this.minute) { this.minute = minute; if (to && !this.away.p) this.away.atHome(); }
    if (rings) this.hide(); if (this.open) this.draw();
  }
  html(h, rings) { const w = rings ? null : this.away.words(); return w && w.ready ? lineHtml(h, w) : ""; }

  build() {
    const d = (this.dialog = document.createElement("dialog")), top = (this.top = document.createElement("div")); d.className = "eve away"; d.setAttribute("aria-labelledby", "away-h"); top.className = "top"; this.in = document.createElement("div"); this.in.className = "in";
    d.append(top, this.in); d.addEventListener("click", (ev) => { if (ev.target === d) d.close(); }); d.addEventListener("close", () => this.closed()); this.view.el.append(d);
  }
  show() {
    const w = this.away.words(); if (!w || this.open) return; if (!this.dialog) this.build(); const h = this.card.hass; this.sig = ""; this.keep = this.led = false;
    morph(this.top, `${icon("home")}<h2 id="away-h">${esc(w.title)}</h2><button type="button" class="round fill" data-close aria-label="${esc(t(h, "Close"))}">${icon("x")}</button>`);
    this.draw(); this.dialog.showModal(); this.in.scrollTop = 0; this.dialog.dispatchEvent(new CustomEvent("windowlit-sheet", { bubbles: true, composed: true }));   // Back closes it
  }
  draw() { const w = this.away.words(); if (!w) return; const html = sheetHtml(this.card.hass, w, !!this.card.lost); if (html === this.sig) return; this.sig = html; this.view.stay(this.in, () => morph(this.in, html), () => this.top.querySelector("button")); }
  /** Read is read: it does not come back for this time. Unless something else closed it, an alarm or another tab. */
  closed() { if (this.keep) { this.keep = false; return; } this.away.close(); this.card.redraw(); if (!this.led) { const f = this.view.el.querySelector(".state h1"); if (f) f.focus(); } }
  hide() { if (this.open) { this.keep = true; this.dialog.close(); } }
  stop() { this.gone = true; this.hide(); this.away.clear(); }

  act(what, i) {
    if (what === "open") return this.show();
    if (what === "close") { this.away.close(); this.card.redraw(); const f = this.view.el.querySelector(".state h1"); if (f) f.focus(); return; }
    if (this.card.lost) return; if (what === "again") return this.away.run({ ...this.away.p, at: Date.now() });
    const x = this.away.r && this.away.r.rows[Number(i)]; if (!x) return; const bell = this.card.bell, v = x.visit && bell && bell.list.find((y) => Math.abs(y.at - x.visit) <= SAME_VISIT);
    this.led = true; this.dialog.close();   // Home Assistant's own dialog would open behind the sheet
    if (v) return bell.act("show", v.at); if (x.key === "lit") return this.card.go("lighting"); this.card.more(x.person ? x.key : x.ent);
  }
}
export const open = (view) => new HomeAgain(view);
