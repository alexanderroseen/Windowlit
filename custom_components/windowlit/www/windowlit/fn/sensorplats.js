// Sensorernas standardlägen (#26 steg 2, GENOMGANG #26 "Sensorer" + "#26–#28 granskning"). Man drar sensorn ungefär dit den
// sitter – modulen sätter den rätt: magnetkontakt i karmens övre hörn på närmaste dörr/fönster, rörelse på väggen/i hörnet ca 2,2 m
// med riktning och täckningskon, läckage på golvet (vid diskmaskin/tvättmaskin/beredare om någon finns nära), brandvarnare i
// taket, temperatur/fukt på väggen 1,5 m eller Automatiskt (byrå, hylla). Allt räknas ur geometrin (väggar, öppningar, ytor), så
// det fungerar på alla hus, även ritade. Lagras med fn/placering.js (format v2): [x, z, {lage, h, pa, rikt}].
//   lage "oppning": pa = öppningens föremål (t.ex. "fonster_11_772"), h = höjden där den sitter.
//   rikt: grader i golvplanet, riktningen (cos, sin) på (x, z) – åt vilket håll rörelsesensorn tittar.
import * as THREE from "../three.module.min.js";
import { MODES, surfaceUnder, placeText } from "./placering.js";
import { cloth } from "../oversikt.js";

// standardläge per sort; övriga symboler (TV, högtalare …) står som förut på egen höjd
export const STD = {
  opening: { modeKey: "opening" },
  motion: { modeKey: "wall", h: 2.2 },
  leak: { modeKey: "floor" },
  brand: { modeKey: "roof" },
  temp: { modeKey: "wall", h: 1.5 },
};
export const SENSOR = new Set(Object.keys(STD));
export const AIMABLE = new Set(["motion"]);
export const MODES_ENT = { ...MODES, opening: "Dörr/fönster" };
export const modesFor = (cat) => (cat === "opening" ? ["opening", "auto", "wall", "roof", "own"] : ["auto", "floor", "wall", "roof", "own"]);

export const OPENING_RE = /^(fonster_|altandorr_|dorr_ute_|ytterdorr$|garageport_|dorr_)/;
// det som kan läcka: diskmaskin, diskbänk/ho, tvättmaskin, varmvattenberedare/panna
const LEAK_RE = /(diskmaskin|diskbank|disk_?ho|_ho$|_ho_|tvatt_?maskin|maskiner|panna|beredare|vvb|varmvatten)/;

// täckning per modell (antagen; tillverkarnas uppgifter varierar): närvaro/mmWave 120°/5 m, PIR 110°/7 m
export function coneFor(id, dc, modelRef) {
  const s = `${id} ${modelRef || ""}`;
  return dc === "presence" || /presence|narvaro|närvaro|mmwave|fp1|fp2|radar/i.test(s) ? { angle: 120, range: 5, type: "närvaro" } : { angle: 110, range: 7, type: "rörelse" };
}

const AIM_DIR = Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8);
const grad = (r) => Math.round(((r * 180) / Math.PI + 360) % 360);

export function floorY(k, x, z) {
  const s = surfaceUnder(k, x, z, { floor: true });
  if (s) return s.y;
  return k._iRoom(x, z) ? 0 : (k._data.mark && k._data.mark.level) || 0;
}
function roofY(k, x, z, g) { return g + (k._iRoom(x, z) ? ((k._data && k._data.ceilHeight) || 2.5) - 0.06 : 2.4); }   // innegolvet ≈ 0,04: takhöjden räknas från golvet (fungerar även på andra plan)

function wallGoal(k) { return k._wall ? [k._wall] : []; }

// närmaste vägg inom max m (strålar i 16 riktningar i höjden y). -> {x, z, rikt, horn} (4 cm ut från väggen) eller null
export function wallNear(k, x, z, y, max = 0.6) {
  const goal = wallGoal(k); if (!goal.length) return null;
  const ray = (k._spRay ||= new THREE.Raycaster()), o = new THREE.Vector3(x, y, z), d = new THREE.Vector3(), n = new THREE.Vector3(), hit = [];
  for (const a of AIM_DIR) {
    d.set(Math.cos(a), 0, Math.sin(a)); ray.set(o, d); ray.far = max;
    const t = ray.intersectObjects(goal, true).find((q) => q.face);
    if (!t) continue;
    n.copy(t.face.normal).transformDirection(t.object.matrixWorld); n.y = 0;
    if (n.lengthSq() < 0.25) continue;
    n.normalize(); if (n.dot(d) > 0) n.negate();   // normalen mot sensorn (lindningen i modellen är inte alltid utåt)
    hit.push({ dist: t.distance, p: t.point.clone(), n: n.clone() });
  }
  if (!hit.length) return null;
  hit.sort((a, b) => a.dist - b.dist);
  const f = hit[0], q = f.p.clone().addScaledVector(f.n, 0.04);
  let nx = f.n.x, nz = f.n.z, corner = false;
  // hörnsnäpp 20 cm: en annan, ungefär vinkelrät vägg nära punkten på den första
  for (const t of hit.slice(1)) {
    if (Math.abs(t.n.dot(f.n)) > 0.35) continue;
    const spacing = q.clone().sub(t.p).dot(t.n);
    if (spacing > -0.05 && spacing < 0.24) { q.addScaledVector(t.n, 0.04 - spacing); nx += t.n.x; nz += t.n.z; corner = true; break; }
  }
  return { x: q.x, z: q.z, aimDir: grad(Math.atan2(nz, nx)), corner };
}

