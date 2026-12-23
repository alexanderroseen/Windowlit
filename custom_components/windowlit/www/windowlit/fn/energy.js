import { minorUnit } from "./lang-terms.js";







import { cycle } from "./lang.js";
import { powerPriceCurve, hasMorning } from "./ui/price-bars.js";
import { energyRows, readEnergy } from "./system/energy-view.js";
import { powerText } from "./system/units.js";
import { t as tr } from "./lang.js";
import { esc, number, ICON, data, notify, nameOn, textSign, tagSign, coldCell, THREE, ovStatus, ovIndoor, strypt } from "../overview.js";

const MIN_W = 5;
const ok = (s) => s && s.state !== "unavailable" && s.state !== "unknown";
const varde = (s) => { if (!ok(s)) return null; const v = parseFloat(s.state); return Number.isFinite(v) ? v : null; };
const watt = (s) => { const v = varde(s); if (v == null) return null; const u = String(s.attributes.unit_of_measurement || "W"); return u === "kW" ? v * 1000 : u === "MW" ? v * 1e6 : v; };
const kwh = (s) => { const v = varde(s); if (v == null) return null; const u = String(s.attributes.unit_of_measurement || "kWh"); return u === "Wh" ? v / 1000 : u === "MWh" ? v * 1000 : v; };

const roundTo = (w) => (w < 100 ? Math.round(w) : w < 1000 ? Math.round(w / 10) * 10 : Math.round(w / 100) * 100);

const EL_STEP = [[5, 0x46c46e], [50, 0x46c46e], [300, 0xffd23d], [1000, 0xff6a3d]];
const elColor = (w) => {
  const l = Math.log10(Math.max(w, 5));
  for (let i = 1; i < EL_STEP.length; i++) {
    const [w1, c1] = EL_STEP[i - 1], [w2, c2] = EL_STEP[i];
    if (w <= w2) { const t = (l - Math.log10(w1)) / (Math.log10(w2) - Math.log10(w1)); return new THREE.Color(c1).lerp(new THREE.Color(c2), Math.max(0, Math.min(1, t))); }
  }
  return new THREE.Color(EL_STEP[EL_STEP.length - 1][1]);
};
const METER = /(^|_)(ams|han|elmatare|elmätare|power_meter|energy_meter|import|total_power|huset)(_|$)/i;

