



import { groundAt, within } from "./ground-height.js";
import { data, axes, THREE } from "../overview.js";
import { camera, customCameras, readCameras } from "./camera-data.js";
import { obstacle, cameraSer } from "./rays.js";
import { say } from "./lang.js";
import { turn, heading, reading, towards } from "./camera-aim.js";
import { cornersOf, drawnDoor, frontDoor, leadsOut, leaf } from "./outer-doors.js";
import { floorOf, isOutdoors, onLevel, roomUses } from "./room-use.js";
import { TYPES } from "./kit.js";
import { inSurface, waysOf } from "./yard-surfaces.js";

export { coverageList, coveragePlane, paintCoverage } from "./camera-selection.js";

const STEP = 1;
const EYES = 1.0;
const WEIGHT = { door: 10, windowPaneWithout: 6, road: 3, items: 3, windowPane: 2, cell: 0.3 };
const SUGGESTION = { height: 2.6, fov: 90, range: 14, step: 2, count: 3 };
const WEATHER8 = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"];
const FACADE4 = ["northern", "eastern", "southern", "western"];
// What is worth watching outdoors: its kinds in the catalogue, its name in a ready-made model and what it is called when nobody has named it.
const WATCHED = Object.entries({
  car: ["Car", "bil_kaross", "car carModel suvCar carHatchback carEstate carSedan carSmallElectric carVan carMinivan carCrossover carPickup"],
  shed: ["Shed", "shed", "yardNeighbourShed pitchedShed eavesShedLeft eavesShedRight"],
  tub: ["Hot tub", "hotTub", "hotTub yardSpa roundTub"],
}).map(([sort, [text, ready, kinds]]) => ({ sort, text, ready, kinds: new Set(kinds.split(" ")) }));
const HOUSES = new Set([...WATCHED[1].kinds, "playhouse", "yardPlayhouse", "porchPlayhouse"]), BESIDE = 2.5;   // BESIDE: metres of wall between two garage doors that belong together
const mower = (k) => Object.keys(((k._hassLive || k._hass) || {}).states || {}).filter((e) => e.startsWith("lawn_mower.")).map((e) => [e, "Mower station"]);

const cardName = (n) => String(n || "").replace(/\s*\(.*\)\s*/, "").trim();
function compass(k, dx, dz) {
  const { N, O } = axes(k); return (Math.atan2(dx * O[0] + dz * O[1], dx * N[0] + dz * N[1]) * 180 / Math.PI + 360) % 360;
}
export const weather8 = (k, dx, dz) => WEATHER8[Math.round(compass(k, dx, dz) / 45) % 8];
const facade4 = (k, dx, dz) => FACADE4[Math.round(compass(k, dx, dz) / 90) % 4];
function distSeg(px, pz, a, b) { const vx = b[0] - a[0], vz = b[1] - a[1], L2 = vx * vx + vz * vz || 1, t = Math.max(0, Math.min(1, ((px - a[0]) * vx + (pz - a[1]) * vz) / L2)); return Math.hypot(px - a[0] - t * vx, pz - a[1] - t * vz); }


const isFlat = (d) => d.type === "apartment", storeyOf = (r) => (r && r.storey) || 0;
/** Can somebody reach that floor of a flat from the ground? A house stands on it. */
const inReach = (d, r) => !isFlat(d) || (!((d.building || {}).tr > 0) && storeyOf(r) === 0);

/** What is furnished, with its kind: { id, f, type }. A copy is of the same kind as what it was copied from. */
function furnished(k) {
  const d = k._data, all = { ...d.planItems, ...k._fmStorage }, out = [];
  for (const [id, f] of Object.entries(all)) {
    if (!f || f.hidden) continue;
    const g = f.copyOf && (d.furnishings || {})[f.copyOf], from = f.copyOf && (all[f.copyOf] || (Array.isArray(g) && all[g[0]])), type = f.type || (from && from.type); if (type) out.push({ id, f, type });
  }
  return out;
}
/** The room a point is in, seen from above and by its height. */
const roomsAt = (d, x, y, z) => (d.room || []).filter((r) => r.box && onLevel(d, r, y) && within(x, z, cornersOf(r)));

