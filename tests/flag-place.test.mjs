/* Where the flag stands on flag days: chosen on the plot, kept with the angle of the screensaver, and never inside the house. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
const base = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url), { wrongPlace } = await import(new URL('flag-place.js', base)), { normViews } = await import(new URL('idle-board.js', base));
const plot = [[-5, -5], [20, -5], [20, 15], [-5, 15]], data = { room: [{ box: [0, 0, 8, 6] }, { box: [8, 0, 14, 6], poly: [[8, 0], [14, 0], [14, 3], [8, 3]] }] };

test('a place on the plot is right, in the house or outside the plot it is not', () => {
  assert.equal(wrongPlace(data, plot, -2, 10), null); assert.match(wrongPlace(data, plot, 4, 3), /outside the house/); assert.match(wrongPlace(data, plot, 30, 3), /on the plot/); assert.match(wrongPlace(data, plot, NaN, 3), /ground/);
  assert.equal(wrongPlace(data, plot, 12, 5), null, 'the corner of an L-shaped room is outside');
  assert.equal(wrongPlace(data, null, 300, 3), null, 'a home without a plot line');
});
test('the place is kept with the saved angles, and a broken one is not', () => {
  const view = { a: 1, e: 0.4, t: [0, 0, 0] };
  assert.deepEqual(normViews({ views: [view], toggle: true, flag: [3.5, -2] }), { views: [view], toggle: true, flag: [3.5, -2] });
  for (const flag of [null, [1], [1, 'a'], { x: 1 }, [1, NaN]]) assert.equal('flag' in normViews({ views: [], flag }), false);
  assert.deepEqual(normViews(null), { views: [], toggle: false });
});
test('the screensaver uses the chosen place, and an automatic angle keeps it', async () => {
  assert.match(await readFile(new URL('idle-flag.js', base), 'utf8'), /k\._flagAt \|\| place\(/);
  const s = await readFile(new URL('idle-board.js', base), 'utf8'); assert.match(s, /k\._flagAt = v\.flag \|\| null/); assert.match(s, /"auto"\) save\(\(x\) => \(\{ \.\.\.x, views: \[\]/);
});
