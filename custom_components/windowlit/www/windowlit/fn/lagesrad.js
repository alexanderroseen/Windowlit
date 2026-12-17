import { sceneLamps } from "./scenlampor.js";
// U6b Lägesrad och Styr (DESIGN-U6 §2 och §5; REGISTER UD-DV3, UD-DV4, UG-V3, UG-F3, GU6-UX5–UX7, GU6-A6, NP-2.1c, NP-2.3).
// - Lägesraden under bilden: Styr · Koll · Utforska · Planera (role=tablist, piltangenter flyttar, Enter/mellanslag väljer) → k._lage.byt().
//   Styr-fliken har märket "3 tända" (NP-2.3). Planera bara för admin. Barnvakt och barn: ingen lägesrad (U6f gör deras vy).
// - Läget styr vad som syns under bilden (.kort[data-lage]); knapparna som låg i bilden (Växter, Zigbee, Placera, Nät) står i en rad
//   under lägesraden, i sitt läge (DV3). Innehållet flyttas in i arket i U6c (Planera) och U6d (Koll, Utforska).
// - Rumsraden: tända och nyss valda först, högst två rader (även på telefon), resten bakom "Fler rum (n)" (DV4).
//   Ordningen byts bara när ingen pekar på eller står i raden, så att knapparna inte hoppar under fingret.
// - Rummets ark (UG-V3 del 2) via k._ark.oppna, med Ändrar-raden: scener först, Släck/Tänd alla, klimat −/+, lampor, "+N till" (NP-2.1c).
import { MODES } from "./lage.js";
import { stateWord } from "./text.js";
import { t as T } from "./sprak.js";   // HX-3b
import { lampOrder } from "./ordning.js";
import { right } from "./ui/ui.js";
import { curveRoom } from "./ui/kurva.js";
import { Adjust, ADJUST_CSS } from "./justera.js";   // AX-4a   // PR-8: 24 h-kurvan i rummets ark

const NAME = { styr: "Styr", koll: "Koll", utforska: "Utforska", planera: "Planera" };
const EXPLORE = ["ga", "time", "photo", "season", "sun"];   // Verktyg-raderna som hör till Utforska; resten är Planera (DESIGN-U6 §1)
const LS_LATEST = "sg_rum_senast";
const MORE_DOM = ["switch", "fan", "cover", "media_player", "climate", "lock", "vacuum", "humidifier", "light", "input_boolean", "button", "select", "number"];
import { esc, styleEl } from "../oversikt.js";
const number = (v) => String(Math.round(v * 10) / 10).replace(".", ",");

