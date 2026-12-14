// Flyttläget (DESIGN-NAV §2d + §9, steg N4; tar över fn/placera.js). EN väg in för allt som går att flytta:
// Planera → Flytta, tangent F, och raden "Flytta lampan" i snabbmenyn (fn/snabbmeny.js via kort._flytt.starta).
// Sorternas egna lägen finns kvar under huven (samma drag, ångra, etikett och panel) – deras knappar döljs och styrs härifrån.
// - Bara admin, kontrollerat i starta()/valj() och inte bara i knappen (NAV-G21).
// - Tillfälliga lager: en sort vars lager är av tänds för flytten (Funktioner-API:t, NAV-G19), chippet säger "visas för flytt",
//   och lagret släcks igen när man går ur Flyttläget (Klar, Esc, annat läge). Ctrl+Z/Y ångrar och gör om (NAV-G28). Släcker man chippet själv gäller det.
// - Ändrar-raden i Planera (fn/planeraark.js) säger "Flyttläge: Lampor – tryck på det du vill flytta" med knappen Klar.
import { flyttmark } from "./flyttmark.js";
import { t as tr } from "./sprak.js";   // HX-3b   // NAV-N4e: ring med prick på växter och möbler som går att flytta
const FM = (k) => k._fn && k._fn.aktiva && k._fn.aktiva.get("foremal");
const SORTER = [
  // N4c: Möbler – Föremål-verktyget (fn/foremal.js) styrs härifrån; dess rad lånas in i fliken Flytta (planeraark.js) utan Lägg till-knapparna
  { id: "mobler", namn: "Möbler", knapp: '.ovrad[data-fn=foremal] [data-fm=vaxla]', fn: "foremal", satt: (k, p) => { const m = FM(k); if (m && !!m.pa !== p) m.satt(p); } },
  { id: "lampor", namn: "Lampor", knapp: ".lpf", satt: (k, p) => k._lampFlyttLage(p) },
  { id: "vaxter", namn: "Växter", knapp: ".vxf", fn: "vaxter", satt: (k, p) => k._vaxtFlyttLage(p) },
  { id: "zigbee", namn: "Zigbee-enheter", knapp: ".zbf", fn: "zigbee", satt: (k, p) => k._zbFlyttLage(p) },   // DV1: unikt namn
  { id: "symboler", namn: "Sensorer och enheter", knapp: ".lagerflytt", satt: (k, p) => k._entFlyttLage(p) },
];
// NAV-N4d "Allt": alla sorter som går att flytta står på samtidigt (kort._flyttAlla; lage.js låter dem stå ihop). Kortets tryck plockar
// lampor, växter, Zigbee och symboler i tur och ordning; träffar inget av dem går trycket till möblerna. En grupp (fn/flera.js) är en sort.
// GU6-A4 (U6c): sorterna slås på och av med sina funktioner – inga .click() på dolda knappar. Knapparna läses bara (synlig, aria-pressed).

const TEXTFALT = /^(INPUT|TEXTAREA|SELECT)$/;

