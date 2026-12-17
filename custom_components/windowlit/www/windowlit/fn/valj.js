// R3a (PLAN-3D fas R): välj, avmarkera, vrid och snäpp på samma sätt för allt som går att placera.
// - Tryck i tomrum eller Esc avmarkerar det valda. Esc mitt i en dragning lägger tillbaka saken.
// - Ett tryck flyttar ingenting: dragningen börjar först efter några pixlar (_valjRort).
// - R vrider 90°, Skift + R 15°, och vinkeln går att skriva i grader. Runda saker säger att de inte behöver vridas.
// - Fäst mot väggar av/på är ett val för både Placera och Inred (_snappAv). Håll Alt för att dra fritt en gång.
// Metoder på kortets klass (this = kortet).
import { FAMILIES } from "./lampmodeller.js";
import { esc } from "../oversikt.js";

const TEXT_FIELD = /^(INPUT|TEXTAREA|SELECT)$/, PULL_PX = { mouse: 4, pen: 6, touch: 8 };
const grad = (v) => ((Math.round(v) % 360) + 360) % 360;
export function dependencies() {}

class Choose {
  _chooseInit(s) {
    const iImage = (e) => e.target === this._canvas || this._panel.contains(e.target) || (this._fmActive && [this._fmActive.panel, this._fmActive.furnish && this._fmActive.furnish.bars].some((x) => x && x.contains(e.target)));   // bilden, panelen och Inreds knappar
    s.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && this._pointAtM) { this._pointAtClose(true); e.preventDefault(); e.stopImmediatePropagation(); return; }   // först menyn (fn/pek.js), sedan det valda
      if (e.key === "Escape" && this._plantDrag && !e.defaultPrevented) { this._chooseCancel(); this._redSaid("Dragningen avbruten."); e.preventDefault(); e.stopImmediatePropagation(); return; }   // även när fokus står i ett fält
      if (e.key === "Escape" && this._slingE && this._slingE.drag && !e.defaultPrevented) { this._slingEsc(); e.preventDefault(); e.stopImmediatePropagation(); return; }
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || this._gaOn || this._fnOpen || TEXT_FIELD.test(e.target.tagName || "") || e.target.isContentEditable || (e.target.closest && e.target.closest("dialog"))) return;
      if (e.key === "Escape") {
        if (this._slingEsc()) { /* fn/slinga.js: draget, ritandet, läget */ }
        else if (!this._entChoosing && this._multiIds()) { this._multiOn = false; this._multiRelease("Bara en är vald."); }
        else if (!this._entChoosing && this._pickedNow()) this._closePanel(true);
        else return;
      } else if (e.key === "Delete") {
        if (!iImage(e) || e.repeat) return;
        const H = this._slingE ? this : this._fmActive && this._fmActive.cornerEd; if (H) H._slingClick("away"); else if (!this._redTakeAway()) return;
      } else if (e.key.toLowerCase() === "r" && iImage(e)) {
        if (!this._chooseTurn(e.shiftKey ? 15 : 90)) return;
      } else return;
      e.preventDefault(); e.stopImmediatePropagation();
    }, { capture: true });
    s.addEventListener("click", (e) => {
      const b = e.target.closest && e.target.closest("[data-valj]"); if (!b) return;
      if (b.dataset.valj === "snap") {
        this._snapOf = !this._snapOf;
        for (const x of s.querySelectorAll('[data-valj="snap"]')) x.setAttribute("aria-pressed", String(!this._snapOf));
        const t = this._snapOf ? "Det du drar fastnar inte längre." : "Det du drar fastnar när det kommer nära.";
        if (this._fmActive && this._fmActive.turnedOn) this._fmActive.notify(t); else this._finSaid(t);
      } else this._chooseTurn(Number(b.dataset.valj));
    });
    const assign = (i) => { const v = Number(String(i.value).replace(",", ".")), now = this._chooseAimDir(); if (now == null) return; if (i.value === "" || !Number.isFinite(v)) { i.value = now; return; } delete i.dataset.borjad; if (grad(v) !== now) this._chooseTurn(grad(v) - now); else i.value = i.defaultValue = now; };
    s.addEventListener("focusout", (e) => { const i = e.target; if (i.dataset && i.dataset.valjGrad && i.dataset.borjad && i.isConnected) assign(i); });   // påbörjat före en omritning (som avståndsfälten)
    s.addEventListener("change", (e) => { if (e.target.dataset && e.target.dataset.valjGrad) assign(e.target); });
    s.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.dataset && e.target.dataset.valjGrad) { e.preventDefault(); assign(e.target); } });
  }

  _pickedNow() {   // det valda i Placera eller Nät, { typ, id } eller null
    if (this._lampMove && this._lampSelected) return { type: "lamp", id: this._lampSelected };
    if (this._entMove && this._entSelected) return { type: "ent", id: this._entSelected };
    if (this._zbMove && this._zbSelected) return { type: "zb", id: this._zbSelected };
    if (this._plantMove && this._plantSelected) return { type: "plantItem", id: this._plantSelected };
    const N = this._networkLayer; return N && N.move && N.selected && N.selected !== "test" ? { type: "network", id: N.selected } : null;
  }
  _choosePlot() { if (this._slingE) return true; if (!this._pickedNow()) return false; this._closePanel(false); return true; }   // ett tryck bredvid: bara avmarkera, tänd inget

  // ---------- sparningar som väntar en stund (pilar, R): en i taget per sort ----------
  _saverLater(sort, id, run, ms = 600) {
    const M = (this._later ||= new Map()), f = M.get(sort); if (f) { clearTimeout(f.t); M.delete(sort); if (f.id !== id) f.run(); }   // en annan sak väntar: spara den nu
    const n = { id, run, t: setTimeout(() => { if (M.get(sort) === n) M.delete(sort); run(); }, ms) }; M.set(sort, n);
  }
  _saverWait(id) {   // ett drag börjar: håll sakens sparningar. Svaret kör dem, utom sorterna som draget självt sparar
    const M = this._later || new Map(), remaining = [];
    for (const [s, f] of [...M]) { clearTimeout(f.t); M.delete(s); if (f.id === id) remaining.push([s, f]); else f.run(); }
    return (except = []) => { for (const [s, f] of remaining.splice(0)) if (!except.includes(s)) f.run(); };
  }
  _saverForget(ids, sorter) {   // något nyare skrivs för ids (Ångra, återställ): deras väntande sparningar ska inte köras
    for (const [s, f] of [...(this._later || [])]) { if (sorter && !sorter.includes(s)) continue; clearTimeout(f.t); this._later.delete(s); if (!ids.includes(f.id)) f.run(); }
  }
  _dragOngoing() { const M = this._later; return !!(this._plantDrag || this._handDrag || (M && (M.has("ent") || M.has("entvrid")))); }

  // ---------- dra ----------
  _chooseWasTouched(d, e) {   // har pekaren rört sig så långt att det är en dragning?
    if (!d.running && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) >= (PULL_PX[e.pointerType] || 4)) d.running = true;
    return d.running;
  }
  _chooseCancel() {
    const d = this._plantDrag; this._plantDrag = null; this._canvas.style.cursor = ""; if (this._finEl) this._finEl.hidden = true;
    if (!d || !d.before || !d.moved) { if (d && d.wait) d.wait(); return; }
    if (d.multi) this._multiReturnTo(d.multi);
    if (d.type === "lamp") this._lampAssign(d.id, d.before.x, d.before.z);
    else if (d.type === "network") { this._networkLayer.pull(d.id, d.before); this._redMesh("network", d.id).userData.type = d.before.type; }
    else { const m = this._redMesh(d.type, d.id); if (m) { m.position.x = d.before.x; m.position.z = d.before.z; if (d.type === "plantItem") this._alwaysUpdate(); } }
    if (d.wait) d.wait();
    this._finField(true); this._drawNow();
  }
  _snapNow(e) { return !this._snapOf && !(e && e.altKey); }

  // ---------- vrid ----------
  _chooseIsTurned(type, id) {
    if (type === "ent") { const m = this._redMesh("ent", id); return !!(m && m.userData.place !== "linked") && this._entCanTurn(); }
    if (type === "lamp") { const L = this._newerL && this._newerL[id], M = this._lampM && this._lampM.get(id); if (M && M.outdoor) return false; const F = L && L.modelRef && FAMILIES[L.modelRef.fam]; return !!F && !!(F.line || F.var === "wall" || F.var === "list"); }
    return this._turnable(type, id);   // FX-c: växter, Zigbee och nät (fn/vrid.js)
  }
  _chooseAimDirOf(type, id) { return grad(type === "ent" ? this._redMesh("ent", id).userData.p.aimDir || 0 : type === "lamp" ? ((this._lampModChoice || {})[id] || {}).aimDir || 0 : this._turnOf(type, id)); }
  _chooseAimDir() {
    const v = this._pickedNow(); if (!v || !this._chooseIsTurned(v.type, v.id)) return null;
    return this._chooseAimDirOf(v.type, v.id);
  }
  _chooseTurn(g) {   // svarar om trycket togs om hand
    const fm = this._fmActive; if (fm && fm.turnedOn && fm.draft && fm.draft.type) { if (!fm.saving) fm.turn(g); return true; }
    const v = this._pickedNow(); if (!v) return false;
    if (this._multiIds()) { this._multiTurn(g); return true; }
    if (!this._chooseIsTurned(v.type, v.id)) { this._finSaid("Den här behöver inte vridas."); return true; }
    if (v.type === "ent") this._entTurn(g); else if (v.type === "lamp") this._lampTurn(v.id, g); else this._turnStepBy(v.type, v.id, g);
    for (const i of this.shadowRoot.querySelectorAll("[data-valj-grad]")) { delete i.dataset.borjad; i.value = i.defaultValue = this._chooseAimDir(); }
    return true;
  }
  _chooseTurnHtml(type, id) {
    if (!this._chooseIsTurned(type, id)) return "";
    const now = this._chooseAimDirOf(type, id);
    const current = this.shadowRoot.activeElement, isWritten = current && current.dataset.valjGrad === id && (current.dataset.borjad || current.value !== current.defaultValue);   // panelen ritas om medan man skriver
    return `<div class="finst" role="group" aria-label="Vrid"><button type="button" data-valj="-15" data-key="vr-" aria-label="Vrid 15 grader tillbaka">−15°</button><button type="button" data-valj="15" data-key="vr+" aria-label="Vrid 15 grader framåt">+15°</button><button type="button" data-valj="90" data-key="vr90" aria-keyshortcuts="R">Vrid 90°</button></div>
      <div class="finav"><label><span>Vinkel (grader)</span><input type="number" inputmode="numeric" step="1" data-valj-grad="${esc(id)}" data-key="vrg"${isWritten ? ' data-borjad="1"' : ""} value="${isWritten ? esc(current.value) : now}"></label></div>`;
  }
  _chooseSnapHtml(text) { return `<div class="finst"><button type="button" data-valj="snap" data-key="snap" aria-pressed="${!this._snapOf}">${text}</button></div>`; }
}
export { Choose as Methods };   // kortet lägger metoderna på sin klass
