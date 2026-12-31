import { asNew } from "./old-words.js";
import { say } from "./lang.js";
import { info as areaInfo, fileUrl } from "./datadir.js";

import * as THREE from "../three.module.min.js";
import { pointsIPoly } from "./planbuild.js";
import { character } from "../overview.js";
import { phHtml } from "./icons.js";
import { frame, ownItems } from "./house-frame.js";
import { groundAt } from "./ground-height.js";
import { notADoor, thingIn } from "./name-words.js";
import { only, validZigbeePlace } from "./saved-parts.js";
import { UPRIGHT, kindHeight, kindOf, plainShape, wordOf } from "./zigbee-shapes.js";
let clamp, esc;
export function dependencies(d) { ({ clamp, esc } = d); }

const ZB_URL = new URL("../zb-modeller.json" + new URL(import.meta.url).search, import.meta.url).href;
let _zbModels = null;
const retrieveZbModels = (k) => (_zbModels ||= areaInfo(k._hassLive || k._hass).then((i) => fetch(fileUrl(i, "zb-modeller.json") || ZB_URL)).then((r) => { if (!r.ok) throw new Error(r.status); return r.json().then(asNew); }).catch((e) => { _zbModels = null; throw e; }));

const ZB_TYPE = {};
for (const [type, ids] of Object.entries({
  e27: ["LED1836G9", "LED1623G12", "HG07834C/HG09155C/HG08131C", "P3Z", "9290024406", "9290012574", "929002469202", "9290011370", "9290012573A"],
  filament: ["LED1934G3", "HG06462A"], e14: ["HG07834B/HG09155B/HG08131B"], gu10: ["LED1537R6/LED1739R5", "HG07834A/HG09155A/HG08131A", "8718696485880"],
  sphere: ["HG08131C"], outdoorSpot: ["HG08010"], ceilingLight: ["T2035"], floorLamp: ["14158704L"], ledStrip: ["HG06104A", "915005106701"], bloom: ["7299760PH"], huego: ["7146060PH"],
  plug_circular: ["HG08673", "JR-ZPM03"], plug_hue: ["929003050601"], module: ["SR-ZG9040A/ZG9041A-D"], wallDimmer: ["ID-UK21FW09"],
  button_xiaomi: ["WXKG01LM"], button_lidl: ["HG08164"], dimmer_hue: ["324131092621"], dimmer_hue2: ["929002398602"], ikea_of_on: ["E1743"], cube: ["MFKZQ01LM"],
  magnet_aqara: ["MCCGQ11LM", "MCCGQ01LM"], magnet_large: ["SNZB-04PR2", "ZD08"],
  motion_aqara: ["RTCGQ01LM", "RTCGQ11LM", "RTCGQ14LM"], motion_hue: ["9290030675"], motion_hue_outdoor: ["9290030674"], motion_pir: ["SNZB-03", "809WZT", "IH012-RT01", "ZMS-102"],
  thermo_aqara: ["WSDCGQ11LM"], thermo_circular: ["WSDCGQ01LM"], thermo_sonoff: ["SNZB-02", "IH-K009", "WSD500A"], thermo_display: ["TS0201", "ZTH02", "ZTH05"], thermo_clock: ["TH05Z"],
  smokeAlarm: ["SMSZB-120"], lightSensor: ["GZCGQ11LM"], soilSensor: ["AY-303Z"], read: ["Nimly"],
})) for (const id of ids) ZB_TYPE[id] = type;
const ZB_LAMPS = new Set(["e27", "filament", "e14", "gu10"]);

// devices the home has tied to an object in the model (a mailbox lid, for example); lights have their own link
export const zbItems = (d) => Object.fromEntries(Object.entries(ownItems(d)).filter(([e]) => !e.startsWith("light.")));
const ZB_STANDING = new Set([...ZB_LAMPS, "sphere", "outdoorSpot", "ceilingLight", "floorLamp", "ledStrip", "bloom", "huego", "smokeAlarm", "lightSensor", "soilSensor", ...UPRIGHT]);

