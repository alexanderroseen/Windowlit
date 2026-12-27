// Home Assistant's profile can say that times are told in the time zone of the home (locale.time_zone = "server"). Then a screen in New York or Auckland says
// exactly what a screen at home says: the clock, the date, and when a day, a month, an evening and a night begin. A home in Stockholm; the zone of the screen is set by TZ.
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
process.env.TZ = 'Europe/Stockholm';
import './dashboard-page.mjs';
import { asks, sunDay, travel } from './home-clock-asks.mjs';
const base = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url), load = (f) => import(new URL(f, base));
const L = await load('lang.js'), N = await load('night-hours.js'), D = await load('system/day.js'), R = await load('room-day.js'), A = await load('dashboard-agenda.js'), F = await load('house-feed.js'), I = await load('idle-row.js');
const { daysTo } = await load('idle-info.js');
const HOME = 'Europe/Stockholm', SCREENS = [HOME, 'America/New_York', 'Pacific/Auckland'], H = 3600e3, plain = (s) => s.replace(/[\u202f\u00a0]/g, ' ');
const home = (time_zone = 'server', more = {}) => ({ language: 'en-GB', locale: { language: 'en-GB', time_format: '24', date_format: 'language', ...(time_zone ? { time_zone } : {}) }, config: { country: 'SE', currency: 'SEK', time_zone: HOME }, states: {}, ...more });
const on = async (screen, fn) => { process.env.TZ = screen; try { return await fn(); } finally { process.env.TZ = HOME; } };
const T = (s) => Date.parse(s);
// Just after and before midnight, an ordinary evening, both clock changes (29 March and 25 October 2026), the first of a month and of a year.
const TIMES = ['2026-12-26T00:02+01:00', '2026-12-26T21:30+01:00', '2026-12-26T23:58+01:00', '2026-03-29T00:02+01:00', '2026-03-29T01:59+01:00', '2026-03-29T03:01+02:00', '2026-03-29T12:00+02:00', '2026-03-30T00:02+02:00',
  '2026-10-25T00:02+02:00', '2026-10-25T02:30+02:00', '2026-10-25T02:30+01:00', '2026-10-25T18:30+01:00', '2026-10-26T00:02+01:00', '2026-11-01T00:02+01:00', '2027-01-01T00:02+01:00', '2026-07-01T00:02+02:00', '2026-07-15T17:30+02:00'].map(T);
/** Every screen, with the home's time chosen, gives the answer that a screen at home gives without any choice (as before there was one). */
async function everywhere(ask, times = TIMES) {
  for (const now of times) {
    const want = await on(HOME, () => ask(home(''), now));
    for (const s of SCREENS) assert.deepEqual(await on(s, () => ask(home(), now)), want, `${s}, ${new Date(now).toISOString()}`);
  }
}

test('the rule is that of Home Assistant: server is the zone of the home, everything else that of the screen', () => {
  assert.equal(L.zoneOf(home('server')), HOME); assert.equal(L.zoneOf(home('local')), ''); assert.equal(L.zoneOf(home('')), '');
  assert.equal(L.zoneOf({ locale: { time_zone: 'server' }, config: {} }), ''); assert.equal(L.zoneOf({ locale: { time_zone: 'server' }, config: { time_zone: 'Not/AZone' } }), '');
  L.lang(home('server')); assert.equal(L.zoneOf(null), HOME, 'the home last seen'); L.lang(home('local')); assert.equal(L.zoneOf(null), '');
});

test('half past nine at home is half past nine on every screen, or the time of the screen when that is chosen', async () => {
  const t = T('2026-12-26T21:30+01:00'), say = (h) => plain(`${L.shortDate(h, t)} ${L.hhmm(h, t)}`);
  for (const s of SCREENS) assert.equal(await on(s, () => say(home())), '26 Dec 21:30', s);
  for (const z of ['local', '']) { assert.equal(await on('America/New_York', () => say(home(z))), '26 Dec 15:30'); assert.equal(await on('Pacific/Auckland', () => say(home(z))), '27 Dec 09:30'); }
  await everywhere((h, now) => [L.hhmm(h, now), L.hhmm(h, new Date(now)), L.shortDate(h, now), L.dateText(h, now, { weekday: 'long', day: 'numeric', month: 'long' })]);
  assert.equal(await on('America/New_York', () => L.dateText(home(), T('2026-12-26T00:02+01:00'), { weekday: 'long' })), 'Saturday');
});

