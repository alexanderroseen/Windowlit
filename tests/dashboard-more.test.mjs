import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {} }; globalThis.location ??= { href: 'http://x/', hash: '', pathname: '/home/0' };
const F = '../custom_components/windowlit/www/windowlit/fn/';
const M = await import(F + 'dashboard-more.js');

const NOW = new Date(2026, 11, 23, 22, 3).getTime(), AT = new Date(2026, 11, 23, 20, 56).toISOString();
const S = (state, attributes = {}) => ({ state, attributes, last_changed: AT });
function home(states, { entities = {}, devices = {}, areas = {} } = {}) {
  return { connected: true, language: 'en', locale: { language: 'en', time_format: '24' }, states: Object.fromEntries(Object.entries(states).map(([e, s]) => [e, { entity_id: e, ...(typeof s === 'string' ? S(s) : s) }])), entities, devices, areas };
}
const rowsOf = (h, c, x) => Object.fromEntries(M.groupsOf(h, c, x).flatMap((g) => g.rows.map((r) => [r.name, { ...r, s: M.stateOf(h, r, NOW), group: g.title }])));
const say = (state, entity, states, extra) => { const h = home(states, extra); return rowsOf(h, { groups: [{ title: 'g', rows: [{ name: 'r', state, entity }] }] }).r.s; };
const door = (s) => S(s, { device_class: 'door', friendly_name: 'Back door' });

test('the setting: its groups, its order, its names, and nothing else', () => {
  const h = home({ 'lock.a': 'locked', 'camera.a': 'idle', 'sensor.el': S('2797', { unit_of_measurement: 'W' }) });
  const g = M.groupsOf(h, { groups: [{ title: 'Teknik', rows: [{ name: 'El', icon: 'lightning', path: 'el', entity: 'sensor.el' }, { name: 'Planera', icon: 'pencil', path: '/x/plan' }] }, { title: 'Huset', rows: [{ name: 'Lås', path: 'las', state: 'security' }] }] });
  assert.deepEqual(g.map((x) => [x.title, x.rows.map((r) => [r.name, r.icon, r.path])]), [['Teknik', [['El', 'lightning', 'el'], ['Planera', 'pencil', '/x/plan']]], ['Huset', [['Lås', 'read', 'las']]]]);
  assert.equal(M.stateOf(h, g[0].rows[0], NOW).value.replace(/\s/g, ' '), '2,797 W'); assert.equal(M.stateOf(h, g[0].rows[1], NOW).value, ''); assert.equal(M.stateOf(h, g[1].rows[0], NOW).value, 'Locked');
});

test('empty rows and empty groups are left out, and a broken setting does not break the view', () => {
  const h = home({}), g = M.groupsOf(h, { groups: [{ title: 'a', rows: [{ name: 'nothing' }, { name: 'none', entity: [] }, { name: 'no cameras', state: 'cameras' }, null, 7] }, { title: 'b' }, null, { rows: [{ name: 'stays', path: 'x', state: 'no such word', icon: 'mdi:car' }] }] });
  assert.deepEqual(g.map((x) => x.rows.map((r) => r.name)), [['stays']]); assert.equal(g[0].rows[0].icon, 'info'); assert.equal(M.stateOf(h, g[0].rows[0], NOW).value, '');
  assert.deepEqual(M.groupsOf(h, {}), []); assert.match(M.moreHtml(h, [], 0, NOW), /nothing to show here yet/);
});

test('a long group is one line that opens, and a row in it that needs someone is shown all the same', () => {
  const h = home({ 'lock.a': 'unavailable' }), many = Array.from({ length: M.LONG }, (_, i) => ({ name: 'Page ' + i, path: 'p' + i })), g = M.groupsOf(h, { groups: [{ title: 'Short', rows: many }, { title: 'Long', rows: [...many.map((r) => ({ ...r, name: 'Old ' + r.name })), { name: 'Lock', path: 'l', state: 'security', entity: 'lock.a' }] }] });
  const shut = M.moreHtml(h, g, 0, NOW, undefined, new Set()), open = M.moreHtml(h, g, 0, NOW, undefined, new Set(['Long'])); assert.match(shut, />Page 7</); assert.doesNotMatch(shut, /Old Page/); assert.match(shut, new RegExp(`data-fold="Long" aria-expanded="false"><b>Long</b><span>${M.LONG + 1} rows`)); assert.match(shut, /data-r="1\.8"/, 'the lock does not answer');
  assert.match(open, /Old Page 0/); assert.match(open, /aria-expanded="true"/); assert.doesNotMatch(M.moreHtml(h, g, 0, NOW), /data-fold/);
});

