// R4b (PLAN-3D fas R): välj flera i Placera och Nät och flytta, vrid, lås eller dölj dem tillsammans.
// - Skift eller Ctrl + tryck lägger till och tar bort. Skift + dra i tomrum ritar en ruta. Knappen "Välj flera" ger samma sak med finger
//   och tangentbord: då lägger varje tryck till. Esc släpper gruppen först, sedan det valda.
// - Alla i gruppen är av samma sort (det läge som är öppet). Låsta saker och symboler som följer ett föremål kan inte vara med.
// - En gruppändring är ett ångersteg. Skrivningarna går en i taget genom _flerKo, via _redSatt (fn/redigera.js).
// Metoder på kortets klass (this = kortet).
import { esc, stilEl } from "../oversikt.js";
import { vaxelvis } from "./redigera.js";
import { listaKort } from "./sprak.js";   // HX-3d4: "A, B och N till" på HA-språket

const SORT = { lamp: "lampor", ent: "symboler", zb: "Zigbee-enheter", vaxt: "växter", nat: "nätverksenheter" };
const CSS = `.flr{position:absolute;inset:0;overflow:hidden;pointer-events:none}.flr[hidden]{display:none}
  .flr i{position:absolute;left:0;top:0;width:46px;height:46px;margin:-23px 0 0 -23px;box-sizing:border-box;border:3px solid var(--sg-aktiv);border-radius:50%;box-shadow:0 0 0 2px #111,inset 0 0 0 2px #111}
  .flr i::after{content:"✓";position:absolute;right:-8px;top:-8px;width:20px;height:20px;border-radius:50%;display:grid;place-items:center;background:var(--sg-aktiv);color:var(--sg-aktiv-text);border:1.5px solid #111;font:700 13px/1 system-ui,sans-serif}
  .flr b{position:absolute;border:2px dashed #fff;outline:2px solid #111;background:rgba(255,210,122,.15)}`;
export function beroenden() {}

class Flera {
  _flerIds() {
    const f = this._fler, v = f && this._valtNu();
    if (f) for (const i of f.ids) if (this._arLast(f.typ, i) || this._arDold(f.typ, i) || !this._finPlats(f.typ, i)) f.ids.delete(i);   // låst, dold eller borta sedan den valdes
    return f && v && f.typ === v.typ && f.ids.has(v.id) && f.ids.size > 1 ? [...f.ids] : null;   // gruppen, eller null när bara en är vald
  }
  _flerNamn(typ, id) {
    const d = typ === "zb" ? (this._zbData || {})[id] : typ === "vaxt" ? (this._vaxtData || {})[id] : typ === "nat" ? ((this._natLager.nat || {}).noder || []).find((n) => n.id === id) : null;
    return typ === "lamp" || typ === "ent" ? this._namn(id) || id : (d && d.namn) || id;
  }
  _flerKan(typ, id) {   // "" = kan vara med, annars varför inte
    if (id === "prov") return "Provnoden flyttas för sig.";
    if (this._arLast(typ, id)) return `${this._flerNamn(typ, id)} är låst och kan inte vara med.`;
    const m = typ === "ent" && this._redMesh("ent", id); if (m && m.userData.plats === "kopplad") return `${this._flerNamn(typ, id)} följer ett föremål och kan inte vara med.`;
    return "";
  }
  _flerVisa(typ, id) { if (typ === "lamp") this._visaLamp(id); else if (typ === "ent") this._visaEnt(id); else if (typ === "zb") this._visaZb(id); else if (typ === "vaxt") this._visaVaxt(id); else this._natLager.visa(id); }
  _flerSlapp(sag) { this._flerKlar(); this._fler = null; const v = this._valtNu(); if (v) this._flerVisa(v.typ, v.id); if (sag) this._finSag(sag); this._ritaNu(); }

