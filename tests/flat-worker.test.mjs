import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveObjectURL} from 'node:buffer';
import {readFileSync} from 'node:fs';
import {packParts,prepare,unpackParts} from '../custom_components/windowlit/www/windowlit/fn/flat-worker.js';
const source=readFileSync(new URL('../custom_components/windowlit/www/windowlit/windowlit-card.js',import.meta.url),'utf8');
const flat=Function(source.slice(source.indexOf('function flat(d) {'),source.indexOf('function geometry(itemList) {'))+';return flat;')();
const part=()=>({p:[0,0,0,50,1,100,100,0,0],i:[0,1,2]});
const data=()=>({object:[{n:'test',d:[{...part(),i:Array.from({length:150000},(_,i)=>i%3)},part()]}]});
test('two transferred buffers and no cross-part triangle, even after input transfer',()=>{
  const parts=[part(),part()];
  parts[1].p[1]=100;
  const input=packParts(parts);
  assert.deepEqual([...input.i],[0,1,2,3,4,5]);
  const sent=structuredClone(input,{transfer:[input.i.buffer,input.p.buffer]});
  assert.equal(input.p.byteLength+input.i.byteLength,0);
  const match=unpackParts(parts,flat(sent),18,flat);
  assert.deepEqual(parts.map(match),parts.map(flat));
  assert.equal(unpackParts(parts,{},18,flat),flat);
  assert.equal(packParts([{...part(),i:[1,2,4]}]),null);
});
test('off, small, blocked, failed and cancelled jobs all use the original path',async()=>{
  const big=data();
  assert.equal(await prepare(big,flat),flat);
  let jobs=0,ended=0,url;
  globalThis.Worker=class {
    constructor(u){jobs++;url=u;}
    postMessage(){ this.onerror(); }
    terminate(){ended++;}
  };
  assert.equal(await prepare({object:[{n:'tiny',d:[part()]}]},flat),flat);
  assert.equal(jobs,0);
  assert.equal(await prepare(big,flat),flat);
  assert.equal(resolveObjectURL(url),undefined);
  globalThis.Worker=class extends globalThis.Worker {postMessage(){}};
  const guard=new AbortController();
  const waiting=prepare(big,flat,guard.signal);
  guard.abort();
  assert.equal(await waiting,flat);
  assert.equal(ended,2);
  globalThis.Worker=class {constructor(){throw Error('disabled');}};
  assert.equal(await prepare(big,flat),flat);
  delete globalThis.Worker;
});
test('the actual blob produces the original bytes with one job and one reply per home',async()=>{
  let jobs=0,ended=0;
  globalThis.Worker=class {
    constructor(url){this.code=resolveObjectURL(url).text();}
    async postMessage(value,transfer){
      jobs++;
      assert.equal(transfer.length,2);
      const data=structuredClone(value,{transfer});
      const run=Function('postMessage','let onmessage; '+await this.code+';return onmessage;');
      run((out,buffers)=>this.onmessage({data:structuredClone(out,{transfer:buffers})}))({data});
    }
    terminate(){ended++;}
  };
  const a=data(),b=data();
  b.object[0].d[0].p[1]=37;
  const [left,right]=await Promise.all([prepare(a,flat),prepare(b,flat)]);
  assert.notEqual(left,flat);
  assert.notEqual(right,flat);
  for(const [d,read] of [[a,left],[b,right]])assert.deepEqual(d.object[0].d.map(read),d.object[0].d.map(flat));
  assert.equal(jobs,2);
  assert.equal(ended,2);
  delete globalThis.Worker;
});
