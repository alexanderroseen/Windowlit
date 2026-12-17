// Värmebalans (PLAN-3D fas 3b): ett läge i Klimat inne, bara för admin. Laddas av fn/klimat.js när knappen trycks.
// - Golven färgas efter avvikelsen från målet (önskad temp, SmartVärme) över 7 eller 30 dygn – timmedel ur HA:s långtidsstatistik
//   (recorder/statistics_during_period), inte just nu. Skylt "+2,3°" per rum; listan ger ett förslag per rum utifrån värmekällan.
// - Värmekälla per rum: hus.json rum[].varme (golv|element|elelement|ingen), admin rättar i "Värmekällor…" → sg_varme.varme.
// - Givaren (fjärrvärmecentralens inomhusgivare) som symbol i 3D, "Vad givaren ser", "Bästa platsen" (statistik + solsimulering
//   på innerväggarna), admin flyttar den (tryck i 3D eller knapp). Flera givare = centralen styr på medlet.
// - Justeringslogg sg_varme.logg med före/efter (snitt 3 dygn före mot 3 dygn efter; golvvärmen är trög). Syns även i Tidsresan.
// Sanning: HA:s statistik. Härlett (och sagt som "förslag"): avvikelse, husets snitt, råd, bästa platsen. Vi styr aldrig värmen.
// Lagring sg_varme = {mal?, givare?: [{lage: [x, z], rum, namn}], varme: {rum: typ}, ejOppnas: [objekt], logg: [{t, text, rum?}]}.
import { esc, number, data, textSign, release, direction, THREE, character, sprite, cloth } from "../oversikt.js";
import { obstacle, isObscured } from "./stralar.js";
import { sunMode } from "./sol.js";

export const KEY = "sg_varme";
const H = 3600e3, FULL_DAY = 24 * H;
export const HEAT_TYPE = { floor: "golvvärme", element: "element", electricHeater: "elelement", none: "ingen egen värme" };
const isType = (x) => typeof x === "string" && Object.prototype.hasOwnProperty.call(HEAT_TYPE, x);
// SYS-5a: husets värmekälla, så att texterna inte förutsätter fjärrvärme. [namn i listan, i löpande text]
export const HEAT_SOURCE = { district: ["Fjärrvärme", "fjärrvärmen"], heatpump: ["Värmepump", "värmepumpen"], boiler: ["Panna (ved, pellets, olja eller gas)", "pannan"], electric: ["Elpanna", "elpannan"] };
export const sourceWord = (v) => (v && HEAT_SOURCE[v.source] ? HEAT_SOURCE[v.source][1] : "värmesystemet");
const MAXLOGG = 200, MAXTEXT = 200;

// ---------- lagringen (delas med fn/sensorer.js och fn/tid.js) ----------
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
// läs om → ändra → skriv (bara admin; HA nekar annars)
export async function saveHeat(card, others) {
  return normal(await card._others(KEY, (v) => { others(v); }, normal));
}
export const saverError = (e) => (/unauthor/i.test(String(e && (e.code || e.message))) ? "Bara admin kan ändra det här." : "Kunde inte spara i HA. Försök igen.");
export const heatInfo = (card) => data(card).heat || {};
export const heatFor = (card, v, roomId) => (v && v.heat && isType(v.heat[roomId]) ? v.heat[roomId] : ((card._room || []).find((r) => r.id === roomId) || {}).heat || "element");
export const sensorList = (card, v) => (v && v.sensor && v.sensor.length ? v.sensor : heatInfo(card).sensor || []);
const nameOfRoom = (card, id) => { const r = (card._room || []).find((q) => q.id === id); return r ? r.nameLabel : id || "okänt rum"; };
const cardName = (n) => String(n || "").replace(/\s*\(.*\)\s*/, "").trim();
const plus = (d) => (d > 0.04 ? "+" : "") + number(d) + "°";
const date = (t) => new Date(t).toLocaleDateString(globalThis.sgLoc || "sv-SE", { day: "numeric", month: "short" }).replace(/\.$/, "") + " " + new Date(t).toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" });
const average = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);

// avvikelse → färg: blått kallare, grönt ±0,5°, gult/rött varmare (samma som teckenförklaringen)
const SCALE = [[-2.5, 0x4a8cff], [-1.2, 0x3fc6c0], [-0.5, 0x46c46e], [0.5, 0x46c46e], [1.4, 0xffd23d], [2.5, 0xff6a3d]];
function deviationColor(d) {
  if (d <= SCALE[0][0]) return new THREE.Color(SCALE[0][1]);
  for (let i = 1; i < SCALE.length; i++) { const [t1, c1] = SCALE[i], [t0, c0] = SCALE[i - 1]; if (d <= t1) return new THREE.Color(c0).lerp(new THREE.Color(c1), (d - t0) / (t1 - t0)); }
  return new THREE.Color(SCALE[SCALE.length - 1][1]);
}

