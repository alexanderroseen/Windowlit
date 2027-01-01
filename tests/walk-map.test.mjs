import test from "node:test";
import assert from "node:assert/strict";
globalThis.self ??= globalThis;
globalThis.window ??= globalThis;
globalThis.location ??= new URL("http://localhost/");
const F = "../custom_components/windowlit/www/windowlit/fn/";
import { readFileSync, readdirSync } from "node:fs";
const demos = new URL(F+"../demo_homes/",import.meta.url);
const { translateData } = await import(F+"field-names.js");
const { planForm } = await import(F+"planbuild-format.js");
const homes = readdirSync(demos).filter(n=>n.endsWith(".json")).map(n=>[n.slice(0,-5),translateData(JSON.parse(readFileSync(new URL(n,demos))))]);
const {drawFloor,floorMap,nearestTarget}=await import(F+"walk-map.js");
const W=await import(F+"walk.js");
for(const [name,data] of homes) test("floor polygons and mobile map "+name,()=>{
  const plan=planForm(data);
  const rooms=plan.room.map(q=>({...q,poly:q.p,box:[0,0,1,1]}));
  for(let level=0;level<plan.storeys;level++){
    const svg=floorMap({rooms,items:{},places:[],walls:[],lit:()=>false,level});
    assert.equal((svg.match(/<polygon/g)||[]).length,rooms.filter(r=>r.storey===level).length);
    assert.doesNotMatch(svg,/NaN/);
  }
  const css=readFileSync(new URL(F+"walk.js",import.meta.url),"utf8");
  assert.ok(+css.match(/\.smal \.gakarta\{width:(\d+)px/)[1]<390/3);
});
test("stairs on both levels, blocked room, closest reachable floor cell",()=>{
  for(const level of [0,1,2]) assert.equal(floorMap({rooms:[],items:{s:{type:"stairs",x:1,z:2}},places:[],walls:[],level}).includes("path"),level<2);
  const N={W:60,H:10,P:600,levels:1,gx0:0,gz0:0,ix:x=>Math.floor(10*x),iz:x=>Math.floor(10*x),floor:new Float32Array(600),interlock:new Uint8Array(600)};
  for(let i=0;i<10;i++) N.interlock[60*i+20]=1;
  N.interlock[65]=1;
  const r=W.reachable(N,0);
  assert.equal(W.nearestReachable(N,r,5,0,[3,0,5,1]),-1);
  assert.equal(W.nearestReachable(N,r,5,.05,null,Infinity),19);
  assert.notEqual(W.nearestReachable(N,r,.55,.15,null,Infinity),65);
});
test("a wall hides a device, only the closest allowed first hit counts",()=>{
  assert.equal(nearestTarget([{distance:1},{distance:3,entity:"lamp"},{distance:1,entity:"lock"},{distance:2,entity:"door"}],4,id=>id!=="lock"),"door");
  assert.equal(nearestTarget([{distance:1},{distance:5,entity:"lamp"}],4,()=>true),null);
});
test("in a drawn home the lamps are on the card's own copy of the rooms, and the map, the line of text and a child's lamps use them",()=>{
  const lit="light.a", bare={id:"kitchen",nameLabel:"Kitchen",storey:0,box:[0,0,2,2]}, k={_data:{room:[bare]},_room:[{...bare,light:[lit,"light.b"]}],_hass:{states:{},language:"en"},_on:e=>e===lit,
    _stat:e=>({state:"on",attributes:{entity_id:["light.a_member"]}}),profileAllows:e=>e===lit};
  const w=Object.create(W.default); w.k=k;
  assert.match(w.roomText(bare),/1 of 2 lights on/); assert.equal(w.controllable("light.a_member"),lit);
  const el={innerHTML:"",firstElementChild:null}; Object.defineProperty(el,"firstElementChild",{get(){return this.innerHTML?{setAttribute(){},lastElementChild:{setAttribute(){}}}:null}});
  drawFloor(Object.assign(w,{mapEl:el,p:{x:1,z:1},yaw:0,s:0,wallL:[[]],network:{ground0:1},roomId:null,mapWindowPane:()=>({x:1,z:1,s:4})}));
  assert.match(el.innerHTML,/fill="#69531e"/);
});
