/* What the camera coverage watches in any home: the cars, the sheds and the hot tubs that stand outdoors, the garage, and what the garage doors are called.
   In a flat nothing about a plot, and a balcony only when somebody can climb onto it. No browser. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const W = '../custom_components/windowlit/www/windowlit/', { THREE, cachedDrawing } = await import('./lamp-home.mjs'), drawn = cachedDrawing(), load = (f) => import(W + f), HOMES = new URL(W + 'demo_homes/', import.meta.url);
const { calculate } = await load('fn/camera-coverage.js'), { roomAt } = await load('fn/room-at.js'), kit = await load('fn/kit.js'), { translateData } = await load('fn/field-names.js'), { check } = await load('fn/plan-check.js'), { autoView } = await load('fn/idle-board.js');
const strings = (await load('fn/string-lights.js')).Methods, slingUnder = (strings.prototype || strings)._slingUnder;

const read = (f) => translateData(JSON.parse(fs.readFileSync(new URL(f, HOMES), 'utf8')));
/** An example home as the card opens it. change(plan) draws something else in it first. */
const example = async (f, change) => { const x = read(f), plan = Array.isArray(x.wallList) ? x : check(x).plan; if (change) change(plan); return drawn(plan); };
/** The card on a model, with what is furnished on top. */
async function card(d, items = {}, more = {}) {
  const layer = kit.normLayer(items); assert.deepEqual(Object.keys(layer), Object.keys(items), 'the items are valid'); if (Object.keys(items).length) { await kit.templates(items); d = kit.layerOn(d, items).d; }
  const box = new Map(); for (const o of d.object) { const b = new THREE.Box3(), v = new THREE.Vector3(); for (const { p } of o.d || []) for (let i = 0; i < p.length; i += 3) b.expandByPoint(v.set(p[i] / 100, p[i + 1] / 100, p[i + 2] / 100)); box.set(o.n, b); }
  const k = { _data: d, _room: d.room, _roomGroup: {}, _config: {}, _hass: { states: {} }, _entMesh: new Map(), _scen: new THREE.Scene(), _isLgh: () => d.type === 'apartment', _fmStorage: layer, _objBox: () => box, _entPoint: () => null, _entRoom: () => null, _entRegion: () => null,
    _roomAt: (x, z, y) => roomAt(d.room, x, z, { y }), _iRoom: (x, z, y) => !!roomAt(d.room, x, z, { y }), _cam: new THREE.PerspectiveCamera(45, 1.6), _controls: { target: new THREE.Vector3() }, ...more };
  k._cam.position.set(5, 20, 30); return k;
}
const tally = (k) => calculate(k, new Set(), async () => true), names = (r, type) => r.goal.filter((g) => g.type === type).map((g) => g.text).sort();
const put = (type, x, z, more = {}) => ({ type, nameLabel: kit.TYPES[type].nameLabel || type, x, z, y: -0.45, aimDir: 0, m: kit.TYPES[type].m.slice(), f: kit.TYPES[type].f.slice(), ...more });
const VILLA = 'villa-1-storey.json', CAR = { fm_car1: put('carEstate', 15, 9) }, TUB = { fm_tub1: put('hotTub', -5, 6) }, SHED = { fm_shed1: put('pitchedShed', 25, 6) };
const gates = (...list) => (p) => { p.openings = p.openings.filter((o) => o.type !== 'garageDoor').concat(list.map((o, i) => ({ id: 'port' + i, type: 'garageDoor', width: 2.2, height: 2.1, ...o }))); };
const ports = (r) => r.goal.filter((g) => /^garageport_/.test(g.obj || '')).sort((a, b) => a.fly[0] - b.fly[0]).map((g) => g.text);

