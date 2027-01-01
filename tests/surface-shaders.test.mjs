import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from '../custom_components/windowlit/www/windowlit/three.module.min.js';

// Surface texture, floor texture and the screensaver's fade are all injected into the same shader: no name may be declared twice.
globalThis.self = globalThis;
const dir = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url);
const {surfaceName} = await import(new URL('material-names.js', dir).href);
const context = {createImageData: (w, h) => ({data: new Uint8ClampedArray(w * h * 4)}), getImageData: (x, y, w, h) => ({data: new Uint8ClampedArray(w * h * 4)}), putImageData() {}};
globalThis.document = {createElement: () => ({getContext: () => context})};
const {create} = await import(new URL('surface-texture.js', dir).href);
const card = () => ({_renderer: {capabilities: {getMaxAnisotropy: () => 4}}, _textures: []});
const names = (code) => {
  const glsl = code.replace(/\$\{[^}]*\}/g, '1'), type = '(?:vec[234]|float|int|mat4|sampler2D)', all = [...glsl.matchAll(new RegExp('\\b' + type + '\\s+(\\w+)', 'g'))].map((m) => m[1]);
  for (const m of glsl.matchAll(new RegExp('uniform\\s+' + type + '\\s+([^;]+);', 'g'))) all.push(...m[1].split(',').map((x) => x.trim().match(/^\w+/)[0]));
  return new Set(all.filter((n) => /^(sg|st|vSg|uSg)/.test(n)));
};

test('old and new material ids give the same surface', () => {
  assert.equal(surfaceName('tak'), 'roof'); assert.equal(surfaceName('vagg'), 'wall'); assert.equal(surfaceName('roof'), 'roof');
  assert.equal(surfaceName('constructor'), 'constructor');
});
test('light surfaces add one texture to the large outdoor materials only', () => {
  const k = card(), s = create(k), roof = s.apply('roof', new THREE.MeshLambertMaterial()), sofa = s.apply('soffa', new THREE.MeshLambertMaterial());
  assert.equal(k._textures.length, 1);
  assert.equal(roof.customProgramCacheKey(), 'sg-light-surface'); assert.notEqual(sofa.customProgramCacheKey(), 'sg-light-surface');
});
test('the lawn, the ground round it and the hedge have a structure on Medium, High and Ultra', () => {
  const k = card(), s = create(k), on = ['grass', 'mark', 'hedge'].map((n) => s.apply(n, new THREE.MeshLambertMaterial()));
  assert.ok(on.every((m) => m.customProgramCacheKey() === 'sg-light-surface'));
  assert.equal(k._textures.length, 2);   // the lawn and the ground share one
  const real = readFileSync(new URL('realism.js', dir), 'utf8');
  assert.match(real, /\bhedge: \{[^}]*s: "leaves"/); assert.match(real, /\bgrass: \{[^}]*s: "grass"/);
});
test('what lies on the ground and has a structure on Ultra has one on Medium and High too', () => {
  const real = readFileSync(new URL('realism.js', dir), 'utf8'), s = create(card());
  for (const n of ['grass', 'mark', 'hedge', 'asphalt', 'gravel', 'tiles', 'deck', 'deck_z']) { assert.match(real, new RegExp('\\b' + n + ': \\{[^}]*s: "')); assert.equal(s.apply(n, new THREE.MeshLambertMaterial()).customProgramCacheKey(), 'sg-light-surface', n); }
});
test('shader names do not collide between surface texture and screensaver fade', () => {
  const m = create(card()).apply('wall', new THREE.MeshLambertMaterial());
  const sh = {uniforms: {}, vertexShader: '#include <begin_vertex>', fragmentShader: '#include <color_fragment>'}; m.onBeforeCompile(sh);
  const text = readFileSync(new URL('idle-board.js', dir), 'utf8'), fade = text.slice(text.indexOf('function fade('), text.indexOf('function fade(') + 3600);
  const real = readFileSync(new URL('realism.js', dir), 'utf8'), inj = real.slice(real.indexOf('const INJ_VERT_PARS'), real.indexOf('export function create'));
  const other = names(fade); assert.ok(other.has('sgW') && other.has('sgN'));
  for (const own of [sh.vertexShader + sh.fragmentShader, inj]) for (const n of names(own)) assert.ok(!other.has(n), n + ' is also declared by the fade');
});
