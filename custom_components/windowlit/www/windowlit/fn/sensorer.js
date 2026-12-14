// Sensorplanering (PLAN-3D fas 3b.5, bara admin): var huset saknar sensorer – i en lista "Saknas" att handla efter och i 3D.
// Prioritet: läckage (vattenpunkter i hus.json omgivning.varme.vatten) → öppningar utan dörr/fönster-sensor (admin märker
// "öppnas aldrig" → sg_varme.ejOppnas) → rum utan termometer → enheter utan område. Känsligt (visar var larmgivare saknas)
// – därför admin-only (funktionen startas aldrig för andra). Bara läsning; inget styrs.
import { knapp, esc, tal, data, meddela, textSkylt, frigor, THREE, ovStatus, ovInne, tecken, sprite, duk, strypt, dekal } from "../oversikt.js";
import { dorrPlacerad, dorrLas, dorrSpara, DORR_VAL } from "./dorrtyp.js";   // AX-1
import { lasVarme, sparaVarme, sparFel, varmeFor, varmeInfo, normal } from "./varme.js";

const OPPNING_DC = new Set(["door", "window", "opening", "garage_door"]);
const ARE_OPPNING = /^(fonster_|altandorr_|dorr_ute_|ytterdorr$|garageport_)/;
const IKON = '<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7m1 10h-2v-2H9V8h2V6h2v2h2v2h-2z"/></svg>';
const TYP = { lack: "läckagesensor", oppning: "dörr/fönster-sensor", termo: "termometer", omrade: "" };
const plural = { lack: "läckagesensorer", oppning: "dörr/fönster-sensorer", termo: "termometrar" };

// markör: ring med en bokstav (form + text, inte bara färg): L = läckage, F = fönster/dörr, T = termometer
function markor(bokstav, farg) {
  const c = duk();
  const x = c.getContext("2d");
  x.beginPath(); x.arc(64, 64, 52, 0, Math.PI * 2); x.fillStyle = "rgba(20,26,46,0.92)"; x.fill();
  x.lineWidth = 9; x.setLineDash([16, 9]); x.strokeStyle = farg; x.stroke(); x.setLineDash([]);
  x.fillStyle = "#ffffff"; x.font = "bold 66px system-ui,sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(bokstav, 64, 68);
  const tex = tecken(c);
  const sp = sprite(tex);
  sp.renderOrder = 25; sp.scale.set(0.95, 0.95, 1);
  return sp;
}
const MARK = { lack: ["L", "#6fb6ff"], oppning: ["F", "#ffb020"], termo: ["T", "#ff8a5c"] };

