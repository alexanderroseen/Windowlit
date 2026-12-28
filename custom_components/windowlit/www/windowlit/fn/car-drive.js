/* A car that leaves drives out along the driveway and fades away, and one that comes home drives in. fn/movable-thing.js says when: only while somebody looks.
   The way is looked for once, when the car moves: from where it stands, over the driveway, to the street, or to the edge of the plot where the streets are not known.
   It turns no sharper than a car can, and keeps clear of everything that is as high as its bumper: walls, hedges, fences, a gate that is shut, another car. No such way: it only fades where it stands.
   Two that drive at the same time do not run into each other: the second one waits until the way is clear. When a car suddenly stands in the way, because its tracker went silent, the one that drives fades where it is.
   What drives is a copy. The car itself is there or not as before, and is only out of sight until the copy has come home. Nothing is drawn when no car moves. */
import { THREE } from "../overview.js";
import { groundAt, within } from "./ground-height.js";
import { guestOn, resident, sitterOn } from "./home-state.js";
import { linked } from "./inred-ha.js";
import { itemState } from "./item-state.js";
import { looseCars } from "./movable.js";
import { roomAt } from "./room-at.js";
import { drawnIn } from "./two-places.js";
import { inSurface, shapeOf, surfaceKind } from "./yard-surfaces.js";

// metres. STEP: between two places on the way. TURN: the radius of the tightest turn for the middle of the car. BESIDE: how far outside the driveway the middle of the car may be. VERGE, STREET: as in yard-surfaces.js.
const CELL = 0.1, STEP = 0.4, TURN = 4.8, BESIDE = 0.6, OWN = 1.5, VERGE = 5, STREET = 3, ROOM = 10, LOW = 0.2, MOST = 60000;
const FADE_MS = 900, SPEED = 2.6, SHORT_MS = 2200, LONG_MS = 7000, WAIT_MS = 9000, FADES_FROM = 0.62, HOUSE_CAR = "car_place";
const FLAT = /^(mark_|ground_plot$|golv_|sockel_|sno|bilg?_)/, GATE = /^(gardenGate|doubleGate)$/, OPEN = new Set(["open", "opening", "on"]);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const toLine = (x, z, ax, az, bx, bz) => { const ex = bx - ax, ez = bz - az, t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1), 0, 1); return Math.hypot(ax + t * ex - x, az + t * ez - z); };
const gap = (s, x, z) => { if (inSurface(s, x, z)) return 0; let m = Infinity; for (const l of s.lines) m = Math.min(m, toLine(x, z, ...l)); return m; };

/** Where a car stands: { x, z, y, turn, long, wide, high }. turn: which way its length lies, in radians from x towards z. meshes: its parts, in the scene. */
export function standing(meshes, f = null) {
  const box = new THREE.Box3(), v = new THREE.Vector3(), all = [];
  for (const m of meshes) m.updateWorldMatrix(true, true), m.traverse((o) => { if (seen(o)) all.push(o); });
  for (const o of all) box.expandByObject(o); if (box.isEmpty()) return null;
  const size = box.getSize(new THREE.Vector3()), turn = f && f.m ? -(f.aimDir || 0) * Math.PI / 180 + (f.m[0] >= f.m[1] ? 0 : Math.PI / 2) : size.x >= size.z ? 0 : Math.PI / 2;
  const c = Math.cos(turn), s = Math.sin(turn), r = [Infinity, -Infinity, Infinity, -Infinity];
  for (const o of all) { const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); const a = v.x * c + v.z * s, b = v.z * c - v.x * s; r[0] = Math.min(r[0], a); r[1] = Math.max(r[1], a); r[2] = Math.min(r[2], b); r[3] = Math.max(r[3], b); } }
  const a = (r[0] + r[1]) / 2, b = (r[2] + r[3]) / 2; return { x: a * c - b * s, z: a * s + b * c, y: box.min.y, turn, long: r[1] - r[0], wide: r[3] - r[2], high: size.y };
}
/** Is it drawn? One that is drawn together with others (merged-meshes.js) is, and one that a model of its own stands for (glb-view.js) is not. */
const seen = (o) => o.isMesh && [].concat(o.material).some((t) => t.visible !== false || t.userData.joined);

function gateIsOpen(k, n) {
  const links = (k._data.entityList || {}).garageDoor || {}, ent = Object.keys(links).find((e) => links[e] === n); if (!ent) return false;   // nobody knows: it is as it is drawn
  const p = (k._gates || []).find((q) => q.ent === ent); return p ? p.goal === 1 && p.k >= 0.98 : OPEN.has((k._stat(ent) || {}).state);
}

