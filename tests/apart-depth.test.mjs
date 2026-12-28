import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis;
globalThis.window ??= globalThis;
const root = '../custom_components/windowlit/www/windowlit/';
const { THREE } = await import(root + 'overview.js');
const { SceneLook } = await import(root + 'fn/scene-look.js');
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
