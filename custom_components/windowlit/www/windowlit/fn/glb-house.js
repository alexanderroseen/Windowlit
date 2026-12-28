/* A whole house as a finished .glb file, made in Blender or by an assistant (AI-HUS). The file gives the looks. What the rest of Windowlit needs, walls and rooms, is read
   out of its shape: the model is cut right below the ceiling, where the wall goes on over every door, so what is closed there is a room.
   What is stored is lighter than what came in: parts of the same material become one, corners are shared, pictures are made smaller. */
import { steps } from "./glb-stairs.js";
import { toWalls } from "./vector-import.js";

export const LIMITS = { file: 32 * 1024 * 1024, heavy: 400000, most: 1500000, picture: 1024, doors: 100 };
const CELL = 0.05, ROOM_MIN = 1.2, LEVEL_MIN = 2.1;

/** t = triangles as nine numbers each, metres. The lines where they cross the height y, as [x1, z1, x2, z2]. */
export function slice(t, y) {
  const out = [];
  for (let i = 0; i < t.length; i += 9) {
    const a = t[i + 1] - y, b = t[i + 4] - y, c = t[i + 7] - y; if ((a > 0) === (b > 0) && (b > 0) === (c > 0)) continue;
    const p = []; for (const [m, n, dm, dn] of [[i, i + 3, a, b], [i + 3, i + 6, b, c], [i + 6, i, c, a]]) if ((dm > 0) !== (dn > 0)) { const s = dm / (dm - dn); p.push(t[m] + (t[n] - t[m]) * s, t[m + 2] + (t[n + 2] - t[m + 2]) * s); }
    if (p.length === 4 && Math.hypot(p[2] - p[0], p[3] - p[1]) > 1e-4) out.push(p);
  }
  return out;
}

/** How much of the cut goes through something upright: walls, not the slopes of a roof over an attic. */
export function upright(t, y) {
  let all = 0, up = 0;
  for (let i = 0; i < t.length; i += 9) {
    const s = slice(t.subarray(i, i + 9), y)[0]; if (!s) continue; const L = Math.hypot(s[2] - s[0], s[3] - s[1]), ax = t[i + 3] - t[i], ay = t[i + 4] - t[i + 1], az = t[i + 5] - t[i + 2], bx = t[i + 6] - t[i], by = t[i + 7] - t[i + 1], bz = t[i + 8] - t[i + 2], rise = az * bx - ax * bz, n = Math.hypot(ay * bz - az * by, rise, ax * by - ay * bx) || 1;
    all += L; if (Math.abs(rise) < 0.3 * n) up += L;
  }
  return all ? up / all : 0;
}

/** What the lines close in: { cells: how many of 5 cm, p: the outline }. What reaches the outside is no room, nor what nobody can stand in, such as the space inside a wall. */
export function closed(seg) {
  if (!seg.length) return [];
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (const [a, b, c, d] of seg) { x0 = Math.min(x0, a, c); x1 = Math.max(x1, a, c); z0 = Math.min(z0, b, d); z1 = Math.max(z1, b, d); }
  x0 -= 4 * CELL; z0 -= 4 * CELL; const w = Math.ceil((x1 - x0) / CELL) + 5, h = Math.ceil((z1 - z0) / CELL) + 5; if (w * h > 9e6) return [];
  const g = new Int32Array(w * h);   // -1 wall, 0 not seen, 1 outside, 2… a room
  for (const [a, b, c, d] of seg) { const n = Math.ceil(Math.hypot(c - a, d - b) / (CELL / 3)) || 1; for (let k = 0; k <= n; k++) g[Math.floor((b + ((d - b) * k) / n - z0) / CELL) * w + Math.floor((a + ((c - a) * k) / n - x0) / CELL)] = -1; }
  const queue = new Int32Array(w * h), rooms = [];
  const fill = (from, id) => { let n = 1, r = 0; queue[0] = from; g[from] = id; while (r < n) { const q = queue[r++], x = q % w; for (const e of [x > 0 ? q - 1 : -1, x < w - 1 ? q + 1 : -1, q - w, q + w]) if (e >= 0 && e < g.length && g[e] === 0) { g[e] = id; queue[n++] = e; } } return n; };
  fill(0, 1); let id = 2;
  for (let i = 0; i < g.length; i++) if (g[i] === 0) {
    const cells = fill(i, id), me = id++; if (cells * CELL * CELL < ROOM_MIN) continue;
    const own = queue.slice(0, cells); let wide = false;   // somewhere at least 0.7 m wide both ways
    for (let k = 0; k < cells && !wide; k += 7) { const q = own[k]; wide = [-7, 7].every((s) => g[q + s] === me && g[q + s * w] === me); }
    if (wide) rooms.push({ cells, p: outline(g, w, own, me).map(([x, z]) => [round(x0 + x * CELL), round(z0 + z * CELL)]) });
  }
  return rooms.filter((r) => r.p.length >= 4);
}
const round = (v) => Math.round(v * 100) / 100;

