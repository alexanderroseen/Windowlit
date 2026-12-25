// The show home can be chosen everywhere an example home is offered, and it knows what electricity costs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const C = new URL('../custom_components/windowlit/', import.meta.url), W = new URL('www/windowlit/', C), read = (f, base = C) => fs.readFileSync(new URL(f, base), 'utf8');
globalThis.localStorage ??= { getItem: () => null, setItem() {}, key: () => null, length: 0 };
const { demoSource } = await import(new URL('datasource/demo.js', W)), { electricityNow } = await import(new URL('fn/system/day.js', W)), { powerPriceHours } = await import(new URL('fn/ui/price-bars.js', W));
const plan = JSON.parse(read('demo_homes/show-home.json', W));

test('the show home is offered in the settings, in the sidebar and in the guides', () => {
  const homes = read('options.py').match(/^HOMES = \((.*)\)$/m)[1].match(/[a-z0-9-]+/g).filter((x) => x !== 'automatic' && x !== 'mqtt');
  assert.ok(homes.includes('show-home'));   // the Swedish file is not part of the published package
  for (const f of ['strings.json', 'translations/en.json', 'translations/sv.json'].filter((x) => x !== 'translations/sv.json' || fs.existsSync(new URL(x, C)))) for (const h of homes) assert.match(read(f), new RegExp(`"${h}": "[^"]+"`), `${h} in ${f}`);
  for (const h of homes) { assert.ok(read('panel.js', W).includes(`"${h}"`), h); assert.ok(fs.existsSync(new URL(`demo_homes/${h}.json`, W)), h); assert.ok(read('../../DEMO.md').includes('`' + h + '`'), h); assert.equal(read(`../../demo_homes/${h}.json`), read(`demo_homes/${h}.json`, W), h); }
});

test('the show home has a price for every hour of today and tomorrow, and a meter with a day behind it', async () => {
  const s = await demoSource({ plan, planName: 'show-home', language: 'en', permanent: false, guest: true }), h = s.hass, p = h.states['sensor.demo_electricity_price'];
  for (const f of ['raw_today', 'raw_tomorrow']) assert.ok(powerPriceHours(p, f).length >= 23, f);
  const now = powerPriceHours(p).find((x) => x.t <= Date.now() && Date.now() < x.to); assert.equal(Number(p.state), now.v);
  const e = await electricityNow(h); assert.equal(e.price, 'sensor.demo_electricity_price'); assert.equal(e.from, 'guess');
  const done = e.day.hours.filter((x) => x.to <= Date.now()); assert.ok(done.every((x) => x.v > 0.2 && x.v < 4 && x.price > 0)); assert.ok(e.day.yesterday.every((x) => x.v > 0.2 && x.cost > 0));
  const { normSystem } = await import(new URL('fn/system/contract.js', W)), sys = normSystem(await h.callWS({ type: 'frontend/get_system_data', key: 'sg_system' }).then((x) => x.value ?? x)).modules;
  for (const id of ['energy', 'heat']) { assert.equal(sys[id]?.reply, 'ja', id); for (const x of Object.values(sys[id].bindings).flat()) assert.ok(h.states[x.e], x.e); }
  const watts = (id) => Number(h.states[id].state); assert.ok(watts('sensor.demo_house_power_meter') > watts('sensor.demo_car_charger_power') * 1000, 'no appliance draws more than the whole home');
  assert.ok(!Object.keys(p.attributes).some((k) => k.startsWith('$')) && !Object.values(h.states).some((x) => Object.keys(x.attributes).some((k) => k.startsWith('$'))));
});

test('a bus goes past the show home: its departures belong to the route, and a route drawn again keeps them', async () => {
  const s = await demoSource({ plan, planName: 'show-home', language: 'en', permanent: false, guest: true }), h = s.hass, v = await h.callWS({ type: 'frontend/get_system_data', key: 'sg_buss' }).then((x) => x.value ?? x);
  assert.deepEqual(v, plan.bus); assert.ok(v.route[v.hold]);
  const a = h.states[v.sensor].attributes; assert.equal(a.upcoming.length, 3); assert.ok(a.upcoming.every((x) => Date.parse(x.scheduled_time) > Date.now() - 60000)); assert.ok(!('$departure_about_min' in a));
  const bus = (await import(new URL('fn/bus.js', W))).default, about = { ...bus, k: { _data: {}, _config: {}, _drawNow() {} }, teardown() {}, buildSurroundings() {}, text() {}, awake() {} };
  about.assign(v); assert.equal(about.o.sensor, v.sensor); assert.equal(about.departures(h).length, 3);
  const bare = { ...about, sig: undefined }; bare.assign({ route: v.route, hold: 1 }); assert.equal(bare.departures(h), null);   // a route without a sensor shows no departures, as before
});
