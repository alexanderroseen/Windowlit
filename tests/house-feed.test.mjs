import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
process.env.TZ = 'Europe/Stockholm';
globalThis.self ??= globalThis;
const FN = path.join(path.dirname(fileURLToPath(import.meta.url)), '../custom_components/windowlit/www/windowlit/fn/');
const { houseFeed, partOfDay, actionFor, callFor, remindChoices, addReminder, removeReminder, readForecast } = await import('../custom_components/windowlit/www/windowlit/fn/house-feed.js');

const T = (s) => new Date(s).getTime();                // local time in Stockholm
const iso = (s) => new Date(s).toISOString();
// things: [entity id, state, attributes, when it changed]
function home(things, more = {}) {
  const states = {}, entities = {};
  for (const [id, state, attributes = {}, changed = '2026-12-01T12:00:00'] of things) { states[id] = { state, attributes, last_changed: iso(changed), last_updated: iso(changed) }; entities[id] = {}; }
  return { states, entities, devices: {}, areas: {}, connected: true, ...more };
}
const feed = (things, when, o = {}) => houseFeed(Array.isArray(things) ? home(things) : things, { now: T(when), ...o });
const kinds = (l) => l.map((x) => x.kind), find = (l, kind) => l.find((x) => x.kind === kind);
const hours = (day, v, n = 24) => Array.from({ length: n }, (_, i) => ({ start: new Date(T(day + 'T00:00:00') + i * 3600e3).toISOString(), value: typeof v === 'function' ? v(i) : v }));
const sun = (rise, set) => ['sun.sun', 'below_horizon', { next_rising: iso(rise), next_setting: iso(set) }];
const door = (state = 'unlocked', a = {}, changed) => ['lock.front', state, { friendly_name: 'Front door', ...a }, changed];
const WASTE = { config: { waste_ent: 'sensor.bins' } }, bins = (state, a, changed) => ['sensor.bins', state, a, changed];
const EL = { config: { energy: { price: 'sensor.price' } } }, price = (today, tomorrow, a = {}) => ['sensor.price', '0.5', { unit_of_measurement: 'SEK/kWh', raw_today: today, raw_tomorrow: tomorrow, ...a }];

test('the parts of the day change on the hour, and the evening goes on past midnight when the night starts later', () => {
  const at = (h, c) => partOfDay(T(`2026-12-23T${h}:00`), c);
  assert.deepEqual(['04:59', '05:00', '09:59', '10:00', '16:59', '17:00', '21:59', '22:00', '00:00'].map((h) => at(h)), ['night', 'morning', 'morning', 'day', 'day', 'evening', 'evening', 'night', 'night']);
  assert.equal(at('00:30', { idle_nightFrom: 2, idle_nightTo: 5 }), 'evening');
  assert.equal(at('23:59', { idle_nightFrom: 0, idle_nightTo: 5 }), 'evening');
});

test('the morning shows bus, weather, bins and frost; the evening price, sunrise and what is open', () => {
  const things = [['weather.home', 'cloudy', { temperature: 0, temperature_unit: '°C' }], bins('2026-12-23', { type: 'Paper' }), price(hours('2026-12-23', 1), hours('2026-12-24', (i) => (i === 3 ? 0.2 : i === 17 ? 2 : 1))), ['binary_sensor.window', 'on', { device_class: 'window', friendly_name: 'Window' }]];
  const config = { ...WASTE.config, ...EL.config }, bus = [{ line: '15', time: new Date('2026-12-23T07:20:00') }];
  const forecast = [{ datetime: '2026-12-23T12:00:00', temperature: 3, templow: -2 }];
  const m = feed([...things, sun('2026-12-23T08:45:00', '2026-12-23T14:50:00')], '2026-12-23T07:00:00', { config, bus, walk: 5, forecast });
  assert.deepEqual(kinds(m.focus), ['bus', 'weather', 'waste', 'frost']);
  assert.equal(m.focus[0].note, 'leave by 07:15');
  assert.equal(m.focus[1].text, 'Overcast 0°'); assert.equal(m.focus[1].note, 'Today 3° / −2°');
  assert.equal(m.focus[2].text, 'Bin collection today: Paper');
  const e = feed([...things, sun('2026-12-24T08:45:00', '2026-12-24T14:51:00')], '2026-12-23T19:00:00', { config });
  assert.deepEqual(kinds(e.focus), ['open', 'price', 'sunrise']);
  assert.equal(e.focus[0].text, 'Window is open');
  assert.equal(e.focus[1].note, 'cheapest at 03:00, most expensive at 17:00');
  assert.equal(e.focus[2].days, 1);
  assert.deepEqual(e.silent, []);
});

