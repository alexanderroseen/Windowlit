import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis;
const P = '../custom_components/windowlit/www/windowlit/fn/';
const { roomStates, recentEvents, lampColour, MAX_POOLS } = await import(P + 'quick-room-state.js');
const { roomFacts } = await import(P + 'room-facts.js');
const { lastEvent } = await import(P + 'quick-badges.js');

const NOW = Date.parse('2026-12-23T18:00:00Z'), ago = (min) => new Date(NOW - min * 60e3).toISOString();
// things: [entity id, state, attributes, registry entry, minutes since it changed]
function home(things, more = {}) {
  const states = {}, entities = {};
  for (const [id, state, attributes = {}, reg = {}, min = 600] of things) { states[id] = { state, attributes, last_changed: ago(min) }; entities[id] = { entity_id: id, ...reg }; }
  return { states, entities, devices: {}, areas: {}, connected: true, ...more };
}
const at = (area_id) => ({ area_id });
const room = (id, light = [], more = {}) => ({ id, nameLabel: id[0].toUpperCase() + id.slice(1), light, box: [0, 0, 0.5, 0.5], lamps: light.map((entity, i) => ({ entity, xy: [0.1 + i / 20, 0.2] })), ...more });
const see = (h, rooms, view) => roomStates(h, rooms, { width: 800, height: 600, evening: true, now: NOW, ...view });
const one = (s, id) => s.rooms.find((r) => r.id === id);
const temp = { device_class: 'temperature', unit_of_measurement: '°C' };
const lamp = (id, state = 'on', attributes = {}, reg = {}) => [`light.${id}`, state, attributes, reg];
const many = (n, name = 'l') => Array.from({ length: n }, (_, i) => `light.${name}${i}`);

test('lit rooms come first, most lit first, rooms without lamps last', () => {
  const h = home([lamp('a', 'off'), lamp('b'), lamp('c'), lamp('d'), lamp('e', 'off')]);
  const s = see(h, [room('attic'), room('bath', ['light.a']), room('hall', ['light.b']), room('kitchen', ['light.c', 'light.d', 'light.e'])]);
  assert.deepEqual(s.rooms.map((r) => [r.id, r.lamps.on, r.lamps.total]), [['kitchen', 2, 3], ['hall', 1, 1], ['bath', 0, 1], ['attic', 0, 0]]);
  assert.deepEqual(s.lamps, { on: 3, total: 5 });
});

test('a room without lamps and sensors is there, with nothing to show', () => {
  assert.deepEqual(see(home([]), [room('attic')]).rooms, [{ id: 'attic', name: 'Attic', area: null, lamps: { on: 0, total: 0, unavailable: 0 }, temperature: null, event: null,
    glow: { mode: 'none', strength: 0, colour: null, white: true, pools: [] }, dots: [], turnOff: null }]);
});

test('a room without lamps still has its temperature and event when it knows its area', () => {
  const h = home([['sensor.t', '21.4', temp, at('a1')], ['binary_sensor.d', 'on', { device_class: 'door', friendly_name: 'Hatch' }, at('a1'), 5]]);
  const r = see(h, [room('attic', [], { area_id: 'a1' })]).rooms[0];
  assert.deepEqual(r.temperature, { value: 21.4, unit: '°C', entity: 'sensor.t', available: true, show: true });
  assert.equal(r.event.text, 'Hatch was opened');
});

test('unavailable: counted, never lit, never sent a command, no temperature shown', () => {
  const h = home([lamp('ok', 'on', {}, at('a1')), lamp('dead', 'unavailable', {}, at('a1')), ['sensor.t', 'unavailable', temp, at('a1')], ['binary_sensor.d', 'unavailable', { device_class: 'door' }, at('a1'), 3]]);
  const r = see(h, [room('hall', ['light.ok', 'light.dead', 'light.gone'])]).rooms[0];
  assert.deepEqual(r.lamps, { on: 1, total: 2, unavailable: 1 });
  assert.deepEqual(r.temperature, { value: null, unit: '°C', entity: 'sensor.t', available: false, show: false });
  assert.equal(r.event, null);
  assert.deepEqual(r.glow.pools.map((p) => p.entity), ['light.ok']);
  assert.deepEqual(r.dots.map((d) => [d.entity, d.on, d.available]), [['light.ok', true, true], ['light.dead', false, false]]);
  assert.deepEqual(r.turnOff.call.target.entity_id, ['light.ok']);
  const dead = see(home([lamp('dead', 'unavailable')]), [room('hall', ['light.dead'])]).rooms[0];
  assert.equal(dead.glow.mode, 'none'); assert.equal(dead.turnOff, null);
});

test('no connection, no states and no rooms do not break anything', () => {
  for (const h of [null, undefined, {}, { states: {} }]) assert.equal(see(h, [room('hall', ['light.a'])]).rooms[0].lamps.total, 0);
  for (const r of [null, undefined, [], [null, {}]]) assert.deepEqual(see(home([]), r).rooms, []);
  assert.equal(see(home([lamp('a')], { connected: false }), [room('hall', ['light.a'])]).rooms[0].turnOff, null);
});

