import { styleEl } from "../oversikt.js";
// LV-1 Laptoplayouten (BESTALLNING-LV1.md; DESIGN-U6 §2 "Platta och dator"; REGISTER LV-1, U6c-1).
// NAV N6 (DESIGN-NAV §2f, REGISTER NAV-7): när KORTET är minst 900 px brett (inte fönstret: HA:s sidomeny tar plats) ligger bilden till vänster
// i full synlig höjd och en fast kolumn på 380–420 px (40 % av kortet) till höger: lägesraden + kugghjulet överst, lägets hela innehåll under. Bara kolumnen rullar.
// - Samma element och samma panel (fn/panel.js) som annars: de flyttas in i kolumnen när kortet blir brett och tillbaka när det blir smalt.
// - Styr: Hela huset och Mina vanliga, sedan rummen (alla, inget "Fler rum"), sedan God natt. Ett ark (rum, Hela huset, snabbmeny)
//   tar kolumnens plats och har ← tillbaka. Lägenas ark (Koll, Utforska, Planera) har ingen egen rubrikrad: fliken är rubriken.
// - "Visas: …" ligger i bildens nederkant; det andra som ligger där lyfts med --sg-lagh så att inget täcks.
// - "Dölj panelen" ger bilden hela bredden (sparas i webbläsaren). Öppnas ett ark ändå (tryck på ett rum i bilden) visas kolumnen så länge.
// Lagerpanelen (fn/lager.js) och Flyttläget (Planera → Flytta) använder samma ark och hamnar därför i kolumnen; ⚙ är en dialog över kortet.
// N6: gränsen sänkt från kort ≥ 1000 px och fönster > 1024 till kort ≥ 900 px, så att en liggande surfplatta och en laptop med smal
// webbläsare också får kolumnen. Fönstret måste vara minst 420 px högt (en liggande telefon får inte kolumnen).
// Gäller inte telefon, väggplattan (data-skarm=platta), barnvakt och barn (ingen lägesrad).
const MIN_B = 900, MIN_H = 420, LS = "sg_panel_dold";
const STATUS_SHEET = new Set(["koll", "utforska", "planera"]);
const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h18v16H3V4m2 2v12h9V6H5z"/></svg>';

const D = ".kort.sgdator";
const CSS = `
  .sgdolj{display:none}
  .sgmat{position:fixed;left:0;top:0;width:0;height:100vh;visibility:hidden;pointer-events:none}
  ${D}{display:grid;grid-template-columns:minmax(0,1fr) clamp(380px,40%,420px);grid-template-rows:auto auto minmax(0,1fr);height:var(--sg-datorh,80vh);box-sizing:border-box}
  ${D}.sgutankol{grid-template-columns:minmax(0,1fr)}
  ${D}>.sglarm{grid-column:1/-1;grid-row:1}
  ${D}>.verny{grid-column:1/-1;grid-row:2}   /* "Det finns en ny version" syns även med ett ark öppet eller panelen dold */
  ${D}>.ram{grid-column:1;grid-row:3;aspect-ratio:auto!important;height:100%!important;min-height:0;max-height:none!important}
  ${D}>.sgkol{grid-column:2;grid-row:3;display:flex;flex-direction:column;min-height:0;min-width:0;border-left:1px solid var(--sg-linje);background:var(--sg-bakgrund)}
  ${D}.sgutankol>.sgkol{display:none}
  .sgkolh{flex:0 0 auto;display:flex;align-items:stretch;border-bottom:1px solid var(--sg-linje)}
  .sgkolh .sglr{flex:1 1 auto;min-width:0;gap:0;padding:6px 0 0 6px;border-bottom:0;background:none}
  .sgkolh .sglr button{padding:4px 8px}
  .sgkolh .fnk{flex:0 0 44px;margin:6px 6px 0 2px;background:none;border-color:transparent}
  .sgkolh .fnk[aria-expanded="true"]{background:var(--sg-aktiv)}
  .sgkoli{flex:1 1 auto;min-height:0;display:flex;flex-direction:column}
  .sgkolr{flex:1 1 auto;min-height:0;overflow:auto;overscroll-behavior:contain}
  ${D}.sgmedark .sgkolr{display:none}
  .sgkoli>.sgark{flex:1 1 auto;min-height:0;border-top:0}
  .sgkoli>.sgark[hidden]{display:none}
  /* samma regler som för kortets egna barn (fn/lagesrad.js, fn/vanliga.js), när de står i kolumnen */
  ${D}:not([data-lage=styr]) .sgkolr>.chips.rum{display:none}
  ${D}:not([data-lage=utforska]) .sgkolr>:is(.chips.lager,.chips.platser,.entlista){display:none!important}
  ${D}[data-lage=styr] .sgkolr>.sgvan{display:flex;flex-wrap:wrap;gap:6px;padding:10px 10px 4px}
  .sgkolr>:is(.verktyg,.tips){display:none}
  /* lägets ark: fliken ovanför är rubriken. Rubriken finns kvar för skärmläsare och fokus */
  .sgkoli>.sgark.sglagesark>.sgark-huv{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);padding:0}
  .sgkoli>.sgark.sglagesark>.sgark-huv button{display:none}
  .sgkoli>.sgark.sglagesark[data-bak]>.sgark-huv{position:static;width:auto;height:auto;overflow:visible;clip:auto;padding:6px 10px 8px;margin-bottom:6px}
  .sgkoli>.sgark.sglagesark[data-bak]>.sgark-huv button.sgark-tbk{display:inline-flex;align-items:center;min-height:44px;min-width:44px}
  .sgkoli>.sgark>.sgark-flikar{gap:0;margin:4px 6px 8px}
  /* U6c-1/N6: högst fem flikar per rad på 380–420 px, och raderna fylls: fyra flikar = en rad, nio (Planera) = 5 + 4 */
  .sgkoli>.sgark>.sgark-flikar [role=tab]{flex:1 0 20%;min-width:44px;box-sizing:border-box;padding:0 4px}
  ${D} .sgdolj{display:inline-flex;align-items:center;gap:8px;border-radius:var(--sg-r-stor);background:var(--sg-yta);border:1px solid var(--sg-kant-yta)}
  .sgdolj svg{width:20px;height:20px;fill:currentColor}
  ${D}>.ram>.sglager{position:absolute;left:10px;right:10px;bottom:10px;z-index:1;padding:0;background:none;pointer-events:none}
  ${D}>.ram>.sglager>*{pointer-events:auto}
  ${D}>.ram>.sglager .lbl{padding:4px 10px;border-radius:var(--sg-r);background:var(--sg-yta);color:var(--sg-text)}
  ${D}>.ram>:is(.panel,.tidmarke,.angra,.inrbar,.prestanda,.gatips){bottom:calc(10px + var(--sg-lagh,0px))}
  ${D}>.ram>:is(.angra,.tidmarke):not([hidden])~.inrbar{bottom:calc(68px + var(--sg-lagh,0px))}   /* som i fn/inred.js */
  ${D}>.ram>.panel{max-height:calc(100% - var(--topph,54px) - 22px - var(--sg-lagh,0px))}
`;

