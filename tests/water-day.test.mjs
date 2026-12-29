import test from "node:test";
import assert from "node:assert/strict";
globalThis.self ??= globalThis;
globalThis.window ??= globalThis;
globalThis.location ??= new URL("http://localhost/");
const F = "../custom_components/windowlit/www/windowlit/fn/";
const {waterToday,litres,irrigation,zoneShapes,usualWater}=await import(F+"water-day.js");
const {irrigationHtml}=await import(F+"dashboard-energy.js");
const {midnight}=await import(F+"night-hours.js");
const zone="Europe/Stockholm";
test("counter resets and local nights including both clock changes",()=>{
  for(const [date,hours] of [["2026-03-29",23],["2026-10-25",25]]) {
    const noon=Date.parse(date+"T12:00Z"),t=midnight(noon,0,zone),end=midnight(noon,1,zone);
    assert.equal(end-t,hours*3600000);
    const samples=[{t:t-100,value:20},{t,value:24},{t:t+200,value:25},{t:noon,value:.2},{t:end-1,value:.3},{t:end,value:.4}];
    const day=waterToday(samples,end-1,zone,"m³");
    assert.equal(day.litres,1300);assert.equal(day.resets,1);assert.ok(day.estimated);
    assert.equal(waterToday(samples,end,zone).litres,0);
  }
  assert.equal(litres(2,"gal"),7.570823568);assert.equal(litres(2,"L"),2);assert.equal(litres(2,"kWh"),null);
  assert.equal(waterToday([],0,"UTC").litres,null);
});
test("at least seven comparable days, missing hour, incomplete day",()=>{
  const day=[{to:1,v:5},{to:2,v:20}],days=Array(7).fill(day);
  assert.equal(usualWater(day,days.slice(1),"L",1),null);
  assert.equal(usualWater(day,[...days.slice(1),[{v:null},{}]],"L",1),null);
  assert.deepEqual(usualWater(day,days,"L",1),{current:5,usual:5,days:7});
});
test("irrigation is read-only, scoped, escaped and explicit about guesses",()=>{
  const h={language:"en",states:{"valve.main":{state:"closed",attributes:{}}}};
  assert.equal(irrigationHtml(h,0),"");
  h.states["valve.sprinkler"]={state:"open",last_changed:"2026-01-01T10:00Z",attributes:{friendly_name:"<Bed>",duration_seconds:900}};
  h.states["valve.lawn"]={state:"closed",attributes:{device_class:"irrigation",rain_pause:true}};
  const now=Date.parse("2026-01-01T10:10Z"), html=irrigationHtml(h,now);
  assert.match(html,/&lt;Bed&gt;/);assert.match(html,/Rain pause/);assert.match(html,/guessed/);
  const zones=irrigation(h.states,now);
  assert.equal(zones[0].remaining,300);assert.equal(zones[0].elapsed,600);
  const shapes=zoneShapes(zones,[[0,0],[4,0],[4,2],[0,2]]);
  assert.ok(shapes[0].approximate&&shapes[0].polygon.every(([x])=>x<=2));
});