/** What stands in the way, seen from above: one cell for each decimetre. gates: those that are open, each with its own cells. */
function hinders(k, own, at, [x0, z0, x1, z1]) {
  const d = k._data, W = Math.ceil((x1 - x0) / CELL), H = Math.ceil((z1 - z0) / CELL), full = new Uint8Array(W * H), gates = new Map(), layer = { ...d.planItems, ...k._fmStorage };
  const cell = (x, z) => { const i = Math.floor((x - x0) / CELL), j = Math.floor((z - z0) / CELL); return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i; };
  const line = (a, b, put) => { const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / (CELL * 0.8))); for (let i = 0; i <= n; i++) { const q = cell(a[0] + (b[0] - a[0]) * i / n, a[2] + (b[2] - a[2]) * i / n); if (q >= 0) put(q); } };
  const cut = (P, y, up) => P.flatMap((a, i) => { const b = P[(i + 1) % P.length], ia = up ? a[1] >= y : a[1] <= y, ib = up ? b[1] >= y : b[1] <= y, t = (y - a[1]) / (b[1] - a[1]), m = ia !== ib ? [[a[0] + (b[0] - a[0]) * t, y, a[2] + (b[2] - a[2]) * t]] : []; return ia ? [a, ...m] : m; });
  const stamp = (o, put) => {
    for (const { p, i } of o.d || []) for (let q = 0, n = i ? i.length : p.length / 3; q + 2 < n; q += 3) {
      const a = (i ? i[q] : q) * 3, b = (i ? i[q + 1] : q + 1) * 3, c = (i ? i[q + 2] : q + 2) * 3, ax = p[a] / 100, az = p[a + 2] / 100, bx = p[b] / 100, bz = p[b + 2] / 100, cx = p[c] / 100, cz = p[c + 2] / 100;
      if (Math.max(ax, bx, cx) < x0 || Math.min(ax, bx, cx) > x1 || Math.max(az, bz, cz) < z0 || Math.min(az, bz, cz) > z1) continue;
      const ay = p[a + 1] / 100, by = p[b + 1] / 100, cy = p[c + 1] / 100, g = groundAt(d, clamp((ax + bx + cx) / 3, x0, x1), clamp((az + bz + cz) / 3, z0, z1)), low = g + LOW, top = g + Math.max(1, at.high - 0.05), lo = Math.min(ay, by, cy), hi = Math.max(ay, by, cy);
      if (hi < low || lo > top) continue;   // the most of a house: over the car, or in the ground
      let P = [[ax, ay, az], [bx, by, bz], [cx, cy, cz]]; if (lo < low) P = cut(P, low, true); if (hi > top) P = cut(P, top, false);
      for (let j = 0; j < P.length; j++) line(P[j], P[(j + 1) % P.length], put);
    }
  };
  const parked = own === HOUSE_CAR ? null : { g: /^bilg_/, u: /^bil_/ }[houseCar(k)?.[0]];   // the car of the house file, where it stands
  for (const o of d.object || []) {
    if ((FLAT.test(o.n) && !parked?.test(o.n)) || o.n === own) continue;
    const f = layer[o.n] && linked(layer[o.n]);
    if (f && ((k._meshPerName || {})[o.n] || []).every((m) => !m.visible) && of(k).get(o.n)?.out !== false) continue;   // another car that is away. One on its way home has its place already
    const open = /^garageport_/.test(o.n) ? gateIsOpen(k, o.n) : !!f && GATE.test(f.type) && !!f.ent && itemState(f.type, k._stat(f.ent)).v === 1;
    if (open) { const cells = new Set(); stamp(o, (q) => cells.add(q)); if (cells.size) gates.set(o.n, cells); } else stamp(o, (q) => { full[q] = 1; });
  }
  for (const t of d.tree || []) if (Number.isFinite(t.x) && Number.isFinite(t.z)) for (let a = 0; a < 8; a++) line([t.x, 0, t.z], [t.x + 0.2 * Math.cos(a * Math.PI / 4), 0, t.z + 0.2 * Math.sin(a * Math.PI / 4)], (q) => { full[q] = 1; });
  return { W, H, full, gates, cell };
}