export function openingOfName(k) {
  if (k._spOpening && k._spOpening.data === k._data) return k._spOpening.l;
  const l = ((k._data && k._data.object) || []).map((o) => o.n).filter((n) => OPENING_RE.test(n));
  k._spOpening = { data: k._data, l };
  return l;
}

// karmens övre hörn på närmaste dörr/fönster inom max m, på den sida där punkten är (inne/ute). -> {pa, x, z, y} eller null
export function openingNear(k, x, z, max = 1.5, only = null) {   // bara = just den öppningen (hus.json-öppningens eget föremål)
  let bestOf = null, bd = Infinity;
  for (const n of only ? [only] : openingOfName(k)) {
    const b = k._itemsBox(n); if (!b) continue;
    const dd = Math.hypot(Math.max(b.min.x - x, 0, x - b.max.x), Math.max(b.min.z - z, 0, z - b.max.z));
    if (dd < bd) { bd = dd; bestOf = { n, b }; }
  }
  if (!bestOf || bd > max) return null;
  const b = bestOf.b, cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, alongX = b.max.x - b.min.x >= b.max.z - b.min.z;
  const out = { turnedOn: bestOf.n, y: b.max.y - 0.06 };
  // tvärs öppningen: den sida där punkten är; står punkten i själva karmen, insidan (det som ligger i ett rum)
  const side = (v, lo, hi, a, bb) => (v < lo ? a : v > hi ? bb : k._iRoom(...(alongX ? [out.x, a] : [a, out.z])) ? a : bb);
  if (alongX) { out.x = x < cx ? b.min.x + 0.06 : b.max.x - 0.06; out.z = side(z, b.min.z, b.max.z, b.min.z - 0.03, b.max.z + 0.03); }
  else { out.z = z < cz ? b.min.z + 0.06 : b.max.z - 0.06; out.x = side(x, b.min.x, b.max.x, b.min.x - 0.03, b.max.x + 0.03); }
  return out;
}

// det som kan läcka inom max m: punkten på dess fotavtryck närmast (x, z), 5 cm utanför. -> {n, x, z} eller null
export function leakNear(k, x, z, max = 0.8) {
  let bestOf = null, bd = Infinity;
  for (const [n, b] of k._objBox()) {
    if (!LEAK_RE.test(n) || b.min.y > 1.2) continue;
    const dd = Math.hypot(Math.max(b.min.x - x, 0, x - b.max.x), Math.max(b.min.z - z, 0, z - b.max.z));
    if (dd < bd) { bd = dd; bestOf = { n, b }; }
  }
  if (!bestOf || bd > max) return null;
  const b = bestOf.b;
  let px = Math.min(Math.max(x, b.min.x), b.max.x), pz = Math.min(Math.max(z, b.min.z), b.max.z);
  const indoor = px === x && pz === z;
  if (indoor) {   // inuti fotavtrycket: ut till närmaste kant
    const kv = [[x - b.min.x, "x0"], [b.max.x - x, "x1"], [z - b.min.z, "z0"], [b.max.z - z, "z1"]].sort((a, c) => a[0] - c[0])[0][1];
    if (kv === "x0") px = b.min.x - 0.05; else if (kv === "x1") px = b.max.x + 0.05; else if (kv === "z0") pz = b.min.z - 0.05; else pz = b.max.z + 0.05;
  } else {
    const dx = x - px, dz = z - pz, l = Math.hypot(dx, dz) || 1;
    px += (dx / l) * 0.05; pz += (dz / l) * 0.05;
  }
  return { n: bestOf.n, x: px, z: pz };
}

// AX-1b: sitter punkten på en innervägg (rum på båda sidor om närmaste vägg inom 60 cm)?
export function onInnerWall(k, x, z, y) {
  const w = k._roomAt && wallNear(k, x, z, y); if (!w) return false;
  const nx = Math.cos((w.aimDir * Math.PI) / 180), nz = Math.sin((w.aimDir * Math.PI) / 180);
  return !!(k._roomAt(w.x + nx * 0.15, w.z + nz * 0.15) && k._roomAt(w.x - nx * 0.29, w.z - nz * 0.29));
}

