// Care: a smoke alarm showed 60 % and had been silent for two weeks. Nothing here may let that happen unseen again.
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { page, home as house, later, ticks, clean } from './dashboard-page.mjs';
const FN = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url), get = (f) => import(FN.href + f);
const C = await get('dashboard-care.js'), S = await get('dashboard-state.js'), M = await get('dashboard-more.js');
afterEach(clean);

const NOW = new Date(2026, 11, 23, 16, 20).getTime(), H = 36e5, ago = (h) => new Date(NOW - h * H).toISOString(), P = { device_class: 'battery', unit_of_measurement: '%' };
// devices: { id: { name, area, ents: { entity: [state, attributes, hours since it changed, registry] }, ...device } }. Something else has been running for a month, so times are not those of a restart.
function home(devices, { config, loose = {} } = {}) {
  const h = { connected: true, language: 'en', locale: { language: 'en', time_format: '24' }, states: {}, entities: {}, devices: {}, areas: { garage: { name: 'Garage' }, hall: { name: 'Hall' } }, ...(config ? { config } : {}) };
  const put = (e, [state, attributes = {}, hours = 1]) => { h.states[e] = { entity_id: e, state, attributes, last_changed: ago(hours), last_updated: ago(hours) }; };
  put('sun.sun', ['up', {}, 700]);
  for (const [id, { ents, area, ...d }] of Object.entries(devices)) { h.devices[id] = { id, area_id: area, ...d }; for (const [e, v] of Object.entries(ents)) { put(e, v); h.entities[e] = { entity_id: e, device_id: id, ...v[3] }; } }
  for (const [e, v] of Object.entries(loose)) put(e, v);
  return h;
}
const care = (h, c, heard) => C.careNow(h, C.careThings(h, c), NOW, heard), names = (l) => l.map((r) => r.name);
const smoke = (state, battery, hours = 1, seen) => ({ name: 'Smoke alarm', area: 'garage', ents: { 'binary_sensor.smoke': [state, { device_class: 'smoke', friendly_name: 'Smoke alarm' }, hours], 'sensor.smoke_battery': [battery, P, hours], ...(seen === undefined ? {} : { 'sensor.smoke_last_seen': [ago(seen), { device_class: 'timestamp' }, seen] }) } });
const remote = (battery, o = {}) => ({ name: 'Remote', area: 'hall', ents: { 'sensor.remote_battery': [battery, P], 'sensor.remote_link': ['80', {}] }, ...o });

test('silent with a high battery value is a fault: when the alarm is gone but the battery still says 60 %, and when nothing says it is gone', () => {
  const half = smoke('unavailable', '60', 14 * 24); half.ents['sensor.smoke_battery'][2] = 15 * 24;
  let n = care(home({ a: half })); assert.equal(n.count, 1); assert.equal(n.battery.length, 0);
  assert.deepEqual([n.silent[0].name, n.silent[0].room, n.silent[0].what, n.silent[0].when, n.silent[0].guard], ['Smoke alarm', 'Garage', 'Try a new battery, then test it', 'No answer since 9 Dec 16:20', true]);
  n = care(home({ a: smoke('off', '60', 14 * 24, 14 * 24) })); assert.equal(n.silent[0].when, 'Last answered 9 Dec 16:20', 'it shows "off" and 60 %, but was last heard from two weeks ago');
  assert.equal(care(home({ a: smoke('off', '60', 14 * 24, 5) })).count, 0, 'an alarm that has not changed for two weeks but was heard from today is fine');
  assert.equal(care(home({ a: smoke('unavailable', '60', 0.01) })).count, 1, 'a warner is told at once');
  assert.equal(care(home({ a: { name: 'Sensor', ents: { 'sensor.x': ['4', {}, 300], 'sensor.x_battery': ['90', P, 300], 'sensor.x_last_seen': [ago(300), { device_class: 'timestamp' }] } } })).silent.length, 1, 'any battery device with a time that old');
});

