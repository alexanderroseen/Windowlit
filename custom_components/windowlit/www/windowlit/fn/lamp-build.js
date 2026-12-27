

import * as THREE from "../three.module.min.js";
import { FAMILIES, buildGeometry, modelRefRow, heightFor, loadShapes } from "./lamp-models.js";
import { FORM as STRING_SHAPE } from "./string-body.js";
import { FORM as OUTDOOR_SHAPE } from "./outdoor-body.js";
import { outdoorName, variant as ownVariant, variantHeight, variantMeasure as ownMeasure } from "./lamp-variants.js";
import { bent, validOnesCorner } from "./lamp-bend.js";
import { SPOT_ITEM, validBy } from "./plant-place.js";

export const LAMP_FIELD = ["nr", "seg", "level", "height", "corner", "ent", "by"];
export const LEVELS = { known: "Known shape", series: "Likely shape", guess: "The shape is unknown", selected: "The shape is chosen by you" };
export const MAX_LENGTH = 50, MAX_SEG = 500;
const NR = /^[^\s\u0000-\u001f<>"'`\\][^\u0000-\u001f<>"`\\�]{0,59}$/, ENT = /^(light|camera|alarm_control_panel|media_player|cover|lock|device_tracker|calendar|switch|climate|vacuum|lawn_mower|binary_sensor|sensor|valve|fan|humidifier|water_heater)\.[a-z0-9_]{1,200}$/;
const integer = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
export const validNr = (v) => typeof v === "string" && NR.test(v);

/* Where a ground source heat pump takes its heat, on the pump itself: { kind: "borehole", count, depth } or { kind: "loop", length }, metres. depth and length are only there when somebody has said them.
   x, z: moved there by hand, otherwise fn/ground-heat.js finds the place. No field: nobody has chosen, and nothing is drawn. */
export const GROUND_LIMIT = { count: [1, 10], depth: [10, 500], length: [10, 3000] };
export function validGround(g) {
  if (!g || typeof g !== "object" || Array.isArray(g) || !["borehole", "loop"].includes(g.kind)) return false;
  const own = g.kind === "borehole" ? ["count", "depth"] : ["length"], place = (v) => Number.isFinite(v) && Math.abs(v) <= 500;
  if (Object.keys(g).some((k) => !["kind", "x", "z", ...own].includes(k)) || ("x" in g) !== ("z" in g) || ("x" in g && !(place(g.x) && place(g.z)))) return false;
  return own.every((k) => (k in g ? integer(g[k], ...GROUND_LIMIT[k]) : k !== "count"));
}

export function validOnesLampField(x, lighting, lm) {
  if ("ent" in x && !(lighting && typeof x.ent === "string" && ENT.test(x.ent))) return "faulty link to a lamp";
  if ("by" in x && !(SPOT_ITEM.has(x.type) && validBy(x.by))) return "invalid plant to follow";
  if (!lm) return LAMP_FIELD.some((k) => k !== "ent" && k !== "by" && k in x) ? "unknown field" : true;
  if ("nr" in x && !validNr(x.nr)) return "invalid model number";
  if ("seg" in x && !integer(x.seg, 1, MAX_SEG)) return "the number of lamps is not 1–500";
  if ("level" in x && !Object.prototype.hasOwnProperty.call(LEVELS, x.level)) return "unknown safety for the shape";
  if ("height" in x && !(Number.isFinite(x.height) && x.height >= 0 && x.height <= 2000)) return "height is not 0–2000 cm";
  if ("corner" in x && !(LM_TYPES[x.type] && LM_TYPES[x.type].line && x.seg !== 1 && validOnesCorner(x.corner))) return "the lamp's corners are invalid";
  return true;
}

/* A placed lamp whose number is only in the catalogue has to wait for the small file with the shapes, or it is drawn as the basic shape of its family. */
export const shapesFor = (layer) => (Object.values(layer || {}).some((f) => f && LM_TYPES[f.type] && validNr(f.nr) && !modelRefRow(f.nr)) ? loadShapes() : null);

const MODE = { floor: "floor", mark: "floor", surface: "surface" };
export const LM_TYPES = {};
for (const [fam, F] of Object.entries(FAMILIES)) LM_TYPES["lm_" + fam] = {
  nameLabel: F.nameLabel, group: "Lamp models", m: [10, 10, 10], f: ["#efeadb", "#1b1c1e"], template: "lm", modeKey: MODE[F.var] || "height", lm: fam,
  line: !!F.line, outdoor: F.var === "mark" || fam === "outdoorLamp", circular: !F.line && !/^(lightBar|wallLamp|outdoorLamp)$/.test(fam), count: !!F.seg,
};

/* The drawings in lamp-variants.js are filed under older words for some families and shapes; the catalogue uses the English ones. Both are found here. */
const FAMILY_WORD = { lightBulb: "glodlampa", floorLamp: "golvlampa", tableLamp: "bordslampa", shell: "skal", wallLamp: "vagglampa", outdoorLamp: "utelampa", lightString: "slinga", groundLamps: "marklampor", outdoorSpot: "utespot" };
const SHAPE_WORD = { pendant: "pendel", triangle: "triangel", line: "linje", wall: "vagg", deck: "dack", curtain: "gardin", network: "nat", spruce: "gran", cube: "kub", lantern: "lykta", circular: "rund" };
const filed = (fam, body) => {
  if (!body) return null;
  for (const f of [FAMILY_WORD[fam], fam]) for (const b of [SHAPE_WORD[body], body]) if (f && b && ownVariant(f, b)) return [f, b];
  return null;
};
const own = (o, k) => (k && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null);

/* Shapes that are only drawn here. A drawing with the same name in lamp-variants.js goes first. */
const box = (b, h, d, x, y, z) => new THREE.BoxGeometry(b, h, d).translate(x, y, z);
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
const DRAWN = {
  /* Seven panels of 220 x 190 x 19 mm with a line of light along each arm. */
  "panel:yShape": { measure: { d: 1.257, h: 0.72 }, height: () => 1.5, build: () => ({ k: arms(0.02, 0.016, 0.008, 0, ARM), l: arms(0.006, 0.003, 0.0175, 0.012, ARM - 0.006) }) },
  "lightString:sphereNet": { measure: { len: 0.9, h: 0.768, seg: 160 }, height: (h) => 0.02 + h / 2, build: ({ len, seg, pkt = 0.014 }) => { const { P, T } = ball(len / 2 - pkt / 2, Math.max(8, seg)); return { k: T.map(([a, c]) => thread(a, c, pkt * 0.14)), l: P.map((p) => new THREE.TetrahedronGeometry(pkt / 2).translate(...p)) }; } },
  /* Five blades, 52 inches across, with a round light below and a ring of light above. The height is estimated from the picture. */
  "panel:ceilingFan": { measure: { d: 1.32, h: 0.46 }, height: (h, outdoor, roof) => (outdoor ? 2.4 : roof) - h / 2, build: ({ d, h }) => ({
    k: [disc(d * 0.055, d * 0.055, h * 0.15, h * 0.925), disc(0.012, 0.012, h * 0.35, h * 0.69, 8), disc(d * 0.115, d * 0.115, h * 0.2, h * 0.2), ...[0, 1, 2, 3, 4].map((i) => new THREE.BoxGeometry(d * 0.4, 0.008, d * 0.095).rotateX(0.2).translate(d * 0.3, h * 0.3, 0).rotateY((i * 2 * Math.PI) / 5))],
    l: [disc(d * 0.1, d * 0.108, h * 0.1, h * 0.05), disc(d * 0.05, d * 0.095, h * 0.2, h * 0.42)] }) },
  /* A ring of light, 51 cm across, round a small fan with five blades. The height is estimated from the picture. */
  "panel:ringFan": { measure: { d: 0.508, h: 0.2 }, height: (h, outdoor, roof) => (outdoor ? 2.4 : roof) - h / 2, build: ({ d, h }) => { const R = d / 2, r = R * 0.81, q = h * 0.24; return {
    k: [lathe([[R, q * 0.28], [R, q * 0.76]], 32), lathe([[r, q * 0.76], [r, q * 0.28]], 32), disc(R * 0.4, R * 0.4, h * 0.4, h * 0.8), disc(R * 0.17, R * 0.17, h * 0.5, h * 0.35, 16), ...[0, 1, 2, 3, 4].map((i) => new THREE.BoxGeometry(R * 0.6, 0.004, R * 0.3).rotateX(0.45).translate(R * 0.44, h * 0.2, 0).rotateY((i * 2 * Math.PI) / 5)), ...[0, 1, 2].map((i) => thread([R * 0.38, h * 0.66, 0], [R * 0.88, q * 0.7, 0], 0.005).rotateY((i * 2 * Math.PI) / 3))],
    l: [lathe([[r, q * 0.28], [r, 0], [R * 0.985, 0], [R, q * 0.28]], 32), lathe([[R, q * 0.76], [R * 0.985, q], [r, q], [r, q * 0.76]], 32)] }; } },
  /* Ten square panels, 80 x 80 x 30 mm with a domed front, turned 45 degrees and laid as in the review photo. */
  "panel:miniSquare": { measure: { d: 0.381, h: 0.324 }, height: () => 1.5, build: () => {
    const P = CROSS.map(([u, v]) => [(u + v) * STEP, (v - u) * STEP + 0.162]), s = PANEL / 2 - 0.001;
    return { k: P.map(([x, y]) => pillow(x, y, s, [[1, 0], [1, 0.01]])), l: P.map(([x, y]) => pillow(x, y, s, [[1, 0.01], [0.97, 0.022], [0.72, 0.029], [0, 0.03]])) };
  } },
  /* Small square housings with the lens facing down and a plate against the wall, 20 cm apart. The size of the housing is estimated from the picture. */
  "lightString:downlight": { measure: { len: 4.8, seg: 25, d: 0.034, h: 0.04 }, height: (h, outdoor, roof) => (outdoor ? 2.4 : roof - 0.02) - h / 2, build: ({ len, seg, alla }) => {
    const n = Math.max(1, seg), many = (alla || n) > 30, X = modes(len, n), k = n > 1 ? [box(len, 0.003, 0.008, 0, 0.0385, -0.012)] : [], l = [];
    for (const x of X) {
      k.push(box(0.03, 0.026, 0.03, x, 0.025, 0.002), box(0.032, 0.04, 0.003, x, 0.02, -0.0155));
      l.push(new THREE.CircleGeometry(0.0125, many ? 6 : 12).rotateX(Math.PI / 2).translate(x, 0.0115, 0.002));
    }
    return { k, l };
  } },
};
const drawn = (fam, body) => own(DRAWN, fam + ":" + body);
export const variant = (fam, body) => { const k = filed(fam, body), D = drawn(fam, body); return k ? ownVariant(...k) : D && D.build; };
export function variantMeasure(fam, body, len) {
  const k = filed(fam, body), D = drawn(fam, body);
  return k || !D ? ownMeasure(...(k || [fam, body]), len) : Object.assign({}, D.measure, Number.isFinite(len) ? { len } : {});
}
const shapeHeight = (fam, body, h, outdoor, roof) => { const k = filed(fam, body); return k ? variantHeight(...k, h, outdoor, roof) : drawn(fam, body).height(h, outdoor, roof); };
/* Shapes that stand for one lamp at a time along the line, so a corner can fall between two lamps. */
const single = (fam, body) => !variant(fam, body) || body === "downlight";

function modelRefMeasure(fam, nr) {
  const r = nr && modelRefRow(nr), M = Object.assign({}, FAMILIES[fam]);
  return r && r.fam === fam ? Object.assign(M, r.source ? {} : variantMeasure(fam, r.body), r) : M;
}
const lathe = (P, n) => new THREE.LatheGeometry(P.map(([r, y]) => new THREE.Vector2(r, y)), n);

function flat(g, out, x = 0) { const q = g.index ? g.toNonIndexed() : g, a = q.attributes.position.array; for (let i = 0; i < a.length; i += 3) out.push(a[i] + x, a[i + 1], a[i + 2]); if (q !== g) q.dispose(); g.dispose(); }
const drawer = (g) => { g.computeBoundingBox(); const q = g.boundingBox, s = q.getSize(new THREE.Vector3()), c = q.getCenter(new THREE.Vector3()); g.dispose(); return new THREE.BoxGeometry(s.x, s.y, s.z).translate(c.x, c.y, c.z); };
const modes = (len, n) => Array.from({ length: n }, (_, i) => (n === 1 ? 0 : -len / 2 + (i / (n - 1)) * len));
function trunk(x0, y0, x1, y1, r, out) {
  const g = new THREE.BoxGeometry(Math.hypot(x1 - x0, y1 - y0), r * 2, r * 2); g.rotateZ(Math.atan2(y1 - y0, x1 - x0)); g.translate((x0 + x1) / 2, (y0 + y1) / 2, 0); flat(g, out);
}
function lightString({ len, seg, body, alla }) {
  const F = own(STRING_SHAPE, body) || STRING_SHAPE.pear, a = [], b = [], n = Math.max(1, seg), N = alla || n, v = N > 60 ? 5 : 10, X = modes(len, n);
  const part = (P) => (N > 150 ? drawer(lathe(P, v)) : lathe(P, v));
  for (const x of X) { flat(part(F.shade), a, x); flat(part(F.plinth), b, x); }
  const pieces = n > 60 ? 1 : 4, step = n > 1 ? len / (n - 1) : 0, hingeSide = F.straight ? 0 : Math.min(0.16 * step, 0.16);
  for (let i = 1; i < n; i++) for (let j = 0; j < pieces; j++) { const t0 = j / pieces, t1 = (j + 1) / pieces; trunk(X[i - 1] + step * t0, F.peak - hingeSide * t0 * (1 - t0), X[i - 1] + step * t1, F.peak - hingeSide * t1 * (1 - t1), 0.0035, b); }
  return { a, b };
}
function outdoorRow({ len, seg, body, alla }) {
  const a = [], b = [];
  for (const x of modes(len, Math.max(1, seg))) {
    const F = OUTDOOR_SHAPE[body]();
    for (const [m, g, tilts] of F.parts) { if (tilts) { g.rotateX(F.tilt || 0); g.translate(0, F.fixed || 0, 0); } flat((alla || seg) > 40 ? drawer(g) : g, m === "light" ? a : b, x); }
  }
  return { a, b };
}
const PLINTH = { lightBulb: 0.27, spot: 0.4, crown: 0.22 }, LIGHT_FIRST = /^(outdoorLamp|bloom)$/;
function common(fam, M) {
  const v = variant(fam, M.body);
  if (v) { const { k, l } = v(M), a = [], b = []; for (const g of l) flat(g, a); for (const g of k) flat(g, b); return { a, b }; }
  const g = buildGeometry(fam, M), P = g.attributes.position.array, L = g.userData.lengthM || [P.length], a = [], b = [];
  g.computeBoundingBox(); const bb = g.boundingBox, share = PLINTH[M.body] || PLINTH[fam], limit = share ? bb.max.y - (bb.max.y - bb.min.y) * share : Infinity;
  const last = L.length - 1, light = LIGHT_FIRST.test(M.body || fam) ? 0 : last; let o = 0;
  L.forEach((l, i) => { for (let q = o; q < o + l; q += 9) { const out = i !== light || (P[q + 1] + P[q + 4] + P[q + 7]) / 3 > limit ? b : a; for (let r = 0; r < 9; r++) out.push(P[q + r]); } o += l; });
  g.dispose(); return { a, b };
}

const memory = new Map();
function form(fam, M) {
  const k = [fam, M.body || "", M.d, M.h, M.line ? M.len.toFixed(2) : "", M.seg || "", M.pkt || "", M.alla || ""].join("|"); let r = memory.get(k); if (r) return r;
  const un = [fam, FAMILY_WORD[fam]].map((f) => outdoorName(f, M.body)).find((n) => own(OUTDOOR_SHAPE, n));
  r = variant(fam, M.body) ? common(fam, M) : fam === "lightString" ? lightString(M) : M.line && fam !== "list" ? outdoorRow(Object.assign({}, M, { body: un || (fam === "outdoorSpot" ? "spot" : "mark") })) : common(fam, M);
  const B = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const l of [r.a, r.b]) for (let i = 0; i < l.length; i++) { const c = i % 3; if (l[i] < B[c]) B[c] = l[i]; if (l[i] > B[c + 3]) B[c + 3] = l[i]; }
  r.box = B; if (memory.size > 12) memory.delete(memory.keys().next().value); memory.set(k, r); return r;
}
const cm1 = (m) => Math.max(0.5, Math.round(m * 1000) / 10);

export function standardMeasure(type, { nr, len, seg } = {}, earlier) {
  const fam = type.slice(3), M = earlier ? Object.assign({}, FAMILIES[fam], variantMeasure(fam, earlier), { body: earlier }) : modelRefMeasure(fam, nr);
  if (M.line) { if (Number.isFinite(len)) { Object.assign(M, variantMeasure(fam, M.body, len), seg ? {} : { seg: M.seg }); M.len = Math.min(MAX_LENGTH, Math.max(0.1, M.len)); } if (M.seg) M.seg = Math.min(MAX_SEG, Math.max(1, Math.round(seg || M.seg))); }
  const { box: B } = form(fam, M), m = [cm1(B[3] - B[0]), cm1(B[5] - B[2]), cm1(B[4] - B[1])];
  if (M.line && M.seg !== 1) m[0] = cm1(M.len);
  return { m, seg: M.seg };
}

/* A lamp that was saved before its model got the right shape keeps the shape its size was made for: "" is the basic shape of the family. */
const EARLIER = { miniSquare: ["", "fyrkant"], dot: ["", "pear"] };
function old(type, f) {
  const fam = type.slice(3), r = f.nr && modelRefRow(f.nr); if (!r || r.fam !== fam || !(variant(fam, r.body) || own(EARLIER, r.body))) return null;
  const equal = (m) => [1, 2].every((i) => Math.abs(m[i] - f.m[i]) < 0.06);
  if (equal(standardMeasure(type, { nr: f.nr }).m)) return null;
  const body = (own(EARLIER, r.body) || [""]).find((b) => equal(standardMeasure(type, { seg: f.seg, len: f.m[0] / 100 }, b).m));
  return body === undefined ? null : Object.assign({}, FAMILIES[fam], body ? { ...variantMeasure(fam, body), body } : {});
}

export function lampParts(type, f) {
  const fam = type.slice(3), M = old(type, f) || modelRefMeasure(fam, f.nr), [b, d, h] = f.m.map((v) => v / 100);
  if (f.corner) {
    const en = f.seg > 1 && single(fam, M.body);
    return bent(f, (m, seg) => lampParts(type, { ...f, corner: undefined, m, seg, alla: f.seg }), en && standardMeasure(type, { nr: f.nr, seg: 1 }).m, fam === "lightString");
  }
  if (f.seg) M.seg = f.seg;
  if (f.alla) M.alla = f.alla;
  if (M.line) M.len = Math.max(0.05, b);
  if (M.line && M.h > 0.1 && variant(fam, M.body)) M.h = Math.max(0.05, h);
  const r = form(fam, M), B = r.box, s = [b / (B[3] - B[0] || 1), h / (B[4] - B[1] || 1), d / (B[5] - B[2] || 1)], c = [(B[0] + B[3]) / 2, B[1], (B[2] + B[5]) / 2];
  const T = (l) => { const out = new Array(l.length); for (let i = 0; i < l.length; i++) out[i] = (l[i] - c[i % 3]) * s[i % 3]; return out; };
  return { a: T(r.a), b: T(r.b) };
}

export function standardHeight(type, m, outdoor, roof, nr) {
  const fam = type.slice(3), F = FAMILIES[fam], h = m[2] / 100, { body } = modelRefMeasure(fam, nr);
  if (variant(fam, body)) return Math.max(0, Math.round((((body === "pendant" && !outdoor ? roof - h / 2 : shapeHeight(fam, body, h, outdoor, roof)) ?? heightFor(fam, { h, body }, { outdoor, roof })) - h / 2) * 100));
  if (F.var === "roof" && !outdoor) return Math.max(0, Math.round((roof - h) * 100));
  return Math.max(0, Math.round((heightFor(type.slice(3), { h }, { outdoor, roof }) - h / 2) * 100));
}

const images = new Map(), F_UNDER = /^(spot:infalld|panel:(pendel|rund|fyrkant)|glodlampa:(br30|par38))$/;
export function thumbnail(fam, nr) {
  if (!FAMILIES[fam]) return "";
  const rad = nr && modelRefRow(nr), body = (rad && rad.fam === fam && rad.body) || "", k = fam + "|" + body; if (images.has(k)) return images.get(k);
  const M = Object.assign({}, FAMILIES[fam], body ? { d: rad.d || FAMILIES[fam].d, h: rad.h || FAMILIES[fam].h, body } : {});
  if (fam === "lightString" && !single(fam, body)) Object.assign(M, variantMeasure(fam, body), { pkt: 0.07, seg: 60 }, body === "istapp" ? { len: 1.6, seg: 24 } : {});
  else if (body === "tvbak") Object.assign(M, { len: 0.32, h: 0.18, d: 0.02, tj: 0.02 }); else if (body === "neon") Object.assign(M, { len: 0.16, d: 0.026, h: 0.034 });
  else if (body === "permanent") Object.assign(M, { len: 0.24, seg: 3 }); else if (fam === "lightString") Object.assign(M, body === "dot" ? { len: 0.1, seg: 5 } : { len: 0.36, seg: 4 }); else if (fam === "list") Object.assign(M, { len: 0.16, d: 0.03, h: 0.008 }); else if (M.line) Object.assign(M, { len: body === "spotlight" ? 0 : 0.3, seg: body === "spotlight" ? 1 : 3 });
  const { a, b } = form(fam, M), n = variant(fam, body) && F_UNDER.test((filed(fam, body) || []).join(":")) || body === "permanent" || body === "downlight" || body === "ceilingFan" || body === "ringFan" ? -0.6 : 0.35;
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
