import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.self ??= globalThis;
const load = (path) => import(new URL(`../custom_components/windowlit/www/windowlit/fn/${path}`, import.meta.url));
const { clinging, wallSnow, windwardSides } = await load('wall-snow.js'), { obstacle } = await load('rays.js');

/** A wall as a box: x1, y1, z1, x2, y2, z2 in metres. */
function box(n, x1, y1, z1, x2, y2, z2) {
  const p = []; for (const x of [x1, x2]) for (const y of [y1, y2]) for (const z of [z1, z2]) p.push(x * 100, y * 100, z * 100);
  return { n, d: [{ m: 'w', p, i: [0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3] }] };
}
const HOUSE = [{ box: [0, 0, 10, 6] }];
const walls = (...more) => obstacle({ _data: { material: { w: {} }, object: [box('wall_n', 0, 0, 0, 10, 2.4, 0.2), box('wall_s', 0, 0, 5.8, 10, 2.4, 6), box('wall_w', 0, 0, 0, 0.2, 2.4, 6), box('wall_e', 9.8, 0, 0, 10, 2.4, 6), ...more] } });
const SOUTHWARD = [0, 1];   // the wind blows towards +z and meets the side at z = 0
const each = (F, f) => { for (let i = 0; i < F.pos.length; i += 3) f(F.pos[i], F.pos[i + 1], F.pos[i + 2], F.colour[(i / 3) * 4 + 3]); };

test('snow clings after a snowfall with wind, and thaws away', () => {
  assert.equal(clinging(0, 9, -5), 0); assert.equal(clinging(8, 0, -5), 0); assert.equal(clinging(8, 9, 3), 0);
  assert.ok(clinging(8, 9, -5) > clinging(3, 4, -5)); assert.ok(clinging(8, 9, 1.5) < clinging(8, 9, 0)); assert.equal(clinging(null, 9, -5), 0);
});

test('only the side towards the wind gets snow, just outside the wall and thinner upwards', () => {
  const F = wallSnow(HOUSE, walls(), SOUTHWARD, 0.8); assert.ok(F.idx.length > 0); let low = 0, high = 1, peak = 0;
  each(F, (x, y, z, a) => { assert.ok(z < 0 && z > -0.05, `z ${z}`); assert.ok(y < 1.9); if (y < 0.02) low = Math.max(low, a); if (y > peak) { peak = y; high = a; } });
  const at = (i) => F.pos.slice(i * 3, i * 3 + 3), [a, b, c] = F.idx.slice(0, 3).map(at), u = b.map((v, i) => v - a[i]), v = c.map((w, i) => w - a[i]);
  assert.ok(u[0] * v[1] - u[1] * v[0] < 0, 'the skin faces outwards, or it is lit from inside the house'); assert.ok(low > 0.6 && high < 0.1, `${low} at the ground, ${high} at the top`);
});

test('a slanting wind reaches two sides, and a wall against another building none', () => {
  const s = Math.SQRT1_2; assert.equal(windwardSides(HOUSE, [s, s]).length, 2);
  const two = [...HOUSE, { box: [-4, -4, 10, 0.1] }], F = wallSnow(two, walls(), SOUTHWARD, 0.8); each(F, (x, y, z) => assert.ok(z < -3, `snow at ${z}, inside the neighbour`));
});

test('the ground carries the snow, and a door and an opening stay free', () => {
  const up = wallSnow(HOUSE, walls(), SOUTHWARD, 0.8, () => 0.5); each(up, (x, y) => assert.ok(y >= 0.5));
  const door = wallSnow(HOUSE, walls(box('dorr_1', 4, 0, -0.05, 5, 2.1, 0.2)), SOUTHWARD, 0.8); each(door, (x) => assert.ok(x < 4.01 || x > 4.99, `snow on the door at ${x}`));
  const open = obstacle({ _data: { material: { w: {} }, object: [box('wall_a', 0, 0, 0, 4, 2.4, 0.2), box('wall_b', 6, 0, 0, 10, 2.4, 0.2)] } });
  const F = wallSnow(HOUSE, open, SOUTHWARD, 0.8), at = (i) => F.pos[i * 3]; for (let i = 0; i < F.idx.length; i += 3) { const X = [at(F.idx[i]), at(F.idx[i + 1]), at(F.idx[i + 2])]; assert.ok(Math.max(...X) <= 4.01 || Math.min(...X) >= 5.99, `${X}`); }
});

test('a wall that stands out over its foundation gets snow without a gap, and a bin before the wall none', () => {
  const low = obstacle({ _data: { material: { w: {} }, object: [box('wall_n', 0, 0.4, 0, 10, 2.8, 0.2), box('base', 0, 0, 0.2, 10, 0.4, 0.4)] } }), F = wallSnow(HOUSE, low, SOUTHWARD, 0.8); let under = 0;
  each(F, (x, y, z) => { assert.ok(z < 0, `z ${z}`); if (y < 0.3) under++; }); assert.ok(under > 40);
  const bin = wallSnow(HOUSE, walls(box('bin', 4, 0, -0.4, 5, 1.1, -0.3)), SOUTHWARD, 0.8); each(bin, (x, y, z) => assert.ok(z > -0.05, `snow on the bin at ${z}`));
});

test('two bodies in a row are one wall, in any order', () => {
  const A = { box: [0, 0, 4, 6] }, B = { box: [4.1, 0.05, 7, 6] }, C = { box: [7, 0, 10, 6] };
  for (const list of [[A, B, C], [C, A, B], [B, C, A]]) { const S = windwardSides(list, SOUTHWARD); assert.equal(S.length, 1); assert.deepEqual([S[0].a[0], S[0].b[0]], [0, 10]); }
});

test('nothing is drawn without snow', () => { assert.equal(wallSnow(HOUSE, walls(), SOUTHWARD, 0).idx.length, 0); });