const UTF = EXPLORE.map((f) => `.ovrad[data-fn="${f}"]`).join(",");
const MODES_CSS = `
  .sglr{display:flex;flex-wrap:wrap;gap:4px;padding:6px 10px 0;background:var(--sg-bakgrund);border-bottom:1px solid var(--sg-linje)}
  .sglr[hidden]{display:none}
  :host([data-design="2"]) .kort.smal .sglr{position:sticky;bottom:0;z-index:4;box-shadow:0 -1px 0 var(--sg-linje)}   /* N13 (I47): tumraden – står kvar längst ned medan huset syns */
  .kort.smal .sglr{gap:2px;padding:6px 6px 0}.kort.smal .sglr button{padding:12px 4px 4px}   /* PRODUKT-P9: fyra lägen på en rad i 375 px; vid 200 % text bryts raden hellre än klipps */
  .sglr button{flex:1 1 0;min-width:min-content;display:inline-flex;align-items:center;align-content:flex-start;justify-content:center;flex-wrap:wrap;gap:2px 8px;padding:12px 10px 4px;
    border-radius:var(--sg-r) var(--sg-r) 0 0;border-bottom:3px solid transparent;color:var(--sg-text-2);font-weight:600}
  .sglr button[aria-selected="true"]{color:var(--sg-text);background:var(--sg-kontroll);border-bottom-color:var(--sg-aktiv);font-weight:700}
  .sglr button[hidden]{display:none}
  .sglr .mrk{display:inline-flex;white-space:nowrap;align-items:center;gap:5px;font-size:var(--sg-fs-s);font-weight:600;color:var(--sg-text-2)}
  .sglr .mrk[hidden]{display:none}.mrkn{display:none;font-style:normal}.smal .mrkn{display:inline}.smal .mrkt{position:absolute;clip-path:inset(50%)}
  .sglr .mrk .prick{background:var(--sg-tand);border-color:var(--sg-tand-kant)}
  .sgverk{display:flex;flex-wrap:wrap;gap:0 8px;padding:0 10px;background:var(--sg-bakgrund)}
  .sgverk>*{margin:6px 0}
  .kort.smal .topp{top:10px;max-width:calc(100% - var(--hb,210px))}
  .hem{display:inline-flex;align-items:center;gap:6px;padding:0 12px}.hem svg{display:block}
  .topp .io{border-radius:var(--sg-r-stor);display:inline-flex;align-items:center;gap:8px}
  .topp .io svg{width:20px;height:20px;fill:currentColor}
  .smal .topp>.rad{flex-wrap:nowrap}.smal .topp .v2d{flex:none;justify-content:center}.smal .topp .io.lgh{width:44px;padding:0;justify-content:center}.smal .topp .io.lgh span{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap} /* BETA-13 */
  .chips.rum{flex-wrap:wrap;overflow-x:visible}
  .chips.rum .chip.ov{display:none}
  .chips.rum .fler{font-weight:600}
  .chips.rum .fler[hidden]{display:none}
  /* läget avgör vad som syns under bilden */
  .kort[data-lage]:not([data-lage=styr])>.chips.rum{display:none}
  .kort[data-lage]:not([data-lage=utforska])>:is(.chips.lager,.chips.platser,.entlista){display:none!important}
  .kort>.verktyg{display:none}   /* U6e: lånas in i Inställningar → Fil och export */
  .kort[data-lage] .ovvi>.ovrad[data-fn=bildlage]{display:none}   /* U6e: Inställningar → Utseende */
  .kort:is([data-lage=styr],[data-lage=koll]) .sgverk{display:none}
  .kort[data-lage=utforska] .sgverk>:not(.vxk):not(.zbk){display:none!important}
  .kort[data-lage=planera] .sgverk>:is(.vxk,.zbk){display:none!important}
  .kort[data-lage=styr] .oversikt>:not(.ovrad[data-fn="goodnight"]){display:none}
  .kort[data-lage=styr] .oversikt{padding:0}   /* utan God natt blir remsan 0 px hög (inget :has – äldre WebView) */
  .kort[data-lage=styr] .oversikt>.ovrad{margin:8px 10px 2px}
  /* Telefon: bilden ligger kvar överst i Styr också, som i lägena med ark (panel.js LM-14); annars rullade den bort med rumslistan */
  @media (min-height:480px){.kort.smal[data-lage=styr]:not([data-ark]){overflow:clip}.kort.smal[data-lage=styr]:not([data-ark])>.ram{position:sticky;top:var(--header-height,0px);z-index:5}}
  .kort[data-lage=koll] .oversikt>.ovverk{display:none}
  .kort:is([data-lage=utforska],[data-lage=planera]) .oversikt>.ovrad{display:none}
  .kort:is([data-lage=utforska],[data-lage=planera]) .ovverk{border:0;background:none}
  .kort:is([data-lage=utforska],[data-lage=planera]) .ovverk>summary{display:none}
  .kort[data-lage=utforska][data-admin] .ovvi>.ovrad:not(${UTF}){display:none}
  .kort[data-lage=planera] .ovvi>:is(${UTF}){display:none}
  /* rummets ark */
  .sgsc{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 8px}
  .sgsc button,.sgrum .allt,.sgrum .klim button{border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll);padding:0 14px}
  .sgrum .allt{display:block;width:100%;margin:2px 0 6px}
  .sgrum .klim button{width:48px;padding:0;font-size:var(--sg-fs-l)}
  .sgmer{margin-top:8px;border-top:1px solid var(--sg-linje)}
  .sgmer>summary{display:flex;align-items:center;min-height:44px;cursor:pointer;font-weight:600}
  .sgmer>summary:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .sgmer ul{list-style:none;margin:0;padding:0}
  .sgmer .sg-varde{margin-left:auto}
  .sgrum h3{margin:12px 0 4px;padding-top:8px;border-top:2px solid var(--sg-kant);font-size:var(--sg-fs);color:var(--sg-text-2)}
`;

