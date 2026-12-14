// LM-2: utelampornas kroppar, så att de syns även släckta: spotar, marklampor, strålkastare, decklights och LED-lister. Slingorna: slingkropp.js (LM-1).
// Formen kommer ur lampans modellnummer i HA (lampmodeller.js, fältet kropp, där också källan till måtten står) eller ur husmodellen (hus.json
// utelampor[].kropp, när ett foto visar formen). Okänd form ritas inte alls. Skenet och ljuspölen ritar kortet som förut.
import * as THREE from "../three.module.min.js";
import { byggSlinga, iRegistret, kroppForm, modellAv } from "./slingkropp.js";
import { uteNamn } from "./lampvarianter.js";

const svarv = (P, n = 18) => new THREE.LatheGeometry(P.map(([r, y]) => new THREE.Vector2(r, y)), n);
const lada = (b, h, d, x, y, z) => new THREE.BoxGeometry(b, h, d).translate(x, y, z);
const platta = (b, h, r, d) => {   // rundad rektangel i xy, tjock d bakåt från z = 0
  const x = b / 2, y = h / 2, s = new THREE.Shape();
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, -d);
};
// delar: [material, geometri, lutar?]. y = 0 är marken (marklampor: ytan 2 cm under ljuspunkten), +z är dit lampan riktas. fast = höjden huvudet vrids kring, lut = vinkeln framåt/bakåt
export const FORM = {
  mark: () => ({ delar: [["svart", svarv([[0.02, -0.02], [0.0245, 0], [0.0245, 0.02], [0.022, 0.022]])], ["ljus", svarv([[0.022, 0.02], [0.022, 0.044], [0.02, 0.046], [0, 0.046]])]] }),
  marklag: () => ({ delar: [["svart", svarv([[0.0225, -0.01], [0.0225, 0.014], [0.019, 0.018]])], ["svart", lada(0.085, 0.012, 0.018, 0, 0.004, 0)], ["ljus", svarv([[0.019, 0.016], [0.016, 0.021], [0, 0.022]])]] }),
  spot: () => ({ fast: 0.062, lut: 0.42, delar: [
    ["svart", svarv([[0, -0.042], [0.029, -0.042], [0.0325, -0.036], [0.0335, 0.05]]), 1], ["stal", svarv([[0.0338, 0.047], [0.0338, 0.0505]]), 1], ["svart", svarv([[0.0335, 0.05], [0.0335, 0.06], [0.029, 0.06], [0.029, 0.054]]), 1],
    ["ljus", svarv([[0.029, 0.055], [0, 0.057]]), 1], ["svart", lada(0.004, 0.072, 0.02, -0.037, 0.036, 0)], ["svart", lada(0.004, 0.072, 0.02, 0.037, 0.036, 0)], ["svart", lada(0.078, 0.004, 0.02, 0, 0.002, 0)]] }),
  stralkastare: () => ({ fast: 0.125, lut: -0.7, delar: [
    ["svart", platta(0.158, 0.198, 0.018, 0.046).translate(0, 0, 0.023), 1], ["ljus", platta(0.132, 0.118, 0.006, 0.002).translate(0, 0.024, 0.0252), 1],
    ["svart", lada(0.004, 0.13, 0.02, -0.084, 0.064, 0)], ["svart", lada(0.004, 0.13, 0.02, 0.084, 0.064, 0)], ["svart", lada(0.172, 0.004, 0.02, 0, 0.002, 0)]] }),
  markcyl: () => ({ delar: [["svart", svarv([[0.03, -0.02], [0.03, 0.06], [0.027, 0.062]])], ["ljus", svarv([[0.027, 0.06], [0.027, 0.17]])], ["svart", svarv([[0.03, 0.168], [0.03, 0.18], [0, 0.182]])]] }),   // LM-5e: låg pollare
  uteproj: () => ({ fast: 0.12, lut: 0.5, delar: [["svart", svarv([[0, -0.07], [0.05, -0.068], [0.062, -0.05], [0.062, 0.06], [0.052, 0.07]]).translate(0, 0, 0), 1], ["ljus", svarv([[0.052, 0.066], [0.03, 0.076], [0, 0.08]]), 1],
    ["svart", lada(0.005, 0.13, 0.025, -0.067, 0.065, 0)], ["svart", lada(0.005, 0.13, 0.025, 0.067, 0.065, 0)], ["svart", lada(0.139, 0.005, 0.06, 0, 0.0025, 0)]] }),
  dack: () => ({ delar: [["svart", svarv([[0.0245, 0], [0.0245, 0.006], [0.016, 0.008]]).rotateX(Math.PI / 2)], ["ljus", svarv([[0.016, 0.007], [0, 0.009]]).rotateX(Math.PI / 2)]] }),   // framsidan mot +z
};
function ihop(G) {   // delar med samma material blir ett ritanrop
  const D = G.map((g) => (g.index ? g.toNonIndexed() : g)), ut = new THREE.BufferGeometry();
  for (const n of ["position", "normal"]) { const a = new Float32Array(D.reduce((s, g) => s + g.attributes[n].array.length, 0)); let o = 0; for (const g of D) { a.set(g.attributes[n].array, o); o += g.attributes[n].array.length; } ut.setAttribute(n, new THREE.BufferAttribute(a, 3)); }
  return ut;
}
const geo = {}, hamta = (n) => (geo[n] ||= (() => {
  const F = FORM[n](), K = new Map(); for (const [m, g, l] of F.delar) { const k = m + (l || 0); if (!K.has(k)) K.set(k, [m, [], l]); K.get(k)[1].push(g); }
  return { ...F, delar: [...K.values()].map(([m, G, l]) => [m, ihop(G), l]) };
})());
const FARG = { svart: { color: 0x1b1c1e, roughness: 0.6 }, stal: { color: 0xb9bcc0, roughness: 0.35 }, ljus: { color: 0xe9e8e3, roughness: 0.35, emissive: 0x000000 } };
const ejTraff = () => {};   // trycket på lampan sköts punkt för punkt av kortet
const UPP = new THREE.Vector3(0, 1, 0), HOGER = new THREE.Vector3(1, 0, 0), ETT = new THREE.Vector3(1, 1, 1);

