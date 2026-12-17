// U6e/NAV N5 Inställningar (DESIGN-NAV §2e, NAV-6, NAV-G6, NAV-9d1): ⚙ öppnar sidopanelen (på telefon arket, fn/panel.js) som Lager, för skärmen:
//   Skärm      – namn, typ, profil och lås (admin), ladda om och rensa andra skärmar
//   Utseende   – tema, bildkvalitet och Bildläge på den här skärmen, hjälptext
//   Vila       – vila och dörrklocka, vrid huset i vila, God natt
//   Ditt hem   – PR-2b: systemen kortet hittat i HA (energi, värme …), admin bekräftar (fn/systemlista.js)
//   Avancerat  – "Dölj verktyg på den här skärmen", prestandamätare, barnvaktspanelen; admin: lagren för en annan skärm eller en typ
//   Fil och export – bara för den som inte har Planera (där ligger den för admin, N3)
// Kortets gemensamma ark (MENY, ägaren 2026-12-14): stängs det går man tillbaka till läget man kom från. Rutor mitt i bilden är bara för bekräftelser.
// Vilken skärm valen gäller (this.mal = "s:<skärmId>" | "t:<typ>") är gemensamt för flikarna.
// Sanning: funktioner.js (sg_hus_skarmar i HA). Tema och kvalitet: localStorage, YAML går före.
import { ask, assignTheme, themeChoice, saveTheme } from "./stil.js";
import { designFrom, designLast, saveDesign, assignDesign } from "./design2.js";

const LANGUAGE_CHOICE = "sg_hus_sprak", languageChoice = () => { try { return localStorage.getItem(LANGUAGE_CHOICE) || ""; } catch (e) { return ""; } };

const LIST = { id: "itemList", nameLabel: "Alla verktyg" };   // UX-PRO-3a
const TABS = [{ id: "display", ik: "tv", g: "Den här skärmen", nameLabel: "Skärm" }, { id: "appearance", ik: "sun", g: "Den här skärmen", nameLabel: "Utseende" }, { id: "idle", ik: "moon", g: "Den här skärmen", nameLabel: "Skärmsläckare" },
  { id: "home", ik: "home", g: "Huset", nameLabel: "Ditt hem" }, { id: "advanced", ik: "slider", g: "Mer", nameLabel: "Avancerat" }, { id: "fil", ik: "load", g: "Mer", nameLabel: "Fil och export" }];
const TAB_FN = { appearance: ["tips"], idle: ["idle", "vilavrid", "goodnight"], advanced: ["prestanda", "barnvakt"] };   // skärmens brytare per flik (slag "skarm"; bildlage lånas in)
const THEMES = [["auto", "Auto (följer Home Assistant)"], ["bright", "Ljust"], ["isDark", "Mörkt"]];
const CLEAR_DAYS = 30;

const CSS = `
  .sgin :is(fieldset,.fngrp){border:1px solid var(--sg-kant-svag);border-radius:var(--sg-r);margin:12px 0 0;padding:4px 10px 8px;min-width:0}
  .sgin legend{font-weight:700;padding:0 4px;color:var(--sg-text-2)}
  .sgin [hidden]{display:none!important}
  .sgin fieldset>.fnrad:first-of-type{border-top:0}
  .sgin .fnval>:is(select,input){flex:1 1 12ch;min-width:0}
  .sgin details{border-bottom:1px solid var(--sg-linje)}
  .sgin summary{display:flex;align-items:center;gap:8px;min-height:48px;cursor:pointer;list-style:none;font-weight:600}
  .sgin summary::-webkit-details-marker{display:none}
  .sgin summary::before{content:"▸";width:1em;color:var(--sg-text-3)}
  .sgin details[open]>summary::before{content:"▾"}
  .sgin summary:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:-2px}
  .sgin .ovrad{margin:8px 0 0!important;flex-wrap:wrap}
  .sgin .verktyg{display:flex;flex-direction:column;align-items:stretch;padding:0;margin:12px 0 0;background:none}
  .sgin .verktyg button,.sgin .inpa{padding:8px 14px}
  .sgin h3{margin:14px 0 4px;font-size:var(--sg-fs)}
  .sgin dl{margin:8px 0 0} .sgin dt{font-weight:600;margin-top:6px} .sgin dd{margin:0;color:var(--sg-text-2)}
`;
import { esc, styleEl } from "../oversikt.js";
import { drawList, listMain, mountList } from "./verktygslista.js";
// en brytarrad (samma för funktioner, lås och dölj verktyg)
const vxl = (a, nameLabel, turnedOn, b) => `<label class="fnrad"><input type="checkbox" role="switch" ${a}><span><span class="fnn">${nameLabel}</span><span class="fnpa" aria-hidden="true">${turnedOn}</span><span class="fnb">${b}</span></span></label>`;
const small = (s) => String(s).toLocaleLowerCase("sv");

