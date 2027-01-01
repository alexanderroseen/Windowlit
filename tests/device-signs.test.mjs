/* The common devices that got a symbol of their own in 3D: alarms for gas and carbon monoxide, sirens, the air, valves, humidifiers and water heaters. */
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.self ??= globalThis; globalThis.customElements ??= { get: () => undefined, define() {} };
const { Methods, entCat, entCondition } = await import('../custom_components/windowlit/www/windowlit/fn/devices3d.js');
const { drawDevice, kindName, kindOfDevice } = await import('../custom_components/windowlit/www/windowlit/fn/device-signs.js');
const st = (entity_id, state, attributes = {}) => ({ entity_id, state, attributes });
const ppm = { device_class: 'carbon_dioxide', unit_of_measurement: 'ppm' }, dust = { device_class: 'pm25', unit_of_measurement: 'µg/m³' }, damp = { device_class: 'humidity', unit_of_measurement: '%' };
/* A home of [entity, device, state, attributes] and which symbols it gets. */
function symbols(rows, { hidden = [], own = [], devices = {} } = {}) {
  const k = Object.create(Methods.prototype), entities = Object.fromEntries(rows.map(([e, d]) => [e, { entity_id: e, device_id: d }])), states = Object.fromEntries(rows.map(([e, , s, a]) => [e, st(e, s, a)]));
  const items = Object.fromEntries(own.map((e, i) => ['fm_' + i, { type: 'airQualityMonitor' }])), lampObject = Object.fromEntries(own.map((e, i) => ['fm_' + i, e]));
  Object.assign(k, { _data: { zigbee: {}, hooks: { lampObject }, planItems: items }, _config: {}, _hass: { states, entities, devices: Object.fromEntries(rows.map(([, d]) => [d, { name: d, ...devices[d] }])) }, _hiddenOnes: Object.fromEntries(hidden.map((e) => ['ent:' + e, 1])), _isHidden: (_, e) => hidden.includes(e), _seasonDate: () => new Date(2027, 5, 1) });
  return k._entSubset(new Set());
}
const ids = (...a) => symbols(...a).map((x) => x.id).sort();