test('a low battery: by number, by a yes or no, with its type, the emptiest first', () => {
  const n = care(home({ a: remote('9'), b: { name: 'Button', ents: { 'binary_sensor.b_battery': ['on', { device_class: 'battery' }], 'sensor.b_battery_type': ['CR2032', {}, 9, { translation_key: 'battery_type' }] } }, c: { name: 'Fine', ents: { 'sensor.fine_battery': ['40', P] } }, d: { name: 'Leak', ents: { 'binary_sensor.leak': ['off', { device_class: 'moisture' }], 'sensor.leak_battery': ['14', { ...P, battery_type: 'AAA', battery_quantity: 2 }] } } }));
  assert.deepEqual(names(n.battery), ['Leak', 'Button', 'Remote'], 'the leak sensor first though it has the most left'); assert.deepEqual(n.battery.map((r) => [r.what, r.facts, r.type]), [['Replace the battery, then test it', '14 % left', '2 × AAA'], ['Replace the battery', '', 'CR2032'], ['Replace the battery', '9 % left', '']]);
  assert.equal(n.battery[2].when, 'Last answered 15:20'); assert.equal(care(home({ a: remote('19') })).count, 0); assert.equal(care(home({ a: remote('19') }), { battery: 20 }).count, 1, 'the limit in the setting');
  assert.equal(C.batteryType(home({ a: { ents: { 'sensor.z': ['5', { ...P, battery_size: 'AA', battery_quantity: 1 }] } } }), ['sensor.z']), 'AA');
});

test('an unknown value is neither flat nor fine, and is told by name', () => {
  for (const s of ['unknown', 'unavailable', 'abc', '']) { const h = home({ a: remote(s) }), n = care(h); assert.equal(n.count, 0, s); assert.deepEqual(names(n.unknown), ['Remote'], s); assert.match(C.careHtml(h, n, 0, NOW), /Has not said how much battery is left: Remote/); }
  const all = (hours) => care(home({ a: { name: 'Knob', ents: { 'sensor.k_battery': ['unknown', P, hours], 'sensor.k_link': ['unknown', {}, hours] } } }));
  assert.equal(all(5).count, 0, 'after a restart it may not have spoken yet'); assert.equal(all(30).silent.length, 1, 'more than a day without a word'); assert.equal(care(home({ a: smoke('unknown', 'unknown', 5) })).silent.length, 1);
});

test('an empty list says that nothing needs doing and when all was checked; while starting or without contact it promises nothing', () => {
  const h = home({ a: smoke('off', '80'), b: remote('70') }), n = care(h), x = C.careHtml(h, n, 0, NOW); assert.equal(n.count, 0); assert.match(x, /Nothing needs doing/); assert.match(x, /Everything checked 16:20/); assert.ok(!x.includes('<section'));
  const s = home({ a: smoke('unavailable', '80') }, { config: { state: 'STARTING' } }), y = C.careHtml(s, care(s), 0, NOW); assert.match(y, /Home Assistant is starting/); assert.ok(!/Nothing needs|checked/i.test(y));
  const lost = C.careHtml(h, n, NOW - H, NOW); assert.match(lost, /No connection. Last known 15:20/); assert.match(lost, /Everything checked 15:20/, 'the time of the last contact, not now');
  assert.deepEqual(C.careThings(home({})), []);
});

test('phones, tablets, services, robots and cars are left out; a doorbell in Swedish is not a watch', () => {
  const dead = (e, name, o = {}) => ({ name, ents: { [e]: ['unavailable', {}, 99, o.reg], [e + '_battery']: ['3', P, 99, o.reg] }, ...o });
  assert.equal(care(home({ a: dead('sensor.p', 'Alex', { reg: { platform: 'mobile_app' } }), b: dead('sensor.q', 'Hallway iPad'), c: dead('sensor.r', 'Wall', { model: 'Galaxy Tab A9' }), d: dead('sensor.s', 'Forecast', { entry_type: 'service' }), e: { name: 'Router client', ents: { 'device_tracker.x': ['unavailable', {}, 99] } } })).count, 0);
  assert.deepEqual(names(care(home({ a: remote('5', { name: 'Dörrklockan' }), b: { name: 'Robot', ents: { 'vacuum.v': ['cleaning'], 'sensor.v_battery': ['8', P] } }, c: { name: 'Volvo', ents: { 'lock.car': ['locked'], 'device_tracker.car': ['home'], 'sensor.car_battery': ['9', P] } } })).battery), ['Dörrklockan']);
  assert.equal(care(home({ a: { name: 'Hidden', ents: { 'sensor.h': ['unavailable', {}, 99, { hidden: true }] } } })).count, 0);
});

