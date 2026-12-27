/* Energy: the lines from the electricity meter to what draws the most. Which lines, how wide, where they go and which one a finger meant. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
globalThis.self ??= globalThis; globalThis.location ??= { search: '' };
const base = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url);
const { linesFor, sourcesFor, pace, lineWidth, bow, nearest, geometry, LINES_MAX } = await import(new URL('energy-lines.js', base));
const at = (x, z, y = 1) => ({ x, y, z }), meter = at(0, 0), item = (id, w) => ({ id, nameLabel: id, w });

test('the lines are the appliances that draw the most, never more than six', () => {
  const list = Array.from({ length: 12 }, (_, i) => item('a' + i, 10 + i * 100)), places = Object.fromEntries(list.map((x, i) => [x.id, at(3 + i, 2)]));
  const l = linesFor(list, (id) => places[id], meter);
  assert.equal(l.length, LINES_MAX); assert.deepEqual(l.map((x) => x.w), [1110, 1010, 910, 810, 710, 610]);
});
test('off, silent, without a place or at the meter itself: no line', () => {
  const p = { off: at(4, 0), silent: at(5, 0), here: at(0.2, 0.1), on: at(6, 0) };
  assert.deepEqual(linesFor([item('off', 2), item('silent', null), item('nowhere', 900), item('here', 900), item('on', 80)], (id) => p[id], meter).map((x) => x.itemList[0].id), ['on']);
  assert.deepEqual(linesFor([item('on', 80)], (id) => p[id], null), [], 'a meter without a place has no lines');
});
test('appliances that are only known by their room share one line with the sum', () => {
  const l = linesFor([item('tv', 90), item('box', 30), item('oven', 100)], (id) => (id === 'oven' ? at(8, 1) : at(3, 3)), meter);
  assert.deepEqual(l.map((x) => [x.w, x.itemList.length]), [[120, 2], [100, 1]]);
});
test('a line is thin and its width follows the power', () => {
  const w = [5, 60, 400, 1500, 3000, 9000].map(lineWidth);
  for (let i = 1; i < 5; i++) assert.ok(w[i] > w[i - 1]);
  assert.ok(w[0] >= 2 && w[0] < 2.5); assert.equal(w[4], 7); assert.equal(w[5], 7);
});
test('a line starts at the meter, ends at the appliance and bows over the furniture', () => {
  const p = bow(at(0, 0, 1.3), at(6, 2, 0.8));
  assert.deepEqual(p[0], [0, 1.3, 0]); assert.deepEqual(p.at(-1).map((v) => Math.round(v * 1e6) / 1e6), [6, 0.8, 2]);
  assert.ok(Math.max(...p.map((q) => q[1])) > 1.6);
});
test('all lines are one mesh', () => {
  const l = linesFor([item('a', 50), item('b', 500)], (id) => (id === 'a' ? at(4, 0) : at(0, 5)), meter), g = geometry(l, meter, () => ({ r: 1, g: 1, b: 0 }));
  assert.equal(g.getAttribute('position').count, 2 * 25 * 2); assert.equal(g.index.count, 2 * 24 * 6);
  for (const n of ['position', 'next', 'info', 'tint']) assert.ok([...g.getAttribute(n).array].every(Number.isFinite), n);
});
test('the sun and a battery that gives run to the meter, a battery that charges runs from it, and a dark sun has no line', () => {
  const places = { s: at(4, 0), b: at(0, 5) }, ids = { sun: 's', battery: 'b' }, names = { sun: 'Solar panels', battery: 'Home battery' }, ask = (sun, battery) => sourcesFor({ sun: { w: sun }, battery: { w: battery } }, ids, (id) => places[id], meter, names);
  assert.deepEqual(ask(4200, -1800).map((l) => [l.kind, l.w, l.into]), [['sun', 4200, true], ['battery', 1800, false]]);
  assert.deepEqual(ask(0, 900).map((l) => [l.kind, l.into]), [['battery', true]]); assert.deepEqual(ask(null, null), []); assert.deepEqual(sourcesFor(null, ids, () => null, meter, names), []);
  const l = ask(4200, -1800); geometry(l, meter, () => { throw new Error('a source has its own colour'); });
  assert.deepEqual([l[0].path[0][0], l[0].path.at(-1)[0]].map(Math.round), [4, 0], 'from the panels to the meter'); assert.deepEqual([l[1].path[0][2], l[1].path.at(-1)[2]].map(Math.round), [0, 5], 'from the meter to the battery');
  assert.ok(l.every((x) => x.itemList[0].nameLabel), 'colour alone does not say what it is');
});
test('the dots run faster when there is more, in whole steps', () => {
  assert.deepEqual([50, 900, 4000].map(pace), [1, 2, 3]);
});
test('a finger beside a line means that line; far away or behind the camera means none', () => {
  const a = { key: 'a', px: [{ x: 0, y: 0 }, { x: 100, y: 0 }] }, b = { key: 'b', px: [{ x: 0, y: 30 }, { x: 100, y: 30 }] }, c = { key: 'c', px: [{ x: 0, y: 60, hidden: true }, { x: 100, y: 60 }] };
  assert.equal(nearest([a, b], 50, 10).key, 'a'); assert.equal(nearest([a, b], 50, 20).key, 'b'); assert.equal(nearest([a, b], 50, 60), null); assert.equal(nearest([c], 50, 60), null);
});
test('the lines are asked for, and are put away with the mode', async () => {
  const s = await readFile(new URL('energy.js', base), 'utf8');
  assert.match(s, /const meter = this\.flow \? this\.meterPlace\(\) : null/); assert.match(s, /this\.flow = false;/);
  assert.match(s, /register\(\{ id: "energyLines"[^}]*close: \(\) => this\.assignFlow\(false\)/);
  assert.match(await readFile(new URL('energy-lines.js', base), 'utf8'), /!k\._withoutMotion\(\) && now - this\.start < FLOW_MS/);
});

// ---------- the price on the lines ----------
globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
const { default: energy, priceLevel } = await import(new URL('energy.js', base)), { money } = await import(new URL('dashboard-energy.js', base)), { normContract } = await import(new URL('system/contract-price.js', base)), { midnight } = await import(new URL('night-hours.js', base));
const NOW = Date.now(), H = 3600e3, hoursOf = (f) => Array.from({ length: 24 }, (_, i) => { const t = midnight(NOW) + i * H; return { start: new Date(t).toISOString(), end: new Date(t + H).toISOString(), value: f(t <= NOW && NOW < t + H) }; });
const home = ({ price = 0.5, others = 1, attributes, state, unit = 'SEK/kWh', contract = { kind: 'hourly', fees: 0.5 }, total = 2000, view = null, currency = 'SEK', entities = {} } = {}) => {
  const s = { entity_id: 'sensor.price', state: String(state ?? price), attributes: { unit_of_measurement: unit, ...(attributes || { raw_today: hoursOf((now) => (now ? price : others)), raw_tomorrow: [] }) } }, h = { language: 'en', locale: { language: 'en' }, config: { currency }, states: { 'sensor.price': s }, entities, devices: {} };
  return Object.assign(Object.create(energy), { k: { _config: {} }, h, c: { price: 'sensor.price', sys: !!view }, view, total, dayLib: { money }, contract: () => (contract && contract.unread ? { ...normContract(null), unread: true } : normContract(contract)) });
};
const said = (e) => e.meterRows().map((x) => x.replace(/\u00a0/g, ' ')), hex = (e, w = 1500) => { e.byPrice = true; e.level = (e.price() || {}).level || ''; return '#' + e.lineColour(w).getHexString(); };
const [CHEAP, DEAR] = ['#46c46e', '#ff6a3d'];
test('cheap or expensive against the day, from the hours when the sensor gives no mean, and what is bought costs that much', () => {
  let e = home({ price: 0.5 }); assert.deepEqual(said(e), ['Cheap now · SEK 2.00/h']); assert.equal(hex(e), CHEAP); e = home({ price: 3 }); assert.deepEqual(said(e), ['Expensive now · SEK 7.00/h']); assert.equal(hex(e, 20), DEAR, 'the price and not the power');
  e.byPrice = false; assert.notEqual('#' + e.lineColour(20).getHexString(), DEAR); assert.equal(home({ price: 1, others: 1.01 }).price().level, 'normal');
  assert.equal(home({ attributes: { mean: 2 }, price: 1 }).price().level, 'low', 'the mean of the sensor'); assert.equal(home({ attributes: {}, price: 1 }).price().level, '', 'nothing to compare with');
  assert.deepEqual(said(home({ unit: 'öre/kWh', price: 50, others: 100 })), ['Cheap now · SEK 2.00/h'], 'öre and kronor are not mixed up');
});
test('a price below zero is cheap, and what it costs is below zero too', () => {
  assert.deepEqual(said(home({ price: -0.75 })), ['Cheap now · −SEK 0.50/h']); assert.equal(priceLevel(0.05, -0.1).level, 'normal'); assert.equal(priceLevel(-0.2, -0.1).level, 'low'); assert.equal(priceLevel(0, 0).level, 'low');
});
test('a home that sells is told so, and has no cost', () => {
  const view = (w, has = { sun: true }) => ({ has, grid: { w } });
  assert.deepEqual(said(home({ view: view(-600), total: 900 })), ['Sells 600 W', 'Cheap now']); assert.deepEqual(said(home({ view: view(400), total: 2900 })), ['Buys 400 W', 'Cheap now · SEK 0.40/h'], 'only what is bought, not what the sun gives');
  assert.deepEqual(said(home({ total: -600 })), ['Sells 600 W', 'Cheap now'], 'a meter that goes both ways'); assert.deepEqual(said(home({ view: view(-300, {}), total: 0 })), ['Sells 300 W', 'Cheap now']); assert.deepEqual(said(home({ view: view(null), total: 900 })), ['Cheap now'], 'the grid is not known: no guess');
});
test('a fixed or an unknown price gives no colour of price, and nothing is guessed', () => {
  for (const kind of ['fixed', 'monthly']) { const e = home({ contract: { kind, price: 1, fees: 0.5 } }); assert.equal(e.price().level, ''); assert.deepEqual(said(e), ['SEK 3.00/h'], 'the contract says it'); assert.equal(hex(e, 20), '#' + home().lineColour(20).getHexString()); }
  assert.equal(home({ price: 1, others: 1 }).price().level, '', 'the same all day');
  const silent = home({ state: 'unavailable' }); assert.equal(silent.price(), null); assert.deepEqual(said(silent), []); assert.equal(hex(silent, 20), '#' + home().lineColour(20).getHexString()); assert.deepEqual(said(home({ attributes: {}, state: 'unknown' })), []);
  assert.deepEqual(said(home({ contract: { unread: true } })), []); assert.deepEqual(said(home({ contract: { kind: 'hourly' } })), ['Cheap now'], 'without the fees no cost'); assert.deepEqual(said(home({ currency: 'EUR' })), ['Cheap now'], 'another currency is not turned into ours');
  const spot = home({ contract: null, entities: { 'sensor.price': { platform: 'nordpool' } } }); assert.deepEqual(said(spot), ['Cheap now']); assert.match(spot.rate().why, /Choose the electricity contract/); assert.deepEqual(said(home({ contract: null, entities: { 'sensor.price': { platform: 'tibber' } } })), ['Cheap now · SEK 1.00/h']);
  const e = home(); e.contract = energy.contract; e.h.callWS = () => new Promise(() => {}); assert.deepEqual([e.price().level, e.costNow()], ['', ''], 'nothing is said until the contract is known');
});
test('the legend says what the colours mean, also when there is no price to show', () => {
  const e = home(); e.flow = true; assert.match(e.legend(), /^Green = under 50 W/); e.byPrice = true; assert.match(e.legend(), /^Green = cheap/); e.mapData = true; assert.match(e.legend(), /^Green = under 50 W/);
  const s = home({ state: 'unavailable' }); s.flow = s.byPrice = true; assert.match(s.legend(), /^There is no price to compare with right now, so the colours show the power\. Green = under 50 W/);
});
test('the frame of the meter follows the price, so that a home with only the sun and a car sees a difference', () => {
  const edge = (e, on = true) => { e.byPrice = on; e.level = (e.price() || {}).level || ''; return e.meterEdge(); };
  assert.equal(edge(home({ price: 0.5 })), CHEAP); assert.equal(edge(home({ price: 3 })), DEAR); assert.equal(edge(home({ price: 3 }), false), '#ffd23d'); assert.equal(edge(home({ attributes: {}, price: 1 })), '#ffd23d', 'no price to compare with: as usual');
});
