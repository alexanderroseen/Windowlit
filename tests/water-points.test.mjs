/* Leak sensors where the water is: every example home, homes without furniture, two machines in a room, wet rooms, a machine upstairs, sensors without a room
   and sensors that do not answer, what is said to be not needed, and what a sensor that is dragged attaches to. No browser. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const W = '../custom_components/windowlit/www/windowlit/', { THREE, drawn } = await import('./lamp-home.mjs');
const { WATER, waterRooms, waterThings } = await import(W + 'fn/water-points.js'), { leakNear, putAt } = await import(W + 'fn/sensor-places.js'), sensors = (await import(W + 'fn/sensors.js')).default, kit = await import(W + 'fn/kit.js');
const { translateData } = await import(W + 'fn/field-names.js'), { roomAt } = await import(W + 'fn/room-at.js'), { check } = await import(W + 'fn/plan-check.js'), { normal } = await import(W + 'fn/heat.js'), { DRAWN_CENTRE } = await import(W + 'fn/planbuild.js');
const HOMES = new URL(W + 'demo_homes/', import.meta.url), CATALOG = JSON.parse(fs.readFileSync(new URL(W + 'fn/catalog.json', import.meta.url), 'utf8')).types;
const example = async (f) => { const x = translateData(JSON.parse(fs.readFileSync(new URL(f, HOMES), 'utf8'))); return drawn(Array.isArray(x.wallList) ? x : check(x).plan); };
/** What an example home is furnished with, saved as the demo source saves it. */
function furniture(f) {
  const p = JSON.parse(fs.readFileSync(new URL(f, HOMES), 'utf8')); if (!p.furniture) return {};
  const pts = [...p.wallList.flatMap((w) => [w.a, w.b]), ...p.room.flatMap((r) => r.p)], mid = (c) => (Math.min(...pts.map((q) => q[c])) + Math.max(...pts.map((q) => q[c]))) / 2, dx = DRAWN_CENTRE[0] - mid(0), dz = DRAWN_CENTRE[1] - mid(1);
  return Object.fromEntries(p.furniture.map((u, i) => ['fm_demo' + String(i).padStart(3, '0'), { type: u.type, nameLabel: u.name, x: Math.round((u.x + dx) * 100) / 100, z: Math.round((u.z + dz) * 100) / 100, y: u.y || 0, aimDir: u.aimDir || 0, m: u.m, f: u.f }]));
}

/** The parts of the card that the sensor plan and a dragged sensor read. items = what somebody has furnished with. */
async function card(d, { items = {}, states = {}, areas = {}, placed = {}, saved = [] } = {}) {
  const layer = kit.normLayer(items); await kit.templates(layer); d = kit.layerOn(d, layer).d;
  const box = new Map(); for (const o of d.object) { const b = new THREE.Box3(), v = new THREE.Vector3(); for (const { p } of o.d || []) for (let i = 0; i < p.length; i += 3) b.expandByPoint(v.set(p[i] / 100, p[i + 1] / 100, p[i + 2] / 100)); if (!b.isEmpty()) box.set(o.n, b); }
  const S = Object.fromEntries(Object.entries(states).map(([id, state]) => [id, { state, attributes: { device_class: 'moisture', friendly_name: id } }])), store = { sg_varme: { notIsOpened: saved } };
  const k = { _data: d, _fmStorage: layer, _room: d.room, _roomGroup: {}, _config: {}, _hass: { states: S, entities: Object.fromEntries(Object.keys(S).map((id) => [id, { device_id: 'dev_' + id }])) }, _meshPerName: {}, _entConn: {},
    _entMesh: new Map(Object.entries(placed).map(([id, p]) => [id, { position: new THREE.Vector3(...p), userData: { cat: 'leak', place: 'saved' } }])), _objBox: () => box, _entRoom: (id) => areas[id] || null, _entRegion: (id) => areas[id] || null, _pickGoal: [],
    _roomAt: (x, z, y) => roomAt(d.room, x, z, { y }), _iRoom: (x, z, y) => !!roomAt(d.room, x, z, { y }), _itemsBox: (n) => box.get(n) || null, _itemsMiddle: (n) => (box.has(n) ? box.get(n).getCenter(new THREE.Vector3()) : null), _isItems: (n) => box.has(n),
    _readOut: async (key) => store[key], _others: async (key, f) => { const v = structuredClone(store[key] || {}); store[key] = f(v) || v; return store[key]; } };
  return k;
}
const plan = (k) => { const m = Object.assign(Object.create(sensors), { k, v: normal(k.saved || null), said: [], indoor: { querySelectorAll: () => [], querySelector: () => null, contains: () => false }, notify(t) { m.said.push(t); } }); k.shadowRoot = { activeElement: null }; m.poster = m.verification(k._hass); return m; };
const rows = (k) => plan(k).poster.filter((p) => p.type === 'leak'), short = (k) => rows(k).map((p) => `${p.room}: ${p.text}`);
const html = (k) => { const m = plan(k); m.draw(); return m.indoor.innerHTML; };

