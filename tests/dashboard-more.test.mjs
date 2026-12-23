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

test('without the setting the rows come from the home, grouped, and only those it has', () => {
  const h = home({ 'lock.a': 'locked', 'binary_sensor.d': door('off'), 'camera.a': 'idle', 'camera.b': 'streaming', 'vacuum.v': 'docked', 'plant.p': 'ok', 'todo.home': '2', 'todo.shop': '14', 'media_player.k': S('playing', { friendly_name: 'Kitchen' }), 'light.y': 'on', 'lawn_mower.m': 'docked', 'event.bell': S(AT, { device_class: 'doorbell' }), 'camera.hid': 'idle', 'sensor.cpu': '4' },
    { entities: { 'camera.hid': { hidden: true }, 'todo.shop': { platform: 'shopping_list' }, 'light.y': { area_id: 'yard' } }, areas: { yard: { area_id: 'yard', name: 'Garden' } } });
  const r = rowsOf(h, {}), v = Object.fromEntries(Object.entries(r).map(([k, x]) => [k, x.s.value]));
  assert.deepEqual(v, { Security: 'Locked and closed', Cameras: '2 live', 'House cleaning': 'docked', Events: 'Latest 20:56', 'To do': '2 to do', Music: 'Playing: Kitchen', 'Outdoor lighting': 'Lit', Plants: 'All are fine', Garden: 'docked' });
  assert.equal(r['Outdoor lighting'].path, '#lighting'); assert.equal(r['Outdoor lighting'].s.lit, true); assert.equal(r.Music.group, 'Everyday');
  const c = rowsOf(home({ 'sensor.el': '5', 'sensor.p': '0', 'sensor.km': S('300', { unit_of_measurement: 'km' }) }), { energy: { power: 'sensor.el' }, parcels: 'sensor.p', car: 'sensor.km', view3d: '/3d' });
  assert.deepEqual(Object.keys(c), ['Parcels', 'Car', 'Electricity', 'The house in 3D']); assert.equal(c.Parcels.s.value, 'None on the way'); assert.equal(c['The house in 3D'].path, '/3d');
});

test('what does not answer says so, in every kind, also when it is gone from Home Assistant', () => {
  const ent = { security: 'lock.a', cameras: 'camera.a', cleaning: 'vacuum.a', air: 'sensor.a', events: 'event.a', todo: 'todo.a', appliances: 'sensor.a', music: 'media_player.a', parcels: 'sensor.a', bins: 'calendar.a', car: 'sensor.a', outdoor: 'light.a', bath: 'climate.a', plants: 'plant.a', garden: 'lawn_mower.a', power: 'sensor.a', devices: 'sensor.a', lights: 'light.a', plain: 'sensor.a' };
  assert.deepEqual(Object.keys(ent).sort(), Object.keys(M.KINDS).sort());
  for (const [k, e] of Object.entries(ent)) {
    assert.equal(say(k, e, { [e]: S('unavailable', { start_time: '2026-12-24 06:00:00', current_temperature: 39 }) }).value, 'Not responding', k); assert.equal(say(k, e, {}).value, 'Not responding', k + ', gone');
    if (k !== 'events') assert.equal(say(k, e, { [e]: 'unknown' }).value, 'Not responding', k + ', unknown');
    assert.equal(say(undefined, e, {}).value, 'Not responding', k + ', worked out from the entity');
  }
  assert.equal(M.stateOf(home({}), { name: 'x', kind: 'security', ents: null }, NOW).value, 'Not responding');
});

test('a promise is only made when all have answered', () => {
  const L = ['lock.a', 'binary_sensor.d'], sec = (a, d) => say('security', L, { 'lock.a': a, 'binary_sensor.d': door(d) });
  assert.deepEqual(sec('locked', 'off'), { value: 'Locked and closed' }); assert.deepEqual(sec('unavailable', 'off'), { value: '1 not responding', alert: true }); assert.deepEqual(sec('unlocked', 'on'), { value: '1 unlocked, 1 open', alert: true }); assert.equal(sec('jammed', 'unavailable').value, '1 unlocked, 1 not responding'); assert.equal(sec('locking', 'off').alert, true);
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
  assert.match(x, /No contact since 20:56/); assert.match(x, /aria-disabled="true"/); assert.match(x, /aria-haspopup="dialog"/); assert.ok(!/<u>|<i>/.test(x)); assert.ok(!M.listHtml(h, g[0].rows[0], 0, NOW).includes('<b>x')); assert.ok(!M.moreHtml(h, g, 0, NOW).includes('aria-disabled'));
});

test('3 000 entities: a drawing is quick', () => {
  const st = {}, entities = {}; for (let i = 0; i < 3000; i++) { st['sensor.s' + i] = String(i); entities['sensor.s' + i] = { device_id: 'd' + (i % 300) }; }
  const h = home(st, { entities }), g = M.groupsOf(h, {}), a = performance.now(); for (let i = 0; i < 20; i++) M.moreHtml(h, g, 0, NOW); assert.ok((performance.now() - a) / 20 < 20);
});
