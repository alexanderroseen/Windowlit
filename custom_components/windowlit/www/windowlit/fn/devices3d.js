import { showWaiting } from "./lamps-waiting.js";
import { phHtml } from "./icons.js";
import { itemOf } from "./house-frame.js";

import { hhmm, shortDate, say, byName } from "./lang.js";
import { mowRest, tempHome, tempUnit } from "./home-units.js";
import { linked } from "./inred-ha.js";
import { workOf, workState, workText } from "./item-state.js";
import { stateWord } from "./text.js";
import * as THREE from "../three.module.min.js";
import { readPos, writePos, modeStyle, heightError } from "./placement.js";
import * as SP from "./sensor-places.js";
import { groundAt } from "./ground-height.js";
import { doorAuto } from "./door-type.js";
import { showStatus } from "./style.js";
import { whyHtml, whyIn, whyOut } from "./quick-menu.js";
import { roomHtml, roomIn } from "./area-button.js";
import { doorHtml, doorIn } from "./door-choice.js";
import { character, sprite, cloth } from "../overview.js";
import { withoutClass } from "./item-names.js";
import { TOUCHES } from "./home-lists.js";
import { deviceSays, drawDevice, kindName, kindOfDevice, layerOf, rank, shareKey } from "./device-signs.js";
let itemsName, esc, CSS_escape;
export function dependencies(d) { ({ itemsName, esc, CSS_escape } = d); }

const ENT_LS = "sg_hus_lager";
const ENT_POS = "sg_enheter_pos";
const ENT_CAT = [["lamps", "Lights"], ["tv", "TV"], ["speaker", "Speakers"], ["read", "Locks and gates"], ["camera", "Cameras"], ["motion", "Motion"],
  ["opening", "Doors and windows"], ["leak", "Leak"], ["temp", "Temperature"], ["air", "Air quality"], ["valve", "Valves"], ["button", "Buttons and dimmers"], ["brand", "Alarms and sirens"], ["robot", "Robots"], ["climate", "Climate"]];
const ENT_CAT_NAME = Object.fromEntries(ENT_CAT);
export const ENT_HEIGHT = { tv: 1.2, speaker: 1.0, read: 1.1, camera: 2.4, motion: 2.1, opening: 1.2, leak: 0.1, temp: 1.5, air: 1.5, valve: 0.5, button: 1.2, brand: 2.4, robot: 0.15, climate: 0.8 };
export function entCat(id, st, dev) {
  const kind = kindOfDevice(id, st); if (kind) return kind === "air" && dev && dev.entry_type === "service" ? null : layerOf(kind);   // the air in the town, from a service on the net, is not a thing at home
  const dom = id.split(".")[0], dc = st.attributes.device_class || "";
  if (dom === "media_player") {
    const mod = String((dev && dev.model) || "");
    if (/cast group|dashboard display/i.test(mod)) return null;
    return dc === "tv" || /\btv\b|chromecast|apple tv|shield/i.test(mod) ? "tv" : "speaker";
  }
  if (dom === "lock" || dom === "cover") return "read";
  if (dom === "camera") return /_map/.test(id) ? null : "camera";
  if (dom === "binary_sensor") return TOUCHES.has(dc) ? "motion" : ["door", "window", "opening", "garage_door"].includes(dc) ? "opening" : dc === "moisture" ? "leak" : null;
  if (dom === "sensor") return dc === "temperature" ? "temp" : null;
  if (dom === "event") return /_action$/.test(id) ? "button" : null;
  if (dom === "vacuum" || dom === "lawn_mower") return "robot";
  if (dom === "climate" || dom === "fan") return "climate";
  return null;
}

