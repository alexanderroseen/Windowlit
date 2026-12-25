// The same home in °C and in °F says the same things, the wind is the same in every unit, and a home in Australia has its own seasons.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.self ??= globalThis; globalThis.location ??= new URL('http://ha.example:8123/'); globalThis.localStorage = {};
const W = '../custom_components/windowlit/www/windowlit/fn/', from = (f) => import(W + f);
const U = await from('home-units.js'), { default: ok, STANDARD } = await from('all-ok.js'), extra = await from('all-ok-extra.js');
const metric = { temperature: '°C', wind_speed: 'm/s', length: 'km' }, us = { temperature: '°F', wind_speed: 'mph', length: 'mi' };
const config = { C: { unit_system: metric, latitude: 65.6, longitude: 22.1 }, F: { unit_system: us, latitude: 44, longitude: -93 } };
const F = (c) => Math.round((c * 1.8 + 32) * 10) / 10, t = (c, u) => (u === 'F' ? F(c) : c);

test('the unit comes from the entity, else from the home, and °C gives the number back untouched', () => {
  const C = { config: config.C }, H = { config: config.F }, sensor = (state, unit) => ({ state, attributes: { unit_of_measurement: unit } });
  assert.equal(U.tempC(C, sensor('70.7', '°F')), 21.5); assert.equal(U.tempC(H, sensor('21.5', '°C')), 21.5); assert.equal(U.tempC(H, sensor('294.65', 'K')), 21.5);
  assert.equal(U.tempC(H, { state: 'heat', attributes: {} }, 68), 20);   // a thermostat has no unit of its own
  assert.equal(U.tempHome(H, sensor('21.5', '°C')), 70.7); assert.equal(U.tempHome(H, sensor('70.7', '°F')), 70.7);
  for (const h of [C, {}, null, undefined]) for (const v of [21.53, -0.1, 0]) { assert.equal(U.tempHome(h, sensor(String(v), '°C')), v); assert.equal(U.fromC(h, v), v); assert.equal(U.deltaHome(h, v), v); }
  for (const dead of ['unavailable', 'unknown', '', null, undefined]) { assert.ok(Number.isNaN(U.tempHome(C, sensor(dead, '°C')))); assert.ok(Number.isNaN(U.tempHome(H, sensor(dead, '°C')))); }
  for (let f = -40; f <= 120; f++) assert.equal(U.fromC(H, U.toC(f, '°F')), f);
  assert.equal(U.tempWords(H, 'Outside 70 °C'), 'Outside 70 °F'); assert.equal(U.tempWords(C, 'Outside 7 °C'), 'Outside 7 °C');
  const legend = 'Blue = cold (under 18°) · green = good (18–24°)'; assert.equal(U.limitWords(C, legend), legend); assert.equal(U.limitWords(H, legend), 'Blue = cold (under 64°) · green = good (64–75°)');
  assert.equal(U.limitWords(H, 'within ±0,5°', true), 'within ±1°');
  assert.equal(U.limitWords(H, 'Ice in the corners at −15 °C or colder.'), 'Ice in the corners at 5 °F or colder.'); assert.equal(U.limitWords(H, 'under −40 °C'), 'under −40 °F'); assert.equal(U.limitWords(H, 'Cold below (°C), 0–30.'), 'Cold below (°F), 32–86.');
  assert.deepEqual(U.dial(C), { min: 5, max: 30, step: 0.5 }); assert.deepEqual(U.dial(H), { min: 41, max: 86, step: 1 }); assert.deepEqual(U.dial(H, { min_temp: 45, max_temp: 95, target_temp_step: 0.5 }), { min: 45, max: 95, step: 0.5 });
});

test('the wind is the same in m/s, km/h, mph, knots and ft/s', () => {
  const said = [['m/s', 10], ['km/h', 36], ['mph', 22.369], ['kn', 19.438], ['ft/s', 32.808]];
  for (const [wind_speed_unit, wind_speed] of said) {
    const a = { wind_speed, wind_speed_unit };
    assert.ok(Math.abs(U.windMs({ config: config.C }, a) - 10) < 0.001, wind_speed_unit);
    assert.equal(Math.round(U.windHome({ config: config.C }, U.windMs(null, a))), 10); assert.equal(Math.round(U.windHome({ config: config.F }, U.windMs(null, a))), 22);
  }
  assert.equal(U.windMs({ config: config.F }, { wind_speed: 10 }), 4.4704); assert.equal(U.windMs({ config: {} }, { wind_speed: 36 }), 10); assert.ok(Number.isNaN(U.windMs(null, {})));
  assert.equal(U.windUnit({ config: { unit_system: { temperature: '°F' } } }), 'mph'); assert.equal(U.windUnit(null), 'm/s');
  assert.equal(U.windWords({ config: config.F }, 'wind 22 m/s from north'), 'wind 22 mph from north');
});

