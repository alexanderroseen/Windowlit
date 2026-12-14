// N13 / REGISTER PRODUKT-I35: lagret "Öppet" – öppna dörrar och fönster som färgad yta + skylt. Själva ritningen ligger i
// fn/oppetyta.js och laddas först när något är öppet och nya designen är på (startvikten, KS-1d).
export default {
  start(ctx) { this.k = ctx.kort; this.uppdatera(this.k._hass); },
  uppdatera(h) {
    const k = this.k; if (this.y) return this.y.uppdatera(h);
    if (!h || !h.states || !k._opp || k.getAttribute("data-design") !== "2" || this.laddar || !k._opp.some((o) => o.ent && h.states[o.ent] && h.states[o.ent].state === "on")) return;
    this.laddar = import("./oppetyta.js").then((m) => { if (!this.k || !this.k._scen) return; this.y = new m.OppetYtor(k); this.y.uppdatera(k._hass); }).catch((e) => console.error("sg-hus-3d: Öppet", e));
  },
  stopp() { if (this.y) this.y.stopp(); this.y = null; this.k = null; this.laddar = null; },
};
