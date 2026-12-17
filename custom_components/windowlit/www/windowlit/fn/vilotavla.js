import { translateData } from "./sv2en.js";
// SL-a "tavlan" (REGISTER SL-3, SL-10): vilans bild av huset. Allt härleds ur modellen, inget husspecifikt.
// - Vinkel: låg trekvart mot ytterdörren från gatan, vriden 30° mot uppfarten/garaget. Egna sparade vyer (sg_vila_vy) går före.
// - Tomten är en egen platta med mjuk kant. Allt utanför tomtgränsen döljs (hela föremål) eller klipps (mark, gator, skog).
// - Träd och växter som står mellan kameran och huset döljs. Tända fönster får ett sken som syns på avstånd.
// Allt återställs av av() när plattan väcks.
import snowLayer from "./vilosno.js";
import { THREE, release } from "../oversikt.js";
import { glow } from "./omgivning.js";   // samma ljusglöd som gatlyktorna, färgad av lampan
import { flag, flagOf } from "./viloflagga.js";   // SL-4
import { partOn } from "./delar.js";
import { cursorsOf } from "./vilokam.js";
import { sopCursor, sopOf } from "./vilosop.js";   // SL-31
import { ringFor } from "./vilring.js";
import { daysTo } from "./viloinfo.js";