// ---------- what stands outdoors ----------
test('the example villa with a car, a shed, a hot tub and two garage doors: all of it is watched', async () => {
  const k = await card(await example(VILLA, gates({ wall: 'g3', pos: 1.6 }, { wall: 'g3', pos: 4.4 })), { ...CAR, ...TUB, ...SHED }), r = await tally(k);
  assert.deepEqual(names(r, 'items'), ['Car', 'Garage (inside)', 'Hot tub', 'Shed 1', 'Shed 2'], 'the drawn shed and the one from the catalogue'); assert.deepEqual(ports(r), ['Garage door left', 'Garage door right']);
  for (const g of r.goal.filter((q) => q.type === 'items')) { assert.ok(g.pkt.length, g.text); if (g.text !== 'Garage (inside)') for (const p of g.pkt) assert.equal(k._roomAt(p.x, p.z), null, g.text + ' is looked at from outdoors'); }
});
test('two cars are two rows, with the names they have been given', async () => {
  const two = { fm_car1: put('carEstate', 15, 9), fm_car2: put('suvCar', 15, 15) }, rows = async (items) => names(await tally(await card(await example(VILLA), items)), 'items').filter((n) => !/Garage|Shed/.test(n));
  assert.deepEqual(await rows(two), ['Car 1', 'Car 2']); assert.deepEqual(await rows({ ...two, fm_car2: { ...two.fm_car2, nameLabel: "Kim's car" } }), ['Car', "Kim's car"]);
  const drawing = { fm_plan1: put('carEstate', 15, 9) }, with1 = kit.layerOn(await example(VILLA), drawing).d; with1.planItems = drawing;   // a car of the drawing, and a copy of it
  assert.deepEqual(names(await tally(await card(with1, { fm_car3: { copyOf: 'item_plan1', nameLabel: 'The other', x: 8, z: 12, y: -0.45, aimDir: 90 } })), 'items'), ['Car', 'Garage (inside)', 'Shed', 'The other'], 'a copy is of the same kind');
});
test('what stands indoors is not outdoors: the garage answers for its car, and a carport does not hide one', async () => {
  const inside = await tally(await card(await example(VILLA), { fm_car1: put('carEstate', 14.9, 0, { y: 0 }), fm_tub1: put('hotTub', 2, 0, { y: 0 }) })); assert.deepEqual(names(inside, 'items'), ['Garage (inside)', 'Shed']);
  const open = await example(VILLA); open.room.find((r) => r.id === 'garage').outdoor = true; assert.deepEqual(names(await tally(await card(open, { fm_car1: put('carEstate', 14.9, 0, { y: 0 }) })), 'items'), ['Car', 'Shed']);
});
test('a shed or a hot tub on the other side of the plot line is the neighbour\'s, a car in the street is not', async () => {
  const far = await tally(await card(await example(VILLA), { fm_car1: put('carEstate', 15, 40), fm_shed1: put('yardNeighbourShed', 60, 0), fm_tub1: put('roundTub', 60, 8) })); assert.deepEqual(names(far, 'items'), ['Car', 'Garage (inside)', 'Shed']);
});
test('no part of a shed counts as open ground, whatever way it turns', async () => {
  const d = await example(VILLA), at = [-5, 9], count = async (aimDir) => (await tally(await card(d, aimDir == null ? {} : { fm_shed1: put('pitchedShed', ...at, { aimDir, m: [442, 300, 254] }) }))).outdoor, none = await count(null);
  for (const a of [0, 45, 90]) { const lost = none - await count(a); assert.ok(lost >= 10 && lost <= 17, `${a} degrees: ${lost} m² of 13`); }
});

// ---------- the garage and its doors ----------
test('the garage is known by its use and not by its id, and two garages are told apart', async () => {
  const rename = (id, nameLabel, from = 'garage') => (p) => { const r = p.room.find((q) => q.id === from); r.id = id; r.nameLabel = nameLabel; };
  for (const n of ['Garaget', 'Bilplats inne', 'Room 7']) assert.ok(names(await tally(await card(await example(VILLA, rename('r7', n)))), 'items').includes('Garage (inside)'), n);
  const both = await example(VILLA, rename('g2', 'Old garage', 'shed')); assert.deepEqual(names(await tally(await card(both)), 'items').filter((n) => /inside/.test(n)), ['Garage (inside)', 'Old garage (inside)']);
});
test('one garage door is only the garage door; two beside each other are left and right as seen from outside', async () => {
  const of = async (...l) => ports(await tally(await card(await example(VILLA, gates(...l)))));
  assert.deepEqual(await of({ wall: 'g3', pos: 3 }), ['Garage door']); assert.deepEqual(await of({ wall: 'g3', pos: 1.6 }, { wall: 'g3', pos: 4.4 }), ['Garage door left', 'Garage door right']);
  assert.deepEqual(await of({ wall: 'g1', pos: 1.6 }, { wall: 'g1', pos: 4.4 }), ['Garage door right', 'Garage door left'], 'on the north side the one to the west is on the right');
  assert.deepEqual((await of({ wall: 'g3', pos: 3 }, { wall: 'g1', pos: 3 })).sort(), ['Garage door 1', 'Garage door 2'], 'one at each end'); assert.deepEqual((await of({ wall: 'g3', pos: 1, width: 1.6 }, { wall: 'g3', pos: 3, width: 1.6 }, { wall: 'g3', pos: 5, width: 1.6 })), ['Garage door 1', 'Garage door 2', 'Garage door 3'], 'three are neither left nor right');
  assert.deepEqual((await of({ wall: 'g3', pos: 3 }, { wall: 'f3', pos: 1.5, width: 2 })).sort(), ['Garage door in Garage', 'Garage door in Shed'], 'in two buildings: after the room');
});

