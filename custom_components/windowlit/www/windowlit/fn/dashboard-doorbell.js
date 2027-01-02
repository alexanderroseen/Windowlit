// Someone rings: the dashboard shows the camera at the door for a minute, over whatever is open, and then everything is as it was. A visit nobody saw stays on Home
// with its time and picture, and with the recording from that moment (clip.js, the same clips as in Cameras), until someone takes it away.
//   doorbell: { entity: event.x | binary_sensor.x | button.x, camera: camera.x, seconds: 60 }      without a camera: the doorbell's own, else the one on Home. Without doorbell this file is never fetched
// Only a press that happens while the page is looking counts: not what the page finds when it opens, not a restart, not an entity that comes back.
// Nothing can be unlocked here. An alarm goes first, and so does a question that waits for an answer.
//   pressed(old, s)       the time of a new press, or 0
//   pick(r, at, now)      which of the camera's clips shows the visit: { clip }, { wait: true } or { none: true }
//   Doorbell              what the card and Home talk to
import { entry, starting, dead, clock, nameOf, bellCamera } from "./dashboard-state.js";
import { focusBack } from "./quick-morph.js";
import { icon } from "./icons.js";
import { esc } from "./text.js";
import { t } from "./lang.js";

const SHOW_S = 60, GAP_MS = 10e3, FRESH_MS = 5e3, TURN_MS = 1e3, STILL_MS = 2e3, TRIES = 5, GHOST_MS = 400, SWIPE = 10, MOST = 5, WIDTH = 640;
export const READY_MS = 10 * 60e3, AGAIN_MS = 15e3;   // a clip is on the memory card a minute or so after the camera has stopped recording: after ten there will be none
const STORE = "windowlit-visits", TIMED = new Set(["event", "button", "input_button"]);   // their state is the time of the last press
const NO_KEY = /^(Tab|Shift|Control|Alt|AltGraph|Meta|Fn|CapsLock|NumLock|Audio|Media|Unidentified)/, NO_PRESS = /release|motion/;
const ms = (s) => Date.parse(s || "") || 0, domain = (e) => String(e).split(".")[0];

export const CSS = `
  dialog.ring{box-sizing:border-box;width:100vw;height:100vh;height:100dvh;max-width:none;max-height:none;margin:0;padding:var(--d-it) var(--d-ir) 0 var(--d-il);border:0;background:var(--d-card);color:var(--d-text);font:inherit;overflow:hidden;overscroll-behavior:contain}dialog.ring[open]{display:flex;flex-direction:column}dialog.ring::backdrop{background:#000}
  .ring .pic{flex:1 1 0;min-height:0;position:relative;background:#000;color:#ecebe8;overflow:hidden}.ring.live{touch-action:none}
  .ring .pic>img,.ring .film,.ring .film>*{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;--video-max-height:100%}.ring .film:empty,.ring .pic>img[hidden]{display:none}
  .ring .pic>p{position:absolute;inset:0;margin:0;padding:24px;display:flex;align-items:center;justify-content:center;gap:12px;text-align:center}.ring .pic>p[hidden]{display:none}
  .ring .cap{flex:none;display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;padding:14px 20px calc(14px + var(--d-low))}.ring .cap>.sg-i{width:28px;height:28px}.ring .cap .w{flex:1 1 11rem;min-width:0}.ring h2{margin:0;font-size:1.375rem;font-weight:600;line-height:1.2;overflow-wrap:break-word}.ring .cap p{margin:2px 0 0;color:var(--d-dim)}.ring .cap p:empty{display:none}
  .home .visit:empty{display:none}.home .visit{flex:none}.home .missed{display:grid;grid-template-columns:104px minmax(0,1fr) auto;gap:4px 12px;padding:10px;align-items:center}
  .home .missed .pict{grid-row:1/3;align-self:stretch;min-height:92px;position:relative;padding:0;border:0;border-radius:12px;overflow:hidden;background:var(--d-inset);color:var(--d-dim);display:flex;align-items:center;justify-content:center}.home .missed .pict img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
  .home .missed .pict .sg-i{color:var(--d-lit)}.home .missed .w b{display:block;font-weight:600;overflow-wrap:break-word}.home .missed .w small{display:block;font-size:.9375rem;color:var(--d-dim)}.home .missed .btn{grid-column:2/4;justify-self:start;max-width:100%}
  .narrow .home .visit{order:2}.big .home .missed{grid-template-columns:minmax(0,1fr) auto}.big .home .missed .pict{grid-column:1/3;grid-row:auto;min-height:120px}.big .home .missed .btn{grid-column:1/3}
`;

