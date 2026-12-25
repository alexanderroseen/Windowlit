/* Which openings lead out: every example home, homes with two outer doors, a balcony door upstairs, a slanting wall, a carport and no door at all, and what
   the sensor plan, the camera coverage, the sign with the outdoor temperature and the pause picture make of it. No browser. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const W = '../custom_components/windowlit/www/windowlit/', { THREE, drawn } = await import('./lamp-home.mjs');
const { frontDoor, leadsOut, outdoorSpot, readOpenings } = await import(W + 'fn/outer-doors.js'), { translateData } = await import(W + 'fn/field-names.js'), { roomAt } = await import(W + 'fn/room-at.js'), { check } = await import(W + 'fn/plan-check.js'), { within } = await import(W + 'fn/ground-height.js');
const { calculate } = await import(W + 'fn/camera-coverage.js'), sensors = (await import(W + 'fn/sensors.js')).default, weather = (await import(W + 'fn/weather.js')).default, { autoView } = await import(W + 'fn/idle-board.js');
const HOMES = new URL(W + 'demo_homes/', import.meta.url), example = async (f) => { const x = translateData(JSON.parse(fs.readFileSync(new URL(f, HOMES), 'utf8'))); return drawn(Array.isArray(x.wallList) ? x : check(x).plan); };   // as the card opens a file

/** The parts of the card that the four views read. */
function card(d, more = {}) {
  const box = new Map(); for (const o of d.object) { const b = new THREE.Box3(), v = new THREE.Vector3(); for (const { p } of o.d || []) for (let i = 0; i < p.length; i += 3) b.expandByPoint(v.set(p[i] / 100, p[i + 1] / 100, p[i + 2] / 100)); box.set(o.n, b); }
  const k = { _data: d, _room: d.room, _roomGroup: {}, _config: {}, _hass: { states: {} }, _entMesh: new Map(), _scen: new THREE.Scene(), _isLgh: () => d.type === 'apartment', _objBox: () => box, _entPoint: () => null, _entRoom: () => null, _entRegion: () => null,
    _roomAt: (x, z, y) => roomAt(d.room, x, z, { y }), _iRoom: (x, z, y) => !!roomAt(d.room, x, z, { y }), _itemsBox: (n) => box.get(n) || null, _itemsMiddle: (n) => (box.has(n) ? box.get(n).getCenter(new THREE.Vector3()) : null),
    _cam: new THREE.PerspectiveCamera(45, 1.6), _controls: { target: new THREE.Vector3() }, ...more };
  k._cam.position.set(5, 20, 30); return k;
}
const missing = (k) => { const m = Object.assign(Object.create(sensors), { k, v: { notIsOpened: [], heating: {}, room: {} } }); return m.verification(k._hass).filter((p) => p.type === 'opening'); };
const goals = async (k) => (await calculate(k, new Set(), async () => true)).goal.filter((g) => g.obj);
const isDoor = (n) => /^dorr_/.test(n), names = (d) => readOpenings(d).doors.map((o) => o.n).sort();

const wall = (id, a, b, storey = 0, body) => ({ id, a, b, t: 0.2, storey, ...(body ? { body } : {}) }), ring = (p, s, storey, body) => p.map((a, i) => wall(s + i, a, p[(i + 1) % p.length], storey, body));
const door = (id, w, pos, more = {}) => ({ id, wall: w, type: 'door', pos, width: 0.9, height: 2.1, sill: 0, ...more }), room = (id, nameLabel, p, more = {}) => ({ id, nameLabel, p, storey: 0, ...more });
const SQ = [[0, 0], [8, 0], [8, 6], [0, 6]];   // wall 0 faces north (z = 0), 1 east, 2 south, 3 west; the wall i stands at x = 4
const HOUSE = (openings, more = {}) => ({ v: 1, use: true, ceilHeight: 2.4, building: { type: 'villa' }, roof: 'flat', bodyList: [{ id: 'k1', storeys: 1, ceilHeight: 2.4, roof: { form: 'flat' } }],
  wallList: [...ring(SQ, 'v', 0), wall('i', [4, 0], [4, 6])], room: [room('a', 'Kitchen', [[0, 0], [4, 0], [4, 6], [0, 6]]), room('b', 'Living room', [[4, 0], [8, 0], [8, 6], [4, 6]])], openings, ...more });