/** Around the outside of the cells of one room, with the corners that matter. */
function outline(g, w, own, me) {
  let from = own[0]; for (const q of own) if (q < from) from = q;   // the first in the top row: its upper edge lies on the outside
  const inside = (x, z) => g[z * w + x] === me, p = []; let x = from % w, z = Math.floor(from / w), d = 0; const sx = x, sz = z, D = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  do {   // keep the room to the right hand
    const right = [[x, z], [x - 1, z], [x - 1, z - 1], [x, z - 1]][d], left = [[x, z - 1], [x, z], [x - 1, z], [x - 1, z - 1]][d];
    if (inside(...left)) d = (d + 3) % 4; else if (!inside(...right)) { d = (d + 1) % 4; continue; }
    p.push([x, z]); x += D[d][0]; z += D[d][1];
  } while ((x !== sx || z !== sz || p.length < 3) && p.length < 40000);
  return straight(p);
}
function straight(p) {
  const far = (a, b) => { let m = 0, at = -1; const [ax, az] = p[a], dx = p[b % p.length][0] - ax, dz = p[b % p.length][1] - az, L = Math.hypot(dx, dz) || 1; for (let i = a + 1; i < b; i++) { const e = L > 1 ? Math.abs((p[i][0] - ax) * dz - (p[i][1] - az) * dx) / L : Math.hypot(p[i][0] - ax, p[i][1] - az); if (e > m) { m = e; at = i; } } return [m, at]; };
  const keep = new Set([0]), half = p.reduce((b, q, i) => (Math.hypot(q[0] - p[0][0], q[1] - p[0][1]) > Math.hypot(p[b][0] - p[0][0], p[b][1] - p[0][1]) ? i : b), 0), work = [[0, half], [half, p.length]]; keep.add(half);
  while (work.length) { const [a, b] = work.pop(), [m, at] = far(a, b); if (m > 2.2) { keep.add(at); work.push([a, at], [at, b]); } }
  return [...keep].sort((a, b) => a - b).map((i) => p[i]).slice(0, 64);
}

const inPoly = (p, x, z) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r; };

/** Level surfaces by height: [{ y, area }], up = 1 for those one can stand on, -1 for ceilings, 0 both. */
export function flats(t, up = 1, where = null) {
  const bin = new Map();
  for (let i = 0; i < t.length; i += 9) {
    const ax = t[i + 3] - t[i], ay = t[i + 4] - t[i + 1], az = t[i + 5] - t[i + 2], bx = t[i + 6] - t[i], by = t[i + 7] - t[i + 1], bz = t[i + 8] - t[i + 2], east = ay * bz - az * by, rise = az * bx - ax * bz, south = ax * by - ay * bx, L = Math.hypot(east, rise, south);
    if (!L || Math.abs(rise) < 0.97 * L || (up && rise * up < 0)) continue;
    const y = (t[i + 1] + t[i + 4] + t[i + 7]) / 3; if (where && !where((t[i] + t[i + 3] + t[i + 6]) / 3, y, (t[i + 2] + t[i + 5] + t[i + 8]) / 3)) continue;
    const k = Math.round(y / 0.05), b = bin.get(k) || { y: 0, area: 0 }; b.y += (y * L) / 2; b.area += L / 2; bin.set(k, b);
  }
  return [...bin.values()].map((b) => ({ y: b.y / b.area, area: b.area })).sort((a, b) => a.y - b.y);
}

