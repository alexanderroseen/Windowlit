import { whenText } from "./busstid.js";
// Bussen på gatan (PLAN-3D fas 1): nästa avgång från originalhuset i klartext + bussen som rullar in på Knöppelåsvägen och står vid
// hållplatsen vid förväntad avgång (realtid om Trafiklab har det, annars tidtabell) och kör vidare åt rätt håll.
// Gatorna, hållplatsen och rutten kommer ur OpenStreetMap via hus.json omgivning (sg_hus.py). Läget är härlett ur tiden, inte GPS.
// Animation bara under bussens minut; vid reducerad rörelse står bussen bara vid hållplatsen från 1 min före till avgång.
import { geom, THREE, esc, kl, ICON, data, textSign, nextCell, release, character } from "../oversikt.js";
import { follow } from "./halager.js";
// SL-33: ritverktyget (fn/bussrita.js) laddas först när admin trycker Rita/Ändra bussvägen
const valid = (v) => !!v && Array.isArray(v.route) && v.route.length >= 2 && !!v.route[v.hold] && v.route.every((q) => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1]));

const V = 8.3;          // m/s ≈ 30 km/h (skyltat 30)
const BRAKE = 5;        // s inbromsning/acceleration
// s vid hållplatsen: utan realtid 2 min, bussen kan vara sen
const wait = (n) => n.realtime ? 45 : 120;
// behåll en tur som sensorn tar bort innan bussen kört
function keep(g, fresh, now) {
  return fresh && [...(g || []).filter((x) => x.time - now < 18e4 && now - x.time <= (wait(x) + 60) * 1e3 && !fresh.some((y) => Math.abs((y.plan || y.time) - (x.plan || x.time)) < 6e4)), ...fresh];
}
const SIDE = 1.7;       // m till höger om vägens mitt (högertrafik)

// SL-30: färgen ur kortets val ("#rrggbb" eller [r,g,b] från redigeraren) eller modellen, annars neutral blå
const colour = (v) => Array.isArray(v) && v.length === 3 ? (v[0] << 16) | (v[1] << 8) | v[2] : /^#[0-9a-f]{6}$/i.test(v || "") ? parseInt(v.slice(1), 16) : 0x2a62b8;
function timeOf(t) { if (!t) return null; const d = new Date(t); return Number.isFinite(d.getTime()) ? d : null; }

