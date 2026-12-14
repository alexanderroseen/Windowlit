// U6b Lägesrad och Styr (DESIGN-U6 §2 och §5; REGISTER UD-DV3, UD-DV4, UG-V3, UG-F3, GU6-UX5–UX7, GU6-A6, NP-2.1c, NP-2.3).
// - Lägesraden under bilden: Styr · Koll · Utforska · Planera (role=tablist, piltangenter flyttar, Enter/mellanslag väljer) → k._lage.byt().
//   Styr-fliken har märket "3 tända" (NP-2.3). Planera bara för admin. Barnvakt och barn: ingen lägesrad (U6f gör deras vy).
// - Läget styr vad som syns under bilden (.kort[data-lage]); knapparna som låg i bilden (Växter, Zigbee, Placera, Nät) står i en rad
//   under lägesraden, i sitt läge (DV3). Innehållet flyttas in i arket i U6c (Planera) och U6d (Koll, Utforska).
// - Rumsraden: tända och nyss valda först, högst två rader (även på telefon), resten bakom "Fler rum (n)" (DV4).
//   Ordningen byts bara när ingen pekar på eller står i raden, så att knapparna inte hoppar under fingret.
// - Rummets ark (UG-V3 del 2) via k._ark.oppna, med Ändrar-raden: scener först, Släck/Tänd alla, klimat −/+, lampor, "+N till" (NP-2.1c).
import { LAGEN } from "./lage.js";
import { t as T } from "./sprak.js";   // HX-3b
import { lampOrdning } from "./ordning.js";
import { ratt } from "./ui/ui.js";
import { kurvaRum } from "./ui/kurva.js";
import { Justera, JUSTERA_CSS } from "./justera.js";   // AX-4a   // PR-8: 24 h-kurvan i rummets ark

const NAMN = { styr: "Styr", koll: "Koll", utforska: "Utforska", planera: "Planera" };
const UTFORSKA = ["ga", "tid", "foto", "arstid", "sol"];   // Verktyg-raderna som hör till Utforska; resten är Planera (DESIGN-U6 §1)
const LS_SENAST = "sg_rum_senast";
const MER_DOM = ["switch", "fan", "cover", "media_player", "climate", "lock", "vacuum", "humidifier", "light", "input_boolean", "button", "select", "number"];
import { esc, stilEl } from "../oversikt.js";
const tal = (v) => String(Math.round(v * 10) / 10).replace(".", ",");

