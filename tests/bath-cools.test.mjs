/* A bath that gets colder although it is on (SPA-KOLL): the rule, which baths, what is asked of Home Assistant, and the row in Check, "Needs you" and the reminders. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://ha.example:8123/'); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
const F = '../custom_components/windowlit/www/windowlit/fn/';
const B = await import(F + 'bath-cools.js'), { default: ok, STANDARD } = await import(F + 'all-ok.js'), { addReminder, holding, readReminders } = await import(F + 'house-feed.js');

const NOW = Date.parse('2026-01-15T18:00:00Z'), MIN = 6e4, HOUR = 36e5, ID = 'climate.spa', C = { config: { unit_system: { temperature: '°C' } } }, US = { config: { unit_system: { temperature: '°F' } } };
const ago = (h) => NOW - h * HOUR, iso = (t) => new Date(t).toISOString();
/** A row, so many hours ago. x: other attributes, or { s, fresh }. */
const at = (h, water, goal = 38, { s = 'heat', fresh = false, ...x } = {}) => ({ t: ago(h), s, fresh, a: { current_temperature: water, temperature: goal, hvac_action: 'heating', ...x } });
const rule = (rows, h = C, more = {}) => B.cooling(h, ID, { [ID]: rows, ...more }, NOW, ago(12));
const hours = (x) => x && Math.round((NOW - x.since) / MIN) / 60;

