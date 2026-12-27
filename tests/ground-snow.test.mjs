/* Snow on the ground: one rule for the house in 3D, its screensaver and the quick card. Season or a chosen day, then the chosen entity as long as it answers, then the weather of the last ten days. */
import { test as run } from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
const W = '../custom_components/windowlit/www/windowlit/fn/', { connect, snowCover, snowOf, snowSaid } = await import(W + 'ground-snow.js'), quick = await import(W + 'quick-weather.js');
const H = 36e5, NOW = Date.parse('2026-12-27T12:00:00Z'), settle = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
/** A home. weather: [hours ago, condition, temperature] in order, null = the recorder does not answer. chosen: what is chosen in the settings of Windowlit. */
function home(weather, { unit = '°C', states = {}, chosen = '', lat = 60, id = 'weather.home', at = NOW } = {}) {
  const h = { asked: [], rows: weather, connection: {}, config: { latitude: lat, unit_system: { temperature: unit } }, states: { ...(id ? { [id]: { entity_id: id, state: 'cloudy', attributes: { temperature: 1, temperature_unit: unit } } } : {}), ...states } };
  h.callWS = async (q) => {
    if (/options$/.test(q.type)) return { links: chosen ? { snow: chosen } : {} };
    h.asked.push(q); if (!h.rows) throw Object.assign(new Error('Unknown command.'), { code: 'unknown_command' });
    return { [q.entity_ids[0]]: h.rows.map(([ago, s, temperature]) => ({ s, a: { temperature }, lu: (at - ago * H) / 1e3 })) };
  };
  return h;
}
const houses = [];
/** What the 3D card does with the answer: the line in _apply. */
function house(h, entity) {
  const k = { _hass: h, _config: {}, _scen: {}, _data: { entityList: entity ? { snow: entity } : {} }, drawn: 0, _snow_on: false,
    _apply() { k.drawn++; k._snow_on = k._pictureSnow != null ? k._pictureSnow : k._season ? k._season === 'winter' : k._groundSnow ? k._groundSnow(k) : h.states[entity]?.state === 'on'; } };
  houses.push(k); return k;
}
const clock = (t, now = NOW) => t.mock.timers.enable({ apis: ['Date', 'setInterval'], now });
/** Every house is taken down, and the module stops its own clock before the next test has another one. */
const end = (t) => { for (const k of houses.splice(0)) k._scen = null; t.mock.timers.tick(6 * 6e4); t.mock.timers.reset(); };
const test = (name, f) => run(name, async (t) => { try { await f(t); } finally { end(t); } });
const both = async (h, entity) => { const k = house(h, entity); k._apply(); connect(k); await settle(); const q = await snowCover(h, 'weather.home'); return [k._snow_on, q]; };
const s = (state, unit_of_measurement) => ({ state, attributes: { unit_of_measurement } });
const SNOWED = [[60, 'cloudy', -4], [30, 'snowy', -6], [10, 'cloudy', -6]], BARE = [[240, 'cloudy', 4], [100, 'rainy', 5]];

