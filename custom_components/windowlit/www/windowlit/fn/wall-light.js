/* How well lit the walls of the rooms are, for Light level. Pure: no card, no scene.
   A wall is only where the model has one: a window, a doorway and an open side between two rooms give no surface to light. */
import { THREE } from "../overview.js";
import { obstacle } from "./rays.js";
import { openWithWalls } from "./see-through-walls.js";
import { groundStorey } from "./storey-name.js";

export const CELL = 0.25, SIZE = 8;   // metres, and how many numbers describe a cell
const STEP = 0.02, INSIDE = 0.3, BEYOND = 0.35, HIGH = 2.4;   // metres: more than this between the two ends of a cell and it is not one surface, where the ray starts inside the line of the room, how far past it a wall may stand, and the part of the wall that counts

const ray = new THREE.Ray(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), here = new THREE.Vector3(), ab = new THREE.Vector3(), ac = new THREE.Vector3();

export function hitAt(list, from, dir, far) {   // distance to the first surface that faces the ray, or null
  let best = null; ray.origin.copy(from); ray.direction.copy(dir);
  for (const o of list) {
    if (!ray.intersectsBox(o.box)) continue;
    const t = o.tri;
    for (let j = 0; j < t.length; j += 9) {
      a.set(t[j], t[j + 1], t[j + 2]); b.set(t[j + 3], t[j + 4], t[j + 5]); c.set(t[j + 6], t[j + 7], t[j + 8]);
      if (!ray.intersectTriangle(a, b, c, false, here)) continue;
      const d = here.distanceTo(from); if (d > far || (best != null && d >= best)) continue;
      const n = ab.subVectors(b, a).cross(ac.subVectors(c, a)).normalize(); if (Math.abs(n.dot(dir)) < 0.9) continue;
      best = d;
    }
  }
  return best;
}

const roomOf = (rooms, x, z, storey) => rooms.findIndex((r) => (r.storey || 0) === storey && x >= r.box[0] && x <= r.box[2] && z >= r.box[1] && z <= r.box[3]);

/* rooms: [{ box, poly?, floor, storey?, outdoor? }], occ from rays.js. Gives eight numbers a cell: the middle of it on the wall, the way into the room (x, z), the room, its width and its height.
   parts: a cell that is not all wall, as at a corner or beside a door, is tried again in so many upright strips. So is one that is half on the wall and half on a door that stands further in: in one piece it would hang in the air before the door. */
export function wallCells(rooms, occ, height = HIGH, parts = 1) {
  const out = [], from = new THREE.Vector3(), dir = new THREE.Vector3(), slab = new THREE.Box3();
  rooms.forEach((r, i) => {
    if (r.outdoor) return;
    const [x1, z1, x2, z2] = r.box, P = Array.isArray(r.poly) && r.poly.length > 2 ? r.poly : [[x1, z1], [x2, z1], [x2, z2], [x1, z2]];
    const turned = P.reduce((s, p, j) => { const q = P[(j + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) < 0 ? -1 : 1;
    const y0 = r.floor, tall = Math.min(HIGH, height), rows = Math.round(tall / CELL), up = tall / rows;
    P.forEach((p, j) => {
      const q = P[(j + 1) % P.length], dx = q[0] - p[0], dz = q[1] - p[1], long = Math.hypot(dx, dz); if (long < CELL) return;
      const ux = dx / long, uz = dz / long, nx = -uz * turned, nz = ux * turned, n = Math.max(1, Math.round(long / CELL)), w = long / n;   // n points into the room
      const X = [p[0] + nx * INSIDE, q[0] + nx * INSIDE, p[0] - nx * BEYOND, q[0] - nx * BEYOND], Z = [p[1] + nz * INSIDE, q[1] + nz * INSIDE, p[1] - nz * BEYOND, q[1] - nz * BEYOND];
      slab.min.set(Math.min(...X), y0, Math.min(...Z)); slab.max.set(Math.max(...X), y0 + tall, Math.max(...Z));
      const near = occ.filter((o) => o.box.intersectsBox(slab)); if (!near.length) return;
      dir.set(-nx, 0, -nz);
      for (let s = 0; s < n; s++) {
        const x = p[0] + ux * w * (s + 0.5), z = p[1] + uz * w * (s + 0.5);
        if (roomOf(rooms, x + nx * INSIDE, z + nz * INSIDE, r.storey || 0) !== i) continue;
        for (let k = 0; k < rows; k++) {
          const y = y0 + (k + 0.5) * up, hit = (e) => hitAt(near, from.set(x + nx * INSIDE + ux * w * e, y, z + nz * INSIDE + uz * w * e), dir, INSIDE + BEYOND);
          const piece = (at, part) => { const d0 = hit(at - 0.4 * part), d1 = hit(at + 0.4 * part); if (d0 == null || d1 == null) return false; const step = parts > 1 && Math.abs(d0 - d1) > STEP; if (step && part === 1) return false; const d = step ? Math.max(d0, d1) : d0, e = ux * w * at, f = uz * w * at; out.push(x + e + nx * (INSIDE - d), y, z + f + nz * (INSIDE - d), nx, nz, i, w * part, up); return true; };
          if (!piece(0, 1) && parts > 1) for (let t = 0; t < parts; t++) piece((t + 0.5) / parts - 0.5, 1 / parts);
        }
      }
    });
  });
  return Float32Array.from(out);
}

/* The cells that are too dark as one shape: squares just inside the wall, drawn from the room only. The pattern is measured in metres, so it is the same on every wall. */
export function darkShape(cells, cls, pattern = 0.4) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i < cls.length; i++) {
    if (cls[i] !== 1) continue;
    const [x, y, z, nx, nz, , w, up] = cells.subarray(i * SIZE, i * SIZE + SIZE), rx = nz, rz = -nx, h = w / 2, v = pos.length / 3, m = x * rx + z * rz;   // r = to the right, seen from inside the room
    for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      pos.push(x + nx * 0.015 + rx * h * s, y + (up / 2) * t, z + nz * 0.015 + rz * h * s); uv.push((m + h * s) / pattern, (y + (up / 2) * t) / pattern);
    }
    idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
  }
  return { pos, uv, idx };
}

