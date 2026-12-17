import { translateData } from "./sv2en.js";
// Zigbee-enheterna i 3D (samma positioner som Zigbee-kartan, sg_zigbee_pos): bygg, skala, plocka, flytta, spara.
// GENOMGANG #16: flyttat ordagrant ur sg-hus-3d.js. Metoderna läggs på kortets klass (SgHus3d) med oförändrade namn,
// så this är kortet och anropen utifrån (Ångra flytt _angra*, fn/-modulerna, panelerna) fungerar som förut.
// Laddas statiskt av kortet; publicera_3dkort.py sätter ?v= på importen. Ladda aldrig upp filen på annat sätt.
import * as THREE from "../three.module.min.js";
import { pointsIPoly } from "./planbygge.js";
import { character } from "../oversikt.js";
import { phHtml } from "./ikoner.js";
let clamp, esc;   // från kortet, sätts av beroenden() innan kortet skapas
export function dependencies(d) { ({ clamp, esc } = d); }

// Zigbee-enheternas 3D-modeller (hus/zb_bygg.py), hämtas en gång först när lagret slås på; ärver samma ?v=
const ZB_URL = new URL("../zb-modeller.json" + new URL(import.meta.url).search, import.meta.url).href;
let _zbModels = null;
const retrieveZbModels = () => (_zbModels ||= fetch(ZB_URL).then((r) => { if (!r.ok) throw new Error(r.status); return r.json().then(translateData); }).catch((e) => { _zbModels = null; throw e; }));
// Zigbee2MQTT:s model_id -> modell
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
// UTM-3: sensorer som sitter på ett föremål i modellen (entitet -> föremålets namn i hus.json); ställs mitt på föremålet
export const ZB_ITEMS = { "binary_sensor.magnetsensor_postlada_contact": "postlada_brevfack", "binary_sensor.magnetsensor_postladan_stora_facket_contact": "postlada_paketfack" };
const ZB_STANDING = new Set([...ZB_LAMPS, "sphere", "outdoorSpot", "ceilingLight", "floorLamp", "ledStrip", "bloom", "huego", "smokeAlarm", "lightSensor", "soilSensor"]);   // lutas inte mot kameran