export class Laptop {
  constructor(k) { this.k = k; this.turnedOn = false; this.hidden = false; this.temporary = false; }

  // sist i _bygg: lägesraden, Mina vanliga, arken och lagerchipen finns
  mount(rotation) {
    const k = this.k, card = k._card;
    const st = styleEl(CSS); rotation.appendChild(st);
    try { this.hidden = localStorage.getItem(LS) === "1"; } catch (e) { /* privat läge */ }
    const column = (this.column = document.createElement("div")); column.className = "sgkol"; column.id = "sgkol";
    column.innerHTML = `<div class="sgkolh"></div><div class="sgkoli" id="sgkoli" role="tabpanel"><div class="sgkolr"></div></div>`;
    this.hood = column.firstElementChild; this.inner = column.lastElementChild; this.rollSofa = this.inner.firstElementChild;
    const b = (this.button = document.createElement("button"));
    b.type = "button"; b.className = "sgdolj"; b.dataset.sg = "dolj-panelen"; b.setAttribute("aria-controls", "sgkol");
    b.innerHTML = `${ICON}<span></span>`;
    b.addEventListener("click", () => this.toggle());
    rotation.querySelector(".hoger").appendChild(b);
    const mat = document.createElement("i"); mat.className = "sgmat"; mat.setAttribute("aria-hidden", "true"); rotation.appendChild(mat);   // fönstrets höjd utan lyssnare på window
    this.listen = () => this.inspect();
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(this.listen); ro.observe(card); ro.observe(mat);
      new ResizeObserver(() => this.layerHeight()).observe(k._layerChips.el);
    }
    new MutationObserver(this.listen).observe(card, { attributes: true, attributeFilter: ["data-lage"] });   // profilen: lägesraden finns eller inte
    new MutationObserver(this.listen).observe(k, { attributes: true, attributeFilter: ["data-skarm"] });
    // panelen dold och något väljs i bilden i Planera: reglagen (.panel) är lånade av arket, så kolumnen visas så länge
    new MutationObserver(() => { if (this.turnedOn && this.column.contains(k._panel)) { if (k._panel.hidden) this.sheetClosed(); else this.sheetOpened(); } }).observe(k._panel, { attributes: true, attributeFilter: ["hidden"] });
    // en flik vald i den tillfälligt visade kolumnen: den används, så den står kvar tills man döljer den (före lägesbytet, som stänger arket)
    k._statusRow.lr.addEventListener("click", () => { if (this.temporary) { this.hidden = this.temporary = false; this.displayMode(); } }, true);
    this.inspect();
  }

  want() {
    const k = this.k, b = k._card.clientWidth; if (!b) return this.turnedOn;   // dold flik: behåll
    return b >= MIN_B && window.innerHeight >= MIN_H && k._card.hasAttribute("data-lage") && (k.dataset.skarm !== "tile" || window.innerWidth > window.innerHeight);   // liggande platta: kolumn + "Dölj panelen"
  }

  inspect() {
    const fresh = this.want();
    if (fresh !== this.turnedOn) this.assign(fresh);
    if (!this.turnedOn) return;
    this.height();
    this.inner.setAttribute("aria-label", (this.k._statusRow.lr.querySelector('[aria-selected="true"]>span') || {}).textContent || "");
  }

  // det som är kvar av fönstret under kortets överkant. Ligger kortet långt ner på en sida räknas bara HA:s sidhuvud bort
  height() {
    const card = this.k._card, s = document.scrollingElement, H = window.innerHeight;
    let peak = card.getBoundingClientRect().top + (s ? s.scrollTop : 0);
    if (peak < 0 || peak > H * 0.35) peak = parseFloat(getComputedStyle(card).getPropertyValue("--header-height")) || 56;
    const h = Math.max(MIN_H - 60, Math.floor(H - peak - 8)) + "px";
    if (card.style.getPropertyValue("--sg-datorh") !== h) card.style.setProperty("--sg-datorh", h);
  }
  layerHeight() {
    const el = this.k._layerChips.el, h = this.turnedOn && !el.hidden ? el.offsetHeight + 8 : 0;
    this.k._card.style.setProperty("--sg-lagh", h + "px");
  }

  assign(turnedOn) {
    const k = this.k, card = k._card, L = k._statusRow, sheet = k._sheet.el, layer = k._layerChips.el, frame = k._frame_el, fnk = k._setting.button;
    const focus = k.shadowRoot.activeElement, ver = card.querySelector(".verny");
    this.turnedOn = turnedOn; card.classList.toggle("sgdator", turnedOn);
    if (turnedOn) {
      const after = [...card.children].slice([...card.children].indexOf(frame) + 1).filter((e) => ![L.lr, sheet, layer].includes(e) && !e.classList.contains("sgkvitto") && e !== ver);
      this.rollSofa.append(...after); this.hood.append(L.lr, fnk); this.inner.append(sheet); frame.append(layer); frame.after(this.column); if (ver) frame.before(ver);
    } else {
      frame.after(L.lr, L.building, layer, ...[...this.rollSofa.children].filter((e) => e !== L.building));
      k._chipsEl.after(k._common.el, sheet);
      k.shadowRoot.querySelector(".hoger").prepend(fnk); this.column.remove();
      const ov = k.shadowRoot.querySelector(".oversikt"); if (ver && ov) ov.before(ver);
    }
    // det som lägets ark och Inställningar har lånat lämnas tillbaka till den nya platsen, inte till en kolumn som är borttagen
    const from = turnedOn ? card : this.rollSofa, to = turnedOn ? this.rollSofa : card;
    for (const a of [...Object.values(k._modesSheet), k._setting]) for (const l of a.lan) if (l.parentEl === from) l.parentEl = to;
    for (const t of L.lr.querySelectorAll("[role=tab]")) if (turnedOn) t.setAttribute("aria-controls", "sgkoli"); else t.removeAttribute("aria-controls");
    this.arrange(); k._sheet.putAt(); k._sheet.main(); if (k._sheet.v) k._sheet.drawTabs(); this.displayMode(); this.layerHeight(); L.limit();
    if (focus && focus !== k.shadowRoot.activeElement && focus.isConnected) focus.focus({ preventScroll: true });
  }
  // Styr i kolumnen: Hela huset och favoriterna före rummen (fn/ordning.js frågar också)
  arrange() { const v = this.k._common.el, r = this.k._chipsEl; if (this.turnedOn && v.nextElementSibling !== r) r.before(v); }

  statusSheet(v) { return this.turnedOn && !!v && STATUS_SHEET.has(v.id); }

  // ---------- Dölj panelen ----------
  get isVisible() { return !this.hidden || this.temporary; }
  toggle() {
    this.hidden = this.isVisible; this.temporary = false;
    try { localStorage.setItem(LS, this.hidden ? "1" : "0"); } catch (e) { /* privat läge */ }
    this.displayMode();
  }
  sheetOpened() { if (this.hidden) { this.temporary = true; this.displayMode(); } }
  sheetClosed() { if (this.temporary) { this.temporary = false; this.displayMode(); } }
  displayMode() {
    const s = this.isVisible;
    this.k._card.classList.toggle("sgutankol", this.turnedOn && !s);
    this.button.setAttribute("aria-expanded", String(s));
    this.button.lastElementChild.textContent = s ? "Dölj panelen" : "Visa panelen";
  }
}