// givar-symbolen: termometer i en ring (egen form, inte bara färg). Förslaget: streckad ring.
function sensorSprite(suggestion) {
  const c = cloth();
  const x = c.getContext("2d");
  x.beginPath(); x.arc(64, 64, 52, 0, Math.PI * 2); x.fillStyle = suggestion ? "rgba(20,26,46,0.75)" : "rgba(20,26,46,0.94)"; x.fill();
  x.lineWidth = 9; x.strokeStyle = suggestion ? "#9fe0ff" : "#ffffff"; if (suggestion) x.setLineDash([14, 10]); x.stroke(); x.setLineDash([]);
  x.fillStyle = suggestion ? "#9fe0ff" : "#ff8a5c"; x.strokeStyle = "#ffffff"; x.lineWidth = 4;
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
    this.el.addEventListener("keydown", (e) => { if (e.key === "Escape" && this.moves != null) { e.stopPropagation(); this.cancelMove("Flytten avbröts."); } });
    this.signs = new Map();
  }
  get admin() { return this.k.isAdmin(); }

  // ---------- data ----------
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
      if (!h || !h.callWS) throw new Error("ingen källa");
      const r = await h.callWS({ type: "recorder/statistics_during_period", start_time: new Date(Date.now() - fullDay * FULL_DAY).toISOString(),
        statistic_ids: groups.map((g) => g.temp), period: "hour", types: ["mean", "min", "max"], units: { temperature: "°C" } });
      const st = {};
      for (const g of groups) st[g.id] = ((r && r[g.temp]) || []).map((x) => ({ t: typeof x.start === "number" ? x.start : Date.parse(x.start), m: x.mean })).filter((x) => Number.isFinite(x.m) && Number.isFinite(x.t));
      this.cache[fullDay] = { t: Date.now(), st };
      if (nr !== this.retrieveNr || fullDay !== this.fullDay) return;   // användaren hann byta period
      this.st = st; this.status = "ok";
    } catch (e) {
      console.warn("sg-hus-3d: kunde inte hämta statistiken", e);
      if (nr !== this.retrieveNr || fullDay !== this.fullDay) return;
      this.st = null; this.status = "error";
    }
    this.tally(); this.show();
  }
  // per rumsgrupp: medel, natt (00–06), dygn med data, stabilitet (spridning mellan dygnsmedel), värmekällor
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
      // räknas in i husets snitt: uppvärmt av fjärrvärmen (golv/element), inte bastu/garage, inte bara elelement
      x.remote = !x.not && !!(types.floor || types.element);
      return x;
    });
    const r = this.room.filter((x) => x.isAssessed && x.remote);
    this.section = r.length ? average(r.map((x) => x.average)) : null;
  }
  group(roomId) { const g = this.k._roomGroup && this.k._roomGroup[roomId]; return g && this.room && this.room.find((x) => x.gr.id === g.id); }

  // ---------- råd ----------
  rad(x) {
    const t = x.types, only = (type) => Object.keys(t).length === 1 && t[type];
    if (!x.finns) return { text: "ingen termometer – kan inte bedömas", card: "ingen termometer" };
    if (x.average == null) return { text: "ingen statistik ännu", card: "ingen statistik" };
    if (!x.isAssessed) return { text: `för lite data (${number(x.fullDay, 1)} dygn) – minst 3 dygn behövs`, card: "för lite data" };
    if (x.not) return { text: "räknas inte (bastu/ouppvärmt)", card: "räknas inte" };
    if (only("electricHeater")) return { text: `elelement – styrs inte av ${sourceWord(this.v)}; räknas inte in i husets snitt`, card: "elelement" };
    const d = x.deviation, nightCold = x.night != null && x.night < x.average - 0.5;
    if (Math.abs(d) <= 0.5) return { text: "i balans", card: "i balans" };
    const floor = !!t.floor, el = !!t.element;
    if (d > 0) {
      if (floor) return { text: `golvvärme: vrid ner rumstermostaten (står den på max?)${el ? " · element: dra ner ett steg" : ""}`, card: "för varmt" };
      if (el) return { text: "element: dra ner termostaten ett steg", card: "för varmt" };
      return { text: "ingen egen värme – blir varmt av rummen omkring", card: "för varmt" };
    }
    const night = nightCold ? `kallast på natten (${number(x.night)}°) · ` : "";
    if (el) return { text: `${night}element: öppna termostaten fullt; hjälper inte det är det givarens plats eller för låg framledning`, card: "för kallt" };
    if (floor) return { text: `${night}golvvärme: vrid upp rumstermostaten`, card: "för kallt" };
    return { text: `${night}ingen egen värme – får värme från rummen omkring`, card: "för kallt" };
  }
  sourcesText(x) {
    return Object.entries(x.types).map(([type, room]) => `${HEAT_TYPE[type]}${Object.keys(x.types).length > 1 || room.length < x.gr.room.length ? ` (${room.map((r) => cardName(nameOfRoom(this.k, r))).join(", ")})` : ""}`).join(" · ");
  }

  // ---------- givaren ----------
  sensor() { return sensorList(this.k, this.v).map((g) => Object.assign({}, g, { room: this.k._roomAt(g.modeKey[0], g.modeKey[1]) ? this.k._roomAt(g.modeKey[0], g.modeKey[1]).id : g.room })); }
  whatSer() {
    const gl = this.sensor(); if (!gl.length) return "Ingen givare utsatt.";
    const ser = gl.map((g) => ({ g, x: this.group(g.room) }));
    const nameLabel = ser.map((s) => cardName(nameOfRoom(this.k, s.g.room))).join(" och ");
    const including = ser.filter((s) => s.x && s.x.isAssessed);
    if (!including.length) return `Givaren i ${esc(nameLabel)}: rummet har ingen termometer med statistik – sätt en termometer bredvid givaren en vecka för att se vad den ser.`;
    const gv = average(including.map((s) => s.x.average)), out = [];
    const cold = this.room.filter((x) => x.isAssessed && x.remote).sort((a, b) => a.average - b.average)[0];
    let t = `${gl.length > 1 ? "Givarna" : "Givaren"} i ${esc(nameLabel)} ${gl.length > 1 ? "läser i medel" : "läser"} ${number(gv)}°`;
    if (including.length < gl.length) t += ` (bara ${including.length} av ${gl.length} har termometer)`;
    if (this.section != null) { const d = gv - this.section; out.push(`${Math.abs(d) < 0.3 ? "nära" : number(Math.abs(d)) + "° " + (d > 0 ? "varmare än" : "kallare än")} husets snitt (${number(this.section)}°)`); }
    if (cold && !including.some((s) => s.x === cold)) out.push(`${number(gv - cold.average)}° varmare än ${esc(cold.gr.nameLabel)} (${number(cold.average)}°)`);
    t += out.length ? ", " + out.join(" och ") : "";
    if (this.section != null && gv - this.section > 0.5) t += ". Centralen tror att huset är varmare än det är och sänker värmen för tidigt → rum med element blir kalla.";
    else if (this.section != null && gv - this.section < -0.5) t += ". Centralen tror att huset är kallare än det är och värmer för mycket.";
    else t += ". Givaren följer huset bra.";
    return t;
  }
  // kandidatrum ur statistiken: inte badrum, sovrum, kök, rum med elelement eller golvvärme, inte bastu/garage
  candidates() {
    if (this.section == null) return [];
    const not = new Set(heatInfo(this.k).not_sensor || ["badrum", "sovrum", "kitchen", "wc"]);
    return this.room.filter((x) => x.isAssessed && x.remote && !x.gr.room.some((r) => not.has(r)) && !x.types.floor && !x.types.electricHeater)
      .map((x) => ({ x, score: Math.abs(x.average - this.section) + 0.5 * (x.spread || 0) })).sort((a, b) => a.score - b.score);
  }

  // solsimulering: punkter på innerväggarna i vistelserummen 1,6 m upp; timmar direkt sol per år genom fönstren (glaset genomskinligt;
  // väggar, tak, takfot och veranda skymmer – möbler och träd räknas inte). Sol var 14:e dag var 30:e min → varje träff = 7 h.
  async simulate() {
    const nr = this.simNr = (this.simNr || 0) + 1;
    try { await this.simulate1(nr); }
    catch (e) { console.error("sg-hus-3d: solsimuleringen", e); this.simError = "Solsimuleringen misslyckades."; }
    finally { if (nr === this.simNr) { this.simulating = null; if (this.active) this.show(); } }
  }
  async simulate1(nr) {
    const k = this.k, geo = data(k).geo; if (!geo) { this.simError = "Husets läge saknas (omgivning.geo)."; return this.show(); }
    this.simulating = 0; this.simDisplayed = 0; this.simT = performance.now(); this.show();
    // skymmande delar: modellens trianglar (väggar med fönsterhål, tak, takfot, veranda …), inte glas, möbler, lampor, träd eller mark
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
          const out = k._roomAt(wx + nx * 0.4, wz + nz * 0.4); if (!out || out.id === r.id) continue;   // ytterväggar hoppas över
          if (!wall.some((b) => b.containsPoint(v3.set(wx, 1.6, wz)))) continue;                     // öppet mellan rummen (matsal–vardagsrum)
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
        if (!fon.some((b) => ray.intersectsBox(b))) continue;   // solen måste komma in genom ett fönster
        if (!isObscured(occ, ray)) q.sun += 7;
      }
      if (performance.now() - this.simT > 12) {   // ge plattan andrum var 12:e ms; status var 25:e %
        const pr = Math.round(i / pkt.length * 100); if (pr - this.simDisplayed >= 25) { this.simDisplayed = pr; this.simulating = pr; this.showStatus(); }
        await new Promise((r) => setTimeout(r, 0)); this.simT = performance.now(); if (!this.active || nr !== this.simNr) return;
      }
    }
    if (nr !== this.simNr) return;
    this.sim = pkt; this.simulating = null;
    const bra = pkt.filter((q) => q.fonDist >= 1.2 && q.fireplaceDist >= 2.5);
    const roomScore = (q) => { const x = this.group(q.room); return x && x.isAssessed && this.section != null ? Math.abs(x.average - this.section) : 0.8; };
    const lever = new Set(["tv", "allrum", "matsal"]);
    const wall1 = new Set();   // en punkt per vägg (rum + grannrum), tre väggar
    this.bestOf = bra.sort((a, b) => a.sun - b.sun || (lever.has(b.room) - lever.has(a.room)) || roomScore(a) - roomScore(b) || b.fonDist - a.fonDist)
      .filter((q) => { const n = q.room + "|" + q.against; if (wall1.has(n)) return false; wall1.add(n); return true; }).slice(0, 3);
    const f = about.suggestion; this.atSuggestion = f ? pkt.reduce((m, q) => { const d = Math.hypot(q.x - f.modeKey[0], q.z - f.modeKey[1]); return d < 0.6 && (!m || d < m.d) ? { d, sun: q.sun } : m; }, null) : null;
    this.show();
  }

  // ---------- ritning ----------
  show() { this.draw(); this.drawMap(); }
  showStatus() { const s = this.el.querySelector(".ovsim"); if (s) s.textContent = `Räknar solen på innerväggarna … ${this.simulating} %`; }
  draw() {
    const adm = this.admin;
    let h = `<p class="ovs">Värmebalans – avvikelse från målet ${number(this.goal || 22.5)}° (timmedel${this.k._timeT != null ? `, de senaste ${this.fullDay} dygnen – följer inte Tidsresan` : ""}) · `;
    h += `<span class="ovk ovk-in" role="group" aria-label="Period">${[7, 30].map((d) => `<button type="button" data-act="dygn" data-d="${d}" aria-pressed="${this.fullDay === d}">${d} dygn</button>`).join("")}</span></p>`;
    if (this.status === "hamtar") { h += `<p class="ovs" aria-busy="true">Hämtar statistiken …</p>`; return this.assign(h); }
    if (this.status === "error") { h += `<p class="ovs"><b>Kunde inte hämta statistiken.</b> Värmekartan (nu) fungerar ändå. <button type="button" data-act="again">Försök igen</button></p>` + this.sensorHtml(this.admin) + this.logHtml(this.admin); return this.assign(h); }
    h += `<div class="ovskala ovskala-avv"><i aria-hidden="true"></i><span>Blått = kallare än målet · grönt = inom ±0,5° · gult/rött = varmare. Ofärgat = ingen termometer.</span></div>`;
    if (this.section != null) h += `<p class="ovs">Husets snitt (rum med golvvärme/element) ${number(this.section)}° · förslag – ersätter inte en injustering av VVS-montören.</p>`;
    // fjärrvärmda rum först (störst avvikelse överst), sedan elelement, sist bastu/garage och rum utan data
    const weight = (x) => (!x.isAssessed ? 3 : x.not ? 2 : x.remote ? 0 : 1);
    const sort = [...this.room].sort((a, b) => weight(a) - weight(b) || (weight(a) < 2 ? Math.abs(b.deviation) - Math.abs(a.deviation) : 0) || a.gr.nameLabel.localeCompare(b.gr.nameLabel, "sv"));
    const entry = (x) => { const r = this.rad(x); return `<li><button type="button" class="ovpost" data-act="room" data-g="${esc(x.gr.id)}">${esc(x.gr.nameLabel)}${x.isAssessed && !x.not ? ` ${plus(x.deviation)}` : ""}<span class="kat">${esc(r.text)} · ${esc(this.sourcesText(x))}</span></button></li>`; };
    h += `<details class="ovlista" data-d="room"${this.open.room ? " open" : ""}><summary>Rum (${this.room.filter((x) => x.isAssessed).length} bedömda)</summary><ul>${sort.map(entry).join("")}</ul>`;
    if (adm) h += `<button type="button" data-act="sources" aria-expanded="${this.open.sources}">Värmekällor…</button>` + (this.open.sources ? this.sourcesForm() : "");
    h += `</details>`;
    h += this.sensorHtml(adm) + this.logHtml(adm);
    if (this.readError) h += `<p class="ovs">Kunde inte läsa värmeinställningarna i HA – standard används.</p>`;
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
    return `<form class="ovform" data-f="sources" aria-label="Värmekälla per rum"><label>Värmen kommer från<select name="source"><option value="">Vet inte</option>${Object.entries(HEAT_SOURCE).map(([t, n]) => `<option value="${t}"${this.v.source === t ? " selected" : ""}>${n[0]}</option>`).join("")}</select></label>${room.map((r) => `<label>${esc(r.nameLabel)}<select name="v_${esc(r.id)}">${Object.entries(HEAT_TYPE).map(([t, n]) => `<option value="${t}"${heatFor(k, this.v, r.id) === t ? " selected" : ""}>${n}</option>`).join("")}</select></label>`).join("")}` +
      `<span class="ovk"><button type="submit">Spara</button><button type="button" data-act="kallorStd">Som i modellen</button></span></form>`;
  }
  sensorHtml(adm) {
    const gl = this.sensor(), about = heatInfo(this.k);
    let h = `<details class="ovlista" data-d="sensor"${this.open.sensor ? " open" : ""}><summary>Givaren (${gl.length})</summary>`;
    h += `<p><b>Vad givaren ser:</b> ${this.whatSer()}</p>`;
    const known = this.candidates();
    h += `<p><b>Bästa platsen</b> <span class="ovs">(förslag)</span>: `;
    if (known.length) h += `av rummen med termometer följer ${known.slice(0, 3).map((c) => `${esc(c.x.gr.nameLabel)} (${plus(c.x.average - this.section)} mot snittet${c.x.spread != null ? `, varierar ±${number(c.x.spread)}°/dygn` : ""})`).join(", ")} huset bäst. `;
    if (about.suggestion) h += `Beslutad plats: ${esc(about.suggestion.nameLabel)}. ${esc(about.suggestion.rationale || "")}`;
    h += `</p>`;
    if (this.simulating != null) h += `<p class="ovs ovsim" role="status" aria-busy="true">Räknar solen på innerväggarna … ${this.simulating} %</p>`;
    else if (this.sim) {
      h += `<p class="ovs">Solen på innerväggarna (${this.sim.length} punkter 1,6 m upp, timmar direkt sol per år, uppskattat): grön prick = ingen sol, gul/röd = sol. Bäst (ingen sol, ≥ 1,2 m från fönster, ≥ 2,5 m från kaminen):</p><ul>` +
        (this.atSuggestion ? `<li class="ovs">Vid den beslutade platsen: ${this.atSuggestion.sun ? `~${this.atSuggestion.sun} h direkt sol per år (låg vintersol genom fönstret) – fundera på att sätta den längre in eller på en vägg utan sol` : "ingen direkt sol"}.</li>` : "") +
        this.bestOf.map((q, i) => `<li><button type="button" class="ovpost" data-act="bast" data-i="${i}">${esc(cardName(nameOfRoom(this.k, q.room)))}, väggen mot ${esc(cardName(nameOfRoom(this.k, q.against)))}<span class="kat">${q.sun ? `~${q.sun} h sol/år` : "ingen direkt sol"} · ${number(q.fonDist)} m från fönster · ${Number.isFinite(q.fireplaceDist) ? number(q.fireplaceDist) + " m från kaminen" : ""}</span></button>${adm ? `<button type="button" data-act="hit" data-i="${i}" aria-label="Sätt givaren här: ${esc(cardName(nameOfRoom(this.k, q.room)))}">Sätt givaren här</button>` : ""}</li>`).join("") + `</ul>`;
    } else h += `<button type="button" data-act="sim">Räkna solen på väggarna</button>`;
    if (this.simError) h += `<p class="ovs">${esc(this.simError)}</p>`;
    if (adm) {
      h += `<ul>${gl.map((g, i) => `<li class="ovs">${esc(g.nameLabel || "Givaren")} – ${esc(nameOfRoom(this.k, g.room))} <span class="ovk ovk-in"><button type="button" data-act="relocate" data-i="${i}" aria-pressed="${this.moves === i}">${this.moves === i ? "Tryck i 3D … (Avbryt)" : "Flytta i 3D"}</button>${about.suggestion ? `<button type="button" data-act="tillForslag" data-i="${i}">Till beslutad plats</button>` : ""}${gl.length > 1 ? `<button type="button" data-act="taBort" data-i="${i}" aria-label="Ta bort ${esc(g.nameLabel || "givaren")}">Ta bort</button>` : ""}</span></li>`).join("")}</ul>`;
      h += `<span class="ovk"><button type="button" data-act="fresh">Lägg till givare</button></span><p class="ovs">Flera givare: centralen styr på medlet ("Rumsmedel"). Att flytta symbolen skrivs i justeringsloggen.</p>`;
    }
    return h + `</details>`;
  }
  // före/efter: snitt 3 dygn före mot 3 dygn efter (rummets termometer, annars husets snitt) ur den hämtade statistiken
  beforeAfter(e) {
    const st = (this.cache[30] || this.cache[7] || {}).st; if (!st) return "";
    const x = e.room && this.group(e.room), id = x && x.finns ? x.gr.id : null;
    const series = (fr, ti) => {
      if (id) { const l = (st[id] || []).filter((p) => p.t >= fr && p.t < ti); return l.length >= 24 ? average(l.map((p) => p.m)) : null; }
      const v = this.room.filter((r) => r.remote && st[r.gr.id]).map((r) => { const l = st[r.gr.id].filter((p) => p.t >= fr && p.t < ti); return l.length >= 24 ? average(l.map((p) => p.m)) : null; }).filter((v) => v != null);
      return v.length ? average(v) : null;
    };
    const before = series(e.t - 3 * FULL_DAY, e.t), afterFullDay = (Date.now() - e.t) / FULL_DAY;
    if (before == null) return "före/efter: ingen statistik från före (välj 30 dygn)";
    if (afterFullDay < 3) return `före ${number(before)}° · efter: väntar (${number(Math.max(0, afterFullDay), 1)} av 3 dygn)`;
    const after = series(e.t, e.t + 3 * FULL_DAY);
    return after == null ? "före/efter: för lite data efter" : `${id ? esc(x.gr.nameLabel) : "huset"}: före ${number(before)}° → efter ${number(after)}° (${plus(after - before)})`;
  }
  logHtml(adm) {
    const l = [...this.v.log].sort((a, b) => b.t - a.t), show = l.slice(0, 10);
    let h = `<details class="ovlista" data-d="log"${this.open.log ? " open" : ""}><summary>Justeringar (${l.length})</summary>`;
    if (adm) h += `<form class="ovform" data-f="log" aria-label="Ny justering"><label>Vad ändrades? <input name="text" type="text" maxlength="${MAXTEXT}" required placeholder="Badrum: golvtermostaten ner ett varv"></label>` +
      `<label>Rum <select name="room"><option value="">Hela huset</option>${(this.k._room || []).filter((r) => r.box).map((r) => `<option value="${esc(r.id)}">${esc(r.nameLabel)}</option>`).join("")}</select></label><span class="ovk"><button type="submit">Spara</button></span></form>`;
    h += show.length ? `<ul>${show.map((e) => `<li class="ovs"><b>${date(e.t)}</b> ${esc(e.text)}${e.room && !e.text.includes(cardName(nameOfRoom(this.k, e.room))) ? ` <span>(${esc(cardName(nameOfRoom(this.k, e.room)))})</span>` : ""}<br><span>${this.beforeAfter(e)}</span>${adm ? ` <button type="button" data-act="taBortLogg" data-t="${e.t}" aria-label="Ta bort justeringen ${esc(date(e.t))}">Ta bort</button>` : ""}</li>`).join("")}</ul>` : `<p class="ovs">Inga justeringar ännu. Skriv vad du ändrar – ett rum i taget, 2–3 dygn mellan – så syns effekten här och i Tidsresan.</p>`;
    if (l.length > 10) h += `<p class="ovs">De 10 senaste visas; alla finns i Tidsresan (spåret Justeringar).</p>`;
    return h + `</details>`;
  }

  // golvfärg, skyltar, givare och solprickar i 3D
  drawMap() {
    const k = this.k; if (!k._scen || !this.active) return;
    if (!this.grp) { this.grp = new THREE.Group(); this.grp.name = "varmebalans"; k._scen.add(this.grp); }
    const floor = {}, remaining = new Set();
    for (const x of this.room || []) {
      floor[x.gr.id] = { c: 0, i: 0, over: true };
      if (!x.isAssessed || x.not) continue;   // bastu/garage: målet gäller inte där
      const c = deviationColor(x.deviation), rows = [plus(x.deviation)];
      if (x.night != null && Math.abs(x.night - x.average) >= 0.5) rows.push(`natt ${plus(x.night - this.goal)}`);
      const keyName = rows.join("|") + c.getHexString();
      let sp = this.signs.get(x.gr.id);
      if (sp && sp.userData.keyName !== keyName) { release(sp); this.signs.delete(x.gr.id); sp = null; }
      if (!sp) {
        const p = this.kl.middle(x.gr); if (!p) continue;
        sp = textSign(rows, { width: 320, height: rows.length > 1 ? 150 : 96, scale: 2.6, frame: "#" + c.getHexString() });
        sp.position.copy(p); sp.userData.keyName = keyName; this.grp.add(sp); this.signs.set(x.gr.id, sp);
      }
      remaining.add(x.gr.id); floor[x.gr.id] = { c: c.getHex(), i: 0.6, over: true };
    }
    for (const id of [...this.signs.keys()]) if (!remaining.has(id)) { release(this.signs.get(id)); this.signs.delete(id); }
    const sig = JSON.stringify(floor); if (sig !== this.floorSig) { this.floorSig = sig; k._floorAssign("climate", floor); }
    // givare + beslutad plats
    if (this.gGrp) release(this.gGrp);
    this.gGrp = new THREE.Group(); this.gGrp.name = "sensor";
    const add = (modeKey, nameLabel, suggestion) => {
      const s = sensorSprite(suggestion); s.position.set(modeKey[0], 1.6, modeKey[1]); this.gGrp.add(s);
      const t = textSign([nameLabel], { width: 420, height: 84, scale: 2.1, frame: suggestion ? "#9fe0ff" : "#ffffff" }); t.position.set(modeKey[0], 2.35, modeKey[1]); this.gGrp.add(t);
    };
    this.sensor().forEach((g, i, a) => add(g.modeKey, a.length > 1 ? `Givare ${i + 1}` : "Givaren", false));
    const f = heatInfo(k).suggestion; if (f && !this.sensor().some((g) => Math.hypot(g.modeKey[0] - f.modeKey[0], g.modeKey[1] - f.modeKey[1]) < 0.4)) add(f.modeKey, "Beslutad plats", true);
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

  // ---------- händelser ----------
  async click(e) {
    const b = e.target.closest("button"); if (!b || !this.el.contains(b)) return;
    const a = b.dataset.act, i = Number(b.dataset.i);
    if (!this.admin) return;   // Värmebalansen är bara för admin (HA nekar skrivning ändå)
    if (a === "dygn") { const d = Number(b.dataset.d); if (d !== this.fullDay) { this.fullDay = d; this.html = null; await this.retrieve(); } }
    else if (a === "again") { delete this.cache[this.fullDay]; await this.retrieve(); }
    else if (a === "room") { const x = this.room.find((r) => r.gr.id === b.dataset.g), p = x && this.kl.middle(x.gr); if (p) this.k._flyTo(p.x, p.z, 14); }
    else if (a === "sources") { this.open.sources = !this.open.sources; this.draw(); if (this.open.sources) { const s = this.el.querySelector('form[data-f="sources"] select'); if (s) s.focus(); } }
    else if (a === "kallorStd") { for (const s of this.el.querySelectorAll('form[data-f="sources"] select')) { const r = this.k._room.find((q) => "v_" + q.id === s.name); if (r) s.value = r.heat || "element"; } }
    else if (a === "sim") { this.simError = null; this.simulate(); }
    else if (a === "bast" && this.bestOf[i]) this.k._flyTo(this.bestOf[i].x, this.bestOf[i].z, 9);
    else if (a === "hit" && this.bestOf[i]) await this.relocateSensor(0, [this.bestOf[i].x, this.bestOf[i].z]);
    else if (a === "tillForslag") { const f = heatInfo(this.k).suggestion; if (f) await this.relocateSensor(i, f.modeKey); }
    else if (a === "relocate") { if (this.moves === i) this.cancelMove("Flytten avbröts."); else this.beginMove(i); }
    else if (a === "fresh") await this.othersSensor((l) => { const f = heatInfo(this.k).suggestion, modeKey = f ? f.modeKey : l[0].modeKey; l.push({ nameLabel: `Givare ${l.length + 1}`, modeKey: [...modeKey], room: this.k._roomAt(modeKey[0], modeKey[1]) ? this.k._roomAt(modeKey[0], modeKey[1]).id : null }); }, "Givare tillagd – flytta den dit den sitter.");
    else if (a === "takeAway") await this.othersSensor((l) => l.splice(i, 1), "Givaren är borttagen.");
    else if (a === "taBortLogg") await this.save((v) => { v.log = v.log.filter((x) => String(x.t) !== b.dataset.t); }, "Justeringen är borttagen.");
  }
  beginMove(i) {
    this.moves = i; this.draw();
    this.escL = (e) => { if (e.key === "Escape" && this.moves != null) this.cancelMove("Flytten avbröts."); };
    document.addEventListener("keydown", this.escL);
    this.kl.notify("Tryck där givaren sitter i 3D (på golvet i rummet). Esc eller Avbryt avbryter.");
    this.k._pressHook = (e) => {
      const p = this.k._groundPoint(e, 1.6), r = p && this.k._roomAt(p.x, p.z);
      if (!r) { this.kl.notify("Det är inte i ett rum – tryck inne i huset. Esc avbryter."); return true; }
      const n = this.moves; this.cancelMove(null); this.relocateSensor(n, [p.x, p.z]); return true;
    };
  }
  cancelMove(t) { if (this.escL) { document.removeEventListener("keydown", this.escL); this.escL = null; } this.moves = null; if (this.k._pressHook) this.k._pressHook = null; if (t) this.kl.notify(t); this.draw(); }
  async relocateSensor(i, modeKey) {
    const r = this.k._roomAt(modeKey[0], modeKey[1]), room = r ? r.id : null, l = [Math.round(modeKey[0] * 100) / 100, Math.round(modeKey[1] * 100) / 100];
    await this.othersSensor((g) => { if (!g[i]) g[i] = { nameLabel: "Givaren" }; g[i].modeKey = l; g[i].room = room; }, `Givaren står nu i ${nameOfRoom(this.k, room)}.`,
      { t: Date.now(), text: `Givaren flyttad till ${cardName(nameOfRoom(this.k, room))}`, room });
  }
  async othersSensor(others, done, log) {
    await this.save((v) => { const l = (v.sensor && v.sensor.length ? v.sensor : (heatInfo(this.k).sensor || [])).map((g) => Object.assign({}, g, { modeKey: [...g.modeKey] })); others(l); v.sensor = l; if (log) this.addLog(v, log); }, done);
  }
  addLog(v, e) { v.log.push(e); if (v.log.length > MAXLOGG) v.log = v.log.sort((a, b) => a.t - b.t).slice(-MAXLOGG); }
  async saveLog(f) {
    const text = String(f.elements.text.value || "").trim().slice(0, MAXTEXT), room = f.elements.rum.value || null;
    if (!text) { this.kl.notify("Skriv vad som ändrades."); f.elements.text.focus(); return; }
    await this.save((v) => this.addLog(v, Object.assign({ t: Date.now(), text }, room ? { room } : {})), "Justeringen är sparad.");
    const i = this.el.querySelector('form[data-f="log"] input'), r = this.el.querySelector('form[data-f="log"] select'); if (r) r.value = ""; if (i) { i.value = ""; i.focus(); }
  }
  async saveSources(f) {
    const fresh = {};
    const std = {};
    for (const s of f.querySelectorAll("select")) { const id = s.name.slice(2), r = this.k._room.find((q) => q.id === id); if (r && isType(s.value)) { if (s.value !== (r.heat || "element")) fresh[id] = s.value; else std[id] = true; } }
    this.open.sources = false;
    const from = f.querySelector('select[name="source"]');
    await this.save((v) => { const m = Object.assign({}, v.heat, fresh); for (const id of Object.keys(std)) delete m[id]; v.heat = m; if (from) v.source = from.value; if (!v.source) delete v.source; }, "Värmekällorna är sparade för alla skärmar.");
    const b = this.el.querySelector('[data-act="sources"]'); if (b) b.focus();
  }
  async save(others, done) {
    try { this.v = await saveHeat(this.k, others); this.kl.notify(done); }
    catch (e) { this.kl.notify(saverError(e)); }
    this.html = null; this.tally(); this.show();
    if (this.k._fn && this.k._fn.activeOnes.get("time") && this.k._fn.activeOnes.get("time").readAdjustments) this.k._fn.activeOnes.get("time").readAdjustments();
  }
  // ---------- livscykel ----------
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