/** The height most of the rooms have underfoot: looked for from above in a hundred or so places. */
function standing(t, rooms, low, high) {
  const spots = [], flat = [], n = new Map(); for (const { p } of rooms) { const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]), step = Math.max(0.4, Math.sqrt(((Math.max(...xs) - Math.min(...xs)) * (Math.max(...zs) - Math.min(...zs))) / 30)); for (let x = Math.min(...xs) + step / 2; x < Math.max(...xs); x += step) for (let z = Math.min(...zs) + step / 2; z < Math.max(...zs); z += step) if (inPoly(p, x, z)) spots.push([x, z, -Infinity]); }
  for (let i = 0; i < t.length; i += 9) { const y = Math.max(t[i + 1], t[i + 4], t[i + 7]); if (y >= low && y <= high && y - Math.min(t[i + 1], t[i + 4], t[i + 7]) < 0.03) flat.push(i); }
  for (const i of flat) { const p = [[t[i], t[i + 2]], [t[i + 3], t[i + 5]], [t[i + 6], t[i + 8]]]; for (const s of spots) if (t[i + 1] > s[2] && inPoly(p, s[0], s[1])) s[2] = t[i + 1]; }
  for (const [, , y] of spots) if (y > -Infinity) { const k = Math.round(y / 0.05), b = n.get(k) || [0, 0]; b[0]++; b[1] += y; n.set(k, b); }
  const best = [...n.values()].sort((a, b) => b[0] - a[0])[0]; return best ? best[1] / best[0] : null;
}

/** The cut that finds most: right below the ceiling when there is one, else over the doors, else across the middle of the walls. */
function bestCut(t, floor, ceil) {
  let best = { rooms: [], seg: [], y: floor + 1.2, score: 0 };
  for (const y of [ceil - 0.12, ceil - 0.3, floor + 2.2, floor + 2.05, floor + 1.2]) {
    if (y < floor + 1 || y > ceil) continue; const seg = slice(t, y + 0.0013), rooms = closed(seg), area = rooms.reduce((s, r) => s + r.cells, 0) * CELL * CELL, score = area + 4 * rooms.length;
    if (score > best.score * 1.02) best = { rooms, seg, y, score };
  }
  return best;
}

/** The best cut above a floor, with the ceiling it lies under: the level surfaces at the right height are tried. */
function under(t, F, floor) {
  const C = F.filter((q) => q.y > floor + 2 && q.y < floor + 4.2 && q.area >= 4).sort((a, b) => b.area - a.area).slice(0, 4).map((q) => q.y).sort((a, b) => a - b), all = [...C, floor + 2.5].map((c) => [bestCut(t, floor, c), c]), most = Math.max(...all.map(([q]) => q.score));
  return all.find(([q]) => q.score >= most * 0.75);   // the lowest good one: a cut inside the slab above closes the whole house
}

