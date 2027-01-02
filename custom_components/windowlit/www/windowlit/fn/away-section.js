// "While you were away" at the top of Control in the 3D card. The rules and the words are in away.js; this draws them, and flies to the place of a row.
// Started by Time travel (time.js), whose history is used again when it is there. Otherwise only what is needed is asked for: see least() in away.js.
import { lockLabel } from "./entity-names.js";
import { Away, watch } from "./away.js";
import { doorRead } from "./door-type.js";
import { items } from "./item-names.js";
import { data, nameOn } from "../overview.js";
import { icon } from "./icons.js";
import { esc } from "./text.js";
import { touchAlways } from "./motion-control.js";

const MIN = 60e3, FRESH = 5 * MIN;
const CSS = `
  .sgaway .aw-top{display:flex;align-items:flex-start;gap:8px}
  .sgaway .aw-top>div{flex:1 1 auto;min-width:0;padding-top:4px}
  .sgaway h3{margin:0;font-size:var(--sg-fs-s);font-weight:var(--sg-vikt-halv);color:var(--sg-text-2)}
  .sgaway .aw-answer{margin:2px 0 0;font-size:var(--sg-fs-l);font-weight:var(--sg-vikt-fet);line-height:1.25;color:var(--sg-text);overflow-wrap:break-word}
  .sgaway .aw-x{flex:none;display:grid;place-items:center;width:44px;height:44px;padding:0;margin-right:-8px;color:var(--sg-text-2)}
  .sgaway .aw-sr{position:absolute;width:1px;height:1px;margin:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
  .sgaway .under{overflow-wrap:break-word}
  .sgaway li .txt .lage{color:var(--sg-varning)}
  .sgaway .aw-btn{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
  .sgaway li .aw-btn{margin:2px 0 10px}
  .sgaway::after{content:"";display:block;margin-top:12px;border-bottom:1px solid var(--sg-harlinje)}
`;

export class AwaySection {
  /** time: the running Time travel. */
  constructor(time) {
    this.time = time; const k = (this.k = time.k); this.html_ = "";
    this.away = new Away({ hass: () => k._hassLive || k._hass, admin: () => k.isAdmin(), conf: () => k._config || {}, persons: (h) => this.persons(h.states), watch: (h) => this.watch(h), name: (id) => this.name(id), changed: () => this.draw(),
      prepare: () => doorRead(k), seen: () => this.seen, entrance: (h, W) => { const own = (k._data.entityList || {}).read; return h.states[own] ? own : (W.doors.find((d) => d.kind === "lock") || W.doors.find((d) => d.kind === "door") || {}).id; }, least: true, reuse: (from, ids, now) => this.reuse(from, ids, now) });
  }
  start() {
    this.seen = this.away.store().seen || 0;   // what "last looked" was before this opening
    this.see = () => { if (document.hidden) { this.hiddenAt = Date.now(); this.touch(); } else if (Date.now() - (this.hiddenAt || 0) >= FRESH) { this.seen = this.away.store().seen || 0; this.run(); } };
    document.addEventListener("visibilitychange", this.see); this.tm = setInterval(() => this.minute(), MIN); this.run();
  }
  stop() { clearInterval(this.tm); document.removeEventListener("visibilitychange", this.see); if (!document.hidden) this.touch(); this.away.clear(); this.remove(); if (this.css) this.css.remove(); }
  // only where Control is shown (not the babysitter's or a child's screen)
  usable() { const k = this.k; return k.dataset.design === "2" && !!k._controlPanel && !!k._controlPanel.el && k._card.hasAttribute("data-lage"); }
  touch() { if (this.usable()) this.away.save({ seen: Date.now() }); }
  run(again) { if (!this.usable()) return; this.ran = true; const r = this.away.run(again); this.touch(); return r; }
  minute() {
    if (document.hidden) return; this.touch(); this.away.atHome();
    if (this.away.over && !(this.el && this.el.contains(this.k.shadowRoot.activeElement))) { this.away.clear(); this.remove(); }
  }
  remove() { if (this.el) this.el.remove(); this.el = null; this.html_ = ""; }

  persons(S) {   // the same rule as Home/away (home.js)
    const k = this.k, c = k._config || {}, not = new Set([...(data(k).persons_not || []), ...(c.persons_not || [])]);
    return Array.isArray(c.persons) ? c.persons.filter((p) => S[p]) : Object.keys(S).filter((e) => e.startsWith("person.") && !not.has(e)).sort();
  }
  watch(h) {
    const k = this.k, always = new Set(k._touchAlways || []);
    return watch(h, { doors: k, garage: (k._data.entityList || {}).garageDoor, name: (id) => this.name(id), lamps: (k._data.roomGroups || []).map((g) => ({ room: g.nameLabel, ids: g.light.filter((e) => h.states[e] && !always.has(e)) })) });
  }
  name(id) {
    const h = this.k._hassLive || this.k._hass, raw = nameOn(h, id), n = /^(binary_sensor|lock|cover)\./.test(id) ? items(this.k, id).thing || raw : raw;   // the thing, not the sensor: as in "Needs you"
    return id.startsWith("lock.") ? lockLabel(n) : n;
  }
  // Time travel's own history, when somebody has opened it, it is fresh and it reaches far enough back (a copy: that one is trimmed and replaced)
  async reuse(from, ids, now) {
    const T = this.time; if (T.loading) await T.loading; if (T.errorText) return null;   // it failed there: here the question is another and much smaller
    if (!T.hist || !T.histTo || Math.abs(now - T.histTo) >= FRESH) return null;
    if (!T.hist.size) return new Map(); if (from != null && T.histFrom > from) return null;
    return new Map(ids.filter((id) => T.hist.has(id)).map((id) => [id, T.hist.get(id).map((e) => ({ t: e.t, s: e.s }))]));
  }
  /** Called for every new state of the home. */
  update() { if (!this.ran && this.usable()) this.run(); else if (this.away.follow()) this.draw(); }

