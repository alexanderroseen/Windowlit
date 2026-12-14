// Är allt OK? (PLAN-3D fas 1): avvikelser i klartext under huset och – med "Visa i 3D" – som fel-symboler i ett nedtonat hus.
// Olåst, öppna portar, öppna dörrar/fönster (viktigt när det är kallt eller regnar), rök/läckage, tänt utan rörelse,
// lågt batteri, enheter som inte svarar, temperatur/fukt utanför gräns. Gränser och dolda poster i HA: sg_oversikt (admin ändrar).
import { knapp, esc, tal, IKON, data, namnPa, felSprite, THREE, ovStatus, ovInne, stilEl, strypt } from "../oversikt.js";
import { nal } from "./ui/ui.js";
import { foremal } from "./foremalnamn.js";   // PR-4 del 3 (PR4-10): föremål + rum, bara med designflaggan
import { OPPNING, dorrTyp, dorrLas } from "./dorrtyp.js";   // AX-1: innerdörrar ger aldrig varning
import { rorLas, rorTanda, rorAlltid } from "./rorstyr.js";   // AX-2a: tänt utan rörelse per styrd lampa
import { t as tr } from "./sprak.js";   // HX-3c

const KEY = "sg_oversikt";
const dt = (d) => d ? "Visa igen" : "Dölj tills det ändras";
export const STANDARD = { batteri: 15, minuter: 30, fukt: 70, tmin: 16, tmax: 28, dolda: [], doldaTill: {} };
const SVARAR_DOM = new Set(["light", "switch", "lock", "cover", "binary_sensor", "sensor", "climate", "fan", "vacuum", "camera", "lawn_mower"]);
const REGN = new Set(["rainy", "pouring", "lightning-rainy", "snowy", "snowy-rainy", "hail"]);
let klocka = () => Date.now();   // kortets klocka (Tidsresa, fas 2) – sätts i start
let HS = null;   // BETA-9: hass för språket (sätts i lista)
const T = (s, v) => tr(HS, s, v);
const sedan = (iso) => { const m = Math.round((klocka() - Date.parse(iso || 0)) / 60000); return m < 60 ? `${m} min` : m < 2880 ? `${Math.round(m / 60)} h` : T("{n} dygn", { n: Math.round(m / 1440) }); };
// BETA-9: "Volvo XC60 Lås" → "Volvo XC60" i meningar ("Volvo XC60 är olåst"): ordet för enhetstypen sist i namnet upprepar läget
const utanTyp = (n) => { const u = String(n).replace(/\s+(lås|las|lock|dörrlås|door lock)$/i, "").trim(); return u.length >= 2 ? u : n; };

// "sedan 21:05" i dag, annars "sedan 2 dygn" (U7 p3)
const sedanKl = (iso) => { const t = new Date(iso || 0), n = new Date(klocka()); return t.toDateString() === n.toDateString() ? T("sedan {k}", { k: t.toLocaleTimeString(/^sv/i.test(((HS || {}).locale || {}).language || (HS || {}).language || "sv") ? "sv-SE" : (HS && HS.language) || "en", { hour: "2-digit", minute: "2-digit" }) }) : T("sedan {d}", { d: sedan(iso) }); };
const GIVARE = { door: "dörrgivare", window: "fönstergivare", opening: "öppningsgivare", garage_door: "portgivare", smoke: "brandvarnare", gas: "gasvarnare", carbon_monoxide: "kolmonoxidvarnare", moisture: "vattengivare" };
const CSS = `
  .okl{flex:1 1 100%;list-style:none;margin:4px 0 0;padding:0;display:flex;flex-direction:column;gap:6px}
  .okl li{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
  .okl .ovpost{flex:1 1 100%;min-width:0;min-height:44px;text-align:left;font-weight:600;line-height:1.3;padding:4px 12px;overflow-wrap:anywhere}
  .okl .ovpost.viktig{border-color:var(--sg-varning);border-width:2px}
  .okl .niva{display:block;font-size:var(--sg-fs-s);font-weight:700}
  .okl .ovpost.viktig .niva{color:var(--sg-varning)}
  .okl .ovpost .kat{display:block;font-weight:400;font-size:var(--sg-fs-s)}
  .okl li>button:not(.ovpost){flex:0 0 auto;min-height:44px}
  .okl .atg{min-width:72px}
  .okgang{flex:1 1 100%;display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:8px;border:2px solid var(--sg-aktiv);border-radius:var(--sg-r)}
  .okgang p{flex:1 1 100%;margin:0}`;

