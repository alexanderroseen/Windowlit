// Sensorplanering (PLAN-3D fas 3b.5, bara admin): var huset saknar sensorer – i en lista "Saknas" att handla efter och i 3D.
// Prioritet: läckage (vattenpunkter i hus.json omgivning.varme.vatten) → öppningar utan dörr/fönster-sensor (admin märker
// "öppnas aldrig" → sg_varme.ejOppnas) → rum utan termometer → enheter utan område. Känsligt (visar var larmgivare saknas)
// – därför admin-only (funktionen startas aldrig för andra). Bara läsning; inget styrs.
import { button, esc, number, data, notify, textSign, release, THREE, ovStatus, ovIndoor, character, sprite, cloth, strypt, decal } from "../oversikt.js";
import { doorPlaced, doorRead, doorSave, doorsOftenOpen, DOOR_CHOICE } from "./dorrtyp.js";   // AX-1
import { readHeat, saveHeat, saverError, heatFor, heatInfo, normal } from "./varme.js";

const OPENING_DC = new Set(["door", "window", "opening", "garage_door"]);
const ARE_OPENING = /^(fonster_|altandorr_|dorr_ute_|ytterdorr$|garageport_)/;
const ICON = '<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7m1 10h-2v-2H9V8h2V6h2v2h2v2h-2z"/></svg>';
const TYPE = { leak: "läckagesensor", opening: "dörr/fönster-sensor", thermo: "termometer", region: "" };
const plural = { leak: "läckagesensorer", opening: "dörr/fönster-sensorer", thermo: "termometrar" };

// markör: ring med en bokstav (form + text, inte bara färg): L = läckage, F = fönster/dörr, T = termometer
function cursor(letter, colour) {
  const c = cloth();
  const x = c.getContext("2d");
  x.beginPath(); x.arc(64, 64, 52, 0, Math.PI * 2); x.fillStyle = "rgba(20,26,46,0.92)"; x.fill();
  x.lineWidth = 9; x.setLineDash([16, 9]); x.strokeStyle = colour; x.stroke(); x.setLineDash([]);
  x.fillStyle = "#ffffff"; x.font = "bold 66px system-ui,sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(letter, 64, 68);
  const tex = character(c);
  const sp = sprite(tex);
  sp.renderOrder = 25; sp.scale.set(0.95, 0.95, 1);
  return sp;
}
const GROUND = { leak: ["L", "#6fb6ff"], opening: ["F", "#ffb020"], thermo: ["T", "#ff8a5c"] };

