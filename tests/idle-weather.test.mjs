import test from 'node:test';
import assert from 'node:assert/strict';
import { updateIdleWeather } from '../custom_components/windowlit/www/windowlit/fn/idle-snow.js';

test('idle weather replaces scene precipitation once and restores visibility', () => {
  const layers = new Set(), rain = {visible:true}, snow = {visible:true};
  const scene = {vader_regn:rain};
  globalThis.document = {createElement:()=>({setAttribute(){},remove(){layers.delete(this);}})};
  const board = {k:{_rest:{el:{prepend:node=>layers.add(node)}},_scen:{getObjectByName:name=>scene[name]}}};
  updateIdleWeather(board);
  const layer = [...layers][0];
  assert.equal((layer.innerHTML.match(/<i /g)||[]).length,90);
  assert.match(layer.innerHTML,/prefers-reduced-motion/);
  for (let i=0;i<100;i++) updateIdleWeather(board);
  assert.equal(rain.visible,false);
  assert.deepEqual([...layers],[layer]);
  delete scene.vader_regn;
  scene.vader_sno = snow;
  updateIdleWeather(board);
  assert.equal(rain.visible,true);
  assert.equal(snow.visible,false);
  assert.equal(layers.size,1);
  updateIdleWeather(board,false);
  assert.equal(snow.visible,true);
  assert.equal(layers.size,0);
});