export default {
  async start(ctx) {
    if (!ctx.admin) return;   // andra försvarslinjen: funktionen är admin-only (visar var larmgivare saknas)
    this.k = ctx.kort; this.rad = this.k._ovRad("sensorer");
    this.inne = ovInne();
    this.statusEl = ovStatus();
    this.rad.append(this.inne, this.statusEl);
    this.visa3d = false; this.oppen = false; this.visaEj = false; this.v = normal(null);
    this.rad.addEventListener("click", (e) => this.klick(e));
    this.rad.addEventListener("toggle", (e) => { if (e.target.tagName !== "DETAILS") return; if (e.target.dataset.d === "kam") this.kamOppen = e.target.open; else if (e.target.dataset.d === "ror") this.rorOppen = e.target.open; else this.oppen = e.target.open; }, true);
    this.kamPa = false; this.kamOppen = true; this.kamNr = 0; this.rorPa = false; this.rorOppen = true;
    try { this.v = await lasVarme(this.k); } catch (e) { this.fel = "Kunde inte läsa märkningarna i HA – alla öppningar visas."; }
    try { if (!this.k._entKopp) this.k._entKopp = (await this.k._lasa("sg_enheter_koppling")) || {}; } catch (e) { this.k._fel("sensorernas kopplingar", e); }
    await dorrLas(this.k);
    if (this.fel) this.meddela("");
    this.uppdatera(this.k._hassLive || this.k._hass, true);
  },
  uppdatera(h, tvinga) {
    if (!this.k) return;
    h = this.k._hassLive || h;   // planeringen gäller nu, inte vald tid i Tidsresan
    if (this.stoppad || !this.k || !h || !h.states || !this.k._scen) return;
    if (strypt(this, h, tvinga, 5000)) return;
    this.poster = this.kontroll(h);
    this.rita();
    const sig = this.poster.map((x) => x.nyckel).join("|");
    if (this.visa3d && sig !== this.markSig) this.markorer();
    this.markSig = sig;
  },
  kontroll(h) {
    const k = this.k, d = k._data, S = h.states, R = h.entities || {}, D = h.devices || {}, ut = [];
    const aktiv = (id) => { const r = R[id]; return !(r && (r.hidden || r.hidden_by || r.disabled_by)); };
    const rumAv = (id) => (k._rum || []).find((r) => r.id === id);
    const rumN = (id) => { const r = rumAv(id); return r ? r.namn.replace(/\s*\(.*\)\s*/, "").trim() : ""; };
    // 1. läckage: en läckagesensor (moisture, binär) i samma rum som vattenpunkten räknas som täckning
    const lackRum = new Set();
    for (const [id, s] of Object.entries(S)) if (id.startsWith("binary_sensor.") && s.attributes.device_class === "moisture" && aktiv(id)) { const r = k._entRum(id); if (r) lackRum.add(r); }
    for (const p of varmeInfo(k).vatten || []) {
      if (p.rum && lackRum.has(p.rum)) continue;
      ut.push({ typ: "lack", nyckel: "lack:" + p.id, text: p.namn, kat: [p.rum ? rumN(p.rum) : "utomhus", "ingen läckagesensor"].filter(Boolean).join(" · "), obj: p.objekt, rum: p.rum });
    }
    // 2. öppningar i modellen utan sensor (oppningar, klickbara, kopplade av admin); "öppnas aldrig" tas bort ur listan
    const har = new Set();
    for (const o of d.oppningar || []) for (const n of o.objekt) har.add(n);
    for (const [n, ent] of Object.entries(d.klickbara || {})) if (/^(binary_sensor|cover|lock)\./.test(ent)) har.add(n);
    for (const [ent, n] of Object.entries(k._entKopp || {})) { const s = S[ent]; if (s && OPPNING_DC.has(s.attributes.device_class)) har.add(n); }
    // AX-1: dörrgivare som inte sitter i någon av modellens öppningar – var sitter den? (tryck igen = ångra)
    for (const [id, s] of Object.entries(S)) if (id.startsWith("binary_sensor.") && ["door", "opening"].includes(s.attributes.device_class) && aktiv(id) && !dorrPlacerad(k, id))
      ut.push({ typ: "dorr", nyckel: "dorr:" + id, ent: id, text: s.attributes.friendly_name || id, svar: (k._dorrTyp || {})[id] || "" });
    for (const n of Object.keys(d.entiteter.garageport || {}).map((e) => d.entiteter.garageport[e])) if (n) har.add(n);
    for (const m of (k._entMesh || new Map()).values()) { const u = m.userData; if (u.kat === "oppning" && u.p && u.p.lage === "oppning" && u.p.pa) har.add(u.p.pa); }   // #26 steg 2: magnetkontakt utsatt på öppningen
    this.har = har;   // öppningar med sensor (kameratäckningen skiljer fönster med och utan sensor)
    const ej = new Set(this.v.ejOppnas), fonsterRum = {};
    for (const r of d.rum || []) for (const f of r.fonster || []) fonsterRum[f] = r.id;
    this.ejLista = [];
    for (const n of [...k._objBox().keys()].filter((x) => ARE_OPPNING.test(x)).sort()) {
      if (har.has(n)) continue;
      const rum = fonsterRum[n] || (k._foremalMitt(n) && k._rumVid(k._foremalMitt(n).x, k._foremalMitt(n).z) || {}).id;
      const sort = /^fonster_sned/.test(n) ? "Takfönster" : /^fonster_/.test(n) ? "Fönster" : /^garageport/.test(n) ? "Garageport" : "Dörr";
      const p = { typ: "oppning", nyckel: n, obj: n, rum, text: `${sort}${rum ? " i " + rumN(rum) : ""}`, kat: "ingen sensor" };
      if (ej.has(n)) this.ejLista.push(p); else ut.push(p);
    }
    const oppSort = (a, b) => a.typ === "oppning" && b.typ === "oppning" ? a.text.localeCompare(b.text, "sv") || a.obj.localeCompare(b.obj) : 0;
    ut.sort(oppSort); this.ejLista.sort(oppSort);
    // numrera lika namn ("Fönster i Vardagsrum 1, 2 …")
    const ant = {}; for (const p of [...ut, ...this.ejLista].filter((x) => x.typ === "oppning")) ant[p.text] = (ant[p.text] || 0) + 1;
    const nr = {}; for (const p of [...ut, ...this.ejLista].filter((x) => x.typ === "oppning")) if (ant[p.text] > 1) { nr[p.text] = (nr[p.text] || 0) + 1; p.text += " " + nr[p.text]; }
    // 3. termometrar: rumsgrupper utan termometer och uppvärmda rum utanför rumsgrupperna (lilla toan)
    for (const g of d.rumgrupper || []) if (!g.temp) ut.push({ typ: "termo", nyckel: "termo:" + g.id, text: g.namn, kat: "ingen termometer" + (g.id === "matsal" ? " · här är givarens beslutade plats – sätt en termometer där en vecka först" : ""), rum: g.rum[0] });
    for (const r of d.rum || []) if (!k._rumGrupp[r.id] && varmeFor(k, this.v, r.id) !== "ingen") ut.push({ typ: "termo", nyckel: "termo:" + r.id, text: rumN(r.id), kat: "ingen termometer", rum: r.id });
    // 4. termometrar/fukt-/läckagesensorer utan område: kan inte placeras (dörr/fönster sitter oftast på föremål och placeras ändå)
    const sett = new Set();
    for (const [id, s] of Object.entries(S)) {
      const dc = s.attributes.device_class, reg = R[id];
      if (!["temperature", "humidity", "moisture"].includes(dc) || !reg || reg.entity_category || !aktiv(id) || k._entOmrade(id)) continue;
      if (reg.platform === "mobile_app" || !reg.device_id || sett.has(reg.device_id)) continue;
      sett.add(reg.device_id);
      const dev = D[reg.device_id] || {}, n = dev.name_by_user || dev.name || s.attributes.friendly_name || id;
      const vaxt = Object.keys(S).some((e) => e.startsWith("sensor.") && (R[e] || {}).device_id === reg.device_id && /soil|jord/i.test(e + (S[e].attributes.device_class || "")));
      ut.push({ typ: "omrade", nyckel: "omr:" + reg.device_id, ent: id, text: n, kat: vaxt ? "växtsensor (jordfukt) – inte en rumstermometer; ge den ett område i HA" : "saknar område i HA – kan inte placeras i huset" });
    }
    return ut;
  },
  rita() {
    const p = this.poster, per = (t) => p.filter((x) => x.typ === t), L = per("lack"), Q = per("dorr"), q = Q.filter((x) => !x.svar).length, O = per("oppning"), T = per("termo"), U = per("omrade");
    const handla = [["lack", L.length], ["oppning", O.length], ["termo", T.length]].filter(([, n]) => n).map(([t, n]) => `${n} ${n === 1 ? TYP[t] : plural[t]}`);
    // P1: utan en enda givare i HA är listan det huset behöver, inte en brist i något befintligt
    const S = (this.k._hass && this.k._hass.states) || {}, ingaGivare = !Object.values(S).some((s) => ["door", "window", "opening", "garage_door", "moisture", "temperature", "motion", "occupancy", "presence", "smoke"].includes(s.attributes.device_class));
    const sam = ingaGivare ? `<b>Inga givare kopplade än</b>${handla.length ? ` <span class="ovs">· huset behöver ${esc(handla.join(" · "))}</span>` : ""}` : handla.length ? `<b>Saknas: ${handla.join(" · ")}</b>` : "<b>Inga sensorer saknas</b>";
    const post = (x) => `<li><button type="button" class="ovpost" data-act="post" data-n="${esc(x.nyckel)}">${esc(x.text)}<span class="kat">${esc(x.kat)}</span></button>` +
      (x.typ === "oppning" ? `<button type="button" data-act="ej" data-n="${esc(x.nyckel)}" aria-label="Öppnas aldrig: ${esc(x.text)}">Öppnas aldrig</button>` : "") + "</li>";
    const dorr = (x) => `<li><span class="ovpost">${esc(x.text)}<span class="kat">${x.svar ? "tryck på valet igen för att ångra" : "innerdörrar ger aldrig varning"}</span></span><span role="group" aria-label="Var sitter ${esc(x.text)}?">` +
      Object.entries(DORR_VAL).map(([v, t]) => `<button type="button" data-act="dorr" data-n="${esc(x.ent)}" data-v="${v}" aria-pressed="${x.svar === v}">${t}</button>`).join("") + "</span></li>";
    const grupp = (rubrik, l, tips) => (l.length ? `<li class="ovs"><b>${rubrik} (${l.length})</b>${tips ? " – " + tips : ""}</li>${l.map(post).join("")}` : "");
    let html = IKON + `<span class="ovt">Sensorplanering ${sam}${q ? ` <b>· ${q} dörrgivare utan plats</b>` : ""}</span>` +
      `<span class="ovk">${p.length ? `<button type="button" data-act="3d" aria-pressed="${this.visa3d}">Visa i 3D</button>` : ""}<button type="button" data-act="kam" aria-pressed="${this.kamPa}">Kameratäckning</button><button type="button" data-act="ror" aria-pressed="${this.rorPa}">Rörelsetäckning</button></span>` +
      (this.kamPa ? this.kamHtml() : "") + (this.rorPa ? this.rorHtml() : "") +
      `<details class="ovlista"${this.oppen ? " open" : ""}><summary>Lista att handla efter</summary><ul>` +
      (Q.length ? `<li class="ovs"><b>Var sitter dörrgivaren? (${Q.length})</b> – svaret gäller alla skärmar</li>${Q.map(dorr).join("")}` : "") +
      grupp("1. Läckage", L, "vattenpunkter utan läckagesensor; viktigast") +
      grupp("2. Öppningar som saknar sensor", O, "märk dem som aldrig öppnas så försvinner de") +
      grupp("3. Termometrar", T, "") +
      grupp("Sensorer utan område i HA", U, "termometrar och fuktgivare kan inte placeras förrän de får ett område i HA") + `</ul>`;
    if (this.ejLista.length) html += `<button type="button" data-act="visaEj" aria-expanded="${this.visaEj}">${this.visaEj ? "Göm" : "Visa"} öppningar som aldrig öppnas (${this.ejLista.length})</button>` +
      (this.visaEj ? `<ul>${this.ejLista.map((x) => `<li><button type="button" class="ovpost" data-act="post" data-n="${esc(x.nyckel)}">${esc(x.text)}<span class="kat">öppnas aldrig – ingen sensor behövs</span></button><button type="button" data-act="ejAv" data-n="${esc(x.nyckel)}" aria-label="Ångra öppnas aldrig: ${esc(x.text)}">Ångra</button></li>`).join("")}</ul>` : "");
    html += `<p class="ovs">Tryck på en rad för att flyga dit. Markörerna i 3D: L = läckage, F = fönster/dörr, T = termometer.</p></details>`;
    if (html === this.html) return;
    const akt = this.k.shadowRoot.activeElement, fokus = akt && this.inne.contains(akt) ? (akt.dataset.act || akt.tagName) + "|" + (akt.dataset.n || "") : null;
    this.inne.innerHTML = html; this.html = html;
    if (fokus) { const el = [...this.inne.querySelectorAll("button,summary")].find((x) => (x.dataset.act || x.tagName) + "|" + (x.dataset.n || "") === fokus) || this.inne.querySelector("summary"); if (el) el.focus(); }
  },
  punkt(x) {
    const k = this.k;
    if (x.obj) { const c = k._foremalMitt(x.obj); if (c) return c.clone(); }
    if (x.rum) return k._rumMitt(x.rum);
    if (x.ent) return k._entPunkt(x.ent);
    return null;
  },
  meddela,
  async klick(e) {
    const b = knapp(e, this.rad); if (!b) return;
    const a = b.dataset.act, n = b.dataset.n;
    if (a === "kam") {
      this.kamPa = !this.kamPa; clearInterval(this.kamTm);
      if (this.kamPa) { this.kamRakna(); this.kamTm = setInterval(() => this.kamKoll(), 3000); } else { this.kamNr++; this.kamRes = null; this.kamPr = null; this.kamTaBort(); } this.html = null; this.rita(); if (!this.kamPa) this.meddela("Kameratäckningen är avstängd."); return; }
    if (a === "ror") {
      this.rorPa = !this.rorPa; clearInterval(this.rorTm);
      if (this.rorPa) { this.rorKoll(true); this.rorTm = setInterval(() => this.rorKoll(), 3000); } else { this.rorRes = null; this.rorSig = null; this.rorTaBort(); }
      this.html = null; this.rita(); this.meddela(this.rorPa ? "Rörelsetäckningen visas." : "Rörelsetäckningen är borta."); return;
    }
    if (a === "rorPost") { const x = this.rorPoster && this.rorPoster[n]; if (x) this.k._flygTill(x[0], x[1], 10); return; }
    if (a === "kamPost") { const x = this.kamPoster && this.kamPoster[n]; if (x) this.k._flygTill(x[0], x[1], 12); return; }
    if (a === "post") { const x = [...this.poster, ...this.ejLista].find((q) => q.nyckel === n), p = x && this.punkt(x); if (p) this.k._flygTill(p.x, p.z, 10); else if (x && x.ent) this.k._moreInfo(x.ent); }
    else if (a === "3d") { this.visa3d = !this.visa3d; if (this.visa3d) this.markorer(); else this.taBort(); this.html = null; this.rita(); this.meddela(this.visa3d ? "Markörerna visas i 3D." : "Markörerna är borta."); }
    else if (a === "dorr") {
      const x = this.poster.find((y) => y.ent === n), v = x && x.svar === b.dataset.v ? null : b.dataset.v;
      try { await dorrSpara(this.k, n, v); this.meddela(v ? `Sparat: ${DORR_VAL[v].toLowerCase()} (för alla skärmar).` : "Ångrat – modellen avgör igen."); } catch (err) { this.meddela(sparFel(err)); }
      this.html = null; this.uppdatera(this.k._hassLive || this.k._hass, true);
    }
    else if (a === "visaEj") { this.visaEj = !this.visaEj; this.html = null; this.rita(); }
    else if (a === "ej" || a === "ejAv") {
      try { this.v = await sparaVarme(this.k, (v) => { const s = new Set(v.ejOppnas); a === "ej" ? s.add(n) : s.delete(n); v.ejOppnas = [...s]; }); this.meddela(a === "ej" ? "Märkt: öppnas aldrig (för alla skärmar)." : "Öppningen är tillbaka i listan."); }
      catch (err) { this.meddela(sparFel(err)); }
      this.html = null; this.uppdatera(this.k._hassLive || this.k._hass, true);
    }
  },
  markorer() {
    const k = this.k; if (!k._scen) return;
    this.taBort();
    this.grp = new THREE.Group(); this.grp.name = "sensorplanering";
    const anv = new Map();
    for (const x of this.poster) {
      if (!MARK[x.typ]) continue;
      const v = this.punkt(x); if (!v) continue;
      const nyckel = v.x.toFixed(1) + "," + v.z.toFixed(1), i = anv.get(nyckel) || 0; anv.set(nyckel, i + 1);
      const sp = markor(...MARK[x.typ]); sp.position.set(v.x, Math.max(v.y, 1.0) + 0.6 + i * 1.0, v.z); sp.name = "saknas_" + x.nyckel;
      this.grp.add(sp);
    }
    k._scen.add(this.grp); k._ritaNu();
  },
  taBort() { if (this.grp) { frigor(this.grp); this.grp = null; this.k._ritaNu(); } },
  // ---------- kameratäckning (fas 4b): beräkningen i fn/kamtack.js laddas först när admin trycker ----------
  async kamRakna() {
    const k = this.k, nr = ++this.kamNr;
    this.kamPr = 0; this.kamFel = null; this.kamRes = null; this.html = null; this.rita();
    try {
      this.kamMod = this.kamMod || await import("./kamtack.js");
      let t = performance.now();
      const res = await this.kamMod.berakna(k, this.har || new Set(), async (pr) => {
        if (performance.now() - t > 12) {
          const p = Math.round(pr * 100); if (p - this.kamPr >= 10) { this.kamPr = p; this.html = null; this.rita(); }
          await new Promise((r) => setTimeout(r, 0)); t = performance.now();
        }
        return this.kamPa && nr === this.kamNr && !this.stoppad;
      });
      if (!res || nr !== this.kamNr || !this.kamPa) return;
      this.kamRes = res; this.kamSig = this.kamMod.kameraSig(k); this.kamPr = null;
      this.html = null; this.rita(); this.kamRita();
      this.meddela("Kameratäckningen är klar.");
    } catch (e) {
      console.error("sg-hus-3d: kameratäckningen", e);
      if (nr === this.kamNr) { this.kamPr = null; this.kamFel = "Kameratäckningen kunde inte räknas."; this.html = null; this.rita(); }
    }
  },
  // en kamera har flyttats/riktats (Kameror → Placering sparar i kort._kamLage) → räkna om; billig jämförelse av fyra kameror
  kamKoll() { if (this.kamPa && this.kamMod && this.kamRes && this.kamMod.kameraSig(this.k) !== this.kamSig) this.kamRakna(); },
  kamHtml() {
    const r = this.kamRes, poster = this.kamPoster = {};
    let h = `<details class="ovlista" data-d="kam"${this.kamOppen ? " open" : ""}><summary>Kameratäckning – vad ingen kamera ser</summary>`;
    if (this.kamFel) return h + `<p class="ovs">${esc(this.kamFel)}</p></details>`;
    if (!r) return h + `<p class="ovs">Räknar kameratäckningen … ${this.kamPr || 0} %</p></details>`;
    const pct = (x) => Math.round(x * 100) + " %", st = (m) => (m.ant ? `syns av ${m.ant} ${m.ant === 1 ? "kamera" : "kameror"} (${m.kameror.join(", ")})` : "syns av 0 kameror");
    const rad = (nyckel, flyg, text, kat) => { poster[nyckel] = flyg; return `<li><button type="button" class="ovpost" data-act="kamPost" data-n="${esc(nyckel)}">${esc(text)}<span class="kat">${esc(kat)}</span></button></li>`; };
    const grupp = (rubrik, rader, tips) => (rader.length ? `<li class="ovs"><b>${rubrik}</b>${tips ? " – " + tips : ""}</li>` + rader.join("") : "");
    const per = (t) => r.mal.filter((m) => m.typ === t), dorrar = per("dorr").sort((a, b) => a.ant - b.ant || a.text.localeCompare(b.text, "sv"));
    const fonsterUtan = per("fonsterUtan").filter((m) => !m.ant), fonsterMed = per("fonster").filter((m) => !m.ant).length, dorr0 = dorrar.filter((m) => !m.ant).length;
    h += r.gissning.length ? `<p class="ovs"><b>Platserna är gissningar</b> för ${esc(r.gissning.join(", "))}. Flytta och rikta dem under Kameror → Placering, så räknas täckningen om.</p>`
      : `<p class="ovs">Räknat från kamerornas sparade platser.</p>`;
    h += `<p class="ovs">PTZ räknas med dagens riktning. Träd, buskar och möbler skymmer inte, och mörker räknas inte.</p>`;
    h += `<p><b>Tomten: ${pct(r.ute ? r.en / r.ute : 0)} syns av minst en kamera, ${pct(r.ute ? r.tva / r.ute : 0)} av två.</b> ${dorr0 ? `${dorr0} av ${dorrar.length} ytterdörrar och portar syns inte.` : "Alla ytterdörrar och portar syns."}</p><ul>`;
    h += grupp(`1. Ytterdörrar och portar (${dorr0} av ${dorrar.length} syns inte)`, dorrar.map((m) => rad("m:" + m.nyckel, m.flyg, m.text, st(m))), "");
    h += grupp(`2. Fönster utan sensor och utan kamera (${fonsterUtan.length})`, fonsterUtan.map((m) => rad("m:" + m.nyckel, m.flyg, m.text, "ingen sensor · syns av 0 kameror")), fonsterMed ? `dessutom ${fonsterMed} fönster med sensor som ingen kamera ser` : "");
    h += grupp("3. Vägen från gatan", per("vag").map((m) => rad("m:" + m.nyckel, m.flyg, m.text, `${pct(m.andel)} syns` + (m.kameror.length ? ` (${m.kameror.join(", ")})` : ""))), "");
    h += grupp("4. Bil, garage, förråd, spabad och klipparens station", per("foremal").map((m) => rad("m:" + m.nyckel, m.flyg, m.text, st(m))), "");
    h += grupp("Förslag på nya kameror", r.forslag.map((f, i) => {
      const fon = f.tacker.filter((m) => /^fonster/.test(m.typ)).length, namn = f.tacker.filter((m) => !/^fonster/.test(m.typ)).map((m) => m.text);
      if (fon) namn.splice(Math.min(namn.length, f.tacker.filter((m) => m.typ === "dorr").length), 0, `${fon} fönster`);
      const visa = namn.slice(0, 5).join(", ") + (namn.length > 5 ? ` och ${namn.length - 5} till` : "");
      const tack = [visa, f.rutor ? `${f.rutor} m² tomt` : ""].filter(Boolean).join(" + ");
      return rad("f:" + i, f.lage, `Förslag ${i + 1}: ${f.fasad} fasaden vid ${f.rum}`, `${tal(f.hojd)} m upp, riktad mot ${f.mot} – täcker ${tack || "lite"} som ingen kamera ser i dag`);
    }), "PTZ 90°, 14 m; förslag 2 räknar med att förslag 1 redan finns");
    return h + `</ul><p class="ovs">I 3D: rött med kryss = ingen kamera, gult = en, grönt med prick = två eller fler. Siffran på dörrar, fönster och föremål = antal kameror. Tryck på en rad för att flyga dit.</p></details>`;
  },
  kamRita() {
    const k = this.k, r = this.kamRes; if (!k._scen || !r) return;
    this.kamTaBort();
    const g = this.kamGrp = new THREE.Group(); g.name = "kameratackning";
    if (r.grid) {   // rutnätet som en canvas på marken: form + färg (kryss = 0, slät = 1, prick = 2+)
      const G = r.grid, P = 16, c = document.createElement("canvas"); c.width = G.nx * P; c.height = G.nz * P;
      const x = c.getContext("2d");
      for (let j = 0; j < G.nz; j++) for (let i = 0; i < G.nx; i++) {
        const a = G.ant[j * G.nx + i]; if (a < 0) continue;
        const px = i * P, py = j * P;
        x.fillStyle = a === 0 ? "rgba(230,60,60,0.4)" : a === 1 ? "rgba(255,180,30,0.45)" : "rgba(50,200,110,0.45)"; x.fillRect(px + 1, py + 1, P - 2, P - 2);
        if (a === 0) { x.strokeStyle = "rgba(255,255,255,0.6)"; x.lineWidth = 1.5; x.beginPath(); x.moveTo(px + 4, py + 4); x.lineTo(px + P - 4, py + P - 4); x.moveTo(px + P - 4, py + 4); x.lineTo(px + 4, py + P - 4); x.stroke(); }
        else if (a >= 2) { x.fillStyle = "rgba(255,255,255,0.85)"; x.beginPath(); x.arc(px + P / 2, py + P / 2, 2.5, 0, Math.PI * 2); x.fill(); }
      }
      const tex = tecken(c); tex.magFilter = THREE.NearestFilter;
      const geo = new THREE.PlaneGeometry(G.nx * G.steg, G.nz * G.steg); geo.rotateX(-Math.PI / 2);
      const m = dekal(geo, tex);
      m.position.set(G.x0 + G.nx * G.steg / 2, G.niva + 0.04, G.z0 + G.nz * G.steg / 2); m.renderOrder = 6; g.add(m);
    }
    const farg = (a) => (a === 0 ? "#ff5a5a" : a === 1 ? "#ffb020" : "#3ddc84");
    for (const m of r.mal) {
      if (m.typ === "vag" || (m.typ === "fonster" && m.ant)) continue;
      const sp = markor(String(m.ant), farg(m.ant)), p = m.pkt[0];
      sp.scale.setScalar(m.typ === "dorr" || m.typ === "foremal" ? 0.8 : 0.6); sp.position.set(m.flyg[0], m.typ === "foremal" ? p.y + 0.9 : 2.5, m.flyg[1]); sp.name = "kamtack_" + m.nyckel; g.add(sp);
    }
    r.forslag.forEach((f, i) => {
      const sp = textSkylt([`+ Förslag ${i + 1}`], { bredd: 360, hojd: 96, skala: 1.8, ram: "#4fd1ff" }); sp.position.set(f.lage[0], f.hojd + 0.7, f.lage[1]); sp.name = "kamforslag_" + i; g.add(sp);
      const dx = f.mal[0] - f.lage[0], dz = f.mal[1] - f.lage[1], L = Math.hypot(dx, dz) || 1, niva = (r.grid && r.grid.niva) || 0;
      const lin = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(f.lage[0], f.hojd, f.lage[1]), new THREE.Vector3(f.lage[0] + dx / L * 5, niva + 0.1, f.lage[1] + dz / L * 5)]), new THREE.LineBasicMaterial({ color: 0x4fd1ff, toneMapped: false }));
      g.add(lin);
    });
    k._scen.add(g); k._ritaNu();
  },
  // ---------- rörelsetäckning (fas 5): fn/rortack.js laddas först när admin trycker; räknas om när sensorerna eller utkastet ändras ----------
  async rorKoll(tvinga) {
    if (!this.rorPa || this.stoppad) return;
    try {
      this.rorMod = this.rorMod || await import("./rortack.js");
      const h = this.k._hassLive || this.k._hass; if (!h || !this.rorPa || this.stoppad) return;
      const sig = this.rorMod.signatur(this.rorMod.rorSensorer(this.k, h));
      if (!tvinga && sig === this.rorSig) return;
      this.rorSig = sig; this.rorRes = this.rorMod.berakna(this.k, h); this.rorFel = null;
      this.rorTaBort(); this.rorGrp = this.rorMod.ritaGolv(this.rorRes); this.k._scen.add(this.rorGrp); this.k._ritaNu();
    } catch (e) { console.error("sg-hus-3d: rörelsetäckningen", e); this.rorFel = "Rörelsetäckningen kunde inte räknas."; }
    this.html = null; this.rita();
  },
  rorHtml() {
    const r = this.rorRes, poster = this.rorPoster = {};
    let h = `<details class="ovlista" data-d="ror"${this.rorOppen ? " open" : ""}><summary>Rörelsetäckning – var ingen rörelsesensor ser inne</summary>`;
    if (this.rorFel) return h + `<p class="ovs">${esc(this.rorFel)}</p></details>`;
    if (!r) return h + `<p class="ovs">Räknar …</p></details>`;
    const pct = (x) => Math.round(x * 100) + " %", rad = (nyckel, flyg, text, kat) => { poster[nyckel] = flyg; return `<li><button type="button" class="ovpost" data-act="rorPost" data-n="${esc(nyckel)}">${esc(text)}<span class="kat">${esc(kat)}</span></button></li>`; };
    const mitt = (x) => [(x.box[0] + x.box[2]) / 2, (x.box[1] + x.box[3]) / 2], plan = r.sensorer.some((s) => s.planerad);
    const utan = r.rum.filter((x) => x.andel === 0).sort((a, b) => b.yta - a.yta), del = r.rum.filter((x) => x.andel > 0 && x.andel < 0.95).sort((a, b) => a.andel - b.andel), hela = r.rum.filter((x) => x.andel >= 0.95);
    const riktiga = r.sensorer.filter((s) => !s.planerad);
    h += `<p><b>Huset: ${pct(r.andel)} av golvytan ser en rörelsesensor${plan ? `, ${pct(r.andelPlan)} med de planerade` : ""}.</b> ${utan.length} av ${r.rum.length} rum har ingen.</p>`;
    h += `<p class="ovs">Räckvidd som cirkel (rörelse 7 m, närvaro 5 m) inom rummet och rum i samma rumsgrupp – riktning, möbler och väggar mellan rummen räknas inte. ${riktiga.filter((s) => s.ungefar).length ? "Sensorer utan plats i Visa: räknas från rummets mitt (dra dem rätt under Visa: → Rörelse → Flytta)." : ""} Kamerornas rörelse räknas inte här (se Kameratäckning).</p><ul>`;
    const gr = (rubrik, l) => (l.length ? `<li class="ovs"><b>${rubrik}</b></li>` + l.join("") : "");
    const plantext = (x) => (x.planerade.length ? ` · med planerad: ${pct(x.andelPlan)}` : "");
    h += gr(`1. Rum utan rörelsesensor (${utan.length})`, utan.map((x) => rad("r:" + x.id, mitt(x), x.namn, `${Math.round(x.yta)} m² · ingen sensor ser${plantext(x)}`)));
    h += gr(`2. Delvis täckta (${del.length})`, del.map((x) => rad("r:" + x.id, mitt(x), x.namn, `${pct(x.andel)} täckt · ${[...x.egna, ...x.grannar].join(", ")}${plantext(x)}`)));
    h += gr(`3. Täckta (${hela.length})`, hela.map((x) => rad("r:" + x.id, mitt(x), x.namn, [...x.egna, ...x.grannar].join(", "))));
    h += gr("Sensorer", r.sensorer.map((s) => rad("s:" + s.id, s.p ? [s.p.x, s.p.z] : [0, 0], s.namn, `${s.typ}, ${s.rackvidd} m${s.rum ? "" : s.planerad ? " · utomhus – räknas inte (täckningen gäller inne)" : " · utan rum i HA – räknas inte"}${s.ungefar && !s.planerad ? " · plats ungefärlig" : ""}`)));
    return h + `</ul><p class="ovs">I 3D: rött med kryss = ingen sensor ser, grönt med prick = en sensor ser, cyan med ring = bara en planerad sensor ser. Lägg planerade sensorer under Planering → Tänk om → Lägg till.</p></details>`;
  },
  rorTaBort() { if (this.rorGrp) { frigor(this.rorGrp); this.rorGrp = null; if (this.k) this.k._ritaNu(); } },
  kamTaBort() { if (this.kamGrp) { frigor(this.kamGrp); this.kamGrp = null; if (this.k) this.k._ritaNu(); } },
  stopp() {
    clearTimeout(this.tm); clearTimeout(this.stm);
    this.stoppad = true; if (!this.k) return;
    this.kamNr++; clearInterval(this.kamTm); this.kamTaBort(); clearInterval(this.rorTm); this.rorTaBort(); this.taBort(); this.k._ovTaBort("sensorer"); this.k._ritaNu();
  },
};
