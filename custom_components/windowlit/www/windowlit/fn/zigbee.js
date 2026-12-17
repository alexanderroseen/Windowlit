// Zigbee-enheter (PLAN-3D fas 0): knappen "Zigbee" + lagret. Lagerkoden för enheterna ligger i fn/zigbee3d.js (_zigbee m.fl., metoder på kortet, GENOMGANG #16).
// Zigbee-nätet (fas 4c, bara admin) ligger i det gemensamma nätlagret fn/nat.js (PLAN-WIFI steg 3) och nås via Nät → Zigbee.
// Här skapas bara styrningen och kopplas till kortet (kortet anropar _zbNat: extra, zigbeeLage, omrita, skala, panelRader, panelKlick).
import { zigbeeNetwork } from "./nat.js";

export default {
  start(ctx) {
    this.ctx = ctx;
    ctx.rotation.querySelector(".zbk").hidden = false;
    this.network = ctx.card._zbNetwork = ctx.card._zbNetwork || zigbeeNetwork(ctx.card, ctx.rotation);   // nätlagret kan redan ha skapat det
    if (ctx.card._networkLayer) ctx.card._networkLayer.sync();
    if (!ctx.card._zbOn) ctx.card._zigbee(true);   // NAV N2: lagret på = enheterna syns (även zigbee: true i YAML)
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
