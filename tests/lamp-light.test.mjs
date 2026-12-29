import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// In a home drawn in Windowlit every lamp comes from Home Assistant, after the first drawing. These tests use the card's own methods on a
// demo home: the lamps shall light the room, and nothing shall be made, doubled or left behind when they only turn on and off.
const elements = {}, W = '../custom_components/windowlit/www/windowlit/';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/');
globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get: (n) => elements[n], define: (n, t) => { elements[n] = t; } };
const ctx = new Proxy({}, { get: (_, k) => (k === 'createImageData' ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => ({ addColorStop() {} })), set: () => true });
globalThis.document ??= { createElement: () => ({ getContext: () => ctx, style: {} }) };
await import(W + 'windowlit-card.js');
const THREE = await import(W + 'three.module.min.js');
const { houseOutOfPlan } = await import(W + 'datasource/demo.js');
const { buildHouseEverything } = await import(W + 'fn/planbuild.js');
const Card = elements['windowlit-card'].prototype, LIVING = 'living_room_kitchen', CEILING = `light.demo_${LIVING}_ceiling`;

async function home(name = 'flat-2-rooms', positions = {}) {
  const { plan, deviceList } = houseOutOfPlan(JSON.parse(readFileSync(new URL(W + `demo_homes/${name}.json`, import.meta.url))), 'en');
  const data = await buildHouseEverything(plan), entities = {}, states = {};
  const add = ([id, , n, , area, state, attributes]) => { entities[id] = { entity_id: id, area_id: area }; states[id] = { state, attributes: { friendly_name: n, ...attributes } }; };
  deviceList.deviceList.forEach(add);
  for (const s of Object.values(states)) if (s.state === 'on') s.state = 'off';
  const k = Object.create(Card), scene = new THREE.Scene(), nothing = () => {};
  Object.assign(k, { _data: data, _hass: { entities, states, devices: {} }, _scen: scene, _room: data.room.map((r) => ({ ...r })), _allMat: [], _textures: [], _lamps: [], _outdoor: [],
    _meshPerName: {}, _armMesh: [], _point: Array.from({ length: 4 }, () => new THREE.PointLight()), _spot: [], _hemi: { intensity: 1 }, _night: 1, applied: 0,
    getAttribute: () => null, _isHidden: () => false, _stat: (e) => k._hass.states[e], _readOut: async (key) => (key === 'sg_lampor_pos' ? positions : {}), _updateChips: nothing, _drawNow: nothing,
    _slingNewer: nothing, _entOnCat: () => false, _lightMap: nothing });
  // the part of the card's own _apply that decides about the lamps
  k._apply = () => { k.applied++; for (const r of k._room) { r.strength = k._lightStrength(r.light); r.colour = 0xffffff; } k._hemi.intensity = 1; k._lampLight(k._hass.states, k._room.filter((r) => r.strength > 0)); };
  k._apply();                      // first drawing: no lamp from Home Assistant yet
  await k._newerLamps();
  return { k, add, set: (id, state, attributes = {}) => { states[id] = { state, attributes: { ...states[id].attributes, ...attributes } }; k._apply(); },
    refresh: async () => { k._hass = { ...k._hass, entities: { ...entities } }; await k._newerLamps(); }, entities, states };
}
test('a linked waste bin, grill or car is no lamp in the room, a linked lamp is', async () => {
  const { k, entities, refresh } = await home(), room = roomOf(k, LIVING);
  const at = { c0: { x: 0, z: 0 }, meshes: [] }, ids = ['calendar.bin', 'switch.grill', 'device_tracker.car', 'light.table'];
  for (const id of ids) entities[id] = { entity_id: id, area_id: LIVING };
  k._lampInit(); k._lampFm = ids.map((id) => [id, at]); k._lampM = new Map(); k._lampInit = () => {};
  await refresh();
  assert.deepEqual(ids.filter((id) => room.light.includes(id)), ['light.table']);
});
test('a lamp item is not counted once more in a room that is counted with its group, also a group in a group', async () => {
  const { k, states, refresh } = await home(), room = roomOf(k, LIVING), g = k._data.roomGroups.find((q) => q.room.includes(LIVING));
  states['light.all'] = { state: 'on', attributes: { entity_id: ['light.table', 'light.some'] } }; states['light.some'] = { state: 'on', attributes: { entity_id: ['light.shelf'] } };
  g.light.push('light.all'); room.light = [...room.light, 'light.all'];
  const at = { c0: { x: 0, z: 0 }, meshes: [] }, ids = ['light.table', 'light.shelf', 'light.alone'];
  for (const id of ids) { k._hass.entities[id] = { entity_id: id, area_id: LIVING }; states[id] = { state: 'off', attributes: {} }; k._data.hooks.lampObject['fm_' + id.slice(6)] = id; }
  k._lampInit(); k._lampFm = ids.map((id) => [id, at]); k._lampM = new Map(); k._lampInit = () => {};
  await refresh();
  assert.deepEqual(ids.filter((id) => room.light.includes(id)), ['light.alone']); assert.deepEqual(ids.filter((id) => g.light.includes(id)), ['light.alone']);
});
const of = (k, id) => (k._glowL || []).filter((G) => G.ent === id), lit = (k) => k._point.filter((p) => p.intensity > 0);
const count = (k) => { let n = 0; k._scen.traverse(() => n++); return [n, k._allMat.length, k._glowL.length, new Set(k._allMat).size]; };
const roomOf = (k, id) => k._room.find((r) => r.id === id);

