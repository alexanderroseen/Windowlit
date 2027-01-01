import test from 'node:test';
import assert from 'node:assert/strict';
import { eventPicture, PICTURE_MS } from '../custom_components/windowlit/www/windowlit/fn/event-picture.js';
const car = { id:'truck', kind:'car', state:'home', camera:'camera.drive' };
const gate = { id:'entry', kind:'gate', state:'open', camera:'camera.garage' };
const parcel = { id:'box', kind:'parcel', state:'on', camera:'camera.mail' };
const off = [car,gate,parcel].map((e,i)=>({...e,state:['not_home','closed','off'][i]}));
const options = { enabled:true, guest:false, sitter:false, now:10 };
const step = (previous,events,more={}) => eventPicture(previous,{...options,events,...more});
const base = step(null,off), open = step(base,[car,gate,parcel]);
test('off by default and fail closed even during a picture',()=>{
  assert.equal(eventPicture(base,{now:10,events:[gate]}).picture,null);
  for(const deny of [{enabled:false},{guest:true},{sitter:true},{guest:undefined},{sitter:undefined},{hidden:true}]){
    const blank=step(open,[gate],deny);
    assert.deepEqual(blank,{active:[],picture:null,baseline:null});
    assert.equal(step(blank,[gate]).picture,null);
  }
});
test('only observed edges count, with a shorter picture than the condition',()=>{
  for(const e of [car,gate,parcel]){
    assert.equal(step(null,[e]).picture,null);
    assert.equal(step(step(base,[{...e,state:'unavailable'}]),[e]).picture,null);
    const a=step(base,[e]);
    assert.equal(a.picture.camera,e.camera);
    const last=step(a,[e],{now:9+PICTURE_MS});
    assert.equal(last.picture.until,10+PICTURE_MS);
    const end=step(last,[e],{now:10+PICTURE_MS});
    assert.equal(end.picture,null);
    assert.deepEqual(end.active,[{id:e.id,kind:e.kind}]);
    assert.equal(step(a,off).picture,null);
    assert.equal(step(a,[{...e,camera:null}]).picture,null);
  }
});
test('bell or close wins, no queued image or replay on return',()=>{
  for(const action of [{doorbell:true},{dismiss:true}]){
    const stop=step(open,[car,gate],action);
    assert.equal(stop.picture,null);
    assert.equal(step(stop,[car,gate]).picture,null);
    assert.equal(step(base,[car],action).picture,null);
    assert.equal(step(step(stop,off),[car]).picture.id,car.id);
  }
});
test('gate before arrival before parcel, stable ties and no interrupted gate',()=>{
  assert.equal(open.picture.kind,'gate');
  assert.equal(step(base,[parcel,car]).picture.kind,'car');
  assert.equal(step(step(base,[gate,off[0]]),[gate,car]).picture.kind,'gate');
  assert.equal(step(step(base,[car,off[1]]),[car,gate]).picture.kind,'gate');
  const twin={...car,id:'a'}, both=step(null,[off[0],{...off[0],id:'a'}]);
  for(const order of [[twin,car],[car,twin]]) assert.equal(step(both,order).picture.id,'a');
});
const gateAt = (state) => [{ ...gate, state }], pictures = (...states) => { let was = step(null, gateAt("closed")), n = 0, id = null; const told = []; states.forEach((s, i) => { const [state, now] = Array.isArray(s) ? s : [s, 1000 * (i + 1)]; was = step(was, gateAt(state), { now }); if (was.picture && was.picture.since !== id) { n++; id = was.picture.since; } told.push(was.picture ? was.picture.since : 0); }); return { n, told, was }; };
test('a gate has its picture when it begins to open, and no second one when it is up',()=>{
  const p = pictures('opening', 'opening', 'open'); assert.deepEqual(p.told, [1000, 1000, 1000]); assert.equal(p.n, 1); assert.equal(p.was.picture.until, 1000 + PICTURE_MS);
  assert.deepEqual(pictures('opening').was.active, [], 'it is not said to be open before it is'); assert.deepEqual(p.was.active, [{ id: gate.id, kind: 'gate' }]);
  assert.equal(pictures('opening', ['open', 20000]).was.picture, null, 'a slow gate: the picture has had its time'); assert.equal(pictures('open').n, 1, 'a gate that never says that it is opening');
});
test('a gate that turns, gets stuck or loses contact has one picture, not two',()=>{
  for (const [why, ...states] of [['turns', 'opening', 'closing', 'opening', 'open'], ['turns and shuts', 'opening', 'closing', 'closed', 'opening', 'open'], ['shuts at once', 'opening', 'closed', 'opening', 'open'], ['loses contact', 'opening', 'unavailable', 'opening', 'open'], ['comes back open', 'opening', 'unknown', 'open'], ['turns late', 'opening', ['closing', 17000], ['opening', 19000], ['open', 30000]], ['lost for long', 'opening', ['unavailable', 5000], ['open', 60000]], ['stuck', 'opening', ['opening', 60000], ['opening', 600000], ['open', 700000]]]) assert.equal(pictures(...states).n, 1, why);
  assert.deepEqual(pictures('opening', 'unavailable', 'closing').told, [1000, 1000, 1000], 'it stays while nobody knows'); assert.deepEqual(pictures('opening', 'closed', 'opening').told, [1000, 0, 1000], 'shut takes it away, and what is left of its time comes back');
  assert.equal(pictures('opening', 'open', ['closed', 40000], ['opening', 50000]).n, 2, 'the next time it opens is another one'); assert.equal(step(step(null, gateAt('unavailable')), gateAt('opening')).picture, null, 'nobody saw it closed'); assert.equal(step(null, gateAt('opening')).picture, null);
});
