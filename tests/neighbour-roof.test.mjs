/* The roof of a neighbouring house rests on its wall all the way round: with a level wall the high side of a sloping roof hung in the air. */
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis; globalThis.window ??= globalThis;
const nothing = () => new Proxy(function () {}, { get: (_, n) => n === 'width' || n === 'height' ? 1 : nothing(), set: () => true, apply: () => nothing() });
globalThis.document ??= { createElement: nothing };
const root = '../custom_components/windowlit/www/windowlit/';
const { THREE } = await import(root + 'overview.js');
const street = (await import(root + 'fn/surroundings.js')).default;

const build = (h) => {
  const k = { _data: {}, _scen: new THREE.Scene(), _level: {}, _drawNow() {} }, s = Object.assign(Object.create(street), { k });
  s.build({ neighbours: [{ id: 'n', hedge: [], ...h }] }); s.grp.updateMatrixWorld(true); return s;
};
for (const [name, h] of Object.entries({
  'a shed roof along the house': { roofType: 'monoPitch', parts: [[0, 0, 6.34, 4.2, 0]] },
  'a shed roof across the house': { roofType: 'monoPitch', parts: [[3, 5, 4.2, 6.34, 1.65]] },
  'a narrow part with a flat roof': { dwelling: true, parts: [[0, 0, 12.4, 2.1, 0.21]] },
})) test(name + ' meets the wall at every corner', () => {
  const s = build(h), roof = [], wall = [], v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  s.grp.traverse((o) => { if (o.isMesh) (s.roof.includes(o.material) ? roof : wall).push(o); });
  for (const o of [...roof, ...wall]) { o.raycast = THREE.Mesh.prototype.raycast; o.material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); }
  let corners = 0;
  for (const o of wall) for (let i = 0, p = o.geometry.attributes.position; i < p.count; i++) {
    v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (v.y < 1.5) continue; corners++;
    const hits = new THREE.Raycaster(new THREE.Vector3(v.x, -5, v.z), up).intersectObjects(roof).map((x) => x.point.y);
    assert.ok(hits.length > 1 && v.y > Math.min(...hits) && v.y < Math.max(...hits), `the wall ends at ${v.y.toFixed(3)}, the roof is ${hits.map((y) => y.toFixed(3))}`);
  }
  assert.ok(corners >= 4);
});
