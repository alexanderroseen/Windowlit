// Tidsresa (PLAN-3D fas 2): "vad hände?" – dra bakåt i tiden och se huset som det var, med händelser i spår och i en lista.
// Historiken hämtas ur HA (websocket history/history_during_period). Modulen bygger en hass-formad vy för vald tid och ger den
// till kortet via kroken kort._tidFilter – alla lager (lampor, fönster, portar, lås, bilen, Visa:, golvglöd, Är allt OK?, bussen,
// vädret) visar då den tiden utan egen kod. I vyn är styrning spärrad. Solen följer tiden (även framtid och dagar utan historik).
// Sanning: HA:s historik. Härlett: vyn, spåren och listan (byggs om vid varje ändring).
import { cameraForSensor, camera, readCameras, TYPE_NAME, TYPE_ORDER } from "./kamdata.js";
import { esc, data, nameOn, kl } from "../oversikt.js";
import { sunMode } from "./sol.js";
import { t as tr, lang } from "./sprak.js";   // HX-3c: tidsresan på HA-språket
let HS = null; const T = (s, v) => tr(HS, s, v);   // HS = kortets hass (sätts när händelserna räknas och listan/statusen ritas)

const MIN = 60e3, H = 60 * MIN, FULL_DAY = 24 * H;
const DOMAINS = new Set(["light", "binary_sensor", "lock", "cover", "person", "weather", "vacuum", "lawn_mower", "media_player", "climate"]);
const SENSOR_DC = new Set(["temperature", "humidity", "carbon_dioxide"]);
const HISTORY_LOG_FULL_DAY = 14;   // HA:s recorder sparar 10–14 dygn här; äldre dagar har ingen historik
const SAVER = [
  { id: "motion", nameLabel: "Rörelse", colour: "#8fc0ff" },
  { id: "cctv", nameLabel: "Kameror", colour: "#8fd8ff" },     // kamerornas sensorer (Fas 4a): person/fordon/djur/besökare före rörelse
  { id: "opening", nameLabel: "Dörrar/fönster", colour: "#ffb020" },
  { id: "read", nameLabel: "Lås/portar", colour: "#ff9a8f" },
  { id: "light", nameLabel: "Lampor", colour: "#ffd27a" },
  { id: "atHome", nameLabel: "Hemma/borta", colour: "#7ee0a8" },
  { id: "robot", nameLabel: "Robotar", colour: "#d4b0ff" },
  { id: "alarm", nameLabel: "Larm", colour: "#ff6b6b" },
  { id: "weather", nameLabel: "Väder", colour: "#9aa3b8" },     // Fas 3c: regn/snö/åska/moln ur väderhistoriken – färg och höjd per sort (inte bara färg), text i listan
  { id: "bus", nameLabel: "Bussar", colour: "#ffffff" },
  { id: "just", nameLabel: "Justeringar", colour: "#9fe0ff" },   // värmejusteringar (Fas 3b, sg_varme.logg) – bara admin
  { id: "network", nameLabel: "Wi-Fi", colour: "#7fe0d0" },   // nätlagret (fn/nat.js, PLAN-WIFI v2): noder som slutar svara, länkens klass, enheter som byter nod – bara admin med lagret på
];
// väderspåret: sort -> färg, höjd i spåret (snö/åska hel, regn 2/3, moln en tunn list) och text. Moln syns bara i spåret, inte i listan.
const WEATHER_KIND = { rainy: "rain", pouring: "rain", "lightning-rainy": "ash", lightning: "ash", hail: "rain", snowy: "snow", "snowy-rainy": "snow", cloudy: "cloud", fog: "cloud" };
const WEATHER_STYLE = { snow: { colour: "#ffffff", y: 1, h: 10, text: "Snöfall" }, ash: { colour: "#ffd84d", y: 1, h: 10, text: "Åska" }, rain: { colour: "#6fb3ff", y: 4, h: 7, text: "Regn" }, cloud: { colour: "#9aa3b8", y: 8, h: 3, text: "Mulet", silent: true } };
const MOTION = new Set(["motion", "occupancy", "presence"]), OPENING = new Set(["door", "window", "opening", "garage_door"]);
const ALARM = { smoke: "Rök", moisture: "Läckage", gas: "Gas", carbon_monoxide: "Kolmonoxid" };
const ICON = '<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M13 3a9 9 0 0 0-9 9H1l3.9 3.9L9 12H6a7 7 0 1 1 2.05 4.95l-1.42 1.42A9 9 0 1 0 13 3m-1 5v5l4.25 2.52.77-1.28-3.52-2.09V8z"/></svg>';

const iso = (ms) => new Date(ms).toISOString();
const loc = () => { const h = HS?.locale?.language || HS?.language; return lang(HS) === "sv" ? "sv-SE" : !h || /^sv/i.test(h) ? "en-GB" : h; };   // HX-3c-F2: HA:s språk/region (eget språkval går före)
const dayName = (ms) => new Date(ms).toLocaleDateString(loc(), { weekday: "short", day: "numeric", month: "short" }).replace(/\.$/, "");
const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
const timeText = (ms, now = Date.now()) => (sameDay(ms, now) ? kl(ms) : `${dayName(ms)} ${kl(ms)}`);
const lengthM = (ms) => { const m = Math.round(ms / MIN); return m < 60 ? `${m} min` : m < 48 * 60 ? `${Math.floor(m / 60)} h${m % 60 ? " " + (m % 60) + " min" : ""}` : T("{n} dygn", { n: Math.round(m / 1440) }); };
const sinceText = (ms) => { const m = Math.round(ms / MIN); return m < 60 ? T("{n} min sedan", { n: m }) : m < 48 * 60 ? T("{n} h sedan", { n: Math.round(m / 60) }) : T("{n} dygn sedan", { n: Math.round(m / 1440) }); };
const haDomain = (id) => id.slice(0, id.indexOf("."));
// sista posten med t <= tid (−1 = före första)
function search(arr, t) { let lo = 0, hi = arr.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (arr[m].t <= t) { r = m; lo = m + 1; } else hi = m - 1; } return r; }
// HA:s komprimerade svar: { s, a?, lc?, lu } (sekunder) → { t (ms, senast ändrad), u (ms, senast uppdaterad), s, a }
const entry = (x) => ({ t: (x.lc != null ? x.lc : x.lu) * 1000, u: x.lu * 1000, s: x.s, a: x.a });
// attribut (lampornas färg, bussens avgångar) ändras utan att tillståndet ändras: sök på senast uppdaterad
const entryU = (x) => ({ t: x.lu * 1000, u: x.lu * 1000, s: x.s, a: x.a });

