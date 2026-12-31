





import { esc } from "../overview.js";
import { say } from "./lang.js";
import { kindNow, kindsNow } from "./saved-parts.js";
import { alternating } from "./edit.js";
import { axes } from "./wall-surfaces.js";
import { cornerCells } from "./lamp-bend.js";

export const READ_KEY = "sg_las";
const ID_RE = /^(lamp|ent|zb|plantItem|network|fm):[\w.:#-]{1,190}$/;
export function validRead(id, x) {
  if (!ID_RE.test(kindNow(id))) return "unknown variety or incorrect id";
  if (!x || typeof x !== "object" || Array.isArray(x)) return "the item is not an object";
  if (x.nameLabel !== undefined && (typeof x.nameLabel !== "string" || x.nameLabel.length > 80)) return "the name is not a string (max 80 characters)";
  if (x.t !== undefined && !Number.isFinite(x.t)) return "the time is not a number";
  return true;
}

const clear = (v) => { const out = {}; if (v && typeof v === "object" && !Array.isArray(v)) for (const [n, x] of Object.entries(kindsNow(v))) if (validRead(n, x) === true) out[n] = { ...(x.nameLabel !== undefined ? { nameLabel: x.nameLabel } : {}), ...(x.t !== undefined ? { t: x.t } : {}) }; return out; };
const SELECTED = { lamp: "_lampSelected", ent: "_entSelected", zb: "_zbSelected", plantItem: "_plantSelected" };
const INTERLOCK = { _lampStep: "lamp", _lampAssignMode: "lamp", _lampAssignHeight: "lamp", _lampReset: "lamp", _lampTurn: "lamp", _lampModCurrent: "lamp", _entStep: "ent", _entAssignMode: "ent", _entAssignHeight: "ent", _entReset: "ent", _entTurn: "ent", _entConnect: "ent", _zbStep: "zb", _plantStep: "plantItem" };
/* What may be in the same place: a seat under a table, and what lies on the floor or hangs like cloth. The Swedish words are for things that a house was imported with, whose
   names say what they are. Everything from the catalogue is known by its type, whole: a tableLamp is no table. Armchairs and sofas are too high to go under one. */
const kinds = (words, types) => { const all = new Set(types.toLowerCase().split(/\s+/)); return { test: (s) => words.test(s) || s.toLowerCase().split(" ").some((w) => all.has(w)) }; };
const SIT = kinds(/stol|pall/, `chair barstool ladderBackChair curvedBackChair slattedBench officechair gamingChair foldingChair growingHighChair wheelchair hallBench
  pouffe lidPouffe squarePouffe ropeFootstool showerStool stepStool`);
const TABLE = kinds(/bord/, `coffeeTable kotatsu diningTable sidetable tripodSideTable roundGlassTable solidWoodTable roundPedestalTable roundLegTable ovalDiningTable ovalCoffeeTable extendingTable
  roundExtendingTable gatelegTable desk monitorDesk writingBureau sitStandDesk cornerDeskLeft cornerDeskRight drawerDesk schoolDesk dressingTable loftBed octagonTable loungeTable plankGardenTable wickerTable`);
const NOT_COLLISION = kinds(/matta|golvskydd|gardin|plattor|utekok_golv|stigplatta/, `rug roundRug shaggyRug roundShaggyRug stripedRug linedRug spottedRug patternedRug fringedRagRug ribbedDoorMat tatami yogaMat rubberTiles
  floorGuard tiles yardSteppingStone curtain openCurtain slidingPanel panelCurtainTrack cornerShowerCurtain rolledBlind venetianBlind throwCushion mosquitoNet`);
/* Things stand inside a greenhouse. Two of them are still in the way of each other, and so is the wall of the house. */
const OPEN = /greenhouse/;
export function dependencies() {}

class Read {
  _readInit(s) {
    for (const [n, type] of Object.entries(INTERLOCK)) { const f = this[n]; this[n] = function (...a) { if (/Step$/.test(n) && this._multiIds()) return this._multiStep(a[0]); return this._readStop(type, this[SELECTED[type]]) ? undefined : f.apply(this, a); }; }
    s.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-las]"); if (b) { e.stopPropagation(); this._readToggle(b.dataset.las, b.dataset.id); } }, { capture: true });
  }
  async _readStart() {
    if (this._readOf !== undefined) return;
    this._readOf = null;
    try { this._last = clear(await this._readOut(READ_KEY)); } catch (e) { this._last = this._last || {}; }
    try {
      const k = await this._source(); if (!this.isConnected || this._readOf !== null) return;
      if (k.follow) this._readOf = k.follow(READ_KEY, (v) => { const before = JSON.stringify(this._last); this._last = clear(v); if (before !== JSON.stringify(this._last)) this._readDraw(); });
    } catch (e) {   }
  }
  _readClose() { if (this._readOf) this._readOf(); this._readOf = undefined; }
  _isLast(type, id) { return !!(id && this._last && this._last[`${type}:${id}`]); }
  _readName(type, id) { const fm = this._fmActive; return type === "fm" ? (fm && fm.draft && fm.draft.id === id && fm.draft.nameLabel) || "the furniture" : this._undoName(type, id); }
  _readStop(type, id) {
    if (!this._isLast(type, id)) return false;
    const t = "The mode is locked. Unlock to change."; if (type === "fm") this._fmActive.notify(t); else { this._finSaid(t); if (this._panel.hidden) this._redSaid(t); }
    return true;
  }
  _readHtml(type, id) {
    if (!this.isAdmin() || id === "test") return this._isLast(type, id) ? `<p class="sam">The state is locked.</p>` : "";
    const l = this._isLast(type, id);
    return `${l ? `<p class="sam" aria-live="polite">The position is locked. Unlock to move, rotate or remove.</p>` : ""}<div class="finst"><button type="button" data-las="${type}" data-id="${esc(id)}" data-key="read">${l ? "Unlock the state" : "Lock position"}</button></div>`;
  }
  _readDraw() {
    const fm = this._fmActive; if (fm && fm.turnedOn) { fm.draw(); if (fm.furnish) fm.furnish.sync(); }
    const v = this._pickedNow(); if (v) { if (v.type === "lamp") this._showLamp(v.id); else if (v.type === "ent") this._showEnt(v.id); else if (v.type === "zb") this._showZb(v.id); else if (v.type === "plantItem") this._showPlant(v.id); else this._networkLayer.show(v.id); }
    if (this._scen) this._drawNow();
  }
  _readToggle(type, id) {
    const fm = this._fmActive, turnedOn = !this._isLast(type, id);
    if (type === "fm" && fm.withStop()) return;
    if (type === "fm" && turnedOn && fm.modified()) return fm.notify("Save the change first, then lock.");
    return this._readAssign(type, id, turnedOn, this._readName(type, id));
  }
  async _readAssign(type, id, turnedOn, nameLabel, withoutUndo) {
    if (!this.isAdmin()) return false;
    const n = `${type}:${id}`, said = (t) => { if (type === "fm" && this._fmActive && this._fmActive.turnedOn) this._fmActive.notify(t); else { this._finSaid(t); if (this._panel.hidden) this._redSaid(t); } };
    try { this._last = clear(await this._others(READ_KEY, (v) => { if (turnedOn) v[n] = { nameLabel: String(nameLabel).slice(0, 80), t: Date.now() }; else delete v[n]; }, clear)); }
    catch (e) { said("Could not save. Try again."); return false; }
    this._readDraw(); said(say(turnedOn ? "The position for {a} is locked." : "The position for {a} is unlocked.", { a: nameLabel }));
    const b = this.shadowRoot.querySelector(`[data-las="${type}"]`); if (b && !withoutUndo) b.focus({ preventScroll: true });
    if (!withoutUndo) this._undoNote(type, id, alternating(say(turnedOn ? "Locked {a}" : "Unlocked {a}", { a: nameLabel }), () => this._readAssign(type, id, !turnedOn, nameLabel, true), () => this._readAssign(type, id, turnedOn, nameLabel, true)));
    return true;
  }

  async _readSeveral(type, L, turnedOn) {
    try { this._last = clear(await this._others(READ_KEY, (v) => { for (const [id, nameLabel] of L) { if (turnedOn) v[`${type}:${id}`] = { nameLabel: String(nameLabel).slice(0, 80), t: Date.now() }; else delete v[`${type}:${id}`]; } }, clear)); } catch (e) { return false; }
    this._readDraw(); this._redSaid(say(turnedOn ? "{n} positions are locked." : "{n} positions are unlocked.", { n: L.length })); return true;
  }


  _redTakeAway() {
    const fm = this._fmActive, u = fm && fm.turnedOn && fm.draft;
    if (fm && fm.turnedOn) {
      if (!u || fm.busy()) return !!u;
      if (u.fresh) { fm.cancel(); fm.notify("Removed. It was not saved."); return true; }
      if (fm.withStop() || this._readStop("fm", u.id)) return true;
      if (u.type !== "modelRef" || u.copyOf) fm.takeAway(u.id); else if (fm.canBeHidden(u.modelRef)) fm.hide(u.modelRef); else fm.notify("This piece of furniture can be moved but not removed.");
      return true;
    }
    const v = this._pickedNow(); if (!v) return false;
    if (this._multiIds() && v.type !== "network") { this._multiHide(); return true; }
    if (this._readStop(v.type, v.id)) return true;
    const b = this._panel.querySelector('[data-act="hide"],[data-act="vbort"],[data-n="away"]');
    if (b) b.click(); else this._finSaid(v.type === "network" ? "The network device cannot be removed from here." : "It cannot be removed from here.");
    return true;
  }


  _collisions() {
    const fm = this._fmActive, u = fm && fm.draft; if (!u || !u.type || NOT_COLLISION.test(`${u.type} ${u.modelRef || ""}`) || !this._scen) return [];
    if (u.corner) return [...new Set(cornerCells(u).flatMap((q) => this._collisionCell(u, q)))];
    return this._collisionCell(u, fm.furnish.measure());
  }
  _collisionCell(u, q) {
    const { ax, az } = axes(q.aimDir), M = 0.03, out = [], sort = `${u.type} ${u.modelRef || ""}`.toLowerCase();
    const ex = (Math.abs(ax[0]) * q.b + Math.abs(az[0]) * q.d) / 2, ez = (Math.abs(ax[1]) * q.b + Math.abs(az[1]) * q.d) / 2;
    for (const o of this._handOthers("fm", u.id)) {
      if (Math.min(q.y2, o.y2) - Math.max(q.y1, o.y1) < M) continue;
      const hx = (o.x2 - o.x1) / 2, hz = (o.z2 - o.z1) / 2, dx = (o.x1 + o.x2) / 2 - q.x, dz = (o.z1 + o.z2) / 2 - q.z;
      if (ex + hx - Math.abs(dx) < M || ez + hz - Math.abs(dz) < M) continue;
      if ([[ax, q.b], [az, q.d]].some(([a, l]) => l / 2 + Math.abs(a[0]) * hx + Math.abs(a[1]) * hz - Math.abs(dx * a[0] + dz * a[1]) < M)) continue;
      const f = this._collisionSort(o.n); if (NOT_COLLISION.test(f) || OPEN.test(sort) !== OPEN.test(f) || (SIT.test(sort) && TABLE.test(f)) || (TABLE.test(sort) && SIT.test(f))) continue;
      out.push(o.n);
    }
    const p = { x: q.x, y: (q.y1 + q.y2) / 2, z: q.z };
    if (!q.circular) for (const [a, l] of [[ax, q.b], [az, q.d]]) for (const s of [1, -1]) { const t = this._finStraight(p, { x: a[0] * s, z: a[1] * s }); if (t !== null && t < l / 2 - M) out.push("the wall"); }
    return [...new Set(out)];
  }
  _collisionSort(n) { const f = this._fmActive.layer()[n] || (this._data && this._data.planItems || {})[n]; return `${n} ${(f && (f.type || f.copyOf)) || ""}`.toLowerCase(); }
  _collisionStart() { const fm = this._fmActive, u = fm && fm.draft; this._collision0 = u && !u.fresh ? { id: u.id, l: new Set(this._collisions()) } : null; }
  _collisionText() {
    const u = this._fmActive.draft, f = this._collision0 && u && this._collision0.id === u.id ? this._collision0.l : new Set(), l = this._collisions().filter((n) => !f.has(n)); if (!l.length) return "";
    const nameLabel = [...new Set(l.map((n) => (n === "the wall" ? say(n) : this._itemsName(n).toLowerCase())))], more = nameLabel.length - 2;   // two of the same are said once
    return ` ${say(more > 0 ? "Collides with {a} and {n} more. You can save anyway." : "Collides with {a}. You can save anyway.", { a: nameLabel.slice(0, 2).join(say(" and ")), n: more })}`;
  }
}
export { Read as Methods };
