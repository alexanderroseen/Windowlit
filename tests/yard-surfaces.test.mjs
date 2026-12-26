/* What the surfaces of a drawn plot are for: the driveway, the paths and the patios, by their shape, and what the snow, the cameras, the pause picture, the
   flagpole and the lamps in a deck make of it. No browser. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const W = '../custom_components/windowlit/www/windowlit/', { THREE, drawn } = await import('./lamp-home.mjs'), load = (f) => import(W + 'fn/' + f), DATA = new URL(W, import.meta.url);
const { anyCleared, clearedOnes, deckEdge, drivewayMiddle, isCleared, occupied, surfaceKind, waysOf } = await load('yard-surfaces.js'), { roomAt } = await load('room-at.js'), { buildHouseEverything } = await load('planbuild.js');
const { calculate } = await load('camera-coverage.js'), { autoView } = await load('idle-board.js'), { place } = await load('idle-flag.js'), weather = await load('weather.js'), { layer } = await load('weather-layer.js');
globalThis.localStorage ??= { getItem: () => null, setItem() {} };

function card(d, more = {}) {
  const box = new Map(); for (const o of d.object) { const b = new THREE.Box3(), v = new THREE.Vector3(); for (const { p } of o.d || []) for (let i = 0; i < p.length; i += 3) b.expandByPoint(v.set(p[i] / 100, p[i + 1] / 100, p[i + 2] / 100)); box.set(o.n, b); }
  const k = { _data: d, _room: d.room, _roomGroup: {}, _config: {}, _hass: { states: {} }, _entMesh: new Map(), _scen: new THREE.Scene(), _isLgh: () => d.type === 'apartment', _objBox: () => box, _entPoint: () => null, _entRoom: () => null, _entRegion: () => null,
    _roomAt: (x, z, y) => roomAt(d.room, x, z, { y }), _iRoom: (x, z, y) => !!roomAt(d.room, x, z, { y }), _cam: new THREE.PerspectiveCamera(45, 1.6), _controls: { target: new THREE.Vector3() }, ...more };
  k._cam.position.set(5, 20, 30); return k;
}
const marks = (k) => k._data.object.map((o) => o.n).filter((n) => /^mark_/.test(n)), kinds = (k) => Object.fromEntries(marks(k).map((n) => [n.replace(/^mark_[a-z]+_/, ''), surfaceKind(k, n)])), cleared = (k) => marks(k).filter((n) => isCleared(k, n)).map((n) => n.replace(/^mark_[a-z]+_/, ''));
const roads = async (k) => (await calculate(k, new Set(), async () => true)).goal.filter((g) => g.keyName.startsWith('vag:'));

// The house is 8 x 6 m with the garage east of it, 6 x 6 m. z = 0 is the north side, the gate and the front door face south, z = 6. The plot ends at z = 16.
const box = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], wall = (id, a, b, body) => ({ id, a, b, t: 0.2, storey: 0, ...(body ? { body } : {}) }), ring = (p, s) => p.map((a, i) => wall(s + i, a, p[(i + 1) % p.length]));
const door = (id, w, pos, more = {}) => ({ id, wall: w, type: 'door', pos, width: 0.9, height: 2.1, sill: 0, ...more }), room = (id, nameLabel, p, more = {}) => ({ id, nameLabel, p, storey: 0, ...more }), on = (id, sort, ...b) => ({ id, sort, p: b.length === 1 ? b[0] : box(...b) });
const PLOT = box(-8, -8, 22, 16), LAWN = on('lawn', 'grass', PLOT), body = (id, more = {}) => ({ id, storeys: 1, ceilHeight: 2.4, roof: { form: 'flat' }, ...more });
const plan = ({ garage = true, gate = garage, open = false, name = 'Garage', doors = [door('front', 'v2', 4)], mark = [], ...more } = {}) => ({ v: 1, use: true, ceilHeight: 2.4, building: { type: 'villa' }, roof: 'flat', bodyList: [body('k1'), ...(garage ? [body('k2', open ? { type: 'carport', open } : { type: 'garage' })] : [])],
  wallList: [...ring(box(0, 0, 8, 6), 'v'), ...(garage ? [wall('g0', [8, 0], [14, 0], 'k2'), wall('g1', [14, 0], [14, 6], 'k2'), wall('g2', [14, 6], [8, 6], 'k2')] : [])], room: [room('hall', 'Hall', box(0, 0, 8, 6)), ...(garage ? [room('g', name, box(8, 0, 14, 6), { body: 'k2' })] : [])],
  openings: [...doors, ...(gate ? [{ id: 'port', wall: 'g2', type: 'garageDoor', pos: 3, width: 2.8, height: 2.1 }] : [])], plot: { p: PLOT }, mark, ...more });
const home = async (o, more) => card(await drawn(plan(o)), more), street = (k, z, more = {}) => { k._data.surroundings.roads = [{ nameLabel: 'Street', width: 6, p: [[-60, shift(k)(0, z)[1]], [90, shift(k)(0, z)[1]]], ...more }]; return k; };
/** From the plan's metres to the model's. */
const shift = (k) => { const r = k._data.room.find((q) => q.id === 'hall').box; return (x, z) => [x + r[0], z + r[1]]; };

