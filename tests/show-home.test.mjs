// The show home can be chosen everywhere an example home is offered, and it knows what electricity costs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const C = new URL('../custom_components/windowlit/', import.meta.url), W = new URL('www/windowlit/', C), read = (f, base = C) => fs.readFileSync(new URL(f, base), 'utf8');
globalThis.localStorage ??= { getItem: () => null, setItem() {}, key: () => null, length: 0 };
const { demoSource } = await import(new URL('datasource/demo.js', W)), { electricityNow } = await import(new URL('fn/system/day.js', W)), { priceHours } = await import(new URL('fn/system/price-list.js', W));
const plan = JSON.parse(read('demo_homes/show-home.json', W));

test('the show home is offered in the settings, in the sidebar and in the guides', () => {
  const homes = read('options.py').match(/^HOMES = \((.*)\)$/m)[1].match(/[a-z0-9-]+/g).filter((x) => x !== 'automatic' && x !== 'mqtt');
  assert.ok(homes.includes('show-home'));   // the Swedish file is not part of the published package
  for (const f of ['strings.json', 'translations/en.json', 'translations/sv.json'].filter((x) => x !== 'translations/sv.json' || fs.existsSync(new URL(x, C)))) for (const h of homes) assert.match(read(f), new RegExp(`"${h}": "[^"]+"`), `${h} in ${f}`);
  for (const h of homes) { assert.ok(read('panel.js', W).includes(`"${h}"`), h); assert.ok(fs.existsSync(new URL(`demo_homes/${h}.json`, W)), h); assert.ok(read('../../DEMO.md').includes('`' + h + '`'), h); assert.equal(read(`../../demo_homes/${h}.json`), read(`demo_homes/${h}.json`, W), h); }
});

test('the show home has a price for every hour of today and tomorrow, and a meter with a day behind it', async () => {
  const s = await demoSource({ plan, planName: 'show-home', language: 'en', permanent: false, guest: true }), h = s.hass, p = h.states['sensor.demo_electricity_price'];
  for (const f of ['today', 'tomorrow']) assert.ok(priceHours(null, p, f).length >= 23, f);
  const now = priceHours(null, p).find((x) => x.t <= Date.now() && Date.now() < x.to); assert.equal(Number(p.state), now.v);
  const e = await electricityNow(h); assert.equal(e.price, 'sensor.demo_electricity_price'); assert.equal(e.from, 'guess');
  const done = e.day.hours.filter((x) => x.to <= Date.now()); assert.ok(done.every((x) => x.v > 0.2 && x.v < 4 && x.price > 0)); assert.ok(e.day.yesterday.every((x) => x.v > 0.2 && x.cost > 0));
  const { normSystem } = await import(new URL('fn/system/contract.js', W)), sys = normSystem(await h.callWS({ type: 'frontend/get_system_data', key: 'sg_system' }).then((x) => x.value ?? x)).modules;
  for (const id of ['energy', 'heat']) { assert.equal(sys[id]?.reply, 'ja', id); for (const x of Object.values(sys[id].bindings).flat()) assert.ok(h.states[x.e], x.e); }
  const watts = (id) => Number(h.states[id].state); assert.ok(watts('sensor.demo_house_power_meter') > watts('sensor.demo_car_charger_power') * 1000, 'no appliance draws more than the whole home');
  assert.ok(!Object.keys(p.attributes).some((k) => k.startsWith('$')) && !Object.values(h.states).some((x) => Object.keys(x.attributes).some((k) => k.startsWith('$'))));
});

test('every door, window and room with a sensor has the thing in the home, on a wall and connected', () => {
  const at = (type) => plan.furniture.filter((f) => f.type === type), sensors = (end) => plan.devices.map((d) => d[0]).filter((e) => e.endsWith(end)).sort(), ents = (type) => at(type).map((f) => f.entity).sort();
  assert.deepEqual(ents('doorSensor'), sensors('_contact')); assert.equal(at('doorSensor').length, 5); assert.deepEqual(ents('motionSensor'), sensors('_motion')); assert.equal(at('motionSensor').length, 4);
  for (const f of at('doorSensor')) {
    const o = plan.openings.find((x) => x.ent === f.entity), w = plan.wallList.find((x) => x.id === o.wall), l = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), u = [(w.b[0] - w.a[0]) / l, (w.b[1] - w.a[1]) / l], v = [f.x - w.a[0], f.z - w.a[1]], along = Math.abs(v[0] * u[0] + v[1] * u[1] - o.pos), out = Math.abs(v[0] * u[1] - v[1] * u[0]), up = f.y - (w.storey || 0) * 2.8;
    assert.ok(Math.abs(out - w.t / 2) < 0.03, `${f.name}: ${out} from the middle of the wall`); const beside = along - o.width / 2, above = up - (o.sill || 0) - (o.height || 2.1); assert.ok((beside > 0 && beside < 0.15 && above < 0) || (beside < 0 && above >= 0 && above < 0.15), `${f.name}: ${beside} beside, ${above} above`);
  }
});
test('a bus goes past the show home: its departures belong to the route, and a route drawn again keeps them', async t => {
  const prior = process.env.TZ;
  t.after(() => { if (prior === undefined) delete process.env.TZ; else process.env.TZ = prior; });
  process.env.TZ = 'Europe/Stockholm';
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-10-25T01:03:00Z') });
  const s = await demoSource({ plan, planName: 'show-home', language: 'en', permanent: false, guest: true }), h = s.hass, v = await h.callWS({ type: 'frontend/get_system_data', key: 'sg_buss' }).then((x) => x.value ?? x);
  assert.deepEqual(v, plan.bus); assert.ok(v.route[v.hold]);
  const a = h.states[v.sensor].attributes; assert.equal(a.upcoming.length, 3); assert.ok(a.upcoming.every((x) => Date.parse(x.scheduled_time) > Date.now() - 60000)); assert.ok(!('$departure_about_min' in a));
  const bus = (await import(new URL('fn/bus.js', W))).default, about = { ...bus, k: { _data: {}, _config: {}, _drawNow() {} }, teardown() {}, buildSurroundings() {}, text() {}, awake() {} };
  about.assign(v); assert.equal(about.o.sensor, v.sensor); assert.equal(about.departures(h).length, 3);
  const bare = { ...about, sig: undefined }; bare.assign({ route: v.route, hold: 1 }); assert.equal(bare.departures(h), null);   // a route without a sensor shows no departures, as before
});

test("the current demo rate agrees with the hourly graph in a quarter-offset zone", async t => {
  const prior = process.env.TZ;
  try {
    process.env.TZ = "Asia/Kathmandu";
    t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2024-02-29T05:30Z") });
    const demo = await demoSource({ plan, planName: "show-home", language: "en", permanent: false, guest: true });
    const p = demo.hass.states["sensor.demo_electricity_price"];
    const list = priceHours(null, p);
    const current = list.find(x => x.t <= Date.now() && Date.now() < x.to);
    assert.equal(current.v, Number(p.state));
    for (const q of p.attributes.raw_today) assert.equal(Date.parse(q.start) % 3600000, 0);
  } finally { if (prior === undefined) delete process.env.TZ; else process.env.TZ = prior; }
});
