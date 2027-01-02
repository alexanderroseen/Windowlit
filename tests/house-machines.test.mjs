/* The picture of the house with its machines: each stands in its room, with the time it has left or how it is. */
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis;
const W = '../custom_components/windowlit/www/windowlit/fn/';
const { machinesIn, modeSign, modeAria, modeKey } = await import(W + 'house-mode.js');
const NOW = Date.now(), at = (min) => new Date(NOW + min * 6e4).toISOString();
/** list: [device, area, platform, { translation key: state }] */
function home(list, areas = { wash: { name: 'Laundry' }, kitchen: { name: 'Kitchen' } }) {
  const h = { states: {}, entities: {}, devices: {}, areas, connected: true, language: 'en' };
  for (const [d, area, platform, says, name = d] of list) {
    h.devices[d] = { id: d, name, area_id: area };
    for (const [key, state] of Object.entries(says)) { const id = `sensor.${d}_${key}`; h.entities[id] = { entity_id: id, device_id: d, platform, translation_key: key }; h.states[id] = { entity_id: id, state, last_changed: at(-5), last_updated: at(-5), attributes: /finish/.test(key) ? { device_class: 'timestamp' } : {} }; }
  }
  return h;
}
const ROOMS = [{ id: 'r1', nameLabel: 'Laundry', area_id: 'wash', lights: [], box: [0, 0, 0.2, 0.2] }, { id: 'r2', nameLabel: 'Kitchen', area_id: 'kitchen', lights: [], box: [0.3, 0, 0.9, 0.9] }];
const dish = (state, finish = 'unavailable', d = 'dishwasher', area = 'kitchen') => [d, area, 'home_connect', { operation_state: state, program_finish_time: finish }];
const does = (h, rooms = ROOMS) => Object.fromEntries([...machinesIn(h, rooms)].map(([id, l]) => [id, l.map((m) => `${m.label}: ${m.does}`)]));

