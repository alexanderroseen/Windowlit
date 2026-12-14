// Tidsresa (PLAN-3D fas 2): "vad hände?" – dra bakåt i tiden och se huset som det var, med händelser i spår och i en lista.
// Historiken hämtas ur HA (websocket history/history_during_period). Modulen bygger en hass-formad vy för vald tid och ger den
// till kortet via kroken kort._tidFilter – alla lager (lampor, fönster, portar, lås, bilen, Visa:, golvglöd, Är allt OK?, bussen,
// vädret) visar då den tiden utan egen kod. I vyn är styrning spärrad. Solen följer tiden (även framtid och dagar utan historik).
// Sanning: HA:s historik. Härlett: vyn, spåren och listan (byggs om vid varje ändring).
import { kameraForSensor, kamera, lasKameror, TYPNAMN, TYP_ORDNING } from "./kamdata.js";
import { esc, data, namnPa, kl } from "../oversikt.js";
import { solLage } from "./sol.js";
import { t as tr, lang } from "./sprak.js";   // HX-3c: tidsresan på HA-språket
let HS = null; const T = (s, v) => tr(HS, s, v);   // HS = kortets hass (sätts när händelserna räknas och listan/statusen ritas)

const MIN = 60e3, H = 60 * MIN, DYGN = 24 * H;
const DOMANER = new Set(["light", "binary_sensor", "lock", "cover", "person", "weather", "vacuum", "lawn_mower", "media_player", "climate"]);
const SENSOR_DC = new Set(["temperature", "humidity", "carbon_dioxide"]);
const HISTORIK_DYGN = 14;   // HA:s recorder sparar 10–14 dygn här; äldre dagar har ingen historik
const SPAR = [
  { id: "rorelse", namn: "Rörelse", farg: "#8fc0ff" },
  { id: "kam", namn: "Kameror", farg: "#8fd8ff" },     // kamerornas sensorer (Fas 4a): person/fordon/djur/besökare före rörelse
  { id: "oppning", namn: "Dörrar/fönster", farg: "#ffb020" },
  { id: "las", namn: "Lås/portar", farg: "#ff9a8f" },
  { id: "ljus", namn: "Lampor", farg: "#ffd27a" },
  { id: "hemma", namn: "Hemma/borta", farg: "#7ee0a8" },
  { id: "robot", namn: "Robotar", farg: "#d4b0ff" },
  { id: "larm", namn: "Larm", farg: "#ff6b6b" },
  { id: "vader", namn: "Väder", farg: "#9aa3b8" },     // Fas 3c: regn/snö/åska/moln ur väderhistoriken – färg och höjd per sort (inte bara färg), text i listan
  { id: "buss", namn: "Bussar", farg: "#ffffff" },
  { id: "just", namn: "Justeringar", farg: "#9fe0ff" },   // värmejusteringar (Fas 3b, sg_varme.logg) – bara admin
  { id: "nat", namn: "Wi-Fi", farg: "#7fe0d0" },   // nätlagret (fn/nat.js, PLAN-WIFI v2): noder som slutar svara, länkens klass, enheter som byter nod – bara admin med lagret på
];
// väderspåret: sort -> färg, höjd i spåret (snö/åska hel, regn 2/3, moln en tunn list) och text. Moln syns bara i spåret, inte i listan.
const VADERSORT = { rainy: "regn", pouring: "regn", "lightning-rainy": "aska", lightning: "aska", hail: "regn", snowy: "sno", "snowy-rainy": "sno", cloudy: "moln", fog: "moln" };
const VADERSTIL = { sno: { farg: "#ffffff", y: 1, h: 10, text: "Snöfall" }, aska: { farg: "#ffd84d", y: 1, h: 10, text: "Åska" }, regn: { farg: "#6fb3ff", y: 4, h: 7, text: "Regn" }, moln: { farg: "#9aa3b8", y: 8, h: 3, text: "Mulet", tyst: true } };
const RORELSE = new Set(["motion", "occupancy", "presence"]), OPPNING = new Set(["door", "window", "opening", "garage_door"]);
const LARM = { smoke: "Rök", moisture: "Läckage", gas: "Gas", carbon_monoxide: "Kolmonoxid" };
const IKON = '<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M13 3a9 9 0 0 0-9 9H1l3.9 3.9L9 12H6a7 7 0 1 1 2.05 4.95l-1.42 1.42A9 9 0 1 0 13 3m-1 5v5l4.25 2.52.77-1.28-3.52-2.09V8z"/></svg>';

const iso = (ms) => new Date(ms).toISOString();
const loc = () => (lang(HS) === "sv" ? "sv-SE" : (HS && HS.locale && HS.locale.language) || HS && HS.language || "en-GB");   // HX-3c-F2: HA:s språk/region
const dagNamn = (ms) => new Date(ms).toLocaleDateString(loc(), { weekday: "short", day: "numeric", month: "short" }).replace(/\.$/, "");
const sammaDag = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
const tidText = (ms, nu = Date.now()) => (sammaDag(ms, nu) ? kl(ms) : `${dagNamn(ms)} ${kl(ms)}`);
const langd = (ms) => { const m = Math.round(ms / MIN); return m < 60 ? `${m} min` : m < 48 * 60 ? `${Math.floor(m / 60)} h${m % 60 ? " " + (m % 60) + " min" : ""}` : T("{n} dygn", { n: Math.round(m / 1440) }); };
const sedanText = (ms) => { const m = Math.round(ms / MIN); return m < 60 ? T("{n} min sedan", { n: m }) : m < 48 * 60 ? T("{n} h sedan", { n: Math.round(m / 60) }) : T("{n} dygn sedan", { n: Math.round(m / 1440) }); };
const domän = (id) => id.slice(0, id.indexOf("."));
// sista posten med t <= tid (−1 = före första)
function sok(arr, t) { let lo = 0, hi = arr.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (arr[m].t <= t) { r = m; lo = m + 1; } else hi = m - 1; } return r; }
// HA:s komprimerade svar: { s, a?, lc?, lu } (sekunder) → { t (ms, senast ändrad), u (ms, senast uppdaterad), s, a }
const post = (x) => ({ t: (x.lc != null ? x.lc : x.lu) * 1000, u: x.lu * 1000, s: x.s, a: x.a });
// attribut (lampornas färg, bussens avgångar) ändras utan att tillståndet ändras: sök på senast uppdaterad
const postU = (x) => ({ t: x.lu * 1000, u: x.lu * 1000, s: x.s, a: x.a });

