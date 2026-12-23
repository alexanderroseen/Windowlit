import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.self = globalThis;
const { binDay } = await import('../custom_components/windowlit/www/windowlit/fn/idle-bin.js');

test('the tag at the bin is a short date, written as the user writes dates', () => {
  const now = new Date(2026, 11, 22, 21, 0), h = { states: {}, language: 'en' };
  assert.equal(binDay(h, 1, now, 'sv-SE'), '23/12');
  assert.equal(binDay(h, 1, now, 'en-US'), '12/23');
  assert.equal(binDay(h, 0, now, 'sv-SE'), 'Today');
  assert.equal(binDay(h, 1, new Date(2026, 11, 31, 21, 0), 'sv-SE'), '1/1');
});