export const IO_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7h10l-3-3 1.4-1.4L21 8l-5.6 5.4L14 12l3-3H7zm10 10H7l3 3-1.4 1.4L3 16l5.6-5.4L10 12l-3 3h10z"/></svg>';

export class StatusRow {
  constructor(k) { this.k = k; this.active = false; this.expanded = false; this.latest = []; this.pressT = 0; this.width = 0; this.html_ = ""; }

  // i _bygg, efter k._ark.montera()
  mount(s) {
    const k = this.k, card = k._card, frame = card.querySelector(".ram");
    const st = styleEl(MODES_CSS); s.appendChild(st); s.appendChild(styleEl(ADJUST_CSS)); this.just = new Adjust(k);
    try { this.latest = JSON.parse(localStorage.getItem(LS_LATEST) || "[]").slice(0, 3); } catch (e) { this.latest = []; }
    // lägesraden
    const lr = (this.lr = document.createElement("div"));
    lr.className = "sglr"; lr.setAttribute("role", "tablist"); lr.setAttribute("aria-label", "Läge"); lr.hidden = true;
    lr.innerHTML = MODES.map((l) => `<button type="button" role="tab" data-lage="${l}" data-sg="lage-${l}" aria-selected="false" tabindex="-1"><span>${NAME[l]}</span>${l === "styr" ? '<span class="mrk" hidden><span class="prick" aria-hidden="true"></span><span class="mrkt"></span><i class="mrkn" aria-hidden="true"></i></span>' : l === "koll" ? '<span class="mrk mrk-koll" hidden><span class="prick" aria-hidden="true"></span><span class="mrkt"></span><i class="mrkn" aria-hidden="true"></i></span>' : ""}</button>`).join("");
    lr.addEventListener("click", (e) => { const b = e.target.closest("[role=tab]"); if (b) this.choose(b.dataset.lage); });
    lr.addEventListener("keydown", (e) => {
      const t = e.target.closest("[role=tab]"); if (!t) return;
      const isVisible = [...lr.querySelectorAll("[role=tab]:not([hidden])")], i = isVisible.indexOf(t);
      let fresh = null;
      if (e.key === "ArrowRight") fresh = isVisible[(i + 1) % isVisible.length];
      else if (e.key === "ArrowLeft") fresh = isVisible[(i + isVisible.length - 1) % isVisible.length];
      else if (e.key === "Home") fresh = isVisible[0];
      else if (e.key === "End") fresh = isVisible[isVisible.length - 1];
      if (fresh) { e.preventDefault(); for (const b of isVisible) b.tabIndex = b === fresh ? 0 : -1; fresh.focus(); }
    });
    lr.addEventListener("focusout", (e) => {   // Tab tillbaka in i raden landar på det valda läget
      if (lr.contains(e.relatedTarget)) return;
      for (const b of lr.querySelectorAll("[role=tab]")) b.tabIndex = b.getAttribute("aria-selected") === "true" ? 0 : -1;
    });
    // knapparna som låg i bilden (DV3): allt i .topp utom Inne/Ute flyttas till en rad under lägesraden
    const building = (this.building = document.createElement("div"));
    building.className = "sgverk"; building.setAttribute("role", "group"); building.setAttribute("aria-label", "Verktyg i läget");
    const peak = s.querySelector(".topp");
    for (const el of [...peak.children]) if (!el.classList.contains("rad")) building.appendChild(el);
    frame.after(lr, building);
    // rumsraden och rummets ark direkt efter
    const room = k._chipsEl; room.classList.add("rum");
    const multi = (this.multi = document.createElement("button"));
    multi.type = "button"; multi.className = "chip fler"; multi.dataset.sg = "fler-rum"; multi.hidden = true; multi.setAttribute("aria-expanded", "false");
    multi.addEventListener("click", () => { this.expanded = !this.expanded; this.limit(); multi.focus(); });
    room.addEventListener("pointerdown", () => { this.pressT = Date.now(); });
    if (k._sheet && k._sheet.el) room.after(k._sheet.el);
    // rummets ark: knapparna delegeras till kortets panelKlick (samma åtgärder som förut), scener och klimat här
    const sheet = k._sheet && k._sheet.el;
    if (sheet) {
      sheet.addEventListener("click", (e) => this.sheetClick(e));
      sheet.addEventListener("change", (e) => { const t = e.target; if (t.dataset && t.dataset.act === "just" && this.roomSheet()) { this.just.assign(k._groupData(k._selected), Number(t.value)); this.show(false); } });
      sheet.addEventListener("pointerdown", (e) => { if (this.roomSheet()) k._longPressStart(e); });
      for (const ev of ["pointerup", "pointercancel", "pointerleave", "pointermove"]) sheet.addEventListener(ev, () => k._longPressStop());
      sheet.addEventListener("toggle", (e) => { if (e.target.classList && e.target.classList.contains("sgmer")) this.moreOpen = e.target.open; }, true);
    }
    k.addEventListener("sg-lage", (e) => this.modeModified(e.detail));
    import("./hopfall.js" + new URL(import.meta.url).search).then((m) => { k._holdMode = m.holdMode; m.collapse(s, (x) => T(k._hass, x)); }).catch((e) => console.error("sg-hus-3d: hopfall.js", e));
    // radens egen bredd (sidopanelen gör den smalare utan att kortet ändras); höjdändringar av begransa() själv räknas inte
    if (window.ResizeObserver) new ResizeObserver(() => { const b = room.clientWidth; if (b && Math.abs(b - this.width) > 20) { this.width = b; this.limit(); } }).observe(room);
  }

