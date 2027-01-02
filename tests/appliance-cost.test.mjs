// What each appliance has used and cost, in made-up homes: meters that start over, two meters on one thing, hours without a price, days of 23 and 25 hours, prices below zero, currencies without cents.
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.TZ = 'Europe/Stockholm';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {} }; globalThis.location ??= { href: 'http://x/', hash: '', pathname: '/home/0' }; globalThis.document ??= { createElement: () => ({ style: {} }), addEventListener() {} };
const F = '../custom_components/windowlit/www/windowlit/fn/';
const { applianceCosts, counted, measured } = await import(F + 'system/appliance-cost.js'), { electricityNow } = await import(F + 'system/day.js'), { costHtml } = await import(F + 'energy-cost-view.js'), { money, kwh, priceFmt } = await import(F + 'dashboard-energy.js');
const H = 3600e3, T = (s) => new Date(s).getTime(), near = (a, b, m = '') => assert.ok(a != null && Math.abs(a - b) < 1e-6, `${m} ${a} is not ${b}`), text = (s) => s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const E = (n, more) => ({ state: '100', attributes: { device_class: 'energy', state_class: 'total_increasing', unit_of_measurement: 'kWh', friendly_name: n, ...more } });
const FIXED = { kind: 'fixed', price: 1, fees: 1 };
/** use: meter → kWh in the hour from t (null: no answer), or { rows: (from, to) => rows }. dev: meter → device. */
function home(now, { use = {}, states = {}, dev = {}, devices = {}, panel = [], contract = FIXED, price = null, prices = null, currency = 'SEK', house = () => 2, more = {} } = {}) {
  const ids = Object.keys(use), h = { language: 'en', locale: { language: 'en', time_format: '24' }, config: { currency }, connection: {}, user: { is_admin: true }, devices: Object.fromEntries(Object.values(dev).map((d) => [d, { name: d }])), entities: Object.fromEntries(Object.entries(dev).map(([e, d]) => [e, { entity_id: e, device_id: d }])), asked: [] };
  Object.assign(h.devices, devices); h.states = { 'sensor.in': E('Meter'), ...Object.fromEntries(ids.map((e) => [e, E(e.slice(7))])), ...(price ? { 'sensor.price': { state: '1', attributes: { unit_of_measurement: price } } } : {}), ...states };
  for (const [e, s] of Object.entries(h.states)) s.entity_id = e;
  h.callWS = async (m) => { h.asked.push(m); if (m.type === 'windowlit/read') return m.key === 'sg_electricity_contract' ? { exists: true, value: contract } : { exists: false }; if (m.type === 'frontend/get_system_data') return { value: null };
    if (m.type === 'energy/get_prefs') return { energy_sources: [{ type: 'grid', flow_from: [{ stat_energy_from: 'sensor.in', ...(price ? { entity_energy_price: 'sensor.price' } : {}) }], flow_to: [] }], device_consumption: panel }; if (m.type !== 'recorder/statistics_during_period') throw { code: 'unknown_command' };
    const step = m.period === 'hour' ? H : 3e5, end = Math.min(m.end_time ? T(m.end_time) : Infinity, m.period === 'hour' ? Math.floor(now / H) * H : now), out = {};
    for (const id of m.statistic_ids) { const f = id === 'sensor.in' ? house : use[id], l = []; let sum = 1000; if (id === 'sensor.price') { for (let t = T(m.start_time); t + step <= end; t += step) { const v = prices(t); if (v != null) l.push({ start: t, mean: v }); } } else if (f && f.rows) l.push(...f.rows(T(m.start_time), end)); else if (f) for (let t = T(m.start_time); t + step <= end; t += step) { const v = f(t); if (v != null) l.push({ start: t, change: v * step / H, state: (sum += v * step / H) }); } if (l.length) out[id] = l; }
    return out; }, Object.assign(h, more); return h;
}
const ask = async (now, o) => { const h = home(now, o), x = await electricityNow(h, { now }), a = await applianceCosts(h, x, { now }); return { h, x, a, html: (more) => costHtml(h, { a, x, F: { money, kwh }, ...more }) }; };
const now = T('2026-12-10T10:20:00'), row = (w, n) => w.rows.find((r) => r.nameLabel === n);

