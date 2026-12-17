// Enheter på kartan (PLAN-3D fas 0): chipraden "Visa:" + listan. Lagerkoden ligger ännu i sg-hus-3d.js (_ent*).
// Skärmens val av kategorier (sg_hus_lager) ändras inte när funktionen stängs av.
export default {
  start(ctx) {
    this.ctx = ctx;
    if (ctx.card._config.layer === false) return;
    ctx.card._fnShow = true;
    ctx.rotation.querySelector(".chips.lager").hidden = false;
    ctx.card._entStart();
  },
  stop() {
    const { card, rotation } = this.ctx;
    card._fnShow = false;
    rotation.querySelector(".chips.lager").hidden = true;
    rotation.querySelector(".entlista").hidden = true;
    if (card._entMove) card._entMoveMode(false);
    if (card._entGroup) card._entGroup.visible = false;
    if (card._lampM) for (const L of card._lampM.values()) if (L.mark) L.mark.visible = !!card._lampMove;
    if (card._entSelected) card._closePanel(false);
    card._drawNow();
  },
};