/** The way out as [[x, z, turn], ...] from where the car stands, or null. gates: the open ones it goes through, as [name, the first and the last place where it is in the gate]. */
export function wayOut(k, at, own = "") {
  const d = k._data, drive = (d.object || []).filter((o) => /^mark_/.test(o.n) && surfaceKind(k, o.n) === "driveway").map(shapeOf).filter((s) => s && s.area > 1); if (!drive.length || !at) return null;   // not its kerbs
  const near = (x, z) => { let m = Infinity; for (const s of drive) if (x > s.box[0] - VERGE && x < s.box[2] + VERGE && z > s.box[1] - VERGE && z < s.box[3] + VERGE) m = Math.min(m, gap(s, x, z)); return m; };
  const streets = ((d.surroundings || {}).roads || []).filter((w) => Array.isArray(w.p) && w.p.length > 1 && (w.width || 5) >= STREET), edge = Array.isArray(d.plotBoundary) && d.plotBoundary.length > 2 ? d.plotBoundary : null;
  if (!streets.length && !edge) return null;
  const toStreet = streets.length ? (x, z) => { let m = Infinity; for (const w of streets) for (let i = 1; i < w.p.length; i++) m = Math.min(m, toLine(x, z, ...w.p[i - 1], ...w.p[i]) - (w.width || 5) / 2); return m; }
    : (x, z) => (within(x, z, edge) ? edge.reduce((m, a, i) => Math.min(m, toLine(x, z, ...a, ...edge[(i + 1) % edge.length])), Infinity) : 0);
  const room = roomAt(d.room, at.x, at.z, { y: at.y + 0.1 }), inRoom = (x, z) => !!room && x > room.box[0] - BESIDE && x < room.box[2] + BESIDE && z > room.box[1] - BESIDE && z < room.box[3] + BESIDE;
  const box = [Math.min(at.x, ...drive.map((s) => s.box[0])) - ROOM, Math.min(at.z, ...drive.map((s) => s.box[1])) - ROOM, Math.max(at.x, ...drive.map((s) => s.box[2])) + ROOM, Math.max(at.z, ...drive.map((s) => s.box[3])) + ROOM];
  const G = hinders(k, own, at, box), wide = at.wide * 0.9, r = wide / 4, reach = Math.max(0, at.long / 2 - r), rows = Math.ceil(2 * reach / r), rim = [];   // nine tenths: without the mirrors
  for (let i = 0; i <= rows; i++) for (const s of [-r, r]) rim.push([-reach + 2 * reach * i / rows, s]);
  const cells = (x, z, t) => { const c = Math.cos(t), s = Math.sin(t); return rim.map(([a, b]) => G.cell(x + a * c - b * s, z + a * s + b * c)); };
  // a round piece of the car around each point of rim: what lies closer than that to a wall is taken. What the car already stands in, such as its own cable, is not
  const c0 = Math.cos(at.turn), s0 = Math.sin(at.turn), R = Math.ceil(r / CELL), round = []; for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) if (Math.hypot(a, b) * CELL < r) round.push([a, b]);
  const grow = (from) => { const out = new Uint8Array(G.W * G.H); for (const q of from) { const i = q % G.W, j = (q - i) / G.W; for (const [a, b] of round) if (i + a >= 0 && i + a < G.W && j + b >= 0 && j + b < G.H) out[q + b * G.W + a] = 1; } return out; };
  const walls = []; for (let q = 0; q < G.full.length; q++) if (G.full[q]) { const x = box[0] + (q % G.W + 0.5) * CELL - at.x, z = box[1] + (Math.floor(q / G.W) + 0.5) * CELL - at.z; if (Math.abs(x * c0 + z * s0) > at.long / 2 || Math.abs(z * c0 - x * s0) > wide / 2) walls.push(q); }
  const taken = grow(walls), free = (x, z, t) => cells(x, z, t).every((q) => q >= 0 && !taken[q]);
  if (!free(at.x, at.z, at.turn)) return null;
  const cost = new Map(), ground = (x, z) => { const key = Math.round(x * 5) + "," + Math.round(z * 5); let v = cost.get(key); if (v === undefined) { const m = near(x, z); v = m === 0 ? 1 : m <= BESIDE || inRoom(x, z) || Math.hypot(x - at.x, z - at.z) <= OWN ? 2.5 : m <= VERGE && toStreet(x, z) <= (streets.length ? VERGE : 0) ? 1.3 : 0; cost.set(key, v); } return v; };

  let best = null;
  for (const dir of [1, -1]) {   // the front first or the back first, all the way
    const heap = [], push = (n) => { let i = heap.push(n) - 1; while (i) { const u = (i - 1) >> 1; if (heap[u].f <= n.f) break; heap[i] = heap[u]; i = u; } heap[i] = n; };
    const pop = () => { const top = heap[0], n = heap.pop(); if (heap.length) { let i = 0; for (;;) { let j = 2 * i + 1; if (j >= heap.length) break; if (j + 1 < heap.length && heap[j + 1].f < heap[j].f) j++; if (heap[j].f >= n.f) break; heap[i] = heap[j]; i = j; } heap[i] = n; } return top; };
    const done = new Set(), whole = Math.round(2 * Math.PI * TURN / STEP), key = (n) => `${Math.round(n.x / 0.25)},${Math.round(n.z / 0.25)},${((n.a % whole) + whole) % whole}`;
    push({ x: at.x, z: at.z, a: 0, g: 0, f: Math.max(0, toStreet(at.x, at.z)), bend: 0, was: null });
    for (let n = 0; heap.length && n < MOST; n++) {
      const q = pop(); if (best && q.f >= best.g) break; const id = key(q); if (done.has(id)) continue; done.add(id);
      if (q.was && toStreet(q.x, q.z) <= 0) { best = q; break; }
      for (const bend of [0, 1, -1]) {
        const a = q.a + bend, mid = at.turn + (q.a + bend / 2) * STEP / TURN, x = q.x + dir * STEP * Math.cos(mid), z = q.z + dir * STEP * Math.sin(mid), c = ground(x, z); if (!c || !free(x, z, at.turn + a * STEP / TURN)) continue;
        const g = q.g + STEP * (c + (bend ? 0.1 : 0) + (bend !== q.bend ? 0.15 : 0)); push({ x, z, a, g, f: g + Math.max(0, toStreet(x, z)), bend, was: q });
      }
    }
  }
  if (!best) return null;
  const way = []; for (let q = best; q; q = q.was) way.unshift([q.x, q.z, at.turn + q.a * STEP / TURN]);
  const gates = []; for (const [n, own2] of G.gates) { const shut = grow(own2); const l = way.map((p, i) => (cells(...p).some((q) => shut[q]) ? i : -1)).filter((i) => i >= 0); if (l.length) gates.push([n, l[0], l.at(-1)]); }
  return { way, gates };
}