export default {
  start(ctx) {
    this.k = ctx.card; this.rad = this.k._ovRow("bus");
    this.o = data(this.k).bus;
    this.rad.addEventListener("click", (e) => {
      const b = e.target.closest("[data-act]"); if (!b) return;
      if (b.dataset.act === "busStop") this.fly(); else if (this.k.isAdmin()) import("./bussrita.js").then((m) => { this.drawLib = m; if (this.k) m.click(this, b.dataset.act); }).catch(console.error);
    });
    if (this.o) this.buildSurroundings();
    this.update(this.k._hass);
    if (this.k._hass && this.k._hass.connection) this.of = follow(this.k._hass, "sg_buss", (v) => this.assign(v));
    this.t = setInterval(() => { this.text(); this.awake(); }, 5000);
  },
  // SL-33: den ritade vägen (sg_buss) går före modellens karta
  assign(v) {
    const sig = JSON.stringify(valid(v) ? v : null); if (sig === this.sig) return;
    const first = this.sig === undefined; this.sig = sig; this.own = valid(v);
    if (first && !this.own) return;
    const m = data(this.k).bus;
    this.o = this.own ? { ...(m || {}), route: v.route, busStop: v.route[v.hold] } : m;
    this.teardown(); if (this.o) this.buildSurroundings();
    this.html = null; this.text(); this.awake(); this.k._drawNow();
  },
  teardown() {
    this.k._panLimit = null; this.snowSig = null; this.signSig = null;
    if (this.grp) release(this.grp);
    this.grp = this.bus = this.forward = this.against = this.info = this.mark = null;
  },
  departures(h, id = this.k._config.bus || (this.o && this.o.sensor)) {
    const s = id && h && h.states && h.states[id];
    if (!s || s.state === "unavailable") return null;
    const a = s.attributes, itemList = Array.isArray(a.upcoming) && a.upcoming.length ? a.upcoming : [a];
    return itemList.map((x) => ({ line: x.line, against: x.direction || x.destination, plan: timeOf(x.scheduled_time), time: timeOf(x.expected_time || x.scheduled_time),
      realtime: !!x.real_time, later: Math.round(Number(x.delay_minutes != null ? x.delay_minutes : (x.delay || 0) / 60)) || 0, setting: !!x.canceled })).filter((x) => x.time);
  },
  // SL-29: andra hållet (egen valbar entitet) – bara bussen i bilden, ingen text
  idAgainst() { return this.k._config.bus_against || (this.o && this.o.sensor_against); },
  update(h) {
    const now = this.k._now();
    this.itemList = keep(this.itemList, this.departures(h), now); this.listAgainst = keep(this.listAgainst, this.departures(h, this.idAgainst() || ""), now);
    this.text(); this.awake();
  },
  next() {
    const now = this.k._now();
    return (this.itemList || []).find((x) => x.time.getTime() + wait(x) * 1000 > now) || null;
  },
  text() {
    if (!this.k._scen) return;
    if (this.drawing) { const r = this.drawLib.rowHtml(this.drawing, this.own); if (r !== this.html) this.rad.innerHTML = this.html = r; return; }
    const n = this.next(), now = this.k._now();
    let t;
    this.urgent = false;
    if (!this.itemList) t = "<b>Bussen:</b> ingen bussinformation just nu.";
    else if (!n) t = "<b>Bussen:</b> inga fler avgångar just nu.";
    else {
      const min = Math.round((n.time.getTime() - now) / 60000);
      let when = n.setting ? `<span class="inst">${kl(n.time)}</span> <b>inställd</b>` : min <= 0 ? "<b>går nu</b>" : min < 60 ? `<b>om ${min} min</b> (${kl(n.time)})` : `<b>${whenText(min, n.time)}</b>`;
      const source = n.setting ? "" : n.later > 0 ? ` · ${n.later} min sen` : n.realtime ? " · realtid" : " · tidtabell";
      const times = (this.o && this.o.walkTime_min) || 1, fv = (this.o && this.o.earlyWarning_min) || 5;
      this.urgent = !n.setting && min >= 0 && min <= fv;
      if (this.urgent) when += min - times > 0 ? ` · <b>gå senast ${kl(new Date(n.time.getTime() - times * 60000))}</b>` : min >= times ? " · <b>gå nu</b>" : "";
      const dar = this.itemList.filter((x) => x !== n && x.time > n.time).slice(0, 2).map((x) => kl(x.time) + (x.setting ? " (inställd)" : ""));
      t = this.k.dataset.design === "2" && !n.setting ? `<b>Buss ${esc(n.line || "")} går ${min <= 0 ? "nu" : whenText(min, n.time)}</b> mot ${esc(n.against || "")}${when.replace(/^<b>[^<]*<\/b>/, "")}<span`   // N13-7 (I39): mening först
        : `<b>Buss ${esc(n.line || "")}</b> mot ${esc(n.against || "")} · ${when}<span class="ovs">${source}${dar.length ? " · sedan " + dar.join(", ") : ""}</span>`;
    }
    const html = ICON.bus + `<span class="ovt">${t}</span>` + (this.o || this.k.isAdmin() ? '<span class="ovk">' + (this.o ? '<button type="button" data-act="busStop">Visa hållplatsen</button>' : "")
      + (this.k.isAdmin() ? `<button type="button" data-act="rit">${this.o ? "Ändra bussvägen" : "Rita bussvägen"}</button>` : "") + "</span>" : "");
    if (html !== this.html) { this.rad.innerHTML = html; this.html = html; }
    this.rad.classList.toggle("brattom", !!(n && this.urgent));
    this.sign(n);
  },
  fly() { const [x, z] = this.o.busStop; this.k._flyTo(x, z, 38); },
  // gatorna (asfalt), mark runt tomten, hållplatsskylt och bussen
  buildSurroundings() {
    const k = this.k, d = data(k), g0 = (k._data.mark && k._data.mark.level) || 0, grp = new THREE.Group(); grp.name = "surroundings";
    const mat = (c) => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide });
    const grass = (k._data.material && k._data.material.mark && k._data.material.mark.c) || "#5f7a4a";   // samma gräs som tomten
    this.grassColor = grass; this.mark = mat(grass); this.asphalt = mat(0x3b3f47);
    const mark = new THREE.Mesh(new THREE.PlaneGeometry(320, 320).rotateX(-Math.PI / 2), this.mark);
    mark.position.set(5, g0 - 0.16, -5); mark.receiveShadow = !!k._level.shadows; mark.name = "omgivning_mark"; grp.add(mark);
    for (const v of d.roads && d.roads.length ? d.roads : [{ nameLabel: "bussen", width: 5.5, p: this.o.route }]) {
      const p = v.p, b = v.width / 2, pos = [], idx = [];
      for (let i = 0; i < p.length; i++) {
        const a = p[Math.max(0, i - 1)], c = p[Math.min(p.length - 1, i + 1)], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz) || 1;
        const nx = -dz / l * b, nz = dx / l * b;
        pos.push(p[i][0] + nx, g0 - 0.12, p[i][1] + nz, p[i][0] - nx, g0 - 0.12, p[i][1] - nz);
        if (i) { const j = i * 2; idx.push(j - 2, j - 1, j, j - 1, j + 1, j); }
      }
      const geo = geom(pos, idx); geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, this.asphalt); m.receiveShadow = !!k._level.shadows; m.name = "omgivning_vag_" + v.nameLabel; grp.add(m);
    }
    // hållplatsen: stolpe + grön H-skylt på trottoaren till höger om bussen
    const [hx, hz] = this.o.busStop, r = this.o.route, i = r.findIndex((q) => q[0] === hx && q[1] === hz), a = r[Math.max(0, i - 1)], c = r[Math.min(r.length - 1, i + 1)];
    const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, rx = -(c[1] - a[1]) / l, rz = (c[0] - a[0]) / l;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 8), mat(0x9aa0a8));
    const sx = hx + rx * 4.6, sz = hz + rz * 4.6;   // mot höger sida: (-dz, dx) pekar åt höger i modellens x/z
    post.position.set(sx, g0 + 1.3, sz); grp.add(post);
    const cv = document.createElement("canvas"); cv.width = 128; cv.height = 160;
    const x = cv.getContext("2d"); x.fillStyle = "#1d7a3e"; x.fillRect(0, 0, 128, 160); x.fillStyle = "#f6d23c"; x.fillRect(8, 8, 112, 144);
    x.fillStyle = "#1d7a3e"; x.font = "bold 110px system-ui,sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("H", 64, 84);
    const tx = character(cv);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, 0.5), [mat(0x1d7a3e), mat(0x1d7a3e), mat(0x1d7a3e), mat(0x1d7a3e), new THREE.MeshLambertMaterial({ map: tx }), new THREE.MeshLambertMaterial({ map: tx })]);
    sign.position.set(sx, g0 + 2.45, sz); sign.rotation.y = Math.atan2(rx, rz) + Math.PI / 2; grp.add(sign);
    this.info = textSign(["", ""], { width: 512, height: 190, scale: 5.2 });
    this.info.position.set(sx, g0 + 4.6, sz); this.info.name = "buss_skylt"; this.info.material.depthTest = false;   // ägaren 2026-12-13: skylten klipptes av marken/kanten bakom – ritas ovanpå som övriga lappar
    grp.add(this.info);
    // rutten med båglängd, hållplatsen på rätt avstånd; andra hållet = samma rutt baklänges (SIDA lägger bussen på rätt sida)
    const track = (q, ih) => {
      const p = q.map((v) => new THREE.Vector2(v[0], v[1])), s = [0];
      for (let j = 1; j < p.length; j++) s.push(s[j - 1] + p[j].distanceTo(p[j - 1]));
      const bus = this.buildBus(); bus.visible = false; buses.add(bus);
      return { p, s, sHold: s[Math.max(0, ih)], bus };
    };
    const buses = new THREE.Group(); buses.name = "bussen"; grp.add(buses);   // gemensam grupp för båda
    this.forward = track(r, i); this.bus = this.forward.bus;
    this.against = null;
    if (this.idAgainst()) {
      this.against = track([...r].reverse(), r.length - 1 - i);
      const s2 = post.clone(); s2.position.set(hx - rx * 4.6, g0 + 1.3, hz - rz * 4.6); grp.add(s2);
      const h2 = sign.clone(); h2.position.set(hx - rx * 4.6, g0 + 2.45, hz - rz * 4.6); grp.add(h2);
    }
    k._scen.add(grp); this.grp = grp;
    k._panLimit = [Math.min(-24, hx - 12), Math.min(-26, hz - 12), Math.max(32, hx + 12), Math.max(18, hz + 12)];   // hållplatsen ska gå att centrera
    this.snowSig = null; this.snowCheck();
  },
  // LLT-buss (Luleå Lokaltrafik): röd 12 m låggolvsbuss, svart fönsterband, stor vindruta, två dörrar på höger sida,
  // linjeskylt fram och "LLT" på sidorna. Lokalt +x = fram, +z = höger sida (dörrsidan).
  buildBus() {
    const k = this.k, g = new THREE.Group(); g.name = "buss_fordon";
    const m = (c, e) => new THREE.MeshLambertMaterial({ color: c, emissive: e || 0x000000 });
    const L = 12, H = 3.05, B = 2.55, shadow = !!k._level.shadows, ROD = colour(k._config.busColor || (this.o && this.o.colour)), GLASS = 0x141a22;
    const nameLabel = String(k._config.busText ?? (this.o && this.o.text) ?? "").slice(0, 10);   // SL-30: bolagets märkning på sidan, tom = ingen
    const box = (w, h, d, mat, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); b.position.set(x, y, z); g.add(b); return b; };
    const rod = m(ROD, new THREE.Color(ROD).multiplyScalar(0.45)), glass = m(GLASS, 0xd8b070), black = m(0x16181c), gray = m(0x9aa0a6);
    box(L, 0.3, B - 0.06, black, 0, 0.32, 0);                                   // kjol mellan hjulen
    box(L, 0.85, B, rod, 0, 0.88, 0).castShadow = shadow;                         // nedre kaross
    box(L - 0.5, 1.3, B + 0.02, glass, -0.15, 1.96, 0);                            // fönsterband runt om
    for (const x of [-4, -1.3, 1.6, 3.4]) box(0.12, 1.3, B + 0.04, rod, x, 1.96, 0);   // fönsterstolpar
    box(L, 0.42, B, rod, 0, 2.8, 0).castShadow = shadow;                          // tak
    box(L - 0.2, 0.08, B - 0.2, rod, 0, 3.05, 0);                                 // takets rundning
    box(4.2, 0.32, 1.9, gray, -2.2, 3.2, 0);                                       // aggregat/batterier på taket
    box(0.06, 1.6, B - 0.2, glass, L / 2 + 0.01, 1.85, 0);                        // vindruta
    box(0.06, 1.0, B - 0.2, glass, -L / 2 - 0.01, 2.05, 0);                       // bakruta
    for (const [x, w] of [[L / 2 - 1.05, 1.25], [-0.2, 1.3]]) box(w, 2.35, 0.04, glass, x, 1.5, B / 2 + 0.01);   // dörrarna (höger sida)
    // "LLT" på båda sidor och linjeskylten fram (bärnsten på svart)
    const side = document.createElement("canvas"); side.width = 256; side.height = 64;
    const sx = side.getContext("2d"); sx.fillStyle = "#" + new THREE.Color(ROD).getHexString(); sx.fillRect(0, 0, 256, 64); sx.fillStyle = "#ffffff"; sx.font = "bold 50px system-ui,sans-serif"; sx.textBaseline = "middle"; sx.fillText(nameLabel, 10, 34);
    const st = character(side);
    for (const z of nameLabel ? [B / 2 + 0.012, -B / 2 - 0.012] : []) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.65), new THREE.MeshLambertMaterial({ map: st }));
      p.position.set(z > 0 ? -3.2 : 3.2, 0.9, z); if (z < 0) p.rotation.y = Math.PI; g.add(p);
    }
    const cv = document.createElement("canvas"); cv.width = 256; cv.height = 48;
    g.userData.front = { cv, tex: character(cv), text: null };
    const fs = new THREE.Mesh(new THREE.PlaneGeometry(B - 0.4, 0.34), new THREE.MeshBasicMaterial({ map: g.userData.front.tex, toneMapped: false }));
    fs.rotation.y = Math.PI / 2; fs.position.set(L / 2 + 0.05, 2.78, 0); g.add(fs);
    g.userData.nm = [rod, glass]; const lamps = g.userData.lamps = [];
    for (const z of [-0.95, 0.95]) { const l = box(0.05, 0.16, 0.36, m(0x777777, 0xfff3d6), L / 2 + 0.02, 0.72, z); lamps.push(l); }
    for (const z of [-1.05, 1.05]) { const l = box(0.05, 0.42, 0.16, m(0x551111, 0xff2a1a), -L / 2 - 0.02, 1.0, z); lamps.push(l); }
    const wheel = new THREE.CylinderGeometry(0.5, 0.5, 0.3, 18).rotateX(Math.PI / 2), nav = new THREE.CylinderGeometry(0.24, 0.24, 0.32, 12).rotateX(Math.PI / 2);
    for (const x of [L / 2 - 2.7, -L / 2 + 3.1]) for (const z of [-B / 2 + 0.14, B / 2 - 0.14]) {
      const w = new THREE.Mesh(wheel, black); w.position.set(x, 0.5, z); g.add(w);
      const n = new THREE.Mesh(nav, gray); n.position.set(x, 0.5, z); g.add(n);
    }
    return g;
  },
  frontSign(n, bus = this.bus) {
    const t = n ? `${n.line || ""} ${n.against || ""}`.trim() : "", f = bus && bus.userData.front;
    if (!f || t === f.text) return;
    f.text = t;
    const x = f.cv.getContext("2d"); x.fillStyle = "#050505"; x.fillRect(0, 0, 256, 48);
    x.fillStyle = "#ffb43a"; x.font = "bold 34px system-ui,sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(t, 128, 26);
    f.tex.needsUpdate = true;
  },
  sign(n) {
    if (!this.info) return;
    const now = this.k._now();
    let r = [(this.o && this.o.nameLabel) || "Hållplatsen", "ingen avgång"], o = {};
    if (n) {
      const min = Math.round((n.time.getTime() - now) / 60000);
      r = [`${n.line || ""} ${n.against || ""}`.trim(), n.setting ? `${kl(n.time)} inställd` : min <= 0 ? "går nu" : whenText(min, n.time)];
      if (n.setting) o = { crossOut: 1, frame: "#ffb020" };
    }
    const sig = r.join("|") + (o.crossOut || "");
    if (sig !== this.signSig) { this.signSig = sig; this.info.userData.draw(r, o); this.k._drawNow(); }
    this.frontSign(n);
  },
  snowCheck() {   // marken utanför tomten har tomtens färg (årstidens gräs och snön, HM-7), gatan följer snön
    const k = this.k, snow = !!k._snow_on, tm = k._meshPerName && k._meshPerName.ground_plot && k._meshPerName.ground_plot[0];
    const colour = tm ? tm.material.color.getHex() : snow ? 0xdfe7f2 : new THREE.Color(this.grassColor).getHex(), sig = snow + ":" + colour;
    if (sig === this.snowSig || !this.mark) return;
    this.snowSig = sig;
    this.mark.color.setHex(colour); this.asphalt.color.set(snow ? 0x7c818b : 0x3b3f47);
  },
  // var på rutten bussen är vid tiden t (null = inte i bild)
  modeKey(t, track = this.forward, itemList = this.itemList) {
    if (!track) return null;
    for (const n of itemList || []) { if (n.setting) continue; const s = this.modeFor(n, t, track); if (s != null) return s; }   // den avgång som är i bild just nu
    return null;
  },
  modeFor(n, t, track = this.forward) {
    const T = n.time.getTime(), d = (t - T) / 1000, star = wait(n);
    if (this.k._withoutMotion()) return d >= -60 && d <= star ? track.sHold : null;
    let s;
    if (d < 0) { const f = -d; s = track.sHold - (f < BRAKE ? V * f * f / (2 * BRAKE) : V * (f - BRAKE / 2)); }
    else if (d <= star) s = track.sHold;
    else { const f = d - star; s = track.sHold + (f < BRAKE ? V * f * f / (2 * BRAKE) : V * (f - BRAKE / 2)); }
    return s >= 0 && s <= track.s[track.s.length - 1] ? s : null;
  },
  putAt(s, track = this.forward) {
    let j = 1; while (j < track.s.length - 1 && track.s[j] < s) j++;
    const a = track.p[j - 1], b = track.p[j], f = (s - track.s[j - 1]) / ((track.s[j] - track.s[j - 1]) || 1);
    const x = a.x + (b.x - a.x) * f, z = a.y + (b.y - a.y) * f, dx = b.x - a.x, dz = b.y - a.y, l = Math.hypot(dx, dz) || 1;
    const g0 = (this.k._data.mark && this.k._data.mark.level) || 0;
    track.bus.position.set(x - dz / l * SIDE, g0 - 0.12, z + dx / l * SIDE);
    track.bus.rotation.y = Math.atan2(-dz, dx);
    const night = this.k._night || 0;
    for (const l2 of track.bus.userData.lamps) l2.material.emissiveIntensity = 0.3 + 1.6 * night;
    for (const m of track.bus.userData.nm) m.emissiveIntensity = this.k._config.idle_busLight === false ? 0 : night;   // VILA-RAD: tänd kupé och kaross som syns i mörker
  },
  tracks() { return [[this.forward, this.itemList], [this.against, this.listAgainst]].filter(([b]) => b); },
  // väcker ritningen när en buss är (eller blir) i bild
  awake() {
    if (!this.bus || !this.k._scen) return;
    this.snowCheck();
    const now = this.k._now();
    if (this.against) this.frontSign((this.listAgainst || []).find((x) => x.time.getTime() + wait(x) * 1000 > now), this.against.bus);
    if (this.tracks().some(([b, l]) => b.bus.visible || this.modeKey(now, b, l) != null)) this.k._drawNow();
  },
  instant() {
    if (!this.bus) return;
    const now = this.k._now();
    for (const [track, itemList] of this.tracks()) {
      const s = this.modeKey(now, track, itemList);
      track.bus.visible = s != null;
      if (s == null) continue;
      this.putAt(s, track);
      if (s !== track.sHold) nextCell(this.k);
    }
  },
  stop() {
    clearInterval(this.t); if (this.of) this.of();
    const k = this.k; if (!k) return;
    if (this.drawLib) this.drawLib.finish(this); this.teardown(); this.sig = undefined;
    k._ovTakeAway("bus");
    k._drawNow();
  },
};
