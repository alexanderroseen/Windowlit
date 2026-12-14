// Föremål (Inred): laddare (I48, startvikten). Admin laddar fn/inredmodul.js direkt, övriga först när föremålen ändras på en annan skärm.
// Instansen byter prototyp till Inred-modulen, så k._fmAktiv är samma objekt som förut.
import { FM_NYCKEL } from "./byggsats.js";
const L = () => import("./inredmodul.js").then((m) => m.default);
export default {
  async start(c) {
    const k = this.k = c.kort;
    if (c.admin) { const M = await L(); if (!this.stopp_) Object.setPrototypeOf(this, M), await M.start.call(this, c); return; }
    const av = (await k._kalla()).folj?.(FM_NYCKEL, async (v) => { const M = await L(); if (this.stopp_) return; if (!M.isPrototypeOf(this)) Object.setPrototypeOf(this, M), k._fmAktiv = this, this.dolt = []; M.andradUtifran.call(this, v); });
    this.stopp_ ? av?.() : this.avFolj = av;
  },
  stopp() { this.stopp_ = 1; this.avFolj?.(); },
};
