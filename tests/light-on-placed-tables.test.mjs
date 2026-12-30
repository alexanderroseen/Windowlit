// A table that is placed, copied, moved or hidden in Furnish gives the same light as one in the drawing (BORD-LAGER).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.self ??= globalThis;
const root = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url), load = (n) => import(new URL(n, root));
const P = await load('planbuild.js'), K = await load('kit.js'), M = await load('light-map.js'); await K.types(async (p) => JSON.parse(readFileSync(new URL(p, root), 'utf8')));
const C = [[0, 0], [6, 0], [6, 5], [0, 5]], plan = P.normPlan({ v: 1, use: true, wallList: C.map((a, i) => ({ id: 'v' + i, a, b: C[(i + 1) % 4], t: 0.2 })), room: [{ id: 'r1', nameLabel: 'Room', p: C }], openings: [] }), { dx, dz } = P.planMode(plan);
const T = { type: 'diningTable', nameLabel: 'Table', x: 2 + dx, y: 0, z: 2 + dz, m: [160, 90, 74], aimDir: 0, f: ['#aa8866'] }, FAR = { ...T, x: 3 + dx, z: 3 + dz, aimDir: 90 };
const house = (items) => P.buildHouseEverything(structuredClone({ ...plan, items })), bare = await house({}), drawn = await house({ fm_aaaa1: T });
function light(d, layer, items) {
  const r = d.room[0].box, k = { id: 'indoor', x0: r[0], z0: r[1], y: 0, step: 0.1, nx: Math.ceil((r[2] - r[0]) * 10), nz: Math.ceil((r[3] - r[1]) * 10), mask: [r] }, got = M.receivers(d, k, 0, layer, items);
  const o = M.tally({ maps: [{ ...k, walls: got.walls, desk: got.desk, occ: M.obstacleMap(d, k, 0) }], light: [{ p: [[3.5 + dx, 2.2, 2 + dz]], rad: 6, c: [1, 0.8, 0.5], f: 1, outdoor: false }] })[0]; return { top: got.desk ? got.desk.filter(Boolean).length : 0, floor: [...o.image], upper: o.upper && [...o.upper] };
}
const on = (h, layer) => light(K.layerOn(h, layer).d, layer, { fm_aaaa1: T });
test('the same table in the drawing and in Furnish: the same light on the top and the same shadow under it', () => {
  const a = light(drawn); assert.equal(a.top, 160); assert.ok(a.upper.some(Boolean)); assert.deepEqual(on(bare, { fm_bbbb1: T }), a);
});
test('moved, hidden, and a copy of it, also when the first is hidden', async () => {
  assert.deepEqual(on(drawn, { item_aaaa1: { x: FAR.x, y: 0, z: FAR.z, aimDir: 90 } }), light(await house({ fm_aaaa1: FAR }))); assert.deepEqual(on(drawn, { item_aaaa1: { hidden: true } }), light(bare));
  assert.deepEqual(on(drawn, { item_aaaa1: { hidden: true }, fm_cccc1: { copyOf: 'item_aaaa1', nameLabel: 'Copy', x: T.x, y: 0, z: T.z, aimDir: 0 } }), light(drawn));
  assert.equal(on(drawn, { fm_cccc1: { copyOf: 'item_aaaa1', nameLabel: 'Copy', x: T.x + 1.8, y: 0, z: T.z + 1.8, aimDir: 0 } }).top, 320);
});
test('counted again when the house is built again with other things, and only then', async () => {
  const layer = { fm_bbbb1: T }, k = { _data: bare, _fmStorage: {}, _lightShadow: true, getAttribute: () => null, setAttribute() {} }, m = new M.LightMap(k), sent = []; m.w = { postMessage: (x) => sent.push(x) };
  const L = [{ p: [[3.5 + dx, 2.2, 2 + dz]], rad: 6, c: [1, 0.8, 0.5], f: 1, outdoor: false }], ask = async () => { m.update(L, [bare.room[0].box], 0, 1); await new Promise((ok) => setTimeout(ok, 130)); return sent.length; };
  assert.equal(await ask(), 1); assert.equal(await ask(), 1, 'nothing has changed'); assert.ok(!sent[0].maps[0].desk);
  k._fmStorage = layer; k._data = K.layerOn(bare, layer).d; assert.equal(await ask(), 2, 'the same lamps, but a table'); assert.ok(sent[1].maps[0].desk.some(Boolean)); const was = m._receivers;
  L[0] = { ...L[0], f: 0.5 }; assert.equal(await ask(), 3); assert.equal(m._receivers, was, 'another lamp does not read the tables again');
});