// the card's own light map; without a Worker it is worked out directly, 100 ms after a change
async function withMap(k) { const { LightMap } = await import(W + 'fn/light-map.js'); k.getAttribute = (n) => (n === 'data-design' ? '2' : null); k.setAttribute = () => {}; k._lightOwn = {}; k._level = { point: 4 }; k._ljk = new LightMap(k); k._apply(); await settle(k); }
const settle = () => new Promise((ok) => setTimeout(ok, 160));
// the red part only: a dark floor has a faint blue tint of its own
function floorLight(k, [x1, z1, x2, z2]) {
  const m = k._ljk.mesh.indoor, M = k._ljk._maps && k._ljk._maps.indoor; if (!m || !M || !m.visible) return 0;
  const d = m.material.map.image.data; let sum = 0, n = 0;
  for (let j = 0; j < M.nz; j++) for (let i = 0; i < M.nx; i++) { const x = M.x0 + (i + 0.5) * M.step, z = M.z0 + (j + 0.5) * M.step; if (x > x1 && x < x2 && z > z1 && z < z2) { const q = (j * M.nx + i) * 4; sum += d[q]; n++; } }
  return Math.round(sum / n);
}

test('a lit lamp lights its room in a drawn home, and an unlit one does not', async () => {
  const { k, set } = await home();
  assert.equal(lit(k).length, 0); assert.equal(roomOf(k, LIVING).strength, 0);
  set(CEILING, 'on', { brightness: 255 });
  assert.equal(of(k, CEILING).length, 1); assert.equal(lit(k).length, 1);
  const p = lit(k)[0].position, b = roomOf(k, LIVING).box;
  assert.ok(p.x > b[0] && p.x < b[2] && p.z > b[1] && p.z < b[3], 'the light is in the living room');
  assert.ok(roomOf(k, LIVING).strength > 0, 'floor and windows of the room take the light too');
  assert.equal(roomOf(k, 'bedroom').strength, 0);
  assert.ok(of(k, CEILING)[0].pool.visible);
  set(CEILING, 'off'); assert.equal(lit(k).length, 0); assert.equal(of(k, CEILING)[0].pool.visible, false);
});

