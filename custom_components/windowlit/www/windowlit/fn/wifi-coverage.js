


import { THREE } from "../overview.js";
import { obstacle, solid } from "./rays.js";
import { roomAt } from "./room-at.js";
import { groundAt } from "./ground-height.js";
import { groundStorey } from "./storey-name.js";

export const STEP = 0.5, EYES = 1.0, RACK = 40;
export const P0 = [-40, -47], EXP = 2.3;
export const DAMPER = { inner: [3, 5], outer: [8, 12], other: [3, 5], floorHouse: [5, 7], floorFlat: [10, 13] };
/* A floor between two storeys: ITU-R P.1238-9 (06/2017), table 3, residential, 2.4 and 5.2 GHz. "House" there is a wooden floor, "apartment" a concrete one.
   A roof is among the obstacles of rays.js and counts as "other". */
export const LIMIT = [-62, -72];
export const clsDbm = (v) => (v >= LIMIT[0] ? 0 : v >= LIMIT[1] ? 1 : 2);


let SCALE = [1, 1], GAIN = [0, 0];
export const scale = () => SCALE.slice();
export const gain = () => GAIN.slice();
const S_MIN = 0.3, S_MAX = 1.5, G_MIN = -10, G_MAX = 15;
const FLOOR = 0.04;


const storeyOf = (r) => r.storey || 0, floorOf = (r) => r.y || 0;
/** The storeys of a home, the lowest first: [{ storey, y }], y is the floor in metres. */
export function storeys(d) {
  const m = new Map(); for (const r of (d && d.room) || []) if (r.box) m.set(storeyOf(r), Math.min(m.get(storeyOf(r)) ?? Infinity, floorOf(r)));
  return [...m].map(([storey, y]) => ({ storey, y })).sort((p, q) => p.storey - q.storey);
}
/** The storey something at the height y stands on. */
export const storeyAt = (d, y) => { const all = storeys(d); return (all.filter((s) => s.y <= y + 0.15).pop() || all[0] || { storey: 0 }).storey; };

/* The floors above the lowest storey, one obstacle for each storey: only what faces up, so that a ray is stopped once however many rooms it passes. rays.js leaves floors out, and must: cameras and the sun read the same list. */
function slabs(d) {
  const low = Math.min(...storeys(d).map((s) => s.storey)), all = new Map(), byName = new Map((d.object || []).map((o) => [o.n, o])), type = d.type === "apartment" ? "floorFlat" : "floorHouse";
  for (const r of d.room || []) {
    if (!r.box || storeyOf(r) <= low) continue;
    const o = byName.get(r.floor), s = o && o.d && solid(o, d.material || {}), up = [], tri = all.get(storeyOf(r)) || all.set(storeyOf(r), []).get(storeyOf(r));
    if (s) for (let j = 0, t = s.tri; j < t.length; j += 9) { const y = Math.max(t[j + 1], t[j + 4], t[j + 7]); if (y - Math.min(t[j + 1], t[j + 4], t[j + 7]) < 0.01 && y > floorOf(r) - 0.1) for (let i = 0; i < 9; i++) up.push(t[j + i]); }
    if (!up.length) { const [x0, z0, x1, z1] = r.box, y = floorOf(r); up.push(x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z0, x1, y, z1, x0, y, z1); }   // a floor that is not drawn
    for (const v of up) tri.push(v);
  }
  return [...all].map(([storey, tri]) => { const box = new THREE.Box3(), v = new THREE.Vector3(); for (let j = 0; j < tri.length; j += 3) box.expandByPoint(v.set(tri[j], tri[j + 1], tri[j + 2])); return { n: "storey_" + storey, type, box: box.expandByScalar(0.01), tri }; });
}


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
  occ.push(...slabs(k._data));
  k._wtType = { d: k._data, occ };
  return occ;
}


const HEADROOM = 1.8;
/** The points that are measured: one metre over the floor in every room of every storey, and one metre over the ground outdoors. In a flat only the home itself, what is drawn around it is not a plot.
    at[i] is the square of point i in the picture, nx wide. */
export function gridLines(k) {
  const d = k._data, t = d.mark && d.mark.plot; if (!t) return null;
  const level = d.mark.level || 0, nx = Math.round((t[2] - t[0]) / STEP), nz = Math.round((t[3] - t[1]) / STEP), flat = d.type === "apartment", floors = storeys(d);
  const at = [], indoor = [], pkt = [], room = [], add = (c, x, y, z, r) => { at.push(c); indoor.push(r ? 1 : 0); pkt.push(x, y + EYES, z); room.push(r); };
  const own = floors.map((s) => d.room.filter((r) => r.box && storeyOf(r) === s.storey)); if (!own.length) own.push([]);
  own.forEach((rooms, n) => {
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const c = j * nx + i, x = t[0] + (i + 0.5) * STEP, z = t[1] + (j + 0.5) * STEP, r = roomAt(rooms, x, z);
      if (r) { add(c, x, floorOf(r) + FLOOR, z, r); continue; }
      if (n || flat) continue;
      const g = groundAt(d, x, z), over = own.length > 1 && roomAt(d.room, x, z); if (!over || floorOf(over) - g > HEADROOM) add(c, x, g, z, null);   // under a storey that juts out it is outdoors, over a cellar it is not
    }
  });
  return { x0: t[0], z0: t[1], nx, nz, n: at.length, step: STEP, at: Int32Array.from(at), indoor: Uint8Array.from(indoor), pkt: Float32Array.from(pkt), room, level, flat, floors, ground: groundStorey(d) };
}

