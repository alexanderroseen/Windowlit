











import { THREE, esc } from "../overview.js";
import { LIES } from "./outdoor-templates.js";
import { PLOT } from "./plot-place.js";
import { normCatalog } from "./catalog-file.js";
import { FM_KEY, CAT_KEY, types, templates, TYPES, FM_ID, normLayer, newItemId, aloft, validItems, canBeHidden, canBeMoved, family, furnitureOf, furnitureMeasure, orgObject, mover, guessType, trunk, asDrawn, buildObject, ceilingOver, measureLayer, onFloor, fixedOnesRugs, isRug, POTTED, needsPot } from "./kit.js";
import { catalogFil } from "./catalog-file.js";
import { Furnish, FURNISH_CSS } from "./furnish.js";
import { surfaceUnder, readPos, writePos } from "./placement.js";
import { settle } from "./ground-height.js";
import { betterRoom } from "./furnish-suggestions.js";
import { useOfRoom } from "./room-use.js";
import { ceilOf, floorTop, looksIn, roomAt, viewRoom } from "./room-at.js";
import { cornerWorld } from "./lamp-bend.js";
import { FAMILIES } from "./lamp-models.js";
import { carried } from "./string-shape.js";
import { LAMP, isLampItem } from "./lamp-items.js";
import { WITH } from "./furniture-multi.js";
import { say, why, byName } from "./lang.js";
import { HANG, canRaise, hangs } from "./wall-items.js";
import { firstSocket } from "./sockets.js";
import { sizeHere } from "./land-sizes.js";
import { canStay, resize, sidesHtml, keptSide } from "./size-side.js";
import { ROOF, fromCeiling } from "./roof-place.js";
import { WHAT, SHELF_CSS, remember } from "./furnish-catalogue.js";
import { CatalogueDrag } from "./catalogue-drag.js";
import { inHand } from "./worktop-sinks.js";
import { hiddenText, seasonField, seasonHtml } from "./item-season.js";
import { pose } from "./movable-thing.js";
import { kindOf, lidChoice } from "./item-state.js";
import { bothPlaces, oneIfItMust, placesClick, placesField, placesHtml, takeUp } from "./two-places-form.js";

const ICON = '<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11V8a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v3a2 2 0 0 0-2 2v2H6v-2a2 2 0 0 0-2-2zm-2 2a2 2 0 0 1 4 0v4h12v-4a2 2 0 0 1 4 0v6h-2v1h-2v-1H6v1H4v-1H2z"/></svg>';
const TURN = 15, LAMP_ITEM = /^(lampa_|takarm_|kronan_|armatur_)/;
const TEXT_FIELD = /^(INPUT|TEXTAREA|SELECT)$/;

