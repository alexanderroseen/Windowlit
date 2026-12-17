// Flyttläget (DESIGN-NAV §2d + §9, steg N4; tar över fn/placera.js). EN väg in för allt som går att flytta:
// Planera → Flytta, tangent F, och raden "Flytta lampan" i snabbmenyn (fn/snabbmeny.js via kort._flytt.starta).
// Sorternas egna lägen finns kvar under huven (samma drag, ångra, etikett och panel) – deras knappar döljs och styrs härifrån.
// - Bara admin, kontrollerat i starta()/valj() och inte bara i knappen (NAV-G21).
// - Tillfälliga lager: en sort vars lager är av tänds för flytten (Funktioner-API:t, NAV-G19), chippet säger "visas för flytt",
//   och lagret släcks igen när man går ur Flyttläget (Klar, Esc, annat läge). Ctrl+Z/Y ångrar och gör om (NAV-G28). Släcker man chippet själv gäller det.
// - Ändrar-raden i Planera (fn/planeraark.js) säger "Flyttläge: Lampor – tryck på det du vill flytta" med knappen Klar.
import { moveMarker, keyDelay } from "./flyttmark.js";
import { t as tr } from "./sprak.js";   // HX-3b   // NAV-N4e: ring med prick på växter och möbler som går att flytta
const FM = (k) => k._fn && k._fn.activeOnes && k._fn.activeOnes.get("items");
const SORTER = [
  // N4c: Möbler – Föremål-verktyget (fn/foremal.js) styrs härifrån; dess rad lånas in i fliken Flytta (planeraark.js) utan Lägg till-knapparna
  { id: "furnishings", nameLabel: "Möbler", button: '.ovrad[data-fn=items] [data-fm=toggle]', fn: "items", assign: (k, p) => { const m = FM(k); if (m && !!m.turnedOn !== p) m.assign(p); } },
  { id: "lamps", nameLabel: "Lampor", button: ".lpf", assign: (k, p) => k._lampMoveMode(p) },
  { id: "plants", nameLabel: "Växter", button: ".vxf", fn: "plants", assign: (k, p) => k._plantMoveMode(p) },
  { id: "zigbee", nameLabel: "Zigbee-enheter", button: ".zbf", fn: "zigbee", assign: (k, p) => k._zbMoveMode(p) },   // DV1: unikt namn
  { id: "symboler", nameLabel: "Sensorer och enheter", button: ".lagerflytt", assign: (k, p) => k._entMoveMode(p) },
];
// NAV-N4d "Allt": alla sorter som går att flytta står på samtidigt (kort._flyttAlla; lage.js låter dem stå ihop). Kortets tryck plockar
// lampor, växter, Zigbee och symboler i tur och ordning; träffar inget av dem går trycket till möblerna. En grupp (fn/flera.js) är en sort.
// GU6-A4 (U6c): sorterna slås på och av med sina funktioner – inga .click() på dolda knappar. Knapparna läses bara (synlig, aria-pressed).

const TEXT_FIELD = /^(INPUT|TEXTAREA|SELECT)$/;

