// LM-5e: lampkatalogens varianter (fältet kropp) inom en formfamilj: infälld spot, pendel, permanent slinga, TV-bakgrund, neon, väggarmatur m.fl.
// Nyckeln är "familj:variant", så att samma ord (cylinder, projektor) kan betyda olika former. Måtten är typiska för sorten, inte uppmätta.
// Används av lampmodeller.js (formen i 3D), lampbygge.js (tillagda lampor, dragning, miniatyr) och slingkropp.js (slingornas kupor).
import * as THREE from "../three.module.min.js";

const V = (pts, n = 20) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n);
const cyl = (r1, r2, h, x, y, z, n = 16) => new THREE.CylinderGeometry(r1, r2, h, n).translate(x, y, z);
const lada = (b, h, d, x, y, z) => new THREE.BoxGeometry(b, h, d).translate(x, y, z);
const pinne = (a, b, r) => {   // rak kabel mellan två punkter
  const u = new THREE.Vector3(...a), v = new THREE.Vector3(...b).sub(u), l = v.length(), g = new THREE.BoxGeometry(r * 2, l, r * 2);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.divideScalar(l || 1)));
  return g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
};
const klot = (r, y) => { const ut = []; for (let i = 0; i <= 10; i++) { const a = Math.PI * (1 - i / 10); ut.push([Math.max(0, r * Math.sin(a)), y + r * Math.cos(a)]); } return ut; };

// slingornas kupor [radie, höjd], y = 0 mitt i kupan; topp = kabelns höjd, rak = kabeln är spänd (takfot)
export const SLINGPROFIL = {
  permanent: { rak: true, topp: 0.014, sockel: [[0.019, 0], [0.024, 0.002], [0.024, 0.012], [0.018, 0.016], [0, 0.016]], kupa: [[0, -0.005], [0.012, -0.004], [0.019, 0]] },
  glob: { topp: 0.076, sockel: [[0.012, 0.022], [0.0145, 0.026], [0.0145, 0.066], [0, 0.07]], kupa: klot(0.025, 0).slice(0, 10) },
};
const SMA = { gardin: 1, nat: 1, istapp: 1, gran: 1 };   // små lysdioder på tråd: i en slinga med egna punkter ritas de som "prick"
export const arSma = (kropp) => Object.prototype.hasOwnProperty.call(SMA, kropp || "");

// lysdioder (P) och trådar (T: [från, till]); pkt = diodens storlek
const diod = (P, pkt = 0.012) => P.map((p) => new THREE.OctahedronGeometry(pkt / 2).translate(...p));
const tradar = (T, pkt = 0.012) => T.map(([a, b]) => pinne(a, b, pkt * 0.12));
// lodräta trådar som hänger i en vågrät: langd(i) = trådens längd
function hang(len, n, antal, langd, topp, pkt) {
  const P = [], T = [[[-len / 2, topp, 0], [len / 2, topp, 0]]], L = Array.from({ length: n }, (_, i) => langd(i)), sum = L.reduce((a, b) => a + b, 0);
  L.forEach((l, i) => { const x = n === 1 ? 0 : -len / 2 + (i / (n - 1)) * len, m = Math.max(1, Math.round((antal * l) / sum)); T.push([[x, topp, 0], [x, topp - l, 0]]); for (let j = 1; j <= m; j++) P.push([x, topp - (l * j) / m, 0]); });
  return { k: tradar(T, pkt), l: diod(P, pkt) };
}
// plattor i xy-planet (på väggen), framsidan mot +z
const platta = (r, n, x, y, t, vrid) => new THREE.CylinderGeometry(r, r, t, n, 1, false, vrid).rotateX(Math.PI / 2).translate(x, y, t / 2);
const reflektor = (kant) => ({ d, h }) => ({
  k: [V([[d / 2, h * kant], [d * 0.36, h * 0.48], [0.018, h * 0.7], [0.0135, h * 0.74], [0.0135, h], [0, h]])],
  l: [V([[0, 0], [d * 0.36, h * 0.015], [d * 0.47, h * 0.07], [d / 2, h * kant]])],
});

