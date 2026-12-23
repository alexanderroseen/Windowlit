// The whole dashboard as one card: the menu (Home, Rooms, Lighting, More), one view at a time. Each view is fetched the first time it is opened.
// The card is as high as the space below Home Assistant's own header, so nothing is cut off on a lower screen: the house shrinks first.
import { loadTypeface } from "./design2.js";
import { icon } from "./icons.js";
import { esc } from "./text.js";
import { morph } from "./quick-morph.js";
import { Few, homeNow, starting, hasStarted } from "./dashboard-state.js";
import { read } from "./ha-storage.js";
import { t, lang, loadLanguage } from "./lang.js";

export const TABS = [["home", "home", "Home"], ["rooms", "rooms", "Rooms"], ["lighting", "lightBulb", "Lighting"], ["more", "more", "More"]];
const VIEWS = { home: () => import("./dashboard-home.js"), rooms: () => import("./dashboard-rooms.js"), lighting: () => import("./dashboard-lighting.js"), more: () => import("./dashboard-more.js") };
const DRAW_MS = 250, WIDE = 840, ASK_MS = 60e3, START_ASK_MS = 10e3;
const TOLD = new Set();   // the alarms that have already brought someone to Home. It outlives the card: Home Assistant builds a new one when we come back from another view
// "Home" is also where a person is: a language pack can give the menu a word of its own ("Home|menu").
export const menuWord = (h, s) => { const k = s + "|menu", r = t(h, k); return r === k ? t(h, s) : r; };
export const tabOf = (hash) => { const id = String(hash || "").replace(/^#/, ""); return TABS.some((x) => x[0] === id) ? id : "home"; };

// Colour proposal 1: amber means a lit lamp, coral that someone has to do something, and what is fine gets a tick. Nothing else has a colour.
export const DARK = { bg: "#121212", card: "#1c1c1e", inset: "#26262a", chosen: "#3a3a3f", line: "#2f2f33", edge: "#7c7c82", text: "#ecebe8", dim: "#a8a6a1", main: "#e9e6df", "main-text": "#151515", lit: "#f5b545", alert: "#ff8a75" };
export const LIGHT = { bg: "#eae9e6", card: "#ffffff", inset: "#f0efec", chosen: "#d9d7d2", line: "#dddbd6", edge: "#74726d", text: "#1c1c1e", dim: "#5a5853", main: "#232325", "main-text": "#ffffff", lit: "#9a5b00", alert: "#b3361a" };
const vars = (o) => Object.entries(o).map(([k, v]) => `--d-${k}:${v}`).join(";");

const CSS = `
  :host{display:block;${vars(DARK)};color-scheme:dark}:host([data-theme=light]){${vars(LIGHT)};color-scheme:light}
  .dash{height:var(--d-h,100vh);min-height:320px;display:flex;flex-direction:column;position:relative;background:var(--d-bg);color:var(--d-text);font:400 1rem/1.3 "SG Geist","SG Geist reserv","SG Geist reserv 2",system-ui,sans-serif;font-variant-numeric:tabular-nums;overflow:hidden}
  main{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain}main>*[hidden]{display:none!important}
  .sg-i{width:22px;height:22px;flex:none;fill:none;stroke:currentColor;stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round}
  .card{background:var(--d-card);border-radius:20px;box-sizing:border-box}
  button{cursor:pointer;-webkit-tap-highlight-color:transparent}button:focus-visible{outline:3px solid var(--d-main);outline-offset:2px;border-radius:10px}
  .btn{flex:none;min-height:44px;min-width:44px;padding:0 14px;border:1px solid var(--d-edge);border-radius:12px;background:transparent;color:inherit;font:inherit;font-weight:500}.btn.main{border-color:var(--d-main);background:var(--d-main);color:var(--d-main-text);font-weight:600;padding:0 18px}
  .btn[aria-disabled=true],.round[aria-disabled=true]{opacity:.6;cursor:default}
  .round{flex:none;width:44px;height:44px;padding:0;border:0;border-radius:50%;background:transparent;color:inherit;display:flex;align-items:center;justify-content:center}.round.fill{background:var(--d-inset)}
  nav{flex:none;display:flex;justify-content:center;align-items:center;min-height:72px;box-sizing:border-box;background:var(--d-card);border-top:1px solid var(--d-line);padding-bottom:env(safe-area-inset-bottom)}
  nav button{flex:1;max-width:200px;min-width:0;min-height:60px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;border:0;background:none;color:var(--d-dim);font:inherit;font-size:.875rem;padding:0}
  nav button>span:first-child{position:relative;width:56px;height:30px;border-radius:15px;display:flex;align-items:center;justify-content:center}nav button[aria-current]{color:var(--d-text);font-weight:600}nav button[aria-current]>span:first-child{background:var(--d-chosen)}nav button:focus-visible{outline-offset:-3px}
  nav .count{position:absolute;right:2px;top:-5px;box-sizing:border-box;min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:var(--d-text);color:var(--d-card);font-style:normal;font-weight:600;font-size:.875rem;line-height:20px;text-align:center}nav .count.alert{background:var(--d-alert)}
  .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
  .bar{flex:none;display:flex;align-items:center;gap:12px;box-sizing:border-box;width:100%;min-height:52px;margin:0;padding:6px 24px;border:0;background:var(--d-card);border-bottom:1px solid var(--d-line);color:var(--d-text);font:inherit;font-weight:600;text-align:left}.bar[hidden]{display:none}button.bar{background:var(--d-alert);color:var(--d-card)}.bar span{flex:1;min-width:0;overflow-wrap:anywhere}.bar:focus-visible{outline-offset:-5px;outline-color:var(--d-card)}
  .say{position:absolute;z-index:9;left:16px;right:16px;bottom:84px;display:flex;justify-content:center;pointer-events:none}.say>div{pointer-events:auto;display:flex;align-items:center;gap:12px;max-width:100%;box-sizing:border-box;min-height:52px;padding:4px 16px;border-radius:16px;background:var(--d-text);color:var(--d-bg);font-weight:500}.say .btn{border-color:currentColor}
  .ham{flex:none;display:flex;justify-content:center;padding:8px 16px;border-top:1px solid var(--d-line)}.ham[hidden]{display:none}.ham .btn{display:flex;align-items:center;gap:10px}
  .wait{padding:24px 16px;color:var(--d-dim)}
`;

class DashboardCard extends HTMLElement {
  setConfig(c) {
    if (!c || typeof c !== "object") throw new Error(t(this._h, "The dashboard has no configuration"));
    Object.values(this._views || {}).forEach((v) => v.hide?.());   // the old views take their timers with them
    this.config = c; this._views = {}; this._loading = {}; this._sig = ""; this.seen = new Map(); this._few = new Few(c, this.seen); this._now = null;
    if (this.shadowRoot) { this.shadowRoot.innerHTML = ""; this._build(); this._open(); }
  }
  set hass(h) {
    const first = !this._h, lost = !h || h.connected === false || h.connection?.connected === false;
    // Without contact the last state stays on the screen, marked with its time, and nothing can be pressed.
    if (lost) { if (!this.lost) { this.lost = Date.now(); this.redraw(); } return; }
    if (this.lost) { this.lost = 0; this.say(""); if (lang(h) === "en") this._code = null; }   // the language may not have come before the contact broke: it is asked for again
    this._h = h; const code = lang(h); if (first || code !== this._code) { this._code = code; loadLanguage(h).then((changed) => { if (changed) { this._code = lang(this._h); this._sig = ""; this.redraw(); } }); }
    if (first) this.redraw(); else if (!this._t) this._t = setTimeout(() => { this._t = 0; this.redraw(false); }, DRAW_MS);
  }
  get hass() { return this._h; }
  getCardSize() { return 12; }
  static getStubConfig() { return {}; }

  connectedCallback() {
    loadTypeface(); if (!this.shadowRoot) { this.attachShadow({ mode: "open" }); if (this.config) this._build(); }
    this._fit = () => this._size(); this._path = location.pathname; this._pop = () => { if (location.pathname !== this._path && !location.hash) return; this._path = location.pathname; this._open(); };   // on the way to another view: do not show Home first
    this._see = () => { if (!document.hidden) this.redraw(false); }; this._touch = () => { this.touched = Date.now(); };
    this.addEventListener("pointerdown", this._touch); this.addEventListener("keydown", this._touch);
    window.addEventListener("resize", this._fit); window.addEventListener("popstate", this._pop); window.addEventListener("location-changed", this._pop); document.addEventListener("visibilitychange", this._see);
    if (typeof ResizeObserver === "function") { this._ro = new ResizeObserver(this._fit); this._ro.observe(this); }
    this._clock = setInterval(this._see, 10e3); this._size(); requestAnimationFrame(this._fit); this._open();
  }
  disconnectedCallback() {
    this.removeEventListener("pointerdown", this._touch); this.removeEventListener("keydown", this._touch); clearTimeout(this._startT); this._startT = 0;
    window.removeEventListener("resize", this._fit); window.removeEventListener("popstate", this._pop); window.removeEventListener("location-changed", this._pop); document.removeEventListener("visibilitychange", this._see);
    this._ro?.disconnect(); clearInterval(this._clock); clearTimeout(this._t); this.say(""); this._t = 0; Object.values(this._views || {}).forEach((v) => v.hide?.());
  }
  _build() { this.shadowRoot.innerHTML = `<style>${CSS}</style><div class="dash"><div class="top" role="alert"></div><main></main><div class="ham" hidden><button type="button" class="btn">${icon("menu")}<span>${esc(t(this._h, "Open Home Assistant's menu"))}</span></button></div><div class="say" role="status"></div><nav></nav></div>`; this.shadowRoot.querySelector(".ham button").addEventListener("click", () => this.homeAssistant()); this.shadowRoot.querySelector(".top").addEventListener("click", (e) => { if (e.target.closest("button")) this.go("home"); }); this.shadowRoot.querySelector("nav").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) this.go(b.dataset.tab); }); }
  _size() {
    const d = this.shadowRoot?.querySelector(".dash"); if (!d) return;
    const top = Math.max(0, this.getBoundingClientRect().top + (document.scrollingElement?.scrollTop || 0)), h = Math.round(innerHeight - top), w = this.clientWidth;
    if (h > 0 && h !== this._hh) { this._hh = h; this.style.setProperty("--d-h", h + "px"); }
    if (w > 0 && w !== this._ww) { this._ww = w; this.style.setProperty("--d-w", w + "px"); }
    if (w > 0) d.classList.toggle("narrow", w < WIDE);
  }
  // The tab stands in the address, so Back works and a reload stays where you were.
  go(id) { if (id === this.tab) { this.shadowRoot.querySelector("main").scrollTop = 0; return; } history.pushState(history.state, "", location.pathname + location.search + (id === "home" ? "" : "#" + id)); this._open(); }
  _open() {
    if (!this.config || !this.shadowRoot || !this.isConnected) return;
    const id = tabOf(location.hash), old = this._views[this.tab]; if (id === this.tab && old) { old.show?.(); return; }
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
    const th = this.config.theme === "light" || this.config.theme === "dark" ? this.config.theme : h.themes && h.themes.darkMode === false ? "light" : "dark"; if (this.dataset.theme !== th) this.dataset.theme = th;
    sr.querySelector(".dash").classList.toggle("lost", !!this.lost); sr.querySelector(".dash").lang = lang(h);
    const s = this._watch(h, force), rings = s.tone !== "calm" && s.urgent[0] && s.urgent[0].id === "alarm" ? s.urgent[0] : null; if (!this.lost && this._alarm(rings)) return;
    this._bar(h, rings, s);
    const count = s.urgent.length && !this.lost ? `<i class="count${s.urgent.some((r) => r.tone === "alert") ? " alert" : ""}" aria-hidden="true">${rings ? "!" : s.urgent.length}</i>` : "", told = count ? `<span class="sr">: ${esc(rings ? s.title : [s.title, s.under].filter(Boolean).join(". "))}</span>` : "";
    const nav = TABS.map(([id, ik, name]) => `<button type="button" data-tab="${id}"${id === this.tab ? ' aria-current="page"' : ""}><span>${icon(ik)}${id === "home" ? count : ""}</span>${esc(menuWord(h, name))}${id === "home" ? told : ""}</button>`).join(""), n = sr.querySelector("nav");
    if (nav !== this._sig) { this._sig = nav; morph(n, nav); n.setAttribute("aria-label", t(h, "Main menu")); }
    const ham = sr.querySelector(".ham"), word = t(h, "Open Home Assistant's menu"); ham.hidden = this.tab !== "more"; if (ham.firstChild.lastChild.textContent !== word) ham.firstChild.lastChild.textContent = word;
    const v = this._views[this.tab]; if (v) v.draw(h, this.lost || 0, force);
  }
  // What Home would say, known on every tab. Most changes in a home mean nothing here, and then the last answer is kept.
  _watch(h, force) {
    const f = this._few.take(h), m = Math.floor(Date.now() / 6e4); this.gone = f.gone; this._doors(h); this._wait(h);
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
  more(entityId) { this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId } })); }
}
if (!customElements.get("windowlit-dashboard-card")) customElements.define("windowlit-dashboard-card", DashboardCard);
