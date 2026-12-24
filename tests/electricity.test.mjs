// The day and the month of electricity: summer time, the turn of the month, 31 days against 28, no price, a fixed price, solar panels, gaps, and the same numbers in words.
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.TZ = 'Europe/Stockholm';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {} }; globalThis.location ??= { href: 'http://x/', hash: '', pathname: '/home/0' };
const F = '../custom_components/windowlit/www/windowlit/fn/';
const { electricityDay, electricityMonth, electricitySource, electricityNow, priceUnit, usesNow } = await import(F + 'system/day.js');
const V = await import(F + 'dashboard-energy.js');
const H = 3600e3, T = (s) => new Date(s).getTime(), near = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-6, `${m || ''} ${a} is not ${b}`), flat = (s) => s.replace(/\s/g, ' ');
const parts = (o) => ({ parts: Object.fromEntries(Object.entries(o).map(([r, l]) => [r, l.map((x) => (typeof x === 'string' ? { e: x, id: x } : { ...x, id: x.e }))])), sources: [] });
// value(id, start of the hour, field) for a whole hour, or null. prefs: the Energy dashboard.
function hass(value, now, { prefs = null, states = {}, ...more } = {}) {
  const h = { language: 'en', locale: { language: 'en', time_format: '24' }, config: { currency: 'SEK' }, states: Object.fromEntries(Object.entries(states).map(([e, s]) => [e, { entity_id: e, attributes: {}, ...s }])), entities: {}, devices: {}, asked: [], callWS: async (m) => {
    h.asked.push(m); if (m.type === 'energy/get_prefs') { if (!prefs) throw { code: 'not_found' }; return prefs; } if (m.type !== 'recorder/statistics_during_period') throw { code: 'unknown_command' };
    const step = m.period === 'hour' ? H : 5 * 60e3, end = Math.min(m.end_time ? T(m.end_time) : Infinity, m.period === 'hour' ? Math.floor(now / H) * H : now), out = {};
    for (const id of m.statistic_ids) { const l = []; for (let t = T(m.start_time); t + step <= end; t += step) { const r = { start: t, end: t + step }; let some = false; for (const f of m.types) { const v = value(id, t, f); if (v != null) { r[f] = f === 'change' ? v * (step / H) : v; some = true; } } if (some) l.push(r); } if (l.length) out[id] = l; }
    return out; }, ...more };
  return h;
}
const GRID = parts({ gridIn: ['sensor.in'] }), change = (f) => (id, t, field) => (id === 'sensor.in' && field === 'change' ? f(t) : null), price = (v) => ({ entity_id: 'sensor.price', state: String(v), attributes: { unit_of_measurement: 'SEK/kWh' } });

test('the month so far against last month to the same day and hour, in kWh and kronor', async () => {
  const now = T('2026-12-23T10:30:00'), h = hass((id, t, f) => (id === 'sensor.price' ? (f === 'mean' ? (new Date(t).getMonth() === 11 ? 2 : 1) : null) : f === 'change' ? (new Date(t).getMonth() === 11 ? 2 : 1) : null), now);
  const m = await electricityMonth(h, GRID, { now, price: price(2) }), hours = 22 * 24 + 10;
  assert.equal(m.state, 'ok'); near(m.kwh.sum, 2 * (hours + 0.5)); near(m.cost.sum, 4 * (hours + 0.5)); near(m.last.kwh.sum, 30 * 24); assert.equal(m.kwh.since, null); assert.equal(m.kwh.missing, 0);
  assert.deepEqual(m.compare.kwh, { now: 2 * hours, last: hours, from: 1, to: 23, hour: 10, hours, left: 0 }); assert.deepEqual([m.compare.cost.now, m.compare.cost.last], [4 * hours, hours]); assert.equal(m.short, false); assert.equal(m.costUnit, 'SEK');
});

