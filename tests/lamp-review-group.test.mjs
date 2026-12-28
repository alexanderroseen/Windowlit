import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
const { unsecuredLamps } = await import('../custom_components/windowlit/www/windowlit/fn/lamp-review.js');

test('a group of lamps is never asked about its shape, also when it does not respond', () => {
  const lamp = () => ({ fresh: true, modelRef: { level: 'guess', fam: 'lightBulb' } });
  const k = { _lampM: new Map([['light.bulb', lamp()], ['light.dimmer', lamp()], ['light.old_group', lamp()]]), _data: { room: [], roomGroups: [] }, _entRoom: () => null, _hass: {
    entities: { 'light.bulb': { platform: 'mqtt' }, 'light.dimmer': { platform: 'group' } },
    states: { 'light.bulb': { state: 'on', attributes: {} }, 'light.dimmer': { state: 'unavailable', attributes: {} }, 'light.old_group': { state: 'on', attributes: { entity_id: ['light.bulb'] } } } } };
  assert.deepEqual(unsecuredLamps(k).map((x) => x.ent), ['light.bulb']);
});
