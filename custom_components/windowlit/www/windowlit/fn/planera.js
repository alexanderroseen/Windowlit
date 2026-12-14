// Planering (PLAN-3D fas 5): Mät (alla) och Tänk om (bara admin).
// Mät: tryck två punkter på föremål, mark eller utkastets saker → avstånd, vågrätt och höjd. Inget sparas.
// Tänk om: ett utkast (sg_utkast i HA) där föremål flyttas, vrids, tas bort, kopieras och nya läggs till – huset (hus.json)
// ändras aldrig. Kopior byggs ur hus.json-rådata; originalet göms om det har eget nät, annars streckad röd låda.
//   sg_utkast = { v:1, aktiv, utkast:[{ id, namn, flytt:{ stam:{ dx, dz, rot, bort } }, nya:[{ id, typ, namn, stam?, x, z, y, b, d, h, rot }] }] }
// Planerade rörelsesensorer i utkastet lämnas i kort._utkastSensorer (Sensorplaneringens rörelsetäckning räknar med dem).
import { esc, tal, textSkylt, frigor, THREE, ovStatus, ovInne } from "../oversikt.js";
import { fraga } from "./stil.js";   // U6a: ersätter webbläsarens bekräftelseruta

const NYCKEL = "sg_utkast";
const IKON = '<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17.3 17.3 3l3.7 3.7L6.7 21zM6.7 18.4l1-1-1.4-1.4 1-1 1.4 1.4 1-1-2.1-2.1 1-1 2.1 2.1 1-1-1.4-1.4 1-1 1.4 1.4 1-1-2.1-2.1 1-1 2.1 2.1 1-1-1.4-1.4 1-1 1.4 1.4 1-1L17.3 5.8z"/></svg>';
const KATALOG = [
  ["utekok", "Utekök (bänk)", 3.0, 0.7, 0.9], ["grill", "Grill", 1.3, 0.6, 1.1], ["bord", "Matbord 6 personer", 1.8, 0.9, 0.75],
  ["soffa", "Soffa", 2.2, 0.9, 0.8], ["sang", "Säng 180", 1.8, 2.1, 0.5], ["spabad", "Spabad", 2.2, 2.2, 0.9],
  ["forrad", "Förråd", 2.5, 2.0, 2.3], ["pergola", "Pergola/tak", 4.0, 3.0, 2.5], ["rorelse", "Rörelsesensor (planerad)", 0.12, 0.12, 0.12],
  ["egen", "Egen låda (ange mått)", 1, 1, 1],
];
const KAT = Object.fromEntries(KATALOG.map((k) => [k[0], k]));
const ND = new THREE.Vector2();
const tal_ = (v, d = 0) => { const x = Number(v); return isFinite(x) ? x : d; };
function norm(v) {   // data från HA: tvinga typer (hamnar i HTML och 3D)
  const ut = { v: 1, aktiv: v && typeof v.aktiv === "string" ? v.aktiv : null, utkast: [] };
  for (const u of (v && Array.isArray(v.utkast) ? v.utkast : [])) {
    if (!u || typeof u.id !== "string") continue;
    const flytt = {};
    for (const [st, e] of Object.entries(u.flytt || {})) if (e && typeof e === "object") flytt[st] = { dx: tal_(e.dx), dz: tal_(e.dz), rot: tal_(e.rot), bort: !!e.bort };
    const nya = (Array.isArray(u.nya) ? u.nya : []).filter((x) => x && typeof x.id === "string" && (KAT[x.typ] || x.typ === "kopia")).map((x) => ({ id: x.id, typ: x.typ, namn: String(x.namn || "Sak").slice(0, 60), stam: typeof x.stam === "string" ? x.stam : undefined,
      x: tal_(x.x), z: tal_(x.z), y: tal_(x.y), b: tal_(x.b, 1), d: tal_(x.d, 1), h: tal_(x.h, 1), rot: tal_(x.rot) }));
    ut.utkast.push({ id: u.id, namn: String(u.namn || "Utkast").slice(0, 40), flytt, nya });
  }
  return ut;
}

function geoUr(delar, cx, cz) {   // hus.json-delar (cm, index) → en geometri kring (cx, cz), platta normaler
  let n = 0; for (const d of delar) n += d.i.length;
  const pos = new Float32Array(n * 3); let o = 0;
  for (const d of delar) for (let t = 0; t < d.i.length; t++) { const j = d.i[t] * 3; pos[o++] = d.p[j] / 100 - cx; pos[o++] = d.p[j + 1] / 100; pos[o++] = d.p[j + 2] / 100 - cz; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.computeVertexNormals(); g.computeBoundingSphere();
  return g;
}
function streckLada(b, kryss) {   // streckad röd låda (där föremålet står i modellen), kryss ovanpå = borttaget
  const s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
  const geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(s.x + 0.04, s.y + 0.04, s.z + 0.04));
  const l = new THREE.LineSegments(geo, new THREE.LineDashedMaterial({ color: 0xff6b6b, dashSize: 0.15, gapSize: 0.1, depthTest: false, transparent: true }));
  l.computeLineDistances(); l.position.copy(c); l.renderOrder = 28;
  const g = new THREE.Group(); g.add(l);
  if (kryss) {
    const y = b.max.y + 0.03, p = [b.min.x, y, b.min.z, b.max.x, y, b.max.z, b.max.x, y, b.min.z, b.min.x, y, b.max.z];
    const k = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(p, 3)), new THREE.LineBasicMaterial({ color: 0xff6b6b, depthTest: false }));
    k.renderOrder = 28; g.add(k);
  }
  return g;
}

