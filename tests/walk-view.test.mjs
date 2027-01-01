import test from 'node:test';
import assert from 'node:assert/strict';

// Walk around: the first look goes into the room, signs are not larger than what one can read, and the light from a window is seen from outside only.
globalThis.self = globalThis;
const base = '../custom_components/windowlit/www/windowlit/';
const V = await import(base + 'fn/walk.js'), { NEAR_SIGN, nearSign, THREE } = await import(base + 'overview.js');
const { Inside } = await import(base + 'fn/indoor-camera.js');

test('the first look goes over the furniture and through openings, never at the wall next to you', () => {
  // two rooms side by side, 4 x 4 m and 6 x 4 m; one stands in the first with a table to the east
  const W = 100, H = 40, N = { W, H, P: W * H, levels: 1, gx0: 0, gz0: 0, floor: new Float32Array(W * H), interlock: new Uint8Array(W * H), up: null, ground: 0, ix: (x) => Math.floor(x * 10), iz: (z) => Math.floor(z * 10) };
  const set = (x0, z0, x1, z1, v = 1) => { for (let j = z0; j < z1; j++) for (let i = x0; i < x1; i++) N.interlock[j * W + i] = v; };
  set(0, 0, W, 1); set(0, H - 1, W, H); set(0, 0, 1, H); set(W - 1, 0, W, H); set(24, 10, 28, 30);
  const room = [{ id: 'a', box: [0, 0, 4, 4] }, { id: 'b', box: [4, 0, 10, 4] }], east = -Math.PI / 2, off = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  for (const yaw of [0, 1.6, 3]) assert.ok(off(V.openView(N, 1.5, 2, yaw, 0, room), east) < 0.5, String(yaw));
  const door = { x: 4, z: 2, nx: 1, nz: 0, half: 2 };   // the way east is the longest, and a shut door is in it
  assert.ok(off(V.openView(N, 3, 2, 0, 0, room, [door]), east) > 0.8, 'not at a shut door 1 m away'); assert.ok(off(V.openView(N, 3, 2, 0, 0, room, [{ ...door, z: -9 }]), east) < 0.5, 'a door beside the way hides nothing');
  set(39, 0, 41, H);   // now a wall between the rooms
  assert.ok(off(V.openView(N, 0.8, 2, Math.PI / 2, 0, room), Math.PI / 2) > 1, 'not at the wall 0.8 m away');
  assert.ok(off(V.openView(N, 2, 3.5, 0, 0, room), 0) < 0.6, 'along the longest way in the closed room');
});

test('a sign near the eye is made smaller, one far away and every sign from above keep their size', () => {
  const cam = new THREE.PerspectiveCamera(70, 1, 0.1, 100); cam.updateMatrixWorld();
  const sp = new THREE.Object3D(), size = () => new THREE.Vector3().setFromMatrixScale(sp.matrixWorld).y, at = (d) => { sp.scale.set(2, 0.75, 1); sp.position.set(0, 0, -d); sp.updateMatrixWorld(true); return nearSign(sp, cam); };
  assert.equal(at(12), 1); assert.ok(at(3) < 0.5, 'close by it does not fill the picture'); assert.ok(size() < 0.31 && size() > 0.28, String(size()));
  NEAR_SIGN.on = true;
  try { assert.ok(at(3) < 0.4); assert.ok(size() < 0.24 && size() > 0.2, String(size())); assert.equal(at(30), 1); assert.ok(Math.abs(size() - 0.75) < 1e-6); } finally { NEAR_SIGN.on = false; }
});

test('the light is worked out again on the way through a door, however short the step', () => {
  let n = 0; const real = globalThis.setTimeout; globalThis.setTimeout = () => { n++; return 0; };
  try {
    const i = new Inside({ _iRoom: (x) => x < 0 }); i.light(-0.2, 0, true); assert.equal(n, 1);
    i.light(-0.1, 0); assert.equal(n, 1); i.light(0.1, 0); assert.equal(n, 2); i.light(0.2, 0); assert.equal(n, 2);
  } finally { globalThis.setTimeout = real; }
});

test('signs are held back only while somebody stands in the house', () => {
  class Card { _size() {} _limit() {} _assignDisplayMode() {} _floorColor() {} _apply() {} }
  const v = () => new THREE.Vector3(1, 1, 1), k = Object.assign(new Card(), { _displayMode: 1, _cam: { position: v(), lookAt() {}, updateProjectionMatrix() {} }, _controls: { target: v(), update() {} }, _scen: { traverse() {} } });
  const i = new Inside(k); i.take({ whenMin: 0.08, fov: () => 70 }); assert.equal(NEAR_SIGN.on, true); assert.equal(k._gaOn, true);
  i.release(); assert.equal(NEAR_SIGN.on, false); assert.equal(k._gaOn, false);
});

