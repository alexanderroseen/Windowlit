




import { button, esc, number, ICON, data, notify, textSign, tagSign, coldCell, THREE, ovStatus, ovIndoor, strypt } from "../overview.js";
import { hhmm, byName, shortDate } from "./lang.js";
import { sameDay } from "./night-hours.js";
import { climateNot } from "./house-frame.js";
import { heatingRows, readHeating, showGround } from "./system/heat-view.js";
import { powerText, deltaHome, fromC, goalNumbers, goalRange, limitWords, tempC } from "./system/units.js";   // r.t and r.goal { low, high } are in °C, and written in the unit of the home
import { t as tr } from "./lang.js";
import { OPENING, doorType } from "./door-type.js";


const SCALE = [[16, 0x4a8cff], [18, 0x3fc6c0], [21, 0x46c46e], [24, 0xffd23d], [28, 0xff6a3d]];
export function tempColor(v) {
  if (v <= SCALE[0][0]) return new THREE.Color(SCALE[0][1]);
  for (let i = 1; i < SCALE.length; i++) {
    const [t1, c1] = SCALE[i], [t0, c0] = SCALE[i - 1];
    if (v <= t1) return new THREE.Color(c0).lerp(new THREE.Color(c1), (v - t0) / (t1 - t0));
  }
  return new THREE.Color(SCALE[SCALE.length - 1][1]);
}
const word = (h, v) => tr(h, v < 18 ? "cold" : v > 24 ? "warm" : "good");
const varde = (s) => { if (!s || s.state === "unavailable" || s.state === "unknown") return null; const v = parseFloat(s.state); return Number.isFinite(v) ? v : null; };


const date = (iso) => { const t = new Date(iso); return Number.isNaN(+t) ? "" : sameDay(t, Date.now()) ? hhmm(null, t) : shortDate(null, +t); };
/* From where a room is cold and warm: what it is set to, else 18 and 24 °C. at: the limit in °C, goal: the same when it is what somebody has set. A goal to cool to is no goal to heat to: such a room is cold as one without a goal, unless it is to be cooler than that. */
function comfort(r) {
  const { low = null, high = null } = r.goal || {};
  return { low: { at: low ?? Math.min(18, high ?? 18), goal: low }, high: { at: high ?? Math.max(24, low ?? 24), goal: high } };
}
function deviate(h, r) {
  const g = r.goal, { low, high } = comfort(r), d = r.t < low.at ? r.t - low.at : r.t > high.at ? r.t - high.at : 0, m = d < 0 ? low.goal : d > 0 ? high.goal : null;
  if (Math.abs(d) < (m != null ? 1 : 0.1)) {
    const n = g && goalNumbers(g.low === g.high ? { t: g.low } : g, (v) => number(fromC(h, v)));
    return !g ? "" : g.low === null && g.cools ? tr(h, "cooling target {m}°", { m: n }) : tr(h, "target {n}°", { n });
  }
  const reason = r.opening.length ? " · " + tr(h, "{a} open", { a: r.opening[0] }) : "", v = { n: number(deltaHome(h, Math.abs(d))), m: m != null ? number(fromC(h, m)) : "" };
  return (m != null ? tr(h, d > 0 ? "{n}° over the goal {m}°" : "{n}° under the goal {m}°", v) : tr(h, d > 0 ? "{n}° over comfortable" : "{n}° under comfortable", v)) + reason;
}
function sentence(h, indoor) {
  const source = indoor.filter((r) => { const { low } = comfort(r); return r.t < low.at - (low.goal !== null ? 1 : 0); }), warm = indoor.filter((r) => { const { high } = comfort(r); return r.t > high.at + (high.goal !== null ? 1 : 0); });
  if (!source.length && !warm.length) return tr(h, "All rooms are comfortable");
  const v = (l) => ({ a: l[0].gr.nameLabel, n: l.length });
  return [source.length && tr(h, source.length === 1 ? "{a} is cold" : "{n} rooms are cold", v(source)), warm.length && tr(h, warm.length === 1 ? "{a} is warm" : "{n} rooms are warm", v(warm))].filter(Boolean).join(", ");
}

