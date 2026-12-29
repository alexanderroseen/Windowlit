// Settings in More: the colours, light or dark, and what this screen does when nobody is near. Fetched when somebody opens it.
// Everything is for this screen. The colours are the same part as in the settings of the 3D card (theme-choice.js), and there an administrator can choose for the whole home.
// What the card itself says (YAML) goes first, and then it says so.
import { mount } from "./theme-choice.js";
import { WHO_CSS } from "./who-may.js";
import { saveTheme } from "./style.js";
import { MODES, SCENE_LOOKS, THEMES, chosen, lookFor, modeLocked, onlyMode, screenMode, setMode } from "./themes.js";
import { farChoice, setFar } from "./dashboard-card.js";
import { LAYOUTS, homeLayout, layoutChoice, setLayout } from "./home-layout.js";
import { ID as HOUSE, choose, control } from "./idle-anywhere.js";
import * as SCREEN from "./screen-actions.js";
import { morph } from "./quick-morph.js";
import { icon } from "./icons.js";
import { esc } from "./text.js";
import { lang, t } from "./lang.js";

export const CSS = `
  .mer .inst[hidden]{display:none}.mer .inst{--sg-text:var(--d-text);--sg-text-2:var(--d-text);--sg-text-3:var(--d-dim);--sg-aktiv:var(--d-main);--sg-fokus:var(--d-main);--sg-kant:var(--d-edge);--sg-kant-svag:var(--d-edge);--sg-r:12px;--sg-fs-s:.9375rem}
  .mer .inst .top{align-items:center;gap:4px 12px;margin-bottom:12px}.mer .inst .top h1{flex:1;min-width:min-content}.mer .inst .top p{flex:1 0 100%;margin-left:4px}
  .mer .inst .cols{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(0,1fr);gap:16px;align-items:start}.narrow .mer .inst .cols{grid-template-columns:minmax(0,1fr)}
  .mer .inst fieldset{min-width:0;margin:0;padding:16px 18px;border:0;border-radius:20px;background:var(--d-card)}.mer .inst fieldset+fieldset{margin-top:16px}
  .mer .inst legend{float:left;width:100%;box-sizing:border-box;padding:0 0 8px;font-weight:600}.mer .inst legend+*{clear:both}
  .mer .inst .fnom{margin:8px 0 0;font-size:.9375rem;line-height:1.4;color:var(--d-dim);overflow-wrap:break-word}
  .mer .inst .fnval{display:flex;flex-wrap:wrap;align-items:center;gap:8px}.mer .inst .fnval label{font-weight:500}
  .mer .inst select{flex:1 1 12ch;min-width:0;max-width:100%;min-height:44px;box-sizing:border-box;padding:0 10px;border:1px solid var(--d-edge);border-radius:12px;background:var(--d-inset);color:var(--d-text);font:inherit}
  .mer .inst input[type=text]{flex:1 1 12ch;min-width:0;max-width:100%;min-height:44px;box-sizing:border-box;padding:0 12px;border:1px solid var(--d-edge);border-radius:12px;background:var(--d-inset);color:var(--d-text);font:inherit}
  .mer .inst .fngrp{margin:0 0 16px;border-radius:20px;background:var(--d-card)}.mer .inst .fngrp>:not(summary){margin-inline:18px}.mer .inst .fngrp[open]{padding-bottom:16px}
  .mer .inst .fngrp>summary{display:flex;align-items:center;gap:12px;min-height:52px;box-sizing:border-box;padding:6px 18px;border-radius:20px;cursor:pointer;list-style:none;font-weight:600}.mer .inst .fngrp>summary>span{flex:1;min-width:min-content}
  .mer .inst .fngrp>summary>small{font-weight:400;font-size:.9375rem;color:var(--d-dim);text-align:right}
  .mer .inst select:disabled{opacity:1;color:var(--d-dim);border-style:dashed;cursor:not-allowed}.mer .inst :is(select,input,summary):focus-visible{outline:3px solid var(--d-main);outline-offset:2px}
  .mer .inst .fnrad{display:flex;align-items:center;gap:12px;min-height:44px;padding:8px 0 0;cursor:pointer}.mer .inst .fnrad>span{min-width:0}.mer .inst .fnn{font-weight:500}
  .mer .inst .fnrad input{appearance:none;-webkit-appearance:none;order:2;flex:none;position:relative;box-sizing:border-box;width:46px;height:26px;margin:0 0 0 auto;border:2px solid var(--d-edge);border-radius:13px;background:var(--d-inset);cursor:pointer}
  .mer .inst .fnrad input::after{content:"";position:absolute;left:3px;top:3px;width:16px;height:16px;border-radius:50%;background:var(--d-edge)}
  .mer .inst .fnrad input:checked{border-color:var(--d-main);background:var(--d-main)}.mer .inst .fnrad input:checked::after{transform:translateX(20px);background:var(--d-main-text)}
  @media (prefers-reduced-motion:no-preference){.mer .inst .fnrad input::after{transition:transform .15s}}@media (forced-colors:active){.mer .inst .fnrad input{appearance:auto;-webkit-appearance:auto}}
  .mer .inst button:not(.round){min-height:44px;margin-top:12px;padding:8px 14px;border:1px solid var(--d-edge);border-radius:12px;background:transparent;color:inherit;font:inherit;font-weight:500}
${WHO_CSS}`;