test('midnight: the same bins, sunrise and prices are tomorrow before and today after', () => {
  const config = { ...WASTE.config, ...EL.config, idle_nightFrom: 2, idle_nightTo: 5 }, rise = sun('2026-12-24T08:45:00', '2026-12-24T14:51:00');
  const before = feed([bins('2026-12-24'), rise, price(hours('2026-12-23', 1), hours('2026-12-24', 2))], '2026-12-23T23:59:59', { config });
  // the price sensor has not turned its day yet; then it has
  for (const p of [price(hours('2026-12-23', 1), hours('2026-12-24', 2)), price(hours('2026-12-24', 2), [], { tomorrow_valid: false })]) {
    const after = feed([bins('2026-12-24'), rise, p], '2026-12-24T00:00:00', { config });
    for (const kind of ['waste', 'sunrise', 'price']) {
      assert.equal(find(before.focus, kind).days, 1, kind); assert.equal(find(after.focus, kind).days, 0, kind);
      assert.equal(find(before.focus, kind).key, find(after.focus, kind).key, kind);
    }
    assert.equal(find(after.focus, 'price').average, 2);
    assert.match(find(after.focus, 'waste').text, /today/);
  }
  assert.equal(before.next, T('2026-12-24T00:00:00'));
});

test('new year, and the two days that are not 24 hours', () => {
  assert.match(find(feed([bins('2027-01-01')], '2026-12-31T20:00:00', WASTE).focus, 'waste').text, /tomorrow/);
  for (const [day, next, n] of [['2026-03-28', '2026-03-29', 23], ['2026-10-24', '2026-10-25', 25]]) {
    const f = feed([bins(next), price(hours(day, 1), hours(next, 1, n))], `${day}T20:00:00`, { config: { ...WASTE.config, ...EL.config } });
    assert.equal(find(f.focus, 'waste').days, 1); assert.equal(find(f.focus, 'price').average, 1);
    assert.equal(remindChoices(null, { key: 'x' }, T(`${day}T20:00:00`)).find((x) => x.id === 'tomorrow').at, T(`${next}T07:00:00`));
  }
});

test('a weekend without collection says nothing from Friday evening to Sunday morning, and is not a source without an answer', () => {
  // 2026-12-18 is a Friday; the next collection is Monday the 21st
  const say = (when, state, a, changed) => { const f = feed([bins(state, a, changed)], when, WASTE); assert.deepEqual(f.silent, [], when); return find(f.focus, 'waste')?.text || ''; };
  for (const when of ['2026-12-18T19:00:00', '2026-12-19T07:00:00', '2026-12-19T19:00:00', '2026-12-20T07:00:00']) {
    assert.equal(say(when, '2026-12-21'), '', when);
    assert.equal(say(when, 'off', { start_time: '2026-12-21 00:00:00' }), '', when);
    assert.equal(say(when, String(21 - Number(when.slice(8, 10))), {}, when), '', when);
  }
  assert.match(say('2026-12-20T19:00:00', '2026-12-21'), /tomorrow/);
  assert.match(say('2026-12-21T07:00:00', '2026-12-21'), /today/);
  assert.match(say('2026-12-21T16:59:00', '2026-12-21'), /today/);
  assert.equal(say('2026-12-21T17:00:00', '2026-12-21'), '');
  assert.equal(say('2026-12-19T07:00:00', 'off'), '');       // a calendar with nothing in it
});

test('"tomorrow" and a number of days count from the day the sensor said it', () => {
  const said = '2026-12-20T18:00:00', text = (state, when) => find(feed([bins(state, {}, said)], when, WASTE).coming, 'waste')?.text || '';
  assert.match(text('tomorrow', '2026-12-20T20:00:00'), /tomorrow/);
  for (const state of ['tomorrow', '1', 'imorgon']) assert.match(text(state, '2026-12-21T00:05:00'), /today/, state);
  assert.equal(text('today', '2026-12-21T07:00:00'), '');
  const b = ['binary_sensor.sophamtning', 'on', { nar: 'imorgon', typ: ['Glass', 'Paper'] }, said];
  assert.equal(find(feed([b], '2026-12-20T20:00:00').focus, 'waste').text, 'Bin collection tomorrow: Glass, Paper');
  assert.match(find(feed([b], '2026-12-21T07:00:00').focus, 'waste').text, /today/);
});

