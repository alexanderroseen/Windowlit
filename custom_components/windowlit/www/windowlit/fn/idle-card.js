import { offline } from "./contact-state.js";





import IDLE, { IDLE_MS } from "./idle.js";
import { inNight } from "./night-hours.js";
import { assignTheme } from "./style.js";
import { t, dateLoc, hhmm, zoneOf, assign as assignE } from "./lang.js";

const CORNER = ["vh-nv", "vh-no"];
const ROAM_MS = 15 * 60e3, JUMP_MS = 10 * 60e3, LAP_DAY = 8 * 60e3, LAP_NIGHT = 30 * 60e3;

const LAYER = ["weather", "sun", "isOpen", "surroundings", "tree", "items", "rorligt"];
const TOUCH = ["pointerdown", "wheel", "keydown", "touchstart"];

export const idleMode = (config) => {
  if (/[?&]edit=1/.test(location.search)) return false;
  if (config && String(config.modeKey || "").toLowerCase() === "idle") return true;
  try { return new URLSearchParams(location.search).get("vilokort") === "1"; } catch (e) { return false; }
};

export const REST_CSS = `
  :host([data-vila]) .ram > :not(canvas):not(.vilo):not(.glbild), :host([data-vila]) .kort > :not(.ram){display:none !important}
  :host([data-vila]){display:block;position:fixed !important;top:0;right:0;bottom:0;left:0;z-index:10;margin:0;background:var(--sg-vila-bg,#020409)}
  :host([data-vila]) .kort{display:block !important;height:100%;margin:0;border:0;border-radius:0}
  :host([data-vila]) .ram{aspect-ratio:auto !important;width:100% !important;height:100% !important;max-height:none !important;border-radius:0}
  .vilo-ladd{position:fixed;top:0;right:0;bottom:0;left:0;z-index:30;display:flex;align-items:center;justify-content:center;background:var(--sg-vila-bg,#020409);color:var(--sg-vila-text,#c9c2b4);font-size:6rem;font-weight:300;font-variant-numeric:tabular-nums;transition:opacity 900ms ease}
  .vilo-ladd.bort{opacity:0;color:transparent;pointer-events:none}
  .vilo{position:absolute;inset:0;z-index:5}
  .vilo[hidden]{display:none}
  .vilo>.vk{position:absolute;inset:0;width:100%;height:100%;margin:0;padding:0;border:0;background:transparent;cursor:pointer;-webkit-tap-highlight-color:transparent}
  .vilo>.vk:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:-6px}
  .vilo-dim{position:absolute;inset:0;pointer-events:none;background:var(--sg-bakgrund);opacity:0}
  :host([data-tema=night]) .vilo-dim{opacity:.55}
  @media (prefers-reduced-motion: reduce){.vilo-info>*,.vilo-info::before,.vilo-ladd{transition:none}}
`;


export function idleCover(k) {
  if (k._restCover || !k.shadowRoot) return;
  const el = (k._restCover = document.createElement("div")); el.className = "vilo-ladd"; el.setAttribute("aria-hidden", "true");
  el.textContent = hhmm(k._hass, new Date());
  k.setAttribute("data-vila", ""); k.shadowRoot.append(el);
  k._restCoverT = setTimeout(() => idleCoverAway(k), 30e3);
}
export function idleCoverAway(k) {
  const el = k._restCover; if (!el) return;
  if (!k._rest?.idling) k.removeAttribute("data-vila");
  k._restCover = null; clearTimeout(k._restCoverT); el.classList.add("bort"); setTimeout(() => el.remove(), 1000);
}

export class IdleCard {
  constructor(k) { this.k = k; this.idling = false; this.later = Date.now(); this.corner = 0; this.cornerT = Date.now(); this.jumpT = Date.now(); this.laterT = 0; }