  roomSheet() { const v = this.k._sheet && this.k._sheet.v; return v && v.id === "room" ? v : null; }

  // profilen och admin avgör om raden finns (anropas från _profilTillamp och _uppdateraChips)
  profile() {
    const k = this.k, F = k._fn, card = k._card; if (!this.lr || !card) return;
    const active = !F || F.profile() === "alla";
    const admin = !!(k.isAdmin && k.isAdmin());
    if (admin) card.dataset.admin = ""; else delete card.dataset.admin;
    this.lr.querySelector('[data-lage="planera"]').hidden = !admin;
    if (active !== this.active) {
      this.active = active; this.lr.hidden = !active;
      if (active) card.dataset.lage = k._mode.modeKey; else delete card.dataset.lage;
      this.modeModified(k._mode.condition);
    }
    if (active && !admin && k._mode.modeKey === "planera") this.choose("styr");
  }

  choose(modeKey) {
    const k = this.k;
    if (k._mode.modeKey === modeKey) {   // LV-1: rummets ark täcker Styr i kolumnen, så ett tryck på Styr går tillbaka till listan
      if (k._laptop && k._laptop.turnedOn && k._sheet.v && !k._laptop.statusSheet(k._sheet.v)) k._sheet.close({ silent: true });
      return;
    }
    k._mode.swap(modeKey).catch((e) => console.error("sg-hus-3d: lägesbyte", e));
  }

  modeModified(d) {
    const k = this.k, card = k._card; if (!this.lr || !d) return;
    const before = card.dataset.lage;
    for (const b of this.lr.querySelectorAll("[role=tab]")) { const choice = b.dataset.lage === d.modeKey; b.setAttribute("aria-selected", String(choice)); b.tabIndex = choice ? 0 : -1; }
    if (!this.active) return;
    card.dataset.lage = d.modeKey;
    if (before === d.modeKey) return;
    if (d.modeKey !== "styr" && this.roomSheet()) k._closePanel(false);
    if (d.modeKey === "utforska" || d.modeKey === "planera") { const g = card.querySelector(".ovverk"); if (g) g.open = true; }   // Verktyg står öppna i sitt läge (sparas inte)
    if (d.modeKey === "styr") this.arrange(true);
  }

  // ---------- rumsraden ----------
  noteChoice(id) {
    this.latest = [id, ...this.latest.filter((x) => x !== id)].slice(0, 3);
    try { localStorage.setItem(LS_LATEST, JSON.stringify(this.latest)); } catch (e) { /* privat läge */ }
  }

