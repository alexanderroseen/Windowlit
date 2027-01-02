// The bus as it looks from close by: windows to see through with seats and light inside, doors that open at the stop, wheels that roll, lamps and the line over the windscreen. It drives along x, and z is the side.
// The parts that never move against each other are one mesh per material, so that it costs fewer draw calls than a bus of plain boxes: 18 for the whole of it.
import { THREE, character } from "../overview.js";
import { mergeStill } from "./merge-still.js";

const L = 12, B = 2.55, R = 0.28, WALL = 0.06, LOW = 0.3, SILL = 1.22, LINTEL = 2.46, TOP = 2.98, WHEEL = 0.5, { PI } = Math;
export const AXLES = [L / 2 - 2.7, -L / 2 + 3.1], DOORS = [[L / 2 - 1.05, 1.24], [-0.2, 1.3]];   // [middle, width]
const ARCH = 0.62, DOOR_LOW = 0.36, DOOR_TOP = 2.5, SLIDE = 0.94;   // the part of its own width that a leaf goes to the side
const EDGES = [-5.6, -4.45, -3.0, -1.0, 0.6, 2.15, 4.15, 5.62], POST = 0.1;

/** The side of the bus with holes for the windows, and for the doors where they are. */
function sideShape(doors) {
  const s = new THREE.Shape(), a = -L / 2 + R, b = L / 2 - R; s.moveTo(a, LOW);
  const cuts = [...AXLES.map((x) => ({ x, arch: true })), ...(doors ? DOORS.map(([x, w]) => ({ x, w })) : [])].sort((p, q) => p.x - q.x);
  for (const c of cuts) {
    if (c.arch) { const half = Math.sqrt(ARCH ** 2 - (WHEEL - LOW) ** 2), t = Math.asin((LOW - WHEEL) / ARCH); s.lineTo(c.x - half, LOW); s.absarc(c.x, WHEEL, ARCH, PI - t, t, true); }
    else { s.lineTo(c.x - c.w / 2, LOW); s.lineTo(c.x - c.w / 2, DOOR_TOP); s.lineTo(c.x + c.w / 2, DOOR_TOP); s.lineTo(c.x + c.w / 2, LOW); }
  }
  s.lineTo(b, LOW); s.lineTo(b, TOP); s.lineTo(a, TOP); s.closePath();
  for (const [x0, x1] of panes(doors)) { const h = new THREE.Path(); h.moveTo(x0, SILL); h.lineTo(x0, LINTEL); h.lineTo(x1, LINTEL); h.lineTo(x1, SILL); h.closePath(); s.holes.push(h); }
  return s;
}
/** The windows of one side, [from, to]. A door takes its part of them. */
export function panes(doors) {
  let l = EDGES.slice(1).map((x, i) => [EDGES[i] + POST / 2, x - POST / 2]);
  if (doors) for (const [x, w] of DOORS) { const a = x - w / 2 - POST, b = x + w / 2 + POST; l = l.flatMap(([p, q]) => (q <= a || p >= b ? [[p, q]] : [[p, Math.min(q, a)], [Math.max(p, b), q]])); }
  return l.filter(([p, q]) => q - p > 0.25);
}

