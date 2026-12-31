import test from 'node:test';
import assert from 'node:assert/strict';
import { aircraftKind, nearest, Tracks } from '../custom_components/windowlit/www/windowlit/fn/flight-track.js';
const plane = { key:'x', lat:0, lon:179.99, at:0, up:1000, speed:220, course:90 };
test('four shapes and the closest pass over a home across the date line',()=>{
  assert.deepEqual(['B738','AT76','H145','ZZZZ'].map(code=>aircraftKind({code})),['jet','propeller','helicopter','unknown']);
  const home={lat:0,lon:-179.99,up:10}, n=nearest(home,plane);
  assert.ok(Math.abs(n.distance-990)<0.001 && Math.abs(n.seconds-10.11)<0.1);
  for (const speed of [0,null])assert.equal(nearest(home,{...plane,speed}),null);
  assert.equal(nearest(home,{...plane,course:270}),null);
});
test('200 simultaneous tracks, date line, stale report, jumps, reduced motion and disappearance',()=>{
  for(let run=0;run<5;run++){
    const s=new Tracks(), a=Array.from({length:200},(_,key)=>({...plane,key,course:350}));
    const b=a.map(p=>({...p,at:10000,lon:-179.99,course:10}));
    s.update(a,0);s.update(b,10000);s.update(a,12000);
    const mid=s.positions(15000);
    assert.equal(mid.length,200);
    assert.ok(mid.every(x=>Math.abs(x.p.lon)>179.999 && x.p.course===0 && x.moving));
    assert.equal(s.positions(15000,true)[0].p.lon,-179.99);
    assert.ok(s.positions(15000)[0].trail>s.positions(20000)[0].trail);
    s.update([{...b[0],at:20000,lon:50}],20000);
    assert.equal(s.rows.size,1);assert.equal(s.positions(20001)[0].p.lon,50);
    assert.equal(s.positions(20001)[0].trail,0);
    s.update([{...b[0],at:30000,lon:50,speed:0}],30000);
    assert.equal(s.positions(30001)[0].moving,false);
    s.update([],40000);assert.equal(s.rows.size,0);
  }
});
