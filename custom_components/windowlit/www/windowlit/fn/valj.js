// R3a (PLAN-3D fas R): välj, avmarkera, vrid och snäpp på samma sätt för allt som går att placera.
// - Tryck i tomrum eller Esc avmarkerar det valda. Esc mitt i en dragning lägger tillbaka saken.
// - Ett tryck flyttar ingenting: dragningen börjar först efter några pixlar (_valjRort).
// - R vrider 90°, Skift + R 15°, och vinkeln går att skriva i grader. Runda saker säger att de inte behöver vridas.
// - Fäst mot väggar av/på är ett val för både Placera och Inred (_snappAv). Håll Alt för att dra fritt en gång.
// Metoder på kortets klass (this = kortet).
import { FAMILJER } from "./lampmodeller.js";
import { esc } from "../oversikt.js";

const TEXTFALT = /^(INPUT|TEXTAREA|SELECT)$/, DRA_PX = { mouse: 4, pen: 6, touch: 8 };
const grad = (v) => ((Math.round(v) % 360) + 360) % 360;
export function beroenden() {}

class Valj {
  _valjInit(s) {
    const iBild = (e) => e.target === this._canvas || this._panel.contains(e.target) || (this._fmAktiv && [this._fmAktiv.panel, this._fmAktiv.inred && this._fmAktiv.inred.bar].some((x) => x && x.contains(e.target)));   // bilden, panelen och Inreds knappar
    s.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && this._pekM) { this._pekStang(true); e.preventDefault(); e.stopImmediatePropagation(); return; }   // först menyn (fn/pek.js), sedan det valda
      if (e.key === "Escape" && this._vaxtDrag && !e.defaultPrevented) { this._valjAvbryt(); this._redSag("Dragningen avbruten."); e.preventDefault(); e.stopImmediatePropagation(); return; }   // även när fokus står i ett fält
      if (e.key === "Escape" && this._slingE && this._slingE.drag && !e.defaultPrevented) { this._slingEsc(); e.preventDefault(); e.stopImmediatePropagation(); return; }
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || this._gaPa || this._fnOppen || TEXTFALT.test(e.target.tagName || "") || e.target.isContentEditable || (e.target.closest && e.target.closest("dialog"))) return;
      if (e.key === "Escape") {
        if (this._slingEsc()) { /* fn/slinga.js: draget, ritandet, läget */ }
        else if (!this._entValjer && this._flerIds()) { this._flerPa = false; this._flerSlapp("Bara en är vald."); }
        else if (!this._entValjer && this._valtNu()) this._stangPanel(true);
        else return;
      } else if (e.key === "Delete") {
        if (!iBild(e) || e.repeat) return;
        const H = this._slingE ? this : this._fmAktiv && this._fmAktiv.hornEd; if (H) H._slingKlick("bort"); else if (!this._redTaBort()) return;
      } else if (e.key.toLowerCase() === "r" && iBild(e)) {
        if (!this._valjVrid(e.shiftKey ? 15 : 90)) return;
      } else return;
      e.preventDefault(); e.stopImmediatePropagation();
    }, { capture: true });
    s.addEventListener("click", (e) => {
      const b = e.target.closest && e.target.closest("[data-valj]"); if (!b) return;
      if (b.dataset.valj === "snapp") {
        this._snappAv = !this._snappAv;
        for (const x of s.querySelectorAll('[data-valj="snapp"]')) x.setAttribute("aria-pressed", String(!this._snappAv));
        const t = this._snappAv ? "Det du drar fastnar inte längre." : "Det du drar fastnar när det kommer nära.";
        if (this._fmAktiv && this._fmAktiv.pa) this._fmAktiv.meddela(t); else this._finSag(t);
      } else this._valjVrid(Number(b.dataset.valj));
    });
    const satt = (i) => { const v = Number(String(i.value).replace(",", ".")), nu = this._valjRikt(); if (nu == null) return; if (i.value === "" || !Number.isFinite(v)) { i.value = nu; return; } delete i.dataset.borjad; if (grad(v) !== nu) this._valjVrid(grad(v) - nu); else i.value = i.defaultValue = nu; };
    s.addEventListener("focusout", (e) => { const i = e.target; if (i.dataset && i.dataset.valjGrad && i.dataset.borjad && i.isConnected) satt(i); });   // påbörjat före en omritning (som avståndsfälten)
    s.addEventListener("change", (e) => { if (e.target.dataset && e.target.dataset.valjGrad) satt(e.target); });
    s.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.dataset && e.target.dataset.valjGrad) { e.preventDefault(); satt(e.target); } });
  }

  _valtNu() {   // det valda i Placera eller Nät, { typ, id } eller null
    if (this._lampFlytt && this._lampVald) return { typ: "lamp", id: this._lampVald };
    if (this._entFlytt && this._entVald) return { typ: "ent", id: this._entVald };
    if (this._zbFlytt && this._zbVald) return { typ: "zb", id: this._zbVald };
    if (this._vaxtFlytt && this._vaxtVald) return { typ: "vaxt", id: this._vaxtVald };
    const N = this._natLager; return N && N.flytt && N.vald && N.vald !== "prov" ? { typ: "nat", id: N.vald } : null;
  }
  _valjTomt() { if (this._slingE) return true; if (!this._valtNu()) return false; this._stangPanel(false); return true; }   // ett tryck bredvid: bara avmarkera, tänd inget

  // ---------- sparningar som väntar en stund (pilar, R): en i taget per sort ----------
  _sparSen(sort, id, kor, ms = 600) {
    const M = (this._senare ||= new Map()), f = M.get(sort); if (f) { clearTimeout(f.t); M.delete(sort); if (f.id !== id) f.kor(); }   // en annan sak väntar: spara den nu
    const n = { id, kor, t: setTimeout(() => { if (M.get(sort) === n) M.delete(sort); kor(); }, ms) }; M.set(sort, n);
  }
  _sparVanta(id) {   // ett drag börjar: håll sakens sparningar. Svaret kör dem, utom sorterna som draget självt sparar
    const M = this._senare || new Map(), kvar = [];
    for (const [s, f] of [...M]) { clearTimeout(f.t); M.delete(s); if (f.id === id) kvar.push([s, f]); else f.kor(); }
    return (utom = []) => { for (const [s, f] of kvar.splice(0)) if (!utom.includes(s)) f.kor(); };
  }
  _sparGlom(ids, sorter) {   // något nyare skrivs för ids (Ångra, återställ): deras väntande sparningar ska inte köras
    for (const [s, f] of [...(this._senare || [])]) { if (sorter && !sorter.includes(s)) continue; clearTimeout(f.t); this._senare.delete(s); if (!ids.includes(f.id)) f.kor(); }
  }
  _dragPagar() { const M = this._senare; return !!(this._vaxtDrag || this._handDrag || (M && (M.has("ent") || M.has("entvrid")))); }

  // ---------- dra ----------
  _valjRort(d, e) {   // har pekaren rört sig så långt att det är en dragning?
    if (!d.igang && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) >= (DRA_PX[e.pointerType] || 4)) d.igang = true;
    return d.igang;
  }
  _valjAvbryt() {
    const d = this._vaxtDrag; this._vaxtDrag = null; this._canvas.style.cursor = ""; if (this._finEl) this._finEl.hidden = true;
    if (!d || !d.fore || !d.flyttad) { if (d && d.vant) d.vant(); return; }
    if (d.fler) this._flerTillbaka(d.fler);
    if (d.typ === "lamp") this._lampSatt(d.id, d.fore.x, d.fore.z);
    else if (d.typ === "nat") { this._natLager.dra(d.id, d.fore); this._redMesh("nat", d.id).userData.typ = d.fore.typ; }
    else { const m = this._redMesh(d.typ, d.id); if (m) { m.position.x = d.fore.x; m.position.z = d.fore.z; if (d.typ === "vaxt") this._alltidUppdatera(); } }
    if (d.vant) d.vant();
    this._finFalt(true); this._ritaNu();
  }
  _snappNu(e) { return !this._snappAv && !(e && e.altKey); }

  // ---------- vrid ----------
  _valjVrids(typ, id) {
    if (typ === "ent") { const m = this._redMesh("ent", id); return !!(m && m.userData.plats !== "kopplad") && this._entKanVrida(); }
    if (typ === "lamp") { const L = this._nyaL && this._nyaL[id], M = this._lampM && this._lampM.get(id); if (M && M.ute) return false; const F = L && L.modell && FAMILJER[L.modell.fam]; return !!F && !!(F.linje || F.var === "vagg" || F.var === "list"); }
    return this._vridbar(typ, id);   // FX-c: växter, Zigbee och nät (fn/vrid.js)
  }
  _valjRiktAv(typ, id) { return grad(typ === "ent" ? this._redMesh("ent", id).userData.p.rikt || 0 : typ === "lamp" ? ((this._lampModVal || {})[id] || {}).rikt || 0 : this._vridAv(typ, id)); }
  _valjRikt() {
    const v = this._valtNu(); if (!v || !this._valjVrids(v.typ, v.id)) return null;
    return this._valjRiktAv(v.typ, v.id);
  }
  _valjVrid(g) {   // svarar om trycket togs om hand
    const fm = this._fmAktiv; if (fm && fm.pa && fm.utkast && fm.utkast.typ) { if (!fm.sparar) fm.vrid(g); return true; }
    const v = this._valtNu(); if (!v) return false;
    if (this._flerIds()) { this._flerVrid(g); return true; }
    if (!this._valjVrids(v.typ, v.id)) { this._finSag("Den här behöver inte vridas."); return true; }
    if (v.typ === "ent") this._entVrid(g); else if (v.typ === "lamp") this._lampVrid(v.id, g); else this._vridStega(v.typ, v.id, g);
    for (const i of this.shadowRoot.querySelectorAll("[data-valj-grad]")) { delete i.dataset.borjad; i.value = i.defaultValue = this._valjRikt(); }
    return true;
  }
  _valjVridHtml(typ, id) {
    if (!this._valjVrids(typ, id)) return "";
    const nu = this._valjRiktAv(typ, id);
    const akt = this.shadowRoot.activeElement, skrivs = akt && akt.dataset.valjGrad === id && (akt.dataset.borjad || akt.value !== akt.defaultValue);   // panelen ritas om medan man skriver
    return `<div class="finst" role="group" aria-label="Vrid"><button type="button" data-valj="-15" data-key="vr-" aria-label="Vrid 15 grader tillbaka">−15°</button><button type="button" data-valj="15" data-key="vr+" aria-label="Vrid 15 grader framåt">+15°</button><button type="button" data-valj="90" data-key="vr90" aria-keyshortcuts="R">Vrid 90°</button></div>
      <div class="finav"><label><span>Vinkel (grader)</span><input type="number" inputmode="numeric" step="1" data-valj-grad="${esc(id)}" data-key="vrg"${skrivs ? ' data-borjad="1"' : ""} value="${skrivs ? esc(akt.value) : nu}"></label></div>`;
  }
  _valjSnappHtml(text) { return `<div class="finst"><button type="button" data-valj="snapp" data-key="snapp" aria-pressed="${!this._snappAv}">${text}</button></div>`; }
}
export { Valj as Metoder };   // kortet lägger metoderna på sin klass