  // tända och nyss valda först; byts inte medan någon pekar på eller står i raden
  arrange(force) {
    const k = this.k, room = k._chipsEl, d = k._data; if (!room || !d || !k._chips) return;
    const a = k.shadowRoot.activeElement;
    if (!force && (room.contains(a) || room.matches(":hover") || Date.now() - this.pressT < 8000)) return;
    const turnOn = (g) => (k._strengthGroup && k._strengthGroup[g.id]) > 0, later = (g) => { const i = this.latest.indexOf(g.id); return i < 0 ? 9 : i; };
    const word = d.roomGroups.map((g, i) => ({ g, i, n: (turnOn(g) ? 0 : 20) + (later(g) < 9 ? later(g) : 10) })).sort((x, y) => x.n - y.n || x.i - y.i);
    const buttons = word.map((o) => k._chips[o.g.id]).filter(Boolean);
    const now = [...room.children].filter((c) => c !== this.multi);
    if (buttons.some((b, i) => now[i] !== b)) room.append(...buttons);
    if (this.multi.parentNode !== room || room.lastElementChild !== this.multi) room.append(this.multi);
    this.limit();
  }

  // en rad på telefon, två från 600 px; resten bakom "Fler rum (n)"
  limit() {
    const k = this.k, room = k._chipsEl, multi = this.multi; if (!room || !multi || !room.isConnected) return;
    const chips = [...room.querySelectorAll(".chip:not(.fler)")];
    for (const c of chips) c.classList.remove("ov");
    multi.hidden = true;
    const isVisible = chips.filter((c) => !c.hidden);
    if (!this.active || room.offsetParent === null || !isVisible.length || (k._laptop && k._laptop.turnedOn)) return;   // LV-1: kolumnen rullar, alla rum står där
    const max = k.dataset.skarm === "tile" && k._card.clientWidth >= 600 ? 3 : 2;   // två rader även på telefon: en rad visade bara ett rum (provat 375 px)
    const rows = [...new Set(isVisible.map((c) => c.offsetTop))].sort((x, y) => x - y);
    if (rows.length <= max) return;   // allt får plats
    multi.hidden = false;
    if (this.expanded) { multi.textContent = "Färre rum"; multi.setAttribute("aria-expanded", "true"); return; }
    multi.textContent = "Fler rum (99)"; multi.setAttribute("aria-expanded", "false");   // bredaste texten när platsen räknas
    const limit = rows[max - 1];
    for (const c of isVisible) if (c.offsetTop > limit) c.classList.add("ov");
    for (let i = isVisible.length - 1; i > 0 && multi.offsetTop > limit; i--) isVisible[i].classList.add("ov");
    const selected = k._chips && k._chips[k._selected];   // det valda rummet döljs aldrig: det byter plats med det sista synliga (inget flyttas annars)
    if (selected && selected.classList.contains("ov")) { const last = isVisible.filter((c) => !c.classList.contains("ov")).pop(); if (last) { last.classList.add("ov"); last.before(selected); selected.classList.remove("ov"); } }
    const a = k.shadowRoot.activeElement; if (a && a.classList && a.classList.contains("ov")) multi.focus({ preventScroll: true });   // fokus faller inte till sidan
    multi.textContent = `Fler rum (${isVisible.filter((c) => c.classList.contains("ov")).length})`;
  }

  // märket på Styr (NP-2.3) och admin/profil; anropas från _uppdateraChips
  update() {
    const k = this.k, d = k._data; if (!this.lr || !d) return;
    this.profile();
    const alla = new Set(d.roomGroups.flatMap((g) => g.light)), n = [...alla].filter((e) => k._on(e)).length;
    const m = this.lr.querySelector(".mrk"), t = m.querySelector(".mrkt"), txt = T(k._hass, n === 1 ? "{n} tänd" : "{n} tända", { n });   // PRODUKT-10
    m.hidden = !n; if (t.textContent !== txt) t.textContent = txt; m.lastChild.textContent = n;
    this.arrange(false);
  }

  // ---------- rummets ark ----------
  regions(g) { const o = (this.k._data && this.k._data.regions) || {}; return Object.keys(o).filter((a) => g.room.includes(o[a])); }

