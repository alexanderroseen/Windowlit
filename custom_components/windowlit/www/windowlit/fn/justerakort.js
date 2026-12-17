import { adaptConfig } from "./sv2en.js";
// AX-4c2 Eget Lovelace-kort `custom:windowlit-adjust-card`: "Justera ljuset" på familjens vanliga dashboards (under respektive rum / Hela huset).
// Återanvänder fn/justera.js (samma −/+/reglage och samma skala som i 3D-kortet) men laddar inte three.js. Visas alltid; utan tända
// dimbara lampor är kontrollerna avstängda. Config: `rum: light.<grupp>` ELLER `hela_huset: true` (+ valfri `grupper: [light.a, light.b]`).
// Läget (offset) hålls i webbläsaren och nollställs när nästa scen körs – två skärmar kan visa olika läge (medvetet, tillfälligt).
import { Adjust } from "./justera.js";
import { esc } from "./text.js";
import { t, lang, loadLanguage, isSv } from "./sprak.js";   // HX-3a
loadLanguage();
const CSS = `:host{display:block}ha-card{padding:12px 16px;border-radius:var(--ha-card-border-radius,12px);background:var(--ha-card-background,var(--card-background-color));color:var(--primary-text-color)}
.r1{display:flex;align-items:center;gap:12px;min-height:44px;flex-wrap:wrap}.r1 ha-icon{--mdc-icon-size:24px;color:var(--primary-text-color)}
.t{font-weight:500;font-size:1rem;flex:1;min-width:8ch}.s{color:var(--secondary-text-color);font-size:.875rem}
.r2{display:flex;align-items:center;gap:8px;margin-top:8px}
button{box-sizing:border-box;min-width:48px;height:48px;border:1px solid var(--divider-color);border-radius:var(--ha-card-border-radius,12px);background:var(--secondary-background-color);color:var(--primary-text-color);font:inherit;font-size:1.25rem;cursor:pointer}
button.ater{min-width:0;height:44px;padding:0 14px;font-size:.875rem}
button:disabled,input:disabled{opacity:.5;cursor:default}
input{flex:1;min-width:0;height:48px;accent-color:var(--primary-color)}
button:focus-visible,input:focus-visible{outline:3px solid var(--primary-color);outline-offset:2px}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}`;
const pct = (h, o) => (o ? t(h, "{v} % mot scenen", { v: `${o > 0 ? "+" : "−"}${Math.abs(o)}` }) : t(h, "Som scenen"));
class SgAdjust extends HTMLElement {
  static getStubConfig() { return { whole_theHouse: true }; }
  static async getConfigForm() { return (await import("./redigerare.js")).adjustForm(); }   // GUI-1j
  setConfig(c) {
    c = adaptConfig(c);
    if (!c || (!c.room && !c.whole_theHouse)) c = { ...c, whole_theHouse: true };   // beta: utan val styr kortet hela huset (som kortväljaren), inget konfigurationsfel
    this._c = c; this._sig = "";
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" });
      this.shadowRoot.addEventListener("click", (e) => this._click(e)); this.shadowRoot.addEventListener("input", (e) => this._click(e));
    }
  }
  set hass(h) {
    this._h = h; const L = lang(h);   // HX-3a: ordlistan laddas bara vid annat språk än svenska
    if (L !== (this._long || "sv")) { this._long = L; loadLanguage(h).then(() => { if (this._long === L) { this._sig = ""; this._draw(); } }); }
    this._draw();
  }
  getCardSize() { return 2; }
  getGridOptions() { return { columns: 12, min_columns: 6, rows: "auto" }; }
  _group(e) { const s = this._h.states[e]; return { id: e, light: ((s && s.attributes.entity_id) || [e]).filter((x) => String(x).startsWith("light.")) }; }
  _gr() {
    const c = this._c, st = this._h.states;
    if (c.room) return this._group(c.room);
    const G = (c.groups && c.groups.length ? c.groups : Object.keys(st).filter((e) => e.startsWith("light.") && Array.isArray(st[e].attributes.entity_id))).map((e) => this._group(e));
    return { id: "_alla", light: [...new Set(G.flatMap((g) => g.light))], G };
  }
  _just() {
    if (this._j) return this._j;
    const k = { _hass: this._h, _data: { roomGroups: [] }, _groupData: (id) => this._gr(), _call: (d, t, e, x) => this._h.callService(d, t, Object.assign({ entity_id: e }, x || {})) };
    this._k = k; return (this._j = new Adjust(k));
  }
  _click(e) {
    const el = e.target.closest("[data-v],input[type=range]"); if (!el || !this._h) return;
    this._k._hass = this._h; const j = this._just();
    j.assign(this._gr(), el.tagName === "INPUT" ? Number(el.value) : Number(el.dataset.v)); this._sig = ""; this._draw();
  }
  _draw() {
    if (!this._h || !this._c) return; const j = this._just(); this._k._hass = this._h; j.koll();
    const g = this._gr(), L = j.lamps(g), o = L.length ? j.of(g) : 0, of = !L.length;
    const h = this._h, txt = of ? t(h, "Tänd en lampa först – sedan kan du justera") : pct(h, o);
    const sig = [of, o, g.id, this._long].join("|"); if (sig === this._sig) return; this._sig = sig;
    const haze = (v) => (of || v < -50 || v > 50 ? " disabled" : "");
    this.shadowRoot.innerHTML = `<style>${CSS}</style><ha-card lang="${lang(h)}"><div role="group" aria-labelledby="t">
      <div class="r1"><ha-icon icon="mdi:brightness-6"></ha-icon><span class="t" id="t">${t(h, "Justera ljuset")}</span><span class="s" aria-live="polite">${esc(txt)}</span>${o ? `<button type="button" class="ater" data-v="0">${t(h, "Återställ till scenen")}</button>` : ""}</div>
      <div class="r2"><button type="button" data-v="${o - 10}" aria-label="${t(h, "Mörkare")}"${haze(o - 10)}>−</button>
      <input type="range" min="-50" max="50" step="10" value="${o}" aria-label="${t(h, "Ljuset jämfört med scenen")}" aria-valuetext="${esc(pct(h, o))}"${of ? " disabled" : ""}>
      <button type="button" data-v="${o + 10}" aria-label="${t(h, "Ljusare")}"${haze(o + 10)}>+</button></div></div></ha-card>`;
  }
}
if (!customElements.get("windowlit-adjust-card")) {
  customElements.define("windowlit-adjust-card", SgAdjust);
  (window.customCards = window.customCards || []).push({ type: "windowlit-adjust-card", name: "Huset 3D – justera ljuset", description: isSv() ? "Gör tända lampor ljusare eller mörkare jämfört med scenen. rum: light.<grupp> eller hela_huset: true." : "Makes lit lights brighter or dimmer than the scene. rum: light.<group> or hela_huset: true.", preview: false });
}
