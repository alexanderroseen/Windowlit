





import { esc, stateWord } from "./text.js";
import { say } from "./lang.js";
import { family } from "./kit.js";

export const RULE_KEY = "sg_regler";
const ENT = /^[a-z_]+\.[\w-]{1,100}$/, hasKey = (o, n) => Object.prototype.hasOwnProperty.call(o, n);
const TYPE = { hatch: "Opens (contact sensor – fridge, cupboard, hatch)", glow: "Glows (on, or a value above a limit – stove, oven)", climate: "Heats or cools (climate entity – AC, heat pump)" };
const GJ = { left: "Left edge", right: "Right edge", down: "Bottom edge (oven door)" };
const DOM = /^(input_boolean|binary_sensor|switch|light|person|device_tracker|input_select|sun|calendar|sensor|climate|cover|media_player)\./;

export function validRule(id, x) {
  if (typeof id !== "string" || !id || id.length > 100) return "invalid object name";
  if (!x || typeof x !== "object" || Array.isArray(x)) return "the rule is not an object";
  const v = x.show, l = x.lever, d = x.parts;
  if (v !== undefined && !(v && ENT.test(v.entity) && (v.state === undefined || typeof v.state === "string" && v.state.length <= 60))) return "invalid Show only when";
  if (l !== undefined && !(l && ENT.test(l.entity) && hasKey(TYPE, l.type) && (l.hingeHw === undefined || hasKey(GJ, l.hingeHw)) && (l.over === undefined || typeof l.over === "number" && isFinite(l.over)))) return "invalid Reacts to";
  if (d !== undefined && !(Array.isArray(d) && d.length <= 50 && d.every((n) => typeof n === "string" && n.length <= 100))) return "invalid parts";
  return true;
}

export class Rules {
  constructor(m) { this.m = m; this.k = m.k; this.s = {}; this.u = null; this.open = false; this.read(); }
  async read() {
    try { const v = await this.k._readOut(RULE_KEY) || {}; this.s = Object.fromEntries(Object.entries(v).filter(([id, x]) => validRule(id, x) === true)); }
    catch (e) { this.s = {}; }
    this.k._sgRules = this.s;
    if (this.m.turnedOn) this.m.draw();
  }


  draft(n) {
    if (!this.u || this.u.n !== n) { const r = this.s[n] || {}; this.u = { n, show: { ...r.show }, lever: { ...r.lever } }; this.open = !!(r.show || r.lever); }
    return this.u;
  }
  now(e) {
    if (!e) return "";
    const s = this.k._hass && this.k._hass.states[e];
    return s ? say("Now: {a}.", { a: `${s.attributes.friendly_name || e}: ${stateWord(this.k._hass, s)}` }) : "No such entity right now – the object stays as usual until it exists.";
  }

  html(n, haze) {
    const k = this.k, y = k._config || {}, u = this.draft(n), v = u.show, l = u.lever, saved = !!this.s[n];
    const yv = y.show_when && hasKey(y.show_when, n), yl = y.live && hasKey(y.live, n);
    const ent = (f, choice, ph) => `<label>Entity<input type="text" list="rgent" data-rg="${f}" value="${esc(choice || "")}" placeholder="${ph}" autocomplete="off" spellcheck="false" autocapitalize="off"></label>`;
    const now = (e) => `<p class="rgnu" aria-live="polite">${esc(this.now(e))}</p>`;
    let h = `<div class="fmk"><button type="button" data-fm="rgvaxla" aria-expanded="${this.open}" aria-controls="rgdel">${say(saved ? "Connect to Home Assistant (connected)" : "Connect to Home Assistant")}</button></div>`;
    if (!this.open) return h;
    const st = k._hass ? Object.keys(k._hass.states).filter((e) => DOM.test(e)).sort().slice(0, 600) : [];
    h += `<div id="rgdel"><fieldset><legend>Show only when</legend>${yv ? `<p>Controlled by the card's YAML (show_when). Change it there.</p>` : `
        ${ent("ve", v.entity, "input_boolean.example")}
        <label>When it is (empty = on, home or open)<input type="text" maxlength="60" data-rg="vs" value="${esc(v.state || "")}" autocomplete="off"></label>${now(v.entity)}`}</fieldset>
      <fieldset><legend>Reacts to</legend>${yl ? `<p>Controlled by the card's YAML (live). Change it there.</p>` : `
        <label>What happens<select data-rg="lt"><option value="">Nothing</option>${Object.entries(TYPE).map(([t, x]) => `<option value="${t}"${l.type === t ? " selected" : ""}>${esc(x)}</option>`).join("")}</select></label>
        ${l.type ? ent("le", l.entity, l.type === "climate" ? "climate.example" : l.type === "glow" ? "sensor.example_power" : "binary_sensor.example_door")
          + (l.type === "hatch" ? `<label>Hinge<select data-rg="lg">${Object.entries(GJ).map(([g, x]) => `<option value="${g}"${(l.hingeHw || "left") === g ? " selected" : ""}>${x}</option>`).join("")}</select></label>` : "")
          + (l.type === "glow" ? `<label>Glows when the value is above (empty = when it is on)<input type="number" inputmode="decimal" step="any" data-rg="lo" value="${esc(String(l.over ?? ""))}"></label>` : "")
          + now(l.entity) : ""}`}</fieldset>
      <p>Applies to the image only – nothing in Home Assistant is changed.</p>
      <div class="fmk"><button type="button" class="hu" data-fm="rgspara"${haze}>Save the link</button>${saved ? `<button type="button" data-fm="rgbort"${haze}>Remove the link</button>` : ""}</div>
      <datalist id="rgent">${st.map((e) => `<option value="${esc(e)}">${esc(k._hass.states[e].attributes.friendly_name || "")}</option>`).join("")}</datalist></div>`;
    return h;
  }

