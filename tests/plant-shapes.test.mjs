import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../custom_components/windowlit/www/windowlit/three.module.min.js';
import { diesDown, plantModelRef, plantType } from '../custom_components/windowlit/www/windowlit/plant3d.js';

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
