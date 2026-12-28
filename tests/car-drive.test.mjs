/* A car that leaves drives out over the driveway, and one that comes drives in: the way it finds, what it keeps clear of, and when it only is there or not. No browser. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const W = '../custom_components/windowlit/www/windowlit/', { THREE, TYPES, drawn } = await import('./lamp-home.mjs'), load = (f) => import(W + 'fn/' + f), DATA = new URL(W, import.meta.url);
const kit = await load('kit.js'), D = await load('car-drive.js'), { default: movable, looseCars, trackedCars } = await load('movable.js'), thing = await load('movable-thing.js'), { surfaceKind, shapeOf, inSurface } = await load('yard-surfaces.js');
globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const wait = () => new Promise((ok) => setTimeout(ok));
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
async function home(p, items, { roads = null, ready = null } = {}) {
  const d = ready || await drawn(p), r = d.room.find((q) => q.id === 'hall')?.box || [0, 0], o = p ? r.slice(0, 2) : [0, 0]; if (roads) d.surroundings.roads = roads.map((w) => ({ ...w, p: w.p.map(([x, z]) => [x + o[0], z + o[1]]) }));
  const layer = Object.fromEntries(Object.entries(items).map(([id, f]) => [id, { ...f, x: f.x + o[0], z: f.z + o[1] }])); await kit.templates(layer); const data = kit.layerOn(d, kit.normLayer(layer)).d, scene = new THREE.Scene(), states = {};
  const k = { _data: data, _fmStorage: kit.normLayer(layer), _scen: scene, _meshPerName: {}, _gates: [], _hass: { states }, _config: {}, _q: 'high', draws: 0, _stat: (e) => k._hass.states[e], _drawNow() { k.draws++; }, _withoutMotion: () => false };
  for (const q of data.object) if (q.n in layer) for (const part of q.d) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(part.p.map((v) => v / 100), 3)); g.setIndex([...part.i]); const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial()); m.name = q.n; if (part.r) m.userData.r = part.r; scene.add(m); (k._meshPerName[q.n] ||= []).push(m); }
  const M = Object.assign(Object.create(movable), { k });
  const say = async (more, { ago = 0, by = 0 } = {}) => { for (const [e, s] of Object.entries(more)) k._hass.states[e] = s === null ? undefined : { entity_id: e, state: s, attributes: {}, last_changed: new Date(1.79e12 + nr * 1000 - ago + by).toISOString(), last_updated: new Date(1.79e12 + nr * 1000 - ago + by).toISOString() }; M.update(); for (let i = 0; i < 8; i++) await wait(); thing.update(k); await wait(); };
  return { k, o, say, d: data, seen: (id = 'fm_car0001') => k._meshPerName[id].some((m) => m.visible), copy: () => scene.children.filter((q) => q.name === 'car_drive'), at: (id = 'fm_car0001') => D.standing(k._meshPerName[id], kit.normLayer(layer)[id]), way: (id = 'fm_car0001') => D.wayOut(k, D.standing(k._meshPerName[id], k._fmStorage[id]), id) };
}
const ON_DRIVE = car(11, 10), STREET = [{ nameLabel: 'Street', width: 6, p: [[-60, 21], [90, 21]] }], one = (f = ON_DRIVE) => ({ fm_car0001: f });
/** Does the outline of the car touch the box anywhere on its way? */
const touches = (w, at, [x0, z0, x1, z1]) => w.some(([x, z, t]) => { const c = Math.cos(t), s = Math.sin(t); for (let a = -at.long / 2; a <= at.long / 2 + 0.01; a += 0.1) for (const b of [-0.42, -0.2, 0, 0.2, 0.42]) { const X = x + a * c - b * at.wide * s, Z = z + a * s + b * at.wide * c; if (X > x0 && X < x1 && Z > z0 && Z < z1) return true; } return false; });

