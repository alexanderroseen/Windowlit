import {readFileSync} from "node:fs";
globalThis.self??=globalThis;
globalThis.window??=globalThis;
globalThis.location??=new URL("http://localhost/");
const root=new URL("../custom_components/windowlit/www/windowlit/fn/",import.meta.url);
const mod=n=>import(new URL(n+".js",root));
const K=await mod("kit");
const types=await K.types(p=>JSON.parse(readFileSync(new URL(p,root),"utf8")));

import test from "node:test";
import assert from "node:assert/strict";
const {propose,roomChoices}=await mod("furnish-suggestions");
const {reviewHtml,selectedHome}=await mod("plan-import");
const {normPlan}=await mod("planbuild");
const {places}=await mod("plan-furniture");
const {groups}=await mod("furnish-catalogue");
const {areasByName}=await mod("room-areas");

function five(){
  const room=[],wallList=[],openings=[];
  let x=0;
  for(const [w,d] of [[5,4],[4,4],[3.5,3],[2.8,2.8],[2.4,2.4]]){
    const p=[[x,0],[x+w,0],[x+w,d],[x,d]],id="r"+room.length;
    room.push({p,id,nameLabel:"",storey:0});
    for(let i=0;i<4;i++)wallList.push({id:id+"w"+i,a:p[i],b:p[(i+1)%4],t:.15,storey:0});
    x+=w+.5;
  }
  return normPlan({room,wallList,openings});
}

test("five empty rooms: preview, explicit acceptance, cancel and undo",()=>{
  const plan=five(), before=JSON.stringify(plan), proposal=propose(plan,types);
  const review={plan,proposal,count:{rooms:5,walls:20,openings:0},unfit:[],wrong:[],left:[],fixed:[],notes:[],names:{}};
  const html=reviewHtml(review);
  assert.match(html,/guesses based on room names/);
  assert.doesNotMatch(html,/data-guess[^>]*checked/);
  assert.equal(selectedHome(review,null),null);
  assert.equal(selectedHome(review,{furniture:true}).plan,plan);
  const picked=selectedHome(review,{suggested:true});
  assert.deepEqual(picked.plan.room.map(r=>r.nameLabel),["Living room","Bedroom","Kitchen","Office","Bathroom"]);
  assert.deepEqual(areasByName(picked.plan,{a:{name:"Office",area_id:"a"}}),{});
  assert.equal(JSON.stringify(plan),before);
  const from={list:picked.furniture,walls:new Set(plan.wallList.map(w=>JSON.stringify([w.a,w.b])))};
  assert.equal(Object.keys(places(picked.plan,from,{},K).fresh).length,10);
  assert.equal(Object.keys(places(normPlan({}),from,{},K).fresh).length,0);
  const shelfTaps=id=>{
    for(const [,shelves] of groups(false))for(const [,items] of shelves)
      if(items.includes(id))return 1+Number(shelves.length>1);
    throw new Error(id);
  };
  const n=picked.furniture.length, depth=picked.furniture.reduce((v,f)=>v+shelfTaps(f.type),0);
  for(const f of picked.furniture)assert.deepEqual(f.m,types[f.type].m);
  assert.ok(picked.plan.room.every(r=>roomChoices(r,types).length===2));
  // Add object, catalogue path, type, placement, Add. Name = field plus entry.
  const baseline=n*4+depth, direct=n*4, scan=baseline+2*plan.room.length;
  assert.deepEqual({baseline,direct,scan},{baseline:60,direct:40,scan:70});
  console.log("actions",JSON.stringify({n,depth,baseline,direct,scan,accepted:1}));
});

test("respect existing names, openings, missing types and non-rectangular rooms",()=>{
  const plan=five(), r=plan.room[0];
  r.nameLabel="Office";
  plan.openings.push({wall:"r0w0",pos:2.5,type:"door",width:1});
  const result=propose(plan,types);
  assert.equal(result.plan.room[0],r);
  assert.ok(result.furniture[0].z>2);
  assert.deepEqual(roomChoices(r,{}),[]);
  r.p.pop();
  assert.equal(propose(plan,types).plan.room[0],r);
  assert.deepEqual(propose({...plan,room:[r]},types).rows,[]);
});

test("a bedroom with a window across from the bed still gets its bed", () => {
  const p=[[0,0],[5.8,0],[5.8,3.8],[0,3.8]], wallList=p.map((a,i)=>({id:"w"+i,a,b:p[(i+1)%4],t:.2,storey:0}));
  const plan=(type)=>normPlan({room:[{p,id:"r1",nameLabel:"Bedroom",storey:0}],wallList,openings:[{id:"o1",wall:"w2",type,pos:2.9,width:1.4,height:1.2,sill:type==="door"?0:.9}]});
  assert.equal(propose(plan("windowPane"),types).furniture[0]?.type,"bed");
  assert.ok(!propose(plan("door"),types).furniture.some(q=>q.type==="bed"&&Math.abs(q.x-2.9)<1&&q.z>1.5),"nothing where the door opens");
});
