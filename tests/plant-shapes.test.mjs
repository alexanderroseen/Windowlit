import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../custom_components/windowlit/www/windowlit/three.module.min.js';
import { diesDown, fetchTrees, plantModelRef, plantType, treeSpecies } from '../custom_components/windowlit/www/windowlit/plant3d.js';
import { LISTED } from '../custom_components/windowlit/www/windowlit/fn/garden-plants.js';
import { rows as PLANTS } from '../custom_components/windowlit/www/windowlit/fn/home-templates-plants.js';

const NAMES = { Blåbär: 'blabar', Blueberry: 'blabar', Blåbärstry: 'blabarstry', Honeyberry: 'blabarstry', 'Svarta vinbär': 'vinbar', Blackcurrant: 'vinbar', Krusbär: 'krusbar', Gooseberry: 'krusbar',
  Hallon: 'hallon', Raspberry: 'hallon', Björnbär: 'bjornbar', Körsbärsbuske: 'korsbarsbuske', Körbärsbuske: 'korsbarsbuske', Körsbärsbenved: 'benved', Schersmin: 'schersmin', Snöbollsbuske: 'snoboll', Spirea: 'spirea',
  Thuja: 'thuja', Gran: 'barrtrad', Pine: 'barrtrad', Rönn: 'lov', Birch: 'lov', Äpple: 'frukttrad', Pear: 'frukttrad', Plum: 'frukttrad', Prydnadsapel: 'prydnadsapel', Tuvrör: 'tuvror', Funkia: 'funkia', Hosta: 'funkia',
  Humle: 'humle', Rhubarb: 'rabarber', Chives: 'gras', Peony: 'perenn', Lavender: 'perenn', Tulip: 'perenn', Hydrangea: 'hortensia', Lilac: 'syren', 'Syrénhortensia': 'syrenhortensia' };
const draw = (v, month, snow = false) => {
  const cache = {}, g = plantModelRef(THREE, { id: 'P1', category: '', nameLabel: '', planted: '2023', ...v }, { isIt: 2026, month, snow, cache }), box = new THREE.Box3(), colours = new Set(); let tris = 0;
  g.updateMatrixWorld(true);
  for (const o of g.children) if (o.material.opacity !== 0) { box.expandByObject(o); colours.add('#' + o.material.color.getHexString()); tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; }
  const s = box.getSize(new THREE.Vector3()); return { top: box.max.y, low: box.min.y, wide: Math.max(s.x, s.z), tris, colours, g };
};
const GREEN = ['#4e7d3a', '#3a5f2c', '#4f6f5a', '#7da64c', '#8aa05a'];