/** The cars, the sheds and the hot tubs that stand outdoors: [{ id, sort, text, box, sides, named }]. sides = only its sides are looked at, its roof is not in the box.
 *  named = a part of a ready-made model, which keeps every point it has had. */
function outdoorThings(k, uses) {
  const d = k._data, B = k._objBox(), flat = isFlat(d), plot = Array.isArray(d.plotBoundary) && d.plotBoundary.length > 2 ? d.plotBoundary : null, list = furnished(k), out = [];
  for (const { sort, text, ready, kinds } of WATCHED) {
    if (flat && sort !== "tub") continue;
    if (B.has(ready)) out.push({ id: ready, sort, text: say(text), box: B.get(ready), named: true });
    if (sort === "shed") for (const b of d.bodyList || []) {   // a shed that is drawn as a building of its own
      const rooms = b.type === "shed" && b.box ? (d.room || []).filter((r) => r.body === b.id && r.box) : []; if (!rooms.length || rooms.some((r) => uses[r.id].use === "garage")) continue;
      const y = Math.min(...rooms.map(floorOf)); out.push({ id: "body_" + b.id, sort, text: (rooms.length === 1 && cardName(rooms[0].nameLabel)) || say(text), box: new THREE.Box3(new THREE.Vector3(b.box[0], y, b.box[1]), new THREE.Vector3(b.box[2], y + 2, b.box[3])), sides: true });
    }
    for (const { id, f, type } of list) {
      const box = kinds.has(type) && B.get(id); if (!box) continue;
      const c = box.getCenter(new THREE.Vector3()), rooms = roomsAt(d, c.x, c.y, c.z);
      if (rooms.some((r) => !isOutdoors(d, r)) || (flat && !rooms.some((r) => inReach(d, r)))) continue;
      if (sort !== "car" && plot && !within(c.x, c.z, plot)) continue;   // the neighbour's
      const usual = (TYPES[type] || {}).nameLabel, own = String(f.nameLabel || "").trim(); out.push({ id, sort, text: own && own !== usual && own !== say(usual || "") ? own : say(text), box });
    }
  }
  return out;
}

/** What the garage doors are called. Left and right, as seen from outside, are for two that sit beside each other in the same wall. gates: [{ goal, o, out: [x, z], room }]. */
function nameGates(gates) {
  const beside = (a, b) => {
    const dx = b.o.x - a.o.x, dz = b.o.z - a.o.z, [nx, nz] = a.out; if (nx * b.out[0] + nz * b.out[1] < 0.95 || Math.abs(dx * nx + dz * nz) > 0.5) return false;
    return Math.abs(dx * nz - dz * nx) - (a.o.width + b.o.width) / 2 < BESIDE;
  };
  const rooms = new Set(gates.map((g) => g.room));
  for (const g of gates) {
    const near = gates.filter((q) => q !== g && beside(g, q)), [q] = near;
    if (near.length === 1 && gates.filter((r) => r !== q && beside(q, r)).length === 1) g.goal.text = say((g.o.x - q.o.x) * g.out[1] - (g.o.z - q.o.z) * g.out[0] > 0 ? "Garage door right" : "Garage door left");
    else g.goal.text = rooms.size > 1 && g.room ? say("Garage door in {a}", { a: g.room }) : say("Garage door");
  }
}


