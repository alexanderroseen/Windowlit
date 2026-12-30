





import { doorbells } from "./camera-data.js";
import { hhmm, say } from "./lang.js";
import { inNight } from "./night-hours.js";

export const IDLE_MS = 120e3, RING_MS = 30e3;
import { esc, styleEl } from "../overview.js";
export const isNight = (d, c) => inNight(d, (c || {}).idle_nightFrom, (c || {}).idle_nightTo);

const CSS = `
  .sgnatt{position:fixed;inset:0;z-index:9000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;width:100%;margin:0;padding:0;border:0;border-radius:0;background:rgba(0,0,0,.94);color:#c9c2b4;font:inherit;cursor:pointer;touch-action:none}
  .sgnatt[hidden],.sgring[hidden]{display:none}
  .sgnatt b{font-size:5rem;font-weight:300;line-height:1}
  .sgnatt :is(b,span){padding:4px 16px;border-radius:var(--sg-r,10px);background:#000}
  .sgnatt span{font-size:1.25rem}
  .sgnatt:focus-visible{outline:3px solid #c9c2b4;outline-offset:-8px}
  .sgring{position:fixed;z-index:9001;left:50%;top:max(16px,calc(var(--safe-area-inset-top,env(safe-area-inset-top,0px)) + 8px));transform:translateX(-50%);box-sizing:border-box;width:min(640px,calc(100vw - 24px));max-height:calc(100vh - 32px);overflow:auto;padding:14px;background:var(--sg-yta-panel);color:var(--sg-text);border:3px solid var(--sg-aktiv);border-radius:var(--sg-r-stor);box-shadow:0 8px 40px rgba(0,0,0,.6)}
  .sgring p{margin:0 0 10px;font-size:1.5rem;font-weight:700}
  .sgring img{display:block;width:100%;max-height:55vh;object-fit:contain;background:#000;border-radius:var(--sg-r)}
  .sgring .kn{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
  .sgring button{flex:1 1 8em;min-height:64px;padding:0 16px;font:inherit;font-size:var(--sg-fs-l);color:var(--sg-text);background:var(--sg-kontroll);border:1px solid var(--sg-kant);border-radius:var(--sg-r);cursor:pointer}
  .sgring button:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}`;

