
import { ask } from "./style.js";
import { block } from "./quick-morph.js";
import { houseId, isApartment, normPlan } from "./planbuild.js";
import { planForm } from "./planbuild-format.js";
import { goneText, keptText } from "./plan-kept.js";
import { say, why } from "./lang.js";
import { groundStorey } from "./storey-name.js";
import { asNew } from "./old-words.js";
import { OPENING_NAME } from "./drawer-openings.js";
import { bring } from "./drawer-stays.js";

export const filMethods = {
  async exportAll() {
    const part = this.drawingPart(this.plan); delete part.use; delete part.brought;
    let ulError = 0;
    if (part.underlay.length) { this.notify("Packing the drawing with the underlay images …"); const x = await this.ulExport(); part.underlay = x.itemList; ulError = x.error; }
    const own = (await import("./drawer-stays.js")).forFile(this, part.kept); part.kept = own.kept;
    const { photos, ...more } = (await import("./plan-furniture.js")).packed(this.plan, own.items, await Promise.resolve(this.k?._readOut?.("sg_ytor")).catch(() => null));   // what is placed and painted in the home comes along
    const data = Object.assign({ type: "sg-husritning", version: 1, created: new Date().toISOString() }, part, own.house, more);
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: "application/json" }));
    const a = document.createElement("a"), nameLabel = (this.plan.nameLabel || "husritning").replace(/[^\wåäöÅÄÖ -]/g, "").trim().replace(/\s+/g, "-") || "husritning";
    a.href = url; a.download = nameLabel + ".json"; this.dlg.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
    this.notify(say(part.underlay.length ? "The file {a}.json, with its underlay images ({n}), has been sent to the browser (usually Downloads)." : "The file {a}.json has been sent to the browser (usually Downloads).", { a: nameLabel, n: part.underlay.length }) + (ulError ? " " + say(ulError === 1 ? "One underlay image could not be fetched from Home Assistant and is missing from the file." : "{n} underlay images could not be fetched from Home Assistant and are missing from the file.", { n: ulError }) : "") + (photos ? " " + say("Photos on walls, floors and furniture are not in the file: {n}.", { n: photos }) : ""), !!ulError);
  },
  /** The drawing for other programs, as it is on the screen. */
  async exportIfc() {
    if (!this.plan.wallList.length && !this.plan.room.length) return this.notify("There are no walls or rooms to save yet.");
    try {
      const { writeIfc } = await import("./plan-export-ifc.js"), url = URL.createObjectURL(new Blob([writeIfc(this.plan, this.k._fmStorage, this.k._hassLive || this.k._hass)], { type: "application/x-step" })), a = document.createElement("a");
      a.href = url; a.download = "home.ifc"; this.dlg.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
      this.notify(say("The file {a} has been sent to the browser (usually Downloads).", { a: a.download }));
    } catch (e) { console.error("windowlit: the drawing as IFC", e); this.notify("The drawing could not be saved as IFC. Use Save as file instead.", true); }
  },
  /** The lamps that came with a file, in the drawing's own metres. They are placed when it is saved (lamps-in-file.js). */
  lampsFrom(list) { this.newLamps = list.length ? { list, walls: new Set(this.plan.wallList.map((w) => JSON.stringify([w.a, w.b]))) } : null; },
  /** The furniture that came with an answer, placed in the same way (plan-furniture.js). */
  furnitureFrom(list) { this.newFurniture = list && list.length ? { list, walls: new Set(this.plan.wallList.map((w) => JSON.stringify([w.a, w.b]))) } : null; },
  /** Whatever somebody already has: the kind of the file decides which tool reads it. */
  async openAny(inp) {
    const fil = inp.files && inp.files[0]; if (!fil || !this.plan) return;
    try {
      const { kindOf, INSTEAD } = await import("./file-kind.js"), found = await kindOf(fil, true), one = { files: [fil], back: '[data-rt="have"]' };
      let kind = found; if (INSTEAD[kind]) throw new Error(INSTEAD[kind]);
      if (this.krMode === "plot" && kind !== "picture" && kind !== "pdf") throw new Error("only a picture can be put under the plot. Close the plot first");
      const fold = this.dlg.querySelector(".rtbf"); if (fold) fold.open = true;   // what comes next is shown there
      if (kind === "pdf" || kind === "sh3d" || kind === "ifc" || kind === "scan" || kind === "obj") {   // made by another program (plan-import.js)
        const b = this.dlg.querySelector(one.back), I = await import("./plan-import.js"), said = { root: this.dlg, home: this.k._hassLive || this.k._hass || {} }; if (b) block(b, true, true); this.notify("Reading the file. A large one takes up to a minute …");
        try {
          if (kind === "pdf") { const page = await I.askPage(fil, said); if (!this.plan) return; if (!page) return this.notify("Nothing was changed."); one.files = [page]; kind = "picture"; }
          else if (kind === "obj") { const o = await (await import("./plan-import-obj.js")).toGlb(fil); if (!this.plan) return; Object.assign(one, { files: [o.file], said: "An .obj has no colours in it. Export the house as .glb to bring them along." }); kind = "model"; }
          else return await filMethods.importHome.call(this, fil, I, { ...said, kind });
        } finally { const q = this.dlg && this.dlg.querySelector(one.back); if (q) { block(q, false); q.focus(); } }
      }
      if (kind === "picture") {
        const b = this.dlg.querySelector(one.back); if (b) block(b, true, true);
        try { return await this.ulLoadUp(one); } finally { const q = this.dlg && this.dlg.querySelector(one.back); if (q) block(q, false); const u = this.dlg && this.dlg.querySelector(".rtul"); if (u && !u.hidden) u.scrollIntoView({ block: "nearest" }); }
      }
      if (kind === "lines") { await this.viLoad(); const r = await this.viRead(one); this.comparing = { floors: {}, notes: [] }; this.comparePicture?.(); return r; }
      if (kind === "model") return await filMethods.importShell.call(this, one);
      if (kind === "drawing") return await this.importAll(one);
      throw new Error("Windowlit does not know this kind of file. Choose a picture, PDF, SVG, DXF, Sweet Home 3D, IFC, .usdz, .glb, .obj or a drawing saved from Windowlit");
    } catch (e) {
      this.notify(say("Could not use {a}: {b}.", { a: fil.name, b: why(e) }), true);
      const b = this.dlg && this.dlg.querySelector('[data-rt="have"]'); if (b) b.focus();
    }
  },
  /** An imported home, seen and agreed to before it takes the place of the drawing. */
  async importHome(fil, I, said) {
    const own = Object.values({ ...this.plan.items, ...this.k._fmStorage }).filter((f) => f && !f.hidden).length, r = await I.askHome(fil, { ...said, own, replaces: !!(this.plan.wallList.length || this.plan.room.length) });
    if (!this.plan) return; if (!r) return this.notify("Nothing was changed.");
    const building = this.plan.building; await filMethods.useChecked.call(this, r); if (building) this.plan.building = building;
    this.adapt(); this.after(say("{a} walls, {b} rooms and {c} doors and windows are in the drawing.", { a: r.count.walls, b: r.count.rooms, c: r.count.openings }) + " " + (this.newFurniture ? say("The furniture is placed when you save ({n}).", { n: r.furniture.length }) + " " : "") + say("Save to use it."));
  },
  /** A finished 3D model of the whole house: shown as it is, and its walls and rooms become the drawing. */
  async importShell(inp) {
    const fil = inp.files && inp.files[0]; if (!fil) return; const button = this.dlg.querySelector('[data-rt="have"]');
    try {
      const { convert, LIMITS } = await import("./glb-house.js"), { store } = await import("./glb-view.js"); if (fil.size > 4 * LIMITS.file) throw new Error("the file is larger than 128 MB");
      if (button) block(button, true, true); this.notify("Reading the 3D model. A large one takes up to a minute …");
      const r = await convert(await fil.arrayBuffer()), p = r.plan, own = this.plan.wallList.length || this.plan.room.length; let keep = false;
      if (!p.rooms.length && !this.plan.room.length) throw new Error("no rooms were found in it. The walls have to reach the floor and close the rooms. Draw the rooms first, then open the model again");
      const facts = this.modelFacts(r) + (r.triangles > LIMITS.heavy ? " " + say("That is heavy for a wall tablet or an older phone.") : "") + (inp.said ? " " + say(inp.said) : ""), { linkedText } = await import("./lamps-in-file.js"), linked = linkedText(this.k._hassLive || this.k._hass, p);
      if (own) { if (!p.rooms.length) keep = true; else if (!(await ask(this.k, { title: say("Replace the drawing with {a}?", { a: fil.name }), text: facts + " " + say("Your walls, rooms, doors and windows are replaced. You can undo until you close."), ja: "Replace the drawing", dangerous: true }))) return; }
      const file = await store(this.k, r.bytes, true), low = p.levels.length ? p.levels[0].y : 0;
      this.before();
      if (!keep) this.comparing = { floors: {}, notes: [] };
      if (!keep) Object.assign(this.plan, { wallList: p.walls, room: p.rooms.map((q) => ({ nameLabel: "", area_id: "", ...q })), openings: [], storeys: p.storeys, ceilHeight: p.ceiling, bodyList: [{ ...(this.plan.bodyList || [])[0], id: "k1", storeys: p.storeys, ceilHeight: p.ceiling }] });
      this.plan.shell = { file, x: 0, y: -low, z: 0, top: Math.max(3, r.top - low), levels: p.levels.length ? p.levels.map((l) => ({ y: Math.round((l.y - low) * 100) / 100, h: l.h })) : [{ y: 0, h: this.plan.ceilHeight }] };
      Object.assign(this.plan, this.drawingPart(normPlan(this.plan))); this.storey = groundStorey(this.plan); this.selected = null; this.chain = null; this.roomP = null; this.wantIt();
      this.lampsFrom(p.lights.map((q) => ({ ent: q.ent, x: q.x, z: q.z, y: q.y - low })));
      this.adapt(); this.after(facts + (linked ? " " + linked : "") + " " + say(p.rooms.some((q) => !q.nameLabel) ? "Name the rooms like the areas in Home Assistant, then save." : "Save to use it."));
    } catch (e) { this.notify(say("Could not use {a}: {b}.", { a: fil.name, b: why(e) }), true); }
    finally { const b = this.dlg && this.dlg.querySelector('[data-rt="have"]'); if (b) { block(b, false); b.focus(); } }
  },
  /** A drawing that an assistant wrote, checked before it is used (plan-paste.js, plan-check.js). */
  async importAnswer(text = "") {
    const { paste } = await import("./plan-paste.js"), h = this.k._hassLive || this.k._hass || {}, areas = h.areas || {};
    const r = await paste({ root: this.dlg, home: { areas, states: h.states, locale: h.locale, language: h.language, ...filMethods.namesFor.call(this) }, text, hass: h, plan: this.plan, replaces: !!(this.plan.wallList.length || this.plan.room.length), own: Object.values({ ...this.plan.items, ...this.k._fmStorage }).filter((f) => f && !f.hidden).length });
    if (!r || !this.plan) return; if (r.edit) return filMethods.useEdit.call(this, r);
    await filMethods.useChecked.call(this, r);
    this.adapt(); this.after(say("{a} walls, {b} rooms and {c} doors and windows are in the drawing.", { a: r.count.walls, b: r.count.rooms, c: r.count.openings }) + " " + (this.newFurniture ? say("The furniture is placed when you save ({n}).", { n: r.furniture.length }) + " " : "") + say("Save to use it."));
  },
  /** What doors and windows are called in any drawing, as in the panel. */
  namesFor() { return { nameOf: (plan, o) => Object.assign(Object.create(this), { plan }).openingName(o), kindOf: (o) => say(o.passage ? "Passage" : OPENING_NAME[o.type]) }; },
  /** A part of the drawing changed by an assistant and agreed to (plan-edit.js): one step of Undo, however many changes there are. */
  useEdit({ edit, text, storey }) {
    this.before(); for (const k of ["wallList", "room", "openings", "ceilHeight", "bodyList"]) this.plan[k] = edit.plan[k]; this.selected = null; this.chain = null; this.roomP = null; if (storey != null && storey !== this.storey) this.swapStorey(storey);
    this.after(say("Changed: {a}.", { a: text }) + " " + say("Undo takes back all of it.") + " " + say("Save to use it."));
  },
  /** Puts a drawing that plan-check.js has read in the place of the one that is shown. */
  async useChecked(r) {
    this.comparing = { floors: {}, notes: [...(r.wrong || []), ...(r.fixed || []), ...(r.notes || [])] };
    this.before();
    const part = this.drawingPart(r.plan); delete part.use; if (!part.underlay.length) delete part.underlay; if (part.groundLevel == null) delete part.groundLevel;   // the picture that is drawn on is not in the answer
    Object.assign(this.plan, part); bring(this, r.plan); this.groundWas = null; this.storey = groundStorey(this.plan); this.selected = null; this.chain = null; this.roomP = null; this.departure = new Set(); this.wantIt();
    const { roomFloor } = await import("./lamps-in-file.js"); await this.lampsFrom(r.lights.map((q) => ({ ent: q.ent, x: q.x, z: q.z, storey: q.storey, ...(q.high == null ? {} : { y: roomFloor(this.plan, q) + q.high }) }))); filMethods.furnitureFrom.call(this, r.furniture);
  },
  /** A first drawing out of the areas in Home Assistant (areas-start.js). */
  async fromAreas() {
    const { start } = await import("./areas-start.js"), h = this.k._hassLive || this.k._hass || {};
    const r = await start({ root: this.dlg, home: h, replaces: !!(this.plan.wallList.length || this.plan.room.length), apartment: isApartment(this.plan) });
    if (!r || !this.plan) return;
    const building = this.plan.building; await filMethods.useChecked.call(this, r); if (building) this.plan.building = building;
    this.newLamps = null;   // no places are saved: a lamp without one stands in the room of its area, also after the walls are pulled
    this.adapt(); this.chooseTools("choose"); this.after(say("{n} rooms are drawn. Drag a wall and the rooms beside it follow. Then save.", { n: r.count.rooms }) + " " + say("Sizes with ≈ are guesses until somebody has measured the room or written its measures."));
  },
  /** The house on the map becomes the outside walls (map-start.js, map-outline.js). Nothing is fetched there before a yes, and what is drawn is replaced only by a button that says so. */
  async fromMap() {
    const { start } = await import("./map-start.js"), { intoDrawing } = await import("./map-outline.js"), k = this.k, h = k._hassLive || k._hass || {}, C = h.config || {}, number = (v) => (v == null || v === "" ? NaN : Number(v)), other = !!(k._source && houseId(await k._source()));
    const saved = async () => { const g = await k._readOut("sg_grannskap"); return g && (g.house ?? "#") === "#" ? g : null; };
    const r = await start({ root: this.dlg, at: { lat: number(C.latitude), lon: number(C.longitude) }, osm: other ? null : await saved().catch(() => null), other, apartment: isApartment(this.plan), replaces: !intoDrawing(this.plan, {}).ok,
      fetch: async () => { await (await import("./commands.js")).command(h, "fetch_neighbourhood"); this._neighbourLast = false; return saved(); } });
    if (!r || !this.plan) return; const x = intoDrawing(this.plan, r.plan, r.replace); if (!x.ok) return this.notify(say("Nothing is replaced: something is drawn already."), true);
    await filMethods.useChecked.call(this, { plan: normPlan(x.plan), lights: [] });
    this.adapt(); this.chooseTools("choose"); this.after(say("The outside walls are drawn, {n} of them. Measure one side, then draw the rooms.", { n: this.plan.wallList.length }) + " " + say("Outline © OpenStreetMap contributors (ODbL)."));
  },
  async importAll(inp) {
    const fil = inp.files && inp.files[0]; if (!fil) return;
    const button = this.dlg.querySelector(inp.back || '[data-rt="import"]');
    try {
      if (fil.size > 25e6) throw new Error("the file is larger than 25 MB");
      const text = await fil.text(); let x; try { x = JSON.parse(text); } catch (e) { if (/[{[]/.test(text)) return this.importAnswer(text); throw new Error("the file is not a valid JSON file"); }
      x = await asNew(x);   // a file from before the names were English
      if (x && typeof x === "object" && !Array.isArray(x.wallList)) { const { check } = await import("./plan-check.js"), c = check(x); if (c.error || c.fixed.length || c.wrong.length) return this.importAnswer(JSON.stringify(x, null, 1)); }
      if (!x || typeof x !== "object" || !(Array.isArray(x.wallList) || Array.isArray(x.walls))) throw new Error("it is not a house drawing (walls missing)");
      const file = x; if (Array.isArray(x.walls)) x = planForm(x);
      const newer = Number(file.version) > 1 || Number(file.v) > 2 ? say("The file is from a newer Windowlit, and what is new in it can be missing. Update Windowlit here, or look the drawing through before you save.") : "", own = (await import("./plan-furniture.js")).ownThings(file);
      let fresh = normPlan(x); const gone = goneText({ ...file, underlay: null, underlays: null }, fresh, say), kept = keptText(fresh, say), lost = await (await import("./planbygge-items.js")).undrawn(fresh.items).catch(() => []);   // the underlays have a sentence of their own
      if (!fresh.wallList.length && !fresh.room.length && !(Array.isArray(x.underlay) && x.underlay.length)) throw new Error("the drawing is empty");
      const hasKey = this.plan.wallList.length || this.plan.room.length;
      if (hasKey && !(await ask(this.k, { title: say("Replace the drawing with {a}?", { a: fil.name }), text: say("The file has {a} walls and {b} rooms. You can undo until you close.", { a: fresh.wallList.length, b: fresh.room.length }) + (newer ? " " + newer : ""), ja: "Replace the drawing", dangerous: true }))) return;
      let ulError = 0;
      if (Array.isArray(x.underlay) && x.underlay.length) {
        if (button) { block(button, true, true); }
        this.notify("Uploading the underlay images …");
        try { const r = await this.ulImport(x.underlay); ulError = r.error; fresh = normPlan(Object.assign({}, x, { underlay: r.out })); }
        finally { if (button) { block(button, false); } }
      }
      this.before();
      this.comparing = { floors: {}, notes: [], previous: this.plan.underlay };
      const part = this.drawingPart(fresh); delete part.use; this.groundWas = null;
      if (!part.origin) delete this.plan.origin; Object.assign(this.plan, part); bring(this, fresh); this.storey = groundStorey(this.plan); this.selected = null; this.chain = null; this.roomP = null; this.departure = new Set();
      this.newLamps = null; this.newFurniture = own ? { own, walls: new Set(this.plan.wallList.map((w) => JSON.stringify([w.a, w.b]))) } : null; const pieces = own ? Object.values(own.furniture).filter((f) => f.type || f.copyOf).length : 0;
      this.adapt(); this.after(say("{a} has been loaded: {b} walls, {c} rooms, {d} doors and windows, {e} underlays.", { a: fil.name, b: fresh.wallList.length, c: fresh.room.length, d: fresh.openings.length, e: fresh.underlay.length }) + (ulError ? " " + say("Underlay images that could not be loaded: {n}.", { n: ulError }) : "") + " " + [newer, gone, kept, pieces ? say("The furniture is placed when you save ({n}).", { n: pieces }) : "", lost.length ? say("Things that cannot be drawn, but are kept in the drawing: {a}.", { a: lost.slice(0, 5).map(([n]) => n).join(", ") + (lost.length > 5 ? " …" : "") }) : "", say("Save the drawing to use it.")].filter(Boolean).join(" "));
      if (button) button.focus();
    } catch (e) {
      this.notify(say("Could not read {a}: {b}. Select a .json file saved from the drawing tool.", { a: fil.name, b: why(e) }), true);
      if (button) button.focus();
    }
  },
};
