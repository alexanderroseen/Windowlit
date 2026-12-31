/* Light level on the walls, and the lamp overhead that casts the shadow on a walk. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { drawn, THREE } from './lamp-home.mjs';
const W = '../custom_components/windowlit/www/windowlit/fn/';
const { wallCells, darkShape } = await import(W + 'wall-light.js'), { obstacle } = await import(W + 'rays.js'), { tallyLux } = await import(W + 'light-level.js'), { nearestOverhead } = await import(W + 'ultra-light.js'), { focusColours } = await import(W + 'wall-focus.js');

const wall = (id, a, b, storey = 0) => ({ id, a, b, t: 0.2, storey }), square = (x0, x1, z) => [[x0, 0], [x1, 0], [x1, z], [x0, z]];
const plan = (openings = [], extra = []) => ({ v: 1, use: true, ceilHeight: 2.4, storeys: 1, building: { type: 'villa' }, openings, roof: 'flat', bodyList: [{ id: 'k1', storeys: 1, ceilHeight: 2.4, roof: { form: 'flat' } }],
  wallList: [wall('n', [0, 0], [8, 0]), wall('e', [8, 0], [8, 4]), wall('s', [8, 4], [0, 4]), wall('w', [0, 4], [0, 0]), ...extra],
  room: [{ id: 'a', area_id: 'a', nameLabel: 'A', p: square(0, 4, 4), storey: 0 }, { id: 'b', area_id: 'b', nameLabel: 'B', p: square(4, 8, 4), storey: 0 }] });
const measured = async (p) => { const d = await drawn(p), rooms = d.room.map((r) => ({ box: r.box, poly: r.poly, floor: r.y, storey: r.storey, rv: 100 })); return { rooms, L: wallCells(rooms, obstacle({ _data: d }), d.ceilHeight) }; };
const each = (L) => Array.from({ length: L.length / 8 }, (_, i) => { const [x, y, z, nx, nz, room, w, up] = L.subarray(i * 8, i * 8 + 8); return { x, y, z, nx, nz, room, w, up }; });

test('a wall is measured where it stands, seen from the room, and an open side has none', async () => {
  const { rooms, L } = await measured(plan()), C = each(L); assert.ok(C.length > 500);
  for (const c of C) {
    const r = rooms[c.room], mx = (r.box[0] + r.box[2]) / 2, mz = (r.box[1] + r.box[3]) / 2;
    assert.ok((mx - c.x) * c.nx + (mz - c.z) * c.nz > 1, 'it faces the room'); assert.ok(c.y > r.floor && c.y < r.floor + 2.4);
    assert.ok(!(Math.abs(c.nx) > 0.9 && Math.abs(c.x - rooms[1].box[0]) < 0.5), 'no wall between the two rooms');
  }
  const m = await measured(plan([], [wall('m', [4, 0], [4, 4])])), closed = each(m.L).filter((c) => Math.abs(c.nx) > 0.9 && Math.abs(c.x - m.rooms[1].box[0]) < 0.5);
  assert.deepEqual([...new Set(closed.map((c) => c.nx))].sort(), [-1, 1], 'with a wall there, both of its sides count');
});
test('the light by a door that stands further in than the wall lies on the door, not in the air before it', () => {
  const face = (x0, x1, z) => ({ tri: new Float32Array([x0, 0, z, x1, 0, z, x1, 2.4, z, x0, 0, z, x1, 2.4, z, x0, 2.4, z]), box: new THREE.Box3(new THREE.Vector3(x0, 0, z), new THREE.Vector3(x1, 2.4, z)) });
  const rooms = [{ box: [0, 0, 4, 3], floor: 0, storey: 0 }], occ = [face(0, 1.37, 0), face(1.37, 2.2, -0.07), face(2.2, 4, 0)], at = (parts) => each(wallCells(rooms, occ, 1.5, parts)).filter((c) => c.nz > 0.9);
  for (const c of at(6)) { const door = c.x > 1.37 && c.x < 2.2; if (Math.min(Math.abs(c.x - 1.37), Math.abs(c.x - 2.2)) > c.w / 2 + 0.001) assert.ok(Math.abs(c.z - (door ? -0.07 : 0)) < 0.001, `${c.x} is at ${c.z}`); else assert.ok(c.w < 0.05, 'only a narrow strip has both'); }
  const wide = at(6).filter((c) => c.w > 0.2); assert.ok(wide.length > 60); assert.equal(new Set(at(1).map((c) => c.w)).size, 1, 'the cells that are counted for Light level are whole, as before');
});
test('a window gives a hole', async () => {
  const area = (L) => each(L).filter((c) => c.nz > 0.9 && c.room === 0).reduce((s, c) => s + c.w * c.up, 0);
  const whole = area((await measured(plan())).L), holed = area((await measured(plan([{ id: 'o1', wall: 'n', type: 'windowPane', pos: 2, width: 1.4, height: 1.2, sill: 0.9 }]))).L);
  assert.ok(whole > 8, String(whole)); assert.ok(whole - holed > 0.8, `${whole} and ${holed}`);
});
test('the wall by the lamp is lit, the one far away is dark, and a room that is off is not rated', async () => {
  const { rooms, L } = await measured(plan()), [x0, z0] = rooms[0].box, light = [{ p: [[x0 + 0.6, 1.8, z0 + 2]], stream: 400, I: 400 / (2 * Math.PI), room: 0, roof: false }];
  const job = { maps: [], light, room: rooms.map((r, i) => ({ ...r, rv: i ? 0 : 100 })), zones: [], walls: L }, R = tallyLux(job).walls, C = each(L);
  const west = C.map((c, i) => [c, i]).filter(([c]) => c.room === 0 && c.nx > 0.9), nearest = west.reduce((a, b) => (Math.abs(a[0].z - z0 - 2) + Math.abs(a[0].y - 1.8) < Math.abs(b[0].z - z0 - 2) + Math.abs(b[0].y - 1.8) ? a : b));
  assert.equal(R.cls[nearest[1]], 2); assert.ok(R.lux[nearest[1]] > 100);
  const far = C.findIndex((c) => c.room === 0 && c.nz > 0.9 && c.x > x0 + 3.5 && c.y < 0.4); assert.equal(R.cls[far], 1);
  C.forEach((c, i) => { if (c.room === 1) assert.equal(R.cls[i], 0); }); assert.equal(R.room[1].n, 0); assert.ok(R.room[0].isDark < R.room[0].n);
  const lampAbove = tallyLux({ ...job, light: [{ ...light[0], p: [[x0 + 0.6, 1, z0 + 2]], roof: true }] }).walls, high = west.find(([c]) => c.y > 1.5)[1]; assert.ok(lampAbove.lux[high] < R.lux[nearest[1]] / 5, 'a lamp in the ceiling does not shine upwards');
});
test('two storeys: each room has its own height, and the light of one does not reach the other', async () => {
  const p = plan(), d = await drawn({ ...p, storeys: 2, bodyList: [{ ...p.bodyList[0], storeys: 2 }], wallList: [...p.wallList, ...p.wallList.map((w) => ({ ...w, id: 'u' + w.id, storey: 1 }))], room: [...p.room, { ...p.room[0], id: 'c', area_id: 'c', nameLabel: 'C', storey: 1 }] });
  const rooms = d.room.map((r) => ({ box: r.box, floor: r.y, storey: r.storey, rv: 100 })), up = rooms.findIndex((r) => r.storey === 1), low = rooms.findIndex((r) => r.storey === 0 && r.box[0] === rooms[up].box[0]);
  const L = wallCells(rooms, obstacle({ _data: d }), 2.4), C = each(L); assert.ok(rooms[up].floor > 2.4); assert.ok(C.some((c) => c.room === up)); assert.ok(C.every((c) => c.y > rooms[c.room].floor && c.y < rooms[c.room].floor + 2.4));
  const [x, z] = rooms[up].box, map = (storey) => ({ id: 'indoor' + (storey || ''), storey, indoor: true, x0: x, z0: z, step: 0.5, nx: 8, nz: 8 });
  const R = tallyLux({ maps: [map(0), map(1)], light: [{ p: [[x + 2, rooms[up].floor + 2.2, z + 2]], stream: 800, I: 127, room: up, roof: true }], room: rooms, zones: [], walls: L });
  assert.ok(R.room[up].median > 10); assert.equal(R.room[low].median, 0); C.forEach((c, i) => { if (c.room !== up) assert.equal(R.walls.lux[i], 0); });
});
test('the dark part faces the room and has the size of its cells', async () => {
  const { L } = await measured(plan()), F = darkShape(L, new Uint8Array(L.length / 8).fill(1)), v = (i) => new THREE.Vector3(...F.pos.slice(i * 3, i * 3 + 3));
  each(L).forEach((c, i) => {
    const [a, b, d] = F.idx.slice(i * 6, i * 6 + 3).map(v), n = b.clone().sub(a).cross(d.clone().sub(a)); assert.ok(n.x * c.nx + n.z * c.nz > 0); assert.ok(Math.abs(n.length() - c.w * c.up) < 1e-3);
  });
  assert.equal(darkShape(L, new Uint8Array(L.length / 8)).idx.length, 0);
});
test('a chosen room has pale walls and the others are darker, on the storey that is shown', () => {
  const cell = (room) => [0, 1, 0, 1, 0, room, 0.25, 0.24], C = { rooms: [{ id: 'a', storey: 0 }, { id: 'b', storey: 0 }, { id: 'c', storey: 1 }], list: Float32Array.from([0, 1, 2].flatMap(cell)) };
  const { show, colour } = focusColours(C, new Set(['a']), 0); assert.deepEqual([...show], [1, 1, 0]); assert.equal(colour.length, 32); assert.equal(darkShape(C.list, show).pos.length / 3, colour.length / 4, 'one colour a corner');
  assert.ok(colour[0] > 0.9 && colour[16] < 0.1); assert.deepEqual([...focusColours(C, new Set(['c']), 1).show], [0, 0, 1]);
});
test('on a walk the ceiling lamp of the room you stand in casts the shadow, and outdoors none does', () => {
  const lamp = (ent, x, more) => ({ ent, pos: new THREE.Vector3(x, 2.2, 1), roof: true, w: 3, ...more }), at = (x) => new THREE.Vector3(x, 1.5, 1), roomAt = (p) => (p.x < 0 ? null : { id: p.x < 6 ? 'a' : 'b' });
  const all = [lamp('a1', 1), lamp('a2', 5), lamp('b1', 6.5), lamp('shelf', 2, { small: true }), lamp('floor', 2, { roof: false }), lamp('porch', 2, { outdoor: true })];
  assert.equal(nearestOverhead(all, at(1.5), roomAt).ent, 'a1'); assert.equal(nearestOverhead(all, at(5.5), roomAt).ent, 'a2', 'not the nearer one behind the wall'); assert.equal(nearestOverhead(all, at(7), roomAt).ent, 'b1'); assert.equal(nearestOverhead(all, at(-2), roomAt), null);
});