test('a machine that runs has its time in its room, and is heard with when it is done', () => {
  const h = home([dish('run', at(47))]); assert.deepEqual(does(h), { r2: ['Dishwasher: left'] });
  assert.match(modeSign(h, 'machines', ROOMS, ROOMS[1]), /hms mc on".*Dishwasher.*<b>4[67] min<\/b>/); assert.match(modeAria(h, 'machines', ROOMS, ROOMS[1]), /^Dishwasher: 4[67] min left, done /);
  assert.equal(modeSign(h, 'machines', ROOMS, ROOMS[0]), ''); assert.equal(modeAria(h, 'machines', ROOMS, ROOMS[0]), '');
});
test('at rest, done, paused, silent and running without a time are five different things', () => {
  for (const [state, want] of [['ready', 'off'], ['finished', 'done'], ['pause', 'paused'], ['unavailable', 'gone'], ['run', 'on']]) assert.deepEqual(does(home([dish(state)])), { r2: ['Dishwasher: ' + want] }, state);
});
test('two of a kind bear their own names, and two in a room share its sign', () => {
  const h = home([dish('ready', undefined, 'upper', 'kitchen'), dish('ready', undefined, 'lower', 'kitchen')]); for (const d of ['upper', 'lower']) h.devices[d].model = 'Dishwasher';
  assert.deepEqual(does(h), { r2: ['upper: off', 'lower: off'] }); assert.equal(modeSign(h, 'machines', ROOMS, ROOMS[1]).match(/class="ln"/g).length, 2);
});
test('one area drawn as two rooms has the machine once: in the one that bears the name, else in the larger', () => {
  const h = home([dish('ready')]), two = (a, b) => [{ ...ROOMS[1], id: 'small', nameLabel: a, box: [0, 0, 0.1, 0.1] }, { ...ROOMS[1], id: 'large', nameLabel: b }];
  assert.deepEqual(Object.keys(does(h, two('Kitchen', 'Dining'))), ['small']); assert.deepEqual(Object.keys(does(h, two('Pantry', 'Dining'))), ['large']);
});
test('a machine without a room in the house is not shown, and a home without machines has none', () => {
  assert.deepEqual(does(home([dish('run', at(20), 'dishwasher', 'cellar')])), {}); assert.deepEqual(does(home([dish('run', at(20), 'dishwasher', null)])), {}); assert.deepEqual(does(home([])), {});
});
test('the signs are written again when the state changes, and a name is never markup', () => {
  const k = (s) => JSON.stringify(modeKey(home([dish(s)]), 'machines', ROOMS)); assert.notEqual(k('ready'), k('unavailable')); assert.equal(k('ready'), k('ready')); assert.equal(modeKey(home([]), '', ROOMS), 0);
  const h = home([dish('ready', undefined, 'a'), dish('ready', undefined, 'b')]); for (const d of ['a', 'b']) Object.assign(h.devices[d], { name: '<img src=x>', model: 'Dishwasher' }); assert.doesNotMatch(modeSign(h, 'machines', ROOMS, ROOMS[1]), /<img/);
});
test('the sheet of the room lists its machines with the same words', async () => {
  const { sheet, signature } = await import(W + 'quick-room-sheet.js'), h = home([dish('run', at(47))]); h.user = {}; h.states['light.k'] = { entity_id: 'light.k', state: 'off', attributes: {} }; h.entities['light.k'] = { entity_id: 'light.k', area_id: 'kitchen' };
  const room = { ...ROOMS[1], lights: ['light.k'], lamps: [] }, html = sheet(h, room, {}, null, [1200, 800]).html; assert.match(html, /Also in the room.*data-e="sensor.dishwasher_program_finish_time".*Dishwasher<\/b><\/span><span class="v">4[67] min left, done /s);
  const quiet = home([dish('ready')]); quiet.states['light.k'] = h.states['light.k']; quiet.entities['light.k'] = h.entities['light.k']; assert.notEqual(signature(h, room), signature(quiet, room));
});

test('the drawing goes before the area: a dishwasher that stands in the kitchen is there, on the sign and in the sheet, although its area is the laundry (MASKIN-RUM)', async () => {
  const { sheet, signature } = await import(W + 'quick-room-sheet.js'), { marksIn } = await import(W + 'house-mode.js'), h = home([dish('run', at(47), 'dishwasher', 'wash'), ['washer', 'wash', 'home_connect', { operation_state: 'ready', program_finish_time: 'unavailable' }]]); h.user = {};
  for (const [a, area] of [['light.k', 'kitchen'], ['light.w', 'wash']]) { h.states[a] = { entity_id: a, state: 'off', attributes: {} }; h.entities[a] = { entity_id: a, area_id: area }; }
  const drawn = [{ ...ROOMS[0], lights: ['light.w'], lamps: [] }, { ...ROOMS[1], lights: ['light.k'], lamps: [], things: ['sensor.dishwasher_operation_state'] }], before = drawn.map(({ things, ...r }) => r);
  assert.deepEqual(Object.keys(does(h, before)), ['r1'], 'a picture from before says nothing: the area, as it was'); const now = does(h, drawn); assert.match(now.r2.join(), /Dishwasher: left/); assert.equal(now.r1.length, 1); assert.doesNotMatch(now.r1.join(), /Dishwasher/);
  const html = (i) => sheet(h, drawn[i], {}, null, [1200, 800], { rooms: drawn }).html; assert.match(html(1), /Dishwasher<\/b>/); assert.doesNotMatch(html(0), /Dishwasher<\/b>/); assert.notEqual(signature(h, drawn[0], {}, drawn), signature(h, before[0], {}, before));
  const row = { icon: 'laundry', name: 'Dishwasher needs help', ent: 'sensor.dishwasher_operation_state' }; assert.deepEqual(marksIn(h, drawn, [row]).map(([id]) => id), ['r2']); assert.deepEqual(marksIn(h, before, [row]).map(([id]) => id), ['r1']);
});
test('the picture is told what stands in its rooms', async () => {
  const { connectedIn } = await import(W + 'room-use.js'), { thingsOf } = await import(W + 'quick-render.js');
  const room = [{ id: 'kitchen', box: [0, 0, 4, 4] }, { id: 'hall', box: [4, 0, 8, 4] }], k = { _data: { room, planItems: { a: { type: 'dishwasher', x: 1, z: 1, y: 0, ent: 'sensor.dish' }, b: { type: 'floorLamp', x: 2, z: 2, y: 0, ent: 'light.lamp' }, c: { type: 'chair', x: 5, z: 1, y: 0 }, d: { type: 'washer', x: 1, z: 2, y: 0, ent: 'sensor.gone', hidden: true } } } };
  const by = connectedIn(k); assert.deepEqual([...by], [['kitchen', ['sensor.dish']]]); assert.deepEqual(thingsOf(by, { room: ['hall', 'kitchen'] }), { things: ['sensor.dish'] }); assert.deepEqual(thingsOf(by, { room: ['hall'] }), {});
});
