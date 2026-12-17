// R1 (PLAN-3D fas R): gemensam redigeringskärna. Första delen: Ångra och Gör om för allt som har ett läge.
// Metoder på kortets klass (this = kortet), som fn/lampor3d.js m.fl. Två listor per kort, bara den här sessionen:
//   _angraLista (läget FÖRE varje ändring) och _gorOmLista (läget före varje ångring). Högst 20 i varje.
// En post är { typ, id, fore } där fore är
//   - ett helt läge ur _angraPos: x/z, läge (vägg/tak/…), höjd, yta, vridning och lampans form, eller
//   - { text, atergor } för sådant som skriver på eget sätt (föremål, Dolda, växter på kartan). atergor() svarar false när det
//     inte gick, annars motsatsen { text, atergor } så att steget kan göras om (true = gjort, men kan inte göras om).
// Alla steg körs i tur och ordning (_angraKo): flera snabba Ctrl+Z hoppar inte över varandra medan lagringen svarar.
const MAX = 20;
const TEXT_FIELD = /^(INPUT|TEXTAREA|SELECT)$/;
const hasOwn = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const small = (t) => t.charAt(0).toLowerCase() + t.slice(1);

export function dependencies() {}

// { text, atergor } som går att ångra och göra om hur många gånger som helst. bak/fram: async () => lyckades det?
export function alternating(text, rear, forward) {
  return { text, restore: async () => ((await rear()) ? alternating(text, forward, rear) : false) };
}