test('kWh times the price of the contract, the dearest first, with the share of the house and what is not measured', async () => {
  const { a, html } = await ask(now, { use: { 'sensor.spa': () => 0.5, 'sensor.fridge': () => 0.1, 'sensor.tv': () => 0.0001 }, dev: { 'sensor.spa': 'Spa', 'sensor.fridge': 'Fridge', 'sensor.tv': 'TV' } });
  assert.equal(a.state, 'ok'); const { day, week } = a.periods; assert.deepEqual(day.rows.map((r) => r.nameLabel), ['Spa', 'Fridge']); near(day.rows[0].kwh, 12); near(day.rows[0].cost, 24); near(week.rows[0].kwh, 84); near(week.rows[0].cost, 168); near(week.rows[0].share, 0.25);
  assert.equal(week.small.n, 1); near(week.small.kwh, 0.0168); near(week.rest.kwh, 336 - 84 - 16.8 - 0.0168); assert.equal(day.from, T('2026-12-09T10:00:00')); assert.equal(week.from, T('2026-12-03T10:00:00'));
  const s = text(html()); assert.match(s, /What it has cost/); assert.match(s, /Dec 3 10:00 – Dec 10 10:00/); assert.match(s, /Spa About SEK\s168 84\skWh, 25 % of the house/); assert.match(s, /Only appliances that measure energy/); assert.match(s, /1 appliance under 0\.1 kWh in 7 days/); assert.match(s, /Other, not measured/); assert.ok(!/NaN|undefined|null/.test(html()));
  assert.match(text(html({ period: 'day' })), /Spa About SEK\s24 12\skWh/); assert.match(html(), /data-period="week" aria-pressed="true"/);
});
test('a meter that starts over gives neither a minus nor a peak', async () => {
  const R = (states, change) => states.map((q, i) => ({ start: i * H, state: q, change: change[i] })), v = (...a) => [...counted(R(...a), { cap: 25 }).values()];
  assert.deepEqual(v([4000, 4001, 0, 1], [1, 1, 0, 1]), [1, 1, 0, 1]); assert.deepEqual(v([4000, 4001, 2, 3], [1, 1, -3999, 1]), [1, 1, 2, 1], 'a "total" that was set to nothing');
  assert.deepEqual(v([4000, 0, 4000.5, 4001], [1, 0, 4000.5, 0.5]), [1, 0, 0.5, 0.5], 'gone for an hour and back'); assert.deepEqual(v([4000, 4000.5, 4001], [1, 4000.5, 0.5]), [1, 0.5, 0.5], 'gone and back within the hour');
  assert.deepEqual(v([100, 99.9, 100, 101], [1, -0.1, 0.1, 1]), [1, 0, 0, 1], 'a small step back'); assert.deepEqual(v([10, 500], [1, 490]), [1, null], 'more than anything in a home can take'); assert.deepEqual(v([5, 0.5, 6], [1, 0.5, 5.5]), [1, 0.5, 5.5], 'a meter for the day, and a car');
  const { a } = await ask(now, { use: { 'sensor.spa': { rows: (from, to) => { const l = []; let q = 4000; for (let t = from; t < to; t += H) { const off = t === T('2026-12-08T03:00:00'), reset = t === T('2026-12-07T00:00:00'); if (reset) q = 0; q += reset ? 0 : 0.5; l.push(off ? { start: t, state: 0, change: 0 } : { start: t, state: q, change: t === T('2026-12-08T04:00:00') ? q : reset ? -4000 : 0.5 }); } return l; } } }, dev: { 'sensor.spa': 'Spa' } });
  const k = row(a.periods.week, 'Spa').kwh; assert.ok(k > 82 && k <= 84, String(k));
});
test('one thing with two meters is shown once; two named sockets on one device are two', async () => {
  const dev = { 'sensor.spa_energy': 'Spa', 'sensor.spa_energy_total': 'Spa', 'sensor.spa_energy_month': 'Spa', 'sensor.spa_peak': 'Spa', 'sensor.p1': 'Strip', 'sensor.p2': 'Strip', 'sensor.pump_w': 'Pump' }, use = Object.fromEntries(['spa_energy', 'spa_energy_total', 'spa_energy_month', 'spa_peak', 'p1', 'p2', 'pump_kwh'].map((e) => ['sensor.' + e, () => 0.2]));
  const o = { use, dev, states: { 'sensor.pump_kwh': E('Pump helper', { source: 'sensor.pump_w' }) }, panel: [{ stat_consumption: 'sensor.p1', name: 'Fridge' }, { stat_consumption: 'sensor.p2', name: 'Freezer' }, { stat_consumption: 'sensor.spa_energy_total' }] };
  let { a } = await ask(now, o); assert.deepEqual(a.periods.week.rows.map((r) => r.nameLabel).sort(), ['Freezer', 'Fridge', 'Pump', 'Spa']);
  ({ a } = await ask(now, { ...o, panel: [{ stat_consumption: 'sensor.spa_energy' }, { stat_consumption: 'sensor.spa_energy_total' }, { stat_consumption: 'sensor.p1' }, { stat_consumption: 'sensor.p2' }] })); assert.deepEqual(a.periods.week.rows.map((r) => r.nameLabel).sort(), ['Pump', 'Spa', 'Strip']);
});
test('the meter of the house, sums of a month, peaks, the sun and what is sold are no appliances', () => {
  const dev = { 'sensor.in': 'Reader', 'sensor.reader_l1': 'Reader', 'sensor.month': 'Plug', 'sensor.peak': 'Plug', 'sensor.solar': 'Roof', 'sensor.exported': 'Box', 'sensor.ams_import': 'Han', 'sensor.oven': 'Oven', 'sensor.um': 'Heater', 'sensor.gas': 'Boiler', 'sensor.hidden': 'Secret' };
  const states = { 'sensor.reader_l1': E('L1'), 'sensor.month': E('Förbrukning denna månad'), 'sensor.peak': E('Effekttopp'), 'sensor.solar': E('Solceller energi'), 'sensor.exported': E('Energy exported'), 'sensor.ams_import': E('Ams import'), 'sensor.oven': E('Oven energy'), 'sensor.um': E('Heater', { last_period: '4' }), 'sensor.gas': E('Gas', { device_class: 'gas', unit_of_measurement: 'm³' }), 'sensor.hidden': E('Secret'), 'sensor.loose': E('Something') };
  const h = home(now, { states, dev }); h.entities['sensor.hidden'].hidden_by = 'user'; assert.deepEqual(measured(h, null, { parts: { gridIn: [{ e: 'sensor.in', id: 'sensor.in' }] } }).map((x) => x.nameLabel), ['Oven']);
});
test('lamps stand last and together, and what is part of another is not counted twice', async () => {
  const dev = { 'sensor.bulb_a': 'Lamp 1', 'light.l1': 'Lamp 1', 'sensor.bulb_b': 'Lamp 2', 'light.l2': 'Lamp 2', 'sensor.rack': 'Rack', 'sensor.nas': 'Nas' };
  const { a, html } = await ask(now, { use: { 'sensor.bulb_a': () => 0.1, 'sensor.bulb_b': () => 0.1, 'sensor.rack': () => 0.5, 'sensor.nas': () => 0.3 }, dev, panel: [{ stat_consumption: 'sensor.rack' }, { stat_consumption: 'sensor.nas', included_in_stat: 'sensor.rack' }] }), w = a.periods.week;
  assert.deepEqual(w.rows.map((r) => [r.nameLabel, r.sub]), [['Rack', null], ['Nas', 'Rack']]); assert.equal(w.lamps.n, 2); near(w.lamps.kwh, 33.6); near(w.rest.kwh, 336 - 84 - 33.6); const s = text(html()); assert.ok(s.indexOf('Lamps that measure') > s.indexOf('Nas')); assert.match(s, /part of Rack/);
});
test('hours without a price are said and not counted, and without any price only kWh are shown', async () => {
  const o = { use: { 'sensor.spa': () => 0.5 }, dev: { 'sensor.spa': 'Spa' }, price: 'SEK/kWh', contract: { kind: 'hourly', fees: 0.5, unit: 'SEK' } }, gap = (t) => t >= T('2026-12-08T02:00:00') && t < T('2026-12-08T05:00:00');
  let { a, html } = await ask(now, { ...o, prices: (t) => (gap(t) ? null : 1) }); near(row(a.periods.week, 'Spa').cost, 165 * 0.5 * 1.5); assert.equal(a.periods.week.unpriced, 3); assert.equal(a.periods.day.unpriced, 0); assert.match(text(html()), /The price is missing for 3 hours/); assert.ok(!/price is missing/.test(text(html({ period: 'day' }))));
  for (const [contract, says] of [[null, /Choose the electricity contract/], [{ kind: 'unknown' }, /Choose the electricity contract/], [{ kind: 'hourly' }, /Enter the fees/], [{ kind: 'monthly', fees: 1 }, /Enter the price of the contract/]]) { ({ a, html } = await ask(now, { ...o, prices: () => 1, contract })); assert.equal(row(a.periods.week, 'Spa').cost, null); const s = text(html()); assert.match(s, says); assert.match(s, /What the appliances have used/); assert.ok(!/SEK\s\d/.test(s), s); assert.match(s, /Spa 84\skWh 25 % of the house/); }
});
test('days of 23 and 25 hours', async () => {
  const o = { use: { 'sensor.spa': () => 1 }, dev: { 'sensor.spa': 'Spa' } }; for (const [at, day] of [['2026-03-29T12:05:00', 23], ['2026-10-25T12:05:00', 25]]) { const { a } = await ask(T(at), o); near(row(a.periods.day, 'Spa').kwh, day); near(row(a.periods.week, 'Spa').kwh, 144 + day); near(row(a.periods.week, 'Spa').cost, 2 * (144 + day)); }
});
test('a price below zero gives money back, with fees on top', async () => {
  const { a, html } = await ask(now, { use: { 'sensor.spa': () => 1 }, dev: { 'sensor.spa': 'Spa' }, price: 'SEK/kWh', prices: () => -0.5, contract: { kind: 'hourly', fees: 0.25, unit: 'SEK' } }); near(row(a.periods.day, 'Spa').cost, -6); assert.match(text(html({ period: 'day' })), /About −SEK\s6\.00/);
});
test('a currency without cents has no decimals, but a price per kWh keeps them', async () => {
  const h = home(now); assert.equal(money(h, 5.4, 'JPY').replace(/\s/g, ''), 'JP¥5'); assert.match(money(h, 5.4, 'SEK'), /5\.40/); assert.match(priceFmt(h, [5.4], 'JPY')(5.4), /5\.40\/kWh/);
  const { html } = await ask(now, { use: { 'sensor.spa': () => 0.01 }, dev: { 'sensor.spa': 'Spa' }, currency: 'JPY', contract: { kind: 'fixed', price: 20, fees: 11 } }); assert.match(text(html({ period: 'day' })), /About JP¥7 0\.24\skWh/);
});
test('the own sensor for the cost comes first, also when it is set to nothing each month, and one without history is told as it is', async () => {
  const o = { use: { 'sensor.spa': () => 0.5, 'sensor.spa_kostnad_denna_manad': { rows: (from, to) => { const l = []; let q = 300; for (let t = from; t < to; t += H) { const zero = t === T('2026-12-05T00:00:00'); q = zero ? 1 : q + 1; l.push({ start: t, state: q, change: zero ? -299 : 1 }); } return l; } } }, dev: { 'sensor.spa': 'Spa' }, states: { 'sensor.spa_kostnad_denna_manad': { state: '312', attributes: { unit_of_measurement: 'kr', friendly_name: 'Spa kostnad denna månad' } }, 'sensor.spa_pris': { state: '2', attributes: { unit_of_measurement: 'kr', friendly_name: 'Spa pris' } } }, contract: null };
  let { a, html } = await ask(now, o); near(row(a.periods.week, 'Spa').cost, 168); near(row(a.periods.day, 'Spa').cost, 24); assert.match(text(html()), /Spa: the cost comes from its own sensor/); assert.match(text(html()), /About SEK\s168/);
  ({ a, html } = await ask(now, { ...o, use: { 'sensor.spa': () => 0.5 } })); assert.equal(row(a.periods.week, 'Spa').cost, null); assert.match(text(html()), /Spa kostnad denna månad: SEK\s312/);
});
test('loading, nothing that measures, no history, no answer, no contact and no statistics are told apart', async () => {
  assert.match(text(costHtml(home(now), { a: null, x: null, F: { money, kwh } })), /Loading/);
  let { a, html } = await ask(now, {}); assert.equal(a.state, 'empty'); assert.match(text(html()), /No appliance measures its energy/);
  ({ a, html } = await ask(now, { use: { 'sensor.spa': () => null }, dev: { 'sensor.spa': 'Spa' } })); assert.equal(a.state, 'nodata'); assert.match(text(html()), /no history yet/);
  ({ a, html } = await ask(now, { use: { 'sensor.spa': (t) => (t > now - 5 * H ? null : 1), 'sensor.new': () => null, 'sensor.tv': () => 1 }, dev: { 'sensor.spa': 'Spa', 'sensor.new': 'New', 'sensor.tv': 'TV' }, states: { 'sensor.spa': { ...E('Spa'), state: 'unavailable' } } })); const s = text(html()); assert.match(s, /Not responding now: Spa\./); assert.match(s, /1 appliance has no history yet/); assert.match(s, /Hours without a value are not counted/);
  const h = home(now, { use: { 'sensor.spa': () => 1 }, dev: { 'sensor.spa': 'Spa' } }), call = h.callWS; h.callWS = (m) => (m.type.startsWith('recorder') ? Promise.reject(new Error('no')) : call(m)); const x = await electricityNow(h, { now }), e = await applianceCosts(h, x, { now }); assert.equal(e.state, 'error'); assert.match(costHtml(h, { a: e, x, F: { money, kwh } }), /data-again/);
  assert.equal((await applianceCosts({ states: {} }, null)).state, 'unsupported');
});
test('just after the hour has turned the periods end an hour earlier, and nothing is said to be missing', async () => {
  const { a } = await ask(T('2026-12-10T10:00:05'), { use: { 'sensor.spa': (t) => (t >= T('2026-12-10T09:00:00') ? null : 1) }, dev: { 'sensor.spa': 'Spa' } }); assert.equal(a.periods.day.to, T('2026-12-10T09:00:00')); near(row(a.periods.day, 'Spa').kwh, 24);
});
test('more than the house used is no share', async () => { const { a } = await ask(now, { use: { 'sensor.spa': () => 3 }, dev: { 'sensor.spa': 'Spa' } }); assert.equal(row(a.periods.week, 'Spa').share, null); assert.equal(a.periods.week.rest, null); });
test('names are escaped, and a price for the hour is asked once', async () => {
  const { html, h } = await ask(now, { use: { 'sensor.spa': () => 1 }, dev: { 'sensor.spa': '<b>x</b>' } }); assert.ok(!html().includes('<b>x</b>')); const n = h.asked.length, x = await electricityNow(h, { now }); await applianceCosts(h, x, { now }); assert.deepEqual(h.asked.slice(n).filter((m) => /^(recorder|energy)|read$/.test(m.type)), []);
});

test("the cost period says how many hours were counted in the home, even on a remote display", async () => {
  for (const [at, hours] of [["2026-03-08T16:05Z", 23], ["2026-11-01T17:05Z", 25]]) {
    const { a, html } = await ask(T(at), {
      use: { "sensor.spa": () => 1 }, dev: { "sensor.spa": "Spa" },
      more: { locale: { language: "en", time_zone: "server" }, config: { time_zone: "America/New_York", currency: "SEK" } }
    });
    near(row(a.periods.day, "Spa").kwh, hours);
    assert.match(text(html({ period: "day" })), new RegExp(hours + " hours"));
    assert.doesNotMatch(text(html()), /Last 24 hours/);
  }
});
