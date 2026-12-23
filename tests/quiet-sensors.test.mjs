import test from 'node:test';
import assert from 'node:assert/strict';

/* A broken door or window sensor: it waits a quarter of an hour, is called by its name, and an administrator can silence it until it answers. */
globalThis.self ??= globalThis; globalThis.location ||= { search: '', hash: '', pathname: '/' };
const base = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url);
const { homeStatus } = await import(new URL('home-status.js', base)), { summary } = await import(new URL('quick-model.js', base)), { warnSheet, warnable } = await import(new URL('quick-warnings.js', base)), { houseFeed } = await import(new URL('house-feed.js', base)).catch(() => ({}));
const Q = await import(new URL('quiet-sensors.js', base)).catch(() => ({ Quiet: class { has() { return false; } } }));
const NOW = Date.parse('2026-12-23T12:00:00Z'), MIN = 60e3, ago = (min) => new Date(NOW - min * MIN).toISOString();
const row = (state, min, name, device_class = 'door') => ({ state, last_changed: ago(min), attributes: { device_class, friendly_name: name } });
const home = (states, more = {}) => ({ language: 'en', user: { is_admin: true }, states: { 'lock.front': { state: 'locked', last_changed: ago(900), attributes: { friendly_name: 'Front lock' } }, 'binary_sensor.hall': row('off', 900, 'Hall door'), ...states }, ...more });
const safe = (h, c = {}) => homeStatus(h, c, NOW)[1];
const quietWith = (map) => Object.assign(new Q.Quiet(), { map });

test('a sensor that has been silent for less than a quarter of an hour is not told about, and nothing is promised', () => {
  const h = home({ 'binary_sensor.patio': row('unavailable', 14, 'Patio door') }), s = safe(h);
  assert.equal(s.mute, 0); assert.equal(s.text, 'Nothing is open among those that respond'); assert.doesNotMatch(s.under, /Patio|not responding/); assert.notEqual(s.level, 'ok');
  assert.match(summary(homeStatus(h, {}, NOW).slice(0, 2), 'All calm'), /^Nothing is open among those that respond/);
});
test('after a quarter of an hour the sensor is named, and the row can be pressed', () => {
  const h = home({ 'binary_sensor.patio': row('unavailable', 16, 'Patio door') }), s = safe(h);
  assert.equal(s.mute, 1); assert.match(s.under, /Patio door is not responding/); assert.equal(s.text, 'Nothing is open among those that respond'); assert.ok(warnable(s)); assert.equal(summary([s], 'All calm'), null);
  const two = safe(home({ 'binary_sensor.patio': row('unavailable', 16, 'Patio door'), 'binary_sensor.win': row('unknown', 60, 'Window', 'window') })); assert.match(two.under, /2 sensors not responding/);
});
test('only an administrator gets the button, one for each sensor, and never for a lock', () => {
  const states = { 'binary_sensor.patio': row('unavailable', 60, 'Patio door'), 'lock.back': { state: 'unavailable', last_changed: ago(60), attributes: { friendly_name: 'Back lock' } } };
  const h = home(states), html = warnSheet(h, safe(h)); assert.equal((html.match(/Don't remind until it responds again/g) || []).length, 1); assert.match(html, /data-sheet="hush" data-e="binary_sensor\.patio"/); assert.match(html, /Back lock/);
  const guest = home(states, { user: { is_admin: false } }), g = warnSheet(guest, safe(guest)); assert.doesNotMatch(g, /Don't remind/); assert.match(g, /Patio door/);
});
test('a silenced sensor stays as small text, everything is never said to be closed, and it can be reminded about again', () => {
  const h = home({ 'binary_sensor.patio': row('unavailable', 60, 'Patio door') }), s = safe(h, { quiet: quietWith({ 'binary_sensor.patio': NOW - 60 * MIN }) });
  assert.equal(s.mute, 0); assert.match(s.under, /1 silenced/); assert.doesNotMatch(s.under, /not responding/); assert.equal(s.text, 'Nothing is open among those that respond'); assert.equal(summary([s], 'All calm'), null);
  assert.match(warnSheet(h, s), /data-sheet="remind"[^>]*>Remind again</);
});
test('an open door is still told about when another sensor is silenced', () => {
  const s = safe(home({ 'binary_sensor.patio': row('unavailable', 60, 'Patio door'), 'binary_sensor.hall': row('on', 5, 'Hall door') }), { quiet: quietWith({ 'binary_sensor.patio': NOW - 60 * MIN }) });
  assert.equal(s.level, 'warning'); assert.match(s.text, /Hall door open/); assert.match(s.under, /1 silenced/);
});
test('sensors hidden in Home Assistant are not counted, unless they are chosen', () => {
  const h = home({ 'binary_sensor.patio': row('unavailable', 60, 'Patio door') }, { entities: { 'binary_sensor.patio': { hidden: true } } });
  assert.equal(safe(h).text, 'Everything is locked and closed'); assert.equal(safe(h).mute, 0); assert.equal(safe(h, { openings: ['binary_sensor.patio', 'binary_sensor.hall'] }).mute, 1);
});
test('the silence ends when the sensor answers, also when nobody saw it, but not at a restart', async () => {
  const at = NOW - 600 * MIN, e = 'binary_sensor.patio', asked = [], h = (state, min, log) => home({ [e]: row(state, min, 'Patio door') }, { callWS: async (m) => { asked.push(m); return { [e]: log }; } });
  const settle = () => new Promise((r) => setTimeout(r, 5));
  assert.equal(quietWith({ [e]: at }).has(h('off', 1, []), e), false);
  const same = quietWith({ [e]: at }); assert.equal(same.has(h('unavailable', 600, []), e), true); assert.equal(asked.length, 0);
  const restart = quietWith({ [e]: at }), r = h('unavailable', 30, [{ s: 'unavailable', lu: at / 1000 }, { s: 'unknown', lu: at / 1000 + 60 }]); restart.has(r, e); await settle(); assert.equal(restart.has(r, e), true); assert.equal(asked.length, 1);
  const back = quietWith({ [e]: at }), b = h('unavailable', 30, [{ s: 'unavailable', lu: at / 1000 }, { s: 'off', lu: at / 1000 + 60 }]); let told = 0; back.told.add(() => told++); back.has(b, e); await settle(); assert.equal(back.has(b, e), false); assert.equal(told, 1);
});
test('the choice is saved for the home, keeps the others, and an administrator\'s screen takes it away when the sensor answers', async () => {
  const saved = { value: { 'binary_sensor.other': 5 } }, e = 'binary_sensor.patio';
  const hass = (state, admin = true) => ({ ...home({ [e]: row(state, 60, 'Patio door') }), user: { is_admin: admin }, callWS: async (m) => { if (/read|get_system/.test(m.type)) return { exists: true, value: saved.value }; if (/write|set_system/.test(m.type)) { saved.value = m.value; return {}; } return {}; } });
  const q = new Q.Quiet(); await q.set(hass('unavailable'), e, true); assert.deepEqual(saved.value, { 'binary_sensor.other': 5, [e]: NOW - 60 * MIN });
  q.tidy(hass('off', false)); await new Promise((r) => setTimeout(r, 5)); assert.ok(saved.value[e]);
  q.tidy(hass('off')); await new Promise((r) => setTimeout(r, 5)); assert.deepEqual(saved.value, { 'binary_sensor.other': 5 });
});