// gemensam hämtning (återanvänds av fn/monster.js, GENOMGANG #5): HA:s komprimerade svar { id: [{ s, a?, lc?, lu }] }
export const hamtaHistorik = (live, entity_ids, fran, till, attr) => live.callWS({ type: "history/history_during_period", start_time: iso(fran), end_time: iso(till), entity_ids,
  minimal_response: !attr, no_attributes: !attr, significant_changes_only: false });
export { post, HISTORIK_DYGN };

export default {
  start(ctx) {
    const k = this.k = ctx.kort;
    this.lage = "24h"; this.t = null; this.fart = 60; this.solTid0 = k._solTid;
    this.hist = null; this.attr = new Map(); this.buss = []; this.handelser = []; this.just = [];
    this.lasJusteringar();
    if (!k._kamLage) lasKameror(k).catch((e) => k._fel("kamerornas platser", e));   // kamerornas platser (för att flyga dit från spåret Kameror)
    this.rad = k._ovRad("tid"); this.rad.classList.add("tidrad");
    this.byggRad();
    this.marke = document.createElement("div"); this.marke.className = "tidmarke"; this.marke.hidden = true;
    this.marke.innerHTML = '<span class="tmt"></span><button type="button" data-act="nu" aria-label="Tillbaka till nu">Nu</button>';
    this.marke.addEventListener("click", (e) => { if (e.target.closest("[data-act=nu]")) this.satt(null); });
    k._ram_el.append(this.marke);
    this.intervall();
    this.hamta();
    this.tm = setInterval(() => this.minut(), MIN);
  },

  // ---------- gränssnittet ----------
  byggRad() {
    const r = this.rad;
    r.innerHTML = IKON + `<span class="ovt tidst"></span>
      <div class="tidstyr">
        <span class="ovk" role="group" aria-label="Hur långt bakåt">
          <button type="button" data-l="24h" aria-pressed="true">24 h</button>
          <button type="button" data-l="7d" aria-pressed="false">7 dygn</button>
          <button type="button" data-l="dag" aria-pressed="false">Välj dag</button>
        </span>
        <input type="date" class="tiddag" aria-label="Dag" hidden>
        <span class="ovk">
          <button type="button" data-act="spela" aria-pressed="false">Spela</button>
          <select class="tidfart" aria-label="Uppspelningsfart"><option value="60" aria-label="60 gånger snabbare, 1 timme på 1 minut">×60 (1 h på 1 min)</option><option value="600" aria-label="600 gånger snabbare, 10 timmar på 1 minut">×600 (10 h på 1 min)</option></select>
          <button type="button" data-act="nu" hidden>Tillbaka till nu</button>
        </span>
        <div class="tidsp"><input type="range" class="tidreg" min="0" max="1440" step="1" value="1440" aria-label="Tid"></div>
        <div class="tidspar" aria-hidden="true"></div>
        <details class="ovlista tidlista"><summary>Händelser</summary><label class="tidfilt">Visa <select aria-label="Visa händelser från"><option value="">alla spår</option></select></label><ul></ul><button type="button" class="tidfler" data-act="fler" hidden></button></details>
        <p class="ovstatus" role="status" aria-live="polite"></p>
      </div>`;
    this.oppna = this.k._ovVik(r, "Tidsresa", r.querySelector(".tidstyr"));
    this.el = { st: r.querySelector(".tidst"), reg: r.querySelector(".tidreg"), dag: r.querySelector(".tiddag"), spar: r.querySelector(".tidspar"),
      lista: r.querySelector(".tidlista"), ul: r.querySelector(".tidlista ul"), sum: r.querySelector(".tidlista summary"), status: r.querySelector(".ovstatus"),
      spela: r.querySelector("[data-act=spela]"), nu: r.querySelector(".tidstyr [data-act=nu]"), fart: r.querySelector(".tidfart") };
    this.el.filt = r.querySelector(".tidfilt select"); this.el.fler = r.querySelector(".tidfler");
    this.visa = 20; this.filter = "";   // GENOMGANG #2: 20 senaste åt gången, filter per spår
    this.el.filt.addEventListener("change", () => { this.filter = this.el.filt.value; this.visa = 20; this.ritaLista(); });
    const idag = new Date(); this.el.dag.value = this.datumVarde(idag);
    r.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.l) this.valjLage(b.dataset.l);
      else if (b.dataset.act === "nu") this.satt(null);
      else if (b.dataset.act === "spela") this.spela(!this.spelar);
      else if (b.dataset.act === "fler") { const f = this.visa; this.visa += 20; this.ritaLista(); const n = this.el.ul.querySelectorAll("button")[f]; if (n) n.focus(); }
      else if (b.dataset.t) this.hoppa(Number(b.dataset.t), b.dataset.ent, b.dataset.rum, b.dataset.kam);
    });
    this.el.reg.addEventListener("input", () => { this.spela(false); this.franReglage(); });
    this.el.reg.addEventListener("keydown", (e) => {
      if (e.key !== "PageUp" && e.key !== "PageDown") return;
      e.preventDefault(); this.spela(false);
      const v = Number(this.el.reg.value) + (e.key === "PageUp" ? 60 : -60);
      this.el.reg.value = Math.max(0, Math.min(Number(this.el.reg.max), v)); this.franReglage();
    });
    this.el.dag.addEventListener("change", () => { if (this.el.dag.value) { this.t = null; this.intervall(); this.hamta(); this.satt(this.mitt()); } });
    this.el.fart.addEventListener("change", () => { this.fart = Number(this.el.fart.value); });
    this.el.spar.addEventListener("click", (e) => {
      const sv = e.target.closest("svg"); if (!sv) return;
      const b = sv.getBoundingClientRect(); this.spela(false);
      this.satt(this.fran + (this.till - this.fran) * Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)));
    });
  },
  mitt() { return this.lage === "dag" && this.mittT != null ? this.mittT : this.fran + 12 * H; },
  datumVarde(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; },
  meddela(t) { this.el.status.textContent = t; clearTimeout(this.medTm); if (t) this.medTm = setTimeout(() => { this.el.status.textContent = ""; }, 8000); },

  // fran/till för valt läge. 24 h och 7 dygn slutar nu; Välj dag = hela dygnet (även framtid – då bara solen).
  intervall() {
    const nu = Date.now();
    if (this.lage === "dag") {
      const [y, m, d] = (this.el.dag.value || this.datumVarde(new Date())).split("-").map(Number);
      this.fran = new Date(y, m - 1, d).getTime(); this.till = new Date(y, m - 1, d + 1).getTime(); this.mittT = new Date(y, m - 1, d, 12).getTime();   // sommar-/vintertid: dygnet kan vara 23 eller 25 h
    } else if (this.t == null || this.fran == null) { this.till = nu; this.fran = nu - (this.lage === "7d" ? 7 : 1) * DYGN; }   // står man bakåt glider inte fönstret (reglaget och spåren ligger still)
    const max = Math.round((this.till - this.fran) / MIN);
    this.el.reg.max = max; this.el.reg.step = 1;
    this.el.reg.value = this.t == null ? (this.lage === "dag" ? Math.round(Math.min(max, Math.max(0, (nu - this.fran) / MIN))) : max) : Math.round((this.t - this.fran) / MIN);
  },
  valjLage(l) {
    this.spela(false);
    this.lage = l;
    for (const b of this.rad.querySelectorAll("[data-l]")) b.setAttribute("aria-pressed", String(b.dataset.l === l));
    this.el.dag.hidden = l !== "dag";
    if (l !== "dag" && this.t != null && this.t < Date.now() - (l === "7d" ? 7 : 1) * DYGN) this.t = null;
    const t0 = this.t; this.t = null; this.fran = null; this.intervall(); this.t = t0; this.intervall();
    this.hamta();
    if (l === "dag") { this.el.dag.focus(); this.satt(sammaDag(this.fran, Date.now()) ? Math.min(Date.now() - MIN, this.mitt()) : this.mitt()); }
    else this.satt(this.t);
  },
  franReglage() {
    const t = this.fran + Number(this.el.reg.value) * MIN;
    if (this.lage !== "dag" && Number(this.el.reg.value) >= Number(this.el.reg.max)) this.satt(null);
    else this.satt(t);
  },

  // ---------- historiken ----------
  entiteter(live) {
    const k = this.k, S = live.states, ut = new Set();
    for (const id of Object.keys(S)) {
      const d = domän(id);
      if (DOMANER.has(d) || (d === "sensor" && SENSOR_DC.has(S[id].attributes.device_class))) ut.add(id);
    }
    const gå = (v) => { if (typeof v === "string") { if (S[v]) ut.add(v); } else if (v && typeof v === "object") for (const [x, y] of Object.entries(v)) { if (S[x]) ut.add(x); gå(y); } };
    gå(k._data.entiteter);
    ut.delete(this.bussId());
    return [...ut];
  },
  bussId() { const o = data(this.k).buss; return this.k._config.buss || (o && o.sensor) || null; },
  async hamta() {
    const k = this.k, live = k._hassLive || k._hass;
    if (!live || !live.callWS) { const nr0 = this.nr; clearTimeout(this.vantTm); this.vantTm = setTimeout(() => { if (this.nr === nr0) this.hamta(); }, 1000); return; }
    const nu = Date.now(), fran = this.fran, till = Math.min(this.till, nu), nr = (this.nr || 0) + 1; this.nr = nr;
    this.hist = null; this.attr = new Map(); this.buss = []; this.handelser = []; this.histFran = fran; this.histTill = till;
    this.foljer = this.lage !== "dag";
    this.felText = "";
    const upptagen = (v) => { for (const e of [this.el.spar, this.el.lista]) if (v) e.setAttribute("aria-busy", "true"); else e.removeAttribute("aria-busy"); };
    if (fran >= till || fran < nu - HISTORIK_DYGN * DYGN) { upptagen(false); this.hist = new Map(); this.utan = true; this.ritaAllt(); this.satt(this.t); return; }
    this.utan = false;
    upptagen(true);
    this.meddela(this.lage === "7d" ? "Hämtar 7 dygn historik … (några sekunder)" : "Hämtar historiken …");
    const ids = this.entiteter(live), bussId = this.bussId(), ljus = ids.filter((i) => domän(i) === "light" || domän(i) === "weather");   // väder med attribut: temperatur och vind vid vald tid (Fas 3c)
    const fraga = (entity_ids, attr) => hamtaHistorik(live, entity_ids, fran, till, attr);
    try {
      const sju = this.lage === "7d";   // 7 dygn: inga attribut (lamporna och bussen skulle bli flera MB)
      // Wi-Fi-nätet (bara med nätlagret på): Deco-noderna med attribut (~100 poster/dygn), placerade klienter bara inom ett dygn (~60 kB/dygn var)
      const natE = k._natLager && k._natLager.tidEntiteter ? k._natLager.tidEntiteter(live) : null, natIds = natE ? natE.noder.concat(sju ? [] : natE.klienter) : [];
      const [bas, la, bu, na] = await Promise.all([fraga(ids, false), sju || !ljus.length ? null : fraga(ljus, true).catch(() => null),
        !sju && bussId && live.states[bussId] ? fraga([bussId], true).catch(() => null) : null, natIds.length ? fraga(natIds, true).catch(() => null) : null]);
      if (nr !== this.nr) return;   // ett nyare val hann före
      const h = new Map();
      const start = (arr) => { const l = arr.map(post); if (l[0].u <= fran + 1000) l[0].start = true; return l; };   // startposten = läget vid fönstrets början (inte en ändring)
      for (const [id, arr] of Object.entries(bas || {})) if (arr && arr.length) h.set(id, start(arr));
      for (const [id, arr] of Object.entries(na || {})) if (arr && arr.length) { h.set(id, start(arr)); this.attr.set(id, arr.map(postU)); }
      this.hist = h; this.ver = (this.ver || 0) + 1;
      for (const [id, arr] of Object.entries(la || {})) if (arr && arr.length) this.attr.set(id, arr.map(postU));
      this.buss = ((bu && bu[bussId]) || []).map(postU);
      this.utan = !h.size;
      this.raknaHandelser();
      this.meddela(this.utan ? "Ingen historik för den tiden – bara solen och skuggorna följer med." : `Historiken hämtad – ${this.handelser.filter((e) => e.spar !== "buss" && !e.tyst).length} händelser.`);
    } catch (e) {
      if (nr !== this.nr) return;
      console.warn("sg-hus-3d: Tidsresa – historiken", e);
      this.hist = new Map(); this.utan = true;
      this.felText = "Kunde inte hämta historiken ur HA – solen och skuggorna går ändå.";
      this.meddela("");
    } finally { if (nr === this.nr) upptagen(false); }
    this.raknaHandelser(); this.ritaAllt(); this.satt(this.t);
  },
  // nya ändringar medan funktionen är på läggs till (ingen ny hämtning när man står på Nu)
  folj(live) {
    if (!this.foljer || !this.hist || !live || live.states === this.foljRef) return;
    this.foljRef = live.states;
    const S = live.states; let ny = false;
    for (const [id, arr] of this.hist) {
      const s = S[id]; if (!s) continue;
      const t = Date.parse(s.last_changed), sist = arr[arr.length - 1];
      if (t > sist.t || (t === sist.t && s.state !== sist.s)) { arr.push({ t, u: Date.parse(s.last_updated), s: s.state }); ny = true; this.ver++; }
    }
    for (const [id, arr] of this.attr) {
      const s = S[id]; if (!s) continue;
      const u = Date.parse(s.last_updated); if (u > arr[arr.length - 1].u) arr.push({ t: u, u, s: s.state, a: s.attributes });
    }
    const b = this.bussId(), bs = b && S[b];
    if (bs) { const u = Date.parse(bs.last_updated), sist = this.buss[this.buss.length - 1]; if (!sist || u > sist.u) this.buss.push({ t: u, u, s: bs.state, a: bs.attributes }); }
    if (ny) this.andrat = true;
  },

  // ---------- vyn för en tid ----------
  attrVid(id, t) { const a = this.attr.get(id); if (!a) return null; const i = sok(a, t); return i >= 0 ? a[i].a : a[0].a; },
  // ersättningarna för tiden t (cachas per tid och historikversion; en push från HA bygger bara om den yttre vyn)
  over(live, t) {
    const nyckel = t + "|" + this.ver;
    if (this.overNyckel === nyckel) return this.overCache;
    const ut = {};
    for (const [id, arr] of this.hist) {
      const ls = live.states[id]; if (!ls) continue;
      const i = sok(arr, t); if (i < 0) continue;   // fanns inte ännu (skapades senare) – visas som nu
      const e = arr[i], a = this.attrVid(id, t);
      let attr = ls.attributes;
      if (a) attr = Object.assign({}, ls.attributes, a);
      else if (domän(id) === "weather") { attr = Object.assign({}, ls.attributes); for (const x of ["temperature", "wind_speed", "wind_gust_speed", "wind_bearing", "cloud_coverage", "humidity"]) delete attr[x]; }   // 7 dygn: inte dagens temperatur ihop med gammalt väder
      else if (domän(id) === "light" && e.s === "on" && ls.state !== "on") {   // 7 dygn: färgen saknas – neutral glöd i stället för nuvarande (släckta) värden
        attr = Object.assign({}, ls.attributes, { brightness: 200 });
        for (const x of ["rgb_color", "hs_color", "xy_color", "color_temp_kelvin", "color_temp"]) delete attr[x];
      }
      // startposten har fönstrets början som tid: har inget ändrats sedan dess gäller den riktiga ändringstiden
      const lc = e.start && i === arr.length - 1 && ls.state === e.s ? ls.last_changed : iso(e.t);
      ut[id] = { entity_id: id, state: e.s, attributes: attr, last_changed: lc, last_updated: iso(Math.max(e.t, e.u || 0)), context: ls.context };
    }
    const b = this.bussId();
    if (b && live.states[b] && this.buss.length) {
      const i = sok(this.buss, t);
      if (i >= 0) { const e = this.buss[i]; ut[b] = Object.assign({}, live.states[b], { state: e.s, attributes: e.a || live.states[b].attributes, last_changed: iso(e.t), last_updated: iso(e.u) }); }
    }
    this.overNyckel = nyckel; this.overCache = ut;
    return ut;
  },
  vy(live, t) {
    const nyckel = t + "|" + this.ver;
    if (this.vyCache && this.vyCache.live === live && this.vyCache.nyckel === nyckel) return this.vyCache.v;
    const v = Object.create(live);
    v.states = Object.assign({}, live.states, this.over(live, t)); v.tidsresa = t;
    // NP-13r: vyn är skrivskyddad. Varje väg till en tjänst nekas (callService, callWS, anslutningen); läsning med svar (return_response) får gå.
    const nekad = () => { this.sparr(); return Promise.reject(new Error("Tidsresa: styrning är av")); };
    const skriver = (m) => !!m && ((m.type === "call_service" && !m.return_response) || ["execute_script", "fire_event", "conversation/process", "assist_pipeline/run"].includes(m.type));
    v.callService = nekad;
    if (live.callWS) v.callWS = (m) => (skriver(m) ? nekad() : live.callWS(m));
    if (live.connection) v.connection = new Proxy(live.connection, { get: (c, n) => {
      const x = c[n]; if (typeof x !== "function") return x;
      if (n === "sendMessage") return (m, ...r) => { if (skriver(m)) { this.sparr(); throw new Error("Tidsresa: styrning är av"); } return c.sendMessage(m, ...r); };
      if (n === "sendMessagePromise") return (m, ...r) => (skriver(m) ? nekad() : c.sendMessagePromise(m, ...r));
      return x.bind(c);
    } });
    v.callApi = () => Promise.reject(new Error("Tidsresa: styrning är av"));
    this.vyCache = { live, nyckel, v };
    return v;
  },
  sparr() {
    const k = this.k;
    k._meddelande(T("Du tittar på {t} – tryck Nu för att styra.", { t: tidText(this.t) }));
    clearTimeout(this.spTm); this.spTm = setTimeout(() => k._meddelande(""), 3000);
  },

  // väljer tid (null = nu). Historik bara bakåt och inom det hämtade; annars flyttas bara solen och huset visas som nu.
  satt(t) {
    const k = this.k, nu = Date.now();
    if (t != null && this.lage !== "dag" && t >= nu - 30e3) t = null;
    this.t = t;
    const hist = !!(t != null && t < nu && this.hist && this.hist.size && t >= this.histFran);
    const typ = t == null ? "nu" : hist ? "historik" : t > nu ? "framtid" : "utan", byte = (typ === "historik") !== (this.typ === "historik");
    this.typ = typ;
    k._tidT = hist ? t : null;
    k._tidFilter = hist ? (live) => { this.folj(live); return this.vy(live, t); } : null;
    if (byte) k._tidOmrita();   // in i/ut ur historiken direkt (styrningen spärras utan glipa, även i en dold flik)
    if (this.ritaTm) return;   // högst en omritning per bildruta (reglaget skickar många ändringar)
    this.ritaTm = requestAnimationFrame(() => { this.ritaTm = 0; this.sol(this.t); k._tidOmrita(); this.ritaStatus(); });
  },
  sol(t) {
    const k = this.k, sm = k._fn && k._fn.aktiva.get("sol");
    k._solTid = t != null ? t : this.solTid0;
    if (sm && sm.tick && sm.g) { if (this.egenSol) { this.egenSol = false; } sm.tick(); return; }
    const g = data(k).geo;
    if (k._solTid == null || !g) { if (this.egenSol) { this.egenSol = false; k._solExt = null; k._solVerklig = false; k._tillamp(); } return; }
    k._solExt = solLage(k._arstidDatum ? k._arstidDatum(k._solTid) : new Date(k._solTid), g.lat, g.lon); k._solVerklig = true; this.egenSol = true; k._tillamp();
  },
  hoppa(t, ent, rum, kam) {
    this.spela(false);
    if (this.lage !== "dag" && t < this.fran) this.valjLage("7d");
    this.satt(t);
    const k = this.k, c = kam && kamera(k, kam);
    if (c && k._flygTill) return k._flygTill(c.mal[0], c.mal[1], 18);   // kameran: flyg till det den ser
    const p = ent ? k._entPunkt(ent) : rum ? k._rumMitt(rum) : null;
    if (p && k._flygTill) k._flygTill(p.x, p.z, 22);
  },
  spela(pa) {
    clearInterval(this.st); this.st = 0;
    this.spelar = !!pa;
    this.el.spela.setAttribute("aria-pressed", String(this.spelar));   // fast text "Spela" + nedtryckt = spelar (en signal, inte två)
    if (!pa) return;
    let t = this.t != null ? this.t : this.fran, senast = performance.now();
    if (t >= this.till - MIN) t = this.fran;
    this.satt(t);
    this.st = setInterval(() => {
      const n = performance.now(); t += (n - senast) * this.fart; senast = n;
      if (t >= Math.min(this.till, this.lage === "dag" ? this.till : Date.now())) { this.spela(false); this.satt(this.lage === "dag" ? this.till - MIN : null); return; }
      this.satt(t);
    }, 100);
  },
  minut() {
    if (this.lage !== "dag") { this.klipp(); this.intervall(); if (this.andrat) { this.andrat = false; this.raknaHandelser(); } this.ritaAllt(); }
    else this.satt(this.t);   // "framtid" kan ha blivit passerad tid
  },
  // en skärm som står på länge: poster före fönstret tas bort (den sista före fönstret behålls – den ger läget vid början)
  klipp() {
    if (!this.foljer || !this.hist || this.t != null) return;
    const grans = Date.now() - (this.lage === "7d" ? 7 : 1) * DYGN;
    const kort = (arr) => { const i = sok(arr, grans); return i > 0 ? arr.slice(i) : arr; };
    for (const [id, arr] of this.hist) this.hist.set(id, kort(arr));
    for (const [id, arr] of this.attr) this.attr.set(id, kort(arr));
    this.buss = kort(this.buss);
    this.histFran = Math.max(this.histFran, grans); this.ver++;
  },
  uppdatera() { this.folj(this.k._hassLive); },

  // ---------- händelser ----------
  raknaHandelser() {
    HS = this.k._hass;
    const k = this.k, live = k._hassLive || k._hass, ut = [];
    if (!this.hist || !live) { this.handelser = ut; return; }
    const admin = k.arAdmin(), S = live.states, slut = this.foljer ? Date.now() : this.histTill;
    const personEj = new Set([...(data(k).personer_ej || []), ...(k._config.personer_ej || [])]);   // samma regel som Hemma/borta
    const rumNamn = (id) => { const r = k._entRum(id), x = r && (k._rum || []).find((q) => q.id === r); return x ? x.namn.replace(/\s*\(.*\)\s*/, "").trim() : null; };
    // perioder då en entitet är "aktiv" (öppen, olåst, städar …)
    const perioder = (arr, aktiv) => { const p = []; let cur = null; for (const e of arr) { const a = aktiv(e.s); if (a && !cur) cur = { t: Math.max(e.t, this.histFran), slut: null }; else if (!a && cur) { cur.slut = e.t; p.push(cur); cur = null; } } if (cur) p.push(cur); return p.filter((x) => (x.slut || slut) > this.histFran); };
    const kamP = new Map();   // kamera -> [{typ, t, slut}]
    const vaderId = (k._config.vader && S[k._config.vader]) ? k._config.vader : data(k).vader && S[data(k).vader] ? data(k).vader : Object.keys(S).find((e) => e.startsWith("weather."));
    for (const [id, arr] of this.hist) {
      if (domän(id) === "weather") {
        if (id !== vaderId) continue;
        for (const sort of Object.keys(VADERSTIL)) {
          const st = VADERSTIL[sort], l = [];
          for (const p of perioder(arr, (v) => VADERSORT[v] === sort)) { const f = l[l.length - 1]; if (f && f.slut && p.t - f.slut < 30 * MIN) f.slut = p.slut; else l.push(p); }   // korta uppehåll slås ihop
          for (const p of l) ut.push({ t: p.t, slut: p.slut, spar: "vader", text: T(st.text), slutText: "upphörde", farg: st.farg, y: st.y, h: st.h, tyst: st.tyst });
        }
        continue;
      }
      const d = domän(id), s = S[id], dc = s && s.attributes.device_class, n = s ? namnPa(live, id) : id, ks = kameraForSensor(id);
      if (ks) { const l = kamP.get(ks.kam.id) || []; for (const p of perioder(arr, (v) => v === "on")) l.push({ typ: ks.typ, ent: id, t: p.t, slut: p.slut }); kamP.set(ks.kam.id, l); }
      else if (d === "binary_sensor" && RORELSE.has(dc)) {
        const rum = rumNamn(id) || n; let sist = -Infinity;
        for (const p of perioder(arr, (v) => v === "on")) { if (p.t - sist < 10 * MIN) { sist = p.slut || slut; continue; } sist = p.slut || slut; ut.push({ t: p.t, spar: "rorelse", text: T("Rörelse: {a}", { a: rum }), ent: id }); }
      } else if (d === "binary_sensor" && OPPNING.has(dc)) {
        for (const p of perioder(arr, (v) => v === "on")) ut.push({ t: p.t, slut: p.slut, spar: "oppning", text: T("{a} öppen", { a: n }), ent: id, slutText: "stängdes" });
      } else if (d === "binary_sensor" && LARM[dc]) {
        for (const p of perioder(arr, (v) => v === "on")) ut.push({ t: p.t, slut: p.slut, spar: "larm", text: `${T(LARM[dc])}: ${n}`, ent: id, slutText: "slutade" });
      } else if (d === "lock") {
        for (const p of perioder(arr, (v) => v === "unlocked" || v === "open" || v === "jammed")) ut.push({ t: p.t, slut: p.slut, spar: "las", text: T("{a} olåst", { a: n }), ent: id, slutText: "låstes" });
      } else if (d === "cover") {
        for (const p of perioder(arr, (v) => v === "open" || v === "opening")) ut.push({ t: p.t, slut: p.slut, spar: "las", text: T("{a} öppen", { a: n }), ent: id, slutText: "stängdes" });
      } else if (d === "vacuum" || d === "lawn_mower") {
        for (const p of perioder(arr, (v) => v === "cleaning" || v === "mowing")) ut.push({ t: p.t, slut: p.slut, spar: "robot", text: T(d === "vacuum" ? "{a} städade" : "{a} klippte", { a: n }), ent: id, slutText: "klar" });
      } else if (d === "person" && !personEj.has(id)) {
        let forra = null;
        for (const e of arr) {
          if (["unknown", "unavailable"].includes(e.s)) continue;
          const hem = e.s === "home";
          if (forra != null && hem !== forra && e.t >= this.histFran) ut.push({ t: e.t, spar: "hemma", text: hem ? `${n} kom hem` : `${n} åkte${admin && e.s !== "not_home" ? ` (${e.s})` : ""}` });
          forra = hem;
        }
      }
    }
    // lampor per rumsgrupp: tänt i rummet (någon lampa på) → släckt
    for (const g of k._data.rumgrupper || []) {
      const ll = g.ljus.filter((x) => this.hist.has(x)); if (!ll.length) continue;
      const alla = []; for (const x of ll) for (const e of this.hist.get(x)) alla.push([e.t, x, e.s]);
      alla.sort((a, b) => a[0] - b[0]);
      const pa = new Map(), tl = [];
      for (const [t, x, v] of alla) { const fore = [...pa.values()].some(Boolean); pa.set(x, v === "on"); const efter = [...pa.values()].some(Boolean); if (fore !== efter) tl.push({ t, s: efter ? "on" : "off" }); }
      for (const p of perioder(tl, (v) => v === "on")) ut.push({ t: p.t, slut: p.slut, spar: "ljus", text: T("Tänt: {a}", { a: g.namn }), rum: g.rum[0], slutText: "släckt" });
    }
    // bussar: avgångar (förväntad tid) som har gått
    const sett = new Map();
    for (const e of this.buss) {
      const a = e.a || {}; if (!a.expected_time && !a.scheduled_time) continue;
      sett.set(a.scheduled_time || a.expected_time, { t: Date.parse(a.expected_time || a.scheduled_time), linje: a.line, mot: a.direction || a.destination, inst: !!a.canceled });
    }
    for (const b of sett.values()) if (b.t >= this.histFran && b.t <= slut) ut.push({ t: b.t, spar: "buss", text: `Buss ${b.linje || ""} mot ${b.mot || ""}${b.inst ? " – inställd" : ""}`.replace(/\s+/g, " ") });
    // kameror: den mest precisa typen; rörelse bara när ingen annan typ fanns kring samma tid; samma typ inom 10 min slås ihop
    for (const [kid, l] of kamP) {
      const c = kamera(k, kid), spec = l.filter((p) => p.typ !== "rorelse");
      const valda = l.filter((p) => p.typ !== "rorelse" || !spec.some((q) => q.t <= (p.slut || slut) + MIN && (q.slut || slut) >= p.t - MIN));
      valda.sort((a, b) => a.t - b.t || TYP_ORDNING.indexOf(a.typ) - TYP_ORDNING.indexOf(b.typ));
      const sist = {};
      for (const p of valda) { if (p.t - (sist[p.typ] || -Infinity) < 10 * MIN) { sist[p.typ] = p.slut || slut; continue; } sist[p.typ] = p.slut || slut; ut.push({ t: p.t, spar: "kam", text: `${c.namn}: ${TYPNAMN[p.typ]}`, ent: p.ent, kam: kid }); }
    }
    if (admin) for (const j of this.just || []) if (j.t >= this.histFran && j.t <= slut) ut.push({ t: j.t, spar: "just", text: `${T("Justering")}: ${j.text}`, rum: j.rum || undefined });
    const nl = k._natLager;
    if (admin && nl && nl.pa && nl.tidHandelser) { try { ut.push(...nl.tidHandelser(this, live, this.histFran, slut)); } catch (e) { console.warn("sg-hus-3d: Tidsresa – Wi-Fi-spåret", e); } }
    ut.sort((a, b) => b.t - a.t);
    this.handelser = ut;
  },
  // värmejusteringarna ur HA (sg_varme.logg); läses vid start och när Värmebalansen sparar
  async lasJusteringar() {
    if (!this.k.arAdmin()) { this.just = []; return; }
    try { const v = await this.k._lasa("sg_varme"); this.just = (v && Array.isArray(v.logg) ? v.logg : []).filter((x) => x && Number.isFinite(x.t) && typeof x.text === "string"); }
    catch (e) { this.just = []; }
    if (this.hist) { this.raknaHandelser(); this.ritaAllt(); }
  },

  // ---------- ritning ----------
  ritaAllt() { this.ritaSpar(); this.ritaLista(); this.ritaStatus(); },
  ritaSpar() {
    const f = this.fran, span = this.till - f, nu = Date.now(), x = (t) => Math.max(0, Math.min(1000, (t - f) / span * 1000));
    const per = new Map(SPAR.map((s) => [s.id, []]));
    for (const e of this.handelser) if ((e.slut || nu) >= f && e.t <= this.till) per.get(e.spar).push(e);
    let html = "";
    for (const s of SPAR) {
      const l = per.get(s.id); if (!l.length) continue;
      const r = l.map((e) => { const a = x(e.t), b = e.slut === undefined ? a + 3 : x(e.slut || nu); return `<rect x="${a.toFixed(1)}" y="${e.y || 1}" width="${Math.max(3, b - a).toFixed(1)}" height="${e.h || 10}" rx="1.5"${e.farg ? ` fill="${e.farg}"` : ""}/>`; }).join("");
      html += `<span>${s.namn}</span><svg viewBox="0 0 1000 12" preserveAspectRatio="none" fill="${s.farg}">${r}<rect class="tidnu" y="0" width="3" height="12" fill="#ffffff" stroke="#11162a" stroke-width="1" visibility="hidden"/></svg>`;
    }
    const mitt = f + span / 2;
    html += `<span></span><div class="tidskala"><span>${tidText(f)}</span><span>${tidText(mitt)}</span><span>${this.lage === "dag" ? tidText(this.till - MIN) : "nu"}</span></div>`;
    this.el.spar.innerHTML = html;
    this.ritaNuStreck();
  },
  // vald tid som ett streck genom alla spår
  ritaNuStreck() {
    const t = this.t, x = t == null ? null : Math.max(0, Math.min(997, (t - this.fran) / (this.till - this.fran) * 1000 - 1.5));
    for (const r of this.el.spar.querySelectorAll(".tidnu")) { r.setAttribute("visibility", x == null ? "hidden" : "visible"); if (x != null) r.setAttribute("x", x.toFixed(1)); }
  },
  ritaLista() {
    HS = this.k._hass;
    const nu = Date.now(), alla = this.handelser.filter((e) => e.spar !== "buss" && !e.tyst && (e.slut || nu) >= this.fran && e.t <= this.till);
    // filtret visar bara spår som har händelser i intervallet (plus det valda)
    const spar = SPAR.filter((s) => s.id === this.filter || alla.some((e) => e.spar === s.id)), fs = spar.map((s) => s.id).join(",");
    if (fs !== this.filtSig) {
      this.filtSig = fs;
      this.el.filt.innerHTML = `<option value="">${T("alla spår")}</option>` + spar.map((s) => `<option value="${s.id}">${esc(s.namn)}</option>`).join("");
      this.el.filt.value = this.filter;
    }
    const l = this.filter ? alla.filter((e) => e.spar === this.filter) : alla, max = this.visa;
    // bygg bara om när innehållet ändrats, och behåll tangentbordsfokus på samma händelse
    const sig = `${this.hist == null}|${this.filter}|${max}|${l.length}|${l.slice(0, max).map((e) => e.t + "-" + (e.slut || "")).join(",")}`;
    if (sig === this.listSig) return;
    this.listSig = sig;
    const f = this.k.shadowRoot.activeElement, fokus = f && this.el.ul.contains(f) ? f.dataset.t + "|" + (f.dataset.ent || f.dataset.rum || "") : null;
    this.el.sum.textContent = this.hist == null ? T("Händelser (hämtar …)") : T("Händelser ({n})", { n: l.length });
    this.el.ul.innerHTML = l.slice(0, max).map((e) => {
      const tid = e.slut === undefined ? tidText(e.t) : `${tidText(e.t)}–${e.slut ? kl(e.slut) : T("nu")} (${langd((e.slut || nu) - e.t)}${e.slut ? "" : T(", pågår")})`;
      const sp = T((SPAR.find((s) => s.id === e.spar) || { namn: "Justering" }).namn);
      return `<li><button type="button" class="ovpost" data-t="${e.t}"${e.ent ? ` data-ent="${esc(e.ent)}"` : ""}${e.rum ? ` data-rum="${esc(e.rum)}"` : ""}${e.kam ? ` data-kam="${esc(e.kam)}"` : ""}>${esc(e.text)}<span class="kat">${tid} · ${sp}</span></button></li>`;
    }).join("") || '<li class="ovs">Inga händelser i det här intervallet.</li>';
    const kvar = l.length - max;
    this.el.fler.hidden = kvar <= 0;
    this.el.fler.textContent = `Visa ${Math.min(20, Math.max(0, kvar))} till (${Math.max(0, kvar)} kvar)`;
    if (fokus) { const b = [...this.el.ul.querySelectorAll("button")].find((x) => x.dataset.t + "|" + (x.dataset.ent || x.dataset.rum || "") === fokus); (b || this.el.lista.querySelector("summary")).focus(); }
  },
  ritaStatus() {
    HS = this.k._hass;
    const nu = Date.now(), t = this.t, el = this.el;
    let txt;
    if (t == null && this.felText) txt = `<b>${T("Tidsresa")}</b> – ${T("nu")} <span class="ovs">· ${this.felText}</span>`;
    else if (t == null) txt = `<b>${T("Tidsresa")}</b> – ${T("nu")} <span class="ovs">· ${T("dra i reglaget eller tryck på en händelse")}</span>`;
    else {
      const nar = `${new Date(t).toLocaleDateString(loc(), { weekday: "long", day: "numeric", month: "long" })} ${kl(t)}`;
      const vad = this.typ === "historik" ? `${sedanText(nu - t)} · ${T("lampor, dörrar och lås som de var")}${this.lage === "7d" ? T(" (lampornas färg ungefärlig)") : ""} · ${T("styrning är av")}`
        : this.typ === "framtid" ? T("framtid: bara solen och skuggorna, huset visas som nu")
        : this.felText ? this.felText : this.hist == null ? T("hämtar historiken …") : T("ingen historik för den tiden: bara solen och skuggorna, huset visas som nu");
      txt = `<b>${T("Tidsresa")}</b> – ${T("visar {a}", { a: nar })} <span class="ovs">${T("(inte nu)")}</span> <span class="ovs">· ${vad}</span>`;
    }
    if (txt !== this.stHtml) { el.st.innerHTML = txt; this.stHtml = txt; }
    this.rad.classList.toggle("bakat", t != null);
    if (t != null) this.oppna(true);
    this.ritaNuStreck();
    el.nu.hidden = t == null;
    this.marke.hidden = t == null;
    if (t != null) this.marke.firstElementChild.textContent = `${T("Tidsresa")} · ${tidText(t, nu)}`;
    const v = t == null ? Number(el.reg.max) : Math.round((t - this.fran) / MIN);
    if (Number(el.reg.value) !== v && document.activeElement !== el.reg && this.k.shadowRoot.activeElement !== el.reg) el.reg.value = v;
    HS = this.k._hass; const lang = (ms) => `${new Date(ms).toLocaleDateString(loc(), { weekday: "long", day: "numeric", month: "long" })} ${kl(ms)}`;
    el.reg.setAttribute("aria-valuetext", t == null ? (this.lage === "dag" ? lang(this.fran + Number(el.reg.value) * MIN) : T("nu")) : lang(t));
  },

  stopp() {
    const k = this.k; if (!k) return;
    clearInterval(this.tm); clearInterval(this.st); clearTimeout(this.vantTm); clearTimeout(this.medTm);
    if (this.spTm) { clearTimeout(this.spTm); k._meddelande(""); }
    if (this.ritaTm) cancelAnimationFrame(this.ritaTm);
    this.nr = (this.nr || 0) + 1;
    k._tidFilter = null; k._tidT = null; k._solTid = this.solTid0;
    if (this.egenSol) { k._solExt = null; k._solVerklig = false; }
    const sm = k._fn && k._fn.aktiva.get("sol"); if (sm && sm.tick && sm.g) sm.tick();
    if (this.marke) this.marke.remove();
    k._ovTaBort("tid");
    k._tidOmrita();   // kortets hass blir riktiga HA igen (även utan scen)
    if (k._scen) k._tillamp();
  },
};
