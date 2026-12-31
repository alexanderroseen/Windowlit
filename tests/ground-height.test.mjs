/* The height of the ground: one rule for a drawn home and for a ready-made model, and everything that stands on the grass stands on it, also on a slope. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const elements = {}, W = '../custom_components/windowlit/www/windowlit/', text = (f) => readFileSync(new URL(W + f, import.meta.url), 'utf8');
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/');
globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get: (n) => elements[n], define: (n, t) => { elements[n] = t; } };
const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'measureText' ? () => ({ width: 10 }) : k === 'createImageData' ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => ({ addColorStop() {} })), set: (o, k, v) => ((o[k] = v), true) });
globalThis.document ??= { hidden: false, addEventListener() {}, removeEventListener() {}, createElement: () => ({ style: {}, getContext: () => ctx }), querySelector: () => null };
const THREE = await import(W + 'three.module.min.js'), G = await import(W + 'fn/ground-height.js'), json = (f) => JSON.parse(text(f));

const MARKS = [{ h: 0, p: [[[0, 0], [6, 0], [6, 4], [0, 4]], [[6, 1], [8, 1], [8, 3], [6, 3]]] }, { h: -0.3, p: [[[-5, 8]]] }, { h: 0.4, p: [[[12, -2], [12, 9]]] }, { h: -0.1, p: [[[-9, -6], [-3, -6], [-6, -2]]] }];
const PYTHON = [[3, 2, 0], [7, 2, 0], [-5, 8, -0.3], [12, 5, 0.4], [-6, -4, -0.1], [2, 7, -0.018172405], [-2.5, 3.1, -0.047446953], [9.3, -1.2, 0.177819561], [-12, 14, -0.15303449], [10, 2, 0.193695895], [5, -7.7, 0.054238013]];   // ground_height() of markyta.py with the same marks
const RING = [[-15, -12], [20, -12], [20, 15], [-15, 15]], hill = { mark: { level: -0.45, heights: MARKS, outline: RING } }, flat = { mark: { level: -0.45, plot: [-15, -12, 20, 15] } };
const some = (n, [x0, z0, x1, z1] = [-15, -12, 20, 15]) => { let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; return Array.from({ length: n }, () => [x0 + r() * (x1 - x0), z0 + r() * (z1 - z0)]); };

test('a home without heights gets exactly what it had: the level, and every shape untouched', () => {
  for (const d of [flat, { mark: { level: -0.45, heights: [] } }, { mark: { level: -0.45, heights: 'x' } }]) {
    for (const [x, z] of some(50)) { assert.equal(G.groundAt(d, x, z), -0.45); assert.equal(G.groundUnder(d, x, z), -0.45); assert.equal(G.groundRise(d, x, z), 0); }
    const g = new THREE.PlaneGeometry(4, 4).rotateX(-Math.PI / 2), before = Array.from(g.attributes.position.array), index = g.index, f = { x: 1, y: -0.45, z: 9 };
    assert.equal(G.drape(THREE, g, d), g); assert.deepEqual(Array.from(g.attributes.position.array), before); assert.equal(g.index, index);
    assert.equal(G.settle(d, f), f); assert.equal(G.aroundPlot(THREE, d, RING, -0.6), null); assert.equal(G.slopes(d), false); assert.deepEqual(G.upwards(d, 1, 1), [0, 1, 0]); assert.deepEqual(G.span(d), [0, 0]);
    assert.deepEqual(G.along(d, RING, { closed: true }), RING.map((q) => [...q, 0]));
  }
  for (const d of [undefined, null, {}, { mark: {} }]) assert.equal(G.groundAt(d, 1, 2), 0);
});
test('the same heights as the house model works out (hus/markyta.py)', () => {
  const d = { mark: { level: 0, heights: MARKS } };
  for (const [x, z, h] of PYTHON) assert.ok(Math.abs(G.groundAt(d, x, z) - h) < 1e-6, `${x}, ${z}: ${G.groundAt(d, x, z)} and not ${h}`);
});
test('never above or below the marks, no steps, level inside an area, and flat again outside the plot', () => {
  for (const [x, z] of some(2000, [-25, -22, 30, 25])) {
    const h = G.groundRise(hill, x, z); assert.ok(h >= -0.3 && h <= 0.4); assert.ok(Math.abs(h - G.groundRise(hill, x + 0.01, z)) < 0.03, `a step at ${x}, ${z}`);
    if (x < -18 || x > 23 || z < -15 || z > 18) assert.equal(h, 0);
  }
  assert.equal(G.groundRise(hill, 7, 2), 0); assert.equal(G.groundRise(hill, -5, 8), -0.3); assert.equal(G.groundRise(hill, 12, 3), 0.4);
  const d = { mark: { level: 0, heights: G.drawnHeights([{ x: 20, z: 5, h: 1 }], [0, 0, 10, 8]) } }; assert.equal(G.groundRise(d, 10.9, 4), 0); assert.ok(G.groundRise(d, 11.05, 4) < 0.01, 'no step one metre out from the wall'); assert.equal(G.groundRise(d, 20, 5), 1);
});
test('a drawn home keeps the heights it had, but meets its house without a step', () => {
  const own = [{ x: 20, z: 5, h: 1 }, { x: -9, z: 12, h: -0.6 }, { x: 4, z: -11, h: 0.4 }], d = { mark: { level: 0, heights: G.drawnHeights(own, [0, 0, 10, 8]) } }, before = (x, z) => { let s = 0, v = 0; for (const p of [...own, { x: 0, z: 0, h: 0 }, { x: 10, z: 0, h: 0 }, { x: 10, z: 8, h: 0 }, { x: 0, z: 8, h: 0 }]) { const q = (p.x - x) ** 2 + (p.z - z) ** 2; s += p.h / q; v += 1 / q; } return s / v; };
  for (const [x, z] of some(1500, [-15, -15, 25, 23])) { const far = Math.hypot(Math.max(-1 - x, 0, x - 11), Math.max(-1 - z, 0, z - 9)), h = G.groundRise(d, x, z); if (far === 0) assert.equal(h, 0); else if (far >= 3) assert.ok(Math.abs(h - before(x, z)) < 1e-9, `${x}, ${z}`); else assert.ok(Math.abs(h) <= Math.abs(before(x, z)) + 1e-9); }
});
test('broken heights are left out, not guessed', () => {
  const d = { mark: { level: 0, heights: [{ h: 1 }, { h: 'x', p: [[[0, 0]]] }, { h: 2, p: [[[NaN, 0]]] }, null, { h: 0.5, p: [[[3, 3]]] }] } };
  assert.equal(G.groundRise(d, 9, 9), 0.5); assert.equal(G.groundRise(d, NaN, 1), 0);
});

/* The height of a drawn surface in a point, straight from its triangles. */
const topOf = (meshes, x, z) => { const r = new THREE.Raycaster(new THREE.Vector3(x, 40, z), new THREE.Vector3(0, -1, 0)); for (const m of meshes) { m.updateWorldMatrix(true, false); m.material.side = THREE.DoubleSide; } const t = r.intersectObjects(meshes, false)[0]; return t ? t.point.y : null; };
test('the drawn ground follows the rule within a centimetre, without a crack', () => {
  const net = G.refine(RING, [0, 1, 2, 0, 2, 3], (x, z) => G.groundRise(hill, x, z)), sides = new Map();
  for (let i = 0; i < net.i.length; i += 3) for (let k = 0; k < 3; k++) { const q = [net.i[i + k], net.i[i + (k + 1) % 3]].sort((a, b) => a - b).join(); sides.set(q, (sides.get(q) || 0) + 1); }
  for (const [q, n] of sides) if (n === 1) { const [a, b] = q.split(',').map((i) => net.p[i]); assert.ok([0, 1].some((i) => a[i] === b[i] && RING.some((c) => c[i] === a[i])), 'an open edge inside the plot'); } else assert.equal(n, 2);
  const m = new THREE.Mesh(G.drape(THREE, new THREE.PlaneGeometry(10, 10).rotateX(-Math.PI / 2), hill, { x: -5, z: 5 }), new THREE.MeshBasicMaterial()); m.position.set(-5, 0, 5);
  for (const [x, z] of some(300, [-9.9, 0.1, -0.1, 9.9])) assert.ok(Math.abs(topOf([m], x, z) - G.groundRise(hill, x, z)) < 0.01, `${x}, ${z}`);
});
test('the flat ground far away leaves the plot open and meets it at its edge', () => {
  for (const ring of [RING, [...RING].reverse(), [[-15, -12], [20, -12], [20, 15], [4, 15], [4, 6], [-15, 6]]]) {
    const d = { mark: { ...hill.mark, outline: ring } }, a = G.aroundPlot(THREE, d, [[-150, -150], [160, -150], [160, 150], [-150, 150]], -0.61, { x: 5, z: 0 }), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(a.pos, 3)); g.setIndex(a.idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial()); m.position.set(5, -0.61, 0);
    const n = g.attributes.normal; for (let i = 0; i < n.count; i++) assert.ok(n.getY(i) > 0.2, 'faces up');
    for (const [x, z] of some(400, [-40, -40, 45, 40])) { const y = topOf([m], x, z), far = Math.min(...ring.map((p, i) => { const q = ring[(i + 1) % ring.length], l = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2, t = Math.max(0, Math.min(1, ((x - p[0]) * (q[0] - p[0]) + (z - p[1]) * (q[1] - p[1])) / l)); return Math.hypot(x - p[0] - t * (q[0] - p[0]), z - p[1] - t * (q[1] - p[1])); }));
      if (G.within(x, z, ring)) assert.equal(y, null, `covers the plot at ${x}, ${z}`); else { assert.notEqual(y, null, `a hole outside the plot at ${x}, ${z}`); if (far > 4) assert.ok(Math.abs(y + 0.61) < 1e-5); } }
  }
});
test('a saved thing is put on the slope where it is drawn, and on a deck, a step or a table it stays', () => {
  const at = (x, z, y, m) => G.settle(hill, { x, z, y, m });
  assert.ok(Math.abs(at(-5, 8, -0.45, [40, 40, 90]).y - G.groundUnder(hill, -5, 8, 0.2)) < 1e-9); assert.ok(Math.abs(at(-5, 8, -0.47).y + 0.77) < 1e-9, 'furniture of the model starts 2 cm down in the grass');
  for (const y of [0, -0.2, -0.38, 0.3, -0.75]) assert.equal(at(-5, 8, y, [40, 40, 90]).y, y); const f = { x: -5, z: 8, y: -0.45 }; G.settle(hill, f); assert.equal(f.y, -0.45, 'the saved place itself is not changed');
});
test('the finger meets the slope, not the level under it', () => {
  const eye = new THREE.Vector3(-10, 6, 20), goal = new THREE.Vector3(-5, G.groundAt(hill, -5, 8), 8), p = G.rayToGround(THREE, new THREE.Ray(eye, goal.clone().sub(eye).normalize()), hill); assert.ok(p.distanceTo(goal) < 0.02, p.toArray().join());
  assert.equal(G.rayToGround(THREE, new THREE.Ray(eye, new THREE.Vector3(0, 1, 0)), hill), null);
});
test('two hundred plants take a few milliseconds', () => {
  const heights = [...MARKS, ...Array.from({ length: 15 }, (_, i) => ({ h: -0.2 + i / 50, p: Array.from({ length: 6 }, (_, k) => [[i, k], [i + 0.6, k], [i + 0.6, k + 0.5], [i, k + 0.5]]) }))], d = { mark: { level: -0.45, heights, outline: RING } }, list = some(200), t = [];
  for (let r = 0; r < 30; r++) { const t0 = performance.now(); for (const [x, z] of list) G.groundUnder(d, x, z); t.push(performance.now() - t0); } t.sort((a, b) => a - b); assert.ok(t[15] < 60, `${t[15]} ms`);
});

