// LM-2: utelampornas kroppar, så att de syns även släckta: spotar, marklampor, strålkastare, decklights och LED-lister. Slingorna: slingkropp.js (LM-1).
// Formen kommer ur lampans modellnummer i HA (lampmodeller.js, fältet kropp, där också källan till måtten står) eller ur husmodellen (hus.json
// utelampor[].kropp, när ett foto visar formen). Okänd form ritas inte alls. Skenet och ljuspölen ritar kortet som förut.
import * as THREE from "../three.module.min.js";
import { buildLightString, iRegistry, bodyForm, modelRefOf } from "./slingkropp.js";
import { outdoorName } from "./lampvarianter.js";

const lathe = (P, n = 18) => new THREE.LatheGeometry(P.map(([r, y]) => new THREE.Vector2(r, y)), n);
const drawer = (b, h, d, x, y, z) => new THREE.BoxGeometry(b, h, d).translate(x, y, z);
const tile = (b, h, r, d) => {   // rundad rektangel i xy, tjock d bakåt från z = 0
  const x = b / 2, y = h / 2, s = new THREE.Shape();
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, -d);
};
// delar: [material, geometri, lutar?]. y = 0 är marken (marklampor: ytan 2 cm under ljuspunkten), +z är dit lampan riktas. fast = höjden huvudet vrids kring, lut = vinkeln framåt/bakåt
export const FORM = {
  mark: () => ({ parts: [["black", lathe([[0.02, -0.02], [0.0245, 0], [0.0245, 0.02], [0.022, 0.022]])], ["light", lathe([[0.022, 0.02], [0.022, 0.044], [0.02, 0.046], [0, 0.046]])]] }),
  groundLayer: () => ({ parts: [["black", lathe([[0.0225, -0.01], [0.0225, 0.014], [0.019, 0.018]])], ["black", drawer(0.085, 0.012, 0.018, 0, 0.004, 0)], ["light", lathe([[0.019, 0.016], [0.016, 0.021], [0, 0.022]])]] }),
  spot: () => ({ fixed: 0.062, tilt: 0.42, parts: [
    ["black", lathe([[0, -0.042], [0.029, -0.042], [0.0325, -0.036], [0.0335, 0.05]]), 1], ["steel", lathe([[0.0338, 0.047], [0.0338, 0.0505]]), 1], ["black", lathe([[0.0335, 0.05], [0.0335, 0.06], [0.029, 0.06], [0.029, 0.054]]), 1],
    ["light", lathe([[0.029, 0.055], [0, 0.057]]), 1], ["black", drawer(0.004, 0.072, 0.02, -0.037, 0.036, 0)], ["black", drawer(0.004, 0.072, 0.02, 0.037, 0.036, 0)], ["black", drawer(0.078, 0.004, 0.02, 0, 0.002, 0)]] }),
  spotlight: () => ({ fixed: 0.125, tilt: -0.7, parts: [
    ["black", tile(0.158, 0.198, 0.018, 0.046).translate(0, 0, 0.023), 1], ["light", tile(0.132, 0.118, 0.006, 0.002).translate(0, 0.024, 0.0252), 1],
    ["black", drawer(0.004, 0.13, 0.02, -0.084, 0.064, 0)], ["black", drawer(0.004, 0.13, 0.02, 0.084, 0.064, 0)], ["black", drawer(0.172, 0.004, 0.02, 0, 0.002, 0)]] }),
  groundCyl: () => ({ parts: [["black", lathe([[0.03, -0.02], [0.03, 0.06], [0.027, 0.062]])], ["light", lathe([[0.027, 0.06], [0.027, 0.17]])], ["black", lathe([[0.03, 0.168], [0.03, 0.18], [0, 0.182]])]] }),   // LM-5e: låg pollare
  outdoorProj: () => ({ fixed: 0.12, tilt: 0.5, parts: [["black", lathe([[0, -0.07], [0.05, -0.068], [0.062, -0.05], [0.062, 0.06], [0.052, 0.07]]).translate(0, 0, 0), 1], ["light", lathe([[0.052, 0.066], [0.03, 0.076], [0, 0.08]]), 1],
    ["black", drawer(0.005, 0.13, 0.025, -0.067, 0.065, 0)], ["black", drawer(0.005, 0.13, 0.025, 0.067, 0.065, 0)], ["black", drawer(0.139, 0.005, 0.06, 0, 0.0025, 0)]] }),
  deck: () => ({ parts: [["black", lathe([[0.0245, 0], [0.0245, 0.006], [0.016, 0.008]]).rotateX(Math.PI / 2)], ["light", lathe([[0.016, 0.007], [0, 0.009]]).rotateX(Math.PI / 2)]] }),   // framsidan mot +z
};
function together(G) {   // delar med samma material blir ett ritanrop
  const D = G.map((g) => (g.index ? g.toNonIndexed() : g)), out = new THREE.BufferGeometry();
  for (const n of ["position", "normal"]) { const a = new Float32Array(D.reduce((s, g) => s + g.attributes[n].array.length, 0)); let o = 0; for (const g of D) { a.set(g.attributes[n].array, o); o += g.attributes[n].array.length; } out.setAttribute(n, new THREE.BufferAttribute(a, 3)); }
  return out;
}
const geo = {}, retrieve = (n) => (geo[n] ||= (() => {
  const F = FORM[n](), K = new Map(); for (const [m, g, l] of F.parts) { const k = m + (l || 0); if (!K.has(k)) K.set(k, [m, [], l]); K.get(k)[1].push(g); }
  return { ...F, parts: [...K.values()].map(([m, G, l]) => [m, together(G), l]) };
})());
const COLOR = { black: { color: 0x1b1c1e, roughness: 0.6 }, steel: { color: 0xb9bcc0, roughness: 0.35 }, light: { color: 0xe9e8e3, roughness: 0.35, emissive: 0x000000 } };
const notHit = () => {};   // trycket på lampan sköts punkt för punkt av kortet
const UP = new THREE.Vector3(0, 1, 0), RIGHT = new THREE.Vector3(1, 0, 0), ONE = new THREE.Vector3(1, 1, 1);

