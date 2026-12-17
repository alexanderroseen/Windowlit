import { phHtml } from "./ikoner.js";   // PR3-14: panelrubriken med ✕ (gemensam)
// Enhetssymbolerna i 3D (Visa:-lagren): kategorier, symboler, urval, bygg, lista, flytta, spara (sg_enheter_pos).
// GENOMGANG #16: flyttat ordagrant ur sg-hus-3d.js. Metoderna läggs på kortets klass (SgHus3d) med oförändrade namn,
// så this är kortet och anropen utifrån (Ångra flytt _angra*, fn/-modulerna, panelerna) fungerar som förut.
// Laddas statiskt av kortet; publicera_3dkort.py sätter ?v= på importen. Ladda aldrig upp filen på annat sätt.
import * as THREE from "../three.module.min.js";
import { readPos, writePos, modeStyle, heightError } from "./placering.js";
import * as SP from "./sensorplats.js";
import { doorAuto } from "./dorrtyp.js";   // AX-1b
import { showStatus } from "./stil.js";   // U4 F4   // #26 steg 2: sensorernas standardlägen, kon, öppningar
import { character, sprite, cloth } from "../oversikt.js";
let itemsName, esc, CSS_escape;   // från kortet, sätts av beroenden() innan kortet skapas
export function dependencies(d) { ({ itemsName, esc, CSS_escape } = d); }

// lager med enheter ur HA (filterchips under kortet; flera kan vara på samtidigt). Val per skärm i localStorage, utsatta lägen i
// frontend system data sg_enheter_pos = { entitet: [x, z] } i meter (samma axlar som lamporna och växterna).
const ENT_LS = "sg_hus_lager";
const ENT_POS = "sg_enheter_pos";
const ENT_CAT = [["lamps", "Lampor"], ["tv", "TV"], ["speaker", "Högtalare"], ["read", "Lås och portar"], ["camera", "Kameror"], ["motion", "Rörelse"],
  ["opening", "Dörrar och fönster"], ["leak", "Läckage"], ["temp", "Temperatur"], ["button", "Knappar och dimrar"], ["brand", "Brandvarnare"], ["robot", "Robotar"], ["climate", "Klimat"]];