test('without the setting the rows come from the home, grouped, and only those it has', () => {
  const h = home({ 'lock.a': 'locked', 'binary_sensor.d': door('off'), 'camera.a': 'idle', 'camera.b': 'streaming', 'vacuum.v': 'docked', 'plant.p': 'ok', 'todo.home': '2', 'todo.shop': '14', 'media_player.k': S('playing', { friendly_name: 'Kitchen' }), 'light.y': 'on', 'lawn_mower.m': 'docked', 'event.bell': S(AT, { device_class: 'doorbell' }), 'camera.hid': 'idle', 'sensor.cpu': '4' },
    { entities: { 'camera.hid': { hidden: true }, 'todo.shop': { platform: 'shopping_list' }, 'light.y': { area_id: 'yard' } }, areas: { yard: { area_id: 'yard', name: 'Garden' } } });
  const r = rowsOf(h, {}), v = Object.fromEntries(Object.entries(r).map(([k, x]) => [k, x.s.value]));
  assert.deepEqual(v, { Security: 'Locked and closed', Cameras: '2 live', 'House cleaning': 'docked', Events: 'Latest 20:56', 'To do': '2 to do', Music: 'Playing: Kitchen', 'Outdoor lighting': 'Lit', Plants: 'All are fine', Garden: 'docked', Care: 'Nothing right now' });
  assert.equal(r['Outdoor lighting'].path, '#lighting'); assert.equal(r['Outdoor lighting'].s.lit, true); assert.equal(r.Music.group, 'Everyday');
  const c = rowsOf(home({ 'sensor.el': '5', 'sensor.p': '0', 'sensor.km': S('300', { unit_of_measurement: 'km' }) }), { energy: { power: 'sensor.el' }, parcels: 'sensor.p', car: 'sensor.km', view3d: '/3d' });
  assert.deepEqual(Object.keys(c), ['Parcels', 'Car', 'Electricity', 'The house in 3D']); assert.equal(c.Parcels.s.value, 'None on the way'); assert.equal(c['The house in 3D'].path, '/3d');
});

test('what does not answer says so, in every kind, also when it is gone from Home Assistant', () => {
  const ent = { security: 'lock.a', cameras: 'camera.a', cleaning: 'vacuum.a', air: 'sensor.a', events: 'event.a', todo: 'todo.a', appliances: 'sensor.a', music: 'media_player.a', parcels: 'sensor.a', bins: 'calendar.a', car: 'sensor.a', outdoor: 'light.a', bath: 'climate.a', plants: 'plant.a', garden: 'lawn_mower.a', power: 'sensor.a', devices: 'sensor.a', lights: 'light.a', plain: 'sensor.a' };
  assert.deepEqual(Object.keys(ent).sort(), Object.keys(M.KINDS).filter((k) => k !== 'care').sort());   // care reads the whole home: dashboard-care.test.mjs
  for (const [k, e] of Object.entries(ent)) {
    assert.equal(say(k, e, { [e]: S('unavailable', { start_time: '2026-12-24 06:00:00', current_temperature: 39 }) }).value, 'Not responding', k); assert.equal(say(k, e, {}).value, 'Not responding', k + ', gone');
    if (k !== 'events') assert.equal(say(k, e, { [e]: 'unknown' }).value, 'Not responding', k + ', unknown');
    assert.equal(say(undefined, e, {}).value, 'Not responding', k + ', worked out from the entity');
  }
  assert.equal(M.stateOf(home({}), { name: 'x', kind: 'security', ents: null }, NOW).value, 'Not responding');
});

test('a promise is only made when all have answered', () => {
  const L = ['lock.a', 'binary_sensor.d'], sec = (a, d) => say('security', L, { 'lock.a': a, 'binary_sensor.d': door(d) });
  assert.deepEqual(sec('locked', 'off'), { value: 'Locked and closed', ok: true }); assert.deepEqual(sec('unavailable', 'off'), { value: '1 not responding', alert: true }); assert.deepEqual(sec('unlocked', 'on'), { value: '1 unlocked, 1 open', alert: true }); assert.equal(sec('jammed', 'unavailable').value, '1 unlocked, 1 not responding'); assert.equal(sec('locking', 'off').alert, true);
  assert.equal(say('plants', ['plant.a', 'plant.b'], { 'plant.a': 'ok', 'plant.b': 'unavailable' }).value, 'All are fine, 1 not responding'); assert.equal(say('plants', ['plant.a'], { 'plant.a': 'problem' }).alert, true);
  assert.equal(say('outdoor', ['light.a', 'light.b'], { 'light.a': 'off', 'light.b': 'unavailable' }).value, 'Off, 1 not responding');
  assert.equal(say('music', ['media_player.a', 'media_player.b'], { 'media_player.a': 'off', 'media_player.b': 'unavailable' }).value, 'Nothing is playing');
});

