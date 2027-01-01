import { settings } from "./old-words.js";

import { morph } from "./quick-morph.js";
import { Adjust, adjustmentGroup, adjustmentHint, adjustmentProblem } from "./adjust.js";
import { esc, keepNames } from "./text.js";
import { t, lang, loadLanguage } from "./lang.js";
import { Gather } from "./gather.js";
import { send, mayNot } from "./send.js";
loadLanguage();
const CSS = `:host{display:block;direction:ltr}ha-card{padding:12px 16px;border-radius:var(--ha-card-border-radius,12px);background:var(--ha-card-background,var(--card-background-color));color:var(--primary-text-color)}
.r1{display:flex;align-items:center;gap:12px;min-height:44px;flex-wrap:wrap}.r1 ha-icon{--mdc-icon-size:24px;color:var(--primary-text-color)}
.t{font-weight:500;font-size:1rem;flex:1;min-width:8ch}.s{overflow-wrap:anywhere;color:inherit;font-size:.875rem}
.r2{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:8px}
button{box-sizing:border-box;min-width:48px;min-height:48px;border:1px solid currentColor;border-radius:var(--ha-card-border-radius,12px);background:var(--secondary-background-color);color:var(--primary-text-color);font:inherit;font-size:1.25rem;cursor:pointer}
button.ater{min-width:44px;min-height:44px;overflow-wrap:anywhere;padding:0 14px;font-size:.875rem}
button:disabled,input:disabled{opacity:.5;cursor:default}
input{flex:1;min-width:min(100%,120px);height:48px;accent-color:var(--primary-color)}
button:focus-visible,input:focus-visible{outline:3px solid currentColor;outline-offset:2px}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}`;
const FAILED = "Could not change the light. Check your access and try again.";
const pct = (h, o) => (o ? t(h, "{v} % from the scene", { v: `${o > 0 ? "+" : "−"}${Math.abs(o)}` }) : t(h, "As the scene"));
class SgAdjust extends HTMLElement {
  static getStubConfig() { return { whole_theHouse: true }; }
  static async getConfigForm() { return (await import("./editor.js")).adjustForm(); }
  setConfig(c) {
    const given = this._given = c || {}; if (!(c = settings(given, () => { if (this._given === given) this.setConfig(given); }))) return;
    if (!c.room && !c.whole_theHouse) c = { ...c, whole_theHouse: true };
    this._c = c; this._sig = "";
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" });
      this.shadowRoot.addEventListener("click", (e) => this._click(e)); this.shadowRoot.addEventListener("input", (e) => this._click(e));
    }
    this._draw();
  }
  set hass(h) {
    if ((this._gather ||= new Gather((x) => { this.hass = x; }, () => this._h)).later(h)) return;
    this._h = h; keepNames(h, this.shadowRoot); const L = lang(h);
    if (L !== (this._long || "sv")) { this._long = L; loadLanguage(h).then(() => { if (this._long === L) { this._sig = ""; this._draw(); } }); }
    this._draw();
  }
  connectedCallback() { if (this._j) this._draw(); }
  disconnectedCallback() { this._j?.stop(); }
  getCardSize() { return 2; }
  getGridOptions() { return { columns: 12, min_columns: 6, rows: "auto" }; }
  _group(e) { return adjustmentGroup(this._h.states, e); }
  _gr() {
    const c = this._c, st = this._h.states;
    if (c.room) return this._group(c.room);
    const groups = typeof c.groups === "string" ? [c.groups] : c.groups;
    const ids = groups == null || (Array.isArray(groups) && !groups.length)
      ? this._just().lights.of(st).filter(e => Array.isArray(st[e]?.attributes?.entity_id))
      : Array.isArray(groups) ? groups : [];
    const G = ids.map(e => this._group(e));
    return { id: "_alla", light: [...new Set(G.flatMap((g) => g.light))], G };
  }
  /** A child's screen: the rooms are the light groups of Home Assistant, which have no room of the plan, so only a grown-up's screen adjusts the light here. */
  _rules() { return { config: this._c }; }
  _just() {
    if (this._j) return this._j;
    const k = {
      _hass: this._h, _data: { roomGroups: [] }, _groupData: () => this._gr(),
      _message: message => {
        const status = this.shadowRoot.querySelector(".s");
        if (status) status.textContent = t(this._h, message);
      },
      _call: async (domain, service, id, fields) => {
        try { await send(this._h, domain, service, { entity_id: id, ...fields }, undefined, this._rules()); return true; }
        catch { k._message(FAILED); return false; }
      },
      _restored: () => { this._sig = ""; this._draw(); k._message(FAILED); }
    };
    this._k = k; return (this._j = new Adjust(k, { changed: () => { this._sig = ""; this._draw(); } }));
  }
  _click(e) {
    if (adjustmentProblem(this._h) || (e.type === "click" && e.target.tagName === "INPUT")) return;
    const el = e.target.closest("[data-v],input[type=range]"); if (!el || !this._h) return;
    const j = this._just(); this._k._hass = this._h;
    const v = el.tagName === "INPUT" ? Number(el.value) : Number(el.dataset.v), no = mayNot(this._h, j.lamps(this._gr()), this._rules());
    const go = (text) => { if (!text) j.assign(this._gr(), v); this._sig = ""; this._draw(); if (text) this._k._message(text + "."); };   // the slider goes back to what the lamps have
    no && no.then ? no.then(go) : go(no);
  }
  _draw() {
    if (!this._c || !this._h) return;
    const problem = adjustmentProblem(this._h);
    if (problem) {
      if (this._sig !== problem) this.shadowRoot.innerHTML = `<ha-card style="display:block;padding:1rem"><p role="status">${esc(problem)}</p></ha-card>`;
      this._sig = problem;
      return;
    }
    const j = this._just(); this._k._hass = this._h; j.koll();
    const g = this._gr(), L = j.lamps(g), o = L.length ? j.of(g) : 0, of = !L.length;
    const h = this._h, txt = of ? t(h, adjustmentHint(h.states, g)) : pct(h, o);
    const sig = [of, o, g.id, this._long, txt].join("|"); if (sig === this._sig) return; this._sig = sig;
    const haze = (v) => (of || v < -50 || v > 50 ? " disabled" : "");
    const focused = this.shadowRoot.activeElement;
    morph(this.shadowRoot, `<style>${CSS}</style><ha-card lang="${lang(h)}"><div role="group" aria-labelledby="t">
      <div class="r1"><ha-icon aria-hidden="true" icon="mdi:brightness-6"></ha-icon><span class="t" id="t">${t(h, "Adjust light")}</span><span class="s" aria-live="polite">${esc(txt)}</span>${o ? `<button type="button" class="ater" data-v="0">${t(h, "Reset to the scene")}</button>` : ""}</div>
      <div class="r2"><button type="button" data-v="${o - 10}" aria-label="${t(h, "Dimmer")}"${haze(o - 10)}>−</button>
      <input type="range" min="-50" max="50" step="10" value="${o}" aria-label="${t(h, "Light compared with the scene")}" aria-valuetext="${esc(pct(h, o))}"${of ? " disabled" : ""}>
      <button type="button" data-v="${o + 10}" aria-label="${t(h, "Brighter")}"${haze(o + 10)}>+</button></div></div></ha-card>`);
    const slider = this.shadowRoot.querySelector("input");
    if (slider.value !== String(o)) slider.value = String(o);
    if (focused && (!focused.isConnected || focused.disabled) && !of) slider.focus();
  }
}
if (!customElements.get("windowlit-adjust-card")) {
  customElements.define("windowlit-adjust-card", SgAdjust);
  (window.customCards = window.customCards || []).push({ type: "windowlit-adjust-card", name: "Windowlit – Adjust light", description: "Choose a dimmable light or group. Without a selection, the card adjusts lit members of all Home Assistant light groups.", preview: false });
}
