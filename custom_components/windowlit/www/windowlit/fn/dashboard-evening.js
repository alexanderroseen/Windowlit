// The row on Home that follows the day: "Good night" in the evening, "Before you go" in the morning. A press opens a sheet with what is open, unlocked or lit.
// The rules are those the house already has: what is unlocked, open or silent comes from homeNow() (dashboard-state.js), the list and the words for "all is well" from the
// house check (house-check.js), the lamps from dashboard-lamps.js, and "Turn everything off" with its Undo from the Lighting view. "Good night" in the 3D card (goodnight.js) counts
// the same things, but it brings the whole 3D engine with it, so it is not loaded here: tests/dashboard-evening.test.mjs holds the two together.
// Nothing can be unlocked here. What does not answer is said, and then nothing is called well.
//   periodAt(c, now)      "night", "leaving" or "": evening: { night: ["21:00", "02:00"], leaving: ["06:00", "09:30"] }, false turns one or both off
//   checkNow(h, c, x)     what there is to check
//   goDark(k)             the rooms that the button turns off
//   Evening               the sheet
import { HouseCheck, houseCheckStep } from "./house-check.js";
import { watched, quietOf, starting, clock } from "./dashboard-state.js";
import { countWord } from "./quick-room-list.js";
import { isOn } from "./quick-lamp-sheet.js";
import { morph } from "./quick-morph.js";
import { icon } from "./icons.js";
import { esc } from "./text.js";
import { t } from "./lang.js";
import { minutesIn } from "./night-hours.js";

export const TIMES = { night: ["21:00", "02:00"], leaving: ["06:00", "09:30"] };
export const KINDS = { night: { icon: "moon", name: "Good night" }, leaving: { icon: "door", name: "Before you go" } };
const DAY_MIN = 1440;

export const CSS = `
  .home dialog.eve{box-sizing:border-box;width:min(560px,calc(100vw - 32px));max-height:min(680px,calc(100vh - 48px));padding:0;border:0;border-radius:20px;background:var(--d-card);color:var(--d-text);font:inherit;overflow:hidden;overscroll-behavior:contain}.home dialog.eve[open]{display:flex;flex-direction:column}.home dialog.eve::backdrop{background:rgba(0,0,0,.6)}
  .home .eve .top{flex:none;display:flex;align-items:center;gap:12px;padding:16px 16px 4px}.home .eve h2{flex:1;min-width:0;margin:0;font-size:1.375rem;font-weight:600}
  .home .eve .in{flex:1 1 auto;min-height:0;overflow:auto;padding:0 16px 12px}.home .eve .in p{margin:0}.home .eve .say1{padding-bottom:12px}.home .eve .mening{font-size:1.0625rem;font-weight:500}.home .eve .under{margin-top:2px;font-size:.9375rem;color:var(--d-dim)}
  .home .eve .act .more>.sg-i.lit{color:var(--d-lit)}
  .home .eve .told{flex:none;display:flex;align-items:center;gap:12px;padding:8px 16px;background:var(--d-text);color:var(--d-bg);font-weight:500}.home .eve .told:empty{display:none}.home .eve .told span{flex:1;min-width:0;overflow-wrap:anywhere}.home .eve .told .btn{border-color:currentColor}.home .eve .told .btn:focus-visible{outline-color:var(--d-bg);outline-offset:-5px}
  .narrow .home dialog.eve{width:100%;max-width:100%;max-height:calc(100% - max(48px,var(--safe-area-inset-top,env(safe-area-inset-top,0px)) + 16px));margin:auto 0 0;border-radius:20px 20px 0 0;padding-bottom:var(--d-low)}
  /* Home as a full picture: the sheet takes the place of the cards, and the house beside it shows which rooms go dark */
  .home.wide dialog.eve{width:328px;margin:auto 16px auto auto;border:1px solid var(--d-line)}.home.wide dialog.eve::backdrop{background:none}.home.wide:has(dialog.eve[open]) .right{opacity:0}
  .home .eve .act .more{flex:1 1 15rem}   /* the text needs this much beside a button: with less the button goes below it */
`;