export default {
  async start(ctx) {
    if (!ctx.admin) return;   // andra försvarslinjen: funktionen är admin-only (visar var larmgivare saknas)
    this.k = ctx.card; this.rad = this.k._ovRow("sensors");
    this.indoor = ovIndoor();
    this.statusEl = ovStatus();
    this.rad.append(this.indoor, this.statusEl);
    this.show3d = false; this.open = false; this.showNot = false; this.v = normal(null);
    this.rad.addEventListener("click", (e) => this.click(e));
    this.rad.addEventListener("toggle", (e) => { if (e.target.tagName !== "DETAILS") return; if (e.target.dataset.d === "cctv") this.cctvOpen = e.target.open; else if (e.target.dataset.d === "touch") this.touchOpen = e.target.open; else this.open = e.target.open; }, true);
    this.cctvOn = false; this.cctvOpen = true; this.cctvNr = 0; this.touchOn = false; this.touchOpen = true;
    try { this.v = await readHeat(this.k); } catch (e) { this.error = "Kunde inte läsa märkningarna i HA – alla öppningar visas."; }
    try { if (!this.k._entConn) this.k._entConn = (await this.k._readOut("sg_enheter_koppling")) || {}; } catch (e) { this.k._error("sensorernas kopplingar", e); }
    await doorRead(this.k);
    if (this.error) this.notify("");
    this.update(this.k._hassLive || this.k._hass, true);
    const h = this.k && (this.k._hassLive || this.k._hass);
    if (h && h.states) doorsOftenOpen(this.k, h).then((s) => { if (s.size && this.k && !this.stopped) { this.often = s; this.update(this.k._hass, true); } });   // AX-1c
  },
  update(h, force) {
    if (!this.k) return;
    h = this.k._hassLive || h;   // planeringen gäller nu, inte vald tid i Tidsresan
    if (this.stopped || !this.k || !h || !h.states || !this.k._scen) return;
    if (strypt(this, h, force, 5000)) return;
    this.poster = this.verification(h);
    this.draw();
    const sig = this.poster.map((x) => x.keyName).join("|");
    if (this.show3d && sig !== this.groundSig) this.cursors();
    this.groundSig = sig;
  },
  verification(h) {
    const k = this.k, d = k._data, S = h.states, R = h.entities || {}, D = h.devices || {}, out = [];
    const active = (id) => { const r = R[id]; return !(r && (r.hidden || r.hidden_by || r.disabled_by)); };
    const roomOf = (id) => (k._room || []).find((r) => r.id === id);
    const roomN = (id) => { const r = roomOf(id); return r ? r.nameLabel.replace(/\s*\(.*\)\s*/, "").trim() : ""; };
    // 1. läckage: en läckagesensor (moisture, binär) i samma rum som vattenpunkten räknas som täckning
    const leakRoom = new Set();
    for (const [id, s] of Object.entries(S)) if (id.startsWith("binary_sensor.") && s.attributes.device_class === "moisture" && active(id)) { const r = k._entRoom(id); if (r) leakRoom.add(r); }
    for (const p of heatInfo(k).water || []) {
      if (p.room && leakRoom.has(p.room)) continue;
      out.push({ type: "leak", keyName: "lack:" + p.id, text: p.nameLabel, cat: [p.room ? roomN(p.room) : "utomhus", "ingen läckagesensor"].filter(Boolean).join(" · "), obj: p.object, room: p.room });
    }
    // 2. öppningar i modellen utan sensor (oppningar, klickbara, kopplade av admin); "öppnas aldrig" tas bort ur listan
    const hasKey = new Set();
    for (const o of d.openings || []) for (const n of o.object) hasKey.add(n);
    for (const [n, ent] of Object.entries(d.clickable || {})) if (/^(binary_sensor|cover|lock)\./.test(ent)) hasKey.add(n);
    for (const [ent, n] of Object.entries(k._entConn || {})) { const s = S[ent]; if (s && OPENING_DC.has(s.attributes.device_class)) hasKey.add(n); }
    // AX-1: dörrgivare som inte sitter i någon av modellens öppningar – var sitter den? (tryck igen = ångra)
    for (const [id, s] of Object.entries(S)) if (id.startsWith("binary_sensor.") && ["door", "opening"].includes(s.attributes.device_class) && active(id) && (!doorPlaced(k, id) || (this.often && this.often.has(id))))
      out.push({ type: "door", keyName: "dorr:" + id, ent: id, often: doorPlaced(k, id), text: s.attributes.friendly_name || id, reply: (k._doorType || {})[id] || "" });
    for (const n of Object.keys(d.entityList.garageDoor || {}).map((e) => d.entityList.garageDoor[e])) if (n) hasKey.add(n);
    for (const m of (k._entMesh || new Map()).values()) { const u = m.userData; if (u.cat === "opening" && u.p && u.p.modeKey === "opening" && u.p.turnedOn) hasKey.add(u.p.turnedOn); }   // #26 steg 2: magnetkontakt utsatt på öppningen
    this.hasKey = hasKey;   // öppningar med sensor (kameratäckningen skiljer fönster med och utan sensor)
    const not = new Set(this.v.notIsOpened), windowPaneRoom = {};
    for (const r of d.room || []) for (const f of r.windowPane || []) windowPaneRoom[f] = r.id;
    this.notList = [];
    for (const n of [...k._objBox().keys()].filter((x) => ARE_OPENING.test(x)).sort()) {
      if (hasKey.has(n)) continue;
      const room = windowPaneRoom[n] || (k._itemsMiddle(n) && k._roomAt(k._itemsMiddle(n).x, k._itemsMiddle(n).z) || {}).id;
      const sort = /^fonster_sned/.test(n) ? "Takfönster" : /^fonster_/.test(n) ? "Fönster" : /^garageport/.test(n) ? "Garageport" : "Dörr";
      const p = { type: "opening", keyName: n, obj: n, room, text: `${sort}${room ? " i " + roomN(room) : ""}`, cat: "ingen sensor" };
      if (not.has(n)) this.notList.push(p); else out.push(p);
    }
    const openingSort = (a, b) => a.type === "opening" && b.type === "opening" ? a.text.localeCompare(b.text, "sv") || a.obj.localeCompare(b.obj) : 0;
    out.sort(openingSort); this.notList.sort(openingSort);
    // numrera lika namn ("Fönster i Vardagsrum 1, 2 …")
    const num = {}; for (const p of [...out, ...this.notList].filter((x) => x.type === "opening")) num[p.text] = (num[p.text] || 0) + 1;
    const nr = {}; for (const p of [...out, ...this.notList].filter((x) => x.type === "opening")) if (num[p.text] > 1) { nr[p.text] = (nr[p.text] || 0) + 1; p.text += " " + nr[p.text]; }
    // 3. termometrar: rumsgrupper utan termometer och uppvärmda rum utanför rumsgrupperna (lilla toan)
    for (const g of d.roomGroups || []) if (!g.temp) out.push({ type: "thermo", keyName: "termo:" + g.id, text: g.nameLabel, cat: "ingen termometer" + (g.id === "matsal" ? " · här är givarens beslutade plats – sätt en termometer där en vecka först" : ""), room: g.room[0] });
    for (const r of d.room || []) if (!k._roomGroup[r.id] && heatFor(k, this.v, r.id) !== "none") out.push({ type: "thermo", keyName: "termo:" + r.id, text: roomN(r.id), cat: "ingen termometer", room: r.id });
    // 4. termometrar/fukt-/läckagesensorer utan område: kan inte placeras (dörr/fönster sitter oftast på föremål och placeras ändå)
    const sett = new Set();
    for (const [id, s] of Object.entries(S)) {
      const dc = s.attributes.device_class, reg = R[id];
      if (!["temperature", "humidity", "moisture"].includes(dc) || !reg || reg.entity_category || !active(id) || k._entRegion(id)) continue;
      if (reg.platform === "mobile_app" || !reg.device_id || sett.has(reg.device_id)) continue;
      sett.add(reg.device_id);
      const dev = D[reg.device_id] || {}, n = dev.name_by_user || dev.name || s.attributes.friendly_name || id;
      const plantItem = Object.keys(S).some((e) => e.startsWith("sensor.") && (R[e] || {}).device_id === reg.device_id && /soil|jord/i.test(e + (S[e].attributes.device_class || "")));
      out.push({ type: "region", keyName: "omr:" + reg.device_id, ent: id, text: n, cat: plantItem ? "växtsensor (jordfukt) – inte en rumstermometer; ge den ett område i HA" : "saknar område i HA – kan inte placeras i huset" });
    }
    return out;
  },
  draw() {
    const p = this.poster, per = (t) => p.filter((x) => x.type === t), L = per("leak"), Q = per("door"), q = Q.filter((x) => !x.reply).length, O = per("opening"), T = per("thermo"), U = per("region");
    const handle = [["leak", L.length], ["opening", O.length], ["thermo", T.length]].filter(([, n]) => n).map(([t, n]) => `${n} ${n === 1 ? TYPE[t] : plural[t]}`);
    // P1: utan en enda givare i HA är listan det huset behöver, inte en brist i något befintligt
    const S = (this.k._hass && this.k._hass.states) || {}, noneOfSensor = !Object.values(S).some((s) => ["door", "window", "opening", "garage_door", "moisture", "temperature", "motion", "occupancy", "presence", "smoke"].includes(s.attributes.device_class));
    const sam = noneOfSensor ? `<b>Inga givare kopplade än</b>${handle.length ? ` <span class="ovs">· huset behöver ${esc(handle.join(" · "))}</span>` : ""}` : handle.length ? `<b>Saknas: ${handle.join(" · ")}</b>` : "<b>Inga sensorer saknas</b>";
    const entry = (x) => `<li><button type="button" class="ovpost" data-act="entry" data-n="${esc(x.keyName)}">${esc(x.text)}<span class="kat">${esc(x.cat)}</span></button>` +
      (x.type === "opening" ? `<button type="button" data-act="not" data-n="${esc(x.keyName)}" aria-label="Öppnas aldrig: ${esc(x.text)}">Öppnas aldrig</button>` : "") + "</li>";
    const door = (x) => `<li><span class="ovpost">${esc(x.text)}<span class="kat">${x.reply ? "tryck på valet igen för att ångra" : x.often ? "står ofta öppen länge – är det en innerdörr?" : "innerdörrar ger aldrig varning"}</span></span><span role="group" aria-label="Var sitter ${esc(x.text)}?">` +
      Object.entries(DOOR_CHOICE).map(([v, t]) => `<button type="button" data-act="door" data-n="${esc(x.ent)}" data-v="${v}" aria-pressed="${x.reply === v}">${t}</button>`).join("") + "</span></li>";
    const group = (heading, l, tips) => (l.length ? `<li class="ovs"><b>${heading} (${l.length})</b>${tips ? " – " + tips : ""}</li>${l.map(entry).join("")}` : "");
    let html = ICON + `<span class="ovt">Sensorplanering ${sam}${q ? ` <b>· ${q} dörrgivare utan plats</b>` : ""}</span>` +
      `<span class="ovk">${p.length ? `<button type="button" data-act="3d" aria-pressed="${this.show3d}">Visa i 3D</button>` : ""}<button type="button" data-act="cctv" aria-pressed="${this.cctvOn}">Kameratäckning</button><button type="button" data-act="touch" aria-pressed="${this.touchOn}">Rörelsetäckning</button></span>` +
      (this.cctvOn ? this.cctvHtml() : "") + (this.touchOn ? this.touchHtml() : "") +
      `<details class="ovlista"${this.open ? " open" : ""}><summary>Lista att handla efter</summary><ul>` +
      (Q.length ? `<li class="ovs"><b>Var sitter dörrgivaren? (${Q.length})</b> – svaret gäller alla skärmar</li>${Q.map(door).join("")}` : "") +
      group("1. Läckage", L, "vattenpunkter utan läckagesensor; viktigast") +
      group("2. Öppningar som saknar sensor", O, "märk dem som aldrig öppnas så försvinner de") +
      group("3. Termometrar", T, "") +
      group("Sensorer utan område i HA", U, "termometrar och fuktgivare kan inte placeras förrän de får ett område i HA") + `</ul>`;
    if (this.notList.length) html += `<button type="button" data-act="visaEj" aria-expanded="${this.showNot}">${this.showNot ? "Göm" : "Visa"} öppningar som aldrig öppnas (${this.notList.length})</button>` +
      (this.showNot ? `<ul>${this.notList.map((x) => `<li><button type="button" class="ovpost" data-act="entry" data-n="${esc(x.keyName)}">${esc(x.text)}<span class="kat">öppnas aldrig – ingen sensor behövs</span></button><button type="button" data-act="ejAv" data-n="${esc(x.keyName)}" aria-label="Ångra öppnas aldrig: ${esc(x.text)}">Ångra</button></li>`).join("")}</ul>` : "");
    html += `<p class="ovs">Tryck på en rad för att flyga dit. Markörerna i 3D: L = läckage, F = fönster/dörr, T = termometer.</p></details>`;
    if (html === this.html) return;
    const current = this.k.shadowRoot.activeElement, focus = current && this.indoor.contains(current) ? (current.dataset.act || current.tagName) + "|" + (current.dataset.n || "") : null;
    this.indoor.innerHTML = html; this.html = html;
    if (focus) { const el = [...this.indoor.querySelectorAll("button,summary")].find((x) => (x.dataset.act || x.tagName) + "|" + (x.dataset.n || "") === focus) || this.indoor.querySelector("summary"); if (el) el.focus(); }
  },
  point(x) {
    const k = this.k;
    if (x.obj) { const c = k._itemsMiddle(x.obj); if (c) return c.clone(); }
    if (x.room) return k._roomMiddle(x.room);
    if (x.ent) return k._entPoint(x.ent);
    return null;
  },
  notify,
  async click(e) {
    const b = button(e, this.rad); if (!b) return;
    const a = b.dataset.act, n = b.dataset.n;
    if (a === "cctv") {
      this.cctvOn = !this.cctvOn; clearInterval(this.cctvTm);
      if (this.cctvOn) { this.cctvTally(); this.cctvTm = setInterval(() => this.cctvCheck(), 3000); } else { this.cctvNr++; this.cctvRes = null; this.cctvPr = null; this.cctvTakeAway(); } this.html = null; this.draw(); if (!this.cctvOn) this.notify("Kameratäckningen är avstängd."); return; }
    if (a === "touch") {
      this.touchOn = !this.touchOn; clearInterval(this.touchTm);
      if (this.touchOn) { this.touchCheck(true); this.touchTm = setInterval(() => this.touchCheck(), 3000); } else { this.touchRes = null; this.touchSig = null; this.touchTakeAway(); }
      this.html = null; this.draw(); this.notify(this.touchOn ? "Rörelsetäckningen visas." : "Rörelsetäckningen är borta."); return;
    }
    if (a === "rorPost") { const x = this.touchEntries && this.touchEntries[n]; if (x) this.k._flyTo(x[0], x[1], 10); return; }
    if (a === "kamPost") { const x = this.cctvEntries && this.cctvEntries[n]; if (x) this.k._flyTo(x[0], x[1], 12); return; }
    if (a === "entry") { const x = [...this.poster, ...this.notList].find((q) => q.keyName === n), p = x && this.point(x); if (p) this.k._flyTo(p.x, p.z, 10); else if (x && x.ent) this.k._moreInfo(x.ent); }
    else if (a === "3d") { this.show3d = !this.show3d; if (this.show3d) this.cursors(); else this.takeAway(); this.html = null; this.draw(); this.notify(this.show3d ? "Markörerna visas i 3D." : "Markörerna är borta."); }
    else if (a === "door") {
      const x = this.poster.find((y) => y.ent === n), v = x && x.reply === b.dataset.v ? null : b.dataset.v;
      try { await doorSave(this.k, n, v); this.notify(v ? `Sparat: ${DOOR_CHOICE[v].toLowerCase()} (för alla skärmar).` : "Ångrat – modellen avgör igen."); } catch (err) { this.notify(saverError(err)); }
      this.html = null; this.update(this.k._hassLive || this.k._hass, true);
    }
    else if (a === "visaEj") { this.showNot = !this.showNot; this.html = null; this.draw(); }
    else if (a === "not" || a === "ejAv") {
      try { this.v = await saveHeat(this.k, (v) => { const s = new Set(v.notIsOpened); a === "not" ? s.add(n) : s.delete(n); v.notIsOpened = [...s]; }); this.notify(a === "not" ? "Märkt: öppnas aldrig (för alla skärmar)." : "Öppningen är tillbaka i listan."); }
      catch (err) { this.notify(saverError(err)); }
      this.html = null; this.update(this.k._hassLive || this.k._hass, true);
    }
  },
  cursors() {
    const k = this.k; if (!k._scen) return;
    this.takeAway();
    this.grp = new THREE.Group(); this.grp.name = "sensorplanering";
    const usr = new Map();
    for (const x of this.poster) {
      if (!GROUND[x.type]) continue;
      const v = this.point(x); if (!v) continue;
      const keyName = v.x.toFixed(1) + "," + v.z.toFixed(1), i = usr.get(keyName) || 0; usr.set(keyName, i + 1);
      const sp = cursor(...GROUND[x.type]); sp.position.set(v.x, Math.max(v.y, 1.0) + 0.6 + i * 1.0, v.z); sp.name = "saknas_" + x.keyName;
      this.grp.add(sp);
    }
    k._scen.add(this.grp); k._drawNow();
  },
  takeAway() { if (this.grp) { release(this.grp); this.grp = null; this.k._drawNow(); } },
  // ---------- kameratäckning (fas 4b): beräkningen i fn/kamtack.js laddas först när admin trycker ----------
  async cctvTally() {
    const k = this.k, nr = ++this.cctvNr;
    this.cctvPr = 0; this.cctvError = null; this.cctvRes = null; this.html = null; this.draw();
    try {
      this.cctvMod = this.cctvMod || await import("./kamtack.js");
      let t = performance.now();
      const res = await this.cctvMod.calculate(k, this.hasKey || new Set(), async (pr) => {
        if (performance.now() - t > 12) {
          const p = Math.round(pr * 100); if (p - this.cctvPr >= 10) { this.cctvPr = p; this.html = null; this.draw(); }
          await new Promise((r) => setTimeout(r, 0)); t = performance.now();
        }
        return this.cctvOn && nr === this.cctvNr && !this.stopped;
      });
      if (!res || nr !== this.cctvNr || !this.cctvOn) return;
      this.cctvRes = res; this.cctvSig = this.cctvMod.cameraSig(k); this.cctvPr = null;
      this.html = null; this.draw(); this.cctvDraw();
      this.notify("Kameratäckningen är klar.");
    } catch (e) {
      console.error("sg-hus-3d: kameratäckningen", e);
      if (nr === this.cctvNr) { this.cctvPr = null; this.cctvError = "Kameratäckningen kunde inte räknas."; this.html = null; this.draw(); }
    }
  },
  // en kamera har flyttats/riktats (Kameror → Placering sparar i kort._kamLage) → räkna om; billig jämförelse av fyra kameror
  cctvCheck() { if (this.cctvOn && this.cctvMod && this.cctvRes && this.cctvMod.cameraSig(this.k) !== this.cctvSig) this.cctvTally(); },
  cctvHtml() {
    const r = this.cctvRes, poster = this.cctvEntries = {};
    let h = `<details class="ovlista" data-d="cctv"${this.cctvOpen ? " open" : ""}><summary>Kameratäckning – vad ingen kamera ser</summary>`;
    if (this.cctvError) return h + `<p class="ovs">${esc(this.cctvError)}</p></details>`;
    if (!r) return h + `<p class="ovs">Räknar kameratäckningen … ${this.cctvPr || 0} %</p></details>`;
    const pct = (x) => Math.round(x * 100) + " %", st = (m) => (m.num ? `syns av ${m.num} ${m.num === 1 ? "kamera" : "kameror"} (${m.cameras.join(", ")})` : "syns av 0 kameror");
    const rad = (keyName, fly, text, cat) => { poster[keyName] = fly; return `<li><button type="button" class="ovpost" data-act="kamPost" data-n="${esc(keyName)}">${esc(text)}<span class="kat">${esc(cat)}</span></button></li>`; };
    const group = (heading, rows, tips) => (rows.length ? `<li class="ovs"><b>${heading}</b>${tips ? " – " + tips : ""}</li>` + rows.join("") : "");
    const per = (t) => r.goal.filter((m) => m.type === t), doors = per("door").sort((a, b) => a.num - b.num || a.text.localeCompare(b.text, "sv"));
    const windowPaneWithout = per("windowPaneWithout").filter((m) => !m.num), windowPaneWith = per("windowPane").filter((m) => !m.num).length, door0 = doors.filter((m) => !m.num).length;
    h += r.guess.length ? `<p class="ovs"><b>Platserna är gissningar</b> för ${esc(r.guess.join(", "))}. Flytta och rikta dem under Kameror → Placering, så räknas täckningen om.</p>`
      : `<p class="ovs">Räknat från kamerornas sparade platser.</p>`;
    h += `<p class="ovs">PTZ räknas med dagens riktning. Träd, buskar och möbler skymmer inte, och mörker räknas inte.</p>`;
    h += `<p><b>Tomten: ${pct(r.outdoor ? r.en / r.outdoor : 0)} syns av minst en kamera, ${pct(r.outdoor ? r.two / r.outdoor : 0)} av två.</b> ${door0 ? `${door0} av ${doors.length} ytterdörrar och portar syns inte.` : "Alla ytterdörrar och portar syns."}</p><ul>`;
    h += group(`1. Ytterdörrar och portar (${door0} av ${doors.length} syns inte)`, doors.map((m) => rad("m:" + m.keyName, m.fly, m.text, st(m))), "");
    h += group(`2. Fönster utan sensor och utan kamera (${windowPaneWithout.length})`, windowPaneWithout.map((m) => rad("m:" + m.keyName, m.fly, m.text, "ingen sensor · syns av 0 kameror")), windowPaneWith ? `dessutom ${windowPaneWith} fönster med sensor som ingen kamera ser` : "");
    h += group("3. Vägen från gatan", per("road").map((m) => rad("m:" + m.keyName, m.fly, m.text, `${pct(m.share)} syns` + (m.cameras.length ? ` (${m.cameras.join(", ")})` : ""))), "");
    h += group("4. Bil, garage, förråd, spabad och klipparens station", per("items").map((m) => rad("m:" + m.keyName, m.fly, m.text, st(m))), "");
    h += group("Förslag på nya kameror", r.suggestion.map((f, i) => {
      const fon = f.tacker.filter((m) => /^fonster/.test(m.type)).length, nameLabel = f.tacker.filter((m) => !/^fonster/.test(m.type)).map((m) => m.text);
      if (fon) nameLabel.splice(Math.min(nameLabel.length, f.tacker.filter((m) => m.type === "door").length), 0, `${fon} fönster`);
      const show = nameLabel.slice(0, 5).join(", ") + (nameLabel.length > 5 ? ` och ${nameLabel.length - 5} till` : "");
      const cover = [show, f.cells ? `${f.cells} m² tomt` : ""].filter(Boolean).join(" + ");
      return rad("f:" + i, f.modeKey, `Förslag ${i + 1}: ${f.facade} fasaden vid ${f.room}`, `${number(f.height)} m upp, riktad mot ${f.against} – täcker ${cover || "lite"} som ingen kamera ser i dag`);
    }), "PTZ 90°, 14 m; förslag 2 räknar med att förslag 1 redan finns");
    return h + `</ul><p class="ovs">I 3D: rött med kryss = ingen kamera, gult = en, grönt med prick = två eller fler. Siffran på dörrar, fönster och föremål = antal kameror. Tryck på en rad för att flyga dit.</p></details>`;
  },
  cctvDraw() {
    const k = this.k, r = this.cctvRes; if (!k._scen || !r) return;
    this.cctvTakeAway();
    const g = this.cctvGrp = new THREE.Group(); g.name = "kameratackning";
    if (r.grid) {   // rutnätet som en canvas på marken: form + färg (kryss = 0, slät = 1, prick = 2+)
      const G = r.grid, P = 16, c = document.createElement("canvas"); c.width = G.nx * P; c.height = G.nz * P;
      const x = c.getContext("2d");
      for (let j = 0; j < G.nz; j++) for (let i = 0; i < G.nx; i++) {
        const a = G.num[j * G.nx + i]; if (a < 0) continue;
        const px = i * P, py = j * P;
        x.fillStyle = a === 0 ? "rgba(230,60,60,0.4)" : a === 1 ? "rgba(255,180,30,0.45)" : "rgba(50,200,110,0.45)"; x.fillRect(px + 1, py + 1, P - 2, P - 2);
        if (a === 0) { x.strokeStyle = "rgba(255,255,255,0.6)"; x.lineWidth = 1.5; x.beginPath(); x.moveTo(px + 4, py + 4); x.lineTo(px + P - 4, py + P - 4); x.moveTo(px + P - 4, py + 4); x.lineTo(px + 4, py + P - 4); x.stroke(); }
        else if (a >= 2) { x.fillStyle = "rgba(255,255,255,0.85)"; x.beginPath(); x.arc(px + P / 2, py + P / 2, 2.5, 0, Math.PI * 2); x.fill(); }
      }
      const tex = character(c); tex.magFilter = THREE.NearestFilter;
      const geo = new THREE.PlaneGeometry(G.nx * G.step, G.nz * G.step); geo.rotateX(-Math.PI / 2);
      const m = decal(geo, tex);
      m.position.set(G.x0 + G.nx * G.step / 2, G.level + 0.04, G.z0 + G.nz * G.step / 2); m.renderOrder = 6; g.add(m);
    }
    const colour = (a) => (a === 0 ? "#ff5a5a" : a === 1 ? "#ffb020" : "#3ddc84");
    for (const m of r.goal) {
      if (m.type === "road" || (m.type === "windowPane" && m.num)) continue;
      const sp = cursor(String(m.num), colour(m.num)), p = m.pkt[0];
      sp.scale.setScalar(m.type === "door" || m.type === "items" ? 0.8 : 0.6); sp.position.set(m.fly[0], m.type === "items" ? p.y + 0.9 : 2.5, m.fly[1]); sp.name = "kamtack_" + m.keyName; g.add(sp);
    }
    r.suggestion.forEach((f, i) => {
      const sp = textSign([`+ Förslag ${i + 1}`], { width: 360, height: 96, scale: 1.8, frame: "#4fd1ff" }); sp.position.set(f.modeKey[0], f.height + 0.7, f.modeKey[1]); sp.name = "kamforslag_" + i; g.add(sp);
      const dx = f.goal[0] - f.modeKey[0], dz = f.goal[1] - f.modeKey[1], L = Math.hypot(dx, dz) || 1, level = (r.grid && r.grid.level) || 0;
      const lin = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(f.modeKey[0], f.height, f.modeKey[1]), new THREE.Vector3(f.modeKey[0] + dx / L * 5, level + 0.1, f.modeKey[1] + dz / L * 5)]), new THREE.LineBasicMaterial({ color: 0x4fd1ff, toneMapped: false }));
      g.add(lin);
    });
    k._scen.add(g); k._drawNow();
  },
  // ---------- rörelsetäckning (fas 5): fn/rortack.js laddas först när admin trycker; räknas om när sensorerna eller utkastet ändras ----------
  async touchCheck(force) {
    if (!this.touchOn || this.stopped) return;
    try {
      this.touchMod = this.touchMod || await import("./rortack.js");
      const h = this.k._hassLive || this.k._hass; if (!h || !this.touchOn || this.stopped) return;
      const sig = this.touchMod.signatur(this.touchMod.touchSensors(this.k, h));
      if (!force && sig === this.touchSig) return;
      this.touchSig = sig; this.touchRes = this.touchMod.calculate(this.k, h); this.touchError = null;
      this.touchTakeAway(); this.touchGrp = this.touchMod.drawFloor(this.touchRes); this.k._scen.add(this.touchGrp); this.k._drawNow();
    } catch (e) { console.error("sg-hus-3d: rörelsetäckningen", e); this.touchError = "Rörelsetäckningen kunde inte räknas."; }
    this.html = null; this.draw();
  },
  touchHtml() {
    const r = this.touchRes, poster = this.touchEntries = {};
    let h = `<details class="ovlista" data-d="touch"${this.touchOpen ? " open" : ""}><summary>Rörelsetäckning – var ingen rörelsesensor ser inne</summary>`;
    if (this.touchError) return h + `<p class="ovs">${esc(this.touchError)}</p></details>`;
    if (!r) return h + `<p class="ovs">Räknar …</p></details>`;
    const pct = (x) => Math.round(x * 100) + " %", rad = (keyName, fly, text, cat) => { poster[keyName] = fly; return `<li><button type="button" class="ovpost" data-act="rorPost" data-n="${esc(keyName)}">${esc(text)}<span class="kat">${esc(cat)}</span></button></li>`; };
    const middle = (x) => [(x.box[0] + x.box[2]) / 2, (x.box[1] + x.box[3]) / 2], plan = r.sensors.some((s) => s.planned);
    const without = r.room.filter((x) => x.share === 0).sort((a, b) => b.surface - a.surface), part = r.room.filter((x) => x.share > 0 && x.share < 0.95).sort((a, b) => a.share - b.share), whole = r.room.filter((x) => x.share >= 0.95);
    const real = r.sensors.filter((s) => !s.planned);
    h += `<p><b>Huset: ${pct(r.share)} av golvytan ser en rörelsesensor${plan ? `, ${pct(r.sharePlan)} med de planerade` : ""}.</b> ${without.length} av ${r.room.length} rum har ingen.</p>`;
    h += `<p class="ovs">Räckvidd som cirkel (rörelse 7 m, närvaro 5 m) inom rummet och rum i samma rumsgrupp – riktning, möbler och väggar mellan rummen räknas inte. ${real.filter((s) => s.approx).length ? "Sensorer utan plats i Visa: räknas från rummets mitt (dra dem rätt under Visa: → Rörelse → Flytta)." : ""} Kamerornas rörelse räknas inte här (se Kameratäckning).</p><ul>`;
    const gr = (heading, l) => (l.length ? `<li class="ovs"><b>${heading}</b></li>` + l.join("") : "");
    const plantext = (x) => (x.plannedOnes.length ? ` · med planerad: ${pct(x.sharePlan)}` : "");
    h += gr(`1. Rum utan rörelsesensor (${without.length})`, without.map((x) => rad("r:" + x.id, middle(x), x.nameLabel, `${Math.round(x.surface)} m² · ingen sensor ser${plantext(x)}`)));
    h += gr(`2. Delvis täckta (${part.length})`, part.map((x) => rad("r:" + x.id, middle(x), x.nameLabel, `${pct(x.share)} täckt · ${[...x.custom, ...x.neighbours].join(", ")}${plantext(x)}`)));
    h += gr(`3. Täckta (${whole.length})`, whole.map((x) => rad("r:" + x.id, middle(x), x.nameLabel, [...x.custom, ...x.neighbours].join(", "))));
    h += gr("Sensorer", r.sensors.map((s) => rad("s:" + s.id, s.p ? [s.p.x, s.p.z] : [0, 0], s.nameLabel, `${s.type}, ${s.range} m${s.room ? "" : s.planned ? " · utomhus – räknas inte (täckningen gäller inne)" : " · utan rum i HA – räknas inte"}${s.approx && !s.planned ? " · plats ungefärlig" : ""}`)));
    return h + `</ul><p class="ovs">I 3D: rött med kryss = ingen sensor ser, grönt med prick = en sensor ser, cyan med ring = bara en planerad sensor ser. Lägg planerade sensorer under Planering → Tänk om → Lägg till.</p></details>`;
  },
  touchTakeAway() { if (this.touchGrp) { release(this.touchGrp); this.touchGrp = null; if (this.k) this.k._drawNow(); } },
  cctvTakeAway() { if (this.cctvGrp) { release(this.cctvGrp); this.cctvGrp = null; if (this.k) this.k._drawNow(); } },
  stop() {
    clearTimeout(this.tm); clearTimeout(this.stm);
    this.stopped = true; if (!this.k) return;
    this.cctvNr++; clearInterval(this.cctvTm); this.cctvTakeAway(); clearInterval(this.touchTm); this.touchTakeAway(); this.takeAway(); this.k._ovTakeAway("sensors"); this.k._drawNow();
  },
};
