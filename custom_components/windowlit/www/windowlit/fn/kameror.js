// Kameror (PLAN-3D fas 4a): var kamerorna sitter och vad de ser – en kon (solfjäder) på marken per kamera, som blinkar när
// kameran ser något (fast och starkare vid reducerad rörelse). Typen står alltid i text: person, fordon, djur, besökare, rörelse.
// U2: konen syns när listan är öppen eller kameran ser någon (inte bara "rörelse"), som rörelsesensorernas koner.
// Följer Tidsresan (kortet ger en hass-vy av vald tid). Stillbild, live och flytt/riktning bara för admin; andra ser aldrig bild.
// Sanning: HA:s sensorer. Härlett: konen (läge/riktning/bildvinkel/räckvidd är admins inställning, standard = gissning).
import { geom, knapp, esc, kl, meddela, frigor, THREE, ovStatus, ovInne, tecken, sprite, duk } from "../oversikt.js";
import { TYPNAMN, TYP_ORDNING, kamera, lasKameror, sparaKamera, egnaKameror, doldaKameror, doljKamera } from "./kamdata.js";
import { KamLive, kanSe } from "./kamlive.js";
import { t as tr } from "./sprak.js";   // UX-PRO-0: kamerornas sammanfattning på engelska   // KAM-1: livebild och PTZ i arket

const IKON = '<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h10a2 2 0 0 1 2 2v1.5l4-2.5v10l-4-2.5V16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2"/></svg>';
const FARG = 0x8fd8ff, FARG_AKTIV = 0xffd060, FARG_DOD = 0x7a8090;
const sparFel = (e) => (/unauthor/i.test(String(e && (e.code || e.message))) ? "Bara admin kan ändra det här." : "Kunde inte spara i HA. Försök igen.");

// symbol vid kameran: mörk ring med en kameraform (form + text i listan, inte bara färg)
function symbol() {
  const c = duk();
  const x = c.getContext("2d");
  x.beginPath(); x.arc(64, 64, 52, 0, Math.PI * 2); x.fillStyle = "rgba(20,26,46,0.92)"; x.fill();
  x.lineWidth = 8; x.strokeStyle = "#8fd8ff"; x.stroke();
  x.fillStyle = "#ffffff"; x.fillRect(30, 46, 44, 36); x.beginPath(); x.moveTo(74, 58); x.lineTo(98, 44); x.lineTo(98, 84); x.lineTo(74, 70); x.fill();
  const tex = tecken(c);
  const sp = sprite(tex);
  sp.renderOrder = 25; sp.scale.set(0.8, 0.8, 1);
  return sp;
}
// AX-5d: markens höjd under (x, z): stråle nedåt mot mark_*-ytorna (gräs, sluttande uppfart), annars marknivån
function markHojd(k) {
  const ytor = Object.entries(k._meshPerNamn || {}).flatMap(([n, m]) => /^mark_/.test(n) ? m : []), rc = new THREE.Raycaster(), ned = new THREE.Vector3(0, -1, 0);
  return (x, z) => { rc.set(new THREE.Vector3(x, 60, z), ned); const t = rc.intersectObjects(ytor, false)[0]; return (t ? t.point.y : k._data.mark?.niva || 0) + 0.06; };
}
// solfjädern från kamerans fotpunkt mot målet (fov, räckvidd), i ringar som följer marken (ring 0 = fotpunkten)
function kon(c, hojd) {
  const [x0, z0] = c.lage, a = Math.atan2(c.mal[1] - z0, c.mal[0] - x0), h = (c.fov * Math.PI / 180) / 2, n = 32, R = 10, p = (r, i) => r * (n + 1) + i, pos = [], idx = [], lop = [];
  for (let r = 0; r <= R; r++) for (let i = 0; i <= n; i++) { const v = a - h + 2 * h * i / n, x = x0 + Math.cos(v) * c.rackvidd * r / R, z = z0 + Math.sin(v) * c.rackvidd * r / R; pos.push(x, hojd(x, z), z); if (r && i < n) idx.push(p(r - 1, i), p(r, i), p(r, i + 1), p(r - 1, i), p(r, i + 1), p(r - 1, i + 1)); }
  for (let r = 0; r <= R; r++) lop.push(p(r, 0)); for (let i = 1; i <= n; i++) lop.push(p(R, i)); for (let r = R - 1; r > 0; r--) lop.push(p(r, n));
  const g = geom(pos, idx);
  const yta = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: FARG, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, toneMapped: false, polygonOffset: !0, polygonOffsetFactor: -2 }));
  const kg = geom(lop.flatMap((j) => pos.slice(j * 3, j * 3 + 3)));
  const kant = new THREE.LineLoop(kg, new THREE.LineBasicMaterial({ color: FARG, transparent: true, opacity: 0.7, toneMapped: false }));
  const grp = new THREE.Group(); grp.add(yta, kant); grp.renderOrder = 20; yta.renderOrder = 20; kant.renderOrder = 21;
  return { grp, yta, kant };
}

