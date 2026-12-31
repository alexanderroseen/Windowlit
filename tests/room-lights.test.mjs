import test from 'node:test';
import assert from 'node:assert/strict';
import { fillRoomLights } from '../custom_components/windowlit/www/windowlit/fn/room-lights.js';

function home() {
  const lamp = {entity:'light.desk', x:1, z:1, y:1};
  return {
    room:[{id:'a',box:[0,0,3,3]},{id:'b',y:3,poly:[[0,0],[0,3],[3,0]]}],
    roomGroups:[{room:['a','b']}],
    lamps:[lamp,lamp,{...lamp,entity:'light.hall',y:4},{...lamp,entity:'light.out',y:4,x:2.5},{...lamp,entity:'switch.fan'},null]
  };
}
test('fallback uses outlines, height and distinct lights', () => {
  const d = home();
  assert.ok(fillRoomLights(d));
  assert.deepEqual(d.room.map(r=>r.light),[['light.desk'],['light.hall']]);
  assert.deepEqual(d.roomGroups[0].light,['light.desk','light.hall']);
  assert.equal(fillRoomLights(d),false);
});
test('leave explicit assignments and damaged inputs untouched', () => {
  for (const key of ['room','roomGroups']) {
    const d = home();
    d[key][0].light = ['light.manual'];
    const copy = structuredClone(d);
    assert.equal(fillRoomLights(d),false);
    assert.deepEqual(d,copy);
  }
  for (const value of [null, {}, {room:[null],lamps:[]}]) assert.equal(fillRoomLights(value),false);
});
test('the room sheet lists lamps, not the parts of a lamp', async () => {
  globalThis.self ??= globalThis; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
  const { roomLights, tile } = await import('../custom_components/windowlit/www/windowlit/fn/quick-lamp-sheet.js');
  const light = (state = 'off', attributes = {}) => ({ state, attributes }), ids = ['ceiling', 'a', 'b', 'window', 'strip', 'strip_segment_001', 'strip_segment_002', 'lock_status_led', 'speaker_dnd', 'setting', 'gone'];
  const h = { states: Object.fromEntries(ids.map((n) => ['light.' + n, light(n === 'gone' ? 'unavailable' : 'off', n === 'ceiling' ? { entity_id: ['light.a', 'light.b'] } : {})])),
    entities: Object.fromEntries(ids.map((n) => ['light.' + n, { area_id: 'kitchen', ...(n === 'setting' ? { entity_category: 'config' } : {}) }])) };
  assert.deepEqual(roomLights(h, [['light.ceiling']]), [['light.a', 'light.b', 'light.window', 'light.strip']]);
  h.states['light.a'] = light('on', { supported_color_modes: ['onoff'], friendly_name: 'Desk' });
  assert.match(tile(h, 'light.a', ''), /<span class="v">On<\/span>/);
});
