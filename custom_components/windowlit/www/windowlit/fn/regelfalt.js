// N15-8 / REGISTER N13-6, N15-8: "Visa bara när" (I46) och "Lever efter" (I45) i Föremål-panelen (Inred) – så att YAML inte behövs.
// Sparas i sg_regler (husets lagring, alla skärmar, tvillingfilen): föremålets namn (modellens möbel eller fm_-id) →
//   { visa: { entity, state? }, lever: { entity, typ: lucka|glod|klimat, gangjarn?, over? }, delar: [namn i modellen] }.
// fn/visanar.js slår ihop hus.json → sg_regler → kortets YAML (YAML vinner; panelen säger då att det styrs där).
// `delar` = möbelns alla delar (familj), så hela möbeln döljs/vrids/glöder. Ändrar aldrig HA – bara bilden.
// Laddas av fn/inredmodul.js (admin, nya designen); this.m = Inred-modulen, this.k = kortet.
import { esc } from "./text.js";
import { familj } from "./byggsats.js";

export const REGEL_NYCKEL = "sg_regler";
const ENT = /^[a-z_]+\.[\w-]{1,100}$/, har = (o, n) => Object.prototype.hasOwnProperty.call(o, n);
const TYP = { lucka: "Öppnas (kontaktsensor – kyl, skåp, lucka)", glod: "Glöder (på, eller ett värde över en gräns – spis, ugn)", klimat: "Värmer eller kyler (klimatentitet – AC, värmepump)" };
const GJ = { vanster: "Vänster kant", hoger: "Höger kant", ned: "Nederkant (ugnslucka)" };
const DOM = /^(input_boolean|binary_sensor|switch|light|person|device_tracker|input_select|sun|calendar|sensor|climate|cover|media_player)\./;

export function giltigRegel(id, x) {
  if (typeof id !== "string" || !id || id.length > 100) return "felaktigt föremålsnamn";
  if (!x || typeof x !== "object" || Array.isArray(x)) return "regeln är inte ett objekt";
  const v = x.visa, l = x.lever, d = x.delar;
  if (v !== undefined && !(v && ENT.test(v.entity) && (v.state === undefined || typeof v.state === "string" && v.state.length <= 60))) return "felaktig Visa bara när";
  if (l !== undefined && !(l && ENT.test(l.entity) && har(TYP, l.typ) && (l.gangjarn === undefined || har(GJ, l.gangjarn)) && (l.over === undefined || typeof l.over === "number" && isFinite(l.over)))) return "felaktig Lever efter";
  if (d !== undefined && !(Array.isArray(d) && d.length <= 50 && d.every((n) => typeof n === "string" && n.length <= 100))) return "felaktiga delar";
  return true;
}

export class Regler {
  constructor(m) { this.m = m; this.k = m.k; this.s = {}; this.u = null; this.oppen = false; this.las(); }
  async las() {
    try { const v = await this.k._lasa(REGEL_NYCKEL) || {}; this.s = Object.fromEntries(Object.entries(v).filter(([id, x]) => giltigRegel(id, x) === true)); }
    catch (e) { this.s = {}; }
    this.k._sgRegler = this.s;
    if (this.m.pa) this.m.rita();
  }

  // utkastet för föremålet n (fälten skrivs om när panelen ritas om, t.ex. medan möbeln dras)
  utkast(n) {
    if (!this.u || this.u.n !== n) { const r = this.s[n] || {}; this.u = { n, visa: { ...r.visa }, lever: { ...r.lever } }; this.oppen = !!(r.visa || r.lever); }
    return this.u;
  }
  nu(e) {
    if (!e) return "";
    const s = this.k._hass && this.k._hass.states[e];
    return s ? `Nu: ${s.attributes.friendly_name || e} är ${s.state}.` : "Hittar ingen sådan entitet just nu – föremålet står som vanligt tills den finns.";
  }

