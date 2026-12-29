/* A thing is dragged out of the catalogue into the picture, and what hangs on a wall follows the wall under the pointer. No browser: the pointer is a few events and the camera a ray. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
globalThis.self = globalThis; globalThis.location ||= { search: '', hash: '', pathname: '/' }; globalThis.localStorage ||= { getItem: () => null, setItem() {} };
const base = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url), load = (f) => import(new URL(f, base));
const listeners = () => { const l = []; return { l, addEventListener(n, f, o) { const x = [n, f, o]; l.push(x); o?.signal?.addEventListener('abort', () => l.splice(l.indexOf(x), 1)); }, fire(n, e) { for (const [m, f] of [...l]) if (m === n) f(e); } }; };
const D = listeners(), ghost = () => ({ style: {}, setAttribute() {}, append() {}, getBoundingClientRect: () => ({ width: 80, height: 60 }), remove() { this.gone = true; } });
globalThis.document = Object.assign(D, { createElement: () => (globalThis.lastGhost = ghost()) });
const { CatalogueDrag } = await load('catalogue-drag.js'), { wallRay } = await load('wall-surfaces.js'), { Furnish } = await load('furnish.js'), kit = await load('kit.js');
await kit.types(async (path) => JSON.parse(await readFile(new URL(path, base), 'utf8')));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// The picture is x 0–400 and y 0–300, the list lies below it.
function setup(over = {}) {
  const did = [], canvas = { getBoundingClientRect: () => ({ left: 0, top: 0, right: 400, bottom: 300 }) }, panel = listeners(), b = Object.assign(listeners(), { dataset: { fm: 'type', v: 'sofa' }, querySelector: () => null, textContent: 'Sofa' });
  const m = { panel, draft: { type: null }, busy: () => false, chooseType(v) { did.push('type ' + v); this.draft.type = v; }, fromCatalog(v) { did.push('cat ' + v); this.draft.type = 'x'; }, draw() { did.push('draw'); },
    furnish: { giveRoom: (on) => did.push('room ' + on), takeIn: (e) => did.push(`in ${e.clientX},${e.clientY}`) }, k: { _canvas: canvas, shadowRoot: { append() {}, elementFromPoint: () => canvas } }, ...over };
  const c = new CatalogueDrag(m), ev = (x, y, type = 'mouse', more = {}) => ({ pointerId: 7, pointerType: type, button: 0, clientX: x, clientY: y, target: { closest: () => b }, preventDefault() { this.stopped = true; }, stopPropagation() { this.held = true; }, stopImmediatePropagation() {}, ...more });
  return { did, m, c, b, ev, panel, press: (...a) => panel.fire('pointerdown', ev(...a)), move: (...a) => { const e = ev(...a); D.fire('pointermove', e); return e; }, up: (...a) => D.fire('pointerup', ev(...a)) };
}

test('a mouse takes the thing out of the list, and over the picture it is the thing itself', () => {
  const s = setup(); s.press(200, 500); s.move(203, 500); assert.deepEqual(s.did, []); s.move(200, 450); assert.deepEqual(s.did, ['room true']); s.move(200, 250);
  assert.deepEqual(s.did, ['room true', 'type sofa', 'in 200,250'], 'the list is not drawn again under the finger'); assert.ok(lastGhost.gone); assert.equal(D.l.length, 0, 'nothing listens any more');
});
test('one of your own goes the same way', () => { const s = setup(); s.b.dataset = { fm: 'cat', v: 'mine' }; s.press(9, 500); s.move(9, 200); assert.ok(s.did.includes('cat mine')); });
test('a finger that moves at once scrolls the list, and one that rests takes the thing', async () => {
  const s = setup(); s.press(200, 500, 'touch'); s.move(200, 480, 'touch'); await wait(320); s.move(200, 200, 'touch'); assert.deepEqual(s.did, []); assert.equal(D.l.length, 0);
  s.press(200, 500, 'touch'); const t = { preventDefault() { this.stopped = true; } }; s.panel.fire('touchmove', t); assert.ok(!t.stopped, 'the list can be scrolled'); await wait(320); s.panel.fire('touchmove', t); assert.ok(t.stopped, 'the list stands still');
  s.move(200, 200, 'touch'); assert.ok(s.did.includes('type sofa'));
});
test('a tap is a tap, and one that is let go over the list or stopped with Escape changes nothing', () => {
  const s = setup(); s.press(200, 500); s.up(200, 500); assert.deepEqual(s.did, []); assert.equal(s.b.l.length, 0, 'the click goes through');
  s.press(200, 500); s.move(200, 420); s.up(200, 420); assert.deepEqual(s.did, ['room true', 'room false']); assert.equal(s.b.l.length, 1, 'no tap after a drag'); assert.equal(D.l.length, 0);
  s.press(200, 500); s.move(200, 420); D.fire('keydown', { key: 'Escape', stopImmediatePropagation() {}, preventDefault() {} }); s.move(200, 100); assert.ok(!s.did.includes('type sofa'));
});
test('nothing starts while it is saving, when a thing is chosen, with another button or with a second finger', () => {
  for (const [over, more] of [[{ busy: () => true }], [{ draft: { type: 'sofa' } }], [{}, { button: 2 }], [{}, { isPrimary: false }]]) { const s = setup(over); s.press(200, 500, 'mouse', more); s.move(200, 100); assert.deepEqual(s.did, []); }
});

// A room of 4 × 3 m: the wall at z = 0 faces into it, and so does the one at x = 0. Outside the first there is a face the other way.
const WALLS = [{ a: [0, 0], b: [4, 0], n: [0, 1], y1: 0, y2: 2.4 }, { a: [0, 0], b: [0, 3], n: [1, 0], y1: 0, y2: 2.4 }, { a: [0, -0.2], b: [4, -0.2], n: [0, -1], y1: 0, y2: 2.4 }];
const ray = (o, to) => ({ origin: { x: o[0], y: o[1], z: o[2] }, direction: { x: to[0] - o[0], y: to[1] - o[1], z: to[2] - o[2] } });
test('the ray meets the front of a wall, the nearest one, and nothing beside or above it', () => {
  const w = wallRay(WALLS, ray([2, 5, 6], [2, 1.5, 0])); assert.ok(Math.abs(w.x - 2) + Math.abs(w.y - 1.5) + Math.abs(w.z) < 1e-9); assert.deepEqual(w.n, [0, 1]);
  assert.equal(wallRay(WALLS, ray([2, 5, 6], [2, 2.6, 0])), null); assert.equal(wallRay(WALLS, ray([2, 5, 6], [5, 1, 0])), null); assert.equal(wallRay(WALLS, ray([2, 1, -5], [2, 1, 0])).z.toFixed(2), '-0.20');
  assert.equal(wallRay(WALLS, ray([2, 5, 6], [2, 1.5, 0]), () => false), null);
});
function hang(type, over = {}) {
  const t = kit.TYPES[type], u = { type, x: 2, z: 1.5, y: 0, m: t.m.slice(), aimDir: 90, height: t.up, ...over };
  const m = { draft: u, hangBase: () => 0, land() { u.y = u.height / 100; }, hangTo(q, cm, tall) { q.height = Math.max(0, Math.min(240 - tall * 100, cm)); return q.height; } };
  const f = Object.assign(Object.create(Furnish.prototype), { m, k: { _data: { ceilHeight: 2.4 }, _displayMode: 1, _storey: null, _pickUp: () => null, _roomAt: (x, z) => (x > 0 && x < 4 && z > 0 && z < 3 ? { id: 'r', y: 0 } : null) } });
  Object.defineProperty(f.k._data, '_innerRWall', { value: WALLS }); f.theRay = (e) => ({ ray: ray([2, 5, 8], e.to) }); return { u, f, d: { q: {}, before: { height: u.height }, hx: 0, hz: 0 } };
}
test('a picture goes to the wall under the pointer, with its back to it, and its height follows', () => {
  const { u, f, d } = hang('wallart'), deep = u.m[1] / 200; d.e = { to: [1, 0.9, 0] }; assert.equal(f.alongWall(d), true);
  assert.ok(Math.abs(u.x - 1) < 1e-6 && Math.abs(u.z - deep - 0.002) < 1e-6); assert.equal(u.aimDir, 0); assert.ok(Math.abs(u.height + u.m[2] / 2 - 90) <= 1);
  d.e = { to: [0, 0.9, 1] }; f.alongWall(d); assert.equal(u.aimDir, 90); assert.ok(Math.abs(u.x - deep - 0.002) < 1e-6 && Math.abs(u.z - 1) < 1e-6);
  d.e = { to: [1, 2.35, 0] }; f.alongWall(d); assert.ok(u.height + u.m[2] <= 240, 'not through the ceiling');
  f.heightField = () => {}; d.e = { to: [2, 9, 0] }; assert.equal(f.alongWall(d), false); assert.equal(u.height, d.before.height, 'off the wall it has the height it had');
});
test('over a window it waits at the wall it hangs on, and does not go to a wall seen through the glass', () => {
  const { u, f, d } = hang('wallart'); d.e = { to: [1, 0.9, 0] }; f.alongWall(d); const was = [u.x, u.z, u.height];
  f.k._pickUp = () => ({ object: { name: 'fonster_lsw' } }); d.e = { to: [0, 0.9, 1] }; assert.equal(f.alongWall(d), true); assert.deepEqual([u.x, u.z, u.height], was);
});
test('the back of the outer boards, which is higher than the wall inside, is no wall of the room', () => {
  const { u, f, d } = hang('wallart'); f.heightField = () => {}; Object.defineProperty(f.k._data = { ceilHeight: 2.6 }, '_innerRWall', { value: [...WALLS, { a: [0, -0.27], b: [4, -0.27], n: [0, 1], y1: 0, y2: 3 }] });
  d.e = { to: [2, 2.5, -0.27] }; assert.equal(f.alongWall(d), false); assert.equal(u.z, 1.5);
});
test('the height is counted from the floor where it comes to hang', () => {
  const { u, f, d } = hang('wallart', { z: -3 }); f.m.hangBase = (q) => (q.z > 0 ? 0.04 : -0.45); d.e = { to: [2, 0.94, 0] }; f.alongWall(d); assert.ok(Math.abs(u.height + u.m[2] / 2 - 90) <= 1, String(u.height));
});
test('near the height it had it stays there, and held at one end it does not jump', () => {
  const { u, f, d } = hang('wallart', { aimDir: 0, x: 2, z: 0.02 }), h = u.height; d.e = { to: [2.2, (h + u.m[2] - 5) / 100, 0] }; d.grip = f.grip(d.e); assert.ok(d.grip); f.alongWall(d);
  assert.ok(Math.abs(u.x - 2) < 1e-6, 'it is where it was'); assert.equal(u.height, h); d.e = { to: [2.7, (h + u.m[2] - 13) / 100, 0] }; f.alongWall(d); assert.ok(Math.abs(u.x - 2.5) < 1e-6); assert.equal(u.height, h);
});
test('what stands on the floor, a handle, Alt and a wall that is not in the picture leave it to the floor', () => {
  const at = { to: [1, 0.9, 0] }; for (const [type, more, k] of [['sofa', {}], ['wallart', { hx: 1 }], ['wallart', { freely: true }], ['wallart', {}, { _storey: 1 }], ['wallart', {}, { _snapOf: true }]]) {
    const { u, f, d } = hang(type); Object.assign(f.k, k); assert.equal(f.alongWall({ ...d, ...more, e: at }), false, type + JSON.stringify([more, k])); assert.equal(u.x, 2); }
});

// ---------- the drag itself, once the thing is over the house ----------
const { reach, within } = await load('furnish.js');
function dragging(type = 'sofa', data = { mark: { plot: [-8, -5, 21, 20] } }) {
  const did = [], el = Object.assign(listeners(), { style: {}, classList: { add() {}, remove() {} }, setPointerCapture() {}, releasePointerCapture() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 300 }) }), t = kit.TYPES[type];
  const u = { id: 'fm_1', type, x: 2, z: 1, y: 0, height: 0, m: [...t.m], aimDir: 0 }, k = { _data: { ceilHeight: 2.4, ...data }, _canvas: el, _controls: null, _finShow() {}, _collisionText: () => '', _handAlign() {}, _snapOf: true, _pointAtHold() {} };
  const m = { draft: u, k, hangBase: () => 0, land() {}, showRatio() {}, lampLong: () => false, draw: (focus) => did.push(['draw', !!focus]), notify: (s) => did.push(['said', s]), placeText: () => 'here', cancel() { did.push(['away']); this.draft = null; } };
  const f = Object.assign(Object.create(Furnish.prototype), { m, k }); f.point = (e) => ({ x: e.clientX / 10, z: e.clientY / 10 }); f.hits = () => ({ y: 0 }); f.doneFly = () => false; f.threshold = () => 0.1;
  const ev = (x, y, more = {}) => ({ pointerId: 7, pointerType: 'touch', clientX: x, clientY: y, preventDefault() {}, stopImmediatePropagation() {}, ...more }); globalThis.requestAnimationFrame = (g) => { g(); return 0; }; globalThis.cancelAnimationFrame = () => {};
  return { u, f, m, k, did, ev, el };
}
test('a thing from the catalogue stays where it is when the finger is taken away or gets company, and one that was there already goes back', () => {
  let s = dragging(); s.f.takeIn(s.ev(50, 40)); D.fire('pointermove', s.ev(60, 50)); assert.deepEqual([s.u.x, s.u.z], [6, 5]); D.fire('pointercancel', s.ev(60, 50)); assert.deepEqual([s.u.x, s.u.z], [6, 5]); assert.deepEqual(s.did, [['draw', true], ['said', 'here']]); assert.equal(D.l.length, 0);
  s = dragging(); s.f.takeIn(s.ev(50, 40)); let at; s.k._pointAtTwo = (a) => { at = a; return null; }; s.f.twoFingers(s.ev(90, 90, { pointerId: 8 })); assert.deepEqual([s.u.x, s.u.z], [5, 4]); assert.deepEqual(at, { id: 7, x: 50, y: 40 });
  s = dragging(); s.f.beginPull(s.ev(20, 10), s.el, 0, 0); s.el.fire('pointermove', s.ev(60, 50)); assert.deepEqual([s.u.x, s.u.z], [6, 5]); s.el.fire('pointercancel', s.ev(60, 50)); assert.deepEqual([s.u.x, s.u.z], [2, 1]);
});
test('only a thing that is new takes the focus to its panel: one that is moved leaves it in the picture, where the arrow keys move it', () => {
  const s = dragging(); s.f.beginPull(s.ev(20, 10), s.el, 0, 0); s.el.fire('pointermove', s.ev(60, 50)); s.el.fire('pointerup', s.ev(60, 50)); assert.deepEqual(s.did[0], ['draw', false]);
});
test('Escape while it is dragged in adds nothing, and says so in words', () => {
  const s = dragging(); s.f.takeIn(s.ev(50, 40)); D.fire('keydown', { key: 'Escape', preventDefault() {}, stopImmediatePropagation() {} }); assert.equal(s.m.draft, null); assert.deepEqual(s.did.at(-1), ['said', 'The move was cancelled.']);
});
test('near the horizon it stops a little beyond the plot, and what stood farther out can still be moved', () => {
  const s = dragging(); s.f.takeIn(s.ev(50, 40)); D.fire('pointermove', s.ev(320, -440)); assert.deepEqual([s.u.x, s.u.z], [24, -8]); D.fire('pointerup', s.ev(320, -440));
  assert.deepEqual(reach({ plotBoundary: [[0, 0], [10, 0], [10, 5]] }), [-3, -3, 13, 8]); assert.equal(reach({}), null); assert.deepEqual(within({ x: 99, z: 0 }, { x: 40, z: 0 }, [0, 0, 10, 10]), { x: 99, z: 0 }); assert.deepEqual(within({ x: 99, z: 0 }, { x: 4, z: 0 }, null), { x: 99, z: 0 });
});
