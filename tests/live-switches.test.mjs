import test from 'node:test';
import assert from 'node:assert/strict';
import {privateView} from '../custom_components/windowlit/www/windowlit/fn/private-view.js';
import {guestOn,sitterOn} from '../custom_components/windowlit/www/windowlit/fn/home-state.js';

test('one live scan per camera decision, no stale grants and no scans for two named switches',()=>{
  let scans=0;
  const st={}, states=new Proxy(st,{ownKeys(t){scans++;return Reflect.ownKeys(t);}});
  const k={_hassLive:{connection:{},states},_config:{}};
  for(let i=0;i<3000;i++)st['sensor.a'+i]={state:'off'};
  assert.ok(privateView(k));
  assert.equal(scans,1);
  st['input_boolean.guest_mode']={state:'on'};
  assert.equal(privateView(k),false);
  assert.equal(scans,2);
  k._config={guest:'input_boolean.custom',childGuard_entity:'input_boolean.care'};
  assert.equal(privateView(k),true);
  st[k._config.childGuard_entity]={state:'on'};
  assert.equal(privateView(k),false);
  assert.equal(scans,2);
  for(const config of [{},{guest:'input_boolean.custom'},{childGuard_entity:'input_boolean.care'}]){
    k._config=config;
    assert.equal(privateView(k),!guestOn(st,config)&&!sitterOn(st,config));
  }
});