// "slinga", namnet på en form, "list" eller null (formen är inte känd)
function formFor(kort, u) {
  if (!u.pts.isPoints) return null;
  if (u.form0) return u.form0;
  const m = modellAv(kort, u.ent[0]);
  const n = uteNamn(m.fam, m.kropp);
  if (FORM[n] || n === "list") return n;
  if (/list$/.test(u.stil) || m.fam === "list") return "list";
  return !u.enskilda && kroppForm(kort, u) ? "slinga" : null;
}

// decklights sitter i altankantens bräda och lyser ut från däcket; mitt på ett däck lyser de uppåt (null)
function utat(kort, [x, , z]) {
  const B = ((kort._data && kort._data.uteplatser) || []).filter((b) => /^altan/.test(b.id)).map((b) => b.box), i = (a, b) => B.some((q) => a > q[0] && a < q[2] && b > q[1] && b < q[3]);
  return [[-1, 0], [0, -1], [1, 0], [0, 1]].find(([a, b]) => !i(x + a * 0.15, z + b * 0.15) && i(x - a * 0.15, z - b * 0.15)) || null;
}

function grupp(kort, u, namn, mat) {
  const g = new THREE.Group(); g.name = "utekropp_" + namn;
  Object.defineProperty(g, "position", { configurable: true, enumerable: true, value: u.pts.position });   // följer med när lampan eller trädet flyttas
  kort._allaMat.push(...mat); kort._scen.add(g);
  return g;
}
const nytt = (g, geometri, m, n) => { const x = new THREE.InstancedMesh(geometri, m, n); x.frustumCulled = false; x.raycast = ejTraff; g.add(x); return x; };

function byggLampor(kort, u, namn) {
  const F = hamta(namn), n = u.p.length, dack = namn === "dack", puck = namn.startsWith("mark"), mark = (kort._data && kort._data.mark && kort._data.mark.niva) || 0;
  const M = {}; for (const [k] of F.delar) M[k] ||= new THREE.MeshStandardMaterial(FARG[k]);
  const g = grupp(kort, u, namn, Object.values(M)), X = F.delar.map(([k, ge, lutar]) => ({ x: nytt(g, ge, M[k], n), lutar }));
  const m4 = new THREE.Matrix4(), l4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3();
  const stall = (i, x, z) => {
    const p = u.p[i]; let lut = 0;
    if (dack) { const r = utat(kort, p); if (r) { q.setFromAxisAngle(UPP, Math.atan2(r[0], r[1])); x -= r[0] * 0.018; z -= r[1] * 0.018; } else q.setFromAxisAngle(HOGER, -Math.PI / 2); }
    else {   // mot trädet lampan hör till; utan känt träd rakt upp (spotar) eller rakt fram (strålkastare)
      q.setFromAxisAngle(UPP, u.d0 ? Math.atan2(u.d0[0] - p[0], u.d0[1] - p[2]) : 0); lut = u.d0 || namn !== "spot" ? F.lut || 0 : 0;
    }
    m4.compose(v.set(x, dack ? p[1] : puck ? p[1] - 0.02 : mark, z), q, ETT);
    if (F.fast) l4.makeRotationX(lut).setPosition(0, F.fast, 0).premultiply(m4);
    for (const d of X) { d.x.setMatrixAt(i, d.lutar ? l4 : m4); d.x.instanceMatrix.needsUpdate = true; }
  };
  const a = u.pts.geometry.attributes.position; for (let i = 0; i < n; i++) stall(i, a.getX(i), a.getZ(i));
  return { g, M, stall };
}

