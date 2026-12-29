// The fine sheet of light at a deck and the coarse one for the plot meet without a step: a step is seen as a dark band on the ground.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self = globalThis;
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), THREE = await import(new URL('three.module.min.js', W)), { joinSheets, sheetAt, deckSheet } = await import(new URL('fn/light-map.js', W));
const sheet = (x, y, z, w, d, nx, nz, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, nx, nz)); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.scale.set(w, d, 1); const p = m.geometry.attributes.position; for (let q = 0; q < p.count; q++) p.setZ(q, h(q)); m.updateMatrixWorld(true); return m; };
const down = (m, x, z) => { m.material.side = THREE.DoubleSide; const r = new THREE.Raycaster(new THREE.Vector3(x, 9, z), new THREE.Vector3(0, -1, 0)); return r.intersectObject(m)[0]?.point.y; };

test('the edge of the fine sheet lies on the coarse one, and its middle is left alone', () => {
  const coarse = sheet(1, -0.4, 2, 20, 16, 7, 5, (q) => ((q * 37) % 11) / 20), fine = sheet(2, -0.3, 1, 6, 4, 13, 9, () => 0.5), P = fine.geometry.attributes.position, v = new THREE.Vector3(); joinSheets(fine, coarse); let edge = 0;
  for (let q = 0; q < P.count; q++) {
    const i = q % 14, j = Math.floor(q / 14); if (i && i < 13 && j && j < 9) { assert.equal(P.getZ(q), 0.5); continue; }
    v.fromBufferAttribute(P, q).applyMatrix4(fine.matrixWorld); const y = down(coarse, v.x + 1e-4, v.z + 1e-4); edge++; assert.ok(Math.abs(y - v.y) < 2e-3, `${i},${j}: ${y} ${v.y}`);
  }
  assert.equal(edge, 2 * 14 + 2 * 8);
});
test('outside the grid the nearest corner counts', () => assert.equal(sheetAt((i, j) => i + 10 * j, 3, 2, 9, 9), 23));
test('the box around a deck reaches past the squares of the coarse sheet that the deck lifts', () => {
  const k = { x0: 0, z0: 0, step: 0.25, nx: 240, nz: 160, y: 0, top: new Float32Array(240 * 160) }; for (let j = 70; j < 90; j++) k.top.fill(0.3, j * 240 + 100, j * 240 + 140);
  const f = deckSheet(k, [[27, 0.3, 20], [33, 0.3, 20]]), lift = 2 * 240 * 0.25 / 64; assert.ok(25 - f.x0 >= lift && f.x0 + f.nx * f.step - 35 >= lift, JSON.stringify(f)); assert.ok(17.5 - f.z0 >= lift);
});
