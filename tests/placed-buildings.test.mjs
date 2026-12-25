/* A shed and a hot tub from the catalogue are found like the ones a home was drawn with: by the camera coverage, the snow the wind presses against walls, the height map and the materials. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
globalThis.document ??= { hidden: false, createElement: () => ({ getContext: () => null }) };
const W = '../custom_components/windowlit/www/windowlit/', THREE = await import(W + 'three.module.min.js'), { calculate } = await import(W + 'fn/camera-coverage.js'), { bodiesOf } = await import(W + 'fn/wall-snow.js'), { placedSolid } = await import(W + 'fn/plant-heights.js');
const { TYPES, buildObject, types } = await import(W + 'fn/kit.js'); await types(async (p) => JSON.parse(await readFile(new URL(W + 'fn/' + p, import.meta.url), 'utf8')));
const thing = (type, x, z, more = {}) => ({ type, nameLabel: TYPES[type].nameLabel, m: TYPES[type].m, f: TYPES[type].f, x, z, y: 0, aimDir: 0, ...more });

function card(items, more = {}) {
  const object = Object.entries(items).map(([id, f]) => buildObject(id, f).o), box = new Map();
  for (const o of object) { const b = new THREE.Box3(), v = new THREE.Vector3(); for (const { p } of o.d) for (let i = 0; i < p.length; i += 3) b.expandByPoint(v.set(p[i] / 100, p[i + 1] / 100, p[i + 2] / 100)); box.set(o.n, b); }
  const k = { _data: { object, material: {}, room: [], hooks: { lampObject: {} }, openings: [], planItems: items, mark: { plot: [-10, -10, 10, 10], level: 0 } }, _room: [], _roomGroup: {}, _config: {}, _hass: { states: {} }, _entMesh: new Map(), _scen: new THREE.Scene(), _isLgh: () => false, _objBox: () => box,
    _entPoint: () => null, _entRoom: () => null, _entRegion: () => null, _roomAt: () => null, _iRoom: () => false, _itemsBox: (n) => box.get(n) || null, _itemsMiddle: () => null, _cam: new THREE.PerspectiveCamera(45, 1.6), _controls: { target: new THREE.Vector3() }, ...more };
  k._cam.position.set(5, 20, 30); return k;
}
const goals = async (k) => (await calculate(k, new Set(), async () => true)).goal.filter((g) => g.type === 'items').map((g) => g.text).sort();

test('the camera coverage names a shed and a tub from the catalogue, in the drawing and placed by hand, and not the hidden ones', async () => {
  assert.deepEqual(await goals(card({ fm_shed01: thing('eavesShedRight', -5, -5), fm_tubb01: thing('roundTub', 5, 5), fm_step01: thing('deckStep', 0, 5) })), ['Hot tub', 'Shed']);
  const own = { fm_shed01: thing('pitchedShed', -5, -5), fm_shed02: thing('eavesShedLeft', 5, -5), fm_woods1: thing('woodshed', 0, 5) }, k = card(own); k._data.planItems = {}; k._fmStorage = { ...own, fm_shed02: { ...own.fm_shed02, hidden: true } };
  assert.deepEqual(await goals(k), ['Shed'], 'a wood store is no shed');
  const two = card({ fm_shed01: thing('eavesShedRight', -5, -5), fm_shed02: thing('eavesShedLeft', 5, -5) }); two._data.plotBoundary = [[-9, -9], [0, -9], [0, 9], [-9, 9]]; assert.deepEqual(await goals(two), ['Shed'], 'the shed of a neighbour');
});
test('no point of the ground is asked for under a shed', async () => {
  const outdoor = async (items) => (await calculate(card(items), new Set(), async () => true)).outdoor, free = await outdoor({ fm_step01: thing('deckStep', 0, 0) }), shed = await outdoor({ fm_step01: thing('deckStep', 0, 0), fm_shed01: thing('eavesShedLeft', -5, -5) });
  assert.ok(free > 100 && shed < free, `${shed} of ${free}`);
});
test('snow is pressed against a placed shed, also one at an angle, and against nothing without walls', () => {
  const d = { bodyList: [{ box: [0, 0, 10, 6] }], room: [] }; assert.equal(bodiesOf(d).length, 1);
  const list = bodiesOf(d, { a: thing('eavesShedRight', 20, 10, { m: [400, 200, 250], aimDir: 90 }), b: thing('roundTub', 5, 9), c: thing('eavesShedLeft', 1, 1, { hidden: true }) }); assert.equal(list.length, 2);
  assert.deepEqual(list[1].box.map((v) => Math.round(v * 100) / 100), [19, 8, 21, 12]);
});
test('the new sheds stop the wind, and have boards on the walls and sheet metal on the roof; the step is wood', () => {
  for (const type of ['eavesShedLeft', 'eavesShedRight']) { assert.ok(placedSolid(type)); const m = buildObject('fm_x', thing(type, 0, 0)).o.d.map((q) => q.m); assert.ok(m.some((n) => n.endsWith('__shed')) && m.some((n) => n.endsWith('__shed_roof')), m.join()); }
  assert.ok(buildObject('fm_x', thing('deckStep', 0, 0)).o.d.every((q) => q.m.endsWith('__wood')));
});
