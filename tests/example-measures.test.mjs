// The example homes in the units, the money and the place of the person who looks: the United States, Great Britain, Sweden and Australia. Without a home they are as they are written.
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
process.env.TZ = 'Europe/Stockholm';   // an example home that says no place follows the clock of the screen: here it is the one in Sweden, wherever the test is run
globalThis.self ??= globalThis; globalThis.location ??= new URL('http://ha.example:8123/'); globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {}, key: () => null, length: 0 };
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), from = (f) => import(new URL(f, W).href);
const { demoSource } = await from('datasource/demo.js'), D = await from('datasource/demo-units.js'), U = await from('fn/home-units.js'), { asNew } = await from('fn/old-words.js');
const { sunGeo, sunMode, sunFullDay } = await from('fn/sun.js'), { electricityNow, priceUnit } = await from('fn/system/day.js'), { buildHouseEverything } = await from('fn/planbuild.js'), { begin, exampleSource } = await from('fn/example-home.js');
const metric = { temperature: '°C', wind_speed: 'm/s', length: 'km', pressure: 'Pa' }, miles = { temperature: '°F', wind_speed: 'mph', length: 'mi', pressure: 'psi' };
const LANDS = {
  US: { country: 'US', currency: 'USD', unit_system: miles, latitude: 41.88, longitude: -87.63, time_zone: 'America/Chicago' },
  GB: { country: 'GB', currency: 'GBP', unit_system: metric, latitude: 51.51, longitude: -0.13, time_zone: 'Europe/London' },
  SE: { country: 'SE', currency: 'SEK', unit_system: metric, latitude: 59.33, longitude: 18.07, time_zone: 'Europe/Stockholm' },
  AU: { country: 'AU', currency: 'AUD', unit_system: metric, latitude: -37.81, longitude: 144.96, time_zone: 'Australia/Melbourne' },
};
const HOMES = ['show-home', 'villa-1-storey', 'flat-2-rooms', 'flat-two-levels'], plan = async (n) => asNew(JSON.parse(readFileSync(new URL(`demo_homes/${n}.json`, W), 'utf8')));
const NOON = new Date(2026, 6, 15, 12, 20).getTime();
/** The source of an example home at noon in July, always the same. */
async function at(home, name = 'show-home', time = NOON, language = 'en') { mock.timers.enable({ apis: ['Date'], now: time }); try { const s = await demoSource({ plan: await plan(name), planName: name, language, permanent: false, home }); return { s, h: s.hass }; } finally { mock.timers.reset(); } }
const near = (a, b, by, why) => assert.ok(Math.abs(a - b) <= by, `${why || ''} ${a} is not ${b}`);

test('in the United States every temperature, wind and pressure is counted, not only its sign', async () => {
  for (const n of HOMES) {
    const { h } = await at(LANDS.US, n), { h: was } = await at({ ...LANDS.US, unit_system: metric }, n); let temps = 0; assert.equal(U.tempUnit(h), '°F'); assert.equal(U.windUnit(h), 'mph');
    for (const [id, s] of Object.entries(h.states)) {
      const a = s.attributes, b = was.states[id].attributes; assert.ok(!/°C|km\/h|hPa/.test(JSON.stringify(a)), `${n} ${id} ${JSON.stringify(a)}`);
      if (b.unit_of_measurement === '°C') { temps++; assert.equal(a.unit_of_measurement, '°F'); near(Number(s.state), Number(was.states[id].state) * 1.8 + 32, 0.051, id); }
      if (id.startsWith('climate.')) for (const k of ['temperature', 'current_temperature']) { near(a[k], b[k] * 1.8 + 32, 0.5, id); assert.ok(Number.isInteger(a[k])); }
    }
    assert.ok(temps >= 3, n);
  }
  const w = (await at(LANDS.US)).h.states['weather.demo_home'].attributes, c = (await at({ ...LANDS.US, unit_system: metric })).h.states['weather.demo_home'].attributes; assert.deepEqual([c.temperature_unit, c.wind_speed_unit, c.pressure_unit, w.temperature_unit, w.wind_speed_unit, w.pressure_unit], ['°C', 'km/h', 'hPa', '°F', 'mph', 'inHg']);
  assert.equal(w.temperature, Math.round(c.temperature * 1.8 + 32)); near(w.wind_speed, c.wind_speed / 1.609, 0.06); near(w.pressure, c.pressure * 0.02953, 0.006); assert.deepEqual([w.humidity, w.wind_bearing, w.cloud_coverage], [c.humidity, c.wind_bearing, c.cloud_coverage]);
});