/** The storeys of the house: [{ floor, ceil, rooms, seg }], from below. Ground, terraces and table tops close no rooms, and are passed by. */
export function storeys(t) {
  const F = flats(t, 0), most = Math.max(0, ...F.map((f) => f.area)), out = []; let above = -Infinity;
  for (const f of F.filter((q) => q.area >= Math.max(4, Math.min(12, most * 0.04)))) {   // never more than 12 m²: a large lawn would hide the floors of the house
    if (f.y < above + LEVEL_MIN || out.length >= 4) continue;
    let [cut, ceil] = under(t, F, f.y); if (!cut.rooms.length) continue;
    const floor = standing(t, cut.rooms, f.y - 0.05, cut.y - 1) ?? f.y;   // where one stands in the rooms, not the ground under them
    if (floor > f.y + 0.02) { const [again, c] = under(t, F, floor); if (again.score >= cut.score * 0.9) { cut = again; ceil = c; } }
    if (floor < above + LEVEL_MIN || upright(t, cut.y + 0.0013) < 0.7) continue;
    out.push({ floor, ceil: Math.max(ceil, floor + 2.1), rooms: cut.rooms, seg: cut.seg }); above = floor;
  }
  return out;
}

/** Files are in metres by the standard, but many are not. The one that gives a building of an ordinary height wins. */
export function unit(high) { return [1, 0.01, 0.001, 0.0254, 0.3048].find((s) => high * s >= 2.5 && high * s <= 25) || 1; }

const NAMED = /^(?:room|zone|area|space|floor|rum|golv)[\s_.:-]+(.{2,60})$/i;
const words = (s) => String(s).replace(/[._-]+/g, " ").replace(/\s*\b\d{3}$/, "").replace(/\s+/g, " ").trim().replace(/^./, (c) => c.toUpperCase());
const slug = (s) => (typeof s === "string" && /^[\w-]{1,60}$/.test(s) ? s : "");
/** What a part says about itself: extras from Blender (room, ha_area, ha_entity, hinge) or its name. */
export function tells(name, extras = {}) {
  const x = extras || {}, ent = [x.ha_entity, x.entity_id, x.entity].find((e) => typeof e === "string" && /^[a-z_]+\.[a-z0-9_]+$/.test(e)) || "", area = slug(x.ha_area || x.area_id), m = NAMED.exec(name || "");
  const hinge = typeof x.hinge === "string" ? x.hinge.trim().toLowerCase() : "";
  return { ent, area, ...(["left", "right", "top", "none"].includes(hinge) ? { hinge } : {}), room: typeof x.room === "string" && x.room.trim() ? words(x.room).slice(0, 60) : m && !/^\d+$/.test(m[1]) ? words(m[1]) : area ? words(area) : "" };
}

/** The kinds of entity that go up: a garage door, a blind. They need no hinge. */
export const UP = new Set(["garage", "garage_door", "blind", "shade", "shutter"]);
const MOVES = /^(?:binary_sensor|cover|lock)\./, mm = (v) => Math.round(v * 1000) / 1000;
/** Is this the size of a door, a window, a gate or a blind? A small sensor is not, nor a whole house. A lock may be small. */
export const leafLike = ([x0, y0, z0, x1, y1, z1], ent = "") => { const wide = Math.max(x1 - x0, z1 - z0); return wide <= 8 && y1 - y0 <= 4.5 && (/^lock\./.test(ent) || (wide >= 0.3 && y1 - y0 >= 0.3)); };
/** How a leaf hangs, or null when the file does not tell: standing still is better than swinging the wrong way.
    p: its corners in metres. at: its origin. axes: its own x, y and z in the house. said: left or right, seen from the side it opens towards, top, or none.
    -> { hinge: [x, z, turn] }, turn 1 or -1 about the upright, or { top: [x, y, z, ax, az] }, the line it turns about.
    The origin at an edge is the hinge. With left or right as well the side it opens towards follows; without it that is the front of the part: +Z in the file, -Y in Blender. */
