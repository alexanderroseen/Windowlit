import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.self = globalThis;
const W = '../custom_components/windowlit/www/windowlit/';
const { Methods } = await import(W + 'fn/string-lights.js');
const follow = await import(W + 'fn/lamp-follow.js');
const THREE = await import(W + 'three.module.min.js');

const FORM = { d: [[[0, 2, 0], [4, 2, 0]]], cc: 1, s: 0, f: 'own' }, POINTS = [0, 1, 2, 3, 4].map((x) => [x, 2, 0]);
const saved = () => [2, 0, { form: structuredClone(FORM), p: structuredClone(POINTS) }];

/** A card with one outdoor string, drawn from its light points, and a plant. */
function card(value) {
  class Card {}
  for (const n of Object.getOwnPropertyNames(Methods.prototype)) if (n !== 'constructor') Card.prototype[n] = Methods.prototype[n];
  const k = new Card(), pos = { plant: [0, 0] };
  const build = (u) => {
    const pts = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial());
    pts.geometry.setAttribute('position', new THREE.Float32BufferAttribute(u.p.flat(), 3));
    const o = { ...u, form0: u.body, pts, mat: [pts.material] }; k._outdoor.push(o); return o;
  };
  Object.assign(k, {
    _outdoor: [], _allMat: [], _scen: new THREE.Scene(), _panel: { hidden: true }, _lampDone: true, _newerL: {}, _lampPos: { 'light.s': value }, _lfL: follow,
    _alwaysReg: { plants: [{ id: 'plant', guess: [0, 0] }] }, _alwaysMode: (id) => pos[id], _outdoorBuild: build, _drawNow() {}, _lampGroundPlace() {},
    _lampAssign(id, x, z) { const L = k._lampM.get(id); L.meshes[0].position.x = x - L.c0.x; L.meshes[0].position.z = z - L.c0.z; },
    async _others(key, change) { k.key = key; const v = structuredClone(k._lampPos), r = change(v); if (!(r && r.write === null)) k._lampPos = JSON.parse(JSON.stringify(v)); },
  });
  const outdoor = build({ ent: ['light.s'], style: 'lightString', p: [[8, 2, 8], [9, 2, 8]] });
  k._lampM = new Map([['light.s', { meshes: [outdoor.pts], c0: new THREE.Vector3(8.5, 2, 8), outdoor, simple: false }]]);
  return { k, pos };
}
const lights = (k) => { const { pts } = k._lampM.get('light.s').outdoor, a = pts.geometry.attributes.position, o = pts.position; return Array.from({ length: a.count }, (_, i) => [a.getX(i) + o.x, a.getY(i) + o.y, a.getZ(i) + o.z].map((v) => Math.round(v * 100) / 100 + 0)); };

test('a string with its own shape stays with its plant when the string is drawn again', () => {
  const { k, pos } = card(saved()); k._slingRead('light.s'); k._followPlant = { 'light.s': { v: 'plant', d: [2, 0] } };
  pos.plant = [5, 3]; follow.stand(k);
  const there = POINTS.map(([x, y, z]) => [x + 5, y, z + 3]);
  assert.deepEqual(lights(k), there);
  k._newerL = { 'light.s': {} }; k._slingNewer();   // the lamps are read again: Home Assistant got a new lamp
  assert.deepEqual(lights(k), there);
});
test('a shape saved on another screen is where that screen put it, and goes on following from there', () => {
  const { k, pos } = card(saved()); k._slingRead('light.s'); k._followPlant = { 'light.s': { v: 'plant', d: [2, 0] } };
  const v = saved(); v[0] += 1; for (const p of [...v[2].p, ...v[2].form.d[0]]) p[0] += 1;
  k._slingNewItem({ 'light.s': v }); follow.stand(k);
  assert.deepEqual(lights(k), POINTS.map(([x, y, z]) => [x + 1, y, z]));
  pos.plant = [0, 2]; follow.stand(k);
  assert.deepEqual(lights(k), POINTS.map(([x, y, z]) => [x + 1, y, z + 2]));
});
test('a broken shape is drawn from the light points saved beside it', () => {
  for (const form of [null, {}, { d: [], cc: 1 }, { d: [[[0, 0, 0], ['x', 0, 0]]], cc: 1 }, { ...FORM, cc: 0 }]) {
    const v = saved(); v[2].form = form; const { k } = card(v);
    assert.equal(k._slingRead('light.s'), true); assert.deepEqual(lights(k), POINTS);
    assert.deepEqual(k._slingNow('light.s').d, FORM.d);   // and it can be changed again
  }
});
test('what was only moved, or has no usable points, means what it always meant', () => {
  const broken = saved(); broken[2].form = {}; broken[2].p[1] = [1, 2];
  for (const v of [[2, 0], [2, 0, { p: POINTS }], broken, undefined]) { const { k } = card(v); assert.equal(k._slingRead('light.s'), false); assert.deepEqual(lights(k), [[8, 2, 8], [9, 2, 8]]); }
  const whole = saved(); whole[2].p[0] = [50, 2, 50]; const { k } = card(whole); k._slingRead('light.s');
  assert.deepEqual(lights(k), POINTS);   // a whole shape is still what counts, not the points beside it
});
test('a string that stands on a thing is moved and turned with it, and comes back when the move is undone', async () => {
  const { k } = card(saved()); k._slingRead('light.s');
  const size = { b: 5, d: 1, h: 2.2 }, a = { x: 2, z: 0, y: 0, aimDir: 0 }, b = { x: 10, z: 5, y: 0.5, aimDir: 90 };
  assert.equal(await k._slingCarry(size, a, b), 1); assert.equal(k.key, 'sg_utelampor_pos');
  assert.deepEqual(k._lampPos['light.s'][2].form.d, [[[10, 2.5, 7], [10, 2.5, 3]]]);
  assert.equal(k._lampPos['light.s'][2].p.length, 5); assert.deepEqual(k._lampPos['light.s'].slice(0, 2), [10, 5]);
  await k._slingCarry(size, b, a); assert.deepEqual(k._lampPos['light.s'], saved());
});
test('a string beside the thing, above it, on a plant or already taken along stays', async () => {
  const size = { b: 5, d: 1, h: 2.2 }, to = { x: 9, z: 9, y: 0 };
  for (const [from, setup, fresh] of [[{ x: 12, z: 0, y: 0 }], [{ x: 2, z: 0, y: -3 }], [{ x: 2, z: 0, y: 0 }, (k) => { k._followPlant = { 'light.s': { v: 'plant', d: [2, 0] } }; }], [{ x: 2, z: 0, y: 0 }, null, () => false]]) {
    const { k } = card(saved()); k._slingRead('light.s'); if (setup) setup(k);
    assert.equal(await k._slingCarry(size, from, to, fresh), 0); assert.deepEqual(k._lampPos['light.s'], saved());
  }
});
