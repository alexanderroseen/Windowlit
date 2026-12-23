import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../custom_components/windowlit/www/windowlit/three.module.min.js';

globalThis.self = globalThis;
const { Scen } = await import('../custom_components/windowlit/www/windowlit/fn/scene.js');

test('soft boundary fades outside the plot for either winding', () => {
  const view = new Scen({});
  const ring = [[0,0],[4,0],[4,3],[0,3]];
  for (const outline of [ring,[...ring].reverse()]) {
    const mesh = view.softEdge(outline,0);
    const {position, color} = mesh.geometry.attributes;
    assert.equal(position.count,8);
    for(let i=1;i<position.count;i+=2) {
      assert.ok(position.getX(i)<0 || position.getX(i)>4);
      assert.ok(position.getZ(i)<0 || position.getZ(i)>3);
      assert.equal(color.getW(i),0);
    }
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
});

test('terrain fog follows the horizon, never replaces weather fog and is released on teardown', () => {
  const scene = new THREE.Scene();
  const view = new Scen({_scen:scene});
  view.far = view.farGround(0);
  view.parts.push(view.far);
  const horizon = new THREE.Color(0x456789);
  view.fog(horizon);
  assert.ok(scene.fog.color.equals(horizon));
  assert.ok(scene.fog.far < view.far.geometry.parameters.radius);
  view.tidy();
  assert.equal(scene.fog,null);
  const weather = scene.fog = new THREE.Fog(0xffffff,1,25);
  view.far = view.farGround(0);
  view.parts.push(view.far);
  view.fog(horizon);
  assert.equal(scene.fog.color.getHex(),0xffffff);
  view.tidy();
  assert.equal(scene.fog,weather);
});

test('the edge of the plot has the colour of the snow beside it, also when the snow is dimmed at night', () => {
  const ground = new THREE.MeshLambertMaterial({ color: 0xe6eefa }); ground.userData.nameLabel = 'mark';
  const view = new Scen({ _snow_on: true, _snow: [{ m: ground }] });
  view.soft = view.softEdge([[0,0],[4,0],[4,3],[0,3]], 0);
  ground.color.set(0x9aa1b3);
  view.groundSync();
  assert.equal(view.soft.material.color.getHex(), 0x9aa1b3);
});
