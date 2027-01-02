/* A sensor on a window has the icon of a window wherever it is shown, also when it calls itself a door (FONSTER-IKON). */
import test from 'node:test';
import assert from 'node:assert/strict';
import './dashboard-page.mjs';
const F = '../custom_components/windowlit/www/windowlit/fn/';
const { openingShape } = await import(F + 'door-type.js'), { itemsIcon } = await import(F + 'item-names.js');
const S = (o) => ({ states: Object.fromEntries(Object.entries(o).map(([id, [dc, name]]) => ['binary_sensor.' + id, { entity_id: 'binary_sensor.' + id, state: 'on', attributes: { device_class: dc, friendly_name: name } }])) });
const h = S({ bath: ['door', 'Magnetsensor badrumsfönster'], front: ['door', 'Front door'], beside: ['door', 'Door by the window'], kitchen: ['window', 'Kitchen'], plain: ['door', 'Contact 4'], garage: ['garage_door', 'Window garage'], other: ['motion', 'Window'] });
const shape = (id, k) => openingShape(h, 'binary_sensor.' + id, k);

test('the name and the class', () => {
  assert.deepEqual(['bath', 'front', 'beside', 'kitchen', 'plain', 'garage', 'other', 'gone'].map((id) => shape(id)), ['window', 'door', 'door', 'window', 'door', 'door', null, null]);
});
test('the drawing goes before the name, and the choice of the owner before the drawing', () => {
  const k = { _hass: h, _data: { openings: [{ ent: 'binary_sensor.plain', door: false }, { ent: 'binary_sensor.kitchen', door: true }] } };
  assert.equal(shape('plain', k), 'window'); assert.equal(shape('kitchen', k), 'door');
  k._doorType = { 'binary_sensor.plain': 'outdoor', 'binary_sensor.front': 'windowPane' };
  assert.equal(shape('plain', k), 'door'); assert.equal(shape('front', k), 'window');
});
test('the list in Check has the icon of the same answer', () => {
  const k = { _hass: h, _data: { openings: [{ ent: 'binary_sensor.plain', door: false }] } }, of = (id) => itemsIcon(k, { ent: 'binary_sensor.' + id });
  assert.deepEqual(['bath', 'front', 'kitchen', 'plain'].map(of), ['fonster-oppet', 'dorr-oppen', 'fonster-oppet', 'fonster-oppet']);
});
test('Home and what happened while you were away have the same icon', async () => {
  const { watch } = await import(F + 'away.js'), id = 'binary_sensor.bath';
  assert.equal(watch({ ...h, entities: {} }, { openings: [id] }).doors[0].shape, 'window');
});