// "slinga", namnet på en form, "list" eller null (formen är inte känd)
function formFor(card, u) {
  if (!u.pts.isPoints) return null;
  if (u.form0) return u.form0;
  const m = modelRefOf(card, u.ent[0]);
  const n = outdoorName(m.fam, m.body);
  if (FORM[n] || n === "list") return n;
  if (/list$/.test(u.style) || m.fam === "list") return "list";
  return !u.individual && bodyForm(card, u) ? "lightString" : null;
}

// decklights sitter i altankantens bräda och lyser ut från däcket; mitt på ett däck lyser de uppåt (null)
function outward(card, [x, , z]) {
  const B = ((card._data && card._data.patios) || []).filter((b) => /^altan/.test(b.id)).map((b) => b.box), i = (a, b) => B.some((q) => a > q[0] && a < q[2] && b > q[1] && b < q[3]);
  return [[-1, 0], [0, -1], [1, 0], [0, 1]].find(([a, b]) => !i(x + a * 0.15, z + b * 0.15) && i(x - a * 0.15, z - b * 0.15)) || null;
}

function group(card, u, nameLabel, mat) {
  const g = new THREE.Group(); g.name = "utekropp_" + nameLabel;
  Object.defineProperty(g, "position", { configurable: true, enumerable: true, value: u.pts.position });   // följer med när lampan eller trädet flyttas
  card._allMat.push(...mat); card._scen.add(g);
  return g;
}
const newItem = (g, geometry, m, n) => { const x = new THREE.InstancedMesh(geometry, m, n); x.frustumCulled = false; x.raycast = notHit; g.add(x); return x; };

function buildLamps(card, u, nameLabel) {
  const F = retrieve(nameLabel), n = u.p.length, deck = nameLabel === "deck", puck = nameLabel.startsWith("mark"), mark = (card._data && card._data.mark && card._data.mark.level) || 0;
  const M = {}; for (const [k] of F.parts) M[k] ||= new THREE.MeshStandardMaterial(COLOR[k]);
  const g = group(card, u, nameLabel, Object.values(M)), X = F.parts.map(([k, ge, tilts]) => ({ x: newItem(g, ge, M[k], n), tilts }));
  const m4 = new THREE.Matrix4(), l4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3();
  const stand = (i, x, z) => {
    const p = u.p[i]; let tilt = 0;
    if (deck) { const r = outward(card, p); if (r) { q.setFromAxisAngle(UP, Math.atan2(r[0], r[1])); x -= r[0] * 0.018; z -= r[1] * 0.018; } else q.setFromAxisAngle(RIGHT, -Math.PI / 2); }
    else {   // mot trädet lampan hör till; utan känt träd rakt upp (spotar) eller rakt fram (strålkastare)
      q.setFromAxisAngle(UP, u.d0 ? Math.atan2(u.d0[0] - p[0], u.d0[1] - p[2]) : 0); tilt = u.d0 || nameLabel !== "spot" ? F.tilt || 0 : 0;
    }
    m4.compose(v.set(x, deck ? p[1] : puck ? p[1] - 0.02 : mark, z), q, ONE);
    if (F.fixed) l4.makeRotationX(tilt).setPosition(0, F.fixed, 0).premultiply(m4);
    for (const d of X) { d.x.setMatrixAt(i, d.tilts ? l4 : m4); d.x.instanceMatrix.needsUpdate = true; }
  };
  const a = u.pts.geometry.attributes.position; for (let i = 0; i < n; i++) stand(i, a.getX(i), a.getZ(i));
  return { g, M, stand };
}

