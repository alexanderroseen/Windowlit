// The row that follows the day, its sheet, and today and tomorrow. Two promises: what does not answer is never called well, and nothing here can unlock anything.
import test, { afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { page, home as house, later, ticks, clean, base } from './dashboard-page.mjs';
const FN = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url), get = (f) => import(FN.href + f);
const E = await get('dashboard-evening.js'), A = await get('dashboard-agenda.js'), S = await get('dashboard-state.js'), L = await get('dashboard-lamps.js');

const push = history.pushState; history.pushState = (s, t, url) => { history.state = s; if (url) push(s, t, url); }; history.replaceState = history.pushState;   // an open sheet has an entry without an address
const at = (h, m = 0, d = 23) => new Date(2026, 11, d, h, m).getTime(), iso = (...a) => new Date(at(...a)).toISOString();
const lamp = (state, brightness) => [state, { friendly_name: 'Lamp', supported_color_modes: ['brightness'], color_mode: state === 'on' ? 'brightness' : null, brightness }];
const LAMPS = { 'light.k1': lamp('on', 120), 'light.k2': lamp('off'), 'light.b1': lamp('on', 60) }, OFF = { 'light.k1': lamp('off'), 'light.k2': lamp('off'), 'light.b1': lamp('off') };
let card; const views = () => Object.values((card && card._views) || {});
afterEach(() => { for (const v of views()) if (v.evening && v.evening.S) { v.evening.S.leave(); v.evening.S.closed(); } clean(); card = null; history.state = null; mock.timers.reset(); });
const clock = (now) => mock.timers.enable({ apis: ['Date'], now });
const open = async (now, over, config = {}, more = {}) => { clock(now); card = await page(house({ ...LAMPS, ...over }, more), config); return card; };
const row = (k) => k.$('.state [data-eve]'), sheet = (k) => k.text('.eve .in'), press = async (k, sel) => { k.$(sel).click(); await ticks(60); };

// ---------- the times ----------
test('the row follows the day: evening, over midnight, night, morning, day', () => {
  const p = (h, m, c = {}) => E.periodAt(c, at(h, m));
  assert.deepEqual([[20, 59], [21, 0], [23, 59], [0, 0], [1, 59], [2, 0], [5, 59], [6, 0], [9, 29], [9, 30], [14, 0]].map((x) => p(...x)), ['', 'night', 'night', 'night', 'night', '', '', 'leaving', 'leaving', '', '']);
  const own = { evening: { night: ['19:30', '23.15'], leaving: '05:00 - 07:45' } }; assert.deepEqual([[19, 29], [19, 30], [23, 14], [23, 15], [0, 0], [5, 0], [7, 44], [7, 45]].map((x) => p(...x, own)), ['', 'night', 'night', '', '', 'leaving', 'leaving', '']);
  assert.equal(p(22, 0, { evening: false }), ''); assert.equal(p(22, 0, { evening: { night: false } }), ''); assert.equal(p(7, 0, { evening: { night: false } }), 'leaving');
  assert.equal(p(22, 0, { evening: { night: ['late', 'later'] } }), 'night', 'a time that cannot be read gives the ordinary one'); assert.equal(p(22, 0, { evening: { night: [1260, 120] } }), 'night', 'YAML can turn 21:00 into minutes');
  assert.equal(p(6, 30, { evening: { night: ['21:00', '08:00'] } }), 'leaving', 'where the two overlap the one that began last'); assert.equal(p(12, 0, { evening: { night: ['12:00', '12:00'] } }), '');
  assert.deepEqual(['24:00', '7', '25:00', '12:60', '', null, 21, -1].map(E.minutes), [0, 420, NaN, NaN, NaN, NaN, 1260, NaN]);
});

test('Home: Good night in the evening, Before you go in the morning, nothing in the day; the row stands below the lamps and comes and goes with the minute', async () => {
  const k = await open(at(20, 59)); assert.equal(row(k), null);
  mock.timers.setTime(at(21, 0)); k.redraw(false); assert.match(row(k).textContent, /Good night2 things to check/); assert.equal(row(k).getAttribute('aria-haspopup'), 'dialog');
  const rows = k.$('.state').querySelectorAll('.row'), i = rows.indexOf(row(k)); assert.equal(rows[i - 1].dataset.id, 'lamps');
  mock.timers.setTime(at(0, 30, 24)); k.redraw(false); assert.match(row(k).textContent, /Good night/); mock.timers.setTime(at(2, 0, 24)); k.redraw(false); assert.equal(row(k), null);
  mock.timers.setTime(at(7, 0, 24)); k.redraw(false); assert.match(row(k).textContent, /Before you go/); mock.timers.setTime(at(12, 0, 24)); k.redraw(false); assert.equal(row(k), null);
});

