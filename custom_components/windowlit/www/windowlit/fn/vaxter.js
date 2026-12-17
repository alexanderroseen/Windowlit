// Växter (PLAN-3D fas 0): knappen "Växter" + lagret. Lagerkoden ligger ännu i sg-hus-3d.js (_vaxter m.fl., flyttas i 0.1b).
// Att funktionen stängs av ändrar inte skärmens sparade val för själva lagret (sg_hus_vaxter).
const LS = "sg_hus_vaxter";
export default {
  start(ctx) {
    this.ctx = ctx;
    ctx.rotation.querySelector(".vxk").hidden = false;
    // NAV N2: lagret på i lagerpanelen = växterna syns (knappen .vxk visas inte längre i något läge)
    if (!ctx.card._plantOn) { ctx.card._plantGroup = null; ctx.card._plants(true, true); }
  },
  stop() {
    const { card, rotation } = this.ctx;
    let wasSaved = null;
    try { wasSaved = localStorage.getItem(LS); } catch (e) {}
    if (card._plantOn) card._plants(false, true);
    try { if (wasSaved !== null) localStorage.setItem(LS, wasSaved); } catch (e) {}
    rotation.querySelector(".vxk").hidden = true; rotation.querySelector(".vxf").hidden = true;
  },
};
