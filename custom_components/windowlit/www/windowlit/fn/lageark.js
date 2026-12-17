import { icon } from "./ikoner.js";
import { t as tr } from "./sprak.js";   // HX-3b   // PR3-14: ✕ som ikon
import { styleEl } from "../oversikt.js";
import { drawList, listMain, mountList } from "./verktygslista.js";   // UX-PRO-3c: lista: true = verktygslista (Planera, Utforska)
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
export const EXPLORE = ["ga", "time", "photo", "season", "sun"];   // NAV N3: hitta = Sök i bilden (fn/sok.js), foto hit från Planera   // samma som fn/lagesrad.js: de raderna hör till Utforska

export const SETTING = ["bildlage"];   // U6e: raden visas i Inställningar → Utseende (fn/installningar.js), inte i något läge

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
  .sglan-inre[data-flik=mat] .ovrad[data-fn=planera] [data-act=draft],
  .sglan-inre[data-flik=furnish] .ovrad[data-fn=planera] [data-act=mat]{display:none}
  .sglager{display:flex;flex-wrap:wrap;gap:6px;padding:6px 10px 0;background:var(--sg-bakgrund)}
  .sglager[hidden]{display:none}
  .sglager .lbl{align-self:center;color:var(--sg-text-2);font-size:var(--sg-fs-s)}
  .sglager .chip{display:inline-flex;align-items:center;gap:8px;background:var(--sg-aktiv);color:var(--sg-aktiv-text);border-color:var(--sg-aktiv)}
  .sglager .x{font-weight:700}
  .chip>.x{--sg-ikon-storlek:16px;display:inline-flex;margin-inline-start:4px}