/* From here on the card's own files: they read the heights when the patch of assignment 45 (projekt/ut/konto3/lutning.patch) is in. */
const reads = (f) => (text(f).includes('ground-height.js') ? false : `${f} does not read the heights yet`), CARD = { skip: reads('fn/trees.js') }, LAMPS = { skip: reads('fn/trees.js') || reads('fn/placement.js') };
const { buildHouseEverything } = await import(W + 'fn/planbuild.js'); await import(W + 'windowlit-card.js'); const Card = elements['windowlit-card'].prototype;
const { plot, mark, lines, tree, height, deck, ...villa } = json('demo_homes/villa-1-storey.json');   // the house alone: every test gives its own ground
/* A drawn home on a hill: 1.2 m up on one side and 0.8 m down on the other. The heights are added in the drawing's own metres. */
async function home(more = {}, heights = [{ x: -5, z: -5, h: 1.2 }, { x: 18, z: 14, h: -0.8 }, { x: -6, z: 12, h: 0.3 }], put = (d) => d) {
  const data = put(await buildHouseEverything({ ...villa, height: heights, ...more })), k = Object.create(Card), stop = new Error('built');
  data.hooks ??= {}; data.hooks.lampObject ??= {};
  Object.assign(k, { _level: { shadows: false }, _e: 0, _roofMat: [], _fmStorage: {}, _data: data, _hass: { states: {}, entities: {}, devices: {} } });
  const own = { _neighbourVision() { throw stop; }, _poleVision() {}, _drawNow() {}, _apply() {}, _turnApply() {}, _updateChips() {}, _seasonDate: () => new Date(2026, 5, 15), _turnOf: () => 0, _withoutMotion: () => true };
  Object.defineProperties(k, Object.fromEntries(Object.entries(own).map(([n, value]) => [n, { value, configurable: true, writable: true }])));
  assert.throws(() => k._buildScen(data), (e) => e === stop); k._scen ||= new THREE.Scene();
  const ground = () => k._meshPerName.ground_plot, B = data.mark.plot, house = new THREE.Box3(); for (const r of data.room) house.expandByPoint(new THREE.Vector3(r.box[0] - 1.5, 0, r.box[1] - 1.5)).expandByPoint(new THREE.Vector3(r.box[2] + 1.5, 0, r.box[3] + 1.5));
  const lawn = some(400, [B[0] + 1, B[1] + 1, B[2] - 1, B[3] - 1]).filter(([x, z]) => !(x > house.min.x && x < house.max.x && z > house.min.z && z < house.max.z));
  return { k, data, lawn, at: (x, z) => topOf(ground(), x, z) };
}
const corners = (o) => { const out = [], v = new THREE.Vector3(); o.updateWorldMatrix(true, true); o.traverse((m) => { if (!m.isMesh || m.material.opacity === 0) return; const P = m.geometry.attributes.position; for (let i = 0; i < P.count; i++) out.push(v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld).toArray()); }); return out; };
/* No part of the foot more than 2 cm up in the air, and the foot not deep in the ground either. The foot = the lowest centimetre of the thing. */
function stands(name, points, at, deep = 0.12) {
  const low = Math.min(...points.map((p) => p[1])), foot = points.filter((p) => p[1] < low + 0.01), gap = Math.max(...foot.map(([x, y, z]) => y - at(x, z)));
  assert.ok(gap <= 0.02, `${name}: ${(gap * 100).toFixed(1)} cm up in the air`); assert.ok(gap >= -deep, `${name}: ${(-gap * 100).toFixed(1)} cm down in the ground`); return gap;
}
const steep = (d, [x, z]) => { const [a, y, b] = G.upwards(d, x, z); return Math.hypot(a, b) / y; };