test('a date without a time is that date also west of Greenwich', () => {
  process.env.TZ = 'America/New_York';
  try { assert.match(find(feed([bins('2026-12-24')], '2026-12-23T20:00:00', WASTE).focus, 'waste').text, /tomorrow/); } finally { process.env.TZ = 'Europe/Stockholm'; }
});

test('sources that do not answer are named and never become a promise', () => {
  const config = { ...WASTE.config, ...EL.config, bus: 'sensor.bus', weather: 'weather.home', warning_ent: 'binary_sensor.halka' }, ids = ['sensor.bins', 'sensor.price', 'sensor.bus', 'weather.home', 'binary_sensor.halka', 'sun.sun'];
  for (const state of ['unavailable', 'unknown']) for (const when of ['2026-12-23T07:00:00', '2026-12-23T19:00:00']) {
    const f = feed([...ids.map((id) => [id, state]), door(state), ['binary_sensor.d', state, { device_class: 'door' }]], when, { config });
    assert.deepEqual(f.focus, []); assert.deepEqual(f.coming, []);
    assert.deepEqual(f.silent.map((x) => x.source).sort(), ['bus', 'frost', 'openings', 'price', 'sun', 'waste', 'weather']);
    assert.equal(f.silent.find((x) => x.source === 'openings').count, 2);
  }
  // chosen but gone from Home Assistant
  assert.deepEqual(feed([], '2026-12-23T19:00:00', { config }).silent.map((x) => x.source).sort(), ['bus', 'frost', 'price', 'waste', 'weather']);
  // an answer that has stopped moving
  assert.deepEqual(feed([bins('2026-12-14'), sun('2026-12-22T08:45:00', '2026-12-22T14:50:00')], '2026-12-23T07:00:00', WASTE).silent.map((x) => [x.source, x.why]), [['waste', 'old'], ['sun', 'old']]);
});

test('no Home Assistant, a lost connection and one broken source', () => {
  for (const h of [null, undefined, {}, { states: null }]) { const f = houseFeed(h, { now: T('2026-12-23T19:00:00') }); assert.equal(f.stale, true); assert.deepEqual(f.focus, []); assert.ok(f.next > T('2026-12-23T19:00:00')); }
  const h = home([door()], { connected: false }), f = feed(h, '2026-12-23T19:00:00');
  assert.equal(f.stale, true); assert.equal(f.focus[0].text, 'Front door is unlocked'); assert.equal(f.focus[0].action.id, 'show');
  const broken = feed([door(), bins('2026-12-24')], '2026-12-23T19:00:00', { ...WASTE, bus: [null, { get time() { throw new Error('x'); } }] });
  assert.deepEqual(kinds(broken.focus), ['open', 'waste']); assert.deepEqual(broken.silent.map((x) => [x.source, x.why]), [['bus', 'error']]);
});

test('prices that are not published, or empty, are not free electricity', () => {
  const today = hours('2026-12-23', 1);
  for (const [tomorrow, a] of [[[], {}], [null, {}], [hours('2026-12-24', null), {}], [hours('2026-12-24', 0.1), { tomorrow_valid: false }]]) {
    const f = feed([price(today, tomorrow, a)], '2026-12-23T19:00:00', EL);
    assert.deepEqual(f.coming, []); assert.deepEqual(f.silent.map((x) => x.why), ['not published']);
  }
  assert.deepEqual(feed([price(today, [])], '2026-12-23T07:00:00', EL).silent, []);
  assert.equal(find(feed([price(today, hours('2026-12-24', -0.1))], '2026-12-23T19:00:00', EL).focus, 'price').average.toFixed(2), '-0.10');
});

test('the forecast: no answer, an error and a wrong answer all give an empty list', async () => {
  const day = [{ datetime: '2026-12-23', temperature: 1 }], ask = (callWS) => readForecast({ callWS }, 'weather.home', 20);
  assert.deepEqual(await ask(async () => ({ response: { 'weather.home': { forecast: day } } })), day);
  for (const f of [() => new Promise(() => {}), async () => { throw new Error('x'); }, async () => null, async () => ({ response: {} })]) assert.deepEqual(await ask(f), []);
  assert.deepEqual(await readForecast(null, 'weather.home'), []);
});

