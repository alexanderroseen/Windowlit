// After a restart of Home Assistant every state has the time of the restart. That is not when the window was opened.
import test from 'node:test';
import assert from 'node:assert/strict';
const W = '../custom_components/windowlit/www/windowlit/fn/', { changedAt } = await import(W + 'restart-time.js'), { homeStatus } = await import(W + 'home-status.js');
const NOW = Date.parse('2026-12-24T14:00:00Z'), at = (min) => new Date(NOW - min * 6e4).toISOString();
const home = (doors, filler = 6) => ({ language: 'en', entities: {}, devices: {}, connection: {}, states: Object.fromEntries([...doors.map(([e, m]) => [e, { entity_id: e, state: 'on', last_changed: at(m), attributes: { device_class: 'window', friendly_name: e.slice(14) } }]), ...Array.from({ length: filler }, (_, i) => [`sensor.f${i}`, { entity_id: `sensor.f${i}`, state: '1', last_changed: at(120), attributes: {} }])]) });
const under = (h) => homeStatus(h, {}, NOW).find((s) => s.id === 'sakert').under;

test('a window that has been open since before the restart has no time, one that was opened after it has', () => {
  assert.equal(under(home([['binary_sensor.kitchen', 120]])), ''); assert.match(under(home([['binary_sensor.kitchen', 30]])), /^since \d/);
  assert.equal(under(home([['binary_sensor.kitchen', 120], ['binary_sensor.hall', 30]])), '', 'the oldest is not known, so it is not said to be the newer one');
  assert.match(under(home([['binary_sensor.kitchen', 60], ['binary_sensor.hall', 30]])), /^oldest since/);
});
test('the start is found again after a minute, and a missing state has no time', () => {
  const h = home([['binary_sensor.kitchen', 30]]); assert.equal(changedAt(h, 'binary_sensor.kitchen', NOW), NOW - 30 * 6e4); assert.equal(changedAt(h, 'binary_sensor.gone', NOW), 0);
  for (const e in h.states) h.states[e] = { ...h.states[e], last_changed: at(1) };   // restarted a minute ago
  assert.equal(changedAt(h, 'binary_sensor.kitchen', NOW + 61e3), 0);
});