export default {
  start(ctx) {
    this.k = ctx.card; this.rad = this.k._ovRow("climate");
    this.indoor = ovIndoor();
    this.statusEl = ovStatus();
    this.source = coldCell();
    this.rad.append(this.indoor, this.source, this.statusEl);
    this.mapData = false; this.balans = false; this.open = false; this.signs = new Map();
    this.rad.addEventListener("click", (e) => this.click(e));
    this.rad.addEventListener("toggle", (e) => { if (e.target.tagName === "DETAILS" && !e.target.classList.contains("ovkalla")) this[e.target.dataset.d === "heating" ? "openHeating" : "open"] = e.target.open; }, true);
    this.update(this.k._hass, true);
  },
  update(h, force) {
    if (!h || !h.states || !this.k._scen) return;
    if (strypt(this, h, force)) return;
    this.room = this.read(h);
    const k = this.k, sys = k._fn && k._fn.sysLib && k._fn.sysLib.bound(k, "heat");
    this.heating = sys ? readHeating(h, sys, { room: (id) => { const r = k._entRoom(id), g = r && k._roomGroup && k._roomGroup[r]; return g ? g.nameLabel : null; } }) : null;
    this.draw();
    this.source.assign(h, this.coldEntries());
    if (this.mapData) this.drawMap();
  },

  /** What heats the home, the hot water and the thermostats, once somebody has confirmed them. */
  heatingHtml() {
    if (!this.heating || this.k._timeT != null) return "";
    const rows = heatingRows(this.k._hass, this.heating, { number, power: powerText }), post = (x) => `<li><button type="button" class="ovpost" data-act="info" data-ent="${esc(x.id)}">${esc(x.text)}</button></li>`;
    const facts = rows.filter((x) => !x.id), list = rows.filter((x) => x.id);
    return (facts.length ? `<p class="ovs ovmer">${facts.map((x) => esc(x.text)).join(" · ")}</p>` : "") +
      (list.length ? `<details class="ovlista" data-d="heating"${this.openHeating ? " open" : ""}><summary>${esc(tr(this.k._hass, "Thermostats and hot water ({n})", { n: list.length }))}</summary><ul>${list.map(post).join("")}</ul></details>` : "");
  },
  coldEntries() {
    const p = this.room.filter((r) => r.finns).sort((a, b) => byName(a.gr.nameLabel, b.gr.nameLabel)).map((r) => ({ what: r.gr.nameLabel, id: r.gr.temp }));
    const not = climateNot(this.k._data, data(this.k)), moisture = this.room.filter((r) => r.t != null && !not.has(r.gr.id) && r.f != null).sort((a, b) => b.f - a.f)[0], co2 = this.room.filter((r) => r.co2 != null).sort((a, b) => b.co2 - a.co2)[0];
    if (moisture && moisture.fId) p.push({ what: tr(this.k._hass, "Humidity {a}", { a: moisture.gr.nameLabel }), id: moisture.fId });
    if (co2 && co2.co2Id) p.push({ what: tr(this.k._hass, "CO₂ {a}", { a: co2.gr.nameLabel }), id: co2.co2Id });
    return p;
  },

  read(h) {
    const k = this.k, S = h.states, R = h.entities || {}, perDev = {}, perGroup = {};
    for (const [id, s] of Object.entries(S)) {
      if (!id.startsWith("sensor.")) continue;
      const dc = s.attributes.device_class; if (dc !== "humidity" && dc !== "carbon_dioxide") continue;
      const r = R[id]; if (r && (r.hidden || r.hidden_by || r.disabled_by || r.entity_category)) continue;
      const v = varde(s); if (v == null) continue;
      const keyStr = dc === "humidity" ? "f" : "co2";
      if (r && r.device_id) { const x = perDev[r.device_id] || (perDev[r.device_id] = {}); x[keyStr] = v; x[keyStr + "Id"] = id; }
      const room = k._entRoom(id), g = room && k._roomGroup && k._roomGroup[room];
      if (g) { const x = perGroup[g.id] || (perGroup[g.id] = {}); if (x[keyStr] == null || v > x[keyStr]) { x[keyStr] = v; x[keyStr + "Id"] = id; } }
    }

    const sys = k._data.drawn && k._fn && k._fn.sysLib && k._fn.sysLib.bindings(k, "heat"), ok = sys && new Set(sys.thermometers || []);

    const opening = {}, set = {}, inC = (v) => (v == null ? null : tempC(h, null, v));
    for (const [id, s] of Object.entries(S)) {
      const dom = id.slice(0, id.indexOf(".")); if (dom !== "climate" && !(dom === "binary_sensor" && s.state === "on" && OPENING.has(s.attributes.device_class) && doorType(k, id, s.attributes.device_class) !== "indoor")) continue;
      const room = k._entRoom(id), g = room && k._roomGroup && k._roomGroup[room]; if (!g) continue;
      if (dom === "climate") { const v = goalRange(s); if (v) (set[g.id] ||= {})[s.state === "cool" ? "cool" : "heat"] = v; }
      else (opening[g.id] || (opening[g.id] = [])).push(String(s.attributes.friendly_name || id).toLowerCase());
    }
    // A room with a radiator and an air conditioner is kept between what the one heats to and the other cools to.
    const goalIn = (id) => { const { heat, cool } = set[id] || {}; if (!heat && !cool) return undefined; const low = inC(heat?.low), high = inC((cool || heat).high); return { low, high: low !== null && high !== null ? Math.max(low, high) : high, cools: !!cool }; };
    return (k._data.roomGroups || []).map((gr) => {
      const temp = ok && gr.temp && !ok.has(gr.temp) ? null : gr.temp;
      const s = temp && S[temp], dev = temp && R[temp] && R[temp].device_id, a = (dev && perDev[dev]) || {}, b = perGroup[gr.id] || {};
      return { gr, finns: !!s, t: varde(s) == null ? null : tempC(h, s), opening: opening[gr.id] || [], goal: goalIn(gr.id), since: s && varde(s) == null ? s.last_changed : null, f: a.f != null ? a.f : b.f != null ? b.f : null, co2: a.co2 != null ? a.co2 : b.co2 != null ? b.co2 : null,
        fId: a.f != null ? a.fId : b.fId, co2Id: a.co2 != null ? a.co2Id : b.co2Id };
    });
  },
  legend(h) { const s = "Blue = cold (under 18°) · green = good (18–24°) · yellow/red = warm (over 24°). Uncoloured = no thermometer.", x = limitWords(h, s); return x === s ? s : esc(limitWords(h, tr(h, s))); },
  draw() {
    const h = this.k._hass, not = climateNot(this.k._data, data(this.k)), indoor = this.room.filter((r) => r.t != null && !not.has(r.gr.id));
    const ts = indoor.map((r) => r.t), moisture = indoor.filter((r) => r.f != null).sort((a, b) => b.f - a.f)[0];
    const co2 = this.room.filter((r) => r.co2 != null).sort((a, b) => b.co2 - a.co2)[0];
    const rear = this.k._timeT != null, d2 = this.k.getAttribute("data-design") === "2";
    let sam;
    const hasTemp = this.room.some((r) => r.finns);
    if (!hasTemp) sam = "<b>No thermometers in the rooms</b>";
    else if (!ts.length) sam = "<b>No thermometers are responding</b>";
    else {
      const lo = Math.min(...ts), hi = Math.max(...ts);
      sam = `<b>${esc(tr(h, "Inside {n}°", { n: number(fromC(h, lo)) + (Math.abs(hi - lo) >= 0.1 ? "–" + number(fromC(h, hi)) : "") }))}</b>`;
      if (moisture) sam += " · " + esc(tr(h, "most humid {a} {n} %", { a: moisture.gr.nameLabel, n: number(moisture.f, 0) }));
    }
    if (d2 && ts.length) sam = `<b>${esc(sentence(h, indoor))}</b> · ${sam.replace(/<\/?b>/g, "")}`;
    if (co2) sam += " · " + esc(tr(h, "CO₂ up to {a} {n} ppm", { a: co2.gr.nameLabel, n: number(co2.co2, 0) }));
    if (rear) sam += ` <span class="ovs">(at selected time)</span>`;
    const rad = (r) => {
      const txt = !r.finns ? tr(h, "no thermometer") : r.t == null ? tr(h, r.since ? "not responding since {k} – the room is shown without a value" : "not responding – the room is shown without a value", { k: r.since ? date(r.since) : "" }) : [`${number(fromC(h, r.t))}°`, not.has(r.gr.id) ? "" : deviate(h, r), r.f != null ? `${number(r.f, 0)} %` : "", r.co2 != null ? tr(h, "CO₂ {n} ppm", { n: number(r.co2, 0) }) : "", !not.has(r.gr.id) && deviate(h, r) ? "" : word(h, r.t)].filter(Boolean).join(" · ");
      return `<li><button type="button" class="ovpost" data-act="room" data-g="${esc(r.gr.id)}">${esc(r.gr.nameLabel)}<span class="kat">${esc(txt)}${not.has(r.gr.id) && r.t != null ? " · " + esc(tr(h, "not counted in Indoors")) : ""}</span></button></li>`;
    };
    const withT = this.room.filter((r) => r.t != null).length;
    const sort = [...this.room].sort((a, b) => (b.t != null) - (a.t != null) || byName(a.gr.nameLabel, b.gr.nameLabel));
    const admin = this.k.isAdmin();
    if (this.balans && !admin) { this.assignBalans(false); return; }
    const ground = showGround(this, h, this.mapData);   // the borehole or the loop, only with the heat map
    const html = ICON.thermo + `<span class="ovt">${sam}</span>` +
      (hasTemp ? `<span class="ovk"><button type="button" data-act="mapData" aria-pressed="${this.mapData}">Heat map</button>${admin ? `<button type="button" data-act="balans" aria-pressed="${this.balans}"${this.loading ? ' aria-busy="true"' : ""}>Heat balance</button>` : ""}</span>` : "") +
      (this.mapData ? `<div class="ovskala"><i aria-hidden="true"></i><span>${this.legend(h)}</span></div>` : "") +
      (ground ? `<p class="ovs ovmer">${esc(ground)}</p>` : "") +
      `<details class="ovlista"${this.open ? " open" : ""}><summary>${esc(tr(h, withT === this.room.length ? "Rooms ({n})" : "Rooms ({n} of {m} with thermometer)", { n: withT, m: this.room.length }))}</summary><ul>${sort.map(rad).join("")}</ul>` +
      `<p class="ovs">Tap a room to fly there.</p></details>` + this.heatingHtml();
    if (html === this.html) return;
    const current = this.k.shadowRoot.activeElement, focus = current && this.indoor.contains(current) ? (current.dataset.act || current.tagName) + "|" + (current.dataset.g || current.dataset.ent || current.parentElement.dataset.d || "") : null;
    this.indoor.innerHTML = html; this.html = html;
    if (focus) { const el = [...this.indoor.querySelectorAll("button,summary")].find((x) => (x.dataset.act || x.tagName) + "|" + (x.dataset.g || x.dataset.ent || x.parentElement.dataset.d || "") === focus); if (el) el.focus(); }
  },

  middle(gr) {
    let bestOf = null, surface = -1;
    for (const id of gr.room) {
      const r = (this.k._room || []).find((q) => q.id === id); if (!r || !r.box) continue;
      const a = (r.box[2] - r.box[0]) * (r.box[3] - r.box[1]); if (a > surface) { surface = a; bestOf = r; }
    }
    return bestOf ? new THREE.Vector3((bestOf.box[0] + bestOf.box[2]) / 2, 1.2, (bestOf.box[1] + bestOf.box[3]) / 2) : null;
  },
  drawMap() {
    const k = this.k; if (!k._scen) return;
    if (!this.grp) { this.grp = new THREE.Group(); this.grp.name = "klimat_skyltar"; k._scen.add(this.grp); }

    const floor = {}, remaining = new Set(); let modified = false;
    for (const r of this.room) {
      const id = r.gr.id;
      floor[id] = { c: 0, i: 0, over: true };
      if (r.t == null) continue;
      const c = tempColor(r.t);
      const rows = [`${number(fromC(k._hassLive || k._hass, r.t))}°`, [r.f != null ? `${number(r.f, 0)} %` : "", r.co2 != null ? tr(k._hassLive || k._hass, "{n} ppm", { n: number(r.co2, 0) }) : ""].filter(Boolean).join(" · ")].filter(Boolean);
      const keyName = rows.join("|") + c.getHexString();
      let sp = this.signs.get(id);
      if (!sp) {
        const p = this.middle(r.gr); if (!p) continue;
        modified = true;
        sp = tagSign(textSign(rows, { width: 320, height: rows.length > 1 ? 150 : 96, scale: 2.6, frame: "#" + c.getHexString() }), "indoor", id);
        sp.position.copy(p); sp.name = "klimat_" + id; sp.userData.keyName = keyName; sp.userData.rows = rows.length;
        this.grp.add(sp); this.signs.set(id, sp);
      } else if (sp.userData.keyName !== keyName) {
        if (sp.userData.rows !== rows.length) { this.takeAwaySign(id); this.signs.delete(id); this.drawMap(); return; }
        sp.userData.draw(rows, { frame: "#" + c.getHexString() }); sp.userData.keyName = keyName; modified = true;
      }
      remaining.add(id); floor[id] = { c: c.getHex(), i: 0.6, over: true };
    }
    for (const id of [...this.signs.keys()]) if (!remaining.has(id)) { this.takeAwaySign(id); modified = true; }

    const sig = JSON.stringify(floor);
    if (sig !== this.floorSig) { this.floorSig = sig; k._floorAssign("climate", floor); }
    else if (modified) k._drawNow();
  },
  takeAwaySign(id) {
    const sp = this.signs.get(id); if (!sp) return;
    sp.material.map.dispose(); sp.material.dispose(); sp.parent && sp.parent.remove(sp); this.signs.delete(id);
  },
  assignMap(turnedOn) {
    if (turnedOn && this.balans) this.assignBalans(false, true);
    if (turnedOn) this.closeEl();
    if (turnedOn && this.k._lightLevel && this.k._lightLevel.turnedOn) this.k._lightLevel.of();
    this.mapData = turnedOn; queueMicrotask(() => this.k._layerChips && this.k._layerChips.draw());
    if (turnedOn) {
      this.lift();
      this.drawMap(); this.notify(tr(this.k._hass, "The heat map is shown: the floors are coloured by temperature, the number is in each room.") + (this.lifted ? tr(this.k._hass, " The roof is raised.") : ""));
    } else {
      this.clearMap();
      this.returnTo(); this.notify("The heat map is off.");
    }
    this.html = null; this.draw();
  },
  closeEl() { const e = this.k._fn && this.k._fn.activeOnes && this.k._fn.activeOnes.get("energy"); if (e && e.mapData) e.assignMap(false); },

  lift() { const k = this.k; if (this.lifted) return; this.lifted = k._displayMode !== 1; if (this.lifted) { k.show("inomhus"); this.liftNr = k._displayModeNr; } },

  async assignBalans(turnedOn, swap) {
    if (turnedOn && (this.loading || !this.k.isAdmin())) return;
    if (turnedOn) this.closeEl();
    if (turnedOn && this.mapData) { this.mapData = false; this.clearMap(); if (this.k._layerChips) this.k._layerChips.draw(); }
    if (!turnedOn) {
      this.balans = false; if (this.balance) this.balance.of();
      if (!swap) { this.returnTo(); this.notify("The Heat balance is off."); }
      this.html = null; this.draw(); return;
    }
    this.balans = true; this.loading = true; this.html = null; this.draw();
    try {
      if (!this.balance) { const m = await import("./heat.js" + new URL(import.meta.url).search); this.balance = new m.Balans(this); }
    } catch (e) { console.error("sg-hus-3d: heat.js", e); this.balans = false; this.loading = false; this.html = null; this.draw(); this.notify("The Heat balance could not be loaded."); return; }
    this.loading = false;
    if (!this.balans) return;
    this.lift(); this.html = null; this.draw();
    this.notify("Fetching statistics for the Heat balance …");
    try { await this.balance.turnedOn(this.rad, this.statusEl); }
    catch (e) { console.error("sg-hus-3d: Heat balance", e); this.assignBalans(false, true); this.returnTo(); this.notify("The Heat balance could not be shown."); return; }
    if (!this.balans) return;
    this.notify(this.balance.status === "error" ? "Could not fetch the statistics – the Heat balance cannot be shown now. Try again later."
      : tr(this.k._hass, "The heat balance is shown: the floors are coloured by the deviation from the target, the number is in each room.") + (this.lifted ? tr(this.k._hass, " The roof is raised.") : ""));
  },

  returnTo() {
    const k = this.k;
    if (this.lifted && k._displayModeNr === this.liftNr && k._displayMode === 1) k.show("utomhus");
    this.lifted = false;
  },
  clearMap() {
    for (const id of [...this.signs.keys()]) this.takeAwaySign(id);
    if (this.grp) { this.grp.parent && this.grp.parent.remove(this.grp); this.grp = null; }
    this.floorSig = null; this.k._floorAssign("climate", null);
  },
  notify,
  click(e) {
    const b = button(e, this.rad); if (!b) return;
    if (b.dataset.act === "mapData") this.assignMap(!this.mapData);
    else if (b.dataset.act === "balans") this.assignBalans(!this.balans);
    else if (b.dataset.act === "room") {
      const r = this.room.find((x) => x.gr.id === b.dataset.g), p = r && this.middle(r.gr);
      if (p) this.k._flyTo(p.x, p.z, 14);
    } else if (b.dataset.act === "info") this.k._moreInfo(b.dataset.ent);
  },
  stop() {
    clearTimeout(this.tm); clearTimeout(this.stm);
    const k = this.k; if (!k) return;
    this.clearMap(); showGround(this, null, false); if (this.balance) this.balance.of(); this.balans = false; this.returnTo();
    k._ovTakeAway("climate"); k._drawNow();
  },
};