// ---------- the rule ----------
test('a bath that heats slowly but gets warmer is left alone', () => {
  for (const pace of [1, 2, 3]) { const rows = []; for (let h = 8; h >= 0; h -= 0.25) rows.push(at(h, Math.floor((34 - pace * h) * 10) / 10)); assert.equal(rule(rows), null, `${pace} degrees an hour`); }
  assert.equal(rule([at(5, 30), at(4, 31), at(3, 32), at(2, 33), at(1, 34)]), null, 'whole degrees');
  assert.equal(rule([at(6, 38), at(4, 34), at(1.5, 32), at(0.5, 32.5)]), null, 'it has turned');
});
test('one that needs hours for a degree gets the time that it has shown that it needs, but not for ever', () => {
  const pool = (last) => rule([at(last + 6, 20, 28), at(last + 3, 21, 28), at(last, 22, 28)]);
  assert.equal(pool(3), null); assert.ok(pool(5)); assert.ok(rule([at(6, 33), at(5, 34), at(3, 35), at(1, 34)]), 'it climbed, and is falling now');
});
test('one that stands still, or falls, for two hours is told, and since when', () => {
  assert.equal(hours(rule([at(9, 37), at(5, 35), at(4, 34.6), at(1, 33.9)])), 5); assert.equal(hours(rule([at(9, 37), at(2, 35)])), 2, 'exactly two hours, exactly 3 degrees');
  assert.equal(rule([at(9, 37), at(1.95, 35)]), null, 'not yet'); assert.equal(rule([at(9, 37), at(5, 35.1)]), null, 'not 3 degrees');
  assert.deepEqual(rule([at(14, 34)]), { since: ago(12), more: true }, 'as far back as is known'); assert.ok(rule([at(4, 34), at(3, 34.2), at(2, 34.1), at(1, 34.2)]), 'a tenth up and down is noise');
  assert.ok(rule([at(5, 34, 38, { hvac_action: undefined })]), 'one that never says if it heats');
});
test('set higher or turned on just now is not a fault', () => {
  assert.equal(rule([at(9, 35, 36), at(1, 35, 39)]), null); assert.equal(rule([at(9, 32, 36), at(1, 32, 39)]), null, 'it was already below'); assert.ok(rule([at(9, 32, 36), at(2.5, 32, 39)]), 'but not for ever');
  assert.ok(rule([at(9, 32, 39), at(1, 32, 36)]), 'set lower is no excuse');
  assert.equal(rule([at(9, 20, 38, { s: 'off', hvac_action: 'off' }), at(1, 20)]), null); assert.equal(rule([at(9, 34), at(1.5, 34, 38, { s: 'off' }), at(1.45, 34)]), null, 'off for a moment'); assert.equal(rule([at(9, 34), at(1, 34, 38, { s: 'off' })]), null, 'off now');
});
test('a bath that saves energy or rests by its own schedule is left alone', () => {
  for (const x of [{ preset_mode: 'eco' }, { preset_mode: 'Away From Home' }, { preset_mode: 'ready_in_rest' }, { hvac_action: 'idle' }, { away_mode: 'on' }, { s: 'eco' }, { s: 'cool' }]) assert.equal(rule([at(9, 34, 38, x)]), null, JSON.stringify(x));
  for (const x of [{ preset_mode: 'ready' }, { preset_mode: 'none' }, { away_mode: 'off' }, { s: 'auto' }, { s: 'performance' }]) assert.ok(rule([at(9, 34, 38, x)]), JSON.stringify(x));
  assert.equal(rule([at(9, 34, 38, { hvac_action: 'idle' }), at(1, 34)]), null, 'the pause has just ended'); assert.ok(rule([at(9, 34), at(1, 34, 38, { hvac_action: 'defrosting' }), at(0.9, 34)]), 'a heat pump that thaws');
});
test('the lid off and somebody in the water start the two hours again, a look under the lid does not', () => {
  const lid = (...l) => ({ 'binary_sensor.lid': l.map(([h, s]) => ({ t: ago(h), s, a: {} })) }), cold = [at(9, 34)];
  assert.equal(rule(cold, C, lid([12, 'off'], [2, 'on'])), null, 'off now'); assert.equal(rule(cold, C, lid([12, 'off'], [3, 'on'], [1, 'off'])), null, 'on again an hour ago');
  assert.equal(hours(rule(cold, C, lid([12, 'off'], [4, 'on'], [2.5, 'off']))), 2.5); assert.equal(hours(rule(cold, C, lid([12, 'off'], [1, 'on'], [0.9, 'off']))), 9);
});
test('a gap in the history: a short one is nothing, after a long one nobody knows', () => {
  const gap = (from, to, s = 'unavailable') => rule([at(9, 34), { t: ago(from), s, a: {}, fresh: true }, at(to, 34, 38, { fresh: true })]);
  assert.equal(hours(gap(1, 0.9)), 9); assert.equal(gap(3, 1), null); assert.equal(gap(3, 1, 'unknown'), null); assert.equal(hours(gap(6, 3)), 3); assert.equal(rule([at(9, 34), { t: ago(0.1), s: 'unavailable', a: {} }]), null, 'silent now');
  assert.equal(rule([at(9, 34), at(3, null), at(1, 34)]), null, 'no water temperature for two hours'); assert.equal(rule([at(9, 34, null)]), null, 'no goal'); assert.equal(rule([]), null); assert.equal(rule(undefined), null);
});
test('a restart of Home Assistant: nobody knows for how long it was away', () => {
  assert.equal(rule([at(9, 34), at(1, 34, 38, { fresh: true })]), null, 'last heard eight hours before'); assert.equal(hours(rule([at(9, 34), at(1.1, 33.9), at(1, 33.9, 38, { fresh: true })])), 9, 'heard just before');
  assert.equal(hours(rule([at(9, 34), at(3, 33, 38, { fresh: true })])), 3); assert.equal(rule([at(9, 34), { t: ago(1.05), s: 'unavailable', a: { restored: true } }, at(1, 34, 38, { fresh: true })]), null);
});
test('a home in °F: 3 °C is the difference, not 3 °F', () => {
  assert.equal(rule([at(9, 99, 104)], US), null, '2.8 °C'); assert.ok(rule([at(9, 98.6, 104)], US), '3.0 °C'); assert.ok(rule([at(9, 98, 104)], US)); assert.equal(rule([at(9, 97, 104), at(1, 98, 104)], US), null, 'a degree up');
});