test('filters and brushes: per cent, hours and yes or no, one row for each part, and used time is not time left', () => {
  const n = care(home({ v: { name: 'Robot', area: 'hall', ents: { 'vacuum.v': ['docked'], 'sensor.v_main_brush_left': ['4', { unit_of_measurement: '%' }], 'sensor.v_main_brush_time_left': ['9', { unit_of_measurement: 'h' }], 'sensor.v_filter_time_left': ['7200', { unit_of_measurement: 's' }], 'sensor.v_side_brush_left': ['80', { unit_of_measurement: '%' }], 'sensor.v_filter_hours_used': ['5', { unit_of_measurement: 'h' }] } },
    p: { name: 'Purifier', ents: { 'fan.p': ['on'], 'binary_sensor.p_byt': ['on', { device_class: 'problem' }, 1, { translation_key: 'filter_replacement' }] } }, g: { name: 'DNS', ents: { 'sensor.filters_total': ['3', { unit_of_measurement: '%' }], 'switch.filter': ['on'] } } }));
  assert.deepEqual(n.parts.map((r) => [r.name, r.what, r.facts]), [['Purifier', 'Clean or replace the filter', ''], ['Robot', 'Clean or replace the filter', '2 h left'], ['Robot', 'Clean or replace the brush', '4 % left']]); assert.equal(n.count, 3);
});

test('after a restart the time is asked for, and never made up', async () => {
  const h = home({ a: smoke('unavailable', '60', 2) }, { loose: Object.fromEntries([1, 2, 3, 4, 5].map((i) => ['sensor.s' + i, ['1', {}, 2]])) }); delete h.states['sun.sun'];
  const n = care(h); assert.equal(n.silent[0].when, 'Not known when it last answered'); assert.equal(n.silent[0].ask, true);
  const at = (d) => (NOW - d * 24 * H) / 1000, ask = (rows) => C.askHeard({ callWS: async () => ({ 'binary_sensor.smoke': rows }) }, ['binary_sensor.smoke'], NOW);
  assert.equal(care(h, {}, await ask([{ s: 'off', lu: at(20) }, { s: 'unavailable', lu: at(14) }, { s: 'unknown', lu: at(1) }])).silent[0].when, 'Last answered 9 Dec 16:20');
  assert.equal(care(h, {}, await ask([{ s: 'unavailable', lu: at(10) }])).silent[0].when, 'No answer since 13 Dec 16:20, or longer'); assert.equal((await ask([])).size, 0);
});

test('warners without a device, and one that has gone from Home Assistant, are told too', () => {
  const h = home({}, { loose: { 'binary_sensor.gas': ['unavailable', { device_class: 'gas', friendly_name: 'Gas' }], 'lock.back': ['unavailable', { friendly_name: 'Back door' }] } }); h.states['lock.back'].gone = true;
  assert.deepEqual(care(h).silent.map((r) => [r.name, r.what, r.when]), [['Back door', 'Not in Home Assistant', ''], ['Gas', 'Check that it has power', 'No answer since 15:20']]);
});

test('Home tells about a warner or a lock with a flat battery before all is quiet, and about one that has only stopped reporting', () => {
  const now = (d, c = {}) => S.homeNow(home(d), c, { now: NOW }), weak = now({ a: smoke('off', '8'), b: remote('3') });
  assert.equal(weak.tone, 'todo'); assert.equal(weak.title, 'Replace battery: Smoke alarm'); assert.deepEqual(weak.urgent.map((r) => [r.name, r.text]), [['Smoke alarm', 'Replace the battery · 8 % left']], 'the remote is not a matter for the top');
  const old = now({ a: smoke('off', '60', 14 * 24, 14 * 24) }); assert.equal(old.title, 'Smoke alarm is not responding'); assert.equal(old.urgent[0].text, 'No answer since 9 Dec 16:20'); assert.equal(old.urgent[0].button, null);
  const both = now({ a: smoke('unavailable', '8') }); assert.equal(both.urgent.length, 1, 'said once'); assert.equal(now({ a: smoke('on', '60', 1, 14 * 24) }).urgent[0].id, 'alarm', 'one that rings is not silent');
  const lock = { name: 'Front door', ents: { 'lock.f': ['locked', {}, 90], 'sensor.f_battery': ['50', P, 90], 'sensor.f_last_seen': [ago(90), { device_class: 'timestamp' }] } }, l = now({ a: lock }); assert.equal(l.tone, 'silent'); assert.ok(!l.calm.some((r) => r.id === 'locks'), 'an old "locked" is not a promise');
  const few = new S.Few({}), h = home({ a: smoke('off', '60', 5, 14 * 24), b: { name: 'Leak', ents: { 'binary_sensor.leak': ['off', { device_class: 'moisture' }], 'binary_sensor.leak_battery': ['on', { device_class: 'battery' }] } } }), r = S.homeNow(few.take(h, NOW).h, {}, { now: NOW }); assert.deepEqual(r.urgent.map((x) => x.name.replace('binary sensor.', '')).length, 2, 'the few states the card reads are enough for it');
});

