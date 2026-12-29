// What a feature needs from outside is said where it is chosen, and "6 sensors not responding" opens those six.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
const W = '../custom_components/windowlit/www/windowlit/', N = await import(W + 'fn/feature-needs.js'), S = await import(W + 'fn/silent-list.js'), { FEATURES } = await import(W + 'functions.js');
const PLANES = { state: '1', attributes: { flights: [{ latitude: 1, longitude: 2, altitude: 3000, heading: 90 }] } };

test('a feature says what it needs and whether the home has it', () => {
  const none = { states: {}, config: { components: [] } }; for (const id of Object.keys(N.NEEDS)) assert.match(N.needText(none, id), /^Needs .+\. Your Home Assistant does not have it yet\.$/, id);
  assert.match(N.needText({ states: { 'sensor.f': PLANES } }, 'aircraft'), /Flightradar24.*You have it\.$/); assert.match(N.needText({ states: {}, config: { components: ['zha'] } }, 'zigbee'), /You have it/); assert.match(N.needText({ states: { 'weather.home': { state: 'sunny', attributes: {} } } }, 'weather'), /You have it/);
  assert.equal(N.needText(none, 'compass'), '');
});
test('a layer that is left out because something is missing is named, and only then', () => {
  const layers = FEATURES.filter((f) => f.kind === 'layer'), seen = layers.filter((f) => f.id !== 'aircraft'); assert.ok(layers.some((f) => f.id === 'aircraft'));
  assert.deepEqual(N.missing({ states: {} }, layers, seen).map((x) => x.name), ['Aircraft']); assert.deepEqual(N.missing({ states: { 'sensor.f': PLANES } }, layers, seen), []); assert.deepEqual(N.missing({ states: {} }, layers, layers), []);
});
test('the silent sensors are listed by room with how long, and one alone is opened at once', async () => {
  const s = (name) => ({ state: 'unavailable', last_changed: new Date(Date.now() - 3 * 36e5).toISOString(), attributes: { friendly_name: name } });
  const h = { language: 'en', states: { 'binary_sensor.b': s('Window'), 'binary_sensor.a': s('Door <b>') }, areas: { hall: { name: 'Hall' } }, entities: { 'binary_sensor.b': { area_id: 'hall' }, 'binary_sensor.a': {} }, devices: {} };
  const rows = S.silentRows(h, ['binary_sensor.a', 'binary_sensor.b', 'binary_sensor.gone']); assert.deepEqual(rows.map((r) => r.ent), ['binary_sensor.b', 'binary_sensor.a']); assert.match(rows[0].sub, /^Hall · /);
  const opened = [], sheets = [], k = { _hass: h, _moreInfo: (e) => opened.push(e), _silentCss: {}, _sheet: { openUp: async (v) => sheets.push(v) } };
  await S.openSilent(k, ['binary_sensor.b']); assert.deepEqual(opened, ['binary_sensor.b']); assert.equal(sheets.length, 0);
  await S.openSilent(k, ['binary_sensor.a', 'binary_sensor.b']); const el = {}; sheets[0].draw(el); assert.equal(el.innerHTML.match(/<button[^>]* data-e=/g).length, 2); assert.ok(!el.innerHTML.includes('Door <b>')); el.onclick({ target: { closest: () => ({ dataset: { e: 'binary_sensor.a' } }) } }); assert.deepEqual(opened, ['binary_sensor.b', 'binary_sensor.a']);
});
