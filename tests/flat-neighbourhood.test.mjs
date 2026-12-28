/* The neighbourhood round a flat: the street lies as far down as the flat is up, the rest of the building ends at the floor of the flat, and no neighbour stands higher than its ceiling. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.self ??= globalThis; globalThis.window ??= globalThis;
const nothing = () => new Proxy(function () {}, { get: (_, n) => n === 'width' || n === 'height' ? 1 : nothing(), set: () => true, apply: () => nothing() });
globalThis.document ??= { createElement: nothing };
const root = '../custom_components/windowlit/www/windowlit/';
const { THREE } = await import(root + 'overview.js');
const { readPlan, buildHouseEverything } = await import(root + 'fn/planbuild.js');
const { streetLevel } = await import(root + 'fn/street-level.js');
const { inStudio, under } = await import(root + 'fn/studio.js');
const { showStreets, hideStreets } = await import(root + 'fn/streets.js');
const street = (await import(root + 'fn/surroundings.js')).default;
const { windowsOf, blockWindows } = await import(root + 'fn/block-windows.js');
const home = async (name, neighbourhood) => buildHouseEverything(await readPlan(JSON.parse(readFileSync(new URL(root + 'demo_homes/' + name + '.json', import.meta.url), 'utf8'))), { lat: 59, lon: 18, neighbourhood });
const M = 111320, ML = M * Math.cos(59 * Math.PI / 180), box = (a, b, c, e) => [[a, b], [c, b], [c, e], [a, e], [a, b]].map(([x, z]) => [59 - z / M, 18 + x / ML]);
const osm = { v: 1, fetched: '2026-12-28', woods: [], own: { id: 1, p: box(-20, -9, 20, 9), type: 'apartments', levels: 9 },
  buildings: [{ id: 2, p: box(-20, -40, 20, -28), type: 'apartments', levels: 9 }, { id: 3, p: box(-6, 30, 6, 38), type: 'house' }],
  roads: [{ name: 'A', type: 'residential', p: [[59 - 18 / M, 17.999], [59 - 18 / M, 18.001]] }] };
const card = (d) => ({ _data: d, _scen: new THREE.Scene(), _level: {}, _drawNow() {} });
const top = (o) => new THREE.Box3().setFromObject(o);

test('the street is as far down as the flat is up, and a house keeps its own ground', async () => {
  const flat = await home('flat-2-rooms'), villa = await home('villa-1-storey');
  assert.equal(flat.building.tr, 3); assert.ok(streetLevel(flat) < -8 && streetLevel(flat) > -10, String(streetLevel(flat)));
  assert.equal(villa.surroundings.level, undefined); assert.equal(streetLevel(villa), villa.mark.level);
});
test('the building of the flat ends under its floor, also when the map has more storeys', async () => {
  const d = await home('flat-2-rooms', osm), k = card(d); showStreets(k, 'surroundings', d.surroundings.roads);
  const b = top(k._scen.getObjectByName('own_building'));
  assert.ok(b.max.y < under(d) && b.max.y > under(d) - 0.1); assert.ok(Math.abs(b.min.y - streetLevel(d)) < 0.01);
  assert.ok(b.max.x - b.min.x > 39 && b.max.z - b.min.z > 17, 'the outline of the map');
  hideStreets(k, 'surroundings'); assert.equal(k._scen.children.length, 0);
});
test('without a building on the map the flat still stands on something', async () => {
  const d = await home('flat-2-rooms', { ...osm, own: undefined }), k = card(d); showStreets(k, 'bus', d.surroundings.roads);
  assert.ok(k._scen.getObjectByName('own_building'));
});
test('a block of flats has its height, but never over the ceiling of the flat; a house is a house', async () => {
  const d = await home('flat-2-rooms', osm), k = card(d), s = Object.assign(Object.create(street), { k }); s.build(d.surroundings);
  const [block, house] = d.surroundings.neighbours; assert.ok(block.ring && block.high > 9 && !house.ring);
  assert.ok(top(s.grp).max.y <= d.ceilHeight + 0.01, String(top(s.grp).max.y)); assert.ok(top(s.grp).max.y > 0);
});
test('round a villa a block has the height of the map, but never stands before the house, and a house is a house', async () => {
  const far = { id: 4, p: box(-20, -120, 20, -108), type: 'apartments', levels: 9 }, tall = { id: 5, p: box(40, 60, 50, 70), type: 'house', levels: 3 };
  const d = await home('villa-1-storey', { ...osm, buildings: [...osm.buildings, far, tall] }), k = card(d), at = (id) => d.surroundings.neighbours.find((n) => n.id === String(id)); showStreets(k, 'surroundings', d.surroundings.roads);
  assert.equal(at(4).high, 27); assert.ok(at(2).high > 7 && at(2).high < 15, String(at(2).high)); assert.ok(!at(3).ring && !at(5).ring);
  assert.equal(d.surroundings.own, undefined); assert.equal(k._scen.getObjectByName('own_building'), undefined);
});
test('the windows sit on the outside of the wall whichever way the map goes round, inside the height, and some are lit at night', () => {
  const ring = [[0, 0], [12, 0], [12, 10], [0, 10]];
  for (const r of [ring, [...ring].reverse()]) {
    const l = windowsOf([{ ring: r, from: -9, to: 0 }]); assert.equal(l.length, 3 * 2 * (4 + 3));
    for (const { a, b, y } of l) { const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2; assert.ok(x < 0 || x > 12 || z < 0 || z > 10); assert.ok(y > -9 && y + 1.35 < 0); }
    const m = blockWindows([{ ring: r, from: -9, to: 0 }]), day = m.geometry.attributes.color.array, g = m.geometry.index.array, P = m.geometry.attributes.position, v = (i) => new THREE.Vector3().fromBufferAttribute(P, i);
    for (let i = 0; i < g.length; i += 3) { const p = v(g[i]), n = v(g[i + 1]).sub(p).cross(v(g[i + 2]).sub(p)).normalize(); assert.ok(n.dot(new THREE.Vector3(p.x - 6, 0, p.z - 5)) > 0, 'faces out'); }
    m.userData.light(true); const night = m.geometry.attributes.color.array, bright = [...night].filter((c, i) => i % 3 === 0 && c > 0.7).length / 4; assert.ok(bright > l.length * 0.15 && bright < l.length * 0.6, String(bright)); assert.ok([...day].every((c) => c < 0.3));
  }
  assert.equal(blockWindows([]), null); assert.equal(windowsOf([{ ring: [[0, 0], [2, 0], [2, 2], [0, 2]], from: 0, to: 9 }]).length, 0);
});
test('the flat stands in the studio until there is a street round it', async () => {
  const d = await home('flat-2-rooms', osm), k = card(d); assert.equal(inStudio(k), true);
  showStreets(k, 'surroundings', d.surroundings.roads); assert.equal(inStudio(k), false); hideStreets(k, 'surroundings'); assert.equal(inStudio(k), true);
});