test('what has to be done stands first; without contact and while an alarm rings there is no row', async () => {
  const k = await open(at(22), { 'lock.front': ['unlocked', { friendly_name: 'Front door' }] }), text = k.text('.state'); assert.ok(text.indexOf('Front door is unlocked') < text.indexOf('Good night'));
  await k.next(later(k.hass, { 'binary_sensor.smoke': ['on', { device_class: 'smoke', friendly_name: 'Smoke alarm' }] })); assert.equal(row(k), null);
  await k.next(later(k.hass, { 'binary_sensor.smoke': base['binary_sensor.smoke'] })); assert.ok(row(k)); k.hass = { ...k.hass, connected: false }; await ticks(); assert.equal(row(k), null);
});

// ---------- the sheet ----------
test('the sheet says what is unlocked, open and lit; it can lock but never unlock', async () => {
  const k = await open(at(22), { 'lock.front': ['unlocked', { friendly_name: 'Front door' }], 'lock.back': ['locked', { friendly_name: 'Back door' }], 'binary_sensor.d': ['on', { device_class: 'door', friendly_name: 'Terrace door' }] }); await press(k, '[data-eve]');
  const s = sheet(k); assert.equal(k.$('.eve').open, true); assert.match(k.text('.eve .top'), /Good night/); assert.match(s, /4 things to check/); for (const w of ['Front door', 'Unlocked', 'Terrace door', 'Open', '2 lights on', 'Bathroom, Kitchen', 'Turn everything off indoors']) assert.ok(s.includes(w), w + ' in ' + s); assert.ok(!s.includes('Back door'));
  assert.equal(k.$('.eve').querySelectorAll('.btn.main').length, 1, 'one light button: Lock');
  await press(k, '.eve [data-act=lock]'); assert.deepEqual(k.hass.calls.at(-1), ['lock', 'lock', { entity_id: 'lock.front' }]); assert.match(sheet(k), /Locking …/);
  await k.next(later(k.hass, { 'lock.front': ['locked', { friendly_name: 'Front door' }] }, { calls: k.hass.calls })); assert.ok(!sheet(k).includes('Front door')); assert.ok(!k.hass.calls.some((c) => c[1] === 'unlock' || c[1] === 'open')); assert.ok(!/unlock"|data-act="open/.test(E.sheetHtml.toString()));
  k.$('.eve [data-close]').click(); assert.equal(k.$('.eve').open, false);
});

test('a silent lock: it is said, and nothing is called well', async () => {
  const k = await open(at(23, 30), { ...OFF, 'lock.front': ['unavailable', { friendly_name: 'Front door' }] }); assert.match(row(k).textContent, /1 thing to check/); await press(k, '[data-eve]');
  const s = sheet(k); assert.match(s, /1 thing to check/); assert.match(s, /Front door/); assert.match(s, /No answer since|Not responding/); assert.ok(!/Everything|closed|Locked/.test(s), s); assert.ok(k.$('.eve [data-act=retry]')); assert.equal(k.$('.eve [data-act=lock]'), null);
  await k.next(later(k.hass, { 'lock.front': null })); assert.match(sheet(k), /1 thing to check/, 'gone from Home Assistant is silent too'); assert.ok(!/Everything/.test(sheet(k)));
});

test('"Everything is closed, locked and off" only when every lock, door, alarm and lamp has answered', async () => {
  const say = async (over, more, config) => { const k = await open(at(22), { ...OFF, ...over }, config, more); await press(k, '[data-eve]'); const s = sheet(k); mock.timers.reset(); clean(); return s; };
  assert.equal(await say({}), 'Everything is closed, locked and off.');
  for (const e of ['binary_sensor.d', 'binary_sensor.smoke']) for (const s of ['unavailable', 'unknown']) assert.ok(!/Everything/.test(await say({ [e]: [s, base[e][1]] })), e + s);
  const mute = await say({ 'light.k2': ['unavailable', {}] }); assert.ok(!mute.includes('off')); assert.match(mute, /1 light is not responding/); assert.match(mute, /Kitchen/);
  const start = await say({ 'lock.front': ['unavailable', {}] }, { config: { state: 'STARTING' } }); assert.match(start, /Home Assistant is starting/); assert.ok(!/Everything/.test(start));
  assert.match(await say({ 'lock.front': null, 'binary_sensor.d': null }), /No sensors connected\..*Check doors and locks yourself/);
  const yard = await say({ 'light.yard': lamp('on', 99) }, { entities: { 'light.yard': { area_id: 'yard' } }, areas: { yard: { name: 'Yard' } } }, { outdoor: ['yard'] }); assert.match(yard, /Outdoor lighting1 light on: Yard/); assert.ok(!yard.includes('off')); assert.ok(!yard.includes('Turn everything'));
});