const wall = (id, a, b, storey = 0) => ({ id, a, b, t: 0.2, storey }), ring = (p, s, storey) => p.map((a, i) => wall(s + i, a, p[(i + 1) % p.length], storey)), room = (id, nameLabel, p, more = {}) => ({ id, nameLabel, p, storey: 0, ...more });
const SQ = [[0, 0], [8, 0], [8, 6], [0, 6]], A = [[0, 0], [4, 0], [4, 6], [0, 6]], B = [[4, 0], [8, 0], [8, 6], [4, 6]];
const HOUSE = (more = {}) => ({ v: 1, use: true, ceilHeight: 2.4, building: { type: 'villa' }, roof: 'flat', bodyList: [{ id: 'k1', storeys: 1, ceilHeight: 2.4, roof: { form: 'flat' } }], wallList: [...ring(SQ, 'v', 0), wall('i', [4, 0], [4, 6])], room: [room('a', 'Kitchen', A), room('b', 'Laundry', B)], openings: [], ...more });
const UP = () => HOUSE({ storeys: 2, bodyList: [{ id: 'k1', storeys: 2, ceilHeight: 2.4, roof: { form: 'flat' } }], wallList: [...HOUSE().wallList, ...ring(SQ, 'u', 1), wall('ui', [4, 0], [4, 6], 1)], room: [...HOUSE().room, room('ua', 'Bedroom', A, { storey: 1 }), room('ub', 'Bathroom', B, { storey: 1 })] });
const DX = 6.4, DZ = -3.6;   // a drawing is moved to the middle of the model: this is where its corner 0, 0 ends up
const thing = (type, x, z, more = {}) => ({ type, nameLabel: CATALOG[type].nameLabel, x: x + DX, z: z + DZ, y: 0, aimDir: 0, m: CATALOG[type].m, f: CATALOG[type].f, ...more });

// ---------- the list ----------
test('every kind in the list is in the catalogue, and the machines the advice is about are in the list', () => {
  for (const type of Object.keys(WATER)) assert.ok(CATALOG[type], type);
  for (const [type, level] of Object.entries({ dishwasher: 1, washer: 1, waterHeater: 1, groundSourceHeatPump: 1, sinkUnit: 2, toilet: 3, washbasin: 3, shower: 4, bathtub: 4 })) assert.equal(WATER[type], level);
  for (const type of ['fridge', 'dryer', 'airHeatPumpIndoorUnit', 'radiator', 'mirror', 'laundryCounter', 'constructor', 'toString']) assert.equal(Object.hasOwn(WATER, type), false, type);
});

// ---------- the example homes ----------
const WANT = { 'flat-2-rooms.json': ['living_room_kitchen: Kitchen counter', 'bathroom: Washing machine'], 'flat-two-levels.json': ['living_room_kitchen: Dishwasher'], 'studio-stairs.json': 2, 'villa-1-storey.json': ['kitchen: Kitchen counter', 'bathroom: Washing machine'], 'show-home.json': ['laundry: Washing machine', 'kitchen: Kitchen counter', 'guest_bathroom: Toilet', 'bathroom: Vanity unit'] };
test('every example home is in this test', () => assert.deepEqual(fs.readdirSync(HOMES).filter((f) => f.endsWith('.json')).sort(), Object.keys(WANT).sort()));
for (const f of Object.keys(WANT)) test(`${f}: one row for each room with water`, async () => {
  const items = furniture(f), k = await card(await example(f), { items }), l = rows(k), before = JSON.stringify(k._data.object.map((o) => o.n));
  if (Array.isArray(WANT[f])) assert.deepEqual(short(k), WANT[f]); else assert.equal(l.length, WANT[f], String(short(k)));
  assert.equal(new Set(l.map((p) => p.room)).size, l.length); for (const p of l) { assert.ok(k._itemsMiddle(p.obj), 'a row flies to its thing'); assert.equal(k._roomAt(k._itemsMiddle(p.obj).x, k._itemsMiddle(p.obj).z, k._objBox().get(p.obj).min.y + 0.1).id, p.room); }
  assert.equal(JSON.stringify(k._data.object.map((o) => o.n)), before); assert.ok(!/no advice/.test(html(k)));
  const all = Object.fromEntries(l.map((p, i) => ['binary_sensor.l' + i, 'off'])), areas = Object.fromEntries(l.map((p, i) => ['binary_sensor.l' + i, p.room])); assert.deepEqual(rows(await card(await example(f), { items, states: all, areas })), [], 'a sensor in each room: nothing to say');
});

