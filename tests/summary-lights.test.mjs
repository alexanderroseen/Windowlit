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
test('lamps lit outside are told, and nothing is said to be off while they shine', () => {
  const s = story({ poster: [], give, out: 3, h });
  assert.equal(s.sentence, 'Everything is locked and closed.');
  assert.match(s.under, /^Off indoors · 3 outdoors/);
  const calm = story({ poster: [], out: 1, h }); assert.match(calm.under, /^Off indoors · 1 outdoors/); assert.doesNotMatch(calm.under, /no lights on/i);
  assert.match(story({ poster: [], give, lampsAnswer: false, out: 2, h }).under, /^2 outdoors/);
});
test('the lamps in the rooms and the ones outside stand beside each other', () => {
  const lit = { poster: [], give, isLit: [{ nameLabel: 'Kitchen', n: 2 }], lit: 2, h };
  assert.match(story({ ...lit, out: 14 }).under, /^2 lights on indoors · 14 outdoors · /);
  assert.doesNotMatch(story(lit).under, /outdoors/);
});
