// SL-a "tavlan" (REGISTER SL-3, SL-10): vilans bild av huset. Allt härleds ur modellen, inget husspecifikt.
// - Vinkel: låg trekvart mot ytterdörren från gatan, vriden 30° mot uppfarten/garaget. Egna sparade vyer (sg_vila_vy) går före.
// - Tomten är en egen platta med mjuk kant. Allt utanför tomtgränsen döljs (hela föremål) eller klipps (mark, gator, skog).
// - Träd och växter som står mellan kameran och huset döljs. Tända fönster får ett sken som syns på avstånd.
// Allt återställs av av() när plattan väcks.
import { THREE, frigor } from "../oversikt.js";
import { glod } from "./omgivning.js";   // samma ljusglöd som gatlyktorna, färgad av lampan
import { flagga, flaggaAv } from "./viloflagga.js";   // SL-4
import { delPa } from "./delar.js";
import { markorerAv } from "./vilokam.js";
import { sopMarkor, sopAv } from "./vilosop.js";   // SL-31
import { dagarTill } from "./viloinfo.js";

export const NYCKEL = "sg_vila_vy", BYTE_MS = 15 * 60e3, MAX_VYER = 4;
const H = 22 * Math.PI / 180, VRID = 30 * Math.PI / 180, PENDEL = Math.PI / 6, AVST = 0.86, BAK_H = 24 * Math.PI / 180;   // V3: större hus (förr 0.95), SL-42: ett steg ut (var 0.78)
const KANT = 0.4, PLATTA = 0.55, HIMMEL_AVST = 70, HIMMEL_Y = 25;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// ---------- huset ur modellen ----------
const rumBox = (k) => ((k._data && k._data.rum) || []).map((r) => r.box).filter(Boolean);
function hus(k) {
  const b = rumBox(k); if (!b.length) return null;
  const x0 = Math.min(...b.map((r) => r[0])), x1 = Math.max(...b.map((r) => r[2])), z0 = Math.min(...b.map((r) => r[1])), z1 = Math.max(...b.map((r) => r[3]));
  return { m: new THREE.Vector3((x0 + x1) / 2, (k._data.takhojd || 2.4) / 2, (z0 + z1) / 2), w: Math.hypot(x1 - x0, z1 - z0) / 1.2 };
}
const inomRum = (k, x, z) => rumBox(k).some((r) => x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3]);
// ur modellfilen (cm), inte ur scenen: en öppen dörr eller port ska inte vrida bilden
function boxAv(k, namnTest) {
  const b = new THREE.Box3(), v = new THREE.Vector3();
  for (const o of (k._data && k._data.objekt) || []) if (namnTest(o.n)) for (const d of o.d || []) for (let i = 0; i < d.p.length; i += 3) b.expandByPoint(v.set(d.p[i] / 100, d.p[i + 1] / 100, d.p[i + 2] / 100));
  return b.isEmpty() ? null : b;
}
// ytterdörren och riktningen ut från huset
function dorr(k) {
  const d = k._data || {}, las = d.entiteter && d.entiteter.las_objekt, opp = (d.oppningar || []).find((o) => o.dorr);
  const b = (las && boxAv(k, (n) => n === las)) || boxAv(k, (n) => /^(ytterdorr|entredorr|entre_dorr)/.test(n)) || (opp && boxAv(k, (n) => opp.objekt.includes(n)));
  if (!b) return null;
  const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), nx = s.x < s.z ? 1 : 0, nz = 1 - nx;
  const plus = inomRum(k, c.x + nx * 0.7, c.z + nz * 0.7), minus = inomRum(k, c.x - nx * 0.7, c.z - nz * 0.7);
  const h = hus(k), t = plus !== minus ? (plus ? -1 : 1) : Math.sign((c.x - h.m.x) * nx + (c.z - h.m.z) * nz) || 1;
  return { c, a: Math.atan2(nx * t, nz * t) };
}
function narmsteVag(k, m) {
  const v = k._data && k._data.omgivning && k._data.omgivning.vagar; let bast = null, d = Infinity;
  for (const w of v || []) for (let i = 1; i < w.p.length; i++) {
    const [ax, az] = w.p[i - 1], dx = w.p[i][0] - ax, dz = w.p[i][1] - az, t = Math.max(0, Math.min(1, ((m.x - ax) * dx + (m.z - az) * dz) / (dx * dx + dz * dz || 1)));
    const px = ax + t * dx, pz = az + t * dz, l = Math.hypot(px - m.x, pz - m.z);
    if (l < d) { d = l; bast = Math.atan2(px - m.x, pz - m.z); }
  }
  return bast;
}
function uppfart(k) {
  const u = ((k._data && k._data.uteplatser) || []).find((x) => /uppfart/i.test(x.id + " " + x.namn) && x.box);
  if (u) return { x: (u.box[0] + u.box[2]) / 2, z: (u.box[1] + u.box[3]) / 2 };
  const b = boxAv(k, (n) => /uppfart|^garageport/.test(n));
  if (b) return b.getCenter(new THREE.Vector3());
  const r = ((k._data && k._data.rum) || []).find((x) => /garage|carport/i.test(x.namn || "") && x.box);
  return r ? { x: (r.box[0] + r.box[2]) / 2, z: (r.box[1] + r.box[3]) / 2 } : null;
}
// automatisk vy: { a: riktning, e: höjd, f: avståndsfaktor, m: mål, w: husets bredd }. Utan rum: startvyn.
export function autoVy(k) {
  const h = hus(k), v = k._cam.position.clone().sub(k._controls.target), l = v.length();
  if (!h) return { m: k._controls.target.clone(), a: Math.atan2(v.x, v.z), e: Math.asin(v.y / l), f: 1, w: 0, l };
  const d = dorr(k), gata = d ? null : narmsteVag(k, h.m);
  let a = d ? d.a : gata != null ? gata : Math.atan2(v.x, v.z);
  const u = uppfart(k);
  if (u) { const s = wrap(Math.atan2(u.x - h.m.x, u.z - h.m.z) - a); if (Math.abs(s) > 0.1) a += Math.sign(s) * VRID; }
  return { m: h.m, a, e: H, f: AVST, w: h.w, l };
}
const nevare = (k) => Math.tan((k._cam.fov * Math.PI) / 360) * Math.max(k._cam.aspect, 0.5);
export const avstand = (k, vy) => (vy.w ? (vy.f * vy.w) / nevare(k) : vy.l);
// SL-19: avståndet som får hela plattans kontur att rymmas i bilden sett från vinkeln (a, e) – den automatiska vyn backar
// så mycket att gården syns (högst 1,35 × grundavståndet, så att huset inte blir för litet på en smal skärm)
export function ryms(k, P, m, a, e) {
  const ty = Math.tan((k._cam.fov * Math.PI) / 360), tx = ty * k._cam.aspect, ce = Math.cos(e), se = Math.sin(e), sa = Math.sin(a), ca = Math.cos(a);
  let l = 0;
  for (const [x, z] of P || []) {
    const qx = x - m.x, qy = -m.y, qz = z - m.z, fram = qx * ce * sa + qy * se + qz * ce * ca;
    l = Math.max(l, fram + Math.abs(qx * ca - qz * sa) / (tx * 0.97), fram + Math.abs(-qx * se * sa + qy * ce - qz * se * ca) / (ty * 0.97));
  }
  return l;
}
// kameran just nu som sparad vy (oberoende av skärmens format)
export function nuVy(k) {
  const h = hus(k), t = k._controls.target, v = k._cam.position.clone().sub(t), l = v.length();
  const r = (n) => Math.round(n * 1000) / 1000;
  return { a: r(Math.atan2(v.x, v.z)), e: r(Math.max(0.1, Math.min(1.35, Math.asin(v.y / l)))), f: r(h ? (l * nevare(k)) / h.w : 1), l: r(l), t: [r(t.x), r(t.y), r(t.z)] };
}
export const normVyer = (v) => ({ vyer: ((v && v.vyer) || []).filter((x) => x && isFinite(x.a) && isFinite(x.e) && Array.isArray(x.t)).slice(0, MAX_VYER), vaxla: !!(v && v.vaxla) });
// SL-2 (V3): utan egna vyer växlar entrésidan med trädgårdssidan var 15:e min (delen "tradgard")
export const vyNr = (sparat, c, nu = Date.now()) => (sparat && sparat.vaxla && sparat.vyer.length > 1 ? Math.floor(nu / BYTE_MS) % sparat.vyer.length : !(sparat && sparat.vyer.length) && delPa(c || {}, "tradgard") ? Math.floor(nu / BYTE_MS) % 2 : 0);
export function valdVy(k, sparat) {
  const n = vyNr(sparat, k._config), s = sparat && sparat.vyer[n];
  if (!s) { const v = autoVy(k); if (n === 1 && v.w) { v.a += Math.PI; v.e = BAK_H; } return v; }
  const h = hus(k);
  return { sparad: true, m: new THREE.Vector3(...s.t), a: s.a, e: s.e, f: s.f, w: h ? h.w : 0, l: s.l };
}