// listen följer ljuspunkterna; delsträckor som nästan möts i ett hörn binds ihop
function buildList(card, u) {
  const P = u.p.map((p) => new THREE.Vector3(...p)), L = [], changes = []; let start = 0;
  if (P.length < 2) return null;
  const step = []; for (let i = 1; i < P.length; i++) step.push(P[i].distanceTo(P[i - 1]));
  const max = Math.max(0.3, 2.5 * [...step].sort((x, y) => x - y)[step.length >> 1]);
  for (let i = 1; i <= P.length; i++) { if (i < P.length && step[i - 1] <= max) { if (step[i - 1] > 0.001) L.push([P[i - 1], P[i]]); continue; } changes.push([start, P[start]], [start, P[i - 1]]); start = i; }
  for (let i = 0; i < changes.length; i++) for (let j = i + 1; j < changes.length; j++) { const [a, p] = changes[i], [b, r] = changes[j], d = p.distanceTo(r); if (a !== b && d > 0.001 && d < 0.25) L.push([p, r]); }
  if (!L.length) return null;
  const M = { light: new THREE.MeshStandardMaterial(COLOR.light) }, g = group(card, u, "list", [M.light]);
  const x = newItem(g, geo.touch ||= new THREE.CylinderGeometry(0.006, 0.006, 1, 6, 1, true), M.light, L.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3();
  L.forEach(([a, b], i) => { v.subVectors(b, a); const l = v.length(); q.setFromUnitVectors(UP, v.divideScalar(l)); m4.compose(a.clone().lerp(b, 0.5), q, new THREE.Vector3(1, l, 1)); x.setMatrixAt(i, m4); });
  return { g, M };
}

function buildForm(card, u, nameLabel) {
  if (!nameLabel) return null;
  if (nameLabel === "lightString") return buildLightString(card, u);
  const K = nameLabel === "list" ? buildList(card, u) : FORM[nameLabel] ? buildLamps(card, u, nameLabel) : null; if (!K) return null;
  const { g, M, stand } = K, mat = Object.values(M);
  return {
    group: g, relocate: stand,
    assign(hex, br) { g.visible = !card._isHidden("lamp", u.ent[0]); M.light.emissive.setHex(br ? hex : 0); M.light.emissiveIntensity = br ? 0.35 + 0.9 * br : 0; },
    away() {
      card._scen.remove(g); const b = new Set(mat); card._allMat = card._allMat.filter((m) => !b.has(m));
      for (const x of g.children) x.dispose();   // formerna delas mellan lamporna
      for (const m of mat) m.dispose();
    },
  };
}

// kortet: satt(färg, styrka) vid varje ändring, flytta(i, x, z) för en spot som placeras för sig, bort() när lampan ritas om
export function buildBody(card, u) {
  const known = () => iRegistry(card, u.ent[0]);
  let know = known(), nameLabel = formFor(card, u), K = buildForm(card, u, nameLabel);
  return {
    get group() { return K && K.group; },
    assign(hex, br) {
      if (!know && known()) { know = true; const fresh = formFor(card, u); if (fresh !== nameLabel) { if (K) K.away(); nameLabel = fresh; K = buildForm(card, u, fresh); } }   // modellnumret kan komma först efter att scenen byggts
      if (K) K.assign(hex, br);
    },
    relocate(i, x, z) { if (K && K.relocate) K.relocate(i, x, z); },
    away() { if (K) K.away(); K = null; },
  };
}
