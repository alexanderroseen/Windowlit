








import { esc, number, data, textSign, tagSign, release, direction, THREE, character, sprite, cloth } from "../overview.js";
import { hhmm, t as tr } from "./lang.js";
import { saverError } from "./commands.js";
import { obstacle, isObscured } from "./rays.js";
import { sunMode } from "./sun.js";
import { mainKind } from "./system/heat-sources.js";
import { deltaHome, fromC, limitWords } from "./home-units.js";   // the statistics are fetched in °C, and written in the unit of the home

export const KEY = "sg_varme";
const H = 3600e3, FULL_DAY = 24 * H;
export const HEAT_TYPE = { floor: "underfloor heating", element: "radiator", electricHeater: "electric heater", none: "no heating of its own" };
const isType = (x) => typeof x === "string" && Object.prototype.hasOwnProperty.call(HEAT_TYPE, x);

export const HEAT_SOURCE = { district: ["District heating", "district heating"], heatpump: ["Heat pump", "the heat pump"], boiler: ["Boiler (wood, pellets, oil or gas)", "the boiler"], electric: ["Electric boiler", "the electric boiler"] };
/** What the radiators run on: chosen under Heat balance, else what is confirmed in the list of systems. */
export const sourceWord = (v, card) => { const sys = card && card._fn && card._fn.sys, x = sys && sys.modules && sys.modules.heat, id = (v && v.source) || (x && x.reply === "ja" && mainKind(x.sources)); return HEAT_SOURCE[id] ? HEAT_SOURCE[id][1] : "the heating system"; };
const MAXLOGG = 200, MAXTEXT = 200;


export function normal(v) {
  v = v && typeof v === "object" && !Array.isArray(v) ? Object.assign({}, v) : {};
  if (!v.heat || typeof v.heat !== "object" || Array.isArray(v.heat)) v.heat = {};
  v.heat = Object.fromEntries(Object.entries(v.heat).filter(([, t]) => isType(t)));
  v.notIsOpened = Array.isArray(v.notIsOpened) ? v.notIsOpened.filter((x) => typeof x === "string") : [];
  if (!Array.isArray(v.log)) v.log = [];
  v.log = v.log.filter((x) => x && Number.isFinite(x.t) && x.t > 1.5e12 && typeof x.text === "string").map((x) => { const y = { t: x.t, text: x.text.slice(0, MAXTEXT) }; if (typeof x.room === "string") y.room = x.room; return y; });
  if (Array.isArray(v.sensor)) v.sensor = v.sensor.filter((g) => g && Array.isArray(g.modeKey) && g.modeKey.length === 2 && g.modeKey.every(Number.isFinite));
  if (!Array.isArray(v.sensor) || !v.sensor.length) delete v.sensor;
  if (!Object.prototype.hasOwnProperty.call(HEAT_SOURCE, v.source)) delete v.source;
  if (!Number.isFinite(v.goal) || v.goal < 10 || v.goal > 30) delete v.goal;
  return v;
}
export async function readHeat(card) { return normal(await card._readOut(KEY)); }

export async function saveHeat(card, others) {
  return normal(await card._others(KEY, (v) => { others(v); }, normal));
}
export const heatInfo = (card) => data(card).heat || {};
export const heatFor = (card, v, roomId) => (v && v.heat && isType(v.heat[roomId]) ? v.heat[roomId] : ((card._room || []).find((r) => r.id === roomId) || {}).heat || "element");
export const sensorList = (card, v) => (v && v.sensor && v.sensor.length ? v.sensor : heatInfo(card).sensor || []);
const nameOfRoom = (card, id) => { const r = (card._room || []).find((q) => q.id === id); return r ? r.nameLabel : id || tr(card._hass, "unknown room"); };
const cardName = (n) => String(n || "").replace(/\s*\(.*\)\s*/, "").trim();
const plus = (h, c) => { const d = deltaHome(h, c); return (d > 0.04 ? "+" : "") + number(d) + "°"; };
const date = (t) => new Date(t).toLocaleDateString(globalThis.sgLoc || "sv-SE", { day: "numeric", month: "short" }).replace(/\.$/, "") + " " + hhmm(null, t);
const average = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);


const SCALE = [[-2.5, 0x4a8cff], [-1.2, 0x3fc6c0], [-0.5, 0x46c46e], [0.5, 0x46c46e], [1.4, 0xffd23d], [2.5, 0xff6a3d]];
function deviationColor(d) {
  if (d <= SCALE[0][0]) return new THREE.Color(SCALE[0][1]);
  for (let i = 1; i < SCALE.length; i++) { const [t1, c1] = SCALE[i], [t0, c0] = SCALE[i - 1]; if (d <= t1) return new THREE.Color(c0).lerp(new THREE.Color(c1), (d - t0) / (t1 - t0)); }
  return new THREE.Color(SCALE[SCALE.length - 1][1]);
}


function sensorSprite(suggestion) {
  const c = cloth();
  const x = c.getContext("2d");
  x.beginPath(); x.arc(64, 64, 52, 0, Math.PI * 2); x.fillStyle = suggestion ? "rgba(23,21,18,.75)" : "rgba(23,21,18,.94)"; x.fill();
  x.lineWidth = 9; x.strokeStyle = suggestion ? "#efe4d0" : "#ffffff"; if (suggestion) x.setLineDash([14, 10]); x.stroke(); x.setLineDash([]);
  x.fillStyle = suggestion ? "#efe4d0" : "#ff8a5c"; x.strokeStyle = "#ffffff"; x.lineWidth = 4;
  x.beginPath(); x.moveTo(56, 34); x.arc(64, 34, 8, Math.PI, 0); x.lineTo(72, 78); x.lineTo(56, 78); x.closePath(); x.fill(); x.stroke();
  x.beginPath(); x.arc(64, 86, 14, 0, Math.PI * 2); x.fill(); x.stroke();
  const tex = character(c);
  const sp = sprite(tex);
  sp.renderOrder = 26; sp.scale.set(0.9, 0.9, 1);
  return sp;
}

