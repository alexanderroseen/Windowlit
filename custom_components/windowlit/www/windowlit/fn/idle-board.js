import { asNew } from "./old-words.js";





import { updateIdleWeather } from "./idle-snow.js";
import { THREE, release } from "../overview.js";
import { glow } from "./surroundings.js";
import { flag, flagOf, landOf } from "./idle-flag.js";
import { FLAGS } from "./flag-drawings.js";
import { MAX_VIEWS, normViews } from "./saved-parts.js";
import { partOn } from "./part-on.js";
import { cursorsOf } from "./idle-camera.js";
import { sopCursor, sopOf } from "./idle-bin.js";
import { ringFor } from "./idle-ring.js";
import { daysTo } from "./idle-info.js";
import { span } from "./ground-height.js";
import { onScreen } from "./idle-free.js";
import { frontDoor } from "./outer-doors.js";
import { drivewayMiddle } from "./yard-surfaces.js";
import { roomUses } from "./room-use.js";
import { PLACES, named } from "./name-words.js";
const GARAGE = named(PLACES.garage);

export const KEY = "sg_vila_vy", SWAP_MS = 15 * 60e3;
const H = 22 * Math.PI / 180, TURN = 30 * Math.PI / 180, PENDANT = Math.PI / 6, DIST = 0.86, REAR_H = 24 * Math.PI / 180;
const EDGE = 0.4, TILE = 0.55, SKY_DOME_DIST = 70, SKY_DOME_Y = 25;
const FROM_ABOVE = 52 * Math.PI / 180, FILL = [0.92, 0.64];   // a home without ground is seen from above; a drawn home without a plot line takes at most this share of the width and the height
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));


/** A flat has neither ground nor sky of its own: it is shown open from above on a calm surface. */
export const noGround = (k) => { const m = k._data && k._data.mark; return !!(k._isLgh && k._isLgh()) && !(m && m.visible !== false); };
const roomBox = (k) => ((k._data && k._data.room) || []).map((r) => r.box).filter(Boolean);
/** An open flat shows one floor, the lowest or the one chosen: the floors above it are lifted off. */
const shownRooms = (k) => { const R = (k._data && k._data.room) || [], low = Math.min(...R.map((r) => r.storey || 0)); return R.filter((r) => (r.storey || 0) === (k._storey ?? low)); };
/** The floors an open flat has, from the lowest; a house, which is seen from outside, has none to choose between. */
export const floorsOf = (k) => (noGround(k) ? [...new Set(((k._data && k._data.room) || []).filter((r) => r.box).map((r) => r.storey || 0))].sort((a, b) => a - b) : []);
/** The floor whose turn it is, or null. Every view is shown of one floor before the next. */
export function floorNow(k, wasSaved, now = Date.now()) {
  const F = floorsOf(k); if (F.length < 2) return null;
  const n = wasSaved && wasSaved.views.length ? (wasSaved.toggle ? wasSaved.views.length : 1) : partOn(k._config || {}, "tradgard") ? 2 : 1;
  return F[Math.floor(now / (SWAP_MS * n)) % F.length];
}
/** The outer measure of the rooms and their height, or null before the house is there. */
export function houseBox(k) {
  const seen = noGround(k) ? shownRooms(k) : (k._data && k._data.room) || [], b = seen.map((r) => r.box).filter(Boolean); if (!b.length) return null;
  const base = noGround(k) ? Math.min(...seen.map((r) => r.y || 0)) : 0, top = Math.max(...seen.map((r) => (r.y || 0) + (r.ceilHeight || k._data.ceilHeight || 2.4)));
  return { box: [Math.min(...b.map((r) => r[0])), Math.min(...b.map((r) => r[1])), Math.max(...b.map((r) => r[2])), Math.max(...b.map((r) => r[3]))], height: top + 0.8, base };
}
function house(k) {
  const b = roomBox(k); if (!b.length) return null;
  const x0 = Math.min(...b.map((r) => r[0])), x1 = Math.max(...b.map((r) => r[2])), z0 = Math.min(...b.map((r) => r[1])), z1 = Math.max(...b.map((r) => r[3]));
  return { m: new THREE.Vector3((x0 + x1) / 2, (k._data.ceilHeight || 2.4) / 2, (z0 + z1) / 2), w: Math.hypot(x1 - x0, z1 - z0) / 1.2 };
}
function boxOf(k, nameTest) {
  const b = new THREE.Box3(), v = new THREE.Vector3();
  for (const o of (k._data && k._data.object) || []) if (nameTest(o.n)) for (const d of o.d || []) for (let i = 0; i < d.p.length; i += 3) b.expandByPoint(v.set(d.p[i] / 100, d.p[i + 1] / 100, d.p[i + 2] / 100));
  return b.isEmpty() ? null : b;
}

