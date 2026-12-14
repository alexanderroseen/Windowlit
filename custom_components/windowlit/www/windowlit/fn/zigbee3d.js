// Zigbee-enheterna i 3D (samma positioner som Zigbee-kartan, sg_zigbee_pos): bygg, skala, plocka, flytta, spara.
// GENOMGANG #16: flyttat ordagrant ur sg-hus-3d.js. Metoderna läggs på kortets klass (SgHus3d) med oförändrade namn,
// så this är kortet och anropen utifrån (Ångra flytt _angra*, fn/-modulerna, panelerna) fungerar som förut.
// Laddas statiskt av kortet; publicera_3dkort.py sätter ?v= på importen. Ladda aldrig upp filen på annat sätt.
import * as THREE from "../three.module.min.js";
import { punkterIPoly } from "./planbygge.js";
import { tecken } from "../oversikt.js";
import { phHtml } from "./ikoner.js";
let klamp, esc;   // från kortet, sätts av beroenden() innan kortet skapas
export function beroenden(d) { ({ klamp, esc } = d); }

// Zigbee-enheternas 3D-modeller (hus/zb_bygg.py), hämtas en gång först när lagret slås på; ärver samma ?v=
const ZB_URL = new URL("../zb-modeller.json" + new URL(import.meta.url).search, import.meta.url).href;
let _zbModeller = null;
const hamtaZbModeller = () => (_zbModeller ||= fetch(ZB_URL).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch((e) => { _zbModeller = null; throw e; }));
// Zigbee2MQTT:s model_id -> modell
const ZB_TYP = {};
for (const [typ, ids] of Object.entries({
  e27: ["LED1836G9", "LED1623G12", "HG07834C/HG09155C/HG08131C", "P3Z", "9290024406", "9290012574", "929002469202", "9290011370", "9290012573A"],
  filament: ["LED1934G3", "HG06462A"], e14: ["HG07834B/HG09155B/HG08131B"], gu10: ["LED1537R6/LED1739R5", "HG07834A/HG09155A/HG08131A", "8718696485880"],
  klot: ["HG08131C"], utespot: ["HG08010"], plafond: ["T2035"], golvlampa: ["14158704L"], ledlist: ["HG06104A", "915005106701"], bloom: ["7299760PH"], huego: ["7146060PH"],
  plugg_rund: ["HG08673", "JR-ZPM03"], plugg_hue: ["929003050601"], modul: ["SR-ZG9040A/ZG9041A-D"], vaggdimmer: ["ID-UK21FW09"],
  knapp_xiaomi: ["WXKG01LM"], knapp_lidl: ["HG08164"], dimmer_hue: ["324131092621"], dimmer_hue2: ["929002398602"], ikea_av_pa: ["E1743"], kub: ["MFKZQ01LM"],
  magnet_aqara: ["MCCGQ11LM", "MCCGQ01LM"], magnet_stor: ["SNZB-04PR2", "ZD08"],
  rorelse_aqara: ["RTCGQ01LM", "RTCGQ11LM", "RTCGQ14LM"], rorelse_hue: ["9290030675"], rorelse_hue_ute: ["9290030674"], rorelse_pir: ["SNZB-03", "809WZT", "IH012-RT01", "ZMS-102"],
  termo_aqara: ["WSDCGQ11LM"], termo_rund: ["WSDCGQ01LM"], termo_sonoff: ["SNZB-02", "IH-K009", "WSD500A"], termo_display: ["TS0201", "ZTH02", "ZTH05"], termo_klocka: ["TH05Z"],
  brandvarnare: ["SMSZB-120"], ljussensor: ["GZCGQ11LM"], jordsensor: ["AY-303Z"], las: ["Nimly"],
})) for (const id of ids) ZB_TYP[id] = typ;
const ZB_LAMPOR = new Set(["e27", "filament", "e14", "gu10"]);
// UTM-3: sensorer som sitter på ett föremål i modellen (entitet -> föremålets namn i hus.json); ställs mitt på föremålet
export const ZB_FOREMAL = { "binary_sensor.magnetsensor_postlada_contact": "postlada_brevfack", "binary_sensor.magnetsensor_postladan_stora_facket_contact": "postlada_paketfack" };
const ZB_STAENDE = new Set([...ZB_LAMPOR, "klot", "utespot", "plafond", "golvlampa", "ledlist", "bloom", "huego", "brandvarnare", "ljussensor", "jordsensor"]);   // lutas inte mot kameran

