import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
process.env.TZ = 'Europe/Stockholm';
globalThis.self ??= globalThis;
const FN = path.join(path.dirname(fileURLToPath(import.meta.url)), '../custom_components/windowlit/www/windowlit/fn/');
const { actionFor, callFor, remindChoices, addReminder, readReminders, holding } = await import('../custom_components/windowlit/www/windowlit/fn/house-feed.js');
const { upcoming, whenText, cheapWindowPane } = await import('../custom_components/windowlit/www/windowlit/fn/ui/kommande.js');

const T = (s) => new Date(s).getTime(), iso = (s) => new Date(s).toISOString();                // local time in Stockholm
const home = (states, more = {}) => ({ states: Object.fromEntries(Object.entries(states).map(([id, [state, attributes = {}]]) => [id, { state, attributes }])), connected: true, ...more });
const door = (state = 'unlocked', a = {}) => ({ 'lock.front': [state, { friendly_name: 'Front door', ...a }] });
const gate = (state = 'open', f = 3) => ({ 'cover.g': [state, { friendly_name: 'Garage', device_class: 'garage', supported_features: f }] });
const ROW = { keyName: 'lock.front', ent: 'lock.front', order: 1, text: 'Unlocked: Front door', t: iso('2026-12-23T12:00:00') };

test('an unlocked door gives Lock, and nothing is sent without a confirmation', () => {
  const h = home(door()), x = actionFor(h, 'lock.front');
  assert.equal(x.label, 'Lock'); assert.equal(x.question, 'Lock Front door?'); assert.equal(actionFor(h, 'lock.front', 'The front').question, 'Lock The front?');
  for (const c of [undefined, false, null, 1, 'true', {}]) assert.deepEqual(callFor(h, x, c), { call: null, why: 'confirm' });
  assert.deepEqual(callFor(h, x, true), { call: { domain: 'lock', service: 'lock', data: { entity_id: 'lock.front' } }, why: '' });
  for (const s of ['locked', 'jammed', 'unavailable', 'locking']) assert.deepEqual(callFor(home(door(s)), x, true), { call: null, why: 'changed' }, s);
  assert.deepEqual(callFor(home(door(), { connected: false }), x, true), { call: null, why: 'changed' }); assert.deepEqual(callFor(h, null, true), { call: null, why: 'changed' });
});

test('locks with a code, jammed locks and gates that cannot be closed have no button', () => {
  const act = (o) => (actionFor(home(o), Object.keys(o)[0]) || {}).id;
  assert.equal(act(door('open')), 'lock'); assert.equal(act(door('unlocked', { code_format: '^\\d{4}$' })), undefined); assert.equal(act(door('jammed')), undefined);
  assert.equal(act(gate()), 'close'); assert.equal(act(gate('open', 1)), undefined); assert.equal(act(gate('closed')), undefined);
  assert.equal(act({ 'binary_sensor.w': ['on', { device_class: 'window' }] }), undefined); assert.equal(actionFor(null, 'lock.front'), null);
  const h = home(gate()), a = actionFor(h, 'cover.g'); assert.equal(callFor(h, a).why, 'confirm'); assert.equal(callFor(h, a, true).call.service, 'close_cover');
});

