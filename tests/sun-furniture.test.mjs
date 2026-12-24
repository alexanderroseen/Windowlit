/* Furniture in a room does not take the sun from it. A fence, a pavilion or a carport outside still does. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { TYPES, drawn } from './lamp-home.mjs';
const W = '../custom_components/windowlit/www/windowlit/fn/', { obstacle } = await import(W + 'rays.js'), { sunITheRooms } = await import(W + 'sun-in.js'), { layerOn } = await import(W + 'kit.js');
const wall = (id, a, b) => ({ id, a, b, t: 0.2, storey: 0 }), P = [[0, 0], [8, 0], [8, 4], [4, 4], [4, 8], [0, 8]];
const plan = (items) => ({ v: 1, use: true, ceilHeight: 2.4, building: { type: 'villa' }, roof: 'flat', bodyList: [{ id: 'k1', storeys: 1, ceilHeight: 2.4, roof: { form: 'flat' } }], openings: [{ id: 'w1', wall: 'v5', type: 'windowPane', s: 4, width: 3, height: 1.8, sill: 0.4 }],
  wallList: P.map((a, i) => wall('v' + i, a, P[(i + 1) % 6])), room: [{ id: 'hall', nameLabel: 'Hall', p: P, storey: 0 }], items });
const empty = await drawn(plan(undefined)), [r] = empty.room, [x0, z0] = r.box, item = (type, x, z, m = TYPES[type].m) => ({ type, nameLabel: type, x: x0 + x, z: z0 + z, y: r.y, aimDir: 0, m, f: TYPES[type].f });
const ITEMS = { fm_shelf01: { ...item('bookcase', 0.4, 4, [380, 30, 230]), aimDir: 90 }, fm_shelf02: item('bookcase', 1, 6, [300, 30, 220]), fm_lampa01: item('floorLamp', 3, 1), fm_fence01: item('bookcase', 6, 6, [200, 30, 180]), fm_fence02: item('bookcase', -3, 4, [200, 30, 180]) };
const names = (k) => obstacle(k).map((o) => o.n).filter((n) => n.startsWith('fm_')).sort(), OUT = ['fm_fence01', 'fm_fence02'];

test('only what stands outside is an obstacle, in a drawing and on the card, also in the corner of an L', async () => {
  const d = await drawn(plan(ITEMS)); assert.deepEqual(names({ _data: d }), OUT);
  assert.deepEqual(names({ _data: layerOn(empty, ITEMS).d, _fmStorage: ITEMS }), OUT);
  const walls = (d) => obstacle({ _data: d }).filter((o) => !o.n.startsWith('fm_')).map((o) => o.n); assert.ok(walls(d).length); assert.deepEqual(walls(d), walls(empty), 'the house itself is as before');
});
test('a room has as much sun with furniture as without', async () => {
  const hours = async (items) => { const d = await drawn(plan(items)); return JSON.stringify(await sunITheRooms({ _data: d, _room: d.room }, new Date(2026, 5, 21), { lat: 59.3, lon: 18 }, async () => true), (k, v) => (k === 'room' || k === 'r' ? v.id : v)); };
  const bare = await hours(undefined), { fm_shelf01, fm_shelf02 } = ITEMS; assert.ok(bare.length > 40, bare); assert.equal(await hours({ fm_shelf01, fm_shelf02 }), bare);
});