export function flyttlageInit(kort, rot) {
  const topp = rot.querySelector(".topp"), lpf = rot.querySelector(".lpf");
  if (!topp || !lpf || rot.querySelector(".plk")) return;
  const mark = flyttmark(kort, () => rumRad());
  const st = document.createElement("style");
  st.textContent = `.lpf,.vxf,.zbf,.lagerflytt{display:none!important}
    .plk{border-radius:var(--sg-r-stor);background:var(--sg-yta);border:1px solid var(--sg-kant-yta)}
    .plk[aria-expanded="true"],.plk.aktiv{background:var(--sg-aktiv);color:var(--sg-aktiv-text)}
    .plk[hidden],.plval[hidden]{display:none}
    .plval{display:flex;flex-wrap:wrap;gap:6px}
    .plval button{border-radius:var(--sg-r-stor);background:var(--sg-yta);border:1px solid var(--sg-kant-yta)}
    .plval button[aria-pressed="true"]{background:var(--sg-aktiv);color:var(--sg-aktiv-text)}
    .plval button[hidden]{display:none}
    .plrum{display:inline-flex;align-items:center;gap:6px}.plrum[hidden]{display:none}
    .plrum select{min-height:44px;border-radius:var(--sg-r-stor);background:var(--sg-yta);color:inherit;border:1px solid var(--sg-kant-yta);padding:0 8px;font:inherit}`;
  rot.appendChild(st);
  const knapp = document.createElement("button");
  knapp.type = "button"; knapp.className = "plk"; knapp.hidden = true;
  knapp.setAttribute("aria-expanded", "false"); knapp.setAttribute("aria-controls", "plval"); knapp.textContent = tr(kort._hass, "Flytta"); knapp.setAttribute("aria-keyshortcuts", "F");
  const val = document.createElement("div");
  val.className = "plval sg-segval"; val.id = "plval"; val.hidden = true; val.setAttribute("role", "group"); val.setAttribute("aria-label", "Vad vill du flytta?");
  const alltB = document.createElement("button");
  alltB.type = "button"; alltB.dataset.pl = "allt"; alltB.hidden = true; alltB.setAttribute("aria-pressed", "false"); alltB.textContent = "Allt";
  alltB.addEventListener("click", () => valjAlla());
  val.appendChild(alltB);
  for (const s of SORTER) {
    const b = document.createElement("button");
    b.type = "button"; b.dataset.pl = s.id; b.hidden = true; b.setAttribute("aria-pressed", "false"); b.textContent = s.namn;
    b.addEventListener("click", () => valj(s));
    val.appendChild(b);
  }
  // UX-N4e2: "Ringar i [rum]" – byt rum för ringarna utan att pricka golvet med dubbeltryck (möblerade rum). Väljaren flyger dit.
  const rumV = document.createElement("label");
  rumV.className = "plrum"; rumV.hidden = true; rumV.innerHTML = "<span>Ringar i</span><select></select>";
  const rumS = rumV.querySelector("select");
  rumS.addEventListener("change", () => {
    const p = mark.platser().find((x) => x.id === rumS.value);
    mark.ga(rumS.value);
    if (p) { kort._meddelande(`Visar ringarna i ${p.id ? p.namn : "trädgården"}: ${p.n}.`); setTimeout(() => kort._meddelande(""), 3000); }
  });
  val.appendChild(rumV);
  lpf.after(knapp, val);
  // FX-f: Redigera (E) i överlisten – allt som går att flytta blir tryckbart direkt, ingen sortväljare. Sorterna i Flytta finns kvar som valfritt filter.
  const redB = document.createElement("button");
  redB.type = "button"; redB.className = "redk"; redB.hidden = true; redB.textContent = "Redigera"; redB.setAttribute("aria-pressed", "false"); redB.setAttribute("aria-keyshortcuts", "E");
  st.textContent += `.redk{min-height:44px;border-radius:var(--sg-r-stor);background:var(--sg-yta);color:inherit;border:1px solid var(--sg-kant-yta)}.redk[aria-pressed="true"]{background:var(--sg-aktiv);color:var(--sg-aktiv-text)}.redk[hidden]{display:none}`;
  topp.appendChild(redB);
  let lageFore = null;
  function avsluta() {   // Esc, Klar och knappen: alltid helt ut ur redigeringen, tillbaka dit man var
    gen++; kort._flyttAlla = false;
    if (kort._fler && kort._flerKlar) kort._flerKlar(); kort._fler = null; kort._flerPa = false;
    if (kort._panel && !kort._panel.hidden) kort._stangPanel(false);
    for (const s of SORTER) if (aktiv(s)) s.satt(kort, false);
    const till = lageFore; lageFore = null;
    if (till && till !== "planera" && kort._lage && kort._lage.lage === "planera") kort._lage.byt(till).catch(() => {});
    kort._meddelande("Redigeringen är avslutad."); setTimeout(() => kort._meddelande(""), 2500);
    sync();
  }
  async function redigera() {
    if (!kort.arAdmin() || !kort._lage) return false;   // NAV-G21
    const fore = kort._lage.lage;
    if ((await kort._lage.byt("planera", "placera")) === false) return false;
    lageFore = fore; if (!(kort._flyttAlla && SORTER.some(aktiv))) valjAlla();
    return true;
  }
  redB.addEventListener("click", () => (SORTER.some(aktiv) ? avsluta() : redigera().catch((e) => console.error("sg-hus-3d: redigera", e))));
  let rumSig = "";
  function rumRad() {
    const pa = aktiv(SORTER[0]) || aktiv(SORTER[2]);
    satt(rumV, "hidden", !pa);
    if (!pa) { rumSig = ""; return; }
    const l = mark.platser(), sig = l.map((p) => p.id + ":" + p.n).join(","), nu = mark.rumId();
    if (sig !== rumSig && !rumS.matches(":focus")) { rumSig = sig; rumS.replaceChildren(...l.map((p) => new Option(`${p.namn} (${p.n})`, p.id))); }
    if (rumS.value !== nu && !rumS.matches(":focus")) rumS.value = nu;
  }

  const F = () => kort._fn;
  const q = (sel) => sel && rot.querySelector(sel);
  const synlig = (el) => !!el && !el.hidden;
  const kanTandas = (s) => !!s.fn && !!F() && F().finns(s.fn) && !F().last(s.fn);   // lagret är av men får slås på
  const tillganglig = (s) => kort.arAdmin() && (synlig(q(s.knapp)) || kanTandas(s));
  const aktiv = (s) => { const k = q(s.knapp); return !!k && k.getAttribute("aria-pressed") === "true"; };

  // ---------- tillfälliga lager (§2d "Dolda saker") ----------
  const tillf = (kort._flyttTillf = new Set());   // läses av lagerchipsen (fn/lageark.js) för texten "visas för flytt"
  let vantar = 0, aterT = 0;
  function aterstall() {   // ur Flyttläget: släck det som tändes för flytten
    if (!tillf.size) return;
    const av = {}; for (const id of tillf) if (F() && F().aktiv(id)) av[id] = false;
    tillf.clear();
    if (Object.keys(av).length) Promise.resolve(F().sattFlera(av)).catch((e) => console.error("sg-hus-3d: flyttläge, lager", e));
    if (kort._lagerChips) kort._lagerChips.rita();
  }
  function slackAndra(behall) {   // FLY-ALLT-1
    const av = {}; for (const id of [...tillf]) if (id !== behall) { tillf.delete(id); if (F() && F().aktiv(id)) av[id] = false; }
    if (Object.keys(av).length) Promise.resolve(F().sattFlera(av)).catch((e) => console.error("sg-hus-3d: flyttläge, lager", e));
  }
  function kollaSlut() {   // efter en kort stund: ingen sort på och ingen som laddas → läget är slut
    clearTimeout(aterT);
    aterT = setTimeout(() => { if (!vantar && !SORTER.some(aktiv)) { kort._flyttAlla = false; aterstall(); sync(); } }, 400);
  }

  // bara verkliga ändringar: observeraren reagerar annars på sina egna skrivningar (oändlig slinga)
  const satt = (el, attr, v) => { if (attr === "hidden") { if (el.hidden !== v) el.hidden = v; } else if (el.getAttribute(attr) !== v) el.setAttribute(attr, v); };
  let var_ = false;
  function sync() {
    let nagon = false, namn = "", antal = 0, paAlla = false;
    for (const s of SORTER) {
      const b = val.querySelector(`[data-pl="${s.id}"]`), t = tillganglig(s), a = aktiv(s);
      satt(b, "hidden", !t); satt(b, "aria-pressed", String(a && !kort._flyttAlla));
      if (t) { nagon = true; antal++; }
      if (a) { namn = s.namn; paAlla = true; }
    }
    const alla = !!kort._flyttAlla && (paAlla || vantar > 0);
    satt(alltB, "hidden", antal < 2); satt(alltB, "aria-pressed", String(alla));
    if (alla) namn = "Allt";
    satt(knapp, "hidden", !nagon); satt(redB, "hidden", !nagon && !namn); satt(redB, "aria-pressed", String(!!namn));
    if (!nagon) { satt(val, "hidden", true); satt(knapp, "aria-expanded", "false"); }
    if (knapp.classList.contains("aktiv") !== !!namn) knapp.classList.toggle("aktiv", !!namn);
    const txt = namn ? tr(kort._hass, "Flytta: {a}", { a: tr(kort._hass, namn) }) : tr(kort._hass, "Flytta");   // HX-3b: samma text som DOM:en visar, annars skriver jämförelsen nedan om i all oändlighet
    if (knapp.textContent !== txt) knapp.textContent = txt;
    if (var_ && !namn) kollaSlut();
    var_ = !!namn;
    skarmlasare(namn);
    mark.visa({ mobler: aktiv(SORTER[0]), vaxter: aktiv(SORTER[2]) });
    rumRad();
  }

  // N4c (§2d): skärmläsaren hör "Flyttläge på: Lampor …" och "Taklampan vald" (rubriken i R-panelen eller i möbelpanelen)
  let sagtNamn = "", sagtVald = "", srT = 0;
  let ringT = 0;
  const saga = (t) => { const el = rot.querySelector(".nav-sr"); if (!el) return; clearTimeout(srT); el.textContent = ""; srT = setTimeout(() => { el.textContent = t; }, 40); };
  function skarmlasare(namn) {
    if (namn !== sagtNamn) {
      // UX-N4e1: ringarna visas bara i rummet man tittar på – säg var (synligt i 6 s, läses också upp)
      const r = aktiv(SORTER[0]) || aktiv(SORTER[2]) ? `Ringar med prick går att flytta i ${mark.rum() === "ute" ? "trädgården" : mark.rum()}. Byt rum under Ringar i.` : "";
      const med = kort._med && kort._med.firstElementChild;   // kortets meddelanderad är också en live-region: tipset läses upp därifrån, inte två gånger
      if (namn) saga(`Flyttläge på: ${namn}. Tryck på det du vill flytta.${r && !med ? " " + r : ""}`);
      if (r && med) { kort._meddelande(r); clearTimeout(ringT); ringT = setTimeout(() => { if (kort._medT === r) kort._meddelande(""); }, 6000); }
      sagtNamn = namn; sagtVald = ""; return;
    }
    if (!namn) return;
    const p = kort._panel, h = (p && !p.hidden && p.querySelector(":scope > .ph h2")) || rot.querySelector(".fmpanel:not([hidden]) h3");
    const g = kort._flerIds && kort._flerIds();   // NAV-G24: i en grupp säger flera.js "3 lampor valda" – skriv inte över med en enda
    const t = g ? `grupp:${g.length}` : h ? h.textContent.trim().replace(/^Flytta /, "") : "";
    if (t && t !== sagtVald && !g) saga(`${t} vald`);
    sagtVald = t;
  }

  // en sort vars lager är av: tänd lagret tillfälligt, vänta tills dess flyttknapp finns, slå på flytten
  let gen = 0;   // granskning U6c #2: ett lager som laddas klart får inte slå på en sort man redan valt bort
  function valj(s, efter) {
    if (!kort.arAdmin()) return kort._sparrMedd ? kort._sparrMedd() : undefined;   // NAV-G21
    const k = q(s.knapp), nr = ++gen;
    if (kort._flyttAlla) {   // från Allt till en sort: bara den står kvar
      kort._flyttAlla = false;
      for (const a of SORTER) if (a !== s && aktiv(a)) a.satt(kort, false);
      slackAndra(s.fn);
      if (aktiv(s)) { sync(); return; }
    }
    if (aktiv(s)) { s.satt(kort, false); return; }
    for (const a of SORTER) if (a !== s && aktiv(a)) a.satt(kort, false);   // ett läge i taget (lage.js stänger också)
    slackAndra(s.fn);
    if (synlig(k)) { s.satt(kort, true); if (efter) efter(); return; }
    if (!kanTandas(s)) return;
    tillf.add(s.fn); vantar++;
    Promise.resolve(F().sattFlera({ [s.fn]: true })).catch((e) => console.error("sg-hus-3d: flyttläge", s.id, e));
    let n = 0;
    const klart = () => { vantar = Math.max(0, vantar - 1); if (kort._lagerChips) kort._lagerChips.rita(); };
    const vanta = () => {
      const k2 = q(s.knapp);
      if (nr !== gen) return klart();
      if (synlig(k2)) { klart(); if (!aktiv(s)) s.satt(kort, true); if (efter) efter(); }
      else if (++n < 40) setTimeout(vanta, 100);
      else { klart(); kollaSlut(); kort._meddelande(`${s.namn} gick inte att flytta just nu – lagret laddades inte. Försök igen.`); setTimeout(() => kort._meddelande(""), 4000); }
    };
    setTimeout(vanta, 50);
  }

  // NAV-N4d: Allt – alla tillgängliga sorter på. Släckta lager tänds i en skrivning; sorterna slås på när deras knappar finns.
  function valjAlla() {
    if (!kort.arAdmin()) return kort._sparrMedd ? kort._sparrMedd() : undefined;   // NAV-G21
    const nr = ++gen;
    if (kort._flyttAlla && SORTER.some(aktiv)) { kort._flyttAlla = false; for (const s of SORTER) if (aktiv(s)) s.satt(kort, false); sync(); return; }   // av igen
    kort._flyttAlla = true;
    const lista = SORTER.filter(tillganglig), tanda = lista.filter((s) => !synlig(q(s.knapp)));
    for (const s of lista) if (synlig(q(s.knapp)) && !aktiv(s)) s.satt(kort, true);
    const tips = () => { kort._meddelande("Allt kan flyttas: tryck på en lampa, växt, enhet eller möbel och dra den."); setTimeout(() => kort._meddelande(""), 4000); };
    if (!tanda.length) { setTimeout(tips, 60); sync(); return; }
    const av = {}; for (const s of tanda) { tillf.add(s.fn); av[s.fn] = true; }
    vantar++;
    Promise.resolve(F().sattFlera(av)).catch((e) => console.error("sg-hus-3d: flyttläge, allt", e));
    let n = 0, kvar = tanda.slice();
    const klart = () => { vantar = Math.max(0, vantar - 1); if (kort._lagerChips) kort._lagerChips.rita(); sync(); };
    const vanta = () => {
      if (nr !== gen || !kort._flyttAlla || !iFlytta()) return klart();
      kvar = kvar.filter((s) => { if (!synlig(q(s.knapp))) return true; if (!aktiv(s)) s.satt(kort, true); return false; });
      if (!kvar.length) { klart(); tips(); }
      else if (++n < 40) setTimeout(vanta, 100);
      else { klart(); kort._meddelande(`${kvar.map((s) => s.namn).join(", ")} gick inte att flytta just nu – lagret laddades inte.`); setTimeout(() => kort._meddelande(""), 4000); }
    };
    setTimeout(vanta, 50);
    sync();
  }

  // i Allt: en vald möbel släpps när något annat trycks – men inte med osparade ändringar (möbler sparas med Spara, de andra direkt)
  function mobelSlapp() {
    const m = FM(kort);
    if (!m || !m.pa || !(m.utkast || m.bas)) return true;
    if (m.upptagen && m.upptagen()) return false;
    if (m.andrat && m.andrat()) { m.meddela(`Spara eller avbryt ${(m.utkast && m.utkast.namn) || "möbeln"} först.`); return false; }
    m.avbryt(); return true;
  }

  // vägen in utifrån (snabbmenyn, F): öppna Planera → Flytta och välj sorten, eventuellt en viss sak
  async function starta(id, ent) {
    if (!kort.arAdmin() || !kort._lage) return false;   // NAV-G21
    const s = SORTER.find((x) => x.id === id);
    if (!s) return redigera();   // FX-f: F utan sort = redigera allt
    const ok = await kort._lage.byt("planera", "placera");
    if (ok === false) return false;
    if (!tillganglig(s)) return false;
    valj(s, () => {
      if (ent && s.id === "lampor" && kort._visaLamp) setTimeout(() => kort._visaLamp(ent), 60);
      if (ent && s.id === "symboler" && kort._visaEnt) setTimeout(() => kort._visaEnt(ent), 60);   // N4c: "Flytta symbolen" i snabbmenyn
    });
    return true;
  }
  kort._flytt = { starta, mobelSlapp, klar: () => kort._lage && kort._lage.stangAlla(), avsluta, sorter: () => SORTER.filter(tillganglig).map((s) => s.id) };

  knapp.addEventListener("click", () => {
    const pa = knapp.getAttribute("aria-expanded") !== "true";
    if (!pa) { gen++; for (const s of SORTER) if (aktiv(s)) s.satt(kort, false); }   // stäng = klar med att flytta (även Allt)
    knapp.setAttribute("aria-expanded", String(pa)); val.hidden = !pa;
    if (pa) { const f = val.querySelector("button:not([hidden])"); if (f) f.focus({ preventScroll: true }); }
    sync();
  });
  rot.addEventListener("keydown", (e) => { if (e.key === "Escape" && !val.hidden && val.contains(e.target) && !val.closest(".sgark")) {   // i Planera-arket sköter arket Esc
    knapp.click(); knapp.focus({ preventScroll: true }); } });

  // NAV-N4d: Esc i Allt med inget valt avslutar alla sorter (annars hinner möbelverktyget ta Esc och stänga bara sig självt)
  rot.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !kort._flyttAlla || !SORTER.some(aktiv) || (e.target.closest && e.target.closest(".sgark,.sgpanel,dialog"))) return;
    const m = FM(kort);
    if (m && m.pa && (m.utkast || m.bas || m.hornEd)) { e.preventDefault(); e.stopImmediatePropagation(); m.esc(); return; }   // en vald möbel släpps först, med möbelverktygets eget Esc (var fokus än står)
    e.preventDefault(); e.stopImmediatePropagation();
    if (kort._panel && !kort._panel.hidden) { if (kort._fler && kort._flerKlar) kort._flerKlar(); kort._fler = null; kort._flerPa = false; kort._stangPanel(false); kort._meddelande("Inget valt. Esc igen avslutar redigeringen."); setTimeout(() => kort._meddelande(""), 2500); return; }   // steg 1: släpp det valda
    avsluta();   // granskning N4d #1–2: gen++ gör att lager som laddas klart inte slår på något efteråt
  }, { capture: true });
  // granskning N4d #1: lämnar man Planera → Flytta på annat sätt (✕, lägesbyte) avbryts en pågående laddning och Allt släpps
  const iFlytta = () => !kort._lage || kort._lage.lage === "planera";   // arket håller sin egen flik; ✕ på arket byter till Styr
  kort.addEventListener("sg-lage", () => { if (!iFlytta()) { gen++; if (kort._flyttAlla) { kort._flyttAlla = false; sync(); } } });

  // N4a: tangent F öppnar Flytta (bara admin, inte i textfält, Gå runt eller Fotoläge); Esc avslutar en pågående flytt
  rot.addEventListener("keydown", (e) => {
    if (TEXTFALT.test(e.target.tagName || "") || e.target.isContentEditable) return;
    // NAV-G28: Ctrl/⌘+Z ångrar och Ctrl+Y / Ctrl+Skift+Z gör om medan Flyttläget är på (samma kö som Ångra-knappen, fn/redigera.js)
    if ((e.ctrlKey || e.metaKey) && !e.altKey && SORTER.some(aktiv) && !e.defaultPrevented && !(e.target.closest && e.target.closest("dialog"))) {
      const l = e.key.toLowerCase(), om = l === "y" || (l === "z" && e.shiftKey);
      if (l === "z" || l === "y") { e.preventDefault(); if (om ? kort._gorOm : kort._angra) (om ? kort._gorOm() : kort._angra()); return; }
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const pagar = SORTER.find(aktiv);
    if (e.key === "Escape" && pagar && !e.defaultPrevented && !(e.target.closest && e.target.closest(".sgark,.sgpanel,dialog"))) { avsluta(); e.preventDefault(); return; }
    if ((e.key === "e" || e.key === "E") && !e.shiftKey && !redB.hidden && kort.arAdmin() && !kort._gaPa && !kort._fotoFov && !e.defaultPrevented) { e.preventDefault(); redB.click(); return; }
    if ((e.key !== "f" && e.key !== "F") || e.shiftKey || knapp.hidden || !kort.arAdmin() || kort._gaPa || kort._fotoFov || !kort._lage) return;
    e.preventDefault();
    starta(null).catch((err) => console.error("sg-hus-3d: flytta", err));
  });

  new MutationObserver(sync).observe(rot, { subtree: true, childList: true, attributes: true, attributeFilter: ["hidden", "aria-pressed"] });
  sync();
}
