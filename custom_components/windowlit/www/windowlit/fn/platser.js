// Genvägar till platser (PLAN-3D fas 0): raden med Uteköket, Altanen …
export default {
  start(ctx) { this.ctx = ctx; ctx.rotation.querySelector(".platser").hidden = false; },
  stop() { this.ctx.rotation.querySelector(".platser").hidden = true; },
};