// "21:00", "21.00", 21 or 1260: a time without quotes in YAML can arrive as the number of minutes.
export function minutes(v) {
  if (typeof v === "number") return Number.isInteger(v) && v >= 0 && v <= DAY_MIN ? (v <= 24 ? v * 60 : v) % DAY_MIN : NaN;
  const m = /^\s*(\d{1,2})(?:[:.](\d\d))?(?::\d\d)?\s*$/.exec(String(v ?? "")), n = m ? +m[1] * 60 + +(m[2] || 0) : NaN; return m && +(m[2] || 0) < 60 && n <= DAY_MIN ? n % DAY_MIN : NaN;
}
function span(c, kind) {
  const own = c.evening; if (own === false || (own && own[kind] === false)) return null; const v = own && own[kind], l = (Array.isArray(v) ? v : typeof v === "string" ? v.split(/\s*[-–]\s*/) : []).map(minutes);
  return l.length === 2 && l.every(Number.isFinite) ? l : TIMES[kind].map(minutes);   // a time that cannot be read is not a reason to lose the row
}
/** From and including the first time, up to the second. Over midnight when the second is the earlier one. Where the two overlap, the one that began last. */
export function periodAt(c, now = Date.now()) {
  const m = minutesIn(now); let best = "", since = DAY_MIN;
  for (const kind of Object.keys(TIMES)) { const s = span(c || {}, kind); if (!s) continue; const gone = (m - s[0] + DAY_MIN) % DAY_MIN; if (gone < (s[1] - s[0] + DAY_MIN) % DAY_MIN && gone < since) { best = kind; since = gone; } }
  return best;
}

/** s: from homeNow(). list and sum: from rows() and lampSum(), or null while the rooms are not known. all: every state in the home, when h only has those the state cards need. */
export function checkNow(h, c, { s, list, sum, indoor, all = h }) {
  const { locks, openings } = watched(h, c, indoor), doors = [...locks, ...openings], its = new Set(doors.map((x) => x.entity)), wait = starting(h);
  const things = s.urgent.filter((r) => r.id === "alarm" || r.quiet || its.has(r.ent)), inside = (list || []).filter((l) => !l.outside);
  const step = houseCheckStep({ poster: things.map((r) => ({ keyName: r.id, text: r.name, ent: r.ent, important: true })), isLit: inside.filter((l) => l.on).map((l) => ({ g: { id: l.id, nameLabel: l.name, light: l.lights }, p: l.usable.filter((e) => isOn(all.states[e])) })) });
  const quiet = (list || []).filter((l) => l.quiet), tot = doors.length;
  return { things, lit: step.filter((x) => x.gid), n: step.length, off: step.some((x) => x.gid && x.turnOff.length), on: sum ? sum.on : 0, out: (list || []).filter((l) => l.outside && l.on), other: sum ? sum.other : 0,
    quiet, silent: quiet.reduce((a, l) => a + l.quiet, 0), known: !!list, wait, give: { tot, responding: wait ? 0 : tot - Math.min(tot, quietOf(h, doors).length) } };
}

/** The rooms that "Turn everything off" makes dark, to be shown in the house before it is pressed. */
export const goDark = (k) => (k ? k.lit.filter((x) => x.turnOff.length).map((x) => x.gid) : []);

/** The row on Home, or null at other times of the day. */
export function eveningRow(h, kind, k) { const K = KINDS[kind]; return K ? { id: "eve", eve: kind, icon: K.icon, lit: !!(k && k.n), name: t(h, K.name), value: k && k.n ? t(h, "{n} things to check", { n: k.n }) : "" } : null; }

const names = (l) => l.map((x) => x.nameLabel || x.name).join(", ");
/** The first words. "Everything is closed, locked and off" is the house check's own sentence, and only said when every lock, door and lamp has answered. */
export function sayHtml(h, k, { lost = 0, now = Date.now(), failed = false } = {}) {
  const say = (a, b = "") => `<p class="mening">${esc(a)}</p>${b ? `<p class="under">${esc(b)}</p>` : ""}`;
  if (lost) return say(t(h, "No connection to Home Assistant"), t(h, "This is how it was {k}. The buttons work again when the connection is back.", { k: clock(h, lost, now) }));
  const lamps = k.known ? "" : t(h, failed ? "The rooms could not be loaded" : "Loading the rooms …"), count = k.n ? t(h, "{n} things to check", { n: k.n }) : "";
  if (k.wait) return say(t(h, "Home Assistant is starting"), [t(h, "The locks and sensors have not all answered yet."), lamps].filter(Boolean).join(" "));
  if (lamps) return say(count || lamps, count && lamps); if (count) return say(count);
  if (k.give.tot && (k.out.length || k.other || k.silent)) return say(t(h, "Everything is locked and closed"));   // the lamps have rows of their own below
  const hc = new HouseCheck({ _hass: h }); hc.give = k.give; return hc.calm();
}
/** act: how Home draws something to do, so that a lock looks and works the same here. */
export function sheetHtml(h, k, act, o = {}) {
  const no = o.lost ? ' aria-disabled="true"' : "", bright = k.things.some((r) => r.button && r.button.primary);
  const row = (ik, name, text, btn = "", lit = true) => `<div class="act"><div class="more">${icon(ik, { cls: lit ? "lit" : "" })}<span><b>${esc(name)}</b>${text ? `<small>${esc(text)}</small>` : ""}</span></div>${btn}</div>`;
  return `<div class="say1" role="status">${sayHtml(h, k, o)}</div>${k.things.map((r) => act(r, !!o.lost)).join("")}`
    + (k.lit.length ? row("lampItem", countWord(h, k.on), names(k.lit), k.off ? `<button type="button" class="btn${bright ? "" : " main"}" data-act="alloff"${no}>${esc(t(h, "Turn everything off indoors"))}</button>` : "") : "")
    + (k.silent ? row("ask", t(h, k.silent === 1 ? "{n} light is not responding" : "{n} lights are not responding", { n: k.silent }), names(k.quiet), "", false) : "")
    + (k.out.length ? row("lampItem", t(h, "Outdoor lighting"), `${countWord(h, k.out.reduce((a, l) => a + l.on, 0))}: ${names(k.out)}`) : "")
    + (k.other ? row("lampItem", countWord(h, k.other), t(h, "{n} lights without a room", { n: k.other })) : "");
}

