import test from 'node:test';
import assert from 'node:assert/strict';
import './dashboard-page.mjs';
const { default: bus } = await import('../custom_components/windowlit/www/windowlit/fn/bus.js');
const { CheckSheet } = await import('../custom_components/windowlit/www/windowlit/fn/mode-sheet.js');

function check(admin, config = {}, sensor, state, people = false) {
  const inner = document.createElement('div');
  inner.innerHTML = '<div class="ovrad" data-fn="atHome"></div><div class="ovrad" data-fn="bus"></div><div class="check-setup"></div>';
  inner.querySelector('[data-fn="atHome"]').dataset.people = String(people);
  const rad = inner.querySelector('[data-fn="bus"]');
  const h = { states: state ? { 'sensor.bus': { state, attributes: {} } } : {} };
  const k = { _hass: h, _config: config, _fn: {}, _scen: {}, _now: Date.now, isAdmin: () => admin, dataset: {} };
  const row = Object.assign(Object.create(bus), { k, rad, o: sensor && { sensor }, awake() {} });
  row.update(h);
  const sheet = new CheckSheet(k);
  sheet.setup(inner);
  return { rad, links: [...inner.querySelectorAll('a')].map(a => a.href) };
}

test('Only administrators get the missing settings at the end of Check', () => {
  for (const admin of [true, false]) {
    const empty = check(admin);
    assert.equal(empty.rad.hidden, true);
    assert.deepEqual(empty.links, admin ? ['/config/person', '/config/integrations'] : []);
    const full = check(admin, {}, 'sensor.bus', 'ready', true);
    assert.equal(full.rad.hidden, false);
    assert.deepEqual(full.links, []);
    assert.match(full.rad.textContent, /no more departures/);
  }
});

test('A timetable with nothing to say has no more departures, and is not silent', () => {
  const { rad } = check(true, { bus: 'sensor.bus' }, null, 'unknown');
  assert.match(rad.textContent, /no more departures/); assert.doesNotMatch(rad.textContent, /not responding/);
});

test('A silent bus remains visible for both accounts, even without a current state', () => {
  for (const admin of [true, false]) for (const state of [undefined, 'unavailable']) {
    const { rad, links } = check(admin, { bus: 'sensor.bus' }, null, state);
    assert.equal(rad.hidden, false);
    assert.match(rad.textContent, /Bus is not responding/);
    assert.deepEqual(links, admin ? ['/config/person'] : []);
  }
});
