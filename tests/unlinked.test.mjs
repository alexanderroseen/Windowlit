import test from "node:test";
import assert from "node:assert/strict";
globalThis.self ??= globalThis;
globalThis.window ??= globalThis;
globalThis.location ??= new URL("http://localhost/");
const F = "../custom_components/windowlit/www/windowlit/fn/";
const { unlinked,changeLinks }=await import(F+"unlinked.js");
test("stored items are in scene coordinates, edits preserve the original position",async()=>{
  const {planMode}=await import(F+"planbuild.js");
  const p={wallList:[],room:[{id:"room",p:[[0,0],[4,0],[4,4],[0,4]],area_id:"a"}]};
  const {dx,dz}=planMode(p);
  p.items={a:{type:"floorLamp",m:[30,30,120],x:dx+1,z:dz+2}};
  const h=home(["light.test"]), [row]=unlinked(p,h);
  assert.equal(row.place.room,"room");assert.equal(row.safe,"light.test");
  assert.equal(changeLinks(p,h,{}).plan.items.a.x,dx+1);
});
const item=(type,area_id="a")=>({type,area_id,x:1,z:2});
const home=(ids)=>({states:Object.fromEntries(ids.map(id=>[id,{state:"on"}])),entities:Object.fromEntries(ids.map(id=>[id,{area_id:"a"}]))});
test("400 items, repeated best candidates, single undo, no available rows",()=>{
  const plan={items:{}},h=home([]);
  for(let i=0;i<400;i++){
    plan.items[i]=item("floorLamp","a"+i);
    h.states["light.l"+i]={state:"on"};h.entities["light.l"+i]={area_id:"a"+i};
  }
  const r=changeLinks(plan,h,{});assert.equal(r.changed.length,400);
  assert.equal(unlinked(r.plan,h).length,0);assert.equal(r.undo(),plan);assert.ok(!plan.items[0].ent);
  plan.items[1].area_id="a0";assert.equal(changeLinks(plan,h,{}).changed.length,398);
});
test("equal matches, roomless, missing and occupied, opt out",()=>{
  const h=home(["light.a","light.b","light.c","light.d","light.e"]);
  const plan={items:{a:item("lamp"),b:{...item("lamp"),ent:"light.b"},c:item("lamp",null),d:{...item("lamp"),ent:"light.old"}}};
  const rows=unlinked(plan,h);assert.equal(rows.length,3);
  assert.ok(rows.every(r=>!r.safe&&r.suggestions.length===3&&r.suggestions.every(s=>s.id!=="light.b")));
  assert.equal(rows[2].missing,"light.old");
  assert.equal(unlinked(changeLinks(plan,h,{key:rows[0].key,ignore:true}).plan,h).length,2);
});
test("area from device, translations and drawer opening validation",()=>{
  const h=home(["binary_sensor.d","switch.geschirrspuler","light.left","light.right"]);
  h.states["binary_sensor.d"].attributes={device_class:"door"};
  h.entities["light.left"]={device_id:"d"};h.devices={d:{area_id:"a"}};
  const p={wallList:[{id:"w",a:[0,0],b:[3,0]}],room:[{id:"r",p:[[0,0],[3,0],[3,3],[0,3]],area_id:"a"}],
    openings:[{wall:"w",type:"door",pos:1,id:"o"}],items:{dish:item("dishwasher"),light:{...item("lamp"),name:"Lampa vänster"}}};
  const rows=unlinked(p,h);assert.equal(rows.find(r=>r.id==="o").place.x,1);
  const r=changeLinks(p,h,{}, {opening:()=>null});assert.equal(r.changed.length,2);
  assert.equal(r.plan.items.light.ent,"light.left");assert.equal(r.plan.items.dish.ent,"switch.geschirrspuler");
  assert.equal(changeLinks(p,h,{}).plan.openings[0].ent,"binary_sensor.d");
});