export const floorOf = (r) => (Number.isFinite(r.y) ? r.y : Number.isFinite(r.floor) ? r.floor : 0);   // in the model floor is the name of a mesh

/* The cells of the house on a card, with the rooms they belong to: worked out once for a model, about 15 ms for a villa. */
export const cellsOf = (k) => cells(k, "_wallCells", k._data.ceilHeight);
/* The low part of the walls all the way into the corners, for the light on them (room-fill.js). Light level counts whole cells and has the list above. */
export const lowCellsOf = (k, height) => cells(k, "_lowCells", Math.min(height, k._data.ceilHeight || height), 6);
function cells(k, name, height, parts) {
  const C = k[name]; if (C && C.d === k._data) return C;
  const rooms = (k._data.room || []).filter((r) => Array.isArray(r.box) && r.box.length === 4).map((r) => ({ id: r.id, box: r.box, poly: r.poly, floor: floorOf(r), storey: r.storey || 0, outdoor: r.outdoor }));
  let list = new Float32Array(0); try { list = wallCells(rooms, obstacle(k), height, parts); } catch (e) { console.error("windowlit: the walls of the rooms", e); }
  return (k[name] = { d: k._data, rooms, list });
}

export const shownStorey = (k) => k._storey ?? groundStorey(k._data);   // the storeys above lie with the roof until one of them is chosen
export function wallFit(k, i = shownStorey(k)) {   // seen from inside the walls are lowered: how much, and from which height
  const up = i && k._storeys && (k._storeys.relocated || []).find((q) => q[4] === i && /^vagg_/.test(q[0].name));
  return up ? { s: up[0].scale.y, y: up[0].position.y } : { s: i > groundStorey(k._data) || !k._wall ? 1 : k._wall.scale.y, y: (k._wall && k._wall.position.y) || 0 };
}
/* A mesh of darkShape that stays on the walls while they are lowered and raised. */
export function onWalls(k, F, material, name) {
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(F.pos, 3)); if (F.uv) g.setAttribute("uv", new THREE.Float32BufferAttribute(F.uv, 2)); if (F.colour) g.setAttribute("color", new THREE.Float32BufferAttribute(F.colour, 4)); g.setIndex(F.idx);
  const m = new THREE.Mesh(g, openWithWalls(k, material)); m.name = name; m.raycast = () => {}; m.frustumCulled = false;
  m.onBeforeRender = () => { const f = wallFit(k); if (m.scale.y !== f.s || m.position.y !== f.y) { m.scale.y = f.s; m.position.y = f.y; m.updateMatrixWorld(true); } };
  k._scen.add(m); return m;
}
