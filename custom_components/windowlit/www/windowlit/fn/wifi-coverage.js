


import { THREE } from "../overview.js";
import { obstacle } from "./rays.js";
import { groundAt } from "./ground-height.js";

export const STEP = 0.5, EYES = 1.0, RACK = 40;
export const P0 = [-40, -47], EXP = 2.3;
export const DAMPER = { inner: [3, 5], outer: [8, 12], other: [3, 5] };
export const LIMIT = [-62, -72];
export const clsDbm = (v) => (v >= LIMIT[0] ? 0 : v >= LIMIT[1] ? 1 : 2);


let SCALE = [1, 1], GAIN = [0, 0];
export const scale = () => SCALE.slice();
export const gain = () => GAIN.slice();
const S_MIN = 0.3, S_MAX = 1.5, G_MIN = -10, G_MAX = 15;
const FLOOR = 0.04;


function types(k) {
  if (k._wtType && k._wtType.d === k._data) return k._wtType.occ;
  const occ = obstacle(k).filter((o) => !/^vagg_foder_/.test(o.n)).map((o) => {
    let type = "other";
    if (/^vagg_/.test(o.n)) {
      const s = o.box.getSize(new THREE.Vector3()), c = o.box.getCenter(new THREE.Vector3()), lx = s.x < s.z, h = (lx ? s.x : s.z) / 2 + 0.4;
      const a = lx ? k._roomAt(c.x - h, c.z, c.y) : k._roomAt(c.x, c.z - h, c.y), b = lx ? k._roomAt(c.x + h, c.z, c.y) : k._roomAt(c.x, c.z + h, c.y);
      type = a && b ? "inner" : "outer";
    }
    return Object.assign({ type }, o);
  });
  k._wtType = { d: k._data, occ };
  return occ;
}


export function gridLines(k) {
  const d = k._data, t = d.mark && d.mark.plot; if (!t) return null;
  const level = d.mark.level || 0, nx = Math.round((t[2] - t[0]) / STEP), nz = Math.round((t[3] - t[1]) / STEP);
  const indoor = new Uint8Array(nx * nz), pkt = new Float32Array(nx * nz * 3), room = new Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const c = j * nx + i, x = t[0] + (i + 0.5) * STEP, z = t[1] + (j + 0.5) * STEP, r = k._roomAt(x, z);
    indoor[c] = r ? 1 : 0; room[c] = r || null;
    pkt[c * 3] = x; pkt[c * 3 + 1] = (r ? FLOOR : groundAt(d, x, z)) + EYES; pkt[c * 3 + 2] = z;
  }
  return { x0: t[0], z0: t[1], nx, nz, step: STEP, indoor, pkt, room, level };
}


const ray = new THREE.Ray(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), here = new THREE.Vector3();
export function signal(occ, p, qx, qy, qz) {
  const dx = qx - p.x, dy = qy - p.y, dz = qz - p.z, L = Math.hypot(dx, dy, dz);
  if (L > RACK) return null;
  const d = Math.max(1, L);
  let l24 = 0, l5 = 0;
  if (L > 0.2) {
    ray.origin.copy(p); ray.direction.set(dx / L, dy / L, dz / L);
    const min2 = 0.0025, max2 = (L - 0.05) * (L - 0.05);
    for (const o of occ) {
      if (!ray.intersectsBox(o.box)) continue;
      const t = o.tri;
      for (let j = 0; j < t.length; j += 9) {
        a.set(t[j], t[j + 1], t[j + 2]); b.set(t[j + 3], t[j + 4], t[j + 5]); c.set(t[j + 6], t[j + 7], t[j + 8]);
        if (ray.intersectTriangle(a, b, c, false, here)) { const d2 = here.distanceToSquared(p); if (d2 > min2 && d2 < max2) { const D = DAMPER[o.type]; l24 += D[0]; l5 += D[1]; break; } }
      }
    }
  }
  const fs = 10 * EXP * Math.log10(d);
  return [P0[0] + GAIN[0] - fs - l24 * SCALE[0], P0[1] + GAIN[1] - fs - l5 * SCALE[1], fs, l24, l5];
}