// d.shows is everything the device itself shows; without it only its first entity is known.
function zbType(d, st) {
  return ZB_TYPE[d.modelRef] || (d.ent ? kindOf(d.shows || [{ ent: d.ent, dc: st && st.attributes && st.attributes.device_class }]) : "unknown");
}
// The type a device had before the kinds in zigbee-shapes.js. A device placed then has no height of its own saved and stays where it was.
function zbTypeBefore(d, st) {
  if (ZB_TYPE[d.modelRef]) return ZB_TYPE[d.modelRef];
  const dom = d.ent.split(".")[0], dc = st && st.attributes && st.attributes.device_class;
  if (dom === "light") return "e27";
  if (dom === "switch") return "plug_circular";
  if (dom === "lock") return "read";
  if (dom === "event") return "button_xiaomi";
  if (dc === "occupancy" || dc === "motion") return "motion_pir";
  if (dc === "door" || dc === "window") return "magnet_large";
  if (dc === "temperature" || dc === "humidity") return "thermo_sonoff";
  return "unknown";
}

// What a sensor or a strip sits on, in more languages: only for a device that nobody has placed. An outer door beside the freezer is still a door.
const isOn = (n, kind, placed) => !placed && thingIn(n, kind) && (kind !== "freezer" || notADoor(n));
// How high a device sits when nobody has placed it, from what it is and what it is called.
// placed = somebody has placed it without a height of its own: then it stays where the Swedish and English words put it.
const LAMP_HEIGHT = { floorLamp: 1.4, wallLamp: 1.8, tableLamp: 1.0 };
// More Swedish and English names, for a lamp that nobody has placed: a bollard is as high as the one in the catalogue, and a reading lamp stands beside the chair.
const NAMED_HEIGHT = [[/pollar|bollard/, 0.6], [/l[äa]slamp|reading[ _-]?(?:lamp|light)/, 1.4],
  [/(?:bords|s[äa]ng|f[öo]nster)[ _-]?lamp|lamp\S* (?:på|i) \S*(?:bordet|fönstret)(?![\wåäö])|(?:desk|window|bedroom)[ _-]?(?:lamp|light)|(?:lamp|light)s? (?:on|in) the (?:\w+ )?(?:table|desk|window)\b/, 1.0]];
export function zbHeight(type, nameLabel, placed = false) {
  const kind = kindHeight(type, nameLabel); if (kind !== null) return kind;
  const n = nameLabel.toLowerCase();
  if (ZB_LAMPS.has(type)) return /taklamp|spot|ceiling/.test(n) ? 2.25 : /golv|floor ?lamp/.test(n) ? 1.4 : /vägg|wall/.test(n) ? 1.8 : /hylla|shelf/.test(n) ? 1.5 : /fönsterbänk|byrå|sovrumslampa|nattduk|window ?sill|dresser|bedside|nightstand|table ?lamp/.test(n) ? 1.0 : (!placed && (NAMED_HEIGHT.find(([words]) => words.test(n))?.[1] || LAMP_HEIGHT[wordOf("lamp", n) || wordOf("place", n)])) || 2.25;
  if (type === "ledStrip") return /säng|\bbed\b/.test(n) || isOn(n, "bed", placed) ? 0.2 : /tvbänk|soff|sofa|couch|tv (?:bench|stand|unit)/.test(n) ? 0.45 : /tavla|spegel|skåp|painting|mirror|cabinet|cupboard/.test(n) ? 1.6 : 0.9;
  if (type.startsWith("magnet")) return /postlåd|mail ?box|letter ?box/.test(n) ? 1.0 : /frys|freezer/.test(n) ? 1.7 : isOn(n, "box", placed) ? 1.0 : isOn(n, "freezer", placed) ? 1.7 : 2.0;
  if (type.startsWith("motion")) return 2.2;
  if (type.startsWith("plug")) return 0.3;
  if (type === "thermo_clock" || type === "thermo_display") return 1.2;
  if (type.startsWith("thermo")) return 1.4;
  return { sphere: 0.14, outdoorSpot: 0.12, ceilingLight: 2.36, floorLamp: 0.64, bloom: 0.85, huego: 0.85, cube: 0.75, smokeAlarm: 2.38, lightSensor: 1.6, soilSensor: 0.4, read: 1.05, unknown: 1.2 }[type] || 1.1;
}

