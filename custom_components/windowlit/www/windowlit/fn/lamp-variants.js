

import * as THREE from "../three.module.min.js";

const V = (pts, n = 20) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n);
const cyl = (r1, r2, h, x, y, z, n = 16) => new THREE.CylinderGeometry(r1, r2, h, n).translate(x, y, z);
const drawer = (b, h, d, x, y, z) => new THREE.BoxGeometry(b, h, d).translate(x, y, z);
const stick = (a, b, r) => {
  const u = new THREE.Vector3(...a), v = new THREE.Vector3(...b).sub(u), l = v.length(), g = new THREE.BoxGeometry(r * 2, l, r * 2);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.divideScalar(l || 1)));
  return g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
};
const sphere = (r, y) => { const out = []; for (let i = 0; i <= 10; i++) { const a = Math.PI * (1 - i / 10); out.push([Math.max(0, r * Math.sin(a)), y + r * Math.cos(a)]); } return out; };

export const STRING_PROFILE = {
  permanent: { straight: true, peak: 0.014, plinth: [[0.019, 0], [0.024, 0.002], [0.024, 0.012], [0.018, 0.016], [0, 0.016]], shade: [[0, -0.005], [0.012, -0.004], [0.019, 0]] },
  glob: { peak: 0.076, plinth: [[0.012, 0.022], [0.0145, 0.026], [0.0145, 0.066], [0, 0.07]], shade: sphere(0.025, 0).slice(0, 10) },
};
const SMALL = { sphereNet: 1, curtain: 1, network: 1, istapp: 1, spruce: 1 };
export const isSmall = (body) => Object.prototype.hasOwnProperty.call(SMALL, body || "");

const diod = (P, pkt = 0.012) => P.map((p) => new THREE.OctahedronGeometry(pkt / 2).translate(...p));
const threads = (T, pkt = 0.012) => T.map(([a, b]) => stick(a, b, pkt * 0.12));

function hingeSide(len, n, count, lengthM, peak, pkt) {
  const P = [], T = [[[-len / 2, peak, 0], [len / 2, peak, 0]]], L = Array.from({ length: n }, (_, i) => lengthM(i)), sum = L.reduce((a, b) => a + b, 0);
  L.forEach((l, i) => { const x = n === 1 ? 0 : -len / 2 + (i / (n - 1)) * len, m = Math.max(1, Math.round((count * l) / sum)); T.push([[x, peak, 0], [x, peak - l, 0]]); for (let j = 1; j <= m; j++) P.push([x, peak - (l * j) / m, 0]); });
  return { k: threads(T, pkt), l: diod(P, pkt) };
}

const tile = (r, n, x, y, t, turn) => new THREE.CylinderGeometry(r, r, t, n, 1, false, turn).rotateX(Math.PI / 2).translate(x, y, t / 2);
const reflector = (edge) => ({ d, h }) => ({
  k: [V([[d / 2, h * edge], [d * 0.36, h * 0.48], [0.018, h * 0.7], [0.0135, h * 0.74], [0.0135, h], [0, h]])],
  l: [V([[0, 0], [d * 0.36, h * 0.015], [d * 0.47, h * 0.07], [d / 2, h * edge]])],
});

function pillow(x, y, s, rings) {
  const P = [], c = s * 0.62, r = s - c, out = [], n = 12;
  for (let i = 0; i < n; i++) { const q = Math.floor(i / 3), v = (q + (i % 3) / 2) * Math.PI / 2, m = (q + 0.5) * Math.PI / 2; P.push([c * Math.SQRT2 * Math.cos(m) + r * Math.cos(v), c * Math.SQRT2 * Math.sin(m) + r * Math.sin(v)]); }
  const at = ([k, z], i) => { const [a, b] = P[i % n]; return [x + ((a - b) * k) / Math.SQRT2, y + ((a + b) * k) / Math.SQRT2, z]; };
  for (let j = 1; j < rings.length; j++) for (let i = 0; i < n; i++) {
    const A = at(rings[j - 1], i), B = at(rings[j - 1], i + 1), C = at(rings[j], i + 1), D = at(rings[j], i);
    out.push(...A, ...B, ...C); if (rings[j][0]) out.push(...A, ...C, ...D);
  }
  return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(out, 3));
}
const PANEL = 0.08, STEP = PANEL / Math.SQRT2, CROSS = [[0, 0], [-2, 0], [-1, 0], [1, 0], [2, 0], [0, -2], [0, -1], [0, 1], [0, 2], [-1, -2]];

