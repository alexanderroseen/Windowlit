import test from 'node:test'; import assert from 'node:assert/strict';
const base = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url);
const { normPlan, buildHouse, buildHouseEverything } = await import(new URL('planbuild.js', base)), { tallLimit, through } = await import(new URL('tall-windows.js', base));
const { planToStorage, planForm } = await import(new URL('planbuild-format.js', base));

/* A house of 8 x 6 m on two floors. Downstairs it is one room. Upstairs there is a loft over the half to the west, and the other half is open up to the roof. */
const box = (s, pre) => [[[0, 0], [8, 0]], [[8, 0], [8, 6]], [[8, 6], [0, 6]], [[0, 6], [0, 0]]].map(([a, b], i) => ({ id: pre + i, a, b, t: 0.2, storey: s }));
const LOFT = (openings = [], more = {}) => ({ use: true, ceilHeight: 2.4, storeys: 2, roof: 'gableRoof', ridge: 'x', wallList: [...box(0, 'n'), ...box(1, 'u')],
  room: [{ id: 'hall', nameLabel: 'Hall', p: [[0, 0], [8, 0], [8, 6], [0, 6]], storey: 0 }, { id: 'loft', nameLabel: 'Loft', p: [[0, 0], [4, 0], [4, 6], [0, 6]], storey: 1 }], openings, ...more });
const win = (more = {}) => ({ id: 'w', wall: 'n0', type: 'windowPane', pos: 6, width: 1.6, height: 4, sill: 0.4, ...more });
const size = (plan, id = 'w') => { const o = normPlan(plan).openings.find((x) => x.id === id); return [o.sill, o.height]; };
const why = (plan) => { const p = normPlan(plan), o = p.openings.find((x) => x.id === 'w'); return tallLimit(p, o, p.wallList.find((w) => w.id === o.wall)).why; };
const ys = (parts) => { const y = parts.flatMap((q) => q.p.filter((_, i) => i % 3 === 1)); return [Math.min(...y), Math.max(...y)]; };
const obj = (d, n) => d.object.find((o) => o.n === n);
/** Is there anything of a wall at a point s metres along the north wall and y cm up? Its pieces are boxes. */
const solid = (d, n, x, y) => obj(d, n).d.some((q) => { const X = q.p.filter((_, i) => !(i % 3)), [a, b] = ys([q]); return Math.min(...X) < x && Math.max(...X) > x && a < y && b > y; });
const X = async (plan) => { const d = await buildHouseEverything(plan), v = obj(d, 'vagg_n0').d.flatMap((q) => q.p.filter((_, i) => !(i % 3))); d.x0 = Math.min(...v) + 10; return d; };