test('today in the month is today in the day', async () => {
  const now = T('2026-12-01T14:20:00'), f = (id, t, field) => (id === 'sensor.price' ? (field === 'state' ? 1 + new Date(t).getHours() / 10 : null) : field === 'change' && id !== 'sensor.pv' ? 0.3 + new Date(t).getHours() / 7 : id === 'sensor.pv' && field === 'change' && new Date(t).getHours() > 8 && new Date(t).getHours() < 15 ? 1 : null);
  const h = hass(f, now), b = parts({ gridIn: ['sensor.in'], sunEnergy: ['sensor.pv'] }), d = await electricityDay(h, b, { now, price: price(1.5) }), m = await electricityMonth(h, b, { now, price: price(1.5) });
  near(m.kwh.sum, d.total); near(m.cost.sum, d.cost); assert.ok(d.cost > 0);
});

test('clocks that change: the hour that is not there is 0, the hour that is there twice counts twice', async () => {
  // Summer time began on 29 March: from 1 April back, March has 743 hours.
  let now = T('2026-04-29T12:00:00'), m = await electricityMonth(hass(change(() => 1), now), GRID, { now });
  near(m.last.kwh.sum, 31 * 24 - 1); assert.equal(m.last.kwh.missing, 0); near(m.compare.kwh.now, 28 * 24 + 12); near(m.compare.kwh.last, 28 * 24 + 11); assert.equal(m.compare.kwh.left, 0);
  now = T('2026-10-25T12:00:00'); m = await electricityMonth(hass(change(() => 1), now), GRID, { now });
  near(m.kwh.sum, 24 * 24 + 13); near(m.compare.kwh.now, 24 * 24 + 13); near(m.compare.kwh.last, 24 * 24 + 12); assert.equal(m.compare.kwh.left, 0);
  // The day itself: at ten on the day of 23 hours nine have passed, and yesterday until ten has ten.
  now = T('2026-03-29T10:00:00'); let d = await electricityDay(hass(change((t) => new Date(t).getHours()), now), GRID, { now }); assert.equal(d.hours.length, 23); near(d.soFar.today, 45 - 2); near(d.soFar.yesterday, 45);
  now = T('2026-10-25T10:00:00'); d = await electricityDay(hass(change(() => 1), now), GRID, { now }); assert.equal(d.hours.length, 25); near(d.soFar.today, 11); near(d.soFar.yesterday, 10);
  const x = V.dayHtml(hass(() => null, now), { day: d, month: {}, b: GRID }); assert.equal((x.match(/<i class="(on)?">/g) || []).length, 25); assert.ok(!/NaN|undefined/.test(x));
});

test('the turn of the month and of the year', async () => {
  let now = T('2027-01-01T00:20:00'), m = await electricityMonth(hass(change(() => 1), now), GRID, { now });
  near(m.kwh.sum, 1 / 3 - 1 / 3 + 4 / 12); assert.equal(m.compare.kwh, null); near(m.last.kwh.sum, 31 * 24); assert.equal(m.lastStart, T('2026-12-01T00:00:00'));
  now = T('2027-01-01T01:05:00'); m = await electricityMonth(hass(change(() => 1), now), GRID, { now }); assert.deepEqual([m.compare.kwh.now, m.compare.kwh.last, m.compare.kwh.to, m.compare.kwh.hour], [1, 1, 1, 1]);
  assert.match(V.monthHtml(hass(() => null, now), { day: { state: 'ok' }, month: m }), /January so far[\s\S]*1 Dec/);
});