/** What is painted while a storey is shown, null for the whole house: [{ y, on(i) }]. In every square the highest room up to that storey, each on its own floor, and the ground. */
export function layers(grid, storey) {
  const top = storey ?? (grid.ground ?? (grid.floors[0] || { storey: 0 }).storey), seen = new Map(), out = [];
  for (let i = 0; i < grid.n; i++) { const r = grid.room[i], was = seen.get(grid.at[i]); if (r && storeyOf(r) <= top && (was == null || storeyOf(r) > storeyOf(grid.room[was]))) seen.set(grid.at[i], i); }
  const shown = new Set(seen.values());
  for (const y of new Set([...shown].map((i) => floorOf(grid.room[i])))) out.push({ y: y + 0.06, on: (i) => shown.has(i) && floorOf(grid.room[i]) === y });
  if (grid.indoor.includes(0)) out.push({ y: grid.level + 0.04, on: (i) => !grid.indoor[i] });
  return out;
}


const ray = new THREE.Ray(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), here = new THREE.Vector3();
export function signal(occ, p, qx, qy, qz) {
  const dx = qx - p.x, dy = qy - p.y, dz = qz - p.z, L = Math.hypot(dx, dy, dz);
  if (L > RACK) return null;
  const d = Math.max(1, L);
  let l24 = 0, l5 = 0;
  if (L > 0.2) {
    const walls = [];
    ray.origin.copy(p); ray.direction.set(dx / L, dy / L, dz / L);
    const min2 = 0.0025, max2 = (L - 0.05) * (L - 0.05);
    for (const o of occ) {
      if (!ray.intersectsBox(o.box)) continue;
      const t = o.tri, wall = o.type !== "other" && !o.type.startsWith("floor"); let from = Infinity, to = 0;
      for (let j = 0; j < t.length; j += 9) {
        a.set(t[j], t[j + 1], t[j + 2]); b.set(t[j + 3], t[j + 4], t[j + 5]); c.set(t[j + 6], t[j + 7], t[j + 8]);
        if (ray.intersectTriangle(a, b, c, false, here)) { const d2 = here.distanceToSquared(p); if (d2 > min2 && d2 < max2) { if (wall) { from = Math.min(from, d2); to = Math.max(to, d2); continue; } const D = DAMPER[o.type]; l24 += D[0]; l5 += D[1]; break; } }
      }
      if (to) walls.push([from, to, DAMPER[o.type]]);
    }
    // two walls share the square of their corner: what is passed there is one wall, the thicker of them
    if (walls.length > 1) walls.sort((p, q) => p[0] - q[0]);
    let end = -1, D = null; for (const [from, to, damp] of walls) { if (from > end) { if (D) { l24 += D[0]; l5 += D[1]; } D = damp; } else if (damp[0] > D[0]) D = damp; end = Math.max(end, to); }
    if (D) { l24 += D[0]; l5 += D[1]; }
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
  const occ = types(k), n = grid.n, r24 = new Float32Array(n).fill(-200), r5 = new Float32Array(n).fill(-200), P = grid.pkt;
  for (let i = 0; i < n; i++) {
    const s = signal(occ, p, P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
    if (s) { r24[i] = s[0]; r5[i] = s[1]; }
    if (pause && (i & 1023) === 1023 && !(await pause(i / n))) return null;
  }
  return { r24, r5 };
}


export function combine(grid, itemList, band) {
  const n = grid.n, out = new Float32Array(n).fill(-200);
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


/** The picture of the points that on() keeps, seen from above. */
export function canvas(grid, v, on, colors) {
  const P = 12, cv = document.createElement("canvas"); cv.width = grid.nx * P; cv.height = grid.nz * P;
  const x = cv.getContext("2d");
  for (let ci = 0; ci < grid.n; ci++) {
    if (!on(ci)) continue;
    const i = grid.at[ci] % grid.nx, j = (grid.at[ci] - i) / grid.nx;
    const kl = clsDbm(v[ci]), px = i * P, py = j * P;
    x.globalAlpha = 0.5; x.fillStyle = colors[kl]; x.fillRect(px, py, P, P); x.globalAlpha = 0.9;
    if (kl === 2) { x.strokeStyle = "#ffffff"; x.lineWidth = 1.2; x.beginPath(); x.moveTo(px + 3, py + 3); x.lineTo(px + P - 3, py + P - 3); x.moveTo(px + P - 3, py + 3); x.lineTo(px + 3, py + P - 3); x.stroke(); }
    else if (kl === 0) { x.fillStyle = "#ffffff"; x.beginPath(); x.arc(px + P / 2, py + P / 2, 1.8, 0, Math.PI * 2); x.fill(); }
  }
  x.globalAlpha = 1;
  return cv;
}


export const link = (k, p, q) => signal(types(k), p, q.x, q.y, q.z);
