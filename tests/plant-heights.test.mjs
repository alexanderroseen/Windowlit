import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

globalThis.self ??= globalThis;
const www = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), load = (path) => import(new URL(path, www)), text = (path) => readFile(new URL(path, www), 'utf8');
const { heightsKey, lee, placedKind, placedSolid, plantHeights, plantSize, windMap } = await load('fn/plant-heights.js');
const { OUTDOOR_TYPES, outdoorPlant } = await load('fn/plant-templates.js'), { buildHouseEverything } = await load('fn/planbuild.js'), { plantModelRef } = await load('plant3d.js');
const { thujaGeo } = await load('fn/plant-templates.js'), THREE = await load('three.module.min.js');
const { types } = JSON.parse(await text('fn/catalog.json')), { plot, mark, height, ...villa } = JSON.parse(await text('demo_homes/villa-1-storey.json')), demo = JSON.parse(await text('plants/plants.json'));
const BOX = { x0: -30, x1: 48, z0: -36, z1: 30 }, near = (have, want, off, what) => assert.ok(Math.abs(have - want) <= off, `${what}: ${have} should be ${want}`);

test('a home without plants, or without data at all, has no heights', () => {
  for (const data of [undefined, null, {}, { object: [], tree: [] }, { surroundings: { neighbours: [{ id: 1 }] } }]) assert.deepEqual(plantHeights(data), []);
  assert.deepEqual(plantHeights({}, { plants: null, positions: null, items: null }), []);
});

test('hedges, trees and thujas of a drawn plan have the height and width they are drawn with', async () => {
  const plan = { ...villa, lines: [{ id: 'h1', sort: 'hedge', p: [[-4, -4], [4, -4], [8, 0]], h: 1.4 }, { id: 'f1', sort: 'fence', p: [[-4, 14], [4, 14]], h: 1.1 }],
    tree: [{ species: 'spruce', x: -4, z: 6, h: 9 }, { species: 'thuja', x: -4, z: 9, h: 2 }, { species: 'birch', x: -4, z: 12, h: 7, r: 2 }] };
  const d = await buildHouseEverything(plan, {}), all = plantHeights(d, { month: 1 }), hedges = all.filter((s) => s.kind === 'hedge'), trees = all.filter((s) => s.kind === 'tree');
  assert.equal(hedges.length, 2, 'one part for each side of the corner, and the fence is not a plant'); assert.equal(trees.length, 3);
  for (const s of hedges) { near(s.h, 1.4, 0.02, 'hedge height'); assert.equal(s.stop, 1); near(s.y, d.mark.level, 0.02, 'stands on the ground'); }
  const [a, b] = hedges.map((s) => s.p.map((q, i) => Math.hypot(q[0] - s.p[(i + 1) % s.p.length][0], q[1] - s.p[(i + 1) % s.p.length][1])).sort((x, y) => x - y));
  near(a[0], 0.6, 0.02, 'thickness'); near(a.at(-1), 8, 0.02, 'length'); near(b[0], 0.6, 0.02, 'thickness at an angle'); near(b.at(-1), Math.hypot(4, 4), 0.02, 'length at an angle');
  const [spruce, birch] = ['tree_1', 'tree_3'].map((id) => trees.find((s) => s.id === id)), thuja = trees.find((s) => /^tuja/.test(s.id));
  assert.equal(spruce.h, 9); near(spruce.r, 2.16, 0.01, 'spruce'); assert.equal(spruce.stop, 1); assert.equal(birch.h, 7); assert.equal(birch.r, 2); assert.equal(birch.stop, 0.3);
  const drawn = thujaGeo(Math.min(0.72, thuja.h * 0.3), thuja.h).lov.boundingBox; near(drawn.max.y, thuja.h, 0.05, 'thuja'); near((drawn.max.x - drawn.min.x) / 2, thuja.r, 0.02, 'thuja width');
});

