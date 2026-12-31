/* The current in each phase of the meter against the main fuse. */
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis;
const F = '../custom_components/windowlit/www/windowlit/fn/', { anyPhases, fuseOf, phasesNow } = await import(F + 'system/phases.js'), { phasesHtml } = await import(F + 'dashboard-energy.js');
const A = (v, n, u = 'A') => ({ state: String(v), attributes: { device_class: 'current', unit_of_measurement: u, friendly_name: n } });
const home = (more = {}, own = {}) => { const states = { 'sensor.p': { state: '900', attributes: { device_class: 'power', unit_of_measurement: 'W' } }, 'sensor.meter_i1': A(4.1, 'L1 current'), 'sensor.meter_i2': A(-17, 'L2 current'), 'sensor.meter_i3': A(1.72, 'L3 current'), ...more }; return { language: 'en', locale: { language: 'en' }, states, entities: { ...Object.fromEntries(Object.keys(states).map((e) => [e, { device_id: 'm' }])), ...own }, devices: {} }; };
test('the phases of the meter, sold current counted as current', () => {
  const v = phasesNow(home(), ['sensor.p'], 20); assert.deepEqual(v.list.map((x) => [x.name, x.a]), [['L1', 4.1], ['L2', 17], ['L3', 1.72]]); assert.equal(v.most.name, 'L2'); assert.equal(v.level, 'near'); assert.equal(phasesNow(home(), ['sensor.p'], 16).level, 'over'); assert.equal(phasesNow(home(), ['sensor.p'], 25).level, ''); assert.equal(phasesNow(home(), ['sensor.p']).level, '');
});
test('names of other meters are understood, and the plain value goes before a peak', () => {
  const h = { states: { 'sensor.x_current_phase_1': A(1), 'sensor.x_current_phase_2': A(2000, '', 'mA'), 'sensor.x_current_phase_3': A(3), 'sensor.x_current_phase_3_max': A(9), 'sensor.x_total_l12': A(8) } }; h.entities = Object.fromEntries(Object.keys(h.states).map((e) => [e, { device_id: 'x' }])); assert.deepEqual(phasesNow(h, ['sensor.x_current_phase_1']).list.map((x) => x.a), [1, 2, 3]);
});
test('a charger is not the meter, and two phases are not three', () => {
  const car = Object.fromEntries([1, 2, 3].map((n) => [`sensor.car_l${n}`, A(16, '')])), h = home(car, Object.fromEntries([1, 2, 3].map((n) => [`sensor.car_l${n}`, { device_id: 'car' }]))); assert.equal(phasesNow(h, ['sensor.p']).list[0].id, 'sensor.meter_i1');
  for (const n of [1, 2, 3]) delete h.states[`sensor.meter_i${n}`]; assert.equal(phasesNow(h, ['sensor.p']), null); assert.ok(anyPhases(h)); const two = { ...home(), config: { country: 'SE' } }; delete two.states['sensor.meter_i3']; assert.equal(phasesNow(two, ['sensor.p']), null); assert.ok(!anyPhases(two)); assert.equal(phasesHtml(two, null, 'sensor.p', 20), '');
});
test('what is said: the warning in words, a silent phase, and where the fuse is chosen', () => {
  const s = phasesHtml(home(), null, 'sensor.p', 20); assert.match(s, /L2 is close to what the main fuse/); assert.match(s, /17\u00a0A, 85\u00a0%/); const quiet = phasesHtml(home({ 'sensor.meter_i2': A('unavailable') }), null, 'sensor.p', 0); assert.match(quiet, /not responding/); assert.match(quiet, /Choose the main fuse/); assert.doesNotMatch(quiet, /%<|warning/);
  assert.equal(fuseOf({ main_fuse: '20' }), 20); for (const v of [undefined, 'x', -5, 900]) assert.equal(fuseOf({ main_fuse: v }), 0);
});