function goalList(k, hasSensor) {
  const d = k._data, B = k._objBox(), level = (d.mark && d.mark.level) || 0, y = level + EYES, out = [], main = frontDoor(k), front = main && main.sure ? main.n : "ytterdorr", flat = isFlat(d), uses = roomUses(k), gates = [];
  const roomN = (x, z) => { const r = k._roomAt(x, z, y); return r ? cardName(r.nameLabel) : ""; };

  for (const [n, b] of B) {
    if (!leadsOut(d, n) || /^fonster_sned/.test(n)) continue;
    const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), alongX = s.x < s.z;
    let p = null, indoor = ""; const own = drawnDoor(d, n);
    if (own && n !== front && own.outside && isOutdoors(d, own.outside) && !inReach(d, own.room)) continue;   // a balcony nobody can climb onto
    if (own) { const a = own.angle * Math.PI / 180; p = new THREE.Vector3(own.x + Math.cos(a) * 0.55, Math.max(c.y, y), own.z + Math.sin(a) * 0.55); indoor = cardName(own.room.nameLabel); }   // straight out, also from a slanting wall and onto a balcony
    else for (const sgn of [1, -1]) {
      const px = c.x + (alongX ? sgn * (s.x / 2 + 0.5) : 0), pz = c.z + (alongX ? 0 : sgn * (s.z / 2 + 0.5));
      if (!k._roomAt(px, pz)) { p = new THREE.Vector3(px, Math.max(c.y, y), pz); indoor = roomN(c.x - (alongX ? sgn : 0) * (s.x / 2 + 0.5), c.z - (alongX ? 0 : sgn) * (s.z / 2 + 0.5)); }
    }
    if (!p) continue;
    const windowPane = /^fonster_/.test(n), port = /^garageport_/.test(n);
    const text = n === front ? say("Exterior door") : port ? "" : windowPane ? say(indoor ? "Window in {a}" : "Window", { a: indoor }) : /^altandorr/.test(n) ? say(indoor ? "Patio door in {a}" : "Patio door", { a: indoor }) : say(indoor ? "Door in {a}" : "Door", { a: indoor });
    out.push({ type: windowPane ? (hasSensor.has(n) ? "windowPane" : "windowPaneWithout") : "door", keyName: n, text, pkt: [p], fly: [c.x, c.z], obj: n });
    if (port) {
      const o = leaf((d.object || []).find((q) => q.n === n)) || { x: c.x, z: c.z, angle: alongX ? 0 : 90, width: Math.max(s.x, s.z) }, a = o.angle * Math.PI / 180, sgn = (p.x - c.x) * Math.cos(a) + (p.z - c.z) * Math.sin(a) < 0 ? -1 : 1;
      gates.push({ goal: out[out.length - 1], o, out: [sgn * Math.cos(a), sgn * Math.sin(a)], room: indoor });
    }
  }
  nameGates(gates);

  const surfaces = [["mark_gang", "The path to the front door"], ["mark_uppfart", "The driveway"]];
  for (const [n, text] of surfaces) {
    const b = B.get(n); if (!b) continue;
    const pkt = [], nx = Math.max(1, Math.round((b.max.x - b.min.x) / STEP)), nz = Math.max(1, Math.round((b.max.z - b.min.z) / STEP));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) pkt.push(new THREE.Vector3(b.min.x + (i + 0.5) * (b.max.x - b.min.x) / nx, y, b.min.z + (j + 0.5) * (b.max.z - b.min.z) / nz));
    out.push({ type: "road", keyName: "vag:" + n, text: say(text), pkt, parts: true, fly: [(b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2] });
  }
  for (const kind of flat ? [] : ["path", "driveway"]) for (const w of waysOf(k, kind)) {   // a drawn home: one goal for all the parts that belong together, with a point per square metre that lies on it
    const [x0, z0, x1, z1] = w.box, all = [], on = (x, z) => w.parts.some((s) => inSurface(s, x, z)), nx = Math.max(1, Math.round((x1 - x0) / STEP)), nz = Math.max(1, Math.round((z1 - z0) / STEP)), sx = (x1 - x0) / nx, sz = (z1 - z0) / nz;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const q = [[0.5, 0.5], [0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]].map(([a, b]) => [x0 + (i + a) * sx, z0 + (j + b) * sz]).find(([x, z]) => on(x, z)); if (q) all.push(q); }
    if (!all.length) all.push([w.parts[0].x, w.parts[0].z]);
    const open = all.filter(([x, z]) => !k._roomAt(x, z)), area = w.parts.reduce((m, s) => m + s.area, 0), mid = ["x", "z"].map((c) => w.parts.reduce((m, s) => m + s[c] * s.area, 0) / area);
    const text = kind === "driveway" ? say("The driveway") : w.doors.some((o) => o.n === front) ? say("The path to the front door") : w.doors.length ? say("The path to the door in {a}", { a: cardName(w.doors[0].room && w.doors[0].room.nameLabel) }) : say("The path");
    out.push({ type: "road", keyName: "vag:" + w.parts[0].n, text, pkt: (open.length ? open : all).map(([x, z]) => new THREE.Vector3(x, groundAt(d, x, z) + EYES, z)), parts: true, fly: mid });
  }
  const t = !flat && d.mark && d.mark.plot, roads = (data(k).roads || []).filter((v) => Array.isArray(v.p));
  if (t) {
    const [x0, z0, x1, z1] = t, edges = [[x0, z0, x1, z0, 0, 1], [x0, z1, x1, z1, 0, -1], [x0, z0, x0, z1, 1, 0], [x1, z0, x1, z1, -1, 0]];
    for (const [ax, az, bx, bz, nx, nz] of edges) {
      const mx = (ax + bx) / 2, mz = (az + bz) / 2;
      let road = null, min = Infinity;
      for (const v of roads) for (let i = 1; i < v.p.length; i++) { const dd = distSeg(mx - nx * 3, mz - nz * 3, v.p[i - 1], v.p[i]) - (v.width || 5) / 2; if (dd < min) { min = dd; road = v.nameLabel; } }
      if (min > 12) continue;
      const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.floor(L / 2)), pkt = [];
      for (let i = 0; i < n; i++) { const f = (i + 0.5) / n, px = ax + (bx - ax) * f + nx * 2, pz = az + (bz - az) * f + nz * 2; if (!k._roomAt(px, pz)) pkt.push(new THREE.Vector3(px, y, pz)); }
      if (pkt.length) out.push({ type: "road", keyName: "kant:" + ax + "," + az, text: say("The plot edge towards {a} ({b})", { a: road, b: say(weather8(k, -nx, -nz)) }), pkt, parts: true, fly: [mx + nx * 2, mz + nz * 2] });
    }
  }

  const items = outdoorThings(k, uses), addThing = ({ id, text, box: b, sides, named }) => {
    const c = b.getCenter(new THREE.Vector3()), yy = Math.min(Math.max(c.y, y), b.max.y);
    const all = [...(sides ? [] : [new THREE.Vector3(c.x, b.max.y + 0.3, c.z)]), new THREE.Vector3(b.min.x - 0.4, yy, c.z), new THREE.Vector3(b.max.x + 0.4, yy, c.z), new THREE.Vector3(c.x, yy, b.min.z - 0.4), new THREE.Vector3(c.x, yy, b.max.z + 0.4)];
    const open = named ? all : all.filter((p) => !roomsAt(d, p.x, p.y, p.z).some((r) => !isOutdoors(d, r)));   // close to a wall a point beside it may lie in the room behind: a camera in there does not see the car
    out.push({ type: "items", keyName: "obj:" + id, text, pkt: open.length ? open : all, fly: [c.x, c.z] });
  };
  for (const q of items) if (q.sort === "car") addThing(q);
  const garages = flat ? [] : (d.room || []).filter((r) => r.box && uses[r.id].use === "garage");
  for (const r of garages) {
    const [x0, z0, x1, z1] = r.box, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, name = cardName(r.nameLabel), all = [[cx, cz], [x0 + 1, cz], [x1 - 1, cz], [cx, z0 + 1], [cx, z1 - 1]], own = all.filter(([x, z]) => within(x, z, cornersOf(r)));
    out.push({ type: "items", keyName: "obj:rum:" + r.id, text: garages.length > 1 && name && name !== say("Garage") ? say("{a} (inside)", { a: name }) : say("Garage (inside)"), pkt: (own.length ? own : all).map(([x, z]) => new THREE.Vector3(x, floorOf(r) + 1.5, z)), fly: [cx, cz] });
  }
  for (const q of items) if (q.sort !== "car") addThing(q);
  if (!flat) for (const [e, text] of mower(k)) { const m = k._entPoint(e); if (m) out.push({ type: "items", keyName: "obj:ent:" + e, text: say(text), pkt: [new THREE.Vector3(m.x, y, m.z)], fly: [m.x, m.z] }); }

  const num = {}; for (const m of out) num[m.text] = (num[m.text] || 0) + 1;
  const nr = {}; for (const m of out.slice().sort((a, b) => a.fly[0] - b.fly[0] || a.fly[1] - b.fly[1])) if (num[m.text] > 1) { nr[m.text] = (nr[m.text] || 0) + 1; m.text += " " + nr[m.text]; }
  return out;
}