// okänd model_id: gissa av entiteten
function zbTyp(d, st) {
  if (ZB_TYP[d.modell]) return ZB_TYP[d.modell];
  const dom = d.ent.split(".")[0], dc = st && st.attributes && st.attributes.device_class;
  if (dom === "light") return "e27";
  if (dom === "switch") return "plugg_rund";
  if (dom === "lock") return "las";
  if (dom === "event") return "knapp_xiaomi";
  if (dc === "occupancy" || dc === "motion") return "rorelse_pir";
  if (dc === "door" || dc === "window") return "magnet_stor";
  if (dc === "temperature" || dc === "humidity") return "termo_sonoff";
  return "okand";
}

// höjd (m) för modellens mitt över golv/mark, efter typ och i andra hand namnet
function zbHojd(typ, namn) {
  const n = namn.toLowerCase();
  if (ZB_LAMPOR.has(typ)) return /taklamp|spot/.test(n) ? 2.25 : /golv/.test(n) ? 1.4 : /vägg/.test(n) ? 1.8 : /hylla/.test(n) ? 1.5 : /fönsterbänk|byrå|sovrumslampa|nattduk/.test(n) ? 1.0 : 2.25;
  if (typ === "ledlist") return /säng/.test(n) ? 0.2 : /tvbänk|soff/.test(n) ? 0.45 : /tavla|spegel|skåp/.test(n) ? 1.6 : 0.9;
  if (typ.startsWith("magnet")) return /postlåd/.test(n) ? 1.0 : /frys/.test(n) ? 1.7 : 2.0;
  if (typ.startsWith("rorelse")) return 2.2;
  if (typ.startsWith("plugg")) return 0.3;
  if (typ === "termo_klocka" || typ === "termo_display") return 1.2;
  if (typ.startsWith("termo")) return 1.4;
  return { klot: 0.14, utespot: 0.12, plafond: 2.36, golvlampa: 0.64, bloom: 0.85, huego: 0.85, kub: 0.75, brandvarnare: 2.38, ljussensor: 1.6, jordsensor: 0.4, las: 1.05, okand: 1.2 }[typ] || 1.1;
}

