import { say } from "./lang.js";

export default {
  start(ctx) {
    this.ctx = ctx;
    for (const k of [".export", ".tvexp"]) ctx.rotation.querySelector(k).hidden = false;
    for (const k of [".tvimp", ".tvang"]) ctx.rotation.querySelector(k).hidden = !ctx.card.isAdmin();
    // The drawing with measures is for everyone who may see the home: it changes nothing.
    this.sheet = document.createElement("button"); this.sheet.type = "button"; this.sheet.className = "verkt tvskiss"; this.sheet.dataset.sg = "drawing"; this.sheet.textContent = say("Drawing with measures…");
    this.sheet.addEventListener("click", () => ctx.card._twin("drawing", this.sheet)); ctx.rotation.querySelector(".export").after(this.sheet);
    this.update();
  },
  update() {
    const card = this.ctx.card, a = card.isAdmin(), rooms = a && !!(card._hass && card._hass.mqtt);
    for (const [k, on] of [[".tvimp", a], [".tvang", a], [".tvrum", rooms]]) { const b = this.ctx.rotation.querySelector(k); if (b.hidden === on) b.hidden = !on; }
  },
  stop() {
    this.sheet?.remove();
    for (const k of [".export", ".tvexp", ".tvimp", ".tvang", ".tvrum"]) this.ctx.rotation.querySelector(k).hidden = true;
    if (this.ctx.card._tvDialog) this.ctx.card._tvDialog.close();
  },
};
