/* The measures in the drawing: no text lies on another. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { freeSpot } from '../custom_components/windowlit/www/windowlit/fn/drawer-numbers.js';

const over = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

test('a measure goes to the first free place along its wall, and stays away when there is none', () => {
  const name = [80, 40, 120, 60], taken = [name];
  assert.deepEqual(freeSpot(taken, [[100, 50], [100, 90]], 40, 16), [100, 90]);
  assert.equal(taken.length, 2); assert.ok(!over(taken[0], taken[1]));
  assert.equal(freeSpot(taken, [[100, 50], [105, 88]], 40, 16), null); assert.equal(taken.length, 2);
});

test('the measure of the selected wall is always shown', () => {
  const taken = [[0, 0, 200, 200]];
  assert.deepEqual(freeSpot(taken, [[100, 50], [100, 90]], 40, 16, true), [100, 50]); assert.equal(taken.length, 2);
});

test('texts side by side do not count as on top of each other', () => {
  const taken = []; for (let i = 0; i < 5; i++) assert.deepEqual(freeSpot(taken, [[20 + 40 * i, 10]], 40, 16), [20 + 40 * i, 10]);
});
