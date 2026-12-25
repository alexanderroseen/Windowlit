

import { cameraForSensor, camera, readCameras, TYPE_NAME, TYPE_ORDER } from "./camera-data.js";
import { esc, data, nameOn, kl } from "../overview.js";
import { sunMode } from "./sun.js";
import { t as tr, loc as locOf, say } from "./lang.js";
import { TIME_COLOR, WEATHER_COLOR } from "./style.js";
import { extras } from "./away.js";
let HS = null; const T = (s, v) => tr(HS, s, v);

const MIN = 60e3, H = 60 * MIN, FULL_DAY = 24 * H;
const DOMAINS = new Set(["light", "binary_sensor", "lock", "cover", "person", "weather", "vacuum", "lawn_mower", "media_player", "climate"]);
const SENSOR_DC = new Set(["temperature", "humidity", "carbon_dioxide"]);
const HISTORY_LOG_FULL_DAY = 14;
const SAVER = [
  { id: "motion", nameLabel: "Motion", colour: TIME_COLOR.motion },
  { id: "cctv", nameLabel: "Cameras", colour: TIME_COLOR.cctv },
  { id: "opening", nameLabel: "Doors/windows", colour: TIME_COLOR.opening },
  { id: "read", nameLabel: "Locks/gates", colour: TIME_COLOR.read },
  { id: "light", nameLabel: "Lights", colour: TIME_COLOR.light },
  { id: "atHome", nameLabel: "Home/away", colour: TIME_COLOR.atHome },
  { id: "robot", nameLabel: "Robots", colour: TIME_COLOR.robot },
  { id: "alarm", nameLabel: "Alarm", colour: TIME_COLOR.alarm },
  { id: "weather", nameLabel: "Weather", colour: TIME_COLOR.weather },
  { id: "bus", nameLabel: "Buses", colour: TIME_COLOR.bus },
  { id: "just", nameLabel: "Adjustments", colour: TIME_COLOR.just },
  { id: "network", nameLabel: "Wi-Fi", colour: TIME_COLOR.network },
];

const WEATHER_KIND = { rainy: "rain", pouring: "rain", "lightning-rainy": "ash", lightning: "ash", hail: "rain", snowy: "snow", "snowy-rainy": "snow", cloudy: "cloud", fog: "cloud" };
const WEATHER_STYLE = { snow: { colour: WEATHER_COLOR.snow, y: 1, h: 10, text: "Snowfall" }, ash: { colour: WEATHER_COLOR.ash, y: 1, h: 10, text: "Thunder" }, rain: { colour: WEATHER_COLOR.rain, y: 4, h: 7, text: "Rain" }, cloud: { colour: WEATHER_COLOR.cloud, y: 8, h: 3, text: "Overcast", silent: true } };
const MOTION = new Set(["motion", "occupancy", "presence"]), OPENING = new Set(["door", "window", "opening", "garage_door"]);
const ALARM = { smoke: "Smoke", moisture: "Leak", gas: "Gas", carbon_monoxide: "Carbon monoxide" };
const ICON = '<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M13 3a9 9 0 0 0-9 9H1l3.9 3.9L9 12H6a7 7 0 1 1 2.05 4.95l-1.42 1.42A9 9 0 1 0 13 3m-1 5v5l4.25 2.52.77-1.28-3.52-2.09V8z"/></svg>';

const iso = (ms) => new Date(ms).toISOString();
const loc = () => locOf(HS);
const dayName = (ms) => new Date(ms).toLocaleDateString(loc(), { weekday: "short", day: "numeric", month: "short" }).replace(/\.$/, "");
const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
const timeText = (ms, now = Date.now()) => (sameDay(ms, now) ? kl(ms) : `${dayName(ms)} ${kl(ms)}`);
const lengthM = (ms) => { const m = Math.round(ms / MIN); return m < 60 ? T("{n} min", { n: m }) : m < 48 * 60 ? (m % 60 ? T("{a} h {b} min", { a: Math.floor(m / 60), b: m % 60 }) : T("{n} h", { n: m / 60 })) : T("{n} days", { n: Math.round(m / 1440) }); };
const sinceText = (ms) => { const m = Math.round(ms / MIN); return m < 60 ? T("{n} min ago", { n: m }) : m < 48 * 60 ? T("{n} h ago", { n: Math.round(m / 60) }) : T("{n} days ago", { n: Math.round(m / 1440) }); };
const haDomain = (id) => id.slice(0, id.indexOf("."));

