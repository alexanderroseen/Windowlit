// R1 (PLAN-3D fas R): gemensam redigeringskärna. Första delen: Ångra och Gör om för allt som har ett läge.
// Metoder på kortets klass (this = kortet), som fn/lampor3d.js m.fl. Två listor per kort, bara den här sessionen:
//   _angraLista (läget FÖRE varje ändring) och _gorOmLista (läget före varje ångring). Högst 20 i varje.
// En post är { typ, id, fore } där fore är
//   - ett helt läge ur _angraPos: x/z, läge (vägg/tak/…), höjd, yta, vridning och lampans form, eller
//   - { text, atergor } för sådant som skriver på eget sätt (föremål, Dolda, växter på kartan). atergor() svarar false när det
//     inte gick, annars motsatsen { text, atergor } så att steget kan göras om (true = gjort, men kan inte göras om).
// Alla steg körs i tur och ordning (_angraKo): flera snabba Ctrl+Z hoppar inte över varandra medan lagringen svarar.
const MAX = 20;
const TEXTFALT = /^(INPUT|TEXTAREA|SELECT)$/;
const harEgen = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const liten = (t) => t.charAt(0).toLowerCase() + t.slice(1);

export function beroenden() {}

// { text, atergor } som går att ångra och göra om hur många gånger som helst. bak/fram: async () => lyckades det?
export function vaxelvis(text, bak, fram) {
  return { text, atergor: async () => ((await bak()) ? vaxelvis(text, fram, bak) : false) };
}