// Assignment 54: with a real home the row said 69 to do in red. Most were players that were off, and entries nobody had heard from for months.
const D20 = 20 * 24, rowOf = (h, state, c = {}) => { const r = M.groupsOf(h, { groups: [{ title: 'T', rows: [{ state }] }], ...c })[0].rows[0]; return { ...M.stateOf(h, r, NOW), r }; };
const tv = (o = {}) => ({ name: 'TV', area: 'hall', ents: { 'media_player.tv': ['unavailable', {}, 5, { platform: 'samsungtv' }], 'remote.tv': ['unavailable', {}, 5, { platform: 'samsungtv' }] }, ...o }), cast = { name: 'Old Chromecast', area: 'hall', ents: { 'media_player.old': ['unavailable', {}, 90 * 24, { platform: 'cast' }] } };
const plain = (hours, o = {}) => ({ name: 'Thermometer', area: 'hall', ents: { 'sensor.t': ['unavailable', {}, hours, { platform: 'mqtt' }], 'sensor.t_battery': ['unavailable', P, hours, { platform: 'mqtt' }] }, ...o });

test('a TV that is off and an old Chromecast are not silent, by domain alone; one with something else on it is', () => {
  const h = home({ a: tv(), b: cast, c: { name: 'Speaker', ents: { 'media_player.s': ['unavailable', {}, 5], 'button.s_favourite': ['unavailable', {}, 5] } } }), n = care(h); assert.deepEqual([n.count, n.long.length, n.checked], [0, 0, 0]);
  assert.equal(rowOf(home({ a: tv(), b: smoke('off', '80') }), 'devices').value, 'All are responding'); assert.equal(rowOf(home({ a: tv(), b: smoke('off', '80') }), 'care').value, 'Nothing right now');
  assert.deepEqual(names(care(home({ a: { name: 'Soundbar', ents: { 'media_player.s': ['unavailable', {}, 5], 'sensor.s_power': ['unavailable', {}, 5] } } })).silent), ['Soundbar'], 'a player that also measures');
  assert.deepEqual(names(care(home({ a: { name: 'Zigbee lamp named Chromecast TV', ents: { 'light.x': ['unavailable', {}, 5, { platform: 'cast' }] } } })).silent).length, 1, 'neither the name nor the integration decides');
});

test('silent for 20 days: a smoke alarm, a leak sensor and a lock are counted and red, an ordinary sensor lies under "Gone for a long time"', () => {
  for (const [e, a] of [['binary_sensor.x', { device_class: 'smoke' }], ['binary_sensor.x', { device_class: 'moisture' }], ['lock.x', {}]]) { const h = home({ a: { name: 'Guard', ents: { [e]: ['unavailable', a, D20] } } }), n = care(h); assert.deepEqual([n.count, n.silent.length, n.long.length, n.urgent], [1, 1, 0, true]); assert.equal(rowOf(h, 'care').alert, true); }
  const h = home({ a: plain(D20), b: smoke('off', '80') }), n = care(h); assert.deepEqual([n.count, n.silent.length, n.urgent], [0, 0, false]); assert.deepEqual(names(n.long), ['Thermometer']); const r = rowOf(h, 'care'); assert.equal(r.value, 'Nothing right now'); assert.ok(!r.alert);
  const x = C.careHtml(h, n, 0, NOW), y = C.careHtml(h, n, 0, NOW, {}, true); assert.match(x, /Nothing needs doing/); assert.match(x, /aria-expanded="false".*Gone for a long time <span>1</); assert.ok(!x.includes('Thermometer')); assert.match(y, /aria-expanded="true"/); assert.match(y, /Thermometer.*No answer since 3 Dec 16:20/); assert.ok(!y.includes('Try a new battery'));
  const edge = (d) => care(home({ a: plain(d * 24) })); assert.equal(edge(13.9).count, 1); assert.equal(edge(14.1).count, 0);
});

