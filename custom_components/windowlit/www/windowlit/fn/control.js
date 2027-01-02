import { offline } from "./contact-state.js";


import { cardWord, WORD } from "./text.js";
import { ask } from "./style.js";
import { listCard, say, why } from "./lang.js";
import { linked } from "./inred-ha.js";
import { cardOf, houseCar, timeText, workOf } from "./item-state.js";
import { ON_OF, asksOff, OFF_WORDS } from "./ask-first.js";
import { modeNo, onceConnected } from "./send.js";
import { lampButton, lampLevel } from "./lamp-row.js";

export const REPLY_MS = 5000, UNDO_MS = 8000, HOLD_MS = 500, MOTION_PX = 8;
const PHYSICAL = new Set(["lock", "cover", "valve", "alarm_control_panel", "siren"]);
const DEAD = new Set(["unavailable", "unknown"]);
const QUESTIONS = {
  "lock.unlock": ["Unlock", "The door can be opened from outside until it is locked again."], "lock.open": ["Open", "The door opens."], "lock.lock": ["Lock", ""],
  "cover.open_cover": ["Open", "Check that the way is clear."], "cover.close_cover": ["Close", "Check that the way is clear."], "cover.toggle": ["Open or close", "Check that the way is clear."],
  "valve.open_valve": ["Open", ""], "valve.close_valve": ["Close", ""], "siren.turn_on": ["Start", "The siren is loud."], "siren.turn_off": ["Switch off", ""],
};
import { showDoor } from "./door-choice.js";
import { esc, styleEl } from "../overview.js";
const dom = (e) => String(e).split(".")[0];
/** Home Assistant is not reachable: the states are the last known ones and nothing can be controlled. */
export { offline };
const onMode = (e, s) => (dom(e) === "media_player" ? !["off", "standby"].includes(s.state) : s.state === "on");
const TV_THINGS = new Set(["on", "off", "standby", "playing", "paused", "buffering"]);
export const cleanEnt = (e) => String(e || "").replace(/#\d+$/, "");

const CONTROL_CSS = `
  .sgkvitto{position:absolute;left:50%;transform:translateX(-50%);z-index:6;box-sizing:border-box;display:flex;align-items:center;gap:4px 12px;max-width:calc(100% - 20px);width:max-content;
    padding:4px 6px 4px 14px;min-height:52px;border-radius:var(--sg-r-stor);background:var(--sg-yta-panel);color:var(--sg-text);border:1px solid var(--sg-kant);font-size:var(--sg-fs);line-height:1.3}
  .sgkvitto.tom{visibility:hidden;pointer-events:none;top:0}
  .sgkvitto{flex-wrap:wrap}   
  .sgkvitto .sgkv-t{flex:1 1 9ch;min-width:0;overflow-wrap:anywhere;padding-right:8px}
  .sgkvitto.fel{border:2px solid var(--sg-varning)}
  .sgkvitto button{flex:0 0 auto;min-height:44px;min-width:44px;padding:0 14px;font:inherit;font-weight:700;color:var(--sg-aktiv-text);background:var(--sg-aktiv);border:1px solid var(--sg-aktiv);border-radius:var(--sg-r);cursor:pointer}
  .sgkvitto button[hidden]{display:none}
  .sgkvitto button:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
`;

export class Control {
  constructor(k) { this.k = k; this.waiting = new Map(); this.ver = 0; this.cache = null; this.el = null; this.undoFn = null; this.sheetSig = ""; }

  mount(rotation) {
    const st = styleEl(CONTROL_CSS); rotation.appendChild(st);
    const el = (this.el = document.createElement("div")); el.className = "sgkvitto tom";
    el.innerHTML = `<span class="sgkv-t" role="status" aria-live="polite"></span><button type="button" data-sg="angra-styr" hidden>Undo</button>`;
    this.k._card.appendChild(el);
    el.querySelector("button").addEventListener("click", () => this.undo());
    for (const ev of ["pointerenter", "focusin"]) el.addEventListener(ev, () => clearTimeout(this.kvT));
    for (const ev of ["pointerleave", "focusout"]) el.addEventListener(ev, () => { if (!el.classList.contains("tom")) this.kvTime(); });

    this.k._frame_el.addEventListener("pointerdown", () => { const c = this.k._cctv; this.flew = !!c && performance.now() - c.t0 < c.dur; }, true);
    this.relocate = () => { if (!el.classList.contains("tom")) this.putAt(); };
  }

  stop() {
    for (const p of this.waiting.values()) clearTimeout(p.t);
    this.waiting.clear(); this.ver++; this.cache = null; this.hide();
  }

  controllable(ent) {
    const d = dom(ent); if (d === "light") return "light";
    if (ON_OF.has(d)) return "turnedOn";
    if (d === "media_player") {
      const s = this.k._stat(ent), tv = ((this.k._data && this.k._data.tv) || []).some((t) => (t.player || []).includes(ent));
      return tv || (s && s.attributes && s.attributes.device_class === "tv") ? "tv" : null;
    }
    return null;
  }
  physical(ent) { return PHYSICAL.has(dom(ent)); }
  responding(ent) { const s = this.k._stat(ent); return !!s && !DEAD.has(s.state); }
  turnedOn(ent) { return this.responding(ent) && onMode(ent, this.k._stat(ent)); }

  askFirst(ent, turnedOn) {
    const k = this.k, v = k._common?.ask?.[ent];
    if (!turnedOn) return asksOff(ent, k._name(ent), v);
    return v === true || (dom(ent) !== "light" && Object.values({ ...k._data?.planItems, ...k._fmStorage }).some(f => {
      if (!f?.type || linked(f).ent !== ent) return false;
      return /^(heat|tank|pump|sauna|thermo|charger)$/.test(cardOf(f.type, ent)) || /^(smartLock|gardenGate|doubleGate|garageDoorOpener)$/.test(f.type);
    }));
  }   // the quick card and the dashboard have the same rule for off

  modeText(ent) {
    const s = this.k._stat(ent); if (!s) return "Does not exist";
    const d = dom(ent), a = s.attributes || {};
    if (DEAD.has(s.state)) return say(WORD[s.state]);
    if (d === "light") return s.state !== "on" ? say("Off (light)") : a.brightness != null ? say("On · {n} %", { n: Math.max(1, Math.round(a.brightness / 2.55)) }) : say("On (light)");
    if (WORD[s.state]) return say(WORD[s.state]);
    const h = this.k._hass; const own = cardWord(h, s); if (own) return own; try { if (h && h.formatEntityState) return h.formatEntityState(s); } catch (e) {   }
    return s.state + (a.unit_of_measurement ? " " + a.unit_of_measurement : "");
  }

  breaker(ent, o = {}) {
    const s = this.responding(ent), turnedOn = this.turnedOn(ent), n = o.nameLabel || this.k._name(ent), lamp = dom(ent) === "light" && !!this.k._stat(ent), modeKey = lamp ? lampLevel({ ...this.k._hass, states: { [ent]: this.k._stat(ent) } }, ent) : this.modeText(ent), pct = /(\d+ %)$/.exec(modeKey);
    return lampButton({ on: turnedOn, name: n, level: modeKey, lamp, attr: `aria-label="${esc(n)}${pct ? ", " + pct[1] : ""}${s ? "" : `, ${say("not responding")}`}"${s ? "" : ' aria-disabled="true"'}${this.waiting.has(ent) ? ' aria-busy="true"' : ""} data-act="toggle" data-e="${esc(ent)}" data-key="t-${esc(ent)}"` });
  }

  timeModule() { const F = this.k._fn, m = F && F.activeOnes && F.activeOnes.get("time"); return m && m.t != null ? m : null; }
  timeTravel() { return !!(this.k._hass && this.k._hass.timeTravel != null) || !!this.timeModule(); }
  blocked(ent) {
    const k = this.k;
    if (this.timeTravel()) { const m = this.timeModule(); if (m) m.interlock(); return true; }
    if ((k._fn && k._fn.only()) || !k.profileAllows(ent)) { k._interlockMedd(); return true; }
    if (this.noContact()) return true;
    const can = k._hass && k._hass.can;
    if (can && can.control === false) { this.receipt(k._hass.sourceMode && k._hass.sourceMode.canControl ? "View only. Turn on control in the top row." : "View only: this screen controls nothing."); return true; }
    const sp = this.sourceInterlock(ent) || this.guestNo(ent); if (sp) { this.receipt(sp, { error: true }); return true; }
    return false;
  }
  /** Guest and babysitter mode leave locks, gates and alarms alone, as on the dashboard. Not for the people of the home, nor while an administrator has asked for everything. */
  guestNo(ent) { const k = this.k, h = k._hassLive || k._hass; return !h?.states || (k._fn && k._fn.fullTo > Date.now()) ? "" : modeNo(h, [ent], k._config); }

  noContact() {
    if (!offline(this.k._hassLive || this.k._hass)) return false;
    this.receipt("Connection lost. Reconnect to Home Assistant to use the controls.", { error: true }); return true;
  }

  sourceInterlock(ent) { const h = this.k._hass; return (h && h.controlInterlock && h.controlInterlock(ent)) || ""; }

  async service(d, t, ent, extra, o = {}) {
    const k = this.k;
    if (this.blocked(ent)) return false;
    if (!k._hass || !k._hass.callService) return false;
    if ((PHYSICAL.has(d) || this.physical(ent)) && t !== "stop_cover" && !o.asked) {   // asked: the caller has already asked, one question for several locks
      const f = QUESTIONS[d + "." + t] || ["Control", ""];
      if (!(await ask(k, { title: `${f[0]}: ${k._name(ent)}?`, text: f[1], ja: f[0], no: "Cancel", dangerous: !/lock\.lock|close_/.test(d + "." + t) }))) return false;
      if (this.blocked(ent)) return false;
    }
    try {
      const go = () => k._hass.callService(d, t, Object.assign({ entity_id: ent }, extra), undefined, false);
      if (PHYSICAL.has(d) || this.physical(ent)) await onceConnected(k._hassLive || k._hass, go);
      else await go();
      return true;
    }   // false: Home Assistant shows no message of its own on top of the one below
    catch (e) { console.warn("sg-hus-3d: styrning", ent, e); if (o.refused) o.refused(e); if (!o.silent) this.receipt(!(e && e.code) ? say("{a} could not be controlled. Try again.", { a: k._name(ent) }) : e instanceof Error && /\.$/.test(e.message) ? why(e) : say("{a} could not be controlled: {b}.", { a: k._name(ent), b: why(e).replace(/\.$/, "") }), { error: true }); return false; }
  }

  /** A thing from the catalogue that works and that a tap does not turn on or off: the tap says what it is doing. A speaker opens its player instead. */
  tells(ent) {
    const k = this.k; if (dom(ent) === "media_player" || this.controllable(ent) || this.timeTravel() || (k._fn && k._fn.only()) || !k.profileAllows(ent)) return false;
    return Object.values({ ...k._data?.planItems, ...k._fmStorage }).some((f) => f.type && linked(f).ent === ent && (workOf(f.type, ent) || timeText(k._hass, f.type, k._stat(ent))));   // an oven only while it has time left
  }

  /** A thing from the catalogue with a card of its own (thing-card.js). A tap on it never starts anything, whatever it is connected to: what can be turned on or off has a button in the card. */
  hasCard(ent) {
    const k = this.k; if (dom(ent) === "media_player" || this.timeTravel() || (k._fn && k._fn.only()) || !k.profileAllows(ent)) return false;
    return Object.values({ ...k._data?.planItems, ...k._fmStorage }).some((f) => f.type && linked(f).ent === ent && cardOf(f.type, ent) && (cardOf(f.type, ent) !== "detail" || k._hass?.demo || k._hass?.entities?.[ent]?.device_id)) || !!houseCar(k, ent);
  }

  /** A name in a list beside the house: the same card as a tap on the thing in 3D, and Home Assistant's box for everything else. A name in a list never turns anything on or off. */
  open(ent) {
    ent = cleanEnt(ent); if (this.tells(ent) || this.hasCard(ent)) this.press(ent); else this.k._moreInfo(ent);
  }

  /** card: false when the card had nothing to say, and the tap does what it does for everything else. */
  press(ent, card = true) {
    const k = this.k; ent = cleanEnt(ent); const tells = this.tells(ent);
    if (card && (tells || this.hasCard(ent))) {
      import("./thing-card.js").then((m) => m.showCard(k, ent, this) || (tells || this.controllable(ent) ? k._moreInfo(ent) : this.press(ent, false))).catch((e) => { console.error("sg-hus-3d: thing", e); k._moreInfo(ent); });
      return false;
    }
    if (dom(ent) === "media_player" && k.getAttribute("data-design") === "2" && !this.timeTravel() && !(k._statusRow && k._statusRow.active && k._mode.modeKey === "planera")) {
      import("./player-panel.js").then((m) => m.playerPanel(k).openUp(ent)).catch((e) => { console.error("sg-hus-3d: spelarpanel", e); k._moreInfo(ent); });
      return true;
    }
    if (showDoor(k, ent)) return false;
    if ((dom(ent) === "cover" || dom(ent) === "lock") && k._menu && !(k._statusRow && k._statusRow.active && k._mode.modeKey === "planera")) { k._menu.openUp(ent); return false; }   // Open … and Lock … ask before anything moves, also in an example home, where Home Assistant has no box to show
    if (!this.controllable(ent) || this.timeTravel() || (k._statusRow && k._statusRow.active && k._mode.modeKey === "planera")) { k._moreInfo(ent); return false; }
    const now = performance.now(), f = this.justNow; if (f && f.ent === ent && now - f.t < 380) return true;
    if (this.flew) return true;
    if (dom(ent) === "light") {
      const b = this.confirm; if (!b || b.ent !== ent || now - b.t > 5000) { this.confirm = { ent, t: now }; this.receipt(say(this.turnedOn(ent) ? "Turn off {a}? Tap the lamp again." : "Turn on {a}? Tap the lamp again.", { a: k._name(ent) }), { silent: true }); return true; }
      this.confirm = null;
    }
    this.justNow = { ent, t: now };
    const tv = ((k._data && k._data.tv) || []).find((t) => (t.player || []).includes(ent)); if (tv) { this.tvToggle(tv); return true; }
    const outdoor = (k._outdoor || []).find((u) => u.ent.length > 1 && u.ent.includes(ent)), alla = outdoor ? outdoor.ent : [ent];
    this.assign(alla, !alla.some((e) => this.turnedOn(e)), { nameLabel: outdoor ? k._name(ent) : undefined, receipt: true });
    return true;
  }

  tvDisplay(t) {
    return (t.player || []).filter((e) => { const s = this.k._stat(e); return this.responding(e) && s.attributes && s.attributes.device_class === "tv" && TV_THINGS.has(s.state); });
  }
  tvRunning(t) {
    const sk = this.tvDisplay(t);
    if (sk.length) return sk.some((e) => this.turnedOn(e));
    return (t.player || []).some((e) => { const s = this.k._stat(e); return !!s && ["playing", "buffering"].includes(s.state); });
  }
  tvToggle(t) {
    const ok = (t.player || []).filter((e) => this.responding(e)), sk = this.tvDisplay(t), running = this.tvRunning(t);
    if (!ok.length) return this.receipt(say("{a} is not responding right now.", { a: t.nameLabel }), { error: true });
    const goal = running ? (sk.length ? sk : ok).filter((e) => this.turnedOn(e)) : [sk[0] || ok[0]];
    return this.assign(goal.length ? goal : ok.filter((e) => this.turnedOn(e)), !running, { nameLabel: t.nameLabel, receipt: true });
  }

  toggle(ent, o) { return this.assign([ent], !this.turnedOn(ent), o); }

  async assign(ents, turnedOn, o = {}) {
    const k = this.k; ents = [...new Set(ents.map(cleanEnt))]; if (!ents.length) return false;
    let fa = ents.filter((e) => k.profileAllows(e));
    const sp = fa.filter((e) => this.sourceInterlock(e));
    if (sp.length && !this.timeTravel() && !(k._fn && k._fn.only())) { this.receipt(sp.length === 1 ? this.sourceInterlock(sp[0]) : say("{a} are only controlled from Home Assistant.", { a: listCard(k._hass, sp.map((e) => k._name(e))) }), { error: true }); fa = fa.filter((e) => !sp.includes(e)); if (!fa.length) return false; }
    if (this.timeTravel() || (k._fn && k._fn.only()) || !fa.length) { this.blocked(ents[0]); return false; }
    if (this.noContact()) return false;
    const deadOnes = fa.filter((e) => !this.responding(e)); let goal = fa.filter((e) => this.responding(e) && this.turnedOn(e) !== turnedOn);
    if (!goal.length) { if (deadOnes.length) this.receipt(say("{a} is not responding right now.", { a: listCard(k._hass, deadOnes.map((e) => k._name(e))) }), { error: true }); return false; }
    const fr = goal.filter((e) => this.askFirst(e, turnedOn));
    if (fr.length) {
      const [title, text, ja] = !turnedOn ? OFF_WORDS(fr) : fr.every((e) => dom(e) === "light") ? ["Turn on {a}?", "It is set to ask first.", "Turn on"] : ["Switch on {a}?", "It is set to ask first.", "Switch on"];
      if (!(await ask(k, { title: say(title, { a: listCard(k._hass, fr.map((e) => k._name(e))) }), text, ja, no: "Cancel", dangerous: !turnedOn }))) return false;
      goal = goal.filter((e) => this.responding(e) && this.turnedOn(e) !== turnedOn); if (!goal.length || this.blocked(goal[0])) return false;
    }
    const before = goal.map((e) => [e, this.remembers(e)]), light = goal.every((e) => dom(e) === "light"), nameLabel = o.nameLabel || listCard(k._hass, goal.map((e) => k._name(e)));
    const undo = o.undo ? () => this.assign(before.map((f) => f[0]), !turnedOn, { nameLabel: say("{a} (undone)", { a: nameLabel }), receipt: true, extra: Object.fromEntries(before) }) : null;
    const surr = { remaining: new Set(goal), error: [], undo: goal.length > 1 ? undo : null };
    for (const e of goal) this.wait(e, turnedOn, surr);
    this.draw();
    if (o.receipt || o.undo) this.receipt(`${nameLabel}: ${say(light ? (turnedOn ? "lit" : "off (light)") : turnedOn ? "on" : "off")}`, { undo });
    await Promise.all(goal.map(async (e) => { if (!(await this.service(dom(e), turnedOn ? "turn_on" : "turn_off", e, turnedOn && o.extra && o.extra[e], { silent: true, refused: (x) => { surr.no = x; } }))) this.done(e, false, surr); }));
    return true;
  }

  remembers(e) {
    const a = (this.k._stat(e) || {}).attributes || {}, out = {};
    if (dom(e) !== "light" || !this.turnedOn(e)) return out;
    if (a.brightness != null) out.brightness = a.brightness;
    if (a.color_mode === "color_temp" && a.color_temp_kelvin) out.color_temp_kelvin = a.color_temp_kelvin;
    else if (["hs", "rgb", "xy", "rgbw", "rgbww"].includes(a.color_mode) && Array.isArray(a.rgb_color)) out.rgb_color = a.rgb_color;
    return out;
  }
  undo() { const f = this.undoFn; this.hide(true); if (f) f(); }

  wait(e, turnedOn, surr) {
    const f = this.waiting.get(e); if (f) { clearTimeout(f.t); f.surr.remaining.delete(e); }
    const s = ((this.k._hassLive || {}).states || {})[e], p = { turnedOn, surr, stamp: f && s ? s.last_updated : null };
    p.t = setTimeout(() => this.done(e, this.responded(e, turnedOn), surr), REPLY_MS);
    this.waiting.set(e, p); this.ver++;
  }
  liveOn(e) { const h = this.k._hassLive, s = h && h.states && h.states[e]; return !s || DEAD.has(s.state) ? null : onMode(e, s); }
  responded(e, turnedOn) { const l = this.liveOn(e); return l === turnedOn || (l === null && !turnedOn && dom(e) === "media_player"); }
  finish(e, p, ok) {
    clearTimeout(p.t); this.waiting.delete(e); this.ver++;
    p.surr.remaining.delete(e); if (!ok) p.surr.error.push(e);
    if (!p.surr.remaining.size && p.surr.error.length) this.receipt(say(p.surr.no?.code ? "{a} could not be controlled: {b}." : "{a} did not respond. Try again.", { a: listCard(this.k._hass, p.surr.error.map((x) => this.k._name(x))), b: p.surr.no?.code ? why(p.surr.no).replace(/\.$/, "") : "" }), { error: true, undo: p.surr.undo });
  }
  done(e, ok, surr) {
    const p = this.waiting.get(e); if (!p || p.surr !== surr) return;
    this.finish(e, p, ok); this.draw();
  }

  over(h) {
    if (!this.waiting.size || !h || !h.states) return h;
    for (const [e, p] of [...this.waiting]) if (this.responded(e, p.turnedOn) && !(p.stamp && (h.states[e] || {}).last_updated === p.stamp)) this.finish(e, p, true);
    if (!this.waiting.size) return h;
    if (this.cache && this.cache.h === h && this.cache.ver === this.ver) return this.cache.v;
    const v = Object.create(h), st = Object.assign({}, h.states);
    for (const [e, p] of this.waiting) if (st[e]) st[e] = Object.assign({}, st[e], { state: p.turnedOn ? "on" : "off" });
    v.states = st; this.cache = { h, ver: this.ver, v };
    return v;
  }
  draw() { const k = this.k; if (k._hassLive && k.isConnected) k.hass = k._hassLive; }

  afterHass() {
    if (this.k._menu) this.k._menu.update();
    if (this.k._player) this.k._player.update();
    if (this.k._common) this.k._common.update();
    const k = this.k, L = k._statusRow, sheet = L && L.roomSheet(), st = k._hass && k._hass.states; if (!sheet || !st) { this.sheetSig = ""; return; }
    let sig = sheet.g;
    for (const b of k._sheet.el.querySelectorAll(".sgark-inre .sg-rad[data-e]")) { const e = b.dataset.e, s = st[e]; sig += "|" + (s ? s.state + ((s.attributes || {}).brightness || "") + (this.waiting.has(e) ? "*" : "") : ""); }
    if (sig === this.sheetSig) return;
    this.sheetSig = sig; L.show(false);
  }

  receipt(txt, o = {}) {
    const el = this.el; if (!el) return;
    const b = el.querySelector("button");
    if (!o.undo && b === this.k.shadowRoot.activeElement) this.focusOutOf();
    this.undoFn = o.undo || null; b.hidden = !o.undo;
    el.classList.toggle("fel", !!o.error); el.classList.remove("tom");
    const t = el.querySelector(".sgkv-t");
    t.setAttribute("aria-live", o.silent ? "off" : "polite"); t.textContent = txt;
    this.putAt();
    window.addEventListener("scroll", this.relocate, { capture: true, passive: true });
    this.kvTime();
  }
  kvTime() { clearTimeout(this.kvT); this.kvT = setTimeout(() => this.hide(), this.undoFn || this.el.classList.contains("fel") ? UNDO_MS : 3500); }

  putAt() {
    const el = this.el, card = this.k._card.getBoundingClientRect(), frame = this.k._frame_el.getBoundingClientRect(), vh = window.innerHeight;
    el.style.maxWidth = frame.width > 200 ? Math.round(frame.width - 20) + "px" : "";   // beside a panel the picture is narrower than the card: a long text wraps and stays in it
    const h = el.offsetHeight, iImage = frame.bottom > h + 70, bottom = Math.min(iImage ? frame.bottom : card.bottom, vh);
    let top = Math.max(10, Math.round(bottom - card.top - h - 10 - (parseFloat(this.k._card.style.getPropertyValue("--sg-lagh")) || 0)));

    const p = this.k._panel;
    if (iImage && p && !p.hidden && this.k._card.classList.contains("smal")) top = Math.max(10, Math.round(p.getBoundingClientRect().top - card.top - h - 8));
    el.style.top = top + "px";
    el.style.left = Math.round(iImage ? frame.left - card.left + frame.width / 2 : card.width / 2) + "px";
  }
  focusOutOf() { const A = this.k._sheet && this.k._sheet.el, t = (A && !A.hidden && A.querySelector("[data-key=alla]")) || this.k._canvas; if (t) t.focus({ preventScroll: true }); }
  hide(focus) {
    const el = this.el; if (!el) return;
    clearTimeout(this.kvT); window.removeEventListener("scroll", this.relocate, { capture: true });
    const a = this.k.shadowRoot && this.k.shadowRoot.activeElement;
    if (focus && a && el.contains(a)) this.focusOutOf();
    this.undoFn = null; el.classList.add("tom"); el.classList.remove("fel"); el.querySelector("button").hidden = true; el.querySelector(".sgkv-t").textContent = "";
  }
}