test('while the rooms are not known nothing is said about them', () => {
  const h = house(OFF), s = S.homeNow(h, {}, { now: at(22) }), k = E.checkNow(h, {}, { s, list: null, sum: null }); assert.match(E.sayHtml(h, k), /Loading the rooms/); assert.match(E.sayHtml(h, k, { failed: true }), /could not be loaded/); assert.ok(!/Everything/.test(E.sayHtml(h, k)));
});

test('everything off indoors: at once, one call, never outside, and Undo gives each lamp its light back', async () => {
  const k = await open(at(22), { 'light.yard': lamp('on', 99) }, { outdoor: ['light.yard'] }); await press(k, '[data-eve]'); k.hass.calls.length = 0; await press(k, '.eve [data-act=alloff]');
  assert.equal(k.hass.calls.length, 1); assert.deepEqual([k.hass.calls[0][0], k.hass.calls[0][1], k.hass.calls[0][3].entity_id], ['light', 'turn_off', ['light.b1', 'light.k1']]);
  assert.match(k.text('.eve .told'), /2 lights turned off\.Undo/); assert.equal(k.text('.say'), '', 'the message at the bottom of the page would lie behind the sheet');
  await k.next(later(k.hass, { 'light.k1': lamp('off'), 'light.b1': lamp('off') }, { calls: k.hass.calls })); assert.ok(!sheet(k).includes('Turn everything off')); assert.match(sheet(k), /Outdoor lighting/);
  k.$('.eve .told button').click(); await ticks(); const back = k.hass.calls.slice(1); assert.deepEqual(back.map((c) => [c[1], c[2].brightness, c[3].entity_id]), [['turn_on', 60, ['light.b1']], ['turn_on', 120, ['light.k1']]]);
});

test('closed with Undo still open: it moves out to the page, and a refusal is said', async () => {
  const k = await open(at(22)); await press(k, '[data-eve]'); await press(k, '.eve [data-act=alloff]'); k.$('.eve [data-close]').click(); assert.match(k.text('.say'), /2 lights turned off\.Undo/); const n = k.hass.calls.length; k.$('.say button').click(); await ticks(); assert.equal(k.hass.calls.length, n + 2);
  await press(k, '[data-eve]'); k.hass.callService = () => Promise.reject(new Error('not allowed')); await press(k, '.eve [data-act=alloff]'); assert.match(k.text('.eve .told'), /Could not turn off: not allowed/);
});

test('contact lost with the sheet open: the last state with its time, and no button works; an alarm closes the sheet', async () => {
  const k = await open(at(22), { 'lock.front': ['unlocked', { friendly_name: 'Front door' }] }); await press(k, '[data-eve]'); const h = k.hass; k.hass = { ...h, connected: false }; await ticks(); assert.match(sheet(k), /No connection to Home Assistant/); h.calls.length = 0;
  await press(k, '.eve [data-act=lock]'); await press(k, '.eve [data-act=alloff]'); assert.equal(h.calls.length, 0); assert.match(k.text('.eve .told'), /No connection/);
  await k.next(later(h, { 'binary_sensor.smoke': ['on', { device_class: 'smoke', friendly_name: 'Smoke alarm' }] })); assert.equal(k.$('.eve').open, false); assert.match(k.text('.state'), /Smoke alarm/);
});

test('a door opens in Home Assistant with the sheet closed, and Back closes the sheet', async () => {
  const k = await open(at(22), { 'binary_sensor.d': ['on', { device_class: 'door', friendly_name: 'Terrace door' }] }), asked = []; k.more = (e) => asked.push(e); await press(k, '[data-eve]'); assert.equal(typeof k._sheet(), 'function', 'the frame knows that something lies open');
  await press(k, '.eve .more[data-more]'); assert.deepEqual(asked, ['binary_sensor.d']); assert.equal(k.$('.eve').open, false); await press(k, '[data-eve]'); k._sheet()(); assert.equal(k.$('.eve').open, false);
});

