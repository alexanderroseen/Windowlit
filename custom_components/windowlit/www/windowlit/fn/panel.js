import { ikon } from "./ikoner.js";   // PR3-14: ✕ som ikon
// U6a Grund: EN panelkomponent med tre placeringar (DESIGN-U6 §2 regel 2–4, §4b; GRANSKNING-U6A GU6-UX5–UX7, GU6-A6).
//   ark     – smalt kort: under bilden, höjd kort/halv/hög (knapp, inget drag krävs – WCAG 2.5.1). Bara sidan rullar (LM-14)
//   sida    – från 600 px: sidopanel till höger om bilden (360 px, 400 px från 1280)
// oppna({id, titel, andrar, flikar:[{id,namn}], flik, rita(el, flik), stang(), osparat(), tillbaka(), fokusram})
// uppdateraAndrar(text, {osparat, spara, angra, tips, klar}) · hojd("kort"|"halv"|"hog") · fokusram(pa) · status(text) · stang()
// modul(id, titel, innehall): adaptern – lägger en moduls befintliga HTML/element i arket utan omskrivning (krymper i U6b–U6e).
// Höjden rapporteras till kortet (k._arkHojd, CSS --sg-arkh, händelse "sg-ark") bara vid verkliga steg (> 8 px), inte per pixel.
import { fraga, visaStatus } from "./stil.js";
import { t as tr } from "./sprak.js";   // HX-3c

const HOJDER = ["kort", "halv", "hog"];
const HOJD_NAMN = { kort: "låg", halv: "halv", hog: "hög" };

const PANEL_CSS = `
  .sgark{box-sizing:border-box;display:flex;flex-direction:column;min-height:0;background:var(--sg-yta-panel);color:var(--sg-text);
    border-top:1px solid var(--sg-linje);font-size:var(--sg-fs)}
  .sgark[hidden]{display:none}
  .sgark-huv{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:4px 8px 0}
  .sgark-huv h2{flex:1 1 0;min-width:0;margin:0;font-size:var(--sg-fs-l);overflow-wrap:break-word}
  .sgark-hojd{white-space:nowrap}
  .sgark-huv h2:focus{outline:none}
  .sgark-tbk{padding:0 12px}
  @media (max-width:480px){.sgark-tbk span{display:none}}
  .sgark button{min-height:44px;min-width:44px;border-radius:var(--sg-r);border:1px solid var(--sg-kant);background:var(--sg-kontroll);color:var(--sg-text);font:inherit;cursor:pointer}
  .sgark button:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .sgark-andrar{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;margin:0;padding:4px 12px 6px;color:var(--sg-text-2);overflow-wrap:anywhere}
  .sgark-andrar:empty,.sgark-andrar[hidden],.sgark-andrar button[hidden]{display:none}
  .sgark-andrar b{color:var(--sg-text)}
  .sgark-andrar .sgark-osp{color:var(--sg-varning);font-weight:600}
  .sgark-flikar{display:flex;flex-wrap:wrap;gap:0 4px;margin:0 8px 8px;border-bottom:1px solid var(--sg-linje)}
  .sgark-flikar[hidden]{display:none}
  /* U6c-4: flikar är understrukna, tryckta val är fyllda – så att de inte ser likadana ut */
  .sgark-flikar [role=tab]{background:none;border:0;border-bottom:3px solid transparent;border-radius:0;padding:0 clamp(6px,1.6vw,10px);color:var(--sg-text-2)}
  .sgark-flikar [role=tab][aria-selected=true]{border-bottom-color:var(--sg-aktiv);color:var(--sg-text);font-weight:700}
  .sgark-inre{flex:1 1 auto;min-height:0;overflow:auto;padding:0 12px 12px;overscroll-behavior:contain}
  /* LM-14: i arket rullar bara sidan. Bilden och arkets rubrik ligger kvar överst, höjdknappen fördelar skärmen mellan bild och panel.
     overflow:clip i stället för hidden: annars fäster inget. Låg skärm (stor text, liggande): bara rubriken fäster. .sgrp = en panel är öppen i bilden, då behåller bilden sin höjd */
  .kort[data-ark]{overflow:clip;--sg-fast:var(--header-height,0px);--sg-klister:var(--sg-fast)}
  .kort[data-ark]>.sgark .sgark-inre{overflow:visible}
  .kort[data-ark]>.sgark .sgark-inre *{scroll-margin:calc(var(--sg-klister) + 60px) 0 12px}
  .kort[data-ark]>.sgark .sg-status{bottom:0}
  .kort[data-ark]>.sgark>.sgark-huv{position:sticky;top:var(--sg-klister);z-index:4;padding-bottom:4px;background:linear-gradient(var(--sg-yta-panel),var(--sg-yta-panel)),var(--sg-bakgrund)}
  .kort[data-ark]:not(.sgrp)>.ram{min-height:160px;max-height:50vh!important}
  .kort[data-ark=kort]:not(.sgrp)>.ram{aspect-ratio:auto!important;height:66vh!important;max-height:none!important}
  .kort[data-ark=hog]:not(.sgrp)>.ram{aspect-ratio:auto!important;height:28vh!important}
  @media (min-height:480px){
    .kort[data-ark]:not(.sgrp){--sg-klister:calc(var(--sg-fast) + var(--sg-ramh,0px))}
    .kort[data-ark]:not(.sgrp)>.ram{position:sticky;top:var(--sg-fast);z-index:5}
  }
  .sgark[data-plac=sida] .sgark-hojd{display:none}
  .kort.sgsida{display:grid;grid-template-columns:minmax(0,1fr) min(360px,42%);align-items:start}
  .kort.sgsida>*{grid-column:1}
  .kort.sgsida>.sgark{grid-column:2;grid-row:1;align-self:stretch;max-height:var(--sg-ramh,80vh);border-top:0;border-left:1px solid var(--sg-linje)}
  @media (min-width:1280px){.kort.sgsida{grid-template-columns:minmax(0,1fr) 400px}}
  .kort.sgfokus.sgmedark:not([data-ark])>.ram{aspect-ratio:auto!important;height:max(30vh,calc(100vh - var(--sg-arkh,0px) - 16px));max-height:none}
`;

