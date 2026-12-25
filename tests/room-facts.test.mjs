import test from 'node:test';
import assert from 'node:assert/strict';
import { roomFacts, readVacuumMaps, areaOfRoom } from '../custom_components/windowlit/www/windowlit/fn/room-facts.js';

const CLEAN = 16384 | 8192;
// things: [entity id, state, attributes, registry entry]
function home(things, more = {}) {
  const states = {}, entities = {};
  for (const [id, state, attributes = {}, reg = {}] of things) { states[id] = { state, attributes }; entities[id] = { entity_id: id, ...reg }; }
  return { states, entities, devices: {}, areas: { a1: { area_id: 'a1', name: 'Study' }, a2: { area_id: 'a2', name: 'Hall' } },
    services: { vacuum: { start: {}, clean_area: {} } }, config: { unit_system: { temperature: '°C' } }, ...more };
}
const at = (area_id = 'a1', more = {}) => ({ area_id, ...more });
const sensor = (kind, unit) => ({ device_class: kind, unit_of_measurement: unit });
const temp = sensor('temperature', '°C'), hum = sensor('humidity', '%');
const robot = (id, state = 'docked', reg = {}) => [id, state, { supported_features: CLEAN }, reg];
const map = (area_mapping, ids = ['1', '2', '3']) => ({ area_mapping, last_seen_segments: ids.map((id) => ({ id, name: `Room ${id}` })) });
const names = (list) => list.map((x) => x.entity);
const EMPTY = { temperature: null, humidity: null, lights: [], climate: [], covers: [], media: [], openings: [], others: [], vacuum: null };

test('a room without an area is empty, also when its name matches something', () => {
  const h = home([['light.study', 'on', { friendly_name: 'Study' }], robot('vacuum.r')]), maps = { 'vacuum.r': map({ a1: ['1'] }) };
  for (const room of [{ id: 'a1', nameLabel: 'Study' }, { area: [[0, 0], [1, 0], [1, 1]] }, { light: ['light.study'] }, {}, null, undefined, '']) assert.deepEqual(roomFacts(h, room, maps), EMPTY);
  for (const broken of [null, {}, { states: {} }]) assert.deepEqual(roomFacts(broken, 'a1', maps), EMPTY);
});

test('entities follow their own area, else the area of their device', () => {
  const h = home([['light.own', 'on', {}, at()], ['light.device', 'off', {}, { device_id: 'd' }], ['light.moved', 'on', {}, at('a2', { device_id: 'd' })], ['light.nowhere', 'on']], { devices: { d: { area_id: 'a1' } } });
  assert.deepEqual(names(roomFacts(h, { area_id: 'a1' }).lights), ['light.device', 'light.own']);
  assert.deepEqual(names(roomFacts(h, 'a2').lights), ['light.moved']);
});

test('the quick card names no area: the lamps of the room tell it, also through a group', () => {
  const h = home([['light.group', 'on', { entity_id: ['light.a', 'light.b'] }], ['light.a', 'on', {}, at()], ['light.b', 'on', {}, at()], ['light.c', 'on', {}, at('a2')]]);
  assert.equal(areaOfRoom(h, { light: ['light.c', 'light.group'] }), 'a1');
  assert.equal(areaOfRoom(h, { light: ['light.c', 'light.a'], area_id: 'a2' }), 'a2');
});

test('a room without lamps still has its other things', () => {
  const h = home([['climate.x', 'heat', {}, at()], ['cover.x', 'open', {}, at()], ['media_player.x', 'idle', {}, at()], ['fan.x', 'off', {}, at()], ['lock.x', 'locked', {}, at()],
    ['binary_sensor.window', 'on', { device_class: 'window' }, at()], ['binary_sensor.door', 'unavailable', { device_class: 'door' }, at()], ['binary_sensor.motion', 'off', { device_class: 'motion' }, at()],
    ['automation.x', 'on', {}, at()], ['scene.x', 'unknown', {}, at()]]);
  const f = roomFacts(h, 'a1');
  assert.deepEqual([f.lights, names(f.climate), names(f.covers), names(f.media)], [[], ['climate.x'], ['cover.x'], ['media_player.x']]);
  assert.deepEqual(f.openings.map((x) => [x.entity, x.open, x.available]), [['binary_sensor.door', null, false], ['binary_sensor.window', true, true]]);
  assert.deepEqual(names(f.others), ['binary_sensor.motion', 'fan.x', 'lock.x']);
});