// ---------- flats and homes without a plot ----------
const FLATS = ['flat-2-rooms.json', 'flat-two-levels.json'];
test('a flat: nothing about a car, a plot or a shed, and a balcony high up is no way in', async () => {
  for (const f of FLATS) {
    const d = await example(f); d.surroundings.roads = [{ nameLabel: 'Street', width: 6, p: [[-60, 8], [90, 8]] }]; const r = await tally(await card(d, { ...CAR, ...SHED }, { _hass: { states: { 'lawn_mower.x': { state: 'docked', attributes: {} } } }, _entPoint: () => ({ x: 0, y: 0, z: 9 }) }));
    assert.deepEqual([names(r, 'items'), names(r, 'road'), r.grid, r.outdoor], [[], [], null, 0], f); assert.ok(!r.goal.some((g) => /[Bb]alcony|Patio/.test(g.text)), f); assert.ok(r.suggestion.every((s) => !s.cells), f);
  }
});
test('a flat on the ground floor: its balcony can be climbed onto, and the hot tub on it can be reached', async () => {
  const doors = (r) => r.goal.filter((g) => g.type === 'door').length, low = (p) => { p.building.tr = 0; }, f = FLATS[0], [high, ground] = [await example(f), await example(f, low)];
  assert.equal(doors(await tally(await card(ground))), doors(await tally(await card(high))) + 1);
  const b = ground.room.find((q) => q.id === 'balcony').box, tub = { fm_tub1: put('roundTub', (b[0] + b[2]) / 2, (b[1] + b[3]) / 2, { y: 0 }) }; assert.deepEqual(names(await tally(await card(ground, tub)), 'items'), ['Hot tub']); assert.deepEqual(names(await tally(await card(high, tub)), 'items'), []);
  const [up, two] = [await example(FLATS[1]), await example(FLATS[1], low)]; assert.equal(doors(await tally(await card(two))), doors(await tally(await card(up))), 'the balcony of a flat on two floors is upstairs');
});
test('every example home, and one without a plot, gives an answer', async () => {
  const want = { 'flat-2-rooms.json': [], 'flat-two-levels.json': [], 'show-home.json': ['Garage (inside)'], 'studio-stairs.json': [], 'villa-1-storey.json': ['Garage (inside)', 'Shed'] };
  for (const f of fs.readdirSync(HOMES).filter((q) => q.endsWith('.json'))) { const r = await tally(await card(await example(f))); assert.deepEqual(names(r, 'items'), want[f], f); assert.ok(r.goal.every((g) => g.text && !/undefined|\{/.test(g.text) && g.pkt.length), f); }
  const bare = await example(VILLA); delete bare.mark; delete bare.plotBoundary; const r = await tally(await card(bare, { ...CAR, ...TUB })); assert.equal(r.grid, null); assert.deepEqual(names(r, 'items'), ['Car', 'Garage (inside)', 'Hot tub', 'Shed']);
});

// ---------- the other places ----------
test('the pause picture turns to a garage that only its car gives away', async () => {
  const d = await example(VILLA, (p) => { p.openings = p.openings.filter((o) => o.type !== 'garageDoor'); p.mark = []; const r = p.room.find((q) => q.id === 'garage'); r.id = 'r7'; r.nameLabel = 'Room 7'; }), a = async (items) => autoView(await card(d, items)).a;
  assert.notEqual(await a({ fm_car1: put('carEstate', 14.9, 0, { y: 0 }) }), await a({}));
});
test('string lights over a drawn driveway are measured from the driveway', async () => {
  const k = await card(await example(VILLA)), { x, z } = { x: 15, z: 9 }, under = (n) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(4, 4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial()); m.name = n; m.position.set(x, -0.43, z); m.updateMatrixWorld(true); return slingUnder.call({ ...k, _slingE: null, _pickGoal: [m], _ytGoal: undefined, _meshPerName: { [n]: [m] }, isAdmin: () => false }, [x, 2, z]).n; };
  assert.equal(under('mark_asphalt_m3'), 'the driveway'); assert.equal(under('mark_uppfart'), 'the driveway'); assert.equal(under('mark_tiles_m4'), 'the ground'); assert.equal(under('dack_d1'), 'the deck');
});

test('a flat without a plot is not told that 0 % of the lot is seen', async () => {
  const sensors = (await load('fn/sensors.js')).default, cctvMod = await load('fn/camera-coverage.js'), html = (outdoor) => { const self = { ...sensors, cctvMod, cctvSelected: new Set(), k: { _hass: { language: 'en', states: {} } }, cctvRes: { rows: [{ id: 'c', name: 'Door camera', ready: true, cells: [] }], grid: outdoor ? { num: [] } : null, goal: [], guess: [], outdoor, en: outdoor / 2, two: 0, suggestion: [] } }; return self.cctvHtml(); };
  assert.match(html(100), /The plot: 50 % is visible to at least one camera, 0 % to two/); const flat = html(0); assert.doesNotMatch(flat, /The plot:/); assert.match(html(100), /data-coverage/); assert.doesNotMatch(flat, /data-coverage/, 'no ground, no squares to choose'); assert.match(flat, /All exterior doors and gates are visible/);
});
