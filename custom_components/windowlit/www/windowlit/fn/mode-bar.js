import { sceneLamps, sceneShort } from "./scene-lights.js";
import { openPreview } from "./favorites.js";
import { houseLamps } from "./house-lamps.js";

import { MODES } from "./mode.js";
import { stateWord } from "./text.js";
import { t as T, say, byName } from "./lang.js";
import { icon } from "./icons.js";
import { dial, goalNumbers, goalOf, tempHome, tempUnit, tempWords, told } from "./home-units.js";
import { lampOrder } from "./order.js";
import { Announcer, plain } from "./announce.js";
import { right } from "./ui/ui.js";
import { curveRoom } from "./ui/kurva.js";
import { Adjust, ADJUST_CSS } from "./adjust.js";
import { frontLock, lockText } from "./outer-doors.js";
import { backInRow } from "./back.js";

const NAME = { styr: "Control", koll: "Check", utforska: "Explore", planera: "Design" };
const EXPLORE = ["ga", "time", "photo", "season", "sun"];
const LS_LATEST = "sg_rum_senast";
const MORE_DOM = ["switch", "fan", "cover", "media_player", "climate", "lock", "vacuum", "humidifier", "light", "input_boolean", "button", "select", "number"];
import { esc, styleEl } from "../overview.js";
const number = (v) => String(Math.round(v * 10) / 10).replace(".", globalThis.sgD || ",");