/* The centres and the direction (1 = one arm down, -1 = one arm up) of seven Y-shaped panels, joined arm to arm as on the box. */
const ARM = 0.12, Y_SIDE = ARM * Math.sqrt(3), Y_ROW = [[0, 0, 1], [1, 1, -1], [2, 0, 1], [3, 1, -1], [3, 3, 1], [4, 4, -1], [5, 3, 1]];
const arms = (b, d, z, from, to) => Y_ROW.flatMap(([i, j, s]) => [-90, 30, 150].map((v) => new THREE.BoxGeometry(to - from, b, d).translate((from + to) / 2, 0, z).rotateZ((v * s * Math.PI) / 180).translate((i - 2.5) * Y_SIDE, (j + 1) * ARM, 0)));
/* A net round a clipped bush: the lights sit in rings from the top down to 45 degrees below the middle. */
function ball(r, n) {
  const at = (v, u) => [r * Math.sin(v) * Math.cos(u), r * (Math.cos(v) + Math.SQRT1_2), r * Math.sin(v) * Math.sin(u)], low = Math.PI * 0.75, rings = Math.max(3, Math.round(Math.sqrt(n * 0.65))), P = [], T = [];
  const V = Array.from({ length: rings }, (_, i) => ((i + 1) / rings) * low), sum = V.reduce((s, v) => s + Math.sin(v), 0); let left = n, share = sum;
  V.forEach((v, i) => { const m = i === rings - 1 ? left : Math.round((left * Math.sin(v)) / share); share -= Math.sin(v); left -= m; for (let j = 0; j < m; j++) P.push(at(v, ((j + (i % 2) / 2) / m) * 2 * Math.PI)); });
  for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) T.push([at((j / 5) * low, (i / 4) * Math.PI), at(((j + 1) / 5) * low, (i / 4) * Math.PI)]);
  return { P, T };
}
const thread = (a, b, r) => { const u = new THREE.Vector3(...a), v = new THREE.Vector3(...b).sub(u), l = v.length(); return new THREE.CylinderGeometry(r, r, l, 3, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.divideScalar(l))).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); };
const disc = (r1, r2, h, y, n = 24) => new THREE.CylinderGeometry(r1, r2, h, n).translate(0, y, 0);

