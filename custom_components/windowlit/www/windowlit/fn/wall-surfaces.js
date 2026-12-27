// The inner wall faces of a house and the axes of a turned item: all the start needs of furnish.js.
import { inRing } from "./room-at.js";
const NOT_WALL = /^(yta_|fonster|altandorr|dorr|ytterdorr|garageport|glas)/;

export const axes = (aimDir) => { const v = ((aimDir || 0) * Math.PI) / 180, c = Math.cos(v), s = Math.sin(v); return { ax: [c, -s], az: [s, c] }; };

export function wallSurfaces(d) {
  if (!d) return [];
  if (d._innerRWall) return d._innerRWall;
  const wall = new Set((d.groups && d.groups.wall) || []), out = [];
  for (const o of d.object || []) {
    if (!wall.has(o.n) || NOT_WALL.test(o.n)) continue;
    for (const part of o.d || []) {
      const p = part.p || [], ix = part.i || [], n = p.length / 3; if (!n) continue;
      let mx = 0, mz = 0; for (let i = 0; i < p.length; i += 3) { mx += p[i]; mz += p[i + 2]; } mx /= n; mz /= n;
      const lines = new Map();
      for (let i = 0; i + 2 < ix.length; i += 3) {
        const [A, B, C] = [ix[i] * 3, ix[i + 1] * 3, ix[i + 2] * 3];
        const ux = p[B] - p[A], uy = p[B + 1] - p[A + 1], uz = p[B + 2] - p[A + 2], vx = p[C] - p[A], view = p[C + 1] - p[A + 1], vz = p[C + 2] - p[A + 2];
        let nx = uy * vz - uz * view, nz = ux * view - uy * vx; const fresh = uz * vx - ux * vz, l = Math.hypot(nx, nz);
        if (l < 1e-6 || Math.abs(fresh) > l * 0.2) continue;
        nx /= l; nz /= l;
        if ((p[A] - mx) * nx + (p[A + 2] - mz) * nz < 0) { nx = -nx; nz = -nz; }
        const off = p[A] * nx + p[A + 2] * nz, keyName = `${Math.round(nx * 200)},${Math.round(nz * 200)},${Math.round(off * 2)}`;
        const L = lines.get(keyName) || { nx, nz, off, t1: Infinity, t2: -Infinity, y1: Infinity, y2: -Infinity };
        for (const q of [A, B, C]) { const t = -p[q] * nz + p[q + 2] * nx; L.t1 = Math.min(L.t1, t); L.t2 = Math.max(L.t2, t); L.y1 = Math.min(L.y1, p[q + 1]); L.y2 = Math.max(L.y2, p[q + 1]); }
        lines.set(keyName, L);
      }
      for (const L of lines.values()) {
        if (L.t2 - L.t1 < 20) continue;
        const q = (t) => [(L.off * L.nx - t * L.nz) / 100, (L.off * L.nz + t * L.nx) / 100];
        out.push({ a: q(L.t1), b: q(L.t2), n: [L.nx, L.nz], y1: L.y1 / 100, y2: L.y2 / 100 });
      }
    }
  }
  Object.defineProperty(d, "_innerRWall", { value: out, enumerable: false });
  return out;
}

/** The wall that a ray meets first, from its front: { x, y, z, n } in metres, or null. ray: { origin, direction }. seen(x, y, z, n) says whether that place is in the picture, so a wall that is lowered or on another floor is looked through. */
export function wallRay(surfaces, { origin: o, direction: r }, seen = () => true) {
  let best = null;
  for (const { a, b, n, y1, y2 } of surfaces) {
    const f = r.x * n[0] + r.z * n[1]; if (f > -1e-4) continue;
    const t = ((a[0] - o.x) * n[0] + (a[1] - o.z) * n[1]) / f; if (t <= 0 || best && t >= best.t) continue;
    const x = o.x + r.x * t, y = o.y + r.y * t, z = o.z + r.z * t, l = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2, s = ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / l;
    if (y < y1 || y > y2 || s < 0 || s > 1 || !seen(x, y, z, n)) continue; best = { t, x, y, z, n };
  }
  return best;
}

/* A wall seen from the front: { n (towards the room), r (to the right along it), o, s1, s2, y1, y2, pieces, room }. s is metres along r from o. */
const along = (V, x, z) => (x - V.o[0]) * V.r[0] + (z - V.o[1]) * V.r[1], away = (V, x, z) => (x - V.o[0]) * V.n[0] + (z - V.o[1]) * V.n[1];

