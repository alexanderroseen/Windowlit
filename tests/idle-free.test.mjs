import test from 'node:test';
import assert from 'node:assert/strict';
import { covered, freePlace, onScreen, FreeView } from '../custom_components/windowlit/www/windowlit/fn/idle-free.js';

const box = [-8, -5, 8, 5], half = Math.tan((40 * Math.PI) / 360), pose = { m: { x: 0, y: 1.2, z: 0 }, e: 0.38, l: 30 };
const at = (angles, aspect) => (far) => angles.map((a) => onScreen(box, 3.3, { ...pose, a, l: pose.l * far }, half, aspect));
const behind = (P, r, texts) => texts.reduce((s, q) => s + covered(P.map((p) => [p[0] + r.x, p[1] + r.y]), q), 0);

test('the house is projected around the middle and grows when it is nearer', () => {
  const [P] = at([0.4], 1.6)(1), [Q] = at([0.4], 1.6)(0.8), w = (L) => Math.max(...L.map((p) => p[0])) - Math.min(...L.map((p) => p[0]));
  assert.ok(P.every(([x, y]) => x > 0 && x < 1 && y > 0 && y < 1)); assert.ok(w(Q) > w(P));
});
test('covered area', () => {
  const square = [[0, 0], [1, 0], [1, 1], [0, 1]];
  assert.ok(Math.abs(covered(square, [0.25, 0.25, 0.75, 0.75]) - 0.25) < 1e-9); assert.equal(covered(square, [2, 2, 3, 3]), 0);
});
test('without text in the way nothing moves', () => { const r = freePlace(at([0.4], 1.6), [[0, 0, 0.1, 0.1]]); assert.deepEqual([r.x, r.y, r.far], [0, 0, 1]); });
test('the house goes clear of the clock, the weather and the row, on a tablet and on an upright phone', () => {
  for (const [aspect, texts] of [[1.6, [[0, 0, 0.42, 0.36], [0.8, 0, 1, 0.2], [0, 0.86, 1, 1]]], [0.75, [[0, 0, 0.7, 0.3], [0, 0.8, 1, 1]]]]) {
    const r = freePlace(at([0.4], aspect), texts), [P] = at([0.4], aspect)(r.far);
    assert.ok(r.behind < 1e-4, `${aspect}: ${JSON.stringify(r)}`); assert.ok(behind(P, r, texts) < 1e-4);
  }
});
test('a saved view keeps its distance', () => assert.equal(freePlace(at([0.4], 1.6), [[0, 0, 1, 0.5]], false).far, 1));
test('the search is quick enough for an old tablet', () => {
  // the best of several rounds: a busy computer that runs other tests at the same time must not decide
  let ms = Infinity; for (let i = 0; i < 15; i++) { const t = performance.now(); freePlace(at([-0.1, 0.1, 0.4, 0.6, 0.9], 1.6), [[0, 0, 0.6, 0.6], [0.7, 0, 1, 0.5], [0, 0.7, 1, 1]]); ms = Math.min(ms, performance.now() - t); }
  assert.ok(ms < 60, ms + ' ms');
});
test('the picture is moved, eased while it turns, and put back afterwards', () => {
  const cam = { fov: 40, aspect: 1.6, view: null, setViewOffset(...a) { this.view = { enabled: true, a }; }, clearViewOffset() { this.view.enabled = false; } };
  const rect = (l, t, r, b) => ({ getBoundingClientRect: () => ({ left: l, top: t, right: r, bottom: b, width: r - l, height: b - t }) });
  const el = { ...rect(0, 0, 1280, 800), querySelector: (q) => (q === '.vilo-info' ? rect(0, 0, 640, 420) : null), querySelectorAll: () => [] }, v = new FreeView({ k: { _cam: cam }, el });
  v.look({ m: pose.m, e: pose.e, l: pose.l }, [0.4], box, 3.3, false, 1); assert.ok(v.goal.x > 0 || v.goal.y > 0);
  v.step(true); assert.equal(cam.view.enabled, true); assert.equal(v.now.x, v.goal.x);
  const first = v.goal; v.goal = { x: 0, y: 0, far: 1 }; v.step(false); assert.ok(Math.abs(v.now.x) <= Math.abs(first.x) && v.now.x + v.now.y > 0);
  v.of(); assert.equal(cam.view.enabled, false);
});