/** When the bell was pressed, going from one state object to the next, or 0 when nobody pressed it. gap: the page has just had no contact. */
export function pressed(old, s, gap = false) {
  if (!old || !s || old === s || old.state === "unavailable" || s.state === "unavailable" || s.state === "unknown") return 0;
  const a = s.attributes || {}, kind = domain(s.entity_id);
  if (kind === "binary_sensor") return !gap && old.state === "off" && s.state === "on" ? ms(s.last_changed) || Date.now() : 0;   // after a gap "on" can be older than it seems
  if (!TIMED.has(kind)) return 0;
  const at = ms(s.state), was = ms(old.state); if (!at || at <= was) return 0;
  if (!was && Math.abs(ms(s.last_changed) - at) > FRESH_MS) return 0;   // never pressed before, as far as we know: then the press and the change are the same moment
  const type = String(a.event_type || ""); return kind === "event" && (NO_PRESS.test(type) || (type !== "ring" && a.device_class === "doorbell" && (a.event_types || []).includes("ring"))) ? 0 : at;
}

/** r: from mowAt(). A clip that ended just before the bell rang is only the visit when no better one can still come. */
export function pick(r, at, now = Date.now()) {
  if (r.missing) return { none: true };
  const its = (r.mow || []).find((x) => x.start - 5e3 <= at && at <= x.end); if (its) return { clip: its };
  if (now - at < READY_MS) return { wait: true };
  return r.covered ? { clip: r.covered } : { none: true };
}

/** Something waits for a yes, a no or an Undo: in the card, or in a dialog of Home Assistant's own. */
export function asking(card) {
  if (card.shadowRoot.querySelector(".say .btn, .told .btn") || Object.values(card._views || {}).some((v) => v.house && v.house._pend)) return true;
  const ha = document.querySelector("home-assistant"), all = ha && ha.shadowRoot ? [...ha.shadowRoot.children] : [];
  return all.some((e) => /^DIALOG-/.test(e.tagName) && e.shadowRoot && e.shadowRoot.querySelector("ha-dialog[open],ha-md-dialog[open],ha-wa-dialog[open],wa-dialog[open],ha-adaptive-dialog[open],dialog[open]"));
}
const focused = (card) => { let a = document.activeElement || card.shadowRoot; while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement; return a && a !== document.body ? a.activeElement || a : null; };
const playing = (el) => { for (const v of [el, ...(el.querySelectorAll ? el.querySelectorAll("*") : [])]) { if (v.tagName === "VIDEO" && v.readyState > 1) return true; if (v.shadowRoot && playing(v.shadowRoot)) return true; } return false; };

export class Doorbell {
  constructor(card) {
    this.card = card; const c = card.config.doorbell; this.bell = (entry(c) || {}).entity || "";
    const s = Number(c.seconds); this.ms = (s > 0 ? Math.min(s, 600) : SHOW_S) * 1e3; this.until = 0; this.now = null; this.alarm = false; this.key = `${STORE}:${this.bell}`;
    try { const l = JSON.parse(localStorage.getItem(this.key) || "[]"); this.list = Array.isArray(l) ? l.filter((v) => v && v.at > 0) : []; } catch (e) { this.list = []; }
    const st = document.createElement("style"); st.textContent = CSS; this.root = card.shadowRoot.querySelector(".dash"); this.root.append(st);
    if (card.hass) this.take(card.hass);   // what the bell says now is where we start from
  }
  /** The one that is chosen, else the doorbell's own, else the camera on Home. Asked each time: what belongs to what is known a moment after the page has opened. */
  get cam() { const c = this.card.config; return entry((c.doorbell || {}).camera) || bellCamera(this.card.hass, this.bell) || entry(c.camera); }
  save() {
    const put = (l) => { try { localStorage.setItem(this.key, JSON.stringify(l.map(({ at, img, none }) => ({ at, img, none })))); return true; } catch (e) { return false; } };
    if (!put(this.list)) put(this.list.map((v, i) => (i ? { ...v, img: "" } : v))) || put(this.list.map((v) => ({ ...v, img: "" })));   // no room: the time is worth more than the picture
  }

