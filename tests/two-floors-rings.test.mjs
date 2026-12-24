/* Move mode in a home on two floors: the rings, the list of rooms and the list of things show the chosen floor only. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { THREE, drawn, lampHome } from './lamp-home.mjs';
for (const f of ['addEventListener', 'removeEventListener']) globalThis[f] ??= () => {};
const W = '../custom_components/windowlit/www/windowlit/';
const { furniture, devices, ...flat } = JSON.parse(readFileSync(new URL(W + 'demo_homes/flat-two-levels.json', import.meta.url), 'utf8')), d = await drawn(flat), room = (id) => d.room.find((r) => r.id === id), UP = room('bedroom').y, [dx, dz] = room('bedroom').box;
const { moveMarker } = await import(W + 'fn/move-mark.js'), { movable } = await import(W + 'fn/move-list.js');
const thing = (x, z, y) => ({ type: 'armchair', nameLabel: 'x', x: x + dx, z: z + dz, y, aimDir: 0, m: [85, 85, 80], f: ['#ffffff', '#ffffff'] });
async function rings(storey, at = [2, 4]) {
  const k = Object.assign(await lampHome(d), { _storey: storey, _fmStorage: { fm_down01: thing(2, 4, 0.04), fm_down02: thing(3, 4, 0.04), fm_up0001: thing(2, 4, UP + 0.04), fm_garden: thing(-20, 4, 0) }, _controls: { target: new THREE.Vector3(at[0] + dx, 1, at[1] + dz) }, _itemsName: (n) => n });
  const m = moveMarker(k); m.show({ furnishings: true }); const o = k._scen.getObjectByName('flyttmark'), y = o ? Array.from({ length: m.count() }, (_, i) => o.geometry.getAttribute('position').getY(i)) : [], places = Object.fromEntries(m.places().map((p) => [p.id, p.n])), id = m.roomId(); m.show({}); return { y, places, id };
}
test('the rings are those of the chosen floor, and of the lowest when the whole house is shown', async () => {
  for (const [storey, count, up, id] of [[null, 2, false, 'living_room_kitchen'], [0, 2, false, 'living_room_kitchen'], [1, 1, true, 'bedroom']]) {
    const r = await rings(storey); assert.equal(r.y.length, count, String(storey)); assert.ok(r.y.every((y) => (y > UP) === up)); assert.equal(r.id, id);
  }
});
test('the list of rooms counts the things of the chosen floor, and the garden is always there', async () => {
  assert.deepEqual((await rings(1)).places, { '': 1, bedroom: 1 }); assert.deepEqual((await rings(0)).places, { '': 1, living_room_kitchen: 2 }); assert.deepEqual((await rings(null)).places, { '': 1, bedroom: 1, living_room_kitchen: 2 });
  assert.equal((await rings(1, [-20, 4])).y.length, 1, 'the garden');
});
test('the list of lamps names the room on the right floor and leaves out the floor that is not shown', () => {
  const at = { a: { x: 2 + dx, y: 2, z: 4 + dz }, b: { x: 2 + dx, y: UP + 2, z: 4 + dz } }, { _roomAt } = customElements.get('windowlit-card').prototype, k = { _data: d, _roomAt, _lampMove: true, _lampM: new Map([['a'], ['b']]), _name: (n) => n, _finPlace: (_, id) => at[id] };
  assert.deepEqual(movable(k).map((x) => x.room), ['Living room and kitchen', 'Bedroom']); k._storey = 1; assert.deepEqual(movable(k).map((x) => x.id), ['b']);
});
test('a sensor on the ceiling, the wall and the floor belongs to its own floor: the saved height says which, and a dragged one comes to the floor that is shown', async () => {
  const { putAt } = await import(W + 'fn/sensor-places.js'), k = await lampHome(d), y = (p, snap = false) => putAt(k, 'motion', p, 2 + dx, 4 + dz, snap, 1).y; k._isItems = () => true;
  for (const storey of [null, 0, 1]) {
    k._storey = storey; const near = (a, b) => assert.ok(Math.abs(a - b) < 0.13, `${storey}: ${a}, expected ${b}`);
    for (const [base, h] of [[0, 1], [UP, UP + 1]]) { near(y({ modeKey: 'roof', h }), base + 2.48); near(y({ modeKey: 'floor', h }), base + 0.12); near(y({ modeKey: 'auto', h }), base + 0.14); assert.equal(y({ modeKey: 'wall', h }), h); }
    if (storey != null) near(y({ modeKey: 'floor', h: 1 }, true), storey * UP + 0.12);
  }
});