test('turning on and off makes nothing new and keeps the list', async () => {
  const { k, set } = await home(); set(CEILING, 'on'); set(CEILING, 'off');
  const list = k._glowL, before = count(k);
  for (let i = 0; i < 50; i++) set(CEILING, i % 2 ? 'off' : 'on', { brightness: 5 * i });
  assert.equal(k._glowL, list); assert.deepEqual(count(k), before);
});

test('lamps read again, added and removed: no doubles and nothing left behind', async () => {
  const { k, add, set, refresh, entities, states } = await home();
  for (const id of Object.keys(states)) if (id.startsWith('light.')) states[id].state = 'on';
  k._apply(); const before = count(k), gone = [];
  for (const G of k._glowL) { G.halo.material.addEventListener('dispose', () => gone.push(G)); }
  for (let i = 0; i < 5; i++) await refresh();
  assert.deepEqual(count(k), before); assert.equal(gone.length, before[2]);
  assert.equal(new Set(k._glowL.map((G) => G.ent)).size, k._glowL.length);
  add(['light.new', '', 'Bedroom table lamp', '', 'bedroom', 'on', {}]); await refresh();
  assert.equal(of(k, 'light.new').length, 1); assert.ok(roomOf(k, 'bedroom').light.includes('light.new'));
  delete entities['light.new']; await refresh();
  assert.equal(of(k, 'light.new').length, 0); assert.deepEqual(count(k), before); assert.ok(!roomOf(k, 'bedroom').light.includes('light.new'));
  assert.deepEqual(k._data.room.find((r) => r.id === 'bedroom').light, [], 'the saved model is not touched');
  set(CEILING, 'off'); assert.deepEqual(count(k), before);
});

test('a moved lamp takes its light along, once', async () => {
  const { k, set } = await home(); set(CEILING, 'on', { brightness: 255 });
  const list = k._glowL, n = k.applied, r = roomOf(k, LIVING).box, x = r[0] + 0.7, z = r[1] + 0.7;
  k._lampGround = () => {}; k._lampY = () => null;
  for (let i = 0; i < 30; i++) k._lampAssign(CEILING, x + i / 1000, z);
  k._lampAssign(CEILING, x, z);
  await new Promise((ok) => setTimeout(ok, 250));
  assert.equal(k.applied, n + 1); assert.equal(k._glowL, list);
  assert.deepEqual([lit(k)[0].position.x, lit(k)[0].position.z].map((v) => +v.toFixed(3)), [x, z].map((v) => +v.toFixed(3)));
});

test('a new shape changes what the lamp needs: from ceiling light to table lamp the pool on the floor goes', async () => {
  const { k, set } = await home(); set(CEILING, 'on');
  const G = of(k, CEILING)[0], n = count(k); assert.ok(G.pool);
  G.L.c0.y = 0.6; k._apply();
  assert.equal(of(k, CEILING).length, 1); assert.equal(of(k, CEILING)[0].pool, null); assert.equal(G.pool.parent, null);
  assert.deepEqual(count(k).slice(0, 2), [n[0] - 1, n[1] - 1]);
});

test('on the upper floor the light is on that floor', async () => {
  const { k, set } = await home('flat-two-levels'), id = 'light.demo_bedroom_ceiling', y = k._data.room.find((r) => r.id === 'bedroom').y;
  assert.ok(y > 2); set(id, 'on'); const G = of(k, id)[0];
  assert.ok(Math.abs(G.pool.position.y - y) < 0.1); assert.ok(lit(k)[0].position.y > y + 1);
});