  // entiteter i rummets HA-områden: scener, klimat och övrigt som inte redan står som lampa
  iTheRoom(g) {
    const k = this.k, h = k._hass, out = { scener: [], climate: [], more: [], air: [] }; if (!h || !h.states) return out;
    const zoneArea = this.regions(g), lamps = new Set(g.light);
    for (const id of Object.keys(h.states)) {
      const dom = id.split(".")[0], reg = h.entities && h.entities[id];
      if (reg && (reg.hidden || reg.hidden_by || reg.entity_category)) continue;
      const iZoneArea = zoneArea.includes(k._entRegion(id));
      if (dom === "scene") { if (iZoneArea || zoneArea.some((a) => id.startsWith("scene." + a + "_"))) out.scener.push(id); continue; }
      if (!iZoneArea || lamps.has(id) || g.temp === id) continue;
      if (dom === "sensor") { const dc = h.states[id].attributes && h.states[id].attributes.device_class; if (dc === "humidity" || dc === "carbon_dioxide") out.air.push(id); continue; }   // D8-10: kurvor
      if (dom === "climate") out.climate.push(id);
      else if (MORE_DOM.includes(dom)) out.more.push(id);
    }
    const nm = (a, b) => k._name(a).localeCompare(k._name(b), "sv");
    out.scener.sort(nm); out.more.sort(nm);
    return out;
  }

  html(g) {
    const k = this.k, tempE = g.temp && k._stat(g.temp);
    const tn = tempE && !isNaN(parseFloat(tempE.state)) ? number(parseFloat(tempE.state)) + " °C" : null;
    const count = g.light.filter((e) => k._on(e)).length;
    const ir = this.iTheRoom(g);
    const unlocked = k._unlocked && g.room.some((id) => ["entrance", "hallgang", "hall2"].includes(id));
    const scener = ir.scener.length ? `<h3 id="sgsc-h">Scener</h3><div class="sgsc" role="group" aria-labelledby="sgsc-h">${ir.scener.map((e) => `<button type="button" data-act="scen" data-e="${esc(e)}" data-key="s-${esc(e)}">${esc(k._name(e))}${((n) => n ? ` <small>· ${esc(n)}</small>` : "")(sceneLamps(k._hass, k._hass.states[e]))}</button>`).join("")}</div>` : "";
    const alla = g.light.length ? `<button type="button" class="allt" data-act="alla" data-key="alla">${count ? "Släck" : "Tänd"} alla (${count || g.light.length})</button>` : "";
    const climate = ir.climate.map((e) => {
      const s = k._stat(e), a = (s && s.attributes) || {}, goal = Number(a.temperature), now = Number(a.current_temperature), n = esc(k._name(e));
      if (!isFinite(goal)) return `<div class="sg-rad"><span class="sg-namn">${n}</span><span class="sg-varde">${esc(s ? stateWord(k._hass, s) : "")}</span><button type="button" class="info" data-act="info" data-e="${esc(e)}" data-key="i-${esc(e)}" aria-label="Mer information om ${n}">⋯</button></div>`;
      if (k.getAttribute("data-design") === "2") return right({ ent: e, nameLabel: k._name(e), goal, now: isFinite(now) ? now : null, min: Number(a.min_temp) || 5, max: Number(a.max_temp) || 30, step: Number(a.target_temp_step) || 0.5 });   // PR-3 (PRODUKT-I27)
      const step = Number(a.target_temp_step) || 0.5, down = Math.max(Number(a.min_temp) || -99, goal - step), up = Math.min(Number(a.max_temp) || 99, goal + step);
      return `<div class="sg-rad klim"><span class="sg-namn">${n}: ${number(goal)} °C${isFinite(now) ? ` <span class="sg-varde">(nu ${number(now)} °C)</span>` : ""}</span>
        <button type="button" data-act="klim" data-e="${esc(e)}" data-t="${down}" data-key="k-${esc(e)}" aria-label="${n}: sänk till ${number(down)} °C">−</button>
        <button type="button" data-act="klim" data-e="${esc(e)}" data-t="${up}" data-key="kp-${esc(e)}" aria-label="${n}: höj till ${number(up)} °C">+</button></div>`;
    }).join("");
    const lamps = lampOrder(k, g).map((e) => {
      const n = esc(k._name(e));
      return `<div class="lamp sg-rad" data-e="${esc(e)}">${k._control.breaker(e)}
        <button type="button" class="info" data-act="menu" data-e="${esc(e)}" data-key="i-${esc(e)}" aria-label="Fler val för ${n}">⋯</button></div>`;
    }).join("");
    const more = ir.more.length ? `<details class="sgmer"${this.moreOpen ? " open" : ""}><summary data-key="more">+${ir.more.length} till i rummet</summary><ul>${ir.more.map((e) => {
      const n = esc(k._name(e)), br = k._control.controllable(e);   // U6b-2: det som går att slå på och av får en brytare, resten visar läget
      return `<li class="${k._menu.hasKey(e) ? "lamp " : ""}sg-rad" data-e="${esc(e)}">${br ? k._control.breaker(e) : `<span class="sg-namn">${n}</span><span class="sg-varde">${esc(k._control.modeText(e))}</span>`}<button type="button" class="info" data-act="menu" data-e="${esc(e)}" data-key="i-${esc(e)}" aria-label="${k._menu.hasKey(e) ? "Fler val för" : "Mer information om"} ${n}">⋯</button></li>`;
    }).join("")}</ul></details>` : "";
    return `<div class="sgrum"><div aria-live="polite">
        <p class="sam">${g.light.length ? `${count} av ${g.light.length} ${g.light.length === 1 ? "lampa" : "lampor"} ${count === 1 ? "tänd" : "tända"}` : "Inga lampor i rummet."}${tn ? ` · ${tn}` : ""}</p>
        ${unlocked ? `<p class="varn">Ytterdörren är olåst.</p>` : ""}</div>${scener}${this.just ? this.just.html(g) : ""}${alla}
      ${k.getAttribute("data-design") === "2" ? curveRoom(k, g, () => this.show(), ir.air) : ""}${climate}${lamps}${more}</div>`;
  }

