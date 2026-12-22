import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../custom_components/windowlit/www/windowlit/three.module.min.js';

globalThis.self = globalThis;
const { StoreyClip } = await import('../custom_components/windowlit/www/windowlit/fn/floors.js');
const { snitt, snittAv } = await import('../custom_components/windowlit/www/windowlit/fn/section-cut.js');
const { buildNetwork } = await import('../custom_components/windowlit/www/windowlit/fn/walk.js');

test('upper storeys are clipped only above the footprint and the cut is reversible', () => {
  const scene = new THREE.Scene();
  const k = {_scen:scene, _room:[{box:[0,0,4,4]}], _renderer:{}, _displayMode:1};
  const clip = new StoreyClip(k);
  clip.update({h:3},0);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1,2,1),new THREE.MeshBasicMaterial());
  mesh.position.set(1,1,1);
  scene.add(mesh);
  const m = mesh.material, planes = m.clippingPlanes;
  const clipped = (x,y,z) => planes.every(p => p.distanceToPoint(new THREE.Vector3(x,y,z)) < 0);
  assert.equal(clipped(1,4,1),true);
  assert.equal(clipped(1,2,1),false);
  assert.equal(clipped(8,4,1),false);
  snitt(k);
  assert.equal(m.clipIntersection,false);
  snittAv(k);
  assert.equal(m.clippingPlanes,planes);
  assert.equal(m.clipIntersection,true);
  clip.clear();
  assert.equal(m.clippingPlanes,null);
  assert.equal(m.clipIntersection,false);
  assert.equal(clip.materials.size,0);
  clip.update({h:3},1);
  m.dispose();
  assert.equal(clip.materials.size,0);
  clip.clear();
});

test('each walking network has its own ground level', () => {
  const build = level => buildNetwork({mark:{level},room:[],object:[]},[0,0,1,1]);
  const first = build(0);
  assert.equal(build(-0.2).floor[0],Math.fround(-0.2));
  assert.equal(first.floor[0],0);
  assert.equal(build(undefined).ground,-0.45);
});