export const KEY = "sg_vila_vy", SWAP_MS = 15 * 60e3, MAX_VIEWS = 4;
const H = 22 * Math.PI / 180, TURN = 30 * Math.PI / 180, PENDANT = Math.PI / 6, DIST = 0.86, REAR_H = 24 * Math.PI / 180;   // V3: större hus (förr 0.95), SL-42: ett steg ut (var 0.78)
const EDGE = 0.4, TILE = 0.55, SKY_DOME_DIST = 70, SKY_DOME_Y = 25;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// ---------- huset ur modellen ----------
const roomBox = (k) => ((k._data && k._data.room) || []).map((r) => r.box).filter(Boolean);
function house(k) {
  const b = roomBox(k); if (!b.length) return null;
  const x0 = Math.min(...b.map((r) => r[0])), x1 = Math.max(...b.map((r) => r[2])), z0 = Math.min(...b.map((r) => r[1])), z1 = Math.max(...b.map((r) => r[3]));
  return { m: new THREE.Vector3((x0 + x1) / 2, (k._data.ceilHeight || 2.4) / 2, (z0 + z1) / 2), w: Math.hypot(x1 - x0, z1 - z0) / 1.2 };
}
const withinRoom = (k, x, z) => roomBox(k).some((r) => x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3]);
// ur modellfilen (cm), inte ur scenen: en öppen dörr eller port ska inte vrida bilden
function boxOf(k, nameTest) {
  const b = new THREE.Box3(), v = new THREE.Vector3();
  for (const o of (k._data && k._data.object) || []) if (nameTest(o.n)) for (const d of o.d || []) for (let i = 0; i < d.p.length; i += 3) b.expandByPoint(v.set(d.p[i] / 100, d.p[i + 1] / 100, d.p[i + 2] / 100));
  return b.isEmpty() ? null : b;
}
// ytterdörren och riktningen ut från huset
function door(k) {
  const d = k._data || {}, read = d.entityList && d.entityList.read_object, opening = (d.openings || []).find((o) => o.door);
  const b = (read && boxOf(k, (n) => n === read)) || boxOf(k, (n) => /^(ytterdorr|entredorr|entre_dorr)/.test(n)) || (opening && boxOf(k, (n) => opening.object.includes(n)));
  if (!b) return null;
  const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), nx = s.x < s.z ? 1 : 0, nz = 1 - nx;
  const plus = withinRoom(k, c.x + nx * 0.7, c.z + nz * 0.7), minus = withinRoom(k, c.x - nx * 0.7, c.z - nz * 0.7);
  const h = house(k), t = plus !== minus ? (plus ? -1 : 1) : Math.sign((c.x - h.m.x) * nx + (c.z - h.m.z) * nz) || 1;
  return { c, a: Math.atan2(nx * t, nz * t) };
}
function nearestOfRoad(k, m) {
  const v = k._data && k._data.surroundings && k._data.surroundings.roads; let bestOf = null, d = Infinity;
  for (const w of v || []) for (let i = 1; i < w.p.length; i++) {
    const [ax, az] = w.p[i - 1], dx = w.p[i][0] - ax, dz = w.p[i][1] - az, t = Math.max(0, Math.min(1, ((m.x - ax) * dx + (m.z - az) * dz) / (dx * dx + dz * dz || 1)));
    const px = ax + t * dx, pz = az + t * dz, l = Math.hypot(px - m.x, pz - m.z);
    if (l < d) { d = l; bestOf = Math.atan2(px - m.x, pz - m.z); }
  }
  return bestOf;
}
function driveway(k) {
  const u = ((k._data && k._data.patios) || []).find((x) => /uppfart/i.test(x.id + " " + x.nameLabel) && x.box);
  if (u) return { x: (u.box[0] + u.box[2]) / 2, z: (u.box[1] + u.box[3]) / 2 };
  const b = boxOf(k, (n) => /uppfart|^garageport/.test(n));
  if (b) return b.getCenter(new THREE.Vector3());
  const r = ((k._data && k._data.room) || []).find((x) => /garage|carport/i.test(x.nameLabel || "") && x.box);
  return r ? { x: (r.box[0] + r.box[2]) / 2, z: (r.box[1] + r.box[3]) / 2 } : null;
}
// automatisk vy: { a: riktning, e: höjd, f: avståndsfaktor, m: mål, w: husets bredd }. Utan rum: startvyn.
export function autoView(k) {
  const h = house(k), v = k._cam.position.clone().sub(k._controls.target), l = v.length();
  if (!h) return { m: k._controls.target.clone(), a: Math.atan2(v.x, v.z), e: Math.asin(v.y / l), f: 1, w: 0, l };
  const d = door(k), street = d ? null : nearestOfRoad(k, h.m);
  let a = d ? d.a : street != null ? street : Math.atan2(v.x, v.z);
  const u = driveway(k);
  if (u) { const s = wrap(Math.atan2(u.x - h.m.x, u.z - h.m.z) - a); if (Math.abs(s) > 0.1) a += Math.sign(s) * TURN; }
  return { m: h.m, a, e: H, f: DIST, w: h.w, l };
}
const ball = (k) => Math.tan((k._cam.fov * Math.PI) / 360) * Math.max(k._cam.aspect, 0.5);
export const distance = (k, view) => (view.w ? (view.f * view.w) / ball(k) : view.l);
// SL-19: avståndet som får hela plattans kontur att rymmas i bilden sett från vinkeln (a, e) – den automatiska vyn backar
// så mycket att gården syns (högst 1,35 × grundavståndet, så att huset inte blir för litet på en smal skärm)
export function fits(k, P, m, a, e) {
  const ty = Math.tan((k._cam.fov * Math.PI) / 360), tx = ty * k._cam.aspect, ce = Math.cos(e), se = Math.sin(e), sa = Math.sin(a), ca = Math.cos(a);
  let l = 0;
  for (const [x, z] of P || []) {
    const qx = x - m.x, qy = -m.y, qz = z - m.z, forward = qx * ce * sa + qy * se + qz * ce * ca;
    l = Math.max(l, forward + Math.abs(qx * ca - qz * sa) / (tx * 0.97), forward + Math.abs(-qx * se * sa + qy * ce - qz * se * ca) / (ty * 0.97));
  }
  return l;
}
// kameran just nu som sparad vy (oberoende av skärmens format)
export function nowView(k) {
  const h = house(k), t = k._controls.target, v = k._cam.position.clone().sub(t), l = v.length();
  const r = (n) => Math.round(n * 1000) / 1000;
  return { a: r(Math.atan2(v.x, v.z)), e: r(Math.max(0.1, Math.min(1.35, Math.asin(v.y / l)))), f: r(h ? (l * ball(k)) / h.w : 1), l: r(l), t: [r(t.x), r(t.y), r(t.z)] };
}
export const normViews = (v) => ({ views: ((v && v.views) || []).filter((x) => x && isFinite(x.a) && isFinite(x.e) && Array.isArray(x.t)).slice(0, MAX_VIEWS), toggle: !!(v && v.toggle) });
// SL-2 (V3): utan egna vyer växlar entrésidan med trädgårdssidan var 15:e min (delen "tradgard")
export const viewNr = (wasSaved, c, now = Date.now()) => (wasSaved && wasSaved.toggle && wasSaved.views.length > 1 ? Math.floor(now / SWAP_MS) % wasSaved.views.length : !(wasSaved && wasSaved.views.length) && partOn(c || {}, "tradgard") ? Math.floor(now / SWAP_MS) % 2 : 0);
export function selectedView(k, wasSaved) {
  const n = viewNr(wasSaved, k._config), s = wasSaved && wasSaved.views[n];
  if (!s) { const v = autoView(k); if (n === 1 && v.w) { v.a += Math.PI; v.e = REAR_H; } return v; }
  const h = house(k);
  return { saved: true, m: new THREE.Vector3(...s.t), a: s.a, e: s.e, f: s.f, w: h ? h.w : 0, l: s.l };
}