/** The front door and the way it faces. When the home does not say which door it is and none has a sensor there is no guess: the street decides. */
function door(k) {
  const o = frontDoor(k); if (!o || !(o.sure || o.sensor)) return null;
  return { c: new THREE.Vector3(o.x, (o.low + o.high) / 2, o.z), a: wrap(Math.PI / 2 - o.angle * Math.PI / 180) };
}
function nearestOfRoad(k, m) {
  const v = k._data && k._data.surroundings && k._data.surroundings.roads; let bestOf = null, d = Infinity;
  for (const w of v || []) for (let i = 1; i < w.p.length; i++) {
    const [ax, az] = w.p[i - 1], dx = w.p[i][0] - ax, dz = w.p[i][1] - az, t = Math.max(0, Math.min(1, ((m.x - ax) * dx + (m.z - az) * dz) / (dx * dx + dz * dz || 1)));
    const px = ax + t * dx, pz = az + t * dz, l = Math.hypot(px - m.x, pz - m.z);
    if (l < d) { d = l; bestOf = Math.atan2(px - m.x, pz - m.z); }
  }
  return bestOf;
}
/** A garage that neither its name nor a gate gives away: a car stands in it. */
function garageByUse(k, rooms) { const uses = rooms.length ? roomUses(k) : {}; return rooms.find((x) => uses[x.id].use === "garage"); }
function driveway(k) {
  const u = drivewayMiddle(k); if (u) return u;
  const b = boxOf(k, (n) => /uppfart|^garageport/.test(n));
  if (b) return b.getCenter(new THREE.Vector3());
  const rooms = ((k._data && k._data.room) || []).filter((x) => x.box), r = rooms.find((x) => /garage|carport/i.test(x.nameLabel || "")) || rooms.find((x) => GARAGE(x.nameLabel)) || garageByUse(k, rooms);
  return r ? { x: (r.box[0] + r.box[2]) / 2, z: (r.box[1] + r.box[3]) / 2 } : null;
}

export function autoView(k) {
  const h = house(k), v = k._cam.position.clone().sub(k._controls.target), l = v.length();
  if (!h) return { m: k._controls.target.clone(), a: Math.atan2(v.x, v.z), e: Math.asin(v.y / l), f: 1, w: 0, l };
  if (noGround(k)) { const { box: b, height } = houseBox(k); return { m: new THREE.Vector3((b[0] + b[2]) / 2, height - 0.8 - (k._data.ceilHeight || 2.4) / 2, (b[1] + b[3]) / 2), a: door(k)?.a ?? 0, e: FROM_ABOVE, f: DIST, w: h.w, l, fill: true }; }
  const d = door(k), street = d ? null : nearestOfRoad(k, h.m);
  let a = d ? d.a : street != null ? street : Math.atan2(v.x, v.z);
  const u = driveway(k);
  if (u) { const s = wrap(Math.atan2(u.x - h.m.x, u.z - h.m.z) - a); if (Math.abs(s) > 0.1) a += Math.sign(s) * TURN; }
  return { m: h.m, a, e: H, f: DIST, w: h.w, l, fill: !!k._data.drawn && !(k._data.plotBoundary?.length > 2) };   // with a plot drawn, the picture is the plot and not only the house
}
const ball = (k) => Math.tan((k._cam.fov * Math.PI) / 360) * Math.max(k._cam.aspect, 0.5);
/** The nearest distance from which the whole house is inside its share of the screen at every angle the camera passes. */
export function fillDistance(k, view) {
  const lap = (k._config || {}).idle_motion === "varv", key = [k._cam.aspect.toFixed(3), k._cam.fov, view.a, view.e, lap].join();
  if (view.fillKey === key) return view.fillL;
  const B = houseBox(k), half = Math.tan((k._cam.fov * Math.PI) / 360), height = noGround(k) ? [B.base, B.height - 0.8] : B.height;
  const angles = lap ? [0, 1, 2, 3, 4, 5, 6, 7].map((i) => view.a + (i * Math.PI) / 4) : [-1, -0.5, 0, 0.5, 1].map((s) => view.a + s * PENDANT);
  const inside = (l) => angles.every((a) => onScreen(B.box, height, { m: view.m, a, e: view.e, l }, half, k._cam.aspect).every((p) => Math.abs(p[0] - 0.5) * 2 <= FILL[0] && Math.abs(p[1] - 0.5) * 2 <= FILL[1]));
  let near = 1, far = 400;
  for (let i = 0; i < 24; i++) { const l = (near + far) / 2; if (inside(l)) far = l; else near = l; }
  view.fillKey = key; return (view.fillL = far);
}
export const distance = (k, view) => (view.fill && view.w ? fillDistance(k, view) : view.w ? (view.f * view.w) / ball(k) : view.l);


export function fits(k, P, m, a, e) {
  const ty = Math.tan((k._cam.fov * Math.PI) / 360), tx = ty * k._cam.aspect, ce = Math.cos(e), se = Math.sin(e), sa = Math.sin(a), ca = Math.cos(a);
  let l = 0;
  for (const [x, z] of P || []) {
    const qx = x - m.x, qy = -m.y, qz = z - m.z, forward = qx * ce * sa + qy * se + qz * ce * ca;
    l = Math.max(l, forward + Math.abs(qx * ca - qz * sa) / (tx * 0.97), forward + Math.abs(-qx * se * sa + qy * ce - qz * se * ca) / (ty * 0.97));
  }
  return l;
}

export function nowView(k) {
  const h = house(k), t = k._controls.target, v = k._cam.position.clone().sub(t), l = v.length();
  const r = (n) => Math.round(n * 1000) / 1000;
  return { a: r(Math.atan2(v.x, v.z)), e: r(Math.max(0.1, Math.min(1.35, Math.asin(v.y / l)))), f: r(h ? (l * ball(k)) / h.w : 1), l: r(l), t: [r(t.x), r(t.y), r(t.z)] };
}
export { normViews };

