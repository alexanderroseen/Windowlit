/* Walk around in a house with a cellar: up and down the stair, out from the ground floor, and out from the cellar where the house stands in a slope. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { THREE, drawn } from './lamp-home.mjs';

const W = '../custom_components/windowlit/www/windowlit/', V = await import(W + 'fn/walk.js'), { planForm } = await import(W + 'fn/planbuild-format.js'), { StoreyClip } = await import(W + 'fn/floors.js');
const wall = (id, a, b, floor) => ({ id, a, b, t: 0.3, floor }), RING = [[0, 0], [8, 0], [8, 6], [0, 6]], ring = (f) => RING.map((p, i) => wall(`w${f}${i}`, p, RING[(i + 1) % 4], f));
const stair = { fm_stair1: { type: "stairs", nameLabel: "Stairs", x: 7.6, z: -0.6, y: 0, aimDir: 0, m: [90, 300, 265], f: ['#e2dbce', '#665443'] } };
const house = ({ slope = true, floors = 2, items = stair } = {}) => { const g = 1, base = -2.65; items = items && { fm_stair1: { ...items.fm_stair1, y: base } }; return { v: 2, use: true, bodies: [{ id: 'k1', floors, ceiling: 2.4, base, roof: { shape: 'gable' } }],
  walls: Array.from({ length: floors }, (_, f) => ring(f)).flat(), rooms: Array.from({ length: floors }, (_, f) => ({ id: `r${f}`, name: `Room ${f}`, floor: f, p: RING })), plot: { p: [[-6, -12], [14, -12], [14, 18], [-6, 18]] },
  openings: [{ id: 'o1', wall: 'w02', type: 'door', pos: 4, width: 0.9 }, { id: 'o2', wall: `w${g}0`, type: 'door', pos: 4, width: 0.9 }], height: slope ? [{ h: base, p: [[-3, 6], [11, 6], [11, 16], [-3, 16]] }] : [], items }; };
async function world(o) {
  const x = house(o), d = await drawn({ ...planForm(x), items: x.items }), N = V.buildNetwork(d, V.limits(d)), b = d.room[0].box, dx = b[0], dz = b[1];
  const cell = (u, v, s, r = 0.4) => V.nearestFree(N, u + dx, v + dz, [u + dx - r, v + dz - r, u + dx + r, v + dz + r], s); return { d, N, dx, dz, cell, goes: (a, c) => a >= 0 && c >= 0 && !!V.reachable(N, a)[c] };
}
const DOWN = [6, 3], FRONT = [4, -2], LOW = [4, 8.5];   // in the middle of a room, in front of the house on the high ground, behind it on the low

test('the stair of the cellar leads up to the ground floor and back, one step at a time', async () => {
  const w = await world({ slope: false }), a = w.cell(...DOWN, 0), b = w.cell(...DOWN, 1); assert.equal(w.N.ground0, 1); assert.ok(w.goes(a, b) && w.goes(b, a));
  for (const l of [V.road(w.N, a, b), V.road(w.N, b, a)]) for (let i = 1; i < l.length; i++) assert.ok(Math.abs(w.N.floor[l[i]] - w.N.floor[l[i - 1]]) <= 0.5, 'no jump');
  assert.ok(Math.abs(w.N.floor[a] + 2.65) < 0.1 && Math.abs(w.N.floor[b]) < 0.1);
});
test('the ground floor leads out to the garden; a cellar under the ground does not, and without a stair nobody comes down there', async () => {
  const w = await world({ slope: false }), up = w.cell(...DOWN, 1), front = w.cell(...FRONT, 1); assert.ok(w.goes(up, front), 'out through the front door'); assert.equal(w.N.out.includes(1), false);
  const s = await world({ slope: false, items: null }); assert.equal(s.goes(s.cell(...DOWN, 1), s.cell(...DOWN, 0)), false); assert.ok(s.goes(s.cell(...DOWN, 1), s.cell(...FRONT, 1)));
});
test('beside the steps there is no floor in the opening', async () => {
  const w = await world({ slope: false }), A = V.reachable(w.N, w.cell(...DOWN, 1)), P = w.N.P; for (let j = 5; j < 55; j++) for (let i = 5; i < 75; i++) { const k = w.N.iz(w.dz + j / 10) * w.N.W + w.N.ix(w.dx + i / 10); if (A[P + k]) assert.ok(w.N.floor[P + k] > -0.1 || w.N.up[k], `${i} ${j}: ${w.N.floor[P + k]}`); }
});
test('in a slope the door of the cellar leads out to the low side, also under a house on two floors', async () => {
  for (const floors of [2, 3]) {
    const w = await world({ floors, items: null }), g = 1, a = w.cell(...DOWN, 0), low = w.cell(...LOW, g), l = V.road(w.N, a, low); assert.ok(l, `${floors} floors`); assert.ok(l.length < 75, `straight out: ${l.length}`);
    for (let i = 1; i < l.length; i++) assert.ok(Math.abs(w.N.floor[l[i]] - w.N.floor[l[i - 1]]) <= 0.5); assert.equal(Math.floor(l.at(-1) / w.N.P), g, 'the garden is one layer'); assert.ok(w.goes(low, a), 'and in again');
    assert.equal(w.goes(a, w.cell(1, 5.8, 0, 0.1)), false, 'not into the wall');
  }
});
test('with the keys out of the cellar, and to a place in the garden', async () => {
  const w = await world({ items: null }), k = { _data: w.d, _room: w.d.room, _withoutMotion: () => false, _drawNow() {}, _hass: null }, G = Object.assign(Object.create(V.default), { k, network: w.N, yaw: 0, eyes: 'adult', turnedOn: true, s: 0, y: 0, camera() {}, roomCheck() {}, said() {}, p: { x: 4 + w.dx, z: 3 + w.dz } });
  for (let i = 0; i < 120; i++) G.step(0, 0.05); assert.ok(G.p.z - w.dz > 8.5, String(G.p.z - w.dz)); assert.ok(G.floorAt(G.p.x, G.p.z) < -2.4);
  for (let i = 0; i < 120; i++) G.step(0, -0.05); assert.ok(G.p.z - w.dz < 3.5); assert.equal(G.s, 0);
  G.gaTo(4 + w.dx, 9 + w.dz, null, null, G.layerAt(null)); let t = 1000; for (let i = 0; i < 2000 && G.roadL; i++) G.instant(t += 40); assert.equal(G.s, 1); assert.ok(G.p.z - w.dz > 8);
});
test('indoors only the ground is cut, down to the floor of the cellar, and outdoors it is whole again', async () => {
  const w = await world({ items: null }), scene = new THREE.Scene(), mesh = (name) => { const m = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()); m.name = name; scene.add(m); return m.material; };
  const ground = [mesh('ground_plot'), mesh('mark_grass_a')], house = [mesh('vagg_1'), mesh('golv_r1'), mesh('dack_a')], far = mesh('');
  const k = { _data: w.d, _room: w.d.room, _scen: scene, _renderer: {}, _displayMode: 0, _scen5: { parts: [scene.children.at(-1)] }, _drawNow() {} }, c = new StoreyClip(k), info = { n: 2, h: 2.65, base: -2.65, ground: 1, level: -0.45 }; k._storeys = { info: () => info, clip: c };
  c.dig('in'); for (const m of [...ground, far]) { assert.equal(m.clippingPlanes.length, 5); assert.ok(m.clipIntersection); } for (const m of house) assert.equal(m.clippingPlanes, null); assert.ok(scene.getObjectByName('cellar_soil'));
  const cut = (x, y, z) => ground[0].clippingPlanes.every((p) => p.distanceToPoint(new THREE.Vector3(x, y, z)) < 0); assert.ok(cut(w.dx + 4, -0.45, w.dz + 3)); assert.equal(cut(w.dx + 4, -0.45, w.dz - 2), false, 'the lawn in front'); assert.equal(cut(w.dx + 4, -2.66, w.dz + 3), false, 'under the floor');
  c.update(info, -1); assert.equal(ground[0].clippingPlanes.length, 5, 'a new state in Home Assistant does not fill it'); c.dig('out'); assert.equal(scene.getObjectByName('cellar_soil'), undefined, 'no soil in the open'); assert.equal(cut(w.dx + 4, -0.45, w.dz - 0.2), false, 'the lawn reaches the wall'); assert.ok(cut(w.dx + 4, -0.45, w.dz + 3)); c.dig(false); for (const m of [...ground, far]) assert.equal(m.clippingPlanes, null); assert.equal(scene.getObjectByName('cellar_soil'), undefined);
});
