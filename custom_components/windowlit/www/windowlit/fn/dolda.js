// Dölj i 3D (UX-djupdykningen 2026-12-07 punkt 7): lampor, sensorsymboler och Zigbee-enheter kan döljas ur 3D-vyn och tas
// tillbaka under "Dolda i 3D" (under kartan, bara för administratörer). Växter "tas bort från kartan" på samma sätt som i
// trädgårdskartan (sg_vaxt_pos[id] = null) och syns i samma lista medan Växter är på.
// Dölj gäller bara bilden: en dold lampa styrs fortfarande med sitt rum, och HA ändras inte.
// Lagring: sg_dolda = { "<slag>:<id>": { namn, t } }, slag = lamp | ent | zb. Ingår i tvillingfilen (datakalla.js HUS_NYCKLAR).
// Metoderna läggs på kortets klass (samma mönster som fn/lampor3d.js). Varje ändring ger Ångra (knappen + Ctrl+Z).
import { vaxelvis } from "./redigera.js";   // Ångra som också går att göra om
let esc, CSS_escape, vaxtModul;
export function beroenden(d) { ({ esc, CSS_escape, vaxtModul } = d); }

export const DOLDA_NYCKEL = "sg_dolda";
export const SLAG = { lamp: "Lampa", ent: "Symbol", zb: "Zigbee-enhet", vaxt: "Växt" };
const ID_RE = /^(lamp|ent|zb):[\w.:-]{1,190}$/;

// för tvillingfilen: true eller orsak
export function giltigDold(id, x) {
  if (!ID_RE.test(id)) return "okänt slag eller felaktigt id";
  if (!x || typeof x !== "object" || Array.isArray(x)) return "posten är inte ett objekt";
  if (x.namn !== undefined && (typeof x.namn !== "string" || x.namn.length > 80)) return "namnet är inte en text (högst 80 tecken)";
  return true;
}

const rensa = (v) => { const ut = {}; if (v && typeof v === "object" && !Array.isArray(v)) for (const [n, x] of Object.entries(v)) if (giltigDold(n, x) === true) ut[n] = x; return ut; };

class Dolda {
  _arDold(slag, id) { return !!(this._dolda && this._dolda[slag + ":" + id]); }

  async _doldaStart() {
    if (this._doldaAv !== undefined) return;
    this._doldaAv = null;
    try { this._dolda = rensa(await this._lasa(DOLDA_NYCKEL)); } catch (e) { this._dolda = {}; }
    this._doldaTillamp(Object.keys(this._dolda));
    try {
      const k = await this._kalla();
      if (!this.isConnected || this._doldaAv !== null) return;   // kortet togs bort under tiden
      if (k.folj) this._doldaAv = k.folj(DOLDA_NYCKEL, (v) => {   // en annan skärm har dolt eller visat något
        if (this._doldaSkriver) return;   // vår egen skrivning: läget är redan satt (läs om → skriv i _doldSatt)
        const ny = rensa(v), fore = this._dolda || {};
        const andrade = [...new Set([...Object.keys(fore), ...Object.keys(ny)])].filter((n) => !fore[n] !== !ny[n]);
        this._dolda = ny;
        if (andrade.length) this._doldaTillamp(andrade);
      });
    } catch (e) { /* utan följning: ändringar från andra skärmar syns vid nästa laddning */ }
  }

  _lampSynligaAntal() { let n = 0; for (const e of this._lampM ? this._lampM.keys() : []) if (!this._arDold("lamp", e)) n++; return n; }

  // lampans alla synliga delar (nät, armaturer, markering, kontur, sken)
  _lampDelar(L) { return [...this._lampEgna(L), L.mark, L.kontur, ...(L.sken || []), L.ute && L.ute.pol].filter(Boolean); }

  // körs före varje bild: annan kod (lägen, lager, Placera) sätter synligheten fritt, en dold lampa hålls dold här
  _doldaFore() {
    const nu = Date.now();
    if (nu - (this._doldaListT || 0) > 700) { this._doldaListT = nu; this._doldaListaRita(); }   // växterna i listan följer Växter på/av
    const D = this._dolda;
    if (!D || !this._lampM) return;
    for (const n in D) {
      if (n.charCodeAt(0) !== 108 || !n.startsWith("lamp:")) continue;   // "l"
      const L = this._lampM.get(n.slice(5));
      if (L) for (const o of this._lampDelar(L)) o.visible = false;
    }
  }

