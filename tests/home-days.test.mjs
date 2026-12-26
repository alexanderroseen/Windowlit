import test from 'node:test';
import assert from 'node:assert/strict';
// The day of a date or a word, in homes west and east of Greenwich and on a screen with a clock of its own.
const W = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url), els = {};
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/');
globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get: (n) => els[n], define: (n, t) => { els[n] = t; } };
globalThis.document ??= { hidden: false, addEventListener() {}, removeEventListener() {}, createElement: () => ({ style: {}, getContext: () => ({}) }), querySelector: () => null };
const { daysTo } = await import(new URL('idle-info.js', W)), { binDay, homeDay, wasteDay } = await import(new URL('idle-bin.js', W)), { dayWord } = await import(new URL('name-words.js', W));

const ZONES = ['America/New_York', 'Europe/Stockholm', 'Pacific/Auckland'], own = process.env.TZ;
const inEach = (name, run) => { for (const zone of ZONES) test(`${name} (${zone})`, () => { process.env.TZ = zone; try { run(zone); } finally { if (own === undefined) delete process.env.TZ; else process.env.TZ = own; } }); };
const at = (d, h = 9, m = 0) => new Date(2026, 11, d, h, m), says = (state, said = at(26)) => ({ state, attributes: {}, last_updated: said.toISOString() });

inEach('the clock of the test is the one of the zone', (zone) => assert.equal(at(26).getTimezoneOffset(), { 'America/New_York': 300, 'Europe/Stockholm': -60, 'Pacific/Auckland': -780 }[zone]));
inEach('a date without a time is that day in the home, from the first minute of the day to the last', (zone) => {
  for (const [h, m] of [[0, 0], [9, 0], [23, 59]]) for (const z of [undefined, zone]) for (const [v, want] of [['2026-12-26', 0], ['2026-12-27', 1], ['2026-12-25', -1], ['2026-12-27 07:00', 1], ['2026-12-27T00:00:00', 1], ['2026-12-27 23:59:59', 1], ['2027-01-02', 7]])
    assert.equal(daysTo(says(v), at(26, h, m), z), want, `${v} at ${h}:${m}`);
  assert.equal(daysTo({ state: 'off', attributes: { start_time: '2026-12-27 00:00:00' } }, at(26)), 1, 'a calendar');
  assert.equal(daysTo(says('2026-03-30'), new Date(2026, 2, 28, 9)), 2, 'over the change to summer time');
});
inEach('a moment with a time zone is the day it falls on, as before', () => {
  for (const v of ['2026-12-27T00:30:00+01:00', '2026-12-26T23:30:00Z', '2026-12-27T11:00:00+00:00', '2026-12-27 04:00:00-05:00', '2026-12-26T12:00:00.123456+13:00']) {
    const d = new Date(v.replace(' ', 'T')), day = (x) => Date.UTC(x.getFullYear(), x.getMonth(), x.getDate()); assert.equal(daysTo(says(v), at(26)), Math.round((day(d) - day(at(26))) / 864e5), v);
  }
});
inEach('27.12.2026 is a day, and 03/04/2026 is none', () => {
  for (const v of ['27.12.2026', '27.12.2026 07:00', '27/12/2026', '12/27/2026', '27-12-2026']) assert.equal(daysTo(says(v), at(26)), 1, v);
  assert.equal(daysTo(says('3.4.2026'), new Date(2026, 3, 1, 9)), 2, 'with dots the day is first'); assert.equal(daysTo(says('04/04/2026'), new Date(2026, 3, 3, 9)), 1, 'the same both ways');
  for (const v of ['03/04/2026', '03-04-2026', '31.02.2026', '27.13.2026', '13/13/2026', '27.12.26', '27.12.', '1.27.12.2026', '2026-13-45']) assert.equal(daysTo(says(v), at(26)), null, v);
});
inEach('a word said yesterday is a day later today', () => {
  assert.equal(daysTo(says('Morgen', at(25, 20)), at(26, 7)), 0); assert.equal(daysTo(says('imorgon', at(25, 20)), at(26, 7)), 0); assert.equal(daysTo(says('2', at(25, 20)), at(26, 7)), 1); assert.equal(daysTo(says('heute', at(25, 20)), at(26, 7)), -1);
});

const TODAY = 'idag, i dag, I dag, today, Today, heute, Heute, vandaag, tänään, aujourd\'hui, Aujourd’hui, hoy, oggi, dziś, dzisiaj', TOMORROW = 'imorgon, i morgon, I morgon, tomorrow, Tomorrow, morgen, Morgen, i morgen, huomenna, demain, mañana, Mañana, domani, jutro';
test('today and tomorrow are understood in eleven languages', () => {
  for (const [day, words] of [[0, TODAY], [1, TOMORROW]]) for (const w of words.split(', ')) { assert.equal(dayWord(w), day, w); assert.equal(daysTo(says(w), at(26)), day, w); }
  for (const v of ['Morgenrot', 'Guten Morgen', 'morgon', 'I dagis', 'todays', 'Restmüll', 'demain matin ou plus tard', 'unknown', 'unavailable', '', 'on']) assert.equal(daysTo(says(v), at(26)), null, v);
});
test('a screen in another time zone than the home counts in the time of the home', () => {
  const now = new Date('2026-12-27T02:00:00Z'), day = (zone, v) => daysTo({ state: v, attributes: {} }, now, zone);   // still the 26th in New York, already the 27th in the others
  assert.equal(day('America/New_York', '2026-12-27'), 1); assert.equal(day('Europe/Stockholm', '2026-12-27'), 0); assert.equal(day('Pacific/Auckland', '2026-12-27'), 0);
  assert.equal(day('America/New_York', '2026-12-27T03:00:00Z'), 0); assert.equal(day('Pacific/Auckland', '2026-12-27T12:00:00Z'), 1);
  assert.equal(homeDay(now, 'Not/AZone'), homeDay(now), 'an unknown zone: the day of the screen');
  const h = (zone) => ({ config: { time_zone: zone }, language: 'en', states: { 'sensor.bin': { state: '2026-12-27', attributes: { message: 'Paper' } } } });
  assert.equal(binDay(h('America/New_York'), 1, now, 'en-US'), '12/27'); assert.equal(binDay(h('Pacific/Auckland'), 1, now, 'en-US'), '12/28');
  assert.deepEqual(wasteDay(h('America/New_York'), { waste_ent: 'sensor.bin' }, daysTo, now), { day: 1, type: 'Paper' }); assert.deepEqual(wasteDay(h('Pacific/Auckland'), { waste_ent: 'sensor.bin' }, daysTo, now), { day: 0, type: 'Paper' });
});
test('the word for the day is not shown as the sort of the waste', () => {
  const type = (state) => wasteDay({ states: { 'binary_sensor.waste': { state: 'on', attributes: { nar: 'today' } }, 'sensor.x': says(state, new Date()) } }, { waste_ent: 'sensor.x' }, () => 1)?.type;
  assert.equal(type('Restmüll'), 'Restmüll'); for (const v of ['heute', 'Morgen', 'today', '27.12.2026', '2026-12-27', '1']) assert.equal(type(v), '', v);
});
