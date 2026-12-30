// The map of the area around the home, above the clouds: moved with one finger, zoomed with two, the wheel, the keys or the buttons.
// A flat picture. The house in 3D stands still for as long as it is shown, so that a wall tablet never draws both.
import { styleEl } from "../overview.js";
import { icon } from "./icons.js";
import { say } from "./lang.js";
import { LONG, SCALE, beside, boundsOf, cloudAt, cloudsAt, cloudsFor, hold, kmAcross, kmBetween, scaleBar, worldOf, zoomAt } from "./area-math.js";
import { cloudColours, cloudPicture, coloursOf, drawGround, drawNames, namesIn } from "./area-draw.js";
import { cardWeather, cloudCover } from "./weather-state.js";
import { inMiles } from "./home-units.js";
import { AreaRain, CSS as RAIN } from "./area-rain.js";

const MARGIN = 0.25;      // of the window: how much more ground is drawn on each side, to have something to move in
const STILL = 140;        // ms without a finger before the ground is drawn sharp again
const HOME_AFTER = 120e3; // a wall tablet goes back to the house by itself
const TRIP = 1200;        // ms through the clouds with the button
const CLEAR = 700;        // ms when the sky is clear: there is only a haze to go through
const FINEST = 1100;      // pixels: the clouds are soft, and a wall tablet has to draw them quickly
const NAMES = "600 14px var-font";
const CSS = `
  .sgam,.sgclouds{position:absolute;inset:0;overflow:hidden;border-radius:inherit}.sgam{z-index:40;background:var(--sg-bakgrund);color:var(--sg-text);outline:0}.sgam[hidden],.sgclouds[hidden]{display:none}
  .sgam canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:grab}.sgam canvas:active{cursor:grabbing}
  .sgam canvas:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:-3px}
  .sgam button{position:absolute;display:inline-flex;align-items:center;justify-content:center;gap:8px;box-sizing:border-box;min-width:48px;min-height:48px;margin:0;padding:0 14px;border:1px solid var(--sg-kant);border-radius:var(--sg-r-stor);background:var(--sg-yta-panel);color:var(--sg-text);font:inherit;font-size:var(--sg-fs);font-weight:600;cursor:pointer;touch-action:manipulation}
  .sgam button:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}.sgam button[hidden]{display:none}.sgam button[aria-disabled=true]{opacity:.45;cursor:default}
  .sgam svg{flex:none;width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
  .sgam .amback{left:10px;top:10px}.sgam .amin,.sgam .amout{right:10px;width:48px;padding:0}.sgam .amin{bottom:66px}.sgam .amout{bottom:10px}
  .sgam .amhome{right:10px;bottom:122px;background:var(--sg-aktiv);color:var(--sg-aktiv-text);border-color:var(--sg-aktiv)}
  .sgam .ampin{left:0;top:0;min-width:48px;width:48px;padding:0;border-radius:50%;background:none;border:0;will-change:transform}
  .sgam .ampin i{display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:var(--sg-text);color:var(--sg-bakgrund);box-shadow:0 0 0 3px var(--sg-bakgrund)}
  .sgam .amfoot{position:absolute;left:10px;bottom:calc(10px + var(--am-low,0px));max-width:calc(100% - 84px);box-sizing:border-box;margin:0;padding:6px 10px;border-radius:var(--sg-r-l);background:var(--sg-yta-panel);font-size:var(--sg-fs-s);line-height:1.35;pointer-events:none}
  .sgam .amfoot b{display:block;width:max-content;box-sizing:border-box;margin-bottom:4px;padding:0 2px 1px;border:solid var(--sg-text);border-width:0 2px 2px;font-weight:600;white-space:nowrap}
  .sgam.narrow .amin,.sgam.narrow .amout{top:10px;bottom:auto}.sgam.narrow .amin{right:66px}.sgam.narrow .amhome{bottom:calc(10px + var(--am-low,0px))}.sgam.narrow .amfoot{max-width:calc(100% - 20px)}.sgam.narrow .amfoot.said{padding-bottom:4px}.sgam.narrow .amfoot.said span{display:none}
  .sgam .amfoot span{color:var(--sg-text-3)}
  .sgclouds{z-index:41;pointer-events:none}.sgclouds>*{position:absolute;inset:0;will-change:opacity,transform}
  .sgclouds canvas{width:100%;height:100%}`;
