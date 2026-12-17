import { icon } from "./ikoner.js";   // PR3-14: ✕ som ikon
// U6a Grund: EN panelkomponent med tre placeringar (DESIGN-U6 §2 regel 2–4, §4b; GRANSKNING-U6A GU6-UX5–UX7, GU6-A6).
//   ark     – smalt kort: under bilden, höjd kort/halv/hög (knapp, inget drag krävs – WCAG 2.5.1). Bara sidan rullar (LM-14)
//   sida    – från 600 px: sidopanel till höger om bilden (360 px, 400 px från 1280)
// oppna({id, titel, andrar, flikar:[{id,namn}], flik, rita(el, flik), stang(), osparat(), tillbaka(), fokusram})
// uppdateraAndrar(text, {osparat, spara, angra, tips, klar}) · hojd("kort"|"halv"|"hog") · fokusram(pa) · status(text) · stang()
// modul(id, titel, innehall): adaptern – lägger en moduls befintliga HTML/element i arket utan omskrivning (krymper i U6b–U6e).
// Höjden rapporteras till kortet (k._arkHojd, CSS --sg-arkh, händelse "sg-ark") bara vid verkliga steg (> 8 px), inte per pixel.
import { ask, showStatus } from "./stil.js";
import { t as tr } from "./sprak.js";   // HX-3c

const HEIGHTS = ["card", "half", "high"];
const HEIGHT_NAME = { card: "låg", half: "halv", high: "hög" };

const PANEL_CSS = `
  .sgark{box-sizing:border-box;display:flex;flex-direction:column;min-height:0;background:var(--sg-yta-panel);color:var(--sg-text);
    border-top:1px solid var(--sg-linje);font-size:var(--sg-fs)}
  .sgark[hidden]{display:none}
  .sgark-huv{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:4px 8px 8px;border-bottom:1px solid var(--sg-linje);margin-bottom:6px}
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
  .kort[data-ark=card]:not(.sgrp)>.ram{aspect-ratio:auto!important;height:66vh!important;max-height:none!important}
  .kort[data-ark=high]:not(.sgrp)>.ram{aspect-ratio:auto!important;height:28vh!important}
  @media (min-height:480px){
    .kort[data-ark]:not(.sgrp){--sg-klister:calc(var(--sg-fast) + var(--sg-ramh,0px))}
    .kort[data-ark]:not(.sgrp)>.ram{position:sticky;top:var(--sg-fast);z-index:5}
  }
  .sgark[data-plac=side] .sgark-hojd{display:none}
  .kort.sgsida{display:grid;grid-template-columns:minmax(0,1fr) min(360px,42%);align-items:start}
  .kort.sgsida>*{grid-column:1}
  .kort.sgsida>.sgark{grid-column:2;grid-row:1;align-self:stretch;max-height:var(--sg-ramh,80vh);border-top:0;border-left:1px solid var(--sg-linje)}
  @media (min-width:1280px){.kort.sgsida{grid-template-columns:minmax(0,1fr) 400px}}
  .kort.sgfokus.sgmedark:not([data-ark])>.ram{aspect-ratio:auto!important;height:max(30vh,calc(100vh - var(--sg-arkh,0px) - 16px));max-height:none}
`;

import { esc, styleEl } from "../oversikt.js";

let panelNr = 0;   // unika id även med flera kort
export class Panel {
  constructor(card) { this.k = card; this.v = null; this.el = null; this.placed = "ark"; this.h = "half"; this.laterH = 0; }