export class Settings {
  // o = { lsKval, kvalNamn } ur kortet
  constructor(k, o) { this.k = k; this.o = o; this.goal = null; this.lan = []; this.inner = null; this.tab = LIST.id; this.isOpen = new Set(); }

  mount(rotation) { const st = styleEl(CSS); rotation.appendChild(st); mountList(rotation); }
  get panel() { return this.k._sheet; }
  get open() { const v = this.panel && this.panel.v; return !!v && v.id === "settings"; }
  get button() { return this.k.shadowRoot.querySelector(".fnk"); }

  openUp(tab) {
    const F = this.k._fn; if (!F) return;
    this.goal = this.goal || "s:" + F.display.id;
    // NAV N3: Fil och export ligger i Planera för admin; här bara för den som inte har Planera
    const fl = TABS.filter((x) => x.id !== "fil" || !F.admin); if (fl.length > 1) fl.unshift(LIST);
    if (!fl.some((x) => x.id === (tab || this.tab))) { tab = null; this.tab = fl[0].id; }
    return this.panel.openUpOver(this.button, {
      id: "settings", title: "Inställningar", itemList: fl[0] === LIST, tabs: fl, tab: tab || this.tab,
      draw: (el, f) => this.draw(el, f), close: () => { if (this._sab) this._sab.abort(); this.giveBack(); this.inner = null; },
    });
  }
  close(silent) { return this.open ? this.panel.close({ silent }) : Promise.resolve(true); }
  status(t) { if (this.open) this.panel.status(t); }
  goalObj() { const [t, v] = (this.goal || "").split(":"); return t === "t" ? { type: v } : { display: v }; }
  own() { return this.goalObj().display === this.k._fn.display.id; }
  q(s) { return this.inner && this.inner.querySelector(s); }

  // kortets egna element visas i dialogen medan fliken är öppen (samma mönster som fn/lageark.js)
  borrow(el, goal) { if (!el) return false; this.lan.push({ el, parentEl: el.parentNode, next: el.nextSibling }); goal.appendChild(el); return true; }
  giveBack() {
    for (const l of this.lan.reverse()) if (l.el.isConnected && l.parentEl) l.parentEl.insertBefore(l.el, l.next && l.next.parentNode === l.parentEl ? l.next : null);
    this.lan = [];
  }