test('the bus: one that can be reached, and a cancelled one is told', () => {
  const at = (hm, more) => ({ line: '15', time: new Date(`2026-12-23T${hm}:00`), ...more }), see = (bus, walk) => find(feed([], '2026-12-23T07:00:00', { bus, walk }).focus, 'bus');
  assert.equal(see([at('07:03'), at('07:30')], 5).at, T('2026-12-23T07:30:00'));
  assert.equal(see([at('07:05')], 5).note, 'leave now');
  assert.equal(see([at('07:10', { setting: true }), at('07:30')], 0).note, '07:10 is cancelled');
  assert.equal(see([at('07:10', { setting: true })], 0).cancelled, true);
  assert.equal(see([at('11:00')], 0), undefined);
  const s = feed([['sensor.bus', '3', { upcoming: [{ line: 4, scheduled_time: iso('2026-12-23T07:20:00'), expected_time: iso('2026-12-23T07:24:00') }] }]], '2026-12-23T07:00:00', { config: { bus: 'sensor.bus' } });
  assert.equal(s.focus[0].at, T('2026-12-23T07:24:00')); assert.equal(s.focus[0].key, `bus:${T('2026-12-23T07:20:00')}`);
});

test('an unlocked door gives Lock, and nothing is sent without a confirmation', () => {
  const h = home([door()]), x = feed(h, '2026-12-23T12:00:00').focus[0];
  assert.equal(x.text, 'Front door is unlocked'); assert.equal(x.action.label, 'Lock'); assert.equal(x.action.question, 'Lock Front door?'); assert.equal(x.action.confirm, true);
  for (const c of [undefined, false, null, 1, 'true', {}]) assert.deepEqual(callFor(h, x.action, c), { call: null, why: 'confirm' });
  assert.deepEqual(callFor(h, { ...x.action, confirm: false }), { call: null, why: 'confirm' });
  assert.deepEqual(callFor(h, x.action, true), { call: { domain: 'lock', service: 'lock', data: { entity_id: 'lock.front' } }, why: '' });
  for (const s of ['locked', 'jammed', 'unavailable', 'locking']) assert.deepEqual(callFor(home([door(s)]), x.action, true), { call: null, why: 'changed' }, s);
  assert.equal(callFor(home([door()], { connected: false }), x.action, true).call, null);
});

test('locks with a code, jammed locks, gates and sensors', () => {
  const act = (...x) => actionFor(home([x]), x[0]).id;
  assert.equal(act(...door('unlocked', { code_format: '^\\d{4}$' })), 'show');
  assert.equal(act(...door('jammed')), 'show');
  assert.equal(act('cover.g', 'open', { device_class: 'garage', supported_features: 3 }), 'close');
  assert.equal(act('cover.g', 'open', { device_class: 'garage', supported_features: 1 }), 'show');
  assert.equal(act('cover.g', 'open', { device_class: 'blind', supported_features: 3 }), 'show');
  assert.equal(act('binary_sensor.w', 'on', { device_class: 'window' }), 'show');
  const h = home([['cover.g', 'open', { device_class: 'garage', supported_features: 3 }]]);
  assert.equal(callFor(h, actionFor(h, 'cover.g')).why, 'confirm');
  assert.equal(callFor(h, actionFor(h, 'cover.g'), true).call.service, 'close_cover');
  assert.equal(feed([door('jammed')], '2026-12-23T12:00:00').focus[0].text, 'Front door: lock jammed');
});

test('the alarm: armed only after a confirmation, never disarmed, and only mentioned in the evening', () => {
  const panel = (state, a = {}) => ['alarm_control_panel.a', state, { friendly_name: 'Alarm', supported_features: 7, ...a }], h = home([panel('disarmed')]);
  const x = feed(h, '2026-12-23T20:00:00').focus[0];
  assert.equal(x.text, 'Alarm is off'); assert.equal(x.action.id, 'arm');
  assert.equal(callFor(h, x.action).why, 'confirm'); assert.equal(callFor(h, x.action, true).call.service, 'alarm_arm_night');
  assert.equal(callFor(home([panel('disarmed', { supported_features: 3 })]), x.action, true).call.service, 'alarm_arm_home');
  assert.equal(actionFor(home([panel('disarmed', { supported_features: 2 })]), 'alarm_control_panel.a').id, 'show');
  assert.equal(actionFor(home([panel('disarmed', { code_format: 'number' })]), 'alarm_control_panel.a').id, 'show');
  assert.deepEqual(feed(h, '2026-12-23T12:00:00').focus, []);
  const loud = feed([panel('triggered'), door()], '2026-12-24T02:00:00').focus;
  assert.deepEqual(kinds(loud), ['alarm', 'open']); assert.equal(loud[0].action.id, 'show'); assert.deepEqual(remindChoices(null, loud[0]), []);
});