// ---------- the driveway ----------
test('a driveway in two parts, the second one of another kind: one driveway, with or without a street', async () => {
  const mark = [LAWN, on('a', 'tiles', 9, 6.1, 13, 10), on('b', 'asphalt', 9, 10.1, 13, 16)];
  for (const k of [await home({ mark }), street(await home({ mark }), 23)]) {
    assert.deepEqual(kinds(k), { lawn: null, a: 'driveway', b: 'driveway' }); assert.deepEqual(cleared(k), ['a', 'b']); assert.equal(waysOf(k, 'driveway').length, 1);
    const G = await roads(k); assert.deepEqual(G.map((g) => g.text), ['The driveway']); assert.ok(G[0].pkt.length > 30 && G[0].pkt.length < 50, String(G[0].pkt.length));
    const m = drivewayMiddle(k), [x, z] = shift(k)(11, 11); assert.ok(Math.abs(m.x - x) < 0.1 && Math.abs(m.z - z) < 0.2);
  }
  const k = await home({ mark: [on('a', 'asphalt', 9, 6.1, 13, 9), on('b', 'asphalt', 9, 9, 13, 12), on('c', 'asphalt', 9, 12, 13, 16), on('far', 'asphalt', 16, 9, 20, 12)] }); assert.deepEqual(kinds(k), { a: 'driveway', b: 'driveway', c: 'driveway', far: null }, 'three parts, and one that does not meet them');
});
test('two strips for the wheels are a driveway', async () => { const k = await home({ mark: [on('l', 'tiles', 10, 6.1, 10.6, 16), on('r', 'tiles', 11.6, 6.1, 12.2, 16)] }); assert.deepEqual(cleared(k), ['l', 'r']); });
test('a garage without a driveway: nothing is one, and the pause picture still turns to the gate', async () => {
  for (const mark of [[], [LAWN]]) { const k = await home({ mark }); assert.equal(drivewayMiddle(k), null); assert.equal(anyCleared(k), false); assert.deepEqual(await roads(k), []); assert.ok(Math.abs(autoView(k).a) > 0.3, 'turned from straight south'); }
  const lone = await home({ garage: false }); assert.ok(Math.abs(autoView(lone).a) < 0.01, 'without a garage it is straight from the front door');
});
test('without a garage a wide hard surface to the street is the driveway, not behind a hedge and not a narrow one', async () => {
  const mark = [on('p', 'gravel', 14, 8, 19, 16), on('n', 'gravel', -4, 8, -2.8, 16)], hedge = (x0, x1) => [{ id: 'h', sort: 'hedge', p: [[x0, 15.9], [x1, 15.9]], h: 1.2 }];
  assert.deepEqual(kinds(street(await home({ garage: false, mark }), 22)), { p: 'driveway', n: null }); assert.deepEqual(kinds(street(await home({ garage: false, mark }), 40)), { p: null, n: null }, 'the street is far away');
  assert.deepEqual(kinds(street(await home({ garage: false, mark, lines: hedge(-8, 22) }), 22)), { p: null, n: null }); assert.deepEqual(kinds(street(await home({ garage: false, mark, lines: hedge(-8, 15) }), 22)), { p: 'driveway', n: null }, 'the hedge has a gap');
  assert.deepEqual(kinds(street(await home({ garage: false, mark }), 20, { width: 2 })), { p: null, n: null }, 'a cycle path is no street');
});
test('a carport: by its name, or by its posts together with a way out', async () => {
  const mark = [on('p', 'asphalt', 9, 6.1, 13, 16)], short = [on('p', 'asphalt', 9, 6.1, 13, 10)], O = { open: true, gate: false };
  assert.deepEqual(kinds(await home({ ...O, name: 'Carport', mark: short })), { p: 'driveway' }); assert.deepEqual(kinds(await home({ ...O, name: 'Roof', mark })), { p: 'driveway' });
  assert.deepEqual(kinds(await home({ ...O, name: 'Roof', mark: short })), { p: null }, 'it can be a patio with a roof');
});