const ENT_CAT_NAME = Object.fromEntries(ENT_CAT);
export const ENT_HEIGHT = { tv: 1.2, speaker: 1.0, read: 1.1, camera: 2.4, motion: 2.1, opening: 1.2, leak: 0.1, temp: 1.5, button: 1.2, brand: 2.4, robot: 0.15, climate: 0.8 };
const ENT_ANCHOR = { "binary_sensor.magnetsensor_ytterdorr_contact": "ytterdorr" };   // föremål i modellen som entiteten sitter på (utöver hus.json -> klickbara)
function entCat(id, st, dev) {   // vilken kategori en entitet hör till, eller null (diagnostik, grupper, brytare m.m. visas inte)
  const dom = id.split(".")[0], dc = st.attributes.device_class || "";
  if (dom === "media_player") {
    const mod = String((dev && dev.model) || "");
    if (/cast group|dashboard display/i.test(mod)) return null;   // högtalargrupper och väggplattans skärm
    return dc === "tv" || /\btv\b|chromecast|apple tv|shield/i.test(mod) ? "tv" : "speaker";
  }
  if (dom === "lock" || dom === "cover") return "read";
  if (dom === "camera") return /_map/.test(id) ? null : "camera";
  if (dom === "binary_sensor") return ["motion", "occupancy", "presence"].includes(dc) ? "motion" : ["door", "window", "opening", "garage_door"].includes(dc) ? "opening" : dc === "smoke" ? "brand" : dc === "moisture" ? "leak" : null;
  if (dom === "sensor") return dc === "temperature" ? "temp" : null;
  if (dom === "event") return /_action$/.test(id) ? "button" : null;
  if (dom === "vacuum" || dom === "lawn_mower") return "robot";
  if (dom === "climate" || dom === "fan") return "climate";
  return null;
}
// Gräsklipparens säsong (ägaren 2026-12-05): utanför klippsäsongen står klipparen i vinterförvaring – visas lugnt ("i vinterförvaring",
// snöflinga) i stället för gul felring, eftersom avstängd klippare ofta rapporterar fel/svarar inte. Klipper den ändå visas det som vanligt.
// Konfig `klippsasong: [första, sista månad]`, standard april–oktober.
export function outsideOfMowSeason(seasonal, now = new Date()) {
  const [a, b] = Array.isArray(seasonal) && seasonal.length === 2 ? seasonal : [4, 10], m = now.getMonth() + 1;
  return a <= b ? m < a || m > b : m < a && m > b;
}
export function entCondition(cat, st, opt = {}) {   // { aktiv, fel, vila, text (temperaturen på symbolen), beskr (för listan/skärmläsare), detalj }
  const s = st ? st.state : "unavailable", out = { active: false, error: s === "unavailable", idle: false, text: "", desc: s };
  if (cat === "robot" && st && st.entity_id.startsWith("lawn_mower.") && opt.winter && !["mowing", "returning"].includes(s)) {
    out.error = false; out.idle = true; out.desc = "i vinterförvaring";
    if (s === "error" || s === "unavailable") out.detail = s === "error" ? "rapporterar fel (normalt när den står avstängd)" : "svarar inte (normalt när den står avstängd)";
    return out;
  }
  const word = (m) => m[s] || s;
  if (cat === "tv" || cat === "speaker") { out.active = ["playing", "on", "paused", "buffering"].includes(s); out.desc = word({ playing: "spelar", paused: "pausad", on: "på", off: "av", idle: "vilar", standby: "vänteläge", buffering: "loading" }); }
  else if (cat === "read" && st && st.entity_id.startsWith("lock.")) { out.active = s !== "locked"; out.error ||= s === "jammed"; out.desc = word({ locked: "låst", unlocked: "olåst", open: "öppen", jammed: "har fastnat", locking: "låser", unlocking: "låser upp" }); }
  else if (cat === "read") { out.active = s !== "closed"; out.desc = word({ closed: "stängd", open: "öppen", opening: "öppnas", closing: "stängs" }); }
  else if (cat === "camera") out.desc = word({ idle: "vilar", recording: "spelar in", streaming: "strömmar" });
  else if (cat === "motion") { out.active = s === "on"; out.desc = out.active ? "rörelse nu" : "ingen rörelse"; }
  else if (cat === "opening") { out.active = s === "on"; out.desc = out.active ? "öppen" : "stängd"; }
  else if (cat === "brand") { out.active = s === "on"; out.alarm = out.active; out.desc = out.active ? "RÖK – larm" : "ingen rök"; }
  else if (cat === "leak") { out.active = s === "on"; out.alarm = out.active; out.desc = out.active ? "LÄCKAGE – larm" : "torrt"; }
  else if (cat === "temp") { const v = parseFloat(s); out.text = Number.isFinite(v) ? v.toFixed(1).replace(".", ",") + "°" : "–"; out.desc = Number.isFinite(v) ? out.text.replace("°", " °C") : s; const f = parseFloat(opt.moisture); if (Number.isFinite(f)) out.desc += ` · ${Math.round(f)} % fukt`; }
  else if (cat === "button") out.desc = st && st.attributes.event_type ? "senast: " + st.attributes.event_type : "inget tryck än";
  else if (cat === "robot") { out.active = ["cleaning", "mowing", "returning"].includes(s); out.error ||= s === "error"; out.desc = word({ docked: "i dockan", cleaning: "städar", mowing: "klipper", returning: "på väg hem", error: "fel", paused: "pausad", idle: "vilar" }); }
  else if (cat === "climate") { out.active = s !== "off"; out.desc = word({ heat: "värmer", off: "av", on: "på", cool: "kyler", auto: "auto" }); }
  if (s === "unavailable") out.desc = "svarar inte";
  return out;
}
function entDraw(x, cat, t) {   // symbol 128 × 128: mörk skiva + vit ikon, aktiv = ljus skiva + mörk ikon + prick (inte bara färg), fel = gul ring + "!"
  x.clearRect(0, 0, 128, 128);
  const alarm = !!t.alarm, fg = alarm ? "#ffffff" : t.active ? "#14171f" : "#ffffff";   // larm (läckage, rök): röd skiva + vit ikon + "!" (inte bara färg)
  x.beginPath(); x.arc(64, 64, 54, 0, Math.PI * 2); x.fillStyle = alarm ? "#c62828" : t.active ? "#ffd27a" : "rgba(20,26,46,0.9)"; x.fill();
  x.lineWidth = t.error || alarm ? 10 : 5; x.strokeStyle = alarm ? "#ffffff" : t.error ? "#ffb020" : t.active ? "#14171f" : "#ffffff"; x.stroke();
  x.strokeStyle = fg; x.fillStyle = fg; x.lineWidth = 7; x.lineCap = "round"; x.lineJoin = "round";
  const rr = (a, b, w, h, r) => { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); };
  const ring = (cx, cy, r, fill) => { x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); fill ? x.fill() : x.stroke(); };
  if (cat === "tv") { rr(28, 36, 72, 46, 6); x.stroke(); x.beginPath(); x.moveTo(50, 94); x.lineTo(78, 94); x.stroke(); }
  else if (cat === "speaker") { rr(42, 26, 44, 76, 10); x.stroke(); ring(64, 74, 12); ring(64, 44, 5, true); }
  else if (cat === "read") { x.beginPath(); x.arc(64, 52, 15, Math.PI, 0); x.lineTo(79, 62); x.moveTo(49, 62); x.lineTo(49, 52); x.stroke(); rr(40, 60, 48, 38, 6); x.fill(); x.fillStyle = t.active ? "#ffd27a" : "#141a2e"; ring(64, 76, 6, true); }
  else if (cat === "camera") { rr(26, 46, 54, 36, 6); x.stroke(); x.beginPath(); x.moveTo(82, 58); x.lineTo(100, 46); x.lineTo(100, 82); x.lineTo(82, 70); x.closePath(); x.stroke(); }
  else if (cat === "motion") { ring(46, 64, 8, true); for (const r of [20, 34]) { x.beginPath(); x.arc(46, 64, r, -0.85, 0.85); x.stroke(); } }
  else if (cat === "opening") { rr(44, 26, 40, 76, 3); x.stroke(); ring(74, 66, 5, true); }
  else if (cat === "temp") { x.font = `bold ${t.text.length > 4 ? 34 : 40}px system-ui, sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(t.text, 64, 67); }
  else if (cat === "button") { rr(42, 28, 44, 72, 10); x.stroke(); x.beginPath(); x.moveTo(54, 46); x.lineTo(74, 46); x.moveTo(54, 82); x.lineTo(74, 82); x.stroke(); ring(64, 64, 6, true); }
  else if (cat === "brand") { ring(64, 64, 26); ring(64, 64, 8, true); }
  else if (cat === "leak") { x.beginPath(); x.moveTo(64, 26); x.bezierCurveTo(78, 46, 88, 58, 88, 72); x.arc(64, 72, 24, 0, Math.PI); x.bezierCurveTo(40, 58, 50, 46, 64, 26); x.closePath(); x.stroke(); x.beginPath(); x.moveTo(34, 104); x.lineTo(94, 104); x.stroke(); }
  else if (cat === "robot") { ring(64, 64, 30); x.beginPath(); x.arc(64, 64, 17, Math.PI * 1.15, Math.PI * 1.85); x.stroke(); ring(64, 72, 5, true); }
  else if (cat === "climate") { for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3; x.beginPath(); x.ellipse(64 + Math.cos(a) * 17, 64 + Math.sin(a) * 17, 17, 9, a, 0, Math.PI * 2); x.fill(); } }
  if (t.idle) {   // vinterförvaring: snöflinga uppe till höger (inte bara färg)
    x.beginPath(); x.arc(104, 24, 17, 0, Math.PI * 2); x.fillStyle = "#dbe8ff"; x.fill(); x.lineWidth = 3; x.strokeStyle = "#14171f"; x.stroke();
    x.strokeStyle = "#14171f"; x.lineWidth = 2.6; x.lineCap = "round";
    for (let i = 0; i < 6; i++) {   // sex armar med små grenar
      const v = i * Math.PI / 3 - Math.PI / 2, ax = Math.cos(v), ay = Math.sin(v), px = 104 + ax * 7, py = 24 + ay * 7;
      x.beginPath(); x.moveTo(104, 24); x.lineTo(104 + ax * 12, 24 + ay * 12);
      for (const s of [-1, 1]) { const w = v + s * 0.75; x.moveTo(px, py); x.lineTo(px + Math.cos(w) * 4.5, py + Math.sin(w) * 4.5); }
      x.stroke();
    }
  }
  if (alarm) { x.fillStyle = "#ffffff"; x.strokeStyle = "#c62828"; x.lineWidth = 5; x.fillRect(88, 6, 34, 34); x.strokeRect(88, 6, 34, 34); x.fillStyle = "#c62828"; x.font = "bold 30px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("!", 105, 25); return; }
  if (t.active && !t.error) { x.beginPath(); x.arc(104, 24, 15, 0, Math.PI * 2); x.fillStyle = "#14171f"; x.fill(); x.lineWidth = 4; x.strokeStyle = "#ffffff"; x.stroke(); }
  if (t.error) { x.fillStyle = "#ffb020"; x.strokeStyle = "#1b1b1b"; x.lineWidth = 5; x.fillRect(88, 6, 34, 34); x.strokeRect(88, 6, 34, 34); x.fillStyle = "#1b1b1b"; x.font = "bold 30px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("!", 105, 25); }
}

class Devices3d {
  // ---------- enheter ur HA på kartan (chipraden "Visa:"; varje chip tänds och släcks för sig, flera kan vara på samtidigt) ----------
  // Urval: entiteter med enhet i HA, inte dolda/diagnostik/otillgängliga. En symbol per enhet och kategori; mediaspelare en per apparat
  // (Cast, Sonos och Music Assistant visar samma högtalare), kamerans egna rörelsesensorer och rörelsesensorns/brandvarnarens termometer
  // hoppas över. Läge: utsatt (sg_enheter_pos) → föremålet i modellen (hus.json -> klickbara, ENT_ANKARE) → områdets zon (som Zigbee)
  // → rad framför huset. Tryck = more-info; "Flytta symbolerna" (admin) = dra eller pilar.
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
    f.type = "button"; f.className = "lagerflytt"; f.hidden = true; f.setAttribute("aria-pressed", "false"); f.textContent = "Flytta symbolerna";
    f.addEventListener("click", () => this._entMoveMode(!this._entMove));
    rad.appendChild(f);
    this.shadowRoot.querySelector(".entlista").addEventListener("click", (e) => { const b = e.target.closest("button[data-e]"); if (b) this._moreInfo(b.dataset.e); });
  }

  _entChoose(k) {
    if (this._entChoice.has(k)) this._entChoice.delete(k); else this._entChoice.add(k);
    try { localStorage.setItem(ENT_LS, JSON.stringify([...this._entChoice])); } catch (e) {}
    this._entShow(this._entChoice.has(k) ? k : null);
  }

  _entStart() { if (this._entChoice && this._entChoice.size) this._entShow(null); }

  async _entShow(fresh) {   // ny = kategorin som just slogs på (för meddelandet)
    if (!this._scen || !this._entChoice || !this._fnShow) return;
    const rad = this.shadowRoot.querySelector(".chips.lager");
    for (const b of rad.querySelectorAll(".chip")) b.setAttribute("aria-pressed", String(this._entChoice.has(b.dataset.k)));
    // lampor: ringar på lamporna (samma som Flytta lampor)
    this._lampInit(); if (this._entChoice.has("lamps")) this._lampSelection();
    for (const L of this._lampM.values()) if (L.mark) L.mark.visible = this._lampMove || this._entChoice.has("lamps");
    const others = [...this._entChoice].some((k) => k !== "lamps");
    if (others && !this._entBuilt && this._hass) await this._entBuild();
    if (!this._scen || !this._fnShow) return;   // funktionen kan ha stängts av medan lagret byggdes
    if (this._entGroup) {
      for (const part of this._entMesh.values()) part.visible = this._entChoice.has(part.userData.cat);
      this._entGroup.visible = others;
    }
    const admin = this.isAdmin();
    rad.querySelector(".lagerflytt").hidden = !(others && admin);
    if (!others && this._entMove) this._entMoveMode(false);
    if (this._entSelected && !(this._entMesh.get(this._entSelected) || {}).visible) this._closePanel(false);
    this._entCount(); this._entListDraw(true); this._entDrawSymbols();   // även _entPuls (larmet pulserar bara när det syns)
    if (fresh) {
      const n = fresh === "lamps" ? this._lampVisibleOnesCount() : [...(this._entMesh || new Map()).values()].filter((d) => d.userData.cat === fresh).length;
      const notL = fresh === "lamps" ? [] : [...(this._entMesh || new Map()).values()].filter((d) => d.userData.cat === fresh && d.userData.place === "rad"), not = notL.length;
      this._message(`${ENT_CAT_NAME[fresh]}: ${n} på kartan.${not ? ` ${this._notText(notL.map((d) => d.userData.zoneArea))}${admin ? ": slå på Flytta symbolerna och dra dem dit de sitter" : ""}.` : " Tryck på en för mer information."}`);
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
      b.setAttribute("aria-label", `${ENT_CAT_NAME[k]}${v === null ? "" : `, ${v} st`}`);
    }
  }

  _entSubset(keep) {   // behall = entiteter som redan visas: de ligger kvar (med "!") om de blir otillgängliga
    const h = this._hass, d = this._data;
    if (!h || !h.entities || !h.states) return [];
    const dev = (e) => (e.device_id && h.devices && h.devices[e.device_id]) || null;
    const hasCamera = new Set(), hasSensor = new Set(), alla = [], moisture = {};
    for (const e of Object.values(h.entities)) {
      const st = h.states[e.entity_id];
      const winterMower = e.entity_id.startsWith("lawn_mower.") && outsideOfMowSeason(this._config.mowSeason, this._seasonDate());   // står avstängd i förrådet: visas ändå
      if (!st || !e.device_id || e.hidden || e.entity_category || (st.state === "unavailable" && !winterMower && !(keep && keep.has(e.entity_id)))) continue;
      const dv = dev(e), cat = entCat(e.entity_id, st, dv);
      if (!cat) { if (e.entity_id.startsWith("sensor.") && st.attributes.device_class === "humidity") moisture[e.device_id] ||= e.entity_id; continue; }
      if (cat === "camera") hasCamera.add(e.device_id);
      if (cat === "motion" || cat === "brand" || cat === "leak") hasSensor.add(e.device_id);
      alla.push({ e, st, dv, cat });
    }
    {   // fn/dolda.js: en dold symbol gäller hela enheten i sin kategori (annars kan en syskonentitet ta dess plats)
      const dd = new Set();
      for (const n of Object.keys(this._hiddenOnes || {})) {
        if (!n.startsWith("ent:")) continue;
        const e = h.entities[n.slice(4)], st = e && h.states[e.entity_id];
        if (e && e.device_id) dd.add(e.device_id + "|" + ((st && entCat(e.entity_id, st, dev(e))) || "*"));
      }
      if (dd.size) for (let i = alla.length - 1; i >= 0; i--) { const x = alla[i]; if (dd.has(x.e.device_id + "|" + x.cat) || dd.has(x.e.device_id + "|*")) alla.splice(i, 1); }
    }
    const click = new Set(Object.values(d.clickable || {}));
    const prio = (x) => (click.has(x.e.entity_id) ? 0 : 20) + (x.e.platform === "music_assistant" ? 10 : 0) + (/_(main|clear)$/.test(x.e.entity_id) ? 0 : 2) + (/_(rorelse|occupancy|motion)$/.test(x.e.entity_id) ? 0 : 1);
    const bestOf = {};
    for (const x of alla) {
      if (x.cat === "motion" && hasCamera.has(x.e.device_id)) continue;
      if (x.cat === "temp" && hasSensor.has(x.e.device_id)) continue;
      const dn = x.dv && (x.dv.name_by_user || x.dv.name);
      const keyName = x.cat === "tv" || x.cat === "speaker" ? "m|" + String(dn || x.e.entity_id).trim().toLowerCase() : x.cat + "|" + x.e.device_id;
      if (!bestOf[keyName] || prio(x) < prio(bestOf[keyName])) bestOf[keyName] = x;
    }
    return Object.values(bestOf).filter((x) => !this._isHidden("ent", x.e.entity_id)).map((x) => {   // fn/dolda.js
      const dn = x.dv && (x.dv.name_by_user || x.dv.name), fn = String(x.st.attributes.friendly_name || x.e.entity_id);
      const nameLabel = (["tv", "speaker", "camera", "button", "robot", "read"].includes(x.cat) && dn ? dn : fn.replace(/\s+(action|contact|occupancy|temperature|smoke|höguppläst videoström)$/i, "")).trim();
      const out = { id: x.e.entity_id, cat: x.cat, nameLabel, area: x.e.area_id || (x.dv && x.dv.area_id) || null };
      if (x.cat === "temp" && moisture[x.e.device_id]) out.moisture = moisture[x.e.device_id];
      if (x.cat === "motion") out.cone = SP.coneFor(x.e.entity_id, x.st.attributes.device_class, x.dv && x.dv.model);
      return out;
    }).sort((a, b) => a.cat.localeCompare(b.cat) || a.nameLabel.localeCompare(b.nameLabel, "sv"));
  }

  _entAnchor() {   // entitet -> mitten av föremålet den sitter på
    const out = {}, d = this._data, nameLabel = {};
    for (const [obj, ent] of Object.entries(d.clickable || {})) if (!nameLabel[ent]) nameLabel[ent] = obj;
    Object.assign(nameLabel, ENT_ANCHOR);
    for (const [ent, obj] of Object.entries(this._entConn || {})) if (this._isItems(obj)) nameLabel[ent] = obj;   // knutna av admin går före
    this._scen.updateMatrixWorld(true);
    const usr = {};
    for (const [ent, obj] of Object.entries(nameLabel)) {
      const box = this._itemsBox(obj);
      if (!box) continue;
      const c = box.getCenter(new THREE.Vector3()), n = usr[obj] = (usr[obj] || 0) + 1;
      c.y += (n - 1) * 0.5;   // flera entiteter på samma föremål (låset + magnetsensorn på ytterdörren): staplas
      c.obj = obj; out[ent] = c;
    }
    return out;
  }

  async _entBuild() {
    const h = this._hass, d = this._data;
    if (!h || !this._scen || !d.zigbee || this._entBuilding) return;
    this._entBuilding = true; this._entRef2 = h.entities;
    let pos = {};
    do {   // inte mitt i ett drag: då skulle det gamla läget ritas och sparas
      while (this._scen && this._dragOngoing()) await new Promise((r) => setTimeout(r, 200));
      try { const r = await this._readOut(ENT_POS); pos = r || {}; } catch (e) { this._error("enheternas platser", e); }
      await this._entConnRead(); await this._nameRead();
    } while (this._scen && this._dragOngoing());
    this._entBuilding = false;
    if (!this._scen) return;
    this._entPos = pos;
    if (this._entGroup) {   // byggs om (t.ex. nya entiteter i HA): gamla texturer/material bort
      this._scen.remove(this._entGroup);
      for (const part of this._entMesh.values()) { part.userData.sp.material.map.dispose(); part.userData.sp.material.dispose(); SP.clearCone(part.userData.coneG); SP.clearCone(part.userData.frame); }
    }
    const itemList = this._entSubset(new Set(this._entMesh ? this._entMesh.keys() : [])), Z = d.zigbee, auto = this._zbAuto(itemList.map((x) => ({ id: x.id, area: x.area })));
    const anchor = this._entAnchor(), g0 = (d.mark && d.mark.level) || 0, outdoor = new Set(Z.outdoor || []), res = this._zbResources();
    const group = new THREE.Group(); group.name = "deviceList";
    this._entMesh = new Map();
    let rad = 0;
    for (const x of itemList) {
      const a = anchor[x.id];
      let std, y, floor, place;
      if (a) { std = [a.x, a.z]; y = a.y; floor = a.y; place = "items"; }
      else if (auto[x.id]) { std = this._zbToM(auto[x.id]); floor = outdoor.has(x.area) ? g0 : this._roomY(x.area); y = floor + ENT_HEIGHT[x.cat]; place = "region"; }
      else { std = [1 + rad * 0.65, 12.2]; rad++; floor = g0; y = g0 + ENT_HEIGHT[x.cat]; place = "rad"; }
      const linked = !!(a && this._entConn && this._entConn[x.id] === a.obj);
      if (linked) place = "linked";
      const pl = linked ? null : readPos(pos[x.id]), saved = !!pl, stdMode = (SP.STD[x.cat] || {}).modeKey || "own";
      // magnetkontakt med en öppning i hus.json: standardläget är karmens övre hörn på den öppningen (inte rummets zon)
      let stdP = null;
      if (!a && x.cat === "opening") {
        const o = (d.openings || []).find((q) => q.ent === x.id), b = o && o.object[0] && this._itemsBox(o.object[0]);
        if (b) { const s = SP.openingNear(this, b.getCenter(new THREE.Vector3()).x, b.getCenter(new THREE.Vector3()).z, 0.01, o.object[0]); if (s) { std = [s.x, s.z]; y = s.y; place = "opening"; stdP = { modeKey: "opening", turnedOn: o.object[0], h: s.y }; } }
      }
      // #26 steg 2: läget (fn/placering.js v2). Föremålets mitt (knuten/ankare) utan eget läge har inget – den följer föremålet.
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
      if (base) this._entPutAt(part, false); else this._entLine(part);   // standardläget på öppningen fästs direkt
      part.visible = this._entChoice.has(x.cat);
      group.add(part); this._entMesh.set(x.id, part);
    }
    this._entGroup = group; this._scen.add(group); this._entBuilt = true;
    this._entDrawSymbols();
  }

  _entDrawSymbols() {   // ritar om symboler vars tillstånd ändrats; returnerar om något ändrades
    let modified = false;
    for (const part of (this._entMesh || new Map()).values()) {
      const u = part.userData, fu = u.moisture && this._stat(u.moisture);
      const t = entCondition(u.cat, this._stat(u.id), { winter: outsideOfMowSeason(this._config.mowSeason, this._seasonDate()), moisture: fu && fu.state }), k = `${t.active}|${t.error}|${t.idle}|${t.text}|${t.alarm}|${t.desc}`;
      u.t = t;
      if (k === u.keyName) continue;
      u.keyName = k; entDraw(u.c.getContext("2d"), u.cat, t); u.tex.needsUpdate = true; modified = true;
      this._entConeShown(part); this._entFrame(part);
    }
    const puls = this._config.animera !== false && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    this._entPuls = puls && !!(this._entGroup && this._entGroup.visible) && [...(this._entMesh || new Map()).values()].some((d) => d.visible && d.userData.t && d.userData.t.alarm);   // kortets _ram fortsätter rita medan något larmar
    return modified;
  }

  _entHass() {
    if (!this._fnShow || !this._entChoice || !this._entChoice.size || !this._scen) return;   // funktionen "Enheter på kartan" av = inget arbete
    const h = this._hass;
    if (!this._entBuilt || (h.entities && this._entRef2 && h.entities !== this._entRef2)) {
      if ([...this._entChoice].some((k) => k !== "lamps") && !this._entBuilding) this._entBuild().then(() => this._entShow(null));
      else if (this._entChoice.has("lamps")) this._entListDraw(false);
      return;
    }
    // nya enheter, och sådana som var otillgängliga (unavailable) när kartan byggdes men svarar igen, läggs till av sig själva (koll var 15:e s)
    const now = Date.now();
    if (now - (this._entCheckT || 0) > 15000 && !this._entBuilding) {
      this._entCheckT = now;
      if (this._entSubset(new Set(this._entMesh.keys())).some((x) => !this._entMesh.has(x.id))) { this._entBuild().then(() => this._entShow(null)); return; }
    }
    const modified = this._entDrawSymbols();
    this._entListDraw(false);
    if (modified) { if (this._entSelected) this._showEnt(this._entSelected); this._drawNow(); }
  }

  _entListDraw(force) {   // samma enheter som på kartan, som knappar (tangentbord och skärmläsare når dem här)
    const det = this.shadowRoot.querySelector(".entlista");
    const rows = [];
    if (this._entOnCat("lamps") && this._lampM) for (const ent of this._lampM.keys()) {
      if (this._isHidden("lamp", ent)) continue;
      const { spot: sp, base } = this._lampM.get(ent), turnedOn = this._on(sp ? sp.ent : base || ent);   // en av flera spotar: tänd/släckt från entiteten
      rows.push({ id: ent, nameLabel: this._name(ent), cat: "Lampa", desc: turnedOn ? "tänd" : "släckt", active: turnedOn });
    }
    if (this._entOnCat("lamps") && this._lampM) for (const ent of new Set(this._lampFm.map(([e]) => e))) if (!this._lampM.has(ent)) rows.push({ id: ent, nameLabel: this._name(ent), cat: "Lampa", desc: this._on(ent) ? "tänd" : "släckt", active: this._on(ent) });   // LM-4
    for (const part of (this._entMesh || new Map()).values()) {
      const u = part.userData;
      if (!part.visible || !this._entChoice.has(u.cat)) continue;
      rows.push({ id: u.id, nameLabel: u.nameLabel, cat: ENT_CAT_NAME[u.cat], desc: (u.t && u.t.desc) || "", active: !!(u.t && u.t.active), zoneArea: u.items ? "på " + itemsName(u.items) : (u.starI = this._starI(part.position.x, part.position.z, u.area)) ? "i " + u.starI : u.area && this._hass.areas && this._hass.areas[u.area] ? this._hass.areas[u.area].name : "" });
    }
    det.hidden = !rows.length;
    const sig = rows.map((r) => r.id + r.desc + r.active + r.zoneArea).join("|");
    if (!force && sig === this._entListSig) return;
    this._entListSig = sig;
    det.querySelector("summary").textContent = `Lista över det som visas på kartan (${rows.length})`;
    const current = this.shadowRoot.activeElement, currentId = current && current.dataset ? current.dataset.e : null;
    det.querySelector("ul").innerHTML = rows.map((r) => `<li><button type="button" class="${r.active ? "aktiv" : ""}" data-e="${esc(r.id)}">${esc(r.nameLabel)}<span class="kat">${esc([r.cat, r.zoneArea, r.desc].filter(Boolean).join(" · "))}</span></button></li>`).join("");
    if (currentId) { const b = det.querySelector(`button[data-e="${CSS_escape(currentId)}"]`); if (b) b.focus(); }
  }

  _entScale() {
    if (!this._entGroup || !this._entGroup.visible) return;
    if (this._entConeLast !== this._entSelected) { this._entConeLast = this._entSelected; for (const d of this._entMesh.values()) this._entConeShown(d); }   // vald sensor: konen syns
    const narrow = this._frame_el.clientWidth < 600, h = this._frame_el.clientHeight || 1, k = h / (2 * Math.tan((this._cam.fov * Math.PI) / 360));
    const px = narrow ? 30 : 36;
    for (const part of this._entMesh.values()) {
      if (!part.visible) continue;
      const perM = k / (this._cam.position.distanceTo(part.position) || 1), u = part.userData;
      const puls = this._entPuls && u.t && u.t.alarm ? 1 + 0.22 * Math.abs(Math.sin(performance.now() / 260)) : 1;   // larm pulserar (inte vid reducerad rörelse)
      u.sp.scale.setScalar(px * (u.id === this._entSelected ? 1.3 : 1) * puls / perM);
      u.radius = Math.max(22, px / 2);
    }
  }

  _pickUpEnt(e) {   // närmaste synliga symbol inom träffytan (minst 44 × 44 punkter)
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
    const u = part.userData, current = this.shadowRoot.activeElement, currentKey = current && this._panel.contains(current) && current.dataset ? current.dataset.key : null;
    this._selected = null; this._plantSelected = null; this._zbSelected = null; this._lampSelected = null; this._entSelected = id;
    this._entConeLast = id; for (const d of this._entMesh.values()) this._entConeShown(d);   // den valda rörelsesensorns kon syns
    this._floorColor(); this._updateChips();
    const rad = (k, v) => (v ? `<dt>${k}</dt><dd>${esc(v)}</dd>` : "");
    const area = u.area && this._hass.areas && this._hass.areas[u.area] ? this._hass.areas[u.area].name : "utan område";
    const place = { saved: "Utsatt av dig", linked: "Knuten till föremålet", items: "Vid föremålet i modellen", opening: "Vid dörren/fönstret i modellen", region: "Automatisk (i området) – inte utplacerad", rad: "Ej utsatt – står på rad framför huset" }[u.place]
      + (u.missing ? " (det knutna föremålet finns inte längre i modellen)" : "");
    const pt = u.pl ? SP.sensorPlaceText(u.pl, itemsName) : "", st = this._stat(u.id);
    const latest = SP.SENSOR.has(u.cat) && st && st.last_changed ? new Date(st.last_changed).toLocaleString(globalThis.sgLoc || "sv-SE", { dateStyle: "short", timeStyle: "short" }) : "";
    const cone = u.cone && u.p ? `ca ${u.cone.angle}°, ${u.cone.range} m (antaget) · ${SP.aimDirText(u.p.aimDir)}` : "";
    this._highlight("selected", u.items);
    let conn = "";
    if (this._entMove) {
      const opt = this._itemsNear(part.position).map(([n, d]) => `<option value="${esc(n)}"${n === u.items && u.place === "linked" ? " selected" : ""}>${esc(itemsName(this._plotItem(n) || n))} (${d.toFixed(1).replace(".", ",")} m)</option>`).join("");
      conn = `<div class="kopp"><label for="ekopp">Sitter på:</label><select id="ekopp" data-act="ekopp" data-key="ek"><option value="">Inget föremål</option>${opt}</select>
        <button type="button" class="alla" data-act="evalj" data-key="not">Välj föremål i 3D</button>${u.place === "linked" ? `<button type="button" class="alla" data-act="elossa" data-key="el">Lossa från ${esc(itemsName(this._plotItem(u.items) || u.items))}</button>` : ""}</div>`;
    }
    this._panel.setAttribute("aria-label", u.nameLabel);
    this._panel.innerHTML = `${phHtml(esc(u.nameLabel))}
      ${this._entMove && u.place !== "linked" ? `${this._finHtml("ent", id, "Flytta symbolen", 'data-act="eflytt"', txt || "Dra symbolen till rätt plats, eller använd pilarna och måtten.")}
      ${u.p ? this._entModeHtml(u) : ""}
      ${u.place === "saved" ? `<button type="button" class="alla" data-act="ereset" data-key="er">Återställ automatiskt läge</button>` : ""}
      ${this._entNotExposed().length ? `<button type="button" class="alla" data-act="enasta" data-key="en">Nästa att placera (${this._entNotExposed().length} kvar)</button>` : ""}` : ""}
      ${conn}
      <div class="vx"><dl>${rad("Typ", ENT_CAT_NAME[u.cat])}${rad("Tillstånd", u.t && u.t.desc)}${rad("Roboten", u.t && u.t.detail)}${rad("Sitter på", u.items ? itemsName(u.items) : "")}${rad("Står i", u.items ? "" : this._starI(part.position.x, part.position.z, u.area))}${rad("Område", area)}${rad("Plats", place)}${rad("Sitter", pt)}${rad("Täckning", cone)}${rad("Senast ändrad", latest)}</dl></div>
      <button type="button" class="alla" data-act="info" data-e="${esc(u.id)}" data-key="ei">Mer information</button>
      ${this._hideButton("ent", u.id, u.nameLabel)}`;
    this._panel.hidden = false;
    const f = currentKey && this._panel.querySelector(`[data-key="${CSS_escape(currentKey)}"]`);
    (f || this._panel.querySelector(".x")).focus({ preventScroll: true });
    this._drawNow();
  }

  _entMoveMode(turnedOn) {
    if (turnedOn && (!this._scen || !this._hass)) return;
    if (turnedOn && this._mode) this._mode.opens("placera-symboler");   // U6a: ett verktyg i taget
    this._entMove = !!turnedOn;
    if (!turnedOn && this._entChoosing) { this._entChoosing = null; this._message(""); }   // "Välj föremål i 3D" avbryts när flyttläget stängs
    const fb = this.shadowRoot.querySelector(".lagerflytt");
    fb.setAttribute("aria-pressed", String(this._entMove)); fb.textContent = this._entMove ? "Klar med symbolerna" : "Flytta symbolerna";
    this._canvas.style.cursor = "";
    if (turnedOn) {
      if (!this._moveAll) {   // NAV-N4d: i "Allt" står de andra sorterna kvar
        if (this._plantMove) this._plantMoveMode(false);
        if (this._zbMove) this._zbMoveMode(false);
        if (this._lampMove) this._lampMoveMode(false);
      }
      const not = this._entNotExposed().length, se = [...(this._entMesh || new Map()).values()].filter((d) => d.visible && d.userData.pl && d.userData.pl.missing).length;
      this._message(`Tryck på en symbol och dra den, eller använd pilarna i panelen.${not ? ` ${not} inte utplacerade.` : ""}${se ? ` Behöver ses över: ${se}.` : ""}`); clearTimeout(this._entWithT); this._entWithT = setTimeout(() => this._message(""), not || se ? 6000 : 3500);
    }
    if (this._entSelected) { if (turnedOn) this._showEnt(this._entSelected); else this._closePanel(false); }
    else if (turnedOn && !this._moveAll) this._entChoiceList();
    else if (!turnedOn && this._panel.querySelector(".entval")) this._closePanel(false);
  }

  // FB14-8: utan lista hände "ingenting" när sorten valdes – visa vad som går att flytta, tryck på ett namn eller på symbolen
  _entChoiceList() {
    const alla = [...(this._entMesh || new Map()).entries()].filter(([, d]) => d.visible).sort((a, b) => String(a[1].userData.nameLabel).localeCompare(String(b[1].userData.nameLabel), "sv"));
    this._panel.setAttribute("aria-label", "Välj vad du vill flytta");
    this._panel.innerHTML = `${phHtml("Välj vad du vill flytta")}<div class="entval"><p>${alla.length ? "Tryck på ett namn, eller på symbolen i bilden." : "Inga symboler visas. Slå på enheter under Lager."}</p>${alla.map(([id, d]) =>
      `<button type="button" class="alla" data-sym="${esc(id)}">${esc(d.userData.nameLabel)}</button>`).join("")}</div>`;
    for (const b of this._panel.querySelectorAll("button[data-sym]")) b.addEventListener("click", () => this._showEnt(b.dataset.sym));
    this._panel.hidden = false;
  }

  _entStep(direction) {
    const id = this._entSelected, part = this._entMesh && this._entMesh.get(id);
    if (!part) return;
    if (part.userData.place === "linked") return this._redSaid(`Symbolen följer ${itemsName(part.userData.items)}. Lossa den först för att flytta den fritt.`);
    this._undoStep("ent", id);
    part.position.addScaledVector(this._finAimDir(direction), this._finStep()); this._finShow("ent", id); this._drawNow();
    this._saverLater("ent", id, () => this._entSave(id));
  }

  async _entWrite(others) {   // läser om före skrivning (en annan skärm kan ha ändrat)
    this._entPos = await this._others(ENT_POS, (pos) => { others(pos); });
  }

  async _entSave(id, snap = this._snapNow()) {
    const part = this._entMesh && this._entMesh.get(id);
    if (!part || !this._hass) return false;
    if (part.userData.place === "linked") {   // läget följer föremålet
      const m = this._entAnchor()[id]; if (m) part.position.set(m.x, part.userData.y, m.z);
      return this._showEnt(id, `Symbolen följer ${itemsName(part.userData.items)}. Lossa den först för att flytta den fritt.`);
    }
    const u = part.userData;
    part.position.y = u.y;
    if (!u.p) u.p = { modeKey: u.items ? "own" : (SP.STD[u.cat] || {}).modeKey || "own", h: u.items ? u.y : undefined };   // föremålets mitt → eget läge
    const r = this._entPutAt(part, snap), v = writePos({ x: part.position.x, z: part.position.z, ...u.p });   // fäster mot vägg/öppning/läckpunkt
    this._drawNow();
    let txt;
    try { await this._entWrite((pos) => { pos[id] = v; }); u.place = "saved"; txt = `Sparat. ${SP.sensorPlaceText(r, itemsName)}.${r.error ? " " + r.error : ""}`; }
    catch (e) { txt = "Kunde inte spara. Försök igen."; }
    if (snap && u.place === "saved") txt += await this._entDoor(id, part);
    if (this._entSelected === id) { this._showEnt(id); showStatus(this._panel, txt); } else { this._message(txt); setTimeout(() => this._message(""), 2500); }
    return txt.startsWith("Sparat");
  }

  _entToStd(part) {   // symbolen till det automatiska läget (bara i bilden; lagringen ändras av den som anropar)
    const u = part.userData;
    part.position.x = u.std[0]; part.position.z = u.std[1]; u.place = u.place0;
    if (u.items && u.place0 === "items") { u.p = null; const m = this._entAnchor()[u.id]; if (m) { u.y = m.y; part.position.set(m.x, m.y, m.z); } this._entLine(part); this._entConeShown(part); }
    else { u.p = u.stdP ? { ...u.stdP } : { modeKey: (SP.STD[u.cat] || {}).modeKey || "own" }; this._entPutAt(part, false); }
  }

  async _entReset() {
    const id = this._entSelected, part = this._entMesh && this._entMesh.get(id);
    if (!part) return;
    let txt;
    const before = this._undoPos("ent", id); this._saverForget([id]);
    try {
      await this._entWrite((pos) => { delete pos[id]; });
      this._entToStd(part); this._undoNote("ent", id, before, "Återställde"); this._redStd("ent", id);
      txt = "Tillbaka på det automatiska läget.";
    } catch (e) { txt = "Kunde inte spara. Försök igen."; }
    this._showEnt(id, txt); this._panel.querySelector(".x").focus({ preventScroll: true });
    this._drawNow();
  }
}
// ---------- #26 steg 2: läge, kon och öppning (fn/sensorplats.js) ----------
Object.assign(Devices3d.prototype, {
  _entPutAt(part, snap) {   // räknar läget (fäster vid snapp) och flyttar symbolen dit
    const u = part.userData, r = SP.putAt(this, u.cat, u.p, part.position.x, part.position.z, snap, ENT_HEIGHT[u.cat] || 1);
    part.position.set(r.x, r.y, r.z);
    u.p = { modeKey: r.modeKey, h: r.h, turnedOn: r.turnedOn, aimDir: r.aimDir }; u.y = r.y; u.floor = u.items && r.modeKey === "own" && !SP.SENSOR.has(u.cat) ? r.y : r.floor; u.pl = r;
    if (u.cone0 !== `${r.x}|${r.z}|${r.y}|${r.aimDir}`) { SP.clearCone(u.coneG); u.coneG = null; }
    SP.clearCone(u.frame); u.frame = null;
    this._entLine(part); this._entConeShown(part); this._entFrame(part);
    return r;
  },
  _entLine(part) {   // streck ner till golvet när symbolen sitter högt (syns var den står)
    const u = part.userData, h = u.y - (Number.isFinite(u.floor) ? u.floor : u.y);
    u.line.visible = h > 0.5; u.line.scale.y = Math.max(h, 0.01);
  },
  _entConeShown(part) {   // täckningskonen: när sensorn är vald eller ser rörelse (tänd)
    const u = part.userData;
    if (!u.coneG && !(u.cat === "motion" && u.p)) return;
    const shown = u.cat === "motion" && !!u.p && (u.id === this._entSelected || !!(u.t && u.t.active));
    if (shown && !u.coneG) {
      const k = u.cone || { angle: 110, range: 7 };   // u.kon = täckningen per modell (fn/sensorplats.js konFor)
      const g = SP.buildCone(this, part.position.x, u.y, part.position.z, u.floor, u.p.aimDir || 0, k.angle, k.range);
      g.position.set(-part.position.x, -part.position.y, -part.position.z); part.add(g); u.coneG = g; u.cone0 = `${part.position.x}|${part.position.z}|${u.y}|${u.p.aimDir}`;
    }
    if (u.coneG) { u.coneG.visible = shown; if (shown) SP.coneTurnOn(u.coneG, !!(u.t && u.t.active)); }
  },
  _entFrame(part) {   // magnetkontakt på en öppning som inte svänger i modellen: gul ram när den är öppen
    const u = part.userData;
    if (u.cat !== "opening" || !u.p || u.p.modeKey !== "opening" || !u.p.turnedOn) return;
    const swinging = (this._data.openings || []).some((o) => o.ent === u.id && o.object.includes(u.p.turnedOn));
    const shown = !swinging && !!(u.t && u.t.active);
    if (shown && !u.frame) { u.frame = SP.buildOpenFrame(this, u.p.turnedOn); if (u.frame) { u.frame.position.sub(part.position); part.add(u.frame); } }
    if (u.frame) u.frame.visible = shown;
  },
  _entModeHtml(u) {   // UX-punkt 2: läget visas bara på den markerade symbolen
    modeStyle(this.shadowRoot);
    const p = u.p, over = Math.round((u.y - u.floor) * 100), height = p.modeKey === "wall" || p.modeKey === "own";
    const hj = { opening: "Dra sensorn till dörren eller fönstret – den fäster i karmens övre hörn, och öppningen markeras när den är öppen.",
      motion: "Dra den mot en vägg eller in i ett hörn – den fäster där och tittar ut i rummet. Vrid med knapparna, tangenten R eller Skift + vänster/höger pil. Konen visar ungefär vad den ser.",
      leak: "Står på golvet. Nära diskmaskin, diskbänk, tvättmaskin eller beredare ställs den intill.",
      brand: "Sitter i taket.", temp: "På väggen 1,5 m, eller Automatiskt för att ställa den på en byrå eller hylla." }[u.cat] || "Automatiskt: ställs på det som finns under (bänk, hylla, golv).";
    return `<details class="lage"${u.pl && u.pl.missing ? " open" : ""}><summary>Läge: ${esc(SP.MODES_ENT[p.modeKey] || "")}</summary>
      <div class="lagen" role="group" aria-label="Var den sitter">${SP.modesFor(u.cat).map((k) => `<button type="button" data-act="elage" data-l="${k}" data-key="el${k}" aria-pressed="${p.modeKey === k}">${SP.MODES_ENT[k]}</button>`).join("")}</div>
      ${height ? `<div class="lhojd"><label>Höjd över golvet (cm)<input type="number" inputmode="numeric" min="0" max="600" step="5" value="${over}" data-ehojd data-key="eh2"></label>
        <button type="button" data-act="ehojd" data-key="eh3">Sätt höjd</button></div>` : ""}
      <p class="hj">${esc(hj)}</p></details>`;
  },
  async _entSaveMode(id, txt) {
    const part = this._entMesh && this._entMesh.get(id); if (!part || !part.userData.p) return false;
    let ok = true;
    const v = writePos({ x: part.position.x, z: part.position.z, ...part.userData.p });
    try { await this._entWrite((pos) => { pos[id] = v; }); part.userData.place = "saved"; }
    catch (e) { ok = false; txt = "Kunde inte spara. Försök igen."; }
    if (ok) txt += await this._entDoor(id, part);
    if (this._entSelected === id) this._showEnt(id, txt);
    return ok;
  },
  _entDoor(id, part) {   // AX-1b
    const u = part.userData;
    return u.cat !== "opening" || u.p.modeKey === "opening" ? "" : doorAuto(this, id, SP.onInnerWall(this, part.position.x, part.position.z, u.floor + 0.5));
  },
  _entAssignMode(modeKey) {
    const id = this._entSelected, part = this._entMesh && this._entMesh.get(id), u = part && part.userData;
    if (!u || !u.p || !SP.modesFor(u.cat).includes(modeKey)) return;
    this._undoStep("ent", id, "Ändrade läget för");
    u.p = { ...u.p, modeKey, h: modeKey === "own" ? u.y : undefined, turnedOn: modeKey === u.p.modeKey ? u.p.turnedOn : null };
    const r = this._entPutAt(part, true); this._drawNow();
    this._entSaveMode(id, `${SP.sensorPlaceText(r, itemsName)}.${r.error ? " " + r.error : ""}`).then(() => { const b = this._panel.querySelector(`[data-act="elage"][data-l="${CSS_escape(r.modeKey)}"]`); if (b) b.focus({ preventScroll: true }); });
  },
  _entAssignHeight() {
    const id = this._entSelected, part = this._entMesh && this._entMesh.get(id), u = part && part.userData, inp = this._panel.querySelector("[data-ehojd]");
    if (!u || !u.p || !inp) return;
    const v = Number(String(inp.value).replace(",", "."));
    if (heightError(this._panel, v)) return;
    this._undoStep("ent", id, "Ändrade höjden på");
    u.p = { ...u.p, modeKey: u.p.modeKey === "wall" ? "wall" : "own", h: u.floor + v / 100 };
    const r = this._entPutAt(part, false); this._drawNow();
    this._entSaveMode(id, `${SP.sensorPlaceText(r, itemsName)}.`);
  },
  _entCanTurn() { const part = this._entMesh && this._entMesh.get(this._entSelected); return !!(part && part.userData.p && SP.AIMABLE.has(part.userData.cat)); },
  _entTurn(degrees) {
    const id = this._entSelected, part = this._entMesh && this._entMesh.get(id), u = part && part.userData;
    if (!u || !u.p || !SP.AIMABLE.has(u.cat)) return;
    this._undoStep("ent", id, "Vred");
    u.p.aimDir = (((u.p.aimDir || 0) + degrees) % 360 + 360) % 360;
    SP.clearCone(u.coneG); u.coneG = null; this._entConeShown(part); this._drawNow();
    const s = this._panel.querySelector(".sam"); if (s) s.textContent = `Vriden: ${SP.aimDirText(u.p.aimDir)}.`;
    this._saverLater("entvrid", id, () => this._entSaveMode(id, `Sparat: ${SP.aimDirText(u.p.aimDir)}.`), 700);
  },
  _entNotExposed() {   // "Inte utplacerade" (synliga sensorer i områdets zon eller på raden), per område och namn – gås igenom i tur och ordning
    const isIt = this._hass && this._hass.areas, n = (u) => (u.area && isIt && isIt[u.area] ? isIt[u.area].name : "~");
    return [...(this._entMesh || new Map()).values()].filter((d) => d.visible && SP.SENSOR.has(d.userData.cat) && (d.userData.place === "region" || d.userData.place === "rad"))
      .map((d) => d.userData).sort((a, b) => n(a).localeCompare(n(b), "sv") || a.nameLabel.localeCompare(b.nameLabel, "sv"));
  },
  _entNext() {
    const l = this._entNotExposed(); if (!l.length) return;
    const i = l.findIndex((u) => u.id === this._entSelected), u = l[(i + 1) % l.length], part = this._entMesh.get(u.id);
    this._flyTo(part.position.x, part.position.z, 7);
    this._showEnt(u.id, `${u.nameLabel}: dra den dit den sitter. ${l.length} kvar att placera.`);
  },
});
export { Devices3d as Methods };   // kortet lägger metoderna på sin klass