const UTF = UTFORSKA.map((f) => `.ovrad[data-fn="${f}"]`).join(",");
const LAGES_CSS = `
  .sglr{display:flex;flex-wrap:wrap;gap:4px;padding:6px 10px 0;background:var(--sg-bakgrund);border-bottom:1px solid var(--sg-linje)}
  .sglr[hidden]{display:none}
  :host([data-design="2"]) .kort.smal .sglr{position:sticky;bottom:0;z-index:4;box-shadow:0 -1px 0 var(--sg-linje)}   /* N13 (I47): tumraden – står kvar längst ned medan huset syns */
  .kort.smal .sglr{gap:2px;padding:6px 6px 0}.kort.smal .sglr button{padding:4px 4px}   /* PRODUKT-P9: fyra lägen på en rad i 375 px; vid 200 % text bryts raden hellre än klipps */
  .sglr button{flex:1 1 0;min-width:min-content;display:inline-flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:2px 8px;padding:4px 10px;
    border-radius:var(--sg-r) var(--sg-r) 0 0;border-bottom:3px solid transparent;color:var(--sg-text-2);font-weight:600}
  .sglr button[aria-selected="true"]{color:var(--sg-text);background:var(--sg-kontroll);border-bottom-color:var(--sg-aktiv);font-weight:700}
  .sglr button[hidden]{display:none}
  .sglr .mrk{display:inline-flex;white-space:nowrap;align-items:center;gap:5px;font-size:var(--sg-fs-s);font-weight:600;color:var(--sg-text-2)}
  .sglr .mrk[hidden]{display:none}.mrkn{display:none;font-style:normal}.smal .mrkn{display:inline}.smal .mrkt{position:absolute;clip-path:inset(50%)}
  .sglr .mrk .prick{background:var(--sg-tand);border-color:var(--sg-tand-kant)}
  .sgverk{display:flex;flex-wrap:wrap;gap:0 8px;padding:0 10px;background:var(--sg-bakgrund)}
  .sgverk>*{margin:6px 0}
  .kort.smal .topp{top:10px;max-width:calc(100% - var(--hb,210px))}
  .hem{display:inline-flex;align-items:center;gap:6px;padding:0 12px}.hem svg{display:block}
  .topp .io{border-radius:var(--sg-r-stor);display:inline-flex;align-items:center;gap:8px}
  .topp .io svg{width:20px;height:20px;fill:currentColor}
  .smal .topp>.rad{flex-wrap:nowrap}.smal .topp .v2d{flex:none;justify-content:center}.smal .topp .io.lgh{width:44px;padding:0;justify-content:center}.smal .topp .io.lgh span{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap} /* BETA-13 */
  .chips.rum{flex-wrap:wrap;overflow-x:visible}
  .chips.rum .chip.ov{display:none}
  .chips.rum .fler{font-weight:600}
  .chips.rum .fler[hidden]{display:none}
  /* läget avgör vad som syns under bilden */
  .kort[data-lage]:not([data-lage=styr])>.chips.rum{display:none}
  .kort[data-lage]:not([data-lage=utforska])>:is(.chips.lager,.chips.platser,.entlista){display:none!important}
  .kort>.verktyg{display:none}   /* U6e: lånas in i Inställningar → Fil och export */
  .kort[data-lage] .ovvi>.ovrad[data-fn=bildlage]{display:none}   /* U6e: Inställningar → Utseende */
  .kort:is([data-lage=styr],[data-lage=koll]) .sgverk{display:none}
  .kort[data-lage=utforska] .sgverk>:not(.vxk):not(.zbk){display:none!important}
  .kort[data-lage=planera] .sgverk>:is(.vxk,.zbk){display:none!important}
  .kort[data-lage=styr] .oversikt>:not(.ovrad[data-fn="godnatt"]){display:none}
  .kort[data-lage=styr] .oversikt{padding:0}   /* utan God natt blir remsan 0 px hög (inget :has – äldre WebView) */
  .kort[data-lage=styr] .oversikt>.ovrad{margin:8px 10px 2px}
  /* Telefon: bilden ligger kvar överst i Styr också, som i lägena med ark (panel.js LM-14); annars rullade den bort med rumslistan */
  @media (min-height:480px){.kort.smal[data-lage=styr]:not([data-ark]){overflow:clip}.kort.smal[data-lage=styr]:not([data-ark])>.ram{position:sticky;top:var(--header-height,0px);z-index:5}}
  .kort[data-lage=koll] .oversikt>.ovverk{display:none}
  .kort:is([data-lage=utforska],[data-lage=planera]) .oversikt>.ovrad{display:none}
  .kort:is([data-lage=utforska],[data-lage=planera]) .ovverk{border:0;background:none}
  .kort:is([data-lage=utforska],[data-lage=planera]) .ovverk>summary{display:none}
  .kort[data-lage=utforska][data-admin] .ovvi>.ovrad:not(${UTF}){display:none}
  .kort[data-lage=planera] .ovvi>:is(${UTF}){display:none}
  /* rummets ark */
  .sgsc{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 8px}
  .sgsc button,.sgrum .allt,.sgrum .klim button{border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll);padding:0 14px}
  .sgrum .allt{display:block;width:100%;margin:2px 0 6px}
  .sgrum .klim button{width:48px;padding:0;font-size:var(--sg-fs-l)}
  .sgmer{margin-top:8px;border-top:1px solid var(--sg-linje)}
  .sgmer>summary{display:flex;align-items:center;min-height:44px;cursor:pointer;font-weight:600}
  .sgmer>summary:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .sgmer ul{list-style:none;margin:0;padding:0}
  .sgmer .sg-varde{margin-left:auto}
  .sgrum h3{margin:8px 0 4px;font-size:var(--sg-fs);color:var(--sg-text-2)}
`;

export const IO_IKON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7h10l-3-3 1.4-1.4L21 8l-5.6 5.4L14 12l3-3H7zm10 10H7l3 3-1.4 1.4L3 16l5.6-5.4L10 12l-3 3h10z"/></svg>';

