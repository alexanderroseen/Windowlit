// The example home has the sun, the season and the weather of the moment and of the place where it is looked at.
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.self ??= globalThis; globalThis.location ??= new URL('http://ha.example:8123/'); globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {}, key: () => null, length: 0 };
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), from = (f) => import(new URL(f, W).href);
const { demoSource } = await from('datasource/demo.js'), D = await from('datasource/demo-weather.js'), { sunMode } = await from('fn/sun.js'), { sunAt } = await from('fn/themes.js'), { raised } = await from('fn/idle-flag.js'), { asNew } = await from('fn/old-words.js');
const metric = { temperature: '°C', wind_speed: 'm/s', length: 'km', pressure: 'Pa' }, miles = { temperature: '°F', wind_speed: 'mph', length: 'mi', pressure: 'psi' };
const PLACES = { Stockholm: { latitude: 59.3, longitude: 18.1, unit_system: metric }, Sydney: { latitude: -33.9, longitude: 151.2, unit_system: metric }, Phoenix: { latitude: 33.4, longitude: -112.1, unit_system: miles } };
const home = (n) => asNew(JSON.parse(readFileSync(new URL(`demo_homes/${n}.json`, W), 'utf8')));
/** What f sees in the example home when the clock says so. */
async function at(place, time, f, opt = {}) { mock.timers.enable({ apis: ['Date'], now: time }); try { const s = await demoSource({ plan: await home(opt.name || 'show-home'), planName: 'x', language: 'en', permanent: false, home: place, ...opt }); return await f(s.hass, s); } finally { mock.timers.reset(); } }
const hour = (p, month, h) => Date.UTC(2026, month, 15, h) - p.longitude / 15 * 36e5;   // by the sun of the place
const celsius = (s, v = Number(s.state)) => (s.attributes.unit_of_measurement === '°F' || s.attributes.temperature_unit === '°F' ? (v - 32) / 1.8 : v);

test('four seasons, day and night at three places: the sun, the thermometer, the weather and the solar panels say the same', async () => {
  for (const [name, p] of Object.entries(PLACES)) {
    const warm = {}; for (const month of [0, 3, 6, 9]) for (const h of [0, 12]) await at(p, hour(p, month, h), (hass) => {
      const sun = hass.states['sun.sun'], w = hass.states['weather.demo_home'], out = hass.states['sensor.demo_outdoor_temperature'], solar = Number(hass.states['sensor.demo_solar_power'].state), real = sunMode(new Date(), p.latitude, p.longitude), why = `${name} ${month + 1} ${h}`;
      assert.ok(Math.abs(sun.attributes.elevation - real.elev) < 0.01, why); assert.equal(sun.state, h ? 'above_horizon' : 'below_horizon', why); assert.equal(solar > 0, !!h, why + solar);
      assert.ok(Math.abs(celsius(out) - celsius(w, w.attributes.temperature)) < 0.6, why); assert.notEqual(w.state, h ? 'clear-night' : 'sunny', why); if (w.state === 'snowy') assert.ok(celsius(out) <= 1.3, why);
      const next = [sun.attributes.next_rising, sun.attributes.next_setting].map(Date.parse); assert.ok(next.every((t) => t > Date.now() && t < Date.now() + 864e5 + 6e5), why); assert.equal(next[0] < next[1], !h, why);
      for (const t of next) assert.ok(Math.abs(sunMode(new Date(t), p.latitude, p.longitude).elev + 0.833) < 0.02, why); assert.equal(sunAt(hass, Date.now()), h ? 'up' : 'down', why); assert.equal(raised(hass, new Date()), !!h, why);
      if (h) warm[month] = celsius(out);
    });
    const south = p.latitude < 0; assert.ok(south ? warm[0] > warm[6] + 5 : warm[6] > warm[0] + 5, name + JSON.stringify(warm));
  }
});

test('where the sun does not rise for weeks the next time is weeks ahead, and at midsummer it does not set', async () => {
  const tromso = { latitude: 69.6, longitude: 19, unit_system: metric };
  await at(tromso, Date.UTC(2026, 11, 20, 11), (h) => { const s = h.states['sun.sun']; assert.equal(s.state, 'below_horizon'); const up = Date.parse(s.attributes.next_rising); assert.ok(up > Date.UTC(2027, 0, 10) && up < Date.UTC(2027, 0, 20), s.attributes.next_rising); assert.equal(sunAt(h, Date.now()), 'always down'); assert.equal(h.states['sensor.demo_solar_power'].state, '0'); });
  await at(tromso, Date.UTC(2026, 5, 21, 23), (h) => { assert.equal(h.states['sun.sun'].state, 'above_horizon'); assert.equal(sunAt(h, Date.now()), 'always up'); });
  await at({ latitude: 0.1, longitude: 100, unit_system: metric }, Date.UTC(2026, 5, 21, 5), (h) => assert.equal(h.states['sun.sun'].state, 'above_horizon'));
});