export function moveModeInit(card, rotation) {
  const peak = rotation.querySelector(".topp"), lpf = rotation.querySelector(".lpf");
  if (!peak || !lpf || rotation.querySelector(".plk")) return;
  const mark = moveMarker(card, () => roomRow());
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
  rotation.appendChild(st);
  const button = document.createElement("button");
  button.type = "button"; button.className = "plk"; button.hidden = true;
  button.setAttribute("aria-expanded", "false"); button.setAttribute("aria-controls", "plval"); button.textContent = tr(card._hass, "Flytta"); button.setAttribute("aria-keyshortcuts", "F");
  const choice = document.createElement("div");
  choice.className = "plval sg-segval"; choice.id = "plval"; choice.hidden = true; choice.setAttribute("role", "group"); choice.setAttribute("aria-label", "Vad vill du flytta?");
  const everythingB = document.createElement("button");
  everythingB.type = "button"; everythingB.dataset.pl = "allt"; everythingB.hidden = true; everythingB.setAttribute("aria-pressed", "false"); everythingB.textContent = "Allt";
  everythingB.addEventListener("click", () => chooseAll());
  choice.appendChild(everythingB);
  for (const s of SORTER) {
    const b = document.createElement("button");
    b.type = "button"; b.dataset.pl = s.id; b.hidden = true; b.setAttribute("aria-pressed", "false"); b.textContent = s.nameLabel;
    b.addEventListener("click", () => choose(s));
    choice.appendChild(b);
  }
  // UX-N4e2: "Ringar i [rum]" – byt rum för ringarna utan att pricka golvet med dubbeltryck (möblerade rum). Väljaren flyger dit.
  const roomV = document.createElement("label");
  roomV.className = "plrum"; roomV.hidden = true; roomV.innerHTML = "<span>Ringar i</span><select aria-label=\"Ringar i\"></select>";
  const roomS = roomV.querySelector("select");
  keyDelay(roomS, () => {
    const p = mark.places().find((x) => x.id === roomS.value);
    mark.ga(roomS.value);
    if (p) { card._message(`Visar ringarna i ${p.id ? p.nameLabel : "trädgården"}: ${p.n}.`); setTimeout(() => card._message(""), 3000); }
  });
  choice.appendChild(roomV);
  lpf.after(button, choice);
  // FX-f: Redigera (E) i överlisten – allt som går att flytta blir tryckbart direkt, ingen sortväljare. Sorterna i Flytta finns kvar som valfritt filter.
  const redB = document.createElement("button");
  redB.type = "button"; redB.className = "redk"; redB.hidden = true; redB.textContent = "Redigera"; redB.setAttribute("aria-pressed", "false"); redB.setAttribute("aria-keyshortcuts", "E");
  st.textContent += `.redk{min-height:44px;border-radius:var(--sg-r-stor);background:var(--sg-yta);color:inherit;border:1px solid var(--sg-kant-yta)}.redk[aria-pressed="true"]{background:var(--sg-aktiv);color:var(--sg-aktiv-text)}.redk[hidden]{display:none}`;
  peak.appendChild(redB);
  let modeBefore = null;
  function finish() {   // Esc, Klar och knappen: alltid helt ut ur redigeringen, tillbaka dit man var
    gen++; card._moveAll = false;
    if (card._multi && card._multiDone) card._multiDone(); card._multi = null; card._multiOn = false;
    if (card._panel && !card._panel.hidden) card._closePanel(false);
    for (const s of SORTER) if (active(s)) s.assign(card, false);
    const to = modeBefore; modeBefore = null;
    if (to && to !== "planera" && card._mode && card._mode.modeKey === "planera") card._mode.swap(to).catch(() => {});
    card._message("Redigeringen är avslutad."); setTimeout(() => card._message(""), 2500);
    sync();
  }
  async function edit() {
    if (!card.isAdmin() || !card._mode) return false;   // NAV-G21
    const before = card._mode.modeKey;
    if ((await card._mode.swap("planera", "putAt")) === false) return false;
    modeBefore = before; if (!(card._moveAll && SORTER.some(active))) chooseAll();
    return true;
  }
  redB.addEventListener("click", () => (SORTER.some(active) ? finish() : edit().catch((e) => console.error("sg-hus-3d: redigera", e))));
  let roomSig = "";
  function roomRow() {
    const turnedOn = active(SORTER[0]) || active(SORTER[2]);
    assign(roomV, "hidden", !turnedOn);
    if (!turnedOn) { roomSig = ""; return; }
    const l = mark.places(), sig = l.map((p) => p.id + ":" + p.n).join(","), now = mark.roomId();
    if (sig !== roomSig && !roomS.matches(":focus")) { roomSig = sig; roomS.replaceChildren(...l.map((p) => new Option(`${p.nameLabel} (${p.n})`, p.id))); }
    if (roomS.value !== now && !roomS.matches(":focus")) roomS.value = now;
  }

  const F = () => card._fn;
  const q = (sel) => sel && rotation.querySelector(sel);
  const visible = (el) => !!el && !el.hidden;
  const canIsLit = (s) => !!s.fn && !!F() && F().finns(s.fn) && !F().last(s.fn);   // lagret är av men får slås på
  const available = (s) => card.isAdmin() && (visible(q(s.button)) || canIsLit(s));
  const active = (s) => { const k = q(s.button); return !!k && k.getAttribute("aria-pressed") === "true"; };

  // ---------- tillfälliga lager (§2d "Dolda saker") ----------
  const temp = (card._moveTemp = new Set());   // läses av lagerchipsen (fn/lageark.js) för texten "visas för flytt"
  let waiting = 0, backT = 0;
  function ofLayer(of) { if (Object.keys(of).length) Promise.resolve(F().assignSeveral(of)).catch((e) => console.error("sg-hus-3d: flyttläge, lager", e)); }
  function restore() {   // ur Flyttläget: släck det som tändes för flytten
    if (!temp.size) return;
    const of = {}; for (const id of temp) if (F() && F().active(id)) of[id] = false;
    temp.clear();
    ofLayer(of);
    if (card._layerChips) card._layerChips.draw();
  }
  function turnOffOthers(keep) {   // FLY-ALLT-1
    const of = {}; for (const id of [...temp]) if (id !== keep) { temp.delete(id); if (F() && F().active(id)) of[id] = false; }
    ofLayer(of);
  }
  function inspectEnd() {   // efter en kort stund: ingen sort på och ingen som laddas → läget är slut
    clearTimeout(backT);
    backT = setTimeout(() => { if (!waiting && !SORTER.some(active)) { card._moveAll = false; restore(); sync(); } }, 400);
  }

  // bara verkliga ändringar: observeraren reagerar annars på sina egna skrivningar (oändlig slinga)
  const assign = (el, attr, v) => { if (attr === "hidden") { if (el.hidden !== v) el.hidden = v; } else if (el.getAttribute(attr) !== v) el.setAttribute(attr, v); };
  let var_ = false;
  function sync() {
    let someone = false, nameLabel = "", count = 0, onAll = false;
    for (const s of SORTER) {
      const b = choice.querySelector(`[data-pl="${s.id}"]`), t = available(s), a = active(s);
      assign(b, "hidden", !t); assign(b, "aria-pressed", String(a && !card._moveAll));
      if (t) { someone = true; count++; }
      if (a) { nameLabel = s.nameLabel; onAll = true; }
    }
    const alla = !!card._moveAll && (onAll || waiting > 0);
    assign(everythingB, "hidden", count < 2); assign(everythingB, "aria-pressed", String(alla));
    if (alla) nameLabel = "Allt";
    assign(button, "hidden", !someone); assign(redB, "hidden", !someone && !nameLabel); assign(redB, "aria-pressed", String(!!nameLabel));
    if (!someone) { assign(choice, "hidden", true); assign(button, "aria-expanded", "false"); }
    if (button.classList.contains("aktiv") !== !!nameLabel) button.classList.toggle("aktiv", !!nameLabel);
    const txt = nameLabel ? tr(card._hass, "Flytta: {a}", { a: tr(card._hass, nameLabel) }) : tr(card._hass, "Flytta");   // HX-3b: samma text som DOM:en visar, annars skriver jämförelsen nedan om i all oändlighet
    if (button.textContent !== txt) button.textContent = txt;
    if (var_ && !nameLabel) inspectEnd();
    var_ = !!nameLabel;
    screenReader(nameLabel);
    mark.show({ furnishings: active(SORTER[0]), plants: active(SORTER[2]) });
    roomRow();
  }

  // N4c (§2d): skärmläsaren hör "Flyttläge på: Lampor …" och "Taklampan vald" (rubriken i R-panelen eller i möbelpanelen)
  let spokenName = "", spokenSelected = "", srT = 0;
  let ringT = 0;
  const tale = (t) => { const el = rotation.querySelector(".nav-sr"); if (!el) return; clearTimeout(srT); el.textContent = ""; srT = setTimeout(() => { el.textContent = t; }, 40); };
  function screenReader(nameLabel) {
    if (nameLabel !== spokenName) {
      // UX-N4e1: ringarna visas bara i rummet man tittar på – säg var (synligt i 6 s, läses också upp)
      const r = active(SORTER[0]) || active(SORTER[2]) ? `Ringar med prick går att flytta i ${mark.room() === "outdoor" ? "trädgården" : mark.room()}. Byt rum under Ringar i.` : "";
      const including = card._with && card._with.firstElementChild;   // kortets meddelanderad är också en live-region: tipset läses upp därifrån, inte två gånger
      if (nameLabel) tale(`Flyttläge på: ${nameLabel}. Tryck på det du vill flytta.${r && !including ? " " + r : ""}`);
      if (r && including) { card._message(r); clearTimeout(ringT); ringT = setTimeout(() => { if (card._withT === r) card._message(""); }, 6000); }
      spokenName = nameLabel; spokenSelected = ""; return;
    }
    if (!nameLabel) return;
    const p = card._panel, h = (p && !p.hidden && p.querySelector(":scope > .ph h2")) || rotation.querySelector(".fmpanel:not([hidden]) h3");
    const g = card._multiIds && card._multiIds();   // NAV-G24: i en grupp säger flera.js "3 lampor valda" – skriv inte över med en enda
    const t = g ? `grupp:${g.length}` : h ? h.textContent.trim().replace(/^Flytta /, "") : "";
    if (t && t !== spokenSelected && !g) tale(`${t} vald`);
    spokenSelected = t;
  }

  // en sort vars lager är av: tänd lagret tillfälligt, vänta tills dess flyttknapp finns, slå på flytten
  let gen = 0;   // granskning U6c #2: ett lager som laddas klart får inte slå på en sort man redan valt bort
  function choose(s, after) {
    if (!card.isAdmin()) return card._interlockMedd ? card._interlockMedd() : undefined;   // NAV-G21
    const k = q(s.button), nr = ++gen;
    if (card._moveAll) {   // från Allt till en sort: bara den står kvar
      card._moveAll = false;
      for (const a of SORTER) if (a !== s && active(a)) a.assign(card, false);
      turnOffOthers(s.fn);
      if (active(s)) { sync(); return; }
    }
    if (active(s)) { s.assign(card, false); return; }
    for (const a of SORTER) if (a !== s && active(a)) a.assign(card, false);   // ett läge i taget (lage.js stänger också)
    turnOffOthers(s.fn);
    if (visible(k)) { s.assign(card, true); if (after) after(); return; }
    if (!canIsLit(s)) return;
    temp.add(s.fn); waiting++;
    Promise.resolve(F().assignSeveral({ [s.fn]: true })).catch((e) => console.error("sg-hus-3d: flyttläge", s.id, e));
    let n = 0;
    const finished = () => { waiting = Math.max(0, waiting - 1); if (card._layerChips) card._layerChips.draw(); };
    const wait = () => {
      const k2 = q(s.button);
      if (nr !== gen) return finished();
      if (visible(k2)) { finished(); if (!active(s)) s.assign(card, true); if (after) after(); }
      else if (++n < 40) setTimeout(wait, 100);
      else { finished(); inspectEnd(); card._message(`${s.nameLabel} gick inte att flytta just nu – lagret laddades inte. Försök igen.`); setTimeout(() => card._message(""), 4000); }
    };
    setTimeout(wait, 50);
  }

  // NAV-N4d: Allt – alla tillgängliga sorter på. Släckta lager tänds i en skrivning; sorterna slås på när deras knappar finns.
  function chooseAll() {
    if (!card.isAdmin()) return card._interlockMedd ? card._interlockMedd() : undefined;   // NAV-G21
    const nr = ++gen;
    if (card._moveAll && SORTER.some(active)) { card._moveAll = false; for (const s of SORTER) if (active(s)) s.assign(card, false); sync(); return; }   // av igen
    card._moveAll = true;
    const itemList = SORTER.filter(available), lit = itemList.filter((s) => !visible(q(s.button)));
    for (const s of itemList) if (visible(q(s.button)) && !active(s)) s.assign(card, true);
    const tips = () => { card._message("Allt kan flyttas: tryck på en lampa, växt, enhet eller möbel och dra den."); setTimeout(() => card._message(""), 4000); };
    if (!lit.length) { setTimeout(tips, 60); sync(); return; }
    const of = {}; for (const s of lit) { temp.add(s.fn); of[s.fn] = true; }
    waiting++;
    Promise.resolve(F().assignSeveral(of)).catch((e) => console.error("sg-hus-3d: flyttläge, allt", e));
    let n = 0, remaining = lit.slice();
    const finished = () => { waiting = Math.max(0, waiting - 1); if (card._layerChips) card._layerChips.draw(); sync(); };
    const wait = () => {
      if (nr !== gen || !card._moveAll || !iRelocate()) return finished();
      remaining = remaining.filter((s) => { if (!visible(q(s.button))) return true; if (!active(s)) s.assign(card, true); return false; });
      if (!remaining.length) { finished(); tips(); }
      else if (++n < 40) setTimeout(wait, 100);
      else { finished(); card._message(`${remaining.map((s) => s.nameLabel).join(", ")} gick inte att flytta just nu – lagret laddades inte.`); setTimeout(() => card._message(""), 4000); }
    };
    setTimeout(wait, 50);
    sync();
  }

  // i Allt: en vald möbel släpps när något annat trycks – men inte med osparade ändringar (möbler sparas med Spara, de andra direkt)
  function furnitureRelease() {
    const m = FM(card);
    if (!m || !m.turnedOn || !(m.draft || m.base)) return true;
    if (m.busy && m.busy()) return false;
    if (m.modified && m.modified()) { m.notify(`Spara eller avbryt ${(m.draft && m.draft.nameLabel) || "möbeln"} först.`); return false; }
    m.cancel(); return true;
  }

  // vägen in utifrån (snabbmenyn, F): öppna Planera → Flytta och välj sorten, eventuellt en viss sak
  async function startUp(id, ent) {
    if (!card.isAdmin() || !card._mode) return false;   // NAV-G21
    const s = SORTER.find((x) => x.id === id);
    if (!s) return edit();   // FX-f: F utan sort = redigera allt
    const ok = await card._mode.swap("planera", "putAt");
    if (ok === false) return false;
    if (!available(s)) return false;
    choose(s, () => {
      if (ent && s.id === "lamps" && card._showLamp) setTimeout(() => card._showLamp(ent), 60);
      if (ent && s.id === "symboler" && card._showEnt) setTimeout(() => card._showEnt(ent), 60);   // N4c: "Flytta symbolen" i snabbmenyn
    });
    return true;
  }
  card._move = { startUp, furnitureRelease, done: () => card._mode && card._mode.closeAll(), finish, sorter: () => SORTER.filter(available).map((s) => s.id) };

  button.addEventListener("click", () => {
    const turnedOn = button.getAttribute("aria-expanded") !== "true";
    if (!turnedOn) { gen++; for (const s of SORTER) if (active(s)) s.assign(card, false); }   // stäng = klar med att flytta (även Allt)
    button.setAttribute("aria-expanded", String(turnedOn)); choice.hidden = !turnedOn;
    if (turnedOn) { const f = choice.querySelector("button:not([hidden])"); if (f) f.focus({ preventScroll: true }); }
    sync();
  });
  rotation.addEventListener("keydown", (e) => { if (e.key === "Escape" && !choice.hidden && choice.contains(e.target) && !choice.closest(".sgark")) {   // i Planera-arket sköter arket Esc
    button.click(); button.focus({ preventScroll: true }); } });

  // NAV-N4d: Esc i Allt med inget valt avslutar alla sorter (annars hinner möbelverktyget ta Esc och stänga bara sig självt)
  rotation.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !card._moveAll || !SORTER.some(active) || (e.target.closest && e.target.closest(".sgark,.sgpanel,dialog"))) return;
    const m = FM(card);
    if (m && m.turnedOn && (m.draft || m.base || m.cornerEd)) { e.preventDefault(); e.stopImmediatePropagation(); m.esc(); return; }   // en vald möbel släpps först, med möbelverktygets eget Esc (var fokus än står)
    e.preventDefault(); e.stopImmediatePropagation();
    if (card._panel && !card._panel.hidden) { if (card._multi && card._multiDone) card._multiDone(); card._multi = null; card._multiOn = false; card._closePanel(false); card._message("Inget valt. Esc igen avslutar redigeringen."); setTimeout(() => card._message(""), 2500); return; }   // steg 1: släpp det valda
    finish();   // granskning N4d #1–2: gen++ gör att lager som laddas klart inte slår på något efteråt
  }, { capture: true });
  // granskning N4d #1: lämnar man Planera → Flytta på annat sätt (✕, lägesbyte) avbryts en pågående laddning och Allt släpps
  const iRelocate = () => !card._mode || card._mode.modeKey === "planera";   // arket håller sin egen flik; ✕ på arket byter till Styr
  card.addEventListener("sg-lage", () => { if (!iRelocate()) { gen++; if (card._moveAll) { card._moveAll = false; sync(); } } });

  // N4a: tangent F öppnar Flytta (bara admin, inte i textfält, Gå runt eller Fotoläge); Esc avslutar en pågående flytt
  rotation.addEventListener("keydown", (e) => {
    if (TEXT_FIELD.test(e.target.tagName || "") || e.target.isContentEditable) return;
    // NAV-G28: Ctrl/⌘+Z ångrar och Ctrl+Y / Ctrl+Skift+Z gör om medan Flyttläget är på (samma kö som Ångra-knappen, fn/redigera.js)
    if ((e.ctrlKey || e.metaKey) && !e.altKey && SORTER.some(active) && !e.defaultPrevented && !(e.target.closest && e.target.closest("dialog"))) {
      const l = e.key.toLowerCase(), about = l === "y" || (l === "z" && e.shiftKey);
      if (l === "z" || l === "y") { e.preventDefault(); if (about ? card._doAbout : card._undo) (about ? card._doAbout() : card._undo()); return; }
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const ongoing = SORTER.find(active);
    if (e.key === "Escape" && ongoing && !e.defaultPrevented && !(e.target.closest && e.target.closest(".sgark,.sgpanel,dialog"))) { finish(); e.preventDefault(); return; }
    if ((e.key === "e" || e.key === "E") && !e.shiftKey && !redB.hidden && card.isAdmin() && !card._gaOn && !card._photoFov && !e.defaultPrevented) { e.preventDefault(); redB.click(); return; }
    if ((e.key !== "f" && e.key !== "F") || e.shiftKey || button.hidden || !card.isAdmin() || card._gaOn || card._photoFov || !card._mode) return;
    e.preventDefault();
    startUp(null).catch((err) => console.error("sg-hus-3d: flytta", err));
  });

  new MutationObserver(sync).observe(rotation, { subtree: true, childList: true, attributes: true, attributeFilter: ["hidden", "aria-pressed"] });
  sync();
}
