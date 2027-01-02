// The air in the rooms: which rooms have it, what is said in words, the day of one room, and the way back.
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
process.env.TZ = 'Europe/Stockholm';
import { page, home as house, ticks, clean } from './dashboard-page.mjs';
const F = '../custom_components/windowlit/www/windowlit/fn/', A = await import(F + 'dashboard-air.js'), E = await import(F + 'dashboard-energy.js'), { airDay } = await import(F + 'system/day.js');
const push = history.pushState; let steps = []; history.pushState = (s, t, url) => { steps.push(url || ''); history.state = s; if (url) push(s, t, url); }; history.replaceState = (s, t, url) => { history.state = s; if (url) push(s, t, url); };
afterEach(() => { clean(); steps = []; history.state = null; location.hash = ''; });
const H = 3600e3, T = (s) => new Date(s).getTime(), text = (s) => s.replace(/<[^>]+>/g, ' ').replace(/[\s\u00a0]+/g, ' ');
const co2 = (v) => [String(v), { device_class: 'carbon_dioxide', unit_of_measurement: 'ppm' }], damp = (v) => [String(v), { device_class: 'humidity', unit_of_measurement: '%' }];
const areas = { kitchen: { area_id: 'kitchen', name: 'Kitchen' }, bath: { area_id: 'bath', name: 'Bathroom' }, garden: { area_id: 'garden', name: 'Garden' } }, ROOMS = [{ id: 'k', nameLabel: 'Kitchen', area_id: 'kitchen' }, { id: 'b', nameLabel: 'Bathroom', area_id: 'bath' }, { id: 'h', nameLabel: 'Hall', area_id: 'hall' }];
const reg = (o) => Object.fromEntries(Object.entries(o).map(([e, a]) => [e, { entity_id: e, area_id: a }]));
const stats = (value, clock) => async (m) => { if (m.type !== 'recorder/statistics_during_period') throw { code: 'unknown_command' }; const now = clock(), step = m.period === 'hour' ? H : 3e5, end = m.period === 'hour' ? Math.floor(now / H) * H : now, out = {};
  for (const id of m.statistic_ids) { const l = []; for (let t = T(m.start_time); t + step <= end; t += step) { const v = value(id, t); if (v != null) l.push({ start: t, end: t + step, mean: v, min: v - 40, max: v + 60 }); } if (l.length) out[id] = l; } return out; };

test('only rooms with a sensor, one line each, in words', () => {
  const h = house({ 'sensor.kc': co2(1120), 'sensor.kh': damp(45), 'sensor.bh': damp(74), 'sensor.gh': damp(90) }, { areas, entities: reg({ 'sensor.kc': 'kitchen', 'sensor.kh': 'kitchen', 'sensor.bh': 'bath', 'sensor.gh': 'garden' }) }), l = A.airRooms(h, ROOMS);
  assert.deepEqual(l.map((r) => [r.nameLabel, r.co2, r.humidity]), [['Bathroom', null, 'sensor.bh'], ['Kitchen', 'sensor.kc', 'sensor.kh']]);
  const s = text(A.rowsHtml(h, l)); assert.match(s, /Kitchen The air is stuffy, 1,120 ppm, good humidity, 45 %/); assert.match(s, /Bathroom Very damp air, 74 %/); assert.doesNotMatch(s, /Hall|90/); assert.equal(A.rowsHtml(h, []), '');
  // Two rooms that share an area: the area has the name. A thermostat's own humidity has no history.
  assert.deepEqual(A.airRooms(h, [ROOMS[0], { id: 'k2', nameLabel: 'Pantry', area_id: 'kitchen' }]).map((r) => r.nameLabel), ['Kitchen']);
  const c = house({ 'climate.k': ['heat', { current_humidity: 40 }] }, { areas, entities: reg({ 'climate.k': 'kitchen' }) }); assert.deepEqual(A.airRooms(c, ROOMS), []);
});

test('the good rooms are one line when they are many: one that is damp, and one that does not respond, are always shown', () => {
  const st = (n) => Object.fromEntries([...Array.from({ length: n }, (_, i) => [`sensor.g${i}`, damp(45)]), ['sensor.wet', damp(74)], ['sensor.dead', ['unavailable', damp(0)[1]]]]), l = (n) => [...Array.from({ length: n }, (_, i) => ({ id: 'g' + i, nameLabel: 'Good ' + i, co2: null, humidity: 'sensor.g' + i })), { id: 'w', nameLabel: 'Bathroom', co2: null, humidity: 'sensor.wet' }, { id: 'd', nameLabel: 'Cellar', co2: null, humidity: 'sensor.dead' }];
  const h = house(st(4)), shut = A.rowsHtml(h, l(4)), open = A.rowsHtml(h, l(4), 0, true); assert.match(text(shut), /Bathroom Very damp air.*Cellar.*not responding.*Good air 4 rooms/); assert.doesNotMatch(shut, /Good 0/); assert.match(shut, /aria-expanded="false"/); assert.match(open, /aria-expanded="true"/); assert.match(open, /Good 0.*Good 3/s);
  const few = A.rowsHtml(house(st(3)), l(3)); assert.match(few, /Good 0/); assert.doesNotMatch(few, /data-fold/);
});