/** The height at each place of the way: what the car stands on, then the ground, without a step between them. */
function heights(k, at, way) {
  const d = k._data, inside = (x, z) => !!roomAt(d.room, x, z, { y: at.y + 0.1 }), first = inside(at.x, at.z), lift = first ? 0.03 : at.y - groundAt(d, at.x, at.z);
  const raw = way.map(([x, z]) => (first && inside(x, z) ? at.y : groundAt(d, x, z) + lift));
  return raw.map((y, i) => { if (!i) return at.y; const l = raw.slice(Math.max(0, i - 3), i + 4); return l.reduce((s, v) => s + v, 0) / l.length; });
}

const runs = new WeakMap(), of = (k) => runs.get(k) || (runs.set(k, new Map()), runs.get(k));
/** Ends it at once: the car is where it should be. */
export function stop(k, id) { const r = of(k).get(id); if (r) r.end(); }
export const moving = (k, id) => of(k).has(id);

/** How far out a run is at a time, 0 to 1, and how clear its car is then. */
const along = (r, now) => { const t = clamp((now - r.t0) / r.ms, 0, 1); return !r.found ? (r.out ? t : 1 - t) : r.out ? t ** 1.6 : (1 - t) ** 1.6; };   // it leaves slowly at first, and comes to rest slowly
const clear = (r, u) => (r.dim ?? 1) * (r.found ? clamp((1 - u) / (1 - FADES_FROM), 0, 1) : 1 - u);   // dim: how clear it was when it stopped on its way
/** The outline of the car then, or null when there is nothing to run into. One that has come stands where it stands. */
function outline(r, now) {
  const u = along(r, now); if (clear(r, u) < 0.15) return null; const q = u * (r.way.length - 1), i = Math.floor(q), j = Math.min(r.way.length - 1, i + 1); return shape(r.at, r.way[i].map((v, n) => v + (r.way[j][n] - v) * (q - i)));
}
const shape = (at, [x, z, a]) => ({ x, z, c: Math.cos(a), s: Math.sin(a), l: at.long / 2 + 0.1, w: at.wide / 2 - 0.1 });   // a little air before and behind, and without the mirrors
const corners = (p) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => [p.x + a * p.l * p.c - b * p.w * p.s, p.z + a * p.l * p.s + b * p.w * p.c]);
const meet = (p, q) => [[p.c, p.s], [-p.s, p.c], [q.c, q.s], [-q.s, q.c]].every(([x, z]) => { const [A, B] = [p, q].map((r) => corners(r).map((v) => v[0] * x + v[1] * z)); return Math.max(...A) > Math.min(...B) && Math.max(...B) > Math.min(...A); });
/** How long the car has to wait so that it does not meet another one that drives, in ms; null when waiting does not help. */
function patience(r, others, now) {
  for (let w = 0; w <= WAIT_MS; w += 250) { r.t0 = now + w; const end = Math.max(r.t0 + r.ms, ...others.map((o) => o.t0 + o.ms)); let ok = true; for (let t = now; ok && t <= end; t += 100) { const p = outline(r, t); ok = !p || !others.some((o) => { const q = outline(o, t); return q && meet(p, q); }); } if (ok) return w; }
  return null;
}

