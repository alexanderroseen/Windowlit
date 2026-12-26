/* Lamps on a smart wall switch or in a smart plug: the lamp is switch.* in Home Assistant. It is a lamp when it is connected to a drawn lamp, and never by its name. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { TYPES, drawn } from './lamp-home.mjs';
const F = '../custom_components/windowlit/www/windowlit/fn/';
const { fillRoomLights } = await import(F + 'room-lights.js'), C = await import(F + 'quick-room-list.js'), D = await import(F + 'dashboard-lamps.js'), L = await import(F + 'dashboard-lighting.js'), Q = await import(F + 'quick-room-sheet.js'), { ready } = await import(F + 'ask-first.js');

// ---------- the drawing: which switches are lamps ----------
const wall = (id, a, b) => ({ id, a, b, t: 0.2, storey: 0 }), square = (x0, x1) => [[x0, 0], [x1, 0], [x1, 4], [x0, 4]];
const plan = (items) => ({ v: 1, use: true, ceilHeight: 2.4, storeys: 1, building: { type: 'villa' }, openings: [], roof: 'flat', bodyList: [{ id: 'k1', storeys: 1, ceilHeight: 2.4, roof: { form: 'flat' } }],
  wallList: [wall('a', [0, 0], [8, 0]), wall('b', [8, 0], [8, 4]), wall('c', [8, 4], [0, 4]), wall('d', [0, 4], [0, 0]), wall('e', [4, 0], [4, 4])],
  room: [{ id: 'kitchen', nameLabel: 'Kitchen', p: square(0, 4), storey: 0 }, { id: 'hall', nameLabel: 'Hall', p: square(4, 8), storey: 0 }], items });
const empty = await drawn(plan(undefined)), box = Object.fromEntries(empty.room.map((r) => [r.id, r.box]));
const item = (type, room) => ({ type, nameLabel: type, x: (box[room][0] + box[room][2]) / 2, z: (box[room][1] + box[room][3]) / 2, y: 0, aimDir: 0, m: TYPES[type].m, f: TYPES[type].f });
/* The drawing is built without links and then connected, as layerOn() does it, so that the rule here is tested and not what the drawing tool lets through. */
const lights = async (list) => {
  const id = (i) => `fm_thing${String(i).padStart(3, '0')}`, d = await drawn(plan(Object.fromEntries(list.map(([type, room], i) => [id(i), item(type, room)]))));
  assert.equal(Object.keys(d.planItems).length, list.length); d.hooks.lampObject = {}; for (const [i, [, , ent]] of list.entries()) { d.hooks.lampObject[id(i)] = d.planItems[id(i)].ent = ent; if (ent.startsWith('light.')) { const { x, z } = d.planItems[id(i)]; d.lamps.push({ object: id(i), entity: ent, x, y: 1, z }); } }
  fillRoomLights(d); return { d, of: Object.fromEntries(d.room.map((r) => [r.id, r.light])) };
};

