import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis;
const { PLAN_FOV } = await import('../custom_components/windowlit/www/windowlit/fn/plan-camera.js');
const { planView, cell, SETS } = await import('../custom_components/windowlit/www/windowlit/fn/quick-render.js');
const { frame } = await import('../custom_components/windowlit/www/windowlit/fn/section-cut.js');
const view = (boxes, o, north, a) => planView(boxes, frame(boxes.map((box, i) => ({ id: i ? 'room' + i : 'entrance', box })), o).az, north, a);
const long = [[0, 0, 12, 1], [0, 1, 12, 6]], half = (v, a) => { const d = v.pos[1] * Math.tan(PLAN_FOV * Math.PI / 360); return [d * a, d]; };

test('plan: the entrance is downwards, and a long house stands up when the picture does', () => {
  const l = view(long, 'landscape', [0, -1], 4 / 3), p = view(long, 'portrait', [0, -1], 3 / 4);
  assert.deepEqual(l.up, [0, 1]); assert.equal(Math.abs(l.compassDegrees), 180); assert.deepEqual(l.goal, [6, 0, 3]);
  assert.equal(p.up[1], 0); assert.equal(Math.abs(p.compassDegrees), 90);
  assert.deepEqual(view([long[1], long[0]], 'landscape', undefined, 4 / 3).up, [0, -1], 'the entrance on the other side');
});
test('plan: a nearly square house lies the same way in both pictures', () => {
  const sq = [[0, 0, 12, 1], [0, 1, 12, 10]]; for (const o of ['landscape', 'portrait']) assert.deepEqual(view(sq, o, [0, -1], 1).up, [0, 1], o);
});
test('plan and section are seen from the same side', () => {
  for (const boxes of [long, [long[1], long[0]], [[0, 0, 5, 1], [0, 1, 5, 14]]]) for (const o of ['landscape', 'portrait']) {
    const az = frame(boxes.map((box, i) => ({ id: i ? 'r' : 'entrance', box })), o).az * Math.PI / 180, { up } = view(boxes, o, [0, -1], 1);
    assert.ok(Math.abs(up[0] + Math.sin(az)) < 1e-9 && Math.abs(up[1] + Math.cos(az)) < 1e-9);
  }
});
test('plan: rooms and outer walls fit in both directions', () => {
  for (const [o, a] of [['landscape', 4 / 3], ['portrait', 3 / 4]]) for (const box of [[0, 0, 12, 6], [0, 0, 6, 12], [-3, -3, 5, 5]]) {
    const v = view([box], o, [0, -1], a), [hw, hh] = half(v, a), flip = v.up[0] !== 0, w = box[2] - box[0], h = box[3] - box[1];
    assert.ok(hw >= (flip ? h : w) / 2 + 0.4 && hh >= (flip ? w : h) / 2 + 0.4, o + box);
  }
});
test('plan is drawn like section: both ways up, the same size of picture', () => {
  assert.deepEqual(SETS.map(([s, o]) => s + ' ' + o), ['house landscape', 'house portrait', 'plan landscape', 'plan portrait', 'plot landscape']);
  for (const o of ['landscape', 'portrait']) assert.deepEqual(cell('plan', o, true), cell('house', o, true));
});