test('Swedish and English plant names find the right shape', () => {
  for (const [type, want] of Object.entries(NAMES)) assert.equal(plantType({ type }), want, type);
  assert.equal(plantType({ category: 'Ornamental shrubs', nameLabel: 'Unknown' }), 'shrub');
  assert.equal(plantType({ category: 'Fruktträd' }), 'frukttrad');
});
test('every plant keeps its measured height and width, stands on the ground and stays light to draw', () => {
  for (const type of Object.keys(NAMES)) for (const month of [5, 7, 10]) {
    const a = draw({ type, heightCm: '150', widthCm: '100' }, month), what = JSON.stringify({ type, month, top: a.top, wide: a.wide, low: a.low, tris: a.tris });
    assert.ok(Math.abs(a.top - 1.5) < 0.3 || (type === 'Tuvrör' && month === 5), what);   // reed grass sends up its plumes in July assert.ok(Math.abs(a.wide - 1) < 0.25, what); assert.ok(a.low > -0.12, what); assert.ok(a.tris > 60 && a.tris < 6500, what);
  }
});
test('leaves in summer, bare branches in winter, and evergreens stay green', () => {
  for (const type of Object.keys(NAMES)) {
    const green = (month) => GREEN.some((c) => draw({ type }, month).colours.has(c)), evergreen = /thuja|barrtrad/.test(NAMES[type]);
    assert.equal(green(7) || evergreen, true, type); assert.equal(green(1), false, type);
    if (evergreen) assert.ok(draw({ type }, 1).colours.has('#355a3c'), type);
    const snowy = draw({ type }, 1, true); assert.ok(snowy.tris > 0, type);
  }
  assert.ok(draw({ type: 'Äpple' }, 1, true).colours.has('#eef3fb'));
  assert.equal(diesDown({ type: 'Hosta' }), true); assert.equal(diesDown({ type: 'Blueberry' }), false); assert.equal(diesDown({ type: 'Hortensia' }), false);
});
test('fruit and flowers come in their season with the colour the name tells', () => {
  const has = (v, month, c) => draw(v, month).colours.has(c);
  assert.ok(has({ type: 'Vinbär', nameLabel: 'Svarta vinbär' }, 7, '#22232a')); assert.ok(has({ type: 'Vinbär', nameLabel: 'Rosetta - Röda' }, 7, '#c0392b'));
  assert.ok(!has({ type: 'Hallon' }, 5, '#c0392b') && has({ type: 'Hallon' }, 8, '#c0392b') && has({ type: 'Hallon', nameLabel: 'Sugana Yellow' }, 8, '#e8c84a'));
  assert.ok(has({ type: 'Äpple' }, 5, '#f2f0e6') && !has({ type: 'Äpple' }, 7, '#f2f0e6') && has({ type: 'Äpple' }, 9, '#c0392b'));
});
test('only newly planted trees have stakes, and the same plant always looks the same', () => {
  const stakes = (planted) => draw({ type: 'Äpple', planted }, 7).colours.has('#b48a5a');
  assert.equal(stakes('2025'), true); assert.equal(stakes('2019'), false); assert.equal(stakes(''), false);
  const a = draw({ type: 'Benved' }, 7), b = draw({ type: 'Benved' }, 7); assert.equal(a.top, b.top); assert.equal(a.wide, b.wide); assert.equal(a.tris, b.tris);
});
const TREES = { birch: ['Björk', 'Birch'], maple: ['Lönn', 'Maple'], rowan: ['Rönn', 'Mountain ash'], spruce: ['Gran', 'Spruce'], scotsPine: ['Tall', 'Pine'] }, big = (type, more) => ({ type, heightCm: '800', planted: '2010', ...more });
test('the plant list knows which trees the catalogue has a model of, in Swedish and English', () => {
  for (const [want, names] of Object.entries(TREES)) for (const type of names) assert.equal(treeSpecies({ type }), want, type);
  for (const type of ['Ek', 'Oak', 'Äpple', 'Thuja', 'Blåbär', 'Dvärgbjörk']) assert.equal(treeSpecies({ type }), null, type);
  assert.equal(treeSpecies({ category: 'Träd', nameLabel: 'Skogslönn' }), 'maple');
});
test('a tree in the list looks like its species, as big as before, and follows the seasons', async () => {
  const names = Object.values(TREES).flat(), before = Object.fromEntries([...names, 'Ek'].flatMap((type) => [7, 1].map((m) => [type + m, draw(big(type), m)]))), young = draw({ type: 'Tall', planted: '' }, 7);
  assert.ok(!before.Björk7.colours.has('#e8e4dc'), 'without the drawings it is any tree');
  assert.equal(await fetchTrees([{ type: 'Ek' }, null]), false, 'nothing is fetched for a garden without them'); assert.equal(await fetchTrees([{ type: 'Björk' }]), true); assert.equal(await fetchTrees([{ type: 'Björk' }]), false);
  for (const [kind, both] of Object.entries(TREES)) for (const type of both) {
    const a = draw(big(type), 7), b = before[type + 7], what = JSON.stringify({ type, top: a.top, was: b.top, wide: a.wide, before: b.wide, tris: a.tris });
    assert.ok(a.colours.has(LISTED[kind][1]), 'its bark ' + what); assert.ok(Math.abs(a.top - 8) < 0.1 && Math.abs(a.top - b.top) < 0.35, what); assert.ok(Math.abs(a.wide / b.wide - 1) < 0.3, what); assert.ok(Math.abs(a.low) < 0.05 && a.tris < 2500, what);
    const winter = draw(big(type), 1), snow = draw(big(type), 1, true); assert.equal(winter.colours.has(LISTED[kind][0]), kind === 'spruce' || kind === 'scotsPine', 'bare in January ' + type); assert.ok(snow.colours.has('#eef3fb') && !winter.colours.has('#eef3fb'), 'snow ' + type); assert.ok(winter.top > 7.2, 'as high in winter ' + winter.top);
  }
  assert.ok(draw(big('Björk'), 10).colours.has('#e8c84a')); assert.ok(draw(big('Lönn'), 10).colours.has('#d0782c')); assert.ok(draw(big('Rönn'), 10).colours.has('#b0392c'));
  for (const m of [7, 1]) { const a = draw(big('Ek'), m), b = before['Ek' + m]; assert.deepEqual([a.top, a.wide, a.tris, ...a.colours], [b.top, b.wide, b.tris, ...b.colours], 'an oak is as before'); }
  const pine = draw({ type: 'Tall', planted: '' }, 7); assert.deepEqual([pine.top, pine.wide, pine.tris], [young.top, young.wide, young.tris], 'a small pine is as before');
});
test('the trunk stands where the tree is planted, inside its protection, and two trees do not look the same', async () => {
  await fetchTrees([{ type: 'Björk' }]);
  for (const [kind, [type]] of Object.entries(TREES)) if (kind !== 'spruce' && kind !== 'scotsPine') for (const id of ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']) {
    const { g } = draw({ id, type, planted: '2025' }, 7), foot = new THREE.Box3(), at = new THREE.Vector3(); let guard = null;
    for (const o of g.children) {
      const c = '#' + o.material.color.getHexString(), p = o.geometry.attributes.position; if (o.material.opacity === 0) continue;
      if (c === LISTED[kind][1]) for (let i = 0; i < p.count; i++) { at.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (at.y < 0.02) foot.expandByPoint(at); }
      else if (o.position.x === 0 && o.position.z === 0 && Math.abs(o.scale.x - o.scale.z) < 1e-9 && o.scale.x < 0.2) guard = new THREE.Box3().setFromObject(o);
    }
    const mid = foot.getCenter(new THREE.Vector3()); assert.ok(Math.hypot(mid.x, mid.z) < 0.01, `${type} ${id} ${mid.x} ${mid.z}`);
    assert.ok(guard && guard.min.x <= foot.min.x && guard.max.x >= foot.max.x && guard.min.z <= foot.min.z && guard.max.z >= foot.max.z, `the protection goes round the trunk ${type} ${id}`);
  }
  const shape = (id) => { const { g } = draw({ id, ...big('Björk') , planted: '2010' }, 7), b = new THREE.Box3().setFromObject(g); return [b.min.x, b.max.x, b.min.z, b.max.z].map((x) => x.toFixed(2)).join(); };
  assert.ok(new Set(['T01', 'T02', 'T03', 'T04', 'T05', 'T06', 'T07', 'T08'].map(shape)).size > 3, 'neighbours in the list too'); assert.equal(shape('A'), shape('A'));
});
test('the plant list and the catalogue have the same colours for the same tree', () => {
  for (const [type, colours] of Object.entries(LISTED)) assert.deepEqual(PLANTS[type].f, colours, type);
});
