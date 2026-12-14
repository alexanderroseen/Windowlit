// Växter (PLAN-3D fas 0): knappen "Växter" + lagret. Lagerkoden ligger ännu i sg-hus-3d.js (_vaxter m.fl., flyttas i 0.1b).
// Att funktionen stängs av ändrar inte skärmens sparade val för själva lagret (sg_hus_vaxter).
const LS = "sg_hus_vaxter";
export default {
  start(ctx) {
    this.ctx = ctx;
    ctx.rot.querySelector(".vxk").hidden = false;
    // NAV N2: lagret på i lagerpanelen = växterna syns (knappen .vxk visas inte längre i något läge)
    if (!ctx.kort._vaxtPa) { ctx.kort._vaxtGrupp = null; ctx.kort._vaxter(true, true); }
  },
  stopp() {
    const { kort, rot } = this.ctx;
    let sparat = null;
    try { sparat = localStorage.getItem(LS); } catch (e) {}
    if (kort._vaxtPa) kort._vaxter(false, true);
    try { if (sparat !== null) localStorage.setItem(LS, sparat); } catch (e) {}
    rot.querySelector(".vxk").hidden = true; rot.querySelector(".vxf").hidden = true;
  },
};
