// Genvägar till platser (PLAN-3D fas 0): raden med Uteköket, Altanen …
export default {
  start(ctx) { this.ctx = ctx; ctx.rot.querySelector(".platser").hidden = false; },
  stopp() { this.ctx.rot.querySelector(".platser").hidden = true; },
};