const SEEDS = [7, 31, 101];   // the three clouds that are drawn, and used again

export class AreaMap {
  /** map: what Home Assistant kept. k: the card. */
  constructor(k, map) {
    const c = k._hass.config; this.k = k; this.home = worldOf(Number(c.latitude), Number(c.longitude)); this.tiles = map.tiles.map((t) => beside(t, this.home.x)); this.bounds = boundsOf(this.tiles); this.source = map.source;
    this.part = 0; this.fingers = new Map(); this.build();
  }
  build() {
    const k = this.k, el = (this.el = document.createElement("section")); el.className = "sgam"; el.hidden = true; el.setAttribute("aria-label", say("The area around the home"));
    el.innerHTML = `<canvas tabindex="0" role="application" aria-label="${say("Map of the area around the home. Arrows move, + and − zoom, Home shows the home, Escape goes back to the house.")}"></canvas><button type="button" class="ampin" aria-label="${say("Home. Back to the house")}"><i>${icon("home")}</i></button><button type="button" class="amback">${icon("pil-v")}<span>${say("The house")}</span></button>
      <button type="button" class="amhome" hidden>${say("Home")}</button><button type="button" class="amin" aria-label="${say("Zoom in")}">${icon("plus")}</button><button type="button" class="amout" aria-label="${say("Zoom out")}">${icon("minus")}</button><p class="amfoot"><b></b><span></span></p>`;
    const q = (s) => el.querySelector(s);
    this.canvas = q("canvas"); this.pin = q(".ampin"); this.back = q(".amhome"); this.foot = q(".amfoot b"); this.plus = q(".amin"); this.minus = q(".amout"); this.ground = document.createElement("canvas");
    q(".amfoot span").textContent = this.source; for (const b of [this.plus, this.minus, this.pin]) b.title = b.getAttribute("aria-label");
    const veil = (this.veil = document.createElement("div")); veil.className = "sgclouds"; veil.hidden = true; veil.setAttribute("aria-hidden", "true");
    this.style = styleEl(CSS + RAIN); const box = document.createElement("div"); el.append(box); this.rain = new AreaRain(k, this.home, () => this.draw()); this.rain.build(box, () => this.rained()); k._frame_el.append(this.style, el, veil);
    q(".amback").addEventListener("click", () => this.leave()); this.pin.addEventListener("click", () => this.leave()); this.back.addEventListener("click", () => this.toHome());
    this.plus.addEventListener("click", () => this.step(1.6)); this.minus.addEventListener("click", () => this.step(1 / 1.6)); this.listen();
  }
  get open() { return this.part >= 0.5; }