  start() {
    const k = this.k, frame = k._frame_el; if (!frame || this.el) return;
    const el = (this.el = document.createElement("div")); el.className = "vilo"; el.hidden = true;
    el.innerHTML = `<div class="vilo-dim"></div><div class="vilo-info ${CORNER[0]}" id="sg-vilo-info"><span class="vt"></span><span class="vd"></span><span class="vrader"></span></div><div class="vilo-kol" id="sg-vilo-kol"></div>` +
      `<button type="button" class="vk" aria-label="The wall tablet is resting. Tap to show the house with buttons." aria-describedby="sg-vilo-info sg-vilo-kol"></button>`;
    el.querySelector(".vk").addEventListener("click", (e) => { e.stopPropagation(); if (k.leaveSaver) k.leaveSaver(); else this.wakeUp(); });
    frame.append(el); (globalThis.__windowlitIdle ||= new Set()).add(this);   // idle-anywhere.js never starts on a page that has a screensaver
    this.wasTouched = () => { this.later = Date.now(); };
    for (const t of TOUCH) window.addEventListener(t, this.wasTouched, { capture: true, passive: true });
    this.t = setInterval(() => this.inspect(), 5000);
    const step = (t) => { this.raf = requestAnimationFrame(step); this.turn(t); };
    this.raf = requestAnimationFrame(step);
    this.fallAsleep(true);
  }

  tidy() {
    globalThis.__windowlitIdle?.delete(this);
    clearInterval(this.t); cancelAnimationFrame(this.raf);
    if (this.wasTouched) for (const t of TOUCH) window.removeEventListener(t, this.wasTouched, { capture: true });
    if (this.el) { this.wakeUp(); this.el.remove(); } this.el = null;
    idleCoverAway(this.k);
  }


  async fallAsleep(first) {
    try { await this.enterIdle(first); }
    catch (e) {
      if (!this.el) return;
      this.later = Date.now();
      idleCoverAway(this.k);
      if (this.idling) this.wakeUp();
      this.k._error("Screensaver", e);
      this.k._message("The screensaver could not start. It will try again when idle.");
    }
  }

  async enterIdle(first) {
    const k = this.k, ctx = { k, unsaved: IDLE.unsaved };
    if (!first && ctx.unsaved()) { this.later = Date.now(); return; }
    const v0 = this.vT; try { if (!first) await IDLE.home.call(ctx, true); } catch (e) { console.error("sg-hus-3d: vilokortet", e); }
    if (this.vT !== v0 || !this.el) return;
    this.b = null; this.views = null; const T = (this.T = await import("./idle-board.js"));
    try { this.views = await T.views(k); } catch (e) {   }
    if (this.vT !== v0 || !this.el) return;
    this.floor(); this.nr = T.viewNr(this.views, k._config); if (!this.park && !k.leaveSaver) import("./idle-park.js").then((m) => m.default(this)); import("./idle-still.js").then((m) => { if (this.idling) { this.s && this.s.of(); this.s = new m.default(this); } }); import("./idle-sway.js").then((m) => { this.p = m.default.bind(this); }); import("./idle-info.js").then((m) => { this.i = m.default; this.idling && this.update(); }); this.idling = true; this.el.hidden = false; k.setAttribute("data-vila", "");
    const bl = k._fn && k._fn.activeOnes.get("bildlage"); if (bl && bl.turnedOn) bl.of(false);
    if (k._fn) k._fn.apply();
    this.update(); if (k._size) k._size(); k._drawNow && k._drawNow();
  }


  thePicture() {
    if (this.tv) this.tv.of();
    this.tv = null;
    if (!this.idling) return;
    const tv = (this.tv = new this.T.Picture(this.k)); tv.turnedOn(this.b).catch((e) => console.error("sg-hus-3d: tavlan", e)).then(() => { if (this.s && this.s.force) this.s.force(); requestAnimationFrame(() => requestAnimationFrame(() => idleCoverAway(this.k))); });
  }

  // Standing still, the picture is only drawn again when the texts have moved enough to need another place for the house.
  freeAgain() {
    const g = this.free && this.free.goal, held = !this.calm && this.falling(); if (!g || !this.b || !(this.calm || held) || !this.p) return;
    this.p(!held, (this.k._config || {}).idle_motion === "varv", true, held); if (this.free.goal !== g && this.s && this.s.force) this.s.force();
  }

