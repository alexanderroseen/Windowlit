// The 2D view of the 3D card and the plan of the quick card: one camera, one lens, one cut (fn/plan-camera.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.self ??= globalThis;
const W = '../custom_components/windowlit/www/windowlit/', { THREE } = await import(W + 'overview.js');
const { PLAN_CUT, PLAN_FOV, fartherBy, planView } = await import(W + 'fn/plan-camera.js'), Q = await import(W + 'fn/quick-render.js');
const { drawing2d } = await import(W + 'fn/drawing2d.js'), { frame, snitt, snittAv } = await import(W + 'fn/section-cut.js');
const V = (...a) => new THREE.Vector3(...a), near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} against ${b}`);
const room = [{ id: 'entrance', box: [0, 0, 12, 2] }, { id: 'hall', box: [0, 2, 12, 9] }];

function box(name, [x0, y0, z0, x1, y1, z1], material = new THREE.MeshLambertMaterial({ color: 0x884422 })) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); const m = new THREE.Mesh(g, material); m.name = name; return m;
}
function card({ calm = false, w = 1024, h = 768 } = {}) {
  const cam = new THREE.PerspectiveCamera(30, w / h, 2.5, 900); cam.position.set(6, 20, 40);
  const k = { _cam: cam, _controls: { target: V(6, 1, 5), minDistance: 1.5, maxDistance: 120, minPolarAngle: 0.08, mouseButtons: {}, update() {} }, _data: { room }, _room: room, _displayMode: 1, _scen: new THREE.Scene(), _renderer: {},
    _frame_el: { clientWidth: w, clientHeight: h }, _withoutMotion: () => calm, _drawNow() {}, _assignDisplayMode(m) { k._displayMode = m; },
    _fly(t, p) { if (k._view2d) k._view2dOf(1); if (calm) { k._controls.target.copy(t); cam.position.copy(p); } else k._cctv = { t: k._controls.target.clone(), p: cam.position.clone(), mt: t, mp: p }; } };
  return k;
}
const arrive = (k) => { if (k._cctv) { for (const s of [0.2, 0.7, 1]) k._cctv.step(s); k._cctv = null; } k._plan2d.frame(); };

test('both plans have the same place, lens, way up and cut', () => {
  assert.equal(Q.planView, planView);
  for (const [w, h, o] of [[1024, 768, 'landscape'], [390, 600, 'portrait']]) for (const calm of [false, true]) {
    const k = card({ calm, w, h }); drawing2d(k); arrive(k);
    const v = planView(room.map((r) => r.box), frame(room, o).az, null, w / h, 0.13);
    assert.equal(k._cam.fov, PLAN_FOV); near(k._cam.position.distanceTo(V(...v.pos)), 0, 1e-3); near(k._controls.target.distanceTo(V(...v.goal)), 0, 1e-6);
    near(k._snitt.plane.constant, PLAN_CUT);
  }
});
test('the home keeps its size while the lens narrows', () => {
  const k = card(); k._cam.position.set(6, 60, 5); k._controls.target.set(6, 0, 5); drawing2d(k); const f = k._cctv, seen = () => k._cam.position.distanceTo(k._controls.target) * Math.tan(k._cam.fov * Math.PI / 360);
  f.step(0); const a = seen(); f.step(1); const b = seen(); f.step(0.5); assert.ok(seen() >= Math.min(a, b) * 0.9 && seen() <= Math.max(a, b) * 1.1); assert.ok(k._cam.fov < 30 && k._cam.fov > PLAN_FOV);
});
test('a finger on the way still ends in the plan, and out again everything is as before', () => {
  const k = card(), wall = box('vagg_a', [0, 0, 0, 12, 2.5, 0.2]); k._scen.add(wall); drawing2d(k); k._cctv.step(0.4); k._cctv = null; k._plan2d.frame();
  assert.equal(k._cam.fov, PLAN_FOV); assert.ok(k._snitt); assert.ok(k._controls.maxDistance > 120);
  assert.equal(k._plan2d.lens(40), PLAN_FOV, 'a new size of the card does not change the lens'); k._plan2d.lens(30);
  const d = k._cam.position.distanceTo(k._controls.target); k._view2dOf(1);
  assert.equal(k._cam.fov, 30); near(k._cam.position.distanceTo(k._controls.target), d / fartherBy(30, PLAN_FOV), 1e-6);
  assert.deepEqual([k._controls.minDistance, k._controls.maxDistance, k._cam.near, k._cam.far, k._plan2d, k._snitt], [1.5, 120, 2.5, 900, null, null]);
  assert.equal(wall.material.clippingPlanes, null); assert.equal(wall.material.clipIntersection, false); assert.equal(k._scen.children.length, 1);
});
test('another floor or the outside is cut anew, the same picture is not', () => {
  const k = card(); k._scen.add(box('vagg_a', [0, 0, 0, 12, 6, 0.2])); k._storeys = { selected: 0, info: () => ({ n: 2, h: 2.7 }) }; drawing2d(k); arrive(k);
  const first = k._snitt; k._plan2d.frame(); assert.equal(k._snitt, first); k._storeys.selected = 1; k._plan2d.frame(); near(k._snitt.plane.constant, 2.7 + PLAN_CUT);
  k._displayMode = 0; k._plan2d.frame(); assert.equal(k._snitt, null); k._displayMode = 1; k._plan2d.frame(); assert.ok(k._snitt);
});
test('only the house is cut: a tree keeps its crown, a sign is left alone, and the cut surfaces are one mesh a side', () => {
  const k = card(), sc = k._scen, m = () => new THREE.MeshLambertMaterial({ color: 0x336699 });
  const walls = [0, 3, 6, 9].map((x) => box('vagg_' + x, [x, 0, 0, x + 0.2, 2.5, 9], m())), tree = box('barr_1', [30, 0, 30, 32, 8, 32], m()), sign = box('sign', [4, 2, 4, 5, 2.2, 5], new THREE.MeshBasicMaterial());
  sc.add(...walls, tree, sign); const gate = box('garageport_1', [2, 0, 9, 5, 2.2, 9.1], m()); sc.add(gate); k._gates = [{ meshes: [gate] }];
  snitt(k, { h: 1, around: [-0.5, -0.5, 12.5, 9.5] });
  assert.equal(tree.material.clippingPlanes, null); assert.equal(sign.material.clippingPlanes, null); assert.equal(walls[0].material.clipIntersection, true);
  const cut = (p, q) => p.clippingPlanes.every((c) => c.distanceToPoint(q) < 0); assert.ok(cut(walls[0].material, V(3, 2, 3))); assert.ok(!cut(walls[0].material, V(3, 0.9, 3))); assert.ok(!cut(walls[0].material, V(20, 2, 3)));
  assert.equal(sc.children.filter((o) => o.name === 'cut_surfaces').length, 1); assert.equal(gate.children.length, 1, 'a door that opens takes its cut surface along'); assert.ok(walls.every((w) => !w.children.length));
  snittAv(k); assert.equal(sc.children.length, 7);
});
test('a car in the garage is whole in the plan', () => {
  const k = card(), car = new THREE.Group(), body = box('', [4, 0.2, 4, 8, 1.5, 6]), shelf = box('fm_shelf', [1, 0, 4, 2, 2, 5]); car.add(body); k._carG = car; k._scen.add(car, shelf); drawing2d(k); arrive(k);
  assert.equal(body.material.clippingPlanes, null); assert.ok(shelf.material.clippingPlanes); const c = k._scen.children.find((o) => o.name === 'cut_surfaces'); c.geometry.computeBoundingBox(); near(c.geometry.boundingBox.max.x, 2);
});
test('every file of the plan takes its numbers from the shared one', () => {
  for (const f of ['quick-render', 'drawing2d']) { const s = readFileSync(new URL(W + `fn/${f}.js`, import.meta.url), 'utf8'); assert.match(s, /plan-camera\.js/); assert.doesNotMatch(s, /PLAN_FOV\s*=|WALL\s*=|PLAN_CUT\s*=/); }
});
test('drawn live, a home with more lit lamps than lights borrows some until the plan is closed', async () => {
  const own = Array.from({ length: 6 }, () => new THREE.PointLight()), k = card({ calm: true }); let lit = 0;
  Object.assign(k, { _q: 'high', _point: own, _apply() { lit++; }, _lightFord: { short: false, place: new Map() }, _renderer: { capabilities: { maxFragmentUniforms: 1024 } } }); drawing2d(k); arrive(k);
  k._plan2d.flat(); assert.equal(k._point.length, 6, 'enough lights: none are borrowed'); k._lightFord.short = true; k._plan2d.floor = { frame: () => true, off() {} }; k._plan2d.flat(); assert.equal(k._point.length, 6, 'the saved picture has its light');
  k._plan2d.floor = null; k._plan2d.flat(); k._plan2d.flat(); assert.equal(k._point.length, 6, 'not in the middle of a picture'); await new Promise((r) => setTimeout(r, 5)); k._plan2d.flat(); assert.equal(k._point.length, 16); assert.equal(lit, 1, 'once'); k._view2dOf(1); assert.equal(k._point, own); assert.equal(lit, 2); assert.equal(k._scen.children.filter((o) => o.isPointLight).length, 0);
  drawing2d(k); arrive(k); k._plan2d.floor = null; k._plan2d.flat(); k._view2dOf(1); await new Promise((r) => setTimeout(r, 5)); assert.equal(k._point, own, 'closed before they came'); assert.equal(k._scen.children.filter((o) => o.isPointLight).length, 0);
  const weak = card({ calm: true }); Object.assign(weak, { _q: 'medium', _point: own, _apply() { throw new Error('no'); }, _lightFord: { short: true, place: new Map() }, _renderer: k._renderer }); drawing2d(weak); arrive(weak); weak._plan2d.flat(); assert.equal(weak._point.length, 6);
});

test('the light of the lamps outside is whole in the picture, also when a lamp was on as it was begun', () => {
  const k = card(), glow = () => new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending });
  const wall = box('wall_north', [0, 0, 0, 12, 2.4, 0.2]), fence = box('fence', [-9, 0, 20, 21, 0.9, 20.1]), light = box('ljuskarta_outdoor', [-8, 0.04, -8, 20, 0.5, 18], glow()), far = box('ljuskarta_deck', [0, 0.04, 14, 6, 0.4, 18], glow());
  k._scen.add(wall, fence, light, far);
  snitt(k, { h: 1, hus: [0, 0, 12, 9] });
  assert.ok(wall.material.clippingPlanes?.length && fence.material.clippingPlanes?.length, 'the house and what stands round it are cut');
  for (const m of [light, far]) assert.ok(m.visible && !m.material.clippingPlanes?.length && m.material.opacity === 1, m.name);
  snittAv(k);
});
