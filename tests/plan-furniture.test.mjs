/* Furniture in a drawing from an assistant: a right answer gives no notes, a careless one is put right, and what is wrong is told with its name and its room and never stops the house. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
globalThis.self ??= globalThis; globalThis.location ??= { search: '' };
const base = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url), load = (n) => import(new URL(n, base));
const { check, told, english, reply } = await load('plan-check.js'), { KINDS, places, place, picture } = await load('plan-furniture.js'), K = await load('kit.js');
const { planForm } = await load('planbuild-format.js'), { planMode, buildHouseEverything } = await load('planbuild.js');
const types = await K.types(async (p) => JSON.parse(await readFile(new URL(p, base), 'utf8'))), kinds = { types, shelves: K.SHELVES };
// Living room 6 x 8 and a bedroom 4 x 8, walls 0.2 thick. The front door is in the wall at the bottom, 3 m from the left.
const good = () => ({ v: 2, name: 'Test', bodies: [{ id: 'k1', floors: 1, ceiling: 2.5, roof: { shape: 'gable' } }],
  walls: [['n', 0, 0, 10, 0], ['e', 10, 0, 10, 8], ['s', 10, 8, 0, 8], ['w', 0, 8, 0, 0], ['m', 6, 0, 6, 8]].map(([id, a, b, c, d]) => ({ id, a: [a, b], b: [c, d], t: 0.2, floor: 0 })),
  rooms: [{ id: 'living', name: 'Living room', p: [[0, 0], [6, 0], [6, 8], [0, 8]], floor: 0 }, { id: 'bed', name: 'Bedroom', p: [[6, 0], [10, 0], [10, 8], [6, 8]], floor: 0 }],
  openings: [{ id: 'front', wall: 's', type: 'door', pos: 7, width: 1 }, { id: 'view', wall: 'n', type: 'window', pos: 3, width: 1.6, height: 1.2, sill: 0.9 }] });
const set = () => [
  { type: 'sofa', x: 3, y: 0.6, floor: 0, facing: 'down', w: 2.2, d: 0.9 }, { type: 'rug', x: 3, y: 1.8, floor: 0 }, { type: 'coffeeTable', x: 3, y: 1.7, floor: 0 },
  { type: 'diningTable', x: 1.6, y: 5, floor: 0, w: 1.8, d: 0.9 }, { type: 'chair', x: 1.6, y: 4.4, floor: 0, facing: 'down' }, { type: 'chair', x: 1.6, y: 5.6, floor: 0, facing: 'up' },
  { type: 'bed', x: 8.85, y: 3, floor: 0, facing: 'left', w: 1.6, d: 2.1 }, { type: 'wardrobe', x: 8, y: 7.6, floor: 0, facing: 'up' }];
const run = (rows, change = (d) => d, more = {}) => { const d = good(); if (rows) d.furniture = rows; const r = check(JSON.stringify(change(d) || d), { kinds, ...more }); return { ...r, F: told(r.fixed, english), W: told(r.error ? [r.error] : r.wrong, english), L: (r.furniture || []).map((f) => [f.type, f.x, f.z, f.aimDir]) }; };
const one = (row, change) => run([row], change);

test('a right answer gives no notes, and the front of each thing looks the way it was said', () => {
  const r = run(set()); assert.deepEqual([r.F, r.W], [[], []]);
  assert.deepEqual(r.L, [['sofa', 3, 0.6, 0], ['rug', 3, 1.8, 0], ['coffeeTable', 3, 1.7, 0], ['diningTable', 1.6, 5, 0], ['chair', 1.6, 4.4, 0], ['chair', 1.6, 5.6, 180], ['bed', 8.85, 3, 270], ['wardrobe', 8, 7.6, 180]]);
  assert.deepEqual(r.furniture[0].m, [220, 90, 80]); assert.deepEqual(r.furniture[7].m, types.wardrobe.m, 'the usual size when none is given');
  assert.equal(one({ type: 'sofa', x: 3, y: 4, facing: 'right' }).furniture[0].aimDir, 90); assert.equal(one({ type: 'sofa', x: 3, y: 4, facing: 0 }).furniture[0].aimDir, 180);
});
test('a drawing without furniture is the same as before, byte for byte', () => {
  const now = JSON.stringify(check(JSON.stringify(good()), {})), of = (r) => JSON.stringify(r.plan);
  assert.equal(JSON.stringify(check(JSON.stringify(good()), { kinds })), now); assert.ok(!('furniture' in JSON.parse(now)));
  for (const none of [[], {}]) assert.equal(JSON.stringify(run(none).plan), of(JSON.parse(now)));
  assert.equal(JSON.stringify(run([]).fixed) + JSON.stringify(run([]).wrong), '[][]');
  const r = run([5, null, { type: 'dragon', x: 1, y: 1 }, ...set(), { type: 'sofa', x: 50, y: 50 }]); assert.equal(of(r), of(JSON.parse(now)), 'and wrong furniture never touches the house');
});
test('a careless answer in centimetres, with other words, gives the same furniture', () => {
  const r = run(null, (d) => {
    for (const w of d.walls) { w.a = w.a.map((v) => v * 100); w.b = w.b.map((v) => v * 100); w.t *= 100; } for (const q of d.rooms) q.p = q.p.map((c) => c.map((v) => v * 100)); for (const o of d.openings) for (const k of ['pos', 'width', 'height', 'sill']) if (o[k]) o[k] *= 100;
    d.items = [{ kind: 'Couch', position: { x: 300, y: 60 }, level: 0, faces: 'South', width: 220, depth: 90 }, { kind: 'area rug', position: [300, 180] }, { kind: 'coffee table', position: [300, 170] }, { kind: 'dining table', position: [160, 500], width: '180 cm', depth: '0,9 m' },
      { kind: 'dining chair', position: [160, 440], rotation: 0 }, { kind: 'chair', position: [160, 560], rotation: 180 }, { kind: 'double bed', position: [885, 300], faces: 'west', width: 210, depth: 160 }, { kind: 'closet', position: [800, 760], faces: 'top' }];
  });
  assert.deepEqual(r.W, []); assert.deepEqual(r.L, run(set()).L); assert.deepEqual(r.furniture.map((f) => f.m), run(set()).furniture.map((f) => f.m));
  const F = r.F.join('|'); assert.match(F, /furniture: kind is called type/); assert.match(F, /no furniture called Couch\. The nearest one was used: Sofa/); assert.match(F, /w is now along the back: Double bed|w is now along the back: Bed in Bedroom/);
});
test('points in another unit than the walls, {x1 … y2}, a list for each room, and in the rooms themselves', () => {
  const cm = run(set().map((q) => ({ ...q, x: q.x * 100, y: q.y * 100 }))); assert.deepEqual(cm.L, run(set()).L); assert.match(cm.F[0], /another unit than the walls/);
  const small = run(set(), (d) => { for (const w of d.walls) { w.a = w.a.map((v) => v * 100); w.b = w.b.map((v) => v * 100); } for (const q of d.rooms) q.p = q.p.map((c) => c.map((v) => v * 100)); }); assert.deepEqual(small.L, run(set()).L);
  assert.deepEqual(one({ type: 'sofa', x1: 1.9, y1: 0.15, x2: 4.1, y2: 1.05, facing: 'down' }).L, [['sofa', 3, 0.6, 0]]); assert.deepEqual(run({ 'Living room': [set()[0]] }).L, [['sofa', 3, 0.6, 0]]);
  const { floor, ...sofa } = set()[0]; assert.deepEqual(run(null, (d) => { d.rooms[0].furniture = [sofa]; }).L, [['sofa', 3, 0.6, 0]]);
  assert.deepEqual(one({ type: 'sofa', x: 3, y: 0.6, facing: 'down', length: 2.4, width: 0.95 }).furniture[0].m, [240, 95, 80]);
  const far = run(set().map((q) => ({ ...q, x: q.x + 500 })), (d) => { for (const w of d.walls) { w.a[0] += 500; w.b[0] += 500; } for (const q of d.rooms) for (const c of q.p) c[0] += 500; }); assert.deepEqual(far.L, run(set()).L, 'a house far from 0, 0 is moved with its furniture');
});
test('floors: counted from 1, from the room, and missing', () => {
  const two = (from) => (d) => { for (const x of [...d.walls, ...d.rooms]) x.floor = from; d.walls.push({ id: 'u', a: [0, 0], b: [10, 0], t: 0.2, floor: from + 1 }); d.rooms.push({ id: 'attic', name: 'Attic', p: [[0, 0], [10, 0], [10, 8], [0, 8]], floor: from + 1 }); };
  assert.deepEqual(run([{ type: 'bed', x: 3, y: 4, floor: 2, facing: 'down' }], two(1)).furniture.map((f) => f.storey), [1]); assert.equal(run([{ type: 'bed', x: 3, y: 4, room: 'Attic', facing: 'down' }], two(0)).furniture[0].storey, 1);
  const r = run([{ type: 'bed', x: 3, y: 4, facing: 'down' }], two(0)); assert.equal(r.furniture[0].storey, 0); assert.match(r.F.join(), /Bed has no floor\. It was put on floor 0/);
  assert.match(run([{ type: 'bed', x: 3, y: 4, floor: 3 }], two(0)).W.join(), /Bed: its point, 3, 4, is in no room on floor 3\. It was left out/);
});
test('an unknown kind: the nearest one and which, or left out and said', () => {
  const r = one({ type: 'refrigerator', x: 1, y: 4, facing: 'right' }); assert.equal(r.furniture[0].type, 'fridge'); assert.match(r.F[0], /no furniture called refrigerator\. The nearest one was used: Fridge/);
  assert.equal(one({ type: 'sofaa', x: 3, y: 4, facing: 'up' }).furniture[0].type, 'sofa'); assert.equal(one({ type: 'soffa', x: 3, y: 4, facing: 'up' }).furniture[0].type, 'sofa');
  const w = run([{ type: 'quantum flux', x: 3, y: 4 }, { x: 3, y: 4 }, { type: 'sofa' }, 7]); assert.deepEqual(w.furniture, []);
  assert.deepEqual(w.W.sort(), ['Furniture number 2 has no type.', 'Furniture number 4 is not an object with a type and a point.', 'Sofa: it needs a point, x and y.', 'There is no furniture called quantum flux. It was left out.']);
});
test('outside a room, in a wall, in front of a door and in another piece: told with the piece and the room, and the house is there', () => {
  const W = (...rows) => { const r = run(rows); assert.equal(r.error, undefined); assert.equal(r.count.walls, 5); return r.W.join(' | '); };
  assert.equal(W({ type: 'sofa', x: 14, y: 3, facing: 'up' }), 'Sofa: its point, 14, 3, is in no room. It was left out.');
  assert.equal(W({ type: 'bed', x: 5.4, y: 4, facing: 'left', w: 1.6, d: 2.1 }), 'Bed in Living room stands in wall m. x and y are its middle.');
  assert.equal(W({ type: 'dresser', x: 3, y: 7.6, facing: 'up' }), 'Chest of drawers in Living room stands in front of door front.'.replace('Chest of drawers', types.dresser.nameLabel));
  assert.equal(W({ type: 'sofa', x: 3, y: 3, facing: 'down' }, { type: 'armchair', x: 3.5, y: 3.3, facing: 'up' }), 'Armchair in Living room stands in Sofa in Living room.');
  assert.match(W({ type: 'sofa', x: 3, y: 0.6, facing: 'up' }), /Sofa in Living room has its front against the wall/); assert.match(W({ type: 'mirror', x: 3, y: 4, facing: 'up' }), /Mirror in Living room hangs on a wall, but there is no wall behind it/);
  assert.match(W({ type: 'bed', room: 'Bedroom', x: 3, y: 4, facing: 'down' }), /Bed: it should be in Bedroom, but its point is in Living room/); assert.match(W({ type: 'sofa', x: 3, y: 4, facing: 'sideways' }), /Sofa: sideways is not a word for facing\. Use one of: up, right, down, left/);
  assert.match(W({ type: 'armchair', x: 1, y: 4, facing: 'right' }, { type: 'armchair', x: 1, y: 6, facing: 'right' }, { type: 'fridge', x: 1.1, y: 6.1, facing: 'right' }), /stands in Armchair 2 in Living room/, 'the second one of two');
  assert.match(reply(run([{ type: 'sofa', x: 14, y: 3 }])), /- Sofa: its point, 14, 3/);
});
test('what belongs together is not a fault', () => {
  const free = (...rows) => { const r = run(rows); assert.deepEqual(r.W, []); };
  free({ type: 'cornerSofaLeft', x: 1.6, y: 1.2, facing: 'down' }, { type: 'coffeeTable', x: 2.2, y: 1.9, facing: 'down', w: 0.9, d: 0.5 }, { type: 'rug', x: 2, y: 1.8 });
  free({ type: 'baseCabinet', x: 1, y: 0.4, facing: 'down' }, { type: 'wallCabinet', x: 1, y: 0.3, facing: 'down' }, { type: 'desk', x: 4, y: 4 }, { type: 'officechair', x: 4, y: 4.4 }); free({ type: 'tvBench', x: 0.3, y: 4, facing: 'right' }, { type: 'tv', x: 0.3, y: 4, facing: 'right' });
  assert.match(run([{ type: 'cornerSofaRight', x: 1.6, y: 1.2, facing: 'down' }, { type: 'coffeeTable', x: 2.6, y: 1.9, facing: 'down' }]).W.join(), /stands in Corner sofa/i, 'the arm of an L is not free');
});
test('drawn to the middle of the wall it is moved to the inside, and without a direction it has its back to the wall', () => {
  const r = one({ type: 'sofa', x: 0.45, y: 4, facing: 'right', d: 0.9 }); assert.deepEqual([r.L[0], r.W], [['sofa', 0.55, 4, 90], []]); assert.deepEqual(r.F, ['Moved to the inside of the wall, at most 10 cm: Sofa in Living room.']);
  const g = run([{ type: 'bed', x: 8.85, y: 3 }, { type: 'mirror', x: 6, y: 5, facing: 'right' }, { type: 'sofa', x: 3, y: 4 }]); assert.deepEqual(g.L.map((l) => l[3]), [270, 90, 0]); assert.match(g.F.join('|'), /backs to the nearest wall: Bed in Bedroom/); assert.match(g.F.join('|'), /no wall is near\. They look down the page: Sofa in Living room/);
  assert.ok(g.furniture[1].x > 6.1 && g.furniture[1].x < 6.14, 'the mirror hangs on the side it looks to');
});
test('without the catalogue it is said, and nothing of any kind throws', () => {
  assert.match(told(check(JSON.stringify({ ...good(), furniture: set() }), {}).wrong, english).join(), /The furniture was not read/);
  for (const junk of [null, 5, 'x', [], {}, [null], NaN, true]) { assert.ok(run(junk)); for (const k of ['type', 'name', 'x', 'y', 'floor', 'facing', 'rotation', 'w', 'd', 'h', 'length', 'size', 'position', 'room']) assert.ok(one({ type: 'sofa', x: 3, y: 4, [k]: junk }), k); }
  assert.match(run(Array.from({ length: 305 }, () => ({ type: 'rug', x: 3, y: 3 }))).W.join(), /305 pieces of furniture\. The first 300/);
});
test('the person reads the names in their own language, the assistant in English', () => {
  const sv = (s, v = {}) => english({ Sofa: 'Soffa', '{a} in {b}': '{a} i {b}', '{a} stands in wall {b}. x and y are its middle.': '{a} står i väggen {b}.' }[s] || s, v);
  const r = one({ type: 'sofa', x: 6, y: 6.5, w: 3, facing: 'down' }); assert.equal(told(r.wrong, sv)[0], 'Soffa i ' + (r.W[0].includes('Bedroom') ? 'Bedroom' : 'Living room') + ' står i väggen m.'); assert.match(r.W[0], /^Sofa in /);
});

const card = (store) => ({ _others: async (k, f) => { assert.equal(k, 'sg_foremal'); f(store); return store; }, _error(a, e) { throw e; } }), from = (r) => ({ list: r.furniture, walls: new Set(r.plan.wallList.map((w) => JSON.stringify([w.a, w.b]))) });
test('saved as furniture somebody has put there: on the floor of its storey, on the bench, on the wall', async () => {
  const r = run([...set(), { type: 'tvBench', x: 3, y: 7.5, facing: 'up' }, { type: 'tv', name: 'Big TV', x: 3, y: 7.5, facing: 'up' }, { type: 'wallCabinet', x: 0.3, y: 3, facing: 'right' }]), plan = r.plan, store = {}, { dx, dz } = planMode(plan);
  assert.equal(await place(card(store), plan, from(r)), 'Pieces of furniture placed: 11.'); const L = Object.entries(store), of = (t) => L.find(([, f]) => f.type === t)[1];
  assert.equal(L.length, 11); for (const [id, f] of L) assert.equal(K.validItems(id, f), true); assert.deepEqual(Object.keys(K.normLayer(store)).length, 11);
  assert.ok(Math.abs(of('sofa').x - 3 - dx) < 0.006 && Math.abs(of('sofa').z - 0.6 - dz) < 0.006); assert.equal(of('sofa').y, 0.04); assert.equal(of('tv').y, 0.49); assert.equal(of('tv').nameLabel, 'Big TV'); assert.equal(of('wallCabinet').y, 1.44); assert.equal(of('sofa').nameLabel, 'Sofa');
  const d = await buildHouseEverything(plan), { roomAt, floorTop } = await load('room-at.js'), room = roomAt(d.room, of('bed').x, of('bed').z); assert.equal(room.nameLabel, 'Bedroom'); assert.ok(Math.abs(floorTop(d, room) - of('bed').y) < 0.011, `the floor is at ${floorTop(d, room)}`);
});
test('furniture that is there already is never moved, changed or taken away', async () => {
  const r = run(set()), plan = r.plan, store = {}; await place(card(store), plan, from(r)); const copy = structuredClone(store);
  assert.equal(await place(card(store), plan, from(r)), 'Left out, because something of yours stands there: 8.'); assert.deepEqual(store, copy, 'the same answer twice does not give everything twice');
  const { dx, dz } = planMode(plan), mine = { fm_mine1: { type: 'piano', nameLabel: 'My piano', x: 3 + dx, z: 0.6 + dz, y: 0.04, aimDir: 0, m: [150, 60, 120], f: ['#111111'] }, sofa_in_the_model: { hidden: true } }, before = structuredClone(mine);
  assert.equal(await place(card(mine), plan, from(r)), 'Pieces of furniture placed: 7. Left out, because something of yours stands there: 1.'); assert.deepEqual({ fm_mine1: mine.fm_mine1, sofa_in_the_model: mine.sofa_in_the_model }, before); assert.ok(!Object.values(mine).some((f) => f.type === 'sofa'));
  const other = planForm({ ...good(), walls: good().walls.map((w) => ({ ...w, a: [w.a[0], w.a[1] + 1] })) }); assert.deepEqual(places(other, from(r), {}, K).fresh, {}, 'undone or drawn over: nothing is placed in another house');
});
test('the picture has a box for each piece on its own floor', () => {
  const r = run(set()); assert.equal((picture(r.furniture, 0).match(/<polygon/g) || []).length, 8); assert.equal(picture(r.furniture, 1), ''); assert.match(picture(r.furniture, 0), /points="1\.9,0\.15 4\.1,0\.15 4\.1,1\.05 1\.9,1\.05"/);
});
test('the list the assistant gets: kinds that are there, with the sizes of the catalogue', () => {
  const l = KINDS.split(',').map((s) => s.trim().split(' ')); assert.ok(l.length >= 40 && l.length <= 60, `${l.length} kinds`); assert.equal(new Set(l.map((q) => q[0])).size, l.length);
  for (const [id, size] of l) { assert.ok(types[id], id); const [w, d] = size.split('x').map(Number); assert.ok(Math.abs(w * 100 - types[id].m[0]) <= 0.51 && Math.abs(d * 100 - types[id].m[1]) <= 0.51, `${id} ${size}, the catalogue has ${types[id].m}`); }
});
test('what hangs from the ceiling is at the ceiling, also what has its own height there', () => {
  const plan = planForm(good()), from = (type) => ({ list: [{ type, name: type, m: types[type].m.slice(), x: 3, z: 4, storey: 0, aimDir: 0 }], walls: new Set(plan.wallList.map((w) => JSON.stringify([w.a, w.b]))) });
  for (const type of Object.keys(types).filter((t) => types[t].modeKey === 'roof')) {
    const [f] = Object.values(places(plan, from(type), {}, K).fresh); assert.ok(f, type);
    if (types[type].upDrawn === undefined) assert.ok(f.y < 0.1, `${type}: the drawing itself hangs it, y ${f.y}`);
    else assert.ok(Math.abs(f.y + types[type].m[2] / 100 - 2.5) < 0.011, `${type} ends at ${f.y + types[type].m[2] / 100} m`);
  }
});
test('the smoke detectors of the example homes are under the ceiling', async () => {
  for (const n of ['show-home', 'villa-1-storey', 'flat-2-rooms', 'flat-two-levels']) {
    const d = JSON.parse(await readFile(new URL(`../custom_components/windowlit/www/windowlit/demo_homes/${n}.json`, import.meta.url), 'utf8'));
    for (const f of (d.furniture || []).filter((q) => q.type === 'smokeAlarm')) assert.ok([0, 2.8].some((floor) => Math.abs(f.y + f.m[2] / 100 - floor - d.ceilHeight) < 0.02), `${n}: ${f.name} at ${f.y}`);
  }
});
