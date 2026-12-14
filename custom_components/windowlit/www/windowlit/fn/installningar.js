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
import { fraga, sattTema, temaVal, sparaTema } from "./stil.js";
import { designFran, designLast, sparaDesign, sattDesign } from "./design2.js";

const LISTA = { id: "lista", namn: "Alla verktyg" };   // UX-PRO-3a
const FLIKAR = [{ id: "skarm", ik: "tv", g: "Den här skärmen", namn: "Skärm" }, { id: "utseende", ik: "sol", g: "Den här skärmen", namn: "Utseende" }, { id: "vila", ik: "mane", g: "Den här skärmen", namn: "Vila" },
  { id: "hem", ik: "hem", g: "Huset", namn: "Ditt hem" }, { id: "avancerat", ik: "reglage", g: "Mer", namn: "Avancerat" }, { id: "fil", ik: "ladda", g: "Mer", namn: "Fil och export" }];
const FLIK_FN = { utseende: ["tips"], vila: ["vila", "vilavrid", "godnatt"], avancerat: ["prestanda", "barnvakt"] };   // skärmens brytare per flik (slag "skarm"; bildlage lånas in)
const TEMAN = [["auto", "Auto (följer Home Assistant)"], ["ljust", "Ljust"], ["morkt", "Mörkt"]];
const RENSA_DAGAR = 30;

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
import { esc, stilEl } from "../oversikt.js";
import { ritaLista, listaHuvud, monteraLista } from "./verktygslista.js";
// en brytarrad (samma för funktioner, lås och dölj verktyg)
const vxl = (a, namn, pa, b) => `<label class="fnrad"><input type="checkbox" role="switch" ${a}><span><span class="fnn">${namn}</span><span class="fnpa" aria-hidden="true">${pa}</span><span class="fnb">${b}</span></span></label>`;
const liten = (s) => String(s).toLocaleLowerCase("sv");

export class Installningar {
  // o = { lsKval, kvalNamn } ur kortet
  constructor(k, o) { this.k = k; this.o = o; this.mal = null; this.lan = []; this.inre = null; this.flik = LISTA.id; this.oppet = new Set(); }

  montera(rot) { const st = stilEl(CSS); rot.appendChild(st); monteraLista(rot); }
  get panel() { return this.k._ark; }
  get oppen() { const v = this.panel && this.panel.v; return !!v && v.id === "installningar"; }
  get knapp() { return this.k.shadowRoot.querySelector(".fnk"); }

  oppna(flik) {
    const F = this.k._fn; if (!F) return;
    this.mal = this.mal || "s:" + F.skarm.id;
    // NAV N3: Fil och export ligger i Planera för admin; här bara för den som inte har Planera
    const fl = FLIKAR.filter((x) => x.id !== "fil" || !F.admin); if (fl.length > 1) fl.unshift(LISTA);
    if (!fl.some((x) => x.id === (flik || this.flik))) { flik = null; this.flik = fl[0].id; }
    return this.panel.oppnaOver(this.knapp, {
      id: "installningar", titel: "Inställningar", lista: fl[0] === LISTA, flikar: fl, flik: flik || this.flik,
      rita: (el, f) => this.rita(el, f), stang: () => { if (this._sab) this._sab.abort(); this.aterlamna(); this.inre = null; },
    });
  }
  stang(tyst) { return this.oppen ? this.panel.stang({ tyst }) : Promise.resolve(true); }
  status(t) { if (this.oppen) this.panel.status(t); }
  malObj() { const [t, v] = (this.mal || "").split(":"); return t === "t" ? { typ: v } : { skarm: v }; }
  egen() { return this.malObj().skarm === this.k._fn.skarm.id; }
  q(s) { return this.inre && this.inre.querySelector(s); }