test('only switches: each is a lamp in the room where its lamp is drawn', async () => {
  const { d, of } = await lights([['floorLamp', 'kitchen', 'switch.kitchen_ceiling_light'], ['pendant', 'hall', 'switch.relay_2']]);
  assert.deepEqual(of, { kitchen: ['switch.kitchen_ceiling_light'], hall: ['switch.relay_2'] }); assert.deepEqual(d.roomGroups.map((g) => g.light), [['switch.kitchen_ceiling_light'], ['switch.relay_2']]);
});
test('switches and lights together, and two drawn lamps on one switch are one', async () => {
  const { of } = await lights([['floorLamp', 'kitchen', 'light.desk'], ['pendant', 'kitchen', 'switch.ceiling'], ['floorLamp', 'kitchen', 'switch.ceiling'], ['floorLamp', 'hall', 'light.hall']]);
  assert.deepEqual(of, { kitchen: ['light.desk', 'switch.ceiling'], hall: ['light.hall'] });
});
test('what is connected to something else than a lamp is no lamp, whatever it is called', async () => {
  const { validItems } = await import(F + 'kit.js');
  const other = Object.keys(TYPES).filter((t) => TYPES[t].group !== 'Lighting' && !TYPES[t].lm && [].concat(TYPES[t].linking || [])[0] !== 'light' && TYPES[t].m && !/curtain|slidingPanel/i.test(t) && validItems('fm_thing001', item(t, 'kitchen')) === true).slice(0, 590); assert.ok(other.length > 50); for (const t of ['grill', 'fridge', 'dishwasher', 'ceilingFan']) assert.ok(other.includes(t), t);
  const { of } = await lights([...other.map((t) => [t, 'kitchen', 'switch.light_' + t.toLowerCase()]), ['floorLamp', 'hall', 'light.hall']]); assert.deepEqual(of, { kitchen: [], hall: ['light.hall'] });
  assert.deepEqual((await lights([['floorLamp', 'kitchen', 'sensor.lamp_power'], ['floorLamp', 'kitchen', 'binary_sensor.lamp']])).of, { kitchen: [], hall: [] });
});
test('a switch that nothing drawn is connected to is not counted, and lamps somebody has listed are left alone', async () => {
  const { d } = await lights([['floorLamp', 'kitchen', 'light.desk']]); for (const g of [...d.room, ...d.roomGroups]) g.light = []; d.lamps.push({ entity: 'switch.lamp_outlet', x: 2, y: 1, z: 2 }); fillRoomLights(d); assert.deepEqual(d.room.flatMap((r) => r.light), ['light.desk']);
  const own = (await lights([['floorLamp', 'kitchen', 'switch.a']])).d; own.room[1].light = ['light.own']; own.room[0].light = []; assert.equal(fillRoomLights(own), false); assert.deepEqual(own.room[0].light, []);
});
test('a lamp the house itself draws counts too, and it stands where it shines: a dark arm in the next room does not move it', () => {
  const part = (x, dark) => ({ m: 'glass', dark, p: [x, 1, 1, x + 0.2, 1.2, 1.2].map((v) => v * 100), i: [] }), room = (id, x) => ({ id, box: [x, 0, x + 3, 3] });
  const d = { room: [room('a', 0), room('b', 3)], roomGroups: [{ room: ['a'] }, { room: ['b'] }], lamps: [], object: [{ n: 'wall_lamp', d: [part(2.6), part(5, true)] }], hooks: { lampObject: { wall_lamp: 'switch.wall', not_drawn: 'switch.gone' } } };
  assert.equal(fillRoomLights(d), true); assert.deepEqual(d.room.map((r) => r.light), [['switch.wall'], []]);
});

// ---------- a home, as the cards read it ----------
const dim = { supported_color_modes: ['brightness'], color_mode: 'brightness', brightness: 128 };
const NAMES = { 'switch.ceiling': 'Kitchen ceiling light', 'switch.sink': 'Kitchen sink lamp', 'light.desk': 'Desk', 'switch.lamp_outlet': 'Lamp outlet', 'switch.light_freezer': 'Light freezer', 'switch.coffee': 'Coffee maker', 'fan.light': 'Fan light' };
function home(on, { extra = {}, registry = {}, names = NAMES } = {}) {
  const all = { ...names, ...extra }, h = { connected: true, language: 'en', locale: {}, config: { unit_system: {} }, user: {}, areas: { k: { area_id: 'k', name: 'Kitchen' } }, devices: {}, calls: [],
    states: Object.fromEntries(Object.entries(all).map(([e, n]) => [e, { entity_id: e, state: on.includes(e) ? 'on' : 'off', attributes: { friendly_name: n, ...(e.startsWith('light.') ? dim : {}) }, last_changed: new Date().toISOString() }])),
    entities: Object.fromEntries(Object.keys(all).map((e) => [e, { entity_id: e, area_id: 'k', ...registry[e] }])) };
  h.callService = async (...a) => { h.calls.push(a.slice(0, 4)); }; return h;
}
const ROOM = (...lights) => [{ id: 'kitchen', nameLabel: 'Kitchen', lights }];
const words = (h, rooms) => D.lampWords(h, D.lampSum(h, D.rows(h, rooms, new Set())));
async function list(h, rooms) { const said = []; await ready(h); const S = new L.LightList({ hass: () => h, lost: () => false, say: (text, undo) => said.push({ text, undo }), redraw() {}, rooms: () => null }); S.send = (c) => h.callService(c.domain, c.service, c.data, c.target); S.read(h, rooms); return { S, said, stop() { S.clear(); S.leave(); S.closed(); } }; }

