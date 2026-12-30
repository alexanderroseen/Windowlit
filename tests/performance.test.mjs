import test from 'node:test';
import assert from 'node:assert/strict';
import {CardTimings} from '../custom_components/windowlit/www/windowlit/fn/performance.js';

function setup() {
  let now = 200, next = 0;
  const marks = new Map(), frames = new Map(), observers = [];
  globalThis.document = {hidden:false};
  globalThis.requestAnimationFrame = fn => { frames.set(++next, fn); return next; };
  globalThis.cancelAnimationFrame = id => frames.delete(id);
  const clock = {
    now:()=>now, getEntriesByType:()=>[{name:'https://example.org/windowlit-card.js?v=1',responseEnd:80}],
    mark:(name,{startTime})=>marks.set(name,startTime), clearMarks:name=>marks.delete(name)
  };
  class Observer {
    static supportedEntryTypes = ['longtask'];
    constructor(fn){ observers.push(this); this.fn=fn; }
    observe(options){ assert.deepEqual(options,{type:'longtask',buffered:true}); }
    disconnect(){ this.off=true; }
  }
  const card = () => Object.assign(new EventTarget(),{_t0:100,_houseMs:20,_builtMs:70,_scen:{},_calm:{next:0}});
  return {clock,Observer,card,marks,frames,observers,advance:t=>{now+=t;}};
}
test('only observed frames count, long tasks are local, old entries and 50 ms do not count',()=>{
  const {clock,Observer,card,marks,observers,advance}=setup(), k=card();
  const meter=new CardTimings(k,clock,Observer);
  assert.deepEqual(meter.values,{code:-20,data:20,built:70,longTasks:0});
  meter.drawn();
  advance(10);
  k.dispatchEvent(new Event('sg-hus-klar'));
  meter.drawn();
  observers[0].fn({getEntries:()=>[{startTime:90,duration:55},{startTime:110,duration:50},{startTime:120,duration:51}]});
  assert.deepEqual(meter.values,{code:-20,data:20,built:70,first:100,ready:110,longTasks:1});
  for(let i=0;i<100;i++)meter.drawn();
  assert.equal(marks.size,5);
  meter.stop();
  assert.equal(marks.size,0);
  assert.ok(observers[0].off);
});
test('two cards, repeated input, cancellation and a different scene',()=>{
  const {clock,Observer,card,marks,frames,advance}=setup();
  const a=card(), b=card();
  const left=new CardTimings(a,clock,Observer), right=new CardTimings(b,clock,Observer);
  for(let i=0;i<10;i++){
    a.dispatchEvent(new Event('pointerup'));
    a.dispatchEvent(new Event('pointerup'));
    assert.equal(frames.size,1);
    advance(10);
    for(const fn of frames.values())fn();
    frames.clear();
    assert.equal(marks.size,7);
    assert.ok(left.values.inputMs>=10);
  }
  a.dispatchEvent(new Event('pointerup'));
  left.stop();
  a.dispatchEvent(new Event('pointerup'));
  assert.equal(frames.size,0);
  assert.equal(marks.size,3);
  b.dispatchEvent(new Event('pointerup'));
  b._scen={};
  for(const fn of frames.values())fn();
  right.drawn();
  assert.equal(right.values.first,undefined);
  assert.equal(right.values.response,undefined);
  right.stop();
  assert.equal(marks.size,0);
});
test('late start, unsupported observation and no resource timing do not invent measurements',()=>{
  const {clock,card}=setup(), k=card();
  k._calm.done=true;
  clock.getEntriesByType=()=>[];
  const meter=new CardTimings(k,clock,null);
  meter.drawn();
  assert.deepEqual(meter.values,{data:20,built:70});
  meter.stop();
});

test('meter reads its local numbers without adding visible text or keeping marks',async()=>{
  const {default:display}=await import('../custom_components/windowlit/www/windowlit/fn/performance.js');
  const {card}=setup();
  const k=card(), meter=Object.create(display), attrs=new Map();
  document.createElement=()=>({setAttribute:(key,value)=>attrs.set(key,value),remove(){}});
  k._t0=performance.now();
  k._houseMs=k._builtMs=0;
  meter.start({card:k,rotation:{querySelector:()=>({appendChild(){}})}});
  try {
    k.dispatchEvent(new Event('sg-hus-klar'));
    meter.instant(1);
    meter.show();
    const snapshot=JSON.parse(attrs.get('data-timings'));
    assert.equal(snapshot.first,snapshot.ready);
    assert.ok(snapshot.first>=0);
    assert.ok(!meter.el.innerHTML.includes('longTasks'));
    assert.equal(performance.getEntriesByName(meter.timings.id+'ready').length,1);
  } finally { meter.stop(); }
  assert.equal(performance.getEntriesByName(meter.timings.id+'ready').length,0);
});
