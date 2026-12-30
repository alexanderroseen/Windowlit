/* How much of a lamp's light a floor gives back. The light is added on top of the floor, so a dark floor would glow like a pale one.
   1 is pale parquet, which is what the lamps are set for. LEAST keeps a lit room readable on the darkest floor. By day it is seen anyway, and slate would look brown. */
const PALE = [0xdc, 0xbd, 0x90], LEAST = 0.42, LEAST_BY_DAY = 0.12, STRIP = /_(?:fog|eklist)/;
export const share = (hex, night = 1) => {
  const v = /^#([0-9a-f]{6})$/i.exec(hex || ""); if (!v) return [1, 1, 1];
  const own = PALE.map((p, i) => Math.max(1, parseInt(v[1].slice(i * 2, i * 2 + 2), 16)) / p), least = LEAST_BY_DAY + (LEAST - LEAST_BY_DAY) * night;
  const lift = Math.max(1, least / Math.max(...own)); return own.map((x) => Math.min(1, x * lift));   // all three are lifted alike, so slate stays grey under a warm lamp
};
// The glow of a whole floor in a lit room. With the light map on, that map already keeps a dark floor readable: lifted here too, slate would turn brown at night.
export const glowShare = (hex, night, map) => share(hex, map ? 0 : night);
// The share for every cell of a light map, from what lies there: the floor, or a rug on it. The map lies 6.5 cm up, so nothing higher is lit by it.
export function floorShare(data, k, floor) {
  const n = k.nx * k.nz, out = new Float32Array(n * 3).fill(1), top = new Float32Array(n).fill(-Infinity), M = data.material || {};
  for (const o of data.object || []) {
    if (!o.d || STRIP.test(o.n || "")) continue;
    for (const { m, p: P, i: I } of o.d) {
      if (!M[m] || M[m].o != null && M[m].o < 1) continue;
      const s = share(M[m].c);
      for (let t = 0; t < I.length; t += 3) {
        const A = I[t] * 3, B = I[t + 1] * 3, C = I[t + 2] * 3, ay = P[A + 1] / 100 - floor, by = P[B + 1] / 100 - floor, cy = P[C + 1] / 100 - floor, high = Math.max(ay, by, cy);
        if (high > 0.07 || high < -0.8 || high - Math.min(ay, by, cy) > 0.02) continue;
        const a = [P[A] / 100, ay, P[A + 2] / 100], b = [P[B] / 100, by, P[B + 2] / 100], c = [P[C] / 100, cy, P[C + 2] / 100];
        const area = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]);
        if (Math.abs(area) < 1e-6) continue;
        const cell = (v, from, max) => Math.min(max - 1, Math.max(0, Math.floor((v - from) / k.step)));
        const xs = [a[0], b[0], c[0]], zs = [a[2], b[2], c[2]], i2 = cell(Math.max(...xs), k.x0, k.nx), j2 = cell(Math.max(...zs), k.z0, k.nz);
        for (let j = cell(Math.min(...zs), k.z0, k.nz); j <= j2; j++) for (let i = cell(Math.min(...xs), k.x0, k.nx); i <= i2; i++) {
          const q = j * k.nx + i, x = k.x0 + (i + 0.5) * k.step, z = k.z0 + (j + 0.5) * k.step; if (high <= top[q]) continue;
          const u = ((x - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (z - a[2])) / area, v = ((b[0] - a[0]) * (z - a[2]) - (x - a[0]) * (b[2] - a[2])) / area;
          if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
          top[q] = high; out.set(s, q * 3);
        }
      }
    }
  }
  return out;
}