/** "Is everything OK?" in one home, told in °C or °F. temps: °C per room. own: what the sensors say, when it is not the unit of the home. */
function home(u, temps, { saved = {}, outside = 2, own = u, cool = {} } = {}) {
  const now = new Date().toISOString(), rooms = Object.keys(temps), S = Object.fromEntries(rooms.map((r) => ['sensor.' + r, { state: String(t(temps[r], own)), last_changed: now, attributes: { device_class: 'temperature', unit_of_measurement: '°' + own } }]));
  S['weather.home'] = { state: 'cloudy', last_changed: now, attributes: { temperature: t(outside, u), temperature_unit: '°' + u } };
  S['binary_sensor.window'] = { state: 'on', last_changed: now, attributes: { device_class: 'window', friendly_name: 'Window' } };
  const d = { own: { coolRooms: cool }, entityList: { garageDoor: {} }, room: [], surroundings: { weather: 'weather.home' }, roomGroups: rooms.map((id) => ({ id, nameLabel: id, temp: 'sensor.' + id, light: [], room: [id] })) };
  const store = { value: structuredClone(saved) }, h = { states: S, entities: {}, devices: {}, connected: true, language: 'en', config: config[u] };
  const k = { isAdmin: () => true, getAttribute: () => null, _config: {}, _data: d, _entRoom: () => null, _roomGroup: {}, _hass: h, _scen: {}, _doors: { 'binary_sensor.window': 'outdoor' }, _readOut: async () => structuredClone(store.value),
    _others: async (key, change, form) => { const v = form(structuredClone(store.value)); change(v); return (store.value = JSON.parse(JSON.stringify(form.persist(v)))); } };
  const fields = {}, said = [], m = Object.assign(Object.create(ok), { k, h, X: extra, rad: { querySelector: (q) => fields[/name="(.+?)"/.exec(q)?.[1]] || null }, notify: (x) => said.push(x), update() {}, draw() {} });
  const form = (changes = {}) => {
    m.html_ = extra.formHtml(m);
    for (const [, name, value] of m.html_.matchAll(/<input[^>]*name="([^"]+)"[^>]*value="([^"]*)"/g)) fields[name] = { value, focus() {}, labels: [{ firstChild: { textContent: name } }], closest: () => null };
    for (const [n, v] of Object.entries(changes)) fields[n].value = v;
    return { elements: Object.assign(Object.values(fields), fields) };
  };
  return { m, h, store, said, fields, form, list: () => m.verification(h), warned: () => m.verification(h).map((p) => p.keyName).sort() };
}
const ROOMS = { hall: 15.9, kitchen: 16, bedroom: 21, sauna: 28.1, attic: 28, cellar: 5 };

test('the same home in °C and °F gives the same warnings', async () => {
  const want = ['binary_sensor.window', 'kallt:cellar', 'kallt:hall', 'varmt:sauna'];
  for (const [u, own] of [['C', 'C'], ['F', 'F'], ['F', 'C'], ['C', 'F']]) { const p = home(u, ROOMS, { own }); await p.m.readLimits(); assert.deepEqual(p.warned(), want, u + own); }
  for (const u of ['C', 'F']) for (const outside of [4.9, 5, 21]) { const p = home(u, ROOMS, { outside }); await p.m.readLimits(); assert.equal(/outside/.test(p.list().find((x) => x.ent === 'binary_sensor.window').cat), outside < 5, u + outside); }
  const p = home('F', ROOMS); await p.m.readLimits(); const cold = p.list().find((x) => x.keyName === 'kallt:cellar'); assert.equal(cold.text, 'Cold: cellar 41°'); assert.equal(cold.cat, 'below 61°');
  const c = home('C', ROOMS); await c.m.readLimits(); const same = c.list().find((x) => x.keyName === 'kallt:cellar'); assert.equal(same.text, 'Cold: cellar 5°'); assert.equal(same.cat, 'below 16°');
});