// ---------- the paths ----------
test('a path across the lawn: hard and at the front door, the lawn stays a lawn', async () => {
  const k = await home({ mark: [LAWN, on('p', 'tiles', 3.4, 6.2, 4.6, 16), on('bed', 'flowerbed', 0, 6.2, 3, 7), on('s', 'sand', 5, 6.2, 7, 8), on('w', 'water', -6, 8, -4, 10), on('pool', 'pool', -6, 0, -2, 4)] });
  assert.equal(surfaceKind(k, 'mark_tiles_p'), 'path'); assert.deepEqual(cleared(k), ['p']); const [g, ...rest] = await roads(k); assert.equal(rest.length, 0); assert.equal(g.text, 'The path to the front door'); assert.ok(g.pkt.length >= 9);
  const inside = (p) => { const [x0, z0] = shift(k)(3.4, 6.2), [x1, z1] = shift(k)(4.6, 16); return p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1; }; assert.ok(g.pkt.every(inside), 'every point lies on the path');
});
test('a path the lawn cuts in two, one that turns, and one on the slant', async () => {
  const two = await home({ mark: [LAWN, on('a', 'tiles', 3.4, 6.2, 4.6, 10), on('b', 'tiles', 3.4, 10.4, 4.6, 16), on('c', 'tiles', 3.4, 18, 4.6, 19)] }); assert.deepEqual(cleared(two), ['a', 'b']); assert.equal(waysOf(two, 'path').length, 1); assert.equal((await roads(two)).length, 1);
  const turn = await home({ mark: [on('p', 'gravel', [[3.4, 6.2], [4.6, 6.2], [4.6, 9], [7.8, 9], [7.8, 10.2], [3.4, 10.2]])] }); assert.deepEqual(kinds(turn), { p: 'path' });
  const slant = await home({ mark: [on('p', 'gravel', [[3.4, 6.2], [4.6, 6.2], [10, 15], [8.8, 15]])] }); assert.deepEqual(kinds(slant), { p: 'path' }); const [g] = await roads(slant); assert.ok(g.pkt.length > 6);
});
test('a path from the front door to the driveway is a path, and the driveway stays one', async () => {
  const k = await home({ mark: [on('d', 'asphalt', 9, 6.1, 13, 16), on('p', 'tiles', 3.4, 6.2, 9, 7.4)] }); assert.deepEqual(kinds(k), { d: 'driveway', p: 'path' }); assert.deepEqual((await roads(k)).map((g) => g.text).sort(), ['The driveway', 'The path to the front door']);
});
test('a path to another door is told with its room, and one that reaches no door is left out', async () => {
  const k = await home({ doors: [door('front', 'v2', 4), door('back', 'v0', 6)], mark: [on('b', 'tiles', 5.4, -5, 6.6, -0.2), on('x', 'tiles', -6, 6, -5, 12)] }, { _entConn: { 'lock.x': 'dorr_front' } }); assert.deepEqual(kinds(k), { b: 'path', x: null });
  assert.deepEqual((await roads(k)).map((g) => g.text), ['The path to the door in Hall']);
});
test('over a deck to the door: the path ends at its stairs', async () => {
  const k = await home({ mark: [on('p', 'tiles', 3.4, 9.2, 4.6, 16)], deck: [{ id: 'd1', p: box(2, 6.1, 6, 8.5), h: 0.5, stairs: { edge: 2, pos: 1.4, width: 1.2 } }] }); assert.deepEqual(kinds(k), { p: 'path' }); assert.equal(surfaceKind(k, 'dack_d1'), 'patio');
});