test('the rest of the words', () => {
  const pm = (v, u = 'µg/m³') => say('air', 'sensor.a', { 'sensor.a': S(v, { device_class: 'pm25', unit_of_measurement: u }) }).value.replace(/\s/g, ' ');
  assert.equal(pm('6'), 'The air is good'); assert.equal(pm('40'), '40 µg/m³'); assert.equal(pm('6', 'ppm'), '6 ppm');
  const bin = (d) => say('bins', 'calendar.a', { 'calendar.a': S('off', { message: 'Bin B', start_time: d }) }).value;
  assert.match(bin(new Date(NOW + 864e5).toISOString()), /^Bin B tomorrow$/); assert.equal(say('bins', 'calendar.a', { 'calendar.a': 'off' }).value, 'None planned'); assert.match(bin(new Date(NOW + 20 * 864e5).toISOString()), /^Bin B 12 Jan$/);
  assert.equal(say(undefined, 'climate.spa', { 'climate.spa': S('heat', { current_temperature: 39 }) }).value, '39°'); assert.equal(say('appliances', ['sensor.w', 'binary_sensor.d'], { 'sensor.w': S('run', { friendly_name: 'Washer' }), 'binary_sensor.d': 'off' }).value, 'Running: Washer');
  assert.equal(say('cleaning', ['vacuum.a', 'vacuum.b'], { 'vacuum.a': 'docked', 'vacuum.b': 'error' }).alert, true); assert.equal(say(undefined, 'event.a', { 'event.a': 'unknown' }).value, 'None yet');
  assert.equal(say('todo', ['input_boolean.a', 'todo.b'], { 'input_boolean.a': 'on', 'todo.b': '0' }).value, '1 to do');
});

test('devices: silent when nothing on them answers, and the list names them', () => {
  const entities = { 'sensor.a1': { device_id: 'a' }, 'sensor.a2': { device_id: 'a' }, 'sensor.b1': { device_id: 'b' }, 'sensor.b2': { device_id: 'b' } }, devices = { a: { name: 'Lamp' }, b: { name: 'Sensor', name_by_user: 'Attic' } };
  const h = home({ 'sensor.a1': 'unavailable', 'sensor.a2': '4', 'sensor.b1': 'unavailable', 'sensor.b2': 'unavailable' }, { entities, devices }), r = rowsOf(h, {}).Devices;
  assert.equal(r.s.value, '1 not responding'); const x = M.listHtml(h, r, 0, NOW); assert.match(x, />Attic</); assert.ok(!x.includes('>Lamp<'));
  assert.equal(say('devices', 'sensor.n', { 'sensor.n': '9' }).value, '9 not responding'); assert.equal(say('devices', 'sensor.n', { 'sensor.n': '0' }).value, 'All are responding');
});

test('where a row leads: this dashboard, a tab, and never another site', () => {
  assert.deepEqual(M.target('bath', '/new-home/0'), { url: '/new-home/bath' }); assert.deepEqual(M.target('/new-home/bath', '/x'), { url: '/new-home/bath' }); assert.deepEqual(M.target('#lighting'), { tab: 'lighting' }); assert.deepEqual(M.target('#x'), { tab: 'home' });
  assert.deepEqual(M.target('//evil.example/x', '/a'), { url: '/evil.example/x' }); assert.deepEqual(M.target('javascript:x', '/a/0'), { url: '/a/javascript:x' });
});

test('without contact: the time stands at the top and every row is marked as not to be pressed; names are escaped', () => {
  const h = home({ 'camera.a': S('idle', { friendly_name: '<b>x' }), 'camera.b': 'idle' }), g = M.groupsOf(h, { groups: [{ title: '<i>', rows: [{ name: '<u>', entity: ['camera.a', 'camera.b'] }] }] }), x = M.moreHtml(h, g, Date.parse(AT), NOW);
  assert.match(x, /No connection. Last known 20:56/); assert.match(x, /aria-disabled="true"/); assert.match(x, /aria-haspopup="dialog"/); assert.ok(!/<u>|<i>/.test(x)); assert.ok(!M.listHtml(h, g[0].rows[0], 0, NOW).includes('<b>x')); assert.ok(!M.moreHtml(h, g, 0, NOW).includes('aria-disabled'));
});

