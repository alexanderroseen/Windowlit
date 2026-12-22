import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../custom_components/windowlit/www/windowlit/three.module.min.js';

globalThis.self = globalThis;
const {Methods} = await import('../custom_components/windowlit/www/windowlit/fn/plant-static.js');

test('winter markers share one mesh and respect removed plants and seasonal changes', () => {
  const view = Object.assign(new Methods(), {
    _scen:new THREE.Scene(), _data:{always:{gone:true}}, _allMat:[],
    _alwaysReg:{plants:['a','b','gone'].map((id,i)=>({id,nameLabel:'Funkia',guess:[i*5,0]}))},
    _seasonDate:()=>new Date(2026,11,15), _turnOf:()=>0, _apply(){}
  });
  view._staticsBuild();
  const markers = () => view._statics.children.filter(mesh => mesh.material === view._plantCache.mulch);
  assert.equal(markers().length,1);
  const geom = markers()[0].geometry;
  geom.computeBoundingBox();
  assert.ok(geom.boundingBox.max.x>5 && geom.boundingBox.max.x<6);
  assert.ok(geom.boundingBox.max.y>=0.5);
  view._seasonDate=()=>new Date(2026,6,15);
  view._staticsBuild();
  assert.equal(markers().length,0);
  assert.equal(view._scen.children.length,1);
});
