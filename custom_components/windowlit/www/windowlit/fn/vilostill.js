// SL-8 (V1): stillbild i vila. Kameran står (små hopp som vid "stilla", mot inbränning), huset ritas högst var 30:e s när något
// ändras, snön faller som CSS. vila_bild: auto (standard: stillbild om plattan inte klarar 20 bilder/s) | levande | stillbild.
const MIN_MS = 30e3, WAIT_MS = 12e3, MAT_MS = 10e3, MIN_FPS = 20;
const WEATHER = ["vader_regn", "vader_yr"];   // snön: eget lager (fn/vilosno.js, styrs av fn/vilotavla.js)
let weak = false;   // uppmätt en gång: gäller tills sidan laddas om

export default class StillImage {
  constructor(v) { this.v = v; this.t0 = Date.now(); this.n = 0; this.m0 = 0; this.previous = 0; this.turnedOn = false; }

  // varje bildruta i vila: true = stå still
  step(t) {
    if (this.turnedOn) return true;
    const choice = (this.v.k._config || {}).idle_image;
    if (choice === "live" || this.ok || Date.now() - this.t0 < WAIT_MS) return false;
    if (choice !== "stillbild" && !weak) {
      if (!this.m0 || t - this.previous > 5000) { this.m0 = t; this.n = 0; }   // dold sida däremellan: mät om
      this.previous = t; this.n++;
      if (t - this.m0 < MAT_MS) return false;
      if (((this.n - 1) * 1000) / (t - this.m0) >= MIN_FPS) { this.ok = true; return false; }
      weak = true;
    }
    this.strikeOn();
    return true;
  }

  strikeOn() {
    const k = this.v.k, draw = Object.getPrototypeOf(k)._drawNow;
    this.turnedOn = true; this.last = 0;
    k._drawNow = () => {
      const c = k._renderer && k._renderer.domElement, measure = c ? c.width + "x" + c.height : "", remaining = this.last + MIN_MS - Date.now();
      if (remaining > 0 && measure === this.measure) { if (!this.later) this.later = setTimeout(() => { this.later = 0; k._drawNow(); }, remaining); return; }   // ny storlek tömmer bilden: rita direkt
      this.last = Date.now(); this.measure = measure; this.precipitation(false); draw.call(k);
    };
    k._drawNow();
  }

  // tavlan har just byggts: släpp 30-sekundersspärren och rita om nu
  force() { if (!this.turnedOn) return; this.last = 0; clearTimeout(this.later); this.later = 0; this.v.k._drawNow(); }

  // fallande snö och regn skulle stå som prickar i en stillbild: dölj dem
  precipitation(show) {
    const sc = this.v.k._scen; if (!sc) return;
    for (const n of WEATHER) { const o = sc.getObjectByName(n); if (o) o.visible = show; }
  }

  of() {
    clearTimeout(this.later);
    if (!this.turnedOn) return;
    this.turnedOn = false; delete this.v.k._drawNow; this.precipitation(true); this.v.k._drawNow();
  }
}