export default {
  async start(ctx) {
    klocka = () => (ctx.kort._nu ? ctx.kort._nu() : Date.now());
    this.k = ctx.kort; this.rad = this.k._ovRad("alltOk");
    // innehållet ritas om; statusraden (aria-live) ligger kvar så att skärmläsare läser upp ändringar
    this.inne = ovInne();
    this.statusEl = ovStatus();
    const stil = stilEl(CSS);
    this.rad.append(stil, this.inne, this.statusEl);
    this.g = Object.assign({}, STANDARD); this.visa3d = false; this.oppen = false; this.form = false; this.visaDolda = false;
    this.rad.addEventListener("click", (e) => this.klick(e));
    this.rad.addEventListener("toggle", (e) => { if (e.target.tagName === "DETAILS") this.oppen = e.target.open; }, true);
    this.rad.addEventListener("submit", (e) => { e.preventDefault(); this.X.sparaGranser(this, e.target); });
    await this.lasGranser(); await dorrLas(this.k); await rorLas(this.k);
    if (this.fel) this.meddela("");
    this.uppdatera(this.k._hass);
    this.t = setInterval(() => this.uppdatera(this.k._hass, true), 60000);
  },
  async lasGranser() {
    try { const v = await this.k._lasa(KEY); this.g = Object.assign({}, STANDARD, v || {}); this.fel = null; }
    catch (e) { this.fel = "Kunde inte läsa gränserna i HA – standardgränserna används."; }
    if (!Array.isArray(this.g.dolda)) this.g.dolda = [];
    if (!this.g.doldaTill || typeof this.g.doldaTill !== "object") this.g.doldaTill = {};
  },
  uppdatera(h, tvinga) {
    if (!h || !h.states || !this.k._scen) return;
    if (strypt(this, h, tvinga)) return;
    this.h = h;
    // dold = för gott (äldre val) eller tills saken ändras (U7 p4): stämpeln är när den senast ändrades
    const alla = this.kontroll(h), dolda = new Set(this.g.dolda), T = this.g.doldaTill, dold = (p) => dolda.has(p.nyckel) || (p.ordning > 0 && T[p.nyckel] === this.stampel(p, h));   // larm går aldrig att dölja "tills vidare"
    this.poster = alla.filter((p) => !dold(p)); this.dolda = alla.filter(dold);
    this.rita();
  },
  stampel(p, h) { if (p.ordning === 5) return "batteri"; if (p.ordning === 6) return new Date(klocka()).toDateString(); const s = h.states[p.ent]; return (s && s.last_changed) || "x"; },
  kontroll(h) {
    HS = h;
    const k = this.k, S = h.states, R = h.entities || {}, D = h.devices || {}, g = this.g, ut = [], d = k._data, E = d.entiteter;
    const synlig = (id) => { const r = R[id]; return !(r && (r.hidden || r.hidden_by || r.entity_category || r.disabled_by)); };
    const aktiv = (id) => { const r = R[id]; return !(r && (r.hidden || r.hidden_by || r.disabled_by)); };   // batterier är ofta "diagnostik" men ska ändå med
    const om = data(k), vid = k._config.vader || om.vader, w = vid && S[vid];
    const uteT = w && Number.isFinite(Number(w.attributes.temperature)) ? Number(w.attributes.temperature) : null, regn = !!(w && REGN.has(w.state));
    const ks = Array.isArray(k._config.klippsasong) ? k._config.klippsasong : [4, 10], man = new Date(klocka()).getMonth() + 1;
    const vinterNu = ks[0] <= ks[1] ? man < ks[0] || man > ks[1] : man < ks[0] && man > ks[1];
    const lagg = (p) => ut.push(Object.assign({ viktig: false }, p));
    // P1 Ärliga lägen: hur många givare Är allt OK faktiskt bevakar och hur många som svarar – utan givare aldrig "Allt ser bra ut"
    const giv = { tot: 0, svarar: 0, las: 0, oppn: 0, senast: 0 };   // PR-4 (fn/berattelse.js): hur många lås/öppningar som svarar och när något av dem senast ändrades
    for (const [id, s] of Object.entries(S)) {
      const dom = id.split(".")[0], dc = s.attributes.device_class || "";
      const bevakas = dom === "lock" || (dom === "cover" && (E.garageport[id] || ["garage", "door", "gate"].includes(dc))) ||
        (dom === "binary_sensor" && (OPPNING.has(dc) || ["smoke", "gas", "carbon_monoxide", "moisture", "motion", "occupancy", "presence"].includes(dc))) ||
        (dom === "sensor" && ["temperature", "humidity"].includes(dc) && !!k._entRum(id));
      if (!bevakas || !synlig(id) || (R[id] || {}).platform === "mobile_app") continue;
      giv.tot++; if (s.state === "unavailable" || s.state === "unknown") continue;
      giv.svarar++;
      if (dom === "lock" || dom === "cover" || (OPPNING.has(dc) && dorrTyp(k, id, dc) !== "inne")) { if (dom === "lock") giv.las++; else giv.oppn++; giv.senast = Math.max(giv.senast, Date.parse(s.last_changed || 0) || 0); }
    }
    this.giv = giv;
    // olåst, öppna portar, öppna dörrar/fönster, rök och läckage
    for (const [id, s] of Object.entries(S)) { let ot;
      const dc = s.attributes.device_class || "";
      if (!(dc === "battery" ? aktiv(id) : synlig(id)) || s.state === "unavailable" || s.state === "unknown") continue;
      const dom = id.split(".")[0], ny = k.getAttribute && k.getAttribute("data-design") === "2", F = ny ? foremal(k, id) : null, n = (F && F.sak) || namnPa(h, id);
      const rum = F && F.rum, rk = (t) => rum ? `${rum.namn} · ${t}` : t;   // PR4-10: rummet först i metaraden
      if (dom === "lock" && ["unlocked", "open", "jammed", "unlocking", "opening"].includes(s.state))
        { const nl = utanTyp(n), l = T(s.state === "jammed" ? "Låset har fastnat" : "Olåst"); lagg({ nyckel: id, ent: id, text: `${l}: ${nl}`, rubrik: nl, lage: l, kat: rk(sedanKl(s.last_changed)), viktig: true, ordning: 2, typ: "las", namn: nl, rumG: rum && rum.id, t: s.last_changed }); }
      else if (dom === "cover" && (E.garageport[id] || ["garage", "door", "gate"].includes(dc)) && ["open", "opening"].includes(s.state))
        lagg({ nyckel: id, ent: id, text: `${T("Öppen")}: ${n}`, rubrik: n, lage: T("Öppen"), kat: rk(sedanKl(s.last_changed)), viktig: true, ordning: 1, typ: "port", namn: n, rumG: rum && rum.id, t: s.last_changed });
      else if (dom === "binary_sensor" && OPPNING.has(dc) && s.state === "on" && (ot = dorrTyp(k, id, dc)) !== "inne") {
        const kallt = uteT != null && uteT < 5, v = ot === "ute" && (kallt || regn);
        const l = T(ny && dc !== "window" && !/f[öo]nster$/i.test(n) ? "Öppen" : "Öppet");
        lagg({ nyckel: id, ent: id, text: `${l}: ${n}`, rubrik: n, lage: l, rumG: rum && rum.id, kat: [rum && rum.namn, sedanKl(s.last_changed), F ? "" : T(GIVARE[dc] || ""), ot === "okand" && k.arAdmin() ? T("var sitter givaren? svara i Sensorer") : "", kallt ? T("ute {v}°", { v: tal(uteT) }) : "", regn ? T("nederbörd") : ""].filter(Boolean).join(" · "), viktig: v, ordning: v ? 1 : 4, typ: dc === "window" ? "fonster" : "dorr", namn: n, t: s.last_changed });
      } else if (dom === "binary_sensor" && ["smoke", "gas", "carbon_monoxide", "moisture"].includes(dc) && s.state === "on")
        { const l = T(dc === "moisture" ? "Läckage" : dc === "smoke" ? "Rök" : "Gas"); lagg({ nyckel: id, ent: id, text: `${l}: ${n}`, rubrik: n, lage: l, rumG: rum && rum.id, kat: rk(sedanKl(s.last_changed) + " · " + T(GIVARE[dc])), viktig: true, ordning: 0 }); }
      else if (dom === "sensor" && dc === "battery" && (R[id] || {}).platform !== "mobile_app") {
        const v = parseFloat(s.state);
        const l = T("Batteri {v} %", { v: tal(v, 0) }), bn = F ? F.slag || n : n.replace(/\s*(batteri|battery)( level)?$/i, "");
        if (Number.isFinite(v) && v < g.batteri) lagg({ nyckel: id, ent: id, text: `${l}: ${bn}`, rubrik: bn, lage: l, kort: F && F.slag ? `${l} · ${F.slag}` : null, rumG: rum && rum.id, kat: F ? (rum ? rk(T("byt eller ladda")) : F.slag && F.sak ? `${F.sak} · ${T("byt eller ladda")}` : T("byt eller ladda")) : T("byt eller ladda"), viktig: v < 5, ordning: 5 });
      } else if (dom === "binary_sensor" && dc === "battery" && s.state === "on" && (R[id] || {}).platform !== "mobile_app")
        { const l = T("Lågt batteri"), bn = F ? F.slag || n : n.replace(/\s*(batteri|battery)( low)?$/i, ""); lagg({ nyckel: id, ent: id, text: `${l}: ${bn}`, rubrik: bn, lage: l, kort: F && F.slag ? `${l} · ${F.slag}` : null, rumG: rum && rum.id, kat: F ? (rum ? rk(T("byt eller ladda")) : F.slag && F.sak ? `${F.sak} · ${T("byt eller ladda")}` : T("byt eller ladda")) : T("byt eller ladda"), ordning: 5 }); }
    }
    // tänt utan rörelse: rumsgrupper med tänd lampa där alla rörelsesensorer varit stilla längre än gränsen
    const rorelse = {};
    for (const [id, s] of Object.entries(S)) {
      if (!id.startsWith("binary_sensor.") || !["motion", "occupancy", "presence"].includes(s.attributes.device_class)) continue;
      const rum = k._entRum(id), gr = rum && k._rumGrupp && k._rumGrupp[rum]; if (!gr) continue;
      const x = rorelse[gr.id] || (rorelse[gr.id] = { pa: false, senast: 0, ok: false });
      if (s.state === "on") x.pa = true;
      if (s.state === "on" || s.state === "off") { x.ok = true; x.senast = Math.max(x.senast, Date.parse(s.last_changed || 0)); }
    }
    const K = k._rorStyr || {}, A = new Set(k._rorAlltid || []), nm = (e) => (S[e].attributes.friendly_name || e).trim();
    for (const { l, t } of rorTanda(k, S, g.minuter, klocka()))   // AX-2a: lampan som rörelseautomationen styr
      lagg({ nyckel: "tant:" + l, slack: [l], namn: nm(l), ent: l, text: `${T("Tänt utan rörelse")}: ${nm(l)}`, rubrik: nm(l), lage: T("Tänt utan rörelse"), kat: T("ingen rörelse på {d}", { d: sedan(new Date(t).toISOString()) }), ordning: 3, rumG: (k._entRum(l) && k._rumGrupp && (k._rumGrupp[k._entRum(l)] || {}).id) || undefined });
    for (const gr of d.rumgrupper) {
      const r = rorelse[gr.id]; if (!r || !r.ok || r.pa || gr.ljus.some((e) => K[e])) continue;   // rum med rörelseautomation: bara de styrda lamporna ovan
      const tanda = gr.ljus.filter((e) => S[e] && S[e].state === "on" && !A.has(e)); if (!tanda.length) continue;   // AX-2b: utom "Lyser alltid"
      const min = Math.round((klocka() - r.senast) / 60000);
      if (min >= g.minuter) lagg({ nyckel: "tant:" + gr.id, slack: tanda, namn: gr.namn, ent: tanda[0], text: `${T("Tänt utan rörelse")}: ${gr.namn}`, rubrik: gr.namn, lage: T("Tänt utan rörelse"), kat: T("ingen rörelse på {d}", { d: sedan(new Date(r.senast).toISOString()) }) + " · " + T(tanda.length === 1 ? "{n} lampa" : "{n} lampor", { n: tanda.length }), ordning: 3, alltid: tanda.map((e) => [e, nm(e)]) });
    }
    // temperatur och fukt inne (rumsgruppernas termometrar; bastun/garaget m.fl. undantagna i hus.json omgivning.klimat_ej)
    const ej = new Set(om.klimat_ej || []);
    for (const gr of d.rumgrupper) {
      if (ej.has(gr.id) || !gr.temp || !S[gr.temp]) continue;
      const v = parseFloat(S[gr.temp].state); if (!Number.isFinite(v)) continue;
      if (v < g.tmin) lagg({ nyckel: "kallt:" + gr.id, ent: gr.temp, text: `${T("Kallt")}: ${gr.namn} ${tal(v)}°`, rubrik: gr.namn, lage: `${T("Kallt")} ${tal(v)}°`, kat: T("under {g}°", { g: g.tmin }), ordning: 6 });
      if (v > g.tmax) lagg({ nyckel: "varmt:" + gr.id, ent: gr.temp, text: `${T("Varmt")}: ${gr.namn} ${tal(v)}°`, rubrik: gr.namn, lage: `${T("Varmt")} ${tal(v)}°`, kat: T("över {g}°", { g: g.tmax }), ordning: 6 });
    }
    for (const [id, s] of Object.entries(S)) {
      if (!id.startsWith("sensor.") || s.attributes.device_class !== "humidity" || !synlig(id)) continue;
      const rum = k._entRum(id), gr = rum && k._rumGrupp && k._rumGrupp[rum]; if (!gr || ej.has(gr.id)) continue;
      const v = parseFloat(s.state);
      if (Number.isFinite(v) && v > g.fukt) lagg({ nyckel: id, ent: id, text: `${T("Fuktigt")}: ${gr.namn} ${tal(v, 0)} %`, rubrik: gr.namn, lage: `${T("Fuktigt")} ${tal(v, 0)} %`, kat: T("över {g} %", { g: g.fukt }), ordning: 6 });
    }
    // enheter som inte svarar, per apparat (Volvon = en post, inte tretton)
    const per = new Map();
    for (const [id, s] of Object.entries(S)) {
      if (s.state !== "unavailable" || !SVARAR_DOM.has(id.split(".")[0]) || !synlig(id)) continue;
      // bara riktiga apparater: inte kvarlämnade entiteter (restored), inte sådant utan apparat (mallar, datorer) eller telefoner
      const reg = R[id] || {};
      if (s.attributes.restored || !reg.device_id || reg.platform === "mobile_app") continue;
      if (id.startsWith("lawn_mower.") && vinterNu) continue;   // klipparen i vinterförvaring svarar ofta inte – inte en avvikelse
      const dv = (R[id] || {}).device_id || id, x = per.get(dv) || { ids: [], senast: s.last_changed };
      x.ids.push(id); if (Date.parse(s.last_changed || 0) < Date.parse(x.senast || 0)) x.senast = s.last_changed;
      per.set(dv, x);
    }
    for (const [dv, x] of per) {
      const dev = D[dv], n = dev ? dev.name_by_user || dev.name || namnPa(h, x.ids[0]) : namnPa(h, x.ids[0]);
      lagg({ nyckel: "svarar:" + dv, ent: x.ids[0], text: `${T("Svarar inte")}: ${n}`, rubrik: n, lage: T("Svarar inte"), kat: `${x.ids.length > 1 ? T("{n} delar", { n: x.ids.length }) + " · " : ""}${T("sedan {d}", { d: sedan(x.senast) })}`, ordning: 7 });
    }
    return ut.sort((a, b) => (b.viktig - a.viktig) || a.ordning - b.ordning || a.text.localeCompare(b.text, "sv"));
  },
  rita() {
    const admin = this.k.arAdmin(), p = this.poster, n = p.length, viktiga = p.filter((x) => x.viktig).length;
    // tre lägen (P1): inte kopplat (inga givare), svarar inte (ingen givare har ett läge), ok
    const G0 = this.giv || { tot: 0, svarar: 0 }, lage = n ? "fynd" : !G0.tot ? "ingen" : !G0.svarar ? "tyst" : "ok";
    const sam = lage === "fynd" ? `<b>${n} ${n === 1 ? "sak" : "saker"} att se över</b>${viktiga ? ` <span class="ovs">(${viktiga} viktig${viktiga === 1 ? "" : "a"})</span>` : ""}` :
      lage === "ingen" ? `<b>Inga givare kopplade</b> <span class="ovs">· lägg till lås, dörr- och fönstergivare eller brandvarnare i Home Assistant så bevakas de här</span>` :
      lage === "tyst" ? `<b>Ingen givare svarar</b> <span class="ovs">· ${G0.tot} givare utan läge – kontrollera anslutningen i Home Assistant</span>` :
      `<b>Allt ser bra ut</b> <span class="ovs">· ${G0.svarar} givare</span>`;
    const doldaTxt = this.dolda.length ? ` <span class="ovs">· ${this.dolda.length} dold${this.dolda.length === 1 ? "" : "a"}</span>` : "";
    const post = (x, dold) => `<li><button type="button" class="ovpost${x.viktig ? " viktig" : ""}" data-act="post" data-n="${esc(x.nyckel)}" data-ent="${esc(x.ent)}"><span class="niva">${x.viktig ? `<span class="emo" aria-hidden="true">⚠ </span>${nal("liten")}Viktigt` : "Bra att veta"}</span>${esc(x.text)}<span class="kat">${esc(x.kat || "")}</span></button>` +
      (dold ? "" : x.slack ? `<button type="button" class="atg" data-act="slack" data-n="${esc(x.nyckel)}" aria-label="Släck ${esc(x.namn)}">Släck</button>` : `<button type="button" class="atg" data-act="visa1" data-n="${esc(x.nyckel)}" aria-label="Mer information: ${esc(x.text)}">Mer information</button>`) +
      (admin && !dold && x.alltid ? x.alltid.map(([e, m]) => `<button type="button" data-act="alltid" data-e="${esc(e)}" aria-label="${esc(m)} lyser alltid – varna inte">${x.alltid.length > 1 ? esc(m) + " lyser alltid" : "Lyser alltid"}</button>`).join("") : "") +
      (admin && (dold || x.ordning > 0) ? `<button type="button" data-act="${dold ? "visa" : "dolj"}" data-n="${esc(x.nyckel)}" aria-label="${dt(dold)}: ${esc(x.text)}">${dt(dold)}</button>` : "") + "</li>";
    const forst = n ? `<ul class="okl">${p.slice(0, 2).map((x) => post(x)).join("")}</ul>` : "", rest = p.slice(2);
    let lista = "";
    if (rest.length || admin) {
      lista = `<details class="ovlista"${this.oppen ? " open" : ""}><summary>${rest.length ? `${rest.length} till` : "Detaljer"}</summary><ul class="okl">${rest.map((x) => post(x)).join("")}</ul>`;
      if (admin && this.dolda.length) lista += `<button type="button" data-act="dolda" aria-expanded="${this.visaDolda}">${this.visaDolda ? "Göm dolda" : `${this.dolda.length} dold${this.dolda.length === 1 ? "" : "a"} · visa`}</button>` + (this.visaDolda ? `<ul class="okl">${this.dolda.map((x) => post(x, true)).join("")}</ul>` : "");
      const LA = (this.k._rorAlltid || []).filter((e) => this.h.states[e]);   // AX-2b: ångra "Lyser alltid"
      if (admin && LA.length) lista += `<ul class="okl">${LA.map((e) => `<li><span class="ovs">${esc(this.h.states[e].attributes.friendly_name || e)} lyser alltid</span><button type="button" data-act="alltid0" data-e="${esc(e)}">Varna igen</button></li>`).join("")}</ul>`;
      if (admin) lista += ` <button type="button" data-act="granser" aria-expanded="${this.form}">Gränser…</button>` + (this.form ? this.formHtml() : "");
      lista += `</details>`;
    }
    const G = this.gangL, gx = G && G[this.gangI], runda = gx ? `<div class="okgang" role="group" aria-label="Hus-koll"><p tabindex="-1"><b>${this.gangI + 1} av ${G.length}:</b> ${esc(gx.text)} <span class="ovs">${esc(gx.kat || "")}</span>${this.k._entPunkt(gx.ent) ? "" : ' <span class="ovs">(har ingen plats i 3D)</span>'}</p>
      <button type="button" data-act="gangF"${this.gangI ? "" : " disabled"}>Förra</button><button type="button" data-act="gangN">${this.gangI + 1 < G.length ? "Nästa" : "Klar"}</button><button type="button" data-act="gangS">Avsluta</button></div>` : "";
    const kollat = lage !== "ok" ? "" : ` <span class="ovs">· kollat ${new Date(klocka()).toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" })}</span>`;
    const html = (n ? IKON.varn : lage === "ok" ? IKON.ok : IKON.info) + `<span class="ovt">Är allt OK? ${sam}${kollat}${doldaTxt}</span>` +
      (n ? `<span class="ovk">${n > 1 && !gx ? '<button type="button" data-act="gang">Gå igenom</button>' : ""}<button type="button" data-act="3d" aria-pressed="${this.visa3d}">Visa alla i 3D</button></span>` : "") + runda + (gx ? "" : forst) + lista;
    // fokus och öppna paneler får inte tappas när raden ritas om (uppdateras vid varje ändring i HA)
    if (html === this.html) return;
    const akt = this.k.shadowRoot.activeElement, fokus = akt && this.inne.contains(akt) ? (akt.dataset.act || akt.tagName) + "|" + (akt.dataset.n || akt.dataset.ent || akt.name || "") : null;
    const formVarden = this.form ? Object.fromEntries([...this.rad.querySelectorAll(".ovform input")].map((i) => [i.name, i.value])) : null;
    this.inne.innerHTML = html; this.html = html;
    if (formVarden) for (const [k, v] of Object.entries(formVarden)) { const i = this.rad.querySelector(`.ovform input[name="${k}"]`); if (i) i.value = v; }
    if (fokus) { const [a, b] = fokus.split("|"); const el = [...this.rad.querySelectorAll("button,input,summary")].find((x) => (x.dataset.act || x.tagName) === a && (x.dataset.n || x.dataset.ent || x.name || "") === b); if (el) el.focus(); }
    this.rad.classList.toggle("varn", viktiga > 0);
    // PRODUKT-17: Koll-fliken på lägesraden säger "2 viktiga" (syns bara med designflaggan, se UI_CSS)
    const km = this.k.shadowRoot.querySelector('.sglr [data-lage="koll"] .mrk'), kt = km && km.querySelector(".mrkt"), ktxt = tr(this.k._hass, viktiga === 1 ? "1 viktig" : "{n} viktiga", { n: viktiga });
    if (km) { km.hidden = !viktiga; if (kt.textContent !== ktxt) kt.textContent = ktxt; km.lastChild.textContent = viktiga; }
    if (this.antal != null && this.antal !== n) this.meddela(tr(this.k._hass, n ? (n === 1 ? "1 sak att se över." : "{n} saker att se över.") : lage === "ok" ? "Allt ser bra ut nu." : lage === "tyst" ? "Ingen givare svarar." : "Inga givare kopplade.", { n }));
    this.antal = n;
    if (this.visa3d) this.markorer();
    if (!n && this.visa3d) this.satt3d(false);
  },
  // "Visa": lås, fönster och portar visas i 3D – aldrig en direkt handling (U7 p2)
  visaPost(x) { const k = this.k; if (k._kort && k._ram_el.getBoundingClientRect().bottom < 80) k._kort.scrollIntoView({ block: "start" }); if (!k._flygTillEnt(x.ent)) k._moreInfo(x.ent); },
  // N13-1: gränsformuläret och rundan laddas först vid tryck (fn/alltOkx.js)
  async x() { return (this.X ||= await import("./alltOkx.js")); },
  async gang(i) { (await this.x()).gang(this, i); },
  // länk från en notis: Koll med raden i fokus (U7 p7)
  async lank(id) {
    const k = this.k, x = (this.poster || []).find((p) => p.ent === id || (p.slack || []).includes(id)); if (!x) return;
    if (k._lagesrad && k._lagesrad.aktiv && k._lage.lage !== "koll" && !(await k._lage.byt("koll"))) return;
    const d = this.rad.querySelector("details.ovlista"), i = this.poster.indexOf(x); if (i > 1 && d) { d.open = true; this.oppen = true; }
    setTimeout(() => { const b = [...this.rad.querySelectorAll('[data-act="post"]')].find((q) => q.dataset.n === x.nyckel); if (b) b.focus(); }, 150);
  },
  // kort besked i statusraden, töms efter 8 s (läsfelet för gränserna står kvar)
  meddela(t) {
    clearTimeout(this.stm); this.statusEl.textContent = t || this.fel || "";
    if (t) this.stm = setTimeout(() => { this.statusEl.textContent = this.fel || ""; }, 8000);
  },
  formHtml() { return this.X.formHtml(this); },
  async klick(e) {
    const b = knapp(e, this.rad); if (!b) return;
    const a = b.dataset.act || "";   // HX-6a: knapp utan data-act (körtidskollen) gav TypeError
    const x = (this.poster || []).find((p) => p.nyckel === b.dataset.n);
    if (a === "post") this.k._moreInfo(b.dataset.ent);
    else if (a === "slack") { if (x && x.slack) this.k._styr.satt(x.slack, false, { namn: x.namn, angra: true }); }   // U7 p8: kvittot säger vad och har Ångra
    else if (a === "visa1") { if (x) this.visaPost(x); }
    else if (a.startsWith("gang")) this.gang(a === "gang" ? 0 : a === "gangS" ? -1 : this.gangI + (a === "gangN" ? 1 : -1));
    else if (a === "3d") this.satt3d(!this.visa3d);
    else if (a === "alltid" || a === "alltid0") { try { await rorAlltid(this.k, b.dataset.e, a === "alltid"); this.meddela(a === "alltid" ? "Ingen varning för lampan – ångra under Detaljer." : "Varnar igen för lampan."); } catch (e) { this.meddela("Bara admin kan ändra det här."); } this.html = null; this.uppdatera(this.h, true); }
    else if (a === "dolda") { this.visaDolda = !this.visaDolda; this.html = null; this.rita(); }
    else if (a === "granser") { await this.x(); this.form = !this.form; this.html = null; this.rita(); if (this.form) { const i = this.rad.querySelector(".ovform input"); if (i) i.focus(); } }
    else if (a === "standard") this.X.standard(this, STANDARD);
    else if (a === "dolj" || a === "visa") await this.spara((v) => { const s = new Set(v.dolda || []); const T = Object.assign({}, v.doldaTill); if (a === "dolj") { const p = this.poster.find((q) => q.nyckel === b.dataset.n); if (p) T[p.nyckel] = this.stampel(p, this.h); } else { s.delete(b.dataset.n); delete T[b.dataset.n]; } v.dolda = [...s]; v.doldaTill = T; }, a === "dolj" ? "Dold på alla skärmar tills den ändras." : "Visas igen.");
  },
  // läs om → ändra → skriv (bara admin; HA nekar annars)
  async spara(andra, klar) {
    try {
      this.g = await this.k._andra(KEY, (v) => { andra(v); }, (v) => Object.assign({}, STANDARD, v)); this.meddela(klar);
    } catch (e) { this.meddela(/unauthor/i.test(String(e && (e.code || e.message))) ? "Bara admin kan ändra det här." : "Kunde inte spara i HA. Försök igen."); }
    this.html = null; this.uppdatera(this.k._hass, true);
  },
  satt3d(pa) {
    this.visa3d = pa; this.k._morkna(pa);
    if (pa) this.markorer(); else this.taBortMarkorer();
    this.html = null; this.rita();
  },
  markorer() {
    const k = this.k; if (!k._scen) return;
    this.taBortMarkorer();
    this.grp = new THREE.Group(); this.grp.name = "allt_ok";
    const anv = new Map();
    for (const p of this.poster) {
      const v = k._entPunkt(p.ent); if (!v) continue;
      const nyckel = v.toArray().map((x) => x.toFixed(1)).join(), n = anv.get(nyckel) || 0; anv.set(nyckel, n + 1);
      const sp = felSprite(); sp.position.copy(v); sp.position.y += 0.6 + n * 1.0; sp.name = "ok_" + p.nyckel;
      this.grp.add(sp);
    }
    k._scen.add(this.grp); k._ritaNu();
  },
  taBortMarkorer() {
    if (!this.grp) return;
    this.grp.traverse((o) => { if (o.material) { o.material.map && o.material.map.dispose(); o.material.dispose(); } });
    this.grp.parent && this.grp.parent.remove(this.grp); this.grp = null;
  },
  stopp() {
    clearInterval(this.t); clearTimeout(this.tm); clearTimeout(this.stm);
    const k = this.k; if (!k) return;
    this.taBortMarkorer(); if (this.visa3d) k._morkna(false);
    k._ovTaBort("alltOk"); k._ritaNu();
  },
};