  // What can be done about a lamp that has been left on: turn it off, or say that it is meant to be on. The same choice as in Check.
  lampButtons(l) {
    const k = this.k, T = (s, v) => this.away.T(s, v), b = (text, act, label) => `<button type="button" class="sg-knapp sekundar liten" data-aw="${act}" data-key="${act}" data-e="${esc(l.join(" "))}" aria-label="${esc(label)}"><span>${esc(text)}</span></button>`, name = l.length === 1 ? this.name(l[0]) : T("{n} lights", { n: l.length });
    if (k._timeT != null || !l.every((e) => k._control?.controllable(e))) return "";
    return `<div class="aw-btn">${b(T("Turn off"), "off", T("Turn off {a}", { a: name }))}${l.length === 1 && k.isAdmin() ? b(T("Always on"), "always", T("{a} always lit – do not warn", { a: name })) : ""}</div>`;
  }
  html(w) {
    const T = (s, v) => this.away.T(s, v), button = (text, act, type) => `<button type="button" class="sg-knapp ${type} liten" data-aw="${act}" data-key="${act}"><span>${esc(text)}</span></button>`;
    const row = (x, i) => `<li><span class="bilder" aria-hidden="true">${icon(x.icon)}</span><div class="sgrw"><button type="button" class="txt" data-aw="fly" data-i="${i}" data-key="r-${esc(x.row.key)}" title="${esc(T("Show in the house"))}"><span>${esc(x.text)}</span><small>${x.word ? `<span class="lage">${esc(x.word)}</span> · ` : ""}${esc(x.sub)}</small></button>${x.row.lit ? this.lampButtons(x.row.lit) : ""}</div></li>`;
    const buttons = (w.retry ? button(T("Try again"), "again", "sekundar") : "") + (w.travel ? button(T("Show everything in Time travel"), "time", "spok") : "");
    return `<div class="aw-top"><div><h3 id="aw-h">${esc(w.title)}</h3><p class="aw-answer" data-level="${w.level}">${esc(w.answer)}</p></div><button type="button" class="aw-x" data-aw="close" data-key="close" aria-label="${esc(T("Close {a}", { a: w.title }))}">${icon("x")}</button></div>`
      + (w.rows.length ? `<ul>${w.rows.map(row).join("")}</ul>` : "") + (w.more ? `<p class="fler">${esc(w.more)}</p>` : "") + w.lines.map((x) => `<p class="under">${esc(x)}</p>`).join("") + (buttons ? `<div class="aw-btn">${buttons}</div>` : "");
  }
  draw() {
    const k = this.k, w = this.usable() ? this.away.words() : null; if (!w) return this.remove();
    if (!this.css) { this.css = Object.assign(document.createElement("style"), { textContent: CSS }); k.shadowRoot.appendChild(this.css); }
    if (!this.el) {
      const el = (this.el = document.createElement("section")); el.className = "sgber sgaway"; el.setAttribute("aria-labelledby", "aw-h");
      el.innerHTML = '<p class="aw-sr" role="status"></p><div></div>';   // the live region stays; only its text changes
      el.addEventListener("click", (e) => this.click(e)); k._controlPanel.el.before(el);
    }
    this.el.setAttribute("aria-busy", String(!w.ready)); const html = this.html(w); if (html === this.html_) return;
    const a = k.shadowRoot.activeElement, key = a && this.el.contains(a) ? a.dataset.key : null; this.html_ = html; this.el.lastElementChild.innerHTML = html;
    const say = w.ready ? w.answer : "", live = this.el.firstElementChild; if (live.textContent !== say) live.textContent = say;
    if (key) { const b = [...this.el.querySelectorAll("[data-key]")].find((x) => x.dataset.key === key) || this.el.querySelector("button"); if (b) b.focus({ preventScroll: true }); }
  }
  click(e) {
    const b = e.target.closest("button[data-aw]"); if (!b) return; const k = this.k, act = b.dataset.aw;
    if (act === "close") { this.away.close(); this.seen = Date.now(); this.remove(); const f = k.shadowRoot.querySelector(".sglr [aria-selected=true]"); if (f) f.focus({ preventScroll: true }); }
    else if (act === "off") { const l = b.dataset.e.split(" "); k._control.assign(l, false, { nameLabel: l.length === 1 ? this.name(l[0]) : this.away.T("{n} lights", { n: l.length }), undo: true }); }
    else if (act === "always") touchAlways(k, b.dataset.e, true).then(() => this.run({ ...this.away.p, at: Date.now() })).catch(console.error);
    else if (act === "again") this.run({ ...this.away.p, at: Date.now() });
    else if (act === "time") k._mode && Promise.resolve(k._mode.swap("utforska", "time")).catch(console.error);
    else if (act === "fly") {
      const x = this.away.r && this.away.r.rows[Number(b.dataset.i)]; if (!x) return;
      if (!x.ent.startsWith("lawn_mower.") && k._entPoint(x.ent) && k._displayMode !== 1) k._assignDisplayMode(1, !k._withoutMotion());   // with the roof on, a door or a lamp is hidden under it
      if (k._flyToEnt(x.ent) && k._frame_el) k._frame_el.scrollIntoView({ block: "nearest", behavior: k._withoutMotion() ? "auto" : "smooth" });   // on a phone the house is above the list
    }
  }
}
