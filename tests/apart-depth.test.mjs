import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis;
globalThis.window ??= globalThis;
const root = '../custom_components/windowlit/www/windowlit/';
const { THREE } = await import(root + 'overview.js');
const { SceneLook, wash } = await import(root + 'fn/scene-look.js');
const { RoomsApart, glowOf } = await import(root + 'fn/rooms-apart.js');

// Quantize a fragment and the opaque surface behind it. Equal depth can
// change order with a single rounding error between different triangles.
function collisions(m, distance, separation, bits) {
  const n = Math.min(2.5, Math.max(.2, distance / 10)), f = 900;
  const depth = z => Math.round((1 - n / z) * f / (f - n) * (2 ** bits - 1));
  const bias = m.polygonOffset ? m.polygonOffsetUnits : 0;
  let ties = 0;
  for (let i = 0; i < 360; i++) {
    const z = distance + 2 * Math.cos(i * Math.PI / 180);
    if (depth(z - separation) + bias >= depth(z)) ties++;
  }
  return ties;
}
test('the ground halo clears a level plot at long range without moving the sheet', () => {
  const o = glowOf([[0, 0, 5, 4]], .012);
  assert.equal(o.material.depthWrite, false);
  assert.ok(Math.abs(o.geometry.attributes.position.getY(0) - .012) < 1e-6);
  assert.equal(collisions(o.material, 60, .012, 16), 0);
});
test('the two flat focus layers clear a 60 mm floor covering without moving wall light', () => {
  const room = [{ id: 'a', box: [0, 0, 5, 4] }];
  const k = { _scen: new THREE.Scene(), _renderer: {}, _data: { room, object: [] }, _mobPart: {}, _room: room,
    _controls: { target: new THREE.Vector3(2, 0, 2) }, _cam: { position: new THREE.Vector3(2, 8, 2) } };
  const look = new SceneLook(k, 'neon');
  look.near();
  const mode = new RoomsApart({ card: k, info: { n: 1, h: 3 }, storey: 0 });
  assert.equal(look.mark.length, 3);
  for (const o of look.mark) {
    mode.where(o);
    const { min, max } = o.geometry.boundingBox;
    if (max.y !== min.y) { assert.equal(o.material.polygonOffset, false); continue; }
    for (const bits of [16, 24]) assert.equal(collisions(o.material, 8, Math.max(0, min.y - .06), bits), 0);
  }
  look.off();
});
test('two rooms that share a line are not cut exactly in it, and what only touches a room is not drawn with it', () => {
  const at = (x0, x1) => ({ z0: 0, z1: 4, l0: x0, l1: x0, r0: x1, r1: x1, edge: [0, 0, 0, 0], box: [x0, 0, x1, 4], to: [0, 0] });
  const a = Object.create(RoomsApart.prototype);
  Object.assign(a, { k: {}, pieces: [at(0, 3.9), at(3.9, 6.9)], outside: 2, low: -9, high: 9, floor: 0, reach: [0, 0, 6.9, 4], planes: Array.from({ length: 6 }, () => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)) });
  a.cut(1);
  for (const [x, z] of [[3.9, 2], [6.9, 2], [5, 0], [5, 4]]) for (const p of a.planes.slice(2)) {
    const d = p.distanceToPoint(new THREE.Vector3(x, 0, z));
    assert.ok(d > .002, `a side at ${x}, ${z} lies in the cut: ${d}`);
  }
  const base = new THREE.Mesh(new THREE.BoxGeometry(3.9, .45, 4).translate(1.95, -.225, 2)); base.name = 'sockel_a';
  base.position.x = 4e-16; base.updateMatrixWorld();
  assert.deepEqual(a.find(base).at, [0]);
});
test('the light up along a wall does not lie in the face of the wall', () => {
  const x = wash([[0, 0], [5, 0], [5, 4], [0, 4]], .07, 1.3).attributes.position;
  for (const t of [.1, .12, .15, .2, .25, .3]) for (let i = 0; i < x.count; i++) assert.ok(Math.abs(Math.min(x.getX(i), 5 - x.getX(i)) - t / 2 - .005) > .002 || x.getX(i) > 1 && x.getX(i) < 4, `in the face of a wall of ${t} m`);
});
