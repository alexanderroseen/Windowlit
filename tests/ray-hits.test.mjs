import test from 'node:test';
import assert from 'node:assert/strict';
// The quick way to ask what a ray hits must give the very same answer as three.js.
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url);
globalThis.self ??= globalThis;
const THREE = await import(new URL('three.module.min.js', W)), { rayHits } = await import(new URL('fn/ray-hits.js', W));
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), between = (a, b) => a + (b - a) * rnd();
const mat = () => new THREE.MeshBasicMaterial({ side: [THREE.FrontSide, THREE.BackSide, THREE.DoubleSide][Math.floor(rnd() * 3)] });
function soup(n, indexed) {
  const p = []; for (let i = 0; i < n; i++) { const c = [between(-4, 4), between(-1, 3), between(-4, 4)]; for (let j = 0; j < 3; j++) p.push(c[0] + between(-0.6, 0.6), c[1] + between(-0.6, 0.6), c[2] + between(-0.6, 0.6)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  if (indexed) { const ix = []; for (let i = 0; i < n * 3; i++) ix.push((i * 7) % (n * 3)); g.setIndex(ix); } return g;
}
function scene() {
  const l = [new THREE.Mesh(new THREE.PlaneGeometry(9, 9, 20, 20).rotateX(-Math.PI / 2), mat()), new THREE.Mesh(new THREE.BoxGeometry(8, 0.2, 8, 6, 1, 6), mat()), new THREE.Mesh(new THREE.SphereGeometry(2, 24, 16), mat()), new THREE.Mesh(soup(500), mat()), new THREE.Mesh(soup(400, true), mat()), new THREE.Mesh(soup(20), mat())];
  const parts = new THREE.Mesh(soup(300), [mat(), mat()]); parts.geometry.addGroup(0, 330, 0); parts.geometry.addGroup(330, 570, 1); l.push(parts);
  const some = new THREE.Mesh(soup(300), mat()); some.geometry.setDrawRange(150, 400); l.push(some);
  const many = new THREE.InstancedMesh(soup(120), mat(), 2); many.setMatrixAt(0, new THREE.Matrix4()); many.setMatrixAt(1, new THREE.Matrix4().makeTranslation(1, 0, 1)); l.push(many);
  const out = new THREE.Mesh(soup(200), mat()); out.layers.set(3); l.push(out);
  l.forEach((m, i) => { if (i > 1) { m.position.set(between(-1, 1), between(-1, 1), between(-1, 1)); m.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3); m.scale.set(between(0.4, 2), between(0.4, 2), i % 3 ? between(0.4, 2) : -1); } m.updateMatrixWorld(true); });
  return l;
}
const tell = (h) => h.map((t) => [t.object.id, t.faceIndex, t.instanceId, t.distance, t.point.toArray(), t.face?.materialIndex, t.face?.normal.toArray()]);
const cast = (o, d, near, far) => { const r = new THREE.Raycaster(new THREE.Vector3(...o), new THREE.Vector3(...d).normalize(), near, far); return r; };
test('the same hits as three.js, whatever the mesh, the way and the length', () => {
  const l = scene(), ranges = l.map((m) => ({ ...m.geometry.drawRange })); let some = 0;
  for (let i = 0; i < 1500; i++) {
    const o = [between(-6, 6), between(-3, 6), between(-6, 6)], d = i % 3 === 0 ? [0, -1, 0] : i % 3 === 1 ? [Math.cos(i), 0, Math.sin(i)] : [between(-1, 1), between(-1, 1), between(-1, 1)];
    const r = cast(o, d, i % 4 ? 0 : 0.05, i % 2 ? Infinity : between(0.5, 5)), want = tell(r.intersectObjects(l, false)), got = tell(rayHits(r, l)); assert.deepEqual(got, want); some += want.length;
  }
  assert.ok(some > 3000, String(some)); assert.deepEqual(l.map((m) => ({ ...m.geometry.drawRange })), ranges);
});
test('a ray along the edge of a flat floor hits it as before', () => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(4, 4, 12, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial()); m.updateMatrixWorld(true);
  for (const x of [-2, -1, 0, 1 / 3, 2]) for (const z of [-2, 0, 2]) { const r = cast([x, 1, z], [0, -1, 0], 0, 3); assert.deepEqual(tell(rayHits(r, [m])), tell(r.intersectObjects([m], false))); }
});
test('a mesh that has changed shape is read again', () => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(4, 4, 12, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial()), r = cast([0.1, 3, 0.1], [0, -1, 0], 0, 9), p = m.geometry.attributes.position; m.updateMatrixWorld(true);
  assert.equal(rayHits(r, [m])[0].distance, 3); for (let i = 0; i < p.count; i++) p.setY(i, 1); p.needsUpdate = true; m.geometry.computeBoundingSphere(); assert.equal(rayHits(r, [m])[0].distance, 2);
});
test('it reads far fewer triangles', () => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(40, 40, 120, 120).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial()); m.updateMatrixWorld(true); let read = 0; const g = m.geometry, own = g.index.getX.bind(g.index); g.index.getX = (i) => { read++; return own(i); };
  const r = cast([3.3, 1, 7.7], [0, -1, 0], 0, 3); rayHits(r, [m]); const few = read; read = 0; r.intersectObjects([m], false); assert.ok(few * 20 < read, `${few} of ${read}`);
});