  // nycklar som ändrats -> ritas om; sensorsymboler och Zigbee byggs om (deras urval hoppar över de dolda). En åt gången.
  _doldaTillamp(nycklar) {
    this._doldaKo = (this._doldaKo || Promise.resolve()).then(() => this._doldaTillamp0(nycklar)).catch((e) => console.error("sg-hus-3d: dolda", e));
    return this._doldaKo;
  }

  async _doldaTillamp0(nycklar) {
    if (!this._scen) return;
    const slag = new Set(nycklar.map((n) => n.split(":")[0]));
    if (slag.has("lamp") && this._lampM) {
      let markSyns = !!this._lampFlytt || (this._entPaKat && this._entPaKat("lampor"));
      for (const [e2, L2] of this._lampM) if (L2.mark && !this._arDold("lamp", e2)) { markSyns = L2.mark.visible; break; }   // samma som de andra lampornas markering (Visa-lägen m.m.)
      for (const n of nycklar) {
        if (!n.startsWith("lamp:")) continue;
        const id = n.slice(5), L = this._lampM.get(id);
        if (!L) continue;
        if (this._arDold("lamp", id)) { if (this._lampVald === id) this._stangPanel(false); continue; }
        for (const o of this._lampEgna(L)) o.visible = true;   // skenet (punkter, pöl) sätts av _tillamp/_polSyn nedan
        if (L.mark) L.mark.visible = markSyns;
        if (L.kontur) L.kontur.visible = markSyns;
      }
      this._entLista = null;
      if (this._entListaRita && this._entVal) this._entListaRita(true);
      this._tillamp(); if (this._polSyn) this._polSyn();
    }
    if (slag.has("ent")) {
      if (this._entVald && this._arDold("ent", this._entVald)) this._stangPanel(false);
      if (this._entByggd && this._entVal && [...this._entVal].some((k) => k !== "lampor")) { this._entByggd = false; await this._entBygg(); await this._entVisa(null); }
    }
    if (slag.has("zb")) {
      if (this._zbVald && this._arDold("zb", this._zbVald)) this._stangPanel(false);
      if (this._zbPa) await this._zigbee(true, true);
    }
    this._doldaListaRita();
    this._ritaNu();
  }

  // knappen i lampans, symbolens och Zigbee-enhetens panel (bara administratörer kan skriva lagringen)
  _doljKnapp(slag, id, namn) {
    if (!this.arAdmin() || this._arLast(slag, id) || this._flerIds()) return "";   // låst, eller flera valda (egen knapp)
    const vad = { lamp: "Lampan styrs fortfarande med sitt rum.", ent: "Enheten finns kvar i Home Assistant.", zb: "Enheten finns kvar i Home Assistant." }[slag];
    return `<button type="button" class="alla" data-act="dolj" data-slag="${slag}" data-id="${esc(id)}" data-namn="${esc(namn)}" data-key="dolj" aria-describedby="doljtxt">Dölj i 3D</button>
      <p class="sam" id="doljtxt">Dölj tar bara bort den ur bilden. ${vad} Visa den igen under "Dolda i 3D" nedanför kartan.</p>`;
  }

