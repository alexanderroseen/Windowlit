// Ladda ner 3D-modellen (PLAN-3D fas 0 + 0.5): knapparna för .glb, tvillingfilen (.json) och – bara admin – "Läs in tvillingfil…".
// Exporten (_exportera) laddar GLTFExporter.js och tvillingen (_tvilling) tvilling.js först vid tryck.
export default {
  start(ctx) {
    this.ctx = ctx;
    for (const k of [".export", ".tvexp"]) ctx.rotation.querySelector(k).hidden = false;
    for (const k of [".tvimp", ".tvang"]) ctx.rotation.querySelector(k).hidden = !ctx.card.isAdmin();   // F1: Ångra ändringar bara admin
    this.update();
  },
  update() {
    const card = this.ctx.card, a = card.isAdmin(), rooms = a && !!(card._hass && card._hass.mqtt);   // F2a-2: rum för enheterna finns bara utan HA
    for (const [k, on] of [[".tvimp", a], [".tvang", a], [".tvrum", rooms]]) { const b = this.ctx.rotation.querySelector(k); if (b.hidden === on) b.hidden = !on; }
  },
  stop() {
    for (const k of [".export", ".tvexp", ".tvimp", ".tvang", ".tvrum"]) this.ctx.rotation.querySelector(k).hidden = true;
    if (this.ctx.card._tvDialog) this.ctx.card._tvDialog.close();
  },
};