/** Does a point lie on the ground a thing stands on? It may be turned, so its box is not enough; a copy has no measures of its own and is read by its box. */
function footprint({ f }, b) {
  if (!f.m) return (x, z) => x >= b.min.x && x <= b.max.x && z >= b.min.z && z <= b.max.z;
  const v = (f.aimDir || 0) * Math.PI / 180, c = Math.cos(v), s = Math.sin(v); return (x, z) => Math.abs((x - f.x) * c - (z - f.z) * s) <= f.m[0] / 200 && Math.abs((x - f.x) * s + (z - f.z) * c) <= f.m[1] / 200;
}
function gridLines(k) {
  const d = k._data, t = d.mark && d.mark.plot; if (!t || isFlat(d)) return null;
  const level = d.mark.level || 0, B = k._objBox(), house = ["shed", "playhouse"].map((n) => B.get(n)).filter(Boolean), stands = furnished(k).filter((q) => HOUSES.has(q.type) && B.has(q.id)).map((q) => footprint(q, B.get(q.id)));
  const nx = Math.round((t[2] - t[0]) / STEP), nz = Math.round((t[3] - t[1]) / STEP), num = new Int8Array(nx * nz), pkt = [];
  const v = new THREE.Vector3();
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = t[0] + (i + 0.5) * STEP, z = t[1] + (j + 0.5) * STEP;
    if (k._roomAt(x, z) || house.some((b) => b.containsPoint(v.set(x, b.min.y + 0.1, z))) || stands.some((on) => on(x, z))) { num[j * nx + i] = -1; continue; }
    pkt.push({ i: j * nx + i, p: new THREE.Vector3(x, groundAt(d, x, z) + EYES, z) });
  }
  return { x0: t[0], z0: t[1], nx, nz, step: STEP, num, pkt, level };
}


