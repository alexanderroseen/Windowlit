// Which battery a device takes. A wrong answer sends someone to the shop for the wrong one, so what is not known must stay unknown.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
const FN = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url), FILE = new URL('battery-types.json', FN);
const { key, isCode, split, batteryFor, readBatteries, loadBatteries } = await import(new URL('battery-types.js', FN));
const raw = JSON.parse(readFileSync(FILE, 'utf8')), list = readBatteries(raw), rows = Object.entries(raw.devices).flatMap(([maker, l]) => l.map((r) => [maker, ...r]));
const D = (manufacturer, model, model_id, hw_version) => ({ manufacturer, model, model_id, hw_version }), type = (...a) => batteryFor(list, D(...a)).type, NONE = { type: '', charge: false };

test('a known model gives its battery, by number, by name and with how many it takes', () => {
  assert.equal(type('LUMI', 'lumi.sensor_motion.aq2'), 'CR2450'); assert.equal(type('Aqara', 'Motion sensor', 'RTCGQ11LM'), 'CR2450');
  assert.equal(type('Aqara', 'Motion sensor P1', 'RTCGQ14LM'), '2 × CR2450'); assert.equal(type('IKEA of Sweden', 'VALLHORN Wireless Motion Sensor'), '2 × AAA');
  assert.equal(type('SONOFF', 'Zigbee thermostatic radiator valve', 'TRVZB'), '3 × AA'); assert.equal(type('eQ-3', 'HmIP-SWSD'), '', 'a type that is not a common one is left out');
  assert.equal(type('Aqara', 'Door and window sensor', 'MCCGQ11LM'), 'CR1632', 'from the page of the maker'); assert.equal(type('SONOFF', 'SNZB-02WD'), 'CR2477');
});

test('capitals, spaces and an addition in a parenthesis make no difference', () => {
  for (const [m, x] of [['sonoff', 'snzb-03p'], [' SONOFF ', ' SNZB-03P '], ['Sonoff', 'SNZB-03P (motion sensor)'], ['SONOFF', 'Motion sensor (SNZB-03P)'], ['SONOFF', 'SNZB\u201103P (white)']]) assert.equal(type(m, x), 'CR2477', x);
  assert.equal(type('ikea of sweden', 'Tradfri  Motion Sensor'), '2 × CR2032'); assert.equal(type('IKEA of Sweden', 'TRADFRI motion sensor (white)'), '2 × CR2032');
  assert.equal(type('SONOFF', 'Motion sensor', '(SNZB-03P)'), 'CR2477'); assert.notEqual(key('Sensor 1 1'), key('Sensor 11'));
});

test('two models that look alike are never mixed up', () => {
  assert.deepEqual(['SNZB-04P', 'SNZB-04PR2', 'SNZB-04X', 'SNZB-04'].map((x) => type('SONOFF', 'Contact sensor', x)), ['CR2477', '2 × AAA', '', ''], 'the last one: the source says two things');
  assert.deepEqual(['HM-Sec-SC', 'HM-Sec-SCo', 'HM-Sec-SCx'].map((x) => type('eQ-3', x)), ['2 × LR44', 'AAA', '']);
  assert.equal(type('IKEA of Sweden', 'TRADFRI motion sensor', 'E9999'), '', 'a known name with a number we do not know'); assert.equal(type('IKEA of Sweden', 'TRADFRI motion sensor (E9999)'), '');
  assert.equal(type('SONOFF', 'SNZB-03P (Pro)'), '', 'an addition that tells models apart'); assert.equal(type('SONOFF', 'SNZB-03P (gen 2)'), ''); assert.equal(type('SONOFF', 'SNZB-03'), '');
  assert.equal(type('SONOFF', 'SNZB-03P Mini'), ''); assert.equal(type('LUMI', 'lumi.sensor_motion.aq'), ''); assert.equal(type('Some other maker', 'SNZB-03P'), '', 'the same number from someone else');
  assert.equal(type('Bosch', 'DWCII', '12309', '2.0'), 'CR123A'); assert.equal(type('Bosch', 'DWCII', '12309', '3.0'), '', 'known for one revision only'); assert.equal(type('Bosch', 'DWCII', '12309'), '');
});

