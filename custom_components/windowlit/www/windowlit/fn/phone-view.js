/* The house on a phone: a picture with few buttons over it. Search, layers, settings and the rest are gathered under "More", the panel under the picture is folded away until somebody wants it,
   and the compass and Reset view come when the view has been turned or moved. A narrow card on a touch screen only: a computer and a wall tablet are as they were. */
import { styleEl } from "../overview.js";
import { startFor } from "./plot-fit.js";
import { icon } from "./icons.js";
import { say } from "./lang.js";
import { focusBack } from "./quick-morph.js";

const LS_SHUT = "sg_panel_shut";   // "0" = whoever holds this phone wants the panel open
const TURNED = 4 * Math.PI / 180, MOVED = 0.02, FAR = 0.4, WIDE = 0.92;   // radians; share of the distance to the house; the card may be this far down its page (share of the window) and still fill it; width through height below which the angle grows
const shutBefore = () => { try { return localStorage.getItem(LS_SHUT) !== "0"; } catch (e) { return true; } };
const keep = (shut) => { try { localStorage.setItem(LS_SHUT, shut ? "1" : "0"); } catch (e) { /* a private window */ } };

/** Has the view been turned or moved from the one it starts with? pos and goal are points { x, y, z }, start is { pos, goal } as three numbers each. */
export function offHome(pos, goal, start) {
  const [px, py, pz] = start.pos, [gx, gy, gz] = start.goal, far = Math.hypot(px - gx, py - gy, pz - gz) || 1;
  const a = Math.atan2(pos.x - goal.x, pos.z - goal.z) - Math.atan2(px - gx, pz - gz), turn = Math.abs(a - 2 * Math.PI * Math.round(a / (2 * Math.PI)));
  return { turned: turn > TURNED, moved: turn > TURNED || Math.hypot(pos.x - px, pos.y - py, pos.z - pz) > MOVED * far || Math.hypot(goal.x - gx, goal.y - gy, goal.z - gz) > MOVED * far };
}
/** The height of the picture when the panel is folded away: down to the edge of the window, with room for what stays under it. top = where the card begins on its page. */
export function tall({ top, bar, high, under }) { return Math.max(200, Math.round(high - (top > high * FAR ? bar : Math.max(bar, top)) - under)); }

/** The angle of the camera, in degrees: a picture higher than it is wide shows as much of the house from side to side as before, and more sky and garden. */
export function angleFor(aspect, usual) { return aspect < WIDE ? 2 * Math.atan(Math.tan(usual * Math.PI / 360) * WIDE / Math.max(aspect, 0.4)) * 180 / Math.PI : usual; }

const SHUT = ".kort.sgenkel.sgshut[data-lage=styr]:not([data-ark]):not(.sgfokus):not(.sgrp):not(.sgdrar)";
const CSS = `
  .sgmerk,.sgshline{display:none}
  .kort.smal.sgenkel .sgmerk:not([hidden]){display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;padding:0}
  .sgmerk svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
  .kort.smal.sgenkel>.ram>.hoger>:is(.sgk,.lgk,.fnk,.angk,.kartk),.kort.sgenkel>.ram>.topp .v2d:not([aria-pressed=true]),.kort.sgenkel>.ram>.sgtc>.sgtck[aria-expanded=false]{display:none!important}
  .kort.smal.sgenkel:not(.sgmoved)>.ram>.hoger>.hem{display:none}
  ${SHUT}>:not(.ram,.sglarm,.sglr,.sgshline){display:none!important}
  ${SHUT}>.ram.ram{aspect-ratio:auto!important;height:var(--sg-shut,70vh)!important;min-height:0!important;max-height:none!important}
  ${SHUT}>.sgshline:not([hidden]){display:flex;align-items:center;gap:10px;box-sizing:border-box;width:100%;min-height:48px;margin:0;padding:8px 16px;border:0;border-top:1px solid var(--sg-linje);border-radius:0;background:var(--sg-bakgrund);color:var(--sg-text);font:inherit;font-weight:600;text-align:start;cursor:pointer}
  .sgshline svg{flex:none;width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}.sgshline span{flex:1}
  .sgshline:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:-3px}
  .sgmlist{display:flex;flex-direction:column;margin:0;padding:0;list-style:none}
  .sgmlist button{display:flex;align-items:center;gap:14px;box-sizing:border-box;width:100%;min-height:48px!important;padding:6px 4px;border:0!important;border-top:1px solid var(--sg-linje)!important;border-radius:0!important;background:none!important;color:var(--sg-text);font:inherit;text-align:start;cursor:pointer}
  .sgmlist li:first-child button{border-top:0!important}
  .sgmlist svg{flex:none;width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
  .sgmlist span{flex:1;min-width:0;overflow-wrap:anywhere}.sgmlist i{flex:none;font-style:normal;color:var(--sg-text-2)}`;

