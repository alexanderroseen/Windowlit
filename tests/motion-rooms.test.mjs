import test from 'node:test';
import assert from 'node:assert/strict';

// "On without motion": which lamps an automation lights by motion, also one made from a blueprint, and which room is then left alone.
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
const { touchRead, roomByMotion } = await import('../custom_components/windowlit/www/windowlit/fn/motion-control.js');
const { default: ok, STANDARD } = await import('../custom_components/windowlit/www/windowlit/fn/all-ok.js');
const ago = (min) => new Date(Date.now() - min * 60e3).toISOString();
const S = () => ({
  'binary_sensor.hall': { entity_id: 'binary_sensor.hall', state: 'off', last_changed: ago(44), attributes: { device_class: 'occupancy' } },
  'light.hall': { entity_id: 'light.hall', state: 'on', last_changed: ago(140), attributes: { entity_id: ['light.ceiling', 'light.dresser'] } },
  'light.ceiling': { entity_id: 'light.ceiling', state: 'off', last_changed: ago(44), attributes: {} }, 'light.dresser': { entity_id: 'light.dresser', state: 'on', last_changed: ago(140), attributes: {} },
  'automation.hall': { entity_id: 'automation.hall', state: 'on', last_changed: ago(900), attributes: { friendly_name: 'Hall' } },
});
// as Home Assistant answers for an automation made from a blueprint: filled in, with the lamp in a variable
const filled = { variables: { motion_trigger: ['binary_sensor.hall'], light_switch: { entity_id: 'light.ceiling' }, night_bypass: ['light.dresser'] }, triggers: [{ trigger: 'state', entity_id: ['binary_sensor.hall'], to: 'on' }], actions: [{ action: 'light.turn_on', target: { entity_id: '{{ light_switch.entity_id }}' } }] };
async function read(config, states = S()) {
  const k = { isAdmin: () => true, _readOut: async () => null, _others: async (key, f) => f({}), _hass: { states, callWS: async () => ({ config }) } };
  await touchRead(k); await new Promise((r) => setTimeout(r, 20)); return k;
}
const warned = (k, states) => Object.assign(Object.create(ok), { k: Object.assign(k, { getAttribute: () => '2', _config: {}, _data: { room: [{ id: 'hall' }], roomGroups: [{ id: 'hall', nameLabel: 'Hall', room: ['hall'], light: ['light.hall'] }] }, _roomGroup: { hall: { id: 'hall', nameLabel: 'Hall' } }, _entRoom: (e) => (e in states ? 'hall' : null), _entPoint: () => null }), h: k._hass, g: { ...STANDARD } }).verification({ ...k._hass, language: 'en', entities: {}, devices: {} }).filter((p) => /^tant:/.test(p.keyName)).map((p) => p.keyName);

test('a lamp in the variables of a blueprint is lit by motion, one that is passed by is not', async () => {
  const k = await read(filled); assert.deepEqual(k._touchControl, { 'light.ceiling': ['binary_sensor.hall'] }); assert.deepEqual(k._touchBy, { 'light.ceiling': ['Hall'] });
  assert.deepEqual((await read({ ...filled, triggers: [{ trigger: 'sun', event: 'sunset' }] }))._touchControl, {}, 'without a motion sensor nothing is');
});
test('a room is by motion through a lamp in its group', () => {
  const k = { _touchControl: { 'light.ceiling': ['x'] } }; assert.equal(roomByMotion(k, S(), ['light.hall']), true); assert.equal(roomByMotion(k, S(), ['light.dresser']), false); assert.equal(roomByMotion({}, S(), ['light.hall', 'light.gone']), false);
});
test('the lamp for the mood gives no warning, a forgotten ceiling lamp does', async () => {
  let s = S(), k = await read(filled, s); assert.deepEqual(warned(k, s), []);
  s['light.ceiling'].state = 'on'; assert.deepEqual(warned(k, s), ['tant:light.ceiling']);
  s = S(); k = await read({ triggers: [], actions: [] }, s); assert.deepEqual(warned(k, s), ['tant:hall'], 'a room with a sensor and no automation: as before');
});