/** The car of the house file where it is seen: ["g" in the garage or "u" outside, its parts]. */
const houseCar = (k) => [["g", k._carG], ["u", k._carU]].find(([, x]) => x?.visible && x.children.length);
/** The cars that stand in the home now, and do not drive: [{ key, meshes, f }]. key: which car, and in which of its places. */
function parkedNow(k) {
  const [at, g] = houseCar(k) || [], l = looseCars(k).map(({ id, f, meshes }) => ({ id, key: `${id} ${drawnIn(k, id)}`, f, meshes: meshes.filter((m) => m.visible) }));
  return [...l, ...(g ? [{ id: HOUSE_CAR, key: `${HOUSE_CAR} ${at}`, f: null, meshes: g.children.filter((m) => m.visible) }] : [])].filter((c) => c.meshes.length && !moving(k, c.id));
}
/** Stands a car in the way now that did not when the way was looked for? Its tracker went silent, or the gate shut and it was put in its place. Then the one that drives gives way. */
export function giveWay(k) {
  const all = [...of(k).values()].filter((r) => r.found); if (!all.length) return; const cars = parkedNow(k).filter((c) => all.some((r) => !r.stood.has(c.key))), now = performance.now();
  for (const c of cars) c.at = standing(c.meshes, c.f);
  for (const r of all) {
    const n = r.way.length - 1, i = Math.floor(along(r, now) * n), left = (r.out ? r.way.slice(i) : r.way.slice(0, i + 2)).filter((_, j) => clear(r, ((r.out ? i : 0) + j) / n) >= 0.15);
    if (cars.some((c) => c.at && c.id !== r.id && !r.stood.has(c.key) && left.some((p) => meet(shape(r.at, p), shape(c.at, [c.at.x, c.at.z, c.at.turn]))))) r.yield();
  }
}
/** All of them at once, such as when a guest is to look at the home. */
export function stopAll(k) { for (const r of [...of(k).values()]) r.end(); }

