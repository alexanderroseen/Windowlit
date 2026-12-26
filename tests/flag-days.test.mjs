/* Flag days: five countries with a list of their own, ten with their national day, a calendar or a sensor of one's own, and the flag that goes up. */
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
const base = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url), load = (f) => import(new URL(f, base));
const { dayIn, easter, today, flagDay, flagNote, holidays, LISTED, WITH_NATIONAL_DAY } = await load('flag-days.js'), { FLAGS } = await load('flag-drawings.js'), { close, flag } = await load('idle-flag.js');
const on = (date, time = '12:00') => new Date(`${date}T${time}:00`), iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const home = (country, states = {}, more = {}) => ({ config: { country, language: 'en' }, language: 'en', states, ...more });
const year = (land, y) => { const out = {}; for (let d = new Date(y, 0, 1, 12); d.getFullYear() === y; d.setDate(d.getDate() + 1)) { const x = dayIn(land, d); if (x) out[iso(d).slice(5)] = x.name; } return out; };
const EASTER = { 2026: '2026-04-05', 2027: '2027-03-28', 2028: '2028-04-16', 2029: '2029-04-01', 2030: '2030-04-21' }, plus = (date, n) => { const d = on(date); d.setDate(d.getDate() + n); return d; };

test('Sweden has the same flag days as before, all days of 2026 and 2027', () => {
  const always = { '01-01': "New Year's Day", '01-28': "The King's name day", '03-12': "The Crown Princess's name day", '04-30': "The King's Birthday", '05-01': 'May Day', '06-06': 'National Day of Sweden', '07-14': "Crown Princess's birthday", '08-08': "The Queen's name day",
    '10-24': 'United Nations Day', '11-06': 'Gustavus Adolphus Day', '12-10': 'Nobel Day', '12-23': "The Queen's Birthday", '12-25': 'Christmas Day' };
  assert.deepEqual(year('SE', 2026), { ...always, '04-05': 'Easter Day', '05-24': 'Whit Sunday', '06-20': 'Midsummer Day', '09-13': 'Election Day' });
  assert.deepEqual(year('SE', 2027), { ...always, '03-28': 'Easter Day', '05-16': 'Whit Sunday', '06-26': 'Midsummer Day' });
});
test('Easter and what follows it, 2026 to 2030, in every country with a list', () => {
  for (const [y, date] of Object.entries(EASTER)) {
    assert.equal(iso(easter(+y)), date);
    for (const land of ['SE', 'NO', 'DK', 'IS']) { assert.equal(dayIn(land, on(date)).name, 'Easter Day', land + y); assert.equal(dayIn(land, plus(date, 49)).name, 'Whit Sunday', land + y); }
    for (const land of ['DK', 'IS']) assert.deepEqual(dayIn(land, plus(date, -2)), { name: 'Good Friday', half: true }, land + y);
    for (const land of ['SE', 'NO', 'FI']) assert.notEqual(dayIn(land, plus(date, -2))?.half, true, land + y);
    assert.equal(dayIn('DK', plus(date, 39)).name, 'Ascension Day'); assert.notEqual(dayIn('FI', on(date))?.name, 'Easter Day', 'not a flag day in Finland');
  }
});
test('Norway: the list that applies from 2027, and the election', () => {
  assert.deepEqual(year('NO', 2027), { '01-01': "New Year's Day", '01-21': "Crown Princess Ingrid Alexandra's birthday", '02-06': 'Sami National Day', '03-28': 'Easter Day', '05-01': 'May Day', '05-08': 'Liberation and Veterans Day', '05-16': 'Whit Sunday', '05-17': 'Constitution Day', '06-07': 'Dissolution of the union in 1905',
    '07-04': "Queen Sonja's birthday", '07-20': "King Haakon's birthday", '07-29': "Saint Olaf's Day", '08-19': "Queen Mette-Marit's birthday", '12-25': 'Christmas Day' });
  assert.deepEqual([2025, 2026, 2027, 2028, 2029, 2030].map((y) => Object.entries(year('NO', y)).find(([, n]) => n === 'Election Day')?.[0]), ['09-08', undefined, undefined, undefined, '09-10', undefined]);
});
test('Denmark: the list of the Ministry of Justice, half-mast until noon on 9 April, and the flags of Greenland and the Faroe Islands', () => {
  assert.deepEqual(Object.keys(year('DK', 2027)), ['01-01', '02-05', '02-06', '03-26', '03-28', '04-09', '04-16', '04-21', '04-29', '05-05', '05-06', '05-16', '05-26', '06-05', '06-07', '06-15', '06-21', '07-29', '09-05', '10-15', '12-25']);
  assert.equal(dayIn('DK', on('2027-04-09', '11:59')).half, true); assert.equal(dayIn('DK', on('2027-04-09', '12:00')).half, undefined);
  assert.equal(dayIn('DK', on('2027-06-21')).land, 'GL'); assert.equal(dayIn('DK', on('2027-07-29')).land, 'FO'); assert.equal(today(on('2027-06-05'), home('DK'), {}).land, 'DK');
});
test('Finland: the decree and the State Calendar, and the votes that move when Easter is near', () => {
  // https://almanakka.helsinki.fi: Flag days in Finland in 2027
  assert.deepEqual(Object.keys(year('FI', 2027)), ['02-05', '02-28', '03-19', '04-09', '04-18', '04-27', '05-01', '05-09', '05-12', '05-16', '06-04', '06-26', '07-06', '08-28', '10-01', '10-10', '10-24', '11-06', '11-14', '11-20', '12-06', '12-08']);
  assert.equal(year('FI', 2027)['05-09'], "Mother's Day", 'before Europe Day the same day'); assert.equal(year('FI', 2026)['11-08'], "Father's Day");
  const votes = (y) => Object.entries(year('FI', y)).filter(([, n]) => n === 'Election Day').map(([d]) => d);
  assert.deepEqual([2023, 2024, 2025, 2026, 2027, 2028, 2029, 2030].map(votes), [['04-02'], ['01-28'], ['04-13'], [], ['04-18'], [], ['04-15'], ['01-27']]);
});
test("Iceland: the presidential decree, the first day of summer and Seamen's Day", () => {
  assert.deepEqual(Object.keys(year('IS', 2027)), ['01-01', '03-26', '03-28', '04-22', '05-01', '05-16', '06-06', '06-17', '10-11', '11-16', '12-01', '12-25']);
  const find = (y, name) => Object.entries(year('IS', y)).filter(([, n]) => n === name).map(([d]) => d).join();
  assert.deepEqual([2026, 2027, 2028, 2029, 2030].map((y) => find(y, 'First Day of Summer')), ['04-23', '04-22', '04-20', '04-19', '04-25']);
  // a week later when Whit Sunday is the first Sunday in June (2022, 2028), and not when Whit Sunday is 31 May (2020)
  assert.deepEqual([2020, 2022, 2026, 2027, 2028, 2029, 2030].map((y) => find(y, "Seamen's Day")), ['06-07', '06-12', '06-07', '06-06', '06-11', '06-03', '06-02']);
});
test('ten more countries have their national day and nothing else', () => {
  const days = { DE: '10-03', US: '07-04', CA: '07-01', AU: '01-26', NL: '04-27', FR: '07-14', BE: '07-21', IT: '06-02', CH: '08-01', AT: '10-26' };
  assert.deepEqual([...WITH_NATIONAL_DAY].sort(), Object.keys(days).sort());
  for (const [land, day] of Object.entries(days)) for (const y of [2026, 2027, 2028, 2029]) assert.deepEqual(Object.keys(year(land, y)), [day], land + y);
  assert.deepEqual([2025, 2031].map((y) => Object.keys(year('NL', y))), [['04-26'], ['04-26']], "King's Day is on the Saturday when the 27th is a Sunday");
});

