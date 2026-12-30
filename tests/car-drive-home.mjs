/* A car that leaves drives out over the driveway, and one that comes drives in: the way it finds, what it keeps clear of, and when it only is there or not. No browser. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
const W = '../custom_components/windowlit/www/windowlit/', { THREE, TYPES, cachedDrawing } = await import('./lamp-home.mjs'), load = (f) => import(W + 'fn/' + f), DATA = new URL(W, import.meta.url);
const kit = await load('kit.js'), D = await load('car-drive.js'), { default: movable, looseCars, trackedCars } = await load('movable.js'), thing = await load('movable-thing.js'), { surfaceKind, shapeOf, inSurface } = await load('yard-surfaces.js');
globalThis.localStorage ??= { getItem: () => null, setItem() {} };
// A move loads movable-thing, which in turn loads car-drive. Both modules
// were imported above. Wait for those jobs, not nine system timer slices.
const settle = async () => {
  await load('movable-thing.js');
  await load('car-drive.js');
  await new Promise(resolve => setImmediate(resolve));
};
/* The clock and the frames are run by hand. */
let clock = 1000, frames = new Map(), nr = 0; performance.now = () => clock; globalThis.requestAnimationFrame = (f) => { frames.set(++nr, f); return nr; }; globalThis.cancelAnimationFrame = (i) => frames.delete(i);
const run = (ms, step = 100, each = () => {}) => { for (let t = 0; t < ms; t += step) { clock += step; const l = [...frames.values()]; frames.clear(); for (const f of l) f(clock); each(); } };

const box = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], wall = (id, a, b, body) => ({ id, a, b, t: 0.2, storey: 0, ...(body ? { body } : {}) }), ring = (p, s) => p.map((a, i) => wall(s + i, a, p[(i + 1) % p.length]));
const PLOT = box(-8, -8, 22, 16), on = (id, sort, ...b) => ({ id, sort, p: box(...b) }), body = (id, more = {}) => ({ id, storeys: 1, ceilHeight: 2.4, roof: { form: 'flat' }, ...more }), GATE = 'cover.gate', CAR = 'device_tracker.car';
/* A house of 8 x 6 m with a garage east of it, its gate to the south, and a driveway to the edge of the plot at z = 16. */
const plan = ({ mark = [on('drive', 'asphalt', 9, 6.1, 13, 16)], lines = [], ent = GATE } = {}) => ({ v: 1, use: true, ceilHeight: 2.4, building: { type: 'villa' }, roof: 'flat', bodyList: [body('k1'), body('k2', { type: 'garage' })],
  wallList: [...ring(box(0, 0, 8, 6), 'v'), wall('g0', [8, 0], [14, 0], 'k2'), wall('g1', [14, 0], [14, 6], 'k2'), wall('g2', [14, 6], [8, 6], 'k2')], room: [{ id: 'hall', nameLabel: 'Hall', p: box(0, 0, 8, 6), storey: 0 }, { id: 'g', nameLabel: 'Garage', p: box(8, 0, 14, 6), storey: 0, body: 'k2' }],
  openings: [{ id: 'front', wall: 'v2', type: 'door', pos: 4, width: 0.9, height: 2.1, sill: 0 }, { id: 'port', wall: 'g2', type: 'garageDoor', pos: 3, width: 2.8, height: 2.1, ...(ent ? { ent } : {}) }], plot: { p: PLOT }, mark: [on('lawn', 'grass', -8, -8, 22, 16), ...mark], lines });
const car = (x, z, more = {}) => ({ type: 'suvCar', nameLabel: 'Car', x, z, y: -0.43, aimDir: 90, m: TYPES.suvCar.m.slice(), f: TYPES.suvCar.f.slice(), entity: CAR, ...more });
/** The card on a drawn home with things put out in it. at: from the metres of the plan to those of the model. */
const model = cachedDrawing();
async function home(p, items, { roads = null, ready = null } = {}) {
  const d = ready || await model(p), r = d.room.find((q) => q.id === 'hall')?.box || [0, 0], o = p ? r.slice(0, 2) : [0, 0]; if (roads) d.surroundings.roads = roads.map((w) => ({ ...w, p: w.p.map(([x, z]) => [x + o[0], z + o[1]]) }));
  const layer = Object.fromEntries(Object.entries(items).map(([id, f]) => [id, { ...f, x: f.x + o[0], z: f.z + o[1] }])); await kit.templates(layer); const data = kit.layerOn(d, kit.normLayer(layer)).d, scene = new THREE.Scene(), states = {};
  const k = { _data: data, _fmStorage: kit.normLayer(layer), _scen: scene, _meshPerName: {}, _gates: [], _hass: { states }, _config: {}, _q: 'high', draws: 0, _stat: (e) => k._hass.states[e], _drawNow() { k.draws++; }, _withoutMotion: () => false };
  for (const q of data.object) if (q.n in layer) for (const part of q.d) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(part.p.map((v) => v / 100), 3)); g.setIndex([...part.i]); const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial()); m.name = q.n; if (part.r) m.userData.r = part.r; scene.add(m); (k._meshPerName[q.n] ||= []).push(m); }
  const M = Object.assign(Object.create(movable), { k });
  const say = async (more, { ago = 0, by = 0 } = {}) => { for (const [e, s] of Object.entries(more)) k._hass.states[e] = s === null ? undefined : { entity_id: e, state: s, attributes: {}, last_changed: new Date(1.79e12 + nr * 1000 - ago + by).toISOString(), last_updated: new Date(1.79e12 + nr * 1000 - ago + by).toISOString() }; M.update(); await settle(); thing.update(k); await settle(); };
  return { k, o, say, d: data, seen: (id = 'fm_car0001') => k._meshPerName[id].some((m) => m.visible), copy: () => scene.children.filter((q) => q.name === 'car_drive'), at: (id = 'fm_car0001') => D.standing(k._meshPerName[id], kit.normLayer(layer)[id]), way: (id = 'fm_car0001') => D.wayOut(k, D.standing(k._meshPerName[id], k._fmStorage[id]), id) };
}
const ON_DRIVE = car(11, 10), STREET = [{ nameLabel: 'Street', width: 6, p: [[-60, 21], [90, 21]] }], one = (f = ON_DRIVE) => ({ fm_car0001: f });
/** Does the outline of the car touch the box anywhere on its way? */
const touches = (w, at, [x0, z0, x1, z1]) => w.some(([x, z, t]) => { const c = Math.cos(t), s = Math.sin(t); for (let a = -at.long / 2; a <= at.long / 2 + 0.01; a += 0.1) for (const b of [-0.42, -0.2, 0, 0.2, 0.42]) { const X = x + a * c - b * at.wide * s, Z = z + a * s + b * at.wide * c; if (X > x0 && X < x1 && Z > z0 && Z < z1) return true; } return false; });

