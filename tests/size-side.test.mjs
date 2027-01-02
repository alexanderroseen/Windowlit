// ALTAN-DRA: when a measure is typed, the side that is chosen stays where it is
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self = globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const { resize, keptSide, canStay, sidesHtml } = await import('../custom_components/windowlit/www/windowlit/fn/size-side.js');
const side = (u, i, s) => { const a = u.aimDir * Math.PI / 180, h = s * u.m[i] / 200; return i ? [u.x + Math.sin(a) * h, u.z + Math.cos(a) * h] : [u.x + Math.cos(a) * h, u.z - Math.sin(a) * h]; };
const near = (p, q, why) => assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-9, `${why}: ${p} and ${q}`);

test('the chosen side stays at every rotation, also while the number is being typed', () => {
  for (const aimDir of [0, 37, 90, 180, 270]) for (const i of [0, 1]) for (const s of [-1, 0, 1]) {
    const u = { x: 3, z: -2, aimDir, m: [80, 40, 200] }, was = side(u, i, s), other = u.m[1 - i];
    for (const v of [1, 12, 120]) { assert.equal(resize(u, i, v, s), s !== 0); u.m[i] = v; near(side(u, i, s), was, `${aimDir} ${i} ${s} ${v}`); }
    assert.equal(u.m[i], 120); assert.equal(u.m[1 - i], other);
  }
});
test('what hangs on a wall keeps its back there by itself, everything else its middle, and a choice belongs to one thing', () => {
  const wall = { mount: 'wall', up: 120 }, u = { id: 'a', m: [60, 20, 60] };
  assert.equal(keptSide(null, u, wall, 1), -1); assert.equal(keptSide(null, u, wall, 0), 0); assert.equal(keptSide(null, u, {}, 1), 0);
  assert.equal(keptSide({ id: 'a', 1: 0 }, u, wall, 1), 0, 'the middle can be chosen'); assert.equal(keptSide({ id: 'b', 0: 1 }, u, {}, 0), 0);
});
test('asked only where it means something, with the choice marked', () => {
  const u = { id: 'a', type: 'sofa', m: [200, 90, 80] }; assert.equal(canStay(u, {}), true);
  for (const [v, t] of [[u, { lm: true }], [{ ...u, roof: true }, {}], [{ ...u, corner: {} }, {}], [u, { mount: 'roof' }], [u, { modeKey: 'roof' }], [u, undefined]]) { assert.equal(canStay(v, t), false); assert.equal(sidesHtml(null, v, t), ''); }
  const h = sidesHtml({ id: 'a', 0: -1 }, u, {}); assert.equal(h.match(/<select/g).length, 2); assert.match(h, /value="-1" selected>The left side/); assert.match(h, /value="0" selected>The middle/);
});
