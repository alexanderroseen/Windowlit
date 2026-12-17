// Klimat inne (PLAN-3D fas 3): temperatur och fukt per rum i klartext, och med "Värmekarta" golven färgade efter
// temperaturen med siffran på en skylt i varje rum (färgen bär aldrig betydelsen ensam). CO₂ tas med om en sensor finns.
// Läser rumsgruppernas termometrar (hus.json rumgrupper[].temp); fukt/CO₂ från samma apparat eller samma rumsgrupp.
// Följer Tidsresan av sig själv (temperatur och fukt finns i historiken). Bastun/garaget (omgivning.klimat_ej) räknas
// inte in i "Inne …", men visas i listan och på kartan. Admin har även "Värmebalans" (Fas 3b, fn/varme.js).
import { button, esc, number, ICON, data, notify, textSign, coldCell, THREE, ovStatus, ovIndoor, strypt } from "../oversikt.js";
import { OPENING, doorType } from "./dorrtyp.js";   // AX-1: en innerdörr är ingen orsak till kyla

// färgskala: kallt blått → bra grönt → varmt gult/rött (samma som teckenförklaringen .ovskala i kortet)
const SCALE = [[16, 0x4a8cff], [18, 0x3fc6c0], [21, 0x46c46e], [24, 0xffd23d], [28, 0xff6a3d]];
export function tempColor(v) {
  if (v <= SCALE[0][0]) return new THREE.Color(SCALE[0][1]);
  for (let i = 1; i < SCALE.length; i++) {
    const [t1, c1] = SCALE[i], [t0, c0] = SCALE[i - 1];
    if (v <= t1) return new THREE.Color(c0).lerp(new THREE.Color(c1), (v - t0) / (t1 - t0));
  }
  return new THREE.Color(SCALE[SCALE.length - 1][1]);
}
const word = (v) => (v < 18 ? "kallt" : v > 24 ? "varmt" : "bra");
const varde = (s) => { if (!s || s.state === "unavailable" || s.state === "unknown") return null; const v = parseFloat(s.state); return Number.isFinite(v) ? v : null; };

