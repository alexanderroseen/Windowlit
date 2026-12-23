import test from 'node:test';
import assert from 'node:assert/strict';
import { outline, allGroups } from '../custom_components/windowlit/www/windowlit/fn/quick-areas.js';

const size = (p) => Math.abs(p.reduce((s, a, i) => { const b = p[(i || p.length) - 1]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
test('two boxes side by side become one box', () => {
  const o = outline([[0, 0, 4, 4], [4, 0, 8, 4]]); assert.equal(o.length, 4); assert.equal(size(o), 32);
});
test('an L-shaped room keeps its corner, no diagonal', () => {
  const o = outline([[0, 0, 10, 1], [0, 1, 3, 4]]); assert.equal(o.length, 6); assert.equal(size(o), 19);
  o.forEach((p, i) => { const q = o[(i + 1) % o.length]; assert.ok(p[0] === q[0] || p[1] === q[1]); });
});
test('rooms that do not touch are both covered', () => assert.equal(size(outline([[0, 0, 2, 2], [5, 0, 6, 2]])), 6));
test('a room without lights is a room to tap, a closet is not', () => {
  const d = { roomGroups: [{ id: 'hall', room: ['hall'], light: ['light.hall'] }], room: [{ id: 'hall', box: [0, 0, 3, 3] }, { id: 'wc', nameLabel: 'WC', box: [3, 0, 4, 2.4] }, { id: 'closet', box: [4, 0, 4.4, 2] }] };
  assert.deepEqual(allGroups(d).map((g) => [g.id, g.light.length]), [['hall', 1], ['wc', 0]]);
});