// The few strongest lamps get a real light each; the map paints the floor for the rest, and the spill of the strong ones in other rooms.
test('with the real light map every lit room gets light, from a real light or from the map, and a dark home stays dark', async () => {
  const { k, states } = await home('villa-1-storey'); delete k._lightMap; await withMap(k);
  const map = () => Object.fromEntries(k._room.map((r) => [r.id, floorLight(k, r.box)]));
  const real = () => new Set(k._room.filter((r) => lit(k).some(({ position: p }) => p.x > r.box[0] && p.x < r.box[2] && p.z > r.box[1] && p.z < r.box[3])).map((r) => r.id));
  const all = async (state) => { for (const id of Object.keys(states)) if (id.startsWith('light.')) states[id].state = state; k._apply(); await settle(); };
  const dark = (m) => Object.values(m).every((v) => v === 0);
  assert.ok(dark(map())); assert.equal(real().size, 0);
  await all('on'); const m = map(), p = real(), rooms = k._room.filter((r) => r.light.length);
  if (process.env.SHOW) console.log(JSON.stringify({ map: m, real: [...p] }));
  assert.ok(rooms.length > p.size, 'more rooms than real lights');
  for (const r of rooms) assert.ok(p.has(r.id) || m[r.id] > 10, `${r.id} ${m[r.id]}`);
  await all('off'); assert.ok(dark(map())); assert.equal(real().size, 0);
});

test('every lamp of a room is listed, so the quick card pictures need no list of their own', async () => {
  for (const name of ['flat-2-rooms', 'flat-two-levels', 'villa-1-storey', 'show-home']) {
    const { k } = await home(name), listed = new Set(k._glowL.map((G) => G.ent)), lamps = k._data.roomGroups.flatMap((g) => g.light);
    assert.ok(lamps.length > 3); assert.deepEqual(lamps.filter((e) => !listed.has(e)), [], name);
    for (const g of k._data.roomGroups) assert.deepEqual([...new Set(g.room.flatMap((id) => roomOf(k, id).light))].sort(), [...g.light].sort(), name);
  }
});

test('an up and down light 1.4 m from the ground it lights keeps the porch lit, without the spot on the ground', async () => {
  const { k, set } = await home(), e = 'light.porch', pts = new THREE.Group(), blob = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial());
  blob.position.set(5.2, -0.1, 9.1); pts.add(blob); k._hass.states[e] = { state: 'off', attributes: {} };
  k._outdoor = [{ ent: [e], style: 'sheen', pts, p: [[5.2, 0, 9.1]] }];
  const at = (far) => { const meshes = [0, 0.1].map((y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1)); m.name = 'armatur_uppner_porch'; m.position.set(6.1, 1.6 + y, 8); k._scen.add(m); return m; });
    k._upDownwardScen = null; k._lampInit(); k._lampM.set(e, { c0: new THREE.Vector3(5.2, 0, 9.1), outdoor: k._outdoor[0], simple: true, meshes, arm: meshes.map((m) => ({ m, far })) }); set(e, 'on', { brightness: 255 }); return lit(k).some((p) => Math.abs(p.position.x - 5.2) < 0.01 && Math.abs(p.position.z - 9.1) < 0.01); };
  assert.equal(at(true), true); assert.equal(k._outdoor[0].fixture, true, 'the spot on the ground is hidden');
  assert.equal(at(false), false, 'a fixture that hangs where its light is gives the light itself');
});

