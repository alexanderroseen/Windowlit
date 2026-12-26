/* A garden spotlight lights the tree it stands by, in every season, and nothing is left when it is turned off. */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../custom_components/windowlit/www/windowlit/three.module.min.js';
import './lamp-home.mjs';
const W = '../custom_components/windowlit/www/windowlit/fn/';
const { TreeLight, grows, nearestTree, spotsOf } = await import(W + 'tree-light.js'), { TYPES, templates } = await import(W + 'kit.js');

const box = (x, z, h, r = 1) => ({ box: { min: { x: x - r, y: 0, z: z - r }, max: { x: x + r, y: h, z: z + r } } });
const mesh = (x, z, h, colour = 0x558833) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, h, 1), new THREE.MeshLambertMaterial({ color: colour })); m.position.set(x, h / 2, z); return m; };
const lamp = (x, z, aimDir = 0) => ({ item: { type: 'lm_outdoorSpot', aimDir }, c0: new THREE.Vector3(x, 0.1, z), meshes: [new THREE.Mesh()] });
const warm = { colour: new THREE.Color(1, 0.5, 0.2), br: 0.7 };

test('the nearest tree is lit, the one pointed at wins between two, and a tree far away or a low bed is not', () => {
  const west = box(-2, 0, 4), east = box(2, 0, 4), p = [0, 0.1, 0];
  assert.equal(nearestTree(p, 90, [west, east]), east); assert.equal(nearestTree(p, 270, [west, east]), west);
  assert.equal(nearestTree(p, null, [box(6, 0, 4)]), null); assert.equal(nearestTree(p, null, [box(1, 0, 0.3)]), null); assert.equal(nearestTree(p, null, []), null);
});
test('what grows is told without the whole catalogue', async () => {
  await templates({ a: { type: 'birch' }, b: { type: 'panicleHydrangea' } });
  assert.ok(grows(TYPES.birch)); assert.ok(grows(TYPES.panicleHydrangea)); assert.ok(!grows(TYPES.sofa)); assert.ok(!grows(undefined));
});
test('the light comes with the lamp, follows a tree that gets its leaves, and goes with the lamp and the house', () => {
  const trunk = mesh(1, 0, 4), leaves = mesh(1, 0, 5), scene = new THREE.Scene(); scene.add(trunk, leaves);
  const k = { _scen: scene, _lampFm: [['light.spot', lamp(0, 0, 90)]], _outdoor: [], _data: {}, _meshPerName: { trad_1: [trunk] } }, T = new TreeLight(k);
  const drawn = () => { const l = []; scene.traverse((o) => { if (o.isMesh && o.name === 'tree_light') l.push(o); }); return l; }, on = () => warm;
  T.update(1, () => null); assert.equal(drawn().length, 0, 'the lamp is off');
  T.update(1, on); assert.equal(drawn().length, 1); const first = drawn()[0], full = first.material.uniforms.strength.value;
  T.update(1, on); assert.equal(drawn()[0], first, 'nothing is made again when nothing has changed');
  T.update(0, on); assert.ok(first.material.uniforms.strength.value < full / 5, 'hardly seen by day');
  k._meshPerName = { trad_1: [trunk, leaves] }; T.update(1, on); assert.equal(drawn().length, 2, 'the leaves are lit too');
  T.update(1, () => null); assert.equal(drawn().length, 0); assert.ok(trunk.geometry.attributes.position, 'the shape of the tree is left alone');
  T.update(1, on); k._scen = new THREE.Scene(); T.update(1, () => null); assert.equal(drawn().length, 0, 'the house was built again');
});
test('a lamp of the house that follows a plant lights it, each of several spots has a place of its own', () => {
  const row = { ent: ['light.a'], follow: 'V1', p: [[1, 0, 2]], pts: { position: { x: 0.5, y: 0, z: 0 } } }, linked = { ...lamp(0, 0), row: { p: [[0, 0, 0], [3, 0, 0]] } };
  assert.deepEqual(spotsOf({ _outdoor: [row, { ent: ['light.b'], p: [[0, 0, 0]] }], _lampFm: [] }).map((s) => [s.ent, s.p]), [['light.a', [1.5, 0, 2]]]);
  assert.equal(spotsOf({ _outdoor: [], _lampFm: [['light.c', linked]] }).length, 2); assert.equal(spotsOf({ _lampFm: [['light.d', { ...lamp(0, 0), waits: true }]] }).length, 0);
});
