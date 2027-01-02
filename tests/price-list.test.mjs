// The price of electricity hour by hour from every integration that is common, and what happens with anything else.
// The answers have the form that the integrations' own code gives (read 2026-12-26). None of them comes from a real home.
import test, { mock } from 'node:test'; import assert from 'node:assert/strict'; process.env.TZ = 'Europe/Stockholm';
const els = {}; globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.localStorage ??= { getItem: () => null, setItem() {} };
globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get: (n) => els[n], define: (n, t) => { els[n] = t; } };
globalThis.document ??= { hidden: false, addEventListener() {}, removeEventListener() {}, createElement: () => ({ style: {}, getContext: () => ({}) }), querySelector: () => null };
const I = (f) => import('../custom_components/windowlit/www/windowlit/fn/' + f), P = await I('system/price-list.js'), D = await I('system/day.js'), C = await I('system/contract-price.js'), K = await I('ui/kommande.js'), B = await I('ui/price-bars.js'), E = await I('system/energy-find.js'), { current } = await I('idle-row.js');
const H = 3600e3, iso = (t) => new Date(t).toISOString(), at = (s) => new Date(s).getTime(), mid = (t, n = 0) => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n); return +d; };
const NOW = at('2026-12-08T10:30:00'), LATER = at('2026-12-08T14:10:00'), clock = (t) => { mock.timers.reset(); mock.timers.enable({ apis: ['Date'], now: t }); }, near = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-9, `${m || ''} ${a} is not ${b}`);
const price = (t) => +(0.2 + 0.15 * Math.sin((new Date(t).getHours() / 24) * 2 * Math.PI)).toFixed(4);
const span = (a, b, step = H) => Array.from({ length: Math.round((b - a) / step) }, (_, i) => a + i * step), list = (ts, t, v, end, step = H, f = price) => ts.map((x) => ({ [t]: iso(x), ...(end ? { [end]: iso(x + step) } : {}), [v]: f(x) }));
const today = span(mid(NOW), mid(NOW, 1)), next = span(mid(NOW, 1), mid(NOW, 2)), Q = H / 4;
const local = (t) => { const d = new Date(t), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:00:00+0${-d.getTimezoneOffset() / 60}:00`; };

/** A home. answer(domain, service, data, clock) is the action; out: from when tomorrow's prices exist. */
function home(id, unit, attributes, platform, { extra = {}, reg = {}, answer = null, more = {}, currency = null, admin = false } = {}) {
  const h = { language: 'en', locale: { language: 'en', time_format: '24' }, config: { currency: currency || { '€': 'EUR' }[(unit || '').split('/')[0]] || (unit || 'EUR').split('/')[0] }, connection: {}, user: { is_admin: admin }, asked: [], fail: null,
    states: { [id]: { entity_id: id, state: String(price(NOW)), attributes: { ...(unit ? { unit_of_measurement: unit } : {}), ...attributes } } }, entities: { [id]: { entity_id: id, platform, device_id: 'd1', ...more } }, devices: { d1: { name: 'My home' } } };
  for (const [e, s] of Object.entries(extra)) { h.states[e] = { entity_id: e, state: '1', attributes: {}, ...s }; h.entities[e] = { entity_id: e, platform, device_id: 'd1' }; }
  h.callWS = async (m) => {
    if (m.type === 'recorder/statistics_during_period') return {};
    if (m.type === 'config/entity_registry/get') { h.asked.push('registry'); return { entity_id: m.entity_id, config_entry_id: 'entry1', unique_id: 'x', device_id: 'd1', platform, ...reg }; }
    if (m.type === 'call_service' && answer) { assert.equal(m.return_response, true); assert.equal(m.domain, platform); h.asked.push({ service: m.service, ...m.service_data }); if (h.fail) throw h.fail; return { response: answer(m.service_data, m.service) }; }
    throw { code: 'not_found' };
  }; return h;
}
const dayOf = (date) => span(at(date + 'T00:00:00'), mid(at(date + 'T00:00:00'), 1)), utc = (l) => l.map((x) => ({ ...x }));
const nordpool = (d, step = Q) => { const a = at(d.date + 'T00:00:00'); return a >= mid(NOW, 1) && Date.now() < at('2026-12-08T13:00:00') ? { SE3: [], SE4: [] } : { SE4: list(span(a, mid(a, 1), step), 'start', 'price', 'end', step, () => 9999), SE3: list(span(a, mid(a, 1), step), 'start', 'price', 'end', step, (t) => price(t) * 1000) }; };
const stamped = (l) => ({ prices: l.map((t) => ({ timestamp: iso(t).replace('T', ' ').replace('.000Z', '+00:00'), price: price(t) })) });
const HOMES = {
  'Nord Pool (HACS)': () => home('sensor.nordpool_kwh_se3', 'SEK/kWh', { current_price: price(NOW), raw_today: list(today, 'start', 'value', 'end'), raw_tomorrow: list(next, 'start', 'value', 'end'), tomorrow_valid: true }, 'nordpool'),
  'Energi Data Service': () => home('sensor.energi_data_service', 'DKK/kWh', { current_price: price(NOW), raw_today: list(today, 'hour', 'price'), raw_tomorrow: list(next, 'hour', 'price'), tomorrow_valid: true }, 'energidataservice'),
  'ENTSO-e': () => home('sensor.average_electricity_price', 'EUR/kWh', { prices_today: today.map((t) => ({ time: local(t), price: price(t) })), prices_tomorrow: next.map((t) => ({ time: local(t), price: price(t) })), prices: [] }, 'entsoe'),
  'EPEX Spot': () => home('sensor.epex_spot_data_total_price', '€/kWh', { data: list([...today, ...next], 'start_time', 'price_per_kwh', 'end_time') }, 'epex_spot'),
  'Octopus Energy': () => home('sensor.octopus_energy_electricity_1_2_current_rate', 'GBP/kWh', { start: iso(NOW) }, 'octopus_energy', { extra: { 'event.octopus_energy_electricity_1_2_current_day_rates': { attributes: { rates: list(span(mid(NOW), mid(NOW, 1), H / 2), 'start', 'value_inc_vat', 'end', H / 2) } }, 'event.octopus_energy_electricity_1_2_next_day_rates': { attributes: { rates: list(span(mid(NOW, 1), mid(NOW, 2), H / 2), 'start', 'value_inc_vat', 'end', H / 2) } } } }),
  'Nord Pool': () => home('sensor.nord_pool_se3_current_price', 'SEK/kWh', {}, 'nordpool', { reg: { unique_id: 'SE3-current_price' }, answer: (d) => { assert.equal(d.config_entry, 'entry1'); return nordpool(d); } }),
  Tibber: () => home('sensor.electricity_price_my_home', 'NOK/kWh', {}, 'tibber', { reg: { config_entry_id: null }, answer: (d) => { assert.equal(d.config_entry, undefined); return { prices: { Cabin: [{ start_time: local(NOW), price: 9 }], 'My home': span(at(d.start), at(d.end), Q).map((t) => ({ start_time: iso(t), price: price(t) })) } }; } }),
  EnergyZero: () => home('sensor.energyzero_today_energy_current_hour_price', '€/kWh', {}, 'energyzero', { reg: { unique_id: 'entry1_today_energy_current_hour_price' }, answer: (d) => { assert.deepEqual(d, { config_entry: 'entry1', incl_vat: true, start: d.start, end: d.start }); return stamped(dayOf(d.start)); } }),
  easyEnergy: () => home('sensor.easyenergy_today_energy_usage_current_hour_price', '€/kWh', {}, 'easyenergy', { answer: (d, s) => { assert.equal(s, 'get_energy_usage_prices'); return stamped(dayOf(d.start)); } }),
  Zonneplan: () => home('sensor.zonneplan_current_electricity_price', 'EUR/kWh', {}, 'zonneplan', { answer: (d) => { assert.deepEqual(d, { config_entry: 'entry1', interval: 'hour' }); return { prices: list([...today, ...next], 'start', 'price', 'end') }; } }),
  OMIE: () => home('sensor.omie_spain_spot_price', '€/kWh', {}, 'omie', { reg: { unique_id: 'es_spot_price' }, answer: (d) => { assert.deepEqual(d.countries, ['es']); return { es: list(span(...[0, 1].map((n) => mid(at(d.date + 'T00:00:00'), n)), Q), 'start', 'price', 'end', Q) }; } }),
  'Green Planet Energy': () => home('sensor.gpe_current_price', '€/kWh', {}, 'green_planet_energy', { answer: (d) => { assert.deepEqual(d, { config_entry_id: 'entry1', hours: 24 }); const a = Math.floor(Date.now() / Q) * Q; return { hours_requested: 24, prices: list(span(a, a + 24 * H, Q), 'start', 'price', 'end', Q) }; } }),
};
const contract = { kind: 'hourly', price: null, fees: 0, unit: null };
for (const [name, make] of Object.entries(HOMES)) test(`${name}: the sensor, every hour, the cheapest hour, the cheapest three, the curve and who it comes from`, async () => {
  clock(NOW); const h = make(), id = Object.keys(h.states)[0], partial = name === 'Green Planet Energy'; const r = await D.electricityNow(h, { now: NOW }), s = h.states[id];
  assert.equal(r.price, id); const priced = r.day.hours.filter((x) => x.price != null); assert.equal(priced.length, partial ? 14 : 24); for (const x of priced) near(x.price, price(x.t), name); assert.equal(r.day.costUnit, h.config.currency);
  const c = C.cheapestLeft(h, s, contract, NOW); assert.ok(c); assert.equal(new Date(c.t).getHours(), 18); assert.ok(K.cheapWindowPane(s, NOW, h)); assert.ok(K.upcoming(h, id, NOW).some((x) => x.text === 'Cheapest electricity'));
  const curve = B.powerPriceCurve(s, 'My sensor', 'today', h); assert.match(curve, /<figure/); assert.ok(curve.includes(`Source: ${name.replace(' (HACS)', '')} (My sensor)`), /Source: [^<]*/.exec(curve)[0]); near(P.priceNow(h, s, NOW), price(NOW));
  const l = current({ k: { _hass: h, _config: { energy: { price: id }, idle_first: 'el' }, _fn: { activeOnes: new Map() } } }, () => null, new Date(NOW)).find((x) => /Electricity/.test(x.t)); assert.ok(l, 'the screensaver'); mock.timers.reset();
});
/** What the code read before, line by line, to compare with. */
const before = (s, field) => { const raw = s.attributes[field], per = new Map(); for (const r of raw) { const t = Date.parse(r.start), v = Number(r.value); if (!Number.isFinite(t) || !Number.isFinite(v)) continue; const h0 = Math.floor(t / H) * H, p = per.get(h0) || { t: h0, to: h0 + H, sum: 0, n: 0 }; p.sum += v; p.n++; per.set(h0, p); } return [...per.values()].sort((a, b) => a.t - b.t).map((p) => ({ t: p.t, to: p.to, v: p.sum / p.n })); };
test('Nord Pool from HACS gives exactly the numbers it gave before, by the hour, by the quarter, below zero and when the clock is changed', () => {
  for (const day of ['2026-12-08', '2026-03-29', '2026-10-25']) for (const step of [H, Q]) {
    const a = at(day + 'T12:00:00'), f = (t) => +(Math.sin(t / 7e6) * 1.234).toFixed(3), s = { attributes: { unit_of_measurement: 'SEK/kWh', raw_today: list(span(mid(a), mid(a, 1), step), 'start', 'value', 'end', step, f), raw_tomorrow: list(span(mid(a, 1), mid(a, 2), step), 'start', 'value', 'end', step, f) } };
    assert.deepEqual(P.priceHours(null, s, 'today', a), before(s, 'raw_today')); assert.deepEqual(P.priceHours(null, s, 'tomorrow', a), before(s, 'raw_tomorrow')); assert.equal(P.priceHours(null, s, 'today', a).length, { '2026-12-08': 24, '2026-03-29': 23, '2026-10-25': 25 }[day]); assert.ok(P.priceHours(null, s, 'today', a).some((x) => x.v < 0)); assert.equal(P.inQuarters(null, s, 'today', a), step === Q);
  }
});
test('days with 23 and 25 hours and prices below zero from an action', async () => {
  for (const [day, n] of [['2026-03-29', 23], ['2026-10-25', 25]]) {
    const now = at(day + 'T14:00:00'); clock(now); const h = home('sensor.np', 'SEK/kWh', {}, 'nordpool', { reg: { unique_id: 'SE3-current_price' }, answer: (d) => { const a = at(d.date + 'T00:00:00'); return { SE3: list(span(a, mid(a, 1), Q), 'start', 'price', 'end', Q, () => -120) }; } });
    assert.equal(await P.askPrices(h, 'sensor.np', now), true); const l = P.priceHours(h, h.states['sensor.np'], 'today', now); assert.equal(l.length, n); for (const x of l) near(x.v, -0.12); assert.equal(P.priceHours(h, h.states['sensor.np'], 'tomorrow', now).length, 24);
  } mock.timers.reset();
});
test('the date of the exchange is not the date of the home: Finland and Portugal still have the whole day', async () => {
  const zone = process.env.TZ; try { for (const [tz, off, first] of [['Europe/Helsinki', '+02:00', '2026-12-07'], ['Europe/Lisbon', '+00:00', null]]) {
    process.env.TZ = tz; const now = at('2026-12-08T14:30:00' + off), h = home('sensor.p', 'EUR/kWh', {}, 'nordpool', { reg: { unique_id: 'FI-current_price' }, answer: (d) => { const a = at(d.date + 'T00:00:00+01:00'); return { FI: list(span(a, a + 24 * H), 'start', 'price', 'end', H, () => 50) }; } });
    await P.askPrices(h, 'sensor.p', now); assert.equal(P.priceHours(h, h.states['sensor.p'], 'today', now).length, 24, tz); assert.equal(h.asked.some((x) => x.date === '2026-12-07'), !!first, tz);
  } } finally { process.env.TZ = zone; }
});
test('it is asked once, kept, asked again when tomorrow can be out, and then not until the day after', async () => {
  clock(NOW); const h = HOMES['Nord Pool'](), id = 'sensor.nord_pool_se3_current_price', s = h.states[id], n = () => h.asked.filter((x) => x.service).length, dates = () => h.asked.filter((x) => x.date).map((x) => x.date.slice(-2)).join(); assert.equal(n(), 0, 'nothing is asked before somebody shows the price'); P.priceHours(h, s); assert.equal(n(), 0);
  const two = await Promise.all([P.askPrices(h, id, NOW), P.askPrices(h, id, NOW)]); assert.deepEqual(two, [true, true]); assert.equal(dates(), '08'); assert.equal(h.asked.filter((x) => x === 'registry').length, 1); assert.equal(await P.askPrices(h, id, NOW + 60e3), false); assert.equal(n(), 1);
  const noon = at('2026-12-08T12:00:00'); clock(noon); assert.equal(await P.askPrices(h, id, noon), false); assert.equal(dates(), '08,09'); await P.askPrices(h, id, noon + 60e3); assert.equal(n(), 2, 'not again at once');
  clock(LATER); assert.equal(await P.askPrices(h, id, LATER), true); assert.equal(P.priceHours(h, s, 'tomorrow', LATER).length, 24); assert.equal(B.hasMorning(s, h), true); await P.askPrices(h, id, LATER + 8 * H); assert.equal(n(), 3);
  const morrow = at('2026-12-09T08:00:00'); await P.askPrices(h, id, morrow); assert.equal(n(), 3, 'what came yesterday is enough in the morning'); assert.equal(P.priceHours(h, s, 'today', morrow).length, 24); assert.equal(P.priceHours(h, s, 'tomorrow', morrow).length, 0); mock.timers.reset();
});
test('an error shows only the price now, and is tried again after a while', async (c) => {
  c.mock.method(console, 'warn', () => {}); clock(NOW); const h = HOMES['Nord Pool'](), id = 'sensor.nord_pool_se3_current_price', s = h.states[id]; h.fail = { code: 'home_assistant_error' }; const r = await D.electricityNow(h, { now: NOW }); assert.deepEqual(r.day.hours.filter((x) => x.price != null).map((x) => x.price), [price(NOW)]); assert.equal(B.powerPriceCurve(s, 'x', 'today', h), ''); assert.equal(C.cheapestLeft(h, s, contract, NOW), null);
  h.fail = null; const n = h.asked.length; await P.askPrices(h, id, NOW + 60e3); assert.equal(h.asked.length, n); assert.equal(await P.askPrices(h, id, NOW + 6 * 60e3), true); assert.equal(P.priceHours(h, s, 'today', NOW).length, 24); assert.equal(console.warn.mock.callCount(), 1); mock.timers.reset();
});
test('nobody who may not ask is given a guess: refused, no action in this Home Assistant, two homes that cannot be told apart', async (c) => {
  c.mock.method(console, 'warn', () => {}); const id = 'sensor.nord_pool_se3_current_price', a = HOMES['Nord Pool'](); a.fail = { code: 'unauthorized' }; assert.equal(await P.askPrices(a, id, NOW), false); assert.deepEqual(P.priceHours(a, a.states[id], 'today', NOW), []);
  const own = HOMES['Nord Pool (HACS)'](), n = 'sensor.nordpool_kwh_se3'; own.states[n].attributes.raw_today = []; assert.equal(P.canAsk(own, n), false, 'a Nord Pool from HACS that is still starting has no action'); const b = HOMES['Nord Pool'](); b.services = { nordpool: { hourly: {} } }; await P.askPrices(b, id, NOW); assert.equal(b.asked.length, 0); const t = HOMES.Tibber(); t.devices.d1.name = 'Another'; assert.equal(await P.askPrices(t, 'sensor.electricity_price_my_home', NOW), false); assert.deepEqual(P.priceHours(t, t.states['sensor.electricity_price_my_home'], 'today', NOW), []);
});
test('a list in a form that is not known is never shown as a price, and an hour without a price is not a free hour', () => {
  const s = (attributes) => ({ attributes: { unit_of_measurement: 'EUR/kWh', ...attributes } }), none = (x, m) => { assert.deepEqual(P.priceHours(null, x, 'today', NOW), [], m); assert.equal(B.powerPriceCurve(x, 'x'), ''); };
  none(s({ raw_today: list(today, 'from', 'cost') }), 'unknown fields'); none(s({ data: list(today, 'start_time', 'rank') }), 'the rank of EPEX Spot'); none(s({ data: list(today, 'start_time', 'volume_mwh') })); none(s({ forecast: list(today, 'start', 'value') })); none(s({ today: today.map(price) })); none(s({ raw_today: 'x', data: 7, rates: [null, 4] })); none(s({ raw_today: list(today, 'start', 'value', null, H, () => null) }), 'no value'); none({ attributes: {} }); none(undefined);
  assert.equal(P.priceHours(null, s({ raw_today: list(today, 'start', 'value', null, H, (t) => (new Date(t).getHours() === 3 ? null : 1)) }), 'today', NOW).length, 23);
});
test('the unit is what the sensor says, else the currency of the home, never one of ours', () => {
  const l = { raw_today: list(today, 'start', 'value') }, h = { config: { currency: 'EUR' } }, x = { attributes: l }; assert.equal(P.unitText(h, x), 'EUR/kWh'); assert.deepEqual(P.priceUnit(h, x), { by: 1, unit: 'EUR' }); assert.equal(P.unitText(null, x), ''); assert.ok(!/SEK|kr/.test(B.powerPriceCurve(x, 'x', 'today', h) + B.powerPriceCurve(x, 'x')));
  assert.equal(P.priceUnit(h, { attributes: {} }), null, 'a sensor that says nothing and has no list is no price'); assert.equal(P.unitText(h, { attributes: { unit: 'kWh', currency: 'DKK' } }), 'DKK/kWh');
  const c = home('sensor.np', 'öre/kWh', {}, 'nordpool', { currency: 'SEK', reg: { unique_id: 'SE3-current_price' }, answer: (d) => nordpool(d, H) }); return P.askPrices(c, 'sensor.np', NOW).then(() => near(P.priceHours(c, c.states['sensor.np'], 'today', NOW)[3].v, price(today[3]) * 100, 'in the unit of the sensor'));
});
test('the price now is found before the next, the average, gas and grams of carbon dioxide', () => {
  const S = (id, unit, a = {}) => [id, { entity_id: id, state: '0.3', attributes: { unit_of_measurement: unit, ...a } }], h = (l, R = {}) => ({ callWS() {}, config: { currency: 'EUR' }, states: Object.fromEntries(l), entities: R });
  assert.equal(E.findPrice(h([S('sensor.co2_intensity', 'g/kWh'), S('sensor.grid_co2', 'gCO2eq/kWh'), S('sensor.octopus_energy_gas_1_current_rate', 'GBP/kWh'), S('sensor.next_price', 'EUR/kWh'), S('sensor.price', 'GBP/kWh')])), 'sensor.price'); assert.equal(E.findPrice(h([S('sensor.co2_intensity', 'g/kWh')])), null);
  assert.equal(E.findPrice(h([S('sensor.my_number', 'EUR/kWh'), S('sensor.tib', 'EUR/kWh')], { 'sensor.tib': { entity_id: 'sensor.tib', platform: 'tibber' } })), 'sensor.tib');
  const e = HOMES['ENTSO-e'](), avg = 'sensor.average_electricity_price', cur = 'sensor.current_electricity_market_price'; e.states[cur] = { entity_id: cur, state: '0.25', attributes: { unit_of_measurement: 'EUR/kWh' } }; e.entities[cur] = { entity_id: cur, platform: 'entsoe', device_id: 'd1' }; assert.equal(E.findPrice(e), cur); assert.equal(P.priceHours(e, e.states[cur], 'today', NOW).length, 24, 'the list of the sensor beside it'); assert.equal(P.tellsNow(e.states[avg]), false);
});
test('only the price of an exchange is called spot price', () => { clock(NOW); const say = (n) => { const h = HOMES[n](), s = Object.values(h.states)[0]; return P.isSpot(h, s); }; assert.deepEqual(['Nord Pool', 'Nord Pool (HACS)', 'OMIE', 'EnergyZero', 'Tibber', 'Zonneplan', 'Octopus Energy', 'EPEX Spot'].map(say), [true, true, true, true, false, false, false, false]); mock.timers.reset(); });

test('kronor are those of the country, and won are no kronor', async () => {
  const base = '../custom_components/windowlit/www/windowlit/fn/', { kronor } = await import(base + 'lang-terms.js'), { priceUnit } = await import(base + 'system/price-list.js'), { powerPriceFmt } = await import(base + 'ui/price-bars.js'), { priceFmt } = await import(base + 'dashboard-energy.js');
  assert.deepEqual([['SEK/kWh'], ['NOK/kWh'], ['DKK/kWh', 'SEK'], ['kr/kWh', 'NOK'], ['kr/kWh', 'DKK'], ['kr/kWh', 'EUR'], ['kr/kWh']].map((a) => Object.values(kronor(...a)).join(' ')), ['SEK öre', 'NOK øre', 'DKK øre', 'NOK øre', 'DKK øre', 'SEK öre', 'SEK öre']);
  for (const u of ['KRW/kWh', 'EUR/kWh', 'öre/kWh', 'øre/kWh', '', undefined]) assert.equal(kronor(u, 'NOK'), null, String(u));
  const h = (currency) => ({ language: 'en', locale: { language: 'en' }, config: { currency }, states: {} }), s = (unit) => ({ attributes: { unit_of_measurement: unit } });
  assert.equal(priceUnit(h('NOK'), s('kr/kWh')).unit, 'NOK'); assert.equal(priceUnit(h('SEK'), s('kr/kWh')).unit, 'SEK'); assert.equal(priceUnit(h('NOK'), s('øre/kWh')).unit, 'NOK');
  assert.match(powerPriceFmt(s('NOK/kWh'), [{ v: 0.85 }], h('NOK')).fmt(0.85), /^85 øre.kWh$/); assert.match(powerPriceFmt(s('KRW/kWh'), [{ v: 1 }], h('KRW')).fmt(1), /KRW/);
  assert.match(priceFmt(h('DKK'), [0.85], 'DKK')(0.85), /85.øre.kWh/); assert.match(priceFmt(h('SEK'), [0.85], 'SEK')(0.85), /85.öre.kWh/);
});

test('aWATTar: the answer of its own site under any name, per MWh there, in the unit that the sensor has', () => {
  clock(NOW);
  const rows = [...today, ...next].map((t) => ({ start_timestamp: t, end_timestamp: t + H, marketprice: +(price(t) * 1000).toFixed(2), unit: 'Eur/MWh' })), first = rows.find((r) => r.start_timestamp === Math.floor(NOW / H) * H);   // the form of api.awattar.de/v1/marketdata, read 2026-12-31
  for (const [unit, state, by, name] of [['ct/kWh', first.marketprice / 10, 100, 'data'], ['€/kWh', first.marketprice / 1000, 1, 'prices'], ['EUR/kWh', first.marketprice / 1000, 1, 'marketdata'], ['Eur/MWh', first.marketprice, 1000, 'data'], ['€/MWh', first.marketprice, 1000, 'my list'], [undefined, first.marketprice, 1000, 'data'], [undefined, first.marketprice / 1000, 1, 'data']]) {
    const h = home('sensor.awattar', unit, { [name]: rows }, 'rest', { currency: 'EUR' }), s = h.states['sensor.awattar']; s.state = String(state); const l = P.priceHours(h, s, 'today', NOW), u = P.priceUnit(h, s), m = `${unit} ${state}`;
    assert.equal(l.length, 24, m); assert.deepEqual([u.unit, +(1 / u.by).toFixed(6)], ['EUR', by], m); for (const x of l) near(x.v * u.by, +price(x.t).toFixed(5), m); assert.equal(P.priceHours(h, s, 'tomorrow', NOW).length, 24, m); assert.equal(P.listNote(h, s), '', m); assert.ok(P.isSpot(h, s), 'only the price of the exchange');
    near(P.priceNow(h, s, NOW), l.find((x) => x.t === first.start_timestamp).v, m + ': the price now is of the same size as those in the list'); assert.match(B.powerPriceCurve(s, 'My sensor', 'today', h), /<figure/);
  }
  const own = home('sensor.a', 'ct/kWh', { data: rows.map((r) => ({ ...r, marketprice: r.marketprice / 1000, unit: 'EUR/kWh' })) }, 'template', { currency: 'EUR' }); near(P.priceHours(own, own.states['sensor.a'], 'today', NOW)[3].v, +price(today[3]).toFixed(5) * 100, 'counted over by the template');
  const cut = home('sensor.a', '€/kWh', { data: rows.map(({ start_timestamp, marketprice }) => ({ start_timestamp, marketprice })) }, 'template', { currency: 'EUR' }); assert.equal(P.priceHours(cut, cut.states['sensor.a'], 'today', NOW).length, 24); near(P.priceHours(cut, cut.states['sensor.a'], 'today', NOW)[3].v, +price(today[3]).toFixed(5), 'it says no unit: that of the site');
});

test("a quarter next to midnight belongs to the day of its own start", async () => {
  const { priceStops } = await import("../custom_components/windowlit/www/windowlit/fn/system/price-list.js");
  const { lang } = await import("../custom_components/windowlit/www/windowlit/fn/lang.js");
  const h = { language: "en", locale: { time_zone: "server" }, config: { time_zone: "Asia/Kathmandu" } };
  lang(h);
  const zero = Date.parse("2026-12-31T18:15Z"), quarter = 900000;
  const rates = Array.from({ length: 98 }, (_, i) => ({ start: zero + (i - 1) * quarter, end: zero + i * quarter, value_inc_vat: i }));
  const got = priceStops(h, { attributes: { rates } }, "today", zero + 1000);
  assert.deepEqual([...got.values()], Array.from({ length: 96 }, (_, i) => i + 1));
});