test('hidden, settings and diagnostics are left out, unavailable stays and is marked', () => {
  const h = home([['light.ok', 'on', {}, at()], ['light.gone', 'unavailable', {}, at()], ['light.hidden', 'on', {}, at('a1', { hidden: true })], ['switch.setting', 'on', {}, at('a1', { entity_category: 'config' })],
    ['sensor.chip', '55', temp, at('a1', { entity_category: 'diagnostic' })], ['light.strip_segment_001', 'on', {}, at()]]);
  h.entities['light.stale'] = at();
  const f = roomFacts(h, 'a1');
  assert.deepEqual(f.lights.map((x) => [x.entity, x.available]), [['light.gone', false], ['light.ok', true]]);
  assert.deepEqual([f.others, f.temperature], [[], null]);
});

test('a group stands aside only when its members are listed', () => {
  const h = home([['light.g', 'on', { entity_id: ['light.a'] }, at()], ['light.a', 'on', {}, at()], ['light.far', 'on', { entity_id: ['light.z'] }, at()], ['light.z', 'on']]);
  assert.deepEqual(names(roomFacts(h, 'a1').lights), ['light.a', 'light.far']);
});

test('two temperature sensors: the room sensor wins, and the area setting wins over it', () => {
  const h = home([['sensor.a_plug', '31', temp, at('a1', { device_id: 'plug' })], ['switch.a_plug', 'on', {}, at('a1', { device_id: 'plug' })], ['sensor.b_alone', '20.5', temp, at()],
    ['sensor.c_room', '21.4', temp, at('a1', { device_id: 'room' })], ['sensor.c_hum', '40', hum, at('a1', { device_id: 'room' })], ['climate.a', 'heat', { current_temperature: 23 }, at()], ['sensor.a_freezer', '-18', temp, at()]]);
  const pick = () => roomFacts(h, 'a1').temperature, order = [];
  assert.deepEqual(pick(), { value: 21.4, unit: '°C', entity: 'sensor.c_room', available: true });
  assert.deepEqual(roomFacts(h, 'a1').humidity, { value: 40, unit: '%', entity: 'sensor.c_hum', available: true });
  assert.ok(names(roomFacts(h, 'a1').others).includes('sensor.b_alone'), 'the other sensor is still a thing in the room');
  h.areas.a1.temperature_entity_id = 'sensor.a_plug'; assert.equal(pick().entity, 'sensor.a_plug'); delete h.areas.a1.temperature_entity_id;
  while (pick()?.available) { order.push(pick().entity); if (pick().entity === 'climate.a') h.states['climate.a'].attributes = {}; else h.states[pick().entity].state = 'unavailable'; }
  assert.deepEqual(order, ['sensor.c_room', 'sensor.b_alone', 'climate.a', 'sensor.a_plug', 'sensor.a_freezer']);
});

test('two equal sensors: always the same one, whatever the order in Home Assistant', () => {
  const a = ['sensor.a', '20', temp, at()], b = ['sensor.b', '22', temp, at()];
  for (const list of [[a, b], [b, a]]) assert.equal(roomFacts(home(list), 'a1').temperature.entity, 'sensor.a');
});

test('an unavailable sensor gives way, and alone it is shown without a value', () => {
  for (const dead of ['unavailable', 'unknown', '']) {
    const gone = ['sensor.a', dead, temp, at()];
    assert.equal(roomFacts(home([gone, ['sensor.b', '22', temp, at()]]), 'a1').temperature.entity, 'sensor.b');
    assert.deepEqual(roomFacts(home([gone]), 'a1').temperature, { value: null, unit: '°C', entity: 'sensor.a', available: false });
  }
  assert.equal(roomFacts(home([['sensor.a', '68', sensor('temperature', '°F'), at()], ['sensor.b', '0', sensor('temperature', '°F'), at()]], { config: { unit_system: { temperature: '°F' } } }), 'a1').temperature.value, 68);
  assert.equal(roomFacts(home([['sensor.a', '68', sensor('temperature', '°F'), at()], ['sensor.b', '0', sensor('temperature', '°F'), at()]]), 'a1').temperature.value, 20);   // a home with °C is told °C
});