test('a clock time from a setting and a day in the calendar are no moments, and stay as they are', async () => {
  for (const s of SCREENS) await on(s, () => { assert.equal(L.hhmm(home(), new Date(2026, 0, 1, 22)), '22:00', s); assert.equal(L.hhmm(home(), new Date(2026, 0, 1, 0, 30)), '00:30', s); assert.equal(plain(L.shortDate(home(), new Date(2026, 8, 15))), '15 Sept', s); });
  const { CHOICE } = await load('parts.js'); L.lang(home()); await on('Pacific/Auckland', () => { const [from] = CHOICE.filter((r) => r[0] === 'vila_nightFrom'); for (const [value, text] of from[5]) assert.equal(Number(value), parseInt(text, 10)); });
});

test('midnight, hour, date and month are those of Date itself, in zones that change the clock at midnight or by half an hour too', async () => {
  for (const z of [HOME, 'America/New_York', 'Pacific/Auckland', 'America/Santiago', 'America/Havana', 'Australia/Lord_Howe', 'Asia/Kolkata', 'UTC']) {
    const own = await on(z, () => { const out = []; for (let t = T('2026-01-01T00:30Z'); t < T('2027-01-02T00:00Z'); t += 5 * H) { const d = new Date(t), at = (n, h = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, h).getTime();
      out.push([t, at(0), at(1), at(-1), at(1, 2), at(0, 2), d.getHours(), d.getDate(), new Date(d.getFullYear(), d.getMonth() - 1, 1).getTime()]); } return out; });
    for (const s of ['Pacific/Auckland', 'America/New_York']) await on(s, () => { for (const [t, ...want] of own) assert.deepEqual([N.midnight(t, 0, z), N.midnight(t, 1, z), N.midnight(t, -1, z), N.midnight(t, 1, z, 2), N.midnight(t, 0, z, 2), N.hourIn(t, z), N.dateIn(t, z), N.monthStart(t, -1, z)], want, `${z} on ${s} ${new Date(t).toISOString()}`); });
    await on(z, () => { for (const [t, ...want] of own) assert.deepEqual([N.midnight(t, 0, ''), N.midnight(t, 1, ''), N.midnight(t, -1, ''), N.midnight(t, 1, '', 2), N.midnight(t, 0, '', 2), N.hourIn(t, ''), N.dateIn(t, ''), N.monthStart(t, -1, '')], want, z); });
  }
  assert.equal(N.midnight(TIMES[0], 0, 'Not/AZone'), new Date(2026, 11, 26).getTime());
  assert.equal(N.daysFrom(T('2026-03-28T23:59+01:00'), T('2026-03-30T00:01+02:00'), HOME), 2); assert.equal(N.sameDay(T('2026-10-25T00:01+02:00'), T('2026-10-25T23:59+01:00'), HOME), true);
});

// A meter that uses as many tenths as the clock at home shows, plus the date in thousandths: an hour in the wrong place gives another sum.
const wallAt = new Intl.DateTimeFormat('en-US', { timeZone: HOME, day: 'numeric', hour: 'numeric', hourCycle: 'h23' });
const USED = new Map(), usedAt = (t) => { const k = Math.floor(t / H); if (!USED.has(k)) USED.set(k, used(t)); return USED.get(k); };
const used = (t) => { const p = Object.fromEntries(wallAt.formatToParts(new Date(t)).map((x) => [x.type, +x.value])); return (p.hour + 1) / 10 + p.day / 1000; };
const recorder = (now) => async (m) => { if (m.type !== 'recorder/statistics_during_period') return {}; const out = {}, step = m.period === '5minute' ? H / 12 : H, end = Math.min(m.end_time ? T(m.end_time) : now, now);
  for (const id of m.statistic_ids) { out[id] = []; for (let t = T(m.start_time); t + step <= end; t += step) out[id].push({ start: t, change: (usedAt(t) * step) / H, mean: 500 + t / H % 24, min: 480, max: 560 }); } return out; };
const round = (x) => JSON.parse(JSON.stringify(x, (k, v) => (typeof v === 'number' && k !== 't' && k !== 'to' ? Math.round(v * 1e6) / 1e6 : v)));

