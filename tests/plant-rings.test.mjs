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
test('the sign of a plant has its name, or else what it is, and never its number when anything better is known', () => {
  const at = src.indexOf('export const plantSign'), make = src.slice(at, src.indexOf('\n', at)).replace('export const plantSign =', 'return'), plantSign = new Function('say', make)((x) => ({ Birch: 'Björk' })[x] || x);
  assert.equal(plantSign({ nameLabel: 'Ingrid Marie', type: 'Apple' }, 'V001'), 'Ingrid Marie'); assert.equal(plantSign({ nameLabel: '', type: 'Birch' }, 'V004'), 'Björk'); assert.equal(plantSign({ type: 'Rowan' }, 'V003'), 'Rowan');
  assert.equal(plantSign(undefined, 'V003'), 'V003');
});
test('the example garden has names a person would give', () => {
  const demo = JSON.parse(readFileSync(new URL('../custom_components/windowlit/www/windowlit/plants/plants.json', import.meta.url), 'utf8')); assert.equal(demo.plants.length, 16);
  for (const p of demo.plants) { assert.ok(p.type, p.id); assert.doesNotMatch(p.nameLabel || '', /demo/i); }
});
test('what is good to know about a plant is read by the name it is saved under', async () => {
  const card = readFileSync(new URL('../custom_components/windowlit/www/windowlit/windowlit-card.js', import.meta.url), 'utf8'), { FALT } = await import('../custom_components/windowlit/www/windowlit/plants/plantdata.js');
  const box = card.slice(card.indexOf('_showPlant(id) {')), fields = [...box.slice(0, box.indexOf('</dl>')).matchAll(/rad\("[^"]+", v\.(\w+)\)/g)].map((m) => m[1]);
  assert.equal(fields.length, 6); for (const f of fields) assert.ok(FALT.includes(f), f + ' is not a field of a plant');
});