test('the same count as "Good night" in the 3D card', async () => {
  const { leftover } = await get('goodnight.js'), h = house({ ...LAMPS, 'lock.front': ['unlocked', {}], 'binary_sensor.d': ['on', { device_class: 'door' }] }), s = S.homeNow(h, {}, { now: at(22) }), rooms = [{ id: 'kitchen', nameLabel: 'Kitchen', lights: ['light.k1', 'light.k2'] }, { id: 'bath', nameLabel: 'Bath', lights: ['light.b1'] }], list = L.rows(h, rooms, new Set());
  const k = E.checkNow(h, {}, { s, list, sum: L.lampSum(h, list) }); assert.equal(k.n, leftover({ poster: [...k.things.map(() => ({ important: true })), ...k.lit] })); assert.equal(k.n, 4);
});

test('names from Home Assistant cannot become markup', async () => {
  const evil = '<img src=x>', k = await open(at(22), { 'lock.front': ['unlocked', { friendly_name: evil }] }); await press(k, '[data-eve]'); assert.equal(k.$('.eve img'), null); assert.ok(sheet(k).includes(evil));
  assert.ok(!A.agendaHtml(house(), { rows: [{ when: evil, title: evil, who: evil }], more: 0 }).includes('<img'));
});

// ---------- today and tomorrow ----------
const ev = (summary, start, end) => ({ summary, start: typeof start === 'number' ? { dateTime: new Date(start).toISOString() } : { date: start }, end: typeof end === 'number' ? { dateTime: new Date(end).toISOString() } : { date: end } });
const rowsAt = (now, list, c = { calendars: ['calendar.f'] }, h = house({ 'calendar.f': ['off', { friendly_name: 'Family' }] })) => A.agendaRows(h, A.chosen(c), new Map([['calendar.f', { events: list.map(A.eventOf) }]]), now);
const said = (r) => r.rows.map((x) => `${x.when}: ${x.title}`);

test('at most three: what goes on, the rest of today, whole days, tomorrow; what is over and what comes later is left out', () => {
  const list = [ev('Week 52', '2026-12-21', '2026-12-28'), ev('Morning', at(8), at(9)), ev('Dentist', at(15), at(16)), ev('Work', at(9), at(17)), ev('Eve', '2026-12-24', '2026-12-25'), ev('Lunch', at(12, 0, 24), at(13, 0, 24)), ev('Later', at(9, 0, 25), at(10, 0, 25))], r = rowsAt(at(13), list);
  assert.deepEqual(said(r), ['Now, until 17:00: Work', 'Today 15:00: Dentist', 'Today, all day: Week 52']); assert.equal(r.more, 2); assert.equal(r.rows[0].on, true);
  assert.deepEqual(said(rowsAt(at(18), list)), ['Today, all day: Week 52', 'Tomorrow 12:00: Lunch', 'Tomorrow, all day: Eve']);
  assert.match(A.agendaHtml(house(), r), /2 more/);
});

test('midnight: what goes on past it, what ends at it, and a new day', () => {
  const list = [ev('Party', at(20), at(1, 30, 24)), ev('Film', at(21), at(0, 0, 24)), ev('Train', at(0, 10, 24), at(5, 0, 24)), ev('Eve', '2026-12-24', '2026-12-25'), ev('Little eve', '2026-12-23', '2026-12-24')];
  assert.deepEqual(said(rowsAt(at(23, 59), list)), ['Now, until 01:30: Party', 'Now, until 00:00: Film', 'Today, all day: Little eve']);
  assert.deepEqual(said(rowsAt(at(0, 0, 24), list)), ['Now, until 01:30: Party', 'Today 00:10: Train', 'Today, all day: Eve']);
  assert.deepEqual(said(rowsAt(at(0, 10, 24), list)).slice(0, 2), ['Now, until 01:30: Party', 'Now, until 05:00: Train']); assert.deepEqual(said(rowsAt(at(0, 0, 25), list)), ['Today and tomorrow: Nothing planned']);
});

test('whole days are days here, not midnight in Greenwich; an end that is missing or wrong is mended', () => {
  const x = A.eventOf(ev('Eve', '2026-12-24', '2026-12-25')); assert.equal(x.start, at(0, 0, 24)); assert.equal(x.end, at(0, 0, 25)); assert.equal(A.eventOf({ summary: 'A', start: '2026-12-24' }).end, at(0, 0, 25)); assert.equal(A.eventOf(ev('A', '2026-12-24', '2026-12-24')).end, at(0, 0, 25));
  assert.equal(A.eventOf({ summary: 'A' }), null); assert.equal(rowsAt(at(9), [{ start: { dateTime: iso(10) }, end: { dateTime: iso(11) } }]).rows[0].title, 'Busy');
});

