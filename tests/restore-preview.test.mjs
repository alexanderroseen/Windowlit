/* What a restore moves, in the house: where the marks stand, and that nothing of it is left when the question is gone. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { THREE } from './lamp-home.mjs';

const W = '../custom_components/windowlit/www/windowlit/', { marksOf, show } = await import(W + 'fn/restore-preview.js'), { light, moveList, restoredMoves } = await import(W + 'fn/restore.js');
globalThis.CustomEvent ??= class extends Event { constructor(t, o) { super(t, o); this.detail = o && o.detail; } };
const D = { room: [{ id: 'hall', box: [0, 0, 4, 4], y: 0, storey: 0 }, { id: 'loft', box: [0, 0, 4, 4], y: 2.7, storey: 1 }] };
const kinds = (r) => r.marks.map((q) => [q.kind, q.storey]), near = (a, b) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 0.011, `${a} is not ${b}`));

test('moved, turned, gone, back and an unknown place each have their own marks', () => {
  const moved = marksOf(D, { what: 'moved', from: [1, 0, 1], to: [3, 0, 1] });
  assert.deepEqual(kinds(moved), [['now', 0], ['after', 0]]); near(moved.line[0], [1, 0.15, 1]); near(moved.line[1], [3, 0.15, 1]);
  const turned = marksOf(D, { what: 'turned', from: [1, 0, 1], to: [1, 0, 1], aim: [0, 90] });
  assert.deepEqual(kinds(turned), [['now', 0], ['after', 0]]); near(turned.marks[0].at, [1, 0.15, 1.8]); near(turned.marks[1].at, [1.8, 0.15, 1]); assert.equal(turned.line.length, 3);
  assert.deepEqual([kinds(marksOf(D, { what: 'away', from: [1, 0, 1], to: null })), kinds(marksOf(D, { what: 'back', from: null, to: [1, 2.7, 1] }))], [[['away', 0]], [['back', 1]]]);
  const home = marksOf(D, { what: 'home', from: [1, 0, 1], to: null }); assert.deepEqual([kinds(home), home.line], [[['now', 0]], null]);
  assert.deepEqual(marksOf(D, { what: 'away', from: null, to: null }), { marks: [], line: null });
});
test('a place that is saved without a height stays on the floor the thing stands on, and the garden belongs to every floor', () => {
  const lamp = marksOf(D, { what: 'moved', from: [1, null, 1], to: [3, null, 1] }, () => 4.7);
  assert.deepEqual(kinds(lamp), [['now', 1], ['after', 1]]); near(lamp.marks[1].at, [3, 4.85, 1]);
  assert.deepEqual(kinds(marksOf(D, { what: 'moved', from: [1, 0, 1], to: [9, null, 9] })), [['now', 0], ['after', null]]);
});
test('a piece of furniture that was removed comes back under its own name', () => {
  assert.equal(restoredMoves({}, 'sg_foremal', {}, { fm_abcd: { x: 1, z: 1, y: 0, nameLabel: 'Old plant' } })[0].name, 'Old plant');
});
test('a turn says from what to what, and a lamp that only changes its height moves', () => {
  const f = { x: 1, z: 1, y: 0 }; assert.deepEqual(restoredMoves({}, 'sg_foremal', { fm_abcd: f }, { fm_abcd: { ...f, aimDir: 90 } })[0].aim, [0, 90]);
  const at = (h, modeKey) => ({ 'light.a': [1, 1, { h, modeKey }] });
  assert.equal(restoredMoves({}, 'sg_lampor_pos', at(1, 'own'), at(2, 'own'))[0].distance, 1); assert.deepEqual(restoredMoves({}, 'sg_lampor_pos', at(1, 'auto'), at(2, 'auto')), []);
});

/** As much of a page as the dialog needs. */
function part(tag = 'div') {
  const cls = new Set(), e = { tag, children: [], childNodes: [], dataset: {}, attributes: {}, on: {}, style: {}, isConnected: true, textContent: '',
    classList: { add: (...c) => c.forEach((x) => cls.add(x)), remove: (...c) => c.forEach((x) => cls.delete(x)), contains: (c) => cls.has(c), toggle(c, v) { if (v) cls.add(c); else cls.delete(c); } },
    append(...l) { for (const x of l) { if (typeof x === 'string') e.textContent += x; else { x.up = e; e.children.push(x); } } }, before(x) { x.up = e.up; }, remove() { e.gone = true; if (e.up) e.up.children = e.up.children.filter((x) => x !== e); },
    setAttribute(n, v) { e.attributes[n] = v; }, addEventListener(n, f) { e.on[n] = f; }, removeEventListener(n) { delete e.on[n]; }, get lastElementChild() { return e.children.at(-1); }, get parentNode() { return e.up; } };
  return e;
}
document.createElement = ((make) => (n) => (n === 'canvas' ? make(n) : part(n)))(document.createElement);
const watchers = []; globalThis.ResizeObserver = class { constructor(f) { this.f = f; watchers.push(this); } observe() {} disconnect() { this.off = true; } };

