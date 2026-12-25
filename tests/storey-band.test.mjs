import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
globalThis.self ||= globalThis;
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url);
const { buildHouseEverything, buildHouse } = await import(new URL('fn/planbuild.js', W));
const home = (n) => JSON.parse(fs.readFileSync(new URL(`demo_homes/${n}.json`, W), 'utf8'));
const heights = (d, n) => { const y = d.object.find((o) => o.n === n).d.flatMap((p) => p.p.filter((_, i) => i % 3 === 1)); return [Math.min(...y), Math.max(...y)]; };

test('the outer walls of two floors meet, so that the edge of the floor between them is not seen from outside', async () => {
  const d = await buildHouseEverything(home('show-home'));
  for (const s of 'nesw') { const [, top] = heights(d, `vagg_${s}0`), [low] = heights(d, `vagg_${s}1`); assert.equal(low, top, `${s}: a band between ${top} and ${low} cm`); }
  assert.equal(heights(d, 'vagg_mid1')[0], 280, 'a wall indoors stands on the floor');
  assert.equal(heights(d, 'vagg_n0')[0], 0, 'and the ground floor is as it was');
});

const square = (extra) => ({ use: true, ceilHeight: 2.4, storeys: 2, roof: 'flat', wallList: [0, 1].flatMap((s) => [[0, 0, 6, 0], [6, 0, 6, 5], [6, 5, 0, 5], [0, 5, 0, 0]].map(([a, b, c, e], i) => ({ id: `w${s}${i}`, a: [a, b], b: [c, e], t: 0.2, storey: s }))),
  room: [0, 1].map((s) => ({ id: `r${s}`, storey: s, p: [[0, 0], [6, 0], [6, 5], [0, 5]], ...(extra || {})[s] })), openings: [] });

test('a lower ceiling downstairs leaves no gap, and no wall reaches so far down that it counts as one of the floor below', () => {
  assert.deepEqual(heights(buildHouse(square()), 'vagg_w10'), [240, 510]);
  assert.equal(heights(buildHouse(square({ 0: { ceilHeight: 2.3 } })), 'vagg_w10')[0], 230);
  assert.ok(heights(buildHouse(square({ 0: { ceilHeight: 2 } })), 'vagg_w10')[0] > 270 - 50);
});
