// R8 (PLAN-3D fas R, R-6/R-15): "Återställ automatiskt läge" för växter, Zigbee-enheter och nätverksenheter, som lampor och
// symboler redan har. Knappen ligger i den gemensamma flyttrutan (fn/finjustera.js _finHtml) och syns när det finns ett eget läge.
// Metoder på kortets klass (this = kortet).
import { esc } from "../oversikt.js";
const har = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const VANTA = (ms) => new Promise((r) => setTimeout(r, ms));
export function beroenden() {}

class Ursprung {
  _urspInit(s) { s.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-ursp]"); if (b) { e.stopPropagation(); this._ursprung(b.dataset.ursp, b.dataset.id); } }, { capture: true }); }
  _urspKan(typ, id) {   // finns ett automatiskt läge att gå tillbaka till?
    if (!this.arAdmin() || id === "prov") return false;
    if (typ === "vaxt") return this._vaxtKopplad(id) || !!((this._vaxtFil && this._vaxtFil.vaxter) || []).find((v) => v.id === id && v.gissning);
    if (typ === "nat") { const n = this._natLager && this._natLager.nat && this._natLager.nat.noder.find((q) => q.id === id); return !!n && !n.manuell; }
    return typ === "zb" && !!(this._zbData && this._zbData[id]);
  }
  _urspFlyttad(typ, id) { return !this._redOrord(typ, id, typ === "vaxt" ? har(this._vaxtPos, id) : typ === "zb" ? this._zbData[id].sparad : har(this._natLager.pos, id)); }
  _urspHtml(typ, id) { return this._urspKan(typ, id) ? `<button type="button" class="alla" data-ursp="${typ}" data-id="${esc(id)}" data-key="ursp"${this._urspFlyttad(typ, id) ? "" : " hidden"}>Återställ automatiskt läge</button>` : ""; }
  _urspSynk() {   // efter drag, pilar och Ångra (fn/redigera.js _angraVisa): panelen ritas inte alltid om
    const b = this._panel && !this._panel.hidden && this._panel.querySelector("[data-ursp]"); if (!b || !this._urspKan(b.dataset.ursp, b.dataset.id)) return;
    b.hidden = !this._urspFlyttad(b.dataset.ursp, b.dataset.id);
  }
  async _ursprung(typ, id) {
    if (this._urspPagar || !this._urspKan(typ, id) || this._lasStopp(typ, id)) return;
    const fore = this._angraPos(typ, id); if (!fore) return;
    this._urspPagar = true; this._sparGlom([id], [typ]);
    let ok = true;
    try {
      if (typ === "vaxt") {
        if (this._vaxtKopplad(id) && !((this._vaxtFil && this._vaxtFil.vaxter) || []).some((v) => v.id === id && v.gissning)) await this._vaxtSattPos(id, this._urspTrad(id)); else await this._vaxtSattPos(id, undefined);
      } else if (typ === "zb") { await this._andra("sg_zigbee_pos", (pos) => { delete pos[id]; }); await this._zigbee(true, true); if (this._zbNat) this._zbNat.omrita(); }
      else { ok = await this._natLager.glom(id); if (ok) this._natLager.rita(); }
    } catch (e) { ok = false; this._fel("tillbaka till automatiskt läge", e); }
    this._urspPagar = false;
    if (ok) { this._angraNotera(typ, id, fore, "Återställde"); this._redStd(typ, id); }
    if (typ === "vaxt") this._visaVaxt(id); else if (typ === "zb") this._visaZb(id); else this._natLager.visa(id);
    this._finSag(ok ? "Tillbaka på sitt automatiska läge." : "Kunde inte spara. Försök igen."); this._ritaNu();
  }
  _urspTrad(id) { const a = (this._data.alltid || {})[id], t = (this._data.trad || []).find((q) => q.vaxt === id); return a ? [a.x0, a.z0] : [t.x, t.z]; }   // träd utan gissning i registret: där modellen ritar det

  // Ångra strax efter att huset byggts om (en möbel sparades): lagren läses in igen, och ett släckt lager slås på
  async _urspFinns(typ, id) {
    if (this._angraPos(typ, id) && !(typ === "lamp" && this._lampKlar === false)) return true;
    if (typ === "zb" && !this._zbPa) await this._zigbee(true, true);
    if (typ === "vaxt" && !this._vaxtPa) await this._vaxter(true);
    if (typ === "nat" && this._natLager && !this._natLager.pa && id !== "prov") await this._natLager.vaxla(true);
    for (let i = 0; i < 20; i++) { if (this._angraPos(typ, id) && !(typ === "lamp" && this._lampKlar === false)) return true; await VANTA(150); }
    return !!this._angraPos(typ, id);
  }
}
export { Ursprung as Metoder };
