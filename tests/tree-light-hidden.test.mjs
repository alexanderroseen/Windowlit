/* The light of a garden spotlight goes where its tree goes: out of the picture when the tree steps aside or the screensaver hides it, and back with it. A tree that is drawn together with other things is still a tree. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { THREE, drawn, lampHome } from './lamp-home.mjs';
const W = '../custom_components/windowlit/www/windowlit/';
const { TreeLight } = await import(W + 'fn/tree-light.js'), { default: trees } = await import(W + 'fn/trees.js'), { Picture } = await import(W + 'fn/idle-board.js'), kit = await import(W + 'fn/kit.js');

const mesh = (x, z = 0, h = 4) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, h, 1), new THREE.MeshLambertMaterial({ color: 0x558833 })); m.position.set(x, h / 2, z); return m; };
const lamp = { item: { type: 'lm_outdoorSpot', aimDir: 90 }, c0: new THREE.Vector3(0, 0.1, 0), meshes: [new THREE.Mesh()] }, on = () => ({ colour: new THREE.Color(1, 0.5, 0.2), br: 0.7 });
const lit = (scene) => { const l = []; scene.traverseVisible((o) => { if (o.isMesh && o.name === 'tree_light') l.push(o); }); return l; };
/** A garden with a lamp at 0, a tree in a group at 1.5 and, when asked for, another one at -2 that the lamp could reach too. */
function garden({ other = false, ...more } = {}) {
  const scene = new THREE.Scene(), all = new THREE.Group(), tg = new THREE.Group(); all.name = 'trad_former'; tg.add(mesh(1.5)); all.add(tg); scene.add(all);
  if (other) { const g = new THREE.Group(); g.add(mesh(-2)); all.add(g); }
  const k = { _scen: scene, _lampFm: [['light.spot', lamp]], _outdoor: [], _data: {}, _meshPerName: {}, ...more }, T = new TreeLight(k); T.update(1, on); return { k, scene, all, tg, T };
}
const at = (l) => l.map((c) => Math.round(new THREE.Vector3().setFromMatrixPosition(c.matrix).x * 10) / 10);

test('the light goes with the tree and comes back with it, without the lamps being looked at again', () => {
  const { scene, all, tg, T } = garden(); assert.equal(lit(scene).length, 1); const c = lit(scene)[0];
  tg.visible = false; assert.equal(lit(scene).length, 0, 'the camera moved, no lamp has changed'); T.update(1, on); assert.equal(lit(scene).length, 0);
  tg.visible = true; assert.deepEqual(lit(scene), [c], 'nothing is made again'); all.visible = false; assert.equal(lit(scene).length, 0, 'all of them hidden, as for a picture');
  all.visible = true; T.update(1, () => null); assert.equal(lit(scene).length, 0, 'the lamp is off');
});
test('the lamp does not light the next tree while its own is hidden', () => {
  const { scene, tg, T } = garden({ other: true }); assert.deepEqual(at(lit(scene)), [1.5]);
  tg.visible = false; T.update(1, on); assert.deepEqual(at(lit(scene)), []); tg.visible = true; T.update(1, on); assert.deepEqual(at(lit(scene)), [1.5]);
});
test('looking into the house: the tree in front steps aside with its light, and stands lit again from the other side', () => {
  const { k, scene, tg } = garden({ _cam: { position: new THREE.Vector3(6, 6, 20) }, _displayMode: 1, _drawNow() {} });
  const me = Object.assign(Object.create(trees), { k, forest: [], housePkt: [[0, 2.5, -10], [-5, 2.5, -15], [5, 2.5, -5]], garden: [{ tg, h: 7, r: 2 }], grp: { position: { y: 0 } } });
  me.obscures(); assert.equal(tg.visible, false); assert.equal(lit(scene).length, 0);
  k._cam.position.set(0, 6, -40); me.obscures(); assert.equal(tg.visible, true); assert.equal(lit(scene).length, 1);
});
test('the screensaver hides the tree with its light, and gives both back when it ends', () => {
  for (const what of ['the group of the tree', 'its only part']) {
    const { k, scene, tg, T } = garden({ other: true, _config: {} }), P = Object.create(Picture.prototype), o = what === 'its only part' ? tg.children[0] : tg; Object.assign(P, { k, stowed: new Set() });
    P.hide(o); T.update(1, on); assert.deepEqual(at(lit(scene)), [], what);
    for (const s of P.stowed) { s.userData.idleHidden = false; s.visible = true; } T.update(1, on); assert.deepEqual(at(lit(scene)), [1.5], what);
  }
});
test('with the plants on the same tree stands among them, and the light in it stays', () => {
  const scene = new THREE.Scene(), always = new THREE.Group(), plants = new THREE.Group(), part = new THREE.Group(), twin = new THREE.Group(), m = mesh(1.5); m.userData.always = 'oak'; part.add(m); always.add(part); plants.add(twin); scene.add(always, plants); plants.visible = false;
  const T = new TreeLight({ _scen: scene, _alwaysGroup: always, _plantGroup: plants, _plantMesh: new Map([['oak', twin]]), _lampFm: [['light.spot', lamp]], _outdoor: [], _data: {}, _meshPerName: {} }); T.update(1, on); assert.equal(lit(scene).length, 1);
  always.visible = false; plants.visible = true; assert.equal(lit(scene).length, 1); twin.visible = false; assert.equal(lit(scene).length, 0, 'the screensaver hides the twin'); plants.visible = false; assert.equal(lit(scene).length, 0);
});
test('the example home: every spotlight keeps its own tree when the things of the home are drawn together', async () => {
  const { demoSource } = await import(W + 'datasource/demo.js'), { readPlan } = await import(W + 'fn/planbuild.js'), { collect } = await import(W + 'fn/merged-meshes.js'), F = await import(W + 'fn/tree-shapes.js'), plants = await import(W + 'fn/garden-plants.js');
  const plan = JSON.parse(readFileSync(new URL(W + 'demo_homes/show-home.json', import.meta.url), 'utf8')), source = await demoSource({ plan, planName: 'show-home', language: 'en', permanent: false }), items = await source.readOut('sg_foremal');
  const k = await lampHome(await drawn(await readPlan(await source.readOut('sg_planritning'))), { items, states: Object.fromEntries(Object.values(items).filter((f) => /^light/.test(f.ent || '')).map((f) => [f.ent, 'on'])) });
  k._level.shadows = false; Object.assign(Object.create(trees), { k, f: F, plants }).build(); k._scen.updateMatrixWorld(true);
  const T = new TreeLight(k), kind = () => Object.fromEntries([...T.lit].map(([key, x]) => [key.replace(/.*spot_|#.*/g, ''), x.get ? items[x.get()[0].name]?.type || x.get()[0].name : null])), own = { birch: 'birch', apple: 'appleTree', cherry: 'cherryTree', hydrangea: 'panicleHydrangea' };
  T.update(1, on); assert.deepEqual(kind(), own);
  k._renderer = {}; collect(k); clearTimeout(k._pSam.t); assert.ok(k._pSam.it.length > 100, 'drawn together');
  T.update(1, on); assert.deepEqual(kind(), own, 'and not the maple behind the garage door');
});