test('after a restart nobody knows since when: not counted until the recorder has told, and a smoke alarm always is', async () => {
  const h = home({ a: plain(2), b: smoke('unavailable', '60', 2) }, { loose: Object.fromEntries([1, 2, 3, 4, 5].map((i) => ['sensor.s' + i, ['1', {}, 2]])) }); delete h.states['sun.sun'];
  let n = care(h); assert.deepEqual([names(n.silent), names(n.long)], [['Smoke alarm'], ['Thermometer']]); const told = (at, least = false) => new Map([['sensor.t_battery', { at: NOW - at * 24 * H, least }]]);
  n = care(h, {}, told(3)); assert.deepEqual(names(n.silent), ['Smoke alarm', 'Thermometer']); assert.equal(n.long.length, 0); assert.equal(care(h, {}, told(15)).long.length, 1); assert.equal(care(h, {}, told(10, true)).long.length, 1, 'silent for as long as the recorder remembers');
});

test('the row is red only for a warner or a lock, silent or with a flat battery', () => {
  const red = (d) => !!rowOf(home(d), 'care').alert; assert.equal(red({ a: plain(5), b: remote('3') }), false); assert.equal(rowOf(home({ a: plain(5), b: remote('3') }), 'care').value, '2 to do');
  assert.equal(red({ a: smoke('off', '8') }), true); assert.equal(red({ a: { name: 'Lock', ents: { 'lock.f': ['locked'], 'sensor.f_battery': ['5', P] } } }), true); assert.equal(red({ a: smoke('off', '80') }), false);
  const h = home({ a: plain(5), b: smoke('off', '80') }), g = M.groupsOf(h, { groups: [{ title: 'House', rows: [{ name: 'X', path: 'x' }] }, { title: 'Technology', rows: [{ state: 'care' }] }] }); assert.deepEqual(M.orderOf(h, g, NOW), [0, 1], 'and only then does its group go first'); assert.ok(!M.moreHtml(h, g, 0, NOW).includes('mark'));
});

test('one thing in several integrations is told once, and two things from one integration are two', () => {
  const at = (p, e, state = 'unavailable', hours = 5) => ({ [e]: [state, {}, hours, { platform: p }] }), both = (a, b) => care(home({ a: { name: 'Lamp', area: 'hall', ...a }, b: { name: 'Lamp', area: 'hall', ...b } }));
  assert.equal(both({ ents: at('hue', 'light.a') }, { ents: at('matter', 'light.b') }).count, 1, 'the same name in the same room'); assert.equal(both({ ents: at('mqtt', 'light.a') }, { ents: at('mqtt', 'light.b') }).count, 2); assert.equal(both({ ents: at('hue', 'light.a') }, { area: 'garage', ents: at('matter', 'light.b') }).count, 2, 'two rooms');
  const mac = { connections: [['mac', '02:00:00:00:11:AA']] }; assert.equal(both({ ...mac, ents: at('hue', 'light.a') }, { name: 'Other', area: 'garage', identifiers: [['matter', 'x_0200000011aa']], ents: at('matter', 'light.b') }).count, 1, 'the same address');
  let n = both({ ents: at('hue', 'light.a', 'unavailable', D20) }, { ents: at('matter', 'light.b') }); assert.deepEqual([n.silent.length, n.long.length], [1, 0]);
  n = both({ ents: at('hue', 'light.a') }, { ents: { ...at('matter', 'light.b', 'on'), 'sensor.b_battery': ['4', P, 1, { platform: 'matter' }] } }); assert.deepEqual([n.silent.length, n.battery.length], [0, 1], 'it answers, and wants a battery');
  n = both({ ents: { 'lock.a': ['unavailable', {}, D20, { platform: 'august' }] } }, { ents: { ...at('matter', 'sensor.b', '1'), 'sensor.b_battery': ['4', P, 1, { platform: 'matter' }] } }); assert.deepEqual([n.count, n.urgent, n.silent.length], [1, true, 1], 'a silent lock is never the one that goes');
});

test('Care and Devices never say different things: the same devices, the same count, whatever the setting counts', () => {
  const h = home({ a: tv(), b: cast, c: plain(5), d: plain(D20, { name: 'Old', ents: { 'sensor.old': ['unavailable', {}, D20] } }), e: smoke('unavailable', '60', D20) }, { loose: { 'sensor.count': ['8', { friendly_name: 'Zigbee' }] } }), n = care(h);
  for (const c of [{}, { silent: 'sensor.count' }]) { assert.equal(rowOf(h, 'devices', c).value, n.silent.length + ' not responding'); assert.equal(rowOf(h, 'care', c).value, n.count + ' to do'); } assert.equal(n.silent.length, 2);
  const row = rowOf(h, 'devices').r, x = M.listHtml(h, row, 0, NOW); assert.match(x, /Smoke alarm.*Not responding.*Old.*Gone for a long time/); assert.ok(!/TV|Chromecast/.test(x));
  assert.equal(rowOf(home({ a: { name: 'Old', ents: { 'sensor.old': ['unavailable', {}, D20] } } }), 'devices').value, '1 gone for a long time');
});

