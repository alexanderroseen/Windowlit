// The contract decides what a kWh costs, and whether there is a cheapest hour to tell. Made-up homes.
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.TZ = 'Europe/Stockholm';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {} }; globalThis.location ??= { href: 'http://x/', hash: '', pathname: '/home/0' }; globalThis.document ??= { createElement: () => ({ style: {} }), addEventListener() {} };
const F = '../custom_components/windowlit/www/windowlit/fn/';
const C = await import(F + 'system/contract-price.js'), D = await import(F + 'system/day.js'), V = await import(F + 'dashboard-energy.js');
const H = 3600e3, T = (s) => new Date(s).getTime(), near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`), text = (s) => s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const raw = (day, f) => Array.from({ length: 24 }, (_, i) => { const t = T(day + 'T00:00:00') + i * H; return { start: new Date(t).toISOString(), end: new Date(t + H).toISOString(), value: f(i) }; });
/** A home with one meter (1 kWh an hour), an exchange price of 1 and a storage with the contract. */
export function home(now, saved, { price = () => 1, currency = 'SEK', fail = null, unit = currency + '/kWh' } = {}) {
  const store = { sg_electricity_contract: saved }, h = { language: 'en', locale: { language: 'en', time_format: '24' }, config: { currency }, connection: {}, user: { is_admin: true }, entities: {}, devices: {}, store, asked: [], states: { 'sensor.in': { state: '5', attributes: { device_class: 'energy', unit_of_measurement: 'kWh' } }, 'sensor.price': { entity_id: 'sensor.price', state: '1', attributes: { unit_of_measurement: unit, current_price: 1, raw_today: raw('2026-12-10', price) } } } };
  h.callWS = async (m) => { h.asked.push(m); if (m.type === 'windowlit/read') { if (m.key === 'sg_version') return { exists: false, value: null }; if (fail) throw fail; return { exists: m.key in store, value: store[m.key] ?? null }; } if (m.type === 'windowlit/write') { if (fail) throw fail; store[m.key] = m.value; return {}; } if (m.type === 'frontend/get_system_data') return { value: null };
    if (m.type === 'energy/get_prefs') return { energy_sources: [{ type: 'grid', flow_from: [{ stat_energy_from: 'sensor.in', entity_energy_price: 'sensor.price' }], flow_to: [] }], device_consumption: [] }; if (m.type !== 'recorder/statistics_during_period') throw { code: 'unknown_command' };
    const step = m.period === 'hour' ? H : 3e5, end = Math.min(m.end_time ? T(m.end_time) : Infinity, m.period === 'hour' ? Math.floor(now / H) * H : now), out = {}; for (const id of m.statistic_ids) { out[id] = []; for (let t = T(m.start_time); t + step <= end; t += step) out[id].push(id === 'sensor.in' ? { start: t, change: step / H } : { start: t, mean: 1, state: 1 }); } return out; };
  return h;
}
const now = T('2026-12-10T10:00:00');

test('the cost of the home follows the contract, never the exchange price alone when one is chosen', async () => {
  const day = async (c) => (await D.electricityNow(home(now, c), { now })).day;
  near((await day({ kind: 'hourly', fees: 0.5, unit: 'SEK' })).cost, 15); near((await day({ kind: 'monthly', price: 0.8, fees: 0.7 })).cost, 15); near((await day({ kind: 'fixed', price: 2, fees: 0 })).cost, 20);
  for (const c of [{ kind: 'hourly' }, { kind: 'monthly', fees: 1 }, { kind: 'monthly', price: 1 }, { kind: 'fixed' }]) { const d = await day(c); assert.equal(d.cost, null, JSON.stringify(c)); assert.equal(d.how, 'needs'); assert.equal(d.unpriced, 0); near(d.total, 10); }
  for (const c of [undefined, { kind: 'unknown' }]) { const d = await day(c); near(d.cost, 10); assert.equal(d.how, 'spot'); }
  const x = await D.electricityNow(home(now, { kind: 'monthly', price: 0.8, fees: 0.7 }), { now }); near(x.month.cost.sum, 1.5 * (9 * 24 + 10)); assert.equal(x.month.last.cost, null, 'the price of this month is not the price of last month'); assert.equal(x.month.compare.cost, null); assert.ok((await D.electricityNow(home(now, { kind: 'fixed', price: 1, fees: 0 }), { now })).month.compare.cost);
  const other = await D.electricityNow(home(now, { kind: 'hourly', fees: 0.5, unit: 'EUR' }), { now }); assert.equal(other.day.how, 'needs', 'fees in euro are not added to a price in kronor');
});
test('the day says where the cost comes from, and one price all day is not drawn as a curve', async () => {
  const html = async (c) => { const h = home(now, c); return V.dayHtml(h, await D.electricityNow(h, { now })); };
  assert.match(text(await html({ kind: 'monthly', price: 1, fees: 0.5 })), /the price and the fees of the electricity contract/); assert.ok(!/Price per hour/.test(await html({ kind: 'monthly', price: 1, fees: 0.5 }))); assert.match(await html({ kind: 'hourly', fees: 0.5 }), /Price per hour/);
  assert.match(text(await html({ kind: 'monthly' })), /are not written in, so the cost is not shown/); assert.match(text(await html(null)), /Fees that are not in the price are not counted/);
});
test('the cheapest hour is told only with a contract by the hour, and is the same hour in both places', async () => {
  const at = T('2026-12-10T10:30:00'), price = (i) => (i === 3 ? 0.1 : i === 14 ? 0.2 : 1);
  for (const [kind, said] of [['hourly', true], ['monthly', false], ['fixed', false], ['unknown', false], [undefined, false]]) {
    const h = home(at, { kind, price: 1, fees: 0 }, { price }), x = await D.electricityNow(h, { now: at }), html = text(V.dayHtml(h, x)); assert.equal(/Cheapest hour left today: 14:00–15:00/.test(html), said, String(kind));
    const c = C.cheapestLeft(h, h.states['sensor.price'], C.contractNow(h), at); assert.equal(!!c, said); if (c) assert.equal(new Date(c.t).getHours(), 14);
  }
  const h = home(at, null), s = h.states['sensor.price'], c = { kind: 'hourly' }; assert.equal(C.cheapestLeft(h, { attributes: { raw_today: s.attributes.raw_today.slice(0, 5) } }, c, at), null); assert.equal(C.cheapestLeft(h, undefined, c, at), null); assert.equal(C.cheapestLeft(h, s, c, T('2026-12-11T01:00:00')), null);
});
test('a contract that cannot be read is not taken for no contract, and an old answer is kept', async () => {
  let h = home(now, null, { fail: { code: 'timeout' } }); let c = await C.contractOf(h, now); assert.ok(c.unread); assert.equal((await D.electricityNow(h, { now })).day.cost, null);
  h = home(now, { kind: 'fixed', price: 1, fees: 1 }); c = await C.contractOf(h, now); const call = h.callWS; h.callWS = async () => { throw { code: 'x' }; }; assert.equal((await C.contractOf(h, now + 2 * 60e3)).kind, 'fixed'); h.callWS = call;
  assert.equal((await C.contractOf({ states: {} })).kind, null); assert.equal((await C.contractOf({ mqtt: true, callWS() { throw new Error('no'); } })).kind, null);
});
test('what is written: comma or point, no nonsense, and saved for the whole home', async () => {
  assert.deepEqual(['0,85', '0.85', ' 1 ', '−0,1', '.5', '', 'x', '1,2,3', '1e9', '99999', null].map(C.typed), [0.85, 0.85, 1, -0.1, 0.5, null, null, null, null, null, null]);
  assert.deepEqual(C.normContract({ kind: 'hourly', price: 4, fees: 1, unit: 'SEK', x: 1 }), { kind: 'hourly', price: null, fees: 1, unit: 'SEK' }); assert.equal(C.normContract({ kind: 'toString', fees: 1 }).kind, null); assert.equal(C.normContract('x').kind, null);
  const h = home(now, null); await C.contractOf(h); await C.saveContract(h, { kind: 'monthly', price: 0.9, fees: 0.6, unit: 'SEK' }); assert.equal(C.contractNow(h).price, 0.9); assert.deepEqual(h.store.sg_electricity_contract, { ver: 1, kind: 'monthly', price: 0.9, fees: 0.6, unit: 'SEK' });
});
