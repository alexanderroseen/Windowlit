// Ladda ner 3D-modellen (PLAN-3D fas 0 + 0.5): knapparna för .glb, tvillingfilen (.json) och – bara admin – "Läs in tvillingfil…".
// Exporten (_exportera) laddar GLTFExporter.js och tvillingen (_tvilling) tvilling.js först vid tryck.
export default {
  start(ctx) {
    this.ctx = ctx;
    for (const k of [".export", ".tvexp"]) ctx.rot.querySelector(k).hidden = false;
    for (const k of [".tvimp", ".tvang"]) ctx.rot.querySelector(k).hidden = !ctx.kort.arAdmin();   // F1: Ångra ändringar bara admin
  },
  uppdatera() { const a = this.ctx.kort.arAdmin(); for (const k of [".tvimp", ".tvang"]) { const b = this.ctx.rot.querySelector(k); if (b.hidden === a) b.hidden = !a; } },
  stopp() {
    for (const k of [".export", ".tvexp", ".tvimp", ".tvang"]) this.ctx.rot.querySelector(k).hidden = true;
    if (this.ctx.kort._tvDialog) this.ctx.kort._tvDialog.stang();
  },
};