// ---------- the patios ----------
test('a patio at the back door is no path and gets snow; at the front door a landing is cleared', async () => {
  const doors = [door('front', 'v2', 4), door('back', 'v0', 4)], conn = { _entConn: { 'lock.x': 'dorr_front' } };
  const k = await home({ doors, mark: [LAWN, on('u', 'tiles', 1, -5, 7, -0.2)] }, conn); assert.deepEqual(kinds(k), { lawn: null, u: 'patio' }); assert.deepEqual(cleared(k), []); assert.deepEqual(await roads(k), []);
  assert.deepEqual(kinds(await home({ doors, mark: [on('l', 'tiles', 2.5, 6.2, 5.5, 9)] }, conn)), { l: 'path' }); assert.deepEqual(kinds(await home({ doors, mark: [on('u', 'tiles', 0, 6.2, 8, 11)] }, conn)), { u: 'patio' });
  assert.deepEqual(kinds(await home({ doors, mark: [on('u', 'tiles', 0, 6.2, 8, 11), on('p', 'tiles', 3.4, 11, 4.6, 16)] }, conn)), { u: 'path', p: 'path' }, 'it is the way to the door');
});

// ---------- names and lists ----------
test('a name that says what the surface is comes before its shape', async () => {
  const k = await home({ mark: [on('driveway', 'gravel', 16, 8, 17, 9), on('uteplats', 'tiles', 9, 6.1, 13, 10), on('garden-path', 'tiles', -6, 6, -2, 12), on('infart-2', 'grass', 16, 11, 20, 14)] });
  assert.deepEqual(kinds(k), { driveway: 'driveway', uteplats: 'patio', 'garden-path': 'path', 'infart-2': 'driveway' }); assert.deepEqual(cleared(k), ['driveway', 'garden-path'], 'grass is never cleared, whatever it is called');
  const own = await home({ mark: [on('m1', 'tiles', 16, 8, 20, 12)] }), [x0, z0] = shift(own)(15, 7), [x1, z1] = shift(own)(21, 13); own._data.patios = [{ id: 'x', nameLabel: 'Uppfarten', box: [x0, z0, x1, z1] }]; assert.deepEqual(kinds(own), { m1: 'driveway' });
});
test('what is chosen for a surface comes before what its shape says, and is saved with the drawing', async () => {
  const mark = [{ ...on('d', 'asphalt', 9, 6.1, 13, 16), snow: 'stays' }, { ...on('x', 'tiles', -6, 6, -2, 12), snow: 'cleared' }, { ...on('g', 'grass', -6, -6, -2, -2), snow: 'cleared' }, on('p', 'tiles', 3.4, 6.2, 4.6, 16)];
  assert.deepEqual(cleared(await home({ mark })), ['x', 'g', 'p']); assert.deepEqual(cleared(await home({ mark: mark.map(({ snow, ...m }) => m) })), ['d', 'p'], 'without a choice as before');
  const { planForm, planToStorage } = await load('planbuild-format.js'), saved = planToStorage(plan({ mark })); assert.deepEqual(saved.ground.map((m) => m.snow), ['stays', 'cleared', 'cleared', undefined]); assert.deepEqual(planForm(saved).mark.map((m) => m.snow), ['stays', 'cleared', 'cleared', undefined]);
  const k = await home({ mark }); assert.deepEqual([...clearedOnes(k, marks(k))], marks(k).filter((n) => isCleared(k, n)), 'asked once for all, the same answer');
  const wrong = await home({ mark: [{ ...on('d', 'asphalt', 9, 6.1, 13, 16), snow: 'maybe' }] }); assert.deepEqual(cleared(wrong), ['d']);
});
test('the list of the home (snow_cleared) comes first, also an empty one', async () => {
  const k = await home({ mark: [on('d', 'asphalt', 9, 6.1, 13, 16), on('x', 'tiles', -6, 6, -5, 12)] }); assert.deepEqual(cleared(k), ['d']); k._data.snow_cleared = ['mark_tiles_x']; assert.deepEqual(cleared(k), ['x']); k._data.snow_cleared = []; assert.equal(anyCleared(k), false);
});
test('a ready-made model is read by its names, and its shape is never asked', () => {
  const o = (n) => ({ n, d: [{ m: 'x', p: [0, 0, 0, 900, 0, 0, 900, 0, 900], i: [0, 1, 2] }] }), k = { _data: { object: ['mark_uppfart', 'mark_uppfart_kantsten_0', 'mark_gang', 'mark_entre', 'mark_trappa', 'mark_stenkant', 'mark_tomt', 'mark_grusgang', 'ground_plot', 'dack_altan', 'mark_asphalt_m1'].map(o), room: [] } };
  assert.deepEqual(k._data.object.filter((q) => isCleared(k, q.n)).map((q) => q.n), ['mark_uppfart', 'mark_uppfart_kantsten_0', 'mark_gang', 'mark_entre', 'mark_trappa', 'mark_stenkant']); assert.equal(deckEdge(k, 4.5, 0), null); assert.equal(occupied(k)(4, 2, 1), false); assert.deepEqual(waysOf(k, 'driveway'), []);
});