test('the hours before, now and the forecast are one weather, in the units of the home', async () => {
  for (const p of Object.values(PLACES)) await at(p, hour(p, 1, 15) + 20 * 6e4, async (h) => {
    const w = 'weather.demo_home', o = 'sensor.demo_outdoor_temperature', start_time = new Date(Date.now() - 864e5).toISOString(), log = await h.callWS({ type: 'history/history_during_period', start_time, entity_ids: [w, o], no_attributes: false });
    assert.ok(log[w].length >= 24 && log[o].length === log[w].length); const last = log[w].at(-1); assert.equal(last.s, h.states[w].state); assert.equal(last.a.temperature_unit, h.states[w].attributes.temperature_unit); assert.ok(Math.abs(Number(log[o].at(-1).s) - Number(h.states[o].state)) < 1.2);
    for (const list of Object.values(log)) list.forEach((x, i) => assert.ok(x.lu * 1000 <= Date.now() && (!i || x.lu > list[i - 1].lu)));
    const ask = async (type) => (await h.callWS({ type: 'call_service', domain: 'weather', service: 'get_forecasts', service_data: { type }, target: { entity_id: w }, return_response: true })).response[w].forecast, days = await ask('daily'), hours = await ask('hourly');
    assert.equal(days.length, 7); assert.equal(hours.length, 48); assert.equal(new Date(days[0].datetime).toDateString(), new Date().toDateString()); assert.ok(days.every((d) => d.temperature >= d.templow && d.condition !== 'clear-night'));
    const now = h.states[w].attributes.temperature; assert.ok(now >= days[0].templow - 1 && now <= days[0].temperature + 1, `${now} ${JSON.stringify(days[0])}`); assert.ok(Math.abs(hours[0].temperature - now) < 3);
    const stat = (await h.callWS({ type: 'recorder/statistics_during_period', start_time, statistic_ids: [o] }))[o]; assert.ok(stat.length >= 22); assert.ok(Math.abs(stat.at(-1).mean - Number(h.states[o].state)) < 3);
  });
});

test('what somebody has chosen for a picture or a test stays, also when the home gets other measures', async () => {
  await at(PLACES.Stockholm, hour(PLACES.Stockholm, 0, 0), (h, s) => {
    s.assignSun(25, 180); s.assignWeather('rainy', { temperature: 21 }); s.assign('sensor.demo_outdoor_temperature', '21.5'); s.measures({ ...PLACES.Stockholm, currency: 'NOK' }); const st = s.hass.states;
    assert.deepEqual([st['sun.sun'].state, st['sun.sun'].attributes], ['above_horizon', { elevation: 25, azimuth: 180 }]); assert.deepEqual([st['weather.demo_home'].state, st['weather.demo_home'].attributes.temperature, st['sensor.demo_outdoor_temperature'].state], ['rainy', 21, '21.5']);
  });
  await at(PLACES.Stockholm, hour(PLACES.Stockholm, 5, 12), (h) => { assert.equal(h.states['sun.sun'].state, 'below_horizon'); assert.ok(h.states['sun.sun'].attributes.elevation > -8 && !h.states['sun.sun'].attributes.next_setting); }, { dusk: true });
});

test('it goes on while somebody looks, and stops when nobody does', async () => {
  mock.timers.enable({ apis: ['Date', 'setInterval'], now: hour(PLACES.Stockholm, 2, 17) }); try {
    const s = await demoSource({ plan: await home('show-home'), planName: 'x', language: 'en', permanent: false, home: PLACES.Stockholm }), seen = []; const stop = s.listen((h) => seen.push(h.states['sun.sun'].state)); assert.equal(s.hass.states['sun.sun'].state, 'above_horizon');
    mock.timers.tick(3 * 36e5); assert.equal(seen.length, 36); assert.equal(seen.at(-1), 'below_horizon'); assert.equal(s.hass.states['sensor.demo_solar_power'].state, '0'); stop(); mock.timers.tick(36e5); assert.equal(seen.length, 36);
  } finally { mock.timers.reset(); }
});

test('a home that says nothing about where it is has day by the clock of the screen, and the battery never jumps at midnight', async () => {
  const c = D.clockPlace(); for (const h of [0, 12]) { const t = new Date(2026, 2, 20, h, 30).getTime(); assert.equal(sunMode(new Date(t), c.latitude, c.longitude).elev > 0, h === 12); }
  assert.deepEqual(D.nearClock(c), c); const far = { latitude: 50, longitude: c.longitude > 0 ? c.longitude - 120 : c.longitude + 120 }; assert.deepEqual(D.nearClock(far), { ...c, latitude: 50 });
  for (const n of ['flat-2-rooms', 'villa-1-storey']) await at(undefined, new Date(2026, 2, 20, 12, 30).getTime(), (h) => assert.equal(h.states['sun.sun'].state, 'above_horizon'), { name: n });
  for (let d = 1; d < 20; d++) { const level = (t) => at(PLACES.Stockholm, t, (h) => Number(h.states['sensor.demo_battery_level'].state)), midnight = new Date(2026, 3, d).getTime(); assert.ok(Math.abs(await level(midnight - 6e4) - await level(midnight + 6e4)) <= 1); }
});

test('most days are fair, and it rains or snows now and then', () => {
  const seen = {}; for (let h = 0; h < 8760; h++) { const s = D.weatherAt(Date.UTC(2026, 0, 1, h), PLACES.Stockholm).state; seen[s] = (seen[s] || 0) + 1 / 87.6; }
  assert.ok(seen.sunny + seen['clear-night'] + seen.partlycloudy > 60 && seen.rainy > 2 && seen.snowy > 0.5 && seen.rainy + seen.snowy < 15, JSON.stringify(seen));
});