// Var symbolen ska sitta. p = {lage, h, pa, rikt}; snapp = efter drag/pilar (fäst mot vägg, öppning, läckpunkt).
// hojd = sortens höjd över golvet när inget annat finns. -> {x, z, y, golv, lage, h, pa, rikt, saknas, yta, horn, nara, fel}
export function putAt(k, cat, p, x, z, snap, height) {
  const g = floorY(k, x, z), std = STD[cat] || {}, out = { x, z, floor: g, modeKey: p.modeKey, turnedOn: p.turnedOn || null, aimDir: p.aimDir, missing: false };
  const stdH = g + (std.h != null ? std.h : height);
  if (out.modeKey === "opening") {
    const o = snap ? openingNear(k, x, z) : null;
    if (o) Object.assign(out, { x: o.x, z: o.z, y: o.y, turnedOn: o.turnedOn });
    else if (snap) { out.modeKey = "auto"; out.turnedOn = null; out.error = "Ingen dörr eller fönster inom 1,5 m – den står på det som finns under i stället (t.ex. frysen). Dra den närmare en öppning och välj Dörr/fönster."; }
    else if (out.turnedOn && !k._isItems(out.turnedOn)) { out.missing = true; out.y = Number.isFinite(p.h) ? p.h : g + 1.2; }
    else out.y = Number.isFinite(p.h) ? p.h : (() => { const b = out.turnedOn && k._itemsBox(out.turnedOn); return b ? b.max.y - 0.06 : g + 1.2; })();
  }
  if (out.modeKey === "wall") {
    out.y = Number.isFinite(p.h) && !out.error ? p.h : stdH;
    if (snap) {
      const w = wallNear(k, x, z, g + 0.5);
      if (w) {
        Object.assign(out, { x: w.x, z: w.z, corner: w.corner });
        const diff = Number.isFinite(out.aimDir) ? Math.abs(((w.aimDir - out.aimDir + 540) % 360) - 180) : 999;
        if (AIMABLE.has(cat) && (diff > 95 || w.corner)) out.aimDir = w.aimDir;   // ny vägg: tittar ut i rummet; egen vridning längs samma vägg står kvar
      } else if (!out.error) out.error = "Ingen vägg inom 60 cm – den står fritt. Dra den mot en vägg.";
    }
  } else if (out.modeKey === "roof") out.y = roofY(k, x, z, g);
  else if (out.modeKey === "floor") {
    if (snap && cat === "leak") { const l = leakNear(k, x, z); if (l) Object.assign(out, { x: l.x, z: l.z, near: l.n }); }
    out.y = floorY(k, out.x, out.z) + 0.08;
  } else if (out.modeKey === "auto") {
    if (!snap && out.turnedOn && !/^(golv_|mark)/.test(out.turnedOn) && !k._isItems(out.turnedOn)) { out.missing = true; out.y = Number.isFinite(p.h) ? p.h : stdH; }
    else { const s = surfaceUnder(k, x, z); if (s) { out.y = s.y + 0.1; out.turnedOn = s.turnedOn; out.surface = s.y; } else out.y = g + 0.1; }
  } else if (out.modeKey === "own") out.y = Number.isFinite(p.h) ? p.h : stdH;
  if (out.y == null) out.y = stdH;
  if (AIMABLE.has(cat) && !Number.isFinite(out.aimDir)) {   // ingen riktning än: ut från närmaste vägg, annars mot rummets mitt
    const w = wallNear(k, out.x, out.z, g + 0.5, 0.8), r = k._roomAt && k._roomAt(out.x, out.z);
    out.aimDir = w ? w.aimDir : r && r.box ? grad(Math.atan2((r.box[1] + r.box[3]) / 2 - out.z, (r.box[0] + r.box[2]) / 2 - out.x)) : 0;
  }
  out.h = out.y;
  return out;
}

// "Sitter på fönstret, övre hörnet" – text, inte bara färg (UX-punkt 2). namn = kortets foremalNamn.
export function sensorPlaceText(u, nameLabel) {
  const m = (v) => (Number.isFinite(v) ? v.toFixed(2).replace(".", ",") + " m" : "");
  const over = Number.isFinite(u.y) && Number.isFinite(u.floor) ? u.y - u.floor : u.h;
  if (u.missing) return u.modeKey === "opening" ? `Dörren/fönstret finns inte längre i modellen – sitter kvar på ${m(over)}. Dra den till rätt öppning.` : placeText({ missing: true, h: over }, nameLabel);
  switch (u.modeKey) {
    case "opening": return !u.turnedOn ? "Inte fäst vid någon dörr eller något fönster än. Dra den dit" : `I karmens övre hörn på ${nameLabel(u.turnedOn).toLowerCase()}`;
    case "wall": return `${u.corner ? "I hörnet" : "På väggen"}, ${m(over)} över golvet`;
    case "roof": return "I taket";
    case "floor": return u.near ? `På golvet vid ${nameLabel(u.near).toLowerCase()}` : "På golvet";
    case "auto": return placeText({ modeKey: "auto", turnedOn: u.turnedOn, surface: u.surface }, nameLabel);
    case "own": return `Egen höjd, ${m(over)} över golvet`;
  }
  return "";
}

