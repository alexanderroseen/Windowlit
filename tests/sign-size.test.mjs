/* A sign in the house has a largest size on the screen: the arrow over the bins, the camera that is shown on the wall screen, the mower in its winter and the note where music plays. And the line round the bins goes round all that stand together. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.self ??= globalThis; globalThis.location ??= { search: '' };
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), THREE = await import(new URL('three.module.min.js', W)), { showMarker } = await import(new URL('fn/bin-markers.js', W)), src = (f) => readFileSync(new URL(f, W), 'utf8');
const TALL = 800, renderer = { getSize: (v) => v.set(1200, TALL) }, eye = (far, at) => { const c = new THREE.PerspectiveCamera(40, 1.5, 0.01, 500); c.position.set(at.x, at.y, at.z + far); c.lookAt(at); c.updateMatrixWorld(); return c; };
/** How high it is on the screen, in pixels, from this far away. */
const pixels = (m, far) => { const cam = eye(far, m.position); m.onBeforeRender(renderer, null, cam); m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox; return (b.max.y - b.min.y) * m.scale.y * TALL / (2 * far * Math.tan(Math.PI / 9)); };
const bin = (key, x) => ({ n: `sopkarl_${key}_body`, d: [{ p: [x, 0, 0, x + 60, 110, 80] }] }), box = (x) => new THREE.Box3(new THREE.Vector3(x / 100, 0, 0), new THREE.Vector3((x + 60) / 100, 1.1, 0.8));
const house = (...bins) => ({ _scen: new THREE.Scene(), _data: { object: bins } }), parts = (k) => { const l = []; k._scen.traverse((o) => { if (o.isMesh) l.push(o); }); return l; };

test('the arrow over a bin is as before from afar, never over 44 pixels near by, and its point stays over the bin', () => {
  const k = house(bin('a', 0)); showMarker(k, 'a', 'x', box(0)); const cones = parts(k).filter((m) => m.geometry.type === 'ConeGeometry'); assert.equal(cones.length, 2);
  for (const m of cones) {
    for (const far of [0.5, 1, 3, 6, 12]) assert.ok(pixels(m, far) <= 44.01, `${far} m: ${pixels(m, far)}`);
    pixels(m, 60); assert.equal(m.scale.y, 1); pixels(m, 2); m.updateMatrixWorld(true);
    m.geometry.computeBoundingBox(); const tip = m.position.y + m.geometry.boundingBox.min.y * m.scale.y; assert.ok(tip > 1.1 && tip < 1.6, 'the point: ' + tip);
  }
});
test('the line goes round every bin in the row and cuts none of them, and a bin of its own has a line of its own', () => {
  const bins = [bin('a', 0), bin('b', 70), bin('c', 140), bin('far', 600)], k = house(...bins); showMarker(k, 'b', 'x', box(70)); showMarker(k, 'far', 'x', box(600));
  const rings = parts(k).filter((m) => Math.abs(m.rotation.x + Math.PI / 2) < 1e-6 && m.geometry.type !== 'ConeGeometry'), inside = (m, x, z) => { m.updateMatrixWorld(true); return new THREE.Raycaster(new THREE.Vector3(x, 9, z), new THREE.Vector3(0, -1, 0)).intersectObject(Object.assign(m.clone(), { raycast: THREE.Mesh.prototype.raycast })).length > 0; };
  assert.equal(rings.length, 4);
  for (const m of rings) for (const x of [0, 70, 140, 600]) for (const [u, w] of [[0, 0], [30, 0], [60, 0], [0, 40], [60, 40], [0, 80], [30, 80], [60, 80]]) assert.ok(!inside(m, (x + u) / 100, w / 100), `the line lies on the bin at ${x}`);
  assert.ok(inside(rings[0], -0.17, 0.4) && inside(rings[0], 2.17, 0.4), 'on both sides of the row'); assert.ok(!inside(rings[0], 5.9, 0.4)); assert.ok(inside(rings[2], 5.83, 0.4));
});
test('one rule for the others that hang in the house', async () => {
  const { signSize } = await import(new URL('fn/sign-size.js', W)), at = new THREE.Vector3(1, 2, 3); assert.equal(signSize(eye(100, at), TALL, at, 1.9, 72), 1.9);
  for (const far of [0.3, 1, 5]) assert.ok(Math.abs(signSize(eye(far, at), TALL, at, 1.9, 72) * TALL / (2 * far * Math.tan(Math.PI / 9)) - 72) < 1e-6);
  const flat = new THREE.OrthographicCamera(-10, 10, 10, -10); assert.equal(signSize(flat, 800, at, 5, 40), 1, 'the plan from above');
  assert.match(src('fn/idle-camera.js'), /onBeforeRender = [^\n]*signSize\([^\n]*SIGN_PX/); assert.match(src('fn/cameras.js'), /return signSize\(/);
  assert.match(src('fn/lawn.js'), /sp\.onBeforeRender = \(r, s, cam\) => \{ nearSign\(sp, cam\); \}/); assert.match(src('windowlit-card.js'), /sp\.scale\.set\(1\.1, 1\.1, 1\);[^\n]*nearSign\(sp, cam\)/);
});