test('beside a loft a window goes up to the ceiling of the open room, under the loft it stops as it always has', () => {
  assert.deepEqual(size(LOFT([win()])), [0.4, 4]); assert.deepEqual(size(LOFT([win({ height: 9 })])), [0, 5.05], 'five centimetres under the ceiling of the floor above, 2.4 + 0.3 + 2.4');
  assert.deepEqual(size(LOFT([win({ pos: 2 })])), [0, 2.35]); assert.equal(why(LOFT([win({ pos: 2 })])), 'room');
  assert.deepEqual(size(LOFT([win({ pos: 4 })])), [0, 2.35], 'half under the loft');
  for (const type of ['door', 'slidingDoor', 'garageDoor']) assert.deepEqual(size(LOFT([win({ type })])), [0, 2.35], type);
  for (const type of ['windowPane', 'glazing']) assert.deepEqual(size(LOFT([win({ type })])), [0.4, 4], type);
});
test('in a house of three floors it goes as far up as the room is open over all of the window', () => {
  const three = (pos) => { const p = LOFT([win({ pos, height: 9 })], { storeys: 3 }); p.wallList.push(...box(2, 't')); p.room = [p.room[0], { id: 'high', p: [[0, 0], [4, 0], [4, 6], [0, 6]], storey: 2 }]; return p; };
  assert.deepEqual([6, 2, 4, 4.5].map((x) => size(three(x))[1]), [7.75, 5.05, 5.05, 5.05]);
});
test('a wall above that stands a little to the side is not the same wall', () => {
  const p = LOFT([win()]); p.wallList[4] = { ...p.wallList[4], a: [0, -0.1], b: [8, -0.1] }; p.wallList[5] = { ...p.wallList[5], a: [8, -0.1] }; p.wallList[7] = { ...p.wallList[7], b: [0, -0.1] }; assert.deepEqual(size(p), [0, 2.35]); assert.equal(why(p), 'wall');
  const q = LOFT([win()]); q.wallList[4] = { ...q.wallList[4], b: [6, 0] }; q.wallList.push({ id: 'u9', a: [6, -0.1], b: [8, -0.1], t: 0.2, storey: 1 }); assert.deepEqual(size(q), [0, 2.35], 'half of it');
});
test('a wall upstairs that only ends at the wall is not in the way, nor is a door in it', () => {
  const p = LOFT([win(), { id: 'd', wall: 'x', type: 'door', pos: 1, width: 0.8, height: 2 }]); p.wallList.push({ id: 'x', a: [6, 2], b: [6, 0], t: 0.1, storey: 1 }); assert.deepEqual(size(p), [0.4, 4]); assert.deepEqual([...through(normPlan(p)).keys()], ['u0']);
});
test('a high ceiling of its own does not help under a floor', () => { const p = LOFT([win({ pos: 2 })], { roof: 'flat' }); p.room[0].ceilHeight = 4; p.wallList = p.wallList.filter((w) => w.id !== 'u0'); assert.deepEqual(size(p), [0, 2.35]); });
test('it begins under the ceiling of its own floor', () => { assert.deepEqual(size(LOFT([win({ sill: 2.5, height: 2 })])), [2.1, 2]); });
test('a wall that is not straight above, and one with a window of its own there, stop it, and say so', () => {
  const p = LOFT([win()]); p.wallList[4] = { ...p.wallList[4], a: [0, 1], b: [8, 1] }; p.wallList[5] = { ...p.wallList[5], a: [8, 1] }; p.wallList[7] = { ...p.wallList[7], b: [0, 1] };
  assert.deepEqual(size(p), [0, 2.35]);
  const q = LOFT([win(), { id: 'u', wall: 'u0', type: 'windowPane', pos: 6.5, width: 1, height: 1, sill: 1 }]); assert.deepEqual(size(q), [0, 2.35]); assert.equal(why(q), 'opening'); assert.deepEqual(size(q, 'u'), [1, 1], 'the other one is as it was');
  assert.deepEqual(size(LOFT([win(), { id: 'u', wall: 'u0', type: 'windowPane', pos: 2, width: 1, height: 1, sill: 1 }])), [0.4, 4], 'beside it is fine');
});
test('a wall above that is drawn the other way, and in two pieces, has the same hole', () => {
  const p = LOFT([win()]); p.wallList[4] = { id: 'u0', a: [6.2, 0], b: [0, 0], t: 0.2, storey: 1 }; p.wallList.push({ id: 'u9', a: [6.2, 0], b: [8, 0], t: 0.2, storey: 1 });
  const n = normPlan(p); assert.deepEqual(size(p), [0.4, 4]); const T = through(n);
  assert.deepEqual([T.get('u0')[0].s0, T.get('u0')[0].s1, T.get('u9')[0].s0, T.get('u9')[0].s1].map((v) => Math.round(v * 100) / 100), [0, 1, 0, 0.6]); assert.equal(Math.round(T.get('u0')[0].y1 * 100), 170);
});
test('a room of double height in a house of one floor goes by its own ceiling, but not where a sloping roof cuts it', () => {
  const one = (roof) => ({ use: true, ceilHeight: 2.4, storeys: 1, roof, wallList: box(0, 'n'), room: [{ id: 'hall', p: [[0, 0], [8, 0], [8, 6], [0, 6]], storey: 0, ceilHeight: 4 }], openings: [win({ height: 3.2 })] });
  assert.deepEqual(size(one('flat')), [0.4, 3.2]); assert.deepEqual(size(one('gableRoof')), [0, 2.35]); assert.deepEqual(size({ ...one('flat'), room: [] }), [0, 2.35], 'no room, no window like that');
});
test('the heights of the floors count, and so does an apartment on two levels', () => {
  const p = LOFT([win({ height: 9 })], { bodyList: [{ id: 'k1', ceilHeight: 2.4, storeys: 2, ceilings: [2.8, 2.2] }] }); assert.deepEqual(size(p), [0, 5.25]);
  assert.deepEqual(size(LOFT([win()], { building: { type: 'apartment', tr: 2 } })), [0.4, 4]);
});
test('a cellar under it changes nothing, and in the second building it goes by the heights there', () => {
  const p = LOFT([win()], { bodyList: [{ id: 'k1', ceilHeight: 2.4, storeys: 2, floor: -2.7 }] }); assert.deepEqual(size(p), [0.4, 4]);
  const two = LOFT([win({ height: 9 })]); for (const x of [...two.wallList, ...two.room]) x.body = 'k2'; two.bodyList = [{ id: 'k1', ceilHeight: 2.4, storeys: 1 }, { id: 'k2', ceilHeight: 3, storeys: 2, roof: { form: 'flat' } }];
  assert.deepEqual(size(two), [0, 6.25]);
});
test('it is the same after it has been saved and read, saving again changes nothing, and what an assistant writes can ask for it', () => {
  const file = { v: 2, use: true, bodies: [{ id: 'k1', ceiling: 2.4, ceilings: [2.4, 2.4], floors: 2, roof: { shape: 'gable' } }], walls: [...box(0, 'n'), ...box(1, 'u')].map(({ storey, ...w }) => ({ ...w, floor: storey })), openings: [{ id: 'w', wall: 'n0', type: 'window', pos: 6, width: 1.6, height: 4, sill: 0.4 }],
    rooms: [{ id: 'hall', name: 'Hall', floor: 0, p: [[0, 0], [8, 0], [8, 6], [0, 6]] }, { id: 'loft', name: 'Loft', floor: 1, p: [[0, 0], [4, 0], [4, 6], [0, 6]] }] };
  const copy = (x) => JSON.parse(JSON.stringify(x)), p = planForm(file), saved = copy(planToStorage(p)), back = planForm(copy(saved)); assert.deepEqual([saved.openings[0].sill, saved.openings[0].height], [0.4, 4]); assert.deepEqual(copy(back), copy(p)); assert.deepEqual(copy(planToStorage(back)), saved);
  const n = normPlan(LOFT([win()])); assert.deepEqual(copy(normPlan(copy(n))), copy(n));
});

