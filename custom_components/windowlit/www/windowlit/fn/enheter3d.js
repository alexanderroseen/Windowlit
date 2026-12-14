import { phHtml } from "./ikoner.js";   // PR3-14: panelrubriken med ✕ (gemensam)
// Enhetssymbolerna i 3D (Visa:-lagren): kategorier, symboler, urval, bygg, lista, flytta, spara (sg_enheter_pos).
// GENOMGANG #16: flyttat ordagrant ur sg-hus-3d.js. Metoderna läggs på kortets klass (SgHus3d) med oförändrade namn,
// så this är kortet och anropen utifrån (Ångra flytt _angra*, fn/-modulerna, panelerna) fungerar som förut.
// Laddas statiskt av kortet; publicera_3dkort.py sätter ?v= på importen. Ladda aldrig upp filen på annat sätt.
import * as THREE from "../three.module.min.js";
import { lasPos, skrivPos, lageStil } from "./placering.js";
import * as SP from "./sensorplats.js";
import { dorrAuto } from "./dorrtyp.js";   // AX-1b
import { visaStatus } from "./stil.js";   // U4 F4   // #26 steg 2: sensorernas standardlägen, kon, öppningar
import { tecken, sprite, duk } from "../oversikt.js";
let foremalNamn, esc, CSS_escape;   // från kortet, sätts av beroenden() innan kortet skapas
export function beroenden(d) { ({ foremalNamn, esc, CSS_escape } = d); }

// lager med enheter ur HA (filterchips under kortet; flera kan vara på samtidigt). Val per skärm i localStorage, utsatta lägen i
// frontend system data sg_enheter_pos = { entitet: [x, z] } i meter (samma axlar som lamporna och växterna).
const ENT_LS = "sg_hus_lager";
const ENT_POS = "sg_enheter_pos";
const ENT_KAT = [["lampor", "Lampor"], ["tv", "TV"], ["hogtalare", "Högtalare"], ["las", "Lås och portar"], ["kamera", "Kameror"], ["rorelse", "Rörelse"],
  ["oppning", "Dörrar och fönster"], ["lack", "Läckage"], ["temp", "Temperatur"], ["knapp", "Knappar och dimrar"], ["brand", "Brandvarnare"], ["robot", "Robotar"], ["klimat", "Klimat"]];
