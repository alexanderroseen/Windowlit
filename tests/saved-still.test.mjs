import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ||= globalThis;
const FN = '../custom_components/windowlit/www/windowlit/fn/';
const { savedStill, stillName } = await import(FN + 'vilafall.js'), { t } = await import(FN + 'lang.js');

const home = (names) => async (h, key) => (key === 'sg_snabbkort_hus' ? { format: 1, modelRef: 'a', room: {}, filer: Object.fromEntries(names.map((n) => [n, 'id/' + n])) } : null);
const url = async (h, kind, id) => '/pictures/' + id;

test('while the 3D view is away the home\'s own picture for the hour is shown', async () => {
  const read = home(['snabbkort-hus-dag-960.webp', 'snabbkort-hus-dag-1920.webp', 'snabbkort-hus-natt-960.webp']);
  assert.equal(await savedStill({}, read, url, 12), '/pictures/id/snabbkort-hus-dag-1920.webp');
  assert.equal(await savedStill({}, read, url, 2), '/pictures/id/snabbkort-hus-natt-960.webp');
  assert.equal(await savedStill({}, read, url, 17), '/pictures/id/snabbkort-hus-dag-1920.webp');   // no dusk picture: the day
});
test('a home without saved pictures gets no broken picture', async () => {
  assert.equal(await savedStill({}, async () => null, url, 12), null);
  assert.equal(await savedStill({}, async () => { throw new Error('offline'); }, url, 12), null);
});
test('the hours', () => assert.deepEqual([0, 5, 6, 15, 16, 18, 21, 22].map(stillName), ['natt', 'natt', 'dag', 'dag', 'skymning', 'kvall-pa', 'kvall-pa', 'natt']));
test('one of something is written in the singular', () => {
  assert.equal(t(null, '{n} locks', { n: 1 }), '1 lock'); assert.equal(t(null, '{n} doors and windows', { n: 2 }), '2 doors and windows');
  assert.equal(t(null, '{r} · {n} lights', { r: 'Bathroom', n: 1 }), 'Bathroom · 1 light'); assert.equal(t(null, '{n} lights turned off.', { n: 1 }), '1 light turned off.');
});