export function hang(p, at, axes, said = "") {
  const v = axes.findIndex((a) => Math.abs(a[1]) > 0.98); if (v < 0 || said === "none") return null;
  const front = axes[v][1] < 0 ? null : v === 1 ? axes[2] : v === 2 ? axes[1].map((q) => -q) : null, flat = axes.filter((_, i) => i !== v).map(([x, , z]) => { const L = Math.hypot(x, z) || 1; return [x / L, z / L]; });
  const S = flat.map(([ax, az]) => { let a = Infinity, b = -Infinity; for (let i = 0; i < p.length; i += 3) { const d = (p[i] - at[0]) * ax + (p[i + 2] - at[2]) * az; if (d < a) a = d; if (d > b) b = d; } return { ax, az, a, b, w: b - a }; }).sort((q, r) => r.w - q.w), [u, n] = S;
  if (!(u.w > 0.2) || n.w > 0.4 * u.w) return null;   // no leaf: as deep as it is wide
  const ahead = front && Math.abs(front[0] * n.ax + front[2] * n.az) > 0.98 ? [front[0], front[2]] : null, near = Math.max(0.05, 0.08 * u.w), spot = (d, e) => [at[0] + d * u.ax + e * n.ax, at[2] + d * u.az + e * n.az], mid = (n.a + n.b) / 2;
  if (said === "top") { if (!ahead) return null; let y = -Infinity; for (let i = 1; i < p.length; i += 3) if (p[i] > y) y = p[i]; const [x, z] = spot((u.a + u.b) / 2, mid); return { top: [x, y, z, -ahead[1], ahead[0]].map(mm) }; }
  const end = n.a - 0.15 > 0 || n.b + 0.15 < 0 ? 0 : Math.abs(u.a) <= near ? 1 : Math.abs(u.b) <= near ? -1 : 0;   // 1: the leaf goes from its origin along u
  if (end && said) { const [x, z] = spot(0, 0); return { hinge: [mm(x), mm(z), said === "left" ? -1 : 1] }; }
  if (!ahead) return null; const toRight = u.ax * ahead[1] - u.az * ahead[0] > 0 ? 1 : -1;   // does u go to the right for who stands in front of it?
  if (end) { const [x, z] = spot(0, 0); return { hinge: [mm(x), mm(z), end === toRight ? -1 : 1] }; }
  if (!said) return null; const [x, z] = spot((said === "left") === (toRight > 0) ? u.a : u.b, mid); return { hinge: [mm(x), mm(z), said === "left" ? -1 : 1] };
}

/** The drawing that goes with the model: { walls, rooms, ceiling, storeys, lights }. marks = [{ x, y, z, room, area, ent }] in metres. */
export function planOf(t, marks = []) {
  const S = storeys(t), walls = [], rooms = [], levels = S.map((s) => ({ y: round(s.floor), h: round(s.ceil - s.floor) }));
  S.forEach((s, storey) => {
    for (const w of toWalls(s.seg, 1, false).filter((q) => q.pair).sort((a, b) => Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1]) - Math.hypot(a.b[0] - a.a[0], a.b[1] - a.a[1])).slice(0, Math.floor(400 / S.length))) walls.push({ id: "v" + (walls.length + 1), a: w.a, b: w.b, t: w.t, storey });
    for (const r of [...s.rooms].sort((a, b) => b.cells - a.cells).slice(0, Math.floor(100 / S.length))) {
      const m = marks.filter((q) => q.room && q.y > s.floor - 0.6 && q.y < s.ceil && inPoly(r.p, q.x, q.z)), n = m.find((q) => q.area) || m[0];
      rooms.push({ id: "r" + (rooms.length + 1), p: r.p, storey, ...(n ? { nameLabel: n.room } : {}), ...(m.find((q) => q.area) ? { area_id: m.find((q) => q.area).area } : {}) });
    }
  });
  const step = S.length > 1 ? (levels[levels.length - 1].y - levels[0].y) / (S.length - 1) - 0.3 : S.length ? levels[0].h : 2.4;
  return { walls, rooms, levels, ceiling: Math.min(5, Math.max(2, round(step))), storeys: Math.max(1, S.length), lights: marks.filter((q) => /^light\./.test(q.ent)) };
}