// N13: datum för "svarar inte sedan" (I43), avvikelse mot mål eller bekväm nivå med orsak (I38), panelens mening (I39)
const date = (iso) => { const t = new Date(iso); return Number.isNaN(+t) ? "" : t.toDateString() === new Date().toDateString() ? t.toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" }) : `${t.getDate()}/${t.getMonth() + 1}`; };
function deviate(r) {
  const m = r.goal, d = m != null ? r.t - m : r.t < 18 ? r.t - 18 : r.t > 24 ? r.t - 24 : 0;
  if (Math.abs(d) < (m != null ? 1 : 0.1)) return m != null ? `mål ${number(m)}°` : "";
  const reason = r.opening.length ? ` · ${r.opening[0]} ${/f[öo]nster/.test(r.opening[0]) ? "öppet" : "öppen"}` : "";
  return `${number(Math.abs(d))}° ${d > 0 ? "över" : "under"} ${m != null ? `målet ${number(m)}°` : "bekvämt"}${reason}`;
}
function sentence(indoor) {
  const source = indoor.filter((r) => r.t < (r.goal != null ? r.goal - 1 : 18)), warm = indoor.filter((r) => r.t > (r.goal != null ? r.goal + 1 : 24));
  if (!source.length && !warm.length) return "Alla rum är bekväma";
  const part = (l, o) => (l.length === 1 ? `${l[0].gr.nameLabel} är ${o}` : `${l.length} rum är ${o}a`);
  return [source.length && part(source, "cold"), warm.length && part(warm, "warm")].filter(Boolean).join(", ");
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
    this.rad.addEventListener("toggle", (e) => { if (e.target.tagName === "DETAILS" && !e.target.classList.contains("ovkalla")) this.open = e.target.open; }, true);
    this.update(this.k._hass, true);
  },
  update(h, force) {
    if (!h || !h.states || !this.k._scen) return;
    if (strypt(this, h, force)) return;
    this.room = this.read(h);
    this.draw();
    this.source.assign(h, this.coldEntries());
    if (this.mapData) this.drawMap();
  },
  // källa och tid (#11): termometern i varje rum, och sensorn bakom fuktigast/CO₂ i sammanfattningen
  coldEntries() {
    const p = this.room.filter((r) => r.finns).sort((a, b) => a.gr.nameLabel.localeCompare(b.gr.nameLabel, "sv")).map((r) => ({ what: r.gr.nameLabel, id: r.gr.temp }));
    const not = new Set(data(this.k).climate_not || []), moisture = this.room.filter((r) => r.t != null && !not.has(r.gr.id) && r.f != null).sort((a, b) => b.f - a.f)[0], co2 = this.room.filter((r) => r.co2 != null).sort((a, b) => b.co2 - a.co2)[0];
    if (moisture && moisture.fId) p.push({ what: `Fukt ${moisture.gr.nameLabel}`, id: moisture.fId });
    if (co2 && co2.co2Id) p.push({ what: `CO₂ ${co2.gr.nameLabel}`, id: co2.co2Id });
    return p;
  },
  // en post per rumsgrupp: {gr, t, f, co2, finns (har termometer), svarar}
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
    // PR-2b: i ett ritat hus gäller bara de termometrar som bekräftats i listan "Det här hittade vi i ditt hem"
    const sys = k._data.drawn && k._fn && k._fn.sysLib && k._fn.sysLib.bindings(k, "heat"), ok = sys && new Set(sys.thermometers || []);
    // N13 (I38): orsak (öppen dörr/öppet fönster i samma rumsgrupp) och mål (termostatens börvärde) per rumsgrupp
    const opening = {}, goal = {};
    for (const [id, s] of Object.entries(S)) {
      const dom = id.slice(0, id.indexOf(".")); if (dom !== "climate" && !(dom === "binary_sensor" && s.state === "on" && OPENING.has(s.attributes.device_class) && doorType(k, id, s.attributes.device_class) !== "indoor")) continue;
      const room = k._entRoom(id), g = room && k._roomGroup && k._roomGroup[room]; if (!g) continue;
      if (dom === "climate") { if (s.state === "off") continue; const v = Number(s.attributes.temperature); if (Number.isFinite(v)) goal[g.id] = v; }
      else (opening[g.id] || (opening[g.id] = [])).push(String(s.attributes.friendly_name || id).toLowerCase());
    }
    return (k._data.roomGroups || []).map((gr) => {
      const temp = ok && gr.temp && !ok.has(gr.temp) ? null : gr.temp;
      const s = temp && S[temp], dev = temp && R[temp] && R[temp].device_id, a = (dev && perDev[dev]) || {}, b = perGroup[gr.id] || {};
      return { gr, finns: !!s, t: varde(s), opening: opening[gr.id] || [], goal: goal[gr.id], since: s && varde(s) == null ? s.last_changed : null, f: a.f != null ? a.f : b.f != null ? b.f : null, co2: a.co2 != null ? a.co2 : b.co2 != null ? b.co2 : null,
        fId: a.f != null ? a.fId : b.fId, co2Id: a.co2 != null ? a.co2Id : b.co2Id };
    });
  },
  draw() {
    const not = new Set(data(this.k).climate_not || []), indoor = this.room.filter((r) => r.t != null && !not.has(r.gr.id));
    const ts = indoor.map((r) => r.t), moisture = indoor.filter((r) => r.f != null).sort((a, b) => b.f - a.f)[0];
    const co2 = this.room.filter((r) => r.co2 != null).sort((a, b) => b.co2 - a.co2)[0];
    const rear = this.k._timeT != null, d2 = this.k.getAttribute("data-design") === "2";
    let sam;
    const hasTemp = this.room.some((r) => r.finns);
    if (!hasTemp) sam = "<b>Inga termometrar i rummen</b>";
    else if (!ts.length) sam = "<b>Inga termometrar svarar</b>";
    else {
      const lo = Math.min(...ts), hi = Math.max(...ts);
      sam = `<b>Inne ${number(lo)}${Math.abs(hi - lo) >= 0.1 ? "–" + number(hi) : ""}°</b>`;
      if (moisture) sam += ` · fuktigast ${esc(moisture.gr.nameLabel)} ${number(moisture.f, 0)} %`;
    }
    if (d2 && ts.length) sam = `<b>${esc(sentence(indoor))}</b> · ${sam.replace(/<\/?b>/g, "")}`;   // N13 (I39): läget i en mening först
    if (co2) sam += ` · CO₂ högst ${esc(co2.gr.nameLabel)} ${number(co2.co2, 0)} ppm`;
    if (rear) sam += ` <span class="ovs">(vid vald tid)</span>`;
    const rad = (r) => {
      const txt = !r.finns ? "ingen termometer" : r.t == null ? `svarar inte${r.since ? " sedan " + date(r.since) : ""} – rummet visas utan värde` : [`${number(r.t)}°`, not.has(r.gr.id) ? "" : deviate(r), r.f != null ? `${number(r.f, 0)} %` : "", r.co2 != null ? `CO₂ ${number(r.co2, 0)} ppm` : "", !not.has(r.gr.id) && deviate(r) ? "" : word(r.t)].filter(Boolean).join(" · ");
      return `<li><button type="button" class="ovpost" data-act="room" data-g="${esc(r.gr.id)}">${esc(r.gr.nameLabel)}<span class="kat">${esc(txt)}${not.has(r.gr.id) && r.t != null ? " · räknas inte in i Inne" : ""}</span></button></li>`;
    };
    const withT = this.room.filter((r) => r.t != null).length;
    const sort = [...this.room].sort((a, b) => (b.t != null) - (a.t != null) || a.gr.nameLabel.localeCompare(b.gr.nameLabel, "sv"));
    const admin = this.k.isAdmin();
    if (this.balans && !admin) { this.assignBalans(false); return; }   // Värmebalans är bara för admin (Fas 3b)
    const html = ICON.thermo + `<span class="ovt">${sam}</span>` +
      (hasTemp ? `<span class="ovk"><button type="button" data-act="mapData" aria-pressed="${this.mapData}">Värmekarta</button>${admin ? `<button type="button" data-act="balans" aria-pressed="${this.balans}"${this.loading ? ' aria-busy="true"' : ""}>Värmebalans</button>` : ""}</span>` : "") +
      (this.mapData ? `<div class="ovskala"><i aria-hidden="true"></i><span>Blått = kallt (under 18°) · grönt = bra (18–24°) · gult/rött = varmt (över 24°). Ofärgat = ingen termometer.</span></div>` : "") +
      `<details class="ovlista"${this.open ? " open" : ""}><summary>Rum (${withT === this.room.length ? withT : `${withT} av ${this.room.length} med termometer`})</summary><ul>${sort.map(rad).join("")}</ul>` +
      `<p class="ovs">Tryck på ett rum för att flyga dit.</p></details>`;
    if (html === this.html) return;
    const current = this.k.shadowRoot.activeElement, focus = current && this.indoor.contains(current) ? (current.dataset.act || current.tagName) + "|" + (current.dataset.g || "") : null;
    this.indoor.innerHTML = html; this.html = html;
    if (focus) { const el = [...this.indoor.querySelectorAll("button,summary")].find((x) => (x.dataset.act || x.tagName) + "|" + (x.dataset.g || "") === focus); if (el) el.focus(); }
  },
  // mitten av rumsgruppens största rum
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
    // alla rum får en post: utan värde = ofärgat (over), så att lampans färg eller rörelseglöden inte ser ut som en temperatur
    const floor = {}, remaining = new Set(); let modified = false;
    for (const r of this.room) {
      const id = r.gr.id;
      floor[id] = { c: 0, i: 0, over: true };
      if (r.t == null) continue;
      const c = tempColor(r.t);
      const rows = [`${number(r.t)}°`, [r.f != null ? `${number(r.f, 0)} %` : "", r.co2 != null ? `${number(r.co2, 0)} ppm` : ""].filter(Boolean).join(" · ")].filter(Boolean);
      const keyName = rows.join("|") + c.getHexString();
      let sp = this.signs.get(id);
      if (!sp) {
        const p = this.middle(r.gr); if (!p) continue;   // ingen plats för siffran → ingen färg heller
        modified = true;
        sp = textSign(rows, { width: 320, height: rows.length > 1 ? 150 : 96, scale: 2.6, frame: "#" + c.getHexString() });
        sp.position.copy(p); sp.name = "klimat_" + id; sp.userData.keyName = keyName; sp.userData.rows = rows.length;
        this.grp.add(sp); this.signs.set(id, sp);
      } else if (sp.userData.keyName !== keyName) {
        if (sp.userData.rows !== rows.length) { this.takeAwaySign(id); this.signs.delete(id); this.drawMap(); return; }
        sp.userData.draw(rows, { frame: "#" + c.getHexString() }); sp.userData.keyName = keyName; modified = true;
      }
      remaining.add(id); floor[id] = { c: c.getHex(), i: 0.6, over: true };
    }
    for (const id of [...this.signs.keys()]) if (!remaining.has(id)) { this.takeAwaySign(id); modified = true; }
    // rita bara om när något ändrats (HA skickar ändringar hela tiden – plattan ska vila)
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
    if (turnedOn && this.k._lightLevel && this.k._lightLevel.turnedOn) this.k._lightLevel.of();   // N9 L5: en golvkarta i taget
    this.mapData = turnedOn; queueMicrotask(() => this.k._layerChips && this.k._layerChips.draw());   // chippet "Visas: Värmekarta ✕"
    if (turnedOn) {
      this.lift();
      this.drawMap(); this.notify(`Värmekartan visas: golven är färgade efter temperaturen, siffran står i varje rum.${this.lifted ? " Taket är lyft." : ""}`);
    } else {
      this.clearMap();
      this.returnTo(); this.notify("Värmekartan är av.");
    }
    this.html = null; this.draw();
  },
  closeEl() { const e = this.k._fn && this.k._fn.activeOnes && this.k._fn.activeOnes.get("energy"); if (e && e.mapData) e.assignMap(false); },   // en golvkarta i taget (#17)
  // golven syns bara utan tak: lyft taket (som Inomhus) och sätt tillbaka det när läget stängs
  lift() { const k = this.k; if (this.lifted) return; this.lifted = k._displayMode !== 1; if (this.lifted) { k.show("inomhus"); this.liftNr = k._displayModeNr; } },
  // Värmebalans (Fas 3b, admin): avvikelse över 7/30 dygn, givaren, justeringar – i fn/varme.js som laddas först här
  async assignBalans(turnedOn, swap) {
    if (turnedOn && (this.loading || !this.k.isAdmin())) return;
    if (turnedOn) this.closeEl();
    if (turnedOn && this.mapData) { this.mapData = false; this.clearMap(); if (this.k._layerChips) this.k._layerChips.draw(); }
    if (!turnedOn) {
      this.balans = false; if (this.balance) this.balance.of();
      if (!swap) { this.returnTo(); this.notify("Värmebalansen är av."); }
      this.html = null; this.draw(); return;
    }
    this.balans = true; this.loading = true; this.html = null; this.draw();
    try {
      if (!this.balance) { const m = await import("./varme.js" + new URL(import.meta.url).search); this.balance = new m.Balans(this); }
    } catch (e) { console.error("sg-hus-3d: varme.js", e); this.balans = false; this.loading = false; this.html = null; this.draw(); this.notify("Värmebalansen kunde inte laddas."); return; }
    this.loading = false;
    if (!this.balans) return;
    this.lift(); this.html = null; this.draw();
    this.notify("Hämtar statistiken för Värmebalansen …");
    try { await this.balance.turnedOn(this.rad, this.statusEl); }
    catch (e) { console.error("sg-hus-3d: Värmebalansen", e); this.assignBalans(false, true); this.returnTo(); this.notify("Värmebalansen kunde inte visas."); return; }
    if (!this.balans) return;
    this.notify(this.balance.status === "error" ? "Kunde inte hämta statistiken – Värmebalansen kan inte visas nu. Försök igen senare."
      : `Värmebalansen visas: golven är färgade efter avvikelsen från målet, siffran står i varje rum.${this.lifted ? " Taket är lyft." : ""}`);
  },
  // taket tillbaka – bara om ingen har tryckt på Inomhus/Utomhus sedan kartan lyfte det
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
    }
  },
  stop() {
    clearTimeout(this.tm); clearTimeout(this.stm);
    const k = this.k; if (!k) return;
    this.clearMap(); if (this.balance) this.balance.of(); this.balans = false; this.returnTo();
    k._ovTakeAway("climate"); k._drawNow();
  },
};
