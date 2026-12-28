/* The grid under Design: squares of a metre on the ground around what is looked at, and on the floors, which are higher than the ground. */
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis; globalThis.location ??= { search: '' };
const W = '../custom_components/windowlit/www/windowlit/', { THREE } = await import(W + 'overview.js'), { draw, gridLines } = await import(W + 'fn/grid.js');

test('the lines are a metre apart on whole metres, and every fifth is a strong one', () => {
  const { thin, thick } = gridLines([-0.4, 2.2, 6.3, 4.1], 1), xs = [...thin, ...thick].filter((_, i) => i % 3 === 1); assert.ok(xs.every((y) => y === 1));
  const across = (l) => { const o = []; for (let i = 0; i < l.length; i += 6) if (l[i] === l[i + 3]) o.push(l[i] || 0); return o; };
  assert.deepEqual(across(thin), [1, 2, 3, 4, 6]); assert.deepEqual(across(thick), [0, 5]);
});
test('it lies around what is looked at, on the ground and on the floors of the ground floor, and goes away again', () => {
  const scene = new THREE.Scene(); let drawn = 0;
  const P = { level: () => -0.45, k: { _scen: scene, _controls: { target: { x: 41, z: -22 } }, _room: [{ box: [40, -24, 44, -20], y: 0 }, { box: [40, -24, 44, -20], y: 2.7, storey: 1 }], _drawNow: () => drawn++ } };
  draw(P, true); const g = scene.getObjectByName('grid'), box = new THREE.Box3().setFromObject(g); assert.deepEqual([box.min.x, box.max.x, box.min.z, box.max.z], [10, 70, -50, 10]);
  const ys = new Set(g.children.flatMap((l) => [...l.geometry.attributes.position.array].filter((_, i) => i % 3 === 1).map((y) => +y.toFixed(2)))); assert.deepEqual([...ys].sort(), [-0.36, 0.08].sort());
  draw(P, true); assert.equal(scene.children.length, 1, 'one grid at a time'); draw(P, false); assert.equal(scene.children.length, 0); assert.equal(drawn, 3);
});