/** Which pile a part belongs to. t: hangs or lies above the cut (roof, ceiling, lamps in the ceiling), away when one looks in. s0, s1…: a thing in a storey, always whole. c: the building, cut. */
export function pile(box, levels) {
  const [x0, y0, z0, x1, y1, z1] = box, k = levels.findLastIndex((l) => y0 > l.y - 0.4); if (!levels.length || k < 0) return "c";
  const l = levels[k], top = l.y + l.h; if (k === levels.length - 1 && y0 > top - 0.45) return "t";
  return y1 < top + 0.05 && Math.max(x1 - x0, z1 - z0) < 3.6 && y1 - y0 > 0.02 && y1 - y0 < l.h * 0.93 ? "s" + k : "c";
}

const box = (p) => { const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]; for (let i = 0; i < p.length; i++) { const k = i % 3; if (p[i] < b[k]) b[k] = p[i]; if (p[i] > b[k + 3]) b[k + 3] = p[i]; } return b; };
const join = (a, q) => a.map((v, i) => (i < 3 ? Math.min(v, q[i]) : Math.max(v, q[i])));

/** Every visible part of a loaded file as triangles in metres, with what it says about itself. */
function read(THREE, scene) {
  scene.updateMatrixWorld(true); const parts = [], marks = [], doors = [], of = new Map(), v = new THREE.Vector3(), n = new THREE.Vector3(), full = new THREE.Box3().setFromObject(scene), s = unit(full.max.y - full.min.y);
  scene.traverse((o) => {
    const said = tells(o.name, o.userData); if (said.room || said.ent) { const b = new THREE.Box3().setFromObject(o), c = b.isEmpty() ? o.getWorldPosition(new THREE.Vector3()) : b.getCenter(new THREE.Vector3()); marks.push({ ...said, x: c.x * s, y: (b.isEmpty() ? c.y : b.min.y) * s, z: c.z * s }); }
    if (said.ent) of.set(o, MOVES.test(said.ent) ? doors[doors.push({ id: doors.length + 1, ent: said.ent, said: said.hinge, o, parts: [] }) - 1] : null); else if (of.has(o.parent)) of.set(o, of.get(o.parent));   // what lies under a door belongs to it
    const door = of.get(o);
    if (!o.isMesh || !o.visible || !o.geometry.attributes.position) return;
    const g = o.geometry, P = g.attributes.position, list = Array.isArray(o.material) ? o.material : [o.material], groups = Array.isArray(o.material) && g.groups.length ? g.groups : [{ start: 0, count: g.index ? g.index.count : P.count, materialIndex: 0 }];
    if (!g.attributes.normal) g.computeVertexNormals(); const N = g.attributes.normal, U = g.attributes.uv;
    for (let q = 0; q < (o.isInstancedMesh ? o.count : 1); q++) {
      const M = o.matrixWorld.clone(); if (o.isInstancedMesh) { const I = new THREE.Matrix4(); o.getMatrixAt(q, I); M.multiply(I); } const R = new THREE.Matrix3().getNormalMatrix(M), turned = M.determinant() < 0;
      for (const G of groups) {
        const m = list[G.materialIndex || 0]; if (!m || m.visible === false) continue; const from = G.start, count = Math.min(G.count, (g.index ? g.index.count : P.count) - from), k = count - (count % 3), pos = new Float32Array(3 * k), nor = new Float32Array(3 * k), uv = m.map && U ? new Float32Array(2 * k) : null;
        for (let i = 0; i < k; i++) { const c = turned ? i - (i % 3) + [0, 2, 1][i % 3] : i, e = g.index ? g.index.getX(from + c) : from + c; v.fromBufferAttribute(P, e).applyMatrix4(M).multiplyScalar(s).toArray(pos, 3 * i); n.fromBufferAttribute(N, e).applyMatrix3(R).normalize().toArray(nor, 3 * i); if (uv) { uv[2 * i] = U.getX(e); uv[2 * i + 1] = U.getY(e); } }
        if (k) { parts.push({ m, pos, nor, uv }); if (door) door.parts.push(parts[parts.length - 1]); }
      }
    }
  });
  const axis = [0, 1, 2].map(() => new THREE.Vector3());
  const leaves = doors.filter((d) => d.parts.length && leafLike(d.parts.map((p) => box(p.pos)).reduce(join), d.ent)).slice(0, LIMITS.doors).map((d) => {
    d.o.matrixWorld.extractBasis(...axis); const at = d.o.getWorldPosition(new THREE.Vector3()).multiplyScalar(s).toArray(), p = d.parts.length > 1 ? Float32Array.from(d.parts.flatMap((q) => [...q.pos])) : d.parts[0].pos;
    const leaf = { id: d.id, ent: d.ent, ...hang(p, at, axis.map((a) => a.normalize().toArray()), d.said) }; for (const q of d.parts) q.door = leaf; return leaf;
  });
  return { parts, marks, doors: leaves, scale: s, triangles: parts.reduce((a, p) => a + p.pos.length / 9, 0) };
}

