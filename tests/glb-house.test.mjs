import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self = globalThis;
const F = '../custom_components/windowlit/www/windowlit/fn/';
const { slice, closed, storeys, planOf, unit, tells, pile, refusal } = await import(F + 'glb-house.js');
const { normPlan, buildHouseEverything } = await import(F + 'planbuild.js');
const { planToStorage, planForm } = await import(F + 'planbuild-format.js');

/* A house as triangles: boxes [x0, y0, z0, x1, y1, z1]. */
const box = ([a, b, c, d, e, f]) => { const q = [[a, b, c], [d, b, c], [d, e, c], [a, e, c], [a, b, f], [d, b, f], [d, e, f], [a, e, f]]; return [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [3, 7, 6], [3, 6, 2], [0, 4, 7], [0, 7, 3], [1, 2, 6], [1, 6, 5]].flatMap((t) => t.flatMap((i) => q[i])); };
const wall = (x0, z0, x1, z1, y, h, door) => (door ? [box([x0, y, z0, door[0], y + h, z1]), box([door[1], y, z0, x1, y + h, z1]), box([door[0], y + 2.05, z0, door[1], y + h, z1])].flat() : box([x0, y, z0, x1, y + h, z1]));
/** 8 x 6 m with a wall in the middle, doors in two walls, furniture, a lawn below, and the same again above. */
const floor = (y, h = 2.5) => [box([0, y - 0.2, 0, 8, y, 6]), wall(0, 0, 8, 0.3, y, h, [1, 2]), wall(0, 5.7, 8, 6, y, h), box([0, y, 0, 0.3, y + h, 6]), box([7.7, y, 0, 8, y + h, 6]), box([4.9, y, 0.3, 5.05, y + h, 2]), box([4.9, y, 2.9, 5.05, y + h, 5.7]), box([4.9, y + 2.05, 2, 5.05, y + h, 2.9]), box([1, y, 3, 2.6, y + 0.75, 4])].flat();
const lawn = box([-10, -0.6, -10, 20, -0.5, 16]), one = new Float32Array([...lawn, ...floor(0), ...box([0, 2.5, 0, 8, 2.7, 6])]), two = new Float32Array([...lawn, ...floor(0), ...floor(2.8), ...box([0, 5.3, 0, 8, 5.5, 6])]);

test('rooms are found over the doors, and the lawn, a table and the space inside a wall are none', () => {
  const S = storeys(one); assert.equal(S.length, 1); assert.ok(Math.abs(S[0].floor) < 0.03, 'the floor, not the lawn: ' + S[0].floor); assert.ok(Math.abs(S[0].ceil - 2.5) < 0.03);
  const p = planOf(one); assert.equal(p.rooms.length, 2); const area = (q) => Math.abs(q.reduce((s, [x, z], i) => { const [a, b] = q[(i + 1) % q.length]; return s + x * b - a * z; }, 0) / 2);
  assert.ok(Math.abs(area(p.rooms[0].p) - 4.6 * 5.4) < 1.2 && Math.abs(area(p.rooms[1].p) - 2.65 * 5.4) < 0.9, p.rooms.map((r) => area(r.p)).join()); assert.equal(p.rooms[0].p.length, 4, JSON.stringify(p.rooms[0].p));
  assert.equal(p.walls.length, 5); assert.ok(p.walls.some((w) => Math.abs(w.t - 0.3) < 0.02) && p.walls.some((w) => Math.abs(w.t - 0.15) < 0.02));
});

test('two storeys, each with its rooms and walls', () => {
  const p = planOf(two); assert.equal(p.storeys, 2); assert.deepEqual(p.rooms.map((r) => r.storey).sort(), [0, 0, 1, 1]); assert.ok(Math.abs(p.levels[1].y - 2.8) < 0.03); assert.ok(Math.abs(p.ceiling - 2.5) < 0.06); assert.equal(new Set(p.rooms.map((r) => r.id)).size, 4);
});

test('an attic under a sloping roof is no storey', () => {
  const A = [-0.4, 5.4, -0.4], B = [8.4, 5.4, -0.4], C = [8.4, 5.4, 6.4], D = [-0.4, 5.4, 6.4], E = [-0.4, 8, 3], G = [8.4, 8, 3], roof = [[A, B, G], [A, G, E], [C, D, E], [C, E, G], [D, A, E], [B, C, G]].flat(2);
  assert.equal(storeys(new Float32Array([...two, ...roof])).length, 2);
});

