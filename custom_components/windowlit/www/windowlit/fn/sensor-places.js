

import * as THREE from "../three.module.min.js";
import { MODES, surfaceUnder, placeText } from "./placement.js";
import { ceilOf, ceilingY, roomAt } from "./room-at.js";
import { say } from "./lang.js";
import { cloth } from "../overview.js";
import { groundAt } from "./ground-height.js";
import { wordOf } from "./zigbee-shapes.js";

export const STD = {
  opening: { modeKey: "opening" },
  motion: { modeKey: "wall", h: 2.2 },
  leak: { modeKey: "floor" },
  brand: { modeKey: "roof" },
  temp: { modeKey: "wall", h: 1.5 },
  air: { modeKey: "wall", h: 1.5 },
};
export const SENSOR = new Set(Object.keys(STD));
export const AIMABLE = new Set(["motion"]);
export const MODES_ENT = { ...MODES, opening: "Door/window" };
export const modesFor = (cat) => (cat === "opening" ? ["opening", "auto", "wall", "roof", "own"] : ["auto", "floor", "wall", "roof", "own"]);

export const OPENING_RE = /^(fonster_|altandorr_|dorr_ute_|ytterdorr$|garageport_|dorr_)/;

const LEAK_RE = /(diskmaskin|diskbank|disk_?ho|_ho$|_ho_|tvatt_?maskin|maskiner|panna|beredare|vvb|varmvatten)/;

/* What has water among the things somebody has furnished with. Fetched the first time a leak sensor is placed, which is when it is drawn: long before it is dragged. */
let WP = null;
const water = () => WP || (import("./water-points.js").then((m) => { WP = m; }, () => {}), null);

/** How far and how wide a sensor sees when nobody has said it: presence (radar) or motion. The same for the cone in the picture and for the coverage. The words of the other nine languages are in zigbee-shapes.js. */
export function coneFor(id, dc, modelRef) {
  const s = `${id} ${modelRef || ""}`;
  return dc === "presence" || /presence|narvaro|närvaro|mmwave|fp1|fp2|radar/i.test(s) || wordOf("is", s, "presence") ? { angle: 120, range: 5, type: "presence" } : { angle: 110, range: 7, type: "motion" };
}

const AIM_DIR = Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8);
const grad = (r) => Math.round(((r * 180) / Math.PI + 360) % 360);

/* y = a height on the floor in question; without it the lowest floor. */
export function floorY(k, x, z, y) {
  const s = surfaceUnder(k, x, z, { floor: true, y });
  if (s) return s.y;
  return k._iRoom(x, z, y) ? 0 : groundAt(k._data, x, z);
}
function roofY(k, x, z, g, room) { return room ? ceilingY(k._data, room) - 0.02 : g + (k._iRoom(x, z) ? ceilOf(k._data) - 0.06 : 2.4); }
/* The room of a sensor: a saved height says the floor, and one that is dragged comes to the floor that is shown. */
const roomOf = (k, p, x, z, snap) => roomAt(k._data.room, x, z, snap && k._storey != null ? { storey: k._storey } : { y: p.h, hangs: /^(roof|wall)$/.test(p.modeKey) });

function wallGoal(k) { return k._wall ? [k._wall] : []; }

export function wallNear(k, x, z, y, max = 0.6) {
  const goal = wallGoal(k); if (!goal.length) return null;
  const ray = (k._spRay ||= new THREE.Raycaster()), o = new THREE.Vector3(x, y, z), d = new THREE.Vector3(), n = new THREE.Vector3(), hit = [];
  for (const a of AIM_DIR) {
    d.set(Math.cos(a), 0, Math.sin(a)); ray.set(o, d); ray.far = max;
    const t = ray.intersectObjects(goal, true).find((q) => q.face);
    if (!t) continue;
    n.copy(t.face.normal).transformDirection(t.object.matrixWorld); n.y = 0;
    if (n.lengthSq() < 0.25) continue;
    n.normalize(); if (n.dot(d) > 0) n.negate();
    hit.push({ dist: t.distance, p: t.point.clone(), n: n.clone() });
  }
  if (!hit.length) return null;
  hit.sort((a, b) => a.dist - b.dist);
  const f = hit[0], q = f.p.clone().addScaledVector(f.n, 0.04);
  let nx = f.n.x, nz = f.n.z, corner = false;

  for (const t of hit.slice(1)) {
    if (Math.abs(t.n.dot(f.n)) > 0.35) continue;
    const spacing = q.clone().sub(t.p).dot(t.n);
    if (spacing > -0.05 && spacing < 0.24) { q.addScaledVector(t.n, 0.04 - spacing); nx += t.n.x; nz += t.n.z; corner = true; break; }
  }
  return { x: q.x, z: q.z, aimDir: grad(Math.atan2(nz, nx)), corner };
}

