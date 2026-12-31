

import { tryAgain } from "./try-again.js";
import { ask, assignTheme, themeChoice, saveTheme } from "./style.js";
import { MODES } from "./themes.js";

import { displayLanguage, languageChoices, say, shortDate, why, byName } from "./lang.js";
import { ONLY, WHO_CSS, isNo, lockedRows, mark } from "./who-may.js";
const LANGUAGE_CHOICE = "sg_hus_sprak";

const LIST = { id: "itemList", nameLabel: "All tools" };
const TABS = [{ id: "display", ik: "tv", g: "This screen", nameLabel: "Screen" }, { id: "appearance", ik: "sun", g: "This screen", nameLabel: "Appearance" }, { id: "idle", ik: "moon", g: "This screen", nameLabel: "Screensaver" },
  { id: "home", ik: "home", g: "House", nameLabel: "Your home" }, { id: "people", ik: "crowd", g: "House", nameLabel: "People and devices" }, { id: "advanced", ik: "slider", g: "More", nameLabel: "Advanced" }, { id: "fil", ik: "load", g: "More", nameLabel: "File and export" }];
const TAB_FN = { appearance: ["tips"], idle: ["idle", "event-view", "vilavrid", "goodnight"], advanced: ["point-automation", "prestanda", "barnvakt"] };
const CLEAR_DAYS = 30;

export const SETTINGS_CSS = `
  .sgin :is(fieldset,.fngrp){border:0;border-radius:16px;background:var(--sg-yta-2,var(--sg-yta));margin:14px 0 0;padding:4px 12px 10px;min-width:0}
  .sgin fieldset .fngrp{margin:0;padding:0;border-radius:0;background:none;border-bottom:1px solid var(--sg-linje)}.sgin fieldset .fngrp[open]{padding-bottom:10px}
  .sgin legend{float:left;width:100%;box-sizing:border-box}.sgin legend+*{clear:both}
  .sgin legend{font-weight:600;padding:8px 0 4px;color:var(--sg-text-2)}
  .sgin [hidden]{display:none!important}
  .sgin fieldset>.fnrad:first-of-type{border-top:0}
  .sgin .fnval>:is(select,input){flex:1 1 12ch;min-width:0}
  .sgin details{border-bottom:1px solid var(--sg-linje)}
  .sgin summary{display:flex;align-items:center;gap:8px;min-height:48px;cursor:pointer;list-style:none;font-weight:600}
  .sgin summary>small{margin-inline-start:auto;font-weight:400;font-size:var(--sg-fs-s);color:var(--sg-text-2);text-align:end}
  .sgin summary:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:-2px}
  .sgin .ovrad{margin:8px 0 0!important;flex-wrap:wrap}
  .sgin .verktyg{display:flex;flex-direction:column;align-items:stretch;padding:0;margin:12px 0 0;background:none}
  .sgin .verktyg button,.sgin .inpa{padding:8px 14px}
  .sgin h3{margin:14px 0 4px;font-size:var(--sg-fs)}
  .sgin dl{margin:8px 0 0} .sgin dt{font-weight:600;margin-top:6px} .sgin dd{margin:0;color:var(--sg-text-2)}
${WHO_CSS}`;
import { esc } from "../overview.js";
import { foldRow } from "./fold-row.js";
import { needText } from "./feature-needs.js";
import { drawList, listMain } from "./tool-list.js";

const vxl = (a, nameLabel, turnedOn, b) => `<label class="fnrad"><input type="checkbox" role="switch" ${a}><span><span class="fnn">${nameLabel}</span><span class="fnpa" aria-hidden="true">${turnedOn}</span><span class="fnb">${b}</span></span></label>`;
const small = (s) => String(s).toLocaleLowerCase("sv");

export class Settings {

  constructor(k, o) { this.k = k; this.o = o; this.goal = null; this.lan = []; this.inner = null; this.tab = LIST.id; this.isOpen = new Set(); }

  get panel() { return this.k._sheet; }
  get open() { const v = this.panel && this.panel.v; return !!v && v.id === "settings"; }
  get button() { return this.k.shadowRoot.querySelector(".fnk"); }