import { esc, stilEl } from "../oversikt.js";

let panelNr = 0;   // unika id även med flera kort
export class Panel {
  constructor(kort) { this.k = kort; this.v = null; this.el = null; this.plac = "ark"; this.h = "halv"; this.senH = 0; }

  // en gång, när kortets DOM finns (_bygg)
  montera() {
    const k = this.k, rot = k.shadowRoot, kort = k._kort; if (!rot || !kort || this.el) return;
    const st = stilEl(PANEL_CSS); rot.appendChild(st);
    this.el = this.bygg();
    kort.querySelector(".ram").after(this.el);
    const ram = kort.querySelector(".ram"), rp = new MutationObserver(() => kort.classList.toggle("sgrp", [...ram.children].some((e) => e.classList.contains("panel") && !e.hidden)));
    rp.observe(ram, { childList: true }); for (const e of ram.querySelectorAll(":scope>.panel")) rp.observe(e, { attributes: true, attributeFilter: ["hidden"] });
    if (window.ResizeObserver) {
      this.ro = new ResizeObserver(() => {
        const plac = this.plats(kort);
        if (plac !== this.plac) { this.plac = plac; this.placera(); }
        kort.style.setProperty("--sg-ramh", ram.offsetHeight + "px");
        clearTimeout(this.matT); this.matT = setTimeout(() => this.matHojd(), 220);   // DU-R2: först när arket står still (övergången .18 s)
      });
      this.ro.observe(kort); this.ro.observe(this.el);
    }
    this.plac = this.plats(kort);
  }

