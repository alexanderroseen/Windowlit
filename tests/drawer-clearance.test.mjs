import test from "node:test";
import assert from "node:assert/strict";
globalThis.self ??= globalThis;
const { drawingItems, showAdvice, furnishing, byDoor, advice } = await import("../custom_components/windowlit/www/windowlit/fn/drawer-clearance.js");
const { planMode } = await import("../custom_components/windowlit/www/windowlit/fn/planbuild.js");
const plan = {room:[],wallList:[{id:"w",a:[0,0],b:[3,0]}],openings:[{id:"a",wall:"w",pos:1,width:1,type:"door"}]};
const item = {id:"f",name:"Bench",x:1,z:.5,m:[30,30,50],type:"hallBench",storey:0};
function host() {
  return { children:[], ownerDocument:{createElement:()=>({style:{},append(){},setAttribute(k,v){this[k]=v;},focus(){}})},
    append(b){this.children.push(b);}, replaceChildren(){this.children=[];},querySelectorAll(){return this.children;} };
}
test("a draft replaces its previous position and a drag does no work", () => {
  const {dx,dz} = planMode(plan);
  const draft = {...item,x:item.x+dx,z:item.z+dz};
  assert.deepEqual(drawingItems(plan,{f:item},null,draft),[item]);
  furnishing({k:{_plan:plan},furnish:{drag:{}},turnedOn:true},{});
});
test("a door that hits several things is one advice, and names each thing once", () => {
  const door = {id:"a"}, hit = name => ({kind:"swing",storey:0,door,item:{name,m:[1,1,1]}});
  const l = byDoor([hit("Table"),hit("Chair"),hit("Chair"),{kind:"passage",storey:0}]);
  assert.equal(l.length,2); assert.match(advice(l[0]),/Table, Chair\.$/);
});
test("only that issue is hidden, until either object moves", () => {
  const d = {storey:0}, h = host(), click = b => b.onclick({stopPropagation(){}});
  const update = () => showAdvice(d,h,plan,[item],{},()=>{});
  update();
  assert.match(h.children[1].textContent,/Bench/);
  click(h.children[1]); assert.equal(h.children[1]["aria-expanded"],"true");
  assert.match(h.children[2].innerHTML,/stroke-dasharray/);
  click(h.children.at(-1)); assert.equal(h.hidden,true);
  item.x += .01; update(); assert.equal(h.hidden,false);
  click(h.children[1]); click(h.children.at(-1)); plan.openings[0].pos += .1;
  update(); assert.equal(h.hidden,false);
  item.z = 3; update(); assert.equal(h.hidden,true);
});