function search(arr, t) { let lo = 0, hi = arr.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (arr[m].t <= t) { r = m; lo = m + 1; } else hi = m - 1; } return r; }

const entry = (x) => ({ t: (x.lc != null ? x.lc : x.lu) * 1000, u: x.lu * 1000, s: x.s, a: x.a });

const entryU = (x) => ({ t: x.lu * 1000, u: x.lu * 1000, s: x.s, a: x.a });

export const retrieveHistoryLog = (live, entity_ids, from, to, attr) => live.callWS({ type: "history/history_during_period", start_time: iso(from), end_time: iso(to), entity_ids,
  minimal_response: !attr, no_attributes: !attr, significant_changes_only: false });
export { entry, HISTORY_LOG_FULL_DAY };

/** Puts [from, to] pairs on as few rows as possible without two of them covering each other: { row: [row per pair, in the order given], rows }.
 *  Any unit, as long as it is the same one; give the drawn edges when short events are drawn wider than they are. */
export function packRows(pairs) {
  const row = new Array(pairs.length).fill(0), ends = [];
  const order = pairs.map((_, i) => i).sort((a, b) => pairs[a][0] - pairs[b][0] || pairs[a][1] - pairs[b][1] || a - b);
  for (const i of order) { let n = ends.findIndex((end) => end <= pairs[i][0]); if (n < 0) n = ends.length; row[i] = n; ends[n] = Math.max(pairs[i][0], pairs[i][1]); }
  return { row, rows: ends.length };
}