test('what each of them is, and the layer it is shown in', () => {
  for (const [id, dc, kind, cat] of [['binary_sensor.a', 'smoke', 'smoke', 'brand'], ['binary_sensor.a', 'carbon_monoxide', 'co', 'brand'], ['binary_sensor.a', 'gas', 'gas', 'brand'], ['siren.a', '', 'siren', 'brand'], ['sensor.a', 'carbon_dioxide', 'air', 'air'], ['sensor.a', 'pm25', 'air', 'air'], ['sensor.a', 'humidity', 'air', 'air'],
    ['valve.a', 'water', 'valve', 'valve'], ['humidifier.a', 'humidifier', 'moist', 'climate'], ['humidifier.a', 'dehumidifier', 'dry', 'climate'], ['water_heater.a', '', 'boiler', 'climate'], ['sensor.a', 'temperature', '', 'temp'], ['binary_sensor.a', 'moisture', '', 'leak'], ['sensor.a', 'gas', '', null], ['sensor.a', 'constructor', '', null]]) {
    const s = st(id, 'on', { device_class: dc }); assert.equal(kindOfDevice(id, s), kind, id + dc); assert.equal(entCat(id, s, null), cat, id + dc); if (kind) assert.ok(kindName(kind));
  }
});
test('an alarm says so, and one that has said nothing does not say that all is well', () => {
  for (const [id, dc] of [['binary_sensor.a', 'smoke'], ['binary_sensor.a', 'carbon_monoxide'], ['binary_sensor.a', 'gas'], ['siren.a', '']]) {
    const say = (s) => entCondition('brand', st(id, s, { device_class: dc }));
    assert.ok(say('on').alarm && say('on').active); assert.ok(!say('off').alarm); assert.notEqual(say('on').desc, say('off').desc);
    assert.equal(say('unknown').desc, 'unknown'); assert.ok(!say('unknown').alarm); assert.equal(say('unavailable').desc, 'not responding'); assert.ok(say('unavailable').error);
  }
});
test('the air: a number with what it counts, lit up when it is poor', () => {
  const co2 = (v) => entCondition('air', st('sensor.a', v, ppm));
  assert.deepEqual([co2('612').text, co2('612').unit, co2('612').active], ['612', 'CO₂', false]); assert.match(co2('612').desc, /612 ppm · The air is good/); assert.equal(co2('1650').active, true);
  assert.equal(co2('unknown').text, '–'); assert.equal(co2('').text, '–'); assert.equal(entCondition('air', st('sensor.a', '44.6', damp)).text, '45'); assert.ok(!entCondition('air', st('sensor.a', '90', damp)).active);
});
test('valves, humidifiers and water heaters', () => {
  assert.ok(entCondition('valve', st('valve.a', 'open')).active); assert.ok(!entCondition('valve', st('valve.a', 'closed')).active); assert.ok(!entCondition('valve', st('valve.a', 'unknown')).active);
  const say = (id, s, a) => { const c = entCondition('climate', st(id, s, a)); return [c.active, c.desc]; };
  assert.deepEqual(say('humidifier.a', 'on', { action: 'humidifying' }), [true, 'humidifying']); assert.deepEqual(say('humidifier.a', 'off'), [false, 'off']); assert.deepEqual(say('water_heater.a', 'eco'), [true, 'on']); assert.deepEqual(say('water_heater.a', 'unknown'), [false, 'unknown']);
});
test('a thermometer keeps its humidity to itself; a sensor for humidity alone has a symbol', () => {
  const both = symbols([['sensor.t', 'a', '21', { device_class: 'temperature' }], ['sensor.h', 'a', '40', damp]]); assert.deepEqual(both.map((x) => [x.id, x.moisture]), [['sensor.t', 'sensor.h']]);
  assert.deepEqual(ids([['sensor.h', 'a', '40', damp]]), ['sensor.h']);
  assert.deepEqual(ids([['sensor.t', 'a', '21', { device_class: 'temperature' }], ['sensor.h', 'a', '40', damp]], { hidden: ['sensor.t'] }), [], 'hidden is hidden');
});
test('one symbol for the air in a device: carbon dioxide first, and the one a thing is connected to before that', () => {
  const rows = [['sensor.h', 'a', '40', damp], ['sensor.p', 'a', '8', dust], ['sensor.c', 'a', '700', ppm]]; assert.deepEqual(ids(rows), ['sensor.c']); assert.deepEqual(ids(rows, { own: ['sensor.p'] }), ['sensor.p']);
  assert.deepEqual(ids([['sensor.p', 'town', '8', dust]], { devices: { town: { entry_type: 'service' } } }), [], 'the air in the town is not a thing at home');
});
test('an alarm for smoke and carbon monoxide has both, its own siren is in it, and hiding one leaves the other', () => {
  const rows = [['binary_sensor.s', 'a', 'off', { device_class: 'smoke' }], ['binary_sensor.c', 'a', 'off', { device_class: 'carbon_monoxide' }], ['siren.x', 'a', 'off']];
  assert.deepEqual(ids(rows), ['binary_sensor.c', 'binary_sensor.s']); assert.deepEqual(ids(rows, { hidden: ['binary_sensor.s'] }), ['binary_sensor.c']); assert.deepEqual(ids([['siren.x', 'a', 'off']]), ['siren.x']);
});
test('every valve of a watering computer has its own place', () => {
  const rows = [1, 2, 3].map((n) => ['valve.v' + n, 'a', 'closed']); assert.equal(ids(rows).length, 3); assert.deepEqual(ids(rows, { hidden: ['valve.v2'] }), ['valve.v1', 'valve.v3']);
});
test('each kind draws something of its own', () => {
  const draw = (kind, t = { text: '45', unit: '%' }) => { const log = []; const x = new Proxy({}, { get: (_, p) => (...a) => { log.push([p, ...a]); }, set: () => true }); return drawDevice(x, kind, t) ? JSON.stringify(log) : ''; };
  const all = ['co', 'gas', 'siren', 'air', 'valve', 'moist', 'dry', 'boiler'].map((k) => draw(k)); assert.ok(all.every((s) => s.length > 20)); assert.equal(new Set(all).size, all.length); assert.equal(draw('smoke'), ''); assert.equal(draw(''), '');
});
