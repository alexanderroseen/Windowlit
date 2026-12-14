import { ikon } from "./ikoner.js";   // PR3-14: ✕ som ikon
// Robotar (PLAN-3D fas 4d): dammsugaren där den är, dockan, rummet den städar och spåret från omgången – och klipparens läge.
// Sanning: HA (status, rum, position, yta). Härlett: inpassningen av robotens karta mot huset (rummens namn och rutor, ±0,3 m)
// och spåret: Roborock hela omgången ur kartbilden, Dreame lägena medan kortet är öppet (HA:s historik sparar inte Dreames läge, kontrollerat 2026-12-07).
// Roboten glider mellan lästa lägen (fn/robotspar.js). lage(id) ger visat läge och riktning, för andra lager.
// Dreame (dreame-vacuum): camera.<x>_map har vacuum_position/charger_position {x, y, a} och rooms {x0,y0,x1,y1} i mm.
// Roborock: ingen karta med läge som tillstånd. Läget kommer ur HA:s lägessensor om den finns (robotkarta.json "historik".lage), annars
// ur tjänsten roborock.get_vacuum_current_position ({x, y} i mm, bara läsning, var 8:e sekund när den rör sig och annars en gång), och passas in med fn/robotkarta.json. Går det inte visas roboten mitt i rummet den städar, märkt som ungefärlig.
// Navimow ger ingen position: klipparen visas med status vid laddstationen. Inget styrs, inget sparas, inget i export.
import { esc, kl, frigor, textSkylt, THREE, ovStatus, ovInne } from "../oversikt.js";
import { lageVid, nyttMal, band, lasBildSpar, bildStammer, bildMesh } from "./robotspar.js";
import { Ak } from "./ak.js";
import { satt } from "./sprak.js";   // HX-3d3
import { hamtaStadning, Uppspelning } from "./akspela.js";