class Redigera {
  _redInit(s) {   // knapparna i bilden + Ctrl+Z, Ctrl+Y och Ctrl+Skift+Z (inte i textfält)
    s.querySelector(".angra .ang").addEventListener("click", () => this._angra());
    s.querySelector(".angra .gom").addEventListener("click", () => this._gorOm());
    s.addEventListener("keydown", (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.defaultPrevented || TEXTFALT.test(e.target.tagName || "") || e.target.isContentEditable) return;
      const t = e.key.toLowerCase(), om = t === "y" || (t === "z" && e.shiftKey);
      if (!om && t !== "z") return;
      if (!((om ? this._gorOmLista : this._angraLista) || []).length) return;
      e.preventDefault(); if (om) this._gorOm(); else this._angra();
    });
  }

  _redMesh(typ, id) {
    const m = typ === "nat" ? this._natLager && this._natLager.mesh : typ === "zb" ? this._zbMesh : typ === "ent" ? this._entMesh : typ === "vaxt" ? this._vaxtMesh : null;
    return (m && m.get(id)) || null;
  }

  // std i ett läge = inget var sparat och inget var ändrat: Ångra tar då bort det sparade läget i stället för att låsa det.
  // _redRord = det som ändrats sedan huset byggdes; behövs för att lagringen hinner svara först efter en stund.
  _redOrord(typ, id, sparad) { return !sparad && !(this._redRord && this._redRord.has(`${typ}|${id}`)); }
  _redStd(typ, id) { if (this._redRord) this._redRord.delete(`${typ}|${id}`); }   // står på sitt automatiska läge igen

  // ---------- läget nu ----------
  _angraPos(typ, id) {
    if (typ === "lamp") {
      const L = this._lampM && this._lampM.get(id); if (!L) return null;
      this._lampGrund(L);
      const q = L.meshes[0].position, p = { x: L.c0.x + q.x, z: L.c0.z + q.z, lage: L.lage, h: L.h, pa: L.pa };
      const sl = this._slingLaget(id); if (sl) p.slinga = sl;   // fn/slinga.js
      p.std = this._redOrord(typ, id, harEgen(this._lampPos, id));   // stod där modellen ritar den: Ångra tar bort det sparade läget
      if (this._nyaL && this._nyaL[id]) p.form = { ...((this._lampModVal || {})[id] || {}) };
      return p;
    }
    const m = this._redMesh(typ, id); if (!m) return null;
    const u = m.userData, p = { x: m.position.x, z: m.position.z, typ: u.typ };
    if (typ === "ent") Object.assign(p, { y: u.y, p: u.p ? { ...u.p } : null, std: this._redOrord(typ, id, u.plats === "sparad") });
    else if (typ === "zb") { const d = this._zbData[id] || {}; Object.assign(p, { pct: d.pct, ej: d.ej, std: this._redOrord(typ, id, d.sparad) }); }
    else if (typ === "nat") { p.y = m.position.y; p.std = id !== "prov" && this._redOrord(typ, id, harEgen(this._natLager.pos, id)); }
    else p.std = this._redOrord(typ, id, harEgen(this._vaxtPos, id));
    if (typ !== "ent") p.rikt = this._vridAv(typ, id);
    return p;
  }

  // ---------- tillbaka till ett läge; svarar om det gick att spara ----------
  async _redSatt(typ, id, f) {
    if (f.std) this._redStd(typ, id); else (this._redRord ||= new Set()).add(`${typ}|${id}`);
    if (typ === "lamp") {
      let L = this._lampM && this._lampM.get(id), ok = true; if (!L) return false;
      if (f.slinga) {
        const ny = L.nyL && !f.slinga.form; this._slingSatt(id, f.slinga.form); L = this._lampM.get(id);
        if (ny) { try { await this._lampSkriv((pos) => { delete pos[id]; }, "sg_utelampor_pos"); } catch (e) { ok = false; } }   // tillbaka till den raka formen: den sparas i sg_lampor_pos
      }
      if (f.form && this._nyaL && this._nyaL[id] && ((this._lampModFel && this._lampModFel.has(id)) || JSON.stringify(f.form) !== JSON.stringify((this._lampModVal || {})[id] || {}))) ok = await this._lampModSatt(id, { ...f.form });
      if (!L.ute) Object.assign(L, { lage: f.lage, h: f.h, pa: f.pa, saknas: false });
      this._lampSatt(id, f.x, f.z); this._ritaNu();
      if (f.std) { try { await this._lampSkriv((pos) => { delete pos[id]; }, this._lampNyckel(id)); } catch (e) { ok = false; } }
      else ok = (await this._lampSpara(id)) && ok;
      if (this._lampVald === id) this._visaLamp(id);
      return ok;
    }
    const m = this._redMesh(typ, id); if (!m) return false;
    if (typ !== "ent" && Number.isFinite(f.rikt) && f.rikt !== this._vridAv(typ, id)) { this._vridSatt(typ, id, f.rikt); this._vridSpara(typ, id); }
    if (typ === "nat") { if (Number.isFinite(f.y)) m.position.y = f.y; this._natLager.dra(id, f); m.userData.typ = f.typ; this._ritaNu(); if (f.std) return this._natLager.glom(id); return id === "prov" ? (await this._natLager.spara(id), true) : this._natLager.spara(id); }
    if (typ === "ent") {
      const u = m.userData; let ok = true;
      if (u.plats === "kopplad") return false;
      if (f.std) { try { await this._entSkriv((pos) => { delete pos[id]; }); this._entTillStd(m); } catch (e) { ok = false; } }
      else {
        m.position.set(f.x, f.y, f.z); u.y = f.y; u.p = f.p ? { ...f.p } : null;
        if (u.p) { this._entPlacera(m, false); ok = await this._entSparaLage(id); } else ok = await this._entSpara(id);
      }
      this._ritaNu(); if (this._entVald === id) this._visaEnt(id);
      return ok;
    }
    m.position.x = f.x; m.position.z = f.z; if (typ === "vaxt") this._alltidUppdatera(); this._ritaNu();
    if (f.std) {
      try {
        if (typ === "vaxt") this._vaxtPos = await this._vaxtSkrivPos(id, undefined);
        else { await this._andra("sg_zigbee_pos", (pos) => { delete pos[id]; }); Object.assign(this._zbData[id], { pct: f.pct, ej: f.ej, sparad: false }); if (this._zbNat) this._zbNat.omrita(); if (this._zbVald === id) this._visaZb(id); }
        return true;
      } catch (e) { return false; }
    }
    return typ === "zb" ? this._zbSpara(id) : this._vaxtSpara(id, false);
  }

  _redFokus() {   // panelen ritas om under Ångra och tar fokus till ✕: lägg tillbaka det där det var
    const a = this.shadowRoot.activeElement, nyckel = a && this._panel.contains(a) && a.dataset.key;
    return () => {
      const nu = this.shadowRoot.activeElement; if (!a || nu === a || (nu && !nu.matches(".panel .x"))) return;   // användaren har själv gått vidare
      const f = a.isConnected ? a : nyckel && [...this._panel.querySelectorAll("[data-key]")].find((x) => x.dataset.key === nyckel);
      if (f) f.focus({ preventScroll: true });
    };
  }

  // ---------- listorna ----------
  _angraNotera(typ, id, fore, gjort) {   // gjort = "Vred", "Ändrade läget för" … (standard: Flyttade)
    if (!fore) return;
    const L = this._angraLista || (this._angraLista = []);
    L.push({ typ, id, fore, gjort }); if (L.length > MAX) L.shift();
    this._redRord ||= new Set(); if (!fore.atergor) this._redRord.add(`${typ}|${id}`); this._angraStegS = null;   // lås, dölj och grupper är ingen flytt av just id
    this._angraNr = (this._angraNr || 0) + 1;
    this._gorOmLista = [];   // en ny ändring: det ångrade går inte längre att göra om
    this._angraVisa();
  }
  _angraSteg(typ, id, gjort) {   // första pilsteget efter en paus sparar läget före; olika slags ändringar blir egna steg
    const nu = Date.now(), s = this._angraStegS;
    if (!s || s.typ !== typ || s.id !== id || s.gjort !== gjort || nu - s.t > 2000) this._angraNotera(typ, id, this._angraPos(typ, id), gjort);
    this._angraStegS = { typ, id, gjort, t: nu };
  }
  _angraRensa(bara) {   // bara = filter för det som ska vara kvar
    for (const k of ["_angraLista", "_gorOmLista"]) this[k] = bara ? (this[k] || []).filter(bara) : [];
    this._angraStegS = null; this._angraRensNr = (this._angraRensNr || 0) + 1; this._angraVisa();
  }
  _angraNamn(typ, id) {
    if ((typ === "lamp" || typ === "ent") && id) { const n = this._namn(id); if (n && n !== id) return n; }
    return { lamp: "lampan", zb: "Zigbee-enheten", vaxt: "växten", ent: "symbolen", nat: "nätverksenheten", fm: "möbeln" }[typ] || "flytten";
  }
  _angraText(a) { return a.fore.text || `${a.gjort || "Flyttade"} ${this._angraNamn(a.typ, a.id)}`; }

  _angraVisa() {
    this._urspSynk();
    const el = this.shadowRoot && this.shadowRoot.querySelector(".angra"); if (!el) return;
    const A = this._angraLista || [], G = this._gorOmLista || [], a = A[A.length - 1], g = G[G.length - 1];
    const ab = el.querySelector(".ang"), gb = el.querySelector(".gom"), fokus = this.shadowRoot.activeElement;
    el.hidden = !a && !g; el.parentElement.classList.toggle("harangra", !el.hidden); ab.hidden = !a; gb.hidden = !g;
    if (a) ab.setAttribute("aria-label", `Ångra: ${liten(this._angraText(a))}`);
    if (g) gb.setAttribute("aria-label", `Gör om: ${liten(this._angraText(g))}`);
    el.querySelector(".angratxt").textContent = a ? `${this._angraText(a)}${A.length > 1 ? ` (${A.length} steg)` : ""}` : g ? `Ångrat: ${liten(this._angraText(g))}` : "";
    if ((fokus === ab && !a) || (fokus === gb && !g)) (a ? ab : g ? gb : this._canvas).focus({ preventScroll: true });   // knappen försvann under fokus
  }

  _angra() { return this._angraKo(false); }
  _gorOm() { return this._angraKo(true); }
  _angraKo(om) {
    if (this._slingE && this._slingE.drag) return Promise.resolve();   // släpp hörnet först
    this._flerKlar();   // pilsteg med flera valda blir ett ångersteg först när de sparas
    const kor = () => this._angraKor(om).catch((e) => { console.warn("sg-hus-3d: ångra", e); this._redSag("Det gick inte. Försök igen."); });
    return (this._angraP = (this._angraP || Promise.resolve()).then(kor));
  }
  _redSag(t) {
    const sr = this.shadowRoot.querySelector(".nav-sr"); if (sr) sr.textContent = t;
    const sam = !this._panel.hidden && this._panel.querySelector(".sam"); if (sam) { sam.textContent = t; return; }   // panelen är öppen: kvittot står där, inte ovanpå rubriken
    this._meddelande(t); clearTimeout(this._redT); this._redT = setTimeout(() => this._meddelande(""), 3000);
  }
  async _angraKor(om) {
    const fran = om ? "_gorOmLista" : "_angraLista", till = om ? "_angraLista" : "_gorOmLista";
    const a = (this[fran] || []).pop(); if (!a) return;
    const plats = this[fran].length, nr = this._angraNr, rens = this._angraRensNr, fokus = this._redFokus();
    this._angraStegS = null;
    const { typ, id, fore, gjort } = a, text = this._angraText(a);
    let mot = null, ok;
    if (fore.atergor) {   // skriver själv och säger själv vad som hände
      ok = await fore.atergor(om);
      if (ok && typeof ok === "object") mot = ok;
    } else {
      this._sparGlom([id]); await this._urspFinns(typ, id);   // fn/ursprung.js
      mot = this._angraPos(typ, id);
      if (!mot) { this._redSag(`${text}: syns inte i 3D just nu och kan inte ändras.`); this._angraVisa(); return; }
      ok = await this._redSatt(typ, id, fore);
      this._redSag(ok ? `${om ? "Gjort om" : "Ångrat"}: ${liten(text)}.` : "Kunde inte spara. Försök igen.");
    }
    this._finFalt(true);   // måtten till väggarna (fn/finjustera.js)
    // listorna läses på nytt: huset kan ha byggts om under tiden (föremål)
    fokus();
    const nytt = nr !== this._angraNr, rensat = !fore.atergor && rens !== this._angraRensNr;   // något ändrades eller huset byggdes om medan lagringen svarade
    if (rensat) { this._angraVisa(); return; }
    if (!ok) { if (!(om && nytt)) (this[fran] ||= []).splice(plats, 0, a); }   // under det som gjorts sedan dess
    else if (mot && !nytt) { const L = (this[till] ||= []); L.push({ typ, id, fore: mot, gjort }); if (L.length > MAX) L.shift(); }
    this._angraVisa();
  }
}
export { Redigera as Metoder };   // kortet lägger metoderna på sin klass