test('from the driveway to the street, over the driveway all the way, and no sharper than a car can turn', async () => {
  const h = await home(plan(), one(), { roads: STREET }), at = h.at(), w = h.way(); assert.ok(w, 'there is a way'); assert.ok(Math.abs(at.long - 4.63) < 0.1 && at.wide < 2.2, JSON.stringify(at));
  assert.deepEqual(w.way[0].slice(0, 2).map((v) => Math.round(v * 10)), [at.x, at.z].map((v) => Math.round(v * 10))); const [x, z] = w.way.at(-1); assert.ok(z - h.o[1] >= 18 && z - h.o[1] < 19, `it ends on the street: ${z - h.o[1]}`); assert.ok(Math.abs(x - at.x) < 1);
  for (let i = 1; i < w.way.length; i++) { const [a, b] = [w.way[i - 1], w.way[i]]; assert.ok(Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.41); assert.ok(Math.abs(b[2] - a[2]) <= 0.4 / 4.8 + 1e-9); }
});
test('a driveway with a bend is followed round it, and the lawn is not crossed', async () => {
  const h = await home(plan({ mark: [on('a', 'asphalt', 9, 6.1, 13, 13), on('b', 'asphalt', 9, 9, 22, 13)] }), one(car(11, 8.6)), { roads: [{ width: 6, p: [[26, -60], [26, 90]] }] }), w = h.way(); assert.ok(w);
  const S = h.d.object.filter((o) => surfaceKind(h.k, o.n) === 'driveway').map(shapeOf); assert.equal(S.length, 2); const beside = (s, x, z) => Math.hypot(Math.max(s.box[0] - x, 0, x - s.box[2]), Math.max(s.box[1] - z, 0, z - s.box[3])), off = w.way.filter(([x]) => x - h.o[0] < 21.9).map(([x, z]) => Math.min(...S.map((s) => beside(s, x, z)))); assert.ok(Math.max(...off) <= 0.7, `${Math.max(...off)} m beside`); assert.ok(w.way.at(-1)[0] - h.o[0] >= 23);
});
test('never through a wall, a hedge or a gate that is shut', async () => {
  const hedge = (a, b) => ({ id: 'h', sort: 'hedge', p: [a, b], h: 1.5 }), closed = await home(plan({ lines: [hedge([-8, 15], [22, 15])] }), one(), { roads: STREET }); assert.ok(closed.d.object.some((o) => /^hedge_/.test(o.n))); assert.equal(closed.way(), null, 'a hedge right across');
  const gap = await home(plan({ lines: [hedge([-8, 15], [9.3, 15]), { ...hedge([12.7, 15], [22, 15]), id: 'h2' }] }), one(), { roads: STREET }), w = gap.way(); assert.ok(w, 'a hedge with a gap'); assert.ok(!touches(w.way, gap.at(), [gap.o[0] - 8, gap.o[1] + 14.8, gap.o[0] + 9.3, gap.o[1] + 15.2]) && !touches(w.way, gap.at(), [gap.o[0] + 12.7, gap.o[1] + 14.8, gap.o[0] + 22, gap.o[1] + 15.2]));
  const inside = await home(plan(), one(car(11, 3, { y: 0 })), { roads: STREET }); assert.equal(inside.way(), null, 'nothing says that the gate is open');
  for (const [state, open] of [['closed', false], ['closing', false], ['unknown', false], ['unavailable', false], ['open', true]]) { inside.k._hass.states[GATE] = { state, attributes: {} }; assert.equal(!!inside.way(), open, state); }
  const p = { ent: GATE, goal: 1, k: 0.5 }; inside.k._gates = [p]; assert.equal(inside.way(), null, 'it is on its way up'); p.k = 1; const out = inside.way(); assert.equal(out.gates.length, 1);
  const [ox, oz] = inside.o; assert.ok(!touches(out.way, inside.at(), [ox + 7.9, oz + 5.9, ox + 9.6, oz + 6.1]) && !touches(out.way, inside.at(), [ox + 12.4, oz + 5.9, ox + 14.1, oz + 6.1]), 'beside the opening');
  const without = await home(plan({ ent: '' }), one(car(11, 3, { y: 0 })), { roads: STREET }); assert.equal(without.way(), null, 'a gate that is not connected is shut as it is drawn');
});
test('no driveway, or no street and no edge: no way', async () => {
  assert.equal((await home(plan({ mark: [] }), one(), { roads: STREET })).way(), null); assert.ok((await home(plan(), one())).way(), 'the driveway ends at the edge of the plot: there is a street there');
  const h = await home(plan(), one()); h.d.plotBoundary = null; assert.equal(h.way(), null);
});
test('two cars after one another: the one behind has no way while the other is at home', async () => {
  const other = 'device_tracker.two', h = await home(plan({ mark: [on('drive', 'asphalt', 9.6, 6.1, 12.4, 16)] }), { fm_car0001: car(11, 8.6), fm_car0002: car(11, 13.6, { entity: other }) }, { roads: STREET }); assert.equal(trackedCars(h.k).length, 2);
  await h.say({ [CAR]: 'home', [other]: 'home' }); assert.equal(h.way(), null); assert.ok(h.way('fm_car0002')); await h.say({ [other]: 'not_home' }); run(8000); assert.ok(!h.seen('fm_car0002') && h.seen()); assert.ok(h.way(), 'it is away');
});

