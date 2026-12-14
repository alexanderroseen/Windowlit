import { ikon } from "./ikoner.js";
import { t as tr } from "./sprak.js";   // HX-3b   // PR3-14: ✕ som ikon
import { stilEl } from "../oversikt.js";
import { ritaLista, listaHuvud, monteraLista } from "./verktygslista.js";   // UX-PRO-3c: lista: true = verktygslista (Planera, Utforska)
// U6d: lägenas ark (DESIGN-U6 §2 och §5; REGISTER UD-DV6, UD-DF2, UD-DF3, UG-V1, GU6-A6, U6c-5).
// LageArk är mönstret från U6c Planera, gemensamt för Koll, Utforska och Planera (fn/planeraark.js): när läget väljs öppnas arket
// (fn/panel.js) och verktygens befintliga element (översiktsrader, chipraderna, knappar) lånas in medan fliken visas och lämnas
// tillbaka till sin plats när fliken byts eller arket stängs – modulerna skrivs inte om, och inget dubbleras.
// - ✕ eller Esc (utan aktivt verktyg) stänger arket och går tillbaka till Styr. Esc med ett aktivt verktyg avslutar verktyget.
// - "Inget att visa här just nu" räknas om när något i arket visas eller döljs (U6c-5), inte bara när fliken ritas.
// - Koll: överblickens "just nu"-rader i två grupper med h3 (DV6). Utforska: flikar Hitta · Visa i bilden · Gå runt · Tidsresa ·
//   Årstid och sol (· Mer). Växter och Zigbee-enheter ligger i Visa i bilden (DV3: ur raden under lägesraden).
// - Lagerchip (§2 regel 5): det som visas i bilden (Visa i bilden, Växter, Zigbee-enheter, lage.lagerLagg) står som chip med ✕
//   under lägesraden i alla lägen, så att man ser vad som är på och kan slå av det utan att leta.
export const UTFORSKA = ["ga", "tid", "foto", "arstid", "sol"];   // NAV N3: hitta = Sök i bilden (fn/sok.js), foto hit från Planera   // samma som fn/lagesrad.js: de raderna hör till Utforska

export const INSTALLNING = ["bildlage"];   // U6e: raden visas i Inställningar → Utseende (fn/installningar.js), inte i något läge

const CSS = `
  .kort.sglan>:is(.oversikt,.chips.lager,.chips.platser,.entlista),.kort.sglan .sgverk{display:none!important}
  .sglan-inre{display:flex;flex-direction:column;gap:10px;padding-top:4px}
  .sglan-inre>.ovrad,.sglan-inre>section>.ovrad{margin:0!important;flex-wrap:wrap}
  .sglan-inre .ovvik{display:none!important}
  .sglan-inre>section{display:flex;flex-direction:column;gap:8px}
  .sglan-inre>section[hidden]{display:none}
  .sglan-inre h3{margin:4px 0 0;font-size:var(--sg-fs);color:var(--sg-text-2)}
  .sglan-inre>.chips{padding:0;margin:0;flex-wrap:wrap!important;overflow-x:visible!important;-webkit-mask-image:none!important;mask-image:none!important;background:none}
  .sglan-inre>.chips .lbl{display:none!important}
  .sglan-inre>.entlista{margin:0}
  .sglan-knappar{display:flex;flex-wrap:wrap;gap:6px}
  .sglan-tom,.sglan-m{margin:0;color:var(--sg-text-2)}
  .sglan-tom[hidden]{display:none}
  .sglan-kort{display:flex;align-items:center;gap:12px;padding:12px;border:1px solid var(--sg-kant-yta);border-radius:var(--sg-r);background:var(--sg-yta)}
  .sglan-kort svg{flex:none;width:40px;height:40px;fill:none;stroke:var(--sg-aktiv);stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
  .sglan-kort{color:var(--sg-text)}.sglan-kort~.ovrad>svg:first-child{display:none}
  .sgkoll-tomt{margin:0;color:var(--sg-text-2)}
  .sgkoll-tomt[hidden]{display:none}
  .sgkoll-tomt b{color:var(--sg-text)}
  .sgkoll-saknas .sgkoll-tomt{margin:0 0 8px}
  .sgkoll-anp summary,.sgkoll-saknas summary{min-height:44px;display:flex;align-items:center;cursor:pointer;color:var(--sg-text)}
  .sgkoll-anpl{list-style:none;margin:0 0 8px;padding:0;display:flex;flex-direction:column;gap:6px}
  .sgkoll-anpl li{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
  .sgkoll-anpl li span{flex:1 1 8em}
  .sgkoll-anpl .chip,.sgkoll-anp>.chip{min-height:44px;min-width:44px}
  /* U6c-2: Tänk om hör till Inred, Mät till Mät (samma rad lånas av den flik som visas) */
  .sglan-inre[data-flik=mat] .ovrad[data-fn=planera] [data-act=utkast],
  .sglan-inre[data-flik=inred] .ovrad[data-fn=planera] [data-act=mat]{display:none}
  .sglager{display:flex;flex-wrap:wrap;gap:6px;padding:6px 10px 0;background:var(--sg-bakgrund)}
  .sglager[hidden]{display:none}
  .sglager .lbl{align-self:center;color:var(--sg-text-2);font-size:var(--sg-fs-s)}
  .sglager .chip{display:inline-flex;align-items:center;gap:8px;background:var(--sg-aktiv);color:var(--sg-aktiv-text);border-color:var(--sg-aktiv)}
  .sglager .x{font-weight:700}
  .chip>.x{--sg-ikon-storlek:16px;display:inline-flex;margin-inline-start:4px}
`;

