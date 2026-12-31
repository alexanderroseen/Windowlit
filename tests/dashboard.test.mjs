import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {} }; globalThis.location ??= { href: 'http://x/', hash: '' };
const F = '../custom_components/windowlit/www/windowlit/fn/';
const S = await import(F + 'dashboard-state.js'), H = await import(F + 'dashboard-home.js'), D = await import(F + 'dashboard-card.js'), { ICONS } = await import(F + 'icons.js');

const NOW = new Date(2026, 11, 23, 22, 3).getTime(), AT = new Date(2026, 11, 23, 21, 40).toISOString();
function home(list) {
  const base = { 'lock.front': ['locked', { friendly_name: 'Front door' }], 'binary_sensor.d': ['off', { device_class: 'door', friendly_name: 'Terrace door' }], 'cover.g': ['closed', { device_class: 'garage', friendly_name: 'Garage' }], 'binary_sensor.smoke': ['off', { device_class: 'smoke', friendly_name: 'Smoke' }], ...list };
  return { connected: true, language: 'en', locale: { language: 'en', time_format: '24' }, user: {}, entities: {}, states: Object.fromEntries(Object.entries(base).filter(([, v]) => v).map(([e, [state, attributes = {}]]) => [e, { entity_id: e, state, attributes, last_changed: AT }])) };
}
const now = (list, c = {}, o = {}) => S.homeNow(home(list), c, { now: NOW, ...o });

test('calm is only said when every lock, door and window has answered', () => {
  assert.equal(now({}).tone, 'calm'); assert.equal(now({}).title, 'Everything is calm');
  for (const e of ['lock.front', 'binary_sensor.d', 'cover.g']) for (const s of ['unavailable', 'unknown']) { const r = now({ [e]: [s, { device_class: e[0] === 'b' ? 'door' : 'garage' }] }); assert.equal(r.tone, 'silent', `${e} ${s}`); assert.notEqual(r.title, 'Everything is calm'); }
  for (const s of ['unlocked', 'open', 'jammed', 'unlocking', 'locking', 'opening']) assert.equal(now({ 'lock.front': [s] }).tone, 'todo', s);
  for (const s of ['on']) assert.equal(now({ 'binary_sensor.d': [s, { device_class: 'door' }] }).tone, 'todo');
  for (const s of ['open', 'opening', 'closing']) assert.equal(now({ 'cover.g': [s, { device_class: 'garage' }] }).tone, 'todo', s);
});

test('the lock of the car and the door of the freezer are not what the house needs, unless they are chosen', () => {
  const list = { 'lock.car': ['unlocked', { friendly_name: 'Volvo' }], 'device_tracker.car': ['home', {}], 'binary_sensor.freezer': ['on', { device_class: 'door', friendly_name: 'Freezer door' }], 'binary_sensor.w1': ['on', { device_class: 'window', friendly_name: 'Kitchen window' }] };
  const h = home(list); for (const e of ['lock.car', 'device_tracker.car']) h.entities[e] = { entity_id: e, device_id: 'car' };
  const ids = (c = {}) => S.homeNow(h, c, { now: NOW }).urgent.map((x) => x.id);
  assert.deepEqual(ids(), ['binary_sensor.w1']); assert.deepEqual(ids({ locks: ['lock.car'] }), ['lock.car', 'binary_sensor.w1']);
  assert.ok(S.watched(h, {}, undefined, true).locks.some((x) => x.entity === 'lock.car'), 'Security still lists it');
});

test('a lock named in the settings but gone from Home Assistant counts as silent, never as locked', () => {
  const r = now({}, { locks: ['lock.front', 'lock.gone'] }); assert.equal(r.tone, 'silent'); assert.equal(r.title, 'The lock is not responding'); assert.ok(!r.calm.some((x) => x.id === 'locks'));
  assert.equal(r.urgent[0].text, 'Not in Home Assistant'); assert.equal(now({}, { openings: ['binary_sensor.gone'] }).tone, 'silent');
});

test('a home without locks and door sensors is never called calm', () => {
  const r = now({ 'lock.front': null, 'binary_sensor.d': null, 'cover.g': null }); assert.equal(r.title, 'Nothing to take care of'); assert.match(r.under, /No locks or door sensors/);
});

