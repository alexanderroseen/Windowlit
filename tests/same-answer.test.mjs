/* The 3D card ("Is everything OK?"), the quick card and Home on the dashboard are asked about the same home, and have to give the same answer: unlocked, open, ringing, waiting for the code, flat, stuck.
   One rule decides (kindOf and amiss in entity-names.js). A new state or kind belongs in HOMES below. */
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://ha.example:8123/'); globalThis.HTMLElement ??= class {};
globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
const get = (f) => import('../custom_components/windowlit/www/windowlit/fn/' + f);
const { default: ok, STANDARD } = await get('all-ok.js'), { homeStatus } = await get('home-status.js'), D = await get('dashboard-state.js'), { stripHtml } = await get('quick-warnings.js'), { weatherSource } = await get('weather-state.js');

const st = (state, a = {}, m = 60) => ({ state, attributes: a, last_changed: new Date(Date.now() - m * 6e4).toISOString() });
const BASE = () => ({ 'lock.back': st('locked', { friendly_name: 'Back door' }), 'binary_sensor.smoke': st('off', { device_class: 'smoke', friendly_name: 'Smoke' }) });
/** entities: the registry. doors: what somebody has answered about a sensor. config: of the 3D card. Latitude in the south: summer there when it is winter here, and the other way round for `north`. */
function home(more, { entities = {}, devices = {}, base = BASE(), north = false } = {}) {
  const S = { ...base, ...more }; for (const e in S) S[e].entity_id = e;
  const summer = new Date().getMonth() > 3 && new Date().getMonth() < 10 ? 58 : -36;
  return { states: S, entities, devices, connected: true, language: 'en', user: { id: 'u' }, config: { state: 'RUNNING', latitude: north ? -summer : summer, unit_system: { temperature: '°C' } } };
}
function three(h, { config = {}, doors = {}, hidden = {} } = {}) {
  const el = { innerHTML: '', querySelector: () => null, contains: () => false };
  const k = { isAdmin: () => false, getAttribute: () => null, _config: config, _data: { entityList: { garageDoor: {} }, roomGroups: [], room: [], surroundings: {} }, _entRoom: () => null, _roomGroup: {}, _hass: h, _scen: {}, _doorType: doors, shadowRoot: { activeElement: null, querySelector: () => null }, _readOut: async () => null };
  const o = Object.assign(Object.create(ok), { k, h, g: { ...STANDARD, hiddenOnesTo: hidden }, indoor: el, statusEl: {}, rad: { classList: { toggle() {} }, querySelector: () => null, querySelectorAll: () => [] } });
  o.update(h, true); return { list: o.poster, text: el.innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() };
}
/** What each view says, in the same few words: { kind: [entities] }. An empty object: all is well. */
function answers(h, o = {}) {
  const put = (out, kind, e) => { if (e) (out[kind] ||= []).push(e); return out; }, sorted = (x) => Object.fromEntries(Object.entries(x).sort().map(([k, l]) => [k, [...l].sort()]));
  const T = three(h, o), a = {}, b = {}, c = {}, indoor = new Set(Object.entries(o.doors || {}).filter(([, v]) => v === 'indoor').map(([e]) => e)), own = o.config || {};
  for (const p of T.list) put(a, p.type === 'read' ? 'unlocked' : p.type ? 'open' : p.text.startsWith('The alarm waits') ? 'waits' : p.order === 0 ? 'alarm' : p.order === 5 ? 'flat' : /needs help$/.test(p.text) ? 'stuck' : p.text.startsWith('Cold') ? 'cold' : 'other:' + p.text, p.ent);
  const [, doors, need] = homeStatus(h, { indoor, ...own }); if (doors.level === 'warning') for (const e of doors.ents) put(b, h.states[e].attributes.device_class === 'lock' || e.startsWith('lock.') ? 'unlocked' : 'open', e);
  const says = (re) => re.test([need.text, ...(need.also || [])].join(' | '));
  if (need.level === 'alarm') need.ents.forEach((e) => put(b, 'alarm', e));
  else { if (says(/waits for the code/)) need.waits.forEach((e) => put(b, 'waits', e)); if (says(/needs help/)) put(b, 'stuck', need.stuck.ent); if (says(/Cold: /)) need.cold.forEach((e) => put(b, 'cold', e)); if (says(/batter/i)) need.flat.ents.forEach((e) => put(b, 'flat', e)); }
  const H = D.homeNow(h, { robot: own.robot }, { indoor });
  for (const u of H.urgent) { if (u.id === 'alarm') u.ents.forEach((e) => put(c, 'alarm', e)); else put(c, u.icon === 'las-oppet' ? 'unlocked' : u.opened ? 'open' : u.id.startsWith('waits:') ? 'waits' : u.id === 'help' ? 'stuck' : u.icon === 'thermometer' ? 'cold' : u.kind === 'battery' ? 'flat' : 'other:' + u.name, u.ent); }
  if (H.tasks && H.tasks.icon === 'battery') homeStatus(h, {})[2].flat.ents.forEach((e) => put(c, 'flat', e));
  return { three: sorted(a), quick: sorted(b), home: sorted(c), text: T.text, need, doors, H };
}
/** All three say exactly this, and the sentence at the top of each does not promise that all is well. */
function same(name, h, want, o) {
  const r = answers(h, o); for (const v of ['three', 'quick', 'home']) assert.deepEqual(r[v], want, `${name}: ${v}`);
  const bad = Object.keys(want).length > 0; assert.equal(/looks good/.test(r.text), !bad, name + ': ' + r.text);
  const promise = r.doors.level === 'ok' && r.need.level === 'ok'; assert.equal(promise, !bad, name + ': the quick card');
  assert.equal(r.H.tone === 'calm' && !(r.H.tasks && r.H.tasks.icon === 'battery'), !bad, name + ': Home says ' + r.H.title); return r;
}
const T = { friendly_name: 'Thing' }, b = (c, s = 'on') => ({ 'binary_sensor.x': st(s, { ...T, device_class: c }) }), lock = (s) => ({ 'lock.x': st(s, T) }), cover = (c, s) => ({ 'cover.x': st(s, { ...T, device_class: c }) }), panel = (s, m = 0) => ({ 'alarm_control_panel.x': st(s, T, m) });
const L = { unlocked: ['lock.x'] }, B = (k) => ({ [k]: ['binary_sensor.x'] }), C = { open: ['cover.x'] }, P = (k) => ({ [k]: ['alarm_control_panel.x'] });
const HOMES = {
  'an ordinary home': [{}, {}], ...Object.fromEntries(['unlocked', 'unlocking', 'locking', 'open', 'opening', 'jammed'].map((s) => ['a lock that is ' + s, [lock(s), L]])),
  'a sensor that says unlocked': [b('lock'), B('unlocked')], 'a sensor that says locked': [b('lock', 'off'), {}],
  ...Object.fromEntries(['garage', 'gate', 'door', 'window'].flatMap((c) => [['open', C], ['opening', C], ['closing', C], ['closed', {}]].map(([s, w]) => [`a cover, ${c}, ${s}`, [cover(c, s), w]]))),
  'an awning that is out': [cover('awning', 'open'), {}], 'a blind that is up': [cover('blind', 'open'), {}],
  ...Object.fromEntries(['door', 'window', 'opening', 'garage_door'].map((c) => ['open: ' + c, [b(c), B('open')]])),
  ...Object.fromEntries(['smoke', 'gas', 'carbon_monoxide', 'moisture', 'heat', 'safety'].map((c) => ['ringing: ' + c, [b(c), B('alarm')]])),
  'the alarm rings': [panel('triggered'), P('alarm')], 'the alarm waits for the code': [panel('pending'), P('waits')],
  ...Object.fromEntries(['arming', 'disarming', 'disarmed', 'armed_home', 'armed_away', 'armed_night', 'armed_vacation', 'armed_custom_bypass'].map((s) => ['the alarm is ' + s, [panel(s), {}]])),
  'a siren that sounds': [{ 'siren.x': st('on', T) }, { alarm: ['siren.x'] }], 'a siren that is quiet': [{ 'siren.x': st('off', T) }, {}], 'a siren that has said nothing': [{ 'siren.x': st('unknown', T) }, {}],
  'frost where there is a guard for it': [b('cold'), B('cold')], 'tamper: a sensor without its back plate says so for good': [b('tamper'), {}], 'problem: often a printer': [b('problem'), {}],
  'a battery that says low': [b('battery'), B('flat')], 'a battery that says it is fine': [b('battery', 'off'), {}],
  ...Object.fromEntries([['3', true], ['14.9', true], ['15', false], ['80', false]].map(([v, low]) => [`a battery with ${v} %`, [{ 'sensor.x': st(v, { ...T, device_class: 'battery', unit_of_measurement: '%' }) }, low ? { flat: ['sensor.x'] } : {}]])),
  'a vacuum cleaner that is stuck': [{ 'vacuum.x': st('error', T) }, { stuck: ['vacuum.x'] }], 'a vacuum cleaner at work': [{ 'vacuum.x': st('cleaning', T) }, {}], 'a mower that is stuck': [{ 'lawn_mower.x': st('error', T) }, { stuck: ['lawn_mower.x'] }],
};
for (const [name, [states, want]] of Object.entries(HOMES)) test('the same answer in three views: ' + name, () => { same(name, home(states), want); });

