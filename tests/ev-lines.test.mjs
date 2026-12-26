/* The electric car: which appliance is a charger, which car stands at it, how full it is, and the two lines that are drawn. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
globalThis.self ??= globalThis; globalThis.location ??= { search: '' };
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url);
const { isCharger, levelOf, sessionOf, carsOf, charging } = await import(new URL('fn/system/ev-find.js', W));
const { carLines, linesFor, geometry } = await import(new URL('fn/energy-lines.js', W));
const at = (x, z, y = 1) => ({ x, y, z });
/** rows: [entity, device, state, attributes, platform] */
const home = (rows, names = {}) => ({ states: Object.fromEntries(rows.map(([e, , state, attributes = {}]) => [e, { entity_id: e, state, attributes }])), entities: Object.fromEntries(rows.map(([e, d, , , platform = 'x']) => [e, { entity_id: e, device_id: d, platform }])), devices: Object.fromEntries(rows.map(([, d]) => [d, { id: d, name: names[d] || d }])) });
const KW = { device_class: 'power', unit_of_measurement: 'kW' }, PCT = { device_class: 'battery', unit_of_measurement: '%' };

test('a charger is known by the thing in the drawing, its integration or its name', () => {
  const called = (n, platform, items) => isCharger(home([['sensor.p', 'd', '7', { ...KW, friendly_name: n }, platform]], { d: n }), { id: 'sensor.p', nameLabel: n }, items);
  for (const n of ['Wallbox', 'EV charger', 'Car charger', 'Laddbox', 'Elbilsladdare', 'Billaddare effekt', 'Ladestation', 'Laadpaal garage', 'Borne de recharge', 'Cargador del coche', 'Tesla Wall Connector', 'Charging station']) assert.ok(called(n), n);
  for (const n of ['Washing machine', 'Phone charger', 'Robot charging station', 'Telefonladdare', 'Elcykel laddning', 'Battery charger', 'Dishwasher', 'Billy lamp']) assert.ok(!called(n), n);
  assert.ok(called('Garage', 'easee')); assert.ok(!called('Garage', 'shelly')); assert.ok(called('Outlet 3', 'shelly', [{ id: 'a', type: 'evCharger', ent: 'sensor.p' }]));
});
test('the battery of the car is not the 12 V battery, the key or the level to charge to', () => {
  const h = home([['sensor.ex_12v_battery', 'c', '91', PCT], ['sensor.ex_target_battery', 'c', '80', PCT], ['sensor.ex_key_battery', 'c', '40', PCT], ['sensor.ex_battery', 'c', '62', PCT]]);
  assert.deepEqual(levelOf(h, 'c'), { id: 'sensor.ex_battery', v: 62 });
  assert.equal(levelOf(home([['sensor.b', 'c', 'unavailable', PCT]]), 'c'), null); assert.equal(levelOf(h, null), null);
});
test('what has been charged this time is told in kWh, and the meter of a lifetime is not that', () => {
  const E = (u) => ({ device_class: 'energy', unit_of_measurement: u });
  assert.equal(sessionOf(home([['sensor.box_total', 'b', '4120', E('kWh')], ['sensor.box_session_energy', 'b', '12400', E('Wh')]]), 'b').kwh, 12.4);
  assert.equal(sessionOf(home([['sensor.box_total', 'b', '4120', E('kWh')]]), 'b'), null);
});
test('a car that is away has no line, and a phone is never a car', () => {
  const rows = (s) => [['device_tracker.car', 'c', s], ['sensor.car_battery', 'c', '62', PCT], ['sensor.phone_battery', 'p', '11', PCT, 'mobile_app']], items = [{ id: 'fm1', type: 'suvCar', ent: 'device_tracker.car' }], place = () => at(3, 0);
  assert.equal(carsOf(home(rows('home')), items, place)[0].level.v, 62); assert.deepEqual(carsOf(home(rows('not_home')), items, place), []);
  assert.equal(carsOf(home(rows('unavailable')), items, place).length, 1, 'a tracker that says nothing does not take the car away');
  assert.equal(carsOf(home(rows('home')), [{ id: 'fm1', type: 'suvCar', ent: '' }], place)[0].level, null, 'not connected and no integration for cars: nothing is claimed');
  assert.deepEqual(carsOf(home([]), [{ id: 'b', type: 'electricBicycle' }], place), []);
});
test('the only car of an integration for cars is the only car in the drawing, but two are not guessed at', () => {
  const car = (d, v) => [`sensor.${d}_battery`, d, v, PCT, 'volvo'], one = [{ id: 'a', type: 'car' }], place = () => at(3, 0);
  assert.equal(carsOf(home([car('x', '55')]), one, place)[0].level.v, 55); assert.equal(carsOf(home([car('x', '55'), car('y', '20')]), one, place)[0].level, null);
  assert.equal(carsOf(home([car('x', '55')]), [...one, { id: 'b', type: 'car' }], place)[0].level, null);
});
test('only a charger that charges, and each car at one charger: the nearest', () => {
  const h = home([['sensor.a', 'a', '7', KW], ['sensor.b', 'b', '3', KW], ['sensor.c', 'c', '0.004', KW]], { a: 'Wallbox A', b: 'Wallbox B', c: 'Wallbox C' }), P = { 'sensor.a': at(0, 0), 'sensor.b': at(5, 0), 'sensor.c': at(9, 0) };
  const apps = [['sensor.a', 7000], ['sensor.b', 3000], ['sensor.c', 4]].map(([id, w]) => ({ id, w, nameLabel: id })), cars = [{ key: 'near b', p: at(6, 0) }, { key: 'near a', p: at(1, 0) }, { key: 'in the street', p: at(60, 0) }];
  assert.deepEqual(charging(h, apps, { cars, place: (id) => P[id] }).map((c) => [c.x.id, c.car.key]), [['sensor.a', 'near a'], ['sensor.b', 'near b']]);
  assert.equal(charging(h, apps, { cars: [cars[2]], place: (id) => P[id] })[0].car, null);
});
const words = { name: 'Car', level: (n) => n + ' %', added: (n) => n + ' kWh added' };
const card = (car) => ({ _data: { planItems: { fmc: { type: 'suvCar', m: [463, 198, 175], entity: 'device_tracker.car' } } }, _fmStorage: {}, _itemsBox: () => (car ? { min: at(8, 0, 0), max: at(10, 4, 1.7) } : null) });
const H = home([['sensor.w', 'w', '7.4', KW], ['device_tracker.car', 'c', 'home'], ['sensor.car_battery', 'c', '62', PCT]], { w: 'Wallbox', c: 'Our car' }), apps = [{ id: 'sensor.w', w: 7400, nameLabel: 'Wallbox' }], place = (id) => (id === 'sensor.w' ? at(6, 0) : null);
test('the electricity runs from the meter to the charger and on to the car, with one sign at the car', () => {
  const l = carLines(card(true), H, apps, place, at(0, 0), words); assert.deepEqual(l.map((x) => x.kind), ['charger', 'car']);
  assert.equal(l[0].tag, null); assert.equal(l[1].tag[0], 'Our car'); assert.match(l[1].tag[1], /^62 % · 7.4 kW$/);
  geometry(l, at(0, 0), () => { throw new Error('the car has its own colour'); }); const ends = (p) => [p[0], p.at(-1)].map((q) => q.map((v) => Math.round(v * 10) / 10));
  assert.deepEqual(ends(l[0].path), [[0, 1, 0], [6, 1, 0]]); assert.deepEqual(ends(l[1].path), [[6, 1, 0], [9, 1.7, 2]]);
});
test('no car to be seen: the sign stands at the charger; a meter beside the charger has no line to it', () => {
  const l = carLines(card(false), H, apps, place, at(0, 0), words); assert.deepEqual(l.map((x) => [x.kind, x.tag[0]]), [['charger', 'Wallbox']]);
  assert.deepEqual(carLines(card(true), H, apps, place, at(6.2, 0), words).map((x) => x.kind), ['car']); assert.deepEqual(carLines(card(true), H, apps, place, null, words), []);
  assert.deepEqual(carLines(card(true), H, [{ ...apps[0], w: 6 }], place, at(0, 0), words), [], 'a charger that waits is an appliance like the others');
});
test('the charger is not among the six others as well, and the words are looked up when the lines are', async () => {
  assert.equal(linesFor(apps, place, at(0, 0)).length, 1); const s = await readFile(new URL('fn/energy.js', W), 'utf8');
  assert.match(s, /linesFor\(this\.appliances\.filter\(\(x\) => !own\.has\(x\.id\)\)/); assert.doesNotMatch(s, /import[^\n]*ev-find/);
});