test('electricity: today, yesterday, this month and last month are those of the home', async () => {
  const b = { parts: { gridIn: [{ id: 'sensor.in' }], sunEnergy: [{ id: 'sensor.sun' }] } }, price = { fixed: true, state: '1.5', attributes: { unit_of_measurement: 'SEK/kWh' } };
  await everywhere(async (h, now) => { Object.assign(h, { connection: {}, callWS: recorder(now) }); return round([await D.electricityDay(h, b, { now, price }), await D.electricityMonth(h, b, { now, price }), await D.electricitySpan(h, b, { from: now - (now % H) - 30 * H, to: now - (now % H), now, price })]); });
  await on('America/New_York', async () => { for (const [at, hours] of [['2026-03-29T12:00+02:00', 23], ['2026-10-25T12:00+01:00', 25], ['2026-12-26T00:02+01:00', 24]]) {
    const now = T(at), d = await D.electricityDay(home('server', { connection: {}, callWS: recorder(now) }), b, { now }); assert.equal(d.state, 'ok'); assert.equal(d.hours.length, hours); assert.equal(N.hourIn(d.hours[0].t, HOME), 0); } });
});

test('the air of the day is that of the home', () => everywhere(async (h, now) => {
  Object.assign(h, { connection: {}, callWS: recorder(now), states: { 'sensor.c': { state: '650', attributes: {} } } }); return round(await D.airDay(h, 'co2', [{ id: 'k', nameLabel: 'K', e: 'sensor.c' }], { now }));
}));

test('the day of a room begins at midnight at home', () => everywhere((h, now) => { L.lang(h); return R.dayOf(now); }));

test('the calendar asks for today and tomorrow at home, and a whole day is a day there', async () => {
  await everywhere(async (h, now) => {
    let asked; const iso = (ms) => new Date(ms).toISOString(), day = (n) => { const p = new Intl.DateTimeFormat('en-CA', { timeZone: HOME }).format(new Date(now + n * 24 * H)); return p; };
    h.callApi = async (way, path) => { asked = path; return [{ summary: 'Whole', start: { date: day(0) }, end: { date: day(1) } }, { summary: 'Soon', start: { dateTime: iso(now + H) }, end: { dateTime: iso(now + 2 * H) } }, { summary: 'Later', start: { dateTime: iso(now + 23 * H) }, end: { dateTime: iso(now + 24 * H) } }, { summary: 'Long', start: { dateTime: iso(now - H) }, end: { dateTime: iso(now + 70 * H) } }]; };
    const l = await A.readCalendar(h, 'calendar.a', now); return [asked, l, A.agendaNow(h, l, now).map((x) => [x.title, x.when, x.rank])];
  });
  const now = T('2026-12-26T00:02+01:00'), l = await on('America/New_York', () => { const h = home(); return A.agendaNow(h, [A.eventOf({ summary: 'Boxing Day', start: { date: '2026-12-26' }, end: { date: '2026-12-27' } }, HOME), A.eventOf({ summary: 'Dentist', start: { dateTime: '2026-12-26T08:00:00+01:00' }, end: { dateTime: '2026-12-26T09:00:00+01:00' } }, HOME)], now).map((x) => `${x.when}: ${x.title}`); });
  assert.deepEqual(l, ['Today 08:00: Dentist', 'Today, all day: Boxing Day']);
});

test('the bins are gone at five at home, also when the profile follows the screen', async () => {
  const row = (h, now) => { h.states = { 'sensor.bin': { state: '2026-12-26', attributes: { type: 'Paper' } } }; const V = { k: { _hass: h, _config: { waste_ent: 'sensor.bin' }, _alarm: {}, _fn: null }, rowDone: 0 };
    return I.current(V, daysTo, new Date(now)).map((x) => x.t).filter((x) => /Bin/.test(x)); };
  for (const s of SCREENS) for (const z of ['server', 'local']) await on(s, () => {
    assert.deepEqual(row(home(z), T('2026-12-26T00:02+01:00')), ['Bin collection today: Paper'], s + z); assert.deepEqual(row(home(z), T('2026-12-26T16:59+01:00')), ['Bin collection today: Paper'], s + z);
    assert.deepEqual(row(home(z), T('2026-12-26T17:01+01:00')), [], s + z); assert.deepEqual(row(home(z), T('2026-12-25T18:00+01:00')), ['Bin collection tomorrow: Paper'], s + z); });
});

