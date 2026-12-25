import test from 'node:test';
import assert from 'node:assert/strict';

// The layer with dogs and cats: how they stand on the floor, what the row says and what is saved (DJUR-LIVE). Every name is invented.
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
globalThis.addEventListener ??= () => {}; globalThis.location ??= new URL('http://localhost/'); globalThis.document ??= { createElement: () => ({ style: {}, getContext: () => null }), addEventListener() {}, documentElement: { style: {} } };
const F = '../custom_components/windowlit/www/windowlit/', { THREE } = await import(F + 'overview.js'), { petBody, take, pose } = await import(F + 'fn/pet-body.js');
const { default: Pets, placeText } = await import(F + 'fn/pets.js'), { FEATURES, LAYER_TEXT } = await import(F + 'functions.js');

test('Both kinds stand, sit and lie on the floor, never through it or over it', () => {
  for (const kind of ['dog', 'cat']) for (const name of ['stand', 'sit', 'lie']) {
    const g = petBody(kind, 'ginger'); take(g, name, true); g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g, true), most = kind === 'dog' ? 0.05 : 0.03;
    assert.ok(b.min.y > -most && b.min.y < most, `${kind} ${name}: the lowest point is at ${b.min.y.toFixed(3)} m`); assert.ok(b.max.y < (kind === 'dog' ? 1 : 0.6));
  }
});
test('A pose is reached in a moment and then nothing moves', () => {
  const g = petBody('cat', 'black'); take(g, 'sit'); assert.equal(pose(g, 0.1), true); let n = 0; while (pose(g, 0.1) && n < 20) n++; assert.ok(n < 8);
  let parts = 0; g.traverse((o) => { if (o.isMesh) parts++; }); assert.ok(parts <= 7, 'few parts to draw');
});
test('The row says what is known, and that a place is not known', () => {
  const t = Date.parse('2026-06-01T12:00:00Z'), say = (p) => placeText(p, 'Rex');
  assert.equal(say({ where: 'room', room: { id: 'k', nameLabel: 'Kitchen' } }), 'Rex is here: Kitchen'); assert.match(say({ where: 'plot', t }), /out on the plot \(position from /);
  assert.match(say({ where: 'out', t }), /place is not known/); assert.match(say({ where: 'away', m: 304 }), /about 300 m/); assert.match(say({ where: 'away', m: 4200 }), /about 4 km/);
  assert.equal(say({ where: 'away' }), 'Rex is away'); assert.match(say({ where: 'unknown', why: 'unset' }), /no sensor yet/); assert.match(say({ where: 'unknown', why: 'none' }), /does not answer/);
});
test('Off until somebody turns it on, and described where it is turned on', () => {
  assert.deepEqual(FEATURES.find((f) => f.id === 'pets').standard, [0, 0, 0]); assert.equal(LAYER_TEXT.pets.length, 2);
});
test('Saving changes only the pets in the form, and one from another screen stays', async () => {
  const own = (id, name) => ({ id, name, kind: 'cat', coat: 'grey' }); let kept = { v: 1, pets: [own('a', 'One'), own('b', 'Two'), own('c', 'From another screen')] };
  const m = Object.assign(Object.create(Pets), { k: { isAdmin: () => true, _others: async (_, f) => { const r = structuredClone(kept); f(r); return kept = r; } }, rad: { querySelectorAll: () => [] }, form: [own('a', 'New name'), own('d', 'Four')], before: ['a', 'b'], put(v) { this.pets = v.pets; }, closeForm() {}, tell() {} });
  await m.save(); assert.deepEqual(kept.pets.map((p) => p.name), ['New name', 'From another screen', 'Four']); assert.equal(m.form, null);
  Object.assign(m, { form: [], before: ['a'], k: { isAdmin: () => false, _others: () => assert.fail('only an administrator saves') } }); await m.save();
});
