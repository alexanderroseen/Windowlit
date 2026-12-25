import test from 'node:test';
import assert from 'node:assert/strict';

test('quality changes update the selected reading without replacing the device list', async () => {
  let MapCard, renders = 0, button;
  const status = {}, root = {
    set innerHTML(html) {renders++;},
    querySelector(selector) {
      if(selector==='p') return status;
      if(selector==='figure') return {querySelector:()=>({})};
      return {append(){}};
    },
    querySelectorAll:()=>[button]
  };
  globalThis.HTMLElement = class { getAttribute(k){return this.at?.[k]??null} setAttribute(k,v){(this.at??={})[k]=v} attachShadow(){this.shadowRoot=root;this.style={setProperty(){}};} };
  globalThis.customElements = {get(){},define(_,type){MapCard=type;}};
  globalThis.document = {createElement(tag){
    const el = {dataset:{},setAttribute(){},append(){}};
    if(tag==='button') button=el;
    return el;
  }};
  await import('../custom_components/windowlit/www/windowlit/windowlit-zigbee-map.js');
  const view = new MapCard();
  const home = {devices:{a:{id:'a',identifiers:[['zha','1']]}},entities:{key:{entity_id:'sensor.a_lqi',device_id:'a'}}};
  view.hass = home;
  view.setConfig({});
  button.onclick();
  for(let i=0;i<100;i++) view.hass = {...home,states:{'sensor.a_lqi':{state:String(i)}}};
  assert.equal(renders,1);
  assert.match(status.textContent,/Link quality: 99/);
});
