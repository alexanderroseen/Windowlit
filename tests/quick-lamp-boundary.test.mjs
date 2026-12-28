import test from "node:test";
import assert from "node:assert/strict";
globalThis.self ??= globalThis;
const base = process.env.CARD_FN || "../custom_components/windowlit/www/windowlit/fn/";
const load = (name) => import(base + name + ".js");
const { maskCss } = await load("quick-lamp-sheet");
const { dayLayers } = await load("quick-daylight");
const h = {states:{"light.a":{state:"on",attributes:{}}, "light.b":{state:"off",attributes:{}}}};
const square = "0,0 1,0 1,1 0,1", corner = "0,0 1,0 1,0.4 0.5,0.4 0.5,1 0,1";
const room = (area, a, b) => ({
  id:"one", lights:["light.a","light.b"], area, poly:square, box:[0,0,1,1], mask:"one.png", turnedOn:true,
  lamps:[{entity:"light.a",xy:a},{entity:"light.b",xy:b}]
});

// Evaluate the CSS sent to the card, without a DOM, a canvas or an image.
function sample(css, x, y) {
  const polygon = css.match(/clip-path:polygon\(([^)]+)\)/)[1].split(",").map(s => s.split(" ").map(t => parseFloat(t)/100));
  let inside = false;
  polygon.forEach(([a,b],i) => {
    const [c,d] = polygon[(i+1)%polygon.length];
    if ((b>y)!==(d>y) && x < a+(c-a)*(y-b)/(d-b)) inside = !inside;
  });
  const [rx,ry,cx,cy] = css.match(/ellipse ([\d.]+)% ([\d.]+)% at ([\d.]+)% ([\d.]+)%/).slice(1).map(Number);
  const distance = Math.hypot((100*x-cx)/rx,(100*y-cy)/ry);
  return inside ? Math.round(255*Math.max(0,Math.min(1,(1-distance)/0.75))) : 0;
}

test("a wall and an L-shaped recess stop a partial pool in both layers", () => {
  for (const shape of ["0,0 0.5,0 0.5,1 0,1",corner]) {
    const r = room(shape,[0.48,0.55],[0.12,0.55]);
    const night = maskCss(h,r,1,"one.png");
    const day = dayLayers(h,[r],1,(_,s)=>s,()=>r.mask).find(([key])=>key==="day one")[1];
    for (const css of [night,day]) {
      assert.equal(sample(css,0.49,0.55),255);
      assert.equal(sample(css,0.51,0.55),0);
      assert.equal(css.match(/clip-path/g).length,1);
    }
  }
});

test("an open floor has no invented partition, but light stops at its far wall", () => {
  const css = maskCss(h,room(square,[0.48,0.55],[0.12,0.55]),1,"one.png");
  assert.equal(sample(css,0.51,0.55),255);
  const end = maskCss(h,room(square,[0.98,0.55],[0.58,0.55]),1,"one.png");
  assert.equal(sample(end,1.01,0.55),0);
});

test("the nearest unlit lamp receives about a tenth, even in a large room", () => {
  const css = maskCss(h,room(square,[0.2,0.5],[0.353,0.5]),1,"one.png");
  assert.equal(sample(css,0.2,0.5),255);
  assert.ok(Math.abs(sample(css,0.353,0.5)-25)<=1);
  assert.equal(sample(css,0.38,0.5),0);
});

test("a strip and a point share a single polygon, without an extra mask layer", () => {
  const r = room(corner,[0.45,0.5],[0.2,0.9]);
  r.lamps[0].line = [[[0.45,0.3],[0.45,0.7]]];
  const css = maskCss(h,r,1,"one.png");
  assert.match(css,/svg\+xml/);
  assert.ok(css.endsWith("clip-path:polygon(0% 0%,100% 0%,100% 40%,50% 40%,50% 100%,0% 100%)"));
  assert.equal(css.match(/clip-path/g).length,1);
});
