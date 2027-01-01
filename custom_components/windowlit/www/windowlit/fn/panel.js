import { icon } from "./icons.js";
import { swipeAway } from "./sheet-swipe.js";
import { stayPut } from "./stay-put.js";
import { pullEdge, stepOf, wholeHeight, PULL_CSS, PAST } from "./sheet-pull.js";

import { ask, showStatus } from "./style.js";
import { focusBack, ownsEscape } from "./quick-morph.js";
import { t as tr, say } from "./lang.js";
import { StepBack } from "./step-back.js";

const HEIGHTS = ["card", "half", "high"];

const PANEL_CSS = `
  .sgark{box-sizing:border-box;display:flex;flex-direction:column;min-height:0;background:var(--sg-yta-panel);color:var(--sg-text);
    border-top:1px solid var(--sg-linje);font-size:var(--sg-fs)}
  .sgark[hidden]{display:none}
  .sgark-huv{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;padding:6px 10px;margin-bottom:4px}
  .sgark-huv h2{flex:1 1 0;min-width:min-content;max-width:100%;margin:0;font-size:1.25rem;line-height:1.25;overflow-wrap:break-word}
  .sgark-huv h2:focus{outline:none}
  .sgark-huv .sgark-x{margin-inline-start:auto}
  .sgark-tbk span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
  .sgark button{min-height:44px;min-width:44px;border-radius:var(--sg-r);border:1px solid var(--sg-kant);background:var(--sg-kontroll);color:var(--sg-text);font:inherit;cursor:pointer}
  .sgark .sgark-huv button{flex:none;display:inline-flex;align-items:center;justify-content:center;width:44px;padding:0;border:0;border-radius:999px;--sg-ikon-storlek:22px}
  .sgark .sgark-huv button[hidden]{display:none}
  .sgark button:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .sgark-andrar{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;margin:0;padding:4px 12px 6px;color:var(--sg-text-2);overflow-wrap:anywhere}
  .sgark-andrar:empty,.sgark-andrar[hidden],.sgark-andrar button[hidden]{display:none}
  .sgark-andrar b{color:var(--sg-text)}
  .sgark-andrar .sgark-osp{color:var(--sg-varning);font-weight:600}
  .sgark-flikar{display:flex;flex-wrap:wrap;gap:0 4px;margin:0 8px 8px;border-bottom:1px solid var(--sg-linje)}
  .sgark-flikar[hidden]{display:none}
  
  .sgark-flikar [role=tab]{background:none;border:0;border-bottom:3px solid transparent;border-radius:0;padding:0 clamp(6px,1.6vw,10px);color:var(--sg-text-2)}
  .sgark-flikar [role=tab][aria-selected=true]{border-bottom-color:var(--sg-aktiv);color:var(--sg-text);font-weight:700}
  .sgark-inre{flex:1 1 auto;min-height:0;overflow:auto;padding:0 12px 12px;overscroll-behavior:contain}
  
  .kort[data-ark]{overflow:clip;--sg-fast:var(--sg-topp);--sg-klister:var(--sg-fast)}
  .kort[data-ark]>.sgark .sgark-inre{overflow:visible}
  
  .kort[data-ark]{overflow-anchor:none}
  .kort[data-ark]>.sgark{min-height:calc(100vh - var(--sg-ramh,0px) - var(--sg-fast))}
  .kort[data-ark]>.sgark .sgark-inre *{scroll-margin:calc(var(--sg-klister) + 60px) 0 12px}
  .kort[data-ark]>.sgark .sg-status{bottom:0}
  .kort[data-ark]>.sgark>.sgark-huv{position:sticky;top:var(--sg-klister);z-index:4;padding-bottom:4px;background:linear-gradient(var(--sg-yta-panel),var(--sg-yta-panel)),var(--sg-bakgrund)}
  .kort[data-ark]:not(.sgrp)>.ram,:host(:not([data-vila])) .kort.smal[data-lage=styr]:not([data-ark]):not(.sgrp):not(.sgfokus)>.ram{min-height:160px;max-height:50vh!important}   /* one height in every tab: another one moves the house */
  .kort[data-ark=card]:not(.sgrp)>.ram{aspect-ratio:auto!important;height:66vh!important;max-height:none!important}
  .kort[data-ark=high]:not(.sgrp)>.ram{aspect-ratio:auto!important;height:28vh!important}
  @media (min-height:480px){
    .kort[data-ark]:not(.sgrp){--sg-klister:calc(var(--sg-fast) + var(--sg-ramh,0px))}
    .kort.smal[data-ark]:not(.sgrp){--sg-klister:calc(var(--sg-fast) + var(--sg-ramh,0px) + var(--sg-flikh,0px))}
    :host([data-design="2"]) .kort.smal:is([data-ark],[data-lage=styr]):not(.sgrp)>.sglr{top:calc(var(--sg-topp) + var(--sg-ramh,0px))}
    .kort[data-ark]:not(.sgrp)>.ram{position:sticky;top:var(--sg-fast);z-index:5}
  }
  .sgark[data-plac=side] .sgark-hojd{display:none}
  .kort[data-ark]>.sgark>.sgark-huv{touch-action:none;cursor:grab;padding-top:12px}
  .kort[data-ark]>.sgark>.sgark-huv::before{content:"";position:absolute;top:5px;left:50%;width:36px;height:4px;margin-left:-18px;border-radius:2px;background:var(--sg-text-3)}
  .kort.sgsida{display:grid;grid-template-columns:minmax(0,1fr) min(360px,42%);align-items:start}
  .kort.sgsida>*{grid-column:1}
  .kort.sgsida>.sgark{grid-column:2;grid-row:1;align-self:stretch;max-height:var(--sg-ramh,80vh);border-top:0;border-left:1px solid var(--sg-linje)}
  .kort.sgsida:not(.sgfokus)>.ram.ram{height:auto;max-height:none;min-height:calc(100vh - var(--header-height,56px) - 76px)}   /* what is beside is as tall as the picture, so the picture keeps its height when it gives of its width */
  .kort.sgsmalt>.ram>.hoger>button{width:44px;min-width:44px;padding:0;justify-content:center}.kort.sgsmalt>.ram>.hoger>button>span{position:absolute;clip-path:inset(50%)}
  @media (min-width:1280px){.kort.sgsida{grid-template-columns:minmax(0,1fr) 400px}}
  .kort.sgfokus.sgmedark:not([data-ark])>.ram{aspect-ratio:auto!important;height:max(30vh,calc(100vh - var(--sg-arkh,0px) - 16px));max-height:none}
`;