test('the plant list gives the size the plant is drawn with, and the owner\'s own measure comes first', () => {
  const list = [...demo.plants, { id: 'T1', type: 'Thuja', heightCm: '210', widthCm: '70' }, { id: 'S1', type: 'Lilac' }, { id: 'P1', type: 'Pine', planted: '2015' }];
  for (const v of list) {
    const { h, w } = plantSize(v, 2026), g = plantModelRef(THREE, v, { isIt: 2026, month: 7 }), b = new THREE.Box3(); g.updateMatrixWorld(true);
    for (const o of g.children) if (o.material.opacity) b.expandByObject(o);
    near(h, b.max.y, Math.max(0.12, h * 0.16), `${v.type} height`); near(w, Math.max(b.max.x - b.min.x, b.max.z - b.min.z), Math.max(0.2, w * 0.35), `${v.type} width`);
  }
  assert.equal(plantSize(list.at(-3), 2026).h, 2.1); assert.equal(plantSize(list.at(-3), 2026).w, 0.7);
});

test('moved, removed and withered plants, and trees that belong to a plant', () => {
  const plants = [{ id: 'A', type: 'Blueberry', guess: [1, 1] }, { id: 'B', type: 'Currant', guess: [2, 2] }, { id: 'C', type: 'Peony', guess: [3, 3] }, { id: 'D', type: 'Rowan', guess: [4, 4] }, { id: 'E', type: 'Lilac' }];
  const data = { mark: { level: -0.45 }, tree: [{ n: 0, type: 'lov', species: 'rowan', height: 6, x: 4, z: 4, plantItem: 'D' }], always: { E: { type: 'shrub', height: 1.9, x0: 9, z0: 9 } } }, ids = (o) => plantHeights(data, { plants, ...o }).map((s) => s.id).sort();
  assert.deepEqual(ids({ month: 7 }), ['A', 'B', 'C', 'E', 'tree_0'], 'the rowan is counted once'); assert.deepEqual(ids({ month: 1 }), ['A', 'B', 'E', 'tree_0'], 'a peony withers');
  const moved = plantHeights(data, { plants, month: 1, positions: { A: [7, 8], B: null }, at: (id, x, z) => (id === 'D' ? [5, 6] : [x, z]) });
  assert.deepEqual(moved.map((s) => [s.id, s.x, s.z]), [['tree_0', 5, 6], ['E', 9, 9], ['A', 7, 8]]); assert.ok(moved.every((s) => s.y === -0.45));
  assert.notEqual(heightsKey(moved), heightsKey(plantHeights(data, { plants, month: 1 }))); assert.equal(heightsKey(moved), heightsKey(moved.map((s) => ({ ...s }))));
});

test('every outdoor plant of the catalogue is known, and those that count as gone in winter really are', () => {
  for (const type of OUTDOOR_TYPES) {
    const kind = placedKind(type), m = types[type].m; assert.ok(kind, type);
    const top = Math.max(...outdoorPlant(type, ...m.map((v) => v / 100), { month: 1 }).flatMap((part) => part.p.filter((_, k) => k % 3 === 1))) * 100;
    assert.ok(kind === 'low' ? top < 40 : top > m[2] * 0.5, `${type} is ${Math.round(top)} of ${m[2]} cm in winter`);
    const found = plantHeights({}, { items: { fm_a: { type, m, x: 1, y: 0, z: 2 } }, month: 1 }); assert.equal(found.length, kind === 'low' ? 0 : 1, type);
  }
  for (const type of ['sofa', 'fence', 'constructor', undefined]) assert.equal(placedKind(type), null);
  const [turned] = plantHeights({}, { items: { fm_h: { type: 'beechHedge', m: [400, 60, 180], x: 0, y: 0, z: 0, aimDir: 90 } } });
  near(Math.max(...turned.p.map((q) => Math.abs(q[1]))), 2, 0.01, 'turned a quarter'); near(Math.max(...turned.p.map((q) => Math.abs(q[0]))), 0.3, 0.01, 'turned a quarter'); assert.equal(turned.h, 1.8);
});

test('the neighbours\' hedges are as high and thick as they are drawn, and the forest counts too', async () => {
  const [, h, b] = /const HEDGE = \{ h: ([\d.]+), b: ([\d.]+) \}/.exec(await text('fn/surroundings.js')).map(Number);
  const list = plantHeights({ surroundings: { neighbours: [{ id: 'a', hedge: [[0, 0], [6, 0], [6, 4]] }, { id: 'b', hedge: [[[0, 9], [3, 9]], [[5, 9], [7, 9]]] }], tree: [['spruce', 20, 20, 14, 3], ['pine', 24, 20, 16, 3]] } }, { month: 1 });
  assert.equal(list.filter((s) => s.kind === 'hedge').length, 4); for (const s of list.filter((x) => x.kind === 'hedge')) { assert.equal(s.h, h); near(Math.hypot(s.p[0][0] - s.p[1][0], s.p[0][1] - s.p[1][1]), b, 0.001, 'thickness'); }
  assert.deepEqual(list.filter((s) => s.kind === 'tree').map((s) => [s.h, s.stop]), [[14, 1], [16, 0.3]]);
});