  // ---------- välja ----------
  _flerSyn(typ, id) {   // panelen ritas för id: håll gruppen i fas med det valda
    if (this._fler && (this._fler.typ !== typ || (!this._fler.ids.has(id) && !this._flerPa))) { this._flerKlar(); this._fler = null; }
    if (this._flerPa && !this._flerKan(typ, id)) { const f = (this._fler ||= { typ, ids: new Set() }); if (!f.ids.has(id)) { this._flerKlar(); f.ids.add(id); } }
  }
  _flerTryck(e, typ, id) {   // tryck på en symbol: svarar om trycket bara ändrade gruppen
    const v = this._valtNu(), lagg = e.shiftKey || e.ctrlKey || e.metaKey;
    if (v && v.typ !== typ && (lagg || this._flerPa) && this._flerIds()) { this._meddelande(`En grupp kan bara ha en sort – gruppen med ${SORT[v.typ]} släpps och ${this._flerNamn(typ, id)} väljs.`); setTimeout(() => this._meddelande(""), 4000); }   // NAV-N4d: Allt
    if (!v || v.typ !== typ || !(lagg || this._flerPa)) return false;
    if (v.id === id && !this._flerIds()) return false;
    const med = this._fler && this._fler.ids.has(id), nej = !med && (this._flerKan(typ, id) || this._flerKan(typ, v.id)); if (nej) { this._finSag(nej); return true; }
    if (!lagg) return false;   // "Välj flera": tas om hand när fingret släpps (dra ska flytta gruppen)
    this._flerVaxla(typ, id); return true;
  }
  _flerVaxla(typ, id) {
    const v = this._valtNu(); this._flerKlar();
    const f = (this._fler ||= { typ, ids: new Set([v.id]) }); if (f.ids.has(id) && f.ids.size === 1) return this._flerVisa(typ, id);
    if (f.ids.has(id)) f.ids.delete(id); else f.ids.add(id);
    const kvar = f.ids.has(v.id) ? v.id : [...f.ids][0], pa = this._flerPa; if (f.ids.size < 2 && !pa) this._fler = null;
    if (kvar) this._flerVisa(typ, kvar); else this._stangPanel(false);
    this._finSag(f.ids.size > 1 ? `${f.ids.size} ${SORT[typ]} valda.` : "En vald."); this._ritaNu();
  }
  _flerInit(s) {
    s.addEventListener("change", (e) => {
      const i = e.target.dataset && e.target.dataset.flerId, v = i && this._valtNu(); if (!v) return; e.stopPropagation();
      const rull = () => this._panel.querySelector(".fllista div"), y = rull().scrollTop, py = this._panel.scrollTop; this._flerVaxla(v.typ, i);
      const k = [...this._panel.querySelectorAll("[data-fler-id]")].find((x) => x.dataset.flerId === i); if (k) { rull().scrollTop = y; this._panel.scrollTop = py; k.focus({ preventScroll: true }); }
    }, { capture: true });
    s.addEventListener("click", (e) => {
      const b = e.target.closest && e.target.closest("[data-fler]"); if (!b) return;
      e.stopPropagation(); const a = b.dataset.fler, v = this._valtNu(); if (!v) return;
      if (a === "pa") { this._flerPa = !this._flerPa; if (this._flerPa) this._flerVisa(v.typ, v.id); else if (!this._flerIds()) this._flerSlapp(); else this._flerVisa(v.typ, v.id); this._finSag(this._flerPa ? "Tryck på fler i bilden för att lägga till dem." : "Nu väljer ett tryck bara en."); }
      else if (a === "av") { this._flerPa = false; this._flerSlapp("Bara en är vald."); }
      else if (a === "las") this._flerLas(); else if (a === "dolj") this._flerDolj();
      const k = this._panel.querySelector(`[data-fler="${a}"]`) || this._panel.querySelector('[data-fler="pa"]'); if (k) k.focus({ preventScroll: true });
    }, { capture: true });
  }
  _flerAlla(typ) {   // [id] på det som syns i läget
    if (typ === "lamp") return [...this._lampM.keys()].filter((i) => !this._arDold("lamp", i));
    const M = typ === "nat" ? this._natLager.mesh : typ === "zb" ? this._zbMesh : typ === "ent" ? this._entMesh : this._vaxtMesh; return [...(M || new Map())].filter(([i, m]) => i !== "prov" && m.visible !== false).map(([i]) => i);
  }
  _flerRuta(e) {   // Skift + dra i tomrum: svarar om rutan började
    const N = this._natLager, typ = this._lampFlytt ? "lamp" : this._entFlytt ? "ent" : this._zbFlytt ? "zb" : this._vaxtFlytt ? "vaxt" : N && N.flytt ? "nat" : null;
    if (!typ || !e.shiftKey || e.pointerType !== "mouse" || e.button || this._flerAv) return false;
    const c = this._canvas, r = c.getBoundingClientRect(), x0 = e.clientX - r.left, y0 = e.clientY - r.top, ac = new AbortController(), o = { signal: ac.signal, capture: true }, b = document.createElement("b");
    let l = null; this._flerEl().append(b); this._flerE.hidden = false; try { c.setPointerCapture(e.pointerId); } catch (x) {}
    const slut = this._flerAv = () => { ac.abort(); b.remove(); this._flerAv = null; this._flerSynk(); };
    c.addEventListener("pointermove", (ev) => {
      ev.stopImmediatePropagation(); const x = ev.clientX - r.left, y = ev.clientY - r.top; l = [Math.min(x, x0), Math.min(y, y0), Math.max(x, x0), Math.max(y, y0)];
      b.style.cssText = `left:${l[0]}px;top:${l[1]}px;width:${l[2] - l[0]}px;height:${l[3] - l[1]}px`;
    }, o);
    c.addEventListener("pointerup", (ev) => {
      ev.stopImmediatePropagation(); slut(); if (!l || l[2] - l[0] + l[3] - l[1] < 8) return;
      const nya = this._flerAlla(typ).filter((i) => { const p = this._finPlats(typ, i), q = p && this._handSkarm(p); return q && q[0] >= l[0] && q[0] <= l[2] && q[1] >= l[1] && q[1] <= l[3]; }), med = nya.filter((i) => !this._flerKan(typ, i));
      const v = this._valtNu(), ids = new Set([...(this._flerIds() || (v && v.typ === typ && !this._flerKan(typ, v.id) ? [v.id] : [])), ...med]); if (!ids.size) return this._redSag("Inget att välja i rutan.");
      this._flerKlar(); this._fler = { typ, ids }; this._flerVisa(typ, v && ids.has(v.id) ? v.id : [...ids][0]);
      const ute = nya.length - med.length; this._finSag(`${ids.size} ${SORT[typ]} valda.${ute ? ` ${ute} är låsta eller följer ett föremål.` : ""}`); this._ritaNu();
    }, o);
    for (const n of ["pointercancel", "lostpointercapture"]) c.addEventListener(n, slut, o);
    document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") { ev.preventDefault(); ev.stopImmediatePropagation(); slut(); } }, o);
    return true;
  }