  // ---- the clouds ----
  clouds() {
    const h = this.k._hass, w = (h.states || {})[cardWeather(this.k, h)], much = w ? cloudCover(w.state, w.attributes) ?? 0.3 : 0.3, C = cloudColours(Math.min(1, Math.max(0, this.k._night || 0)), much), key = JSON.stringify([C, much, this.k._withoutMotion()]);
    if (key !== this.cloudKey) {
      this.cloudKey = key; const cover = (this.cover = document.createElement("div")), sky = (this.sky = document.createElement("canvas")); cover.style.background = C.veil; this.clear = much < 0.2;
      this.puffs = this.k._withoutMotion() ? [] : SEEDS.map((seed) => cloudPicture(512, seed, C.light, C.dark)); this.way = this.puffs.length ? cloudsFor(much) : []; this.veil.replaceChildren(cover, sky);
    }
    const e = this.k._frame_el, m = Math.min(1, FINEST / Math.max(1, e.clientWidth, e.clientHeight)); this.sky.width = Math.round(e.clientWidth * m); this.sky.height = Math.round(e.clientHeight * m);
  }
  /** The clouds are painted before they are needed: the first step out through them would stand still meanwhile. */
  ready() { if (this.part || !this.veil.hidden) return; this.clouds(); this.sky.width = this.sky.height = 0; }
  drawClouds(p) {
    const { width: w, height: h } = this.sky, g = this.sky.getContext("2d"), M = Math.max(w, h); g.clearRect(0, 0, w, h);
    for (const c of this.way) { const a = cloudAt(c, p), s = a && a.size * M * 0.8; if (!a || a.seen <= 0.01) continue; const x = w / 2 + a.x * M * 0.55, y = h / 2 + a.y * M * 0.55; if (x + s / 2 < 0 || x - s / 2 > w || y + s / 2 < 0 || y - s / 2 > h) continue; g.globalAlpha = a.seen; g.drawImage(this.puffs[c.pic], x - s / 2, y - s / 2, s, s); }
  }
  /** p: how far out, 0 the house and 1 the map. The picture under the clouds is changed when they hide everything. */
  through(p) {
    if (p === this.part) return; const was = this.part; this.part = p; const on = p > 0 && p < 1;
    if (on && this.veil.hidden) { this.veil.hidden = false; this.clouds(); } const a = cloudsAt(p); if (on) { this.cover.style.opacity = a.veil; if (this.way.length) this.drawClouds(p); } else if (!this.veil.hidden) { this.veil.hidden = true; this.sky.width = this.sky.height = 0; }
    if (a.map !== was >= 0.5) this.show(a.map);
  }
  /** Goes the rest of the way by itself. */
  trip(to, done) {
    cancelAnimationFrame(this.tripF); const from = this.part, t0 = performance.now(); if (from !== to && this.veil.hidden) this.clouds();   // the weather decides how long it takes
    const ms = Math.max(1, (this.clear ? CLEAR : TRIP) * Math.abs(to - from));
    const step = () => { const s = Math.min(1, (performance.now() - t0) / ms); this.through(from + (to - from) * s); if (s < 1) this.tripF = requestAnimationFrame(step); else done?.(); };
    step();
  }
  enter() { this.byHand = true; this.trip(1, () => this.open && this.canvas.focus({ preventScroll: true })); }
  leave(at) { this.byHand = true; if (at) { cancelAnimationFrame(this.tripF); this.through(0); } else this.trip(0); }

  show(on) {
    const k = this.k; this.el.hidden = !on;
    if (on) {
      if (k._raf) { cancelAnimationFrame(k._raf); k._raf = 0; } k._paused = true;
      this.under = [...k._frame_el.children].filter((e) => e !== this.el && e !== this.veil && !e.inert); for (const e of this.under) e.inert = true;
      this.size = new ResizeObserver(() => this.fit()); this.size.observe(this.el); this.dress = new MutationObserver(() => { this.C = null; this.sharp(); }); this.dress.observe(k, { attributes: true, attributeFilter: ["data-tema", "data-look", "data-own", "style"] });
      this.C = null; this.view = null; this.fit(); this.touched(); this.rain.start();
    } else {
      this.rain.stop(); this.size?.disconnect(); this.dress?.disconnect(); clearTimeout(this.late); clearTimeout(this.rest); cancelAnimationFrame(this.frame); this.frame = 0; this.fingers.clear(); for (const e of this.under || []) e.inert = false;
      this.ground.width = this.ground.height = this.canvas.width = this.canvas.height = 0;   // gives the memory back to the house
      k._paused = false; k._drawNow(); if (this.byHand) k._canvas.focus({ preventScroll: true });
    }
    this.byHand = false; k._areaGate?.changed(on);
  }
  /** A wall tablet that nobody touches goes back to the house. */
  touched() {
    clearTimeout(this.rest); if (!matchMedia("(pointer: coarse)").matches || this.k._card.classList.contains("smal")) return;
    this.rest = setTimeout(() => this.open && this.leave(), HOME_AFTER);
  }