/* Two cars at the same time (BIL-TVA). How often their outlines, a hand smaller than the cars, lie over each other while both can be seen. */
async function both(a, b, first, then, { width = 5.4, apart = 0 } = {}) {
  const p = plan({ mark: [on('drive', 'asphalt', 11 - width / 2, 6.1, 11 + width / 2, 16)] }), B = 'device_tracker.two', ids = ['fm_car0001', 'fm_car0002'], say = (h, l) => h.say(Object.fromEntries(l)); p.openings[1].width = 5;
  const h = await home(p, { [ids[0]]: a, [ids[1]]: { ...b, entity: B } }, { roads: STREET }); h.k._hass.states[GATE] = { state: 'open', attributes: {} }; h.k._gates = [{ ent: GATE, goal: 1, k: 1 }]; const at = ids.map((i) => h.at(i)); await say(h, [[CAR, first[0]], [B, first[1]]]);
  if (apart) { await say(h, [[CAR, then[0]]]); run(apart); await say(h, [[B, then[1]]]); } else await say(h, [[CAR, then[0]], [B, then[1]]]);
  const rect = (t, x, z, turn) => { const c = Math.cos(turn), s = Math.sin(turn), l = t.long / 2 - 0.15, w = t.wide * 0.45 - 0.15; return { c, s, p: [[l, w], [l, -w], [-l, w], [-l, -w]].map(([i, j]) => [x + i * c - j * s, z + i * s + j * c]) }; };
  const over = (p, q) => [[p.c, p.s], [-p.s, p.c], [q.c, q.s], [-q.s, q.c]].every(([x, z]) => { const [A, C] = [p, q].map((r) => r.p.map((v) => v[0] * x + v[1] * z)); return Math.max(...A) > Math.min(...C) && Math.max(...C) > Math.min(...A); });
  let hits = 0, most = 0; run(20000, 100, () => {
    const l = h.copy().map((g) => { const o = g.children[0].position, i = Math.hypot(at[0].x + o.x, at[0].z + o.z) < 0.01 ? 0 : 1; let sees = 1; g.traverse((m) => { if (m.isMesh) sees = Math.min(sees, [].concat(m.material)[0].opacity); }); return { i, sees, r: rect(at[i], g.position.x, g.position.z, at[i].turn - g.rotation.y) }; }); most = Math.max(most, l.length);
    for (const i of [0, 1]) if (h.seen(ids[i])) l.push({ i, sees: 1, r: rect(at[i], at[i].x, at[i].z, at[i].turn) }); if (l.length === 2 && l.every((c) => c.sees > 0.3) && over(l[0].r, l[1].r)) hits++;
  });
  assert.equal(h.copy().length, 0); assert.equal(frames.size, 0, 'all is still afterwards'); assert.deepEqual(ids.map((i) => h.seen(i)), then.map((s) => s === 'home'), 'each is where it should be'); return { hits, most };
}
const GARAGE = [car(9.7, 3, { y: 0 }), car(12.3, 3, { y: 0 })], LANE = [car(11, 3, { y: 0 }), car(11, 10.5)], [HOME, AWAY] = [['home', 'home'], ['not_home', 'not_home']];
test('two cars in a double garage leave and come at the same time, one after the other, and one out while the other comes in', async () => {
  for (const [first, then, apart] of [[HOME, AWAY, 0], [AWAY, HOME, 0], [HOME, AWAY, 1000], [AWAY, HOME, 1000], [['home', 'not_home'], ['not_home', 'home'], 0]]) assert.deepEqual(await both(...GARAGE, first, then, { apart }), { hits: 0, most: 2 }, `${first} to ${then}, ${apart} ms apart`);
});
test('two cars in the same lane, one in the garage and one on the driveway: the second waits until the way is clear, they never drive through each other', async () => {
  for (const width of [5.4, 2.8]) for (const [first, then, apart] of [[HOME, AWAY, 0], [AWAY, HOME, 0], [AWAY, HOME, 1000], [HOME, AWAY, 1000], [['home', 'not_home'], ['not_home', 'home'], 0], [['not_home', 'home'], ['home', 'not_home'], 0], [HOME, ['not_home', 'home'], 0]])
    for (const pair of [LANE, [...LANE].reverse()]) assert.equal((await both(...pair, first, then, { width, apart })).hits, 0, `${width} m, ${first} to ${then}, ${apart} ms apart`);
});
/* Two cars and what can go wrong meanwhile. Each home has a gate that opens before the first car leaves. */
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
test('a tracker goes silent in the middle: that car stands in its place at once, and the other one fades instead of driving through it', async () => {
  for (const s of ['unavailable', 'unknown', null]) for (const width of [5.4, 2.8]) for (const wait of [0, 1500]) {
    const text = `${s} after ${wait} ms, ${width} m`, h = await pair(...LANE, { width }); await h.say({ [CAR]: 'not_home', [TWO]: 'not_home' }); assert.equal(h.copy().length, 2); let hits = h.go(wait); await h.say({ [TWO]: s }); assert.ok(h.seen(IDS[1]), 'it stands where it was put'); const z = Math.max(...h.now().filter((c) => c.i === 0).map((c) => c.z)); let far = z;
    hits += h.go(20000, (l) => { for (const c of l) if (c.i === 0 && c.sees > 0.3) far = Math.max(far, c.z); }); assert.equal(hits, 0, text); if (width === 2.8) assert.ok(far - z < 0.5, `${text}: it stopped, ${far - z}`); h.still([false, true], text);
    await h.say({ [TWO]: 'not_home' }); assert.equal(h.copy().length, 0, 'after no answer it is only there or not'); h.still([false, false], text); await h.say({ [CAR]: 'home', [TWO]: 'home' }); assert.equal(h.copy().length, 2, 'then they drive again'); assert.equal(h.go(20000), 0); h.still([true, true], text);
  }
  const h = await pair(...GARAGE); await h.say({ [CAR]: 'not_home', [TWO]: 'not_home' }); h.go(500); await h.say({ [TWO]: 'unavailable' }); let far = 0; h.go(20000, (l) => { for (const c of l) if (c.i === 0) far = Math.max(far, c.z); }); assert.ok(far > 16, 'beside each other it is not in the way'); h.still([false, true]);
  const back = await pair(...LANE, { width: 2.8, first: AWAY }); await back.say({ [CAR]: 'home', [TWO]: 'home' }); back.go(300); await back.say({ [TWO]: 'unavailable' }); assert.equal(back.go(20000), 0, 'one that comes home fades in where it stands'); back.still([true, true]);
});
/* Two hedges leave room for one car at a time. */
const narrow = () => { const hedge = (id, a, b) => ({ id, sort: 'hedge', p: [a, b], h: 1.5 }), p = plan({ mark: [on('drive', 'asphalt', 8.3, 6.1, 13.7, 16)], lines: [hedge('h', [-8, 14.5], [9.3, 14.5]), hedge('h2', [12.7, 14.5], [22, 14.5])] }); p.openings[1].width = 5; return p; };
test('out of a double garage through a gap for one car: both drive all the way, one waits for the other, whichever way they go', async () => {
  for (const [first, then] of [[HOME, AWAY], [AWAY, HOME], [['home', 'not_home'], ['not_home', 'home']], [['not_home', 'home'], ['home', 'not_home']]]) for (const apart of [0, 400]) {
    const h = await pair(...GARAGE, { p: narrow(), first }), far = [0, 0], starts = [0, 0], from = []; let t = 0; const each = (l) => { t += 100; for (const c of l) if (c.moves) { far[c.i] = Math.max(far[c.i], c.z); from[c.i] ??= c.z; if (!starts[c.i] && Math.abs(c.z - from[c.i]) > 0.05) starts[c.i] = t; } };
    await h.say({ [CAR]: then[0] }); let hits = h.go(apart, each); await h.say({ [TWO]: then[1] }); hits += h.go(20000, each); assert.equal(hits, 0); assert.ok(far.every((z) => z > 15), `${first} to ${then}: ${far}`); assert.ok(starts[1] - starts[0] > 900, `the second waited: ${starts}`); h.still(then.map((s) => s === 'home'));
  }
});
test('one gate for both that shuts after the first car: the one that waits fades where it stands, and is never left waiting', async () => {
  const h = await pair(...GARAGE, { p: narrow() }); await h.say({ [CAR]: 'not_home', [TWO]: 'not_home' }); h.go(1000); const z = h.now().find((c) => c.i === 1).z, l = []; h.port[0].goal = 0; assert.equal(h.go(2000, (q) => { const c = q.find((x) => x.i === 1); if (c) l.push([c.z, c.sees]); }), 0);
  assert.ok(l.length > 5 && l.length < 12 && l.every(([x]) => Math.abs(x - z) < 0.01), `it stays: ${JSON.stringify(l)}`); assert.ok(l.every(([, o], i) => !i || o <= l[i - 1][1]) && l.at(-1)[1] < 0.3, 'and fades'); h.still([false, false]);
  const back = await pair(...GARAGE, { p: narrow(), first: AWAY }); await back.say({ [CAR]: 'home', [TWO]: 'home' }); back.go(1000); assert.ok(back.now().find((c) => c.i === 1).z > 16, 'it waits in the street'); back.port[0].goal = 0; back.go(300); const c = back.now().find((x) => x.i === 1); assert.ok(Math.abs(c.z - 3) < 0.2 && c.sees < 0.9, 'it fades in where it is to stand'); back.go(2000); back.still([true, true]);
});
/* A garage with a gate for each car. */
const doubleGate = () => { const p = plan({ mark: [on('drive', 'asphalt', 8.3, 6.1, 13.7, 16)] }), [front, port] = p.openings; p.openings = [front, { ...port, id: 'port', pos: 1.6, width: 2.6 }, { ...port, id: 'port2', pos: 4.4, width: 2.6, ent: 'cover.gate2' }]; return p; };
test('a gate each: both drive when both are open, and a gate that is shut holds only its own car', async () => {
  const cars = [car(12.4, 3, { y: 0 }), car(9.6, 3, { y: 0 })], G2 = 'cover.gate2', far = async (open, first, then) => { const h = await pair(...cars, { p: doubleGate(), gates: [GATE, G2], first }), f = [0, 0]; assert.equal(Object.keys(h.d.entityList.garageDoor).length, 2); h.port.forEach((g, i) => { g.goal = g.k = +open[i]; }); await h.say({ [CAR]: then[0], [TWO]: then[1] }); assert.equal(h.copy().length, 2); assert.equal(h.go(20000, (l) => { for (const c of l) f[c.i] = Math.max(f[c.i], c.z); }), 0); h.still(then.map((s) => s === 'home')); return f.map((z) => z > 14); };
  assert.deepEqual(await far([true, true], HOME, AWAY), [true, true]); assert.deepEqual(await far([true, true], AWAY, HOME), [true, true]);
  for (const [f, t] of [[HOME, AWAY], [AWAY, HOME]]) { assert.deepEqual(await far([true, false], f, t), [true, false]); assert.deepEqual(await far([false, true], f, t), [false, true]); assert.deepEqual(await far([false, false], f, t), [false, false]); }
});
test('guests, a babysitter, a child and a restart, before and in the middle: nobody is told more than where the cars are, and nothing is left on its way', async () => {
  const modes = [['input_boolean.guest_mode', 'on'], ['input_boolean.babysitter', 'on'], ['limited', 'on']];
  for (const set of [GARAGE, LANE]) for (const [first, then] of [[HOME, AWAY], [AWAY, HOME]]) for (const [mode] of modes) for (const middle of [false, true]) {
    const h = await pair(...set, { first }), turn = async () => { if (mode === 'limited') { h.k._fn = { limited: () => true }; await h.say({ 'light.x': 'on' }); } else await h.say({ [mode]: 'on' }); }, text = `${mode} ${then} ${middle ? 'in the middle' : 'before'}`;
    if (!middle) await turn(); await h.say({ [CAR]: then[0], [TWO]: then[1] }); assert.equal(h.copy().length, middle ? 2 : 0, text); if (middle) { h.go(600); await turn(); } h.still(then.map((s) => s === 'home'), text);
  }
  for (const [first, then] of [[HOME, AWAY], [AWAY, HOME]]) {   // Home Assistant starts again while they drive: everything is gone, then unavailable, then as it was
    const h = await pair(...LANE, { first }); await h.say({ [CAR]: then[0], [TWO]: then[1] }); assert.equal(h.go(800), 0); const all = h.k._hass.states; h.k._hass = { states: {} }; await h.say({}); h.still([true, true], 'nothing answers'); h.k._hass = { states: { ...all } }; await h.say({ [CAR]: 'unavailable', [TWO]: 'unavailable' }); h.still([true, true]);
    await h.say({ [CAR]: then[0], [TWO]: then[1] }); h.still(then.map((s) => s === 'home'), 'only there or not'); await h.say({ [CAR]: first[0], [TWO]: first[1] }); assert.equal(h.copy().length, 2, 'afterwards they drive as before'); assert.equal(h.go(20000), 0); h.still(first.map((s) => s === 'home'));
  }
});
test('the car of a ready-made house stands in the way as any other car, and gives way as one', async () => {
  const h = await home(plan({ mark: [on('drive', 'asphalt', 9.6, 6.1, 12.4, 16)] }), { fm_car0001: car(11, 13.6, { entity: TWO }), fm_car0002: car(11, 8.6) }, { roads: STREET }), k = h.k, g = new THREE.Group(); for (const m of k._meshPerName.fm_car0001) { m.name = 'bil_kaross'; g.add(m); } k._scen.add(g); delete k._fmStorage.fm_car0001; delete k._meshPerName.fm_car0001; k._data.object.find((o) => o.n === 'fm_car0001').n = 'bil_kaross';
  k._data.entityList = { ...k._data.entityList, car_place: TWO }; Object.assign(k, { _carU: g, _carG: new THREE.Group() }); const other = () => h.way('fm_car0002');
  g.visible = true; assert.equal(other(), null, 'it stands there'); g.visible = false; assert.ok(other(), 'it is away'); const say = async (house, mine) => { g.visible = house === 'home' ; await h.say({ [TWO]: house, [CAR]: mine }); };
  await say('home', 'home'); await say('not_home', 'not_home'); assert.equal(h.copy().length, 2); run(20000); assert.equal(h.copy().length, 0); assert.equal(frames.size, 0); assert.ok(!h.seen('fm_car0002'));
});
test('it leaves and comes while somebody looks: a copy drives, then the car is where it should be and nothing more is drawn', async () => {
  const h = await home(plan(), one(), { roads: STREET }); await h.say({ [CAR]: 'home' }); assert.equal(h.copy().length, 0, 'the first answer moves nothing'); assert.ok(h.seen());
  await h.say({ [CAR]: 'not_home' }); assert.equal(h.copy().length, 1); assert.ok(!h.seen()); const z = []; run(9000, 100, () => { const c = h.copy()[0]; if (c) z.push(c.position.z); }); assert.ok(z.at(-1) - z[0] > 7 && z.every((v, i) => !i || v >= z[i - 1] - 0.01), 'outwards all the way');
  assert.equal(h.copy().length, 0); assert.equal(frames.size, 0); const n = h.k.draws; run(2000); assert.equal(h.k.draws, n, 'nothing is drawn when no car moves');
  await h.say({ [CAR]: 'home' }); assert.equal(h.copy().length, 1); assert.ok(!h.seen(), 'not where it stands before it is there'); run(9000); assert.equal(h.copy().length, 0); assert.ok(h.seen()); assert.equal(frames.size, 0);
  await h.say({ [CAR]: 'work' }); run(9000); await h.say({ [CAR]: 'not_home' }); assert.equal(h.copy().length, 0, 'from one place to another it is away all the time');
});
test('it turns round in the middle: the last answer counts', async () => {
  const h = await home(plan(), one(), { roads: STREET }); await h.say({ [CAR]: 'home' }); await h.say({ [CAR]: 'not_home' }); run(500); await h.say({ [CAR]: 'home' }); assert.equal(h.copy().length, 1); run(500); await h.say({ [CAR]: 'not_home' }); assert.equal(h.copy().length, 1); run(9000); assert.ok(!h.seen()); assert.equal(h.copy().length, 0);
  await h.say({ [CAR]: 'home' }); run(300); await h.say({ [CAR]: 'unavailable' }); assert.equal(h.copy().length, 0); assert.ok(h.seen(), 'as without a connection');
});
test('never at the start, after no answer, or for what happened long ago', async () => {
  for (const s of ['unknown', 'unavailable', null]) { const h = await home(plan(), one(), { roads: STREET }); await h.say({ [CAR]: 'home' }); await h.say({ [CAR]: s }); assert.ok(h.seen(), String(s)); await h.say({ [CAR]: 'not_home' }); assert.equal(h.copy().length, 0, String(s)); assert.ok(!h.seen()); await h.say({ [CAR]: s }); await h.say({ [CAR]: 'home' }); assert.equal(h.copy().length, 0); assert.ok(h.seen()); }
  const h = await home(plan(), one(), { roads: STREET }); await h.say({ [CAR]: 'home', 'light.a': 'on' }); await h.say({ [CAR]: 'not_home', 'light.a': 'off' }, { ago: 0 }); run(9000);
  h.k._hass.states['light.a'].last_updated = new Date(1.79e12 + 9e9).toISOString(); await h.say({ [CAR]: 'home' }); assert.equal(h.copy().length, 0, 'the screen has slept'); assert.ok(h.seen());
});
test('reduced motion, Low, a limited screen, another time and a screen that is not seen: there or not, at once', async () => {
  for (const more of [{ _withoutMotion: () => true }, { _q: 'low' }, { _fn: { limited: () => true } }, { _timeFilter: (x) => x }, { _control: { timeTravel: () => true } }, { _visible: false }, { _hassLive: { states: { 'input_boolean.guest_mode': { state: 'on', attributes: {} } } } }]) {
    const h = await home(plan(), one(), { roads: STREET }); await h.say({ [CAR]: 'home' }); Object.assign(h.k, more); await h.say({ [CAR]: 'not_home' }); assert.equal(h.copy().length, 0, JSON.stringify(Object.keys(more))); assert.ok(!h.seen());
    for (const key of Object.keys(more)) delete h.k[key]; h.k._q = 'high'; h.k._withoutMotion = () => false; await h.say({ 'light.b': 'on' }); assert.equal(h.copy().length, 0, 'and nothing is told afterwards');
  }
});
test('the gate shuts in front of the car: it is away at once. Behind it, it drives on', async () => {
  const h = await home(plan(), one(car(11, 3, { y: 0 })), { roads: STREET }), p = { ent: GATE, goal: 1, k: 1 }; h.k._gates = [p]; await h.say({ [CAR]: 'home', [GATE]: 'open' }); await h.say({ [CAR]: 'not_home' }); assert.equal(h.copy().length, 1); run(600); p.goal = 0; run(100); assert.equal(h.copy().length, 0); assert.ok(!h.seen());
  p.goal = 1; await h.say({ [CAR]: 'home' }); run(9000); await h.say({ [CAR]: 'not_home' }); const c = h.copy()[0]; run(9000, 50, () => { if (h.copy()[0] && c.position.z - h.o[1] > 10) p.goal = 0; }); assert.equal(h.copy().length, 0); assert.ok(c.position.z - h.o[1] > 15, `${c.position.z - h.o[1]}`);
});
test('without a way it only fades where it stands', async () => {
  const h = await home(plan({ mark: [] }), one()); await h.say({ [CAR]: 'home' }); await h.say({ [CAR]: 'not_home' }); const c = h.copy()[0], z = c.position.z, m = c.children[0].children[0].material; run(500); assert.equal(c.position.z, z); assert.ok(m.opacity > 0.1 && m.opacity < 0.9 && m.transparent); run(600); assert.equal(h.copy().length, 0);
});
test('the car of a ready-made house, that the card itself shows and hides', async () => {
  const h = await home(plan(), one({ ...ON_DRIVE, entity: 'device_tracker.x' }), { roads: STREET }), k = h.k, g = new THREE.Group(); for (const m of k._meshPerName.fm_car0001) g.add(m); k._scen.add(g); delete k._fmStorage.fm_car0001; h.d.object = h.d.object.filter((o) => o.n !== 'fm_car0001'); k._data.entityList = { ...k._data.entityList, car_place: CAR }; Object.assign(k, { _carU: g, _carG: new THREE.Group() });
  const say = async (s) => { g.visible = s === 'home'; await h.say({ [CAR]: s }); }, parts = () => g.children.every((m) => m.visible); await say('home'); await say('not_home'); assert.equal(h.copy().length, 1); run(9000); assert.equal(h.copy().length, 0); assert.ok(parts());
  await say('home'); assert.equal(h.copy().length, 1); assert.ok(!parts()); run(9000); assert.ok(parts() && g.visible); assert.equal(h.copy().length, 0);
});
test('both example homes with a car: out of the garage when the gate is open, to the street, clear of the hedge', async () => {
  const { demoSource } = await import(W + 'datasource/demo.js'), { buildHouseEverything, readPlan } = await load('planbuild.js');
  for (const planName of ['show-home', 'villa-1-storey']) {
    const s = await demoSource({ plan: JSON.parse(fs.readFileSync(new URL('demo_homes/' + planName + '.json', DATA), 'utf8')), planName, language: 'en', permanent: false, guest: true }), c = s.hass.config || {};
    const d = await buildHouseEverything(await readPlan(await s.readOut('sg_planritning')), { lat: c.latitude, lon: c.longitude, neighbourhood: await s.readOut('sg_grannskap') }); assert.ok(d.surroundings.roads.length, planName);
    const [id, f] = Object.entries(await s.readOut('sg_foremal')).find(([, x]) => /car/i.test(x.type)), h = await home(null, { [id]: f }, { ready: d }), gate = Object.keys(d.entityList.garageDoor)[0]; assert.ok(gate); assert.equal(h.way(id), null, 'it stands in the garage, and the gate is shut'); h.k._hass.states[gate] = { state: 'open', attributes: {} }; const t0 = process.hrtime.bigint(), w = h.way(id), ms = Number(process.hrtime.bigint() - t0) / 1e6;
    assert.ok(w, planName); assert.ok(ms < 1500, `${planName}: ${ms} ms`); const at = h.at(id), hedge = d.object.filter((o) => /^hedge_/.test(o.n)).map(shapeOf); assert.ok(hedge.length);
    for (const [x, z, t] of w.way) for (const a of [-at.long / 2, 0, at.long / 2]) for (const q of hedge) assert.ok(!inSurface(q, x + a * Math.cos(t), z + a * Math.sin(t)), `${planName}: in the hedge`);
    assert.equal(w.gates.length, 1); await h.say({ [f.entity]: 'home' }); await h.say({ [f.entity]: 'not_home' }); assert.equal(h.copy().length, 1); run(9000); assert.ok(!h.seen(id)); assert.equal(h.copy().length, 0);
  }
});