function home({ still = true, mode = 0 } = {}) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 4 / 3, 0.5, 400), target = new THREE.Vector3(60, 0, 60), log = []; cam.position.set(60, 15, 80); cam.lookAt(target);
  const el = part(), inner = part(), x = part(), ul = part('ul'), size = { left: 0, top: 0, right: 1000, bottom: 750, width: 1000, height: 750 };
  Object.assign(el, { querySelector: (s) => ({ '.tvinne': inner, '.ph .x': x })[s], getBoundingClientRect: () => ({ left: 640, top: 10, right: 990, bottom: 500, width: 350, height: 490 }) });
  const k = Object.assign(new EventTarget(), { _scen: scene, _cam: cam, _controls: { target, maxDistance: 120 }, _data: D, _displayMode: mode, _storey: null, isConnected: true, _hass: {}, _canvas: { clientHeight: 750, getBoundingClientRect: () => size },
    _frame_el: { clientWidth: 1000, clientHeight: 750, getBoundingClientRect: () => size, scrollIntoView() {}, querySelector: () => null }, _withoutMotion: () => still, _drawNow() {}, _message(t) { this._withT = t; }, _twinHelp: () => ({ esc: String }),
    _assignDisplayMode(m, anim) { log.push(['mode', m, anim]); this._displayMode = m; }, _fly(t, p) { log.push(['fly']); target.copy(t); cam.position.copy(p); cam.lookAt(t); }, assignView(p, t) { target.set(...t); cam.position.set(...p); cam.lookAt(...t); } });
  const storeys = { selected: -1, choose(i) { log.push(['floor', i]); this.selected = i; k._storey = i < 0 ? null : i; if (i >= 0) k._displayMode = 1; } }; k._fn = { activeOnes: new Map([['visanar', { vn: Promise.resolve(storeys) }]]) };
  const rowsFor = (n) => { for (let i = 0; i < n; i++) { const li = part('li'); li.childNodes = [part('span'), part('span')]; ul.append(li); } el.querySelectorAll = () => [...ul.children]; };
  const press = (row) => el.on.click({ target: { closest: (s) => (s === '.rp-row' ? row : null) } });
  return { k, el, scene, cam, target, log, storeys, rowsFor, press, rows: () => ul.children.map((li) => li.children[0]) };
}
const settle = () => new Promise((r) => setTimeout(r, 20)), marks = (s) => { const g = s.getObjectByName('restore_preview'); return g ? g.children : []; };
const MOVES = [{ key: 'sg_foremal', id: 'fm_aaaa', name: 'Sofa', what: 'moved', from: [1, 2.7, 1], to: [3, 2.7, 1] }, { key: 'sg_foremal', id: 'fm_bbbb', name: 'Lamp', what: 'away', from: [1, 0, 3], to: null }, { key: 'x', id: 'c', name: 'Nowhere', what: 'away', from: null, to: null }];

test('the view goes to the floor and the thing, a row shows just that one, and everything is as before afterwards', async () => {
  const h = home(), before = [h.cam.position.toArray(), h.target.toArray()]; h.rowsFor(3); const off = show(h.k, h.el, MOVES, () => {}); await settle();
  assert.deepEqual([h.storeys.selected, h.k._displayMode], [1, 1]); assert.ok(marks(h.scene).length >= 4);
  const p = new THREE.Vector3(2, 2.85, 1); h.cam.updateMatrixWorld(); p.project(h.cam); assert.ok(p.x > -1 && (p.x + 1) * 500 < 640 && Math.abs(p.y) < 1, `beside the dialog: ${p.toArray()}`);
  assert.equal(h.rows()[2], undefined, 'a thing without a place has nothing to show');
  h.press(h.rows()[1]); assert.deepEqual([h.storeys.selected, h.rows()[1].attributes['aria-pressed']], [0, 'true']); assert.equal(marks(h.scene).filter((o) => o.isSprite).length, 1);
  off(); assert.deepEqual([h.cam.position.toArray(), h.target.toArray()], before); assert.deepEqual([h.storeys.selected, h.k._displayMode], [-1, 0]);
  assert.equal(h.scene.children.length, 0); assert.equal(h.el.on.click, undefined); assert.ok(watchers.at(-1).off); assert.ok(h.log.filter((l) => l[0] === 'mode').every((l) => l[2] === false), 'nothing moves for those who asked for less motion');
});
test('what is already in the picture leaves the view alone', async () => {
  const h = home({ mode: 1 }); h.k._data = { room: [] }; h.rowsFor(1);
  const off = show(h.k, h.el, [{ ...MOVES[0], from: [56, 0, 60], to: [57, 0, 60] }], () => {}); await settle(); assert.equal(marks(h.scene).filter((o) => o.isSprite).length, 2); off();
  assert.deepEqual(h.log, []); assert.equal(h.scene.children.length, 0);
});
test('a card or a dialog that is gone ends it, and an answer before the picture is ready shows nothing', async () => {
  const h = home(); h.rowsFor(1); let ended = 0; show(h.k, h.el, MOVES.slice(0, 1), () => ended++); h.el.isConnected = false; watchers.at(-1).f(); assert.equal(ended, 1);
  const g = home(), said = []; g.rowsFor(1); g.k.addEventListener('sg-restore-preview', (e) => said.push(e.detail.moves.length)); let shut; const stop = light(g.k, { el: g.el, onClose: (f) => { shut = f; }, close() {} }, MOVES.slice(0, 1));
  shut(); stop(); await settle(); assert.deepEqual(said, [1, 0]); assert.equal(g.scene.children.length, 0);
});
test('the thirty largest are listed and the rest are counted', () => {
  const l = moveList({ _twinHelp: () => ({ esc: String }) }, Array.from({ length: 34 }, (x, i) => ({ id: 'a' + i, name: 'a' + i, what: 'moved', distance: 34 - i, from: [0, 0, 0], to: [1, 0, 0] })));
  assert.equal(l.match(/<li>/g).length, 30); assert.match(l, /and 4 more/);
});