test('the drawn ground of a home with heights is the ground everything reads', CARD, async () => {
  const { data, lawn, at } = await home(); assert.ok(G.slopes(data)); assert.ok(lawn.length > 200);
  for (const [x, z] of lawn) assert.ok(Math.abs(at(x, z) - G.groundAt(data, x, z)) < 0.012, `${x}, ${z}: drawn ${at(x, z)}, read ${G.groundAt(data, x, z)}`);
  assert.ok(Math.max(...lawn.map((q) => steep(data, q))) > 0.15, 'the hill is steep enough to tell');
});
test('plants stand on the slope: the ones that are always there, the ones being moved, and the ones in a bed', CARD, async () => {
  const { Methods } = await import(W + 'fn/plant-static.js'), { k, data, lawn, at } = await home();
  const kinds = [{ type: 'Shrub', nameLabel: 'Currant' }, { type: 'Perennial', nameLabel: 'Funkia' }, { type: 'Tree', category: 'Tree', nameLabel: 'Apple' }, { type: 'Rose', nameLabel: 'Rose' }], places = lawn.slice(0, 24);
  const plants = places.map((q, i) => ({ id: 'V' + i, guess: q, ...kinds[i % 4] })); k._alwaysReg = { plants: [] }; k._allMat ||= []; k._plantTags = null; Object.defineProperty(k, '_regMat', { value() {} });
  k._buildPlants({ plants }, {}); assert.equal(k._plantMesh.size, 24); for (const [id, part] of k._plantMesh) stands('plant ' + id, corners(part), at);
  const first = k._plantMesh.get('V0'), [nx, nz] = lawn[40]; first.position.x = nx; first.position.z = nz; k._alwaysUpdate(); stands('a moved plant', corners(first), at);
  for (const v of plants.slice(0, 8)) for (const month of [5, 11]) {
    const s = Object.assign(new Methods(), { _scen: new THREE.Scene(), _data: data, _allMat: [], _alwaysReg: { plants: [v] }, _seasonDate: () => new Date(2026, month, 15), _turnOf: () => 0, _apply() {} }); s._staticsBuild();
    if (month === 5) stands('drawn plant ' + v.id, corners(s._statics), at);
  }
});
test('trees and thujas stand on the slope, and a moved tree too', CARD, async () => {
  const inPlan = [['birch', -6, 1], ['spruce', -4, 13], ['pine', 16, 11], ['maple', 17, 3], ['shrub', 3, 15], ['thuja', -7, 8], ['thuja', 15, 14]].map(([species, x, z]) => ({ species, x, z, h: species === 'shrub' ? 1.2 : 5 }));
  const { k, data, at } = await home({ tree: inPlan }), T = Object.create((await import(W + 'fn/trees.js')).default);
  Object.assign(T, { k, f: await import(W + 'fn/tree-shapes.js'), plants: await import(W + 'fn/garden-plants.js') }); k._level = { shadows: false }; T.build();
  const groups = T.grp.children.filter((g) => g.isGroup); assert.equal(groups.length, 7); for (const g of groups) stands(g.name || 'thuja', corners(g), at, 0.3);
  data.tree[0].plantItem = 'T1'; Object.defineProperty(k, '_alwaysMode', { value: () => [17, 11] }); k._alwaysUpdate(); assert.deepEqual([groups[0].position.x, groups[0].position.z], [17, 11]); stands('the moved tree', corners(groups[0]), at, 0.3);
});
test('a mower drives with all its wheels on the slope', CARD, async () => {
  const { k, data, lawn, at } = await home(), robots = Object.create((await import(W + 'fn/robots.js')).default), body = new THREE.Group(), sign = new THREE.Object3D(), box = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.4).translate(0, 0.145, 0), new THREE.MeshBasicMaterial()); body.add(box);   // its wheels 4.5 cm up in its group, as in body()
  for (const [x, z] of lawn.slice(0, 40)) for (const angle of [0, 1.1, 3]) {
    const o = { mower: true, body, sign, y: -0.45 - 0.04, v: { x, z, angle, exact: true } }; robots.k = k; robots.robot = new Map([['lawn_mower.a', o]]); robots.ak = null;
    const { newItemGoal } = await import(W + 'fn/robot-track.js'); o.v = newItemGoal(null, [x, z], angle, true, true, 0); robots.putAt(1e6); stands(`mower at ${x.toFixed(1)}, ${z.toFixed(1)}`, corners(body), at, 0.03);
    assert.equal(robots.putAt(1e6), false, 'a mower that stands still asks for no new picture');
  }
});
test('a chair from the catalogue stands on the slope', CARD, async () => {
  const { TYPES, types, templates, layerOn } = await import(W + 'fn/kit.js'); await types(async (f) => json('fn/' + f)); const item = (x, z, type) => ({ type, nameLabel: type, x, z, y: -0.45, aimDir: 0, m: TYPES[type].m.slice(), f: TYPES[type].f.slice() });
  const spots = (await home()).lawn.slice(0, 6), layer = Object.fromEntries(spots.map(([x, z], i) => ['fm_chair0' + i, item(x, z, 'chair')])); await templates(layer);
  const { k, at } = await home({}, undefined, (d) => layerOn(d, layer).d);
  for (const id of Object.keys(layer)) { const all = k._meshPerName[id].flatMap(corners); stands(id, all, at, 0.2); assert.equal(layer[id].y, -0.45); }
});
test('lamps stand on the slope, where they are first put and where they have been moved', LAMPS, async () => {
  const { k, data, lawn, at } = await home(), { groundFallback } = await import(W + 'fn/placement.js');
  for (const [x, z] of lawn.slice(0, 60)) { const y = groundFallback(k, x, z, -0.45), hung = groundFallback(k, x, z, 0.6); assert.equal(hung, null, 'a lamp on a wall does not fall down'); assert.ok(y !== null && Math.abs(y - at(x, z)) <= 0.02, `${x}, ${z}: ${y}`); }
  const spot = { ent: ['light.spots'], style: 'point', individual: false, p: [[...lawn[0].slice(0, 1), at(...lawn[0]) + 0.05, lawn[0][1]]] };
  const pts = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(spot.p.flat(), 3)), new THREE.PointsMaterial()), c0 = new THREE.Vector3(...spot.p[0]);
  k._lampM = new Map([['light.spots', { meshes: [pts], c0, outdoor: { ...spot, pts }, simple: true, mark: null }]]); Object.defineProperties(k, { _glowMoved: { value() {} }, _lampGroundPlace: { value() {} } });
  for (const [x, z] of lawn.slice(1, 30)) { k._lampAssign('light.spots', x, z); assert.ok(Math.abs(c0.y + pts.position.y - 0.05 - at(x, z)) <= 0.02, 'the moved spotlight'); }
});
test('the ground far away does not cover the hollows of the plot', CARD, async () => {
  const { k, data, lawn, at } = await home(), { showStreets } = await import(W + 'fn/streets.js'), { Scen } = await import(W + 'fn/scene.js'); k._level = { shadows: false };
  showStreets(k, 'bus', [{ width: 5, p: [[-60, 40], [60, 40]] }]); const s = new Scen(k); s.build(data); const plane = k._scen.getObjectByName('omgivning_mark'), far = s.far; far.raycast = THREE.Mesh.prototype.raycast;
  assert.ok(lawn.some(([x, z]) => at(x, z) < -0.7), 'there is a hollow'); for (const [x, z] of lawn) { assert.equal(topOf([plane], x, z), null); assert.equal(topOf([far], x, z), null); }
  assert.ok(Math.abs(topOf([plane], 70, 70) + 0.61) < 1e-5 && Math.abs(topOf([far], 70, 70) + 0.53) < 1e-5);
});
test('walking follows the ground', CARD, async () => {
  const { data, lawn, at } = await home(), { buildNetwork } = await import(W + 'fn/walk.js'), T = data.mark.plot, N = buildNetwork(data, [T[0], T[1], T[2], T[3]]);
  for (const [x, z] of lawn.slice(0, 80)) { const i = N.iz(z) * N.W + N.ix(x); if (!N.interlock[i]) assert.ok(Math.abs(N.floor[i] - at(x, z)) < 0.05, `${x}, ${z}`); }
});
test('the home without heights: the ground is one level and carries no heights', CARD, async () => {
  const { data, lawn, at } = await home({}, []); assert.equal('heights' in data.mark, false); assert.equal('outline' in data.mark, false); for (const [x, z] of lawn.slice(0, 40)) assert.ok(Math.abs(at(x, z) + 0.45) < 1e-6);
});