/** Drives a car. still: it only fades where it stands. car: { id, meshes, f }, meshes: its parts that are seen. out: it leaves; otherwise it comes. */
export function drive(k, { id, meshes, f = null }, out, still = false) {
  stop(k, id); const scene = k._scen, at = scene && standing(meshes, f); if (!at) return null;
  let found = still ? null : wayOut(k, at, id); const now = performance.now(), others = [...of(k).values()], until = (way, ms) => (others.length ? patience({ out, at, way, found: !!found, ms }, others, now) : 0);
  let wait = found ? until(found.way, clamp((found.way.length - 1) * STEP / SPEED * 1000, SHORT_MS, LONG_MS)) : null; if (wait === null) { found = null; wait = until([[at.x, at.z, at.turn]], FADE_MS); }
  const way = found ? found.way : [[at.x, at.z, at.turn]], high = heights(k, at, way), n = way.length - 1;
  const ms = found ? clamp(n * STEP / SPEED * 1000, SHORT_MS, LONG_MS) : FADE_MS, g = new THREE.Group(), inner = new THREE.Group(), copies = [], parts = [];
  g.name = "car_drive"; g.add(inner); inner.position.set(-at.x, -at.y, -at.z);
  for (const m of meshes) m.traverse((o) => {
    if (!seen(o)) return;
    const one = [].concat(o.material).map((t) => { const c = t.clone(); c.visible = true; c.userData = {}; copies.push([c, t.opacity, t.transparent]); return c; }), q = new THREE.Mesh(o.geometry, Array.isArray(o.material) ? one : one[0]);
    q.name = "car_drive"; q.matrixAutoUpdate = false; q.matrix.copy(o.matrixWorld); q.castShadow = o.castShadow || !![].concat(o.material)[0].userData.joined; q.receiveShadow = o.receiveShadow; q.renderOrder = o.renderOrder; q.raycast = () => {}; inner.add(q); parts.push([o, q.geometry]);
  });
  const hidden = out ? [] : meshes.filter((m) => m.visible); for (const m of hidden) m.visible = false;
  const place = (u) => {   // u: how much of the way out it has gone, 0 to 1
    const { way, high } = run, n = way.length - 1, s = u * n, i = Math.min(n, Math.floor(s)), j = Math.min(n, i + 1), t = s - i, mix = (a, b) => a + (b - a) * t;
    g.position.set(mix(way[i][0], way[j][0]), mix(high[i], high[j]), mix(way[i][1], way[j][1])); g.rotation.y = at.turn - mix(way[i][2], way[j][2]);
    const o = clear(run, u); for (const [c, base, clear] of copies) { const was = c.transparent; c.opacity = base * o; c.transparent = clear || o < 1; if (was !== c.transparent) c.needsUpdate = true; }
    for (const q of inner.children) if (o < 0.5) q.castShadow = false;
    return s;
  };
  const run = { id, out, at, way, high, ms, t0: now + (wait || 0), found: !!found, stood: new Set(), raf: 0, yield() {   // out: it fades where it is. in: it fades in where it is to stand
    if (!out) { run.end(); return drive(k, { id, meshes, f }, false, true); }
    const at0 = performance.now(), u = along(run, at0), dim = clear(run, u); place(u); const p = g.position; Object.assign(run, { way: [[p.x, p.z, at.turn - g.rotation.y]], high: [p.y], dim, found: false, ms: FADE_MS, t0: at0 });
  }, end() {
    if (of(k).get(id) !== run) return; of(k).delete(id); cancelAnimationFrame(run.raf);
    g.removeFromParent(); for (const [c] of copies) c.dispose(); for (const [o, was] of parts) if (o.geometry !== was) was.dispose(); for (const m of hidden) m.visible = true; if (k._scen) k._drawNow();
  } };
  const shut = (s) => run.found && found.gates.some(([name, first, last]) => (out ? s <= last + 1 : s >= first - 1) && !stillOpen(k, name))   // one that has been passed may shut;
  const elsewhere = () => !out && parts.some(([o, was]) => o.geometry !== was);   // it was put in its other place (two-places-draw.js) while it came
  const over = () => { run.end(); if (k._scen === scene) giveWay(k); };   // it can have been put in its place before it was there
  const step = () => {
    const at0 = performance.now(), t = clamp((at0 - run.t0) / run.ms, 0, 1), s = place(along(run, at0));
    if (t >= 1 || k._scen !== scene || k._timeFilter || k._visible === false || k._q === "low" || (k._withoutMotion && k._withoutMotion()) || elsewhere()) return over();
    if (shut(s)) { if (at0 >= run.t0) return over(); run.yield(); if (!out) return; }   // it still waited: the gate was shut after the first one
    if (t > 0) k._drawNow(); run.raf = requestAnimationFrame(step);   // while it waits nothing moves
  };
  for (const c of parkedNow(k)) run.stood.add(c.key); of(k).set(id, run); place(out ? 0 : 1); scene.add(g); k._drawNow(); run.raf = requestAnimationFrame(step); return run;
}
const stillOpen = (k, n) => { const links = (k._data.entityList || {}).garageDoor || {}, ent = Object.keys(links).find((e) => links[e] === n), f = !ent && { ...k._data.planItems, ...k._fmStorage }[n], i = f && linked(f); return ent ? ((k._gates || []).find((q) => q.ent === ent) || { goal: +OPEN.has((k._stat(ent) || {}).state) }).goal === 1 : !!i && itemState(i.type, k._stat(i.ent)).v === 1; };
/** Not with reduced motion, not on Low, and not on a screen for a child or a babysitter, or in guest mode: there the car is only there or not, as before. */
export function mayMove(k) {
  if (!k._config || k._q === "low" || (k._withoutMotion && k._withoutMotion()) || (k._fn && k._fn.limited && k._fn.limited())) return false;
  const h = k._hassLive || k._hass, c = k._config || {}; return !h || !h.states || resident(h) || !(guestOn(h.states, c) || sitterOn(h.states, c));   // those who live here see it, as everywhere in 3D
}
