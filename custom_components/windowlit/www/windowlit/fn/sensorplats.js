// Sensorernas standardlägen (#26 steg 2, GENOMGANG #26 "Sensorer" + "#26–#28 granskning"). Man drar sensorn ungefär dit den
// sitter – modulen sätter den rätt: magnetkontakt i karmens övre hörn på närmaste dörr/fönster, rörelse på väggen/i hörnet ca 2,2 m
// med riktning och täckningskon, läckage på golvet (vid diskmaskin/tvättmaskin/beredare om någon finns nära), brandvarnare i
// taket, temperatur/fukt på väggen 1,5 m eller Automatiskt (byrå, hylla). Allt räknas ur geometrin (väggar, öppningar, ytor), så
// det fungerar på alla hus, även ritade. Lagras med fn/placering.js (format v2): [x, z, {lage, h, pa, rikt}].
//   lage "oppning": pa = öppningens föremål (t.ex. "fonster_11_772"), h = höjden där den sitter.
//   rikt: grader i golvplanet, riktningen (cos, sin) på (x, z) – åt vilket håll rörelsesensorn tittar.
import * as THREE from "../three.module.min.js";
import { LAGEN, ytaUnder, platsText } from "./placering.js";
import { duk } from "../oversikt.js";

// standardläge per sort; övriga symboler (TV, högtalare …) står som förut på egen höjd
export const STD = {
  oppning: { lage: "oppning" },
  rorelse: { lage: "vagg", h: 2.2 },
  lack: { lage: "golv" },
  brand: { lage: "tak" },
  temp: { lage: "vagg", h: 1.5 },
};
export const SENSOR = new Set(Object.keys(STD));
export const RIKTBAR = new Set(["rorelse"]);
export const LAGEN_ENT = { ...LAGEN, oppning: "Dörr/fönster" };
export const lagenFor = (kat) => (kat === "oppning" ? ["oppning", "auto", "vagg", "tak", "egen"] : ["auto", "golv", "vagg", "tak", "egen"]);

export const OPPNING_RE = /^(fonster_|altandorr_|dorr_ute_|ytterdorr$|garageport_|dorr_)/;
// det som kan läcka: diskmaskin, diskbänk/ho, tvättmaskin, varmvattenberedare/panna
const LACK_RE = /(diskmaskin|diskbank|disk_?ho|_ho$|_ho_|tvatt_?maskin|maskiner|panna|beredare|vvb|varmvatten)/;

// täckning per modell (antagen; tillverkarnas uppgifter varierar): närvaro/mmWave 120°/5 m, PIR 110°/7 m
export function konFor(id, dc, modell) {
  const s = `${id} ${modell || ""}`;
  return dc === "presence" || /presence|narvaro|närvaro|mmwave|fp1|fp2|radar/i.test(s) ? { vinkel: 120, rackvidd: 5, typ: "närvaro" } : { vinkel: 110, rackvidd: 7, typ: "rörelse" };
}

const RIKT = Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8);
const grad = (r) => Math.round(((r * 180) / Math.PI + 360) % 360);

export function golvY(k, x, z) {
  const s = ytaUnder(k, x, z, { golv: true });
  if (s) return s.y;
  return k._iRum(x, z) ? 0 : (k._data.mark && k._data.mark.niva) || 0;
}
function takY(k, x, z, g) { return g + (k._iRum(x, z) ? ((k._data && k._data.takhojd) || 2.5) - 0.06 : 2.4); }   // innegolvet ≈ 0,04: takhöjden räknas från golvet (fungerar även på andra plan)

function vaggMal(k) { return k._vagg ? [k._vagg] : []; }

// närmaste vägg inom max m (strålar i 16 riktningar i höjden y). -> {x, z, rikt, horn} (4 cm ut från väggen) eller null
export function vaggNara(k, x, z, y, max = 0.6) {
  const mal = vaggMal(k); if (!mal.length) return null;
  const ray = (k._spRay ||= new THREE.Raycaster()), o = new THREE.Vector3(x, y, z), d = new THREE.Vector3(), n = new THREE.Vector3(), traff = [];
  for (const a of RIKT) {
    d.set(Math.cos(a), 0, Math.sin(a)); ray.set(o, d); ray.far = max;
    const t = ray.intersectObjects(mal, true).find((q) => q.face);
    if (!t) continue;
    n.copy(t.face.normal).transformDirection(t.object.matrixWorld); n.y = 0;
    if (n.lengthSq() < 0.25) continue;
    n.normalize(); if (n.dot(d) > 0) n.negate();   // normalen mot sensorn (lindningen i modellen är inte alltid utåt)
    traff.push({ dist: t.distance, p: t.point.clone(), n: n.clone() });
  }
  if (!traff.length) return null;
  traff.sort((a, b) => a.dist - b.dist);
  const f = traff[0], q = f.p.clone().addScaledVector(f.n, 0.04);
  let nx = f.n.x, nz = f.n.z, horn = false;
  // hörnsnäpp 20 cm: en annan, ungefär vinkelrät vägg nära punkten på den första
  for (const t of traff.slice(1)) {
    if (Math.abs(t.n.dot(f.n)) > 0.35) continue;
    const avst = q.clone().sub(t.p).dot(t.n);
    if (avst > -0.05 && avst < 0.24) { q.addScaledVector(t.n, 0.04 - avst); nx += t.n.x; nz += t.n.z; horn = true; break; }
  }
  return { x: q.x, z: q.z, rikt: grad(Math.atan2(nz, nx)), horn };
}