export class Lagesrad {
  constructor(k) { this.k = k; this.aktiv = false; this.utfalld = false; this.senast = []; this.tryckT = 0; this.bredd = 0; this.html_ = ""; }

  // i _bygg, efter k._ark.montera()
  montera(s) {
    const k = this.k, kort = k._kort, ram = kort.querySelector(".ram");
    const st = stilEl(LAGES_CSS); s.appendChild(st); s.appendChild(stilEl(JUSTERA_CSS)); this.just = new Justera(k);
    try { this.senast = JSON.parse(localStorage.getItem(LS_SENAST) || "[]").slice(0, 3); } catch (e) { this.senast = []; }
    // lägesraden
    const lr = (this.lr = document.createElement("div"));
    lr.className = "sglr"; lr.setAttribute("role", "tablist"); lr.setAttribute("aria-label", "Läge"); lr.hidden = true;
    lr.innerHTML = LAGEN.map((l) => `<button type="button" role="tab" data-lage="${l}" data-sg="lage-${l}" aria-selected="false" tabindex="-1"><span>${NAMN[l]}</span>${l === "styr" ? '<span class="mrk" hidden><span class="prick" aria-hidden="true"></span><span class="mrkt"></span><i class="mrkn" aria-hidden="true"></i></span>' : l === "koll" ? '<span class="mrk mrk-koll" hidden><span class="prick" aria-hidden="true"></span><span class="mrkt"></span><i class="mrkn" aria-hidden="true"></i></span>' : ""}</button>`).join("");
    lr.addEventListener("click", (e) => { const b = e.target.closest("[role=tab]"); if (b) this.valj(b.dataset.lage); });
    lr.addEventListener("keydown", (e) => {
      const t = e.target.closest("[role=tab]"); if (!t) return;
      const syns = [...lr.querySelectorAll("[role=tab]:not([hidden])")], i = syns.indexOf(t);
      let ny = null;
      if (e.key === "ArrowRight") ny = syns[(i + 1) % syns.length];
      else if (e.key === "ArrowLeft") ny = syns[(i + syns.length - 1) % syns.length];
      else if (e.key === "Home") ny = syns[0];
      else if (e.key === "End") ny = syns[syns.length - 1];
      if (ny) { e.preventDefault(); for (const b of syns) b.tabIndex = b === ny ? 0 : -1; ny.focus(); }
    });
    lr.addEventListener("focusout", (e) => {   // Tab tillbaka in i raden landar på det valda läget
      if (lr.contains(e.relatedTarget)) return;
      for (const b of lr.querySelectorAll("[role=tab]")) b.tabIndex = b.getAttribute("aria-selected") === "true" ? 0 : -1;
    });
    // knapparna som låg i bilden (DV3): allt i .topp utom Inne/Ute flyttas till en rad under lägesraden
    const verk = (this.verk = document.createElement("div"));
    verk.className = "sgverk"; verk.setAttribute("role", "group"); verk.setAttribute("aria-label", "Verktyg i läget");
    const topp = s.querySelector(".topp");
    for (const el of [...topp.children]) if (!el.classList.contains("rad")) verk.appendChild(el);
    ram.after(lr, verk);
    // rumsraden och rummets ark direkt efter
    const rum = k._chipsEl; rum.classList.add("rum");
    const fler = (this.fler = document.createElement("button"));
    fler.type = "button"; fler.className = "chip fler"; fler.dataset.sg = "fler-rum"; fler.hidden = true; fler.setAttribute("aria-expanded", "false");
    fler.addEventListener("click", () => { this.utfalld = !this.utfalld; this.begransa(); fler.focus(); });
    rum.addEventListener("pointerdown", () => { this.tryckT = Date.now(); });
    if (k._ark && k._ark.el) rum.after(k._ark.el);
    // rummets ark: knapparna delegeras till kortets panelKlick (samma åtgärder som förut), scener och klimat här
    const ark = k._ark && k._ark.el;
    if (ark) {
      ark.addEventListener("click", (e) => this.arkKlick(e));
      ark.addEventListener("change", (e) => { const t = e.target; if (t.dataset && t.dataset.act === "just" && this.rumArk()) { this.just.satt(k._gruppData(k._vald), Number(t.value)); this.visa(false); } });
      ark.addEventListener("pointerdown", (e) => { if (this.rumArk()) k._langtryckStart(e); });
      for (const ev of ["pointerup", "pointercancel", "pointerleave", "pointermove"]) ark.addEventListener(ev, () => k._langtryckStopp());
      ark.addEventListener("toggle", (e) => { if (e.target.classList && e.target.classList.contains("sgmer")) this.merOppen = e.target.open; }, true);
    }
    k.addEventListener("sg-lage", (e) => this.lageAndrat(e.detail));
    // radens egen bredd (sidopanelen gör den smalare utan att kortet ändras); höjdändringar av begransa() själv räknas inte
    if (window.ResizeObserver) new ResizeObserver(() => { const b = rum.clientWidth; if (b && Math.abs(b - this.bredd) > 20) { this.bredd = b; this.begransa(); } }).observe(rum);
  }