  // ---------- the bell ----------
  /** Every new state of the home goes through here. True when someone has just pressed the bell. */
  take(h, gap = false) {
    const s = h.states[this.bell], old = this.old, now = Date.now(); if (gap) this.gap = now + GAP_MS; this.old = s; if (s === old || starting(h)) return false;
    const late = now < (this.gap || 0), at = pressed(old, s, late); if (!at) return false;
    this.press(at, (late ? at : now) + this.ms); return true;
  }
  press(at, until) {
    const now = Date.now(); let v = this.now;
    if (!v) { v = { at }; this.list = [v, ...this.list].slice(0, MOST); this.save(); if (until > now) this.still(v); }   // kept at once: the page may be closed before the minute is over
    if (until <= now) return; this.now = v; this.until = Math.max(this.until, until); if (!this.timer) this.timer = setInterval(() => { if (this.turn()) this.card.redraw(); }, TURN_MS);
  }
  /** Called with every drawing: shows the camera as soon as nothing more important is in the way, and never after its time. */
  tick(alarm) { this.alarm = alarm; if (alarm && this.sheet) this.shut(); this.turn(); }
  /** True when the visit is over. */
  turn() {
    if (!this.now) return false; if (Date.now() >= this.until) { this.end(); return true; } if (this.open && playing(this.ring.querySelector(".film"))) this.ring.querySelector("img").hidden = true;   // the film can have another shape than the still
    if (this.open || document.hidden || this.card.lost) return false;
    if (!this.alarm && !asking(this.card)) this.show(); else if (this.alarm && this.told !== this.now && !asking(this.card)) { this.told = this.now; this.card.say(t(this.card.hass, "Someone is at the door")); }
    return false;
  }
  end() { clearInterval(this.timer); this.timer = 0; this.now = null; this.until = 0; if (this.open) this.hide(); }
  /** Someone was there and closed it: then the visit is not missed. */
  seen() { const v = this.now; if (v) { this.list = this.list.filter((x) => x !== v); this.save(); } this.end(); this.card.redraw(); }
  stop() { this.end(); if (this.sheet) this.shut(); this.gone = true; }