/* The grass is called ground_plot, the rest of the ground mark_...: what is put down on the grass stands on it, and the lawn itself is no thing. */
const GRASS = { skip: /\(golv_\|mark\)/.test(text('fn/placement.js')) && 'fn/placement.js does not know the grass by its name yet' };
async function furnishing(heights = []) {
  const { k, data, lawn } = await home({}, heights), kit = await import(W + 'fn/kit.js'), items = (await import(W + 'fn/furnish-module.js')).default, said = [], nothing = () => {};
  await kit.types(async (f) => json('fn/' + f)); k._scen.updateMatrixWorld(true);
  Object.defineProperties(k, Object.fromEntries(Object.entries({ _collisionText: () => '', _collisionStart: nothing, _isLast: () => false, _heldStorey: () => null, _displayMode: 1 }).map(([n, value]) => [n, { value, configurable: true, writable: true }])));
  const m = Object.assign(Object.create(items), { k, held: new WeakMap(), turnedOn: true, layer: () => ({}), draw: nothing, notify: (s) => said.push(s), showRatio: nothing, clearRatio: nothing, busy: () => false, modified: () => false, furnish: { begin: nothing, hits: () => false } });
  const free = ([x, z], r = 1) => ![...k._objBox()].some(([n, b]) => !/^(ground_plot|sno)/.test(n) && b.min.x < x + r && b.max.x > x - r && b.min.z < z + r && b.max.z > z - r);
  return { k, data, m, said, kit, spots: lawn.filter((q) => free(q)).slice(0, 10) };
}
test('what is put down on the grass stands on the grass and not 45 cm up', GRASS, async () => {
  const { m, spots, kit } = await furnishing(); assert.equal(spots.length, 10);
  for (const type of ['chair', 'sunLounger', 'kettleGrill', 'snakePlant', 'poinsettia']) {   // two of them stand on what is under them, a table or the grass
    assert.ok(kit.TYPES[type], type); m.fresh({ type, f: null });
    for (const [x, z] of spots) { Object.assign(m.draft, { x, z }); m.land(true); assert.equal(m.draft.y, -0.45, `${type} at ${x.toFixed(1)}, ${z.toFixed(1)}`); assert.equal(m.draft.turnedOn, null); assert.equal(m.underlay(m.draft), 'the ground'); }
  }
  const at = m.k._data.room[0].box; Object.assign(m.draft, { x: (at[0] + at[2]) / 2, z: (at[1] + at[3]) / 2 }); m.land(true); assert.ok(m.draft.y >= 0, 'indoors the floor, as before');
});
test('something for the garden that is added from a room gets a free place on the grass', GRASS, async () => {
  const { k, data, m } = await furnishing(), b = data.room[0].box;
  m.startPlace = () => ({ x: (b[0] + b[2]) / 2, z: (b[1] + b[3]) / 2 }); m.fresh({ type: 'trampoline', f: null });
  assert.ok(!k._roomAt(m.draft.x, m.draft.z), 'still in the room'); assert.equal(m.draft.y, -0.45); assert.equal(m.draft.mark, true);
});
test('a sensor on the grass is on the grass, and a saved one has not lost its surface', GRASS, async () => {
  const { k, spots: [[x, z]] } = await furnishing(), { floorY, putAt } = await import(W + 'fn/sensor-places.js'), { placeText, surfaceUnder } = await import(W + 'fn/placement.js');
  assert.ok(Math.abs(floorY(k, x, z) + 0.45) < 1e-6); assert.equal(surfaceUnder(k, x, z, { floor: true }).turnedOn, 'ground_plot');
  const p = putAt(k, 'temp', { modeKey: 'auto', turnedOn: 'ground_plot', x, z }, x, z, false); assert.ok(!p.missing); assert.ok(Math.abs(p.y + 0.35) < 1e-6); assert.match(placeText(p, (n) => n), /ground/);
});
test('the lawn is no piece of furniture: it cannot be picked up, hidden or found as a thing', GRASS, async () => {
  const { k, data, m, said, kit, spots: [[x, z]] } = await furnishing(); assert.equal(k._isItems('ground_plot'), false); assert.equal(kit.canBeMoved(data, 'ground_plot'), false); assert.equal(kit.canBeHidden(data, 'ground_plot'), false);
  assert.equal(k._itemsAtPoint(new THREE.Vector3(x, -0.45, z)), null); m.chooseBase(k._itemsAtPoint(new THREE.Vector3(x, -0.45, z))); assert.equal(m.draft, undefined); assert.match(said.join(), /cannot be changed here/);
});

