// Water and gas from the Energy dashboard: the hours, the month, the unit, the cost, and what is said when something is missing.
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.TZ = 'Europe/Stockholm';
globalThis.self ??= globalThis;
const F = '../custom_components/windowlit/www/windowlit/fn/', { metersNow, volumeUnit } = await import(F + 'system/meters.js'), E = await import(F + 'dashboard-energy.js');
const H = 3600e3, T = (s) => new Date(s).getTime(), text = (s) => s.replace(/<[^>]+>/g, ' ').replace(/[\s\u00a0]+/g, ' ');
const GRID = { type: 'grid', flow_from: [{ stat_energy_from: 'sensor.in' }], flow_to: [] }, WATER = { type: 'water', stat_energy_from: 'sensor.water' }, GAS = { type: 'gas', stat_energy_from: 'sensor.gas' };
const CLS = { 'm³': 'volume', L: 'volume', kWh: 'energy' };
/** sources: the Energy dashboard, null without one. value(id, start of the row) → change per hour, or null. o.units: id → unit; o.meta false: no metadata; o.info: cost sensors. */
function home(sources, value, now, o = {}) {
  const units = { 'sensor.in': 'kWh', 'sensor.water': 'm³', 'sensor.gas': 'm³', ...o.units }, h = { language: 'en', locale: { language: 'en', time_format: '24' }, config: { currency: 'EUR', unit_system: { length: o.miles ? 'mi' : 'km' } }, connection: {}, entities: {}, devices: {}, asked: [], states: {} };
  for (const [e, u] of Object.entries(units)) if (u) h.states[e] = { entity_id: e, state: (o.silent || []).includes(e) ? 'unavailable' : '512', last_changed: new Date(now - 3 * H).toISOString(), attributes: { unit_of_measurement: u, friendly_name: e } };
  h.callWS = async (m) => {
    h.asked.push(m); if (m.type === 'energy/get_prefs') { if (!sources) throw { code: 'not_found' }; return { energy_sources: sources, device_consumption: [] }; }
    if (m.type === 'energy/info') { if (!o.info) throw new Error('x'); return { cost_sensors: o.info }; }
    if (m.type === 'recorder/get_statistics_metadata') { if (o.meta === false) throw new Error('x'); return m.statistic_ids.map((id) => ({ statistic_id: id, unit_class: CLS[units[id]] || null, statistics_unit_of_measurement: units[id] })); }
    if (o.broken) throw new Error('x');
    const step = m.period === 'hour' ? H : 3e5, end = Math.min(Date.parse(m.end_time) || Infinity, m.period === 'hour' ? Math.floor(now / H) * H : now), out = {};
    for (const id of m.statistic_ids) { const l = [], by = units[id] === 'm³' && m.units && m.units.volume === 'L' ? 1000 : 1; for (let t = T(m.start_time); t + step <= end; t += step) { const v = value(id, t); if (v != null) l.push({ start: t, end: t + step, change: (v * by * step) / H }); } if (l.length) out[id] = l; } return out;
  }; return h;
}
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' is not ' + b);

test('water in litres and gas in cubic metres: today by the hour, against yesterday, and the month against last month', async () => {
  const now = T('2026-12-10T10:30:00'), h = home([GRID, GAS, WATER], (id, t) => (id === 'sensor.water' ? 0.012 : new Date(t).getMonth() === 11 ? 0.5 : 0.25), now), [gas, water] = await metersNow(h, { now });
  assert.deepEqual([gas.role, gas.unit, water.role, water.unit], ['gas', 'm³', 'water', 'L']); assert.equal(water.day.hours.length, 24); assert.equal(water.day.index, 10); near(water.day.hours[3].v, 12); near(water.day.total, 126); assert.ok(water.day.hours[10].partial); near(water.day.hours[10].v, 6); assert.equal(water.day.hours[11].v, null);
  assert.equal(water.day.soFar.hours, 10); near(water.day.soFar.yesterday, 120); near(gas.month.used.sum, 9 * 12 + 10.5 / 2); near(gas.month.compare.used.now, 9 * 12 + 5); near(gas.month.compare.used.last, 9 * 6 + 2.5);
  const w = text(E.meterDayHtml(h, water, {})), m = text(E.monthHtml(h, gas)); assert.match(w, /Water today 126 L/); assert.match(w, /120 L today, 120 L yesterday/); assert.match(w, /Used per hour/); assert.doesNotMatch(w, /kWh|€|about/); assert.match(m, /Gas: December so far 113 m³/); assert.match(m, /more than last month/); assert.doesNotMatch(m, /€/);
  assert.match(text(E.monthHtml(h, water)), /2\.72 m³/);   // a thousand litres and more are cubic metres
  assert.equal(volumeUnit({ config: { unit_system: { length: 'mi' } } }, 'water'), 'gal'); assert.equal(volumeUnit({ config: { unit_system: { length: 'mi' } } }, 'gas'), 'ft³');
});

test('only electricity, no Energy dashboard, or no statistics: nothing is shown and nothing is guessed', async () => {
  const now = T('2026-12-10T10:30:00'), el = home([GRID], () => 1, now); assert.deepEqual(await metersNow(el, { now }), []); assert.ok(!el.asked.some((m) => /^recorder/.test(m.type)));
  assert.deepEqual(await metersNow(home(null, () => 1, now), { now }), []); assert.deepEqual(await metersNow(home([]  , () => 1, now), { now }), []);
  assert.deepEqual(await metersNow({ ...home([WATER], () => 1, now), can: { statistics: false } }, { now }), []); assert.deepEqual(await metersNow({ states: {} }, { now }), []);
});