const push = history.pushState; history.pushState = (s, t, url = location.pathname + location.hash) => { push(s, t, url); };   // an open sheet has an entry without an address
const GROUPS = [{ title: 'House', rows: [{ name: 'Doors', state: 'security' }] }, { title: 'Everyday', rows: [{ name: 'Robot', entity: 'vacuum.v' }] }, { title: 'Technology', rows: [{ state: 'care' }] }];
const heads = (k) => k.shadowRoot.querySelectorAll('.mer .all h2').map((e) => e.textContent), at = (k, n) => k.shadowRoot.querySelectorAll('.mer .all .r').find((b) => b.textContent.includes(n));
const SMOKE = (s) => ({ 'binary_sensor.smoke': [s, { device_class: 'smoke', friendly_name: 'Smoke alarm' }] }), START = { 'vacuum.v': ['docked', { friendly_name: 'Robot' }], ...SMOKE('off') };

test('More: a row that needs something is marked in words and its group comes first, settled when the view is opened and not after', async () => {
  const k = await page(house(START), { groups: GROUPS }, '#more'); assert.deepEqual(heads(k), ['House', 'Everyday', 'Technology', 'This screen']); assert.equal(k.$('.mark'), null); assert.match(at(k, 'Care').textContent, /Nothing right now/);
  await k.next(later(k.hass, { 'vacuum.v': ['error', { friendly_name: 'Robot' }] })); assert.deepEqual(heads(k), ['House', 'Everyday', 'Technology', 'This screen'], 'not under the finger'); assert.equal(at(k, 'Robot').querySelector('.mark').textContent, 'error');
  k.go('home'); await ticks(); k.go('more'); await ticks(); assert.deepEqual(heads(k), ['Everyday', 'House', 'Technology', 'This screen']);
  await k.next(later(k.hass, { 'vacuum.v': ['docked', { friendly_name: 'Robot' }], ...SMOKE('unavailable') })); assert.deepEqual(heads(k), ['Everyday', 'House', 'Technology', 'This screen']); assert.match(at(k, 'Care').querySelector('.mark').textContent, /1 to do/);
  k.go('home'); await ticks(); k.go('more'); await ticks(); assert.deepEqual(heads(k), ['House', 'Technology', 'Everyday', 'This screen']);
});

test('Care opens as a view of its own, follows what happens, and closes with its button, with Back and with the menu', async () => {
  const k = await page(house({ ...START, ...SMOKE('unavailable') }), { groups: GROUPS }, '#more'), v = k._views.more, el = k.$('.mer .care'); let asked = ''; k.more = (e) => { asked = e; };
  at(k, 'Care').click(); assert.equal(el.hidden, false); assert.equal(k.$('.mer .all').hidden, true); assert.match(el.textContent, /Care.*1 to do.*Not responding 1.*Smoke alarm/); assert.equal(k.shadowRoot.activeElement, el.querySelector('[data-back]')); assert.ok(k._sheet(), 'the card knows that Back closes it');
  el.querySelector('[data-c]').click(); assert.equal(asked, 'binary_sensor.smoke'); assert.equal(el.hidden, false, 'still there behind the box of Home Assistant');
  await k.next(later(k.hass, SMOKE('off'))); assert.match(el.textContent, /Nothing needs doing/);
  el.querySelector('[data-back]').click(); assert.equal(el.hidden, true); assert.equal(k.$('.mer .all').hidden, false); assert.equal(k.shadowRoot.activeElement, at(k, 'Care'));
  at(k, 'Care').click(); k._sheet()(); assert.equal(el.hidden, true); at(k, 'Care').click(); k.go('more'); assert.equal(v.care.open, false); at(k, 'Care').click(); k.go('home'); await ticks(); assert.equal(v.care.open, false);
});