test('temperature is shown from 60 x 30 px in the picture, zoom included', () => {
  const h = home([['sensor.t', '20', temp, at('a1')]]), show = (box, view) => see(h, [room('hall', [], { area_id: 'a1', box })], view).rooms[0].temperature.show;
  assert.equal(show([0, 0, 0.075, 0.05]), true);
  assert.equal(show([0, 0, 0.074, 0.05]), false); assert.equal(show([0, 0, 0.075, 0.049]), false);
  assert.equal(show([0, 0, 0.04, 0.03]), false); assert.equal(show([0, 0, 0.04, 0.03], { zoom: 2 }), true);
  assert.equal(show(null), false); assert.equal(show([0, 0, 1, 1], { width: 0 }), false);
});

test('the temperature is the one the room sheet shows, not the freezer', () => {
  const h = home([['sensor.freezer', '-18', temp, at('a1')], ['sensor.air', '21', temp, { area_id: 'a1', device_id: 'd' }], ['sensor.moist', '40', { device_class: 'humidity' }, { device_id: 'd' }],
    ['sensor.chosen', '19', temp, at('a3')], ['sensor.x', '15', temp, at('a2')]], { areas: { a2: { temperature_entity_id: 'sensor.chosen' } } });
  const s = see(h, [room('kitchen', [], { area_id: 'a1' }), room('hall', [], { area_id: 'a2' })]);
  for (const [id, area, value] of [['kitchen', 'a1', 21], ['hall', 'a2', 19]]) { const { show, ...x } = one(s, id).temperature; assert.deepEqual(x, roomFacts(h, area).temperature); assert.equal(x.value, value); }
});

test('events: newest first, 30 minutes, same choice and words as the pill in the card', () => {
  const door = (n) => ({ device_class: 'door', friendly_name: n });
  const h = home([['binary_sensor.front', 'off', door('Front door'), at('a1'), 4], ['binary_sensor.back', 'on', door('Back door'), at('a2'), 12], ['lock.old', 'locked', {}, at('a1'), 31],
    ['person.kim', 'home', { friendly_name: 'Kim' }, {}, 2], ['cover.blind', 'open', { device_class: 'blind' }, at('a1'), 1], ['binary_sensor.later', 'on', door('Later'), at('a1'), -5], ['binary_sensor.secret', 'on', door('Secret'), { area_id: 'a1', hidden: true }, 1]]);
  assert.deepEqual(recentEvents(h, NOW).map((e) => e.text), ['Kim came home', 'Front door was closed', 'Back door was opened']);
  const s = see(h, [room('hall', [], { area_id: 'a1' }), room('yard', [], { area_id: 'a2' }), room('attic')]);
  assert.equal(s.event.entity, 'person.kim'); assert.equal(s.event.at, NOW - 2 * 60e3);
  const { 'binary_sensor.secret': _, ...states } = h.states;      // the pill in the card does not leave out hidden entities
  assert.ok(lastEvent({ ...h, states }, NOW).text.startsWith(s.event.text));
  assert.deepEqual(['hall', 'yard', 'attic'].map((id) => one(s, id).event?.entity), ['binary_sensor.front', 'binary_sensor.back', undefined]);
});

test('a restart of Home Assistant is not a row of doors being closed', () => {
  const doors = Array.from({ length: 6 }, (_, i) => [`binary_sensor.d${i}`, 'off', { device_class: 'door' }, {}, 10 - i / 10]);
  assert.deepEqual(recentEvents(home(doors), NOW), []);
  assert.deepEqual(recentEvents(home([...doors, ['binary_sensor.real', 'on', { device_class: 'door' }, {}, 3]]), NOW).map((e) => e.entity), ['binary_sensor.real']);
});

test('one lit lamp out of several gets a pool with its own strength and colour', () => {
  const h = home([lamp('a', 'on', { brightness: 128, color_mode: 'hs', rgb_color: [255, 0, 0] }), lamp('b', 'off'), lamp('c', 'on', { brightness: 255 })]);
  const g = see(h, [room('hall', ['light.a', 'light.b', 'light.c'])]).rooms[0].glow;
  assert.equal(g.mode, 'pools');
  assert.deepEqual(g.pools, [{ entity: 'light.a', xy: [0.1, 0.2], strength: 0.68, colour: [255, 0, 0], white: false }, { entity: 'light.c', xy: [0.2, 0.2], strength: 1, colour: null, white: true }]);
});

test('everything lit alike is one light for the room; different strength or colour is not', () => {
  const mode = (x, y) => see(home([lamp('a', 'on', x), lamp('b', 'on', y)]), [room('hall', ['light.a', 'light.b'])]).rooms[0].glow.mode;
  assert.equal(mode({ brightness: 200 }, { brightness: 205 }), 'room');
  assert.equal(mode({ brightness: 200 }, { brightness: 60 }), 'pools');
  assert.equal(mode({ rgb_color: [255, 0, 0] }, { rgb_color: [0, 0, 255] }), 'pools');
  assert.equal(mode({}, { color_mode: 'color_temp', rgb_color: [255, 167, 87] }), 'room');
});