// ---------- the rooms ----------
test('a home without furniture gets no advice, and is told why', async () => {
  const k = await card(await drawn(HOUSE())); assert.deepEqual(rows(k), []); assert.match(html(k), /1\. Leak<\/b> – no advice, because nothing with water stands in any room/);
  const out = await card(await drawn(HOUSE()), { items: { fm_sofa1: thing('sofa', 2, 3), fm_sink1: thing('sinkUnit', 20, 3) } }); assert.deepEqual(rows(out), [], 'a sink in the garden is no risk to the house'); assert.match(html(out), /no advice/);
});
test('two machines in the same room: one row with the first one, the other one is named', async () => {
  const k = await card(await drawn(HOUSE()), { items: { fm_wash1: thing('washer', 6, 0.5), fm_basin1: thing('washbasin', 5, 5.5), fm_heat1: thing('waterHeater', 7.5, 0.5), fm_wash2: thing('washer', 6.7, 0.5) } }), l = rows(k);
  assert.equal(l.length, 1); assert.equal(l[0].text, 'Washing machine'); assert.equal(l[0].cat, 'Laundry · no leak sensor · also here: Water heater, Washbasin with cabinet');
});
test('the most useful first: machines, sinks, toilets, and a wet room last also when a machine stands there', async () => {
  const base = UP(), items = { fm_shower1: thing('shower', 7, 5, { y: 2.7 }), fm_wash1: thing('washer', 5, 0.5, { y: 2.7 }), fm_wc01: thing('toilet', 1, 0.5, { y: 2.7 }), fm_sink1: thing('sinkUnit', 1, 0.5), fm_heat1: thing('waterHeater', 7, 0.5) }, k = await card(await drawn(base), { items });
  assert.deepEqual(short(k), ['b: Water heater', 'a: Sink unit', 'ua: Toilet', 'ub: Washing machine']); assert.match(rows(k)[3].cat, /less urgent, a wet room often has a floor drain$/); assert.doesNotMatch(rows(k)[0].cat, /urgent/);
});
test('a balcony is outdoors', async () => {
  const p = HOUSE(); p.room[0].type = 'balcony'; assert.deepEqual(rows(await card(await drawn(p), { items: { fm_sink1: thing('sinkUnit', 1, 0.5) } })), []);
});
test('a copy counts as what it was copied from, a hidden thing does not count, and a renamed one keeps its name', async () => {
  const d = await example('studio-stairs.json'), k = await card(d), src = waterThings(k).find((t) => t.nameLabel === 'Sink unit'); assert.ok(src);
  k._fmStorage = { fm_copy1: { copyOf: src.id, nameLabel: 'My sink', x: 7, z: -2, y: 0 } }; assert.ok(waterThings(k).some((t) => t.id === 'fm_copy1' && t.level === 2 && t.nameLabel === 'My sink'));
  k._fmStorage = { [src.id]: { hidden: true } }; assert.ok(!waterThings(k).some((t) => t.id === src.id));
});