const UTF = EXPLORE.map((f) => `.ovrad[data-fn="${f}"]`).join(",");
const MODES_CSS = `
  .sglr{display:flex;flex-wrap:wrap;gap:4px;padding:6px 10px 0;background:var(--sg-bakgrund);border-bottom:1px solid var(--sg-linje)}
  .sglr[hidden]{display:none}
  :host([data-design="2"]) .kort.smal .sglr{position:sticky;bottom:0;z-index:4;box-shadow:0 -1px 0 var(--sg-linje)}   
  .kort.smal .sglr{gap:2px;padding:6px 6px 0}.kort.smal .sglr button{padding:12px 4px 4px}   
  .sglr button{flex:1 1 0;min-width:min-content;display:inline-flex;align-items:center;align-content:flex-start;justify-content:center;flex-wrap:wrap;gap:2px 8px;padding:12px 10px 4px;
    border-radius:var(--sg-r) var(--sg-r) 0 0;border-bottom:3px solid transparent;color:var(--sg-text-2);font-weight:600}
  .sglr button[aria-selected="true"]{color:var(--sg-text);background:var(--sg-kontroll);border-bottom-color:var(--sg-aktiv);font-weight:700}
  .kort:has(.fnk[aria-expanded="true"]) .sglr button[aria-selected="true"]{background:none;border-bottom-color:transparent}.kort:has(.fnk[aria-expanded="true"]) .sglr .sg-seg-mark{visibility:hidden}   /* the settings are open: one place is marked, the gear */
  .sglr button[hidden]{display:none}
  .sglr .mrk{display:inline-flex;white-space:nowrap;align-items:center;gap:5px;font-size:var(--sg-fs-s);font-weight:600;color:var(--sg-text-2)}
  .sglr .mrk[hidden]{display:none}.mrkn{display:none;font-style:normal}:is(.smal,.sgsida,.sgdator) .mrkn{display:inline}:is(.smal,.sgsida,.sgdator) .mrkt{position:absolute;clip-path:inset(50%)}
  .sglr .mrk .prick{background:var(--sg-tand);border-color:var(--sg-tand-kant)}
  .sgverk{display:flex;flex-wrap:wrap;gap:0 8px;padding:0 10px;background:var(--sg-bakgrund)}
  .sgverk>*{margin:6px 0}
  .kort.smal .topp{top:10px;max-width:calc(100% - var(--hb,210px))}
  .hem{display:inline-flex;align-items:center;gap:6px;padding:0 12px}.hem svg{display:block}
  .topp .io{border-radius:var(--sg-r-stor);display:inline-flex;align-items:center;gap:8px}
  .topp .io svg{width:20px;height:20px;fill:currentColor}
  .smal .topp>.rad{flex-wrap:nowrap}.smal .topp .v2d{flex:none;justify-content:center}.smal .topp .io{padding-inline:12px}.smal .topp .io:is(.lgh,.tight){width:44px;padding:0;justify-content:center}.smal .topp .io:is(.lgh,.tight) span{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap} 
  @media (max-width:379px){.kort.smal>.ram>.hoger{gap:4px}}
  .chips.rum{flex-wrap:wrap;overflow-x:visible}
  .chips.rum .chip.ov{display:none}
  .chips.rum .fler{font-weight:600}
  .chips.rum .fler[hidden]{display:none}
  
  .kort[data-lage]:not([data-lage=styr])>.chips.rum{display:none}
  .kort[data-lage]:not([data-lage=utforska])>:is(.chips.lager,.chips.platser,.entlista){display:none!important}
  .kort>.verktyg{display:none}   
  .kort[data-lage] .ovvi>.ovrad[data-fn=bildlage]{display:none}   
  .kort:is([data-lage=styr],[data-lage=koll]) .sgverk{display:none}
  .kort[data-lage=utforska] .sgverk>:not(.vxk):not(.zbk){display:none!important}
  .kort[data-lage=planera] .sgverk>:is(.vxk,.zbk){display:none!important}
  .kort[data-lage=styr] .oversikt>:not(.ovrad[data-fn="goodnight"]){display:none}
  .kort[data-lage=styr] .oversikt{padding:0}   
  .kort[data-lage=styr] .oversikt>.ovrad{margin:8px 10px 2px}
  
  @media (min-height:480px){.kort.smal[data-lage=styr]:not([data-ark]){overflow:clip}.kort.smal[data-lage=styr]:not([data-ark])>.ram{position:sticky;top:var(--sg-topp);z-index:5}}
  .kort[data-lage=koll] .oversikt>.ovverk{display:none}
  .kort:is([data-lage=utforska],[data-lage=planera]) .oversikt>.ovrad{display:none}
  .kort:is([data-lage=utforska],[data-lage=planera]) .ovverk{border:0;background:none}
  .kort:is([data-lage=utforska],[data-lage=planera]) .ovverk>summary{display:none}
  .kort[data-lage=utforska][data-admin] .ovvi>.ovrad:not(${UTF}){display:none}
  .kort[data-lage=planera] .ovvi>:is(${UTF}){display:none}
  
  .sgscn{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,6.75rem),1fr));gap:8px;margin:4px 0 12px}
  .sgscn button{display:flex;flex-direction:column;justify-content:center;gap:2px;min-height:60px;min-width:0;padding:8px 12px;text-align:start;overflow-wrap:anywhere;border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll)}
  .sgscn b{display:flex;align-items:center;gap:6px;font-weight:600}.sgscn small{color:var(--sg-text-2)}
  .sgscn button[aria-current]{border:2px solid var(--sg-text);padding:7px 11px}
  .sgrum .allt,.sgrum .klim button{border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll);padding:0 14px}
  .sgrum .allt{display:block;width:100%;margin:2px 0 6px}
  .sgrum .klim button{width:48px;padding:0;font-size:var(--sg-fs-l)}
  .sgmer{margin-top:8px;border-top:1px solid var(--sg-linje)}
  .sgmer>summary{display:flex;align-items:center;min-height:44px;cursor:pointer;font-weight:600}
  .sgmer>summary:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .sgmer ul{list-style:none;margin:0;padding:0}
  .sgmer .sg-varde{margin-left:auto}
  .sgrum h3{margin:12px 0 4px;padding-top:8px;border-top:2px solid var(--sg-kant);font-size:var(--sg-fs);color:var(--sg-text-2)}
`;

/** On a narrow card Outside and 2D share the row with the round buttons, and Undo is one more of them. When the word has no room the button shows its picture only; its label still says it all. */
export function fitTop(card, top) {
  const io = top && top.querySelector(".io"); if (!io) return; io.classList.remove("tight");
  if (card && card.matches(".smal") && io.offsetWidth && (io.scrollWidth > io.clientWidth + 1 || io.parentElement.scrollWidth > io.parentElement.clientWidth + 1)) io.classList.add("tight");
}
export const IO_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7h10l-3-3 1.4-1.4L21 8l-5.6 5.4L14 12l3-3H7zm10 10H7l3 3-1.4 1.4L3 16l5.6-5.4L10 12l-3 3h10z"/></svg>';

