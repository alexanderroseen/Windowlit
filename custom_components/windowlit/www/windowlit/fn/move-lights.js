
export default {
  start(ctx) { this.ctx = ctx; ctx.card._fnLpf = true; ctx.rotation.querySelector(".lpf").hidden = !ctx.admin; },
  update() { this.ctx.rotation.querySelector(".lpf").hidden = !this.ctx.card.isAdmin(); },
  stop() {
    const { card, rotation } = this.ctx;
    card._fnLpf = false;
    if (card._lampMove) card._lampMoveMode(false);
    rotation.querySelector(".lpf").hidden = true;
  },
};