// listen följer ljuspunkterna; delsträckor som nästan möts i ett hörn binds ihop
function byggList(kort, u) {
  const P = u.p.map((p) => new THREE.Vector3(...p)), L = [], andar = []; let start = 0;
  if (P.length < 2) return null;
  const steg = []; for (let i = 1; i < P.length; i++) steg.push(P[i].distanceTo(P[i - 1]));
  const max = Math.max(0.3, 2.5 * [...steg].sort((x, y) => x - y)[steg.length >> 1]);
  for (let i = 1; i <= P.length; i++) { if (i < P.length && steg[i - 1] <= max) { if (steg[i - 1] > 0.001) L.push([P[i - 1], P[i]]); continue; } andar.push([start, P[start]], [start, P[i - 1]]); start = i; }
  for (let i = 0; i < andar.length; i++) for (let j = i + 1; j < andar.length; j++) { const [a, p] = andar[i], [b, r] = andar[j], d = p.distanceTo(r); if (a !== b && d > 0.001 && d < 0.25) L.push([p, r]); }
  if (!L.length) return null;
  const M = { ljus: new THREE.MeshStandardMaterial(FARG.ljus) }, g = grupp(kort, u, "list", [M.ljus]);
  const x = nytt(g, geo.ror ||= new THREE.CylinderGeometry(0.006, 0.006, 1, 6, 1, true), M.ljus, L.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3();
  L.forEach(([a, b], i) => { v.subVectors(b, a); const l = v.length(); q.setFromUnitVectors(UPP, v.divideScalar(l)); m4.compose(a.clone().lerp(b, 0.5), q, new THREE.Vector3(1, l, 1)); x.setMatrixAt(i, m4); });
  return { g, M };
}

function byggForm(kort, u, namn) {
  if (!namn) return null;
  if (namn === "slinga") return byggSlinga(kort, u);
  const K = namn === "list" ? byggList(kort, u) : FORM[namn] ? byggLampor(kort, u, namn) : null; if (!K) return null;
  const { g, M, stall } = K, mat = Object.values(M);
  return {
    grupp: g, flytta: stall,
    satt(hex, br) { g.visible = !kort._arDold("lamp", u.ent[0]); M.ljus.emissive.setHex(br ? hex : 0); M.ljus.emissiveIntensity = br ? 0.35 + 0.9 * br : 0; },
    bort() {
      kort._scen.remove(g); const b = new Set(mat); kort._allaMat = kort._allaMat.filter((m) => !b.has(m));
      for (const x of g.children) x.dispose();   // formerna delas mellan lamporna
      for (const m of mat) m.dispose();
    },
  };
}

// kortet: satt(färg, styrka) vid varje ändring, flytta(i, x, z) för en spot som placeras för sig, bort() när lampan ritas om
export function byggKropp(kort, u) {
  const kand = () => iRegistret(kort, u.ent[0]);
  let vet = kand(), namn = formFor(kort, u), K = byggForm(kort, u, namn);
  return {
    get grupp() { return K && K.grupp; },
    satt(hex, br) {
      if (!vet && kand()) { vet = true; const ny = formFor(kort, u); if (ny !== namn) { if (K) K.bort(); namn = ny; K = byggForm(kort, u, ny); } }   // modellnumret kan komma först efter att scenen byggts
      if (K) K.satt(hex, br);
    },
    flytta(i, x, z) { if (K && K.flytta) K.flytta(i, x, z); },
    bort() { if (K) K.bort(); K = null; },
  };
}