  bygg() {
    const el = document.createElement("section");
    el.className = "sgark"; el.hidden = true;
    const n = ++panelNr, hid = `sgark-h${n}`;
    el.setAttribute("aria-labelledby", hid);
    el.setAttribute("role", "region");
    el.innerHTML = `<div class="sgark-huv"><button type="button" class="sgark-tbk" hidden aria-label="Tillbaka">←</button>
      <h2 id="${hid}" tabindex="-1"></h2>
      <button type="button" class="sgark-hojd"></button>
      <button type="button" class="sgark-x">${ikon("x")}</button></div>
      <p class="sgark-andrar" hidden></p>
      <div class="sgark-flikar" role="tablist" hidden></div>
      <div class="sgark-inre"></div>`;
    el.querySelector(".sgark-x").addEventListener("click", () => this.stang());
    el.querySelector(".sgark-tbk").addEventListener("click", () => { if (this.v && this.v.tillbaka) this.v.tillbaka(); else this.stang(); });
    el.querySelector(".sgark-hojd").addEventListener("click", () => this.hojd(HOJDER[(HOJDER.indexOf(this.h) + 1) % 3]));
    el.querySelector(".sgark-flikar").addEventListener("click", (e) => { const b = e.target.closest("[role=tab]"); if (b) this.valjFlik(b.dataset.flik, true); });
    el.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !e.defaultPrevented && !/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) { e.stopPropagation(); this.stang(); }
      const t = e.target.closest && e.target.closest("[role=tab]");
      if (t && t.dataset.flik && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        e.preventDefault(); const fl = (this.v && this.v.flikar) || [], i = fl.findIndex((f) => f.id === t.dataset.flik);
        this.valjFlik(fl[(i + (e.key === "ArrowRight" ? 1 : fl.length - 1)) % fl.length].id, true);
      }
    });
    return el;
  }

  get aktiv() { return !!this.v; }
  get yta() { return this.el; }

  async oppna(v) {
    const a = this.k.shadowRoot.activeElement, iPanel = a && this.el && this.el.contains(a);
    if (!iPanel) this.fore = a;   // fokus tillbaka dit man kom ifrån, inte till en knapp i en stängd panel
    if (this.v && this.v.id !== v.id && !(await this.stang({ tyst: true }))) return false;
    this.v = { ...v };
    const el = this.el;
    el.dataset.id = v.id;
    el.querySelector("h2").textContent = v.titel || "";
    el.querySelector(".sgark-x").setAttribute("aria-label", v.titel ? tr(this.k._hass, "Stäng {a}", { a: tr(this.k._hass, v.titel) }) : tr(this.k._hass, "Stäng panelen"));
    this.huvud();
    this.ritaFlikar();
    this.uppdateraAndrar(v.andrar || "", {});
    if (this.k._laptop) this.k._laptop.arkOppnat();
    el.hidden = false; this.k._kort.classList.add("sgmedark"); this.placera(); this.hojd(v.hojd || this.h, true);
    this.ritaInre();
    if (v.fokusram) this.fokusram(true);
    el.querySelector("h2").focus({ preventScroll: true });
    this.matHojd();
    return true;
  }

  // adaptern (DESIGN-U6 §4b): modulens befintliga HTML eller element i arket
  modul(id, titel, innehall, o = {}) {
    return this.oppna({ id, titel, ...o, rita: (el) => { if (typeof innehall === "string") el.innerHTML = innehall; else if (innehall) el.replaceChildren(innehall); } });
  }

  ritaFlikar() {
    const el = this.yta, f = el.querySelector(".sgark-flikar"), fl = this.v.flikar || [], kol = (!!(this.k._laptop && this.k._laptop.pa) || (this.k._kort && this.k._kort.clientWidth < 480));   // NAV-N3a: kortnamn även på smal skärm (fullt namn i aria-label)
    f.hidden = fl.length < 2 || !!this.v.lista; f.setAttribute("aria-label", this.v.titel || "Flikar");
    if (!this.v.flik && fl.length) this.v.flik = fl[0].id;
    const T = (x) => `<button type="button" role="tab" data-flik="${esc(x.id)}" aria-selected="${x.id === this.v.flik}" tabindex="${x.id === this.v.flik ? 0 : -1}"${kol && x.kort ? ` aria-label="${esc(x.namn)}">${esc(x.kort)}` : `>${esc(x.namn)}`}</button>`;
    if (this.v.lista) { f.replaceChildren(); return; }   // UX-PRO-2 (K2): en navigeringsnivå åt gången – arket ritar själv listan och Tillbaka
    f.innerHTML = fl.map(T).join("");
  }
  valjFlik(id, fokus) {
    if (!this.v || this.v.flik === id) return;
    this.v.flik = id; this.ritaFlikar(); this.ritaInre();
    if (fokus) { const b = this.yta.querySelector(`[role=tab][data-flik="${CSS.escape(id)}"]`); if (b) b.focus(); }
  }
  ritaInre() {
    const inre = this.yta.querySelector(".sgark-inre"), fl = this.v.flikar || [];
    if (fl.length > 1 && !this.v.lista) { inre.setAttribute("role", "tabpanel"); inre.setAttribute("aria-label", (fl.find((f) => f.id === this.v.flik) || {}).namn || ""); }
    else { inre.removeAttribute("role"); inre.removeAttribute("aria-label"); }
    if (this.v.rita) this.v.rita(inre, this.v.flik);
  }

  // "Ändrar"-raden (DESIGN-U6 §2 regel 3): text, inte bara färg. Verbet + saken först (GU6-UX5).
  uppdateraAndrar(text, o = {}) {
    const p = this.yta && this.yta.querySelector(".sgark-andrar"); if (!p) return;
    const m = /^([^:]{1,24}):\s*(.*)$/.exec(text || "");
    if (!p.firstChild) p.innerHTML = `<span class="sgark-vad"></span><span class="sgark-osp" aria-live="polite"></span><button type="button" data-a="spara" hidden>Spara</button><button type="button" data-a="angra" hidden>Ångra</button><button type="button" data-a="klar" hidden>Klar</button>`;
    if (!p._sgKlick) { p._sgKlick = true; p.addEventListener("click", (e) => { const b = e.target.closest("button[data-a]"), v = this.v; if (!b || !v) return; const f = b.dataset.a === "spara" ? v.sparaFn : b.dataset.a === "klar" ? v.klarFn : v.angraFn; if (f) f(); }); }
    const vad = p.querySelector(".sgark-vad");
    vad.innerHTML = text ? (m ? `${esc(m[1])}: <b>${esc(m[2])}</b>` : esc(text)) + (o.tips ? ` – ${esc(o.tips)}` : "") : "";   // N4: "Flyttläge: Lampor – tryck på det du vill flytta"
    const kl = p.querySelector('[data-a="klar"]'), utanKlar = !(text && o.klar);   // N4: Klar lämnar verktyget (Flyttläget)
    if (utanKlar && kl === this.k.shadowRoot.activeElement) { const h = this.yta.querySelector("h2"); if (h) h.focus({ preventScroll: true }); }
    kl.hidden = utanKlar; if (this.v) this.v.klarFn = o.klar;
    p.hidden = !text && !o.osparat;
    if (this.v) { this.v.osparatAntal = o.osparat || 0; this.v.sparaFn = o.spara; this.v.angraFn = o.angra; }
    const n = o.osparat || 0, osp = p.querySelector(".sgark-osp"), t = n ? tr(this.k._hass, n === 1 ? "1 ändring inte sparad" : "{n} ändringar inte sparade", { n }) : "";
    if (osp.textContent !== t) osp.textContent = t;   // uppdateras på plats: knapparna och fokus står kvar
    const a = this.k.shadowRoot.activeElement;
    for (const [sel, f] of [['[data-a="spara"]', o.spara], ['[data-a="angra"]', o.angra]]) {
      const b = p.querySelector(sel), dold = !(n && f);
      if (dold && b === a) { const h = this.yta.querySelector("h2"); if (h) h.focus({ preventScroll: true }); }
      b.hidden = dold;
    }
  }

  status(txt) { return this.yta ? visaStatus(this.yta.querySelector(".sgark-inre"), txt) : null; }

  hojd(h, tyst) {
    if (!HOJDER.includes(h)) return;
    this.h = h;
    const el = this.el; if (!el) return;
    el.dataset.hojd = h; this.markera();
    const nasta = HOJD_NAMN[HOJDER[(HOJDER.indexOf(h) + 1) % 3]];
    const b = el.querySelector(".sgark-hojd");
    const hn = tr(this.k._hass, HOJD_NAMN[h]); b.textContent = `${hn[0].toUpperCase()}${hn.slice(1)} ${h === "hog" ? "▾" : "▴"}`;   // GU6-UX6: handtaget säger höjden
    b.setAttribute("aria-label", tr(this.k._hass, "Panelen: {a} höjd. Gör den {b}", { a: tr(this.k._hass, HOJD_NAMN[h]), b: tr(this.k._hass, nasta) }));   // GU6-UX6
    if (!tyst) this.matHojd();
  }

  // knapparna i arkets huvud. I laptopkolumnen (LV-1, fn/laptop.js) har arket ← i stället för ✕, och lägets eget ark inget synligt huvud
  huvud() {
    const v = this.v, el = this.yta; if (!v || !el) return;
    const L = this.k._laptop, kol = !!(L && L.pa);
    const tb = el.querySelector(".sgark-tbk"); tb.hidden = !v.tillbaka && !kol;
    tb.innerHTML = v.tbkText ? `←<span> ${esc(v.tbkText)}</span>` : "←"; tb.setAttribute("aria-label", v.tbkText ? "Tillbaka till " + v.tbkText.toLowerCase() : "Tillbaka");   // PR-4 del 2: "← Alla rum"
    el.querySelector(".sgark-x").hidden = kol;
    el.toggleAttribute("data-bak", !!v.tillbaka);   // FB14-7: "← Alla verktyg" ska synas även i laptopkolumnen
    el.classList.toggle("sglagesark", kol && L.lagesark(v));
  }

  markera() {   // LM-14: kortet vet att arket ligger under bilden, och hur högt
    const d = this.k._kort.dataset;
    if (this.plac === "ark" && !this.el.hidden) d.ark = this.h; else delete d.ark;
  }

  placera() {
    if (!this.el) return;
    this.el.dataset.plac = this.plac; this.markera();
    this.k._kort.classList.toggle("sgsida", this.plac === "sida" && !this.el.hidden && !this.k._kort.classList.contains("sgdator"));
  }

  // Fokusram (DESIGN-U6 §2 regel 4, ägaren ja 2026-12-07): kortet rullas fram så att bild + ark fyller skärmen. Ingen position:fixed.
  fokusram(pa) {
    const kort = this.k._kort; if (!kort) return;
    kort.classList.toggle("sgfokus", !!pa);
    if (pa && !kort.classList.contains("sgdator")) {
      const lugn = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      kort.scrollIntoView({ block: "start", behavior: lugn ? "auto" : "smooth" });
    }
    this.matHojd();
  }

  matHojd() {   // berättar för kortet hur mycket av bilden arket tar (kameraförskjutningen i U6c läser k._arkHojd)
    const el = this.el, k = this.k;
    const h = el && !el.hidden && this.plac === "ark" ? Math.round(el.getBoundingClientRect().height) : 0;
    if (Math.abs(h - this.senH) <= 8 && !(h === 0 && this.senH)) return;
    this.senH = h; k._arkHojd = h;
    if (k._kort) k._kort.style.setProperty("--sg-arkh", h + "px");
    k.dispatchEvent(new CustomEvent("sg-ark", { detail: { hojd: h, plac: this.plac, id: this.v && this.v.id } }));
  }

  // U6c-3: sidopanel på liggande skärm, under bilden på telefon och stående platta
  plats(kort) { const b = kort.clientWidth; return b >= 900 || (b >= 600 && window.innerWidth > window.innerHeight) ? "sida" : "ark"; }

  // Vyer som öppnas från en knapp i bilden (Lager, Inställningar): aria-expanded på knappen och fokus dit när panelen stängs.
  // Ersätter vyn lägets ark går man tillbaka till läget man kom från (N7), även efter Lager → Inställningar.
  async oppnaOver(knapp, v) {
    const k = this.k, nu = this.v;
    const fore = !nu ? null : k._lage && nu.id === k._lage.lage ? k._lage.lage : nu.fore || null;
    if (this.el) { if (!this.el.id) this.el.id = "sgark-panel"; knapp.setAttribute("aria-controls", this.el.id); }
    const stang = v.stang;
    const oppnad = await this.oppna({ ...v, fore, stang: () => { if (stang) stang(); knapp.setAttribute("aria-expanded", "false"); if (fore) setTimeout(() => this.tillbakaTill(fore, knapp), 0); } });
    if (oppnad) this.fore = knapp;
    knapp.setAttribute("aria-expanded", String(oppnad && !!this.v && this.v.id === v.id));
    return oppnad;
  }
  tillbakaTill(lage, knapp) {
    const k = this.k; if (this.v || !k._lage || k._lage.lage === lage || k._lage.lage !== "styr") return;   // något annat öppnat eller läget bytt
    const fokus = k.shadowRoot && k.shadowRoot.activeElement === knapp;
    Promise.resolve(k._lage.byt(lage)).then(() => { if (fokus && knapp.isConnected) knapp.focus({ preventScroll: true }); },
      (e) => console.error("sg-hus-3d: panelen tillbaka till", lage, e));
  }

  // false = användaren valde att fortsätta ändra
  async stang(o = {}) {
    const v = this.v; if (!v) return true;
    let osp = false; try { osp = !!(v.osparat && v.osparat()) || v.osparatAntal > 0; } catch (e) { osp = false; }
    if (osp) {
      const svar = await fraga(this.k, {
        titel: `${v.titel}: ändringar är inte sparade`, text: "Vill du spara innan du stänger?",
        val: [v.sparaFn && { id: "spara", text: "Spara", ja: true }, { id: "slang", text: "Stäng utan att spara", farlig: true }, { id: "fortsatt", text: "Fortsätt ändra" }].filter(Boolean),
        standard: "fortsatt",
      });
      if (this.v !== v) return false;   // en annan panel har öppnats under frågan
      if (svar === "fortsatt") return false;
      if (svar === "spara") { try { await v.sparaFn(); } catch (e) { return false; } try { if (v.osparat && v.osparat()) return false; } catch (e) { /* fortsätt */ } }
    }
    this.v = null;
    try { if (v.stang) v.stang(); } catch (e) { console.error("sg-hus-3d: panel", v.id, e); }
    if (this.el) { this.el.hidden = true; this.el.querySelector(".sgark-inre").replaceChildren(); this.k._kort.classList.remove("sgmedark"); this.placera(); if (this.k._laptop) this.k._laptop.arkStangt(); }
    this.k._kort.classList.remove("sgfokus");
    this.matHojd();
    if (!o.tyst) { const f = this.fore; (f && f.isConnected && f.offsetParent ? f : this.k._canvas).focus({ preventScroll: true }); }
    return true;
  }
}
