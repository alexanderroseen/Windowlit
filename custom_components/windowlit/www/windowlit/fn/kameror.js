// Kameror (PLAN-3D fas 4a): var kamerorna sitter och vad de ser – en kon (solfjäder) på marken per kamera, som blinkar när
// kameran ser något (fast och starkare vid reducerad rörelse). Typen står alltid i text: person, fordon, djur, besökare, rörelse.
// U2: konen syns när listan är öppen eller kameran ser någon (inte bara "rörelse"), som rörelsesensorernas koner.
// Följer Tidsresan (kortet ger en hass-vy av vald tid). Stillbild, live och flytt/riktning bara för admin; andra ser aldrig bild.
// Sanning: HA:s sensorer. Härlett: konen (läge/riktning/bildvinkel/räckvidd är admins inställning, standard = gissning).
import { geom, button, esc, kl, notify, release, THREE, ovStatus, ovIndoor, character, sprite, cloth } from "../oversikt.js";
import { TYPE_NAME, TYPE_ORDER, camera, readCameras, saveCamera, customCameras, hiddenOnesCameras, hideCamera } from "./kamdata.js";
import { CctvLive, canSe } from "./kamlive.js";
import { t as tr } from "./sprak.js";   // UX-PRO-0: kamerornas sammanfattning på engelska   // KAM-1: livebild och PTZ i arket

const ICON = '<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h10a2 2 0 0 1 2 2v1.5l4-2.5v10l-4-2.5V16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2"/></svg>';
const COLOR = 0x8fd8ff, COLOR_ACTIVE = 0xffd060, COLOR_DEAD = 0x7a8090;
const saverError = (e) => (/unauthor/i.test(String(e && (e.code || e.message))) ? "Bara admin kan ändra det här." : "Kunde inte spara i HA. Försök igen.");

// symbol vid kameran: mörk ring med en kameraform (form + text i listan, inte bara färg)
function symbol() {
  const c = cloth();
  const x = c.getContext("2d");
  x.beginPath(); x.arc(64, 64, 52, 0, Math.PI * 2); x.fillStyle = "rgba(20,26,46,0.92)"; x.fill();
  x.lineWidth = 8; x.strokeStyle = "#8fd8ff"; x.stroke();
  x.fillStyle = "#ffffff"; x.fillRect(30, 46, 44, 36); x.beginPath(); x.moveTo(74, 58); x.lineTo(98, 44); x.lineTo(98, 84); x.lineTo(74, 70); x.fill();
  const tex = character(c);
  const sp = sprite(tex);
  sp.renderOrder = 25; sp.scale.set(0.8, 0.8, 1);
  return sp;
}
// AX-5d: markens höjd under (x, z): stråle nedåt mot mark_*-ytorna (gräs, sluttande uppfart), annars marknivån
function groundHeight(k) {
  const surfaces = Object.entries(k._meshPerName || {}).flatMap(([n, m]) => /^mark_/.test(n) ? m : []), rc = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0);
  return (x, z) => { rc.set(new THREE.Vector3(x, 60, z), down); const t = rc.intersectObjects(surfaces, false)[0]; return (t ? t.point.y : k._data.mark?.level || 0) + 0.06; };
}
// solfjädern från kamerans fotpunkt mot målet (fov, räckvidd), i ringar som följer marken (ring 0 = fotpunkten)
function cone(c, height) {
  const [x0, z0] = c.modeKey, a = Math.atan2(c.goal[1] - z0, c.goal[0] - x0), h = (c.fov * Math.PI / 180) / 2, n = 32, R = 10, p = (r, i) => r * (n + 1) + i, pos = [], idx = [], lop = [];
  for (let r = 0; r <= R; r++) for (let i = 0; i <= n; i++) { const v = a - h + 2 * h * i / n, x = x0 + Math.cos(v) * c.range * r / R, z = z0 + Math.sin(v) * c.range * r / R; pos.push(x, height(x, z), z); if (r && i < n) idx.push(p(r - 1, i), p(r, i), p(r, i + 1), p(r - 1, i), p(r, i + 1), p(r - 1, i + 1)); }
  for (let r = 0; r <= R; r++) lop.push(p(r, 0)); for (let i = 1; i <= n; i++) lop.push(p(R, i)); for (let r = R - 1; r > 0; r--) lop.push(p(r, n));
  const g = geom(pos, idx);
  const surface = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: COLOR, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, toneMapped: false, polygonOffset: !0, polygonOffsetFactor: -2 }));
  const kg = geom(lop.flatMap((j) => pos.slice(j * 3, j * 3 + 3)));
  const edge = new THREE.LineLoop(kg, new THREE.LineBasicMaterial({ color: COLOR, transparent: true, opacity: 0.7, toneMapped: false }));
  const grp = new THREE.Group(); grp.add(surface, edge); grp.renderOrder = 20; surface.renderOrder = 20; edge.renderOrder = 21;
  return { grp, surface, edge };
}

