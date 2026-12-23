import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis;
globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const { story } = await import('../custom_components/windowlit/www/windowlit/fn/summary.js');
const give = { tot: 2, responding: 2, read: 1, opened: 1, latest: 0 }, h = { language: 'en', states: {} };

test('a home whose lights answer is locked, closed and off', () => {
  assert.match(story({ poster: [], give, h }).sentence, /locked, closed and <em>off/);
});
test('without lights, or with a silent one, nothing is said to be off', () => {
  const s = story({ poster: [], give, lampsAnswer: false, h });
  assert.equal(s.sentence, 'Everything is locked and closed.');
  assert.doesNotMatch(story({ poster: [], lampsAnswer: false, h }).under, /no lights on/i);
});