test('Gone for a long time folds out and in, with the keyboard focus left where it was, and is folded again next time', async () => {
  const old = { ...house({ ...START }), devices: { a: { id: 'a', name: 'Thermometer' } } }; old.states['sensor.t'] = { entity_id: 'sensor.t', state: 'unavailable', attributes: {}, last_changed: new Date(Date.now() - 20 * 864e5).toISOString() }; old.entities = { ...old.entities, 'sensor.t': { entity_id: 'sensor.t', device_id: 'a' } };
  const k = await page(old, { groups: GROUPS }, '#more'), el = k.$('.mer .care'), fold = () => el.querySelector('[data-long]'); at(k, 'Care').click(); assert.equal(fold().getAttribute('aria-expanded'), 'false'); assert.ok(!el.textContent.includes('Thermometer'));
  fold().focus(); fold().click(); assert.equal(fold().getAttribute('aria-expanded'), 'true'); assert.match(el.textContent, /Thermometer/); assert.equal(k.shadowRoot.activeElement, fold()); fold().click(); assert.ok(!el.textContent.includes('Thermometer')); fold().click(); el.querySelector('[data-back]').click(); at(k, 'Care').click(); assert.equal(fold().getAttribute('aria-expanded'), 'false');
});

test('what the recorder says reaches the row in More too, without Care having been opened, and is asked for once', async () => {
  const ago = (d) => new Date(Date.now() - d * 864e5).toISOString(), asked = [], h = { ...house({ ...START }), devices: { p: { id: 'p', name: 'Plug' } }, callWS: async (m) => { if (m.type !== 'history/history_during_period') throw { code: 'unknown_command' }; asked.push(m); return { 'sensor.plug': [{ s: '4', lu: Date.now() / 1000 - 5 * 86400 }, { s: 'unavailable', lu: Date.now() / 1000 - 3 * 86400 }] }; } };
  h.entities = { ...h.entities, 'sensor.plug': { entity_id: 'sensor.plug', device_id: 'p' } }; h.states['sensor.plug'] = { entity_id: 'sensor.plug', state: 'unavailable', attributes: {} }; for (const i of [1, 2, 3, 4, 5]) h.states['sensor.r' + i] = { entity_id: 'sensor.r' + i, state: '1', attributes: {} };
  for (const e in h.states) h.states[e] = { ...h.states[e], last_changed: ago(0.1), last_updated: ago(0.1) };   // Home Assistant was restarted two hours ago
  const k = await page(h, { groups: GROUPS }, '#more'); await ticks(); await ticks(); assert.match(at(k, 'Care').textContent, /1 to do/); assert.equal(at(k, 'Care').querySelector('.mark'), null, 'a plug is not red'); assert.equal(asked.length, 1); assert.deepEqual(asked[0].entity_ids, ['sensor.plug']);
  const then = later(k.hass, { 'vacuum.v': ['cleaning', { friendly_name: 'Robot' }] }); then.states['vacuum.v'] = { ...then.states['vacuum.v'], last_changed: ago(0), last_updated: ago(0) };   // changed now, not at the fixed time of the page tests: nothing is older than the restart
  await k.next(then); await ticks(); assert.equal(asked.length, 1); at(k, 'Care').click(); assert.match(k.$('.mer .care').textContent, /Plug.*Last answered/); assert.equal(asked.length, 1);
});

test('while the view is open the rows keep their places, new ones come last, and names are escaped', () => {
  const r = (id, guard = false) => ({ id, guard }); assert.deepEqual(C.keep([r('n'), r('b'), r('a'), r('g', true)], ['a', 'b']).map((x) => x.id), ['g', 'a', 'b', 'n']);
  const h = home({ a: remote('3', { name: '<img src=x>', area: 'hall' }) }); assert.ok(!C.careHtml(h, care(h), 0, NOW).includes('<img'));
});

