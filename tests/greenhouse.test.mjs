/* Plants stand on the ground inside a greenhouse, can be tapped through the glass, and are not in the way of it. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const elements = {};
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/');
globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get: (n) => elements[n], define: (n, t) => { elements[n] = t; } };
const W = '../custom_components/windowlit/www/windowlit/', json = async (path) => JSON.parse(await readFile(new URL(W + 'fn/' + path, import.meta.url), 'utf8'));
const THREE = await import(W + 'three.module.min.js'), kit = await import(W + 'fn/kit.js'), { TYPES, buildObject } = kit; await kit.types(json);
const { default: furnish } = await import(W + 'fn/furnish-module.js'), { geometry } = await import(W + 'fn/seasonal-items.js'), { Methods: Lock } = await import(W + 'fn/lock.js');

const item = (type, x, z, more) => ({ type, nameLabel: type, x, y: 0, z, aimDir: 0, m: TYPES[type].m, f: TYPES[type].f, ...more });
/* A garden with the ground at 0 and the things of the layer in it. */
function garden(layer, season) {
  const scene = new THREE.Scene(), ground = new THREE.Mesh(new THREE.BoxGeometry(40, 0.02, 40), new THREE.MeshBasicMaterial()); ground.name = 'mark'; ground.position.y = -0.01; scene.add(ground);
  const k = { _fmStorage: layer, _pickGoal: [ground], _meshPerName: {}, _data: { ceilHeight: 2.5, object: [], furnishings: {}, room: [] }, _roomAt: () => null, _isLast: () => false, _collisionText: () => '', _collisionStart() {}, _itemsName: (n) => n, _drawNow() {}, _ray: new THREE.Raycaster() };
  for (const [id, f] of Object.entries(layer)) { const { o, material } = buildObject(id, f, 2.5, null, season); k._data.object.push(o); k._meshPerName[id] = o.d.map((part) => { const t = (material[part.m].o ?? 1) < 1, mesh = new THREE.Mesh(geometry(part), new THREE.MeshBasicMaterial({ transparent: t, side: THREE.DoubleSide })); mesh.name = id; scene.add(mesh); k._pickGoal.push(mesh); return mesh; }); }
  scene.updateMatrixWorld(true);
  const m = Object.assign(Object.create(furnish), { k, turnedOn: true, draft: null, catalog: {}, layer: () => layer, notify() {}, draw() {}, showRatio() {}, clearRatio() {}, undoBars() {}, startPlace: () => ({ x: 0, z: 0.4 }), panel: { querySelector: () => null }, furnish: { begin() {}, drawBars() {} } });
  const tap = (from, to) => { k._ray.set(new THREE.Vector3(...from), new THREE.Vector3(...to).sub(new THREE.Vector3(...from)).normalize()); const hit = k._ray.intersectObjects(k._pickGoal, false)[0]; return { hit, get: () => m.throughGlass(hit).object.name }; };
  return { m, k, tap };
}

