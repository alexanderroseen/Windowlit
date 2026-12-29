// A string of lights shines the same for every metre of it, and the light on the ground stays on the ground beside an outer wall.
import test from 'node:test';
import assert from 'node:assert/strict';
const { deckMap, evenLine, tally } = await import('../custom_components/windowlit/www/windowlit/fn/light-map.js');

const slab = (n, x0, z0, x1, z1, y) => ({ n, d: [{ m: 'concrete', p: [x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1].map((v) => v * 100), i: [0, 2, 1, 0, 3, 2] }] });
const map = { x0: 0, z0: 0, step: 0.25, nx: 64, nz: 32, y: 0 };

test('the foundation under an outer wall is no deck, and a deck still is', () => {
  const data = (n) => ({ material: { concrete: { c: '#ccc' } }, object: [slab(n, 0, 2, 15, 2.3, 0.45)] });
  assert.equal(deckMap(data('sockel_wall_w1'), map, 0), null);
  assert.equal(deckMap(data('vagg_w1'), map, 0), null);
  assert.ok(deckMap(data('dack_south'), map, 0).some((v) => v > 0.4));
});
test('every point of a string stands for its own length, however close the bulbs are', () => {
  const { even } = evenLine([[0, 3, 0], [4, 3, 0], [4, 2, 0], [4, 1, 0]]);
  assert.ok(Math.abs(even.reduce((a, v) => a + v, 0) - 1) < 1e-9);
  assert.ok(even[1] > even[2] * 2, 'four metres and one against two halves');
  assert.deepEqual(evenLine([[1, 1, 1], [1, 1, 1]]), { p: [[1, 1, 1], [1, 1, 1]] }, 'no length: nothing to share out');
});
test('the ground is lit along the whole facade, and only a little more where the string comes down', () => {
  const p = []; for (let x = 2; x <= 14; x++) p.push([x, 3.1, 2]); for (let y = 2.6; y > 0.5; y -= 0.5) p.push([14, y, 2]);
  const light = (l) => { const [o] = tally({ maps: [{ id: 'outdoor', ...map, except: [], occ: new Float32Array(map.nx * map.nz) }], light: [{ f: 1.5, c: [1, 1, 1], outdoor: true, rad: 7, ...l }] }); return (x) => o.image[(10 * map.nx + Math.floor(x / 0.25)) * 4]; };
  const a = light(evenLine(p)), along = [4, 6, 8, 10].map(a);
  assert.ok(Math.min(...along) > 10, along.join()); assert.ok(Math.max(...along) < 1.5 * Math.min(...along), along.join());
  assert.ok(a(14) < 2.5 * a(8), `${a(14)} at the end, ${a(8)} along`);
  const b = light({ p }); assert.ok(b(14) > 4 * b(8), 'as it was: only the end was seen');
});