test('a curtain in an opening and the leaves of a plant do not close the way', () => {
  const box = (n, x0, z0, x1, z1, y1 = 2.2) => { const p = []; for (const x of [x0, x1]) for (const y of [0.05, y1]) for (const z of [z0, z1]) p.push(x * 100, y * 100, z * 100); return { n, d: [{ p, i: [0, 1, 2, 1, 3, 2, 4, 6, 5, 5, 6, 7, 0, 4, 1, 1, 4, 5, 2, 3, 6, 3, 7, 6, 0, 2, 4, 2, 6, 4, 1, 5, 3, 3, 5, 7] }] }; };
  const room = [{ id: 'a', box: [0, 0, 3, 3] }, { id: 'b', box: [3, 0, 6, 3] }], walls = [box('vagg_1', 2.95, 0, 3.05, 1), box('vagg_2', 2.95, 2, 3.05, 3)];
  const goes = (...more) => { const N = V.buildNetwork({ drawn: true, room, groups: { wall: ['vagg_1', 'vagg_2'] }, object: [...walls, ...more] }, [0, 0, 6, 3]); return !!V.reachable(N, V.nearestFree(N, 1, 1.5))[V.nearestFree(N, 5, 1.5)]; };
  assert.equal(goes(), true);
  assert.equal(goes(box('mobel_cabinet', 2.9, 0.9, 3.1, 2.1)), false, 'a cabinet closes it');
  for (const n of ['relax_panelgardin', 'mobel_relax_panelgardin_2', 'curtain_left', 'mobel_vaxt_palm_blad', 'mobel_vaxt_palm_blad_2']) assert.equal(goes(box(n, 2.9, 0.9, 3.1, 2.1)), true, n);
});
test('a stepping stone is not a place to walk to', () => {
  const tile = (n, s) => ({ n, d: [{ p: [0, 0, 0, s * 100, 0, 0, s * 100, 0, s * 100] }] });
  assert.deepEqual(V.outdoorPlaces({ drawn: true, object: [tile('mark_tiles_a', 0.6), tile('mark_tiles_b', 3)] }).map((p) => p.id), ['mark_tiles_b']);
});

test('a narrow opening that would leave a room behind is still walked through', () => {
  const box = (n, x0, z0, x1, z1) => { const p = []; for (const x of [x0, x1]) for (const y of [0, 2.2]) for (const z of [z0, z1]) p.push(x * 100, y * 100, z * 100); return { n, d: [{ p }] }; };
  const home = (gap) => ({ drawn: true, room: [{ id: 'a', box: [0, 0, 3, 3] }, { id: 'b', box: [3, 0, 6, 3] }], groups: { wall: ['vagg_1', 'vagg_2'] }, object: [box('vagg_1', 2.95, 0, 3.05, 1.5 - gap / 2), box('vagg_2', 2.95, 1.5 + gap / 2, 3.05, 3)] });
  const rooms = (gap) => { const { N, main } = V.networkFor(home(gap), [0, 0, 6, 3]); return [1, 5].map((x) => !!main[V.nearestFree(N, x, 1.5)]); };
  assert.deepEqual(rooms(1), [true, true]); assert.deepEqual(rooms(0.4), [true, true]); assert.notDeepEqual(rooms(0.1), [true, true]);
});

test('who chose a room in the list is turned towards it on arrival, unless somebody steers', async () => {
  const walk = (await import(base + 'fn/walk.js')).default, W = 60, H = 60, N = { W, H, P: W * H, levels: 1, gx0: 0, gz0: 0, floor: new Float32Array(W * H), interlock: new Uint8Array(W * H), up: null, ground: 0, ix: (x) => Math.floor(x * 10), iz: (z) => Math.floor(z * 10) };
  const m = Object.assign(Object.create(walk), { turnedOn: true, network: N, k: { _room: [{ id: 'a', nameLabel: 'A', box: [0, 0, 6, 6] }], _drawNow() {}, _withoutMotion: () => false }, p: { x: 3, z: 3 }, s: 0, yaw: 0, y: 1.6, eyes: 'adult', pitch: 0, latest: 1, keypad: new Set(), roomHere() { return this.k._room[0]; }, camera() {}, roomCheck() {}, said() {} });
  m.arrive = true; m.roadL = [[3, 0.5]]; let now = 1; const run = (n) => { for (let i = 0; i < n; i++) m.instant(now += 50); };
  run(60); assert.equal(m.roadL, null); run(120); assert.equal(m.turnTo, null); assert.ok(Math.cos(m.yaw) < -0.5, `looks back into the room: ${m.yaw}`);
  m.yaw = 0; m.arrive = true; m.p = { x: 3, z: 3 }; m.roadL = [[3, 0.5]]; run(60); m.keypad.add('q'); run(1); m.keypad.clear(); assert.equal(m.turnTo, null);
});