  // kortets _renderaPanel: öppnar arket för det valda rummet, eller ritar om innehållet på plats (fokus står kvar)
  show(focusOn) {
    const k = this.k, g = k._groupData(k._selected), P = k._sheet; if (!g || !P) return;
    const html = this.html(g), changes = `Ändrar: ${g.nameLabel} · ${g.light.length} ${g.light.length === 1 ? "lampa" : "lampor"}`;
    const v = this.roomSheet();
    if (!v && !focusOn) return;   // hass-uppdatering: öppnar inget ark som användaren inte bett om
    if (v && v.g === g.id && !focusOn) {
      if (html === this.html_) return;
      const inner = P.el.querySelector(".sgark-inre"), a = k.shadowRoot.activeElement, keyName = a && inner.contains(a) && a.dataset ? a.dataset.key : null;
      this.html_ = html; inner.innerHTML = html;
      const t = keyName && inner.querySelector(`[data-key="${CSS.escape(keyName)}"]`); if (t) t.focus({ preventScroll: true });
      return;
    }
    if (!v || v.g !== g.id) this.moreOpen = false;
    this.html_ = html;
    const gid = g.id;
    const N = k.getAttribute("data-design") === "2" && k._needles;   // PR-4 del 2: "Alla rum" flyger tillbaka till huset, fokus på rummets nål
    P.openUp({ id: "room", g: gid, title: g.nameLabel, changes, ...(N ? { returnTo: () => N.allRoom(), tbkText: "Alla rum" } : {}), draw: (el) => { el.innerHTML = this.html_; }, close: () => { if (k._selected === gid) k._closePanel(false); } })
      .then((ok) => { if (!ok && k._selected === gid) k._closePanel(false); }, (e) => console.error("sg-hus-3d: rummets ark", e));   // "Fortsätt ändra" i ett annat ark
  }

  sheetClick(e) {
    const k = this.k; if (!this.roomSheet()) return;
    if (k._longPressed) { k._longPressed = false; if (e.detail) return; }   // detail 0 = tangentbord
    const b = e.target.closest("button[data-act]"); if (!b || !k._sheet.el.querySelector(".sgark-inre").contains(b)) return;
    if (b.dataset.act === "scen") return k._call("scene", "turn_on", b.dataset.e);
    if (b.dataset.act === "kurva") { k._curveType = b.dataset.typ; return this.show(); }   // D8-10
    if (b.dataset.act === "just") { this.just.assign(k._groupData(k._selected), Number(b.dataset.v)); return this.show(false); }
    if (b.dataset.act === "klim") return k._call("climate", "set_temperature", b.dataset.e, { temperature: Number(b.dataset.t) });
    k._panelClick(e);
  }
}
