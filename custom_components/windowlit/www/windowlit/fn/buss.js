// Bussen på gatan (PLAN-3D fas 1): nästa avgång från originalhuset i klartext + bussen som rullar in på Knöppelåsvägen och står vid
// hållplatsen vid förväntad avgång (realtid om Trafiklab har det, annars tidtabell) och kör vidare åt rätt håll.
// Gatorna, hållplatsen och rutten kommer ur OpenStreetMap via hus.json omgivning (sg_hus.py). Läget är härlett ur tiden, inte GPS.
// Animation bara under bussens minut; vid reducerad rörelse står bussen bara vid hållplatsen från 1 min före till avgång.
import { geom, THREE, esc, kl, IKON, data, textSkylt, nastaRuta, frigor, tecken } from "../oversikt.js";
import { folj } from "./halager.js";
// SL-33: ritverktyget (fn/bussrita.js) laddas först när admin trycker Rita/Ändra bussvägen
const giltig = (v) => !!v && Array.isArray(v.rutt) && v.rutt.length >= 2 && !!v.rutt[v.hall] && v.rutt.every((q) => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1]));

const V = 8.3;          // m/s ≈ 30 km/h (skyltat 30)
const BROMS = 5;        // s inbromsning/acceleration
// s vid hållplatsen: utan realtid 2 min, bussen kan vara sen
const vanta = (n) => n.realtid ? 45 : 120;
// behåll en tur som sensorn tar bort innan bussen kört
function behall(g, ny, nu) {
  return ny && [...(g || []).filter((x) => x.tid - nu < 18e4 && nu - x.tid <= (vanta(x) + 60) * 1e3 && !ny.some((y) => Math.abs((y.plan || y.tid) - (x.plan || x.tid)) < 6e4)), ...ny];
}
const SIDA = 1.7;       // m till höger om vägens mitt (högertrafik)

// SL-30: färgen ur kortets val ("#rrggbb" eller [r,g,b] från redigeraren) eller modellen, annars neutral blå
const farg = (v) => Array.isArray(v) && v.length === 3 ? (v[0] << 16) | (v[1] << 8) | v[2] : /^#[0-9a-f]{6}$/i.test(v || "") ? parseInt(v.slice(1), 16) : 0x2a62b8;
function tidAv(t) { if (!t) return null; const d = new Date(t); return Number.isFinite(d.getTime()) ? d : null; }