test('several things at once: nothing hides anything', () => {
  const h = home({ ...panel('pending'), ...lock('unlocked'), 'vacuum.v': st('error', { friendly_name: 'Robot' }), 'sensor.b': st('4', { device_class: 'battery', unit_of_measurement: '%', friendly_name: 'Remote battery' }), 'binary_sensor.c': st('on', { device_class: 'cold', friendly_name: 'Pipe' }) });
  const r = same('all', h, { cold: ['binary_sensor.c'], flat: ['sensor.b'], stuck: ['vacuum.v'], unlocked: ['lock.x'], waits: ['alarm_control_panel.x'] });
  assert.equal(r.H.title, 'The alarm waits for the code'); assert.match(r.text, /in 3D The alarm waits for the code/);
  assert.match(stripHtml(h, [r.doors, r.need]), /^<span[^>]*><button[^>]*><span class="en">The alarm waits for the code/, 'there are seconds left: it stands before the open door'); assert.match(stripHtml(h, [r.doors, r.need]), /\+ 4 more/);
  const two = answers(home({ ...panel('pending'), 'alarm_control_panel.shed': st('disarmed', { friendly_name: 'Shed' }) })); assert.match(two.need.text, /code: Thing$/); assert.match(two.text, /code: Thing/); assert.match(two.H.urgent[0].name, /^Thing: /);
});
test('an alarm that rings goes before one that waits, in every view', () => {
  const r = answers(home({ ...panel('pending'), ...b('smoke') })); assert.equal(r.need.level, 'alarm'); assert.equal(r.H.urgent[0].id, 'alarm'); assert.ok(r.H.urgent.some((u) => u.id.startsWith('waits:'))); assert.deepEqual([r.three.alarm, r.three.waits], [['binary_sensor.x'], ['alarm_control_panel.x']]);
});
test('what does not answer is never locked, closed or quiet, and never ringing', () => {
  for (const s of ['unavailable', 'unknown']) for (const x of [lock(s), b('lock', s), cover('gate', s), b('door', s), b('smoke', s), panel(s, 60)]) {
    const r = answers(home(x)); for (const v of ['three', 'quick']) for (const k of ['unlocked', 'open', 'alarm', 'waits']) assert.equal(r[v][k], undefined, `${Object.keys(x)} ${s} ${v}`);
    assert.notEqual(r.H.tone, 'calm'); assert.ok(r.doors.level !== 'ok' || r.need.level !== 'ok');
  }
});

