import test from 'node:test';
import assert from 'node:assert/strict';
import {rainPixels, compactWeather} from '../custom_components/windowlit/www/windowlit/fn/radar-edge.js';
test('every 3 by 3 wet pattern, dry holes, unseen cells and heavy rain markings',()=>{
  const colours=[[1,2,3],[4,5,6],[7,8,9]];
  for(let mask=0;mask<512;mask++){
    const cells=Uint8Array.from({length:9},(_,i)=>mask>>i&1?3:(i%2?4:0)), pixels=new Uint8ClampedArray(6*6*4);
    rainPixels(cells,3,colours,pixels);
    for(let i=0;i<36;i++){
      const x=i%6>>1,y=Math.floor(i/12),alpha=pixels[i*4+3];
      assert.equal(alpha>0,cells[y*3+x]===3);
      if(alpha)assert.equal(pixels[i*4],x<2 && y<2?1:7);
    }
    if(mask===511)assert.equal(pixels[3],225);
    if(mask===16)assert.equal(pixels[(2*6+2)*4+3],90);
  }
  const pixels=new Uint8ClampedArray(10*10*4);
  rainPixels(Uint8Array.from({length:25},(_,i)=>i===12?0:1),5,colours,pixels);
  assert.equal(pixels[3],225);assert.equal(pixels[43],225);
  assert.equal(pixels[(4*10+3)*4+3],160);
});
test('only a dry uneventful timeline folds',()=>{
  assert.equal(compactWeather({}),true);
  for(const key of ['down','wet','coming'])assert.equal(compactWeather({[key]:true}),false);
  for(const args of [[{},true],[{},false,true],[{},false,false,true],[null]])assert.equal(compactWeather(...args),false);
});
test('near home heavy rain has a mark in every other square, never outside the rain',()=>{
  const cells=Uint8Array.from({length:25},(_,i)=>i%5===0?0:3),pixels=new Uint8ClampedArray(400);
  rainPixels(cells,5,[[1,1,1],[4,4,4],[7,7,7]],pixels,true);
  let marks=0;
  for(let i=0;i<100;i++){const x=i%10>>1,y=Math.floor(i/20),a=pixels[i*4+3];assert.equal(a>0,x>0);if(a&&pixels[i*4]===1){marks++;assert.equal((x+y)%2,0)}}
  assert.equal(marks,10);
});