// ---------- the sensors ----------
const at = (x, y, z) => [x + DX, y, z + DZ], ONE = { fm_wash1: thing('washer', 6, 0.5) }, ID = 'binary_sensor.leak';
test('a sensor without an area counts where it has been put, and otherwise the advice stays and the sensor is listed', async () => {
  const d = await drawn(HOUSE()), none = await card(d, { items: ONE, states: { [ID]: 'off' } }); assert.equal(rows(none).length, 1); assert.ok(plan(none).poster.some((p) => p.type === 'region' && p.ent === ID));
  assert.deepEqual(rows(await card(d, { items: ONE, states: { [ID]: 'off' }, placed: { [ID]: at(5.5, 0.08, 1) } })), []); assert.equal(rows(await card(d, { items: ONE, states: { [ID]: 'off' }, placed: { [ID]: at(1, 0.08, 1) } })).length, 1, 'it stands in another room');
  assert.deepEqual(rows(await card(d, { items: { ...ONE, fm_leak1: thing('waterLeakSensor', 6, 1, { ent: ID }) }, states: { [ID]: 'off' } })), [], 'a sensor that is furnished and connected');
});
test('a sensor that does not answer is still there: nobody is told to buy another one', async () => {
  for (const state of ['unavailable', 'unknown']) assert.deepEqual(rows(await card(await drawn(HOUSE()), { items: ONE, states: { [ID]: state }, areas: { [ID]: 'b' } })), []);
});
test('a sensor downstairs does not cover the room above it', async () => {
  const items = { fm_wash1: thing('washer', 6, 0.5, { y: 2.7 }) }, k = await card(await drawn(UP()), { items, states: { [ID]: 'off' }, placed: { [ID]: at(6, 0.08, 1.5) } }); assert.deepEqual(short(k), ['ub: Washing machine']);
  assert.deepEqual(rows(await card(await drawn(UP()), { items, states: { [ID]: 'off' }, placed: { [ID]: at(6, 2.8, 1.5) } })), []);
});

// ---------- not needed ----------
test('not needed: the row goes away for all screens, can be undone, and comes back when a machine is put there', async () => {
  const d = await drawn(HOUSE()), items = { fm_wc01: thing('toilet', 5, 0.5) }, k = await card(d, { items }), m = plan(k); m.draw(); assert.match(m.indoor.innerHTML, /aria-label="No leak sensor needed: Toilet, Laundry">Not needed</);
  const press = (act, n) => { m.rad = { contains: () => true }; const b = { dataset: { act, n }, closest: () => b }; return m.click({ target: b, composedPath: () => [b] }); }, key = m.poster.find((p) => p.type === 'leak').keyName, leaks = () => m.poster.filter((p) => p.type === 'leak');
  m.update = function () { this.poster = this.verification(k._hass); this.draw(); };
  await press('not', key); assert.deepEqual(leaks(), []); assert.equal(m.notLeak.length, 1); assert.match(m.indoor.innerHTML, /Show where no leak sensor is needed \(1\)/); assert.match(m.said.at(-1), /no leak sensor needed/); assert.doesNotMatch(m.indoor.innerHTML, /never opened/);
  await press('visaEjL'); assert.match(m.indoor.innerHTML, /aria-expanded="true">Hide where/); assert.match(m.indoor.innerHTML, /aria-label="Undo not needed: Toilet, Laundry"/);
  const saved = m.v.notIsOpened, again = await card(d, { items: { ...items, ...ONE } }); again.saved = { notIsOpened: saved }; assert.deepEqual(short(again), ['b: Washing machine'], 'a machine is asked about again');
  const less = await card(d, { items }); less.saved = { notIsOpened: ['lack:room:b:1'] }; assert.deepEqual(rows(less), [], 'not needed for the machine: not for the toilet either'); assert.equal(plan(less).notLeak[0].keyName, 'lack:room:b:1');
  await press('ejAv', key); assert.equal(leaks().length, 1); assert.deepEqual(m.v.notIsOpened, []); assert.match(m.said.at(-1), /advice is back/);
});
test('the advice is no warning: nothing red and no word of alarm', async () => { const h = html(await card(await drawn(HOUSE()), { items: ONE })); assert.doesNotMatch(h, /viktig|warning|danger|alert|red/i); });

// ---------- the list of a ready-made model ----------
test('heat.water decides for the rooms it names, and what is furnished in the other rooms is added after it', async () => {
  const d = await drawn(HOUSE()); d.surroundings = { ...d.surroundings, heat: { water: [{ id: 'spa', nameLabel: 'The spa', object: null, room: null }, { id: 'tvatt', nameLabel: 'The laundry', object: null, room: 'b' }] } };
  const k = await card(d, { items: { ...ONE, fm_sink1: thing('sinkUnit', 1, 0.5) } }); assert.deepEqual(rows(k).map((p) => [p.keyName, p.text]), [['lack:spa', 'The spa'], ['lack:tvatt', 'The laundry'], ['lack:room:a:2', 'Sink unit']]);
  k.saved = { notIsOpened: ['lack:spa'] }; assert.deepEqual(rows(k).map((p) => p.keyName), ['lack:tvatt', 'lack:room:a:2']); assert.ok(!/no advice/.test(html(k)));
});

