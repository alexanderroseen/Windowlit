/* A home on two floors: every lamp, piece of furniture and step belongs to the room on its own floor, at the height of that room. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { THREE, TYPES, drawn, lampHome } from './lamp-home.mjs';

const W = '../custom_components/windowlit/www/windowlit/';
const home = (n) => { const { furniture, devices, ...plan } = JSON.parse(readFileSync(new URL(W + `demo_homes/${n}.json`, import.meta.url), 'utf8')); return plan; };
const flat = home('flat-two-levels'), d = await drawn(flat), R = Object.fromEntries(d.room.map((r) => [r.id, r]));
const dx = R.living_room_kitchen.box[0], dz = R.living_room_kitchen.box[1], UP = R.bedroom.y;
const { surfaceUnder } = await import(W + 'fn/placement.js'), V = await import(W + 'fn/walk.js'), items = (await import(W + 'fn/furnish-module.js')).default;
const near = (a, b, why, off = 0.06) => assert.ok(Math.abs(a - b) <= off, `${why}: ${a}, expected ${b}`);
const card = async (o = {}, data = d) => Object.assign(await lampHome(data, o.home), o.card);
const quiet = { _undoStep() {}, _showLamp() {}, _lampSave() {}, _finShow() {} };

test('a point belongs to the room on its own floor', async () => {
  const k = await card(), at = (x, z, ...y) => (k._roomAt(x + dx, z + dz, ...y) || {}).id;
  assert.equal(at(2, 4, 0.8), 'living_room_kitchen'); assert.equal(at(2, 4, UP + 0.5), 'bedroom'); assert.equal(at(2, 4, 2.4), 'living_room_kitchen', 'under the ceiling');
  assert.equal(at(6, 1, UP + 1), 'stairs_1'); assert.equal(at(3, 6.8, UP + 0.1), 'balcony'); assert.equal(at(2, 4), 'living_room_kitchen', 'nothing chosen: the lowest'); assert.equal(at(-9, 0, 1), undefined);
  k._storey = 1; assert.equal(at(2, 4), 'bedroom'); assert.equal(at(6, 1), 'stairs_1'); assert.equal(at(2, 4, 0.8), 'living_room_kitchen', 'a height goes before the chosen floor');
});
test('where the boxes of two rooms overlap the outline decides, whatever the order of the rooms', async () => {
  for (const turn of [false, true]) {
    const k = await card({}, { ...d, room: turn ? [...d.room].reverse() : d.room }); const at = (x, z, y) => k._roomAt(x + dx, z + dz, y).id;
    for (const [y, stairs, big] of [[1, 'stairs_0', 'living_room_kitchen'], [UP + 1, 'stairs_1', 'bedroom']]) { assert.equal(at(6, 1, y), stairs); assert.equal(at(6, 4, y), big); assert.equal(at(2, 1, y), big); }
  }
});
test('the floor chosen beside the picture is the one that is worked on, and the whole house is no floor', async () => {
  const { Storeys } = await import(W + 'fn/floors.js'), k = await card(), S = Object.assign(Object.create(Storeys.prototype), { k, selected: -1, relocated: [], html_: '', clip: { update() {}, clear() {} }, update() {} });
  Object.assign(k, { _roof: new THREE.Group(), _withoutMotion: () => true, _fly() {}, _controls: { target: new THREE.Vector3() }, _cam: { position: new THREE.Vector3() } });
  S.choose(1); assert.equal(k._roomAt(2 + dx, 4 + dz).id, 'bedroom'); S.choose(1); assert.equal(k._roomAt(2 + dx, 4 + dz).id, 'living_room_kitchen');
});
test('what is put down upstairs lands on that floor, also when the floor is lifted off with the roof', async () => {
  const k = await card({ card: { _heldStorey: () => 1 } }), under = (more) => surfaceUnder(k, 2 + dx, 4 + dz, more);
  near(under({ floor: true }).y, UP + 0.04, 'upstairs', 0.001); assert.equal(under({ floor: true }).turnedOn, R.bedroom.floor);
  k._roof = new THREE.Group(); for (const m of k._pickGoal) if (m.name === R.bedroom.floor) { k._roof.add(m); k._roof.position.y = 9; } k._roof.updateMatrixWorld(true); k._ytGoalL = null;
  near(under().y, UP + 0.04, 'lifted off', 0.001); near(under({ y: 0.5 }).y, 0.04, 'a thing downstairs stays there', 0.001);
  k._heldStorey = null; for (const s of [null, 0, 1]) { k._storey = s; near(under().y, 0.04, 'what is saved does not move when another floor is shown', 0.001); near(under({ y: UP + 1 }).y, UP + 0.04, 'with a height', 0.001); }
});

const roomLamp = (id) => ({ [`light.${id}`]: { entity_id: `light.${id}`, area_id: id, name: `${id} ceiling` } }), where = (L) => L.c0.y + L.meshes[0].position.y;
const withAreas = await drawn({ ...flat, room: flat.room.map((r) => ({ ...r, area_id: r.id, ...(r.id === 'bedroom' ? { ceilHeight: 2.3 } : r.id === 'stairs_1' ? { ceilHeight: 3.1 } : {}) })) });
test('a ceiling lamp follows the ceiling of the room it is dragged to, and stays on its floor', async () => {
  const k = await card({ home: { entities: roomLamp('bedroom') } }, withAreas), L = k._newerL['light.bedroom'], top = () => L.ymax0 + L.meshes[0].position.y; Object.assign(k, quiet);
  assert.equal(L.modeKey, 'roof'); const gap = UP + 2.3 - top(); k._lampAssign('light.bedroom', 6 + dx, 1 + dz); near(UP + 3.1 - top(), gap, 'the higher ceiling', 0.001);
  k._lampAssign('light.bedroom', 40, 40); k._lampAssign('light.bedroom', 2 + dx, 4 + dz); near(UP + 2.3 - top(), gap, 'back again, past the garden', 0.001);
});
test('a lamp without a room comes to the floor that is shown', async () => {
  const k = await card({ home: { entities: { 'light.loose': { entity_id: 'light.loose', name: 'Loose ceiling' } } } }), L = k._newerL['light.loose']; Object.assign(k, quiet, { _storey: 1 });
  assert.ok(L.waits); k._lampAssign('light.loose', 2 + dx, 4 + dz); assert.ok(where(L) > UP + 1.9 && where(L) < UP + 2.5, String(where(L))); assert.equal(k._roomAt(2 + dx, 4 + dz, where(L)).id, 'bedroom');
});
test('the height of a wall lamp is counted from the floor of its room, on the panel and when it is typed in', async () => {
  const k = await card({ home: { entities: roomLamp('bedroom') } }, withAreas), L = k._newerL['light.bedroom']; k._lampSelected = 'light.bedroom';
  Object.assign(k, quiet, { shadowRoot: { querySelector: () => ({}) }, _panel: { querySelector: (s) => (s === '[data-lhojd]' ? { value: '160' } : null) } }); L.modeKey = 'wall'; k._lampAssignHeight();
  near(where(L), UP + 1.6, 'typed in', 0.001); assert.match(k._lampModeHtml(L), /value="160"/); assert.match(k._lampPlace('light.bedroom'), /1\.60 m/);
});
test('a lamp that is saved stays where it was saved, on both floors, whatever is shown', async () => {
  const saved = { 'light.bedroom': [2 + dx, 4 + dz, { modeKey: 'roof', h: 4.71 }], 'light.living_room_kitchen': [1 + dx, 3 + dz, { modeKey: 'wall', h: 1.55 }], 'light.stairs_1': [2.4 + dx, 3 + dz] }, before = JSON.stringify(saved);
  for (const storey of [null, 0, 1]) {
    const k = await card({ home: { entities: { ...roomLamp('bedroom'), ...roomLamp('living_room_kitchen'), ...roomLamp('stairs_1') } } }, withAreas); const own = where(k._newerL['light.stairs_1']);
    k._storey = storey; k._readOut = async (key) => (key === 'sg_lampor_pos' ? saved : {}); await k._lampRead(); await k._lampRead();
    near(where(k._newerL['light.bedroom']), 4.71, 'ceiling', 1e-9); near(where(k._newerL['light.living_room_kitchen']), 1.55, 'wall', 1e-9); near(where(k._newerL['light.stairs_1']), own, 'saved without a height', 1e-9);
  }
  assert.equal(JSON.stringify(saved), before);
});
test('only the lamps of the chosen floor can be picked up', async () => {
  const k = await card({ home: { entities: { ...roomLamp('bedroom'), ...roomLamp('living_room_kitchen') } } }, withAreas), on = () => ['bedroom', 'living_room_kitchen'].filter((id) => k._lampOnStorey(k._newerL[`light.${id}`]));
  assert.deepEqual(on(), ['bedroom', 'living_room_kitchen']); k._storey = 1; assert.deepEqual(on(), ['bedroom']); k._storey = 0; assert.deepEqual(on(), ['living_room_kitchen']);
});

/* The furnishing module on a card without a picture: what decides the floor and the height. */
async function furnishing(storey, data = d) {
  const k = await card({ card: { _storey: storey, _controls: { target: new THREE.Vector3(2 + dx, 1, 4 + dz) }, _collisionText: () => '', _itemsName: (n) => n } }, data), nothing = () => {};
  const m = Object.assign(Object.create(items), { k, held: new WeakMap(), turnedOn: true, layer: () => ({}), draw: nothing, notify: nothing, showRatio: nothing, clearRatio: nothing, furnish: { begin: nothing } }); k._heldStorey = () => m.heldStorey(); return { k, m };
}
test('a new piece of furniture stands on the floor that is shown, and what hangs hangs from the ceiling of its room', async () => {
  for (const [storey, y] of [[null, 0], [0, 0], [1, UP]]) {
    const { m } = await furnishing(storey); m.fresh({ type: 'armchair', f: null }); near(m.draft.y, y + 0.04, `armchair ${storey}`, 0.001); assert.match(m.placeText(), storey ? /Bedroom/ : /Living room/);
    m.fresh({ type: 'wallCabinet', f: null }); near(m.draft.y, y + 0.04 + TYPES.wallCabinet.up / 100, `wall cabinet ${storey}`, 0.001);
  }
});
test('a piece of furniture keeps its floor while it is dragged, also over the garden and with another floor shown', async () => {
  for (const storey of [null, 0, 1]) for (const [y, at] of [[UP + 0.04, UP + 0.04], [0.04, 0.04]]) {
    const { m } = await furnishing(storey); m.draft = { id: 'fm_a1', fresh: false, type: 'armchair', nameLabel: 'A', x: 2 + dx, z: 4 + dz, y, aimDir: 0, m: [85, 85, 80], f: ['#fff', '#fff'], link: '' };
    m.heldStorey(); for (const [x, z] of [[3, 4], [40, 40], [1, 3]]) { Object.assign(m.draft, { x: x + dx, z: z + dz }); m.land(true); } near(m.draft.y, at, `${storey} ${y}`, 0.001);
  }
});
test('a copy lands on the floor of the original', async () => {
  const { m, k } = await furnishing(1); Object.assign(k, { _objBox: () => new Map(), _plotItem: () => false }); m.busy = () => false; m.cancel = () => { m.draft = null; };
  m.clipboard = { id: 'fm_a1', type: 'armchair', nameLabel: 'A', m: [85, 85, 80], f: ['#fff', '#fff'], aimDir: 0, link: '', x: 2 + dx, z: 4 + dz, y: UP + 0.04, b: 0.85, d: 0.85, lampItem: {} }; m.paste(); near(m.draft.y, UP + 0.04, 'the copy', 0.001);
});

