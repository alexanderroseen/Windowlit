/* Clean under the picture of the house: the rooms are chosen in the picture, and one order goes to each robot. */
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const F = '../custom_components/windowlit/www/windowlit/fn/';
const { cleanRooms, modeAria, modeKey, modeSign, pressed } = await import(F + 'house-mode.js'), { HouseClean } = await import(F + 'dashboard-clean.js');
const ALL = 16384 | 8192 | 16 | 4, room = (id, nameLabel, area_id = id, more = {}) => ({ id, nameLabel, area_id, lights: [], ...more });
const ROOMS = [room('kitchen', 'Kitchen'), room('dining', 'Dining', 'kitchen'), room('hall', 'Hall'), room('attic', 'Attic'), room('cellar', 'Cellar'), room('outdoor', 'Garden', 'hall', { surface: 0 })];
const MAPS = { 'vacuum.up': { area_mapping: { kitchen: ['1'], hall: ['2'] }, last_seen_segments: [{ id: '1' }, { id: '2' }, { id: '3' }] }, 'vacuum.down': { area_mapping: { cellar: ['7'] }, last_seen_segments: [{ id: '7' }, { id: '8' }] } };
function screen(o = {}) {
  const robot = (id, name) => ({ entity_id: id, state: 'docked', attributes: { friendly_name: name, supported_features: ALL } });
  const s = { calls: [], said: [], lost: false, no: null, h: { connected: true, language: 'en', services: { vacuum: { clean_area: {} } }, areas: { kitchen: { name: 'Kitchen' }, hall: { name: 'Hall' }, cellar: { name: 'Cellar' } }, devices: {},
    entities: { 'vacuum.up': { device_id: 'd1' }, 'vacuum.down': { device_id: 'd2' }, 'sensor.r': { device_id: 'd1', translation_key: 'current_room' } },
    states: { 'vacuum.up': robot('vacuum.up', 'Upper'), 'vacuum.down': robot('vacuum.down', 'Lower'), 'sensor.r': { state: 'unknown', attributes: {} } } } };
  s.can = () => cleanRooms(s.h, ROOMS, o.maps || MAPS); s.C = new HouseClean({ hass: () => s.h, lost: () => s.lost, can: s.can, rooms: () => ROOMS, say: (x) => s.said.push(x), redraw: () => s.C.read() });
  s.C.send = async (c) => { if (s.no) throw s.no; s.calls.push([c.service, c.data, c.target.entity_id]); };
  s.set = (e, state) => { s.h = { ...s.h, states: { ...s.h.states, [e]: { ...s.h.states[e], state } } }; s.C.read(); }; s.signs = () => ROOMS.map((r) => modeSign(s.h, 'clean', ROOMS, r, s.C.state()));
  s.end = () => { for (const r of s.C.runs.values()) clearTimeout(r.timer); for (const e of [...s.C.waits.keys()]) s.C.settle(e); }; return s;
}
test('only rooms that a robot knows by their area can be chosen, and nothing without the connection of rooms to areas', () => {
  assert.deepEqual([...screen().can().keys()], ['kitchen', 'dining', 'hall', 'cellar']); assert.equal(screen({ maps: {} }).can().size, 0); const s = screen(); assert.equal(s.C.press('attic'), false); assert.equal(pressed(s.h, 'clean', ROOMS[3], s.C.state()), null); assert.equal(s.signs()[3], '');
});
test('two rooms of one area are chosen together, counted as they are drawn and sent once', async () => {
  const s = screen(); s.C.press('dining'); const x = s.C.state(); assert.equal(pressed(s.h, 'clean', ROOMS[0], x), true); assert.equal(pressed(s.h, 'clean', ROOMS[2], x), false); assert.match(s.C.html(), /Clean 2 rooms/);
  await s.C.go(); assert.deepEqual(s.calls, [['clean_area', { cleaning_area_id: ['kitchen'] }, 'vacuum.up']]); assert.match(s.said.at(-1), /^Upper goes to Kitchen,? (and|&) Dining\.$/); s.end();
});
test('one order for each robot, in the order the rooms were pressed', async () => {
  const s = screen(); for (const r of ['hall', 'cellar', 'kitchen']) s.C.press(r); assert.match(s.C.html(), /Clean 4 rooms/); await s.C.go();
  assert.deepEqual(s.calls, [['clean_area', { cleaning_area_id: ['hall', 'kitchen'] }, 'vacuum.up'], ['clean_area', { cleaning_area_id: ['cellar'] }, 'vacuum.down']]); assert.deepEqual(s.C.picked, []); s.end();
});
test('a second press takes the room away, and one alone is named on the button', () => { const s = screen(); s.C.press('hall'); assert.match(s.C.html(), /Clean Hall</); s.C.press('hall'); assert.match(s.C.html(), /Press the rooms to be cleaned/); assert.doesNotMatch(s.C.html(), /data-clean="go"/); });
test('while it cleans: the room it is in, Pause, Continue and Send home, and no new rooms that would break off the run', async () => {
  const s = screen(); s.C.press('hall'); s.C.press('kitchen'); await s.C.go(); assert.equal(s.C.press('hall'), true); assert.match(s.said.at(-1), /Send it home/); assert.deepEqual(s.C.picked, []);
  s.set('vacuum.up', 'cleaning'); s.set('sensor.r', 'Hall'); assert.match(s.signs()[2], /<b>Cleaning<\/b>/); assert.doesNotMatch(s.signs()[0], /Cleaning/); assert.match(modeAria(s.h, 'clean', ROOMS, ROOMS[0], s.C.state()), /In this cleaning run/);
  assert.match(s.C.html(), /data-clean="pause".*data-clean="home"/); s.calls.length = 0; await s.C.act('pause', 'vacuum.up'); assert.deepEqual(s.calls, [['pause', {}, 'vacuum.up']]); s.C.act('pause', 'vacuum.up'); assert.equal(s.calls.length, 1); assert.match(s.C.html(), /aria-disabled/);
  s.set('vacuum.up', 'paused'); assert.doesNotMatch(s.C.html(), /aria-disabled/); assert.match(s.C.html(), /data-clean="on"/); await s.C.act('on', 'vacuum.up'); assert.equal(s.calls.at(-1)[0], 'start'); s.set('vacuum.up', 'cleaning');
  await s.C.act('home', 'vacuum.up'); assert.equal(s.calls.at(-1)[0], 'return_to_base'); assert.equal(s.C.runs.size, 0); s.end();
});
test('the other robot can be sent off while one is out', () => { const s = screen(); s.set('vacuum.up', 'cleaning'); s.C.press('cellar'); assert.deepEqual(s.C.picked, ['cellar']); assert.match(s.C.html(), /Upper.*Clean Cellar/s); s.h.states['vacuum.up'].attributes.friendly_name = 'Robo Up  Robo Up'; assert.equal(s.C.name('vacuum.up'), 'Robo Up'); });
test('a stop in the dock in the middle of a run does not end it, a long one does', async () => {
  const s = screen(); let now = 1e9; s.C.now = () => now; s.C.press('hall'); await s.C.go(); s.set('vacuum.up', 'cleaning'); s.set('vacuum.up', 'docked'); s.set('vacuum.up', 'cleaning'); assert.equal(s.C.state().run.size, 1); s.set('vacuum.up', 'docked'); now += 11 * 60e3; s.C.read(); assert.equal(s.C.runs.size, 0); s.end();
});
test('a no keeps the choice, a fault and a lost contact send nothing, and one that does not leave is told', async (c) => {
  const s = screen(); s.C.press('hall'); s.no = new Error('wrong map'); await s.C.go(); assert.match(s.said.at(-1), /Could not change Upper: wrong map/); assert.deepEqual(s.C.picked, ['hall']); assert.equal(s.C.runs.size, 0);
  s.lost = true; s.no = null; s.C.act('go'); s.C.press('kitchen'); assert.equal(s.calls.length, 0); assert.equal(s.said.at(-1), 'No connection to Home Assistant'); s.lost = false; s.C.clear(); s.set('vacuum.up', 'error'); s.C.press('hall'); assert.match(s.said.at(-1), /fault/); assert.deepEqual(s.C.picked, []);
  const q = screen(); c.mock.timers.enable({ apis: ['setTimeout'] }); q.C.press('hall'); await q.C.go(); c.mock.timers.tick(3 * 60e3); assert.equal(q.said.at(-1), 'Upper has not started.'); assert.equal(q.C.runs.size, 0);
});
test('the signs are written again when a room is chosen, and a name is never markup', () => {
  const s = screen(), k = () => JSON.stringify(modeKey(s.h, 'clean', ROOMS, s.C.state())), was = k(); s.C.press('hall'); assert.notEqual(k(), was); s.h.states['vacuum.up'].attributes.friendly_name = '<img src=x>'; s.set('vacuum.up', 'cleaning'); assert.doesNotMatch(s.C.html(), /<img/);
  assert.doesNotMatch(modeSign(s.h, 'clean', [{ ...ROOMS[2], nameLabel: '<img>' }], { ...ROOMS[2], nameLabel: '<img>' }, s.C.state()), /<img/); assert.equal(modeSign(s.h, 'clean', ROOMS, ROOMS[2], undefined), '');
});
