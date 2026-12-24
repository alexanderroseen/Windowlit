import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.self = globalThis;
const { binDay, wasteDay } = await import('../custom_components/windowlit/www/windowlit/fn/idle-bin.js');

test('the tag at the bin is a short date, written as the user writes dates', () => {
  const now = new Date(2026, 11, 22, 21, 0), h = { states: {}, language: 'en' };
  assert.equal(binDay(h, 1, now, 'sv-SE'), '23/12');
  assert.equal(binDay(h, 1, now, 'en-US'), '12/23');
  assert.equal(binDay(h, 0, now, 'sv-SE'), 'Today');
  assert.equal(binDay(h, 1, new Date(2026, 11, 31, 21, 0), 'sv-SE'), '1/1');
});

test('"tomorrow" said yesterday is today: the sensor often keeps the word past midnight', async () => {
  const { daysTo } = await import('../custom_components/windowlit/www/windowlit/fn/idle-info.js');
  const at = (d, hh) => new Date(2026, 11, d, hh), id = 'binary_sensor.waste_soon';
  const h = (state, nar, said) => ({ states: { [id]: { state, attributes: { nar, typ: 'Bin B' }, last_updated: said.toISOString() } } });
  assert.deepEqual(wasteDay(h('on', 'imorgon', at(22, 20)), {}, daysTo, at(22, 21)), { day: 1, type: 'Bin B' });
  assert.deepEqual(wasteDay(h('on', 'imorgon', at(22, 20)), {}, daysTo, at(23, 7)), { day: 0, type: 'Bin B' });
  assert.deepEqual(wasteDay(h('on', 'today', at(23, 8)), {}, daysTo, at(23, 9)), { day: 0, type: 'Bin B' });
  assert.equal(wasteDay(h('on', 'idag', at(23, 8)), {}, daysTo, at(24, 7)), null);
  assert.equal(wasteDay(h('off', 'imorgon', at(22, 20)), {}, daysTo, at(22, 21)), null);
});