export function calibrate(k, measurements) {
  const occ = types(k), rows = [];
  SCALE = [1, 1]; GAIN = [0, 0];
  for (const m of measurements) {
    const T = m.dbm; if (!Number.isFinite(T)) continue;
    const s = signal(occ, m.p, m.q.x, m.q.y, m.q.z); if (!s) continue;
    rows.push({ b: m.band ? 1 : 0, fs: s[2], L: s[3 + (m.band ? 1 : 0)], T });
  }
  const sk = [1, 1], g = [0, 0];
  for (const b of [0, 1]) {
    const r = rows.filter((x) => x.b === b), n = r.length; if (!n) continue;
    const y = r.map((x) => x.T - P0[b] + x.fs), mL = r.reduce((a, x) => a + x.L, 0) / n, mY = y.reduce((a, v) => a + v, 0) / n;
    const vL = r.reduce((a, x) => a + (x.L - mL) ** 2, 0);
    let s = 1;
    if (n >= 2 && vL > 1) s = Math.max(S_MIN, Math.min(S_MAX, -r.reduce((a, x, i) => a + (x.L - mL) * (y[i] - mY), 0) / vL));
    sk[b] = s; g[b] = Math.max(G_MIN, Math.min(G_MAX, mY + s * mL));
  }
  const deviation = (s, gg) => rows.length ? rows.reduce((a, r) => a + Math.abs(P0[r.b] + gg[r.b] - r.fs - r.L * s[r.b] - r.T), 0) / rows.length : 0;
  SCALE = sk; GAIN = g;
  return { scale: sk, gain: g, n: rows.length, before: deviation([1, 1], [0, 0]), after: deviation(sk, g) };
}


export async function nodCover(k, grid, p, pause) {
  const occ = types(k), n = grid.nx * grid.nz, r24 = new Float32Array(n).fill(-200), r5 = new Float32Array(n).fill(-200), P = grid.pkt;
  for (let i = 0; i < n; i++) {
    const s = signal(occ, p, P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
    if (s) { r24[i] = s[0]; r5[i] = s[1]; }
    if (pause && (i & 1023) === 1023 && !(await pause(i / n))) return null;
  }
  return { r24, r5 };
}


export function combine(grid, itemList, band) {
  const n = grid.nx * grid.nz, out = new Float32Array(n).fill(-200);
  for (const t of itemList) { const r = band ? t.r5 : t.r24; for (let i = 0; i < n; i++) if (r[i] > out[i]) out[i] = r[i]; }
  return out;
}


export function sumUp(grid, v) {
  const indoor = [0, 0, 0], outdoor = [0, 0, 0], perRoom = new Map();
  for (let i = 0; i < v.length; i++) {
    const kl = clsDbm(v[i]);
    if (grid.indoor[i]) { indoor[kl]++; const r = grid.room[i]; if (!perRoom.has(r)) perRoom.set(r, []); perRoom.get(r).push(v[i]); } else outdoor[kl]++;
  }
  const room = [...perRoom].map(([r, a]) => { a.sort((x, y) => x - y); const including = a[a.length >> 1]; return { room: r, including, kl: clsDbm(including) }; }).sort((x, y) => x.including - y.including);
  const pct = (a) => { const s = a[0] + a[1] + a[2] || 1; return a.map((x) => Math.round((x / s) * 100)); };
  return { indoor: pct(indoor), outdoor: pct(outdoor), room };
}


export function canvas(grid, v, indoor, colors) {
  const P = 12, cv = document.createElement("canvas"); cv.width = grid.nx * P; cv.height = grid.nz * P;
  const x = cv.getContext("2d");
  for (let j = 0; j < grid.nz; j++) for (let i = 0; i < grid.nx; i++) {
    const ci = j * grid.nx + i; if (!!grid.indoor[ci] !== indoor) continue;
    const kl = clsDbm(v[ci]), px = i * P, py = j * P;
    x.globalAlpha = 0.5; x.fillStyle = colors[kl]; x.fillRect(px, py, P, P); x.globalAlpha = 0.9;
    if (kl === 2) { x.strokeStyle = "#ffffff"; x.lineWidth = 1.2; x.beginPath(); x.moveTo(px + 3, py + 3); x.lineTo(px + P - 3, py + P - 3); x.moveTo(px + P - 3, py + 3); x.lineTo(px + 3, py + P - 3); x.stroke(); }
    else if (kl === 0) { x.fillStyle = "#ffffff"; x.beginPath(); x.arc(px + P / 2, py + P / 2, 1.8, 0, Math.PI * 2); x.fill(); }
  }
  x.globalAlpha = 1;
  return cv;
}


export const link = (k, p, q) => signal(types(k), p, q.x, q.y, q.z);
