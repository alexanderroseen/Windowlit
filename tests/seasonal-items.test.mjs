import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
globalThis.self = globalThis; globalThis.location ||= { search: '' };
const base = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url);
const { THREE } = await import(new URL('../overview.js', base));
const { types, layerOn, templates } = await import(new URL('kit.js', base));
const { updateSeasonalItems } = await import(new URL('seasonal-items.js', base));
const trees = (await import(new URL('trees.js', base))).default;
await types(async (path) => JSON.parse(await readFile(new URL(path, base), 'utf8')));

const layer = { fm_apple1: { type: 'appleTree', nameLabel: 'Apple', x: 2, y: 0, z: 3, aimDir: 20, m: [180, 180, 350], f: ['#4e7d3a', '#c0392b'] }, fm_sofa1: { type: 'sofa', nameLabel: 'Sofa', x: 0, y: 0, z: 0, aimDir: 0, m: [200, 90, 80], f: ['#808080'] } };
test('placed plants change with the season; furniture is left alone', async () => {
  await templates(layer);
  const house = () => ({ object: [], material: {}, room: [], lamps: [] }), summer = layerOn(house(), layer, { month: 9, snow: false }).d, winter = layerOn(house(), layer, { month: 1, snow: true }).d;
  assert.ok(summer.material.fm_c0392b && !summer.material.fm_eef3fb); assert.ok(winter.material.fm_eef3fb && !winter.material.fm_4e7d3a);
  const group = new THREE.Group(), card = { _fmStorage: layer, _data: summer, _meshPerName: {}, _pickGoal: [] }, material = (name) => new THREE.MeshLambertMaterial({ color: card._data.material[name].c });
  for (const o of summer.object) card._meshPerName[o.n] = o.d.map((part) => { const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material(part.m)); mesh.name = o.n; group.add(mesh); card._pickGoal.push(mesh); return mesh; });
  const sofa = card._meshPerName.fm_sofa1.slice(), colours = () => card._meshPerName.fm_apple1.map((m) => '#' + m.material.color.getHexString());
  assert.equal(updateSeasonalItems(card, { month: 1, snow: true }, material), 1);
  assert.ok(colours().includes('#eef3fb') && !colours().includes('#4e7d3a')); assert.deepEqual(card._meshPerName.fm_sofa1, sofa);
  assert.equal(group.children.length, card._pickGoal.length); assert.equal(group.children.length, sofa.length + card._meshPerName.fm_apple1.length);
  const box = new THREE.Box3().setFromObject(card._meshPerName.fm_apple1[0]); assert.ok(box.max.y > 2.5 && box.max.y < 4 && box.min.x > 0.5 && box.max.x < 3.5, 'stays where it was placed');
  assert.equal(updateSeasonalItems(card, { month: 1, snow: true }, material), 0, 'nothing is drawn twice');
  assert.equal(updateSeasonalItems(card, { month: 9, snow: false }, material), 1); assert.ok(colours().includes('#4e7d3a'));
  assert.ok(!Object.keys(card._data.material).includes('fm_eef3fb') && card._data.material.fm_eef3fb, 'the colour of the snow can be read, but the house is the same: its saved pictures still count');
});

test('a greenhouse gets snow on its roof, and its glass never gives a shadow', async () => {
  const layer = { fm_green1: { type: 'greenhouse', nameLabel: 'Greenhouse', x: 2, y: 0, z: 3, aimDir: 20, m: [193, 319, 196], f: ['#cfe6e4', '#8f9a96'] } }; await templates(layer);
  const d = layerOn({ object: [], material: {}, room: [], lamps: [] }, layer, { month: 9, snow: false }).d, group = new THREE.Group(), card = { _fmStorage: layer, _data: d, _meshPerName: {}, _pickGoal: [] };
  const material = (name) => { const { c, o = 1 } = d.material[name]; return new THREE.MeshLambertMaterial({ color: c, opacity: o, transparent: o < 1 }); }, white = () => card._meshPerName.fm_green1.filter((m) => m.material.color.getHexString() === 'f4f8fd');
  card._meshPerName.fm_green1 = d.object[0].d.map((part) => { const m = material(part.m), mesh = new THREE.Mesh(new THREE.BufferGeometry(), m); mesh.castShadow = !m.transparent; mesh.name = 'fm_green1'; group.add(mesh); card._pickGoal.push(mesh); return mesh; });
  for (const [month, snow] of [[1, true], [7, false], [12, true]]) {
    assert.equal(updateSeasonalItems(card, { month, snow }, material), 1); assert.equal(white().length, snow ? 1 : 0); const glass = card._meshPerName.fm_green1.filter((m) => m.material.transparent);
    assert.equal(glass.length, 1); assert.equal(glass[0].castShadow, false); assert.ok(card._meshPerName.fm_green1.some((m) => m.castShadow), 'the frame does');
  }
});

test('the thujas of a home are narrow and get snow', async () => {
  const cone = (x, y) => ({ p: [x - 40, 15, 0, x + 40, 15, 0, x, y, 30], i: [0, 1, 2], m: 'barr_1' });
  let month = 7; const old = new THREE.Mesh(new THREE.BufferGeometry()); old.name = 'tuja_0_0';
  const card = { _scen: new THREE.Scene(), _level: { shadows: true }, _data: { mark: { level: 0 }, tree: [], object: [{ n: 'tuja_0_0', d: [cone(100, 210)] }, { n: 'tuja_1_0', d: [cone(300, 210)] }] }, _meshPerName: { tuja_0_0: [old] }, _pickGoal: [], _snow_on: false, _seasonMonth: () => month, _drawNow() {} };
  await trees.start({ card });
  const own = card._meshPerName.tuja_0_0.filter((m) => m !== old), snow = trees.snowMesh;
  assert.equal(old.visible, false); assert.equal(snow.length, 2); assert.ok(snow.every((m) => !m.visible), 'no snow in summer');
  const size = new THREE.Box3().setFromObject(own[1]).getSize(new THREE.Vector3()); assert.ok(size.y > 2 && size.y < 2.2 && Math.max(size.x, size.z) < 0.75, JSON.stringify(size));
  month = 12; card._snow_on = true; trees.instant(); assert.ok(snow.every((m) => m.visible), 'snow in winter'); assert.ok(own[1].visible, 'still green');
  trees.stop(); assert.equal(old.visible, true); assert.deepEqual(card._meshPerName.tuja_0_0, [old]);
});
