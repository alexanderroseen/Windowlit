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
    ctx.rot.querySelector(".ram").appendChild(el);
    this.tider = []; this.ms = []; this.senast = 0; this.min = Infinity;
    const r = ctx.kort._renderer;
    if (r) { r.info.autoReset = false; r.info.reset(); }   // räkna alla pass i en bild (efterbehandlingen ritar flera gånger)
    this.tick = setInterval(() => this.visa(), 1000);
    this.visa();
  },
  tidpunkt(t) {
    const nu = performance.now();
    if (this.senast) this.ms.push(nu - this.senast);
    this.senast = nu;
    this.tider.push(nu);
    const r = this.ctx.kort._renderer;
    if (r) { this.info = { anrop: r.info.render.calls, tri: r.info.render.triangles, geo: r.info.memory.geometries, tex: r.info.memory.textures }; r.info.reset(); }
  },
  visa() {
    const nu = performance.now();
    this.tider = this.tider.filter((t) => nu - t < 1000);
    const fps = this.tider.length;
    const ms = this.ms.slice(-30);
    this.ms = ms;
    const snitt = ms.length ? ms.reduce((a, b) => a + b, 0) / ms.length : 0;
    if (fps > 5) this.min = Math.min(this.min, fps);
    if (nu - this.senast > 250) this.senast = 0;   // vilar: nästa bild börjar en ny mätning
    const i = this.info || {}, kort = this.ctx.kort;
    const tal = (n) => (n == null ? "–" : Math.round(n).toLocaleString("sv-SE"));
    this.el.innerHTML = `<b>${fps} bilder/s</b>${fps > 1 ? ` · ${snitt.toFixed(0)} ms/bild` : " · vilar"}<br>` +
      `${tal(i.anrop)} ritanrop · ${tal(i.tri)} trianglar<br>` +
      `${tal(i.geo)} geometrier · ${tal(i.tex)} texturer · kvalitet ${kort._q || "?"}` +
      (this.min < Infinity ? `<br>lägst vid rörelse: ${this.min} bilder/s` : "");
  },
  stopp() {
    clearInterval(this.tick); this.el && this.el.remove();
    const r = this.ctx.kort._renderer; if (r) r.info.autoReset = true;
  },
};

// Bildtakt under rörelse (används av Bildläget, fn/bildlage.js): tick(t, ror) varje ritad bild; de första 250 ms av varje drag
// räknas inte (shaders kompileras). Returnerar bilder/s när 3 s rörelse samlats, annars null.
export class Bildtakt {
  constructor(sek = 3) { this.sek = sek; this.tid = 0; this.ramar = 0; this.drag = 0; this.senast = 0; }
  tick(t, ror) {
    if (!ror) { this.drag = 0; this.senast = 0; return null; }
    if (!this.drag) { this.drag = t; this.senast = t; return null; }
    if (t - this.drag > 250 && this.senast) { this.tid += t - this.senast; this.ramar++; }
    this.senast = t;
    if (this.tid < this.sek * 1000) return null;
    const fps = this.ramar * 1000 / this.tid; this.tid = 0; this.ramar = 0; return fps;
  }
}
