/* A garden spotlight lights the tree it stands by, in every season, and nothing is left when it is turned off. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from '../custom_components/windowlit/www/windowlit/three.module.min.js';
import './lamp-home.mjs';
const W = '../custom_components/windowlit/www/windowlit/fn/';
const { TreeLight, crownOf, grows, nearestTree, spotsOf, treeTint } = await import(W + 'tree-light.js'), { TYPES, templates } = await import(W + 'kit.js');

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
test('a lamp set to green or red lights the tree in that colour, a warm one in a paler light, and none makes it plain white', () => {
  const t = (...c) => treeTint(new THREE.Color(...c)).toArray();
  const [r, g, b] = t(0, 1, 0.05); assert.ok(g > 0.9 && r < 0.2 && b < 0.2, 'green'); const red = t(1, 0.05, 0); assert.ok(red[0] > 0.9 && red[1] < 0.25 && red[2] < 0.2, 'red'); const blue = t(0.1, 0.2, 1); assert.ok(blue[2] > 0.9 && blue[0] < 0.3, 'blue');
  const warmer = t(1, 0.5, 0.2); assert.ok(warmer[1] > 0.6 && warmer[2] > 0.4, 'warm white');
  const trunk = mesh(1, 0, 4, 0xffffff), scene = new THREE.Scene(); scene.add(trunk);
  const T = new TreeLight({ _scen: scene, _lampFm: [['light.spot', lamp(0, 0, 90)]], _outdoor: [], _data: {}, _meshPerName: { trad_1: [trunk] } }), most = (night, br) => { T.update(night, () => ({ colour: warm.colour, br })); return [...T.lit.values()][0].mats[0].uniforms.most.value; };
  assert.ok(most(1, 1) < 0.5, 'snow keeps its shape'); assert.ok(most(1, 0.3) < most(1, 1)); assert.ok(most(0, 1) < most(1, 1) / 2, 'less by day');
});
test('the trees may come after the lamp is lit', () => {
  const trunk = mesh(1, 0, 4), scene = new THREE.Scene(), k = { _scen: scene, _lampFm: [['light.spot', lamp(0, 0, 90)]], _outdoor: [], _data: {}, _meshPerName: {} }, T = new TreeLight(k), n = () => [...T.lit.values()][0].mats.length;
  T.update(1, () => warm); assert.equal(n(), 0); scene.add(trunk); k._meshPerName = { trad_1: [trunk] }; T.update(1, () => warm); assert.equal(n(), 1);
});
test('the box round a plant that is only there to be tapped is not lit', () => {
  for (const own of [{ transparent: true, opacity: 0 }, { visible: false }, { colorWrite: false }]) {
    const trunk = mesh(1, 0, 4), tap = new THREE.Mesh(new THREE.BoxGeometry(2, 4, 2), new THREE.MeshBasicMaterial(own)), plant = new THREE.Group(), plants = new THREE.Group(), scene = new THREE.Scene(); plant.add(trunk, tap); plants.add(plant); scene.add(plants);
    const T = new TreeLight({ _scen: scene, _plantGroup: plants, _lampFm: [['light.spot', lamp(0, 0, 90)]], _outdoor: [], _data: {}, _meshPerName: {} }); T.update(1, () => warm); assert.equal([...T.lit.values()][0].mats.length, 1, JSON.stringify(own));
  }
});
/* What the shader does, counted in the same way: how much of the lamp is left at a height in the middle of the crown. */
const left = ({ base, thick }, lamp, p, box) => {
  const far = Math.hypot(...p.map((v, i) => v - lamp[i])), way = p.map((v, i) => (v - lamp[i]) / far + 1e-5), low = [box.min.x, base, box.min.z], top = box.max.toArray();
  return Math.exp(-thick * (Math.abs(way[1]) + 0.3 * Math.hypot(way[0], way[2])) * Math.max(0, far - Math.max(0, ...way.map((d, i) => Math.min((low[i] - lamp[i]) / d, (top[i] - lamp[i]) / d)))));
};
const { treeGeo } = await import(W + 'tree-shapes.js');
const crown = (species, bare) => {
  const g = treeGeo(THREE, species, 6, 2, 31, 1), parts = [g.trunk, bare ? null : g.lov].filter(Boolean).map((x) => new THREE.Mesh(x, new THREE.MeshLambertMaterial())), box = new THREE.Box3(); for (const m of parts) { m.updateMatrixWorld(); box.expandByObject(m); }
  const c = crownOf(parts, box), lamp = [box.min.x - 0.3, 0.1, 0], at = (f) => left(c, lamp, [0, c.base + (box.max.y - c.base) * f, 0], box);
  return { ...c, low: at(0.05), mid: at(0.5), top: at(0.95) };
};
test('a spruce stops the light at its lowest branches, leaves are lit from below, and a bare tree is lit all through', () => {
  const spruce = crown('spruce'), leaves = crown('birch'), bare = crown('birch', true); if (process.env.SHOW) console.log({ spruce, leaves, bare });
  assert.ok(spruce.base < 1.2, 'the branches of a spruce begin near the ground'); assert.ok(spruce.thick > leaves.thick * 0.8 && leaves.thick > bare.thick * 3, 'needles and leaves stop the light, twigs do not');
  assert.ok(spruce.mid < 0.2 && spruce.top < 0.06, 'hardly any light gets past the first branches'); assert.ok(leaves.top < 0.35 && leaves.low > leaves.top * 2, 'the crown is lit underneath'); assert.ok(bare.top > 0.6, 'a bare tree is lit to the top');
});
/* The beam as in the shader: narrow in an open tree, wide under a dense one. */
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const beamOf = (thick, aim) => { const open = Math.exp(-thick * 1.5); return step(-0.3, 0.4, aim) * (1 - open) + step(0.45, 0.9, aim) * open; };
test('a spruce is lightest on its lowest branches and darker the higher up, also where the lamp stands in among them', () => {
  const c = { base: -0.7, thick: 0.9 }, box = new THREE.Box3(new THREE.Vector3(-2.6, -1.5, -2.5), new THREE.Vector3(2.6, 8.5, 2.5));   // as measured on a real one: 10 m high
  for (const lamp of [[-0.5, -0.1, -0.4], [-2.9, -0.1, 0]]) {
    const to = [0 - lamp[0], -1.5 + 10 * 0.62 - lamp[1], 0 - lamp[2]], l = Math.hypot(...to), axis = to.map((v) => v / l);
    const seen = (y, a) => { const r = 2.5 * (1 - (y + 0.7) / 9.2), p = [Math.cos(a) * r, y, Math.sin(a) * r], d = p.map((v, i) => v - lamp[i]), far = Math.hypot(...d); return left(c, lamp, p, box) * beamOf(c.thick, d.reduce((s, v, i) => s + v / far * axis[i], 0)) / (0.8 + far * far * 0.06); };
    const round = (y) => Array.from({ length: 12 }, (_, i) => seen(y, i * Math.PI / 6)).reduce((a, b) => a + b) / 12, low = round(0.2), mid = round(2.5), high = round(6);
    assert.ok(low > mid * 2 && mid > high * 2 && low > 0.15, JSON.stringify([lamp, low, mid, high]));
  }
});
test('the light in a tree does not depend on where it is looked at from', () => {
  const src = readFileSync(new URL(W + 'tree-light.js', import.meta.url), 'utf8'), frag = src.slice(src.indexOf('const FRAG'), src.indexOf('const seen')); assert.doesNotMatch(frag, /cameraPosition|gl_FrontFacing/); assert.match(frag, /abs\(dot\(n, way\)\)/);
});
test('a whole wood drawn in one piece is not the tree beside the lamp', () => {
  const wood = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 6, 6), new THREE.MeshLambertMaterial(), 2), far = new THREE.Matrix4(); wood.setMatrixAt(0, far.makeTranslation(-40, 3, 0)); wood.setMatrixAt(1, far.makeTranslation(40, 3, 0));
  const all = new THREE.Group(), scene = new THREE.Scene(); all.name = 'trad_former'; all.add(wood); scene.add(all);
  const T = new TreeLight({ _scen: scene, _lampFm: [['light.spot', lamp(0, 0, 90)]], _outdoor: [], _data: {}, _meshPerName: {} }); assert.equal(T.trees().length, 0); T.update(1, () => warm); assert.equal([...T.lit.values()][0].mats.length, 0);
});
test('a tree of many small pieces is counted as the same tree in one piece', () => {
  const geo = new THREE.SphereGeometry(0.2, 8, 6), many = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial(), 60), box = new THREE.Box3(new THREE.Vector3(-1, 0, -1), new THREE.Vector3(1, 3, 1)), one = []; many.updateMatrixWorld();
  for (let i = 0; i < 60; i++) { const M = new THREE.Matrix4().makeTranslation(Math.sin(i) * 0.8, 1 + (i % 20) / 10, Math.cos(i) * 0.8); many.setMatrixAt(i, M); const m = new THREE.Mesh(geo, many.material); m.matrixWorld.copy(M); one.push(m); }
  const a = crownOf([many], box), b = crownOf(one, box); assert.ok(Math.abs(a.thick - b.thick) < b.thick * 0.1, `${a.thick} ${b.thick}`); assert.ok(Math.abs(a.base - b.base) < 0.2); assert.ok(a.base > 0.5);
});