/* The flat has a stairwell without a stair and without doors: put them in. */
const door = (wall, storey) => ({ id: `d${storey}`, wall, type: 'door', pos: 1, width: 0.9 });
const stair = (type, x, z, aimDir, m) => ({ fm_stair1: { type, nameLabel: 'Stairs', x: x + dx, z: z + dz, y: 0, aimDir, m, f: ['#e2dbce', '#665443'] } });
const KINDS = { stairs: stair('stairs', 1.2, 3.6, 0, [90, 300, 280]), stairPost: stair('stairPost', 1.6, 3.6, 0, [200, 260, 280]), returnStairs: stair('returnStairs', 1.6, 3.6, 0, [190, 260, 280]) };
async function walk(list) {
  const q = await drawn({ ...flat, openings: [...flat.openings, door('iu_0', 0), door('iu_1', 1)], ...(list ? { items: list } : {}) }), N = V.buildNetwork(q, V.limits(q));
  const cell = (x, z, s) => V.nearestFree(N, x + dx, z + dz, [x + dx - 0.4, z + dz - 0.4, x + dx + 0.4, z + dz + 0.4], s); return { q, N, down: cell(4.2, 4.5, 0), up: cell(4.2, 4.5, 1), cell };
}
test('a stair of every kind leads up and down, one step at a time', async () => {
  for (const [kind, list] of Object.entries(KINDS)) {
    const { N, down, up } = await walk(list); assert.ok(down >= 0 && up >= N.P, kind); assert.ok(V.reachable(N, down)[up] && V.reachable(N, up)[down], kind);
    for (const [a, b] of [[down, up], [up, down]]) { const l = V.road(N, a, b); assert.ok(l, kind); for (let i = 1; i < l.length; i++) assert.ok(Math.abs(N.floor[l[i]] - N.floor[l[i - 1]]) <= 0.5, `${kind}: a jump of ${N.floor[l[i]] - N.floor[l[i - 1]]}`); }
  }
});
test('without a stair nobody comes upstairs, and nobody walks through the floor or over the edge of the opening', async () => {
  const { N, down, up } = await walk(null); assert.equal(V.reachable(N, down)[up], 0);
  const s = await walk(KINDS.stairs), A = V.reachable(s.N, s.down); for (let k = 0; k < s.N.P; k++) if (A[s.N.P + k] && !A[k]) assert.ok(s.N.floor[s.N.P + k] > 0, 'on a floor');
  const low = s.cell(1.2, 4.9, 1); assert.ok(low < 0 || Math.abs(s.N.floor[low] - UP) < 0.1 || s.N.up[low - s.N.P], 'the low end of the opening is a step or a floor');
});
test('Walk around climbs the stair by itself and with the keys, and says which room it is in', async () => {
  const { q, N, down } = await walk(KINDS.stairs), k = await card({}, q), G = Object.assign(Object.create(V.default), { k, network: N, yaw: 0, camera() {}, roomCheck() {} });
  const mid = (c) => [(c % N.W + 0.5) * 0.1 + N.gx0, (Math.floor((c % N.P) / N.W) + 0.5) * 0.1 + N.gz0], [x, z] = mid(down);
  Object.assign(G, { p: { x, z }, s: 0, turnedOn: true, y: 1.6, eyes: 'adult', said() {} }); assert.equal(G.roomHere().id, 'living_room_kitchen');
  k._withoutMotion = () => false; G.gaToRoom('bedroom'); assert.ok(G.roadL.length > 2); let t = 1000, last = G.floorAt(x, z);
  for (let i = 0; i < 3000 && G.roadL; i++) { G.instant(t += 40); const f = G.floorAt(G.p.x, G.p.z); assert.ok(Math.abs(f - last) <= 0.5, `a fall of ${f - last}`); last = f; }
  assert.equal(G.s, 1); near(last, UP + 0.04, 'upstairs', 0.02); assert.equal(G.roomHere().id, 'bedroom');
  Object.assign(G, { p: { x: 1.2 + dx, z: 5.3 + dz }, s: 0 }); for (let i = 0; i < 90; i++) G.step(0, -0.05); assert.equal(G.s, 1, `with the keys: ${JSON.stringify(G.p)} at ${G.floorAt(G.p.x, G.p.z)}`); near(G.floorAt(G.p.x, G.p.z), UP + 0.04, 'with the keys', 0.02);
  for (let i = 0; i < 90; i++) G.step(0, 0.05); assert.equal(G.s, 0); near(G.floorAt(G.p.x, G.p.z), 0.04, 'and down', 0.02);
});