test('what the file says about a room is used: its name and its area, only inside that room', () => {
  const p = planOf(one, [{ ...tells('floor', { room: 'kitchen', ha_area: 'kok' }), x: 2, y: 0, z: 3 }, { ...tells('Room_Living_room.001'), x: 6.5, y: 0, z: 3 }, { ...tells('Room_Garden'), x: 15, y: 0, z: 3 }, { ...tells('lamp', { ha_entity: 'light.a' }), x: 2, y: 2, z: 3 }]);
  assert.deepEqual(p.rooms.map((r) => [r.nameLabel, r.area_id]), [['Kitchen', 'kok'], ['Living room', undefined]]); assert.equal(p.lights.length, 1);
  assert.equal(tells('Wall.003').room, ''); assert.equal(tells('Floor.001').room, ''); assert.equal(tells('x', { ha_entity: '<img>' }).ent, ''); assert.equal(tells('x', { ha_area: '../a' }).area, '');
});

test('an open shape, no shape and an endless one give no rooms and no error', () => {
  assert.deepEqual(closed([]), []); assert.deepEqual(closed([[0, 0, 5, 0], [5, 0, 5, 5]]), []); assert.deepEqual(closed([[0, 0, 1e5, 0], [0, 1, 1e5, 1e5]]), []); assert.deepEqual(planOf(new Float32Array(0)).rooms, []); assert.deepEqual(planOf(new Float32Array(box([0, 0, 0, 1, 1, 1]))).rooms, []); assert.equal(slice(one, 50).length, 0);
});

test('centimetres, millimetres, inches and feet are understood by the height of the house', () => { assert.deepEqual([6, 600, 6000, 236, 30].map(unit), [1, 0.01, 0.001, 0.0254, 0.3048]); assert.equal(unit(0), 1); });

test('roof and ceiling lamps are put away, a sofa stays whole, walls are cut', () => {
  const L = [{ y: 0, h: 2.5 }, { y: 2.8, h: 2.5 }]; assert.equal(pile([0, 5.2, 0, 8, 8, 6], L), 't'); assert.equal(pile([1, 0, 1, 3, 0.8, 2], L), 's0'); assert.equal(pile([1, 2.8, 1, 3, 3.6, 2], L), 's1'); assert.equal(pile([0, 0, 0, 8, 2.5, 0.3], L), 'c'); assert.equal(pile([0, -3, 0, 8, 6, 6], L), 'c');
});

test('the drawing keeps the model, hides what was drawn, and refuses a file name from outside', async () => {
  const p = planOf(one), shell = { file: 'glb_abcdef12.glb', x: 0, y: 0, z: 0, top: 2.7, levels: p.levels }, plan = normPlan({ use: true, wallList: p.walls, room: p.rooms, roof: 'gableRoof', shell });
  assert.deepEqual(planForm(planToStorage(plan)).shell, plan.shell); assert.equal(normPlan({ shell: { ...shell, file: '../../x.glb' } }).shell, undefined); assert.equal(normPlan({ shell: { ...shell, levels: [] } }).shell, undefined);
  const d = await buildHouseEverything(plan); assert.equal(d.room.length, 2); assert.ok(d.object.length > 4); assert.ok(d.object.every((o) => o.n === 'ground_plot' || o.d.every((q) => q.m === 'shell'))); assert.ok(d.material.shell.hide); assert.ok(!d.object.some((o) => /^(tak|sockel)_/.test(o.n))); assert.equal(d.shell.walls.length, 5);
  const w = d.shell.walls[0], mid = p.walls[0]; assert.ok(Math.abs(w[0] - mid.a[0] - d.shell.x) < 1e-6, 'the model moves with the drawing');
  assert.equal((await buildHouseEverything({ ...plan, shell: undefined })).shell, undefined);
});

test('a room keeps its storey and its height above the floor when the drawing is saved, and what was saved wrong is mended', () => {
  const p = normPlan({ storeys: 2, bodyList: [{ id: 'k1', storeys: 2 }], wallList: [{ a: [0, 0], b: [4, 0], storey: 1 }], room: [{ id: 'a', p: [[0, 0], [4, 0], [4, 4]], storey: 1, floor: 0.3 }, { id: 'b', p: [[0, 0], [4, 0], [4, 4]], storey: 0 }] }), s = planToStorage(p);
  assert.deepEqual(s.rooms.map((r) => [r.floor, r.base]), [[1, 0.3], [0, undefined]]); assert.deepEqual(planForm(s), p);
  const old = { ...s, rooms: s.rooms.map(({ floor, base, ...r }) => ({ ...r, base: floor })) }; assert.deepEqual(planForm(old).room.map((r) => r.storey), [1, 0]); assert.equal(planForm({ ...s, rooms: [{ ...s.rooms[0], floor: undefined, base: 0.5 }] }).room[0].floor, 0.5);
});

test('a packed file says how to unpack it', () => { assert.match(refusal(new Error('THREE.GLTFLoader: No DRACOLoader instance provided.')), /without compression/); assert.equal(refusal(new Error('x')), 'x'); });