  rumArk() { const v = this.k._ark && this.k._ark.v; return v && v.id === "rum" ? v : null; }

  // profilen och admin avgör om raden finns (anropas från _profilTillamp och _uppdateraChips)
  profil() {
    const k = this.k, F = k._fn, kort = k._kort; if (!this.lr || !kort) return;
    const aktiv = !F || F.profil() === "alla";
    const admin = !!(k.arAdmin && k.arAdmin());
    if (admin) kort.dataset.admin = ""; else delete kort.dataset.admin;
    this.lr.querySelector('[data-lage="planera"]').hidden = !admin;
    if (aktiv !== this.aktiv) {
      this.aktiv = aktiv; this.lr.hidden = !aktiv;
      if (aktiv) kort.dataset.lage = k._lage.lage; else delete kort.dataset.lage;
      this.lageAndrat(k._lage.tillstand);
    }
    if (aktiv && !admin && k._lage.lage === "planera") this.valj("styr");
  }

  valj(lage) {
    const k = this.k;
    if (k._lage.lage === lage) {   // LV-1: rummets ark täcker Styr i kolumnen, så ett tryck på Styr går tillbaka till listan
      if (k._laptop && k._laptop.pa && k._ark.v && !k._laptop.lagesark(k._ark.v)) k._ark.stang({ tyst: true });
      return;
    }
    k._lage.byt(lage).catch((e) => console.error("sg-hus-3d: lägesbyte", e));
  }

  lageAndrat(d) {
    const k = this.k, kort = k._kort; if (!this.lr || !d) return;
    const fore = kort.dataset.lage;
    for (const b of this.lr.querySelectorAll("[role=tab]")) { const val = b.dataset.lage === d.lage; b.setAttribute("aria-selected", String(val)); b.tabIndex = val ? 0 : -1; }
    if (!this.aktiv) return;
    kort.dataset.lage = d.lage;
    if (fore === d.lage) return;
    if (d.lage !== "styr" && this.rumArk()) k._stangPanel(false);
    if (d.lage === "utforska" || d.lage === "planera") { const g = kort.querySelector(".ovverk"); if (g) g.open = true; }   // Verktyg står öppna i sitt läge (sparas inte)
    if (d.lage === "styr") this.ordna(true);
  }

  // ---------- rumsraden ----------
  noteraVal(id) {
    this.senast = [id, ...this.senast.filter((x) => x !== id)].slice(0, 3);
    try { localStorage.setItem(LS_SENAST, JSON.stringify(this.senast)); } catch (e) { /* privat läge */ }
  }

