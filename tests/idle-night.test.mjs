import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.self = globalThis;
const { CHOICE } = await import('../custom_components/windowlit/www/windowlit/fn/parts.js');
const { inNight } = await import('../custom_components/windowlit/www/windowlit/fn/night-hours.js');
const at = (h) => new Date(2026, 0, 1, h, 30);
const nightHours = (c, end) => Array.from({ length: 24 }, (_, h) => h).filter((h) => inNight(at(h), (c || {}).idle_nightFrom, (c || {}).idle_nightTo, end));

test('the night of the screensaver follows the chosen hours', () => {
  assert.deepEqual(nightHours({}), [0, 1, 2, 3, 4, 5, 22, 23]);
  assert.deepEqual(nightHours(undefined, 5), [0, 1, 2, 3, 4, 22, 23]);
  assert.deepEqual(nightHours({ idle_nightFrom: '0' }), [0, 1, 2, 3, 4, 5]);
  assert.deepEqual(nightHours({ idle_nightFrom: '23', idle_nightTo: '7' }, 5), [0, 1, 2, 3, 4, 5, 6, 23]);
  assert.deepEqual(nightHours({ idle_nightFrom: '6' }), []);
  assert.deepEqual(nightHours({ idle_nightFrom: 'x', idle_nightTo: 99 }), nightHours({}));
});

test('the first hour in each list is the default', () => {
  const first = (key) => CHOICE.find(([k]) => k === key)[5][0][0];
  assert.deepEqual([first('vila_nightFrom'), first('vila_nightTo')], ['22', '6']);
});
