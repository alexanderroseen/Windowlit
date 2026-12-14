// LM-4: lampor ur katalogen som föremål (GRANSKNING-LM4-2026-12-08.md). Ren data och geometri, inget gränssnitt (sökningen: fn/lampsok.js).
// Formen kommer ur formfamiljen och modellnumrets variant (lampmodeller.js, slingkropp.js, utekropp.js) – inget är bundet till ett visst hus.
// byggsats.js gör posterna i LM_TYPER till vanliga typer: en tillagd lampa är ett föremål i sg_foremal med några fält till:
//   nr = modellnummer, seg = antal lampor, niva = hur säker formen är, hojd = underkanten i cm över golvet, ent = kopplad lampa (light.*), horn = hörnen (lampbojd.js)
import * as THREE from "../three.module.min.js";
import { FAMILJER, byggGeometri, modellRad, hojdFor } from "./lampmodeller.js";
import { FORM as SLINGFORM } from "./slingkropp.js";
import { FORM as UTEFORM } from "./utekropp.js";
import { uteNamn, variant, variantMatt } from "./lampvarianter.js";   // LM-5e
import { bojd, giltigaHorn } from "./lampbojd.js";   // LM-12

export const LAMPFALT = ["nr", "seg", "niva", "hojd", "horn", "ent"];
export const NIVAER = { kand: "Känd form", serie: "Trolig form", gissning: "Formen är okänd", vald: "Formen är vald av dig" };
export const MAX_LANGD = 50, MAX_SEG = 500;
const NR = /^[^\s\u0000-\u001f<>"'`\\][^\u0000-\u001f<>"`\\�]{0,59}$/, ENT = /^light\.[a-z0-9_]{1,200}$/;
const heltal = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
export const giltigtNr = (v) => typeof v === "string" && NR.test(v);
// true eller en kort orsak. belysning = typen är en lampa (även byggsatsens egna), lm = en av LM_TYPER
export function giltigaLampfalt(x, belysning, lm) {
  if ("ent" in x && !(belysning && typeof x.ent === "string" && ENT.test(x.ent))) return "felaktig koppling till en lampa";
  if (!lm) return LAMPFALT.some((k) => k !== "ent" && k in x) ? "okänt fält" : true;
  if ("nr" in x && !giltigtNr(x.nr)) return "felaktigt modellnummer";
  if ("seg" in x && !heltal(x.seg, 1, MAX_SEG)) return `antalet lampor är inte 1–${MAX_SEG}`;
  if ("niva" in x && !Object.prototype.hasOwnProperty.call(NIVAER, x.niva)) return "okänd säkerhet för formen";
  if ("hojd" in x && !(Number.isFinite(x.hojd) && x.hojd >= 0 && x.hojd <= 2000)) return "höjden är inte 0–2000 cm";
  if ("horn" in x && !(LM_TYPER[x.typ] && LM_TYPER[x.typ].linje && x.seg !== 1 && giltigaHorn(x.horn))) return "lampans hörn är felaktiga";
  return true;
}

// typerna: lage "hojd" = egen höjd över golvet (tak, vägg, lister, slingor), annars golvet eller närmaste översida
const LAGE = { golv: "golv", mark: "golv", yta: "yta" };
export const LM_TYPER = {};
for (const [fam, F] of Object.entries(FAMILJER)) LM_TYPER["lm_" + fam] = {
  namn: F.namn, grupp: "Lampmodeller", m: [10, 10, 10], f: ["#efeadb", "#1b1c1e"], mall: "lm", lage: LAGE[F.var] || "hojd", lm: fam,
  linje: !!F.linje, ute: F.var === "mark" || fam === "utelampa", rund: !F.linje && !/^(ljusstang|vagglampa|utelampa)$/.test(fam), antal: !!F.seg,
};

// ---------- form ----------
const egen = (o, k) => (k && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null);
function modellMatt(fam, nr) { const r = nr && modellRad(nr); return Object.assign({}, FAMILJER[fam], r && r.fam === fam ? r : {}); }   // en annan form än modellens: ingen variant
const svarv = (P, n) => new THREE.LatheGeometry(P.map(([r, y]) => new THREE.Vector2(r, y)), n);
// trianglarna i en geometri -> platt lista [x, y, z …]
function platt(g, ut, x = 0) { const q = g.index ? g.toNonIndexed() : g, a = q.attributes.position.array; for (let i = 0; i < a.length; i += 3) ut.push(a[i] + x, a[i + 1], a[i + 2]); if (q !== g) q.dispose(); g.dispose(); }
const lada = (g) => { g.computeBoundingBox(); const q = g.boundingBox, s = q.getSize(new THREE.Vector3()), c = q.getCenter(new THREE.Vector3()); g.dispose(); return new THREE.BoxGeometry(s.x, s.y, s.z).translate(c.x, c.y, c.z); };   // enklaste formen när lamporna är många
const lagen = (len, n) => Array.from({ length: n }, (_, i) => (n === 1 ? 0 : -len / 2 + (i / (n - 1)) * len));
function stam(x0, y0, x1, y1, r, ut) {   // kabelbit i xy-planet
  const g = new THREE.BoxGeometry(Math.hypot(x1 - x0, y1 - y0), r * 2, r * 2); g.rotateZ(Math.atan2(y1 - y0, x1 - x0)); g.translate((x0 + x1) / 2, (y0 + y1) / 2, 0); platt(g, ut);
}
function slinga({ len, seg, kropp, alla }) {   // kabel, sockel och kupa som i slingkropp.js; enklare profiler när lamporna är många
  const F = egen(SLINGFORM, kropp) || SLINGFORM.paron, a = [], b = [], n = Math.max(1, seg), N = alla || n, v = N > 60 ? 5 : 10, X = lagen(len, n);
  const del = (P) => (N > 150 ? lada(svarv(P, v)) : svarv(P, v));
  for (const x of X) { platt(del(F.kupa), a, x); platt(del(F.sockel), b, x); }
  const bitar = n > 60 ? 1 : 4, steg = n > 1 ? len / (n - 1) : 0, hang = F.rak ? 0 : Math.min(0.16 * steg, 0.16);
  for (let i = 1; i < n; i++) for (let j = 0; j < bitar; j++) { const t0 = j / bitar, t1 = (j + 1) / bitar; stam(X[i - 1] + steg * t0, F.topp - hang * t0 * (1 - t0), X[i - 1] + steg * t1, F.topp - hang * t1 * (1 - t1), 0.0035, b); }
  return { a, b };
}
function uterad({ len, seg, kropp, alla }) {   // spotar, strålkastare och marklampor: samma delar som utekropp.js, lutade som där
  const a = [], b = [];
  for (const x of lagen(len, Math.max(1, seg))) {
    const F = UTEFORM[kropp]();
    for (const [m, g, lutar] of F.delar) { if (lutar) { g.rotateX(F.lut || 0); g.translate(0, F.fast || 0, 0); } platt((alla || seg) > 40 ? lada(g) : g, m === "ljus" ? a : b, x); }
  }
  return { a, b };
}
const SOCKEL = { glodlampa: 0.27, spot: 0.4, kron: 0.22 }, LJUS_FORST = /^(utelampa|bloom)$/;   // sockelns andel av höjden (uppåt); annars är sista delen den som lyser
function vanlig(fam, M) {
  const g = byggGeometri(fam, M), P = g.attributes.position.array, L = g.userData.langd || [P.length], a = [], b = [];
  g.computeBoundingBox(); const bb = g.boundingBox, andel = SOCKEL[M.kropp] || SOCKEL[fam], grans = andel ? bb.max.y - (bb.max.y - bb.min.y) * andel : Infinity;
  if (g.userData.ljusFran != null) { let o = 0; L.forEach((l, i) => { const ut = i < g.userData.ljusFran ? b : a; for (let q = o; q < o + l; q++) ut.push(P[q]); o += l; }); g.dispose(); return { a, b }; }
  const sist = L.length - 1, ljus = LJUS_FORST.test(M.kropp || fam) ? 0 : sist; let o = 0;
  L.forEach((l, i) => { for (let q = o; q < o + l; q += 9) { const ut = i !== ljus || (P[q + 1] + P[q + 4] + P[q + 7]) / 3 > grans ? b : a; for (let r = 0; r < 9; r++) ut.push(P[q + r]); } o += l; });
  g.dispose(); return { a, b };
}
// -> { a: lysande trianglar, b: kropp, box: [x1, y1, z1, x2, y2, z2] } i meter. Sparas: samma form ritas om för varje steg i en dragning
const minne = new Map();
function form(fam, M) {
  const k = [fam, M.kropp || "", M.d, M.h, M.linje ? M.len.toFixed(2) : "", M.seg || "", M.pkt || "", M.alla || ""].join("|"); let r = minne.get(k); if (r) return r;
  const un = uteNamn(fam, M.kropp);
  r = variant(fam, M.kropp) ? vanlig(fam, M) : fam === "slinga" ? slinga(M) : M.linje && fam !== "list" ? uterad(Object.assign({}, M, { kropp: egen(UTEFORM, un) ? un : fam === "utespot" ? "spot" : "mark" })) : vanlig(fam, M);
  const B = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const l of [r.a, r.b]) for (let i = 0; i < l.length; i++) { const c = i % 3; if (l[i] < B[c]) B[c] = l[i]; if (l[i] > B[c + 3]) B[c + 3] = l[i]; }
  r.box = B; if (minne.size > 12) minne.delete(minne.keys().next().value); minne.set(k, r); return r;
}
const cm1 = (m) => Math.max(0.5, Math.round(m * 1000) / 10);
// måtten (cm) och antalet för en modell; o = { nr, len (m), seg }
export function standardMatt(typ, { nr, len, seg } = {}) {
  const fam = typ.slice(3), M = modellMatt(fam, nr);
  if (M.linje) { if (Number.isFinite(len)) { Object.assign(M, variantMatt(fam, M.kropp, len), seg ? {} : { seg: M.seg }); M.len = Math.min(MAX_LANGD, Math.max(0.1, M.len)); } if (M.seg) M.seg = Math.min(MAX_SEG, Math.max(1, Math.round(seg || M.seg))); }
  const { box: B } = form(fam, M), m = [cm1(B[3] - B[0]), cm1(B[5] - B[2]), cm1(B[4] - B[1])];
  if (M.linje && M.seg !== 1) m[0] = cm1(M.len);
  return { m, seg: M.seg };
}
// en lampa som lades till innan varianten fanns har grundformens djup och höjd: den ritas som förut i stället för att tryckas ihop (LM-5e)
function gammal(typ, f) {
  const fam = typ.slice(3), r = f.nr && modellRad(f.nr); if (!r || r.fam !== fam || !variant(fam, r.kropp)) return false;
  const lika = (m) => [1, 2].every((i) => Math.abs(m[i] - f.m[i]) < 0.06);
  return lika(standardMatt(typ, { seg: f.seg, len: f.m[0] / 100 }).m) && !lika(standardMatt(typ, { nr: f.nr }).m);
}
// föremålets trianglar i lokala meter: mitten i x/z, underkanten på y = 0, sträckta till måtten i posten
export function lampDelar(typ, f) {
  const fam = typ.slice(3), M = gammal(typ, f) ? Object.assign({}, FAMILJER[fam]) : modellMatt(fam, f.nr), [b, d, h] = f.m.map((v) => v / 100);
  if (f.horn) {   // LM-12: alla = hela lampans antal, så att detaljerna blir lika fina som på en rak
    const en = f.seg > 1 && !variant(fam, M.kropp);
    return bojd(f, (m, seg) => lampDelar(typ, { ...f, horn: undefined, m, seg, alla: f.seg }), en && standardMatt(typ, { nr: f.nr, seg: 1 }).m, fam === "slinga");
  }
  if (f.seg) M.seg = f.seg;
  if (f.alla) M.alla = f.alla;
  if (M.linje) M.len = Math.max(0.05, b);
  if (M.linje && M.h > 0.1 && variant(fam, M.kropp)) M.h = Math.max(0.05, h);   // gardin, nät, TV-ram: byggs efter höjden, så att dioder och list inte sträcks
  const r = form(fam, M), B = r.box, s = [b / (B[3] - B[0] || 1), h / (B[4] - B[1] || 1), d / (B[5] - B[2] || 1)], c = [(B[0] + B[3]) / 2, B[1], (B[2] + B[5]) / 2];
  const T = (l) => { const ut = new Array(l.length); for (let i = 0; i < l.length; i++) ut[i] = (l[i] - c[i % 3]) * s[i % 3]; return ut; };
  return { a: T(r.a), b: T(r.b) };
}
// underkanten (cm över golvet) där lampan hamnar innan någon ändrat höjden
export function standardHojd(typ, m, ute, tak, nr) {
  const fam = typ.slice(3), F = FAMILJER[fam], h = m[2] / 100, { kropp } = modellMatt(fam, nr);
  if (variant(fam, kropp)) return Math.max(0, Math.round((hojdFor(fam, { h, kropp }, { ute, tak }) - h / 2) * 100));
  if (F.var === "tak" && !ute) return Math.max(0, Math.round((tak - h) * 100));
  return Math.max(0, Math.round((hojdFor(typ.slice(3), { h }, { ute, tak }) - h / 2) * 100));
}

// ---------- miniatyr (DD-2): formen ritad på en vanlig canvas, utan egen 3D-yta ----------
const bilder = new Map(), F_UNDER = /^(spot:infalld|panel:(pendel|rund|fyrkant)|glodlampa:(br30|par38))$/;   // lyser nedåt: visas snett underifrån
export function miniatyr(fam, nr) {
  if (!FAMILJER[fam]) return "";
  const rad = nr && modellRad(nr), kropp = (rad && rad.fam === fam && rad.kropp) || "", k = fam + "|" + kropp; if (bilder.has(k)) return bilder.get(k);
  const M = Object.assign({}, FAMILJER[fam], kropp ? { d: rad.d || FAMILJER[fam].d, h: rad.h || FAMILJER[fam].h, kropp } : {});
  if (fam === "slinga" && variant(fam, kropp)) Object.assign(M, variantMatt(fam, kropp), { pkt: 0.07, seg: 60 }, kropp === "istapp" ? { len: 1.6, seg: 24 } : {});
  else if (kropp === "tvbak") Object.assign(M, { len: 0.32, h: 0.18, d: 0.02, tj: 0.02 }); else if (kropp === "neon") Object.assign(M, { len: 0.16, d: 0.026, h: 0.034 });
  else if (kropp === "permanent") Object.assign(M, { len: 0.24, seg: 3 }); else if (fam === "slinga") Object.assign(M, kropp === "prick" ? { len: 0.1, seg: 5 } : { len: 0.36, seg: 4 }); else if (fam === "list") Object.assign(M, { len: 0.16, d: 0.03, h: 0.008 }); else if (M.linje) Object.assign(M, { len: kropp === "stralkastare" ? 0 : 0.3, seg: kropp === "stralkastare" ? 1 : 3 });
  const { a, b } = form(fam, M), n = variant(fam, kropp) && F_UNDER.test(fam + ":" + kropp) || kropp === "permanent" ? -0.6 : 0.35;
  const url = rita(a, b, n); bilder.set(k, url); return url;
}
function rita(a, b, n) {
  const W = 112, H = 84, T = [], v = 0.6, cv = Math.cos(v), sv = Math.sin(v), cn = Math.cos(n), sn = Math.sin(n);
  let x1 = Infinity, x2 = -Infinity, y1 = Infinity, y2 = -Infinity;
  for (const [l, bas] of [[a, [255, 214, 128]], [b, [142, 152, 178]]]) for (let i = 0; i < l.length; i += 9) {
    const P = [0, 3, 6].map((o) => { const x = l[i + o] * cv + l[i + o + 2] * sv, z = -l[i + o] * sv + l[i + o + 2] * cv, y = l[i + o + 1]; return [x, y * cn - z * sn, y * sn + z * cn]; });
    const u = P[1].map((q, j) => q - P[0][j]), w = P[2].map((q, j) => q - P[0][j]), N = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], nl = Math.hypot(...N); if (!nl) continue;
    for (const p of P) { x1 = Math.min(x1, p[0]); x2 = Math.max(x2, p[0]); y1 = Math.min(y1, p[1]); y2 = Math.max(y2, p[1]); }
    const s = 0.62 + 0.38 * Math.abs((N[0] * -0.35 + N[1] * 0.6 + N[2] * 0.72) / nl); T.push({ P, z: P[0][2] + P[1][2] + P[2][2], c: `rgb(${bas.map((q) => Math.round(q * s)).join()})` });
  }
  const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"); if (!g) return "";
  const s = Math.min((W - 12) / (x2 - x1 || 1), (H - 12) / (y2 - y1 || 1)), X = (x) => W / 2 + (x - (x1 + x2) / 2) * s, Y = (y) => H / 2 - (y - (y1 + y2) / 2) * s;
  T.sort((p, q) => p.z - q.z); g.lineWidth = 0.7;
  for (const t of T) { g.fillStyle = g.strokeStyle = t.c; g.beginPath(); t.P.forEach((p, i) => g[i ? "lineTo" : "moveTo"](X(p[0]), Y(p[1]))); g.closePath(); g.fill(); g.stroke(); }
  return c.toDataURL();
}
/** BIB-1c: miniatyr av husets egna föremål (mesh i hus.json eller egen modell) – samma bild som scenen visar, samma toner som
 *  katalogformerna: ljusa/lysande ytor varma, resten gråblå. "" för en bar låda (platshållare) eller mycket tunga modeller. */
export function miniatyrMesh(meshes) {
  const k = meshes.map((m) => m.uuid).join(); if (bilder.has(k)) return bilder.get(k);
  const a = [], b = [];
  for (const rot of meshes) rot.traverse((m) => {
    const G = m.isMesh && m.geometry, P = G && G.attributes.position; if (!P) return;
    const I = G.index, n = I ? I.count : P.count, mats = [].concat(m.material), e = m.matrixWorld.elements; m.updateWorldMatrix(true, false);
    const M = mats[0] || {}, c = M.color, ljus = (M.emissive && M.emissive.getHex()) || (c && 0.21 * c.r + 0.72 * c.g + 0.07 * c.b > 0.45), l = ljus ? a : b;
    for (let i = 0; i < n && a.length + b.length < 270000; i++) { const j = I ? I.getX(i) : i, x = P.getX(j), y = P.getY(j), z = P.getZ(j);
      l.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]); }
  });
  const url = a.length + b.length > 324 && a.length + b.length < 270000 ? rita(a, b, 0.35) : ""; bilder.set(k, url); return url;
}
for (const [id, t] of Object.entries(LM_TYPER)) t.m = standardMatt(id, {}).m;
