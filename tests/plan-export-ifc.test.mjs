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
import { writeFileSync } from "node:fs";
const { writeIfc } = await import(F+"plan-export-ifc.js");
const { readHome } = await import(F+"plan-import.js");
const { read } = await import(F+"plan-import-ifc.js");
homes.push(["empty",{}],["diagonal",{north:37,storeys:2,room:[{nameLabel:"Ås' äö",p:[[0,0],[4,3],[0,3]],floor:-.3}],
  wallList:[{id:"w",a:[0,0],b:[4,3],t:.22}],openings:[{wall:"w",type:"windowPane",pos:1.75,ent:"light.private"}],
  address:"Private street",furniture:[{type:"chair",name:"Private device",x:1,z:2,m:[50,60,90]}]}]);
for (const [name,source] of homes) test("IFC4 round trip "+name,async()=>{
  const p=planForm(source), data=writeIfc(source);
  assert.equal(writeIfc(source),data);
  assert.doesNotMatch(data,/private|binary_sensor\.|light\.|undefined|NaN/i);
  const ids = [...data.matchAll(/\('([0-3][a-zA-Z0-9_$]{21})',\$/g)].map(m=>m[1]);
  assert.ok(ids.length && ids.length===new Set(ids).size);
  const {drawing:d}=await read(new File([data],"home.ifc"));
  if(p.room.length || p.wallList.length) {
    const {plan:checked}=await readHome(new File([data],"home.ifc"));
    for(const k of ["wallList","room","openings"]) assert.equal(checked[k].length,p[k].length);
  }
  assert.equal(d.north,p.north);
  assert.equal(d.bodies.length,p.bodyList.length);
  const close=(a,b)=>assert.ok(Math.abs(a-b)<.01, [a,b].join(" vs "));
  p.bodyList.forEach((k,i)=>{
    const b=d.bodies[i];close(b.base,k.floor);assert.equal(b.floors,k.storeys);
    if(k.roof.form==="gableRoof") close(b.roof.pitch,k.roof.slope);
  });
  for (const [values,back,keys] of [[p.room,d.rooms,["p"]],[p.wallList,d.walls,["a","b","t"]]]) {
    assert.equal(values.length,back.length);
    for(const v of values) {
      const match=back.find(x=>x.body===(v.body||"k1") && x.floor===v.storey &&
        keys.every(k=>[v[k]].flat(2).every((n,i)=>Math.abs(n-[x[k]].flat(2)[i])<.01)));
      assert.ok(match,JSON.stringify(v));
      if(v.p){assert.equal(match.name,v.nameLabel);close(match.base,v.floor||0);}
      else for(const o of p.openings.filter(o=>o.wall===v.id)) assert.ok(d.openings.some(q=>q.wall===match.id &&
        ["width","height","pos","sill"].every(k=>Math.abs((q[k]||0)-o[k])<.01)),JSON.stringify(o));
    }
  }
  assert.equal(d.openings.length,p.openings.length);
  if (source.furniture?.length || Object.keys(p.items||{}).length) assert.match(data,/IFCFURNITURE/);
  if(process.env.IFC_SAMPLES) writeFileSync(process.env.IFC_SAMPLES+"/"+name+".ifc",data);
});

const { writeDxf, roomTable, csv } = await import(F + "plan-trades.js");
const round = { use:true, room:[{id:"a", nameLabel:"Office", p:[[0,0],[4,3],[0,3]]}],
  wallList:[{id:"curved",a:[0,0],b:[4,3],arc:60,t:.22},{id:"back",a:[4,3],b:[0,3],arc:-45,t:.22}],
  openings:[{wall:"curved", type:"windowPane",width:1,pos:2,ent:"sensor.secret"}],address:"Private street" };
for (const [name,source] of [...homes,["curves",round]]) test("DXF round trip "+name,async()=>{
  const plan=planForm(source);
  for(const s of new Set(plan.wallList.map((w)=>w.storey||0))) {
    const file=writeDxf(source,s);
    assert.doesNotMatch(file,/sensor\.secret|Private street|light\.private|Private device/);
    const pairs=file.trim().split(/\r?\n/), entities=[];
    for(let i=0;i<pairs.length;i+=2) {
      if(pairs[i]==="0") entities.push({kind:pairs[i+1]});
      else entities[entities.length-1][pairs[i]]=pairs[i+1];
    }
    const walls=entities.filter((e)=>e[8]==="Walls"), expected=plan.wallList.filter((w)=>(w.storey||0)===s);
    assert.equal(walls.length,expected.length);
    for(const [i,w] of expected.entries()) {
      const e=walls[i], end=(a)=>[+e[10]+e[40]*Math.cos(a*Math.PI/180),-e[20]-e[40]*Math.sin(a*Math.PI/180)];
      const points=e.kind==="ARC"?[end(e[50]),end(e[51])]:[[+e[10],-e[20]],[+e[11],-e[21]]];
      if(w.arc>0) points.reverse();
      for(const [j,p] of [w.a,w.b].entries()) assert.ok(Math.hypot(points[j][0]-p[0],points[j][1]-p[1])<=.001);
    }
    assert.equal(entities.filter(e=>e[8]==="Openings").length,plan.openings.filter(o=>expected.some(w=>w.id===o.wall)).length);
  }
});
test("a DXF is plain text that an old program reads", () => {
  const file = writeDxf({ ...round, room: [{ id: "a", nameLabel: "Kök\\P", p: round.room[0].p }] }, 0); assert.match(file, /AC1009/); assert.match(file, /K\\U\+00F6k P/); assert.doesNotMatch(file, /[^\x00-\x7f]/);
});
test("Room totals use the same drawing in metres and feet",async()=>{
  const home=homes.find(([name])=>name==="flat-two-levels")[1];
  const m=await roomTable(home,{}), ft=await roomTable(home,{config:{unit_system:{length:"mi"}}});
  assert.equal(m.filter(r=>r[1]==="Total").length,2);
  assert.match(ft[0][2],/ft²/); assert.ok(Math.abs(+ft[1][2]*.09290304-m[1][2])<.01);
  assert.equal(csv([['=X','a"b']]),'"\'=X","a""b"\r\n');
});