// ---------- the button and the snow ----------
const el = (o = {}) => ({ style: {}, hidden: false, setAttribute() {}, querySelectorAll: () => [], querySelector: () => null, after() {}, append() {}, classList: { toggle() {} }, ...o });
function sky(k) { globalThis.document.createElement = () => el(); const b = el(), l = layer({ k, indoor: el(), rad: el(), tryOut: el({ querySelector: (q) => (q === '[data-vskott]' ? b : null) }) }, weather); Object.assign(k, { _meshPerName: {}, _snow: [], _drawNow() {}, _apply() {}, _seasonMonth: () => 1 }); return { l, b }; }
const example = (f) => { const v = JSON.parse(fs.readFileSync(new URL('demo_homes/' + f, DATA), 'utf8')), n = v.neighbourhood; return buildHouseEverything(v, n ? { lat: n.at[0], lon: n.at[1], neighbourhood: n } : {}); };
test('the button for cleared surfaces is there only when it does something', async () => {
  const seen = (d) => { const { l, b } = sky(card(d)); try { l.update({ states: {} }, 'weather.x', { state: 'sunny', attributes: {} }); } catch { /* the sky itself is not in this test */ } return !b.hidden && b.style.display !== 'none'; };
  for (const [f, want] of [['flat-2-rooms.json', false], ['flat-two-levels.json', false], ['studio-stairs.json', false], ['villa-1-storey.json', true]]) assert.equal(seen(await example(f)), want, f);
  assert.equal(seen(await drawn(plan({ mark: [LAWN] }))), false, 'a plot with only a lawn');
});
test('the example villa: its driveway, its path, and no drift on them behind a hedge', async () => {
  const d = await example('villa-1-storey.json'), k = card(d); assert.deepEqual(kinds(k), { m1: null, m2: null, m3: 'driveway', m4: 'path', m5: null }); assert.deepEqual(cleared(k), ['m3', 'm4']); assert.deepEqual((await roads(k)).map((g) => g.text).sort(), ['The driveway', 'The path to the front door']);
  const depth = (list) => {
    if (list) d.snow_cleared = list; const { l } = sky(k); for (const o of d.object) if (/^(mark_|ground_plot)/.test(o.n)) k._meshPerName[o.n] = o.d.map((q) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q.p.map((v) => v / 100), 3)); g.setIndex([...q.i]); return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); });
    k._scen = new THREE.Scene(); k._snow_on = true; k._fmStorage = { hedge: { type: 'beechHedge', m: [1200, 60, 180], x: 15, y: 0, z: 9.5, aimDir: 0 } }; l.drifts({ snowH: 9, b: 0 }, null);
    const p = l.drive.geometry.attributes.position; let road = 0, lawn = 0; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i) + 0.43; if (z < 5.5 || z > 13) continue; if (x > 13.3 && x < 16.7) road = Math.max(road, y); if (x > 19.5 && x < 21) lawn = Math.max(lawn, y); } return { road, lawn };
  };
  const now = depth(), all = depth([]); assert.ok(all.road > 0.1 && all.lawn > 0.1, JSON.stringify(all)); assert.ok(now.road < 0.06, JSON.stringify(now)); assert.ok(Math.abs(now.lawn - all.lawn) < 0.01, 'the lawn keeps its drift');
});