export function entCondition(cat, st, opt = {}) {
  const s = st ? st.state : "unavailable", out = { active: false, error: s === "unavailable", idle: false, text: "", desc: s };
  if (cat === "robot" && st && st.entity_id.startsWith("lawn_mower.") && opt.winter && !["mowing", "returning"].includes(s)) {
    out.error = false; out.idle = true; out.desc = "in winter storage";
    if (s === "error" || s === "unavailable") out.detail = s === "error" ? "reports an error (normal when it is switched off)" : "not responding (normal when it is switched off)";
    return out;
  }
  const word = (m) => m[s] || s, kind = st && st.entity_id ? kindOfDevice(st.entity_id, st) : "";
  if (kind) { if (kind === "valve") out.desc = word({ open: "open", closed: "closed", opening: "opening", closing: "closing" }); deviceSays(kind, st, out, opt.h); if (s === "unavailable") out.desc = "not responding"; return out; }
  if (cat === "tv" || cat === "speaker") { out.active = ["playing", "on", "paused", "buffering"].includes(s); out.desc = word({ playing: "playing", paused: "paused", on: "on", off: "off", idle: "idle", standby: "standby", buffering: "loading" }); }
  else if (cat === "read" && st && st.entity_id.startsWith("lock.")) { out.active = s !== "locked"; out.error ||= s === "jammed"; out.desc = word({ locked: "locked", unlocked: "unlocked", open: "open", jammed: "is jammed", locking: "locking", unlocking: "unlocking" }); }
  else if (cat === "read") { out.active = s !== "closed"; out.desc = word({ closed: "closed", open: "open", opening: "opening", closing: "closing" }); }
  else if (cat === "camera") out.desc = word({ idle: "idle", recording: "recording", streaming: "streaming" });
  else if (cat === "motion") { out.active = s === "on"; out.desc = out.active ? "motion now" : "no motion"; }
  else if (cat === "opening") { out.active = s === "on"; out.desc = out.active ? "open" : "closed"; }
  else if (cat === "leak") { out.active = s === "on"; out.alarm = out.active; out.desc = out.active ? "LEAK – alarm" : "dry"; }
  else if (cat === "temp") { const v = opt.h ? tempHome(opt.h, st) : parseFloat(s); out.text = Number.isFinite(v) ? v.toFixed(1).replace(".", globalThis.sgD || ",") + "°" : "–"; out.desc = Number.isFinite(v) ? out.text.replace("°", " " + tempUnit(opt.h)) : s; const f = parseFloat(opt.moisture); if (Number.isFinite(f)) out.desc += ` · ${say("{a} % humidity", { a: Math.round(f) })}`; }
  else if (cat === "button") out.desc = st && st.attributes.event_type ? say("latest: {a}", { a: st.attributes.event_type }) : "no press yet";
  else if (cat === "robot") { out.active = ["cleaning", "mowing", "returning"].includes(s); out.error ||= s === "error"; out.desc = word({ docked: "docked", cleaning: "cleaning", mowing: "mowing", returning: "returning home", error: "error", paused: "paused", idle: "idle" }); }
  else if (cat === "climate") { out.active = s !== "off"; out.desc = word({ heat: "heating", off: "off", on: "on", cool: "cooling", auto: "auto" }); }
  if (s === "unavailable") out.desc = "not responding";
  return out;
}
function entDraw(x, cat, t, kind) {
  x.clearRect(0, 0, 128, 128);
  const alarm = !!t.alarm, fg = alarm ? "#ffffff" : t.active ? "#171512" : "#ffffff";
  x.beginPath(); x.arc(64, 64, 54, 0, Math.PI * 2); x.fillStyle = alarm ? "#c62828" : t.active ? "#efe4d0" : "rgba(23,21,18,.9)"; x.fill();
  x.lineWidth = t.error || alarm ? 10 : 5; x.strokeStyle = alarm ? "#ffffff" : t.error ? "#ff7d5c" : t.active ? "#171512" : "#ffffff"; x.stroke();
  x.strokeStyle = fg; x.fillStyle = fg; x.lineWidth = 7; x.lineCap = "round"; x.lineJoin = "round";
  const rr = (a, b, w, h, r) => { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); };
  const ring = (cx, cy, r, fill) => { x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); fill ? x.fill() : x.stroke(); };
  if (drawDevice(x, kind, t)) { /* drawn there */ }
  else if (cat === "tv") { rr(28, 36, 72, 46, 6); x.stroke(); x.beginPath(); x.moveTo(50, 94); x.lineTo(78, 94); x.stroke(); }
  else if (cat === "speaker") { rr(42, 26, 44, 76, 10); x.stroke(); ring(64, 74, 12); ring(64, 44, 5, true); }
  else if (cat === "read") { x.beginPath(); x.arc(64, 52, 15, Math.PI, 0); x.lineTo(79, 62); x.moveTo(49, 62); x.lineTo(49, 52); x.stroke(); rr(40, 60, 48, 38, 6); x.fill(); x.fillStyle = t.active ? "#efe4d0" : "#171512"; ring(64, 76, 6, true); }
  else if (cat === "camera") { rr(26, 46, 54, 36, 6); x.stroke(); x.beginPath(); x.moveTo(82, 58); x.lineTo(100, 46); x.lineTo(100, 82); x.lineTo(82, 70); x.closePath(); x.stroke(); }
  else if (cat === "motion") { ring(46, 64, 8, true); for (const r of [20, 34]) { x.beginPath(); x.arc(46, 64, r, -0.85, 0.85); x.stroke(); } }
  else if (cat === "opening") { rr(44, 26, 40, 76, 3); x.stroke(); ring(74, 66, 5, true); }
  else if (cat === "temp") { x.font = `bold ${t.text.length > 4 ? 34 : 40}px system-ui, sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.direction = "ltr"; x.fillText(t.text, 64, 67); }
  else if (cat === "button") { rr(42, 28, 44, 72, 10); x.stroke(); x.beginPath(); x.moveTo(54, 46); x.lineTo(74, 46); x.moveTo(54, 82); x.lineTo(74, 82); x.stroke(); ring(64, 64, 6, true); }
  else if (cat === "brand") { ring(64, 64, 26); ring(64, 64, 8, true); }
  else if (cat === "leak") { x.beginPath(); x.moveTo(64, 26); x.bezierCurveTo(78, 46, 88, 58, 88, 72); x.arc(64, 72, 24, 0, Math.PI); x.bezierCurveTo(40, 58, 50, 46, 64, 26); x.closePath(); x.stroke(); x.beginPath(); x.moveTo(34, 104); x.lineTo(94, 104); x.stroke(); }
  else if (cat === "robot") { ring(64, 64, 30); x.beginPath(); x.arc(64, 64, 17, Math.PI * 1.15, Math.PI * 1.85); x.stroke(); ring(64, 72, 5, true); }
  else if (cat === "climate") { for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3; x.beginPath(); x.ellipse(64 + Math.cos(a) * 17, 64 + Math.sin(a) * 17, 17, 9, a, 0, Math.PI * 2); x.fill(); } }
  if (t.idle) {
    x.beginPath(); x.arc(104, 24, 17, 0, Math.PI * 2); x.fillStyle = "#f3eee6"; x.fill(); x.lineWidth = 3; x.strokeStyle = "#171512"; x.stroke();
    x.strokeStyle = "#171512"; x.lineWidth = 2.6; x.lineCap = "round";
    for (let i = 0; i < 6; i++) {
      const v = i * Math.PI / 3 - Math.PI / 2, ax = Math.cos(v), ay = Math.sin(v), px = 104 + ax * 7, py = 24 + ay * 7;
      x.beginPath(); x.moveTo(104, 24); x.lineTo(104 + ax * 12, 24 + ay * 12);
      for (const s of [-1, 1]) { const w = v + s * 0.75; x.moveTo(px, py); x.lineTo(px + Math.cos(w) * 4.5, py + Math.sin(w) * 4.5); }
      x.stroke();
    }
  }
  if (alarm) { x.fillStyle = "#ffffff"; x.strokeStyle = "#c62828"; x.lineWidth = 5; x.fillRect(88, 6, 34, 34); x.strokeRect(88, 6, 34, 34); x.fillStyle = "#c62828"; x.font = "bold 30px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("!", 105, 25); return; }
  if (t.active && !t.error) { x.beginPath(); x.arc(104, 24, 15, 0, Math.PI * 2); x.fillStyle = "#171512"; x.fill(); x.lineWidth = 4; x.strokeStyle = "#ffffff"; x.stroke(); }
  if (t.error) { x.fillStyle = "#ff7d5c"; x.strokeStyle = "#1b1b1b"; x.lineWidth = 5; x.fillRect(88, 6, 34, 34); x.strokeRect(88, 6, 34, 34); x.fillStyle = "#1b1b1b"; x.font = "bold 30px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("!", 105, 25); }
}

class Devices3d {

  _entOnCat(k) { return !!(this._entChoice && this._entChoice.has(k)); }

  _entChipsBuild() {
    const rad = this.shadowRoot.querySelector(".chips.lager");
    if (this._config.layer === false) { rad.hidden = true; return; }
    try { this._entChoice = new Set(JSON.parse(localStorage.getItem(ENT_LS) || "[]").map((k) => ({ lampor: "lamps", hogtalare: "speaker", las: "read", kamera: "camera", rorelse: "motion", oppning: "opening", lack: "leak", knapp: "button", klimat: "climate" })[k] || k).filter((k) => ENT_CAT_NAME[k])); } catch (e) { this._entChoice = new Set(); }
    for (const [id, nameLabel] of ENT_CAT) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "chip"; b.dataset.k = id; b.setAttribute("aria-pressed", String(this._entChoice.has(id)));
      b.innerHTML = `${esc(nameLabel)}<span class="antal"></span>`;
      b.addEventListener("click", () => this._entChoose(id));
      rad.appendChild(b);
    }
    const f = document.createElement("button");
    f.type = "button"; f.className = "lagerflytt"; f.hidden = true; f.setAttribute("aria-pressed", "false"); f.textContent = "Move the symbols";
    f.addEventListener("click", () => this._entMoveMode(!this._entMove));
    rad.appendChild(f);
    this.shadowRoot.querySelector(".entlista").addEventListener("click", (e) => { const b = e.target.closest("button[data-e]"); if (b) this._control ? this._control.open(b.dataset.e) : this._moreInfo(b.dataset.e); });
  }

  /** Is there a device to move? Counted again only when the home has got more or fewer entities: this is asked at every redraw of the menu. */
  _entCanMove() {
    const h = this._hass; if (!this._entChoice || !this._scen || !h || !h.entities || !h.states || !this._data.zigbee) return false;
    const n = Object.keys(h.states).length; if (this._entAny && this._entAny.n === n) return this._entAny.some;
    this._entAny = { n, some: this._entSubset(new Set()).length > 0 }; return this._entAny.some;
  }
  /** Devices are shown under Layers a kind at a time, and none from the start. To move them they have to be seen: all kinds are shown until the moving is over. The person's own choice is not changed. */
  _entShowToMove(on) {
    const lent = this._entLent || new Set();
    if (on) { if ([...this._entChoice].some((k) => k !== "lamps")) return; for (const [k] of ENT_CAT) if (k !== "lamps") { lent.add(k); this._entChoice.add(k); } this._entLent = lent; }
    else { if (!lent.size) return; for (const k of lent) this._entChoice.delete(k); lent.clear(); }
    this._entShow(null);
  }

  _entChoose(k) {
    if (this._entLent) this._entLent.delete(k);
    if (this._entChoice.has(k)) this._entChoice.delete(k); else this._entChoice.add(k);
    try { localStorage.setItem(ENT_LS, JSON.stringify([...this._entChoice].filter((x) => !(this._entLent && this._entLent.has(x))))); } catch (e) {}
    this._entShow(this._entChoice.has(k) ? k : null);
  }

  _entStart() { if (this._entChoice && this._entChoice.size) this._entShow(null); }

  async _entShow(fresh) {
    if (!this._scen || !this._entChoice || !this._fnShow) return;
    const rad = this.shadowRoot.querySelector(".chips.lager");
    for (const b of rad.querySelectorAll(".chip")) b.setAttribute("aria-pressed", String(this._entChoice.has(b.dataset.k)));

    this._lampInit(); if (this._entChoice.has("lamps")) this._lampSelection();
    for (const L of this._lampM.values()) if (L.mark) L.mark.visible = this._lampMove || this._entChoice.has("lamps");
    showWaiting(this);
    const others = [...this._entChoice].some((k) => k !== "lamps");
    if (others && !this._entBuilt && this._hass) await this._entBuild();
    if (!this._scen || !this._fnShow) return;
    if (this._entGroup) {
      for (const part of this._entMesh.values()) part.visible = this._entChoice.has(part.userData.cat);
      this._entGroup.visible = others;
    }
    const admin = this.isAdmin();
    rad.querySelector(".lagerflytt").hidden = !(others && admin);
    if (!others && this._entMove) this._entMoveMode(false);
    if (this._entSelected && !(this._entMesh.get(this._entSelected) || {}).visible) this._closePanel(false);
    this._entCount(); this._entListDraw(true); this._entDrawSymbols();
    if (fresh) {
      const n = fresh === "lamps" ? this._lampVisibleOnesCount() : [...(this._entMesh || new Map()).values()].filter((d) => d.userData.cat === fresh).length;
      const notL = fresh === "lamps" ? [] : [...(this._entMesh || new Map()).values()].filter((d) => d.userData.cat === fresh && d.userData.place === "rad"), not = notL.length;
      this._message(`${say("{a}: {b} on the map.", { a: say(ENT_CAT_NAME[fresh]), b: n })} ${not ? (admin ? say("{a}: turn on Move the symbols and drag them to where they sit.", { a: this._notText(notL.map((d) => d.userData.zoneArea)) }) : `${this._notText(notL.map((d) => d.userData.zoneArea))}.`) : say("Tap one for more information.")}`);
      clearTimeout(this._entWithT); this._entWithT = setTimeout(() => this._message(""), not ? 6000 : 3000);
    }
    this._drawNow();
  }

  _entCount() {
    const n = {};
    for (const part of (this._entMesh || new Map()).values()) n[part.userData.cat] = (n[part.userData.cat] || 0) + 1;
    if (this._lampM) n.lamps = this._lampVisibleOnesCount();
    for (const b of this.shadowRoot.querySelectorAll(".chips.lager .chip")) {
      const k = b.dataset.k, s = b.querySelector(".antal"), v = this._entBuilt || k === "lamps" ? n[k] || 0 : null;
      s.textContent = v === null ? "" : ` (${v})`;
      b.setAttribute("aria-label", say(ENT_CAT_NAME[k]) + (v === null ? "" : `, ${say("{n} devices", { n: v })}`));
    }
  }

  _entSubset(keep) {
    const h = this._hass, d = this._data;
    if (!h || !h.entities || !h.states) return [];
    const dev = (e) => (e.device_id && h.devices && h.devices[e.device_id]) || null;
    const hasCamera = new Set(), hasSensor = new Set(), alla = [], moisture = {}, more = new Set();
    for (const e of Object.values(h.entities)) {
      const st = h.states[e.entity_id];
      const winterMower = e.entity_id.startsWith("lawn_mower.") && mowRest(this._hass, this._config.mowSeason, this._data, this._seasonDate());
      if (!st || !e.device_id || e.hidden || e.entity_category || (st.state === "unavailable" && !winterMower && !(keep && keep.has(e.entity_id)))) continue;
      const dv = dev(e), cat = entCat(e.entity_id, st, dv);
      const kind = kindOfDevice(e.entity_id, st), damp = kind === "air" && st.attributes.device_class === "humidity";
      if (damp) moisture[e.device_id] ||= e.entity_id;
      if (!cat) continue;
      if (!damp && kind !== "siren") more.add(e.device_id);
      if (cat === "camera") hasCamera.add(e.device_id);
      if (cat === "motion" || cat === "brand" || cat === "leak") hasSensor.add(e.device_id);
      alla.push({ e, st, dv, cat, kind, damp });
    }
    {
      const dd = new Set();
      for (const n of Object.keys(this._hiddenOnes || {})) {
        if (!n.startsWith("ent:")) continue;
        const e = h.entities[n.slice(4)], st = e && h.states[e.entity_id];
        if (!e || !e.device_id) continue;
        const c = st && entCat(e.entity_id, st, dev(e)); dd.add(c ? shareKey(e.entity_id, c, kindOfDevice(e.entity_id, st), e.device_id) : "*|" + e.device_id);
      }
      if (dd.size) for (let i = alla.length - 1; i >= 0; i--) { const x = alla[i]; if (dd.has(shareKey(x.e.entity_id, x.cat, x.kind, x.e.device_id)) || dd.has("*|" + x.e.device_id)) alla.splice(i, 1); }
    }
    const click = new Set(Object.values(d.clickable || {})), own = new Set(this._entCatalogue().map(([ent]) => ent));   // of two that say the same on one device, the one that a thing in the home is connected to: the symbol sits on the thing
    const prio = (x) => rank(x.kind, x.st) + (own.has(x.e.entity_id) ? -100 : 0) + (click.has(x.e.entity_id) ? 0 : 20) + (x.e.platform === "music_assistant" ? 10 : 0) + (/_(main|clear)$/.test(x.e.entity_id) ? 0 : 2) + (/_(rorelse|occupancy|motion)$/.test(x.e.entity_id) ? 0 : 1);
    const bestOf = {};
    for (const x of alla) {
      if (x.cat === "motion" && hasCamera.has(x.e.device_id)) continue;
      if (x.cat === "temp" && hasSensor.has(x.e.device_id)) continue;
      if ((x.damp || x.kind === "siren") && more.has(x.e.device_id) && !own.has(x.e.entity_id)) continue;   // a thermometer says its humidity itself, and an alarm or a camera has its siren in it
      const dn = x.dv && (x.dv.name_by_user || x.dv.name);
      const keyName = x.cat === "tv" || x.cat === "speaker" ? "m|" + String(dn || x.e.entity_id).trim().toLowerCase() : shareKey(x.e.entity_id, x.cat, x.kind, x.e.device_id);
      if (!bestOf[keyName] || prio(x) < prio(bestOf[keyName])) bestOf[keyName] = x;
    }
    return Object.values(bestOf).filter((x) => !this._isHidden("ent", x.e.entity_id)).map((x) => {
      const dn = x.dv && (x.dv.name_by_user || x.dv.name), fn = String(x.st.attributes.friendly_name || x.e.entity_id);
      const nameLabel = ((["tv", "speaker", "camera", "button", "robot", "read"].includes(x.cat) || ["siren", "moist", "dry", "boiler"].includes(x.kind)) && dn ? dn : withoutClass(fn)).trim();
      const out = { id: x.e.entity_id, cat: x.cat, kind: x.kind, nameLabel, area: x.e.area_id || (x.dv && x.dv.area_id) || null };
      if (x.cat === "temp" && moisture[x.e.device_id]) out.moisture = moisture[x.e.device_id];
      if (x.cat === "motion") out.cone = SP.coneFor(x.e.entity_id, x.st.attributes.device_class, x.dv && x.dv.model);
      return out;
    }).sort((a, b) => a.cat.localeCompare(b.cat) || byName(a.nameLabel, b.nameLabel));
  }

  /** The things from the catalogue that an entity is connected to, as [entity, id]: its symbol belongs there and nowhere else. A lamp has no symbol. */
  _entCatalogue() {
    const own = { ...this._data.planItems, ...this._fmStorage };
    return Object.entries((this._data.hooks || {}).lampObject || {}).filter(([id, ent]) => own[id]?.type && !ent.startsWith("light.")).map(([id, ent]) => [ent, id]);
  }
  /** Called what it is: the thing from the catalogue has a name of its own, the rest of the model has names that say it. */
  _entItemsName(n) { return ((this._fmStorage || {})[n] || (this._data.planItems || {})[n] || {}).nameLabel || itemsName(n); }

  /** Where each entity sits in the model. With only: that entity alone, and then the rest of the house is not worked through. */
  _entAnchor(only) {
    const out = {}, nameLabel = itemOf(this._data);
    for (const [ent, obj] of Object.entries(this._entConn || {})) if (this._isItems(obj)) nameLabel[ent] = obj;
    for (const [ent, id] of this._entCatalogue()) nameLabel[ent] ||= id;
    const one = only && nameLabel[only]; if (only && !one) return out;
    if (one) for (const m of this._meshPerName[one] || []) m.updateWorldMatrix(true, true); else this._scen.updateMatrixWorld(true);
    const usr = {};
    for (const [ent, obj] of Object.entries(nameLabel)) {
      if (one && obj !== one) continue;
      const box = this._itemsBox(obj);
      if (!box) continue;
      const c = box.getCenter(new THREE.Vector3()), n = usr[obj] = (usr[obj] || 0) + 1;
      c.y += (n - 1) * 0.5;
      c.obj = obj; out[ent] = c;
    }
    return out;
  }

  async _entBuild() {
    const h = this._hass, d = this._data;
    if (!h || !this._scen || !d.zigbee || this._entBuilding) return;
    this._entBuilding = true; this._entRef2 = h.entities;
    let pos = {};
    do {
      while (this._scen && this._dragOngoing()) await new Promise((r) => setTimeout(r, 200));
      try { const r = await this._readOut(ENT_POS); pos = r || {}; } catch (e) { this._error("device positions", e); }
      await this._entConnRead(); await this._nameRead();
    } while (this._scen && this._dragOngoing());
    this._entBuilding = false;
    if (!this._scen) return;
    this._entPos = pos;
    if (this._entGroup) {
      this._scen.remove(this._entGroup);
      for (const part of this._entMesh.values()) { part.userData.sp.material.map.dispose(); part.userData.sp.material.dispose(); SP.clearCone(part.userData.coneG); SP.clearCone(part.userData.frame); }
    }
    const itemList = this._entSubset(new Set(this._entMesh ? this._entMesh.keys() : [])), Z = d.zigbee, auto = this._zbAuto(itemList.map((x) => ({ id: x.id, area: x.area })));
    const anchor = this._entAnchor(), outdoor = new Set(Z.outdoor || []), res = this._zbResources();
    const group = new THREE.Group(); group.name = "deviceList";
    this._entMesh = new Map();
    let rad = 0;
    for (const x of itemList) {
      const a = anchor[x.id];
      let std, y, floor, place;
      if (a) { std = [a.x, a.z]; y = a.y; floor = a.y; place = "items"; }
      else if (auto[x.id]) { std = this._zbToM(auto[x.id]); floor = outdoor.has(x.area) ? groundAt(d, ...std) : this._roomY(x.area); y = floor + ENT_HEIGHT[x.cat]; place = "region"; }
      else { std = [1 + rad * 0.65, 12.2]; rad++; floor = groundAt(d, ...std); y = floor + ENT_HEIGHT[x.cat]; place = "rad"; }
      const linked = !!(a && this._entConn && this._entConn[x.id] === a.obj);
      if (linked) place = "linked";
      const pl = linked ? null : readPos(pos[x.id]), saved = !!pl, stdMode = (SP.STD[x.cat] || {}).modeKey || "own";

      let stdP = null;
      if (!a && x.cat === "opening") {
        const o = (d.openings || []).find((q) => q.ent === x.id), b = o && o.object[0] && this._itemsBox(o.object[0]);
        if (b) { const s = SP.openingNear(this, b.getCenter(new THREE.Vector3()).x, b.getCenter(new THREE.Vector3()).z, 0.01, o.object[0]); if (s) { std = [s.x, s.z]; y = s.y; place = "opening"; stdP = { modeKey: "opening", turnedOn: o.object[0], h: s.y }; } }
      }

      const base = linked ? null : saved ? { modeKey: pl.modeKey || (a ? "own" : stdMode), h: Number.isFinite(pl.h) ? pl.h : a && !pl.modeKey ? y : undefined, turnedOn: pl.turnedOn, aimDir: pl.aimDir }
        : a ? null : stdP || { modeKey: stdMode };
      const part = new THREE.Group(); part.position.set(saved ? pl.x : std[0], y, saved ? pl.z : std[1]);
      const c = cloth();
      const tex = character(c);
      const sp = sprite(tex);
      sp.renderOrder = 24; part.add(sp);
      const line = new THREE.Line(res.dash, res.line); line.renderOrder = 19.5; part.add(line);
      part.userData = Object.assign({ sp, c, tex, y, floor, line, std, stdP, p: base, pl: null, cone: null, coneG: null, frame: null, zoneArea: x.area || null, place: saved ? "saved" : place, place0: place, keyName: null, radius: 22, items: a ? a.obj : null,
        missing: !!(this._entConn && this._entConn[x.id] && !this._isItems(this._entConn[x.id])) }, x);
      if (base) this._entPutAt(part, false); else this._entLine(part);
      part.visible = this._entChoice.has(x.cat);
      group.add(part); this._entMesh.set(x.id, part);
    }
    this._entGroup = group; this._scen.add(group); this._entBuilt = true;
    this._entDrawSymbols();
  }

  _entDrawSymbols() {
    let modified = false;
    for (const part of (this._entMesh || new Map()).values()) {
      const u = part.userData, fu = u.moisture && this._stat(u.moisture);
      const t = entCondition(u.cat, this._stat(u.id), { h: this._hass, winter: mowRest(this._hass, this._config.mowSeason, this._data, this._seasonDate()), moisture: fu && fu.state }), k = `${t.active}|${t.error}|${t.idle}|${t.text}|${t.alarm}|${t.desc}`;
      u.t = t;
      if (k === u.keyName) continue;
      u.keyName = k; entDraw(u.c.getContext("2d"), u.cat, t, u.kind); u.tex.needsUpdate = true; modified = true;
      this._entConeShown(part); this._entFrame(part);
    }
    const puls = this._config.animera !== false && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    this._entPuls = puls && !!(this._entGroup && this._entGroup.visible) && [...(this._entMesh || new Map()).values()].some((d) => d.visible && d.userData.t && d.userData.t.alarm);
    return modified;
  }

  _entHass() {
    if (!this._fnShow || !this._entChoice || !this._entChoice.size || !this._scen) return;
    const h = this._hass;
    if (!this._entBuilt || (h.entities && this._entRef2 && h.entities !== this._entRef2)) {
      if ([...this._entChoice].some((k) => k !== "lamps") && !this._entBuilding) this._entBuild().then(() => this._entShow(null));
      else if (this._entChoice.has("lamps")) this._entListDraw(false);
      return;
    }

    const now = Date.now();
    if (now - (this._entCheckT || 0) > 15000 && !this._entBuilding) {
      this._entCheckT = now;
      if (this._entSubset(new Set(this._entMesh.keys())).some((x) => !this._entMesh.has(x.id))) { this._entBuild().then(() => this._entShow(null)); return; }
    }
    const modified = this._entDrawSymbols();
    this._entListDraw(false);
    if (modified) { if (this._entSelected) this._showEnt(this._entSelected); this._drawNow(); }
  }

  /* The things from the catalogue that are connected and are not lamps: they are called what they are, with their state in words. */
  _entThings() {
    const own = { ...this._data.planItems, ...this._fmStorage }, seen = new Set();
    return Object.entries(this._data.hooks.lampObject || {}).filter(([id, ent]) => own[id]?.type && !ent.startsWith("light.") && !this._isHidden("lamp", ent) && !seen.has(ent) && seen.add(ent)).map(([id, ent]) => {
      const f = linked(own[id]), st = this._stat(ent), works = workOf(f.type, ent) && workState(f.type, st, undefined, this._hass);
      return { id: ent, nameLabel: this._name(ent), cat: f.nameLabel, desc: works && works.known ? workText(this._hass, f.type, st) : stateWord(this._hass, st || { state: "unavailable" }), active: works ? !!works.sign && works.sign !== "level" : this._on(ent) };
    });
  }

  _entListDraw(force) {
    const det = this.shadowRoot.querySelector(".entlista");
    const rows = [];
    if (this._entOnCat("lamps") && this._lampM) for (const ent of this._lampM.keys()) {
      if (this._isHidden("lamp", ent)) continue;
      const { spot: sp, base } = this._lampM.get(ent), turnedOn = this._on(sp ? sp.ent : base || ent);
      rows.push({ id: ent, nameLabel: this._name(ent), cat: "Lamp", desc: say(turnedOn ? "on (light)" : "off (light)"), active: turnedOn });
    }
    if (this._entOnCat("lamps") && this._lampM) for (const ent of new Set(this._lampFm.map(([e]) => e))) if (ent.startsWith("light.") && !this._lampM.has(ent)) rows.push({ id: ent, nameLabel: this._name(ent), cat: "Lamp", desc: say(this._on(ent) ? "on (light)" : "off (light)"), active: this._on(ent) });
    if (this._entOnCat("lamps") && this._lampM) rows.push(...this._entThings().filter((r) => { const part = this._entMesh?.get(r.id); return !(part && part.visible && this._entChoice.has(part.userData.cat)); }));   // a thing whose symbol is shown is one row, not two
    for (const part of (this._entMesh || new Map()).values()) {
      const u = part.userData;
      if (!part.visible || !this._entChoice.has(u.cat)) continue;
      rows.push({ id: u.id, nameLabel: u.nameLabel, cat: say(kindName(u.kind) || ENT_CAT_NAME[u.cat]), desc: say((u.t && u.t.desc) || ""), active: !!(u.t && u.t.active), zoneArea: u.items ? say("on {a}", { a: say(this._entItemsName(u.items)) }) : (u.starI = this._starI(part.position.x, part.position.z, u.area, part.position.y)) ? say("in {a}", { a: u.starI }) : u.area && this._hass.areas && this._hass.areas[u.area] ? this._hass.areas[u.area].name : "" });
    }
    det.hidden = !rows.length;
    const sig = rows.map((r) => r.id + r.desc + r.active + r.zoneArea).join("|");
    if (!force && sig === this._entListSig) return;
    this._entListSig = sig;
    det.querySelector("summary").textContent = say("List of what is shown on the map ({a})", { a: rows.length });
    const current = this.shadowRoot.activeElement, currentId = current && current.dataset ? current.dataset.e : null;
    det.querySelector("ul").innerHTML = rows.map((r) => `<li><button type="button" class="${r.active ? "aktiv" : ""}" data-e="${esc(r.id)}">${esc(r.nameLabel)}<span class="kat">${esc([r.cat, r.zoneArea, r.desc].filter(Boolean).join(" · "))}</span></button></li>`).join("");
    if (currentId) { const b = det.querySelector(`button[data-e="${CSS_escape(currentId)}"]`); if (b) b.focus(); }
  }

  _entScale() {
    if (!this._entGroup || !this._entGroup.visible) return;
    if (this._entConeLast !== this._entSelected) { this._entConeLast = this._entSelected; for (const d of this._entMesh.values()) this._entConeShown(d); }
    const narrow = this._frame_el.clientWidth < 600, h = this._frame_el.clientHeight || 1, k = h / (2 * Math.tan((this._cam.fov * Math.PI) / 360));
    const px = narrow ? 30 : 36;
    for (const part of this._entMesh.values()) {
      if (!part.visible) continue;
      const perM = k / (this._cam.position.distanceTo(part.position) || 1), u = part.userData;
      const puls = this._entPuls && u.t && u.t.alarm ? 1 + 0.22 * Math.abs(Math.sin(performance.now() / 260)) : 1;
      u.sp.scale.setScalar(px * (u.id === this._entSelected ? 1.3 : 1) * puls / perM);
      u.radius = Math.max(22, px / 2);
    }
  }

  _pickUpEnt(e) {
    if (!this._entGroup || !this._entGroup.visible || !this._cam) return null;
    const r = this._canvas.getBoundingClientRect(), v = new THREE.Vector3(), x = e.clientX - r.left, y = e.clientY - r.top;
    let bestOf = null, spacing = Infinity;
    this._cam.updateMatrixWorld();
    for (const [id, part] of this._entMesh) {
      if (!part.visible) continue;
      v.copy(part.position).project(this._cam);
      if (v.z > 1) continue;
      const a = Math.hypot(((v.x + 1) / 2) * r.width - x, ((1 - v.y) / 2) * r.height - y);
      if (a <= part.userData.radius && a < spacing) { spacing = a; bestOf = id; }
    }
    return bestOf;
  }

  _showEnt(id, txt) {
    const part = this._entMesh && this._entMesh.get(id);
    if (!part) return;
    if (this._entSelected !== id || this._panel.hidden) whyOut(this);
    const u = part.userData, current = this.shadowRoot.activeElement, currentKey = current && this._panel.contains(current) && current.dataset ? current.dataset.key : null;
    this._selected = null; this._plantSelected = null; this._zbSelected = null; this._lampSelected = null; this._entSelected = id;
    this._entConeLast = id; for (const d of this._entMesh.values()) this._entConeShown(d);
    this._floorColor(); this._updateChips();
    const rad = (k, v) => (v ? `<dt>${k}</dt><dd>${esc(v)}</dd>` : "");
    const area = u.area && this._hass.areas && this._hass.areas[u.area] ? this._hass.areas[u.area].name : "no area";
    const place = say({ saved: "Placed by you", linked: "Attached to the object", items: "At the object in the model", opening: "At the door/window in the model", region: "Automatic (in the area) – not placed", rad: "Not placed – in a row in front of the house" }[u.place])
      + (u.missing ? ` ${say("(the pinned item no longer exists in the model)")}` : "");
    const pt = u.pl ? SP.sensorPlaceText(u.pl, itemsName) : "", st = this._stat(u.id);
    const latest = SP.SENSOR.has(u.cat) && st && st.last_changed ? `${shortDate(this._hass, st.last_changed)} ${hhmm(this._hass, st.last_changed)}` : "";
    const cone = u.cone && u.p ? `${say("about {a}°, {b} m (assumed)", { a: u.cone.angle, b: u.cone.range })} · ${SP.aimDirText(u.p.aimDir)}` : "";
    this._highlight("selected", u.items);
    let conn = "";
    if (this._entMove) {
      const opt = this._itemsNear(part.position).map(([n, d]) => `<option value="${esc(n)}"${n === u.items && u.place === "linked" ? " selected" : ""}>${esc(itemsName(this._plotItem(n) || n))} (${d.toFixed(1).replace(".", globalThis.sgD || ",")} m)</option>`).join("");
      conn = `<div class="kopp"><label for="ekopp">Sits on:</label><select id="ekopp" data-act="ekopp" data-key="ek"><option value="">No item</option>${opt}</select>
        <button type="button" class="alla" data-act="evalj" data-key="not">Pick an object in 3D</button>${u.place === "linked" ? `<button type="button" class="alla" data-act="elossa" data-key="el">${say("Detach from {a}", { a: esc(say(itemsName(this._plotItem(u.items) || u.items))) })}</button>` : ""}</div>`;
    }
    this._panel.setAttribute("aria-label", u.nameLabel);
    this._panel.innerHTML = `${phHtml(esc(u.nameLabel))}
      ${this._entMove && u.place !== "linked" ? `${this._finHtml("ent", id, "Move the symbol", 'data-act="eflytt"', txt || "Drag the symbol to the right place, or use the arrows and the measurements.")}
      ${u.p ? this._entModeHtml(u) : ""}
      ${u.place === "saved" ? `<button type="button" class="alla" data-act="ereset" data-key="er">Reset automatic mode</button>` : ""}
      ${this._entNotExposed().length ? `<button type="button" class="alla" data-act="enasta" data-key="en">${say("Next to place ({n} left)", { n: this._entNotExposed().length })}</button>` : ""}` : ""}
      ${conn}
      <div class="vx"><dl>${rad("Type", kindName(u.kind) || ENT_CAT_NAME[u.cat])}${rad("State", u.t && u.t.desc)}${rad("Robot", u.t && u.t.detail)}${rad("Mounted on", u.items ? this._entItemsName(u.items) : "")}${rad("Stands in", u.items ? "" : this._starI(part.position.x, part.position.z, u.area, part.position.y))}${rad("Area", area)}${rad("Position", place)}${rad("Mounting", pt)}${rad("Coverage", cone)}${rad("Last changed", latest)}</dl></div>
      ${this._entMove ? "" : doorHtml(this, u.id) + whyHtml(this) + roomHtml(this, u.id)}
      ${this._childMode() || this._hides(u.id) ? "" : `<button type="button" class="alla" data-act="info" data-e="${esc(u.id)}" data-key="ei">More info</button>`}
      ${this._hideButton("ent", u.id, u.nameLabel)}`;
    whyIn(this, this._panel, u.id); roomIn(this, this._panel, u.id); doorIn(this, this._panel, u.id);
    this._panel.hidden = false;
    const f = currentKey && this._panel.querySelector(`[data-key="${CSS_escape(currentKey)}"]`);
    (f || this._panel.querySelector(".x")).focus({ preventScroll: true });
    this._drawNow();
  }

  _entMoveMode(turnedOn) {
    if (turnedOn && (!this._scen || !this._hass)) return;
    if (turnedOn && this._mode) this._mode.opens("placera-symboler");
    this._entMove = !!turnedOn;
    if (!turnedOn && this._entWithT) { clearTimeout(this._entWithT); this._entWithT = 0; this._message(""); }   // the advice belongs to the moving
    if (!turnedOn && this._entChoosing) { this._entChoosing = null; this._message(""); }
    const fb = this.shadowRoot.querySelector(".lagerflytt");
    fb.setAttribute("aria-pressed", String(this._entMove)); fb.textContent = this._entMove ? "Done with the symbols" : "Move the symbols";
    this._canvas.style.cursor = "";
    if (turnedOn) {
      if (!this._moveAll) {
        if (this._plantMove) this._plantMoveMode(false);
        if (this._zbMove) this._zbMoveMode(false);
        if (this._lampMove) this._lampMoveMode(false);
      }
      const not = this._entNotExposed().length, se = [...(this._entMesh || new Map()).values()].filter((d) => d.visible && d.userData.pl && d.userData.pl.missing).length;
      this._message(`${say("Tap a symbol and drag it, or use the arrows in the panel.")}${not ? ` ${say("{n} not placed.", { n: not })}` : ""}${se ? ` ${say("Needs review: {a}.", { a: se })}` : ""}`); clearTimeout(this._entWithT); this._entWithT = setTimeout(() => this._message(""), not || se ? 6000 : 3500);
    }
    if (this._entSelected) { if (turnedOn) this._showEnt(this._entSelected); else this._closePanel(false); }
    else if (turnedOn && !this._moveAll) this._entChoiceList();
    else if (!turnedOn && this._panel.querySelector(".entval")) this._closePanel(false);
    if (!turnedOn) this._entShowToMove(false);
  }

  _entChoiceList() {
    const alla = [...(this._entMesh || new Map()).entries()].filter(([, d]) => d.visible).sort((a, b) => byName(a[1].userData.nameLabel, b[1].userData.nameLabel));
    this._panel.setAttribute("aria-label", "Choose what to move");
    this._panel.innerHTML = `${phHtml("Choose what to move")}<div class="entval"><p>${alla.length ? "Tap a name, or the symbol in the view." : "No symbols are shown. Turn on devices under Layers."}</p>${alla.map(([id, d]) =>
      `<button type="button" class="alla" data-sym="${esc(id)}">${esc(d.userData.nameLabel)}</button>`).join("")}</div>`;
    for (const b of this._panel.querySelectorAll("button[data-sym]")) b.addEventListener("click", () => this._showEnt(b.dataset.sym));
    this._panel.hidden = false;
  }

  _entStep(direction) {
    const id = this._entSelected, part = this._entMesh && this._entMesh.get(id);
    if (!part) return;
    if (part.userData.place === "linked") return this._redSaid(say("The symbol follows {a}. Detach it first to move it freely.", { a: say(itemsName(part.userData.items)) }));
    this._undoStep("ent", id);
    part.position.addScaledVector(this._finAimDir(direction), this._finStep()); this._finShow("ent", id); this._drawNow();
    this._saverLater("ent", id, () => this._entSave(id));
  }

  async _entWrite(others) {
    this._entPos = await this._others(ENT_POS, (pos) => { others(pos); });
  }

  async _entSave(id, snap = this._snapNow()) {
    const part = this._entMesh && this._entMesh.get(id);
    if (!part || !this._hass) return false;
    if (part.userData.place === "linked") {
      const m = this._entAnchor(id)[id]; if (m) part.position.set(m.x, part.userData.y, m.z);
      return this._showEnt(id, say("The symbol follows {a}. Detach it first to move it freely.", { a: say(itemsName(part.userData.items)) }));
    }
    const u = part.userData;
    part.position.y = u.y;
    if (!u.p) u.p = { modeKey: u.items ? "own" : (SP.STD[u.cat] || {}).modeKey || "own", h: u.items ? u.y : undefined };
    const r = this._entPutAt(part, snap), v = writePos({ x: part.position.x, z: part.position.z, ...u.p });
    this._drawNow();
    let txt, ok = false;   // told by ok and not by the text, which is in the language of the home
    try { await this._entWrite((pos) => { pos[id] = v; }); u.place = "saved"; ok = true; txt = `${say("Saved.")} ${say(SP.sensorPlaceText(r, itemsName))}.${r.error ? " " + say(r.error) : ""}`; }
    catch (e) { txt = "Could not save. Try again."; }
    if (snap && u.place === "saved") txt += await this._entDoor(id, part);
    if (this._entSelected === id) { this._showEnt(id); showStatus(this._panel, txt); } else { this._message(txt); setTimeout(() => this._message(""), 2500); }
    return ok;
  }

  _entToStd(part) {
    const u = part.userData;
    part.position.x = u.std[0]; part.position.z = u.std[1]; u.place = u.place0;
    if (u.items && u.place0 === "items") { u.p = null; const m = this._entAnchor(u.id)[u.id]; if (m) { u.y = m.y; part.position.set(m.x, m.y, m.z); } this._entLine(part); this._entConeShown(part); }
    else { u.p = u.stdP ? { ...u.stdP } : { modeKey: (SP.STD[u.cat] || {}).modeKey || "own" }; this._entPutAt(part, false); }
  }

  async _entReset() {
    const id = this._entSelected, part = this._entMesh && this._entMesh.get(id);
    if (!part) return;
    let txt;
    const before = this._undoPos("ent", id); this._saverForget([id]);
    try {
      await this._entWrite((pos) => { delete pos[id]; });
      this._entToStd(part); this._undoNote("ent", id, before, "Restored"); this._redStd("ent", id);
      txt = "Back in the automatic position.";
    } catch (e) { txt = "Could not save. Try again."; }
    this._showEnt(id, txt); this._panel.querySelector(".x").focus({ preventScroll: true });
    this._drawNow();
  }
}

Object.assign(Devices3d.prototype, {
  _entPutAt(part, snap) {
    const u = part.userData, r = SP.putAt(this, u.cat, u.p, part.position.x, part.position.z, snap, ENT_HEIGHT[u.cat] || 1);
    part.position.set(r.x, r.y, r.z);
    u.p = { modeKey: r.modeKey, h: r.h, turnedOn: r.turnedOn, aimDir: r.aimDir }; u.y = r.y; u.floor = u.items && r.modeKey === "own" && !SP.SENSOR.has(u.cat) ? r.y : r.floor; u.pl = r;
    if (u.cone0 !== `${r.x}|${r.z}|${r.y}|${r.aimDir}`) { SP.clearCone(u.coneG); u.coneG = null; }
    SP.clearCone(u.frame); u.frame = null;
    this._entLine(part); this._entConeShown(part); this._entFrame(part);
    return r;
  },
  _entLine(part) {
    const u = part.userData, h = u.y - (Number.isFinite(u.floor) ? u.floor : u.y);
    u.line.visible = h > 0.5; u.line.scale.y = Math.max(h, 0.01);
  },
  _entConeShown(part) {
    const u = part.userData;
    if (!u.coneG && !(u.cat === "motion" && u.p)) return;
    const shown = u.cat === "motion" && !!u.p && (u.id === this._entSelected || !!(u.t && u.t.active));
    if (shown && !u.coneG) {
      const k = u.cone || { angle: 110, range: 7 };
      const g = SP.buildCone(this, part.position.x, u.y, part.position.z, u.floor, u.p.aimDir || 0, k.angle, k.range);
      g.position.set(-part.position.x, -part.position.y, -part.position.z); part.add(g); u.coneG = g; u.cone0 = `${part.position.x}|${part.position.z}|${u.y}|${u.p.aimDir}`;
    }
    if (u.coneG) { u.coneG.visible = shown; if (shown) SP.coneTurnOn(u.coneG, !!(u.t && u.t.active)); }
  },
  _entFrame(part) {
    const u = part.userData;
    if (u.cat !== "opening" || !u.p || u.p.modeKey !== "opening" || !u.p.turnedOn) return;
    const swinging = (this._data.openings || []).some((o) => o.ent === u.id && o.object.includes(u.p.turnedOn));
    const shown = !swinging && !!(u.t && u.t.active);
    if (shown && !u.frame) { u.frame = SP.buildOpenFrame(this, u.p.turnedOn); if (u.frame) { u.frame.position.sub(part.position); part.add(u.frame); } }
    if (u.frame) u.frame.visible = shown;
  },
  _entModeHtml(u) {
    modeStyle(this.shadowRoot);
    const p = u.p, over = Math.round((u.y - u.floor) * 100), height = p.modeKey === "wall" || p.modeKey === "own";
    const hj = { opening: "Drag the sensor to the door or window – it attaches to the upper corner of the frame, and the opening is marked when it is open.",
      motion: "Drag it against a wall or into a corner – it attaches there and looks out into the room. Rotate with the buttons, the R key or Shift + left/right arrow. The cone shows roughly what it sees.",
      leak: "Stands on the floor. Near a dishwasher, sink, washing machine or water heater it is placed next to it.",
      brand: "Mounted on the ceiling.", temp: "On the wall at 1.5 m, or Automatic to place it on a dresser or shelf." }[u.cat === "air" ? "temp" : u.cat] || "Automatic: placed on what is below (counter, shelf, floor).";
    return `<details class="lage"${u.pl && u.pl.missing ? " open" : ""}><summary>${say("Position: {a}", { a: esc(say(SP.MODES_ENT[p.modeKey] || "")) })}</summary>
      <div class="lagen" role="group" aria-label="Where it is mounted">${SP.modesFor(u.cat).map((k) => `<button type="button" data-act="elage" data-l="${k}" data-key="el${k}" aria-pressed="${p.modeKey === k}">${SP.MODES_ENT[k]}</button>`).join("")}</div>
      ${height ? `<div class="lhojd"><label>Height above the floor (cm)<input type="number" inputmode="numeric" min="0" max="600" step="5" value="${over}" data-ehojd data-key="eh2"></label>
        <button type="button" data-act="ehojd" data-key="eh3">Set height</button></div>` : ""}
      <p class="hj">${esc(hj)}</p></details>`;
  },
  async _entSaveMode(id, txt) {
    const part = this._entMesh && this._entMesh.get(id); if (!part || !part.userData.p) return false;
    let ok = true;
    const v = writePos({ x: part.position.x, z: part.position.z, ...part.userData.p });
    try { await this._entWrite((pos) => { pos[id] = v; }); part.userData.place = "saved"; }
    catch (e) { ok = false; txt = "Could not save. Try again."; }
    if (ok) txt += await this._entDoor(id, part);
    if (this._entSelected === id) this._showEnt(id, txt);
    return ok;
  },
  _entDoor(id, part) {
    const u = part.userData;
    return u.cat !== "opening" || u.p.modeKey === "opening" ? "" : doorAuto(this, id, SP.onInnerWall(this, part.position.x, part.position.z, u.floor + 0.5));
  },
  _entAssignMode(modeKey) {
    const id = this._entSelected, part = this._entMesh && this._entMesh.get(id), u = part && part.userData;
    if (!u || !u.p || !SP.modesFor(u.cat).includes(modeKey)) return;
    this._undoStep("ent", id, "Moved");
    u.p = { ...u.p, modeKey, h: modeKey === "own" ? u.y : undefined, turnedOn: modeKey === u.p.modeKey ? u.p.turnedOn : null };
    const r = this._entPutAt(part, true); this._drawNow();
    this._entSaveMode(id, `${say(SP.sensorPlaceText(r, itemsName))}.${r.error ? " " + say(r.error) : ""}`).then(() => { const b = this._panel.querySelector(`[data-act="elage"][data-l="${CSS_escape(r.modeKey)}"]`); if (b) b.focus({ preventScroll: true }); });
  },
  _entAssignHeight() {
    const id = this._entSelected, part = this._entMesh && this._entMesh.get(id), u = part && part.userData, inp = this._panel.querySelector("[data-ehojd]");
    if (!u || !u.p || !inp) return;
    const v = Number(String(inp.value).replace(",", "."));
    if (heightError(this._panel, v)) return;
    this._undoStep("ent", id, "Changed the height of");
    u.p = { ...u.p, modeKey: u.p.modeKey === "wall" ? "wall" : "own", h: u.floor + v / 100 };
    const r = this._entPutAt(part, false); this._drawNow();
    this._entSaveMode(id, `${say(SP.sensorPlaceText(r, itemsName))}.`);
  },
  _entCanTurn() { const part = this._entMesh && this._entMesh.get(this._entSelected); return !!(part && part.userData.p && SP.AIMABLE.has(part.userData.cat)); },
  _entTurn(degrees) {
    const id = this._entSelected, part = this._entMesh && this._entMesh.get(id), u = part && part.userData;
    if (!u || !u.p || !SP.AIMABLE.has(u.cat)) return;
    this._undoStep("ent", id, "Rotated");
    u.p.aimDir = (((u.p.aimDir || 0) + degrees) % 360 + 360) % 360;
    SP.clearCone(u.coneG); u.coneG = null; this._entConeShown(part); this._drawNow();
    const s = this._panel.querySelector(".sam"); if (s) s.textContent = say("Rotated: {a}.", { a: SP.aimDirText(u.p.aimDir) });
    this._saverLater("entvrid", id, () => this._entSaveMode(id, say("Saved: {a}.", { a: SP.aimDirText(u.p.aimDir) })), 700);
  },
  _entNotExposed() {
    const isIt = this._hass && this._hass.areas, n = (u) => (u.area && isIt && isIt[u.area] ? isIt[u.area].name : "~");
    return [...(this._entMesh || new Map()).values()].filter((d) => d.visible && SP.SENSOR.has(d.userData.cat) && (d.userData.place === "region" || d.userData.place === "rad"))
      .map((d) => d.userData).sort((a, b) => byName(n(a), n(b)) || byName(a.nameLabel, b.nameLabel));
  },
  _entNext() {
    const l = this._entNotExposed(); if (!l.length) return;
    const i = l.findIndex((u) => u.id === this._entSelected), u = l[(i + 1) % l.length], part = this._entMesh.get(u.id);
    this._flyTo(part.position.x, part.position.z, 7, part.position.y);
    this._showEnt(u.id, say("{a}: drag it to where it is. {n} left to place.", { a: u.nameLabel, n: l.length }));
  },
});
export { Devices3d as Methods };
