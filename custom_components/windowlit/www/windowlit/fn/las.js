// R4a (PLAN-3D fas R): lås läget, ta bort med Delete, duplicera med Ctrl+D och varning när en möbel krockar.
// - Låst = går inte att flytta, vrida, höja eller ta bort förrän man låser upp. Den går att välja, och en lampa styrs som vanligt.
// - Lagring: sg_las = { "<typ>:<id>": { namn, t } }, typ = lamp | ent | zb | vaxt | nat | fm. Gäller alla skärmar, ingår i tvillingfilen.
// - Delete gör samma sak som sortens egen knapp (Dölj i 3D, Ta bort från kartan, Ta bort, Dölj), så allt går att ångra.
// - Krock är bara en upplysning: det går att spara ändå. Det som redan stod tätt när möbeln valdes räknas inte.
// Metoder på kortets klass (this = kortet).
import { esc } from "../oversikt.js";
import { vaxelvis } from "./redigera.js";
import { axlar } from "./inred.js";
import { hornRutor } from "./lampbojd.js";

export const LAS_NYCKEL = "sg_las";
const ID_RE = /^(lamp|ent|zb|vaxt|nat|fm):[\w.:#-]{1,190}$/;
export function giltigtLas(id, x) {   // för tvillingfilen: true eller orsak
  if (!ID_RE.test(id)) return "okänd sort eller felaktigt id";
  if (!x || typeof x !== "object" || Array.isArray(x)) return "posten är inte ett objekt";
  if (x.namn !== undefined && (typeof x.namn !== "string" || x.namn.length > 80)) return "namnet är inte en text (högst 80 tecken)";
  if (x.t !== undefined && !Number.isFinite(x.t)) return "tiden är inte ett tal";
  return true;
}
// G2-3: bara namn och t sparas, extrafält i en tillverkad tvillingfil följer inte med
const rensa = (v) => { const ut = {}; if (v && typeof v === "object" && !Array.isArray(v)) for (const [n, x] of Object.entries(v)) if (giltigtLas(n, x) === true) ut[n] = { ...(x.namn !== undefined ? { namn: x.namn } : {}), ...(x.t !== undefined ? { t: x.t } : {}) }; return ut; };
const VALD = { lamp: "_lampVald", ent: "_entVald", zb: "_zbVald", vaxt: "_vaxtVald" };
const SPARR = { _lampSteg: "lamp", _lampSattLage: "lamp", _lampSattHojd: "lamp", _lampNollstall: "lamp", _lampVrid: "lamp", _lampModAkt: "lamp", _entSteg: "ent", _entSattLage: "ent", _entSattHojd: "ent", _entNollstall: "ent", _entVrid: "ent", _entKoppla: "ent", _zbSteg: "zb", _vaxtSteg: "vaxt" };
const SITT = /stol|pall/, BORD = /bord/, EJ_KROCK = /matta|golvskydd|gardin|plattor|utekok_golv|stigplatta/;
export function beroenden() {}

class Las {
  _lasInit(s) {
    for (const [n, typ] of Object.entries(SPARR)) { const f = this[n]; this[n] = function (...a) { if (/Steg$/.test(n) && this._flerIds()) return this._flerSteg(a[0]); return this._lasStopp(typ, this[VALD[typ]]) ? undefined : f.apply(this, a); }; }   // en spärr för sortens alla vägar (pilar, fält, knappar, R)
    s.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-las]"); if (b) { e.stopPropagation(); this._lasVaxla(b.dataset.las, b.dataset.id); } }, { capture: true });   // före Inreds egen klickhantering
  }
  async _lasStart() {
    if (this._lasAv !== undefined) return;
    this._lasAv = null;
    try { this._last = rensa(await this._lasa(LAS_NYCKEL)); } catch (e) { this._last = this._last || {}; }
    try {
      const k = await this._kalla(); if (!this.isConnected || this._lasAv !== null) return;
      if (k.folj) this._lasAv = k.folj(LAS_NYCKEL, (v) => { const fore = JSON.stringify(this._last); this._last = rensa(v); if (fore !== JSON.stringify(this._last)) this._lasRita(); });
    } catch (e) { /* utan följning: låsen från andra skärmar syns vid nästa laddning */ }
  }
  _lasStang() { if (this._lasAv) this._lasAv(); this._lasAv = undefined; }
  _arLast(typ, id) { return !!(id && this._last && this._last[`${typ}:${id}`]); }
  _lasNamn(typ, id) { const fm = this._fmAktiv; return typ === "fm" ? (fm && fm.utkast && fm.utkast.id === id && fm.utkast.namn) || "möbeln" : this._angraNamn(typ, id); }
  _lasStopp(typ, id) {   // svarar om saken är låst, och säger det
    if (!this._arLast(typ, id)) return false;
    const t = "Läget är låst. Lås upp för att ändra."; if (typ === "fm") this._fmAktiv.meddela(t); else { this._finSag(t); if (this._panel.hidden) this._redSag(t); }
    return true;
  }
  _lasHtml(typ, id) {
    if (!this.arAdmin() || id === "prov") return this._arLast(typ, id) ? `<p class="sam">Läget är låst.</p>` : "";
    const l = this._arLast(typ, id);
    return `${l ? `<p class="sam" aria-live="polite">Läget är låst. Lås upp för att flytta, vrida eller ta bort.</p>` : ""}<div class="finst"><button type="button" data-las="${typ}" data-id="${esc(id)}" data-key="las">${l ? "Lås upp läget" : "Lås läget"}</button></div>`;
  }
  _lasRita() {   // den öppna panelen visar rätt knappar
    const fm = this._fmAktiv; if (fm && fm.pa) { fm.rita(); if (fm.inred) fm.inred.synk(); }
    const v = this._valtNu(); if (v) { if (v.typ === "lamp") this._visaLamp(v.id); else if (v.typ === "ent") this._visaEnt(v.id); else if (v.typ === "zb") this._visaZb(v.id); else if (v.typ === "vaxt") this._visaVaxt(v.id); else this._natLager.visa(v.id); }
    if (this._scen) this._ritaNu();
  }
  _lasVaxla(typ, id) {
    const fm = this._fmAktiv, pa = !this._arLast(typ, id);
    if (typ === "fm" && fm.medStopp()) return;
    if (typ === "fm" && pa && fm.andrat()) return fm.meddela("Spara ändringen först, lås sedan.");
    return this._lasSatt(typ, id, pa, this._lasNamn(typ, id));
  }
  async _lasSatt(typ, id, pa, namn, utanAngra) {
    if (!this.arAdmin()) return false;
    const n = `${typ}:${id}`, sag = (t) => { if (typ === "fm" && this._fmAktiv && this._fmAktiv.pa) this._fmAktiv.meddela(t); else { this._finSag(t); if (this._panel.hidden) this._redSag(t); } };
    try { this._last = rensa(await this._andra(LAS_NYCKEL, (v) => { if (pa) v[n] = { namn: String(namn).slice(0, 80), t: Date.now() }; else delete v[n]; }, rensa)); }
    catch (e) { sag("Kunde inte spara. Försök igen."); return false; }
    this._lasRita(); sag(pa ? `Läget för ${namn} är låst.` : `Läget för ${namn} är upplåst.`);
    const b = this.shadowRoot.querySelector(`[data-las="${typ}"]`); if (b && !utanAngra) b.focus({ preventScroll: true });
    if (!utanAngra) this._angraNotera(typ, id, vaxelvis(pa ? `Låste ${namn}` : `Låste upp ${namn}`, () => this._lasSatt(typ, id, !pa, namn, true), () => this._lasSatt(typ, id, pa, namn, true)));
    return true;
  }

  async _lasFlera(typ, L, pa) {   // L = [[id, namn]]: en skrivning för hela gruppen (fn/flera.js)
    try { this._last = rensa(await this._andra(LAS_NYCKEL, (v) => { for (const [id, namn] of L) { if (pa) v[`${typ}:${id}`] = { namn: String(namn).slice(0, 80), t: Date.now() }; else delete v[`${typ}:${id}`]; } }, rensa)); } catch (e) { return false; }
    this._lasRita(); this._redSag(`${L.length} lägen är ${pa ? "låsta" : "upplåsta"}.`); return true;
  }

  // ---------- ta bort (Delete) ----------
  _redTaBort() {   // svarar om trycket togs om hand
    const fm = this._fmAktiv, u = fm && fm.pa && fm.utkast;
    if (fm && fm.pa) {
      if (!u || fm.upptagen()) return !!u;
      if (u.ny) { fm.avbryt(); fm.meddela("Borttagen. Den var inte sparad."); return true; }
      if (fm.medStopp() || this._lasStopp("fm", u.id)) return true;
      if (u.typ !== "modell" || u.kopia) fm.taBort(u.id); else if (fm.kanDoljas(u.modell)) fm.dolj(u.modell); else fm.meddela("Den här möbeln går att flytta men inte att ta bort.");
      return true;
    }
    const v = this._valtNu(); if (!v) return false;
    if (this._flerIds() && v.typ !== "nat") { this._flerDolj(); return true; }
    if (this._lasStopp(v.typ, v.id)) return true;
    const b = this._panel.querySelector('[data-act="dolj"],[data-act="vbort"],[data-n="bort"]');   // samma väg som knappen, med samma namn och regler
    if (b) b.click(); else this._finSag(v.typ === "nat" ? "Nätverksenheten går inte att ta bort härifrån." : "Det går inte att ta bort härifrån.");
    return true;
  }

  // ---------- krock ----------
  _krockar() {   // [namn] på det som möbeln i handen står i, och "väggen"
    const fm = this._fmAktiv, u = fm && fm.utkast; if (!u || !u.typ || EJ_KROCK.test(`${u.typ} ${u.modell || ""}`) || !this._scen) return [];
    if (u.horn) return [...new Set(hornRutor(u).flatMap((q) => this._krockRuta(u, q)))];   // LM-12: varje sträcka för sig
    return this._krockRuta(u, fm.inred.matt());
  }
  _krockRuta(u, q) {
    const { ax, az } = axlar(q.rikt), M = 0.03, ut = [], sort = `${u.typ} ${u.modell || ""}`.toLowerCase();
    const ex = (Math.abs(ax[0]) * q.b + Math.abs(az[0]) * q.d) / 2, ez = (Math.abs(ax[1]) * q.b + Math.abs(az[1]) * q.d) / 2;
    for (const o of this._handAndra("fm", u.id)) {
      if (Math.min(q.y2, o.y2) - Math.max(q.y1, o.y1) < M) continue;
      const hx = (o.x2 - o.x1) / 2, hz = (o.z2 - o.z1) / 2, dx = (o.x1 + o.x2) / 2 - q.x, dz = (o.z1 + o.z2) / 2 - q.z;
      if (ex + hx - Math.abs(dx) < M || ez + hz - Math.abs(dz) < M) continue;
      if ([[ax, q.b], [az, q.d]].some(([a, l]) => l / 2 + Math.abs(a[0]) * hx + Math.abs(a[1]) * hz - Math.abs(dx * a[0] + dz * a[1]) < M)) continue;   // vriden möbel: även längs dess egna sidor
      const f = this._krockSort(o.n); if (EJ_KROCK.test(f) || (SITT.test(sort) && BORD.test(f)) || (BORD.test(sort) && SITT.test(f))) continue;   // stolen ska in under bordet
      ut.push(o.n);
    }
    const p = { x: q.x, y: (q.y1 + q.y2) / 2, z: q.z };
    if (!q.rund) for (const [a, l] of [[ax, q.b], [az, q.d]]) for (const s of [1, -1]) { const t = this._finRak(p, { x: a[0] * s, z: a[1] * s }); if (t !== null && t < l / 2 - M) ut.push("väggen"); }
    return [...new Set(ut)];
  }
  _krockSort(n) { const f = this._fmAktiv.lager()[n]; return `${n} ${(f && (f.typ || f.kopia)) || ""}`.toLowerCase(); }
  _krockStart() { const fm = this._fmAktiv, u = fm && fm.utkast; this._krock0 = u && !u.ny ? { id: u.id, l: new Set(this._krockar()) } : null; }   // stod redan så när den valdes
  _krockText() {
    const u = this._fmAktiv.utkast, f = this._krock0 && u && this._krock0.id === u.id ? this._krock0.l : new Set(), l = this._krockar().filter((n) => !f.has(n)); if (!l.length) return "";
    const namn = l.slice(0, 2).map((n) => (n === "väggen" ? n : this._foremalNamn(n).toLowerCase()));
    return ` Krockar med ${namn.join(" och ")}${l.length > 2 ? ` och ${l.length - 2} till` : ""}. Du kan spara ändå.`;
  }
}
export { Las as Metoder };   // kortet lägger metoderna på sin klass