export class Balans {
  constructor(climate) {
    this.kl = climate; this.k = climate.k; this.fullDay = 7; this.cache = {}; this.v = normal(null);
    this.el = document.createElement("div"); this.el.className = "ovbalans";
    this.open = { room: true, sensor: true, log: false, sources: false };
    this.el.addEventListener("click", (e) => this.click(e));
    this.el.addEventListener("submit", (e) => { e.preventDefault(); if (e.target.dataset.f === "log") this.saveLog(e.target); else if (e.target.dataset.f === "sources") this.saveSources(e.target); });
    this.el.addEventListener("toggle", (e) => { if (e.target.tagName === "DETAILS" && e.target.dataset.d) this.open[e.target.dataset.d] = e.target.open; }, true);
    this.el.addEventListener("keydown", (e) => { if (e.key === "Escape" && this.moves != null) { e.stopPropagation(); this.cancelMove("The move was cancelled."); } });
    this.signs = new Map();
  }
  get admin() { return this.k.isAdmin(); }
  say(s, v) { return tr(this.k._hass, s, v); }


  async start() {
    this.status = "hamtar"; this.draw();
    try { this.v = await readHeat(this.k); } catch (e) { this.v = normal(null); this.readError = true; }
    await this.retrieve();
  }
  async retrieve() {
    const fullDay = this.fullDay, c = this.cache[fullDay];
    if (c && Date.now() - c.t < H) { this.st = c.st; this.status = "ok"; this.tally(); return this.show(); }
    this.status = "hamtar"; this.draw();
    const nr = this.retrieveNr = (this.retrieveNr || 0) + 1;
    const k = this.k, h = k._hassLive || k._hass, groups = (k._data.roomGroups || []).filter((g) => g.temp);
    try {
      if (!h || !h.callWS) throw new Error("no source");
      const r = await h.callWS({ type: "recorder/statistics_during_period", start_time: new Date(Date.now() - fullDay * FULL_DAY).toISOString(),
        statistic_ids: groups.map((g) => g.temp), period: "hour", types: ["mean", "min", "max"], units: { temperature: "°C" } });
      const st = {};
      for (const g of groups) st[g.id] = ((r && r[g.temp]) || []).map((x) => ({ t: typeof x.start === "number" ? x.start : Date.parse(x.start), m: x.mean })).filter((x) => Number.isFinite(x.m) && Number.isFinite(x.t));
      this.cache[fullDay] = { t: Date.now(), st };
      if (nr !== this.retrieveNr || fullDay !== this.fullDay) return;
      this.st = st; this.status = "ok";
    } catch (e) {
      console.warn("sg-hus-3d: could not fetch the statistics", e);
      if (nr !== this.retrieveNr || fullDay !== this.fullDay) return;
      this.st = null; this.status = "error";
    }
    this.tally(); this.show();
  }

  legend() { const h = this.k._hass, s = "Blue = colder than target · green = within ±0.5° · yellow/red = warmer. Uncoloured = no thermometer."; return limitWords(h, s, true) === s ? s : esc(limitWords(h, tr(h, s), true)); }
  tally() {
    const k = this.k, about = heatInfo(k), not = new Set(data(k).climate_not || []);
    this.goal = Number.isFinite(this.v.goal) ? this.v.goal : Number.isFinite(about.goal) ? about.goal : 22.5;
    this.room = (k._data.roomGroups || []).map((gr) => {
      const types = {}; for (const r of gr.room) (types[heatFor(k, this.v, r)] ||= []).push(r);
      const x = { gr, types, finns: !!gr.temp, not: not.has(gr.id) };
      const l = this.st && this.st[gr.id];
      if (l && l.length) {
        x.average = average(l.map((p) => p.m)); x.fullDay = l.length / 24;
        const night = l.filter((p) => new Date(p.t).getHours() < 6); x.night = night.length >= 12 ? average(night.map((p) => p.m)) : null;
        const per = {}; for (const p of l) (per[new Date(p.t).toDateString()] ||= []).push(p.m);
        const dm = Object.values(per).filter((a) => a.length >= 12).map(average), mm = average(dm);
        x.spread = dm.length > 1 ? Math.sqrt(average(dm.map((v) => (v - mm) ** 2))) : null;
        x.deviation = x.average - this.goal;
      }
      x.isAssessed = x.average != null && x.fullDay >= 3;

      x.remote = !x.not && !!(types.floor || types.element);
      return x;
    });
    const r = this.room.filter((x) => x.isAssessed && x.remote);
    this.section = r.length ? average(r.map((x) => x.average)) : null;
  }
  group(roomId) { const g = this.k._roomGroup && this.k._roomGroup[roomId]; return g && this.room && this.room.find((x) => x.gr.id === g.id); }