test('a thermostat is turned in the unit of the home, and the weather of yesterday is told in it', async () => {
  const { s, h } = await at(LANDS.US), id = 'climate.demo_living_room_heat_pump'; assert.equal(h.states[id].attributes.temperature, 72);
  await h.callService('climate', 'set_temperature', { entity_id: id, temperature: 68 }); assert.equal(s.hass.states[id].attributes.temperature, 68); assert.equal(s.hass.states[id].attributes.hvac_action, 'idle');
  const log = async (home) => { const { h } = await at(home); return (await h.callWS({ type: 'history/history_during_period', start_time: new Date(Date.now() - 864e5).toISOString(), entity_ids: ['weather.demo_home'], no_attributes: false }))['weather.demo_home'].map((x) => [x.s, x.a.temperature, x.a.wind_speed]); };
  const us = await log(LANDS.US), c = await log({ ...LANDS.US, unit_system: metric }); assert.ok(us.length >= 24); assert.deepEqual(us.map((x) => x[0]), c.map((x) => x[0]), 'no snow for being told in °F'); us.forEach((x, i) => { assert.equal(x[1], Math.round(c[i][1] * 1.8 + 32)); near(x[2], c[i][2] / 1.609, 0.06); });
});

test('electricity costs what it does in the money of the home, in every hour and in the history, and EUR in money nobody has a price for', async () => {
  const level = { US: ['USD', 0.05, 0.5], GB: ['GBP', 0.08, 0.7], SE: ['SEK', 0.4, 4], AU: ['AUD', 0.1, 0.9], TR: ['EUR', 0.05, 0.5] }, id = 'sensor.demo_electricity_price';
  for (const [land, [money, low, high]] of Object.entries(level)) {
    const { h } = await at(LANDS[land] || { currency: 'TRY', unit_system: metric }, 'show-home', Date.now()), p = h.states[id]; assert.equal(p.attributes.unit_of_measurement, money + '/kWh'); assert.equal(h.config.currency, money);
    const all = [Number(p.state), ...p.attributes.raw_today.map((x) => x.value), ...p.attributes.raw_tomorrow.map((x) => x.value)]; assert.ok(all.length >= 47 && all.every((v) => v >= low && v <= high), land + all);
    assert.deepEqual(priceUnit(h, p), { by: 1, unit: money }); const e = await electricityNow(h); assert.equal(e.day.costUnit, money); const l = e.day.yesterday.filter((x) => x.price != null); assert.ok(l.length > 20 && l.every((x) => x.price >= low && x.price <= high && x.cost > 0), land);
  }
  assert.equal(D.moneyOf({ currency: 'toString' }), 'EUR');
  // About as much as in the example, counted at the exchange rates of 2026, roughly: nobody sees a price ten times too high.
  const rate = { SEK: 11, NOK: 11.6, DKK: 7.5, ISK: 145, GBP: 0.86, CHF: 0.94, PLN: 4.3, CZK: 24.5, HUF: 390, RON: 5.1, UAH: 49, USD: 1.16, CAD: 1.6, AUD: 1.75, NZD: 2, JPY: 178, KRW: 1680, SGD: 1.5, THB: 37.5, INR: 103, ILS: 3.8, ZAR: 20, BRL: 6.2 };
  for (const [m, r] of Object.entries(rate)) { assert.equal(D.moneyOf({ currency: m }), m); const eur = D.priceIn(m, 0.18) / r; assert.ok(eur > 0.06 && eur < 0.36, `${m} ${eur}`); }
});