// ---------- tomten ----------
function hull(p) {
  const s = [...p].sort((a, b) => a[0] - b[0] || a[1] - b[1]), cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (l) => { const u = []; for (const q of l) { while (u.length > 1 && cross(u[u.length - 2], u[u.length - 1], q) <= 0) u.pop(); u.push(q); } u.pop(); return u; };
  return half(s).concat(half([...s].reverse()));   // moturs i (x, z)
}
// kanternas inåtnormaler för en konvex polygon
const edges = (P) => P.map((a, i) => { const b = P[(i + 1) % P.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return { nx: -dz / l, nz: dx / l, a }; });
const indoor = (K, x, z, margin) => K.every((e) => (x - e.a[0]) * e.nx + (z - e.a[1]) * e.nz >= -margin);
function extend(K, m) {
  return K.map((e, i) => {
    const f = K[(i + K.length - 1) % K.length], c1 = f.nx * f.a[0] + f.nz * f.a[1] - m, c2 = e.nx * e.a[0] + e.nz * e.a[1] - m, det = f.nx * e.nz - f.nz * e.nx;
    return Math.abs(det) < 1e-6 ? [e.a[0] - e.nx * m, e.a[1] - e.nz * m] : [(c1 * e.nz - c2 * f.nz) / det, (f.nx * c2 - e.nx * c1) / det];
  });
}
// SL-19: "gården" = tomten + gräset som klipps (klippkartan, t.ex. en lånad bit av allmänningen). Kartan används bara om den
// ligger på samma tomt (någon punkt innanför gränsens rektangel), annars tomtgränsen.
async function mowedArea(p) {
  try {
    const r = await fetch(new URL("./grasmatta.json" + new URL(import.meta.url).search, import.meta.url)); if (!r.ok) return [];
    const pts = ((await r.json().then(translateData)).zones || []).flat(), x = p.map((q) => q[0]), z = p.map((q) => q[1]);
    const in_ = (q) => q[0] > Math.min(...x) && q[0] < Math.max(...x) && q[1] > Math.min(...z) && q[1] < Math.max(...z);
    return pts.some(in_) ? pts : [];
  } catch (e) { return []; }
}
// SL-27: det egna huset och dess saker (modellens objekt) hör till tomten även om de står strax utanför gränsen (vedförrådet)
function custom(d, H) {
  const K = edges(H), out = [];
  for (const o of d.object || []) {
    if (/^(mark|sockel|golv|dack|omgivning)/.test(o.n)) continue;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const q of o.d || []) for (let i = 0; i < q.p.length; i += 3) { const x = q.p[i] / 100, z = q.p[i + 2] / 100; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    if (x1 - x0 < 12 && z1 - z0 < 12 && !indoor(K, cx, cz, 0) && indoor(K, cx, cz, 4)) out.push([x0, z0], [x1, z0], [x1, z1], [x0, z1]);
  }
  return out;
}
// tomtgränsen: modellen eller växtfilen; annars modellens tomtrektangel; annars huset + 8 m
async function limit(k) {
  const d = k._data || {};
  let p = d.plotBoundary;
  if (!p && !d.drawn) {
    p = k._plantFil && k._plantFil.plotBoundary;
    if (!p) { try { const r = await fetch(k._plantUrl()); if (r.ok) p = (await r.json().then(translateData)).plotBoundary; } catch (e) { /* ingen växtfil: nästa källa */ } }
  }
  if (p && p.length > 2) { const h = hull((k._config || {}).idle_region === "plot" || d.drawn ? p : p.concat(await mowedArea(p))); return hull(h.concat(custom(d, h))); }
  let t = d.mark && d.mark.plot;
  if (!t) { const b = roomBox(k); if (!b.length) return null; t = [Math.min(...b.map((r) => r[0])) - 8, Math.min(...b.map((r) => r[1])) - 8, Math.max(...b.map((r) => r[2])) + 8, Math.max(...b.map((r) => r[3])) + 8]; }
  return hull([[t[0], t[1]], [t[2], t[1]], [t[2], t[3]], [t[0], t[3]]]);
}
function tile(k, P) {
  const g0 = (k._data.mark && k._data.mark.level) || 0, s = new THREE.Shape(), R = 1.5, n = P.length;
  const against = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = Math.min(R, l / 2) / (l || 1); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  for (let i = 0; i < n; i++) {
    const h = P[i], before = against(h, P[(i + n - 1) % n]), after = against(h, P[(i + 1) % n]);
    if (i) s.lineTo(before[0], -before[1]); else s.moveTo(before[0], -before[1]);
    s.quadraticCurveTo(h[0], -h[1], after[0], -after[1]);
  }
  const depth = 0.6, phase = 0.18;
  const geo = new THREE.ExtrudeGeometry(s, { depth: depth, bevelEnabled: true, bevelThickness: phase, bevelSize: phase, bevelOffset: -phase, bevelSegments: 3 });
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, [new THREE.MeshLambertMaterial({ color: 0x6f8f4e }), new THREE.MeshLambertMaterial({ color: 0x4a3a2c })]);
  m.name = "vilo_platta"; m.position.y = g0 - 0.07 - depth - phase; m.raycast = () => {};
  return m;
}

