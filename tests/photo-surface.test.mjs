import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { PhotoSurface, photoOf } from '../custom_components/windowlit/www/windowlit/fn/photo-surface.js';
import { textureName } from '../custom_components/windowlit/www/windowlit/fn/material-names.js';
import { buildObject, types, TYPES } from '../custom_components/windowlit/www/windowlit/fn/kit.js';

await types(async (path) => JSON.parse(readFileSync(new URL('../custom_components/windowlit/www/windowlit/fn/' + path, import.meta.url), 'utf8')));
const card = () => ({ _textures: [] });

test('every surface that is named has its file, and other surfaces are left alone', () => {
  for (const n of ['soffa_sand', 'akacia', 'ek_ljus', 'gardin_gra', 'matta_g1', textureName('golv'), textureName('vagg'), textureName('fm_bdab8c__linen')]) { const p = photoOf(n); assert.ok(p, n); assert.ok(existsSync(new URL(`../custom_components/windowlit/www/windowlit/surface/${p[0]}.jpg`, import.meta.url)), p[0]); }
  for (const n of ['glass', 'steel', 'grass', 'constructor', 'fm_bdab8c', '']) assert.equal(photoOf(n), null, n);
});

test('a sofa of the catalogue is linen in both its colours and their tones, its legs are not, and a rug is woven', () => {
  const made = (type) => { const t = TYPES[type]; return buildObject('fm_1', { id: 'fm_1', type, x: 0, y: 0, z: 0, m: t.m, f: t.f }).o.d.map((p) => p.m); };
  const sofa = made('looseCushionSofa'); assert.ok(sofa.includes('fm_bdab8c__linen'), sofa.join()); assert.ok(sofa.includes('fm_2f3033'), 'the legs'); assert.ok(made('shaggyRug').every((m) => m.endsWith('__weave')));
});

test('a file that cannot be fetched leaves the thing as it was, without an error', async () => {
  const k = card(), s = new PhotoSurface(k, 1), warn = console.warn; let told = 0; console.warn = () => told++; s._picture = async () => { throw new Error('404'); };
  try {
    const m = s.hook({}, photoOf('soffa_sand')), sh = { uniforms: {}, vertexShader: '#include <begin_vertex>', fragmentShader: '#include <color_fragment>\n#include <normal_fragment_maps>' }; m.onBeforeCompile(sh);
    assert.match(sh.fragmentShader, /diffuseColor\.rgb \*= phColour/); assert.match(sh.fragmentShader, /phRelief\(\)\);/); assert.match(sh.vertexShader, /vPhPos = /); assert.equal(m.surfaceHook[0], m.onBeforeCompile);
    await new Promise((r) => setTimeout(r, 5)); assert.equal(told, 1); const [r] = sh.uniforms.uPhCol.value.image.data; assert.ok(Math.abs(2 * (r / 255) ** 2 - 1) < 0.01, 'flat = the colour of the thing');
    s.hook({}, photoOf('stol_tyg')); assert.equal(k._textures.length, 2, 'two things of the same cloth share the file');
  } finally { console.warn = warn; }
});