test('Sweden is as it was: the same numbers and units in every example home, but for kronor, the sun over the roof and the weather 80 km away', async () => {
  for (const n of HOMES) for (const language of ['sv', 'en']) {
    const { h } = await at(LANDS.SE, n, NOON, language), { h: was } = await at(null, n, NOON, language), sun = Object.keys(was.states).filter((e) => /solar_power|battery_level|battery_power|grid_power/.test(e));
    assert.deepEqual(Object.keys(h.states), Object.keys(was.states));
    for (const id of Object.keys(was.states)) {
      const strip = (s) => ({ ...s, last_changed: 0, last_updated: 0, attributes: { ...s.attributes } }), a = strip(h.states[id]), b = strip(was.states[id]); if (id === 'sensor.demo_electricity_price') continue;
      if (sun.includes(id)) { near(Number(a.state), Number(b.state), 150, id); assert.deepEqual(a.attributes, b.attributes); }
      else if (id === 'sun.sun') { assert.equal(a.state, b.state); near(a.attributes.elevation, b.attributes.elevation, 1.5); near(a.attributes.azimuth, b.attributes.azimuth, 8); }
      else if (id === 'sensor.demo_outdoor_temperature') { near(Number(a.state), Number(b.state), 0.8); assert.deepEqual(a.attributes, b.attributes); }
      else if (id === 'weather.demo_home') { near(a.attributes.temperature, b.attributes.temperature, 0.8); near(a.attributes.humidity, b.attributes.humidity, 2); assert.deepEqual({ ...a, attributes: { ...a.attributes, temperature: 0, humidity: 0 } }, { ...b, attributes: { ...b.attributes, temperature: 0, humidity: 0 } }); }
      else assert.deepEqual(a, b, id);
    }
    assert.equal(U.tempUnit(h), '°C'); assert.equal(U.windUnit(h), 'm/s'); assert.equal(U.south(h), false); assert.equal(h.config.country, 'SE');
  }
});

test('Great Britain reads °C and pounds, as Home Assistant gives them there', async () => {
  const { h } = await at(LANDS.GB); assert.equal(U.tempUnit(h), '°C'); assert.equal(h.states['sensor.demo_kitchen_temperature'].state, '22.0'); assert.equal(h.states['weather.demo_home'].attributes.wind_speed_unit, 'km/h'); assert.equal(h.config.currency, 'GBP');
  const kmh = h.states['weather.demo_home'].attributes, mph = (await at({ ...LANDS.GB, unit_system: { ...metric, wind_speed: 'mph' } })).h.states['weather.demo_home'].attributes; assert.deepEqual([mph.wind_speed_unit, mph.temperature, mph.temperature_unit], ['mph', kmh.temperature, '°C']); near(mph.wind_speed, kmh.wind_speed / 1.609, 0.06);
});

const house = async (s) => { const c = s.hass.config || {}; return buildHouseEverything(await s.readOut('sg_planritning'), { lat: c.latitude, lon: c.longitude, neighbourhood: await s.readOut('sg_grannskap') }); };
test('July in Melbourne is winter: a low sun in the north, short days, winter for the lawn, and little from the solar panels', async () => {
  const noon = (land, month) => Date.UTC(2026, month, 15, 12) - LANDS[land].longitude / 15 * 36e5;   // the middle of the day there
  const seen = {}; for (const land of ['AU', 'SE', 'US']) {
    const { s, h } = await at(LANDS[land], 'show-home', noon(land, 6)), data = await house(s), g = sunGeo(data, h); near(g.lat, LANDS[land].latitude, 0.051); near(g.lon, LANDS[land].longitude, 0.051);
    let top = { elev: -90 }; for (let m = 0; m < 1440; m += 5) { const p = sunMode(new Date(Date.UTC(2026, 6, 15, 0, m)), g.lat, g.lon); if (p.elev > top.elev) top = p; }
    const light = [...Array(288).keys()].filter((i) => sunMode(new Date(Date.UTC(2026, 6, 15, 0, i * 5)), g.lat, g.lon).elev > -0.833).length / 12;
    seen[land] = { top, light, south: U.south(h, data), month: U.northMonth(h, data, 7), watts: Number(h.states['sensor.demo_solar_power'].state), rest: U.mowRest(h, null, data, new Date(2026, 6, 15)) };
  }
  const { AU, SE, US } = seen; near(AU.top.elev, 90 - 37.8 - 21.5, 1); assert.ok(AU.top.az < 10 || AU.top.az > 350, 'in the north'); near(SE.top.az, 180, 3); near(US.top.az, 180, 3); assert.ok(AU.light < 10.2 && SE.light > 17);
  assert.deepEqual([AU.south, AU.month, AU.rest], [true, 1, true]); assert.deepEqual([SE.south, SE.month, SE.rest], [false, 7, false]); assert.ok(AU.watts > 500 && AU.watts < SE.watts * 0.7, `${AU.watts} ${SE.watts}`);
  const { h } = await at(LANDS.AU, 'show-home', noon('AU', 0)), { h: se } = await at(LANDS.SE, 'show-home', noon('SE', 0)); assert.ok(Number(h.states['sensor.demo_solar_power'].state) > 4 * Number(se.states['sensor.demo_solar_power'].state), 'and January is summer');
  const flat = await at(LANDS.AU, 'flat-2-rooms'); assert.equal(U.south(flat.h, await house(flat.s)), true, 'a flat without a street as well'); assert.ok(sunFullDay(new Date(NOON), -37.8, 145).max < 35);
});

