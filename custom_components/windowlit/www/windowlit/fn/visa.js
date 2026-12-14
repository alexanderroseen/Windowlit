// Enheter på kartan (PLAN-3D fas 0): chipraden "Visa:" + listan. Lagerkoden ligger ännu i sg-hus-3d.js (_ent*).
// Skärmens val av kategorier (sg_hus_lager) ändras inte när funktionen stängs av.
export default {
  start(ctx) {
    this.ctx = ctx;
    if (ctx.kort._config.lager === false) return;
    ctx.kort._fnVisa = true;
    ctx.rot.querySelector(".chips.lager").hidden = false;
    ctx.kort._entStart();
  },
  stopp() {
    const { kort, rot } = this.ctx;
    kort._fnVisa = false;
    rot.querySelector(".chips.lager").hidden = true;
    rot.querySelector(".entlista").hidden = true;
    if (kort._entFlytt) kort._entFlyttLage(false);
    if (kort._entGrupp) kort._entGrupp.visible = false;
    if (kort._lampM) for (const L of kort._lampM.values()) if (L.mark) L.mark.visible = !!kort._lampFlytt;
    if (kort._entVald) kort._stangPanel(false);
    kort._ritaNu();
  },
};
