/* What needs somebody is shown in its room in the picture of the house. */
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis;
const { markAria, marksIn, modeSign } = await import('../custom_components/windowlit/www/windowlit/fn/house-mode.js');
const h = { language: 'en', states: { 'binary_sensor.a': { attributes: { friendly_name: 'Smoke A' } }, 'binary_sensor.b': { attributes: { friendly_name: 'Smoke B' } } }, devices: { d: { area_id: 'garage' } }, areas: { garage: { name: 'Garage' }, hall: { name: 'Hall' } }, entities: { 'binary_sensor.a': { device_id: 'd' }, 'binary_sensor.b': { area_id: 'hall' }, 'lock.front': { area_id: 'hall' }, 'sensor.x': {} } };
const ROOMS = [{ id: 'g1', nameLabel: 'Store', area_id: 'garage', lights: [], box: [0, 0, 0.5, 0.5] }, { id: 'g2', nameLabel: 'Garage', area_id: 'garage', lights: [], box: [0.5, 0, 0.6, 0.1] }, { id: 'h', nameLabel: 'Hall', area_id: 'hall', lights: [], box: [0, 0.6, 0.4, 0.9] }];
const row = (ent, name, text, more = {}) => ({ id: ent, icon: 'ask', name, text, ent, ...more });
test('a row is marked in the room of its thing, in the one that bears the name of the area', () => {
  const l = marksIn(h, ROOMS, [row('binary_sensor.a', 'Smoke alarm', 'Not responding')]); assert.deepEqual(l, [['g2', [{ icon: 'ask', name: 'Smoke alarm', text: 'Not responding' }]]]);
  assert.match(modeSign(h, 'marks', ROOMS, ROOMS[1], new Map(l)), /hms mk.*Smoke alarm</); assert.equal(modeSign(h, 'marks', ROOMS, ROOMS[2], new Map(l)), ''); assert.equal(markAria(l[0][1]), 'Smoke alarm: Not responding'); assert.equal(markAria(undefined), '');
});
test('two in a room share the sign, and an alarm of several is in the room of each', () => {
  const l = new Map(marksIn(h, ROOMS, [row('lock.front', 'Front door', 'Unlocked'), row('binary_sensor.a', 'Smoke', '', { icon: 'warning', ents: ['binary_sensor.a', 'binary_sensor.b'] })])); assert.deepEqual([...l.keys()].sort(), ['g2', 'h']);
  assert.match(modeSign(h, 'marks', ROOMS, ROOMS[2], l), /Front door and 1 more/); assert.equal(l.get('g2')[0].name, 'Smoke A'); assert.equal(markAria(l.get('h')), 'Front door: Unlocked, Smoke B');
});
test('a thing without a room is only in the list, and a name is never markup', () => {
  assert.deepEqual(marksIn(h, ROOMS, [row('sensor.x', 'X', ''), row('sensor.gone', 'Y', '')]), []); assert.deepEqual(marksIn(h, ROOMS, undefined), []); const l = new Map(marksIn(h, ROOMS, [row('lock.front', '<img src=x>', '')])); assert.doesNotMatch(modeSign(h, 'marks', ROOMS, ROOMS[2], l), /<img/);
});