  // ---------- ringarna i bilden ----------
  _flerEl() {
    if (this._flerE && this._flerE.isConnected) return this._flerE;
    const el = this._flerE = document.createElement("div"), st = stilEl(CSS); el.className = "flr"; el.setAttribute("aria-hidden", "true"); el.append(st); this._canvas.after(el); return el;
  }
  _flerSynk() {   // efter varje bild
    if ((this._flerPa || this._fler) && !this._valtNu()) { this._flerKlar(); this._flerPa = false; this._fler = null; }   // inget valt längre: gruppen är släppt
    const ids = this._flerIds(); if (!ids) { if (this._flerE) { this._flerE.hidden = !this._flerAv; for (const i of this._flerE.querySelectorAll("i")) i.remove(); } return; }
    const el = this._flerEl(), R = [...el.querySelectorAll("i")]; el.hidden = false;
    while (R.length < ids.length) { const i = document.createElement("i"); el.append(i); R.push(i); } while (R.length > ids.length) R.pop().remove();
    ids.forEach((id, n) => { const p = this._finPlats(this._fler.typ, id), q = p && this._handSkarm(p); R[n].style.display = q ? "" : "none"; if (q) R[n].style.transform = `translate(${q[0].toFixed(1)}px,${q[1].toFixed(1)}px)`; });
  }

