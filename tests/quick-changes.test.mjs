// What a card keeps between two drawings, and that it is worked out again exactly when something it was read from has changed.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const W = '../custom_components/windowlit/www/windowlit/fn/';
const { Changes, of, classed, structure, named, inArea, onDevice } = await import(W + 'quick-changes.js');
const { roomFacts } = await import(W + 'room-facts.js'), { facts } = await import(W + 'quick-room-sheet.js'), { rows, lampSum, outdoorLamps, Split } = await import(W + 'dashboard-lamps.js');

const S = (e, state, attributes = {}) => ({ entity_id: e, state, attributes });
const home = () => { const l = [S('light.a', 'on'), S('light.b', 'off'), S('sensor.power', '7'), S('binary_sensor.door', 'off', { device_class: 'door' }), S('binary_sensor.move', 'off', { device_class: 'motion' })];
  return { states: Object.fromEntries(l.map((s) => [s.entity_id, s])), entities: Object.fromEntries(l.map((s) => [s.entity_id, { entity_id: s.entity_id, area_id: s.entity_id === 'light.b' ? 'bath' : 'kitchen', device_id: 'd1' }])), devices: {}, areas: {} }; };
const next = (h, e, state, attributes) => ({ ...h, states: { ...h.states, [e]: { ...h.states[e], state, attributes: attributes || h.states[e].attributes } } });

test('an answer is kept until an entity it was read from changes', () => {
  const C = new Changes(); let n = 0, h = home(); const lit = () => C.keep('lit', [], of('light'), () => (n++, Object.values(h.states).filter((s) => s.state === 'on').length));
  C.take(h); assert.equal(lit(), 1); assert.equal(lit(), 1); assert.equal(n, 1);
  h = next(h, 'sensor.power', '8'); C.take(h); assert.equal(lit(), 1); assert.equal(n, 1, 'a power reading has nothing to do with it');
  h = next(h, 'light.b', 'on'); C.take(h); h = next(h, 'sensor.power', '9'); C.take(h); assert.equal(lit(), 2, 'a change is remembered until someone asks'); assert.equal(n, 2);
});

test('a new key, something that comes or goes, new names and forget() all mean: work it out again', () => {
  const C = new Changes(); let n = 0, h = home(); const ask = (k = 1) => C.keep('x', [k], () => false, () => ++n);
  C.take(h); ask(); ask(); assert.equal(n, 1); ask(2); assert.equal(n, 2);
  h = { ...h, states: { ...h.states, 'light.new': S('light.new', 'on') } }; C.take(h); ask(2); assert.equal(n, 3); assert.deepEqual(C.ids('light'), ['light.a', 'light.b', 'light.new']);
  const { 'light.a': gone, ...rest } = h.states; h = { ...h, states: rest }; C.take(h); ask(2); assert.equal(n, 4); assert.deepEqual(C.ids('light'), ['light.b', 'light.new']);
  h = { ...h, entities: { ...h.entities } }; C.take(h); ask(2); assert.equal(n, 5); C.forget(); ask(2); assert.equal(n, 6);
});

test('worked out again with the same result: the same object, so nothing is drawn', () => {
  const C = new Changes(); let h = home(); const ask = () => C.keep('x', [], of('light'), () => ({ doors: 'closed' })); C.take(h); const first = ask(); C.take(next(h, 'light.a', 'off')); assert.equal(ask(), first);
});

test('two parts of a page with homes of their own do not get each other\'s changes', () => {
  const A = new Changes(), B = new Changes(), h = home(), h2 = next(h, 'light.a', 'off'), h3 = next(h2, 'light.b', 'on'); let a = 0, b = 0; const askA = () => A.keep('a', [], of('light'), () => ++a), askB = () => B.keep('b', [], (e) => e === 'light.a', () => ++b);
  A.take(h); B.take(h); askA(); askB(); A.take(h2); askA(); A.take(h3); askA(); assert.equal(a, 3); B.take(h3); askB(); assert.equal(b, 2, 'B slept over one change and still sees both');
});

test('which changes count: device class before or after, members of a group, whether a lamp answers', () => {
  const door = classed('binary_sensor', new Set(['door'])), s = S('binary_sensor.x', 'on', { device_class: 'door' }), m = S('binary_sensor.x', 'on', { device_class: 'motion' });
  assert.ok(door('binary_sensor.x', s, m) && door('binary_sensor.x', m, s)); assert.ok(!door('binary_sensor.x', m, m) && !door('light.x', s, s));
  assert.ok(!structure('light.a', S('light.a', 'on'), S('light.a', 'off'))); assert.ok(structure('light.a', S('light.a', 'unavailable'), S('light.a', 'off'))); assert.ok(structure('light.g', S('light.g', 'on', { entity_id: ['light.a'] }), S('light.g', 'on', { entity_id: ['light.a', 'light.b'] })));
  assert.deepEqual([...named({ a: 'light.x', b: [{ entity: 'lock.y' }, 'just words', 4] })], ['light.x', 'lock.y']);
});