test('this evening and tomorrow morning are those at home', async () => {
  await everywhere((h, now) => { const c = F.remindChoices(h, { keyName: 'a', order: 2 }, now); L.lang(h); return [c, c.map((x) => F.addReminder({}, { keyName: 'a', order: 2, t: '' }, x.id, now))]; });
  const c = await on('America/New_York', () => F.remindChoices(home(), { keyName: 'a', order: 2 }, T('2026-12-26T00:02+01:00'))); assert.deepEqual(c.map((x) => [x.id, x.at]), [['hour', T('2026-12-26T01:02+01:00')], ['tomorrow', T('2026-12-26T07:00+01:00')]]);
});

test('the night, the last bus and the forecast follow the clock at home', async () => {
  const hours = Array.from({ length: 26 }, (_, i) => i * H);
  await everywhere((h, now) => { L.lang(h); return hours.map((x) => [N.inNight(new Date(now + x), 22, 6), N.inNight(new Date(now + x), '', '', 5)]); });
  await everywhere((h, now) => { L.lang(h); const bus = [now + 9 * H, now + 10 * H].map((x) => ({ time: new Date(x) })), days = [-1, 0, 1, 2].map((n) => ({ datetime: new Date(now + n * 24 * H).toISOString(), temperature: n, condition: 'sunny' })); return hours.map((x) => [I.busDone(bus, new Date(now + x)), I.forecastLine(days, new Date(now + x))]); });
  await on('America/New_York', () => { L.lang(home()); assert.equal(N.inNight(new Date(T('2026-12-26T22:30+01:00')), 22, 6), true); L.lang(home('local')); assert.equal(N.inNight(new Date(T('2026-12-26T22:30+01:00')), 22, 6), false); });
});

test('without the choice the screen decides, as before', async () => {
  for (const s of SCREENS.slice(1)) for (const z of ['local', '']) await on(s, () => { for (const now of TIMES) { const h = home(z), d = new Date(now), at = (n, x = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, x).getTime(); L.lang(h);
    assert.deepEqual(R.dayOf(now), { from: at(0), to: at(1) }); assert.equal(N.inNight(d, 0, 6), d.getHours() < 6); const e = F.remindChoices(h, { order: 2 }, now).find((x) => x.id === 'evening'); if (e) assert.equal(e.at, at(0, 18)); } });
});