const FAR = [["", "As the rest of the home"], ["yes", "Large text after a minute"], ["no", "Nothing changes"]];
const options = (h, l, now) => l.map(([id, name]) => `<option value="${id}"${id === now ? " selected" : ""}>${esc(t(h, name))}</option>`).join("");
const note = (s) => `<p class="fnom">${esc(s)}</p>`;

/** Light or dark, and what the screen does when nobody is near: the house over every page, or on this one the large text. */
export function restHtml(h, card) {
  const c = card.config, locked = modeLocked(c), theme = THEMES[lookFor(c)], one = onlyMode(theme), far = card.farOn ? FAR[1][1] : FAR[2][1];
  return `<fieldset><legend>${esc(t(h, "Appearance on this screen"))}</legend><div class="fnval"><label for="mer-mode">${esc(t(h, "Light or dark:"))}</label><select id="mer-mode"${locked ? " disabled" : ""}>${options(h, MODES, locked ? (/^(light|bright|ljust)$/i.test(c.theme) ? "bright" : "isDark") : screenMode())}</select></div>
    <div class="fnval"><label for="mer-layout">${esc(t(h, "Layout of Home"))}</label><select id="mer-layout">${options(h, [["", "As the rest of the home"], ...LAYOUTS], layoutChoice())}</select></div>${layoutChoice() ? "" : note(t(h, "Now: {a}.", { a: t(h, LAYOUTS.find((x) => x[0] === homeLayout(c))[1]) }))}
    ${locked ? note(t(h, "The theme is locked in the card settings (YAML).")) : ""}${one ? note(`${t(h, theme.name)}: ${t(h, one)}`) : ""}${SCENE_LOOKS.includes(lookFor(c)) ? note(t(h, "If the picture on Home does not follow, an administrator has to update the quick card picture.")) : ""}</fieldset>
    <fieldset><legend>${esc(t(h, "Screensaver"))}</legend>${control(h)}${card.house && !c.far ? note(t(h, "It comes instead of the large text.")) : card.phone ? "" : `<div class="fnval"><label for="mer-far">${esc(t(h, "When nobody is near"))}</label><select id="mer-far"${card.farLocked ? " disabled" : ""}>${options(h, FAR, card.farLocked ? (c.far ? "yes" : "no") : farChoice())}</select></div>
    ${card.farLocked ? note(t(h, "Locked in the card settings (YAML).")) : farChoice() ? "" : note(t(h, "Now: {a}.", { a: t(h, far) }))}`}${card.house && !c.far ? "" : note(t(h, "The state of the home, to be read from three metres. A press shows everything again. Never on a phone."))}
    ${(card.phone && !card.house) || card.preview ? "" : `<button type="button" data-rest>${esc(t(h, "Show the screensaver now"))}</button>`}</fieldset>
    <fieldset><legend>${esc(t(h, "Shown by automations"))}</legend>${SCREEN.control(h)}</fieldset>`;
}