  others(el, done) {
    const u = this.u; if (!u) return;
    const f = el.dataset.rg, v = el.value.trim();
    if (f === "ve") u.show.entity = v; else if (f === "vs") u.show.state = v; else if (f === "le") u.lever.entity = v;
    else if (f === "lg") u.lever.hingeHw = v; else if (f === "lo") u.lever.over = v;
    else if (f === "lt") { u.lever.type = v; if (done) { this.m.draw(); this.m.panel.querySelector("[data-rg=lt]")?.focus({ preventScroll: true }); } return; }
    if (done && (f === "ve" || f === "le")) { const p = el.closest("fieldset").querySelector(".rgnu"); if (p) p.textContent = this.now(v); }
  }

  async click(a) {
    const m = this.m, k = this.k, u = this.u;
    if (a === "rgvaxla") { this.open = !this.open; m.draw(); return m.panel.querySelector("[data-fm=rgvaxla]")?.focus({ preventScroll: true }); }
    if (!u) return;
    let r = null;
    if (a === "rgspara") {
      const v = u.show, l = u.lever, error = (t, f) => { m.notify(t); m.panel.querySelector(`[data-rg=${f}]`)?.focus(); };
      r = {};
      if (v.entity) { if (!ENT.test(v.entity)) return error("Show only when: enter the entity as domain.name, e.g. input_boolean.christmas.", "ve"); r.show = { entity: v.entity }; if (v.state) r.show.state = v.state; }
      if (l.type) {
        if (!ENT.test(l.entity || "")) return error("Reacts to: enter the entity as domain.name, e.g. binary_sensor.fridge_door.", "le");
        r.lever = { entity: l.entity, type: l.type };
        if (l.type === "hatch" && l.hingeHw && l.hingeHw !== "left") r.lever.hingeHw = l.hingeHw;
        if (l.type === "glow" && l.over !== "" && l.over != null) { const t = Number(String(l.over).replace(",", ".")); if (!isFinite(t)) return error("Glows when the value is above: enter a number.", "lo"); r.lever.over = t; }
      }
      if (!r.show && !r.lever) r = null;
      else { const d = family(k._data, u.n); if (d.length > 1) r.parts = d.slice(0, 50); }
    }
    try { await k._others(RULE_KEY, (x) => { if (r) x[u.n] = r; else delete x[u.n]; }); }
    catch (e) { return m.notify("Could not save the link. Nothing has changed."); }
    if (r) this.s[u.n] = r; else delete this.s[u.n];
    k._sgRules = this.s; this.u = null;
    if (k._fn) k._fn.update(k._hass);
    const nameLabel = k._itemsName(u.n), e = r && (r.show || r.lever).entity;
    m.notify(!r ? say("The link for {a} has been removed.", { a: say(nameLabel) }) : say(k._hass && !k._hass.states[e] ? "{a} is linked to {b}. The entity does not exist right now – the item stays as usual until it does." : "{a} is linked to {b}.", { a: say(nameLabel), b: e }));
    m.draw(); m.panel.querySelector("[data-fm=rgvaxla]")?.focus({ preventScroll: true });
  }
}
