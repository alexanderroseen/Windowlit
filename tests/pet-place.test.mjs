import test from 'node:test';
import assert from 'node:assert/strict';

// Where a dog or a cat is, from a flap, a room sensor and a tracker (DJUR-LIVE). Every name, place and position is invented.
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { normal, inOrOut, roomSaid, gpsPlace, petPlace, choices } = await import('../custom_components/windowlit/www/windowlit/fn/pet-place.js');
const NOW = Date.parse('2026-06-01T12:00:00Z'), ago = (min) => new Date(NOW - min * 60e3).toISOString();
const rooms = [{ id: 'kitchen', nameLabel: 'Kitchen', box: [0, 0, 4, 4], area_id: 'kok' }, { id: 'r2', nameLabel: 'Living room', box: [4, 0, 10, 6], area_id: 'living' }, { id: 'r3', nameLabel: 'Bedroom', box: [0, 4, 4, 8] }, { id: 'r4', nameLabel: 'Bedroom north', box: [4, 6, 10, 8] }];
const d = { room: rooms, plotBoundary: [[-10, -10], [20, -10], [20, 20], [-10, 20]], surroundings: { geo: { lat: 10, lon: 20, north: [0, -1] } } };
const M = 1 / 111320, gps = (x, z, more = {}, min = 1) => ({ entity_id: 'device_tracker.rex', state: 'home', attributes: { latitude: 10 - z * M, longitude: 20 + x * M / Math.cos(10 * Math.PI / 180), gps_accuracy: 5, source_type: 'gps', ...more }, last_updated: ago(min), last_changed: ago(min) });
const st = (id, state, attributes = {}) => ({ entity_id: id, state, attributes, last_changed: ago(5), last_updated: ago(5) });
const home = (...l) => ({ config: { latitude: 10, longitude: 20 }, areas: { kok: { area_id: 'kok', name: 'Köket' } }, states: Object.fromEntries(l.map((s) => [s.entity_id, s])) });
const pet = (o) => ({ id: 'a', name: 'Rex', kind: 'dog', coat: 'brown', ...o }), at = (h, p) => petPlace(h, pet(p), d, { now: NOW });
const FLAP = 'binary_sensor.rex', TAG = 'sensor.rex_area', TR = 'device_tracker.rex';