  // tända och nyss valda först; byts inte medan någon pekar på eller står i raden
  ordna(tvinga) {
    const k = this.k, rum = k._chipsEl, d = k._data; if (!rum || !d || !k._chips) return;
    const a = k.shadowRoot.activeElement;
    if (!tvinga && (rum.contains(a) || rum.matches(":hover") || Date.now() - this.tryckT < 8000)) return;
    const tand = (g) => (k._styrkaGrupp && k._styrkaGrupp[g.id]) > 0, sen = (g) => { const i = this.senast.indexOf(g.id); return i < 0 ? 9 : i; };
    const ord = d.rumgrupper.map((g, i) => ({ g, i, n: (tand(g) ? 0 : 20) + (sen(g) < 9 ? sen(g) : 10) })).sort((x, y) => x.n - y.n || x.i - y.i);
    const knappar = ord.map((o) => k._chips[o.g.id]).filter(Boolean);
    const nu = [...rum.children].filter((c) => c !== this.fler);
    if (knappar.some((b, i) => nu[i] !== b)) rum.append(...knappar);
    if (this.fler.parentNode !== rum || rum.lastElementChild !== this.fler) rum.append(this.fler);
    this.begransa();
  }

  // en rad på telefon, två från 600 px; resten bakom "Fler rum (n)"
  begransa() {
    const k = this.k, rum = k._chipsEl, fler = this.fler; if (!rum || !fler || !rum.isConnected) return;
    const chips = [...rum.querySelectorAll(".chip:not(.fler)")];
    for (const c of chips) c.classList.remove("ov");
    fler.hidden = true;
    const syns = chips.filter((c) => !c.hidden);
    if (!this.aktiv || rum.offsetParent === null || !syns.length || (k._laptop && k._laptop.pa)) return;   // LV-1: kolumnen rullar, alla rum står där
    const max = k.dataset.skarm === "platta" && k._kort.clientWidth >= 600 ? 3 : 2;   // två rader även på telefon: en rad visade bara ett rum (provat 375 px)
    const rader = [...new Set(syns.map((c) => c.offsetTop))].sort((x, y) => x - y);
    if (rader.length <= max) return;   // allt får plats
    fler.hidden = false;
    if (this.utfalld) { fler.textContent = "Färre rum"; fler.setAttribute("aria-expanded", "true"); return; }
    fler.textContent = "Fler rum (99)"; fler.setAttribute("aria-expanded", "false");   // bredaste texten när platsen räknas
    const grans = rader[max - 1];
    for (const c of syns) if (c.offsetTop > grans) c.classList.add("ov");
    for (let i = syns.length - 1; i > 0 && fler.offsetTop > grans; i--) syns[i].classList.add("ov");
    const vald = k._chips && k._chips[k._vald];   // det valda rummet döljs aldrig: det byter plats med det sista synliga (inget flyttas annars)
    if (vald && vald.classList.contains("ov")) { const sist = syns.filter((c) => !c.classList.contains("ov")).pop(); if (sist) { sist.classList.add("ov"); sist.before(vald); vald.classList.remove("ov"); } }
    const a = k.shadowRoot.activeElement; if (a && a.classList && a.classList.contains("ov")) fler.focus({ preventScroll: true });   // fokus faller inte till sidan
    fler.textContent = `Fler rum (${syns.filter((c) => c.classList.contains("ov")).length})`;
  }

  // märket på Styr (NP-2.3) och admin/profil; anropas från _uppdateraChips
  uppdatera() {
    const k = this.k, d = k._data; if (!this.lr || !d) return;
    this.profil();
    const alla = new Set(d.rumgrupper.flatMap((g) => g.ljus)), n = [...alla].filter((e) => k._pa(e)).length;
    const m = this.lr.querySelector(".mrk"), t = m.querySelector(".mrkt"), txt = T(k._hass, n === 1 ? "{n} tänd" : "{n} tända", { n });   // PRODUKT-10
    m.hidden = !n; if (t.textContent !== txt) t.textContent = txt; m.lastChild.textContent = n;
    this.ordna(false);
  }

  // ---------- rummets ark ----------
  omraden(g) { const o = (this.k._data && this.k._data.omraden) || {}; return Object.keys(o).filter((a) => g.rum.includes(o[a])); }