/** The whole wall that the surface v is a piece of: what lies in line with it, with doors and windows between, as far as the room goes. */
export function wallOf(surfaces, v, room) {
  const n = v.n, V = { n, r: [n[1], -n[0]], o: v.a }, off = v.a[0] * n[0] + v.a[1] * n[1], span = (p) => { const a = along(V, ...p.a), b = along(V, ...p.b); return { s1: Math.min(a, b), s2: Math.max(a, b), y1: p.y1, y2: p.y2 }; }, own = span(v);
  let pieces = surfaces.filter((p) => p.n[0] * n[0] + p.n[1] * n[1] > 0.999 && Math.abs(p.a[0] * n[0] + p.a[1] * n[1] - off) < 0.03).map(span).sort((a, b) => a.s1 - b.s1);
  let lo = Math.max(0, pieces.findIndex((b) => b.s1 <= own.s1 + 0.01 && b.s2 >= own.s2 - 0.01)), hi = lo, { s1, s2 } = pieces[lo];
  while (hi + 1 < pieces.length && pieces[hi + 1].s1 <= s2 + 1.3) s2 = Math.max(s2, pieces[++hi].s2);
  for (let j = lo - 1; j >= 0 && pieces[j].s2 >= s1 - 1.3; j--) { lo = j; s1 = Math.min(s1, pieces[j].s1); }
  pieces = pieces.slice(lo, hi + 1);
  const b = room && room.box;
  if (b) {
    const ss = [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]].map((p) => along(V, ...p)), from = Math.min(...ss) - 0.05, to = Math.max(...ss) + 0.05;
    pieces = pieces.filter((x) => x.s2 > from && x.s1 < to).map((x) => ({ ...x, s1: Math.max(x.s1, from), s2: Math.min(x.s2, to) })).filter((x) => x.s2 - x.s1 > 0.06);
  }
  if (!pieces.length) return null;
  return { ...V, pieces, room, s1: Math.min(...pieces.map((x) => x.s1)), s2: Math.max(...pieces.map((x) => x.s2)), y1: Math.min(...pieces.map((x) => x.y1)), y2: Math.max(...pieces.map((x) => x.y2)) };
}
/** The point s metres along the wall and d metres out from it: [x, z]. */
export const onWall = (V, s, d = 0) => [V.o[0] + V.r[0] * s + V.n[0] * d, V.o[1] + V.r[1] * s + V.n[1] * d];

/** The walls around a room, in order as seen when turning to the right. roomOf(x, z, y) says which room a point is in. */
export function roomWalls(surfaces, room, roomOf) {
  const out = [], ring = room.poly && room.poly.length > 2 && room.poly, b = room.box, floor = room.y || 0, c = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
  for (const v of surfaces) {
    if (v.y2 < floor + 0.3 || v.y1 > floor + 1.5) continue;
    const V = wallOf(surfaces, v, room); if (!V || V.s2 - V.s1 < 0.4) continue;
    if (out.some((w) => w.n[0] * V.n[0] + w.n[1] * V.n[1] > 0.999 && Math.abs(away(w, ...V.o)) < 0.03 && Math.abs(along(w, ...onWall(V, V.s1)) - w.s1) < 0.05)) continue;
    let seen = 0; for (let i = 1; i < 10; i++) {
      const [x, z] = onWall(V, V.s1 + ((V.s2 - V.s1) * i) / 10, 0.15); if (roomOf(x, z, floor + 0.1) === room && (!ring || inRing(ring, x, z))) seen++;   // the outside of a slanted wall is inside the box of the room
    }
    if (seen > 2) out.push(V);
  }
  const turn = (V) => { const [x, z] = onWall(V, (V.s1 + V.s2) / 2); return Math.atan2(z - c[1], x - c[0]); };
  return out.sort((a, w) => turn(a) - turn(w));
}

/** The wall surface a ray meets first from its front: { v, distance }, or null. up: how much of their height the walls have when they are lowered. */
export function wallHit(surfaces, from, dir, up = 1) {
  let best = null;
  for (const v of surfaces) {
    const t = dir[0] * v.n[0] + dir[2] * v.n[1]; if (t > -1e-4) continue;
    const distance = ((v.a[0] - from[0]) * v.n[0] + (v.a[1] - from[2]) * v.n[1]) / t; if (distance <= 0 || (best && distance >= best.distance)) continue;
    const x = from[0] + dir[0] * distance, y = from[1] + dir[1] * distance, z = from[2] + dir[2] * distance; if (y < v.y1 - 0.05 || y > v.y1 + (v.y2 - v.y1) * up + 0.05) continue;
    const ex = v.b[0] - v.a[0], ez = v.b[1] - v.a[1], q = ((x - v.a[0]) * ex + (z - v.a[1]) * ez) / (ex * ex + ez * ez); if (q < 0 || q > 1) continue;
    best = { v, distance };
  }
  return best;
}

/** How far some points (x, y, z after each other, metres) reach on the wall: { s1, s2, y1, y2, d }. Points and not a box: the box of a picture on a slanted wall goes through the wall. */
export function reach(V, points) {
  const R = { s1: Infinity, s2: -Infinity, y1: Infinity, y2: -Infinity, d: Infinity };
  for (let i = 0; i + 2 < points.length; i += 3) {
    const s = along(V, points[i], points[i + 2]), y = points[i + 1];
    if (s < R.s1) R.s1 = s; if (s > R.s2) R.s2 = s; if (y < R.y1) R.y1 = y; if (y > R.y2) R.y2 = y; R.d = Math.min(R.d, away(V, points[i], points[i + 2]));
  }
  return R;
}