test('What is saved is made whole, and rubbish does not stop it', () => {
  for (const v of [null, 3, [], { pets: 'x' }, { pets: [null, 3, {}, { id: 'A B' }] }]) assert.deepEqual(normal(v), { v: 1, pets: [] });
  const [p, ...rest] = normal({ pets: [{ id: 'a', name: ' Rex ', kind: 'horse', coat: 'constructor', flap: FLAP, room: '<b>', tracker: 5 }, { id: 'a', name: 'Twice' }] }).pets;
  assert.deepEqual(p, { id: 'a', name: 'Rex', kind: 'dog', coat: 'brown', flap: FLAP }); assert.equal(rest.length, 0);
  assert.equal(normal({ pets: Array.from({ length: 20 }, (_, i) => ({ id: 'p' + i })) }).pets.length, 6);
});
test('In and out in the words of different makers', () => {
  assert.deepEqual([st(FLAP, 'on'), st(FLAP, 'off'), st('sensor.x', 'Inside'), st('sensor.x', 'outside'), st('device_tracker.x', 'not_home'), st('sensor.x', '12'), st(FLAP, 'unavailable'), undefined].map(inOrOut), [true, false, true, false, false, null, null, null]);
});
test('A room is found by its name, its area or the only name that fits', () => {
  const id = (s, a) => roomSaid(st(TAG, s, a), rooms, home().areas)?.id ?? null;
  assert.equal(id('kitchen'), 'kitchen'); assert.equal(id('Köket'), 'kitchen'); assert.equal(id('living_room'), 'r2'); assert.equal(id('The living room'), 'r2');
  assert.equal(id('Bedroom'), 'r3', 'the exact name goes before a part of another'); assert.equal(id('north'), 'r4');
  assert.equal(id('Garage'), null); assert.equal(id('not_home'), null); assert.equal(id('home', { area: 'Kitchen' }), 'kitchen');
  assert.equal(id('room'), 'r2'); assert.equal(roomSaid(st(TAG, 'floor'), [{ nameLabel: 'Floor A', box: [0, 0, 1, 1] }, { nameLabel: 'Floor B', box: [0, 0, 1, 1] }]), null, 'two that fit are no answer');
});
test('The tracker in metres from the plot', () => {
  const g = gpsPlace(home(gps(12, -5)), TR, d, NOW); assert.ok(Math.abs(g.x - 12) < 0.05 && Math.abs(g.z + 5) < 0.05); assert.equal(g.m, 0);
  assert.ok(Math.abs(gpsPlace(home(gps(120, 0)), TR, d, NOW).m - 100) < 0.5);
  assert.equal(gpsPlace(home(gps(1, 1, {}, 400)), TR, d, NOW).why, 'old'); assert.equal(gpsPlace(home(), TR, d, NOW).why, 'none');
  assert.equal(gpsPlace(home(gps(0, 0, { latitude: 0, longitude: 0 })), TR, d, NOW).why, 'none');
});
test('The room sensor puts the pet in the room, unless the flap says it is out', () => {
  assert.equal(at(home(st(TAG, 'Kitchen')), { room: TAG }).room.id, 'kitchen');
  assert.equal(at(home(st(TAG, 'Kitchen'), st(FLAP, 'off')), { room: TAG, flap: FLAP }).where, 'out');
  assert.equal(at(home(st(TAG, 'unknown'), st(FLAP, 'on')), { room: TAG, flap: FLAP }).where, 'in');
});
test('Out on the plot by the tracker, and away with how far', () => {
  const r = at(home(gps(15, 15)), { tracker: TR }); assert.equal(r.where, 'plot'); assert.ok(Math.abs(r.x - 15) < 0.05);
  assert.deepEqual((({ where, m }) => [where, m])(at(home(gps(320, 0)), { tracker: TR })), ['away', 300]);
  assert.equal(at(home(gps(22, 0)), { tracker: TR }).where, 'plot', 'just over the edge is still at home');
});
test('A satellite position in the house gives no room, and a rough one no place', () => {
  assert.equal(at(home(gps(2, 2)), { tracker: TR }).where, 'home');
  assert.equal(at(home(gps(15, 15, { gps_accuracy: 90 })), { tracker: TR }).where, 'home');
  assert.equal(at(home(gps(2, 2), st(FLAP, 'off')), { tracker: TR, flap: FLAP }).where, 'plot', 'the flap knows that it is out');
  assert.equal(at(home(gps(2, 2), st(FLAP, 'on')), { tracker: TR, flap: FLAP }).where, 'in');
});
test('Nothing is guessed when no sensor answers', () => {
  assert.deepEqual(at(home(), {}), { where: 'unknown', why: 'unset' });
  assert.deepEqual(at(home(), { room: TAG, flap: FLAP, tracker: TR }), { where: 'unknown', why: 'none' });
  assert.equal(at(home(gps(1, 1, {}, 400)), { tracker: TR }).why, 'old');
  assert.equal(at(home(st(TR, 'not_home')), { tracker: TR }).where, 'away'); assert.equal(at(home(st(TR, 'home')), { tracker: TR }).where, 'home');
  assert.equal(petPlace(home(gps(15, 15)), pet({ tracker: TR }), { ...d, type: 'apartment' }, { now: NOW }).where, 'home', 'a flat has no garden to stand in');
});
test('The lists offer what can tell something, and keep the chosen one', () => {
  const h = home(gps(1, 1), st(TAG, 'Kitchen', { friendly_name: 'Rex area' }), st(FLAP, 'on', { device_class: 'presence', friendly_name: 'Rex' }), st('binary_sensor.front', 'off', { device_class: 'door' }), st('sensor.temp', '21', { unit_of_measurement: '°C' }), st('device_tracker.phone', 'home', { friendly_name: 'A phone' }));
  h.entities = { [TR]: { platform: 'tractive' } };
  assert.deepEqual(choices(h, 'room', rooms).map((x) => x.id), [TAG]); assert.deepEqual(choices(h, 'flap', rooms).map((x) => x.id), [FLAP]);
  assert.deepEqual(choices(h, 'tracker', rooms).map((x) => x.id), [TR, 'device_tracker.phone'], 'the tracker of a pet goes first');
  assert.ok(choices(h, 'flap', rooms, 'binary_sensor.gone').some((x) => x.id === 'binary_sensor.gone'));
});
