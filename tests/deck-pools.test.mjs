import test from "node:test";
import assert from "node:assert/strict";
globalThis.self ??= globalThis;
const base = process.env.CARD_FN || "../custom_components/windowlit/www/windowlit/fn/";
const load = (name) => import(base + name + ".js");
import { readFileSync, readdirSync } from "node:fs";
const { buildHouseEverything, readPlan, planMode, normPlan } = await load("planbuild");
const { shapeOf, inSurface } = await load("yard-surfaces");
const { insetPools } = await load("deck-pools");
const { templates, buildObject, TYPES } = await load("kit");
const box = (x,z,w,h) => [[x,z],[x+w,z],[x+w,z+h],[x,z+h]];
const outline = box(0,0,6,6);
const plan = (p, deck = true) => normPlan({
  v: 1, use: true, room: [{id:"r", nameLabel:"Room", p:outline}],
  wallList: outline.map((a,j) => ({id:"w"+j, a, b:outline[(j+1)%4], t:0.2})),
  plot: { p: box(-5,-5,20,22) },
  deck: deck ? [{id:"d",p:box(0,7,8,6), h:0.6, railing:"alla"}] : [],
  mark: p ? [{sort:"pool", id:"p", p}] : []
});
const get = (d,n) => d.object.find(o => o.n === n);
const near = (a,b,tol = 1e-6) => assert.ok(Math.abs(a-b)<tol, a+" vs "+b);
const top = q => Math.max(...q.p.filter((_,j) => j%3 === 1));
const circle = Array.from({length:32},(_,i) => [4+2*Math.cos(i*Math.PI/16),10+2*Math.sin(i*Math.PI/16)]);
for (const [name,p,area] of [
  ["rectangle", box(2,8,4,3),12], ["rotated", [[4,8],[6,10],[4,12],[2,10]],8],
  ["round", circle,64*Math.sin(Math.PI/16)], ["over edge",box(6,9,4,2),4],
  ["concave",[[1,8],[5,8],[5,9],[2,9],[2,11],[1,11]],6]
]) test("drawn pool: "+name, async () => {
  const d = await buildHouseEverything(plan(p));
  const deck = shapeOf(get(d,"dack_d")), water = shapeOf(get(d,"mark_pool_p"));
  near(deck.area,48-area,name==="round" ? 0.05 : 1e-6);
  near(deck.top-water.top,0.04);
  const rim = get(d,"mark_kant_p").d;
  assert.equal(rim.length,p.length);
  rim.forEach((q,i) => {
    near(top(q)/100,deck.top+0.02);
    const next = rim[(i+1)%rim.length];
    assert.deepEqual(q.p.slice(6,9),next.p.slice(3,6));
    assert.deepEqual(q.p.slice(9,12),next.p.slice(0,3));
  });
  if (name!=="concave") assert.equal(inSurface(deck,water.x,water.z),false);
});

test("grass pool remains unchanged",async () => {
  const p = box(-4,8,3,2);
  const a = await buildHouseEverything(plan(p)), b = await buildHouseEverything(plan(p,false));
  for (const n of ["mark_pool_p","mark_kant_p"]) assert.deepEqual(get(a,n),get(b,n));
});

test("placed pool cuts its rotated footprint, keeps its rim and leaves a hot tub alone", async () => {
  const input = plan(), d = await buildHouseEverything(input);
  const [x,z] = planMode(input).m([4,10]), y = shapeOf(get(d,"dack_d")).top;
  const items = {fm_pool:{type:"pool",x,y,z,aimDir:35,m:[400,200,120]},fm_tubb:{type:"hotTub",x,y,z,aimDir:0,m:[200,200,90]}};
  await templates(items);
  for (const [id,f] of Object.entries(items)) {
    f.f = TYPES[f.type].f;
    d.object.push(buildObject(id,f).o);
  }
  const tub = structuredClone(get(d,"fm_tubb")), deck = get(d,"dack_d");
  insetPools(d.object,new Map(),items,d.mark.level*100);
  near(shapeOf(get(d,"dack_d")).area,40,0.006);
  const [rim,water] = get(d,"fm_pool").d;
  near(top(rim),y*100+2);
  near(top(water),y*100-4);
  assert.deepEqual(get(d,"fm_tubb"),tub);
  const moved = d.object.filter(o => o.n!=="fm_pool");
  insetPools(moved,new Map(),items,d.mark.level*100);
  assert.equal(moved.find(o => o.n==="dack_d"),deck);
});

test("example homes keep every unrelated object in place", async () => {
  const dir = new URL(base+"../demo_homes/",import.meta.url);
  for (const name of readdirSync(dir).filter(n => n.endsWith(".json"))) {
    const d = await buildHouseEverything(await readPlan(JSON.parse(readFileSync(new URL(name,dir)))));
    const before = structuredClone(d.object);
    insetPools(d.object,new Map(),d.planItems || {},d.mark.level*100);
    assert.deepEqual(d.object,before,name);
  }
});