test('31 days against 28: only the days both have are compared, and it is said', async () => {
  const now = T('2027-03-31T18:00:00'), m = await electricityMonth(hass(change(() => 1), now), GRID, { now });
  assert.ok(m.short); assert.equal(m.lastDays, 28); near(m.kwh.sum, 30 * 24 + 18 - 1); assert.deepEqual([m.compare.kwh.now, m.compare.kwh.last, m.compare.kwh.to, m.compare.kwh.hour], [28 * 24 - 1, 28 * 24, 28, 24]);   // 28 March 2027 has 23 hours
  const x = V.monthHtml(hass(() => null, now), { day: { state: 'ok' }, month: m }); assert.match(x, /February had only 28 days/); assert.match(x, /About as much as last month/); assert.match(x, /1–28 Mar[\s\S]*1–28 Feb/); assert.ok(!x.includes('counted up to'));
});

test('statistics that begin in the middle of last month, and a gap: never 0, and said', async () => {
  const now = T('2026-12-23T10:30:00'), from = T('2026-11-14T00:00:00'), gap = T('2026-12-20T05:00:00');
  const m = await electricityMonth(hass(change((t) => (t < from || t === gap ? null : 1)), now), GRID, { now });
  assert.equal(m.last.kwh.since, from); assert.equal(m.kwh.missing, 1); assert.deepEqual(m.compare.kwh, { now: 9 * 24 + 9, last: 9 * 24 + 9, from: 14, to: 23, hour: 10, hours: 9 * 24 + 9, left: 1 });
  const x = V.monthHtml(hass(() => null, now), { day: { state: 'ok' }, month: m }); assert.match(x, /starts on day 14/); assert.match(x, /1 hour is missing/); assert.ok(!x.includes('in all'));
  const young = await electricityMonth(hass(change((t) => (t < T('2026-12-10T08:00:00') ? null : 1)), now), GRID, { now }); assert.equal(young.compare.kwh, null); assert.equal(young.last.kwh, null); assert.equal(young.kwh.since, T('2026-12-10T08:00:00'));
  assert.match(V.monthHtml(hass(() => null, now), { day: { state: 'ok' }, month: young }), /since 10 December[\s\S]*nothing from last month/);
});

test('a home without a price: the hours are shown, and it is said what is missing', async () => {
  const now = T('2026-12-23T10:30:00'), prefs = { energy_sources: [{ type: 'grid', flow_from: [{ stat_energy_from: 'sensor.in' }], flow_to: [] }], device_consumption: [] }, h = hass(change(() => 1), now, { prefs, states: { 'sensor.in': { state: '5', attributes: { unit_of_measurement: 'kWh', device_class: 'energy' } } } });
  const x = await electricityNow(h, { now }); assert.equal(x.from, 'panel'); assert.equal(x.price, null); assert.equal(x.day.cost, null); assert.equal(x.month.cost, null); near(x.day.total, 10.5);
  const a = V.dayHtml(h, x), b = V.monthHtml(h, x); assert.match(a, /No electricity price/); assert.ok(!/SEK|Price per hour/.test(a + b)); assert.match(b, /kWh/); assert.equal((a.match(/role="slider"/g) || []).length, 1);
});

test('a fixed price in the Energy dashboard, a price in öre, and one that is not a price per kWh', async () => {
  const now = T('2026-12-23T10:30:00'), prefs = { energy_sources: [{ type: 'grid', flow_from: [{ stat_energy_from: 'sensor.in', number_energy_price: 1.5 }], flow_to: [] }], device_consumption: [] }, h = hass(change(() => 1), now, { prefs, states: { 'sensor.in': { state: '5' } } });
  const x = await electricityNow(h, { now }); assert.equal(x.fixed, 1.5); near(x.day.cost, 15.75); near(x.month.compare.cost.last, 1.5 * (22 * 24 + 10));
  const u = (unit, more) => priceUnit(h, { attributes: { unit_of_measurement: unit, ...more } }); assert.deepEqual([u('öre/kWh'), u('EUR/MWh'), u('SEK/kWh', { price_in_cents: true }), u('SEK'), u('kr/kWh')], [{ by: 0.01, unit: 'SEK' }, { by: 0.001, unit: 'EUR' }, { by: 0.01, unit: 'SEK' }, null, { by: 1, unit: 'SEK' }]);
});

