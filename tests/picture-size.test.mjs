import test from 'node:test';
import assert from 'node:assert/strict';

const { frameResized, sizeIsNew } = await import(new URL('../custom_components/windowlit/www/windowlit/fn/picture-size.js', import.meta.url));
const renderer = (x, y, pr) => ({ getSize: (v) => v.set(x, y), getPixelRatio: () => pr });
const card = (more) => { const did = []; return { did, _scen: {}, _raf: 0, _size() { did.push('size'); return true; }, _frame() { did.push('frame'); }, _drawNow() { did.push('later'); }, ...more }; };

test('only another width, height or sharpness is a new size', () => {
  const r = renderer(402, 422, 2); assert.equal(sizeIsNew(r, 402, 422, 2), false); assert.equal(sizeIsNew(r, 402.4, 422, 2), false, 'part of a pixel is the same picture');
  assert.ok(sizeIsNew(r, 402, 398, 2)); assert.ok(sizeIsNew(r, 390, 422, 2)); assert.ok(sizeIsNew(r, 402, 422, 1.25));
});
test('a picture that was emptied is drawn at once, in place of the frame that waited', () => {
  const c = card({ _raf: 7 }), was = globalThis.cancelAnimationFrame, gone = []; globalThis.cancelAnimationFrame = (n) => gone.push(n);
  try { frameResized(c); } finally { globalThis.cancelAnimationFrame = was; }
  assert.deepEqual(c.did, ['size', 'frame']); assert.deepEqual(gone, [7]); assert.equal(c._raf, 0);
});
test('the same size empties nothing, and a picture nobody sees is not drawn', () => {
  const same = card({ _size: () => false }); frameResized(same); assert.deepEqual(same.did, ['later']);
  for (const more of [{ _visible: false }, { _paused: true }, { _scen: null }]) { const c = card(more); frameResized(c); assert.deepEqual(c.did, ['size']); }
});