// M = mått (m): d, h, len, seg. Ger { k: kropp, l: det som lyser }. y = 0 är underkanten
const ARMATUR = {
  "spot:infalld": { matt: { d: 0.09, h: 0.03 }, bygg: ({ d, h }) => ({ k: [V([[d * 0.35, 0.007], [d * 0.39, 0], [d * 0.49, 0], [d / 2, 0.003], [d * 0.44, 0.006], [d * 0.42, h], [0, h]], 24)], l: [V([[0, 0.006], [d * 0.36, 0.006]], 24)] }) },
  "panel:pendel": { matt: { d: 0.36, h: 0.9 }, bygg: ({ d, h }) => { const s = Math.min(h * 0.4, d * 0.55), r = d / 2;
    return { k: [V([[r, 0], [r * 0.96, s * 0.3], [r * 0.72, s * 0.68], [r * 0.3, s * 0.95], [0.02, s], [0, s]], 28), cyl(0.004, 0.004, h - s, 0, (h + s) / 2, 0, 6), cyl(0.045, 0.05, 0.025, 0, h - 0.0125, 0)], l: [V([[0, s * 0.1], [r * 0.95, s * 0.12]], 28)] }; } },
  "panel:fyrkant": { matt: { d: 0.4, h: 0.06 }, bygg: ({ d, h }) => ({ k: [lada(d, h * 0.6, d, 0, h * 0.7, 0)], l: [lada(d * 0.94, h * 0.4, d * 0.94, 0, h * 0.2, 0)] }) },
  "panel:rund": { matt: { d: 0.4, h: 0.07 }, bygg: ({ d, h }) => ({ k: [cyl(d / 2, d / 2, h * 0.6, 0, h * 0.7, 0, 32)], l: [cyl(d * 0.47, d * 0.45, h * 0.4, 0, h * 0.2, 0, 32)] }) },
  "panel:hexa": { matt: { d: 0.9, h: 0.6 }, vagg: 1, bygg: ({ d, h }) => {   // sju sexkanter i en klunga
    const r = Math.min(d / 4.6, h / 5.2), a = r * Math.sqrt(3), P = [[0, 0], ...[0, 1, 2, 3, 4, 5].map((i) => [a * Math.cos(i * Math.PI / 3), a * Math.sin(i * Math.PI / 3)])];
    return { k: P.map(([x, y]) => platta(r * 0.96, 6, x, y, 0.01, 0)), l: P.map(([x, y]) => platta(r * 0.9, 6, x, y, 0.016, 0)) }; } },
  "panel:triangel": { matt: { d: 0.9, h: 0.5 }, vagg: 1, bygg: ({ d }) => {   // sex trianglar i rad, varannan upp och ner
    const s = d / 3.5, r = s / Math.sqrt(3), P = [0, 1, 2, 3, 4, 5].map((i) => [(i - 2.5) * s / 2, i % 2 ? r / 2 : 0, i % 2 ? 0 : Math.PI]);
    return { k: P.map(([x, y, v]) => platta(r * 0.96, 3, x, y, 0.01, v)), l: P.map(([x, y, v]) => platta(r * 0.88, 3, x, y, 0.016, v)) }; } },
  "panel:pixel": { matt: { d: 0.32, h: 0.32 }, vagg: 1, bygg: ({ d, h }) => { const r = d * 0.04, n = 8, l = []; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) l.push(lada((d - 2 * r) / n * 0.9, (h - 2 * r) / n * 0.9, 0.02, -d / 2 + r + (i + 0.5) * (d - 2 * r) / n, r + (j + 0.5) * (h - 2 * r) / n, 0.01));
    return { k: [lada(d, r, 0.03, 0, r / 2, 0.015), lada(d, r, 0.03, 0, h - r / 2, 0.015), lada(r, h - 2 * r, 0.03, -d / 2 + r / 2, h / 2, 0.015), lada(r, h - 2 * r, 0.03, d / 2 - r / 2, h / 2, 0.015)], l }; } },
  "glodlampa:br30": { matt: { d: 0.095, h: 0.13 }, bygg: reflektor(0.22) },
  "glodlampa:par38": { matt: { d: 0.121, h: 0.133 }, bygg: reflektor(0.1) },
  "glodlampa:g25": { matt: { d: 0.08, h: 0.115 }, bygg: ({ d, h }) => ({ k: [V([[0.016, d * 0.93], [0.0135, d], [0.0135, h], [0, h]])], l: [V(klot(d / 2, d / 2))] }) },
  "glodlampa:st19": { matt: { d: 0.064, h: 0.14 }, bygg: ({ d, h }) => ({ k: [V([[0.016, h * 0.78], [0.0135, h * 0.8], [0.0135, h], [0, h]])], l: [V([[0, 0], [d * 0.22, h * 0.02], [d * 0.4, h * 0.09], [d / 2, h * 0.24], [d * 0.45, h * 0.42], [d * 0.32, h * 0.62], [0.016, h * 0.78]])] }) },
  "list:neon": { matt: { d: 0.014, h: 0.018 }, bygg: ({ len, d, h }) => ({ k: [lada(len, h * 0.4, d, 0, h * 0.2, 0)], l: [new THREE.CylinderGeometry(d / 2, d / 2, len, 10).rotateZ(Math.PI / 2).scale(1, (h * 1.2) / d, 1).translate(0, h * 0.4, 0)] }) },   // silikonslang på en bas
  "list:tvbak": { matt: { len: 1.2, d: 0.012, h: 0.68 }, vagg: 1, bredd: 0.32, bygg: ({ len, d, h, tj = 0.012 }) => ({   // list runt TV:ns baksida (omkretsen av en 16:9-ram), styrdosan nedtill
    k: [lada(Math.min(0.1, len / 4), Math.min(0.05, h / 5), d * 1.5, len * 0.2, h * 0.2, 0)],
    l: [lada(len, tj, d / 3, 0, h - tj / 2, 0), lada(len, tj, d / 3, 0, tj / 2, 0), lada(tj, h - 2 * tj, d / 3, -len / 2 + tj / 2, h / 2, 0), lada(tj, h - 2 * tj, d / 3, len / 2 - tj / 2, h / 2, 0)] }) },
  "golvlampa:uplighter": { matt: { d: 0.28, h: 1.7 }, bygg: ({ d, h }) => ({ k: [cyl(0.13, 0.14, 0.025, 0, 0.0125, 0, 24), cyl(0.012, 0.012, h - 0.12, 0, (h - 0.1) / 2, 0, 8), V([[0, h - 0.11], [d * 0.2, h - 0.1], [d * 0.42, h - 0.05], [d / 2, h]], 28)], l: [V([[d * 0.47, h - 0.012], [0, h - 0.012]], 28)] }) },
  "golvlampa:lykta": { matt: { d: 0.3, h: 1.2 }, bygg: ({ d, h }) => ({ k: [cyl(d * 0.5, d * 0.5, 0.02, 0, 0.01, 0, 24), cyl(d * 0.5, d * 0.5, 0.015, 0, h - 0.0075, 0, 24)], l: [cyl(d * 0.46, d * 0.46, h - 0.035, 0, (h + 0.005) / 2, 0, 24)] }) },
  "bordslampa:lykta": { matt: { d: 0.11, h: 0.24 }, bygg: ({ d, h }) => {   // LM-5f: bärbar lykta (campinglykta): fot, lysande cylinder, lock och bygel
    const b = h * 0.78, r = d / 2, k = [cyl(r, r, h * 0.1, 0, h * 0.05, 0, 24), cyl(r * 0.92, r, h * 0.08, 0, b + h * 0.04, 0, 24)];
    for (let i = 0; i < 6; i++) { const a0 = (i / 6) * Math.PI, a1 = ((i + 1) / 6) * Math.PI; k.push(pinne([Math.cos(a0) * r * 0.7, b + h * 0.08 + Math.sin(a0) * h * 0.13, 0], [Math.cos(a1) * r * 0.7, b + h * 0.08 + Math.sin(a1) * h * 0.13, 0], 0.004)); }
    return { k, l: [cyl(r * 0.86, r * 0.86, b - h * 0.1, 0, (b + h * 0.1) / 2, 0, 24)] }; } },
  "bordslampa:kupol": { matt: { d: 0.13, h: 0.2 }, bygg: ({ d, h }) => ({ k: [cyl(d * 0.46, d / 2, h * 0.2, 0, h * 0.1, 0, 28)], l: [V([[d * 0.46, h * 0.2], [d * 0.46, h * 0.62], [d * 0.4, h * 0.82], [d * 0.24, h * 0.96], [0, h]], 28)] }) },
  "skal:projektor": { matt: { d: 0.16, h: 0.15 }, bygg: ({ d, h }) => ({ k: [cyl(d * 0.36, d * 0.4, h * 0.1, 0, h * 0.05, 0, 24), V([[d * 0.3, h * 0.1], [d * 0.48, h * 0.3], [d / 2, h * 0.5], [d * 0.44, h * 0.74], [d * 0.3, h * 0.9]], 28)], l: [V([[d * 0.3, h * 0.9], [d * 0.18, h * 0.98], [0, h]], 28)] }) },
  "vagglampa:kub": { matt: { d: 0.1, h: 0.1 }, bygg: ({ d, h }) => ({ k: [lada(d, h * 0.88, d, 0, h / 2, 0)], l: [lada(d * 0.7, h * 0.06, d * 0.7, 0, h * 0.03, 0), lada(d * 0.7, h * 0.06, d * 0.7, 0, h * 0.97, 0)] }) },
  "vagglampa:linje": { matt: { d: 0.55, h: 0.05 }, bygg: ({ d, h }) => ({ k: [lada(d * 0.3, h * 1, 0.03, 0, h / 2, -0.04), lada(d, h * 0.35, 0.05, 0, h * 0.82, 0)], l: [lada(d * 0.97, h * 0.6, 0.044, 0, h * 0.34, 0)] }) },   // ljusramp över spegel eller bänk
  "utelampa:vagg": { matt: { d: 0.1, h: 0.2 }, bygg: ({ d, h }) => ({ k: [lada(d * 0.9, h * 0.6, 0.015, 0, h / 2, -d * 0.58), lada(d, h * 0.92, d, 0, h / 2, 0)], l: [lada(d * 0.75, h * 0.04, d * 0.75, 0, h * 0.02, 0), lada(d * 0.75, h * 0.04, d * 0.75, 0, h * 0.98, 0)] }) },   // lyser upp och ner
  "utelampa:stolpe": { matt: { d: 0.2, h: 1.6 }, bygg: ({ d, h }) => ({ k: [cyl(d * 0.5, d * 0.55, 0.03, 0, 0.015, 0), cyl(0.025, 0.03, h - 0.3, 0, (h - 0.3) / 2, 0, 12), cyl(d * 0.4, d * 0.25, 0.03, 0, h - 0.295, 0), cyl(0.01, d * 0.55, 0.07, 0, h - 0.035, 0)], l: [cyl(d * 0.46, d * 0.38, 0.21, 0, h - 0.175, 0)] }) },
  "utelampa:dack": { matt: { d: 0.06, h: 0.014 }, golv: 1, bygg: ({ d, h }) => ({ k: [V([[d / 2, 0], [d / 2, h * 0.6], [d * 0.36, h * 0.9]], 24)], l: [V([[d * 0.36, h * 0.85], [0, h]], 24)] }) },
  "slinga:gardin": { matt: { len: 1.5, h: 2, seg: 120 }, tak: 1, bygg: ({ len, h, seg, pkt }) => hang(len, Math.max(2, Math.min(40, Math.round(Math.sqrt(seg * len / h)))), seg, () => h, h, pkt) },
  "slinga:istapp": { matt: { len: 5, h: 0.7, seg: 120 }, tak: 1, bygg: ({ len, h, seg, pkt }) => hang(len, Math.max(3, Math.min(150, Math.round(len / (pkt ? 0.4 : 0.15)))), seg, (i) => h * [0.45, 0.8, 0.55, 1, 0.35][i % 5], h, pkt) },
  "slinga:nat": { matt: { len: 1.8, h: 1.2, seg: 96 }, tak: 1, bygg: ({ len, h, seg, pkt }) => {
    const nx = Math.max(2, Math.round(Math.sqrt(seg * len / h))), ny = Math.max(2, Math.round(seg / nx)), X = (i) => -len / 2 + (i / (nx - 1)) * len, Y = (j) => (j / (ny - 1)) * h, P = [], T = [];
    for (let i = 0; i < nx; i++) { T.push([[X(i), 0, 0], [X(i), h, 0]]); for (let j = 0; j < ny; j++) P.push([X(i), Y(j), 0]); }
    for (let j = 0; j < ny; j++) T.push([[-len / 2, Y(j), 0], [len / 2, Y(j), 0]]);
    return { k: tradar(T, pkt), l: diod(P, pkt) }; } },
  "slinga:gran": { matt: { len: 0.9, h: 1.8, seg: 130 }, golv: 1, bredd: 0.5, bygg: ({ len, h, seg, pkt }) => {   // kon av ljustrådar från toppen av en stång
    const n = 12, m = Math.max(2, Math.round(seg / n)), P = [], T = [[[0, 0, 0], [0, h, 0]]];
    for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI, f = [Math.cos(a) * len / 2, 0, Math.sin(a) * len / 2]; T.push([[0, h, 0], f]); for (let j = 1; j <= m; j++) P.push([f[0] * j / m, h * (1 - j / m), f[2] * j / m]); }
    return { k: tradar(T, pkt), l: diod(P, pkt) }; } },
};
const hitta = (fam, kropp) => { const n = fam + ":" + kropp; return kropp && Object.prototype.hasOwnProperty.call(ARMATUR, n) ? ARMATUR[n] : null; };
export const variant = (fam, kropp) => { const A = hitta(fam, kropp); return A && A.bygg; };
// sortens egna mått; len = katalogens längd. TV-listens längd är varvet runt TV:n och granens är höjden: bredden räknas ur den
export function variantMatt(fam, kropp, len) {
  const A = hitta(fam, kropp); if (!A) return Number.isFinite(len) ? { len } : {};
  const m = Object.assign({}, A.matt);
  if (Number.isFinite(len)) { const b = A.bredd ? len * A.bredd : len; if (A.bredd) m.h = (m.h * b) / m.len; m.len = b; }
  return m;
}
// mitthöjden (m över golvet) för varianter som sitter på ett annat ställe än familjen, annars null
export function variantHojd(fam, kropp, h, ute, tak) {
  const A = hitta(fam, kropp); if (!A) return null;
  if (A.golv || kropp === "stolpe") return 0.02 + h / 2;
  if (A.vagg) return kropp === "tvbak" ? 1.1 : 1.5;
  if (A.tak) return Math.max(h / 2, (ute ? 2.4 : tak - 0.1) - h / 2);
  return (kropp === "infalld" || kropp === "pendel") && !ute ? tak - h / 2 : null;
}
// utelampornas kroppar (utekropp.js FORM) har egna namn där katalogens ord redan betyder något annat
export const uteNamn = (fam, kropp) => ({ "marklampor:cylinder": "markcyl", "utespot:projektor": "uteproj" }[fam + ":" + kropp] || kropp);
