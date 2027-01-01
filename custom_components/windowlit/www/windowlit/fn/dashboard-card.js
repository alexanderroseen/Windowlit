// The whole dashboard as one card: the menu (Home, Rooms, Lighting, More), one view at a time. Each view is fetched the first time it is opened.
// The card is as high as the space below Home Assistant's own header, so nothing is cut off on a lower screen: the house shrinks first.
import { FOLD_ARROW } from "./fold-arrow.js";
import { loadTypeface } from "./design2.js";
import { icon } from "./icons.js";
import { esc, keepNames } from "./text.js";
import { morph } from "./quick-morph.js";
import { FOLD, PHRASE } from "./dashboard-names.js";
import { Few, lookAgain, homeNow, starting, hasStarted, sentence, share, hidesNow, hidesSince, hiddenHome, hiddenConf, resident } from "./dashboard-state.js";
import { read } from "./ha-storage.js";
import { DASH_SHAPES, DASH_THEMES, DEFAULT, THEMES, wear } from "./themes.js";
import { t, lang, loadLanguage, hhmm } from "./lang.js";
import { swipeAway, grip, rise } from "./sheet-swipe.js";

export const TABS = [["home", "home", "Home"], ["rooms", "rooms", "Rooms"], ["lighting", "lightBulb", "Lighting"], ["more", "more", "More"]];
const VIEWS = { home: () => import("./dashboard-home.js"), rooms: () => import("./dashboard-rooms.js"), lighting: () => import("./dashboard-lighting.js"), more: () => import("./dashboard-more.js") };
const DRAW_MS = 250, WIDE = 840, LOW = 500, PAIR = 600, BIG = 17, PREVIEW = 640, PHONE = 500, FAR_MS = 60e3, GHOST_MS = 400, ASK_MS = 60e3, START_ASK_MS = 10e3;
const ALL = "windowlit-show-all";
const TOLD = new Set();   // the alarms that have already brought someone to Home. It outlives the card: Home Assistant builds a new one when we come back from another view
// An open sheet has an entry of its own in the history, so that Back closes it. Closed in another way the entry stays, because taking it away would race with whatever
// the same press opens next: the next step is written over it, and Back goes past it.
const SHEET = "windowlitSheet", onSheet = () => !!(history.state && history.state[SHEET]);
// "Home" is also where a person is: a language pack can give the menu a word of its own ("Home|menu").
import { menuWord } from "./dashboard-names.js";
export { menuWord };
/** The large text when nobody is near, chosen for this screen: "yes", "no", or "" as the home has it. far: in the card goes first. */
const FAR_KEY = "windowlit-far"; let farHeld = null;   // what this browser could not save lasts as long as the page
export const farChoice = () => { let v = farHeld; if (v === null) try { v = localStorage.getItem(FAR_KEY); } catch (e) { /* as the home has it */ } return v === "yes" || v === "no" ? v : ""; };
export function setFar(v) { farHeld = null; try { if (v) localStorage.setItem(FAR_KEY, v); else localStorage.removeItem(FAR_KEY); } catch (e) { farHeld = v; } return farHeld === null; }
const TOUCH = ["pointerdown", "pointermove", "keydown", "wheel"];
const OPENS = ["click", "keyup", "windowlit-sheet"];   // after any of these a sheet may have been opened
export const tabOf = (hash) => { const id = String(hash || "").replace(/^#/, ""); return TABS.some((x) => x[0] === id) ? id : "home"; };

// The colours of every tab: an icon is neutral; amber (lit) is on or worth seeing, coral (alert) has to be done, green (ok) is fine. A colour is never alone: the words say the same, what is fine has a tick.
export const DARK = THEMES[DEFAULT].dark, LIGHT = THEMES[DEFAULT].light;

const CSS = `${FOLD_ARROW}
  :host{display:block;direction:ltr}${DASH_THEMES}${DASH_SHAPES}
  /* The notch and the line at the bottom of a phone. Home Assistant has a name of its own for them, and its page often keeps clear of them already: only what is left is ours. */
  :host{--d-low:var(--safe-area-inset-bottom,env(safe-area-inset-bottom,0px));--d-it:max(0px,calc(var(--safe-area-inset-top,env(safe-area-inset-top,0px)) - var(--d-top,0px)));--d-il:max(0px,calc(var(--safe-area-inset-left,env(safe-area-inset-left,0px)) - var(--d-left,0px)));--d-ir:max(0px,calc(var(--safe-area-inset-right,env(safe-area-inset-right,0px)) - var(--d-right,0px)))}
  .dash{height:var(--d-h,100vh);min-height:240px;box-sizing:border-box;padding:var(--d-it) var(--d-ir) 0 var(--d-il);display:flex;flex-direction:column;position:relative;background:var(--d-bg);color:var(--d-text);font:400 1rem/1.3 "SG Geist","SG Geist reserv","SG Geist reserv 2",system-ui,sans-serif;font-variant-numeric:tabular-nums;overflow:hidden}
  main{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain}main>*[hidden]{display:none!important}
  .sg-i{width:22px;height:22px;flex:none;fill:none;stroke:currentColor;stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round}
  .card{background:var(--d-card);border-radius:20px;box-sizing:border-box}
  button{cursor:pointer;-webkit-tap-highlight-color:transparent}button:focus-visible{outline:3px solid var(--d-main);outline-offset:2px;border-radius:10px}
  .btn{flex:none;min-height:44px;min-width:44px;padding:0 14px;border:1px solid var(--d-edge);border-radius:12px;background:transparent;color:inherit;font:inherit;font-weight:500}.btn.main{border-color:var(--d-main);background:var(--d-main);color:var(--d-main-text);font-weight:600;padding:0 18px}
  .btn[aria-disabled=true],.round[aria-disabled=true]{opacity:.6;cursor:default}
  .round{flex:none;width:44px;height:44px;padding:0;border:0;border-radius:50%;background:transparent;color:inherit;display:flex;align-items:center;justify-content:center}.round.fill{background:var(--d-inset)}
  nav{flex:none;display:flex;justify-content:center;align-items:center;min-height:72px;box-sizing:border-box;background:var(--d-card);border-top:1px solid var(--d-line);padding-bottom:var(--d-low)}
  nav button{flex:1;max-width:200px;min-width:min-content;min-height:60px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;border:0;background:none;color:var(--d-dim);font:inherit;font-size:.875rem;padding:0}
  nav button>span:first-child{position:relative;width:56px;height:30px;border-radius:15px;display:flex;align-items:center;justify-content:center}nav button[aria-current]{color:var(--d-text);font-weight:600}nav button[aria-current]>span:first-child{background:var(--d-chosen)}nav button:focus-visible{outline-offset:-3px}
  nav .count{position:absolute;right:2px;top:-5px;box-sizing:border-box;min-width:1.43em;height:1.43em;padding:0 .3em;border-radius:1em;background:var(--d-text);color:var(--d-card);font-style:normal;font-weight:600;font-size:min(.875rem,18px);line-height:1.43;text-align:center}nav .count.see{background:var(--d-lit)}nav .count.alert{background:var(--d-alert)}
  .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
  .bar{flex:none;display:flex;align-items:center;gap:12px;box-sizing:border-box;width:100%;min-height:52px;margin:0;padding:6px 24px;border:0;background:var(--d-card);border-bottom:1px solid var(--d-line);color:var(--d-text);font:inherit;font-weight:600;text-align:left}.bar[hidden]{display:none}button.bar{background:var(--d-alert);color:var(--d-card)}.bar span{flex:1;min-width:0;overflow-wrap:anywhere}.bar:focus-visible{outline-offset:-5px;outline-color:var(--d-card)}
  .say{flex:none;position:relative;z-index:9;height:0}.say>div{position:absolute;left:50%;bottom:12px;transform:translateX(-50%);width:max-content;pointer-events:auto;display:flex;align-items:center;gap:12px;max-width:calc(100% - 32px);box-sizing:border-box;min-height:52px;padding:4px 16px;border-radius:16px;overflow-wrap:anywhere;background:var(--d-text);color:var(--d-bg);font-weight:500}.say .btn{border-color:currentColor}
  .ham{flex:none;display:flex;justify-content:center;padding:8px 16px;border-top:1px solid var(--d-line)}.ham[hidden]{display:none}.ham .btn{flex:0 1 auto;min-width:0;display:flex;align-items:center;gap:10px}
  .low nav{min-height:52px}.low nav button{flex-direction:row;gap:8px;min-height:48px}.low .ham{padding:4px 16px}.narrow .bar{padding:6px 16px}
  /* From across the room. It lies above everything, so nothing below it moves. The sizes are in px: they follow the screen and not the size of the text, which is already as large as it can be. */
  dialog.sg-fraga{--sg-yta-panel:var(--d-card);--sg-kontroll:var(--d-card);--sg-text:var(--d-text);--sg-text-2:var(--d-text);--sg-text-3:var(--d-dim);--sg-kant:var(--d-edge);--sg-aktiv:var(--d-main);--sg-aktiv-text:var(--d-main-text);--sg-fokus:var(--d-main);--sg-r:12px;--sg-r-stor:20px;--sg-fs:1rem;--sg-fs-l:1.25rem;font-family:"SG Geist","SG Geist reserv","SG Geist reserv 2",system-ui,sans-serif}   /* the shared question in the colours of the dashboard */
  dialog.far{box-sizing:border-box;width:100vw;height:100vh;max-width:none;max-height:none;margin:0;padding:0;border:0;overflow:hidden;background:var(--d-bg);color:var(--d-text);font-family:"SG Geist","SG Geist reserv","SG Geist reserv 2",system-ui,sans-serif;font-variant-numeric:tabular-nums;outline:0}dialog.far::backdrop{background:var(--d-bg)}
  .far button{box-sizing:border-box;width:100%;height:100%;padding:4vh 5vw;border:0;background:none;color:inherit;font:inherit;text-align:left;display:flex;flex-direction:column;justify-content:center;gap:.3em;font-size:var(--far,96px);line-height:1.08}.far button:focus-visible{outline:4px solid currentColor;outline-offset:-12px;border-radius:24px}
  .far b{font-weight:600;text-wrap:balance;overflow-wrap:break-word;max-width:100%}.far .l{font-size:var(--far-l,48px);line-height:1.2;color:var(--d-dim);max-width:100%;overflow-wrap:break-word}.far .l:empty{display:none}.far.alert{background:var(--d-alert);color:var(--d-card)}.far.alert .l{color:inherit}
  @media (prefers-reduced-motion:no-preference){dialog.far[open]{animation:far .6s ease-out}@keyframes far{from{opacity:0}}}
  .wait{padding:24px 16px;color:var(--d-dim)}${PHRASE}${FOLD}
`;

/** Smaller letters until the text has room, and until its longest word has: broken in the middle it cannot be read from afar. smaller() is false when it is as small as it may be. */
export function wholeWords(b, smaller) {
  b.style.overflowWrap = "normal"; while ((b.scrollHeight > b.clientHeight + 1 || b.scrollWidth > b.clientWidth + 1) && smaller()) ; b.style.overflowWrap = "";   // a word that has no room even then is broken after all
}

// Only give up the guest exit when this dashboard's own menu is reachable.
// A notch, a CSS header height or the phone app alone tells us nothing.
function headerMenu(card) {
  try {
    let host = card;
    while (host && host.localName !== "hui-root") host = host.getRootNode()?.host;
    const root = host?.shadowRoot;
    const header = root?.querySelector(".header, .toolbar, app-header, ha-topbar, ha-top-app-bar");
    if (!header || header.hidden || header.inert) return false;
    const selector = "ha-menu-button, ha-sidebar-toggle";
    const menu = header.querySelector(selector) || header.shadowRoot?.querySelector(selector);
    if (!menu || menu.hidden || menu.disabled || menu.closest('[inert], [aria-hidden="true"], [aria-disabled="true"]')) return false;
    if (!menu.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true })) return false;
    const r = menu.getBoundingClientRect();
    if (!(r.width > 0 && r.height > 0 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight)) return false;
    // A clipped header or a kiosk overlay may leave the button's size intact.
    const x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2;
    let hit = card.ownerDocument.elementFromPoint(x, y);
    while (hit) {
      if (hit === menu || menu.contains(hit)) return true;
      const next = hit.shadowRoot?.elementFromPoint(x, y);
      if (next === hit) break;
      hit = next;
    }
  } catch { /* An inaccessible or changing header is unknown. */ }
  return false;
}