export class LageArk {
  // lage: lägets id (= arkets id), titel: arkets rubrik (h2)
  constructor(k, lage, titel) { this.k = k; this.lage = lage; this.titel = titel; this.lan = []; this.flik = null; this.oppen = false; this.stanger = false; this.inre = null; this.vill = false; }

  // ---------- att fylla i av varje läge ----------
  kan() { return !!(this.k._lagesrad && this.k._lagesrad.aktiv); }   // får läget öppna sitt ark: bara med lägesraden (inte barnvakt/barn); Planera även admin
  flikar() { return [{ id: this.lage, namn: this.titel }]; }
  fyll(inre, flik) {}           // lånar in flikens element i inre
  uppdatera(d) {}               // Ändrar-raden, fokusram

  montera(rot) {
    if (!rot._sgLanCss) { rot._sgLanCss = true; const st = stilEl(CSS); rot.appendChild(st); }
    if (this.lista) monteraLista(rot);
    this.k.addEventListener("sg-lage", (e) => this.lageAndrat(e.detail));
    // ett verktyg som stängs med sin egen knapp skickar ingen sg-lage: knapparnas aria-pressed säger det. hidden: U6c-5.
    let vantar = false, nya = [], flk = false;
    new MutationObserver((poster) => {
      if (!this.oppen) { if (this.vill) this.lageAndrat({ lage: this.k._lage.lage }); return; }   // LM-13: läget valdes innan verktygen laddats
      let rakna = false;
      for (const p of poster) {
        if (p.type === "childList") { for (const n of p.addedNodes) if (n.classList && n.classList.contains("ovrad")) nya.push(n); }
        else if (p.attributeName === "hidden" && p.target.matches(".plk,.natk,.vxk,.zbk,.chips")) flk = rakna = true;   // LM-13: en knapp som ger en flik kom fram sent
        // hidden räknas bara inne i fliken (inte arkets huvud, som uppdatera() själv ändrar – annars en slinga); tom() rör bara section/p
        else if (p.attributeName !== "hidden" || (this.inre && this.inre.contains(p.target) && p.target.tagName !== "SECTION" && p.target !== this.inre.firstElementChild)) rakna = true;
      }
      if (!rakna && !nya.length) return;
      if (vantar) return;
      vantar = true;
      queueMicrotask(() => {
        vantar = false; const n = nya, f = flk; nya = []; flk = false;
        if (!this.oppen || !this.mitt()) return;
        // en funktion slogs på medan arket är öppet: dess rad står kvar i överblicken (inte lånad) → flikarna och fliken ritas om.
        // Rader som arket själv lämnar tillbaka och lånar igen räknas inte (de är lånade igen när det här körs).
        if (n.some((r) => r.isConnected && !this.lan.some((l) => l.el === r) && this.horHit(r)) ||
          f && this.flikar().some((x) => !this.k._ark.v.flikar.some((y) => y.id === x.id))) { this.omrita(); return; }
        this.tom(); this.uppdatera({ verktyg: this.verktyg() });
      });
    }).observe(rot, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-pressed", "open", "hidden"] });   // open: Husritarens dialog
  }

  horHit(r) { return false; }   // hör en översiktsrad till det här läget (för omrita)
  omrita() {
    const P = this.k._ark; if (!this.mitt()) return;
    const iInre = !!this.inre && this.inre.contains(this.k.shadowRoot.activeElement);
    this.aterstall();
    const fl = this.flikar(); if (!fl.length) { P.stang({ tyst: true }); return; }
    // LM-13: öppnat under laddningen och ingen flik vald än: första fliken, som annars (inte om man redan börjat använda innehållet)
    const orord = performance.now() < this.autoTill && !this.verktyg().length && !iInre;
    P.v.flikar = fl; if (orord || !fl.some((f) => f.id === P.v.flik)) P.v.flik = fl[0].id;
    this.flik = P.v.flik;   // samma flik: inget verktyg stängs av omritningen
    P.ritaFlikar(); P.ritaInre(); this.fokusKvar();
  }

  mitt() { const v = this.k._ark && this.k._ark.v; return !!v && v.id === this.lage; }
  rad(id) { return this.k.shadowRoot.querySelector(`.ovrad[data-fn="${id}"]`); }
  verktyg() { return this.k._lage.aktiva().map((v) => v.id); }

  lageAndrat(d) {
    const k = this.k;
    this.vill = d.lage === this.lage && !this.oppen && !this.stanger && !(this.kan() && this.flikar().length);   // öppnas när det finns något att visa
    if (d.lage === this.lage && this.kan() && !this.oppen && !this.stanger) this.oppna();
    else if (d.lage !== this.lage && this.oppen && this.mitt()) k._ark.stang({ tyst: true });
    if (this.oppen) this.uppdatera(d);
  }

  oppna() {
    const k = this.k, P = k._ark, fl = this.flikar();
    if (!fl.length || !P) return;
    const flik = fl.some((f) => f.id === this.flik) ? this.flik : fl[0].id;
    this.autoTill = flik === this.flik ? 0 : performance.now() + 8000;
    this.oppen = true; this.flik = null;
    k._kort.classList.add("sglan");
    P.oppna({ id: this.lage, titel: this.titel, flikar: fl, flik, lista: !!this.lista, rita: (el, f) => this.rita(el, f), stang: () => this.stangd() })
      .then((ok) => {
        if (ok && this.oppen) k._kort.classList.add("sglan");   // LV-1: det förra lägets stangd() tog bort klassen när man gick direkt mellan två lägen
        if (!ok) { this.oppen = false; this.flik = flik; k._kort.classList.remove("sglan"); }
        else if (k._lage.lage !== this.lage) P.stang({ tyst: true });   // granskning U6c #7: läget bytte under tiden
      }, (e) => console.error("sg-hus-3d:", this.titel, e));
  }

  rita(el, flik) {
    const forra = this.flik, k = this.k;
    if (forra && forra !== flik) this.autoTill = 0;   // fliken valdes av användaren
    this.aterstall();
    this.flik = flik;
    const inre = (this.inre = document.createElement("div")); inre.className = "sglan-inre"; inre.dataset.flik = flik;
    const tom = document.createElement("p"); tom.className = "sglan-tom"; tom.textContent = tr(k._hass, "Inget att visa i {a} just nu.", { a: tr(k._hass, this.titel) }); tom.hidden = true;
    el.replaceChildren(inre);
    if (!el._sgEsc) {   // Esc med ett aktivt verktyg avslutar verktyget, inte arket (ett lyssnare per ark, oavsett läge)
      el._sgEsc = true;
      el.addEventListener("keydown", (e) => {
        if (e.key !== "Escape" || e.defaultPrevented || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
        const v = k._ark.v, a = v && k._lagesArk && k._lagesArk[v.id]; if (!a) return;   // granskning U6c #3: arket kan visa något annat
        if (a.verktyg().length) { e.preventDefault(); k._lage.stangAlla().then(() => a.fokusKvar()); }
        else if (a.lista && v.tillbaka) { e.preventDefault(); e.stopPropagation(); v.tillbaka(); }   // UX-PRO-3c: i ett verktyg upp en nivå
      });
    }
    if (this.lista && flik === "lista") ritaLista(k._ark, k._hass, this.flikar().filter((f) => f.id !== "lista"), inre, "Verktyg i " + this.titel);
    else this.fyll(inre, flik);
    if (this.lista) listaHuvud(k._ark, k._hass, flik, this.titel);
    inre.prepend(tom);
    this.tom();
    // fliken byts: verktygen i den förra stängs (ett i taget, osparat frågar). "Fortsätt ändra" → tillbaka till den förra fliken.
    if (this.tillbaka) { this.tillbaka = false; return; }   // granskning U6c #1: tillbaka efter "Fortsätt ändra" frågar inte igen
    if (forra && forra !== flik && this.verktyg().length) {
      k._lage.stangAlla().then((ok) => {
        if (ok === false && this.mitt()) { this.tillbaka = true; k._ark.valjFlik(forra, true); }
        else this.fokusKvar();
      });
    }
  }

  // en rad lånas in med sin hopfällda del synlig (knappen "Namn ▸" behövs inte i arket: raden står redan i sin flik)
  lanaRad(r, mal) {
    this.lana(r, mal);
    for (const v of r.querySelectorAll("[data-vikt]")) if (v.hidden) this.lana(v, null, true);
  }
  // ett element lånas in i arket (mal = null: bara synligt medan det är lånat)
  lana(el, mal, visa) {
    this.lan.push({ el, foralder: el.parentNode, nasta: el.nextSibling, dold: el.hidden, flyttad: !!mal });
    if (mal) mal.appendChild(el);
    if (visa) el.hidden = false;
  }
  aterstall() {
    for (const l of this.lan.reverse()) {
      if (l.el._bort) { l.el.remove(); continue; }   // NAV N1: borttagen av sin modul (stoppad eller omstartad med ny rad) – kommer inte tillbaka; en återanvänd rad har _bort = false   // funktionen startade om medan raden var lånad och har en ny rad: den gamla får inte komma tillbaka och ta emot trycken
      if (l.flyttad && l.foralder) l.foralder.insertBefore(l.el, l.nasta && l.nasta.parentNode === l.foralder ? l.nasta : null);
      if (l.el !== this.k._panel) l.el.hidden = l.dold;
    }
    this.lan = [];
    const ov = this.k.shadowRoot.querySelector(".oversikt"); if (ov && ov.children.length && ov.hidden) ov.hidden = false;   // _ovTaBort medan raderna var lånade
  }

  // U6c-5: syns något i fliken? Grupper (section) utan synliga rader döljs med sin rubrik.
  tom() {
    const inre = this.inre; if (!inre || !inre.isConnected) return;
    const syns = (c) => !c.hidden && getComputedStyle(c).display !== "none";
    for (const s of inre.querySelectorAll(":scope>section")) { if (s === this.k._panel) continue;   // NAV-N4d: panelens hidden ägs av kortet (_visa*/_stangPanel) – annars kom en stängd panel tillbaka
      const d = ![...s.children].some((c) => c.tagName !== "H3" && syns(c)); if (s.hidden !== d) s.hidden = d; }
    const p = inre.querySelector(":scope>.sglan-tom"), ingen = ![...inre.children].some((c) => c !== p && (syns(c) || c === this.k._panel && !c.hidden));
    if (p && p.hidden !== !ingen) p.hidden = !ingen;
  }

  // Arket har stängts (✕, Esc, ett annat ark eller lägesbyte): ett annat ark ersätter lägets ark bara utanför läget (rummets ark
  // i Styr), så att läget alltid lämnas helt här är avsiktligt (granskning U6c #4).
  stangd() {
    const k = this.k;
    this.aterstall(); this.oppen = false; this.inre = null;
    k._kort.classList.remove("sglan");
    if (k._lage.lage !== this.lage) return;
    this.stanger = true;
    k._lage.byt("styr").then((ok) => { this.stanger = false; if (ok === false) this.oppna(); },
      (e) => { this.stanger = false; console.error("sg-hus-3d:", this.titel, "stängs", e); });
  }

  fokusKvar() {   // granskning U6c #5 (WCAG 2.4.3): fokus låg i något som dolts → aktiva fliken
    const P = this.k._ark, a = this.k.shadowRoot.activeElement;
    if (!this.mitt() || (a && a.offsetParent)) return;
    const t = P.el.querySelector('[role=tab][aria-selected="true"]') || P.el.querySelector("h2"); if (t) t.focus({ preventScroll: true });
  }
}

// ---------- Koll ----------
const KOLL = [
  { id: "hemma", namn: "Läget hemma", rader: ["alltOk", "hemma", "buss", "kameror", "robotar"] },
  { id: "ute", namn: "Ute, inne och ström", rader: ["vader", "klimat", "energi"] },
];
const INTE_KOLL = new Set(["godnatt", "barnvakt"]);

export class KollArk extends LageArk {
  constructor(k) { super(k, "koll", "Koll"); }
  // NAV N1 (REGISTER NAV-1): Koll är aldrig tom – korten huset kan visa står alltid här, med ett tomläge när HA saknar data,
  // och "Anpassa Koll" (ordning, dölj) sparas per skärm. Inga brytare i ⚙ styr längre vad Koll visar.
  flikar() { return [{ id: "koll", namn: "Koll" }]; }
  horHit(r) { return !!r.parentNode && r.parentNode.classList.contains("oversikt") && !INTE_KOLL.has(r.dataset.fn); }
  rader() { return [...this.k.shadowRoot.querySelectorAll(".oversikt>.ovrad")].filter((r) => !INTE_KOLL.has(r.dataset.fn)); }
  lib() { return this.k._fnLib || {}; }
  // korten Koll känner till och som finns här (profil, admin, huset); vader är ett lager men har sitt kort här
  kort_() { const F = this.k._fn; return KOLL.flatMap((g) => g.rader).filter((id) => F && F.finns(id)); }
  namn(id) { const f = (this.lib().FUNKTIONER || []).find((x) => x.id === id); return f ? f.namn : id; }
  fyll(inre) {
    const F = this.k._fn, vy = F.vy().koll, dolda = new Set(vy.dolda), ord = (id) => { const i = vy.ordning.indexOf(id); return i < 0 ? 50 : i; };
    // NP-5n: är den som tittar inte hemma står Hemma först ("är någon där?"), annars Är allt OK
    const h = this.k._hassLive, uid = h && h.user && h.user.id, jag = uid && Object.values(h.states || {}).find((s) => s.entity_id && s.entity_id.startsWith("person.") && s.attributes.user_id === uid);
    const borta = !!jag && !["home", "unknown", "unavailable"].includes(jag.state);
    const rader = this.rader(), kanda = new Set(KOLL.flatMap((g) => g.rader)), finns = new Set(this.kort_());
    KOLL.map((g) => (borta && g.id === "hemma" ? { ...g, rader: ["hemma", ...g.rader.filter((r) => r !== "hemma")] } : g)).forEach((g, i) => {
      const s = document.createElement("section"), h3 = document.createElement("h3");
      h3.id = "sgkoll-" + g.id; h3.textContent = g.namn; s.setAttribute("aria-labelledby", h3.id); s.appendChild(h3);
      const pos = (id) => (vy.ordning.length ? ord(id) : 0) * 100 + (g.rader.indexOf(id) + 1 || 99);
      // okända rader (nya moduler, felraden) hamnar i första gruppen, så att inget försvinner
      const ids = [...new Set([...g.rader.filter((id) => finns.has(id)), ...rader.filter((r) => (i === 0 && !kanda.has(r.dataset.fn)) || g.rader.includes(r.dataset.fn)).map((r) => r.dataset.fn)])]
        .filter((id) => !dolda.has(id)).sort((a, b) => pos(a) - pos(b));
      for (const id of ids) {
        const r = rader.find((x) => x.dataset.fn === id);
        if (r) this.lanaRad(r, s);
        if (finns.has(id)) s.appendChild(this.tomlage(id));
      }
      inre.appendChild(s);
    });
    // NAV-G16: kort utan data samlas hopfällda sist ("Saknas i HA (n)") i stället för tomlägen i rad; fel stannar på sin plats
    const sak = document.createElement("details"); sak.className = "sgkoll-saknas"; sak.open = !!this.sakOppen; sak.hidden = true;
    sak.addEventListener("toggle", () => { this.sakOppen = sak.open; });
    sak.appendChild(document.createElement("summary"));
    for (const p of inre.querySelectorAll(".sgkoll-tomt:not([data-kvar])")) sak.appendChild(p);
    inre.append(sak, this.anpassa(finns));
  }
  // tomläget för ett kort: syns bara när kortets rad inte syns (tom() räknar om)
  tomlage(id) {
    const F = this.k._fn, p = document.createElement("p"); p.className = "sgkoll-tomt"; p.dataset.for = id;
    const t = this.lib().KOLL_TOMT || {}, fel = F.fel.has(id), lager = (this.lib().FUNKTIONER || []).find((x) => x.id === id);
    if (fel) p.dataset.kvar = 1;
    const b = document.createElement("b"); const h = this.k._hass; b.textContent = tr(h, this.namn(id)) + ": ";
    p.append(b, tr(h, fel ? "kunde inte laddas. Ladda om sidan." : t[id] || "Inget att visa just nu."));
    if (!fel && lager && lager.slag === "lager" && !F.aktiv(id)) {
      const k = document.createElement("button"); k.className = "chip"; k.textContent = tr(h, "Visa {a}", { a: tr(h, this.namn(id)).toLowerCase() });
      k.addEventListener("click", async () => { k.setAttribute("aria-busy", "true"); try { await F.satt(id, true); } finally { k.removeAttribute("aria-busy"); } this.omrita(); });
      p.append(" ", k); p.dataset.kvar = 1;
    }
    return p;
  }
  anpassa(finns) {
    const F = this.k._fn, h = this.k._hass, vy = F.vy().koll, d = document.createElement("details"); d.className = "sgkoll-anp"; d.open = !!this.anpOppen;
    d.addEventListener("toggle", () => { this.anpOppen = d.open; });
    const sm = document.createElement("summary"); sm.textContent = "Anpassa Koll"; d.appendChild(sm);
    const lista = KOLL.flatMap((g) => g.rader).filter((id) => finns.has(id));
    const ordnad = vy.ordning.length ? [...lista].sort((a, b) => ((vy.ordning.indexOf(a) + 1) || 99) - ((vy.ordning.indexOf(b) + 1) || 99)) : lista;
    const lst = !!(F.vyLast && F.vyLast());   // NAV-G8: admin har sparat Koll för skärmen – visa det i stället för knappar som inte gör något
    if (lst) { const p = document.createElement("p"); p.className = "sg-status"; p.textContent = "Koll är inställd av admin för den här skärmen."; d.appendChild(p); }
    const ul = document.createElement("ul"); ul.className = "sgkoll-anpl";
    const spara = async (fokus, andra) => {
      await F.sattVy((v) => { andra(v.koll); });
      this.anpOppen = true; this.omrita();
      const el = this.inre && this.inre.querySelector(fokus); if (el) el.focus({ preventScroll: true });
    };
    ordnad.forEach((id, i) => {
      const li = document.createElement("li"), n = tr(h, this.namn(id)), dold = vy.dolda.includes(id);
      const sp = document.createElement("span"); sp.textContent = n; li.appendChild(sp);
      const knapp = (txt, lbl, act, av) => { const b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.textContent = txt; b.setAttribute("aria-label", lbl); b.dataset.kact = act; b.dataset.kid = id; b.disabled = av || lst; li.appendChild(b); return b; };
      const flytta = (steg) => spara(`[data-kact="${steg < 0 ? "upp" : "ner"}"][data-kid="${id}"]`, (k) => { const o = [...ordnad]; o.splice(i, 1); o.splice(i + steg, 0, id); k.ordning = o; });
      knapp("↑", tr(h, "Flytta {a} upp", { a: n }), "upp", i === 0).addEventListener("click", () => flytta(-1));
      knapp("↓", tr(h, "Flytta {a} ned", { a: n }), "ner", i === ordnad.length - 1).addEventListener("click", () => flytta(1));
      const v = knapp(tr(h, dold ? "Visa" : "Dölj"), tr(h, dold ? "Visa {a} i Koll" : "Dölj {a} i Koll", { a: n }), "dolj", false); v.setAttribute("aria-pressed", String(dold));
      v.addEventListener("click", () => spara(`[data-kact="dolj"][data-kid="${id}"]`, (k) => { k.dolda = dold ? k.dolda.filter((x) => x !== id) : [...k.dolda, id]; }));
      ul.appendChild(li);
    });
    d.appendChild(ul);
    if (vy.ordning.length || vy.dolda.length) {
      const b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.dataset.kact = "aterstall"; b.textContent = "Återställ ordning och visa alla"; b.disabled = lst;
      b.addEventListener("click", () => spara("summary", (k) => { k.ordning = []; k.dolda = []; }));
      d.appendChild(b);
    }
    return d;
  }
  tom() {
    const inre = this.inre; if (!inre || !inre.isConnected) return;
    const syns = (c) => !c.hidden && getComputedStyle(c).display !== "none";
    for (const p of inre.querySelectorAll(".sgkoll-tomt")) {
      const r = inre.querySelector(`.ovrad[data-fn="${p.dataset.for}"]`), vis = !(r && syns(r));
      if (p.hidden === vis) p.hidden = !vis;
    }
    const sak = inre.querySelector(":scope>.sgkoll-saknas");
    if (sak) {
      const n = sak.querySelectorAll(":scope>.sgkoll-tomt:not([hidden])").length, s = sak.firstChild, txt = tr(this.k._hass, "Saknas i HA ({n})", { n });
      if (s.textContent !== txt) s.textContent = txt;
      if (sak.hidden !== !n) sak.hidden = !n;
    }
    super.tom();
    const p = inre.querySelector(":scope>.sglan-tom"), ingen = ![...inre.querySelectorAll(":scope>section")].some((s) => !s.hidden);
    if (p) { const txt = tr(this.k._hass, "Alla kort är dolda. Visa dem igen under Anpassa Koll."); if (p.textContent !== txt) p.textContent = txt; if (p.hidden !== !ingen) p.hidden = !ingen; }
  }
}

// ---------- Utforska ----------
// NAV N3 (DESIGN-NAV §2c): verktyg för att titta. Hitta är Sök i bilden (fn/sok.js); Bildläge är ett skärmval i ⚙ (NAV-G2).
const UFLIKAR = [
  { id: "ga", ik: "karta", g: "Titta", namn: "Gå runt", m: "Gå rum för rum.", bild: "M5 21V3h10v18M11 12h1M15 12h6m-3-3 3 3-3 3", rader: ["ga"] },
  { id: "tid", ik: "historik", g: "Titta", namn: "Tidsresa", m: "Se huset en annan dag och tid.", bild: "M12 7v5l3 2M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5", rader: ["tid"] },
  { id: "foto", ik: "kamera", g: "Titta", namn: "Fotoläge", m: "Ta en ren bild att spara.", bild: "M3 8h4l2-3h6l2 3h4v12H3zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z", rader: ["foto"] },
  // NAV N2: Visa i bilden och Årstid och sol ligger i lagerpanelen (fn/lager.js)
];

export class UtforskaArk extends LageArk {
  constructor(k) { super(k, "utforska", "Utforska"); this.lista = true; }   // UX-PRO-3c: verktygslista som Planera
  q(s) { return this.k.shadowRoot.querySelector(s); }
  // Verktyg-rader som inte hör till Utforska: för admin står de i Planera, för andra i fliken Mer (så att inget försvinner)
  ovriga() {
    if (this.k.arAdmin()) return [];
    return [...this.k.shadowRoot.querySelectorAll(".ovvi>.ovrad")].filter((r) => !UTFORSKA.includes(r.dataset.fn) && !INTE_KOLL.has(r.dataset.fn) && !INSTALLNING.includes(r.dataset.fn));
  }
  horHit(r) { const p = r.parentNode; return !!p && p.classList.contains("ovvi") && !INSTALLNING.includes(r.dataset.fn) && (UTFORSKA.includes(r.dataset.fn) || !this.k.arAdmin()); }
  finns(s) { const el = this.q(s); return !!el && !el.hidden; }
  flikar() {
    const ut = UFLIKAR.filter((f) => (f.rader || []).some((r) => this.rad(r)) || [...(f.delar || []), ...(f.knappar || [])].some((s) => this.finns(s)));
    if (this.ovriga().length) ut.push({ id: "mer", ik: "mer", g: "Mer", namn: "Mer" });
    if (ut.length > 1) ut.unshift({ id: "lista", namn: "Alla verktyg" });
    return ut;
  }
  fyll(inre, flik) {
    const f = UFLIKAR.find((x) => x.id === flik);
    if (!f) { for (const r of this.ovriga()) this.lanaRad(r, inre); return; }
    if (f.m) {   // UX-G8b: kort med bild + en mening (bilden är dekor); radens lilla ikon döljs under kortet
      const p = document.createElement("p"); p.className = "sglan-m" + (f.bild ? " sglan-kort" : "");
      if (f.bild) p.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${f.bild}"/></svg>`;
      p.append(f.m); inre.appendChild(p);
    }
    for (const id of f.rader || []) { const r = this.rad(id); if (r) this.lanaRad(r, inre); }
    for (const s of f.delar || []) { const el = this.q(s); if (el) this.lana(el, inre); }
    if (f.knappar) {
      const g = document.createElement("div"); g.className = "sglan-knappar"; g.setAttribute("role", "group"); g.setAttribute("aria-label", "Fler lager");
      for (const s of f.knappar) { const el = this.q(s); if (el) this.lana(el, g); }
      // U6d-1: värmekartan tänds även här. Raden Klimat i Koll har kvar sin knapp, den hör ihop med siffrorna där
      const kl = this.k._fn && this.k._fn.aktiva.get("klimat");
      if (kl && kl.rad && kl.rad.querySelector('[data-act="karta"]')) {
        const b = document.createElement("button"); b.type = "button"; b.className = "chip sgvk"; b.textContent = "Värmekarta"; b.setAttribute("aria-pressed", String(!!kl.karta));
        b.addEventListener("click", () => kl.sattKarta(!kl.karta)); g.appendChild(b);
      }
      inre.appendChild(g);
    }
  }
}

// ---------- lagerchip med ✕ (alla lägen) ----------
export class LagerChips {
  constructor(k) { this.k = k; this.el = null; this.html = ""; }
  montera(rot) {
    const k = this.k, verk = rot.querySelector(".sgverk"); if (!verk) return;
    const el = (this.el = document.createElement("div"));
    el.className = "sglager"; el.hidden = true; el.setAttribute("role", "group"); el.setAttribute("aria-label", "Visas i bilden");
    verk.after(el);
    el.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-lager]"); if (!b) return;
      const i = [...el.querySelectorAll("button")].indexOf(b), id = b.dataset.lager, l = k._lage.lager.get(id);
      if (l) k._lage.lagerTa(id); else { const kalla = this.kallor().find((x) => x.id === id); if (kalla) kalla.knapp.click(); }
      this.rita();
      const kvar = [...el.querySelectorAll("button")], t = kvar[Math.min(i, kvar.length - 1)] || [rot.querySelector('.sglr [aria-selected="true"]')].filter((x) => x && x.offsetParent)[0] || k._canvas;   // LV-1: panelen kan vara dold
      if (t) t.focus({ preventScroll: true });   // fokus faller inte till sidan (WCAG 2.4.3)
    });
    let vantar = false;
    new MutationObserver(() => { if (vantar) return; vantar = true; queueMicrotask(() => { vantar = false; this.rita(); }); })
      .observe(rot, { subtree: true, attributes: true, attributeFilter: ["aria-pressed"] });
    k.addEventListener("sg-lage", () => this.rita());
  }
  // knappar som visar något i bilden och är på
  kallor() {
    const s = this.k.shadowRoot, ut = [];
    for (const b of s.querySelectorAll('.chips.lager .chip[aria-pressed="true"]')) ut.push({ id: "ent-" + b.dataset.k, namn: (b.firstChild && b.firstChild.textContent || "").trim(), knapp: b });
    const F = this.k._fn, L = this.k._fnLib || {}, T = L.LAGER_TEXT || {};   // NAV-G19: lagren ur registret, inte ur andra modulers knappar
    if (F) for (const id of L.CHIP_LAGER || []) if (F.aktiv(id)) ut.push({ id, namn: (T[id] || [id])[0] + (this.k._flyttTillf && this.k._flyttTillf.has(id) ? " – visas för flytt" : ""), knapp: { click: () => F.sattFlera({ [id]: false }).then(() => { this.rita(); if (this.k._lagerPanel) this.k._lagerPanel.omrita(); }) } });
    const kl = this.k._fn && this.k._fn.aktiva.get("klimat");
    if (kl && kl.karta) ut.push({ id: "varmekarta", namn: "Värmekarta", knapp: { click: () => kl.sattKarta(false) } });
    const ln = this.k._ljusniva; if (ln && ln.pa) ut.push({ id: "ljusniva", namn: "Ljusnivå", knapp: { click: () => ln.av() } });   // N9 L5
    return ut;
  }
  rita() {
    const el = this.el; if (!el) return;
    const vk = this.k.shadowRoot.querySelector(".sgvk"), kl = this.k._fn && this.k._fn.aktiva.get("klimat"), pa = String(!!(kl && kl.karta));
    if (vk && vk.getAttribute("aria-pressed") !== pa) vk.setAttribute("aria-pressed", pa);
    const lista = [...this.kallor(), ...[...this.k._lage.lager.values()].map((l) => ({ id: l.id, namn: l.namn || l.id }))];
    const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const html = lista.length ? `<span class="lbl" aria-hidden="true">Visas:</span>` + lista.map((l) => `<button type="button" class="chip" data-lager="${esc(l.id)}" data-sg="lager-${esc(l.id)}" aria-label="${esc(tr(this.k._hass, "Sluta visa {a}", { a: tr(this.k._hass, l.namn) }))}">${esc(tr(this.k._hass, l.namn))}<span class="x" aria-hidden="true">${ikon("x")}</span></button>`).join("") : "";
    if (html === this.html) return;
    this.html = html; el.innerHTML = html; el.hidden = !lista.length;
  }
}