/** One mesh per pile and material, corners shared, 16 bits per number. A door is a pile of its own, cut like the walls, and carries its entity and its hinge. */
function light(THREE, parts, levels) {
  const out = new THREE.Scene(), piles = new Map(), pictures = new Map(), shared = new Map();   // shared: doors that look the same have one material in the file
  const look = (m) => [m.color ? m.color.getHexString() : "ffffff", m.map ? m.map.uuid : "", round(m.roughness ?? 0.8), round(m.metalness ?? 0), round(m.opacity ?? 1), m.emissive ? m.emissive.getHexString() : "", m.side, m.alphaTest].join();
  for (const p of parts) { const key = (p.door ? "c" : pile(box(p.pos), levels)) + "|" + look(p.m) + (p.uv ? "|uv" : "") + (p.door ? "|" + p.door.id : ""); (piles.get(key) || piles.set(key, []).get(key)).push(p); }
  for (const [key, list] of piles) {
    const b = list.map((p) => box(p.pos)).reduce(join), size = Math.max(b[3] - b[0], b[4] - b[1], b[5] - b[2], 0.01) / 65534, seen = new Map(), pos = [], nor = [], uv = [], index = [];
    for (const p of list) for (let i = 0; i < p.pos.length / 3; i++) {
      const q = [0, 1, 2].map((k) => Math.round((p.pos[3 * i + k] - b[k]) / size) - 32767), r = [0, 1, 2].map((k) => Math.round(p.nor[3 * i + k] * 127) || 0), t = p.uv ? [p.uv[2 * i], p.uv[2 * i + 1]] : [], id = q.join() + "," + r.join() + (p.uv ? "," + t.map((x) => x.toFixed(4)).join() : "");
      let at = seen.get(id); if (at === undefined) { at = seen.size; seen.set(id, at); pos.push(...q); nor.push(...r); uv.push(...t); } index.push(at);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Int16Array(pos), 3)); g.setAttribute("normal", new THREE.BufferAttribute(new Int8Array(nor), 3, true)); if (uv.length) g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uv), 2));
    g.setIndex(new THREE.BufferAttribute(seen.size > 65535 ? new Uint32Array(index) : new Uint16Array(index), 1));
    const m = list[0].m, door = list[0].door, same = door && look(m) + !!list[0].uv, clear = (m.opacity ?? 1) < 0.99 || (m.transmission || 0) > 0.3, mat = shared.get(same) || new THREE.MeshStandardMaterial({ color: m.color || 0xffffff, roughness: m.roughness ?? 0.8, metalness: m.metalness ?? 0, side: m.side, transparent: clear, opacity: (m.transmission || 0) > 0.3 ? Math.min(m.opacity ?? 1, 0.35) : m.opacity ?? 1, alphaTest: m.alphaTest || 0 });
    if (m.emissive) { mat.emissive.copy(m.emissive); mat.emissiveIntensity = Math.min(1, m.emissiveIntensity ?? 1); } if (list[0].uv) mat.map = smaller(THREE, m.map, clear || m.alphaTest > 0, pictures);
    if (door) shared.set(same, mat);
    const mesh = new THREE.Mesh(g, mat); if (door) mesh.userData.door = door; mesh.name = "shell|" + key.split("|")[0]; mesh.scale.setScalar(size); mesh.position.set(b[0] + 32767 * size, b[1] + 32767 * size, b[2] + 32767 * size); out.add(mesh);
  }
  return out;
}
function smaller(THREE, map, seeThrough, done) {
  if (done.has(map)) return done.get(map); const im = map.image, big = Math.max(im.width, im.height), s = Math.min(1, LIMITS.picture / big), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(im.width * s)); c.height = Math.max(1, Math.round(im.height * s)); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = map.colorSpace; t.wrapS = map.wrapS; t.wrapT = map.wrapT; t.repeat.copy(map.repeat); t.offset.copy(map.offset); t.rotation = map.rotation; t.userData.mimeType = seeThrough ? "image/png" : "image/jpeg"; done.set(map, t); return t;
}