// ---------- tomten ----------
function hull(p) {
  const s = [...p].sort((a, b) => a[0] - b[0] || a[1] - b[1]), kors = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const halv = (l) => { const u = []; for (const q of l) { while (u.length > 1 && kors(u[u.length - 2], u[u.length - 1], q) <= 0) u.pop(); u.push(q); } u.pop(); return u; };
  return halv(s).concat(halv([...s].reverse()));   // moturs i (x, z)
}
// kanternas inåtnormaler för en konvex polygon
const kanter = (P) => P.map((a, i) => { const b = P[(i + 1) % P.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return { nx: -dz / l, nz: dx / l, a }; });
const inne = (K, x, z, marg) => K.every((e) => (x - e.a[0]) * e.nx + (z - e.a[1]) * e.nz >= -marg);
function utvidga(K, m) {
  return K.map((e, i) => {
    const f = K[(i + K.length - 1) % K.length], c1 = f.nx * f.a[0] + f.nz * f.a[1] - m, c2 = e.nx * e.a[0] + e.nz * e.a[1] - m, det = f.nx * e.nz - f.nz * e.nx;
    return Math.abs(det) < 1e-6 ? [e.a[0] - e.nx * m, e.a[1] - e.nz * m] : [(c1 * e.nz - c2 * f.nz) / det, (f.nx * c2 - e.nx * c1) / det];
  });
}
// SL-19: "gården" = tomten + gräset som klipps (klippkartan, t.ex. en lånad bit av allmänningen). Kartan används bara om den
// ligger på samma tomt (någon punkt innanför gränsens rektangel), annars tomtgränsen.
async function klippt(p) {
  try {
    const r = await fetch(new URL("./grasmatta.json" + new URL(import.meta.url).search, import.meta.url)); if (!r.ok) return [];
    const pts = ((await r.json()).zoner || []).flat(), x = p.map((q) => q[0]), z = p.map((q) => q[1]);
    const in_ = (q) => q[0] > Math.min(...x) && q[0] < Math.max(...x) && q[1] > Math.min(...z) && q[1] < Math.max(...z);
    return pts.some(in_) ? pts : [];
  } catch (e) { return []; }
}
// SL-27: det egna huset och dess saker (modellens objekt) hör till tomten även om de står strax utanför gränsen (vedförrådet)
function egna(d, H) {
  const K = kanter(H), ut = [];
  for (const o of d.objekt || []) {
    if (/^(mark|sockel|golv|dack|omgivning)/.test(o.n)) continue;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const q of o.d || []) for (let i = 0; i < q.p.length; i += 3) { const x = q.p[i] / 100, z = q.p[i + 2] / 100; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    if (x1 - x0 < 12 && z1 - z0 < 12 && !inne(K, cx, cz, 0) && inne(K, cx, cz, 4)) ut.push([x0, z0], [x1, z0], [x1, z1], [x0, z1]);
  }
  return ut;
}
// tomtgränsen: modellen eller växtfilen; annars modellens tomtrektangel; annars huset + 8 m
async function grans(k) {
  const d = k._data || {};
  let p = d.tomtgrans;
  if (!p && !d.ritad) {
    p = k._vaxtFil && k._vaxtFil.tomtgrans;
    if (!p) { try { const r = await fetch(k._vaxtUrl()); if (r.ok) p = (await r.json()).tomtgrans; } catch (e) { /* ingen växtfil: nästa källa */ } }
  }
  if (p && p.length > 2) { const h = hull((k._config || {}).vila_omrade === "tomt" || d.ritad ? p : p.concat(await klippt(p))); return hull(h.concat(egna(d, h))); }
  let t = d.mark && d.mark.tomt;
  if (!t) { const b = rumBox(k); if (!b.length) return null; t = [Math.min(...b.map((r) => r[0])) - 8, Math.min(...b.map((r) => r[1])) - 8, Math.max(...b.map((r) => r[2])) + 8, Math.max(...b.map((r) => r[3])) + 8]; }
  return hull([[t[0], t[1]], [t[2], t[1]], [t[2], t[3]], [t[0], t[3]]]);
}
function platta(k, P) {
  const g0 = (k._data.mark && k._data.mark.niva) || 0, s = new THREE.Shape(), R = 1.5, n = P.length;
  const mot = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = Math.min(R, l / 2) / (l || 1); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  for (let i = 0; i < n; i++) {
    const h = P[i], fore = mot(h, P[(i + n - 1) % n]), efter = mot(h, P[(i + 1) % n]);
    if (i) s.lineTo(fore[0], -fore[1]); else s.moveTo(fore[0], -fore[1]);
    s.quadraticCurveTo(h[0], -h[1], efter[0], -efter[1]);
  }
  const djup = 0.6, fas = 0.18;
  const geo = new THREE.ExtrudeGeometry(s, { depth: djup, bevelEnabled: true, bevelThickness: fas, bevelSize: fas, bevelOffset: -fas, bevelSegments: 3 });
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, [new THREE.MeshLambertMaterial({ color: 0x6f8f4e }), new THREE.MeshLambertMaterial({ color: 0x4a3a2c })]);
  m.name = "vilo_platta"; m.position.y = g0 - 0.07 - djup - fas; m.raycast = () => {};
  return m;
}