/* Furnishing on a slope: what is put down, opened again and moved in a group is where the ground is, also when it was saved on flat ground. */
test('new and moved furniture stands on the slope, alone and in a group', LAMPS, async () => {
  const { k, m, spots, kit } = await furnishing([{ x: -5, z: -5, h: 1.2 }, { x: 18, z: 14, h: -0.8 }, { x: -6, z: 12, h: 0.3 }]), rise = (x, z) => G.groundAt(k._data, x, z); assert.ok(spots.some((q) => Math.abs(rise(...q) + 0.45) > 0.2));
  m.fresh({ type: 'chair', f: null }); for (const [x, z] of spots) { Object.assign(m.draft, { x, z }); m.land(true); assert.ok(Math.abs(m.draft.y - rise(x, z)) < 0.012, `${m.draft.y} at ${x}, ${z}`); assert.equal(m.draft.mark, true); }
  const T = kit.TYPES.chair, item = ([x, z]) => ({ type: 'chair', nameLabel: 'Chair', x, z, y: -0.45, aimDir: 0, m: T.m.slice(), f: T.f.slice() }), saved = { fm_chair01: item(spots[0]), fm_chair02: item(spots[1]) }; m.layer = () => saved;
  m.openUp('fm_chair01'); assert.ok(Math.abs(m.draft.y - G.settle(k._data, saved.fm_chair01).y) < 1e-9); assert.ok(Math.abs(m.draft.y - rise(...spots[0])) < 0.05);
  await kit.templates(saved); m.including = []; m.withAdd('fm_chair02'); const q = m.including[0]; assert.ok(Math.abs(q.over) < 0.05, `the other chair is ${q.over} above the grass`);
  Object.assign(m.draft, { x: m.draft.x + spots[2][0] - spots[1][0], z: m.draft.z + spots[2][1] - spots[1][1] }); const p = m.withMode(q); assert.ok(Math.abs(p.y - rise(p.x, p.z)) < 0.05, `${p.y}, the ground is at ${rise(p.x, p.z)}`); assert.equal(saved.fm_chair02.y, -0.45);
});