export const aimDirText = (r) => {
  if (!Number.isFinite(r)) return "";
  // x = öster, z = söder i modellen (norr = −z)
  const v = ["öster", "sydost", "söder", "sydväst", "väster", "nordväst", "norr", "nordost"][Math.round((((r % 360) + 360) % 360) / 45) % 8];
  return `tittar mot ${v} (${Math.round(((r % 360) + 360) % 360)}°)`;
};

// ---------- täckningskon: solfjäder på golvet, klippt mot väggarna ----------
let randTex = null;
function stripes() {
  if (randTex) return randTex;
  const c = cloth(64);
  const x = c.getContext("2d"); x.fillStyle = "#ffffff"; x.fillRect(0, 0, 64, 64);
  x.fillStyle = "#5a5a5a";   // mörkare ränder (materialets färg multipliceras)
  for (let i = -64; i < 128; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 16, 0); x.lineTo(i + 16 + 64, 64); x.lineTo(i + 64, 64); x.closePath(); x.fill(); }
  randTex = new THREE.CanvasTexture(c); randTex.wrapS = randTex.wrapT = THREE.RepeatWrapping; randTex.colorSpace = THREE.SRGBColorSpace;
  return randTex;
}
// randigt mönster genom att två material växlar: helt ljus solfjäder + mörkare ränder (inte bara färg: ränderna syns även i gråskala)
export function buildCone(k, sx, sy, sz, floor, aimDir, angle, range) {
  const N = 28, a0 = ((aimDir - angle / 2) * Math.PI) / 180, sp = (angle * Math.PI) / 180, goal = wallGoal(k);
  const ray = (k._spRay ||= new THREE.Raycaster()), o = new THREE.Vector3(sx, floor + 0.5, sz), d = new THREE.Vector3();
  const y = floor + 0.03, pos = [sx, y, sz], uv = [sx * 1.5, sz * 1.5], idx = [], edge = [];
  for (let i = 0; i <= N; i++) {
    const a = a0 + (sp * i) / N; d.set(Math.cos(a), 0, Math.sin(a)); ray.set(o, d); ray.far = range;
    const t = goal.length ? ray.intersectObjects(goal, true).find((q) => q.face) : null, r = t ? t.distance : range;
    const px = sx + d.x * r, pz = sz + d.z * r;
    pos.push(px, y, pz); uv.push(px * 1.5, pz * 1.5);
    if (i) idx.push(0, i, i + 1);
    if (i === 0 || i === N) edge.push(sx, sy, sz, px, y, pz);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  const mat = new THREE.MeshBasicMaterial({ color: 0x6fb6ff, map: stripes(), transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
  const fl = new THREE.Mesh(geo, mat); fl.renderOrder = 18;
  const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.Float32BufferAttribute(edge, 3));
  const lin = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x6fb6ff, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false }));
  lin.renderOrder = 18;
  const g = new THREE.Group(); g.name = "cone"; g.add(fl, lin); g.userData = { fl, lin };
  return g;
}
export function coneTurnOn(cone, motion) {   // tänd vid rörelse: gul och tätare
  const { fl, lin } = cone.userData;
  fl.material.color.set(motion ? 0xffd27a : 0x6fb6ff); fl.material.opacity = motion ? 0.65 : 0.45;
  lin.material.color.set(motion ? 0xffd27a : 0x6fb6ff);
}
export function clearCone(cone) {
  if (!cone) return;
  cone.parent && cone.parent.remove(cone);
  for (const c of cone.children.length ? cone.children : [cone]) { c.geometry.dispose(); c.material.dispose(); }   // konen (grupp) eller ramen (ett nät)
}

// markering av öppningen när magnetkontakten säger öppen: gul ram runt dörren/fönstret
export function buildOpenFrame(k, turnedOn) {
  const b = turnedOn && k._itemsBox(turnedOn); if (!b) return null;
  const s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
  const geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(Math.max(s.x, 0.06) + 0.04, s.y + 0.04, Math.max(s.z, 0.06) + 0.04));
  const l = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xffb020, depthTest: false, transparent: true, toneMapped: false }));
  l.position.copy(c); l.renderOrder = 23; l.name = "open";
  return l;
}