// What More holds: which button it presses, the text, the picture, and whether it is a switch. Reset view is not here: it comes over the picture when there is something to reset. A button that is hidden on this screen (a child's, a guest's) is not in More either.
export const ROWS = [
  [".sgk", "Search", "search"], [".lgk", "Layers", "layer"], [".fnk", "Settings", "settings"], [".v2d", "Plan (view)", "mapData", "aria-pressed"], [".kartk", "Map of the area", "area"], [".sgtck", "Buttons that move the view", "relocate", "aria-expanded"],
  [".angk", "Undo", "undo"],
];

export class PhoneView {
  constructor(k) { this.k = k; this.shut = shutBefore(); this.count = 0; }
  get card() { return this.k._card; }

  mount() {
    const k = this.k, s = k.shadowRoot, side = s.querySelector(".hoger"); if (!side || !this.card) return;
    s.append(styleEl(CSS));
    const b = (this.button = document.createElement("button")); b.type = "button"; b.className = "sgmerk sg-bildknapp"; b.dataset.sg = "more"; b.innerHTML = icon("more"); b.setAttribute("aria-expanded", "false"); side.append(b);
    b.addEventListener("click", () => { this.more(); });
    const line = (this.line = document.createElement("button")); line.type = "button"; line.className = "sgshline"; line.dataset.sg = "needs-you"; line.hidden = true; line.textContent = say("Needs you"); this.card.querySelector(".ram").after(line);
    line.addEventListener("click", () => { this.fold(false); focusBack(this.tab()); });
    this.words();
    const fit = () => this.fit(); addEventListener("resize", fit);
    if (typeof ResizeObserver === "function") { const o = new ResizeObserver(fit); o.observe(this.card); if (k._statusRow?.lr) o.observe(k._statusRow.lr); o.observe(line); }
    // The compass and the floors come after the buttons do.
    if (typeof MutationObserver === "function") new MutationObserver(() => this.moved()).observe(this.card.querySelector(".ram"), { childList: true });
    const touch = globalThis.matchMedia && matchMedia("(pointer: coarse)"); this.touch = touch; touch?.addEventListener?.("change", fit);
  }
  /** The controls are built again when the card comes back to its page. */
  listen() {
    const c = this.k._controls; if (!c || c === this.c) return; this.c = c;
    c.addEventListener("change", () => this.moved()); c.addEventListener("end", () => this.leftRoom());
  }
  on() { return !!this.touch?.matches && this.card.classList.contains("smal") && !this.card.classList.contains("sgdator"); }
  angle(aspect, usual) { return angleFor(aspect, usual); }
  tab() { return this.k._statusRow?.lr?.querySelector('[data-lage="styr"]'); }

  fit() {
    const k = this.k, card = this.card, on = this.on(); if (!card) return;
    if (card.classList.toggle("sgenkel", on) !== this.was) { this.was = on; k._size?.(); k._drawNow?.(); } this.fold(this.shut, true); this.moved();
    const tabs = k._statusRow?.lr; if (!on || !tabs) return;
    const top = card.getBoundingClientRect().top + window.scrollY, bar = parseFloat(getComputedStyle(card).getPropertyValue("--sg-topp")) || 0;
    const h = `${tall({ top, bar, high: window.innerHeight, under: tabs.offsetHeight + this.line.offsetHeight })}px`;
    if (h !== this.high) { this.high = h; card.style.setProperty("--sg-shut", h); }
  }
  /** Folds the panel away or out. quiet: not chosen by anybody, so it is not remembered. */
  fold(shut, quiet) {
    this.shut = shut; if (!quiet) keep(shut);
    this.card.classList.toggle("sgshut", shut && this.on());
    const t = this.tab(); if (t) { if (this.on()) t.setAttribute("aria-expanded", String(!shut)); else t.removeAttribute("aria-expanded"); }
  }
  /** The tab that is already lit was pressed: it opens the panel, and folds it away again. True when that was all it did. */
  press() { if (!this.on()) return false; this.fold(!this.shut); return true; }
  /** How much needs somebody: it is told also when the panel is folded away. */
  need(n, serious) {
    if (!this.line || (n === this.count && serious === this.serious)) return; this.count = n; this.serious = serious;
    this.line.hidden = !n; this.line.innerHTML = n ? `${icon("warning")}<span>${n === 1 ? say("1 thing needs you") : say("{n} things need you", { n })}</span>${icon("pil-upp")}` : ""; this.fit();
  }

