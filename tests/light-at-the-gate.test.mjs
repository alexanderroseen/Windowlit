// The light outside lies on the drive right up to a garage door. The floor and the foundation of a room are higher, and are no deck: the sheet of light used to climb to them and looked like a high slab under the door.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../custom_components/windowlit/www/windowlit/three.module.min.js';
const { LightMap, deckMap } = await import('../custom_components/windowlit/www/windowlit/fn/light-map.js');
const ROOM = [0, 0, 6, 4], LEVEL = -0.45;
/** A garage of 6 x 4 m with its floor 45 cm over the drive, and perhaps a deck along its other side. */
function home(deck) {
  const scene = new THREE.Scene(), object = [];
  const box = (n, x0, y0, z0, x1, y1, z1) => {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), o = new THREE.Mesh(g, new THREE.MeshBasicMaterial()); o.name = n; scene.add(o);
    object.push({ n, d: [{ m: 'concrete', p: Array.from(g.attributes.position.array, (v) => v * 100), i: Array.from(g.index.array) }] });
  };
  box('sockel_garage', 0, LEVEL, 0, 6, 0, 4); box('golv_garage', 0, 0, 0, 6, 0.04, 4); box('fm_mat', 1, 0.04, 0.5, 5.9, 0.06, 3.5); box('mark_drive', -10, LEVEL - 0.03, -10, 20, LEVEL, 14); if (deck) box('deck_side', -3, LEVEL, 0, -0.2, -0.05, 4);
  const card = { _data: { object, room: [], material: {}, mark: { level: LEVEL } }, _scen: scene, setAttribute() {}, _drawNow() {} }; scene.updateMatrixWorld(true);
  const map = new LightMap(card), lamps = [[6.3, 0.8, 2], ...(deck ? [[-0.4, 0.8, 2]] : [])].map((p) => ({ outdoor: true, f: 2, c: [1, 0.7, 0.4], p: [p] })); map._send(lamps, [ROOM], 0); return { map, card };
}
const points = (m) => { const P = m.geometry.attributes.position, v = new THREE.Vector3(), l = []; m.updateMatrixWorld(true); for (let i = 0; i < P.count; i++) { m.localToWorld(v.fromBufferAttribute(P, i)); l.push([v.x, v.y, v.z]); } return l; };

test('before the garage door the light lies on the drive', () => {
  const { map } = home(false); assert.ok(!map.mesh.deck, 'the floor of a room is no deck');
  const l = points(map.mesh.outdoor); assert.ok(l.length > 100); for (const [x, y, z] of l) assert.ok(Math.abs(y - LEVEL) < 0.06, `${(y - LEVEL).toFixed(2)} m over the drive at ${x.toFixed(2)}, ${z.toFixed(2)}`);
});
test('a car on the drive does not lift the light either', () => {
  const { map, card } = home(false), k = map._maps.outdoor, car = (n) => ({ n, d: [{ m: 'metal', p: [700, -18, 0, 900, -18, 0, 900, -18, 400, 700, -18, 400], i: [0, 1, 2, 0, 2, 3] }] });
  assert.equal(deckMap({ ...card._data, object: [...card._data.object, car('bil_fm_car1')] }, k, LEVEL), null); assert.ok(deckMap({ ...card._data, object: [car('deck_1')] }, k, LEVEL), 'the same surface as a deck does');
});
test('a deck beside the house still carries the light, up to the wall', () => {
  const { map } = home(true), top = map._maps.outdoor.top, k = map._maps.outdoor; let on = 0; for (let j = 0; j < k.nz; j++) for (let i = 0; i < k.nx; i++) { const x = k.x0 + (i + 0.5) * k.step, z = k.z0 + (j + 0.5) * k.step; if (x > 0 && x < 6 && z > 0 && z < 4) assert.equal(top[j * k.nx + i], 0); if (x > -2.9 && x < -0.3 && z > 0.1 && z < 3.9) { on++; assert.ok(Math.abs(top[j * k.nx + i] - 0.4) < 1e-6); } } assert.ok(on > 50);
  const deck = points(map.mesh.deck.userData.top).filter(([x, , z]) => x > -3.01 && x < -0.19 && z > -0.01 && z < 4.01); assert.ok(deck.length >= 6); for (const [x, y] of deck) assert.ok(y > -0.05 && y < 0.02, `${y} at ${x}`);
  // the sheet itself stays down on the drive, also next to the deck: bent up to it, it stood out in the air and shone as a sharp triangle
  for (const [x, y, z] of [...points(map.mesh.outdoor), ...points(map.mesh.deck)]) assert.ok(Math.abs(y - LEVEL) < 0.06, `${y} at ${x}, ${z}`);
});
test('without rooms to leave out, a high floor counts as before', () => {
  const k = { x0: -1, z0: -1, step: 0.5, nx: 16, nz: 12 }, { card } = home(false); assert.ok(deckMap(card._data, k, LEVEL).some((v) => v > 0.4)); assert.equal(deckMap(card._data, { ...k, except: [ROOM] }, LEVEL), null);
});
test('what is put away for the season takes no light, and comes back with it', () => {
  const { map, card } = home(true), g = new THREE.BoxGeometry(2, 0.01, 2).translate(-1.6, -0.045, 2), LAMP = [{ outdoor: true, f: 2, c: [1, 0.7, 0.4], p: [[-0.4, 0.8, 2]] }];
  card._data.object.push({ n: 'fm_rug', d: [{ m: 'wool', p: Array.from(g.attributes.position.array, (v) => v * 100), i: Array.from(g.index.array) }] });
  const corners = () => { map._top = null; map._send(LAMP, [ROOM], 0); return map.mesh.deck.userData.top.geometry.attributes.position.count; };
  const with_ = corners(); card._seasonHidden = new Set(['fm_rug']); const without = corners(); assert.ok(with_ > without, `${with_} ${without}`); card._seasonHidden = new Set(); assert.equal(corners(), with_);
});
