
import { ask } from "./style.js";
import { block } from "./quick-morph.js";
import { normPlan } from "./planbuild.js";
import { planForm } from "./planbuild-format.js";
import { say, why } from "./lang.js";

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
  /** The lamps that came with a file, in the drawing's own metres. They are placed when it is saved (lamps-in-file.js). */
  lampsFrom(list) { this.newLamps = list.length ? { list, walls: new Set(this.plan.wallList.map((w) => JSON.stringify([w.a, w.b]))) } : null; },
  /** A finished 3D model of the whole house: shown as it is, and its walls and rooms become the drawing. */
  async importShell(inp) {
    const fil = inp.files && inp.files[0]; if (!fil) return; const button = this.dlg.querySelector('[data-rt="shell"]'), mb = (n) => (n / 1048576).toFixed(1);
    try {
      const { convert, LIMITS } = await import("./glb-house.js"), { store } = await import("./glb-view.js"); if (fil.size > 4 * LIMITS.file) throw new Error("the file is larger than 128 MB");
      if (button) block(button, true, true); this.notify("Reading the 3D model. A large one takes up to a minute …");
      const r = await convert(await fil.arrayBuffer()), p = r.plan, own = this.plan.wallList.length || this.plan.room.length; let keep = false;
      if (!p.rooms.length && !this.plan.room.length) throw new Error("no rooms were found in it. The walls have to reach the floor and close the rooms. Draw the rooms first, then open the model again");
      const facts = say("{a} walls and {b} rooms on {c} storeys were found. The model has {d} triangles and becomes {e} MB instead of {f}.", { a: p.walls.length, b: p.rooms.length, c: p.storeys, d: r.triangles.toLocaleString(), e: mb(r.after.bytes), f: mb(r.before.bytes) }) + (r.triangles > LIMITS.heavy ? " " + say("That is heavy for a wall tablet or an older phone.") : ""), { linkedText } = await import("./lamps-in-file.js"), linked = linkedText(this.k._hassLive || this.k._hass, p);
      if (own) { if (!p.rooms.length) keep = true; else if (!(await ask(this.k, { title: say("Replace the drawing with {a}?", { a: fil.name }), text: facts + " " + say("Your walls, rooms, doors and windows are replaced. You can undo until you close."), ja: "Replace the drawing", dangerous: true }))) return; }
      const file = await store(this.k, r.bytes, true), low = p.levels.length ? p.levels[0].y : 0;
      this.before();
      if (!keep) Object.assign(this.plan, { wallList: p.walls, room: p.rooms.map((q) => ({ nameLabel: "", area_id: "", ...q })), openings: [], storeys: p.storeys, ceilHeight: p.ceiling, bodyList: [{ ...(this.plan.bodyList || [])[0], id: "k1", storeys: p.storeys, ceilHeight: p.ceiling }] });
      this.plan.shell = { file, x: 0, y: -low, z: 0, top: Math.max(3, r.top - low), levels: p.levels.length ? p.levels.map((l) => ({ y: Math.round((l.y - low) * 100) / 100, h: l.h })) : [{ y: 0, h: this.plan.ceilHeight }] };
      Object.assign(this.plan, this.drawingPart(normPlan(this.plan))); this.storey = 0; this.selected = null; this.chain = null; this.roomP = null; this.wantIt();
      this.lampsFrom(p.lights.map((q) => ({ ent: q.ent, x: q.x, z: q.z, y: q.y - low })));
      this.adapt(); this.after(facts + (linked ? " " + linked : "") + " " + say(p.rooms.some((q) => !q.nameLabel) ? "Name the rooms like the areas in Home Assistant, then save." : "Save to use it."));
    } catch (e) { this.notify(say("Could not use {a}: {b}.", { a: fil.name, b: why(e) }), true); }
    finally { const b = this.dlg && this.dlg.querySelector('[data-rt="shell"]'); if (b) { block(b, false); b.focus(); } }
  },
  /** A drawing that an assistant wrote, checked before it is used (plan-paste.js, plan-check.js). */
  async importAnswer(text = "") {
    const { paste } = await import("./plan-paste.js"), h = this.k._hassLive || this.k._hass || {}, areas = h.areas || {};
    const r = await paste({ root: this.dlg, home: { areas, states: h.states }, text, replaces: !!(this.plan.wallList.length || this.plan.room.length) });
    if (!r || !this.plan) return;
    this.before();
    const part = this.drawingPart(r.plan); delete part.use; if (!part.underlay.length) delete part.underlay;   // the picture that is drawn on is not in the answer
    Object.assign(this.plan, part); this.storey = 0; this.selected = null; this.chain = null; this.roomP = null; this.departure = new Set(); this.wantIt();
    const { roomFloor } = await import("./lamps-in-file.js"); this.lampsFrom(r.lights.map((q) => ({ ent: q.ent, x: q.x, z: q.z, storey: q.storey, ...(q.high == null ? {} : { y: roomFloor(this.plan, q) + q.high }) })));
    this.adapt(); this.after(say("{a} walls, {b} rooms and {c} doors and windows are in the drawing.", { a: r.count.walls, b: r.count.rooms, c: r.count.openings }) + " " + say("Save to use it."));
  },
  async importAll(inp) {
    const fil = inp.files && inp.files[0]; if (!fil) return;
    const button = this.dlg.querySelector('[data-rt="import"]');
    try {
      if (fil.size > 25e6) throw new Error("the file is larger than 25 MB");
      const text = await fil.text(); let x; try { x = JSON.parse(text); } catch (e) { if (/[{[]/.test(text)) return this.importAnswer(text); throw new Error("the file is not a valid JSON file"); }
      if (x && typeof x === "object" && !Array.isArray(x.wallList)) { const { check } = await import("./plan-check.js"), c = check(x); if (c.error || c.fixed.length || c.wrong.length) return this.importAnswer(JSON.stringify(x, null, 1)); }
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
      this.notify(say("Could not read {a}: {b}. Select a .json file saved from the house drawing tool.", { a: fil.name, b: why(e) }), true);
      if (button) button.focus();
    }
  },
};