function candidates(k) {
  const out = [];
  for (const r of k._room || []) {
    if (!r.box) continue;
    const [x0, z0, x1, z1] = r.box, edges = [[x0, z0, x1, z0, 0, -1], [x0, z1, x1, z1, 0, 1], [x0, z0, x0, z1, -1, 0], [x1, z0, x1, z1, 1, 0]];
    for (const [ax, az, bx, bz, nx, nz] of edges) {
      const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / SUGGESTION.step));
      for (let i = 0; i < n; i++) {
        const f = (i + 0.5) / n, wx = ax + (bx - ax) * f, wz = az + (bz - az) * f;
        if (k._roomAt(wx + nx * 0.4, wz + nz * 0.4)) continue;
        const modeKey = [wx + nx * 0.1, wz + nz * 0.1];
        for (const v of [0, 45, -45]) {
          const a = v * Math.PI / 180, dx = nx * Math.cos(a) - nz * Math.sin(a), dz = nx * Math.sin(a) + nz * Math.cos(a);
          out.push({ modeKey, goal: [modeKey[0] + dx * 5, modeKey[1] + dz * 5], height: SUGGESTION.height, fov: SUGGESTION.fov, range: SUGGESTION.range, room: cardName(r.nameLabel), facade: facade4(k, nx, nz), against: weather8(k, dx, dz), straight: v === 0 });
        }
      }
    }
  }
  return out;
}


function ser(occ, c, P) {
  const cp = new THREE.Vector3(c.modeKey[0], c.height, c.modeKey[1]), r = c.range + 0.5;
  const near = occ.filter((o) => o.box.distanceToPoint(cp) <= r), out = [];
  for (let i = 0; i < P.length; i++) if (cameraSer(near, c, P[i])) out.push(i);
  return out;
}