test('a silent lock stands first and says what it said last, not that it is locked', () => {
  const list = { 'lock.front': ['unavailable', { friendly_name: 'Front door' }], 'lock.back': ['unlocked', { friendly_name: 'Back door' }], 'input_boolean.bin': ['on'] }, c = { chores: [{ entity: 'input_boolean.bin', name: 'Bin' }] };
  const r = now(list, c); assert.deepEqual(r.urgent.map((x) => x.id), ['lock.front', 'lock.back', 'input_boolean.bin']); assert.equal(r.urgent[0].text, 'No answer since 21:40'); assert.match(r.under, /2 more to take care of/); assert.equal(r.urgent[0].button.act, 'retry');
  assert.equal(now(list, c, { last: new Map([['lock.front', { state: 'locked', at: Date.parse(AT) }]]) }).urgent[0].text, 'Was locked 21:40');
  assert.equal(now({ ...list, 'binary_sensor.smoke': ['on', { device_class: 'smoke', friendly_name: 'Smoke' }] }, c).urgent[0].id, 'alarm', 'only a real alarm goes before it');
});

test('something to do: the headline is the first thing, locking is the only light button, chores can be marked done', () => {
  const r = now({ 'lock.front': ['unlocked', { friendly_name: 'Front door' }], 'input_boolean.bin': ['on'], 'binary_sensor.wash': ['on'] }, { chores: [{ entity: 'input_boolean.bin', name: 'Bin', text: 'Goes out tonight' }, { entity: 'binary_sensor.wash', name: 'Washer' }] });
  assert.equal(r.title, 'Front door is unlocked'); assert.match(r.under, /2 more/); assert.deepEqual(r.urgent.map((x) => !!(x.button && x.button.primary)), [true, false, false]); assert.equal(r.urgent[1].button.act, 'done'); assert.equal(r.urgent[2].button, null, 'a sensor cannot be turned off');
  assert.equal(now({ 'input_boolean.bin': ['on'] }, { chores: [{ entity: 'input_boolean.bin', name: 'Bin' }] }).title, 'Bin');
  const busy = now({ 'lock.front': ['unlocked'] }, {}, { pending: new Map([['lock.front', {}]]) }).urgent[0]; assert.ok(busy.busy); assert.equal(busy.button.label, 'Locking …');
});

test('low batteries are told without colour and without taking the calm away', () => {
  const b = (n, v) => ({ ['sensor.b' + n]: [String(v), { device_class: 'battery', unit_of_measurement: '%', friendly_name: 'Remote ' + n }] }), r = now({ ...b(1, 5), ...b(2, 9) });
  assert.equal(r.tone, 'calm'); assert.equal(r.tasks.value, 'Replace 2'); assert.match(r.tasks.tell, /Remote 1, Remote 2/); assert.equal(now(b(1, 5)).tasks.ent, 'sensor.b1');
});

test('a silent smoke alarm is never calm', () => { assert.match(now({ 'binary_sensor.smoke': ['unavailable', { device_class: 'smoke', friendly_name: 'Smoke alarm' }] }).title, /Smoke alarm is not responding/); });

test('contact lost: the time is told, nothing is ticked as fine', () => {
  const h = home({}), x = H.stateHtml(h, S.homeNow(h, {}, { now: NOW }), 3, '21:40'); assert.match(x, /No connection to Home Assistant/); assert.match(x, /21:40/); assert.ok(!x.includes('Everything is calm')); assert.ok(!x.includes('sg-i ok'));
});

test('names from Home Assistant cannot become markup', () => {
  const evil = '<img src=x onerror=1>', h = home({ 'lock.front': ['unlocked', { friendly_name: evil }], 'person.a': ['home', { friendly_name: evil }], 'media_player.m': ['playing', { friendly_name: evil, media_title: evil, media_artist: evil, supported_features: 49 }] });
  const all = H.stateHtml(h, S.homeNow(h, {}, { now: NOW }), 1) + H.peopleHtml(h, {}) + H.tilesHtml(h, { media: 'media_player.m' }, NOW); assert.ok(!all.includes('<img')); assert.ok(all.includes('&lt;img'));
});