export default {
  async start(ctx) {
    this.k = ctx.card; this.admin = !!ctx.admin; this.rad = this.k._ovRow("cameras");
    this.live = new CctvLive(this.k); this.k._cctvLayer = this;   // KAM-1: symbolerna i 3D går att trycka på (kortets _tryckPa)
    this.indoor = ovIndoor();
    this.statusEl = ovStatus();
    this.rad.append(this.indoor, this.statusEl);
    this.open = false; this.image = null; this.moves = null; this.ko = new Map();
    this.rad.addEventListener("click", (e) => this.click(e));
    this.rad.addEventListener("change", (e) => { const sel = e.target.closest("select"); if (sel && sel.dataset.act) this.othersChoice(sel); });
    this.rad.addEventListener("toggle", (e) => { if (e.target.tagName === "DETAILS") { this.open = e.target.open; this.blink(true); } }, true);
    try { await readCameras(this.k); } catch (e) { this.k._cctvMode = this.k._cctvMode || { cameras: {} }; this.error = "Kunde inte läsa kamerornas platser i HA – standardplatserna visas."; this.notify(""); }
    if (this.stopped) return;
    this.custom = customCameras(this.k._hassLive || this.k._hass); this.customSig = this.custom.map((c) => c.id).join();
    this.build3d(); this.sig3d = null;
    this.update(this.k._hass);
    this.blinkTm = setInterval(() => this.blink(), 600);
  },
  // läget per kamera ur hass (Tidsresan ger läget vid vald tid)
  modeKey(h) {
    const S = (h && h.states) || {}, out = new Map();
    for (const c of this.custom || []) {
      // svarar: kamerans bild eller någon givare har ett riktigt läge (finns bara bilden räknas den)
      const activeOnes = [], finns = [c.image, ...Object.values(c.sensors)].filter((e) => S[e]), responding = finns.some((e) => !["unavailable", "unknown"].includes(S[e].state));
      for (const t of TYPE_ORDER) { const e = c.sensors[t]; if (e && S[e] && S[e].state === "on") activeOnes.push(t); }
      // senast sett: den mest precisa typen bland de senaste ändringarna till "på" (last_changed är när den slog om)
      let latest = null;
      for (const t of TYPE_ORDER) { const e = c.sensors[t], s = e && S[e]; if (!s || !s.last_changed) continue; const ms = Date.parse(s.last_changed); if (s.state === "off" && (!latest || ms > latest.ms + 60e3)) latest = { type: t, ms }; }
      // AX-5d-F1: konen tas bara fram av en händelse de senaste 10 minuterna (en parkerad bil håller annars den tänd hela tiden); under Tidsresan gäller läget vid vald tid
      const now = this.k._hassLive && h !== this.k._hassLive ? 0 : Date.now();
      const recent = activeOnes.some((t) => t !== "motion" && !(now - Date.parse(S[c.sensors[t]].last_changed) >= 6e5));
      out.set(c.id, { activeOnes, recent, responding: finns.length > 0 && responding });
      out.get(c.id).latest = latest;
    }
    return out;
  },
  update(h) {
    if (this.stopped || !this.k) return;
    this.h = h || this.k._hass;
    const custom = customCameras(this.k._hassLive || this.h), es = custom.map((c) => c.id).join();
    if (es !== this.customSig) { this.custom = custom; this.customSig = es; this.build3d(); this.sig3d = null; }
    this.l = this.modeKey(this.h);
    const sig = [...this.l].map(([id, x]) => id + x.activeOnes.join() + x.recent + x.responding).join("|");
    if (sig !== this.sig3d) {   // rita om 3D bara när någon kamera ändrat läge (hass ändras hela tiden)
      this.sig3d = sig;
      for (const [id, x] of this.l) { const o = this.ko.get(id); if (o) { o.active = x.activeOnes.length > 0; o.someone = x.recent; o.dead = !x.responding; if (!o.active) this.colorize(o, false); } }
      this.blink(true);
    }
    this.draw();
    if (this.live) this.live.update();
    if (this.k._security) this.k._security.update();
  },
  colorize(o, turnedOn) {
    const f = o.dead ? COLOR_DEAD : o.active ? COLOR_ACTIVE : COLOR;
    o.surface.material.color.setHex(f); o.edge.material.color.setHex(f);
    o.surface.material.opacity = o.active ? (turnedOn ? 0.2 : 0.07) : o.dead ? 0.08 : 0.16;
    o.grp.visible = this.open || !!this.moves || !!o.someone;   // bara "rörelse" (snö, grenar) tar inte fram konen
  },
  blink(direct) {
    if (!this.k || !this.k._scen) return;
    const calm = this.k._withoutMotion(); if (calm && !direct) return;   // reducerad rörelse: fast starkare kon, ingen blinkning
    let modified = !!direct;
    this.phase = !this.phase;
    for (const o of this.ko.values()) { if (!direct && !(o.active && o.grp.visible)) continue; this.colorize(o, calm ? true : this.phase); modified = true; }
    if (modified) this.k._drawNow();
  },
  build3d() {
    const k = this.k; if (!k._scen) return;
    this.takeAway3d();
    this.grp = new THREE.Group(); this.grp.name = "cameras"; const mh = groundHeight(k);
    for (const c0 of this.custom || []) {
      const c = camera(k, c0.id), o = cone(c, mh), sp = symbol();
      sp.position.set(c.modeKey[0], c.height + 0.35, c.modeKey[1]); sp.name = "kamera_" + c.id;
      const post = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(c.modeKey[0], mh(c.modeKey[0], c.modeKey[1]), c.modeKey[1]), new THREE.Vector3(c.modeKey[0], c.height, c.modeKey[1])]), new THREE.LineBasicMaterial({ color: COLOR, transparent: true, opacity: 0.6, toneMapped: false }));
      this.grp.add(o.grp, sp, post);
      const gl = this.ko.get(c.id); o.active = gl ? gl.active : false; o.someone = gl ? gl.someone : false; o.dead = gl ? gl.dead : false;
      this.ko.set(c.id, o); this.colorize(o, false);
    }
    k._scen.add(this.grp); k._drawNow();
  },
  takeAway3d() { if (this.grp) { release(this.grp); this.grp = null; this.ko = new Map(); } },
  draw() {
    if (!this.l) return;
    const time = this.k._timeT != null, d2 = this.k.dataset.design === "2", now = [], rows = [];
    for (const c0 of this.custom || []) {
      const c = camera(this.k, c0.id), x = this.l.get(c.id);
      const h = this.k._hass, types = x.activeOnes.filter((t) => t !== "motion" || x.activeOnes.length === 1).map((t) => tr(h, TYPE_NAME[t])).join(", ");
      const what = !x.responding ? "svarar inte" : x.activeOnes.length ? `${types} ${tr(h, time ? "då" : "nu")}` : "lugnt";
      if (x.responding && x.activeOnes.length) now.push(d2 ? tr(h, "{vad} vid {namn}", { vad: types, namn: c.nameLabel }) : `${c.nameLabel}: ${what}`);
      const later = x.latest && !x.activeOnes.length ? ` · senast ${TYPE_NAME[x.latest.type]} ${kl(new Date(x.latest.ms))}` : "";
      const cat = what + later + (this.admin && !c.moved ? (c.fresh ? " · ny kamera – flytta den på plats" : " · platsen är en gissning") : "");
      let buttons = "";
      if (!this.admin && canSe(this.k, c)) buttons = `<span class="ovk-in"><button type="button" data-act="live" data-id="${c.id}">Live</button></span>`;
      if (this.admin) {
        buttons = `<span class="ovk-in"><button type="button" data-act="image" data-id="${c.id}" aria-pressed="${this.image === c.id}">Stillbild</button>` +
          `<button type="button" data-act="live" data-id="${c.id}">Live</button>` +
          `<button type="button" data-act="mow" data-id="${c.id}" aria-expanded="${!!(this.mow && this.mow.id === c.id)}">Klipp</button>` +
          `<button type="button" data-act="placed" data-id="${c.id}" aria-expanded="${this.placed === c.id}">Placering</button>` +
          `<button type="button" data-act="hide" data-id="${c.id}" aria-label="Dölj ${esc(c.nameLabel)} – ingen övervakningskamera">Dölj</button></span>`;
        if (this.placed === c.id) buttons += `<span class="ovk-in">` +
          `<button type="button" data-act="relocate" data-id="${c.id}" aria-pressed="${this.moves && this.moves.id === c.id && this.moves.what === "modeKey"}">Flytta i 3D</button>` +
          `<button type="button" data-act="rikta" data-id="${c.id}" aria-pressed="${this.moves && this.moves.id === c.id && this.moves.what === "goal"}">Rikta i 3D</button>` +
          `<label>Bildvinkel <select data-act="fov" data-id="${c.id}">${[60, 90, 110, 140, 180].map((v) => `<option value="${v}"${v === c.fov ? " selected" : ""}>${v}°</option>`).join("")}</select></label>` +
          `<label>Räckvidd <select data-act="range" data-id="${c.id}">${[5, 7, 10, 14, 20, 30].map((v) => `<option value="${v}"${v === c.range ? " selected" : ""}>${v} m</option>`).join("")}</select></label></span>`;
      }
      const image = this.admin && this.image === c.id ? this.imageHtml(c) : "";
      const mow = this.admin && this.mow && this.mow.id === c.id ? this.mowHtml(c) : "";
      rows.push(`<li><button type="button" class="ovpost" data-act="fly" data-id="${c.id}">${esc(c.nameLabel)}<span class="kat">${esc(cat)}</span></button>${buttons}${image}${mow}</li>`);
    }
    const n = rows.length, noneOfResponding = n > 0 && [...this.l.values()].every((x) => !x.responding);
    // tre lägen (P1): inte kopplat, svarar inte, ok – aldrig "alla lugna" utan kameror som svarar
    let sam = !n ? "<b>Inga kameror kopplade</b>" : noneOfResponding ? `<b>${n === 1 ? "kameran svarar" : "kamerorna svarar"} inte</b>` : now.length ? `<b>${esc(now.join(" · "))}</b>` : `<b>${time ? "alla lugna då" : "alla lugna"}</b>`;
    if (d2) sam = (n && !noneOfResponding && !now.length ? `<b>Lugnt vid kamerorna${time ? " då" : ""}</b>` : sam.replace(/<b>(.)/, (_, c) => "<b>" + c.toUpperCase())) + (now.length && time ? " då" : "");   // N13-7 (I39): mening först, utan "Kameror" före
    const word = d2 ? "" : "Kameror ";
    const html = !n ? ICON + `<span class="ovt">${word}${sam} <span class="ovs">· lägg till kameror i Home Assistant så syns de här</span></span>` : ICON + `<span class="ovt">${word}${sam}</span>` +
      `<details class="ovlista"${this.open ? " open" : ""}><summary>Kamerorna (${n})</summary>${this.k.dataset.design === "2" ? `<p><button type="button" data-act="sakerhet">Säkerhetsöversikt</button></p>` : ""}<ul>${rows.join("")}</ul>` + (this.admin ? hiddenOnesCameras(this.k._hassLive || this.h).map((c) => `<p class="ovs">${esc(c.nameLabel)} är dold <button type="button" data-act="show" data-id="${c.id}" aria-label="Visa ${esc(c.nameLabel)} igen">Visa igen</button></p>`).join("") : "") +
      `<p class="ovs">Tryck på en kamera för att flyga dit${canSe(this.k, this.custom[0] && camera(this.k, this.custom[0].id)) ? ", eller på kamerasymbolen i 3D för livebilden" : ""}. Konen på marken visar ungefär vad kameran ser. När listan är stängd syns den bara om kameran ser en person, ett fordon eller ett djur.${this.admin ? " Alla kameror kan vridas (PTZ) – rikta konen efter hur kameran står." : ""}</p></details>`;
    if (html === this.html) return;
    const current = this.k.shadowRoot.activeElement, focus = current && this.indoor.contains(current) ? (current.dataset.act || current.tagName) + "|" + (current.dataset.id || "") : null;
    this.indoor.innerHTML = html; this.html = html;
    const place = this.indoor.querySelector(".ovklippspel"); if (place && this.playEl) place.append(this.playEl);   // spelaren överlever omritning
    if (focus) { const el = [...this.indoor.querySelectorAll("button,summary,select")].find((x) => (x.dataset.act || x.tagName) + "|" + (x.dataset.id || "") === focus) || this.indoor.querySelector("summary"); if (el) el.focus(); }
  },
  // stillbild via kamerans entity_picture (HA:s kortlivade token) – bara admin, laddas först när admin trycker
  imageHtml(c) {
    const live = this.k._hassLive, s = live && live.states && live.states[c.image], src = s && s.attributes.entity_picture;
    if (!src) return `<p class="ovs">Ingen bild från ${esc(c.nameLabel)} just nu.</p>`;
    const t = this.imageT || (this.imageT = Date.now());
    return `<img class="ovkamera" alt="Stillbild från ${esc(c.nameLabel)}, ${kl(new Date(t))}" src="${esc(src + (src.includes("?") ? "&" : "?") + "t=" + t)}" loading="lazy" referrerpolicy="same-origin">` +
      (this.k._timeT != null ? `<p class="ovs">Bilden är från nu, inte från vald tid i Tidsresan.</p>` : "");
  },
  // klippen från minneskortet runt vald tid (Tidsresan) eller nu – prototyp, bara admin, laddas först vid tryck
  mowHtml(c) {
    const K = this.mow, when = kl(new Date(K.t)), time = this.k._timeT != null;
    let in_ = "";
    if (K.loading) in_ = `<p class="ovs" aria-busy="true">Letar klipp från ${esc(c.nameLabel)} runt ${when} …</p>`;
    else if (K.error) in_ = `<p class="ovs">${esc(K.error)}</p>`;
    else if (K.missing) in_ = `<p class="ovs">${esc(c.nameLabel)} har inga inspelningar i HA (minneskortet syns inte i mediabiblioteket).</p>`;
    else if (!K.mow.length) in_ = `<p class="ovs">Inga klipp från ${esc(c.nameLabel)} den dagen.</p>`;
    else {
      const rub = K.covered ? `Klippen runt ${when}${time ? " (vald tid)" : ""}. Det som pågick då spelas:` : `Inget klipp precis ${when}${time ? " (vald tid)" : ""}. Närmaste klipp:`;
      in_ = `<p class="ovs">${esc(rub)}</p><span class="ovk-in">` + K.mow.map((x, i) => {
        const s = Math.max(1, Math.round((x.end - x.start) / 1000)), txt = `${kl(new Date(x.start))} · ${s < 90 ? s + " s" : Math.round(s / 60) + " min"} · ${x.types.join(", ")}`;
        return `<button type="button" data-act="klippspela" data-id="${c.id}" data-nr="${i}" aria-pressed="${K.playing === i}">${esc(txt)}</button>`;
      }).join("") + `</span>` + (K.playing != null ? `<div class="ovklippspel"></div>` : "") +
        `<p class="ovs">Från kamerans minneskort (ca 35 dagar bakåt), låg upplösning. Sparas inte någon annanstans.</p>`;
    }
    return `<div class="ovklipp" role="group" aria-label="Klipp från ${esc(c.nameLabel)}">${in_}</div>`;
  },
  async openUpMow(c) {
    if (this.mow && this.mow.id === c.id) return this.closeMow("Klippen är stängda.");
    this.closeMow(null);
    const t = this.k._now(), nr = (this.mowNr = (this.mowNr || 0) + 1);
    this.mow = { id: c.id, t, loading: true }; this.open = true; this.html = null; this.draw();
    try {
      const h = this.k._hassLive || this.k._hass, M = await import("./klipp.js"), r = await M.mowAt(h, c, t);
      if (nr !== this.mowNr || this.stopped) return;
      this.mow = Object.assign({ id: c.id, t, mow: [] }, r, { loading: false });
      this.notify(r.missing ? `${c.nameLabel} har inga inspelningar i HA.` : r.mow.length ? `${r.mow.length} klipp från ${c.nameLabel}.` : `Inga klipp från ${c.nameLabel} den dagen.`);
      if (r.covered) this.play(c, r.mow.indexOf(r.covered));
    } catch (e) {
      if (nr !== this.mowNr) return;
      this.mow = { id: c.id, t, error: "Kunde inte hämta klippen från HA. Försök igen." }; this.notify(this.mow.error);
    }
    this.html = null; this.draw();
  },
  async play(c, i) {
    const K = this.mow, x = K && K.mow && K.mow[i]; if (!x) return;
    if (K.playing === i) { this.playEl = null; K.playing = null; this.html = null; this.draw(); return this.notify("Klippet är stängt."); }
    K.playing = i; this.playEl = null; this.html = null; this.draw();
    const nr = (this.mowNr = (this.mowNr || 0) + 1);
    try {
      const h = this.k._hassLive || this.k._hass, M = await import("./klipp.js"), url = await M.link(h, x.id);
      if (nr !== this.mowNr || this.stopped) return;
      const el = await M.player(h, url, `Klipp från ${c.nameLabel} ${kl(new Date(x.start))}`, c.image);
      if (nr !== this.mowNr || this.stopped) return;
      this.playEl = el;
      this.notify(`Spelar klippet från ${c.nameLabel} ${kl(new Date(x.start))}.`);
    } catch (e) { if (nr === this.mowNr) { K.playing = null; this.notify("Kunde inte spela klippet. Försök igen."); } }
    this.html = null; this.draw();
  },
  closeMow(t) { this.mowNr = (this.mowNr || 0) + 1; this.mow = null; this.playEl = null; if (t) { this.html = null; this.draw(); this.notify(t); } },
  notify,
  async click(e) {
    const b = button(e, this.rad); if (!b) return;
    const a = b.dataset.act, id = b.dataset.id, c = id && camera(this.k, id);
    if (a === "sakerhet") return import("./sakerhet.js").then((m) => m.security(this.k).openUp()).catch(console.error);   // N15 / PRODUKT-I42
    if (a === "fly" && c) this.k._flyTo(c.modeKey[0], c.modeKey[1], 14);
    else if (a === "live" && c) this.live.openUp(id);   // KAM-1: arket med livebild och PTZ (profilen avgör, inte bara admin)
    else if (!this.admin) return;
    else if (a === "image") { this.image = this.image === id ? null : id; this.imageT = null; this.open = true; this.html = null; this.draw(); this.notify(this.image ? `Stillbild från ${c.nameLabel}.` : "Bilden är stängd."); }
    else if (a === "hide" || a === "show") {
      try { await hideCamera(this.k, id, a === "hide"); this.html = null; this.update(this.k._hass); this.notify(a === "hide" ? "Kameran är dold för alla skärmar." : "Kameran visas igen."); } catch (err) { this.notify(saverError(err)); }
    }
    else if (a === "mow") this.openUpMow(c);
    else if (a === "klippspela") this.play(c, Number(b.dataset.nr));
    else if (a === "placed") { this.placed = this.placed === id ? null : id; if (!this.placed) this.cancelMove(null); this.html = null; this.draw(); }
    else if (a === "relocate" || a === "rikta") this.beginMove(id, a === "relocate" ? "modeKey" : "goal");
  },
  async othersChoice(sel) {
    if (!this.admin) return;
    const id = sel.dataset.id, f = sel.dataset.act, v = Number(sel.value);
    await this.save(id, (x) => { x[f] = v; }, `${camera(this.k, id).nameLabel}: ${f === "fov" ? "bildvinkel " + v + "°" : "räckvidd " + v + " m"}.`);
  },
  async save(id, others, text) {
    try { await saveCamera(this.k, id, others); this.build3d(); this.sig3d = null; this.update(this.k._hass); this.notify(text + " Sparat för alla skärmar."); }
    catch (err) { this.notify(saverError(err)); }
  },
  beginMove(id, what) {
    if (this.moves && this.moves.id === id && this.moves.what === what) return this.cancelMove("Avbrutet.");
    this.cancelMove(null);
    this.moves = { id, what }; this.html = null; this.draw();
    const n = camera(this.k, id).nameLabel;
    this.escL = (e) => { if (e.key === "Escape" && this.moves) this.cancelMove("Avbrutet."); };
    document.addEventListener("keydown", this.escL);
    this.notify(what === "modeKey" ? `Tryck på marken där ${n} sitter. Esc avbryter.` : `Tryck på marken dit ${n} tittar. Esc avbryter.`);
    this.k._pressHook = (e) => {
      const p = this.k._groundPoint(e); if (!p) { this.notify("Tryck på marken. Esc avbryter."); return true; }
      const f = this.moves; this.cancelMove(null);
      const modeKey = [Math.round(p.x * 100) / 100, Math.round(p.z * 100) / 100];
      this.save(f.id, (x) => {
        const c = camera(this.k, f.id);
        if (f.what === "modeKey") { const dx = c.goal[0] - c.modeKey[0], dz = c.goal[1] - c.modeKey[1]; x.modeKey = modeKey; x.goal = [modeKey[0] + dx, modeKey[1] + dz]; }   // flytt behåller riktningen
        else { x.goal = modeKey; if (!x.modeKey) x.modeKey = c.modeKey; }
      }, f.what === "modeKey" ? `${n} är flyttad.` : `${n} är riktad.`);
      return true;
    };
  },
  cancelMove(t) {
    if (this.escL) { document.removeEventListener("keydown", this.escL); this.escL = null; }
    const var_ = !!this.moves; this.moves = null;
    if (this.k && this.k._pressHook) this.k._pressHook = null;
    if (t) this.notify(t);
    if (var_) { this.html = null; this.draw(); this.blink(true); }
  },
  // KAM-1: tryck i 3D. Kamerasymbolen träffas inom minst 48 × 48 px även utzoomat (som robotarna, fn/robotar.js)
  pickUp(e) {
    const k = this.k; if (!k._cam || !this.grp || this.moves || k._entMove || k._lampMove || k._plantMove || k._zbMove || (k._networkLayer && k._networkLayer.move) || (k._networkPanelModule && k._networkPanelModule.turnedOn())) return null;   // NET-5: kamerorna är gömda i nätläget
    const r = k._canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, v = new THREE.Vector3(); let bestOf = null, spacing = Infinity;
    for (const sp of this.grp.children) {
      if (!sp.isSprite || !sp.name.startsWith("kamera_")) continue;
      v.copy(sp.position); const l = v.distanceTo(k._cam.position); v.project(k._cam); if (v.z > 1 || v.z < -1) continue;
      const pxm = r.height / (2 * Math.tan(k._cam.fov * Math.PI / 360) * l) * (k._cam.zoom || 1), half = Math.max(24, sp.scale.x / 2 * pxm);
      const dx = Math.abs((v.x + 1) / 2 * r.width - x), dy = Math.abs((1 - v.y) / 2 * r.height - y);
      if (dx <= half && dy <= half && dx + dy < spacing) { spacing = dx + dy; bestOf = sp.name.slice(7); }
    }
    return bestOf;
  },
  show(id) { this.live.openUp(id); },
  stop() {
    clearInterval(this.blinkTm); clearTimeout(this.stm);
    if (this.live) this.live.close();
    if (this.k && this.k._cctvLayer === this) this.k._cctvLayer = null;
    this.stopped = true; if (!this.k) return;
    this.cancelMove(null); this.closeMow(null);
    this.takeAway3d(); this.k._ovTakeAway("cameras"); this.k._drawNow();
  },
};