  // entiteter i rummets HA-områden: scener, klimat och övrigt som inte redan står som lampa
  iRummet(g) {
    const k = this.k, h = k._hass, ut = { scener: [], klimat: [], mer: [], luft: [] }; if (!h || !h.states) return ut;
    const omr = this.omraden(g), lampor = new Set(g.ljus);
    for (const id of Object.keys(h.states)) {
      const dom = id.split(".")[0], reg = h.entities && h.entities[id];
      if (reg && (reg.hidden || reg.hidden_by || reg.entity_category)) continue;
      const iOmr = omr.includes(k._entOmrade(id));
      if (dom === "scene") { if (iOmr || omr.some((a) => id.startsWith("scene." + a + "_"))) ut.scener.push(id); continue; }
      if (!iOmr || lampor.has(id) || g.temp === id) continue;
      if (dom === "sensor") { const dc = h.states[id].attributes && h.states[id].attributes.device_class; if (dc === "humidity" || dc === "carbon_dioxide") ut.luft.push(id); continue; }   // D8-10: kurvor
      if (dom === "climate") ut.klimat.push(id);
      else if (MER_DOM.includes(dom)) ut.mer.push(id);
    }
    const nm = (a, b) => k._namn(a).localeCompare(k._namn(b), "sv");
    ut.scener.sort(nm); ut.mer.sort(nm);
    return ut;
  }

  html(g) {
    const k = this.k, tempE = g.temp && k._stat(g.temp);
    const tn = tempE && !isNaN(parseFloat(tempE.state)) ? tal(parseFloat(tempE.state)) + " °C" : null;
    const antal = g.ljus.filter((e) => k._pa(e)).length;
    const ir = this.iRummet(g);
    const olast = k._olast && g.rum.some((id) => ["entre", "hallgang", "hall2"].includes(id));
    const scener = ir.scener.length ? `<h3 id="sgsc-h">Scener</h3><div class="sgsc" role="group" aria-labelledby="sgsc-h">${ir.scener.map((e) => `<button type="button" data-act="scen" data-e="${esc(e)}" data-key="s-${esc(e)}">${esc(k._namn(e))}</button>`).join("")}</div>` : "";
    const alla = g.ljus.length ? `<button type="button" class="allt" data-act="alla" data-key="alla">${antal ? "Släck" : "Tänd"} alla (${antal || g.ljus.length})</button>` : "";
    const klimat = ir.klimat.map((e) => {
      const s = k._stat(e), a = (s && s.attributes) || {}, mal = Number(a.temperature), nu = Number(a.current_temperature), n = esc(k._namn(e));
      if (!isFinite(mal)) return `<div class="sg-rad"><span class="sg-namn">${n}</span><span class="sg-varde">${esc(s ? s.state : "")}</span><button type="button" class="info" data-act="info" data-e="${esc(e)}" data-key="i-${esc(e)}" aria-label="Mer information om ${n}">⋯</button></div>`;
      if (k.getAttribute("data-design") === "2") return ratt({ ent: e, namn: k._namn(e), mal, nu: isFinite(nu) ? nu : null, min: Number(a.min_temp) || 5, max: Number(a.max_temp) || 30, steg: Number(a.target_temp_step) || 0.5 });   // PR-3 (PRODUKT-I27)
      const steg = Number(a.target_temp_step) || 0.5, ned = Math.max(Number(a.min_temp) || -99, mal - steg), upp = Math.min(Number(a.max_temp) || 99, mal + steg);
      return `<div class="sg-rad klim"><span class="sg-namn">${n}: ${tal(mal)} °C${isFinite(nu) ? ` <span class="sg-varde">(nu ${tal(nu)} °C)</span>` : ""}</span>
        <button type="button" data-act="klim" data-e="${esc(e)}" data-t="${ned}" data-key="k-${esc(e)}" aria-label="${n}: sänk till ${tal(ned)} °C">−</button>
        <button type="button" data-act="klim" data-e="${esc(e)}" data-t="${upp}" data-key="kp-${esc(e)}" aria-label="${n}: höj till ${tal(upp)} °C">+</button></div>`;
    }).join("");
    const lampor = lampOrdning(k, g).map((e) => {
      const n = esc(k._namn(e));
      return `<div class="lamp sg-rad" data-e="${esc(e)}">${k._styr.brytare(e)}
        <button type="button" class="info" data-act="meny" data-e="${esc(e)}" data-key="i-${esc(e)}" aria-label="Fler val för ${n}">⋯</button></div>`;
    }).join("");
    const mer = ir.mer.length ? `<details class="sgmer"${this.merOppen ? " open" : ""}><summary data-key="mer">+${ir.mer.length} till i rummet</summary><ul>${ir.mer.map((e) => {
      const n = esc(k._namn(e)), br = k._styr.styrbar(e);   // U6b-2: det som går att slå på och av får en brytare, resten visar läget
      return `<li class="${k._meny.har(e) ? "lamp " : ""}sg-rad" data-e="${esc(e)}">${br ? k._styr.brytare(e) : `<span class="sg-namn">${n}</span><span class="sg-varde">${esc(k._styr.lageText(e))}</span>`}<button type="button" class="info" data-act="meny" data-e="${esc(e)}" data-key="i-${esc(e)}" aria-label="${k._meny.har(e) ? "Fler val för" : "Mer information om"} ${n}">⋯</button></li>`;
    }).join("")}</ul></details>` : "";
    return `<div class="sgrum"><div aria-live="polite">
        <p class="sam">${g.ljus.length ? `${antal} av ${g.ljus.length} ${g.ljus.length === 1 ? "lampa" : "lampor"} ${antal === 1 ? "tänd" : "tända"}` : "Inga lampor i rummet."}${tn ? ` · ${tn}` : ""}</p>
        ${olast ? `<p class="varn">Ytterdörren är olåst.</p>` : ""}</div>${scener}${this.just ? this.just.html(g) : ""}${alla}
      ${k.getAttribute("data-design") === "2" ? kurvaRum(k, g, () => this.visa(), ir.luft) : ""}${klimat}${lampor}${mer}</div>`;
  }

