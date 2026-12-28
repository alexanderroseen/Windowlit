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