/** Writes the sheet of a room anew under somebody who has scrolled down in it: a curve that is being fetched takes the place of the one before it, an open table stays open, and nothing jumps. */
export function rewrite(inner, html) {
  const old = inner.querySelector(".sgkurva"), h = old ? old.offsetHeight : 0, table = !!old?.querySelector("details[open]"), y = inner.scrollTop, page = window.scrollY;
  inner.innerHTML = html;
  const now = inner.querySelector(".sgkurva"); if (now && h && now.getAttribute("aria-busy") === "true") now.style.minHeight = h + "px";
  if (table) now?.querySelector("details")?.setAttribute("open", "");
  if (inner.scrollTop !== y) inner.scrollTop = y; if (window.scrollY !== page) window.scrollTo(window.scrollX, page);
}

export class StatusRow {
  constructor(k) { this.k = k; this.active = false; this.expanded = false; this.latest = []; this.pressT = 0; this.width = 0; this.html_ = ""; }

  mount(s) {
    const k = this.k, card = k._card, frame = card.querySelector(".ram");
    const st = styleEl(MODES_CSS); s.appendChild(st); s.appendChild(styleEl(ADJUST_CSS));
    this.just = new Adjust(k, { changed: () => { if (this.roomSheet()) this.show(false); }, failed: (text) => { k._message(text); clearTimeout(k._entWithT); k._entWithT = setTimeout(() => k._message(""), 6000); } });
    try { this.latest = JSON.parse(localStorage.getItem(LS_LATEST) || "[]").slice(0, 3); } catch (e) { this.latest = []; }

    const lr = (this.lr = document.createElement("div"));
    lr.className = "sglr"; lr.setAttribute("role", "tablist"); lr.setAttribute("aria-label", "Mode"); lr.hidden = true;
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
    lr.addEventListener("focusout", (e) => {
      if (lr.contains(e.relatedTarget)) return;
      for (const b of lr.querySelectorAll("[role=tab]")) b.tabIndex = b.getAttribute("aria-selected") === "true" ? 0 : -1;
    });

    const building = (this.building = document.createElement("div"));
    building.className = "sgverk"; building.setAttribute("role", "group"); building.setAttribute("aria-label", "Tools in this mode");
    const peak = s.querySelector(".topp");
    for (const el of [...peak.children]) if (!el.matches(".rad,.tbk,.tillbaka")) building.appendChild(el);   // the view and Back stay over the picture
    backInRow(s);
    frame.after(lr, building);

    const room = k._chipsEl; room.classList.add("rum");
    const multi = (this.multi = document.createElement("button"));
    multi.type = "button"; multi.className = "chip fler"; multi.dataset.sg = "fler-rum"; multi.hidden = true; multi.setAttribute("aria-expanded", "false");
    multi.addEventListener("click", () => { this.expanded = !this.expanded; this.limit(); multi.focus(); });
    room.addEventListener("pointerdown", () => { this.pressT = Date.now(); });
    if (k._sheet && k._sheet.el) room.after(k._sheet.el);

    const sheet = k._sheet && k._sheet.el;
    if (sheet) {
      sheet.addEventListener("click", (e) => this.sheetClick(e));
      sheet.addEventListener("change", (e) => { const t = e.target; if (t.dataset && t.dataset.act === "just" && this.roomSheet()) { this.just.assign(k._groupData(k._selected), Number(t.value)); this.show(false); } });
      sheet.addEventListener("pointerdown", (e) => { if (this.roomSheet()) k._longPressStart(e); });
      for (const ev of ["pointerup", "pointercancel", "pointerleave", "pointermove"]) sheet.addEventListener(ev, () => k._longPressStop());
      sheet.addEventListener("toggle", (e) => { if (e.target.classList && e.target.classList.contains("sgmer")) this.moreOpen = e.target.open; }, true);
    }
    k.addEventListener("sg-lage", (e) => this.modeModified(e.detail));
    import("./collapse.js" + new URL(import.meta.url).search).then((m) => { k._holdMode = m.holdMode; m.collapse(s, (x) => T(k._hass, x)); }).catch((e) => console.error("sg-hus-3d: collapse.js", e));

    if (window.ResizeObserver) new ResizeObserver(() => { const b = room.clientWidth; if (b && Math.abs(b - this.width) > 20) { this.width = b; this.limit(); } }).observe(room);
  }

