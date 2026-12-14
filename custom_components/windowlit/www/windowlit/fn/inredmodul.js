// I48 2026-12-10: Inred-modulen (Föremål-verktyget) laddas av fn/foremal.js (startvikten). Var fn/foremal.js fram till PR-4 del 3.
// #27 kärnan: Föremål (GENOMGANG "#26–#28 granskning", arkitektpunkt 4–5, UX-punkt 5). Data och geometri: fn/byggsats.js.
// Alla ser föremålen (lagret läggs på modellen när kortet startar och när någon sparar). Bara admin får verktygsraden:
//   Lägg till föremål → typ ur byggsatsen eller ur egna katalogen → mått, färger, namn, länk (referens) → placera (tryck på
//   golvet i 3D, eller pilknapparna och vridning) → Lägg till. Förhandsvisningen syns direkt i 3D, inget sparas förrän då.
//   #29a: föremålet dras direkt i 3D, hörn och kanter ändrar storleken (fn/inred.js); mattor ligger underst (byggsats.js mattLager).
//   Ändra föremål → tryck på en möbel: ett tillagt föremål ändras/tas bort; modellens möbler kan bytas ut eller döljas.
//   #29a2: modellens möbler (hus.json "mobler") dras, vrids och sparas som egna föremål (Återställ läget); lampor och givare som står
//   på möbeln följer med. Kopiera/Klistra in (knappar, Ctrl+C/Ctrl+V) för båda sorterna; kopian får eget id och ingen entitet.
//   Varje sparad ändring kan ångras (kortets Ångra-knapp och Ctrl+Z).
// Ärligt flöde (UX 5): produktlänkar sparas bara som referens – kortet kan inte läsa andras webbplatser. Foto som yta: Egna ytor.
// Sparat = sg_foremal skrivs (läs om → ändra → skriv) och scenen byggs om med samma kameravy; andra skärmar följer med (folj).
import { THREE, esc } from "../oversikt.js";
import { LIGGER } from "./utemallar.js";
import { TOMT } from "./tomtplats.js";
import { FM_NYCKEL, KAT_NYCKEL, TYPER, GRUPPER, FM_ID, normLager, normKatalog, nyttId, giltigForemal, kanDoljas, kanFlyttas, familj, mobelAv, mobelMatt, orgObjekt, flyttare, gissaTyp, stam, byggObjekt, mattLager, fastaMattor, katalogFil, lasKatalogFil } from "./byggsats.js";
import { Inred, INRED_CSS } from "./inred.js";   // #29a: dra, storlek, snäpp mot vägg, vy uppifrån
import { ytaUnder, lasPos, skrivPos } from "./placering.js";
import { hornVarld } from "./lampbojd.js";
import { LAMP, arLampa } from "./lampforemal.js";   // LM-4: sök lampmodell, längd, antal, koppling
import { MED } from "./moblerflera.js";   // R4c: flera möbler på en gång

const IKON = '<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11V8a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v3a2 2 0 0 0-2 2v2H6v-2a2 2 0 0 0-2-2zm-2 2a2 2 0 0 1 4 0v4h12v-4a2 2 0 0 1 4 0v6h-2v1h-2v-1H6v1H4v-1H2z"/></svg>';
const VRID = 15, LAMPA = /^(lampa_|takarm_|kronan_|armatur_)/;
const TEXTFALT = /^(INPUT|TEXTAREA|SELECT)$/;
// punkt i planet (m) från läget fran till läget till (vrid runt möbelns mitt som byggObjekt); null = punkten ligger inte på möbeln
function foljPunkt(fran, till, b, d, x, z) {
  const v = ((fran.rikt || 0) * Math.PI) / 180, c = Math.cos(v), s = Math.sin(v), dx = x - fran.x, dz = z - fran.z;
  const lx = dx * c - dz * s, lz = dx * s + dz * c;
  if (Math.abs(lx) > b / 2 + 0.03 || Math.abs(lz) > d / 2 + 0.03) return null;
  const w = ((till.rikt || 0) * Math.PI) / 180, C = Math.cos(w), S = Math.sin(w);
  return [Math.round((till.x + lx * C + lz * S) * 100) / 100, Math.round((till.z - lx * S + lz * C) * 100) / 100];
}
const smatt = (s) => (/^[A-ZÅÄÖ]{2}/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));   // "TV bänk" behåller TV (som placering.js)
const m2 = (v) => (Math.round(v * 100) / 100).toFixed(2).replace(".", ",") + " m";
const CSS = `.fmpanel{flex:1 1 100%;min-width:0;box-sizing:border-box;padding:2px 0 6px;color:var(--sg-text);font-size:var(--sg-fs)}
  .fmpanel[hidden]{display:none}
  .fmpanel h3{font-size:var(--sg-fs);margin:2px 0 4px}
  .fmpanel h3:focus-visible{outline:3px solid var(--sg-aktiv);outline-offset:2px}
  .fmpanel p{margin:0 0 6px;color:var(--sg-text-2);line-height:1.4}
  .fmpanel fieldset{border:1px solid var(--sg-kant-svag);border-radius:var(--sg-r);margin:0 0 8px;padding:4px 8px 8px;min-width:0}
  .fmpanel legend{padding:0 4px;color:var(--sg-text-2)}
  .fmk{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0}
  .fmpanel button{min-height:44px;min-width:44px;padding:0 12px;font:inherit;color:var(--sg-text);cursor:pointer;border-radius:var(--sg-r);border:1px solid var(--sg-kant-yta);background:var(--sg-yta-rad)}
  .fmpanel button:disabled{opacity:.55;cursor:default}
  .fmpanel button.hu{background:var(--sg-aktiv);color:var(--sg-aktiv-text);border-color:var(--sg-aktiv)}
  .fmpanel button[aria-pressed="true"]{color:var(--sg-text);background:var(--sg-yta-rad);border:2px solid var(--sg-aktiv)}
  .fmpanel button:focus-visible,.fmpanel input:focus-visible,.fmpanel select:focus-visible{outline:3px solid var(--sg-aktiv);outline-offset:2px}
  .fmpanel label{max-width:100%;box-sizing:border-box;display:inline-flex;flex-direction:column;gap:4px;margin:0 8px 6px 0}
  .fmpanel label.rad{flex-direction:row;align-items:center;min-height:44px}
  .fmpanel input[type=number],.fmpanel input[type=text],.fmpanel input[type=url],.fmpanel select{min-height:44px;box-sizing:border-box;border-radius:var(--sg-r);background:var(--sg-kontroll);color:var(--sg-text);border:1px solid var(--sg-kant);font:inherit;padding:0 8px;color-scheme:var(--sg-schema)}
  .fmpanel input[type=number]{width:6.5em}
  .fmpanel input[type=text]{width:16em;max-width:100%}
  .fmpanel input[type=url]{width:22em;max-width:100%}
  .fmpanel input[type=color]{width:56px;height:44px;padding:2px;border-radius:var(--sg-r);border:1px solid var(--sg-kant);background:var(--sg-kontroll)}
  .fmpanel input[type=checkbox]{width:22px;height:22px;accent-color:var(--sg-aktiv)}
  .fmtyp{display:flex;flex-wrap:wrap;gap:6px}
  .fmplats{font-weight:600;color:var(--sg-text)}
  .fmlista{list-style:none;margin:0 0 6px;padding:0;display:grid;gap:4px}
  .fmlista li{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
  .fmkopp{display:inline-flex;align-items:center;gap:4px;font-weight:600;border:1px solid currentColor;border-radius:var(--sg-r);padding:1px 8px 1px 6px}
  .fmkopp svg{width:16px;height:16px;flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round}
  .fmpanel input.fmfil{display:none}
  ${INRED_CSS}`;

