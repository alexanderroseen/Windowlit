import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
globalThis.self=globalThis;globalThis.window=globalThis;globalThis.location=new URL("http://localhost/");
const {indexDrawing,locate}=await import("../custom_components/windowlit/www/windowlit/fn/drawing-find.js");
const plan=JSON.parse(readFileSync(new URL("../custom_components/windowlit/www/windowlit/demo_homes/show-home.json",import.meta.url)));
const things=plan.furniture.map((f,i)=>({...f,id:String(i),storey:f.y>2.5?1:0}));
test("fifty searches in the show home",()=>{
  const search=indexDrawing(plan,things,{},s=>s);
  const queries="kitchen hall laundry garage office bedroom landing bathroom fridge counter cooker island stool pendant dining chair sofa rug coffee lamp stairs bench hooks mat washing dryer toilet desk bookcase bed table mirror window door stol chairs stols stuhl stoel chairr fridg kitchenwindow lampS pendan storag reading corner officechair bookcas kettle".split(" ");
  assert.equal(queries.length,50);
  assert.deepEqual(queries.filter(q=>!search(q).length),[]);
  assert.equal(search("").length,0);
  assert.ok(search("stol").some(r=>r.ordinal?.[1]===4));
  const p={...plan,room:plan.room.map(r=>r.nameLabel==="Kitchen"?{...r,nameLabel:"Kök"}:r)};
  assert.ok(indexDrawing(p,things,{},s=>s)("köksfönster").some(r=>r.type==="opening"&&r.room==="Kök"));
});
test("find in two thousand, keep the drawing and refuse unfinished geometry",()=>{
  const search=indexDrawing(plan,Array.from({length:2000},(_,i)=>({...things[12],id:String(i)})),{},s=>s);
  const start=performance.now(), rows=search("stol"), took=performance.now()-start;
  console.log("2000",took);assert.ok(took<30);assert.ok(rows.length>=2000);
  const rt={view:{},plan,finishKind:()=>"Finish the wall",notify(){},swapStorey(i){this.storey=i;},updTools(){},drawSide(){},draw(){}};
  const before=JSON.stringify(plan);locate(rt,rows[0]);assert.equal(rt.selected,undefined);
  rt.finishKind=()=>""; locate(rt,{...rows[0],storey:1}); assert.equal(rt.storey,1); assert.equal(rt.view.cx,rows[0].x);
  assert.equal(JSON.stringify(plan),before);
});
