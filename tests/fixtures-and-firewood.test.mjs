import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
globalThis.document ??= { createElement: () => ({ style: {}, setAttribute() {}, append() {} }), head: { append() {} }, addEventListener() {} };
const W = '../custom_components/windowlit/www/windowlit/fn/';
const { fixtureLamp } = await import(W + 'lamps3d.js'), { homeTemplates } = await import(W + 'home-templates.js');

test('every part of a fixture belongs to the lamp that one of its parts is linked to', () => {
  const N = { armatur_uppner_entren_skarv: 'light.entrance_1', armatur_uppner_drive_skarv: 'light.drive', armatur_stralk: 'light.flood' };
  for (const part of ['fot', 'kropp', 'skarv', 'glas_ned', 'lock_upp']) { assert.equal(fixtureLamp('armatur_uppner_entren_' + part, N), 'light.entrance_1'); assert.equal(fixtureLamp('armatur_uppner_drive_' + part, N), 'light.drive'); }
  assert.equal(fixtureLamp('armatur_stralk', N), 'light.flood');
});
test('a fixture with no linked part is not given to another lamp', () => {
  const N = { armatur_stralk: 'light.flood', armatur_uppner_entren_skarv: 'light.entrance_1' };
  for (const n of ['armatur_kok_takspot', 'armatur_uppner_gavel_fot', 'armatur_uppner_entrentak_fot']) assert.equal(fixtureLamp(n, N), null, n);
});
test('the wood store holds split logs: many ends in three tones, inside the store, the same every time', () => {
  const T = homeTemplates(), draw = (b, d, h) => T.slopedWoodStore(b, d, h, h);
  for (const [b, d, h] of [[2.79, 1.096, 1.7], [1.2, 0.6, 1.1], [6, 1.5, 2.6]]) {
    const parts = draw(b, d, h), ends = parts.filter((p) => /^cut/.test(p.c)), tri = parts.reduce((n, p) => n + p.i.length / 3, 0);
    assert.deepEqual([...new Set(ends.map((p) => p.c))].sort(), ['cut', 'cut2', 'cut3']); assert.ok(tri <= 1500, `${b} m: ${tri}`); assert.ok(ends.reduce((n, p) => n + p.i.length / 3, 0) > 60);
    for (const p of ends) for (let k = 0; k < p.p.length; k += 3) assert.ok(Math.abs(p.p[k]) < b / 2 && p.p[k + 1] > 0 && p.p[k + 1] < h && Math.abs(p.p[k + 2]) < d / 2);
    assert.deepEqual(draw(b, d, h), parts);
  }
});
test('an up and down light without a lamp of its own belongs to the sheen on the ground in front of it, and other fixtures and lamps are left alone', async () => {
  const { Methods } = await import(W + 'lamps3d.js'), THREE = await import(W + '../three.module.min.js');
  const at = (name, x, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(.1, .1, .1)); m.name = name; m.position.set(x, 1.6, z); return m; };
  const lamp = (x, z, style) => ({ c0: new THREE.Vector3(x, 0, z), outdoor: { style }, simple: true });
  const card = (fixture, lamps) => { const k = Object.create(Methods.prototype), scen = new THREE.Scene(), ms = [at(fixture, 6.1, 8.05), at(fixture, 6.1, 8.05)]; scen.add(...ms);
    Object.defineProperties(k, Object.fromEntries(Object.entries({ _lampM: new Map(Object.entries(lamps)), _armMesh: ms, _scen: scen, _data: { hooks: { lampObject: {} } } }).map(([n, value]) => [n, { value }]))); k._lampFixtures(); return k._lampM; };
  const whose = (m) => [...m].filter(([, L]) => L.arm).map(([e, L]) => [e, L.arm.length, L.arm[0].far]);
  assert.deepEqual(whose(card('armatur_uppner_entren', { 'light.sheen': lamp(5.22, 9.14, 'sheen'), 'light.globe': lamp(6.6, 9.3, 'point') })), [['light.sheen', 2, true]]);
  assert.deepEqual(whose(card('armatur_uppner_entren', { 'light.sheen': lamp(5.22, 9.14, 'sheen'), 'light.near': lamp(6.2, 8.1, 'point') })), [['light.near', 2, false]], 'a lamp where the fixture hangs comes first');
  assert.deepEqual(whose(card('armatur_uppner_entren', { 'light.sheen': lamp(6.1, 10.2, 'sheen') })), [], 'too far away');
  assert.deepEqual(whose(card('armatur_stralk', { 'light.sheen': lamp(5.22, 9.14, 'sheen') })), []);
});