const IKON = '<svg class="ovi" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M7 10a5 5 0 0 1 10 0" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="14" r="2"/></svg>';
const NOGO = 0xff8a5c, FARG = 0xd4b0ff, KROPP = 0xe9e6f2, PIL = 0x5b3fa8;
const IGANG = ["cleaning", "returning", "paused"];
const RORLIG = ["cleaning", "returning"], LAS_MS = 8000, LAS_NARA_MS = 4000, GAMMAL_MS = 60e3, TYST_MS = 25e3;   // NARA: panelen är öppen eller roboten följs
const BILD_MS = 50, BILD_FOLJ_MS = 33;   // extra bildrutor medan roboten glider (20 resp. 30 per sekund)
const SENSORNAMN = { current_room: ["current_room", "nuvarande_rum"], cleaned_area: ["cleaned_area", "stadad_area"], cleaning_time: ["cleaning_time", "stadtid"], battery: ["battery_level", "batteri", "battery"], cleaning_history: ["cleaning_history"] };
const G = 0.04;   // innegolvets ovansida (golvplattorna är 4 cm)
const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const median = (a) => { const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
const m2Text = (v) => String(Math.round(v * 10) / 10).replace(".", ",") + " m²";
const tal = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
export const rumLista = (r) => { if (!r) return []; if (typeof r === "string") { try { r = JSON.parse(r.replace(/'/g, '"').replace(/\bNone\b/g, "null").replace(/\bTrue\b/g, "true").replace(/\bFalse\b/g, "false")); } catch (e) { return []; } } return Object.values(r).filter((x) => x && Number.isFinite(x.x0)); };
// läget i robotens karta: {x, y, a} eller samma sak som text, "(83, 193, a = 271)" (Dreames egen textform)
export function tolkaPos(v) {
  if (typeof v === "string") { const n = (v.match(/-?\d+(?:\.\d+)?/g) || []).map(Number); v = n.length >= 2 ? { x: n[0], y: n[1], a: n[2] } : null; }
  if (!v || v.x == null || v.y == null) return null;
  const x = Number(v.x), y = Number(v.y), a = v.a == null ? NaN : Number(v.a);
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y, a: Number.isFinite(a) ? a : null } : null;
}
let kartaP = null;
const robotKarta = () => (kartaP ||= fetch(new URL("./robotkarta.json" + new URL(import.meta.url).search, import.meta.url)).then((r) => (r.ok ? r.json() : {})).catch(() => { kartaP = null; return {}; }));
const iRuta = (b, p, m) => p[0] >= b[0] - m && p[0] <= b[2] + m && p[1] >= b[1] - m && p[1] <= b[3] + m;
export const rumNamn = (r) => r.custom_name || r.name || "";
const MAN = ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
const dag = (d) => { const i = new Date(), ig = new Date(i - 864e5); return d.toDateString() === i.toDateString() ? "i dag" : d.toDateString() === ig.toDateString() ? "i går" : `${d.getDate()} ${MAN[d.getMonth()]}`; };

// Robotens karta → husets meter. Rummens namn matchas mot husets rum (ord på minst 4 bokstäver, första 5 tecknen),
// alla 8 vridningar/speglingar prövas och förskjutningen är medianen av kanterna. null = går inte att passa in.
export function husRumFor(namn, husRum) {
  const tok = norm(namn).split(/[^a-z]+/).filter((t) => t.length >= 3).map((t) => t.slice(0, 5));
  const m = tok.length ? husRum.filter((h) => tok.some((t) => norm(h.namn).split(/[^a-z]+/).some((w) => w.startsWith(t)))) : [];
  return m.length ? [Math.min(...m.map((h) => h.box[0])), Math.min(...m.map((h) => h.box[1])), Math.max(...m.map((h) => h.box[2])), Math.max(...m.map((h) => h.box[3]))] : null;
}
export function passaIn(rumD, husRum) {
  const par = [];
  for (const r of rumD) {
    const tok = norm(rumNamn(r)).split(/[^a-z]+/).filter((t) => t.length >= 4).map((t) => t.slice(0, 5));
    const m = tok.length ? husRum.filter((h) => tok.some((t) => norm(h.namn).includes(t))) : [];
    if (!m.length) continue;
    par.push({ d: [r.x0, r.y0, r.x1, r.y1].map((v) => v / 1000), h: [Math.min(...m.map((h) => h.box[0])), Math.min(...m.map((h) => h.box[1])), Math.max(...m.map((h) => h.box[2])), Math.max(...m.map((h) => h.box[3]))] });
  }
  if (par.length < 2) return null;
  let bast = null;
  for (const byt of [false, true]) for (const sx of [1, -1]) for (const sz of [1, -1]) {
    const ex = [], ez = [];
    for (const p of par) {
      const [X0, Y0, X1, Y1] = p.d, ux = byt ? [Y0, Y1] : [X0, X1], uz = byt ? [X0, X1] : [Y0, Y1];
      const mx = [sx * ux[0], sx * ux[1]].sort((a, b) => a - b), mz = [sz * uz[0], sz * uz[1]].sort((a, b) => a - b);
      ex.push(p.h[0] - mx[0], p.h[2] - mx[1]); ez.push(p.h[1] - mz[0], p.h[3] - mz[1]);
    }
    const cx = median(ex), cz = median(ez);
    const fel = (ex.reduce((s, e) => s + Math.abs(e - cx), 0) + ez.reduce((s, e) => s + Math.abs(e - cz), 0)) / (ex.length + ez.length);
    if (!bast || fel < bast.fel) bast = { byt, sx, sz, cx, cz, fel, n: par.length };
  }
  return bast.fel < 0.8 ? bast : null;
}
// fast dockmöbel i hus.json (mobel_saros_docka): tornet i lägsta x, rampen åt +x. I dockläge står roboten på rampen med baken mot tornet, fronten åt +x
// (robotens rapporterade läge ligger annars inne i tornet). -> { x, z, cx, cz } eller null
function dockMobel(d) {
  const o = d && (d.objekt || []).find((x) => x.n === "mobel_saros_docka"); if (!o) return null;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const { p = [] } of o.d || []) for (let i = 0; i + 2 < p.length; i += 3) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 2]); z1 = Math.max(z1, p[i + 2]); }
  if (!(x1 > x0)) return null;
  const cz = (z0 + z1) / 200;
  return { x: x1 / 100 - 0.18 + 0.175, z: cz, cx: (x0 + x1) / 200, cz };   // rampen är 0,18 m djup, roboten 0,175 i radie
}
const tillHus = (k, p) => { const X = p.x / 1000, Y = p.y / 1000; return [k.cx + k.sx * (k.byt ? Y : X), k.cz + k.sz * (k.byt ? X : Y)]; };
const riktning = (k, a) => { const r = (a * Math.PI) / 180, X = Math.cos(r), Y = Math.sin(r); return Math.atan2(k.sz * (k.byt ? X : Y), k.sx * (k.byt ? Y : X)); };   // vinkel i husets x/z

// utseende ur tillverkare/modell i HA (inte entitets-id): "roborock" (Saros 10, svart, ingen kupa) eller "dreame" (vit, laserkupa)
export function robotSort(h, id) {
  const e = h && h.entities && h.entities[id], d = e && h.devices && h.devices[e.device_id];
  const t = `${(d && d.manufacturer) || ""} ${(d && d.model) || ""}`.toLowerCase();
  return t.includes("roborock") ? "roborock" : t.includes("dreame") ? "dreame" : null;
}
const mat = (color, roughness = 0.6, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const lada = (b, h, d, m, x, y, z) => { const k = new THREE.Mesh(new THREE.BoxGeometry(b, h, d), m); k.position.set(x, y, z); k.castShadow = true; return k; };
function rundLada(b, h, d, r, m) {   // låda med rundade lodräta hörn (dockornas ovala hörn), botten på y = 0
  const s = new THREE.Shape(), x = b / 2 - r, z = d / 2 - r;
  s.moveTo(-x, -d / 2); s.lineTo(x, -d / 2); s.absarc(x, -z, r, -Math.PI / 2, 0); s.lineTo(b / 2, z); s.absarc(x, z, r, 0, Math.PI / 2);
  s.lineTo(-x, d / 2); s.absarc(-x, z, r, Math.PI / 2, Math.PI); s.lineTo(-b / 2, -z); s.absarc(-x, -z, r, Math.PI, Math.PI * 1.5);
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 6 }); g.rotateX(-Math.PI / 2);
  const k = new THREE.Mesh(g, m); k.castShadow = true; return k;
}
function kropp(sort, { pil: medPil = true, ungefar = false } = {}) {
  const g = new THREE.Group(), H = sort === "roborock" ? 0.08 : 0.10;
  const k = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, H, 32), sort === "dreame" ? mat(0xf2f2ef, 0.7) : sort === "roborock" ? mat(0x1b1c1f, 0.35, 0.2) : mat(KROPP, 0.5));
  k.position.y = G + H / 2 + 0.005; k.castShadow = true; g.add(k);
  if (sort !== "roborock") {   // laserkupan (Saros 10 har ingen)
    const ku = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.045, 0.03, 20), mat(sort === "dreame" ? 0xe4e4e0 : 0x30333c, 0.6));
    ku.position.set(-0.04, G + H + 0.02, 0); g.add(ku);
  }
  const s = new THREE.Shape(); s.moveTo(0.13, 0); s.lineTo(-0.05, 0.07); s.lineTo(-0.02, 0); s.lineTo(-0.05, -0.07); s.closePath();
  const pil = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: PIL, side: THREE.DoubleSide, toneMapped: false }));
  pil.rotation.x = -Math.PI / 2; pil.position.y = G + H + (sort === "roborock" ? 0.01 : 0.04);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.25, 32), new THREE.MeshBasicMaterial({ color: FARG, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = G + 0.015; ring.renderOrder = 21;
  pil.visible = medPil; g.add(pil, ring); g.userData.ring = ring;
  if (ungefar) g.traverse((m) => { if (m.material) { m.material.transparent = true; m.material.opacity = 0.45; m.castShadow = false; } });
  return g;
}
// dockan: framsidan (där roboten kör in) åt lokalt +z
function docka(sort) {
  const g = new THREE.Group();
  if (sort === "dreame") {          // matt vit 34 × 18 × 40, ovala hörn, skarv på halva höjden, handtag i ovansidan, svart springa nertill
    const vit = mat(0xf3f3f0, 0.85), k = rundLada(0.34, 0.40, 0.18, 0.06, vit); k.position.y = G; g.add(k);
    g.add(lada(0.345, 0.004, 0.185, mat(0xb9bab6, 0.8), 0, G + 0.20, 0));
    g.add(lada(0.12, 0.02, 0.03, vit, 0, G + 0.41, 0), lada(0.24, 0.025, 0.004, mat(0x111214, 0.5), 0, G + 0.04, 0.091));
  } else if (sort === "roborock") { // Saros 10: svart 38 × 48 × 47, spegelblank front med vågrät linje, två tanklock, räfflad ramp
    const sv = mat(0x17181b, 0.4), k = rundLada(0.38, 0.47, 0.30, 0.04, sv); k.position.set(0, G, -0.09); g.add(k);
    g.add(lada(0.36, 0.40, 0.004, mat(0x0b0b0d, 0.05, 0.6), 0, G + 0.25, 0.062), lada(0.36, 0.004, 0.006, mat(0x55585e, 0.4), 0, G + 0.30, 0.065));
    for (const x of [-0.09, 0.09]) g.add(lada(0.16, 0.012, 0.24, mat(0x26272b, 0.5), x, G + 0.476, -0.09));
    g.add(lada(0.36, 0.02, 0.18, sv, 0, G + 0.01, 0.15));
    for (let i = 0; i < 6; i++) g.add(lada(0.34, 0.006, 0.008, mat(0x2c2d31, 0.6), 0, G + 0.023, 0.08 + i * 0.026));
  } else {
    g.add(lada(0.32, 0.12, 0.14, mat(0x2a2d38, 0.6), 0, G + 0.06, 0));
  }
  return g;
}
function vagg(a, b) {
  const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(a[0], G + 0.04, a[1]), new THREE.Vector3(b[0], G + 0.04, b[1])]);
  const l = new THREE.Line(g, new THREE.LineDashedMaterial({ color: NOGO, dashSize: 0.12, gapSize: 0.08, toneMapped: false }));
  l.computeLineDistances(); l.renderOrder = 22; return l;
}
function rumRuta(x0, z0, x1, z1, farg = FARG) {
  const g = new THREE.Group(), w = x1 - x0, d = z1 - z0;
  const yta = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color: farg, transparent: true, opacity: 0.12, depthWrite: false, toneMapped: false }));
  yta.rotation.x = -Math.PI / 2; yta.position.set(x0 + w / 2, G + 0.01, z0 + d / 2); yta.renderOrder = 19;
  const kg = new THREE.BufferGeometry().setFromPoints([[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => new THREE.Vector3(x, G + 0.03, z)));
  const kant = new THREE.LineLoop(kg, new THREE.LineDashedMaterial({ color: farg, dashSize: 0.25, gapSize: 0.15, toneMapped: false }));
  kant.computeLineDistances(); kant.renderOrder = 21;
  g.add(yta, kant); return g;
}