class DashboardCard extends HTMLElement {
  setConfig(c) {
    if (!c || typeof c !== "object") throw new Error(t(this._h, "The dashboard has no configuration"));
    this._conf = c; this._anew();
  }
  /** Everything from the beginning: with new settings, and when guest mode goes on or off, so that nothing that was open or remembered stays behind. */
  _anew() {
    const c = hiddenConf(this._raw || { states: {} }, this._conf, this.hides); this.wake(); Object.values(this._views || {}).forEach((v) => v.hide?.()); this._noBell();   // the old views take their timers with them
    this.config = c; this._views = {}; this._loading = {}; this._sig = ""; this.seen = new Map(); this._few = new Few(c, this.seen); this._now = null;
    if (this.shadowRoot) { this.shadowRoot.innerHTML = ""; this._build(); this._fits = ""; this._size(); this._open(); this._door(); }
  }
  set hass(h) {
    if (h) this._raw = h;
    const first = !this._h, gap = !!this.lost, lost = !h || h.connected === false || h.connection?.connected === false;
    // Without contact the last state stays on the screen, marked with its time, and nothing can be pressed.
    if (lost) { if (!this.lost) { this.lost = Date.now(); this.redraw(); } return; }
    if (this.lost) { this.lost = 0; this.say(""); if (lang(h) === "en") this._code = null; }   // the language may not have come before the contact broke: it is asked for again
    keepNames(h, this.shadowRoot); const full = h, hides = this._hiding(h); this._h = h = hiddenHome(full, hides, false); this.eyes = hides === "sitter" ? hiddenHome(full, hides) : h;   // eyes: what Home's own rules may read
    if (hides !== this.hides) { this.hides = hides; if (this.config) this._anew(); }
    const code = lang(h); if (first || code !== this._code) { this._code = code; loadLanguage(h).then((changed) => { if (changed || lang(this._h) !== code) { this._code = lang(this._h); this._sig = ""; this.redraw(); } }); }
    if (this._bell && this._bell.take(h, gap)) this.redraw();   // at once: someone is standing at the door
    if (first) this.redraw(); else if (!this._t) this._t = setTimeout(() => { this._t = 0; lookAgain(); if (this._raw && !this.lost && this._hiding(this._raw) !== this.hides) this.hass = this._raw; this.redraw(false); }, DRAW_MS);   // a guest switch that came in the middle of many changes
  }
  get hass() { return this._h; }
  // ---------- guest mode (the rules: dashboard-state.js) ----------
  /** "", "guest" or "sitter". One of the people in the home can ask to see everything on their own screen until the mode is turned on the next time. */
  _hiding(h) {
    const c = this._conf || {}, kind = (this._mode = hidesNow(h, c, this._mode)); this.mode = kind; if (!kind) return ""; this._since = hidesSince(h, c); this.mine = resident(h);
    if (this.mine && this._since) { try { if (sessionStorage.getItem(ALL) === (h.user || {}).id + this._since) return ""; } catch (e) { /* nothing is remembered: it stays hidden */ } if (this._all === (h.user || {}).id + this._since) return ""; }
    return kind;
  }
  showAll(on) {
    const raw = this._raw; this._all = on && raw ? (raw.user || {}).id + this._since : ""; try { if (this._all) sessionStorage.setItem(ALL, this._all); else sessionStorage.removeItem(ALL); } catch (e) { /* this page remembers it */ }
    if (raw) this.hass = raw; this.redraw();
  }
  getCardSize() { return 12; }
  static getStubConfig() { return {}; }   // it works as it is: every setting has an answer in the home
  static async getConfigElement() { await import("./dashboard-editor.js"); return document.createElement("windowlit-dashboard-editor"); }
  getGridOptions() { return { columns: "full", rows: "auto", min_columns: 6 }; }