test('only switches: the house and the room say how many are lit, and nothing with a lamp in its name is among them', () => {
  const h = home(Object.keys(NAMES).filter((e) => e !== 'light.desk'), {}), rooms = ROOM('switch.ceiling', 'switch.sink'); delete h.states['light.desk']; delete h.entities['light.desk'];
  const [l] = D.lines(h, rooms); assert.deepEqual([l.on, l.off, l.total, l.usable], [2, 0, 2, ['switch.ceiling', 'switch.sink']]); assert.equal(words(h, rooms), '2 lights on'); assert.deepEqual(C.counts(h, rooms), { on: 2, total: 2 }); assert.deepEqual(C.roomRows(h, rooms), [{ id: 'kitchen', name: 'Kitchen', on: 2, total: 2 }]);
  assert.equal(D.lampWords(h, D.lampsAll(h)), 'No lights', 'nothing is drawn: a name is not enough');
});
test('the switch of the room: on and off in a way that reaches a switch, and with a light in the same room', async () => {
  const h = home(['switch.ceiling']), a = await list(h, ROOM('switch.ceiling', 'light.desk')); await a.S.toggle('kitchen'); assert.deepEqual(h.calls, [['homeassistant', 'turn_off', {}, { entity_id: ['switch.ceiling'] }]]); a.stop();
  const o = home([]), b = await list(o, ROOM('switch.ceiling', 'light.desk')); await b.S.toggle('kitchen'); assert.deepEqual(o.calls, [['homeassistant', 'turn_on', {}, { entity_id: ['switch.ceiling', 'light.desk'] }]]); b.stop();
});
test('Turn everything off: the drawn lamps and nothing else, and Undo lights them again', async () => {
  const h = home(Object.keys(NAMES)), { S, said, stop } = await list(h, ROOM('switch.ceiling', 'light.desk')); await S.allOff(); assert.deepEqual(h.calls, [['homeassistant', 'turn_off', {}, { entity_id: ['switch.ceiling', 'light.desk'] }]]); assert.equal(said.at(-1).text, '2 lights turned off.');
  h.calls.length = 0; await said.at(-1).undo.run(); assert.deepEqual(h.calls, [['homeassistant', 'turn_on', {}, { entity_id: ['switch.ceiling'] }], ['light', 'turn_on', { brightness: 128 }, { entity_id: ['light.desk'] }]]); stop();
});
test('the question before a freezer or a router still comes, also when somebody has connected one to a lamp', async () => {
  for (const what of ['toggle', 'allOff']) {
    const h = home(['switch.ceiling', 'switch.light_freezer']), { S, said, stop } = await list(h, ROOM('switch.ceiling', 'switch.light_freezer')); S[what]('kitchen'); assert.equal(h.calls.length, 0); assert.match(said.at(-1).text, /^(Turn|Switch) off Light freezer\?/); S.asked = null; await new Promise((r) => setTimeout(r, 5)); stop();
  }
});
test('no slider and no colour for a switch: a room with only switches has none, and in a mixed room it moves the lights', async () => {
  const h = home(['switch.ceiling', 'light.desk']), a = await list(h, ROOM('switch.ceiling')), row = L.listHtml(h, a.S); assert.doesNotMatch(row, /type="range"/); assert.match(row, /<span class="v">On<\/span>/); assert.match(row, /aria-checked="true"/); a.stop();
  const b = await list(h, ROOM('switch.ceiling', 'light.desk')); assert.match(L.listHtml(h, b.S), /type="range"/); b.S.dim('kitchen', 30, true); assert.deepEqual(h.calls, [['light', 'turn_on', { brightness_pct: 30 }, { entity_id: ['light.desk'] }]]); b.stop();
});