export function openingOfName(k) {
  if (k._spOpening && k._spOpening.data === k._data) return k._spOpening.l;
  const l = ((k._data && k._data.object) || []).map((o) => o.n).filter((n) => OPENING_RE.test(n));
  k._spOpening = { data: k._data, l };
  return l;
}

export function openingNear(k, x, z, max = 1.5, only = null) {
  let bestOf = null, bd = Infinity;
  for (const n of only ? [only] : openingOfName(k)) {
    const b = k._itemsBox(n); if (!b) continue;
    const dd = Math.hypot(Math.max(b.min.x - x, 0, x - b.max.x), Math.max(b.min.z - z, 0, z - b.max.z));
    if (dd < bd) { bd = dd; bestOf = { n, b }; }
  }
  if (!bestOf || bd > max) return null;
  const b = bestOf.b, cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, alongX = b.max.x - b.min.x >= b.max.z - b.min.z;
  const out = { turnedOn: bestOf.n, y: b.max.y - 0.06 };

  const side = (v, lo, hi, a, bb) => (v < lo ? a : v > hi ? bb : k._iRoom(...(alongX ? [out.x, a] : [a, out.z])) ? a : bb);
  if (alongX) { out.x = x < cx ? b.min.x + 0.06 : b.max.x - 0.06; out.z = side(z, b.min.z, b.max.z, b.min.z - 0.03, b.max.z + 0.03); }
  else { out.z = z < cz ? b.min.z + 0.06 : b.max.z - 0.06; out.x = side(x, b.min.x, b.max.x, b.min.x - 0.03, b.max.x + 0.03); }
  return out;
}

/* Is there a wall between two points, half a metre over the floor? */
function wallBetween(k, floor, x, z, x2, z2) {
  const l = Math.hypot(x2 - x, z2 - z), goal = wallGoal(k); if (l < 0.01 || !goal.length) return false;
  const ray = (k._spRay ||= new THREE.Raycaster()); ray.set(new THREE.Vector3(x, floor + 0.5, z), new THREE.Vector3((x2 - x) / l, 0, (z2 - z) / l)); ray.far = l;
  return ray.intersectObjects(goal, true).length > 0;
}
/* The nearest thing with water: by its name in a ready-made model, by its kind when somebody has furnished with it. room = where the sensor is; what stands on another floor or behind a wall is not near. */
export function leakNear(k, x, z, max = 0.8, room = null) {
  const floor = room && room.storey ? room.y || 0 : 0, W = water(), things = new Map(W ? W.waterThings(k).map((t) => [t.id, t]) : []);
  const reach = (t, px, pz) => (t.room && t.room.id) === (room && room.id) || (!!t.room && !!room && (t.room.storey || 0) === (room.storey || 0) && wallGoal(k).length > 0 && !wallBetween(k, floor, x, z, px, pz));
  let bestOf = null, bd = Infinity;
  for (const [n, b] of k._objBox()) {
    const t = things.get(n), px = Math.min(Math.max(x, b.min.x), b.max.x), pz = Math.min(Math.max(z, b.min.z), b.max.z), dd = Math.hypot(px - x, pz - z);
    if (dd > max || (t ? !reach(t, px, pz) : /^fm_/.test(n) || !LEAK_RE.test(n) || b.min.y > floor + 1.2 || b.max.y < floor - 0.5)) continue;
    if (dd < bd || (dd === bd && t && bestOf.t && t.level < bestOf.t.level)) { bd = dd; bestOf = { n, b, t }; }   // a dishwasher under the worktop goes before the worktop
  }
  if (!bestOf) return null;
  const b = bestOf.b;
  let px = Math.min(Math.max(x, b.min.x), b.max.x), pz = Math.min(Math.max(z, b.min.z), b.max.z);
  const indoor = px === x && pz === z;
  if (indoor) {
    const sides = [[x - b.min.x, "x0"], [b.max.x - x, "x1"], [z - b.min.z, "z0"], [b.max.z - z, "z1"]].sort((a, c) => a[0] - c[0]).map((s) => s[1]);
    const free = { x0: [b.min.x - 0.3, z], x1: [b.max.x + 0.3, z], z0: [x, b.min.z - 0.3], z1: [x, b.max.z + 0.3] }, inRoom = ([a, c]) => (k._roomAt(a, c, floor + 0.1) || {}).id === (room && room.id) && !wallBetween(k, floor, x, z, a, c);
    const kv = (bestOf.t && room && sides.find((s) => inRoom(free[s]))) || sides[0];   // not in behind a machine that stands against the wall
    if (kv === "x0") px = b.min.x - 0.05; else if (kv === "x1") px = b.max.x + 0.05; else if (kv === "z0") pz = b.min.z - 0.05; else pz = b.max.z + 0.05;
  } else {
    const dx = x - px, dz = z - pz, l = Math.hypot(dx, dz) || 1;
    px += (dx / l) * 0.05; pz += (dz / l) * 0.05;
  }
  return { n: bestOf.n, x: px, z: pz };
}

