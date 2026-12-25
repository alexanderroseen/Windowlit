/* Snow that the wind has pressed against the walls: a thin white skin low on the sides of the house that face the wind, thickest at the ground and
   in the corners. Pure up to wallSnow(): no card, no scene. Drawn as one mesh that opens and lowers with the walls. */
import { THREE } from "../overview.js";
import { obstacle, solid } from "./rays.js";
import { hitAt, onWalls } from "./wall-light.js";
import { groundAt } from "./ground-height.js";
import { placedSolid } from "./plant-heights.js";

const STEP = 0.25, ROWS = 6, OUTSIDE = 0.5, BEYOND = 0.45, OFF = 0.012, FACING = 0.25, IN_FRONT = 0.25;   // metres; a hit nearer than IN_FRONT is a bin or a bench before the wall; FACING = how squarely a wall must meet the wind
const DOOR = /dorr|door|port_|garageport|gate/i, soft = (t) => t * t * (3 - 2 * t), clamp = (v) => Math.max(0, Math.min(1, v));

/** How much there is, 0–1: hours of snowfall, the wind during it (m/s) and the temperature now. It thaws away between 0 and 3 degrees. */
export function clinging(hours, wind, temp) {
  if (!(hours >= 1)) return 0;
  return clamp(0.35 + hours / 12) * clamp(wind / 7) * (Number.isFinite(temp) ? clamp(1 - temp / 3) : 1);
}

/** The sides of the bodies that face the wind and are not inside another body. windTo = the way the wind blows [x, z]. */
export function windwardSides(bodies, windTo) {
  const out = [], inside = (x, z) => bodies.some((b) => x > b.box[0] && x < b.box[2] && z > b.box[1] && z < b.box[3]);
  for (const b of bodies) {
    const [x1, z1, x2, z2] = b.box;
    for (const [ax, az, bx, bz, nx, nz] of [[x1, z1, x2, z1, 0, -1], [x2, z1, x2, z2, 1, 0], [x2, z2, x1, z2, 0, 1], [x1, z2, x1, z1, -1, 0]]) {
      const face = -(nx * windTo[0] + nz * windTo[1]); if (face < FACING) continue;
      out.push({ a: [ax, az], b: [bx, bz], n: [nx, nz], face, open: (x, z) => !inside(x + nx * OUTSIDE, z + nz * OUTSIDE) });
    }
  }
  const near = (p, q) => Math.abs(p[0] - q[0]) < 0.3 && Math.abs(p[1] - q[1]) < 0.3;   // two bodies in a row are one wall, or a slit without snow shows between them
  for (let i = 0; i < out.length; i++) for (let j = 0; j < out.length; j++) {
    const s = out[i], t = out[j]; if (i === j || s.n[0] !== t.n[0] || s.n[1] !== t.n[1] || !near(s.b, t.a)) continue;
    s.b = s.n[0] ? [s.a[0], t.b[1]] : [t.b[0], s.a[1]]; out.splice(j, 1); if (j < i) i--; j = -1;
  }
  return out;
}