test('the wall above has the same hole, down through the edge of the floor, and the wall is whole beside it', async () => {
  const d = await X(LOFT([win()])), at = (n, s, y) => solid(d, n, d.x0 + s * 100, y);
  for (const y of [50, 235]) assert.equal(at('vagg_n0', 6, y), false, 'below ' + y); for (const y of [245, 268, 280, 400, 435]) assert.equal(at('vagg_u0', 6, y), false, 'above ' + y);
  assert.equal(at('vagg_u0', 6, 445), true, 'over the window'); assert.equal(at('vagg_n0', 6, 30), true, 'under it'); for (const y of [245, 268, 280, 400]) for (const s of [5.1, 6.9]) assert.equal(at('vagg_u0', s, y), true, s + ' m, ' + y);
});
test('it is one window: one name, cut at the ceiling, and only what is over it goes away with the roof', async () => {
  const d = await X(LOFT([win({ ent: 'binary_sensor.w' })], { trim: { casing: 0.1, board: 0.2, ledge: true } })), g = obj(d, 'fonster_w').d; assert.equal(d.object.filter((o) => o.n === 'fonster_w').length, 1);
  assert.deepEqual(ys(g.filter((q) => !q.over)), [40, 240]); assert.deepEqual(ys(g.filter((q) => q.over)), [240, 439]); assert.ok(d.groups.wall.includes('fonster_w') && !d.groups.roof.includes('fonster_w'));
  const c = obj(d, 'vagg_foder_n0').d; assert.ok(ys(c.filter((q) => q.over))[1] > 445, 'the casing goes all the way round'); assert.ok(ys(c.filter((q) => !q.over))[1] <= 240); assert.ok(ys(obj(d, 'fonsterbrada_w').d)[1] < 60);
  assert.deepEqual(d.openingRooms.fonster_w.room, ['hall']); assert.deepEqual(d.room.find((r) => r.id === 'hall').windowPane, ['fonster_w']); assert.deepEqual(d.openings[0].object, ['fonster_w']);
});
test('a window with muntins and a frame of its own, and one with a shape, go up in one piece', async () => {
  for (const more of [{ type: 'glazing', muntins: [1, 3] }, { frame_colour: '#223344' }, { type: 'free', form: [[0, 0.4], [1.6, 0.4], [1.6, 3.4], [0.8, 4.4], [0, 3.4]] }]) {
    const d = await X(LOFT([win(more)])), all = d.object.filter((o) => /_w$/.test(o.n)).flatMap((o) => o.d); assert.ok(ys(all)[1] >= 438, JSON.stringify(more)); assert.ok(all.some((q) => q.over)); assert.ok(all.every((q) => q.over ? ys([q])[0] >= 239.9 : ys([q])[1] <= 240.1), 'nothing passes the ceiling uncut');
    if (more.type === 'free') { const at = (s, y) => solid(d, 'vagg_u0', d.x0 + s * 100, y); assert.equal(at(5.25, 435), true, 'the wall fills the corner over the slope'); assert.equal(at(6, 420), false); assert.ok(ys(obj(d, 'vagg_n0').d)[1] <= 240, 'and none of it is in the wall below'); }
  }
});
test('two of them in one wall, drawn from right to left, leave the wall whole between them, and the edge of the floor too', async () => {
  const d = await X(LOFT([win({ pos: 7, width: 1 }), { ...win({ pos: 5, width: 1 }), id: 'v' }])), at = (s, y) => solid(d, 'vagg_u0', d.x0 + s * 100, y); for (const y of [255, 300]) assert.deepEqual([4.2, 5, 6, 7, 7.7].map((s) => at(s, y)), [true, false, true, false, true], String(y));
});
test('a window that ends in the edge of the floor leaves the rest of the edge there', async () => {
  const d = await X(LOFT([win({ height: 2.15 })])), at = (y) => solid(d, 'vagg_u0', d.x0 + 600, y); assert.deepEqual(size(LOFT([win({ height: 2.15 })])), [0.4, 2.15]); assert.deepEqual([at(250), at(262), at(300)], [false, true, true]);
});
test('a sloping ceiling that comes further down than the window cuts it', async () => {
  const d = await X(LOFT([win({ height: 4.6 })], { bodyList: [{ id: 'k1', ceilHeight: 2.4, storeys: 2, roof: { form: 'gableRoof', slope: 40, ridge: 'x', knee: 1.2 } }], roofPitch: 40 })), top = ys(obj(d, 'fonster_w').d)[1]; assert.ok(top > 380 && top < 420, String(top));
});
test('the joints of the facade stop at the hole in both walls', async () => {
  const p = LOFT([win()]); for (const w of p.wallList) if (/0$/.test(w.id)) Object.assign(w, { facade: 'puts', joints: { step: 0.5 } }); const d = await X(p);
  for (const n of ['yta_fog_n0', 'yta_fog_u0']) for (const q of obj(d, n).d) { const xs = q.p.filter((_, i) => !(i % 3)), [y] = ys([q]); if (y > 45 && y < 435) assert.ok(Math.max(...xs) < d.x0 + 521 || Math.min(...xs) > d.x0 + 679, n + ' ' + y); }
});
test('a wall that a window is drawn in without the part that builds it stops at its own ceiling, and nothing breaks', () => { const d = buildHouse(LOFT([win()])); assert.equal(ys(obj(d, 'fonster_w').d)[1], 239); });
