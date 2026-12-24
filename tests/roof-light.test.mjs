import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const W = '../custom_components/windowlit/www/windowlit/';
const THREE = await import(W + 'three.module.min.js');
const { aboveCeiling, lampDecay } = await import(W + 'fn/roof-light.js');
const { createPool, LightDistribution } = await import(W + 'fn/light-budget.js');
const compile = (m) => { const sh = { uniforms: {}, vertexShader: '', fragmentShader: '#include <lights_fragment_begin>' }; m.onBeforeCompile(sh, null); return sh.fragmentShader; };

test('what stands on the roof is not lit by a lamp under the ceiling, only by lamps outdoors', () => {
  const code = compile(aboveCeiling(new THREE.MeshLambertMaterial(), 'tak_gavel_1'));
  const limit = Number(/pointLight\.decay > ([\d.]+) \) directLight\.color = vec3\( 0\.0 \)/.exec(code)[1]);
  assert.ok(lampDecay({ outdoor: false }) > limit); assert.ok(lampDecay({ outdoor: true }) < limit);
  assert.ok(code.indexOf('getPointLightInfo( pointLight') < code.indexOf('pointLight.decay'), 'after the light is worked out');
  assert.ok(Math.abs(7.5 ** (lampDecay({}) - 2) - 1) < 0.03, 'the rooms look the same');
});

test('the ceiling of a room keeps its light, and the surface structure of the roof is kept', () => {
  const m = new THREE.MeshLambertMaterial(), hook = m.onBeforeCompile;
  assert.equal(aboveCeiling(m, 'tak_inne_1').onBeforeCompile, hook);
  const s = new THREE.MeshStandardMaterial(); s.onBeforeCompile = (sh) => { sh.uniforms.own = 1; sh.fragmentShader = 'own\n' + sh.fragmentShader; }; s.customProgramCacheKey = () => 'sg-real';
  assert.match(compile(aboveCeiling(s, 'tak_1')), /^own\n[^]*pointLight\.decay/); assert.equal(s.customProgramCacheKey(), 'sg-roof|sg-real');
});

test('a light that moves from a room to the garden follows', () => {
  const pool = createPool(new THREE.Scene(), 'high', true, 4), card = { _point: pool.point.slice(0, 1), _spot: [], _withoutMotion: () => true }, d = new LightDistribution(card);
  const lamp = (x, outdoor) => ({ ent: 'light.' + x, outdoor, pos: new THREE.Vector3(x, 1, 0), colour: new THREE.Color(1, 1, 1) }), goal = () => ({ I: 1, dist: 5 });
  for (const outdoor of [false, true, false]) { const k = lamp(outdoor ? 2 : 1, outdoor); d.distribute([k], () => 1, goal); assert.equal(card._point[0].decay, lampDecay(k)); }
});

test('every part in the group of the roof goes through it', () => {
  assert.match(readFileSync(new URL(W + 'windowlit-card.js', import.meta.url), 'utf8'), /_roofMat\.push\(aboveCeiling\(m, o\.n\)\)/);
});