export default {
  async start(ctx) {
    this.k = ctx.kort; this.admin = !!ctx.admin;
    this.lage = null; this.matA = null; this.matLista = []; this.vald = null; this.steg = 0.1; this.geoCache = new Map(); this.dolda = [];
    this.U = { v: 1, aktiv: null, utkast: [] }; this.raderade = new Set(); this.bas = new Map(); this.stamC = null; this.last = false; this.lasFel = false; this.drag = null;
    this.rad = this.k._ovRad("planera");
    const stil = document.createElement("style");
    stil.textContent = `.planera select{font:inherit;font-size:var(--sg-fs);min-height:44px;box-sizing:border-box;border-radius:var(--sg-r);border:1px solid var(--sg-kant);background:var(--sg-kontroll);color:var(--sg-text);padding:0 8px;color-scheme:var(--sg-schema);max-width:100%}
      .planera select:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
      .planera .plgrp{flex:1 1 100%;display:flex;flex-wrap:wrap;gap:6px;align-items:center}
      .planera .plgrp>b{flex:1 1 100%;font-size:var(--sg-fs)}
      .planera .plskylt{flex:1 1 100%;border:2px dashed #4fd1ff;border-radius:var(--sg-r);padding:6px 10px;font-size:var(--sg-fs)}
      .plsikte{position:absolute;left:50%;top:50%;width:36px;height:36px;margin:-18px 0 0 -18px;pointer-events:none;z-index:2;
        background:linear-gradient(var(--sg-aktiv),var(--sg-aktiv)) center/2px 100% no-repeat,linear-gradient(var(--sg-aktiv),var(--sg-aktiv)) center/100% 2px no-repeat;filter:drop-shadow(0 0 2px #000)}`;
    this.inne = ovInne();
    this.statusEl = ovStatus();
    this.rad.classList.add("planera"); this.rad.append(stil, this.inne, this.statusEl);
    this.rad.addEventListener("click", (e) => this.klick(e));
    this.rad.addEventListener("change", (e) => this.andra(e));
    this.rad.addEventListener("keydown", (e) => { if (e.key === "Escape" && this.lage) { e.stopPropagation(); this.esc(); } });
    this.lyssna();
    this.rita();
    if (this.admin) this.hamta().then(() => { this.k._utkastSensorer = this.sensorer(); });   // planerade sensorer räknas även när Tänk om är stängt
  },

  // ---------- gemensamt ----------
  meddela(t) { clearTimeout(this.stm); this.statusEl.textContent = t || ""; if (t) this.stm = setTimeout(() => { this.statusEl.textContent = ""; }, 8000); },
  niva() { return (this.k._data && this.k._data.mark && this.k._data.mark.niva) || 0; },
  golvY(x, z) { const r = this.k._rumVid(x, z), b = r && r.golv && this.k._foremalBox(r.golv); return b ? b.max.y : this.niva(); },
  ndc(e) { const r = this.k._canvas.getBoundingClientRect(); return ND.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); },
  traffUtkast(e) {   // utkastets kopior och nya saker under pekaren
    if (!this.grp) return null;
    this.ray = this.ray || new THREE.Raycaster(); this.ray.setFromCamera(this.ndc(e), this.k._cam);
    const t = this.ray.intersectObjects(this.grp.children.filter((c) => c.userData.nyckel), true);
    if (!t.length) return null;
    let o = t[0].object; while (o && !o.userData.nyckel) o = o.parent;
    return o ? { nyckel: o.userData.nyckel, point: t[0].point, distance: t[0].distance } : null;
  },
  satt(lage) {
    const k = this.k;
    if (lage === this.lage) lage = null;
    this.lage = lage; this.matA = null; this.drag = null;
    if (this.sikte) { this.sikte.remove(); this.sikte = null; }
    if (lage) { k._tryckKrok = this.krok = (e) => { this.tryck(e); return true; }; }
    else if (k._tryckKrok === this.krok) k._tryckKrok = null;
    if (lage === "mat") { this.sikte = document.createElement("div"); this.sikte.className = "plsikte"; this.sikte.setAttribute("aria-hidden", "true"); k._ram_el.append(this.sikte); }
    if (lage === "utkast") this.oppnaUtkast(); else { this.vald = null; this.utkRita(); }
    this.matRita(); this.html = null; this.rita();
    this.meddela(lage === "mat" ? "Mät: tryck på första punkten (Esc avbryter)." : lage === "utkast" ? "Tänk om: tryck på ett föremål eller lägg till något. Huset ändras inte." : "Planeringen är stängd.");
  },
  esc() {
    if (this.matA) { this.matA = null; this.matRita(); this.html = null; this.rita(); this.meddela("Punkten är borttagen."); }
    else if (this.vald) { this.drag = null; this.vald = null; this.utkRita(); this.html = null; this.rita(); this.meddela("Inget valt."); }
    else this.satt(null);
  },
  tryck(e) {
    if (this.lage === "mat") return this.matTryck(e);
    const u = this.traffUtkast(e);
    if (u) return this.valj(u.nyckel);
    const tr = this.k._plocka(e), n = tr && (this.k._arForemal(tr.object.name) ? tr.object.name : this.k._foremalVidPunkt(tr.point));
    if (n && this.k._arForemal(n)) { const c = this.stammar(n); this.valjNivor = c; this.valj("f:" + c[this.standardNiva(n, c)].s); }
    else { this.vald = null; this.utkRita(); this.html = null; this.rita(); this.meddela("Inget föremål där. Tryck på en möbel eller sak, eller välj i listan."); }
  },

  // ---------- Mät ----------
  matPunkt(e) {
    const tr = this.k._plocka(e), u = this.lage === "utkast" || this.grp ? this.traffUtkast(e) : null;
    const t = [tr, u].filter(Boolean).sort((a, b) => a.distance - b.distance)[0];
    return t ? t.point.clone() : this.k._markPunkt(e, this.niva());
  },
  matTryck(e) {
    const p = this.matPunkt(e);
    if (!p) return this.meddela("Ingen yta där – tryck på huset, ett föremål eller marken.");
    if (!this.matA) { this.matA = p; this.matRita(); this.meddela("Första punkten satt. Tryck på andra punkten."); return; }
    if (p.distanceTo(this.matA) < 0.01) return this.meddela("Samma punkt som den första – flytta vyn eller tryck på en annan punkt.");
    this.matLista.push({ a: this.matA, b: p }); this.matA = null;
    if (this.matLista.length > 12) this.matLista.shift();
    this.matRita(); this.html = null; this.rita();
    this.meddela(`Mätning ${this.matLista.length}: ${this.matText(this.matLista[this.matLista.length - 1]).join(", ")}.`);
  },
  matText(m) {
    const d = m.b.clone().sub(m.a), v = Math.hypot(d.x, d.z);
    return [`${tal(d.length(), 2)} m`, `vågrätt ${tal(v, 2)} m`, `höjd ${tal(Math.abs(d.y), 2)} m`];
  },
  matRita() {
    const k = this.k; if (!k._scen) return;
    if (this.matGrp) { frigor(this.matGrp); this.matGrp = null; }
    if (!this.matLista.length && !this.matA) { k._ritaNu(); return; }
    const g = this.matGrp = new THREE.Group(); g.name = "matning";
    const prick = (p) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffd27a, depthTest: false })); m.position.copy(p); m.renderOrder = 31; g.add(m); };
    const linje = (pts, farg, streck) => {
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const l = new THREE.Line(geo, streck ? new THREE.LineDashedMaterial({ color: farg, dashSize: 0.12, gapSize: 0.08, depthTest: false }) : new THREE.LineBasicMaterial({ color: farg, depthTest: false }));
      if (streck) l.computeLineDistances(); l.renderOrder = 30; g.add(l);
    };
    if (this.matA) prick(this.matA);
    this.matLista.forEach((m, i) => {
      prick(m.a); prick(m.b); linje([m.a, m.b], 0xffd27a);
      if (Math.abs(m.b.y - m.a.y) > 0.2) linje([m.a, new THREE.Vector3(m.b.x, m.a.y, m.b.z), m.b], 0xc9d2ea, true);
      const t = this.matText(m), sk = textSkylt([`${i + 1}: ${t[0]}`, `${t[1]} · ${t[2]}`], { bredd: 520, hojd: 150, skala: 3, ram: "#ffd27a" });
      sk.position.copy(m.a.clone().add(m.b).multiplyScalar(0.5)).add(new THREE.Vector3(0, 0.55, 0)); g.add(sk);
    });
    k._scen.add(g); k._ritaNu();
  },
  matMitten() { const r = this.k._canvas.getBoundingClientRect(); this.matTryck({ clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }); },

  // ---------- Tänk om: utkastets data ----------
  async oppnaUtkast() {
    if (!this.admin) return;
    await this.hamta();
    if (this.lasFel) this.meddela("Kunde inte läsa utkasten i HA – det du gör nu sparas inte (så att inga sparade utkast skrivs över).");
    if (!this.U.utkast.length) this.U.utkast.push(this.nyttUtkast());
    if (!this.akt()) this.U.aktiv = this.U.utkast[0].id;
    this.utkRita(); this.html = null; this.rita();
  },
  async hamta() {   // läs om från HA och slå ihop med det lokala (en annan admin-skärm kan ha ändrat)
    try {
      const v = norm(await this.k._lasa(NYCKEL));
      if (!this.last) { this.U = v; this.basSatt(v); } else this.slaIhop(v);
      this.last = true; this.lasFel = false;
      if (!this.U.aktiv && v.aktiv) this.U.aktiv = v.aktiv;
    } catch (e) { this.lasFel = true; }
  },
  // krockvakten (U3): bas = utkasten som de såg ut i HA när vi senast läste eller skrev. Ändrat bara på den andra skärmen: ta dess.
  // Ändrat på båda: behåll vårt och lägg den andra skärmens som ett eget utkast, så att inget arbete försvinner. Svarar med namnet vid krock, annars "".
  basSatt(v) { this.bas = new Map(norm(v).utkast.map((u) => [u.id, JSON.stringify(u)])); },
  slaIhop(v) {
    const U = this.U, har = new Map(norm(U).utkast.map((u) => [u.id, JSON.stringify(u)])); let krock = "";
    for (const u of v.utkast) {
      const t = JSON.stringify(u), min = har.get(u.id), b = this.bas.get(u.id), i = U.utkast.findIndex((x) => x.id === u.id);
      if (i < 0) { if (!this.raderade.has(u.id)) { U.utkast.push(u); this.bas.set(u.id, t); } continue; }
      if (t === min || t === b || b === undefined) continue;
      this.bas.set(u.id, t);
      if (min === b) { U.utkast[i] = u; if (U.aktiv === u.id) this.vald = null; this.bytt = true; continue; }
      const kopia = Object.assign({}, u, { id: u.id + "_annan", namn: u.namn.slice(0, 26) + " (annan skärm)" }), j = U.utkast.findIndex((x) => x.id === kopia.id);   // en kopia per utkast, inte en per sparning
      if (j < 0) U.utkast.push(kopia); else U.utkast[j] = kopia; this.raderade.delete(kopia.id); krock = kopia.namn; this.bytt = true;
    }
    return krock;
  },
  async skrivUtkast(k) { let krock = ""; await k._andra(NYCKEL, (v) => { krock = this.slaIhop(v); return { skriv: JSON.parse(JSON.stringify(this.U)) }; }, norm).then((v) => this.basSatt(v)); return krock; },
  nyttUtkast() { const n = this.U.utkast.length + 1; return { id: "u" + Date.now().toString(36), namn: `Utkast ${n}`, flytt: {}, nya: [] }; },
  akt() { return this.U.utkast.find((u) => u.id === this.U.aktiv) || null; },
  spara(t) {
    this.k._utkastSensorer = this.sensorer();
    if (!this.admin) return;
    if (this.lasFel || !this.last) { if (t) this.meddela(t + " Inte sparat – HA svarade inte när utkasten lästes."); return; }
    clearTimeout(this.spT);
    this.spT = setTimeout(async () => {
      this.spT = 0;
      try {
        const krock = await this.skrivUtkast(this.k);
        if (this.bytt && !this.drag) { this.bytt = false; this.utkRita(); this.html = null; this.rita(); }
        if (krock) this.meddela(`Utkastet ändrades också på en annan skärm. Båda är sparade, den andra heter ${krock}.`); else if (t) this.meddela(t + " Sparat i HA.");
      }
      catch (e) { console.error("sg-hus-3d: spara utkast", e); this.meddela("Kunde inte spara utkastet i HA. Ändringen finns bara här tills sidan laddas om."); }
    }, 600);
  },
  sensorer() {
    const u = this.last && this.akt(); if (!u) return null;
    return u.nya.filter((x) => x.typ === "rorelse").map((x) => ({ id: x.id, x: x.x, z: x.z, y: x.y + 2.1, namn: x.namn, rackvidd: 7 }));
  },
  // föremålets "stammar": mobel_kok_kyl_handtag → mobel, mobel_kok, mobel_kok_kyl, mobel_kok_kyl_handtag (bara de som finns och kan väljas)
  stammar(n) {
    const alla = [...this.k._objBox().keys()].filter((x) => this.k._arForemal(x)), del = n.split("_"), ut = [];
    for (let i = 1; i <= del.length; i++) {
      const s = del.slice(0, i).join("_"), namn = alla.filter((x) => x === s || x.startsWith(s + "_"));
      if (namn.length && (!ut.length || ut[ut.length - 1].namn.length !== namn.length)) ut.push({ s, namn });
      else if (namn.length) ut[ut.length - 1] = { s, namn };
    }
    return ut.length ? ut : [{ s: n, namn: [n] }];
  },
  standardNiva(n, c) { const vill = n.startsWith("mobel_") ? 3 : 2; let bast = c.length - 1; c.forEach((x, i) => { if (x.s.split("_").length <= vill) bast = i; }); return Math.min(bast, c.length - 1); },
  stamInfo(stam) {   // namn, låda och mitt för ett föremål (stam)
    if (!this.stamC) this.stamC = new Map();
    if (!this.stamC.has(stam)) {
      const namn = [...this.k._objBox().keys()].filter((x) => this.k._arForemal(x) && (x === stam || x.startsWith(stam + "_")));
      const b = new THREE.Box3(); for (const n of namn) b.union(this.k._objBox().get(n));
      this.stamC.set(stam, { namn, box: b, c: b.getCenter(new THREE.Vector3()), text: this.k._foremalNamn ? this.k._foremalNamn(stam) : stam });
    }
    return this.stamC.get(stam);
  },
  sak(nyckel) {   // { typ: "flytt"|"ny", e, text, x, z, y }
    const u = this.akt(); if (!u || !nyckel) return null;
    if (nyckel.startsWith("f:")) {
      const stam = nyckel.slice(2), i = this.stamInfo(stam), e = u.flytt[stam] || { dx: 0, dz: 0, rot: 0 };
      return { typ: "flytt", stam, e, text: i.text, x: i.c.x + e.dx, z: i.c.z + e.dz, y: i.box.min.y, info: i };
    }
    const e = u.nya.find((x) => "n:" + x.id === nyckel);
    return e ? { typ: "ny", e, text: e.namn, x: e.x, z: e.z, y: e.y } : null;
  },
  flyttaTill(nyckel, x, z) {
    const s = this.sak(nyckel), u = this.akt(); if (!s) return;
    if (s.typ === "ny") { s.e.x = x; s.e.z = z; return; }
    const e = (u.flytt[s.stam] ||= { dx: 0, dz: 0, rot: 0 }); e.dx = x - s.info.c.x; e.dz = z - s.info.c.z;
  },
  valj(nyckel) {
    this.vald = nyckel; const s = this.sak(nyckel);
    if (nyckel.startsWith("n:") || (this.akt() && this.akt().flytt[nyckel.slice(2)])) this.valjNivor = null;
    this.utkRita(); this.html = null; this.rita();
    if (s) this.meddela(`${s.text} vald. Dra den, eller använd pilarna och knapparna i raden.`);
  },
  andraSak(nyckel, fn, text) {
    const s = this.sak(nyckel), u = this.akt(); if (!s) return;
    if (s.typ === "flytt") { const e = (u.flytt[s.stam] ||= { dx: 0, dz: 0, rot: 0 }); fn(e, s); if (!e.dx && !e.dz && !e.rot && !e.bort) delete u.flytt[s.stam]; }
    else fn(s.e, s);
    this.valjNivor = null; this.utkRita(); this.html = null; this.rita(); this.spara(text);
  },
  steg_(riktning) {
    const v = this.k._riktning(riktning), s = this.sak(this.vald); if (!s || (s.e && s.e.bort)) return;
    this.flyttaTill(this.vald, s.x + v.x * this.steg, s.z + v.z * this.steg);
    this.utkRita(); this.html = null; this.rita(); this.spara();
  },

  // ---------- Tänk om: 3D ----------
  utkTaBort() {
    for (const m of this.dolda) m.visible = true; this.dolda = [];
    if (this.grp) { this.grp.traverse((o) => { if (o.userData.delad) o.geometry = null; }); frigor(this.grp); this.grp = null; }
    this.k._utkastSensorer = this.sensorer();
    this.k._ritaNu();
  },
  utkRita() {
    const k = this.k; if (!k._scen) return;
    this.utkTaBort();
    const u = this.akt(); if (!u || !(this.lage === "utkast" || (this.lage === "mat" && this.last && this.admin))) return;
    const g = this.grp = new THREE.Group(); g.name = "utkast"; this.objPer = new Map();
    const mat = (vald) => new THREE.MeshStandardMaterial({ color: vald ? 0xffd27a : 0x4fd1ff, emissive: vald ? 0x5a4410 : 0x0b3a52, roughness: 0.6, transparent: true, opacity: 0.88 });
    const skylt = (rader, x, y, z, vald) => { const sp = textSkylt(rader, { bredd: 460, hojd: 120, skala: 1.7, ram: vald ? "#ffd27a" : "#4fd1ff" }); sp.position.set(x, y, z); g.add(sp); };
    const stamGeo = (stam) => { if (!this.geoCache.has(stam)) { const i = this.stamInfo(stam), rd = new Map((k._data.objekt || []).map((o) => [o.n, o])); this.geoCache.set(stam, geoUr(i.namn.flatMap((n) => (rd.get(n) || {}).d || []), i.c.x, i.c.z)); } return this.geoCache.get(stam); };
    const forDolj = (stam) => { for (const n of this.stamInfo(stam).namn) for (const m of k._meshPerNamn[n] || []) if (m.name === n && m.visible) { m.visible = false; this.dolda.push(m); } };
    const valdS = this.vald && this.sak(this.vald);
    // flyttade/borttagna föremål (och det valda, även om det inte flyttats än)
    const stammar = new Set(Object.keys(u.flytt)); if (valdS && valdS.typ === "flytt") stammar.add(valdS.stam);
    for (const stam of stammar) {
      const s = this.sak("f:" + stam), vald = this.vald === "f:" + stam, rorde = s.e.dx || s.e.dz || s.e.rot;
      if (s.e.bort || rorde) g.add(streckLada(s.info.box, s.e.bort));
      if (s.e.bort) { skylt([s.text, "tas bort i utkastet"], s.info.c.x, s.info.box.max.y + 0.6, s.info.c.z, vald); continue; }
      if (!rorde && !vald) continue;
      if (rorde) forDolj(stam);
      const m = new THREE.Mesh(stamGeo(stam), mat(vald)); m.userData.delad = true; m.userData.nyckel = "f:" + stam; m.position.set(s.x, 0, s.z); m.rotation.y = -s.e.rot * Math.PI / 180; m.renderOrder = 4;
      g.add(m); this.objPer.set("f:" + stam, m);
      if (rorde || vald) skylt([s.text + (rorde ? " (flyttad)" : "")], s.x, s.info.box.max.y + 0.5, s.z, vald);
    }
    // nya saker och kopior
    for (const e of u.nya) {
      const nyckel = "n:" + e.id, vald = this.vald === nyckel; let o;
      if (e.stam) { o = new THREE.Mesh(stamGeo(e.stam), mat(vald)); o.userData.delad = true; o.position.set(e.x, (e.y || 0) - this.stamInfo(e.stam).box.min.y, e.z); }
      else if (e.typ === "rorelse") {
        o = new THREE.Group(); const s = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 10), mat(vald)); s.position.y = 2.1; o.add(s);
        const r = new THREE.Mesh(new THREE.RingGeometry(6.9, 7, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x4fd1ff, transparent: true, opacity: 0.6, depthWrite: false })); r.position.y = 0.03; o.add(r);
        o.position.set(e.x, e.y, e.z);
      } else if (e.typ === "pergola") {
        o = new THREE.Group(); const m = mat(vald);
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, e.h, 0.12), m); p.position.set(sx * (e.b / 2 - 0.06), e.h / 2, sz * (e.d / 2 - 0.06)); o.add(p); }
        const t = new THREE.Mesh(new THREE.BoxGeometry(e.b, 0.08, e.d), m); t.position.y = e.h; o.add(t); o.position.set(e.x, e.y, e.z);
      } else { o = new THREE.Mesh(new THREE.BoxGeometry(e.b, e.h, e.d).translate(0, e.h / 2, 0), mat(vald)); o.position.set(e.x, e.y, e.z); }
      o.rotation.y = -(e.rot || 0) * Math.PI / 180; o.userData.nyckel = nyckel; o.renderOrder = 4; g.add(o); this.objPer.set(nyckel, o);
      const topp = e.stam ? (e.y || 0) + this.stamInfo(e.stam).box.getSize(new THREE.Vector3()).y : e.y + (e.typ === "rorelse" ? 2.3 : e.h);
      skylt([e.namn, e.typ === "rorelse" ? "räckvidd 7 m" : e.stam ? "kopia" : `${tal(e.b)} × ${tal(e.d)} m`], e.x, topp + 0.5, e.z, vald);
    }
    k._scen.add(g); k._utkastSensorer = this.sensorer(); k._ritaNu();
  },

  // ---------- pekare och tangenter på 3D-ytan ----------
  lyssna() {
    const c = this.k._canvas, L = this.lyss = {};
    L.ner = (e) => {
      if (this.lage !== "utkast" || !this.akt()) return;
      let nyckel = (this.traffUtkast(e) || {}).nyckel;
      if (!nyckel && this.vald && this.vald.startsWith("f:")) { const tr = this.k._plocka(e), s = this.sak(this.vald); if (tr && s && s.info.namn.includes(tr.object.name)) nyckel = this.vald; }
      const s = nyckel && this.sak(nyckel); if (!s || (s.e && s.e.bort)) return;
      e.stopImmediatePropagation(); e.preventDefault();
      try { c.setPointerCapture(e.pointerId); } catch (x) {}
      const p = this.k._markPunkt(e, s.y);
      this.drag = { nyckel, ox: p ? s.x - p.x : 0, oz: p ? s.z - p.z : 0, y: s.y, flyttad: false };
      if (this.vald !== nyckel) this.valj(nyckel);
    };
    L.flytt = (e) => {
      const d = this.drag; if (!d) return;
      e.stopImmediatePropagation();
      const p = this.k._markPunkt(e, d.y); if (!p) return;
      this.flyttaTill(d.nyckel, p.x + d.ox, p.z + d.oz); d.flyttad = true; c.style.cursor = "grabbing";
      const o = this.objPer && this.objPer.get(d.nyckel), s = this.sak(d.nyckel);
      if (o && s) { o.position.x = s.x; o.position.z = s.z; this.k._ritaNu(); } else this.utkRita();
    };
    L.upp = (e) => {
      const d = this.drag; if (!d) return;
      e.stopImmediatePropagation(); this.drag = null; c.style.cursor = "";
      if (d.flyttad) { this.utkRita(); this.html = null; this.rita(); this.spara(`${(this.sak(d.nyckel) || {}).text || "Saken"} flyttad.`); }
    };
    L.tang = (e) => {
      if (!this.lage || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Escape") { e.stopImmediatePropagation(); return this.esc(); }
      if (this.lage === "mat" && e.key === "Enter") { e.stopImmediatePropagation(); e.preventDefault(); return this.matMitten(); }
      if (this.lage !== "utkast" || !this.vald) return;
      const map = { ArrowUp: "fram", ArrowDown: "bak", ArrowLeft: "vanster", ArrowRight: "hoger" };
      if (map[e.key]) { e.stopImmediatePropagation(); e.preventDefault(); const st = this.steg; if (e.shiftKey) this.steg = 0.5; this.steg_(map[e.key]); this.steg = st; }
      else if (e.key === "r" || e.key === "R") { e.stopImmediatePropagation(); this.andraSak(this.vald, (x) => { x.rot = ((x.rot || 0) + (e.key === "R" ? -15 : 15) + 360) % 360; }, "Vriden."); }
      else if (e.key === "Delete") { e.stopImmediatePropagation(); this.taBortSak(this.vald); }
    };
    c.addEventListener("pointerdown", L.ner, { capture: true });
    c.addEventListener("pointermove", L.flytt, { capture: true });
    c.addEventListener("pointerup", L.upp, { capture: true });
    c.addEventListener("pointercancel", L.upp, { capture: true });
    c.addEventListener("keydown", L.tang, { capture: true });
  },
  taBortSak(nyckel) {
    const s = this.sak(nyckel), u = this.akt(); if (!s) return;
    if (s.typ === "ny") { u.nya = u.nya.filter((x) => x !== s.e); this.vald = null; this.utkRita(); this.html = null; this.rita(); this.spara(`${s.text} borttagen ur utkastet.`); }
    else this.andraSak(nyckel, (x) => { x.bort = !x.bort; }, s.e.bort ? `${s.text} är tillbaka.` : `${s.text} tas bort i utkastet (finns kvar i huset).`);
  },

  // ---------- raden ----------
  rita() {
    const L = this.lage, u = this.akt(), s = L === "utkast" && this.sak(this.vald);
    const tryckt = (x) => `aria-pressed="${L === x}"`;
    let h = IKON + `<span class="ovt">Planering <b>${L === "mat" ? (this.matA ? "· tryck på andra punkten" : "· tryck på första punkten") : L === "utkast" && u ? "· utkast: " + esc(u.namn) : ""}</b></span>` +
      `<span class="ovk"><button type="button" data-act="mat" ${tryckt("mat")}>Mät</button>${this.admin ? `<button type="button" data-act="utkast" ${tryckt("utkast")}>Tänk om</button>` : ""}</span>`;
    if (L === "mat") {
      h += `<div class="plgrp"><button type="button" data-act="mitten">Sätt punkt mitt i bilden</button>${this.matLista.length ? `<button type="button" data-act="rensa">Rensa mätningar</button>` : ""}
        <span class="ovs">Tryck på två punkter: på huset, ett föremål eller marken. Med tangentbord: sikta med pilarna (vyn flyttas) och tryck Enter. Esc tar bort en halv mätning.</span></div>`;
      if (this.matLista.length) h += `<details class="ovlista" open><summary>Mätningar (${this.matLista.length})</summary><ul>` + this.matLista.map((m, i) => { const t = this.matText(m);
        return `<li><button type="button" class="ovpost" data-act="matvisa" data-n="${i}">Mätning ${i + 1}: ${t[0]}<span class="kat">${t[1]} · ${t[2]}</span></button><button type="button" data-act="matbort" data-n="${i}" aria-label="Ta bort mätning ${i + 1}">Ta bort</button></li>`; }).join("") + `</ul></details>`;
    }
    if (L === "utkast" && u) {
      h += `<p class="plskylt"><b>Utkast – huset är oförändrat.</b> Det du flyttar, lägger till och tar bort här sparas bara i utkastet ${this.lasFel ? "(HA svarar inte – sparas inte nu)" : "(i HA, för alla admin-skärmar)"}.</p>`;
      h += `<div class="plgrp"><b>Utkast</b><label class="ovs" for="plutk">Välj:</label><select id="plutk" data-act="valjutk">${this.U.utkast.map((x) => `<option value="${esc(x.id)}"${x.id === u.id ? " selected" : ""}>${esc(x.namn)}</option>`).join("")}</select>
        <span class="ovform" style="margin:0;flex:1 1 200px"><label>Namn<input id="plnamn" maxlength="40" value="${esc(u.namn)}" autocomplete="off"></label></span>
        <button type="button" data-act="dop">Spara namn</button><button type="button" data-act="nytt">Nytt utkast</button><button type="button" data-act="taborturk">Ta bort utkastet</button><button type="button" data-act="ladda">Ladda ner (JSON)</button></div>`;
      h += `<div class="plgrp"><b>Lägg till</b><label class="ovs" for="plkat">Sak:</label><select id="plkat" data-act="kat">${KATALOG.map(([t, n]) => `<option value="${t}"${t === (this.katVal || "utekok") ? " selected" : ""}>${esc(n)}</option>`).join("")}</select>` +
        ((this.katVal || "utekok") === "egen" ? `<span class="ovform" style="margin:0;flex:1 1 100%"><label>Bredd (m)<input id="plb" inputmode="decimal" min="0.1" max="30" step="0.1" value="${this.egen ? this.egen[0] : 1}"></label><label>Djup (m)<input id="pld" inputmode="decimal" min="0.1" max="30" step="0.1" value="${this.egen ? this.egen[1] : 1}"></label><label>Höjd (m)<input id="plh" inputmode="decimal" min="0.05" max="10" step="0.05" value="${this.egen ? this.egen[2] : 1}"></label><label>Namn<input id="pln" maxlength="30" value="${esc(this.egen ? this.egen[3] : "Låda")}"></label></span>` : "") +
        `<button type="button" data-act="lagg">Lägg till mitt i bilden</button></div>`;
      if (s) {
        const e = s.e, bort = !!e.bort, niv = this.valjNivor && s.typ === "flytt" ? this.valjNivor : null, ni = niv ? niv.findIndex((x) => x.s === s.stam) : -1;
        h += `<div class="plgrp"><b>Vald: ${esc(s.text)}${s.typ === "flytt" ? (bort ? " – tas bort i utkastet" : e.dx || e.dz ? ` – flyttad ${tal(Math.hypot(e.dx, e.dz), 2)} m` : " – står där den står i huset") : ""}${e.rot ? `, vriden ${e.rot}°` : ""}</b>` +
          (niv && niv.length > 1 ? `<button type="button" data-act="niva" data-n="${ni - 1}"${ni <= 0 ? " disabled" : ""}>Större del${ni > 0 ? ` (${niv[ni - 1].namn.length} delar)` : ""}</button><button type="button" data-act="niva" data-n="${ni + 1}"${ni >= niv.length - 1 ? " disabled" : ""}>Mindre del</button><span class="ovs">${s.info.namn.length} ${s.info.namn.length === 1 ? "del" : "delar"} vald${s.info.namn.length === 1 ? "" : "a"}</span>` : "") +
          (bort ? "" : `<button type="button" data-act="pil" data-n="vanster" aria-label="Flytta vänster">←</button><button type="button" data-act="pil" data-n="fram" aria-label="Flytta bort från dig">↑</button><button type="button" data-act="pil" data-n="bak" aria-label="Flytta mot dig">↓</button><button type="button" data-act="pil" data-n="hoger" aria-label="Flytta höger">→</button>
          <button type="button" data-act="steg" aria-pressed="${this.steg === 0.5}">Steg ${this.steg === 0.5 ? "50" : "10"} cm</button><button type="button" data-act="vrid" data-n="-15" aria-label="Vrid 15 grader moturs">⟲ 15°</button><button type="button" data-act="vrid" data-n="15" aria-label="Vrid 15 grader medurs">⟳ 15°</button><button type="button" data-act="vrid" data-n="90">Vrid 90°</button><button type="button" data-act="kopiera">Kopiera</button>`) +
          `<button type="button" data-act="bort">${s.typ === "ny" ? "Ta bort" : bort ? "Ångra borttagning" : "Ta bort i utkastet"}</button>${s.typ === "flytt" && (e.dx || e.dz || e.rot || bort) ? `<button type="button" data-act="aterstall">Återställ som i huset</button>` : ""}<button type="button" data-act="avvalj">Klar</button>
          <span class="ovs">Dra saken i 3D, eller pilarna (Skift = 50 cm), R vrider, Delete tar bort, Esc släpper.</span></div>`;
      }
      const flytt = Object.keys(u.flytt), rader = [...flytt.map((st) => ({ n: "f:" + st, s: this.sak("f:" + st) })), ...u.nya.map((e) => ({ n: "n:" + e.id, s: this.sak("n:" + e.id) }))];
      h += `<details class="ovlista"${this.listaOppen === false ? "" : " open"} data-d="utk"><summary>Ändringar i utkastet (${rader.length})</summary>` + (rader.length ? `<ul>` + rader.map(({ n, s: x }) => `<li><button type="button" class="ovpost${n === this.vald ? " viktig" : ""}" data-act="sakvisa" data-n="${esc(n)}">${esc(x.text)}<span class="kat">${x.typ === "ny" ? (x.e.stam ? "kopia" : "ny") : x.e.bort ? "tas bort" : [x.e.dx || x.e.dz ? `flyttad ${tal(Math.hypot(x.e.dx, x.e.dz), 2)} m` : "", x.e.rot ? `vriden ${x.e.rot}°` : ""].filter(Boolean).join(", ")}</span></button></li>`).join("") + `</ul>` : `<p class="ovs">Inget ändrat än. Tryck på en möbel eller sak i 3D, eller lägg till något.</p>`) +
        `<p class="ovs">Cyan = utkastets saker (med namn), streckad röd låda = där saken står i huset, kryss = tas bort. Mät fungerar också mot utkastets saker.</p></details>`;
    }
    if (h === this.html) return;
    const akt = this.k.shadowRoot.activeElement, fokus = akt && this.inne.contains(akt) ? (akt.id || akt.dataset.act || akt.tagName) + "|" + (akt.dataset.n || "") : null;
    this.inne.innerHTML = h; this.html = h;
    if (fokus) { const el = [...this.inne.querySelectorAll("button,summary,select,input")].find((x) => (x.id || x.dataset.act || x.tagName) + "|" + (x.dataset.n || "") === fokus); if (el && !el.disabled) el.focus(); else { const f = this.inne.querySelector("button"); if (f) f.focus(); } }
    const d = this.inne.querySelector('details[data-d="utk"]'); if (d) d.addEventListener("toggle", () => { this.listaOppen = d.open; });
  },
  andra(e) {
    const t = e.target;
    if (t.id === "plutk") { this.U.aktiv = t.value; this.vald = null; this.utkRita(); this.html = null; this.rita(); this.spara(); this.meddela(`Utkastet ${this.akt().namn} visas.`); }
    else if (t.id === "plkat") { this.katVal = t.value; this.html = null; this.rita(); }
  },
  taBortUtkast(u) {   // U6a: efter frågan (fn/stil.js fraga)
      this.raderade.add(u.id); this.U.utkast = this.U.utkast.filter((x) => x !== u); if (!this.U.utkast.length) this.U.utkast.push(this.nyttUtkast());
      this.U.aktiv = this.U.utkast[0].id; this.vald = null; this.utkRita(); this.html = null; this.rita(); this.spara(`Utkastet ${u.namn} är borttaget.`);
  },
  klick(e) {
    const b = e.target.closest("button"); if (!b || !this.rad.contains(b) || b.disabled) return;
    const a = b.dataset.act, n = b.dataset.n, k = this.k, u = this.akt();
    if (a === "mat" || a === "utkast") return this.satt(a);
    if (a === "mitten") return this.matMitten();
    if (a === "rensa") { this.matLista = []; this.matA = null; this.matRita(); this.html = null; this.rita(); return this.meddela("Mätningarna är borta."); }
    if (a === "matbort") { this.matLista.splice(Number(n), 1); this.matRita(); this.html = null; this.rita(); return this.meddela("Mätningen är borttagen."); }
    if (a === "matvisa") { const m = this.matLista[Number(n)]; if (m) k._flygTill((m.a.x + m.b.x) / 2, (m.a.z + m.b.z) / 2, Math.max(6, m.a.distanceTo(m.b) * 1.6)); return; }
    if (!u) return;
    if (a === "dop") { const v = this.inne.querySelector("#plnamn").value.trim(); if (!v) return this.meddela("Skriv ett namn först."); u.namn = v.slice(0, 40); this.html = null; this.rita(); return this.spara(`Utkastet heter nu ${u.namn}.`); }
    if (a === "nytt") { const x = this.nyttUtkast(); this.U.utkast.push(x); this.U.aktiv = x.id; this.vald = null; this.utkRita(); this.html = null; this.rita(); this.spara(`${x.namn} skapat.`); const f = this.inne.querySelector("#plnamn"); if (f) { f.focus(); f.select(); } return; }
    if (a === "taborturk") {
      fraga(this.k, { titel: `Ta bort utkastet ${u.namn}?`, text: "Det går inte att ångra. Huset påverkas inte.", ja: "Ta bort utkastet", farlig: true }).then((ja) => { if (ja && this.U.utkast.includes(u)) this.taBortUtkast(u); });
      return;
    }
    if (a === "ladda") return this.ladda(u);
    if (a === "lagg") return this.lagg(u);
    if (a === "sakvisa") { this.valj(n); const s = this.sak(n); if (s) k._flygTill(s.x, s.z, 9); return; }
    if (a === "niva") { const x = this.valjNivor && this.valjNivor[Number(n)]; if (x) { const nv = this.valjNivor; this.valj("f:" + x.s); this.valjNivor = nv; this.html = null; this.rita(); } return; }
    if (!this.vald) return;
    if (a === "pil") return this.steg_(n);
    if (a === "steg") { this.steg = this.steg === 0.5 ? 0.1 : 0.5; this.html = null; return this.rita(); }
    if (a === "vrid") return this.andraSak(this.vald, (x) => { x.rot = ((x.rot || 0) + Number(n) + 360) % 360; }, `Vriden ${n}°.`);
    if (a === "bort") return this.taBortSak(this.vald);
    if (a === "aterstall") return this.andraSak(this.vald, (x) => { x.dx = 0; x.dz = 0; x.rot = 0; x.bort = false; }, "Återställt som i huset.");
    if (a === "avvalj") { this.vald = null; this.utkRita(); this.html = null; this.rita(); return; }
    if (a === "kopiera") {
      const s = this.sak(this.vald), id = "n" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
      const x = s.typ === "flytt" ? { id, typ: "kopia", stam: s.stam, namn: s.text + " (kopia)", x: s.x + 1, z: s.z + 1, y: s.y, rot: s.e.rot || 0 } : Object.assign({}, s.e, { id, namn: s.e.namn + " (kopia)", x: s.e.x + 1, z: s.e.z + 1 });
      u.nya.push(x); this.valj("n:" + id); this.spara(`${x.namn} tillagd 1 m bredvid.`);
    }
  },
  lagg(u) {
    const typ = this.katVal || "utekok", [, namn0, b0, d0, h0] = KAT[typ], k = this.k;
    let b = b0, d = d0, h = h0, namn = namn0;
    if (typ === "egen") {
      const v = (id, lo, hi) => { const x = parseFloat(String(this.inne.querySelector(id).value).replace(",", ".")); return isFinite(x) && x >= lo && x <= hi ? x : null; };
      b = v("#plb", 0.1, 30); d = v("#pld", 0.1, 30); h = v("#plh", 0.05, 10); namn = (this.inne.querySelector("#pln").value || "Låda").trim().slice(0, 30);
      if (b == null || d == null || h == null) return this.meddela("Ange bredd och djup 0,1–30 m och höjd 0,05–10 m.");
      this.egen = [b, d, h, namn];
    }
    const t = k._controls.target, id = "n" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    const x = { id, typ, namn: typ === "rorelse" ? `Planerad rörelsesensor ${Math.max(0, ...u.nya.filter((q) => q.typ === "rorelse").map((q) => tal_(/\d+$/.exec(q.namn) || 0))) + 1}` : namn, x: t.x, z: t.z, y: this.golvY(t.x, t.z), b, d, h, rot: 0 };
    u.nya.push(x); this.valj("n:" + id); this.spara(`${x.namn} tillagd mitt i bilden – dra den dit den ska.`);
  },
  ladda(u) {
    const nya = u.nya.map((x) => ({ namn: x.namn, typ: x.typ, kopia_av: x.stam || undefined, x: +x.x.toFixed(3), z: +x.z.toFixed(3), y: +(x.y || 0).toFixed(3), bredd: x.b, djup: x.d, hojd: x.h, vridning: x.rot || 0 }));
    const flytt = Object.entries(u.flytt).map(([st, e]) => ({ foremal: st, namn: this.stamInfo(st).text, delar: this.stamInfo(st).namn, dx: +e.dx.toFixed(3), dz: +e.dz.toFixed(3), vridning: e.rot || 0, tas_bort: !!e.bort }));
    const json = { format: "sg-hus-utkast", version: 1, namn: u.namn, skapad: new Date().toISOString(), enhet: "m", koordinater: "samma som husmodellen (hus.json / .glb): x, z på marken, y uppåt; vridning i grader medurs sett uppifrån", flyttade: flytt, nya };
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(json, null, 2)], { type: "application/json" }));
    a.download = `utkast-${u.namn.replace(/[^\wåäöÅÄÖ-]+/g, "-")}.json`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    this.meddela("Utkastet är nedladdat som JSON.");
  },

  stopp() {
    clearTimeout(this.stm); if (!this.k) return;
    if (this.spT) { clearTimeout(this.spT); if (this.admin && this.last && !this.lasFel) { const k = this.k; this.skrivUtkast(k).catch((e) => k._fel("Planera (spara)", e)); } }
    this.drag = null; const c = this.k._canvas, L = this.lyss || {};
    if (c) { c.removeEventListener("pointerdown", L.ner, { capture: true }); c.removeEventListener("pointermove", L.flytt, { capture: true }); c.removeEventListener("pointerup", L.upp, { capture: true }); c.removeEventListener("pointercancel", L.upp, { capture: true }); c.removeEventListener("keydown", L.tang, { capture: true }); }
    if (this.k._tryckKrok === this.krok) this.k._tryckKrok = null;
    if (this.sikte) this.sikte.remove();
    this.lage = null; this.utkTaBort(); if (this.matGrp) frigor(this.matGrp); this.matGrp = null;
    for (const g of this.geoCache.values()) g.dispose(); this.geoCache.clear();
    this.stamC = null; this.k._utkastSensorer = null; this.k._ovTaBort("planera"); this.k._ritaNu();
  },
};
