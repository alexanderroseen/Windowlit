// On a phone the plot that is cut out of the ground is seen with all its corners when the view starts, and nowhere else is the camera moved.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../custom_components/windowlit/www/windowlit/three.module.min.js';
globalThis.self = globalThis; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const W = '../custom_components/windowlit/www/windowlit/fn/', { refit, startFor, stepBack } = await import(W + 'plot-fit.js'), { startView } = await import(W + 'house-frame.js');
const home = (more) => ({ room: [{ id: 'a', box: [2, 2, 22, 13], y: 0 }], object: [], mark: { level: -0.2 }, plotBoundary: [[-3, -4], [26, -4], [26, 22], [-3, 22]], ...more });
const card = (d, w = 390, h = 422, near = false) => ({ _data: d, _frame_el: { clientWidth: w, clientHeight: h }, _fn: { active: (id) => id === 'surroundings' && near } });
const inside = (v, ring, deep) => { const c = new THREE.PerspectiveCamera(40, 0.92, 0.1, 500); c.position.set(...v.pos); c.lookAt(...v.goal); c.updateMatrixWorld(); return ring.every(([x, z]) => { const p = new THREE.Vector3(x, deep, z).project(c); return Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1; }); };

test('every corner is in the picture, with the soil below it, and the direction is the same', () => {
  const d = home(), before = startView(d, true), v = startFor(card(d), true);
  assert.ok(!inside(before, d.plotBoundary, -0.2), 'before, the corners were cut off'); assert.ok(inside(v, d.plotBoundary, -0.2)); assert.ok(inside(v, d.plotBoundary, -2.3));
  assert.deepEqual(v.goal, before.goal); const turn = (q) => Math.atan2(q.pos[0] - q.goal[0], q.pos[2] - q.goal[2]); assert.ok(Math.abs(turn(v) - turn(before)) < 1e-9);
});
test('a large plot does not make the house a dot', () => { const d = home({ plotBoundary: [[-90, -90], [120, -90], [120, 120], [-90, 120]] }); assert.equal(stepBack(startView(d, true), d.plotBoundary), 1.6); });
test('a wide card, the rooms from above, the neighbourhood, a view of the home’s own and a plot that is not cut keep the usual view', () => {
  const d = home(), same = (k, out = true) => assert.deepEqual(startFor(k, out), startView(k._data, out));
  same(card(d, 900, 600)); same(card(d, 390, 240)); same(card(d, 0, 0)); same(card(d), false); same(card(d, 390, 422, true));
  same(card(home({ plotBoundary: undefined }))); same(card(home({ type: 'apartment' }))); same(card(home({ own: { startView: { pos: [1, 2, 3], goal: [0, 0, 0] } } })));
});
test('the view is set right when the card gets its height, or the streets come, but never for somebody who has moved it', () => {
  const k = card(home(), 390, 240); let n = 0; k._scen = { children: [] }; k._cam = { position: new THREE.Vector3() };
  k._restoreView = () => { n++; k._startAt = startFor(k, true).pos; k._cam.position.set(...k._startAt); }; k._restoreView(); const near = [...k._startAt];
  assert.equal(refit(k), false); k._frame_el.clientHeight = 422; assert.equal(refit(k), true); assert.equal(refit(k), false); assert.equal(n, 2); assert.notDeepEqual(k._startAt, near);
  k._scen.children.push({ name: 'surroundings' }); assert.equal(refit(k), true); assert.deepEqual(k._startAt, near);
  k._scen.children.pop(); k._cam.position.x += 1; assert.equal(refit(k), false, 'moved by hand'); k._cam.position.x -= 1; k._plan2d = {}; assert.equal(refit(k), false); assert.equal(n, 3);
});
