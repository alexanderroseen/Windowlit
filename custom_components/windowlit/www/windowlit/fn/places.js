
export default {
  start(ctx) { this.ctx = ctx; ctx.rotation.querySelector(".platser").hidden = false; },
  stop() { this.ctx.rotation.querySelector(".platser").hidden = true; },
};
