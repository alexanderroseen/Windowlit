/* A lamp in the garden that is given a shape of its own: ground lights stay a row of ground lights, they do not turn into bulbs on a cord. */
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self = globalThis;
const W = '../custom_components/windowlit/www/windowlit/';
const { Methods } = await import(W + 'fn/string-lights.js');
const { rowBody, FORM } = await import(W + 'fn/outdoor-body.js');
const { Methods: Lamps } = await import(W + 'fn/lamps3d.js');
const THREE = await import(W + 'three.module.min.js');
const shape = (f = 'own') => ({ d: [[[0, 0, 0], [4, 0, 0]]], cc: 1, s: 0, f });

function card(fam, body) {
  class Card {}
  for (const n of Object.getOwnPropertyNames(Methods.prototype)) if (n !== 'constructor') Card.prototype[n] = Methods.prototype[n];
  const k = new Card(), built = [];
  Object.assign(k, { _outdoor: [], _allMat: [], _scen: new THREE.Scene(), _lampGroundPlace() {}, _lampSelection() {}, _apply() {},
    _outdoorBuild(u) { built.push(u); const pts = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial()); pts.geometry.setAttribute('position', new THREE.Float32BufferAttribute(u.p.flat(), 3)); const o = { ...u, form0: u.body, body: undefined, pts, mat: [pts.material] }; k._outdoor.push(o); return o; } });
  k._lampM = new Map([['light.g', { fresh: true, isOutdoor: true, modelRef: { fam, body }, meshes: [new THREE.Mesh()], c0: new THREE.Vector3(), mark: null, outdoor: null }]]);
  return { k, built };
}
test('ground lights and outdoor spotlights with a shape stand one by one', () => {
  for (const [fam, body, want] of [['groundLamps', undefined, 'mark'], ['groundLamps', 'cylinder', 'groundCyl'], ['outdoorSpot', undefined, 'spot']]) {
    const { k, built } = card(fam, body); k._slingAssign('light.g', shape()); k._slingAssign('light.g', { ...shape(), cc: 2 });
    assert.deepEqual(built.map((u) => [u.style, u.body]), [['point', want], ['point', want]]);
  }
});
test('on the edge of a deck they sit in it, and stand on the ground again when they are taken from there', () => {
  const { k, built } = card('groundLamps'); for (const f of ['own', 'deck', 'own']) k._slingAssign('light.g', shape(f));
  assert.deepEqual(built.map((u) => u.body), ['mark', 'deck', 'mark']);
});
test('a string and a strip are drawn as before', () => {
  for (const fam of ['lightString', 'list']) { const { k, built } = card(fam); k._slingAssign('light.g', shape()); assert.deepEqual([built[0].style, built[0].body], ['lightString', undefined]); }
  assert.equal(rowBody({ fam: 'wallLamp' }), null); assert.equal(rowBody(undefined), null);
  for (const n of ['mark', 'spot', 'deck', 'groundCyl']) assert.ok(FORM[n], n);
});
test('the light of a row outdoors is said to be of its own kind, not of a wall lantern', () => {
  const kind = (L) => Lamps.prototype._lightKind(L, { nameLabel: 'wall lantern' }), p = [[0, 0, 0], [1, 0, 0], [2, 0, 0]], L = (fam) => ({ outdoor: { p, style: 'x' }, newL: { modelRef: { fam } } });
  assert.deepEqual(['groundLamps', 'list', 'lightString', 'outdoorSpot'].map((f) => kind(L(f))), ['Ground lights', 'LED strip', 'Light string', 'Outdoor spotlights']);
  assert.deepEqual(['lightString', 'wallStrip', 'point'].map((style) => kind({ outdoor: { p, style } })), ['Light string', 'LED strip', 'Ground lights']);
  assert.equal(kind({ outdoor: { p: p.slice(0, 1), style: 'wallLantern' } }), 'wall lantern'); assert.equal(kind({ outdoor: null }), 'wall lantern');
});