  // kortets egna element visas i dialogen medan fliken är öppen (samma mönster som fn/lageark.js)
  lana(el, mal) { if (!el) return false; this.lan.push({ el, foralder: el.parentNode, nasta: el.nextSibling }); mal.appendChild(el); return true; }
  aterlamna() {
    for (const l of this.lan.reverse()) if (l.el.isConnected && l.foralder) l.foralder.insertBefore(l.el, l.nasta && l.nasta.parentNode === l.foralder ? l.nasta : null);
    this.lan = [];
  }

  rita(el, flik) {
    const F = this.k._fn;
    this.aterlamna(); this.flik = flik;
    if (!F.admin) this.mal = "s:" + F.skarm.id;
    const d = (this.inre = document.createElement("div")); d.className = "sgin";
    if (!el._sgInEsc) {   // UX-PRO-3a: Esc i ett val = till listan
      el._sgInEsc = true;
      el.addEventListener("keydown", (e) => {
        if (e.key !== "Escape" || !this.oppen || e.defaultPrevented || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || !this.panel.v || !this.panel.v.tillbaka) return;
        e.preventDefault(); e.stopPropagation(); this.panel.v.tillbaka();
      });
    }
    if (flik === LISTA.id) { el.replaceChildren(d); ritaLista(this.panel, this.k._hass, (this.panel.v.flikar || []).filter((f) => f !== LISTA), d, "Val i Inställningar"); listaHuvud(this.panel, this.k._hass, flik, "Inställningar", "Inställningar"); return; }
    d.innerHTML = ({ utseende: () => this.utseendeFlik(), vila: () => this.vilaFlik(), hem: () => `<div class="inhem" aria-live="polite"><p class="fnom">Letar i ditt hem …</p></div>`, avancerat: () => this.avanceratFlik(), fil: () => this.filHtml() }[flik] || (() => this.skarmHtml()))();
    el.replaceChildren(d);
    const hem = this.q(".inhem");
    if (hem) import("./systemlista.js").then((m) => new m.SystemLista(this.k, { status: (t) => this.status(t), stang: () => this.stang(true) }).montera(hem))
      .catch((e) => { console.error("sg-hus-3d: systemlista.js", e); hem.innerHTML = `<p class="fnom">Listan kunde inte laddas. Ladda om sidan.</p>`; });
    const sel = this.q("#fnmal"); if (sel) sel.value = this.mal;
    const bl = this.q(".inbild"); if (bl && !this.lana(this.k.shadowRoot.querySelector('.ovrad[data-fn="bildlage"]'), bl)) bl.remove();
    const sn = this.q(".insnabb"); if (sn) import("./snabbrender.js").then((m) => m.knapp(this, sn)).catch((e) => console.error("sg-hus-3d: snabbrender.js", e));
    const vy = this.q(".invy"); if (vy) import("./vilotavla.js").then((m) => m.panel(this, vy)).catch((e) => console.error("sg-hus-3d: vilotavla.js", e));
    const fi = this.q(".infil"); if (fi) this.lana(this.k.shadowRoot.querySelector(".verktyg"), fi);
    d.addEventListener("toggle", (e) => { const g = e.target.dataset.grp; if (g) this.oppet[e.target.open ? "add" : "delete"](g); }, true);
    d.addEventListener("change", (e) => this.andra(e));
    d.addEventListener("click", (e) => this.klick(e));
    d.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.id === "fnnamn") { e.preventDefault(); const b = this.q('[data-fn="dop"]'); if (b) b.click(); } });
    this.uppdatera();
    listaHuvud(this.panel, this.k._hass, flik, "Inställningar", "Inställningar");
  }
  omrita(fokus, txt) {
    if (!this.oppen) return;
    const a = this.k.shadowRoot.activeElement, i = this.panel.yta.querySelector(".sgark-inre"), y = i.scrollTop, inne = a && i.contains(a);
    this.panel.ritaInre(); i.scrollTop = y;
    const f = fokus && this.q(fokus);
    if (f) f.focus({ preventScroll: true });
    else if (inne) { const t = this.panel.yta.querySelector('[role=tab][aria-selected="true"]') || this.panel.yta.querySelector("h2"); if (t) t.focus({ preventScroll: true }); }   // fokus faller inte ur dialogen
    if (txt) this.status(txt);
  }
  // valen ändrades (här, på en annan skärm eller av en hjälpare); profilByte: profilen är en annan än sist
  andrad(profilByte) { if (!this.oppen) return; if (profilByte) this.omrita(); else this.uppdatera(); }

  // ---------- byggstenar ----------
  skarmVal() {   // vilken skärm valen gäller (bara admin kan välja en annan)
    const L = this.k._fnLib, F = this.k._fn, mal = this.malObj(), egen = this.egen(), typNamn = Object.fromEntries(L.TYPER);
    if (!F.admin) return `<p class="fnom">Valen gäller bara den här skärmen och sparas i den här webbläsaren.</p>`;
    const andra = Object.entries(F.data.skarmar || {}).filter(([id]) => id !== F.skarm.id).sort((a, b) => String(a[1].namn).localeCompare(String(b[1].namn), "sv"));
    const datum = (d) => { const t = Date.parse(d); return isNaN(t) ? "" : `, sedd ${new Date(t).toLocaleDateString("sv-SE", { day: "numeric", month: "short" })}`; };
    return `<div class="fnval"><label for="fnmal">Gäller:</label><select id="fnmal">
        <option value="s:${esc(F.skarm.id)}">Den här skärmen – ${esc(F.namn())}</option>
        ${andra.length ? `<optgroup label="Andra skärmar">${andra.map(([id, x]) => `<option value="s:${esc(id)}">${esc(x.namn || id)} (${esc(typNamn[x.typ] || x.typ || "?")}${datum(x.senast_sedd)})</option>`).join("")}</optgroup>` : ""}
        <optgroup label="Standard för alla skärmar av typen">${L.TYPER.map(([t, n]) => `<option value="t:${t}">${n} (standard)</option>`).join("")}</optgroup>
      </select></div>
      <p class="fnom">${mal.typ ? `Gäller alla skärmar av typen ${esc(liten(typNamn[mal.typ]))} som inte har egna val. Sparas i HA.`
        : egen ? "Sparas i HA." : `Sparas i HA och slår igenom på ${esc(F.namn(mal.skarm))} inom två minuter.`}</p>`;
  }
  brytare(f) {
    const k = this.k, L = k._fnLib;
    return vxl(`data-id="${f.id}"`, esc(f.namn), "", `${esc(f.beskrivning)} · ${esc(L.kostnadText(f.kostnad))}${f.admin ? " · bara admin" : ""}${f.modell && k._data && k._data.ritad ? " · av: gäller bara husmodellen, inte det ritade huset" : ""}<span class="fnx"></span>`);
  }
  fnLista() { const F = this.k._fn; return this.k._fnLib.FUNKTIONER.filter((f) => (!f.admin || F.admin) && F.passar(f)); }   // det som inte passar huset syns inte (LG-3)
  flikFn(flik) { const ids = FLIK_FN[flik] || []; return this.fnLista().filter((f) => ids.includes(f.id)).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)); }
  fall(id, rubrik, inre) { return `<details class="fngrp" data-grp="${id}"${this.oppet.has(id) ? " open" : ""}><summary>${rubrik}</summary>${inre}</details>`; }
  brytarFalt(legend, fs) { return fs.length ? `<fieldset><legend>${esc(legend)}</legend>${fs.map((f) => this.brytare(f)).join("")}</fieldset>` : ""; }

  // ---------- flikarna ----------
  skarmHtml() {
    const L = this.k._fnLib, F = this.k._fn, mal = this.malObj(), egen = this.egen(), x = mal.skarm && (F.data.skarmar || {})[mal.skarm];
    if (!F.admin) {   // icke-admin: visa vad som gäller, ingen knapp som inte gör något (G8/G9)
      const P = L.PROFILER[F.profil()] || L.PROFILER.alla, typNamn = Object.fromEntries(L.TYPER);
      return `${this.skarmVal()}<dl><dt>Namn</dt><dd>${esc(F.namn())}</dd><dt>Typ</dt><dd>${esc(typNamn[F.typ()] || F.typ())}</dd><dt>Profil</dt><dd>${esc(P.namn)}${P.beskr ? ` – ${esc(P.beskr)}` : ""}</dd></dl>
        <p class="fnom">Namn, typ, profil och lås ställs in av admin.</p>`;
    }
    let h = this.skarmVal();
    if (x) h += this.fall("dop", "Namn och typ", `<div class="fnval"><label for="fnnamn">Namn:</label><input id="fnnamn" maxlength="40" value="${esc(x.namn || "")}" autocomplete="off"></div>
      <div class="fnval"><label for="fntyp">Typ:</label><select id="fntyp">${L.TYPER.map(([t, n]) => `<option value="${t}"${x.typ === t ? " selected" : ""}>${n}</option>`).join("")}</select></div>
      <div class="fnval"><button type="button" data-fn="dop">Spara namn och typ</button>${egen ? "" : `<button type="button" data-fn="glom">Glöm skärmen</button>`}</div>`);
    if (mal.skarm) {
      const l = F.skarmLas(mal.skarm), rad = (id, namn, txt) => vxl(`data-las="${id}"${l[id] ? " checked" : ""}`, namn, l[id] ? "PÅ" : "AV", txt);
      h += this.profilHtml(mal.skarm) + `<fieldset><legend>Lås på skärmen</legend>${rad("bara", "Bara visa", "Skärmen visar allt men styr ingenting.")}${rad("vinkel", "Lås vinkeln", "Huset går att flytta och zooma men inte vrida.")}</fieldset>`;
    } else h += `<p class="fnom">Profil och lås ställs in per skärm. Välj en skärm ovan.</p>`;
    const gamla = this.gamlaSkarmar().length;
    h += this.fall("snabb", "Snabbkortets bild", `<div class="insnabb"></div>`);   // SK-21c4: innehållet ur fn/snabbrender.js (lat-laddad, bara admin)
    return h + this.fall("andra", "Andra skärmar", `<p class="fnom">Laddar om huset på alla andra skärmar som är öppna. En skärm som används väntar tills den varit orörd i en halv minut och inget är osparat.</p><div class="fnval"><button type="button" data-fn="laddaom">Ladda om de andra skärmarna</button></div>
      <p class="fnom">${gamla ? `${gamla} ${gamla === 1 ? "skärm" : "skärmar"} har inte setts på ${RENSA_DAGAR} dagar. En skärm som öppnas igen registreras på nytt och får typens standardval.` : `Alla skärmar har setts de senaste ${RENSA_DAGAR} dagarna.`}</p>
      ${gamla ? `<div class="fnval"><button type="button" data-fn="rensa">Rensa skärmar som inte setts på ${RENSA_DAGAR} dagar (${gamla})</button></div>` : ""}`);
  }
  // NAV-G6: skärmar som inte setts på RENSA_DAGAR dagar (aldrig den här). Utan datum räknas bara skärmar utan egna val.
  gamlaSkarmar() {
    const F = this.k._fn, grans = Date.now() - RENSA_DAGAR * 864e5;
    return Object.entries(F.data.skarmar || {}).filter(([id, x]) => {
      if (id === F.skarm.id || !x) return false;
      const t = Date.parse(x.senast_sedd);
      return isNaN(t) ? !(x.funktioner || x.vy || x.las || x.profil) : t < grans;
    }).map(([id]) => id);
  }

  utseendeFlik() {
    const egen = this.egen();
    return this.skarmVal() + (egen ? this.utseendeHtml() : `<p class="fnom">Tema, bildkvalitet och Bildläge ställs in på själva skärmen.</p>`) +
      this.brytarFalt("Hjälptext", this.flikFn("utseende")) +
      `<details><summary>Så styr du bilden</summary><p class="fnom">${esc(this.k.shadowRoot.querySelector(".tips").textContent)}</p></details>`;
  }
  // tema, bildkvalitet och Bildläge gäller webbläsaren; YAML (tema:, quality:) låser valet.
  utseendeHtml() {
    const k = this.k, c = k._config || {}, N = this.o.kvalNamn, yt = c.tema && liten(c.tema) !== "auto", yk = c.quality && c.quality !== "auto", pek = matchMedia("(pointer:coarse)").matches;
    let v = "auto"; try { v = localStorage.getItem(this.o.lsKval) || "auto"; } catch (e) { /* privat läge */ }
    const tv = yt ? k.getAttribute("data-tema") : temaVal(), val = (l, nu) => l.map(([id, n]) => `<option value="${id}"${id === nu ? " selected" : ""}>${esc(n)}</option>`).join("");
    const kv = Object.entries(N).map(([id, n]) => [id, n + (id === "auto" ? ` (nu ${N[k._q] || "?"})` : id === "ultra" && pek ? " – tung på plattan" : "")]);
    return `<fieldset><legend>Utseende på den här skärmen</legend>
      <div class="fnval"><label for="fntema">Tema:</label><select id="fntema"${yt ? " disabled" : ""}>${val(TEMAN, tv)}</select></div>
      ${yt ? `<p class="fnom">Temat är låst i kortets inställningar (YAML).</p>` : ""}
      ${this.designHtml()}
      <div class="fnval"><label for="fnkval">Bildkvalitet:</label><select id="fnkval"${yk ? " disabled" : ""}>${val(kv, yk ? c.quality : v)}</select></div>
      <p class="fnom">${yk ? "Låst i kortets inställningar (YAML)." : "Ultra: verkliga ytor, himmelsljus, mjuka skuggor och skuggning i hörn – för datorn."} Nu: ${esc(N[k._q] || "?")}.</p>
      <div class="inbild"></div></fieldset>`;
  }
  // PR-2: designflaggan. N12: nya designen är standard, så valet syns för alla som har den (och för administratörer annars).
  designHtml() {
    const k = this.k, c = k._config || {}, d = designFran(c), last = designLast(c);
    if (!(k.arAdmin && k.arAdmin()) && d !== "2") return "";
    return `<div class="fnval"><label for="fndesign">Utseende:</label><select id="fndesign"${last ? " disabled" : ""}>${[["2", "Nytt (standard)"], ["1", "Tidigare utseende"]].map(([id, n]) => `<option value="${id}"${id === d ? " selected" : ""}>${n}</option>`).join("")}</select></div>
      <p class="fnom">${last ? "Låst i kortets inställningar (YAML)." : "Gäller den här webbläsaren. Det tidigare utseendet finns kvar en tid; välj Nytt för att gå tillbaka."}</p>`;
  }
  vilaFlik() {
    const fs = this.flikFn("vila"), F = this.k._fn;
    return this.skarmVal() + `<p class="fnom">För väggplattan: vad skärmen gör när ingen rör den, och på kvällen.</p>` + (this.brytarFalt("Vila", fs) || `<p class="fnom">Inget att ställa in här för den här skärmen.</p>`) + (F.admin ? `<div class="invy"></div>` : "");
  }
  avanceratFlik() {
    const F = this.k._fn, egen = this.egen(), mal = this.malObj();
    let h = this.skarmVal();
    // "Dölj verktyg på den här skärmen" (§2e): den enda vägen att ta bort ett verktyg, sparas i skärmens vy
    if (egen) {
      const dolj = F.vy().dolj, vl = F.vyLast(), vs = this.fnLista().filter((f) => f.slag === "verktyg");
      const rad = (f) => {
        const yaml = F.last(f.id) === "yaml", syns = !yaml && !dolj.includes(f.id), las = yaml ? "Låst i kortets inställningar (YAML)" : vl ? "Låst av admin" : "";
        return vxl(`data-dolj="${f.id}"${syns ? " checked" : ""}${las ? " disabled" : ""}`, esc(f.namn), syns ? "VISAS" : "DOLT", esc((this.k._fnLib.VERKTYG_TEXT || {})[f.id] || f.beskrivning) + (las ? ` · ${las}` : ""));
      };
      h += `<fieldset><legend>Dölj verktyg på den här skärmen</legend><p class="fnom">Stäng av ett verktyg för en renare skärm, till exempel en väggplatta. Det går att slå på igen här.</p>${vs.map(rad).join("")}</fieldset>`;
    } else h += `<p class="fnom">Verktyg döljs på själva skärmen, under Avancerat.</p>`;
    h += this.brytarFalt("Övrigt", this.flikFn("avancerat"));
    // lagren för en annan skärm eller en typ (för den här skärmen ligger de i Lagerpanelen)
    if (F.admin) {
      const lager = this.fnLista().filter((f) => f.slag === "lager"), G = this.k._fnLib.LAGERGRUPPER;
      h += egen ? `<p class="fnom">Lagren på den här skärmen väljer du i Lagerpanelen (knappen Lager i bilden). Välj en annan skärm eller en typ under Gäller för att ställa in dess lager.</p>`
        : `<fieldset><legend>Lager från start på ${esc(mal.typ ? `alla skärmar av typen ${liten(Object.fromEntries(this.k._fnLib.TYPER)[mal.typ])}` : F.namn(mal.skarm))}</legend>${G.map((g) => { const fs = lager.filter((f) => f.lagerGrupp === g.id); return fs.length ? `<h3>${esc(g.namn)}</h3>${fs.map((f) => this.brytare(f)).join("")}` : ""; }).join("")}</fieldset>`;
    }
    return h;
  }
  profilHtml(skarmId) {
    const L = this.k._fnLib, F = this.k._fn, x = (F.data.skarmar || {})[skarmId] || {}, egen = skarmId === F.skarm.id, via = egen ? F.profilVia() : "";
    const vald = egen ? F.profilGrund() : (L.PROFILER[x.profil] ? x.profil : "alla"), rum = F.barnRum(skarmId);
    let h = `<fieldset class="fnprofil"><legend>Profil för skärmen</legend><div class="fnval"><label for="fnprof">Profil:</label>
      <select id="fnprof"${via === "yaml" ? " disabled" : ""}>${Object.entries(L.PROFILER).map(([id, P]) => `<option value="${id}"${id === vald ? " selected" : ""}>${esc(P.namn)}</option>`).join("")}</select></div>
      <p class="fnom">${esc((L.PROFILER[vald] || {}).beskr || "Allt som är påslaget på skärmen.")}${via === "yaml" ? " Låst i kortets inställningar (YAML)." : via === "hjalpare" ? " Barnvaktsläget är påslaget i HA för alla plattor." : ""} Plattans eget konto kan inte byta profil.</p>`;
    if (vald === "barn") h += `<div class="fnrum" role="group" aria-label="Barnets rum">${this.k._data.rumgrupper.map((g) => `<label class="fnrad"><input type="checkbox" data-rum="${esc(g.id)}"${rum.includes(g.id) ? " checked" : ""}><span class="fnn">${esc(g.namn)}</span></label>`).join("")}</div>`;
    if (egen && F.profilGrund() !== "alla") h += `<div class="fnval"><button type="button" data-fn="fullt">${F.profil() === "alla" ? "Tillbaka till profilen nu" : "Fullt läge i 10 minuter"}</button></div>`;
    return h + `</fieldset>`;
  }

  filHtml() {
    const F = this.k._fn;
    if (!F.aktiv("export")) return `<p class="fnom">Här kan du spara huset som fil. Det är avstängt på den här skärmen${F.last("export") === "yaml" ? " i kortets inställningar (YAML)." : ". Slå på det under Avancerat → Dölj verktyg på den här skärmen."}</p>`;
    return `<dl><dt>3D-modellen (.glb)</dt><dd>Huset som det ser ut nu, för till exempel Blender eller Windows 3D-visare.</dd>
      <dt>Tvillingfilen (.json)</dt><dd>Namn, möbler, placeringar, kameror och värme. Bra som säkerhetskopia${F.admin ? ", och går att läsa in igen" : ""}.</dd>${F.admin ? "<dt>Ångra ändringar</dt><dd>De 20 senaste ändringarna av huset från alla skärmar, och det som tagits bort de senaste 30 dagarna.</dd>" : ""}</dl><div class="infil"></div>`;
  }

  // ---------- lägen och ändringar ----------
  uppdatera() {
    if (!this.inre) return;
    const F = this.k._fn, mal = this.malObj(), egen = this.egen(), P = this.k._fnLib.PROFILER;
    const ann = mal.skarm && F.data.skarmar && F.data.skarmar[mal.skarm], profId = egen ? F.profil() : ann && ann.profil;
    for (const i of this.inre.querySelectorAll("input[data-id]")) {
      const id = i.dataset.id;
      // profilen styr (GENOMGANG #20): "pa" = alltid PÅ, utanför "tillat" = AV, båda spärrade – panelen visar det som faktiskt gäller
      const prof = profId && P[profId], alltid = !!(prof && (prof.pa || []).includes(id)), spar = !!(prof && (prof.pa || prof.tillat) && !alltid && !(prof.tillat || []).includes(id));
      const pa = alltid ? true : spar ? false : mal.typ ? F.varde(id, null, mal.typ) : F.varde(id, mal.skarm);
      const last = egen && F.last(id), fel = egen && F.fel.has(id);
      i.checked = pa; i.disabled = !!last || alltid || spar;
      const rad = i.closest(".fnrad");
      rad.querySelector(".fnpa").textContent = pa ? "PÅ" : "AV";
      rad.querySelector(".fnx").textContent = alltid ? ` · Alltid på i profilen ${prof.namn}` : spar ? ` · Spärrad i profilen ${prof.namn}` : last === "yaml" ? " · Låst i kortets inställningar (YAML)" : last ? " · Låst av admin" : fel ? " · Kunde inte laddas – ladda om sidan" : "";
    }
  }

  async andra(e) {
    const t = e.target, k = this.k, F = k._fn;
    if (t.id === "fnprof" || t.dataset.rum) {
      const mal = this.malObj(), p = this.q("#fnprof").value, rum = [...this.inre.querySelectorAll(".fnrum input[data-rum]:checked")].map((i) => i.dataset.rum);
      const fokus = t.dataset.rum ? `[data-rum="${CSS.escape(t.dataset.rum)}"]` : "#fnprof";
      this.status("Sparar …");
      try {
        await F.sattProfil(mal.skarm, p, p === "barn" && !t.dataset.rum && !rum.length ? F.barnGrupper().map((g) => g.id) : rum);
        this.omrita(fokus, `Profil ${k._fnLib.PROFILER[p].namn} sparad i HA.`);
      } catch (x) { console.error("sg-hus-3d: profil", x); this.omrita(fokus, "Kunde inte spara profilen i HA. Den är oförändrad."); }
      return;
    }
    if (t.dataset.las) {
      const mal = this.malObj(), vad = t.dataset.las, pa = t.checked; this.status("Sparar …");
      try { await F.sattLas(mal.skarm, vad, pa); this.omrita(`[data-las="${vad}"]`, `${vad === "bara" ? "Bara visa" : "Lås vinkeln"} ${pa ? "på" : "av"}. Sparat i HA.`); }
      catch (x) { console.error("sg-hus-3d: skärmlås", x); this.omrita(`[data-las="${vad}"]`, "Kunde inte spara i HA. Valet är oförändrat."); }
      return;
    }
    if (t.dataset.dolj) {
      const id = t.dataset.dolj, syns = t.checked, f = k._fnLib.FUNKTIONER.find((x) => x.id === id); this.status("Sparar …");
      try {
        await F.sattVy((v) => { v.dolj = v.dolj.filter((x) => x !== id); if (!syns) v.dolj.push(id); });
        this.omrita(`[data-dolj="${id}"]`, `${f.namn} ${syns ? "visas" : "dolt"} på den här skärmen.${F.admin ? " Sparat i HA." : ""}`);
      } catch (x) { console.error("sg-hus-3d: dölj verktyg", x); this.omrita(`[data-dolj="${id}"]`, "Kunde inte spara. Valet är oförändrat."); }
      return;
    }
    if (t.id === "fntema") { sparaTema(t.value); sattTema(k, k._hass, k._config); this.status(`Tema: ${t.selectedOptions[0].textContent}.`); return; }
    if (t.id === "fndesign") { sparaDesign(t.value === "2"); sattDesign(k, k._config); this.status(`Utseende: ${t.selectedOptions[0].textContent}.`); return; }
    if (t.id === "fnkval") { this.status("Byter bildkvalitet …"); k._kvalByt(t.value); return; }
    if (t.id === "fnmal") { this.mal = t.value; this.omrita("#fnmal"); return; }
    if (!t.dataset.id) return;
    const f = k._fnLib.FUNKTIONER.find((x) => x.id === t.dataset.id);
    this.status("Sparar …");
    try {
      const var_ = await F.satt(f.id, t.checked, this.malObj());
      this.status(`${f.namn} ${t.checked ? "på" : "av"}. ${var_ === "lokalt" ? "Sparat på den här skärmen." : "Sparat i HA."}`);
    } catch (x) {
      console.error("sg-hus-3d: spara funktionsval", x);
      this.status(`Kunde inte spara (${x && x.message ? x.message : "fel"}). Valet är oförändrat.`);
    }
    this.uppdatera();   // visar det som gäller, även när det inte gick att spara
  }
  kvalKlar(namn) { if (this.oppen) this.omrita("#fnkval", `Bildkvalitet ${namn}.`); }

  async klick(e) {
    const b = e.target.closest("button[data-fn]"); if (!b) return;
    const F = this.k._fn, mal = this.malObj(), vad = b.dataset.fn;
    try {
      if (vad === "fullt") { await F.fulltLage(F.profil() !== "alla"); this.omrita('[data-fn="fullt"]', F.profil() === "alla" ? "Fullt läge i 10 minuter, sedan tillbaka till profilen." : "Tillbaka till profilen."); }
      if (vad === "dop") { await F.dop(mal.skarm, this.q("#fnnamn").value, this.q("#fntyp").value); this.omrita('[data-fn="dop"]', "Namn och typ sparade i HA."); }
      if (vad === "laddaom") { const t = Date.now(); this.k._omladdEgen = t; await this.k._andra("sg_ladda_om", () => ({ skriv: { t } })); this.status("Skickat. De andra skärmarna laddas om när de är lediga."); }
      if (vad === "rensa") {
        const ids = this.gamlaSkarmar(); if (!ids.length) return;
        if (!(await fraga(this.k, { titel: `Rensa ${ids.length} ${ids.length === 1 ? "skärm" : "skärmar"}?`, text: `Skärmar som inte setts på ${RENSA_DAGAR} dagar tas bort ur listan, med sina egna val. En skärm som öppnas igen registreras på nytt med typens standardval. Den här skärmen rörs inte.`, ja: "Rensa", farlig: true }))) return;
        const n = await F.rensa(ids); if (ids.includes(mal.skarm)) this.mal = "s:" + F.skarm.id;
        this.omrita("#fnmal", `${n} ${n === 1 ? "skärm" : "skärmar"} rensade.`);
      }
      if (vad === "glom") {
        const namn = F.namn(mal.skarm);
        if (!(await fraga(this.k, { titel: `Glömma ${namn}?`, text: "Skärmen får typens standardval tills den registreras igen.", ja: "Glöm skärmen", farlig: true }))) return;
        await F.glom(mal.skarm); this.mal = "s:" + F.skarm.id; this.omrita("#fnmal", `${namn} borttagen.`);
      }
    } catch (x) { console.error("sg-hus-3d: inställningar", x); this.status("Kunde inte spara i HA. Försök igen."); }
  }
}
