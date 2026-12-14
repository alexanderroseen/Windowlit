// Flytta lampor (PLAN-3D fas 0, bara admin): knappen. Koden ligger i fn/lampor3d.js (_lampFlyttLage m.fl., metoder på kortet, GENOMGANG #16).
export default {
  start(ctx) { this.ctx = ctx; ctx.kort._fnLpf = true; ctx.rot.querySelector(".lpf").hidden = !ctx.admin; },
  uppdatera() { this.ctx.rot.querySelector(".lpf").hidden = !this.ctx.kort.arAdmin(); },
  stopp() {
    const { kort, rot } = this.ctx;
    kort._fnLpf = false;
    if (kort._lampFlytt) kort._lampFlyttLage(false);
    rot.querySelector(".lpf").hidden = true;
  },
};