export default {
  async start(ctx) {
    this.k = ctx.kort; this.admin = !!ctx.admin; this.rad = this.k._ovRad("kameror");
    this.live = new KamLive(this.k); this.k._kamLager = this;   // KAM-1: symbolerna i 3D går att trycka på (kortets _tryckPa)
    this.inne = ovInne();
    this.statusEl = ovStatus();
    this.rad.append(this.inne, this.statusEl);
    this.oppen = false; this.bild = null; this.flyttar = null; this.ko = new Map();
    this.rad.addEventListener("click", (e) => this.klick(e));
    this.rad.addEventListener("change", (e) => { const sel = e.target.closest("select"); if (sel && sel.dataset.act) this.andraVal(sel); });
    this.rad.addEventListener("toggle", (e) => { if (e.target.tagName === "DETAILS") { this.oppen = e.target.open; this.blinka(true); } }, true);
    try { await lasKameror(this.k); } catch (e) { this.k._kamLage = this.k._kamLage || { kameror: {} }; this.fel = "Kunde inte läsa kamerornas platser i HA – standardplatserna visas."; this.meddela(""); }
    if (this.stoppad) return;
    this.egna = egnaKameror(this.k._hassLive || this.k._hass); this.egnaSig = this.egna.map((c) => c.id).join();
    this.bygg3d(); this.sig3d = null;
    this.uppdatera(this.k._hass);
    this.blinkTm = setInterval(() => this.blinka(), 600);
  },
  // läget per kamera ur hass (Tidsresan ger läget vid vald tid)
  lage(h) {
    const S = (h && h.states) || {}, ut = new Map();
    for (const c of this.egna || []) {
      // svarar: kamerans bild eller någon givare har ett riktigt läge (finns bara bilden räknas den)
      const aktiva = [], finns = [c.bild, ...Object.values(c.sensorer)].filter((e) => S[e]), svarar = finns.some((e) => !["unavailable", "unknown"].includes(S[e].state));
      for (const t of TYP_ORDNING) { const e = c.sensorer[t]; if (e && S[e] && S[e].state === "on") aktiva.push(t); }
      // senast sett: den mest precisa typen bland de senaste ändringarna till "på" (last_changed är när den slog om)
      let senast = null;
      for (const t of TYP_ORDNING) { const e = c.sensorer[t], s = e && S[e]; if (!s || !s.last_changed) continue; const ms = Date.parse(s.last_changed); if (s.state === "off" && (!senast || ms > senast.ms + 60e3)) senast = { typ: t, ms }; }
      // AX-5d-F1: konen tas bara fram av en händelse de senaste 10 minuterna (en parkerad bil håller annars den tänd hela tiden); under Tidsresan gäller läget vid vald tid
      const nu = this.k._hassLive && h !== this.k._hassLive ? 0 : Date.now();
      const farsk = aktiva.some((t) => t !== "rorelse" && !(nu - Date.parse(S[c.sensorer[t]].last_changed) >= 6e5));
      ut.set(c.id, { aktiva, farsk, svarar: finns.length > 0 && svarar });
      ut.get(c.id).senast = senast;
    }
    return ut;
  },
  uppdatera(h) {
    if (this.stoppad || !this.k) return;
    this.h = h || this.k._hass;
    const egna = egnaKameror(this.k._hassLive || this.h), es = egna.map((c) => c.id).join();
    if (es !== this.egnaSig) { this.egna = egna; this.egnaSig = es; this.bygg3d(); this.sig3d = null; }
    this.l = this.lage(this.h);
    const sig = [...this.l].map(([id, x]) => id + x.aktiva.join() + x.farsk + x.svarar).join("|");
    if (sig !== this.sig3d) {   // rita om 3D bara när någon kamera ändrat läge (hass ändras hela tiden)
      this.sig3d = sig;
      for (const [id, x] of this.l) { const o = this.ko.get(id); if (o) { o.aktiv = x.aktiva.length > 0; o.nagon = x.farsk; o.dod = !x.svarar; if (!o.aktiv) this.farga(o, false); } }
      this.blinka(true);
    }
    this.rita();
    if (this.live) this.live.uppdatera();
    if (this.k._sakerhet) this.k._sakerhet.uppdatera();
  },
  farga(o, pa) {
    const f = o.dod ? FARG_DOD : o.aktiv ? FARG_AKTIV : FARG;
    o.yta.material.color.setHex(f); o.kant.material.color.setHex(f);
    o.yta.material.opacity = o.aktiv ? (pa ? 0.2 : 0.07) : o.dod ? 0.08 : 0.16;
    o.grp.visible = this.oppen || !!this.flyttar || !!o.nagon;   // bara "rörelse" (snö, grenar) tar inte fram konen
  },
  blinka(direkt) {
    if (!this.k || !this.k._scen) return;
    const lugn = this.k._utanRorelse(); if (lugn && !direkt) return;   // reducerad rörelse: fast starkare kon, ingen blinkning
    let andrat = !!direkt;
    this.fas = !this.fas;
    for (const o of this.ko.values()) { if (!direkt && !(o.aktiv && o.grp.visible)) continue; this.farga(o, lugn ? true : this.fas); andrat = true; }
    if (andrat) this.k._ritaNu();
  },
  bygg3d() {
    const k = this.k; if (!k._scen) return;
    this.taBort3d();
    this.grp = new THREE.Group(); this.grp.name = "kameror"; const mh = markHojd(k);
    for (const c0 of this.egna || []) {
      const c = kamera(k, c0.id), o = kon(c, mh), sp = symbol();
      sp.position.set(c.lage[0], c.hojd + 0.35, c.lage[1]); sp.name = "kamera_" + c.id;
      const stolpe = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(c.lage[0], mh(c.lage[0], c.lage[1]), c.lage[1]), new THREE.Vector3(c.lage[0], c.hojd, c.lage[1])]), new THREE.LineBasicMaterial({ color: FARG, transparent: true, opacity: 0.6, toneMapped: false }));
      this.grp.add(o.grp, sp, stolpe);
      const gl = this.ko.get(c.id); o.aktiv = gl ? gl.aktiv : false; o.nagon = gl ? gl.nagon : false; o.dod = gl ? gl.dod : false;
      this.ko.set(c.id, o); this.farga(o, false);
    }
    k._scen.add(this.grp); k._ritaNu();
  },
  taBort3d() { if (this.grp) { frigor(this.grp); this.grp = null; this.ko = new Map(); } },
  rita() {
    if (!this.l) return;
    const tid = this.k._tidT != null, d2 = this.k.dataset.design === "2", nu = [], rader = [];
    for (const c0 of this.egna || []) {
      const c = kamera(this.k, c0.id), x = this.l.get(c.id);
      const h = this.k._hass, typer = x.aktiva.filter((t) => t !== "rorelse" || x.aktiva.length === 1).map((t) => tr(h, TYPNAMN[t])).join(", ");
      const vad = !x.svarar ? "svarar inte" : x.aktiva.length ? `${typer} ${tr(h, tid ? "då" : "nu")}` : "lugnt";
      if (x.svarar && x.aktiva.length) nu.push(d2 ? tr(h, "{vad} vid {namn}", { vad: typer, namn: c.namn }) : `${c.namn}: ${vad}`);
      const sen = x.senast && !x.aktiva.length ? ` · senast ${TYPNAMN[x.senast.typ]} ${kl(new Date(x.senast.ms))}` : "";
      const kat = vad + sen + (this.admin && !c.flyttad ? (c.ny ? " · ny kamera – flytta den på plats" : " · platsen är en gissning") : "");
      let knappar = "";
      if (!this.admin && kanSe(this.k, c)) knappar = `<span class="ovk-in"><button type="button" data-act="live" data-id="${c.id}">Live</button></span>`;
      if (this.admin) {
        knappar = `<span class="ovk-in"><button type="button" data-act="bild" data-id="${c.id}" aria-pressed="${this.bild === c.id}">Stillbild</button>` +
          `<button type="button" data-act="live" data-id="${c.id}">Live</button>` +
          `<button type="button" data-act="klipp" data-id="${c.id}" aria-expanded="${!!(this.klipp && this.klipp.id === c.id)}">Klipp</button>` +
          `<button type="button" data-act="plac" data-id="${c.id}" aria-expanded="${this.plac === c.id}">Placering</button>` +
          `<button type="button" data-act="dolj" data-id="${c.id}" aria-label="Dölj ${esc(c.namn)} – ingen övervakningskamera">Dölj</button></span>`;
        if (this.plac === c.id) knappar += `<span class="ovk-in">` +
          `<button type="button" data-act="flytta" data-id="${c.id}" aria-pressed="${this.flyttar && this.flyttar.id === c.id && this.flyttar.vad === "lage"}">Flytta i 3D</button>` +
          `<button type="button" data-act="rikta" data-id="${c.id}" aria-pressed="${this.flyttar && this.flyttar.id === c.id && this.flyttar.vad === "mal"}">Rikta i 3D</button>` +
          `<label>Bildvinkel <select data-act="fov" data-id="${c.id}">${[60, 90, 110, 140, 180].map((v) => `<option value="${v}"${v === c.fov ? " selected" : ""}>${v}°</option>`).join("")}</select></label>` +
          `<label>Räckvidd <select data-act="rackvidd" data-id="${c.id}">${[5, 7, 10, 14, 20, 30].map((v) => `<option value="${v}"${v === c.rackvidd ? " selected" : ""}>${v} m</option>`).join("")}</select></label></span>`;
      }
      const bild = this.admin && this.bild === c.id ? this.bildHtml(c) : "";
      const klipp = this.admin && this.klipp && this.klipp.id === c.id ? this.klippHtml(c) : "";
      rader.push(`<li><button type="button" class="ovpost" data-act="flyg" data-id="${c.id}">${esc(c.namn)}<span class="kat">${esc(kat)}</span></button>${knappar}${bild}${klipp}</li>`);
    }
    const n = rader.length, ingaSvarar = n > 0 && [...this.l.values()].every((x) => !x.svarar);
    // tre lägen (P1): inte kopplat, svarar inte, ok – aldrig "alla lugna" utan kameror som svarar
    let sam = !n ? "<b>Inga kameror kopplade</b>" : ingaSvarar ? `<b>${n === 1 ? "kameran svarar" : "kamerorna svarar"} inte</b>` : nu.length ? `<b>${esc(nu.join(" · "))}</b>` : `<b>${tid ? "alla lugna då" : "alla lugna"}</b>`;
    if (d2) sam = (n && !ingaSvarar && !nu.length ? `<b>Lugnt vid kamerorna${tid ? " då" : ""}</b>` : sam.replace(/<b>(.)/, (_, c) => "<b>" + c.toUpperCase())) + (nu.length && tid ? " då" : "");   // N13-7 (I39): mening först, utan "Kameror" före
    const ord = d2 ? "" : "Kameror ";
    const html = !n ? IKON + `<span class="ovt">${ord}${sam} <span class="ovs">· lägg till kameror i Home Assistant så syns de här</span></span>` : IKON + `<span class="ovt">${ord}${sam}</span>` +
      `<details class="ovlista"${this.oppen ? " open" : ""}><summary>Kamerorna (${n})</summary>${this.k.dataset.design === "2" ? `<p><button type="button" data-act="sakerhet">Säkerhetsöversikt</button></p>` : ""}<ul>${rader.join("")}</ul>` + (this.admin ? doldaKameror(this.k._hassLive || this.h).map((c) => `<p class="ovs">${esc(c.namn)} är dold <button type="button" data-act="visa" data-id="${c.id}" aria-label="Visa ${esc(c.namn)} igen">Visa igen</button></p>`).join("") : "") +
      `<p class="ovs">Tryck på en kamera för att flyga dit${kanSe(this.k, this.egna[0] && kamera(this.k, this.egna[0].id)) ? ", eller på kamerasymbolen i 3D för livebilden" : ""}. Konen på marken visar ungefär vad kameran ser. När listan är stängd syns den bara om kameran ser en person, ett fordon eller ett djur.${this.admin ? " Alla kameror kan vridas (PTZ) – rikta konen efter hur kameran står." : ""}</p></details>`;
    if (html === this.html) return;
    const akt = this.k.shadowRoot.activeElement, fokus = akt && this.inne.contains(akt) ? (akt.dataset.act || akt.tagName) + "|" + (akt.dataset.id || "") : null;
    this.inne.innerHTML = html; this.html = html;
    const plats = this.inne.querySelector(".ovklippspel"); if (plats && this.spelEl) plats.append(this.spelEl);   // spelaren överlever omritning
    if (fokus) { const el = [...this.inne.querySelectorAll("button,summary,select")].find((x) => (x.dataset.act || x.tagName) + "|" + (x.dataset.id || "") === fokus) || this.inne.querySelector("summary"); if (el) el.focus(); }
  },
  // stillbild via kamerans entity_picture (HA:s kortlivade token) – bara admin, laddas först när admin trycker
  bildHtml(c) {
    const live = this.k._hassLive, s = live && live.states && live.states[c.bild], src = s && s.attributes.entity_picture;
    if (!src) return `<p class="ovs">Ingen bild från ${esc(c.namn)} just nu.</p>`;
    const t = this.bildT || (this.bildT = Date.now());
    return `<img class="ovkamera" alt="Stillbild från ${esc(c.namn)}, ${kl(new Date(t))}" src="${esc(src + (src.includes("?") ? "&" : "?") + "t=" + t)}" loading="lazy" referrerpolicy="same-origin">` +
      (this.k._tidT != null ? `<p class="ovs">Bilden är från nu, inte från vald tid i Tidsresan.</p>` : "");
  },
  // klippen från minneskortet runt vald tid (Tidsresan) eller nu – prototyp, bara admin, laddas först vid tryck
  klippHtml(c) {
    const K = this.klipp, nar = kl(new Date(K.t)), tid = this.k._tidT != null;
    let in_ = "";
    if (K.laddar) in_ = `<p class="ovs" aria-busy="true">Letar klipp från ${esc(c.namn)} runt ${nar} …</p>`;
    else if (K.fel) in_ = `<p class="ovs">${esc(K.fel)}</p>`;
    else if (K.saknas) in_ = `<p class="ovs">${esc(c.namn)} har inga inspelningar i HA (minneskortet syns inte i mediabiblioteket).</p>`;
    else if (!K.klipp.length) in_ = `<p class="ovs">Inga klipp från ${esc(c.namn)} den dagen.</p>`;
    else {
      const rub = K.tackt ? `Klippen runt ${nar}${tid ? " (vald tid)" : ""}. Det som pågick då spelas:` : `Inget klipp precis ${nar}${tid ? " (vald tid)" : ""}. Närmaste klipp:`;
      in_ = `<p class="ovs">${esc(rub)}</p><span class="ovk-in">` + K.klipp.map((x, i) => {
        const s = Math.max(1, Math.round((x.slut - x.start) / 1000)), txt = `${kl(new Date(x.start))} · ${s < 90 ? s + " s" : Math.round(s / 60) + " min"} · ${x.typer.join(", ")}`;
        return `<button type="button" data-act="klippspela" data-id="${c.id}" data-nr="${i}" aria-pressed="${K.spelar === i}">${esc(txt)}</button>`;
      }).join("") + `</span>` + (K.spelar != null ? `<div class="ovklippspel"></div>` : "") +
        `<p class="ovs">Från kamerans minneskort (ca 35 dagar bakåt), låg upplösning. Sparas inte någon annanstans.</p>`;
    }
    return `<div class="ovklipp" role="group" aria-label="Klipp från ${esc(c.namn)}">${in_}</div>`;
  },
  async oppnaKlipp(c) {
    if (this.klipp && this.klipp.id === c.id) return this.stangKlipp("Klippen är stängda.");
    this.stangKlipp(null);
    const t = this.k._nu(), nr = (this.klippNr = (this.klippNr || 0) + 1);
    this.klipp = { id: c.id, t, laddar: true }; this.oppen = true; this.html = null; this.rita();
    try {
      const h = this.k._hassLive || this.k._hass, M = await import("./klipp.js"), r = await M.klippVid(h, c, t);
      if (nr !== this.klippNr || this.stoppad) return;
      this.klipp = Object.assign({ id: c.id, t, klipp: [] }, r, { laddar: false });
      this.meddela(r.saknas ? `${c.namn} har inga inspelningar i HA.` : r.klipp.length ? `${r.klipp.length} klipp från ${c.namn}.` : `Inga klipp från ${c.namn} den dagen.`);
      if (r.tackt) this.spela(c, r.klipp.indexOf(r.tackt));
    } catch (e) {
      if (nr !== this.klippNr) return;
      this.klipp = { id: c.id, t, fel: "Kunde inte hämta klippen från HA. Försök igen." }; this.meddela(this.klipp.fel);
    }
    this.html = null; this.rita();
  },
  async spela(c, i) {
    const K = this.klipp, x = K && K.klipp && K.klipp[i]; if (!x) return;
    if (K.spelar === i) { this.spelEl = null; K.spelar = null; this.html = null; this.rita(); return this.meddela("Klippet är stängt."); }
    K.spelar = i; this.spelEl = null; this.html = null; this.rita();
    const nr = (this.klippNr = (this.klippNr || 0) + 1);
    try {
      const h = this.k._hassLive || this.k._hass, M = await import("./klipp.js"), url = await M.lank(h, x.id);
      if (nr !== this.klippNr || this.stoppad) return;
      const el = await M.spelare(h, url, `Klipp från ${c.namn} ${kl(new Date(x.start))}`, c.bild);
      if (nr !== this.klippNr || this.stoppad) return;
      this.spelEl = el;
      this.meddela(`Spelar klippet från ${c.namn} ${kl(new Date(x.start))}.`);
    } catch (e) { if (nr === this.klippNr) { K.spelar = null; this.meddela("Kunde inte spela klippet. Försök igen."); } }
    this.html = null; this.rita();
  },
  stangKlipp(t) { this.klippNr = (this.klippNr || 0) + 1; this.klipp = null; this.spelEl = null; if (t) { this.html = null; this.rita(); this.meddela(t); } },
  meddela,
  async klick(e) {
    const b = knapp(e, this.rad); if (!b) return;
    const a = b.dataset.act, id = b.dataset.id, c = id && kamera(this.k, id);
    if (a === "sakerhet") return import("./sakerhet.js").then((m) => m.sakerhet(this.k).oppna()).catch(console.error);   // N15 / PRODUKT-I42
    if (a === "flyg" && c) this.k._flygTill(c.lage[0], c.lage[1], 14);
    else if (a === "live" && c) this.live.oppna(id);   // KAM-1: arket med livebild och PTZ (profilen avgör, inte bara admin)
    else if (!this.admin) return;
    else if (a === "bild") { this.bild = this.bild === id ? null : id; this.bildT = null; this.oppen = true; this.html = null; this.rita(); this.meddela(this.bild ? `Stillbild från ${c.namn}.` : "Bilden är stängd."); }
    else if (a === "dolj" || a === "visa") {
      try { await doljKamera(this.k, id, a === "dolj"); this.html = null; this.uppdatera(this.k._hass); this.meddela(a === "dolj" ? "Kameran är dold för alla skärmar." : "Kameran visas igen."); } catch (err) { this.meddela(sparFel(err)); }
    }
    else if (a === "klipp") this.oppnaKlipp(c);
    else if (a === "klippspela") this.spela(c, Number(b.dataset.nr));
    else if (a === "plac") { this.plac = this.plac === id ? null : id; if (!this.plac) this.avbrytFlytt(null); this.html = null; this.rita(); }
    else if (a === "flytta" || a === "rikta") this.borjaFlytt(id, a === "flytta" ? "lage" : "mal");
  },
  async andraVal(sel) {
    if (!this.admin) return;
    const id = sel.dataset.id, f = sel.dataset.act, v = Number(sel.value);
    await this.spara(id, (x) => { x[f] = v; }, `${kamera(this.k, id).namn}: ${f === "fov" ? "bildvinkel " + v + "°" : "räckvidd " + v + " m"}.`);
  },
  async spara(id, andra, text) {
    try { await sparaKamera(this.k, id, andra); this.bygg3d(); this.sig3d = null; this.uppdatera(this.k._hass); this.meddela(text + " Sparat för alla skärmar."); }
    catch (err) { this.meddela(sparFel(err)); }
  },
  borjaFlytt(id, vad) {
    if (this.flyttar && this.flyttar.id === id && this.flyttar.vad === vad) return this.avbrytFlytt("Avbrutet.");
    this.avbrytFlytt(null);
    this.flyttar = { id, vad }; this.html = null; this.rita();
    const n = kamera(this.k, id).namn;
    this.escL = (e) => { if (e.key === "Escape" && this.flyttar) this.avbrytFlytt("Avbrutet."); };
    document.addEventListener("keydown", this.escL);
    this.meddela(vad === "lage" ? `Tryck på marken där ${n} sitter. Esc avbryter.` : `Tryck på marken dit ${n} tittar. Esc avbryter.`);
    this.k._tryckKrok = (e) => {
      const p = this.k._markPunkt(e); if (!p) { this.meddela("Tryck på marken. Esc avbryter."); return true; }
      const f = this.flyttar; this.avbrytFlytt(null);
      const lage = [Math.round(p.x * 100) / 100, Math.round(p.z * 100) / 100];
      this.spara(f.id, (x) => {
        const c = kamera(this.k, f.id);
        if (f.vad === "lage") { const dx = c.mal[0] - c.lage[0], dz = c.mal[1] - c.lage[1]; x.lage = lage; x.mal = [lage[0] + dx, lage[1] + dz]; }   // flytt behåller riktningen
        else { x.mal = lage; if (!x.lage) x.lage = c.lage; }
      }, f.vad === "lage" ? `${n} är flyttad.` : `${n} är riktad.`);
      return true;
    };
  },
  avbrytFlytt(t) {
    if (this.escL) { document.removeEventListener("keydown", this.escL); this.escL = null; }
    const var_ = !!this.flyttar; this.flyttar = null;
    if (this.k && this.k._tryckKrok) this.k._tryckKrok = null;
    if (t) this.meddela(t);
    if (var_) { this.html = null; this.rita(); this.blinka(true); }
  },
  // KAM-1: tryck i 3D. Kamerasymbolen träffas inom minst 48 × 48 px även utzoomat (som robotarna, fn/robotar.js)
  plocka(e) {
    const k = this.k; if (!k._cam || !this.grp || this.flyttar || k._entFlytt || k._lampFlytt || k._vaxtFlytt || k._zbFlytt || (k._natLager && k._natLager.flytt) || (k._natpanel && k._natpanel.pa())) return null;   // NET-5: kamerorna är gömda i nätläget
    const r = k._canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, v = new THREE.Vector3(); let bast = null, avst = Infinity;
    for (const sp of this.grp.children) {
      if (!sp.isSprite || !sp.name.startsWith("kamera_")) continue;
      v.copy(sp.position); const l = v.distanceTo(k._cam.position); v.project(k._cam); if (v.z > 1 || v.z < -1) continue;
      const pxm = r.height / (2 * Math.tan(k._cam.fov * Math.PI / 360) * l) * (k._cam.zoom || 1), halv = Math.max(24, sp.scale.x / 2 * pxm);
      const dx = Math.abs((v.x + 1) / 2 * r.width - x), dy = Math.abs((1 - v.y) / 2 * r.height - y);
      if (dx <= halv && dy <= halv && dx + dy < avst) { avst = dx + dy; bast = sp.name.slice(7); }
    }
    return bast;
  },
  visa(id) { this.live.oppna(id); },
  stopp() {
    clearInterval(this.blinkTm); clearTimeout(this.stm);
    if (this.live) this.live.stang();
    if (this.k && this.k._kamLager === this) this.k._kamLager = null;
    this.stoppad = true; if (!this.k) return;
    this.avbrytFlytt(null); this.stangKlipp(null);
    this.taBort3d(); this.k._ovTaBort("kameror"); this.k._ritaNu();
  },
};