  // en gång, när kortets DOM finns (_bygg)
  mount() {
    const k = this.k, rotation = k.shadowRoot, card = k._card; if (!rotation || !card || this.el) return;
    const st = styleEl(PANEL_CSS); rotation.appendChild(st);
    this.el = this.build();
    card.querySelector(".ram").after(this.el);
    const frame = card.querySelector(".ram"), rp = new MutationObserver(() => card.classList.toggle("sgrp", [...frame.children].some((e) => e.classList.contains("panel") && !e.hidden)));
    rp.observe(frame, { childList: true }); for (const e of frame.querySelectorAll(":scope>.panel")) rp.observe(e, { attributes: true, attributeFilter: ["hidden"] });
    if (window.ResizeObserver) {
      this.ro = new ResizeObserver(() => {
        const placed = this.place(card);
        if (placed !== this.placed) { this.placed = placed; this.putAt(); }
        card.style.setProperty("--sg-ramh", frame.offsetHeight + "px");
        clearTimeout(this.matT); this.matT = setTimeout(() => this.matHeight(), 220);   // DU-R2: först när arket står still (övergången .18 s)
      });
      this.ro.observe(card); this.ro.observe(this.el);
    }
    this.placed = this.place(card);
  }

  build() {
    const el = document.createElement("section");
    el.className = "sgark"; el.hidden = true;
    const n = ++panelNr, hid = `sgark-h${n}`;
    el.setAttribute("aria-labelledby", hid);
    el.setAttribute("role", "region");
    el.innerHTML = `<div class="sgark-huv"><button type="button" class="sgark-tbk" hidden aria-label="Tillbaka">←</button>
      <h2 id="${hid}" tabindex="-1"></h2>
      <button type="button" class="sgark-hojd"></button>
      <button type="button" class="sgark-x">${icon("x")}</button></div>
      <p class="sgark-andrar" hidden></p>
      <div class="sgark-flikar" role="tablist" hidden></div>
      <div class="sgark-inre"></div>`;
    el.querySelector(".sgark-x").addEventListener("click", () => this.close());
    el.querySelector(".sgark-tbk").addEventListener("click", () => { if (this.v && this.v.returnTo) this.v.returnTo(); else this.close(); });
    el.querySelector(".sgark-hojd").addEventListener("click", () => this.height(HEIGHTS[(HEIGHTS.indexOf(this.h) + 1) % 3]));
    el.querySelector(".sgark-flikar").addEventListener("click", (e) => { const b = e.target.closest("[role=tab]"); if (b) this.chooseTab(b.dataset.flik, true); });
    el.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !e.defaultPrevented && !/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) { e.stopPropagation(); this.close(); }
      const t = e.target.closest && e.target.closest("[role=tab]");
      if (t && t.dataset.flik && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        e.preventDefault(); const fl = (this.v && this.v.tabs) || [], i = fl.findIndex((f) => f.id === t.dataset.flik);
        this.chooseTab(fl[(i + (e.key === "ArrowRight" ? 1 : fl.length - 1)) % fl.length].id, true);
      }
    });
    return el;
  }

  get active() { return !!this.v; }
  get surface() { return this.el; }

  async openUp(v) {
    const a = this.k.shadowRoot.activeElement, iPanel = a && this.el && this.el.contains(a);
    if (!iPanel) this.before = a;   // fokus tillbaka dit man kom ifrån, inte till en knapp i en stängd panel
    if (this.v && this.v.id !== v.id && !(await this.close({ silent: true }))) return false;
    this.v = { ...v };
    const el = this.el;
    el.dataset.id = v.id;
    el.querySelector("h2").textContent = v.title || "";
    el.querySelector(".sgark-x").setAttribute("aria-label", v.title ? tr(this.k._hass, "Stäng {a}", { a: tr(this.k._hass, v.title) }) : tr(this.k._hass, "Stäng panelen"));
    this.main();
    this.drawTabs();
    this.updateChanges(v.changes || "", {});
    if (this.k._laptop) this.k._laptop.sheetOpened();
    el.hidden = false; this.k._card.classList.add("sgmedark"); this.putAt(); this.height(v.height || this.h, true);
    this.drawInner();
    if (v.focusRing) this.focusRing(true);
    el.querySelector("h2").focus({ preventScroll: true });
    this.matHeight();
    return true;
  }

  // adaptern (DESIGN-U6 §4b): modulens befintliga HTML eller element i arket
  module(id, title, content, o = {}) {
    return this.openUp({ id, title, ...o, draw: (el) => { if (typeof content === "string") el.innerHTML = content; else if (content) el.replaceChildren(content); } });
  }

  drawTabs() {
    const el = this.surface, f = el.querySelector(".sgark-flikar"), fl = this.v.tabs || [], column = (!!(this.k._laptop && this.k._laptop.turnedOn) || (this.k._card && this.k._card.clientWidth < 480));   // NAV-N3a: kortnamn även på smal skärm (fullt namn i aria-label)
    f.hidden = fl.length < 2 || !!this.v.itemList; f.setAttribute("aria-label", this.v.title || "Flikar");
    if (!this.v.tab && fl.length) this.v.tab = fl[0].id;
    const T = (x) => `<button type="button" role="tab" data-flik="${esc(x.id)}" aria-selected="${x.id === this.v.tab}" tabindex="${x.id === this.v.tab ? 0 : -1}"${column && x.card ? ` aria-label="${esc(x.nameLabel)}">${esc(x.card)}` : `>${esc(x.nameLabel)}`}</button>`;
    if (this.v.itemList) { f.replaceChildren(); return; }   // UX-PRO-2 (K2): en navigeringsnivå åt gången – arket ritar själv listan och Tillbaka
    f.innerHTML = fl.map(T).join("");
  }
  chooseTab(id, focus) {
    if (!this.v || this.v.tab === id) return;
    this.v.tab = id; this.drawTabs(); this.drawInner();
    if (focus) { const b = this.surface.querySelector(`[role=tab][data-flik="${CSS.escape(id)}"]`); if (b) b.focus(); }
  }
  drawInner() {
    const inner = this.surface.querySelector(".sgark-inre"), fl = this.v.tabs || [];
    if (fl.length > 1 && !this.v.itemList) { inner.setAttribute("role", "tabpanel"); inner.setAttribute("aria-label", (fl.find((f) => f.id === this.v.tab) || {}).nameLabel || ""); }
    else { inner.removeAttribute("role"); inner.removeAttribute("aria-label"); }
    if (this.v.draw) this.v.draw(inner, this.v.tab);
  }

  // "Ändrar"-raden (DESIGN-U6 §2 regel 3): text, inte bara färg. Verbet + saken först (GU6-UX5).
  updateChanges(text, o = {}) {
    const p = this.surface && this.surface.querySelector(".sgark-andrar"); if (!p) return;
    const m = /^([^:]{1,24}):\s*(.*)$/.exec(text || "");
    if (!p.firstChild) p.innerHTML = `<span class="sgark-vad"></span><span class="sgark-osp" aria-live="polite"></span><button type="button" data-a="save" hidden>Spara</button><button type="button" data-a="undo" hidden>Ångra</button><button type="button" data-a="done" hidden>Klar</button>`;
    if (!p._sgClick) { p._sgClick = true; p.addEventListener("click", (e) => { const b = e.target.closest("button[data-a]"), v = this.v; if (!b || !v) return; const f = b.dataset.a === "save" ? v.saveFn : b.dataset.a === "done" ? v.doneFn : v.undoFn; if (f) f(); }); }
    const what = p.querySelector(".sgark-vad");
    what.innerHTML = text ? (m ? `${esc(m[1])}: <b>${esc(m[2])}</b>` : esc(text)) + (o.tips ? ` – ${esc(o.tips)}` : "") : "";   // N4: "Flyttläge: Lampor – tryck på det du vill flytta"
    const kl = p.querySelector('[data-a="done"]'), withoutDone = !(text && o.done);   // N4: Klar lämnar verktyget (Flyttläget)
    if (withoutDone && kl === this.k.shadowRoot.activeElement) { const h = this.surface.querySelector("h2"); if (h) h.focus({ preventScroll: true }); }
    kl.hidden = withoutDone; if (this.v) this.v.doneFn = o.done;
    p.hidden = !text && !o.unsaved;
    if (this.v) { this.v.unsavedCount = o.unsaved || 0; this.v.saveFn = o.save; this.v.undoFn = o.undo; }
    const n = o.unsaved || 0, osp = p.querySelector(".sgark-osp"), t = n ? tr(this.k._hass, n === 1 ? "1 ändring inte sparad" : "{n} ändringar inte sparade", { n }) : "";
    if (osp.textContent !== t) osp.textContent = t;   // uppdateras på plats: knapparna och fokus står kvar
    const a = this.k.shadowRoot.activeElement;
    for (const [sel, f] of [['[data-a="save"]', o.save], ['[data-a="undo"]', o.undo]]) {
      const b = p.querySelector(sel), hidden = !(n && f);
      if (hidden && b === a) { const h = this.surface.querySelector("h2"); if (h) h.focus({ preventScroll: true }); }
      b.hidden = hidden;
    }
  }

  status(txt) { return this.surface ? showStatus(this.surface.querySelector(".sgark-inre"), txt) : null; }

  height(h, silent) {
    if (!HEIGHTS.includes(h)) return;
    this.h = h;
    const el = this.el; if (!el) return;
    el.dataset.hojd = h; this.highlight();
    const next = HEIGHT_NAME[HEIGHTS[(HEIGHTS.indexOf(h) + 1) % 3]];
    const b = el.querySelector(".sgark-hojd");
    const hn = tr(this.k._hass, HEIGHT_NAME[h]); b.textContent = `${hn[0].toUpperCase()}${hn.slice(1)} ${h === "high" ? "▾" : "▴"}`;   // GU6-UX6: handtaget säger höjden
    b.setAttribute("aria-label", tr(this.k._hass, "Panelen: {a} höjd. Gör den {b}", { a: tr(this.k._hass, HEIGHT_NAME[h]), b: tr(this.k._hass, next) }));   // GU6-UX6
    if (!silent) this.matHeight();
  }

  // knapparna i arkets huvud. I laptopkolumnen (LV-1, fn/laptop.js) har arket ← i stället för ✕, och lägets eget ark inget synligt huvud
  main() {
    const v = this.v, el = this.surface; if (!v || !el) return;
    const L = this.k._laptop, column = !!(L && L.turnedOn);
    const tb = el.querySelector(".sgark-tbk"); tb.hidden = !v.returnTo && !column;
    tb.innerHTML = v.tbkText ? `←<span> ${esc(v.tbkText)}</span>` : "←"; tb.setAttribute("aria-label", v.tbkText ? "Tillbaka till " + v.tbkText.toLowerCase() : "Tillbaka");   // PR-4 del 2: "← Alla rum"
    el.querySelector(".sgark-x").hidden = column;
    el.toggleAttribute("data-bak", !!v.returnTo);   // FB14-7: "← Alla verktyg" ska synas även i laptopkolumnen
    el.classList.toggle("sglagesark", column && L.statusSheet(v));
  }

  highlight() {   // LM-14: kortet vet att arket ligger under bilden, och hur högt
    const d = this.k._card.dataset;
    if (this.placed === "ark" && !this.el.hidden) d.ark = this.h; else delete d.ark;
  }

  putAt() {
    if (!this.el) return;
    this.el.dataset.plac = this.placed; this.highlight();
    this.k._card.classList.toggle("sgsida", this.placed === "side" && !this.el.hidden && !this.k._card.classList.contains("sgdator"));
  }

  // Fokusram (DESIGN-U6 §2 regel 4, ägaren ja 2026-12-07): kortet rullas fram så att bild + ark fyller skärmen. Ingen position:fixed.
  focusRing(turnedOn) {
    const card = this.k._card; if (!card) return;
    card.classList.toggle("sgfokus", !!turnedOn);
    if (turnedOn && !card.classList.contains("sgdator")) {
      const calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      card.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
    }
    this.matHeight();
  }

  matHeight() {   // berättar för kortet hur mycket av bilden arket tar (kameraförskjutningen i U6c läser k._arkHojd)
    const el = this.el, k = this.k;
    const h = el && !el.hidden && this.placed === "ark" ? Math.round(el.getBoundingClientRect().height) : 0;
    if (Math.abs(h - this.laterH) <= 8 && !(h === 0 && this.laterH)) return;
    this.laterH = h; k._sheetHeight = h;
    if (k._card) k._card.style.setProperty("--sg-arkh", h + "px");
    k.dispatchEvent(new CustomEvent("sg-ark", { detail: { height: h, placed: this.placed, id: this.v && this.v.id } }));
  }

  // U6c-3: sidopanel på liggande skärm, under bilden på telefon och stående platta
  place(card) { const b = card.clientWidth; return b >= 900 || (b >= 600 && window.innerWidth > window.innerHeight) ? "side" : "ark"; }

  // Vyer som öppnas från en knapp i bilden (Lager, Inställningar): aria-expanded på knappen och fokus dit när panelen stängs.
  // Ersätter vyn lägets ark går man tillbaka till läget man kom från (N7), även efter Lager → Inställningar.
  async openUpOver(button, v) {
    const k = this.k, now = this.v;
    const before = !now ? null : k._mode && now.id === k._mode.modeKey ? k._mode.modeKey : now.before || null;
    if (this.el) { if (!this.el.id) this.el.id = "sgark-panel"; button.setAttribute("aria-controls", this.el.id); }
    const close = v.close;
    const opened = await this.openUp({ ...v, before, close: () => { if (close) close(); button.setAttribute("aria-expanded", "false"); if (before) setTimeout(() => this.returnToTo(before, button), 0); } });
    if (opened) this.before = button;
    button.setAttribute("aria-expanded", String(opened && !!this.v && this.v.id === v.id));
    return opened;
  }
  returnToTo(modeKey, button) {
    const k = this.k; if (this.v || !k._mode || k._mode.modeKey === modeKey || k._mode.modeKey !== "styr") return;   // något annat öppnat eller läget bytt
    const focus = k.shadowRoot && k.shadowRoot.activeElement === button;
    Promise.resolve(k._mode.swap(modeKey)).then(() => { if (focus && button.isConnected) button.focus({ preventScroll: true }); },
      (e) => console.error("sg-hus-3d: panelen tillbaka till", modeKey, e));
  }

  // false = användaren valde att fortsätta ändra
  async close(o = {}) {
    const v = this.v; if (!v) return true;
    let osp = false; try { osp = !!(v.unsaved && v.unsaved()) || v.unsavedCount > 0; } catch (e) { osp = false; }
    if (osp) {
      const reply = await ask(this.k, {
        title: `${v.title}: ändringar är inte sparade`, text: "Vill du spara innan du stänger?",
        choice: [v.saveFn && { id: "save", text: "Spara", ja: true }, { id: "hose", text: "Stäng utan att spara", dangerous: true }, { id: "fortsatt", text: "Fortsätt ändra" }].filter(Boolean),
        standard: "fortsatt",
      });
      if (this.v !== v) return false;   // en annan panel har öppnats under frågan
      if (reply === "fortsatt") return false;
      if (reply === "save") { try { await v.saveFn(); } catch (e) { return false; } try { if (v.unsaved && v.unsaved()) return false; } catch (e) { /* fortsätt */ } }
    }
    this.v = null;
    try { if (v.close) v.close(); } catch (e) { console.error("sg-hus-3d: panel", v.id, e); }
    if (this.el) { this.el.hidden = true; this.el.querySelector(".sgark-inre").replaceChildren(); this.k._card.classList.remove("sgmedark"); this.putAt(); if (this.k._laptop) this.k._laptop.sheetClosed(); }
    this.k._card.classList.remove("sgfokus");
    this.matHeight();
    if (!o.silent) { const f = this.before; (f && f.isConnected && f.offsetParent ? f : this.k._canvas).focus({ preventScroll: true }); }
    return true;
  }
}
