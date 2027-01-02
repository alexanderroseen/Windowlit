/* Snow on the ground in the picture of the quick card: worked out from the weather, said by a sensor, or chosen. */
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
const W = '../custom_components/windowlit/www/windowlit/fn/', { snowCover, snowLies, snowSaid } = await import(W + 'quick-weather.js'), Q = await import(W + 'quick-model.js');
const H = 36e5, NOW = Date.parse('2026-12-25T12:00:00Z'), row = (hours, s, temp) => ({ t: NOW - hours * H, s, temp });

test('snow lies until it has melted, not only the day it fell', () => {
  assert.equal(snowLies([row(96, 'snowy', -2), row(84, 'cloudy', -3)], NOW), true, 'three and a half cold days later'); assert.equal(snowLies([row(96, 'snowy', -2), row(84, 'fog', 1.5)], NOW), false, '6 cm and 84 hours of thaw');
  assert.equal(snowLies([row(40, 'snowy', -1), row(30, 'fog', 1.9)], NOW), false); assert.equal(snowLies([row(60, 'snowy', -1), row(30, 'fog', 1.9)], NOW), true, '15 cm and a day of thaw');
  assert.equal(snowLies([row(20, 'snowy', 0), row(19, 'cloudy', 3)], NOW), true, 'fell in the last day'); assert.equal(snowLies([row(200, 'sunny', -10)], NOW), false); assert.equal(snowLies([], NOW), false);
  assert.equal(snowLies([row(60, 'snowy', null), row(50, 'cloudy', null)], NOW), true, 'a weather entity without a temperature');
});
test('a sensor of their own is believed, and one that does not answer says nothing', () => {
  const u = (state, unit_of_measurement) => snowSaid({ state, attributes: { unit_of_measurement } });
  assert.deepEqual(['on', 'off', 'unavailable', 'unknown', ''].map((s) => u(s)), [true, false, null, null, null]); assert.equal(snowSaid(undefined), null);
  assert.deepEqual([u('78', '%'), u('5', '%'), u('3', 'cm'), u('0', 'cm'), u('4', 'mm'), u('0.05', 'm')], [true, false, true, false, false, true]);
});
test('ten days are read once, with the temperature in the unit of the home', async () => {
  const asked = [], lu = (h) => (Date.now() - h * H) / 1e3, h = { config: { unit_system: { temperature: '°F' } }, states: {}, callWS: async (q) => { asked.push(q); return { 'weather.a': [{ s: 'snowy', a: { temperature: 28 }, lu: lu(96) }, { s: 'cloudy', a: { temperature: 27 }, lu: lu(80) }] }; } };
  assert.equal(await snowCover(h, 'weather.a'), true, '27 °F is frost'); await snowCover(h, 'weather.a'); assert.equal(asked.length, 1); assert.ok(Date.now() - Date.parse(asked[0].start_time) > 9 * 24 * H); assert.equal(asked[0].no_attributes, false);
  let n = 0; const broken = { callWS: async () => { n++; throw new Error('no recorder'); } }; assert.equal(await snowCover(broken, 'weather.b'), null); await snowCover(broken, 'weather.b'); assert.equal(n, 2, 'a failure is not remembered');
});
test('the choice and the sensor are read from the card, and kept by the visual editor', () => {
  const read = Q.normalize, m = read({ image: { season: 'winter', snow: 'input_boolean.snow', effects: 'low' } });
  assert.equal(m.image.season, 'winter'); assert.equal(m.image.snow, 'input_boolean.snow'); assert.equal(read({ image: { snow: 'light.x' } }).image.snow, ''); assert.equal(read({}).image.season, 'now');
  const kept = Q.toYaml(m).image; assert.deepEqual([kept.season, kept.snow, kept.effects], ['winter', 'input_boolean.snow', 'low']); assert.equal(Q.toYaml(read({})).image, undefined, 'nothing is written that nobody chose');
});
test('a picture with snow is shown when it has loaded, and a home without one keeps the picture it has', async () => {
  const made = []; globalThis.Image = class { constructor() { made.push(this); } }; const defined = {}; globalThis.customElements = { get: (n) => defined[n], define: (n, c) => { defined[n] = c; } };
  globalThis.document ??= { addEventListener() {}, createElement: () => ({}), querySelectorAll: () => [] }; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
  const mod = await import(W + 'quick-card.js'), Card = Object.values(defined).find((c) => c.prototype?._there) || Object.values(mod).find((c) => c?.prototype?._there); assert.ok(Card);
  let drawn = 0; const k = { _base: (f) => '/a/' + f, _sizes: () => '100vw', _sources: (f) => f, _draw() { drawn++; }, _sdNow: null }, there = (f) => Card.prototype._there.call(k, f);
  assert.equal(there('house-dag-sno'), false); assert.equal(there('house-dag-sno'), false); assert.equal(made.length, 1, 'asked for once'); made[0].onload(); assert.equal(drawn, 1); assert.equal(there('house-dag-sno'), true);
  assert.equal(there('plan-dag-sno'), false); assert.equal(there('plan-dag-sno'), false, 'never loaded, never shown'); assert.equal(made.length, 2);
  k._sdNow = { url: new Map() }; assert.equal(there('other-dag-sno'), false); assert.equal(made.length, 2, 'a home that lists its pictures is not asked for one that is not there');
});
