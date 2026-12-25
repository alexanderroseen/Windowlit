import test from 'node:test';
import assert from 'node:assert/strict';
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url);
globalThis.self ??= globalThis;
const THREE = await import(new URL('three.module.min.js', W)), { mergeStill } = await import(new URL('fn/merge-still.js', W));
const corners = (root) => { const l = [], v = new THREE.Vector3(), n = new THREE.Vector3(); root.updateMatrixWorld(true);
  root.traverse((o) => { if (!o.isMesh) return; const g = o.geometry, c = g.index ? g.index.count : g.attributes.position.count, many = Array.isArray(o.material), m3 = new THREE.Matrix3().getNormalMatrix(o.matrixWorld);
    for (const p of many ? g.groups : [{ start: 0, count: c, materialIndex: 0 }]) for (let i = p.start; i < Math.min(c, p.start + p.count); i++) { const q = g.index ? g.index.getX(i) : i;
      v.fromBufferAttribute(g.attributes.position, q).applyMatrix4(o.matrixWorld); n.fromBufferAttribute(g.attributes.normal, q).applyMatrix3(m3).normalize();
      l.push([(many ? o.material[p.materialIndex] : o.material).name, ...[...v.toArray(), ...n.toArray()].map((x) => (Math.round(x * 1e3) / 1e3 + 0).toFixed(3))].join()); } }); return l.sort(); };
function street() {
  const red = new THREE.MeshLambertMaterial({ name: 'red' }), roof = new THREE.MeshLambertMaterial({ name: 'roof' }), all = new THREE.Group(); all.position.set(3, 0, 1); all.rotation.y = 0.4;
  for (let i = 0; i < 6; i++) { const h = new THREE.Group(); h.name = 'house_' + i; const wall = new THREE.Mesh(new THREE.BoxGeometry(4 + i, 3, 5), red); wall.position.set(i * 9, 1.5, 0); wall.rotation.y = i; h.add(wall);
    const s = new THREE.Shape(); s.moveTo(-2, 0); s.lineTo(2, 0); s.lineTo(0, 1); s.closePath(); const top = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 5, bevelEnabled: false }), [red, roof]); top.position.set(i * 9, 3, 0); top.rotation.y = i; h.add(top); all.add(h); }
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ name: 'glow' })); glow.renderOrder = 2; all.add(glow); all.add(new THREE.Sprite()); return all;
}
test('every corner stands where it stood, with the same material and the same way out', () => {
  const a = street(), want = corners(a); const n = mergeStill(a); assert.equal(n, 3); assert.deepEqual(corners(a), want);
  const m = a.children.filter((o) => o.isMesh); assert.equal(m.length, 3); assert.ok(a.children.some((o) => o.isSprite)); assert.equal(a.children.length, 4); assert.equal(m.find((o) => o.material.name === 'glow').renderOrder, 2);
});
test('what is kept stays apart, and shadows are not mixed', () => {
  const a = street(); let first; a.traverse((o) => { if (!first && o.isMesh) first = o; }); mergeStill(a, (o) => o === first); assert.ok(first.parent);
  const b = street(); b.children[0].children[0].castShadow = true; assert.equal(mergeStill(b), 4);
});
