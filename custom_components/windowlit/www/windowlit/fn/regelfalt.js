// N15-8 / REGISTER N13-6, N15-8: "Visa bara när" (I46) och "Lever efter" (I45) i Föremål-panelen (Inred) – så att YAML inte behövs.
// Sparas i sg_regler (husets lagring, alla skärmar, tvillingfilen): föremålets namn (modellens möbel eller fm_-id) →
//   { visa: { entity, state? }, lever: { entity, typ: lucka|glod|klimat, gangjarn?, over? }, delar: [namn i modellen] }.
// fn/visanar.js slår ihop hus.json → sg_regler → kortets YAML (YAML vinner; panelen säger då att det styrs där).
// `delar` = möbelns alla delar (familj), så hela möbeln döljs/vrids/glöder. Ändrar aldrig HA – bara bilden.
// Laddas av fn/inredmodul.js (admin, nya designen); this.m = Inred-modulen, this.k = kortet.
import { esc, stateWord } from "./text.js";
import { family } from "./byggsats.js";

export const RULE_KEY = "sg_regler";
const ENT = /^[a-z_]+\.[\w-]{1,100}$/, hasKey = (o, n) => Object.prototype.hasOwnProperty.call(o, n);
const TYPE = { hatch: "Öppnas (kontaktsensor – kyl, skåp, lucka)", glow: "Glöder (på, eller ett värde över en gräns – spis, ugn)", climate: "Värmer eller kyler (klimatentitet – AC, värmepump)" };
const GJ = { left: "Vänster kant", right: "Höger kant", down: "Nederkant (ugnslucka)" };
const DOM = /^(input_boolean|binary_sensor|switch|light|person|device_tracker|input_select|sun|calendar|sensor|climate|cover|media_player)\./;

