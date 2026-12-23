import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.self = globalThis;
const { climateNot, coolRooms } = await import('../custom_components/windowlit/www/windowlit/fn/house-frame.js');

test('a room kept cooler on purpose counts as indoors with its own limit', () => {
  const d = { own: { coolRooms: { garage: 10, cellar: 'x' } } };
  assert.deepEqual(coolRooms(d), { garage: 10 });
  assert.deepEqual([...climateNot(d, { climate_not: ['sauna', 'garage'] })], ['sauna']);
  assert.deepEqual([...climateNot({}, { climate_not: ['garage'] })], ['garage']);
  assert.deepEqual([...climateNot(null, null)], []);
});
