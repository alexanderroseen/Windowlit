/* A lamp on a wall switch, all the way: connected in the drawing, one lamp in 3D, and lit and put out from the quick card. What counts as a lamp is in wall-switch.test.mjs. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { TYPES, drawn, lampHome } from './lamp-home.mjs';
const store = {}; globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem(k, v) { store[k] = v; }, removeItem(k) { delete store[k]; } }; window.CSS ??= { escape: (s) => s };
const F = '../custom_components/windowlit/www/windowlit/fn/', kit = await import(F + 'kit.js'), { planOutOfDrawing, drawnSwitches } = await import(F + 'quick-plan.js'), { mayNot } = await import(F + 'send.js');

const wall = (id, a, b) => ({ id, a, b, t: 0.2, storey: 0 });
const plan = (items) => ({ v: 1, use: true, ceilHeight: 2.4, storeys: 1, building: { type: 'villa' }, openings: [], roof: 'flat', bodyList: [{ id: 'k1', storeys: 1, ceilHeight: 2.4, roof: { form: 'flat' } }],
  wallList: [wall('a', [0, 0], [4, 0]), wall('b', [4, 0], [4, 4]), wall('c', [4, 4], [0, 4]), wall('d', [0, 4], [0, 0])], room: [{ id: 'kitchen', area_id: 'k', nameLabel: 'Kitchen', p: [[0, 0], [4, 0], [4, 4], [0, 4]], storey: 0 }], items });
const [x0, z0, x1, z1] = (await drawn(plan(undefined))).room[0].box, item = (type, ent, off = 0) => ({ type, nameLabel: type, x: (x0 + x1) / 2 + off, z: (z0 + z1) / 2, y: 0, aimDir: 0, m: TYPES[type].m, f: TYPES[type].f, ent });

test('a drawn lamp can be connected to a switch, and is then the lamp of its room; a fridge and a sofa cannot', async () => {
  for (const type of Object.keys(TYPES).filter((t) => TYPES[t].group === 'Lighting')) { assert.equal(kit.validItems('fm_lamp001', item(type, 'switch.a')), true, type); assert.equal(kit.linksOf(TYPES[type])[0], 'light', type); assert.equal(kit.givesLight(type, 'switch.a'), true, type); }
  assert.equal(kit.validItems('fm_lamp001', item('floorLamp', 'fan.a')), 'Invalid entity domain'); assert.equal(kit.validItems('fm_lamp001', item('fridge', 'switch.a')), 'Invalid entity domain'); assert.deepEqual(kit.linksOf(TYPES.grill), ['switch']); assert.deepEqual(kit.linksOf(TYPES.wardrobe), ['light', 'binary_sensor']);
  const d = await drawn(plan({ fm_lamp001: item('floorLamp', 'switch.ceiling'), fm_grill001: item('grill', 'switch.light_grill', 1) })); assert.deepEqual(d.roomGroups[0].light, ['switch.ceiling']);
});
test('3D: a lamp furnished later is counted in its room, and a switch that is shown as a light too is one lamp', async () => {
  const list = { 'switch.ceiling': 'Ceiling', 'light.ceiling': 'Ceiling', 'light.desk': 'Desk' }, entities = Object.fromEntries(Object.entries(list).map(([e, name]) => [e, { entity_id: e, area_id: 'k', name }]));
  const k = await lampHome(await drawn(plan(undefined)), { items: { fm_lamp001: item('floorLamp', 'switch.ceiling'), fm_grill001: item('grill', 'switch.grill', 1) }, entities, states: Object.fromEntries(Object.keys(list).map((e) => [e, 'on'])) });
  assert.deepEqual([...k._data.roomGroups[0].light].sort(), ['light.desk', 'switch.ceiling']);
});

// ---------- the quick card ----------
const NAMES = { 'switch.ceiling': 'Ceiling light', 'light.desk': 'Desk', 'switch.freezer': 'Light freezer', 'switch.lamp_outlet': 'Lamp outlet' };
function home(on, extra = {}) {
  const all = { ...NAMES, ...extra }, h = { connected: true, language: 'en', locale: {}, config: { unit_system: {} }, user: {}, areas: { k: { area_id: 'k', name: 'Kitchen' } }, devices: {}, calls: [], states: Object.fromEntries(Object.entries(all).map(([e, n]) => [e, { entity_id: e, state: on.includes(e) ? 'on' : 'off', attributes: { friendly_name: n } }])), entities: Object.fromEntries(Object.keys(all).map((e) => [e, { entity_id: e, area_id: 'k' }])) };
  h.callService = async (...a) => { h.calls.push(a.slice(0, 3)); }; return h;
}
await import(F + 'quick-card.js'); const Card = customElements.get('windowlit-quick-card');
await (await import(F + 'ask-first.js')).ready(home([]));
function card(h, lights) {
  const k = Object.create(Card.prototype), room = { id: 'kitchen', nameLabel: 'Kitchen', lights }; k.said = []; k.asked = [];
  Object.assign(k, { _h: h, _L: {}, _sheet: { id: 'kitchen' }, _c: {}, _every: () => [room], _receipt: (x) => k.said.push(x), _asItIs() {}, _ask: (q) => k.asked.push(q), _draw() {} }); return k;
}
const tick = () => new Promise((r) => setTimeout(r, 20));
test('the quick card: one lamp, the room and everything reach a switch, and only lights are sent as before', async () => {
  const h = home(['switch.ceiling', 'light.desk', 'switch.lamp_outlet']), k = card(h, ['switch.ceiling', 'light.desk']); k._lampAct('switch.ceiling'); await tick(); k._sheetAct('toggle', {}); await tick(); k._allOff(); await tick();
  assert.deepEqual(h.calls, [['homeassistant', 'toggle', { entity_id: 'switch.ceiling' }], ['homeassistant', 'turn_off', { entity_id: ['switch.ceiling', 'light.desk'] }], ['homeassistant', 'turn_off', { entity_id: ['switch.ceiling', 'light.desk'] }]]); assert.match(k.said.at(-1), /^2 lights turned off/);
  const o = home(['light.desk']), l = card(o, ['light.desk']); l._lampAct('light.desk'); await tick(); l._sheetAct('toggle', {}); await tick(); l._allOff(); await tick(); assert.deepEqual(o.calls, [['light', 'toggle', { entity_id: 'light.desk' }], ['light', 'turn_off', { entity_id: ['light.desk'] }], ['light', 'turn_off', { entity_id: ['light.desk'] }]]);
});
test('the quick card asks before a freezer that somebody has connected to a lamp', async () => {
  for (const act of [(k) => k._lampAct('switch.freezer'), (k) => k._sheetAct('toggle', {}), (k) => k._allOff()]) { const h = home(['switch.freezer']), k = card(h, ['switch.freezer']); act(k); await tick(); assert.equal(h.calls.length, 0); assert.equal(k.asked.length, 1); assert.match(k.asked[0].q, /Light freezer\?$/); }
});
test('a home without pictures: the drawn switch is in the room of its area, once, and nothing else is', async () => {
  const items = { fm_lamp001: item('floorLamp', 'switch.ceiling'), fm_grill001: item('grill', 'switch.lamp_outlet', 1) }, of = async (h, x = items) => planOutOfDrawing(plan(x), h, await drawnSwitches(x)).groups[0].light;
  assert.deepEqual([...await drawnSwitches(items)], ['switch.ceiling']); assert.deepEqual((await of(home([]))).sort(), ['light.desk', 'switch.ceiling']); assert.deepEqual((await of(home([], { 'light.ceiling': 'Ceiling light' }))).sort(), ['light.ceiling', 'light.desk']); assert.deepEqual(await of(home([]), null), ['light.desk']);
});
test('a child and a babysitter may switch the lamps of the room, also those on a wall switch, and no other switch', async () => {
  const rooms = [{ id: 'kitchen', nameLabel: 'Kitchen', lights: ['switch.ceiling', 'light.desk'] }, { id: 'hall', nameLabel: 'Hall', lights: ['switch.hall'] }]; store.sg_hus_skarm_id = 'me';
  const may = async (profile, ...ents) => !(await mayNot({ ...home([]), connection: {}, callWS: async () => ({ exists: true, value: { displays: { me: { profile, room: ['kitchen'] } } } }) }, ents, { rooms }));
  assert.deepEqual([await may('barn', 'switch.ceiling', 'light.desk'), await may('barn', 'switch.hall'), await may('barn', 'switch.lamp_outlet')], [true, false, false]);
  assert.deepEqual([await may('barnvakt', 'switch.ceiling', 'light.desk'), await may('barnvakt', 'switch.hall'), await may('barnvakt', 'switch.lamp_outlet'), await may('barnvakt', 'lock.door')], [true, true, false, false]); delete store.sg_hus_skarm_id;
});