const FIXTURE = {
  /* Seven panels of 220 x 190 x 19 mm with a line of light along each arm. */
  "panel:yShape": { measure: { d: 1.257, h: 0.72 }, wall: 1, build: () => ({ k: arms(0.02, 0.016, 0.008, 0, ARM), l: arms(0.006, 0.003, 0.0175, 0.012, ARM - 0.006) }) },
  "lightString:sphereNet": { measure: { len: 0.9, h: 0.768, seg: 160 }, floor: 1, width: 1, build: ({ len, seg, pkt = 0.014 }) => { const { P, T } = ball(len / 2 - pkt / 2, Math.max(8, seg)); return { k: T.map(([a, c]) => thread(a, c, pkt * 0.14)), l: P.map((p) => new THREE.TetrahedronGeometry(pkt / 2).translate(...p)) }; } },
  /* Five blades, 52 inches across, with a round light below and a ring of light above. The height is estimated from the picture. */
  "panel:ceilingFan": { measure: { d: 1.32, h: 0.46 }, hung: 1, build: ({ d, h }) => ({
    k: [disc(d * 0.055, d * 0.055, h * 0.15, h * 0.925), disc(0.012, 0.012, h * 0.35, h * 0.69, 8), disc(d * 0.115, d * 0.115, h * 0.2, h * 0.2), ...[0, 1, 2, 3, 4].map((i) => new THREE.BoxGeometry(d * 0.4, 0.008, d * 0.095).rotateX(0.2).translate(d * 0.3, h * 0.3, 0).rotateY((i * 2 * Math.PI) / 5))],
    l: [disc(d * 0.1, d * 0.108, h * 0.1, h * 0.05), disc(d * 0.05, d * 0.095, h * 0.2, h * 0.42)] }) },
  /* A ring of light, 51 cm across, round a small fan with five blades. The height is estimated from the picture. */
  "panel:ringFan": { measure: { d: 0.508, h: 0.2 }, hung: 1, build: ({ d, h }) => { const R = d / 2, r = R * 0.81, q = h * 0.24; return {
    k: [V([[R, q * 0.28], [R, q * 0.76]], 32), V([[r, q * 0.76], [r, q * 0.28]], 32), disc(R * 0.4, R * 0.4, h * 0.4, h * 0.8), disc(R * 0.17, R * 0.17, h * 0.5, h * 0.35, 16), ...[0, 1, 2, 3, 4].map((i) => new THREE.BoxGeometry(R * 0.6, 0.004, R * 0.3).rotateX(0.45).translate(R * 0.44, h * 0.2, 0).rotateY((i * 2 * Math.PI) / 5)), ...[0, 1, 2].map((i) => stick([R * 0.38, h * 0.66, 0], [R * 0.88, q * 0.7, 0], 0.005).rotateY((i * 2 * Math.PI) / 3))],
    l: [V([[r, q * 0.28], [r, 0], [R * 0.985, 0], [R, q * 0.28]], 32), V([[R, q * 0.76], [R * 0.985, q], [r, q], [r, q * 0.76]], 32)] }; } },
  /* Ten square panels, 80 x 80 x 30 mm with a domed front, turned 45 degrees and laid as in the review photo. */
  "panel:miniSquare": { measure: { d: 0.381, h: 0.324 }, wall: 1, build: () => {
    const P = CROSS.map(([u, v]) => [(u + v) * STEP, (v - u) * STEP + 0.162]), s = PANEL / 2 - 0.001;
    return { k: P.map(([x, y]) => pillow(x, y, s, [[1, 0], [1, 0.01]])), l: P.map(([x, y]) => pillow(x, y, s, [[1, 0.01], [0.97, 0.022], [0.72, 0.029], [0, 0.03]])) };
  } },
  /* Small square housings with the lens facing down and a plate against the wall, 20 cm apart. The size of the housing is estimated from the picture. */
  "lightString:downlight": { measure: { len: 4.8, seg: 25, d: 0.034, h: 0.04 }, build: ({ len, seg, alla }) => {
    const n = Math.max(1, seg), many = (alla || n) > 30, X = Array.from({ length: n }, (_, i) => (n === 1 ? 0 : -len / 2 + (i / (n - 1)) * len)), k = n > 1 ? [drawer(len, 0.003, 0.008, 0, 0.0385, -0.012)] : [], l = [];
    for (const x of X) {
      k.push(drawer(0.03, 0.026, 0.03, x, 0.025, 0.002), drawer(0.032, 0.04, 0.003, x, 0.02, -0.0155));
      l.push(new THREE.CircleGeometry(0.0125, many ? 6 : 12).rotateX(Math.PI / 2).translate(x, 0.0115, 0.002));
    }
    return { k, l };
  } },
  "spot:infalld": { measure: { d: 0.09, h: 0.03 }, build: ({ d, h }) => ({ k: [V([[d * 0.35, 0.007], [d * 0.39, 0], [d * 0.49, 0], [d / 2, 0.003], [d * 0.44, 0.006], [d * 0.42, h], [0, h]], 24)], l: [V([[0, 0.006], [d * 0.36, 0.006]], 24)] }) },
  "panel:pendel": { measure: { d: 0.36, h: 0.9 }, build: ({ d, h }) => { const s = Math.min(h * 0.4, d * 0.55), r = d / 2;
    return { k: [V([[r, 0], [r * 0.96, s * 0.3], [r * 0.72, s * 0.68], [r * 0.3, s * 0.95], [0.02, s], [0, s]], 28), cyl(0.004, 0.004, h - s, 0, (h + s) / 2, 0, 6), cyl(0.045, 0.05, 0.025, 0, h - 0.0125, 0)], l: [V([[0, s * 0.1], [r * 0.95, s * 0.12]], 28)] }; } },
  "panel:fyrkant": { measure: { d: 0.4, h: 0.06 }, build: ({ d, h }) => ({ k: [drawer(d, h * 0.6, d, 0, h * 0.7, 0)], l: [drawer(d * 0.94, h * 0.4, d * 0.94, 0, h * 0.2, 0)] }) },
  "panel:rund": { measure: { d: 0.4, h: 0.07 }, build: ({ d, h }) => ({ k: [cyl(d / 2, d / 2, h * 0.6, 0, h * 0.7, 0, 32)], l: [cyl(d * 0.47, d * 0.45, h * 0.4, 0, h * 0.2, 0, 32)] }) },
  "panel:hexa": { measure: { d: 0.9, h: 0.6 }, wall: 1, build: ({ d, h }) => {
    const r = Math.min(d / 4.6, h / 5.2), a = r * Math.sqrt(3), P = [[0, 0], ...[0, 1, 2, 3, 4, 5].map((i) => [a * Math.cos(i * Math.PI / 3), a * Math.sin(i * Math.PI / 3)])];
    return { k: P.map(([x, y]) => tile(r * 0.96, 6, x, y, 0.01, 0)), l: P.map(([x, y]) => tile(r * 0.9, 6, x, y, 0.016, 0)) }; } },
  "panel:triangel": { measure: { d: 0.9, h: 0.5 }, wall: 1, build: ({ d }) => {
    const s = d / 3.5, r = s / Math.sqrt(3), P = [0, 1, 2, 3, 4, 5].map((i) => [(i - 2.5) * s / 2, i % 2 ? r / 2 : 0, i % 2 ? 0 : Math.PI]);
    return { k: P.map(([x, y, v]) => tile(r * 0.96, 3, x, y, 0.01, v)), l: P.map(([x, y, v]) => tile(r * 0.88, 3, x, y, 0.016, v)) }; } },
  "panel:pixel": { measure: { d: 0.32, h: 0.32 }, wall: 1, build: ({ d, h }) => { const r = d * 0.04, n = 8, l = []; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) l.push(drawer((d - 2 * r) / n * 0.9, (h - 2 * r) / n * 0.9, 0.02, -d / 2 + r + (i + 0.5) * (d - 2 * r) / n, r + (j + 0.5) * (h - 2 * r) / n, 0.01));
    return { k: [drawer(d, r, 0.03, 0, r / 2, 0.015), drawer(d, r, 0.03, 0, h - r / 2, 0.015), drawer(r, h - 2 * r, 0.03, -d / 2 + r / 2, h / 2, 0.015), drawer(r, h - 2 * r, 0.03, d / 2 - r / 2, h / 2, 0.015)], l }; } },
  "glodlampa:br30": { measure: { d: 0.095, h: 0.13 }, build: reflector(0.22) },
  "glodlampa:par38": { measure: { d: 0.121, h: 0.133 }, build: reflector(0.1) },
  "glodlampa:g25": { measure: { d: 0.08, h: 0.115 }, build: ({ d, h }) => ({ k: [V([[0.016, d * 0.93], [0.0135, d], [0.0135, h], [0, h]])], l: [V(sphere(d / 2, d / 2))] }) },
  "glodlampa:st19": { measure: { d: 0.064, h: 0.14 }, build: ({ d, h }) => ({ k: [V([[0.016, h * 0.78], [0.0135, h * 0.8], [0.0135, h], [0, h]])], l: [V([[0, 0], [d * 0.22, h * 0.02], [d * 0.4, h * 0.09], [d / 2, h * 0.24], [d * 0.45, h * 0.42], [d * 0.32, h * 0.62], [0.016, h * 0.78]])] }) },
  "list:neon": { measure: { d: 0.014, h: 0.018 }, build: ({ len, d, h }) => ({ k: [drawer(len, h * 0.4, d, 0, h * 0.2, 0)], l: [new THREE.CylinderGeometry(d / 2, d / 2, len, 10).rotateZ(Math.PI / 2).scale(1, (h * 1.2) / d, 1).translate(0, h * 0.4, 0)] }) },
  "list:tvbak": { measure: { len: 1.2, d: 0.012, h: 0.68 }, wall: 1, width: 0.32, build: ({ len, d, h, tj = 0.012 }) => ({
    k: [drawer(Math.min(0.1, len / 4), Math.min(0.05, h / 5), d * 1.5, len * 0.2, h * 0.2, 0)],
    l: [drawer(len, tj, d / 3, 0, h - tj / 2, 0), drawer(len, tj, d / 3, 0, tj / 2, 0), drawer(tj, h - 2 * tj, d / 3, -len / 2 + tj / 2, h / 2, 0), drawer(tj, h - 2 * tj, d / 3, len / 2 - tj / 2, h / 2, 0)] }) },
  "golvlampa:uplighter": { measure: { d: 0.28, h: 1.7 }, build: ({ d, h }) => ({ k: [cyl(0.13, 0.14, 0.025, 0, 0.0125, 0, 24), cyl(0.012, 0.012, h - 0.12, 0, (h - 0.1) / 2, 0, 8), V([[0, h - 0.11], [d * 0.2, h - 0.1], [d * 0.42, h - 0.05], [d / 2, h]], 28)], l: [V([[d * 0.47, h - 0.012], [0, h - 0.012]], 28)] }) },
  "golvlampa:lykta": { measure: { d: 0.3, h: 1.2 }, build: ({ d, h }) => ({ k: [cyl(d * 0.5, d * 0.5, 0.02, 0, 0.01, 0, 24), cyl(d * 0.5, d * 0.5, 0.015, 0, h - 0.0075, 0, 24)], l: [cyl(d * 0.46, d * 0.46, h - 0.035, 0, (h + 0.005) / 2, 0, 24)] }) },
  "bordslampa:lykta": { measure: { d: 0.11, h: 0.24 }, build: ({ d, h }) => {
    const b = h * 0.78, r = d / 2, k = [cyl(r, r, h * 0.1, 0, h * 0.05, 0, 24), cyl(r * 0.92, r, h * 0.08, 0, b + h * 0.04, 0, 24)];
    for (let i = 0; i < 6; i++) { const a0 = (i / 6) * Math.PI, a1 = ((i + 1) / 6) * Math.PI; k.push(stick([Math.cos(a0) * r * 0.7, b + h * 0.08 + Math.sin(a0) * h * 0.13, 0], [Math.cos(a1) * r * 0.7, b + h * 0.08 + Math.sin(a1) * h * 0.13, 0], 0.004)); }
    return { k, l: [cyl(r * 0.86, r * 0.86, b - h * 0.1, 0, (b + h * 0.1) / 2, 0, 24)] }; } },
  "bordslampa:kupol": { measure: { d: 0.13, h: 0.2 }, build: ({ d, h }) => ({ k: [cyl(d * 0.46, d / 2, h * 0.2, 0, h * 0.1, 0, 28)], l: [V([[d * 0.46, h * 0.2], [d * 0.46, h * 0.62], [d * 0.4, h * 0.82], [d * 0.24, h * 0.96], [0, h]], 28)] }) },
  "skal:projektor": { measure: { d: 0.16, h: 0.15 }, build: ({ d, h }) => ({ k: [cyl(d * 0.36, d * 0.4, h * 0.1, 0, h * 0.05, 0, 24), V([[d * 0.3, h * 0.1], [d * 0.48, h * 0.3], [d / 2, h * 0.5], [d * 0.44, h * 0.74], [d * 0.3, h * 0.9]], 28)], l: [V([[d * 0.3, h * 0.9], [d * 0.18, h * 0.98], [0, h]], 28)] }) },
  "vagglampa:kub": { measure: { d: 0.1, h: 0.1 }, build: ({ d, h }) => ({ k: [drawer(d, h * 0.88, d, 0, h / 2, 0)], l: [drawer(d * 0.7, h * 0.06, d * 0.7, 0, h * 0.03, 0), drawer(d * 0.7, h * 0.06, d * 0.7, 0, h * 0.97, 0)] }) },
  "vagglampa:linje": { measure: { d: 0.55, h: 0.05 }, build: ({ d, h }) => ({ k: [drawer(d * 0.3, h * 1, 0.03, 0, h / 2, -0.04), drawer(d, h * 0.35, 0.05, 0, h * 0.82, 0)], l: [drawer(d * 0.97, h * 0.6, 0.044, 0, h * 0.34, 0)] }) },
  "utelampa:vagg": { measure: { d: 0.1, h: 0.2 }, build: ({ d, h }) => ({ k: [drawer(d * 0.9, h * 0.6, 0.015, 0, h / 2, -d * 0.58), drawer(d, h * 0.92, d, 0, h / 2, 0)], l: [drawer(d * 0.75, h * 0.04, d * 0.75, 0, h * 0.02, 0), drawer(d * 0.75, h * 0.04, d * 0.75, 0, h * 0.98, 0)] }) },
  "utelampa:stolpe": { measure: { d: 0.2, h: 1.6 }, build: ({ d, h }) => ({ k: [cyl(d * 0.5, d * 0.55, 0.03, 0, 0.015, 0), cyl(0.025, 0.03, h - 0.3, 0, (h - 0.3) / 2, 0, 12), cyl(d * 0.4, d * 0.25, 0.03, 0, h - 0.295, 0), cyl(0.01, d * 0.55, 0.07, 0, h - 0.035, 0)], l: [cyl(d * 0.46, d * 0.38, 0.21, 0, h - 0.175, 0)] }) },
  "utelampa:dack": { measure: { d: 0.06, h: 0.014 }, floor: 1, build: ({ d, h }) => ({ k: [V([[d / 2, 0], [d / 2, h * 0.6], [d * 0.36, h * 0.9]], 24)], l: [V([[d * 0.36, h * 0.85], [0, h]], 24)] }) },
  "slinga:gardin": { measure: { len: 1.5, h: 2, seg: 120 }, roof: 1, build: ({ len, h, seg, pkt }) => hingeSide(len, Math.max(2, Math.min(40, Math.round(Math.sqrt(seg * len / h)))), seg, () => h, h, pkt) },
  "slinga:istapp": { measure: { len: 5, h: 0.7, seg: 120 }, roof: 1, build: ({ len, h, seg, pkt }) => hingeSide(len, Math.max(3, Math.min(150, Math.round(len / (pkt ? 0.4 : 0.15)))), seg, (i) => h * [0.45, 0.8, 0.55, 1, 0.35][i % 5], h, pkt) },
  "slinga:nat": { measure: { len: 1.8, h: 1.2, seg: 96 }, roof: 1, build: ({ len, h, seg, pkt }) => {
    const nx = Math.max(2, Math.round(Math.sqrt(seg * len / h))), fresh = Math.max(2, Math.round(seg / nx)), X = (i) => -len / 2 + (i / (nx - 1)) * len, Y = (j) => (j / (fresh - 1)) * h, P = [], T = [];
    for (let i = 0; i < nx; i++) { T.push([[X(i), 0, 0], [X(i), h, 0]]); for (let j = 0; j < fresh; j++) P.push([X(i), Y(j), 0]); }
    for (let j = 0; j < fresh; j++) T.push([[-len / 2, Y(j), 0], [len / 2, Y(j), 0]]);
    return { k: threads(T, pkt), l: diod(P, pkt) }; } },
  "slinga:gran": { measure: { len: 0.9, h: 1.8, seg: 130 }, floor: 1, width: 0.5, build: ({ len, h, seg, pkt }) => {
    const n = 12, m = Math.max(2, Math.round(seg / n)), P = [], T = [[[0, 0, 0], [0, h, 0]]];
    for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI, f = [Math.cos(a) * len / 2, 0, Math.sin(a) * len / 2]; T.push([[0, h, 0], f]); for (let j = 1; j <= m; j++) P.push([f[0] * j / m, h * (1 - j / m), f[2] * j / m]); }
    return { k: threads(T, pkt), l: diod(P, pkt) }; } },
};
/* The shapes above are filed under older words for some families and shapes; the catalogue uses the English ones. Both are found. */
const FAMILY_WORD = { lightBulb: "glodlampa", floorLamp: "golvlampa", tableLamp: "bordslampa", shell: "skal", wallLamp: "vagglampa", outdoorLamp: "utelampa", lightString: "slinga", groundLamps: "marklampor", outdoorSpot: "utespot" };
const SHAPE_WORD = { pendant: "pendel", triangle: "triangel", line: "linje", wall: "vagg", deck: "dack", curtain: "gardin", network: "nat", spruce: "gran", cube: "kub", lantern: "lykta", circular: "rund" };
const find = (fam, body) => {
  if (!body) return null;
  for (const f of [fam, FAMILY_WORD[fam]]) for (const b of [body, SHAPE_WORD[body]]) if (Object.prototype.hasOwnProperty.call(FIXTURE, f + ":" + b)) return FIXTURE[f + ":" + b];
  return null;
};
export const variant = (fam, body) => { const A = find(fam, body); return A && A.build; };