test('solar panels: what the home uses, and only what was bought costs money', async () => {
  const now = T('2026-06-15T14:00:00'), sun = (t) => new Date(t).getHours() >= 9 && new Date(t).getHours() < 14, val = (id, t, f) => (id === 'sensor.price' ? (f === 'mean' ? 2 : null) : f !== 'change' ? null : id === 'sensor.in' ? (sun(t) ? 0 : 1) : id === 'sensor.pv' ? (sun(t) ? 3 : null) : id === 'sensor.out' ? (sun(t) ? 2 : 0) : null);
  const b = parts({ gridIn: ['sensor.in'], gridOut: ['sensor.out'], sunEnergy: ['sensor.pv'] }), h = hass(val, now), d = await electricityDay(h, b, { now, price: price(2) }), m = await electricityMonth(h, b, { now, price: price(2) });
  near(d.total, 14); near(d.cost, 18); assert.equal(d.missing, 0); assert.equal(d.gridOnly, false); assert.equal(m.kwh.missing, 0); near(m.cost.sum, 2 * (14 * 19 + 9));
  // The sun is there but is not measured in kWh: then only what was bought is known, and it is called that.
  const g = await electricityDay(hass(val, now), parts({ gridIn: ['sensor.in'], gridOut: ['sensor.out'], sun: ['sensor.pvw'] }), { now }); assert.ok(g.gridOnly); near(g.total, 9); assert.match(V.dayHtml(h, { day: g, month: {}, b }), /Bought today[\s\S]*not measured in kWh/);
});

test('no meter, no history, no contact with the history: each is said, and the price is still shown', async () => {
  const now = T('2026-12-23T10:30:00'), raw = Array.from({ length: 24 }, (_, i) => ({ start: new Date(T('2026-12-23T00:00:00') + i * H).toISOString(), value: i / 10 })), states = { 'sensor.np': { state: '1', attributes: { unit_of_measurement: 'SEK/kWh', current_price: 1, raw_today: raw } } };
  const h = hass(() => null, now, { states }), x = await electricityNow(h, { now }); assert.equal(x.day.state, 'empty'); assert.equal(x.price, 'sensor.np');
  const a = V.dayHtml(h, x); assert.match(a, /No electricity meter found/); assert.match(a, /Price per hour/); assert.ok(!a.includes('Used per hour')); assert.equal(V.monthHtml(h, x), '');
  const e = hass(() => null, now, { states: { 'sensor.p': { state: '900', attributes: { device_class: 'power', unit_of_measurement: 'W' } } } }), y = await electricityNow(e, { now, power: 'sensor.p' }); assert.equal(y.from, 'setting'); assert.equal(y.day.state, 'nodata'); assert.match(V.dayHtml(e, y), /has no history yet/);
  e.callWS = async () => { throw new Error('down'); }; const z = await electricityNow({ ...e, connection: {} }, { now, power: 'sensor.p' }); assert.equal(z.day.state, 'error'); assert.match(V.dayHtml(e, z), /data-again/);
});

test('the confirmed answer comes first, then the Energy dashboard, then the setting: the same in both cards', async () => {
  const now = T('2026-12-23T10:30:00'), prefs = { energy_sources: [{ type: 'grid', flow_from: [{ stat_energy_from: 'sensor.in' }], flow_to: [] }], device_consumption: [] }, states = { 'sensor.in': { state: '1' }, 'sensor.mine': { state: '1' }, 'sensor.p': { state: '5', attributes: { unit_of_measurement: 'W' } } };
  const saved = { modules: { energy: { reply: 'ja', bindings: { gridIn: [{ e: 'sensor.mine' }] } } } }, h = () => hass(change(() => 1), now, { prefs, states }), of = async (o) => { const s = await electricitySource(h(), { now, ...o }); return [s.from, (s.b.parts.gridIn || s.b.parts.total)[0].id]; };
  assert.deepEqual(await of({ saved, power: 'sensor.p' }), ['confirmed', 'sensor.mine']); assert.deepEqual(await of({ power: 'sensor.p' }), ['panel', 'sensor.in']); const s = await electricitySource(hass(() => 1, now, { states }), { now, power: 'sensor.p' }); assert.deepEqual([s.from, s.b.parts.total[0].id], ['setting', 'sensor.p']);
});