test('the robot gets a call for this room only, and nothing is sent', () => {
  const h = home([robot('vacuum.r')], { callService() { throw new Error('sent'); } }), v = roomFacts(h, 'a1', { 'vacuum.r': map({ a1: ['1'], a2: ['2', '3'] }) }).vacuum;
  assert.deepEqual([v.entity, v.room], ['vacuum.r', 'a1']);
  const call = { domain: 'vacuum', service: 'clean_area', data: { cleaning_area_id: ['a1'] }, target: { entity_id: 'vacuum.r' } };
  assert.deepEqual(v.start(), call);
  v.start().data.cleaning_area_id.push('a2'); assert.deepEqual(v.start(), call);
});

test('two robots: the one that knows the room, then the one that is free', () => {
  const both = { 'vacuum.a': map({ a1: ['1'] }), 'vacuum.b': map({ a1: ['2'] }) }, pick = (a, b, maps = both) => roomFacts(home([robot('vacuum.a', a), robot('vacuum.b', b)]), 'a1', maps).vacuum?.entity;
  assert.equal(pick('docked', 'docked'), 'vacuum.a');
  assert.equal(pick('cleaning', 'docked'), 'vacuum.b');
  assert.equal(pick('error', 'cleaning'), 'vacuum.b');
  assert.equal(pick('unavailable', 'docked'), 'vacuum.b');
  assert.equal(pick('docked', 'docked', { 'vacuum.a': map({ a2: ['1'] }), 'vacuum.b': map({ a1: ['2'] }) }), 'vacuum.b');
  assert.equal(pick('unavailable', 'unknown'), undefined);
});

test('no button when the robot cannot clean one room', () => {
  const ok = { 'vacuum.r': map({ a1: ['1'] }) }, v = (h, maps = ok) => roomFacts(h, 'a1', maps).vacuum;
  assert.ok(v(home([robot('vacuum.r')])));
  assert.equal(v(home([['vacuum.r', 'docked', { supported_features: 8192 }]])), null, 'can only clean everything');
  assert.equal(v(home([robot('vacuum.r')], { services: { vacuum: { start: {} } } })), null, 'Home Assistant before 2026.3');
  assert.equal(v(home([robot('vacuum.r', 'docked', { hidden: true })])), null);
  const h = home([robot('vacuum.r')]);
  for (const [why, maps] of [['not read', undefined], ['not set', {}], ['another room', { 'vacuum.r': map({ a2: ['1'] }) }], ['empty', { 'vacuum.r': map({ a1: [], a2: ['1'] }) }],
    ['the whole map', { 'vacuum.r': map({ a1: ['1', '2', '3'] }) }], ['a map of unknown size', { 'vacuum.r': { area_mapping: { a1: ['1'] } } }], ['one segment for the whole house', { 'vacuum.r': map({ a1: ['1'], a2: ['1'] }, ['1']) }]]) assert.equal(roomFacts(h, 'a1', maps).vacuum, null, why);
  assert.ok(v(h, { 'vacuum.r': map({ a1: ['1'] }, ['1']) }), 'a robot with one room, on a floor with one room');
});

test('Shark IQ takes the room name of its app, only when it is the area', () => {
  const shark = (rooms) => { const h = home([['vacuum.s', 'docked', { supported_features: 8192, rooms }, { platform: 'sharkiq' }]]); h.services.sharkiq = { clean_room: {} }; return roomFacts(h, 'a1').vacuum; };
  assert.deepEqual(shark(['Hall', 'Study']).start(), { domain: 'sharkiq', service: 'clean_room', data: { rooms: ['Study'] }, target: { entity_id: 'vacuum.s' } });
  for (const rooms of [['Hall'], ['STUDY'], [], undefined, 'Study']) assert.equal(shark(rooms), null);
});

test('the map is read for robots that can use it, and a failed read gives no button', async () => {
  const asked = [], h = home([robot('vacuum.r'), ['vacuum.old', 'docked', { supported_features: 8192 }], robot('vacuum.unset')]), m = map({ a1: ['1'] });
  h.callWS = async (msg) => { asked.push(msg); return { 'vacuum.r': { options: { vacuum: m } }, 'vacuum.unset': null }; };
  assert.deepEqual(await readVacuumMaps(h), { 'vacuum.r': m });
  assert.deepEqual(asked, [{ type: 'config/entity_registry/get_entries', entity_ids: ['vacuum.r', 'vacuum.unset'] }]);
  h.callWS = async () => { throw new Error('no'); };
  assert.deepEqual(await readVacuumMaps(h), {});
  assert.deepEqual(await readVacuumMaps(home([])), {});
});