// The quickest of several rounds: what the code needs. The mean also measures the first round and whatever else the computer was doing.
// A computer that is busy all the time gets more rounds, for 20 s at most. Code that needs longer than the limit never gets under it, however many rounds it has.
const quickest = (f, rounds, limit, time = 20000) => { let best = Infinity; const end = performance.now() + time; for (let i = 0; i < rounds || (best >= limit && performance.now() < end); i++) { const a = performance.now(); f(); best = Math.min(best, performance.now() - a); } return best; };
test('the time of a piece of code is that of its quickest round', () => { let n = 0; const slow = () => { const end = performance.now() + (n++ % 3 === 1 ? 1 : 30); while (performance.now() < end); }; const ms = quickest(slow, 6, 25); assert.ok(ms >= 1 && ms < 25, String(ms)); });
test('a computer that is busy for the first ten rounds gets more, and slow code is still found', () => { let n = 0; const wait = (ms) => { const end = performance.now() + ms; while (performance.now() < end); }; assert.ok(quickest(() => wait(n++ < 10 ? 30 : 1), 8, 25) < 25); assert.ok(quickest(() => wait(30), 3, 25, 300) >= 30); });
test('3 000 entities: planned and worked out quickly', () => {
  const d = {}; for (let i = 0; i < 300; i++) d['d' + i] = { name: 'D' + i, ents: Object.fromEntries(Array.from({ length: 10 }, (x, j) => [`sensor.d${i}_${j}`, [i % 9 ? '4' : 'unavailable', j ? {} : P, 99]])) };
  const h = home(d); assert.ok(quickest(() => C.careThings(h, {}), 8, 60) < 60, 'once a minute'); const l = C.careThings(h, {}); assert.ok(quickest(() => C.careNow(h, l, NOW, null, false), 20, 20) < 20, 'at a change'); assert.equal(C.careNow(h, l, NOW, null, false).count, C.careNow(h, l, NOW).count); assert.equal(C.careNow(h, l, NOW).silent.length, 34);
});

test('the battery is named from the list when Home Assistant does not say, and one that is charged gets no battery to buy', async () => {
  const { readBatteries } = await get('battery-types.js'), { readFileSync } = await import('node:fs'), list = readBatteries(JSON.parse(readFileSync(new URL('battery-types.json', FN), 'utf8')));
  const door = { manufacturer: 'SONOFF', model: 'Contact sensor', model_id: 'SNZB-04P' }, camera = { manufacturer: 'Ring', model: 'Stick Up Cam' }, now = (d, l = list) => { const h = home({ a: d }); return C.careNow(h, C.careThings(h), NOW, null, true, l); };
  assert.equal(now(remote('5', door)).battery[0].type, 'CR2477'); assert.equal(now(remote('5', door), null).battery[0].type, '', 'before the list has come'); assert.equal(now(remote('5', { ...door, model_id: 'SNZB-04X' })).battery[0].type, '');
  const told = remote('5', door), both = (d) => now(d).battery.map((r) => [r.what, r.type]); told.ents['sensor.remote_battery_type'] = ['2 × AAA', {}]; assert.deepEqual(both(told), [['Replace the battery', '2 × AAA']], 'what Home Assistant says goes first');
  assert.deepEqual(both(remote('5', camera)), [['Charge the battery', '']]); told.ents['sensor.remote_battery_type'] = ['Rechargeable', {}]; assert.deepEqual(both(told), [['Charge the battery', '']]);
  const silent = (d) => { const r = now({ name: 'Remote', ents: { 'sensor.remote_battery': ['unavailable', P, 99] }, ...d }).silent[0]; return [r.what, r.type]; };
  assert.deepEqual(silent(door), ['Try a new battery', 'CR2477']); assert.deepEqual(silent(camera), ['Charge the battery', '']);
  assert.deepEqual(silent({ ...door, ents: { 'vacuum.v': ['unavailable', {}, 99] } }), ['Check that it has power', ''], 'a robot is not looked up');
});

test('the list is fetched when Care is opened, not before, and the row is then filled in', async () => {
  const real = globalThis.fetch, asked = [];
  globalThis.fetch = async (u, ...o) => { if (!String(u).includes('battery-types')) return real(u, ...o); asked.push(String(u)); return { ok: true, json: async () => ({ format: 1, sources: [], devices: { sonoff: [[0, 'CR2477', 1, ['snzb-04p']]] } }) }; };
  try {
    const h = house({ ...START, 'sensor.door_battery': ['5', { ...P, friendly_name: 'Door battery' }] }, { devices: { d: { id: 'd', name: 'Door', manufacturer: 'SONOFF', model: 'SNZB-04P' } }, entities: { 'sensor.door_battery': { entity_id: 'sensor.door_battery', device_id: 'd' } } });
    const k = await page(h, { groups: GROUPS }, '#more'); await ticks(); assert.deepEqual(asked, [], 'More alone fetches nothing');
    at(k, 'Care').click(); await ticks(); await ticks(); assert.equal(asked.length, 1); assert.match(k.$('.mer .care').textContent.replace(/\u00a0/g, ' '), /Battery: CR2477/);
  } finally { globalThis.fetch = real; }
});