  roomSheet() { const v = this.k._sheet && this.k._sheet.v; return v && v.id === "room" ? v : null; }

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
    const P = k._sheet, fromPlan = !admin && !!P && !!P.v && P.v.before === "planera";   // the rights were taken away while a page from Design is open: leave it, and ask about unsaved changes once
    if (active && fromPlan && !this.leaving) this.choose("styr");
    this.leaving = fromPlan;
  }

  choose(modeKey) {
    const k = this.k, P = k._sheet;
    if (modeKey === "styr" && k._mode.modeKey === "styr" && P && P.v && P.v.before) {   // a page opened from another tab: leave it, and do not go back there
      P.stay = true; P.close({ silent: true }).catch((e) => console.error("sg-hus-3d: mode switch", e)).finally(() => { P.stay = false; });
      return;
    }
    if (k._mode.modeKey === modeKey) {
      if (modeKey === "styr" && !(P && P.v) && k._phoneView?.press()) return;   // a phone: the lit tab folds the panel out and away
      if (k._laptop && k._laptop.turnedOn && k._sheet.v && !k._laptop.statusSheet(k._sheet.v)) k._sheet.close({ silent: true });
      return;
    }
    k._mode.swap(modeKey).catch((e) => console.error("sg-hus-3d: mode switch", e));
  }

  /** The lit tab: the mode, or the tab that a page on top was opened from ("Try an extension" belongs to Design). */
  mark() {
    if (!this.lr) return; const m = this.k._mode.modeKey, v = this.k._sheet && this.k._sheet.v, lit = m === "styr" && v && v.before ? v.before : m;
    for (const b of this.lr.querySelectorAll("[role=tab]")) { const choice = b.dataset.lage === lit; b.setAttribute("aria-selected", String(choice)); b.tabIndex = choice ? 0 : -1; }
  }

  modeModified(d) {
    const k = this.k, card = k._card; if (!this.lr || !d) return;
    const before = card.dataset.lage;
    this.mark();
    if (!this.active) return;
    card.dataset.lage = d.modeKey;
    if (before === d.modeKey) return;
    if (d.modeKey !== "styr" && this.roomSheet()) k._closePanel(false);
    if (d.modeKey === "utforska" || d.modeKey === "planera") { const g = card.querySelector(".ovverk"); if (g) g.open = true; }
    if (d.modeKey === "styr") this.arrange(true);
  }

  noteChoice(id) {
    this.latest = [id, ...this.latest.filter((x) => x !== id)].slice(0, 3);
    try { localStorage.setItem(LS_LATEST, JSON.stringify(this.latest)); } catch (e) {   }
  }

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

  limit() {
    const k = this.k, room = k._chipsEl, multi = this.multi; if (!room || !multi || !room.isConnected) return;
    const chips = [...room.querySelectorAll(".chip:not(.fler)")];
    for (const c of chips) c.classList.remove("ov");
    multi.hidden = true;
    const isVisible = chips.filter((c) => !c.hidden);
    if (!this.active || room.offsetParent === null || !isVisible.length || (k._laptop && k._laptop.turnedOn)) return;
    // As a list the button has a row of its own under four rows of rooms; as chips it shares the last row.
    const own = k.getAttribute("data-design") === "2", max = own ? 4 : k.dataset.skarm === "tile" && k._card.clientWidth >= 600 ? 3 : 2;
    const rows = [...new Set(isVisible.map((c) => c.offsetTop))].sort((x, y) => x - y);
    if (rows.length <= max) return;
    multi.hidden = false;
    if (this.expanded) { multi.textContent = "Fewer rooms"; multi.setAttribute("aria-expanded", "true"); return; }
    multi.textContent = "More rooms (99)"; multi.setAttribute("aria-expanded", "false");
    const limit = rows[max - 1];
    for (const c of isVisible) if (c.offsetTop > limit) c.classList.add("ov");
    for (let i = isVisible.length - 1; !own && i > 0 && multi.offsetTop > limit; i--) isVisible[i].classList.add("ov");
    const selected = k._chips && k._chips[k._selected];
    if (selected && selected.classList.contains("ov")) { const last = isVisible.filter((c) => !c.classList.contains("ov")).pop(); if (last) { last.classList.add("ov"); last.before(selected); selected.classList.remove("ov"); } }
    const a = k.shadowRoot.activeElement; if (a && a.classList && a.classList.contains("ov")) multi.focus({ preventScroll: true });
    multi.textContent = say("More rooms ({n})", { n: isVisible.filter((c) => c.classList.contains("ov")).length });
  }

  update() {
    const k = this.k, d = k._data; if (!this.lr || !d) return;
    this.profile();
    const n = houseLamps(k).filter((e) => k._on(e)).length;
    const m = this.lr.querySelector(".mrk"), t = m.querySelector(".mrkt"), txt = T(k._hass, "{n} on", { n });
    m.hidden = !n; if (t.textContent !== txt) t.textContent = txt; m.lastChild.textContent = n;
    this.arrange(false);
  }

  regions(g) { const o = (this.k._data && this.k._data.regions) || {}; return Object.keys(o).filter((a) => g.room.includes(o[a])); }

  iTheRoom(g) {
    const k = this.k, h = k._hass, out = { scener: [], climate: [], more: [], air: [] }; if (!h || !h.states) return out;
    const zoneArea = this.regions(g), lamps = new Set(g.light);
    for (const id of Object.keys(h.states)) {
      const dom = id.split(".")[0], reg = h.entities && h.entities[id];
      if (reg && (reg.hidden || reg.hidden_by || reg.entity_category)) continue;
      if (dom !== "sensor" && k._hides?.(id)) {   // a child's or a babysitter's screen shows no control that only answers no
        if (dom === "lock" && k._sitterMode() && zoneArea.includes(k._entRegion(id))) (out.locks ||= []).push(id);   // whether the door is locked is still told, as text
        continue;
      }
      const iZoneArea = zoneArea.includes(k._entRegion(id));
      if (dom === "scene") { if (iZoneArea || zoneArea.some((a) => id.startsWith("scene." + a + "_"))) out.scener.push(id); continue; }
      if (!iZoneArea || lamps.has(id) || g.temp === id) continue;
      if (dom === "sensor") { const dc = h.states[id].attributes && h.states[id].attributes.device_class; if (dc === "humidity" || dc === "carbon_dioxide") out.air.push(id); continue; }
      if (dom === "climate") out.climate.push(id);
      else if (MORE_DOM.includes(dom)) out.more.push(id);
    }
    const nm = (a, b) => byName(k._name(a), k._name(b));
    out.scener.sort(nm); out.more.sort(nm);
    return out;
  }

  /** That the front door is unlocked, in the room it leads to; "" in every other room. */
  lockHere(g) { const l = frontLock(this.k); return l && l.room && g.room.includes(l.room) ? lockText(this.k, l) : ""; }

  html(g) {
    const k = this.k, tempE = g.temp && k._stat(g.temp);
    const TW = (s) => tempWords(k._hass, s), tv = tempE ? tempHome(k._hass, tempE) : NaN, tn = Number.isFinite(tv) ? `${number(tv)} ${tempUnit(k._hass)}` : null;
    const count = g.light.filter((e) => k._on(e)).length;
    const ir = this.iTheRoom(g);
    const unlocked = this.lockHere(g);
    if (ir.scener.length && !this.sceneOn) { this.sceneOn = () => null; import("./dashboard-scene.js").then((m) => { this.sceneOn = m.activeScene; this.show(); }).catch((e) => k._error("the scene that is on", e)); }
    const isOnNow = ir.scener.length ? this.sceneOn(k._hass, ir.scener.map((entity) => ({ entity, name: k._name(entity) })))?.entity : null;
    const scener = ir.scener.length ? `<h3 id="sgsc-h">Scenes</h3><div class="sgscn" role="group" aria-labelledby="sgsc-h">${ir.scener.map((e) => `<button type="button" data-act="scen" data-e="${esc(e)}" data-key="s-${esc(e)}"${e === isOnNow ? ' aria-current="true"' : ""} title="${esc(k._name(e))}"><b>${e === isOnNow ? icon("tick", { label: say("The scene is on") }) : ""}${esc(sceneShort(k._name(e), g.nameLabel))}</b>${((n) => n ? `<small>${esc(n)}</small>` : "")(sceneLamps(k._hass, k._hass.states[e]))}</button>`).join("")}</div>` : "";
    const alla = g.light.length ? `<button type="button" class="allt" data-act="alla" data-key="alla">${say(count ? "Turn off all ({n})" : "Turn on all ({n})", { n: count || g.light.length })}</button>` : "";
    const climate = ir.climate.map((e) => {
      const s = k._stat(e), a = (s && s.attributes) || {}, g = goalOf(s), goal = g?.t, now = told(a.current_temperature) ?? NaN, n = esc(k._name(e)), does = a.hvac_action;
      // It says when it cools. With two goals it also says when it heats; with one it is as it always was.
      const note = !g ? "" : does === "cooling" || (does === "heating" && !("t" in g)) ? T(k._hass, does) : s.state === "cool" ? stateWord(k._hass, s) : "", nowText = isFinite(now) ? `(${TW(say("now {n} °C", { n: number(now) }))})` : "";
      const more = `<button type="button" class="info" data-act="info" data-e="${esc(e)}" data-key="i-${esc(e)}" aria-label="${say("More information about {a}", { a: n })}">⋯</button>`;
      // Two goals are changed in Home Assistant's own dialog: how close they may stand differs between devices, and no thermostat tells it.
      if (g && !("t" in g)) return `<div class="sg-rad"><span class="sg-namn">${n}: ${goalNumbers(g, number)} ${tempUnit(k._hass)}</span><span class="sg-varde">${[nowText, esc(note)].filter(Boolean).join(" ")}</span>${more}</div>`;
      if (!g) return `<div class="sg-rad"><span class="sg-namn">${n}</span><span class="sg-varde">${[esc(s ? stateWord(k._hass, s) : ""), s && !/^(unavailable|unknown)$/.test(s.state) ? nowText : ""].filter(Boolean).join(" ")}</span>${more}</div>`;
      if (k.getAttribute("data-design") === "2") return right({ ent: e, nameLabel: k._name(e), goal, now: isFinite(now) ? now : null, unit: tempUnit(k._hass), note, ...dial(k._hass, a) });
      const { step } = dial(k._hass, a), down = Math.max(told(a.min_temp) ?? -99, goal - step), up = Math.min(told(a.max_temp) ?? 99, goal + step);
      return `<div class="sg-rad klim"><span class="sg-namn">${n}: ${number(goal)} ${tempUnit(k._hass)}${nowText ? ` <span class="sg-varde">${nowText}</span>` : ""}${note ? ` <span class="sg-varde">${esc(note)}</span>` : ""}</span>
        <button type="button" data-act="klim" data-e="${esc(e)}" data-t="${down}" data-key="k-${esc(e)}" aria-label="${TW(say("{a}: lower to {n} °C", { a: n, n: number(down) }))}">−</button>
        <button type="button" data-act="klim" data-e="${esc(e)}" data-t="${up}" data-key="kp-${esc(e)}" aria-label="${TW(say("{a}: raise to {n} °C", { a: n, n: number(up) }))}">+</button></div>`;
    }).join("");
    const lamps = lampOrder(k, g).map((e) => {
      const n = esc(k._name(e));
      return `<div class="lamp sg-rad" data-e="${esc(e)}">${k._control.breaker(e)}
        <button type="button" class="info" data-act="menu" data-e="${esc(e)}" data-key="i-${esc(e)}" aria-label="${say("More options for {a}", { a: n })}">⋯</button></div>`;
    }).join("");
    const more = ir.more.length ? `<details class="sgmer"${this.moreOpen ? " open" : ""}><summary data-key="more">${say("+{n} more in the room", { n: ir.more.length })}</summary><ul>${ir.more.map((e) => {
      const n = esc(k._name(e)), br = k._control.controllable(e);
      return `<li class="${k._menu.hasKey(e) ? "lamp " : ""}sg-rad" data-e="${esc(e)}">${br ? k._control.breaker(e) : `<span class="sg-namn">${n}</span><span class="sg-varde">${esc(k._control.modeText(e))}</span>`}<button type="button" class="info" data-act="menu" data-e="${esc(e)}" data-key="i-${esc(e)}" aria-label="${say(k._menu.hasKey(e) ? "More options for {a}" : "More information about {a}", { a: n })}">⋯</button></li>`;
    }).join("")}</ul></details>` : "";
    const locks = (ir.locks || []).map((e) => `<div class="sg-rad"><span class="sg-namn">${esc(k._name(e))}</span><span class="sg-varde">${esc(k._control.modeText(e))}</span></div>`).join("");
    return `<div class="sgrum"><div>
        <p class="sam">${g.light.length ? say(g.light.length === 1 ? "{n} of {m} light on" : "{n} of {m} lights on", { n: count, m: g.light.length }) : say("No lights in the room.")}${tn ? ` · ${tn}` : ""}</p>
        ${unlocked ? `<p class="varn">${esc(unlocked)}</p>` : ""}</div>${scener}${this.just ? this.just.html(g) : ""}${alla}
      ${lamps ? `<div class="sgrlam">${lamps}</div>` : ""}${locks}${climate}${more}${k.getAttribute("data-design") === "2" ? curveRoom(k, g, () => this.show(), ir.air) : ""}</div>`;
  }

  // Told when a lamp or the lock changes while the room is open; the temperature moves too often to be read aloud.
  speak(g, P, fresh) {
    if (!P.el || !P.el.appendChild) return;
    const T1 = (this.teller ||= new Announcer(P.el)); if (fresh) T1.forget();
    const count = g.light.filter((e) => this.k._on(e)).length, open = this.lockHere(g);
    const text = [g.light.length ? say(g.light.length === 1 ? "{n} of {m} light on" : "{n} of {m} lights on", { n: count, m: g.light.length }) : "", open].filter(Boolean).join(". ");
    T1.tell(`${g.id}:${text}`, plain(text));
  }

  show(focusOn) {
    const k = this.k, g = k._groupData(k._selected), P = k._sheet; if (!g || !P) return;
    const html = this.html(g), changes = `${say("Changing: {a}", { a: g.nameLabel })} · ${say("{n} lights", { n: g.light.length })}`;
    const v = this.roomSheet(), hk = k._controlPanel && k._controlPanel.hk;
    if (!v && (!focusOn || (hk && hk.active()))) return; // the house check keeps its step and Next in view
    if (v && v.g === g.id && !focusOn) {
      this.speak(g, P); if (html === this.html_) return;
      const inner = P.el.querySelector(".sgark-inre"), a = k.shadowRoot.activeElement, keyName = a && inner.contains(a) && a.dataset ? a.dataset.key : null;
      this.html_ = html; rewrite(inner, html);
      const t = keyName && inner.querySelector(`[data-key="${CSS.escape(keyName)}"]`); if (t) t.focus({ preventScroll: true });
      return;
    }
    if (!v || v.g !== g.id) this.moreOpen = false;
    this.html_ = html; this.speak(g, P, true);
    const gid = g.id;
    const N = k.getAttribute("data-design") === "2" && k._needles;
    P.openUp({ id: "room", g: gid, title: g.nameLabel, changes, ...(N ? { returnTo: () => N.allRoom(), tbkText: "All rooms" } : {}), draw: (el) => { el.innerHTML = this.html_; }, close: () => { if (k._selected === gid) k._closePanel(false); } })
      .then((ok) => { if (!ok && k._selected === gid) k._closePanel(false); }, (e) => console.error("sg-hus-3d: rummets ark", e));
  }

  sheetClick(e) {
    const k = this.k; if (!this.roomSheet()) return;
    if (k._longPressed) { k._longPressed = false; if (e.detail) return; }
    const b = e.target.closest("button[data-act]"); if (!b || !k._sheet.el.querySelector(".sgark-inre").contains(b)) return;
    if (b.dataset.act === "scen") return openPreview(k, b.dataset.e);
    if (b.dataset.act === "kurva") { k._curveType = b.dataset.typ; return this.show(); }
    if (b.dataset.act === "just") { this.just.assign(k._groupData(k._selected), Number(b.dataset.v)); return this.show(false); }
    if (b.dataset.act === "klim") return k._call("climate", "set_temperature", b.dataset.e, { temperature: Number(b.dataset.t) });
    k._panelClick(e);
  }
}