test('indoor doors and hidden sensors are left out', () => {
  const d = (id) => [id, 'on', { device_class: 'door' }], h = home([d('binary_sensor.in'), d('binary_sensor.hid'), d('binary_sensor.out')]); h.entities['binary_sensor.hid'].hidden = true;
  assert.deepEqual(feed(h, '2026-12-23T20:00:00', { indoor: new Set(['binary_sensor.in']) }).attention.map((x) => x.entity), ['binary_sensor.out']);
});

test('remind in an hour, this evening or tomorrow: only times still ahead and before the thing is over', () => {
  const ids = (when, item = { key: 'x' }) => remindChoices(null, item, T(when)).map((x) => x.id);
  assert.deepEqual(ids('2026-12-23T12:00:00'), ['hour', 'evening', 'tomorrow']);
  assert.deepEqual(ids('2026-12-23T18:00:00'), ['hour', 'tomorrow']);
  assert.equal(remindChoices(null, { key: 'x' }, T('2026-12-24T01:00:00')).find((x) => x.id === 'tomorrow').at, T('2026-12-24T07:00:00'));
  assert.equal(remindChoices(null, { key: 'x' }, T('2026-12-23T23:30:00'))[0].at, T('2026-12-24T00:30:00'));
  assert.deepEqual(ids('2026-12-23T07:00:00', { key: 'bus', at: T('2026-12-23T07:20:00') }), []);
  assert.deepEqual(ids('2026-12-23T19:00:00', { key: 'w', at: T('2026-12-24T00:00:00'), until: T('2026-12-24T17:00:00') }), ['hour', 'tomorrow']);
});

test('a reminder rests, comes back across midnight, and ends when the door is locked', () => {
  const h = home([door()]), late = '2026-12-23T23:30:00', x = feed(h, late).focus[0], r = addReminder(h, [], x, 'hour', T(late));
  const see = (home_, when) => feed(home_, when, { reminders: r });
  let f = see(h, '2026-12-24T00:29:00'); assert.deepEqual(f.focus, []); assert.equal(f.attention.length, 1); assert.equal(f.next, T('2026-12-24T00:30:00'));
  f = see(h, '2026-12-24T00:30:00'); assert.equal(f.focus.length, 1); assert.equal(f.focus[0].reminder.key, x.key); assert.equal(f.focus[0].action.id, 'lock');
  f = see(home([door('locked')]), '2026-12-24T00:30:00'); assert.deepEqual(f.focus, []); assert.deepEqual(f.reminders.keep, []);
  f = see(home([door('unavailable')]), '2026-12-24T00:30:00'); assert.equal(f.focus[0].text, 'Front door is unlocked'); assert.equal(f.focus[0].answers, false);
  assert.deepEqual(see(home([door('unavailable')]), '2026-12-24T13:00:00').reminders.keep, []);
  // unlocked again after the reminder was set: that is news
  assert.equal(see(home([door('unlocked', {}, '2026-12-23T23:50:00')]), '2026-12-24T00:00:00').focus.length, 1);
});

test('reminders of something with a time, twice for the same thing, and a list with rubbish in it', () => {
  const when = T('2026-12-23T19:00:00'), h = home([bins('2026-12-24')]), x = feed(h, '2026-12-23T19:00:00', WASTE).focus[0];
  let r = addReminder(h, [null, 1, { key: 'half' }], x, 'hour', when); r = addReminder(h, r, x, 'tomorrow', when + 1);
  assert.equal(r.length, 1); assert.equal(r[0].at, T('2026-12-24T07:00:00'));
  assert.deepEqual(addReminder(h, r, x, 'nonsense', when), r);
  const f = (n, things = h) => feed(things, n, { ...WASTE, reminders: r });
  assert.deepEqual(f('2026-12-23T20:00:00').focus, []);
  assert.match(f('2026-12-24T07:00:00').focus[0].text, /today/); assert.equal(f('2026-12-24T07:00:00').focus.length, 1);
  assert.equal(f('2026-12-24T07:00:00', home([bins('unavailable')])).focus[0].answers, true);
  assert.deepEqual(f('2026-12-24T17:00:00').reminders.keep, []);
  assert.deepEqual(removeReminder(r, x.key), []); assert.deepEqual(JSON.parse(JSON.stringify(r)), r);
});

