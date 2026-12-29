/* How much of the roof is seen: only the roof fades, the walls and the floors above stay, and everything comes back as it was. */
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis;
const { RoofFade, roofParts, roofText } = await import('../custom_components/windowlit/www/windowlit/fn/roof-fade.js');

/** The least of the card that the slider needs: _applyE sets the roof as windowlit-card.js does. */
function card({ names = ['roof_k1_1', 'gable_k1_1', 'fm_hchimney1'], rooms = [{ storey: 0 }], flat = false } = {}) {
  const mesh = (name) => ({ isMesh: true, name, userData: {}, castShadow: true, material: { opacity: 1, transparent: false, depthWrite: true, visible: true, userData: { baseOp: 1 } } });
  const parts = names.map(mesh), press = [];
  const k = { _data: { room: rooms }, _scen: {}, _roof: { children: parts }, _roofMat: parts.map((m) => m.material), _displayMode: 0, _e: 0, drawn: 0, _isLgh: () => flat, _drawNow() { this.drawn++; },
    shadowRoot: { querySelector: () => ({ addEventListener: (_, f) => press.push(f) }) },
    _applyE() { for (const m of this._roofMat) { m.opacity = 1 - this._e; m.transparent = this._e > 0; m.depthWrite = this._e < 0.5; } this._roofFade?.step(); },
    _assignDisplayMode(goal) { this._displayMode = goal; this._e = goal; this._applyE(); } };
  const f = new RoofFade(k); return { k, f, parts, reset: () => press.forEach((p) => p()) };
}

test('a half roof is seen through, and a thin one lets the sun and a press into the rooms', () => {
  const { k, f, parts } = card();
  f.set(0.7); assert.equal(parts[0].material.opacity, 0.7); assert.equal(parts[0].material.transparent, true); assert.equal(parts[0].castShadow, true); assert.ok(!Object.hasOwn(parts[0], 'raycast'));
  f.set(0.3); assert.equal(parts[0].castShadow, false); assert.equal(typeof parts[0].raycast, 'function'); assert.equal(k._displayMode, 0);
  f.set(0); assert.ok(parts.every((m) => !m.material.visible));
});

test('the whole roof is as it was, with Reset view too', () => {
  const { f, parts, reset } = card(), own = () => 'own'; parts[1].raycast = own; parts[2].castShadow = false;
  f.set(0); reset();
  assert.equal(f.g, 1); assert.equal(parts[1].raycast, own); assert.ok(!Object.hasOwn(parts[0], 'raycast')); assert.deepEqual(parts.map((m) => m.castShadow), [true, true, false]);
  assert.ok(parts.every((m) => m.material.visible && m.material.opacity === 1 && !m.material.transparent && m.material.depthWrite));
});

test('the floors above the first stay when the roof goes', () => {
  const { k, f, parts } = card({ names: ['roof_k1_1', 'vagg_k1_9', 'fm_bed1', 'gable_k1_2'], rooms: [{ storey: 0 }, { storey: 1 }] });
  assert.deepEqual(roofParts(k).map((m) => m.name), ['roof_k1_1', 'gable_k1_2']);
  f.set(0); assert.deepEqual(parts.map((m) => m.material.visible), [false, true, true, false]);
});

test('inside the slider says that the roof is gone, and it is whole the next time it is put on', () => {
  const { k, f, parts } = card(); f.set(0.4); k._assignDisplayMode(1);
  assert.equal(f.shown, 0); assert.ok(parts.every((m) => m.material.visible)); k._assignDisplayMode(0); assert.equal(f.shown, 1); assert.equal(parts[0].material.opacity, 1);
  k._assignDisplayMode(1); f.moved = true; f.set(0.2); assert.equal(k._displayMode, 0); assert.equal(f.g, 0.2); assert.equal(parts[0].material.opacity, 0.2);
});

test('the 3D file gets the whole roof, and the view keeps its own', () => {
  const { k, f, parts } = card(); f.set(0);
  f.hold(true); k._applyE(); assert.ok(parts.every((m) => m.material.visible && m.material.opacity === 1));
  f.hold(false); k._applyE(); assert.ok(parts.every((m) => !m.material.visible));
});

test('a flat has no roof to see through, and the words say what the slider shows', () => {
  assert.equal(card({ flat: true }).f.any, false); assert.equal(card().f.any, true);
  assert.deepEqual([0, 0.4, 1].map(roofText), ['Gone', '40 %', 'Whole']);
});
