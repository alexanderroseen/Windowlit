import test from 'node:test';
import assert from 'node:assert/strict';
import { Adjust, adjustmentGroup, adjustmentHint, adjustmentProblem } from '../custom_components/windowlit/www/windowlit/fn/adjust.js';

const id = 'light.desk';
test('do not expand damaged or unavailable groups', () => {
  for (const entity of [null,{state:'unavailable'},{state:'on',attributes:{entity_id:'light.other'}}])
    assert.deepEqual(adjustmentGroup({[id]:entity},id).light, []);
  const group = adjustmentGroup({[id]:{state:'on',attributes:{entity_id:[id,id,null,'fan.a']}}},id);
  assert.deepEqual(group.light,[id]);
  assert.match(adjustmentHint({},group),/access/);
  assert.match(adjustmentHint({[id]:{state:'off'}},group),/Turn on/);
  assert.match(adjustmentHint({[id]:{state:'on'}},group),/supports brightness/);
});
test('offline controls and invalid offsets send no commands', () => {
  const calls = [], h = {connected:false,states:{[id]:{state:'on',attributes:{brightness:100}}}};
  const a = new Adjust({_hass:h,_call:(...args)=>calls.push(args)});
  assert.match(adjustmentProblem(null),/Waiting/);
  a.assign({light:[id]},10);
  h.connected = true;
  a.assign({light:[id]},NaN);
  assert.equal(calls.length,0);
  a.assign({light:[id]},10);
  assert.equal(calls[0][3].brightness,110);
});
test('old and malformed helper records never produce invalid brightness', () => {
  const states = {[id]:{state:'on',attributes:{brightness:100}}};
  const a = new Adjust({_hass:{states}});
  for (const state of ['{','null','{"t":"45h","v":{"10":null,"200":["bad"]}}','{"v":[]}']) {
    states['input_text.sg_justera'] = {state};
    a.koll();
    assert.equal(a.of({light:[id]}),0);
  }
});