export const viewNr = (wasSaved, c, now = Date.now()) => (wasSaved && wasSaved.toggle && wasSaved.views.length > 1 ? Math.floor(now / SWAP_MS) % wasSaved.views.length : !(wasSaved && wasSaved.views.length) && partOn(c || {}, "tradgard") ? Math.floor(now / SWAP_MS) % 2 : 0);
export function selectedView(k, wasSaved) {
  const n = viewNr(wasSaved, k._config), s = wasSaved && wasSaved.views[n];
  if (!s) { const v = autoView(k); if (n === 1 && v.w) { v.a += Math.PI; if (!noGround(k)) v.e = REAR_H; } return v; }
  const h = house(k), m = new THREE.Vector3(...s.t), F = floorsOf(k);
  if (F.length > 1) {   // the view was saved of one floor and is as good for the others
    const y = (n) => Math.min(...k._data.room.filter((r) => r.box && (r.storey || 0) === n).map((r) => r.y || 0)), of = F.filter((n) => y(n) <= m.y + 0.5).pop() ?? F[0];
    m.y += y(k._storey ?? F[0]) - y(of);
  }
  return { saved: true, m, a: s.a, e: s.e, f: s.f, w: h ? h.w : 0, l: s.l };
}


function hull(p) {
  const s = [...p].sort((a, b) => a[0] - b[0] || a[1] - b[1]), cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (l) => { const u = []; for (const q of l) { while (u.length > 1 && cross(u[u.length - 2], u[u.length - 1], q) <= 0) u.pop(); u.push(q); } u.pop(); return u; };
  return half(s).concat(half([...s].reverse()));
}


export function simplify(P, max, minLen = 0) {
  P = P.map((q) => [q[0], q[1]]);
  const x = (a, b, c, d) => { const r = [b[0] - a[0], b[1] - a[1]], t = [d[0] - c[0], d[1] - c[1]], det = r[0] * t[1] - r[1] * t[0]; if (Math.abs(det) < 1e-9) return null; const u = ((c[0] - a[0]) * t[1] - (c[1] - a[1]) * t[0]) / det; return { p: [a[0] + r[0] * u, a[1] + r[1] * u], u }; };
  while (P.length > 3) {
    const n = P.length; let best = null;
    for (let i = 0; i < n; i++) {
      const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n], d = P[(i + 2) % n], m = x(a, b, c, d);
      if (!m || m.u < 1) continue;
      const len = Math.hypot(c[0] - b[0], c[1] - b[1]);
      if (P.length <= max && len >= minLen) continue;
      const area = Math.abs((b[0] - m.p[0]) * (c[1] - m.p[1]) - (b[1] - m.p[1]) * (c[0] - m.p[0])) / 2;
      if (!best || area < best.area) best = { i, area, p: m.p };
    }
    if (!best) break;
    const i = best.i, j = (i + 1) % n; P[i] = best.p; P.splice(j, 1);
  }
  return P;
}

const edges = (P) => P.map((a, i) => { const b = P[(i + 1) % P.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return { nx: -dz / l, nz: dx / l, a }; });
const indoor = (K, x, z, margin) => K.every((e) => (x - e.a[0]) * e.nx + (z - e.a[1]) * e.nz >= -margin);
function extend(K, m) {
  return K.map((e, i) => {
    const f = K[(i + K.length - 1) % K.length], c1 = f.nx * f.a[0] + f.nz * f.a[1] - m, c2 = e.nx * e.a[0] + e.nz * e.a[1] - m, det = f.nx * e.nz - f.nz * e.nx;
    return Math.abs(det) < 1e-6 ? [e.a[0] - e.nx * m, e.a[1] - e.nz * m] : [(c1 * e.nz - c2 * f.nz) / det, (f.nx * c2 - e.nx * c1) / det];
  });
}


async function mowedArea(p) {
  try {
    const r = await fetch(new URL("./grasmatta.json" + new URL(import.meta.url).search, import.meta.url)); if (!r.ok) return [];
    const pts = ((await r.json().then(asNew)).zones || []).flat(), x = p.map((q) => q[0]), z = p.map((q) => q[1]);
    const in_ = (q) => q[0] > Math.min(...x) && q[0] < Math.max(...x) && q[1] > Math.min(...z) && q[1] < Math.max(...z);
    return pts.some(in_) ? pts : [];
  } catch (e) { return []; }
}

function custom(d, H) {
  const K = edges(H), out = [];
  for (const o of d.object || []) {
    if (/^(mark|sockel|golv|dack|omgivning)/.test(o.n)) continue;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const q of o.d || []) for (let i = 0; i < q.p.length; i += 3) { const x = q.p[i] / 100, z = q.p[i + 2] / 100; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    if (x1 - x0 < 12 && z1 - z0 < 12 && !indoor(K, cx, cz, 0) && indoor(K, cx, cz, 4)) out.push([x0, z0], [x1, z0], [x1, z1], [x0, z1]);
  }
  return out;
}

function lamps(d, H) {
  const out = [], K = edges(H), R = 1.5 / Math.cos(Math.PI / 8);
  for (const u of d.outdoorLamps || []) for (const q of u.p || []) {
    if (indoor(K, q[0], q[2], -1.5)) continue;
    for (let i = 0; i < 8; i++) { const a = (i + 0.5) * Math.PI / 4; out.push([q[0] + R * Math.cos(a), q[2] + R * Math.sin(a)]); }
  }
  return out;
}

export async function limit(k) {
  const d = k._data || {};
  let p = d.plotBoundary;
  if (!p && !d.drawn) {
    p = k._plantFil && k._plantFil.plotBoundary;
    if (!p) { try { const r = await fetch(k._plantUrl()); if (r.ok) p = (await r.json().then(asNew)).plotBoundary; } catch (e) {   } }
  }
  if (p && p.length > 2) { const h = hull((k._config || {}).idle_region === "plot" || d.drawn ? p : p.concat(await mowedArea(p))); return simplify(hull(h.concat(custom(d, h), lamps(d, h))), GR_N - 2, 2); }
  let t = d.mark && d.mark.plot;
  if (!t) { const b = roomBox(k); if (!b.length) return null; t = [Math.min(...b.map((r) => r[0])) - 8, Math.min(...b.map((r) => r[1])) - 8, Math.max(...b.map((r) => r[2])) + 8, Math.max(...b.map((r) => r[3])) + 8]; }
  return hull([[t[0], t[1]], [t[2], t[1]], [t[2], t[3]], [t[0], t[3]]]);
}
function tile(k, P) {
  const g0 = (k._data.mark && k._data.mark.level) || 0, s = new THREE.Shape(), R = 1.5, n = P.length;
  const against = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = Math.min(R, l / 2) / (l || 1); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  for (let i = 0; i < n; i++) {
    const h = P[i], before = against(h, P[(i + n - 1) % n]), after = against(h, P[(i + 1) % n]);
    if (i) s.lineTo(before[0], -before[1]); else s.moveTo(before[0], -before[1]);
    s.quadraticCurveTo(h[0], -h[1], after[0], -after[1]);
  }
  const depth = 0.6, phase = 0.18;
  const geo = new THREE.ExtrudeGeometry(s, { depth: depth, bevelEnabled: true, bevelThickness: phase, bevelSize: phase, bevelOffset: -phase, bevelSegments: 3 });
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, [new THREE.MeshLambertMaterial({ color: 0x6f8f4e }), new THREE.MeshLambertMaterial({ color: 0x4a3a2c })]);
  m.name = "vilo_platta"; m.position.y = g0 + span(k._data)[0] - 0.07 - depth - phase; m.raycast = () => {};
  return m;
}



