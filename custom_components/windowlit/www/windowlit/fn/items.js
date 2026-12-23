

import { FM_KEY, templates } from "./kit.js";
const L = () => import("./furnish-module.js").then((m) => m.default);
export default {
  async start(c) {
    const k = this.k = c.card;
    if (c.admin) { const M = await L(); if (!this.stop_) Object.setPrototypeOf(this, M), await M.start.call(this, c); return; }
    const of = (await k._source()).follow?.(FM_KEY, async (v) => { const [M] = await Promise.all([L(), templates(v)]); if (this.stop_) return; if (!M.isPrototypeOf(this)) Object.setPrototypeOf(this, M), k._fmActive = this, this.concealed = []; M.changedOutside.call(this, v); });
    this.stop_ ? of?.() : this.ofFollow = of;
  },
  stop() { this.stop_ = 1; this.ofFollow?.(); },
};