  html(n, dis) {
    const k = this.k, y = k._config || {}, u = this.utkast(n), v = u.visa, l = u.lever, sparad = !!this.s[n];
    const yv = y.visa_nar && har(y.visa_nar, n), yl = y.levande && har(y.levande, n);
    const ent = (f, val, ph) => `<label>Entitet<input type="text" list="rgent" data-rg="${f}" value="${esc(val || "")}" placeholder="${ph}" autocomplete="off" spellcheck="false" autocapitalize="off"></label>`;
    const nu = (e) => `<p class="rgnu" aria-live="polite">${esc(this.nu(e))}</p>`;
    let h = `<div class="fmk"><button type="button" data-fm="rgvaxla" aria-expanded="${this.oppen}" aria-controls="rgdel">Koppla till Home Assistant${sparad ? " (kopplad)" : ""}</button></div>`;
    if (!this.oppen) return h;
    const st = k._hass ? Object.keys(k._hass.states).filter((e) => DOM.test(e)).sort().slice(0, 600) : [];
    h += `<div id="rgdel"><fieldset><legend>Visa bara när</legend>${yv ? `<p>Styrs av kortets YAML (visa_nar). Ändra där.</p>` : `
        ${ent("ve", v.entity, "input_boolean.jul")}
        <label>När den är (tomt = på, hemma eller öppen)<input type="text" maxlength="60" data-rg="vs" value="${esc(v.state || "")}" autocomplete="off"></label>${nu(v.entity)}`}</fieldset>
      <fieldset><legend>Lever efter</legend>${yl ? `<p>Styrs av kortets YAML (levande). Ändra där.</p>` : `
        <label>Vad händer<select data-rg="lt"><option value="">Ingenting</option>${Object.entries(TYP).map(([t, x]) => `<option value="${t}"${l.typ === t ? " selected" : ""}>${esc(x)}</option>`).join("")}</select></label>
        ${l.typ ? ent("le", l.entity, l.typ === "klimat" ? "climate.vardagsrum" : l.typ === "glod" ? "sensor.spis_effekt" : "binary_sensor.kyl_dorr")
          + (l.typ === "lucka" ? `<label>Gångjärn<select data-rg="lg">${Object.entries(GJ).map(([g, x]) => `<option value="${g}"${(l.gangjarn || "vanster") === g ? " selected" : ""}>${x}</option>`).join("")}</select></label>` : "")
          + (l.typ === "glod" ? `<label>Glöder när värdet är över (tomt = när den är på)<input type="number" inputmode="decimal" step="any" data-rg="lo" value="${esc(String(l.over ?? ""))}"></label>` : "")
          + nu(l.entity) : ""}`}</fieldset>
      <p>Gäller bara bilden – ingenting i Home Assistant ändras.</p>
      <div class="fmk"><button type="button" class="hu" data-fm="rgspara"${dis}>Spara kopplingen</button>${sparad ? `<button type="button" data-fm="rgbort"${dis}>Ta bort kopplingen</button>` : ""}</div>
      <datalist id="rgent">${st.map((e) => `<option value="${esc(e)}">${esc(k._hass.states[e].attributes.friendly_name || "")}</option>`).join("")}</datalist></div>`;
    return h;
  }

  andra(el, klar) {
    const u = this.u; if (!u) return;
    const f = el.dataset.rg, v = el.value.trim();
    if (f === "ve") u.visa.entity = v; else if (f === "vs") u.visa.state = v; else if (f === "le") u.lever.entity = v;
    else if (f === "lg") u.lever.gangjarn = v; else if (f === "lo") u.lever.over = v;
    else if (f === "lt") { u.lever.typ = v; if (klar) { this.m.rita(); this.m.panel.querySelector("[data-rg=lt]")?.focus({ preventScroll: true }); } return; }
    if (klar && (f === "ve" || f === "le")) { const p = el.closest("fieldset").querySelector(".rgnu"); if (p) p.textContent = this.nu(v); }
  }

  async klick(a) {
    const m = this.m, k = this.k, u = this.u;
    if (a === "rgvaxla") { this.oppen = !this.oppen; m.rita(); return m.panel.querySelector("[data-fm=rgvaxla]")?.focus({ preventScroll: true }); }
    if (!u) return;
    let r = null;
    if (a === "rgspara") {
      const v = u.visa, l = u.lever, fel = (t, f) => { m.meddela(t); m.panel.querySelector(`[data-rg=${f}]`)?.focus(); };
      r = {};
      if (v.entity) { if (!ENT.test(v.entity)) return fel("Visa bara när: skriv entiteten som domän.namn, t.ex. input_boolean.jul.", "ve"); r.visa = { entity: v.entity }; if (v.state) r.visa.state = v.state; }
      if (l.typ) {
        if (!ENT.test(l.entity || "")) return fel("Lever efter: skriv entiteten som domän.namn, t.ex. binary_sensor.kyl_dorr.", "le");
        r.lever = { entity: l.entity, typ: l.typ };
        if (l.typ === "lucka" && l.gangjarn && l.gangjarn !== "vanster") r.lever.gangjarn = l.gangjarn;
        if (l.typ === "glod" && l.over !== "" && l.over != null) { const t = Number(String(l.over).replace(",", ".")); if (!isFinite(t)) return fel("Glöder när värdet är över: skriv ett tal.", "lo"); r.lever.over = t; }
      }
      if (!r.visa && !r.lever) r = null;
      else { const d = familj(k._data, u.n); if (d.length > 1) r.delar = d.slice(0, 50); }
    }
    try { await k._andra(REGEL_NYCKEL, (x) => { if (r) x[u.n] = r; else delete x[u.n]; }); }
    catch (e) { return m.meddela("Kunde inte spara kopplingen. Inget har ändrats."); }
    if (r) this.s[u.n] = r; else delete this.s[u.n];
    k._sgRegler = this.s; this.u = null;
    if (k._fn) k._fn.uppdatera(k._hass);   // fn/visanar.js tar regeln direkt
    const namn = k._foremalNamn(u.n), e = r && (r.visa || r.lever).entity;
    m.meddela(!r ? `Kopplingen för ${namn} är borttagen.` : `${namn} är kopplad till ${e}.${k._hass && !k._hass.states[e] ? " Entiteten finns inte just nu – föremålet står som vanligt tills den finns." : ""}`);
    m.rita(); m.panel.querySelector("[data-fm=rgvaxla]")?.focus({ preventScroll: true });
  }
}