test('the start fetches nothing more: the days and hours are in a file that lang.js does not ask for', () => {
  const s = readFileSync(new URL('lang.js', base), 'utf8'); assert.deepEqual([...s.matchAll(/^import .* from "(.+)"/gm)].map((m) => m[1]), ['./datadir.js', './commands.js']); assert.doesNotMatch(s, /import\(/);
});

// ---------- today and yesterday, Time travel, the sun and the flag days ----------
/** The clock of the computer stands still at a time. */
const clockAt = async (now, fn) => { mock.timers.enable({ apis: ['Date'], now }); try { return await fn(); } finally { mock.timers.reset(); } };
const MORE = [...TIMES, ...['2026-06-06T00:30+02:00', '2026-04-09T11:59+02:00', '2026-04-09T12:01+02:00', '2026-11-29T00:02+01:00', '2026-12-24T23:58+01:00'].map(T)];   // the national day of Sweden, half-mast until noon in Denmark, Advent
for (const [what, ask] of Object.entries(await asks(load))) test(`on every screen as at home: ${what}`, () => everywhere((h, now) => clockAt(now, () => { L.lang(h); return ask(h, now); }), MORE));

test('Time travel: the slider, the date field and the words show the same time, also when the clocks change', async () => {
  for (const s of SCREENS) await on(s, async () => { for (const [day, minutes, at, said] of [['2026-03-29', 1380, 180, 'Sunday 29 March 04:00'], ['2026-10-25', 1500, 180, 'Sunday 25 October 02:00'], ['2026-12-26', 1440, 0, 'Saturday 26 December 00:00'], ['2026-12-26', 1440, 1439, 'Saturday 26 December 23:59']]) {
    const h = home(), t = travel((await load('time.js')).default, h, day); L.lang(h); t.interval(); assert.equal(t.el.reg.max, minutes, `${s} ${day}`); t.t = t.from + at * 6e4; t.drawStatus();
    assert.equal(plain(t.el.reg.at['aria-valuetext']).replace(',', ''), said, s); assert.ok(plain(t.el.st.innerHTML).replace(',', '').includes(said), s); assert.equal(t.el.reg.value, at); } });
});

test('the sun of a chosen day: the slider says the time that the words say', async () => {
  const { SunDay } = await load('sun-day.js'), SUN = (await load('sun.js')).default;
  for (const s of SCREENS) for (const [zone, want] of [['server', HOME], ['local', s]]) await on(s, () => { const h = home(zone); L.lang(h); const { s: d, k, el } = sunDay(SunDay, SUN, h);
    for (const day of ['2026-12-26', '2026-06-21', '2026-01-01']) { d.choose(day); for (const m of [0, 485, 720, 1435]) { d.go(m); const said = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; assert.equal(el('output').textContent, said, `${s} ${zone} ${day}`);
      assert.equal(new Intl.DateTimeFormat('sv-SE', { timeZone: want, dateStyle: 'short', timeStyle: 'short' }).format(new Date(k._sunTime)), `${day} ${said}`); } } });
});

test('a camera names its files by the clock at home, also when the profile follows the screen', async () => {
  const C = await load('clip.js'), t = T('2026-12-26T00:20:07+01:00');
  for (const s of SCREENS) for (const z of ['server', 'local']) await on(s, async () => { assert.equal(C.cameraStamp(home(z), t), '20261226002007'); });
  assert.equal(await on('America/New_York', () => C.cameraStamp({}, t)), '20261225182007', 'a home that has not said its zone: the clock of the screen');
});

test('the bin stands at the gate from five the day before, at home, also when the profile follows the screen', async () => {
  const { sopDueTime } = await load('movable-thing.js'), x = { state: 'off', attributes: { start_time: '2026-12-26 00:00:00' } };
  for (const s of SCREENS) for (const z of ['server', 'local']) await on(s, () => assert.deepEqual(['2026-12-25T16:59+01:00', '2026-12-25T17:01+01:00', '2026-12-26T23:58+01:00', '2026-12-27T00:02+01:00'].map((now) => sopDueTime(x, new Date(T(now)), home(z))), [false, true, true, false], s + z));
});

test('the date as a Date, for a date field and back, is that of Date itself in every zone', async () => {
  const X = await load('home-date.js');
  for (const z of [HOME, 'America/New_York', 'Pacific/Auckland', 'America/Santiago', 'Australia/Lord_Howe', 'Pacific/Kiritimati']) {
    const list = await on(z, () => { const out = []; for (let t = T('2026-01-01T00:30Z'); t < T('2027-01-02T00:00Z'); t += 7 * H) { const d = new Date(t), y = d.getFullYear(), m = d.getMonth(), n = d.getDate(); out.push([t, [y, m, n, d.getDay()], new Date(y, m, n).getTime(), new Date(y, m, n + 1).getTime(), new Date(y, m, n, 0, 90).getTime()]); } return out; });
    for (const [s, zone] of [['America/New_York', z], ['Pacific/Auckland', z], [z, '']]) await on(s, () => { for (const [t, parts, from, to, late] of list) { const d = X.dateHere(t, zone), day = X.isoDay(t, zone); assert.deepEqual([d.getFullYear(), d.getMonth(), d.getDate(), d.getDay()], parts, `${z} on ${s}`);
      assert.deepEqual([X.isoTime(day, {}, zone), X.isoTime(day, { days: 1 }, zone), X.isoTime(day, { min: 90 }, zone)], [from, to, late], `${z} on ${s} ${day}`); } });
  }
});

test('no view reads the day or the hour of the screen by itself', () => {
  const files = 'all-ok summary away restore robots camera-live climate clip door-picture find automation-view bus-time weather-layer movable-thing energy-cost-view network scene-preview heat time sun sun-day extension quick-card vilafall flag-days idle-info idle-flag'.split(' ');
  for (const f of files) for (const line of readFileSync(new URL(f + '.js', base), 'utf8').split('\n')) if (!/^\s*(\/\/|\*|\/\*)/.test(line)) assert.doesNotMatch(line, /new Date\([^()]*\)\.(toDateString|getHours|getDate|getDay|getMonth)\(|\.setHours\(0|toLocale(Date|Time)String\(/, f);
});