  moved() {
    const k = this.k, cam = k._cam, c = k._controls; if (!cam || !c || !k._data) return;
    const { turned, moved } = offHome(cam.position, c.target, startFor(k, !k._displayMode)), on = this.on(), s = k.shadowRoot, held = s.activeElement;
    this.card.classList.toggle("sgmoved", moved);
    const compass = s.querySelector(".sgkmp"), away = on && !turned; if (compass && compass.hidden !== away) compass.hidden = away;
    if (held && held.matches?.(".hem,.sgkmp") && !held.getClientRects().length) k._canvas.focus({ preventScroll: true });
  }
  /** The panel tells about the room in the picture. Moved by hand until that room is out of sight, the room is let go, so that the panel never says Bedroom under a picture of the kitchen. */
  leftRoom() {
    const k = this.k, v = this.on() && k._statusRow?.roomSheet(); if (!v || k._cctv) return;
    const g = (k._data?.roomGroups || []).find((x) => x.id === k._selected), at = g ? g.room.map((id) => k._roomMiddle(id)).filter(Boolean) : []; if (!at.length) return;
    k._cam.updateMatrixWorld();
    if (at.every((p) => { p.project(k._cam); return Math.abs(p.x) > 1 || Math.abs(p.y) > 1 || p.z > 1; })) k._closePanel(false);
  }

  words() { const n = say("More"); this.button.setAttribute("aria-label", n); this.button.title = n; }
  get open() { return this.k._sheet?.v?.id === "more"; }
  more(before) {
    const k = this.k; if (!k._sheet) return; if (this.open) return k._sheet.close();
    this.words(); return k._sheet.openUpOver(this.button, { id: "more", title: "More", before, draw: (el) => this.draw(el) });
  }
  /** Back from what More opened: the list again, on the row that was pressed. before: the tab More was opened from. */
  async again(before) {
    if (!this.on()) return void focusBack(this.button, this.k._canvas);
    if (!this.open) await this.more(before); focusBack(this.k._sheet.surface.querySelector(`[data-key="${this.went}"]`));
  }
  draw(el) {
    const s = this.k.shadowRoot, list = document.createElement("ul"); list.className = "sgmlist";
    for (const [q, text, picture, state] of ROWS) {
      const real = s.querySelector(q); if (!real || real.hidden) continue;
      const li = document.createElement("li"), b = document.createElement("button"), on = state && real.getAttribute(state) === "true"; b.type = "button"; b.dataset.key = q.slice(1);
      b.innerHTML = `${icon(picture)}<span data-word="${text}">${say(text)}</span>${state ? `<i>${say(on ? "On" : "Off")}</i>` : ""}`; if (state) b.setAttribute("aria-pressed", String(!!on));
      b.addEventListener("click", () => this.go(real, q)); li.append(b); list.append(li);
    }
    el.replaceChildren(list);
  }
  /** Search, layers and settings take the place of More in the panel. The others are done in the picture, so More goes away first. */
  async go(real, q) {
    this.went = q.slice(1);
    if (![".sgk", ".lgk", ".fnk"].includes(q)) await this.k._sheet.close({ silent: true });
    real.click(); if (!this.k._sheet.v) focusBack(real, this.button, this.k._canvas);
  }
}

export function phoneView(k) {
  if (!k._card || !k.shadowRoot) return;
  if (!k._phoneView) { k._phoneView = new PhoneView(k); k._phoneView.mount(); if (k._controlPanel?.L) k._controlPanel.tellPhone(); }
  k._phoneView.listen(); k._phoneView.fit();
}
