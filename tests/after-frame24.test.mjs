import test from 'node:test';
import assert from 'node:assert/strict';
import {afterFrame} from '../custom_components/windowlit/www/windowlit/fn/after-frame.js';
function clock(){
  const q = new Set(), add = f => {q.add(f);return f;}, remove = f => q.delete(f);
  return {requestAnimationFrame:add,cancelAnimationFrame:remove,requestIdleCallback:add,cancelIdleCallback:remove,
    tick(){const [f]=q;q.delete(f);return f?.();}, size:()=>q.size};
}
test('first paint before ordered work, closing one card leaves the other running',async()=>{
  for(let turn=0;turn<5;turn++){
    const page=clock(), order=[];
    const mount=id=>afterFrame([()=>order.push(id+1),()=>order.push(id+2)],()=>true,page);
    const stop=mount('a'); mount('b');
    await page.tick();await page.tick();assert.deepEqual(order,[]);
    stop();await page.tick();await page.tick();assert.deepEqual(order,['b1','b2']);
    assert.equal(page.size(),0);
  }
});
test('a tap before, during or after idle fetch shares one load and gets immediate feedback',async()=>{
  for(const phase of [0,1,2]){
    const page=clock(), gate=Promise.withResolvers();
    let pending,loads=0,feedback=0;
    const load=()=>pending??=(loads++,gate.promise);
    const tap=()=>{feedback++;return load();};
    const stop=afterFrame([load,()=>assert.fail('stale')],()=>true,page);
    await page.tick();
    const early=phase===0&&tap(), work=page.tick(), during=phase===1&&tap();
    if(phase!==2)assert.equal(feedback,1);
    stop();gate.resolve('ready');await work;
    assert.equal(await (early||during||tap()),'ready');
    assert.equal(loads,1);assert.equal(page.size(),0);
  }
});
test('failure leaves next idle job available, invalidated home cancels work',async()=>{
  const page=clock(), seen=[]; let current=true;
  afterFrame([()=>{throw Error('offline')},()=>seen.push(2),()=>seen.push(3)],()=>current,page);
  await page.tick();await page.tick();await page.tick();current=false;await page.tick();
  assert.deepEqual(seen,[2]);
});
