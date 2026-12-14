// Zigbee-enheter (PLAN-3D fas 0): knappen "Zigbee" + lagret. Lagerkoden för enheterna ligger i fn/zigbee3d.js (_zigbee m.fl., metoder på kortet, GENOMGANG #16).
// Zigbee-nätet (fas 4c, bara admin) ligger i det gemensamma nätlagret fn/nat.js (PLAN-WIFI steg 3) och nås via Nät → Zigbee.
// Här skapas bara styrningen och kopplas till kortet (kortet anropar _zbNat: extra, zigbeeLage, omrita, skala, panelRader, panelKlick).
import { zigbeeNat } from "./nat.js";

export default {
  start(ctx) {
    this.ctx = ctx;
    ctx.rot.querySelector(".zbk").hidden = false;
    this.nat = ctx.kort._zbNat = ctx.kort._zbNat || zigbeeNat(ctx.kort, ctx.rot);   // nätlagret kan redan ha skapat det
    if (ctx.kort._natLager) ctx.kort._natLager.synka();
    if (!ctx.kort._zbPa) ctx.kort._zigbee(true);   // NAV N2: lagret på = enheterna syns (även zigbee: true i YAML)
  },
  stopp() {
    const { kort, rot } = this.ctx;
    this.nat.stopp();
    if (kort._zbPa) kort._zigbee(false);
    if (kort._zbNat === this.nat && !kort._natLager) kort._zbNat = null;
    if (kort._natLager) kort._natLager.synka();
    rot.querySelector(".zbk").hidden = true; rot.querySelector(".zbf").hidden = true;
  },
};