  openUp(tab) {
    const F = this.k._fn; if (!F) return;
    this.goal = this.goal || "s:" + F.display.id;

    const fl = TABS.filter((x) => x.id !== "fil" || !F.admin); if (fl.length > 1) fl.unshift(LIST);
    if (!fl.some((x) => x.id === (tab || this.tab))) { tab = null; this.tab = fl[0].id; }
    return this.panel.openUpOver(this.button, {
      id: "settings", title: "Settings", itemList: fl[0] === LIST, tabs: fl, tab: tab || this.tab,
      draw: (el, f) => this.draw(el, f), close: () => { if (this._sab) this._sab.abort(); this.giveBack(); this.inner = null; },
    });
  }
  close(silent) { return this.open ? this.panel.close({ silent }) : Promise.resolve(true); }
  status(t) { if (this.open) this.panel.status(t); }
  goalObj() { const [t, v] = (this.goal || "").split(":"); return t === "t" ? { type: v } : { display: v }; }
  own() { return this.goalObj().display === this.k._fn.display.id; }
  q(s) { return this.inner && this.inner.querySelector(s); }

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
    if (tab === LIST.id) { el.replaceChildren(d); drawList(this.panel, this.k._hass, (this.panel.v.tabs || []).filter((f) => f !== LIST), d, "Options in Settings"); listMain(this.panel, this.k._hass, tab, "Settings", "Settings"); return; }
    d.innerHTML = ({ appearance: () => this.appearanceTab(), idle: () => this.idleTab(), home: () => `<div class="inhem" aria-live="polite"><p class="fnom">Searching your home …</p></div>${this.eventHtml()}`, people: () => this.peopleTab(), advanced: () => this.advancedTab(), fil: () => this.filHtml() }[tab] || (() => this.displayHtml()))();
    el.replaceChildren(d);
    const home = this.q(".inhem");
    if (home) tryAgain("system-list", (x) => (x ? import("./system-list.js" + x) : import("./system-list.js")), { forever: true, alive: () => home.isConnected, say: () => { home.innerHTML = `<p class="fnom">The list could not be loaded. Trying again by itself.</p>`; } }).then((m) => new m.SystemList(this.k, { status: (t) => this.status(t), close: () => this.close(true), isOpen: this.isOpen }).mount(home))
      .catch((e) => { if (home.isConnected) console.error("sg-hus-3d: system-list.js", e); });
    const sel = this.q("#fnmal"); if (sel) sel.value = this.goal;
    const bl = this.q(".inbild"); if (bl && !this.borrow(this.k.shadowRoot.querySelector('.ovrad[data-fn="bildlage"]'), bl)) bl.remove();
    const sn = this.q(".insnabb"); if (sn) import("./quick-render.js").then((m) => m.button(this, sn)).catch((e) => console.error("sg-hus-3d: quick-render.js", e));
    const lj = this.q(".inljus"); if (lj) import("./light-mode.js").then((m) => m.mount(this, lj)).catch((e) => console.error("sg-hus-3d: light-mode.js", e));
    const ni = this.q(".innight"); if (ni) import("./night-mode.js").then((m) => m.mount(this, ni)).catch((e) => console.error("sg-hus-3d: night-mode.js", e));
    const te = this.q(".inteman"); if (te) import("./theme-choice.js").then((m) => m.mount(this, te)).catch((e) => console.error("sg-hus-3d: theme-choice.js", e));
    const si = this.q(".insigns"); if (si) import("./sign-choice.js").then((m) => m.mount(this, si)).catch((e) => console.error("sg-hus-3d: sign-choice.js", e));
    const ow = this.q(".inown"); if (ow) import("./idle-choice.js").then((m) => m.panel(this, ow)).catch((e) => console.error("sg-hus-3d: idle-choice.js", e));
    const view = this.q(".invy"); if (view) import("./idle-board.js").then((m) => m.panel(this, view)).catch((e) => console.error("sg-hus-3d: idle-board.js", e));
    const pe = this.q(".inpeople"); if (pe) import("./person-picture-panel.js").then((m) => m.panel(this, pe)).catch((e) => console.error("sg-hus-3d: person-picture-panel.js", e));
    const me = this.q(".inmeasure"); if (me) import("./screen-measure-list.js").then((m) => m.mount(this, me)).catch((e) => console.error("sg-hus-3d: screen-measure-list.js", e));
    const ev = this.q(".inevents"), events = () => { if (ev.closest("details").open && !ev.sgOn) { ev.sgOn = true; import("./event-choice.js").then((m) => m.panel(this, ev)).catch((e) => { ev.sgOn = false; console.error("sg-hus-3d: event-choice.js", e); }); } }; if (ev) { ev.closest("details").addEventListener("toggle", events); events(); }
    const fi = this.q(".infil"); if (fi) this.borrow(this.k.shadowRoot.querySelector(".verktyg"), fi);
    d.addEventListener("toggle", (e) => { const g = e.target.dataset.grp; if (g) this.isOpen[e.target.open ? "add" : "delete"](g); }, true);
    d.addEventListener("change", (e) => this.others(e));
    d.addEventListener("click", (e) => this.click(e));
    d.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.id === "fnnamn") { e.preventDefault(); const b = this.q('[data-fn="dop"]'); if (b) b.click(); } });
    this.update();
    listMain(this.panel, this.k._hass, tab, "Settings", "Settings");
  }
  redraw(focus, txt) {
    if (!this.open) return;
    const a = this.k.shadowRoot.activeElement, i = this.panel.surface.querySelector(".sgark-inre"), held = this.panel.hold(), indoor = a && i.contains(a);
    this.panel.drawInner(); held();
    const f = focus && this.q(focus);
    if (f) f.focus({ preventScroll: true });
    else if (indoor) { const t = this.panel.surface.querySelector('[role=tab][aria-selected="true"]') || this.panel.surface.querySelector("h2"); if (t) t.focus({ preventScroll: true }); }
    if (txt) this.status(txt);
  }

  changed(profileSwap) { if (!this.open) return; if (profileSwap) this.redraw(); else this.update(); }

  displayChoice() {
    const L = this.k._fnLib, F = this.k._fn, goal = this.goalObj(), own = this.own(), typeName = Object.fromEntries(L.TYPES);
    if (!F.admin) return `<p class="fnom">The choices apply only to this screen and are saved in this browser.</p>`;
    const others = Object.entries(F.data.displays || {}).filter(([id]) => id !== F.display.id).sort((a, b) => byName(a[1].nameLabel, b[1].nameLabel));
    const date = (d) => { const t = Date.parse(d); return isNaN(t) ? "" : `, ${say("last seen {a}", { a: shortDate(this.k._hass, t) })}`; };
    return `<div class="fnval"><label for="fnmal">Applies to:</label><select id="fnmal">
        <option value="s:${esc(F.display.id)}">${F.nameLabel() === "This screen" ? say("This screen") : say("This screen – {a}", { a: esc(F.nameLabel()) })}</option>
        ${others.length ? `<optgroup label="Other screens">${others.map(([id, x]) => `<option value="s:${esc(id)}">${esc(x.nameLabel || id)} (${esc(say(typeName[x.type] || x.type || "?"))}${date(x.latest_seen)})</option>`).join("")}</optgroup>` : ""}
        <optgroup label="Default for all screens of the type">${L.TYPES.map(([t, n]) => `<option value="t:${t}">${say("{a} (standard)", { a: say(n) })}</option>`).join("")}</optgroup>
      </select></div>
      <p class="fnom">${goal.type ? say("Applies to all screens of type {a} that have no choices of their own. Saved in HA.", { a: esc(small(say(typeName[goal.type]))) })
        : own ? `<strong style="overflow-wrap:anywhere">${esc(F.nameLabel())}</strong> <span>Saved in HA.</span>` : say("Saved in HA and takes effect on {a} within two minutes.", { a: esc(F.nameLabel(goal.display)) })}</p>`;
  }
  breaker(f) {
    const k = this.k, L = k._fnLib;
    return vxl(`data-id="${f.id}"`, esc(f.nameLabel), "", `${esc([say(f.description), needText(k._hass, f.id)].filter(Boolean).join(" "))} · ${esc(say(L.costText(f.cost)))}${f.admin ? ` · ${esc(say(ONLY))}` : ""}${f.modelRef && k._data && k._data.drawn && !k._fn.fits(f) ? ` · ${say("off: applies only to the house model, not the drawn house")}` : ""}<span class="fnx"></span>`);
  }
  fnList() { const F = this.k._fn; return this.k._fnLib.FEATURES.filter((f) => (!f.admin || F.admin) && F.fits(f)); }
  tabFn(tab) { const ids = TAB_FN[tab] || []; return this.fnList().filter((f) => ids.includes(f.id)).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)); }
  slopeDir(id, heading, inner, now = "") { return foldRow(this.isOpen, id, heading, now, inner); }
  breakerField(legend, fs) { return fs.length ? `<fieldset><legend>${esc(legend)}</legend>${fs.map((f) => this.breaker(f)).join("")}</fieldset>` : ""; }

  displayHtml() {
    const L = this.k._fnLib, F = this.k._fn, goal = this.goalObj(), own = this.own(), x = goal.display && (F.data.displays || {})[goal.display];
    if (!F.admin) {
      const P = L.PROFILER[F.profile()] || L.PROFILER.alla, typeName = Object.fromEntries(L.TYPES);
      const l = F.displayRead(), on = (v) => say(v ? "Yes" : "No");
      return this.displayChoice() + lockedRows("About this screen", [["Name", say(F.nameLabel())], ["Type", say(typeName[F.type()] || F.type())], ["Profile", say(P.nameLabel) + (P.desc ? ` – ${say(P.desc)}` : "")], ["View only", on(l.only)], ["Lock the angle", on(l.angle)]]) +
        lockedRows("For the whole home", [["Quick card picture", say("Draws new pictures of the home for the quick card.")], ["Other screens", say("Names, profiles and choices of the other screens, and reloading them.")]]);
    }
    let h = this.displayChoice();
    if (x) h += this.slopeDir("dop", `<span>Name and type</span> ${mark()}`, `<div class="fnval"><label for="fnnamn">Name:</label><input id="fnnamn" maxlength="40" value="${esc(x.nameLabel || "")}" autocomplete="off"></div>
      <div class="fnval"><label for="fntyp">Type:</label><select id="fntyp">${L.TYPES.map(([t, n]) => `<option value="${t}"${x.type === t ? " selected" : ""}>${n}</option>`).join("")}</select></div>
      <div class="fnval"><button type="button" data-fn="dop">Save name and type</button>${own ? "" : `<button type="button" data-fn="forget">Forget the screen</button>`}</div>`);
    if (goal.display) {
      const l = F.displayRead(goal.display), rad = (id, nameLabel, txt) => vxl(`data-las="${id}"${l[id] ? " checked" : ""}`, nameLabel, l[id] ? "ON" : "OFF", txt);
      h += this.profileHtml(goal.display) + `<fieldset><legend><span>Screen locks</span> ${mark()}</legend>${rad("only", "View only", "The screen shows everything but controls nothing.")}${rad("angle", "Lock the angle", "The house can be moved and zoomed but not rotated.")}</fieldset>`;
    } else h += `<p class="fnom">Profile and locks are set per screen. Choose a screen above.</p>`;
    const old = this.oldDisplays().length;
    h += this.slopeDir("snabb", `<span>Quick card picture</span> ${mark()}`, `<div class="insnabb"></div>`);
    return h + this.slopeDir("others", `<span>Other screens</span> ${mark()}`, `<p class="fnom">Reloads the house on all other open screens. A screen in use waits until it has been untouched for half a minute and nothing is unsaved.</p><div class="fnval"><button type="button" data-fn="laddaom">Reload the other screens</button></div>
      <p class="fnom">${old ? say(old === 1 ? "{n} screen has not been seen for {a} days. A screen that is opened again is registered anew and gets the type's default choices." : "{n} screens have not been seen for {a} days. A screen that is opened again is registered anew and gets the type's default choices.", { n: old, a: CLEAR_DAYS }) : say("All screens have been seen in the last {a} days.", { a: CLEAR_DAYS })}</p>
      ${old ? `<div class="fnval"><button type="button" data-fn="clear">${say("Clear screens not seen in {a} days ({b})", { a: CLEAR_DAYS, b: old })}</button></div>` : ""}`);
  }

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
    return this.displayChoice() + (own ? this.appearanceHtml() : `<p class="fnom">Theme, picture quality and Picture mode are set on the screen itself.</p>`) +
      this.breakerField("Help text", this.tabFn("appearance")) +
      `<details><summary>How to control the view</summary><p class="fnom">${esc(((t) => t._sgFull || t.textContent)(this.k.shadowRoot.querySelector(".tips")))}</p></details>`;
  }

  appearanceHtml() {
    const k = this.k, c = k._config || {}, N = this.o.qualityName, yt = c.theme && small(c.theme) !== "auto", yk = c.quality && c.quality !== "auto", pointAt = matchMedia("(pointer:coarse)").matches;
    let v = "auto"; try { v = localStorage.getItem(this.o.lsQuality) || "auto"; } catch (e) {   }
    const tv = yt ? k.getAttribute("data-tema") : themeChoice(), choice = (l, now) => l.map(([id, n]) => `<option value="${id}"${id === now ? " selected" : ""}>${esc(n)}</option>`).join("");
    const kv = Object.entries(N).map(([id, n]) => [id, id === "auto" ? say("{a} (now {b})", { a: say(n), b: say(N[k._q] || "?") }) : id === "ultra" && pointAt ? say("{a} – heavy on the tablet", { a: say(n) }) : n]);
    return `<div class="inteman"></div><fieldset><legend>Appearance on this screen</legend>
      <div class="innight"></div>
      <div class="fnval"><label for="fntema">Light or dark:</label><select id="fntema"${yt ? " disabled" : ""}>${choice(MODES, tv)}</select></div>
      ${yt ? `<p class="fnom">The theme is locked in the card settings (YAML).</p>` : ""}
      <div class="fnval"><label for="fnsprak">Language:</label><select id="fnsprak">${choice([["", "Same as Home Assistant"], ...languageChoices()], displayLanguage())}</select></div>
      <div class="fnval"><label for="fnkval">Picture quality:</label><select id="fnkval"${yk ? " disabled" : ""}>${choice(kv, yk ? c.quality : v)}</select></div>
      <p class="fnom">${say(yk ? "Locked in the card settings (YAML)." : "Ultra: real surfaces, sky light, soft shadows and corner shading – for the computer.")}${k._rest ? ` ${say("This card shows the screensaver, which has its own picture quality and never goes below Medium.")}` : ""} ${say("Now: {a}.", { a: esc(say(N[k._q] || "?")) })}</p>
      <div class="inljus"></div>
      <div class="inbild"></div></fieldset>
      <div class="insigns"></div>`;
  }

  idleTab() {
    const fs = this.tabFn("idle"), F = this.k._fn;
    // the screensaver first: what the card itself does on a wall tablet is another thing, and has its own "Applies to"
    return `<div class="${F.admin ? "invy" : "inown"}"></div>` + foldRow(this.isOpen, "wallcard", "<span>The 3D card on a wall tablet</span>", esc(say("Off")), `${this.displayChoice()}<p class="fnom">For the wall tablet: what the screen does when nobody touches it, and in the evening.</p>${fs.map((f) => this.breaker(f)).join("") || `<p class="fnom">Nothing to set here for this screen.</p>`}`, " data-on") + (F.admin ? "" : lockedRows("For the whole home", [["Screensaver angle", say("Which way the house is seen on every wall tablet, and where the flag stands.")], ["Where the information comes from", say("Which sensors and calendars the screensaver reads.")]]));
  }
  eventHtml() {
    const F = this.k._fn, n = (F.data?.events || []).length;
    return F.admin ? this.slopeDir("events", `<span>When something happens</span> ${mark()}`, `<div class="inevents"></div>`, esc(n ? say("{n} chosen", { n }) : say("Nothing chosen"))) : lockedRows("For the whole home", [["When something happens", say("Which gate, car and parcel sensor shows the camera for a moment.")]]);
  }
  peopleTab() { return this.k._fn.admin ? `<div class="inpeople"></div>` : lockedRows("For the whole home", [["Pictures", say("Which picture each person and tracked device has, on every screen.")]]); }
  advancedTab() {
    const F = this.k._fn, own = this.own(), goal = this.goalObj();
    let h = this.displayChoice();

    if (own) {
      const hide = F.view().hide, vl = F.viewLast(), vs = this.fnList().filter((f) => f.kind === "tools");
      const rad = (f) => {
        const yaml = F.last(f.id) === "yaml", isVisible = !yaml && !hide.includes(f.id), read = yaml ? say("Locked in the card settings (YAML)") : vl ? say(ONLY) : "";
        return vxl(`data-dolj="${f.id}"${isVisible ? " checked" : ""}${read ? " disabled" : ""}`, esc(f.nameLabel), isVisible ? "SHOWN" : "HIDDEN", esc((this.k._fnLib.TOOLS_TEXT || {})[f.id] || f.description) + (read ? ` · ${read}` : ""));
      };
      h += this.slopeDir("tools", "<span>Tools on this screen</span>", `<p class="fnom">Turn off a tool for a cleaner screen, for example a wall tablet. You can turn it on again here.</p>${vs.map(rad).join("")}`, esc(say("{n} of {m} shown", { n: vs.filter((f) => F.last(f.id) !== "yaml" && !hide.includes(f.id)).length, m: vs.length })));
    } else h += `<p class="fnom">Tools are hidden on the screen itself, under Advanced.</p>`;
    h += this.breakerField("Other", this.tabFn("advanced"));
    h += F.admin ? `<div class="inmeasure"></div>` : lockedRows("For the whole home", [...this.k._fnLib.FEATURES.filter((f) => f.admin && TAB_FN.advanced.includes(f.id)).map((f) => [f.nameLabel, say(f.description)]),
      ["How well the screens manage", say("Every screen that shows the house measures itself for a day.")], ["Layers on other screens", say("What another screen, or every screen of a type, shows from the start.")]]);

    if (F.admin) {
      const layer = this.fnList().filter((f) => f.kind === "layer" && !f.visit), G = this.k._fnLib.LAYER_GROUPS;
      h += own ? `<p class="fnom">The layers on this screen are chosen in the Layers panel (the Layers button in the image). Choose another screen or a type under Applies to in order to set its layers.</p>`
        : `<fieldset><legend>${goal.type ? say("Layer from the start at all screens of type {a}", { a: esc(small(say(Object.fromEntries(this.k._fnLib.TYPES)[goal.type]))) }) : say("Layer from the start at {a}", { a: esc(F.nameLabel(goal.display)) })}</legend>${G.map((g) => { const fs = layer.filter((f) => f.layerGroup === g.id); return fs.length ? `<h3>${esc(g.nameLabel)}</h3>${fs.map((f) => this.breaker(f)).join("")}` : ""; }).join("")}</fieldset>`;
    }
    return h;
  }
  profileHtml(displayId) {
    const L = this.k._fnLib, F = this.k._fn, x = (F.data.displays || {})[displayId] || {}, own = displayId === F.display.id, via = own ? F.profileVia() : "";
    const selected = own ? F.profileGround() : (L.PROFILER[x.profile] ? x.profile : "alla"), room = F.kidRoom(displayId);
    let h = `<fieldset class="fnprofil"><legend><span>Screen profile</span> ${mark()}</legend><div class="fnval"><label for="fnprof">Profile:</label>
      <select id="fnprof"${via === "yaml" ? " disabled" : ""}>${Object.entries(L.PROFILER).map(([id, P]) => `<option value="${id}"${id === selected ? " selected" : ""}>${esc(P.nameLabel)}</option>`).join("")}</select></div>
      <p class="fnom">${esc(say((L.PROFILER[selected] || {}).desc || "Everything that is on for the screen."))}${via === "yaml" ? ` ${say("Locked in the card settings (YAML).")}` : via === "hjalpare" ? ` ${say("Babysitter mode is on in HA for all tablets.")}` : ""} ${say("The tablet's own account cannot change profile.")}</p>`;
    if (selected === "barn") h += `<div class="fnrum" role="group" aria-label="The child's room">${this.k._data.roomGroups.map((g) => `<label class="fnrad"><input type="checkbox" data-rum="${esc(g.id)}"${room.includes(g.id) ? " checked" : ""}><span class="fnn">${esc(g.nameLabel)}</span></label>`).join("")}</div>`;
    if (own && F.profileGround() !== "alla") h += `<div class="fnval"><button type="button" data-fn="fullt">${F.profile() === "alla" ? "Back to the profile now" : "Full mode for 10 minutes"}</button></div>`;
    return h + `</fieldset>`;
  }

  filHtml() {
    const F = this.k._fn;
    if (!F.active("export")) return `<p class="fnom">${say(F.last("export") === "yaml" ? "Here you can save the house as a file. It is turned off on this screen in the card settings (YAML)." : "Here you can save the house as a file. It is turned off on this screen. Turn it on under Advanced → Tools on this screen.")}</p>`;
    return `<dl><dt>3D model (.glb)</dt><dd>The house as it looks now, for example for Blender or Windows 3D Viewer.</dd>
      <dt>Twin file (.json)</dt><dd>${say(F.admin ? "Name, furniture, placements, cameras and heating. Good as a backup, and can be loaded again." : "Name, furniture, placements, cameras and heating. Good as a backup.")}</dd>${F.admin ? "<dt>Undo changes</dt><dd>The 20 latest changes to the house from all screens, and what was removed in the last 30 days.</dd>" : ""}</dl><div class="infil"></div>`;
  }

  update() {
    if (!this.inner) return;
    const F = this.k._fn, goal = this.goalObj(), own = this.own(), P = this.k._fnLib.PROFILER;
    const ann = goal.display && F.data.displays && F.data.displays[goal.display], profId = own ? F.profile() : ann && ann.profile;
    for (const i of this.inner.querySelectorAll("input[data-id]")) {
      const id = i.dataset.id;

      const prof = profId && P[profId], always = !!(prof && (prof.turnedOn || []).includes(id)), saver = !!(prof && (prof.turnedOn || prof.allow) && !always && !(prof.allow || []).includes(id));
      const turnedOn = always ? true : saver ? false : goal.type ? F.varde(id, null, goal.type) : F.varde(id, goal.display);
      const last = own && F.last(id), error = own && F.error.has(id);
      i.checked = turnedOn; i.disabled = !!last || always || saver;
      const rad = i.closest(".fnrad");
      rad.querySelector(".fnpa").textContent = turnedOn ? "ON" : "OFF";
      rad.querySelector(".fnx").textContent = always ? ` ${say("· Always on in the profile {a}", { a: say(prof.nameLabel) })}` : saver ? ` ${say("· Blocked in the profile {a}", { a: say(prof.nameLabel) })}` : last === "yaml" ? ` ${say("· Locked in the card settings (YAML)")}` : last ? ` · ${say(ONLY)}` : error ? ` ${say(F.toFetch?.has(id) ? "· Could not be loaded – trying again by itself" : "· Could not be loaded – reload the page")}` : "";
    }
    for (const g of this.inner.querySelectorAll("details[data-on]")) g.querySelector("summary small").textContent = [...g.querySelectorAll("input[data-id]")].filter((i) => i.checked).map((i) => i.closest(".fnrad").querySelector(".fnn").textContent).join(", ") || say("Off");
  }

  async others(e) {
    const t = e.target, k = this.k, F = k._fn;
    if (t.id === "fnprof" || t.dataset.rum) {
      const goal = this.goalObj(), p = this.q("#fnprof").value, room = [...this.inner.querySelectorAll(".fnrum input[data-rum]:checked")].map((i) => i.dataset.rum);
      const focus = t.dataset.rum ? `[data-rum="${CSS.escape(t.dataset.rum)}"]` : "#fnprof";
      this.status("Saving …");
      try {
        await F.assignProfile(goal.display, p, p === "barn" && !t.dataset.rum && !room.length ? F.kidGroups().map((g) => g.id) : room);
        this.redraw(focus, say("Profile {a} saved in HA.", { a: say(k._fnLib.PROFILER[p].nameLabel) }));
      } catch (x) { console.error("sg-hus-3d: profil", x); this.redraw(focus, isNo(x) ? ONLY : "Could not save the profile in HA. It is unchanged."); }
      return;
    }
    if (t.dataset.las) {
      const goal = this.goalObj(), what = t.dataset.las, turnedOn = t.checked; this.status("Saving …");
      try { await F.assignRead(goal.display, what, turnedOn); this.redraw(`[data-las="${what}"]`, `${say(what === "only" ? (turnedOn ? "View only on." : "View only off.") : turnedOn ? "Lock the angle on." : "Lock the angle off.")} ${say("Saved in HA.")}`); }
      catch (x) { console.error("sg-hus-3d: screen lock", x); this.redraw(`[data-las="${what}"]`, isNo(x) ? ONLY : "Could not save in HA. The choice is unchanged."); }
      return;
    }
    if (t.dataset.dolj) {
      const id = t.dataset.dolj, isVisible = t.checked, f = k._fnLib.FEATURES.find((x) => x.id === id); this.status("Saving …");
      try {
        await F.assignView((v) => { v.hide = v.hide.filter((x) => x !== id); if (!isVisible) v.hide.push(id); });
        this.redraw(`[data-dolj="${id}"]`, `${say(isVisible ? "{a} shown on this screen." : "{a} hidden on this screen.", { a: say(f.nameLabel) })}${F.admin ? ` ${say("Saved in HA.")}` : ""}`);
      } catch (x) { console.error("sg-hus-3d: hide tools", x); this.redraw(`[data-dolj="${id}"]`, "Could not save. The choice is unchanged."); }
      return;
    }
    if (t.id === "fnsprak") { try { t.value ? localStorage.setItem(LANGUAGE_CHOICE, t.value) : localStorage.removeItem(LANGUAGE_CHOICE); } catch (e2) { return this.status("Cannot be saved in this browser."); } location.reload(); return; }
    if (t.id === "fntema") { const kept = saveTheme(t.value); assignTheme(k, k._hass, k._config); this.nightAgain?.(); this.status(kept ? say("Theme: {a}.", { a: t.selectedOptions[0].textContent }) : say("Cannot be saved in this browser.")); return; }
    if (t.id === "fnkval") { this.status("Changing picture quality …"); k._qualitySwap(t.value); return; }
    if (t.id === "fnmal") { this.goal = t.value; this.redraw("#fnmal"); return; }
    if (!t.dataset.id) return;
    const f = k._fnLib.FEATURES.find((x) => x.id === t.dataset.id);
    this.status("Saving …");
    try {
      const var_ = await F.assign(f.id, t.checked, this.goalObj());
      this.status(`${say(t.checked ? "{a} on." : "{a} off.", { a: say(f.nameLabel) })} ${say(var_ === "lokalt" ? "Saved on this screen." : "Saved in HA.")}`);
    } catch (x) {
      console.error("sg-hus-3d: save feature choices", x);
      this.status(isNo(x) ? ONLY : say("Could not save ({a}). The choice is unchanged.", { a: why(x) }));
    }
    this.update();
  }
  qualityDone(nameLabel) { if (this.open) this.redraw("#fnkval", say("Picture quality {a}.", { a: say(nameLabel) })); }

  async click(e) {
    const b = e.target.closest("button[data-fn]"); if (!b) return;
    const F = this.k._fn, goal = this.goalObj(), what = b.dataset.fn;
    try {
      if (what === "fullt") { await F.fullMode(F.profile() !== "alla"); this.redraw('[data-fn="fullt"]', F.profile() === "alla" ? "Full mode for 10 minutes, then back to the profile." : "Back to the profile."); }
      if (what === "dop") { await F.dop(goal.display, this.q("#fnnamn").value, this.q("#fntyp").value); this.redraw('[data-fn="dop"]', "Name and type saved in HA."); }
      if (what === "laddaom") { const t = Date.now(); this.k._reloadOwn = t; await this.k._others("sg_ladda_om", () => ({ write: { t } })); this.status("Sent. The other screens reload when they are idle."); }
      if (what === "clear") {
        const ids = this.oldDisplays(); if (!ids.length) return;
        if (!(await ask(this.k, { title: say(ids.length === 1 ? "Remove {n} screen?" : "Remove {n} screens?", { n: ids.length }), text: say("Screens not seen in {a} days are removed from the list, along with their own choices. A screen that is opened again is registered anew with the type's default choices. This screen is not touched.", { a: CLEAR_DAYS }), ja: "Remove", dangerous: true }))) return;
        const n = await F.clear(ids); if (ids.includes(goal.display)) this.goal = "s:" + F.display.id;
        this.redraw("#fnmal", say(n === 1 ? "{n} screen removed." : "{n} screens removed.", { n }));
      }
      if (what === "forget") {
        const nameLabel = F.nameLabel(goal.display);
        if (!(await ask(this.k, { title: say("Forget {a}?", { a: nameLabel }), text: "The screen gets the type's defaults until it registers again.", ja: "Forget the screen", dangerous: true }))) return;
        await F.forget(goal.display); this.goal = "s:" + F.display.id; this.redraw("#fnmal", say("{a} removed.", { a: nameLabel }));
      }
    } catch (x) { console.error("sg-hus-3d: settings", x); this.status(isNo(x) ? ONLY : "Could not save in HA. Try again."); }
  }
}