export default {
  start(ctx) {
    this.k = ctx.kort; this.rad = this.k._ovRad("buss");
    this.o = data(this.k).buss;
    this.rad.addEventListener("click", (e) => {
      const b = e.target.closest("[data-act]"); if (!b) return;
      if (b.dataset.act === "hallplats") this.flyg(); else if (this.k.arAdmin()) import("./bussrita.js").then((m) => { this.ritlib = m; if (this.k) m.klick(this, b.dataset.act); }).catch(console.error);
    });
    if (this.o) this.byggOmgivning();
    this.uppdatera(this.k._hass);
    if (this.k._hass && this.k._hass.connection) this.av = folj(this.k._hass, "sg_buss", (v) => this.satt(v));
    this.t = setInterval(() => { this.text(); this.vak(); }, 5000);
  },
  // SL-33: den ritade vägen (sg_buss) går före modellens karta
  satt(v) {
    const sig = JSON.stringify(giltig(v) ? v : null); if (sig === this.sig) return;
    const forsta = this.sig === undefined; this.sig = sig; this.egen = giltig(v);
    if (forsta && !this.egen) return;
    const m = data(this.k).buss;
    this.o = this.egen ? { ...(m || {}), rutt: v.rutt, hallplats: v.rutt[v.hall] } : m;
    this.riv(); if (this.o) this.byggOmgivning();
    this.html = null; this.text(); this.vak(); this.k._ritaNu();
  },
  riv() {
    this.k._panGrans = null; this.snoSig = null; this.skyltSig = null;
    if (this.grp) frigor(this.grp);
    this.grp = this.buss = this.fram = this.mot = this.info = this.mark = null;
  },
  avgangar(h, id = this.k._config.buss || (this.o && this.o.sensor)) {
    const s = id && h && h.states && h.states[id];
    if (!s || s.state === "unavailable") return null;
    const a = s.attributes, lista = Array.isArray(a.upcoming) && a.upcoming.length ? a.upcoming : [a];
    return lista.map((x) => ({ linje: x.line, mot: x.direction || x.destination, plan: tidAv(x.scheduled_time), tid: tidAv(x.expected_time || x.scheduled_time),
      realtid: !!x.real_time, sen: Math.round(Number(x.delay_minutes != null ? x.delay_minutes : (x.delay || 0) / 60)) || 0, inst: !!x.canceled })).filter((x) => x.tid);
  },
  // SL-29: andra hållet (egen valbar entitet) – bara bussen i bilden, ingen text
  idMot() { return this.k._config.buss_mot || (this.o && this.o.sensor_mot); },
  uppdatera(h) {
    const nu = this.k._nu();
    this.lista = behall(this.lista, this.avgangar(h), nu); this.listaMot = behall(this.listaMot, this.avgangar(h, this.idMot() || ""), nu);
    this.text(); this.vak();
  },
  nasta() {
    const nu = this.k._nu();
    return (this.lista || []).find((x) => x.tid.getTime() + vanta(x) * 1000 > nu) || null;
  },
  text() {
    if (!this.k._scen) return;
    if (this.rit) { const r = this.ritlib.radHtml(this.rit, this.egen); if (r !== this.html) this.rad.innerHTML = this.html = r; return; }
    const n = this.nasta(), nu = this.k._nu();
    let t;
    this.brattom = false;
    if (!this.lista) t = "<b>Bussen:</b> ingen bussinformation just nu.";
    else if (!n) t = "<b>Bussen:</b> inga fler avgångar just nu.";
    else {
      const min = Math.round((n.tid.getTime() - nu) / 60000);
      let nar = n.inst ? `<span class="inst">${kl(n.tid)}</span> <b>inställd</b>` : min <= 0 ? "<b>går nu</b>" : `<b>om ${min} min</b> (${kl(n.tid)})`;
      const kalla = n.inst ? "" : n.sen > 0 ? ` · ${n.sen} min sen` : n.realtid ? " · realtid" : " · tidtabell";
      const gang = (this.o && this.o.gangtid_min) || 1, fv = (this.o && this.o.forvarning_min) || 5;
      this.brattom = !n.inst && min >= 0 && min <= fv;
      if (this.brattom) nar += min - gang > 0 ? ` · <b>gå senast ${kl(new Date(n.tid.getTime() - gang * 60000))}</b>` : min >= gang ? " · <b>gå nu</b>" : "";
      const dar = this.lista.filter((x) => x !== n && x.tid > n.tid).slice(0, 2).map((x) => kl(x.tid) + (x.inst ? " (inställd)" : ""));
      t = this.k.dataset.design === "2" && !n.inst ? `<b>Buss ${esc(n.linje || "")} går ${min <= 0 ? "nu" : `om ${min} min`}</b> mot ${esc(n.mot || "")}${nar.replace(/^<b>[^<]*<\/b>/, "")}<span`   // N13-7 (I39): mening först
        : `<b>Buss ${esc(n.linje || "")}</b> mot ${esc(n.mot || "")} · ${nar}<span class="ovs">${kalla}${dar.length ? " · sedan " + dar.join(", ") : ""}</span>`;
    }
    const html = IKON.buss + `<span class="ovt">${t}</span>` + (this.o || this.k.arAdmin() ? '<span class="ovk">' + (this.o ? '<button type="button" data-act="hallplats">Visa hållplatsen</button>' : "")
      + (this.k.arAdmin() ? `<button type="button" data-act="rit">${this.o ? "Ändra bussvägen" : "Rita bussvägen"}</button>` : "") + "</span>" : "");
    if (html !== this.html) { this.rad.innerHTML = html; this.html = html; }
    this.rad.classList.toggle("brattom", !!(n && this.brattom));
    this.skylt(n);
  },
  flyg() { const [x, z] = this.o.hallplats; this.k._flygTill(x, z, 38); },
  // gatorna (asfalt), mark runt tomten, hållplatsskylt och bussen
  byggOmgivning() {
    const k = this.k, d = data(k), g0 = (k._data.mark && k._data.mark.niva) || 0, grp = new THREE.Group(); grp.name = "omgivning";
    const mat = (c) => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide });
    const gras = (k._data.material && k._data.material.mark && k._data.material.mark.c) || "#5f7a4a";   // samma gräs som tomten
    this.grasFarg = gras; this.mark = mat(gras); this.asfalt = mat(0x3b3f47);
    const mark = new THREE.Mesh(new THREE.PlaneGeometry(320, 320).rotateX(-Math.PI / 2), this.mark);
    mark.position.set(5, g0 - 0.16, -5); mark.receiveShadow = !!k._niva.skuggor; mark.name = "omgivning_mark"; grp.add(mark);
    for (const v of d.vagar && d.vagar.length ? d.vagar : [{ namn: "bussen", bredd: 5.5, p: this.o.rutt }]) {
      const p = v.p, b = v.bredd / 2, pos = [], idx = [];
      for (let i = 0; i < p.length; i++) {
        const a = p[Math.max(0, i - 1)], c = p[Math.min(p.length - 1, i + 1)], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz) || 1;
        const nx = -dz / l * b, nz = dx / l * b;
        pos.push(p[i][0] + nx, g0 - 0.12, p[i][1] + nz, p[i][0] - nx, g0 - 0.12, p[i][1] - nz);
        if (i) { const j = i * 2; idx.push(j - 2, j - 1, j, j - 1, j + 1, j); }
      }
      const geo = geom(pos, idx); geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, this.asfalt); m.receiveShadow = !!k._niva.skuggor; m.name = "omgivning_vag_" + v.namn; grp.add(m);
    }
    // hållplatsen: stolpe + grön H-skylt på trottoaren till höger om bussen
    const [hx, hz] = this.o.hallplats, r = this.o.rutt, i = r.findIndex((q) => q[0] === hx && q[1] === hz), a = r[Math.max(0, i - 1)], c = r[Math.min(r.length - 1, i + 1)];
    const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, rx = -(c[1] - a[1]) / l, rz = (c[0] - a[0]) / l;
    const stolpe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 8), mat(0x9aa0a8));
    const sx = hx + rx * 4.6, sz = hz + rz * 4.6;   // mot höger sida: (-dz, dx) pekar åt höger i modellens x/z
    stolpe.position.set(sx, g0 + 1.3, sz); grp.add(stolpe);
    const cv = document.createElement("canvas"); cv.width = 128; cv.height = 160;
    const x = cv.getContext("2d"); x.fillStyle = "#1d7a3e"; x.fillRect(0, 0, 128, 160); x.fillStyle = "#f6d23c"; x.fillRect(8, 8, 112, 144);
    x.fillStyle = "#1d7a3e"; x.font = "bold 110px system-ui,sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("H", 64, 84);
    const tx = tecken(cv);
    const skylt = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, 0.5), [mat(0x1d7a3e), mat(0x1d7a3e), mat(0x1d7a3e), mat(0x1d7a3e), new THREE.MeshLambertMaterial({ map: tx }), new THREE.MeshLambertMaterial({ map: tx })]);
    skylt.position.set(sx, g0 + 2.45, sz); skylt.rotation.y = Math.atan2(rx, rz) + Math.PI / 2; grp.add(skylt);
    this.info = textSkylt(["", ""], { bredd: 512, hojd: 190, skala: 5.2 });
    this.info.position.set(sx, g0 + 4.6, sz); this.info.name = "buss_skylt"; this.info.material.depthTest = false;   // ägaren 2026-12-13: skylten klipptes av marken/kanten bakom – ritas ovanpå som övriga lappar
    grp.add(this.info);
    // rutten med båglängd, hållplatsen på rätt avstånd; andra hållet = samma rutt baklänges (SIDA lägger bussen på rätt sida)
    const bana = (q, ih) => {
      const p = q.map((v) => new THREE.Vector2(v[0], v[1])), s = [0];
      for (let j = 1; j < p.length; j++) s.push(s[j - 1] + p[j].distanceTo(p[j - 1]));
      const buss = this.byggBuss(); buss.visible = false; bussar.add(buss);
      return { p, s, sHall: s[Math.max(0, ih)], buss };
    };
    const bussar = new THREE.Group(); bussar.name = "bussen"; grp.add(bussar);   // gemensam grupp för båda
    this.fram = bana(r, i); this.buss = this.fram.buss;
    this.mot = null;
    if (this.idMot()) {
      this.mot = bana([...r].reverse(), r.length - 1 - i);
      const s2 = stolpe.clone(); s2.position.set(hx - rx * 4.6, g0 + 1.3, hz - rz * 4.6); grp.add(s2);
      const h2 = skylt.clone(); h2.position.set(hx - rx * 4.6, g0 + 2.45, hz - rz * 4.6); grp.add(h2);
    }
    k._scen.add(grp); this.grp = grp;
    k._panGrans = [Math.min(-24, hx - 12), Math.min(-26, hz - 12), Math.max(32, hx + 12), Math.max(18, hz + 12)];   // hållplatsen ska gå att centrera
    this.snoSig = null; this.snoKoll();
  },
  // LLT-buss (Luleå Lokaltrafik): röd 12 m låggolvsbuss, svart fönsterband, stor vindruta, två dörrar på höger sida,
  // linjeskylt fram och "LLT" på sidorna. Lokalt +x = fram, +z = höger sida (dörrsidan).
  byggBuss() {
    const k = this.k, g = new THREE.Group(); g.name = "buss_fordon";
    const m = (c, e) => new THREE.MeshLambertMaterial({ color: c, emissive: e || 0x000000 });
    const L = 12, H = 3.05, B = 2.55, skugga = !!k._niva.skuggor, ROD = farg(k._config.bussfarg || (this.o && this.o.farg)), GLAS = 0x141a22;
    const namn = String(k._config.busstext ?? (this.o && this.o.text) ?? "").slice(0, 10);   // SL-30: bolagets märkning på sidan, tom = ingen
    const box = (w, h, d, mat, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); b.position.set(x, y, z); g.add(b); return b; };
    const rod = m(ROD), glas = m(GLAS), svart = m(0x16181c), gra = m(0x9aa0a6);
    box(L, 0.3, B - 0.06, svart, 0, 0.32, 0);                                   // kjol mellan hjulen
    box(L, 0.85, B, rod, 0, 0.88, 0).castShadow = skugga;                         // nedre kaross
    box(L - 0.5, 1.3, B + 0.02, glas, -0.15, 1.96, 0);                            // fönsterband runt om
    for (const x of [-4, -1.3, 1.6, 3.4]) box(0.12, 1.3, B + 0.04, rod, x, 1.96, 0);   // fönsterstolpar
    box(L, 0.42, B, rod, 0, 2.8, 0).castShadow = skugga;                          // tak
    box(L - 0.2, 0.08, B - 0.2, rod, 0, 3.05, 0);                                 // takets rundning
    box(4.2, 0.32, 1.9, gra, -2.2, 3.2, 0);                                       // aggregat/batterier på taket
    box(0.06, 1.6, B - 0.2, glas, L / 2 + 0.01, 1.85, 0);                        // vindruta
    box(0.06, 1.0, B - 0.2, glas, -L / 2 - 0.01, 2.05, 0);                       // bakruta
    for (const [x, w] of [[L / 2 - 1.05, 1.25], [-0.2, 1.3]]) box(w, 2.35, 0.04, glas, x, 1.5, B / 2 + 0.01);   // dörrarna (höger sida)
    // "LLT" på båda sidor och linjeskylten fram (bärnsten på svart)
    const sida = document.createElement("canvas"); sida.width = 256; sida.height = 64;
    const sx = sida.getContext("2d"); sx.fillStyle = "#" + new THREE.Color(ROD).getHexString(); sx.fillRect(0, 0, 256, 64); sx.fillStyle = "#ffffff"; sx.font = "bold 50px system-ui,sans-serif"; sx.textBaseline = "middle"; sx.fillText(namn, 10, 34);
    const st = tecken(sida);
    for (const z of namn ? [B / 2 + 0.012, -B / 2 - 0.012] : []) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.65), new THREE.MeshLambertMaterial({ map: st }));
      p.position.set(z > 0 ? -3.2 : 3.2, 0.9, z); if (z < 0) p.rotation.y = Math.PI; g.add(p);
    }
    const cv = document.createElement("canvas"); cv.width = 256; cv.height = 48;
    g.userData.front = { cv, tex: tecken(cv), text: null };
    const fs = new THREE.Mesh(new THREE.PlaneGeometry(B - 0.4, 0.34), new THREE.MeshBasicMaterial({ map: g.userData.front.tex, toneMapped: false }));
    fs.rotation.y = Math.PI / 2; fs.position.set(L / 2 + 0.05, 2.78, 0); g.add(fs);
    const lampor = g.userData.lampor = [];
    for (const z of [-0.95, 0.95]) { const l = box(0.05, 0.16, 0.36, m(0x777777, 0xfff3d6), L / 2 + 0.02, 0.72, z); lampor.push(l); }
    for (const z of [-1.05, 1.05]) { const l = box(0.05, 0.42, 0.16, m(0x551111, 0xff2a1a), -L / 2 - 0.02, 1.0, z); lampor.push(l); }
    const hjul = new THREE.CylinderGeometry(0.5, 0.5, 0.3, 18).rotateX(Math.PI / 2), nav = new THREE.CylinderGeometry(0.24, 0.24, 0.32, 12).rotateX(Math.PI / 2);
    for (const x of [L / 2 - 2.7, -L / 2 + 3.1]) for (const z of [-B / 2 + 0.14, B / 2 - 0.14]) {
      const w = new THREE.Mesh(hjul, svart); w.position.set(x, 0.5, z); g.add(w);
      const n = new THREE.Mesh(nav, gra); n.position.set(x, 0.5, z); g.add(n);
    }
    return g;
  },
  frontSkylt(n, buss = this.buss) {
    const t = n ? `${n.linje || ""} ${n.mot || ""}`.trim() : "", f = buss && buss.userData.front;
    if (!f || t === f.text) return;
    f.text = t;
    const x = f.cv.getContext("2d"); x.fillStyle = "#050505"; x.fillRect(0, 0, 256, 48);
    x.fillStyle = "#ffb43a"; x.font = "bold 34px system-ui,sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(t, 128, 26);
    f.tex.needsUpdate = true;
  },
  skylt(n) {
    if (!this.info) return;
    const nu = this.k._nu();
    let r = [(this.o && this.o.namn) || "Hållplatsen", "ingen avgång"], o = {};
    if (n) {
      const min = Math.round((n.tid.getTime() - nu) / 60000);
      r = [`${n.linje || ""} ${n.mot || ""}`.trim(), n.inst ? `${kl(n.tid)} inställd` : min <= 0 ? "går nu" : `om ${min} min`];
      if (n.inst) o = { overkryss: 1, ram: "#ffb020" };
    }
    const sig = r.join("|") + (o.overkryss || "");
    if (sig !== this.skyltSig) { this.skyltSig = sig; this.info.userData.rita(r, o); this.k._ritaNu(); }
    this.frontSkylt(n);
  },
  snoKoll() {   // marken utanför tomten har tomtens färg (årstidens gräs och snön, HM-7), gatan följer snön
    const k = this.k, sno = !!k._sno_pa, tm = k._meshPerNamn && k._meshPerNamn.mark_tomt && k._meshPerNamn.mark_tomt[0];
    const farg = tm ? tm.material.color.getHex() : sno ? 0xdfe7f2 : new THREE.Color(this.grasFarg).getHex(), sig = sno + ":" + farg;
    if (sig === this.snoSig || !this.mark) return;
    this.snoSig = sig;
    this.mark.color.setHex(farg); this.asfalt.color.set(sno ? 0x7c818b : 0x3b3f47);
  },
  // var på rutten bussen är vid tiden t (null = inte i bild)
  lage(t, bana = this.fram, lista = this.lista) {
    if (!bana) return null;
    for (const n of lista || []) { if (n.inst) continue; const s = this.lageFor(n, t, bana); if (s != null) return s; }   // den avgång som är i bild just nu
    return null;
  },
  lageFor(n, t, bana = this.fram) {
    const T = n.tid.getTime(), d = (t - T) / 1000, star = vanta(n);
    if (this.k._utanRorelse()) return d >= -60 && d <= star ? bana.sHall : null;
    let s;
    if (d < 0) { const f = -d; s = bana.sHall - (f < BROMS ? V * f * f / (2 * BROMS) : V * (f - BROMS / 2)); }
    else if (d <= star) s = bana.sHall;
    else { const f = d - star; s = bana.sHall + (f < BROMS ? V * f * f / (2 * BROMS) : V * (f - BROMS / 2)); }
    return s >= 0 && s <= bana.s[bana.s.length - 1] ? s : null;
  },
  placera(s, bana = this.fram) {
    let j = 1; while (j < bana.s.length - 1 && bana.s[j] < s) j++;
    const a = bana.p[j - 1], b = bana.p[j], f = (s - bana.s[j - 1]) / ((bana.s[j] - bana.s[j - 1]) || 1);
    const x = a.x + (b.x - a.x) * f, z = a.y + (b.y - a.y) * f, dx = b.x - a.x, dz = b.y - a.y, l = Math.hypot(dx, dz) || 1;
    const g0 = (this.k._data.mark && this.k._data.mark.niva) || 0;
    bana.buss.position.set(x - dz / l * SIDA, g0 - 0.12, z + dx / l * SIDA);
    bana.buss.rotation.y = Math.atan2(-dz, dx);
    const natt = this.k._natt || 0;
    for (const l2 of bana.buss.userData.lampor) l2.material.emissiveIntensity = 0.3 + 1.6 * natt;
  },
  banor() { return [[this.fram, this.lista], [this.mot, this.listaMot]].filter(([b]) => b); },
  // väcker ritningen när en buss är (eller blir) i bild
  vak() {
    if (!this.buss || !this.k._scen) return;
    this.snoKoll();
    const nu = this.k._nu();
    if (this.mot) this.frontSkylt((this.listaMot || []).find((x) => x.tid.getTime() + vanta(x) * 1000 > nu), this.mot.buss);
    if (this.banor().some(([b, l]) => b.buss.visible || this.lage(nu, b, l) != null)) this.k._ritaNu();
  },
  tidpunkt() {
    if (!this.buss) return;
    const nu = this.k._nu();
    for (const [bana, lista] of this.banor()) {
      const s = this.lage(nu, bana, lista);
      bana.buss.visible = s != null;
      if (s == null) continue;
      this.placera(s, bana);
      if (s !== bana.sHall) nastaRuta(this.k);
    }
  },
  stopp() {
    clearInterval(this.t); if (this.av) this.av();
    const k = this.k; if (!k) return;
    if (this.ritlib) this.ritlib.avsluta(this); this.riv(); this.sig = undefined;
    k._ovTaBort("buss");
    k._ritaNu();
  },
};
