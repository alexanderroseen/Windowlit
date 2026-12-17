// Föremål (Inred): laddare (I48, startvikten). Admin laddar fn/inredmodul.js direkt, övriga först när föremålen ändras på en annan skärm.
// Instansen byter prototyp till Inred-modulen, så k._fmAktiv är samma objekt som förut.
import { FM_KEY, types } from "./byggsats.js";
const L = () => Promise.all([import("./inredmodul.js"), types()]).then(([m]) => m.default);   // katalogen före Inred
export default {
  async start(c) {
    const k = this.k = c.card;
    if (c.admin) { const M = await L(); if (!this.stop_) Object.setPrototypeOf(this, M), await M.start.call(this, c); return; }
    const of = (await k._source()).follow?.(FM_KEY, async (v) => { const M = await L(); if (this.stop_) return; if (!M.isPrototypeOf(this)) Object.setPrototypeOf(this, M), k._fmActive = this, this.concealed = []; M.changedOutside.call(this, v); });
    this.stop_ ? of?.() : this.ofFollow = of;
  },
  stop() { this.stop_ = 1; this.ofFollow?.(); },
};