test('what is unknown gives an empty text, whatever comes in', () => {
  for (const d of [D('Nobody', 'X-1000'), D('SONOFF', ''), D('', 'SNZB-03P'), D(null, null, null), {}, null, undefined, D('SONOFF', 5), D('constructor', '__proto__'), D('SONOFF', 'constructor')]) assert.deepEqual(batteryFor(list, d), NONE);
  assert.deepEqual(batteryFor(null, D('SONOFF', 'SNZB-03P')), NONE, 'before the list has come'); assert.equal(readBatteries({ format: 2 }).size, 0); assert.equal(readBatteries(null).size, 0);
  for (const x of ['Contact sensor', 'Motion Sensor', 'Smart button']) for (const m of ['Tuya', 'Ring', 'Abode', 'eWeLink']) assert.equal(type(m, x), '', `${m} ${x}: a name that fits every model`);
  assert.equal(type('Tuya', 'Door sensor', 'TS0203'), '', 'a chip, not a product'); assert.equal(type('_TZ3000_26fmupbb', 'TS0203'), 'CR2032', 'the code of the maker tells which product it is');
});

test('one that is charged is never told to get a new battery', () => {
  assert.deepEqual(batteryFor(list, D('IKEA of Sweden', 'FYRTUR block-out roller blind')), { type: '', charge: true }); assert.deepEqual(batteryFor(list, D('Ring', 'Stick Up Cam')), { type: '', charge: true });
  for (const own of ['Rechargeable', 'Laddbart', 'Li-ion', 'Li-Po pack', '18650']) assert.deepEqual(batteryFor(list, D('SONOFF', 'SNZB-03P'), own), { type: '', charge: true }, own);
  assert.deepEqual(batteryFor(list, D('SONOFF', 'SNZB-03P'), 'Irreplaceable'), NONE); for (const [maker, , t, n] of rows) assert.equal(!t, n === 0, maker);
});

test('what Home Assistant says itself goes before the list, and silence from it does not', () => {
  assert.deepEqual(batteryFor(list, D('SONOFF', 'SNZB-03P'), '2 × AAA'), { type: '2 × AAA', charge: false }); assert.equal(batteryFor(list, D('Ring', 'Stick Up Cam'), 'CR2').type, 'CR2');
  assert.equal(batteryFor(null, D('Nobody', 'X'), 'CR2032').type, 'CR2032'); for (const own of ['', null, 'unknown', 'MANUAL', 'Other', ' ']) assert.equal(batteryFor(list, D('SONOFF', 'SNZB-03P'), own).type, 'CR2477', String(own));
});

test('every row has a source, every source an address, and no key stands twice', () => {
  assert.ok(rows.length > 300); for (const s of raw.sources) { assert.match(s.url, /^https:\/\//); assert.ok(s.name && /^\d{4}-\d\d-\d\d$/.test(s.date)); } assert.equal(raw.sources[0].license, 'MIT'); assert.match(raw.sources[0].url, /[0-9a-f]{40}/);
  for (const [maker, source, t, n, keys] of rows) { assert.ok(raw.sources[source], maker); assert.ok(Number.isInteger(n) && n >= 0 && n <= 8 && keys.length, maker); assert.match(t, /^(|AAA?|[CDN]|9V|A23|2CR5|LR44|(CR|ER|LS)\d{1,5}A?)$/, maker); }
  for (const [maker, l] of Object.entries(raw.devices)) { const all = l.flatMap((r) => r[3]); assert.equal(new Set(all).size, all.length, maker); assert.equal(maker, key(maker)); for (const k of all) assert.equal(k, key(k)); }
  assert.match(readFileSync(new URL('../THIRD-PARTY.md', import.meta.url), 'utf8'), /Battery Notes library[\s\S]*Andrew Jackson/);
});

test('the file is small, and is fetched once and first when asked for', async () => {
  assert.ok(statSync(FILE).size <= 60 * 1024, 'at most 60 kB'); const real = globalThis.fetch; let n = 0, ok = false;
  try {
    globalThis.fetch = async (u) => { n++; assert.match(String(u), /battery-types\.json/); return { ok, status: 404, json: async () => raw }; };
    assert.equal(n, 0); await assert.rejects(loadBatteries()); ok = true; const [a, b] = await Promise.all([loadBatteries(), loadBatteries()]); assert.equal(n, 2, 'a failure is tried again, a success is not'); assert.equal(a, b); assert.equal(a.size, list.size);
  } finally { globalThis.fetch = real; }
});

test('a number is told from a word, a version and a measure', () => {
  for (const x of ['RTCGQ11LM', 'HmIP-SWDO', 'lumi.weather', '9290012607', 'E1745']) assert.ok(isCode(x), x); for (const x of ['Contact sensor', 'v1.5', '2nd', 'gen3', '868MHz', 'Bot', '8195', '']) assert.ok(!isCode(x), x);
  assert.equal(split('Motion sensor (RTCGQ11LM)').number, 'rtcgq11lm'); assert.equal(split('TRV602 (_TZE200_rtrmfadk)').number, '');
});