export function onInnerWall(k, x, z, y) {
  const w = k._roomAt && wallNear(k, x, z, y); if (!w) return false;
  const nx = Math.cos((w.aimDir * Math.PI) / 180), nz = Math.sin((w.aimDir * Math.PI) / 180);
  return !!(k._roomAt(w.x + nx * 0.15, w.z + nz * 0.15) && k._roomAt(w.x - nx * 0.29, w.z - nz * 0.29));
}

export function putAt(k, cat, p, x, z, snap, height) {
  if (cat === "leak") water();
  const room = roomOf(k, p, x, z, snap), up = room && room.storey ? room.y + 0.5 : undefined, g = floorY(k, x, z, up), std = STD[cat] || {}, out = { x, z, floor: g, modeKey: p.modeKey, turnedOn: p.turnedOn || null, aimDir: p.aimDir, missing: false };
  const stdH = g + (std.h != null ? std.h : height);
  if (out.modeKey === "opening") {
    const o = snap ? openingNear(k, x, z) : null;
    if (o) Object.assign(out, { x: o.x, z: o.z, y: o.y, turnedOn: o.turnedOn });
    else if (snap) { out.modeKey = "auto"; out.turnedOn = null; out.error = "No door or window within 1.5 m – it stands on whatever is underneath instead (e.g. the freezer). Drag it closer to an opening and choose Door/window."; }
    else if (out.turnedOn && !k._isItems(out.turnedOn)) { out.missing = true; out.y = Number.isFinite(p.h) ? p.h : g + 1.2; }
    else out.y = Number.isFinite(p.h) ? p.h : (() => { const b = out.turnedOn && k._itemsBox(out.turnedOn); return b ? b.max.y - 0.06 : g + 1.2; })();
  }
  if (out.modeKey === "wall") {
    out.y = Number.isFinite(p.h) && !out.error ? p.h : stdH;
    if (snap) {
      const w = wallNear(k, x, z, g + 0.5);
      if (w) {
        Object.assign(out, { x: w.x, z: w.z, corner: w.corner });
        const diff = Number.isFinite(out.aimDir) ? Math.abs(((w.aimDir - out.aimDir + 540) % 360) - 180) : 999;
        if (AIMABLE.has(cat) && (diff > 95 || w.corner)) out.aimDir = w.aimDir;
      } else if (!out.error) out.error = "No wall within 60 cm – it stands free. Drag it towards a wall.";
    }
  } else if (out.modeKey === "roof") out.y = roofY(k, x, z, g, snap || up != null ? room : null);
  else if (out.modeKey === "floor") {
    if (snap && cat === "leak") { const l = leakNear(k, x, z, 0.8, room); if (l) Object.assign(out, { x: l.x, z: l.z, near: l.n }); }
    out.y = floorY(k, out.x, out.z, up) + 0.08;
  } else if (out.modeKey === "auto") {
    if (!snap && out.turnedOn && !/^(golv_|mark|ground_plot)/.test(out.turnedOn) && !k._isItems(out.turnedOn)) { out.missing = true; out.y = Number.isFinite(p.h) ? p.h : stdH; }
    else { const s = surfaceUnder(k, x, z, { y: up }); if (s) { out.y = s.y + 0.1; out.turnedOn = s.turnedOn; out.surface = s.y; } else out.y = g + 0.1; }
  } else if (out.modeKey === "own") out.y = Number.isFinite(p.h) ? p.h : stdH;
  if (out.y == null) out.y = stdH;
  if (AIMABLE.has(cat) && !Number.isFinite(out.aimDir)) {
    const w = wallNear(k, out.x, out.z, g + 0.5, 0.8), r = room;
    out.aimDir = w ? w.aimDir : r && r.box ? grad(Math.atan2((r.box[1] + r.box[3]) / 2 - out.z, (r.box[0] + r.box[2]) / 2 - out.x)) : 0;
  }
  out.h = out.y;
  return out;
}