  // ---- the map ----
  fit() {
    const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return; this.w = w; this.h = h; this.el.classList.toggle("narrow", w < 560); this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(w * this.dpr); this.canvas.height = Math.round(h * this.dpr); this.look(this.view || this.start()); this.sharp();
  }
  /** How far above the middle of the window the home stands: in the middle of what the panel of the rain leaves free. */
  get lift() { return (this.low || 0) / 2; }
  start() { const s = kmAcross(this.home.y) * this.w / SCALE.home; return { ...this.home, y: this.home.y + this.lift / s, s }; }
  look(v) { this.view = hold(v, this.bounds, this.w, this.h); this.draw(); }
  toHome() { this.look(this.start()); this.sharp(); this.canvas.focus({ preventScroll: true }); }
  step(f) { this.look(zoomAt(this.view, f, 0, -this.lift)); this.touched(); }
  colours() {
    if (this.C) return this.C; const s = getComputedStyle(this.el); this.font = NAMES.replace("var-font", s.fontFamily || "sans-serif");
    return (this.C = coloursOf(s.backgroundColor, s.color));
  }
  /** The ground is drawn a little larger than the window and moved as a picture while the fingers are at work. */
  sharp() {
    if (!this.view || this.el.hidden) return; clearTimeout(this.late); const m = 1 + 2 * MARGIN, w = Math.round(this.w * m), h = Math.round(this.h * m), g = this.ground, W = Math.round(w * this.dpr), H = Math.round(h * this.dpr);
    if (g.width !== W || g.height !== H) { g.width = W; g.height = H; }
    drawGround(g.getContext("2d", { alpha: false }), this.tiles, this.view, w, h, this.dpr, this.colours()); this.drawn = { ...this.view, w, h }; this.draw();
  }
  /** The rain has something new to say: the scale stands above its panel, and its source is named. */
  rained() {
    const box = this.rain.el, low = box.hidden ? 0 : box.offsetHeight + 8; if (low !== this.low) {
      const v = this.view, a = v && this.start(), still = v && Math.abs(v.s / a.s - 1) < 0.001 && Math.hypot(v.x - a.x, v.y - a.y) * v.s < 2; this.low = low; this.el.style.setProperty("--am-low", `${low}px`); if (still) { this.look(this.start()); this.sharp(); } else this.draw();
    }
    const s = [this.source, this.rain.credit()].filter(Boolean).join(" · "), e = this.el.querySelector(".amfoot span"); if (e.textContent !== s) { e.textContent = s; this.rain.creditEl.textContent = s; } e.parentNode.classList.toggle("said", !!low);
  }
  draw() { if (!this.frame && !this.el.hidden) this.frame = requestAnimationFrame(() => { this.frame = 0; this.paint(); }); }
  paint() {
    const v = this.view, d = this.drawn, { w, h, dpr } = this; if (!v || !d || !w) return; const f = v.s / d.s, dx = (d.x - v.x) * v.s + w / 2, dy = (d.y - v.y) * v.s + h / 2, L = dx - d.w * f / 2, T = dy - d.h * f / 2;
    if (d.s !== v.s || d.x !== v.x || d.y !== v.y) {
      if (L > 0 || T > 0 || L + d.w * f < w || T + d.h * f < h || f > 1.8) return this.sharp();   // the edge came into sight
      clearTimeout(this.late); this.late = setTimeout(() => this.sharp(), STILL);
    }
    const c = this.canvas.getContext("2d", { alpha: false }), C = this.colours(); c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = f !== 1; c.drawImage(this.ground, Math.round(L * dpr), Math.round(T * dpr), Math.round(d.w * f * dpr), Math.round(d.h * f * dpr));
    this.rain.colours(C.day, C.text); this.rain.draw(c, v, w, h, dpr); c.font = this.font; const x = (this.home.x - v.x) * v.s + w / 2, y = (this.home.y - v.y) * v.s + h / 2, pin = [x - 24, y - 24, x + 24, y + 24];
    drawNames(c, namesIn(this.tiles, v, w, h, (s) => c.measureText(s).width, [pin, [0, 0, 150, 64], [0, h - 76 - (this.low || 0), w * 0.6, h], w < 560 ? [w - 124, 0, w, 64] : [w - 64, h - 124, w, h]]), C, dpr, this.font); this.rain.sky.draw(c, v, w, h, dpr, C, this.font);
    const seen = x > 0 && y > 0 && x < w && y < h, unit = inMiles(this.k._hass) ? "mi" : "km", bar = scaleBar(v, 90, unit); this.pin.style.transform = `translate(${Math.round(x - 24)}px,${Math.round(y - 24)}px)`; this.pin.hidden = !seen;
    const far = Math.hypot(x - w / 2, y - h / 2 + this.lift) > Math.min(w, h) * 0.3; if (this.back.hidden === far) this.back.hidden = !far;
    if (far) { const n = kmBetween(v, this.home) / LONG[unit], s = say("Home, {n}", { n: `${n < 10 ? Math.round(n) : Math.round(n / 10) * 10} ${unit}` }); if (this.back.textContent !== s) this.back.textContent = s; }
    this.foot.textContent = `${bar.n} ${unit}`; this.foot.style.minWidth = `${Math.round(bar.px)}px`; this.plus.setAttribute("aria-disabled", String(v.s >= SCALE.most * 0.999)); this.minus.setAttribute("aria-disabled", String(hold({ ...v, s: v.s * 0.9 }, this.bounds, w, h).s >= v.s * 0.999));
  }
  /** Zoomed in as far as it goes with the home in the middle: the next pinch goes down through the clouds. */
  homeward() { const v = this.view; return v.s >= SCALE.most * 0.999 && Math.hypot((this.home.x - v.x) * v.s, (this.home.y - v.y) * v.s + this.lift) < Math.min(this.w, this.h) * 0.25; }