export default {
  async start(ctx) {
    this.k = ctx.kort; this.rad = this.k._ovRad("robotar");
    this.inne = ovInne();
    this.statusEl = ovStatus();
    this.rad.append(this.inne, this.statusEl);
    this.oppen = false; this.robot = new Map(); this.spar = new Map(); this.sparVal = new Map(); this.insp = new Map(); this.vald = this.folj = null;
    this.rad.addEventListener("click", (e) => { const b = e.target.closest("button[data-act='flyg']"); if (!b) return; const id = b.dataset.id; if (id.startsWith("vacuum.") && !this.k._barnlage()) this.visa(id, true); this.flyg(id); });
    this.rad.addEventListener("toggle", (e) => { if (e.target.tagName === "DETAILS") this.oppen = e.target.open; }, true);
    this.grp = new THREE.Group(); this.grp.name = "robotar";
    if (this.k._scen) this.k._scen.add(this.grp);
    this.ak = new Ak(this); this.rkarta = {};
    robotKarta().then((d) => { this.rkarta = d || {}; if (!this.stoppad) this.uppdatera(); });
    this.uppdatera(this.k._hass);
    this.k._robotLager = this;
    this.timer = setInterval(() => this.tick(), 1000);
  },
  tick() {
    if (this.stoppad || !this.k || this.k._synlig === false) return;
    if (this.vald && !this.panelOppen()) this.stangd();   // en annan panel tog över
    this.lasLagen(); this.hamtaBilder(); this.ak.text();
    const e = this.vald && this.k._panel.querySelector(".robotalder"); satt(e, this.alder(this.vald));
  },
  // rutan för robotens rum i huset: den uppmätta listan i robotkarta.json, annars rummets namn
  husRuta(id, namn) {
    const R = (this.k._data && this.k._data.rum) || [], ids = ((this.rkarta[id] || {}).rum || {})[namn], m = ids ? R.filter((r) => ids.includes(r.id)) : [];
    return m.length ? [Math.min(...m.map((r) => r.box[0])), Math.min(...m.map((r) => r.box[1])), Math.max(...m.map((r) => r.box[2])), Math.max(...m.map((r) => r.box[3]))] : husRumFor(namn, R);
  },
  // Roborock: läget ur HA:s lägessensor (robotkarta.json "historik".lage, Roffe: var 5:e s). HA läser det en gång för alla skärmar;
  // egna anrop krockade med dem (map_failure, 10 s väntan) och roboten stod stilla i 3D (ägaren 2026-12-07).
  sensorLage(id) {
    const K = this.rkarta[id] || {}, s = K.kalib && K.historik && this.k._hass.states[K.historik.lage]; if (!s) return null;
    const x = parseFloat(s.state), y = parseFloat(s.attributes.y), t = Date.parse(s.last_updated);
    return Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(t) ? { x, y, t } : null;
  },
  lasSensor(id, o) {
    if (this.tid) return; const p = this.sensorLage(id), st = this.k._hass.states[id]; if (!p || !st || p.t === o.sensT) return;
    const forsta = o.sensT == null, nu = Date.now(); o.sensT = p.t;
    if (forsta && RORLIG.includes(st.state) && nu - p.t > GAMMAL_MS) return;   // gammalt läge: reserven i lasLagen frågar roboten
    o.lastSt = st.state; o.lastT = forsta ? Math.min(nu, p.t) : nu; o.antalFel = 0; this.nyttLage(id, o, p, o.lastT);
  },
  // Roborock utan lägessensor, eller när sensorn tystnat: läs läget (ändrar inget hos roboten). Pausar när kortet inte syns, i Tidsresan och en stund efter fel.
  lasLagen() {
    const h = this.k && this.k._hass; if (this.stoppad || !h || !h.callWS || this.k._synlig === false || this.k._tidT != null) return;
    const nu = Date.now();
    for (const [id, o] of this.robot) {
      const e = h.entities && h.entities[id], st = h.states[id];
      if (!e || e.platform !== "roborock" || !(this.rkarta[id] || {}).kalib || !st || ["unavailable", "unknown"].includes(st.state)) continue;
      if (o.laser || nu < (o.vanta || 0)) continue;
      if (this.sensorLage(id)) { if (!RORLIG.includes(st.state) || nu - Math.max(o.lastT || 0, Date.parse(st.last_changed) || 0) < TYST_MS) continue; }   // sensorn sköter det
      else if (o.lastSt === st.state && !(RORLIG.includes(st.state) && nu - o.lastT >= (id === this.vald || id === this.folj || (id === this.ak.id && !this.ak.insp) ? LAS_NARA_MS : LAS_MS) - 200)) continue;
      const tillst = st.state, start = nu; o.laser = true;
      h.callWS({ type: "call_service", domain: "roborock", service: "get_vacuum_current_position", target: { entity_id: id }, return_response: true })
        .then((r) => {
          const p = tolkaPos(r && r.response && r.response[id]); if (!p) throw new Error("inget läge");
          o.lastSt = tillst; o.lastT = start; o.antalFel = 0; this.nyttLage(id, o, p);
        })
        .catch(() => { o.antalFel = (o.antalFel || 0) + 1; o.vanta = Date.now() + Math.min(5e3 * 2 ** (o.antalFel - 1), 120e3); })   // rummet visas i stället
        .finally(() => { o.laser = false; if (!this.stoppad) this.uppdatera(); });
    }
  },
  // rimlighet: punkten ska ligga i huset, och i rummet roboten själv säger (sensorn släpar, så efter en träff krävs 5 missar i rad) – annars är kartan omgjord
  nyttLage(id, o, p, t = Date.now()) {
    const q = tillHus(this.rkarta[id].kalib, p), R = (this.k._data && this.k._data.rum) || [];
    const st = this.k._hass.states[id], s = this.sensor(id.split(".")[1], "current_room", this.k._hass), b = s && RORLIG.includes(st.state) && this.husRuta(id, s.state);
    if (b) { const i = iRuta(b, q, 0.7); o.miss = i ? 0 : (o.miss || 0) + 1; if (i) o.traff = true; }
    if (!R.some((r) => iRuta(r.box, q, 0.5)) || o.miss >= (o.traff ? 5 : 1)) { o.lage = null; o.felKarta = true; return; }
    o.felKarta = false;
    if (o.lage && Math.hypot(q[0] - o.lage[0], q[1] - o.lage[1]) > 0.1) o.lageVinkel = Math.atan2(q[1] - o.lage[1], q[0] - o.lage[0]);
    o.lage = q; o.lageT = t;
  },
  // robotarna ur hass: dammsugare (med kartkamera om den finns) och klippare
  hitta(h) {
    const S = (h && h.states) || {}, E = (h && h.entities) || {}, ut = [];
    for (const id of Object.keys(S).sort()) {
      const dom = id.split(".")[0]; if (dom !== "vacuum" && dom !== "lawn_mower") continue;
      if (E[id] && (E[id].hidden || E[id].entity_category)) continue;
      const o = id.split(".")[1], st = S[id];
      let karta = S[`camera.${o}_map`];
      if (!karta && E[id] && E[id].device_id) { const c = Object.values(E).find((e) => e.device_id === E[id].device_id && e.entity_id.startsWith("camera.") && S[e.entity_id] && S[e.entity_id].attributes.vacuum_position); karta = c && S[c.entity_id]; }
      ut.push({ id, dom, st, o, karta, namn: st.attributes.friendly_name || o });
    }
    return ut.sort((a, b) => (a.dom === "vacuum" ? 0 : 1) - (b.dom === "vacuum" ? 0 : 1));
  },
  // samma uppgift heter olika i olika integrationer (Dreame engelska, Roborock svenska)
  sensor(o, slut, h = this.h) {
    for (const n of SENSORNAMN[slut] || [slut]) { const s = h && h.states[`sensor.${o}_${n}`]; if (s && !["unknown", "unavailable", ""].includes(s.state)) return s; }
    return null;
  },
  uppdatera(h) {
    if (this.stoppad || !this.k) return;
    this.h = h || this.k._hass; if (!this.h) return;
    this.tid = this.k._tidT != null;
    const live = this.tid ? this.k._hass : this.h;   // positionen finns bara nu
    this.lista = this.hitta(this.h);
    const listaLive = this.tid ? this.hitta(live) : this.lista, ritat = [];
    for (const r of this.lista) {
      if (r.dom !== "vacuum") continue;
      const kartaNu = listaLive.find((x) => x.id === r.id), karta = kartaNu && kartaNu.karta;
      let o = this.robot.get(r.id);
      if (!o) { o = { kalibNyckel: null, kalib: null }; this.robot.set(r.id, o); }
      if (karta) {
        const rum = rumLista(karta.attributes.rooms), nyckel = rum.map((x) => [rumNamn(x), x.x0, x.y0, x.x1, x.y1].join()).join("|");
        if (nyckel !== o.kalibNyckel) { o.kalibNyckel = nyckel; o.rum = rum; o.kalib = passaIn(rum, (this.k._data && this.k._data.rum) || []); }
        const A = karta.attributes, ok = (x) => x && [x.x0, x.y0, x.x1, x.y1].every(Number.isFinite);
        o.hinder = [].concat((A.virtual_walls || []).filter(ok).map((x) => ({ ...x, vagg: true })), (A.no_go_areas || []).filter(ok), (A.no_mopping_areas || []).filter(ok));
        const vp = tolkaPos(A.vacuum_position), cp = tolkaPos(A.charger_position);
        o.pos = o.kalib && vp ? tillHus(o.kalib, vp) : null;
        o.vinkel = o.kalib && vp && vp.a != null ? riktning(o.kalib, vp.a) : null;
        o.docka = o.kalib && cp ? tillHus(o.kalib, cp) : null;
        o.dockVinkel = o.kalib && cp && cp.a != null ? riktning(o.kalib, cp.a) : null;
      } else { o.pos = o.docka = o.vinkel = null; o.kalib = null; o.rum = []; }
      if (!karta) this.lasSensor(r.id, o);
      const stLive = live.states[r.id], igang = stLive && IGANG.includes(stLive.state);
      if (!karta && o.lage && stLive && !["unavailable", "unknown"].includes(stLive.state) && !(RORLIG.includes(stLive.state) && Date.now() - o.lageT > GAMMAL_MS)) { o.pos = o.lage; o.vinkel = o.lageVinkel ?? null; }
      const dm = dockMobel(this.k._data), naraDm = (q) => !!(dm && q && Math.hypot(q[0] - dm.cx, q[1] - dm.cz) < 0.8);
      o.dockMobel = naraDm(o.docka);   // möbeln ritar dockan, den enkla dockan behövs inte
      if (stLive && stLive.state === "docked" && (naraDm(o.pos) || (!o.pos && o.dockMobel))) { o.pos = [dm.x, dm.z]; o.vinkel = 0; }   // på rampen, inte inne i tornet
      const ruta = !o.pos && this.rumNu(r.id) && this.husRuta(r.id, this.rumNu(r.id));
      o.ca = ruta ? [(ruta[0] + ruta[2]) / 2, (ruta[1] + ruta[3]) / 2] : null;   // bara rummet är känt
      o.posT = karta ? Date.parse(karta.last_updated || karta.state) : o.lageT;
      const p = !this.tid && (o.pos || o.ca);
      o.v = p ? nyttMal(o.v, p, o.pos ? o.vinkel : null, !!o.pos, this.k._utanRorelse(), performance.now()) : null;
      this.foljSpar(r, o, stLive, igang);
      ritat.push(r.id);
    }
    for (const id of [...this.robot.keys()]) if (!ritat.includes(id)) this.robot.delete(id);
    this.rita3d(); this.rita(); this.lasLagen(); this.hamtaBilder();
    if (this.vald) { if (this.panelOppen()) this.ritaPanel(); else this.stangd(); }
    if (this.ak && this.ak.id) { this.ak.text(); this.k._ritaNu(); }
  },
  // spåret: en omgång börjar när roboten går från vila till städar. Positionerna läggs till när HA skickar en ny.
  foljSpar(r, o, st, igang) {
    let s = this.spar.get(r.id);
    const start = igang && st.last_changed ? Date.parse(st.last_changed) : null;
    if (igang && (!s || !s.igang)) { s = { igang: true, start: s && s.igang ? s.start : start, pkt: [] }; this.spar.set(r.id, s); }
    if (!s) return;
    if (!igang && st && st.state !== "returning") s.igang = false;
    if (igang && o.pos) { const sist = s.pkt[s.pkt.length - 1]; if (!sist || Math.hypot(sist[0] - o.pos[0], sist[1] - o.pos[1]) > 0.05) { s.pkt.push([o.pos[0], o.pos[1], Date.now()]); if (s.pkt.length > 5000) s.pkt.splice(0, s.pkt.length - 5000); s.andrad = true; } }
  },
  // visas spåret? Som standard medan roboten är igång; knappen i panelen gäller tills kortet laddas om
  sparPa(id) { const st = this.h && this.h.states[id]; return this.sparVal.get(id) ?? !!(st && IGANG.includes(st.state)); },
  // Roborock: hela omgångens väg ur kartbilden. HA gör en ny bild ungefär var 30:e sekund under städning; hämtas bara när den är ny och spåret visas
  hamtaBilder() {
    const h = this.k && this.k._hass; if (this.stoppad || !h || this.k._synlig === false || this.k._tidT != null) return;
    for (const [id, o] of this.robot) {
      const K = (this.rkarta[id] || {}).bild, b = K && h.states[K.entitet], url = b && b.attributes.entity_picture;
      if (!url || ["unavailable", "unknown"].includes(b.state) || o.bildLaddar || b.state === o.bildSt || Date.now() < (o.bildVanta || 0) || !(this.sparPa(id) || (id === this.ak.id && !this.ak.insp))) continue;   // åkturen ritar stråket på golvet (fn/akgolv.js)
      const st = b.state; o.bildLaddar = true;
      lasBildSpar(h.hassUrl ? h.hassUrl(url) : url, K).then((B) => {
        if (this.stoppad) return;
        const t = Date.parse(st), s = this.spar.get(id);
        o.bildSt = st; o.bildT = t; o.bildNr = (o.bildNr || 0) + 1;
        o.bild = B.mask && bildStammer(B, s ? s.pkt.filter((p) => p[2] < t - 5000) : []) ? B : null;
      }).catch(() => { o.bildVanta = Date.now() + 60e3; })   // de insamlade punkterna visas i stället
        .finally(() => { o.bildLaddar = false; if (!this.stoppad) this.uppdatera(); });
    }
  },
  ritaSpar() {
    const k = this.k, P = [...this.robot].filter(([id]) => !this.tid && this.sparPa(id)).map(([id, o]) => {
      let pkt = ((this.spar.get(id) || {}).pkt || []); if (RORLIG.includes((this.h.states[id] || {}).state)) pkt = pkt.slice(0, -1);   // sista punkten är dit roboten glider just nu
      if (o.bild) pkt = pkt.filter((p) => p[2] > o.bildT - 10e3);
      return { id, o, pkt };
    });
    const sig = P.map((x) => [x.id, x.o.bild ? x.o.bildNr : 0, x.pkt.length, x.pkt.length ? x.pkt[x.pkt.length - 1][2] : 0].join()).join("|");
    if (sig === this.sigSpar && this.sparGrp) return;
    this.sigSpar = sig;
    if (this.sparGrp) frigor(this.sparGrp);
    this.sparGrp = new THREE.Group(); this.sparGrp.name = "robotspar"; k._scen.add(this.sparGrp);
    for (const x of P) { if (x.o.bild) this.sparGrp.add(bildMesh(x.o.bild, G + 0.02)); if (x.pkt.length > 1) this.sparGrp.add(band(x.pkt, G + 0.021)); }
    k._ritaNu();
  },
  sparText(id) {
    const o = this.robot.get(id) || {}, s = this.spar.get(id), st = this.h.states[id];
    if (o.bild) return `${st && IGANG.includes(st.state) ? "hela omgången" : "hela senaste omgången"}, karta från ${kl(new Date(o.bildT))}`;
    if (s && s.pkt.length > 1) return `från ${kl(new Date(s.pkt[0][2]))}, det som samlats medan kortet varit öppet`;
    return o.bildLaddar ? "hämtas …" : "inget spår samlat än";
  },
  // ---------- rörelse ----------
  // visat läge just nu: { x, z, vinkel (radianer i husets x/z, null = okänd), exakt, t (när läget lästes) } eller null
  lage(id) { const o = this.robot.get(id); if (!o || !o.v) return null; const q = lageVid(o.v, performance.now()); return { x: q.x, z: q.z, vinkel: q.vinkel, exakt: o.v.exakt, t: o.posT || null }; },
  placera(nu) {
    if (this.sparGrp) this.sparGrp.visible = !this.k._symbDolda && !(this.ak && this.ak.id);   // på golvnivå täcker spåret hela bilden
    const k = this.k; let ror = false;
    for (const [id, o] of this.robot) {
      const del = k._entMesh && k._entMesh.get(id), q = o.v && lageVid(o.v, nu);
      if (del) {   // Visa:-lagrets robotsymbol står där roboten står (samma plats överallt)
        if (!del.userData.robot0) del.userData.robot0 = [del.position.x, del.position.z];
        const p = q ? [q.x, q.z] : [...del.userData.robot0];
        if (this.ak && this.ak.id === id) p[0] = -999;   // åkturen: symbolen skulle sitta i kameran
        if (del.position.x !== p[0] || del.position.z !== p[1]) { del.position.x = p[0]; del.position.z = p[1]; ror = true; }
      }
      if (!q || !o.kropp) continue;
      const v = q.vinkel == null ? 0 : -q.vinkel;
      if (!q.klar || o.kropp.position.x !== q.x || o.kropp.position.z !== q.z || o.kropp.rotation.y !== v) ror = true;
      o.kropp.position.set(q.x, 0, q.z); o.kropp.rotation.y = v; o.skylt.position.set(q.x, 1.3, q.z);
      o.kropp.visible = !(this.ak && this.ak.id === id); if (!o.kropp.visible) o.skylt.visible = false;   // fn/ak.js visar en egen kåpa
      if (id === this.folj) this.foljKamera(q);
    }
    return ror;
  },
  // kameran följer med i sidled; man kan vrida och zooma under tiden. Flyttar man bort vyn slutar den följa.
  foljKamera(q) {
    const k = this.k, f = this.foljP; if (k._kam) return;
    if (k._gaPa) { this.slutaFolja(); return; }
    this.foljP = [q.x, q.z]; if (!f) { this.foljD = [k._controls.target.x - q.x, k._controls.target.z - q.z]; return; }
    const dx = q.x - f[0], dz = q.z - f[1];
    k._controls.target.x += dx; k._controls.target.z += dz; k._cam.position.x += dx; k._cam.position.z += dz;
    if (Math.hypot(k._controls.target.x - q.x - this.foljD[0], k._controls.target.z - q.z - this.foljD[1]) > 2) this.slutaFolja();
  },
  // ---------- åk med (fn/ak.js) ----------
  kanAka(id) { const o = this.robot.get(id), st = this.h && this.h.states[id]; return !this.tid && !this.k._pausad && !!(o && o.v && o.v.exakt && st && RORLIG.includes(st.state)); },
  akInfo(id) {
    const o = this.robot.get(id) || {}, st = this.h.states[id], b = st && (tal(st.attributes.battery) ?? tal((this.sensor(id.split(".")[1], "battery") || {}).state));
    const m2 = st && IGANG.includes(st.state) ? tal((this.sensor(id.split(".")[1], "cleaned_area") || {}).state) : null;
    return { st: st ? st.state : "unavailable", yta: m2 != null ? m2Text(m2) : "", ror: !!st && RORLIG.includes(st.state), beskr: st ? this.k._robotTillstand(st).beskr : "svarar inte", exakt: !!(o.v && o.v.exakt), t: o.posT || null, kl: o.posT ? kl(new Date(o.posT)) : "", bat: b == null ? null : Math.round(b) };
  },
  // ---------- senaste städningen (fn/akspela.js) ----------
  // letar i HA:s historik när panelen visas och igen när en städning har börjat eller slutat. HA skriver historiken med några sekunders fördröjning
  letaInspelning(id) {
    const K = (this.rkarta[id] || {}).historik, kalib = (this.rkarta[id] || {}).kalib, h = this.k._hass, st = h && h.states[id]; if (!K || !kalib || !st || !h.callWS || this.tid || ["unavailable", "unknown"].includes(st.state)) return;
    const nyckel = `${IGANG.includes(st.state)}|${(h.states[K.pagar] || {}).state}`; let i = this.insp.get(id); if (i && i.nyckel === nyckel) return;
    if (i) clearTimeout(i.timer); const nytt = i || Date.now() - Date.parse(st.last_changed) < 12e3; i = { nyckel, svar: i && i.svar }; this.insp.set(id, i);
    const klart = (svar) => { if (this.stoppad || this.insp.get(id) !== i) return; i.svar = svar; if (this.panelOppen() && !this.ak.id) this.ritaPanel(); };
    i.timer = setTimeout(() => hamtaStadning(this.k._hass, id, K, (this.k._data && this.k._data.rum) || [], (p) => tillHus(kalib, p)).then(klart, (e) => { console.warn("sg-hus-3d: städningens historik", e); klart({ st: "fel" }); }), nytt ? 12e3 : 0);
  },
  inspText(id) {
    if (!id.startsWith("vacuum.")) return ""; const K = (this.rkarta[id] || {}).historik, i = this.insp.get(id), s = i && i.svar;
    if (!K) return "Städningarna kan inte spelas upp efteråt: robotens väg sparas inte i HA.";
    if (!i) return ""; if (!s) return "Letar efter den senaste städningen …";
    if (s.st === "fel") return "Den senaste städningen gick inte att hämta från HA.";
    if (s.st === "karta") return `Städningen ${this.nar(s.senast)} går inte att spela upp: robotens karta stämmer inte längre med huset.`;
    if (s.st === "ingen") return `Det finns ingen städning att spela upp än. ${s.senast ? `Vägen sparades inte vid den senaste (${this.nar(s.senast)}). ` : ""}När nästa städning är klar går den att spela upp här.`;
    return this.k._pausad ? "Den senaste städningen spelas upp i 3D. Tryck på Visa 3D först." : "";
  },
  nar(t) { return `${dag(new Date(t))} ${kl(new Date(t))}`; },
  kanSpela(id) { const i = this.insp.get(id); return !this.tid && !this.k._pausad && !!(i && i.svar && i.svar.st === "ok"); },
  efterAk(id, tyst, insp) {   // vyn är återställd: visa den vanliga roboten igen, fokus tillbaka där man började
    const o = this.robot.get(id); if (o && o.kropp) o.kropp.visible = true;
    this.visning(); this.placera(performance.now()); if (tyst) return; if (!this.panelOppen()) { this.k._canvas.focus({ preventScroll: true }); return; }
    this.ritaPanel(); (this.k._panel.querySelector(`[data-key="robot-${insp ? "spela" : "ak"}"]`) || this.k._panel.querySelector(".x")).focus({ preventScroll: true });
  },
  slutaFolja() { if (!this.folj) return; this.folj = this.foljP = null; if (this.panelOppen()) this.ritaPanel(); },
  // ---------- tryck och panel ----------
  plocka(e) {
    const k = this.k; if (!k._cam || this.tid || k._entFlytt || k._lampFlytt || k._vaxtFlytt || k._zbFlytt || (k._natLager && k._natLager.flytt)) return null;
    const r = k._canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, v = new THREE.Vector3(); let bast = null, avst = Infinity;
    for (const [id, o] of this.robot) {
      if (!o.kropp || !o.skylt.visible) continue;
      for (const [m, h, bx, by] of [[o.kropp, 0.1, 0.25, 0.25], [o.skylt, 1.3, o.skylt.scale.x / 2, o.skylt.scale.y / 2]]) {
        v.set(m.position.x, h, m.position.z); const l = v.distanceTo(k._cam.position); v.project(k._cam); if (v.z > 1 || v.z < -1) continue;
        const pxm = r.height / (2 * Math.tan(k._cam.fov * Math.PI / 360) * l) * (k._cam.zoom || 1);
        const dx = Math.abs((v.x + 1) / 2 * r.width - x), dy = Math.abs((1 - v.y) / 2 * r.height - y);   // minst 48 × 48 px även utzoomat
        if (dx <= Math.max(24, bx * pxm) && dy <= Math.max(24, by * pxm) && dx + dy < avst) { avst = dx + dy; bast = id; }
      }
    }
    return bast;
  },
  // hur långt från bildens mitt (px, höger/upp) den yta ligger som panelen inte täcker
  friMitt() {
    const r = this.k._canvas.getBoundingClientRect(), ut = { dx: 0, dy: 0, h: r.height }; if (!this.panelOppen()) return ut;
    const p = this.k._panel.getBoundingClientRect();
    if (p.width > r.width * 0.6) { const t = p.top - r.top, topp = parseFloat(getComputedStyle(this.k._panel).getPropertyValue("--topph")) || 54; ut.dy = r.height / 2 - (t - topp > 50 ? (t + topp) / 2 : t - 30); }   // telefon: mellan knapparna upptill och panelen nertill
    else ut.dx = (p.right - r.left) / 2;
    return ut;
  },
  skyms(id) {   // står roboten bakom panelen?
    const q = this.lage(id), k = this.k; if (!q) return false;
    const r = k._canvas.getBoundingClientRect(), p = k._panel.getBoundingClientRect(), v = new THREE.Vector3(q.x, 0.1, q.z).project(k._cam), x = r.left + (v.x + 1) / 2 * r.width, y = r.top + (1 - v.y) / 2 * r.height;
    return x > p.left - 20 && x < p.right + 20 && y > p.top - 20 && y < p.bottom + 20;
  },
  panelOppen() { const p = this.k._panel; return !!this.vald && !p.hidden && !!p.querySelector(".ph[data-robot]"); },
  visa(id, flyger) {
    const k = this.k; if (k._barnlage()) return k._sparrMedd();
    if (k._natLager) k._natLager.stangd();
    k._vald = null; k._vaxtVald = null; k._zbVald = null; k._lampVald = null; k._entVald = null; k._natPanel = false; k._entValjer = null;
    k._markera("vald", null); k._golvFarg(); k._uppdateraChips();
    if (this.vald !== id) this.folj = this.foljP = null;
    this.vald = id; this.panelHtml = null; this.ritaPanel();
    k._panel.hidden = false; k._panel.querySelector(".x").focus({ preventScroll: true });
    if (!flyger && this.skyms(id)) this.flyg(id);
    this.lasLagen(); k._ritaNu();
  },
  alder(id) {
    const o = this.robot.get(id) || {}; if (this.tid) return "visas bara för nu"; if (!o.v) return o.felKarta ? "robotens karta stämmer inte längre med huset" : "inte känd just nu";
    if (!o.v.exakt) return "ungefärlig – bara rummet är känt";
    const s = Math.max(0, Math.round((Date.now() - o.posT) / 1000)); if (!Number.isFinite(s)) return "okänd tid";
    return s < 90 ? `läst för ${s} s sedan` : `läst ${kl(new Date(o.posT))}`;
  },
  ritaPanel() {
    const id = this.vald, r = this.lista.find((x) => x.id === id), k = this.k, P = k._panel; if (!r) { k._stangPanel(false); return; }
    this.letaInspelning(id); const insp = this.tid ? "" : this.inspText(id), iS = this.kanSpela(id) && this.insp.get(id).svar, borta = iS && Math.round(iS.saknas / 60e3);
    const st = this.h.states[id], t = k._robotTillstand(st), o = this.robot.get(id) || {}, rn = this.rumNu(id), dd = (a, b) => (b ? `<dt>${a}</dt><dd>${esc(b)}</dd>` : "");
    const bat = tal(st.attributes.battery) ?? tal((this.sensor(r.o, "battery") || {}).state), m2 = tal((this.sensor(r.o, "cleaned_area") || {}).state), min = tal((this.sensor(r.o, "cleaning_time") || {}).state);
    const rum = rn || (o.v && o.v.exakt ? k._starI(o.v.tx, o.v.tz, null) : ""), pa = this.sparPa(id), knapp = (n, txt, extra = "") => `<button type="button" class="alla" data-act="robot" data-n="${n}" data-key="robot-${n}"${extra}>${esc(txt)}</button>`;
    const html = `<div class="ph" data-robot="${esc(id)}"><h2>${esc(r.namn)}</h2><button type="button" class="x" data-act="stang" data-key="x" aria-label="Stäng">${ikon("x")}</button></div>
      <div class="vx"><dl>${dd("Läge", t.beskr)}${dd("Rum", rum)}${dd("Batteri", bat != null ? Math.round(bat) + " %" : "")}${IGANG.includes(st.state) ? dd("Omgången", [m2 != null ? m2Text(m2) : "", min != null ? Math.round(min) + " min" : ""].filter(Boolean).join(" på ")) : ""}<dt>Platsen</dt><dd class="robotalder">@@</dd>${pa && !this.tid ? dd("Städspåret", this.sparText(id)) : ""}${iS ? dd("Inspelning", `${this.nar(iS.fran)}–${kl(new Date(iS.till))}${borta ? `, läget saknas ${borta} min` : ""}`) : ""}</dl></div>
      ${t.detalj ? `<p class="varn">${esc(t.detalj)}</p>` : ""}
      ${this.tid || this.kanAka(id) ? "" : `<p>${esc(RORLIG.includes(st.state) && k._pausad ? "Åk med visas i 3D. Tryck på Visa 3D först." : RORLIG.includes(st.state) ? "Åk med går inte just nu: robotens exakta läge är inte känt." : `Åk med går att starta när ${r.namn} städar.`)}</p>`}${insp ? `<p>${esc(insp)}</p>` : ""}
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(8.5rem,100%),1fr));gap:0 8px">${this.tid ? "" : (this.kanAka(id) ? knapp("ak", "Åk med") : "") + (iS ? knapp("spela", iS.nyast ? "Spela upp senaste städningen" : "Spela upp senast sparade städning", ' style="grid-column:1/-1"') : insp && ((this.insp.get(id) || {}).svar || {}).st === "fel" ? knapp("leta", "Försök igen") : "") + (o.v ? knapp("folj", this.folj === id ? "Sluta följa" : "Följ") : "") + knapp("spar", pa ? "Dölj städspåret" : "Visa städspåret")}${k.profilTillater(id) ? knapp("info", "Mer information") : ""}</div>`;
    if (html === this.panelHtml) return;
    const akt = k.shadowRoot.activeElement, key = akt && P.contains(akt) ? akt.dataset.key : null;
    P.setAttribute("aria-label", r.namn); P.innerHTML = html.replace("@@", () => esc(this.alder(id))); this.panelHtml = html;
    if (key) (P.querySelector(`[data-key="${key}"]`) || P.querySelector(".x")).focus({ preventScroll: true });
  },
  panelKlick(b) {
    const id = this.vald, n = b.dataset.n; if (!id) return;
    if (n === "info") return this.k._moreInfo(id);
    if (n === "spar") { this.sparVal.set(id, !this.sparPa(id)); this.hamtaBilder(); this.ritaSpar(); }
    if (n === "ak") { const r = this.lista.find((x) => x.id === id); this.folj = this.foljP = null; if (this.kanAka(id)) this.ak.start(id, robotSort(this.h, id), r ? r.namn : "roboten"); return; }
    if (n === "spela") { const r = this.lista.find((x) => x.id === id), s = this.insp.get(id); this.folj = this.foljP = null; if (this.kanSpela(id)) this.ak.start(id, robotSort(this.h, id), r ? r.namn : "roboten", new Uppspelning(s.svar, dag(new Date(s.svar.fran)))); return; }
    if (n === "leta") this.insp.delete(id);
    if (n === "folj") { if (this.folj) this.folj = this.foljP = null; else { this.flyg(id); this.folj = id; this.foljP = null; } this.lasLagen(); }
    this.ritaPanel(); this.k._ritaNu();
  },
  stangd() { this.vald = this.folj = this.foljP = null; this.panelHtml = null; },
  rita3d() {
    const k = this.k; if (!k._scen || !this.grp) return;
    const sig = [...this.robot].map(([id, o]) => [id, !!o.v, !!o.v && o.v.exakt, !!o.v && o.v.ta != null, this.skyltRader(id, o).join("/"), o.docka, o.hinder && o.hinder.length, this.tid, this.rumNu(id)].join()).join("|");
    this.ritaSpar();
    if (sig === this.sig3d) { if (this.placera(performance.now())) k._ritaNu(); return; }
    this.sig3d = sig;
    frigor(this.grp); this.grp = new THREE.Group(); this.grp.name = "robotar"; k._scen.add(this.grp);
    for (const [id, o] of this.robot) {
      o.kropp = o.skylt = null;
      if (o.docka && !o.dockMobel) { const d = docka(robotSort(this.h, id)); d.position.set(o.docka[0], 0, o.docka[1]); if (o.dockVinkel != null) d.rotation.y = -o.dockVinkel + Math.PI / 2; d.name = "robotdocka_" + id; this.grp.add(d); }
      if (this.tid) continue;   // Tidsresan: positionen finns bara nu
      const rn = this.rumNu(id), r = rn && o.rum && o.kalib && o.rum.find((x) => norm(rumNamn(x)) === norm(rn));
      if (r) { const a = tillHus(o.kalib, { x: r.x0, y: r.y0 }), b = tillHus(o.kalib, { x: r.x1, y: r.y1 }); this.grp.add(rumRuta(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]))); }
      else if (rn) { const b = this.husRuta(id, rn); if (b) this.grp.add(rumRuta(...b)); }
      // virtuella väggar och no-go-zoner ur robotens karta (röda/orange streck på golvet)
      if (o.kalib && o.hinder) for (const h of o.hinder) {
        const a = tillHus(o.kalib, { x: h.x0, y: h.y0 }), b = tillHus(o.kalib, { x: h.x1, y: h.y1 });
        this.grp.add(h.vagg ? vagg(a, b) : rumRuta(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]), NOGO));
      }
      if (!o.v) continue;
      o.kropp = kropp(robotSort(this.h, id), { pil: o.v.exakt && o.v.ta != null, ungefar: !o.v.exakt }); o.kropp.name = "robot_" + id; this.grp.add(o.kropp);
      // skylten syns genom väggar: roboten är 10 cm hög och skyms annars nästan alltid
      o.skylt = textSkylt(this.skyltRader(id, o), { bredd: 600, hojd: 150, skala: 1.9, ram: "#d4b0ff", tat: true }); o.skylt.name = "robotskylt_" + id; this.grp.add(o.skylt);
    }
    this.visning(); this.placera(performance.now());
    k._ritaNu();
  },
  skyltRader(id, o) {
    const st = this.h.states[id], rn = this.rumNu(id), b = st ? this.k._robotTillstand(st).beskr : "";
    return [String((st && st.attributes.friendly_name) || id.split(".")[1]).slice(0, 20), !o.pos && rn ? "någonstans i " + rn : b + (rn ? (st.state === "cleaning" ? " " : " i ") + rn : "")];
  },
  // med taket på visas bara skyltar för robotar som är igång eller har fel
  visning() {
    if (!this.grp) return;
    for (const c of this.grp.children) if (c.name.startsWith("robotskylt_")) { const st = this.h.states[c.name.slice(11)]; c.visible = this.k._visning === 1 || !!st && IGANG.concat("error").includes(st.state); }
  },
  rumNu(id) {
    const st = this.h && this.h.states[id]; if (!st || !IGANG.concat("error").includes(st.state) || this.tid) return null;
    const s = this.sensor(id.split(".")[1], "current_room"); return s ? s.attributes.room_name || s.state : null;
  },
  text(r) {
    const st = this.h.states[r.id], t = this.k._robotTillstand(st), a = st ? st.attributes : {}, o = this.robot.get(r.id) || {};
    const bat = tal(a.battery) ?? tal((this.sensor(r.o, "battery") || {}).state);
    const delar = [t.beskr];
    const rn = this.rumNu(r.id);
    if (rn) delar[0] += (st.state === "error" ? " i " : " ") + rn;
    if (r.dom === "vacuum" && st && IGANG.includes(st.state)) {
      const yta = tal((this.sensor(r.o, "cleaned_area") || {}).state), min = tal((this.sensor(r.o, "cleaning_time") || {}).state);
      if (yta != null || min != null) delar.push(`${yta != null ? m2Text(yta) : ""}${yta != null && min != null ? " på " : ""}${min != null ? Math.round(min) + " min" : ""}`);
    }
    if (bat != null && !t.vila) delar.push(`batteri ${Math.round(bat)} %`);
    if (r.dom === "vacuum" && st && !IGANG.includes(st.state) && !this.tid) {
      const hs = this.sensor(r.o, "cleaning_history"), tt = hs && Date.parse(hs.state);
      if (Number.isFinite(tt)) {
        const d = new Date(tt), rad = Object.values(hs.attributes || {}).find((x) => x && typeof x === "object" && Math.abs(x.timestamp * 1000 - tt) < 120e3);
        delar.push(`senast städat ${dag(d)} ${kl(d)}${rad && rad.cleaned_area ? ` (${rad.cleaned_area})` : ""}`);
      }
    }
    if (t.detalj) delar.push(t.detalj);
    let plats = "";
    if (r.dom === "lawn_mower") plats = "position ges inte av klipparen – visas vid laddstationen";
    else if (this.tid) plats = st && st.state === "docked" ? "" : "positionen visas bara nu";
    else if (!r.karta && o.pos) { const i = this.k._starI(o.pos[0], o.pos[1], null); if (i && !rn) plats = "står i " + i; }
    else if (!r.karta) plats = o.ca ? "ungefärlig plats – bara rummet är känt" : o.felKarta ? "robotens karta stämmer inte längre med huset" : "platsen är inte känd just nu";
    else if (!o.kalib) plats = "kartan kunde inte passas in mot huset";
    else if (o.pos) { const i = this.k._starI(o.pos[0], o.pos[1], null); if (i && !rn) plats = "står i " + i; }
    const ensam = this.lista.filter((x) => x.dom === r.dom).length === 1, kortNamn = ensam ? (r.dom === "vacuum" ? "Dammsugaren" : "Klipparen") : r.namn;
    return { kort: `${kortNamn} ${delar[0]}`, lang: delar.concat(plats ? [plats] : []).join(" · "), fel: t.fel && !t.vila, aktiv: t.aktiv };
  },
  rita() {
    if (!this.lista) return;
    if (!this.lista.length) { this.inne.innerHTML = IKON + `<span class="ovt">${this.k.dataset.design === "2" ? "<b>Inga robotar i Home Assistant</b>" : "Robotar <b>inga i HA</b>"}</span>`; this.html = null; return; }
    const tx = this.lista.map((r) => ({ r, ...this.text(r) }));
    const fel = tx.filter((x) => x.fel), aktiva = tx.filter((x) => x.aktiv), viktiga = fel.length ? fel : aktiva;   // lugnt läge: en kort rad
    const d2 = this.k.dataset.design === "2", sam = (viktiga.length ? viktiga.map((x) => x.kort).join(" · ") : d2 ? (tx.length > 1 ? "Robotarna vilar" : "Roboten vilar") : "alla vilar") + (this.tid ? " (då)" : "");   // N13-7 (I39): mening först
    const rader = tx.map((x) => `<li><button type="button" class="ovpost" data-act="flyg" data-id="${esc(x.r.id)}">${esc(x.r.namn)}<span class="kat">${esc(x.lang)}</span></button></li>`).join("");
    const html = IKON + `<span class="ovt">${d2 ? "" : "Robotar "}<b>${esc(sam)}</b></span>` +
      `<details class="ovlista"${this.oppen ? " open" : ""}><summary>Robotarna (${tx.length})</summary><ul>${rader}</ul>` +
      `<p class="ovs">Tryck på en robot, här eller i 3D, för att se mer och följa den. Dammsugaren visas där den är, med en pil åt hållet den kör. En genomskinlig robot betyder att bara rummet är känt, inte platsen i rummet. När den städar får rummet en streckad kant och vägen ritas på golvet. Orange streck är robotens virtuella väggar och no-go-zoner. Platsen är inpassad mot husets rum och kan slå fel med några decimeter.</p></details>`;
    this.rad.classList.toggle("varn", fel.length > 0);
    if (html === this.html) return;
    const akt = this.k.shadowRoot.activeElement, fokus = akt && this.inne.contains(akt) ? akt.dataset.id : null;
    this.inne.innerHTML = html; this.html = html;
    if (fokus) { const b = this.inne.querySelector(`button[data-id="${CSS.escape(fokus)}"]`); if (b) b.focus(); }
  },
  flyg(id) {
    const o = this.robot.get(id), k = this.k;
    let p = o && !this.tid && (this.lage(id) ? [this.lage(id).x, this.lage(id).z] : o.docka);
    if (!p && o && o.docka) p = o.docka;
    if (!p && id.startsWith("lawn_mower.")) { const m = (k._meshPerNamn && k._meshPerNamn.navimow_station || [])[0]; if (m) { const b = new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3()); p = [b.x, b.z]; } }
    if (!p && o && !this.tid) p = o.ca;
    if (!p) { const del = k._entMesh && k._entMesh.get(id); if (del) p = [del.position.x, del.position.z]; }
    if (!p) { this.statusEl.textContent = "Robotens plats är inte känd."; return; }
    this.statusEl.textContent = "";
    if (!id.startsWith("vacuum.")) { k._flygTill(p[0], p[1], 6); return; }
    // dammsugare: lyft taket och titta brant uppifrån, annars skymmer väggen närmast
    if (k._visning !== 1) k.visa("inomhus");
    const mal = new THREE.Vector3(p[0], 0.4, p[1]), d = k._cam.position.clone().sub(k._controls.target).setY(0), L = 6;
    if (d.lengthSq() < 0.01) d.set(0, 0, 1);
    d.normalize(); const upp = d.clone().setY(2.6).normalize(), f = this.friMitt(), pxm = f.h / (2 * Math.tan(k._cam.fov * Math.PI / 360) * L);
    mal.addScaledVector(d, f.dy / pxm / upp.y).addScaledVector(new THREE.Vector3(d.z, 0, -d.x), -f.dx / pxm);   // roboten mitt i ytan som panelen lämnar fri
    k._flyg(mal, mal.clone().addScaledVector(upp, L));
  },
  // varje ritad bildruta: flytta roboten och be om nästa bara medan den glider (dolt kort ritar inte, då stannar kedjan)
  tidpunkt(nu) {
    if (this.stoppad || !this.h) return;
    if (this.ak.id) { this.ak.steg(nu); if (this.placera(nu)) this.k._ritaNu(); return; }   // åkturen begär sina egna bilder
    if (!this.placera(nu) || this.bildTimer) return;
    this.bildTimer = setTimeout(() => { this.bildTimer = 0; if (!this.stoppad) this.k._ritaNu(); }, this.folj ? BILD_FOLJ_MS : BILD_MS);
  },
  stopp() {
    this.stoppad = true; clearInterval(this.timer); clearTimeout(this.bildTimer); if (!this.k) return;
    for (const i of this.insp.values()) clearTimeout(i.timer);
    if (this.ak) this.ak.slut(true);
    if (this.panelOppen()) this.k._stangPanel(false);
    if (this.k._robotLager === this) this.k._robotLager = null;
    if (this.sparGrp) { frigor(this.sparGrp); this.sparGrp = null; }
    for (const [id] of this.robot) { const del = this.k._entMesh && this.k._entMesh.get(id); if (del && del.userData.robot0) { del.position.x = del.userData.robot0[0]; del.position.z = del.userData.robot0[1]; delete del.userData.robot0; } }
    if (this.grp) { frigor(this.grp); this.grp = null; }
    this.rad.classList.remove("varn"); this.k._ovTaBort("robotar"); this.k._ritaNu();
  },
};
export { kropp as _kropp, docka as _docka };   // för testsidan
