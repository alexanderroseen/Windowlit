// LM-4: lampor ur katalogen som föremål (GRANSKNING-LM4-2026-12-08.md). Ren data och geometri, inget gränssnitt (sökningen: fn/lampsok.js).
// Formen kommer ur formfamiljen och modellnumrets variant (lampmodeller.js, slingkropp.js, utekropp.js) – inget är bundet till ett visst hus.
// byggsats.js gör posterna i LM_TYPER till vanliga typer: en tillagd lampa är ett föremål i sg_foremal med några fält till:
//   nr = modellnummer, seg = antal lampor, niva = hur säker formen är, hojd = underkanten i cm över golvet, ent = kopplad lampa (light.*), horn = hörnen (lampbojd.js)
import * as THREE from "../three.module.min.js";
import { FAMILIES, buildGeometry, modelRefRow, heightFor } from "./lampmodeller.js";
import { FORM as STRING_SHAPE } from "./slingkropp.js";
import { FORM as OUTDOOR_SHAPE } from "./utekropp.js";
import { outdoorName, variant, variantMeasure } from "./lampvarianter.js";   // LM-5e
import { bent, validOnesCorner } from "./lampbojd.js";   // LM-12

export const LAMP_FIELD = ["nr", "seg", "level", "height", "corner", "ent"];
export const LEVELS = { known: "Känd form", series: "Trolig form", guess: "Formen är okänd", selected: "Formen är vald av dig" };
export const MAX_LENGTH = 50, MAX_SEG = 500;
const NR = /^[^\s\u0000-\u001f<>"'`\\][^\u0000-\u001f<>"`\\�]{0,59}$/, ENT = /^(light|media_player|cover|lock|device_tracker|calendar|switch|climate)\.[a-z0-9_]{1,200}$/;
const integer = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
export const validNr = (v) => typeof v === "string" && NR.test(v);
// true eller en kort orsak. belysning = typen är en lampa (även byggsatsens egna), lm = en av LM_TYPER
export function validOnesLampField(x, lighting, lm) {
  if ("ent" in x && !(lighting && typeof x.ent === "string" && ENT.test(x.ent))) return "felaktig koppling till en lampa";
  if (!lm) return LAMP_FIELD.some((k) => k !== "ent" && k in x) ? "okänt fält" : true;
  if ("nr" in x && !validNr(x.nr)) return "felaktigt modellnummer";
  if ("seg" in x && !integer(x.seg, 1, MAX_SEG)) return `antalet lampor är inte 1–${MAX_SEG}`;
  if ("level" in x && !Object.prototype.hasOwnProperty.call(LEVELS, x.level)) return "okänd säkerhet för formen";
  if ("height" in x && !(Number.isFinite(x.height) && x.height >= 0 && x.height <= 2000)) return "höjden är inte 0–2000 cm";
  if ("corner" in x && !(LM_TYPES[x.type] && LM_TYPES[x.type].line && x.seg !== 1 && validOnesCorner(x.corner))) return "lampans hörn är felaktiga";
  return true;
}

// typerna: lage "hojd" = egen höjd över golvet (tak, vägg, lister, slingor), annars golvet eller närmaste översida
const MODE = { floor: "floor", mark: "floor", surface: "surface" };
export const LM_TYPES = {};
for (const [fam, F] of Object.entries(FAMILIES)) LM_TYPES["lm_" + fam] = {
  nameLabel: F.nameLabel, group: "Lampmodeller", m: [10, 10, 10], f: ["#efeadb", "#1b1c1e"], template: "lm", modeKey: MODE[F.var] || "height", lm: fam,
  line: !!F.line, outdoor: F.var === "mark" || fam === "outdoorLamp", circular: !F.line && !/^(lightBar|wallLamp|outdoorLamp)$/.test(fam), count: !!F.seg,
};

// ---------- form ----------
const own = (o, k) => (k && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null);
function modelRefMeasure(fam, nr) { const r = nr && modelRefRow(nr); return Object.assign({}, FAMILIES[fam], r && r.fam === fam ? r : {}); }   // en annan form än modellens: ingen variant
const lathe = (P, n) => new THREE.LatheGeometry(P.map(([r, y]) => new THREE.Vector2(r, y)), n);
// trianglarna i en geometri -> platt lista [x, y, z …]
function flat(g, out, x = 0) { const q = g.index ? g.toNonIndexed() : g, a = q.attributes.position.array; for (let i = 0; i < a.length; i += 3) out.push(a[i] + x, a[i + 1], a[i + 2]); if (q !== g) q.dispose(); g.dispose(); }
const drawer = (g) => { g.computeBoundingBox(); const q = g.boundingBox, s = q.getSize(new THREE.Vector3()), c = q.getCenter(new THREE.Vector3()); g.dispose(); return new THREE.BoxGeometry(s.x, s.y, s.z).translate(c.x, c.y, c.z); };   // enklaste formen när lamporna är många
const modes = (len, n) => Array.from({ length: n }, (_, i) => (n === 1 ? 0 : -len / 2 + (i / (n - 1)) * len));
function trunk(x0, y0, x1, y1, r, out) {   // kabelbit i xy-planet
  const g = new THREE.BoxGeometry(Math.hypot(x1 - x0, y1 - y0), r * 2, r * 2); g.rotateZ(Math.atan2(y1 - y0, x1 - x0)); g.translate((x0 + x1) / 2, (y0 + y1) / 2, 0); flat(g, out);
}
function lightString({ len, seg, body, alla }) {   // kabel, sockel och kupa som i slingkropp.js; enklare profiler när lamporna är många
  const F = own(STRING_SHAPE, body) || STRING_SHAPE.pear, a = [], b = [], n = Math.max(1, seg), N = alla || n, v = N > 60 ? 5 : 10, X = modes(len, n);
  const part = (P) => (N > 150 ? drawer(lathe(P, v)) : lathe(P, v));
  for (const x of X) { flat(part(F.shade), a, x); flat(part(F.plinth), b, x); }
  const pieces = n > 60 ? 1 : 4, step = n > 1 ? len / (n - 1) : 0, hingeSide = F.straight ? 0 : Math.min(0.16 * step, 0.16);
  for (let i = 1; i < n; i++) for (let j = 0; j < pieces; j++) { const t0 = j / pieces, t1 = (j + 1) / pieces; trunk(X[i - 1] + step * t0, F.peak - hingeSide * t0 * (1 - t0), X[i - 1] + step * t1, F.peak - hingeSide * t1 * (1 - t1), 0.0035, b); }
  return { a, b };
}
function outdoorRow({ len, seg, body, alla }) {   // spotar, strålkastare och marklampor: samma delar som utekropp.js, lutade som där
  const a = [], b = [];
  for (const x of modes(len, Math.max(1, seg))) {
    const F = OUTDOOR_SHAPE[body]();
    for (const [m, g, tilts] of F.parts) { if (tilts) { g.rotateX(F.tilt || 0); g.translate(0, F.fixed || 0, 0); } flat((alla || seg) > 40 ? drawer(g) : g, m === "light" ? a : b, x); }
  }
  return { a, b };
}
const PLINTH = { lightBulb: 0.27, spot: 0.4, crown: 0.22 }, LIGHT_FIRST = /^(outdoorLamp|bloom)$/;   // sockelns andel av höjden (uppåt); annars är sista delen den som lyser
function common(fam, M) {
  const g = buildGeometry(fam, M), P = g.attributes.position.array, L = g.userData.lengthM || [P.length], a = [], b = [];
  g.computeBoundingBox(); const bb = g.boundingBox, share = PLINTH[M.body] || PLINTH[fam], limit = share ? bb.max.y - (bb.max.y - bb.min.y) * share : Infinity;
  if (g.userData.lightFrom != null) { let o = 0; L.forEach((l, i) => { const out = i < g.userData.lightFrom ? b : a; for (let q = o; q < o + l; q++) out.push(P[q]); o += l; }); g.dispose(); return { a, b }; }
  const last = L.length - 1, light = LIGHT_FIRST.test(M.body || fam) ? 0 : last; let o = 0;
  L.forEach((l, i) => { for (let q = o; q < o + l; q += 9) { const out = i !== light || (P[q + 1] + P[q + 4] + P[q + 7]) / 3 > limit ? b : a; for (let r = 0; r < 9; r++) out.push(P[q + r]); } o += l; });
  g.dispose(); return { a, b };
}
// -> { a: lysande trianglar, b: kropp, box: [x1, y1, z1, x2, y2, z2] } i meter. Sparas: samma form ritas om för varje steg i en dragning
const memory = new Map();
function form(fam, M) {
  const k = [fam, M.body || "", M.d, M.h, M.line ? M.len.toFixed(2) : "", M.seg || "", M.pkt || "", M.alla || ""].join("|"); let r = memory.get(k); if (r) return r;
  const un = outdoorName(fam, M.body);
  r = variant(fam, M.body) ? common(fam, M) : fam === "lightString" ? lightString(M) : M.line && fam !== "list" ? outdoorRow(Object.assign({}, M, { body: own(OUTDOOR_SHAPE, un) ? un : fam === "outdoorSpot" ? "spot" : "mark" })) : common(fam, M);
  const B = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const l of [r.a, r.b]) for (let i = 0; i < l.length; i++) { const c = i % 3; if (l[i] < B[c]) B[c] = l[i]; if (l[i] > B[c + 3]) B[c + 3] = l[i]; }
  r.box = B; if (memory.size > 12) memory.delete(memory.keys().next().value); memory.set(k, r); return r;
}
const cm1 = (m) => Math.max(0.5, Math.round(m * 1000) / 10);
// måtten (cm) och antalet för en modell; o = { nr, len (m), seg }
export function standardMeasure(type, { nr, len, seg } = {}) {
  const fam = type.slice(3), M = modelRefMeasure(fam, nr);
  if (M.line) { if (Number.isFinite(len)) { Object.assign(M, variantMeasure(fam, M.body, len), seg ? {} : { seg: M.seg }); M.len = Math.min(MAX_LENGTH, Math.max(0.1, M.len)); } if (M.seg) M.seg = Math.min(MAX_SEG, Math.max(1, Math.round(seg || M.seg))); }
  const { box: B } = form(fam, M), m = [cm1(B[3] - B[0]), cm1(B[5] - B[2]), cm1(B[4] - B[1])];
  if (M.line && M.seg !== 1) m[0] = cm1(M.len);
  return { m, seg: M.seg };
}
// en lampa som lades till innan varianten fanns har grundformens djup och höjd: den ritas som förut i stället för att tryckas ihop (LM-5e)
function old(type, f) {
  const fam = type.slice(3), r = f.nr && modelRefRow(f.nr); if (!r || r.fam !== fam || !variant(fam, r.body)) return false;
  const equal = (m) => [1, 2].every((i) => Math.abs(m[i] - f.m[i]) < 0.06);
  return equal(standardMeasure(type, { seg: f.seg, len: f.m[0] / 100 }).m) && !equal(standardMeasure(type, { nr: f.nr }).m);
}
// föremålets trianglar i lokala meter: mitten i x/z, underkanten på y = 0, sträckta till måtten i posten
export function lampParts(type, f) {
  const fam = type.slice(3), M = old(type, f) ? Object.assign({}, FAMILIES[fam]) : modelRefMeasure(fam, f.nr), [b, d, h] = f.m.map((v) => v / 100);
  if (f.corner) {   // LM-12: alla = hela lampans antal, så att detaljerna blir lika fina som på en rak
    const en = f.seg > 1 && !variant(fam, M.body);
    return bent(f, (m, seg) => lampParts(type, { ...f, corner: undefined, m, seg, alla: f.seg }), en && standardMeasure(type, { nr: f.nr, seg: 1 }).m, fam === "lightString");
  }
  if (f.seg) M.seg = f.seg;
  if (f.alla) M.alla = f.alla;
  if (M.line) M.len = Math.max(0.05, b);
  if (M.line && M.h > 0.1 && variant(fam, M.body)) M.h = Math.max(0.05, h);   // gardin, nät, TV-ram: byggs efter höjden, så att dioder och list inte sträcks
  const r = form(fam, M), B = r.box, s = [b / (B[3] - B[0] || 1), h / (B[4] - B[1] || 1), d / (B[5] - B[2] || 1)], c = [(B[0] + B[3]) / 2, B[1], (B[2] + B[5]) / 2];
  const T = (l) => { const out = new Array(l.length); for (let i = 0; i < l.length; i++) out[i] = (l[i] - c[i % 3]) * s[i % 3]; return out; };
  return { a: T(r.a), b: T(r.b) };
}
// underkanten (cm över golvet) där lampan hamnar innan någon ändrat höjden
export function standardHeight(type, m, outdoor, roof, nr) {
  const fam = type.slice(3), F = FAMILIES[fam], h = m[2] / 100, { body } = modelRefMeasure(fam, nr);
  if (variant(fam, body)) return Math.max(0, Math.round((heightFor(fam, { h, body }, { outdoor, roof }) - h / 2) * 100));
  if (F.var === "roof" && !outdoor) return Math.max(0, Math.round((roof - h) * 100));
  return Math.max(0, Math.round((heightFor(type.slice(3), { h }, { outdoor, roof }) - h / 2) * 100));
}

// ---------- miniatyr (DD-2): formen ritad på en vanlig canvas, utan egen 3D-yta ----------
const images = new Map(), F_UNDER = /^(spot:infalld|panel:(pendel|rund|fyrkant)|glodlampa:(br30|par38))$/;   // lyser nedåt: visas snett underifrån
export function thumbnail(fam, nr) {
  if (!FAMILIES[fam]) return "";
  const rad = nr && modelRefRow(nr), body = (rad && rad.fam === fam && rad.body) || "", k = fam + "|" + body; if (images.has(k)) return images.get(k);
  const M = Object.assign({}, FAMILIES[fam], body ? { d: rad.d || FAMILIES[fam].d, h: rad.h || FAMILIES[fam].h, body } : {});
  if (fam === "lightString" && variant(fam, body)) Object.assign(M, variantMeasure(fam, body), { pkt: 0.07, seg: 60 }, body === "istapp" ? { len: 1.6, seg: 24 } : {});
  else if (body === "tvbak") Object.assign(M, { len: 0.32, h: 0.18, d: 0.02, tj: 0.02 }); else if (body === "neon") Object.assign(M, { len: 0.16, d: 0.026, h: 0.034 });
  else if (body === "permanent") Object.assign(M, { len: 0.24, seg: 3 }); else if (fam === "lightString") Object.assign(M, body === "dot" ? { len: 0.1, seg: 5 } : { len: 0.36, seg: 4 }); else if (fam === "list") Object.assign(M, { len: 0.16, d: 0.03, h: 0.008 }); else if (M.line) Object.assign(M, { len: body === "spotlight" ? 0 : 0.3, seg: body === "spotlight" ? 1 : 3 });
  const { a, b } = form(fam, M), n = variant(fam, body) && F_UNDER.test(fam + ":" + body) || body === "permanent" ? -0.6 : 0.35;
  const url = draw(a, b, n); images.set(k, url); return url;
}
function draw(a, b, n) {
  const W = 112, H = 84, T = [], v = 0.6, cv = Math.cos(v), sv = Math.sin(v), cn = Math.cos(n), sn = Math.sin(n);
  let x1 = Infinity, x2 = -Infinity, y1 = Infinity, y2 = -Infinity;
  for (const [l, base] of [[a, [255, 214, 128]], [b, [142, 152, 178]]]) for (let i = 0; i < l.length; i += 9) {
    const P = [0, 3, 6].map((o) => { const x = l[i + o] * cv + l[i + o + 2] * sv, z = -l[i + o] * sv + l[i + o + 2] * cv, y = l[i + o + 1]; return [x, y * cn - z * sn, y * sn + z * cn]; });
    const u = P[1].map((q, j) => q - P[0][j]), w = P[2].map((q, j) => q - P[0][j]), N = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], nl = Math.hypot(...N); if (!nl) continue;
    for (const p of P) { x1 = Math.min(x1, p[0]); x2 = Math.max(x2, p[0]); y1 = Math.min(y1, p[1]); y2 = Math.max(y2, p[1]); }
    const s = 0.62 + 0.38 * Math.abs((N[0] * -0.35 + N[1] * 0.6 + N[2] * 0.72) / nl); T.push({ P, z: P[0][2] + P[1][2] + P[2][2], c: `rgb(${base.map((q) => Math.round(q * s)).join()})` });
  }
  const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"); if (!g) return "";
  const s = Math.min((W - 12) / (x2 - x1 || 1), (H - 12) / (y2 - y1 || 1)), X = (x) => W / 2 + (x - (x1 + x2) / 2) * s, Y = (y) => H / 2 - (y - (y1 + y2) / 2) * s;
  T.sort((p, q) => p.z - q.z); g.lineWidth = 0.7;
  for (const t of T) { g.fillStyle = g.strokeStyle = t.c; g.beginPath(); t.P.forEach((p, i) => g[i ? "lineTo" : "moveTo"](X(p[0]), Y(p[1]))); g.closePath(); g.fill(); g.stroke(); }
  return c.toDataURL();
}
/** BIB-1c: miniatyr av husets egna föremål (mesh i hus.json eller egen modell) – samma bild som scenen visar, samma toner som
 *  katalogformerna: ljusa/lysande ytor varma, resten gråblå. "" för en bar låda (platshållare) eller mycket tunga modeller. */
export function thumbnailMesh(meshes) {
  const k = meshes.map((m) => m.uuid).join(); if (images.has(k)) return images.get(k);
  const a = [], b = [];
  for (const rotation of meshes) rotation.traverse((m) => {
    const G = m.isMesh && m.geometry, P = G && G.attributes.position; if (!P) return;
    const I = G.index, n = I ? I.count : P.count, mats = [].concat(m.material), e = m.matrixWorld.elements; m.updateWorldMatrix(true, false);
    const M = mats[0] || {}, c = M.color, light = (M.emissive && M.emissive.getHex()) || (c && 0.21 * c.r + 0.72 * c.g + 0.07 * c.b > 0.45), l = light ? a : b;
    for (let i = 0; i < n && a.length + b.length < 270000; i++) { const j = I ? I.getX(i) : i, x = P.getX(j), y = P.getY(j), z = P.getZ(j);
      l.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]); }
  });
  const url = a.length + b.length > 324 && a.length + b.length < 270000 ? draw(a, b, 0.35) : ""; images.set(k, url); return url;
}
for (const [id, t] of Object.entries(LM_TYPES)) t.m = standardMeasure(id, {}).m;
