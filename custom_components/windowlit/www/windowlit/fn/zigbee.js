


import { zigbeeNetwork } from "./network.js";

export default {
  start(ctx) {
    this.ctx = ctx;
    ctx.rotation.querySelector(".zbk").hidden = false;
    this.network = ctx.card._zbNetwork = ctx.card._zbNetwork || zigbeeNetwork(ctx.card, ctx.rotation);
    if (ctx.card._networkLayer) ctx.card._networkLayer.sync();
    if (!ctx.card._zbOn) ctx.card._zigbee(true);
  },
  stop() {
    const { card, rotation } = this.ctx;
    this.network.stop();
    if (card._zbOn) card._zigbee(false);
    if (card._zbNetwork === this.network && !card._networkLayer) card._zbNetwork = null;
    if (card._networkLayer) card._networkLayer.sync();
    rotation.querySelector(".zbk").hidden = true; rotation.querySelector(".zbf").hidden = true;
  },
};