test('a dark floor gives back less of the light than pale parquet, and each room keeps its own floor', async () => {
  const { floorShare } = await import(W + 'fn/floor-share.js');
  const sq = (x1, x2, y = 0) => ({ p: [x1, y, 0, x2, y, 0, x2, y, 100, x1, y, 100], i: [0, 1, 2, 0, 2, 3] });
  const data = { material: { floor: { c: '#dcbd90' }, floor_slate: { c: '#2e2b2a' }, joint: { c: '#ffffff' }, glass: { c: '#000000', o: 0.3 } },
    object: [{ n: 'golv_a', d: [{ m: 'floor', ...sq(0, 100) }] }, { n: 'golv_b', d: [{ m: 'floor_slate', ...sq(100, 200) }] }, { n: 'golv_b_fog', d: [{ m: 'joint', ...sq(100, 200, 1) }] },
      { n: 'golv_skydd', d: [{ m: 'glass', ...sq(0, 100, 1) }] }, { n: 'golv_plan2', d: [{ m: 'floor_slate', ...sq(0, 100, 270) }] }] };
  const s = floorShare(data, { x0: 0, z0: 0, step: 0.1, nx: 30, nz: 10 }, 0), at = (i) => [...s.slice((5 * 30 + i) * 3, (5 * 30 + i) * 3 + 3)].map((v) => +v.toFixed(2));
  assert.deepEqual(at(5), [1, 1, 1], 'parquet as before, whatever lies on it or a storey above');
  assert.deepEqual(at(15), [0.3, 0.33, 0.42], 'slate in its own grey, not its joints');
  assert.deepEqual(at(25), [1, 1, 1], 'no floor known: as before');
  data.object.push({ n: 'matta_b', d: [{ m: 'floor', ...sq(100, 200, 2) }] }, { n: 'table_b', d: [{ m: 'floor_slate', ...sq(100, 200, 70) }] });
  assert.equal(floorShare(data, { x0: 0, z0: 0, step: 0.1, nx: 30, nz: 10 }, 0)[(5 * 30 + 15) * 3], 1, 'a pale rug on slate is lit like a pale floor, the table above it does not count');
});
test('a dark floor keeps its colour by day, and is readable when it is lit at night', async () => {
  const { share } = await import(W + 'fn/floor-share.js'); const slate = share('#2e2b2a', 0), night = share('#2e2b2a', 1);
  assert.ok(slate.every((v) => v < 0.3) && Math.abs(Math.max(...night) - 0.42) < 1e-9, 'slate');
  const lit = night.map((v, i) => v * [0xdc, 0xbd, 0x90][i]); assert.ok(Math.max(...lit) - Math.min(...lit) < 8, 'slate is grey in the evening too, not brown'); assert.deepEqual(share('#2e2b2a'), night, 'the light map is as before'); assert.deepEqual(share('#dcbd90', 0), [1, 1, 1], 'pale parquet is the same');
});

test('in the dark Sketch every floor is the same paper: the light sheet is made again without the colour of the floor, and with it when the theme is left', async () => {
  const { LightMap } = await import(W + 'fn/light-map.js'), k = { _data: { object: [], material: {} }, _lightShadow: false }, m = new LightMap(k), sent = []; m.w = { postMessage: (j) => sent.push(j) };
  const ask = async () => { m.update([{ f: 1, c: [1, 0.6, 0.3], p: [[1, 0.1, 1]] }], [[0, 0, 3, 3]], 0, 1); await new Promise((r) => setTimeout(r, 130)); };
  await ask(); k._lookIs = { glazes: true }; await ask(); await ask(); k._lookIs = null; await ask(); assert.deepEqual(sent.map((j) => !!j.maps[0].back), [true, false, true]);
});

test('only the lamps of the floor that is shown light the picture', async () => {
  const { k, states } = await home('flat-two-levels'), storeyOf = (q) => (q.L ? q.L.storey ?? k._lampBase(q.L).storey : q.room ? q.storey : null);
  for (const [id, s] of Object.entries(states)) if (id.startsWith('light.')) s.state = 'on';
  let known; k.getAttribute = () => '2'; k._lightMap = (st, q) => { known = q; };
  const floors = () => { k._apply(); return [...new Set(known.filter((q) => !q.outdoor).map(storeyOf).filter((s) => s != null))].sort(); };
  assert.deepEqual(floors(), [0, 1], 'from outside every lamp counts');
  k._displayMode = 1; k._storeys = { apart: null }; assert.deepEqual(floors(), [0], 'from inside the floor above lies with the roof');
  k._storey = 1; assert.deepEqual(floors(), [1]); k._storey = 0; assert.deepEqual(floors(), [0]);
  k._storey = null; k._storeys.apart = { storeyOnly: false }; assert.deepEqual(floors(), [0, 1], 'the floors apart are all seen');
  k._storeys.apart = null; k._gaOn = true; assert.deepEqual(floors(), [0, 1], 'on a walk one goes from floor to floor');
});
