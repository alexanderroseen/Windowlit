// The drawing tool: a new point lines up with corners far away, and says which.
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { alignTo } = await import('../custom_components/windowlit/www/windowlit/fn/draw-align.js');
const grid = (v) => Math.round(v * 10) / 10, close = (a, b) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-9, `${a} is not ${b}`));

test('a free point takes x from one corner and z from another', () => { const r = alignTo([4.27, 9.04], [[4.23, 0], [20, 9.01]], 0.1, grid); close(r.p, [4.23, 9.01]); assert.equal(r.lines.length, 2); });
test('the other way is rounded to the grid', () => { const r = alignTo([4.27, 3.33], [[4.23, 0]], 0.1, grid); close(r.p, [4.23, 3.3]); assert.deepEqual(r.lines, [[4.23, 0]]); });
test('nothing near: nothing to line up with', () => assert.equal(alignTo([1, 1], [[3, 3]], 0.1, grid), null));
test('of two corners on the same line the nearest one is shown', () => assert.deepEqual(alignTo([2.02, 5], [[2, -30], [2, 4]], 0.1, grid).lines, [[2, 4]]));
test('a wall straight to the right ends below a corner and stays straight', () => { const r = alignTo([6.28, 1], [[6.23, 8], [0, 1]], 0.1, grid, [0, 1], 0); close(r.p, [6.23, 1]); assert.deepEqual(r.lines, [[6.23, 8]]); });
test('a wall at 45 degrees keeps its angle', () => { const r = alignTo([3.03, 3.03], [[3, 9]], 0.1, grid, [0, 0], Math.PI / 4); close(r.p, [3, 3]); });
test('the line it already goes along is no length', () => assert.equal(alignTo([5, 1.02], [[9, 1]], 0.1, grid, [0, 1], 0), null));
test('a corner that is dragged follows the finger all the way, and is not held by itself', async () => {
  const o = (await import('../custom_components/windowlit/www/windowlit/fn/drawer.js')).default, me = { tools: 'choose', view: { s: 20 }, finger: true, corner: () => [[9.3, 5], [5.2, 4.6]], vg: () => [], toSk: ([x, y]) => [x * 20, y * 20], toV: (x, y) => [x / 20, y / 20] };
  for (const k of ['snap', 'whenCorner', 'reach', 'toWall', 'align']) me[k] = o[k]; close(me.snap(9.4 * 20, 4.55 * 20, null, [9.3, 5]).p, [9.4, 4.6]);
});
