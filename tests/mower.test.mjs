import test from 'node:test';
import assert from 'node:assert/strict';

// The robot mower in 3D and in the screensaver: with and without a map, with and without a position.
globalThis.self = globalThis; globalThis.location ??= new URL('http://localhost/');
const base = '../custom_components/windowlit/www/windowlit/fn/';
const M = await import(base + 'mower.js');
const NOW = Date.parse('2026-06-01T12:00:00Z'), id = 'lawn_mower.robo', LAT = 59, LON = 18, M_LAT = 111320, M_LON = M_LAT * Math.cos(LAT * Math.PI / 180);
const box = (n, x, z) => ({ n, d: [{ p: [x * 100 - 20, 0, z * 100 - 20, x * 100 + 20, 30, z * 100 + 20] }] });
const house = (more) => ({ room: [], object: [box('robo_station', 5, 5)], clickable: { robo_station: id }, plotBoundary: [[-20, -20], [20, -20], [20, 20], [-20, 20]], mark: { level: -0.45 },
  surroundings: { geo: { lat: LAT, lon: LON, north: [0, -1] } }, ...more });
// a home whose mower says the point (x, z) of the house, measured from a home position that is `off` metres wrong
const hass = (state, p, { off = [0, 0], accuracy = 0.05, attributes = {}, more = {}, age = 0 } = {}) => {
  const at = new Date(NOW - age).toISOString(), states = { [id]: { entity_id: id, state, attributes: { friendly_name: 'Robo', ...attributes }, last_updated: at } }, entities = { [id]: { entity_id: id, device_id: 'd1' } };
  if (p) more = { 'device_tracker.robo': { state: 'home', attributes: { latitude: LAT - (p[1] + off[1]) / M_LAT, longitude: LON + (p[0] + off[0]) / M_LON, gps_accuracy: accuracy } }, ...more };
  for (const [e, s] of Object.entries(more)) { states[e] = { entity_id: e, last_updated: at, attributes: {}, ...s }; entities[e] = { entity_id: e, device_id: 'd1', translation_key: s.key }; }
  return { states, entities, config: { latitude: LAT, longitude: LON } };
};
const close = (a, b, d = 0.05) => assert.ok(Math.abs(a.x - b[0]) <= d && Math.abs(a.z - b[1]) <= d, JSON.stringify([a, b]));

test('a mower without a position or a map says so, and nothing is invented', () => {
  const h = hass('mowing', null);
  assert.deepEqual(M.mowerPlace(h, id, house(), { now: NOW }), { why: 'none' });
  const v = M.idleMower(h, { vila_mower: true }, house(), { now: NOW });
  assert.deepEqual([v.position, v.why, v.map, v.share, v.status, v.active], [null, 'none', null, null, 'mowing', true]);
});

test('the position is fitted at the charging station, however wrong the home position is', () => {
  const d = house(), off = [9, -14], station = M.stationPlace(d);
  assert.deepEqual(station, { x: 5, z: 5 });
  const raw = M.mowerPlace(hass('mowing', [-3, 8], { off }), id, d, { now: NOW }); assert.equal(raw.exact, false); close(raw, [6, -6]);
  const fit = M.learnFit(hass('docked', [5, 5], { off }), id, d, station, null);
  const p = M.mowerPlace(hass('mowing', [-3, 8], { off }), id, d, { fit, now: NOW }); close(p, [-3, 8]); assert.equal(p.exact, true);
  assert.equal(M.learnFit(hass('mowing', [1, 1], { off }), id, d, station, fit), fit, 'only a docked mower teaches');
  assert.equal(M.learnFit(hass('docked', [5, 5], { off: [500, 0] }), id, d, station, null), null, 'a mower in another place is not this one');
});

test('a turned house, a coarse receiver, an old position and one outside the plot', () => {
  const turned = house({ surroundings: { geo: { lat: LAT, lon: LON, north: [1, 0] } } });
  close(M.mowerPlace(hass('mowing', [0, -10]), id, turned, { now: NOW }), [10, 0]);   // ten metres north is ten metres along x
  const d = house(), fit = M.learnFit(hass('docked', [5, 5]), id, d, M.stationPlace(d), null), at = (p, o) => M.mowerPlace(hass('mowing', p, o), id, d, { fit, now: NOW });
  assert.equal(at([1, 1], { accuracy: 3 }).exact, false);
  assert.equal(at([1, 1], { accuracy: 0 }).exact, false, '0 means that nobody has measured it');
  assert.equal(at([1, 1], { age: 3600e3 }).why, 'old');
  assert.equal(at([1, 60]).why, 'outside');
  assert.equal(M.mowerPlace(hass('mowing', null, { more: { 'device_tracker.robo': { state: 'home', attributes: { latitude: 0, longitude: 0 } } } }), id, d, { now: NOW }).why, 'none');
});

test('a position on the mower itself is read too', () => {
  close(M.mowerPlace(hass('mowing', null, { attributes: { position: { lat: LAT - 4 / M_LAT, lng: LON + 3 / M_LON } } }), id, house(), { now: NOW }), [3, 4]);
});