/* ---- a car with two places: in the garage, or on the driveway outside it ---- */
const PLACE = 'input_select.car', twoCar = (ent = PLACE, when = 'is:Garage', more = {}) => ({ ...car(11, 11, more), second: { x: 11, z: 3, y: 0, aimDir: 90, ent, when } });
/** The home moves both places from the metres of the plan to those of the model. */
async function twoHome(f, p = plan(), o = { roads: STREET }) {
  const from = (await home(p, one(), o)).o, h = await home(p, one({ ...f, second: { ...f.second, x: f.second.x + from[0], z: f.second.z + from[1] } }), o);
  return { ...h, z: () => h.at().z - h.o[1], copyZ: () => h.copy()[0] && h.copy()[0].position.z - h.o[1], opens: (goal = 1) => { h.k._gates = [{ ent: GATE, goal, k: goal }]; } };
}
const close = (a, b, text = '') => assert.ok(Math.abs(a - b) < 0.2, `${text} ${a} is not ${b}`);
test('a car with two places leaves the garage: it drives from there, through the gate, to the street, and comes back to where it stands then', async () => {
  const h = await twoHome(twoCar()); h.opens(); await h.say({ [CAR]: 'home', [PLACE]: 'Garage', [GATE]: 'open' }); close(h.z(), 3, 'in the garage'); assert.equal(h.copy().length, 0); assert.ok(h.seen());
  const w = h.way(); assert.equal(w.gates.length, 1); const [ox, oz] = h.o; assert.ok(!touches(w.way, h.at(), [ox + 7.9, oz + 5.9, ox + 9.6, oz + 6.1]) && !touches(w.way, h.at(), [ox + 12.4, oz + 5.9, ox + 14.1, oz + 6.1]), 'beside the opening');
  await h.say({ [CAR]: 'not_home' }); assert.equal(h.copy().length, 1); assert.ok(!h.seen()); close(h.copyZ(), 3, 'from the garage'); const z = []; run(9000, 100, () => { if (h.copy()[0]) z.push(h.copyZ()); }); assert.ok(z.at(-1) > 16 && z.every((v, i) => !i || v >= z[i - 1] - 0.01), `outwards all the way, to ${z.at(-1)}`); assert.equal(h.copy().length, 0); assert.equal(frames.size, 0);
  await h.say({ [PLACE]: 'Driveway' }); assert.ok(!h.seen(), 'it is put in its other place while it is away'); assert.equal(h.copy().length, 0); await h.say({ [CAR]: 'home' }); assert.equal(h.copy().length, 1); assert.ok(!h.seen()); const back = []; run(9000, 100, () => { if (h.copy()[0]) back.push(h.copyZ()); }); close(back.at(-1), 11, 'to the driveway'); assert.ok(h.seen()); close(h.z(), 11);
  await h.say({ [PLACE]: 'Garage' }); assert.equal(h.copy().length, 0, 'between its places it is only put there'); close(h.z(), 3); assert.ok(h.seen()); assert.equal(h.k._meshPerName.fm_car0001.length, h.k._data.object.find((q) => q.n === 'fm_car0001').d.length, 'one car');
});
test('the gate of the garage is shut: a car with two places only fades there, and from the driveway it drives', async () => {
  const h = await twoHome(twoCar()); h.opens(0); await h.say({ [CAR]: 'home', [PLACE]: 'Garage', [GATE]: 'closed' }); assert.equal(h.way(), null); await h.say({ [CAR]: 'not_home' }); const z = h.copyZ(); run(500); assert.equal(h.copyZ(), z); run(600); assert.equal(h.copy().length, 0); assert.ok(!h.seen());
  const out = await twoHome(twoCar()); out.opens(0); await out.say({ [CAR]: 'home', [PLACE]: 'Driveway', [GATE]: 'closed' }); await out.say({ [CAR]: 'not_home' }); const l = []; run(9000, 100, () => { if (out.copy()[0]) l.push(out.copyZ()); }); close(l[0], 11); assert.ok(l.at(-1) > 16);
});
test('both answers at once: it drives from where it stood, and in to where it stands now', async () => {
  const h = await twoHome(twoCar()); h.opens(); await h.say({ [CAR]: 'home', [PLACE]: 'Garage', [GATE]: 'open' }); await h.say({ [CAR]: 'not_home', [PLACE]: 'Away' }); assert.equal(h.copy().length, 1); close(h.copyZ(), 3, 'from the garage'); assert.ok(!h.seen()); run(9000); assert.equal(h.copy().length, 0); assert.ok(!h.seen());
  await h.say({ [CAR]: 'home', [PLACE]: 'Garage' }); assert.equal(h.copy().length, 1); assert.ok(!h.seen()); const z = []; run(9000, 100, () => { if (h.copy()[0]) z.push(h.copyZ()); }); assert.ok(z[0] > 12, `from the street: ${z[0]}`); close(z.at(-1), 3, 'into the garage'); assert.ok(h.seen()); close(h.z(), 3);
});
test('the tracker itself says the place', async () => {
  const home2 = await twoHome(twoCar(CAR, 'home')); home2.opens(); await home2.say({ [CAR]: 'home', [GATE]: 'open' }); close(home2.z(), 3, 'home is the garage'); await home2.say({ [CAR]: 'not_home' }); assert.equal(home2.copy().length, 1); close(home2.copyZ(), 3); run(9000); assert.ok(!home2.seen()); await home2.say({ [CAR]: 'home' }); run(100); assert.ok(home2.copyZ() > 12); run(9000); assert.ok(home2.seen()); close(home2.z(), 3);
  const lent = await twoHome(twoCar(CAR, 'away')); await lent.say({ [CAR]: 'home' }); close(lent.z(), 11); await lent.say({ [CAR]: 'not_home' }); assert.equal(lent.copy().length, 0, 'away is a place in the picture too: it has not left it'); assert.ok(lent.seen()); close(lent.z(), 3);
});
test('its place is known while it comes: it is there at once, and only once', async () => {
  const h = await twoHome(twoCar()); h.opens(); await h.say({ [CAR]: 'not_home', [PLACE]: 'Away', [GATE]: 'open' }); await h.say({ [CAR]: 'home' }); assert.equal(h.copy().length, 1); run(600); assert.equal(h.copy().length, 1); await h.say({ [PLACE]: 'Garage' }); run(100); assert.equal(h.copy().length, 0); assert.ok(h.seen()); close(h.z(), 3); assert.equal(frames.size, 0);
  await h.say({ [CAR]: 'not_home' }); run(600); await h.say({ [PLACE]: 'Away' }); assert.equal(h.copy().length, 1, 'on its way out it drives on'); run(9000); assert.equal(h.copy().length, 0); assert.ok(!h.seen());
});
test('a car with two places and no tracker is moved and never drives', async () => {
  const f = twoCar(); delete f.entity; const h = await twoHome(f); await h.say({ [PLACE]: 'Garage' }); close(h.z(), 3); await h.say({ [PLACE]: 'Driveway' }); close(h.z(), 11); assert.equal(h.copy().length, 0); assert.ok(h.seen()); assert.equal(trackedCars(h.k).length, 0); assert.equal(looseCars(h.k).length, 1);
});
// Transition table: every ordered pair of the nine two-tracker readings,
// for each gate reading and layout. Follow each edge once, including no change.
const readings = ['home', 'not_home', 'unavailable'];
const pairs = readings.flatMap(a => readings.map(b => [a,b]));
function transitions() {
  const edges = pairs.map(() => pairs.map((_, i) => i)), stack = [0], path = [];
  while (stack.length) {
    const next = edges[stack.at(-1)].pop();
    if (next === undefined) path.push(pairs[stack.pop()]);
    else stack.push(next);
  }
  return path.reverse();
}