function followPoint(from, to, b, d, x, z) {
  const v = ((from.aimDir || 0) * Math.PI) / 180, c = Math.cos(v), s = Math.sin(v), dx = x - from.x, dz = z - from.z;
  const lx = dx * c - dz * s, lz = dx * s + dz * c;
  if (Math.abs(lx) > b / 2 + 0.03 || Math.abs(lz) > d / 2 + 0.03) return null;
  const w = ((to.aimDir || 0) * Math.PI) / 180, C = Math.cos(w), S = Math.sin(w);
  return [Math.round((to.x + lx * C + lz * S) * 100) / 100, Math.round((to.z - lx * S + lz * C) * 100) / 100];
}
/** The same place and the same direction: nothing on it has moved. */
const stays = (a, b) => Math.abs(a.x - b.x) < 0.006 && Math.abs(a.z - b.z) < 0.006 && Math.abs((a.y || 0) - (b.y || 0)) < 0.006 && !(((a.aimDir || 0) - (b.aimDir || 0)) % 360);
/** A strip or a string from the catalogue: it lies along something, and goes with it. */
const lies = (f) => !!FAMILIES[TYPES[f?.type]?.lm]?.line;
const tiny = (s) => (/^[A-ZÅÄÖ]{2}/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));
/** Stands, lies and over, for each ground: whole sentences, so that they can be translated. */
const GROUND = { "the floor": ["stands on the floor", "lies on the floor", "{h} over the floor", "on the floor"], "the ground": ["stands on the ground", "lies on the ground", "{h} over the ground", "on the ground"], "the deck": ["stands on the deck", "lies on the deck", "{h} over the deck", "on the deck"] };
const m2 = (v) => v.toLocaleString(globalThis.sgLoc || "en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false }) + " m";

const CSS = `.fmpanel{flex:1 1 100%;min-width:0;box-sizing:border-box;padding:2px 0 6px;color:var(--sg-text);font-size:var(--sg-fs)}
  .fmpanel[hidden],.fmtyp button[hidden],.fmpanel fieldset[hidden]{display:none}
  .fmpanel h3{font-size:var(--sg-fs);margin:2px 0 4px}
  .fmpanel h3:focus-visible{outline:3px solid var(--sg-aktiv);outline-offset:2px}
  .fmpanel p{margin:0 0 6px;color:var(--sg-text-2);line-height:1.4}
  .fmpanel fieldset{border:1px solid var(--sg-kant-svag);border-radius:var(--sg-r);margin:0 0 8px;padding:4px 8px 8px;min-width:0}
  .fmpanel legend{padding:0 4px;color:var(--sg-text-2)}
  .fmk{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0}
  .fmpanel button{min-height:44px;min-width:44px;padding:0 12px;font:inherit;color:var(--sg-text);cursor:pointer;border-radius:var(--sg-r);border:1px solid var(--sg-kant-yta);background:var(--sg-yta-rad)}
  .fmpanel button:disabled{opacity:.55;cursor:default}
  .fmpanel button.hu{background:var(--sg-aktiv);color:var(--sg-aktiv-text);border-color:var(--sg-aktiv)}
  .fmpanel button[aria-pressed="true"]{color:var(--sg-text);background:var(--sg-yta-rad);border:2px solid var(--sg-aktiv)}
  .fmpanel button:focus-visible,.fmpanel input:focus-visible,.fmpanel select:focus-visible{outline:3px solid var(--sg-aktiv);outline-offset:2px}
  .fmpanel label{max-width:100%;box-sizing:border-box;display:inline-flex;flex-direction:column;gap:4px;margin:0 8px 6px 0}
  .fmpanel .fllista label{display:flex;flex-direction:row;gap:10px;margin:0}
  .fmpanel label.rad{flex-direction:row;align-items:center;gap:8px;min-height:44px;padding:0 14px 0 8px;overflow:visible}
  .fmpanel input[type=number],.fmpanel input[type=text],.fmpanel input[type=url],.fmpanel select{min-height:44px;box-sizing:border-box;border-radius:var(--sg-r);background:var(--sg-kontroll);color:var(--sg-text);border:1px solid var(--sg-kant);font:inherit;padding:0 8px;color-scheme:var(--sg-schema)}
  .fmpanel input[type=number]{width:6.5em}
  .fmpanel input[type=text]{width:16em;max-width:100%}
  .fmpanel input[type=url]{width:22em;max-width:100%}
  .fmpanel input[type=color]{width:56px;height:44px;padding:2px;border-radius:var(--sg-r);border:1px solid var(--sg-kant);background:var(--sg-kontroll)}
  .fmpanel input[type=checkbox]{width:22px;height:22px;accent-color:var(--sg-aktiv)}
  .fmtyp .fmmin{width:52px;height:44px;box-sizing:border-box;padding:4px;border-radius:8px;background:#d6d5d1;vertical-align:middle;margin-right:6px;pointer-events:none}.fmtyp .fmmin g{filter:drop-shadow(0 0 1.5px #3a3833) drop-shadow(0 0 1px #3a3833)}   /* the same light plate in both themes, and a dark edge for what is white */
  .fmtyp{display:flex;flex-wrap:wrap;gap:6px}
  .fmplats{font-weight:600;color:var(--sg-text)}
  .fmlista{list-style:none;margin:0 0 6px;padding:0;display:grid;gap:4px}
  .fmlista li{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
  .fmkopp{display:inline-flex;align-items:center;gap:4px;font-weight:600;border:1px solid currentColor;border-radius:var(--sg-r);padding:1px 8px 1px 6px}
  .fmkopp svg{width:16px;height:16px;flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round}
  .fmpanel input.fmfil{display:none}
  ${SHELF_CSS}
  ${FURNISH_CSS}`;

const DUPLICATED = (u, haze) => `<button type="button" data-fm="duplicate" aria-keyshortcuts="Control+D"${haze}>Duplicate</button>
${u.fresh ? "" : `<button type="button" data-las="fm" data-id="${esc(u.id)}"${haze}>Lock position</button>`}`;
const TURN_ROW = (u) => `<label>Rotation (°)<input type="number" inputmode="numeric" step="1" data-f="aimDir" value="${u.aimDir}"></label>`;
export default {
  ...PLOT, ...WITH, ...LAMP, ...HANG, ...ROOF, ...WHAT,
  async start(ctx) {
    const k = this.k = ctx.card; this.admin = !!ctx.admin; k._fmActive = this; this.held = new WeakMap(); k._heldStorey = this.heldF = () => this.heldStorey();
    this.turnedOn = false; this.draft = null; this.base = null; this.ratio = null; this.concealed = []; this.saving = false; this.catalog = {};
    const after = k._fmAfter; k._fmAfter = null; this.wallAt = null;
    if (this.admin) {
      this.tangAc = new AbortController();
      this.buildRow(); this.furnish = new Furnish(this); this.catalogueDrag = new CatalogueDrag(this); if (!k._roofSeen) this.roofWatch();
      if (k.dataset.design === "2") Promise.all([import("./wall-view.js"), import("./rule-fields.js")]).then(([v, r]) => { if (this.stop_) return; this.vv = new v.WallView(this); this.rg = new r.Rules(this); if (this.wallAt) { this.vv.resume(this.wallAt); this.wallAt = null; } }).catch(console.error);

      k.shadowRoot.addEventListener("keydown", (e) => this.tangent(e), { signal: this.tangAc.signal });
      if (after && after.turnedOn) {
        try { await this.ready(); } catch (e) { return this.catalogError(e); }
        if (this.stop_) return;
        this.assign(true, true); if (after.wall) { if (this.vv) this.vv.resume(after.wall); else this.wallAt = after.wall; }
        this.notify([after.medd, this.roofNews()].filter(Boolean).join(" "));
        const f = after.focus === "image" ? this.furnish.bars.querySelector("button") : after.focus === "rad" ? this.button : null; if (f && !k.shadowRoot.activeElement) f.focus({ preventScroll: true });
      }
    }
    try {
      const K = await k._source(), of = K.follow ? K.follow(FM_KEY, async (v) => { await templates(v); if (!this.stop_) this.changedOutside(v); }) : null;
      if (this.stop_) { if (of) of(); } else this.ofFollow = of;
    } catch (e) { k._error("the objects (follow changes)", e); }
  },
  stop() {
    const k = this.k; this.stop_ = true; if (k._heldStorey === this.heldF) k._heldStorey = null;
    if (this.ofFollow) try { this.ofFollow(); } catch (e) {}
    if (this.tangAc) this.tangAc.abort();
    if (k._pressHook === this.hook) k._pressHook = null;
    clearTimeout(this.stm); this.cornerClose(); if (this.gh) { this.gh.stop(); this.gh = null; }
    this.catalogueDrag?.end();
    if (this.furnish) { if (!k._fmBuilding) this.furnish.leave(true); this.furnish.teardown(); } if (this.vv) this.vv.teardown();
    this.clearRatio();
    if (this.admin) k._ovTakeAway("items");
  },

  /* The floor of the thing in the hand: the one it stood on when it was picked up, also while it is dragged over the garden. A new thing follows the floor that is shown. */
  heldStorey() {
    const u = this.draft, k = this.k; if (!u || !u.type || !k._data) return null;
    if (u.fresh && !u.replaces && k._storey != null) return k._storey;
    if (!this.held.has(u)) { const r = roomAt(k._data.room, u.x, u.z, { y: u.y, hangs: aloft(u.type) }); if (!r) return null; this.held.set(u, r.storey || 0); }
    return this.held.get(u);
  },

  /* The catalogue is read the first time somebody edits or adds an object, not when the card starts. Own objects and blocks are checked against it, so they are read after it. */
  ready() {
    return this.readyP ||= (async () => {
      const k = this.k, [b, , s] = await Promise.all([k.dataset.design === "2" ? import("./furniture-group.js") : null, types(), import("./spot-group.js")]);
      try { this.catalog = normCatalog(await k._readOut(CAT_KEY)); } catch (e) { this.catalog = {}; }
      k._glbTidy = await import("./glb-view.js").then((g) => g.canTidy(k), () => false);
      if (b && !this.stop_) this.blk = new b.Block(this);
      if (!this.stop_) this.sr = new s.SpotGroup(this);
      this.isReady = true;
    })().catch((e) => { this.readyP = null; throw e; });
  },
  catalogError(e) { this.k._error("the furniture catalogue", e); this.notify("The furniture catalogue could not be read. Check the connection and try again."); },
  /* true = go on now; otherwise the same thing is done again when the catalogue is here. */
  whenReady(again) {
    if (this.isReady) return true;
    this.notify("Reading the furniture catalogue …");
    this.ready().then(() => { if (!this.stop_) { this.notify(""); again(); } }, (e) => { if (!this.stop_) this.catalogError(e); });
    return false;
  },
  instant() { if (this.furnish && (this.turnedOn || this.furnish.afterGa)) this.furnish.sync(); },


  layer() { return normLayer(this.k._fmStorage); },
  changedOutside(v) {
    if (this.saving || this.k._fmBuilding || JSON.stringify(normLayer(v)) === JSON.stringify(this.layer())) return;
    if (this.k._drawingNow) { this.outside = true; return; }   // the drawing tool is open: when it closes
    if (this.draft || this.base) { this.waiting = true; this.notify("The objects were changed on another screen. The house is rebuilt when you are done here."); return; }
    this.clearUndo(); this.rebuild("", this.turnedOn);
  },
  /** The drawing tool has closed. A drawing that was saved rebuilds the house itself, right away. */
  drawn() {
    if (!this.outside) return; this.outside = false; const example = !!this.k._data?.exampleHouse;
    setTimeout(() => { if (this.stop_ || this.k._fmBuilding || this.k._drawingNow) return; this.clearUndo(); this.rebuild(example ? "" : "The objects have been updated from another screen.", false); }, 0);
  },
  async write(others) {
    this.k._fmStorage = await this.k._others(FM_KEY, (v) => { others(v); });
  },
  async rebuild(medd, turnedOn) {
    const k = this.k; if (!k._cam) return;
    if (k._cctv && k._cctv.step) k._cctv.step(1);
    const f = k._viewBefore, view = { p: (f ? f.p : k._cam.position).clone(), t: (f ? f.t : k._controls.target).clone() };
    k._fmAfter = { turnedOn: !!turnedOn && this.admin, medd, focus: this.focusI, wall: this.vv && this.vv.keep() }; this.focusI = null;
    this.clearRatio();
    k._fmBuilding = true;
    try { await k._buildAbout(); } finally { k._fmBuilding = false; }
    if (k._fmUp && this.furnish) this.furnish.read(true);
    if (k._cam && k._controls) { k._cam.position.copy(view.p); k._controls.target.copy(view.t); k._controls.update(); k._drawNow(); }
  },


  buildRow() {
    const k = this.k;
    this.rad = k._ovRow("items");
    this.rad.innerHTML = `<style>${CSS}</style>${ICON}<span class="ovt"><b>Objects</b> – add furniture and items to match reality; move, rotate, copy, replace or hide the model's. Everyone sees them.</span>
      <div class="ovk"><button type="button" data-fm="fresh">Add object</button><button type="button" data-fm="nylampa">Add lamp</button><button type="button" data-fm="toggle" aria-pressed="false">Edit objects</button></div>
      <div class="fmpanel" hidden></div><p class="ovstatus" role="status" aria-live="polite"></p>`;
    this.button = this.rad.querySelector("[data-fm=toggle]"); this.panel = this.rad.querySelector(".fmpanel"); this.statusEl = this.rad.querySelector(".ovstatus");
    const o = { signal: this.tangAc.signal };
    this.rad.addEventListener("click", (e) => this.click(e), o);
    this.rad.addEventListener("input", (e) => this.others(e), o);
    this.rad.addEventListener("change", (e) => this.others(e, true), o);
    this.rad.addEventListener("keydown", (e) => { if (e.key === "Escape" && this.turnedOn) { e.stopPropagation(); e.preventDefault(); this.esc(); } }, o);
  },
  notify(t) { if (!this.statusEl) return; this.furnish.said(t); clearTimeout(this.stm); this.statusEl.textContent = t || ""; if (t) this.stm = setTimeout(() => { this.statusEl.textContent = ""; this.furnish.said(""); }, 12000); },
  assign(turnedOn, silent) {
    const asked = this.k._mode && this.k._mode.modeKey;   // whoever goes on to another tab while the catalogue loads does not want this any more
    if (turnedOn && !this.whenReady(() => { if (!this.k._mode || this.k._mode.modeKey === asked) this.assign(true, silent); })) return;
    if (turnedOn && this.k._mode) this.k._mode.opens("furnish");
    const k = this.k; this.turnedOn = turnedOn; k._highShown = turnedOn; k._highVision?.();   // while furnishing, what hangs on a lowered wall can be seen and tapped
    this.button.setAttribute("aria-pressed", String(turnedOn)); this.button.textContent = turnedOn ? "Done with objects" : "Edit objects";
    if (turnedOn) { k._pressHook = this.hook = (e) => { this.press(e); return true; }; if (k._selected) k._closePanel(false); this.furnish.listen(true); }
    else { if (k._pressHook === this.hook) k._pressHook = null; this.furnish.end(null, true); this.furnish.listen(false); this.draft = null; this.base = null; this.clearRatio(); this.furnish.leave(this.waiting); if (this.waiting) { this.waiting = false; this.rebuild("The objects have been updated from another screen.", false); } }
    this.draw();
    if (!silent) this.notify(turnedOn ? "Tap a piece of furniture in 3D to move, rotate or copy it. Esc exits." : "");
  },
  saveStart() {
    const a = this.k.shadowRoot.activeElement; this.focusI = this.furnish.iBarsFocus() ? "image" : a && this.rad.contains(a) ? "rad" : null;
    this.saving = true; this.draw();
  },
  saverError(e) { this.saving = false; this.draw(); return this.notify(say("Could not save ({a}). Nothing has been changed.", { a: why(e) })); },
  moveHtml() {
    return `<div class="fmk" role="group" aria-label="Move and rotate">
          <button type="button" data-fm="fl" data-v="1,0" aria-label="Move away from you">↑</button>
          <button type="button" data-fm="fl" data-v="-1,0" aria-label="Move closer to you">↓</button>
          <button type="button" data-fm="fl" data-v="0,-1" aria-label="Move left">←</button>
          <button type="button" data-fm="fl" data-v="0,1" aria-label="Move right">→</button>
          <button type="button" data-fm="vr" data-v="${TURN}" aria-label="${say("Rotate {n} degrees anticlockwise", { n: TURN })}">↺ ${TURN}°</button>
          <button type="button" data-fm="vr" data-v="-${TURN}" aria-label="${say("Rotate {n} degrees clockwise", { n: TURN })}">↻ ${TURN}°</button>
          <button type="button" data-fm="vr" data-v="90">Rotate 90°</button>
          <button type="button" data-fm="motvagg">To the nearest wall</button>
          <button type="button" data-valj="snap" aria-pressed="${this.furnish.snap}">Snap to walls when I drag</button>
        </div>`;
  },
  /* What a ground source heat pump has in the ground (fn/ground-heat.js): read when such a pump is opened. */
  groundLib() {
    const u = this.draft; if (this.gl || !u || u.type !== "groundSourceHeatPump") return this.gl;
    this.glP ||= import("./ground-heat.js").then((m) => { this.gl = m; if (!this.stop_ && this.draft) this.draw(); }).catch((e) => { this.glP = null; this.k._error("the heat from the ground", e); });
    return null;
  },
  busy() { if (this.saving) { this.notify("Saving … wait until it is done."); return true; } return false; },
  esc() {
    if (this.busy()) return;
    if (this.cornerEd && this.cornerEd._slingEsc()) return;
    if (this.draft || this.base) { this.cancel(); this.notify("Cancelled. Nothing has changed."); }
    else this.close();
  },
  close() {
    const a = this.k.shadowRoot.activeElement, image = a === this.k._canvas || this.furnish.iBarsFocus();
    this.assign(false); (image ? this.k._canvas : this.button).focus({ preventScroll: true });
  },
  cancel() { this.draft = null; this.base = null; this.clearRatio(); this.draw(true); if (this.waiting) { this.waiting = false; this.clearUndo(); this.rebuild("The objects have been updated from another screen.", this.turnedOn); } },


  press(e) {
    const k = this.k;
    if (k._pressHook !== this.hook || this.busy() || this.cornerEd) return;
    if (this.gl && this.gl.press(this, e)) return;
    let tr = k._pickUp(e);
    if (this.draft) {
      if (!this.draft.type) return this.notify("Choose what it is first.");
      if ((e.shiftKey || e.ctrlKey || e.metaKey || this.withOn) && !this.last()) return this.withPress(e);
      if (!this.draft.fresh) {
        if (this.furnish.hits(e, true)) return;
        if (this.modified()) return this.notify(say("Save or cancel {a} first.", { a: this.draft.nameLabel }));
        const waiting = this.waiting; this.cancel(); if (waiting) return;
        if (!tr || /^(golv_|mark|ground_plot|dack_(?!.*mobel))/.test(tr.object.name || "")) return this.notify("Nothing selected.");
        return this.press(e);
      }

      const gy = this.floorUnder(this.draft), pt = k._ray && k._ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -gy), new THREE.Vector3());
      const q = (this.roofType(TYPES[this.draft.type]) && k._ray && this.roofRay(k._ray.ray)) || (pt && Math.hypot(pt.x - this.draft.x, pt.z - this.draft.z) < 60 ? pt : tr && tr.point);
      if (!q) return this.notify("Tap the floor where the object should stand.");
      this.draft.x = q.x; this.draft.z = q.z; this.land(true); this.showRatio(); this.draw();
      return this.notify(this.placeText());
    }
    if (tr && LAMP_ITEM.test(tr.object.name || "")) {
      const d = k._data, next = k._ray.intersectObjects(k._pickGoal.filter((m) => m.visible && m.parent && m.parent.visible !== false), false).find((x) => !LAMP_ITEM.test(x.object.name || "") && !(d.hooks && d.hooks.lampObject && x.object.name in d.hooks.lampObject && !FM_ID.test(x.object.name)));
      if (next) tr = next;
    }
    if (tr && this.layer()[tr.object.name]?.type === "greenhouse") tr = this.throughGlass(tr);
    const ln = !(tr && FM_ID.test(tr.object.name || "")) && this.lampNear(e); if (ln) return this.openUp(ln);
    if (this.vv && this.vv.press(tr)) return;
    if (!tr) return this.notify("No furniture there. Tap a piece of furniture, or Add object.");
    if (!k._displayMode && tr.object.parent === k._roof && !FM_ID.test(tr.object.name || "")) return this.notify("The roof is in the way. Choose Indoors and tap the furniture again.");
    const nm = tr.object.name || "";
    if (/^trad_\d+_/.test(nm)) return this.notify("The tree belongs to the plants. Close Furnish, turn on the layer Plants – names and info and choose Move plants.");
    if (FM_ID.test(nm) && this.layer()[nm]) {
      const furniture = isRug(this.layer()[nm].type) ? this.furnitureOnRug(tr) : null;
      if (!furniture || FM_ID.test(furniture)) return this.openUp(furniture || nm);
      return this.chooseBase(furniture);
    }
    const n0 = k._isItems(nm) ? nm : k._itemsAtPoint(tr.point);
    if (n0 && FM_ID.test(n0) && this.layer()[n0]) return this.openUp(n0);
    const n = n0 && furnitureOf(k._data, n0);
    if (n && /matta/.test(n)) { const turnedOn = this.furnitureOnRug(tr); if (turnedOn && turnedOn !== n) return FM_ID.test(turnedOn) ? this.openUp(turnedOn) : this.chooseBase(turnedOn); }
    this.chooseBase(n);
  },

  furnitureOnRug(tr) {
    const k = this.k, d = k._data, layer = this.layer();
    if (!this.furnitureB || this.furnitureB.d !== d) {
      const l = new Map();
      for (const [n, b] of k._objBox()) {
        const f = FM_ID.test(n) ? layer[n] : null;
        if (f ? isRug(f.type) || fromCeiling(TYPES[f.type]) : !k._isItems(n) || !canBeMoved(d, n)) continue;
        const s = f ? n : furnitureOf(d, n); if (!f && /matta/.test(s)) continue;
        (l.get(s) || l.set(s, new THREE.Box3()).get(s)).union(b);
      }
      this.furnitureB = { d, l };
    }
    const p = new THREE.Vector3(); let bestOf = null, ba = Infinity;
    for (const [n, b] of this.furnitureB.l) {
      if (b.min.y > tr.point.y + 0.3 || b.max.y < tr.point.y + 0.03 || b.max.x - b.min.x > 5 || b.max.z - b.min.z > 5) continue;
      if (!b.containsPoint(tr.point) && !k._ray.ray.intersectBox(b, p)) continue;
      if (!b.containsPoint(tr.point) && p.distanceTo(k._cam.position) > tr.distance) continue;
      const a = b.distanceToPoint(tr.point) * 100 + (b.max.x - b.min.x) * (b.max.z - b.min.z);
      if (a < ba) { ba = a; bestOf = n; }
    }
    return bestOf;
  },
  chooseBase(n) {
    const k = this.k;
    if (!n || !canBeMoved(k._data, n)) return this.notify("That cannot be changed here. Walls, doors, windows and lights have their own tools – tap a piece of furniture or an item on the plot.");
    if ((k._data.planItems || {})[family(k._data, n)[0]]?.second && canBeHidden(k._data, n)) return this.swapOut(n);   // the house's own thing with two places: both are changed in the same panel
    this.modelRefDraft(n);
  },
  sensorOn(n) {
    const k = this.k, fam = new Set(family(k._data, n)), tiedOnes = Object.entries(k._entConn || {}).filter(([, o]) => fam.has(o)).map(([e]) => e);
    if (!tiedOnes.length) return false;
    this.notify(say("A sensor sits on {a} ({b}). Detach it first (tap the sensor → Detach from …), otherwise it loses its place. Moving is fine – the sensor follows.", { a: tiny(k._itemsName(n)), b: tiedOnes.slice(0, 3).join(", ") }));
    return true;
  },


  place(g) {
    const f = settle(this.k._data, this.layer()[g]), m = furnitureMeasure(this.k._data, g);
    return f && !f.hidden && !FM_ID.test(g) && "aimDir" in f ? { x: f.x, z: f.z, y: f.y, aimDir: f.aimDir } : m ? { x: m.x, z: m.z, y: m.y, aimDir: 0 } : null;
  },
  modelRefDraft(g, o = {}) {
    const k = this.k, m0 = furnitureMeasure(k._data, g);
    if (!m0) return this.notify(o.copyOf && !o.fresh ? "The furniture the copy was made from no longer exists in the model. Remove the copy under Added items." : "The furniture was not found in the model.");
    if (!this.turnedOn) this.assign(true, true);
    this.clearRatio(); this.base = null;
    const p = o.copyOf ? { x: m0.x, z: m0.z, y: m0.y, aimDir: 0 } : this.place(g), floor0 = surfaceUnder(k, m0.x, m0.z, { floor: true, deck: true, y: m0.y, without: family(k._data, g).flatMap((n) => k._meshPerName[n] || []) });
    this.draft = { id: o.id || g, fresh: !!o.fresh, type: "modelRef", modelRef: g, copyOf: !!o.copyOf, nameLabel: o.nameLabel || k._itemsName(g),
      x: o.x != null ? o.x : p.x, z: o.z != null ? o.z : p.z, y: o.y ?? o.up ?? p.y, aimDir: o.aimDir != null ? o.aimDir : p.aimDir,
      m: [m0.b, m0.d, m0.h].map((v) => Math.max(1, Math.round(v * 100))), m0, height: Math.max(-0.15, m0.y - (floor0 ? floor0.y : 0)) };
    const u = this.draft; this.heldStorey();
    if (o.copyOf && o.y == null) this.land(true); else this.assignUnderlay(u);
    this.startMode = { x: u.x, z: u.z, y: u.y, aimDir: u.aimDir, nameLabel: u.nameLabel };

    this.concealedMod = o.copyOf ? (k._meshPerName[u.id] || []) : [...family(k._data, g).flatMap((n) => k._meshPerName[n] || []), ...k._armNetwork(g)];
    for (const x of this.concealedMod) x.visible = false;
    if (!o.copyOf && k._mobHide) { k._mobHide(g, true); this.concealedG = g; }
    this.showRatio(); k._collisionStart(); this.furnish.begin(); this.draw(true);
    this.notify(`${say(u.copyOf && u.fresh ? "{a} selected (copy)." : "{a} selected.", { a: u.nameLabel })} ${this.placeText()}`);
  },
  modelRefRatio(u) {
    const k = this.k, d = k._data, T = mover(u.m0, { x: 0, z: 0, y: 0, aimDir: 0 }), g = new THREE.Group(), mat = new Map();
    g.name = "fm_forhand"; g.userData.id = u.id;
    for (const n of family(d, u.modelRef)) {
      const o = orgObject(d, n); if (!o) continue;
      for (const part of o.d || []) {
        const p = new Float32Array(part.p.length);
        for (let i = 0; i < p.length; i += 3) { const q = T(part.p[i], part.p[i + 1], part.p[i + 2]); p[i] = q[0] / 100; p[i + 1] = q[1] / 100; p[i + 2] = q[2] / 100; }
        const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(p, 3)); geo.setIndex(part.i);
        const ng = geo.toNonIndexed(); geo.dispose(); ng.computeVertexNormals();
        if (!mat.has(part.m)) { const e = (d.material && d.material[part.m]) || {}; mat.set(part.m, new THREE.MeshLambertMaterial(Object.assign({ color: e.c || "#9aa0a6", side: THREE.DoubleSide }, e.o != null ? { transparent: true, opacity: e.o } : {}))); }
        g.add(new THREE.Mesh(ng, mat.get(part.m)));
      }
    }
    return g;
  },

  /** size: only for a thing from the catalogue, its width, depth and height in metres. Of what is on it, the strings from Home Assistant go with it. */
  async followWith(g, from, to, already = new Set(), size = null) {
    let ticked = new Set(); const fresh = (n) => !already.has(n) && !!already.add(n) && !!ticked.add(n);
    const k = this.k, own = FM_ID.test(g), m0 = own ? size : furnitureMeasure(k._data, g), out = { count: 0, error: [] }; if (!m0 || !from || !to) return out;
    if (k._slingCarry && !stays(from, to)) try { out.count += await k._slingCarry(m0, from, to, fresh); } catch (e) { out.error.push("the light strings"); k._error("the furniture's light strings", e); }
    if (own) return out;

    const P = (x, z) => followPoint(from, to, m0.b, m0.d, x, z), above = (y) => y >= from.y + 0.05 && y <= from.y + m0.h + 0.3, custom = new Set(family(k._data, g));
    const height = (mapData, id) => { const m = mapData && mapData.get && mapData.get(id); return m ? above(m.position.y) : true; };
    const NAME = { sg_lampor_pos: "the lights", sg_enheter_pos: "the symbols", sg_zigbee_pos: "the Zigbee devices", sg_nat_pos: "the network devices" };
    const write = async (keyName, others) => { try { let n = 0; ticked = new Set(); await k._others(keyName, (v) => { for (const x of ticked) already.delete(x); ticked.clear(); n = others(v); return n ? null : { write: null }; }); out.count += n || 0; } catch (e) { out.error.push(NAME[keyName] || keyName); k._error("the furniture's items (" + keyName + ")", e); } };
    if (k._lampM) {
      const freshOnes = {}, gone = [];
      for (const [ent, L] of k._lampM) {
        if ((L.outdoor && !(L.simple && !L.spot && readPos((k._lampPos || {})[ent]))) || !L.meshes || !L.meshes[0]) continue;
        const p = L.meshes[0].position, x = L.c0.x + p.x, z = L.c0.z + p.z, q = P(x, z);
        if (q && above(L.c0.y + p.y)) freshOnes[ent] = { q, L };
      }
      await write("sg_lampor_pos", (v) => {
        let n = 0; gone.length = 0;
        for (const [ent, { q, L }] of Object.entries(freshOnes)) {
          const gml = readPos(v[ent]);
          if ((!gml && (L.outdoor || custom.has(L.nameLabel) || (L.fm && lies(L.item)))) || !fresh("lamp:" + ent)) continue;
          v[ent] = writePos(Object.assign(gml || { modeKey: L.modeKey, h: L.h, turnedOn: L.turnedOn }, { x: q[0], z: q[1] })); n++; gone.push(ent);
        }
        return n;
      });
      if (k._slingTurn && gone.length) try { await k._slingTurn(gone, (to.aimDir || 0) - (from.aimDir || 0)); } catch (e) { out.error.push("the lights"); k._error("the direction of the strips", e); }
    }
    await write("sg_enheter_pos", (v) => { let n = 0; for (const [id, p] of Object.entries(v)) if (Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]) && height(k._entMesh, id)) { const q = P(p[0], p[1]); if (q && fresh("ent:" + id)) { p[0] = q[0]; p[1] = q[1]; n++; } } return n; });
    if (k._data.zigbee && k._zbToM) await write("sg_zigbee_pos", (v) => {
      let n = 0;
      for (const [id, p] of Object.entries(v)) if (Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]) && height(k._zbMesh, id)) { const [x, z] = k._zbToM(p), q = P(x, z); if (q && fresh("zb:" + id)) { v[id] = [...k._zbToPct(q[0], q[1]), ...p.slice(2)]; n++; } }
      return n;
    });
    await write("sg_nat_pos", (v) => {
      let n = 0;
      for (const [id, p] of Object.entries(v)) if (id !== "_manual" && Array.isArray(p) && p.length >= 3 && p.every(Number.isFinite) && above(p[1])) { const q = P(p[0], p[2]); if (q && fresh("nat:" + id)) { p[0] = q[0]; p[1] = Math.round((p[1] + to.y - from.y) * 100) / 100; p[2] = q[1]; n++; } }
      return n;
    });
    return out;
  },

  /** Adds to M, which holds what is saved together: the things from the catalogue that are moved, so that the strings on them go along, and the strips and strings from the catalogue that lie on anything that is moved. moved: the thing in the draft, { id, was, now } or { g, from, to }. */
  takeAlong(M, moved) {
    const d = this.k._data, L = this.layer(), at = (f) => { const s = settle(d, f); return { x: s.x, z: s.z, y: s.y || 0, aimDir: s.aimDir || 0 }; };
    const size = (f) => (Array.isArray(f.m) ? { b: f.m[0] / 100, d: f.m[1] / 100, h: f.m[2] / 100 } : f.copyOf ? furnitureMeasure(d, f.copyOf) : null), goes = [];
    for (const { id, was, now } of [...(moved.id ? [moved] : []), ...Object.keys(M.poster).filter((id) => FM_ID.test(id)).map((id) => ({ id, was: M.before[id], now: M.poster[id] }))]) {
      if (!was || !now || was.hidden || TYPES[was.type]?.lm) continue;
      const m = size(was); if (m && !stays(at(was), at(now))) goes.push({ g: id, from: at(was), to: at(now), size: m });
    }
    const all = [...(moved.g ? [moved] : []), ...M.follow, ...goes].filter((q) => q.from && q.to && !stays(q.from, q.to)).map((q) => ({ ...q, size: q.size || furnitureMeasure(d, q.g) })).filter((q) => q.size);
    M.follow.push(...goes);
    this.k._lfL?.itemsGo(this.k, M, L, [...(moved.id ? [moved] : []), ...Object.keys(M.poster).map((id) => ({ id, now: M.poster[id] }))], moved.id);
    if (all.length) for (const [id, f] of Object.entries(L)) {
      if (!FM_ID.test(id) || !lies(f) || f.hidden || id === moved.id || id in M.poster) continue;
      const p = at(f), form = { d: [cornerWorld({ ...f, ...p })], cc: 0.1, s: 0 }, q = all.find((x) => carried(form, x.size, x.from, x.to)); if (!q) continue;
      const [x, z] = followPoint(q.from, q.to, Infinity, Infinity, f.x, f.z), next = { ...JSON.parse(JSON.stringify(f)), x, z, y: Math.round((f.y + q.to.y - q.from.y) * 1000) / 1000, aimDir: ((((f.aimDir || 0) + (q.to.aimDir || 0) - (q.from.aimDir || 0)) % 360) + 360) % 360 };
      if (Number.isFinite(f.height) && next.y !== f.y) next.height = Math.max(0, Math.round((next.y - this.floorUnder({ ...next, id })) * 100));
      if (validItems(id, next) === true) { M.before[id] = JSON.parse(JSON.stringify(f)); M.poster[id] = next; }
    }
    return M;
  },

  async toTheModel0(g, f) {
    const m0 = g && furnitureMeasure(this.k._data, g);
    if (!f || f.hidden || FM_ID.test(g) || !("aimDir" in f) || !m0) return null;
    const from = { x: f.x, z: f.z, y: settle(this.k._data, f).y, aimDir: f.aimDir }, to = { x: m0.x, z: m0.z, y: m0.y, aimDir: 0 }, r = await this.followWith(g, from, to);
    return { follow: { g, from, to }, error: r.error };
  },
  clearUndo() {
    if (this.k._undoClear) this.k._undoClear((a) => !(a.before && a.before.restore));
  },

  undoBars(text, poster, follow = []) {
    const k = this.k; if (!k._undoNote) return;

    k._undoNote("fm", Object.keys(poster)[0], this.undoEntry(text, poster, follow));
  },
  undoEntry(text, poster, follow) {
    const k = this.k;
    return { text, restore: (about) => { const m = k._fmActive; return m && !m.stop_ ? m.undoRun(text, poster, follow, about) : false; } };
  },
  async undoRun(text, poster, follow, about) {
    if (this.busy() || this.k._fmBuilding) return false;
    if (this.draft) { this.notify("Save or cancel what you are holding first, then Undo."); return false; }
    this.saveStart(); this.notify(about ? "Redo …" : "Undoing …");
    const error = [], now = {};
    try {
      await this.write((v) => { for (const [id, p] of Object.entries(poster)) { now[id] = v[id] == null ? null : JSON.parse(JSON.stringify(v[id])); if (p == null) delete v[id]; else v[id] = p; } });
      const already = new Set(); for (const f of follow) error.push(...(await this.followWith(f.g, f.to, f.from, already, f.size)).error);
    } catch (e) { this.saving = false; this.draw(); this.notify(say(about ? "Could not redo ({a})." : "Could not undo ({a}).", { a: why(e) })); return false; }
    this.saving = false; this.draft = null; this.concealedOwnOne = null;
    await this.rebuild(say(about ? "Redone: {a}." : "Undone: {a}.", { a: text.charAt(0).toLowerCase() + text.slice(1) }) + this.errorText(error), this.turnedOn);
    return this.undoEntry(text, now, follow.map((f) => ({ ...f, from: f.to, to: f.from })));
  },
  errorText(error) { return error.length ? " " + say("Could not move with it: {a}. Move by hand.", { a: [...new Set(error)].map((x) => say(x)).join(", ") }) : ""; },
  async saveModelRef() {
    const u = this.draft, k = this.k, layer = this.layer(), g = u.modelRef, r2 = (v) => Math.round(v * 100) / 100;
    const nameLabel = String(u.nameLabel || "").trim().slice(0, 60);
    if (u.copyOf && !nameLabel) { this.notify("Give the copy a name."); const f = this.panel.querySelector("[data-f=nameLabel]"); if (f) f.focus(); return; }
    const to = { x: r2(u.x), z: r2(u.z), y: Math.round(u.y * 1000) / 1000, aimDir: ((Math.round(u.aimDir) % 360) + 360) % 360 };
    const id = u.copyOf ? u.id : g, before = layer[id] ? JSON.parse(JSON.stringify(layer[id])) : null;
    let entry = u.copyOf ? Object.assign({ copyOf: g, nameLabel }, to) : Object.assign({}, to);
    const m0 = u.m0, likeTheModel = !u.copyOf && Math.abs(to.x - m0.x) < 0.006 && Math.abs(to.z - m0.z) < 0.006 && Math.abs(to.y - m0.y) < 0.006 && to.aimDir === 0;
    if (likeTheModel) entry = null;
    const ok = entry ? validItems(id, entry) : true;
    if (ok !== true) return this.notify(say("Cannot save: {a}. Correct and try again.", { a: say(ok) }));
    const from = u.copyOf ? null : this.place(g), M = this.withEntries(), already = new Set(); if (M.error) return this.notify(say("Cannot save. {a}.", { a: say(M.error) }));
    this.takeAlong(M, u.copyOf ? { id, was: before, now: entry } : { g, from, to });
    this.saveStart(); this.notify("Saving and rebuilding the house …");
    let followed = 0, error = [];
    try {
      await this.write((v) => { if (entry) v[id] = entry; else delete v[id]; this.withWrite(v, M); });
      if (!u.copyOf) ({ count: followed, error } = await this.followWith(g, from, to, already));
      for (const f of M.follow) { const r = await this.followWith(f.g, f.from, f.to, already, f.size); followed += r.count; error.push(...r.error); }
    } catch (e) { return this.saverError(e); }
    this.restore();
    this.withDone(); const text0 = u.copyOf ? (u.fresh ? say("Added a copy of {a}", { a: tiny(k._itemsName(g)) }) : say("Changed the copy {a}", { a: nameLabel })) : say(entry ? "Moved {a}" : "Reset {a}", { a: tiny(u.nameLabel) });
    const text = text0 + this.withText(M); this.undoBars(text, { [id]: before, ...M.before }, [...(u.copyOf ? [] : [{ g, from, to }]), ...M.follow]);
    const including = (followed ? " " + say(followed === 1 ? "One item on the furniture came along." : "{n} items on the furniture came along.", { n: followed }) : "") + this.errorText(error);
    await this.rebuild(say(u.copyOf ? (u.fresh ? "{a} added – shown on all screens." : "{a} saved – shown on all screens.") : entry ? "{a} moved – shown on all screens." : "{a} is back as in the model – shown on all screens.", { a: u.copyOf ? nameLabel : u.nameLabel }) + including, true);
  },
  restore() {
    const u = this.draft; if (!u || u.type !== "modelRef" || u.copyOf || this.busy() || this.withStop()) return;
    Object.assign(u, { x: u.m0.x, z: u.m0.z, y: u.m0.y, aimDir: 0 });
    this.saveModelRef();
  },
  chooseList() {
    const k = this.k, d = k._data; if (!d || !d.furnishings) return "";
    const room = new Map();
    for (const g of Object.keys(d.furnishings)) {
      if (!canBeMoved(d, g)) continue;
      const m = furnitureMeasure(d, g), p = this.place(g); if (!m || !p) continue;
      const r = k._roomAt(p.x, p.z, p.y), keyName = r ? r.nameLabel || r.id : "Outdoors and other";
      (room.get(keyName) || room.set(keyName, []).get(keyName)).push([g, k._itemsName(g)]);
    }
    if (!room.size) return "";
    const groups = [...room.entries()].sort((a, b) => byName(a[0], b[0]))
      .map(([r, l]) => `<optgroup label="${esc(r)}">${l.sort((a, b) => byName(a[1], b[1])).map(([g, n]) => `<option value="${esc(g)}">${esc(n)}</option>`).join("")}</optgroup>`).join("");
    return `<div class="fmk"><label>Furniture to move, rotate or copy<select data-f="choose">${groups}</select></label><button type="button" data-fm="valjlista" style="align-self:flex-end">Select</button></div>`;
  },

  copy() {
    const u = this.draft, k = this.k; if (!u || !u.type || this.busy()) return this.notify("Select a piece of furniture first (tap it), then Copy.");
    if (u.type === "modelRef") this.clipboard = { id: u.id, modelRef: u.modelRef, nameLabel: u.copyOf ? u.nameLabel : k._itemsName(u.modelRef), x: u.x, z: u.z, y: u.y, aimDir: u.aimDir, b: u.m[0] / 100, d: u.m[1] / 100 };
    else this.clipboard = { id: u.id, type: u.type, nameLabel: u.nameLabel, m: u.m.slice(), f: u.f.slice(), aimDir: u.aimDir || 0, link: u.link || "", glb: u.glb, lampItem: { ...(u.season ? { season: u.season } : {}), ...this.lampField(u, true), ...(hangs(TYPES[u.type]) || this.raised(u) ? { height: u.height } : {}) }, x: u.x, z: u.z, y: u.y, b: u.m[0] / 100, d: u.m[1] / 100 };
    this.draw(); this.notify(say("{a} copied. Tap Paste (Ctrl+V) – in this room or another.", { a: this.clipboard.nameLabel }));
  },
  duplicate() {
    if (!this.draft || !this.draft.type) return this.notify("Select a piece of furniture first.");
    if ((this.including || []).length && this.blk) return this.blk.copy();
    if (this.withStop()) return;
    if (this.modified()) return this.notify("Save or cancel what you are holding first, then Duplicate.");
    const f = this.clipboard; this.copy(); this.paste(); this.clipboard = f; this.furnish.drawBars();
  },
  modified() {
    const u = this.draft; if (!u) return false; if (u.fresh || this.sr?.changed()) return true;
    if (u.type === "modelRef") { const s = this.startMode; return !s || Math.abs(s.x - u.x) > 0.004 || Math.abs(s.z - u.z) > 0.004 || Math.abs(s.y - u.y) > 0.004 || s.aimDir !== u.aimDir || s.nameLabel !== u.nameLabel; }
    const f = this.layer()[u.id], p = bothPlaces(u); if (f && (JSON.stringify(f.second) !== JSON.stringify(p.second) || (u.atSecond && ["x", "z", "aimDir"].some((n) => (f[n] || 0) !== (p[n] || 0)) || (u.atSecond && Math.abs(settle(this.k._data, f).y - p.y) > 0.0005)))) return true;
    return !f || (u.atSecond ? ["nameLabel", "link", "glb"] : ["x", "z", "aimDir", "nameLabel", "link", "glb"]).some((n) => (f[n] || "") !== (u[n] || "")) || f.open !== u.open || !!u.seasonAll || JSON.stringify(f.season) !== JSON.stringify(u.season) || !f.pot !== !u.pot || JSON.stringify(f.ground) !== JSON.stringify(u.ground) || JSON.stringify(f.m) !== JSON.stringify(u.m) || JSON.stringify(f.f) !== JSON.stringify(u.f) || JSON.stringify(this.lampField(f)) !== JSON.stringify(this.lampField(u)) || (hangs(TYPES[u.type]) && Math.abs(f.y - u.y) > 0.0005) || (canRaise(u, TYPES[u.type]) && Math.abs(u.startY - u.y) > 0.0005 && !u.atSecond);
  },
  paste() {
    const c = this.clipboard, k = this.k; if (!c || this.busy()) return this.notify("Nothing copied yet. Select a piece of furniture and press Copy.");
    if (this.draft && this.modified()) return this.notify("Save or cancel what you are holding first, then Paste.");

    const t = k._controls ? k._controls.target : null, inView = t && viewRoom(k), rooms = k._data.room, fromRoom = roomAt(rooms, c.x, c.z, { y: c.y, hangs: aloft(c.type) }), storey = fromRoom ? fromRoom.storey || 0 : undefined;
    let p = null;
    if (!inView || !fromRoom || inView === fromRoom) {
      const v = (c.aimDir * Math.PI) / 180, ax = [Math.cos(v), -Math.sin(v)], az = [Math.sin(v), Math.cos(v)];
      const ex = (Math.abs(ax[0]) * c.b + Math.abs(az[0]) * c.d) / 2, ez = (Math.abs(ax[1]) * c.b + Math.abs(az[1]) * c.d) / 2;
      const custom = new Set([c.id, ...(c.modelRef ? family(k._data, c.modelRef) : [])]), B = k._objBox();
      const collision = (x, z) => {
        let a = 0;
        for (const [n, b] of B) {
          if (custom.has(n) || !(/^(mobel_|fm_|dack_altan_mobel_)/.test(n) || k._plotItem(n)) || /matta|golvskydd|utekok_golv/.test(n) || b.max.y - b.min.y < 0.03) continue;
          if (storey !== undefined && c.y != null && (b.min.y > c.y + 2 || b.max.y < c.y - 0.3) && rooms.some((r) => r.storey)) continue;   // on another floor
          const ox = Math.min(x + ex, b.max.x) - Math.max(x - ex, b.min.x), oz = Math.min(z + ez, b.max.z) - Math.max(z - ez, b.min.z);
          if (ox > 0 && oz > 0) a += ox * oz;
        }
        return a;
      };
      let ba = Infinity;
      for (const f of [1, 2]) for (const [r, l] of [[ax, c.b], [az, c.d]]) for (const s of [1, -1]) {
        const x = c.x + r[0] * s * (l + 0.1) * f, z = c.z + r[1] * s * (l + 0.1) * f;
        if (fromRoom && roomAt(rooms, x, z, { storey }) !== fromRoom) continue;
        const a = collision(x, z) + (f - 1) * 0.01;
        if (a < ba - 1e-4) { ba = a; p = { x, z }; }
      }
      if (!p) p = { x: c.x + 0.3, z: c.z + 0.3 };
      if (storey) p.y = c.y;
    } else p = this.startPlace();
    this.cancel(true);
    if (c.modelRef) this.modelRefDraft(c.modelRef, { id: newItemId(), fresh: true, copyOf: true, nameLabel: c.nameLabel, x: p.x, z: p.z, up: p.y, aimDir: c.aimDir });
    else { this.fresh({ ...c.lampItem, type: c.type, nameLabel: c.nameLabel, m: c.m.slice(), f: c.f.slice(), aimDir: c.aimDir, link: c.link, glb: c.glb, x: p.x, z: p.z, y: p.y || 0 }); }
    this.notify(`${say("The copy of {a} is selected – drag it to where it should stand, or tap where it should stand. Then tap Add.", { a: c.nameLabel })} ${this.placeText()}`);
  },
  tangent(e) {
    const k = this.k;
    if (!this.turnedOn || !(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || TEXT_FIELD.test(e.target.tagName || "") || e.target.isContentEditable || k._gaOn || k._pressHook !== this.hook) return;
    const t = e.key.toLowerCase();
    if (t === "c" && this.draft && this.draft.type) { e.preventDefault(); e.stopPropagation(); this.copy(); }
    else if (t === "d") { e.preventDefault(); e.stopPropagation(); if (!e.repeat) this.duplicate(); }
    else if (t === "v" && this.clipboard) { e.preventDefault(); e.stopPropagation(); this.paste(); }
  },


  restore() { this.saving = false; this.draft = null; this.concealedOwnOne = null; this.concealedMod = null; this.concealedG = null; },
  fresh(from) {
    if (this.busy()) return;
    if (!this.turnedOn) this.assign(true, true);
    this.clearRatio();
    const t = this.startPlace(); this.startedAt = looksIn(this.k) ? null : { x: t.x, z: t.z };   // nobody has chosen the room: the middle of the picture is only where it happens to be
    this.base = null;
    this.draft = Object.assign({ id: newItemId(), fresh: true, type: null, nameLabel: "", x: t.x, z: t.z, y: t.y || 0, aimDir: 0, m: null, f: null, link: "", iCatalog: false }, from || {});
    if (this.draft.type) this.chooseType(this.draft.type, true, true);
    this.draw(true);
    this.notify(this.draft.type ? this.placeText() : this.draft.lampItem ? "Search for the light's model." : "Choose what you want to add.");
  },
  startPlace() {
    const k = this.k, t = k._controls ? k._controls.target : { x: 10, z: 0 };
    const at = viewRoom(k), up = (r) => (r && r.storey ? { y: floorTop(k._data, r) } : {});   // upstairs it starts on that floor
    if (at) return { x: t.x, z: t.z, ...up(at) };
    let bestOf = null, ba = 3, room = null;
    for (const r of k._data.room || []) if (r.box && (k._storey == null || (r.storey || 0) === k._storey)) { const b = r.box, a = Math.hypot(Math.max(b[0] - t.x, 0, t.x - b[2]), Math.max(b[1] - t.z, 0, t.z - b[3])); if (a < ba) { ba = a; bestOf = b; room = r; } }
    return bestOf ? { x: (bestOf[0] + bestOf[2]) / 2, z: (bestOf[1] + bestOf[3]) / 2, ...up(room) } : { x: t.x, z: t.z };
  },
  chooseType(type, keep, copyOf) {
    const u = this.draft; if (u && !keep && !copyOf) type = firstSocket(this.k._hass, type, u); const t = TYPES[type]; if (!u || !t) return;
    const first = u.fresh && !u.replaces && !copyOf && !u.previousType && t.lm;
    const previous = u.type ? TYPES[u.type] : null, s = u.fresh && !u.replaces && !copyOf && this.startedAt, rooms = this.k._data.room || [];
    const better = s && s.x === u.x && s.z === u.z && betterRoom(type, rooms, roomAt(rooms, u.x, u.z, { y: u.y, hangs: aloft(u.type) }), (r) => useOfRoom(this.k, r));
    if (better) { const b = better.box; u.x = (b[0] + b[2]) / 2; u.z = (b[1] + b[3]) / 2; this.startedAt = { x: u.x, z: u.z }; }
    u.type = type; oneIfItMust(u);
    if (!keep || !u.m) u.m = u.fresh && !u.replaces && !copyOf ? sizeHere(this.k._hass, type, t.m) : t.m.slice();
    if (!keep || !u.f) u.f = t.f.slice();
    if (!u.nameLabel || (previous && [previous.nameLabel, say(previous.nameLabel)].includes(u.nameLabel)) || (!keep && this.lampAutoName(u))) u.nameLabel = say(t.nameLabel);   // the name is the home's own from now on, so it starts in its language
    if (this.roofFirst(u, t, !u.fresh || u.replaces || copyOf || u.previousType)) { /* it has a roof */ }
    else if (u.fresh && !u.replaces && (t.group === "Outdoor" || (t.outdoor && !copyOf)) && this.k._roomAt(u.x, u.z, u.y)) Object.assign(u, this.outdoorPlace(t.outdoor ? { ...u, m: [Math.min(u.m[0], 300), u.m[1], u.m[2]] } : u));
    this.lampType(u, t, keep); this.hangStart(u, t, previous || TYPES[u.previousType]);
    if (!u.replaces || !keep || t.lm) this.land(true);
    if (first) this.lampStart(u);
    this.showRatio(); this.furnish.begin();
  },
  fromCatalog(id) {
    const p = this.catalog[id]; if (!p) return;
    this.draft.type = null; this.draft.nameLabel = p.nameLabel; this.draft.m = p.m.slice(); this.draft.f = p.f.slice(); if (p.link) this.draft.link = p.link; if (p.glb) this.draft.glb = p.glb; Object.assign(this.draft, this.lampField(p, true));
    this.chooseType(p.type, true);
  },
  openUp(id) {
    const f = settle(this.k._data, this.layer()[id]); if (!f) return;
    if (f.copyOf) return this.modelRefDraft(f.copyOf, { id, fresh: false, copyOf: true, nameLabel: f.nameLabel, x: f.x, z: f.z, y: f.y, aimDir: f.aimDir });
    this.base = null; this.clearRatio();
    this.draft = Object.assign({ id, fresh: false, link: "" }, JSON.parse(JSON.stringify(f)), this.k._lfL?.itemPlace(this.k, id, f)); this.assignUnderlay(this.draft); this.lampFill(this.draft); this.hangFill(this.draft, TYPES[f.type]); this.roofFill(this.draft, TYPES[f.type]); this.raiseFill(this.draft, TYPES[f.type]); this.draft.startY = this.draft.y; takeUp(this.k, this.draft); if (this.draft.atSecond) this.assignUnderlay(this.draft);
    for (const m of this.k._meshPerName[id] || []) m.visible = false;
    this.concealedOwnOne = id; this.sr?.opened(id);
    this.showRatio(); this.k._collisionStart(); this.furnish.begin(); this.draw(true);
    this.notify(`${say("{a} selected.", { a: f.nameLabel })} ${this.placeText()}`);
  },
  famBox(n) {
    const b = new THREE.Box3();
    for (const x of family(this.k._data, n)) { const e = this.k._itemsBox(x); if (e) b.union(e); }
    return b.isEmpty() ? null : b;
  },
  swapOut(n) {
    if (this.sensorOn(n)) return;
    const k = this.k, b = this.famBox(n); if (!b) return;
    const s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), own = (k._data.planItems || {})[family(k._data, n)[0]], type = own && TYPES[own.type] ? own.type : guessType(n), cm = (v) => Math.max(1, Math.round(v * 100));
    if (own && type === own.type && family(k._data, n).length === 1) return this.fresh(takeUp(k, { replaces: n, ...JSON.parse(JSON.stringify(own)) }));   // the house's own thing: the same shape, size, colours and direction to go on from
    this.fresh({ replaces: n, type, nameLabel: k._itemsName(n), x: c.x, z: c.z, y: b.min.y, m: [cm(s.x), cm(s.z), cm(s.y)], f: TYPES[type].f.slice() });
  },

  /** The house's own thing taken as a thing of its own, only to be moved: what stands there is put away meanwhile, or it would be seen twice. */
  moveOwn(n) {
    this.swapOut(n); const u = this.draft; if (!u || u.replaces !== n) return;
    u.moves = true; this.concealedMod = family(this.k._data, n).flatMap((x) => this.k._meshPerName[x] || []); for (const m of this.concealedMod) m.visible = false;
    this.draw(true); this.k._drawNow();
  },
  land(moved) {
    const u = this.draft, k = this.k; if (!u || !u.type || !k._pickGoal) return;
    if ((u.replaces && !moved) || this.roofStays(u)) return;
    if (u.type === "modelRef") {
      const g = surfaceUnder(k, u.x, u.z, { floor: true, deck: true, without: u.copyOf ? k._meshPerName[u.id] || [] : family(k._data, u.modelRef).flatMap((n) => k._meshPerName[n] || []) });
      u.y = Math.round(((g ? g.y : k._floorY || 0) + u.height) * 1000) / 1000; u.turnedOn = null; this.assignUnderlay(u, g); return;
    }
    if (this.roofLand(u, TYPES[u.type])) return this.assignUnderlay(u);
    const { y, turnedOn, floor } = this.restAt(u, TYPES[u.type], this.raised(u));
    u.y = Math.round(y * 1000) / 1000; u.turnedOn = turnedOn; this.assignUnderlay(u, floor);
    if (POTTED.has(u.type)) { if (turnedOn && needsPot(u.type, (this.layer()[turnedOn] || (k._data.planItems || {})[trunk(turnedOn)] || {}).type)) u.pot = true; else delete u.pot; }
  },
  /** Where it ends up by itself in the point where it is, or at its own height above the floor when raised. */
  restAt(u, t, raised) {
    const k = this.k, without = [...(k._meshPerName[u.id] || []), ...(u.replaces ? family(k._data, u.replaces).flatMap((x) => k._meshPerName[x] || []) : [])];
    const floor = surfaceUnder(k, u.x, u.z, { floor: true, deck: true, without });
    let y = floor ? floor.y : (k._floorY != null ? k._floorY : 0), turnedOn = null;
    if (raised) return { y: y + u.height / 100, turnedOn, floor };
    if (t.modeKey === "surface" && !hangs(t)) {
      let from, r = null;
      for (let i = 0; i < 4; i++) {
        r = surfaceUnder(k, u.x, u.z, { without, from });
        if (!r || !u.replaces || trunk(r.turnedOn) !== u.replaces) break;
        from = r.y - 0.01; r = null;
      }
      if (r && r.y > y - 0.001) { y = r.y; turnedOn = /^(golv_|mark|ground_plot)/.test(r.turnedOn) ? null : r.turnedOn; }
    }
    if (t.modeKey === "height") y += (u.height || 0) / 100; else y += this.hangLift(u, t) + this.ceilLift(u, t);
    return { y, turnedOn, floor };
  },
  last() { const u = this.draft; return !!(u && u.type && !u.fresh && this.k._isLast("fm", u.id)); },
  canBeHidden(g) { return canBeHidden(this.k._data, g); },
  placeText() { const t = this.placeText0(); return t && t + this.k._collisionText(); },
  placeText0() { const u = this.draft, t = u && u.type && TYPES[u.type], on = t ? this.roofText(u, t) : ""; return u && (u.roof || u.lost) ? on : on + this.placeText1(); },
  placeText1() {
    const u = this.draft, k = this.k; if (!u || !u.type) return "";
    const room = k._roomAt(u.x, u.z), i = room ? say("In {a}", { a: room.nameLabel || room.id }) : say("Outside the rooms"), G = GROUND[this.underlay(u)], on = say(G[LIES.has(u.type) ? 1 : 0]), over = (h) => say(G[2], { h: m2(h) });
    if (u.type === "modelRef") return `${i}, ${u.height > (u.mark ? 0.2 : 0.1) ? over(u.height) : on}${u.aimDir ? `, ${say("rotated {n}°", { n: u.aimDir })}` : ""}.`;
    const t = TYPES[u.type];
    if (fromCeiling(t) || this.ceilHangs(u, t)) return `${i}, ${say("hangs from the ceiling")}.`;
    if (t.modeKey === "height") return room && Math.abs(u.height + u.m[2] - ceilOf(k._data, room) * 100) < 3 ? `${i}, ${say("mounted on the ceiling")}.` : `${i}, ${over(u.height / 100)}.`;
    if ((hangs(t) || this.raised(u, t)) && u.height >= 1) return `${i}, ${over(u.height / 100)}.`;
    if (u.turnedOn) return `${i}, ${say("is at {a}, {h} up", { a: tiny(k._itemsName(FM_ID.test(u.turnedOn) ? u.turnedOn : trunk(u.turnedOn))), h: m2(u.y - (this.floorUnder(u) || 0)) })}.`;
    if (isRug(u.type)) { const l = this.rugs(u); return `${i}, ${say(l && l.lift > 0 ? "on top of another rug" : G[3])}.`; }
    return `${i}, ${on}.`;
  },
  /** What is tapped through the glass of a greenhouse: the thing that stands in it, otherwise the greenhouse itself. */
  throughGlass(tr) {
    const k = this.k, g = tr.object.name, o = this.layer()[g], a = (o.aimDir || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    const next = k._ray.intersectObjects(k._pickGoal.filter((m) => m.visible && m.parent && m.parent.visible !== false), false).find((x) => x.object.name !== g); if (!next || !this.layer()[next.object.name]) return tr;
    const x = next.point.x - o.x, z = next.point.z - o.z; return Math.abs(x * c - z * s) <= o.m[0] / 200 && Math.abs(x * s + z * c) <= o.m[1] / 200 ? next : tr;
  },
  floorUnder(u) { const g = surfaceUnder(this.k, u.x, u.z, { floor: true, deck: true, y: u.y, without: this.k._meshPerName[u.id] || [] }); return g ? g.y : 0; },
  relocate(forward, right) {
    const u = this.draft, k = this.k; if (!u || !u.type || k._readStop("fm", u.id)) return;
    const f = k._finAimDir("forward"), s = k._finStep(); u.wound = null;
    u.x += (f.x * forward - f.z * right) * s; u.z += (f.z * forward + f.x * right) * s;
    this.land(true); this.showRatio(); this.draw(); this.furnish.iImage(); k._finShow("fm", u.id);
    this.notify(this.placeText());
  },
  turn(g) {
    const u = this.draft; if (!u || !u.type || this.k._readStop("fm", u.id)) return;
    this.sr?.turn(g); u.aimDir = ((Math.round(u.aimDir + g) % 360) + 360) % 360; if (u.roof) this.land(true); this.showRatio(); this.draw();
    if (this.roofLeans(u) && u.lean.a) return this.notify("It follows the slope of the roof.");
    this.notify(say("Rotated {n}°.", { n: u.aimDir }) + this.k._collisionText());
  },


  hose(o) { if (!o) return; if (this.k._scen) this.k._scen.remove(o); o.traverse((x) => { if (x.geometry) x.geometry.dispose(); if (x.material) x.material.dispose(); }); },
  clearRatio() {
    const k = this.k; if (this.vv) this.vv.drawSoon();
    this.hose(this.ratio); this.ratio = null; this.hose(this.mark); this.mark = null;
    this.rugs(null); this.withClear(); this.withOn = false;
    if (this.concealedOwnOne) { for (const m of k._meshPerName[this.concealedOwnOne] || []) m.visible = true; this.concealedOwnOne = null; }
    if (this.concealedMod) { for (const m of this.concealedMod) m.visible = true; this.concealedMod = null; }
    if (this.concealedG) { if (k._mobHide) k._mobHide(this.concealedG, false); this.concealedG = null; }
    k._drawNow && k._drawNow();
  },
  highlight(box) {
    const k = this.k;
    this.hose(this.mark); this.mark = null;
    if (!box || box.isEmpty()) return k._drawNow();
    this.mark = new THREE.Box3Helper(box.clone().expandByScalar(0.02), 0xefe4d0);
    this.mark.material.depthTest = false; this.mark.renderOrder = 999;
    k._scen.add(this.mark); k._drawNow();
  },
  buildRatio(u, rug, at = u) {
    const d = this.k._data, hand = at === u ? inHand(d, u) : {}, { o, material } = buildObject(u.id, asDrawn(d, u.id, hand.sunk ? { ...u, sunk: hand.sunk } : u), ceilingOver(d, at), rug), g = new THREE.Group();
    g.name = "fm_forhand";
    // a sink on its way somewhere else: its hole in the worktop is covered until it is put down and the worktop is drawn anew
    for (const q of hand.lids || []) for (const r of q.rings) { const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute([0, 1, 2, 0, 2, 3].flatMap((j) => [r[j][0], q.top, r[j][1]]), 3)); geo.computeVertexNormals(); const lid = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: d.material[q.m]?.c || "#808080", side: THREE.DoubleSide })); lid.userData.lid = true; g.add(lid); }
    for (const part of o.d) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(part.p.map((v) => v / 100), 3)); geo.setIndex(part.i);
      const ng = geo.toNonIndexed(); geo.dispose(); ng.computeVertexNormals();
      g.add(new THREE.Mesh(ng, new THREE.MeshLambertMaterial(Object.assign({ color: material[part.m].c, side: THREE.DoubleSide }, material[part.m].o ? { transparent: true, opacity: material[part.m].o } : {}, part.po ? { polygonOffset: true, polygonOffsetFactor: -part.po, polygonOffsetUnits: -2 * part.po } : {}))));
      if (part.r) g.children.at(-1).userData.r = part.r;
    }
    pose(this.k, u, g.children.filter((m) => !m.userData.lid));   // open, shut or half way as it is at home, and not every way at once
    return g;
  },
  showRatio() {
    const k = this.k, u = this.draft; if (!u || !u.type || !k._scen) return;
    if (this.vv) this.vv.drawSoon();
    const old = [this.mark];
    if (u.type === "modelRef") {
      if (!this.ratio || this.ratio.userData.id !== u.id) { old.push(this.ratio); this.ratio = this.modelRefRatio(u); k._scen.add(this.ratio); }
      this.ratio.position.set(u.x, u.y, u.z); this.ratio.rotation.y = ((u.aimDir || 0) * Math.PI) / 180; this.ratio.updateMatrixWorld(true);
    } else {
      old.push(this.ratio);
      const g = u.wound && this.woundRatio ? this.woundRatio(u) : this.buildRatio(onFloor(k._data, u), this.rugs(u));
      k._scen.add(g); this.ratio = g;
    }

    const q = this.furnish.measure(), m = new THREE.Group(), l = new THREE.Box3Helper(new THREE.Box3(new THREE.Vector3(-q.b / 2, 0, -q.d / 2), new THREE.Vector3(q.b / 2, q.h, q.d / 2)), 0xefe4d0);
    l.material.depthTest = false; l.renderOrder = 999; m.add(l); m.position.set(q.x, q.y1, q.z); m.rotation.y = (q.aimDir * Math.PI) / 180;
    if (u.corner || this.cornerEd) { this.hose(l); m.clear(); m.position.set(0, 0, 0); m.rotation.y = 0; m.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(cornerWorld(u).map((p) => new THREE.Vector3(p[0], p[1] + u.m[2] / 200, p[2]))), l.material.clone())); m.children[0].renderOrder = 999; }
    m.visible = !u.wound; k._scen.add(m); this.mark = m; this.withShow();
    for (const x of old) this.hose(x);
    k._drawNow();
  },

  onFloors(layer) { return Object.fromEntries(Object.entries(layer).map(([id, f]) => [id, onFloor(this.k._data, f)])); },
  rugs(u) {
    const k = this.k, layer = this.layer(), d = k._data; if (!d || !k._meshPerName) return null;
    if (!Object.values(layer).some((f) => isRug(f.type)) && !(u && isRug(u.type))) return null;
    if (!this.measureB || this.measureB.d !== d) { const fixedOnes = fixedOnesRugs(d.object); this.measureB = { d, fixedOnes, base: measureLayer(this.onFloors(layer), fixedOnes) }; }
    const { fixedOnes, base } = this.measureB, alla = Object.assign({}, layer); if (u) alla[u.id] = u;
    const fresh = u ? measureLayer(this.onFloors(alla), fixedOnes) : base;
    for (const id in base) if (fresh[id] && !(u && id === u.id)) (k._meshPerName[id] || []).forEach((m, i) => {
      m.position.y = fresh[id].lift - base[id].lift; const po = fresh[id].level + i; m.material.polygonOffsetFactor = -po; m.material.polygonOffsetUnits = -2 * po;
    });
    return (u && fresh[u.id]) || null;
  },


  async save() {
    const u = this.draft; if (!u || !u.type || this.busy()) return;
    if (u.type === "modelRef") return this.saveModelRef();
    if (u.wound) return this.plantLamp().then((m) => m.saveWound(this));
    const nameLabel = String(u.nameLabel || "").trim().slice(0, 60);
    if (!nameLabel) { this.notify("Give the object a name."); const f = this.panel.querySelector("[data-f=nameLabel]"); if (f) f.focus(); return; }
    const link = String(u.link || "").trim();
    if (link && !/^https?:\/\/[^\s"<>]{1,290}$/i.test(link)) { this.notify('The link must start with https:// and have no spaces or the characters " < > (or leave it empty).'); return; }
    const entry = { type: u.type, nameLabel, ...bothPlaces(u), m: u.m.map((v) => (TYPES[u.type].lm ? Math.max(0.5, Math.round(v * 10) / 10) : Math.round(v))), f: u.f.slice(0, 2), ...this.lampField(u) };
    if (link) entry.link = link;
    if (u.replaces) entry.replaces = u.replaces;
    if (u.glb) entry.glb = u.glb;
    if (u.type === "groundSourceHeatPump" && u.ground) entry.ground = { ...u.ground };
    if (TYPES[u.type].modeKey === "roof" && this.raised(u)) entry.raised = true;
    if (u.neighbour) entry.neighbour = true;
    if (u.pot) entry.pot = true;
    if (u.season) entry.season = u.season;
    if (u.row && u.type === "recessedSpot") entry.row = u.row;
    if (typeof u.open === "boolean" && ["curtain","openCurtain"].includes(u.type) || (kindOf(u.type) === "lid" && u.open !== undefined)) entry.open=u.open;
    const ok = validItems(u.id, entry);
    if (ok !== true) return this.notify(say("Cannot save: {a}. Correct and try again.", { a: say(ok) }));
    const M = this.withEntries(), already = new Set(), withError = []; if (M.error) return this.notify(say("Cannot save. {a}.", { a: say(M.error) }));
    const no = this.sr?.saved(entry, M); if (no) return this.notify(no);
    this.saveStart(); this.notify("Saving and rebuilding the house …");
    const L = this.layer(), before = { [u.id]: L[u.id] ? JSON.parse(JSON.stringify(L[u.id])) : null };
    this.takeAlong(M, { id: u.id, was: before[u.id], now: entry });
    if (u.replaces) before[u.replaces] = L[u.replaces] ? JSON.parse(JSON.stringify(L[u.replaces])) : null;
    let ersT = null;
    try {
      await this.write((v) => { v[u.id] = entry; if (u.replaces) delete v[u.replaces]; this.withWrite(v, M); });
      for (const f of M.follow) withError.push(...(await this.followWith(f.g, f.from, f.to, already, f.size)).error);
      if (u.replaces && before[u.replaces]) ersT = await this.toTheModel0(u.replaces, before[u.replaces]);
      if (u.fresh && u.iCatalog) {
        await this.k._others(CAT_KEY, (cat) => { cat[newItemId("kat_")] = Object.assign({ type: entry.type, nameLabel: entry.nameLabel, m: entry.m, f: entry.f, ...this.lampField(entry, true) }, link ? { link } : {}, u.glb ? { glb: u.glb } : {}); });
      }
    } catch (e) { return this.saverError(e); }
    if (u.fresh) remember(u.type);
    this.saving = false; this.draft = null; this.concealedOwnOne = null; this.concealedMod = null; this.withDone(); Object.assign(before, M.before);
    this.undoBars(say(u.moves ? "Moved {a}" : u.fresh ? (u.replaces ? "Replaced {a}" : "Added {a}") : "Changed {a}", { a: u.fresh && u.replaces ? tiny(this.k._itemsName(u.replaces)) : nameLabel }) + this.withText(M), before, [...(ersT ? [ersT.follow] : []), ...M.follow]);
    await this.rebuild(say(u.moves ? "{a} moved – shown on all screens." : u.fresh ? (u.replaces ? "{a} has replaced the old one – shown on all screens." : "{a} added – shown on all screens.") : "{a} saved – shown on all screens.", { a: nameLabel }) + " " + (!isLampItem(entry.type) ? say("If you want a photo as a surface: Custom surfaces → tap the item.") : entry.ent ? say("Connected to {a}.", { a: this.k._name(entry.ent) }) : say("Not connected.")) + (entry.season ? " " + hiddenText(this.k, entry.season) : "") + this.errorText(withError), true);
  },
  async takeAway(id) {
    const f = this.layer()[id]; if (!f || this.busy() || this.k._readStop("fm", id)) return;
    this.saveStart();
    try { await this.write((v) => { delete v[id]; }); }
    catch (e) { this.saving = false; this.draw(); return this.notify("Could not remove. Nothing has changed."); }
    this.restore();
    this.undoBars(say("Removed {a}", { a: f.nameLabel }), { [id]: f });
    await this.rebuild(say("{a} removed.", { a: f.nameLabel }) + (f.replaces ? " " + say("Shown again, as in the model: {a}.", { a: tiny(this.k._itemsName(f.replaces)) }) : ""), true);
  },
  async hide(n, show) {
    if (this.busy() || (!show && (this.k._readStop("fm", n) || this.sensorOn(n)))) return;
    const nameLabel = this.k._itemsName(n), before = this.layer()[n] ? JSON.parse(JSON.stringify(this.layer()[n])) : null;
    this.saveStart();
    let t = null;
    try { await this.write((v) => { if (show) delete v[n]; else v[n] = { hidden: true }; }); if (!show && before) t = await this.toTheModel0(n, before); }
    catch (e) { this.saving = false; this.draw(); return this.notify("Could not save. Nothing has changed."); }
    this.saving = false; this.base = null; this.draft = null; this.concealedMod = null; this.concealedG = null;
    this.undoBars(say(show ? "Showed {a} again" : "Hid {a}", { a: tiny(nameLabel) }), { [n]: before }, t ? [t.follow] : []);
    await this.rebuild(say(show ? "{a} shows again." : "{a} hidden. Show it again under Hidden items.", { a: nameLabel }) + this.errorText(t ? t.error : []), true);
  },


  loadDownwardCatalog() {
    const blob = new Blob([JSON.stringify(catalogFil(this.catalog), null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "sg-katalog.json"; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    this.notify(say("The catalogue file was saved. Your own items: {n}.", { n: Object.keys(this.catalog).length }));
  },
  /* What is in the file is shown first, and nothing is added without a yes. */
  async readInCatalog(fil) {
    if (!fil) return;
    try { await (await import("./catalog-import.js")).show(this, fil, this.panel.querySelector("[data-fm=katlas]")); } catch (e) { this.k._error("the furniture catalogue", e); this.notify("The file could not be read. Nothing has changed."); }
  },


  /* b: the button. The event forgets where it happened once it has been handled, and the catalogue may have to be read first. */
  click(e, b = e.target.closest("button")) {
    if (!b || !(this.rad.contains(b) || this.furnish.bars.contains(b))) return;
    if (b.dataset.lmnr) {
      e.stopPropagation(); if (!this.chooseLampItem(b.dataset.lmnr)) return;
      this.draw(true); if (e.detail) this.furnish.scrollToTo(this.k._frame_el); this.notify(`${this.draft.nameLabel}. ${this.placeText()}`); return this.lampIImage();
    }
    if ("lment" in b.dataset) { e.stopPropagation(); return this.lampEntChoose(b.dataset.lment); }
    if ("lmprova" in b.dataset) { e.stopPropagation(); return this.lampTryOut(b.dataset.lmprova); }
    const a = b.dataset.fm; if (!a) return;
    e.stopPropagation();
    if (a === "bortval") return this.k._redTakeAway();
    if (/^blk/.test(a)) return this.blk && this.blk.click(a, b);
    if (/^sr/.test(a)) return this.sr && this.sr.click(a, b);
    if (/^gh/.test(a)) return this.gl && this.gl.click(this, a, b);
    if (/^rg/.test(a)) return this.rg && this.rg.click(a);
    if (a === "export-model") return import("./glb-view.js").then(m=>m.downloadFurniture(this));
    if (a === "shape") return import("./glb-view.js").then(m=>m.choose(this,this.draft));
    if (a === "glb") return import("./glb-view.js").then((m) => m.choose(this));
    if (a === "glb-tidy") return import("./glb-view.js").then((m) => m.tidy(this));
    if (a === "wall") return this.vv && (this.vv.turnedOn ? this.vv.close() : this.vv.openUp());
    if (a === "toggle") { if (!this.busy()) this.assign(!this.turnedOn); return; }
    if (a === "done") { if (!this.busy()) this.close(); return; }
    if (a === "up") return this.furnish.toggleView();
    if (a === "motvagg") return this.furnish.againstWall();
    if (a === "corner") { this.cornerOpenUp(); if (e.detail && this.cornerEd) this.furnish.scrollToTo(this.k._frame_el); return; }
    if (a === "hornrat") return this.cornerRat();
    if (this.cornerEd && /^horn(dela|klar)$/.test(a)) return this.cornerEd._slingClick(a.slice(4));
    if ((a === "fresh" || a === "nylampa") && !this.whenReady(() => this.click(e, b))) return;
    if (a === "fresh") { const iBars = this.furnish.bars.contains(b); this.fresh(); if (iBars) { const h3 = this.panel.querySelector("h3"); if (h3) h3.focus({ preventScroll: true }); } this.toPanel(); return; }
    if (a === "nylampa") return this.fresh({ lampItem: true });
    if (a === "shelf") return this.shelfTurn(b);
    if (a === "house") { const from = this.button; this.cancel(); return import("./lamps-waiting.js").then((m) => m.openPlanner(this.k, "draw", from)); }
    if (a === "morehits") return this.whatMore();
    if (a === "lampItem") { this.draft.lampItem = true; return this.draw(true); }
    const forward = () => { if (e.detail) this.furnish.scrollToTo(this.k._frame_el); };
    if (a === "type") { this.chooseType(b.dataset.v); this.draw(true); forward(); this.notify(this.placeText()); return this.lampIImage(); }
    if (a === "cat") { this.fromCatalog(b.dataset.v); this.draw(true); forward(); return this.notify(this.placeText()); }
    if (a === "byttyp") { const u = this.draft; u.lampItem = !!TYPES[u.type].lm; u.previousType = u.type; u.type = null; this.clearRatio(); if (!this.draft.fresh) { this.concealedOwnOne = this.draft.id; for (const m of this.k._meshPerName[this.draft.id] || []) m.visible = false; } return this.draw(true); }
    if (a === "fl") { const [f, h] = b.dataset.v.split(",").map(Number); return this.relocate(f, h); }
    if (a === "vr") return this.turn(Number(b.dataset.v));
    if (a === "save") return this.save();
    if (a === "cancel") { const l = this.last(); this.cancel(); return l || this.notify("Cancelled. Nothing has changed."); }
    if (a === "including") { this.withOn = !this.withOn; this.draw(); const n = this.panel.querySelector("[data-fm=including]"); if (n) n.focus({ preventScroll: true }); return this.notify(this.withOn ? "Tap the furniture that should come along." : "Now a tap moves the furniture again."); }
    if (a === "medslapp") { this.withClear(); this.withOn = false; this.draw(); this.k._drawNow(); const n = this.panel.querySelector("[data-fm=including]"); if (n) n.focus({ preventScroll: true }); return this.notify("Only one piece of furniture is moved."); }
    if (/^(tabort|bytut|hide|byttyp|duplicate|place-.+)$/.test(a) && this.withStop()) return;
    if (/^place-/.test(a) && this.draft) { const t = placesClick(this.k, this.draft, a); this.assignUnderlay(this.draft); this.showRatio(); this.draw(); const n = this.panel.querySelector(`[data-fm="${a === "place-away" ? "place-add" : this.draft.atSecond ? "place-2" : "place-1"}"]`); if (n) n.focus({ preventScroll: true }); return this.notify(`${say(t)} ${this.placeText()}`); }
    if (a === "tabort") return this.takeAway(this.draft.id);
    if (a === "tabortid") return this.takeAway(b.dataset.v);
    if (a === "others") { this.openUp(b.dataset.v); return forward(); }
    const selected = this.base || (this.draft && this.draft.type === "modelRef" && !this.draft.copyOf ? this.draft.modelRef : null);
    if (a === "bytut") return this.swapOut(selected);
    if (a === "hide") return this.hide(selected);
    if (a === "copy") return this.copy();
    if (a === "setdown") return this.setDown();
    if (a === "duplicate") return this.duplicate();
    if (a === "paste") { const iBars = this.furnish.bars.contains(b); this.paste(); if (!iBars) forward(); return; }
    if (a === "roofback") return this.roofPutBack();
    if (a === "restore") return this.restore();
    if (a === "modelRef") { this.chooseBase(b.dataset.v); return forward(); }
    if (a === "valjlista") { const s = this.panel.querySelector("[data-f=choose]"); if (s && s.value) this.chooseBase(s.value); return; }
    if (a === "show") return this.hide(b.dataset.v, true);
    if (a === "kathamta") return this.loadDownwardCatalog();
    if (a === "katlas") { const f = this.rad.querySelector("input.fmfil"); if (f) f.click(); return; }
  },
  others(e, done) {
    const el = e.target, f = el.dataset && el.dataset.f;
    if (f === "typesearch") return this.whatLater(el.value);
    if (el.dataset && el.dataset.med) { if (done) this.withCrosshair(el); return; }
    if (el.dataset && el.dataset.sr) return this.sr && this.sr.others(el, done);
    if (el.dataset && el.dataset.rg) return this.rg && this.rg.others(el, done);
    if (el.classList && el.classList.contains("fmfil")) { if (done) { const fil = el.files && el.files[0]; el.value = ""; this.readInCatalog(fil); } return; }
    if (f === "choose") return;
    const u = this.draft; if (!u || !f) return;
    if (/^gh/.test(f)) return this.gl && this.gl.changed(this, f, el, done);
    if (f === "nameLabel") u.nameLabel = el.value;
    else if (f === "link") u.link = el.value;
    else if (f === "cat") u.iCatalog = el.checked;
    else if (f === "neighbour") { if (el.checked) u.neighbour = true; else delete u.neighbour; }
    else if (seasonField(this.k, u, f, el) || placesField(this.k, u, f, el)) { if (done) this.draw(); return; }
    else if (f === "socket") { if (!done || !TYPES[el.value]) return; const own = u.f; this.chooseType(el.value); u.f = own; this.showRatio(); this.draw(); return this.notify(this.placeText()); }
    else if (f === "lid") { u.open = el.value === "snow" ? "snow" : el.value === "off"; if (u.open === true && u.type !== "roundTub" || u.open === false && u.type === "roundTub") delete u.open; this.showRatio(); }   // the usual one is not saved
    else if (this.lampOthers(f, el, done)) return;
    else if (/^m[012]$/.test(f)) { const v = Number(el.value); if (Number.isFinite(v) && v >= 0.5 && v <= 2000) { const i = +f[1], moved = i < 2 && canStay(u, TYPES[u.type]) && resize(u, i, v, keptSide(this.held, u, TYPES[u.type], i)); u.m[i] = v; if (moved || f === "m2" || u.roof || TYPES[u.type].modeKey === "surface") this.land(true); this.showRatio(); } }
    else if (f === "stay0" || f === "stay1") { if (this.held?.id !== u.id) this.held = { id: u.id }; this.held[+f[4]] = Number(el.value); }
    else if (/^f[01]$/.test(f)) { u.f[+f[1]] = el.value; this.showRatio(); }
    else if (f === "aimDir") { const v = Number(el.value); if (Number.isFinite(v)) { this.sr?.turn(Math.round(v) - u.aimDir); u.aimDir = ((Math.round(v) % 360) + 360) % 360; if (u.roof) this.land(true); this.showRatio(); } }
    if (done && (/^(m[012]|rikt)$/.test(f) || (u.roof && f === "aimDir"))) this.draw();
  },
  draw(focus) {
    const p = this.panel; if (!p) return;
    if (this.groundLib()) this.gl.preview(this);
    if (focus && this.furnish.iBarsFocus()) focus = false;
    if (this.cornerEd && !this.cornerEd._slingGoes()) this.cornerClose();
    this.furnish.drawBars(); if (this.vv) this.vv.drawSoon();
    p.hidden = !this.turnedOn;
    this.lampTryOutCheck();
    if (this.cornerEd) return this.cornerEd._slingPanel();
    if (!this.turnedOn) { p.innerHTML = ""; return; }
    const k = this.k, layer = this.layer(), haze = this.saving ? " disabled" : "";
    let h;
    const u = this.draft;
    if (u && !u.type && u.lampItem) h = this.lampChoiceHtml(u);
    else if (u && !u.type) {
      h = `<h3 tabindex="-1">${u.replaces ? say("Replace {a}: what is it?", { a: esc(k._itemsName(u.replaces)) }) : say("Add object: what is it?")}</h3>
        <p>Choose the shape that is most alike. You change size and colours in the next step.</p><p>Drag it into the picture, or tap it.</p>${this.whatHtml(u)}`;
      h += `<div class="fmk"><button type="button" data-fm="glb">Custom 3D model (.glb) …</button>${k._glbTidy ? `<button type="button" data-fm="glb-tidy">Clean up unused 3D models</button>` : ""}<button type="button" data-fm="cancel">Cancel</button></div>`;
    } else if (this.last()) {
      h = `<h3 tabindex="-1">${esc(u.nameLabel)}</h3><p class="fmplats">${esc(this.placeText())}</p>${k._readHtml("fm", u.id)}
        <div class="fmk"><button type="button" data-fm="copy"${haze}>Copy</button><button type="button" data-fm="cancel"${haze}>Close</button></div>`;
    } else if (u && u.type === "modelRef") {
      const g = u.modelRef, moved = !u.copyOf && !!layer[g] && !layer[g].hidden, fn = esc(k._itemsName(g));
      h = `<h3 tabindex="-1">${u.copyOf ? (u.fresh ? say("Copy of {a}", { a: fn }) : say("Change the copy {a}", { a: esc(u.nameLabel) })) : say("Move {a}", { a: fn })}</h3>
        <p class="fmplats">${esc(this.placeText())}</p>
        ${this.moveHtml()}
        ${k._finStepHtml()}
        <p>${[say("Drag the furniture in 3D to where it should stand – or use the buttons here (choose how far the arrows move)."), say("The size follows the model."), u.copyOf ? "" : say("Lamps, sensors and other things on the furniture come along."), say(u.fresh ? "Nothing is saved until you press Add." : "Nothing is saved until you press Save.")].filter(Boolean).join(" ")}</p>
        ${k._finFieldHtml("fm", u.id)}${this.withHtml()}
        <fieldset><legend>Mode</legend>
          ${TURN_ROW(u)}
          ${u.copyOf ? `<label>Name<input type="text" maxlength="60" data-f="nameLabel" value="${esc(u.nameLabel)}" autocomplete="off"></label>` : ""}
        </fieldset>
        <div class="fmk"><button type="button" class="hu" data-fm="save"${haze}>${u.fresh ? "Add" : "Save"}</button>
          <button type="button" data-fm="copy"${haze}>Copy</button>
          ${DUPLICATED(u, haze)}
          ${moved ? `<button type="button" data-fm="restore"${haze}>Restore the state</button>` : ""}
          ${u.copyOf ? (u.fresh ? "" : `<button type="button" data-fm="tabort"${haze}>Remove</button>`) : (canBeHidden(k._data, g) ? `<button type="button" data-fm="bytut"${haze}>Replace …</button><button type="button" data-fm="hide"${haze}>Hide</button>` : "")}
          <button type="button" data-fm="cancel"${haze}>Cancel</button></div>
        ${!u.copyOf && !canBeHidden(k._data, g) ? `<p>This furniture can be moved but not hidden (it has a function of its own, for example a TV, or belongs to the patio).</p>` : ""}`;
    } else if (u) {
      const t = TYPES[u.type], roof = t.modeKey === "roof";
      h = `<h3 tabindex="-1">${u.fresh ? (u.replaces ? say("Replace {a}", { a: esc(k._itemsName(u.replaces)) }) : say("New object")) : say("Edit")}: ${esc(say(t.nameLabel))}</h3>
        <p class="fmplats">${esc(this.placeText())}</p>
        ${this.moveHtml()}
        ${k._finStepHtml()}
        <p>${[say(t.lm ? (this.lampLong(u) && !u.corner ? "Drag the lamp in 3D to where it should sit and drag the ends to change the length." : "Drag the lamp in 3D to where it should sit.") : roof || hangs(t) ? "Drag the item in 3D to where it should hang and drag the light points to change the size." : "Drag the item in 3D to where it should stand and drag the light points to change the size."), say("You can also use the buttons and the numbers here (choose how far the arrows move)."), say(u.fresh ? (u.replaces ? "Nothing is saved until you press Replace." : "Nothing is saved until you press Add.") : "Nothing is saved until you press Save.")].join(" ")}</p>
        ${k._finFieldHtml("fm", u.id)}${this.withHtml()}
        <button type="button" class="alla" data-fm="export-model" style="min-height:44px">${u.glb ? "Download original .glb" : "Export furniture as .glb"}</button>
        ${t.lm ? this.lampMeasureHtml(u) : `<fieldset><legend>Size and colour</legend>
          <button type="button" class="alla" data-fm="shape">Custom 3D model (.glb) …</button>
          <label>Width (cm)<input type="number" inputmode="decimal" min="0.5" max="2000" step="any" data-f="m0" value="${u.m[0]}"></label>
          <label>Depth (cm)<input type="number" inputmode="decimal" min="0.5" max="2000" step="any" data-f="m1" value="${u.m[1]}"></label>
          <label>${roof ? "Drop from the ceiling (cm)" : this.roofLeans(u) ? "Height (cm), from the slope of the roof" : "Height (cm)"}<input type="number" inputmode="decimal" min="0.5" max="2000" step="any" data-f="m2" value="${u.m[2]}"${this.roofLeans(u) ? " readonly" : ""}></label>
          ${sidesHtml(this.held, u, t)}
          ${this.hangHtml(u, t)}${this.raiseHtml(u, t)}
          ${TURN_ROW(u)}
          <label>Colour<input type="color" data-f="f0" value="${esc(u.f[0])}"></label>
          <label>Second colour (legs, fronts, pot)<input type="color" data-f="f1" value="${esc(u.f[1] || u.f[0])}"></label>
        </fieldset>`}
        ${u.mark || u.neighbour ? `<label class="rad"><input type="checkbox" data-f="neighbour"${u.neighbour ? " checked" : ""}> Belongs to a neighbour</label>` : ""}
        ${kindOf(u.type) === "lid" ? `<fieldset><legend>Lid</legend><label>When it is on<select data-f="lid"><option value="off"${u.open !== "snow" && lidChoice(u) ? " selected" : ""}>Never</option><option value="on"${u.open !== "snow" && !lidChoice(u) ? " selected" : ""}>Always</option><option value="snow"${u.open === "snow" ? " selected" : ""}>When there is snow</option></select></label>${u.ent ? "<p>Used when what it is connected to does not answer.</p>" : ""}</fieldset>` : ""}
        ${this.gl ? this.gl.html(this, u) : ""}
        ${placesHtml(k, u)}${seasonHtml(k, u, this.withSeasonal().length)}
        ${this.sr ? this.sr.html() : ""}${this.plantHtml(u)}${this.lampConnectHtml(u)}
        <fieldset><legend>Name and product</legend>
          <label>Name<input type="text" maxlength="60" data-f="nameLabel" value="${esc(u.nameLabel)}" autocomplete="off"></label>
          <label>Link to the product (optional)<input type="url" maxlength="300" data-f="link" value="${esc(u.link || "")}" placeholder="https://" autocomplete="off"></label>
          <p>The link is saved as a reference. The card cannot read the product page – fill in dimensions and colour yourself.</p>
          ${u.fresh ? `<label class="rad"><input type="checkbox" data-f="cat"${u.iCatalog ? " checked" : ""}> Also save in my catalogue</label>` : ""}
        </fieldset>
        <div class="fmk"><button type="button" class="hu" data-fm="save"${haze}>${u.fresh && !u.moves ? (u.replaces ? "Replace" : "Add") : "Save"}</button>
          <button type="button" data-fm="copy"${haze}>Copy</button>
          ${DUPLICATED(u, haze)}
          <button type="button" data-fm="byttyp"${haze}>${t.lm ? "Change model" : "Change shape"}</button>
          ${u.fresh ? "" : `<button type="button" data-fm="tabort"${haze}>Remove</button>`}
          <button type="button" data-fm="cancel"${haze}>Cancel</button></div>`;
    } else if (this.base) {
      const n = this.base;
      h = `<h3 tabindex="-1">${say("{a} (in the model)", { a: esc(k._itemsName(n)) })}</h3>
        <p>Replace it with an item of the right shape, size and colour – or hide it if it does not exist in reality.</p>
        <div class="fmk"><button type="button" class="hu" data-fm="bytut"${haze}>Replace …</button><button type="button" data-fm="hide"${haze}>Hide</button><button type="button" data-fm="cancel"${haze}>Cancel</button></div>`;
    } else {
      const added = Object.entries(layer).filter(([id, f]) => !f.hidden && FM_ID.test(id)), hiddenOnes = Object.keys(layer).filter((n) => layer[n].hidden);
      const relocated = Object.keys(layer).filter((n) => !FM_ID.test(n) && !layer[n].hidden && canBeMoved(k._data, n));
      h = `<p>Tap a piece of furniture in 3D to move, rotate, copy, replace or hide it – or add a new item.</p>
        ${this.roofLostHtml(haze)}${this.vv ? `<div class="fmk"><button type="button" data-fm="wall" aria-pressed="${!!this.vv.turnedOn}">Wall view</button></div>` : ""}${this.chooseList()}
        <div class="fmk"><button type="button" class="hu" data-fm="fresh">Add object</button>${this.clipboard ? `<button type="button" data-fm="paste"${haze}>${say("Paste {a}", { a: esc(this.clipboard.nameLabel) })}</button>` : ""}</div>`;
      if (relocated.length) h += `<fieldset><legend>${say("Moved furniture ({n})", { n: relocated.length })}</legend><ul class="fmlista">${relocated.map((n) => {
        const r = k._roomAt(layer[n].x, layer[n].z, layer[n].y);
        return `<li><button type="button" data-fm="modelRef" data-v="${esc(n)}"${haze}>Edit</button> ${esc(k._itemsName(n))}${r ? `, ${esc(r.nameLabel || r.id)}` : ""}</li>`;
      }).join("")}</ul></fieldset>`;
      if (added.length) h += `<fieldset><legend>${say("Added items ({n})", { n: added.length })}</legend><ul class="fmlista">${added.map(([id, f]) => {
        const r = k._roomAt(f.x, f.z, f.y);
        if (f.copyOf && !furnitureMeasure(k._data, f.copyOf)) return `<li><button type="button" data-fm="tabortid" data-v="${id}"${haze}>Remove</button> ${esc(f.nameLabel)} ${esc(say("(the furniture it copied no longer exists)"))}</li>`;
        return `<li><button type="button" data-fm="others" data-v="${id}">Edit</button> ${esc(f.nameLabel)}${r ? `, ${esc(r.nameLabel || r.id)}` : ""}${f.replaces ? ` ${say("(replaces {a})", { a: esc(k._itemsName(f.replaces)) })}` : ""}${f.copyOf ? ` ${say("(copy of {a})", { a: esc(k._itemsName(f.copyOf)) })}` : this.lampListHtml(f)}</li>`;
      }).join("")}</ul></fieldset>`;
      if (this.blk) h += this.blk.listHtml(haze);
      if (hiddenOnes.length) h += `<fieldset><legend>${say("Hidden items ({n})", { n: hiddenOnes.length })}</legend><ul class="fmlista">${hiddenOnes.map((n) =>
        `<li><button type="button" data-fm="show" data-v="${esc(n)}"${haze}>Show again</button> ${esc(k._itemsName(n))}</li>`).join("")}</ul></fieldset>`;
      h += `<fieldset><legend>${esc(say("My catalogue ({n})", { n: Object.keys(this.catalog).length }))}</legend><p>Your own items as open JSON – share with others or take them to another house.</p>
        <div class="fmk"><button type="button" data-fm="kathamta">Download catalogue</button><button type="button" data-fm="katlas">Load catalogue …</button>
        <input type="file" class="fmfil" accept=".json,application/json" tabindex="-1" aria-hidden="true"></div></fieldset>`;
    }
    const ae = this.k.shadowRoot.activeElement, keyName = ae && p.contains(ae) ? (ae.dataset.fm ? `[data-fm="${ae.dataset.fm}"]${ae.dataset.v ? `[data-v="${ae.dataset.v}"]` : ""}` : ae.dataset.f ? `[data-f="${ae.dataset.f}"]` : null) : null;
    const rgN = !this.rg ? null : u && u.type === "modelRef" ? (u.copyOf ? (u.fresh ? null : u.id) : u.modelRef) : u && u.type ? (u.fresh ? null : u.id) : !u && this.base;
    if (rgN) h += this.rg.html(rgN, haze);
    p.innerHTML = h;
    if (!this.furnish.drag && this.k._plan?.wallList) {
      const current = this.clearanceRequest = {};
      import("./drawer-clearance.js").then(m => {
        if (this.clearanceRequest === current && p.isConnected) m.furnishing(this, TYPES);
      }).catch(e => this.k._error("clearance", e)); }
    if (u && !u.type && !u.lampItem) this.whatReady();
    this.lampEntConnect();
    if (u && !u.type && u.lampItem) { this.lampSearchConnect(); if (focus) { p.querySelector("[data-lsok]").focus({ preventScroll: true }); this.toPanel(); return; } }
    if (!focus && keyName) { const f = p.querySelector(keyName); if (f) f.focus({ preventScroll: true }); }
    if (focus) { const f = p.querySelector("h3") || p.querySelector("button"); if (f) f.focus({ preventScroll: true }); }
  },
};