test('limits saved before mean the same, and new ones are saved in the unit of the home', async () => {
  const saved = { battery: 20, tmin: 18, tmax: 25, coolRooms: { '-': { cellar: 4 } } };
  for (const u of ['C', 'F']) { const p = home(u, { hall: 17.9, kitchen: 18, bedroom: 25.2, cellar: 5 }, { saved }); await p.m.readLimits(); assert.deepEqual(p.warned(), ['binary_sensor.window', 'kallt:hall', 'varmt:bedroom'], u); }
  const p = home('F', ROOMS, { saved }); await p.m.readLimits(); p.warned(); p.form(); assert.deepEqual([p.fields.tmin.value, p.fields.tmax.value, p.fields['cool:cellar'].value], ['64', '77', '39.2']);
  assert.match(p.m.html_, /Cold inside below \(°F\)<input name="tmin"[^>]*min="41" max="72"/); assert.match(p.m.html_, /Cold below \(°F\), 32–86\./);
  await extra.saveLimits(p.m, p.form({ battery: '30' })); assert.deepEqual([p.store.value.battery, p.store.value.tmin, p.store.value.tmax, p.store.value.tempUnit], [30, 64.4, 77, '°F']); assert.deepEqual(p.store.value.coolRooms, { '-': { cellar: 39.2 } });
  assert.deepEqual([p.m.g.tmin, p.m.g.tmax], [18, 25]);   // a limit nobody touched is still what it was
  p.warned(); await extra.saveLimits(p.m, p.form({ tmin: '60', 'cool:hall': '50' })); assert.equal(p.store.value.tmin, 60); assert.deepEqual(p.store.value.coolRooms, { '-': { cellar: 39.2, hall: 50 } });
  const later = home('F', ROOMS, { saved: p.store.value }); await later.m.readLimits(); assert.equal(U.fromC(later.h, later.m.g.tmin), 60); later.form(); assert.equal(later.fields.tmin.value, '60');
  const moved = home('C', ROOMS, { saved: { ...STANDARD, tmin: 59, tmax: 77, tempUnit: '°F' } }); await moved.m.readLimits(); assert.deepEqual([moved.m.g.tmin, moved.m.g.tmax], [15, 25]);
  await p.m.save((v) => { v.hiddenOnes = ['x']; }, ''); assert.equal(p.store.value.tmin, 60);   // hiding something changes no limit
  for (const bad of ['16', '73']) { const b = home('F', ROOMS); await b.m.readLimits(); await extra.saveLimits(b.m, b.form({ tmin: bad })); assert.deepEqual(b.store.value, {}); assert.match(b.said.at(-1), /41.*72/); }
  const std = home('F', ROOMS, { saved }); await std.m.readLimits(); const f = std.form(); std.m.std = STANDARD; extra.standard(std.m, STANDARD); await extra.saveLimits(std.m, f); assert.deepEqual([std.m.g.tmin, std.m.g.tmax], [16, 28]);
});

test('a home with °C saves exactly what it did before', async () => {
  const p = home('C', ROOMS); await p.m.readLimits(); await extra.saveLimits(p.m, p.form({ tmin: '17', 'cool:cellar': '6,5' }));
  assert.deepEqual(p.store.value, { battery: 15, minutes: 30, moisture: 70, tmin: 17, tmax: 28, hiddenOnes: [], hiddenOnesTo: {}, coolRooms: { '-': { cellar: 6.5 } } });
});

test('frost, the word for the weather and the forecast', async () => {
  const { weatherState } = await from('weather-state.js'), { info } = await from('quick-weather.js'), { forecastLine } = await from('idle-row.js');
  assert.equal(weatherState('cloudy', { temperature: 30, temperature_unit: '°F' }).frost, true); assert.equal(weatherState('cloudy', { temperature: 30 }).frost, false); assert.equal(weatherState('cloudy', { temperature: -1 }).frost, true);
  for (const [u, temperature] of [['F', 30], ['C', -1]]) { const w = info({ config: config[u], states: { 'weather.x': { state: 'cloudy', attributes: { temperature, temperature_unit: '°' + u } } } }); assert.deepEqual([w.temp, w.frost], [temperature, true]); }
  assert.equal(info({ config: config.F, states: { 'weather.x': { state: 'cloudy', attributes: { temperature: 0, temperature_unit: '°C' } } } }).temp, 32);
  const day = new Date(2026, 0, 5, 8), list = [{ datetime: day.toISOString(), temperature: 0, templow: -10 }], line = forecastLine(list, day, (x) => U.tempHome({ config: config.F }, { attributes: { temperature_unit: '°C' } }, x));
  assert.deepEqual([line.high, line.low], [32, 14]); assert.deepEqual([forecastLine(list, day).high, forecastLine(list, day).low], [0, -10]);
});