// The cameras as they are turned. A new direction counts first when the camera has kept it for a while: the calculation is heavy, and a camera on its way sees nothing for long.
const REST = 3000, APART = 5, held = new WeakMap(), alike = (a, b) => (a == null || b == null ? a == b : Math.abs(turn(a - b)) < APART);
export function camerasNow(k, start, now = Date.now()) {
  const h = k._hassLive || k._hass; let mem = held.get(k); if (!mem || start) held.set(k, (mem = new Map()));
  return customCameras(h, k._config?.camera).map(({ id }) => {
    const c = camera(k, id), dir = k._timeT != null ? null : heading(c.heading, reading(h, c));   // in Time travel the direction then is not known
    let s = mem.get(id); if (!s) mem.set(id, (s = { dir, next: dir, t: now }));
    if (alike(dir, s.dir)) s.next = s.dir; else if (!alike(dir, s.next)) { s.next = dir; s.t = now; } else if (now - s.t >= REST) s.dir = dir;
    const aimed = s.dir == null ? c : towards(c, s.dir);
    const saved = k._cctvMode?.cameras?.[id];
    // camera() fills in missing coordinates with guesses. Keep those in the overview only.
    const uncertain = c.fresh && (!c.moved || (saved?.modeKey && !saved.goal && s.dir == null) || (saved?.goal && !saved.modeKey));
    return { ...aimed, uncertain: !!uncertain };
  });
}
export const cameraSig = (k, now) => JSON.stringify(camerasNow(k, false, now).map((x) => [x.id, x.nameLabel, x.uncertain, x.modeKey, x.goal, x.height, x.fov, x.range]));

// Doors and cameras one by one, for the picture beside a door in Security overview (door-picture.js).
const underRoof = (k, x, z, y, over = 0) => { const r = k._roomAt(x, z, y); return !!r && !r.outdoor && (r.y || 0) + (r.ceilHeight || k._data.ceilHeight || 2.5) + over > y; };
/** The space in front of an outer door, as in the coverage: [{ p, n }], n pointing away from the house. Empty for a door between two rooms. */
export function doorSpots(k, names) {
  const B = k._objBox(), box = new THREE.Box3(); for (const n of names) { const b = B.get(n); if (b) box.union(b); } if (box.isEmpty()) return [];
  const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()), alongX = s.x < s.z, floor = box.min.y + 0.2, out = [];
  for (const sgn of [1, -1]) {
    const n = alongX ? [sgn, 0] : [0, sgn], far = (alongX ? s.x : s.z) / 2 + 0.5, x = c.x + n[0] * far, z = c.z + n[1] * far;
    if (!underRoof(k, x, z, floor)) out.push({ p: new THREE.Vector3(x, Math.max(c.y, box.min.y + EYES), z), n });
  }
  return out;
}
/** A camera in a room. Its height is often a guess, so one a little above the ceiling is still indoors. */
export const indoors = (k, c) => underRoof(k, c.modeKey[0], c.modeKey[1], c.height, 1);
/** The camera that sees one of the places best: near, in the middle of its picture and facing the door. Null when none sees any. */
export function bestView(occ, cameras, spots) {
  let best = null, most = 0;
  for (const c of cameras) for (const { p, n } of spots) {
    if (!cameraSer(occ, c, p)) continue;
    const dx = c.modeKey[0] - p.x, dz = c.modeKey[1] - p.z, d = Math.hypot(dx, dz) || 0.1, gx = c.goal[0] - c.modeKey[0], gz = c.goal[1] - c.modeKey[1];
    const facing = Math.max(0, (dx * n[0] + dz * n[1]) / d), middle = Math.max(0, -(dx * gx + dz * gz) / (d * (Math.hypot(gx, gz) || 1)));
    const score = (0.15 + facing) * (0.5 + 0.5 * middle) / Math.max(d, 1.5); if (score > most) { most = score; best = c; }
  }
  return best;
}


