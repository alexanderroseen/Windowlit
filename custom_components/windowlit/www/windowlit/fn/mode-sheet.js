import { icon } from "./icons.js";
import { t as tr } from "./lang.js";
import { styleEl } from "../overview.js";
import { tryAgain } from "./try-again.js";
import { drawList, listMain, mountList } from "./tool-list.js";
import { canPlace } from "./area-button.js";
import { WHO_CSS, lockedRows, only, ownScreen } from "./who-may.js";










export const EXPLORE = ["ga", "time", "photo", "season", "sun"];

export const SETTING = ["bildlage"];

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
  .sglan-knappar.dayviews button{min-width:44px;min-height:44px;white-space:normal;overflow-wrap:anywhere;border:1px solid currentColor}
  .sglan-knappar.dayviews button:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .sglan-tom,.sglan-m{margin:0;color:var(--sg-text-2)}
  .sglan-tom[hidden]{display:none}
  .check-setup:not([hidden]){display:flex;flex-wrap:wrap;gap:8px}
  .check-setup a{display:inline-flex;align-items:center;min-height:44px;min-width:44px;color:var(--sg-text);text-decoration:underline;overflow-wrap:anywhere}
  .check-setup a:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .sgkoll-tomt{margin:0;color:var(--sg-text-2)}
  .sgkoll-tomt[hidden]{display:none}
  .sgkoll-tomt b{color:var(--sg-text)}
  .sgkoll-saknas .sgkoll-tomt{margin:0 0 8px}
  .sgkoll-anp summary,.sgkoll-saknas summary{min-height:44px;display:flex;align-items:center;cursor:pointer;color:var(--sg-text)}
  .sgkoll-anpl{list-style:none;margin:0 0 8px;padding:0;display:flex;flex-direction:column;gap:6px}
  .sgkoll-anpl li{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
  .sgkoll-anpl li span{flex:1 1 8em}
  .sgkoll-anpl .chip,.sgkoll-anp>.chip{min-height:44px;min-width:44px}
  
  .sglan-inre[data-flik=mat] .ovrad[data-fn=planera] [data-act=draft],.sglan-inre[data-flik=rethink] .ovrad[data-fn=planera] [data-act=rutnat]{display:none}
  /* what is shown in the picture is said in the picture, on every screen: between the compass and the camera buttons, never on a row of its own */
  .sglager{display:flex;flex-wrap:wrap;gap:6px}
  .kort:not(.sgdator)>.ram>.sglager{position:absolute;left:8px;right:64px;bottom:8px;z-index:1;pointer-events:none}
  .kort:not(.sgdator)>.ram:has(>.sgkmp:not([hidden]))>.sglager{left:144px}
  .kort:not(.sgdator)>.ram>.sglager>.chip{pointer-events:auto;min-height:48px}
  .kort.smal>.ram>.sglager{pointer-events:auto}
  .kort.smal>.ram>.sglager>.lbl{display:none}
  .kort:not(.sgdator)>.ram>.sglager>.lbl{padding:4px 10px;border-radius:var(--sg-r);background:var(--sg-yta);color:var(--sg-text)}
  .kort:not(.sgdator)>.ram:has(>:is(.panel,.tidmarke,.angra,.inrbar,.prestanda,.gatips):not([hidden]))>.sglager{display:none}
  .sglager[hidden]{display:none}
  .sglager .lbl{align-self:center;color:var(--sg-text-2);font-size:var(--sg-fs-s)}
  .sglager .chip{display:inline-flex;align-items:center;gap:8px;background:var(--sg-aktiv);color:var(--sg-aktiv-text);border-color:var(--sg-aktiv)}
  .sglager .x{font-weight:700}
  .sglager .sum{display:none}
  .kort.smal>.ram>.sglager.many>.chip:not(.sum){display:none}
  .kort.smal>.ram>.sglager.many>.sum{display:inline-flex}
  .kort.smal>.ram>.sglager>.chip{max-width:100%;min-width:0}
  .kort.smal>.ram:has(.lgk:not([hidden]))>.sglager{display:none}
  .kort.smal .lgk[data-count]{position:relative}
  .kort.smal .lgk[data-count]::after{content:attr(data-count);position:absolute;top:-5px;inset-inline-end:-5px;min-width:1.25rem;height:1.25rem;box-sizing:border-box;padding:0 .3rem;border-radius:1rem;background:var(--sg-aktiv);color:var(--sg-aktiv-text);font-size:.8125rem;line-height:1.25rem;font-weight:700;text-align:center}
  .sglager .n{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .chip>.x{--sg-ikon-storlek:16px;display:inline-flex;margin-inline-start:4px}
  .sglan-inre fieldset.whor{border:0;border-radius:16px;background:var(--sg-yta-2,var(--sg-yta-rad));margin:6px 0 0;padding:4px 12px 10px;min-width:0}.sglan-inre .whor legend{float:left;width:100%;font-weight:600;padding:8px 0 4px;color:var(--sg-text-gra)}.sglan-inre .whor legend+*{clear:both}
${WHO_CSS}`;

export class ModeSheet {

  constructor(k, modeKey, title) { this.k = k; this.modeKey = modeKey; this.title = title; this.lan = []; this.tab = null; this.open = false; this.closes = false; this.inner = null; this.want = false; }


  can() { return !!(this.k._statusRow && this.k._statusRow.active); }
  tabs() { return [{ id: this.modeKey, nameLabel: this.title }]; }
  fill(inner, tab) {}
  update(d) {}

  mount(rotation) {
    if (!rotation._sgLanCss) { rotation._sgLanCss = true; const st = styleEl(CSS); rotation.appendChild(st); }
    if (this.itemList) mountList(rotation);
    this.k.addEventListener("sg-lage", (e) => this.modeModified(e.detail));

    let waiting = false, freshOnes = [], flk = false;
    new MutationObserver((poster) => {
      if (!this.open) { if (this.want) this.modeModified({ modeKey: this.k._mode.modeKey }); return; }
      let tally = false;
      for (const p of poster) {
        if (p.type === "childList") { for (const n of p.addedNodes) if (n.classList && n.classList.contains("ovrad")) freshOnes.push(n); }
        else if (p.attributeName === "hidden" && p.target.matches(".plk,.natk,.vxk,.zbk,.chips")) flk = tally = true;

        else if (p.attributeName !== "hidden" || (this.inner && this.inner.contains(p.target) && p.target.tagName !== "SECTION" && p.target !== this.inner.firstElementChild)) tally = true;
      }
      if (!tally && !freshOnes.length) return;
      if (waiting) return;
      waiting = true;
      queueMicrotask(() => {
        waiting = false; const n = freshOnes, f = flk; freshOnes = []; flk = false;
        if (!this.open || !this.middle()) return;


        if (n.some((r) => r.isConnected && !this.lan.some((l) => l.el === r) && this.horHere(r)) ||
          f && this.tabs().some((x) => !this.k._sheet.v.tabs.some((y) => y.id === x.id))) { this.redraw(); return; }
        this.empty(); this.update({ tools: this.tools() });
      });
    }).observe(rotation, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-pressed", "open", "hidden"] });
  }

  horHere(r) { return false; }
  // tools without a place of their own: one row each, under their own name, so that nobody has to open "More" to see what is there
  rest() { return []; }
  restTabs() { const L = (this.k._fnLib || {}).FEATURES || []; return this.rest().map((r) => ({ id: "rest-" + r.dataset.fn, ik: "more", g: "Other", nameLabel: (L.find((f) => f.id === r.dataset.fn) || {}).nameLabel || "More" })); }
  restRow(tab) { return this.rest().find((r) => "rest-" + r.dataset.fn === tab); }
  redraw() {
    const P = this.k._sheet; if (!this.middle()) return;
    if (this.rebuilding(P.v.tab)) return;
    const iInner = !!this.inner && this.inner.contains(this.k.shadowRoot.activeElement);
    this.restore();
    const fl = this.tabs(); if (!fl.length) { P.close({ silent: true }); return; }

    const untouched = performance.now() < this.autoTo && !this.tools().length && !iInner;
    P.v.tabs = fl; if (untouched || !fl.some((f) => f.id === P.v.tab)) P.v.tab = fl[0].id;
    this.tab = P.v.tab;
    P.drawTabs(); P.drawInner(); this.focusRemaining();
  }

  /** A thing was saved and the house is built again: the row of the open tool is away for a second. The page waits for it instead of falling back to the list, at most ten seconds. */
  rebuilding(tab) {
    clearTimeout(this.rowT); const k = this.k, now = performance.now();
    if (!(k._fmBuilding || k._fmAfter) || this.tabs().some((f) => f.id === tab)) { this.rowFrom = null; return false; }
    if (now - (this.rowFrom ??= now) > 10000) return false;
    this.rowT = setTimeout(() => this.redraw(), 200); return true;
  }
  middle() { const v = this.k._sheet && this.k._sheet.v; return !!v && v.id === this.modeKey; }
  rad(id) { return this.k.shadowRoot.querySelector(`.ovrad[data-fn="${id}"]`); }
  tools() { return this.k._mode.activeOnes().map((v) => v.id); }

  modeModified(d) {
    const k = this.k;
    this.want = d.modeKey === this.modeKey && !this.open && !this.closes && !(this.can() && this.tabs().length);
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
        if (ok && this.open) k._card.classList.add("sglan");
        if (!ok) { this.open = false; this.tab = tab; k._card.classList.remove("sglan"); }
        else if (k._mode.modeKey !== this.modeKey) P.close({ silent: true });
      }, (e) => console.error("sg-hus-3d:", this.title, e));
  }

  draw(el, tab) {
    const previous = this.tab, k = this.k;
    if (previous && previous !== tab) this.autoTo = 0;
    this.restore();
    this.tab = tab;
    const inner = (this.inner = document.createElement("div")); inner.className = "sglan-inre"; inner.dataset.flik = tab;
    const empty = document.createElement("p"); empty.className = "sglan-tom"; empty.textContent = tr(k._hass, "Nothing to show in {a} right now.", { a: tr(k._hass, this.title) }); empty.hidden = true;
    el.replaceChildren(inner);
    // A tool that is on is closed first, unless there is a list to go back to: then the step to the list closes it.
    k._sheet.step?.("tool", { open: () => { const v = k._sheet.v, a = v && k._modesSheet && k._modesSheet[v.id]; return !!a && !v.returnTo && a.tools().length > 0; }, close: () => k._mode.closeAll().then(() => k._modesSheet[k._sheet.v?.id]?.focusRemaining()) });
    if (this.itemList && tab === "itemList") drawList(k._sheet, k._hass, this.tabs().filter((f) => f.id !== "itemList"), inner, tr(k._hass, "Tools in {a}", { a: tr(k._hass, this.title) }));
    else this.fill(inner, tab);
    if (this.itemList && tab === "itemList" && this.locked) { const text = this.locked(); if (text) inner.insertAdjacentHTML("beforeend", text); }
    if (this.itemList) listMain(k._sheet, k._hass, tab, this.title);
    inner.prepend(empty);
    this.empty();

    if (this.returnTo) { this.returnTo = false; return; }
    if (previous && previous !== tab && this.tools().length) {
      k._mode.closeAll().then((ok) => {
        if (ok === false && this.middle()) { this.returnTo = true; k._sheet.chooseTab(previous, true); }
        else this.focusRemaining();
      });
    }
  }


  borrowRow(r, goal) {
    this.borrow(r, goal);
    for (const v of r.querySelectorAll("[data-vikt]")) if (v.hidden) this.borrow(v, null, true);
  }

  borrow(el, goal, show) {
    this.lan.push({ el, parentEl: el.parentNode, next: el.nextSibling, hidden: el.hidden, moved: !!goal });
    if (goal) goal.appendChild(el);
    if (show) el.hidden = false;
  }
  restore() {
    for (const l of this.lan.reverse()) {
      if (l.el._away) { l.el.remove(); continue; }
      if (l.moved && l.parentEl) l.parentEl.insertBefore(l.el, l.next && l.next.parentNode === l.parentEl ? l.next : null);
      if (l.el !== this.k._panel && !["atHome", "bus"].includes(l.el.dataset.fn)) l.el.hidden = l.hidden;
    }
    this.lan = [];
    const ov = this.k.shadowRoot.querySelector(".oversikt"); if (ov && ov.children.length && ov.hidden) ov.hidden = false;
  }


  empty() {
    const inner = this.inner; if (!inner || !inner.isConnected) return;
    const isVisible = (c) => !c.hidden && getComputedStyle(c).display !== "none";
    for (const s of inner.querySelectorAll(":scope>section")) { if (s === this.k._panel) continue;
      const d = ![...s.children].some((c) => c.tagName !== "H3" && isVisible(c)); if (s.hidden !== d) s.hidden = d; }
    const p = inner.querySelector(":scope>.sglan-tom"), none = ![...inner.children].some((c) => c !== p && (isVisible(c) || c === this.k._panel && !c.hidden));
    if (p && p.hidden !== !none) p.hidden = !none;
  }



  closed() {
    const k = this.k;
    this.restore(); this.open = false; this.inner = null;
    k._card.classList.remove("sglan");
    if (k._mode.modeKey !== this.modeKey) return;
    this.closes = true;
    k._mode.swap("styr").then((ok) => { this.closes = false; if (ok === false) this.openUp(); },
      (e) => { this.closes = false; console.error("sg-hus-3d:", this.title, "closing", e); });
  }

  focusRemaining() {
    const P = this.k._sheet, a = this.k.shadowRoot.activeElement;
    if (!this.middle() || (a && a.offsetParent)) return;
    const t = P.el.querySelector('[role=tab][aria-selected="true"]') || P.el.querySelector("h2"); if (t) t.focus({ preventScroll: true });
  }
}


const CHECK = [
  { id: "atHome", nameLabel: "At home now", rows: ["everythingOk", "atHome", "bus", "cameras", "robots", "pets"] },
  { id: "outdoor", nameLabel: "Outside, inside and power", rows: ["weather", "climate", "energy"] },
];
const NOT_CHECK = new Set(["goodnight", "barnvakt"]);

export class CheckSheet extends ModeSheet {
  constructor(k) { super(k, "koll", "Check"); }


  tabs() { return [{ id: "koll", nameLabel: "Check" }]; }
  horHere(r) { return !!r.parentNode && r.parentNode.classList.contains("oversikt") && !NOT_CHECK.has(r.dataset.fn); }
  rows() { return [...this.k.shadowRoot.querySelectorAll(".oversikt>.ovrad")].filter((r) => !NOT_CHECK.has(r.dataset.fn)); }
  lib() { return this.k._fnLib || {}; }

  card_() { const F = this.k._fn; return CHECK.flatMap((g) => g.rows).filter((id) => F && F.finns(id)); }
  nameLabel(id) { const f = (this.lib().FEATURES || []).find((x) => x.id === id); return f ? f.nameLabel : id; }
  fill(inner) {
    const F = this.k._fn, view = F.view().koll, hiddenOnes = new Set(view.hiddenOnes), word = (id) => { const i = view.order.indexOf(id); return i < 0 ? 50 : i; };

    const h = this.k._hassLive, uid = h && h.user && h.user.id, me = uid && Object.values(h.states || {}).find((s) => s.entity_id && s.entity_id.startsWith("person.") && s.attributes.user_id === uid);
    const gone = !!me && !["home", "unknown", "unavailable"].includes(me.state);
    const rows = this.rows(), knownOnes = new Set(CHECK.flatMap((g) => g.rows)), finns = new Set(this.card_());
    CHECK.map((g) => (gone && g.id === "atHome" ? { ...g, rows: ["atHome", ...g.rows.filter((r) => r !== "atHome")] } : g)).forEach((g, i) => {
      const s = document.createElement("section"), h3 = document.createElement("h3");
      h3.id = "sgkoll-" + g.id; h3.textContent = g.nameLabel; s.setAttribute("aria-labelledby", h3.id); s.appendChild(h3);
      const pos = (id) => (view.order.length ? word(id) : 0) * 100 + (g.rows.indexOf(id) + 1 || 99);

      const ids = [...new Set([...g.rows.filter((id) => finns.has(id)), ...rows.filter((r) => (i === 0 && !knownOnes.has(r.dataset.fn)) || g.rows.includes(r.dataset.fn)).map((r) => r.dataset.fn)])]
        .filter((id) => !hiddenOnes.has(id)).sort((a, b) => pos(a) - pos(b));
      for (const id of ids) {
        const r = rows.find((x) => x.dataset.fn === id);
        if (r) this.borrowRow(r, s);
        if (finns.has(id)) s.appendChild(this.emptyState(id));
      }
      inner.appendChild(s);
    });

    const thing = document.createElement("details"); thing.className = "sgkoll-saknas"; thing.open = !!this.thingOpen; thing.hidden = true;
    thing.addEventListener("toggle", () => { this.thingOpen = thing.open; });
    thing.appendChild(document.createElement("summary"));
    for (const p of inner.querySelectorAll(".sgkoll-tomt:not([data-kvar])")) thing.appendChild(p);
    inner.append(thing, this.adapt(finns));
    const links = document.createElement("div");
    links.className = "check-setup";
    links.hidden = true;
    inner.appendChild(links);
  }

  setup(inner) {
    const links = inner.querySelector(".check-setup");
    if (!links) return;
    const k = this.k, h = k._hass;
    const people = inner.querySelector('.ovrad[data-fn="atHome"]');
    const bus = inner.querySelector('.ovrad[data-fn="bus"]');
    const choices = [];
    if (k.isAdmin() && !k._fn.limited?.()) {
      if (people?.dataset.people === "false" || (!people && !k._fn.finns?.("atHome") && !Object.keys(h?.states || {}).some(e => e.startsWith("person.")))) choices.push(["/config/person", tr(h, "Add people")]);
      if (bus?.hidden || (!bus && !k._fn.finns?.("bus") && !k._config.bus && !k._data?.surroundings?.bus?.sensor)) choices.push(["/config/integrations", tr(h, "Add a bus")]);
    }
    const key = JSON.stringify(choices);
    if (links.dataset.key === key) return;
    links.dataset.key = key;
    links.hidden = !choices.length;
    links.replaceChildren();
    for (const [url, label] of choices) {
      const a = document.createElement("a");
      a.href = url;
      a.textContent = label;
      links.appendChild(a);
    }
  }

  emptyState(id) {
    const F = this.k._fn, p = document.createElement("p"); p.className = "sgkoll-tomt"; p.dataset.for = id;
    const t = this.lib().CHECK_PLOT || {}, error = F.error.has(id), layer = (this.lib().FEATURES || []).find((x) => x.id === id);
    if (error) p.dataset.kvar = 1;
    const b = document.createElement("b"); const h = this.k._hass; b.textContent = tr(h, this.nameLabel(id)) + ": ";
    p.append(b, tr(h, error ? (F.toFetch?.has(id) ? "could not be loaded. Trying again by itself." : "could not be loaded. Reload the page.") : t[id] || "Nothing to show right now."));
    if (!error && layer && layer.kind === "layer" && !F.active(id)) {
      const k = document.createElement("button"); k.className = "chip"; k.textContent = tr(h, "Show {a}", { a: tr(h, this.nameLabel(id)).toLowerCase() });
      k.addEventListener("click", async () => { k.setAttribute("aria-busy", "true"); try { await F.assign(id, true); } finally { k.removeAttribute("aria-busy"); } this.redraw(); });
      p.append(" ", k); p.dataset.kvar = 1;
    }
    return p;
  }
  adapt(finns) {
    const F = this.k._fn, h = this.k._hass, view = F.view().koll, d = document.createElement("details"); d.className = "sgkoll-anp"; d.open = !!this.anpOpen;
    d.addEventListener("toggle", () => { this.anpOpen = d.open; });
    const sm = document.createElement("summary"); sm.textContent = "Customise Check"; d.appendChild(sm);
    const itemList = CHECK.flatMap((g) => g.rows).filter((id) => finns.has(id));
    const arranged = view.order.length ? [...itemList].sort((a, b) => ((view.order.indexOf(a) + 1) || 99) - ((view.order.indexOf(b) + 1) || 99)) : itemList;
    const lst = !!(F.viewLast && F.viewLast());
    if (lst) { const p = document.createElement("div"); p.innerHTML = only(); d.appendChild(p); }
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
      const relocate = (step) => save(`[data-kact="${step < 0 ? "up" : "downward"}"][data-kid="${id}"]`, (k) => { const o = [...arranged]; o.splice(i, 1); o.splice(i + step, 0, id); k.order = o; });
      button("↑", tr(h, "Move {a} up", { a: n }), "up", i === 0).addEventListener("click", () => relocate(-1));
      button("↓", tr(h, "Move {a} down", { a: n }), "downward", i === arranged.length - 1).addEventListener("click", () => relocate(1));
      const v = button(tr(h, hidden ? "Show" : "Hide"), tr(h, hidden ? "Show {a} in Check" : "Hide {a} in Check", { a: n }), "hide", false); v.setAttribute("aria-pressed", String(hidden));
      v.addEventListener("click", () => save(`[data-kact="hide"][data-kid="${id}"]`, (k) => { k.hiddenOnes = hidden ? k.hiddenOnes.filter((x) => x !== id) : [...k.hiddenOnes, id]; }));
      ul.appendChild(li);
    });
    d.appendChild(ul);
    if (view.order.length || view.hiddenOnes.length) {
      const b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.dataset.kact = "restore"; b.textContent = "Reset order and show all"; b.disabled = lst;
      b.addEventListener("click", () => save("summary", (k) => { k.order = []; k.hiddenOnes = []; }));
      d.appendChild(b);
    }
    return d;
  }
  empty() {
    const inner = this.inner; if (!inner || !inner.isConnected) return;
    const isVisible = (c) => !c.hidden && getComputedStyle(c).display !== "none";
    this.setup(inner);
    for (const p of inner.querySelectorAll(".sgkoll-tomt")) {
      const r = inner.querySelector(`.ovrad[data-fn="${p.dataset.for}"]`), shown = !(r && (isVisible(r) || ["atHome", "bus"].includes(p.dataset.for) && !p.dataset.kvar));
      if (p.hidden === shown) p.hidden = !shown;
    }
    const thing = inner.querySelector(":scope>.sgkoll-saknas");
    if (thing) {
      const n = thing.querySelectorAll(":scope>.sgkoll-tomt:not([hidden])").length, s = thing.firstChild, txt = tr(this.k._hass, "Missing in HA ({n})", { n });
      if (s.textContent !== txt) s.textContent = txt;
      if (thing.hidden !== !n) thing.hidden = !n;
    }
    super.empty();
    const p = inner.querySelector(":scope>.sglan-tom"), none = ![...inner.querySelectorAll(":scope>section")].some((s) => !s.hidden);
    if (p) { const txt = tr(this.k._hass, inner.querySelector(".check-setup:not([hidden])") ? "Nothing to show right now." : "All cards are hidden. Show them again under Customise Check."); if (p.textContent !== txt) p.textContent = txt; if (p.hidden !== !none) p.hidden = !none; }
  }
}



const U_TABS = [
  { id: "ga", ik: "mapData", g: "Look", nameLabel: "Walk around", m: "Go room by room.", rows: ["ga"], start: ".ovrad[data-fn=ga] .ovk button" },
  { id: "time", ik: "historyLog", g: "Look", nameLabel: "Time travel", m: "See the house on another day and time.", rows: ["time"] },
  { id: "sun", ik: "sun", g: "Look", nameLabel: "The sun on a day", m: "See the shadows and the hours of sun on any day.", rows: ["sun"], start: ".ovrad[data-fn=sun] [data-act=sunday]" },
  { id: "photo", ik: "camera", g: "Look", nameLabel: "Photo mode", m: "Take a clean picture to save.", rows: ["photo"], start: ".ovrad[data-fn=photo] [data-foto=toggle]" },

];
const WHY = { id: "why", ik: "ask", g: "Automations", nameLabel: "Why did it turn on?", m: "What starts and controls a thing or a room, and what is broken." };

const PLACE = { id: "place", ik: "rooms", g: "Things and rooms", nameLabel: "Things without a room", m: "Put each thing in its room, or make two rooms one." };
const PLANTS = { id: "plantmap", ik: "plantItem", g: "Look", nameLabel: "Plant map", m: "Find a plant, see its care and move it." };

export class ExploreSheet extends ModeSheet {
  constructor(k) { super(k, "utforska", "Explore"); this.itemList = true; }
  q(s) { return this.k.shadowRoot.querySelector(s); }

  rest() {
    if (this.k.isAdmin()) return [];
    return [...this.k.shadowRoot.querySelectorAll(".ovvi>.ovrad")].filter((r) => !EXPLORE.includes(r.dataset.fn) && !NOT_CHECK.has(r.dataset.fn) && !SETTING.includes(r.dataset.fn));
  }
  horHere(r) { const p = r.parentNode; return !!p && p.classList.contains("ovvi") && !SETTING.includes(r.dataset.fn) && (EXPLORE.includes(r.dataset.fn) || !this.k.isAdmin()); }
  finns(s) { const el = this.q(s); return !!el && !el.hidden; }
  tabs() {
    const out = U_TABS.filter((f) => (f.rows || []).some((r) => this.rad(r)) || [...(f.parts || []), ...(f.buttons || [])].some((s) => this.finns(s)));
    out.push(...this.restTabs());
    if (this.k.isAdmin() && this.hasRules()) out.push(WHY);
    if (canPlace(this.k)) out.push(PLACE);
    if (this.hasPlants()) out.push(PLANTS);
    if (out.length > 1) out.unshift({ id: "itemList", nameLabel: "All tools" });
    return out;
  }
  hasRules() { const h = this.k._hassLive || this.k._hass; return Object.keys((h && h.states) || {}).some((id) => id.startsWith("automation.")); }
  /** What only an administrator has here, said under the list and not left out. Not on the screen of a child or a guest, or one that only shows. */
  locked() {
    const k = this.k; if (k.isAdmin() || !k._fn || !ownScreen(k)) return "";
    return lockedRows("More tools", [...(this.hasRules() ? [WHY] : []), ...(canPlace(Object.create(k, { isAdmin: { value: () => true } })) ? [PLACE] : [])].map((f) => [f.nameLabel, tr(k._hass, f.m)]));
  }
  /** The map over the automations with one thing chosen, from the box of that thing. */
  showWhy(view) { return this.showView("why", WHY.id, view); }
  /** The rooms of the things, with one of them chosen from its box. */
  showPlace(view) { return this.showView("areaView", PLACE.id, view); }
  async showView(what, id, view) {
    const k = this.k, P = k._sheet;
    if (this.open && this.middle()) { k._closePanel(false); this.leave(); this[what] = view; if (P.v.tab === id) P.drawInner(); else P.chooseTab(id, true); return; }
    this[what] = view; this.tab = id; if ((await k._mode.swap("utforska")) === false) this[what] = null;
  }
  /** A home with plants, or with a plot where the first one can be put. */
  hasPlants() { const k = this.k, d = k._data || {}, l = (k._alwaysReg || k._plantFil || {}).plants || []; return l.length > 0 || (k.isAdmin() && !!(d.plotBoundary || (d.mark && d.mark.plot))); }
  // The automations are read when the row is opened, and forgotten when it is left. The menu draws itself anew now and then: then the same view is put back.
  draw(el, tab) { if (tab !== WHY.id && this.why) this.leave(); if (tab !== PLANTS.id && this.plantMap) this.leave(); if (tab !== PLACE.id && this.areaView) this.leave(); super.draw(el, tab); }
  closed() { this.leave(); super.closed(); }
  leave() { if (this.why) this.why.stop(); if (this.plantMap) this.plantMap.stop(); if (this.areaView) this.areaView.stop(); this.why = this.plantMap = this.areaView = null; }
  fill(inner, tab) {
    if (tab === WHY.id) {
      const goal = inner.appendChild(document.createElement("div")), on = () => goal.isConnected;
      if (this.why) this.why.mount(goal);
      else tryAgain("automation-view.js", (tail) => import("./automation-view.js" + tail), { alive: on }).then((m) => { if (on()) (this.why ||= new m.AutomationView(this.k)).mount(goal); }, (e) => { console.error("sg-hus-3d: automation-view.js", e); if (on()) goal.textContent = tr(this.k._hass, "This could not be loaded. Close the menu and try again."); });
      return;
    }
    if (tab === PLACE.id) {
      const goal = inner.appendChild(document.createElement("div")), on = () => goal.isConnected;
      if (this.areaView) this.areaView.mount(goal);
      else tryAgain("area-view.js", (tail) => import("./area-view.js" + tail), { alive: on }).then((m) => { if (on()) (this.areaView ||= new m.AreaView(this.k)).mount(goal); }, (e) => { console.error("sg-hus-3d: area-view.js", e); if (on()) goal.textContent = tr(this.k._hass, "This could not be loaded. Close the menu and try again."); });
      return;
    }
    if (tab === PLANTS.id) {
      const goal = inner.appendChild(document.createElement("div")), on = () => goal.isConnected;
      if (this.plantMap) this.plantMap.mount(goal);
      else tryAgain("plant-map-view.js", (tail) => import("./plant-map-view.js" + tail), { alive: on }).then((m) => { if (on()) (this.plantMap ||= new m.PlantMapView(this.k)).mount(goal); }, (e) => { console.error("sg-hus-3d: plant-map-view.js", e); if (on()) goal.textContent = tr(this.k._hass, "This could not be loaded. Close the menu and try again."); });
      return;
    }
    // Use the sheet's own switch so that the previous tool closes first.
    if ((tab === "time" || tab === "sun") && this.rad("time") && this.rad("sun")?.querySelector("[data-act=sunday]")) {
      const group = document.createElement("div"); group.className = "sglan-knappar dayviews";
      group.setAttribute("role", "group"); group.setAttribute("aria-label", tr(this.k._hass, "Time of day"));
      for (const [id, label] of [["time", "Time travel"], ["sun", "Sun"]]) {
        const b = document.createElement("button"); b.type = "button";
        b.textContent = tr(this.k._hass, label); b.setAttribute("aria-pressed", String(id === tab));
        if (id === tab) b.style.textDecoration = "underline";
        else b.onclick = () => this.k._sheet.chooseTab(id, true);
        group.appendChild(b);
      }
      inner.appendChild(group);
    }
    const f = U_TABS.find((x) => x.id === tab);
    if (!f) { const r = this.restRow(tab); if (r) this.borrowRow(r, inner); return; }
    for (const id of f.rows || []) { const r = this.rad(id); if (r) this.borrowRow(r, inner); }
    for (const s of f.parts || []) { const el = this.q(s); if (el) this.borrow(el, inner); }
    if (f.buttons) {
      const g = document.createElement("div"); g.className = "sglan-knappar"; g.setAttribute("role", "group"); g.setAttribute("aria-label", "More layers");
      for (const s of f.buttons) { const el = this.q(s); if (el) this.borrow(el, g); }

      const kl = this.k._fn && this.k._fn.activeOnes.get("climate");
      if (kl && kl.rad && kl.rad.querySelector('[data-act="mapData"]')) {
        const b = document.createElement("button"); b.type = "button"; b.className = "chip sgvk"; b.textContent = "Heat map"; b.setAttribute("aria-pressed", String(!!kl.mapData));
        b.addEventListener("click", () => kl.assignMap(!kl.mapData)); g.appendChild(b);
      }
      inner.appendChild(g);
    }
  }
}


export class LayerChips {
  constructor(k) { this.k = k; this.el = null; this.html = ""; }
  mount(rotation) {
    const k = this.k, building = rotation.querySelector(".sgverk"); if (!building) return;
    const el = (this.el = document.createElement("div"));
    el.className = "sglager"; el.hidden = true; el.setAttribute("role", "group"); el.setAttribute("aria-label", "Shown in the view");
    (k._frame_el || building.parentNode).append(el);
    el.addEventListener("click", (e) => {
      if (e.target.closest(".sum:is(button)")) { if (k._layerPanel) k._layerPanel.openUp(); return; }
      const b = e.target.closest("button[data-lager]"); if (!b) return;
      const i = [...el.querySelectorAll("button[data-lager]")].indexOf(b), id = b.dataset.lager, l = k._mode.layer.get(id);
      if (l) k._mode.layerTake(id); else { const source = this.sources().find((x) => x.id === id); if (source) source.button.click(); }
      this.draw();
      const remaining = [...el.querySelectorAll("button[data-lager]")].filter((x) => x.offsetParent), t = remaining[Math.min(i, remaining.length - 1)] || [rotation.querySelector('.sglr [aria-selected="true"]')].filter((x) => x && x.offsetParent)[0] || k._canvas;
      if (t) t.focus({ preventScroll: true });
    });
    let waiting = false;
    new MutationObserver(() => { if (waiting) return; waiting = true; queueMicrotask(() => { waiting = false; this.draw(); }); })
      .observe(rotation, { subtree: true, attributes: true, attributeFilter: ["aria-pressed"] });
    k.addEventListener("sg-lage", () => this.draw());
  }

  sources() {
    const s = this.k.shadowRoot, out = [], lent = this.k._entLent;   // lent: kinds shown only while devices are moved, one chip for them all
    if (lent && lent.size) out.push({ id: "ent-move", nameLabel: tr(this.k._hass, "Sensors and devices") + tr(this.k._hass, " – shown for moving"), button: { click: () => this.k._entMoveMode(false) } });
    for (const b of s.querySelectorAll('.chips.lager .chip[aria-pressed="true"]')) if (!lent || !lent.has(b.dataset.k)) out.push({ id: "ent-" + b.dataset.k, nameLabel: (b.firstChild && b.firstChild.textContent || "").trim(), button: b });
    const F = this.k._fn, L = this.k._fnLib || {}, T = L.LAYER_TEXT || {};
    if (F) for (const id of L.CHIP_LAYER || []) if (F.active(id) && (!F.standardOn?.(id) || this.k._moveTemp?.has(id))) out.push({ id, nameLabel: tr(this.k._hass, (T[id] || [id])[0]) + (this.k._moveTemp && this.k._moveTemp.has(id) ? tr(this.k._hass, " – shown for moving") : ""), button: { click: () => F.assignSeveral({ [id]: false }).then(() => { this.draw(); if (this.k._layerPanel) this.k._layerPanel.redraw(); }) } });
    const kl = this.k._fn && this.k._fn.activeOnes.get("climate");
    if (kl && kl.mapData) out.push({ id: "varmekarta", nameLabel: "Heat map", button: { click: () => kl.assignMap(false) } });
    const ln = this.k._lightLevel; if (ln && ln.turnedOn) out.push({ id: "ljusniva", nameLabel: "Light level", button: { click: () => ln.of() } });
    return out;
  }
  draw() {
    const el = this.el; if (!el) return;
    const vk = this.k.shadowRoot.querySelector(".sgvk"), kl = this.k._fn && this.k._fn.activeOnes.get("climate"), turnedOn = String(!!(kl && kl.mapData));
    if (vk && vk.getAttribute("aria-pressed") !== turnedOn) vk.setAttribute("aria-pressed", turnedOn);
    const itemList = [...this.sources(), ...[...this.k._mode.layer.values()].map((l) => ({ id: l.id, nameLabel: l.nameLabel || l.id }))];
    const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const html = itemList.length ? `<span class="lbl" aria-hidden="true">Shown:</span>` + itemList.map((l) => `<button type="button" class="chip" data-lager="${esc(l.id)}" data-sg="lager-${esc(l.id)}" aria-label="${esc(tr(this.k._hass, "Stop showing {a}", { a: tr(this.k._hass, l.nameLabel) }))}"><span class="n">${esc(tr(this.k._hass, l.nameLabel))}</span><span class="x" aria-hidden="true">${icon("x")}</span></button>`).join("") + (itemList.length > 1 ? `<button type="button" class="chip sum" aria-haspopup="dialog">${esc(tr(this.k._hass, "Layers"))} · ${itemList.length}</button>` : "") : "";   // a phone has room for one name beside the compass: from two on it says how many, and opens the list
    if (html === this.html) return;
    const b = this.k.shadowRoot.querySelector(".lgk"), n = itemList.length;   // a phone has the number on the button of the layers instead of the row
    if (b) { if (n) b.dataset.count = n; else delete b.dataset.count; b.setAttribute("aria-label", tr(this.k._hass, n ? "Layers, {n} shown" : "Layers", { n })); }
    this.html = html; el.innerHTML = html; el.classList.toggle("many", itemList.length > 1); el.hidden = !itemList.length;
  }
}
