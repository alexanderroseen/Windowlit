import test from "node:test";
import assert from "node:assert/strict";
globalThis.self=globalThis;globalThis.window=globalThis;globalThis.location=new URL("http://localhost/");
const {exchange,flights}=await import("../custom_components/windowlit/www/windowlit/fn/proposal-fit.js");
const ring=(x,w,z=0)=>[[x,z],[x+w,z],[x+w,z+w],[x,z+w]];
test("200 layouts: translate the walls and all their links or change nothing",()=>{
  let seed=301;const rnd=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32;
  for(let i=0;i<200;i++){
    const w=3+rnd()*4,dx=10+rnd()*5,a={id:"a",p:ring(0,w),area_id:"west"},b={id:"b",p:ring(dx,w)},room=[a,b];
    const plan={room,wallList:room.flatMap(r=>r.p.map((p,j)=>({id:r.id+j,a:p,b:r.p[(j+1)%4]}))),openings:[{wall:"a0",pos:1,width:.8,ent:"binary_sensor.front"}]};
    const now={things:{seat:{x:1,z:1,ent:"switch.seat"},desk:{x:dx+2,z:2}},lamps:{l:[dx+1,1,{h:2}]}};
    const list=[{id:"seat",x:1,z:1},{id:"desk",x:dx+2,z:2},{lamp:"l",x:dx+1,z:1}].map(q=>({...q,y:0,h:1,w:.7,d:.7,aimDir:0}));
    const prev=JSON.stringify([plan,now]);
    const n=exchange(plan,a,b,now,list); assert.ok(!n.reason);
    assert.deepEqual(n.room[0].p,b.p);assert.equal(n.room[0].area_id,"west");
    assert.equal(n.wallList.find(w=>w.id===plan.openings[0].wall).a[0],dx);
    assert.equal(plan.openings[0].ent,"binary_sensor.front");assert.equal(n.things.seat.ent,"switch.seat");
    assert.equal(n.things.seat.x,dx+1);assert.equal(n.things.desk.x,2);assert.deepEqual(n.lamps.l,[1,1,{h:2}]);
    assert.ok(exchange(plan,a,b,now,[...list,{...list[0],x:1.1}]).reason);
    assert.ok(exchange(plan,a,b,now,[{...list[0],x:.1}]).reason);
    assert.ok(exchange(plan,a,{...b,p:ring(dx,w+.5)},now,list).reason);
    assert.equal(JSON.stringify([plan,now]),prev);
  }
});
test("shared level edge, landings, wall, gate, object and deck",()=>{
  const high={p:ring(0,4),h:.68},low={p:ring(4,4),h:0},p={height:[high,low]};
  const [f]=flights(p,high);assert.equal(f.count,4);assert.equal(f.steps.length,3);assert.equal(f.steps[0].h,.51);
  assert.deepEqual(flights({...p,lines:[{p:[[4.2,0],[4.2,4]]}]},high),[]);
  assert.deepEqual(flights({...p,wallList:[{id:"door",a:[4,0],b:[4,4]}]},high),[]);
  assert.deepEqual(flights(p,high,[{x:4.2,z:2,w:2,d:4,aimDir:0}]),[]);
  assert.equal(flights({deck:[high]},high).length,4);
});