export function validRule(id, x) {
  if (typeof id !== "string" || !id || id.length > 100) return "felaktigt föremålsnamn";
  if (!x || typeof x !== "object" || Array.isArray(x)) return "regeln är inte ett objekt";
  const v = x.show, l = x.lever, d = x.parts;
  if (v !== undefined && !(v && ENT.test(v.entity) && (v.state === undefined || typeof v.state === "string" && v.state.length <= 60))) return "felaktig Visa bara när";
  if (l !== undefined && !(l && ENT.test(l.entity) && hasKey(TYPE, l.type) && (l.hingeHw === undefined || hasKey(GJ, l.hingeHw)) && (l.over === undefined || typeof l.over === "number" && isFinite(l.over)))) return "felaktig Lever efter";
  if (d !== undefined && !(Array.isArray(d) && d.length <= 50 && d.every((n) => typeof n === "string" && n.length <= 100))) return "felaktiga delar";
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

  // utkastet för föremålet n (fälten skrivs om när panelen ritas om, t.ex. medan möbeln dras)
  draft(n) {
    if (!this.u || this.u.n !== n) { const r = this.s[n] || {}; this.u = { n, show: { ...r.show }, lever: { ...r.lever } }; this.open = !!(r.show || r.lever); }
    return this.u;
  }
  now(e) {
    if (!e) return "";
    const s = this.k._hass && this.k._hass.states[e];
    return s ? `Nu: ${s.attributes.friendly_name || e}: ${stateWord(this.k._hass, s)}.` : "Hittar ingen sådan entitet just nu – föremålet står som vanligt tills den finns.";
  }

  html(n, haze) {
    const k = this.k, y = k._config || {}, u = this.draft(n), v = u.show, l = u.lever, saved = !!this.s[n];
    const yv = y.show_when && hasKey(y.show_when, n), yl = y.live && hasKey(y.live, n);
    const ent = (f, choice, ph) => `<label>Entitet<input type="text" list="rgent" data-rg="${f}" value="${esc(choice || "")}" placeholder="${ph}" autocomplete="off" spellcheck="false" autocapitalize="off"></label>`;
    const now = (e) => `<p class="rgnu" aria-live="polite">${esc(this.now(e))}</p>`;
    let h = `<div class="fmk"><button type="button" data-fm="rgvaxla" aria-expanded="${this.open}" aria-controls="rgdel">Koppla till Home Assistant${saved ? " (kopplad)" : ""}</button></div>`;
    if (!this.open) return h;
    const st = k._hass ? Object.keys(k._hass.states).filter((e) => DOM.test(e)).sort().slice(0, 600) : [];
    h += `<div id="rgdel"><fieldset><legend>Visa bara när</legend>${yv ? `<p>Styrs av kortets YAML (visa_nar). Ändra där.</p>` : `
        ${ent("ve", v.entity, "input_boolean.jul")}
        <label>När den är (tomt = på, hemma eller öppen)<input type="text" maxlength="60" data-rg="vs" value="${esc(v.state || "")}" autocomplete="off"></label>${now(v.entity)}`}</fieldset>
      <fieldset><legend>Lever efter</legend>${yl ? `<p>Styrs av kortets YAML (levande). Ändra där.</p>` : `
        <label>Vad händer<select data-rg="lt"><option value="">Ingenting</option>${Object.entries(TYPE).map(([t, x]) => `<option value="${t}"${l.type === t ? " selected" : ""}>${esc(x)}</option>`).join("")}</select></label>
        ${l.type ? ent("le", l.entity, l.type === "climate" ? "climate.vardagsrum" : l.type === "glow" ? "sensor.spis_effekt" : "binary_sensor.kyl_dorr")
          + (l.type === "hatch" ? `<label>Gångjärn<select data-rg="lg">${Object.entries(GJ).map(([g, x]) => `<option value="${g}"${(l.hingeHw || "left") === g ? " selected" : ""}>${x}</option>`).join("")}</select></label>` : "")
          + (l.type === "glow" ? `<label>Glöder när värdet är över (tomt = när den är på)<input type="number" inputmode="decimal" step="any" data-rg="lo" value="${esc(String(l.over ?? ""))}"></label>` : "")
          + now(l.entity) : ""}`}</fieldset>
      <p>Gäller bara bilden – ingenting i Home Assistant ändras.</p>
      <div class="fmk"><button type="button" class="hu" data-fm="rgspara"${haze}>Spara kopplingen</button>${saved ? `<button type="button" data-fm="rgbort"${haze}>Ta bort kopplingen</button>` : ""}</div>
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
      if (v.entity) { if (!ENT.test(v.entity)) return error("Visa bara när: skriv entiteten som domän.namn, t.ex. input_boolean.jul.", "ve"); r.show = { entity: v.entity }; if (v.state) r.show.state = v.state; }
      if (l.type) {
        if (!ENT.test(l.entity || "")) return error("Lever efter: skriv entiteten som domän.namn, t.ex. binary_sensor.kyl_dorr.", "le");
        r.lever = { entity: l.entity, type: l.type };
        if (l.type === "hatch" && l.hingeHw && l.hingeHw !== "left") r.lever.hingeHw = l.hingeHw;
        if (l.type === "glow" && l.over !== "" && l.over != null) { const t = Number(String(l.over).replace(",", ".")); if (!isFinite(t)) return error("Glöder när värdet är över: skriv ett tal.", "lo"); r.lever.over = t; }
      }
      if (!r.show && !r.lever) r = null;
      else { const d = family(k._data, u.n); if (d.length > 1) r.parts = d.slice(0, 50); }
    }
    try { await k._others(RULE_KEY, (x) => { if (r) x[u.n] = r; else delete x[u.n]; }); }
    catch (e) { return m.notify("Kunde inte spara kopplingen. Inget har ändrats."); }
    if (r) this.s[u.n] = r; else delete this.s[u.n];
    k._sgRules = this.s; this.u = null;
    if (k._fn) k._fn.update(k._hass);   // fn/visanar.js tar regeln direkt
    const nameLabel = k._itemsName(u.n), e = r && (r.show || r.lever).entity;
    m.notify(!r ? `Kopplingen för ${nameLabel} är borttagen.` : `${nameLabel} är kopplad till ${e}.${k._hass && !k._hass.states[e] ? " Entiteten finns inte just nu – föremålet står som vanligt tills den finns." : ""}`);
    m.draw(); m.panel.querySelector("[data-fm=rgvaxla]")?.focus({ preventScroll: true });
  }
}