`;

export class ModeSheet {
  // lage: lägets id (= arkets id), titel: arkets rubrik (h2)
  constructor(k, modeKey, title) { this.k = k; this.modeKey = modeKey; this.title = title; this.lan = []; this.tab = null; this.open = false; this.closes = false; this.inner = null; this.want = false; }

  // ---------- att fylla i av varje läge ----------
  can() { return !!(this.k._statusRow && this.k._statusRow.active); }   // får läget öppna sitt ark: bara med lägesraden (inte barnvakt/barn); Planera även admin
  tabs() { return [{ id: this.modeKey, nameLabel: this.title }]; }
  fill(inner, tab) {}           // lånar in flikens element i inre
  update(d) {}               // Ändrar-raden, fokusram

  mount(rotation) {
    if (!rotation._sgLanCss) { rotation._sgLanCss = true; const st = styleEl(CSS); rotation.appendChild(st); }
    if (this.itemList) mountList(rotation);
    this.k.addEventListener("sg-lage", (e) => this.modeModified(e.detail));
    // ett verktyg som stängs med sin egen knapp skickar ingen sg-lage: knapparnas aria-pressed säger det. hidden: U6c-5.
    let waiting = false, freshOnes = [], flk = false;
    new MutationObserver((poster) => {
      if (!this.open) { if (this.want) this.modeModified({ modeKey: this.k._mode.modeKey }); return; }   // LM-13: läget valdes innan verktygen laddats
      let tally = false;
      for (const p of poster) {
        if (p.type === "childList") { for (const n of p.addedNodes) if (n.classList && n.classList.contains("ovrad")) freshOnes.push(n); }
        else if (p.attributeName === "hidden" && p.target.matches(".plk,.natk,.vxk,.zbk,.chips")) flk = tally = true;   // LM-13: en knapp som ger en flik kom fram sent
        // hidden räknas bara inne i fliken (inte arkets huvud, som uppdatera() själv ändrar – annars en slinga); tom() rör bara section/p
        else if (p.attributeName !== "hidden" || (this.inner && this.inner.contains(p.target) && p.target.tagName !== "SECTION" && p.target !== this.inner.firstElementChild)) tally = true;
      }
      if (!tally && !freshOnes.length) return;
      if (waiting) return;
      waiting = true;
      queueMicrotask(() => {
        waiting = false; const n = freshOnes, f = flk; freshOnes = []; flk = false;
        if (!this.open || !this.middle()) return;
        // en funktion slogs på medan arket är öppet: dess rad står kvar i överblicken (inte lånad) → flikarna och fliken ritas om.
        // Rader som arket själv lämnar tillbaka och lånar igen räknas inte (de är lånade igen när det här körs).
        if (n.some((r) => r.isConnected && !this.lan.some((l) => l.el === r) && this.horHere(r)) ||
          f && this.tabs().some((x) => !this.k._sheet.v.tabs.some((y) => y.id === x.id))) { this.redraw(); return; }
        this.empty(); this.update({ tools: this.tools() });
      });
    }).observe(rotation, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-pressed", "open", "hidden"] });   // open: Husritarens dialog
  }

  horHere(r) { return false; }   // hör en översiktsrad till det här läget (för omrita)
  redraw() {
    const P = this.k._sheet; if (!this.middle()) return;
    const iInner = !!this.inner && this.inner.contains(this.k.shadowRoot.activeElement);
    this.restore();
    const fl = this.tabs(); if (!fl.length) { P.close({ silent: true }); return; }
    // LM-13: öppnat under laddningen och ingen flik vald än: första fliken, som annars (inte om man redan börjat använda innehållet)
    const untouched = performance.now() < this.autoTo && !this.tools().length && !iInner;
    P.v.tabs = fl; if (untouched || !fl.some((f) => f.id === P.v.tab)) P.v.tab = fl[0].id;
    this.tab = P.v.tab;   // samma flik: inget verktyg stängs av omritningen
    P.drawTabs(); P.drawInner(); this.focusRemaining();
  }

  middle() { const v = this.k._sheet && this.k._sheet.v; return !!v && v.id === this.modeKey; }
  rad(id) { return this.k.shadowRoot.querySelector(`.ovrad[data-fn="${id}"]`); }
  tools() { return this.k._mode.activeOnes().map((v) => v.id); }

  modeModified(d) {
    const k = this.k;
    this.want = d.modeKey === this.modeKey && !this.open && !this.closes && !(this.can() && this.tabs().length);   // öppnas när det finns något att visa
    if (d.modeKey === this.modeKey && this.can() && !this.open && !this.closes) this.openUp();
    else if (d.modeKey !== this.modeKey && this.open && this.middle()) k._sheet.close({ silent: true });
    if (this.open) this.update(d);
  }

  openUp() {
    const k = this.k, P = k._sheet, fl = this.tabs();
    if (!fl.length || !P) return;
    const tab = fl.some((f) => f.id === this.tab) ? this.tab : fl[0].id;
    this.autoTo = tab === this.tab ? 0 : performance.now() + 8000;
    this.open = true; this.tab = null;
    k._card.classList.add("sglan");
    P.openUp({ id: this.modeKey, title: this.title, tabs: fl, tab, itemList: !!this.itemList, draw: (el, f) => this.draw(el, f), close: () => this.closed() })
      .then((ok) => {
        if (ok && this.open) k._card.classList.add("sglan");   // LV-1: det förra lägets stangd() tog bort klassen när man gick direkt mellan två lägen
        if (!ok) { this.open = false; this.tab = tab; k._card.classList.remove("sglan"); }
        else if (k._mode.modeKey !== this.modeKey) P.close({ silent: true });   // granskning U6c #7: läget bytte under tiden
      }, (e) => console.error("sg-hus-3d:", this.title, e));
  }

  draw(el, tab) {
    const previous = this.tab, k = this.k;
    if (previous && previous !== tab) this.autoTo = 0;   // fliken valdes av användaren
    this.restore();
    this.tab = tab;
    const inner = (this.inner = document.createElement("div")); inner.className = "sglan-inre"; inner.dataset.flik = tab;
    const empty = document.createElement("p"); empty.className = "sglan-tom"; empty.textContent = tr(k._hass, "Inget att visa i {a} just nu.", { a: tr(k._hass, this.title) }); empty.hidden = true;
    el.replaceChildren(inner);
    if (!el._sgEsc) {   // Esc med ett aktivt verktyg avslutar verktyget, inte arket (ett lyssnare per ark, oavsett läge)
      el._sgEsc = true;
      el.addEventListener("keydown", (e) => {
        if (e.key !== "Escape" || e.defaultPrevented || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
        const v = k._sheet.v, a = v && k._modesSheet && k._modesSheet[v.id]; if (!a) return;   // granskning U6c #3: arket kan visa något annat
        if (a.tools().length) { e.preventDefault(); k._mode.closeAll().then(() => a.focusRemaining()); }
        else if (a.itemList && v.returnTo) { e.preventDefault(); e.stopPropagation(); v.returnTo(); }   // UX-PRO-3c: i ett verktyg upp en nivå
      });
    }
    if (this.itemList && tab === "itemList") drawList(k._sheet, k._hass, this.tabs().filter((f) => f.id !== "itemList"), inner, "Verktyg i " + this.title);
    else this.fill(inner, tab);
    if (this.itemList) listMain(k._sheet, k._hass, tab, this.title);
    inner.prepend(empty);
    this.empty();
    // fliken byts: verktygen i den förra stängs (ett i taget, osparat frågar). "Fortsätt ändra" → tillbaka till den förra fliken.
    if (this.returnTo) { this.returnTo = false; return; }   // granskning U6c #1: tillbaka efter "Fortsätt ändra" frågar inte igen
    if (previous && previous !== tab && this.tools().length) {
      k._mode.closeAll().then((ok) => {
        if (ok === false && this.middle()) { this.returnTo = true; k._sheet.chooseTab(previous, true); }
        else this.focusRemaining();
      });
    }
  }

  // en rad lånas in med sin hopfällda del synlig (knappen "Namn ▸" behövs inte i arket: raden står redan i sin flik)
  borrowRow(r, goal) {
    this.borrow(r, goal);
    for (const v of r.querySelectorAll("[data-vikt]")) if (v.hidden) this.borrow(v, null, true);
  }
  // ett element lånas in i arket (mal = null: bara synligt medan det är lånat)
  borrow(el, goal, show) {
    this.lan.push({ el, parentEl: el.parentNode, next: el.nextSibling, hidden: el.hidden, moved: !!goal });
    if (goal) goal.appendChild(el);
    if (show) el.hidden = false;
  }
  restore() {
    for (const l of this.lan.reverse()) {
      if (l.el._away) { l.el.remove(); continue; }   // NAV N1: borttagen av sin modul (stoppad eller omstartad med ny rad) – kommer inte tillbaka; en återanvänd rad har _bort = false   // funktionen startade om medan raden var lånad och har en ny rad: den gamla får inte komma tillbaka och ta emot trycken
      if (l.moved && l.parentEl) l.parentEl.insertBefore(l.el, l.next && l.next.parentNode === l.parentEl ? l.next : null);
      if (l.el !== this.k._panel) l.el.hidden = l.hidden;
    }
    this.lan = [];
    const ov = this.k.shadowRoot.querySelector(".oversikt"); if (ov && ov.children.length && ov.hidden) ov.hidden = false;   // _ovTaBort medan raderna var lånade
  }

  // U6c-5: syns något i fliken? Grupper (section) utan synliga rader döljs med sin rubrik.
  empty() {
    const inner = this.inner; if (!inner || !inner.isConnected) return;
    const isVisible = (c) => !c.hidden && getComputedStyle(c).display !== "none";
    for (const s of inner.querySelectorAll(":scope>section")) { if (s === this.k._panel) continue;   // NAV-N4d: panelens hidden ägs av kortet (_visa*/_stangPanel) – annars kom en stängd panel tillbaka
      const d = ![...s.children].some((c) => c.tagName !== "H3" && isVisible(c)); if (s.hidden !== d) s.hidden = d; }
    const p = inner.querySelector(":scope>.sglan-tom"), none = ![...inner.children].some((c) => c !== p && (isVisible(c) || c === this.k._panel && !c.hidden));
    if (p && p.hidden !== !none) p.hidden = !none;
  }

  // Arket har stängts (✕, Esc, ett annat ark eller lägesbyte): ett annat ark ersätter lägets ark bara utanför läget (rummets ark
  // i Styr), så att läget alltid lämnas helt här är avsiktligt (granskning U6c #4).
  closed() {
    const k = this.k;
    this.restore(); this.open = false; this.inner = null;
    k._card.classList.remove("sglan");
    if (k._mode.modeKey !== this.modeKey) return;
    this.closes = true;
    k._mode.swap("styr").then((ok) => { this.closes = false; if (ok === false) this.openUp(); },
      (e) => { this.closes = false; console.error("sg-hus-3d:", this.title, "stängs", e); });
  }

  focusRemaining() {   // granskning U6c #5 (WCAG 2.4.3): fokus låg i något som dolts → aktiva fliken
    const P = this.k._sheet, a = this.k.shadowRoot.activeElement;
    if (!this.middle() || (a && a.offsetParent)) return;
    const t = P.el.querySelector('[role=tab][aria-selected="true"]') || P.el.querySelector("h2"); if (t) t.focus({ preventScroll: true });
  }
}

// ---------- Koll ----------
const CHECK = [
  { id: "atHome", nameLabel: "Läget hemma", rows: ["everythingOk", "atHome", "bus", "cameras", "robots"] },
  { id: "outdoor", nameLabel: "Ute, inne och ström", rows: ["weather", "climate", "energy"] },
];
const NOT_CHECK = new Set(["goodnight", "barnvakt"]);

export class CheckSheet extends ModeSheet {
  constructor(k) { super(k, "koll", "Koll"); }
  // NAV N1 (REGISTER NAV-1): Koll är aldrig tom – korten huset kan visa står alltid här, med ett tomläge när HA saknar data,
  // och "Anpassa Koll" (ordning, dölj) sparas per skärm. Inga brytare i ⚙ styr längre vad Koll visar.
  tabs() { return [{ id: "koll", nameLabel: "Koll" }]; }
  horHere(r) { return !!r.parentNode && r.parentNode.classList.contains("oversikt") && !NOT_CHECK.has(r.dataset.fn); }
  rows() { return [...this.k.shadowRoot.querySelectorAll(".oversikt>.ovrad")].filter((r) => !NOT_CHECK.has(r.dataset.fn)); }
  lib() { return this.k._fnLib || {}; }
  // korten Koll känner till och som finns här (profil, admin, huset); vader är ett lager men har sitt kort här
  card_() { const F = this.k._fn; return CHECK.flatMap((g) => g.rows).filter((id) => F && F.finns(id)); }
  nameLabel(id) { const f = (this.lib().FEATURES || []).find((x) => x.id === id); return f ? f.nameLabel : id; }
  fill(inner) {
    const F = this.k._fn, view = F.view().koll, hiddenOnes = new Set(view.hiddenOnes), word = (id) => { const i = view.order.indexOf(id); return i < 0 ? 50 : i; };
    // NP-5n: är den som tittar inte hemma står Hemma först ("är någon där?"), annars Är allt OK
    const h = this.k._hassLive, uid = h && h.user && h.user.id, me = uid && Object.values(h.states || {}).find((s) => s.entity_id && s.entity_id.startsWith("person.") && s.attributes.user_id === uid);
    const gone = !!me && !["home", "unknown", "unavailable"].includes(me.state);
    const rows = this.rows(), knownOnes = new Set(CHECK.flatMap((g) => g.rows)), finns = new Set(this.card_());
    CHECK.map((g) => (gone && g.id === "atHome" ? { ...g, rows: ["atHome", ...g.rows.filter((r) => r !== "atHome")] } : g)).forEach((g, i) => {
      const s = document.createElement("section"), h3 = document.createElement("h3");
      h3.id = "sgkoll-" + g.id; h3.textContent = g.nameLabel; s.setAttribute("aria-labelledby", h3.id); s.appendChild(h3);
      const pos = (id) => (view.order.length ? word(id) : 0) * 100 + (g.rows.indexOf(id) + 1 || 99);
      // okända rader (nya moduler, felraden) hamnar i första gruppen, så att inget försvinner
      const ids = [...new Set([...g.rows.filter((id) => finns.has(id)), ...rows.filter((r) => (i === 0 && !knownOnes.has(r.dataset.fn)) || g.rows.includes(r.dataset.fn)).map((r) => r.dataset.fn)])]
        .filter((id) => !hiddenOnes.has(id)).sort((a, b) => pos(a) - pos(b));
      for (const id of ids) {
        const r = rows.find((x) => x.dataset.fn === id);
        if (r) this.borrowRow(r, s);
        if (finns.has(id)) s.appendChild(this.emptyState(id));
      }
      inner.appendChild(s);
    });
    // NAV-G16: kort utan data samlas hopfällda sist ("Saknas i HA (n)") i stället för tomlägen i rad; fel stannar på sin plats
    const thing = document.createElement("details"); thing.className = "sgkoll-saknas"; thing.open = !!this.thingOpen; thing.hidden = true;
    thing.addEventListener("toggle", () => { this.thingOpen = thing.open; });
    thing.appendChild(document.createElement("summary"));
    for (const p of inner.querySelectorAll(".sgkoll-tomt:not([data-kvar])")) thing.appendChild(p);
    inner.append(thing, this.adapt(finns));
  }
  // tomläget för ett kort: syns bara när kortets rad inte syns (tom() räknar om)
  emptyState(id) {
    const F = this.k._fn, p = document.createElement("p"); p.className = "sgkoll-tomt"; p.dataset.for = id;
    const t = this.lib().CHECK_PLOT || {}, error = F.error.has(id), layer = (this.lib().FEATURES || []).find((x) => x.id === id);
    if (error) p.dataset.kvar = 1;
    const b = document.createElement("b"); const h = this.k._hass; b.textContent = tr(h, this.nameLabel(id)) + ": ";
    p.append(b, tr(h, error ? "kunde inte laddas. Ladda om sidan." : t[id] || "Inget att visa just nu."));
    if (!error && layer && layer.kind === "layer" && !F.active(id)) {
      const k = document.createElement("button"); k.className = "chip"; k.textContent = tr(h, "Visa {a}", { a: tr(h, this.nameLabel(id)).toLowerCase() });
      k.addEventListener("click", async () => { k.setAttribute("aria-busy", "true"); try { await F.assign(id, true); } finally { k.removeAttribute("aria-busy"); } this.redraw(); });
      p.append(" ", k); p.dataset.kvar = 1;
    }
    return p;
  }
  adapt(finns) {
    const F = this.k._fn, h = this.k._hass, view = F.view().koll, d = document.createElement("details"); d.className = "sgkoll-anp"; d.open = !!this.anpOpen;
    d.addEventListener("toggle", () => { this.anpOpen = d.open; });
    const sm = document.createElement("summary"); sm.textContent = "Anpassa Koll"; d.appendChild(sm);
    const itemList = CHECK.flatMap((g) => g.rows).filter((id) => finns.has(id));
    const arranged = view.order.length ? [...itemList].sort((a, b) => ((view.order.indexOf(a) + 1) || 99) - ((view.order.indexOf(b) + 1) || 99)) : itemList;
    const lst = !!(F.viewLast && F.viewLast());   // NAV-G8: admin har sparat Koll för skärmen – visa det i stället för knappar som inte gör något
    if (lst) { const p = document.createElement("p"); p.className = "sg-status"; p.textContent = "Koll är inställd av admin för den här skärmen."; d.appendChild(p); }
    const ul = document.createElement("ul"); ul.className = "sgkoll-anpl";
    const save = async (focus, others) => {
      await F.assignView((v) => { others(v.koll); });
      this.anpOpen = true; this.redraw();
      const el = this.inner && this.inner.querySelector(focus); if (el) el.focus({ preventScroll: true });
    };
    arranged.forEach((id, i) => {
      const li = document.createElement("li"), n = tr(h, this.nameLabel(id)), hidden = view.hiddenOnes.includes(id);
      const sp = document.createElement("span"); sp.textContent = n; li.appendChild(sp);
      const button = (txt, lbl, act, of) => { const b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.textContent = txt; b.setAttribute("aria-label", lbl); b.dataset.kact = act; b.dataset.kid = id; b.disabled = of || lst; li.appendChild(b); return b; };
      const relocate = (step) => save(`[data-kact="${step < 0 ? "upp" : "ner"}"][data-kid="${id}"]`, (k) => { const o = [...arranged]; o.splice(i, 1); o.splice(i + step, 0, id); k.order = o; });
      button("↑", tr(h, "Flytta {a} upp", { a: n }), "up", i === 0).addEventListener("click", () => relocate(-1));
      button("↓", tr(h, "Flytta {a} ned", { a: n }), "downward", i === arranged.length - 1).addEventListener("click", () => relocate(1));
      const v = button(tr(h, hidden ? "Visa" : "Dölj"), tr(h, hidden ? "Visa {a} i Koll" : "Dölj {a} i Koll", { a: n }), "hide", false); v.setAttribute("aria-pressed", String(hidden));
      v.addEventListener("click", () => save(`[data-kact="hide"][data-kid="${id}"]`, (k) => { k.hiddenOnes = hidden ? k.hiddenOnes.filter((x) => x !== id) : [...k.hiddenOnes, id]; }));
      ul.appendChild(li);
    });
    d.appendChild(ul);
    if (view.order.length || view.hiddenOnes.length) {
      const b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.dataset.kact = "restore"; b.textContent = "Återställ ordning och visa alla"; b.disabled = lst;
      b.addEventListener("click", () => save("summary", (k) => { k.order = []; k.hiddenOnes = []; }));
      d.appendChild(b);
    }
    return d;
  }
  empty() {
    const inner = this.inner; if (!inner || !inner.isConnected) return;
    const isVisible = (c) => !c.hidden && getComputedStyle(c).display !== "none";
    for (const p of inner.querySelectorAll(".sgkoll-tomt")) {
      const r = inner.querySelector(`.ovrad[data-fn="${p.dataset.for}"]`), shown = !(r && isVisible(r));
      if (p.hidden === shown) p.hidden = !shown;
    }
    const thing = inner.querySelector(":scope>.sgkoll-saknas");
    if (thing) {
      const n = thing.querySelectorAll(":scope>.sgkoll-tomt:not([hidden])").length, s = thing.firstChild, txt = tr(this.k._hass, "Saknas i HA ({n})", { n });
      if (s.textContent !== txt) s.textContent = txt;
      if (thing.hidden !== !n) thing.hidden = !n;
    }
    super.empty();
    const p = inner.querySelector(":scope>.sglan-tom"), none = ![...inner.querySelectorAll(":scope>section")].some((s) => !s.hidden);
    if (p) { const txt = tr(this.k._hass, "Alla kort är dolda. Visa dem igen under Anpassa Koll."); if (p.textContent !== txt) p.textContent = txt; if (p.hidden !== !none) p.hidden = !none; }
  }
}

// ---------- Utforska ----------
// NAV N3 (DESIGN-NAV §2c): verktyg för att titta. Hitta är Sök i bilden (fn/sok.js); Bildläge är ett skärmval i ⚙ (NAV-G2).
const U_TABS = [
  { id: "ga", ik: "mapData", g: "Titta", nameLabel: "Gå runt", m: "Gå rum för rum.", image: "M5 21V3h10v18M11 12h1M15 12h6m-3-3 3 3-3 3", rows: ["ga"] },
  { id: "time", ik: "historyLog", g: "Titta", nameLabel: "Tidsresa", m: "Se huset en annan dag och tid.", image: "M12 7v5l3 2M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5", rows: ["time"] },
  { id: "photo", ik: "camera", g: "Titta", nameLabel: "Fotoläge", m: "Ta en ren bild att spara.", image: "M3 8h4l2-3h6l2 3h4v12H3zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z", rows: ["photo"] },
  // NAV N2: Visa i bilden och Årstid och sol ligger i lagerpanelen (fn/lager.js)
];

export class ExploreSheet extends ModeSheet {
  constructor(k) { super(k, "utforska", "Utforska"); this.itemList = true; }   // UX-PRO-3c: verktygslista som Planera
  q(s) { return this.k.shadowRoot.querySelector(s); }
  // Verktyg-rader som inte hör till Utforska: för admin står de i Planera, för andra i fliken Mer (så att inget försvinner)
  rest() {
    if (this.k.isAdmin()) return [];
    return [...this.k.shadowRoot.querySelectorAll(".ovvi>.ovrad")].filter((r) => !EXPLORE.includes(r.dataset.fn) && !NOT_CHECK.has(r.dataset.fn) && !SETTING.includes(r.dataset.fn));
  }
  horHere(r) { const p = r.parentNode; return !!p && p.classList.contains("ovvi") && !SETTING.includes(r.dataset.fn) && (EXPLORE.includes(r.dataset.fn) || !this.k.isAdmin()); }
  finns(s) { const el = this.q(s); return !!el && !el.hidden; }
  tabs() {
    const out = U_TABS.filter((f) => (f.rows || []).some((r) => this.rad(r)) || [...(f.parts || []), ...(f.buttons || [])].some((s) => this.finns(s)));
    if (this.rest().length) out.push({ id: "more", ik: "more", g: "Mer", nameLabel: "Mer" });
    if (out.length > 1) out.unshift({ id: "itemList", nameLabel: "Alla verktyg" });
    return out;
  }
  fill(inner, tab) {
    const f = U_TABS.find((x) => x.id === tab);
    if (!f) { for (const r of this.rest()) this.borrowRow(r, inner); return; }
    if (f.m) {   // UX-G8b: kort med bild + en mening (bilden är dekor); radens lilla ikon döljs under kortet
      const p = document.createElement("p"); p.className = "sglan-m" + (f.image ? " sglan-kort" : "");
      if (f.image) p.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${f.image}"/></svg>`;
      p.append(f.m); inner.appendChild(p);
    }
    for (const id of f.rows || []) { const r = this.rad(id); if (r) this.borrowRow(r, inner); }
    for (const s of f.parts || []) { const el = this.q(s); if (el) this.borrow(el, inner); }
    if (f.buttons) {
      const g = document.createElement("div"); g.className = "sglan-knappar"; g.setAttribute("role", "group"); g.setAttribute("aria-label", "Fler lager");
      for (const s of f.buttons) { const el = this.q(s); if (el) this.borrow(el, g); }
      // U6d-1: värmekartan tänds även här. Raden Klimat i Koll har kvar sin knapp, den hör ihop med siffrorna där
      const kl = this.k._fn && this.k._fn.activeOnes.get("climate");
      if (kl && kl.rad && kl.rad.querySelector('[data-act="mapData"]')) {
        const b = document.createElement("button"); b.type = "button"; b.className = "chip sgvk"; b.textContent = "Värmekarta"; b.setAttribute("aria-pressed", String(!!kl.mapData));
        b.addEventListener("click", () => kl.assignMap(!kl.mapData)); g.appendChild(b);
      }
      inner.appendChild(g);
    }
  }
}