// ---------- every example home ----------
const OUT = { 'flat-2-rooms.json': ['dorr_balkdorr', 'dorr_entre'], 'flat-two-levels.json': ['dorr_bd', 'dorr_entre'], 'villa-1-storey.json': ['dorr_d1', 'dorr_fd'], 'studio-stairs.json': ['dorr_entry'], 'show-home.json': ['dorr_front'] };
const HIGH = { 'flat-2-rooms.json': ['dorr_balkdorr'], 'flat-two-levels.json': ['dorr_bd'] };   // onto a balcony three and four floors up: an outer door, but nobody can come in that way, so no camera has to see it
const FRONT = { 'flat-2-rooms.json': 'dorr_entre', 'flat-two-levels.json': 'dorr_entre', 'villa-1-storey.json': 'dorr_d1', 'studio-stairs.json': 'dorr_entry', 'show-home.json': 'dorr_front' };
test('every example home is in this test', () => assert.deepEqual(fs.readdirSync(HOMES).filter((f) => f.endsWith('.json')).sort(), Object.keys(OUT).sort()));
for (const f of Object.keys(OUT)) test(`${f}: every outer door and no inner door, in all four views`, async () => {
  const d = await example(f), before = JSON.stringify(d.object.map((o) => o.n)), k = card(d), all = d.object.map((o) => o.n).filter(isDoor); assert.deepEqual(names(d), OUT[f]);
  assert.equal(all.length > OUT[f].length, f !== 'flat-two-levels.json', 'only that home has no inner door'); for (const n of all) assert.equal(leadsOut(d, n), OUT[f].includes(n), n);
  const wired = new Set(JSON.parse(fs.readFileSync(new URL(f, HOMES), 'utf8')).openings.filter((o) => o.ent).map((o) => 'dorr_' + o.id));   // a door with a sensor of its own is not missing one
  const M = missing(k); assert.deepEqual(M.map((p) => p.obj).filter(isDoor).sort(), OUT[f].filter((n) => !wired.has(n))); assert.ok(M.every((p) => p.room), 'each one is told with its room');
  const G = await goals(k); assert.deepEqual(G.map((g) => g.obj).filter(isDoor).sort(), OUT[f].filter((n) => !(HIGH[f] || []).includes(n))); assert.ok(G.filter((g) => isDoor(g.obj)).every((g) => g.type === 'door'));
  assert.deepEqual(G.filter((g) => /^Exterior door/.test(g.text)).map((g) => g.obj), [FRONT[f]]);
  const o = frontDoor(k); assert.equal(o.n, FRONT[f]); assert.equal(o.sure, true);
  const s = outdoorSpot(k); assert.ok(Math.hypot(s.x - o.x, s.z - o.z) < 0.31); assert.ok(!roomAt(d.room.filter((r) => r.type !== 'balcony'), s.x, s.z), 'the sign hangs outside'); assert.ok(s.y > o.high && s.y < o.high + 1);
  assert.equal(JSON.stringify(d.object.map((q) => q.n)), before);
});
test('a door sensor on an outer door takes it off the list, and the inner doors stay away', async () => {
  const d = await example('villa-1-storey.json'), k = card(d, { _entConn: { 'binary_sensor.x': 'dorr_d1' } }); k._hass.states = { 'binary_sensor.x': { state: 'off', attributes: { device_class: 'door' } } };
  assert.deepEqual(missing(k).map((p) => p.obj).filter(isDoor), ['dorr_fd']);
});