test('twenty hours of snow at -6 °C is snow in 3D and in the quick card, with nothing chosen', async (t) => { clock(t); assert.deepEqual(await both(home(SNOWED)), [true, true]); assert.deepEqual(await both(home(BARE)), [false, false]); });
test('a thaw takes the snow away, and snow from a week ago lies as long as it is cold', async (t) => {
  clock(t);
  assert.deepEqual(await both(home([[170, 'snowy', -3], [150, 'cloudy', -5]])), [true, true], 'a week ago, and cold since'); assert.deepEqual(await both(home([[170, 'snowy', -3], [150, 'cloudy', 4]])), [false, false], '10 cm and six days at 4 °C');
  assert.deepEqual(await both(home([[170, 'snowy', -3], [150, 'cloudy', -5], [30, 'rainy', 5]])), [false, false], 'cold for days, then rain');
});
test('degrees Fahrenheit are not read as Celsius', async (t) => {
  clock(t); assert.deepEqual(await both(home([[170, 'snowy', 27], [150, 'cloudy', 23]], { unit: '°F' })), [true, true], '23 °F is frost'); assert.deepEqual(await both(home([[170, 'snowy', 30], [150, 'cloudy', 41]], { unit: '°F' })), [false, false], '41 °F is a thaw');
});
test('south of the equator snow lies in July and not in a warm December: the month is never asked', async (t) => {
  const july = Date.parse('2026-07-10T12:00:00Z'); clock(t, july); assert.deepEqual(await both(home(SNOWED, { lat: -45, at: july })), [true, true]); end(t);
  clock(t); assert.deepEqual(await both(home([[200, 'sunny', 24]], { lat: -45 })), [false, false]); assert.deepEqual(await both(home([[200, 'sunny', -9]])), [false, false], 'cold in December without snow');
});
test('without a recorder, without rows and without weather there is no snow, and a home without weather asks for nothing', async (t) => {
  clock(t); assert.deepEqual(await both(home(null)), [false, null]); assert.deepEqual(await both(home([])), [false, false]);
  const h = home(SNOWED, { id: '' }), k = house(h); connect(k); await settle(); t.mock.timers.tick(3 * H); await settle(); assert.equal(k._snow_on, false); assert.equal(h.asked.length, 0);
});
test('the chosen entity goes before the weather: on and off, a depth and a share', async (t) => {
  clock(t);
  for (const [state, unit, snow] of [['on', undefined, true], ['off', undefined, false], ['3', 'cm', true], ['0.4', 'cm', false], ['12', 'mm', true], ['6', 'mm', false], ['2', 'in', true], ['0.1', 'in', false], ['80', '%', true], ['5', '%', false], ['0', 'cm', false]]) {
    const e = unit ? 'sensor.snow' : 'binary_sensor.snow', h = home(snow ? BARE : SNOWED, { states: { [e]: s(state, unit) }, chosen: e });
    assert.deepEqual(await both(h, e), [snow, snow], `${state} ${unit || ''}`); assert.equal(h.asked.length, 0, 'and the history is not needed');
  }
});
test('a number that is no depth and no share is no answer', (t) => { clock(t); for (const u of ['°C', '°F', 'mm/h', 'W', 'hPa']) assert.equal(snowSaid(s('5', u)), null, u); assert.equal(snowSaid(s(' ', 'cm')), null); assert.equal(snowSaid(s('5')), true); assert.equal(quick.snowSaid, snowSaid, 'the quick card has the same'); });
test('an entity that falls silent hands over to the weather, and takes over again', async (t) => {
  clock(t); const e = 'input_boolean.snow', h = home(SNOWED, { states: { [e]: s('off') }, chosen: e }), k = house(h, e); connect(k); await settle(); assert.equal(k._snow_on, false);
  h.states[e] = s('unavailable'); k._apply(); await settle(); assert.equal(k._snow_on, true); assert.equal(await snowCover(h, 'weather.home'), true); h.states[e] = s('off'); k._apply(); assert.equal(k._snow_on, false); assert.equal(await snowCover(h, 'weather.home'), false);
  delete h.states[e]; k._apply(); assert.equal(k._snow_on, true, 'taken away from Home Assistant');
});
test('while the first history is on its way the ground is left as it is', async (t) => {
  clock(t); const e = 'input_boolean.snow', h = home(SNOWED, { states: { [e]: s('on') } }), k = house(h, e); connect(k); assert.equal(k._snow_on, true);
  h.states[e] = s('unavailable'); k._apply(); assert.equal(k._snow_on, true, 'no flicker'); await settle(); assert.equal(k._snow_on, true);
});
test('two cards and a quick card on a page ask once an hour, and the snow comes and goes by itself', async (t) => {
  clock(t); const h = home(BARE), a = house(h), b = house(h); a._apply(); b._apply(); connect(a); connect(b); connect(a); await settle(); await snowCover(h, 'weather.home');
  assert.equal(h.asked.length, 1); assert.deepEqual([a._snow_on, b._snow_on, a.drawn, b.drawn], [false, false, 1, 1], 'nothing is drawn again when nothing is new');
  h.rows = SNOWED; t.mock.timers.tick(50 * 6e4); await settle(); assert.equal(h.asked.length, 1); t.mock.timers.tick(15 * 6e4); await settle();
  assert.equal(h.asked.length, 2); assert.deepEqual([a._snow_on, b._snow_on, a.drawn, b.drawn], [true, true, 2, 2]); assert.equal(await snowCover(h, 'weather.home'), true); assert.equal(h.asked.length, 2);
  a._scen = b._scen = null; t.mock.timers.tick(5 * H); await settle(); assert.equal(h.asked.length, 2, 'houses that are taken down ask for nothing');
});
test('without a recorder it is not asked at every change, and an answer that failed later does not take the snow away', async (t) => {
  clock(t); const h = home(null), k = house(h); connect(k); await settle(); for (let i = 0; i < 9; i++) k._apply(); await settle(); assert.equal(h.asked.length, 1);
  h.rows = SNOWED; t.mock.timers.tick(15 * 6e4); await settle(); assert.equal(h.asked.length, 2); assert.equal(k._snow_on, true, 'tried again after a while');
  h.rows = null; t.mock.timers.tick(65 * 6e4); await settle(); assert.ok(h.asked.length > 2); assert.equal(k._snow_on, true);
});
test('Season and a chosen day go before everything', async (t) => {
  clock(t); const h = home(SNOWED), k = house(h); connect(k); await settle(); assert.equal(k._snow_on, true);
  k._season = 'summer'; k._apply(); assert.equal(k._snow_on, false); k._season = null; k._apply(); assert.equal(k._snow_on, true); k._pictureSnow = false; k._apply(); assert.equal(k._snow_on, false, 'a day in July');
});
test('Time travel shows the snow of the hour, and today where the history does not reach', async (t) => {
  clock(t); const h = home([[230, 'cloudy', 2], [120, 'snowy', -4], [100, 'cloudy', -4], [60, 'rainy', 6]]), k = house(h); connect(k); await settle(); assert.equal(k._snow_on, false, 'melted by now');
  const then = (ago, more) => { const v = Object.create(h); v.timeTravel = NOW - ago * H; v.liveHome = h; v.connection = {}; v.states = { ...h.states, ...more }; k._hass = v; return snowOf(k); };
  assert.deepEqual([then(130), then(110), then(70), then(5)], [false, true, true, false]); assert.equal(h.asked.length, 1, 'the history is there already');
  const g = home([[100, 'cloudy', -4], [30, 'snowy', -4], [5, 'cloudy', -4]]); Object.assign(k, { _hass: g }); k._apply(); await settle(); assert.equal(k._snow_on, true);
  const early = (ago) => { const v = Object.create(g); v.timeTravel = NOW - ago * H; v.liveHome = g; k._hass = v; return snowOf(k); };
  assert.equal(early(40), false, 'sixty hours are known before it'); assert.equal(early(90), true, 'only ten hours are known: as today'); assert.equal(early(150), true, 'before the history: as today');
});
test('Time travel believes the chosen entity as it was then', async (t) => {
  clock(t); const e = 'sensor.depth', h = home(BARE, { states: { [e]: s('0', 'cm') } }), k = house(h, e); connect(k); await settle(); const v = Object.create(h); Object.assign(v, { timeTravel: NOW - 50 * H, liveHome: h, states: { ...h.states, [e]: s('8', 'cm') } });
  k._hass = v; k._apply(); assert.equal(k._snow_on, true); k._hass = h; k._apply(); assert.equal(k._snow_on, false); assert.equal(h.asked.length, 0);
});
test('the demo beside a real home has snow of its own, and not the entity chosen for the real one', async (t) => {
  clock(t); const real = home(BARE, { states: { 'binary_sensor.snow': s('on') }, chosen: 'binary_sensor.snow' }), demo = Object.assign(home(BARE, { states: { 'binary_sensor.snow': s('on') }, chosen: 'binary_sensor.snow' }), { demo: true });
  assert.equal(await snowCover(real, 'weather.home'), true); assert.equal(await snowCover(demo, 'weather.home'), false);
});