test('only a power sensor: every number is said to be about', async () => {
  const now = T('2026-12-23T10:30:00'), h = hass((id, t, f) => (f === 'mean' ? 1 : null), now, { states: { 'sensor.p': { state: '1', attributes: { unit_of_measurement: 'kW' } } } }), x = await electricityNow(h, { now, power: 'sensor.p' }), a = flat(V.dayHtml(h, x) + V.monthHtml(h, x)).replace(/<table[\s\S]*<\/table>/, '');
  assert.ok(x.day.estimated && x.month.estimated); for (const m of a.matchAll(/(.{0,7})[\d.,]+ kWh</g)) if (!/top|span>/.test(m[1])) assert.match(m[1], /[Aa]bout $/, m[0]);
});

test('what uses the most: not the meter, not its phases, not a group', () => {
  const W = (w, name, more) => ({ state: String(w), attributes: { device_class: 'power', unit_of_measurement: 'W', friendly_name: name, ...more } }), h = hass(() => null, 0, { states: { 'sensor.total': W(3000, 'Meter'), 'sensor.l1': W(1000, 'Phase 1'), 'sensor.tv': W(90, 'TV power'), 'sensor.kettle': W(2000, 'Kettle effekt'), 'sensor.all': W(2090, 'All', { entity_id: ['sensor.tv'] }), 'sensor.off': W(0, 'Off') } });
  h.entities = { 'sensor.total': { device_id: 'm' }, 'sensor.l1': { device_id: 'm' } }; h.devices = { m: { name: 'Meter' } };
  assert.deepEqual(usesNow(h, null, { total: 'sensor.total' }).map((x) => [x.nameLabel, x.w]), [['Kettle', 2000], ['TV', 90], ['Off', 0]]);
  const x = flat(V.usesHtml(h, null, 'sensor.total')); assert.match(x, /Kettle<\/span> <span class="v">2 kW, 67 % of the house/); assert.ok(!x.includes('Off<'));
});

test('one hour in words, missing hours marked, and everything escaped', async () => {
  const now = T('2026-12-23T10:30:00'), gap = T('2026-12-23T05:00:00'), h = hass((id, t, f) => (id === 'sensor.price' ? (f === 'mean' ? 1.5 : null) : f === 'change' && t !== gap ? 1.2 : null), now), d = await electricityDay(h, GRID, { now, price: price(1.5) });
  assert.deepEqual(V.hourWords(h, d, 9).map(flat), ['09:00–10:00', '1.2 kWh', '150 öre/kWh', 'about SEK 1.80', 'yesterday 1.2 kWh']); assert.deepEqual(V.hourWords(h, d, 5).map(flat).slice(0, 2), ['05:00–06:00', 'no value']); assert.match(V.hourWords(h, d, 10)[1], /so far/); assert.equal(V.hourWords(h, d, 15)[1], 'has not been yet');
  const x = V.dayHtml(h, { day: d, month: {}, b: GRID }, { at: 5 }); assert.match(x, /<s>×<\/s>/); assert.match(x, /The value is missing/); assert.match(x, /aria-valuetext="05:00–06:00, no value/); assert.match(x, /1 hour today has no value/); assert.equal((x.match(/<th scope="row">/g) || []).length, 24);
  h.states['sensor.x'] = { state: '90', attributes: { device_class: 'power', unit_of_measurement: 'W', friendly_name: '<img src=x>' } }; assert.ok(!V.usesHtml(h, null, null).includes('<img'));
});