export class SettingsPage {
  constructor(card, el, done) {
    this.card = card; this.el = el; this.done = done; this.open = false; el.innerHTML = '<div class="top"></div><div class="cols"><div class="look"></div><div class="rest"></div></div>';
    [this.top, this.look, this.side] = [".top", ".look", ".rest"].map((s) => el.querySelector(s));
    this.side.addEventListener("change", (ev) => this.change(ev.target)); this.side.addEventListener("click", (ev) => { if (ev.target.closest("[data-rest]")) this.card.rest(); });
    // While somebody chooses a colour that part draws itself.
    this.isOpen = new Set(); this.look.addEventListener("toggle", (ev) => { const g = ev.target.dataset.grp; if (g) this.isOpen[ev.target.open ? "add" : "delete"](g); }, true);   // each choice draws the part again
    for (const n of ["change", "click"]) this.look.addEventListener(n, () => { this.busy = true; setTimeout(() => { this.busy = false; }); }, true);
  }
  show() { this.open = true; this.key = ""; this.isOpen.clear(); }
  close() { if (!this.open) return; this.open = false; this.done(); }
  draw(h) {
    const c = this.card, top = `<button type="button" class="round fill" data-back aria-label="${esc(t(h, "Back"))}">${icon("returnTo")}</button><h1 id="mer-settings">${esc(t(h, "Settings"))}</h1><p>${esc(t(h, "What you choose is for this screen and is kept in this browser."))}</p>`, side = restHtml(h, c);
    if (top !== this.topped) { this.topped = top; morph(this.top, top); }
    if (side !== this.sided) { this.sided = side; morph(this.side, side); for (const s of this.side.querySelectorAll("select")) s.value = s.querySelector("[selected]").getAttribute("value"); }
    const key = [c.dataset.theme, lang(h), t(h, "Colours"), c.config.look, chosen().home].join("|"); if (key === this.key) return;
    if (this.busy) this.key = key; else if (!this.key || !this.look.contains(c.shadowRoot.activeElement)) { this.key = key; this.colours(); }
  }
  /** The choice of colours as in the 3D card. There an administrator starts with the whole home; here everybody starts with the own screen. */
  colours() {
    const card = this.card, el = document.createElement("div"); let ready = false;
    mount({ isOpen: this.isOpen, status: (s) => { if (ready) card.say(s); }, k: {
      get _config() { return card.config; }, isAdmin: () => !!card.hass?.user?.is_admin,
      getAttribute: (n) => (n === "data-tema" ? (card.dataset.theme === "light" ? "bright" : "isDark") : n === "data-kvalitet" ? quality() : null),
      _others: async (key, others) => { const D = await import("../datasource.js"); return D.readAndWrite(D.haSource(() => card.hass, undefined, false), key, others); },
    } }, el);
    const all = el.querySelector("[data-tema-alla]"); if (all && all.hasAttribute("checked")) { all.checked = false; all.dispatchEvent(new CustomEvent("change", { bubbles: true })); }
    ready = true; this.look.replaceChildren(el);
  }
  change(s) {
    const card = this.card, h = card.hass; let kept, said;
    if (s.id === "mer-mode") { saveTheme(s.value); kept = setMode(s.value); said = t(h, "Theme: {a}.", { a: t(h, MODES.find((x) => x[0] === screenMode())[1]) }); }   // the 3D card remembers it too
    else if (s.id === "mer-far") { kept = setFar(s.value); card.redraw(); said = t(h, "Saved on this screen."); }
    else if (s.id === "mer-layout") { kept = setLayout(s.value); card.redraw(); said = t(h, "Saved on this screen."); }
    else if (s.id === HOUSE) { kept = choose(s.value); card.redraw(); said = t(h, "Saved on this screen."); }
    else if (s.id === SCREEN.ID) { kept = SCREEN.choose(s.value); s.value = SCREEN.name(); said = t(h, "Saved on this screen."); }
    else return;
    card.say(kept ? said : t(h, "Cannot be saved in this browser."));
  }
}
const quality = () => { try { return localStorage.getItem("sg_hus_kvalitet"); } catch (e) { return null; } };