/** What a file cannot be opened for, in words that say what to do. */
export function refusal(e) {
  const m = String((e && e.message) || e);
  if (/draco/i.test(m)) return "the model is packed with Draco. Export it again without compression";
  if (/meshopt/i.test(m)) return "the model is packed with Meshopt. Export it again without compression";
  if (/ktx2|basisu/i.test(m)) return "the pictures are packed as KTX2. Export it again with JPEG or PNG";
  return m;
}

/** A file from outside -> { bytes, plan, before, after }: the lighter model, its drawing, and what it weighed. */
export async function convert(buf, step = () => {}) {
  const [{ THREE }, { interpret }] = await Promise.all([import("../overview.js"), import("./glb-view.js")]);
  step("read"); const scene = await interpret(buf, LIMITS.file).catch((e) => { throw new Error(refusal(e)); }), r = read(THREE, scene);
  if (!r.triangles) throw new Error("the model has no shape"); if (r.triangles > LIMITS.most) throw new Error("the model has more than 1.5 million triangles. Make it simpler first (in Blender: the Decimate modifier)");
  step("rooms"); await new Promise((ok) => setTimeout(ok, 20));
  const all = new Float32Array(9 * r.triangles); let at = 0; for (const p of r.parts) { all.set(p.pos, at); at += p.pos.length; }
  const stairs = steps(r.parts.map((p) => p.pos)), flat = stairs.size ? new Float32Array(9 * r.triangles) : all; if (stairs.size) { let k = 0; for (const p of r.parts) if (!stairs.has(p.pos)) { flat.set(p.pos, k); k += p.pos.length; } }   // a stair is no wall
  const plan = { ...planOf(flat, r.marks), doors: r.doors.map((d) => ({ ent: d.ent, swings: !!(d.hinge || d.top) })) }; step("light"); await new Promise((ok) => setTimeout(ok, 20));
  const small = light(THREE, r.parts, plan.levels), { GLTFExporter } = await import("../GLTFExporter.js"), bytes = await new GLTFExporter().parseAsync(small, { binary: true });
  let top = 0; for (let i = 1; i < all.length; i += 3) if (all[i] > top) top = all[i];
  const info = { top, triangles: r.triangles, before: { parts: r.parts.length, bytes: buf.byteLength }, after: { parts: small.children.length, bytes: bytes.byteLength }, scale: r.scale };
  scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); if (bytes.byteLength > LIMITS.file) throw new Error("the file is larger than 32 MB");
  return { bytes, plan, ...info };
}