test('what has happened: newest first, yesterday is marked, each thing once', () => {
  const f = feed([['lock.back', 'locked', { friendly_name: 'Back door' }, '2026-12-23T23:50:00'], ['sensor.washer', 'finished', { friendly_name: 'Washer' }, '2026-12-23T22:00:00'],
    ['person.a', 'not_home', {}, '2026-12-23T20:00:00'], ['binary_sensor.d', 'off', { device_class: 'door', friendly_name: 'Door' }, '2026-12-23T21:00:00']], '2026-12-24T00:10:00');
  assert.deepEqual(f.happened.map((x) => [x.kind, x.days]), [['event', -1], ['done', -1], ['away', -1]]);
  assert.equal(f.happened[2].text, 'Since you left: Door at 21:00');
});

test('more than four things to come, in order, and bins or buses not twice', () => {
  const things = [1, 2, 3, 4, 5, 6].map((n) => [`timer.t${n}`, 'active', { finishes_at: iso(`2026-12-23T1${n}:00:00`) }]);
  const f = feed([...things, ['calendar.bins', 'off', { start_time: '2026-12-24 00:00:00', message: 'Glass' }]], '2026-12-23T10:30:00', { config: { waste_ent: 'calendar.bins' } });
  assert.equal(f.coming.length, 7); assert.deepEqual(f.coming.map((x) => x.at), f.coming.map((x) => x.at).sort((a, b) => a - b));
  assert.equal(f.coming.filter((x) => x.entity === 'calendar.bins').length, 1);
});

test('the quick card can load it without THREE', () => {
  const seen = new Set(), walk = (f) => { if (seen.has(f)) return; seen.add(f); for (const m of fs.readFileSync(f, 'utf8').matchAll(/^(?:import|export)\s[^;]*?from\s*["'](\.[^"']+)["']/gm)) walk(path.resolve(path.dirname(f), m[1])); };
  walk(path.join(FN, 'house-feed.js'));
  assert.ok(seen.size > 5); assert.deepEqual([...seen].filter((f) => /three|overview\.js/.test(f)), []);
});

test('a whole day in a calendar is "tomorrow", never "tomorrow 00:00"', async () => {
  const { upcoming, whenText } = await import('../custom_components/windowlit/www/windowlit/fn/ui/kommande.js');
  const now = new Date(2026, 11, 23, 23, 0).getTime(), cal = (all_day, start_time) => ({ language: 'en', states: { 'calendar.holidays': { state: 'off', attributes: { message: 'Christmas Eve', all_day, start_time } } } });
  const whole = cal(true, '2026-12-24 00:00:00'), [a] = upcoming(whole, null, now), clock = cal(false, '2026-12-24 09:30:00'), [b] = upcoming(clock, null, now);
  assert.equal(a.allDay, true); assert.equal(whenText(whole, a, now), 'tomorrow');
  assert.equal(b.allDay, undefined); assert.match(whenText(clock, b, now), /^tomorrow 0?9[.:]30/);
});

test('the next backup and the sun\'s own sensors are not something that is coming up', async () => {
  const { upcoming } = await import('../custom_components/windowlit/www/windowlit/fn/ui/kommande.js');
  const now = Date.parse('2026-12-24T01:00:00Z'), at = (n) => new Date(now + n * 3600e3).toISOString(), s = (n, friendly_name) => ({ state: at(n), attributes: { device_class: 'timestamp', friendly_name } });
  const states = { 'sensor.backup_next': s(3, 'Backup'), 'sensor.renamed': s(4, 'My backup'), 'sensor.sun_next_dawn': s(6, 'Dawn'), 'sensor.washer_end': s(2, 'Washer done') };
  const h = { states, entities: { 'sensor.renamed': { platform: 'backup' }, 'sensor.washer_end': { platform: 'home_connect' } } };
  assert.deepEqual(upcoming(h, null, now).map((x) => x.ent), ['sensor.washer_end']);
});
