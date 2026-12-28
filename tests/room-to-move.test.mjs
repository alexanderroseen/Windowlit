import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
globalThis.self ??= globalThis;
const W = new URL("../custom_components/windowlit/www/windowlit/", import.meta.url);
const { roomToMove } = await import(new URL("fn/room-to-move.js", W));
const { drawingItems } = await import(new URL("fn/drawer-clearance.js", W));
const { planForm } = await import(new URL("fn/planbuild-format.js", W));
const box = (x,z,w,d,type = "cabinet") => ({ type, x,z, m:[w,d,100] });
function hall(furniture) {
  return { room:[{id:"hall", p:[[0,0],[6,0],[6,3],[0,3]]}],
    wallList:[{id:"w",a:[0,0],b:[0,3]}, {id:"e",a:[6,0],b:[6,3]}],
    openings:["w","e"].map(wall => ({id:wall,wall,type:"door",width:1,pos:1.5,out:-1})), furniture };
}
test("a tiny obstacle halfway through the arc, handle reversal, exclusions and floors", () => {
  const item = box(.65,1.65,4,4), plan = hall([item]);
  assert.equal(roomToMove(plan)[0].item, item);
  plan.openings[0].handle = "start";
  item.z = 1.1;
  assert.deepEqual(roomToMove(plan), []);
  item.z = 1.9;
  for (const change of [{type:"rug"},{mount:"roof"},{mount:"wall",y:2.2},{storey:1}]) {
    assert.deepEqual(roomToMove(hall([{ ...item,...change }])), []);
  }
  for (const change of [{type:"slidingDoor"},{passage:"wall"},{out:1},{type:"garageDoor"}]) {
    const p = hall([item]); Object.assign(p.openings[0],change);
    assert.deepEqual(roomToMove(p), []);
  }
});
test("rotation uses the polygon, not its bounding box", () => {
  const q = { ...box(.85,1.85,100,10), aimDir:45 };
  assert.deepEqual(roomToMove(hall([q])), []);
  q.aimDir = -45;
  assert.equal(roomToMove(hall([q]))[0].kind,"swing");
});
test("the widest route, including a detour, has to serve a door or the foot of the stairs", () => {
  const p = hall([box(3,1.19,40,238)]);
  const [g] = roomToMove(p);
  assert.equal(g.kind,"passage"); assert.equal(Math.round(g.width*100),62);
  assert.ok(g.between.includes(p.furniture[0]));
  p.furniture[0] = box(3,1.1,40,220);
  assert.deepEqual(roomToMove(p), []);
  p.furniture[0] = box(3,.8,40,160);
  assert.deepEqual(roomToMove(p), []);
  p.furniture[0] = box(3,1.19,40,238); p.openings.pop();
  assert.deepEqual(roomToMove(p), []);
  p.furniture.push(box(5,1,80,150,"stairs"));
  assert.equal(roomToMove(p)[0].kind,"passage");
});
test("a rotated pair, wall faces, dining chairs and independent storeys", () => {
  const p = hall([{ ...box(3,.6,120,40), aimDir:90 },box(3,2.4,40,120)]);
  assert.equal(Math.round(roomToMove(p)[0].width*100),60);
  p.furniture[1].storey = 1;
  assert.deepEqual(roomToMove(p), []);
  p.furniture = [box(3,1,60,200,"diningTable"),box(3,2.3,40,50,"chair")];
  assert.deepEqual(roomToMove(p), []);
  p.furniture = [box(3,1.075,40,215)];
  p.wallList.push({id:"s",a:[0,3],b:[6,3],t:.2});
  assert.equal(Math.round(roomToMove(p)[0].width*100),75);
  p.room.push({...p.room[0],storey:1});
  assert.deepEqual(roomToMove(hall([])), []);
});
test("all shipped drawings, including the v2 studio, stay unchanged", () => {
  const read = path => JSON.parse(fs.readFileSync(new URL(path,W),"utf8"));
  const types = read("fn/catalog.json").types;
  for (const name of fs.readdirSync(new URL("demo_homes/",W)).filter(n=>n.endsWith(".json"))) {
    const raw = read("demo_homes/"+name);
    const plan = planForm(raw);
    plan.furniture = raw.furniture || drawingItems(plan,raw.items);
    const before = JSON.stringify(plan), hits = roomToMove(plan,types);
    assert.equal(JSON.stringify(plan),before);
    assert.deepEqual(hits.map(h => h.item?.type || Math.round(h.width*100)).sort(),
      name === "show-home.json" ? [67,"curvedBackChair","curvedBackChair","diningTable"] : [], name);
  }
});