test('3 000 entities: a drawing is quick', () => {
  const st = {}, entities = {}; for (let i = 0; i < 3000; i++) { st['sensor.s' + i] = String(i); entities['sensor.s' + i] = { device_id: 'd' + (i % 300) }; }
  const h = home(st, { entities }), g = M.groupsOf(h, {}); let ms = Infinity; const end = performance.now() + 20000;
  // The quickest round, and more rounds while the computer is busy with something else: code that needs longer than the limit never gets under it.
  for (let i = 0; i < 20 || (ms >= 20 && performance.now() < end); i++) { const a = performance.now(); M.moreHtml(h, g, 0, NOW); ms = Math.min(ms, performance.now() - a); } assert.ok(ms < 20, `${ms} ms`);
});

test('a robot is told in the language of the dashboard also when Home Assistant has not fetched its words, or has them in English', async () => {
  const L = await import(F + 'lang.js'), old = globalThis.fetch; globalThis.fetch = async () => ({ ok: true, json: async () => ({ Docked: 'I dockan', Mowing: 'Klipper' }) });
  const h = home({ 'vacuum.v': 'docked', 'lawn_mower.m': 'mowing' }), r = (e) => ({ kind: M.kindFor(h, [{ entity: e }]), ents: [{ entity: e }], name: e }), says = (e, f) => M.stateOf({ ...h, language: 'sv', locale: { language: 'sv' }, formatEntityState: f }, r(e), NOW).value;
  L.setLanguage('sv'); const info = { callWS: async (m) => (/data_info/.test(m.type) ? { url: '/d/', files: { 'lang/sv.json': 1 } } : { language: 'auto' }), language: 'sv', connection: {} }; await L.loadLanguage({ ...h, ...info });
  assert.equal(L.lang(h), 'sv', 'the pack is there'); assert.equal(says('vacuum.v', (s) => s.state), 'I dockan'); assert.equal(says('vacuum.v', () => 'Docked'), 'I dockan'); assert.equal(says('vacuum.v', () => 'Dockad'), 'Dockad', "Home Assistant's own word when it has one"); assert.equal(says('lawn_mower.m', undefined), 'Klipper');
  L.setLanguage(''); globalThis.fetch = old; assert.equal(M.stateOf({ ...h, formatEntityState: () => 'Docked' }, r('vacuum.v'), NOW).value, 'Docked');
});