// ---------- which baths ----------
const home = (list, more = {}) => ({ ...C, ...more, states: Object.fromEntries(list.map(([id, state, attributes]) => [id, { entity_id: id, state, attributes, last_changed: iso(ago(9)), last_updated: iso(ago(9)) }])) });
const names = (l, more) => B.bathsOf(home(l.map(([id, friendly_name, a]) => [id, 'heat', { friendly_name, ...a }]), more)).map((b) => b.id);
test('a bath is known by its name in eleven languages', () => {
  for (const n of ['Spa Thermostat', 'Spabadet', 'Badtunna', 'Poolvärmare', 'Bubbelpool', 'Hot tub water heater', 'Jacuzzi', 'Swimming pool', 'Pool heat pump', 'Whirlpool', 'Badefass', 'Schwimmbad', 'Zwembad', 'Bubbelbad', 'Vildmarksbad', 'Svømmebasseng', 'Badestamp', 'Palju', 'Uima-allas', 'Poreallas', 'Piscine', 'Bain à remous', 'Bañera de hidromasaje', 'Piscina', 'Vasca idromassaggio', 'Basen', 'Balia']) assert.deepEqual(names([['climate.x', n]]), ['climate.x'], n);
});
test('the water heater, the heat pump and the rooms of the house are not baths', () => {
  for (const n of ['Hot water', 'Varmvattenberedare', 'Heat pump', 'Värmepump', 'Bathroom', 'Badrum', 'Badezimmer', 'Pool house', 'Poolhus', 'Poolraum', 'Spa room', 'Spa golvvärme', 'Pool sauna', 'Pool AC', 'Aquarium', 'Sparrow', 'Spare room', 'Whirlpool water heater']) assert.deepEqual(names([['climate.x', n], ['water_heater.x', n]]), [], n);
  assert.deepEqual(names([['climate.x', 'Pool', { current_humidity: 60 }]]), [], 'the air'); assert.deepEqual(names([['climate.x', 'Pool', { hvac_modes: ['off', 'heat', 'fan_only'] }]]), []); assert.deepEqual(names([['sensor.pool', 'Pool'], ['switch.spa', 'Spa']]), []);
  assert.deepEqual(names([['climate.x', 'Whirlpool']], { entities: { 'climate.x': { platform: 'whirlpool' } } }), [], 'the maker');
});
test('what is drawn as a bath is one whatever it is called, and gives it its name. The same bath told twice is one', () => {
  const h = home([['climate.x', 'heat', { friendly_name: 'Toronto' }], ['climate.hall', 'heat', { friendly_name: 'Hall' }], ['binary_sensor.lid', 'off', {}]]);
  assert.deepEqual(B.bathsOf(h, [{ type: 'hotTub', entity: 'climate.x', nameLabel: 'Hot tub' }, { type: 'dialThermostat', ent: 'climate.hall' }, { type: 'hotTub', ent: 'binary_sensor.lid' }, null]), [{ id: 'climate.x', name: 'Hot tub', beside: ['binary_sensor.lid'] }]);
  const entities = { 'climate.spa': { device_id: 'd' }, 'water_heater.spa': { device_id: 'd' } }, two = (w) => names([['climate.spa', 'Spa', { current_temperature: 36 }], ['water_heater.spa', 'Spa', { current_temperature: w }]], { entities });
  assert.deepEqual(two(36), ['climate.spa']); assert.equal(two(30).length, 2, 'two waters');
});
test('the lid and the bubbles are found on the same device, and the name of the device says nothing', () => {
  const ids = { 'climate.airjet_spa': 'AirJet Spa', 'switch.airjet_spa_filter': 'AirJet Spa Filter', 'switch.airjet_spa_bubbles': 'AirJet Spa Bubbles', 'binary_sensor.airjet_spa_x': 'AirJet Spa Cover' };
  const h = home(Object.entries(ids).map(([id, friendly_name]) => [id, 'on', { friendly_name, ...(id.startsWith('binary') ? { device_class: 'opening' } : {}) }]), { entities: Object.fromEntries(Object.keys(ids).map((id) => [id, { entity_id: id, device_id: 'd' }])), devices: { d: { name: 'AirJet Spa' } } });
  assert.deepEqual(B.bathsOf(h)[0].beside, ['switch.airjet_spa_bubbles', 'binary_sensor.airjet_spa_x']);
});

