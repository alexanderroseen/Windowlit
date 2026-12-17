// R8 (PLAN-3D fas R, R-6/R-15): "Återställ automatiskt läge" för växter, Zigbee-enheter och nätverksenheter, som lampor och
// symboler redan har. Knappen ligger i den gemensamma flyttrutan (fn/finjustera.js _finHtml) och syns när det finns ett eget läge.
// Metoder på kortets klass (this = kortet).
import { esc } from "../oversikt.js";
const hasKey = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const WAIT = (ms) => new Promise((r) => setTimeout(r, ms));
export function dependencies() {}

class Origin {
  _origInit(s) { s.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-ursp]"); if (b) { e.stopPropagation(); this._origin(b.dataset.ursp, b.dataset.id); } }, { capture: true }); }
  _origCan(type, id) {   // finns ett automatiskt läge att gå tillbaka till?
    if (!this.isAdmin() || id === "test") return false;
    if (type === "plantItem") return this._plantLinked(id) || !!((this._plantFil && this._plantFil.plants) || []).find((v) => v.id === id && v.guess);
    if (type === "network") { const n = this._networkLayer && this._networkLayer.network && this._networkLayer.network.noder.find((q) => q.id === id); return !!n && !n.manual; }
    return type === "zb" && !!(this._zbData && this._zbData[id]);
  }
  _origMoved(type, id) { return !this._redUntouched(type, id, type === "plantItem" ? hasKey(this._plantPos, id) : type === "zb" ? this._zbData[id].saved : hasKey(this._networkLayer.pos, id)); }
  _origHtml(type, id) { return this._origCan(type, id) ? `<button type="button" class="alla" data-ursp="${type}" data-id="${esc(id)}" data-key="ursp"${this._origMoved(type, id) ? "" : " hidden"}>Återställ automatiskt läge</button>` : ""; }
  _origSync() {   // efter drag, pilar och Ångra (fn/redigera.js _angraVisa): panelen ritas inte alltid om
    const b = this._panel && !this._panel.hidden && this._panel.querySelector("[data-ursp]"); if (!b || !this._origCan(b.dataset.ursp, b.dataset.id)) return;
    b.hidden = !this._origMoved(b.dataset.ursp, b.dataset.id);
  }
  async _origin(type, id) {
    if (this._origOngoing || !this._origCan(type, id) || this._readStop(type, id)) return;
    const before = this._undoPos(type, id); if (!before) return;
    this._origOngoing = true; this._saverForget([id], [type]);
    let ok = true;
    try {
      if (type === "plantItem") {
        if (this._plantLinked(id) && !((this._plantFil && this._plantFil.plants) || []).some((v) => v.id === id && v.guess)) await this._plantAssignPos(id, this._origTree(id)); else await this._plantAssignPos(id, undefined);
      } else if (type === "zb") { await this._others("sg_zigbee_pos", (pos) => { delete pos[id]; }); await this._zigbee(true, true); if (this._zbNetwork) this._zbNetwork.redraw(); }
      else { ok = await this._networkLayer.forget(id); if (ok) this._networkLayer.draw(); }
    } catch (e) { ok = false; this._error("tillbaka till automatiskt läge", e); }
    this._origOngoing = false;
    if (ok) { this._undoNote(type, id, before, "Återställde"); this._redStd(type, id); }
    if (type === "plantItem") this._showPlant(id); else if (type === "zb") this._showZb(id); else this._networkLayer.show(id);
    this._finSaid(ok ? "Tillbaka på sitt automatiska läge." : "Kunde inte spara. Försök igen."); this._drawNow();
  }
  _origTree(id) { const a = (this._data.always || {})[id], t = (this._data.tree || []).find((q) => q.plantItem === id); return a ? [a.x0, a.z0] : [t.x, t.z]; }   // träd utan gissning i registret: där modellen ritar det

  // Ångra strax efter att huset byggts om (en möbel sparades): lagren läses in igen, och ett släckt lager slås på
  async _origExists(type, id) {
    if (this._undoPos(type, id) && !(type === "lamp" && this._lampDone === false)) return true;
    if (type === "zb" && !this._zbOn) await this._zigbee(true, true);
    if (type === "plantItem" && !this._plantOn) await this._plants(true);
    if (type === "network" && this._networkLayer && !this._networkLayer.turnedOn && id !== "test") await this._networkLayer.toggle(true);
    for (let i = 0; i < 20; i++) { if (this._undoPos(type, id) && !(type === "lamp" && this._lampDone === false)) return true; await WAIT(150); }
    return !!this._undoPos(type, id);
  }
}
export { Origin as Methods };