test('the rooms are told in the unit of the home', async () => {
  const { roomFacts } = await from('room-facts.js'), { roomSources, roomDay } = await from('room-day.js'), { temperature } = await from('dashboard-state.js'), { readHeating, heatingRows } = await from('system/heat-view.js');
  const h = { config: config.F, language: 'en', areas: { a: { area_id: 'a' } }, devices: {}, entities: { 'sensor.a': { entity_id: 'sensor.a', area_id: 'a' } }, states: { 'sensor.a': { entity_id: 'sensor.a', state: '20', attributes: { device_class: 'temperature', unit_of_measurement: '°C' }, last_changed: new Date(0).toISOString() }, 'climate.a': { state: 'heat', attributes: { current_temperature: 70, temperature: 72 } } } };
  assert.deepEqual([roomFacts(h, 'a').temperature.value, roomFacts(h, 'a').temperature.unit], [68, '°F']);
  const day = roomDay(new Map([['sensor.a', [{ t: 1000, s: '20' }, { t: 2000, s: '25' }]]]), roomSources(h, 'a'), 0, 3000); assert.deepEqual([day.temperature.low.value, day.temperature.high.value, day.temperature.unit], [68, 77, '°F']);
  assert.equal(temperature(h, { entity: 'sensor.a' }), '68°'); assert.equal(temperature(h, { entity: 'climate.a' }), '70°');
  const v = readHeating(h, { sources: [], parts: { supply: [{ id: 'sensor.a' }], thermostats: [{ id: 'climate.a' }] } }); assert.equal(v.supply, 68);
  assert.ok(heatingRows(h, v, { number: (x) => String(x), power: String }).some((r) => /68°/.test(r.text)));
});

const SYDNEY = { config: { unit_system: metric, latitude: -33.9, longitude: 151.2 } }, HOME = { config: config.C };
test('south of the equator the seasons are half a year away', async () => {
  assert.deepEqual([1, 6, 7, 12].map((m) => U.northMonth(SYDNEY, null, m)), [7, 12, 1, 6]); assert.deepEqual([1, 6, 7, 12].map((m) => U.northMonth(HOME, null, m)), [1, 6, 7, 12]);
  for (const nowhere of [null, {}, { config: {} }, { config: { latitude: 0, longitude: 0 } }]) assert.equal(U.south(nowhere), false);
  assert.equal(U.south(HOME, { surroundings: { geo: { lat: -34, lon: 151 } } }), true); assert.equal(U.south(SYDNEY, { surroundings: { geo: { lat: 60, lon: 15 } } }), false);   // the place in the drawing goes first
  const rest = (h, chosen, m) => U.mowRest(h, chosen, null, new Date(2026, m - 1, 10)), all = (h, chosen) => Array.from({ length: 12 }, (_, i) => i + 1).filter((m) => rest(h, chosen, m));
  assert.deepEqual(all(HOME), [1, 2, 3, 11, 12]); assert.deepEqual(all(SYDNEY), [5, 6, 7, 8, 9]); assert.deepEqual(all(SYDNEY, [4, 10]), [1, 2, 3, 11, 12]); assert.deepEqual(all(null, 'x'), [1, 2, 3, 11, 12]);   // what somebody has chosen counts everywhere
  const { hiddenNames } = await from('seasonal-objects.js'), data = { object: [{ n: 'parasol', season: 'summer' }, { n: 'skis', season: 'winter' }, { n: 'pool', season: [6, 8] }], seasonal: {} };
  assert.deepEqual([...hiddenNames(data, 7)], ['skis']); assert.deepEqual([...hiddenNames(data, 7, true)], ['parasol']); assert.deepEqual([...hiddenNames(data, 1, true)], ['skis', 'pool']);
  const { times, moods } = await from('quick-render.js'); assert.equal(times({ lat: -34, lon: 151 }).house, '2026-12-21T12:00'); assert.equal(times({ lat: 60, lon: 15 }).evening, '2026-12-11T19:00');
  assert.match(moods('house', { lat: -40, lon: 175 }).find(([m]) => m === 'dag-sno')[1], /^2026-06-11/);
});

test('a mower that is put away in July in Australia is no fault', async () => {
  const { robotState } = await from('home-state.js'), st = { 'lawn_mower.x': { state: 'error', attributes: {} } }, m = new Date().getMonth() + 1, chosen = [m, m];
  assert.equal(robotState(st, { mowSeason: chosen }, SYDNEY).error, true); assert.equal(robotState(st, { mowSeason: [m % 12 + 1, m % 12 + 1] }, SYDNEY), null);
  assert.equal(!!robotState(st, {}, SYDNEY), !U.mowRest(SYDNEY)); assert.equal(!!robotState(st, {}, HOME), !U.mowRest(HOME));
});

test('the words that change unit have it in them in English, so that every language pack can', () => {
  const src = ['idle-row', 'wall-panel', 'walk', 'room-names', 'mode-bar', 'weather', 'weather-layer', 'all-ok', 'climate', 'heat', 'dashboard-state', 'quick-card', 'devices3d', 'ui/statusrad', 'ui/styrpanel', 'ui/kurva'].map((f) => [f, readFileSync(new URL(W + f + '.js', import.meta.url), 'utf8')]);
  for (const [f, s] of src) {
    assert.ok(!/\/ ?3\.6|wind_speed_unit ===/.test(s), f + ' counts the wind itself');
    assert.ok(!/parseFloat\([^)]*g\.temp\]/.test(s), f + ' reads a thermometer without its unit');
  }
});