  draw(el, tab) {
    const F = this.k._fn;
    this.giveBack(); this.tab = tab;
    if (!F.admin) this.goal = "s:" + F.display.id;
    const d = (this.inner = document.createElement("div")); d.className = "sgin";
    if (!el._sgInEsc) {   // UX-PRO-3a: Esc i ett val = till listan
      el._sgInEsc = true;
      el.addEventListener("keydown", (e) => {
        if (e.key !== "Escape" || !this.open || e.defaultPrevented || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || !this.panel.v || !this.panel.v.returnTo) return;
        e.preventDefault(); e.stopPropagation(); this.panel.v.returnTo();
      });
    }
    if (tab === LIST.id) { el.replaceChildren(d); drawList(this.panel, this.k._hass, (this.panel.v.tabs || []).filter((f) => f !== LIST), d, "Val i Inställningar"); listMain(this.panel, this.k._hass, tab, "Inställningar", "Inställningar"); return; }
    d.innerHTML = ({ appearance: () => this.appearanceTab(), idle: () => this.idleTab(), home: () => `<div class="inhem" aria-live="polite"><p class="fnom">Letar i ditt hem …</p></div>`, advanced: () => this.advancedTab(), fil: () => this.filHtml() }[tab] || (() => this.displayHtml()))();
    el.replaceChildren(d);
    const home = this.q(".inhem");
    if (home) import("./systemlista.js").then((m) => new m.SystemList(this.k, { status: (t) => this.status(t), close: () => this.close(true) }).mount(home))
      .catch((e) => { console.error("sg-hus-3d: systemlista.js", e); home.innerHTML = `<p class="fnom">Listan kunde inte laddas. Ladda om sidan.</p>`; });
    const sel = this.q("#fnmal"); if (sel) sel.value = this.goal;
    const bl = this.q(".inbild"); if (bl && !this.borrow(this.k.shadowRoot.querySelector('.ovrad[data-fn="bildlage"]'), bl)) bl.remove();
    const sn = this.q(".insnabb"); if (sn) import("./snabbrender.js").then((m) => m.button(this, sn)).catch((e) => console.error("sg-hus-3d: snabbrender.js", e));
    const lj = this.q(".inljus"); if (lj) import("./ljuslage.js").then((m) => m.mount(this, lj)).catch((e) => console.error("sg-hus-3d: ljuslage.js", e));
    const view = this.q(".invy"); if (view) import("./vilotavla.js").then((m) => m.panel(this, view)).catch((e) => console.error("sg-hus-3d: vilotavla.js", e));
    const fi = this.q(".infil"); if (fi) this.borrow(this.k.shadowRoot.querySelector(".verktyg"), fi);
    d.addEventListener("toggle", (e) => { const g = e.target.dataset.grp; if (g) this.isOpen[e.target.open ? "add" : "delete"](g); }, true);
    d.addEventListener("change", (e) => this.others(e));
    d.addEventListener("click", (e) => this.click(e));
    d.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.id === "fnnamn") { e.preventDefault(); const b = this.q('[data-fn="dop"]'); if (b) b.click(); } });
    this.update();
    listMain(this.panel, this.k._hass, tab, "Inställningar", "Inställningar");
  }
  redraw(focus, txt) {
    if (!this.open) return;
    const a = this.k.shadowRoot.activeElement, i = this.panel.surface.querySelector(".sgark-inre"), y = i.scrollTop, indoor = a && i.contains(a);
    this.panel.drawInner(); i.scrollTop = y;
    const f = focus && this.q(focus);
    if (f) f.focus({ preventScroll: true });
    else if (indoor) { const t = this.panel.surface.querySelector('[role=tab][aria-selected="true"]') || this.panel.surface.querySelector("h2"); if (t) t.focus({ preventScroll: true }); }   // fokus faller inte ur dialogen
    if (txt) this.status(txt);
  }
  // valen ändrades (här, på en annan skärm eller av en hjälpare); profilByte: profilen är en annan än sist
  changed(profileSwap) { if (!this.open) return; if (profileSwap) this.redraw(); else this.update(); }

  // ---------- byggstenar ----------
  displayChoice() {   // vilken skärm valen gäller (bara admin kan välja en annan)
    const L = this.k._fnLib, F = this.k._fn, goal = this.goalObj(), own = this.own(), typeName = Object.fromEntries(L.TYPES);
    if (!F.admin) return `<p class="fnom">Valen gäller bara den här skärmen och sparas i den här webbläsaren.</p>`;
    const others = Object.entries(F.data.displays || {}).filter(([id]) => id !== F.display.id).sort((a, b) => String(a[1].nameLabel).localeCompare(String(b[1].nameLabel), "sv"));
    const date = (d) => { const t = Date.parse(d); return isNaN(t) ? "" : `, sedd ${new Date(t).toLocaleDateString(globalThis.sgLoc || "sv-SE", { day: "numeric", month: "short" })}`; };
    return `<div class="fnval"><label for="fnmal">Gäller:</label><select id="fnmal">
        <option value="s:${esc(F.display.id)}">Den här skärmen – ${esc(F.nameLabel())}</option>
        ${others.length ? `<optgroup label="Andra skärmar">${others.map(([id, x]) => `<option value="s:${esc(id)}">${esc(x.nameLabel || id)} (${esc(typeName[x.type] || x.type || "?")}${date(x.latest_seen)})</option>`).join("")}</optgroup>` : ""}
        <optgroup label="Standard för alla skärmar av typen">${L.TYPES.map(([t, n]) => `<option value="t:${t}">${n} (standard)</option>`).join("")}</optgroup>
      </select></div>
      <p class="fnom">${goal.type ? `Gäller alla skärmar av typen ${esc(small(typeName[goal.type]))} som inte har egna val. Sparas i HA.`
        : own ? `<strong style="overflow-wrap:anywhere">${esc(F.nameLabel())}</strong> <span>Sparas i HA.</span>` : `Sparas i HA och slår igenom på ${esc(F.nameLabel(goal.display))} inom två minuter.`}</p>`;
  }
  breaker(f) {
    const k = this.k, L = k._fnLib;
    return vxl(`data-id="${f.id}"`, esc(f.nameLabel), "", `${esc(f.description)} · ${esc(L.costText(f.cost))}${f.admin ? " · bara admin" : ""}${f.modelRef && k._data && k._data.drawn ? " · av: gäller bara husmodellen, inte det ritade huset" : ""}<span class="fnx"></span>`);
  }
  fnList() { const F = this.k._fn; return this.k._fnLib.FEATURES.filter((f) => (!f.admin || F.admin) && F.fits(f)); }   // det som inte passar huset syns inte (LG-3)
  tabFn(tab) { const ids = TAB_FN[tab] || []; return this.fnList().filter((f) => ids.includes(f.id)).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)); }
  slopeDir(id, heading, inner) { return `<details class="fngrp" data-grp="${id}"${this.isOpen.has(id) ? " open" : ""}><summary>${heading}</summary>${inner}</details>`; }
  breakerField(legend, fs) { return fs.length ? `<fieldset><legend>${esc(legend)}</legend>${fs.map((f) => this.breaker(f)).join("")}</fieldset>` : ""; }

  // ---------- flikarna ----------
  displayHtml() {
    const L = this.k._fnLib, F = this.k._fn, goal = this.goalObj(), own = this.own(), x = goal.display && (F.data.displays || {})[goal.display];
    if (!F.admin) {   // icke-admin: visa vad som gäller, ingen knapp som inte gör något (G8/G9)
      const P = L.PROFILER[F.profile()] || L.PROFILER.alla, typeName = Object.fromEntries(L.TYPES);
      return `${this.displayChoice()}<dl><dt>Namn</dt><dd>${esc(F.nameLabel())}</dd><dt>Typ</dt><dd>${esc(typeName[F.type()] || F.type())}</dd><dt>Profil</dt><dd>${esc(P.nameLabel)}${P.desc ? ` – ${esc(P.desc)}` : ""}</dd></dl>
        <p class="fnom">Namn, typ, profil och lås ställs in av admin.</p>`;
    }
    let h = this.displayChoice();
    if (x) h += this.slopeDir("dop", "Namn och typ", `<div class="fnval"><label for="fnnamn">Namn:</label><input id="fnnamn" maxlength="40" value="${esc(x.nameLabel || "")}" autocomplete="off"></div>
      <div class="fnval"><label for="fntyp">Typ:</label><select id="fntyp">${L.TYPES.map(([t, n]) => `<option value="${t}"${x.type === t ? " selected" : ""}>${n}</option>`).join("")}</select></div>
      <div class="fnval"><button type="button" data-fn="dop">Spara namn och typ</button>${own ? "" : `<button type="button" data-fn="forget">Glöm skärmen</button>`}</div>`);
    if (goal.display) {
      const l = F.displayRead(goal.display), rad = (id, nameLabel, txt) => vxl(`data-las="${id}"${l[id] ? " checked" : ""}`, nameLabel, l[id] ? "PÅ" : "AV", txt);
      h += this.profileHtml(goal.display) + `<fieldset><legend>Lås på skärmen</legend>${rad("only", "Bara visa", "Skärmen visar allt men styr ingenting.")}${rad("angle", "Lås vinkeln", "Huset går att flytta och zooma men inte vrida.")}</fieldset>`;
    } else h += `<p class="fnom">Profil och lås ställs in per skärm. Välj en skärm ovan.</p>`;
    const old = this.oldDisplays().length;
    h += this.slopeDir("snabb", "Snabbkortets bild", `<div class="insnabb"></div>`);   // SK-21c4: innehållet ur fn/snabbrender.js (lat-laddad, bara admin)
    return h + this.slopeDir("others", "Andra skärmar", `<p class="fnom">Laddar om huset på alla andra skärmar som är öppna. En skärm som används väntar tills den varit orörd i en halv minut och inget är osparat.</p><div class="fnval"><button type="button" data-fn="laddaom">Ladda om de andra skärmarna</button></div>
      <p class="fnom">${old ? `${old} ${old === 1 ? "skärm" : "skärmar"} har inte setts på ${CLEAR_DAYS} dagar. En skärm som öppnas igen registreras på nytt och får typens standardval.` : `Alla skärmar har setts de senaste ${CLEAR_DAYS} dagarna.`}</p>
      ${old ? `<div class="fnval"><button type="button" data-fn="clear">Rensa skärmar som inte setts på ${CLEAR_DAYS} dagar (${old})</button></div>` : ""}`);
  }
  // NAV-G6: skärmar som inte setts på RENSA_DAGAR dagar (aldrig den här). Utan datum räknas bara skärmar utan egna val.
  oldDisplays() {
    const F = this.k._fn, limit = Date.now() - CLEAR_DAYS * 864e5;
    return Object.entries(F.data.displays || {}).filter(([id, x]) => {
      if (id === F.display.id || !x) return false;
      const t = Date.parse(x.latest_seen);
      return isNaN(t) ? !(x.features || x.view || x.read || x.profile) : t < limit;
    }).map(([id]) => id);
  }

  appearanceTab() {
    const own = this.own();
    return this.displayChoice() + (own ? this.appearanceHtml() : `<p class="fnom">Tema, bildkvalitet och Bildläge ställs in på själva skärmen.</p>`) +
      this.breakerField("Hjälptext", this.tabFn("appearance")) +
      `<details><summary>Så styr du bilden</summary><p class="fnom">${esc(this.k.shadowRoot.querySelector(".tips").textContent)}</p></details>`;
  }
  // tema, bildkvalitet och Bildläge gäller webbläsaren; YAML (tema:, quality:) låser valet.
  appearanceHtml() {
    const k = this.k, c = k._config || {}, N = this.o.qualityName, yt = c.theme && small(c.theme) !== "auto", yk = c.quality && c.quality !== "auto", pointAt = matchMedia("(pointer:coarse)").matches;
    let v = "auto"; try { v = localStorage.getItem(this.o.lsQuality) || "auto"; } catch (e) { /* privat läge */ }
    const tv = yt ? k.getAttribute("data-tema") : themeChoice(), choice = (l, now) => l.map(([id, n]) => `<option value="${id}"${id === now ? " selected" : ""}>${esc(n)}</option>`).join("");
    const kv = Object.entries(N).map(([id, n]) => [id, n + (id === "auto" ? ` (nu ${N[k._q] || "?"})` : id === "ultra" && pointAt ? " – tung på plattan" : "")]);
    return `<fieldset><legend>Utseende på den här skärmen</legend>
      <div class="fnval"><label for="fntema">Tema:</label><select id="fntema"${yt ? " disabled" : ""}>${choice(THEMES, tv)}</select></div>
      ${yt ? `<p class="fnom">Temat är låst i kortets inställningar (YAML).</p>` : ""}
      <div class="fnval"><label for="fnsprak">Språk:</label><select id="fnsprak">${choice([["", "Som Home Assistant"], ["sv", "Svenska"], ["en", "English"]], languageChoice())}</select></div>
      ${this.designHtml()}
      <div class="fnval"><label for="fnkval">Bildkvalitet:</label><select id="fnkval"${yk ? " disabled" : ""}>${choice(kv, yk ? c.quality : v)}</select></div>
      <p class="fnom">${yk ? "Låst i kortets inställningar (YAML)." : "Ultra: verkliga ytor, himmelsljus, mjuka skuggor och skuggning i hörn – för datorn."} Nu: ${esc(N[k._q] || "?")}.</p>
      <div class="inljus"></div>
      <div class="inbild"></div></fieldset>`;
  }
  // PR-2: designflaggan. N12: nya designen är standard, så valet syns för alla som har den (och för administratörer annars).
  designHtml() {
    const k = this.k, c = k._config || {}, d = designFrom(c), last = designLast(c);
    if (!(k.isAdmin && k.isAdmin()) && d !== "2") return "";
    return `<div class="fnval"><label for="fndesign">Utseende:</label><select id="fndesign"${last ? " disabled" : ""}>${[["2", "Nytt (standard)"], ["1", "Tidigare utseende"]].map(([id, n]) => `<option value="${id}"${id === d ? " selected" : ""}>${n}</option>`).join("")}</select></div>
      <p class="fnom">${last ? "Låst i kortets inställningar (YAML)." : "Gäller den här webbläsaren. Det tidigare utseendet finns kvar en tid; välj Nytt för att gå tillbaka."}</p>`;
  }
  idleTab() {
    const fs = this.tabFn("idle"), F = this.k._fn;
    return this.displayChoice() + `<p class="fnom">För väggplattan: vad skärmen gör när ingen rör den, och på kvällen.</p>` + (this.own() ? `<fieldset><legend>Ljus</legend><div class="inljus"></div></fieldset>` : "") + (this.breakerField("Vila", fs) || `<p class="fnom">Inget att ställa in här för den här skärmen.</p>`) + (F.admin ? `<div class="invy"></div>` : "");
  }
  advancedTab() {
    const F = this.k._fn, own = this.own(), goal = this.goalObj();
    let h = this.displayChoice();
    // "Dölj verktyg på den här skärmen" (§2e): den enda vägen att ta bort ett verktyg, sparas i skärmens vy
    if (own) {
      const hide = F.view().hide, vl = F.viewLast(), vs = this.fnList().filter((f) => f.kind === "tools");
      const rad = (f) => {
        const yaml = F.last(f.id) === "yaml", isVisible = !yaml && !hide.includes(f.id), read = yaml ? "Låst i kortets inställningar (YAML)" : vl ? "Låst av admin" : "";
        return vxl(`data-dolj="${f.id}"${isVisible ? " checked" : ""}${read ? " disabled" : ""}`, esc(f.nameLabel), isVisible ? "VISAS" : "DOLT", esc((this.k._fnLib.TOOLS_TEXT || {})[f.id] || f.description) + (read ? ` · ${read}` : ""));
      };
      h += `<fieldset><legend>Dölj verktyg på den här skärmen</legend><p class="fnom">Stäng av ett verktyg för en renare skärm, till exempel en väggplatta. Det går att slå på igen här.</p>${vs.map(rad).join("")}</fieldset>`;
    } else h += `<p class="fnom">Verktyg döljs på själva skärmen, under Avancerat.</p>`;
    h += this.breakerField("Övrigt", this.tabFn("advanced"));
    // lagren för en annan skärm eller en typ (för den här skärmen ligger de i Lagerpanelen)
    if (F.admin) {
      const layer = this.fnList().filter((f) => f.kind === "layer"), G = this.k._fnLib.LAYER_GROUPS;
      h += own ? `<p class="fnom">Lagren på den här skärmen väljer du i Lagerpanelen (knappen Lager i bilden). Välj en annan skärm eller en typ under Gäller för att ställa in dess lager.</p>`
        : `<fieldset><legend>Lager från start på ${esc(goal.type ? `alla skärmar av typen ${small(Object.fromEntries(this.k._fnLib.TYPES)[goal.type])}` : F.nameLabel(goal.display))}</legend>${G.map((g) => { const fs = layer.filter((f) => f.layerGroup === g.id); return fs.length ? `<h3>${esc(g.nameLabel)}</h3>${fs.map((f) => this.breaker(f)).join("")}` : ""; }).join("")}</fieldset>`;
    }
    return h;
  }
  profileHtml(displayId) {
    const L = this.k._fnLib, F = this.k._fn, x = (F.data.displays || {})[displayId] || {}, own = displayId === F.display.id, via = own ? F.profileVia() : "";
    const selected = own ? F.profileGround() : (L.PROFILER[x.profile] ? x.profile : "alla"), room = F.kidRoom(displayId);
    let h = `<fieldset class="fnprofil"><legend>Profil för skärmen</legend><div class="fnval"><label for="fnprof">Profil:</label>
      <select id="fnprof"${via === "yaml" ? " disabled" : ""}>${Object.entries(L.PROFILER).map(([id, P]) => `<option value="${id}"${id === selected ? " selected" : ""}>${esc(P.nameLabel)}</option>`).join("")}</select></div>
      <p class="fnom">${esc((L.PROFILER[selected] || {}).desc || "Allt som är påslaget på skärmen.")}${via === "yaml" ? " Låst i kortets inställningar (YAML)." : via === "hjalpare" ? " Barnvaktsläget är påslaget i HA för alla plattor." : ""} Plattans eget konto kan inte byta profil.</p>`;
    if (selected === "barn") h += `<div class="fnrum" role="group" aria-label="Barnets rum">${this.k._data.roomGroups.map((g) => `<label class="fnrad"><input type="checkbox" data-rum="${esc(g.id)}"${room.includes(g.id) ? " checked" : ""}><span class="fnn">${esc(g.nameLabel)}</span></label>`).join("")}</div>`;
    if (own && F.profileGround() !== "alla") h += `<div class="fnval"><button type="button" data-fn="fullt">${F.profile() === "alla" ? "Tillbaka till profilen nu" : "Fullt läge i 10 minuter"}</button></div>`;
    return h + `</fieldset>`;
  }

  filHtml() {
    const F = this.k._fn;
    if (!F.active("export")) return `<p class="fnom">Här kan du spara huset som fil. Det är avstängt på den här skärmen${F.last("export") === "yaml" ? " i kortets inställningar (YAML)." : ". Slå på det under Avancerat → Dölj verktyg på den här skärmen."}</p>`;
    return `<dl><dt>3D-modellen (.glb)</dt><dd>Huset som det ser ut nu, för till exempel Blender eller Windows 3D-visare.</dd>
      <dt>Tvillingfilen (.json)</dt><dd>Namn, möbler, placeringar, kameror och värme. Bra som säkerhetskopia${F.admin ? ", och går att läsa in igen" : ""}.</dd>${F.admin ? "<dt>Ångra ändringar</dt><dd>De 20 senaste ändringarna av huset från alla skärmar, och det som tagits bort de senaste 30 dagarna.</dd>" : ""}</dl><div class="infil"></div>`;
  }

  // ---------- lägen och ändringar ----------
  update() {
    if (!this.inner) return;
    const F = this.k._fn, goal = this.goalObj(), own = this.own(), P = this.k._fnLib.PROFILER;
    const ann = goal.display && F.data.displays && F.data.displays[goal.display], profId = own ? F.profile() : ann && ann.profile;
    for (const i of this.inner.querySelectorAll("input[data-id]")) {
      const id = i.dataset.id;
      // profilen styr (GENOMGANG #20): "pa" = alltid PÅ, utanför "tillat" = AV, båda spärrade – panelen visar det som faktiskt gäller
      const prof = profId && P[profId], always = !!(prof && (prof.turnedOn || []).includes(id)), saver = !!(prof && (prof.turnedOn || prof.allow) && !always && !(prof.allow || []).includes(id));
      const turnedOn = always ? true : saver ? false : goal.type ? F.varde(id, null, goal.type) : F.varde(id, goal.display);
      const last = own && F.last(id), error = own && F.error.has(id);
      i.checked = turnedOn; i.disabled = !!last || always || saver;
      const rad = i.closest(".fnrad");
      rad.querySelector(".fnpa").textContent = turnedOn ? "PÅ" : "AV";
      rad.querySelector(".fnx").textContent = always ? ` · Alltid på i profilen ${prof.nameLabel}` : saver ? ` · Spärrad i profilen ${prof.nameLabel}` : last === "yaml" ? " · Låst i kortets inställningar (YAML)" : last ? " · Låst av admin" : error ? " · Kunde inte laddas – ladda om sidan" : "";
    }
  }

  async others(e) {
    const t = e.target, k = this.k, F = k._fn;
    if (t.id === "fnprof" || t.dataset.rum) {
      const goal = this.goalObj(), p = this.q("#fnprof").value, room = [...this.inner.querySelectorAll(".fnrum input[data-rum]:checked")].map((i) => i.dataset.rum);
      const focus = t.dataset.rum ? `[data-rum="${CSS.escape(t.dataset.rum)}"]` : "#fnprof";
      this.status("Sparar …");
      try {
        await F.assignProfile(goal.display, p, p === "barn" && !t.dataset.rum && !room.length ? F.kidGroups().map((g) => g.id) : room);
        this.redraw(focus, `Profil ${k._fnLib.PROFILER[p].nameLabel} sparad i HA.`);
      } catch (x) { console.error("sg-hus-3d: profil", x); this.redraw(focus, "Kunde inte spara profilen i HA. Den är oförändrad."); }
      return;
    }
    if (t.dataset.las) {
      const goal = this.goalObj(), what = t.dataset.las, turnedOn = t.checked; this.status("Sparar …");
      try { await F.assignRead(goal.display, what, turnedOn); this.redraw(`[data-las="${what}"]`, `${what === "only" ? "Bara visa" : "Lås vinkeln"} ${turnedOn ? "på" : "av"}. Sparat i HA.`); }
      catch (x) { console.error("sg-hus-3d: skärmlås", x); this.redraw(`[data-las="${what}"]`, "Kunde inte spara i HA. Valet är oförändrat."); }
      return;
    }
    if (t.dataset.dolj) {
      const id = t.dataset.dolj, isVisible = t.checked, f = k._fnLib.FEATURES.find((x) => x.id === id); this.status("Sparar …");
      try {
        await F.assignView((v) => { v.hide = v.hide.filter((x) => x !== id); if (!isVisible) v.hide.push(id); });
        this.redraw(`[data-dolj="${id}"]`, `${f.nameLabel} ${isVisible ? "visas" : "dolt"} på den här skärmen.${F.admin ? " Sparat i HA." : ""}`);
      } catch (x) { console.error("sg-hus-3d: dölj verktyg", x); this.redraw(`[data-dolj="${id}"]`, "Kunde inte spara. Valet är oförändrat."); }
      return;
    }
    if (t.id === "fnsprak") { try { t.value ? localStorage.setItem(LANGUAGE_CHOICE, t.value) : localStorage.removeItem(LANGUAGE_CHOICE); } catch (e2) { return this.status("Går inte att spara i den här webbläsaren."); } location.reload(); return; }
    if (t.id === "fntema") { saveTheme(t.value); assignTheme(k, k._hass, k._config); this.status(`Tema: ${t.selectedOptions[0].textContent}.`); return; }
    if (t.id === "fndesign") { saveDesign(t.value === "2"); assignDesign(k, k._config); this.status(`Utseende: ${t.selectedOptions[0].textContent}.`); return; }
    if (t.id === "fnkval") { this.status("Byter bildkvalitet …"); k._qualitySwap(t.value); return; }
    if (t.id === "fnmal") { this.goal = t.value; this.redraw("#fnmal"); return; }
    if (!t.dataset.id) return;
    const f = k._fnLib.FEATURES.find((x) => x.id === t.dataset.id);
    this.status("Sparar …");
    try {
      const var_ = await F.assign(f.id, t.checked, this.goalObj());
      this.status(`${f.nameLabel} ${t.checked ? "på" : "av"}. ${var_ === "lokalt" ? "Sparat på den här skärmen." : "Sparat i HA."}`);
    } catch (x) {
      console.error("sg-hus-3d: spara funktionsval", x);
      this.status(`Kunde inte spara (${x && x.message ? x.message : "fel"}). Valet är oförändrat.`);
    }
    this.update();   // visar det som gäller, även när det inte gick att spara
  }
  qualityDone(nameLabel) { if (this.open) this.redraw("#fnkval", `Bildkvalitet ${nameLabel}.`); }

  async click(e) {
    const b = e.target.closest("button[data-fn]"); if (!b) return;
    const F = this.k._fn, goal = this.goalObj(), what = b.dataset.fn;
    try {
      if (what === "fullt") { await F.fullMode(F.profile() !== "alla"); this.redraw('[data-fn="fullt"]', F.profile() === "alla" ? "Fullt läge i 10 minuter, sedan tillbaka till profilen." : "Tillbaka till profilen."); }
      if (what === "dop") { await F.dop(goal.display, this.q("#fnnamn").value, this.q("#fntyp").value); this.redraw('[data-fn="dop"]', "Namn och typ sparade i HA."); }
      if (what === "laddaom") { const t = Date.now(); this.k._reloadOwn = t; await this.k._others("sg_ladda_om", () => ({ write: { t } })); this.status("Skickat. De andra skärmarna laddas om när de är lediga."); }
      if (what === "clear") {
        const ids = this.oldDisplays(); if (!ids.length) return;
        if (!(await ask(this.k, { title: `Rensa ${ids.length} ${ids.length === 1 ? "skärm" : "skärmar"}?`, text: `Skärmar som inte setts på ${CLEAR_DAYS} dagar tas bort ur listan, med sina egna val. En skärm som öppnas igen registreras på nytt med typens standardval. Den här skärmen rörs inte.`, ja: "Rensa", dangerous: true }))) return;
        const n = await F.clear(ids); if (ids.includes(goal.display)) this.goal = "s:" + F.display.id;
        this.redraw("#fnmal", `${n} ${n === 1 ? "skärm" : "skärmar"} rensade.`);
      }
      if (what === "forget") {
        const nameLabel = F.nameLabel(goal.display);
        if (!(await ask(this.k, { title: `Glömma ${nameLabel}?`, text: "Skärmen får typens standardval tills den registreras igen.", ja: "Glöm skärmen", dangerous: true }))) return;
        await F.forget(goal.display); this.goal = "s:" + F.display.id; this.redraw("#fnmal", `${nameLabel} borttagen.`);
      }
    } catch (x) { console.error("sg-hus-3d: inställningar", x); this.status("Kunde inte spara i HA. Försök igen."); }
  }
}