test('bins, parcels, people and the car', () => {
  const bin = (d) => ['on', { message: 'Bin B', start_time: `2026-12-${d} 00:00:00` }], v = (d) => now({ 'calendar.b': bin(d) }, { bins: 'calendar.b' }).extra.map((x) => x.value).join();
  assert.equal(v(23), 'Today'); assert.equal(v(24), 'Tomorrow'); assert.equal(v(26), 'Saturday'); assert.equal(v(31), ''); assert.equal(v(20), '');
  assert.equal(now({ 'sensor.p': ['0'] }, { parcels: 'sensor.p' }).extra.length, 0); assert.equal(now({ 'sensor.p': ['2'] }, { parcels: 'sensor.p' }).extra[0].value, '2 on the way');
  const h = home({ 'person.a': ['home', { friendly_name: 'Ann' }], 'person.b': ['not_home', { friendly_name: 'Bo' }], 'person.c': ['unknown', { friendly_name: 'Cy' }], 'sensor.r': ['130', { unit_of_measurement: 'km' }] });
  assert.deepEqual(S.people(h, { car: 'sensor.r' }).map((p) => p.text), ['Home', 'Away', 'Unknown', '130\u00a0km left']);
});

test('departures: canceled and other directions are left out, later clock times are added, a silent sensor says so', () => {
  const up = (m, o = {}) => ({ expected_time: new Date(NOW + m * 6e4).toISOString(), destination: 'Centre', ...o }), h = home({ 'sensor.bus': ['3', { upcoming: [up(2), up(1, { canceled: true }), up(1, { destination: 'North' })] }], 'sensor.later': ['22:35, 23:35'] });
  assert.deepEqual(S.departures(h, { entity: 'sensor.bus', later: 'sensor.later', direction: 'Centre' }, NOW), { now: 'In 2 min', then: 'Next 22:35' });
  assert.equal(S.departures(home({ 'sensor.bus': ['unavailable'] }), { entity: 'sensor.bus' }, NOW).now, 'Not responding');
  assert.equal(S.departures(home({ 'sensor.bus': ['unknown'] }), { entity: 'sensor.bus' }, NOW).now, 'None right now', 'at night the timetable answers with nothing');
  assert.match(S.departures(home({ 'sensor.bus': ['0'], 'sensor.later': ['06:10'] }), { entity: 'sensor.bus', later: 'sensor.later' }, NOW).now, /^Tomorrow 06:10$/);
});

test('the player that plays goes before one that is paused, and only buttons it can answer are drawn', () => {
  const h = home({ 'media_player.a': ['paused', { media_title: 'A', supported_features: 49 }], 'media_player.b': ['playing', { media_title: 'B', supported_features: 1 }] }), x = H.tilesHtml(h, { media: ['media_player.a', 'media_player.b'] }, NOW);
  assert.match(x, />B</); assert.ok(!x.includes('data-act="next"')); assert.ok(x.includes('data-act="play"')); assert.match(H.tilesHtml(home({}), { media: 'media_player.a' }, NOW), /Nothing is playing/);
});

test('what a silent lock said last comes from the recorder', async () => {
  const h = { callWS: async (m) => ({ 'lock.front': [{ s: 'unlocked', lu: 100 }, { s: 'locked', lu: 200 }, { s: 'unavailable', lu: 300 }, { s: 'unknown', lu: 400 }] }) }, m = await H.lastWords(h, ['lock.front', 'lock.other'], NOW);
  assert.deepEqual(m.get('lock.front'), { state: 'locked', at: 300000 }); assert.equal(m.has('lock.other'), false);
});

test('the menu: four tabs, unknown addresses open Home', () => {
  assert.deepEqual(D.TABS.map((x) => x[0]), ['home', 'rooms', 'lighting', 'more']); for (const x of D.TABS) assert.ok(Object.hasOwn(ICONS, x[1]), x[1]);
  assert.equal(D.tabOf('#rooms'), 'rooms'); assert.equal(D.tabOf('#x'), 'home'); assert.equal(D.tabOf(''), 'home');
});

