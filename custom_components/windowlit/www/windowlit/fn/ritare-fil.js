// Husritaren: spara ritningen till en fil och läsa in en (flyttat ur ritare.js; laddas först när man väljer det).
import { ask } from "./stil.js";
import { normPlan } from "./planbygge.js";
import { planForm } from "./planbygge-format.js";

export const filMethods = {
  async exportAll() {
    const part = this.drawingPart(this.plan); delete part.use;
    let ulError = 0;
    if (part.underlay.length) { this.notify("Packar ritningen med underlagsbilderna …"); const x = await this.ulExport(); part.underlay = x.itemList; ulError = x.error; }
    const data = Object.assign({ type: "sg-husritning", version: 1, created: new Date().toISOString() }, part);
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: "application/json" }));
    const a = document.createElement("a"), nameLabel = (this.plan.nameLabel || "husritning").replace(/[^\wåäöÅÄÖ -]/g, "").trim().replace(/\s+/g, "-") || "husritning";
    a.href = url; a.download = nameLabel + ".json"; this.dlg.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
    this.notify(`Filen ${nameLabel}.json har skickats till webbläsaren (oftast Hämtade filer)${part.underlay.length ? ` med ${part.underlay.length === 1 ? "underlagsbilden" : part.underlay.length + " underlagsbilder"}` : ""}.${ulError ? ` ${ulError === 1 ? "En underlagsbild" : ulError + " underlagsbilder"} kunde inte hämtas från HA och saknas i filen.` : ""}`, !!ulError);
  },
  async importAll(inp) {
    const fil = inp.files && inp.files[0]; if (!fil) return;
    const button = this.dlg.querySelector('[data-rt="import"]');
    try {
      if (fil.size > 25e6) throw new Error("filen är större än 25 MB");
      let x; try { x = JSON.parse(await fil.text()); } catch (e) { throw new Error("filen är inte en giltig JSON-fil"); }
      if (!x || typeof x !== "object" || !(Array.isArray(x.wallList) || Array.isArray(x.walls))) throw new Error("det är ingen husritning (väggar saknas)");
      if (Array.isArray(x.walls)) x = planForm(x);   // sparat v2-format (engelska namn)
      let fresh = normPlan(x);
      if (!fresh.wallList.length && !fresh.room.length && !(Array.isArray(x.underlay) && x.underlay.length)) throw new Error("ritningen är tom");
      const hasKey = this.plan.wallList.length || this.plan.room.length;
      if (hasKey && !(await ask(this.k, { title: `Ersätta ritningen med ${fil.name}?`, text: `Filen har ${fresh.wallList.length} väggar och ${fresh.room.length} rum. Det går att ångra tills du stänger.`, ja: "Ersätt ritningen", dangerous: true }))) return;
      let ulError = 0;
      if (Array.isArray(x.underlay) && x.underlay.length) {   // inbäddade underlagsbilder laddas upp till HA:s mediamapp
        if (button) { button.disabled = true; button.setAttribute("aria-busy", "true"); }
        this.notify("Laddar upp underlagsbilderna …");
        try { const r = await this.ulImport(x.underlay); ulError = r.error; fresh = normPlan(Object.assign({}, x, { underlay: r.out })); }
        finally { if (button) { button.disabled = false; button.removeAttribute("aria-busy"); } }
      }
      this.before();
      const part = this.drawingPart(fresh); delete part.use;
      Object.assign(this.plan, part); this.storey = 0; this.selected = null; this.chain = null; this.roomP = null; this.departure = new Set();
      this.adapt(); this.after(`${fil.name} är inläst: ${fresh.wallList.length} väggar, ${fresh.room.length} rum, ${fresh.openings.length} dörrar och fönster${fresh.underlay.length ? `, ${fresh.underlay.length} underlag` : ""}.${ulError ? ` ${ulError} underlagsbild${ulError === 1 ? "" : "er"} gick inte att läsa in.` : ""} Spara ritningen för att använda den.`);
      if (button) button.focus();
    } catch (e) {
      this.notify(`Kunde inte läsa ${fil.name}: ${e && e.message ? e.message : "fel"}. Välj en .json-fil som sparats från husritaren.`, true);
      if (button) button.focus();
    }
  },
};