export default {
  start(ctx) {
    const k = this.k = ctx.card;
    this.modeKey = "24h"; this.t = null; this.speed = 60; this.sunTime0 = k._sunTime;
    this.hist = null; this.attr = new Map(); this.bus = []; this.events = []; this.just = [];
    this.readAdjustments();
    if (!k._cctvMode) readCameras(k).catch((e) => k._error("camera positions", e));
    this.rad = k._ovRow("time"); this.rad.classList.add("tidrad");
    this.buildRow();
    this.marker = document.createElement("div"); this.marker.className = "tidmarke"; this.marker.hidden = true;
    this.marker.innerHTML = '<span class="tmt"></span><button type="button" data-act="now" aria-label="Back to now">Now</button>';
    this.marker.addEventListener("click", (e) => { if (e.target.closest("[data-act=now]")) this.assign(null); });
    k._frame_el.append(this.marker);
    this.interval();
    this.halted = false; const first = this.retrieve();
    this.tm = setInterval(() => this.minut(), MIN);
    const late = (e) => console.error("sg-hus-3d: Time travel", e);
    import("./away-section.js").then((m) => { if (this.halted) return; this.whileAway = new m.AwaySection(this, first); this.whileAway.start(); }).catch(late);
    import("./room-day-view.js").then((m) => { if (this.halted) return; this.roomDay = new m.RoomDayView(this); this.roomDay.draw(); }).catch(late);
  },

  buildRow() {
    const r = this.rad;
    r.innerHTML = ICON + `<span class="ovt tidst"></span>
      <div class="tidstyr">
        <span class="ovk" role="group" aria-label="How far back">
          <button type="button" data-l="24h" aria-pressed="true">24 h</button>
          <button type="button" data-l="7d" aria-pressed="false">7 days</button>
          <button type="button" data-l="day" aria-pressed="false">Pick a day</button>
        </span>
        <input type="date" class="tiddag" aria-label="Day" hidden>
        <span class="ovk">
          <button type="button" data-act="play" aria-pressed="false">Play</button>
          <select class="tidfart" aria-label="Playback speed"><option value="60" aria-label="60 times faster, 1 hour in 1 minute">×60 (1 h in 1 min)</option><option value="600" aria-label="600 times faster, 10 hours in 1 minute">×600 (10 h in 1 min)</option></select>
          <button type="button" data-act="now" hidden>Back to now</button>
        </span>
        <div class="tidsp"><input type="range" class="tidreg" min="0" max="1440" step="1" value="1440" aria-label="Time"></div>
        <div class="tidspar" aria-hidden="true"></div>
        <details class="ovlista tidlista"><summary>Events</summary><label class="tidfilt">Show <select aria-label="Show events from"><option value="">all tracks</option></select></label><ul></ul><button type="button" class="tidfler" data-act="multi" hidden></button></details>
        <p class="ovstatus" role="status" aria-live="polite"></p>
      </div>`;
    this.openUp = this.k._ovFold(r, "Time travel", r.querySelector(".tidstyr"));
    this.el = { st: r.querySelector(".tidst"), reg: r.querySelector(".tidreg"), day: r.querySelector(".tiddag"), saver: r.querySelector(".tidspar"),
      itemList: r.querySelector(".tidlista"), ul: r.querySelector(".tidlista ul"), sum: r.querySelector(".tidlista summary"), status: r.querySelector(".ovstatus"),
      play: r.querySelector("[data-act=play]"), now: r.querySelector(".tidstyr [data-act=now]"), speed: r.querySelector(".tidfart") };
    this.el.blanket = r.querySelector(".tidfilt select"); this.el.multi = r.querySelector(".tidfler");
    this.show = 20; this.filter = "";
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

  interval() {
    const now = Date.now();
    if (this.modeKey === "day") {
      const [y, m, d] = (this.el.day.value || this.dateValue(new Date())).split("-").map(Number);
      this.from = new Date(y, m - 1, d).getTime(); this.to = new Date(y, m - 1, d + 1).getTime(); this.middleT = new Date(y, m - 1, d, 12).getTime();
    } else if (this.t == null || this.from == null) { this.to = now; this.from = now - (this.modeKey === "7d" ? 7 : 1) * FULL_DAY; }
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

  entityList(live) {
    const k = this.k, S = live.states, out = new Set();
    for (const id of Object.keys(S)) {
      const d = haDomain(id);
      if (DOMAINS.has(d) || (d === "sensor" && SENSOR_DC.has(S[id].attributes.device_class))) out.add(id);
    }
    const walk = (v) => { if (typeof v === "string") { if (S[v]) out.add(v); } else if (v && typeof v === "object") for (const [x, y] of Object.entries(v)) { if (S[x]) out.add(x); walk(y); } };
    walk(k._data.entityList);
    for (const id of extras(live)) out.add(id);   // the doorbell and the parcels, for "While you were away"
    out.delete(this.busId());
    return [...out];
  },
  busId() { const on = this.k._fn && this.k._fn.activeOnes && this.k._fn.activeOnes.get("bus"), o = (on && on.o) || data(this.k).bus; return this.k._config.bus || (o && o.sensor) || null; },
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
    this.notify(this.modeKey === "7d" ? "Fetching 7 days of history … (a few seconds)" : "Fetching history …");
    const ids = this.entityList(live), busId = this.busId(), light = ids.filter((i) => haDomain(i) === "light" || haDomain(i) === "weather");
    const ask = (entity_ids, attr) => retrieveHistoryLog(live, entity_ids, from, to, attr);
    try {
      const seven = this.modeKey === "7d";

      const networkE = k._networkLayer && k._networkLayer.timeEntities ? k._networkLayer.timeEntities(live) : null, networkIds = networkE ? networkE.noder.concat(seven ? [] : networkE.clients) : [];
      const [base, la, bu, na] = await Promise.all([ask(ids, false), seven || !light.length ? null : ask(light, true).catch(() => null),
        !seven && busId && live.states[busId] ? ask([busId], true).catch(() => null) : null, networkIds.length ? ask(networkIds, true).catch(() => null) : null]);
      if (nr !== this.nr) return;
      const h = new Map();
      const start = (arr) => { const l = arr.map(entry); if (l[0].u <= from + 1000) l[0].start = true; return l; };
      for (const [id, arr] of Object.entries(base || {})) if (arr && arr.length) h.set(id, start(arr));
      for (const [id, arr] of Object.entries(na || {})) if (arr && arr.length) { h.set(id, start(arr)); this.attr.set(id, arr.map(entryU)); }
      this.hist = h; this.ver = (this.ver || 0) + 1;
      for (const [id, arr] of Object.entries(la || {})) if (arr && arr.length) this.attr.set(id, arr.map(entryU));
      this.bus = ((bu && bu[busId]) || []).map(entryU);
      this.without = !h.size;
      this.tallyEvents();
      this.notify(this.without ? say("No history for that time – only the sun and shadows follow.") : say("History fetched – {n} events.", { n: this.events.filter((e) => e.saver !== "bus" && !e.silent).length }));
    } catch (e) {
      if (nr !== this.nr) return;
      console.warn("sg-hus-3d: Tidsresa – historiken", e);
      this.hist = new Map(); this.without = true;
      this.errorText = "Could not get history from HA – sun and shadows still work.";
      this.notify("");
    } finally { if (nr === this.nr) busy(false); }
    this.tallyEvents(); this.drawEverything(); this.assign(this.t);
  },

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

  attrAt(id, t) { const a = this.attr.get(id); if (!a) return null; const i = search(a, t); return i >= 0 ? a[i].a : a[0].a; },

  over(live, t) {
    const admin = this.k.isAdmin(), keyName = t + "|" + this.ver + "|" + admin;
    if (this.overKey === keyName) return this.overCache;
    const out = {};
    for (const [id, arr] of this.hist) {
      const ls = live.states[id]; if (!ls) continue;
      const i = search(arr, t); if (i < 0) continue;
      const e = arr[i], a = this.attrAt(id, t);
      let attr = ls.attributes;
      if (a) attr = Object.assign({}, ls.attributes, a);
      else if (haDomain(id) === "weather") { attr = Object.assign({}, ls.attributes); for (const x of ["temperature", "wind_speed", "wind_gust_speed", "wind_bearing", "cloud_coverage", "humidity"]) delete attr[x]; }
      else if (haDomain(id) === "light" && e.s === "on" && ls.state !== "on") {
        attr = Object.assign({}, ls.attributes, { brightness: 200 });
        for (const x of ["rgb_color", "hs_color", "xy_color", "color_temp_kelvin", "color_temp"]) delete attr[x];
      }

      const lc = e.start && i === arr.length - 1 && ls.state === e.s ? ls.last_changed : iso(e.t);
      out[id] = { entity_id: id, state: e.s, attributes: attr, last_changed: lc, last_updated: iso(Math.max(e.t, e.u || 0)), context: ls.context };
    }
    // who was home at the chosen time is for administrators only: "unknown", not the state right now, which would be wrong for that time
    if (!admin) for (const id of Object.keys(live.states)) if (haDomain(id) === "person") out[id] = Object.assign({}, live.states[id], { state: "unknown", last_changed: iso(t), last_updated: iso(t) });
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

    const denied = () => { this.interlock(); return Promise.reject(new Error("Time travel: control is off")); };
    const writes = (m) => !!m && ((m.type === "call_service" && !m.return_response) || ["execute_script", "fire_event", "conversation/process", "assist_pipeline/run"].includes(m.type));
    v.callService = denied;
    if (live.callWS) v.callWS = (m) => (writes(m) ? denied() : live.callWS(m));
    if (live.connection) v.connection = new Proxy(live.connection, { get: (c, n) => {
      const x = c[n]; if (typeof x !== "function") return x;
      if (n === "sendMessage") return (m, ...r) => { if (writes(m)) { this.interlock(); throw new Error("Time travel: control is off"); } return c.sendMessage(m, ...r); };
      if (n === "sendMessagePromise") return (m, ...r) => (writes(m) ? denied() : c.sendMessagePromise(m, ...r));
      return x.bind(c);
    } });
    v.callApi = () => Promise.reject(new Error("Time travel: control is off"));
    this.viewCache = { live, keyName, v };
    return v;
  },
  interlock() {
    const k = this.k;
    k._message(T("You are looking at {t} – press Now to control.", { t: timeText(this.t) }));
    clearTimeout(this.spTm); this.spTm = setTimeout(() => k._message(""), 3000);
  },

  assign(t) {
    const k = this.k, now = Date.now();
    if (t != null && this.modeKey !== "day" && t >= now - 30e3) t = null;
    this.t = t;
    const hist = !!(t != null && t < now && this.hist && this.hist.size && t >= this.histFrom);
    const type = t == null ? "now" : hist ? "historyLog" : t > now ? "framtid" : "without", swap = (type === "historyLog") !== (this.type === "historyLog");
    this.type = type;
    k._timeT = hist ? t : null;
    k._timeFilter = hist ? (live) => { this.follow(live); return this.view(live, t); } : null;
    if (swap) k._timeRedraw();
    if (this.drawTm) return;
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
    if (c && k.isAdmin()) import("./clip.js").then((m) => m.openClip(k, cctv, t)).catch((e) => k._error("camera clip", e));
    if (c && k._flyTo) return k._flyTo(c.goal[0], c.goal[1], 18);
    const p = ent ? k._entPoint(ent) : room ? k._roomMiddle(room) : null;
    if (p && k._flyTo) k._flyTo(p.x, p.z, 22);
  },
  play(turnedOn) {
    clearInterval(this.st); this.st = 0;
    this.playing = !!turnedOn;
    this.el.play.setAttribute("aria-pressed", String(this.playing));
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
    else this.assign(this.t);
  },

  mow() {
    if (!this.follows || !this.hist || this.t != null) return;
    const limit = Date.now() - (this.modeKey === "7d" ? 7 : 1) * FULL_DAY;
    const card = (arr) => { const i = search(arr, limit); return i > 0 ? arr.slice(i) : arr; };
    for (const [id, arr] of this.hist) this.hist.set(id, card(arr));
    for (const [id, arr] of this.attr) this.attr.set(id, card(arr));
    this.bus = card(this.bus);
    this.histFrom = Math.max(this.histFrom, limit); this.ver++;
  },
  update() { this.follow(this.k._hassLive); if (this.whileAway) this.whileAway.update(); },

  tallyEvents() {
    HS = this.k._hass;
    const k = this.k, live = k._hassLive || k._hass, out = [];
    if (!this.hist || !live) { this.events = out; return; }
    const admin = k.isAdmin(), S = live.states, end = this.follows ? Date.now() : this.histTo;
    const personNot = new Set([...(data(k).persons_not || []), ...(k._config.persons_not || [])]);
    const nameOfRoom = (id) => { const r = k._entRoom(id), x = r && (k._room || []).find((q) => q.id === r); return x ? x.nameLabel.replace(/\s*\(.*\)\s*/, "").trim() : null; };

    const periods = (arr, active) => { const p = []; let cur = null; for (const e of arr) { const a = active(e.s); if (a && !cur) cur = { t: Math.max(e.t, this.histFrom), end: null }; else if (!a && cur) { cur.end = e.t; p.push(cur); cur = null; } } if (cur) p.push(cur); return p.filter((x) => (x.end || end) > this.histFrom); };
    const cctvP = new Map();
    const weatherId = (k._config.weather && S[k._config.weather]) ? k._config.weather : data(k).weather && S[data(k).weather] ? data(k).weather : Object.keys(S).find((e) => e.startsWith("weather."));
    for (const [id, arr] of this.hist) {
      if (haDomain(id) === "weather") {
        if (id !== weatherId) continue;
        for (const sort of Object.keys(WEATHER_STYLE)) {
          const st = WEATHER_STYLE[sort], l = [];
          for (const p of periods(arr, (v) => WEATHER_KIND[v] === sort)) { const f = l[l.length - 1]; if (f && f.end && p.t - f.end < 30 * MIN) f.end = p.end; else l.push(p); }
          for (const p of l) out.push({ t: p.t, end: p.end, saver: "weather", text: T(st.text), endText: "ceased", colour: st.colour, y: st.y, h: st.h, silent: st.silent });
        }
        continue;
      }
      const d = haDomain(id), s = S[id], dc = s && s.attributes.device_class, n = s ? nameOn(live, id) : id, ks = cameraForSensor(id);
      if (ks) { const l = cctvP.get(ks.cctv.id) || []; for (const p of periods(arr, (v) => v === "on")) l.push({ type: ks.type, ent: id, t: p.t, end: p.end }); cctvP.set(ks.cctv.id, l); }
      else if (d === "binary_sensor" && MOTION.has(dc)) {
        const room = nameOfRoom(id) || n; let last = -Infinity;
        for (const p of periods(arr, (v) => v === "on")) { if (p.t - last < 10 * MIN) { last = p.end || end; continue; } last = p.end || end; out.push({ t: p.t, saver: "motion", text: T("Motion: {a}", { a: room }), ent: id }); }
      } else if (d === "binary_sensor" && OPENING.has(dc)) {
        for (const p of periods(arr, (v) => v === "on")) out.push({ t: p.t, end: p.end, saver: "opening", text: T("{a} open", { a: n }), ent: id, endText: "was closed" });
      } else if (d === "binary_sensor" && ALARM[dc]) {
        for (const p of periods(arr, (v) => v === "on")) out.push({ t: p.t, end: p.end, saver: "alarm", text: `${T(ALARM[dc])}: ${n}`, ent: id, endText: "ended" });
      } else if (d === "lock") {
        for (const p of periods(arr, (v) => v === "unlocked" || v === "open" || v === "jammed")) out.push({ t: p.t, end: p.end, saver: "read", text: T("{a} unlocked", { a: n }), ent: id, endText: "was locked" });
      } else if (d === "cover") {
        for (const p of periods(arr, (v) => v === "open" || v === "opening")) out.push({ t: p.t, end: p.end, saver: "read", text: T("{a} open", { a: n }), ent: id, endText: "was closed" });
      } else if (d === "vacuum" || d === "lawn_mower") {
        for (const p of periods(arr, (v) => v === "cleaning" || v === "mowing")) out.push({ t: p.t, end: p.end, saver: "robot", text: T(d === "vacuum" ? "{a} cleaned" : "{a} mowed", { a: n }), ent: id, endText: "done" });
      } else if (admin && d === "person" && !personNot.has(id)) {   // who came and went: administrators only, as in "While you were away"
        let previous = null;
        for (const e of arr) {
          if (["unknown", "unavailable"].includes(e.s)) continue;
          const home = e.s === "home";
          if (previous != null && home !== previous && e.t >= this.histFrom) out.push({ t: e.t, saver: "atHome", text: home ? say("{a} came home", { a: n }) : `${say("{a} left", { a: n })}${e.s !== "not_home" ? ` (${e.s})` : ""}` });
          previous = home;
        }
      }
    }

    for (const g of k._data.roomGroups || []) {
      const ll = g.light.filter((x) => this.hist.has(x)); if (!ll.length) continue;
      const alla = []; for (const x of ll) for (const e of this.hist.get(x)) alla.push([e.t, x, e.s]);
      alla.sort((a, b) => a[0] - b[0]);
      const turnedOn = new Map(), tl = [];
      for (const [t, x, v] of alla) { const before = [...turnedOn.values()].some(Boolean); turnedOn.set(x, v === "on"); const after = [...turnedOn.values()].some(Boolean); if (before !== after) tl.push({ t, s: after ? "on" : "off" }); }
      for (const p of periods(tl, (v) => v === "on")) out.push({ t: p.t, end: p.end, saver: "light", text: T("On: {a}", { a: g.nameLabel }), room: g.room[0], endText: "off (light)" });
    }

    const sett = new Map();
    for (const e of this.bus) {
      const a = e.a || {}; if (!a.expected_time && !a.scheduled_time) continue;
      sett.set(a.scheduled_time || a.expected_time, { t: Date.parse(a.expected_time || a.scheduled_time), line: a.line, against: a.direction || a.destination, setting: !!a.canceled });
    }
    for (const b of sett.values()) if (b.t >= this.histFrom && b.t <= end) out.push({ t: b.t, saver: "bus", text: `${say("Bus {l}", { l: b.line || "" })} ${say("to {a}", { a: b.against || "" })}${b.setting ? ` – ${say("cancelled")}` : ""}`.replace(/\s+/g, " ") });

    for (const [kid, l] of cctvP) {
      const c = camera(k, kid), spec = l.filter((p) => p.type !== "motion");
      const chosen = l.filter((p) => p.type !== "motion" || !spec.some((q) => q.t <= (p.end || end) + MIN && (q.end || end) >= p.t - MIN));
      chosen.sort((a, b) => a.t - b.t || TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type));
      const last = {};
      for (const p of chosen) { if (p.t - (last[p.type] || -Infinity) < 10 * MIN) { last[p.type] = p.end || end; continue; } last[p.type] = p.end || end; out.push({ t: p.t, saver: "cctv", text: `${c.nameLabel}: ${say(TYPE_NAME[p.type])}`, ent: p.ent, cctv: kid }); }
    }
    if (admin) for (const j of this.just || []) if (j.t >= this.histFrom && j.t <= end) out.push({ t: j.t, saver: "just", text: `${T("Adjustment")}: ${j.text}`, room: j.room || undefined });
    const nl = k._networkLayer;
    if (admin && nl && nl.turnedOn && nl.timeEvents) { try { out.push(...nl.timeEvents(this, live, this.histFrom, end)); } catch (e) { console.warn("sg-hus-3d: Time Travel – the Wi-Fi track", e); } }
    out.sort((a, b) => b.t - a.t);
    this.events = out;
  },

  async readAdjustments() {
    if (!this.k.isAdmin()) { this.just = []; return; }
    try { const v = await this.k._readOut("sg_varme"); this.just = (v && Array.isArray(v.log) ? v.log : []).filter((x) => x && Number.isFinite(x.t) && typeof x.text === "string"); }
    catch (e) { this.just = []; }
    if (this.hist) { this.tallyEvents(); this.drawEverything(); }
  },

  drawEverything() { this.drawSaver(); this.drawList(); this.drawStatus(); if (this.roomDay) this.roomDay.draw(); },
  drawSaver() {
    const f = this.from, span = this.to - f, now = Date.now(), x = (t) => Math.max(0, Math.min(1000, (t - f) / span * 1000));
    const per = new Map(SAVER.map((s) => [s.id, []]));
    for (const e of this.events) if ((e.end || now) >= f && e.t <= this.to) per.get(e.saver).push(e);
    let html = "";
    for (const s of SAVER) {
      const l = per.get(s.id); if (!l.length) continue;
      // The drawn edges, so that two short events next to each other do not cover each other either. The weather has heights of its own: one kind at a time.
      const at = l.map((e) => { const a = Math.min(997, x(e.t)), b = e.end === undefined ? a + 3 : x(e.end || now); return [a, Math.max(a + 3, b)]; });
      const { row, rows } = s.id === "weather" ? { row: at.map(() => 0), rows: 1 } : packRows(at), high = rows > 1 ? rows * 7 + 1 : 12, thick = rows > 1 ? 6 : 10;
      const r = l.map((e, i) => `<rect x="${at[i][0].toFixed(1)}" y="${e.y || 1 + row[i] * 7}" width="${(at[i][1] - at[i][0]).toFixed(1)}" height="${e.h || thick}" rx="1.5"${e.colour ? ` fill="${e.colour}"` : ""}/>`).join("");
      html += `<span>${s.nameLabel}</span><svg viewBox="0 0 1000 ${high}"${rows > 1 ? ` style="height:${high}px"` : ""} aria-hidden="true" preserveAspectRatio="none" fill="${s.colour}">${r}<rect class="tidnu" y="0" width="3" height="${high}" fill="#ffffff" stroke="#171512" stroke-width="1" visibility="hidden"/></svg>`;
    }
    const middle = f + span / 2;
    html += `<span></span><div class="tidskala"><span>${timeText(f)}</span><span>${timeText(middle)}</span><span>${this.modeKey === "day" ? timeText(this.to - MIN) : "now"}</span></div>`;
    this.el.saver.innerHTML = html;
    this.drawNowDash();
  },

  drawNowDash() {
    const t = this.t, x = t == null ? null : Math.max(0, Math.min(997, (t - this.from) / (this.to - this.from) * 1000 - 1.5));
    for (const r of this.el.saver.querySelectorAll(".tidnu")) { r.setAttribute("visibility", x == null ? "hidden" : "visible"); if (x != null) r.setAttribute("x", x.toFixed(1)); }
  },
  drawList() {
    HS = this.k._hass;
    const now = Date.now(), alla = this.events.filter((e) => e.saver !== "bus" && !e.silent && (e.end || now) >= this.from && e.t <= this.to);

    const saver = SAVER.filter((s) => s.id === this.filter || alla.some((e) => e.saver === s.id)), fs = saver.map((s) => s.id).join(",");
    if (fs !== this.blanketSig) {
      this.blanketSig = fs;
      this.el.blanket.innerHTML = `<option value="">${T("all tracks")}</option>` + saver.map((s) => `<option value="${s.id}">${esc(s.nameLabel)}</option>`).join("");
      this.el.blanket.value = this.filter;
    }
    const l = this.filter ? alla.filter((e) => e.saver === this.filter) : alla, max = this.show;

    const sig = `${this.hist == null}|${this.filter}|${max}|${l.length}|${l.slice(0, max).map((e) => e.t + "-" + (e.end || "")).join(",")}`;
    if (sig === this.listSig) return;
    this.listSig = sig;
    const f = this.k.shadowRoot.activeElement, focus = f && this.el.ul.contains(f) ? f.dataset.t + "|" + (f.dataset.ent || f.dataset.rum || "") : null;
    this.el.sum.textContent = this.hist == null ? T("Events (loading …)") : T("Events ({n})", { n: l.length });
    this.el.ul.innerHTML = l.slice(0, max).map((e) => {
      const time = e.end === undefined ? timeText(e.t) : `${timeText(e.t)}–${e.end ? kl(e.end) : T("now")} (${lengthM((e.end || now) - e.t)}${e.end ? "" : T(", ongoing")})`;
      const sp = T((SAVER.find((s) => s.id === e.saver) || { nameLabel: "Adjustment" }).nameLabel);
      return `<li><button type="button" class="ovpost" data-t="${e.t}"${e.ent ? ` data-ent="${esc(e.ent)}"` : ""}${e.room ? ` data-rum="${esc(e.room)}"` : ""}${e.cctv ? ` data-kam="${esc(e.cctv)}"` : ""}>${esc(e.text)}<span class="kat">${time} · ${sp}</span></button></li>`;
    }).join("") || '<li class="ovs">No events in this interval.</li>';
    const remaining = l.length - max;
    this.el.multi.hidden = remaining <= 0;
    this.el.multi.textContent = say("Show {n} more ({m} left)", { n: Math.min(20, Math.max(0, remaining)), m: Math.max(0, remaining) });
    if (focus) { const b = [...this.el.ul.querySelectorAll("button")].find((x) => x.dataset.t + "|" + (x.dataset.ent || x.dataset.rum || "") === focus); (b || this.el.itemList.querySelector("summary")).focus(); }
  },
  drawStatus() {
    HS = this.k._hass;
    const now = Date.now(), t = this.t, el = this.el;
    let txt;
    if (t == null && this.errorText) txt = `<b>${T("Time travel")}</b> – ${T("now")} <span class="ovs">· ${this.errorText}</span>`;
    else if (t == null) txt = `<b>${T("Time travel")}</b> – ${T("now")} <span class="ovs">· ${T("drag the slider or tap an event")}</span>`;
    else {
      const when = `${new Date(t).toLocaleDateString(loc(), { weekday: "long", day: "numeric", month: "long" })} ${kl(t)}`;
      const what = this.type === "historyLog" ? `${sinceText(now - t)} · ${T("lights, doors and locks as they were")}${this.modeKey === "7d" ? T(" (light colours approximate)") : ""} · ${T("controls are off")}`
        : this.type === "framtid" ? T("future: only the sun and shadows, the house shows as now")
        : this.errorText ? this.errorText : this.hist == null ? T("loading the history …") : T("no history for that time: only the sun and shadows, the house shows as now");
      txt = `<b>${T("Time travel")}</b> – ${T("showing {a}", { a: when })} <span class="ovs">${T("(not now)")}</span> <span class="ovs">· ${what}</span>`;
    }
    if (txt !== this.stHtml) { el.st.innerHTML = txt; this.stHtml = txt; }
    this.rad.classList.toggle("bakat", t != null);
    if (t != null) this.openUp(true);
    this.drawNowDash(); if (this.roomDay && this.modeKey === "7d") this.roomDay.draw();   // another day
    el.now.hidden = t == null;
    this.marker.hidden = t == null;
    if (t != null) this.marker.firstElementChild.textContent = `${T("Time travel")} · ${timeText(t, now)}`;
    const v = t == null ? Number(el.reg.max) : Math.round((t - this.from) / MIN);
    if (Number(el.reg.value) !== v && document.activeElement !== el.reg && this.k.shadowRoot.activeElement !== el.reg) el.reg.value = v;
    HS = this.k._hass; const lang = (ms) => `${new Date(ms).toLocaleDateString(loc(), { weekday: "long", day: "numeric", month: "long" })} ${kl(ms)}`;
    el.reg.setAttribute("aria-valuetext", t == null ? (this.modeKey === "day" ? lang(this.from + Number(el.reg.value) * MIN) : T("now")) : lang(t));
  },

  stop() {
    const k = this.k; if (!k) return;
    this.halted = true; if (this.whileAway) this.whileAway.stop(); this.whileAway = this.roomDay = null;
    clearInterval(this.tm); clearInterval(this.st); clearTimeout(this.waitTm); clearTimeout(this.withTm);
    if (this.spTm) { clearTimeout(this.spTm); k._message(""); }
    if (this.drawTm) cancelAnimationFrame(this.drawTm);
    this.nr = (this.nr || 0) + 1;
    k._timeFilter = null; k._timeT = null; k._sunTime = this.sunTime0;
    if (this.ownSun) { k._sunExt = null; k._sunReal = false; }
    const sm = k._fn && k._fn.activeOnes.get("sun"); if (sm && sm.tick && sm.g) sm.tick();
    if (this.marker) this.marker.remove();
    k._ovTakeAway("time");
    k._timeRedraw();
    if (k._scen) k._apply();
  },
};