test('the street and the neighbours come along to the other side of the earth, just as far away', async () => {
  for (const n of ['show-home', 'villa-1-storey']) {
    const was = (await house((await at(null, n)).s)).surroundings;
    for (const land of Object.keys(LANDS)) { const now = (await house((await at(LANDS[land], n)).s)).surroundings; assert.equal(now.neighbours.length, was.neighbours.length); assert.ok(was.neighbours.length > 2); for (const [i, b] of was.neighbours.entries()) for (const [j, v] of b.parts[0].slice(0, 4).entries()) near(now.neighbours[i].parts[0][j], v, 0.06, `${n} ${land} ${b.id}`); assert.equal(now.roads.length, was.roads.length); for (const [i, r] of was.roads.entries()) r.p.forEach((q, j) => q.forEach((v, k) => near(now.roads[i].p[j][k], v, 0.06, `${n} ${land}`))); }
  }
});

test('the example never knows where the home is closer than about ten kilometres, nor its name', async () => {
  const home = { ...LANDS.US, latitude: 41 + 0.878113, longitude: -87 - 0.629799, location_name: 'Ours', internal_url: 'http://home.invalid', components: ['x'] }, { s, h } = await at(home);
  assert.deepEqual(Object.keys(h.config).sort(), ['country', 'currency', 'latitude', 'longitude', 'time_zone', 'unit_system']); assert.deepEqual([h.config.latitude, h.config.longitude], [41.9, -87.6]); assert.deepEqual((await s.readOut('sg_grannskap')).at, [41.9, -87.6]);
});

test('the first home of an installation: shown in its own measures, and changed when they are', async () => {
  const live = { states: {}, language: 'en', config: LANDS.US, connection: {}, user: { is_admin: true }, callWS: async () => ({}) }, card = { _hass: live, _hassLive: live, isAdmin: () => true,
    assignSource(k) { this._sourceOf?.(); this._sourceObj = k; this._sourceOf = k?.listen ? k.listen((h) => { this.hass = h; }) : null; if (k?.hass) this.hass = k.hass; }, set hass(h) { if (this._example?.hears(h)) return; if (this._sourceObj && h !== this._sourceObj.hass) return; this._hassLive = this._hass = h; } };
  await begin(card, await plan('show-home')); const t = () => card._hass.states['sensor.demo_kitchen_temperature']; assert.equal(U.tempUnit(card._hass), '°F'); assert.deepEqual([t().state, t().attributes.unit_of_measurement], ['71.6', '°F']);
  const before = card._hass; card.hass = { ...live, config: { ...LANDS.US, components: ['another'] } }; assert.equal(card._hass, before, 'nothing is drawn again when only something else in the home is new');
  card.hass = { ...live, config: { ...LANDS.US, unit_system: metric, currency: 'CAD' } }; assert.deepEqual([t().state, t().attributes.unit_of_measurement, card._hass.config.currency], ['22', '°C', 'CAD']); assert.equal(card._hass.states['climate.demo_living_room_heat_pump'].attributes.temperature, 22); assert.equal(card._hass.states['weather.demo_home'].attributes.wind_speed_unit, 'km/h'); assert.equal(card._hass, card._sourceObj.hass);
  const old = { hass: { states: {}, language: 'en', demo: true }, readOut() {}, writeTo() {}, follow() {}, canWriteTo() {}, listen() {} }; assert.equal(U.tempUnit(exampleSource(old, old, () => live).hass), '°F');
});

test('no name in an example home says its room twice', async () => {
  const { houseOutOfPlan } = await from('datasource/demo.js');
  for (const n of HOMES) { const p = await plan(n); for (const s of [...houseOutOfPlan(p, 'en').deviceList.deviceList.map((d) => d[2]), ...p.furniture.map((f) => f.name)]) assert.doesNotMatch(s, /\b(\w+) \1\b/i, n); }
});