test('the entities of an area and of a device, also when the area stands on the device', () => {
  const h = home(); h.entities['sensor.power'] = { entity_id: 'sensor.power', device_id: 'd2' }; h.devices = { d2: { area_id: 'bath' } };
  assert.deepEqual(inArea(h, 'bath'), ['light.b', 'sensor.power']); assert.deepEqual(onDevice(h, 'd2'), ['sensor.power']); assert.deepEqual(inArea(h, 'none'), []); assert.deepEqual(inArea({}, 'x'), []);
});

// A made-up home with everything a room can have, changed at random: what is kept must say the same as what is worked out from nothing.
const KINDS = ['light', 'switch', 'sensor', 'binary_sensor', 'climate', 'media_player', 'cover', 'fan'], CLASSES = { sensor: ['temperature', 'humidity', 'power', 'battery'], binary_sensor: ['door', 'window', 'motion', 'smoke'] };
function big() {
  const states = {}, entities = {}, devices = {}, areas = {}; for (let a = 0; a < 6; a++) areas['a' + a] = { area_id: 'a' + a, name: a === 5 ? 'Garden' : 'Room ' + a };
  for (let i = 0; i < 240; i++) { const k = KINDS[i % 8], e = `${k}.n${i}`, d = 'd' + (i >> 1), a = 'a' + (i % 6), c = CLASSES[k] && CLASSES[k][(i >> 3) % 4]; states[e] = S(e, k === 'sensor' ? String(i % 40) : i % 3 ? 'on' : 'off', { friendly_name: 'N ' + i, ...(c ? { device_class: c } : {}), ...(k === 'light' ? { supported_color_modes: ['brightness'], brightness: 90 } : {}) }); entities[e] = { entity_id: e, device_id: d, ...(i % 4 ? { area_id: a } : {}) }; devices[d] = { id: d, area_id: a }; }
  states['light.group'] = S('light.group', 'on', { entity_id: ['light.n0', 'light.n8'] }); entities['light.group'] = { entity_id: 'light.group', area_id: 'a0' }; return { states, entities, devices, areas, connected: true, user: { is_admin: true } };
}
const drawn = (h) => [0, 1, 2, 3].map((a) => ({ id: 'r' + a, nameLabel: 'Room ' + a, area_id: 'a' + a, raw: '0,0 1,0 1,1 0,1', lights: Object.keys(h.entities).filter((e) => e.startsWith('light.') && e !== 'light.group' && (h.entities[e].area_id || (h.devices[h.entities[e].device_id] || {}).area_id) === 'a' + a) }));

test('after two hundred random changes the lamps of the home are the same as counted from nothing', () => {
  let h = big(), seed = 7; const roll = (n) => (seed = (seed * 16807) % 2147483647) % n, first = h.states, rooms = drawn(h), split = new Split(), ids = Object.keys(first), outside = split.out(h, rooms); assert.deepEqual(outside, outdoorLamps(h, rooms, { drawn: [] }));
  for (let i = 0; i < 200; i++) {
    const states = { ...h.states }; for (let k = 0; k <= roll(3); k++) { const e = roll(2) ? 'light.n' + 8 * roll(30) : ids[roll(ids.length)], s = states[e] || first[e], r = roll(12); if (!r) delete states[e]; else states[e] = { ...s, state: r === 1 ? 'unavailable' : e.startsWith('sensor.') ? String(roll(40)) : s.state === 'on' ? 'off' : 'on', attributes: { ...s.attributes, ...(e.startsWith('light.n') ? { brightness: roll(255) } : {}) } }; }
    h = { ...h, states }; const a = rows(h, rooms, outside, split), b = rows(h, rooms, outside); assert.deepEqual(a, b, 'change ' + i); assert.deepEqual(lampSum(h, a, outside, split.C.ids('light')), lampSum(h, b, outside));
  }
});

test('the room sheet reads the room\'s own part of the home and says the same as when it reads all of it', () => {
  const h = big(); for (const r of drawn(h)) assert.deepEqual(facts(h, r, {}), roomFacts(h, { light: r.lights }, {}), r.id);
});