// ---------- drawn homes ----------
test('two outer doors that nothing tells apart: both count, neither is called the front door', async () => {
  const d = await drawn(HOUSE([door('d1', 'v0', 2), door('d2', 'v2', 2), door('d3', 'i', 3)])), k = card(d); assert.deepEqual(names(d), ['dorr_d1', 'dorr_d2']);
  assert.equal(frontDoor(k).sure, false); const G = (await goals(k)).map((g) => g.text).sort(); assert.equal(G.length, 2); assert.ok(G.every((t) => /^Door in (Kitchen|Living room)( \d)?$/.test(t)), String(G)); assert.ok(outdoorSpot(k));
});
test('two outer doors: a lock, a choice, the entrance or the street says which is the front door', async () => {
  const two = [door('d1', 'v0', 2), door('d2', 'v2', 2)], d = await drawn(HOUSE(two)), front = (more, D = d) => { const o = frontDoor(card(D, more)); return o.sure && o.n; };
  for (const n of ['dorr_d1', 'dorr_d2']) {
    assert.equal(front({ _entConn: { 'lock.x': n } }), n); assert.equal(front({ _entConn: { 'binary_sensor.x': n }, _doorType: { 'binary_sensor.x': 'outdoor' } }), n);
    assert.notEqual(front({ _entConn: { 'binary_sensor.x': n }, _doorType: { 'binary_sensor.x': 'indoor' } }), n);
    assert.equal(front({ _entConn: { 'lock.x': n, 'binary_sensor.y': n === 'dorr_d1' ? 'dorr_d2' : 'dorr_d1' }, _doorType: { 'binary_sensor.y': 'outdoor' } }), n, 'the lock is on the front door');
  }
  const hall = HOUSE(two); hall.room.find((r) => r.id === 'a').nameLabel = 'Hall'; const h = await drawn(hall), inHall = readOpenings(h).doors.filter((o) => o.room.nameLabel === 'Hall'); assert.equal(inHall.length, 1); assert.equal(front({}, h), inHall[0].n);
  const centre = HOUSE(two); centre.room[0].nameLabel = 'Media centre'; assert.equal(front({}, await drawn(centre)), false, 'a centre is no entrance');
  for (const [z, n] of [[-12, 'dorr_d1'], [30, 'dorr_d2']]) { const s = structuredClone(d); s.surroundings.roads = [{ nameLabel: 'Street', width: 5, p: [[-50, z], [80, z]] }]; assert.equal(front({}, s), n); }
});
test('a balcony door upstairs counts, and is never the front door while there is another', async () => {
  const up = [...ring(SQ, 'u', 1)], B = room('bal', 'Balcony', [[2, 6], [6, 6], [6, 7.5], [2, 7.5]], { storey: 1, type: 'balcony' });
  const plan = (o) => HOUSE(o, { storeys: 2, bodyList: [{ id: 'k1', storeys: 2, ceilHeight: 2.4, roof: { form: 'flat' } }], wallList: [...HOUSE([]).wallList, ...up, wall('ui', [4, 0], [4, 6], 1)], room: [...HOUSE([]).room, room('ua', 'Bedroom', [[0, 0], [4, 0], [4, 6], [0, 6]], { storey: 1 }), room('ub', 'Loft', [[4, 0], [8, 0], [8, 6], [4, 6]], { storey: 1 }), B] });
  const d = await drawn(plan([door('d1', 'v0', 2), door('bd', 'u2', 3), door('in', 'ui', 3)])), k = card(d); assert.deepEqual(names(d), ['dorr_bd', 'dorr_d1']);
  const b = readOpenings(d).doors.find((o) => o.n === 'dorr_bd'); assert.equal(b.outside.id, 'bal'); assert.equal(b.room.storey, 1); assert.equal(frontDoor(k).n, 'dorr_d1'); assert.equal(frontDoor(k).sure, true);
  const g = (await goals(k)).find((x) => x.obj === 'dorr_bd'); assert.match(g.text, /^Door in (Bedroom|Loft)$/); assert.ok(g.pkt[0].y > 2.5); assert.equal(roomAt(d.room, g.pkt[0].x, g.pkt[0].z, { y: g.pkt[0].y }).id, 'bal', 'seen from the balcony');
  assert.equal(missing(k).find((p) => p.obj === 'dorr_bd').room, b.room.id);
  const only = card(await drawn(plan([door('bd', 'u2', 3)]))); assert.equal(frontDoor(only).n, 'dorr_bd'); assert.equal(frontDoor(only).sure, false);
});
test('a slanting wall: the door looks straight out', async () => {
  const p = [[0, 0], [8, 0], [5, 5], [0, 5]], d = await drawn(HOUSE([door('d1', 'v1', 2.5)], { wallList: ring(p, 'v', 0), room: [room('a', 'Hall', p)] })), k = card(d), o = frontDoor(k); assert.deepEqual(names(d), ['dorr_d1']);
  assert.ok(o.angle % 90 > 5); const s = outdoorSpot(k), [g] = (await goals(k)).filter((x) => isDoor(x.obj)); assert.ok(!within(s.x, s.z, d.room[0].poly)); assert.ok(Math.abs(Math.hypot(g.pkt[0].x - o.x, g.pkt[0].z - o.z) - 0.55) < 0.01);
  const v = autoView(k), a = o.angle * Math.PI / 180; assert.ok(Math.abs(Math.sin(v.a) - Math.cos(a)) < 1e-6 && Math.abs(Math.cos(v.a) - Math.sin(a)) < 1e-6, 'the pause picture is taken from in front of it');
});
test('a door to a carport leads out, one to a garage does not', async () => {
  const C = [[8, 0], [12, 0], [12, 6], [8, 6]], plan = (open) => HOUSE([door('d1', 'v1', 3)], { bodyList: [{ id: 'k1', storeys: 1, ceilHeight: 2.4, roof: { form: 'flat' } }, { id: 'k2', type: open ? 'carport' : 'garage', open, storeys: 1, ceilHeight: 2.4, roof: { form: 'flat' } }],
    wallList: [...HOUSE([]).wallList, wall('c0', [8, 0], [12, 0], 0, 'k2'), wall('c1', [12, 0], [12, 6], 0, 'k2'), wall('c2', [12, 6], [8, 6], 0, 'k2')], room: [...HOUSE([]).room, room('c', 'Parking', C, { body: 'k2' })] });
  assert.deepEqual(names(await drawn(plan(true))), ['dorr_d1']); assert.deepEqual(names(await drawn(plan(false))), []);
});
test('floors on two levels: a door between them is an inner door', async () => {
  const p = HOUSE([door('in', 'i', 3), door('d1', 'v0', 2)]); p.room[1].floor = -1.2; assert.deepEqual(names(await drawn(p)), ['dorr_d1']);
});
test('a window between two rooms is not missing a sensor, one in the outer wall is', async () => {
  const w = (id, wl) => ({ id, wall: wl, type: 'windowPane', pos: 3 }), d = await drawn(HOUSE([w('in', 'i'), w('out', 'v1')])); assert.deepEqual(missing(card(d)).map((p) => p.obj), ['fonster_out']);
});
test('walls without rooms say nothing about a door: it is left out', async () => { const d = await drawn(HOUSE([door('d1', 'v0', 2)])); d.room = []; assert.deepEqual(names(d), []); assert.equal(outdoorSpot(card(d)), null); });