test('sheds, greenhouses and other high things with walls give lee, a flagpole does not', () => {
  const item = (type, more) => ({ type, m: types[type].m, x: 0, y: 0, z: 0, aimDir: 0, ...more }), of = (type, more) => plantHeights({}, { items: { fm_a: item(type, more) }, month: 1 }), all = Object.keys(types).filter(placedSolid);
  assert.equal(all.length, 15); for (const type of all) { const [s, ...more] = of(type); assert.equal(more.length, 0); assert.equal(s.kind, 'thing'); assert.equal(s.stop, 1, type); assert.equal(s.h, types[type].m[2] / 100); assert.equal(s.p.length, 4); assert.ok(type === 'dogKennel' ? s.h > 1 : s.h > 1.5, type); assert.equal(placedKind(type), null, `${type} is not a plant`); }
  for (const type of ['flagpole', 'rotaryDryer', 'gardenSlide', 'boatOnTrailer', 'snowBlower', 'quadBike', 'tripodKettleGrill', 'swing', 'carport', 'patioRoof', 'fence', 'sofa', 'gardenGate', 'doubleGate', 'birdTable', 'nestBox', 'chickenCoop', 'rabbitHutch', 'beehive', 'insectHotel', 'climbingFrame', 'footballGoal', 'homeWindTurbine']) assert.deepEqual(of(type), [], type);
  assert.deepEqual(of('motorhome', { ent: 'device_tracker.x' }), [], 'it may be away'); const behind = (list) => lee(windMap(list, BOX), 0, 2.4, 0, -1);
  assert.ok(behind(of('greenhouse')) > 0.5); for (const type of ['growTunnel', 'partyTent']) { assert.ok(behind(of(type)) > 0.5, type); assert.equal(lee(windMap(of(type), BOX), 0, 0, 0, -1), 0, 'no drift inside ' + type); } assert.equal(behind(of('flagpole')), 0); assert.equal(lee(windMap(of('greenhouse'), BOX), 0, 0, 0, -1), 0, 'no drift inside');
  const [turned] = of('greenhouse', { aimDir: 90 }); near(Math.max(...turned.p.map((q) => Math.abs(q[0]))), 1.6, 0.01, 'turned a quarter');
});

test('snow settles behind a hedge and not in front of it, and less behind what lets the wind through', () => {
  const hedge = { x: 0, z: 0, r: 5.1, p: [[-5, -0.3], [5, -0.3], [5, 0.3], [-5, 0.3]], h: 1.8, stop: 1 }, map = windMap([hedge], BOX), north = (x, z, m = map) => lee(m, x, z, 0, -1);   // wind from the north, so the lee is to the south
  assert.ok(north(0, 1) > 0.5); assert.ok(north(0, 1) > north(0, 3)); assert.equal(north(0, 5.5), 0, 'two and a half heights away it is gone'); assert.equal(north(0, -1), 0, 'the windward side'); assert.equal(north(0, 0), 0, 'not inside the hedge'); assert.equal(north(7, 1), 0, 'not beside it');
  const tree = (stop, h = 6) => windMap([{ x: 0, z: 0, r: 1.5, h, stop }], BOX); assert.ok(north(0, 2, tree(1)) > north(0, 2, tree(0.3)) && north(0, 2, tree(0.3)) > 0);
  assert.equal(Math.max(...windMap([{ x: 0, z: 0, r: 0.3, h: 0.3, stop: 1 }], BOX).h), 0, 'a low plant is covered by the snow'); assert.equal(north(200, 200), 0);
  assert.ok(windMap([{ x: 0.1, z: 0.1, r: 0.1, h: 2, stop: 1 }], BOX).h.some((v) => v > 0), 'a narrow plant is not lost between the squares');
});