const ENT_KATNAMN = Object.fromEntries(ENT_KAT);
export const ENT_HOJD = { tv: 1.2, hogtalare: 1.0, las: 1.1, kamera: 2.4, rorelse: 2.1, oppning: 1.2, lack: 0.1, temp: 1.5, knapp: 1.2, brand: 2.4, robot: 0.15, klimat: 0.8 };
const ENT_ANKARE = { "binary_sensor.magnetsensor_ytterdorr_contact": "ytterdorr" };   // föremål i modellen som entiteten sitter på (utöver hus.json -> klickbara)
function entKat(id, st, dev) {   // vilken kategori en entitet hör till, eller null (diagnostik, grupper, brytare m.m. visas inte)
  const dom = id.split(".")[0], dc = st.attributes.device_class || "";
  if (dom === "media_player") {
    const mod = String((dev && dev.model) || "");
    if (/cast group|dashboard display/i.test(mod)) return null;   // högtalargrupper och väggplattans skärm
    return dc === "tv" || /\btv\b|chromecast|apple tv|shield/i.test(mod) ? "tv" : "hogtalare";
  }
  if (dom === "lock" || dom === "cover") return "las";
  if (dom === "camera") return /_map/.test(id) ? null : "kamera";
  if (dom === "binary_sensor") return ["motion", "occupancy", "presence"].includes(dc) ? "rorelse" : ["door", "window", "opening", "garage_door"].includes(dc) ? "oppning" : dc === "smoke" ? "brand" : dc === "moisture" ? "lack" : null;
  if (dom === "sensor") return dc === "temperature" ? "temp" : null;
  if (dom === "event") return /_action$/.test(id) ? "knapp" : null;
  if (dom === "vacuum" || dom === "lawn_mower") return "robot";
  if (dom === "climate" || dom === "fan") return "klimat";
  return null;
}
// Gräsklipparens säsong (ägaren 2026-12-05): utanför klippsäsongen står klipparen i vinterförvaring – visas lugnt ("i vinterförvaring",
// snöflinga) i stället för gul felring, eftersom avstängd klippare ofta rapporterar fel/svarar inte. Klipper den ändå visas det som vanligt.
// Konfig `klippsasong: [första, sista månad]`, standard april–oktober.
export function utanforKlippsasong(sasong, nu = new Date()) {
  const [a, b] = Array.isArray(sasong) && sasong.length === 2 ? sasong : [4, 10], m = nu.getMonth() + 1;
  return a <= b ? m < a || m > b : m < a && m > b;
}
export function entTillstand(kat, st, opt = {}) {   // { aktiv, fel, vila, text (temperaturen på symbolen), beskr (för listan/skärmläsare), detalj }
  const s = st ? st.state : "unavailable", ut = { aktiv: false, fel: s === "unavailable", vila: false, text: "", beskr: s };
  if (kat === "robot" && st && st.entity_id.startsWith("lawn_mower.") && opt.vinter && !["mowing", "returning"].includes(s)) {
    ut.fel = false; ut.vila = true; ut.beskr = "i vinterförvaring";
    if (s === "error" || s === "unavailable") ut.detalj = s === "error" ? "rapporterar fel (normalt när den står avstängd)" : "svarar inte (normalt när den står avstängd)";
    return ut;
  }
  const ord = (m) => m[s] || s;
  if (kat === "tv" || kat === "hogtalare") { ut.aktiv = ["playing", "on", "paused", "buffering"].includes(s); ut.beskr = ord({ playing: "spelar", paused: "pausad", on: "på", off: "av", idle: "vilar", standby: "vänteläge", buffering: "laddar" }); }
  else if (kat === "las" && st && st.entity_id.startsWith("lock.")) { ut.aktiv = s !== "locked"; ut.fel ||= s === "jammed"; ut.beskr = ord({ locked: "låst", unlocked: "olåst", open: "öppen", jammed: "har fastnat", locking: "låser", unlocking: "låser upp" }); }
  else if (kat === "las") { ut.aktiv = s !== "closed"; ut.beskr = ord({ closed: "stängd", open: "öppen", opening: "öppnas", closing: "stängs" }); }
  else if (kat === "kamera") ut.beskr = ord({ idle: "vilar", recording: "spelar in", streaming: "strömmar" });
  else if (kat === "rorelse") { ut.aktiv = s === "on"; ut.beskr = ut.aktiv ? "rörelse nu" : "ingen rörelse"; }
  else if (kat === "oppning") { ut.aktiv = s === "on"; ut.beskr = ut.aktiv ? "öppen" : "stängd"; }
  else if (kat === "brand") { ut.aktiv = s === "on"; ut.larm = ut.aktiv; ut.beskr = ut.aktiv ? "RÖK – larm" : "ingen rök"; }
  else if (kat === "lack") { ut.aktiv = s === "on"; ut.larm = ut.aktiv; ut.beskr = ut.aktiv ? "LÄCKAGE – larm" : "torrt"; }
  else if (kat === "temp") { const v = parseFloat(s); ut.text = Number.isFinite(v) ? v.toFixed(1).replace(".", ",") + "°" : "–"; ut.beskr = Number.isFinite(v) ? ut.text.replace("°", " °C") : s; const f = parseFloat(opt.fukt); if (Number.isFinite(f)) ut.beskr += ` · ${Math.round(f)} % fukt`; }
  else if (kat === "knapp") ut.beskr = st && st.attributes.event_type ? "senast: " + st.attributes.event_type : "inget tryck än";
  else if (kat === "robot") { ut.aktiv = ["cleaning", "mowing", "returning"].includes(s); ut.fel ||= s === "error"; ut.beskr = ord({ docked: "i dockan", cleaning: "städar", mowing: "klipper", returning: "på väg hem", error: "fel", paused: "pausad", idle: "vilar" }); }
  else if (kat === "klimat") { ut.aktiv = s !== "off"; ut.beskr = ord({ heat: "värmer", off: "av", on: "på", cool: "kyler", auto: "auto" }); }
  if (s === "unavailable") ut.beskr = "svarar inte";
  return ut;
}
function entRita(x, kat, t) {   // symbol 128 × 128: mörk skiva + vit ikon, aktiv = ljus skiva + mörk ikon + prick (inte bara färg), fel = gul ring + "!"
  x.clearRect(0, 0, 128, 128);
  const larm = !!t.larm, fg = larm ? "#ffffff" : t.aktiv ? "#14171f" : "#ffffff";   // larm (läckage, rök): röd skiva + vit ikon + "!" (inte bara färg)
  x.beginPath(); x.arc(64, 64, 54, 0, Math.PI * 2); x.fillStyle = larm ? "#c62828" : t.aktiv ? "#ffd27a" : "rgba(20,26,46,0.9)"; x.fill();
  x.lineWidth = t.fel || larm ? 10 : 5; x.strokeStyle = larm ? "#ffffff" : t.fel ? "#ffb020" : t.aktiv ? "#14171f" : "#ffffff"; x.stroke();
  x.strokeStyle = fg; x.fillStyle = fg; x.lineWidth = 7; x.lineCap = "round"; x.lineJoin = "round";
  const rr = (a, b, w, h, r) => { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); };
  const ring = (cx, cy, r, fyll) => { x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); fyll ? x.fill() : x.stroke(); };
  if (kat === "tv") { rr(28, 36, 72, 46, 6); x.stroke(); x.beginPath(); x.moveTo(50, 94); x.lineTo(78, 94); x.stroke(); }
  else if (kat === "hogtalare") { rr(42, 26, 44, 76, 10); x.stroke(); ring(64, 74, 12); ring(64, 44, 5, true); }
  else if (kat === "las") { x.beginPath(); x.arc(64, 52, 15, Math.PI, 0); x.lineTo(79, 62); x.moveTo(49, 62); x.lineTo(49, 52); x.stroke(); rr(40, 60, 48, 38, 6); x.fill(); x.fillStyle = t.aktiv ? "#ffd27a" : "#141a2e"; ring(64, 76, 6, true); }
  else if (kat === "kamera") { rr(26, 46, 54, 36, 6); x.stroke(); x.beginPath(); x.moveTo(82, 58); x.lineTo(100, 46); x.lineTo(100, 82); x.lineTo(82, 70); x.closePath(); x.stroke(); }
  else if (kat === "rorelse") { ring(46, 64, 8, true); for (const r of [20, 34]) { x.beginPath(); x.arc(46, 64, r, -0.85, 0.85); x.stroke(); } }
  else if (kat === "oppning") { rr(44, 26, 40, 76, 3); x.stroke(); ring(74, 66, 5, true); }
  else if (kat === "temp") { x.font = `bold ${t.text.length > 4 ? 34 : 40}px system-ui, sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(t.text, 64, 67); }
  else if (kat === "knapp") { rr(42, 28, 44, 72, 10); x.stroke(); x.beginPath(); x.moveTo(54, 46); x.lineTo(74, 46); x.moveTo(54, 82); x.lineTo(74, 82); x.stroke(); ring(64, 64, 6, true); }
  else if (kat === "brand") { ring(64, 64, 26); ring(64, 64, 8, true); }
  else if (kat === "lack") { x.beginPath(); x.moveTo(64, 26); x.bezierCurveTo(78, 46, 88, 58, 88, 72); x.arc(64, 72, 24, 0, Math.PI); x.bezierCurveTo(40, 58, 50, 46, 64, 26); x.closePath(); x.stroke(); x.beginPath(); x.moveTo(34, 104); x.lineTo(94, 104); x.stroke(); }
  else if (kat === "robot") { ring(64, 64, 30); x.beginPath(); x.arc(64, 64, 17, Math.PI * 1.15, Math.PI * 1.85); x.stroke(); ring(64, 72, 5, true); }
  else if (kat === "klimat") { for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3; x.beginPath(); x.ellipse(64 + Math.cos(a) * 17, 64 + Math.sin(a) * 17, 17, 9, a, 0, Math.PI * 2); x.fill(); } }
  if (t.vila) {   // vinterförvaring: snöflinga uppe till höger (inte bara färg)
    x.beginPath(); x.arc(104, 24, 17, 0, Math.PI * 2); x.fillStyle = "#dbe8ff"; x.fill(); x.lineWidth = 3; x.strokeStyle = "#14171f"; x.stroke();
    x.strokeStyle = "#14171f"; x.lineWidth = 2.6; x.lineCap = "round";
    for (let i = 0; i < 6; i++) {   // sex armar med små grenar
      const v = i * Math.PI / 3 - Math.PI / 2, ax = Math.cos(v), ay = Math.sin(v), px = 104 + ax * 7, py = 24 + ay * 7;
      x.beginPath(); x.moveTo(104, 24); x.lineTo(104 + ax * 12, 24 + ay * 12);
      for (const s of [-1, 1]) { const w = v + s * 0.75; x.moveTo(px, py); x.lineTo(px + Math.cos(w) * 4.5, py + Math.sin(w) * 4.5); }
      x.stroke();
    }
  }
  if (larm) { x.fillStyle = "#ffffff"; x.strokeStyle = "#c62828"; x.lineWidth = 5; x.fillRect(88, 6, 34, 34); x.strokeRect(88, 6, 34, 34); x.fillStyle = "#c62828"; x.font = "bold 30px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("!", 105, 25); return; }
  if (t.aktiv && !t.fel) { x.beginPath(); x.arc(104, 24, 15, 0, Math.PI * 2); x.fillStyle = "#14171f"; x.fill(); x.lineWidth = 4; x.strokeStyle = "#ffffff"; x.stroke(); }
  if (t.fel) { x.fillStyle = "#ffb020"; x.strokeStyle = "#1b1b1b"; x.lineWidth = 5; x.fillRect(88, 6, 34, 34); x.strokeRect(88, 6, 34, 34); x.fillStyle = "#1b1b1b"; x.font = "bold 30px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("!", 105, 25); }
}

class Enheter3d {
  // ---------- enheter ur HA på kartan (chipraden "Visa:"; varje chip tänds och släcks för sig, flera kan vara på samtidigt) ----------
  // Urval: entiteter med enhet i HA, inte dolda/diagnostik/otillgängliga. En symbol per enhet och kategori; mediaspelare en per apparat
  // (Cast, Sonos och Music Assistant visar samma högtalare), kamerans egna rörelsesensorer och rörelsesensorns/brandvarnarens termometer
  // hoppas över. Läge: utsatt (sg_enheter_pos) → föremålet i modellen (hus.json -> klickbara, ENT_ANKARE) → områdets zon (som Zigbee)
  // → rad framför huset. Tryck = more-info; "Flytta symbolerna" (admin) = dra eller pilar.
  _entPaKat(k) { return !!(this._entVal && this._entVal.has(k)); }

  _entChipsBygg() {
    const rad = this.shadowRoot.querySelector(".chips.lager");
    if (this._config.lager === false) { rad.hidden = true; return; }
    try { this._entVal = new Set(JSON.parse(localStorage.getItem(ENT_LS) || "[]").filter((k) => ENT_KATNAMN[k])); } catch (e) { this._entVal = new Set(); }
    for (const [id, namn] of ENT_KAT) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "chip"; b.dataset.k = id; b.setAttribute("aria-pressed", String(this._entVal.has(id)));
      b.innerHTML = `${esc(namn)}<span class="antal"></span>`;
      b.addEventListener("click", () => this._entValj(id));
      rad.appendChild(b);
    }
    const f = document.createElement("button");
    f.type = "button"; f.className = "lagerflytt"; f.hidden = true; f.setAttribute("aria-pressed", "false"); f.textContent = "Flytta symbolerna";
    f.addEventListener("click", () => this._entFlyttLage(!this._entFlytt));
    rad.appendChild(f);
    this.shadowRoot.querySelector(".entlista").addEventListener("click", (e) => { const b = e.target.closest("button[data-e]"); if (b) this._moreInfo(b.dataset.e); });
  }

  _entValj(k) {
    if (this._entVal.has(k)) this._entVal.delete(k); else this._entVal.add(k);
    try { localStorage.setItem(ENT_LS, JSON.stringify([...this._entVal])); } catch (e) {}
    this._entVisa(this._entVal.has(k) ? k : null);
  }

  _entStart() { if (this._entVal && this._entVal.size) this._entVisa(null); }

  async _entVisa(ny) {   // ny = kategorin som just slogs på (för meddelandet)
    if (!this._scen || !this._entVal || !this._fnVisa) return;
    const rad = this.shadowRoot.querySelector(".chips.lager");
    for (const b of rad.querySelectorAll(".chip")) b.setAttribute("aria-pressed", String(this._entVal.has(b.dataset.k)));
    // lampor: ringar på lamporna (samma som Flytta lampor)
    this._lampInit(); if (this._entVal.has("lampor")) this._lampMarkering();
    for (const L of this._lampM.values()) if (L.mark) L.mark.visible = this._lampFlytt || this._entVal.has("lampor");
    const andra = [...this._entVal].some((k) => k !== "lampor");
    if (andra && !this._entByggd && this._hass) await this._entBygg();
    if (!this._scen || !this._fnVisa) return;   // funktionen kan ha stängts av medan lagret byggdes
    if (this._entGrupp) {
      for (const del of this._entMesh.values()) del.visible = this._entVal.has(del.userData.kat);
      this._entGrupp.visible = andra;
    }
    const admin = this.arAdmin();
    rad.querySelector(".lagerflytt").hidden = !(andra && admin);
    if (!andra && this._entFlytt) this._entFlyttLage(false);
    if (this._entVald && !(this._entMesh.get(this._entVald) || {}).visible) this._stangPanel(false);
    this._entAntal(); this._entListaRita(true); this._entRitaSymboler();   // även _entPuls (larmet pulserar bara när det syns)
    if (ny) {
      const n = ny === "lampor" ? this._lampSynligaAntal() : [...(this._entMesh || new Map()).values()].filter((d) => d.userData.kat === ny).length;
      const ejL = ny === "lampor" ? [] : [...(this._entMesh || new Map()).values()].filter((d) => d.userData.kat === ny && d.userData.plats === "rad"), ej = ejL.length;
      this._meddelande(`${ENT_KATNAMN[ny]}: ${n} på kartan.${ej ? ` ${this._ejText(ejL.map((d) => d.userData.omr))}${admin ? ": slå på Flytta symbolerna och dra dem dit de sitter" : ""}.` : " Tryck på en för mer information."}`);
      clearTimeout(this._entMedT); this._entMedT = setTimeout(() => this._meddelande(""), ej ? 6000 : 3000);
    }
    this._ritaNu();
  }

  _entAntal() {
    const n = {};
    for (const del of (this._entMesh || new Map()).values()) n[del.userData.kat] = (n[del.userData.kat] || 0) + 1;
    if (this._lampM) n.lampor = this._lampSynligaAntal();
    for (const b of this.shadowRoot.querySelectorAll(".chips.lager .chip")) {
      const k = b.dataset.k, s = b.querySelector(".antal"), v = this._entByggd || k === "lampor" ? n[k] || 0 : null;
      s.textContent = v === null ? "" : ` (${v})`;
      b.setAttribute("aria-label", `${ENT_KATNAMN[k]}${v === null ? "" : `, ${v} st`}`);
    }
  }

  _entUrval(behall) {   // behall = entiteter som redan visas: de ligger kvar (med "!") om de blir otillgängliga
    const h = this._hass, d = this._data;
    if (!h || !h.entities || !h.states) return [];
    const dev = (e) => (e.device_id && h.devices && h.devices[e.device_id]) || null;
    const harKamera = new Set(), harSensor = new Set(), alla = [], fukt = {};
    for (const e of Object.values(h.entities)) {
      const st = h.states[e.entity_id];
      const vinterKlippare = e.entity_id.startsWith("lawn_mower.") && utanforKlippsasong(this._config.klippsasong, this._arstidDatum());   // står avstängd i förrådet: visas ändå
      if (!st || !e.device_id || e.hidden || e.entity_category || (st.state === "unavailable" && !vinterKlippare && !(behall && behall.has(e.entity_id)))) continue;
      const dv = dev(e), kat = entKat(e.entity_id, st, dv);
      if (!kat) { if (e.entity_id.startsWith("sensor.") && st.attributes.device_class === "humidity") fukt[e.device_id] ||= e.entity_id; continue; }
      if (kat === "kamera") harKamera.add(e.device_id);
      if (kat === "rorelse" || kat === "brand" || kat === "lack") harSensor.add(e.device_id);
      alla.push({ e, st, dv, kat });
    }
    {   // fn/dolda.js: en dold symbol gäller hela enheten i sin kategori (annars kan en syskonentitet ta dess plats)
      const dd = new Set();
      for (const n of Object.keys(this._dolda || {})) {
        if (!n.startsWith("ent:")) continue;
        const e = h.entities[n.slice(4)], st = e && h.states[e.entity_id];
        if (e && e.device_id) dd.add(e.device_id + "|" + ((st && entKat(e.entity_id, st, dev(e))) || "*"));
      }
      if (dd.size) for (let i = alla.length - 1; i >= 0; i--) { const x = alla[i]; if (dd.has(x.e.device_id + "|" + x.kat) || dd.has(x.e.device_id + "|*")) alla.splice(i, 1); }
    }
    const klick = new Set(Object.values(d.klickbara || {}));
    const prio = (x) => (klick.has(x.e.entity_id) ? 0 : 20) + (x.e.platform === "music_assistant" ? 10 : 0) + (/_(main|clear)$/.test(x.e.entity_id) ? 0 : 2) + (/_(rorelse|occupancy|motion)$/.test(x.e.entity_id) ? 0 : 1);
    const bast = {};
    for (const x of alla) {
      if (x.kat === "rorelse" && harKamera.has(x.e.device_id)) continue;
      if (x.kat === "temp" && harSensor.has(x.e.device_id)) continue;
      const dn = x.dv && (x.dv.name_by_user || x.dv.name);
      const nyckel = x.kat === "tv" || x.kat === "hogtalare" ? "m|" + String(dn || x.e.entity_id).trim().toLowerCase() : x.kat + "|" + x.e.device_id;
      if (!bast[nyckel] || prio(x) < prio(bast[nyckel])) bast[nyckel] = x;
    }
    return Object.values(bast).filter((x) => !this._arDold("ent", x.e.entity_id)).map((x) => {   // fn/dolda.js
      const dn = x.dv && (x.dv.name_by_user || x.dv.name), fn = String(x.st.attributes.friendly_name || x.e.entity_id);
      const namn = (["tv", "hogtalare", "kamera", "knapp", "robot", "las"].includes(x.kat) && dn ? dn : fn.replace(/\s+(action|contact|occupancy|temperature|smoke|höguppläst videoström)$/i, "")).trim();
      const ut = { id: x.e.entity_id, kat: x.kat, namn, area: x.e.area_id || (x.dv && x.dv.area_id) || null };
      if (x.kat === "temp" && fukt[x.e.device_id]) ut.fukt = fukt[x.e.device_id];
      if (x.kat === "rorelse") ut.kon = SP.konFor(x.e.entity_id, x.st.attributes.device_class, x.dv && x.dv.model);
      return ut;
    }).sort((a, b) => a.kat.localeCompare(b.kat) || a.namn.localeCompare(b.namn, "sv"));
  }

  _entAnkare() {   // entitet -> mitten av föremålet den sitter på
    const ut = {}, d = this._data, namn = {};
    for (const [obj, ent] of Object.entries(d.klickbara || {})) if (!namn[ent]) namn[ent] = obj;
    Object.assign(namn, ENT_ANKARE);
    for (const [ent, obj] of Object.entries(this._entKopp || {})) if (this._arForemal(obj)) namn[ent] = obj;   // knutna av admin går före
    this._scen.updateMatrixWorld(true);
    const anv = {};
    for (const [ent, obj] of Object.entries(namn)) {
      const box = this._foremalBox(obj);
      if (!box) continue;
      const c = box.getCenter(new THREE.Vector3()), n = anv[obj] = (anv[obj] || 0) + 1;
      c.y += (n - 1) * 0.5;   // flera entiteter på samma föremål (låset + magnetsensorn på ytterdörren): staplas
      c.obj = obj; ut[ent] = c;
    }
    return ut;
  }

  async _entBygg() {
    const h = this._hass, d = this._data;
    if (!h || !this._scen || !d.zigbee || this._entBygger) return;
    this._entBygger = true; this._entRef2 = h.entities;
    let pos = {};
    do {   // inte mitt i ett drag: då skulle det gamla läget ritas och sparas
      while (this._scen && this._dragPagar()) await new Promise((r) => setTimeout(r, 200));
      try { const r = await this._lasa(ENT_POS); pos = r || {}; } catch (e) { this._fel("enheternas platser", e); }
      await this._entKoppLas(); await this._namnLas();
    } while (this._scen && this._dragPagar());
    this._entBygger = false;
    if (!this._scen) return;
    this._entPos = pos;
    if (this._entGrupp) {   // byggs om (t.ex. nya entiteter i HA): gamla texturer/material bort
      this._scen.remove(this._entGrupp);
      for (const del of this._entMesh.values()) { del.userData.sp.material.map.dispose(); del.userData.sp.material.dispose(); SP.rensaKon(del.userData.konG); SP.rensaKon(del.userData.ram); }
    }
    const lista = this._entUrval(new Set(this._entMesh ? this._entMesh.keys() : [])), Z = d.zigbee, auto = this._zbAuto(lista.map((x) => ({ id: x.id, area: x.area })));
    const ankare = this._entAnkare(), g0 = (d.mark && d.mark.niva) || 0, ute = new Set(Z.ute || []), res = this._zbResurser();
    const grupp = new THREE.Group(); grupp.name = "enheter";
    this._entMesh = new Map();
    let rad = 0;
    for (const x of lista) {
      const a = ankare[x.id];
      let std, y, golv, plats;
      if (a) { std = [a.x, a.z]; y = a.y; golv = a.y; plats = "foremal"; }
      else if (auto[x.id]) { std = this._zbTillM(auto[x.id]); golv = ute.has(x.area) ? g0 : this._rumY(x.area); y = golv + ENT_HOJD[x.kat]; plats = "omrade"; }
      else { std = [1 + rad * 0.65, 12.2]; rad++; golv = g0; y = g0 + ENT_HOJD[x.kat]; plats = "rad"; }
      const kopplad = !!(a && this._entKopp && this._entKopp[x.id] === a.obj);
      if (kopplad) plats = "kopplad";
      const pl = kopplad ? null : lasPos(pos[x.id]), sparad = !!pl, stdLage = (SP.STD[x.kat] || {}).lage || "egen";
      // magnetkontakt med en öppning i hus.json: standardläget är karmens övre hörn på den öppningen (inte rummets zon)
      let stdP = null;
      if (!a && x.kat === "oppning") {
        const o = (d.oppningar || []).find((q) => q.ent === x.id), b = o && o.objekt[0] && this._foremalBox(o.objekt[0]);
        if (b) { const s = SP.oppningNara(this, b.getCenter(new THREE.Vector3()).x, b.getCenter(new THREE.Vector3()).z, 0.01, o.objekt[0]); if (s) { std = [s.x, s.z]; y = s.y; plats = "oppning"; stdP = { lage: "oppning", pa: o.objekt[0], h: s.y }; } }
      }
      // #26 steg 2: läget (fn/placering.js v2). Föremålets mitt (knuten/ankare) utan eget läge har inget – den följer föremålet.
      const bas = kopplad ? null : sparad ? { lage: pl.lage || (a ? "egen" : stdLage), h: Number.isFinite(pl.h) ? pl.h : a && !pl.lage ? y : undefined, pa: pl.pa, rikt: pl.rikt }
        : a ? null : stdP || { lage: stdLage };
      const del = new THREE.Group(); del.position.set(sparad ? pl.x : std[0], y, sparad ? pl.z : std[1]);
      const c = duk();
      const tex = tecken(c);
      const sp = sprite(tex);
      sp.renderOrder = 24; del.add(sp);
      const linje = new THREE.Line(res.streck, res.linje); linje.renderOrder = 19.5; del.add(linje);
      del.userData = Object.assign({ sp, c, tex, y, golv, linje, std, stdP, p: bas, pl: null, kon: null, konG: null, ram: null, omr: x.area || null, plats: sparad ? "sparad" : plats, plats0: plats, nyckel: null, radie: 22, foremal: a ? a.obj : null,
        saknas: !!(this._entKopp && this._entKopp[x.id] && !this._arForemal(this._entKopp[x.id])) }, x);
      if (bas) this._entPlacera(del, false); else this._entLinje(del);   // standardläget på öppningen fästs direkt
      del.visible = this._entVal.has(x.kat);
      grupp.add(del); this._entMesh.set(x.id, del);
    }
    this._entGrupp = grupp; this._scen.add(grupp); this._entByggd = true;
    this._entRitaSymboler();
  }

  _entRitaSymboler() {   // ritar om symboler vars tillstånd ändrats; returnerar om något ändrades
    let andrat = false;
    for (const del of (this._entMesh || new Map()).values()) {
      const u = del.userData, fu = u.fukt && this._stat(u.fukt);
      const t = entTillstand(u.kat, this._stat(u.id), { vinter: utanforKlippsasong(this._config.klippsasong, this._arstidDatum()), fukt: fu && fu.state }), k = `${t.aktiv}|${t.fel}|${t.vila}|${t.text}|${t.larm}|${t.beskr}`;
      u.t = t;
      if (k === u.nyckel) continue;
      u.nyckel = k; entRita(u.c.getContext("2d"), u.kat, t); u.tex.needsUpdate = true; andrat = true;
      this._entKonVis(del); this._entRam(del);
    }
    const puls = this._config.animera !== false && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    this._entPuls = puls && !!(this._entGrupp && this._entGrupp.visible) && [...(this._entMesh || new Map()).values()].some((d) => d.visible && d.userData.t && d.userData.t.larm);   // kortets _ram fortsätter rita medan något larmar
    return andrat;
  }

  _entHass() {
    if (!this._fnVisa || !this._entVal || !this._entVal.size || !this._scen) return;   // funktionen "Enheter på kartan" av = inget arbete
    const h = this._hass;
    if (!this._entByggd || (h.entities && this._entRef2 && h.entities !== this._entRef2)) {
      if ([...this._entVal].some((k) => k !== "lampor") && !this._entBygger) this._entBygg().then(() => this._entVisa(null));
      else if (this._entVal.has("lampor")) this._entListaRita(false);
      return;
    }
    // nya enheter, och sådana som var otillgängliga (unavailable) när kartan byggdes men svarar igen, läggs till av sig själva (koll var 15:e s)
    const nu = Date.now();
    if (nu - (this._entKollT || 0) > 15000 && !this._entBygger) {
      this._entKollT = nu;
      if (this._entUrval(new Set(this._entMesh.keys())).some((x) => !this._entMesh.has(x.id))) { this._entBygg().then(() => this._entVisa(null)); return; }
    }
    const andrat = this._entRitaSymboler();
    this._entListaRita(false);
    if (andrat) { if (this._entVald) this._visaEnt(this._entVald); this._ritaNu(); }
  }

  _entListaRita(tvinga) {   // samma enheter som på kartan, som knappar (tangentbord och skärmläsare når dem här)
    const det = this.shadowRoot.querySelector(".entlista");
    const rader = [];
    if (this._entPaKat("lampor") && this._lampM) for (const ent of this._lampM.keys()) {
      if (this._arDold("lamp", ent)) continue;
      const sp = this._lampM.get(ent).spot, pa = this._pa(sp ? sp.ent : ent);   // en av flera spotar: tänd/släckt från entiteten
      rader.push({ id: ent, namn: this._namn(ent), kat: "Lampa", beskr: pa ? "tänd" : "släckt", aktiv: pa });
    }
    if (this._entPaKat("lampor") && this._lampM) for (const ent of new Set(this._lampFm.map(([e]) => e))) if (!this._lampM.has(ent)) rader.push({ id: ent, namn: this._namn(ent), kat: "Lampa", beskr: this._pa(ent) ? "tänd" : "släckt", aktiv: this._pa(ent) });   // LM-4
    for (const del of (this._entMesh || new Map()).values()) {
      const u = del.userData;
      if (!del.visible || !this._entVal.has(u.kat)) continue;
      rader.push({ id: u.id, namn: u.namn, kat: ENT_KATNAMN[u.kat], beskr: (u.t && u.t.beskr) || "", aktiv: !!(u.t && u.t.aktiv), omr: u.foremal ? "på " + foremalNamn(u.foremal) : (u.starI = this._starI(del.position.x, del.position.z, u.area)) ? "i " + u.starI : u.area && this._hass.areas && this._hass.areas[u.area] ? this._hass.areas[u.area].name : "" });
    }
    det.hidden = !rader.length;
    const sig = rader.map((r) => r.id + r.beskr + r.aktiv + r.omr).join("|");
    if (!tvinga && sig === this._entListSig) return;
    this._entListSig = sig;
    det.querySelector("summary").textContent = `Lista över det som visas på kartan (${rader.length})`;
    const akt = this.shadowRoot.activeElement, aktId = akt && akt.dataset ? akt.dataset.e : null;
    det.querySelector("ul").innerHTML = rader.map((r) => `<li><button type="button" class="${r.aktiv ? "aktiv" : ""}" data-e="${esc(r.id)}">${esc(r.namn)}<span class="kat">${esc([r.kat, r.omr, r.beskr].filter(Boolean).join(" · "))}</span></button></li>`).join("");
    if (aktId) { const b = det.querySelector(`button[data-e="${CSS_escape(aktId)}"]`); if (b) b.focus(); }
  }

  _entSkala() {
    if (!this._entGrupp || !this._entGrupp.visible) return;
    if (this._entKonSist !== this._entVald) { this._entKonSist = this._entVald; for (const d of this._entMesh.values()) this._entKonVis(d); }   // vald sensor: konen syns
    const smal = this._ram_el.clientWidth < 600, h = this._ram_el.clientHeight || 1, k = h / (2 * Math.tan((this._cam.fov * Math.PI) / 360));
    const px = smal ? 30 : 36;
    for (const del of this._entMesh.values()) {
      if (!del.visible) continue;
      const perM = k / (this._cam.position.distanceTo(del.position) || 1), u = del.userData;
      const puls = this._entPuls && u.t && u.t.larm ? 1 + 0.22 * Math.abs(Math.sin(performance.now() / 260)) : 1;   // larm pulserar (inte vid reducerad rörelse)
      u.sp.scale.setScalar(px * (u.id === this._entVald ? 1.3 : 1) * puls / perM);
      u.radie = Math.max(22, px / 2);
    }
  }

  _plockaEnt(e) {   // närmaste synliga symbol inom träffytan (minst 44 × 44 punkter)
    if (!this._entGrupp || !this._entGrupp.visible || !this._cam) return null;
    const r = this._canvas.getBoundingClientRect(), v = new THREE.Vector3(), x = e.clientX - r.left, y = e.clientY - r.top;
    let bast = null, avst = Infinity;
    this._cam.updateMatrixWorld();
    for (const [id, del] of this._entMesh) {
      if (!del.visible) continue;
      v.copy(del.position).project(this._cam);
      if (v.z > 1) continue;
      const a = Math.hypot(((v.x + 1) / 2) * r.width - x, ((1 - v.y) / 2) * r.height - y);
      if (a <= del.userData.radie && a < avst) { avst = a; bast = id; }
    }
    return bast;
  }

  _visaEnt(id, txt) {
    const del = this._entMesh && this._entMesh.get(id);
    if (!del) return;
    const u = del.userData, akt = this.shadowRoot.activeElement, aktKey = akt && this._panel.contains(akt) && akt.dataset ? akt.dataset.key : null;
    this._vald = null; this._vaxtVald = null; this._zbVald = null; this._lampVald = null; this._entVald = id;
    this._entKonSist = id; for (const d of this._entMesh.values()) this._entKonVis(d);   // den valda rörelsesensorns kon syns
    this._golvFarg(); this._uppdateraChips();
    const rad = (k, v) => (v ? `<dt>${k}</dt><dd>${esc(v)}</dd>` : "");
    const area = u.area && this._hass.areas && this._hass.areas[u.area] ? this._hass.areas[u.area].name : "utan område";
    const plats = { sparad: "Utsatt av dig", kopplad: "Knuten till föremålet", foremal: "Vid föremålet i modellen", oppning: "Vid dörren/fönstret i modellen", omrade: "Automatisk (i området) – inte utplacerad", rad: "Ej utsatt – står på rad framför huset" }[u.plats]
      + (u.saknas ? " (det knutna föremålet finns inte längre i modellen)" : "");
    const pt = u.pl ? SP.sensorPlatsText(u.pl, foremalNamn) : "", st = this._stat(u.id);
    const senast = SP.SENSOR.has(u.kat) && st && st.last_changed ? new Date(st.last_changed).toLocaleString("sv-SE", { dateStyle: "short", timeStyle: "short" }) : "";
    const kon = u.kon && u.p ? `ca ${u.kon.vinkel}°, ${u.kon.rackvidd} m (antaget) · ${SP.riktText(u.p.rikt)}` : "";
    this._markera("vald", u.foremal);
    let kopp = "";
    if (this._entFlytt) {
      const opt = this._foremalNara(del.position).map(([n, d]) => `<option value="${esc(n)}"${n === u.foremal && u.plats === "kopplad" ? " selected" : ""}>${esc(foremalNamn(this._tomtsak(n) || n))} (${d.toFixed(1).replace(".", ",")} m)</option>`).join("");
      kopp = `<div class="kopp"><label for="ekopp">Sitter på:</label><select id="ekopp" data-act="ekopp" data-key="ek"><option value="">Inget föremål</option>${opt}</select>
        <button type="button" class="alla" data-act="evalj" data-key="ej">Välj föremål i 3D</button>${u.plats === "kopplad" ? `<button type="button" class="alla" data-act="elossa" data-key="el">Lossa från ${esc(foremalNamn(this._tomtsak(u.foremal) || u.foremal))}</button>` : ""}</div>`;
    }
    this._panel.setAttribute("aria-label", u.namn);
    this._panel.innerHTML = `${phHtml(esc(u.namn))}
      ${this._entFlytt && u.plats !== "kopplad" ? `${this._finHtml("ent", id, "Flytta symbolen", 'data-act="eflytt"', txt || "Dra symbolen till rätt plats, eller använd pilarna och måtten.")}
      ${u.p ? this._entLageHtml(u) : ""}
      ${u.plats === "sparad" ? `<button type="button" class="alla" data-act="ereset" data-key="er">Återställ automatiskt läge</button>` : ""}
      ${this._entEjUtsatta().length ? `<button type="button" class="alla" data-act="enasta" data-key="en">Nästa att placera (${this._entEjUtsatta().length} kvar)</button>` : ""}` : ""}
      ${kopp}
      <div class="vx"><dl>${rad("Typ", ENT_KATNAMN[u.kat])}${rad("Tillstånd", u.t && u.t.beskr)}${rad("Roboten", u.t && u.t.detalj)}${rad("Sitter på", u.foremal ? foremalNamn(u.foremal) : "")}${rad("Står i", u.foremal ? "" : this._starI(del.position.x, del.position.z, u.area))}${rad("Område", area)}${rad("Plats", plats)}${rad("Sitter", pt)}${rad("Täckning", kon)}${rad("Senast ändrad", senast)}</dl></div>
      <button type="button" class="alla" data-act="info" data-e="${esc(u.id)}" data-key="ei">Mer information</button>
      ${this._doljKnapp("ent", u.id, u.namn)}`;
    this._panel.hidden = false;
    const f = aktKey && this._panel.querySelector(`[data-key="${CSS_escape(aktKey)}"]`);
    (f || this._panel.querySelector(".x")).focus({ preventScroll: true });
    this._ritaNu();
  }

  _entFlyttLage(pa) {
    if (pa && (!this._scen || !this._hass)) return;
    if (pa && this._lage) this._lage.oppnar("placera-symboler");   // U6a: ett verktyg i taget
    this._entFlytt = !!pa;
    if (!pa && this._entValjer) { this._entValjer = null; this._meddelande(""); }   // "Välj föremål i 3D" avbryts när flyttläget stängs
    const fb = this.shadowRoot.querySelector(".lagerflytt");
    fb.setAttribute("aria-pressed", String(this._entFlytt)); fb.textContent = this._entFlytt ? "Klar med symbolerna" : "Flytta symbolerna";
    this._canvas.style.cursor = "";
    if (pa) {
      if (!this._flyttAlla) {   // NAV-N4d: i "Allt" står de andra sorterna kvar
        if (this._vaxtFlytt) this._vaxtFlyttLage(false);
        if (this._zbFlytt) this._zbFlyttLage(false);
        if (this._lampFlytt) this._lampFlyttLage(false);
      }
      const ej = this._entEjUtsatta().length, se = [...(this._entMesh || new Map()).values()].filter((d) => d.visible && d.userData.pl && d.userData.pl.saknas).length;
      this._meddelande(`Tryck på en symbol och dra den, eller använd pilarna i panelen.${ej ? ` ${ej} inte utplacerade.` : ""}${se ? ` Behöver ses över: ${se}.` : ""}`); clearTimeout(this._entMedT); this._entMedT = setTimeout(() => this._meddelande(""), ej || se ? 6000 : 3500);
    }
    if (this._entVald) { if (pa) this._visaEnt(this._entVald); else this._stangPanel(false); }
    else if (pa && !this._flyttAlla) this._entValLista();
    else if (!pa && this._panel.querySelector(".entval")) this._stangPanel(false);
  }

  // FB14-8: utan lista hände "ingenting" när sorten valdes – visa vad som går att flytta, tryck på ett namn eller på symbolen
  _entValLista() {
    const alla = [...(this._entMesh || new Map()).entries()].filter(([, d]) => d.visible).sort((a, b) => String(a[1].userData.namn).localeCompare(String(b[1].userData.namn), "sv"));
    this._panel.setAttribute("aria-label", "Välj vad du vill flytta");
    this._panel.innerHTML = `${phHtml("Välj vad du vill flytta")}<div class="entval"><p>${alla.length ? "Tryck på ett namn, eller på symbolen i bilden." : "Inga symboler visas. Slå på enheter under Lager."}</p>${alla.map(([id, d]) =>
      `<button type="button" class="alla" data-sym="${esc(id)}">${esc(d.userData.namn)}</button>`).join("")}</div>`;
    for (const b of this._panel.querySelectorAll("button[data-sym]")) b.addEventListener("click", () => this._visaEnt(b.dataset.sym));
    this._panel.hidden = false;
  }

  _entSteg(riktning) {
    const id = this._entVald, del = this._entMesh && this._entMesh.get(id);
    if (!del) return;
    if (del.userData.plats === "kopplad") return this._redSag(`Symbolen följer ${foremalNamn(del.userData.foremal)}. Lossa den först för att flytta den fritt.`);
    this._angraSteg("ent", id);
    del.position.addScaledVector(this._finRikt(riktning), this._finSteg()); this._finVisa("ent", id); this._ritaNu();
    this._sparSen("ent", id, () => this._entSpara(id));
  }

  async _entSkriv(andra) {   // läser om före skrivning (en annan skärm kan ha ändrat)
    this._entPos = await this._andra(ENT_POS, (pos) => { andra(pos); });
  }

  async _entSpara(id, snapp = this._snappNu()) {
    const del = this._entMesh && this._entMesh.get(id);
    if (!del || !this._hass) return false;
    if (del.userData.plats === "kopplad") {   // läget följer föremålet
      const m = this._entAnkare()[id]; if (m) del.position.set(m.x, del.userData.y, m.z);
      return this._visaEnt(id, `Symbolen följer ${foremalNamn(del.userData.foremal)}. Lossa den först för att flytta den fritt.`);
    }
    const u = del.userData;
    del.position.y = u.y;
    if (!u.p) u.p = { lage: u.foremal ? "egen" : (SP.STD[u.kat] || {}).lage || "egen", h: u.foremal ? u.y : undefined };   // föremålets mitt → eget läge
    const r = this._entPlacera(del, snapp), v = skrivPos({ x: del.position.x, z: del.position.z, ...u.p });   // fäster mot vägg/öppning/läckpunkt
    this._ritaNu();
    let txt;
    try { await this._entSkriv((pos) => { pos[id] = v; }); u.plats = "sparad"; txt = `Sparat. ${SP.sensorPlatsText(r, foremalNamn)}.${r.fel ? " " + r.fel : ""}`; }
    catch (e) { txt = "Kunde inte spara. Försök igen."; }
    if (snapp && u.plats === "sparad") txt += await this._entDorr(id, del);
    if (this._entVald === id) { this._visaEnt(id); visaStatus(this._panel, txt); } else { this._meddelande(txt); setTimeout(() => this._meddelande(""), 2500); }
    return txt.startsWith("Sparat");
  }

  _entTillStd(del) {   // symbolen till det automatiska läget (bara i bilden; lagringen ändras av den som anropar)
    const u = del.userData;
    del.position.x = u.std[0]; del.position.z = u.std[1]; u.plats = u.plats0;
    if (u.foremal && u.plats0 === "foremal") { u.p = null; const m = this._entAnkare()[u.id]; if (m) { u.y = m.y; del.position.set(m.x, m.y, m.z); } this._entLinje(del); this._entKonVis(del); }
    else { u.p = u.stdP ? { ...u.stdP } : { lage: (SP.STD[u.kat] || {}).lage || "egen" }; this._entPlacera(del, false); }
  }

  async _entNollstall() {
    const id = this._entVald, del = this._entMesh && this._entMesh.get(id);
    if (!del) return;
    let txt;
    const fore = this._angraPos("ent", id); this._sparGlom([id]);
    try {
      await this._entSkriv((pos) => { delete pos[id]; });
      this._entTillStd(del); this._angraNotera("ent", id, fore, "Återställde"); this._redStd("ent", id);
      txt = "Tillbaka på det automatiska läget.";
    } catch (e) { txt = "Kunde inte spara. Försök igen."; }
    this._visaEnt(id, txt); this._panel.querySelector(".x").focus({ preventScroll: true });
    this._ritaNu();
  }
}
// ---------- #26 steg 2: läge, kon och öppning (fn/sensorplats.js) ----------
Object.assign(Enheter3d.prototype, {
  _entPlacera(del, snapp) {   // räknar läget (fäster vid snapp) och flyttar symbolen dit
    const u = del.userData, r = SP.placera(this, u.kat, u.p, del.position.x, del.position.z, snapp, ENT_HOJD[u.kat] || 1);
    del.position.set(r.x, r.y, r.z);
    u.p = { lage: r.lage, h: r.h, pa: r.pa, rikt: r.rikt }; u.y = r.y; u.golv = u.foremal && r.lage === "egen" && !SP.SENSOR.has(u.kat) ? r.y : r.golv; u.pl = r;
    if (u.kon0 !== `${r.x}|${r.z}|${r.y}|${r.rikt}`) { SP.rensaKon(u.konG); u.konG = null; }
    SP.rensaKon(u.ram); u.ram = null;
    this._entLinje(del); this._entKonVis(del); this._entRam(del);
    return r;
  },
  _entLinje(del) {   // streck ner till golvet när symbolen sitter högt (syns var den står)
    const u = del.userData, h = u.y - (Number.isFinite(u.golv) ? u.golv : u.y);
    u.linje.visible = h > 0.5; u.linje.scale.y = Math.max(h, 0.01);
  },
  _entKonVis(del) {   // täckningskonen: när sensorn är vald eller ser rörelse (tänd)
    const u = del.userData;
    if (!u.konG && !(u.kat === "rorelse" && u.p)) return;
    const vis = u.kat === "rorelse" && !!u.p && (u.id === this._entVald || !!(u.t && u.t.aktiv));
    if (vis && !u.konG) {
      const k = u.kon || { vinkel: 110, rackvidd: 7 };   // u.kon = täckningen per modell (fn/sensorplats.js konFor)
      const g = SP.byggKon(this, del.position.x, u.y, del.position.z, u.golv, u.p.rikt || 0, k.vinkel, k.rackvidd);
      g.position.set(-del.position.x, -del.position.y, -del.position.z); del.add(g); u.konG = g; u.kon0 = `${del.position.x}|${del.position.z}|${u.y}|${u.p.rikt}`;
    }
    if (u.konG) { u.konG.visible = vis; if (vis) SP.konTand(u.konG, !!(u.t && u.t.aktiv)); }
  },
  _entRam(del) {   // magnetkontakt på en öppning som inte svänger i modellen: gul ram när den är öppen
    const u = del.userData;
    if (u.kat !== "oppning" || !u.p || u.p.lage !== "oppning" || !u.p.pa) return;
    const svanger = (this._data.oppningar || []).some((o) => o.ent === u.id && o.objekt.includes(u.p.pa));
    const vis = !svanger && !!(u.t && u.t.aktiv);
    if (vis && !u.ram) { u.ram = SP.byggOppenRam(this, u.p.pa); if (u.ram) { u.ram.position.sub(del.position); del.add(u.ram); } }
    if (u.ram) u.ram.visible = vis;
  },
  _entLageHtml(u) {   // UX-punkt 2: läget visas bara på den markerade symbolen
    lageStil(this.shadowRoot);
    const p = u.p, over = Math.round((u.y - u.golv) * 100), hojd = p.lage === "vagg" || p.lage === "egen";
    const hj = { oppning: "Dra sensorn till dörren eller fönstret – den fäster i karmens övre hörn, och öppningen markeras när den är öppen.",
      rorelse: "Dra den mot en vägg eller in i ett hörn – den fäster där och tittar ut i rummet. Vrid med knapparna, tangenten R eller Skift + vänster/höger pil. Konen visar ungefär vad den ser.",
      lack: "Står på golvet. Nära diskmaskin, diskbänk, tvättmaskin eller beredare ställs den intill.",
      brand: "Sitter i taket.", temp: "På väggen 1,5 m, eller Automatiskt för att ställa den på en byrå eller hylla." }[u.kat] || "Automatiskt: ställs på det som finns under (bänk, hylla, golv).";
    return `<details class="lage"${u.pl && u.pl.saknas ? " open" : ""}><summary>Läge: ${esc(SP.LAGEN_ENT[p.lage] || "")}</summary>
      <div class="lagen" role="group" aria-label="Var den sitter">${SP.lagenFor(u.kat).map((k) => `<button type="button" data-act="elage" data-l="${k}" data-key="el${k}" aria-pressed="${p.lage === k}">${SP.LAGEN_ENT[k]}</button>`).join("")}</div>
      ${hojd ? `<div class="lhojd"><label>Höjd över golvet (cm)<input type="number" inputmode="numeric" min="0" max="600" step="5" value="${over}" data-ehojd data-key="eh2"></label>
        <button type="button" data-act="ehojd" data-key="eh3">Sätt höjd</button></div>` : ""}
      <p class="hj">${esc(hj)}</p></details>`;
  },
  async _entSparaLage(id, txt) {
    const del = this._entMesh && this._entMesh.get(id); if (!del || !del.userData.p) return false;
    let ok = true;
    const v = skrivPos({ x: del.position.x, z: del.position.z, ...del.userData.p });
    try { await this._entSkriv((pos) => { pos[id] = v; }); del.userData.plats = "sparad"; }
    catch (e) { ok = false; txt = "Kunde inte spara. Försök igen."; }
    if (ok) txt += await this._entDorr(id, del);
    if (this._entVald === id) this._visaEnt(id, txt);
    return ok;
  },
  _entDorr(id, del) {   // AX-1b
    const u = del.userData;
    return u.kat !== "oppning" || u.p.lage === "oppning" ? "" : dorrAuto(this, id, SP.paInnervagg(this, del.position.x, del.position.z, u.golv + 0.5));
  },
  _entSattLage(lage) {
    const id = this._entVald, del = this._entMesh && this._entMesh.get(id), u = del && del.userData;
    if (!u || !u.p || !SP.lagenFor(u.kat).includes(lage)) return;
    this._angraSteg("ent", id, "Ändrade läget för");
    u.p = { ...u.p, lage, h: lage === "egen" ? u.y : undefined, pa: lage === u.p.lage ? u.p.pa : null };
    const r = this._entPlacera(del, true); this._ritaNu();
    this._entSparaLage(id, `${SP.sensorPlatsText(r, foremalNamn)}.${r.fel ? " " + r.fel : ""}`).then(() => { const b = this._panel.querySelector(`[data-act="elage"][data-l="${CSS_escape(r.lage)}"]`); if (b) b.focus({ preventScroll: true }); });
  },
  _entSattHojd() {
    const id = this._entVald, del = this._entMesh && this._entMesh.get(id), u = del && del.userData, inp = this._panel.querySelector("[data-ehojd]");
    if (!u || !u.p || !inp) return;
    const v = Number(String(inp.value).replace(",", "."));
    if (!Number.isFinite(v) || v < 0 || v > 600) { const s = this._panel.querySelector(".sam"); if (s) s.textContent = "Skriv en höjd mellan 0 och 600 cm."; return; }
    this._angraSteg("ent", id, "Ändrade höjden på");
    u.p = { ...u.p, lage: u.p.lage === "vagg" ? "vagg" : "egen", h: u.golv + v / 100 };
    const r = this._entPlacera(del, false); this._ritaNu();
    this._entSparaLage(id, `${SP.sensorPlatsText(r, foremalNamn)}.`);
  },
  _entKanVrida() { const del = this._entMesh && this._entMesh.get(this._entVald); return !!(del && del.userData.p && SP.RIKTBAR.has(del.userData.kat)); },
  _entVrid(grader) {
    const id = this._entVald, del = this._entMesh && this._entMesh.get(id), u = del && del.userData;
    if (!u || !u.p || !SP.RIKTBAR.has(u.kat)) return;
    this._angraSteg("ent", id, "Vred");
    u.p.rikt = (((u.p.rikt || 0) + grader) % 360 + 360) % 360;
    SP.rensaKon(u.konG); u.konG = null; this._entKonVis(del); this._ritaNu();
    const s = this._panel.querySelector(".sam"); if (s) s.textContent = `Vriden: ${SP.riktText(u.p.rikt)}.`;
    this._sparSen("entvrid", id, () => this._entSparaLage(id, `Sparat: ${SP.riktText(u.p.rikt)}.`), 700);
  },
  _entEjUtsatta() {   // "Inte utplacerade" (synliga sensorer i områdets zon eller på raden), per område och namn – gås igenom i tur och ordning
    const ar = this._hass && this._hass.areas, n = (u) => (u.area && ar && ar[u.area] ? ar[u.area].name : "~");
    return [...(this._entMesh || new Map()).values()].filter((d) => d.visible && SP.SENSOR.has(d.userData.kat) && (d.userData.plats === "omrade" || d.userData.plats === "rad"))
      .map((d) => d.userData).sort((a, b) => n(a).localeCompare(n(b), "sv") || a.namn.localeCompare(b.namn, "sv"));
  },
  _entNasta() {
    const l = this._entEjUtsatta(); if (!l.length) return;
    const i = l.findIndex((u) => u.id === this._entVald), u = l[(i + 1) % l.length], del = this._entMesh.get(u.id);
    this._flygTill(del.position.x, del.position.z, 7);
    this._visaEnt(u.id, `${u.namn}: dra den dit den sitter. ${l.length} kvar att placera.`);
  },
});
export { Enheter3d as Metoder };   // kortet lägger metoderna på sin klass