const GR_N = 24, GR_STRENGTH = 0.6, GR_FOREST = 0.4, GR_ROAD = 0.2;

// what lies flat on the ground fades gradually past the plot line; everything else on the neighbours' side fades at once
export const onGround = (n) => /^(omgivning_(mark|vag)|mark_|ground_|scen_(mjukkant|fjarrmark)|vader_drivor|ljuskarta_(outdoor|deck))/.test(n);
function strength(o) {
  for (let p = o; p; p = p.parent) { if (p.name === "bussen") return 0; if (p.name === "trad_former" || /^trad_/.test(p.name)) return GR_FOREST; }
  return o.name.startsWith("omgivning_vag") ? GR_ROAD : GR_STRENGTH;
}
export const neighbourPos = (c) => (c.idle_neighbourhood === "fullt" || c.idle_plot === false ? "fullt" : c.idle_neighbourhood === "dolt" ? "dolt" : "svagt");
function neighbourU() {
  return { sgK: { value: Array.from({ length: GR_N }, () => new THREE.Vector3()) }, sgN: { value: 0 }, sgUp: { value: new THREE.Vector3() }, sgDownward: { value: new THREE.Vector3() },
    sgViewH: { value: 1 }, sgMiddle: { value: new THREE.Vector2() }, sgGround: { value: 0 } };
}

