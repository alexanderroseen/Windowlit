/* Move mode in a home on two floors: the rings, Rings in and the list Choose show the chosen floor only. Uses the view of the card that fn/move-mode.js gives them. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { THREE, drawn, lampHome } from './lamp-home.mjs';
for (const f of ['addEventListener', 'removeEventListener']) globalThis[f] ??= () => {};
const W = '../custom_components/windowlit/www/windowlit/';
const { furniture, devices, ...flat } = JSON.parse(readFileSync(new URL(W + 'demo_homes/flat-two-levels.json', import.meta.url), 'utf8'));
const d = await drawn(flat), room = (id) => d.room.find((r) => r.id === id), UP = room('bedroom').y, [dx, dz] = room('bedroom').box;
const { moveMarker } = await import(W + 'fn/move-mark.js'), { movable } = await import(W + 'fn/move-list.js'), move = await import(W + 'fn/move-mode.js');
const view = move.storeyView || ((k) => k);   // without the view: the card as it is, as before
const thing = (x, z, y) => ({ type: 'armchair', nameLabel: 'x', x: x + dx, z: z + dz, y, aimDir: 0, m: [85, 85, 80], f: ['#ffffff', '#ffffff'] });
const box = (x, z, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1, 0.4)); m.position.set(x + dx, y + 0.5, z + dz); m.updateMatrixWorld(); return m; };
const drawnAt = flat.room.find((r) => r.id === 'bedroom').p, [mx, mz] = [0, 1].map((i) => [dx, dz][i] - Math.min(...drawnAt.map((q) => q[i])));   // the card moves a drawing to its own middle
const DEMO = Object.fromEntries(furniture.map(({ name, ...f }, i) => [`fm_demo${String(i).padStart(3, '0')}`, { y: 0, ...f, nameLabel: name, x: f.x + mx, z: f.z + mz }]));   // all that stands in the demo home; what has no height there stands on the ground floor
const home = async (storey, at = [2, 4]) => Object.assign(await lampHome(d), { _storey: storey, _controls: { target: new THREE.Vector3(at[0] + dx, 1, at[1] + dz) }, _itemsName: (n) => n,
  _fmStorage: { fm_down01: thing(2, 4, 0.04), fm_down02: thing(3, 4, 0.04), fm_up0001: thing(2, 4, UP + 0.04), fm_garden: thing(-20, 4, 0) } });
function rings(k, want = { furnishings: true }) {
  const m = moveMarker(view(k)); m.show(want); const o = k._scen.getObjectByName('flyttmark');
  const y = o ? Array.from({ length: m.count() }, (_, i) => o.geometry.getAttribute('position').getY(i)) : [], places = Object.fromEntries(m.places().map((p) => [p.id, p.n])), id = m.roomId(); m.show({}); return { y, places, id };
}
test('added furniture: rings and Rings in follow the chosen floor, and the garden is on every floor', async () => {
  const down = rings(await home(0)), up = rings(await home(1));
  assert.equal(down.y.length, 2); assert.ok(down.y.every((y) => y < UP)); assert.equal(down.id, 'living_room_kitchen'); assert.deepEqual(down.places, { '': 1, living_room_kitchen: 2 });
  assert.equal(up.y.length, 1); assert.ok(up.y[0] > UP); assert.equal(up.id, 'bedroom'); assert.deepEqual(up.places, { '': 1, bedroom: 1 });
  assert.equal(rings(await home(1, [-20, 4])).y.length, 1, 'the garden');
});
test('the demo home: every room with a ring is on the chosen floor, and the two floors together make the whole house', async () => {
  const count = async (storey) => { const p = rings(Object.assign(await home(storey), { _fmStorage: DEMO })).places; for (const id of Object.keys(p)) if (id && storey != null) assert.equal(room(id).storey || 0, storey, id); return Object.values(p).reduce((a, n) => a + n, 0); };
  const [all, low, high] = [await count(null), await count(0), await count(1)]; assert.equal(all, furniture.length); assert.ok(low > 0 && high > 0); assert.equal(low + high, all);
});
test('furniture that is part of the drawing: on its own floor, where it was moved to, and still hidden when somebody hid it', async () => {
  const cube = (n, y) => { const [x, z] = [(2 + dx) * 100, (4 + dz) * 100], p = []; for (const a of [-20, 20]) for (const b of [0, 80]) for (const c of [-20, 20]) p.push(x + a, y * 100 + b, z + c); return { n, d: [{ m: 'wood', p, i: [0, 1, 2] }] }; };
  const own = { ...d, object: [...d.object, cube('chest_low', 0.04), cube('chest_high', UP + 0.04)], furnishings: { chest_low: ['chest_low'], chest_high: ['chest_high'] } };
  const at = async (storey, _fmStorage) => rings(Object.assign(await home(storey), { _data: own, _fmStorage })).y.map((y) => y > UP);
  assert.deepEqual(await at(0, {}), [false]); assert.deepEqual(await at(1, {}), [true]);
  const moved = { chest_low: { x: 3 + dx, z: 4 + dz, y: UP + 0.04, aimDir: 0 } }; assert.deepEqual(await at(0, moved), []); assert.deepEqual(await at(1, moved), [true, true]);
  assert.deepEqual(await at(1, { chest_high: { hidden: true } }), []);
});
test('plants: a pot upstairs has its ring upstairs only', async () => {
  for (const [storey, up] of [[0, false], [1, true]]) {
    const k = Object.assign(await home(storey), { _plantOn: true, _plantMesh: new Map([['low', box(2, 4, 0.04)], ['high', box(3, 4, UP + 0.04)]]), _plantData: {} }), r = rings(k, { plants: true });
    assert.equal(r.y.length, 1); assert.equal(r.y[0] > UP + 0.5, up);
  }
});
test('the list Choose leaves out what is on another floor or hidden, and says the right room', async () => {
  const at = { a: { x: 2 + dx, y: 2, z: 4 + dz }, b: { x: 2 + dx, y: UP + 2, z: 4 + dz }, c: { x: 3 + dx, y: UP + 2, z: 4 + dz } };
  const k = Object.assign(await home(1), { _lampMove: true, _lampM: new Map([['a'], ['b'], ['c']]), _name: (n) => n, _finPlace: (_, id) => at[id], _isHidden: (_, id) => id === 'c' });
  assert.deepEqual(movable(view(k)).map((x) => [x.id, x.room]), [['b', 'Bedroom']]); k._storey = 0; assert.deepEqual(movable(view(k)).map((x) => [x.id, x.room]), [['a', 'Living room and kitchen']]);
});
test('no floor chosen, or only one floor: exactly the card itself, what is written lands on the card, and nothing saved is changed', async () => {
  const k = await home(null), v = view(k); k.whoAmI = function () { return this; };
  assert.equal(v._fmStorage, k._fmStorage); assert.equal(v._plantMesh, k._plantMesh); assert.equal(v.whoAmI(), k); v.mine = 1; assert.equal(k.mine, 1);
  k._storey = 1; const before = JSON.stringify(k._fmStorage); assert.equal(Object.keys(v._fmStorage).filter((id) => id.startsWith('fm_')).length, 2); assert.equal(JSON.stringify(k._fmStorage), before);
});