test('nothing here can unlock, open or disarm', () => {
  const source = fs.readFileSync(path.join(FN, 'house-feed.js'), 'utf8') + fs.readFileSync(path.join(FN, 'ui/hand-rows.js'), 'utf8');
  assert.doesNotMatch(source, /["'](unlock|open_cover|open|toggle|alarm_disarm|open_valve)["']\s*[,:)}]\s*(p\.ent|data)/); assert.doesNotMatch(source, /"(unlock|open_cover|alarm_disarm)"/);
});

test('remind in an hour, this evening or tomorrow: only times still ahead, the soonest first', () => {
  const see = (when, item = ROW) => remindChoices(null, item, T(when)), ids = (when, item) => see(when, item).map((x) => x.id);
  assert.deepEqual(ids('2026-12-23T12:00:00'), ['hour', 'evening', 'tomorrow']); assert.deepEqual(ids('2026-12-23T17:30:00'), ['evening', 'hour', 'tomorrow']);
  assert.deepEqual(ids('2026-12-23T18:00:00'), ['hour', 'tomorrow']); assert.equal(see('2026-12-23T23:30:00')[0].at, T('2026-12-24T00:30:00'));
  assert.deepEqual(see('2026-12-24T01:00:00').map((x) => x.at), [T('2026-12-24T02:00:00'), T('2026-12-24T07:00:00')]);
  assert.deepEqual(ids('2026-12-23T12:00:00', { ...ROW, order: 0 }), []); assert.deepEqual(ids('2026-12-23T12:00:00', null), []);
  for (const [day, next] of [['2026-03-28', '2026-03-29'], ['2026-10-24', '2026-10-25']]) assert.equal(see(`${day}T20:00:00`).find((x) => x.id === 'tomorrow').at, T(`${next}T07:00:00`), 'the days that are not 24 hours');
});

test('a reminder rests across midnight, and ends when its time has come', () => {
  const late = T('2026-12-23T23:30:00'), h = home(door()), r = addReminder({}, ROW, 'hour', late), text = JSON.stringify(r), at = (when) => Object.keys(holding(h, readReminders(text, T(when)), [ROW]));
  assert.deepEqual(at('2026-12-23T23:59:59'), ['lock.front']); assert.deepEqual(at('2026-12-24T00:29:59'), ['lock.front']); assert.deepEqual(at('2026-12-24T00:30:00'), []);
  assert.equal(addReminder(r, ROW, 'tomorrow', late)['lock.front'].at, T('2026-12-24T07:00:00')); assert.equal(addReminder(r, ROW, 'evening', late), r, 'a choice that has passed changes nothing');
});

test('locked, unlocked again, silent, or an alarm: what happens to the reminder', () => {
  const now = T('2026-12-23T12:30:00'), r = addReminder({}, ROW, 'tomorrow', now), left = (h, items) => Object.keys(holding(h, r, items)).length;
  assert.equal(left(home(door()), [ROW]), 1);
  assert.equal(left(home(door('locked')), []), 0, 'solved'); assert.equal(left(home(door()), [{ ...ROW, t: iso('2026-12-23T12:31:00') }]), 0, 'unlocked again');
  assert.equal(left(home(door('unavailable')), []), 1, 'silent is not solved'); assert.equal(left(home({}), []), 1); assert.equal(left(home(door('locked'), { connected: false }), []), 1);
  assert.equal(left(home(door('locked')), null), 1, 'the list has not been made yet'); assert.equal(left(home(door('locked'), { timeTravel: 1 }), []), 1);
  assert.equal(left(home(door()), [{ ...ROW, order: 0 }]), 0, 'an alarm never rests'); assert.equal(left(home(door()), [{ ...ROW, t: '' }]), 1, 'not known since when');
  const slow = addReminder({}, ROW, 'hour', T('2026-12-23T11:59:30')); assert.equal(Object.keys(holding(home(door()), slow, [ROW])).length, 1, 'the clock of the screen is behind');
});

test('reminders stored before there were choices still work', () => {
  const now = T('2026-12-23T12:30:00'), old = JSON.stringify({ 'lock.front': T('2026-12-23T13:00:00'), 'tant:hall': T('2026-12-23T13:10:00'), 'cover.g': T('2026-12-23T12:00:00') }), r = readReminders(old, now);
  assert.deepEqual(r, { 'lock.front': { at: T('2026-12-23T13:00:00'), set: T('2026-12-23T12:00:00'), ent: 'lock.front' }, 'tant:hall': { at: T('2026-12-23T13:10:00'), set: T('2026-12-23T12:10:00'), ent: null } });
  assert.deepEqual(Object.keys(holding(home(door()), r, [ROW, { keyName: 'tant:hall', order: 3 }])), ['lock.front', 'tant:hall']);
  for (const x of ['', null, 'x', '[]', '[1]', '1', 'null', '{"a":null,"b":"x","c":{"at":"1"}}']) assert.deepEqual(readReminders(x, now), {}, String(x));
});

test('it can be loaded without THREE, and pulls in only the language', () => {
  const seen = new Set(), walk = (f) => { if (seen.has(f)) return; seen.add(f); for (const m of fs.readFileSync(f, 'utf8').matchAll(/^(?:import|export)\s[^;]*?from\s*["'](\.[^"']+)["']/gm)) walk(path.resolve(path.dirname(f), m[1])); };
  walk(path.join(FN, 'house-feed.js')); assert.deepEqual([...seen].filter((f) => /three|overview\.js/.test(f)), []);
  assert.deepEqual([...fs.readFileSync(path.join(FN, 'house-feed.js'), 'utf8').matchAll(/from "([^"]+)"/g)].map((m) => m[1]), ['./lang.js', './night-hours.js', './code-rule.js']);
});

test('prices that are not published, or empty, are not free electricity', () => {
  const now = T('2026-12-23T19:00:00'), hours = (day, v, n = 24) => Array.from({ length: n }, (_, i) => ({ start: new Date(T(day + 'T00:00:00') + i * 3600e3).toISOString(), value: typeof v === 'function' ? v(i) : v }));
  const see = (today, tomorrow, a = {}) => cheapWindowPane({ attributes: { raw_today: today, raw_tomorrow: tomorrow, ...a } }, now), today = hours('2026-12-23', 1);
  for (const v of [null, undefined, '']) assert.equal(see(today, hours('2026-12-24', (i) => (i > 1 && i < 9 ? v : 1))), null, String(v));
  assert.equal(see(today, hours('2026-12-24', 0.1), { tomorrow_valid: false }), null); assert.equal(see(null, null), null);
  const real = see(today, hours('2026-12-24', (i) => (i > 1 && i < 5 ? 0 : 1))); assert.equal(real.t, T('2026-12-24T02:00:00'), 'an hour that really costs nothing counts');
});

test('a whole day in a calendar is "tomorrow", never "tomorrow 00:00"', () => {
  const now = new Date(2026, 11, 23, 23, 0).getTime(), cal = (all_day, start_time) => ({ language: 'en', states: { 'calendar.holidays': { state: 'off', attributes: { message: 'Christmas Eve', all_day, start_time } } } });
  const whole = cal(true, '2026-12-24 00:00:00'), [a] = upcoming(whole, null, now), clock = cal(false, '2026-12-24 09:30:00'), [b] = upcoming(clock, null, now);
  assert.equal(a.allDay, true); assert.equal(whenText(whole, a, now), 'tomorrow');
  assert.equal(b.allDay, undefined); assert.match(whenText(clock, b, now), /^tomorrow 0?9[.:]30/);
});

test('the next backup and the sun\'s own sensors are not something that is coming up', () => {
  const now = Date.parse('2026-12-24T01:00:00Z'), at = (n) => new Date(now + n * 3600e3).toISOString(), s = (n, friendly_name) => ({ state: at(n), attributes: { device_class: 'timestamp', friendly_name } });
  const states = { 'sensor.backup_next': s(3, 'Backup'), 'sensor.renamed': s(4, 'My backup'), 'sensor.sun_next_dawn': s(6, 'Dawn'), 'sensor.washer_end': s(2, 'Washer done') };
  const h = { states, entities: { 'sensor.renamed': { platform: 'backup' }, 'sensor.washer_end': { platform: 'home_connect' } } };
  assert.deepEqual(upcoming(h, null, now).map((x) => x.ent), ['sensor.washer_end']);
});
