import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis;
const { planView, cell, SETS } = await import('../custom_components/windowlit/www/windowlit/fn/quick-render.js');
const wide = [[0, 0, 12, 6]], half = (v, a) => { const d = v.pos[1] * Math.tan(4 * Math.PI / 180); return [d * a, d]; };

test('plan: a wide house lies down in landscape with north up, and stands up in portrait', () => {
  const l = planView(wide, 'landscape', [0, -1], 4 / 3), p = planView(wide, 'portrait', [0, -1], 3 / 4);
  assert.deepEqual(l.up, [0, -1]); assert.equal(l.compassDegrees, 0); assert.deepEqual(l.goal, [6, 0, 3]);
  assert.equal(p.up[1], 0); assert.equal(Math.abs(p.compassDegrees), 90);
});
test('plan: a house turned towards south keeps north as far up as its walls allow', () => {
  assert.deepEqual(planView(wide, 'landscape', [0.2, 1], 4 / 3).up, [0, 1]);
  assert.deepEqual(planView(wide, 'landscape', undefined, 4 / 3).up, [0, -1]);
});
test('plan: rooms and outer walls fit in both directions', () => {
  for (const [o, a] of [['landscape', 4 / 3], ['portrait', 3 / 4]]) for (const box of [[0, 0, 12, 6], [0, 0, 6, 12], [-3, -3, 5, 5]]) {
    const v = planView([box], o, [0, -1], a), [hw, hh] = half(v, a), flip = v.up[0] !== 0, w = box[2] - box[0], h = box[3] - box[1];
    assert.ok(hw >= (flip ? h : w) / 2 + 0.4 && hh >= (flip ? w : h) / 2 + 0.4, o + box);
  }
});
test('plan is drawn like section: both ways up, the same size of picture', () => {
  assert.deepEqual(SETS.map(([s, o]) => s + ' ' + o), ['house landscape', 'house portrait', 'plan landscape', 'plan portrait', 'plot landscape']);
  for (const o of ['landscape', 'portrait']) assert.deepEqual(cell('plan', o, true), cell('house', o, true));
});