test('what is placed in a greenhouse stands on the ground, not on the roof, also when there is snow', () => {
  for (const season of [{ month: 7, snow: false }, { month: 1, snow: true }]) for (const type of ['tomato', 'squash', 'yardRaisedBed', 'plantItem', 'pelargonium', 'aloeVera']) {
    const { m } = garden({ fm_green01: item('greenhouse', 0, 0) }, season);
    for (const x of [-0.6, 0, 0.3, 0.6]) { m.fresh(); m.chooseType(type); m.draft.x = x; m.land(true); assert.ok(Math.abs(m.draft.y) < 0.05, `${type} at ${x}: ${m.draft.y}`); }
  }
});
const SMALL = ['windowLamp', 'globeLamp', 'babyCamera', 'candleLantern', 'chives', 'basil', 'parsley', 'thyme', 'mint'], table = (h = 74, more = {}) => ({ fm_table001: item('diningTable', 0, 0, { m: [200, 95, h], ...more }) });
test('what belongs on a table lands on it, and on the floor where no table is', () => {
  for (const type of SMALL) {
    const { m } = garden(table()); m.fresh(); m.chooseType(type); m.draft.x = 0.3; m.draft.z = 0; m.land(true); assert.ok(Math.abs(m.draft.y - 0.74) < 0.02, `${type} on the table: ${m.draft.y}`);
    m.draft.x = 3; m.land(true); assert.ok(Math.abs(m.draft.y) < 0.02, `${type} beside it: ${m.draft.y}`); const bare = garden({}).m; bare.fresh(); bare.chooseType(type); bare.land(true); assert.ok(Math.abs(bare.draft.y) < 0.02, `${type} without a table: ${bare.draft.y}`);
  }
});
test('what was placed before a table caught it stays where it was saved, also when it is opened, turned and gets another colour', () => {
  for (const type of SMALL) for (const y of [0, 0.4, 0.74, 1.3]) {
    const saved = item(type, 0.3, 0, { y }), { m, k } = garden({ ...table(), fm_old00001: structuredClone(saved) }); k._readStop = () => false; m.openUp('fm_old00001'); assert.equal(m.draft.y, y, `${type} opened at ${y}`);
    m.turn(90); m.draft.f = ['#123456', '#654321']; assert.equal(m.draft.aimDir, 90); assert.equal(m.draft.y, y, `${type} at ${y} became ${m.draft.y}`); if (y > 0.8) { m.draft.x = 3; m.land(true); assert.ok(Math.abs(m.draft.y - y) < 0.02, `${type} hung at ${y} and keeps its height when it is moved: ${m.draft.y}`); }
  }
});
test('on a terrace it lands on the table or the ground under a roof, a parasol, an awning or a tent, never on top of them', () => {
  for (const cover of ['patioRoof', 'sheetPatioRoof', 'cornerPatioRoofLeft', 'cornerPatioRoofRight', 'carport', 'parasol', 'yardParasol', 'cantileverParasol', 'partyTent', 'awningOpen']) for (const type of ['candleLantern', 'basil', 'globeLamp']) {
    const above = { fm_cover001: item(cover, 0, 0, { y: cover === 'awningOpen' ? 2 : 0 }) }, put = (layer, x) => { const { m } = garden(layer); m.fresh(); m.chooseType(type); m.draft.x = x; m.draft.z = 0.2; m.land(true); return m.draft.y; };
    assert.ok(Math.abs(put(above, 0.4)) < 0.05, `${type} under ${cover}: ${put(above, 0.4)}`); assert.ok(Math.abs(put({ ...above, ...table(72) }, 0.4) - 0.72) < 0.03, `${type} on a table under ${cover}`);
  }
  const { m } = garden({ fm_store001: item('yardWoodStore', 0, 0) }); m.fresh(); m.chooseType('candleLantern'); m.draft.x = 0; m.draft.z = 0; m.land(true); assert.ok(m.draft.y > 1, 'on a low store with walls it still stands on top');
});
test('a tap goes through the glass to what stands in the greenhouse, and to nothing outside it', () => {
  for (const aimDir of [0, 30, 90]) {
    const a = aimDir * Math.PI / 180, at = (x, z) => [x * Math.cos(a) + z * Math.sin(a), -x * Math.sin(a) + z * Math.cos(a)], [x, z] = at(0.45, 0.8), [ox, oz] = at(2.4, 0.8);
    const { tap } = garden({ fm_green01: item('greenhouse', 0, 0, { aimDir }), fm_bed0001: item('yardRaisedBed', x, z, { m: [60, 60, 40], aimDir }), fm_bed0002: item('yardRaisedBed', ox, oz, { m: [60, 60, 40], aimDir }) });
    const side = (lz) => { const [fx, fz] = at(-4, lz); return [fx, 1.2, fz]; };
    const plant = tap(side(0.86), [x, 0.35, z]); assert.equal(plant.hit.object.name, 'fm_green01'); assert.equal(plant.get(), 'fm_bed0001', `turned ${aimDir}`);
    const [gx, gz] = at(-0.4, -0.93); assert.equal(tap(side(-0.9), [gx, 0, gz]).get(), 'fm_green01', 'only the ground behind the glass');
    const [px, pz] = at(-0.5, 0.2), roof = tap([px, 6, pz], [px + 0.001, 0, pz]); assert.equal(roof.get(), 'fm_green01'); assert.equal(tap([x, 6, z], [x + 0.001, 0, z]).get(), 'fm_bed0001', 'from above');
    const out = tap(side(-0.4), [ox, 0.35, oz]); assert.equal(out.hit.object.name, 'fm_green01'); assert.equal(out.get(), 'fm_green01', 'what stands behind the greenhouse');
  }
});
test('plants do not collide with the greenhouse they stand in, but another greenhouse does', () => {
  const box = { x1: -1, x2: 1, y1: 0, y2: 2, z1: -1.6, z2: 1.6 }, q = { x: 0, z: 0, b: 0.4, d: 0.4, y1: 0, y2: 1, aimDir: 0 };
  const collide = (type, other) => { const k = Object.create(Lock.prototype); Object.assign(k, { _fmActive: { layer: () => ({ fm_other01: { type: other } }) }, _handOthers: () => [{ n: 'fm_other01', ...box }], _finStraight: () => null }); return k._collisionCell({ id: 'fm_new0001', type }, q); };
  assert.deepEqual(collide('tomato', 'greenhouse'), []); assert.deepEqual(collide('greenhouse', 'yardRaisedBed'), []);
  assert.deepEqual(collide('greenhouse', 'greenhouse'), ['fm_other01']); assert.deepEqual(collide('tomato', 'pitchedShed'), ['fm_other01']);
});
