// A light string or a spotlight in a smart plug can be chosen for a line, a tree and a plant, and is drawn. Its name never decides: whoever chooses it does.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis; globalThis.location ??= { search: '' };
const F = '../custom_components/windowlit/www/windowlit/fn/';
const { lampChoices, isLamp } = await import(F + 'lamp-choices.js'), { greeneryMethods: G } = await import(F + 'drawer-green.js'), { bindings, PlantStrings } = await import(F + 'plant-strings.js');
const P = await import(F + 'planbuild.js'), { planForm } = await import(F + 'planbuild-format.js');
const st = (friendly_name, more = {}) => ({ state: 'on', attributes: { friendly_name, ...more } });
const states = { 'light.porch': st('Porch'), 'light.arbour': st('Arbour'), 'switch.freezer': st('Freezer'), 'switch.string': st('Garden string', { device_class: 'outlet' }), 'switch.plug_led': st('Plug LED'), 'switch.shown': st('Shown twice'), 'light.shown': st('Shown twice'), 'sensor.soil': st('Soil', { device_class: 'moisture' }), 'binary_sensor.door': st('Door'), 'light.strip_segment_1': st('Strip segment 1') };
const h = { states, entities: { 'switch.plug_led': { entity_category: 'config' } } };

test('lights first, then switches, each once; the settings of a device are left out', () => {
  assert.deepEqual(lampChoices(h), [['light.arbour', 'Arbour'], ['light.porch', 'Porch'], ['light.shown', 'Shown twice'], ['switch.freezer', 'Freezer (switch)'], ['switch.string', 'Garden string (switch)']]);
  assert.deepEqual(lampChoices(h, 'switch.gone').at(-1), ['switch.gone', 'switch.gone (switch)']); assert.deepEqual(lampChoices(null), []);
  assert.deepEqual(['light.a', 'switch.a', 'sensor.a', 'light.A b', null].map(isLamp), [true, true, false, false, false]);
});
test('the drawing tool offers a plug for a line and a tree, and no plug as a sensor', () => {
  const me = { k: { _hass: h } }; assert.ok(G.greeneryHa.call(me, 'light', null).some(([id]) => id === 'switch.string')); assert.deepEqual(G.greeneryHa.call(me, 'light', null)[0], ['', 'No lamp']); assert.deepEqual(G.greeneryHa.call(me, 'sensor', null), [['', 'No sensor'], ['sensor.soil', 'Soil']]);
  const html = G.treeLamps.call({ ...G, ...me }, { lamps: ['switch.string'] }, 0); assert.match(html, /Remove Garden string \(switch\)/); assert.match(html, /value="light.porch"/);
});
test('a string and a spotlight in a plug are drawn in 3D, and what is no lamp is not', async () => {
  const file = (ent) => ({ v: 2, use: true, name: 'T', bodies: [{ id: 'k1', floors: 1, ceiling: 2.4, base: 0, roof: { shape: 'none' } }], walls: [{ id: 'a', a: [0, 0], b: [5, 0], t: 0.2, floor: 0 }, { id: 'b', a: [5, 0], b: [5, 4], t: 0.2, floor: 0 }], rooms: [], openings: [], lines: [{ id: 'l', kind: 'light_string', p: [[0, 9], [6, 9]], h: 2.3, entity: ent }], trees: [{ id: 't', species: 'birch', x: 9, z: 9, h: 8, lamps: [ent] }] });
  for (const [ent, drawn] of [['switch.string', true], ['light.porch', true], ['sensor.soil', false]]) { const d = await P.buildHouseEverything(planForm(file(ent))); assert.deepEqual(d.outdoorLamps.map((u) => u.ent), drawn ? [[ent]] : [], ent); assert.deepEqual(d.tree[0].lamps, drawn ? [ent] : [], ent); }
});
test('a plug can hang in a plant, and is kept', async () => {
  assert.deepEqual(bindings({ 'plant:a': 'switch.string', 'plant:b': 'sensor.soil', 'bed:c': 'light.porch' }), { 'plant:a': 'switch.string', 'bed:c': 'light.porch' });
  let saved; const card = { _hass: h, profileAllows: () => true, isAdmin: () => true, _control: { timeTravel: () => false }, _others: async (key, change, form) => { const v = {}; change(v); return (saved = form(v)); } };
  const s = new PlantStrings(card, () => null); s.source = {}; s.available = new Map([['plant:a', {}]]); s.accept = () => {}; await s.save('plant:a', 'switch.string'); assert.deepEqual(saved, { 'plant:a': 'switch.string' });
  await assert.rejects(s.save('plant:a', 'sensor.soil')); await assert.rejects(s.save('plant:a', 'switch.unknown'));
});
