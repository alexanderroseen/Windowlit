
import { ask } from "./style.js";
import { normPlan } from "./planbuild.js";
import { planForm } from "./planbuild-format.js";

export const filMethods = {
  async exportAll() {
    const part = this.drawingPart(this.plan); delete part.use;
    let ulError = 0;
    if (part.underlay.length) { this.notify("Packing the drawing with the background images …"); const x = await this.ulExport(); part.underlay = x.itemList; ulError = x.error; }
    const data = Object.assign({ type: "sg-husritning", version: 1, created: new Date().toISOString() }, part);
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: "application/json" }));
    const a = document.createElement("a"), nameLabel = (this.plan.nameLabel || "husritning").replace(/[^\wåäöÅÄÖ -]/g, "").trim().replace(/\s+/g, "-") || "husritning";
    a.href = url; a.download = nameLabel + ".json"; this.dlg.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
    this.notify(`The file ${nameLabel}.json has been sent to the browser (usually Downloads)${part.underlay.length ? ` with ${part.underlay.length === 1 ? "underlagsbilden" : part.underlay.length + " underlagsbilder"}` : ""}.${ulError ? ` ${ulError === 1 ? "En underlagsbild" : ulError + " underlagsbilder"} could not be fetched from HA and is missing from the file.` : ""}`, !!ulError);
  },
  async importAll(inp) {
    const fil = inp.files && inp.files[0]; if (!fil) return;
    const button = this.dlg.querySelector('[data-rt="import"]');
    try {
      if (fil.size > 25e6) throw new Error("the file is larger than 25 MB");
      let x; try { x = JSON.parse(await fil.text()); } catch (e) { throw new Error("the file is not a valid JSON file"); }
      if (!x || typeof x !== "object" || !(Array.isArray(x.wallList) || Array.isArray(x.walls))) throw new Error("it is not a house drawing (walls missing)");
      if (Array.isArray(x.walls)) x = planForm(x);
      let fresh = normPlan(x);
      if (!fresh.wallList.length && !fresh.room.length && !(Array.isArray(x.underlay) && x.underlay.length)) throw new Error("the drawing is empty");
      const hasKey = this.plan.wallList.length || this.plan.room.length;
      if (hasKey && !(await ask(this.k, { title: `Replace the drawing with ${fil.name}?`, text: `The file has ${fresh.wallList.length} walls and ${fresh.room.length} rooms. You can undo until you close.`, ja: "Replace the drawing", dangerous: true }))) return;
      let ulError = 0;
      if (Array.isArray(x.underlay) && x.underlay.length) {
        if (button) { button.disabled = true; button.setAttribute("aria-busy", "true"); }
        this.notify("Uploading the underlay images …");
        try { const r = await this.ulImport(x.underlay); ulError = r.error; fresh = normPlan(Object.assign({}, x, { underlay: r.out })); }
        finally { if (button) { button.disabled = false; button.removeAttribute("aria-busy"); } }
      }
      this.before();
      const part = this.drawingPart(fresh); delete part.use;
      Object.assign(this.plan, part); this.storey = 0; this.selected = null; this.chain = null; this.roomP = null; this.departure = new Set();
      this.adapt(); this.after(`${fil.name} has been loaded: ${fresh.wallList.length} walls, ${fresh.room.length} rooms, ${fresh.openings.length} doors and windows${fresh.underlay.length ? `, ${fresh.underlay.length} underlag` : ""}.${ulError ? ` ${ulError} underlagsbild${ulError === 1 ? "" : "er"} could not be loaded.` : ""} Save the drawing to use it.`);
      if (button) button.focus();
    } catch (e) {
      this.notify(`Could not read ${fil.name}: ${e && e.message ? e.message : "fel"}. Select a .json file saved from the house drawing tool.`, true);
      if (button) button.focus();
    }
  },
};
