import test from 'node:test';
import assert from 'node:assert/strict';
const made = []; globalThis.document = { createElement: () => { const c = { style: {}, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, getContext: () => ({ drawImage(...a) { c.drawn = a; } }), remove() { this.gone = true; } }; made.push(c); return c; } };
globalThis.location = { pathname: '/house' }; globalThis.requestAnimationFrame = (f) => f();
const { remember, carryOn, stay, forget, WIDEST } = await import('../custom_components/windowlit/www/windowlit/fn/last-picture.js');
const card = (o = {}) => { const on = {}; return { _config: { type: 'x' }, _scen: {}, _cam: { position: { toArray: () => [1, 2, 3] } }, _controls: { target: { toArray: () => [4, 5, 6] } }, _displayMode: 1, _renderer: { domElement: { width: 3200, height: 1600 }, render() { this.n = (this.n || 0) + 1; } },
  _canvas: { after(x) { this.next = x; } }, get shadowRoot() { return { querySelector: () => ({}) }; }, addEventListener(n, f) { on[n] = f; }, removeEventListener(n) { delete on[n]; }, say: (n) => on[n] && on[n](), assignView(...a) { this.view = a; }, ...o }; };

test('a new card in the same place shows the last picture and stands in the same view until its own is drawn', () => {
  const a = card(), b = card({ _scen: null, _displayMode: 0 }); assert.ok(remember(a)); assert.equal(a._renderer.n, 1); assert.ok(carryOn(b));
  const cv = b._canvas.next; assert.equal(cv.width, WIDEST); assert.equal(cv.attrs['aria-hidden'], 'true'); assert.equal(b._displayMode, 1); assert.ok(!cv.gone);
  assert.deepEqual(b._carried, [[1, 2, 3], [4, 5, 6]]); b.say('sg-hus-klar'); assert.ok(cv.gone); assert.equal(carryOn(card()), false, 'only once');
});
test('not the same card again, not another card, and not a picture that was never drawn', () => {
  const a = card(); remember(a); assert.equal(carryOn(a), false); assert.equal(carryOn(card({ _config: { type: 'y' } })), false); forget(); assert.equal(carryOn(card()), false);
  assert.equal(remember(card({ _scen: null })), false); assert.equal(remember(card({ _glIsLost: true })), false); assert.equal(remember(card({ _renderer: { domElement: { width: 9, height: 9 }, render() { throw new Error('lost'); } } })), false);
});
test('walking about keeps the picture but not the view, and a parked scene is let go', () => {
  let left = 0; const a = card({ _gaOn: true, _rest: { leave: () => left++ } }), b = card({ _displayMode: 0 }); remember(a); assert.ok(carryOn(b)); assert.equal(left, 1); assert.equal(b._displayMode, 0); b.say('sg-hus-klar'); assert.equal(b._carried, undefined);
});
test('a house that is built again after something was saved is covered by its last picture, by one only, until the new one is there', () => {
  let over = null; const k = card({ shadowRoot: { querySelector: (s) => s === '.sglast' ? over : {} } }), after = k._canvas.after; k._canvas.after = function (x) { after.call(this, x); over = x; };
  assert.equal(stay(k), true); assert.equal(stay(k), false, 'the one that lies there stays'); assert.equal(k._carried, undefined); assert.ok(!over.gone); k.say('sg-hus-klar'); assert.ok(over.gone);
  assert.equal(stay(card({ _scen: null })), false); assert.equal(carryOn(card()), false, 'nothing for another card');
});