test('at most eight pools in the picture, a whole room at a time, partly lit rooms first', () => {
  const A = many(6, 'a'), B = many(4, 'b'), C = many(3, 'c'), D = many(9, 'd');
  const h = home([...A, ...B, ...C, ...D].map((id, i) => [id, id.endsWith('0') && !id.includes('c') ? 'off' : 'on', { brightness: 100 + 10 * i % 150 }]));
  const s = see(h, [room('all', C, { surface: 0.9 }), room('big', A, { surface: 0.5 }), room('mid', B, { surface: 0.3 }), room('many', D, { surface: 0.1 })]);
  assert.deepEqual(['big', 'mid', 'all', 'many'].map((id) => [id, one(s, id).glow.mode, one(s, id).glow.pools.length]), [['big', 'pools', 5], ['mid', 'pools', 3], ['all', 'room', 0], ['many', 'room', 0]]);
  assert.equal(s.rooms.reduce((n, r) => n + r.glow.pools.length, 0), MAX_POOLS);
});

test('without a place in the picture one lamp of many lights the room weakly, not fully', () => {
  const ids = many(5), h = home(ids.map((id, i) => [id, i ? 'off' : 'on', { brightness: 255 }])), g = see(h, [room('hall', ids, { lamps: [] })]).rooms[0].glow;
  assert.equal(g.mode, 'room'); assert.equal(g.strength, 0.48);
});

test('a group is counted as its lamps, and they stand where the group is placed', () => {
  const h = home([lamp('group', 'on', { entity_id: ['light.a', 'light.b'] }), lamp('a', 'on', { brightness: 50 }), lamp('b', 'on', { brightness: 255 }), lamp('c', 'off')]);
  const r = see(h, [room('hall', ['light.group', 'light.c'])]).rooms[0];
  assert.deepEqual(r.lamps, { on: 2, total: 3, unavailable: 0 });
  assert.deepEqual(r.glow.pools.map((p) => [p.entity, p.strength]), [['light.b', 1]]);
  assert.deepEqual(r.turnOff.call.target.entity_id, ['light.a', 'light.b']);
});

test('the day picture has dots for lit lamps and no light; the evening picture the other way round', () => {
  const h = home([lamp('a', 'on', { friendly_name: 'Hall ceiling' }), lamp('b', 'off')]), rooms = [room('hall', ['light.a', 'light.b'])], shown = (view) => see(h, rooms, view).rooms[0].dots.map((d) => d.show);
  const day = see(h, rooms, { evening: false }).rooms[0];
  assert.equal(day.glow.mode, 'none'); assert.equal(day.dots[0].name, 'Ceiling');
  assert.deepEqual(shown({ evening: false }), [true, false]); assert.deepEqual(shown({}), [false, false]); assert.deepEqual(shown({ zoom: 2 }), [true, true]);
  for (const [sun, evening] of [['below_horizon', true], ['above_horizon', false]]) assert.equal(see(home([['sun.sun', sun]]), rooms, { evening: undefined }).evening, evening);
});

test('turn off everything in the room: only what is lit, as one call', () => {
  const h = home([lamp('a'), lamp('b', 'off'), ['switch.c', 'on']]);
  assert.deepEqual(see(h, [room('hall', ['light.a', 'light.b'])]).rooms[0].turnOff, { count: 1, call: { domain: 'light', service: 'turn_off', data: {}, target: { entity_id: ['light.a'] } } });
  assert.equal(see(h, [room('hall', ['light.a', 'switch.c'])]).rooms[0].turnOff.call.domain, 'homeassistant');
});

test('broken colours are no colour, and nothing given is changed', () => {
  for (const rgb_color of [null, [1, 2], ['x', 1, 2], [0, 0, 0]]) assert.deepEqual(lampColour({ attributes: { rgb_color } }), { colour: null, white: true });
  const h = home([lamp('a'), lamp('b', 'off')]), rooms = [room('hall', ['light.a', 'light.b'])], before = JSON.stringify([h, rooms]);
  see(h, rooms); assert.equal(JSON.stringify([h, rooms]), before);
});

test('a large home: less work than asking the room sheet for every room', () => {
  const things = [], rooms = [];
  for (let r = 0; r < 20; r++) { const ids = many(5, `r${r}_`); rooms.push(room(`room${r}`, ids)); ids.forEach((id) => things.push([id, 'on', {}, at(`a${r}`)])); for (let i = 0; i < 195; i++) things.push([`sensor.r${r}_${i}`, '20', i % 9 ? {} : temp, { area_id: `a${r}`, device_id: `d${r}_${i % 40}` }]); }
  const h = home(things), cpu = (f) => { f(); const c = process.cpuUsage(); for (let i = 0; i < 3; i++) f(); return process.cpuUsage(c).user; };
  const all = cpu(() => see(h, rooms)), sheet = cpu(() => rooms.map((_, r) => roomFacts(h, `a${r}`)));
  assert.ok(all < sheet, `${all} < ${sheet} microseconds`);
});
