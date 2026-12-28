import test from "node:test";
import assert from "node:assert/strict";
globalThis.self ??= globalThis;
const { check, noteParts } = await import("../custom_components/windowlit/www/windowlit/fn/plan-check.js");
const { align, imagePoints } = await import("../custom_components/windowlit/www/windowlit/fn/plan-over-picture.js");
const rounded = p => p.map(q => q.map(v=>Math.round(v*1000)/1000));
test("a check note follows the displaced wall in the rotated, scaled original, not the reference",()=>{
  const drawing = {
    v:2, walls:[{id:"north",a:[0,0],b:[4,0]},{id:"shifted",a:[3,0],b:[3,2]}],
    rooms:[{id:"room",name:"Study",p:[[0,0],[4,0],[4,2],[0,2]]}],
    openings:[{id:"entry",type:"door",wall:"shifted",width:.8,pos:1.9}]
  };
  const result = check(JSON.stringify(drawing),{areas:{},states:{}});
  const note = result.wrong.find(([k])=>k.includes("past the end"));
  assert.ok(note);
  const [wall] = noteParts(result.plan,note);
  assert.equal(wall.id,"shifted");
  const u = align(800,600,[[0,0],[4,0]],[[500,100],[500,500]]);
  assert.equal(u.mpp,.01); assert.equal(u.rotation,-90);
  assert.deepEqual(rounded(imagePoints(u,wall)),[[500,400],[300,400]]);
  assert.deepEqual(rounded(imagePoints(u,{...wall,a:[4,0],b:[4,2]})),[[500,500],[300,500]]);
  const [room] = noteParts(result.plan,["Room {a}: its sides cross each other.",{a:"Study"}]);
  assert.deepEqual(rounded(imagePoints(u,room)),[[500,100],[500,500],[300,500],[300,100]]);
  assert.deepEqual(noteParts(result.plan,["{a}",{a:["door {a}",{a:"entry"}]}]),[wall]);
});
test("no guessed position or scale, and oblique references round-trip",()=>{
  const segment=[[1,2],[4,6]];
  for(const points of [[[0,0],[0,0]],[[2,2],[501,10]],[[NaN,2],[0,1]]]) assert.equal(align(500,500,segment,points),null);
  const points=[[73,47],[223,244]];
  const u=align(500,300,segment,points);
  assert.deepEqual(rounded(imagePoints(u,{a:segment[0],b:segment[1]})),points);
});
