import test from 'node:test';
import assert from 'node:assert/strict';
import { obj } from './plan-import-files.mjs';
import { scanOpenings } from '../custom_components/windowlit/www/windowlit/fn/plan-scan-openings.js';

globalThis.self = globalThis.window = globalThis;
globalThis.location = new URL('http://localhost/');
globalThis.FileReader ??= class { readAsArrayBuffer(blob) { blob.arrayBuffer().then(value => { this.result = value; this.onloadend(); }); } };
const fn = '../custom_components/windowlit/www/windowlit/fn/';
const { toGlb } = await import(fn + 'plan-import-obj.js'), { readHome } = await import(fn + 'plan-import.js');
const near = (a, b) => assert.ok(Math.abs(a - b) <= 0.050001, a + ' expected near ' + b);

for (const lying of [false, true]) test('a solid mesh with an unlabelled passage, source Z up: ' + lying, async () => {
  const { file } = await toGlb(new File([obj({ lying })], 'house.obj'));
  const { plan, notes } = await readHome(new File([file], 'Polycam.glb'));
  assert.equal(plan.wallList.length, 5);
  assert.equal(plan.room.length, 2);
  assert.equal(plan.openings.length, 1, 'a pane placed against a solid wall is not a hole');
  const [o] = plan.openings, w = plan.wallList.find(wall => wall.id === o.wall);
  assert.equal(o.passage, 'wall');
  near(o.width, 1); near(o.height, 2.1);
  near(w.a[0] + o.pos, 7.5); near(w.a[1], 7.9);
  const widths = plan.room.map(r => {
    const x = r.p.map(p => p[0]); return Math.max(...x) - Math.min(...x);
  }).sort((a,b) => a - b);
  near(widths[0], 3.7); near(widths[1], 5.8);
  assert.ok(notes.some(([msg]) => msg.includes('passages')));
});

// A 5 m wall rotated in plan, on a floor above world zero.
const wall = { a: [2, -3], b: [5, 1], t: 0.2 }, floor = 3.2;
function face(depth, { sill = 0.8, head = 2.2, left = 1.1, solid = false } = {}) {
  const p = (s, h) => [2 + 0.6 * s - 0.8 * depth, floor + h, -3 + 0.8 * s + 0.6 * depth];
  const rect = (a, b, low, high) => [...p(a, low), ...p(b, low), ...p(b, high), ...p(a, low), ...p(b, high), ...p(a, high)];
  return solid ? rect(0, 5, 0, 2.6) : [
    ...rect(0, left, 0, 2.6), ...rect(2.5, 5, 0, 2.6),
    ...(sill ? rect(left, 2.5, 0, sill) : []), ...(head < 2.6 ? rect(left, 2.5, head, 2.6) : [])
  ];
}
const infer = (front, back, known = []) => scanOpenings(new Float32Array([...face(-0.1, front), ...face(0.1, back)]), [wall], floor, known);

test('a rotated window has one measured sill, head and centre across all cuts', () => {
  const windows = infer();
  assert.equal(windows.length, 1);
  const [w] = windows;
  assert.equal(w.type, 'window');
  near(w.width, 1.4); near(w.height, 1.4); near(w.bottom, 4);
  near((w.a[0] + w.b[0]) / 2, 3.08); near((w.a[1] + w.b[1]) / 2, -1.56);
  assert.deepEqual(infer({}, {}, windows), [], 'never duplicate a labelled opening');
  assert.equal(infer({ sill: 0 }, { sill: 0 })[0].type, 'opening');
});

test('reject recesses, mismatched sides, missing lintels and narrow cracks', () => {
  for (const other of [{ solid: true }, { head: 1.9 }, { sill: 0.5 }, { left: 1.5 }]) assert.deepEqual(infer({}, other), []);
  for (const both of [{ head: 2.6 }, { left: 2.45 }, { sill: 0, head: 1.4 }]) assert.deepEqual(infer(both, both), []);
});
