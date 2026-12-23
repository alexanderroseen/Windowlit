import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.self = globalThis;
const { contour, insideOut } = await import('../custom_components/windowlit/www/windowlit/fn/section-cut.js');
const rect = (x0, z0, x1, z1) => { const p = [[x0, 1, z0], [x1, 1, z0], [x1, 1, z1], [x0, 1, z1]]; return p.map((a, i) => [a, p[(i + 1) % 4]]); };
const length = (l) => { let s = 0; for (let i = 0; i < l.length; i += 6) s += Math.hypot(l[i + 3] - l[i], l[i + 5] - l[i + 2]); return s; };

test('a wall is one solid with a contour around it, not two parallel lines per layer', () => {
  assert.ok(Math.abs(length(contour(rect(0, 0, 4, 0.2))) - 8.4) < 0.01);
  // a lining against the wall: only the outside of both together
  assert.ok(Math.abs(length(contour([...rect(0, 0, 4, 0.2), ...rect(0, 0.2, 4, 0.25)])) - 8.5) < 0.01);
  // another wall meets it: the contour opens where they touch
  const t = length(contour([...rect(0, 0, 4, 0.2), ...rect(2, 0.2, 2.2, 3.2)]));
  assert.ok(Math.abs(t - (8.4 + 6.4 - 0.4)) < 0.25, String(t));
  // overlapping walls count as one
  assert.ok(Math.abs(length(contour([...rect(0, 0, 4, 0.2), ...rect(3, -0.1, 3.5, 0.1)])) - 8.6) < 0.25);
  assert.deepEqual(contour([]), []);
});

test('the cap finds the inside of a solid whichever way its triangles are turned', () => {
  const v = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]], g = (faces) => { const a = faces.flat().map((i) => v[i]);
    return { index: null, attributes: { position: { count: a.length, getX: (i) => a[i][0], getY: (i) => a[i][1], getZ: (i) => a[i][2] } } }; };
  const out = [[0, 2, 1], [0, 1, 3], [0, 3, 2], [1, 2, 3]];
  assert.equal(insideOut(g(out)), false);
  assert.equal(insideOut(g(out.map(([a, b, c]) => [a, c, b]))), true);
});
