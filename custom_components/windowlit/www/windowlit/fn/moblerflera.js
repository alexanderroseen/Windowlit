// R4c (PLAN-3D fas R): flera möbler på en gång i Inred. Den man håller i är huvudmöbeln; de andra följer stelt med när den flyttas och vrids.
// - Skift eller Ctrl + tryck på en möbel tar med den eller släpper den. "Ta med fler" ger samma sak med finger, och en lista att kryssa i.
// - Inget sparas förrän Spara: då skrivs alla i en skrivning och blir ett ångersteg (fn/foremal.js spara/sparaModell).
// - Låsta möbler kan inte följa med. Ta bort, Dölj, Byt ut och Lås gäller en möbel i taget.
// Metoderna blandas in i modulen i fn/foremal.js (this = Inred, this.k = kortet).
import { esc, THREE } from "../oversikt.js";
import { FM_ID, TYPER, familj, mobelAv, mobelMatt, kanFlyttas, giltigForemal } from "./byggsats.js";
import { ytaUnder } from "./placering.js";

const RAD = 8;   // meter: möblerna i listan
export const MED = {
  medIds() { return (this.med || []).map((q) => q.id); },
  medNamn(id) { const f = this.lager()[id]; return (f && f.namn) || this.k._foremalNamn(id); },
  medPlats(id) { const f = this.lager()[id]; return FM_ID.test(id) ? f && { x: f.x, z: f.z, y: f.y || 0, rikt: f.rikt || 0 } : this.plats(id); },
  medKan(id) {   // "" = kan följa med, annars varför inte
    const u = this.utkast, f = this.lager()[id];
    if (!u || !u.typ || u.ersatter) return "Byt ut en möbel i taget.";
    if (id === u.id) return "Den håller du redan i.";
    if (this.k._arLast("fm", id)) return `${this.medNamn(id)} är låst och kan inte följa med.`;
    return (FM_ID.test(id) ? f && !f.dold : kanFlyttas(this.k._data, id) && !(f && f.dold)) && this.medPlats(id) ? "" : "Den går inte att flytta.";
  },
  medVaxla(id) {
    const i = (this.med || []).findIndex((q) => q.id === id);
    if (i >= 0) this.medSlapp(this.med.splice(i, 1)[0]);
    else { const nej = this.medKan(id); if (nej) return this.meddela(nej); this.medLagg(id); }
    this.medVisa(); this.rita(); this.k._ritaNu();
    const n = this.med.length; this.meddela(`${this.medNamn(id)} ${i >= 0 ? "släppt" : "följer med"}. ${n ? `${n + 1} möbler flyttas tillsammans.` : "Bara en möbel flyttas."}`);
  },
  medLagg(id) {
    const k = this.k, f = this.lager()[id], g = FM_ID.test(id) ? f.kopia : id, u = this.utkast, p0 = this.medPlats(id), q = { id, g, kopia: FM_ID.test(id), p0, bas: { x: u.x, z: u.z, rikt: u.rikt || 0 } };
    const yta = ytaUnder(k, p0.x, p0.z, { golv: true, dack: true }); q.over = p0.y - (yta ? yta.y : 0); q.tak = !g && TYPER[f.typ] && TYPER[f.typ].lage === "tak";
    q.forh = g ? this.modellForh({ id, modell: g, m0: mobelMatt(k._data, g) }) : this.byggForh({ ...f, id, x: 0, z: 0, y: 0, rikt: 0 }, null);
    const b = new THREE.Box3Helper(new THREE.Box3().setFromObject(q.forh).expandByScalar(0.02), 0xffd27a); b.material.depthTest = false; b.renderOrder = 998; q.forh.add(b);
    q.dolt = q.kopia ? k._meshPerNamn[id] || [] : [...familj(k._data, id).flatMap((n) => k._meshPerNamn[n] || []), ...k._armNat(id)]; for (const m of q.dolt) m.visible = false;
    if (!q.kopia && k._mobDolj) k._mobDolj(id, true);
    k._scen.add(q.forh); (this.med ||= []).push(q);
  },
  medSlapp(q) {
    this.slang(q.forh); if (!q.dolt) return;
    for (const m of q.dolt) m.visible = true; if (!q.kopia && this.k._mobDolj) this.k._mobDolj(q.id, false);
  },
  medRensa() { for (const q of this.med || []) this.medSlapp(q); this.med = []; },
  medLage(q) {   // läget nu: stelt mot huvudmöbeln, samma höjd över golvet som förut
    const u = this.utkast, v = (((u.rikt || 0) - q.bas.rikt) * Math.PI) / 180, c = Math.cos(v), s = Math.sin(v), lx = q.p0.x - q.bas.x, lz = q.p0.z - q.bas.z;
    const x = u.x + lx * c + lz * s, z = u.z - lx * s + lz * c, yta = q.tak ? null : ytaUnder(this.k, x, z, { golv: true, dack: true });
    return { x, z, y: q.tak ? q.p0.y : (yta ? yta.y : 0) + q.over, rikt: ((Math.round(q.p0.rikt + (u.rikt || 0) - q.bas.rikt) % 360) + 360) % 360 };
  },
  medVisa() {   // körs av visaForh
    for (const q of this.med || []) { const p = this.medLage(q); q.forh.position.set(p.x, q.tak ? 0 : p.y, p.z); q.forh.rotation.y = (p.rikt * Math.PI) / 180; q.forh.updateMatrixWorld(true); }
  },
  medTryck(e) {   // Skift/Ctrl + tryck, eller "Ta med fler": möbeln under fingret
    const k = this.k, s = this.inred.stralen(e), egen = (this.med || []).find((q) => s.intersectObject(q.forh, true).some((t) => t.object.isMesh)); if (egen) return this.medVaxla(egen.id);
    const tr = k._plocka(e); if (!tr) return this.meddela("Ingen möbel där.");
    const nm = tr.object.name || "", n0 = FM_ID.test(nm) ? nm : k._arForemal(nm) ? nm : k._foremalVidPunkt(tr.point), n = n0 && (FM_ID.test(n0) ? n0 : mobelAv(k._data, n0));
    if (!n) return this.meddela("Ingen möbel där."); this.medVaxla(n);
  },
  medPoster() {   // det som ska skrivas: { poster, fore, folj } eller { fel }
    const ut = { poster: {}, fore: {}, folj: [] }, r2 = (v) => Math.round(v * 100) / 100, L = this.lager();
    for (const q of this.med || []) {
      const p = this.medLage(q), till = { x: r2(p.x), z: r2(p.z), y: Math.round(p.y * 1000) / 1000, rikt: p.rikt }, m0 = !q.kopia && mobelMatt(this.k._data, q.id);
      const post = q.kopia ? { ...JSON.parse(JSON.stringify(L[q.id])), ...till } : Math.abs(till.x - m0.x) < 0.006 && Math.abs(till.z - m0.z) < 0.006 && Math.abs(till.y - m0.y) < 0.006 && !till.rikt ? null : till;
      const ok = post ? giltigForemal(q.id, post) : true; if (ok !== true) return { fel: `${this.medNamn(q.id)}: ${ok}` };
      ut.poster[q.id] = post; ut.fore[q.id] = L[q.id] ? JSON.parse(JSON.stringify(L[q.id])) : null; if (!q.kopia) ut.folj.push({ g: q.id, fran: this.plats(q.id), till });
    }
    return ut;
  },
  medSkriv(v, M) { for (const [id, p] of Object.entries(M.poster)) { if (p) v[id] = p; else delete v[id]; } },
  medKlar() { for (const q of this.med || []) q.dolt = null; this.medPa = false; },   // sparat: originalen visas av ombyggnaden, inte på sin gamla plats
  medStopp() { if (!(this.med || []).length) return false; this.meddela("Det gäller en möbel i taget. Släpp de andra först."); return true; },
  medText(M) { const n = Object.keys(M.poster).length; return n ? ` och ${n} till` : ""; },
  medHtml() {
    const u = this.utkast, med = this.med || []; if (!u || u.ersatter) return "";
    let h = `${this.vv ? `<div class="fmk"><button type="button" data-fm="vagg" aria-pressed="${!!this.vv.pa}">Väggvy</button></div>` : ""}${med.length ? `<p><strong>${med.length + 1} möbler flyttas tillsammans:</strong> ${esc([u.namn, ...med.map((q) => this.medNamn(q.id))].join(", "))}.</p>` : ""}<div class="fmk"><button type="button" data-fm="med" aria-pressed="${!!this.medPa}">Ta med fler</button>${med.length ? `<button type="button" data-fm="medslapp">Släpp de andra</button>` : ""}</div>`;
    if (this.blk) h += this.blk.verktygHtml();   // I48: Kopiera gruppen, Spara som block
    if (!this.medPa) return h;
    const L = this.lager(), ids = new Set([...Object.keys(this.k._data.mobler || {}), ...Object.keys(L).filter((i) => FM_ID.test(i))]), har = new Set(this.medIds());
    const rad = [...ids].filter((i) => i !== u.id && (har.has(i) || !/^(Den går|Den håller)/.test(this.medKan(i)))).map((i) => { const p = this.medPlats(i); return { i, n: this.medNamn(i), a: Math.hypot(p.x - u.x, p.z - u.z), l: this.k._arLast("fm", i) }; }).filter((x) => har.has(x.i) || x.a < RAD).sort((a, b) => a.a - b.a);
    return `${h}<fieldset class="fllista"><legend>Tryck på möbler i bilden eller kryssa här (närmast först)</legend><div>${rad.map((x) => `<label><input type="checkbox" data-med="${esc(x.i)}"${har.has(x.i) ? " checked" : ""}${x.l ? " disabled" : ""}> ${esc(x.n)}${x.l ? " (låst)" : ""}</label>`).join("")}</div></fieldset>`;
  },
  medKryss(el) {
    const id = el.dataset.med, ruta = () => this.panel.querySelector(".fllista div"), y = ruta().scrollTop; this.medVaxla(id);
    const ny = [...this.panel.querySelectorAll("[data-med]")].find((x) => x.dataset.med === id); if (ny) { ruta().scrollTop = y; ny.focus({ preventScroll: true }); }
  },
};