import { esc, styleEl } from "../overview.js";

let panelNr = 0;
export class Panel {
  constructor(card) { this.k = card; this.v = null; this.el = null; this.placed = "ark"; this.h = "half"; this.laterH = 0; this.trail = []; this.steps = new Map(); this.history = new StepBack(this); }

  mount() {
    const k = this.k, rotation = k.shadowRoot, card = k._card; if (!rotation || !card || this.el) return;
    const st = styleEl(PANEL_CSS + PULL_CSS); rotation.appendChild(st);
    this.el = this.build();
    card.querySelector(".ram").after(this.el);
    const frame = card.querySelector(".ram"), rp = new MutationObserver(() => card.classList.toggle("sgrp", [...frame.children].some((e) => e.classList.contains("panel") && !e.hidden)));
    rp.observe(frame, { childList: true }); for (const e of frame.querySelectorAll(":scope>.panel")) rp.observe(e, { attributes: true, attributeFilter: ["hidden"] });
    if (window.ResizeObserver) {
      this.ro = new ResizeObserver(() => {
        const placed = this.place(card);
        if (placed !== this.placed) { this.placed = placed; this.putAt(); }
        card.style.setProperty("--sg-ramh", frame.offsetHeight + "px"); const free = !card.matches(".smal,.sgdator");   // a low picture has slim buttons for the floors, a narrow one only symbols at the top
        card.classList.toggle("sglag", free && frame.offsetHeight < 440); card.classList.toggle("sgsmalt", free && frame.offsetWidth < 600);
        const tabs = card.querySelector(":scope>.sglr"); if (tabs) { if (this.tabs !== tabs) { this.tabs = tabs; this.pull(tabs); } card.style.setProperty("--sg-flikh", tabs.offsetHeight + "px"); this.ro.observe(tabs); }
        clearTimeout(this.matT); this.matT = setTimeout(() => this.matHeight(), 220);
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
    el.innerHTML = `<div class="sgark-huv"><button type="button" class="sgark-tbk" hidden aria-label="Back">${icon("pil-v")}</button>
      <h2 id="${hid}" tabindex="-1"></h2>
      <button type="button" class="sgark-hojd"></button>
      <button type="button" class="sgark-x">${icon("x")}</button></div>
      <p class="sgark-andrar" hidden></p>
      <div class="sgark-flikar" role="tablist" hidden></div>
      <div class="sgark-inre"></div>`;
    el.querySelector(".sgark-x").addEventListener("click", () => this.close());
    el.querySelector(".sgark-tbk").addEventListener("click", () => this.back());
    this.pull(el.querySelector(".sgark-huv"));
    swipeAway(el, { box: () => (this.v && this.placed === "ark" ? el : null), skip: ".sgark-huv,canvas,.sgark-flikar", page: true, shut: () => (this.h === "high" ? this.height("half") : this.close()) });
    const inner = el.querySelector(".sgark-inre"); this.stays = stayPut(inner, { page: () => this.v && `${this.v.id}|${this.v.tab || ""}`, roll: (d) => { if (this.placed === "side") inner.scrollTop += d; else window.scrollBy(0, d); } });
    el.querySelector(".sgark-hojd").addEventListener("click", () => this.height(this.h === "high" ? "half" : "high"));
    el.querySelector(".sgark-flikar").addEventListener("click", (e) => { const b = e.target.closest("[role=tab]"); if (b) this.chooseTab(b.dataset.flik, true); });
    el.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !e.defaultPrevented && !ownsEscape(e.target)) { e.preventDefault(); e.stopPropagation(); this.back(); }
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
    if (!iPanel) this.before = a;
    const was = this.v;
    if (this.v && this.v.id !== v.id && !(await this.close({ silent: true }))) return false;
    const fresh = !this.v; if (fresh) this.pageY ??= window.scrollY;
    this.v = { ...v }; if (was && v.id !== "more") this.v.from = was.id === "more" ? () => this.k._phoneView.again(was.before) : was.id === v.id ? was.from : null;
    this.history.entry();
    const el = this.el;
    el.dataset.id = v.id;
    el.querySelector("h2").textContent = v.title || "";
    el.querySelector(".sgark-x").setAttribute("aria-label", v.title ? tr(this.k._hass, "Close {a}", { a: tr(this.k._hass, v.title) }) : tr(this.k._hass, "Close the panel"));
    this.main();
    this.drawTabs();
    this.updateChanges(v.changes || "", {});
    if (this.k._laptop) this.k._laptop.sheetOpened();
    el.hidden = false; this.k._card.classList.add("sgmedark"); this.putAt(); if (v.height || !this.free) this.height(v.height || this.h, true); else this.named(this.h);
    this.drawInner();
    if (v.focusRing) this.focusRing(true);
    el.querySelector("h2").focus({ preventScroll: true });
    this.matHeight(); this.markTab(); if (fresh) this.toPlace(this.trail[1]?.id === v.id ? this.trail[1].y : 0);
    return true;
  }

  /** What lies open inside a panel or over the picture and goes away first (the help, a film that is playing): { open(), close() }, or null when it is over. behind(browser): true while an open panel goes before it, as when somebody walks around with the panel beside. */
  step(name, s) { if (s) this.steps.set(name, s); else this.steps.delete(name); }
  inside(browser) { return [...this.steps.values()].reverse().find((s) => s.open() && !(this.v && s.behind?.(browser))) || null; }
  /** One step back: the arrow, Escape and Back in the browser (browser) all come here. False when there was nothing to go back from. */
  async back(browser = false) {
    const s = this.inside(browser), v = this.v; if (s) { await s.close(); return true; }
    if (!v) return false;
    if (v.returnTo) { v.returnTo(); return true; }
    if ((await this.close({ silent: !!v.from })) && v.from) await v.from();
    return true;
  }
  unsaved() { const v = this.v; try { return !!v && (!!(v.unsaved && v.unsaved()) || v.unsavedCount > 0); } catch (e) { return false; } }

  /** How far the panel is scrolled: inside itself beside the picture, with the page under it. */
  scrolled() {
    const i = this.el?.querySelector(".sgark-inre"), head = this.el?.querySelector(".sgark-huv"); if (!i || !head?.getBoundingClientRect) return 0;
    return this.placed === "side" ? i.scrollTop : Math.max(0, Math.round(head.getBoundingClientRect().top - this.el.getBoundingClientRect().top - this.el.clientTop));
  }
  /** A panel opened from far down a list starts at its top, and the one you go back to is where you left it. */
  toPlace(y) {
    const i = this.el?.querySelector(".sgark-inre"); if (!i) return;
    if (this.placed === "side") i.scrollTop = y;
    else { const d = y - this.scrolled(); if (Math.abs(d) > 1) window.scrollBy(0, d); }
  }

  drawTabs() {
    const el = this.surface, f = el.querySelector(".sgark-flikar"), fl = this.v.tabs || [], column = (!!(this.k._laptop && this.k._laptop.turnedOn) || (this.k._card && this.k._card.clientWidth < 480));
    f.hidden = fl.length < 2 || !!this.v.itemList; f.setAttribute("aria-label", this.v.title || "Sections");
    if (!this.v.tab && fl.length) this.v.tab = fl[0].id;
    const T = (x) => `<button type="button" role="tab" data-flik="${esc(x.id)}" aria-selected="${x.id === this.v.tab}" tabindex="${x.id === this.v.tab ? 0 : -1}"${column && x.card ? ` aria-label="${esc(x.nameLabel)}">${esc(x.card)}` : `>${esc(x.nameLabel)}`}</button>`;
    if (this.v.itemList) { f.replaceChildren(); return; }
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

  updateChanges(text, o = {}) {
    const p = this.surface && this.surface.querySelector(".sgark-andrar"); if (!p) return;
    const m = /^([^:]{1,24}):\s*(.*)$/.exec(text || "");
    if (!p.firstChild) p.innerHTML = `<span class="sgark-vad"></span><span class="sgark-osp" aria-live="polite"></span><button type="button" data-a="save" hidden>Save</button><button type="button" data-a="undo" hidden>Undo</button><button type="button" data-a="done" hidden>Done</button>`;
    if (!p._sgClick) { p._sgClick = true; p.addEventListener("click", (e) => { const b = e.target.closest("button[data-a]"), v = this.v; if (!b || !v) return; const f = b.dataset.a === "save" ? v.saveFn : b.dataset.a === "done" ? v.doneFn : v.undoFn; if (f) f(); }); }
    const what = p.querySelector(".sgark-vad");
    what.innerHTML = text ? (m ? `${esc(m[1])}: <b>${esc(m[2])}</b>` : esc(text)) + (o.tips ? ` – ${esc(o.tips)}` : "") : "";
    const kl = p.querySelector('[data-a="done"]'), withoutDone = !(text && o.done);
    if (withoutDone && kl === this.k.shadowRoot.activeElement) { const h = this.surface.querySelector("h2"); if (h) h.focus({ preventScroll: true }); }
    kl.hidden = withoutDone; if (this.v) this.v.doneFn = o.done;
    p.hidden = !text && !o.unsaved;
    if (this.v) { this.v.unsavedCount = o.unsaved || 0; this.v.saveFn = o.save; this.v.undoFn = o.undo; }
    const n = o.unsaved || 0, osp = p.querySelector(".sgark-osp"), t = n ? tr(this.k._hass, n === 1 ? "1 change not saved" : "{n} changes not saved", { n }) : "";
    if (osp.textContent !== t) osp.textContent = t;
    const a = this.k.shadowRoot.activeElement;
    for (const [sel, f] of [['[data-a="save"]', o.save], ['[data-a="undo"]', o.undo]]) {
      const b = p.querySelector(sel), hidden = !(n && f);
      if (hidden && b === a) { const h = this.surface.querySelector("h2"); if (h) h.focus({ preventScroll: true }); }
      b.hidden = hidden;
    }
  }

  status(txt) { return this.surface ? showStatus(this.surface.querySelector(".sgark-inre"), txt) : null; }

  /** The height somebody has pulled the picture to, as a share of the window: the same in every tab. null = the steps again. */
  share(v) { const card = this.k._card; this.free = v; if (v) { card.dataset.bildh = ""; card.style.setProperty("--sg-bildh", v.toFixed(4)); } else { delete card.dataset.bildh; card.style.removeProperty("--sg-bildh"); } }

  height(h, silent) {
    if (!HEIGHTS.includes(h)) return;
    const card = this.k._card, SHARE = { card: 0.66, half: 0.48, high: 0.28 };
    if (silent) {   // somebody else asks for room for a while (fn/furnish.js): the height that was pulled to comes back
      if (h === "card" && this.free) { this.lent = this.free; this.share(SHARE.card); } else if (this.lent) { this.share(this.lent); this.lent = null; }
    } else if (card && this.placed === "ark" && !card.matches(".sgfokus,.sgrp,.sgdator")) {   // from where it is now to the step, softly
      const f = card.querySelector(".ram"); this.lent = null; this.share(this.free || f.offsetHeight / wholeHeight()); f.offsetHeight; card.classList.add("sgsteg"); this.share(SHARE[h]); clearTimeout(this.stepT); this.stepT = setTimeout(() => card.classList.remove("sgsteg"), 300); }
    this.named(h); if (!silent) this.matHeight();
  }
  named(h) {
    this.h = h;
    const el = this.el; if (!el) return;
    el.dataset.hojd = h; this.highlight();
    const bigger = h !== "high";
    const b = el.querySelector(".sgark-hojd");
    b.innerHTML = icon(h === "high" ? "pil-ned" : "pil-upp");
    b.setAttribute("aria-label", tr(this.k._hass, bigger ? "Make the panel larger" : "Make the panel smaller"));
  }

  /** The row of tabs and the title row are handles: pull up for more panel, down for more picture. The arrow does the same in steps for whoever taps or uses a keyboard. */
  pull(head) {
    const card = this.k._card, title = head !== this.tabs;
    pullEdge(head, {
      may: (e) => this.placed === "ark" && !card.matches(".sgfokus,.sgrp,.sgdator") && (title ? !!this.v && !e.target.closest("button,a,input,select") : card.classList.contains("smal") && (!!card.dataset.ark || card.dataset.lage === "styr")),
      height: () => { const h = card.querySelector(".ram").offsetHeight; card.classList.remove("sgsteg"); card.classList.add("sgdrar"); if (!this.v && this.k._phoneView?.shut) this.k._phoneView.fold(false); return h; },
      set: (share) => this.share(share),
      end: (share, past) => { card.classList.remove("sgdrar"); if (past > PAST && this.v) { this.share(null); this.h = "half"; this.close(); return; } if (past > PAST / 2 && !this.v && this.k._phoneView?.on()) { this.share(null); this.k._phoneView.fold(true); return; } if (share) this.named(stepOf(share)); this.matHeight(); },
    });
    if (!title) return;
    head.addEventListener("keydown", (e) => {
      const d = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (!d || !e.target.closest(".sgark-hojd")) return;
      e.preventDefault(); const n = HEIGHTS[HEIGHTS.indexOf(this.h) + d]; if (n) this.height(n);
    });
  }

  /** Whoever chooses something in a long list stays where they are, also when the list is written anew and parts of it arrive later. */
  hold() {
    const i = this.surface && this.surface.querySelector(".sgark-inre"); if (!i || this.stays?.active) return () => {};   // the choice itself is held where it is (stay-put.js)
    const y = i.scrollTop, page = window.scrollY, before = i.style.minHeight; let moved = false;
    i.style.minHeight = i.offsetHeight + "px";
    const own = () => { moved = true; }, KINDS = ["wheel", "touchmove", "keydown", "pointerdown"];
    for (const n of KINDS) window.addEventListener(n, own, { passive: true, capture: true });
    const back = () => { if (moved || !i.isConnected) return; if (i.scrollTop !== y) i.scrollTop = y; if (Math.abs(window.scrollY - page) > 1) window.scrollTo(window.scrollX, page); };
    return () => {
      back(); for (const t of [60, 250, 700]) setTimeout(back, t);
      setTimeout(() => { back(); i.style.minHeight = before; for (const n of KINDS) window.removeEventListener(n, own, { capture: true }); }, 1200);
    };
  }

  main() {
    const v = this.v, el = this.surface; if (!v || !el) return;
    const L = this.k._laptop, column = !!(L && L.turnedOn);
    const tb = el.querySelector(".sgark-tbk"); tb.hidden = false;
    tb.innerHTML = icon("pil-v") + (v.tbkText ? `<span>${esc(v.tbkText)}</span>` : ""); tb.setAttribute("aria-label", v.returnTo ? (v.tbkText ? say("Back to {a}", { a: say(v.tbkText).toLowerCase() }) : say("Back")) : v.from ? say("Back to More") : say("Back to the house"));
    el.querySelector(".sgark-x").hidden = column;
    el.toggleAttribute("data-bak", !!v.returnTo);
    el.classList.toggle("sglagesark", column && L.statusSheet(v));
  }

  highlight() {
    const d = this.k._card.dataset;
    if (this.placed === "ark" && !this.el.hidden) d.ark = this.h; else delete d.ark;
  }

  putAt() {
    if (!this.el) return;
    this.el.dataset.plac = this.placed; this.highlight();
    this.k._card.classList.toggle("sgsida", this.placed === "side" && !this.el.hidden && !this.k._card.classList.contains("sgdator"));
  }

  focusRing(turnedOn) {
    const card = this.k._card; if (!card) return;
    card.classList.toggle("sgfokus", !!turnedOn);
    if (turnedOn && !card.classList.contains("sgdator")) {
      const calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      card.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
    }
    this.matHeight();
  }

  matHeight() {
    const el = this.el, k = this.k;
    const h = el && !el.hidden && this.placed === "ark" ? Math.round(el.getBoundingClientRect().height) : 0;
    if (Math.abs(h - this.laterH) <= 8 && !(h === 0 && this.laterH)) return;
    this.laterH = h; k._sheetHeight = h;
    if (k._card) k._card.style.setProperty("--sg-arkh", h + "px");
    k.dispatchEvent(new CustomEvent("sg-ark", { detail: { height: h, placed: this.placed, id: this.v && this.v.id } }));
  }

  place(card) { const b = card.clientWidth; return b >= 900 || (b >= 600 && window.innerWidth > window.innerHeight) ? "side" : "ark"; }

  async openUpOver(button, v) {
    const k = this.k, now = this.v;
    const before = v.before ? v.before : !now ? null : k._mode && now.id === k._mode.modeKey ? k._mode.modeKey : now.before || null;
    if (this.el) { if (!this.el.id) this.el.id = "sgark-panel"; button.setAttribute("aria-controls", this.el.id); }
    const close = v.close;
    const opened = await this.openUp({ ...v, before, close: () => { if (close) close(); button.setAttribute("aria-expanded", "false"); if (before) { const stay = this.stay; setTimeout(() => { if (!stay) this.returnToTo(before, button); this.markTab(); }, 0); } } });
    if (opened) this.before = button;
    button.setAttribute("aria-expanded", String(opened && !!this.v && this.v.id === v.id));
    return opened;
  }
  markTab() { const s = this.k._statusRow; if (s && s.mark) s.mark(); }   // which menu tab is lit follows the tab the sheet was opened from
  returnToTo(modeKey, button) {
    const k = this.k; if (this.v || !k._mode || k._mode.modeKey === modeKey || k._mode.modeKey !== "styr") return;
    const focus = k.shadowRoot && k.shadowRoot.activeElement === button;
    Promise.resolve(k._mode.swap(modeKey)).then(() => { if (focus && button.isConnected) button.focus({ preventScroll: true }); },
      (e) => console.error("sg-hus-3d: the panel back to", modeKey, e));
  }

  async close(o = {}) {
    const v = this.v; if (!v) return true;
    if (this.unsaved()) {
      const reply = await ask(this.k, {
        title: say("{a}: changes are not saved", { a: say(v.title) }), text: "Do you want to save before closing?",
        choice: [v.saveFn && { id: "save", text: "Save", ja: true }, { id: "hose", text: "Close without saving", dangerous: true }, { id: "fortsatt", text: "Keep editing" }].filter(Boolean),
        standard: "fortsatt",
      });
      if (this.v !== v) return false;
      if (reply === "fortsatt") return false;
      if (reply === "save") { try { await v.saveFn(); } catch (e) { return false; } try { if (v.unsaved && v.unsaved()) return false; } catch (e) {   } }
    }
    this.trail = [{ id: v.id, y: this.scrolled() }, this.trail[0]];
    this.v = null;
    try { if (v.close) v.close(); } catch (e) { console.error("sg-hus-3d: panel", v.id, e); }
    if (this.el) { this.el.hidden = true; this.el.querySelector(".sgark-inre").replaceChildren(); this.k._card.classList.remove("sgmedark"); this.putAt(); if (this.k._laptop) this.k._laptop.sheetClosed(); }
    this.k._card.classList.remove("sgfokus");
    this.matHeight();
    if (!o.silent) focusBack(this.before, this.k._phoneView?.button, this.k._canvas);
    setTimeout(() => { if (this.v || this.pageY == null) return; if (this.placed === "ark") window.scrollTo(window.scrollX, this.pageY); this.pageY = null; }, 0);   // nothing took its place: the page is where it was before the panel
    return true;
  }
}