export default {
  ...TOMT, ...MED, ...LAMP,
  async start(ctx) {
    const k = this.k = ctx.kort; this.admin = !!ctx.admin; k._fmAktiv = this;
    this.pa = false; this.utkast = null; this.bas = null; this.forh = null; this.dolt = []; this.sparar = false; this.katalog = {};
    const efter = k._fmEfter; k._fmEfter = null;
    if (this.admin) {
      this.tangAc = new AbortController();   // raden kan leva kvar när huset byggs om: en stoppad instans får inte fortsätta lyssna på den
      this.byggRad(); this.inred = new Inred(this);
      if (k.dataset.design === "2") Promise.all([import("./mobelblock.js"), import("./vaggvy.js"), import("./regelfalt.js")]).then(([b, v, r]) => { if (this.stopp_) return; this.blk = new b.Block(this); this.vv = new v.Vaggvy(this); this.rg = new r.Regler(this); }).catch(console.error);   // I48
      // Ctrl+C / Ctrl+V när en möbel är vald (inte i textfält)
      k.shadowRoot.addEventListener("keydown", (e) => this.tangent(e), { signal: this.tangAc.signal });
      try { this.katalog = normKatalog(await k._lasa(KAT_NYCKEL)); } catch (e) { this.katalog = {}; }
      if (this.stopp_) return;
      if (efter && efter.pa) {
        this.satt(true, true); this.meddela(efter.medd);
        const f = efter.fokus === "bild" ? this.inred.bar.querySelector("button") : efter.fokus === "rad" ? this.knapp : null; if (f && !k.shadowRoot.activeElement) f.focus({ preventScroll: true });
      }
    }
    try {   // en annan skärm (eller tvillingimporten) har ändrat föremålen: bygg om – men inte mitt i ett utkast
      const K = await k._kalla(), av = K.folj ? K.folj(FM_NYCKEL, (v) => this.andradUtifran(v)) : null;
      if (this.stopp_) { if (av) av(); } else this.avFolj = av;
    } catch (e) { k._fel("föremålen (följa ändringar)", e); }
  },
  stopp() {
    const k = this.k; this.stopp_ = true;
    if (this.avFolj) try { this.avFolj(); } catch (e) {}
    if (this.tangAc) this.tangAc.abort();
    if (k._tryckKrok === this.krok) k._tryckKrok = null;
    clearTimeout(this.stm); this.hornStang();
    if (this.inred) { if (!k._fmBygger) this.inred.lamna(true); this.inred.riv(); } if (this.vv) this.vv.riv();   // byggs huset om efter Spara ligger vyn kvar
    this.rensaForh();
    if (this.admin) k._ovTaBort("foremal");
  },

  tidpunkt() { if (this.inred && (this.pa || this.inred.efterGa)) this.inred.synk(); },

  // ---------- data ----------
  lager() { return normLager(this.k._fmLagring); },
  andradUtifran(v) {
    if (this.sparar || this.k._fmBygger || JSON.stringify(normLager(v)) === JSON.stringify(this.lager())) return;
    if (this.utkast || this.bas) { this.vantar = true; this.meddela("Föremålen har ändrats på en annan skärm. Huset byggs om när du är klar här."); return; }
    this.rensaAngra(); this.ombygg("", this.pa);
  },
  async skriv(andra) {   // läs om → ändra → skriv (en annan skärm kan ha skrivit under tiden)
    this.k._fmLagring = await this.k._andra(FM_NYCKEL, (v) => { andra(v); });   // folj-ekot av den egna skrivningen ska inte ge en andra ombyggnad
  },
  async ombygg(medd, pa) {   // scenen byggs om med lagret (samma väg som vid start); kameran och verktyget står kvar
    const k = this.k; if (!k._cam) return;
    if (k._kam && k._kam.steg) k._kam.steg(1);   // sparat mitt i inflygningen: räkna den som klar
    const f = k._vyFore, vy = { p: (f ? f.p : k._cam.position).clone(), t: (f ? f.t : k._controls.target).clone() };   // _vyFore: Gå runt eller Åk med har kameran (fn/inifran.js)
    k._fmEfter = { pa: !!pa && this.admin, medd, fokus: this.fokusI }; this.fokusI = null;
    this.rensaForh();
    k._fmBygger = true;
    try { await k._byggOm(); } finally { k._fmBygger = false; }
    if (k._fmUpp && this.inred) this.inred.las(true);   // nya kontroller: lås vyn uppifrån igen innan kameran ställs
    if (k._cam && k._controls) { k._cam.position.copy(vy.p); k._controls.target.copy(vy.t); k._controls.update(); k._ritaNu(); }
  },

  // ---------- verktygsraden ----------
  byggRad() {
    const k = this.k;
    this.rad = k._ovRad("foremal");
    this.rad.innerHTML = `<style>${CSS}</style>${IKON}<span class="ovt"><b>Föremål</b> – lägg till möbler och saker efter verkligheten; flytta, vrid, kopiera, byt ut eller dölj modellens. Alla ser dem.</span>
      <div class="ovk"><button type="button" data-fm="ny">Lägg till föremål</button><button type="button" data-fm="nylampa">Lägg till lampa</button><button type="button" data-fm="vaxla" aria-pressed="false">Ändra föremål</button></div>
      <div class="fmpanel" hidden></div><p class="ovstatus" role="status" aria-live="polite"></p>`;
    this.knapp = this.rad.querySelector("[data-fm=vaxla]"); this.panel = this.rad.querySelector(".fmpanel"); this.statusEl = this.rad.querySelector(".ovstatus");
    const o = { signal: this.tangAc.signal };
    this.rad.addEventListener("click", (e) => this.klick(e), o);
    this.rad.addEventListener("input", (e) => this.andra(e), o);
    this.rad.addEventListener("change", (e) => this.andra(e, true), o);
    this.rad.addEventListener("keydown", (e) => { if (e.key === "Escape" && this.pa) { e.stopPropagation(); e.preventDefault(); this.esc(); } }, o);
  },
  meddela(t) { if (!this.statusEl) return; this.inred.sag(t); clearTimeout(this.stm); this.statusEl.textContent = t || ""; if (t) this.stm = setTimeout(() => { this.statusEl.textContent = ""; this.inred.sag(""); }, 12000); },
  satt(pa, tyst) {
    if (pa && this.k._lage) this.k._lage.oppnar("inred");   // U6a: ett verktyg i taget
    const k = this.k; this.pa = pa;
    this.knapp.setAttribute("aria-pressed", String(pa)); this.knapp.textContent = pa ? "Klar med föremål" : "Ändra föremål";
    if (pa) { k._tryckKrok = this.krok = (e) => { this.tryck(e); return true; }; if (k._vald) k._stangPanel(false); this.inred.lyssna(true); }
    else { if (k._tryckKrok === this.krok) k._tryckKrok = null; this.inred.slut(null, true); this.inred.lyssna(false); this.utkast = null; this.bas = null; this.rensaForh(); this.inred.lamna(this.vantar); if (this.vantar) { this.vantar = false; this.ombygg("Föremålen har uppdaterats från en annan skärm.", false); } }
    this.rita();
    if (!tyst) this.meddela(pa ? "Tryck på en möbel i 3D för att flytta, vrida eller kopiera den. Esc avslutar." : "");
  },
  sparaStart() {   // knapparna stängs av och huset byggs om: kom ihåg var fokus var
    const a = this.k.shadowRoot.activeElement; this.fokusI = this.inred.iBarFokus() ? "bild" : a && this.rad.contains(a) ? "rad" : null;
    this.sparar = true; this.rita();
  },
  upptagen() { if (this.sparar) { this.meddela("Sparar … vänta tills det är klart."); return true; } return false; },
  esc() {
    if (this.upptagen()) return;
    if (this.hornEd && this.hornEd._slingEsc()) return;   // LM-12: först Ändra formen
    if (this.utkast || this.bas) { this.avbryt(); this.meddela("Avbrutet. Inget har ändrats."); }
    else this.stang();
  },
  stang() {   // fokus stannar där man är: i bilden (canvas, knapparna i bilden) eller i verktygsraden – sidan rullar inte bort
    const a = this.k.shadowRoot.activeElement, bild = a === this.k._canvas || this.inred.iBarFokus();
    this.satt(false); (bild ? this.k._canvas : this.knapp).focus({ preventScroll: true });
  },
  avbryt() { this.utkast = null; this.bas = null; this.rensaForh(); this.rita(true); if (this.vantar) { this.vantar = false; this.rensaAngra(); this.ombygg("Föremålen har uppdaterats från en annan skärm.", this.pa); } },

  // ---------- tryck i 3D ----------
  tryck(e) {
    const k = this.k;
    if (k._tryckKrok !== this.krok || this.upptagen() || this.hornEd) return;
    let tr = k._plocka(e);
    if (this.utkast) {   // flytta utkastet dit man tryckte
      if (!this.utkast.typ) return this.meddela("Välj vad det är först.");
      if ((e.shiftKey || e.ctrlKey || e.metaKey || this.medPa) && !this.last()) return this.medTryck(e);
      if (!this.utkast.ny) {   // R8: som man är van – tryck bredvid avmarkerar, tryck på en annan möbel väljer den. Bara något nytt ställs med ett tryck
        if (this.inred.traffar(e, true)) return;
        if (this.andrat()) return this.meddela(`Spara eller avbryt ${this.utkast.namn} först.`);
        const vantar = this.vantar; this.avbryt(); if (vantar) return;
        if (!tr || /^(golv_|mark|dack_(?!.*mobel))/.test(tr.object.name || "")) return this.meddela("Inget valt.");
        return this.tryck(e);
      }
      // mot golvplanet där utkastet står (inte första träffen): man kan trycka "genom" en hög garderob eller en vägg
      const gy = this.golvUnder(this.utkast), pt = k._ray && k._ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -gy), new THREE.Vector3());
      const q = pt && Math.hypot(pt.x - this.utkast.x, pt.z - this.utkast.z) < 60 ? pt : tr && tr.point;
      if (!q) return this.meddela("Tryck på golvet där föremålet ska stå.");
      this.utkast.x = q.x; this.utkast.z = q.z; this.landa(true); this.visaForh(); this.rita();
      return this.meddela(this.platsText());
    }
    if (tr && LAMPA.test(tr.object.name || "")) {   // taklampan skymmer möbeln under, särskilt uppifrån: lampor flyttas med Placera, så trycket menar det som är under
      const d = k._data, nasta = k._ray.intersectObjects(k._pickMal.filter((m) => m.visible && m.parent && m.parent.visible !== false), false).find((x) => !LAMPA.test(x.object.name || "") && !(d.krokar && d.krokar.lampobjekt && x.object.name in d.krokar.lampobjekt && !FM_ID.test(x.object.name)));
      if (nasta) tr = nasta;
    }
    const ln = !(tr && FM_ID.test(tr.object.name || "")) && this.lampNara(e); if (ln) return this.oppna(ln);
    if (!tr) return this.meddela("Ingen möbel där. Tryck på en möbel, eller Lägg till föremål.");
    if (!k._visning && tr.object.parent === k._tak) return this.meddela("Taket är i vägen. Välj Inomhus och tryck på möbeln igen.");
    const nm = tr.object.name || "";
    if (/^trad_\d+_/.test(nm)) return this.meddela("Trädet hör till växterna. Stäng Inred, slå på lagret Växter – namn och info och välj Flytta växter.");
    if (FM_ID.test(nm) && this.lager()[nm]) {
      const mobel = this.lager()[nm].typ === "matta" ? this.mobelPaMatta(tr) : null;   // ett tryck mellan bordsbenen menar bordet
      if (!mobel || FM_ID.test(mobel)) return this.oppna(mobel || nm);
      return this.valjBas(mobel);
    }
    const n0 = k._arForemal(nm) ? nm : k._foremalVidPunkt(tr.point);   // en matta kommer sist även där
    if (n0 && FM_ID.test(n0) && this.lager()[n0]) return this.oppna(n0);
    const n = n0 && mobelAv(k._data, n0);
    if (n && /matta/.test(n)) { const pa = this.mobelPaMatta(tr); if (pa && pa !== n) return FM_ID.test(pa) ? this.oppna(pa) : this.valjBas(pa); }   // modellens matta: bordet ovanpå går före
    this.valjBas(n);
  },
  // trycket träffade en matta: går strålen genom en möbel som står på golvet (mellan benen, under skivan)? Den som är närmast mattan.
  mobelPaMatta(tr) {
    const k = this.k, d = k._data, lager = this.lager();
    if (!this.mobelB || this.mobelB.d !== d) {
      const l = new Map();
      for (const [n, b] of k._objBox()) {
        const f = FM_ID.test(n) ? lager[n] : null;
        if (f ? f.typ === "matta" || (TYPER[f.typ] && TYPER[f.typ].lage === "tak") : !k._arForemal(n) || !kanFlyttas(d, n)) continue;
        const s = f ? n : mobelAv(d, n); if (!f && /matta/.test(s)) continue;
        (l.get(s) || l.set(s, new THREE.Box3()).get(s)).union(b);
      }
      this.mobelB = { d, l };
    }
    const p = new THREE.Vector3(); let bast = null, ba = Infinity;
    for (const [n, b] of this.mobelB.l) {
      if (b.min.y > tr.point.y + 0.3 || b.max.y < tr.point.y + 0.03 || b.max.x - b.min.x > 5 || b.max.z - b.min.z > 5) continue;   // väggskåp, andra mattor, listverk runt hela rummet
      if (!b.containsPoint(tr.point) && !k._ray.ray.intersectBox(b, p)) continue;
      if (!b.containsPoint(tr.point) && p.distanceTo(k._cam.position) > tr.distance) continue;   // bakom mattan
      const a = b.distanceToPoint(tr.point) * 100 + (b.max.x - b.min.x) * (b.max.z - b.min.z);
      if (a < ba) { ba = a; bast = n; }
    }
    return bast;
  },
  valjBas(n) {   // en av modellens möbler: i handen direkt (dra, pilar, vrid), som ett tillagt föremål (#29a2)
    const k = this.k;
    if (!n || !kanFlyttas(k._data, n)) return this.meddela("Det går inte att ändra här. Väggar, dörrar, fönster och lampor har egna verktyg – tryck på en möbel eller en sak på tomten.");
    this.modellUtkast(n);
  },
  sensorPa(n) {   // Byt ut och Dölj: en sensor knuten till möbeln skulle tappa sin plats (Flytta tar den med sig)
    const k = this.k, fam = new Set(familj(k._data, n)), knutna = Object.entries(k._entKopp || {}).filter(([, o]) => fam.has(o)).map(([e]) => e);
    if (!knutna.length) return false;
    this.meddela(`En sensor sitter på ${smatt(k._foremalNamn(n))} (${knutna.slice(0, 3).join(", ")}). Lossa den först (tryck på sensorn → Lossa från …), annars tappar den sin plats. Flytta går bra – sensorn följer med.`);
    return true;
  },

  // ---------- modellens möbler: flytta, vrida, kopiera (#29a2) ----------
  plats(g) {   // möbelns läge nu: sparad flytt, annars modellens
    const f = this.lager()[g], m = mobelMatt(this.k._data, g);
    return f && !f.dold && !FM_ID.test(g) && "rikt" in f ? { x: f.x, z: f.z, y: f.y, rikt: f.rikt } : m ? { x: m.x, z: m.z, y: m.y, rikt: 0 } : null;
  },
  modellUtkast(g, o = {}) {   // o: { id, ny, kopia, x, z, y, rikt, namn }
    const k = this.k, m0 = mobelMatt(k._data, g);
    if (!m0) return this.meddela(o.kopia && !o.ny ? "Möbeln som kopian gjordes av finns inte längre i modellen. Ta bort kopian i listan Tillagda föremål." : "Möbeln hittades inte i modellen.");
    if (!this.pa) this.satt(true, true);
    this.rensaForh(); this.bas = null;
    const p = o.kopia ? { x: m0.x, z: m0.z, y: m0.y, rikt: 0 } : this.plats(g), golv0 = ytaUnder(k, m0.x, m0.z, { golv: true, dack: true, utan: familj(k._data, g).flatMap((n) => k._meshPerNamn[n] || []) });
    this.utkast = { id: o.id || g, ny: !!o.ny, typ: "modell", modell: g, kopia: !!o.kopia, namn: o.namn || k._foremalNamn(g),
      x: o.x != null ? o.x : p.x, z: o.z != null ? o.z : p.z, y: o.y != null ? o.y : p.y, rikt: o.rikt != null ? o.rikt : p.rikt,
      m: [m0.b, m0.d, m0.h].map((v) => Math.max(1, Math.round(v * 100))), m0, hojd: Math.max(-0.15, m0.y - (golv0 ? golv0.y : 0)) };   // under noll: plattor och lådor som är nedsänkta i marken
    const u = this.utkast;
    if (o.kopia && o.y == null) this.landa(true); else this.sattUnderlag(u);
    this.startLage = { x: u.x, z: u.z, y: u.y, rikt: u.rikt, namn: u.namn };   // för Klistra in: har något ändrats?
    // originalet göms medan det är i handen (möbelns egna nät, se kortets _byggScen); en sparad kopia döljer sitt eget nät
    this.doltMod = o.kopia ? (k._meshPerNamn[u.id] || []) : [...familj(k._data, g).flatMap((n) => k._meshPerNamn[n] || []), ...k._armNat(g)];
    for (const x of this.doltMod) x.visible = false;
    if (!o.kopia && k._mobDolj) { k._mobDolj(g, true); this.doltG = g; }
    this.visaForh(); k._krockStart(); this.inred.borja(); this.rita(true);
    this.meddela(`${u.namn} vald${u.kopia && u.ny ? " (kopia)" : ""}. ${this.platsText()}`);
  },
  modellForh(u) {   // förhandsvisningen byggs en gång (lokalt runt mitten, underkanten på 0) och flyttas sedan bara
    const k = this.k, d = k._data, T = flyttare(u.m0, { x: 0, z: 0, y: 0, rikt: 0 }), g = new THREE.Group(), mat = new Map();
    g.name = "fm_forhand"; g.userData.id = u.id;
    for (const n of familj(d, u.modell)) {
      const o = orgObjekt(d, n); if (!o) continue;
      for (const del of o.d || []) {
        const p = new Float32Array(del.p.length);
        for (let i = 0; i < p.length; i += 3) { const q = T(del.p[i], del.p[i + 1], del.p[i + 2]); p[i] = q[0] / 100; p[i + 1] = q[1] / 100; p[i + 2] = q[2] / 100; }
        const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(p, 3)); geo.setIndex(del.i);
        const ng = geo.toNonIndexed(); geo.dispose(); ng.computeVertexNormals();
        if (!mat.has(del.m)) { const e = (d.material && d.material[del.m]) || {}; mat.set(del.m, new THREE.MeshLambertMaterial(Object.assign({ color: e.c || "#9aa0a6", side: THREE.DoubleSide }, e.o != null ? { transparent: true, opacity: e.o } : {}))); }
        g.add(new THREE.Mesh(ng, mat.get(del.m)));
      }
    }
    return g;
  },
  // lampor, symboler, Zigbee- och nätverksenheter som står på möbeln flyttas med den (från läget fran till läget till). -> antal
  async foljMed(g, fran, till, redan = new Set()) {   // redan = saker som en annan möbel i samma flytt tagit med
    const ny = (n) => !redan.has(n) && !!redan.add(n);
    const k = this.k, m0 = mobelMatt(k._data, g), ut = { antal: 0, fel: [] }; if (!m0 || !fran || !till) return ut;
    // på möbeln = ovanför golvet och högst 30 cm över dess överkant (inte en givare i taket eller en pendel över bordet)
    const P = (x, z) => foljPunkt(fran, till, m0.b, m0.d, x, z), uppe = (y) => y >= fran.y + 0.05 && y <= fran.y + m0.h + 0.3, egna = new Set(familj(k._data, g));
    const hojd = (karta, id) => { const m = karta && karta.get && karta.get(id); return m ? uppe(m.position.y) : true; };   // symbolen syns inte: bara planet
    const NAMN = { sg_lampor_pos: "lamporna", sg_enheter_pos: "symbolerna", sg_zigbee_pos: "Zigbee-enheterna", sg_nat_pos: "nätverksenheterna" };
    const skriv = async (nyckel, andra) => { try { let n = 0; await k._andra(nyckel, (v) => { n = andra(v); return n ? null : { skriv: null }; }); ut.antal += n || 0; } catch (e) { ut.fel.push(NAMN[nyckel] || nyckel); k._fel("möbelns saker (" + nyckel + ")", e); } };
    if (k._lampM) {   // lampan står på möbeln: läget följer med (en lampa som är en del av möbeln utan eget läge flyttas redan med modellen)
      const nya = {};
      for (const [ent, L] of k._lampM) {
        if ((L.ute && !(L.enkel && !L.spot && lasPos((k._lampPos || {})[ent]))) || !L.meshes || !L.meshes[0]) continue;
        const p = L.meshes[0].position, x = L.c0.x + p.x, z = L.c0.z + p.z, q = P(x, z);
        if (q && uppe(L.c0.y + p.y)) nya[ent] = { q, L };
      }
      await skriv("sg_lampor_pos", (v) => {
        let n = 0;
        for (const [ent, { q, L }] of Object.entries(nya)) {
          const gml = lasPos(v[ent]);
          if ((!gml && (L.ute || egna.has(L.namn))) || !ny("lamp:" + ent)) continue;
          v[ent] = skrivPos(Object.assign(gml || { lage: L.lage, h: L.h, pa: L.pa }, { x: q[0], z: q[1] })); n++;
        }
        return n;
      });
    }
    await skriv("sg_enheter_pos", (v) => { let n = 0; for (const [id, p] of Object.entries(v)) if (Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]) && hojd(k._entMesh, id)) { const q = P(p[0], p[1]); if (q && ny("ent:" + id)) { p[0] = q[0]; p[1] = q[1]; n++; } } return n; });
    if (k._data.zigbee && k._zbTillM) await skriv("sg_zigbee_pos", (v) => {
      let n = 0;
      for (const [id, p] of Object.entries(v)) if (Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]) && hojd(k._zbMesh, id)) { const [x, z] = k._zbTillM(p), q = P(x, z); if (q && ny("zb:" + id)) { v[id] = k._zbTillPct(q[0], q[1]); n++; } }
      return n;
    });
    await skriv("sg_nat_pos", (v) => {
      let n = 0;
      for (const [id, p] of Object.entries(v)) if (id !== "_manuell" && Array.isArray(p) && p.length >= 3 && p.every(Number.isFinite) && uppe(p[1])) { const q = P(p[0], p[2]); if (q && ny("nat:" + id)) { p[0] = q[0]; p[1] = Math.round((p[1] + till.y - fran.y) * 100) / 100; p[2] = q[1]; n++; } }
      return n;
    });
    return ut;
  },
  // en flyttad modellmöbel döljs eller byts ut: sakerna på den flyttas tillbaka dit modellen ritar möbeln. -> { folj, fel } eller null
  async tillModellen0(g, f) {
    const m0 = g && mobelMatt(this.k._data, g);
    if (!f || f.dold || FM_ID.test(g) || !("rikt" in f) || !m0) return null;
    const fran = { x: f.x, z: f.z, y: f.y, rikt: f.rikt }, till = { x: m0.x, z: m0.z, y: m0.y, rikt: 0 }, r = await this.foljMed(g, fran, till);
    return { folj: { g, fran, till }, fel: r.fel };
  },
  rensaAngra() {   // en ändring från en annan skärm: föremålens Ångra kan skriva över den, så de tas bort
    if (this.k._angraRensa) this.k._angraRensa((a) => !(a.fore && a.fore.atergor));
  },
  // Ångra (kortets knapp och Ctrl+Z): posterna tillbaka som de var före; folj = [{ g, fran, till }] flyttas tillbaka
  angraBar(text, poster, folj = []) {
    const k = this.k; if (!k._angraNotera) return;
    // modulen startas om (ny instans) när huset byggs om: Ångra körs på den som är igång nu, inte den som registrerade det
    k._angraNotera("fm", Object.keys(poster)[0], this.angraPost(text, poster, folj));
  },
  angraPost(text, poster, folj) {
    const k = this.k;
    return { text, atergor: (om) => { const m = k._fmAktiv; return m && !m.stopp_ ? m.angraKor(text, poster, folj, om) : false; } };
  },
  async angraKor(text, poster, folj, om) {   // om = Gör om (fn/redigera.js); svarar med motsatsen så att steget kan vändas igen
    if (this.upptagen() || this.k._fmBygger) return false;
    if (this.utkast) { this.meddela("Spara eller avbryt det du har i handen först, sedan Ångra."); return false; }
    this.sparaStart(); this.meddela(om ? "Gör om …" : "Ångrar …");
    const fel = [], nu = {};
    try {
      await this.skriv((v) => { for (const [id, p] of Object.entries(poster)) { nu[id] = v[id] == null ? null : JSON.parse(JSON.stringify(v[id])); if (p == null) delete v[id]; else v[id] = p; } });
      const redan = new Set(); for (const f of folj) fel.push(...(await this.foljMed(f.g, f.till, f.fran, redan)).fel);
    } catch (e) { this.sparar = false; this.rita(); this.meddela((om ? "Kunde inte göra om (" : "Kunde inte ångra (") + (e && e.message || "fel") + ")."); return false; }
    this.sparar = false; this.utkast = null; this.doltEget = null;
    await this.ombygg(`${om ? "Gjort om" : "Ångrat"}: ${text.charAt(0).toLowerCase() + text.slice(1)}.${this.felText(fel)}`, this.pa);
    return this.angraPost(text, nu, folj.map((f) => ({ g: f.g, fran: f.till, till: f.fran })));
  },
  felText(fel) { return fel.length ? ` Kunde inte flytta med ${[...new Set(fel)].join(" och ")} – flytta dem för hand.` : ""; },
  async sparaModell() {
    const u = this.utkast, k = this.k, lager = this.lager(), g = u.modell, r2 = (v) => Math.round(v * 100) / 100;
    const namn = String(u.namn || "").trim().slice(0, 60);
    if (u.kopia && !namn) { this.meddela("Ge kopian ett namn."); const f = this.panel.querySelector("[data-f=namn]"); if (f) f.focus(); return; }
    const till = { x: r2(u.x), z: r2(u.z), y: Math.round(u.y * 1000) / 1000, rikt: ((Math.round(u.rikt) % 360) + 360) % 360 };
    const id = u.kopia ? u.id : g, fore = lager[id] ? JSON.parse(JSON.stringify(lager[id])) : null;
    let post = u.kopia ? Object.assign({ kopia: g, namn }, till) : Object.assign({}, till);
    const m0 = u.m0, somModellen = !u.kopia && Math.abs(till.x - m0.x) < 0.006 && Math.abs(till.z - m0.z) < 0.006 && Math.abs(till.y - m0.y) < 0.006 && till.rikt === 0;
    if (somModellen) post = null;
    const ok = post ? giltigForemal(id, post) : true;
    if (ok !== true) return this.meddela(`Kan inte spara: ${ok}. Rätta och försök igen.`);
    const fran = u.kopia ? null : this.plats(g), M = this.medPoster(), redan = new Set(); if (M.fel) return this.meddela(`Kan inte spara. ${M.fel}.`);
    this.sparaStart(); this.meddela("Sparar och bygger om huset …");
    let foljde = 0, fel = [];
    try {
      await this.skriv((v) => { if (post) v[id] = post; else delete v[id]; this.medSkriv(v, M); });
      if (!u.kopia) ({ antal: foljde, fel } = await this.foljMed(g, fran, till, redan));
      for (const f of M.folj) { const r = await this.foljMed(f.g, f.fran, f.till, redan); foljde += r.antal; fel.push(...r.fel); }
    } catch (e) { this.sparar = false; this.rita(); return this.meddela("Kunde inte spara (" + (e && e.message || "fel") + "). Inget har ändrats."); }
    this.sparar = false; this.utkast = null; this.doltEget = null; this.doltMod = null; this.doltG = null;
    this.medKlar(); const text0 = u.kopia ? (u.ny ? `La till en kopia av ${smatt(k._foremalNamn(g))}` : `Ändrade kopian ${namn}`) : post ? `Flyttade ${smatt(u.namn)}` : `Återställde ${smatt(u.namn)}`;
    const text = text0 + this.medText(M); this.angraBar(text, { [id]: fore, ...M.fore }, [...(u.kopia ? [] : [{ g, fran, till }]), ...M.folj]);
    const med = (foljde ? ` ${foljde === 1 ? "En sak" : foljde + " saker"} på möbeln följde med.` : "") + this.felText(fel);
    await this.ombygg(u.kopia ? `${namn} ${u.ny ? "tillagd" : "sparad"} – syns på alla skärmar.${med}` : `${u.namn} ${post ? "flyttad" : "står som i modellen igen"} – syns på alla skärmar.${med}`, true);
  },
  aterstall() {   // Återställ läget: tillbaka dit modellen ritar möbeln (sparas direkt, går att ångra)
    const u = this.utkast; if (!u || u.typ !== "modell" || u.kopia || this.upptagen() || this.medStopp()) return;
    Object.assign(u, { x: u.m0.x, z: u.m0.z, y: u.m0.y, rikt: 0 });
    this.sparaModell();
  },
  valjLista() {   // tangentbord och skärmläsare: modellens möbler per rum (samma sak som att trycka på möbeln i 3D)
    const k = this.k, d = k._data; if (!d || !d.mobler) return "";
    const rum = new Map();
    for (const g of Object.keys(d.mobler)) {
      if (!kanFlyttas(d, g)) continue;
      const m = mobelMatt(d, g), p = this.plats(g); if (!m || !p) continue;
      const r = k._rumVid(p.x, p.z), nyckel = r ? r.namn || r.id : "Ute och övrigt";
      (rum.get(nyckel) || rum.set(nyckel, []).get(nyckel)).push([g, k._foremalNamn(g)]);
    }
    if (!rum.size) return "";
    const grupper = [...rum.entries()].sort((a, b) => a[0].localeCompare(b[0], "sv"))
      .map(([r, l]) => `<optgroup label="${esc(r)}">${l.sort((a, b) => a[1].localeCompare(b[1], "sv")).map(([g, n]) => `<option value="${esc(g)}">${esc(n)}</option>`).join("")}</optgroup>`).join("");
    return `<div class="fmk"><label>Möbel att flytta, vrida eller kopiera<select data-f="valj">${grupper}</select></label><button type="button" data-fm="valjlista" style="align-self:flex-end">Välj</button></div>`;
  },
  // ---------- kopiera och klistra in ----------
  kopiera() {
    const u = this.utkast, k = this.k; if (!u || !u.typ || this.upptagen()) return this.meddela("Välj en möbel först (tryck på den), sedan Kopiera.");
    if (u.typ === "modell") this.urklipp = { id: u.id, modell: u.modell, namn: u.kopia ? u.namn : k._foremalNamn(u.modell), x: u.x, z: u.z, rikt: u.rikt, b: u.m[0] / 100, d: u.m[1] / 100 };
    else this.urklipp = { id: u.id, typ: u.typ, namn: u.namn, m: u.m.slice(), f: u.f.slice(), rikt: u.rikt || 0, lank: u.lank || "", lampa: this.lampFalt(u, true), x: u.x, z: u.z, b: u.m[0] / 100, d: u.m[1] / 100 };
    this.rita(); this.meddela(`${this.urklipp.namn} kopierad. Tryck Klistra in (Ctrl+V) – i det här rummet eller i ett annat.`);
  },
  dubblera() {   // Ctrl+D: kopian står bredvid och är vald
    if (!this.utkast || !this.utkast.typ) return this.meddela("Välj en möbel först.");
    if ((this.med || []).length && this.blk) return this.blk.kopiera();   // I48: Ctrl+D med en grupp i handen
    if (this.medStopp()) return;
    if (this.andrat()) return this.meddela("Spara eller avbryt det du har i handen först, sedan Duplicera.");
    const f = this.urklipp; this.kopiera(); this.klistra(); this.urklipp = f; this.inred.ritaBar();   // det man kopierat tidigare ligger kvar
  },
  andrat() {   // har det som är i handen ändrats sedan det valdes?
    const u = this.utkast; if (!u) return false; if (u.ny) return true;
    if (u.typ === "modell") { const s = this.startLage; return !s || Math.abs(s.x - u.x) > 0.004 || Math.abs(s.z - u.z) > 0.004 || s.rikt !== u.rikt || s.namn !== u.namn; }
    const f = this.lager()[u.id]; return !f || ["x", "z", "rikt", "namn", "lank"].some((n) => (f[n] || "") !== (u[n] || "")) || JSON.stringify(f.m) !== JSON.stringify(u.m) || JSON.stringify(f.f) !== JSON.stringify(u.f) || JSON.stringify(this.lampFalt(f)) !== JSON.stringify(this.lampFalt(u));
  },
  klistra() {
    const c = this.urklipp, k = this.k; if (!c || this.upptagen()) return this.meddela("Inget kopierat än. Välj en möbel och tryck Kopiera.");
    if (this.utkast && this.andrat()) return this.meddela("Spara eller avbryt det du har i handen först, sedan Klistra in.");
    // bredvid originalet om man tittar på samma rum, annars mitt i rummet man tittar på (så går det mellan rum)
    const t = k._controls ? k._controls.target : null, vyRum = t && k._rumVid(t.x, t.z), franRum = k._rumVid(c.x, c.z);
    let p = null;
    if (!vyRum || !franRum || vyRum === franRum) {   // den sida där det är ledigast (inte in under bordet), i samma rum
      const v = (c.rikt * Math.PI) / 180, ax = [Math.cos(v), -Math.sin(v)], az = [Math.sin(v), Math.cos(v)];
      const ex = (Math.abs(ax[0]) * c.b + Math.abs(az[0]) * c.d) / 2, ez = (Math.abs(ax[1]) * c.b + Math.abs(az[1]) * c.d) / 2;
      const egna = new Set([c.id, ...(c.modell ? familj(k._data, c.modell) : [])]), B = k._objBox();
      const krock = (x, z) => {
        let a = 0;
        for (const [n, b] of B) {
          if (egna.has(n) || !(/^(mobel_|fm_|dack_altan_mobel_)/.test(n) || k._tomtsak(n)) || /matta|golvskydd|utekok_golv/.test(n) || b.max.y - b.min.y < 0.03) continue;
          const ox = Math.min(x + ex, b.max.x) - Math.max(x - ex, b.min.x), oz = Math.min(z + ez, b.max.z) - Math.max(z - ez, b.min.z);
          if (ox > 0 && oz > 0) a += ox * oz;
        }
        return a;
      };
      let ba = Infinity;
      for (const f of [1, 2]) for (const [r, l] of [[ax, c.b], [az, c.d]]) for (const s of [1, -1]) {
        const x = c.x + r[0] * s * (l + 0.1) * f, z = c.z + r[1] * s * (l + 0.1) * f;
        if (franRum && k._rumVid(x, z) !== franRum) continue;
        const a = krock(x, z) + (f - 1) * 0.01;   // närmast vinner om det är lika ledigt
        if (a < ba - 1e-4) { ba = a; p = { x, z }; }
      }
      if (!p) p = { x: c.x + 0.3, z: c.z + 0.3 };
    } else p = this.startPlats();
    this.avbryt(true);
    if (c.modell) this.modellUtkast(c.modell, { id: nyttId(), ny: true, kopia: true, namn: c.namn, x: p.x, z: p.z, rikt: c.rikt });
    else { this.ny({ ...c.lampa, typ: c.typ, namn: c.namn, m: c.m.slice(), f: c.f.slice(), rikt: c.rikt, lank: c.lank, x: p.x, z: p.z }); }
    this.meddela(`Kopian av ${c.namn} är vald – dra den dit den ska stå, eller tryck där den ska stå. Tryck sedan Lägg till. ${this.platsText()}`);
  },
  tangent(e) {
    const k = this.k;
    if (!this.pa || !(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || TEXTFALT.test(e.target.tagName || "") || e.target.isContentEditable || k._gaPa || k._tryckKrok !== this.krok) return;
    const t = e.key.toLowerCase();
    if (t === "c" && this.utkast && this.utkast.typ) { e.preventDefault(); e.stopPropagation(); this.kopiera(); }
    else if (t === "d") { e.preventDefault(); e.stopPropagation(); if (!e.repeat) this.dubblera(); }
    else if (t === "v" && this.urklipp) { e.preventDefault(); e.stopPropagation(); this.klistra(); }
  },

  // ---------- utkast ----------
  ny(fran) {   // fran = { ersatter, typ, ... } eller en katalogpost
    if (this.upptagen()) return;
    const k = this.k;
    if (!this.pa) this.satt(true, true);
    this.rensaForh();   // det som var i handen (modellens möbel är gömd medan den flyttas) visas igen
    const t = this.startPlats();
    this.bas = null;
    this.utkast = Object.assign({ id: nyttId(), ny: true, typ: null, namn: "", x: t.x, z: t.z, y: 0, rikt: 0, m: null, f: null, lank: "", iKatalog: false }, fran || {});
    if (this.utkast.typ) this.valjTyp(this.utkast.typ, true, true);
    this.rita(true);
    this.meddela(this.utkast.typ ? this.platsText() : this.utkast.lampa ? "Sök efter lampans modell." : "Välj vad du vill lägga till.");
  },
  startPlats() {   // mitt i vyn; är det strax utanför ett rum (startvyn siktar på husets mitt) → mitt i närmaste rummet
    const k = this.k, t = k._controls ? k._controls.target : { x: 10, z: 0 };
    if (k._rumVid(t.x, t.z)) return { x: t.x, z: t.z };
    let bast = null, ba = 3;
    for (const r of k._data.rum || []) if (r.box) { const b = r.box, a = Math.hypot(Math.max(b[0] - t.x, 0, t.x - b[2]), Math.max(b[1] - t.z, 0, t.z - b[3])); if (a < ba) { ba = a; bast = b; } }
    return bast ? { x: (bast[0] + bast[2]) / 2, z: (bast[1] + bast[3]) / 2 } : { x: t.x, z: t.z };
  },
  valjTyp(typ, behall, kopia) {
    const u = this.utkast, t = TYPER[typ]; if (!u || !t) return;
    const forst = u.ny && !u.ersatter && !kopia && !u.forraTyp && t.lm;
    const forra = u.typ ? TYPER[u.typ] : null;
    u.typ = typ;
    if (!behall || !u.m) u.m = t.m.slice();
    if (!behall || !u.f) u.f = t.f.slice();
    if (!u.namn || (forra && u.namn === forra.namn) || (!behall && this.lampAutoNamn(u))) u.namn = t.namn;
    if (u.ny && !u.ersatter && (t.grupp === "Utomhus" || (t.ute && !kopia)) && this.k._rumVid(u.x, u.z)) Object.assign(u, this.utePlats(t.ute ? { ...u, m: [Math.min(u.m[0], 300), u.m[1], u.m[2]] } : u));
    this.lampTyp(u, t, behall);
    if (!u.ersatter || !behall || t.lm) this.landa(true);
    if (forst) this.lampStart(u);
    this.visaForh(); this.inred.borja();
  },
  franKatalog(id) {
    const p = this.katalog[id]; if (!p) return;
    this.utkast.typ = null; this.utkast.namn = p.namn; this.utkast.m = p.m.slice(); this.utkast.f = p.f.slice(); if (p.lank) this.utkast.lank = p.lank; Object.assign(this.utkast, this.lampFalt(p, true));
    this.valjTyp(p.typ, true);
  },
  oppna(id) {   // ett tillagt föremål: ändra
    const f = this.lager()[id]; if (!f) return;
    if (f.kopia) return this.modellUtkast(f.kopia, { id, ny: false, kopia: true, namn: f.namn, x: f.x, z: f.z, y: f.y, rikt: f.rikt });
    this.bas = null; this.rensaForh();
    this.utkast = Object.assign({ id, ny: false, lank: "" }, JSON.parse(JSON.stringify(f))); this.sattUnderlag(this.utkast); this.lampFyll(this.utkast);
    for (const m of this.k._meshPerNamn[id] || []) m.visible = false;   // originalet göms medan utkastet visas
    this.doltEget = id;
    this.visaForh(); this.k._krockStart(); this.inred.borja(); this.rita(true);
    this.meddela(`${f.namn} vald. ${this.platsText()}`);
  },
  famBox(n) {   // hela möbeln (alla delar)
    const b = new THREE.Box3();
    for (const x of familj(this.k._data, n)) { const e = this.k._foremalBox(x); if (e) b.union(e); }
    return b.isEmpty() ? null : b;
  },
  bytUt(n) {
    if (this.sensorPa(n)) return;
    const k = this.k, b = this.famBox(n); if (!b) return;
    const s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), typ = gissaTyp(n), cm = (v) => Math.max(1, Math.round(v * 100));
    this.ny({ ersatter: n, typ, namn: k._foremalNamn(n), x: c.x, z: c.z, y: b.min.y, m: [cm(s.x), cm(s.z), cm(s.y)], f: TYPER[typ].f.slice() });
  },
  // höjden: på golvet, på närmaste översida (bordslampa, TV) eller golvet under taklampan. Utkastets egna/ersatta nät räknas inte.
  landa(flyttad) {
    const u = this.utkast, k = this.k; if (!u || !u.typ || !k._pickMal) return;
    if (u.ersatter && !flyttad) return;
    if (u.typ === "modell") {   // modellens möbel: samma höjd över golvet (eller däcket) som i modellen – TV:n på väggen, mattan på golvet
      const g = ytaUnder(k, u.x, u.z, { golv: true, dack: true, utan: u.kopia ? k._meshPerNamn[u.id] || [] : familj(k._data, u.modell).flatMap((n) => k._meshPerNamn[n] || []) });   // aldrig ovanpå sig själv (grusytan)
      u.y = Math.round(((g ? g.y : k._golvY || 0) + u.hojd) * 1000) / 1000; u.pa = null; this.sattUnderlag(u, g); return;
    }
    const t = TYPER[u.typ], utan = [...(k._meshPerNamn[u.id] || []), ...(u.ersatter ? familj(k._data, u.ersatter).flatMap((x) => k._meshPerNamn[x] || []) : [])];
    const golv = ytaUnder(k, u.x, u.z, { golv: true, dack: true, utan });
    let y = golv ? golv.y : (k._golvY != null ? k._golvY : 0), pa = null;
    if (t.lage === "yta") {
      let fran, r = null;
      for (let i = 0; i < 4; i++) {   // hoppa över den ersatta möbeln (sammanslagna nät går inte att utesluta)
        r = ytaUnder(k, u.x, u.z, { utan, fran });
        if (!r || !u.ersatter || stam(r.pa) !== u.ersatter) break;
        fran = r.y - 0.01; r = null;
      }
      if (r && r.y > y - 0.001) { y = r.y; pa = /^(golv_|mark)/.test(r.pa) ? null : r.pa; }
    }
    if (t.lage === "hojd") y += (u.hojd || 0) / 100;   // LM-4: lampa på vägg, i tak eller på egen höjd
    u.y = Math.round(y * 1000) / 1000; u.pa = pa; this.sattUnderlag(u, golv);
  },
  last() { const u = this.utkast; return !!(u && u.typ && !u.ny && this.k._arLast("fm", u.id)); },
  kanDoljas(g) { return kanDoljas(this.k._data, g); },
  platsText() { const t = this.platsText0(); return t && t + this.k._krockText(); },
  platsText0() {
    const u = this.utkast, k = this.k; if (!u || !u.typ) return "";
    const rum = k._rumVid(u.x, u.z), i = rum ? `I ${rum.namn || rum.id}` : "Utanför rummen";
    if (u.typ === "modell") { const y = this.underlag(u); return `${i}, ${u.hojd > (u.mark ? 0.2 : 0.1) ? `${m2(u.hojd)} över ${y}` : `står på ${y}`}${u.rikt ? `, vriden ${u.rikt}°` : ""}.`; }
    const t = TYPER[u.typ];
    if (t.lage === "tak") return `${i}, hänger i taket.`;
    if (t.lage === "hojd") return rum && Math.abs(u.hojd + u.m[2] - ((k._data && k._data.takhojd) || 2.5) * 100) < 3 ? `${i}, sitter i taket.` : `${i}, ${m2(u.hojd / 100)} över ${this.underlag(u)}.`;
    if (u.pa) return `${i}, står på ${smatt(k._foremalNamn(FM_ID.test(u.pa) ? u.pa : stam(u.pa)))}, ${m2(u.y - (this.golvUnder(u) || 0))} upp.`;
    if (u.typ === "matta") { const l = this.mattor(u); return `${i}, ligger ${l && l.lyft > 0 ? "ovanpå en annan matta" : `på ${this.underlag(u)}`}.`; }
    return `${i}, ${LIGGER.has(u.typ) ? "ligger" : "står"} på ${this.underlag(u)}.`;
  },
  golvUnder(u) { const g = ytaUnder(this.k, u.x, u.z, { golv: true, dack: true, utan: this.k._meshPerNamn[u.id] || [] }); return g ? g.y : 0; },
  flytta(fram, hoger) {   // relativt kameran: "bort" = in i bilden, "höger" = åt höger på skärmen
    const u = this.utkast, k = this.k; if (!u || !u.typ || k._lasStopp("fm", u.id)) return;
    const f = k._finRikt("fram"), s = k._finSteg();   // längs väggarna, som i Placera (fn/finjustera.js)
    u.x += (f.x * fram - f.z * hoger) * s; u.z += (f.z * fram + f.x * hoger) * s;
    this.landa(true); this.visaForh(); this.rita(); this.inred.iBild(); k._finVisa("fm", u.id);
    this.meddela(this.platsText());
  },
  vrid(g) {
    const u = this.utkast; if (!u || !u.typ || this.k._lasStopp("fm", u.id)) return;
    u.rikt = ((Math.round(u.rikt + g) % 360) + 360) % 360; this.visaForh(); this.rita();
    this.meddela(`Vriden ${u.rikt}°.${this.k._krockText()}`);
  },

  // ---------- förhandsvisning i 3D ----------
  slang(o) { if (!o) return; if (this.k._scen) this.k._scen.remove(o); o.traverse((x) => { if (x.geometry) x.geometry.dispose(); if (x.material) x.material.dispose(); }); },
  rensaForh() {
    const k = this.k; if (this.vv) this.vv.ritaSnart();   // I48: väggvyn stängs när inget är i handen
    this.slang(this.forh); this.forh = null; this.slang(this.mark); this.mark = null;
    this.mattor(null); this.medRensa(); this.medPa = false;
    if (this.doltEget) { for (const m of k._meshPerNamn[this.doltEget] || []) m.visible = true; this.doltEget = null; }
    if (this.doltMod) { for (const m of this.doltMod) m.visible = true; this.doltMod = null; }
    if (this.doltG) { if (k._mobDolj) k._mobDolj(this.doltG, false); this.doltG = null; }
    k._ritaNu && k._ritaNu();
  },
  markera(box) {
    const k = this.k;
    this.slang(this.mark); this.mark = null;
    if (!box || box.isEmpty()) return k._ritaNu();
    this.mark = new THREE.Box3Helper(box.clone().expandByScalar(0.02), 0xffd27a);
    this.mark.material.depthTest = false; this.mark.renderOrder = 999;
    k._scen.add(this.mark); k._ritaNu();
  },
  byggForh(u, matta) {   // ett tillagt föremål som nät (även möbler som följer med, fn/moblerflera.js)
    const { o } = byggObjekt(u.id, u, (this.k._data && this.k._data.takhojd) || 2.5, matta), g = new THREE.Group();
    g.name = "fm_forhand";
    for (const del of o.d) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(del.p.map((v) => v / 100), 3)); geo.setIndex(del.i);
      const ng = geo.toNonIndexed(); geo.dispose(); ng.computeVertexNormals();
      g.add(new THREE.Mesh(ng, new THREE.MeshLambertMaterial(Object.assign({ color: "#" + del.m.slice(3), side: THREE.DoubleSide }, del.po ? { polygonOffset: true, polygonOffsetFactor: -del.po, polygonOffsetUnits: -2 * del.po } : {}))));
    }
    return g;
  },
  visaForh() {
    const k = this.k, u = this.utkast; if (!u || !u.typ || !k._scen) return;
    if (this.vv) this.vv.ritaSnart();   // I48: väggvyn följer med när möbeln flyttas i 3D
    const gammal = [this.mark];   // slängs sist: shadern kompileras inte om för varje steg i en dragning
    if (u.typ === "modell") {   // modellens möbel: byggs en gång, flyttas och vrids sedan bara
      if (!this.forh || this.forh.userData.id !== u.id) { gammal.push(this.forh); this.forh = this.modellForh(u); k._scen.add(this.forh); }
      this.forh.position.set(u.x, u.y, u.z); this.forh.rotation.y = ((u.rikt || 0) * Math.PI) / 180; this.forh.updateMatrixWorld(true);
    } else {
      gammal.push(this.forh);
      const g = this.byggForh(u, this.mattor(u));
      k._scen.add(g); this.forh = g;
    }
    // gula ramen följer föremålets vridning (hörnen = handtagen)
    const q = this.inred.matt(), m = new THREE.Group(), l = new THREE.Box3Helper(new THREE.Box3(new THREE.Vector3(-q.b / 2, 0, -q.d / 2), new THREE.Vector3(q.b / 2, q.h, q.d / 2)), 0xffd27a);
    l.material.depthTest = false; l.renderOrder = 999; m.add(l); m.position.set(q.x, q.y1, q.z); m.rotation.y = (q.rikt * Math.PI) / 180;
    if (u.horn || this.hornEd) { this.slang(l); m.clear(); m.position.set(0, 0, 0); m.rotation.y = 0; m.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(hornVarld(u).map((p) => new THREE.Vector3(p[0], p[1] + u.m[2] / 200, p[2]))), l.material.clone())); m.children[0].renderOrder = 999; }   // LM-12: linjen följer hörnen
    k._scen.add(m); this.mark = m; this.medVisa();
    for (const x of gammal) this.slang(x);
    k._ritaNu();
  },
  // mattornas ordning med utkastet inräknat: de sparade mattorna höjs/sänks medan man drar. u = null → som sparat. -> utkastets { lyft, niva }
  mattor(u) {
    const k = this.k, lager = this.lager(), d = k._data; if (!d || !k._meshPerNamn) return null;
    if (!Object.values(lager).some((f) => f.typ === "matta") && !(u && u.typ === "matta")) return null;
    if (!this.mattB || this.mattB.d !== d) { const fasta = fastaMattor(d.objekt); this.mattB = { d, fasta, bas: mattLager(lager, fasta) }; }
    const { fasta, bas } = this.mattB, alla = Object.assign({}, lager); if (u) alla[u.id] = u;
    const ny = u ? mattLager(alla, fasta) : bas;
    for (const id in bas) if (ny[id] && !(u && id === u.id)) (k._meshPerNamn[id] || []).forEach((m, i) => {
      m.position.y = ny[id].lyft - bas[id].lyft; const po = ny[id].niva + i; m.material.polygonOffsetFactor = -po; m.material.polygonOffsetUnits = -2 * po;
    });
    return (u && ny[u.id]) || null;
  },

  // ---------- spara ----------
  async spara() {
    const u = this.utkast; if (!u || !u.typ || this.upptagen()) return;
    if (u.typ === "modell") return this.sparaModell();
    const namn = String(u.namn || "").trim().slice(0, 60);
    if (!namn) { this.meddela("Ge föremålet ett namn."); const f = this.panel.querySelector("[data-f=namn]"); if (f) f.focus(); return; }
    const lank = String(u.lank || "").trim();
    if (lank && !/^https?:\/\/[^\s"<>]{1,290}$/i.test(lank)) { this.meddela('Länken ska vara en wannadress som börjar med https://, utan mellanslag och utan tecknen " < > (eller lämna den tom).'); return; }
    const post = { typ: u.typ, namn, x: Math.round(u.x * 100) / 100, z: Math.round(u.z * 100) / 100, y: u.y, rikt: u.rikt || 0, m: u.m.map((v) => (TYPER[u.typ].lm ? Math.max(0.5, Math.round(v * 10) / 10) : Math.round(v))), f: u.f.slice(0, 2), ...this.lampFalt(u) };
    if (lank) post.lank = lank;
    if (u.ersatter) post.ersatter = u.ersatter;
    const ok = giltigForemal(u.id, post);
    if (ok !== true) return this.meddela(`Kan inte spara: ${ok}. Rätta och försök igen.`);
    const M = this.medPoster(), redan = new Set(), medFel = []; if (M.fel) return this.meddela(`Kan inte spara. ${M.fel}.`);
    this.sparaStart(); this.meddela("Sparar och bygger om huset …");
    const L = this.lager(), fore = { [u.id]: L[u.id] ? JSON.parse(JSON.stringify(L[u.id])) : null };
    if (u.ersatter) fore[u.ersatter] = L[u.ersatter] ? JSON.parse(JSON.stringify(L[u.ersatter])) : null;
    let ersT = null;
    try {
      await this.skriv((v) => { v[u.id] = post; if (u.ersatter) delete v[u.ersatter]; this.medSkriv(v, M); });
      for (const f of M.folj) medFel.push(...(await this.foljMed(f.g, f.fran, f.till, redan)).fel);
      if (u.ersatter && fore[u.ersatter]) ersT = await this.tillModellen0(u.ersatter, fore[u.ersatter]);
      if (u.ny && u.iKatalog) {
        await this.k._andra(KAT_NYCKEL, (kat) => { kat[nyttId("kat_")] = Object.assign({ typ: post.typ, namn: post.namn, m: post.m, f: post.f, ...this.lampFalt(post, true) }, lank ? { lank } : {}); });
      }
    } catch (e) { this.sparar = false; this.rita(); return this.meddela("Kunde inte spara (" + (e && e.message || "fel") + "). Inget har ändrats."); }
    this.sparar = false; this.utkast = null; this.doltEget = null; this.medKlar(); Object.assign(fore, M.fore);
    this.angraBar((u.ny ? (u.ersatter ? `Bytte ut ${smatt(this.k._foremalNamn(u.ersatter))}` : `La till ${namn}`) : `Ändrade ${namn}`) + this.medText(M), fore, [...(ersT ? [ersT.folj] : []), ...M.folj]);
    await this.ombygg(`${namn} ${u.ny ? (u.ersatter ? "har ersatt det gamla" : "tillagd") : "sparad"} – syns på alla skärmar. ${!arLampa(post.typ) ? "Vill du ha ett foto som yta: Egna ytor → tryck på föremålet." : post.ent ? `Kopplad till ${this.k._namn(post.ent)}.` : "Inte kopplad, så den visas släckt."}${this.felText(medFel)}`, true);
  },
  async taBort(id) {
    const f = this.lager()[id]; if (!f || this.upptagen() || this.k._lasStopp("fm", id)) return;
    this.sparaStart();
    try { await this.skriv((v) => { delete v[id]; }); }
    catch (e) { this.sparar = false; this.rita(); return this.meddela("Kunde inte ta bort. Inget har ändrats."); }
    this.sparar = false; this.utkast = null; this.doltEget = null; this.doltMod = null; this.doltG = null;
    this.angraBar(`Tog bort ${f.namn}`, { [id]: f });
    await this.ombygg(`${f.namn} borttagen.${f.ersatter ? ` Modellens ${smatt(this.k._foremalNamn(f.ersatter))} syns igen.` : ""}`, true);
  },
  async dolj(n, visa) {
    if (this.upptagen() || (!visa && (this.k._lasStopp("fm", n) || this.sensorPa(n)))) return;
    const namn = this.k._foremalNamn(n), fore = this.lager()[n] ? JSON.parse(JSON.stringify(this.lager()[n])) : null;
    this.sparaStart();
    let t = null;
    try { await this.skriv((v) => { if (visa) delete v[n]; else v[n] = { dold: true }; }); if (!visa && fore) t = await this.tillModellen0(n, fore); }
    catch (e) { this.sparar = false; this.rita(); return this.meddela("Kunde inte spara. Inget har ändrats."); }
    this.sparar = false; this.bas = null; this.utkast = null; this.doltMod = null; this.doltG = null;
    this.angraBar(visa ? `Visade ${smatt(namn)} igen` : `Dolde ${smatt(namn)}`, { [n]: fore }, t ? [t.folj] : []);
    await this.ombygg((visa ? `${namn} syns igen.` : `${namn} dold. Visa den igen under Dolda föremål.`) + this.felText(t ? t.fel : []), true);
  },

  // ---------- katalogfilen (öppen JSON) ----------
  laddaNerKatalog() {
    const blob = new Blob([JSON.stringify(katalogFil(this.katalog), null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "sg-katalog.json"; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    this.meddela(`Katalogfilen sparad (${Object.keys(this.katalog).length} egna föremål).`);
  },
  async lasInKatalog(fil) {
    if (!fil) return;
    if (fil.size > 1024 * 1024) return this.meddela("Filen är för stor (högst 1 MB). Inget har ändrats.");
    let r;
    try { r = lasKatalogFil(JSON.parse(await fil.text())); } catch (e) { return this.meddela("Filen är inte giltig JSON. Inget har ändrats."); }
    if (r.fel) return this.meddela(r.fel + " Inget har ändrats.");
    const n = Object.keys(r.poster).length;
    if (!n) return this.meddela(`Inga giltiga föremål i filen${r.fel ? "" : ""}. Inget har ändrats.`);
    try {
      const kat = await this.k._andra(KAT_NYCKEL, (v) => { for (const [id, x] of Object.entries(r.poster)) v[id in v ? nyttId("kat_") : id] = x; });
      this.katalog = normKatalog(kat);
    } catch (e) { return this.meddela("Kunde inte spara katalogen. Inget har ändrats."); }
    this.rita();
    this.meddela(`${n} föremål inlästa i katalogen${r.fel ? `, ${r.fel} felaktiga hoppades över` : ""}.`);
  },

  // ---------- panelen ----------
  klick(e) {
    const b = e.target.closest("button"); if (!b || !(this.rad.contains(b) || this.inred.bar.contains(b))) return;
    if (b.dataset.lmnr) {   // LM-4: en modell i sökningen
      e.stopPropagation(); if (!this.valjLampa(b.dataset.lmnr)) return;
      this.rita(true); if (e.detail) this.inred.rullaTill(this.k._ram_el); this.meddela(`${this.utkast.namn}. ${this.platsText()}`); return this.lampIBild();
    }
    if ("lment" in b.dataset) { e.stopPropagation(); return this.lampEntValj(b.dataset.lment); }
    if ("lmprova" in b.dataset) { e.stopPropagation(); return this.lampProva(b.dataset.lmprova); }   // N15-25b
    const a = b.dataset.fm; if (!a) return;
    e.stopPropagation();
    if (a === "bortval") return this.k._redTaBort();   // FLY-BORT-1
    if (/^blk/.test(a)) return this.blk && this.blk.klick(a, b);   // I48 möbelblock
    if (/^rg/.test(a)) return this.rg && this.rg.klick(a);   // N15-8 Visa bara när / Lever efter
    if (a === "vagg") return this.vv && (this.vv.pa ? this.vv.stang() : this.vv.oppna());   // I48 väggvy
    if (a === "vaxla") { if (!this.upptagen()) this.satt(!this.pa); return; }
    if (a === "klar") { if (!this.upptagen()) this.stang(); return; }   // egen kod: Placera-knappen letar upp data-fm="vaxla"
    if (a === "upp") return this.inred.vaxlaVy();
    if (a === "motvagg") return this.inred.motVagg();
    if (a === "horn") { this.hornOppna(); if (e.detail && this.hornEd) this.inred.rullaTill(this.k._ram_el); return; }
    if (a === "hornrat") return this.hornRat();
    if (this.hornEd && /^horn(dela|klar)$/.test(a)) return this.hornEd._slingKlick(a.slice(4));
    if (a === "ny") { const iBar = this.inred.bar.contains(b); this.ny(); if (iBar) { const h3 = this.panel.querySelector("h3"); if (h3) h3.focus({ preventScroll: true }); this.inred.rullaTill(this.panel); } return; }
    if (a === "nylampa") return this.ny({ lampa: true });
    if (a === "lampa") { this.utkast.lampa = true; return this.rita(true); }
    const fram = () => { if (e.detail) this.inred.rullaTill(this.k._ram_el); };   // valt med finger/mus: bilden fram, där man drar (tangentbordet stannar i panelen)
    if (a === "typ") { this.valjTyp(b.dataset.v); this.rita(true); fram(); this.meddela(this.platsText()); return this.lampIBild(); }
    if (a === "kat") { this.franKatalog(b.dataset.v); this.rita(true); fram(); return this.meddela(this.platsText()); }
    if (a === "byttyp") { const u = this.utkast; u.lampa = !!TYPER[u.typ].lm; u.forraTyp = u.typ; u.typ = null; this.rensaForh(); if (!this.utkast.ny) { this.doltEget = this.utkast.id; for (const m of this.k._meshPerNamn[this.utkast.id] || []) m.visible = false; } return this.rita(true); }
    if (a === "fl") { const [f, h] = b.dataset.v.split(",").map(Number); return this.flytta(f, h); }
    if (a === "vr") return this.vrid(Number(b.dataset.v));
    if (a === "spara") return this.spara();
    if (a === "avbryt") { const l = this.last(); this.avbryt(); return l || this.meddela("Avbrutet. Inget har ändrats."); }
    if (a === "med") { this.medPa = !this.medPa; this.rita(); const n = this.panel.querySelector("[data-fm=med]"); if (n) n.focus({ preventScroll: true }); return this.meddela(this.medPa ? "Tryck på de möbler som ska följa med." : "Nu flyttar ett tryck möbeln igen."); }
    if (a === "medslapp") { this.medRensa(); this.medPa = false; this.rita(); this.k._ritaNu(); const n = this.panel.querySelector("[data-fm=med]"); if (n) n.focus({ preventScroll: true }); return this.meddela("Bara en möbel flyttas."); }
    if (/^(tabort|bytut|dolj|byttyp|dubblera)$/.test(a) && this.medStopp()) return;
    if (a === "tabort") return this.taBort(this.utkast.id);
    if (a === "tabortid") return this.taBort(b.dataset.v);
    if (a === "andra") { this.oppna(b.dataset.v); return fram(); }
    const vald = this.bas || (this.utkast && this.utkast.typ === "modell" && !this.utkast.kopia ? this.utkast.modell : null);
    if (a === "bytut") return this.bytUt(vald);
    if (a === "dolj") return this.dolj(vald);
    if (a === "kopiera") return this.kopiera();
    if (a === "dubblera") return this.dubblera();
    if (a === "klistra") { const iBar = this.inred.bar.contains(b); this.klistra(); if (!iBar) fram(); return; }
    if (a === "aterstall") return this.aterstall();
    if (a === "modell") { this.valjBas(b.dataset.v); return fram(); }
    if (a === "valjlista") { const s = this.panel.querySelector("[data-f=valj]"); if (s && s.value) this.valjBas(s.value); return; }
    if (a === "visa") return this.dolj(b.dataset.v, true);
    if (a === "kathamta") return this.laddaNerKatalog();
    if (a === "katlas") { const f = this.rad.querySelector("input.fmfil"); if (f) f.click(); return; }
  },
  andra(e, klar) {
    const el = e.target, f = el.dataset && el.dataset.f;
    if (el.dataset && el.dataset.med) { if (klar) this.medKryss(el); return; }
    if (el.dataset && el.dataset.rg) return this.rg && this.rg.andra(el, klar);   // N15-8
    if (el.classList && el.classList.contains("fmfil")) { if (klar) { const fil = el.files && el.files[0]; el.value = ""; this.lasInKatalog(fil); } return; }
    if (f === "valj") return;   // väljs med knappen bredvid (piltangenterna i listan ska inte öppna en möbel i taget)
    const u = this.utkast; if (!u || !f) return;
    if (f === "namn") u.namn = el.value;
    else if (f === "lank") u.lank = el.value;
    else if (f === "kat") u.iKatalog = el.checked;
    else if (this.lampAndra(f, el, klar)) return;
    else if (/^m[012]$/.test(f)) { const v = Number(el.value); if (Number.isFinite(v) && v >= (TYPER[u.typ].lm ? 0.5 : 1) && v <= 2000) { u.m[+f[1]] = v; if (f === "m2" || TYPER[u.typ].lage === "yta") this.landa(true); this.visaForh(); } }
    else if (/^f[01]$/.test(f)) { u.f[+f[1]] = el.value; this.visaForh(); }
    else if (f === "rikt") { const v = Number(el.value); if (Number.isFinite(v)) { u.rikt = ((Math.round(v) % 360) + 360) % 360; this.visaForh(); } }
    if (klar && /^(m[012]|rikt)$/.test(f)) this.rita();
  },
  rita(fokus) {
    const p = this.panel; if (!p) return;
    if (fokus && this.inred.iBarFokus()) fokus = false;   // den som använder knapparna i bilden behåller fokus där
    if (this.hornEd && !this.hornEd._slingGar()) this.hornStang();
    this.inred.ritaBar();
    p.hidden = !this.pa;
    this.lampProvaKoll();   // N15-25b: provet slutar när man lämnar lampan eller Inred
    if (this.hornEd) return this.hornEd._slingPanel();
    if (!this.pa) { p.innerHTML = ""; return; }
    const k = this.k, lager = this.lager(), dis = this.sparar ? " disabled" : "";
    let h;
    const u = this.utkast;
    if (u && !u.typ && u.lampa) h = this.lampValHtml(u);
    else if (u && !u.typ) {
      const egna = Object.entries(this.katalog);
      h = `<h3 tabindex="-1">${u.ersatter ? `Byt ut ${esc(k._foremalNamn(u.ersatter))}` : "Lägg till föremål"}: vad är det?</h3>
        <p>Välj den form som liknar mest. Mått och färger ändrar du i nästa steg.</p>`;
      for (const g of k._rumVid(u.x, u.z) ? GRUPPER : [...GRUPPER].sort((a, b) => (b === "Utomhus") - (a === "Utomhus"))) h += `<fieldset><legend>${esc(g)}</legend><div class="fmtyp">${g === "Belysning" ? `<button type="button" data-fm="lampa">Sök lampmodell …</button>` : ""}${Object.entries(TYPER).filter(([, t]) => t.grupp === g)
        .map(([id, t]) => `<button type="button" data-fm="typ" data-v="${id}">${esc(t.namn)}</button>`).join("")}</div></fieldset>`;
      if (egna.length) h += `<fieldset><legend>Min katalog</legend><div class="fmtyp">${egna.map(([id, x]) => `<button type="button" data-fm="kat" data-v="${id}">${esc(x.namn)}</button>`).join("")}</div></fieldset>`;
      h += `<div class="fmk"><button type="button" data-fm="avbryt">Avbryt</button></div>`;
    } else if (this.last()) {
      h = `<h3 tabindex="-1">${esc(u.namn)}</h3><p class="fmplats">${esc(this.platsText())}</p>${k._lasHtml("fm", u.id)}
        <div class="fmk"><button type="button" data-fm="kopiera"${dis}>Kopiera</button><button type="button" data-fm="avbryt"${dis}>Stäng</button></div>`;
    } else if (u && u.typ === "modell") {   // #29a2: modellens möbel eller en kopia av den
      const g = u.modell, flyttad = !u.kopia && !!lager[g] && !lager[g].dold, fn = esc(k._foremalNamn(g));
      h = `<h3 tabindex="-1">${u.kopia ? (u.ny ? `Kopia av ${fn}` : `Ändra kopian ${esc(u.namn)}`) : `Flytta ${fn}`}</h3>
        <p class="fmplats">${esc(this.platsText())}</p>
        <div class="fmk" role="group" aria-label="Flytta och vrid">
          <button type="button" data-fm="fl" data-v="1,0" aria-label="Flytta bort från dig">↑</button>
          <button type="button" data-fm="fl" data-v="-1,0" aria-label="Flytta närmare dig">↓</button>
          <button type="button" data-fm="fl" data-v="0,-1" aria-label="Flytta åt vänster">←</button>
          <button type="button" data-fm="fl" data-v="0,1" aria-label="Flytta åt höger">→</button>
          <button type="button" data-fm="vr" data-v="${VRID}" aria-label="Vrid ${VRID} grader moturs">↺ ${VRID}°</button>
          <button type="button" data-fm="vr" data-v="-${VRID}" aria-label="Vrid ${VRID} grader medurs">↻ ${VRID}°</button>
          <button type="button" data-fm="vr" data-v="90">Vrid 90°</button>
          <button type="button" data-fm="motvagg">Mot närmaste vägg</button>
          <button type="button" data-valj="snapp" aria-pressed="${this.inred.snappa}">Fäst mot väggar när jag drar</button>
        </div>
        ${k._finStegHtml()}
        <p>Dra möbeln i 3D dit den ska stå – eller använd knapparna här (välj hur långt pilarna flyttar). Storleken följer modellen.${u.kopia ? "" : " Lampor, sensorer och andra saker som står på möbeln följer med."} Inget sparas förrän du trycker på ${u.ny ? "Lägg till" : "Spara"}.</p>
        ${k._finFaltHtml("fm", u.id)}${this.medHtml()}
        <fieldset><legend>Läge</legend>
          <label>Vridning (°)<input type="number" inputmode="numeric" step="1" data-f="rikt" value="${u.rikt}"></label>
          ${u.kopia ? `<label>Namn<input type="text" maxlength="60" data-f="namn" value="${esc(u.namn)}" autocomplete="off"></label>` : ""}
        </fieldset>
        <div class="fmk"><button type="button" class="hu" data-fm="spara"${dis}>${u.ny ? "Lägg till" : "Spara"}</button>
          <button type="button" data-fm="kopiera"${dis}>Kopiera</button>
          <button type="button" data-fm="dubblera" aria-keyshortcuts="Control+D"${dis}>Duplicera</button>
          ${u.ny ? "" : `<button type="button" data-las="fm" data-id="${esc(u.id)}"${dis}>Lås läget</button>`}
          ${flyttad ? `<button type="button" data-fm="aterstall"${dis}>Återställ läget</button>` : ""}
          ${u.kopia ? (u.ny ? "" : `<button type="button" data-fm="tabort"${dis}>Ta bort</button>`) : (kanDoljas(k._data, g) ? `<button type="button" data-fm="bytut"${dis}>Byt ut …</button><button type="button" data-fm="dolj"${dis}>Dölj</button>` : "")}
          <button type="button" data-fm="avbryt"${dis}>Avbryt</button></div>
        ${!u.kopia && !kanDoljas(k._data, g) ? `<p>Den här möbeln kan flyttas men inte döljas (den har en egen funktion, till exempel en TV, eller hör till altanen).</p>` : ""}`;
    } else if (u) {
      const t = TYPER[u.typ], tak = t.lage === "tak";
      h = `<h3 tabindex="-1">${u.ny ? (u.ersatter ? `Byt ut ${esc(k._foremalNamn(u.ersatter))}` : "Nytt föremål") : "Ändra"}: ${esc(t.namn)}</h3>
        <p class="fmplats">${esc(this.platsText())}</p>
        <div class="fmk" role="group" aria-label="Flytta och vrid">
          <button type="button" data-fm="fl" data-v="1,0" aria-label="Flytta bort från dig">↑</button>
          <button type="button" data-fm="fl" data-v="-1,0" aria-label="Flytta närmare dig">↓</button>
          <button type="button" data-fm="fl" data-v="0,-1" aria-label="Flytta åt vänster">←</button>
          <button type="button" data-fm="fl" data-v="0,1" aria-label="Flytta åt höger">→</button>
          <button type="button" data-fm="vr" data-v="${VRID}" aria-label="Vrid ${VRID} grader moturs">↺ ${VRID}°</button>
          <button type="button" data-fm="vr" data-v="-${VRID}" aria-label="Vrid ${VRID} grader medurs">↻ ${VRID}°</button>
          <button type="button" data-fm="vr" data-v="90">Vrid 90°</button>
          <button type="button" data-fm="motvagg">Mot närmaste vägg</button>
          <button type="button" data-valj="snapp" aria-pressed="${this.inred.snappa}">Fäst mot väggar när jag drar</button>
        </div>
        ${k._finStegHtml()}
        <p>${t.lm ? `Dra lampan i 3D dit den ska sitta${this.lampLang(u) && !u.horn ? " och dra i ändarna för att ändra längden" : ""}` : `Dra föremålet i 3D dit det ska ${tak ? "hänga" : "stå"} och dra i de gula punkterna för att ändra storleken`} – eller använd knapparna och siffrorna här (välj hur långt pilarna flyttar). Inget sparas förrän du trycker på ${u.ny ? (u.ersatter ? "Byt ut" : "Lägg till") : "Spara"}.</p>
        ${k._finFaltHtml("fm", u.id)}${this.medHtml()}
        ${t.lm ? this.lampMattHtml(u) : `<fieldset><legend>Mått och färg</legend>
          <label>Bredd (cm)<input type="number" inputmode="decimal" min="1" max="2000" step="1" data-f="m0" value="${u.m[0]}"></label>
          <label>Djup (cm)<input type="number" inputmode="decimal" min="1" max="2000" step="1" data-f="m1" value="${u.m[1]}"></label>
          <label>${tak ? "Nedhäng från taket (cm)" : "Höjd (cm)"}<input type="number" inputmode="decimal" min="1" max="2000" step="1" data-f="m2" value="${u.m[2]}"></label>
          <label>Vridning (°)<input type="number" inputmode="numeric" step="1" data-f="rikt" value="${u.rikt}"></label>
          <label>Färg<input type="color" data-f="f0" value="${esc(u.f[0])}"></label>
          <label>Andra färgen (ben, fronter, kruka)<input type="color" data-f="f1" value="${esc(u.f[1] || u.f[0])}"></label>
        </fieldset>`}
        ${this.lampKopplaHtml(u)}
        <fieldset><legend>Namn och produkt</legend>
          <label>Namn<input type="text" maxlength="60" data-f="namn" value="${esc(u.namn)}" autocomplete="off"></label>
          <label>Länk till produkten (valfritt)<input type="url" maxlength="300" data-f="lank" value="${esc(u.lank || "")}" placeholder="https://" autocomplete="off"></label>
          <p>Länken sparas som referens. Kortet kan inte läsa produktsidan – fyll i mått och färg själv.</p>
          ${u.ny ? `<label class="rad"><input type="checkbox" data-f="kat"${u.iKatalog ? " checked" : ""}> Spara också i min katalog</label>` : ""}
        </fieldset>
        <div class="fmk"><button type="button" class="hu" data-fm="spara"${dis}>${u.ny ? (u.ersatter ? "Byt ut" : "Lägg till") : "Spara"}</button>
          <button type="button" data-fm="kopiera"${dis}>Kopiera</button>
          <button type="button" data-fm="dubblera" aria-keyshortcuts="Control+D"${dis}>Duplicera</button>
          ${u.ny ? "" : `<button type="button" data-las="fm" data-id="${esc(u.id)}"${dis}>Lås läget</button>`}
          <button type="button" data-fm="byttyp"${dis}>${t.lm ? "Byt modell" : "Byt form"}</button>
          ${u.ny ? "" : `<button type="button" data-fm="tabort"${dis}>Ta bort</button>`}
          <button type="button" data-fm="avbryt"${dis}>Avbryt</button></div>`;
    } else if (this.bas) {
      const n = this.bas;
      h = `<h3 tabindex="-1">${esc(k._foremalNamn(n))} (i modellen)</h3>
        <p>Byt ut den mot ett föremål med rätt form, mått och färg – eller dölj den om den inte finns i verkligheten.</p>
        <div class="fmk"><button type="button" class="hu" data-fm="bytut"${dis}>Byt ut …</button><button type="button" data-fm="dolj"${dis}>Dölj</button><button type="button" data-fm="avbryt"${dis}>Avbryt</button></div>`;
    } else {
      const tillagda = Object.entries(lager).filter(([id, f]) => !f.dold && FM_ID.test(id)), dolda = Object.keys(lager).filter((n) => lager[n].dold);
      const flyttade = Object.keys(lager).filter((n) => !FM_ID.test(n) && !lager[n].dold && kanFlyttas(k._data, n));
      h = `<p>Tryck på en möbel i 3D för att flytta, vrida, kopiera, byta ut eller dölja den – eller lägg till ett nytt föremål.</p>
        ${this.valjLista()}
        <div class="fmk"><button type="button" class="hu" data-fm="ny">Lägg till föremål</button>${this.urklipp ? `<button type="button" data-fm="klistra"${dis}>Klistra in ${esc(this.urklipp.namn)}</button>` : ""}</div>`;
      if (flyttade.length) h += `<fieldset><legend>Flyttade möbler (${flyttade.length})</legend><ul class="fmlista">${flyttade.map((n) => {
        const r = k._rumVid(lager[n].x, lager[n].z);
        return `<li><button type="button" data-fm="modell" data-v="${esc(n)}"${dis}>Ändra</button> ${esc(k._foremalNamn(n))}${r ? `, ${esc(r.namn || r.id)}` : ""}</li>`;
      }).join("")}</ul></fieldset>`;
      if (tillagda.length) h += `<fieldset><legend>Tillagda föremål (${tillagda.length})</legend><ul class="fmlista">${tillagda.map(([id, f]) => {
        const r = k._rumVid(f.x, f.z);
        if (f.kopia && !mobelMatt(k._data, f.kopia)) return `<li><button type="button" data-fm="tabortid" data-v="${id}"${dis}>Ta bort</button> ${esc(f.namn)} (möbeln den kopierade finns inte längre)</li>`;
        return `<li><button type="button" data-fm="andra" data-v="${id}">Ändra</button> ${esc(f.namn)}${r ? `, ${esc(r.namn || r.id)}` : ""}${f.ersatter ? ` (ersätter ${esc(k._foremalNamn(f.ersatter))})` : ""}${f.kopia ? ` (kopia av ${esc(k._foremalNamn(f.kopia))})` : this.lampListHtml(f)}</li>`;
      }).join("")}</ul></fieldset>`;
      if (this.blk) h += this.blk.listHtml(dis);   // I48
      if (dolda.length) h += `<fieldset><legend>Dolda föremål (${dolda.length})</legend><ul class="fmlista">${dolda.map((n) =>
        `<li><button type="button" data-fm="visa" data-v="${esc(n)}"${dis}>Visa igen</button> ${esc(k._foremalNamn(n))}</li>`).join("")}</ul></fieldset>`;
      h += `<fieldset><legend>Min katalog (${Object.keys(this.katalog).length})</legend><p>Egna föremål som öppen JSON – dela med andra eller ta med till ett annat hus.</p>
        <div class="fmk"><button type="button" data-fm="kathamta">Ladda ner katalogen</button><button type="button" data-fm="katlas">Läs in katalog …</button>
        <input type="file" class="fmfil" accept=".json,application/json" tabindex="-1" aria-hidden="true"></div></fieldset>`;
    }
    const ae = this.k.shadowRoot.activeElement, nyckel = ae && p.contains(ae) ? (ae.dataset.fm ? `[data-fm="${ae.dataset.fm}"]${ae.dataset.v ? `[data-v="${ae.dataset.v}"]` : ""}` : ae.dataset.f ? `[data-f="${ae.dataset.f}"]` : null) : null;
    const rgN = !this.rg ? null : u && u.typ === "modell" ? (u.kopia ? (u.ny ? null : u.id) : u.modell) : u && u.typ ? (u.ny ? null : u.id) : !u && this.bas;
    if (rgN) h += this.rg.html(rgN, dis);   // N15-8: Visa bara när / Lever efter utan YAML
    p.innerHTML = h;
    this.lampEntKoppla();
    if (u && !u.typ && u.lampa) { this.lampSokKoppla(); if (fokus) { p.querySelector("[data-lsok]").focus({ preventScroll: true }); this.inred.rullaTill(p); return; } }
    if (!fokus && nyckel) { const f = p.querySelector(nyckel); if (f) f.focus({ preventScroll: true }); }   // tangentbord/skärmläsare tappar inte platsen (pilar, vridning, mått)
    if (fokus) { const f = p.querySelector("h3") || p.querySelector("button"); if (f) f.focus({ preventScroll: true }); }
  },
};