  // kortets _renderaPanel: öppnar arket för det valda rummet, eller ritar om innehållet på plats (fokus står kvar)
  visa(fokusera) {
    const k = this.k, g = k._gruppData(k._vald), P = k._ark; if (!g || !P) return;
    const html = this.html(g), andrar = `Ändrar: ${g.namn} · ${g.ljus.length} ${g.ljus.length === 1 ? "lampa" : "lampor"}`;
    const v = this.rumArk();
    if (!v && !fokusera) return;   // hass-uppdatering: öppnar inget ark som användaren inte bett om
    if (v && v.g === g.id && !fokusera) {
      if (html === this.html_) return;
      const inre = P.el.querySelector(".sgark-inre"), a = k.shadowRoot.activeElement, nyckel = a && inre.contains(a) && a.dataset ? a.dataset.key : null;
      this.html_ = html; inre.innerHTML = html;
      const t = nyckel && inre.querySelector(`[data-key="${CSS.escape(nyckel)}"]`); if (t) t.focus({ preventScroll: true });
      return;
    }
    if (!v || v.g !== g.id) this.merOppen = false;
    this.html_ = html;
    const gid = g.id;
    const N = k.getAttribute("data-design") === "2" && k._nalar;   // PR-4 del 2: "Alla rum" flyger tillbaka till huset, fokus på rummets nål
    P.oppna({ id: "rum", g: gid, titel: g.namn, andrar, ...(N ? { tillbaka: () => N.allaRum(), tbkText: "Alla rum" } : {}), rita: (el) => { el.innerHTML = this.html_; }, stang: () => { if (k._vald === gid) k._stangPanel(false); } })
      .then((ok) => { if (!ok && k._vald === gid) k._stangPanel(false); }, (e) => console.error("sg-hus-3d: rummets ark", e));   // "Fortsätt ändra" i ett annat ark
  }

  arkKlick(e) {
    const k = this.k; if (!this.rumArk()) return;
    if (k._langtryckat) { k._langtryckat = false; if (e.detail) return; }   // detail 0 = tangentbord
    const b = e.target.closest("button[data-act]"); if (!b || !k._ark.el.querySelector(".sgark-inre").contains(b)) return;
    if (b.dataset.act === "scen") return k._anrop("scene", "turn_on", b.dataset.e);
    if (b.dataset.act === "kurva") { k._kurvaTyp = b.dataset.typ; return this.visa(); }   // D8-10
    if (b.dataset.act === "just") { this.just.satt(k._gruppData(k._vald), Number(b.dataset.v)); return this.visa(false); }
    if (b.dataset.act === "klim") return k._anrop("climate", "set_temperature", b.dataset.e, { temperature: Number(b.dataset.t) });
    k._panelKlick(e);
  }
}