class Edit {
  _redInit(s) {   // knapparna i bilden + Ctrl+Z, Ctrl+Y och Ctrl+Skift+Z (inte i textfält)
    s.querySelector(".angra .ang").addEventListener("click", () => this._undo());
    s.querySelector(".angra .gom").addEventListener("click", () => this._doAbout());
    s.addEventListener("keydown", (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.defaultPrevented || TEXT_FIELD.test(e.target.tagName || "") || e.target.isContentEditable) return;
      const t = e.key.toLowerCase(), about = t === "y" || (t === "z" && e.shiftKey);
      if (!about && t !== "z") return;
      if (!((about ? this._doAboutList : this._undoList) || []).length) return;
      e.preventDefault(); if (about) this._doAbout(); else this._undo();
    });
  }

  _redMesh(type, id) {
    const m = type === "network" ? this._networkLayer && this._networkLayer.mesh : type === "zb" ? this._zbMesh : type === "ent" ? this._entMesh : type === "plantItem" ? this._plantMesh : null;
    return (m && m.get(id)) || null;
  }

  // std i ett läge = inget var sparat och inget var ändrat: Ångra tar då bort det sparade läget i stället för att låsa det.
  // _redRord = det som ändrats sedan huset byggdes; behövs för att lagringen hinner svara först efter en stund.
  _redUntouched(type, id, saved) { return !saved && !(this._redTouched && this._redTouched.has(`${type}|${id}`)); }
  _redStd(type, id) { if (this._redTouched) this._redTouched.delete(`${type}|${id}`); }   // står på sitt automatiska läge igen

  // ---------- läget nu ----------
  _undoPos(type, id) {
    if (type === "lamp") {
      const L = this._lampM && this._lampM.get(id); if (!L) return null;
      this._lampGround(L);
      const q = L.meshes[0].position, p = { x: L.c0.x + q.x, z: L.c0.z + q.z, modeKey: L.modeKey, h: L.h, turnedOn: L.turnedOn };
      const sl = this._slingTheMode(id); if (sl) p.lightString = sl;   // fn/slinga.js
      p.std = this._redUntouched(type, id, hasOwn(this._lampPos, id));   // stod där modellen ritar den: Ångra tar bort det sparade läget
      if (this._newerL && this._newerL[id]) p.form = { ...((this._lampModChoice || {})[id] || {}) };
      return p;
    }
    const m = this._redMesh(type, id); if (!m) return null;
    const u = m.userData, p = { x: m.position.x, z: m.position.z, type: u.type };
    if (type === "ent") Object.assign(p, { y: u.y, p: u.p ? { ...u.p } : null, std: this._redUntouched(type, id, u.place === "saved") });
    else if (type === "zb") { const d = this._zbData[id] || {}; Object.assign(p, { pct: d.pct, not: d.not, std: this._redUntouched(type, id, d.saved) }); }
    else if (type === "network") { p.y = m.position.y; p.std = id !== "test" && this._redUntouched(type, id, hasOwn(this._networkLayer.pos, id)); }
    else p.std = this._redUntouched(type, id, hasOwn(this._plantPos, id));
    if (type !== "ent") p.aimDir = this._turnOf(type, id);
    return p;
  }

  // ---------- tillbaka till ett läge; svarar om det gick att spara ----------
  async _redAssign(type, id, f) {
    if (f.std) this._redStd(type, id); else (this._redTouched ||= new Set()).add(`${type}|${id}`);
    if (type === "lamp") {
      let L = this._lampM && this._lampM.get(id), ok = true; if (!L) return false;
      if (f.lightString) {
        const fresh = L.newL && !f.lightString.form; this._slingAssign(id, f.lightString.form); L = this._lampM.get(id);
        if (fresh) { try { await this._lampWrite((pos) => { delete pos[id]; }, "sg_utelampor_pos"); } catch (e) { ok = false; } }   // tillbaka till den raka formen: den sparas i sg_lampor_pos
      }
      if (f.form && this._newerL && this._newerL[id] && ((this._lampModError && this._lampModError.has(id)) || JSON.stringify(f.form) !== JSON.stringify((this._lampModChoice || {})[id] || {}))) ok = await this._lampModAssign(id, { ...f.form });
      if (!L.outdoor) Object.assign(L, { modeKey: f.modeKey, h: f.h, turnedOn: f.turnedOn, missing: false });
      this._lampAssign(id, f.x, f.z); this._drawNow();
      if (f.std) { try { await this._lampWrite((pos) => { delete pos[id]; }, this._lampKey(id)); } catch (e) { ok = false; } }
      else ok = (await this._lampSave(id)) && ok;
      if (this._lampSelected === id) this._showLamp(id);
      return ok;
    }
    const m = this._redMesh(type, id); if (!m) return false;
    if (type !== "ent" && Number.isFinite(f.aimDir) && f.aimDir !== this._turnOf(type, id)) { this._turnAssign(type, id, f.aimDir); this._turnSave(type, id); }
    if (type === "network") { if (Number.isFinite(f.y)) m.position.y = f.y; this._networkLayer.pull(id, f); m.userData.type = f.type; this._drawNow(); if (f.std) return this._networkLayer.forget(id); return id === "test" ? (await this._networkLayer.save(id), true) : this._networkLayer.save(id); }
    if (type === "ent") {
      const u = m.userData; let ok = true;
      if (u.place === "linked") return false;
      if (f.std) { try { await this._entWrite((pos) => { delete pos[id]; }); this._entToStd(m); } catch (e) { ok = false; } }
      else {
        m.position.set(f.x, f.y, f.z); u.y = f.y; u.p = f.p ? { ...f.p } : null;
        if (u.p) { this._entPutAt(m, false); ok = await this._entSaveMode(id); } else ok = await this._entSave(id);
      }
      this._drawNow(); if (this._entSelected === id) this._showEnt(id);
      return ok;
    }
    m.position.x = f.x; m.position.z = f.z; if (type === "plantItem") this._alwaysUpdate(); this._drawNow();
    if (f.std) {
      try {
        if (type === "plantItem") this._plantPos = await this._plantWritePos(id, undefined);
        else { await this._others("sg_zigbee_pos", (pos) => { delete pos[id]; }); Object.assign(this._zbData[id], { pct: f.pct, not: f.not, saved: false }); if (this._zbNetwork) this._zbNetwork.redraw(); if (this._zbSelected === id) this._showZb(id); }
        return true;
      } catch (e) { return false; }
    }
    return type === "zb" ? this._zbSave(id) : this._plantSave(id, false);
  }

  _redFocus() {   // panelen ritas om under Ångra och tar fokus till ✕: lägg tillbaka det där det var
    const a = this.shadowRoot.activeElement, keyName = a && this._panel.contains(a) && a.dataset.key;
    return () => {
      const now = this.shadowRoot.activeElement; if (!a || now === a || (now && !now.matches(".panel .x"))) return;   // användaren har själv gått vidare
      const f = a.isConnected ? a : keyName && [...this._panel.querySelectorAll("[data-key]")].find((x) => x.dataset.key === keyName);
      if (f) f.focus({ preventScroll: true });
    };
  }

  // ---------- listorna ----------
  _undoNote(type, id, before, performed) {   // gjort = "Vred", "Ändrade läget för" … (standard: Flyttade)
    if (!before) return;
    const L = this._undoList || (this._undoList = []);
    L.push({ type, id, before, performed }); if (L.length > MAX) L.shift();
    this._redTouched ||= new Set(); if (!before.restore) this._redTouched.add(`${type}|${id}`); this._undoStepS = null;   // lås, dölj och grupper är ingen flytt av just id
    this._undoNr = (this._undoNr || 0) + 1;
    this._doAboutList = [];   // en ny ändring: det ångrade går inte längre att göra om
    this._undoShow();
  }
  _undoStep(type, id, performed) {   // första pilsteget efter en paus sparar läget före; olika slags ändringar blir egna steg
    const now = Date.now(), s = this._undoStepS;
    if (!s || s.type !== type || s.id !== id || s.performed !== performed || now - s.t > 2000) this._undoNote(type, id, this._undoPos(type, id), performed);
    this._undoStepS = { type, id, performed, t: now };
  }
  _undoClear(only) {   // bara = filter för det som ska vara kvar
    for (const k of ["_undoList", "_doAboutList"]) this[k] = only ? (this[k] || []).filter(only) : [];
    this._undoStepS = null; this._undoCleanNr = (this._undoCleanNr || 0) + 1; this._undoShow();
  }
  _undoName(type, id) {
    if ((type === "lamp" || type === "ent") && id) { const n = this._name(id); if (n && n !== id) return n; }
    return { lamp: "lampan", zb: "Zigbee-enheten", plantItem: "växten", ent: "symbolen", network: "nätverksenheten", fm: "möbeln" }[type] || "flytten";
  }
  _undoText(a) { return a.before.text || `${a.performed || "Flyttade"} ${this._undoName(a.type, a.id)}`; }

  _undoShow() {
    this._origSync();
    const el = this.shadowRoot && this.shadowRoot.querySelector(".angra"); if (!el) return;
    const A = this._undoList || [], G = this._doAboutList || [], a = A[A.length - 1], g = G[G.length - 1];
    const ab = el.querySelector(".ang"), gb = el.querySelector(".gom"), focus = this.shadowRoot.activeElement;
    el.hidden = !a && !g; el.parentElement.classList.toggle("harangra", !el.hidden); ab.hidden = !a; gb.hidden = !g;
    if (a) ab.setAttribute("aria-label", `Ångra: ${small(this._undoText(a))}`);
    if (g) gb.setAttribute("aria-label", `Gör om: ${small(this._undoText(g))}`);
    el.querySelector(".angratxt").textContent = a ? `${this._undoText(a)}${A.length > 1 ? ` (${A.length} steg)` : ""}` : g ? `Ångrat: ${small(this._undoText(g))}` : "";
    if ((focus === ab && !a) || (focus === gb && !g)) (a ? ab : g ? gb : this._canvas).focus({ preventScroll: true });   // knappen försvann under fokus
  }

  _undo() { return this._undoKo(false); }
  _doAbout() { return this._undoKo(true); }
  _undoKo(about) {
    if (this._slingE && this._slingE.drag) return Promise.resolve();   // släpp hörnet först
    this._multiDone();   // pilsteg med flera valda blir ett ångersteg först när de sparas
    const run = () => this._undoRun(about).catch((e) => { console.warn("sg-hus-3d: ångra", e); this._redSaid("Det gick inte. Försök igen."); });
    return (this._undoP = (this._undoP || Promise.resolve()).then(run));
  }
  _redSaid(t) {
    const sr = this.shadowRoot.querySelector(".nav-sr"); if (sr) sr.textContent = t;
    const sam = !this._panel.hidden && this._panel.querySelector(".sam"); if (sam) { sam.textContent = t; return; }   // panelen är öppen: kvittot står där, inte ovanpå rubriken
    this._message(t); clearTimeout(this._redT); this._redT = setTimeout(() => this._message(""), 3000);
  }
  async _undoRun(about) {
    const from = about ? "_doAboutList" : "_undoList", to = about ? "_undoList" : "_doAboutList";
    const a = (this[from] || []).pop(); if (!a) return;
    const place = this[from].length, nr = this._undoNr, clean = this._undoCleanNr, focus = this._redFocus();
    this._undoStepS = null;
    const { type, id, before, performed } = a, text = this._undoText(a);
    let against = null, ok;
    if (before.restore) {   // skriver själv och säger själv vad som hände
      ok = await before.restore(about);
      if (ok && typeof ok === "object") against = ok;
    } else {
      this._saverForget([id]); await this._origExists(type, id);   // fn/ursprung.js
      against = this._undoPos(type, id);
      if (!against) { this._redSaid(`${text}: syns inte i 3D just nu och kan inte ändras.`); this._undoShow(); return; }
      ok = await this._redAssign(type, id, before);
      this._redSaid(ok ? `${about ? "Gjort om" : "Ångrat"}: ${small(text)}.` : "Kunde inte spara. Försök igen.");
    }
    this._finField(true);   // måtten till väggarna (fn/finjustera.js)
    // listorna läses på nytt: huset kan ha byggts om under tiden (föremål)
    focus();
    const newItem = nr !== this._undoNr, cleared = !before.restore && clean !== this._undoCleanNr;   // något ändrades eller huset byggdes om medan lagringen svarade
    if (cleared) { this._undoShow(); return; }
    if (!ok) { if (!(about && newItem)) (this[from] ||= []).splice(place, 0, a); }   // under det som gjorts sedan dess
    else if (against && !newItem) { const L = (this[to] ||= []); L.push({ type, id, before: against, performed }); if (L.length > MAX) L.shift(); }
    this._undoShow();
  }
}
export { Edit as Methods };   // kortet lägger metoderna på sin klass
