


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
    this.timings = new CardTimings(ctx.card);
    this.tick = setInterval(() => this.show(), 1000);
    this.show();
  },
  instant(t) {
    this.timings?.drawn();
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
    if (this.timings) this.el.setAttribute("data-timings", JSON.stringify(this.timings.values));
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
    this.timings?.stop();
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

// Local to the optional meter. The daily screen report never reads these values.
let meterNumber = 0;
export class CardTimings {
  constructor(card, clock = performance, Observer = globalThis.PerformanceObserver) {
    this.card = card;
    this.clock = clock;
    this.id = "windowlit-" + ++meterNumber + "-";
    this.values = {};
    this.origin = card._t0 ?? clock.now();
    this.scene = card._scen;
    this.starting = !!card._calm && !card._calm.done;
    this.first = this.starting && !card._calm.next;
    this.ready = () => { this.awaitFrame = true; };
    if (this.starting) card.addEventListener("sg-hus-klar", this.ready);
    // Resource Timing can be absent, for example when the browser has dropped old entries.
    const code = clock.getEntriesByType?.("resource")?.findLast?.(e =>
      e.responseEnd > 0 && e.responseEnd <= this.origin && /\/windowlit-card\.js(?:[?#]|$)/.test(e.name));
    if (code) this.record("code", code.responseEnd);
    if (card._t0 != null) {
      this.record("data", this.origin + card._houseMs);
      this.record("built", this.origin + card._builtMs);
    }
    this.press = e => {
      if (e.type === "keydown" && (e.repeat || (e.key !== "Enter" && e.key !== " "))) return;
      if (!this.current() || document.hidden || this.pending != null || !globalThis.requestAnimationFrame) return;
      const now = clock.now(), start = e.timeStamp > 0 && e.timeStamp <= now ? e.timeStamp : now;
      this.pending = requestAnimationFrame(() => {
        this.pending = null;
        if (!this.current() || document.hidden) return;
        const end = clock.now();
        this.values.inputMs = end - start;
        this.record("response", end);
      });
    };
    for (const type of ["pointerup", "keydown"]) card.addEventListener(type, this.press, true);
    if (Observer?.supportedEntryTypes?.includes("longtask")) {
      try {
        this.observer = new Observer(list => {
          if (!this.current()) return;
          for (const e of list.getEntries()) if (e.startTime >= this.origin && e.duration > 50) this.values.longTasks++;
        });
        this.values.longTasks = 0;
        this.observer.observe({ type: "longtask", buffered: true });
      } catch {
        this.observer?.disconnect();
        delete this.values.longTasks;
      }
    }
  }

  current() { return this.card && this.card._scen === this.scene && (this.card._t0 ?? this.origin) === this.origin; }

  record(key, time) {
    if (!Number.isFinite(time) || time < 0 || time > this.clock.now()) return;
    const name = this.id + key;
    try {
      if (key in this.values) this.clock.clearMarks?.(name);
      this.clock.mark?.(name, { startTime: time });
    } catch { /* User Timing is optional. */ }
    this.values[key] = time - this.origin;
  }

  drawn() {
    if (!(this.first || this.awaitFrame) || !this.current()) return;
    const end = this.clock.now();
    if (this.first) this.record("first", end);
    if (this.awaitFrame) this.record("ready", end);
    this.first = this.awaitFrame = false;
  }

  stop() {
    if (!this.card) return;
    if (this.pending != null) cancelAnimationFrame(this.pending);
    for (const type of ["pointerup", "keydown"]) this.card.removeEventListener(type, this.press, true);
    this.card.removeEventListener("sg-hus-klar", this.ready);
    this.observer?.disconnect();
    for (const key of ["code", "data", "built", "first", "ready", "response"]) this.clock.clearMarks?.(this.id + key);
    this.card = this.scene = null;
  }
}