export function variantMeasure(fam, body, len) {
  const A = find(fam, body); if (!A) return Object.assign(body === "dot" ? { d: 0.01 } : {}, Number.isFinite(len) ? { len } : {});
  const m = Object.assign({}, A.measure);
  if (Number.isFinite(len)) { const b = A.width ? len * A.width : len; if (A.width) m.h = (m.h * b) / m.len; m.len = b; }
  return m;
}

export function variantHeight(fam, body, h, outdoor, roof) {
  const A = find(fam, body); if (!A) return null;
  if (A.floor || body === "stolpe") return 0.02 + h / 2;
  if (A.wall) return body === "tvbak" ? 1.1 : 1.5;
  if (A.roof) return Math.max(h / 2, (outdoor ? 2.4 : roof - 0.1) - h / 2);
  if (A.hung) return (outdoor ? 2.4 : roof) - h / 2;
  if (body === "downlight") return (outdoor ? 2.4 : roof - 0.02) - h / 2;
  return (body === "infalld" || body === "pendant") && !outdoor ? roof - h / 2 : null;
}

export const outdoorName = (fam, body) => ({ "marklampor:cylinder": "groundCyl", "utespot:projektor": "outdoorProj" }[(FAMILY_WORD[fam] || fam) + ":" + body] || body);
