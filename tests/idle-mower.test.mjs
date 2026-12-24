import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// The robot mower in the picture of the screensaver, with invented mowers: with and without a map, with and without a position, and a home that has none.
globalThis.self = globalThis; globalThis.location ??= new URL('http://localhost/');
const c2d = { measureText: () => ({ width: 100 }) }; for (const f of ['beginPath', 'roundRect', 'fill', 'stroke', 'moveTo', 'lineTo', 'fillText']) c2d[f] = () => {};
globalThis.document ??= { body: {}, createElement: () => ({ getContext: () => c2d, style: {} }) }; globalThis.getComputedStyle ??= () => ({});
const store = new Map(); globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
globalThis.fetch = async () => ({ ok: false, status: 404 });
const F = '../custom_components/windowlit/www/windowlit/fn/';
const { THREE } = await import('../custom_components/windowlit/www/windowlit/overview.js');
const { IdleMower, mowerNow, rowText, tagText } = await import(F + 'idle-mower.js'), { current } = await import(F + 'idle-row.js'), { partField } = await import(F + 'parts.js'), { partOn } = await import(F + 'part-on.js');
const { hasMowerMap } = await import(F + 'device-maps.js'), { stationPlace } = await import(F + 'mower.js');

const id = 'lawn_mower.robo', LAT = 59, LON = 18, M_LAT = 111320, M_LON = M_LAT * Math.cos(LAT * Math.PI / 180), ALL_YEAR = [1, 12];
const zone = [[0, 0], [10, 0], [10, 8], [0, 8]], ll = ([x, z]) => [LON + x / M_LON, LAT - z / M_LAT];
const poly = (type, r) => ({ type: 'Feature', properties: { type }, geometry: { type: 'Polygon', coordinates: [[...r, r[0]].map(ll)] } });
const house = (more) => ({ room: [], object: [], clickable: {}, plotBoundary: [[-20, -20], [20, -20], [20, 20], [-20, 20]], mark: { level: -0.45 }, surroundings: { geo: { lat: LAT, lon: LON, north: [0, -1] } }, ...more });
const hass = (state, { at, attributes = {}, map, share } = {}) => {
  const now = new Date().toISOString(), S = { [id]: { entity_id: id, state, attributes: { friendly_name: 'Robo', ...attributes }, last_updated: now } };
  if (at) S['device_tracker.robo'] = { state: 'home', attributes: { latitude: ll(at)[1], longitude: ll(at)[0], gps_accuracy: 0.05 }, last_updated: now };
  if (map) S['sensor.robo_map'] = { state: 'ok', attributes: { geojson: { features: map } }, last_updated: now };
  if (share != null) S['sensor.robo_progress'] = { state: String(share), attributes: { unit_of_measurement: '%' }, last_updated: now };
  return { language: 'en', states: S, entities: Object.fromEntries(Object.keys(S).map((e) => [e, { entity_id: e, device_id: 'd1' }])), config: { latitude: LAT, longitude: LON } };
};
const card = (config, d = house()) => { let drawn = 0; return { _data: d, _config: { mowSeason: ALL_YEAR, ...config }, _scen: new THREE.Scene(), _night: 0, _drawNow() { drawn++; }, _readOut: async () => null, get drawn() { return drawn; } }; };
const parts = (k) => k._scen.children.filter((o) => /^vilo_/.test(o.name)), wait = () => new Promise((r) => setTimeout(r, 60));

test('without a map or a position nothing is drawn, and the row says what is known', () => {
  const k = card({ vila_mower: true }), m = new IdleMower(k), h = hass('mowing'); m.show(h);
  assert.equal(parts(k).length, 0); assert.equal(m.now.status, 'mowing'); assert.deepEqual(rowText(h, m.now), []);
});

test('with a map in metres the lawn is drawn, without inventing where the mower is', () => {
  const k = card({ vila_mower: true }), m = new IdleMower(k), h = hass('mowing', { attributes: { mowing_zones: [zone] }, share: 42 }); m.show(h);
  assert.equal(parts(k).length, 1); const [fill, edge] = m.grp.children; assert.equal(m.grp.children.length, 2, 'nothing to drive around');
  const b = new THREE.Box3().setFromObject(fill); assert.deepEqual([b.min.x, b.min.z, b.max.x, b.max.z].map(Math.round), [0, 0, 10, 8]); assert.ok(Math.abs(b.min.y + 0.35) < 0.01, 'on the lawn'); assert.ok(edge.position.y > fill.position.y);
  assert.equal(m.body, null); assert.deepEqual(rowText(h, m.now), ['42 %']); assert.equal(tagText(h, m.now), 'Mowing 42 %');
  const before = k.drawn; m.show(h); assert.equal(k.drawn, before, 'nothing new, nothing drawn again');
});