// okänd model_id: gissa av entiteten
function zbType(d, st) {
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

// höjd (m) för modellens mitt över golv/mark, efter typ och i andra hand namnet
function zbHeight(type, nameLabel) {
  const n = nameLabel.toLowerCase();
  if (ZB_LAMPS.has(type)) return /taklamp|spot/.test(n) ? 2.25 : /golv/.test(n) ? 1.4 : /vägg/.test(n) ? 1.8 : /hylla/.test(n) ? 1.5 : /fönsterbänk|byrå|sovrumslampa|nattduk/.test(n) ? 1.0 : 2.25;
  if (type === "ledStrip") return /säng/.test(n) ? 0.2 : /tvbänk|soff/.test(n) ? 0.45 : /tavla|spegel|skåp/.test(n) ? 1.6 : 0.9;
  if (type.startsWith("magnet")) return /postlåd/.test(n) ? 1.0 : /frys/.test(n) ? 1.7 : 2.0;
  if (type.startsWith("motion")) return 2.2;
  if (type.startsWith("plugg")) return 0.3;
  if (type === "thermo_clock" || type === "thermo_display") return 1.2;
  if (type.startsWith("thermo")) return 1.4;
  return { sphere: 0.14, outdoorSpot: 0.12, ceilingLight: 2.36, floorLamp: 0.64, bloom: 0.85, huego: 0.85, cube: 0.75, smokeAlarm: 2.38, lightSensor: 1.6, soilSensor: 0.4, read: 1.05, unknown: 1.2 }[type] || 1.1;
}

// modell -> geometri med färg per hörn; skuggningen bakas in så att enheterna syns lika bra dag och natt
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
  // ---------- Zigbee-enheter (samma positioner som Zigbee-kartan: frontend system data sg_zigbee_pos, procent av planbilden) ----------
  _zbToM(p) { const z = this._data.zigbee; return [(z.X0 + p[0] / 100 * z.W - z.OX) / z.ppm, (z.Y0 + p[1] / 100 * z.H - z.OY) / z.ppm]; }
  _zbToPct(x, y) { const z = this._data.zigbee, r = (v) => Math.round(Math.min(99, Math.max(1, v)) * 100) / 100; return [r(((x * z.ppm + z.OX) - z.X0) / z.W * 100), r(((y * z.ppm + z.OY) - z.Y0) / z.H * 100)]; }

  _zbDevices() {   // samma urval och rangordning som Zigbee-kartan
    const h = this._hass, per = {};
    if (!h || !h.devices || !h.entities) return [];
    for (const e of Object.values(h.entities)) if (e.device_id && h.states[e.entity_id] && !e.entity_id.includes("segment")) (per[e.device_id] ||= []).push(e);
    const PRI = ["light", "switch", "cover", "lock", "binary_sensor", "climate", "sensor", "event", "button", "number", "select", "update"];
    const rang = (e) => (e.entity_category ? 100 : 0) + (PRI.indexOf(e.entity_id.split(".")[0]) + 1 || 99);
    const out = [];
    for (const d of Object.values(h.devices)) {
      if (!(d.identifiers || []).some((i) => String(i[1]).includes("zigbee2mqtt_0x")) || this._isHidden("zb", d.id)) continue;   // fn/dolda.js
      const es = (per[d.id] || []).slice().sort((a, b) => rang(a) - rang(b));
      if (!es.length) continue;
      const ent = es[0].entity_id;
      const be = es.find((e) => e.entity_id.startsWith("sensor.") && h.states[e.entity_id].attributes.device_class === "battery");
      const bv = be ? Number(h.states[be.entity_id].state) : NaN;
      out.push({ id: d.id, nameLabel: (d.name_by_user || d.name || ent).trim(), ent, area: d.area_id || es[0].area_id || null,
        of: h.states[ent].state === "unavailable", modelRef: d.model_id || d.model, boat: Number.isFinite(bv) ? Math.round(bv) : null });
    }
    return out;
  }

  // text om enheter som står på rad framför huset (samma i Zigbee-, enhets- och nätlagret); omr = deras area_id (eller null)
  _notText(zoneArea) {
    const A = (this._hass && this._hass.areas) || {}, without = zoneArea.filter((a) => !a || !A[a]).length, other = zoneArea.length - without, d = [];
    if (without) d.push(`${without} har inget område i HA`);
    if (other) d.push(`${other} har ett område som inte finns i ${this._data && this._data.drawn ? "ritningen" : "husets rum"}`);
    return d.join(" och ") + (d.length > 1 ? " (ingen av dem har en utsatt plats)" : " och ingen utsatt plats") + ", så de står på rad framför huset";
  }
  _roomY(area) { const d = this._data || {}, r = (d.room || []).find((q) => q.id === (d.regions || {})[area]); return (r && r.y) || 0; }   // ritat hus: våningens golv
  _zbAuto(itemList) {   // samma rutnät per område som Zigbee-kartan
    const Z = this._data.zigbee, group = {}, out = {};
    for (const d of itemList) if (Z.zone[d.area]) (group[d.area] ||= []).push(d);
    for (const [a, l] of Object.entries(group)) {
      const pp = Z.poly && Z.poly[a] && pointsIPoly(Z.poly[a], l.length, Z.ratio);   // ritat rum: inom rummets form
      if (pp) { l.forEach((d, i) => { out[d.id] = pp[i]; }); continue; }
      const [x1, y1, x2, y2] = Z.zone[a], b = x2 - x1, h = (y2 - y1) * 0.85;
      const column = Math.max(1, Math.min(l.length, Math.round(Math.sqrt((l.length * b * Z.ratio) / h)) || 1)), rad = Math.ceil(l.length / column);
      l.forEach((d, i) => { out[d.id] = [x1 + (b * ((i % column) + 0.5)) / column, y1 + (h * (Math.floor(i / column) + 0.5)) / rad]; });
    }
    return out;
  }

  // delade material, geometrier och markeringar (en uppsättning per scen)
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
    const tile = (x) => { x.beginPath(); x.arc(64, 64, 56, 0, Math.PI * 2); x.fillStyle = "rgba(20,26,46,0.72)"; x.fill(); };
    const slab = cloth((x) => { tile(x); ring(x, "#ffffff", 5, 58); });   // mörk bakgrund: vita enheter syns mot ljusa golv
    const errorRing = cloth((x) => { tile(x); ring(x, "#1b1b1b", 20, 53); ring(x, "#ffb020", 12, 53); });
    const sign = cloth((x) => {   // gul fyrkant med "!": formen och tecknet bär statusen, inte bara färgen
      x.fillStyle = "#ffb020"; x.strokeStyle = "#1b1b1b"; x.lineWidth = 10; x.fillRect(10, 10, 108, 108); x.strokeRect(10, 10, 108, 108);
      x.fillStyle = "#1b1b1b"; x.font = "bold 92px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("!", 64, 69);
    });
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, toneMapped: false });
    const line = new THREE.LineBasicMaterial({ color: "#1d2440", transparent: true, opacity: 0.55, depthTest: false, toneMapped: false });
    this._allMat.push(mat, line);
    const dash = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -1, 0)]);
    return (this._zbRes = { slab, errorRing, sign, mat, line, dash, geo: {} });
  }

  // lampor som redan finns i husmodellen: entitet -> var lampan sitter
  _zbLampModes() {
    const out = {};
    for (const [nameLabel, ent] of Object.entries(this._data.hooks.lampObject).concat(Object.entries(ZB_ITEMS).map(([e, n]) => [n, e]))) {
      const box = new THREE.Box3();
      for (const m of this._meshPerName[nameLabel] || []) box.union(m.geometry.boundingBox.clone().translate(m.position));
      if (!box.isEmpty()) out[ent] = box.getCenter(new THREE.Vector3());
    }
    return out;
  }

  async _zigbee(turnedOn, keepView) {   // behallVy: omritning (fn/dolda.js) – lyft inte taket
    this._zbOn = turnedOn;
    const b = this.shadowRoot.querySelector(".zbk"), fb = this.shadowRoot.querySelector(".zbf");
    b.setAttribute("aria-pressed", String(turnedOn));
    fb.hidden = !(turnedOn && this.isAdmin());
    if (this._zbNetwork) this._zbNetwork.zigbeeMode(turnedOn);
    if (!turnedOn) { b.setAttribute("aria-busy", "false"); this._zbMoveMode(false); if (this._zbGroup) this._zbGroup.visible = false; if (this._zbSelected) this._closePanel(false); this._drawNow(); return; }
    if (!this._scen || !this._data.zigbee) return;
    if (this._displayMode !== 1 && !keepView) this._assignDisplayMode(1, !this._withoutMotion());   // de flesta enheter sitter inne: lyft taket
    b.setAttribute("aria-busy", "true");
    let pos = {}, models = null;
    try { const r = await this._readOut("sg_zigbee_pos"); pos = r || {}; } catch (e) { this._error("Zigbee-platserna", e); }
    try { models = await retrieveZbModels(); } catch (e) { console.error("sg-hus-3d: zb-modeller", e); }
    b.setAttribute("aria-busy", "false");
    if (!this._zbOn || !this._scen) return;
    const itemList = this._zbDevices().concat(this._zbNetwork ? this._zbNetwork.extra() : []), auto = this._zbAuto(itemList), res = this._zbResources(), lamps = this._zbLampModes();
    if (this._zbGroup) { this._scen.remove(this._zbGroup); }
    const group = new THREE.Group(); group.name = "zigbee";
    // enheterna ritas ovanpå huset: djupet nollas före dem, så att de syns men ändå får rätt form
    const clear = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]),
      new THREE.MeshBasicMaterial({ transparent: true, colorWrite: false, depthWrite: false }));
    this._allMat.push(clear.material);
    clear.renderOrder = 19; clear.frustumCulled = false;
    clear.onBeforeRender = (r) => { r.state.buffers.depth.setMask(true); r.clearDepth(); };
    group.add(clear);
    this._zbMesh = new Map(); this._zbData = {};
    const outdoor = new Set(this._data.zigbee.outdoor), g0 = (this._data.mark && this._data.mark.level) || 0;
    // enheter utan område och utan utsatt plats ställs på rad framför huset (västra änden → öster), så att de syns och går att dra till rätt ställe
    const fmPos = (d) => d.ent && ZB_ITEMS[d.ent] && lamps[d.ent];   // UTM-3: sitter på ett föremål – den platsen vinner
    const notRow = itemList.filter((d) => !pos[d.id] && !auto[d.id] && !fmPos(d)), g1 = (this._data.mark && this._data.mark.level) || 0;
    for (const d of itemList) {
      const fm = fmPos(d), p = pos[d.id] || auto[d.id], ei = notRow.indexOf(d);
      if (!p && ei < 0 && !fm) continue;
      const [x, z] = fm ? [fm.x, fm.z] : p ? this._zbToM(p) : [1 + ei * 0.65, 11.2];
      let type = d.coord ? "unknown" : zbType(d, this._hass.states[d.ent]);
      if (models && !models[type]) type = "unknown";
      if (!res.geo[type]) res.geo[type] = models ? zbGeometry(models[type]) : new THREE.BoxGeometry(0.06, 0.06, 0.03).toNonIndexed();
      const geo = res.geo[type];
      if (!geo.getAttribute("color")) geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(geo.getAttribute("position").count * 3).fill(0.6), 3));
      const lampItem = d.ent && lamps[d.ent], floor = fm || outdoor.has(d.area) || !p ? g0 : !pos[d.id] ? this._roomY(d.area) : 0;
      const y = lampItem ? lampItem.y : floor + zbHeight(type, d.nameLabel);
      const discrete = !fm && !!lampItem && Math.hypot(lampItem.x - x, lampItem.z - z) < 0.7;   // lampan syns redan i modellen: bara en liten markering
      const part = new THREE.Group(); part.position.set(x, y, z);
      const mesh = new THREE.Mesh(geo, res.mat); mesh.renderOrder = 21; mesh.rotation.order = "YXZ";
      const box = geo.boundingBox || (geo.computeBoundingBox(), geo.boundingBox), s = box.getSize(new THREE.Vector3());
      part.add(mesh);
      let slab = null, sign = null;
      if (!discrete || d.of) { slab = new THREE.Sprite(d.of ? res.errorRing : res.slab); slab.renderOrder = 20; part.add(slab); }
      if (d.of) { sign = new THREE.Sprite(res.sign); sign.renderOrder = 23; sign.center.set(0.5, -0.45); part.add(sign); }
      if (y - floor > 0.5) { const l = new THREE.Line(res.dash, res.line); l.scale.y = y - floor; l.renderOrder = 19.5; part.add(l); }   // lodstreck: visar var på golvet enheten är
      part.userData = { zb: d.id, y, type, discrete, mesh, slab, sign, measure: Math.max(s.x, s.y, s.z), radius: 22 };
      group.add(part); this._zbMesh.set(d.id, part); this._zbData[d.id] = Object.assign({ pct: p || null, saved: !!pos[d.id], not: !p && !fm }, d);
    }
    this._zbWithout = itemList.filter((d) => !this._zbMesh.has(d.id)).length;
    this._zbGroup = group; this._scen.add(group); this._turnApply(); this._drawNow();
    if (this._zbNetwork) this._zbNetwork.redraw();
    const error = [...this._zbMesh.keys()].filter((id) => this._zbData[id].of).length;
    const not = notRow.length;
    this._message(`${this._zbMesh.size} Zigbee-enheter${error ? `, ${error} svarar inte (gul ring med !)` : ""}.${not && this.isAdmin() ? ` ${this._notText(notRow.map((d) => d.area))}: slå på Flytta enheter och dra dem dit de sitter.` : " Tryck på en för info."}${models ? "" : " Modellerna kunde inte laddas."}`);
    setTimeout(() => this._message(""), not ? 7000 : 3500);
  }

  // före varje bild: verklig storlek nära, men aldrig mindre än att formen går att känna igen; vänd mot kameran
  _zbScale() {
    if (!this._zbOn || !this._zbGroup || !this._zbGroup.visible) return;
    const narrow = this._frame_el.clientWidth < 600, h = this._frame_el.clientHeight || 1, k = h / (2 * Math.tan((this._cam.fov * Math.PI) / 360)), v = new THREE.Vector3();
    for (const part of this._zbMesh.values()) {
      const u = part.userData;
      v.subVectors(this._cam.position, part.position);
      const distance = v.length() || 1, perM = k / distance;                       // bildpunkter per meter vid enheten
      const minPx = clamp(perM * 0.45, narrow ? 12 : 20, 40) * (u.discrete ? 0.6 : 1), scale = clamp(minPx / (u.measure * perM), 1, Math.max(1, 0.6 / u.measure));
      u.mesh.scale.setScalar(scale);
      u.mesh.rotation.y = Math.atan2(v.x, v.z) - 0.4;
      u.mesh.rotation.x = ZB_STANDING.has(u.type) ? 0 : -Math.asin(clamp(v.y / distance, -1, 1)) * 0.65;
      const px = u.measure * scale * perM;
      if (u.slab) u.slab.visible = !!u.sign || px < 70;                          // stora modeller (golvlampan) behöver ingen bakgrund
      if (u.slab) u.slab.scale.setScalar(Math.max(px * 1.28, narrow ? 16 : u.discrete ? 20 : 26) / perM);
      if (u.sign) u.sign.scale.setScalar(17 / perM);
      u.radius = clamp(px / 2, 22, 60);                                            // träffyta minst 44 × 44 punkter
    }
    if (this._zbNetwork) this._zbNetwork.scale(this._cam, k);
  }

  // närmaste enhet på skärmen inom träffytan (enheterna ritas ovanpå huset, så väggar skymmer inte)
  _pickUpZb(e) {
    if (!this._zbOn || !this._zbMesh || !this._cam) return null;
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
    const area = d.area && this._hass.areas && this._hass.areas[d.area] ? this._hass.areas[d.area].name : "utan område";
    this._panel.setAttribute("aria-label", d.nameLabel);
    this._panel.innerHTML = `${phHtml(esc(d.nameLabel))}
      ${this._zbMove ? this._finHtml("zb", id, "Flytta enheten", 'data-act="zflytt"', "Dra enheten till rätt plats, eller använd pilarna och måtten.") : ""}
      <div class="vx"><dl>${rad("Status", d.of ? "Svarar inte" : "Svarar")}${rad("Står i", this._zbMesh && this._zbMesh.get(id) ? this._starI(this._zbMesh.get(id).position.x, this._zbMesh.get(id).position.z, d.area) : "")}${rad("Område", area)}${d.boat !== null ? rad("Batteri", d.boat + " %") : ""}${rad("Plats", d.not ? "Ej utsatt – står på rad framför huset" : d.saved ? "Utsatt" : "Automatisk (mitt i området)")}</dl></div>
      ${d.of ? `<p class="varn">Enheten svarar inte.</p>` : ""}
      ${d.coord ? `<p class="sam">Adaptern har ingen enhet i HA. Slå på Flytta enheter och dra den dit den sitter.</p>` : `<button type="button" class="alla" data-act="info" data-e="${d.ent}" data-key="zi">Mer information</button>`}
      ${this._zbNetwork ? this._zbNetwork.panelRows(id) : ""}
      ${d.coord ? "" : this._hideButton("zb", id, d.nameLabel)}`;
    this._panel.hidden = false;
    this._panel.querySelector(".x").focus({ preventScroll: true });
    this._drawNow();
  }

  _zbMoveMode(turnedOn) {
    if (turnedOn && this._mode) this._mode.opens("placera-zigbee");   // U6a: ett verktyg i taget
    this._zbMove = !!turnedOn;
    const fb = this.shadowRoot && this.shadowRoot.querySelector(".zbf");
    if (fb) { fb.setAttribute("aria-pressed", String(this._zbMove)); fb.textContent = this._zbMove ? "Klar med enheterna" : "Flytta enheter"; }
    if (this._zbSelected) this._showZb(this._zbSelected);
    else if (turnedOn) { this._message("Tryck på en enhet och dra den, eller använd pilarna i panelen."); setTimeout(() => this._message(""), 3500); }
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
    let txt;
    try {
      await this._others("sg_zigbee_pos", (pos) => { pos[id] = pct; });
      if (this._zbData[id]) { this._zbData[id].pct = pct; this._zbData[id].saved = true; this._zbData[id].not = false; }
      txt = "Sparat.";
      if (this._zbNetwork) this._zbNetwork.redraw();
      if (this._zbSelected === id) for (const dt of this._panel.querySelectorAll(".vx dt")) if (dt.textContent === "Plats" && dt.nextElementSibling) dt.nextElementSibling.textContent = "Utsatt";
    } catch (e) { txt = "Kunde inte spara. Försök igen."; }
    const p = this._panel.querySelector(".sam");
    if (p) p.textContent = txt; else { this._message(txt); setTimeout(() => this._message(""), 2500); }
    return txt === "Sparat.";
  }
}
export { Zigbee3d as Methods };   // kortet lägger metoderna på sin klass