test('good, stuffy and poor follow the limits, and a sensor that says nothing or 0 is not good air', () => {
  const say = (v) => A.nowWords(house({ 'sensor.c': co2(v) }), 'co2', 'sensor.c'); assert.match(say(1000), /^The air is good/); assert.match(say(1001), /^The air is stuffy/); assert.match(say(1401), /^The air is poor/); assert.equal(say('unavailable'), 'Carbon dioxide: not responding'); assert.equal(say(0), 'Carbon dioxide: not responding');
  const wet = (v) => A.nowWords(house({ 'sensor.c': damp(v) }), 'humidity', 'sensor.c'); assert.match(wet(29), /^Dry air/); assert.match(wet(61), /^Damp air/); assert.match(wet(71), /^Very damp air/);
});

test('the day of a room: a missing hour is a hole, never 0, and every hour is said in words', async () => {
  const now = T('2026-12-23T10:30:00'), gap = T('2026-12-23T05:00:00'), zero = T('2026-12-23T06:00:00'), h = house({ 'sensor.c': co2(700) }, { connection: {}, callWS: stats((id, t) => (t === gap ? null : t === zero ? 0 : new Date(t).getHours() < 4 ? 1500 : 700), () => now) });
  const a = await airDay(h, 'co2', [{ id: 'k', nameLabel: 'K', e: 'sensor.c' }], { now }), r = a.rooms[0]; assert.equal(r.hours[5].v, null); assert.equal(r.hours[6].v, null); assert.equal(r.missing, 2); assert.equal(r.low.v, 660); assert.equal(r.over, 4);
  const html = A.kindHtml(h, E, 'co2', 'sensor.c', a, { open: true }), s = text(html); assert.match(s, /Stuffy or poor air in 4 of 9 hours today/); assert.match(s, /2 hours today have no value/); assert.match(s, /Stuffy above 1,000 ppm/); assert.match(s, /Poor above 1,400 ppm/); assert.equal(html.split('<s>×</s>').length - 1, 2); assert.equal(html.split('<q ').length - 1, 9);
  assert.deepEqual(A.hourWords(h, E, 'co2', r, 5, now), ['05:00–06:00', 'no value']); assert.equal(A.hourWords(h, E, 'co2', r, 2, now)[2], 'the air is poor'); assert.equal(A.hourWords(h, E, 'co2', r, 20, now)[1], 'has not been yet'); assert.deepEqual(A.frame('co2', r), [400, 1600]);
});

test('the day when the clocks change has 23 or 25 hours, and no history or an error is said', async () => {
  for (const [day, n] of [['2026-03-29', 23], ['2026-10-25', 25]]) { const now = T(day + 'T23:30:00'), h = house({ 'sensor.d': damp(50) }, { connection: {}, callWS: stats(() => 50, () => now) }), a = await airDay(h, 'humidity', [{ id: 'k', nameLabel: 'K', e: 'sensor.d' }], { now }); assert.equal(a.rooms[0].hours.filter((x) => x.v === 50).length, n); assert.equal(a.rooms[0].missing, 0); assert.equal(A.kindHtml(h, E, 'humidity', 'sensor.d', a).split('<q ').length - 1, n); assert.deepEqual(A.frame('humidity', a.rooms[0]), [10, 100]); }
  const h = house({ 'sensor.d': damp(50) }); assert.match(text(A.kindHtml(h, E, 'humidity', 'sensor.d', { kind: 'humidity', state: 'nodata', rooms: [] })), /no history from today/); assert.match(A.kindHtml(h, E, 'humidity', 'sensor.d', { kind: 'humidity', state: 'error', rooms: [] }), /data-air-again/);
});

test('Rooms: a room with a sensor opens its day, the keys choose an hour, and Back returns to the row', async context => {
  context.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-10T11:00:00Z') });
  const wait = async () => { for (let i = 0; i < 10; i++) { await new Promise((r) => setTimeout(r, 8)); await ticks(4); } };
  const h = house({ 'light.k1': ['on', {}], 'sensor.c': co2(650), 'sensor.d': damp(41) }, { connection: {}, areas, entities: reg({ 'light.k1': 'kitchen', 'sensor.c': 'kitchen', 'sensor.d': 'kitchen' }), callWS: stats((id) => (id === 'sensor.c' ? 650 : 41), Date.now) });
  const k = await page(h, {}, '#rooms'); await wait(); const v = k._views.rooms, row = v.el.querySelector('[data-air]'); assert.match(row.textContent, /Kitchen.*The air is good/); row.click(); await wait();
  const el = v.$('.rooms-a'); assert.ok(v.air.open && !el.hidden); assert.match(el.textContent, /The air in Kitchen/); assert.equal(el.querySelectorAll('[role=slider]').length, 2); assert.equal(k.shadowRoot.activeElement.dataset.airBack, '');
  const plot = () => el.querySelectorAll('[role=slider]')[1]; el.dispatchEvent({ type: 'keydown', key: 'Home', target: plot(), preventDefault() {}, stopPropagation() {} }); await ticks(); assert.equal(plot().getAttribute('aria-valuenow'), '0'); assert.equal(el.querySelector('[role=slider]').getAttribute('aria-valuenow'), String(new Date().getHours()));
  assert.equal(k._sheet() !== null, true); el.querySelector('[data-air-back]').click(); await ticks(); assert.ok(!v.air.open && el.hidden); assert.equal(k.shadowRoot.activeElement.dataset.air, row.dataset.air);
});

test('a home without such sensors never fetches the air', async () => {
  const k = await page(house({ 'light.k1': ['on', {}] }, { areas }), {}, '#rooms'); await ticks(40); assert.ok(!k._views.rooms.airLoad && !k._views.rooms.el.querySelector('[data-air]'));
});