  // ---------- the camera, for a minute ----------
  get open() { return !!(this.ring && this.ring.open); }
  /** How what lies open is closed, for Back. The camera lies above the recording. */
  get sheet() { return this.open ? () => this.seen() : this.film && this.film.open ? () => this.film.close() : null; }
  shut() { if (this.open) this.hide(); if (this.film && this.film.open) this.film.close(); }
  dialog(name, inner) {
    const d = document.createElement("dialog"); d.className = "ring " + name; d.setAttribute("aria-labelledby", name + "-h");
    d.innerHTML = `<div class="pic"><img alt="" hidden><p></p><div class="film"></div></div><div class="cap">${inner}</div><div class="sr told-sr" role="status"></div>`; this.root.append(d); return d;
  }
  build() {
    const d = this.ring = this.dialog("live", `${icon("notice")}<div class="w"><h2 id="live-h"></h2><p class="under"></p></div><button type="button" class="btn main">${esc(t(this.card.hass, "Close"))}</button>`); let from = null;
    // Any press, swipe or key closes it. A press that was on its way to what lay here before is not meant for the camera.
    const go = (ev) => { if (Date.now() - this.at < GHOST_MS) return; ev.preventDefault?.(); if (this.open) this.seen(); };
    d.addEventListener("click", go); d.addEventListener("wheel", go); d.addEventListener("keydown", (ev) => { if (!NO_KEY.test(ev.key)) go(ev); });
    d.addEventListener("pointerdown", (ev) => { from = [ev.clientX, ev.clientY]; }); d.addEventListener("pointerup", (ev) => { if (from && Math.hypot(ev.clientX - from[0], ev.clientY - from[1]) > SWIPE) go(ev); from = null; });
    d.addEventListener("close", () => { if (this.shown && !d.open) this.seen(); });   // closed by the browser itself: Back on a phone
  }
  show() {
    if (!this.ring) this.build(); const d = this.ring, h = this.card.hass, v = this.now, $ = (s) => d.querySelector(s), name = this.cam ? nameOf(h, this.cam) : "", sec = Math.max(1, Math.round((this.until - Date.now()) / 1e3));
    $("h2").textContent = t(h, "Someone is at the door"); $(".under").textContent = [name, clock(h, v.at)].filter(Boolean).join(" · "); $(".btn").textContent = t(h, "Close"); $(".told-sr").textContent = "";
    this.from = focused(this.card); this.at = Date.now(); this.shown = true; this.frame(v); d.showModal(); $(".btn").focus({ preventScroll: true }); d.dispatchEvent(new CustomEvent("windowlit-sheet", { bubbles: true, composed: true }));   // Back closes it
    $(".told-sr").textContent = name ? t(h, "{a} is shown for {n} seconds", { a: name, n: sec }) : ""; if (!this.looking) this.still(v); this.live(v).catch(() => {});
  }
  hide() {
    this.shown = false; const d = this.ring; d.querySelector(".film").replaceChildren(); d.close(); const f = this.from; this.from = null; if (f) focusBack(f, this.card.shadowRoot.querySelector("nav [aria-current]"));
  }
  /** The latest picture, or words where it should have been. */
  frame(v) {
    if (!this.ring) return; const h = this.card.hass, img = this.ring.querySelector("img"), p = this.ring.querySelector(".pic p"), src = v.last || v.img || ""; img.hidden = !src || playing(this.ring.querySelector(".film")); if (src) img.src = src; p.hidden = !!src;
    p.textContent = t(h, !this.cam || v.fail ? "The camera is not responding" : "Loading …");
  }
  /** Stills until the live picture runs. The first one is kept with the visit. */
  still(v, no = 0) {
    const h = this.card.hass, s = this.cam && h && h.states[this.cam.entity], src = s && s.attributes.entity_picture; this.looking = true; clearTimeout(this.stillT);
    const next = (n) => { if (this.now === v && !this.gone && (this.open || !v.img) && n < TRIES) this.stillT = setTimeout(() => (playing(this.ring ? this.ring.querySelector(".film") : {}) ? (this.looking = false) : this.still(v, n)), STILL_MS); else this.looking = false; };
    if (!src || dead(h, this.cam.entity)) { v.fail = true; this.frame(v); return next(no + 1); }
    const img = new Image(), u = src + (src.includes("?") ? "&" : "?") + "t=" + Date.now(); img.onload = () => { v.last = img.src; v.fail = false; if (!v.img && this.list.includes(v)) this.keep(v, img); if (this.now === v) this.frame(v); next(0); };
    img.onerror = () => { v.fail = true; if (this.now === v) this.frame(v); next(no + 1); }; img.src = h.hassUrl ? h.hassUrl(u) : u;
  }
  keep(v, img) {
    try { const c = document.createElement("canvas"), k = Math.min(1, WIDTH / img.naturalWidth); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); v.img = c.toDataURL("image/jpeg", 0.75); } catch (e) { return; }
    this.save(); this.card.redraw();
  }
  async live(v) {
    const s = this.cam && this.card.hass.states[this.cam.entity]; if (!s || dead(this.card.hass, this.cam.entity)) return;
    if (!customElements.get("ha-camera-stream")) {   // Home Assistant fetches its player with the first card that needs it
      const hj = window.loadCardHelpers && (await window.loadCardHelpers()); if (!hj) return; hj.createCardElement({ type: "picture-entity", entity: s.entity_id, camera_view: "live", show_name: false, show_state: false });
      await Promise.race([customElements.whenDefined("ha-camera-stream"), new Promise((r) => setTimeout(r, 4e3))]); if (!customElements.get("ha-camera-stream")) return;
    }
    if (this.now !== v || !this.open) return; const el = document.createElement("ha-camera-stream"); Object.assign(el, { hass: this.card.hass, stateObj: s, muted: true, controls: false, allowExoPlayer: false }); el.setAttribute("aria-label", t(this.card.hass, "Live view from {a}", { a: nameOf(this.card.hass, this.cam) }));
    this.ring.querySelector(".film").replaceChildren(el);
  }

  // ---------- the missed visit on Home ----------
  /** The latest one. The pictures are put in by pictures(): they are too long to compare with every drawing. */
  html(h, now = Date.now()) {
    const l = this.list.filter((x) => !(this.open && x === this.now)), v = l[0]; if (!v) return ""; const k = clock(h, v.at, now), at = ` data-at="${v.at}"`;
    return `<div class="card missed" role="group" aria-label="${esc(t(h, "Missed visit"))}">${v.img ? `<button type="button" class="pict" data-visit="show"${at} aria-label="${esc(t(h, "Show the picture from {k}", { k }))}"><img alt=""></button>` : `<span class="pict">${icon("notice")}</span>`}<div class="w"><b>${esc(t(h, "Missed visit"))}</b><small>${esc([k, l.length > 1 ? t(h, "{n} more", { n: l.length - 1 }) : ""].filter(Boolean).join(" · "))}</small></div><button type="button" class="round" data-visit="gone"${at} aria-label="${esc(t(h, "Remove the missed visit {k}", { k }))}">${icon("x")}</button>${v.none || !this.cam ? "" : `<button type="button" class="btn" data-visit="clip"${at}>${esc(t(h, "See the recording"))}</button>`}</div>`;
  }
  pictures(el) { const b = el.querySelector(".pict[data-at]"), v = b && this.list.find((x) => String(x.at) === b.dataset.at), img = b && b.querySelector("img"); if (v && img && img.getAttribute("src") !== v.img) img.setAttribute("src", v.img); }
  act(what, at) {
    const v = this.list.find((x) => String(x.at) === String(at)); if (!v) return; if (what !== "gone") return this.watch(v, what === "clip"); const h = this.card.hass, i = this.list.indexOf(v);
    this.list = this.list.filter((x) => x !== v); this.save(); this.card.redraw(); this.card.say(t(h, "The visit is removed"), { label: t(h, "Undo"), ms: 7e3, run: () => { this.list = [...this.list.slice(0, i), v, ...this.list.slice(i)]; this.save(); this.card.redraw(); } });
  }

  // ---------- its picture and its recording ----------
  watch(v, play) {
    if (!this.film) {
      const d = this.film = this.dialog("clip", `<div class="w"><h2 id="clip-h"></h2><p class="under"></p><p class="how" role="status"></p></div><button type="button" class="btn" data-clip>${esc(t(this.card.hass, "See the recording"))}</button><button type="button" class="btn" data-shut>${esc(t(this.card.hass, "Close"))}</button>`);
      d.addEventListener("click", (ev) => { const b = ev.target.closest("button"); if (b && b.dataset.shut !== undefined) d.close(); else if (b && b.dataset.clip !== undefined) this.look(this.visit); });
      d.addEventListener("close", () => { this.leave(); const f = this.back; this.back = null; if (f) focusBack(f, this.card.shadowRoot.querySelector(".home h1")); });
    }
    if (this.film.open) return; const d = this.film, h = this.card.hass, $ = (s) => d.querySelector(s), img = $("img"), k = clock(h, v.at); this.visit = v; this.back = focused(this.card);
    $("h2").textContent = t(h, "Missed visit"); $(".under").textContent = [this.cam ? nameOf(h, this.cam) : "", k].filter(Boolean).join(" · "); $("[data-shut]").textContent = t(h, "Close"); img.hidden = !v.img; if (v.img) img.src = v.img; img.alt = t(h, "Picture from {k}", { k }); $(".pic p").hidden = !!v.img; $(".pic p").textContent = t(h, "There is no picture from this visit");
    this.how(""); d.showModal(); $("[data-shut]").focus({ preventScroll: true }); d.dispatchEvent(new CustomEvent("windowlit-sheet", { bubbles: true, composed: true })); if (play) this.look(v);
  }
  /** What is said below the picture, and what the button does: "" for no button. */
  how(text, button = this.visit.none || !this.cam ? "" : "See the recording") { const h = this.card.hass, p = this.film.querySelector(".how"), b = this.film.querySelector("[data-clip]"), s = text && t(h, text), at = this.card.shadowRoot.activeElement; if (p.textContent !== s) p.textContent = s; if (!button && at === b) this.film.querySelector("[data-shut]").focus(); b.hidden = !button; if (button) b.textContent = t(h, button); }
  leave() { this.nr = (this.nr || 0) + 1; clearTimeout(this.againT); if (this.film) this.noFilm(); }
  noFilm() { this.film.querySelector(".film").replaceChildren(); this.film.querySelector("img").hidden = !this.visit.img; }
  /** Nothing is asked of the camera before someone wants to see it. again: by itself, while the camera is still writing. */
  async look(v, again = false) {
    this.leave(); const nr = this.nr, mine = () => nr === this.nr && this.film.open, later = (text) => { this.how(text, ""); this.againT = setTimeout(() => this.look(v, true), AGAIN_MS); }; if (!again) this.how("Looking for the recording …", "");
    let x, m; const cam = this.cam.entity, h = this.card.hass;
    try {
      const [clip, data] = await Promise.all([import("./clip.js"), import("./camera-data.js")]); m = clip; let r;
      // The media library calls the camera what the device is called; the settings may have a name of their own for it.
      for (const c of [{ nameLabel: data.cameraName(h, cam), id: cam.split(".")[1].replace(/_(main|sub|ext|clear|fluent|balanced)$/, "") }, { nameLabel: this.cam.name, id: ((h.devices || {})[((h.entities || {})[cam] || {}).device_id] || {}).name }]) { r = await m.mowAt(h, c, v.at); if (!r.missing) break; }
      if (!mine()) return; x = pick(r, v.at);
    } catch (e) { if (!mine()) return; if (Date.now() - v.at < READY_MS) return later("The recording could not be fetched. Trying again."); return this.how("The recording could not be fetched", "Try again"); }
    if (x.wait) return later("The recording is not ready yet. Trying again.");
    if (x.none) { v.none = true; this.save(); this.how("There is no recording of this visit"); return this.card.redraw(); }
    const failed = () => { if (!mine()) return; this.noFilm(); this.how("The recording could not be played", "Try again"); };
    try {
      const url = await m.link(h, x.clip.id); if (!mine()) return; const el = await m.player(h, h.hassUrl ? h.hassUrl(url) : url, t(h, "The recording from {k}", { k: clock(h, v.at) }), cam); if (!mine()) return;
      const own = el.tagName === "VIDEO"; if (v.img) el[own ? "poster" : "posterUrl"] = v.img; if (own) el.addEventListener("error", failed); this.film.querySelector(".film").replaceChildren(el); this.how("The recording is playing", "");
      if (!own) await el.updateComplete; const film = own ? el : el.shadowRoot && el.shadowRoot.querySelector("video"); if (!mine()) return;
      if (film) film.addEventListener("playing", () => { if (mine()) this.film.querySelector("img").hidden = true; }); m.jumpTo(film, (v.at - x.clip.start) / 1000 - 3);
    } catch (e) { failed(); }
  }
}
export const open = (card) => new Doorbell(card);
