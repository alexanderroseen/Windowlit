// A sign is not cut in half by the cut through a storey: the shader of sprites goes by where the sign stands.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} }); globalThis.location ??= new URL('http://localhost/');
globalThis.document ??= { createElement: () => ({ style: {}, getContext: () => null }), addEventListener() {}, documentElement: { style: {} } };
const { THREE, wholeSprites, STAND } = await import('../custom_components/windowlit/www/windowlit/overview.js');

test('The sprites of this three.js are cut by the point they stand on', () => {
  const s = THREE.ShaderLib.sprite.vertexShader;
  assert.ok(!s.includes('#include <clipping_planes_vertex>'), 'three.js cuts point by point again: its shader has changed'); assert.match(s, /vClipPosition = - \( modelViewMatrix\[ 3 \]\.xyz/);
  assert.equal(s.split('vClipPosition').length, 2, 'once'); assert.ok(STAND > 0.2 && STAND < 0.3, 'less than what stands on the floor above');
});
test('Everything else is cut as before', () => {
  for (const id of ['basic', 'standard', 'physical', 'depth', 'points']) assert.ok(THREE.ShaderLib[id].vertexShader.includes('#include <clipping_planes_vertex>'), id);
  assert.equal(wholeSprites('void main() {}'), 'void main() {}');
});