test('gas can be energy: it is told in kWh, and never added to a volume', async () => {
  const now = T('2026-12-10T10:30:00'), h = home([GAS, { type: 'gas', stat_energy_from: 'sensor.gas2' }, { type: 'gas', stat_energy_from: 'sensor.gas3' }], () => 2, now, { units: { 'sensor.gas': 'kWh', 'sensor.gas2': 'm³', 'sensor.gas3': 'm³' } }), l = await metersNow(h, { now });
  assert.deepEqual(l.map((m) => m.unit), ['kWh', 'm³']); near(l[0].day.hours[2].v, 2); near(l[1].day.hours[2].v, 4); assert.notEqual(l[0].key, l[1].key); assert.match(text(E.meterDayHtml(h, l[0], {})), /21 kWh/);
  // Without metadata the sensor says its unit itself.
  const w = home([WATER], () => 0.01, now, { meta: false }), [m] = await metersNow(w, { now }); assert.equal(m.unit, 'L'); assert.deepEqual(w.asked.find((x) => x.period === 'hour').units, { volume: 'L' }); near(m.day.hours[2].v, 10);
  const odd = await metersNow(home([WATER], () => 3, now, { units: { 'sensor.water': 'pulses' } }), { now }); assert.equal(odd[0].unit, 'pulses'); near(odd[0].day.hours[2].v, 3);
});

test('money only when the Energy dashboard has a price, and only when all of it is known', async () => {
  const now = T('2026-12-10T10:30:00'), use = (id) => (id === 'sensor.cost' ? 0.1 : 0.02), priced = { ...WATER, number_energy_price: 5 };
  const h = home([priced], use, now, { info: { 'sensor.water': 'sensor.cost' } }), [m] = await metersNow(h, { now }); near(m.day.cost, 1.05); assert.equal(m.day.costUnit, 'EUR'); assert.match(text(E.meterDayHtml(h, m, {})), /€1\.05/); assert.match(text(E.meterDayHtml(h, m, {})), /counted by Home Assistant/); assert.ok(m.month.cost.sum > 20);
  const own = home([{ ...WATER, stat_cost: 'sensor.cost' }], use, now), [o] = await metersNow(own, { now }); near(o.day.cost, 1.05); assert.ok(!own.asked.some((x) => x.type === 'energy/info'));
  const [bare] = await metersNow(home([WATER], use, now, { info: { 'sensor.water': 'sensor.cost' } }), { now }); assert.equal(bare.day.cost, null); assert.equal(bare.month.cost, null);
  const [none] = await metersNow(home([priced], use, now), { now }); assert.equal(none.day.cost, null);
  const late = T('2026-12-10T04:00:00'), [part] = await metersNow(home([priced], (id, t) => (id === 'sensor.cost' && t < late ? null : 0.02), now, { info: { 'sensor.water': 'sensor.cost' } }), { now }); assert.equal(part.day.cost, null); near(part.day.total, 210);
});

test('a meter that does not answer: the hours are holes and never 0, and it is said since when', async () => {
  const now = T('2026-12-10T10:30:00'), stop = T('2026-12-10T07:00:00'), h = home([GRID, WATER], (id, t) => (t >= stop ? null : t === T('2026-12-10T02:00:00') ? 0 : 0.01), now, { silent: ['sensor.water'] }), [m] = await metersNow(h, { now });
  assert.equal(m.day.hours[2].v, 0); assert.equal(m.day.hours[7].v, null); assert.equal(m.day.hours[10].v, null); assert.equal(m.day.missing, 3); near(m.day.total, 60); assert.equal(m.day.soFar.hours, 7); assert.deepEqual(m.silent.map((x) => x.e), ['sensor.water']);
  const html = E.meterDayHtml(h, m, { open: true }), s = text(html); assert.match(s, /The water meter is not responding since/); assert.match(s, /3 hours today have no value/); assert.equal(html.split('<s>×</s>').length - 1, 3); assert.match(E.hourWords(h, m.day, 8).join(), /no value/); assert.match(E.hourWords(h, m.day, 2).join(), /0\u00a0L/);
  const dead = home([WATER], () => null, now, { silent: ['sensor.water'] }), [d] = await metersNow(dead, { now }); assert.equal(d.day.state, 'nodata'); assert.match(text(E.meterDayHtml(dead, d, {})), /no history yet.*not responding/); assert.equal(E.monthHtml(dead, d), '');
  const bad = home([WATER], () => 1, now, { broken: true }), [b] = await metersNow(bad, { now }); assert.equal(b.day.state, 'error'); assert.match(text(E.meterDayHtml(bad, b, {})), /could not be fetched/);
});

test('the days when the clocks change have 23 and 25 hours', async () => {
  const spring = T('2026-03-29T23:30:00'), [a] = await metersNow(home([WATER], () => 0.01, spring), { now: spring }); assert.equal(a.day.hours.length, 23); assert.equal(a.day.index, 22); near(a.day.total, 225); assert.equal(a.day.missing, 0);
  const autumn = T('2026-10-25T23:30:00'), h = home([WATER], () => 0.01, autumn), [b] = await metersNow(h, { now: autumn }); assert.equal(b.day.hours.length, 25); assert.equal(b.day.index, 24); near(b.day.total, 245); assert.equal(E.meterDayHtml(h, b, {}).split('<i class="').length > 25, true);
});

test('just after the hour has turned, the hour that has begun is not said to be missing', async () => {
  const now = T('2026-12-10T10:01:00'), [m] = await metersNow(home([WATER], () => 0.01, now), { now }); assert.equal(m.day.hours[10].v, null); assert.equal(m.day.missing, 0); assert.equal(m.month.used.missing, 0); near(m.day.total, 100);
});
