import test from 'node:test';
import assert from 'node:assert/strict';

// A name gets the Swedish ending only when the card speaks Swedish: "Front door lock" is no "locket" and a carport no "carporten".
globalThis.self = globalThis;
const { itemsName, sensorKind } = await import('../custom_components/windowlit/www/windowlit/fn/item-names.js');

test('names are bent in Swedish and left alone in every other language', () => {
  const before = globalThis.sgLoc;
  try {
    for (const loc of ['en-GB', 'de']) { globalThis.sgLoc = loc; assert.equal(itemsName('Front door lock'), 'Front door lock'); assert.equal(itemsName('Carport'), 'Carport'); assert.equal(itemsName('Terrace door sensor'), 'Terrace door'); }
    globalThis.sgLoc = 'sv-SE'; assert.equal(itemsName('Altandörr'), 'Altandörren'); assert.equal(itemsName('Köksfönster sensor'), 'Köksfönstret');
  } finally { globalThis.sgLoc = before; }
});

test('the kind of a sensor is told in English when there is no language pack', () => {
  assert.deepEqual([['Hall', 'smoke'], ['Hall temperature', ''], ['Bath humidity', ''], ['Hall', 'motion']].map((a) => sensorKind(...a)), ['smoke detector', 'thermometer', 'humidity sensor', 'motion sensor']);
});
