/* The card with a sliding door in the drawing: its glass shines in the evening as a window does, the frame never, a pool of light lies outside, it is called by its rooms, and it
   costs no more draw calls than before. The scene of the card itself, up to where the ground and the lamps are added. No browser. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const W = '../custom_components/windowlit/www/windowlit/', { THREE, drawn } = await import('./lamp-home.mjs'), Card = customElements.get('windowlit-card').prototype, { windows } = await import(W + 'fn/room-render.js');
const rect = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]], ring = (p, s, storey) => p.map((a, i) => ({ id: s + i, a, b: p[(i + 1) % 4], t: 0.2, storey }));
const HOME = (openings) => ({ v: 1, use: true, ceilHeight: 2.4, storeys: 2, building: { type: 'villa' }, roof: 'flat', bodyList: [{ id: 'k1', storeys: 2, ceilHeight: 2.4, roof: { form: 'flat' } }],
  wallList: [0, 1].flatMap((s) => [...ring(rect(0, 0, 10, 4), s ? 'u' : 'v', s), { id: s ? 'ui' : 'vi', a: [5, 0], b: [5, 4], t: 0.1, storey: s }]),
  room: [0, 1].flatMap((s) => [{ id: 'a' + s, nameLabel: s ? 'Bedroom' : 'Living room', p: rect(0, 0, 5, 4), storey: s }, { id: 'b' + s, nameLabel: s ? 'Study' : 'Hall', p: rect(5, 0, 10, 4), storey: s }]), openings });
const op = (id, type, wall, pos, more = {}) => ({ id, type, wall, pos, ...more });
function scene(d) {
  const k = Object.create(Card), stop = new Error('built');
  Object.assign(k, { _level: { shadows: false }, _e: 0, _roofMat: [], _fmStorage: {}, _data: d, _hass: { states: {} }, _night: 1 });
  Object.defineProperties(k, { _neighbourVision: { value: () => { throw stop; } }, _drawNow: { value() {} } });
  assert.throws(() => k._buildScen(d), (e) => e === stop);
  const of = {}; for (const r of k._room) for (const f of r.windowPane || []) of[f] = r;
  k._buildOpenings(d); k._buildPolar(d, {}, of); return k;
}
const home = async (...o) => { const d = await drawn(HOME(o)), k = scene(d); await k._fmLayer.call(Object.assign(Object.create(Card), { _readOut: async () => ({}) }), d); return k; };
const lit = (k) => k._windowPane.map((f) => [f.m.userData.nameLabel, f.room && f.room.id]).sort(), solid = (k) => { let n = 0; k._scen.traverse((o) => { if (o.isMesh && !k._polar.some((p) => p.mesh === o)) n++; }); return n; };

test('the glass of a sliding door follows the light of its room, on both floors, open or shut; the frame does not', async () => {
  const k = await home(op('g', 'slidingDoor', 'v2', 7.5), op('h', 'slidingDoor', 'v2', 2.5, { ent: 'binary_sensor.h' }), op('u', 'slidingDoor', 'u2', 7.5));
  assert.deepEqual(lit(k), [['glass', 'a0'], ['glass', 'a1'], ['glass', 'a1'], ['glass', 'b0'], ['glass', 'b0']]);
  assert.equal(new Set(k._windowPane.map((f) => f.m)).size, k._windowPane.length, 'no glass shares its material with another room');
  const moving = k._opening.find((o) => o.ent === 'binary_sensor.h').pivot.children; assert.equal(moving.filter((m) => k._windowPane.some((f) => f.m === m.material)).length, 1); assert.equal(moving.length, 5, 'the leaf and its frame');
});
test('muntins in a window do not shine, a door and glass between two rooms do not either', async () => {
  assert.deepEqual(lit(await home(op('p', 'glazing', 'v2', 7.5))), [['glass', 'a0']]); assert.deepEqual(lit(await home(op('d', 'door', 'v0', 2), op('i', 'slidingDoor', 'vi', 2))), []);
});
test('one pool of light outside a sliding door, as wide as outside a window of that size', async () => {
  const size = { width: 2.4, height: 2.1, sill: 0 }, [a, b] = [await home(op('g', 'slidingDoor', 'v2', 7.5, size)), await home(op('g', 'windowPane', 'v2', 7.5, size))]; assert.equal(a._polar.length, 1); assert.equal(b._polar.length, 1);
  assert.ok(Math.abs(a._polar[0].mesh.scale.x - b._polar[0].mesh.scale.x) < 0.05 && a._polar[0].mesh.position.distanceTo(b._polar[0].mesh.position) < 0.1); assert.equal(a._polar[0].room.id, 'a0');
});
test('the picture of a room gets the evening through it', async () => {
  for (const type of ['slidingDoor', 'windowPane', 'door']) {
    const k = await home(op('g', type, 'v2', 7.5, { width: 2.4, height: 2.1, sill: 0 })), r = k._room[0], l = windows(k, [r.box], r.y || 0); assert.equal(l.length, type === 'door' ? 0 : 1, type);
    if (l[0]) { assert.ok(l[0].m2 > 4.6 && l[0].m2 < 5.1, String(l[0].m2)); assert.deepEqual(l[0].dir.map((v) => v || 0), [0, 0, -1]); }
  }
});
test('draw calls: a sliding door without a sensor is one glass, with a sensor or upstairs as many as its parts', async () => {
  const none = solid(await home()), one = solid(await home(op('g', 'slidingDoor', 'v2', 7.5))); assert.equal(one - none, 2, 'the glass and the frames of the house');
  assert.equal(solid(await home(op('g', 'slidingDoor', 'v2', 7.5, { ent: 'binary_sensor.h' }))) - none, 6); assert.equal(solid(await home(op('g', 'slidingDoor', 'u2', 7.5))) - none, 8, 'and the wall upstairs is in three parts');
});
test('what is pointed at is called by its rooms, unless somebody has named it', async () => {
  const k = await home(op('i', 'door', 'vi', 2), op('d', 'door', 'v0', 7), op('g', 'slidingDoor', 'u2', 7.5));
  assert.deepEqual(['dorr_i', 'dorr_g', 'glas_g'].map((n) => k._itemsName(n)), ['Door between Living room and Hall', 'Door in Bedroom', 'Door in Bedroom']); assert.equal(k._itemsName('dorr_d'), 'Exterior door'); assert.equal(k._itemsName('mobel_cabinet_1'), 'Cabinet');
});
