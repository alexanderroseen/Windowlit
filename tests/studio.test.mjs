import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../custom_components/windowlit/www/windowlit/three.module.min.js';

globalThis.self = globalThis;
const W = '../custom_components/windowlit/www/windowlit/fn/';
const { inStudio, studioColours, under } = await import(W + 'studio.js'), { Scen } = await import(W + 'scene.js');
const flat = (more) => ({ _data: { type: 'apartment', room: [] }, getAttribute: () => '', ...more });

test('only a flat seen from outside stands in the studio', () => {
  assert.equal(inStudio(flat()), true); assert.equal(inStudio({ _data: { type: '' } }), false); assert.equal(inStudio({}), false);
  for (const more of [{ _gaOn: true }, { _rest: { idling: true } }, { _lookOn: 'focus' }, { _lookPause: '' }, { _pictureMoon: {} }]) assert.equal(inStudio(flat(more)), false, Object.keys(more)[0]);
});

test('the studio is light by day and dark at night, and gives the sky back on a walk', async () => {
  let asked = 0; const k = flat({ _scen: new THREE.Scene(), _apply: () => { asked++; } }), S = new Scen(k), up = new THREE.Color(), down = new THREE.Color(), light = (c) => c.getHSL({}).l;
  S.skyDome(up, down, 1, 0); const day = light(down); assert.ok(day > 0.6 && light(up) > 0.4);
  S.skyDome(up, down, 0, 0); assert.ok(light(down) < 0.1 && light(up) < light(down)); S.block(); await 0; assert.equal(asked, 0);
  k._gaOn = true; S.block(); await 0; assert.equal(asked, 1); const sky = new THREE.Color(0x9ccaf0), was = sky.getHex(); S.skyDome(sky, down, 1, 0); assert.equal(sky.getHex(), was); S.block(); await 0; assert.equal(asked, 1);
  studioColours(up, down, 0.5, 1); assert.ok(down.r > down.b, 'dusk is warm');
});

test('the shadow lies under the lowest floor', () => { assert.ok(under({}) < 0); assert.ok(under({ room: [{ y: 0 }, { y: -2.7 }] }) < -2.7); });