// m.faded tells the parts that are drawn as one (merged-meshes.js) what the material was before, and how to fade a copy of it the same way
export function fade(m, U, s0, roof, whole, ground, all = new Map()) {
  const before = m.onBeforeCompile, keyName = m.customProgramCacheKey;
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r); Object.assign(s.uniforms, U, { sgS: { value: s0 } });
    s.vertexShader = "varying vec3 vSgW;\n" + s.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>
      vec4 sgW = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        sgW = instanceMatrix * sgW;
      #endif
      vSgW = (modelMatrix * sgW).xyz;`);
    s.fragmentShader = `varying vec3 vSgW; uniform vec3 sgK[${GR_N}], sgUp, sgDownward; uniform int sgN; uniform float sgViewH, sgGround, sgS; uniform vec2 sgMiddle;\n` +
      s.fragmentShader.replace("#include <dithering_fragment>", `#include <dithering_fragment>
      float sgD = ${whole ? "100.0" : "0.0"};   // metres outside the plot: the ground fades gradually over six metres, so the plot does not look like an island
      for (int i = 0; i < ${GR_N}; i++) { if (i >= sgN) break; sgD = max(sgD, sgK[i].z - dot(sgK[i].xy, vSgW.xz)); }
      if (sgD > 0.0) {
        if (vSgW.y > sgGround + 0.9 && dot(vSgW.xz - sgMiddle, cameraPosition.xz - sgMiddle) > 0.0) discard;
        vec3 sgDis = linearToOutputTexel(vec4(mix(sgDownward, sgUp, clamp(gl_FragCoord.y / sgViewH, 0.0, 1.0)), 1.0)).rgb;   // correct even when the scene is drawn to the composer's linear buffer (previously too bright several times there)
        ${roof ? "const vec3 sgL = vec3(0.2126, 0.7152, 0.0722); sgDis *= min(1.0, 0.9 * dot(gl_FragColor.rgb, sgL) / max(dot(sgDis, sgL), 0.001));" : ""}
        gl_FragColor.rgb = mix(gl_FragColor.rgb, sgDis, sgS${ground ? " * smoothstep(0.0, 6.0, sgD)" : ""});
      }`);
  };
  m.customProgramCacheKey = () => keyName.call(m) + "|sg-granne" + (roof ? "-mark" : "") + (whole ? "-hel" : "") + (ground ? "-mjuk" : "");
  m.needsUpdate = true;
  const undo = () => { m.onBeforeCompile = before; m.customProgramCacheKey = keyName; m.needsUpdate = true; delete m.faded; };
  m.faded = { before, hook: m.onBeforeCompile, tag: [s0, !!roof, !!whole, !!ground].join(), copy: (o) => all.set(o, fade(o, U, s0, roof, whole, ground, all)), gone: () => all.delete(m) };
  return undo;
}

/** The surface behind a home without ground: the light of the hour from the sky of the card, without a horizon. */
export function calmTone(up, downward) {
  const c = new THREE.Color(up).lerp(new THREE.Color(downward), 0.5), h = c.getHSL({}, THREE.SRGBColorSpace);
  const tone = (l) => "#" + new THREE.Color().setHSL(h.h, Math.min(0.24, h.s * 0.5), Math.min(0.62, h.l * l), THREE.SRGBColorSpace).getHexString();
  return [tone(0.86), tone(0.58)];
}
function calmSurface(k) {
  const cv = document.createElement("canvas"), x = cv.getContext("2d"), before = k._scen.background; cv.width = cv.height = 128;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; let seen = "";
  return {
    update() {
      const c = k._skyDomeCanvas; if (!c) return;
      const d = c.getContext("2d").getImageData(0, 0, 1, c.height).data, rgb = (i) => `rgb(${d[i]},${d[i + 1]},${d[i + 2]})`, up = rgb(0), down = rgb((c.height - 1) * 4);
      if (up + down !== seen) {
        seen = up + down; const [middle, edge] = calmTone(up, down), g = x.createRadialGradient(64, 64, 8, 64, 64, 92);
        g.addColorStop(0, middle); g.addColorStop(1, edge); x.fillStyle = g; x.fillRect(0, 0, 128, 128); tex.needsUpdate = true;
      }
      k._scen.background = tex;
    },
    of() { if (k._scen && k._scen.background === tex) k._scen.background = before; tex.dispose(); },
  };
}

export class Picture {
  constructor(k) { this.k = k; this.stowed = new Set(); this.mowed = new Map(); this.sheen = []; this.faded = new Map(); this.shadowOf = new Map(); this.theirs = new Map(); }

  async turnedOn(view) {
    const k = this.k; this.view = view; this.modeKey = neighbourPos(k._config || {}); this.only = this.modeKey !== "fullt";
    const P = (this.P = this.only ? await limit(k) : null);
    if (this.gone || !k._scen) return;
    if (P) {
      this.K = edges(P);
      this.plan = this.K.map((e) => new THREE.Plane(new THREE.Vector3(e.nx, 0, e.nz), -(e.nx * e.a[0] + e.nz * e.a[1]) + EDGE));
      if (this.modeKey === "svagt") {
        this.U = neighbourU(); this.U.sgN.value = Math.min(GR_N, this.K.length);
        this.K.slice(0, GR_N).forEach((e, i) => this.U.sgK.value[i].set(e.nx, e.nz, e.nx * e.a[0] + e.nz * e.a[1] - EDGE));
        const h = house(k); if (h) this.U.sgMiddle.value.set(h.m.x, h.m.z);
        this.U.sgGround.value = (k._data.mark && k._data.mark.level) || 0;
      } else {
        this.grp = tile(k, extend(this.K, TILE)); k._scen.add(this.grp);
        this.local = k._renderer.localClippingEnabled; k._renderer.localClippingEnabled = true;
      }
    }
    if (noGround(k)) this.surface = calmSurface(k);
    this.buildSheen(); this.update();
    this.later = setTimeout(() => this.update(), 1500);
  }



  // what the model marks granne_* (a shed wall to wall, say) is the neighbour's even where it reaches across the plot line: faded as a
  // whole like the other houses nearby, with its own material because the roof may share one with our shed. The colour follows the original.
  // An item says so itself (neighbour). It cannot be told from where it stands: people have things of their own across the line too.
  neighbours() {
    const k = this.k, base = (k._data || {}).planItems || {}, moved = k._fmStorage || {};
    return Object.entries(k._meshPerName || {}).filter(([n]) => /^granne_/.test(n) || (moved[n] || base[n] || {}).neighbour === true).flatMap(([, l]) => l);
  }
  neighbourTone() {
    for (const o of this.neighbours()) {
      const w = this.theirs.get(o); if (w) { w.own.color.copy(w.before.color); continue; }
      if (Array.isArray(o.material) || !o.material.color) continue;
      const before = o.material, own = before.clone(); fade(own, this.U, GR_STRENGTH, false, true, false, this.faded);
      o.material = own; this.theirs.set(o, { before, own });
    }
  }

  hide(o) { if (o.visible || o.userData.aside) { o.visible = false; o.userData.idleHidden = true; this.stowed.add(o); } }

  update() {
    const k = this.k; if (this.gone || !k._scen) return;
    k._scen.updateMatrixWorld();
    this.surface?.update();
    if (this.U) this.neighbour(); else if (this.K) this.outsideOf();
    if (this.only && !partOn(k._config || {}, "tradfram")) this.obscures(); this.sheenVision(); this.flatColor(); this.theFlag(); this.theBus(); sopCursor(this, daysTo); this.shadows(); updateIdleWeather(this);
    const look = [this.stowed.size, this.faded.size, ...this.sheen.map(({ sp }) => sp.visible && sp.material.color.getHex() + "|" + sp.material.opacity.toFixed(2))].join();
    if (k._rest?.falling?.() && look === this.look && (k._rest.drift || Date.now() - this.drawnAt < 60e3)) return;   // asked every five seconds: in snow and rain it is drawn when it looks different, and once a minute where the house stands still
    this.look = look; this.drawnAt = Date.now(); k._drawNow();
  }


  theFlag() {
    if (noGround(this.k)) return;   // nothing for the pole to stand on
    if (this.P) this.FP = this.P;
    else if (!this.FP && !this.retrieving) { this.retrieving = limit(this.k).then((p) => { this.FP = p; if (!this.gone) this.theFlag(); }); return; }
    flag(this, this.FP, () => this.vegetation().map((x) => x.box));
  }


  shadows() {
    const k = this.k, b = new THREE.Box3(), c = new THREE.Vector3(); let modified = false;
    const of = (o, field) => { if (!o[field]) return; o[field] = false; (this.shadowOf.get(o) || this.shadowOf.set(o, []).get(o)).push(field); modified = true; };
    k._scen.traverse((o) => {
      if (!o.isMesh || o.name.startsWith("vilo_")) return;
      if (/^omgivning_(mark|vag)/.test(o.name)) { of(o, "receiveShadow"); return; }
      if (this.K && o.castShadow && !o.isInstancedMesh && !b.setFromObject(o).isEmpty() && (b.getCenter(c), !indoor(this.K, c.x, c.z, EDGE))) of(o, "castShadow");
    });
    if (modified && k._renderer) k._renderer.shadowMap.needsUpdate = true;
  }


  theBus() {
    const g = this.k._scen.getObjectByName("bussen"), layer = partOn(this.k._config || {}, "bussbild") ? 0 : 1;
    if (g) g.traverse((o) => o.layers.set(layer));
  }


  neighbour() {
    const k = this.k, U = this.U, c = k._skyDomeCanvas;
    if (c) {
      const d = c.getContext("2d").getImageData(0, 0, 1, c.height).data, n = (c.height - 1) * 4;
      const f = new THREE.Color(), lin = (v, i) => { f.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, THREE.SRGBColorSpace); v.set(f.r, f.g, f.b); };
      lin(U.sgUp.value, 0); lin(U.sgDownward.value, n);
    }
    U.sgViewH.value = k._renderer.domElement.height || 1;
    const bus = partOn(k._config || {}, "bussbild");
    this.neighbourTone();
    k._scen.traverse((o) => {
      if (!o.isMesh || o === this.grp || o.name.startsWith("vilo_") || this.theirs.has(o)) return;
      const s0 = strength(o); if (!s0 && bus) return;
      for (const m of [].concat(o.material)) if (m && !m.isShaderMaterial && !this.faded.has(m)) this.faded.set(m, fade(m, U, s0 || GR_STRENGTH, o.name.startsWith("omgivning_mark"), false, onGround(o.name), this.faded));
    });
    if (!this.joined) { this.joined = true; k._pSam?.again(); }   // what is drawn as one is put together again, each kind of fading by itself
  }


  vegetation() {
    const k = this.k, known = new Map(), add = (id, o) => { (known.get(id) || known.set(id, []).get(id)).push(o); };
    const shapes = k._scen.getObjectByName("trad_former");
    if (shapes) for (const g of shapes.children) add(g, g);
    for (const grp of [k._plantGroup, k._alwaysGroup]) if (grp && grp.visible) for (const g of grp.children) add(g, g);
    for (const [n, l] of Object.entries(k._meshPerName || {})) { const t = /^trad_\d+/.exec(n); if (t) for (const m of l) add(t[0], m); }
    return [...known.values()].map((parts) => { const box = new THREE.Box3(); for (const o of parts) box.expandByObject(o); return { parts, box }; }).filter((x) => !x.box.isEmpty());
  }

  outsideOf() {
    for (const o of this.neighbours()) this.hide(o);
    const c0 = new THREE.Vector3();
    for (const { parts, box } of this.vegetation()) { box.getCenter(c0); if (!indoor(this.K, c0.x, c0.z, EDGE)) for (const o of parts) this.hide(o); }
    const k = this.k, b = new THREE.Box3(), c = new THREE.Vector3(), s = new THREE.Vector3(), middle = house(k);
    const xs = this.K.map((e) => e.a[0]), zs = this.K.map((e) => e.a[1]), large = 0.6 * Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));
    const ga = (o) => {
      if (o === this.grp || o === k._cam || o.isLight || !o.visible || o.name.startsWith("vilo_")) return;
      if (o.isMesh || o.isLine || o.isSprite || o.isPoints) this.tryOut(o, b, c, s, large, middle);
      for (const x of o.children) ga(x);
    };
    for (const o of k._scen.children) ga(o);
  }
  tryOut(o, b, c, s, large, middle) {
    if (o.isInstancedMesh) { o.computeBoundingBox(); b.copy(o.boundingBox).applyMatrix4(o.matrixWorld); }
    else if (o.isSprite) { o.getWorldPosition(c); b.setFromCenterAndSize(c, s.set(0.1, 0.1, 0.1)); }
    else { const g = o.geometry; if (!g || !g.attributes.position) return; if (!g.boundingBox) g.computeBoundingBox(); b.copy(g.boundingBox).applyMatrix4(o.matrixWorld); }
    if (b.isEmpty()) return;
    b.getCenter(c); b.getSize(s);
    if (b.min.y > SKY_DOME_Y || ((o.isSprite || o.isPoints) && middle && Math.hypot(c.x - middle.m.x, c.z - middle.m.z) > SKY_DOME_DIST)) return;
    const corner = [[b.min.x, b.min.z], [b.max.x, b.min.z], [b.max.x, b.max.z], [b.min.x, b.max.z]];
    if (corner.every(([x, z]) => indoor(this.K, x, z, EDGE))) return;
    if (o.isSprite) { if (!indoor(this.K, c.x, c.z, EDGE)) this.hide(o); return; }
    if (o.isInstancedMesh) {
      const m = new THREE.Matrix4(), p = new THREE.Vector3(); let outdoor = 0;
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); p.setFromMatrixPosition(m).applyMatrix4(o.matrixWorld); if (!indoor(this.K, p.x, p.z, 0)) outdoor++; }
      if (outdoor > o.count / 2) { this.hide(o); return; }
    } else if (!o.isPoints && Math.max(s.x, s.z) < large && !indoor(this.K, c.x, c.z, EDGE)) { this.hide(o); return; }
    for (const m of [].concat(o.material)) if (m && !this.mowed.has(m)) { this.mowed.set(m, [m.clippingPlanes, m.clipIntersection]); m.clippingPlanes = this.plan; m.clipIntersection = false; }
  }


  obscures() {
    const k = this.k, view = this.view, room = roomBox(k); if (!view || !room.length) return;
    const l = distance(k, view), x0 = Math.min(...room.map((r) => r[0])), x1 = Math.max(...room.map((r) => r[2])), z0 = Math.min(...room.map((r) => r[1])), z1 = Math.max(...room.map((r) => r[3]));
    const d = door(k), beams = [], ray = new THREE.Ray(), hit = new THREE.Vector3();
    for (const da of [-PENDANT, -PENDANT / 2, 0, PENDANT / 2, PENDANT]) {
      const a = view.a + da, p = new THREE.Vector3(view.m.x + l * Math.cos(view.e) * Math.sin(a), view.m.y + l * Math.sin(view.e), view.m.z + l * Math.cos(view.e) * Math.cos(a));

      for (let i = 0; i <= 6; i++) {
        const x = x0 + ((x1 - x0) * i) / 6, z = z0 + ((z1 - z0) * i) / 6;
        for (const [isVisible, qx, qz] of [[p.z > z1, x, z1], [p.z < z0, x, z0], [p.x > x1, x1, z], [p.x < x0, x0, z]]) if (isVisible) beams.push({ p, q: new THREE.Vector3(qx, 1.4, qz), door: false });
      }
      if (d) beams.push({ p, q: d.c, door: true });
    }
    for (const { parts, box: b } of this.vegetation()) {
      if (b.max.y < 1.5) continue;
      const narrow = b.clone().expandByVector(new THREE.Vector3(-(b.max.x - b.min.x) * 0.15, 0, -(b.max.z - b.min.z) * 0.15));
      let n = 0, dn = 0;
      for (const s of beams) {
        ray.origin.copy(s.p); ray.direction.copy(s.q).sub(s.p).normalize();
        if (ray.intersectBox(narrow, hit) && hit.distanceTo(s.p) < s.q.distanceTo(s.p) - 0.5) { n++; if (s.door) dn++; }
      }
      if (n > beams.length * 0.05 || dn > 1) for (const o of parts) this.hide(o);
    }
  }


  buildSheen() {
    const k = this.k, middle = house(k); if (!middle || !k._windowPane) return;
    const of = new Map(k._windowPane.map((f) => [f.m, f]));
    this.tex = glow();
    k._scen.updateMatrixWorld();
    for (const l of Object.values(k._meshPerName || {})) {
      const glass = l.filter((m) => of.has(m.material) && of.get(m.material).room && m.material.userData.baseTrans);
      if (!glass.length) continue;
      const b = new THREE.Box3(); for (const m of glass) b.expandByObject(m);
      const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), nx = s.x < s.z ? 1 : 0, t = Math.sign(nx ? c.x - middle.m.x : c.z - middle.m.z) || 1;

      const sp = new THREE.Mesh(new THREE.PlaneGeometry(nx ? s.z : s.x, s.y), new THREE.MeshBasicMaterial({ map: this.tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, side: THREE.DoubleSide }));   // on the glass and no larger: in front of it the light lay on the wall and the frame, as if it shone through them
      const out = t * ((nx ? s.x : s.z) / 2 + 0.01); sp.position.set(c.x + nx * out, c.y, c.z + (1 - nx) * out); sp.rotation.y = nx ? (t * Math.PI) / 2 : t < 0 ? Math.PI : 0;
      sp.name = "vilo_sken"; sp.raycast = () => {}; k._scen.add(sp); this.sheen.push({ sp, f: of.get(glass[0].material), roof: (() => { for (let p = glass[0]; p; p = p.parent) if (p === k._roof) return true; return false; })() });
    }
  }
  sheenVision() {
    const night = this.k._night || 0;
    for (const s of this.sheen) { s.sp.visible = s.f.m.emissiveIntensity > 0 && !(s.roof && this.k._displayMode === 1) && (this.k._config || {}).vila_windowPane !== false; if (s.sp.visible) { s.sp.material.color.copy(s.f.m.color); s.sp.material.opacity = 0.12 + 0.18 * night; } }
  }
  flatColor() {
    if (!this.grp || this.U) return;
    const l = this.k._meshPerName && this.k._meshPerName.ground_plot, m = l && l[0] && l[0].material;
    if (m) this.grp.material[0].color.copy(m.color);
  }

  of() {
    const k = this.k; this.gone = true; clearTimeout(this.later);
    for (const o of this.stowed) { o.userData.idleHidden = false; o.visible = !o.userData.aside; }
    this.stowed.clear();
    for (const [m, [planes, intersection]] of this.mowed) { m.clippingPlanes = planes; m.clipIntersection = intersection; }
    this.mowed.clear(); k._storeyClip?.sweep();
    for (const of of this.faded.values()) of();
    this.faded.clear();
    for (const [o, { before, own }] of this.theirs) { if (o.material === own) o.material = before; own.dispose(); }
    this.theirs.clear();
    if (this.grp) { release(this.grp); this.grp = null; if (k._renderer && !this.U) k._renderer.localClippingEnabled = this.local; }
    this.U = null;
    for (const s of this.sheen) release(s.sp);
    this.sheen = [];
    flagOf(this); cursorsOf(k); sopOf(this); ringFor(k, ""); if (!k._rest?.idling) k._idleMower?.clear(); updateIdleWeather(this, false);
    for (const [o, field] of this.shadowOf) for (const n of field) o[n] = true;
    this.shadowOf.clear(); if (k._renderer) k._renderer.shadowMap.needsUpdate = true;
    const bg = k._scen && k._scen.getObjectByName("bussen"); if (bg) bg.traverse((o) => o.layers.set(0));
    if (this.tex) { this.tex.dispose(); this.tex = null; }
    this.surface?.of(); this.surface = null;
    if (k._neighbourVision) k._neighbourVision();
    k._drawNow && k._drawNow();
  }
}


export const views = async (k) => { await (await import("./idle-choice.js")).apply(k); const v = normViews(await k._readOut(KEY)); k._flagAt = v.flag || null; return v; };

export async function panel(I, el) {
  const d = document.createElement("div"); el.before(d);
  import("./idle-choice.js").then((m) => m.panel(I, d)).catch((e) => console.error("sg-hus-3d: idle-choice.js", e));

  const k = I.k; let v;
  try { v = normViews(await k._readOut(KEY)); } catch (e) { el.innerHTML = `<p class="fnom">Could not read the screensaver angle.</p>`; return; }
  const draw = (focus) => {
    const n = v.views.length;
    el.innerHTML = `<fieldset><legend>Screensaver angle</legend>
      <p class="fnom">Turn and zoom the house the way you want it on the screensaver. Applies to all wall tablets in the home.</p>
      <p class="fnom">${n === 0 ? "Now: automatic, facing the front door." : n === 1 ? "Now: one saved view." : "Now: several saved views."}</p>
      <div class="fnval"><button type="button" data-vy="assign">Use current view</button>
        ${n && n < MAX_VIEWS ? `<button type="button" data-vy="add">Add as extra view</button>` : ""}
        ${n ? `<button type="button" data-vy="auto">Automatic angle</button>` : ""}</div>
      ${n > 1 ? vxlRow(v.toggle) : ""}</fieldset>${noGround(k) || !partOn(k._config || {}, "flaggstang") || !FLAGS[landOf(k._hassLive || k._hass)] ? "" : `<fieldset><legend>The flag on flag days</legend>
      <p class="fnom">${v.flag ? "Now: the place you have chosen." : "Now: automatic, beside the house."}</p>
      <div class="fnval"><button type="button" data-vy="flag">Choose a place on the plot</button>${v.flag ? `<button type="button" data-vy="flagauto">Automatic place</button>` : ""}</div></fieldset>`}`;
    if (focus) { const f = el.querySelector(focus) || el.querySelector("button"); if (f) f.focus({ preventScroll: true }); }
  };
  const save = async (others, focus, txt) => {
    try { let fresh; await k._others(KEY, (x) => ({ write: (fresh = others(normViews(x))) })); v = fresh; draw(focus); I.status(txt); }
    catch (e) { console.error("sg-hus-3d: vilans vy", e); I.status("Could not save the view."); }
  };
  const flagPlace = async () => {
    const [m, f, plot] = await Promise.all([import("./flag-place.js"), import("./idle-flag.js"), limit(k)]), at = v.flag || f.place(k, plot, selectedView(k, v).a, []); await I.close(true);
    m.begin(k, { at, plot, save: async (p) => { await k._others(KEY, (x) => ({ write: { ...normViews(x), flag: p } })); k._flagAt = p; } });
  };
  el.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-vy]"); if (!b) return;
    const what = b.dataset.vy, focus = `[data-vy="${what}"]`;
    if (what === "assign") { const now = nowView(k); save((x) => ({ ...x, views: [now, ...x.views.slice(1)] }), focus, "View saved for the screensaver."); }
    if (what === "add") { const now = nowView(k); save((x) => ({ ...x, views: [...x.views, now].slice(0, MAX_VIEWS) }), focus, "View added."); }
    if (what === "flag") return flagPlace().catch((x) => { console.error("sg-hus-3d: the place of the flag", x); I.status("Could not open it. Try again."); });
    if (what === "flagauto") save((x) => { delete x.flag; k._flagAt = null; return x; }, '[data-vy="flag"]', "The flag has its automatic place.");
    if (what === "auto") save((x) => ({ ...x, views: [], toggle: false }), '[data-vy="assign"]', "The screensaver uses the automatic angle.");
  });
  el.addEventListener("change", (e) => {
    if (!e.target.matches("[data-vyv]")) return;
    e.stopPropagation(); const turnedOn = e.target.checked; save((x) => ({ ...x, toggle: turnedOn }), "[data-vyv]", turnedOn ? "Views switch every 15 minutes." : "The screensaver shows the first view.");
  });
  draw();
}
const vxlRow = (turnedOn) => `<label class="fnrad"><input type="checkbox" role="switch" data-vyv${turnedOn ? " checked" : ""}><span><span class="fnn">Switch between views</span><span class="fnpa" aria-hidden="true">${turnedOn ? "ON" : "OFF"}</span><span class="fnb">Next saved view every 15 minutes.</span></span></label>`;