  /** Somebody has chosen another colour theme. */
  _lookChanged() { this.redraw(); }
  connectedCallback() {
    loadTypeface(); if (!this.shadowRoot) { this.attachShadow({ mode: "open" }); swipeAway(this.shadowRoot, { box: (p) => p.find((n) => n.tagName === "DIALOG" && n.open && !n.matches(".far,.ring")) || null, shut: (d) => d.close() }); if (this.config) this._build(); keepNames(this._h, this.shadowRoot); }
    this._fit = () => this._size(); this._path = location.pathname; this._at = onSheet(); this._pop = (ev) => { if (location.pathname !== this._path && !location.hash) return; this._path = location.pathname; if (!this._back(ev)) this._open(); };   // on the way to another view: do not show Home first
    this._see = (ev) => { this._door(); if (document.hidden) return; if (ev) this.shown = Date.now(); this.redraw(false); this._look(); }; this._touch = () => { this.touched = Date.now(); }; this._over = () => this._opened();
    this._still = (ev) => { if (Date.now() - (this.woke || 0) < GHOST_MS && ev.detail !== 0) { ev.stopPropagation(); ev.preventDefault(); } }; this.addEventListener("click", this._still, true);
    // Guests: what leads to Home Assistant's own dialog leads to the history as well. A lamp's is let through, for its colour.
    this._stop = (ev) => { if (this.hides && !/^(light|scene)\./.test((ev.detail || {}).entityId)) ev.stopPropagation(); }; this.addEventListener("hass-more-info", this._stop); this.born = Date.now();
    for (const n of TOUCH) window.addEventListener(n, this._touch, { capture: true, passive: true }); this.addEventListener("pointerdown", this._touch); for (const n of OPENS) this.addEventListener(n, this._over);
    window.addEventListener("resize", this._fit); window.addEventListener("popstate", this._pop); window.addEventListener("location-changed", this._pop); document.addEventListener("visibilitychange", this._see);
    if (typeof ResizeObserver === "function") { this._ro = new ResizeObserver(this._fit); this._ro.observe(this); }
    this._clock = setInterval(this._see, 10e3); this._size(); requestAnimationFrame(this._fit); this._open(); this._door();
  }
  disconnectedCallback() {
    this.wake(); clearTimeout(this._farT); this.removeEventListener("click", this._still, true); this.removeEventListener("hass-more-info", this._stop); for (const n of TOUCH) window.removeEventListener(n, this._touch, { capture: true }); this.removeEventListener("pointerdown", this._touch); for (const n of OPENS) this.removeEventListener(n, this._over); clearTimeout(this._startT); this._startT = 0;
    window.removeEventListener("resize", this._fit); window.removeEventListener("popstate", this._pop); window.removeEventListener("location-changed", this._pop); document.removeEventListener("visibilitychange", this._see);
    this._ro?.disconnect(); clearInterval(this._clock); clearTimeout(this._t); this.say(""); this._t = 0; Object.values(this._views || {}).forEach((v) => v.hide?.()); this._noBell();
  }
  // Someone at the door (dashboard-doorbell.js). Fetched only in a home that has chosen a doorbell, and asked for again if it could not be fetched.
  _door() {
    const c = this.config; if (!c || !c.doorbell || !this.shadowRoot || !this.isConnected || this._bell || this._belling === c) return; this._belling = c;
    import("./dashboard-doorbell.js").then((m) => { if (c === this.config && this.isConnected && !this._bell) { this._bell = m.open(this); this.redraw(); } }).catch((e) => console.error("windowlit dashboard:", e)).then(() => { if (this._belling === c) this._belling = null; });
  }
  _noBell() { if (this._bell) this._bell.stop(); this._bell = null; }
  get bell() { return this._bell || null; }
  _build() { this.shadowRoot.innerHTML = `<style>${CSS}${grip(".narrow dialog:not(.far,.ring)", "var(--d-dim)")}${rise(".narrow dialog[open]:not(.far,.ring)")}</style><div class="dash"><div class="top" role="alert"></div><main></main><div class="ham" hidden><button type="button" class="btn">${icon("menu")}<span>${esc(t(this._h, "Open Home Assistant's menu"))}</span></button></div><div class="say" role="status"></div><nav></nav></div>`; this.shadowRoot.querySelector(".ham button").addEventListener("click", () => this.homeAssistant()); this.shadowRoot.querySelector(".top").addEventListener("click", (e) => { if (e.target.closest("button")) this.go("home"); }); this.shadowRoot.querySelector("nav").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) this.go(b.dataset.tab); }); }
  _menuRow() {
    const row = this.shadowRoot.querySelector(".ham");
    const hide = this.shut ? this.tab !== "home" || (this.hides === "guest" && headerMenu(this)) : this.tab !== "more";
    if (row.hidden !== hide) row.hidden = hide;
    return row;
  }
  _size() {
    const d = this.shadowRoot?.querySelector(".dash"); if (!d) return;
    const r = this.getBoundingClientRect(), top = Math.max(0, r.top + (document.scrollingElement?.scrollTop || 0)), h = this.preview ? PREVIEW : Math.round(innerHeight - top), w = this.clientWidth, rem = (typeof getComputedStyle === "function" && parseFloat(getComputedStyle(document.documentElement).fontSize)) || 16, at = [top, r.left, innerWidth - r.right].map((x) => Math.max(0, Math.round(x) || 0)), key = [h, w, rem, ...at].join();
    this._menuRow();
    if (key === this._fits) return; this._fits = key; if (h > 0) this.style.setProperty("--d-h", h + "px"); if (w > 0) this.style.setProperty("--d-w", w + "px"); ["top", "left", "right"].forEach((n, i) => this.style.setProperty("--d-" + n, at[i] + "px"));
    // A phone lying down is low: two columns side by side, also where a page of that width would otherwise have one.
    const low = h > 0 && h < LOW && w >= PAIR; const was = d.className; if (w > 0) { d.classList.toggle("low", low); d.classList.toggle("narrow", w < WIDE && !low); d.classList.toggle("big", w / rem < BIG); }
    if (this._drawn && (this.phone || was !== d.className)) this.redraw();   // a phone that is turned has another Home, and so has a window that is made narrower
    // Home Assistant leaves room for the line at the bottom below the card, and the menu does too: the card reaches down over it, so that the page does not scroll.
    this.style.setProperty("margin-bottom", "0px"); const over = (document.scrollingElement?.scrollHeight || 0) - innerHeight; if (over > 0 && over < 100) this.style.setProperty("margin-bottom", -over + "px");
  }
  // big: large text on a phone, so few letters to a line that words come before pictures.
  /** Narrower than the tablet's layout, asked at the moment of a press: More then leads to the phone's own views. */
  get narrow() { return this.clientWidth > 0 && this.clientWidth < WIDE; }
  /** A phone, however it is held. Asked of the screen and not of the card, which is narrower beside Home Assistant's menu. */
  get phone() { return !this.preview && (innerWidth < PHONE || (innerHeight < PHONE && innerWidth < 1000)); }
  // ---------- from across the room ----------
  /** Nobody has touched the page for a minute: the state of the home in letters that can be read from three metres. Only on a screen that is pressed with a finger. far: true for every screen, false for none. Without it a screen can choose for itself. */
  get farLocked() { return typeof this.config.far === "boolean"; }
  get farHome() { return matchMedia("(pointer: coarse)").matches; }
  /** The house over every page, chosen for this screen (idle-anywhere.js, which is there only then): it comes instead of the large text. */
  get house() { return !!globalThis.__windowlitSaver?.on; }
  get farOn() { const own = farChoice(); return this.farLocked ? this.config.far : this.house ? false : own ? own === "yes" : this.farHome; }
  /** Shows it now, whatever is chosen, until somebody presses. */
  rest() { if (this.house) return globalThis.__windowlitSaver.show(); if (!this._now || this.asleep || (this._bell && this._bell.sheet)) return; this.asked = true; this._goFar(); }
  _look() {
    clearTimeout(this._farT); const c = this.config; if (!c || !this.isConnected || this.preview || !this._h || document.hidden) return; share(this._conf); if (this.asked || globalThis.__windowlitSaver?.showing) return;
    if (this.phone || !this.farOn) return this.wake();
    if (this.far && this.far.open) return; const left = Math.max(this.touched || 0, this.woke || 0, this.born || 0) + FAR_MS - Date.now();
    if (left > 0) { this._farT = setTimeout(() => this._look(), left + 50); return; }
    if (this._now && !(this._bell && this._bell.sheet)) this._goFar();
  }
  _goFar() {
    let d = this.far; if (!d) {
      d = this.far = document.createElement("dialog"); d.className = "far"; d.tabIndex = -1; d.setAttribute("aria-labelledby", "far-h"); d.innerHTML = `<button type="button" aria-labelledby="far-h far-l far-w"><b id="far-h"></b><span class="l" id="far-l"></span><span class="sr how" id="far-w"></span></button><div class="sr told" role="alert"></div>`;
      // The press ends here: the page below hears nothing of it. A finger that slides or rests gives no click, and wakes the page when it is lifted.
      d.addEventListener("click", () => this.wake()); for (const n of ["pointerup", "pointercancel"]) d.addEventListener(n, () => setTimeout(() => this.wake(), GHOST_MS)); d.addEventListener("contextmenu", (ev) => ev.preventDefault());
      d.addEventListener("keydown", (ev) => { if (["Shift", "Control", "Alt", "Meta"].includes(ev.key)) return; ev.preventDefault(); this.wake(); }); d.addEventListener("close", () => { if (this.asleep) this.wake(); });
    }
    if (d.parentNode !== this.shadowRoot) this.shadowRoot.append(d); this._farX = ""; this.asleep = true; d.showModal(); d.focus(); this._farDraw();   // the dialog and not its button: a frame of focus would stand on the wall all day
  }
  wake() { const d = this.far; if (!d || !this.asleep) return; this.asleep = this.asked = false; this.touched = this.woke = Date.now(); if (d.open) d.close(); this._look(); }
  _farDraw() {
    const d = this.far, h = this._h; if (!this.asleep || !this._now) return; if (this._bell && this._bell.sheet) return this.wake(); const x = sentence(h, this._now, this.lost), line = [hhmm(h, Date.now()), x.under].filter(Boolean).join(" · "), key = [x.title, line, x.alarm, innerWidth, innerHeight].join("|"); if (key === this._farX) return;
    const said = d.querySelector(".told"), was = this._farX; this._farX = key; d.lang = lang(h); d.classList.toggle("alert", x.alarm); d.querySelector("b").textContent = x.title; d.querySelector(".l").textContent = line; d.querySelector(".how").textContent = t(h, "Tap anywhere to show everything again"); if (x.alarm && !was.includes(x.title)) said.textContent = x.title; else if (!x.alarm) said.textContent = "";
    // As large as there is room for: the headline first, and the line on one row.
    const b = d.firstChild, l = d.querySelector(".l"); let n = Math.round(Math.min(160, innerWidth / 7, innerHeight / 4.5)), m = Math.round(Math.max(40, n * 0.5)); const put = () => { d.style.setProperty("--far", n + "px"); d.style.setProperty("--far-l", m + "px"); }; put();
    while (m > 32 && l.clientHeight > m * 1.5) { m -= 2; put(); } wholeWords(b, () => n > 44 && ((n -= 4), put(), true));
  }
  // What lies open above the tab: a list in More, the light scenes, a room.
  _sheet() { if (this._bell && this._bell.sheet) return this._bell.sheet; const v = this._views && this._views[this.tab]; if (!v) return null; if (v.dialog && v.dialog.open) return () => v.dialog.close(); const k = v.house; return k && k.sheetOpen ? () => k._sheetAct("close") : null; }
  // In the preview beside the settings the address belongs to the page behind: the tabs change without it.
  get preview() { return !!this._preview; }
  set preview(v) { if (!!v === this.preview) return; this._preview = !!v; this._fits = ""; if (this.isConnected) { this._size(); this._open(); } }
  _at0() { const id = this.preview ? this._tab0 || "home" : tabOf(location.hash); return this.shut && id === "more" ? "home" : id; }
  /** Guests: More is where the history, the calendars and the locks are. It is only there with a page an administrator has let through, and then it has nothing else (pagesOf in dashboard-more.js). */
  get shut() { const l = this.config.pages; return !!this.hides && !(Array.isArray(l) && l.some((p) => p && p.guests === true)); }
  _opened() { if (this.preview) return; if (this._sheet() && !onSheet()) history.pushState({ [SHEET]: true }, ""); this._at = onSheet(); }
  /** Back: true when it has been used up, by closing what was open or by going on past the entry of something already closed. */
  _back(ev) {
    const was = this._at, on = (this._at = onSheet()); if (!ev || ev.type !== "popstate" || on) return false;
    const bell = !!(this._bell && this._bell.sheet), close = this._sheet(); if (close) close(); if (tabOf(location.hash) !== this.tab) return false; if (bell) this._opened();   // what lay open below the camera can still be closed by Back
    if (!close && was) history.back(); return !!close || was;
  }
  /** One step forward in the history: a tab, or a view of its own. */
  step(url) { if (onSheet()) history.replaceState(null, "", url); else history.pushState(null, "", url); this._at = false; }
  // The tab stands in the address, so Back works and a reload stays where you were.
  go(id) { if (this.shut && id === "more") return; const close = this._sheet(); if (close) close(); if (this.preview) { this._tab0 = id; return this._open(); } if (id === this.tab) { this.shadowRoot.querySelector("main").scrollTop = 0; return; } this.step(location.pathname + location.search + (id === "home" ? "" : "#" + id)); this._open(); }
  /** The view of the electricity, which lives in More. From Home, Back leads to Home again. */
  openPower() { if (this.hides) return; this.want = "power"; this.go("more"); }
  backHome() { this.wantFocus = "power"; if (this.preview) return this.go("home"); history.back(); }
  _open() {
    if (!this.config || !this.shadowRoot || !this.isConnected) return;
    const id = this._at0(), old = this._views[this.tab]; if (id === this.tab && old) { old.show?.(); return; }
    if (old) { old.hide?.(); old.el.hidden = true; }
    this.tab = id; this._sig = "";
    const main = this.shadowRoot.querySelector("main"); main.querySelector(".wait.tab")?.remove();
    if (!this._views[id]) {
      const w = document.createElement("p"); w.className = "wait tab"; w.setAttribute("role", "status"); w.textContent = t(this._h, "Loading …"); main.append(w);
      if (!this._loading[id]) { const views = this._views; this._loading[id] = VIEWS[id]().then((m) => { if (views !== this._views) return; const v = views[id] = m.open(this, id); if (m.CSS) { const st = document.createElement("style"); st.textContent = m.CSS; v.el.prepend(st); } this.shadowRoot.querySelector("main").append(v.el); v.start?.(); })
        .then(() => this._ready(id), (e) => { console.error("windowlit dashboard:", e); delete this._loading[id]; if (this.tab === id) this._noView(id); }); }
      this.redraw(); return;
    }
    this._ready(id);
  }
  // It stays where the view should have been until someone presses it: a message at the bottom would be gone in six seconds, and the page empty.
  _noView(id) {
    const w = this.shadowRoot.querySelector(".wait.tab"), p = document.createElement("p"), b = document.createElement("button"); if (!w) return; p.textContent = t(this._h, "The view could not be loaded"); b.type = "button"; b.className = "btn"; b.textContent = t(this._h, "Try again");
    b.onclick = () => { delete this._views[id]; this.tab = ""; this._open(); }; w.replaceChildren(p, b);
  }
  _ready(id) { const v = this._views[id]; if (!v) return; if (id === this.tab) this.shadowRoot.querySelector(".wait.tab")?.remove(); v.el.hidden = id !== this.tab; if (id === this.tab) { this.shadowRoot.querySelector("main").scrollTop = 0; v.show?.(); } this.redraw(); }
  redraw(force = true) {
    const sr = this.shadowRoot, h = this._h; if (!sr || !sr.querySelector(".dash") || !h || (document.hidden && this._drawn)) return;
    this._drawn = true; if (this.lost && this.lost !== this._toldLost) force = true; this._toldLost = this.lost;   // lost while the page was hidden: the view has not heard of it
    const th = this.config.theme === "light" || this.config.theme === "dark" ? this.config.theme : h.themes && h.themes.darkMode === false ? "light" : "dark", worn = wear(this, h, this.config, th); if (this.dataset.theme !== worn) this.dataset.theme = worn;
    sr.querySelector(".dash").classList.toggle("lost", !!this.lost); sr.querySelector(".dash").lang = lang(h);
    const s = this._watch(h, force), rings = s.tone !== "calm" && s.urgent[0] && s.urgent[0].id === "alarm" ? s.urgent[0] : null; if (rings && this._bell) this._bell.tick(true); if (!this.lost && this._alarm(rings)) return;
    if (this._bell) this._bell.tick(!!rings);
    this._bar(h, rings, s);
    const count = s.urgent.length && !this.lost ? `<i class="count${s.urgent.some((r) => r.tone === "alert") ? " alert" : " see"}" aria-hidden="true">${rings ? "!" : s.urgent.length}</i>` : "", told = count ? `<span class="sr">: ${esc(rings ? s.title : [s.title, s.under].filter(Boolean).join(". "))}</span>` : "";
    const nav = TABS.filter(([id]) => !this.shut || id !== "more").map(([id, ik, name]) => `<button type="button" data-tab="${id}"${id === this.tab ? ' aria-current="page"' : ""}><span>${icon(ik)}${id === "home" ? count : ""}</span>${esc(menuWord(h, name))}${id === "home" ? told : ""}</button>`).join(""), n = sr.querySelector("nav");
    if (nav !== this._sig) { this._sig = nav; morph(n, nav); n.setAttribute("aria-label", t(h, "Main menu")); }
    const ham = this._menuRow(), word = t(h, "Open Home Assistant's menu"); if (ham.firstChild.lastChild.textContent !== word) ham.firstChild.lastChild.textContent = word;
    this._farDraw(); const v = this._views[this.tab]; if (v) { v.followRooms?.(!!rings); v.draw(h, this.lost || 0, force); }
  }
  // What Home would say, known on every tab. Most changes in a home mean nothing here, and then the last answer is kept.
  _watch(h, force) {
    const f = this._few.take(this.eyes || h), m = Math.floor(Date.now() / 6e4); this.gone = f.gone; this._doors(h); this._wait(h);
    if (this._now && !force && !f.own && m === this._min) return this._now; this._min = m; return (this._now = homeNow(f.h, this.config, { indoor: this.indoor, start: f.start }));
  }
  // A new alarm brings everyone to Home, once. After that a person may go where they like: the bar at the top says that it goes on.
  _alarm(r) {
    if (!this.isConnected) return false;   // a card taken off the page still has a drawing or two to come, with old states
    const on = r ? r.ents : [], fresh = on.filter((e) => !TOLD.has(e)); for (const e of [...TOLD]) if (!on.includes(e)) TOLD.delete(e);
    for (const e of fresh) TOLD.add(e); if (!fresh.length || this.tab === "home") return false; this.go("home"); return true;
  }
  _bar(h, rings, s) {
    const x = this.lost || this.tab === "home" ? "" : rings ? `<button type="button" class="bar">${icon("warning")}<span>${esc(s.title)}</span>${icon("pil-h")}</button>` : starting(h) ? `<p class="bar">${icon("info")}<span>${esc(t(h, "Home Assistant is starting"))}</span></p>` : "";
    if (x !== this._barX) { this._barX = x; morph(this.shadowRoot.querySelector(".top"), x); }
  }
  // Which doors are inside the house: asked once, and again if there was no answer.
  _doors(h) {
    if (this.lost) { this._cut = true; return; } const again = this._cut; this._cut = false; if (this.indoor || this._asking || (this._askedAt && !again && Date.now() - this._askedAt < ASK_MS)) return;
    this._asking = true; this._askedAt = Date.now(); Promise.resolve().then(() => read(h, "sg_dorrtyp")).then((v) => { this.indoor = new Set(Object.keys(v || {}).filter((e) => v[e] === "indoor")); }, () => {}).then(() => { this._asking = false; if (this.indoor) this.redraw(); });
  }
  // Home Assistant tells the page when it has started. Should that message be lost we ask, so that the page never says "starting" for good.
  _wait(h) {
    if (this._startT || this.lost || !starting(h) || typeof h.callWS !== "function") return; const c = h.config;
    this._startT = setTimeout(() => { h.callWS({ type: "get_config" }).then((r) => { if (r && r.state === "RUNNING") hasStarted(c); }, () => {}).then(() => { this._startT = 0; this.redraw(); }); }, START_ASK_MS);
  }
  say(text, undo) {
    const s = this.shadowRoot?.querySelector(".say"); if (!s) return; clearTimeout(this._sayT); s.replaceChildren(); if (!text) return;
    const d = document.createElement("div"), p = document.createElement("span"); p.textContent = text; d.append(p);
    if (undo) { const b = document.createElement("button"); b.type = "button"; b.className = "btn"; b.textContent = undo.label; b.onclick = () => { this.say(""); undo.run(); }; d.append(b); }
    s.append(d); this._sayT = setTimeout(() => this.say(""), (undo && undo.ms) || 6000);
  }
  // Home Assistant's own menu, with the other dashboards. On a wall tablet its header is often hidden, and then this is the only way out.
  homeAssistant() { this.dispatchEvent(new CustomEvent("hass-toggle-menu", { bubbles: true, composed: true, detail: {} })); }
  more(entityId) {
    const p = this._config?.parcels ?? this.config?.parcels, id = typeof p === "string" ? p : p?.entity;   // which parcels, not a graph of how many. Not for a guest.
    if (entityId && entityId === id && !this.hides && !this.lost) return import("./parcels.js").then((m) => m.openParcels(this, id)).then((shown) => shown || this._more(entityId), () => this._more(entityId));
    return this._more(entityId);
  }
  _more(entityId) { this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId } })); }
}
if (!customElements.get("windowlit-dashboard-card")) customElements.define("windowlit-dashboard-card", DashboardCard);