// ---------- the sign ----------
const sign = (k) => { const m = Object.assign(Object.create(weather), { k, sign: null }); globalThis.document.createElement = () => ({ style: {}, getContext: () => new Proxy({}, { get: (t, q) => (q === 'measureText' ? () => ({ width: 10 }) : () => ({ addColorStop() {} })), set: () => true }) }); m.temperature(4.2); return m; };
test('a home without a door: the sign hangs on the outer wall by the street, and never on a fixed point', async () => {
  const d = await drawn(HOUSE([])), k = card(d); assert.equal(frontDoor(k), null); const b = [Math.min(...d.room.map((r) => r.box[0])), Math.min(...d.room.map((r) => r.box[1])), Math.max(...d.room.map((r) => r.box[2])), Math.max(...d.room.map((r) => r.box[3]))];
  const gap = (p) => Math.min(Math.abs(p.x - b[0]), Math.abs(p.x - b[2]), Math.abs(p.z - b[1]), Math.abs(p.z - b[3])), at = sign(k).sign.position; assert.ok(Math.abs(gap(at) - 0.3) < 0.02); assert.equal(k._iRoom(at.x, at.z), false);
  for (const [road, side] of [[[[-50, -12], [80, -12]], (p) => p.z < b[1]], [[[-50, 40], [80, 40]], (p) => p.z > b[3]], [[[60, -50], [60, 50]], (p) => p.x > b[2]]]) { const s = structuredClone(d); s.surroundings.roads = [{ nameLabel: 'Street', p: road }]; assert.ok(side(sign(card(s)).sign.position), JSON.stringify(road)); }
});
test('the sign moves when the home says which door is the front door, and is not shown where there is no house', async () => {
  const d = await drawn(HOUSE([door('d1', 'v0', 2), door('d2', 'v2', 2)])), k = card(d), m = sign(k); for (const n of ['dorr_d1', 'dorr_d2']) { k._entConn = { 'lock.x': n }; m.temperature(5); const o = readOpenings(d).doors.find((q) => q.n === n); assert.ok(Math.hypot(m.sign.position.x - o.x, m.sign.position.z - o.z) < 0.31, n); }
  const none = sign(card({ ...d, room: [], object: [] })); assert.equal(none.sign, null);
});

// ---------- a ready-made model ----------
test('a ready-made model says it with its names, also without rooms, and its other doors are not outer doors', async () => {
  const d = structuredClone(await drawn(HOUSE([door('d1', 'v0', 2), door('d2', 'v2', 2), door('d3', 'v1', 3)]))); delete d.drawn; for (const [a, b] of [['dorr_d1', 'ytterdorr'], ['dorr_d2', 'altandorr_1'], ['dorr_d3', 'dorr_ute_2']]) d.object.find((o) => o.n === a).n = b; d.object.push({ n: 'forrad_dorr', d: [] });
  const k = card(d); assert.deepEqual(missing(k).map((p) => p.obj).sort(), ['altandorr_1', 'dorr_ute_2', 'ytterdorr']); assert.equal(frontDoor(k).n, 'ytterdorr'); assert.equal((await goals(k)).find((g) => g.obj === 'ytterdorr').text, 'Exterior door');
  const bare = { ...d, room: [] }; assert.equal(frontDoor(card(bare)).n, 'ytterdorr'); assert.ok(outdoorSpot(card(bare)));
});