// SL-21: grannskapet svagt. Samma material används inne och ute, så toningen görs per bildpunkt i skuggaren: utanför gränsen
// blandas färgen mot himlen, och det som är högt och står på kamerans sida om huset klipps bort så att huset alltid syns.
const GR_N = 24, GR_STRENGTH = 0.6, GR_FOREST = 0.4, GR_ROAD = 0.2;   // SL-5: skogen som silhuett, gatan tydlig
// SL-5: hur mycket ett föremål utanför tomten tonas; 0 = inte alls (och klipps inte): bussen på gatan
function strength(o) {
  for (let p = o; p; p = p.parent) { if (p.name === "bussen") return 0; if (p.name === "trad_former" || /^trad_/.test(p.name)) return GR_FOREST; }
  return o.name.startsWith("omgivning_vag") ? GR_ROAD : GR_STRENGTH;
}
export const neighbourPos = (c) => (c.idle_neighbourhood === "fullt" || c.idle_plot === false ? "fullt" : c.idle_neighbourhood === "dolt" ? "dolt" : "svagt");
function neighbourU() {
  return { sgK: { value: Array.from({ length: GR_N }, () => new THREE.Vector3()) }, sgN: { value: 0 }, sgUp: { value: new THREE.Vector3() }, sgDownward: { value: new THREE.Vector3() },
    sgH: { value: 1 }, sgMiddle: { value: new THREE.Vector2() }, sgGround: { value: 0 } };
}
// tak = marken: diset får aldrig göra den ljusare än den är (i skymningen är horisonten ljusare än snön, och allt utanför tomten blev vitt)
function fade(m, U, s0, roof) {
  const before = m.onBeforeCompile, keyName = m.customProgramCacheKey;
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r); Object.assign(s.uniforms, U, { sgS: { value: s0 } });
    s.vertexShader = "varying vec3 vSgW;\n" + s.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>
      vec4 sgW = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        sgW = instanceMatrix * sgW;
      #endif
      vSgW = (modelMatrix * sgW).xyz;`);
    s.fragmentShader = `varying vec3 vSgW; uniform vec3 sgK[${GR_N}], sgUpp, sgNer; uniform int sgN; uniform float sgH, sgMark, sgS; uniform vec2 sgMitt;\n` +
      s.fragmentShader.replace("#include <dithering_fragment>", `#include <dithering_fragment>
      bool sgUte = false;
      for (int i = 0; i < ${GR_N}; i++) { if (i >= sgN) break; if (dot(sgK[i].xy, vSgW.xz) < sgK[i].z) sgUte = true; }
      if (sgUte) {
        if (vSgW.y > sgMark + 0.9 && dot(vSgW.xz - sgMitt, cameraPosition.xz - sgMitt) > 0.0) discard;
        vec3 sgDis = linearToOutputTexel(vec4(mix(sgNer, sgUpp, clamp(gl_FragCoord.y / sgH, 0.0, 1.0)), 1.0)).rgb;   // rätt även när scenen ritas till composerns linjära buffert (förut flera gånger för ljust där)
        ${roof ? "const vec3 sgL = vec3(0.2126, 0.7152, 0.0722); sgDis *= min(1.0, 0.9 * dot(gl_FragColor.rgb, sgL) / max(dot(sgDis, sgL), 0.001));" : ""}
        gl_FragColor.rgb = mix(gl_FragColor.rgb, sgDis, sgS);
      }`);
  };
  m.customProgramCacheKey = () => keyName.call(m) + "|sg-granne" + (roof ? "-mark" : "");
  m.needsUpdate = true;
  return () => { m.onBeforeCompile = before; m.customProgramCacheKey = keyName; m.needsUpdate = true; };
}
// ---------- tavlan ----------
export class Picture {
  constructor(k) { this.k = k; this.stowed = new Set(); this.mowed = new Map(); this.sheen = []; this.faded = new Map(); this.shadowOf = new Map(); }

  async turnedOn(view) {
    const k = this.k; this.view = view; this.modeKey = neighbourPos(k._config || {}); this.only = this.modeKey !== "fullt";   // fullt: omgivningen och träden står kvar
    const P = (this.P = this.only ? await limit(k) : null);
    if (this.gone || !k._scen) return;
    if (P) {
      this.K = edges(P);
      this.plan = this.K.map((e) => new THREE.Plane(new THREE.Vector3(e.nx, 0, e.nz), -(e.nx * e.a[0] + e.nz * e.a[1]) + EDGE));
      if (this.modeKey === "svagt") {
        this.U = neighbourU(); this.U.sgN.value = Math.min(GR_N, this.K.length);
        this.K.slice(0, GR_N).forEach((e, i) => this.U.sgK.value[i].set(e.nx, e.nz, e.nx * e.a[0] + e.nz * e.a[1] - EDGE));
        const h = house(k); if (h) this.U.sgMiddle.value.set(h.m.x, h.m.z);
        this.U.sgGround.value = (k._data.mark && k._data.mark.level) || 0;
      } else {
        this.grp = tile(k, extend(this.K, TILE)); k._scen.add(this.grp);
        this.local = k._renderer.localClippingEnabled; k._renderer.localClippingEnabled = true;
      }
    }
    this.buildSheen(); this.update();
    this.later = setTimeout(() => this.update(), 1500);   // lager som byggs efter att vilan startat
  }

  // PREST-1: snön faller i ett eget lager ovanpå 3D-bilden (mjukt även när huset är tungt att rita); flingorna i scenen göms
  theSnow() {
    const p = this.k._scen.getObjectByName("vader_sno"), el = this.k._rest && this.k._rest.el;
    if (p) p.visible = false;
    if (!!p === !!this.snowEl || !el) return;
    if (p) this.snowEl = snowLayer(el); else { this.snowEl.remove(); this.snowEl = null; }
  }
  snowOf() { const p = this.k._scen && this.k._scen.getObjectByName("vader_sno"); if (p) p.visible = true; if (this.snowEl) this.snowEl.remove(); this.snowEl = null; }

  hide(o) { if (o.visible) { o.visible = false; this.stowed.add(o); } }

  update() {
    const k = this.k; if (this.gone || !k._scen) return;
    k._scen.updateMatrixWorld();
    if (this.U) this.neighbour(); else if (this.K) this.outsideOf();
    if (this.only && !partOn(k._config || {}, "tradfram")) this.obscures(); this.sheenVision(); this.flatColor(); this.theFlag(); this.theBus(); sopCursor(this, daysTo); this.shadows(); this.theSnow();
    k._drawNow();
  }

  // SL-4: flaggstången på tomten (behöver tomtkonturen även när grannskapet visas fullt)
  theFlag() {
    if (this.P) this.FP = this.P;
    else if (!this.FP && !this.retrieving) { this.retrieving = limit(this.k).then((p) => { this.FP = p; if (!this.gone) this.theFlag(); }); return; }
    flag(this, this.FP, () => this.vegetation().map((x) => x.box));
  }

  // SL-25: inga skuggor utanför tomten – vid låg sol blir de långa och trappstegiga, ofta från saker som inte ens syns
  shadows() {
    const k = this.k, b = new THREE.Box3(), c = new THREE.Vector3(); let modified = false;
    const of = (o, field) => { if (!o[field]) return; o[field] = false; (this.shadowOf.get(o) || this.shadowOf.set(o, []).get(o)).push(field); modified = true; };
    k._scen.traverse((o) => {
      if (!o.isMesh || o.name.startsWith("vilo_")) return;
      if (/^omgivning_(mark|vag)/.test(o.name)) { of(o, "receiveShadow"); return; }
      if (this.K && o.castShadow && !o.isInstancedMesh && !b.setFromObject(o).isEmpty() && (b.getCenter(c), !indoor(this.K, c.x, c.z, EDGE))) of(o, "castShadow");
    });
    if (modified && k._renderer) k._renderer.shadowMap.needsUpdate = true;
  }

  // SL-5: bussen i bilden kan stängas av (egen del) – lagret döljer den utan att bussmodulen störs
  theBus() {
    const g = this.k._scen.getObjectByName("bussen"), layer = partOn(this.k._config || {}, "bussbild") ? 0 : 1;
    if (g) g.traverse((o) => o.layers.set(layer));
  }

  // SL-21: nya material (lager som byggs senare) tonas också; himlens färger följer dygnet
  neighbour() {
    const k = this.k, U = this.U, c = k._skyDomeCanvas;
    if (c) {
      const d = c.getContext("2d").getImageData(0, 0, 1, c.height).data, n = (c.height - 1) * 4;
      const f = new THREE.Color(), lin = (v, i) => { f.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, THREE.SRGBColorSpace); v.set(f.r, f.g, f.b); };
      lin(U.sgUp.value, 0); lin(U.sgDownward.value, n);
    }
    U.sgH.value = k._renderer.domElement.height || 1;
    const bus = partOn(k._config || {}, "bussbild");
    k._scen.traverse((o) => {
      if (!o.isMesh || o === this.grp || o.name.startsWith("vilo_")) return;
      const s0 = strength(o); if (!s0 && bus) return;
      for (const m of [].concat(o.material)) if (m && !m.isShaderMaterial && !this.faded.has(m)) this.faded.set(m, fade(m, U, s0 || GR_STRENGTH, o.name.startsWith("omgivning_mark")));
    });
  }

  // träd och växter, ett föremål i taget (krona, stam och snö hör ihop): [{ delar, box }]
  vegetation() {
    const k = this.k, known = new Map(), add = (id, o) => { (known.get(id) || known.set(id, []).get(id)).push(o); };
    const shapes = k._scen.getObjectByName("trad_former");
    if (shapes) for (const g of shapes.children) add(g, g);
    for (const grp of [k._plantGroup, k._alwaysGroup]) if (grp && grp.visible) for (const g of grp.children) add(g, g);
    for (const [n, l] of Object.entries(k._meshPerName || {})) { const t = /^trad_\d+/.exec(n); if (t) for (const m of l) add(t[0], m); }
    return [...known.values()].map((parts) => { const box = new THREE.Box3(); for (const o of parts) box.expandByObject(o); return { parts, box }; }).filter((x) => !x.box.isEmpty());
  }

  outsideOf() {
    const c0 = new THREE.Vector3();
    for (const { parts, box } of this.vegetation()) { box.getCenter(c0); if (!indoor(this.K, c0.x, c0.z, EDGE)) for (const o of parts) this.hide(o); }
    const k = this.k, b = new THREE.Box3(), c = new THREE.Vector3(), s = new THREE.Vector3(), middle = house(k);
    const xs = this.K.map((e) => e.a[0]), zs = this.K.map((e) => e.a[1]), large = 0.6 * Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));
    const ga = (o) => {
      if (o === this.grp || o === k._cam || o.isLight || !o.visible || o.name.startsWith("vilo_")) return;
      if (o.isMesh || o.isLine || o.isSprite || o.isPoints) this.tryOut(o, b, c, s, large, middle);
      for (const x of o.children) ga(x);
    };
    for (const o of k._scen.children) ga(o);
  }
  tryOut(o, b, c, s, large, middle) {
    if (o.isInstancedMesh) { o.computeBoundingBox(); b.copy(o.boundingBox).applyMatrix4(o.matrixWorld); }
    else if (o.isSprite) { o.getWorldPosition(c); b.setFromCenterAndSize(c, s.set(0.1, 0.1, 0.1)); }
    else { const g = o.geometry; if (!g || !g.attributes.position) return; if (!g.boundingBox) g.computeBoundingBox(); b.copy(g.boundingBox).applyMatrix4(o.matrixWorld); }
    if (b.isEmpty()) return;
    b.getCenter(c); b.getSize(s);
    if (b.min.y > SKY_DOME_Y || ((o.isSprite || o.isPoints) && middle && Math.hypot(c.x - middle.m.x, c.z - middle.m.z) > SKY_DOME_DIST)) return;   // himlen
    const corner = [[b.min.x, b.min.z], [b.max.x, b.min.z], [b.max.x, b.max.z], [b.min.x, b.max.z]];
    if (corner.every(([x, z]) => indoor(this.K, x, z, EDGE))) return;
    if (o.isSprite) { if (!indoor(this.K, c.x, c.z, EDGE)) this.hide(o); return; }
    if (o.isInstancedMesh) {   // skog och liknande: hela svärmen bort om den mest står utanför
      const m = new THREE.Matrix4(), p = new THREE.Vector3(); let outdoor = 0;
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); p.setFromMatrixPosition(m).applyMatrix4(o.matrixWorld); if (!indoor(this.K, p.x, p.z, 0)) outdoor++; }
      if (outdoor > o.count / 2) { this.hide(o); return; }
    } else if (!o.isPoints && Math.max(s.x, s.z) < large && !indoor(this.K, c.x, c.z, EDGE)) { this.hide(o); return; }
    for (const m of [].concat(o.material)) if (m && !this.mowed.has(m)) { this.mowed.set(m, m.clippingPlanes); m.clippingPlanes = this.plan; }
  }

  // träd och växter som står mellan kameran och huset (provat i pendelns båda ytterlägen och mitten)
  obscures() {
    const k = this.k, view = this.view, room = roomBox(k); if (!view || !room.length) return;
    const l = distance(k, view), x0 = Math.min(...room.map((r) => r[0])), x1 = Math.max(...room.map((r) => r[2])), z0 = Math.min(...room.map((r) => r[1])), z1 = Math.max(...room.map((r) => r[3]));
    const d = door(k), beams = [], ray = new THREE.Ray(), hit = new THREE.Vector3();
    for (const da of [-PENDANT, -PENDANT / 2, 0, PENDANT / 2, PENDANT]) {
      const a = view.a + da, p = new THREE.Vector3(view.m.x + l * Math.cos(view.e) * Math.sin(a), view.m.y + l * Math.sin(view.e), view.m.z + l * Math.cos(view.e) * Math.cos(a));
      // bara de sidor av huset som är vända mot kameran: det bakom huset får stå kvar
      for (let i = 0; i <= 6; i++) {
        const x = x0 + ((x1 - x0) * i) / 6, z = z0 + ((z1 - z0) * i) / 6;
        for (const [isVisible, qx, qz] of [[p.z > z1, x, z1], [p.z < z0, x, z0], [p.x > x1, x1, z], [p.x < x0, x0, z]]) if (isVisible) beams.push({ p, q: new THREE.Vector3(qx, 1.4, qz), door: false });
      }
      if (d) beams.push({ p, q: d.c, door: true });
    }
    for (const { parts, box: b } of this.vegetation()) {
      if (b.max.y < 1.5) continue;
      const narrow = b.clone().expandByVector(new THREE.Vector3(-(b.max.x - b.min.x) * 0.15, 0, -(b.max.z - b.min.z) * 0.15));   // kronan fyller inte hela lådan
      let n = 0, dn = 0;
      for (const s of beams) {
        ray.origin.copy(s.p); ray.direction.copy(s.q).sub(s.p).normalize();
        if (ray.intersectBox(narrow, hit) && hit.distanceTo(s.p) < s.q.distanceTo(s.p) - 0.5) { n++; if (s.door) dn++; }
      }
      if (n > beams.length * 0.05 || dn > 1) for (const o of parts) this.hide(o);
    }
  }

  // tända fönster: ett mjukt sken utanför glaset, syns på avstånd
  buildSheen() {
    const k = this.k, middle = house(k); if (!middle || !k._windowPane) return;
    const of = new Map(k._windowPane.map((f) => [f.m, f]));
    this.tex = glow();
    k._scen.updateMatrixWorld();
    for (const l of Object.values(k._meshPerName || {})) {
      const glass = l.filter((m) => of.has(m.material) && of.get(m.material).room && m.material.userData.baseTrans);
      if (!glass.length) continue;
      const b = new THREE.Box3(); for (const m of glass) b.expandByObject(m);
      const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), nx = s.x < s.z ? 1 : 0, t = Math.sign(nx ? c.x - middle.m.x : c.z - middle.m.z) || 1;
      // en platta längs väggen, inte en sprite: vilan gömmer alla sprites (lappar och symboler, fn/foto.js)
      const sp = new THREE.Mesh(new THREE.PlaneGeometry(Math.max(s.x, s.z) * 1.7, s.y * 1.9), new THREE.MeshBasicMaterial({ map: this.tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, side: THREE.DoubleSide }));
      sp.position.set(c.x + nx * t * 0.25, c.y, c.z + (1 - nx) * t * 0.25); sp.rotation.y = nx ? (t * Math.PI) / 2 : t < 0 ? Math.PI : 0;
      sp.name = "vilo_sken"; sp.raycast = () => {}; k._scen.add(sp); this.sheen.push({ sp, f: of.get(glass[0].material) });
    }
  }
  sheenVision() {
    const night = this.k._night || 0;
    for (const s of this.sheen) { s.sp.visible = s.f.m.emissiveIntensity > 0 && (this.k._config || {}).vila_windowPane !== false; if (s.sp.visible) { s.sp.material.color.copy(s.f.m.color); s.sp.material.opacity = 0.3 + 0.4 * night; } }
  }
  flatColor() {
    if (!this.grp || this.U) return;
    const l = this.k._meshPerName && this.k._meshPerName.ground_plot, m = l && l[0] && l[0].material;
    if (m) this.grp.material[0].color.copy(m.color);
  }

  of() {
    const k = this.k; this.gone = true; clearTimeout(this.later);
    for (const o of this.stowed) o.visible = true;
    this.stowed.clear();
    for (const [m, f] of this.mowed) m.clippingPlanes = f;
    this.mowed.clear();
    for (const of of this.faded.values()) of();
    this.faded.clear();
    if (this.grp) { release(this.grp); this.grp = null; if (k._renderer && !this.U) k._renderer.localClippingEnabled = this.local; }
    this.U = null;
    for (const s of this.sheen) release(s.sp);
    this.sheen = [];
    flagOf(this); cursorsOf(k); sopOf(this); ringFor(k, ""); if (this.snowOf) this.snowOf();
    for (const [o, field] of this.shadowOf) for (const n of field) o[n] = true;
    this.shadowOf.clear(); if (k._renderer) k._renderer.shadowMap.needsUpdate = true;
    const bg = k._scen && k._scen.getObjectByName("bussen"); if (bg) bg.traverse((o) => o.layers.set(0));
    if (this.tex) { this.tex.dispose(); this.tex = null; }
    if (k._neighbourVision) k._neighbourVision();
    k._drawNow && k._drawNow();
  }
}

// ---------- Inställningar → Vila: egen vinkel (gäller alla skärmar i huset) ----------
export const views = async (k) => { await (await import("./vilaval.js")).apply(k); return normViews(await k._readOut(KEY)); };   // UX-1215-SL: sparade val först

export async function panel(I, el) {
  const d = document.createElement("div"); el.before(d);   // Gemensamma val efter skärmens reglage, före vilans vinkel.
  import("./vilaval.js").then((m) => m.panel(I, d)).catch((e) => console.error("sg-hus-3d: vilaval.js", e));

  const k = I.k; let v;
  try { v = normViews(await k._readOut(KEY)); } catch (e) { el.innerHTML = `<p class="fnom">Vilans vinkel kunde inte läsas.</p>`; return; }
  const draw = (focus) => {
    const n = v.views.length;
    el.innerHTML = `<fieldset><legend>Vilans vinkel</legend>
      <p class="fnom">Vrid och zooma huset som du vill se det i vila. Gäller alla väggplattor i huset.</p>
      <p class="fnom">${n === 0 ? "Nu: automatisk, mot ytterdörren." : n === 1 ? "Nu: en sparad vy." : "Nu: flera sparade vyer."}</p>
      <div class="fnval"><button type="button" data-vy="assign">Använd nuvarande vy</button>
        ${n && n < MAX_VIEWS ? `<button type="button" data-vy="add">Lägg till som extra vy</button>` : ""}
        ${n ? `<button type="button" data-vy="auto">Automatisk vinkel</button>` : ""}</div>
      ${n > 1 ? vxlRow(v.toggle) : ""}</fieldset>`;
    if (focus) { const f = el.querySelector(focus) || el.querySelector("button"); if (f) f.focus({ preventScroll: true }); }
  };
  const save = async (others, focus, txt) => {
    try { let fresh; await k._others(KEY, (x) => ({ write: (fresh = others(normViews(x))) })); v = fresh; draw(focus); I.status(txt); }
    catch (e) { console.error("sg-hus-3d: vilans vy", e); I.status("Det gick inte att spara vyn."); }
  };
  el.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-vy]"); if (!b) return;
    const what = b.dataset.vy, focus = `[data-vy="${what}"]`;
    if (what === "assign") { const now = nowView(k); save((x) => ({ ...x, views: [now, ...x.views.slice(1)] }), focus, "Vyn är sparad för vilan."); }
    if (what === "add") { const now = nowView(k); save((x) => ({ ...x, views: [...x.views, now].slice(0, MAX_VIEWS) }), focus, "Vyn är tillagd."); }
    if (what === "auto") save(() => ({ views: [], toggle: false }), '[data-vy="assign"]', "Vilan använder den automatiska vinkeln.");
  });
  el.addEventListener("change", (e) => {
    if (!e.target.matches("[data-vyv]")) return;
    e.stopPropagation(); const turnedOn = e.target.checked; save((x) => ({ ...x, toggle: turnedOn }), "[data-vyv]", turnedOn ? "Vyerna växlar var 15:e minut." : "Vilan visar den första vyn.");
  });
  draw();
}
const vxlRow = (turnedOn) => `<label class="fnrad"><input type="checkbox" role="switch" data-vyv${turnedOn ? " checked" : ""}><span><span class="fnn">Växla mellan vyerna</span><span class="fnpa" aria-hidden="true">${turnedOn ? "PÅ" : "AV"}</span><span class="fnb">Nästa sparade vy var 15:e minut.</span></span></label>`;