const calendar = (location, message, state = 'on') => ({ states: { 'calendar.h': { entity_id: 'calendar.h', state, attributes: { friendly_name: 'Holidays', location, message } } }, entities: { 'calendar.h': { platform: 'holiday' } } });
const withCalendar = (country, ...a) => { const { states, entities } = calendar(...a); return home(country, states, { entities }); };
test('the calendar of Holiday gives a holiday its name, and only the national day the flag', () => {
  assert.deepEqual(today(on('2027-03-26'), withCalendar('DE', 'Germany, BY', 'Karfreitag'), {}), { name: 'Karfreitag', flag: false, land: 'DE', half: false });
  assert.deepEqual(today(on('2027-10-03'), withCalendar('DE', 'Germany', 'Tag der Deutschen Einheit'), {}), { name: 'Tag der Deutschen Einheit', flag: true, land: 'DE', half: false });
  assert.equal(flagDay(on('2027-10-03'), withCalendar('DE', 'Germany', 'Allerheiligen', 'off'), {}), 'Day of German Unity');
  assert.equal(flagDay(on('2027-03-01'), withCalendar('DE', 'Germany', 'Karfreitag', 'off'), {}), null, 'the next holiday is not today');
  assert.deepEqual(today(on('2027-12-27'), withCalendar('GB', 'United Kingdom', 'Boxing Day'), {}), { name: 'Boxing Day', flag: false, land: 'GB', half: false });
  const german = withCalendar('DE', 'Deutschland', 'Ostermontag'); german.config.language = 'de'; assert.equal(flagDay(on('2027-03-29'), german, {}), 'Ostermontag', 'the name of the country in the language of the home');
});
test('a calendar of another country, or of another integration, says nothing about the home', () => {
  assert.equal(holidays(withCalendar('DE', 'United States', 'Thanksgiving')), null); assert.equal(holidays(withCalendar('NE', 'Nigeria', 'x')), null, 'Niger is not Nigeria');
  const other = withCalendar('DE', 'Germany', 'Birthday'); other.entities['calendar.h'].platform = 'local_calendar'; assert.equal(holidays(other), null);
  assert.equal(flagDay(on('2027-04-29'), withCalendar('SE', 'Sweden', 'Skärtorsdag'), {}), null, 'a country with its own list does not ask the calendar');
});
test('a source of one\'s own goes first, as before', () => {
  const found = home('SE', { 'sensor.flaggdag_i_dag': { state: 'Our own day' } }); assert.deepEqual(today(on('2027-02-02'), found, {}), { name: 'Our own day', flag: true, land: 'SE', half: false });
  for (const state of ['unknown', 'unavailable', 'none', 'ingen', 'nej', 'off', '']) assert.equal(flagDay(on('2027-06-06'), home('SE', { 'sensor.flaggdag_i_dag': { state } }), {}), null, state);
  const c = { flaggdag_ent: 'calendar.h' }, gb = withCalendar('GB', 'United Kingdom', 'Boxing Day'); assert.deepEqual(today(on('2027-12-27'), gb, c), { name: 'Boxing Day', flag: true, land: 'GB', half: false }, 'a chosen calendar raises the flag');
  assert.equal(flagDay(on('2027-06-06'), home('SE'), { flaggdag_ent: 'sensor.gone' }), null);
});
test('a home without a country has no flag days, a Swedish one has the Swedish', () => {
  for (const h of [home(undefined), home(''), home(null), {}, null]) for (const date of ['2027-01-01', '2027-06-06', '2027-10-03']) assert.equal(today(on(date), h, {}), null);
  assert.equal(flagDay(on('2027-06-06'), home('BR'), {}), null); assert.equal(flagDay(on('2027-09-07'), home('BR'), {}), null);
});
test('the settings say it when a country has no flag days, only one, or no flag', () => {
  const say = (land, part = 'flaggdag', c = {}) => flagNote(home(land), c, part, !!FLAGS[land]), own = { flaggdag_ent: 'sensor.mine' };
  for (const land of LISTED) for (const part of ['flaggdag', 'flaggstang']) assert.equal(say(land, part), '', land);
  assert.match(say('DE'), /only the national day.*Day of German Unity/); assert.match(say('BR'), /no flag days for your country/); assert.match(say('BR', 'flaggstang'), /no flag days for your country/); assert.match(say(undefined), /does not know which country/);
  assert.equal(say('BR', 'flaggdag', own), ''); assert.match(say('BR', 'flaggstang', own), /not drawn/); assert.equal(say('GB', 'flaggstang', own), ''); assert.match(say(undefined, 'flaggstang', own), /which country/);
});