// ---------- the row, in the real list ----------
const settle = () => new Promise((r) => setTimeout(r, 5));
function check(list, { hist = {}, lang = 'en', outside = null, config = C.config, fail = false, more = {} } = {}) {
  const calls = [], h = { ...home([...list, ...(outside == null ? [] : [['weather.home', 'sunny', { temperature: outside }]])], { config, ...more }), entities: {}, devices: {}, connected: true, language: lang, connection: {}, ...more };
  h.callWS = async (m) => { calls.push(m); if (h.fail ?? fail) throw new Error('down'); return Object.fromEntries(m.entity_ids.filter((e) => hist[e]).map((e) => [e, hist[e].map((r) => ({ s: r.s, a: r.a, lu: r.t / 1000, ...(r.fresh ? {} : { lc: ago(20) / 1000 }) }))])); };
  const indoor = { innerHTML: '', querySelector: () => null, contains: () => false }, info = [], clock = { now: NOW };
  const k = { isAdmin: () => true, getAttribute: () => null, _config: outside == null ? {} : { weather: 'weather.home' }, _data: { entityList: { garageDoor: {} }, roomGroups: [], room: [], surroundings: {} }, _entRoom: () => null, _entPoint: () => null, _roomGroup: {}, _hass: h, _scen: {}, _now: () => clock.now, _moreInfo: (e) => info.push(e),
    shadowRoot: { activeElement: null, querySelector: () => null }, _readOut: async () => null };
  const m = Object.assign(Object.create(ok), { k, h, g: { ...STANDARD }, indoor, statusEl: {}, rad: { classList: { toggle() {} }, contains: () => true, querySelector: () => null, querySelectorAll: () => [] } });
  // the clock of the list is set when it starts
  const started = ok.start.call(Object.assign(Object.create(ok), { update() {}, readLimits: async () => {} }), { card: { _now: () => clock.now, _ovRow: () => { throw 0; } } }).catch(() => {});
  const look = async () => { await started; m.update(h, true); await settle(); await settle(); m.update(h, true); return m.poster.filter((p) => /^(bath|frost):/.test(p.keyName)); };
  return { m, h, k, calls, look, info, clock, html: () => indoor.innerHTML };
}
const spa = (water = 34, x = {}) => [ID, 'heat', { friendly_name: 'Spa', current_temperature: water, temperature: 38, hvac_action: 'heating', ...x }], COLD = { [ID]: [at(9, 37), at(5, 35), at(1, 34)] };