  // dold = true döljer, false visar igen. Returnerar true när det sparats (Ångra behöver veta det).
  async _doldSatt(slag, id, dold, namn, utanAngra) {
    const sr = this.shadowRoot.querySelector(".nav-sr");
    if (!this.arAdmin()) { this._meddelande("Bara en administratör kan dölja i 3D."); setTimeout(() => this._meddelande(""), 3000); return false; }
    const n = slag + ":" + id;
    this._doldaSkriver = (this._doldaSkriver || 0) + 1;
    try {
      this._dolda = await this._andra(DOLDA_NYCKEL, (v) => { if (dold) v[n] = { namn: String(namn || id).slice(0, 80), t: Date.now() }; else delete v[n]; }, rensa);
    } catch (e) {
      this._doldaSkriver--;
      this._meddelande("Kunde inte spara. Försök igen."); setTimeout(() => this._meddelande(""), 3000);
      return false;
    }
    setTimeout(() => { this._doldaSkriver--; }, 1500);   // ekot av vår egen skrivning hinner komma
    await this._doldaTillamp([n]);
    const txt = dold ? `${namn} är dold i 3D. Visa den igen under "Dolda i 3D".` : `${namn} syns i 3D igen.`;
    this._meddelande(txt); setTimeout(() => this._meddelande(""), 3500);
    if (sr) sr.textContent = txt;
    if (!utanAngra) this._angraNotera(slag, id, vaxelvis(dold ? `Dolde ${namn}` : `Visade ${namn} igen`, () => this._doldSatt(slag, id, !dold, namn, true), () => this._doldSatt(slag, id, dold, namn, true)));
    return true;
  }

  _doldKlick(b) { if (!this._lasStopp(b.dataset.slag, b.dataset.id)) this._doldSatt(b.dataset.slag, b.dataset.id, true, b.dataset.namn || b.dataset.id); }

  // ---------- växter: ta bort från kartan (samma som trädgårdskartan) ----------
  _vaxtKopplad(id) { const d = this._data || {}; return !!((d.alltid && d.alltid[id]) || (d.trad || []).some((t) => t.vaxt === id)); }

  _vaxtBortKnapp(id, namn) {
    if (!this.arAdmin() || this._arLast("vaxt", id) || this._flerIds()) return "";
    if (this._vaxtKopplad(id)) return `<p class="sam">Trädet hör till husmodellen och kan flyttas men inte tas bort härifrån.</p>`;
    return `<button type="button" class="alla" data-act="vbort" data-id="${esc(id)}" data-namn="${esc(namn)}" data-key="vbort">Ta bort från kartan</button>`;
  }

  _vaxtSkrivPos(id, p) {   // en i taget: sparaPos läser om hela listan, och två samtidiga skulle skriva över varandra
    const kor = async () => { this._D = this._D || await import(vaxtModul); return this._D.sparaPos(this._hass, id, p); };
    const r = (this._vaxtKo || Promise.resolve()).then(kor); this._vaxtKo = r.catch(() => {}); return r;
  }
  // p: null = borttagen, undefined = tillbaka till gissat läge, [x, z] = läge
  async _vaxtSattPos(id, p) {
    this._vaxtPos = await this._vaxtSkrivPos(id, p);
    if (this._vaxtPa && this._vaxtFil && this._scen) this._byggVaxter(this._vaxtFil, this._vaxtPos);
    this._alltidUppdatera(); this._etikett(); this._ritaNu();
    this._doldaListaRita();
  }

  async _vaxtBort(id, namn, utanAngra) {
    if (!this.arAdmin() || this._vaxtKopplad(id) || (!utanAngra && this._lasStopp("vaxt", id))) return false;
    const pos = this._vaxtPos || {}, fore = Object.prototype.hasOwnProperty.call(pos, id) ? pos[id] : undefined;
    try { await this._vaxtSattPos(id, null); }
    catch (e) { this._meddelande("Kunde inte spara. Försök igen."); setTimeout(() => this._meddelande(""), 3000); return false; }
    if (this._vaxtVald === id) this._stangPanel(false);
    const txt = `${namn} är borttagen från kartan. Sätt tillbaka den under "Dolda i 3D".`;
    this._meddelande(txt); setTimeout(() => this._meddelande(""), 3500);
    const sr = this.shadowRoot.querySelector(".nav-sr"); if (sr) sr.textContent = txt;
    if (!utanAngra) this._angraNotera("vaxt", id, vaxelvis(`Tog bort ${namn} från kartan`, async () => {
      try { await this._vaxtSattPos(id, fore); this._meddelande(`${namn} är tillbaka på kartan.`); setTimeout(() => this._meddelande(""), 3000); return true; } catch (e) { return false; }
    }, () => this._vaxtBort(id, namn, true)));
    return true;
  }

