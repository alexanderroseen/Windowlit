import { stilEl } from "../oversikt.js";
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
const LAGESARK = new Set(["koll", "utforska", "planera"]);
const IKON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h18v16H3V4m2 2v12h9V6H5z"/></svg>';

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
  .sgkoli>.sgark.sglagesark[data-bak]>.sgark-huv{position:static;width:auto;height:auto;overflow:visible;clip:auto;padding:6px 10px 2px}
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
  constructor(k) { this.k = k; this.pa = false; this.dold = false; this.tillfallig = false; }

  // sist i _bygg: lägesraden, Mina vanliga, arken och lagerchipen finns
  montera(rot) {
    const k = this.k, kort = k._kort;
    const st = stilEl(CSS); rot.appendChild(st);
    try { this.dold = localStorage.getItem(LS) === "1"; } catch (e) { /* privat läge */ }
    const kol = (this.kol = document.createElement("div")); kol.className = "sgkol"; kol.id = "sgkol";
    kol.innerHTML = `<div class="sgkolh"></div><div class="sgkoli" id="sgkoli" role="tabpanel"><div class="sgkolr"></div></div>`;
    this.huv = kol.firstElementChild; this.inre = kol.lastElementChild; this.rull = this.inre.firstElementChild;
    const b = (this.knapp = document.createElement("button"));
    b.type = "button"; b.className = "sgdolj"; b.dataset.sg = "dolj-panelen"; b.setAttribute("aria-controls", "sgkol");
    b.innerHTML = `${IKON}<span></span>`;
    b.addEventListener("click", () => this.vaxla());
    rot.querySelector(".hoger").appendChild(b);
    const mat = document.createElement("i"); mat.className = "sgmat"; mat.setAttribute("aria-hidden", "true"); rot.appendChild(mat);   // fönstrets höjd utan lyssnare på window
    this.lyssna = () => this.kolla();
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(this.lyssna); ro.observe(kort); ro.observe(mat);
      new ResizeObserver(() => this.lagerHojd()).observe(k._lagerChips.el);
    }
    new MutationObserver(this.lyssna).observe(kort, { attributes: true, attributeFilter: ["data-lage"] });   // profilen: lägesraden finns eller inte
    new MutationObserver(this.lyssna).observe(k, { attributes: true, attributeFilter: ["data-skarm"] });
    // panelen dold och något väljs i bilden i Planera: reglagen (.panel) är lånade av arket, så kolumnen visas så länge
    new MutationObserver(() => { if (this.pa && this.kol.contains(k._panel)) { if (k._panel.hidden) this.arkStangt(); else this.arkOppnat(); } }).observe(k._panel, { attributes: true, attributeFilter: ["hidden"] });
    // en flik vald i den tillfälligt visade kolumnen: den används, så den står kvar tills man döljer den (före lägesbytet, som stänger arket)
    k._lagesrad.lr.addEventListener("click", () => { if (this.tillfallig) { this.dold = this.tillfallig = false; this.visning(); } }, true);
    this.kolla();
  }

  vill() {
    const k = this.k, b = k._kort.clientWidth; if (!b) return this.pa;   // dold flik: behåll
    return b >= MIN_B && window.innerHeight >= MIN_H && "lage" in k._kort.dataset && (k.dataset.skarm !== "platta" || window.innerWidth > window.innerHeight);   // liggande platta: kolumn + "Dölj panelen"
  }

  kolla() {
    const ny = this.vill();
    if (ny !== this.pa) this.satt(ny);
    if (!this.pa) return;
    this.hojd();
    this.inre.setAttribute("aria-label", (this.k._lagesrad.lr.querySelector('[aria-selected="true"]>span') || {}).textContent || "");
  }

  // det som är kvar av fönstret under kortets överkant. Ligger kortet långt ner på en sida räknas bara HA:s sidhuvud bort
  hojd() {
    const kort = this.k._kort, s = document.scrollingElement, H = window.innerHeight;
    let topp = kort.getBoundingClientRect().top + (s ? s.scrollTop : 0);
    if (topp < 0 || topp > H * 0.35) topp = parseFloat(getComputedStyle(kort).getPropertyValue("--header-height")) || 56;
    const h = Math.max(MIN_H - 60, Math.floor(H - topp - 8)) + "px";
    if (kort.style.getPropertyValue("--sg-datorh") !== h) kort.style.setProperty("--sg-datorh", h);
  }
  lagerHojd() {
    const el = this.k._lagerChips.el, h = this.pa && !el.hidden ? el.offsetHeight + 8 : 0;
    this.k._kort.style.setProperty("--sg-lagh", h + "px");
  }

  satt(pa) {
    const k = this.k, kort = k._kort, L = k._lagesrad, ark = k._ark.el, lager = k._lagerChips.el, ram = k._ram_el, fnk = k._inst.knapp;
    const fokus = k.shadowRoot.activeElement, ver = kort.querySelector(".verny");
    this.pa = pa; kort.classList.toggle("sgdator", pa);
    if (pa) {
      const efter = [...kort.children].slice([...kort.children].indexOf(ram) + 1).filter((e) => ![L.lr, ark, lager].includes(e) && !e.classList.contains("sgkvitto") && e !== ver);
      this.rull.append(...efter); this.huv.append(L.lr, fnk); this.inre.append(ark); ram.append(lager); ram.after(this.kol); if (ver) ram.before(ver);
    } else {
      ram.after(L.lr, L.verk, lager, ...[...this.rull.children].filter((e) => e !== L.verk));
      k._chipsEl.after(k._vanliga.el, ark);
      k.shadowRoot.querySelector(".hoger").prepend(fnk); this.kol.remove();
      const ov = k.shadowRoot.querySelector(".oversikt"); if (ver && ov) ov.before(ver);
    }
    // det som lägets ark och Inställningar har lånat lämnas tillbaka till den nya platsen, inte till en kolumn som är borttagen
    const fran = pa ? kort : this.rull, till = pa ? this.rull : kort;
    for (const a of [...Object.values(k._lagesArk), k._inst]) for (const l of a.lan) if (l.foralder === fran) l.foralder = till;
    for (const t of L.lr.querySelectorAll("[role=tab]")) if (pa) t.setAttribute("aria-controls", "sgkoli"); else t.removeAttribute("aria-controls");
    this.ordna(); k._ark.placera(); k._ark.huvud(); if (k._ark.v) k._ark.ritaFlikar(); this.visning(); this.lagerHojd(); L.begransa();
    if (fokus && fokus !== k.shadowRoot.activeElement && fokus.isConnected) fokus.focus({ preventScroll: true });
  }
  // Styr i kolumnen: Hela huset och favoriterna före rummen (fn/ordning.js frågar också)
  ordna() { const v = this.k._vanliga.el, r = this.k._chipsEl; if (this.pa && v.nextElementSibling !== r) r.before(v); }

  lagesark(v) { return this.pa && !!v && LAGESARK.has(v.id); }

  // ---------- Dölj panelen ----------
  get syns() { return !this.dold || this.tillfallig; }
  vaxla() {
    this.dold = this.syns; this.tillfallig = false;
    try { localStorage.setItem(LS, this.dold ? "1" : "0"); } catch (e) { /* privat läge */ }
    this.visning();
  }
  arkOppnat() { if (this.dold) { this.tillfallig = true; this.visning(); } }
  arkStangt() { if (this.tillfallig) { this.tillfallig = false; this.visning(); } }
  visning() {
    const s = this.syns;
    this.k._kort.classList.toggle("sgutankol", this.pa && !s);
    this.knapp.setAttribute("aria-expanded", String(s));
    this.knapp.lastElementChild.textContent = s ? "Dölj panelen" : "Visa panelen";
  }
}