test('two trackers, the gate and Check agree throughout the transition table', async () => {
  const { default: check } = await load('home.js');
  const path = transitions();
  assert.equal(new Set(path.slice(1).map((p,i) => [...path[i], ...p].join())).size, 81);
  for (const [layout, cars] of [['garage', GARAGE], ['drive', LANE]]) {
    for (const gate of ['open', 'closed', 'unavailable']) {
      const walls = [box(7.9,0,8.1,6), box(13.9,0,14.1,6), box(8,-.1,14,.1),
        box(8,5.9,8.5,6.1), box(13.5,5.9,14,6.1)];
      if (gate !== 'open') walls.push(box(8.5,5.9,13.5,6.1));
      const h = await pair(...cars.map((c,i) => ({...c,nameLabel:'Vehicle '+i})));
      // Simulate the last open frame remaining on screen after the sensor stops.
      h.k._hass.states[GATE].state = gate;
      if (gate === 'closed') h.port[0].goal = h.port[0].k = 0;
      for (const [index, next] of path.slice(1).entries()) {
        const label = [layout, gate, path[index], next].join(' / ');
        await h.say({[CAR]: next[0], [TWO]: next[1]});
        const hits = h.go(20000, list => {
          for (const c of list) {
            if (!c.moves || c.sees <= 0) continue;
            // Project the actual rotated outline and the wall onto both
            // sets of axes. A corner past the post may already be outside.
            const corners = c.r.p.map(([x,z]) => [x-h.o[0], z-h.o[1]]);
            const overlaps = wall => [[1,0],[0,1],[c.r.c,c.r.s],[-c.r.s,c.r.c]].every(([u,v]) => {
              const project = p => p.map(([x,z]) => u*x + v*z);
              const a = project(corners), b = project(wall);
              return Math.min(...a) < Math.max(...b) && Math.max(...a) > Math.min(...b);
            });
            assert.ok(!walls.some(overlaps), 'wall or gate '+label+' '+JSON.stringify(corners));
          }
        });
        assert.equal(hits,0,'car overlap '+label);
        // Existing convention: on loss of contact the drawn vehicle stays
        // parked and Check reports silence, never a confirmed arrival.
        h.still(next.map(s => s !== 'not_home'),label);
        const info = check.drawnCars.call({k:h.k}, h.k._hass);
        assert.deepEqual(info.map(c => [c.e,c.name,c.state]), next.map((s,i) => [[CAR,TWO][i],'Vehicle '+i,s]),label);
      }
    }
  }
});

test('loss of gate feedback stops a departure even with a stale open model',async()=>{
  const h=await pair(...GARAGE);
  await h.say({[CAR]:'not_home',[TWO]:'not_home'});
  assert.equal(h.copy().length,2);
  h.k._hass.states[GATE].state='unavailable';
  h.go(100);
  h.still([false,false]);
});