const list = (h, rows) => { const g = M.groupsOf(h, { groups: [{ title: 'g', rows }] }); return [...M.listHtml(h, g[0].rows[0], 0, NOW).matchAll(/<span class="n">(.*?)<\/span>(?: <span class="v[^"]*">(.*?)<\/span><svg)?/g)].map((m) => [m[1], (m[2] || '').replace(/<[^>]+>/g, '')]); };
test('events: the latest first, then what has not happened yet, last what does not answer; the device by its own name, and what happened', () => {
  const at = (d, k) => new Date(2026, 11, d, ...k).toISOString(), ev = (state, name, event_type) => S(state, { friendly_name: name + ' Action', event_type });
  const names = ['Hall button', 'Kitchen button', 'Good night', 'Dimmer', 'Silent', 'Never', 'Backup'], ids = names.map((n, i) => 'event.e' + i), dev = Object.fromEntries(names.map((n, i) => ['d' + i, { id: 'd' + i, name: n }]));
  const h = home({ 'event.e0': ev(at(23, [15, 37]), names[0], 'single'), 'event.e1': ev(at(23, [19, 0]), names[1], 'hold_release'), 'event.e2': ev(at(22, [18, 9]), names[2], 'double'), 'event.e3': ev(at(22, [17, 7]), names[3], 'rotate_left'), 'event.e4': ev('unavailable', names[4]), 'event.e5': ev('unknown', names[5]), 'event.e6': ev(at(23, [5, 20]), names[6], 'completed') },
    { entities: Object.fromEntries(ids.map((e, i) => [e, { entity_id: e, device_id: 'd' + i }])), devices: dev }); h.formatEntityAttributeValue = (s, k) => (s.attributes[k] === 'completed' ? 'Completed' : s.attributes[k]);
  const want = [['Kitchen button', '19:00, held down'], ['Hall button', '15:37, pressed'], ['Backup', '05:20, Completed'], ['Good night', 'yesterday 18:09, pressed twice'], ['Dimmer', 'yesterday 17:07, rotate left'], ['Never', 'None yet'], ['Silent', 'Not responding']];
  assert.deepEqual(list(h, [{ name: 'Events', state: 'events' }]), want); assert.deepEqual(list(h, [{ name: 'Events', entity: [...ids].reverse() }]), want);
  assert.deepEqual(list(home({ 'event.a': ev(at(23, [9, 0]), 'A'), 'sensor.t': S(at(23, [10, 0]), { device_class: 'timestamp', friendly_name: 'Bell' }) }), [{ name: 'x', state: 'events', entity: ['event.a', 'sensor.t'] }]), [['Bell', '10:00'], ['A Action', '09:00']], 'without a registry the name is the entity\'s, and without a type only the time is said');
});

const BACKUPS = { event_types: ['completed', 'failed', 'in_progress'], friendly_name: 'Backup' };
test('a backup, a doorbell and a camera are told in our words, whatever language Home Assistant answers in', () => {
  const at = new Date(2026, 11, 22, 15, 37).toISOString(), said = (event_type, more = {}) => { const h = home({ 'event.x': S(at, { friendly_name: 'X', event_type, ...more }), 'event.y': S('unknown', { friendly_name: 'Y' }) }); h.formatEntityAttributeValue = () => 'Home Assistant\'s word'; return list(h, [{ name: 'Events', entity: ['event.x', 'event.y'] }])[0][1].replace(/^yesterday 15:37, /, ''); };
  assert.equal(said('completed', BACKUPS), 'the backup is done'); assert.equal(said('in_progress', BACKUPS), 'the backup is running'); assert.equal(said('completed'), 'Home Assistant\'s word', 'something else than a backup');
  for (const [k, w] of [['ring', 'rang'], ['motion', 'motion seen'], ['camera_motion', 'motion seen'], ['camera_person', 'someone was seen'], ['human', 'someone was seen'], ['camera_sound', 'a sound was heard'], ['package_detected', 'a parcel was seen'], ['vehicle', 'a vehicle was seen'], ['pet', 'an animal was seen'], ['smoke', 'smoke detected'], ['co', 'carbon monoxide detected'], ['battery_low', 'the battery is low'], ['entry_opened', 'opened'], ['multi_press_2', 'pressed twice'], ['double_short_release', 'pressed twice'], ['long_press_start', 'held down']]) assert.equal(said(k), w, k);
  for (const k of ['constructor', 'something_new']) assert.equal(said(k), 'Home Assistant\'s word', k);
});
test('"completed" and other shared states are told in the language of the dashboard when Home Assistant has no word for them, or only the English one', async () => {
  const L = await import(F + 'lang.js'), old = globalThis.fetch, pack = { Done: 'Færdig', Running: 'I gang', Error: 'Fejl', Closed: 'Lukket', On: 'Til', 'On (light)': 'Tændt' }; globalThis.fetch = async () => ({ ok: true, json: async () => pack });
  const at = new Date(2026, 11, 22, 15, 37).toISOString(), da = { language: 'da', locale: { language: 'da', time_format: '24' }, callWS: async (m) => (/data_info/.test(m.type) ? { url: '/d/', files: { 'lang/da.json': 1 } } : { language: 'auto' }), connection: {} };
  const event = (k, word) => { const h = { ...home({ 'event.x': S(at, { friendly_name: 'X', event_type: k }), 'event.y': S('unknown', { friendly_name: 'Y' }) }), ...da }; if (word) h.formatEntityAttributeValue = () => word; return list(h, [{ name: 'Events', entity: ['event.x', 'event.y'] }])[0][1].replace(/^.*, /, ''); };
  const state = (k, word) => M.plain({ ...home({ 'sensor.job': S(k) }), ...da, formatEntityState: (s) => word || s.state }, { entity: 'sensor.job' }, NOW);
  L.setLanguage('da'); await L.loadLanguage({ ...home({}), ...da }); try {
    assert.equal(L.lang(da), 'da', 'the pack is there');
    for (const [k, w] of [['completed', 'færdig'], ['in_progress', 'i gang'], ['error', 'fejl']]) assert.equal(event(k), w, k);
    assert.equal(event('completed', 'Completed'), 'færdig', 'the English word'); assert.equal(event('completed', 'Fuldført'), 'Fuldført', "Home Assistant's own word when it has one"); assert.equal(event('something_new'), 'something new');
    assert.equal(state('completed'), 'Færdig'); assert.equal(state('in_progress', 'In progress'), 'I gang'); assert.equal(state('closed'), 'Lukket'); assert.equal(state('completed', 'Fuldført'), 'Fuldført'); assert.equal(state('constructor'), 'constructor');
    const on = (e) => M.plain({ ...home({ [e]: 'on' }), ...da, formatEntityState: () => 'On' }, { entity: e }, NOW); assert.equal(on('light.a'), 'Tændt', 'a lamp is lit, not on'); assert.equal(on('switch.a'), 'Til');
  } finally { L.setLanguage(''); globalThis.fetch = old; }
});
test('an update is told in our words too', () => {
  const v = (s) => { const h = home({ 'update.core': s }); h.formatEntityState = () => 'Home Assistant\'s word'; return M.plain(h, { entity: 'update.core' }, NOW); };
  assert.equal(v('on'), 'Update available'); assert.equal(v('off'), 'Up to date'); assert.equal(v('unavailable'), 'Not responding');
});
test('a backup that failed is something to do: marked, first, and its group too, until one is done', () => {
  const at = (d, k) => new Date(2026, 11, d, k, 0).toISOString(), make = (event_type, reg = {}, attributes = BACKUPS) => home({ 'event.b': S(at(22, 5), { ...attributes, event_type }), 'event.bell': S(at(23, 19), { friendly_name: 'Bell', device_class: 'doorbell', event_type: 'ring' }), 'lock.a': 'locked' }, { entities: { 'event.b': reg } });
  const c = { groups: [{ title: 'one', rows: [{ name: 'Locks', state: 'security' }] }, { title: 'two', rows: [{ name: 'Events', state: 'events' }] }] }, row = (h) => rowsOf(h, c).Events.s, order = (h) => M.orderOf(h, M.groupsOf(h, c), NOW);
  const failed = make('failed'); assert.deepEqual(row(failed), { value: 'The backup failed yesterday 05:00', alert: true }); assert.deepEqual(order(failed), [1, 0]);
  assert.match(M.moreHtml(failed, M.groupsOf(failed, c), 0, NOW), /class="v mark"><svg/); assert.deepEqual(list(failed, [{ name: 'Events', state: 'events' }]), [['Backup', 'yesterday 05:00, the backup failed'], ['Bell', '19:00, rang']], 'first, though it is the older one');
  assert.match(M.listHtml(failed, M.groupsOf(failed, c)[1].rows[0], 0, NOW), /class="v alert"[^]*the backup failed/);
  const known = make('failed', { platform: 'backup' }, { friendly_name: 'Backup' }); assert.equal(row(known).alert, true, 'known by its integration');
  const other = make('failed', {}, { friendly_name: 'Request' }); assert.equal(row(other).alert, undefined, 'a failed event of another kind is not a backup');
  for (const k of ['completed', 'in_progress']) { const h = make(k); assert.deepEqual(row(h), { value: 'Latest 19:00' }); assert.deepEqual(order(h), [0, 1]); }
  const mixed = rowsOf(failed, { groups: [{ title: 'g', rows: [{ name: 'r', entity: ['lock.a', 'event.b'] }] }] }).r.s; assert.equal(mixed.alert, true); assert.match(mixed.value, /the backup failed/);
});

test('a text sensor gets the setting\'s own word for calm, and never when it does not answer', () => {
  const v = (state, calm = { None: 'All are fine' }, entity = 'sensor.w') => { const h = home({ 'sensor.w': state, 'sensor.w2': 'None' }); return M.stateOf(h, M.groupsOf(h, { groups: [{ title: 'g', rows: [{ name: 'Plants', entity, calm }] }] })[0].rows[0], NOW).value; };
  assert.equal(v('None'), 'All are fine'); assert.equal(v('none'), 'All are fine'); assert.equal(v('Monstera, Ficus'), 'Monstera, Ficus'); assert.equal(v('0', { 0: 'Nothing to water' }), 'Nothing to water');
  for (const s of ['unavailable', 'unknown']) assert.equal(v(s, { None: 'All are fine', unavailable: 'All are fine', unknown: 'All are fine' }), 'Not responding');
  for (const c of [null, 'x', 7, [], { None: '' }, { None: 3 }, { constructor: {} }]) assert.equal(v('None', c), 'None');
  assert.equal(v('None', undefined, ['sensor.w', 'sensor.w2']), 'All are fine', 'said once'); assert.equal(v('Ficus', undefined, ['sensor.w', 'sensor.w2']), 'Ficus, All are fine');
});
