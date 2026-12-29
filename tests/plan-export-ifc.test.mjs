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
