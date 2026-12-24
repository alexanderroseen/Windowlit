
import { ask } from "./style.js";
import { block } from "./quick-morph.js";
import { normPlan } from "./planbuild.js";
import { planForm } from "./planbuild-format.js";
import { say } from "./lang.js";

export const filMethods = {
  async exportAll() {
    const part = this.drawingPart(this.plan); delete part.use;
    let ulError = 0;
    if (part.underlay.length) { this.notify("Packing the drawing with the background images …"); const x = await this.ulExport(); part.underlay = x.itemList; ulError = x.error; }
    const data = Object.assign({ type: "sg-husritning", version: 1, created: new Date().toISOString() }, part);
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: "application/json" }));
    const a = document.createElement("a"), nameLabel = (this.plan.nameLabel || "husritning").replace(/[^\wåäöÅÄÖ -]/g, "").trim().replace(/\s+/g, "-") || "husritning";
    a.href = url; a.download = nameLabel + ".json"; this.dlg.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
    this.notify(say(part.underlay.length ? "The file {a}.json, with its underlay images ({n}), has been sent to the browser (usually Downloads)." : "The file {a}.json has been sent to the browser (usually Downloads).", { a: nameLabel, n: part.underlay.length }) + (ulError ? " " + say(ulError === 1 ? "One underlay image could not be fetched from Home Assistant and is missing from the file." : "{n} underlay images could not be fetched from Home Assistant and are missing from the file.", { n: ulError }) : ""), !!ulError);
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
      if (hasKey && !(await ask(this.k, { title: say("Replace the drawing with {a}?", { a: fil.name }), text: say("The file has {a} walls and {b} rooms. You can undo until you close.", { a: fresh.wallList.length, b: fresh.room.length }), ja: "Replace the drawing", dangerous: true }))) return;
      let ulError = 0;
      if (Array.isArray(x.underlay) && x.underlay.length) {
        if (button) { block(button, true, true); }
        this.notify("Uploading the underlay images …");
        try { const r = await this.ulImport(x.underlay); ulError = r.error; fresh = normPlan(Object.assign({}, x, { underlay: r.out })); }
        finally { if (button) { block(button, false); } }
      }
      this.before();
      const part = this.drawingPart(fresh); delete part.use;
      Object.assign(this.plan, part); this.storey = 0; this.selected = null; this.chain = null; this.roomP = null; this.departure = new Set();
      this.adapt(); this.after(say("{a} has been loaded: {b} walls, {c} rooms, {d} doors and windows, {e} underlays.", { a: fil.name, b: fresh.wallList.length, c: fresh.room.length, d: fresh.openings.length, e: fresh.underlay.length }) + (ulError ? " " + say("Underlay images that could not be loaded: {n}.", { n: ulError }) : "") + " " + say("Save the drawing to use it."));
      if (button) button.focus();
    } catch (e) {
      this.notify(say("Could not read {a}: {b}. Select a .json file saved from the house drawing tool.", { a: fil.name, b: e && e.message ? e.message : say("unknown error") }), true);
      if (button) button.focus();
    }
  },
};
