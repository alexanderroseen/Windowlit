// Prestandamätare (PLAN-3D fas 0, bara admin): bilder/s, ms per bild, ritanrop och trianglar i ett hörn.
// Kortet ritar bara när något ändras, så "bilder/s" är det som faktiskt ritats senaste sekunden (0 = vilar, bra för plattan).
// Mätaren tvingar inte fram egen ritning. Sammanfattning ("bästa/sämsta") för att jämföra faser på plattan.
export default {
  start(ctx) {
    this.ctx = ctx;
    const el = this.el = document.createElement("div");
    el.className = "prestanda";
    el.setAttribute("aria-live", "off");   // uppdateras varje sekund: läses inte upp av sig själv
    el.setAttribute("aria-label", "Prestandamätare");
    ctx.rotation.querySelector(".ram").appendChild(el);
    this.times = []; this.ms = []; this.latest = 0; this.min = Infinity;
    const r = ctx.card._renderer;
    if (r) { r.info.autoReset = false; r.info.reset(); }   // räkna alla pass i en bild (efterbehandlingen ritar flera gånger)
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
    if (now - this.latest > 250) this.latest = 0;   // vilar: nästa bild börjar en ny mätning
    const i = this.info || {}, card = this.ctx.card;
    const number = (n) => (n == null ? "–" : Math.round(n).toLocaleString(globalThis.sgLoc || "sv-SE"));
    this.el.innerHTML = `<b>${fps} bilder/s</b>${fps > 1 ? ` · ${section.toFixed(0)} ms/bild` : " · vilar"}<br>` +
      `${number(i.call)} ritanrop · ${number(i.tri)} trianglar<br>` +
      `${number(i.geo)} geometrier · ${number(i.tex)} texturer · kvalitet ${card._q || "?"}` +
      (this.min < Infinity ? `<br>lägst vid rörelse: ${this.min} bilder/s` : "");
  },
  stop() {
    clearInterval(this.tick); this.el && this.el.remove();
    const r = this.ctx.card._renderer; if (r) r.info.autoReset = true;
  },
};

// Bildtakt under rörelse (används av Bildläget, fn/bildlage.js): tick(t, ror) varje ritad bild; de första 250 ms av varje drag
// räknas inte (shaders kompileras). Returnerar bilder/s när 3 s rörelse samlats, annars null.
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
