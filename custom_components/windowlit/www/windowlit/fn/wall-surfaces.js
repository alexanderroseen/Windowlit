// The inner wall faces of a house and the axes of a turned item: all the start needs of furnish.js.
const NOT_WALL = /^(fonster|altandorr|dorr|ytterdorr|garageport|glas)/;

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
