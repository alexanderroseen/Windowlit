import test from 'node:test';
import assert from 'node:assert/strict';
import './dashboard-page.mjs';
const { default: home } = await import('../custom_components/windowlit/www/windowlit/fn/home.js');
const state = (state, friendly_name) => ({ state, attributes: { friendly_name }, last_changed: new Date().toISOString() });

function check(states, config = {}, car_place, admin = false) {
  const h = { states, entities: {}, user: {} };
  const k = { _config: config, _data: { entityList: { car_place }, roomGroups: [] }, _scen: {}, _hass: h,
    shadowRoot: document.createElement('div'), dataset: { design: '2' }, isAdmin: () => admin };
  const row = Object.assign(Object.create(home), { k, rad: document.createElement('div'), glow() {} });
  row.update(h);
  return row.rad;
}

test('No empty Check row for either account and no fabricated person or car', () => {
  for (const admin of [true, false]) {
    const row = check({}, {}, undefined, admin);
    assert.equal(row.hidden, true);
    assert.equal(row.dataset.people, 'false');
    assert.equal(row.textContent, '');
  }
});

test('People, laundry and vehicles have separate rows and only admins see destinations', () => {
  for (const admin of [true, false]) {
    const row = check({ 'person.one': state('home', 'One'), 'sensor.washer': state('finished', 'Washer'),
      'device_tracker.vehicle': state('Work', 'Vehicle') }, { persons: [], done_ent: 'sensor.washer' }, 'device_tracker.vehicle', admin);
    assert.equal(row.dataset.people, 'true');
    assert.equal(row.querySelectorAll('[data-check]').length, 3);
    assert.match(row.querySelector('[data-check="people"]').textContent, /One is home/);
    assert.match(row.querySelector('[data-check="machines"]').textContent, /done/);
    const car = row.querySelector('[data-check="vehicles"]').textContent;
    assert.match(car, /The car: away/);
    assert.equal(car.includes('Work'), admin);
  }
});

test('Unavailable and missing selected sources stay visible without claiming anyone left', () => {
  const row = check({ 'person.one': state('unknown', 'One'), 'sensor.washer': state('unavailable', 'Washer') },
    { persons: ['person.one', 'person.two'], done_ent: 'sensor.washer' }, 'device_tracker.vehicle');
  assert.equal(row.hidden, false);
  assert.equal(row.dataset.people, 'true');
  assert.equal(row.textContent.match(/is not responding/g).length, 4);
  assert.doesNotMatch(row.textContent, /Nobody|away|No people/);
  const car = check({ 'device_tracker.vehicle': state('home', 'Vehicle') }, {}, 'device_tracker.vehicle');
  assert.equal(car.querySelector('[data-check="people"]'), null);
  assert.match(car.textContent, /The car: home/);
});

test('Check shows each bath with a thermostat on its own line', () => {
  const bath = (name) => ({state:'heat', attributes:{friendly_name:name, hvac_action:'heating', current_temperature:37, temperature:39}});
  const row = check({'climate.spa':bath('Hot tub'), 'water_heater.pool':bath('Pool'), 'lock.lid':state('locked','Spa lid')});
  assert.equal(row.querySelectorAll('[data-check="bath"]').length,2);
  assert.match(row.textContent,/Heating · 37 → 39 °C/);
  assert.doesNotMatch(row.textContent,/Spa lid/);
});