  // ---------- flytta och vrida ----------
  _flerFore() { const ids = this._flerIds(); return ids && { typ: this._fler.typ, m: new Map(ids.map((i) => [i, this._angraPos(this._fler.typ, i)]).filter(([, p]) => p)) }; }
  _flerLagg(typ, id, x, z) {   // bara i bilden
    if (typ === "lamp") return this._lampSatt(id, x, z); if (typ === "nat") return this._natLager.dra(id, { x, z });
    const m = this._redMesh(typ, id); if (m) { m.position.x = x; m.position.z = z; }
  }
  _flerDra(d) {   // den man håller i har flyttats: de andra lika långt
    const a = d.fler.m.get(d.id), p = this._finPlats(d.typ, d.id); if (!a || !p) return;
    for (const [i, f] of d.fler.m) if (i !== d.id) this._flerLagg(d.typ, i, f.x + p.x - a.x, f.z + p.z - a.z);
  }
  _flerTillbaka(g) { for (const [i, f] of g.m) { this._flerLagg(g.typ, i, f.x, f.z); if (g.typ === "nat") this._redMesh("nat", i).userData.typ = f.typ; } if (g.typ === "vaxt") this._alltidUppdatera(); if (this._flerSkr) this._flerSkriv(g.typ, [...g.m.keys()]); }   // en sparning pågick: den kan ha fått med det avbrutna läget
  _flerSteg(riktning) {
    if (this._flerStaller) return this._finSag("Vänta, sparar …");
    const g = (this._flerG ||= this._flerFore()); if (!g) return;
    const r = this._finRikt(riktning), s = this._finSteg();
    for (const i of g.m.keys()) { const p = this._finPlats(g.typ, i); if (p) this._flerLagg(g.typ, i, p.x + r.x * s, p.z + r.z * s); }
    if (g.typ === "vaxt") this._alltidUppdatera(); this._ritaNu();
    this._sparSen("fler", "fler", () => { this._flerG = null; this._flerSpara(g, "Flyttade"); });
  }
  _flerKlar() { this._sparGlom([], ["fler"]); }   // väntande gruppsteg sparas nu
  _flerKoa(kor) { return (this._flerKo = (this._flerKo || Promise.resolve()).then(kor, kor)); }
  _flerNotera(g, e, text) { this._angraNotera(g.typ, "fler", vaxelvis(text, () => this._flerSatt(g, `Ångrat: ${text.charAt(0).toLowerCase()}${text.slice(1)}.`), () => this._flerSatt(e, `${text}.`))); }
  _flerSpara(g, gjort) {   // bilden stämmer redan: g = lägena före. Bara lagringen skrivs, så man kan flytta vidare under tiden
    const e = { typ: g.typ, m: new Map([...g.m.keys()].map((i) => [i, { ...this._angraPos(g.typ, i), std: false }])) }, text = `${gjort} ${g.m.size} ${SORT[g.typ]}`;
    this._flerNotera(g, e, text); for (const i of g.m.keys()) this._redRord.add(`${g.typ}|${i}`);
    return this._flerSkriv(g.typ, [...g.m.keys()], `${text}. Sparat.`);
  }
  _flerSkriv(typ, ids, sag) {   // det som syns nu till lagringen
    this._flerSkr = (this._flerSkr || 0) + 1;
    return this._flerKoa(async () => {
      const fokus = this._redFokus(); let fel = 0;
      for (const i of ids) {
        const m = this._redMesh(typ, i); let ok = false;
        try { ok = typ === "lamp" ? await this._lampSpara(i) : typ === "zb" ? await this._zbSpara(i) : typ === "vaxt" ? await this._vaxtSpara(i, false) : typ === "nat" ? await this._natLager.spara(i) : m && m.userData.p ? await this._entSparaLage(i) : await this._entSpara(i, false); } catch (e) {}
        if (!ok) fel++;
      }
      this._flerSkr--; fokus(); if (sag || fel) this._finSag(fel ? `${fel} av ${ids.length} gick inte att spara. Försök igen.` : sag); return !fel;
    });
  }
  _flerSatt(g, sag) { return this._flerKoa(() => this._flerStall(g, sag)); }
  async _flerStall(g, sag) {   // Ångra, Gör om och vridning: ställ sakerna och spara dem. Steg och drag väntar (_flerStaller)
    this._flerStaller = true; const fokus = this._redFokus(); let fel = 0, borta = 0;
    for (const [i, p] of g.m) {
      const m = this._redMesh(g.typ, i); if (!this._finPlats(g.typ, i) || (g.typ === "ent" && m.userData.plats === "kopplad")) { borta++; continue; }   // finns inte kvar eller följer ett föremål nu
      try { if (!(await this._redSatt(g.typ, i, p))) fel++; } catch (e) { fel++; }
    }
    this._flerStaller = false; fokus();
    this._finSag(fel ? `${fel} av ${g.m.size} gick inte att spara. Försök igen.` : `${sag}${borta ? ` ${borta} hoppades över (borta eller knutna till ett föremål).` : ""}`); this._ritaNu(); return !fel;
  }
  _flerVrid(grader) {   // runt gruppens mitt; det som har en egen riktning vrids med. Läget läses i kön: flera tryck i rad läggs ihop
    this._flerKlar();
    return this._flerKoa(() => {
      const g = this._flerFore(); if (!g) return false;
      const L = [...g.m.values()], cx = L.reduce((a, p) => a + p.x, 0) / L.length, cz = L.reduce((a, p) => a + p.z, 0) / L.length, v = ((g.typ === "ent" ? grader : -grader) * Math.PI) / 180, c = Math.cos(v), s = Math.sin(v), vrid = (r) => ((((r || 0) + grader) % 360) + 360) % 360;
      const e = { typ: g.typ, m: new Map([...g.m].map(([i, p]) => {
        const n = { ...p, std: false, x: cx + (p.x - cx) * c - (p.z - cz) * s, z: cz + (p.x - cx) * s + (p.z - cz) * c }; if (g.typ === "nat") n.typ = "sparad";
        if (g.typ === "ent" && p.p && Number.isFinite(p.p.rikt)) n.p = { ...p.p, rikt: vrid(p.p.rikt) };
        if (g.typ !== "ent" && g.typ !== "lamp" && this._vridbar(g.typ, i)) n.rikt = vrid(p.rikt || 0);
        if (g.typ === "lamp" && p.form && this._valjVrids("lamp", i)) { n.form = { ...p.form, rikt: vrid(p.form.rikt) }; if (!n.form.rikt) delete n.form.rikt; }
        return [i, n];
      })) }, text = `Vred ${g.m.size} ${SORT[g.typ]}`;
      this._flerNotera(g, e, text); return this._flerStall(e, `${text}. Sparat.`);
    });
  }