export function sensorPlaceText(u, nameLabel) {
  const m = (v) => (Number.isFinite(v) ? v.toFixed(2).replace(".", globalThis.sgD || ",") + " m" : "");
  const over = Number.isFinite(u.y) && Number.isFinite(u.floor) ? u.y - u.floor : u.h;
  if (u.missing) return u.modeKey === "opening" ? say("The door/window no longer exists in the model – it stays at {a}. Drag it to the right opening.", { a: m(over) }) : placeText({ missing: true, h: over }, nameLabel);
  switch (u.modeKey) {
    case "opening": return !u.turnedOn ? "Not attached to any door or window yet. Drag it there" : say("In the upper corner of the frame at {a}", { a: say(nameLabel(u.turnedOn)).toLowerCase() });
    case "wall": return say(u.corner ? "In the corner, {a} above the floor" : "On the wall, {a} above the floor", { a: m(over) });
    case "roof": return "In the ceiling";
    case "floor": return u.near ? say("On the floor by {a}", { a: say(nameLabel(u.near)).toLowerCase() }) : "On the floor";
    case "auto": return placeText({ modeKey: "auto", turnedOn: u.turnedOn, surface: u.surface }, nameLabel);
    case "own": return say("Custom height, {a} above the floor", { a: m(over) });
  }
  return "";
}

export const aimDirText = (r) => {
  if (!Number.isFinite(r)) return "";

  const v = ["east", "southeast", "south", "southwest", "west", "northwest", "north", "northeast"][Math.round((((r % 360) + 360) % 360) / 45) % 8];
  return say("facing {a} ({b}°)", { a: say(v), b: Math.round(((r % 360) + 360) % 360) });
};

let randTex = null;
function stripes() {
  if (randTex) return randTex;
  const c = cloth(64);
  const x = c.getContext("2d"); x.fillStyle = "#ffffff"; x.fillRect(0, 0, 64, 64);
  x.fillStyle = "#5a5a5a";
  for (let i = -64; i < 128; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 16, 0); x.lineTo(i + 16 + 64, 64); x.lineTo(i + 64, 64); x.closePath(); x.fill(); }
  randTex = new THREE.CanvasTexture(c); randTex.wrapS = randTex.wrapT = THREE.RepeatWrapping; randTex.colorSpace = THREE.SRGBColorSpace;
  return randTex;
}

export function buildCone(k, sx, sy, sz, floor, aimDir, angle, range) {
  const N = 28, a0 = ((aimDir - angle / 2) * Math.PI) / 180, sp = (angle * Math.PI) / 180, goal = wallGoal(k);
  const ray = (k._spRay ||= new THREE.Raycaster()), o = new THREE.Vector3(sx, floor + 0.5, sz), d = new THREE.Vector3();
  const y = floor + 0.03, pos = [sx, y, sz], uv = [sx * 1.5, sz * 1.5], idx = [], edge = [];
  for (let i = 0; i <= N; i++) {
    const a = a0 + (sp * i) / N; d.set(Math.cos(a), 0, Math.sin(a)); ray.set(o, d); ray.far = range;
    const t = goal.length ? ray.intersectObjects(goal, true).find((q) => q.face) : null, r = t ? t.distance : range;
    const px = sx + d.x * r, pz = sz + d.z * r;
    pos.push(px, y, pz); uv.push(px * 1.5, pz * 1.5);
    if (i) idx.push(0, i, i + 1);
    if (i === 0 || i === N) edge.push(sx, sy, sz, px, y, pz);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  const mat = new THREE.MeshBasicMaterial({ color: 0xc4cfdc, map: stripes(), transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
  const fl = new THREE.Mesh(geo, mat); fl.renderOrder = 18;
  const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.Float32BufferAttribute(edge, 3));
  const lin = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xc4cfdc, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false }));
  lin.renderOrder = 18;
  const g = new THREE.Group(); g.name = "cone"; g.add(fl, lin); g.userData = { fl, lin };
  return g;
}
export function coneTurnOn(cone, motion) {
  const { fl, lin } = cone.userData;
  fl.material.color.set(motion ? 0xefe4d0 : 0xc4cfdc); fl.material.opacity = motion ? 0.65 : 0.45;
  lin.material.color.set(motion ? 0xefe4d0 : 0xc4cfdc);
}
export function clearCone(cone) {
  if (!cone) return;
  cone.parent && cone.parent.remove(cone);
  for (const c of cone.children.length ? cone.children : [cone]) { c.geometry.dispose(); c.material.dispose(); }
}

export function buildOpenFrame(k, turnedOn) {
  const b = turnedOn && k._itemsBox(turnedOn); if (!b) return null;
  const s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
  const geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(Math.max(s.x, 0.06) + 0.04, s.y + 0.04, Math.max(s.z, 0.06) + 0.04));
  const l = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xff7d5c, depthTest: false, transparent: true, toneMapped: false }));
  l.position.copy(c); l.renderOrder = 23; l.name = "open";
  return l;
}