const sheet = (h, ...lights) => Q.sheet(h, { id: 'kitchen', nameLabel: 'Kitchen', lights }, {}, null, [390, 844]).html;
test('the sheet of the room: a row among the lamps with a switch that works, and not once more among the things', () => {
  const h = home(['switch.ceiling']), html = sheet(h, 'switch.ceiling', 'light.desk'), row = html.split('data-lamp="switch.ceiling"')[1].split('</li>')[0]; assert.match(row, /data-sheet="sw" data-e="switch.ceiling"/); assert.match(row, /<span class="v">On<\/span>/); assert.doesNotMatch(row, /dimrow|range/);
  assert.deepEqual(Q.command(h, 'switch.ceiling'), ['switch', 'turn_off', { entity_id: 'switch.ceiling' }]); assert.equal(html.split('data-sheet="sw" data-e="switch.ceiling"').length, 2); assert.match(html, /1 of 2 on/);
  for (const e of ['switch.lamp_outlet', 'switch.coffee']) { assert.equal(html.includes(`data-lamp="${e}"`), false, e); assert.ok(html.includes(`data-e="${e}"`), `${e} is one of the things`); }
});

// ---------- the same switch shown as a light ----------
const TWIN = { 'light.ceiling': 'Kitchen ceiling light' };
test('a switch that Home Assistant shows as a light too is one lamp: the light', () => {
  const h = home(['switch.ceiling', 'light.ceiling'], { extra: TWIN }), html = sheet(h, 'switch.ceiling', 'light.ceiling');
  for (const l of [['switch.ceiling'], ['switch.ceiling', 'light.ceiling'], ['light.ceiling', 'switch.ceiling']]) { const rooms = ROOM(...l), [x] = D.lines(h, rooms); assert.deepEqual([x.on, x.total, x.lights], [1, 1, ['light.ceiling']]); assert.equal(words(h, rooms), '1 light on'); assert.deepEqual(C.counts(h, rooms), { on: 1, total: 1 }); assert.equal(C.roomRows(h, rooms)[0].total, 1); }
  assert.equal(html.split('data-lamp=').length, 2); assert.equal(html.includes('data-e="switch.ceiling"'), false);
  assert.deepEqual([...D.outdoorLamps(h, [], { drawn: ['switch.ceiling', 'light.ceiling'] })], ['light.ceiling']); const out = new Set(['light.ceiling']); assert.deepEqual(D.rows(h, ROOM('switch.ceiling', 'light.desk'), out).map((l) => [l.outside, l.lights]), [[false, ['light.desk']], [true, ['light.ceiling']]], 'outside is not inside as well');
});
test('the light is found also when it has been given another id, and never the neighbour on the same device', () => {
  const as = { platform: 'switch_as_x', device_id: 'd' }, extra = { 'light.first': 'Kitchen ceiling light', 'light.second': 'Kitchen sink lamp' }, registry = { 'light.first': as, 'light.second': as, 'switch.ceiling': { device_id: 'd', hidden: true }, 'switch.sink': { device_id: 'd', hidden: true } }, h = home([], { extra, registry });
  assert.deepEqual(['switch.ceiling', 'switch.sink', 'switch.coffee'].map((e) => C.asLight(h, e)), ['light.first', 'light.second', 'switch.coffee']);
  const other = home([], { extra, registry: { ...registry, 'light.first': { platform: 'hue', device_id: 'd' } } }); assert.equal(C.asLight(other, 'switch.ceiling'), 'switch.ceiling', 'a lamp of its own with the same name');
});
test('only lights: the list is the very same one', () => { const h = home([]), l = ['light.desk', 'light.other']; assert.equal(C.lampsOnce(h, l), l); });
