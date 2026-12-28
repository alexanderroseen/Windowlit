import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis;
const base = '../custom_components/windowlit/www/windowlit/fn/';
const { BathRows, minutesToTarget } = await import(base+'bath-rows.js');
const { workState, workText } = await import(base+'item-state.js');
const { stateHtml } = await import(base+'dashboard-home.js');
const id = 'climate.unit', items = [{ type:'hotTub', ent:id, nameLabel:'Oak' }];
const heat = (water, goal, action='heating', state='heat') => ({entity_id:id,state,attributes:{current_temperature:water,temperature:goal,hvac_action:action}});
test('Home and Check use the 3D reading, including idle, off, missing and Fahrenheit',()=>{
  const rows = new BathRows();
  for(const [entity, sign, text] of [[heat(37,39),'warming','Heating · 37 → 39 °C'],[heat(39,39,'idle'),'degrees','On · 39 °C'],
    [heat(28,39,'idle','off'),'','Turned off · 28 °C'],[heat(37,39,'idle','unavailable'),'','Not responding']]){
    const h={states:{[id]:entity}}, result=rows.rows(h,items,0);
    assert.equal(workState('hotTub',entity).sign,sign);
    assert.equal(result[0].value,workText(h,'hotTub',entity));
    assert.equal(result[0].value,text);
    assert.ok(stateHtml(h,{title:'Home',urgent:[],calm:[],extra:[]},null,'',result).includes(text));
  }
  assert.equal(rows.rows({states:{}},items,0)[0].value,'Not responding');
  const h={states:{[id]:heat(98,102),'water_heater.unit':heat(85,92)},config:{unit_system:{temperature:'°F'}}};
  assert.deepEqual(rows.rows(h,[...items,...items,{type:'pool',entity:'water_heater.unit'}],0).map(r=>r.value),['Heating · 98 → 102 °F','Heating · 85 → 92 °F']);
  assert.ok(rows.changed({states:{...h.states,'water_heater.unit':heat(86,92)}}));
  assert.deepEqual(rows.rows(h,[{type:'hotTub',ent:'lock.lid'},{type:'pool'}],0),[]);
});
test('only consistent recent heating with an unchanged target earns an estimate',()=>{
  const rows=new BathRows(), points=[34,35,36,37].map((water,i)=>({water,at:i*600000}));
  for(const {water,at} of points){
    const value=rows.rows({states:{[id]:{...heat(water,39),last_updated:new Date(at).toISOString()}}},items,at)[0].value;
    assert.equal(value.includes('≈ 20 min'),water===37);
  }
  assert.equal(minutesToTarget(points,39,3000000),null);
  assert.equal(minutesToTarget(points,45,1800000),null);
  assert.equal(minutesToTarget([...points.slice(0,3),{at:1800000,water:36}],39,1800000),null);
  assert.doesNotMatch(rows.rows({states:{[id]:heat(37,40)}},items,1800000)[0].value,/≈/);
});
