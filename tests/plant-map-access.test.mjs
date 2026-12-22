import test from 'node:test';
import assert from 'node:assert/strict';

let PlantMap;
globalThis.window = {};
globalThis.HTMLElement = class {};
globalThis.customElements = {define(name, type){ PlantMap = type; }};
await import('../custom_components/windowlit/www/windowlit/plants/windowlit-plant-map.js');

test('offline and non-admin users cannot write a plant position', async () => {
  const view = new PlantMap();
  let writes = 0, refreshes = 0;
  Object.assign(view,{_hass:{user:{is_admin:true}},_E:{},_syncAccess(){refreshes++;},_ladda(){},_status(){},
    _D:{sparaPos(){writes++;}}});
  view.hass = null;
  view.hass = {connected:false};
  assert.equal(view._admin(),false);
  await view._sparaPos('a',[1,2]);
  view.hass = {states:{},user:{is_admin:false}};
  await view._sparaPos('a',[1,2]);
  assert.equal(refreshes,2);
  assert.equal(writes,0);
  view.hass = {states:{},user:{is_admin:true}};
  assert.equal(view._admin(),true);
  assert.equal(refreshes,3);
});

test('failed plant moves restore the saved position', async () => {
  const view = new PlantMap();
  Object.assign(view,{_hass:{user:{is_admin:true}}, _pos:{a:[1,2]}, _rita(){}, _visaInfo(){}, _status(text){this.message=text;},
    _D:{async sparaPos(){throw Error('offline');}}});
  await view._sparaPos('a',[4,5]);
  assert.deepEqual(view._pos.a,[1,2]);
  assert.match(view.message,/Could not save/);
});

test('plant map stops observing and resumes once after remount', () => {
  const view = new PlantMap();
  let active=0,stops=0;
  Object.assign(view, {shadowRoot:{getElementById(){},querySelector(){return {};}},
    _resize:{observe(){active++;},disconnect(){active--;}},
    _folj:[()=>stops++], _gpsStopp(){}});
  for(let i=0;i<3;i++) {
    view.connectedCallback();
    assert.equal(active,1);
    view.disconnectedCallback();
    assert.equal(active,0);
  }
  assert.equal(stops,1);
});
