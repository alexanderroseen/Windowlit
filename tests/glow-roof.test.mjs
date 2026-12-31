import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/');
const W = '../custom_components/windowlit/www/windowlit/';
const THREE = await import(W + 'three.module.min.js');
const { endAtRoof } = await import(W + 'fn/glow-roof.js');
const { roofHit, roofAbove } = await import(W + 'fn/roof-over.js');

// a porch roof, 2.3 m at z = 0 and half a metre lower at z = 2
const porch = (m = 'tiles') => ({ n: 'fm_porch', d: [{ m, over: 1, p: [0, 230, 0, 300, 230, 0, 300, 180, 200, 0, 180, 200], i: [0, 1, 2, 0, 2, 3] }] });
function glow(data, mesh) {
  const k = { _data: data, _meshPerName: mesh ? { fm_porch: [mesh] } : {} }, s = new THREE.Sprite(new THREE.SpriteMaterial()), under = endAtRoof(k, s), sh = { uniforms: {}, vertexShader: THREE.ShaderLib.sprite.vertexShader, fragmentShader: THREE.ShaderLib.sprite.fragmentShader };
  s.material.onBeforeCompile(sh);
  return { k, sh, under, gone: (x, y, z) => { s.onBeforeRender(); const [a, b, c, d] = sh.uniforms.roofPlane.value; return a * x + b * y + c * z + d > 0; } };
}

test('the glow of a lamp under a porch ends at the slope of the roof', () => {
  const data = { object: [porch()], material: {} }, hit = roofHit(data, 1, 1.5, 1);
  assert.equal(hit.h, roofAbove(data, 1, 1.5, 1)); assert.ok(Math.abs(hit.h - 2.05) < 1e-9 && Math.abs(hit.sz + 0.25) < 1e-9 && Math.abs(hit.sx) < 1e-9); assert.equal(roofHit(data, 9, 1.5, 1), null);
  const g = glow(data); g.under({ x: 1, y: 1.95, z: 1 });
  assert.equal(g.gone(1, 2, 1), false); assert.equal(g.gone(1, 2.1, 1), true); assert.equal(g.gone(1, 2.1, 0.5), false, 'the roof is higher there'); assert.equal(g.gone(1, 1.95, 1.8), true, 'and lower there');
});

test('it is whole under the open sky, indoors, under glass, and when the roof is off, hidden or faded', () => {
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial()), roof = new THREE.Group(); roof.add(mesh);
  const g = glow({ object: [porch()], material: {} }, mesh), at = { x: 1, y: 1.95, z: 1 }; g.under(at); assert.equal(g.gone(1, 2.2, 1), true);
  roof.visible = false; assert.equal(g.gone(1, 2.2, 1), false); roof.visible = true; mesh.material.opacity = 0.5; assert.equal(g.gone(1, 2.2, 1), false); mesh.material.opacity = 1; mesh.material.visible = false; assert.equal(g.gone(1, 2.2, 1), true, 'drawn together with others');
  g.under({ x: 9, y: 1.95, z: 1 }); assert.equal(g.gone(9, 9, 1), false); g.under(at); g.under(null); assert.equal(g.gone(1, 2.2, 1), false);
  const c = glow({ object: [porch('glass')], material: { glass: { o: 0.4 } } }); c.under(at); assert.equal(c.gone(1, 2.2, 1), false);
});

test('the posts stay when the roof is lifted off, and the glow is whole then', () => {
  const part = () => new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial()), post = part(), top = part(); top.userData.roof = true;
  const g = glow({ object: [porch()], material: {} }, post); g.k._meshPerName.fm_porch.push(top); g.under({ x: 1, y: 1.95, z: 1 });
  assert.equal(g.gone(1, 2.2, 1), true); top.visible = false; assert.equal(g.gone(1, 2.2, 1), false);
});

test('the lines it adds are in the shader of three', () => {
  const { sh } = glow({ object: [] }); assert.match(sh.vertexShader, /overRoof = dot\( roofPlane, inverse\( viewMatrix \) \* mvPosition \)/); assert.match(sh.fragmentShader, /if \( overRoof > 0\.0 \) discard/);
});