/** o: { colour, text, way: 1 | -1 (the side of the pavement), shadow }. The group carries what bus.js turns on: front, nm (light inside), lamps, doors, axles. */
export function busModel({ colour, text = "", way = 1, shadow = false }) {
  const g = new THREE.Group(); g.name = "buss_fordon";
  const m = (c, e = 0, more = {}) => new THREE.MeshLambertMaterial({ color: c, emissive: e, ...more });
  const paint = m(colour, new THREE.Color(colour).multiplyScalar(0.3)), black = m(0x16181c), gray = m(0xa6abb0), inside = m(0x5b6b86, 0x9c8f78), floor = m(0x3a3f46, 0x7a6c54), pole = m(0xd9a520, 0x9a7414), strip = m(0xfff6e2, 0xffe6b8);
  const glass = m(0x26323c, 0x3a2c18, { transparent: true, opacity: 0.38, depthWrite: false }), head = m(0xdfe4e8, 0xfff3d6), tail = m(0x6a1212, 0xff2a1a);
  const add = (geo, mat, x = 0, y = 0, z = 0, into = g) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); into.add(o); return o; };
  const box = (w, h, d, mat, x, y, z, into) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, into);
  const plan = (inset, low, high, mat) => {   // a flat part with the rounded corners of the bus
    const a = L / 2 - inset, b = B / 2 - inset, r = R - inset, s = new THREE.Shape(); s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.absarc(a - r, -b + r, r, -PI / 2, 0); s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, PI / 2); s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, PI / 2, PI); s.lineTo(-a, -b + r); s.absarc(-a + r, -b + r, r, PI, 1.5 * PI);
    return add(new THREE.ExtrudeGeometry(s, { depth: high - low, bevelEnabled: false, curveSegments: 5 }).rotateX(PI / 2), mat, 0, high);
  };
  // the body
  for (const z of [-1, 1]) { const o = add(new THREE.ExtrudeGeometry(sideShape(z === way), { depth: WALL, bevelEnabled: false, curveSegments: 12 }), paint, 0, 0, z > 0 ? B / 2 - WALL : -B / 2); o.castShadow = shadow; }
  plan(0, TOP, TOP + 0.07, paint).castShadow = shadow; plan(0.12, TOP + 0.07, TOP + 0.11, paint).castShadow = shadow; plan(WALL + 0.01, LOW + 0.02, 0.36, black); plan(WALL + 0.02, 0.36, 0.38, floor);
  const corner = (x, z, low, high, mat) => add(new THREE.CylinderGeometry(R, R, high - low, 6, 1, true, x > 0 ? (z > 0 ? 0 : PI / 2) : (z > 0 ? 1.5 * PI : PI), PI / 2), mat, x * (L / 2 - R), (low + high) / 2, z * (B / 2 - R));
  const wide = B - 2 * R, end = (x, low, high, mat) => box(0.05, high - low, wide, mat, x * (L / 2 - 0.025), (low + high) / 2, 0);
  for (const z of [-1, 1]) { corner(1, z, LOW, 1.02, paint); corner(1, z, 1.02, 2.52, glass); corner(1, z, 2.52, TOP, paint); corner(-1, z, LOW, TOP, paint); }
  end(1, LOW, 1.02, paint); end(1, 1.02, 2.52, glass); end(1, 2.52, TOP, black); end(-1, LOW, 1.5, paint); end(-1, 1.5, LINTEL, glass); end(-1, LINTEL, TOP, paint);
  // the windscreen: two panes, wipers, and the mirrors beside it
  box(0.06, 1.5, 0.05, black, L / 2 - 0.02, 1.77, 0); for (const z of [-0.55, 0.45]) box(0.02, 0.03, 0.7, black, L / 2 + 0.015, 1.1, z).rotation.x = 0.16;
  for (const z of [-1, 1]) { box(0.05, 0.05, 0.3, black, L / 2 - 0.1, 2.5, z * (B / 2 + 0.1)); box(0.07, 0.42, 0.22, black, L / 2 - 0.05, 2.25, z * (B / 2 + 0.2)); }
  for (const x of [1, -1]) box(0.06, 0.16, wide, black, x * (L / 2 + 0.01), 0.42, 0);   // bumpers
  box(4.2, 0.26, 1.8, gray, -2.2, TOP + 0.22, 0); box(1.3, 0.16, 1.2, gray, 3, TOP + 0.17, 0);
  for (const z of [-1, 1]) for (const [a, b] of panes(z === way)) box(b - a, LINTEL - SILL, 0.02, glass, (a + b) / 2, (SILL + LINTEL) / 2, z * (B / 2 - WALL / 2));
  for (const x of AXLES) for (const z of [-1, 1]) { box(1.3, 0.82, 0.03, black, x, 0.74, z * (B / 2 - 0.42)); box(1.3, 0.03, 0.34, black, x, 1.14, z * (B / 2 - 0.24)); }   // the wheel houses: nobody looks in over a wheel
  // inside: a light floor, seats in pairs on both sides of the aisle, the driver's place, poles and two strips of light
  for (let x = -5.2; x < 3; x += 0.82) for (const z of [-1, 1]) {
    if (z === way && Math.abs(x - DOORS[1][0]) < 1.05) continue;   // room to step in
    box(0.44, 0.1, 0.92, inside, x, 0.86, z * 0.72); box(0.09, 0.72, 0.92, inside, x - 0.24, 1.2, z * 0.72); box(0.3, 0.46, 0.7, black, x, 0.6, z * 0.72);
  }
  box(0.46, 0.1, 0.5, inside, 4.55, 0.95, -way * 0.65); box(0.1, 0.8, 0.5, inside, 4.3, 1.3, -way * 0.65); box(0.4, 0.5, wide, black, L / 2 - 0.34, 0.78, 0);
  add(new THREE.TorusGeometry(0.21, 0.02, 6, 18), black, 5.25, 1.2, -way * 0.65).rotation.set(0, PI / 2, 0); box(0.05, 1.15, 1, black, 3.95, 1, -way * 0.65);
  for (const [x, z] of [[-0.9, way * 0.62], [0.5, way * 0.62], [-0.9, 0.24], [-3.3, 0.24], [2.4, 0.24], [4.1, way * 0.62]]) add(new THREE.CylinderGeometry(0.02, 0.02, TOP - 0.4, 6), pole, x, (TOP + 0.38) / 2, z);
  for (const z of [-0.5, 0.5]) box(L - 2, 0.03, 0.14, strip, -0.3, TOP - 0.05, z);
  // lamps: two at each side of the front and a tall one at each side of the back
  for (const z of [-1, 1]) {
    for (const y of [0.62, 0.8]) add(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 14).rotateZ(PI / 2), head, L / 2 + 0.02, y, z * 0.8);
    box(0.03, 0.04, 0.42, head, L / 2 + 0.01, 0.95, z * 0.75); box(0.04, 0.5, 0.13, tail, -L / 2 - 0.01, 1.05, z * 0.86); box(0.04, 0.07, 0.3, tail, -L / 2 - 0.01, 2.72, z * 0.5);
  }
  // the name of the traffic, between the wheels
  let words = null;
  if (text) {
    const cv = document.createElement("canvas"); cv.width = 256; cv.height = 64; const c = cv.getContext("2d"); c.fillStyle = "#ffffff"; c.font = "bold 50px system-ui,sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.direction = "ltr"; c.fillText(text, 128, 34);
    const mat = (words = new THREE.MeshLambertMaterial({ map: character(cv), alphaTest: 0.4, emissive: new THREE.Color(0.3, 0.3, 0.3) }));   // only the letters: a plate behind them is seen in the dark
    for (const z of [-1, 1]) { const o = add(new THREE.PlaneGeometry(2, 0.5), mat, 1.58, 0.82, z * (B / 2 + 0.012)); if (z < 0) o.rotation.y = PI; }
  }
  mergeStill(g); for (const o of g.children) if (o.material === glass) o.renderOrder = 2;
  // what moves: the leaves that go forward and those that go back, and the two axles
  const leaves = [1, -1].map((to) => {
    const d = new THREE.Group(); d.name = "buss_dorr"; const h = DOOR_TOP - DOOR_LOW, y = (DOOR_TOP + DOOR_LOW) / 2;
    for (const [x, w] of DOORS) { const l = w / 2, at = x + (to * l) / 2; for (const e of [-1, 1]) { box(0.05, h, 0.05, black, at + e * (l / 2 - 0.03), y, 0, d); box(l - 0.02, 0.07, 0.05, black, at, y + e * (h / 2 - 0.035), 0, d); } box(l - 0.08, h - 0.1, 0.02, glass, at, y, 0, d); }
    mergeStill(d); d.userData = { to, wide: DOORS.map((x) => x[1] / 2) }; g.add(d); return d;
  });
  const axles = AXLES.map((x) => {
    const a = new THREE.Group(); a.name = "buss_axel"; a.position.set(x, WHEEL, 0);
    for (const z of [-1, 1]) {
      const at = z * (B / 2 - 0.17), face = z * (B / 2 - 0.03); add(new THREE.CylinderGeometry(WHEEL, WHEEL, 0.27, 24).rotateX(PI / 2), black, 0, 0, at, a); add(new THREE.TorusGeometry(0.31, 0.03, 6, 24), gray, 0, 0, face, a); add(new THREE.CylinderGeometry(0.1, 0.13, 0.08, 12).rotateX(z * PI / 2), gray, 0, 0, face, a);
      for (let i = 0; i < 8; i++) { const o = box(0.22, 0.075, 0.03, gray, 0.2 * Math.cos(i * PI / 4), 0.2 * Math.sin(i * PI / 4), face, a); o.rotation.z = i * PI / 4; }
    }
    mergeStill(a); g.add(a); return a;
  });
  const cv = document.createElement("canvas"); cv.width = 256; cv.height = 48; const front = { cv, tex: character(cv), text: null };
  const sign = add(new THREE.PlaneGeometry(wide - 0.06, 0.36), new THREE.MeshBasicMaterial({ map: front.tex, toneMapped: false }), L / 2 + 0.012, 2.75); sign.rotation.y = PI / 2;
  Object.assign(g.userData, { front, nm: [paint, inside, floor, pole, strip, glass, ...(words ? [words] : [])], lamps: [head, tail].map((material) => ({ material })), leaves, axles, way });
  openDoors(g, 0); return g;
}

/** 0 closed, 1 open: the leaves go a little out from the side first, and then apart. */
export function openDoors(g, f) {
  const u = g.userData; if (!u.leaves || u.open === f) return; u.open = f; const out = Math.min(1, f * 4), apart = Math.max(0, (f - 0.15) / 0.85), soft = apart * apart * (3 - 2 * apart);
  for (const d of u.leaves) d.position.set(d.userData.to * soft * SLIDE * Math.min(...d.userData.wide), 0, u.way * (B / 2 - 0.03 + 0.08 * out));
}
/** The wheels have rolled s metres. */
export function rollTo(g, s) { for (const a of g.userData.axles || []) a.rotation.z = -(s / WHEEL) % (2 * PI); }

const MOVE = 1.6, EARLY = 1;
/** How open the doors are d seconds after the bus came to the stop, when it stands there for hold seconds. They are closed a second before it leaves. */
export const doorsAt = (d, hold) => Math.max(0, Math.min(1, d / MOVE, (hold - EARLY - d) / MOVE));
/** Seconds until the next thing happens at the stop: the doors close, or the bus drives. 0 while something moves. */
export const restsFor = (d, hold) => (d < MOVE ? 0 : Math.max(0, hold - EARLY - MOVE - d));
