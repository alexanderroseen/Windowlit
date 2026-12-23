import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.self = globalThis;
class El extends EventTarget {
  constructor() { super(); this.children = []; this.style = {}; this.attr = {}; this.textContent = ''; this.hidden = false; this.isConnected = true; }
  setAttribute(k, v) { this.attr[k] = v; } removeAttribute(k) { delete this.attr[k]; }
  after(el) { this.next = el; } replaceChildren(...l) { this.children = l; } matches(s) { return s === ':focus-visible' && !!this.keyboard; }
}
globalThis.document = { createElement: () => new El() };
globalThis.requestAnimationFrame = () => 1; globalThis.cancelAnimationFrame = () => {};
const W = '../custom_components/windowlit/www/windowlit/';
const { longPress } = await import(W + 'fn/move-mark.js');
const { ringLabels, ringName } = await import(W + 'fn/move-mode.js');
const THREE = await import(W + 'three.module.min.js');

const event = (type, o) => Object.assign(new Event(type), o);
const box = (x, z, h) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, h, 1)); m.position.set(x, h / 2, z); m.updateMatrixWorld(); return m; };
/** A card seen from straight above: one metre is 100 px. Two plants and one added piece of furniture, each with a ring. */
function card() {
  const marks = new THREE.Points(new THREE.BufferGeometry()); marks.name = 'flyttmark';
  marks.geometry.setAttribute('position', new THREE.Float32BufferAttribute([1, 2.15, 1, 3, 1.15, 1, 5, 0.62, 5], 3));
  const k = { _canvas: new El(), _scen: new THREE.Scene(), _plantOn: true, _plantMesh: new Map([['a', box(1, 1, 2)], ['b', box(3, 1, 1)]]), _plantData: { a: { nameLabel: 'Apple tree' }, b: { nameLabel: 'Rose' } },
    _data: { object: [], furnishings: {} }, _fmStorage: { fm_bench: { type: 'sofa', nameLabel: 'Bench by the door', x: 5, z: 5, y: 0, aimDir: 0, m: [100, 40, 50], f: ['#aabbcc', '#aabbcc'] } }, _meshPerName: { fm_bench: box(5, 5, 0.5) }, _handDisplay: (p) => [p.x * 100, p.z * 100] };
  k._canvas.getBoundingClientRect = () => ({ left: 10, top: 20 }); k._scen.add(marks);
  return k;
}
const shown = (L) => (L.el && !L.el.hidden ? L.el.children.map((s) => s.textContent) : []);

test('each ring knows the name of what it moves', () => {
  const k = card(); assert.deepEqual([[1, 2.15, 1], [3, 1.15, 1], [5, 0.62, 5]].map((p) => ringName(k, p)), ['Apple tree', 'Rose', 'Bench by the door']);
  assert.equal(ringName(k, [40, 0, 40]), '');
});
test('the name shows while the mouse is on a ring, and goes away beside it, while dragging and when nothing is moved', () => {
  const k = card(), sel = new El(), L = ringLabels(k, sel); let on = true; L.active = () => on;
  const move = (x, y, o = {}) => k._canvas.dispatchEvent(event('pointermove', { pointerType: 'mouse', buttons: 0, clientX: x + 10, clientY: y + 20, ...o }));
  L.sync(); move(305, 110); assert.deepEqual(shown(L), ['Rose']); assert.equal(L.el.attr['aria-hidden'], 'true');
  move(200, 100); assert.deepEqual(shown(L), []);
  move(100, 100); assert.deepEqual(shown(L), ['Apple tree']); move(100, 100, { buttons: 1 }); assert.deepEqual(shown(L), []);
  move(100, 100); k._canvas.dispatchEvent(event('pointerleave')); assert.deepEqual(shown(L), []);
  move(100, 100); on = false; L.sync(); assert.deepEqual(shown(L), []); move(100, 100); assert.deepEqual(shown(L), []);
  on = true; move(100, 100, { pointerType: 'touch' }); assert.deepEqual(shown(L), []);
});
test('all names in the room show while Rings in has keyboard focus, also for a screen reader', () => {
  const k = card(), sel = new El(), L = ringLabels(k, sel); L.active = () => true; L.sync();
  sel.dispatchEvent(event('focus')); assert.deepEqual(shown(L), []);   // focus from a click opens the list and needs no names
  sel.keyboard = true; sel.dispatchEvent(event('focus')); assert.deepEqual(shown(L), ['Apple tree', 'Rose', 'Bench by the door']);
  assert.equal(sel.attr['aria-description'], 'Apple tree, Rose, Bench by the door');
  sel.dispatchEvent(event('blur')); assert.deepEqual(shown(L), []); assert.equal(sel.attr['aria-description'], undefined);
});
test('a new canvas after a lost picture is followed as well', () => {
  const k = card(), L = ringLabels(k, new El()); L.active = () => true; L.sync(); const get = k._canvas.getBoundingClientRect;
  k._canvas = new El(); k._canvas.getBoundingClientRect = get; L.sync();
  k._canvas.dispatchEvent(event('pointermove', { pointerType: 'mouse', buttons: 0, clientX: 110, clientY: 120 })); assert.deepEqual(shown(L), ['Apple tree']);
});
test('a long press shows the names and a finger that slides does not', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); let on = 0, off = 0; const p = longPress(() => on++, () => off++), e = { pointerId: 1, clientX: 0, clientY: 0 };
  p.start(e); t.mock.timers.tick(599); assert.equal(on, 0); t.mock.timers.tick(1); assert.equal(on, 1); p.end(e); assert.equal(off, 1);
  p.start(e); p.move({ ...e, clientX: 30 }); t.mock.timers.tick(2000); assert.equal(on, 1);
});
