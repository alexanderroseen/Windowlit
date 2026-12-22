import test from 'node:test';
import assert from 'node:assert/strict';
import { deviceRows, emptyMessage } from '../custom_components/windowlit/www/windowlit/fn/zigbee-rows.js';

test('partial Zigbee registries keep valid devices and zero readings', () => {
  const entity = {entity_id:'sensor.test_lqi', device_id:'a'};
  const home = {
    devices:{a:{id:'a',identifiers:[null,['zha','1']]},b:{id:'b', identifiers:'broken'},c:null},
    entities:{key:entity,old:null}, areas:null, states:null
  };
  assert.deepEqual(deviceRows(home),[['Unassigned','a','a','unknown']]);
  home.states = {[entity.entity_id]:{state:'0'}};
  assert.equal(deviceRows(home)[0][3],'0');
  home.states[entity.entity_id].state='unavailable';
  assert.equal(deviceRows(home)[0][3],'unknown');
  home.connected=false;
  assert.deepEqual(deviceRows(home),[]);
  assert.match(emptyMessage(home),/Reconnect/);
});
test('distinguish startup from empty or inaccessible device lists', () => {
  assert.match(emptyMessage(null),/Reload/);
  assert.match(emptyMessage({devices:{}}),/administrator/);
  assert.match(emptyMessage({devices:{},user:{is_admin:true}}),/Zigbee2MQTT/);
});
