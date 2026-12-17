// N13 / REGISTER PRODUKT-I35: lagret "Öppet" – öppna dörrar och fönster som färgad yta + skylt. Själva ritningen ligger i
// fn/oppetyta.js och laddas först när något är öppet och nya designen är på (startvikten, KS-1d).
export default {
  start(ctx) { this.k = ctx.card; this.update(this.k._hass); },
  update(h) {
    const k = this.k; if (this.y) return this.y.update(h);
    if (!h || !h.states || !k._opening || k.getAttribute("data-design") !== "2" || this.loading || !k._opening.some((o) => o.ent && h.states[o.ent] && h.states[o.ent].state === "on")) return;
    this.loading = import("./oppetyta.js").then((m) => { if (!this.k || !this.k._scen) return; this.y = new m.IsOpenSurfaces(k); this.y.update(k._hass); }).catch((e) => console.error("sg-hus-3d: Öppet", e));
  },
  stop() { if (this.y) this.y.stop(); this.y = null; this.k = null; this.loading = null; },
};