  // ---------- lås och dölj alla ----------
  async _flerLas() {
    const ids = this._flerIds(), typ = ids && this._fler.typ; if (!ids) return; this._flerKlar();
    const L = ids.map((i) => [i, this._flerNamn(typ, i)]), text = `Låste ${ids.length} ${SORT[typ]}`, satt = (pa) => this._lasFlera(typ, L, pa);
    if (!(await satt(true))) return this._finSag("Kunde inte spara. Försök igen.");
    this._flerPa = false; this._fler = null; this._lasRita(); this._finSag(`${text}.`); this._angraNotera(typ, "fler", vaxelvis(text, () => satt(false), () => satt(true)));
  }
  async _flerDolj() {
    const alla = this._flerIds(), typ = alla && this._fler.typ; if (!alla || typ === "nat") return; this._flerKlar(); await this._flerKo;
    const ids = alla.filter((i) => (typ === "vaxt" ? !this._vaxtKopplad(i) : typ === "zb" ? !(this._zbData[i] || {}).koord : typ === "lamp" ? !this._lampM.get(i).spot : true)), N = ids.map((i) => this._flerNamn(typ, i)); if (!ids.length) return this._finSag("De här går inte att ta bort härifrån.");
    const P = this._vaxtPos || {}, fore = ids.map((i) => (Object.prototype.hasOwnProperty.call(P, i) ? P[i] : undefined)), text = `${typ === "vaxt" ? "Tog bort" : "Dolde"} ${ids.length} ${SORT[typ]}`;
    const kor = async (bort) => { let ok = true; for (let n = 0; n < ids.length; n++) { try { if (typ !== "vaxt") ok = (await this._doldSatt(typ, ids[n], bort, N[n], true)) && ok; else if (bort) ok = (await this._vaxtBort(ids[n], N[n], true)) && ok; else await this._vaxtSattPos(ids[n], fore[n]); } catch (e) { ok = false; } } this._redSag(ok ? (bort ? `${text}. Visa dem igen under "Dolda i 3D".` : `${ids.length} ${SORT[typ]} syns igen.`) : "Alla gick inte att spara. Försök igen."); return ok; };
    this._flerPa = false; this._fler = null; this._stangPanel(true);
    this._angraNotera(typ, "fler", vaxelvis(text, () => kor(false), () => kor(true))); return kor(true);
  }

