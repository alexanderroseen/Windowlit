import test from 'node:test';
import assert from 'node:assert/strict';
import { normalize, statusProblem, canControl } from '../custom_components/windowlit/www/windowlit/fn/quick-model.js';

test('distinguish startup, access, empty home and reconnection', () => {
  for (const h of [null, {}, {states: []}]) assert.match(statusProblem(h), /Waiting/);
  assert.match(statusProblem({states:{}}), /administrator/);
  assert.match(statusProblem({states:{},user:{is_admin:true}}), /Add a device/);
  const h = {connected:false,states:{'light.desk':{state:'off'}}};
  assert.match(statusProblem(h), /lost/);
  assert.equal(canControl(h,'light.desk'),false);
  h.connected = true;
  assert.equal(statusProblem(h),'');
  assert.equal(canControl(h,'light.desk'),true);
});
test('reject missing and unavailable controls', () => {
  for (const state of [null, undefined, '', 'unknown', 'unavailable'])
    assert.equal(canControl({states:{a:{state}}}, 'a'), false);
  assert.equal(canControl({states:{}}, 'a'), false);
});
test('recover legacy actions and ignore damaged records', () => {
  const m = normalize({actions:[null, {entity:42}, 'light.desk'], order:['footer','footer'], status:{items:['constructor','home','home']}});
  assert.deepEqual(m.actions.entities,[{entity:'light.desk'}]);
  assert.deepEqual(m.status.items,['home']);
  assert.equal(m.order.length,5);
});