// ---------- a sensor that is dragged ----------
const drag = async (k, x, z, h) => { x += DX; z += DZ; putAt(k, 'leak', { modeKey: 'floor' }, x, z, false, 1); await import(W + 'fn/water-points.js'); await new Promise((r) => setTimeout(r)); return putAt(k, 'leak', { modeKey: 'floor', h }, x, z, true, 1); };
test('a sensor attaches to the nearest thing with water that somebody has put there, else it stands on the floor', async () => {
  const k = await card(await drawn(HOUSE()), { items: { fm_wash1: thing('washer', 6, 0.5), fm_dish1: thing('dishwasher', 1, 0.5), fm_sofa1: thing('sofa', 2, 5) } });
  const a = await drag(k, 6.6, 1); assert.equal(a.near, 'fm_wash1'); assert.ok(Math.abs(a.y - a.floor - 0.08) < 0.05);
  assert.equal((await drag(k, 1.2, 1.2)).near, 'fm_dish1'); const s = await drag(k, 2, 4.3); assert.equal(s.near, undefined); assert.deepEqual([s.x, s.z, s.modeKey], [2 + DX, 4.3 + DZ, 'floor']);
});
test('a sensor dropped on a machine comes out in front of it, never in the wall behind', async () => {
  const k = await card(await drawn(HOUSE()), { items: { fm_wash1: thing('washer', 6, 0.42) } }), r = await drag(k, 6, 0.2); assert.equal(r.near, 'fm_wash1'); assert.equal(k._roomAt(r.x, r.z).id, 'b'); assert.ok(r.z > 0.12 + DZ, 'not in the wall');
  const b = k._objBox().get('fm_wash1'); assert.ok(r.x < b.min.x || r.x > b.max.x || r.z > b.max.z);
});
test('not through the wall: a machine in the next room is not near', async () => {
  const k = await card(await drawn(HOUSE()), { items: { fm_wash1: thing('washer', 4.45, 3) } }); assert.equal((await drag(k, 3.7, 3)).near, undefined); assert.equal((await drag(k, 5.1, 3)).near, 'fm_wash1');
});
test('no wall between two rooms: the nearest thing is near also across the border', async () => {
  const k = await card(await drawn(HOUSE()), { items: { fm_wash1: thing('washer', 4.45, 3) } }), slab = (x) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.4, 6), new THREE.MeshBasicMaterial()); m.position.set(x + DX, 1.2, 3 + DZ); m.updateMatrixWorld(true); return m; };
  k._wall = slab(20); assert.equal((await drag(k, 3.7, 3)).near, 'fm_wash1'); k._wall = slab(3.95); assert.equal((await drag(k, 3.7, 3)).near, undefined);
});
test('upstairs: the machine on the same floor, not the one below', async () => {
  const k = await card(await drawn(UP()), { items: { fm_low1: thing('washer', 6, 0.5), fm_high1: thing('washer', 6, 1.5, { y: 2.7 }) } });
  assert.equal((await drag(k, 6, 2.1, 2.8)).near, 'fm_high1'); const only = await card(await drawn(UP()), { items: { fm_low1: thing('washer', 6, 0.5) } }); assert.equal((await drag(only, 6, 1.1, 2.8)).near, undefined); assert.equal((await drag(only, 6, 1.1, 0.08)).near, 'fm_low1');
});
test('a dishwasher under the worktop goes before the worktop, and one that hangs on the wall is found too', async () => {
  const k = await card(await drawn(HOUSE()), { items: { fm_row1: thing('kitchenRow', 2, 0.5, { m: [300, 61, 91] }), fm_dish1: thing('dishwasher', 2.5, 0.5), fm_heat1: thing('wallWaterHeater', 7, 0.4, { y: 1.3 }) } });
  assert.equal((await drag(k, 2.5, 0.5)).near, 'fm_dish1'); assert.equal((await drag(k, 7, 1)).near, 'fm_heat1');
});
test('a ready-made model attaches by its names, as before', async () => {
  const d = structuredClone(await drawn(HOUSE())), p = []; for (const x of [100, 160]) for (const y of [0, 85]) for (const z of [20, 80]) p.push(x, y, z); d.object.push({ n: 'mobel_kok_diskmaskin', d: [{ p, i: [0, 1, 2] }] });
  const k = await card(d), r = leakNear(k, 1.3, 1.2); assert.equal(r.n, 'mobel_kok_diskmaskin'); assert.ok(Math.abs(r.z - 0.85) < 1e-9);
});