export function oppningsNamn(k) {
  if (k._spOpp && k._spOpp.data === k._data) return k._spOpp.l;
  const l = ((k._data && k._data.objekt) || []).map((o) => o.n).filter((n) => OPPNING_RE.test(n));
  k._spOpp = { data: k._data, l };
  return l;
}

// karmens övre hörn på närmaste dörr/fönster inom max m, på den sida där punkten är (inne/ute). -> {pa, x, z, y} eller null
export function oppningNara(k, x, z, max = 1.5, bara = null) {   // bara = just den öppningen (hus.json-öppningens eget föremål)
  let bast = null, bd = Infinity;
  for (const n of bara ? [bara] : oppningsNamn(k)) {
    const b = k._foremalBox(n); if (!b) continue;
    const dd = Math.hypot(Math.max(b.min.x - x, 0, x - b.max.x), Math.max(b.min.z - z, 0, z - b.max.z));
    if (dd < bd) { bd = dd; bast = { n, b }; }
  }
  if (!bast || bd > max) return null;
  const b = bast.b, cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, langsX = b.max.x - b.min.x >= b.max.z - b.min.z;
  const ut = { pa: bast.n, y: b.max.y - 0.06 };
  // tvärs öppningen: den sida där punkten är; står punkten i själva karmen, insidan (det som ligger i ett rum)
  const sida = (v, lo, hi, a, bb) => (v < lo ? a : v > hi ? bb : k._iRum(...(langsX ? [ut.x, a] : [a, ut.z])) ? a : bb);
  if (langsX) { ut.x = x < cx ? b.min.x + 0.06 : b.max.x - 0.06; ut.z = sida(z, b.min.z, b.max.z, b.min.z - 0.03, b.max.z + 0.03); }
  else { ut.z = z < cz ? b.min.z + 0.06 : b.max.z - 0.06; ut.x = sida(x, b.min.x, b.max.x, b.min.x - 0.03, b.max.x + 0.03); }
  return ut;
}

// det som kan läcka inom max m: punkten på dess fotavtryck närmast (x, z), 5 cm utanför. -> {n, x, z} eller null
export function lackNara(k, x, z, max = 0.8) {
  let bast = null, bd = Infinity;
  for (const [n, b] of k._objBox()) {
    if (!LACK_RE.test(n) || b.min.y > 1.2) continue;
    const dd = Math.hypot(Math.max(b.min.x - x, 0, x - b.max.x), Math.max(b.min.z - z, 0, z - b.max.z));
    if (dd < bd) { bd = dd; bast = { n, b }; }
  }
  if (!bast || bd > max) return null;
  const b = bast.b;
  let px = Math.min(Math.max(x, b.min.x), b.max.x), pz = Math.min(Math.max(z, b.min.z), b.max.z);
  const inne = px === x && pz === z;
  if (inne) {   // inuti fotavtrycket: ut till närmaste kant
    const kv = [[x - b.min.x, "x0"], [b.max.x - x, "x1"], [z - b.min.z, "z0"], [b.max.z - z, "z1"]].sort((a, c) => a[0] - c[0])[0][1];
    if (kv === "x0") px = b.min.x - 0.05; else if (kv === "x1") px = b.max.x + 0.05; else if (kv === "z0") pz = b.min.z - 0.05; else pz = b.max.z + 0.05;
  } else {
    const dx = x - px, dz = z - pz, l = Math.hypot(dx, dz) || 1;
    px += (dx / l) * 0.05; pz += (dz / l) * 0.05;
  }
  return { n: bast.n, x: px, z: pz };
}

// AX-1b: sitter punkten på en innervägg (rum på båda sidor om närmaste vägg inom 60 cm)?
export function paInnervagg(k, x, z, y) {
  const w = k._rumVid && vaggNara(k, x, z, y); if (!w) return false;
  const nx = Math.cos((w.rikt * Math.PI) / 180), nz = Math.sin((w.rikt * Math.PI) / 180);
  return !!(k._rumVid(w.x + nx * 0.15, w.z + nz * 0.15) && k._rumVid(w.x - nx * 0.29, w.z - nz * 0.29));
}

