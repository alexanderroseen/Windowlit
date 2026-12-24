


import { say } from "./lang.js";
export default {
  start(ctx) {
    this.ctx = ctx;
    const el = this.el = document.createElement("div");
    el.className = "prestanda";
    el.setAttribute("aria-live", "off");
    el.setAttribute("aria-label", "Performance meter");
    ctx.rotation.querySelector(".ram").appendChild(el);
    this.times = []; this.ms = []; this.latest = 0; this.min = Infinity;
    const r = ctx.card._renderer;
    if (r) { r.info.autoReset = false; r.info.reset(); }
    this.tick = setInterval(() => this.show(), 1000);
    this.show();
  },
  instant(t) {
    const now = performance.now();
    if (this.latest) this.ms.push(now - this.latest);
    this.latest = now;
    this.times.push(now);
    const r = this.ctx.card._renderer;
    if (r) { this.info = { call: r.info.render.calls, tri: r.info.render.triangles, geo: r.info.memory.geometries, tex: r.info.memory.textures }; r.info.reset(); }
  },
  show() {
    const now = performance.now();
    this.times = this.times.filter((t) => now - t < 1000);
    const fps = this.times.length;
    const ms = this.ms.slice(-30);
    this.ms = ms;
    const section = ms.length ? ms.reduce((a, b) => a + b, 0) / ms.length : 0;
    if (fps > 5) this.min = Math.min(this.min, fps);
    if (now - this.latest > 250) this.latest = 0;
    const i = this.info || {}, card = this.ctx.card;
    const number = (n) => (n == null ? "–" : Math.round(n).toLocaleString(globalThis.sgLoc || "sv-SE"));
    this.el.innerHTML = `<b>${say("{n} frames/s", { n: fps })}</b> · ${fps > 1 ? say("{a} ms/frame", { a: section.toFixed(0) }) : say("resting")}<br>` +
      `${say("{a} draw calls · {b} triangles", { a: number(i.call), b: number(i.tri) })}<br>` +
      say("{a} shapes · {b} textures · quality {c}", { a: number(i.geo), b: number(i.tex), c: card._q || "?" }) +
      (this.min < Infinity ? `<br>${say("lowest while moving: {n} frames/s", { n: this.min })}` : "");
  },
  stop() {
    clearInterval(this.tick); this.el && this.el.remove();
    const r = this.ctx.card._renderer; if (r) r.info.autoReset = true;
  },
};



export class FrameRate {
  constructor(sek = 3) { this.sek = sek; this.time = 0; this.frames = 0; this.drag = 0; this.latest = 0; }
  tick(t, touch) {
    if (!touch) { this.drag = 0; this.latest = 0; return null; }
    if (!this.drag) { this.drag = t; this.latest = t; return null; }
    if (t - this.drag > 250 && this.latest) { this.time += t - this.latest; this.frames++; }
    this.latest = t;
    if (this.time < this.sek * 1000) return null;
    const fps = this.frames * 1000 / this.time; this.time = 0; this.frames = 0; return fps;
  }
}