// ---------- the pause picture, the flagpole and the lamps in a deck ----------
test('the pause picture and the flagpole know the driveway: the pole stands on the other side, and on no surface', async () => {
  for (const [x0, x1, side] of [[15, 19, 1], [-7, -3, -1]]) {
    const k = await home({ garage: false, mark: [LAWN, on('driveway', 'asphalt', x0, 2, x1, 16), on('p', 'tiles', 3.4, 6.2, 4.6, 16)] }), v = autoView(k), at = shift(k), mid = at(4, 0)[0]; assert.equal(Math.sign(Math.sin(v.a)), side);
    const p = place(k, k._data.plotBoundary, 0, []); assert.ok(p); assert.equal(Math.sign(p[0] - mid), -side); assert.equal(occupied(k)(p[0], p[1], 0.49), false);
  }
  const wet = await home({ garage: false, mark: [on('pool', 'pool', 0, 7, 8, 9)] }), p = place(wet, wet._data.plotBoundary, 0, []), [x0, z0] = shift(wet)(0, 7), [x1, z1] = shift(wet)(8, 9); assert.ok(!(p[0] > x0 && p[0] < x1 && p[1] > z0 && p[1] < z1), 'not in the pool');
});
test('a lamp in the edge of a drawn deck looks out, also on the slant, and one between two decks does not', async () => {
  const k = await home({ mark: [], deck: [{ id: 'a', p: [[0, 6.1], [6, 6.1], [6, 9], [3, 12], [0, 12]], h: 0.4 }, { id: 'b', p: box(-3, 6.1, 0, 12), h: 0.4 }] }), at = shift(k), out = (x, z) => { const r = deckEdge(k, ...at(x, z)); return r && r.map((v) => Math.round(v * 100) / 100 + 0); };
  assert.deepEqual(out(6, 7.5), [1, 0]); assert.deepEqual(out(1.5, 12), [0, 1]); assert.deepEqual(out(4.5, 10.5), [0.71, 0.71]); assert.equal(out(2, 9), null); assert.equal(out(0, 9), null); assert.deepEqual(out(-3, 9), [-1, 0]);
});