// Var symbolen ska sitta. p = {lage, h, pa, rikt}; snapp = efter drag/pilar (fäst mot vägg, öppning, läckpunkt).
// hojd = sortens höjd över golvet när inget annat finns. -> {x, z, y, golv, lage, h, pa, rikt, saknas, yta, horn, nara, fel}
export function placera(k, kat, p, x, z, snapp, hojd) {
  const g = golvY(k, x, z), std = STD[kat] || {}, ut = { x, z, golv: g, lage: p.lage, pa: p.pa || null, rikt: p.rikt, saknas: false };
  const stdH = g + (std.h != null ? std.h : hojd);
  if (ut.lage === "oppning") {
    const o = snapp ? oppningNara(k, x, z) : null;
    if (o) Object.assign(ut, { x: o.x, z: o.z, y: o.y, pa: o.pa });
    else if (snapp) { ut.lage = "auto"; ut.pa = null; ut.fel = "Ingen dörr eller fönster inom 1,5 m – den står på det som finns under i stället (t.ex. frysen). Dra den närmare en öppning och välj Dörr/fönster."; }
    else if (ut.pa && !k._arForemal(ut.pa)) { ut.saknas = true; ut.y = Number.isFinite(p.h) ? p.h : g + 1.2; }
    else ut.y = Number.isFinite(p.h) ? p.h : (() => { const b = ut.pa && k._foremalBox(ut.pa); return b ? b.max.y - 0.06 : g + 1.2; })();
  }
  if (ut.lage === "vagg") {
    ut.y = Number.isFinite(p.h) && !ut.fel ? p.h : stdH;
    if (snapp) {
      const w = vaggNara(k, x, z, g + 0.5);
      if (w) {
        Object.assign(ut, { x: w.x, z: w.z, horn: w.horn });
        const diff = Number.isFinite(ut.rikt) ? Math.abs(((w.rikt - ut.rikt + 540) % 360) - 180) : 999;
        if (RIKTBAR.has(kat) && (diff > 95 || w.horn)) ut.rikt = w.rikt;   // ny vägg: tittar ut i rummet; egen vridning längs samma vägg står kvar
      } else if (!ut.fel) ut.fel = "Ingen vägg inom 60 cm – den står fritt. Dra den mot en vägg.";
    }
  } else if (ut.lage === "tak") ut.y = takY(k, x, z, g);
  else if (ut.lage === "golv") {
    if (snapp && kat === "lack") { const l = lackNara(k, x, z); if (l) Object.assign(ut, { x: l.x, z: l.z, nara: l.n }); }
    ut.y = golvY(k, ut.x, ut.z) + 0.08;
  } else if (ut.lage === "auto") {
    if (!snapp && ut.pa && !/^(golv_|mark)/.test(ut.pa) && !k._arForemal(ut.pa)) { ut.saknas = true; ut.y = Number.isFinite(p.h) ? p.h : stdH; }
    else { const s = ytaUnder(k, x, z); if (s) { ut.y = s.y + 0.1; ut.pa = s.pa; ut.yta = s.y; } else ut.y = g + 0.1; }
  } else if (ut.lage === "egen") ut.y = Number.isFinite(p.h) ? p.h : stdH;
  if (ut.y == null) ut.y = stdH;
  if (RIKTBAR.has(kat) && !Number.isFinite(ut.rikt)) {   // ingen riktning än: ut från närmaste vägg, annars mot rummets mitt
    const w = vaggNara(k, ut.x, ut.z, g + 0.5, 0.8), r = k._rumVid && k._rumVid(ut.x, ut.z);
    ut.rikt = w ? w.rikt : r && r.box ? grad(Math.atan2((r.box[1] + r.box[3]) / 2 - ut.z, (r.box[0] + r.box[2]) / 2 - ut.x)) : 0;
  }
  ut.h = ut.y;
  return ut;
}

// "Sitter på fönstret, övre hörnet" – text, inte bara färg (UX-punkt 2). namn = kortets foremalNamn.
export function sensorPlatsText(u, namn) {
  const m = (v) => (Number.isFinite(v) ? v.toFixed(2).replace(".", ",") + " m" : "");
  const over = Number.isFinite(u.y) && Number.isFinite(u.golv) ? u.y - u.golv : u.h;
  if (u.saknas) return u.lage === "oppning" ? `Dörren/fönstret finns inte längre i modellen – sitter kvar på ${m(over)}. Dra den till rätt öppning.` : platsText({ saknas: true, h: over }, namn);
  switch (u.lage) {
    case "oppning": return !u.pa ? "Inte fäst vid någon dörr eller något fönster än. Dra den dit" : `I karmens övre hörn på ${namn(u.pa).toLowerCase()}`;
    case "vagg": return `${u.horn ? "I hörnet" : "På väggen"}, ${m(over)} över golvet`;
    case "tak": return "I taket";
    case "golv": return u.nara ? `På golvet vid ${namn(u.nara).toLowerCase()}` : "På golvet";
    case "auto": return platsText({ lage: "auto", pa: u.pa, yta: u.yta }, namn);
    case "egen": return `Egen höjd, ${m(over)} över golvet`;
  }
  return "";
}