test('the car at home is walked round, one that is away is not in the way, and it never shuts a room off', () => {
  const box = (n, x0, z0, x1, z1) => { const p = []; for (const x of [x0, x1]) for (const y of [0.1, 1.5]) for (const z of [z0, z1]) p.push(x * 100, y * 100, z * 100); return { n, d: [{ p, i: [0, 1, 2, 1, 3, 2, 4, 6, 5, 5, 6, 7, 0, 4, 1, 1, 4, 5, 2, 3, 6, 3, 7, 6, 0, 2, 4, 2, 6, 4, 1, 5, 3, 3, 5, 7] }] }; };
  const d = (z1) => ({ drawn: true, room: [{ id: 'a', box: [0, 0, 6, 1] }, { id: 'b', box: [0, 1, 6, 6] }], groups: {}, object: [box('bilg_x', 0, 1.2, 4.5, z1)] });
  const free = (z1, parked) => { const { N } = V.networkFor(d(z1), [0, 0, 6, 6], undefined, parked); return !N.interlock[N.iz(1.25) * N.W + N.ix(2)]; };
  assert.equal(free(3, 'bilg_'), false); assert.equal(free(3, ''), true); assert.equal(free(3, 'bil_'), true);
  const shut = { ...d(3), object: [box('bilg_x', 0, 1, 6, 6)] }, r = V.networkFor(shut, [0, 0, 6, 6], undefined, 'bilg_'); assert.ok(r.main[r.N.iz(3) * r.N.W + r.N.ix(3)]);
});

test('a long way is walked faster, a short one at walking pace', () => {
  assert.equal(V.tripSpeed(0, 0, [[0, 5]]).toFixed(2), '1.56');
  assert.equal(V.tripSpeed(0, 0, [[0, 12], [18, 12]]), 2.5);
  assert.equal(V.tripSpeed(0, 0, [[0, 200]]).toFixed(2), '3.60');
});

test('at a place outdoors you stop at its edge and look at it', async () => {
  const walk = (await import(base + 'fn/walk.js')).default, W = 200, H = 60, N = { W, H, P: W * H, levels: 1, gx0: 0, gz0: 0, floor: new Float32Array(W * H), interlock: new Uint8Array(W * H), up: null, ground: 0, ix: (x) => Math.floor(x * 10), iz: (z) => Math.floor(z * 10) };
  const start = (still) => { const m = Object.assign(Object.create(walk), { turnedOn: true, network: N, k: { _room: [], _drawNow() {}, _withoutMotion: () => still }, places: () => [{ id: 'swing', nameLabel: 'The swing', box: [12, 1, 16, 5] }], p: { x: 1, z: 3 }, s: 0, yaw: 0, y: 1.6, eyes: 'adult', pitch: 0, latest: 1, keypad: new Set(), roomHere: () => null, camera() {}, roomCheck() {}, said() {}, fade(f) { f(); } }); m.gaToRoom('swing'); return m; };
  const m = start(false); let now = 1; for (let i = 0; i < 400; i++) m.instant(now += 50);
  for (const q of [m, start(true)]) { assert.ok(q.p.x > 12.4 && q.p.x < 12.8, String(q.p.x)); assert.ok(Math.abs(q.yaw + Math.PI / 2) < 0.1, `looks east: ${q.yaw}`); }
  assert.deepEqual(V.toTheEdge(N, [0, 1], [5, 5, 6, 6]), [0, 1], 'never reached: the way is kept');
  const way = Array.from({ length: 60 }, (_, i) => 30 * W + i); assert.equal(V.toTheEdge(N, way, [2, 0, 6, 6], (x) => x > 4).length, 41, 'the front reaches into the hall: not until one is outside');
});

test('a walk that begins from afar begins in a room people live in, not in the toilet in the middle of the house', () => {
  const r = (id, storey, ...box) => ({ id, storey, box }), rooms = [r('wc', 0, 0, 0, 2, 2), r('small', 0, 2, 0, 5, 3), r('big', 0, 0, 3, 8, 8), r('up', 1, 0, 0, 9, 9), r('hall', 0, 5, 0, 7, 3), r('bath', 1, 9, 0, 11, 2)];
  const uses = { wc: { use: 'bath' }, small: { use: 'living' }, big: { use: 'living' }, up: { use: 'living' }, hall: { use: 'hall' }, bath: { use: 'bath' } }, from = (i, afar, u = uses) => V.firstRoom(rooms, rooms[i], u, afar).id;
  assert.equal(from(0, true), 'big'); assert.equal(from(5, true), 'up', 'the same floor');
  assert.equal(from(0, false), 'wc', 'whoever has gone close to a room begins there'); assert.equal(from(4, true), 'hall');
  assert.equal(from(0, true, { wc: { use: 'bath' } }), 'wc', 'no room to live in'); assert.equal(V.firstRoom(rooms, undefined, uses, true), undefined);
});