// modell -> geometri med färg per hörn; skuggningen bakas in så att enheterna syns lika bra dag och natt
function zbGeometri(m) {
  const pos = new Float32Array(m.t.length * 9), col = new Float32Array(m.t.length * 9), farger = m.f.map((f) => new THREE.Color(f));
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), ljus = new THREE.Vector3(-0.4, 0.75, 0.55).normalize();
  m.t.forEach((t, i) => {
    [a, b, c].forEach((v, k) => v.fromArray(m.p, t[k] * 3).multiplyScalar(0.001));
    n.subVectors(c, b).cross(a.clone().sub(b)).normalize();
    const s = 0.55 + 0.45 * Math.max(0, n.dot(ljus));
    [a, b, c].forEach((v, k) => { v.toArray(pos, i * 9 + k * 3); farger[t[3]].toArray(col, i * 9 + k * 3); for (let j = 0; j < 3; j++) col[i * 9 + k * 3 + j] *= s; });
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}

class Zigbee3d {
  // ---------- Zigbee-enheter (samma positioner som Zigbee-kartan: frontend system data sg_zigbee_pos, procent av planbilden) ----------
  _zbTillM(p) { const z = this._data.zigbee; return [(z.X0 + p[0] / 100 * z.W - z.OX) / z.ppm, (z.Y0 + p[1] / 100 * z.H - z.OY) / z.ppm]; }
  _zbTillPct(x, y) { const z = this._data.zigbee, r = (v) => Math.round(Math.min(99, Math.max(1, v)) * 100) / 100; return [r(((x * z.ppm + z.OX) - z.X0) / z.W * 100), r(((y * z.ppm + z.OY) - z.Y0) / z.H * 100)]; }

  _zbEnheter() {   // samma urval och rangordning som Zigbee-kartan
    const h = this._hass, per = {};
    if (!h || !h.devices || !h.entities) return [];
    for (const e of Object.values(h.entities)) if (e.device_id && h.states[e.entity_id] && !e.entity_id.includes("segment")) (per[e.device_id] ||= []).push(e);
    const PRI = ["light", "switch", "cover", "lock", "binary_sensor", "climate", "sensor", "event", "button", "number", "select", "update"];
    const rang = (e) => (e.entity_category ? 100 : 0) + (PRI.indexOf(e.entity_id.split(".")[0]) + 1 || 99);
    const ut = [];
    for (const d of Object.values(h.devices)) {
      if (!(d.identifiers || []).some((i) => String(i[1]).includes("zigbee2mqtt_0x")) || this._arDold("zb", d.id)) continue;   // fn/dolda.js
      const es = (per[d.id] || []).slice().sort((a, b) => rang(a) - rang(b));
      if (!es.length) continue;
      const ent = es[0].entity_id;
      const be = es.find((e) => e.entity_id.startsWith("sensor.") && h.states[e.entity_id].attributes.device_class === "battery");
      const bv = be ? Number(h.states[be.entity_id].state) : NaN;
      ut.push({ id: d.id, namn: (d.name_by_user || d.name || ent).trim(), ent, area: d.area_id || es[0].area_id || null,
        av: h.states[ent].state === "unavailable", modell: d.model_id || d.model, bat: Number.isFinite(bv) ? Math.round(bv) : null });
    }
    return ut;
  }

  // text om enheter som står på rad framför huset (samma i Zigbee-, enhets- och nätlagret); omr = deras area_id (eller null)
  _ejText(omr) {
    const A = (this._hass && this._hass.areas) || {}, utan = omr.filter((a) => !a || !A[a]).length, ovr = omr.length - utan, d = [];
    if (utan) d.push(`${utan} har inget område i HA`);
    if (ovr) d.push(`${ovr} har ett område som inte finns i ${this._data && this._data.ritad ? "ritningen" : "husets rum"}`);
    return d.join(" och ") + (d.length > 1 ? " (ingen av dem har en utsatt plats)" : " och ingen utsatt plats") + ", så de står på rad framför huset";
  }
  _rumY(area) { const d = this._data || {}, r = (d.rum || []).find((q) => q.id === (d.omraden || {})[area]); return (r && r.y) || 0; }   // ritat hus: våningens golv
  _zbAuto(lista) {   // samma rutnät per område som Zigbee-kartan
    const Z = this._data.zigbee, grupp = {}, ut = {};
    for (const d of lista) if (Z.zon[d.area]) (grupp[d.area] ||= []).push(d);
    for (const [a, l] of Object.entries(grupp)) {
      const pp = Z.poly && Z.poly[a] && punkterIPoly(Z.poly[a], l.length, Z.ratio);   // ritat rum: inom rummets form
      if (pp) { l.forEach((d, i) => { ut[d.id] = pp[i]; }); continue; }
      const [x1, y1, x2, y2] = Z.zon[a], b = x2 - x1, h = (y2 - y1) * 0.85;
      const kol = Math.max(1, Math.min(l.length, Math.round(Math.sqrt((l.length * b * Z.ratio) / h)) || 1)), rad = Math.ceil(l.length / kol);
      l.forEach((d, i) => { ut[d.id] = [x1 + (b * ((i % kol) + 0.5)) / kol, y1 + (h * (Math.floor(i / kol) + 0.5)) / rad]; });
    }
    return ut;
  }

  // delade material, geometrier och markeringar (en uppsättning per scen)
  _zbResurser() {
    if (this._zbRes) return this._zbRes;
    const duk = (rita) => {
      const c = document.createElement("canvas"); c.width = c.height = 128;
      rita(c.getContext("2d"));
      const t = tecken(c); this._texturer.push(t);
      const m = new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
      this._allaMat.push(m); return m;
    };
    const ring = (x, farg, bredd, r) => { x.beginPath(); x.arc(64, 64, r, 0, Math.PI * 2); x.lineWidth = bredd; x.strokeStyle = farg; x.stroke(); };
    const platta = (x) => { x.beginPath(); x.arc(64, 64, 56, 0, Math.PI * 2); x.fillStyle = "rgba(20,26,46,0.72)"; x.fill(); };
    const skiva = duk((x) => { platta(x); ring(x, "#ffffff", 5, 58); });   // mörk bakgrund: vita enheter syns mot ljusa golv
    const felring = duk((x) => { platta(x); ring(x, "#1b1b1b", 20, 53); ring(x, "#ffb020", 12, 53); });
    const skylt = duk((x) => {   // gul fyrkant med "!": formen och tecknet bär statusen, inte bara färgen
      x.fillStyle = "#ffb020"; x.strokeStyle = "#1b1b1b"; x.lineWidth = 10; x.fillRect(10, 10, 108, 108); x.strokeRect(10, 10, 108, 108);
      x.fillStyle = "#1b1b1b"; x.font = "bold 92px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("!", 64, 69);
    });
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, toneMapped: false });
    const linje = new THREE.LineBasicMaterial({ color: "#1d2440", transparent: true, opacity: 0.55, depthTest: false, toneMapped: false });
    this._allaMat.push(mat, linje);
    const streck = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -1, 0)]);
    return (this._zbRes = { skiva, felring, skylt, mat, linje, streck, geo: {} });
  }

  // lampor som redan finns i husmodellen: entitet -> var lampan sitter
  _zbLamplagen() {
    const ut = {};
    for (const [namn, ent] of Object.entries(this._data.krokar.lampobjekt).concat(Object.entries(ZB_FOREMAL).map(([e, n]) => [n, e]))) {
      const box = new THREE.Box3();
      for (const m of this._meshPerNamn[namn] || []) box.union(m.geometry.boundingBox.clone().translate(m.position));
      if (!box.isEmpty()) ut[ent] = box.getCenter(new THREE.Vector3());
    }
    return ut;
  }

  async _zigbee(pa, behallVy) {   // behallVy: omritning (fn/dolda.js) – lyft inte taket
    this._zbPa = pa;
    const b = this.shadowRoot.querySelector(".zbk"), fb = this.shadowRoot.querySelector(".zbf");
    b.setAttribute("aria-pressed", String(pa));
    fb.hidden = !(pa && this.arAdmin());
    if (this._zbNat) this._zbNat.zigbeeLage(pa);
    if (!pa) { b.setAttribute("aria-busy", "false"); this._zbFlyttLage(false); if (this._zbGrupp) this._zbGrupp.visible = false; if (this._zbVald) this._stangPanel(false); this._ritaNu(); return; }
    if (!this._scen || !this._data.zigbee) return;
    if (this._visning !== 1 && !behallVy) this._sattVisning(1, !this._utanRorelse());   // de flesta enheter sitter inne: lyft taket
    b.setAttribute("aria-busy", "true");
    let pos = {}, modeller = null;
    try { const r = await this._lasa("sg_zigbee_pos"); pos = r || {}; } catch (e) { this._fel("Zigbee-platserna", e); }
    try { modeller = await hamtaZbModeller(); } catch (e) { console.error("sg-hus-3d: zb-modeller", e); }
    b.setAttribute("aria-busy", "false");
    if (!this._zbPa || !this._scen) return;
    const lista = this._zbEnheter().concat(this._zbNat ? this._zbNat.extra() : []), auto = this._zbAuto(lista), res = this._zbResurser(), lampor = this._zbLamplagen();
    if (this._zbGrupp) { this._scen.remove(this._zbGrupp); }
    const grupp = new THREE.Group(); grupp.name = "zigbee";
    // enheterna ritas ovanpå huset: djupet nollas före dem, så att de syns men ändå får rätt form
    const rensa = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]),
      new THREE.MeshBasicMaterial({ transparent: true, colorWrite: false, depthWrite: false }));
    this._allaMat.push(rensa.material);
    rensa.renderOrder = 19; rensa.frustumCulled = false;
    rensa.onBeforeRender = (r) => { r.state.buffers.depth.setMask(true); r.clearDepth(); };
    grupp.add(rensa);
    this._zbMesh = new Map(); this._zbData = {};
    const ute = new Set(this._data.zigbee.ute), g0 = (this._data.mark && this._data.mark.niva) || 0;
    // enheter utan område och utan utsatt plats ställs på rad framför huset (västra änden → öster), så att de syns och går att dra till rätt ställe
    const fmPos = (d) => d.ent && ZB_FOREMAL[d.ent] && lampor[d.ent];   // UTM-3: sitter på ett föremål – den platsen vinner
    const ejRad = lista.filter((d) => !pos[d.id] && !auto[d.id] && !fmPos(d)), g1 = (this._data.mark && this._data.mark.niva) || 0;
    for (const d of lista) {
      const fm = fmPos(d), p = pos[d.id] || auto[d.id], ei = ejRad.indexOf(d);
      if (!p && ei < 0 && !fm) continue;
      const [x, z] = fm ? [fm.x, fm.z] : p ? this._zbTillM(p) : [1 + ei * 0.65, 11.2];
      let typ = d.koord ? "okand" : zbTyp(d, this._hass.states[d.ent]);
      if (modeller && !modeller[typ]) typ = "okand";
      if (!res.geo[typ]) res.geo[typ] = modeller ? zbGeometri(modeller[typ]) : new THREE.BoxGeometry(0.06, 0.06, 0.03).toNonIndexed();
      const geo = res.geo[typ];
      if (!geo.getAttribute("color")) geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(geo.getAttribute("position").count * 3).fill(0.6), 3));
      const lampa = d.ent && lampor[d.ent], golv = fm || ute.has(d.area) || !p ? g0 : !pos[d.id] ? this._rumY(d.area) : 0;
      const y = lampa ? lampa.y : golv + zbHojd(typ, d.namn);
      const diskret = !fm && !!lampa && Math.hypot(lampa.x - x, lampa.z - z) < 0.7;   // lampan syns redan i modellen: bara en liten markering
      const del = new THREE.Group(); del.position.set(x, y, z);
      const mesh = new THREE.Mesh(geo, res.mat); mesh.renderOrder = 21; mesh.rotation.order = "YXZ";
      const box = geo.boundingBox || (geo.computeBoundingBox(), geo.boundingBox), s = box.getSize(new THREE.Vector3());
      del.add(mesh);
      let skiva = null, skylt = null;
      if (!diskret || d.av) { skiva = new THREE.Sprite(d.av ? res.felring : res.skiva); skiva.renderOrder = 20; del.add(skiva); }
      if (d.av) { skylt = new THREE.Sprite(res.skylt); skylt.renderOrder = 23; skylt.center.set(0.5, -0.45); del.add(skylt); }
      if (y - golv > 0.5) { const l = new THREE.Line(res.streck, res.linje); l.scale.y = y - golv; l.renderOrder = 19.5; del.add(l); }   // lodstreck: visar var på golvet enheten är
      del.userData = { zb: d.id, y, typ, diskret, mesh, skiva, skylt, matt: Math.max(s.x, s.y, s.z), radie: 22 };
      grupp.add(del); this._zbMesh.set(d.id, del); this._zbData[d.id] = Object.assign({ pct: p || null, sparad: !!pos[d.id], ej: !p && !fm }, d);
    }
    this._zbUtan = lista.filter((d) => !this._zbMesh.has(d.id)).length;
    this._zbGrupp = grupp; this._scen.add(grupp); this._vridTillampa(); this._ritaNu();
    if (this._zbNat) this._zbNat.omrita();
    const fel = [...this._zbMesh.keys()].filter((id) => this._zbData[id].av).length;
    const ej = ejRad.length;
    this._meddelande(`${this._zbMesh.size} Zigbee-enheter${fel ? `, ${fel} svarar inte (gul ring med !)` : ""}.${ej && this.arAdmin() ? ` ${this._ejText(ejRad.map((d) => d.area))}: slå på Flytta enheter och dra dem dit de sitter.` : " Tryck på en för info."}${modeller ? "" : " Modellerna kunde inte laddas."}`);
    setTimeout(() => this._meddelande(""), ej ? 7000 : 3500);
  }

  // före varje bild: verklig storlek nära, men aldrig mindre än att formen går att känna igen; vänd mot kameran
  _zbSkala() {
    if (!this._zbPa || !this._zbGrupp || !this._zbGrupp.visible) return;
    const smal = this._ram_el.clientWidth < 600, h = this._ram_el.clientHeight || 1, k = h / (2 * Math.tan((this._cam.fov * Math.PI) / 360)), v = new THREE.Vector3();
    for (const del of this._zbMesh.values()) {
      const u = del.userData;
      v.subVectors(this._cam.position, del.position);
      const avstand = v.length() || 1, perM = k / avstand;                       // bildpunkter per meter vid enheten
      const minPx = klamp(perM * 0.45, smal ? 12 : 20, 40) * (u.diskret ? 0.6 : 1), skala = klamp(minPx / (u.matt * perM), 1, Math.max(1, 0.6 / u.matt));
      u.mesh.scale.setScalar(skala);
      u.mesh.rotation.y = Math.atan2(v.x, v.z) - 0.4;
      u.mesh.rotation.x = ZB_STAENDE.has(u.typ) ? 0 : -Math.asin(klamp(v.y / avstand, -1, 1)) * 0.65;
      const px = u.matt * skala * perM;
      if (u.skiva) u.skiva.visible = !!u.skylt || px < 70;                          // stora modeller (golvlampan) behöver ingen bakgrund
      if (u.skiva) u.skiva.scale.setScalar(Math.max(px * 1.28, smal ? 16 : u.diskret ? 20 : 26) / perM);
      if (u.skylt) u.skylt.scale.setScalar(17 / perM);
      u.radie = klamp(px / 2, 22, 60);                                            // träffyta minst 44 × 44 punkter
    }
    if (this._zbNat) this._zbNat.skala(this._cam, k);
  }

  // närmaste enhet på skärmen inom träffytan (enheterna ritas ovanpå huset, så väggar skymmer inte)
  _plockaZb(e) {
    if (!this._zbPa || !this._zbMesh || !this._cam) return null;
    const r = this._canvas.getBoundingClientRect(), v = new THREE.Vector3();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    let bast = null, avst = Infinity;
    this._cam.updateMatrixWorld();
    for (const [id, del] of this._zbMesh) {
      v.copy(del.position).project(this._cam);
      if (v.z > 1) continue;
      const a = Math.hypot(((v.x + 1) / 2) * r.width - x, ((1 - v.y) / 2) * r.height - y);
      if (a <= del.userData.radie && a < avst) { avst = a; bast = id; }
    }
    return bast;
  }

  _visaZb(id) {
    const d = this._zbData && this._zbData[id];
    if (!d) return;
    this._vald = null; this._vaxtVald = null; this._zbVald = id; this._natPanel = false;
    this._golvFarg(); this._uppdateraChips();
    const rad = (k, v) => (v ? `<dt>${k}</dt><dd>${esc(v)}</dd>` : "");
    const area = d.area && this._hass.areas && this._hass.areas[d.area] ? this._hass.areas[d.area].name : "utan område";
    this._panel.setAttribute("aria-label", d.namn);
    this._panel.innerHTML = `${phHtml(esc(d.namn))}
      ${this._zbFlytt ? this._finHtml("zb", id, "Flytta enheten", 'data-act="zflytt"', "Dra enheten till rätt plats, eller använd pilarna och måtten.") : ""}
      <div class="vx"><dl>${rad("Status", d.av ? "Svarar inte" : "Svarar")}${rad("Står i", this._zbMesh && this._zbMesh.get(id) ? this._starI(this._zbMesh.get(id).position.x, this._zbMesh.get(id).position.z, d.area) : "")}${rad("Område", area)}${d.bat !== null ? rad("Batteri", d.bat + " %") : ""}${rad("Plats", d.ej ? "Ej utsatt – står på rad framför huset" : d.sparad ? "Utsatt" : "Automatisk (mitt i området)")}</dl></div>
      ${d.av ? `<p class="varn">Enheten svarar inte.</p>` : ""}
      ${d.koord ? `<p class="sam">Adaptern har ingen enhet i HA. Slå på Flytta enheter och dra den dit den sitter.</p>` : `<button type="button" class="alla" data-act="info" data-e="${d.ent}" data-key="zi">Mer information</button>`}
      ${this._zbNat ? this._zbNat.panelRader(id) : ""}
      ${d.koord ? "" : this._doljKnapp("zb", id, d.namn)}`;
    this._panel.hidden = false;
    this._panel.querySelector(".x").focus({ preventScroll: true });
    this._ritaNu();
  }

  _zbFlyttLage(pa) {
    if (pa && this._lage) this._lage.oppnar("placera-zigbee");   // U6a: ett verktyg i taget
    this._zbFlytt = !!pa;
    const fb = this.shadowRoot && this.shadowRoot.querySelector(".zbf");
    if (fb) { fb.setAttribute("aria-pressed", String(this._zbFlytt)); fb.textContent = this._zbFlytt ? "Klar med enheterna" : "Flytta enheter"; }
    if (this._zbVald) this._visaZb(this._zbVald);
    else if (pa) { this._meddelande("Tryck på en enhet och dra den, eller använd pilarna i panelen."); setTimeout(() => this._meddelande(""), 3500); }
  }

  _zbSteg(riktning) {
    const id = this._zbVald, sp = this._zbMesh && this._zbMesh.get(id);
    if (!sp) return;
    this._angraSteg("zb", id);
    sp.position.addScaledVector(this._finRikt(riktning), this._finSteg()); this._finVisa("zb", this._zbVald); this._ritaNu();
    this._sparSen("zb", id, () => this._zbSpara(id));
  }

  async _zbSpara(id) {
    const sp = this._zbMesh.get(id);
    if (!sp || !this._hass) return;
    sp.position.y = sp.userData.y;
    const pct = this._zbTillPct(sp.position.x, sp.position.z);
    let txt;
    try {
      await this._andra("sg_zigbee_pos", (pos) => { pos[id] = pct; });
      if (this._zbData[id]) { this._zbData[id].pct = pct; this._zbData[id].sparad = true; this._zbData[id].ej = false; }
      txt = "Sparat.";
      if (this._zbNat) this._zbNat.omrita();
      if (this._zbVald === id) for (const dt of this._panel.querySelectorAll(".vx dt")) if (dt.textContent === "Plats" && dt.nextElementSibling) dt.nextElementSibling.textContent = "Utsatt";
    } catch (e) { txt = "Kunde inte spara. Försök igen."; }
    const p = this._panel.querySelector(".sam");
    if (p) p.textContent = txt; else { this._meddelande(txt); setTimeout(() => this._meddelande(""), 2500); }
    return txt === "Sparat.";
  }
}
export { Zigbee3d as Metoder };   // kortet lägger metoderna på sin klass
