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
test('robots, cameras, the bus and the network know what counts as having them', () => {
  const st = (e, attributes = {}) => ({ states: { [e]: { state: 'x', attributes } }, config: { components: [] }, entities: {} }), yes = (h, id) => /You have it\.$/.test(N.needText(h, id));
  assert.ok(yes(st('vacuum.a'), 'robots') && yes(st('lawn_mower.a'), 'robots') && yes(st('lawn_mower.a'), 'lawn') && yes(st('camera.a'), 'cameras')); assert.ok(!yes(st('vacuum.a'), 'lawn') && !yes(st('light.a'), 'robots') && !yes(st('sensor.a'), 'bus'));
  assert.ok(yes(st('sensor.stop', { upcoming: [] }), 'bus') && yes(st('sensor.stop', { scheduled_time: '2026-12-29T13:00' }), 'bus'));
  assert.ok(yes({ states: {}, entities: { 'device_tracker.a': { platform: 'tplink_deco' } } }, 'network') && yes({ states: {}, config: { components: ['matter'] } }, 'network')); assert.ok(!yes({ states: {}, entities: { 'device_tracker.a': { platform: 'mobile_app' } } }, 'network'));
});
test('bins, parcels and the northern lights: by the integration or by the name, and a calendar is not called missing', () => {
  const st = (e) => ({ states: { [e]: { state: 'x', attributes: {} } }, config: { components: [] }, entities: {} }), yes = (h, id) => /You have it\.$/.test(N.needText(h, id));
  for (const e of ['calendar.sopor', 'sensor.waste_paper', 'binary_sensor.abfall_morgen']) assert.ok(yes(st(e), 'bins'), e); assert.ok(!yes(st('light.waste'), 'bins') && !yes(st('sensor.temp'), 'bins'));
  assert.match(N.needText(st('calendar.family'), 'bins'), /^Needs a calendar .+\(HACS\)\.$/);
  assert.ok(yes(st('calendar.sopor'), 'binCalendar') && !yes(st('sensor.waste_paper'), 'binCalendar'), 'Home reads a calendar only');
  assert.ok(yes(st('sensor.paket_pa_vag'), 'parcels') && yes({ states: {}, entities: { 'sensor.a': { platform: 'seventeentrack' } } }, 'parcels') && !yes(st('sensor.temp'), 'parcels'));
  assert.ok(yes({ states: {}, config: { components: ['aurora'] } }, 'aurora') && yes(st('binary_sensor.norrsken'), 'aurora') && !yes(st('sensor.a'), 'aurora'));
});
test('every router the network view reads is among those that are named', async () => {
  const { readFileSync, readdirSync } = await import('node:fs'), at = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url), ids = readdirSync(at).filter((f) => /^network-adapter-(?!base)/.test(f)).flatMap((f) => [...readFileSync(new URL(f, at), 'utf8').matchAll(/platforms: \["([a-z_]+)"\]|PLATFORMS = \[([^\]]+)\]/g)].flatMap((m) => (m[1] || m[2]).match(/[a-z_]+/g)));
  assert.ok(ids.length >= 7); for (const id of ids) assert.ok(N.NETS.includes(id), id);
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