test('with a map and a position both are drawn, the mower moves, and all is gone when it is docked or the screen wakes', async () => {
  const k = card({ vila_mower: true }), m = new IdleMower(k), map = [poly('zone', zone), poly('nogo_zone', [[2, 2], [3, 2], [3, 3], [2, 3]])], say = (state, at) => m.show(k._hass = hass(state, { at, map }));
  say('mowing', [4, 6]); await wait();
  assert.equal(m.grp.children.length, 3); assert.ok(m.body, 'the mower itself'); assert.ok(Math.abs(m.body.position.x - 4) < 0.05 && Math.abs(m.body.position.z - 6) < 0.05);
  assert.equal(parts(k).length, 3, 'the lawn, the mower and its tag'); assert.deepEqual(rowText(hass('mowing'), m.now), ['approximate position'], 'never fitted at a station');
  const grp = m.grp; say('returning', [8, 1]); assert.ok(Math.abs(m.body.position.x - 8) < 0.05); assert.equal(m.grp, grp, 'the map is not built again'); assert.equal(tagText(hass('x'), m.now), 'Returning'); assert.equal(k._binMarks.map.size, 1, 'one tag');
  say('docked', [8, 1]); assert.equal(parts(k).length, 0); assert.equal(m.now, null);
  say('mowing', [4, 6]); assert.equal(parts(k).length, 3); m.clear(); assert.equal(parts(k).length, 0);
});

test('stuck is shown, but not during the winter rest', () => {
  const h = hass('error', { attributes: { mowing_zones: [zone] } }), month = new Date().getMonth() + 1, other = month % 12 + 1;
  const m = mowerNow(h, { vila_mower: true, mowSeason: ALL_YEAR }, house()); assert.equal(tagText(h, m), 'Robo needs help');
  assert.equal(mowerNow(h, { vila_mower: true, mowSeason: [other, other] }, house()), null); assert.equal(mowerNow(hass('unavailable'), { vila_mower: true }, house()), null);
});

test('the row gets the share only when the mower is chosen for the picture', async () => {
  const h = hass('mowing', { attributes: { mowing_zones: [zone] }, share: 42 }), k = card({ vila_mower: true }), V = { k, mowerM: { rowText } }; k._hass = h;
  assert.equal(current(V, () => null)[0].t, 'Robo is mowing'); (k._idleMower = new IdleMower(k)).show(h);
  assert.equal(current(V, () => null)[0].t, 'Robo is mowing · 42 %');
});

test('off from the start, and a home without a mower is not even asked', () => {
  assert.equal(partOn({}, 'mower'), false); assert.ok(!partField().turnedOn.some(([n]) => n === 'vila_mower')); assert.ok(partField({ mower: true }).turnedOn.some(([n]) => n === 'vila_mower'));
  const k = card({}), m = new IdleMower(k); m.show(hass('mowing', { attributes: { mowing_zones: [zone] } })); assert.equal(parts(k).length, 0); assert.equal(k.drawn, 0);
  const none = card({ vila_mower: true }), n = new IdleMower(none); n.show({ states: {}, entities: {} }); assert.equal(none.drawn, 0);
  const row = readFileSync(new URL(F + 'idle-row.js', import.meta.url), 'utf8'); assert.ok(!/from "\.\/idle-mower\.js"/.test(row), 'loaded only when it is needed');
});

test('a station and a mower placed from the catalogue count, and a map kept as GeoJSON is found', async () => {
  const layer = { fm_1: { type: 'mowerDock', x: 5, z: 5 }, fm_2: { type: 'robotMower', x: 5, z: 5.3 }, fm_3: { type: 'robotMower', x: -9, z: -9 } };
  assert.deepEqual(stationPlace(house(), layer), { x: 5, z: 5 }); assert.equal(stationPlace(house(), { ...layer, fm_4: { type: 'mowerDock', x: 1, z: 1 } }), null, 'two stations: nobody knows which');
  const robots = (await import(F + 'robots.js')).default, near = { visible: true, userData: {} }, far = { visible: true, userData: {} };
  const L = Object.assign(Object.create(robots), { robot: new Map(), time: false, k: { _data: house({ planItems: layer }), _withoutMotion: () => true, _drawNow() {}, _meshPerName: { fm_2: [near], fm_3: [far] } } });
  L.placeMower({ id }, hass('mowing', { at: [0, 0] })); assert.deepEqual([near.visible, far.visible], [false, true]); L.placeMower({ id }, hass('docked', { at: [5, 5] })); assert.equal(near.visible, true);
  assert.equal(hasMowerMap(hass('docked', { map: [poly('zone', zone)] })), true); assert.equal(hasMowerMap(hass('docked', { map: [poly('nogo_zone', zone)] })), false); assert.equal(hasMowerMap(hass('docked')), false); assert.equal(hasMowerMap({ states: {} }), false);
});