export class Evening {
  /** view: { card, el, act, now(), stay(box, put), lights() -> { h, rooms, outside } } */
  constructor(view) { this.view = view; this.card = view.card; }
  get open() { return !!(this.dialog && this.dialog.open); }
  build() {
    const d = this.dialog = document.createElement("dialog"), top = document.createElement("div"); d.className = "eve"; d.setAttribute("aria-labelledby", "eve-h"); top.className = "top";
    this.in = document.createElement("div"); this.in.className = "in"; this.told = document.createElement("div"); this.told.className = "told"; this.told.setAttribute("role", "status"); this.top = top;
    d.append(top, this.in, this.told); d.addEventListener("click", (ev) => { if (ev.target === d) d.close(); }); d.addEventListener("close", () => this.closed()); this.view.el.append(d);
  }
  show(kind) {
    if (!this.dialog) this.build(); if (this.open) return; const h = this.card.hass; this.kind = kind; this.html = ""; this.told.replaceChildren(); this.last = null;
    morph(this.top, `${icon(KINDS[kind].icon)}<h2 id="eve-h">${esc(t(h, KINDS[kind].name))}</h2><button type="button" class="round fill" data-close aria-label="${esc(t(h, "Close"))}">${icon("x")}</button>`);
    this.lamps().catch(() => {}); this.draw(); this.dialog.showModal(); this.in.scrollTop = 0; this.dialog.dispatchEvent(new CustomEvent("windowlit-sheet", { bubbles: true, composed: true }));   // Back closes it
  }
  draw() { if (!this.dialog || !this.view.now()) return; const { h, k, o } = this.view.now(), html = sheetHtml(h, k, this.view.act, o); if (html === this.html) return; this.html = html; this.view.stay(this.in, () => morph(this.in, html), () => this.top.querySelector("button")); }
  // The dialog lies above everything else on the page, so what would have been said at the bottom of the screen is said in it. Closed with Undo still open: it moves out.
  tell(text, undo) {
    clearTimeout(this.toldT); this.told.replaceChildren(); this.last = null; if (!text) return; const ms = (undo && undo.ms) || 6000, p = document.createElement("span"); p.textContent = text; this.told.append(p); this.last = { text, undo, until: Date.now() + ms };
    if (undo) { const b = document.createElement("button"); b.type = "button"; b.className = "btn"; b.textContent = undo.label; b.onclick = () => { this.tell(""); this.top.querySelector("button").focus(); undo.run(); }; this.told.append(b); }
    this.toldT = setTimeout(() => this.tell(""), ms);
  }
  closed() { this.view.shut?.(); const l = this.last, left = l ? l.until - Date.now() : 0; this.tell(""); if (left > 500) this.card.say(l.text, l.undo ? { ...l.undo, ms: left } : undefined); }
  hide() { if (this.open) this.dialog.close(); if (this.S) this.S.closed(); }
  /** The list that turns everything off, with one Undo for the sheet and the other tabs. Fetched when the sheet is first opened. */
  lamps() {
    const card = this.card; if (this.S) return Promise.resolve(this.S);
    return (this.loading ||= import("./dashboard-lighting.js").then((m) => (this.S = new m.LightList({ hass: () => card.hass, hides: () => card.hides, lost: () => !!card.lost, say: (text, undo) => this.view.say(text, undo), redraw: () => { if (this.open) card.redraw(); },
      rooms: () => { const v = card._views || {}, o = v.rooms || v.lighting; return o && o.S; } }))).finally(() => { this.loading = null; }));
  }
  async allOff() {
    if (this.going) return; this.going = true;
    try { const S = await this.lamps(), l = this.view.lights(); if (l) { S.read(l.h, l.rooms, l.outside); await S.allOff(); } } catch (e) { console.error("windowlit dashboard:", e); this.view.say(t(this.card.hass, "The view could not be loaded")); } finally { this.going = false; }
  }
}