  rad(x) {
    const T = (s, v) => tr(this.k._hass, s, v), t = x.types, only = (type) => Object.keys(t).length === 1 && t[type];
    if (!x.finns) return { text: T("no thermometer – can't be assessed"), card: "no thermometer" };
    if (x.average == null) return { text: T("no statistics yet"), card: "no statistics" };
    if (!x.isAssessed) return { text: T(x.fullDay === 1 ? "too little data ({n} day) – at least 3 days are needed" : "too little data ({n} days) – at least 3 days are needed", { n: number(x.fullDay, 1) }), card: "too little data" };
    if (x.not) return { text: T("not counted (sauna/unheated)"), card: "not counted" };
    if (only("electricHeater")) return { text: T("electric heater – not controlled by {a}; not counted in the house average", { a: T(sourceWord(this.v, this.k)) }), card: "electric heater" };
    const d = x.deviation, nightCold = x.night != null && x.night < x.average - 0.5;
    if (Math.abs(d) <= 0.5) return { text: T("balanced"), card: "balanced" };
    const floor = !!t.floor, el = !!t.element;
    if (d > 0) {
      if (floor) return { text: T("underfloor heating: turn down the room thermostat (is it at max?)") + (el ? " · " + T("radiator: turn down one step") : ""), card: "too warm" };
      if (el) return { text: T("radiator: turn the thermostat down one step"), card: "too warm" };
      return { text: T("no heating of its own – warmed by the surrounding rooms"), card: "too warm" };
    }
    const night = nightCold ? T("coldest at night ({n}°)", { n: number(fromC(this.k._hass, x.night)) }) + " · " : "";
    if (el) return { text: night + T("radiators: open the thermostat fully; if that does not help it is the sensor's location or too low a supply temperature"), card: "too cold" };
    if (floor) return { text: night + T("floor heating: turn up the room thermostat"), card: "too cold" };
    return { text: night + T("no heat of its own – gets heat from the surrounding rooms"), card: "too cold" };
  }
  sourcesText(x) {
    return Object.entries(x.types).map(([type, room]) => `${tr(this.k._hass, HEAT_TYPE[type])}${Object.keys(x.types).length > 1 || room.length < x.gr.room.length ? ` (${room.map((r) => cardName(nameOfRoom(this.k, r))).join(", ")})` : ""}`).join(" · ");
  }


  sensor() { return sensorList(this.k, this.v).map((g) => Object.assign({}, g, { room: this.k._roomAt(g.modeKey[0], g.modeKey[1]) ? this.k._roomAt(g.modeKey[0], g.modeKey[1]).id : g.room })); }
  whatSer() {
    const T = (s, v) => tr(this.k._hass, s, v), gl = this.sensor(); if (!gl.length) return esc(T("No sensor placed."));
    const ser = gl.map((g) => ({ g, x: this.group(g.room) }));
    const nameLabel = ser.map((s) => cardName(nameOfRoom(this.k, s.g.room))).join(T(" and "));
    const including = ser.filter((s) => s.x && s.x.isAssessed);
    if (!including.length) return esc(T("Sensor in {a}: the room has no thermometer with statistics – put a thermometer next to the sensor for a week to see what it sees.", { a: nameLabel }));
    const gv = average(including.map((s) => s.x.average)), out = [];
    const cold = this.room.filter((x) => x.isAssessed && x.remote).sort((a, b) => a.average - b.average)[0];
    let t = T(gl.length > 1 ? "Sensors in {a} read an average of {n}°" : "Sensor in {a} reads {n}°", { a: nameLabel, n: number(fromC(this.k._hass, gv)) });
    if (including.length < gl.length) t += " " + T(including.length === 1 ? "(only {n} of {m} has a thermometer)" : "(only {n} of {m} have thermometers)", { n: including.length, m: gl.length });
    if (this.section != null) { const d = gv - this.section; out.push(T(Math.abs(d) < 0.3 ? "near the house average ({m}°)" : d > 0 ? "{n}° warmer than the house average ({m}°)" : "{n}° colder than the house average ({m}°)", { n: number(deltaHome(this.k._hass, Math.abs(d))), m: number(fromC(this.k._hass, this.section)) })); }
    if (cold && !including.some((s) => s.x === cold)) out.push(T("{n}° warmer than {a} ({m}°)", { n: number(deltaHome(this.k._hass, gv - cold.average)), a: cold.gr.nameLabel, m: number(fromC(this.k._hass, cold.average)) }));
    t += out.length ? ", " + out.join(T(" and ")) : "";
    if (this.section != null && gv - this.section > 0.5) t += ". " + T("The controller thinks the house is warmer than it is and cuts the heat too early → rooms with radiators get cold.");
    else if (this.section != null && gv - this.section < -0.5) t += ". " + T("The controller thinks the house is colder than it is and heats too much.");
    else t += ". " + T("The sensor follows the house well.");
    return esc(t);
  }

  candidates() {
    if (this.section == null) return [];
    const not = new Set(heatInfo(this.k).not_sensor || ["badrum", "sovrum", "kitchen", "wc"]);
    return this.room.filter((x) => x.isAssessed && x.remote && !x.gr.room.some((r) => not.has(r)) && !x.types.floor && !x.types.electricHeater)
      .map((x) => ({ x, score: Math.abs(x.average - this.section) + 0.5 * (x.spread || 0) })).sort((a, b) => a.score - b.score);
  }