  layer(id) { if (id === "weather" && this.T?.noGround(this.k)) return false; return LAYER.includes(id) && (id !== "weather" || (this.k._config || {}).idle_precipitation !== false); }

  wakeUp() {
    const k = this.k; this.idling = false; this.driftOf(); this.later = this.vT = Date.now(); if (this.free) this.free.of(); this.el.hidden = true; this.s && this.s.of(); this.s = null; k.removeAttribute("data-vila"); if (k._skyBodies && !(k._fn && k._fn.active("weather"))) for (const s of Object.values(k._skyBodies)) s.visible = false; this.symb(); this.thePicture();
    if (k._fn) k._fn.apply();
    if (this.floorWas != null && k._storeys) { const dy = k._storeys.rest(this.floorWas, true); if (dy && k._controls) { k._cam.position.y += dy; k._controls.target.y += dy; } }
    this.floorWas = null;
    k._themeForce = null; assignTheme(k, k._hass, k._config); k._apply && k._apply();
    if (k._size) k._size(); k._canvas && k._canvas.focus({ preventScroll: true }); k._drawNow && k._drawNow();
  }

  /** An open flat on several levels shows each floor in turn, so a lamp left on upstairs is seen too. True when the floor changed. */
  floor() {
    const S = this.k._storeys, i = S && this.T ? this.T.floorNow(this.k, this.views) : null; if (i == null || S.resting === i) return false;
    this.floorWas ??= S.selected; S.rest(i); return true;
  }

  inspect() {
    if (!this.el) return;
    if (!this.idling) { if (Date.now() - this.later >= IDLE_MS && this.k.isConnected) this.fallAsleep(false); return; }
    const other = this.floor();
    this.update(); this.freeAgain();
    if (this.b && (other || this.T.viewNr(this.views, this.k._config) !== this.nr)) { this.nr = this.T.viewNr(this.views, this.k._config); this.b = null; this.jumpT = 0; } else if (this.tv) this.tv.update();
  }


  update() {
    const k = this.k, now = new Date(), c = k._config || {};
    this.cctvList = this.i ? this.i.camera.call(this) : [];
    const night = c.idle_night !== false && inNight(now, c.idle_nightFrom, c.idle_nightTo) && !(c.idle_cameraLight !== false && this.cctvList.some((x) => x.entrance));
    const theme = night ? "night" : null;
    this.symb();
    if (k._themeForce !== theme) { k._themeForce = theme; assignTheme(k, k._hass, k._config); }
    const info = this.el.querySelector(".vilo-info");
    const assign = (sel, txt) => assignE(info.querySelector(sel), txt);
    assign(".vt", hhmm(k._hass, now));

    const h = k._hassLive || k._hass, lost = offline(h);
    this.lost = lost ? this.lost || now : null;
    this.el.classList.toggle("tappad", lost);
    const I = this.i, day = I && !lost ? I.day.call(this, now, (h && h.states) || {}) : "";
    assign(".vd", now.toLocaleDateString(dateLoc(k._hass), { weekday: "long", day: "numeric", month: "long", timeZone: zoneOf(h) || undefined }) + (day ? " · " + day : ""));
    const rows = !I ? [] : lost ? [{ t: t(k._hass, "No connection to Home Assistant since {k}", { k: hhmm(k._hass, this.lost) }) }] : I.rows.call(this);
    const html = rows.map((r) => `<span class="vr${r.c ? " " + r.c : ""}">${r.t}</span>${r.el || ""}`).join("");
    if (I) I.rad.call(this, lost);
    const vk = this.el.querySelector(".vk"), al = t(k._hass, k.leaveSaver ? "The screen is resting. {r}Tap to go back to the page." : "The wall tablet is resting. {r}Tap to show the house with buttons.", { r: this.room ? this.room + ". " : "" });
    assignE(vk, al, "aria-label");
    const vr = info.querySelector(".vrader"); assignE(vr, html, "html");
    if (I) I.aside.call(this);
    if (Date.now() - this.cornerT >= ROAM_MS) {
      this.cornerT = Date.now(); const newItem = CORNER[(this.corner = (this.corner + 1) % CORNER.length)];
      if (this.k._withoutMotion()) { info.className = "vilo-info " + newItem; return; }
      info.classList.add("byter");
      setTimeout(() => { info.className = "vilo-info byter " + newItem; requestAnimationFrame(() => info.classList.remove("byter")); }, 650);
    }
  }