/* The sheet of light outside: never under the ground, a deck or the boards at its edge, and not floating over a hollow. */
test('the light outside lies on the slope and on a deck, also a deck in a hollow', LAMPS, async () => {
  const { LightMap, deckMap, deckNear } = await import(W + 'fn/light-map.js'), { k, data, lawn } = await home(), rise = (x, z) => G.groundRise(data, x, z), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const round = (x, z) => [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => rise(x + a, z + b))), even = lawn.filter((q) => { const h = round(...q); return Math.max(...h) - Math.min(...h) < 0.3; });   // a deck more than 60 cm over the grass leaves its light on the grass
  const byHeight = even.sort((a, b) => rise(...a) - rise(...b)), hollow = byHeight[8], top = byHeight.findLast((q) => far(q, hollow) > 8); assert.ok(rise(...hollow) < -0.3 && rise(...top) > 0.3);
  const decks = [hollow, top].map(([x, z], i) => { const y = Math.max(...round(x, z)) + 0.2; return { x, z, y, n: 'deck_' + i }; });
  for (const { x, z, y, n } of decks) {
    const g = new THREE.BoxGeometry(2, 0.1, 2).translate(x, data.mark.level + y - 0.05, z), o = new THREE.Mesh(g, new THREE.MeshBasicMaterial()); o.name = n; k._scen.add(o);
    data.object.push({ n, d: [{ m: 'wood', p: Array.from(g.attributes.position.array, (v) => v * 100), i: Array.from(g.index.array) }] });
  }
  assert.ok(decks[0].y < 0, 'the deck in the hollow is under the level');
  const map = new LightMap(k), all = [hollow, top].map(([x, z]) => ({ outdoor: true, f: 2, c: [1, 0.7, 0.4], p: [[x + 1.5, data.mark.level + rise(x + 1.5, z) + 0.6, z]] })); k._scen.updateMatrixWorld(true); map._send(all, data.room.map((r) => r.box), 0);
  const m = map.mesh.outdoor, P = m.geometry.attributes.position, v = new THREE.Vector3(), cell = m.scale.x / m.geometry.parameters.widthSegments, seen = [0, 0]; let grass = 0; m.updateMatrixWorld(true);
  for (let i = 0; i < P.count; i++) {
    m.localToWorld(v.fromBufferAttribute(P, i)); const y = v.y - data.mark.level, r = rise(v.x, v.z), near = decks.findIndex((d) => Math.abs(v.x - d.x) <= 1 + cell / 2 && Math.abs(v.z - d.z) <= 1 + cell / 2);
    assert.ok(y > r + 0.04, `the light is ${y - r} from the ground at ${v.x}, ${v.z}`);
    if (near >= 0) assert.ok(y < r + 0.12, `the sheet is bent up to ${decks[near].n}`);
    else if (lawn.some((q) => far(q, [v.x, v.z]) < 0.4) && decks.every((d) => far([d.x, d.z], [v.x, v.z]) > 4)) { grass++; assert.ok(y < r + 0.08, `the light floats ${y - r} over the grass at ${v.x}, ${v.z}`); }
  }
  const T = m.userData.top.geometry.attributes.position; m.userData.top.updateMatrixWorld(true);   // the light on a deck lies on its own boards
  for (let i = 0; i < T.count; i++) { m.userData.top.localToWorld(v.fromBufferAttribute(T, i)); decks.forEach((d, q) => { if (Math.abs(v.x - d.x) < 1.01 && Math.abs(v.z - d.z) < 1.01 && Math.abs(v.y - data.mark.level - d.y - 0.008) < 1e-3) seen[q]++; }); }
  assert.ok(seen[0] > 3 && seen[1] > 3 && grass > 50, `${seen} ${grass}`);
  const K = map._maps.outdoor; assert.equal(deckNear({ ...K, top: null }, 0, 0, 1, 0.6, data), -Infinity); assert.ok(deckMap(data, K, K.y).some((t) => t < 0));
});

test('sloping ground is one soft surface: corners in the same place lean alike, and walls keep their own', async () => {
  const { softSlope } = await import(W + 'fn/ground-height.js'), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 0, 1, 1, 0.3, 1, 0, 0, 0, 1, 0, 0, 1, -1, 0], 3)); g.computeVertexNormals();
  const n = g.attributes.normal, at = (i) => [n.getX(i), n.getY(i), n.getZ(i)], wall = at(6); assert.notDeepEqual(at(1), at(4)); softSlope(g);
  assert.deepEqual(at(1), at(4)); assert.deepEqual(at(2), at(3)); assert.ok(Math.abs(Math.hypot(...at(1)) - 1) < 1e-6); assert.deepEqual(at(6), wall);
});