// SL-21: grannskapet svagt. Samma material används inne och ute, så toningen görs per bildpunkt i skuggaren: utanför gränsen
// blandas färgen mot himlen, och det som är högt och står på kamerans sida om huset klipps bort så att huset alltid syns.
const GR_N = 24, GR_STYRKA = 0.6, GR_SKOG = 0.4, GR_VAG = 0.2;   // SL-5: skogen som silhuett, gatan tydlig
// SL-5: hur mycket ett föremål utanför tomten tonas; 0 = inte alls (och klipps inte): bussen på gatan
function styrka(o) {
  for (let p = o; p; p = p.parent) { if (p.name === "bussen") return 0; if (p.name === "trad_former" || /^trad_/.test(p.name)) return GR_SKOG; }
  return o.name.startsWith("omgivning_vag") ? GR_VAG : GR_STYRKA;
}
export const grannlage = (c) => (c.vila_grannskap === "fullt" || c.vila_tomt === false ? "fullt" : c.vila_grannskap === "dolt" ? "dolt" : "svagt");
function grannU() {
  return { sgK: { value: Array.from({ length: GR_N }, () => new THREE.Vector3()) }, sgN: { value: 0 }, sgUpp: { value: new THREE.Vector3() }, sgNer: { value: new THREE.Vector3() },
    sgH: { value: 1 }, sgMitt: { value: new THREE.Vector2() }, sgMark: { value: 0 } };
}
function tona(m, U, s0) {
  const fore = m.onBeforeCompile, nyckel = m.customProgramCacheKey;
  m.onBeforeCompile = (s, r) => {
    fore.call(m, s, r); Object.assign(s.uniforms, U, { sgS: { value: s0 } });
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
        gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(sgNer, sgUpp, clamp(gl_FragCoord.y / sgH, 0.0, 1.0)), sgS);
      }`);
  };
  m.customProgramCacheKey = () => nyckel.call(m) + "|sg-granne";
  m.needsUpdate = true;
  return () => { m.onBeforeCompile = fore; m.customProgramCacheKey = nyckel; m.needsUpdate = true; };
}
// ---------- tavlan ----------
export class Tavla {
  constructor(k) { this.k = k; this.gomda = new Set(); this.klippta = new Map(); this.sken = []; this.tonade = new Map(); this.skuggAv = new Map(); }

  async pa(vy) {
    const k = this.k; this.vy = vy; this.lage = grannlage(k._config || {}); this.bara = this.lage !== "fullt";   // fullt: omgivningen och träden står kvar
    const P = (this.P = this.bara ? await grans(k) : null);
    if (this.borta || !k._scen) return;
    if (P) {
      this.K = kanter(P);
      this.plan = this.K.map((e) => new THREE.Plane(new THREE.Vector3(e.nx, 0, e.nz), -(e.nx * e.a[0] + e.nz * e.a[1]) + KANT));
      if (this.lage === "svagt") {
        this.U = grannU(); this.U.sgN.value = Math.min(GR_N, this.K.length);
        this.K.slice(0, GR_N).forEach((e, i) => this.U.sgK.value[i].set(e.nx, e.nz, e.nx * e.a[0] + e.nz * e.a[1] - KANT));
        const h = hus(k); if (h) this.U.sgMitt.value.set(h.m.x, h.m.z);
        this.U.sgMark.value = (k._data.mark && k._data.mark.niva) || 0;
      } else {
        this.grp = platta(k, utvidga(this.K, PLATTA)); k._scen.add(this.grp);
        this.lokal = k._renderer.localClippingEnabled; k._renderer.localClippingEnabled = true;
      }
    }
    this.byggSken(); this.uppdatera();
    this.sen = setTimeout(() => this.uppdatera(), 1500);   // lager som byggs efter att vilan startat
  }

  // SL-1 (V3): lugnare snöfall i vilan – en tredjedel av flingorna, större; återställs i av()
  snon() {
    const p = this.k._scen.getObjectByName("vader_sno"); if (!p || p === this.sno) return;
    this.sno = p; const g = p.geometry, n = g.attributes.position.count, s = p.material.size;
    g.setDrawRange(0, Math.ceil(n / 3)); p.material.size = s * 1.6;
    this.snoAv = () => { g.setDrawRange(0, Infinity); p.material.size = s; };
  }

  gom(o) { if (o.visible) { o.visible = false; this.gomda.add(o); } }

  uppdatera() {
    const k = this.k; if (this.borta || !k._scen) return;
    k._scen.updateMatrixWorld();
    if (this.U) this.granne(); else if (this.K) this.utanfor();
    if (this.bara && !delPa(k._config || {}, "tradfram")) this.skymmer(); this.skenSyn(); this.plattFarg(); this.flaggan(); this.bussen(); sopMarkor(this, dagarTill); this.skuggor(); this.snon();
    k._ritaNu();
  }

  // SL-4: flaggstången på tomten (behöver tomtkonturen även när grannskapet visas fullt)
  flaggan() {
    if (this.P) this.FP = this.P;
    else if (!this.FP && !this.hamtar) { this.hamtar = grans(this.k).then((p) => { this.FP = p; if (!this.borta) this.flaggan(); }); return; }
    flagga(this, this.FP, () => this.vaxtlighet().map((x) => x.box));
  }

  // SL-25: inga skuggor utanför tomten – vid låg sol blir de långa och trappstegiga, ofta från saker som inte ens syns
  skuggor() {
    const k = this.k, b = new THREE.Box3(), c = new THREE.Vector3(); let andrat = false;
    const av = (o, falt) => { if (!o[falt]) return; o[falt] = false; (this.skuggAv.get(o) || this.skuggAv.set(o, []).get(o)).push(falt); andrat = true; };
    k._scen.traverse((o) => {
      if (!o.isMesh || o.name.startsWith("vilo_")) return;
      if (/^omgivning_(mark|vag)/.test(o.name)) { av(o, "receiveShadow"); return; }
      if (this.K && o.castShadow && !o.isInstancedMesh && !b.setFromObject(o).isEmpty() && (b.getCenter(c), !inne(this.K, c.x, c.z, KANT))) av(o, "castShadow");
    });
    if (andrat && k._renderer) k._renderer.shadowMap.needsUpdate = true;
  }

  // SL-5: bussen i bilden kan stängas av (egen del) – lagret döljer den utan att bussmodulen störs
  bussen() {
    const g = this.k._scen.getObjectByName("bussen"), lager = delPa(this.k._config || {}, "bussbild") ? 0 : 1;
    if (g) g.traverse((o) => o.layers.set(lager));
  }

  // SL-21: nya material (lager som byggs senare) tonas också; himlens färger följer dygnet
  granne() {
    const k = this.k, U = this.U, c = k._himmelCanvas;
    if (c) {
      const d = c.getContext("2d").getImageData(0, 0, 1, c.height).data, n = (c.height - 1) * 4;
      U.sgUpp.value.set(d[0] / 255, d[1] / 255, d[2] / 255); U.sgNer.value.set(d[n] / 255, d[n + 1] / 255, d[n + 2] / 255);
    }
    U.sgH.value = k._renderer.domElement.height || 1;
    const buss = delPa(k._config || {}, "bussbild");
    k._scen.traverse((o) => {
      if (!o.isMesh || o === this.grp || o.name.startsWith("vilo_")) return;
      const s0 = styrka(o); if (!s0 && buss) return;
      for (const m of [].concat(o.material)) if (m && !m.isShaderMaterial && !this.tonade.has(m)) this.tonade.set(m, tona(m, U, s0 || GR_STYRKA));
    });
  }

  // träd och växter, ett föremål i taget (krona, stam och snö hör ihop): [{ delar, box }]
  vaxtlighet() {
    const k = this.k, kand = new Map(), lagg = (id, o) => { (kand.get(id) || kand.set(id, []).get(id)).push(o); };
    const former = k._scen.getObjectByName("trad_former");
    if (former) for (const g of former.children) lagg(g, g);
    for (const grp of [k._vaxtGrupp, k._alltidGrupp]) if (grp && grp.visible) for (const g of grp.children) lagg(g, g);
    for (const [n, l] of Object.entries(k._meshPerNamn || {})) { const t = /^trad_\d+/.exec(n); if (t) for (const m of l) lagg(t[0], m); }
    return [...kand.values()].map((delar) => { const box = new THREE.Box3(); for (const o of delar) box.expandByObject(o); return { delar, box }; }).filter((x) => !x.box.isEmpty());
  }

  utanfor() {
    const c0 = new THREE.Vector3();
    for (const { delar, box } of this.vaxtlighet()) { box.getCenter(c0); if (!inne(this.K, c0.x, c0.z, KANT)) for (const o of delar) this.gom(o); }
    const k = this.k, b = new THREE.Box3(), c = new THREE.Vector3(), s = new THREE.Vector3(), mitt = hus(k);
    const xs = this.K.map((e) => e.a[0]), zs = this.K.map((e) => e.a[1]), stor = 0.6 * Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));
    const ga = (o) => {
      if (o === this.grp || o === k._cam || o.isLight || !o.visible || o.name.startsWith("vilo_")) return;
      if (o.isMesh || o.isLine || o.isSprite || o.isPoints) this.prova(o, b, c, s, stor, mitt);
      for (const x of o.children) ga(x);
    };
    for (const o of k._scen.children) ga(o);
  }
  prova(o, b, c, s, stor, mitt) {
    if (o.isInstancedMesh) { o.computeBoundingBox(); b.copy(o.boundingBox).applyMatrix4(o.matrixWorld); }
    else if (o.isSprite) { o.getWorldPosition(c); b.setFromCenterAndSize(c, s.set(0.1, 0.1, 0.1)); }
    else { const g = o.geometry; if (!g || !g.attributes.position) return; if (!g.boundingBox) g.computeBoundingBox(); b.copy(g.boundingBox).applyMatrix4(o.matrixWorld); }
    if (b.isEmpty()) return;
    b.getCenter(c); b.getSize(s);
    if (b.min.y > HIMMEL_Y || ((o.isSprite || o.isPoints) && mitt && Math.hypot(c.x - mitt.m.x, c.z - mitt.m.z) > HIMMEL_AVST)) return;   // himlen
    const horn = [[b.min.x, b.min.z], [b.max.x, b.min.z], [b.max.x, b.max.z], [b.min.x, b.max.z]];
    if (horn.every(([x, z]) => inne(this.K, x, z, KANT))) return;
    if (o.isSprite) { if (!inne(this.K, c.x, c.z, KANT)) this.gom(o); return; }
    if (o.isInstancedMesh) {   // skog och liknande: hela svärmen bort om den mest står utanför
      const m = new THREE.Matrix4(), p = new THREE.Vector3(); let ute = 0;
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); p.setFromMatrixPosition(m).applyMatrix4(o.matrixWorld); if (!inne(this.K, p.x, p.z, 0)) ute++; }
      if (ute > o.count / 2) { this.gom(o); return; }
    } else if (!o.isPoints && Math.max(s.x, s.z) < stor && !inne(this.K, c.x, c.z, KANT)) { this.gom(o); return; }
    for (const m of [].concat(o.material)) if (m && !this.klippta.has(m)) { this.klippta.set(m, m.clippingPlanes); m.clippingPlanes = this.plan; }
  }

  // träd och växter som står mellan kameran och huset (provat i pendelns båda ytterlägen och mitten)
  skymmer() {
    const k = this.k, vy = this.vy, rum = rumBox(k); if (!vy || !rum.length) return;
    const l = avstand(k, vy), x0 = Math.min(...rum.map((r) => r[0])), x1 = Math.max(...rum.map((r) => r[2])), z0 = Math.min(...rum.map((r) => r[1])), z1 = Math.max(...rum.map((r) => r[3]));
    const d = dorr(k), stralar = [], ray = new THREE.Ray(), traff = new THREE.Vector3();
    for (const da of [-PENDEL, -PENDEL / 2, 0, PENDEL / 2, PENDEL]) {
      const a = vy.a + da, p = new THREE.Vector3(vy.m.x + l * Math.cos(vy.e) * Math.sin(a), vy.m.y + l * Math.sin(vy.e), vy.m.z + l * Math.cos(vy.e) * Math.cos(a));
      // bara de sidor av huset som är vända mot kameran: det bakom huset får stå kvar
      for (let i = 0; i <= 6; i++) {
        const x = x0 + ((x1 - x0) * i) / 6, z = z0 + ((z1 - z0) * i) / 6;
        for (const [syns, qx, qz] of [[p.z > z1, x, z1], [p.z < z0, x, z0], [p.x > x1, x1, z], [p.x < x0, x0, z]]) if (syns) stralar.push({ p, q: new THREE.Vector3(qx, 1.4, qz), dorr: false });
      }
      if (d) stralar.push({ p, q: d.c, dorr: true });
    }
    for (const { delar, box: b } of this.vaxtlighet()) {
      if (b.max.y < 1.5) continue;
      const smal = b.clone().expandByVector(new THREE.Vector3(-(b.max.x - b.min.x) * 0.15, 0, -(b.max.z - b.min.z) * 0.15));   // kronan fyller inte hela lådan
      let n = 0, dn = 0;
      for (const s of stralar) {
        ray.origin.copy(s.p); ray.direction.copy(s.q).sub(s.p).normalize();
        if (ray.intersectBox(smal, traff) && traff.distanceTo(s.p) < s.q.distanceTo(s.p) - 0.5) { n++; if (s.dorr) dn++; }
      }
      if (n > stralar.length * 0.05 || dn > 1) for (const o of delar) this.gom(o);
    }
  }

  // tända fönster: ett mjukt sken utanför glaset, syns på avstånd
  byggSken() {
    const k = this.k, mitt = hus(k); if (!mitt || !k._fonster) return;
    const av = new Map(k._fonster.map((f) => [f.m, f]));
    this.tex = glod();
    k._scen.updateMatrixWorld();
    for (const l of Object.values(k._meshPerNamn || {})) {
      const glas = l.filter((m) => av.has(m.material) && av.get(m.material).rum && m.material.userData.basTrans);
      if (!glas.length) continue;
      const b = new THREE.Box3(); for (const m of glas) b.expandByObject(m);
      const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), nx = s.x < s.z ? 1 : 0, t = Math.sign(nx ? c.x - mitt.m.x : c.z - mitt.m.z) || 1;
      // en platta längs väggen, inte en sprite: vilan gömmer alla sprites (lappar och symboler, fn/foto.js)
      const sp = new THREE.Mesh(new THREE.PlaneGeometry(Math.max(s.x, s.z) * 1.7, s.y * 1.9), new THREE.MeshBasicMaterial({ map: this.tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, side: THREE.DoubleSide }));
      sp.position.set(c.x + nx * t * 0.25, c.y, c.z + (1 - nx) * t * 0.25); sp.rotation.y = nx ? (t * Math.PI) / 2 : t < 0 ? Math.PI : 0;
      sp.name = "vilo_sken"; sp.raycast = () => {}; k._scen.add(sp); this.sken.push({ sp, f: av.get(glas[0].material) });
    }
  }
  skenSyn() {
    const natt = this.k._natt || 0;
    for (const s of this.sken) { s.sp.visible = s.f.m.emissiveIntensity > 0 && (this.k._config || {}).vila_fonster !== false; if (s.sp.visible) { s.sp.material.color.copy(s.f.m.color); s.sp.material.opacity = 0.3 + 0.4 * natt; } }
  }
  plattFarg() {
    if (!this.grp || this.U) return;
    const l = this.k._meshPerNamn && this.k._meshPerNamn.mark_tomt, m = l && l[0] && l[0].material;
    if (m) this.grp.material[0].color.copy(m.color);
  }

  av() {
    const k = this.k; this.borta = true; clearTimeout(this.sen);
    for (const o of this.gomda) o.visible = true;
    this.gomda.clear();
    for (const [m, f] of this.klippta) m.clippingPlanes = f;
    this.klippta.clear();
    for (const av of this.tonade.values()) av();
    this.tonade.clear();
    if (this.grp) { frigor(this.grp); this.grp = null; if (k._renderer && !this.U) k._renderer.localClippingEnabled = this.lokal; }
    this.U = null;
    for (const s of this.sken) frigor(s.sp);
    this.sken = [];
    flaggaAv(this); markorerAv(k); sopAv(this); if (this.snoAv) this.snoAv();
    for (const [o, falt] of this.skuggAv) for (const n of falt) o[n] = true;
    this.skuggAv.clear(); if (k._renderer) k._renderer.shadowMap.needsUpdate = true;
    const bg = k._scen && k._scen.getObjectByName("bussen"); if (bg) bg.traverse((o) => o.layers.set(0));
    if (this.tex) { this.tex.dispose(); this.tex = null; }
    if (k._grannSyn) k._grannSyn();
    k._ritaNu && k._ritaNu();
  }
}

// ---------- Inställningar → Vila: egen vinkel (gäller alla skärmar i huset) ----------
export async function panel(I, el) {
  const k = I.k; let v;
  try { v = normVyer(await k._lasa(NYCKEL)); } catch (e) { el.innerHTML = `<p class="fnom">Vilans vinkel kunde inte läsas.</p>`; return; }
  const rita = (fokus) => {
    const n = v.vyer.length;
    el.innerHTML = `<fieldset><legend>Vilans vinkel</legend>
      <p class="fnom">Vrid och zooma huset som du vill se det i vila. Gäller alla väggplattor i huset.</p>
      <p class="fnom">${n === 0 ? "Nu: automatisk, mot ytterdörren." : n === 1 ? "Nu: en sparad vy." : "Nu: flera sparade vyer."}</p>
      <div class="fnval"><button type="button" data-vy="satt">Använd nuvarande vy</button>
        ${n && n < MAX_VYER ? `<button type="button" data-vy="lagg">Lägg till som extra vy</button>` : ""}
        ${n ? `<button type="button" data-vy="auto">Automatisk vinkel</button>` : ""}</div>
      ${n > 1 ? vxlRad(v.vaxla) : ""}</fieldset>`;
    if (fokus) { const f = el.querySelector(fokus) || el.querySelector("button"); if (f) f.focus({ preventScroll: true }); }
  };
  const spara = async (andra, fokus, txt) => {
    try { let ny; await k._andra(NYCKEL, (x) => ({ skriv: (ny = andra(normVyer(x))) })); v = ny; rita(fokus); I.status(txt); }
    catch (e) { console.error("sg-hus-3d: vilans vy", e); I.status("Det gick inte att spara vyn."); }
  };
  el.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-vy]"); if (!b) return;
    const vad = b.dataset.vy, fokus = `[data-vy="${vad}"]`;
    if (vad === "satt") { const nu = nuVy(k); spara((x) => ({ ...x, vyer: [nu, ...x.vyer.slice(1)] }), fokus, "Vyn är sparad för vilan."); }
    if (vad === "lagg") { const nu = nuVy(k); spara((x) => ({ ...x, vyer: [...x.vyer, nu].slice(0, MAX_VYER) }), fokus, "Vyn är tillagd."); }
    if (vad === "auto") spara(() => ({ vyer: [], vaxla: false }), '[data-vy="satt"]', "Vilan använder den automatiska vinkeln.");
  });
  el.addEventListener("change", (e) => {
    if (!e.target.matches("[data-vyv]")) return;
    e.stopPropagation(); const pa = e.target.checked; spara((x) => ({ ...x, vaxla: pa }), "[data-vyv]", pa ? "Vyerna växlar var 15:e minut." : "Vilan visar den första vyn.");
  });
  rita();
}
const vxlRad = (pa) => `<label class="fnrad"><input type="checkbox" role="switch" data-vyv${pa ? " checked" : ""}><span><span class="fnn">Växla mellan vyerna</span><span class="fnpa" aria-hidden="true">${pa ? "PÅ" : "AV"}</span><span class="fnb">Nästa sparade vy var 15:e minut.</span></span></label>`;
