/* Rings around the plants show where the names do: near the camera, and all of them while plants are moved. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../custom_components/windowlit/www/windowlit/fn/plant-names.js', import.meta.url), 'utf8');
const body = src.slice(src.indexOf('export function ringsNear'), src.indexOf('export function nameTags')).replace('export ', '');
const ringsNear = new Function(body + 'return ringsNear')();
const three = readFileSync(new URL('../custom_components/windowlit/www/windowlit/three.module.min.js', import.meta.url), 'utf8');

test('the shader reads the reach every time it is drawn, so the rings follow the move mode without being built again', () => {
  const k = { _plantMove: false }, mat = {}, s = { uniforms: {}, vertexShader: 'void main() {\n#include <project_vertex>\n}', fragmentShader: 'void main() {\n}' };
  ringsNear(mat, () => (k._plantMove ? 1e4 : 22)); mat.onBeforeCompile(s);
  assert.equal(s.uniforms.uReach.value, 22); k._plantMove = true; assert.equal(s.uniforms.uReach.value, 1e4);
  assert.match(s.vertexShader, /#include <project_vertex>\s+vAway = length\(mvPosition\.xyz\)/); assert.match(s.fragmentShader, /if \(vAway > uReach\) discard;/);
});
test('the names and the rings share one distance, and three still has the parts that are extended', () => {
  assert.match(src, /ringsNear\(mat, \(\) => \(k\._plantMove \? 1e4 : NEAR\)\)/); assert.match(src, /distanceTo\(k\._cam\.position\) < NEAR/);
  assert.match(three, /project_vertex/); assert.match(three, /meshbasic_vert|void main\(\) \{/);
});
