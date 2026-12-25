import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../custom_components/windowlit/www/windowlit/three.module.min.js';

globalThis.self = globalThis;
const {translateData} = await import('../custom_components/windowlit/www/windowlit/fn/field-names.js');
const {connect} = await import('../custom_components/windowlit/www/windowlit/fn/floor-texture.js');
const {warningLabel} = await import('../custom_components/windowlit/www/windowlit/fn/idle-row.js');

test('legacy enum translation preserves mesh material ids', () => {
  assert.equal(translateData('hus'),'house');
  assert.equal(translateData({m:'hus'}).m,'hus');
});
test('maps keyed by object name follow the name of the object, in old and new homes', () => {
  for (const [snow, clickable] of [['sno', 'klickbara'], ['snow', 'clickable']]) {
    const names = ['forrad_tak', 'spabad', 'forrad', 'lekstuga', 'roof_0'];
    const d = translateData({object: names.map((n) => ({n})), [snow]: Object.fromEntries(names.map((n) => [n, '#f4f8fd'])), [clickable]: Object.fromEntries(names.map((n) => [n, {ent: 'switch.x'}]))});
    const after = d.object.map((o) => o.n);
    assert.deepEqual(Object.keys(d.snow), after);
    assert.deepEqual(Object.keys(d.clickable), after);
    assert.equal(d.clickable[after[1]].ent, 'switch.x');
    assert.deepEqual(translateData(d), d);
  }
});
test('every roof of a drawn house gets the roof texture but keeps its own identity', async () => {
  const {surfaceName,textureName} = await import('../custom_components/windowlit/www/windowlit/fn/material-names.js');
  assert.deepEqual(['tak','roof','tak_k1','tak_garage','forrad_tak','lykt_tak','wall'].map(textureName),['roof','roof','roof','roof','shed_roof','lykt_tak','wall']);
  assert.equal(surfaceName('tak_k1'),'tak_k1');
});
test('slate and tile shaders adjust grout to surface brightness', () => {
  for (const name of ['floor_slate','floor_tile']) {
    const m = new THREE.MeshStandardMaterial(), tex = new THREE.Texture();
    m.userData.nameLabel = name;
    let draws = 0;
    connect({_drawNow(){draws++;},_allMat:[m],_textures:[tex],_floorTex:new Map([[name,tex]])});
    const shader = {vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>',uniforms:{}};
    assert.equal(draws,1);
    m.onBeforeCompile(shader);
    assert.equal(shader.uniforms.uGtTex.value,tex);
    assert.match(shader.fragmentShader,/smoothstep.*dot\(diffuseColor/);
  }
});
test('idle warnings use translated names and escape custom labels', () => {
  const label = name => warningLabel({}, {a:{attributes:{friendly_name:name}}}, 'a');
  assert.equal(label('Risk för frost'),'Risk of frost');
  assert.equal(label('A & B'),'A &amp; B');
  assert.equal(warningLabel({}, {a:{}}, 'a'),'a');
});
test('a roof says what it is covered with, and the seams of sheet metal go down the slope', async () => {
  const W = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url), { roofMaterial, normBody } = await import(new URL('planbuild.js', W)), { textureName } = await import(new URL('material-names.js', W));
  const mat = (roof, along) => { const m = { roof: { c: '#111111' } }, n = roofMaterial(normBody({ id: 'k1', roof }, 'k1'), m, along); return [n, m[n].c, textureName(n)]; };
  assert.deepEqual(mat({ form: 'gableRoof' }, 'x'), ['roof', '#111111', 'roof']);
  assert.deepEqual(mat({ form: 'gableRoof', colour: '#222222', cover: 'tiles' }, 'x'), ['tak_k1', '#222222', 'roof']);
  assert.deepEqual(mat({ form: 'gableRoof', cover: 'sheet' }, 'x').slice(1), ['#111111', 'roof_sheet']); assert.equal(mat({ form: 'gableRoof', cover: 'sheet' }, 'z')[2], 'roof_sheet_x');
  assert.equal(mat({ form: 'monoPitch', slopeDir: 90, cover: 'sheet' }, 'x')[2], 'roof_sheet_x'); assert.equal(mat({ form: 'monoPitch', slopeDir: 0, cover: 'sheet' }, 'z')[2], 'roof_sheet');
  assert.equal(mat({ form: 'flat', cover: 'felt' }, 'z')[2], 'roof_felt'); assert.equal(mat({ form: 'flat', cover: 'gold' }, 'x')[0], 'roof');
});
test('the covering of a roof is kept in the file and back', async () => {
  const { planToStorage, planForm } = await import('../custom_components/windowlit/www/windowlit/fn/planbuild-format.js');
  const p = planForm({ v: 2, bodies: [{ id: 'hus', roof: { shape: 'gable', cover: 'sheet', color: '#223344' } }], walls: [] }); assert.equal(p.bodyList[0].roof.cover, 'sheet');
  assert.equal(planForm(planToStorage(p)).bodyList[0].roof.cover, 'sheet');
});