/** Triangles with their own strength. occ as from rays.js, ground(x, z) = the height the snow stands on. */
export function wallSnow(bodies, occ, windTo, amount, ground = () => 0) {
  const pos = [], normal = [], colour = [], idx = [], from = new THREE.Vector3(), dir = new THREE.Vector3(), slab = new THREE.Box3();
  if (!(amount > 0.02)) return { pos, normal, colour, idx };
  const high = 0.35 + 0.95 * amount;
  for (const s of windwardSides(bodies, windTo)) {
    const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], long = Math.hypot(dx, dz), n = Math.max(1, Math.round(long / STEP)), ux = dx / long, uz = dz / long, [nx, nz] = s.n;
    slab.makeEmpty(); for (const p of [s.a, s.b]) for (const d of [OUTSIDE, -BEYOND]) slab.expandByPoint(from.set(p[0] + nx * d, -3, p[1] + nz * d)).expandByPoint(from.setY(6));
    const near = occ.filter((o) => o.box.intersectsBox(slab)), walls = near.filter((o) => !DOOR.test(o.n)), doors = near.filter((o) => DOOR.test(o.n)); if (!walls.length) continue;
    dir.set(-nx, 0, -nz); const cols = [];
    for (let i = 0; i <= n; i++) {
      const m = i === 0 ? 0.03 : i === n ? long - 0.03 : (long * i) / n, x = s.a[0] + ux * m, z = s.a[1] + uz * m, col = [], off = [], ys = [];
      if (s.open(x, z)) {
        const y0 = ground(x + nx * 0.2, z + nz * 0.2), corner = Math.exp(-Math.min(m, long - m) / 0.7), wave = 0.82 + 0.1 * Math.sin(m * 1.9 + s.a[0]) + 0.08 * Math.sin(m * 4.7 + s.a[1]);
        const top = high * wave * (1 + 0.45 * corner) * (0.6 + 0.4 * s.face);
        for (let r = 0; r <= ROWS; r++) {
          const y = y0 + (top * r) / ROWS + 0.01; from.set(x + nx * OUTSIDE, y + (r ? 0 : 0.06), z + nz * OUTSIDE);
          const d = hitAt(walls, from, dir, OUTSIDE + BEYOND), door = doors.length ? hitAt(doors, from, dir, OUTSIDE + BEYOND) : null;
          if (d == null || d < IN_FRONT || (door != null && door <= d + 0.12)) { off.push(null); ys.push(y); continue; }
          off.push(OUTSIDE - d + OFF); ys.push(y);
        }
        for (let r = 0; r <= ROWS; r++) {
          if (off[r] == null) { col.push(-1); continue; }
          const q = Math.max(...off.filter((v) => v != null && v - off[r] < 0.3));   // the snow fills the step between the foundation and the wall above it, whichever stands out
          pos.push(x + nx * q, ys[r], z + nz * q); normal.push(nx * 0.6, 0.8, nz * 0.6);   // the snow slopes, so it is lit like the snow on the ground
          colour.push(1, 1, 1, soft(1 - r / ROWS) * clamp(0.6 + 0.4 * amount) * (0.7 + 0.3 * s.face)); col.push(pos.length / 3 - 1);
        }
      }
      cols.push(col);
    }
    for (let i = 0; i <= n; i++) {
      const col = cols[i], before = i && cols[i - 1].length ? cols[i - 1] : null;
      for (let r = 0; r < col.length; r++) if (col[r] >= 0 && [i - 1, i + 1].some((j) => cols[j] && !(cols[j][r] >= 0))) colour[col[r] * 4 + 3] *= 0.25;   // it thins out beside a door, a window and an opening
      if (before && col.length) for (let r = 0; r < ROWS; r++) {
        const [a, b, c, d] = [before[r], col[r], col[r + 1], before[r + 1]]; if (Math.min(a, b, c, d) < 0) continue;
        const flat = Math.abs((pos[a * 3] - pos[b * 3]) * nx + (pos[a * 3 + 2] - pos[b * 3 + 2]) * nz) < 0.06 && Math.abs((pos[a * 3] - pos[d * 3]) * nx + (pos[a * 3 + 2] - pos[d * 3 + 2]) * nz) < 0.15;
        if (flat) idx.push(a, c, b, a, d, c);   // not across a step in the wall
      }
    }
  }
  return { pos, normal, colour, idx };
}

/* A shed or a playhouse from the catalogue has walls too: the box around it, also when it stands at an angle. */
const placedBodies = (items) => Object.values(items).filter((f) => f && !f.hidden && f.type && placedSolid(f.type) && Array.isArray(f.m)).map((f) => {
  const a = (f.aimDir || 0) * Math.PI / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), [b, d] = f.m.map((v) => v / 200), x = b * c + d * s, z = b * s + d * c; return { box: [f.x - x, f.z - z, f.x + x, f.z + z] };
});
export const bodiesOf = (d, items = {}) => ((d.bodyList || []).length ? d.bodyList : d.room || []).filter((b) => Array.isArray(b.box) && b.box.length === 4 && !b.outdoor).concat(placedBodies(items));

/** The mesh on a card, or null when there is nothing to draw. */
export function buildWallSnow(k, windTo, amount) {
  const M = k._data.material || {}, base = (k._data.object || []).filter((o) => /^sockel_/.test(o.n || "") && o.d).map((o) => solid(o, M)).filter(Boolean);   // the foundation is no obstacle to light, but snow lies on it
  const F = wallSnow(bodiesOf(k._data, { ...k._data.planItems, ...k._fmStorage }), [...obstacle(k), ...base], windTo, amount, (x, z) => groundAt(k._data, x, z)); if (!F.idx.length) return null;
  const m = onWalls(k, F, new THREE.MeshLambertMaterial({ color: 0xf0f5fd, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), "weather_wall_snow");
  m.geometry.setAttribute("normal", new THREE.Float32BufferAttribute(F.normal, 3)); m.renderOrder = 2; m.receiveShadow = !!(k._level && k._level.shadows); return m;
}