  async _vaxtTillbaka(id, namn) {   // ur listan: gissat läge om det finns, annars mitt i vyn (dra den sedan rätt)
    const v = this._vaxtFil && (this._vaxtFil.vaxter || []).find((q) => q.id === id);
    const t = this._controls && this._controls.target, p = v && v.gissning ? undefined : [Math.round((t ? t.x : 0) * 100) / 100, Math.round((t ? t.z : 0) * 100) / 100];
    try { await this._vaxtSattPos(id, p); }
    catch (e) { this._meddelande("Kunde inte spara. Försök igen."); setTimeout(() => this._meddelande(""), 3000); return; }
    const txt = p ? `${namn} är tillbaka mitt i vyn. Slå på Flytta växter och dra den dit den står.` : `${namn} är tillbaka på sin gissade plats.`;
    this._meddelande(txt); setTimeout(() => this._meddelande(""), 4000);
    const sr = this.shadowRoot.querySelector(".nav-sr"); if (sr) sr.textContent = txt;
    this._angraNotera("vaxt", id, vaxelvis(`Satte tillbaka ${namn}`, () => this._vaxtBort(id, namn, true), async () => { try { await this._vaxtSattPos(id, p); return true; } catch (e) { return false; } }));
  }

  // ---------- listan "Dolda i 3D" under kartan ----------
  _doldaRader() {
    const rader = Object.entries(this._dolda || {}).map(([n, x]) => {
      const i = n.indexOf(":");
      return { n, slag: n.slice(0, i), id: n.slice(i + 1), namn: (x && x.namn) || n.slice(i + 1) };
    });
    if (this._vaxtPa && this._vaxtFil && this._vaxtPos) for (const v of this._vaxtFil.vaxter || []) {
      if (this._vaxtPos[v.id] === null) rader.push({ n: "vaxt:" + v.id, slag: "vaxt", id: v.id, namn: [v.typ, v.namn].filter(Boolean).join(" ") || v.id });
    }
    return rader.sort((a, b) => a.slag.localeCompare(b.slag) || a.namn.localeCompare(b.namn, "sv"));
  }

  _doldaListaRita() {
    const s = this.shadowRoot;
    if (!s) return;
    let det = s.querySelector(".dolda");
    if (!det) {
      const fore = s.querySelector(".entlista");
      if (!fore) return;
      fore.insertAdjacentHTML("afterend", `<details class="entlista dolda" hidden><summary>Dolda i 3D</summary><p class="dhj">Tryck för att visa igen.</p><ul></ul></details>`);
      det = s.querySelector(".dolda");
      det.addEventListener("click", (e) => {
        const b = e.target.closest("button[data-dold]");
        if (!b) return;
        const { slag, id, namn } = b.dataset;
        const sum = det.querySelector("summary");
        const klar = () => { if (!det.hidden) sum.focus({ preventScroll: true }); else if (this._canvas) this._canvas.focus({ preventScroll: true }); };   // knappen försvinner: fokus stannar i listan
        (slag === "vaxt" ? this._vaxtTillbaka(id, namn) : this._doldSatt(slag, id, false, namn)).then(klar);
      });
    }
    const rader = this.arAdmin() ? this._doldaRader() : [];
    det.hidden = !rader.length;
    const sig = rader.map((r) => r.n).join("|");
    if (sig === this._doldaSig) return;
    this._doldaSig = sig;
    det.querySelector("summary").textContent = `Dolda i 3D (${rader.length})`;
    det.querySelector("ul").innerHTML = rader.map((r) => `<li><button type="button" data-dold="${esc(r.n)}" data-slag="${esc(r.slag)}" data-id="${esc(r.id)}" data-namn="${esc(r.namn)}" aria-label="${esc(r.namn)}, ${SLAG[r.slag] || ""}. ${r.slag === "vaxt" ? "Sätt tillbaka på kartan" : "Visa i 3D igen"}">${esc(r.namn)}<span class="kat">${esc(SLAG[r.slag] || r.slag)} · ${r.slag === "vaxt" ? "Sätt tillbaka" : "Visa igen"}</span></button></li>`).join("");
  }
}

export { Dolda as Metoder };