export default {
  start(ctx) {
    this.k = ctx.card; this.rad = this.k._ovRow("energy");
    this.indoor = ovIndoor();
    this.source = coldCell();
    this.open = false; this.signs = new Map(); this.mapData = false; this.roomSigns = new Map();
    this.statusEl = ovStatus();
    this.elEl = document.createElement("div"); this.elEl.className = "sgelpris"; this.elKey = ""; this.elDay = "today";
    this.elEl.addEventListener("click", (e) => { const b = e.target.closest("[data-eldag]"); if (b && b.dataset.eldag !== this.elDay) { this.elDay = b.dataset.eldag; this.drawPowerPrice(); } });
    this.rad.append(this.indoor, this.elEl, this.source, this.statusEl);
    this.glowGeo = new THREE.CircleGeometry(0.9, 32);
    this.rad.addEventListener("click", (e) => this.click(e));
    this.rad.addEventListener("toggle", (e) => { if (e.target.tagName === "DETAILS" && !e.target.classList.contains("ovkalla")) this.open = e.target.open; }, true);
    this.update(this.k._hass, true);
  },
  cfg(h) {
    const c = Object.assign({}, data(this.k).energy || {}, this.k._config.energy || {}), S = h.states, R = h.entities || {};

    const lib = this.k._fn && this.k._fn.sysLib, sys = lib && lib.bound(this.k, "energy");
    this.view = sys ? readEnergy(h, sys) : null;
    if (sys) { const id = (l) => { const x = (l || []).find((y) => y.id && S[y.id]); return x && x.id; }; if (!c.total) { c.total = id(sys.parts.house) || id(sys.parts.total); c.sys = true; } if (!c.price) c.price = this.view.price; }
    if (!c.total && !sys) {

      if (this.autoTotal === undefined) {
        const withBreaker = new Set(Object.values(R).filter((e) => /^(switch|light)\./.test(e.entity_id) && e.device_id).map((e) => e.device_id));
        const known = Object.keys(S).filter((id) => id.startsWith("sensor.") && S[id].attributes.device_class === "power" && S[id].attributes.state_class === "measurement" &&
          METER.test(id.slice(7)) && !(R[id] && withBreaker.has(R[id].device_id)) && watt(S[id]) != null);
        this.autoTotal = known.sort((a, b) => (watt(S[b]) || 0) - (watt(S[a]) || 0))[0] || null;
      }
      c.total = this.autoTotal;
    }
    if (!c.price) c.price = Object.keys(S).find((id) => id.startsWith("sensor.") && S[id].attributes.current_price != null) || null;
    c.items = c.items || {};
    return c;
  },
  update(h, force) {
    if (!h || !h.states || !this.k._scen) return;
    if (strypt(this, h, force)) return;
    this.h = h;
    if (h.entities !== this.entRef) { this.entRef = h.entities; this.placeCache = null; }
    const c = this.c = this.cfg(h), S = h.states, R = h.entities || {}, D = h.devices || {};
    const v = this.view;
    this.total = c.sys ? (v.house.w != null ? v.house.w : v.grid.w) : c.total ? watt(S[c.total]) : null;
    this.gridOnly = !!(c.sys && v.house.w == null && v.grid.w != null);   // solar panels or a battery without a power sensor: what the house uses cannot be known
    this.appliances = [];
    for (const [id, s] of Object.entries(S)) {
      if (!id.startsWith("sensor.") || s.attributes.device_class !== "power" || id === c.total) continue;
      const r = R[id]; if (r && (r.hidden || r.hidden_by || r.disabled_by || r.entity_category)) continue;
      const dv = r && r.device_id && D[r.device_id];
      const nameLabel = String((dv && (dv.name_by_user || dv.name)) || nameOn(h, id)).replace(/\s+(effekt|power)$/i, "").replace(/\s+fjärrströmbrytare$/i, "").replace(/^smartplug\s+/i, "").trim();
      this.appliances.push({ id, nameLabel: nameLabel.charAt(0).toUpperCase() + nameLabel.slice(1), w: watt(s) });
    }
    if (v && v.appliances.length) this.appliances = v.appliances.map((x) => ({ id: x.id, nameLabel: x.nameLabel, w: x.w, energyOnly: x.energyOnly }));   // somebody has said which appliances there are: only those
    this.appliances.sort((a, b) => (b.w || 0) - (a.w || 0) || a.nameLabel.localeCompare(b.nameLabel, "sv"));
    this.drawPowerPrice();
    this.draw();
    this.source.assign(h, [{ what: "The house is using", id: c.total }, ...(v ? [["sun", "Solar panels"], ["batteryPower", "Home battery"]].flatMap(([r, what]) => ((k) => (k && k.id ? [{ what, id: k.id }] : []))((this.k._fn.sysLib.bound(this.k, "energy").parts[r] || [])[0])) : []), c.hour && { what: "This hour", id: c.hour }, c.today && { what: "Today", id: c.today }, c.price && { what: "Electricity price", id: c.price }].filter(Boolean));
    this.draw3d();
    if (this.mapData) this.drawMap();
  },

  drawPowerPrice() {
    const s = this.c.price && this.h.states[this.c.price], d2 = this.k.getAttribute("data-design") === "2" && this.k._timeT == null;
    const a = (s && s.attributes) || {}, raw = a.raw_today || [];
    if (this.elDay === "morgon" && !hasMorning(s)) this.elDay = "today";
    const rm = a.raw_tomorrow || [], n = d2 && s ? [Math.floor(Date.now() / 3600e3), raw.length, raw.length && raw[0].start, raw.length && raw[raw.length - 1].value, a.unit_of_measurement, this.elDay, rm.length, rm.length && rm[0].start].join("|") : "";
    if (n === this.elKey) return;
    const fok = this.elEl.contains(this.k.shadowRoot.activeElement) && this.k.shadowRoot.activeElement.dataset.eldag;
    this.elKey = n; this.elEl.innerHTML = n ? powerPriceCurve(s, nameOn(this.h, this.c.price), this.elDay) : "";
    if (fok) { const b = this.elEl.querySelector(`[data-eldag="${fok}"]`); if (b) b.focus({ preventScroll: true }); }
  },
  price() {
    const s = this.c.price && this.h.states[this.c.price]; if (!ok(s)) return null;
    const a = s.attributes, v = Number(a.current_price != null ? a.current_price : s.state); if (!Number.isFinite(v)) return null;
    const section = Number(a.mean != null ? a.mean : a.average), u = String(a.unit_of_measurement || "SEK/kWh");
    const kr = /SEK|kr/i.test(u) && !/öre|cent/i.test(u) && !a.price_in_cents;

    const ore = kr && Math.abs(v) < 1, fmt = (x) => (!kr ? `${number(x, 2)} ${u}` : ore ? `${number(x * 100)} ${minorUnit}/kWh` : `${number(x, 2)} kr/kWh`);
    const level = Number.isFinite(section) && section > 0 ? (v < section * 0.8 ? "low" : v > section * 1.25 ? "high" : "normal") : "";
    return { txt: fmt(v), level, section: Number.isFinite(section) ? fmt(section).replace(/\/kWh$/, "") : null };
  },

  drawExtra() {
    const list = this.view ? energyRows(this.h, this.view, { power: powerText, number }).filter((x) => !(this.gridOnly && x.key === "grid")) : [];
    let el = this.indoor.querySelector(".ovmer");
    if (!list.length) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement("p"); el.className = "ovs ovmer"; this.indoor.append(el); }
    const t = list.map((x) => x.text).join(" · ");
    if (el.textContent !== t) el.textContent = t;
  },
  summary() {
    const S = this.h.states, c = this.c, parts = [];
    if (this.gridOnly) parts.push(`<b>${esc(tr(this.h, this.total < 0 ? "Sells {p} to the grid" : "Buys {p} from the grid", { p: powerText(Math.abs(this.total)) }))}</b>`);
    else if (this.total != null) parts.push(`<b>The house ${this.total < 0 ? "exports" : "uses"} ${powerText(Math.abs(this.total))}</b>`);
    else parts.push(`<b>${c.total ? "The electricity meter is not responding" : "No electricity meter found"}</b>${c.total && S[c.total] && S[c.total].last_changed ? ` <span class="ovs">since ${esc(new Date(S[c.total].last_changed).toLocaleString(globalThis.sgLoc || "sv-SE", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: cycle() }))}</span>` : ""}`);
    const hour = c.hour && kwh(S[c.hour]), today = c.today && kwh(S[c.today]);
    if (hour != null) parts.push(`this hour ${number(hour, 2)} kWh`);
    if (today != null) parts.push(`today ${number(today, 0)} kWh`);
    const p = this.price();
    if (p && !this.elKey) parts.push(esc(`electricity price ${p.txt}${p.level ? ` (${p.level}${p.section ? `, today's average ${p.section}` : ""})` : ""}`));
    const M = { low: "Electricity is cheap right now", high: "Electricity is expensive right now", normal: "The electricity price is normal" };
    if (p && p.level && this.k.getAttribute("data-design") === "2") parts.unshift(`<b>${M[p.level]}</b>`), parts[1] = parts[1].replace(/<\/?b>/g, "");
    if (this.k._timeT != null) parts.push(`<span class="ovs">shows now – no history for power</span>`);
    return parts.join(" · ");
  },
  catText(x) {
    const share = this.total > 0 && !this.gridOnly && x.w != null && x.w >= MIN_W ? Math.round((x.w / this.total) * 100) : null;
    return [x.energyOnly ? "only energy is measured" : x.w == null ? "not responding" : x.w >= MIN_W ? powerText(x.w) : "off (under 5 W)", share != null && share <= 100 ? `${share} % of the house` : "", this.place(x.id) ? "" : "no place in 3D"].filter(Boolean).join(" · ");
  },
  draw() {
    const sam = this.summary(), turnedOn = this.appliances.filter((x) => x.w != null && x.w >= MIN_W).length;
    const keyName = this.appliances.map((x) => x.id + "|" + x.nameLabel).sort().join(",");
    if (keyName !== this.keyName) {
      this.keyName = keyName;
      const current = this.k.shadowRoot.activeElement, focus = current && this.indoor.contains(current) ? (current.dataset.act || current.tagName) + "|" + (current.dataset.ent || "") : null;
      this.indoor.innerHTML = ICON.lightning + `<span class="ovt"></span>` +
        (this.appliances.length ? `<span class="ovk"><button type="button" data-act="mapData" aria-pressed="false">Power per room</button></span>` +
          `<div class="ovskala ovskala-el" hidden><i aria-hidden="true"></i><span>Green = under 50 W · yellow = a few hundred W · red = over 1 kW. Uncoloured = no metered appliances.</span></div>` : "") +
        (this.appliances.length ? `<details class="ovlista"${this.open ? " open" : ""}><summary></summary><ul>${this.appliances.map((x) =>
          `<li><button type="button" class="ovpost" data-act="app" data-ent="${esc(x.id)}">${esc(x.nameLabel)}<span class="kat"></span></button></li>`).join("")}</ul>` +
          `<p class="ovs">Tap an appliance to fly there. Only appliances with power measurement are shown here.</p></details>` : "");
      this.sam = null; this.katar = new Map([...this.indoor.querySelectorAll("[data-ent]")].map((b) => [b.dataset.ent, b.querySelector(".kat")]));
      if (focus) { const el = [...this.indoor.querySelectorAll("button,summary")].find((x) => (x.dataset.act || x.tagName) + "|" + (x.dataset.ent || "") === focus); if (el) el.focus(); }
    }
    this.drawExtra();
    if (sam !== this.sam) { this.indoor.querySelector(".ovt").innerHTML = sam; this.sam = sam; }
    const kb = this.indoor.querySelector('[data-act="mapData"]'), sk = this.indoor.querySelector(".ovskala-el");
    if (kb && kb.getAttribute("aria-pressed") !== String(this.mapData)) kb.setAttribute("aria-pressed", String(this.mapData));
    if (sk) sk.hidden = !this.mapData;
    const su = this.indoor.querySelector("summary"), st = tr(this.k._hass, "Measured appliances ({n} on)", { n: turnedOn });
    if (su && su.textContent !== st) su.textContent = st;
    for (const x of this.appliances) { const el = this.katar.get(x.id), t = this.catText(x); if (el && el.textContent !== t) el.textContent = t; }

    const ul = this.indoor.querySelector(".ovlista ul"), current = this.k.shadowRoot.activeElement;
    if (ul && !(current && ul.contains(current))) {
      const word = this.appliances.map((x) => x.id).join(","), now = [...ul.children].map((li) => li.firstChild.dataset.ent).join(",");
      if (word !== now) for (const x of this.appliances) ul.append(this.katar.get(x.id).closest("li"));
    }
  },

  place(id) {
    const k = this.k, cache = this.placeCache || (this.placeCache = new Map());
    if (cache.has(id)) return cache.get(id);
    let p = null;
    const obj = this.c.items[id], b = obj && k._itemsBox(obj);
    if (b) { p = b.getCenter(new THREE.Vector3()); p.y = b.max.y; p.floor = b.min.y; }
    else {
      const R = this.h.entities || {}, dv = R[id] && R[id].device_id;
      if (dv) { const ank = this.anchor || (this.anchor = k._entAnchor()); for (const e of Object.values(R)) if (e.device_id === dv && ank[e.entity_id]) { p = ank[e.entity_id].clone(); break; } }
      if (!p) { const room = k._entRoom(id); p = room ? k._roomMiddle(room) : null; }
    }
    if (p && p.floor == null) p.floor = k._iRoom(p.x, p.z) ? 0 : (k._data.mark && k._data.mark.level) || 0;
    cache.set(id, p); return p;
  },
  draw3d() {
    const k = this.k; if (!k._scen) return;
    this.anchor = null;
    if (!this.grp) { this.grp = new THREE.Group(); this.grp.name = "energy"; k._scen.add(this.grp); }
    let modified = false; const remaining = new Set();
    for (const x of this.appliances) {
      if (x.w == null || x.w < MIN_W) continue;
      const p = this.place(x.id); if (!p) continue;
      remaining.add(x.id);
      const txt = powerText(roundTo(x.w));
      let d = this.signs.get(x.id);
      if (d && !d.p.equals(p)) { this.takeAway(x.id); d = null; }
      if (!d) {
        const sp = tagSign(textSign([txt], { width: 256, height: 96, scale: 2.0, frame: "#efe4d0" }), "power");
        sp.position.set(p.x, p.y + 0.8, p.z);
        const glow = new THREE.Mesh(this.glowGeo, new THREE.MeshBasicMaterial({ color: 0xefe4d0, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }));
        glow.rotation.x = -Math.PI / 2; glow.position.set(p.x, p.floor + 0.03, p.z); glow.renderOrder = 18;
        const g = new THREE.Group(); g.name = "energi_" + x.id; g.add(sp, glow); this.grp.add(g);
        d = { g, sp, glow, txt: "", p: p.clone() }; this.signs.set(x.id, d); modified = true;
      }
      if (d.txt !== txt) { d.sp.userData.draw([txt]); d.txt = txt; modified = true; }
      const strength = Math.min(0.55, 0.15 + Math.log10(Math.max(x.w, 1)) * 0.12);
      if (Math.abs(d.glow.material.opacity - strength) > 0.02) { d.glow.material.opacity = strength; modified = true; }
    }
    for (const id of [...this.signs.keys()]) if (!remaining.has(id)) { this.takeAway(id); modified = true; }
    if (this.grp.visible === this.mapData) { this.grp.visible = !this.mapData; modified = true; }
    if (modified) k._drawNow();
  },

  perRoom() {
    const k = this.k, out = new Map();
    for (const x of this.appliances) {
      if (x.w == null || x.w < MIN_W) continue;
      const p = this.place(x.id), r = p && k._roomAt(p.x, p.z), g = r && k._roomGroup && k._roomGroup[r.id]; if (!g) continue;
      const s = out.get(g.id) || { w: 0, n: 0 }; s.w += x.w; s.n++; out.set(g.id, s);
    }
    return out;
  },
  middle(gr) {
    let bestOf = null, surface = -1;
    for (const id of gr.room) { const r = (this.k._room || []).find((q) => q.id === id); if (!r || !r.box) continue; const a = (r.box[2] - r.box[0]) * (r.box[3] - r.box[1]); if (a > surface) { surface = a; bestOf = r; } }
    return bestOf ? new THREE.Vector3((bestOf.box[0] + bestOf.box[2]) / 2, 1.2, (bestOf.box[1] + bestOf.box[3]) / 2) : null;
  },
  drawMap() {
    const k = this.k; if (!k._scen) return;
    if (!this.rgrp) { this.rgrp = new THREE.Group(); this.rgrp.name = "energi_rum"; k._scen.add(this.rgrp); }
    const per = this.perRoom(), floor = {}, remaining = new Set(); let modified = false;
    for (const gr of k._data.roomGroups || []) {
      floor[gr.id] = { c: 0, i: 0, over: true };
      const s = per.get(gr.id); if (!s) continue;
      const c = elColor(s.w), rows = [powerText(roundTo(s.w)), s.n === 1 ? "1 appliance" : `${s.n} appliances`], keyName = rows.join("|") + c.getHexString();
      let sp = this.roomSigns.get(gr.id);
      if (!sp) {
        const p = this.middle(gr); if (!p) continue;
        sp = tagSign(textSign(rows, { width: 320, height: 150, scale: 2.6, frame: "#" + c.getHexString() }), "power");
        sp.position.copy(p); sp.name = "energi_rum_" + gr.id; sp.userData.keyName = keyName;
        this.rgrp.add(sp); this.roomSigns.set(gr.id, sp); modified = true;
      } else if (sp.userData.keyName !== keyName) { sp.userData.draw(rows, { frame: "#" + c.getHexString() }); sp.userData.keyName = keyName; modified = true; }
      remaining.add(gr.id); floor[gr.id] = { c: c.getHex(), i: 0.6, over: true };
    }
    for (const id of [...this.roomSigns.keys()]) if (!remaining.has(id)) { this.takeAwayRoom(id); modified = true; }
    const sig = JSON.stringify(floor);
    if (sig !== this.floorSig) { this.floorSig = sig; k._floorAssign("energy", floor); } else if (modified) k._drawNow();
    return per;
  },
  takeAwayRoom(id) { const sp = this.roomSigns.get(id); if (!sp) return; sp.material.map.dispose(); sp.material.dispose(); sp.parent && sp.parent.remove(sp); this.roomSigns.delete(id); },
  clearMap() {
    for (const id of [...this.roomSigns.keys()]) this.takeAwayRoom(id);
    if (this.rgrp) { this.rgrp.parent && this.rgrp.parent.remove(this.rgrp); this.rgrp = null; }
    this.floorSig = null; this.k._floorAssign("energy", null);
  },
  assignMap(turnedOn) {
    const k = this.k;
    if (turnedOn) {
      const kl = k._fn && k._fn.activeOnes && k._fn.activeOnes.get("climate");
      if (kl && kl.mapData) kl.assignMap(false); if (kl && kl.balans) kl.assignBalans(false);
    }
    this.mapData = turnedOn;
    if (turnedOn) {
      if (!this.lifted) { this.lifted = k._displayMode !== 1; if (this.lifted) { k.show("inomhus"); this.liftNr = k._displayModeNr; } }
      const n = this.drawMap().size;
      this.notify(n ? `Power per room is shown: the floors are colored by what the appliances in the room draw, the number is shown in each room.${this.lifted ? " The roof is raised." : ""}` : "Power per room: no appliances that are on have a place in a room right now.");
    } else { this.clearMap(); this.returnTo(); this.notify("Power per room is off."); }
    this.draw(); this.draw3d();
  },
  returnTo() { const k = this.k; if (this.lifted && k._displayModeNr === this.liftNr && k._displayMode === 1) k.show("utomhus"); this.lifted = false; },
  notify,
  takeAway(id) {
    const d = this.signs.get(id); if (!d) return;
    d.sp.material.map.dispose(); d.sp.material.dispose(); d.glow.material.dispose();
    d.g.parent && d.g.parent.remove(d.g); this.signs.delete(id);
  },
  click(e) {
    const b = e.target.closest("button"); if (b && this.rad.contains(b) && b.dataset.act === "mapData") return this.assignMap(!this.mapData);
    if (!b || !this.rad.contains(b) || b.dataset.act !== "app") return;
    const p = this.place(b.dataset.ent);
    if (p) this.k._flyTo(p.x, p.z, 12); else this.k._moreInfo(b.dataset.ent);
  },
  stop() {
    clearTimeout(this.tm); clearTimeout(this.stm);
    const k = this.k; if (!k) return;
    if (this.mapData) { this.clearMap(); this.returnTo(); }
    for (const id of [...this.signs.keys()]) this.takeAway(id);
    if (this.glowGeo) this.glowGeo.dispose();
    if (this.grp) { this.grp.parent && this.grp.parent.remove(this.grp); this.grp = null; }
    k._ovTakeAway("energy"); k._drawNow();
  },
};