// ---------- lagerchip med ✕ (alla lägen) ----------
export class LayerChips {
  constructor(k) { this.k = k; this.el = null; this.html = ""; }
  mount(rotation) {
    const k = this.k, building = rotation.querySelector(".sgverk"); if (!building) return;
    const el = (this.el = document.createElement("div"));
    el.className = "sglager"; el.hidden = true; el.setAttribute("role", "group"); el.setAttribute("aria-label", "Visas i bilden");
    building.after(el);
    el.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-lager]"); if (!b) return;
      const i = [...el.querySelectorAll("button")].indexOf(b), id = b.dataset.lager, l = k._mode.layer.get(id);
      if (l) k._mode.layerTake(id); else { const source = this.sources().find((x) => x.id === id); if (source) source.button.click(); }
      this.draw();
      const remaining = [...el.querySelectorAll("button")], t = remaining[Math.min(i, remaining.length - 1)] || [rotation.querySelector('.sglr [aria-selected="true"]')].filter((x) => x && x.offsetParent)[0] || k._canvas;   // LV-1: panelen kan vara dold
      if (t) t.focus({ preventScroll: true });   // fokus faller inte till sidan (WCAG 2.4.3)
    });
    let waiting = false;
    new MutationObserver(() => { if (waiting) return; waiting = true; queueMicrotask(() => { waiting = false; this.draw(); }); })
      .observe(rotation, { subtree: true, attributes: true, attributeFilter: ["aria-pressed"] });
    k.addEventListener("sg-lage", () => this.draw());
  }
  // knappar som visar något i bilden och är på
  sources() {
    const s = this.k.shadowRoot, out = [];
    for (const b of s.querySelectorAll('.chips.lager .chip[aria-pressed="true"]')) out.push({ id: "ent-" + b.dataset.k, nameLabel: (b.firstChild && b.firstChild.textContent || "").trim(), button: b });
    const F = this.k._fn, L = this.k._fnLib || {}, T = L.LAYER_TEXT || {};   // NAV-G19: lagren ur registret, inte ur andra modulers knappar
    if (F) for (const id of L.CHIP_LAYER || []) if (F.active(id)) out.push({ id, nameLabel: (T[id] || [id])[0] + (this.k._moveTemp && this.k._moveTemp.has(id) ? " – visas för flytt" : ""), button: { click: () => F.assignSeveral({ [id]: false }).then(() => { this.draw(); if (this.k._layerPanel) this.k._layerPanel.redraw(); }) } });
    const kl = this.k._fn && this.k._fn.activeOnes.get("climate");
    if (kl && kl.mapData) out.push({ id: "varmekarta", nameLabel: "Värmekarta", button: { click: () => kl.assignMap(false) } });
    const ln = this.k._lightLevel; if (ln && ln.turnedOn) out.push({ id: "ljusniva", nameLabel: "Ljusnivå", button: { click: () => ln.of() } });   // N9 L5
    return out;
  }
  draw() {
    const el = this.el; if (!el) return;
    const vk = this.k.shadowRoot.querySelector(".sgvk"), kl = this.k._fn && this.k._fn.activeOnes.get("climate"), turnedOn = String(!!(kl && kl.mapData));
    if (vk && vk.getAttribute("aria-pressed") !== turnedOn) vk.setAttribute("aria-pressed", turnedOn);
    const itemList = [...this.sources(), ...[...this.k._mode.layer.values()].map((l) => ({ id: l.id, nameLabel: l.nameLabel || l.id }))];
    const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const html = itemList.length ? `<span class="lbl" aria-hidden="true">Visas:</span>` + itemList.map((l) => `<button type="button" class="chip" data-lager="${esc(l.id)}" data-sg="lager-${esc(l.id)}" aria-label="${esc(tr(this.k._hass, "Sluta visa {a}", { a: tr(this.k._hass, l.nameLabel) }))}">${esc(tr(this.k._hass, l.nameLabel))}<span class="x" aria-hidden="true">${icon("x")}</span></button>`).join("") : "";
    if (html === this.html) return;
    this.html = html; el.innerHTML = html; el.hidden = !itemList.length;
  }
}
