import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.self = globalThis;
const {statusMode, statusChipsHtml} = await import('../custom_components/windowlit/www/windowlit/fn/ui/statusrad.js');
const {ControlPanel} = await import('../custom_components/windowlit/www/windowlit/fn/ui/styrpanel.js');
const {digit} = await import('../custom_components/windowlit/www/windowlit/fn/ui/ui.js');

test('incomplete status never implies all locked or closed, known warnings remain', () => {
  const opening = state => ({state,attributes:{device_class:'window'}});
  const states = {'lock.a':{state:'locked'},'lock.b':{state:'unknown'},'binary_sensor.a':opening('off'),'binary_sensor.b':opening('unavailable')};
  const get = () => statusMode({_data:{},_doorType:{}},{states},0);
  assert.deepEqual(get().map(x=>x.id),['isLit','incomplete']);
  states['lock.a'].state = 'unlocked';
  states['binary_sensor.a'].state = 'on';
  assert.deepEqual(get().filter(x=>x.warn).map(x=>x.id),['incomplete','read','isOpen']);
  assert.match(statusChipsHtml(get()),/unknown status/);
  assert.deepEqual(statusMode({}, {connected:false,states},0),[]);
});

test('missing data removes old controls and gives a recovery action', () => {
  const k = {getAttribute:()=> '2', shadowRoot:{activeElement:null}, _on:()=>false, _chipsEl:{classList:{toggle(){},contains(){return false;}}}};
  const panel = new ControlPanel(k);
  panel.el = {setAttribute(name,value){this[name] = value;}, removeAttribute(name){delete this[name];}, hasAttribute(name){return name in this;}, contains(){return false;}, innerHTML:'old'};
  panel.L = {};
  panel.update();
  assert.equal(panel.L,null);
  assert.equal(panel.el['aria-busy'],'true');
  k._hass={connected:false};
  panel.update();
  assert.match(panel.el.innerHTML,/Reconnect/);
  k._hass={states:{}};
  k._data={roomGroups:[null]};
  panel.update();
  assert.match(panel.el.innerHTML,/incomplete/);
  k._data.roomGroups=[];
  panel.update();
  assert.match(panel.el.innerHTML,/administrator/);
  k._hass.user={is_admin:true};
  panel.update();
  assert.match(panel.el.innerHTML,/Draw the house/);
});

test('only actual numbers or numeric strings count as readings', () => {
  for (const value of ['   ',null,[],false]) assert.match(digit(value),/<b>–<\/b>/);
  assert.doesNotMatch(digit('0'),/<b>–<\/b>/);
});