test('as before: hidden, chosen, silenced and inside doors', () => {
  const reg = (id, o) => ({ entities: { [id]: { entity_id: id, ...o } } });
  for (const x of [lock('unlocked'), b('door'), b('lock'), cover('window', 'open'), b('cold'), { 'siren.x': st('on', T) }]) { const id = Object.keys(x)[0], h = home(x, reg(id, { hidden: true })), r = answers(h); assert.deepEqual([r.three, r.quick], [{}, {}], id); }
  same('an inside door', home(b('door')), {}, { doors: { 'binary_sensor.x': 'indoor' } }); same('answered: outside', home(b('door')), B('open'), { doors: { 'binary_sensor.x': 'outdoor' } });
  const h = home({ ...lock('unlocked'), ...b('window') }); assert.equal(homeStatus(h, { read: ['lock.back'], openings: ['binary_sensor.x'] })[1].text, 'Thing open'); assert.deepEqual(D.homeNow(h, { locks: ['lock.back'], openings: ['binary_sensor.x'] }).urgent.map((u) => u.ent), ['binary_sensor.x']);
  assert.equal(homeStatus(home({ 'input_boolean.d': st('on', T) }), { openings: ['input_boolean.d'] })[1].level, 'warning', 'a chosen helper is read as a door'); assert.equal(homeStatus(home({ 'input_boolean.d': st('off', T) }), { openings: ['input_boolean.d'] })[1].level, 'ok');
  assert.deepEqual(three(h, { hidden: { 'lock.x': h.states['lock.x'].last_changed } }).list.map((p) => p.ent), ['binary_sensor.x'], '"Hide until it changes" in the 3D card');
  const quiet = { has: (_, e) => e === 'binary_sensor.x' }, s = homeStatus(home(b('door', 'unavailable')), { quiet })[1]; assert.deepEqual([s.hushed, s.told], [['binary_sensor.x'], []]);
  const r = answers(home({ 'vacuum.x': st('error', T), 'vacuum.y': st('docked', T) }), { config: { robot_ent: 'vacuum.y' } }); assert.deepEqual([r.three, r.quick], [{}, {}], 'another robot is chosen');
});
test('a car, a freezer, the buttons of a plug and the sensor beside a lock are not the doors of the house', () => {
  const entities = { 'binary_sensor.x': { device_id: 'd' }, 'lock.x': { device_id: 'd' }, 'cover.x': { device_id: 'd' }, 'device_tracker.x': { device_id: 'd' } }, quiet = (h) => { const r = answers(h); assert.deepEqual([r.quick, r.home], [{}, {}]); assert.ok(!three(h).list.some((p) => p.important)); };
  for (const x of [b('lock'), cover('window', 'open'), lock('unlocked')]) quiet(home({ ...x, 'device_tracker.x': st('home') }, { entities, devices: { d: { name: 'Car' } } }));
  quiet(home({ 'binary_sensor.x': st('on', { device_class: 'lock', friendly_name: 'Heater child lock' }) })); quiet(home({ 'binary_sensor.x': st('on', { device_class: 'cold', friendly_name: 'Freezer' }) }));
  // Z-Wave: "on" is that somebody has turned it by hand. The lock itself says that it is locked.
  same('the sensor of a lock', home({ ...lock('locked'), ...b('lock') }, { entities: { 'binary_sensor.x': { device_id: 'e' }, 'lock.x': { device_id: 'e' } } }), {});
  same('the lock says it, once', home({ ...lock('unlocked'), ...b('lock') }, { entities: { 'binary_sensor.x': { device_id: 'e' }, 'lock.x': { device_id: 'e' } } }), L);
});
test('one row for each flat battery, and none for a phone', () => {
  const pct = (v, n) => st(v, { device_class: 'battery', unit_of_measurement: '%', friendly_name: n }), low = (n) => st('on', { device_class: 'battery', friendly_name: n }), on = (o) => ({ entities: Object.fromEntries(Object.entries(o).map(([e, d]) => [e, { device_id: d, ...(d === 'app' ? { platform: 'mobile_app' } : {}) }])) });
  same('both sorts', home({ 'sensor.r': pct('4', 'Remote battery'), 'binary_sensor.r': low('Remote battery low') }, on({ 'sensor.r': 'r', 'binary_sensor.r': 'r' })), { flat: ['sensor.r'] });
  same('the percentage is wrong', home({ 'sensor.r': pct('90', 'Remote battery'), 'binary_sensor.r': low('Remote battery low') }, on({ 'sensor.r': 'r', 'binary_sensor.r': 'r' })), { flat: ['binary_sensor.r'] });
  same('two batteries in one', home({ 'sensor.a': pct('4', 'Left'), 'sensor.b': pct('6', 'Right') }, on({ 'sensor.a': 'r', 'sensor.b': 'r' })), { flat: ['sensor.a', 'sensor.b'] });
  same('a phone', home({ 'sensor.p': pct('4', 'Anna'), 'sensor.q': pct('5', 'Kims iPhone battery'), 'sensor.t': pct('5', 'Tablet hall') }, on({ 'sensor.p': 'app' })), {});
  const r = same('a doorbell in Swedish is no watch', home({ 'sensor.d': pct('4', 'Dörrklocka batteri'), 'binary_sensor.k': low('Knob battery low') }), { flat: ['binary_sensor.k', 'sensor.d'] }); assert.equal(r.need.under, 'Knob and Dörrklocka 4 %');
  assert.equal(answers(home(b('battery'))).need.under, '', 'no made-up percentage');
});
test('the mower has its winter in every view', context => {
  context.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-10T11:00:00Z') }); same('winter', home({ 'lawn_mower.x': st('error', T) }, { north: true }), {}); });

// ---------- the weather ----------
const window_ = { 'binary_sensor.w': st('on', { device_class: 'window', friendly_name: 'Bedroom window' }) }, sky = (s, t = 2) => st(s, { temperature: t, temperature_unit: '°C', friendly_name: 'Weather' });
const wet = (h, config) => { const p = three(h, { config }).list.find((x) => x.ent === 'binary_sensor.w' || x.ent === 'cover.x'); return [p.important, /precipitation/.test(p.cat), (p.cat.match(/outside ([^ ]+)°/) || [])[1]]; };
test('rain through an open window is told also when nobody has chosen a source', () => {
  const h = home({ ...window_, 'weather.home': sky('rainy') });
  for (const config of [{}, { weather: 'weather.home' }]) { assert.deepEqual(wet(h, config), [true, true, '2']); assert.equal(weatherSource(h, config.weather), 'weather.home'); }
  assert.deepEqual(wet(home({ ...cover('window', 'open'), 'weather.home': sky('pouring', 15) }), {}), [true, true, undefined], 'a roof window'); assert.deepEqual(wet(home({ ...window_, 'weather.home': sky('sunny', 15) }), {}), [false, false, undefined]);
  assert.deepEqual(wet(home(window_), {}), [false, false, undefined], 'no weather at all');
});
test('every view reads the source of weatherSource(): not a hidden one, not a silent one, and the chosen one also when it is silent', () => {
  const both = (a, z, entities = {}) => home({ ...window_, 'weather.a': a, 'weather.z': z }, { entities }), out = (h) => D.temperatures(h, {}).map((x) => x.value);
  let h = both(st('unavailable'), sky('rainy', 3)); assert.deepEqual(wet(h, {}), [true, true, '3']); assert.deepEqual(out(h), ['3°']);
  h = both(sky('sunny', 20), sky('rainy', 4), { 'weather.a': { hidden: true } }); assert.deepEqual(wet(h, {}), [true, true, '4']); assert.deepEqual(out(h), ['4°']);
  h = both(sky('rainy', 3), st('unavailable')); assert.deepEqual(wet(h, { weather: 'weather.z' }), [false, false, undefined], 'chosen and silent: another place is not asked instead');
  h = both(st('unavailable'), st('unknown')); assert.deepEqual(out(h), [], 'nothing is said when none answers'); assert.deepEqual(out(home({})), []);
});
test('the dashboard keeps few of the states, and still reads the source the others read', () => {
  const h = home({ 'weather.a': sky('sunny', 7), 'weather.z': sky('sunny', 9) }); h.connection = {}; const few = new D.Few({ house: { weather: 'weather.z' } }).take(h).h;
  assert.equal(weatherSource(h), 'weather.a'); assert.deepEqual(D.temperatures(few, {}).map((x) => x.value), ['7°']); assert.equal(weatherSource(few), weatherSource(h));
});
test('the dashboard hears at once about every kind that can be wrong', () => {
  const kinds = { ...lock('locked'), ...b('lock', 'off'), 'siren.x': st('off', T), 'binary_sensor.c': st('off', { ...T, device_class: 'cold' }), 'binary_sensor.b': st('off', { ...T, device_class: 'battery' }), ...cover('window', 'closed'), ...panel('disarmed') }, h = home(kinds), F = new D.Few({}); F.take(h);
  for (const [e, s] of [['lock.x', 'unlocked'], ['binary_sensor.x', 'on'], ['siren.x', 'on'], ['binary_sensor.c', 'on'], ['binary_sensor.b', 'on'], ['cover.x', 'open'], ['alarm_control_panel.x', 'pending']]) { const G = new D.Few({}); G.take(h); const f = G.take({ ...h, states: { ...h.states, [e]: { ...h.states[e], state: s } } }); assert.ok(f.own, e); assert.ok(D.homeNow(f.h, {}).tone !== 'calm' || D.homeNow(f.h, {}).tasks.lit, e); }
});

// ---------- how many ----------
const { story } = await get('summary.js'), { statusMode } = await get('ui/statusrad.js');
/** The number each view says that "locked and closed" rests on, and what Control says at the top. */
function counted(h, o = {}) {
  const el = { innerHTML: '', querySelector: () => null, contains: () => false }, doors = o.doors || {}, indoor = new Set(Object.keys(doors).filter((e) => doors[e] === 'indoor'));
  const k = { isAdmin: () => false, getAttribute: () => null, _config: {}, _data: { entityList: { garageDoor: {} }, roomGroups: [], room: [], surroundings: {} }, _entRoom: () => 'hall', _roomGroup: {}, _hass: h, _scen: {}, _doorType: doors, shadowRoot: { activeElement: null, querySelector: () => null }, _readOut: async () => null };
  const c = Object.assign(Object.create(ok), { k, h, g: { ...STANDARD, hiddenOnesTo: {} }, indoor: el, statusEl: {}, rad: { classList: { toggle() {} }, querySelector: () => null, querySelectorAll: () => [] } }); c.update(h, true);
  const s = story({ poster: c.poster, give: c.give, h }), num = (t) => (t.match(/\d+/g) || []).map(Number), wall = homeStatus(h, { indoor })[1];
  return { control: num(s.under).pop(), home: num(D.homeNow(h, {}, { indoor }).under).pop(), quick: num(wall.under.split(' · ')[0]).reduce((a, b) => a + b, 0), s, wall, give: c.give, chips: statusMode(k, h, 0).map((x) => x.id) };
}
const ten = (more = {}) => home(Object.fromEntries([...Array(2).keys()].map((i) => [`lock.l${i}`, st('locked')]).concat([...Array(8).keys()].map((i) => [`binary_sensor.d${i}`, st('off', { device_class: i % 2 ? 'door' : 'window' })]),
  [...Array(6).keys()].map((i) => [`sensor.t${i}`, st('20', { device_class: 'temperature', unit_of_measurement: '°C' })]), [...Array(7).keys()].map((i) => [`binary_sensor.m${i}`, st('off', { device_class: 'motion' })]), Object.entries(more))), { base: {} });
test('2 locks, 8 doors, 6 thermometers and 7 motion sensors are 10 sensors in every view', () => {
  const r = counted(ten()); assert.deepEqual([r.control, r.home, r.quick], [10, 10, 10]); assert.match(r.s.sentence, /Everything is locked and closed/); assert.equal(r.give.all.tot, 23);
});
test('a silent thermometer or motion sensor takes nothing back, a silent door or lock does', () => {
  for (const e of ['sensor.t0', 'binary_sensor.m0']) { const r = counted(ten({ [e]: st('unavailable', { device_class: e[0] === 's' ? 'temperature' : 'motion' }) })); assert.match(r.s.sentence, /Everything is locked and closed/, e); assert.equal(r.control, 10); assert.deepEqual(r.give.silent, []); assert.equal(r.wall.level, 'ok'); assert.ok(!r.chips.includes('incomplete')); }
  for (const e of ['binary_sensor.d1', 'lock.l0']) { const r = counted(ten({ [e]: st('unavailable', e[0] === 'b' ? { device_class: 'door' } : {}) })); assert.doesNotMatch(r.s.sentence, /Everything/, e); assert.deepEqual(r.give.silent, [e]); assert.notEqual(r.wall.level, 'ok'); assert.ok(r.chips.includes('incomplete')); }
});
test('a smoke alarm is no door: it is not in the number, but it is told when it is silent', () => {
  assert.equal(counted(ten({ 'binary_sensor.s': st('off', { device_class: 'smoke' }) })).control, 10);
  const r = counted(ten({ 'binary_sensor.s': st('unavailable', { device_class: 'smoke' }) })); assert.deepEqual(r.give.silent, ['binary_sensor.s']); assert.match(r.s.sentence, /Everything is locked and closed/);
});
test('hidden ones, inside doors, cars and the sensor beside a lock are left out of the number in every view', () => {
  const h = ten({ 'binary_sensor.in': st('off', { device_class: 'door' }), 'binary_sensor.hid': st('off', { device_class: 'door' }), 'binary_sensor.set': st('off', { device_class: 'door' }), 'binary_sensor.twin': st('off', { device_class: 'lock' }), 'cover.g': st('closed', { device_class: 'garage' }) });
  h.entities = { 'binary_sensor.hid': { hidden: true }, 'binary_sensor.set': { entity_category: 'diagnostic' }, 'lock.l0': { device_id: 'a' }, 'binary_sensor.twin': { device_id: 'a' } };
  const r = counted(h, { doors: { 'binary_sensor.in': 'indoor' } }); assert.deepEqual([r.control, r.home, r.quick], [11, 11, 11]);
});
test('all doors silent while a thermometer answers: it is the doors that are named', () => {
  const S = {}; for (let i = 0; i < 2; i++) S[`binary_sensor.d${i}`] = st('unavailable', { device_class: 'door' }); S['sensor.t'] = st('20', { device_class: 'temperature' });
  assert.match(counted(home(S, { base: {} })).s.sentence, /No lock or door sensor/);
});
