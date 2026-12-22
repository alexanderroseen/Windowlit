import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../custom_components/windowlit/www/windowlit/three.module.min.js';

globalThis.self = globalThis;
const { plantModelRef, plantType } = await import('../custom_components/windowlit/www/windowlit/plant3d.js');
const { strand, StringBatch } = await import('../custom_components/windowlit/www/windowlit/fn/plant-strings.js');
const plant = { id: 'L1', type: 'Lilac', nameLabel: 'Lilac' };
const parts = (month, snow = false) => { const cache = {}, shown = plantModelRef(THREE, plant, { isIt: 2026, month, snow, cache }).children.map((o) => o.geometry);
  return Object.entries(cache).filter(([k, g]) => k.startsWith('g_lilac') && shown.includes(g)).map(([k]) => k.split('_').pop()).sort(); };

test('a lilac is recognised in English and Swedish', () => {
  for (const type of ['Lilac', 'Syren', 'Syrén']) assert.equal(plantType({ type }), 'syren');
  assert.equal(plantType({ type: 'Syrénhortensia' }), 'syrenhortensia');
});
test('bare wood in winter, purple flower heads in summer, leaves only in autumn', () => {
  assert.deepEqual(parts(12), ['twigs', 'wood']);
  assert.deepEqual(parts(12, true), ['snow', 'twigs', 'wood']);
  assert.deepEqual(parts(7), ['flower', 'flower2', 'leaf', 'leaf2', 'twigs', 'wood']);
  assert.deepEqual(parts(9), ['leaf', 'leaf2', 'twigs', 'wood']);
});
test('the light string follows the bare winter crown, and everything can be released', () => {
  const cache = {}, model = plantModelRef(THREE, plant, { isIt: 2026, month: 12, cache }), box = new THREE.Box3().setFromObject(model.children[0]);
  const s = strand(model), top = Math.max(...s.bulbs.map((p) => p.y)), out = Math.max(...s.bulbs.map((p) => Math.hypot(p.x, p.z)));
  assert.ok(box.max.y > 1.5 && box.max.y < 2.6, `height ${box.max.y}`);
  assert.ok(top > 1.5 && top < 2.4 && out > 0.7 && out < 1.25 && s.bulbs.length >= 40, JSON.stringify([top, out, s.bulbs.length]));
  for (const resource of Object.values(cache)) resource.dispose();
});
test('the measured height decides how tall any plant is, in centimetres', () => {
  const top = (v) => { const g = plantModelRef(THREE, v, { isIt: 2026, month: 7 }), box = new THREE.Box3(); for (const o of g.children) if (o.material.opacity !== 0) box.expandByObject(o); return box.max.y; };
  assert.ok(Math.abs(top({ ...plant, heightCm: '250' }) - 2.5) < 0.35);
  assert.ok(Math.abs(top({ id: 'A', type: 'Hydrangea', category: 'Buske', nameLabel: 'Busk', heightCm: '110' }) - 1.1) < 0.05);
});
test('the string lights the branches next to it, and goes dark with the light', () => {
  const s = strand(plantModelRef(THREE, plant, { isIt: 2026, month: 12, snow: true })), scene = new THREE.Scene();
  assert.ok(s.glow.pos.length > 3000 && Math.max(...s.glow.power) > 0.5 && Math.min(...s.glow.power) < 0.1);
  const b = new StringBatch(scene, [{ target: { x: 1, y: 0, z: 2 }, entity: 'light.a', shape: s }]), colour = (st, [id]) => (st[id].state === 'on' ? { c: [255, 180, 90], br: 1 } : null);
  b.update({ 'light.a': { state: 'on', attributes: {} } }, colour); assert.equal(b.lit.visible, true); assert.ok(Math.max(...b.shineTint.array) > 0.2);
  b.update({ 'light.a': { state: 'off', attributes: {} } }, colour); assert.equal(b.lit.visible, false);
});
test('a young tree gets its measured height while its stakes stay about a metre', () => {
  const tops = (height, month) => { const g = plantModelRef(THREE, { id: 'Y', type: 'Prydnadsapel', category: 'Prydnadsträd', nameLabel: 'Young', planted: '2025', heightCm: height }, { isIt: 2026, month, snow: month === 12 }), all = new THREE.Box3(), stakes = [];
    g.updateMatrixWorld(true);
    for (const o of g.children) { if (o.material.opacity === 0) continue; const b = new THREE.Box3().setFromObject(o); all.union(b); if (Math.abs(Math.abs(o.position.x) - 0.22) < 1e-6 && Math.abs(o.scale.x - 0.028) < 1e-6) stakes.push(b.max.y); }
    return { top: all.max.y, stakes }; };
  for (const month of [7, 12]) for (const height of ['130', '300']) {
    const t = tops(height, month);
    assert.ok(Math.abs(t.top - height / 100) < 0.12, JSON.stringify({ month, height, ...t }));
    assert.equal(t.stakes.length, 2); assert.ok(t.stakes.every((y) => y > 0.95 && y < 1.05)); 
  }
});
test('the width can be set on its own and leaves the height alone', () => {
  const size = (v, month) => { const g = plantModelRef(THREE, { id: 'W', category: 'Buske', nameLabel: 'W', ...v }, { isIt: 2026, month, snow: month === 12 }), b = new THREE.Box3(); g.updateMatrixWorld(true);
    for (const o of g.children) if (o.material.opacity !== 0) b.expandByObject(o); const s = b.getSize(new THREE.Vector3()); return { w: Math.max(s.x, s.z), top: b.max.y }; };
  for (const type of ['Syrén', 'Hydrangea', 'Prydnadsapel']) for (const month of [7, 12]) {
    const a = size({ type, heightCm: '200' }, month), b = size({ type, heightCm: '200', widthCm: '120' }, month), what = JSON.stringify({ type, month, a, b });
    assert.ok(Math.abs(b.w - 1.2) < 0.16, what);   // five bare twigs do not fill the whole circle assert.ok(Math.abs(b.top - 2) < 0.3 && Math.abs(a.top - b.top) < 0.12, what);
  }
});
test('a hydrangea has large flower heads in summer and only bare canes in winter, at the measured size', () => {
  const v = { id: 'H', type: 'Hortensia', category: 'Blommor', nameLabel: 'Incrediball', heightCm: '120', widthCm: '130' };
  const look = (month, snow = false, plant = v) => { const cache = {}, g = plantModelRef(THREE, plant, { isIt: 2026, month, snow, cache }), shown = g.children.map((o) => o.geometry), box = new THREE.Box3(); g.updateMatrixWorld(true);
    for (const o of g.children) if (o.material.opacity !== 0) box.expandByObject(o);
    return { parts: Object.entries(cache).filter(([k, q]) => k.startsWith('g_hydrangea') && shown.includes(q)).map(([k]) => k.split('_').pop()).sort(), box, tris: shown.reduce((n, q) => n + q.attributes.position.count / 3, 0) }; };
  assert.deepEqual(look(7).parts, ['flower', 'flower2', 'leaf', 'leaf2', 'wood']);
  assert.deepEqual(look(5).parts, ['leaf', 'leaf2', 'wood']);
  assert.deepEqual(look(12).parts, ['wood']); assert.deepEqual(look(1, true).parts, ['snow', 'wood']);
  for (const month of [7, 12]) { const { box, tris } = look(month), s = box.getSize(new THREE.Vector3()); assert.ok(Math.abs(box.max.y - 1.2) < 0.12 && Math.abs(Math.max(s.x, s.z) - 1.3) < 0.05, JSON.stringify({ month, y: box.max.y, s })); assert.ok(tris < 6500, String(tris)); }
  assert.deepEqual(look(7, false, { ...v, type: 'Panicle hydrangea', nameLabel: 'Limelight' }).parts, look(7).parts);
});