test('the map: metres, GeoJSON in degrees, or the file kept for the home', () => {
  const zone = [[0, 0], [10, 0], [10, 8], [0, 8]], ll = ([x, z]) => [LON + x / M_LON, LAT - z / M_LAT], poly = (type, r) => ({ type: 'Feature', properties: { type }, geometry: { type: 'Polygon', coordinates: [[...r, r[0]].map(ll)] } });
  const metres = M.idleMower(hass('docked', null, { attributes: { mowing_zones: [zone] } }), { vila_mower: true }, house(), { now: NOW });
  assert.equal(metres.map.surface_m2, 80); assert.deepEqual(metres.map.box, [0, 0, 10, 8]);
  const geo = { key: 'map', state: 'ok', attributes: { geojson: { type: 'FeatureCollection', features: [poly('zone', zone), poly('nogo_zone', [[2, 2], [3, 2], [3, 3], [2, 3]]), { type: 'Feature', properties: { type: 'robot' }, geometry: { type: 'Point', coordinates: ll([4, 6]) } }] } } };
  const h = hass('mowing', null, { more: { 'sensor.robo_map': geo } }), g = M.idleMower(h, { vila_mower: true }, house(), { now: NOW });
  assert.ok(Math.abs(g.map.surface_m2 - 80) < 0.5); assert.equal(g.map.obstacle.length, 1); close(g.position, [4, 6]);
  const saved = { zones: [zone], obstacle: [{ id: 'u1' }, { id: 'u2' }], surface_m2: 80 }, f = M.idleMower(hass('mowing', null), { vila_mower: true }, house(), { saved, away: { u1: { t: 1 } }, now: NOW });
  assert.equal(f.map.live, false); assert.deepEqual(f.map.obstacle, [{ id: 'u2' }]);
});

test('the mown share: one number, or the area being mown; never a guess between several', () => {
  const pct = (v, key, name) => ({ key, state: String(v), attributes: { unit_of_measurement: '%', friendly_name: name } }), share = (more, state = 'mowing') => M.idleMower(hass(state, null, { attributes: { mowing_zones: [[[0, 0], [10, 0], [10, 10], [0, 10]]] }, more }), { vila_mower: true }, house(), { now: NOW });
  const one = share({ 'sensor.robo_battery': { ...pct(70), attributes: { unit_of_measurement: '%', device_class: 'battery' } }, 'sensor.robo_progress': pct(42, 'progress') });
  assert.deepEqual([one.share, one.mown_m2, one.battery], [42, 42, 70]);
  const areas = { 'sensor.robo_front_progress': pct(10, 'work_area_progress', 'Robo Front lawn progress'), 'sensor.robo_back_progress': pct(80, 'work_area_progress', 'Robo Back lawn progress') };
  assert.equal(share(areas).share, null);
  assert.equal(share({ ...areas, 'sensor.robo_work_area': { key: 'work_area', state: 'Back lawn' } }).share, 80);
  assert.equal(share({ 'sensor.robo_progress': pct(100, 'progress') }, 'docked').share, null, 'yesterday is not today');
});

test('the screensaver has the mower only when somebody has turned it on', () => {
  const h = hass('docked', [5, 5]);
  assert.equal(M.idleMower(h, {}, house()), null); assert.equal(M.idleMower(h, null, house()), null); assert.equal(M.idleMower({ states: {} }, { vila_mower: true }, house()), null);
  const v = M.idleMower(h, { vila_mower: true }, house()); assert.deepEqual([v.position.x, v.position.z, v.status], [5, 5, 'docked']);
  assert.equal(M.idleMower(hass('unavailable', null), { vila_mower: true }, house()).status, 'unknown');
});

test('3D: the mower stands where it is while it works, on the ground, and at its station otherwise', async () => {
  const robots = (await import(base + 'robots.js')).default, d = house(), model = { visible: true, userData: {} };
  const moving = { position: { x: 5, z: 5 }, userData: {} };
  const layer = Object.assign(Object.create(robots), { robot: new Map(), time: false, G: 0, k: { _data: d, _withoutMotion: () => true, _drawNow() {}, _meshPerName: { robo_mower: [model] }, _entMesh: new Map([[id, moving]]) } });
  const realNow = Date.now; Date.now = () => NOW;
  try {
    const say = (h) => { layer.h = h; layer.placeMower({ id, dom: 'lawn_mower' }, h); layer.putAt(0); return layer.robot.get(id); };
    let o = say(hass('docked', [5, 5], { off: [9, -14] })); assert.equal(o.v, null); assert.equal(model.visible, true);
    o = say(hass('mowing', [-3, 8], { off: [9, -14] })); close({ x: o.v.tx, z: o.v.tz }, [-3, 8]); assert.equal(o.v.exact, true); close(moving.position, [-3, 8]);
    assert.ok(o.y < -0.4, 'on the lawn, not at floor height'); assert.equal(model.visible, false, 'the one in the model is out');
    o = say(hass('mowing', [-3, 4], { off: [9, -14] })); assert.ok(Math.abs(o.angle + Math.PI / 2) < 0.05, 'it points the way it drove');
    o = say(hass('mowing', null)); assert.equal(o.v, null); assert.equal(o.why, 'none'); close(moving.position, [5, 5]); assert.equal(model.visible, true);
    layer.time = true; assert.equal(say(hass('mowing', [-3, 8])).v, null, 'another time has no position');
  } finally { Date.now = realNow; }
});