  // ---------- panelen ----------
  _flerKnapp(typ, id) {   // med "Välj flera" på: även en lista att kryssa i (tangentbord och skärmläsare)
    let h = `<div class="finst"><button type="button" data-fler="pa" data-key="flpa" aria-pressed="${!!this._flerPa}">Välj flera</button></div>`; if (!this._flerPa) return h;
    const ids = this._fler ? this._fler.ids : new Set([id]), L = this._flerAlla(typ).map((i) => [i, this._flerNamn(typ, i), this._flerKan(typ, i)]).sort((a, b) => a[1].localeCompare(b[1], "sv"));
    h += `<fieldset class="fllista"><legend>Tryck i bilden eller kryssa här</legend><div>${L.map(([i, n, nej]) => `<label><input type="checkbox" data-fler-id="${esc(i)}" data-key="fl-${esc(i)}"${ids.has(i) ? " checked" : ""}${nej ? " disabled" : ""}> ${esc(n)}${nej ? " (låst eller knuten)" : ""}</label>`).join("")}</div></fieldset>`; return h;
  }
  _flerHtml(typ, id) {   // i stället för fälten när flera är valda (pilarna ovanför flyttar alla)
    const ids = this._flerIds(), N = ids.map((i) => this._flerNamn(typ, i)), dolj = typ === "nat" || !this.arAdmin() ? "" : `<button type="button" data-fler="dolj" data-key="fldo">${typ === "vaxt" ? "Ta bort" : "Dölj"} alla ${ids.length}</button>`;
    return `<p class="flt"><strong>${ids.length} ${SORT[typ]} valda.</strong> Pilarna, Vrid och drag i bilden gäller alla: ${esc(listaKort(this._hass, N, 6))}.</p>
      <div class="finst" role="group" aria-label="Alla valda"><button type="button" data-valj="90" data-key="vr90" aria-keyshortcuts="R">Vrid 90°</button>${this.arAdmin() ? `<button type="button" data-fler="las" data-key="flla">Lås alla ${ids.length}</button>` : ""}${dolj}<button type="button" data-fler="av" data-key="flav">Släpp gruppen</button></div>${this._flerKnapp(typ, id)}`;
  }
}
export { Flera as Metoder };   // kortet lägger metoderna på sin klass
