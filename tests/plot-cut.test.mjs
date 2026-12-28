import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../custom_components/windowlit/www/windowlit/three.module.min.js';

globalThis.self = globalThis;
const W = '../custom_components/windowlit/www/windowlit/fn/';
const { Scen } = await import(W + 'scene.js'), { cutLine, plotCut, isCut, paintTurf } = await import(W + 'plot-cut.js');
const RING = [[0, 0], [20, 0], [20, 12], [0, 12]], room = [{ id: 'a', box: [5, 4, 12, 9], y: 0 }];
const home = (more) => ({ drawn: true, room, object: [], plotBoundary: RING, mark: { level: -0.2 }, ...more });

test('only a drawn boundary with everything on the ground inside it is cut out', () => {
  assert.equal(cutLine(home()), RING);
  for (const d of [null, home({ type: 'apartment' }), home({ plotBoundary: undefined }), home({ plotBoundary: [[0, 0], [1, 1]] }), home({ plotBoundary: [[0, 0], [9, NaN], [3, 3]] }), home({ room: [{ box: [15, 4, 24, 9] }] })]) assert.equal(cutLine(d), null);
  const drive = (x) => home({ object: [{ n: 'mark_driveway_1', d: [{ p: [300, 0, 500, x, 0, 500, x, 0, 800] }] }] });
  assert.ok(cutLine(drive(2050)), 'half a metre over the edge is nothing'); assert.equal(cutLine(drive(2400)), null, 'a driveway out to the street would hang in the air');
});

test('the sides face outwards for either winding, from the ground down below the deepest floor', () => {
  for (const plotBoundary of [RING, [...RING].reverse()]) for (const deep of [0, -2.6]) {
    const m = plotCut(home({ plotBoundary, room: [{ ...room[0], y: deep }] }), -0.2), p = m.geometry.attributes.position, i = m.geometry.index.array, v = (n) => new THREE.Vector3().fromBufferAttribute(p, n);
    let low = Infinity, high = -Infinity; for (let n = 0; n < p.count; n++) { low = Math.min(low, p.getY(n)); high = Math.max(high, p.getY(n)); }
    assert.ok(Math.abs(high + 0.2) < 1e-5); assert.ok(low <= -2.3 + 1e-5 && low <= deep - 0.4 + 1e-5);
    for (let t = 0; t < i.length; t += 3) {
      const [a, b, c] = [v(i[t]), v(i[t + 1]), v(i[t + 2])], n = b.clone().sub(a).cross(c.clone().sub(a)).normalize(), mid = a.clone().add(b).add(c).divideScalar(3).addScaledVector(n, 0.01);
      assert.ok(mid.x < 0 || mid.x > 20 || mid.z < 0 || mid.z > 12, 'the front is towards the outside');
    }
    m.geometry.dispose(); m.material.dispose();
  }
});

test('the cut follows the neighbourhood, and steps aside where the ground has to go on', () => {
  const scene = new THREE.Scene(), on = new Set(), k = { _scen: scene, _data: home(), _fn: { active: (id) => on.has(id) }, _allMat: [] };
  k._data.room = []; const S = new Scen(k); S.build(k._data); S.block(); const seen = () => [S.side.visible, S.far.visible, S.soft.visible];
  assert.deepEqual(seen(), [true, false, false]);
  on.add('surroundings'); S.block(); assert.deepEqual(seen(), [false, true, true]); on.clear(); S.block(); assert.deepEqual(seen(), [true, false, false]);
  for (const [name, value] of [['_plan2d', {}], ['_view2d', true], ['_gaOn', true], ['_rest', { idling: true }], ['_lookPause', ''], ['_pictureMoon', {}], ['_lookOn', 'focus'], ['_storeys', { apart: true }]]) {
    k[name] = value; S.block(); assert.deepEqual(seen(), [false, true, true], name); delete k[name]; S.block(); assert.deepEqual(seen(), [true, false, false], name);
  }
  // the streets of the bus lie outside the plot
  const about = new THREE.Group(), field = new THREE.Mesh(); about.name = 'surroundings'; field.name = 'omgivning_mark'; about.add(field); scene.add(about); S.block(); assert.deepEqual(seen(), [false, false, true]);
  about.removeFromParent(); S.block(); assert.deepEqual(seen(), [true, false, false]);
  // a forest that comes later
  const wood = new THREE.Group(), pine = new THREE.Object3D(), own = new THREE.Object3D(); wood.name = 'trad_former'; pine.name = 'skog_pine'; own.name = 'trad_1_grp'; wood.add(pine, own); scene.add(wood);
  const cam = new THREE.Layers(); S.block(); assert.equal(pine.layers.test(cam), false); assert.ok(own.layers.test(cam)); on.add('surroundings'); S.block(); assert.ok(pine.layers.test(cam));
  S.tidy(); assert.equal(S.side, null); assert.equal(scene.getObjectByName('scen_plot_cut'), undefined);
});

test('the turf has the colour of the ground, and is only painted when it changes', () => {
  const m = plotCut(home(), 0), c = m.geometry.attributes.color; paintTurf(m, new THREE.Color(0xe6eefa)); const v = c.version; paintTurf(m, new THREE.Color(0xe6eefa));
  assert.equal(c.version, v); assert.ok(c.getX(0) > 1); assert.equal(c.getX(2), 1); assert.equal(isCut({}, true), false); assert.equal(isCut({}, false), true);
});