export function genericShape(type) {
  const plain = plainShape(type); if (plain) return zbGeometry(plain);
  if (ZB_LAMPS.has(type) || /lamp|sphere|light|motion/i.test(type))
    return new THREE.SphereGeometry(0.045, 12, 8).toNonIndexed();
  if (/button|plug|smoke/i.test(type))
    return new THREE.CylinderGeometry(0.04, 0.04, 0.025, 16).rotateX(Math.PI / 2).toNonIndexed();
  if (/magnet|thermo|read/i.test(type))
    return new THREE.BoxGeometry(0.034, 0.09, 0.025).toNonIndexed();
  return new THREE.BoxGeometry(0.06, 0.06, 0.03).toNonIndexed();
}

function zbGeometry(m) {
  const pos = new Float32Array(m.t.length * 9), col = new Float32Array(m.t.length * 9), colors = m.f.map((f) => new THREE.Color(f));
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), light = new THREE.Vector3(-0.4, 0.75, 0.55).normalize();
  m.t.forEach((t, i) => {
    [a, b, c].forEach((v, k) => v.fromArray(m.p, t[k] * 3).multiplyScalar(0.001));
    n.subVectors(c, b).cross(a.clone().sub(b)).normalize();
    const s = 0.55 + 0.45 * Math.max(0, n.dot(light));
    [a, b, c].forEach((v, k) => { v.toArray(pos, i * 9 + k * 3); colors[t[3]].toArray(col, i * 9 + k * 3); for (let j = 0; j < 3; j++) col[i * 9 + k * 3 + j] *= s; });
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}

class Zigbee3d {

  _zbToM(p) { const z = this._data.zigbee; return [(z.X0 + p[0] / 100 * z.W - z.OX) / z.ppm, (z.Y0 + p[1] / 100 * z.H - z.OY) / z.ppm]; }
  _zbToPct(x, y) { const z = this._data.zigbee, r = (v) => Math.round(Math.min(99, Math.max(1, v)) * 100) / 100; return [r(((x * z.ppm + z.OX) - z.X0) / z.W * 100), r(((y * z.ppm + z.OY) - z.Y0) / z.H * 100)]; }

  _zbDevices() {
    const h = this._hass, per = {};
    if (!h || !h.devices || !h.entities) return [];
    for (const e of Object.values(h.entities)) if (e.device_id && h.states[e.entity_id] && !e.entity_id.includes("segment")) (per[e.device_id] ||= []).push(e);
    const PRI = ["light", "switch", "cover", "lock", "binary_sensor", "climate", "sensor", "event", "button", "number", "select", "update"];
    const rang = (e) => (e.entity_category ? 100 : 0) + (PRI.indexOf(e.entity_id.split(".")[0]) + 1 || 99);
    const out = [];
    for (const d of Object.values(h.devices)) {
      if (!(d.identifiers || []).some((i) => String(i[1]).includes("zigbee2mqtt_0x")) || this._isHidden("zb", d.id)) continue;
      const es = (per[d.id] || []).slice().sort((a, b) => rang(a) - rang(b));
      if (!es.length) continue;
      const ent = es[0].entity_id;
      const be = es.find((e) => e.entity_id.startsWith("sensor.") && h.states[e.entity_id].attributes.device_class === "battery");
      const bv = be ? Number(h.states[be.entity_id].state) : NaN;
      out.push({ id: d.id, nameLabel: (d.name_by_user || d.name || ent).trim(), ent, shows: es.filter((e) => !e.entity_category).map((e) => ({ ent: e.entity_id, dc: h.states[e.entity_id].attributes.device_class })), area: d.area_id || es[0].area_id || null,
        of: h.states[ent].state === "unavailable", modelRef: d.model_id || d.model, boat: Number.isFinite(bv) ? Math.round(bv) : null });
    }
    return out;
  }

  _notText(zoneArea) {
    const A = (this._hass && this._hass.areas) || {}, without = zoneArea.filter((a) => !a || !A[a]).length, other = zoneArea.length - without, d = [];
    if (without) d.push(say(without === 1 ? "{n} has no area in Home Assistant" : "{n} have no area in Home Assistant", { n: without }));
    if (other) d.push(say(this._data && this._data.drawn ? "{n} with an area that is not in the drawing" : "{n} with an area that is not one of the rooms of the house", { n: other }));
    return d.length > 1 ? say("{a} and {b} (neither has a set place), so they stand in a row in front of the house", { a: d[0], b: d[1] }) : say("{a} and no set place, so they stand in a row in front of the house", { a: d[0] || "" });
  }
  _roomY(area) { const d = this._data || {}, r = (d.room || []).find((q) => q.id === (d.regions || {})[area]); return (r && r.y) || 0; }
  _zbAuto(itemList) {
    const Z = this._data.zigbee, group = {}, out = {};
    for (const d of itemList) if (Z.zone[d.area]) (group[d.area] ||= []).push(d);
    for (const [a, l] of Object.entries(group)) {
      const pp = Z.poly && Z.poly[a] && pointsIPoly(Z.poly[a], l.length, Z.ratio);
      if (pp) { l.forEach((d, i) => { out[d.id] = pp[i]; }); continue; }
      const [x1, y1, x2, y2] = Z.zone[a], b = x2 - x1, h = (y2 - y1) * 0.85;
      const column = Math.max(1, Math.min(l.length, Math.round(Math.sqrt((l.length * b * Z.ratio) / h)) || 1)), rad = Math.ceil(l.length / column);
      l.forEach((d, i) => { out[d.id] = [x1 + (b * ((i % column) + 0.5)) / column, y1 + (h * (Math.floor(i / column) + 0.5)) / rad]; });
    }
    return out;
  }

  _zbResources() {
    if (this._zbRes) return this._zbRes;
    const cloth = (draw) => {
      const c = document.createElement("canvas"); c.width = c.height = 128;
      draw(c.getContext("2d"));
      const t = character(c); this._textures.push(t);
      const m = new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
      this._allMat.push(m); return m;
    };
    const ring = (x, colour, width, r) => { x.beginPath(); x.arc(64, 64, r, 0, Math.PI * 2); x.lineWidth = width; x.strokeStyle = colour; x.stroke(); };
    const tile = (x) => { x.beginPath(); x.arc(64, 64, 56, 0, Math.PI * 2); x.fillStyle = "rgba(23,21,18,.72)"; x.fill(); };
    const slab = cloth((x) => { tile(x); ring(x, "#ffffff", 5, 58); });
    const errorRing = cloth((x) => { tile(x); ring(x, "#1b1b1b", 20, 53); ring(x, "#ff7d5c", 12, 53); });
    const sign = cloth((x) => {
      x.fillStyle = "#ff7d5c"; x.strokeStyle = "#1b1b1b"; x.lineWidth = 10; x.fillRect(10, 10, 108, 108); x.strokeRect(10, 10, 108, 108);
      x.fillStyle = "#1b1b1b"; x.font = "bold 92px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("!", 64, 69);
    });
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, toneMapped: false });
    const line = new THREE.LineBasicMaterial({ color: "#171512", transparent: true, opacity: 0.55, depthTest: false, toneMapped: false });
    this._allMat.push(mat, line);
    const dash = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -1, 0)]);
    const clear = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]),
      new THREE.MeshBasicMaterial({ transparent: true, colorWrite: false, depthWrite: false }));   // one for all: the layer is built again after every rest
    this._allMat.push(clear.material);
    clear.renderOrder = 19; clear.frustumCulled = false;
    clear.onBeforeRender = (r) => { r.state.buffers.depth.setMask(true); r.clearDepth(); };
    return (this._zbRes = { slab, errorRing, sign, mat, line, dash, clear, geo: {} });
  }

  _zbLampModes() {
    const out = {};
    for (const [nameLabel, ent] of Object.entries(this._data.hooks.lampObject).concat(Object.entries(zbItems(this._data)).map(([e, n]) => [n, e]))) {
      const box = new THREE.Box3();
      for (const m of this._meshPerName[nameLabel] || []) box.union(m.geometry.boundingBox.clone().translate(m.position));
      if (!box.isEmpty()) out[ent] = box.getCenter(new THREE.Vector3());
    }
    return out;
  }

  async _zigbee(turnedOn, keepView) {
    this._zbOn = turnedOn;
    const b = this.shadowRoot.querySelector(".zbk"), fb = this.shadowRoot.querySelector(".zbf");
    b.setAttribute("aria-pressed", String(turnedOn));
    fb.hidden = !(turnedOn && this.isAdmin());
    if (this._zbNetwork) this._zbNetwork.zigbeeMode(turnedOn);
    if (!turnedOn) { b.setAttribute("aria-busy", "false"); this._zbMoveMode(false); if (this._zbGroup) this._zbGroup.visible = false; if (this._zbSelected) this._closePanel(false); this._drawNow(); return; }
    if (!this._scen || !this._data.zigbee) return;
    if (this._displayMode !== 1 && !keepView) this._assignDisplayMode(1, !this._withoutMotion());
    b.setAttribute("aria-busy", "true");
    let pos = {}, models = null;
    try { pos = only(await this._readOut("sg_zigbee_pos"), validZigbeePlace); } catch (e) { this._error("Zigbee positions", e); }
    models = await retrieveZbModels(this).catch(() => null);
    b.setAttribute("aria-busy", "false");
    if (!this._zbOn || !this._scen) return;
    const itemList = this._zbDevices().concat(this._zbNetwork ? this._zbNetwork.extra() : []), auto = this._zbAuto(itemList), res = this._zbResources(), lamps = this._zbLampModes();
    if (this._zbGroup) { this._scen.remove(this._zbGroup); }
    const group = new THREE.Group(); group.name = "zigbee";
    group.add(res.clear);
    this._zbMesh = new Map(); this._zbData = {};
    const outdoor = new Set(this._data.zigbee.outdoor);

    const ITEMS = zbItems(this._data), home = frame(this._data);
    const fmPos = (d) => d.ent && ITEMS[d.ent] && lamps[d.ent];
    /* A sensor that is connected to a thing in the home is that thing: its sign sits there, and nowhere else. */
    const drawn = new Set(Object.values(this._data.hooks.lampObject)), thing = (d) => { const e = !fmPos(d) && (d.shows || [d]).map((s) => s.ent).find((e) => e && !e.startsWith("light.") && drawn.has(e) && lamps[e]); return e ? lamps[e] : null; };
    const notRow = itemList.filter((d) => !pos[d.id] && !auto[d.id] && !fmPos(d) && !thing(d));
    for (const d of itemList) {
      const at = thing(d), fm = fmPos(d) || at, p = pos[d.id] || auto[d.id], ei = notRow.indexOf(d);
      if (!p && ei < 0 && !fm) continue;
      const [x, z] = fm ? [fm.x, fm.z] : p ? this._zbToM(p) : [home[0] + 1 + ei * 0.65, home[3] + 3.4];
      let type = d.coord ? "unknown" : zbType(d, this._hass.states[d.ent]);
      if (!res.geo[type]) {
        try { if (models?.[type]) res.geo[type] = zbGeometry(models[type]); }
        catch { /* Invalid optional model. Keep the device visible. */ }
        res.geo[type] ||= genericShape(type);
      }
      const geo = res.geo[type];
      if (!geo.getAttribute("color")) geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(geo.getAttribute("position").count * 3).fill(0.6), 3));
      const lampItem = at || (d.ent && lamps[d.ent]), floor = fm || outdoor.has(d.area) || !p ? groundAt(this._data, x, z) : !pos[d.id] ? this._roomY(d.area) : 0;
      const own = pos[d.id], high = !own ? zbHeight(type, d.nameLabel) : Number.isFinite(own[2]) ? own[2] : zbHeight(d.coord ? "unknown" : zbTypeBefore(d, this._hass.states[d.ent]), d.nameLabel, true);
      const y = lampItem ? lampItem.y : floor + high;
      const discrete = (at || !fm) && !!lampItem && Math.hypot(lampItem.x - x, lampItem.z - z) < 0.7;
      const part = new THREE.Group(); part.position.set(x, y, z);
      const mesh = new THREE.Mesh(geo, res.mat); mesh.renderOrder = 21; mesh.rotation.order = "YXZ";
      const box = geo.boundingBox || (geo.computeBoundingBox(), geo.boundingBox), s = box.getSize(new THREE.Vector3());
      part.add(mesh);
      let slab = null, sign = null;
      if (!discrete || d.of) { slab = new THREE.Sprite(d.of ? res.errorRing : res.slab); slab.renderOrder = 20; part.add(slab); }
      if (d.of) { sign = new THREE.Sprite(res.sign); sign.renderOrder = 23; sign.center.set(0.5, -0.45); part.add(sign); }
      if (!at && y - floor > 0.5) { const l = new THREE.Line(res.dash, res.line); l.scale.y = y - floor; l.renderOrder = 19.5; part.add(l); }
      part.userData = { zb: d.id, y, high: lampItem ? null : Math.round((y - (fm || outdoor.has(d.area) ? floor : 0)) * 1000) / 1000, type, discrete, mesh, slab, sign, measure: Math.max(s.x, s.y, s.z), radius: 22 };
      group.add(part); this._zbMesh.set(d.id, part); this._zbData[d.id] = Object.assign({ pct: p || null, saved: !!pos[d.id], not: !p && !fm }, d);
    }
    this._zbWithout = itemList.filter((d) => !this._zbMesh.has(d.id)).length;
    this._zbGroup = group; this._scen.add(group); this._turnApply(); this._drawNow();
    if (this._zbNetwork) this._zbNetwork.redraw();
    const error = [...this._zbMesh.keys()].filter((id) => this._zbData[id].of).length;
    const not = notRow.length;
    this._message(`${say(this._zbMesh.size === 1 ? "{n} Zigbee device" : "{n} Zigbee devices", { n: this._zbMesh.size })}${error ? `, ${say("{n} not responding (red ring with !)", { n: error })}` : ""}. ${not && this.isAdmin() ? say("{a}: turn on Move devices and drag them to where they are.", { a: this._notText(notRow.map((d) => d.area)) }) : say("Tap one for info.")}${models ? "" : ` ${say("Using standard shapes.")}`}`);
    setTimeout(() => this._message(""), not ? 7000 : 3500);
  }

  _zbScale() {
    if (!this._zbOn || !this._zbGroup || !this._zbGroup.visible) return;
    const narrow = this._frame_el.clientWidth < 600, h = this._frame_el.clientHeight || 1, k = h / (2 * Math.tan((this._cam.fov * Math.PI) / 360)), v = new THREE.Vector3();
    for (const part of this._zbMesh.values()) {
      const u = part.userData;
      v.subVectors(this._cam.position, part.position);
      const distance = v.length() || 1, perM = k / distance;
      const minPx = clamp(perM * 0.45, narrow ? 12 : 20, 40) * (u.discrete ? 0.6 : 1), scale = clamp(minPx / (u.measure * perM), 1, Math.max(1, 0.6 / u.measure));
      u.mesh.scale.setScalar(scale);
      u.mesh.rotation.y = Math.atan2(v.x, v.z) - 0.4;
      u.mesh.rotation.x = ZB_STANDING.has(u.type) ? 0 : -Math.asin(clamp(v.y / distance, -1, 1)) * 0.65;
      const px = u.measure * scale * perM;
      if (u.slab) u.slab.visible = !!u.sign || px < 70;
      if (u.slab) u.slab.scale.setScalar(Math.max(px * 1.28, narrow ? 16 : u.discrete ? 20 : 26) / perM);
      if (u.sign) u.sign.scale.setScalar(17 / perM);
      u.radius = clamp(px / 2, 22, 60);
    }
    if (this._zbNetwork) this._zbNetwork.scale(this._cam, k);
  }

  _pickUpZb(e) {
    if (!this._zbOn || !this._zbMesh || !this._cam || (this._networkLayer && this._networkLayer.turnedOn)) return null;   // not shown in the other networks
    const r = this._canvas.getBoundingClientRect(), v = new THREE.Vector3();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    let bestOf = null, spacing = Infinity;
    this._cam.updateMatrixWorld();
    for (const [id, part] of this._zbMesh) {
      v.copy(part.position).project(this._cam);
      if (v.z > 1) continue;
      const a = Math.hypot(((v.x + 1) / 2) * r.width - x, ((1 - v.y) / 2) * r.height - y);
      if (a <= part.userData.radius && a < spacing) { spacing = a; bestOf = id; }
    }
    return bestOf;
  }

  _showZb(id) {
    const d = this._zbData && this._zbData[id];
    if (!d) return;
    this._selected = null; this._plantSelected = null; this._zbSelected = id; this._networkPanel = false;
    this._floorColor(); this._updateChips();
    const rad = (k, v) => (v ? `<dt>${k}</dt><dd>${esc(v)}</dd>` : "");
    const area = d.area && this._hass.areas && this._hass.areas[d.area] ? this._hass.areas[d.area].name : "no area";
    this._panel.setAttribute("aria-label", d.nameLabel);
    this._panel.innerHTML = `${phHtml(esc(d.nameLabel))}
      ${this._zbMove ? this._finHtml("zb", id, "Move the device", 'data-act="zflytt"', "Drag the device to the right place, or use the arrows and the measurements.") : ""}
      <div class="vx"><dl>${rad("Status", d.of ? "Not responding" : "Responding")}${rad("Stands in", this._zbMesh && this._zbMesh.get(id) ? this._starI(this._zbMesh.get(id).position.x, this._zbMesh.get(id).position.z, d.area, this._zbMesh.get(id).position.y) : "")}${rad("Area", area)}${d.boat !== null ? rad("Battery", d.boat + " %") : ""}${rad("Position", d.not ? "Not placed – in a row in front of the house" : d.saved ? "Placed" : "Automatic (middle of the area)")}</dl></div>
      ${d.of ? `<p class="varn">The device is not responding.</p>` : ""}
      ${d.coord ? `<p class="sam">The adapter has no device in HA. Turn on Move devices and drag it to where it is.</p>` : `<button type="button" class="alla" data-act="info" data-e="${d.ent}" data-key="zi">More info</button>`}
      ${this._zbNetwork ? this._zbNetwork.panelRows(id) : ""}
      ${d.coord ? "" : this._hideButton("zb", id, d.nameLabel)}`;
    this._panel.hidden = false;
    this._panel.querySelector(".x").focus({ preventScroll: true });
    this._drawNow();
  }

  _zbMoveMode(turnedOn) {
    if (turnedOn && this._mode) this._mode.opens("placera-zigbee");
    this._zbMove = !!turnedOn;
    const fb = this.shadowRoot && this.shadowRoot.querySelector(".zbf");
    if (fb) { fb.setAttribute("aria-pressed", String(this._zbMove)); fb.textContent = this._zbMove ? "Done with devices" : "Move devices"; }
    if (this._zbSelected) this._showZb(this._zbSelected);
    else if (turnedOn) { this._message("Tap a device and drag it, or use the arrows in the panel."); setTimeout(() => this._message(""), 3500); }
  }

  _zbStep(direction) {
    const id = this._zbSelected, sp = this._zbMesh && this._zbMesh.get(id);
    if (!sp) return;
    this._undoStep("zb", id);
    sp.position.addScaledVector(this._finAimDir(direction), this._finStep()); this._finShow("zb", this._zbSelected); this._drawNow();
    this._saverLater("zb", id, () => this._zbSave(id));
  }

  async _zbSave(id) {
    const sp = this._zbMesh.get(id);
    if (!sp || !this._hass) return;
    sp.position.y = sp.userData.y;
    const pct = this._zbToPct(sp.position.x, sp.position.z);
    if (Number.isFinite(sp.userData.high)) pct.push(sp.userData.high);   // the height it is placed at, so that it stays there
    let txt;
    try {
      await this._others("sg_zigbee_pos", (pos) => { pos[id] = pct; });
      if (this._zbData[id]) { this._zbData[id].pct = pct; this._zbData[id].saved = true; this._zbData[id].not = false; }
      txt = "Saved.";
      if (this._zbNetwork) this._zbNetwork.redraw();
      if (this._zbSelected === id) for (const dt of this._panel.querySelectorAll(".vx dt")) if (dt.textContent === "Position" && dt.nextElementSibling) dt.nextElementSibling.textContent = "Placed";
    } catch (e) { txt = "Could not save. Try again."; }
    const p = this._panel.querySelector(".sam");
    const message = txt === "Saved." ? "Saved." : txt;
    if (p) p.textContent = message; else { this._message(message); setTimeout(() => this._message(""), 2500); }
    return txt === "Saved.";
  }
}
export { Zigbee3d as Methods };