  // ---- fingers, mouse and keys ----
  listen() {
    const c = this.canvas, F = this.fingers, at = (e) => { const r = c.getBoundingClientRect(); return { x: e.clientX - r.left - r.width / 2, y: e.clientY - r.top - r.height / 2 }; };
    c.addEventListener("pointerdown", (e) => { if (e.button) return; try { c.setPointerCapture(e.pointerId); } catch (x) { /* the finger is already gone */ } if (e.isPrimary) F.clear(); F.set(e.pointerId, at(e)); this.touched(); });
    c.addEventListener("pointermove", (e) => {
      const was = F.get(e.pointerId); if (!was || !this.view) return; const now = at(e), other = F.size === 2 && [...F].find(([id]) => id !== e.pointerId)[1]; F.set(e.pointerId, now);
      if (!other) { if (F.size === 1) this.look({ ...this.view, x: this.view.x - (now.x - was.x) / this.view.s, y: this.view.y - (now.y - was.y) / this.view.s }); return; }
      const mid = (p) => ({ x: (p.x + other.x) / 2, y: (p.y + other.y) / 2 }), long = (p) => Math.max(20, Math.hypot(p.x - other.x, p.y - other.y)), a = mid(was), b = mid(now), f = long(now) / long(was);
      if (this.k._areaGate?.down(f)) return;
      const v = zoomAt(this.view, f, a.x, a.y); this.look({ ...v, x: v.x - (b.x - a.x) / v.s, y: v.y - (b.y - a.y) / v.s });
    });
    for (const n of ["pointerup", "pointercancel"]) c.addEventListener(n, (e) => { if (F.delete(e.pointerId)) this.k._areaGate?.letGo(); });
    c.addEventListener("wheel", (e) => { e.preventDefault(); const f = Math.exp(-Math.max(-120, Math.min(120, e.deltaY * (e.deltaMode ? 33 : 1))) * 0.0022), p = at(e); this.touched(); if (!this.k._areaGate?.down(f, true)) this.look(zoomAt(this.view, f, p.x, p.y)); }, { passive: false });
    c.addEventListener("dblclick", (e) => { const p = at(e); this.look(zoomAt(this.view, 2, p.x, p.y)); });
    this.el.addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return; const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; this.touched();
      if (e.key === "Escape") this.leave(); else if (e.target !== c) return;
      else if (way) this.look({ ...this.view, x: this.view.x + way[0] * 80 / this.view.s, y: this.view.y + way[1] * 80 / this.view.s });
      else if (e.key === "+" || e.key === "=") this.step(1.6); else if (e.key === "-") this.step(1 / 1.6); else if (e.key === "Home") this.toHome(); else return;
      e.preventDefault(); e.stopPropagation();
    });
  }
  gone() { cancelAnimationFrame(this.tripF); if (this.open) this.show(false); for (const e of [this.el, this.veil, this.style]) e.remove(); this.part = 0; }
}
