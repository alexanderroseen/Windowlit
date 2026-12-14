// SL-8 (V1): stillbild i vila. Kameran står (små hopp som vid "stilla", mot inbränning), huset ritas högst var 30:e s när något
// ändras, snön faller som CSS. vila_bild: auto (standard: stillbild om plattan inte klarar 20 bilder/s) | levande | stillbild.
const MIN_MS = 30e3, VANTA_MS = 12e3, MAT_MS = 10e3, MIN_FPS = 20;
const VADER = ["vader_sno", "vader_regn", "vader_yr"];
const CSS = `.vilo-sno{position:absolute;inset:0;pointer-events:none;opacity:.8;background-image:radial-gradient(2px 2px at 20px 30px,var(--sg-vila-sno,#fff),transparent),radial-gradient(1.5px 1.5px at 90px 80px,var(--sg-vila-sno,#fff),transparent),radial-gradient(1px 1px at 150px 10px,var(--sg-vila-sno,#fff),transparent);background-size:180px 140px;animation:sg-sno 9s linear infinite}
@keyframes sg-sno{to{background-position:25px 140px}}
@media (prefers-reduced-motion:reduce){.vilo-sno{animation:none}}`;
let svag = false;   // uppmätt en gång: gäller tills sidan laddas om

export default class Stillbild {
  constructor(v) { this.v = v; this.t0 = Date.now(); this.n = 0; this.m0 = 0; this.forra = 0; this.pa = false; }

  // varje bildruta i vila: true = stå still
  steg(t) {
    if (this.pa) return true;
    const val = (this.v.k._config || {}).vila_bild;
    if (val === "levande" || this.ok || Date.now() - this.t0 < VANTA_MS) return false;
    if (val !== "stillbild" && !svag) {
      if (!this.m0 || t - this.forra > 5000) { this.m0 = t; this.n = 0; }   // dold sida däremellan: mät om
      this.forra = t; this.n++;
      if (t - this.m0 < MAT_MS) return false;
      if (((this.n - 1) * 1000) / (t - this.m0) >= MIN_FPS) { this.ok = true; return false; }
      svag = true;
    }
    this.slaPa();
    return true;
  }

  slaPa() {
    const k = this.v.k, rita = Object.getPrototypeOf(k)._ritaNu;
    this.pa = true; this.sist = 0;
    k._ritaNu = () => {
      const c = k._renderer && k._renderer.domElement, matt = c ? c.width + "x" + c.height : "", kvar = this.sist + MIN_MS - Date.now();
      if (kvar > 0 && matt === this.matt) { if (!this.sen) this.sen = setTimeout(() => { this.sen = 0; k._ritaNu(); }, kvar); return; }   // ny storlek tömmer bilden: rita direkt
      this.sist = Date.now(); this.matt = matt; this.nederbord(false); rita.call(k);
    };
    k._ritaNu();
  }

  // fallande snö och regn skulle stå som prickar i en stillbild: dölj dem, snön ritas som CSS
  nederbord(visa) {
    const sc = this.v.k._scen; if (!sc) return;
    for (const n of VADER) { const o = sc.getObjectByName(n); if (o) o.visible = visa; }
    const sno = !visa && !!sc.getObjectByName("vader_sno"), el = this.v.el;
    if (sno && !this.sno && el) { this.sno = document.createElement("div"); this.sno.className = "vilo-sno"; this.sno.innerHTML = `<style>${CSS}</style>`; el.prepend(this.sno); }
    else if (!sno && this.sno) { this.sno.remove(); this.sno = null; }
  }

  av() {
    clearTimeout(this.sen);
    if (!this.pa) return;
    this.pa = false; delete this.v.k._ritaNu; this.nederbord(true); this.v.k._ritaNu();
  }
}
