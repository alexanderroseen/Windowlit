import test from "node:test";
import assert from "node:assert/strict";
globalThis.self ??= globalThis;
globalThis.window ??= globalThis;
globalThis.location ??= new URL("http://localhost/");
const F = "../custom_components/windowlit/www/windowlit/fn/";
import { Worker } from "node:worker_threads";
const {terrain,MAX_POINTS}=await import(F+"terrain.js");
const {normHeights}=await import(F+"ground-levels.js");
const plot=[[0,0],[8,0],[8,8],[0,8]], options={plot,north:8};
const file=(s,n="grid.xyz")=>new File([s],n);
const asc="ncols 8\nnrows 8\nxllcorner 0\nyllcorner 0\ncellsize 1\nNODATA_value -9999\n"+
  "0 1 2 -9999 4 5 6 8\n".repeat(8);
test("steep plot, missing cells, editable points and level driveway",async()=>{
  const q=await terrain(file(asc,"grid.asc"),options);
  assert.equal(q.length,MAX_POINTS);assert.deepEqual(normHeights(q),q);
  assert.ok(q[7].h-q[0].h>6 && q[2].h<q[3].h && q[3].h<q[4].h);
  const p=[[0,0],[2,0],[2,8],[0,8]];
  const flat=await terrain(file(asc,"s.asc"),{...options,level:[p],house:[[[4,0],[6,0],[6,8],[4,8]]]});
  assert.deepEqual(flat[0],{p,h:0});assert.ok(flat.slice(1).every(r=>r.x>2&&(r.x<4||r.x>6)));
});
test("reject units, wrong origin, excess relief and malformed rasters",async()=>{
  await assert.rejects(terrain(file("# units ft\n0 0 1"),options),/units/);
  await assert.rejects(terrain(file(asc,"s.asc"),{plot,east:300}),/location/);
  await assert.rejects(terrain(file(asc.replaceAll("6 8","6 90"),"s.asc"),options),/range/);
  await assert.rejects(terrain(file("ncols 4\n1 2\n","s.asc"),options),/format/);
});
function tif(compression=1,channels=1) {
  const b=new ArrayBuffer(512),v=new DataView(b);
  const short=(i,n)=>v.setUint16(i,n,true),long=(i,n)=>v.setUint32(i,n,true);
  short(0,0x4949); short(2,42);long(4,8);
  const tags=[[256,8],[257,8],[258,16],[259,compression],[273,300],[277,channels],[278,8],[279,128],[33550,160,12,3],[33922,184,12,6]];
  short(8,tags.length);
  tags.forEach(([tag,value,type=3,count=1],i)=>{const a=10+i*12;short(a,tag);short(a+2,type);long(a+4,count);long(a+8,value);});
  [1,1,0,0,0,0,0,8,0].forEach((x,i)=>v.setFloat64(160+i*8,x,true));
  for(let i=0;i<64;i++) short(300+i*2,i%8);
  return file(b,"s.tif");
}
test("single-band GeoTIFF and unsupported variants",async()=>{
  const a=await terrain(tif(),options);assert.equal(a.length,64);assert.ok(a[0].h<a[7].h);
  await assert.rejects(terrain(tif(5),options),/tiff/);
  await assert.rejects(terrain(tif(1,3),options),/tiff/);
});
test("50 MB XYZ runs off the main thread while timers advance",async()=>{
  const url=new URL(F+"terrain.js",import.meta.url);
  const script='import {parentPort} from "node:worker_threads";import {terrain} from "'+url.href+'";'+
    'const row="1 1 5\\n2 2 6\\n5 5 7\\n";const f=new File([row.repeat(Math.ceil(50000000/row.length))],"s.xyz");'+
    'parentPort.postMessage((await terrain(f,'+JSON.stringify(options)+')).length);';
  const w=new Worker(new URL("data:text/javascript,"+encodeURIComponent(script)));
  let ticks=0;const timer=setInterval(()=>ticks++,10);
  try {
    assert.equal(await new Promise((ok,no)=>{w.once("message",ok);w.once("error",no);}),64);
    assert.ok(ticks>1);
  } finally {clearInterval(timer);await w.terminate();}
});