  async simulate() {
    const nr = this.simNr = (this.simNr || 0) + 1;
    try { await this.simulate1(nr); }
    catch (e) { console.error("sg-hus-3d: solsimuleringen", e); this.simError = "Sun simulation failed."; }
    finally { if (nr === this.simNr) { this.simulating = null; if (this.active) this.show(); } }
  }
  async simulate1(nr) {
    const k = this.k, geo = data(k).geo; if (!geo) { this.simError = "The house location is missing (omgivning.geo)."; return this.show(); }
    this.simulating = 0; this.simDisplayed = 0; this.simT = performance.now(); this.show();

    const B = k._objBox(), fon = [], wall = [], occ = obstacle(k);
    for (const [n, b] of B) { if (/^(fonster_|altandorr_)/.test(n)) fon.push(b.clone().expandByScalar(0.05)); else if (/^vagg_/.test(n)) wall.push(b.clone().expandByScalar(0.06)); }
    const about = heatInfo(k), km = typeof about.fireplace === "string" ? k._itemsMiddle(about.fireplace) : null, fireplace = km ? [km.x, km.z] : Array.isArray(about.fireplace) ? about.fireplace : null, stay = new Set(about.stay || ["tv", "allrum", "matsal", "relax", "omkl", "kontor"]);
    const pkt = [], v3 = new THREE.Vector3();
    for (const r of k._room) {
      if (!stay.has(r.id) || !r.box || heatFor(k, this.v, r.id) === "electricHeater") continue;
      const [x0, z0, x1, z1] = r.box, edges = [[x0, z0, x1, z0, 0, -1], [x0, z1, x1, z1, 0, 1], [x0, z0, x0, z1, -1, 0], [x1, z0, x1, z1, 1, 0]];
      for (const [ax, az, bx, bz, nx, nz] of edges) {
        const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.floor((L - 0.8) / 0.5));
        for (let i = 0; i <= n; i++) {
          const f = (0.4 + i * (L - 0.8) / Math.max(1, n)) / L, wx = ax + (bx - ax) * f, wz = az + (bz - az) * f;
          const out = k._roomAt(wx + nx * 0.4, wz + nz * 0.4); if (!out || out.id === r.id) continue;
          if (!wall.some((b) => b.containsPoint(v3.set(wx, 1.6, wz)))) continue;
          const x = wx - nx * 0.15, z = wz - nz * 0.15;
          let fonDist = Infinity; for (const b of fon) fonDist = Math.min(fonDist, b.distanceToPoint(v3.set(x, 1.0, z)));
          pkt.push({ x, z, room: r.id, against: out.id, sun: 0, fonDist, fireplaceDist: fireplace ? Math.hypot(x - fireplace[0], z - fireplace[1]) : Infinity });
        }
      }
    }
    const dirs = [], isIt = new Date().getFullYear();
    for (let d = 0; d < 365; d += 14) for (let m = 0; m < 1440; m += 30) {
      const t = new Date(isIt, 0, 4 + d, 0, m), s = sunMode(t, geo.lat, geo.lon); if (s.elev < 2) continue;
      const [rx, rz] = direction(k, s.az), c = Math.cos(s.elev * Math.PI / 180);
      dirs.push(new THREE.Vector3(rx * c, Math.sin(s.elev * Math.PI / 180), rz * c));
    }
    const ray = new THREE.Ray(), p = new THREE.Vector3();
    for (let i = 0; i < pkt.length; i++) {
      const q = pkt[i]; p.set(q.x, 1.6, q.z);
      for (const d of dirs) {
        ray.set(p, d);
        if (!fon.some((b) => ray.intersectsBox(b))) continue;
        if (!isObscured(occ, ray)) q.sun += 7;
      }
      if (performance.now() - this.simT > 12) {
        const pr = Math.round(i / pkt.length * 100); if (pr - this.simDisplayed >= 25) { this.simDisplayed = pr; this.simulating = pr; this.showStatus(); }
        await new Promise((r) => setTimeout(r, 0)); this.simT = performance.now(); if (!this.active || nr !== this.simNr) return;
      }
    }
    if (nr !== this.simNr) return;
    this.sim = pkt; this.simulating = null;
    const bra = pkt.filter((q) => q.fonDist >= 1.2 && q.fireplaceDist >= 2.5);
    const roomScore = (q) => { const x = this.group(q.room); return x && x.isAssessed && this.section != null ? Math.abs(x.average - this.section) : 0.8; };
    const lever = new Set(["tv", "allrum", "matsal"]);
    const wall1 = new Set();
    this.bestOf = bra.sort((a, b) => a.sun - b.sun || (lever.has(b.room) - lever.has(a.room)) || roomScore(a) - roomScore(b) || b.fonDist - a.fonDist)
      .filter((q) => { const n = q.room + "|" + q.against; if (wall1.has(n)) return false; wall1.add(n); return true; }).slice(0, 3);
    const f = about.suggestion; this.atSuggestion = f ? pkt.reduce((m, q) => { const d = Math.hypot(q.x - f.modeKey[0], q.z - f.modeKey[1]); return d < 0.6 && (!m || d < m.d) ? { d, sun: q.sun } : m; }, null) : null;
    this.show();
  }


  show() { this.draw(); this.drawMap(); }
  showStatus() { const s = this.el.querySelector(".ovsim"); if (s) s.textContent = this.say("Calculating the sun on the interior walls … {n} %", { n: this.simulating }); }
  draw() {
    const adm = this.admin;
    let h = `<p class="ovs">${esc(this.say(this.k._timeT != null ? "Heat balance – deviation from the target {n}° (hourly average, last {d} days – does not follow Time travel)" : "Heat balance – deviation from the target {n}° (hourly average)", { n: number(fromC(this.k._hass, this.goal || 22.5)), d: this.fullDay }))} · `;
    h += `<span class="ovk ovk-in" role="group" aria-label="Period">${[7, 30].map((d) => `<button type="button" data-act="dygn" data-d="${d}" aria-pressed="${this.fullDay === d}">${esc(this.say("{n} days", { n: d }))}</button>`).join("")}</span></p>`;
    if (this.status === "hamtar") { h += `<p class="ovs" aria-busy="true">Fetching the statistics …</p>`; return this.assign(h); }
    if (this.status === "error") { h += `<p class="ovs"><b>Could not fetch the statistics.</b> The heat map (now) still works. <button type="button" data-act="again">Try again</button></p>` + this.sensorHtml(this.admin) + this.logHtml(this.admin); return this.assign(h); }
    h += `<div class="ovskala ovskala-avv"><i aria-hidden="true"></i><span>${this.legend()}</span></div>`;
    if (this.section != null) h += `<p class="ovs">${esc(this.say("House section (rooms with underfloor heating/radiators) {n}° · suggestion – does not replace an adjustment by the HVAC installer.", { n: number(fromC(this.k._hass, this.section)) }))}</p>`;

    const weight = (x) => (!x.isAssessed ? 3 : x.not ? 2 : x.remote ? 0 : 1);
    const sort = [...this.room].sort((a, b) => weight(a) - weight(b) || (weight(a) < 2 ? Math.abs(b.deviation) - Math.abs(a.deviation) : 0) || a.gr.nameLabel.localeCompare(b.gr.nameLabel, "sv"));
    const entry = (x) => { const r = this.rad(x); return `<li><button type="button" class="ovpost" data-act="room" data-g="${esc(x.gr.id)}">${esc(x.gr.nameLabel)}${x.isAssessed && !x.not ? ` ${plus(this.k._hass, x.deviation)}` : ""}<span class="kat">${esc(r.text)} · ${esc(this.sourcesText(x))}</span></button></li>`; };
    h += `<details class="ovlista" data-d="room"${this.open.room ? " open" : ""}><summary>${esc(this.say("Rooms ({n} assessed)", { n: this.room.filter((x) => x.isAssessed).length }))}</summary><ul>${sort.map(entry).join("")}</ul>`;
    if (adm) h += `<button type="button" data-act="sources" aria-expanded="${this.open.sources}">Heat sources…</button>` + (this.open.sources ? this.sourcesForm() : "");
    h += `</details>`;
    h += this.sensorHtml(adm) + this.logHtml(adm);
    if (this.readError) h += `<p class="ovs">Could not read the heating settings in HA – default is used.</p>`;
    this.assign(h);
  }
  assign(h) {
    if (h === this.html) return;
    const current = this.k.shadowRoot.activeElement, focus = current && this.el.contains(current) ? (current.dataset.act || current.name || current.tagName) + "|" + (current.dataset.g || current.dataset.d || current.dataset.i || "") : null;
    const values = {}; for (const i of this.el.querySelectorAll("input,select")) if (i.name) values[i.name] = i.value;
    this.el.innerHTML = h; this.html = h;
    for (const [n, v] of Object.entries(values)) { const i = this.el.querySelector(`[name="${n}"]`); if (i && i.dataset.behall !== "0") i.value = v; }
    if (focus) { const el = [...this.el.querySelectorAll("button,summary,input,select")].find((x) => (x.dataset.act || x.name || x.tagName) + "|" + (x.dataset.g || x.dataset.d || x.dataset.i || "") === focus); if (el) el.focus(); }
  }
  sourcesForm() {
    const k = this.k, notK = new Set(heatInfo(k).not_source || data(k).climate_not || []), room = (k._room || []).filter((r) => r.box && !notK.has(r.id));
    return `<form class="ovform" data-f="sources" aria-label="Heat source per room"><label>The heat comes from<select name="source"><option value="">Don't know</option>${Object.entries(HEAT_SOURCE).map(([t, n]) => `<option value="${t}"${this.v.source === t ? " selected" : ""}>${n[0]}</option>`).join("")}</select></label>${room.map((r) => `<label>${esc(r.nameLabel)}<select name="v_${esc(r.id)}">${Object.entries(HEAT_TYPE).map(([t, n]) => `<option value="${t}"${heatFor(k, this.v, r.id) === t ? " selected" : ""}>${n}</option>`).join("")}</select></label>`).join("")}` +
      `<span class="ovk"><button type="submit">Save</button><button type="button" data-act="kallorStd">As in the model</button></span></form>`;
  }
  sensorHtml(adm) {
    const gl = this.sensor(), about = heatInfo(this.k);
    let h = `<details class="ovlista" data-d="sensor"${this.open.sensor ? " open" : ""}><summary>${esc(this.say(gl.length === 1 ? "Sensor ({n})" : "Sensors ({n})", { n: gl.length }))}</summary>`;
    h += `<p><b>Sensor readings:</b> ${this.whatSer()}</p>`;
    const known = this.candidates();
    h += `<p><b>Best place</b> <span class="ovs">(suggestion)</span>: `;
    if (known.length) h += esc(this.say("Rooms that best match the house average: {a}.", { a: known.slice(0, 3).map((c) => this.say(c.x.spread != null ? "{a} ({d} from average, varies ±{n}°/day)" : "{a} ({d} from average)", { a: c.x.gr.nameLabel, d: plus(this.k._hass, c.x.average - this.section), n: number(deltaHome(this.k._hass, c.x.spread || 0)) })).join(", ") })) + " ";
    if (about.suggestion) h += esc(this.say("Chosen location: {a}.", { a: about.suggestion.nameLabel })) + " " + esc(about.suggestion.rationale || "");
    h += `</p>`;
    if (this.simulating != null) h += `<p class="ovs ovsim" role="status" aria-busy="true">${esc(this.say("Calculating the sun on the interior walls … {n} %", { n: this.simulating }))}</p>`;
    else if (this.sim) {
      h += `<p class="ovs">${esc(this.say(this.sim.length === 1 ? "The sun on the interior walls ({n} point 1.6 m up, hours of direct sun per year, estimated): green dot = no sun, yellow/red = sun. Best (no sun, ≥ 1.2 m from windows, ≥ 2.5 m from the stove):" : "The sun on the interior walls ({n} points 1.6 m up, hours of direct sun per year, estimated): green dot = no sun, yellow/red = sun. Best (no sun, ≥ 1.2 m from windows, ≥ 2.5 m from the stove):", { n: this.sim.length }))}</p><ul>` +
        (this.atSuggestion ? `<li class="ovs">${esc(this.say(this.atSuggestion.sun ? "At the decided place: ~{n} h of direct sun per year (low winter sun through the window) – consider placing it further in or on a wall without sun." : "At the decided place: no direct sun.", { n: this.atSuggestion.sun }))}</li>` : "") +
        this.bestOf.map((q, i) => `<li><button type="button" class="ovpost" data-act="bast" data-i="${i}">${esc(this.say("{a}, the wall facing {b}", { a: cardName(nameOfRoom(this.k, q.room)), b: cardName(nameOfRoom(this.k, q.against)) }))}<span class="kat">${esc(this.say(q.sun ? "~{n} h sun/year" : "no direct sun", { n: q.sun }))} · ${esc(this.say("{n} m from window", { n: number(q.fonDist) }))} · ${Number.isFinite(q.fireplaceDist) ? esc(this.say("{n} m from the stove", { n: number(q.fireplaceDist) })) : ""}</span></button>${adm ? `<button type="button" data-act="hit" data-i="${i}" aria-label="${esc(this.say("Place the sensor here: {a}", { a: cardName(nameOfRoom(this.k, q.room)) }))}">Place the sensor here</button>` : ""}</li>`).join("") + `</ul>`;
    } else h += `<button type="button" data-act="sim">Calculate the sun on the walls</button>`;
    if (this.simError) h += `<p class="ovs">${esc(this.simError)}</p>`;
    if (adm) {
      h += `<ul>${gl.map((g, i) => `<li class="ovs">${esc(g.nameLabel || this.say("Sensor"))} – ${esc(nameOfRoom(this.k, g.room))} <span class="ovk ovk-in"><button type="button" data-act="relocate" data-i="${i}" aria-pressed="${this.moves === i}">${this.moves === i ? "Tap in 3D … (Cancel)" : "Move in 3D"}</button>${about.suggestion ? `<button type="button" data-act="tillForslag" data-i="${i}">To the decided place</button>` : ""}${gl.length > 1 ? `<button type="button" data-act="takeAway" data-i="${i}" aria-label="${esc(g.nameLabel ? this.say("Remove {a}", { a: g.nameLabel }) : this.say("Remove sensor"))}">Remove</button>` : ""}</span></li>`).join("")}</ul>`;
      h += `<span class="ovk"><button type="button" data-act="fresh">Add sensor</button></span><p class="ovs">Several sensors: the controller regulates on the average ("Room average"). Moving the symbol is written to the adjustment log.</p>`;
    }
    return h + `</details>`;
  }

  beforeAfter(e) {
    const st = (this.cache[30] || this.cache[7] || {}).st; if (!st) return "";
    const x = e.room && this.group(e.room), id = x && x.finns ? x.gr.id : null;
    const series = (fr, ti) => {
      if (id) { const l = (st[id] || []).filter((p) => p.t >= fr && p.t < ti); return l.length >= 24 ? average(l.map((p) => p.m)) : null; }
      const v = this.room.filter((r) => r.remote && st[r.gr.id]).map((r) => { const l = st[r.gr.id].filter((p) => p.t >= fr && p.t < ti); return l.length >= 24 ? average(l.map((p) => p.m)) : null; }).filter((v) => v != null);
      return v.length ? average(v) : null;
    };
    const before = series(e.t - 3 * FULL_DAY, e.t), afterFullDay = (Date.now() - e.t) / FULL_DAY;
    if (before == null) return esc(this.say("before/after: no statistics from before (choose 30 days)"));
    if (afterFullDay < 3) return esc(this.say("before {n}° · after: waiting ({k} of 3 days)", { n: number(fromC(this.k._hass, before)), k: number(Math.max(0, afterFullDay), 1) }));
    const after = series(e.t, e.t + 3 * FULL_DAY);
    return esc(after == null ? this.say("before/after: too little data afterwards") : this.say(id ? "{a}: before {n}° → after {m}° ({d})" : "house: before {n}° → after {m}° ({d})", { a: id ? x.gr.nameLabel : "", n: number(fromC(this.k._hass, before)), m: number(fromC(this.k._hass, after)), d: plus(this.k._hass, after - before) }));
  }
  logHtml(adm) {
    const l = [...this.v.log].sort((a, b) => b.t - a.t), show = l.slice(0, 10);
    let h = `<details class="ovlista" data-d="log"${this.open.log ? " open" : ""}><summary>${esc(this.say("Adjustments ({n})", { n: l.length }))}</summary>`;
    if (adm) h += `<form class="ovform" data-f="log" aria-label="New adjustment"><label>What changed? <input name="text" type="text" maxlength="${MAXTEXT}" required placeholder="Bathroom: turn the floor thermostat down one notch"></label>` +
      `<label>Room <select name="room"><option value="">Whole house</option>${(this.k._room || []).filter((r) => r.box).map((r) => `<option value="${esc(r.id)}">${esc(r.nameLabel)}</option>`).join("")}</select></label><span class="ovk"><button type="submit">Save</button></span></form>`;
    h += show.length ? `<ul>${show.map((e) => `<li class="ovs"><b>${date(e.t)}</b> ${esc(e.text)}${e.room && !e.text.includes(cardName(nameOfRoom(this.k, e.room))) ? ` <span>(${esc(cardName(nameOfRoom(this.k, e.room)))})</span>` : ""}<br><span>${this.beforeAfter(e)}</span>${adm ? ` <button type="button" data-act="taBortLogg" data-t="${e.t}" aria-label="${esc(this.say("Remove the adjustment {k}", { k: date(e.t) }))}">Remove</button>` : ""}</li>`).join("")}</ul>` : `<p class="ovs">No adjustments yet. Write what you change – one room at a time, 2–3 days apart – so the effect shows here and in Time travel.</p>`;
    if (l.length > 10) h += `<p class="ovs">The 10 latest are shown; all are in Time travel (the Adjustments track).</p>`;
    return h + `</details>`;
  }


  drawMap() {
    const k = this.k; if (!k._scen || !this.active) return;
    if (!this.grp) { this.grp = new THREE.Group(); this.grp.name = "varmebalans"; k._scen.add(this.grp); }
    const floor = {}, remaining = new Set();
    for (const x of this.room || []) {
      floor[x.gr.id] = { c: 0, i: 0, over: true };
      if (!x.isAssessed || x.not) continue;
      const c = deviationColor(x.deviation), rows = [plus(k._hass, x.deviation)];
      if (x.night != null && Math.abs(x.night - x.average) >= 0.5) rows.push(this.say("night {d}", { d: plus(k._hass, x.night - this.goal) }));
      const keyName = rows.join("|") + c.getHexString();
      let sp = this.signs.get(x.gr.id);
      if (sp && sp.userData.keyName !== keyName) { release(sp); this.signs.delete(x.gr.id); sp = null; }
      if (!sp) {
        const p = this.kl.middle(x.gr); if (!p) continue;
        sp = tagSign(textSign(rows, { width: 320, height: rows.length > 1 ? 150 : 96, scale: 2.6, frame: "#" + c.getHexString() }), "indoor", x.gr.id);
        sp.position.copy(p); sp.userData.keyName = keyName; this.grp.add(sp); this.signs.set(x.gr.id, sp);
      }
      remaining.add(x.gr.id); floor[x.gr.id] = { c: c.getHex(), i: 0.6, over: true };
    }
    for (const id of [...this.signs.keys()]) if (!remaining.has(id)) { release(this.signs.get(id)); this.signs.delete(id); }
    const sig = JSON.stringify(floor); if (sig !== this.floorSig) { this.floorSig = sig; k._floorAssign("climate", floor); }

    if (this.gGrp) release(this.gGrp);
    this.gGrp = new THREE.Group(); this.gGrp.name = "sensor";
    const add = (modeKey, nameLabel, suggestion) => {
      const s = sensorSprite(suggestion); s.position.set(modeKey[0], 1.6, modeKey[1]); this.gGrp.add(s);
      const t = textSign([nameLabel], { width: 420, height: 84, scale: 2.1, frame: suggestion ? "#efe4d0" : "#ffffff" }); t.position.set(modeKey[0], 2.35, modeKey[1]); this.gGrp.add(t);
    };
    this.sensor().forEach((g, i, a) => add(g.modeKey, a.length > 1 ? this.say("Sensor {n}", { n: i + 1 }) : this.say("Sensor"), false));
    const f = heatInfo(k).suggestion; if (f && !this.sensor().some((g) => Math.hypot(g.modeKey[0] - f.modeKey[0], g.modeKey[1] - f.modeKey[1]) < 0.4)) add(f.modeKey, this.say("Chosen location"), true);
    if (this.sim) {
      const pos = [], col = [];
      for (const q of this.sim) { pos.push(q.x, 1.6, q.z); const c = q.sun === 0 ? new THREE.Color(0x46c46e) : q.sun < 30 ? new THREE.Color(0xffd23d) : new THREE.Color(0xff6a3d); col.push(c.r, c.g, c.b); }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
      const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.5, vertexColors: true, depthTest: false, transparent: true, toneMapped: false }));
      pts.renderOrder = 24; this.gGrp.add(pts);
      for (const q of this.bestOf || []) { const s = sensorSprite(true); s.scale.set(0.55, 0.55, 1); s.position.set(q.x, 1.6, q.z); this.gGrp.add(s); }
    }
    k._scen.add(this.gGrp); k._drawNow();
  }


  async click(e) {
    const b = e.target.closest("button"); if (!b || !this.el.contains(b)) return;
    const a = b.dataset.act, i = Number(b.dataset.i);
    if (!this.admin) return;
    if (a === "dygn") { const d = Number(b.dataset.d); if (d !== this.fullDay) { this.fullDay = d; this.html = null; await this.retrieve(); } }
    else if (a === "again") { delete this.cache[this.fullDay]; await this.retrieve(); }
    else if (a === "room") { const x = this.room.find((r) => r.gr.id === b.dataset.g), p = x && this.kl.middle(x.gr); if (p) this.k._flyTo(p.x, p.z, 14); }
    else if (a === "sources") { this.open.sources = !this.open.sources; this.draw(); if (this.open.sources) { const s = this.el.querySelector('form[data-f="sources"] select'); if (s) s.focus(); } }
    else if (a === "kallorStd") { for (const s of this.el.querySelectorAll('form[data-f="sources"] select')) { const r = this.k._room.find((q) => "v_" + q.id === s.name); if (r) s.value = r.heat || "element"; } }
    else if (a === "sim") { this.simError = null; this.simulate(); }
    else if (a === "bast" && this.bestOf[i]) this.k._flyTo(this.bestOf[i].x, this.bestOf[i].z, 9);
    else if (a === "hit" && this.bestOf[i]) await this.relocateSensor(0, [this.bestOf[i].x, this.bestOf[i].z]);
    else if (a === "tillForslag") { const f = heatInfo(this.k).suggestion; if (f) await this.relocateSensor(i, f.modeKey); }
    else if (a === "relocate") { if (this.moves === i) this.cancelMove("The move was cancelled."); else this.beginMove(i); }
    else if (a === "fresh") await this.othersSensor((l) => { const f = heatInfo(this.k).suggestion, modeKey = f ? f.modeKey : l[0].modeKey; l.push({ nameLabel: this.say("Sensor {n}", { n: l.length + 1 }), modeKey: [...modeKey], room: this.k._roomAt(modeKey[0], modeKey[1]) ? this.k._roomAt(modeKey[0], modeKey[1]).id : null }); }, "Sensor added – move it to where it sits.");
    else if (a === "takeAway") await this.othersSensor((l) => l.splice(i, 1), "The sensor is removed.");
    else if (a === "taBortLogg") await this.save((v) => { v.log = v.log.filter((x) => String(x.t) !== b.dataset.t); }, "The adjustment is removed.");
  }
  beginMove(i) {
    this.moves = i; this.draw();
    this.escL = (e) => { if (e.key === "Escape" && this.moves != null) this.cancelMove("The move was cancelled."); };
    document.addEventListener("keydown", this.escL);
    this.kl.notify("Tap where the sensor is in 3D (on the floor in the room). Esc or Cancel cancels.");
    this.k._pressHook = (e) => {
      const p = this.k._groundPoint(e, 1.6), r = p && this.k._roomAt(p.x, p.z);
      if (!r) { this.kl.notify("It is not in a room – tap inside the house. Esc cancels."); return true; }
      const n = this.moves; this.cancelMove(null); this.relocateSensor(n, [p.x, p.z]); return true;
    };
  }
  cancelMove(t) { if (this.escL) { document.removeEventListener("keydown", this.escL); this.escL = null; } this.moves = null; if (this.k._pressHook) this.k._pressHook = null; if (t) this.kl.notify(t); this.draw(); }
  async relocateSensor(i, modeKey) {
    const r = this.k._roomAt(modeKey[0], modeKey[1]), room = r ? r.id : null, l = [Math.round(modeKey[0] * 100) / 100, Math.round(modeKey[1] * 100) / 100];
    await this.othersSensor((g) => { if (!g[i]) g[i] = { nameLabel: "Sensor" }; g[i].modeKey = l; g[i].room = room; }, this.say("The sensor is now in {a}.", { a: nameOfRoom(this.k, room) }),
      { t: Date.now(), text: this.say("The sensor moved to {a}", { a: cardName(nameOfRoom(this.k, room)) }), room });
  }
  async othersSensor(others, done, log) {
    await this.save((v) => { const l = (v.sensor && v.sensor.length ? v.sensor : (heatInfo(this.k).sensor || [])).map((g) => Object.assign({}, g, { modeKey: [...g.modeKey] })); others(l); v.sensor = l; if (log) this.addLog(v, log); }, done);
  }
  addLog(v, e) { v.log.push(e); if (v.log.length > MAXLOGG) v.log = v.log.sort((a, b) => a.t - b.t).slice(-MAXLOGG); }
  async saveLog(f) {
    const text = String(f.elements.text.value || "").trim().slice(0, MAXTEXT), room = f.elements.room.value || null;
    if (!text) { this.kl.notify("Write what was changed."); f.elements.text.focus(); return; }
    await this.save((v) => this.addLog(v, Object.assign({ t: Date.now(), text }, room ? { room } : {})), "The adjustment is saved.");
    const i = this.el.querySelector('form[data-f="log"] input'), r = this.el.querySelector('form[data-f="log"] select'); if (r) r.value = ""; if (i) { i.value = ""; i.focus(); }
  }
  async saveSources(f) {
    const fresh = {};
    const std = {};
    for (const s of f.querySelectorAll("select")) { const id = s.name.slice(2), r = this.k._room.find((q) => q.id === id); if (r && isType(s.value)) { if (s.value !== (r.heat || "element")) fresh[id] = s.value; else std[id] = true; } }
    this.open.sources = false;
    const from = f.querySelector('select[name="source"]');
    await this.save((v) => { const m = Object.assign({}, v.heat, fresh); for (const id of Object.keys(std)) delete m[id]; v.heat = m; if (from) v.source = from.value; if (!v.source) delete v.source; }, "The heat sources are saved for all screens.");
    const b = this.el.querySelector('[data-act="sources"]'); if (b) b.focus();
  }
  async save(others, done) {
    try { this.v = await saveHeat(this.k, others); this.kl.notify(done); }
    catch (e) { this.kl.notify(saverError(e)); }
    this.html = null; this.tally(); this.show();
    if (this.k._fn && this.k._fn.activeOnes.get("time") && this.k._fn.activeOnes.get("time").readAdjustments) this.k._fn.activeOnes.get("time").readAdjustments();
  }

  turnedOn(rad, before) { this.active = true; rad.insertBefore(this.el, before); this.html = null; return this.start(); }
  of() {
    this.active = false; this.simNr = (this.simNr || 0) + 1; this.simulating = null; this.cancelMove(null);
    for (const sp of this.signs.values()) release(sp); this.signs.clear();
    if (this.grp) { release(this.grp); this.grp = null; }
    if (this.gGrp) { release(this.gGrp); this.gGrp = null; }
    this.floorSig = null; this.k._floorAssign("climate", null);
    this.el.remove(); this.k._drawNow();
  }
}
