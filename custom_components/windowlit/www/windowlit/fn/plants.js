

const LS = "sg_hus_vaxter";
export default {
  start(ctx) {
    this.ctx = ctx;
    ctx.rotation.querySelector(".vxk").hidden = false;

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
