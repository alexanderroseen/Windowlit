/* Floors and rooms apart: everything fits in the picture, nothing covers anything else, both can be on at once, and the home is as before afterwards. */
import test from 'node:test';
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
const root=new URL("../",import.meta.url), W=new URL("custom_components/windowlit/www/windowlit/",root);
const {THREE:T}=await import("./lamp-home.mjs");
const {AllRooms}=await import(new URL("fn/rooms-apart.js",W));
const {Apart}=await import(new URL("fn/floors-apart.js",W));
const P=await import(new URL("fn/planbuild.js",W));
const V=T.Vector3;
let layouts=0,groups=0,boxes=0;
function check(data,n,w,h,Layout) {
  const cam=new T.PerspectiveCamera(30,w/h,.05,1000), target=new V();
  cam.position.set(12,18,24);
  const k={_data:data,_room:data.room,_cam:cam,_canvas:{clientWidth:w,clientHeight:h,after(){}},_controls:{target,maxDistance:120,update(){}}};
  const info={n,h:3,ground:0,base:0}, original=JSON.stringify(data.room);
  const a=new Layout({card:k,info,combined:Layout===AllRooms,upstairs:new Map()});
  a.e=1;a.look(true);cam.updateMatrixWorld();
  const rectangles=new Map();
  function add(id,b,delta,level) {
    const points=rectangles.get(id)||[]; rectangles.set(id,points);
    for(const x of [b[0],b[2]])for(const z of [b[1],b[3]])for(const y of [0,2.95]) {
      const p=new V(x,level*3+y,z).add(delta).project(cam);
      assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<1,JSON.stringify([w,h,n,p]));
      points.push(p);
    }
    boxes++;
  }
  if(Layout===AllRooms) {
    for(const [i,p] of a.pieces.entries()) {
      add(p.to,p.box,a.move(i),p.level);
      const mid=new V((p.l0+p.r0+p.l1+p.r1)/4,p.level*3+.4,(p.z0+p.z1)/2);
      assert.deepEqual(a.put(mid.clone()).toArray(),mid.clone().add(a.move(i)).toArray());
      a.cut(i);assert.equal(a.planes[1].constant,(p.level+1)*3-.02);
    }
  } else for(let i=0;i<n;i++)add(i,a.ground(i),a.move(i),i);
  const area=[...rectangles.values()].map(q=>new T.Box2().setFromPoints(q));
  area.forEach((b,i)=>area.slice(i+1).forEach(c=>assert.ok(!b.intersectsBox(c),JSON.stringify({w,h,n,i,b,c}))));
  groups+=area.length; layouts++;
  a.e=0;
  for(const r of data.room) {
    const p=new V(r.box[0]+.1,r.storey*3+.1,r.box[1]+.1);
    assert.deepEqual(a.put(p.clone()).toArray(),p.toArray());
  }
  assert.equal(JSON.stringify(data.room),original);
}
test("two to four floors of every example home fit a phone, a tablet and a wide screen, with the rooms together or apart",async()=>{
const create=document.createElement; document.createElement=()=>({remove(){},children:[],setAttribute(){}});
for(const name of readdirSync(new URL("demo_homes/",W)).filter(n=>n.endsWith(".json"))) {
  const data=await P.buildHouseEverything(await P.readPlan(JSON.parse(readFileSync(new URL("demo_homes/"+name,W)))));
  const levels=[...new Set(data.room.map(r=>r.storey||0))];
  for(const n of [2,3,4]){
    const room=[],roomGroups=[];
    for(let i=0;i<n;i++) {
      const storey=levels[i%levels.length], rename=id=>i+"-"+id;
      for(const r of data.room.filter(r=>(r.storey||0)===storey))room.push({...r,id:rename(r.id),storey:i,y:i*3});
      for(const g of data.roomGroups)roomGroups.push({...g,room:g.room.map(rename)});
    }
    for(const [w,h] of [[390,844],[1024,768],[1920,1080]])for(const Layout of [Apart,AllRooms])check({room,roomGroups},n,w,h,Layout);
  }
}
document.createElement=create; assert.equal(layouts,90); assert.ok(groups>700&&boxes>=groups);
});
test("floors and rooms apart together, on and off in every order: the home and the view are as before",async()=>{
// The headless card and buttons of two-floors-apart.test.mjs, without its tests.
const file=new URL("tests/two-floors-apart.test.mjs",root);
const fixture=readFileSync(file,"utf8").split("test('the home is the same")[0]
  .replace("'./lamp-home.mjs'",JSON.stringify(new URL("tests/lamp-home.mjs",root).href))
  .replace("'../custom_components/windowlit/www/windowlit/'",JSON.stringify(W.href))
  .replaceAll("import.meta.url",JSON.stringify(file.href))+"\nexport {home,at,state};";
const {home,at,state}=await import("data:text/javascript;base64,"+Buffer.from(fixture).toString("base64"));
for(const first of ["toggleApart","toggleRooms"])for(const last of ["toggleApart","toggleRooms"]) {
  const H=await home(), {s,k,cam}=H;
  const before=state(H), view=[cam.position.toArray(),k._controls.target.toArray()];
  const other=m=>m==="toggleApart"?"toggleRooms":"toggleApart";
  await s[first]();await s[other(first)]();
  assert.ok(s.apart?.combined);
  for(const key of ["apart","rooms"])assert.ok(s.el.innerHTML.includes('data-v="'+key+'" aria-pressed="true"'));
  cam.updateMatrixWorld();
  for(const id of ["bedroom","living_room_kitchen"]){
    const L=k._newerL["light."+id], p=L.c0.clone().add(L.meshes[0].position);
    assert.equal(k._pickUpEntity(at(k,p)),"light."+id);
  }
  await s[other(last)]();await s[last]();
  assert.equal(s.apart,null);
  assert.deepEqual([cam.position.toArray(),k._controls.target.toArray()],view);
  assert.ok(state(H)===before);
  s.stop();
}
});
