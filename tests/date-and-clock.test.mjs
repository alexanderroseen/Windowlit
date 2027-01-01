// Dates and clock times as the home writes them: the country, the date format and the clock chosen in Home Assistant, and nothing written by hand.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
process.env.TZ = 'Europe/Stockholm';
import './dashboard-page.mjs';
const base = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url), load = (f) => import(new URL(f, base));
const L = await load('lang.js'), C = await load('camera-live.js'), K = await load('ui/kurva.js'), B = await load('ui/price-bars.js'), E = await load('dashboard-energy.js'), S = await load('source-row.js'), P = await load('parts.js'), D = await load('system/day.js'), A = await load('dashboard-air.js'), { Clips } = await load('clip.js');
const at = new Date(2026, 3, 3, 21, 40), now = new Date(2026, 3, 4, 9), H = 3600e3, plain = (s) => s.replace(/[\u202f\u00a0]/g, ' '), text = (s) => plain(s.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
const home = (language, country, time_format, more = {}) => ({ language, locale: { language, time_format, date_format: 'language', ...more }, config: { country }, states: {} });
/** The language packs are fetched from the integration in a real home. Here the home answers with an empty one, which is enough for dates and clocks. */
async function speak(h) {
  const code = h.language.split('-')[0], was = globalThis.fetch; if (code === 'en') { await L.loadLanguage(h); L.t(h, 'x'); return h; }
  h.connection = {}; h.callWS = async (m) => (/info/.test(m.type) ? { languages: ['en', code], files: { ['lang/' + code + '.json']: '/x/' + code } , base: '/x/' } : {});
  globalThis.fetch = async () => ({ ok: true, json: async () => ({}) }); try { await L.loadLanguage(h); } finally { globalThis.fetch = was; } L.t(h, 'x'); return h;
}
// country, language, clock, the date, the clock time, the axis
const HOMES = [
  ['US', 'en', '12', 'Apr 3', '9:40 PM', '12 AM 6 AM 12 PM 6 PM 12 AM'], ['US', 'en', '24', 'Apr 3', '21:40', '00 06 12 18 24'],
  ['GB', 'en-GB', '12', '3 Apr', '9:40 pm', '12 am 6 am 12 pm 6 pm 12 am'], ['GB', 'en-GB', '24', '3 Apr', '21:40', '00 06 12 18 24'],
  ['SE', 'sv', '12', '3 apr.', '09.40 em', '12 fm 6 fm 12 em 6 em 12 fm'], ['SE', 'sv', '24', '3 apr.', '21.40', '00 06 12 18 24'],
  ['DE', 'de', '12', '3. Apr.', '09:40 PM', '12 AM 6 AM 12 PM 6 PM 12 AM'], ['DE', 'de', '24', '3. Apr.', '21:40', '00 06 12 18 24'],
  ['FI', 'fi', '12', '3.4.', '09.40 ip.', '12 ap. 6 ap. 12 ip. 6 ip. 12 ap.'], ['FI', 'fi', '24', '3.4.', '21.40', '00 06 12 18 24'],
];
const day = Array.from({ length: 24 }, (_, i) => { const t = new Date(2026, 3, 3, i).getTime(); return { t, to: t + H }; });

for (const [land, language, clock, date, time, axis] of HOMES) test(`${land}, ${clock} hours: the same date, clock and axis everywhere`, async () => {
  const h = await speak(home(language, land, clock)); assert.equal(L.lang(h), language.split('-')[0], 'the language is in use');
  assert.equal(plain(L.shortDate(h, at)), date); assert.equal(plain(L.shortDate(null, at)), date, 'also where no hass is at hand'); assert.equal(plain(L.hhmm(h, at)), time);
  assert.equal(plain(C.deadText('Porch', { last_changed: at.toISOString() }, now, h)), `Porch has not responded since ${date} ${time}.`);
  assert.equal(plain(C.deadText('Porch', { last_changed: at.toISOString() }, at, h)), `Porch has not responded since ${time}.`);
  assert.equal(plain(Clips.prototype.when.call({}, at.getTime())), `${date} ${time}`);
  assert.equal(text(E.axis({ hours: day })), axis);
  const bars = text(B.bars({ poster: day.map((x) => ({ ...x, v: 1 })), nowT: 0, fmt: String, axisLine: String, heading: '', source: 'x', period: 'y', label: 'z' })); assert.ok(bars.includes(axis), bars.slice(0, 200));
  assert.ok(plain(S.text({ type: 'mqtt', since: at.getTime() }).text).includes(time));
  const [from] = P.CHOICE.filter((r) => r[0] === 'vila_nightFrom'); assert.equal(from[5][0][0], '22', 'what is saved is the number of the hour'); assert.equal(plain(from[5][0][1]), plain(L.hhmm(h, new Date(2026, 0, 1, 22)))); assert.equal(from[5].length, 24);
});

test('the date format chosen in Home Assistant decides the order, and an English home outside the United States says the day first', async () => {
  const s = async (language, country, date_format, date_format_custom) => plain(L.shortDate(await speak(home(language, country, '24', { date_format, date_format_custom })), at));
  assert.equal(await s('en', 'US', 'DMY'), '3 Apr'); assert.equal(await s('en-GB', 'GB', 'MDY'), 'Apr 3'); assert.equal(await s('en', 'US', 'YMD'), 'Apr 3'); assert.equal(await s('en-GB', 'GB', 'YMD'), '3 Apr');
  assert.equal(await s('en', 'US', 'custom', 'DD.MM.YYYY'), '3 Apr'); assert.equal(await s('en-GB', 'GB', 'custom', 'M/D/YY'), 'Apr 3'); assert.equal(await s('en', 'US', 'custom', 'YYYY-MM-DD'), 'Apr 3'); assert.equal(await s('en', 'US', 'custom'), 'Apr 3');
  assert.equal(await s('en', 'SE', 'language'), '3 Apr'); assert.equal(await s('en', undefined, 'language'), 'Apr 3', 'English without a country is American, as in Home Assistant');
  assert.equal(await s('de', 'DE', 'MDY'), 'Apr. 3'); assert.equal(await s('fi', 'FI', 'MDY'), '4.3.'); assert.equal(await s('sv', 'SE', 'YMD'), '3 apr.'); assert.equal(await s('sv', 'SE', 'DMY'), '3 apr.');
  assert.match(await s('en', 'US', 'system'), /^(3 Apr|Apr 3)$/); assert.equal(await s('en_GB', 'GB', 'language'), '3 Apr'); assert.equal(await s('en', 'not a country', 'language'), 'Apr 3');
  assert.doesNotThrow(() => L.shortDate(null, 'no date'));
});

test('no date and no clock time is written by hand', () => {
  // What is saved, sent to Home Assistant or becomes a file name is never translated. The rest belongs to other files and is known: each number may only go down.
  const KEPT = { 'patterns.js': 1, 'clip.js': 1, 'quick-render.js': 2, 'idle-bin.js': 1, 'flag-days.js': 1 };
  const HAND = [/getDate\(\)[^;]{0,24}getMonth\(\)/, /getMonth\(\) \+ 1\)?\)?[^;]{0,24}getDate\(\)\}?/, /getHours\(\)\)?\.padStart/, /Math\.floor\(m \/ 60\)\)\.padStart|m \/ 60 \| 0\)\.padStart/, /padStart\(2, "0"\) \+ ":00"/, /toLocaleTimeString\(/, /toLocale(Date|Time)?String\("[a-z]/, /month: "(numeric|2-digit)"/, /dateStyle: "short"/];
  const count = {}; for (const f of readdirSync(base, { recursive: true }).map((x) => String(x).replaceAll('\\', '/')).filter((x) => x.endsWith('.js') && x !== 'lang.js' && x !== 'ui/kurva.js'))
    for (const l of readFileSync(new URL(f, base), 'utf8').split('\n')) if (HAND.some((r) => r.test(l)) && !/Date\.UTC\(|new Date\([a-z]+\.getFullYear\(\), [a-z]+\.getMonth\(\), [a-z]+\.getDate\(\)|en-CA|"en-US"/.test(l)) (count[f] ||= []).push(l.trim().slice(0, 160));
  for (const [f, l] of Object.entries(count)) assert.ok(l.length <= (KEPT[f] || 0), `fn/${f} writes a date or a clock time by hand. Use shortDate() and hhmm() from lang.js, or tim() from ui/kurva.js on an axis:\n${l.join('\n')}`);
  assert.ok(HAND[0].test('`${d.getDate()}/${d.getMonth() + 1} `') && HAND[2].test('String(d.getHours()).padStart(2, "0")') && HAND[6].test('d.toLocaleString("sv-SE")'), 'the check sees what it is for');
});

test('just after midnight the hour that has begun is nothing so far, not a missing value', async () => {
  const mid = new Date(2026, 3, 4).getTime(), ask = async (t, o = {}) => { const h = { ...home('en-GB', 'GB', '24'), connection: {}, states: { 'sensor.c': { entity_id: 'sensor.c', state: '650', attributes: {} } }, callWS: async (m) => { const step = m.period === 'hour' ? H : 3e5, out = {}; for (const id of m.statistic_ids) { out[id] = []; const end = m.period === 'hour' ? Math.floor(t / H) * H : t; for (let q = Date.parse(m.start_time); q + step <= end; q += step) if (!o.dead || q < t - o.dead) out[id].push({ start: q, end: q + step, change: step / H, mean: 600, min: 590, max: 610 }); } return out; } }; L.t(h, 'x');
    const e = await D.electricityDay(h, { parts: { gridIn: [{ id: 'sensor.in' }], sunEnergy: [{ id: 'sensor.sun' }] } }, { now: t }), a = await D.airDay(h, 'co2', [{ id: 'k', nameLabel: 'K', e: 'sensor.c' }], { now: t }); return { h, e, a }; };
  let { h, e, a } = await ask(mid + 2 * 60e3); assert.equal(e.index, 0); assert.equal(e.hours[0].v, null, 'the data never says 0 for what is not known'); assert.equal(e.missing, 0); const shown = E.begun(e); assert.equal(shown.total, 0); assert.equal(shown.hours[1].v, null);
  const s = text(E.dayHtml(h, { day: e, month: {} })); assert.doesNotMatch(s, /no value|nothing from yesterday/); assert.match(s, /Solar panels: 0 kWh/); assert.match(s, /so far/);
  assert.equal(a.state, 'ok'); assert.equal(a.rooms[0].hours[0].v, 650); assert.equal(a.rooms[0].hours[0].partial, true); assert.match(text(A.kindHtml(h, E, 'co2', 'sensor.c', a)), /Highest 650 ppm around 00:00/);
  ({ e, a } = await ask(mid + 12 * 60e3)); assert.ok(e.total > 0); assert.equal(a.rooms[0].hours[0].v, 600, 'the five-minute values take over');
  // A meter that has been silent all the evening, and an hour that is well under way, are still missing values.
  ({ e, a } = await ask(mid + 2 * 60e3, { dead: 6 * H })); assert.equal(E.begun(e), e); assert.equal(e.hours[0].v, null); assert.equal(a.state, 'nodata');
  ({ e, a } = await ask(mid + 40 * 60e3, { dead: 41 * 60e3 })); assert.equal(E.begun(e), e); assert.equal(e.hours[0].v, null); assert.match(text(E.dayHtml(h, { day: e, month: {} })), /no value/); assert.equal(a.state, 'nodata');
});

test('the sign at the bin, the date in a photo, since when somebody is home and the season follow the order of the home', async () => {
  const { binDay } = await load('idle-bin.js'), { withYear } = await load('photo.js'), { ga } = await load('find.js'), season = (await load('season.js')).default;
  const since = new Date(2026, 3, 3, 21, 40), eve = new Date(2026, 11, 22, 21);
  const row = (h, lat) => { const o = {}, k = { _hass: h, _data: { surroundings: { geo: { lat, lon: 1 } } }, _season: 'host' }; season.draw.call({ k, rad: { querySelectorAll: () => [], classList: { toggle() {} }, querySelector: () => null }, txt: o, openUp() {} }); return text(o.innerHTML); };
  for (const [land, language, clock, bin, year, home1, north, south] of [
    ['US', 'en', '12', 'Dec 23', 'Apr 3, 2026', 'Apr 3 9:40 PM', 'Sep 15', 'Mar 15'], ['GB', 'en-GB', '24', '23 Dec', '3 Apr 2026', '3 Apr 21:40', '15 Sept', '15 Mar'],
    ['SE', 'sv', '24', '23 dec.', '3 apr. 2026', '3 apr. 21.40', '15 sep.', '15 mars'], ['FI', 'fi', '24', '23.12.', '3.4.2026', '3.4. 21.40', '15.9.', '15.3.']]) {
    const h = await speak(home(language, land, clock)); h.states['person.a'] = { state: 'home', last_changed: since.toISOString() };
    assert.equal(plain(binDay(h, 1, eve)), bin); assert.equal(binDay(h, 0, eve), 'Today'); assert.equal(plain(withYear(h, since)), year);
    assert.ok(plain(ga({ _hass: h }, { type: 'person', id: 'person.a', nm: 'A' })).includes(home1), land);
    assert.ok(row(h, 60).includes(`· ${north},`), row(h, 60)); assert.ok(row(h, -30).includes(`· ${south},`), row(h, -30));
  }
  // The day of the bin is the one at home, also when the screen is in another time zone.
  const far = await speak(home('en', 'US', '12')); far.config.time_zone = 'Pacific/Auckland'; assert.equal(plain(binDay(far, 1, eve)), 'Dec 24');
});

test('a day and a month are never put together beside shortDate in the files that have it', () => {
  for (const f of ['devices3d.js', 'door-choice.js', 'energy.js', 'robots.js', 'find.js', 'heat.js', 'image-mode.js', 'network.js', 'settings.js', 'season.js', 'photo.js']) {
    const s = readFileSync(new URL(f, base), 'utf8'); assert.match(s, /shortDate\(/, f); assert.doesNotMatch(s, /toLocale(Date|Time)?String\([^)]*(day|dateStyle): "/, f);
  }
});

test('when nothing is chosen in Home Assistant the clock follows the language', () => {
  const of = (language, time_format = 'language') => L.cycle(home(language, 'XX', time_format));
  assert.deepEqual(['en', 'en-US', 'en-GB', 'sv', 'de', 'nb'].map((l) => of(l)), ['h12', 'h12', 'h23', 'h23', 'h23', 'h23']);
  assert.equal(of('en', '24'), 'h23'); assert.equal(of('sv', '12'), 'h12'); assert.equal(L.cycle({ locale: { language: 'en' }, states: {} }), 'h23', 'a home that says nothing about its clock');
});

test('a long date has the day and the month in the same order as a short one, and am and pm are written as in the country', async () => {
  const LONG = { weekday: 'long', day: 'numeric', month: 'long' }, of = async (language, country, clock, more) => { const h = await speak(home(language, country, clock, more)); return [L.shortDate(h, at), L.dateText(h, at, LONG), L.hhmm(h, at)].map(plain); };
  for (const [a, want] of [
    [['en', 'US', '12'], ['Apr 3', 'Friday, April 3', '9:40 PM']], [['en', 'CA', '12'], ['Apr 3', 'Friday, April 3', '9:40 p.m.']], [['en-GB', 'GB', '12'], ['3 Apr', 'Friday 3 April', '9:40 pm']], [['en', 'AU', '12'], ['3 Apr', 'Friday 3 April', '9:40 pm']], [['en', 'US', '24'], ['Apr 3', 'Friday, April 3', '21:40']],
    [['en', 'US', '12', { date_format: 'DMY' }], ['3 Apr', 'Friday 3 April', '9:40 PM']], [['en-GB', 'GB', '24', { date_format: 'MDY' }], ['Apr 3', 'Friday, April 3', '21:40']],
    // The words are English, and the order is that of the language that is not there: en-EG alone would be answered as the US.
    [['he', 'IL', '24'], ['3 Apr', 'Friday 3 April', '21:40']], [['ar', 'EG', '12'], ['3 Apr', 'Friday 3 April', '9:40 pm']], [['fa', 'IR', '24'], ['3 Apr', 'Friday 3 April', '21:40']],
    // As before
    [['en', 'SE', '24'], ['3 Apr', 'Friday 3 April', '21:40']], [['en', 'DE', '12'], ['3 Apr', 'Friday 3 April', '09:40 pm']], [['sv', 'SE', '24'], ['3 apr.', 'fredag 3 april', '21.40']], [['de', 'DE', '24'], ['3. Apr.', 'Freitag, 3. April', '21:40']], [['de', 'DE', '12'], ['3. Apr.', 'Freitag, 3. April', '09:40 PM']]]) {
    if (['he', 'ar', 'fa'].includes(a[0])) { const h = home(...a); L.lang(h); assert.deepEqual([L.shortDate(h, at), L.dateText(h, at, LONG), L.hhmm(h, at)].map(plain), want, a.join()); } else assert.deepEqual(await of(...a), want, a.slice(0, 3).join());
  }
});