export function coverageRow(k, c) {
  const valid = (p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
  const ready = !c.uncertain && valid(c.modeKey) && valid(c.goal) &&
    (c.modeKey[0] !== c.goal[0] || c.modeKey[1] !== c.goal[1]);
  return { id: c.id, name: c.nameLabel || c.id, ready, inside: ready && indoors(k, c), cells: [] };
}

export async function calculate(k, hasSensor, pause) {
  try { await readCameras(k); } catch (e) {   }
  const occ = obstacle(k), goal = goalList(k, hasSensor), grid = gridLines(k);

  const P = [], owner = [];
  goal.forEach((m, mi) => m.pkt.forEach((p) => { P.push(p); owner.push(mi); }));
  const nGoal = P.length; if (grid) for (const g of grid.pkt) { P.push(g.p); owner.push(-1); }
  const kams = camerasNow(k, true), known = candidates(k), totally = kams.length + known.length;
  let completed = 0;
  const pktNum = new Uint8Array(P.length), goalSeen = goal.map(() => new Set()), pktCctv = P.map(() => null);
  const rows = [];
  for (const c of kams) {
    const row = coverageRow(k, c);
    rows.push(row);
    for (const i of ser(occ, c, P)) {
      pktNum[i]++;
      if (i < nGoal) { goalSeen[owner[i]].add(c.nameLabel); (pktCctv[i] ||= new Set()).add(c.nameLabel); }
      else if (row.ready) row.cells.push(grid.pkt[i - nGoal].i);
    }
    if (!(await pause(++completed / totally))) return null;
  }

  goal.forEach((m, mi) => { m.cameras = [...goalSeen[mi]]; m.num = m.cameras.length; });
  for (const m of goal) if (m.parts) { const idx = P.map((_, i) => i).filter((i) => owner[i] === goal.indexOf(m)); m.share = idx.filter((i) => pktNum[i] > 0).length / idx.length; const unseen = idx.filter((i) => !pktNum[i]).map((i) => P[i]); if (unseen.length) m.fly = [unseen.reduce((s, p) => s + p.x, 0) / unseen.length, unseen.reduce((s, p) => s + p.z, 0) / unseen.length]; }
  let outdoor = 0, en = 0, two = 0;
  if (grid) grid.pkt.forEach((g, gi) => { const a = pktNum[nGoal + gi]; grid.num[g.i] = Math.min(a, 2); outdoor++; if (a >= 1) en++; if (a >= 2) two++; });

  const weight = (i) => (i < nGoal ? WEIGHT[goal[owner[i]].type] / (goal[owner[i]].parts || goal[owner[i]].type === "items" ? goal[owner[i]].pkt.length : 1) : WEIGHT.cell);
  const covered = new Uint8Array(P.length); for (let i = 0; i < P.length; i++) covered[i] = pktNum[i] > 0 ? 1 : 0;
  const knownSer = [];
  for (const c of known) { knownSer.push(ser(occ, c, P)); if (!(await pause(++completed / totally))) return null; }
  const suggestion = [];
  for (let f = 0; f < SUGGESTION.count; f++) {
    let bestOf = -1, bestOfP = 0;
    known.forEach((c, ci) => {
      if (suggestion.some((x) => Math.hypot(x.modeKey[0] - c.modeKey[0], x.modeKey[1] - c.modeKey[1]) < 4)) return;
      let p = 0; for (const i of knownSer[ci]) if (!covered[i]) p += weight(i);
      if (c.straight) p *= 1.02;
      if (p > bestOfP) { bestOfP = p; bestOf = ci; }
    });
    if (bestOf < 0 || bestOfP < 3) break;
    const c = known[bestOf], freshOnes = knownSer[bestOf].filter((i) => !covered[i]);
    const goalNewer = new Set(freshOnes.filter((i) => i < nGoal).map((i) => owner[i])), cells = freshOnes.filter((i) => i >= nGoal).length;
    for (const i of freshOnes) covered[i] = 1;
    suggestion.push(Object.assign({}, c, { score: bestOfP, tacker: [...goalNewer].map((mi) => goal[mi]).sort((a, b) => WEIGHT[b.type] - WEIGHT[a.type]), cells }));
  }
  const guess = kams.filter((c) => c.uncertain).map((c) => c.nameLabel);
  return { rows, goal, grid, outdoor, en, two, suggestion, guess, cameras: kams.map((c) => c.nameLabel) };
}