test('the note stands below the switches in the settings', async () => {
  const { panel } = await load('idle-choice.js'), draw = async (h) => { const el = { innerHTML: '', addEventListener() {}, querySelector: () => null }; await panel({ k: { _hass: h, _config: {}, _readOut: async () => ({}) }, slopeDir: (id, name, html) => html }, el); return el.innerHTML; };
  assert.equal((await draw(home('BR'))).match(/There are no flag days for your country here/g).length, 2, 'below Flag day and below Flag pole'); assert.match(await draw(home('DE')), /only the national day/);
  assert.doesNotMatch(await draw(home('NO')), /no flag days|only the national day|not drawn/); assert.match(await draw(home('')), /does not know which country/);
  assert.match(await draw(home('BR', { 'calendar.mine': { attributes: { friendly_name: 'My calendar' } } })), /<option value="calendar.mine">My calendar/, 'a calendar can be chosen');
});

test('every country with a flag day has a drawn flag, and every piece lies on it', () => {
  for (const land of [...LISTED, ...WITH_NATIONAL_DAY, 'GL', 'FO']) assert.ok(FLAGS[land], land);
  for (const [land, { ratio, shapes }] of Object.entries(FLAGS)) for (const [colour, corners] of shapes) { assert.match(colour, /^#[0-9a-f]{6}$/); for (const [x, y] of corners) assert.ok(x > -1e-6 && x < ratio + 1e-6 && y > -1e-6 && y < 1 + 1e-6, `${land} ${x} ${y}`); }
});
/* The colour in a point: the last piece that covers it, as on a canvas. */
const inside = ([x, y], p) => p.reduce((s, [ax, ay], i) => { const [bx, by] = p[(i + 1) % p.length]; return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !s : s; }, false);
const at = (land, x, y) => FLAGS[land].shapes.findLast(([, p]) => inside([x, y], p))?.[0];
test('the flags have the right colours in the right places', () => {
  for (const [land, points] of Object.entries({
    SE: [[0.45, 0.35, '#006aa7'], [0.6, 0.1, '#fecc02'], [1.5, 0.5, '#fecc02'], [0.75, 0.35, '#006aa7']], NO: [[0.3, 0.1, '#ba0c2f'], [0.4, 0.1, '#ffffff'], [0.5, 0.1, '#00205b']], DK: [[0.4, 0.1, '#c8102e'], [0.5, 0.1, '#ffffff']], FI: [[0.4, 0.1, '#ffffff'], [0.6, 0.1, '#003580']],
    IS: [[0.3, 0.1, '#02529c'], [0.42, 0.1, '#ffffff'], [0.5, 0.1, '#dc1e35']], FO: [[0.1, 0.1, '#ffffff'], [0.4, 0.1, '#0065bd'], [0.5, 0.1, '#ed2939']], GL: [[0.58, 0.3, '#d00c33'], [0.58, 0.7, '#ffffff'], [1.3, 0.3, '#ffffff'], [1.3, 0.7, '#d00c33']],
    DE: [[1, 0.1, '#000000'], [1, 0.5, '#dd0000'], [1, 0.9, '#ffcc00']], NL: [[1, 0.1, '#ae1c28'], [1, 0.9, '#21468b']], AT: [[1, 0.1, '#c8102e'], [1, 0.5, '#ffffff'], [1, 0.9, '#c8102e']], FR: [[0.1, 0.5, '#000091'], [1.4, 0.5, '#e1000f']], BE: [[0.1, 0.5, '#000000'], [0.6, 0.5, '#fdda24'], [1.1, 0.5, '#ef3340']],
    IT: [[0.1, 0.5, '#008c45'], [1.4, 0.5, '#cd212a']], CH: [[0.1, 0.1, '#da291c'], [0.5, 0.25, '#ffffff'], [0.25, 0.5, '#ffffff']], CA: [[0.1, 0.5, '#d80621'], [1, 0.5, '#d80621'], [0.6, 0.1, '#ffffff'], [1, 0.95, '#ffffff']], US: [[1.8, 0.04, '#b31942'], [1.8, 0.1, '#ffffff'], [0.01, 0.01, '#0a3161'], [0.76 / 12, 7 / 130, '#ffffff']],
    AU: [[0.5, 0.75, '#ffffff'], [0.5, 0.25, '#c8102e'], [1.6, 0.54, '#ffffff'], [1.9, 0.9, '#012169']], GB: [[1, 0.5, '#c8102e'], [0.1, 0.09, '#c8102e'], [0.1, 0.02, '#ffffff'], [1.9, 0.91, '#c8102e'], [0.6, 0.05, '#012169']],
  })) for (const [x, y, colour] of points) assert.equal(at(land, x, y), colour, `${land} ${x} ${y}`);
  assert.equal(FLAGS.US.shapes.filter(([, p]) => p.length === 10).length, 50, 'fifty stars');
});

const canvas = () => ({ getContext: () => ({ beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, fill() {} }) });
test('the pole: as much cloth for every flag, lower at half-mast, and bare without a drawing', () => {
  const had = globalThis.document; globalThis.document = { createElement: canvas };
  try {
    const k = { _data: {} }, cloth = (land, half) => { const o = close(k, [2, 3], 0, land, half).children.at(-1); o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; return { w: b.max.x - b.min.x, top: o.position.y + b.max.y }; };
    for (const [land, { ratio }] of Object.entries(FLAGS)) { const { w, top } = cloth(land); assert.ok(Math.abs((w * w) / ratio - 2.73) < 1e-3, land); assert.ok(Math.abs(top - 6.38) < 0.01, land); assert.ok(Math.abs(cloth(land, true).top - 6.5 * 2 / 3) < 0.01, land); }
    assert.equal(close(k, [2, 3], 0, 'BR').children.length, 2);
  } finally { globalThis.document = had; }
});
test('the screensaver raises the flag only on a flag day, takes it down again, and shows no pole when there is no drawing', (T) => {
  const had = globalThis.document; globalThis.document = { createElement: canvas };
  T.mock.timers.enable({ apis: ['Date'], now: on('2027-04-09', '10:00') });
  try {
    const scene = { list: [], add(o) { this.list.push(o); o.parent = this; }, remove(o) { this.list = this.list.filter((x) => x !== o); } }, tv = (h, c = {}) => ({ k: { _hass: h, _config: c, _data: {}, _flagAt: [1, 2], _scen: scene }, view: { a: 0 } }), P = [[0, 0], [9, 0], [9, 9]], none = () => [];
    const dk = tv(home('DK')); flag(dk, P, none); assert.equal(dk.flUp, 'DK-half'); const first = dk.fl; flag(dk, P, none); assert.equal(dk.fl, first, 'not built again every time');
    T.mock.timers.setTime(on('2027-04-09', '12:01').getTime()); flag(dk, P, none); assert.equal(dk.flUp, 'DK'); assert.notEqual(dk.fl, first);
    T.mock.timers.setTime(on('2027-04-10').getTime()); flag(dk, P, none); assert.equal(dk.fl, null);
    const own = { 'sensor.x': { state: 'Our day' } }, c = { flaggdag_ent: 'sensor.x' };
    for (const [land, up] of [['BR', false], [undefined, false], ['GB', true], ['SE', true]]) { const x = tv(home(land, own), c); flag(x, P, none); assert.equal(!!x.fl, up, String(land)); }
    const off = tv(home('SE', own), { ...c, vila_flaggstang: false }); flag(off, P, none); assert.ok(!off.fl);
    const friday = withCalendar('DE', 'Germany', 'Karfreitag'), de = tv(friday); flag(de, P, none); assert.ok(!de.fl, 'a holiday is not a flag day');
  } finally { globalThis.document = had; }
});