test('contrast: text 4.5:1, edges, icons and focus 3:1, in both themes', () => {
  const lum = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)).reduce((a, x, i) => a + x * [0.2126, 0.7152, 0.0722][i], 0);
  const k = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  for (const [n, T] of [['dark', D.DARK], ['light', D.LIGHT]]) {
    for (const [a, b] of [['text', 'bg'], ['text', 'card'], ['dim', 'bg'], ['dim', 'card'], ['dim', 'inset'], ['alert', 'card'], ['main-text', 'main'], ['text', 'chosen']]) assert.ok(k(T[a], T[b]) >= 4.5, `${n} ${a} on ${b}: ${k(T[a], T[b]).toFixed(2)}`);
    for (const [a, b] of [['edge', 'card'], ['edge', 'inset'], ['lit', 'card'], ['main', 'bg'], ['main', 'card']]) assert.ok(k(T[a], T[b]) >= 3, `${n} ${a} on ${b}: ${k(T[a], T[b]).toFixed(2)}`);
  }
});

test('the language setting "auto" means the language of Home Assistant', async () => {
  const LANG = await import(F + 'lang.js'), h = { language: 'sv', locale: { language: 'sv' }, connection: {}, callWS: async (m) => (/options/.test(m.type) ? { language: 'auto' } : /data_info/.test(m.type) ? { url: '/d/', files: { 'lang/sv.json': 1 } } : null) }, old = globalThis.fetch;
  globalThis.fetch = async (u) => { assert.match(String(u), /lang\/sv\.json/); return { ok: true, json: async () => ({ Undo: 'Ångra' }) }; };
  try { await LANG.options(h); await LANG.loadLanguage(h); assert.equal(LANG.lang(h), 'sv'); assert.equal(LANG.t(h, 'Undo'), 'Ångra'); } finally { globalThis.fetch = old; }
});

test('only what is shown is read: a power reading changes nothing, a lock, a lamp and a door that disappears do', () => {
  const h = home({ 'sensor.w': ['5', { device_class: 'power' }], 'light.a': ['on'], 'sensor.own': ['1'] }), f = new S.Few({ parcels: 'sensor.own' }), step = (e, s) => { h.states = { ...h.states }; if (s === null) delete h.states[e]; else h.states[e] = { ...h.states[e], state: s }; const r = f.take(h, NOW); return [r.own, r.house]; };
  const r = f.take(h, NOW); assert.deepEqual([r.own, r.house], [true, true]); assert.ok(!r.h.states['light.a'] && r.h.states['sensor.own'] && r.h.states['lock.front']); assert.equal(r.h.user, h.user);
  assert.deepEqual(step('sensor.w', '6'), [false, false]); assert.deepEqual(step('light.a', 'off'), [false, true]); assert.deepEqual(step('sensor.own', '2'), [true, false]); assert.deepEqual(step('lock.front', 'unlocked'), [true, true]); assert.equal(step('cover.g', null)[0], true);
  assert.equal(S.homeNow(f.take(h, NOW).h, {}, { now: NOW }).title, S.homeNow(h, {}, { now: NOW }).title, 'the same answer from the few as from all');
});

test('a chosen thermometer that is silent is answered for by another in its room, a separate one before one inside a lamp, never one in another room', async () => {
  const { temperatures } = await import('../custom_components/windowlit/www/windowlit/fn/dashboard-state.js');
  const S = (state, more) => ({ state, attributes: { device_class: 'temperature', unit_of_measurement: '°C', ...more } }), c = { temperatures: [{ entity: 'sensor.a', name: 'indoors' }] };
  const home = (states, area) => ({ language: 'en', locale: { language: 'en' }, config: { unit_system: { temperature: '°C' } }, devices: {}, states, entities: Object.fromEntries(Object.keys(states).map((e) => [e, { entity_id: e, area_id: area[e] || 'kitchen', device_id: e === 'light.l' || e === 'sensor.inlamp' ? 'lamp' : e }])) });
  const read = (h) => temperatures(h, c)[0].value;
  assert.equal(read(home({ 'sensor.a': S('20.4'), 'sensor.b': S('22') }, {})), '20.4°');
  assert.equal(read(home({ 'sensor.a': S('unavailable'), 'sensor.b': S('21.43') }, {})), '21.4°');
  assert.equal(read(home({ 'sensor.a': S('unavailable'), 'sensor.b': S('21') }, { 'sensor.b': 'hall' })), '–');
  assert.equal(read(home({ 'sensor.a': S('unavailable'), 'sensor.inlamp': S('31'), 'light.l': { state: 'on', attributes: {} }, 'sensor.b': S('21') }, {})), '21°');
  assert.equal(read(home({ 'sensor.a': S('unavailable'), 'sensor.b': S('unknown') }, {})), '–');
});
