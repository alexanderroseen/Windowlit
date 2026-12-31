import test from 'node:test';
import assert from 'node:assert/strict';
import {mapRoute, mapLeg, spans} from '../custom_components/windowlit/www/windowlit/fn/map-route.js';
import {worldOf,kmAcross} from '../custom_components/windowlit/www/windowlit/fn/area-math.js';
test('the same centre, north and scale on the outward and return journeys',()=>{
  let checked=0;
  for(const [w,h] of [[390,844],[1024,768],[1920,1080]])for(let lat=-70;lat<=70;lat++){
    const home=worldOf(lat,179.999);
    let previous=0;
    for(let i=0;i<=120;i++){
      const v=mapRoute(home,w,h,i/40,{north:350}), back=mapRoute(home,w,h,3-(120-i)/40,{north:-10});
      assert.ok(Math.abs((home.x-v.x)*v.s)<=w*.05 && Math.abs((home.y-v.y)*v.s)<=h*.05);
      assert.ok(Math.abs(v.s/back.s-1)<1e-12 && Math.abs(v.north-back.north)<1e-9);
      assert.ok(v.km>previous && (!previous||v.km/previous<1.06));
      if(i%40===0)assert.ok(Math.abs(kmAcross(v.y)*w/v.s-spans[i/40])<1e-10);
      if(i>=40 && i<=80)assert.ok(Math.abs(mapLeg(home,w,h,mapRoute(home,w,h,2),(i-40)/40).s/v.s-1)<1e-12);
      previous=v.km;checked++;
    }
  }
  assert.equal(checked,51183);
});
test('reduced motion is a single change in either direction',()=>{
  for(const [from,to] of [[0,2],[2,0],[0,3],[3,0]]){
    const stops=Array.from({length:101},(_,i)=>mapRoute(worldOf(0,0),390,844,i/100,{reduced:true,from,to}).s);
    assert.equal(stops.filter((v,i)=>i && stops[i-1]!==v).length,1);
  }
});
