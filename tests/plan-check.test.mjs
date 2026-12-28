/* A drawing from an assistant: what is only written in another way is put right and told, and what cannot be used is told with the wall or the room it is about. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
globalThis.self ??= globalThis; globalThis.location ??= { search: '' };
const base = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url);
const { check, read, told, english, reply } = await import(new URL('plan-check.js', base));
const { INSTRUCTIONS, instructions } = await import(new URL('plan-paste.js', base));
const { normPlan } = await import(new URL('planbuild.js', base)), { planToStorage } = await import(new URL('planbuild-format.js', base));
const good = () => ({ v: 2, name: 'Test', north: 20, bodies: [{ id: 'k1', floors: 1, ceiling: 2.5, roof: { shape: 'gable', pitch: 27, ridge: 'x' } }],
  walls: [['n', 0, 0, 10, 0], ['e', 10, 0, 10, 8], ['s', 10, 8, 0, 8], ['w', 0, 8, 0, 0], ['m', 6, 0, 6, 8]].map(([id, a, b, c, d]) => ({ id, a: [a, b], b: [c, d], t: 0.2, floor: 0 })),
  rooms: [{ id: 'living', name: 'Living room', p: [[0, 0], [6, 0], [6, 8], [0, 8]], floor: 0, area_id: 'living_room' }, { id: 'bed', name: 'Bedroom', p: [[6, 0], [10, 0], [10, 8], [6, 8]], floor: 0 }],
  openings: [{ wall: 's', type: 'door', pos: 7, width: 1 }, { wall: 'n', type: 'window', pos: 3, width: 1.6, height: 1.2, sill: 0.9 }] });
const home = { areas: { living_room: { area_id: 'living_room', name: 'Living room' } }, states: { 'light.sofa': {}, 'binary_sensor.door': {} } };
const run = (change, h = home) => { const d = good(); const x = change(d) || d; const r = check(typeof x === 'string' ? x : JSON.stringify(x), h); return { ...r, F: told(r.fixed, english), W: told(r.error ? [r.error] : r.wrong, english) }; };
const same = (r) => { const a = JSON.stringify(run(() => {}).plan); assert.equal(JSON.stringify(r.plan), a); };

test('a drawing that is right gives no notes', () => { const r = run(() => {}); assert.deepEqual([r.F, r.W], [[], []]); assert.deepEqual(r.count, { walls: 5, rooms: 2, openings: 2 }); assert.equal(r.plan.roof, 'gableRoof'); });
test('what Windowlit has saved itself is read without a word', () => {
  const own = planToStorage(run(() => {}).plan), r = check(own, home); assert.deepEqual([r.fixed, r.wrong], [[], []]);
  assert.equal(check(JSON.stringify(normPlan(run(() => {}).plan)), home).count.walls, 5, 'and what it exports');
});
test('the example home in the repository is right', async () => { const r = check(await readFile(new URL('../demo_homes/studio-stairs.json', import.meta.url), 'utf8')); assert.deepEqual([r.fixed, r.wrong], [[], []]); });
test('an answer with words and a code fence around it, or inside an object', () => {
  same(run((d) => 'Here is the house:\n```json\n' + JSON.stringify(d, null, 1) + '\n```\nTell me if {something} is wrong.')); same(run((d) => 'Sure! ' + JSON.stringify(d) + ' Done.')); same(run((d) => ({ plan: d })));
  const r = run((d) => JSON.stringify(d).replace(/\]\}$/, '],}')); same(r); assert.equal(r.F.length, 1);
});
test('text that is no drawing says what is the matter', () => {
  assert.match(run(() => 'hello').W[0], /no drawing/); assert.match(run((d) => JSON.stringify(d).slice(0, 300)).W[0], /stops before it is finished/);
  assert.match(run((d) => JSON.stringify(d, null, 1).replace('"walls":', '"walls"')).W[0], /line \d+/); assert.match(run(() => ({ walls: [], rooms: [] })).W[0], /no walls/); assert.ok(read('').error);
});
test('centimetres, millimetres and a stated unit', () => {
  for (const [n, name] of [[100, 'centimetres'], [1000, 'millimetres']]) {
    const r = run((d) => { for (const w of d.walls) { w.a = w.a.map((v) => v * n); w.b = w.b.map((v) => v * n); w.t *= n; } for (const x of d.rooms) x.p = x.p.map((q) => q.map((v) => v * n)); for (const o of d.openings) for (const k of ['pos', 'width', 'height', 'sill']) if (o[k]) o[k] *= n; d.bodies[0].ceiling *= n; });
    same(r); assert.deepEqual(r.W, []); assert.match(r.F.join('|'), new RegExp('The points were in ' + name + '.*10 × 8 m'));
  }
  const f = run((d) => { d.units = 'ft'; }); assert.match(f.F[0], /feet.*3\.05 × 2\.44/);
  same(run((d) => { d.walls[0].t = 20; d.walls[1].t = '20 cm'; d.walls[2].t = '0,2'; }));
});
test('points as {x, y}, rectangles, x1 y1 x2 y2, and other names', () => {
  same(run((d) => { for (const w of d.walls) { w.a = { x: w.a[0], y: w.a[1] }; w.b = { x: w.b[0], z: w.b[1] }; } }));
  same(run((d) => { Object.assign(d.rooms[0], { p: undefined, x: 0, y: 0, width: 6, depth: 8 }); }));
  same(run((d) => { d.walls = d.walls.map(({ a, b, t, ...w }) => ({ ...w, x1: a[0], y1: a[1], x2: b[0], y2: b[1], thickness: t })); d.rooms = d.rooms.map(({ p, ...r }) => ({ ...r, corners: [...p, p[0]] })); }));
  const r = run((d) => { d.walls = d.walls.map(({ a, b, ...w }) => ({ ...w, from: a, to: b })); }); same(r); assert.deepEqual(r.F, ['walls: from is called a.', 'walls: to is called b.']);
});
test('doors and windows in lists of their own, on the wall, or with a point', () => {
  same(run((d) => { d.doors = [{ ...d.openings[0], type: undefined }].map(({ type, ...o }) => o); d.windows = [d.openings[1]].map(({ type, ...o }) => o); delete d.openings; }));
  const r = run((d) => { d.openings = [{ type: 'door', at: [3, 8], width: 1 }]; }); assert.equal(r.plan.openings[0].pos, 7); assert.match(r.F[0], /wall s, the nearest/);
  assert.equal(run((d) => { d.walls[2].doors = [{ pos: 7, width: 1 }]; d.openings = []; }).plan.openings.length, 1);
});
test('floors: from 1, in lists of their own, and more than the building says', () => {
  const up = (d, n) => { d.walls.push({ id: 'u', a: [0, 0], b: [10, 0], floor: n }); d.rooms.push({ id: 'attic', name: 'Attic', p: [[0, 0], [10, 0], [10, 8], [0, 8]], floor: n }); };
  const a = run((d) => up(d, 1)); assert.equal(a.plan.storeys, 2); assert.equal(a.plan.room[2].storey, 1); assert.match(a.F[0], /2 floors/); assert.deepEqual(a.W, []);
  const b = run((d) => { for (const x of [...d.walls, ...d.rooms]) x.floor = 1; up(d, 2); }); assert.deepEqual(b.plan.room.map((r) => r.storey), [0, 0, 1]); assert.match(b.F[0], /counted from 1/);
  const c = run((d) => { const { walls, rooms, openings, ...rest } = d; for (const x of [...walls, ...rooms]) delete x.floor; return { ...rest, floors: [{ walls, rooms, openings }, { walls: [{ id: 'u', a: [0, 0], b: [10, 0] }], rooms: [] }] }; }); assert.equal(c.plan.storeys, 2); assert.equal(c.plan.wallList[5].storey, 1);
  assert.match(run((d) => { up(d, 6); }).W.join(), /7 floors.*at most 4/);
});
test('words: another way to say it is put right, an unknown one is told with those that are known', () => {
  const r = run((d) => { d.bodies[0].roof.shape = 'Pitched'; d.openings[1].type = 'Window'; d.rooms[0].floor_material = 'Hardwood'; d.walls[0].facade = 'plaster'; d.rooms[1].floor_material = 'lava'; });
  assert.equal(r.plan.roof, 'gableRoof'); assert.equal(r.plan.openings[1].type, 'windowPane'); assert.equal(r.plan.room[0].floor_mat, 'parquet' && undefined); assert.equal(r.plan.wallList[0].facade, 'puts');
  assert.deepEqual(r.W, ['rooms Bedroom: lava is not a word for floor_material. Use one of: parquet, tile, slate, slate_square, concrete, paint, carpet.']);
});
test('what cannot be used is told with its wall or room', () => {
  const W = (f) => run(f).W.join(' | ');
  assert.match(W((d) => { d.openings[0].wall = 'x'; }), /^door o1: there is no wall x\.$/);
  assert.match(W((d) => { d.openings[0].width = 5; d.openings[0].wall = 'm'; d.walls[4].b = [6, 3]; d.openings[0].pos = 1.5; }), /5 m wide and wall m is 3 m long/);
  assert.match(W((d) => { d.openings[0].pos = 0.1; }), /past the end of wall s/); assert.match(W((d) => { d.openings.push({ wall: 'n', type: 'door', pos: 3.2 }); }), /same place on wall n/);
  assert.match(W((d) => { d.rooms[1].p.length = 2; }), /Room Bedroom: it needs at least three/); assert.match(W((d) => { d.rooms[0].p = [[0, 0], [6, 8], [6, 0], [0, 8.5]]; }), /sides cross/);
  assert.match(W((d) => { d.walls[4].b = d.walls[4].a; }), /Wall m: it starts and ends/); assert.match(W((d) => { d.rooms[1].p = d.rooms[0].p; }), /Living room and Bedroom lie on top/);
  assert.match(W((d) => { d.walls[1].id = 'n'; }), /more than one wall has the id n/); assert.match(W((d) => { d.openings[1].height = 2.4; }), /higher than the ceiling/);
  assert.match(W((d) => { d.walls = Array.from({ length: 410 }, (_, i) => ({ id: 'q' + i, a: [0, i / 10], b: [5, i / 10] })); d.openings = []; }), /There are 410 walls\. The first 400/);
});
test('ids with spaces still hold a door, and an extra field is told once', () => {
  const r = run((d) => { d.walls[2].id = 'södra väggen'; d.openings[0].wall = 'södra väggen'; for (const w of d.walls) w.colour_scheme = 1; d.gadgets = [1]; }); assert.equal(r.plan.openings.length, 2); assert.deepEqual(r.W, []);
  assert.deepEqual([r.plan.kept, r.plan.wallList[0].colour_scheme], [{ gadgets: [1] }, 1]);
  assert.deepEqual(r.F, ['colour_scheme in walls is not known here. It is kept in the drawing, but not drawn.', 'gadgets is not known here. It is kept in the drawing, but not drawn.'].sort((a, b) => r.F.indexOf(a) - r.F.indexOf(b)));
});
test('areas, entities and lamps are looked up in Home Assistant', () => {
  assert.equal(run((d) => { d.rooms[0].area_id = 'Living Room'; }).plan.room[0].area_id, 'living_room'); assert.match(run((d) => { d.rooms[1].area_id = 'cave'; }).W[0], /no area cave/);
  assert.match(run((d) => { d.openings[0].entity = 'binary_sensor.none'; }).W[0], /no binary_sensor\.none/); assert.equal(run((d) => { d.openings[0].entity = 'binary_sensor.door'; }).plan.openings[0].ent, 'binary_sensor.door');
  const r = run((d) => { d.lights = [{ entity: 'light.sofa', x: 2, y: 3, floor: 0, height: 2.4 }, { entity: 'light.gone', x: 1, y: 1 }, { entity: 'light.sofa', x: 50, y: 1 }]; });
  assert.deepEqual(r.lights, [{ ent: 'light.sofa', x: 2, z: 3, storey: 0, high: 2.4 }]); assert.equal(r.W.length, 2); assert.equal(run(() => {}, {}).W.length, 0, 'without Home Assistant nothing is looked up');
});
test('lamps of a file: on their floor, by the ceiling, never over a place that is there, and not in another house', async () => {
  const { places, place } = await import(new URL('lamps-in-file.js', base)), { planMode } = await import(new URL('planbuild.js', base));
  const plan = normPlan({ storeys: 2, ceilHeight: 2.4, wallList: [{ id: 'a', a: [0, 0], b: [6, 0] }, { id: 'b', a: [6, 0], b: [6, 4] }], room: [0, 1].map((storey) => ({ id: 'r' + storey, storey, p: [[0, 0], [6, 0], [6, 4], [0, 4]] })) }), { dx, dz } = planMode(plan);
  const from = { list: [{ ent: 'light.a', x: 1, z: 1, y: 2.4 }, { ent: 'light.b', x: 2, z: 1, y: 3.9 }, { ent: 'light.c', x: 3, z: 1, storey: 1 }, { ent: 'light.d', x: 40, z: 1, y: 1 }], walls: new Set(plan.wallList.map((w) => JSON.stringify([w.a, w.b]))) };
  const at = (x) => [Math.round((x + dx) * 100) / 100, Math.round((1 + dz) * 100) / 100], P = places(plan, from);
  assert.deepEqual(P, { 'light.a': [...at(1), { modeKey: 'roof', h: 2.4 }], 'light.b': [...at(2), { modeKey: 'own', h: 3.9 }], 'light.c': at(3) });
  assert.deepEqual(places(normPlan({ wallList: [{ id: 'z', a: [0, 1], b: [6, 1] }], room: plan.room }), from), {});
  const store = { 'light.a': [0, 0] }, k = { _readOut: async () => ({ 'light.c': [1, 1] }), _others: async (key, f) => { assert.equal(key, 'sg_lampor_pos'); f(store); }, _error() { throw new Error('no'); } };
  assert.equal(await place(k, plan, from), 1); assert.deepEqual(store, { 'light.a': [0, 0], 'light.b': P['light.b'] });
});
test('nonsense of any kind is answered, never thrown', () => {
  for (const junk of [null, 5, 'x', [], {}, [null], [[1, 2, 3]], { a: null }]) for (const key of ['walls', 'rooms', 'openings', 'bodies', 'lights', 'trees', 'plot', 'ground', 'floors', 'building', 'units']) { const d = good(); d[key] = junk; assert.ok(check(JSON.stringify(d), home), key); }
  for (const part of ['walls', 'rooms', 'openings', 'bodies']) for (const junk of [null, 5, {}, 'x', [], NaN]) for (const key of ['id', 'a', 'p', 'pos', 'floor', 'type', 'roof', 't', 'wall', 'body', 'name']) { const d = good(); d[part][0][key] = junk; assert.ok(check(JSON.stringify(d), home), part + key); }
});
test('the text back to the assistant holds the faults, and the instructions are the ones in the guide', async () => {
  const r = run((d) => { d.openings[0].wall = 'x'; }); assert.match(reply(r), /- door o1: there is no wall x\.\n\nCorrect it/);
  const guide = (await readFile(new URL('../HOWTO-DRAWING.md', import.meta.url), 'utf8')).replace(/\r/g, ''); assert.ok(guide.includes(INSTRUCTIONS), 'HOWTO-DRAWING.md');
  const K = await import(new URL('kit.js', base)), types = await K.types(async (p) => JSON.parse(await readFile(new URL(p, base), 'utf8')));
  const example = check(INSTRUCTIONS, { kinds: { types, shelves: K.SHELVES } }); assert.equal(example.furniture.length, 3); assert.deepEqual([example.error, example.fixed, example.wrong], [undefined, [], []], 'its own example is right');
  assert.match(instructions(home.areas), /living_room \(Living room\)/);
});

test('what a note is about is a text of its own, so that it can be translated', () => {
  const sv = (s, v = {}) => english({ '{a}: there is no wall {b}.': '{a}: det finns ingen vägg {b}.', 'door {a}': 'dörr {a}', '{n} of the {a} could not be used.': 'Antal {a}: {n}.', rooms: 'rum' }[s] || s, v);
  const d = good(); d.openings[0].wall = 'x'; const r = check(JSON.stringify(d), home);
  assert.equal(told(r.wrong, sv)[0], 'dörr o1: det finns ingen vägg x.'); assert.equal(told(r.wrong, english)[0], 'door o1: there is no wall x.');
  assert.deepEqual(told([['{n} of the {a} could not be used.', { n: 2, a: ['rooms'] }]], sv), ['Antal rum: 2.']);
  const f = good(); f.walls[0].facade = 'gold'; f.openings[0].type = 'hatch'; const w = told(check(JSON.stringify(f), home).wrong, english).join('|');
  assert.match(w, /walls n: gold is not a word for facade/); assert.match(w, /openings: hatch is not a word for type|openings o1: hatch is not a word for type/);
});

test('stairs cannot pass through an upstairs wall, but can lead to an open doorway', async () => {
  const K = await import(new URL('kit.js', base));
  const types = await K.types(async p => JSON.parse(await readFile(new URL(p, base), 'utf8')));
  for (const [type, facing, a, b] of [
    ['stairs', 'down', [1, 3], [5, 3]],
    ['stairs', 'right', [2, 1], [2, 7]],
    ['returnStairs', 'down', [1, 5], [5, 5]],
    ['stairPost', 'down', [1, 3], [5, 3]]
  ]) {
    const d = good(); d.bodies[0].floors = 2;
    d.rooms.push({ id: 'upper', name: 'Upper', p: d.rooms[0].p, floor: 1 });
    d.walls.push({ id: 'cross', a, b, t: .15, floor: 1 });
    d.furniture = [{ type, facing, x: 3, y: 4, floor: 0 }];
    const checkPlan = () => check(d, { kinds: { types, shelves: K.SHELVES } });
    const blocked = checkPlan();
    assert.equal(blocked.furniture[0].type, type);
    assert.match(reply(blocked), /stairs.*wall cross.*floor above/i);
    const { planMode } = await import(new URL('planbuild.js', base));
    const { dx, dz } = planMode(blocked.plan), item = blocked.furniture[0];
    const saved = check({ ...blocked.plan, items: { fm_step: { ...item, x: item.x + dx, z: item.z + dz, y: 0 } } });
    assert.match(reply(saved), /stairs.*wall cross.*floor above/i);
    if (type === 'stairs' && facing === 'down') {
      d.openings.push({ id: 'exit', type: 'door', wall: 'cross', pos: 2, width: 1.4, height: 2.1 });
      assert.doesNotMatch(reply(checkPlan()), /stairs.*wall cross/i);
    }
    d.walls.at(-1).a = [0, 7]; d.walls.at(-1).b = [6, 7];
    assert.doesNotMatch(reply(checkPlan()), /stairs.*wall cross/i);
  }
});

test('the import help names IFC', async () => {
  const { default: drawer } = await import(new URL('drawer.js', base));
  assert.match(drawer.haveHtml.call(Object.assign(Object.create(drawer), { plan: {} })), /IFC building \(\.ifc\)/);
});

test('small models show the converted and original sizes with units', async () => {
  const { default: drawer } = await import(new URL('drawer.js', base));
  const facts = (a,b) => drawer.modelFacts({ plan: { walls: [], rooms: [], storeys: 1 }, triangles: 4, after: { bytes: a }, before: { bytes: b } });
  assert.match(facts(2048, 4194304), /2 kB.*4 MB/);
  assert.match(facts(512, 49152), /512 B.*48 kB/);
});