export default {
  start(ctx) {
    const k = (this.k = ctx.card), rotation = ctx.rotation;
    this.later = Date.now(); this.idling = false; this.rang = {}; this.alarmSett = null; this.ring = null;
    this.style = styleEl(CSS);
    const n = (this.night = document.createElement("button")); n.type = "button"; n.className = "sgnatt"; n.hidden = true;
    n.setAttribute("aria-label", "Wake the screen"); n.innerHTML = "<b></b><span>Tap to wake</span>";

    n.addEventListener("click", (e) => { e.stopPropagation(); this.wake(); });
    const r = (this.ringEl = document.createElement("div")); r.className = "sgring"; r.hidden = true; r.innerHTML = `<div role="alert"></div><div class="inne"></div>`;
    r.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; const c = this.ring && this.ring.cctv; this.closeRing(); if (b.dataset.a === "show" && c) k._flyTo(c.modeKey[0], c.modeKey[1], 14); });
    rotation.append(this.style, n, r);
    this.wasTouched = (e) => { if (!this.night.hidden && e.type === "keydown") { if (e.key === "Shift") return; if (e.key === "Tab") return this.wake();   // the key goes on to the next button, which can be seen now
      e.preventDefault(); e.stopPropagation(); this.wake(); return; } this.later = Date.now(); this.idling = false; };
    for (const t of ["pointerdown", "pointermove", "wheel", "keydown", "touchstart"]) window.addEventListener(t, this.wasTouched, { capture: true, passive: t !== "keydown" });
    this.t = setInterval(() => this.inspect(), 5000);
    this.update();
  },
  stop() {
    clearInterval(this.t); this.closeRing();
    for (const t of ["pointerdown", "pointermove", "wheel", "keydown", "touchstart"]) window.removeEventListener(t, this.wasTouched, { capture: true });
    for (const el of [this.style, this.night, this.ringEl]) el.remove();
  },
  now() { return new Date(); },
  wake() { const had = this.k.shadowRoot.activeElement === this.night; this.night.hidden = true; this.later = Date.now(); this.idling = false; if (had) this.k._canvas.focus({ preventScroll: true }); },
  alarm() { const L = this.k._alarm; return (L && L.now) || []; },

  inspect() {
    const night = isNight(this.now(), this.k._config);
    if (!this.night.hidden) { if (!night || this.alarm().length) this.night.hidden = true; else this.clock(); }
    if (Date.now() - this.later < IDLE_MS || this.ring) return;
    if (!this.idling) { this.idling = true; this.home(night).catch((e) => console.error("sg-hus-3d: vila", e)); }
    if (night && this.night.hidden && !globalThis.__windowlitSaver?.on && !this.k._rest && !this.alarm().length && this.k.isConnected && this.k.offsetParent !== null) { this.clock(); this.night.hidden = false; }
  },
  clock() { const t = hhmm(null, this.now()), b = this.night.querySelector("b"); if (b.textContent !== t) b.textContent = t; },


  unsaved() {
    const k = this.k, L = k._mode, v = k._sheet && k._sheet.v;
    if (L.ongoing || k.shadowRoot.querySelector("dialog.sg-fraga[open]")) return true;
    if (L.activeOnes().some((x) => L.unsaved(x))) return true;
    try { return !!v && (v.unsavedCount > 0 || !!(v.unsaved && v.unsaved())); } catch (e) { return true; }
  },
  async home(night) {
    const k = this.k; if (!k._scen || this.unsaved()) return false;
    k._areaGate?.close();
    if (k._gaOn) { const ga = k._fn.activeOnes.get("ga"); if (ga) ga.of(true); }
    const time = k._fn.activeOnes.get("time"); if (k._timeT != null && time) time.assign(null);
    if (k._sheet.v) await k._sheet.close({ silent: true });
    if (!(await k._mode.swap("styr"))) return false;
    if (k._selected) k._closePanel(false);
    k._returnToClear();   // the screensaver calls this with an object of its own, without inspect: it shows the house from outside
    const indoor = k._config.start === "inomhus" || (this.inspect && k._firstView?.on) ? 1 : 0, calm = night || k._withoutMotion();
    if (k._displayMode !== indoor) k._assignDisplayMode(indoor, !calm);
    k._restoreView(calm); k._drawNow();
    if (k._statusRow) { k._statusRow.expanded = false; k._statusRow.arrange(true); }
    if (k._card.getBoundingClientRect().top < -40) k._card.scrollIntoView({ block: "start" });
    return true;
  },

  update() {
    const k = this.k, h = k._hassLive; if (!h || !h.states) return;
    for (const r of doorbells(h)) {
      const s = h.states[r.ent], now = s && s.state, before = this.rang[r.ent]; this.rang[r.ent] = now;
      if (now === "on" && before === "off") this.showRing(r);
    }
    const L = this.alarm(), ids = L.map((x) => x.id + x.t), freshOnes = this.alarmSett ? L.filter((x) => !this.alarmSett.includes(x.id + x.t)) : [];
    this.alarmSett = ids;
    if (freshOnes.length) {
      const rested = this.idling || !this.night.hidden; this.wake();
      if (rested && k._fn.profile() === "alla" && k._entPoint(freshOnes[0].id)) k._flyToEnt(freshOnes[0].id);
    }
  },


  showRing(r) {
    const k = this.k; this.closeRing(); this.wake(); this.ring = r;
    const image = k._fn.profile() === "alla";
    this.ringEl.hidden = false;
    this.ringEl.querySelector("[role=alert]").innerHTML = `<p>The doorbell rings</p>`;
    this.ringEl.querySelector(".inne").innerHTML = (image ? `<img alt="${esc(say("Camera image from {a}", { a: r.cctv.nameLabel }))}" referrerpolicy="same-origin">` : "") +
      `<div class="kn">${image ? `<button type="button" data-a="show">Show in the house</button>` : ""}<button type="button" data-a="close">Close</button></div>`;
    const img = this.ringEl.querySelector("img");
    const fresh = () => { const s = k._hassLive.states[r.cctv.image], src = s && s.attributes.entity_picture; if (!src) { img.hidden = true; return; } img.hidden = false; img.src = src + (src.includes("?") ? "&" : "?") + "t=" + Date.now(); };
    let seen = Date.now();   // a mouse that lies still over the picture is nobody who looks: after half a minute the last picture stays, and a movement fetches new ones again
    if (img) { img.onerror = () => { img.hidden = true; }; fresh(); this.imageT = setInterval(() => { if (Date.now() - seen < RING_MS) fresh(); }, 3000); this.ringEl.onpointermove = this.ringEl.onkeydown = () => { const late = Date.now() - seen >= RING_MS; seen = Date.now(); if (late) fresh(); }; }
    let remaining = RING_MS;
    this.ringT = setInterval(() => { if (this.ringEl.matches(":hover") || this.ringEl.contains(k.shadowRoot.activeElement)) return; remaining -= 1000; if (remaining <= 0) this.closeRing(); }, 1000);
  },
  closeRing() {
    clearInterval(this.imageT); clearInterval(this.ringT); this.ring = null;
    if (!this.ringEl || this.ringEl.hidden) return;
    const had = this.ringEl.contains(this.k.shadowRoot.activeElement);
    this.ringEl.hidden = true; this.ringEl.querySelector(".inne").replaceChildren(); this.ringEl.querySelector("[role=alert]").replaceChildren();
    if (had) this.k._canvas.focus({ preventScroll: true });
  },
};