test('no calendar without a choice; the bins are not said twice; one invitation in two calendars is one', () => {
  assert.deepEqual(A.chosen({}), []); assert.deepEqual(A.chosen({ calendars: ['calendar.bin', 'calendar.f', 'calendar.f', 'light.x', 7], bins: 'calendar.bin' }), [{ entity: 'calendar.f' }]);
  const h = house({ 'calendar.f': ['off', {}], 'calendar.g': ['off', {}] }), one = { events: [A.eventOf(ev('Party', at(18), at(20)))] }; assert.equal(A.agendaRows(h, A.chosen({ calendars: ['calendar.f', 'calendar.g'] }), new Map([['calendar.f', one], ['calendar.g', one]]), at(9)).rows.length, 1);
});

test('a calendar that cannot be read says "Not responding" and always has a place', async () => {
  const c = { calendars: [{ entity: 'calendar.f', name: 'Family' }, { entity: 'calendar.w', name: 'Work' }] }, full = [1, 2, 3, 4].map((n) => A.eventOf(ev('E' + n, at(10 + n), at(11 + n)))), h = house({ 'calendar.f': ['off', {}], 'calendar.w': ['off', {}] }), r = (w, hh = h) => A.agendaRows(hh, A.chosen(c), new Map([['calendar.f', { events: full }], ['calendar.w', w]]), at(9));
  assert.deepEqual(said(r({ bad: true })), ['Today 11:00: E1', 'Today 12:00: E2', 'Work: Not responding']); assert.equal(r({ bad: true }).more, 2);
  assert.deepEqual(said(r({ events: [] }, house({ 'calendar.f': ['off', {}] }))).at(-1), 'Work: Not responding', 'gone from Home Assistant'); assert.deepEqual(said(r({ events: [] }, house({ 'calendar.f': ['unavailable', {}], 'calendar.w': ['off', {}] }))), ['Family: Not responding']);
  assert.deepEqual(said(A.agendaRows(h, A.chosen(c), new Map(), at(9))), ['Today and tomorrow: Loading …']);
});

test('Home asks for today and tomorrow, says when it fails, asks again when the calendar changes, after five minutes and on a new day', async () => {
  const asked = []; let answer = async () => [ev('Dentist', at(15), at(16))]; const callApi = (m, p) => { asked.push([m, p]); return answer(); };
  const k = await open(at(10), { 'calendar.f': ['off', { friendly_name: 'Family' }] }, { calendars: ['calendar.f'] }, { callApi }), n = () => asked.length; assert.equal(n(), 1);
  const [, path, q] = /^calendars\/(calendar\.f)\?(.*)$/.exec(asked[0][1]), u = new URLSearchParams(q); assert.equal(path, 'calendar.f'); assert.deepEqual([u.get('start'), u.get('end')], [iso(0), iso(0, 0, 25)]); assert.match(k.text('.agenda'), /Today 15:00Dentist/);
  k.redraw(); await ticks(); assert.equal(n(), 1); mock.timers.setTime(at(10, 1)); await k.next(later(k.hass, { 'calendar.f': ['off', { friendly_name: 'Family', message: 'New' }] }, { callApi })); assert.equal(n(), 2, 'the calendar has changed');
  answer = async () => { throw { status_code: 500 }; }; mock.timers.setTime(at(10, 7)); k.redraw(false); await ticks(); assert.equal(n(), 3); assert.match(k.text('.agenda'), /FamilyNot responding/); assert.ok(!k.text('.agenda').includes('Dentist'));
  answer = async () => [ev('Dentist', at(15), at(16))]; mock.timers.setTime(at(10, 8)); k.redraw(false); await ticks(); assert.match(k.text('.agenda'), /Dentist/); assert.equal(n(), 4);
  mock.timers.setTime(at(15, 5)); k.redraw(false); await ticks(); assert.match(k.text('.agenda'), /Now, until 16:00Dentist/); assert.ok(k.$('.agenda .now'));
  mock.timers.setTime(at(23, 58)); k.redraw(false); await ticks(); const m = n(); mock.timers.setTime(at(0, 0, 24)); k.redraw(false); await ticks(); assert.equal(n(), m + 1); assert.match(asked.at(-1)[1], new RegExp(encodeURIComponent(iso(0, 0, 24))));
});

test('without a choice Home asks nothing and has no such row', async () => { let n = 0; const k = await open(at(10), { 'calendar.f': ['on', {}] }, {}, { callApi: async () => { n++; return []; } }); assert.equal(n, 0); assert.equal(k.text('.agenda'), ''); });