// gemensam hämtning (återanvänds av fn/monster.js, GENOMGANG #5): HA:s komprimerade svar { id: [{ s, a?, lc?, lu }] }
export const retrieveHistoryLog = (live, entity_ids, from, to, attr) => live.callWS({ type: "history/history_during_period", start_time: iso(from), end_time: iso(to), entity_ids,
  minimal_response: !attr, no_attributes: !attr, significant_changes_only: false });
export { entry, HISTORY_LOG_FULL_DAY };

export default {
  start(ctx) {
    const k = this.k = ctx.card;
    this.modeKey = "24h"; this.t = null; this.speed = 60; this.sunTime0 = k._sunTime;
    this.hist = null; this.attr = new Map(); this.bus = []; this.events = []; this.just = [];
    this.readAdjustments();
    if (!k._cctvMode) readCameras(k).catch((e) => k._error("kamerornas platser", e));   // kamerornas platser (för att flyga dit från spåret Kameror)
    this.rad = k._ovRow("time"); this.rad.classList.add("tidrad");
    this.buildRow();
    this.marker = document.createElement("div"); this.marker.className = "tidmarke"; this.marker.hidden = true;
    this.marker.innerHTML = '<span class="tmt"></span><button type="button" data-act="now" aria-label="Tillbaka till nu">Nu</button>';
    this.marker.addEventListener("click", (e) => { if (e.target.closest("[data-act=now]")) this.assign(null); });
    k._frame_el.append(this.marker);
    this.interval();
    this.retrieve();
    this.tm = setInterval(() => this.minut(), MIN);
  },

  // ---------- gränssnittet ----------
  buildRow() {
    const r = this.rad;
    r.innerHTML = ICON + `<span class="ovt tidst"></span>
      <div class="tidstyr">
        <span class="ovk" role="group" aria-label="Hur långt bakåt">
          <button type="button" data-l="24h" aria-pressed="true">24 h</button>
          <button type="button" data-l="7d" aria-pressed="false">7 dygn</button>
          <button type="button" data-l="day" aria-pressed="false">Välj dag</button>
        </span>
        <input type="date" class="tiddag" aria-label="Dag" hidden>
        <span class="ovk">
          <button type="button" data-act="play" aria-pressed="false">Spela</button>
          <select class="tidfart" aria-label="Uppspelningsfart"><option value="60" aria-label="60 gånger snabbare, 1 timme på 1 minut">×60 (1 h på 1 min)</option><option value="600" aria-label="600 gånger snabbare, 10 timmar på 1 minut">×600 (10 h på 1 min)</option></select>
          <button type="button" data-act="now" hidden>Tillbaka till nu</button>
        </span>
        <div class="tidsp"><input type="range" class="tidreg" min="0" max="1440" step="1" value="1440" aria-label="Tid"></div>
        <div class="tidspar" aria-hidden="true"></div>
        <details class="ovlista tidlista"><summary>Händelser</summary><label class="tidfilt">Visa <select aria-label="Visa händelser från"><option value="">alla spår</option></select></label><ul></ul><button type="button" class="tidfler" data-act="multi" hidden></button></details>
        <p class="ovstatus" role="status" aria-live="polite"></p>
      </div>`;
    this.openUp = this.k._ovFold(r, "Tidsresa", r.querySelector(".tidstyr"));
    this.el = { st: r.querySelector(".tidst"), reg: r.querySelector(".tidreg"), day: r.querySelector(".tiddag"), saver: r.querySelector(".tidspar"),
      itemList: r.querySelector(".tidlista"), ul: r.querySelector(".tidlista ul"), sum: r.querySelector(".tidlista summary"), status: r.querySelector(".ovstatus"),
      play: r.querySelector("[data-act=play]"), now: r.querySelector(".tidstyr [data-act=now]"), speed: r.querySelector(".tidfart") };
    this.el.blanket = r.querySelector(".tidfilt select"); this.el.multi = r.querySelector(".tidfler");
    this.show = 20; this.filter = "";   // GENOMGANG #2: 20 senaste åt gången, filter per spår
    this.el.blanket.addEventListener("change", () => { this.filter = this.el.blanket.value; this.show = 20; this.drawList(); });
    const today = new Date(); this.el.day.value = this.dateValue(today);
    r.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.l) this.chooseMode(b.dataset.l);
      else if (b.dataset.act === "now") this.assign(null);
      else if (b.dataset.act === "play") this.play(!this.playing);
      else if (b.dataset.act === "multi") { const f = this.show; this.show += 20; this.drawList(); const n = this.el.ul.querySelectorAll("button")[f]; if (n) n.focus(); }
      else if (b.dataset.t) this.skip(Number(b.dataset.t), b.dataset.ent, b.dataset.rum, b.dataset.kam);
    });
    this.el.reg.addEventListener("input", () => { this.play(false); this.fromSlider(); });
    this.el.reg.addEventListener("keydown", (e) => {
      if (e.key !== "PageUp" && e.key !== "PageDown") return;
      e.preventDefault(); this.play(false);
      const v = Number(this.el.reg.value) + (e.key === "PageUp" ? 60 : -60);
      this.el.reg.value = Math.max(0, Math.min(Number(this.el.reg.max), v)); this.fromSlider();
    });
    this.el.day.addEventListener("change", () => { if (this.el.day.value) { this.t = null; this.interval(); this.retrieve(); this.assign(this.middle()); } });
    this.el.speed.addEventListener("change", () => { this.speed = Number(this.el.speed.value); });
    this.el.saver.addEventListener("click", (e) => {
      const sv = e.target.closest("svg"); if (!sv) return;
      const b = sv.getBoundingClientRect(); this.play(false);
      this.assign(this.from + (this.to - this.from) * Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)));
    });
  },
  middle() { return this.modeKey === "day" && this.middleT != null ? this.middleT : this.from + 12 * H; },
  dateValue(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; },
  notify(t) { this.el.status.textContent = t; clearTimeout(this.withTm); if (t) this.withTm = setTimeout(() => { this.el.status.textContent = ""; }, 8000); },

  // fran/till för valt läge. 24 h och 7 dygn slutar nu; Välj dag = hela dygnet (även framtid – då bara solen).
  interval() {
    const now = Date.now();
    if (this.modeKey === "day") {
      const [y, m, d] = (this.el.day.value || this.dateValue(new Date())).split("-").map(Number);
      this.from = new Date(y, m - 1, d).getTime(); this.to = new Date(y, m - 1, d + 1).getTime(); this.middleT = new Date(y, m - 1, d, 12).getTime();   // sommar-/vintertid: dygnet kan vara 23 eller 25 h
    } else if (this.t == null || this.from == null) { this.to = now; this.from = now - (this.modeKey === "7d" ? 7 : 1) * FULL_DAY; }   // står man bakåt glider inte fönstret (reglaget och spåren ligger still)
    const max = Math.round((this.to - this.from) / MIN);
    this.el.reg.max = max; this.el.reg.step = 1;
    this.el.reg.value = this.t == null ? (this.modeKey === "day" ? Math.round(Math.min(max, Math.max(0, (now - this.from) / MIN))) : max) : Math.round((this.t - this.from) / MIN);
  },
  chooseMode(l) {
    this.play(false);
    this.modeKey = l;
    for (const b of this.rad.querySelectorAll("[data-l]")) b.setAttribute("aria-pressed", String(b.dataset.l === l));
    this.el.day.hidden = l !== "day";
    if (l !== "day" && this.t != null && this.t < Date.now() - (l === "7d" ? 7 : 1) * FULL_DAY) this.t = null;
    const t0 = this.t; this.t = null; this.from = null; this.interval(); this.t = t0; this.interval();
    this.retrieve();
    if (l === "day") { this.el.day.focus(); this.assign(sameDay(this.from, Date.now()) ? Math.min(Date.now() - MIN, this.middle()) : this.middle()); }
    else this.assign(this.t);
  },
  fromSlider() {
    const t = this.from + Number(this.el.reg.value) * MIN;
    if (this.modeKey !== "day" && Number(this.el.reg.value) >= Number(this.el.reg.max)) this.assign(null);
    else this.assign(t);
  },

  // ---------- historiken ----------
  entityList(live) {
    const k = this.k, S = live.states, out = new Set();
    for (const id of Object.keys(S)) {
      const d = haDomain(id);
      if (DOMAINS.has(d) || (d === "sensor" && SENSOR_DC.has(S[id].attributes.device_class))) out.add(id);
    }
    const walk = (v) => { if (typeof v === "string") { if (S[v]) out.add(v); } else if (v && typeof v === "object") for (const [x, y] of Object.entries(v)) { if (S[x]) out.add(x); walk(y); } };
    walk(k._data.entityList);
    out.delete(this.busId());
    return [...out];
  },
  busId() { const o = data(this.k).bus; return this.k._config.bus || (o && o.sensor) || null; },
  async retrieve() {
    const k = this.k, live = k._hassLive || k._hass;
    if (!live || !live.callWS) { const nr0 = this.nr; clearTimeout(this.waitTm); this.waitTm = setTimeout(() => { if (this.nr === nr0) this.retrieve(); }, 1000); return; }
    const now = Date.now(), from = this.from, to = Math.min(this.to, now), nr = (this.nr || 0) + 1; this.nr = nr;
    this.hist = null; this.attr = new Map(); this.bus = []; this.events = []; this.histFrom = from; this.histTo = to;
    this.follows = this.modeKey !== "day";
    this.errorText = "";
    const busy = (v) => { for (const e of [this.el.saver, this.el.itemList]) if (v) e.setAttribute("aria-busy", "true"); else e.removeAttribute("aria-busy"); };
    if (from >= to || from < now - HISTORY_LOG_FULL_DAY * FULL_DAY) { busy(false); this.hist = new Map(); this.without = true; this.drawEverything(); this.assign(this.t); return; }
    this.without = false;
    busy(true);
    this.notify(this.modeKey === "7d" ? "Hämtar 7 dygn historik … (några sekunder)" : "Hämtar historiken …");
    const ids = this.entityList(live), busId = this.busId(), light = ids.filter((i) => haDomain(i) === "light" || haDomain(i) === "weather");   // väder med attribut: temperatur och vind vid vald tid (Fas 3c)
    const ask = (entity_ids, attr) => retrieveHistoryLog(live, entity_ids, from, to, attr);
    try {
      const seven = this.modeKey === "7d";   // 7 dygn: inga attribut (lamporna och bussen skulle bli flera MB)
      // Wi-Fi-nätet (bara med nätlagret på): Deco-noderna med attribut (~100 poster/dygn), placerade klienter bara inom ett dygn (~60 kB/dygn var)
      const networkE = k._networkLayer && k._networkLayer.timeEntities ? k._networkLayer.timeEntities(live) : null, networkIds = networkE ? networkE.noder.concat(seven ? [] : networkE.clients) : [];
      const [base, la, bu, na] = await Promise.all([ask(ids, false), seven || !light.length ? null : ask(light, true).catch(() => null),
        !seven && busId && live.states[busId] ? ask([busId], true).catch(() => null) : null, networkIds.length ? ask(networkIds, true).catch(() => null) : null]);
      if (nr !== this.nr) return;   // ett nyare val hann före
      const h = new Map();
      const start = (arr) => { const l = arr.map(entry); if (l[0].u <= from + 1000) l[0].start = true; return l; };   // startposten = läget vid fönstrets början (inte en ändring)
      for (const [id, arr] of Object.entries(base || {})) if (arr && arr.length) h.set(id, start(arr));
      for (const [id, arr] of Object.entries(na || {})) if (arr && arr.length) { h.set(id, start(arr)); this.attr.set(id, arr.map(entryU)); }
      this.hist = h; this.ver = (this.ver || 0) + 1;
      for (const [id, arr] of Object.entries(la || {})) if (arr && arr.length) this.attr.set(id, arr.map(entryU));
      this.bus = ((bu && bu[busId]) || []).map(entryU);
      this.without = !h.size;
      this.tallyEvents();
      this.notify(this.without ? "Ingen historik för den tiden – bara solen och skuggorna följer med." : `Historiken hämtad – ${this.events.filter((e) => e.saver !== "bus" && !e.silent).length} händelser.`);
    } catch (e) {
      if (nr !== this.nr) return;
      console.warn("sg-hus-3d: Tidsresa – historiken", e);
      this.hist = new Map(); this.without = true;
      this.errorText = "Kunde inte hämta historiken ur HA – solen och skuggorna går ändå.";
      this.notify("");
    } finally { if (nr === this.nr) busy(false); }
    this.tallyEvents(); this.drawEverything(); this.assign(this.t);
  },
  // nya ändringar medan funktionen är på läggs till (ingen ny hämtning när man står på Nu)
  follow(live) {
    if (!this.follows || !this.hist || !live || live.states === this.followRef) return;
    this.followRef = live.states;
    const S = live.states; let fresh = false;
    for (const [id, arr] of this.hist) {
      const s = S[id]; if (!s) continue;
      const t = Date.parse(s.last_changed), last = arr[arr.length - 1];
      if (t > last.t || (t === last.t && s.state !== last.s)) { arr.push({ t, u: Date.parse(s.last_updated), s: s.state }); fresh = true; this.ver++; }
    }
    for (const [id, arr] of this.attr) {
      const s = S[id]; if (!s) continue;
      const u = Date.parse(s.last_updated); if (u > arr[arr.length - 1].u) arr.push({ t: u, u, s: s.state, a: s.attributes });
    }
    const b = this.busId(), bs = b && S[b];
    if (bs) { const u = Date.parse(bs.last_updated), last = this.bus[this.bus.length - 1]; if (!last || u > last.u) this.bus.push({ t: u, u, s: bs.state, a: bs.attributes }); }
    if (fresh) this.modified = true;
  },

  // ---------- vyn för en tid ----------
  attrAt(id, t) { const a = this.attr.get(id); if (!a) return null; const i = search(a, t); return i >= 0 ? a[i].a : a[0].a; },
  // ersättningarna för tiden t (cachas per tid och historikversion; en push från HA bygger bara om den yttre vyn)
  over(live, t) {
    const keyName = t + "|" + this.ver;
    if (this.overKey === keyName) return this.overCache;
    const out = {};
    for (const [id, arr] of this.hist) {
      const ls = live.states[id]; if (!ls) continue;
      const i = search(arr, t); if (i < 0) continue;   // fanns inte ännu (skapades senare) – visas som nu
      const e = arr[i], a = this.attrAt(id, t);
      let attr = ls.attributes;
      if (a) attr = Object.assign({}, ls.attributes, a);
      else if (haDomain(id) === "weather") { attr = Object.assign({}, ls.attributes); for (const x of ["temperature", "wind_speed", "wind_gust_speed", "wind_bearing", "cloud_coverage", "humidity"]) delete attr[x]; }   // 7 dygn: inte dagens temperatur ihop med gammalt väder
      else if (haDomain(id) === "light" && e.s === "on" && ls.state !== "on") {   // 7 dygn: färgen saknas – neutral glöd i stället för nuvarande (släckta) värden
        attr = Object.assign({}, ls.attributes, { brightness: 200 });
        for (const x of ["rgb_color", "hs_color", "xy_color", "color_temp_kelvin", "color_temp"]) delete attr[x];
      }
      // startposten har fönstrets början som tid: har inget ändrats sedan dess gäller den riktiga ändringstiden
      const lc = e.start && i === arr.length - 1 && ls.state === e.s ? ls.last_changed : iso(e.t);
      out[id] = { entity_id: id, state: e.s, attributes: attr, last_changed: lc, last_updated: iso(Math.max(e.t, e.u || 0)), context: ls.context };
    }
    const b = this.busId();
    if (b && live.states[b] && this.bus.length) {
      const i = search(this.bus, t);
      if (i >= 0) { const e = this.bus[i]; out[b] = Object.assign({}, live.states[b], { state: e.s, attributes: e.a || live.states[b].attributes, last_changed: iso(e.t), last_updated: iso(e.u) }); }
    }
    this.overKey = keyName; this.overCache = out;
    return out;
  },
  view(live, t) {
    const keyName = t + "|" + this.ver;
    if (this.viewCache && this.viewCache.live === live && this.viewCache.keyName === keyName) return this.viewCache.v;
    const v = Object.create(live);
    v.states = Object.assign({}, live.states, this.over(live, t)); v.timeTravel = t;
    // NP-13r: vyn är skrivskyddad. Varje väg till en tjänst nekas (callService, callWS, anslutningen); läsning med svar (return_response) får gå.
    const denied = () => { this.interlock(); return Promise.reject(new Error("Tidsresa: styrning är av")); };
    const writes = (m) => !!m && ((m.type === "call_service" && !m.return_response) || ["execute_script", "fire_event", "conversation/process", "assist_pipeline/run"].includes(m.type));
    v.callService = denied;
    if (live.callWS) v.callWS = (m) => (writes(m) ? denied() : live.callWS(m));
    if (live.connection) v.connection = new Proxy(live.connection, { get: (c, n) => {
      const x = c[n]; if (typeof x !== "function") return x;
      if (n === "sendMessage") return (m, ...r) => { if (writes(m)) { this.interlock(); throw new Error("Tidsresa: styrning är av"); } return c.sendMessage(m, ...r); };
      if (n === "sendMessagePromise") return (m, ...r) => (writes(m) ? denied() : c.sendMessagePromise(m, ...r));
      return x.bind(c);
    } });
    v.callApi = () => Promise.reject(new Error("Tidsresa: styrning är av"));
    this.viewCache = { live, keyName, v };
    return v;
  },
  interlock() {
    const k = this.k;
    k._message(T("Du tittar på {t} – tryck Nu för att styra.", { t: timeText(this.t) }));
    clearTimeout(this.spTm); this.spTm = setTimeout(() => k._message(""), 3000);
  },

  // väljer tid (null = nu). Historik bara bakåt och inom det hämtade; annars flyttas bara solen och huset visas som nu.
  assign(t) {
    const k = this.k, now = Date.now();
    if (t != null && this.modeKey !== "day" && t >= now - 30e3) t = null;
    this.t = t;
    const hist = !!(t != null && t < now && this.hist && this.hist.size && t >= this.histFrom);
    const type = t == null ? "now" : hist ? "historyLog" : t > now ? "framtid" : "without", swap = (type === "historyLog") !== (this.type === "historyLog");
    this.type = type;
    k._timeT = hist ? t : null;
    k._timeFilter = hist ? (live) => { this.follow(live); return this.view(live, t); } : null;
    if (swap) k._timeRedraw();   // in i/ut ur historiken direkt (styrningen spärras utan glipa, även i en dold flik)
    if (this.drawTm) return;   // högst en omritning per bildruta (reglaget skickar många ändringar)
    this.drawTm = requestAnimationFrame(() => { this.drawTm = 0; this.sun(this.t); k._timeRedraw(); this.drawStatus(); });
  },
  sun(t) {
    const k = this.k, sm = k._fn && k._fn.activeOnes.get("sun");
    k._sunTime = t != null ? t : this.sunTime0;
    if (sm && sm.tick && sm.g) { if (this.ownSun) { this.ownSun = false; } sm.tick(); return; }
    const g = data(k).geo;
    if (k._sunTime == null || !g) { if (this.ownSun) { this.ownSun = false; k._sunExt = null; k._sunReal = false; k._apply(); } return; }
    k._sunExt = sunMode(k._seasonDate ? k._seasonDate(k._sunTime) : new Date(k._sunTime), g.lat, g.lon); k._sunReal = true; this.ownSun = true; k._apply();
  },
  skip(t, ent, room, cctv) {
    this.play(false);
    if (this.modeKey !== "day" && t < this.from) this.chooseMode("7d");
    this.assign(t);
    const k = this.k, c = cctv && camera(k, cctv);
    if (c && k._flyTo) return k._flyTo(c.goal[0], c.goal[1], 18);   // kameran: flyg till det den ser
    const p = ent ? k._entPoint(ent) : room ? k._roomMiddle(room) : null;
    if (p && k._flyTo) k._flyTo(p.x, p.z, 22);
  },
  play(turnedOn) {
    clearInterval(this.st); this.st = 0;
    this.playing = !!turnedOn;
    this.el.play.setAttribute("aria-pressed", String(this.playing));   // fast text "Spela" + nedtryckt = spelar (en signal, inte två)
    if (!turnedOn) return;
    let t = this.t != null ? this.t : this.from, latest = performance.now();
    if (t >= this.to - MIN) t = this.from;
    this.assign(t);
    this.st = setInterval(() => {
      const n = performance.now(); t += (n - latest) * this.speed; latest = n;
      if (t >= Math.min(this.to, this.modeKey === "day" ? this.to : Date.now())) { this.play(false); this.assign(this.modeKey === "day" ? this.to - MIN : null); return; }
      this.assign(t);
    }, 100);
  },
  minut() {
    if (this.modeKey !== "day") { this.mow(); this.interval(); if (this.modified) { this.modified = false; this.tallyEvents(); } this.drawEverything(); }
    else this.assign(this.t);   // "framtid" kan ha blivit passerad tid
  },
  // en skärm som står på länge: poster före fönstret tas bort (den sista före fönstret behålls – den ger läget vid början)
  mow() {
    if (!this.follows || !this.hist || this.t != null) return;
    const limit = Date.now() - (this.modeKey === "7d" ? 7 : 1) * FULL_DAY;
    const card = (arr) => { const i = search(arr, limit); return i > 0 ? arr.slice(i) : arr; };
    for (const [id, arr] of this.hist) this.hist.set(id, card(arr));
    for (const [id, arr] of this.attr) this.attr.set(id, card(arr));
    this.bus = card(this.bus);
    this.histFrom = Math.max(this.histFrom, limit); this.ver++;
  },
  update() { this.follow(this.k._hassLive); },

  // ---------- händelser ----------
  tallyEvents() {
    HS = this.k._hass;
    const k = this.k, live = k._hassLive || k._hass, out = [];
    if (!this.hist || !live) { this.events = out; return; }
    const admin = k.isAdmin(), S = live.states, end = this.follows ? Date.now() : this.histTo;
    const personNot = new Set([...(data(k).persons_not || []), ...(k._config.persons_not || [])]);   // samma regel som Hemma/borta
    const nameOfRoom = (id) => { const r = k._entRoom(id), x = r && (k._room || []).find((q) => q.id === r); return x ? x.nameLabel.replace(/\s*\(.*\)\s*/, "").trim() : null; };
    // perioder då en entitet är "aktiv" (öppen, olåst, städar …)
    const periods = (arr, active) => { const p = []; let cur = null; for (const e of arr) { const a = active(e.s); if (a && !cur) cur = { t: Math.max(e.t, this.histFrom), end: null }; else if (!a && cur) { cur.end = e.t; p.push(cur); cur = null; } } if (cur) p.push(cur); return p.filter((x) => (x.end || end) > this.histFrom); };
    const cctvP = new Map();   // kamera -> [{typ, t, slut}]
    const weatherId = (k._config.weather && S[k._config.weather]) ? k._config.weather : data(k).weather && S[data(k).weather] ? data(k).weather : Object.keys(S).find((e) => e.startsWith("weather."));
    for (const [id, arr] of this.hist) {
      if (haDomain(id) === "weather") {
        if (id !== weatherId) continue;
        for (const sort of Object.keys(WEATHER_STYLE)) {
          const st = WEATHER_STYLE[sort], l = [];
          for (const p of periods(arr, (v) => WEATHER_KIND[v] === sort)) { const f = l[l.length - 1]; if (f && f.end && p.t - f.end < 30 * MIN) f.end = p.end; else l.push(p); }   // korta uppehåll slås ihop
          for (const p of l) out.push({ t: p.t, end: p.end, saver: "weather", text: T(st.text), endText: "upphörde", colour: st.colour, y: st.y, h: st.h, silent: st.silent });
        }
        continue;
      }
      const d = haDomain(id), s = S[id], dc = s && s.attributes.device_class, n = s ? nameOn(live, id) : id, ks = cameraForSensor(id);
      if (ks) { const l = cctvP.get(ks.cctv.id) || []; for (const p of periods(arr, (v) => v === "on")) l.push({ type: ks.type, ent: id, t: p.t, end: p.end }); cctvP.set(ks.cctv.id, l); }
      else if (d === "binary_sensor" && MOTION.has(dc)) {
        const room = nameOfRoom(id) || n; let last = -Infinity;
        for (const p of periods(arr, (v) => v === "on")) { if (p.t - last < 10 * MIN) { last = p.end || end; continue; } last = p.end || end; out.push({ t: p.t, saver: "motion", text: T("Rörelse: {a}", { a: room }), ent: id }); }
      } else if (d === "binary_sensor" && OPENING.has(dc)) {
        for (const p of periods(arr, (v) => v === "on")) out.push({ t: p.t, end: p.end, saver: "opening", text: T("{a} öppen", { a: n }), ent: id, endText: "stängdes" });
      } else if (d === "binary_sensor" && ALARM[dc]) {
        for (const p of periods(arr, (v) => v === "on")) out.push({ t: p.t, end: p.end, saver: "alarm", text: `${T(ALARM[dc])}: ${n}`, ent: id, endText: "slutade" });
      } else if (d === "lock") {
        for (const p of periods(arr, (v) => v === "unlocked" || v === "open" || v === "jammed")) out.push({ t: p.t, end: p.end, saver: "read", text: T("{a} olåst", { a: n }), ent: id, endText: "låstes" });
      } else if (d === "cover") {
        for (const p of periods(arr, (v) => v === "open" || v === "opening")) out.push({ t: p.t, end: p.end, saver: "read", text: T("{a} öppen", { a: n }), ent: id, endText: "stängdes" });
      } else if (d === "vacuum" || d === "lawn_mower") {
        for (const p of periods(arr, (v) => v === "cleaning" || v === "mowing")) out.push({ t: p.t, end: p.end, saver: "robot", text: T(d === "vacuum" ? "{a} städade" : "{a} klippte", { a: n }), ent: id, endText: "done" });
      } else if (d === "person" && !personNot.has(id)) {
        let previous = null;
        for (const e of arr) {
          if (["unknown", "unavailable"].includes(e.s)) continue;
          const home = e.s === "home";
          if (previous != null && home !== previous && e.t >= this.histFrom) out.push({ t: e.t, saver: "atHome", text: home ? `${n} kom hem` : `${n} åkte${admin && e.s !== "not_home" ? ` (${e.s})` : ""}` });
          previous = home;
        }
      }
    }
    // lampor per rumsgrupp: tänt i rummet (någon lampa på) → släckt
    for (const g of k._data.roomGroups || []) {
      const ll = g.light.filter((x) => this.hist.has(x)); if (!ll.length) continue;
      const alla = []; for (const x of ll) for (const e of this.hist.get(x)) alla.push([e.t, x, e.s]);
      alla.sort((a, b) => a[0] - b[0]);
      const turnedOn = new Map(), tl = [];
      for (const [t, x, v] of alla) { const before = [...turnedOn.values()].some(Boolean); turnedOn.set(x, v === "on"); const after = [...turnedOn.values()].some(Boolean); if (before !== after) tl.push({ t, s: after ? "on" : "off" }); }
      for (const p of periods(tl, (v) => v === "on")) out.push({ t: p.t, end: p.end, saver: "light", text: T("Tänt: {a}", { a: g.nameLabel }), room: g.room[0], endText: "släckt" });
    }
    // bussar: avgångar (förväntad tid) som har gått
    const sett = new Map();
    for (const e of this.bus) {
      const a = e.a || {}; if (!a.expected_time && !a.scheduled_time) continue;
      sett.set(a.scheduled_time || a.expected_time, { t: Date.parse(a.expected_time || a.scheduled_time), line: a.line, against: a.direction || a.destination, setting: !!a.canceled });
    }
    for (const b of sett.values()) if (b.t >= this.histFrom && b.t <= end) out.push({ t: b.t, saver: "bus", text: `Buss ${b.line || ""} mot ${b.against || ""}${b.setting ? " – inställd" : ""}`.replace(/\s+/g, " ") });
    // kameror: den mest precisa typen; rörelse bara när ingen annan typ fanns kring samma tid; samma typ inom 10 min slås ihop
    for (const [kid, l] of cctvP) {
      const c = camera(k, kid), spec = l.filter((p) => p.type !== "motion");
      const chosen = l.filter((p) => p.type !== "motion" || !spec.some((q) => q.t <= (p.end || end) + MIN && (q.end || end) >= p.t - MIN));
      chosen.sort((a, b) => a.t - b.t || TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type));
      const last = {};
      for (const p of chosen) { if (p.t - (last[p.type] || -Infinity) < 10 * MIN) { last[p.type] = p.end || end; continue; } last[p.type] = p.end || end; out.push({ t: p.t, saver: "cctv", text: `${c.nameLabel}: ${TYPE_NAME[p.type]}`, ent: p.ent, cctv: kid }); }
    }
    if (admin) for (const j of this.just || []) if (j.t >= this.histFrom && j.t <= end) out.push({ t: j.t, saver: "just", text: `${T("Justering")}: ${j.text}`, room: j.room || undefined });
    const nl = k._networkLayer;
    if (admin && nl && nl.turnedOn && nl.timeEvents) { try { out.push(...nl.timeEvents(this, live, this.histFrom, end)); } catch (e) { console.warn("sg-hus-3d: Tidsresa – Wi-Fi-spåret", e); } }
    out.sort((a, b) => b.t - a.t);
    this.events = out;
  },
  // värmejusteringarna ur HA (sg_varme.logg); läses vid start och när Värmebalansen sparar
  async readAdjustments() {
    if (!this.k.isAdmin()) { this.just = []; return; }
    try { const v = await this.k._readOut("sg_varme"); this.just = (v && Array.isArray(v.log) ? v.log : []).filter((x) => x && Number.isFinite(x.t) && typeof x.text === "string"); }
    catch (e) { this.just = []; }
    if (this.hist) { this.tallyEvents(); this.drawEverything(); }
  },

  // ---------- ritning ----------
  drawEverything() { this.drawSaver(); this.drawList(); this.drawStatus(); },
  drawSaver() {
    const f = this.from, span = this.to - f, now = Date.now(), x = (t) => Math.max(0, Math.min(1000, (t - f) / span * 1000));
    const per = new Map(SAVER.map((s) => [s.id, []]));
    for (const e of this.events) if ((e.end || now) >= f && e.t <= this.to) per.get(e.saver).push(e);
    let html = "";
    for (const s of SAVER) {
      const l = per.get(s.id); if (!l.length) continue;
      const r = l.map((e) => { const a = x(e.t), b = e.end === undefined ? a + 3 : x(e.end || now); return `<rect x="${a.toFixed(1)}" y="${e.y || 1}" width="${Math.max(3, b - a).toFixed(1)}" height="${e.h || 10}" rx="1.5"${e.colour ? ` fill="${e.colour}"` : ""}/>`; }).join("");
      html += `<span>${s.nameLabel}</span><svg viewBox="0 0 1000 12" preserveAspectRatio="none" fill="${s.colour}">${r}<rect class="tidnu" y="0" width="3" height="12" fill="#ffffff" stroke="#11162a" stroke-width="1" visibility="hidden"/></svg>`;
    }
    const middle = f + span / 2;
    html += `<span></span><div class="tidskala"><span>${timeText(f)}</span><span>${timeText(middle)}</span><span>${this.modeKey === "day" ? timeText(this.to - MIN) : "nu"}</span></div>`;
    this.el.saver.innerHTML = html;
    this.drawNowDash();
  },
  // vald tid som ett streck genom alla spår
  drawNowDash() {
    const t = this.t, x = t == null ? null : Math.max(0, Math.min(997, (t - this.from) / (this.to - this.from) * 1000 - 1.5));
    for (const r of this.el.saver.querySelectorAll(".tidnu")) { r.setAttribute("visibility", x == null ? "hidden" : "visible"); if (x != null) r.setAttribute("x", x.toFixed(1)); }
  },
  drawList() {
    HS = this.k._hass;
    const now = Date.now(), alla = this.events.filter((e) => e.saver !== "bus" && !e.silent && (e.end || now) >= this.from && e.t <= this.to);
    // filtret visar bara spår som har händelser i intervallet (plus det valda)
    const saver = SAVER.filter((s) => s.id === this.filter || alla.some((e) => e.saver === s.id)), fs = saver.map((s) => s.id).join(",");
    if (fs !== this.blanketSig) {
      this.blanketSig = fs;
      this.el.blanket.innerHTML = `<option value="">${T("alla spår")}</option>` + saver.map((s) => `<option value="${s.id}">${esc(s.nameLabel)}</option>`).join("");
      this.el.blanket.value = this.filter;
    }
    const l = this.filter ? alla.filter((e) => e.saver === this.filter) : alla, max = this.show;
    // bygg bara om när innehållet ändrats, och behåll tangentbordsfokus på samma händelse
    const sig = `${this.hist == null}|${this.filter}|${max}|${l.length}|${l.slice(0, max).map((e) => e.t + "-" + (e.end || "")).join(",")}`;
    if (sig === this.listSig) return;
    this.listSig = sig;
    const f = this.k.shadowRoot.activeElement, focus = f && this.el.ul.contains(f) ? f.dataset.t + "|" + (f.dataset.ent || f.dataset.rum || "") : null;
    this.el.sum.textContent = this.hist == null ? T("Händelser (hämtar …)") : T("Händelser ({n})", { n: l.length });
    this.el.ul.innerHTML = l.slice(0, max).map((e) => {
      const time = e.end === undefined ? timeText(e.t) : `${timeText(e.t)}–${e.end ? kl(e.end) : T("now")} (${lengthM((e.end || now) - e.t)}${e.end ? "" : T(", pågår")})`;
      const sp = T((SAVER.find((s) => s.id === e.saver) || { nameLabel: "Justering" }).nameLabel);
      return `<li><button type="button" class="ovpost" data-t="${e.t}"${e.ent ? ` data-ent="${esc(e.ent)}"` : ""}${e.room ? ` data-rum="${esc(e.room)}"` : ""}${e.cctv ? ` data-kam="${esc(e.cctv)}"` : ""}>${esc(e.text)}<span class="kat">${time} · ${sp}</span></button></li>`;
    }).join("") || '<li class="ovs">Inga händelser i det här intervallet.</li>';
    const remaining = l.length - max;
    this.el.multi.hidden = remaining <= 0;
    this.el.multi.textContent = `Visa ${Math.min(20, Math.max(0, remaining))} till (${Math.max(0, remaining)} kvar)`;
    if (focus) { const b = [...this.el.ul.querySelectorAll("button")].find((x) => x.dataset.t + "|" + (x.dataset.ent || x.dataset.rum || "") === focus); (b || this.el.itemList.querySelector("summary")).focus(); }
  },
  drawStatus() {
    HS = this.k._hass;
    const now = Date.now(), t = this.t, el = this.el;
    let txt;
    if (t == null && this.errorText) txt = `<b>${T("Tidsresa")}</b> – ${T("now")} <span class="ovs">· ${this.errorText}</span>`;
    else if (t == null) txt = `<b>${T("Tidsresa")}</b> – ${T("now")} <span class="ovs">· ${T("dra i reglaget eller tryck på en händelse")}</span>`;
    else {
      const when = `${new Date(t).toLocaleDateString(loc(), { weekday: "long", day: "numeric", month: "long" })} ${kl(t)}`;
      const what = this.type === "historyLog" ? `${sinceText(now - t)} · ${T("lampor, dörrar och lås som de var")}${this.modeKey === "7d" ? T(" (lampornas färg ungefärlig)") : ""} · ${T("styrning är av")}`
        : this.type === "framtid" ? T("framtid: bara solen och skuggorna, huset visas som nu")
        : this.errorText ? this.errorText : this.hist == null ? T("hämtar historiken …") : T("ingen historik för den tiden: bara solen och skuggorna, huset visas som nu");
      txt = `<b>${T("Tidsresa")}</b> – ${T("visar {a}", { a: when })} <span class="ovs">${T("(inte nu)")}</span> <span class="ovs">· ${what}</span>`;
    }
    if (txt !== this.stHtml) { el.st.innerHTML = txt; this.stHtml = txt; }
    this.rad.classList.toggle("bakat", t != null);
    if (t != null) this.openUp(true);
    this.drawNowDash();
    el.now.hidden = t == null;
    this.marker.hidden = t == null;
    if (t != null) this.marker.firstElementChild.textContent = `${T("Tidsresa")} · ${timeText(t, now)}`;
    const v = t == null ? Number(el.reg.max) : Math.round((t - this.from) / MIN);
    if (Number(el.reg.value) !== v && document.activeElement !== el.reg && this.k.shadowRoot.activeElement !== el.reg) el.reg.value = v;
    HS = this.k._hass; const lang = (ms) => `${new Date(ms).toLocaleDateString(loc(), { weekday: "long", day: "numeric", month: "long" })} ${kl(ms)}`;
    el.reg.setAttribute("aria-valuetext", t == null ? (this.modeKey === "day" ? lang(this.from + Number(el.reg.value) * MIN) : T("now")) : lang(t));
  },

  stop() {
    const k = this.k; if (!k) return;
    clearInterval(this.tm); clearInterval(this.st); clearTimeout(this.waitTm); clearTimeout(this.withTm);
    if (this.spTm) { clearTimeout(this.spTm); k._message(""); }
    if (this.drawTm) cancelAnimationFrame(this.drawTm);
    this.nr = (this.nr || 0) + 1;
    k._timeFilter = null; k._timeT = null; k._sunTime = this.sunTime0;
    if (this.ownSun) { k._sunExt = null; k._sunReal = false; }
    const sm = k._fn && k._fn.activeOnes.get("sun"); if (sm && sm.tick && sm.g) sm.tick();
    if (this.marker) this.marker.remove();
    k._ovTakeAway("time");
    k._timeRedraw();   // kortets hass blir riktiga HA igen (även utan scen)
    if (k._scen) k._apply();
  },
};