test('the row says how warm the water is, what it is set to and for how long, is not red, and opens the bath', async () => {
  const x = check([spa()], { hist: COLD }), l = await x.look(); assert.equal(l.length, 1);
  const [p] = l; assert.equal(p.text, 'Spa is getting colder'); assert.equal(p.cat, 'water 34°, set to 38° · for 5 h'); assert.equal(p.important, false); assert.equal(p.ent, ID); assert.ok(p.order <= 3, 'Needs you shows up to 3'); assert.equal(p.type, undefined, 'no door');
  assert.match(x.html(), /Spa is getting colder/); assert.doesNotMatch(x.html(), /viktig/); await x.m.click({ target: { closest: () => ({ dataset: { act: 'info', n: p.keyName } }) } }); assert.deepEqual(x.info, [ID]);
});
test('the row goes by itself when the bath gets warmer, and at once when it is turned off or stops to answer', async () => {
  const change = async (state, a) => { const x = check([spa()], { hist: COLD }); assert.equal((await x.look()).length, 1); x.clock.now += 5 * MIN; x.h.states[ID] = { ...x.h.states[ID], state, attributes: { ...x.h.states[ID].attributes, ...a }, last_updated: iso(NOW + 4 * MIN), last_changed: iso(state === 'heat' ? ago(9) : NOW + 4 * MIN) }; const n = (await x.look()).length; assert.equal(x.calls.length, 1, 'nothing more is asked'); return n; };
  assert.equal(await change('heat', { current_temperature: 34.5 }), 0); assert.equal(await change('off', {}), 0); assert.equal(await change('unavailable', { current_temperature: undefined }), 0); assert.equal(await change('heat', { current_temperature: 33.8 }), 1);
});
test('the history is asked for once in a quarter of an hour, and only when the water is 3 degrees below', async () => {
  const x = check([spa()], { hist: COLD }); for (let i = 0; i < 5; i++) await x.look(); assert.equal(x.calls.length, 1); assert.deepEqual(x.calls[0].entity_ids, [ID]); assert.equal(x.calls[0].no_attributes, false);
  x.clock.now += 14 * MIN; await x.look(); assert.equal(x.calls.length, 1); x.clock.now += MIN; await x.look(); assert.equal(x.calls.length, 2);
  for (const l of [[spa(35.1)], [spa(34, { hvac_action: 'idle' })], [spa(null)], [spa(34, { temperature: null })]]) { const y = check(l, { hist: COLD }); assert.equal((await y.look()).length, 0); assert.equal(y.calls.length, 0); }
});
test('without a history nothing is claimed, and it is asked again a quarter of an hour later', async () => {
  const x = check([spa()], { hist: COLD, fail: true }); assert.equal((await x.look()).length, 0); await x.look(); assert.equal(x.calls.length, 1);
  x.h.fail = false; x.clock.now += 15 * MIN; assert.equal((await x.look()).length, 1); assert.equal(x.calls.length, 2); assert.equal((await check([spa()], { hist: {} }).look()).length, 0, 'the recorder leaves it out');
  const t = check([spa()], { hist: COLD, more: { timeTravel: NOW } }); assert.equal((await t.look()).length, 0); assert.equal(t.calls.length, 0, 'back in time');
});
test('two baths are two rows, each from its own history', async () => {
  const pool = ['water_heater.pool', 'electric', { friendly_name: 'Pool', current_temperature: 22, temperature: 28 }], x = check([spa(), pool], { hist: { ...COLD, 'water_heater.pool': [{ ...at(9, 22, 28), s: 'electric' }] } });
  assert.deepEqual((await x.look()).map((p) => p.keyName).sort(), ['bath:climate.spa', 'bath:water_heater.pool']); assert.equal(x.calls.length, 2);
  const one = check([spa(), pool], { hist: { ...COLD, 'water_heater.pool': [at(3, 20, 28), at(1, 22, 28)].map((r) => ({ ...r, s: 'electric' })) } }); assert.deepEqual((await one.look()).map((p) => p.ent), [ID]);
});
test('a home without a bath asks nothing, and one without a thermostat fetches no code', async () => {
  const x = check([['climate.hall', 'heat', { friendly_name: 'Hall', current_temperature: 15, temperature: 21 }], ['water_heater.house', 'eco', { friendly_name: 'Hot water', current_temperature: 40, temperature: 55 }]]); assert.equal((await x.look()).length, 0); assert.equal(x.calls.length, 0);
  const y = check([['light.a', 'on', { friendly_name: 'A' }]]); await y.look(); assert.equal(y.m.askedB, undefined);
});
test('one that is off is only told when it could freeze, in °C and °F', async () => {
  const off = (water, outside, config) => check([[ID, 'off', { friendly_name: 'Spa', current_temperature: water, temperature: 38 }]], { outside, config }).look();
  const [p] = await off(4, -3); assert.equal(p.text, 'Frost risk: Spa'); assert.equal(p.important, false); assert.match(p.cat, /water 4°.*outside −3°/); assert.equal((await off(5, -3)).length, 0); assert.equal((await off(4, 0)).length, 0); assert.equal((await off(4, null)).length, 0); assert.equal((await off(null, -3)).length, 0);
  assert.equal((await off(39, 20, US.config)).length, 1); assert.equal((await off(42, 20, US.config)).length, 0);
});
test('°F in the row', async () => {
  const x = check([spa(97, { temperature: 104 })], { config: US.config, hist: { [ID]: [at(5, 98, 104), at(1, 97, 104)] } }); assert.equal((await x.look())[0].cat, 'water 97°, set to 104° · for 5 h');
});
test('hidden until tomorrow, and a reminder is not lost while the history is on its way', async () => {
  const x = check([spa()], { hist: COLD }), [p] = await x.look(), s = x.m.stamp(p, x.h); x.clock.now += 26 * HOUR; assert.notEqual(x.m.stamp(p, x.h), s, 'a bath that is still cold the next day is told again');
  const r = addReminder({}, p, 'hour', NOW); assert.ok(r[p.keyName]); const again = readReminders(JSON.stringify(r), NOW + MIN); assert.deepEqual(holding(x.h, again, []), again);
  x.h.states[ID].attributes.current_temperature = 37; assert.deepEqual(holding(x.h, again, []), {}, 'solved');
  const f = { 'frost:climate.spa': { at: NOW + HOUR, set: NOW, ent: ID } }; Object.assign(x.h.states[ID], { state: 'off' }); assert.deepEqual(holding(x.h, f, []), f); x.h.states[ID].state = 'heat'; assert.deepEqual(holding(x.h, f, []), {}, 'turned on');
});
test('the code is fetched on its own, and not with the list', async () => { const s = await readFile(new URL(F + 'all-ok.js', import.meta.url), 'utf8'); assert.doesNotMatch(s, /from "\.\/bath-cools/); assert.match(s, /import\("\.\/bath-cools\.js"\)/); });