  async symb() {
    const m = this.fm = (await import("./photo.js")).default, sc = this.k._scen, f = sc && sc.onBeforeRender;
    const again = !!this.g; m.symbolsShow.call(this.g ||= { k: this.k }, !this.idling); if (!again || !this.falling()) this.k._drawNow();
    if (f && !f.sgV) (sc.onBeforeRender = (...a) => { f.apply(sc, a); this.idling && m.symbolsShow.call(this.g, false); }).sgV = 1;
  }


  /** The camera sways, so the next picture comes within a tenth of a second anyway: what twinkles and moves goes along with it instead of asking for one of its own. */
  drawing() { return this.idling && (this.falling() || !this.calm && performance.now() - (this.beat || -1e9) < 250); }
  /** Snow or rain in front of the house. Each picture of the house keeps the graphics chip busy, on a tablet for a fifth of a second, and what falls stops meanwhile, also in a thread of its own
      (measured on a wall tablet, SNO-HACK). So the house is drawn a little at a time (idle-drift.js), and whole only when something in the home changes. Where that cannot be done it stands still. */
  falling() { return !!this.idling && !!this.tv?.weatherLayers?.size; }

  /** What falls goes on evenly and the house sways all the same: drawn a little at a time (idle-drift.js). False until the file is there, and where it cannot be done. */
  drifts(t, lap) {
    if (this.drift === undefined) { this.drift = null; import("./idle-drift.js").then((m) => { this.Drift = m.default; }, () => {}); }
    if (!this.Drift || this.noDrift) return false;
    try { return (this.drift ||= new this.Drift(this)).step(t, (ms) => { this.phase += ms / (this.k._themeForce === "night" ? LAP_NIGHT : LAP_DAY); this.p(false, lap, false, false, true); }); }
    catch (e) { console.error("windowlit: the sway in snow", e); this.noDrift = true; this.driftOf(); this.k._drawNow(); return false; }
  }
  driftOf() { if (!this.drift) return; this.drift.of(); this.drift = null; }
  /** The card is about to draw the house: true when the sway in snow has done it. */
  draws() {
    if (!this.drift) return false; if (!this.idling || this.calm || !this.falling()) { this.driftOf(); return false; }
    try { return this.drift.frame(); } catch (e) { console.error("windowlit: the sway in snow", e); this.noDrift = true; this.driftOf(); return false; }
  }

  turn(t) {
    const k = this.k;
    if (!this.idling || !this.p || !k._controls || !k._cam || document.hidden || !k.getClientRects().length) { this.laterT = 0; return; }
    const r = (k._config || {}).idle_motion, still = !!this.s && this.s.step(t), calm = still || k._withoutMotion() || r === "stilla" || r === "of";
    this.calm = calm;
    if (!calm && this.b && this.falling()) {   // it stays where it was, and goes on from there; a little step now and then, for the screen
      this.laterT = 0; if (this.drifts(t, r === "varv")) { this.heldT = 0; return; } if (this.heldT && Date.now() - this.heldT < JUMP_MS) return;
      if (this.heldT) { this.phase += 0.01; this.p(false, r === "varv", false, true); } this.heldT = Date.now(); return;
    }
    this.heldT = 0; this.driftOf();
    if (calm) {
      if (this.b && Date.now() - this.jumpT < JUMP_MS) return;
      this.jumpT = Date.now(); this.phase += this.b && r !== "of" ? 0.05 : 0;
    } else {
      if (this.laterT && t - this.laterT < 95) return;
      this.phase += (this.laterT ? Math.min(200, t - this.laterT) : 0) / (k._themeForce === "night" ? LAP_NIGHT : LAP_DAY); this.laterT = t;
    }
    this.p(calm, r === "varv");
  }
}