const GARAGE = [car(9.7, 3, { y: 0 }), car(12.3, 3, { y: 0 })], LANE = [car(11, 3, { y: 0 }), car(11, 10.5)], [HOME, AWAY] = [['home', 'home'], ['not_home', 'not_home']];
const TWO = 'device_tracker.two', IDS = ['fm_car0001', 'fm_car0002'];
async function pair(a, b, { width = 5.4, p = null, gates = [GATE], first = HOME } = {}) {
  const pl = p || plan({ mark: [on('drive', 'asphalt', 11 - width / 2, 6.1, 11 + width / 2, 16)] }); if (!p) pl.openings[1].width = 5;
  const h = await home(pl, { [IDS[0]]: a, [IDS[1]]: { ...b, entity: TWO } }, { roads: STREET }), at = IDS.map((i) => h.at(i)), port = gates.map((ent) => ({ ent, goal: 1, k: 1 })); h.k._gates = port; for (const g of gates) h.k._hass.states[g] = { state: 'open', attributes: {} }; await h.say({ [CAR]: first[0], [TWO]: first[1] });
  const rect = (t, x, z, turn) => { const c = Math.cos(turn), s = Math.sin(turn), l = t.long / 2 - 0.15, w = t.wide * 0.45 - 0.15; return { c, s, p: [[l, w], [l, -w], [-l, w], [-l, -w]].map(([i, j]) => [x + i * c - j * s, z + i * s + j * c]) }; };
  const over = (q, r) => [[q.c, q.s], [-q.s, q.c], [r.c, r.s], [-r.s, r.c]].every(([x, z]) => { const [A, C] = [q, r].map((o) => o.p.map((v) => v[0] * x + v[1] * z)); return Math.max(...A) > Math.min(...C) && Math.max(...C) > Math.min(...A); });
  /** What is seen of each car now: { i, sees, z, r }. A copy and a car that stands. */
  const now = () => [...h.copy().map((g) => { const o = g.children[0].position, i = Math.hypot(at[0].x + o.x, at[0].z + o.z) < 0.01 ? 0 : 1; let sees = 1; g.traverse((m) => { if (m.isMesh) sees = Math.min(sees, [].concat(m.material)[0].opacity); }); return { i, sees, moves: true, x: g.position.x - h.o[0], z: g.position.z - h.o[1], r: rect(at[i], g.position.x, g.position.z, at[i].turn - g.rotation.y) }; }), ...[0, 1].filter((i) => h.seen(IDS[i])).map((i) => ({ i, sees: 1, moves: false, z: at[i].z - h.o[1], x: at[i].x - h.o[0], r: rect(at[i], at[i].x, at[i].z, at[i].turn) }))];
  /** Lets time go. Gives how many pictures two cars were through each other in, where a car that drives does it. The half second in which one that has stopped fades is not counted. */
  const go = (ms, each = () => {}) => { let hits = 0; run(ms, 100, () => { const l = now(); each(l); for (const a2 of l) for (const b2 of l) if (a2.i < b2.i && a2.sees > 0.3 && b2.sees > 0.3 && over(a2.r, b2.r)) hits++; assert.ok(l.filter((c) => c.i === 0).length < 2 && l.filter((c) => c.i === 1).length < 2, 'a car is seen once'); }); return hits; };
  const still = (seen, text = '') => { assert.equal(h.copy().length, 0, text); assert.equal(frames.size, 0, `all is still ${text}`); assert.deepEqual(IDS.map((i) => h.seen(i)), seen, text); };
  return { ...h, port, now, go, still };
}

export { W, THREE, TYPES, load, DATA, kit, D, movable, looseCars, trackedCars, thing, surfaceKind, shapeOf, inSurface, frames, run, box, wall, ring, PLOT, on, body, GATE, CAR, plan, car, home, ON_DRIVE, STREET, one, touches, GARAGE, LANE, HOME, AWAY, TWO, IDS, pair };