export const riktText = (r) => {
  if (!Number.isFinite(r)) return "";
  // x = öster, z = söder i modellen (norr = −z)
  const v = ["öster", "sydost", "söder", "sydväst", "väster", "nordväst", "norr", "nordost"][Math.round((((r % 360) + 360) % 360) / 45) % 8];
  return `tittar mot ${v} (${Math.round(((r % 360) + 360) % 360)}°)`;
};

// ---------- täckningskon: solfjäder på golvet, klippt mot väggarna ----------
let randTex = null;
function rander() {
  if (randTex) return randTex;
  const c = duk(64);
  const x = c.getContext("2d"); x.fillStyle = "#ffffff"; x.fillRect(0, 0, 64, 64);
  x.fillStyle = "#5a5a5a";   // mörkare ränder (materialets färg multipliceras)
  for (let i = -64; i < 128; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 16, 0); x.lineTo(i + 16 + 64, 64); x.lineTo(i + 64, 64); x.closePath(); x.fill(); }
  randTex = new THREE.CanvasTexture(c); randTex.wrapS = randTex.wrapT = THREE.RepeatWrapping; randTex.colorSpace = THREE.SRGBColorSpace;
  return randTex;
}
// randigt mönster genom att två material växlar: helt ljus solfjäder + mörkare ränder (inte bara färg: ränderna syns även i gråskala)
export function byggKon(k, sx, sy, sz, golv, rikt, vinkel, rackvidd) {
  const N = 28, a0 = ((rikt - vinkel / 2) * Math.PI) / 180, sp = (vinkel * Math.PI) / 180, mal = vaggMal(k);
  const ray = (k._spRay ||= new THREE.Raycaster()), o = new THREE.Vector3(sx, golv + 0.5, sz), d = new THREE.Vector3();
  const y = golv + 0.03, pos = [sx, y, sz], uv = [sx * 1.5, sz * 1.5], idx = [], kant = [];
  for (let i = 0; i <= N; i++) {
    const a = a0 + (sp * i) / N; d.set(Math.cos(a), 0, Math.sin(a)); ray.set(o, d); ray.far = rackvidd;
    const t = mal.length ? ray.intersectObjects(mal, true).find((q) => q.face) : null, r = t ? t.distance : rackvidd;
    const px = sx + d.x * r, pz = sz + d.z * r;
    pos.push(px, y, pz); uv.push(px * 1.5, pz * 1.5);
    if (i) idx.push(0, i, i + 1);
    if (i === 0 || i === N) kant.push(sx, sy, sz, px, y, pz);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  const mat = new THREE.MeshBasicMaterial({ color: 0x6fb6ff, map: rander(), transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
  const fl = new THREE.Mesh(geo, mat); fl.renderOrder = 18;
  const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.Float32BufferAttribute(kant, 3));
  const lin = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x6fb6ff, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false }));
  lin.renderOrder = 18;
  const g = new THREE.Group(); g.name = "kon"; g.add(fl, lin); g.userData = { fl, lin };
  return g;
}
export function konTand(kon, rorelse) {   // tänd vid rörelse: gul och tätare
  const { fl, lin } = kon.userData;
  fl.material.color.set(rorelse ? 0xffd27a : 0x6fb6ff); fl.material.opacity = rorelse ? 0.65 : 0.45;
  lin.material.color.set(rorelse ? 0xffd27a : 0x6fb6ff);
}
export function rensaKon(kon) {
  if (!kon) return;
  kon.parent && kon.parent.remove(kon);
  for (const c of kon.children.length ? kon.children : [kon]) { c.geometry.dispose(); c.material.dispose(); }   // konen (grupp) eller ramen (ett nät)
}

// markering av öppningen när magnetkontakten säger öppen: gul ram runt dörren/fönstret
export function byggOppenRam(k, pa) {
  const b = pa && k._foremalBox(pa); if (!b) return null;
  const s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
  const geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(Math.max(s.x, 0.06) + 0.04, s.y + 0.04, Math.max(s.z, 0.06) + 0.04));
  const l = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xffb020, depthTest: false, transparent: true, toneMapped: false }));
  l.position.copy(c); l.renderOrder = 23; l.name = "oppen";
  return l;
}
