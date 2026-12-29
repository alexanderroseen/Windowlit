

const MIN_MS = 30e3, WAIT_MS = 12e3, MAT_MS = 10e3, MIN_FPS = 20;
const WEATHER = ["vader_sno", "vader_regn", "vader_yr"];   // what falls would hang still in a picture that is kept for half a minute
let weak = false;

export default class StillImage {
  constructor(v) { this.v = v; this.t0 = Date.now(); this.n = 0; this.m0 = 0; this.previous = 0; this.turnedOn = false; }


  step(t) {
    if (this.turnedOn) return true;
    const k = this.v.k, choice = (k._config || {}).idle_image, live = choice === "live";
    if ((live && !k._idleStep(true)) || this.ok || Date.now() - this.t0 < WAIT_MS) return false;
    if (choice !== "stillbild" && !weak) {
      if (!this.m0 || t - this.previous > 5000) { this.m0 = t; this.n = 0; }
      this.previous = t; this.n++;
      if (t - this.m0 < MAT_MS) return false;
      if (((this.n - 1) * 1000) / (t - this.m0) >= MIN_FPS) { this.ok = true; return false; }
      if (k._idleStep()) { this.ok = true; return false; }   // a lower quality first, a still image only when Medium is too heavy
      if (live) { this.ok = true; return false; }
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
      if (remaining > 0 && measure === this.measure) { if (!this.later) this.later = setTimeout(() => { this.later = 0; k._drawNow(); }, remaining); return; }
      if (!k._scen || k._visible === false || k._paused) return;
      this.last = Date.now(); this.measure = measure; this.precipitation(false); draw.call(k);
    };
    k._drawNow();
  }


  force() { if (!this.turnedOn) return; this.last = 0; clearTimeout(this.later); this.later = 0; this.v.k._drawNow(); }


  precipitation(show) {
    const sc = this.v.k._scen; if (!sc) return;
    for (const n of WEATHER) { const o = sc.getObjectByName(n); if (o) { if (!show && o.visible) o.userData.still = true; else if (show) o.userData.still = false; o.visible = show; } }
  }

  of() {
    clearTimeout(this.later);
    if (!this.turnedOn) return;
    this.turnedOn = false; delete this.v.k._drawNow; this.precipitation(true); this.v.k._drawNow();
  }
}
