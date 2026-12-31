/* What is connected to Home Assistant and hangs on a wall goes down and up with the wall, in every example home, and only the drawing moves. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const elements = {};
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/');
globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get: (n) => elements[n], define: (n, t) => { elements[n] = t; } };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const W = '../custom_components/windowlit/www/windowlit/', json = async (path) => JSON.parse(await readFile(new URL(W + 'fn/' + path, import.meta.url), 'utf8')), fn = (n) => import(W + 'fn/' + n + '.js');
const THREE = await import(W + 'three.module.min.js'), kit = await fn('kit'), { TYPES, layerOn, normLayer } = kit; await kit.types(json);
const { buildHouseEverything, readPlan } = await fn('planbuild'), { demoSource } = await import(W + 'datasource/demo.js'), { collect } = await fn('merged-meshes'), { Storeys } = await fn('floors'), { updateSign } = await fn('thing-signs'), { JoinedLines } = await fn('scene-look');
const { LOWERED, connectedOnWalls, highOnWalls } = await fn('wall-items'), { WallFollow, lowered, wallNow } = await fn('wall-follow');
await import(W + 'windowlit-card.js'); const Card = elements['windowlit-card'];

const HOMES = { 'show-home': 26, 'villa-1-storey': 4, 'flat-2-rooms': 2, 'flat-two-levels': 1, 'studio-stairs': 0 };
/* The house as the card builds it, up to where the ground and the lamps are added. */
function build(data, layer = {}) {
  const { d } = layerOn(data, layer), k = Object.create(Card.prototype), stop = new Error('built'), nothing = { value: () => {} };
  Object.assign(k, { _data: d, _room: d.room, _fmStorage: layer, _level: { shadows: false }, _e: 0, _roofMat: [], _stat: () => null, _hass: { states: {} } });
  Object.defineProperties(k, { _neighbourVision: { value: () => { throw stop; } }, _poleVision: nothing, _drawNow: { value: () => {}, writable: true } });
  k._scen = undefined; const scenes = []; const add = THREE.Scene.prototype.add; THREE.Scene.prototype.add = function (...l) { scenes.push(this); return add.apply(this, l); };
  try { assert.throws(() => k._buildScen(d), (e) => e === stop); } finally { THREE.Scene.prototype.add = add; }
  k._scen ||= scenes[0]; k._buildOpenings(d);
  const walls = (e) => { k._e = e; k._applyE(); k._wallFollow?.frame(); k._scen.updateMatrixWorld(true); };
  /* Where the corners of a thing are drawn now. */
  const seen = (names) => { let a = Infinity, b = -Infinity, x = 0, z = 0, n = 0; const v = new THREE.Vector3(); for (const name of [].concat(names)) for (const m of k._meshPerName[name] || []) { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); a = Math.min(a, v.y); b = Math.max(b, v.y); x += v.x; z += v.z; n++; } } return { a, b, x: x / n, z: z / n }; };
  walls(0); return { k, d, layer, walls, seen, follow: () => (k._wallFollow = new WallFollow(k)) };
}
const homes = new Map();
async function home(name) {
  if (!homes.has(name)) { const plan = await json(`../demo_homes/${name}.json`), src = await demoSource({ plan, planName: name, language: 'en', permanent: false, guest: true }), items = (await src.readOut('sg_foremal')) || {}; await kit.templates(items); homes.set(name, [await buildHouseEverything(await readPlan(await src.readOut('sg_planritning')), {}), normLayer(items)]); }
  const [d, layer] = homes.get(name); return build(d, structuredClone(layer));
}
/* The floor above, looked into: what choose() in floors.js does to the meshes. */
function upstairs(k) { const s = Object.assign(Object.create(Storeys.prototype), { k, relocated: [], selected: 1 }); k._storeys = s; k._storey = 1; s.takeUp((i) => i <= 1, (i) => i === 1); k._wallFollow?.frame(); k._scen.updateMatrixWorld(true); return s; }
const edgeOf = (k, t) => { const { s, p } = wallNow(k, t.storey); return t.wall * s + p; };
const close = (a, b, why, off = 0.002) => assert.ok(Math.abs(a - b) <= off, `${why}: ${a} should be ${b}`);
const connected = (layer) => Object.entries(layer).filter(([, f]) => f.ent && TYPES[f.type]?.mount === 'wall').map(([id]) => id);

for (const [name, count] of Object.entries(HOMES)) test(`${name}: nothing connected is left over a lowered wall, and nothing goes through the floor`, async () => {
  const h = await home(name), { k, layer, seen, walls } = h, was = new Map(connected(layer).map((id) => [id, seen(id)])), saved = JSON.stringify(k._data.object.length) + JSON.stringify(layer);
  assert.equal(was.size, count, 'the home has the things this is about');
  walls(1); const left = () => [...was.keys()].filter((id) => { const t = f.by.get(id); return t && t.storey === 0 && seen(id).b > edgeOf(k, t) + 0.002; }); let f = { by: new Map() };
  f = h.follow(); f.asked = true; k._scen.updateMatrixWorld(true); const before = left().length; f.asked = false; k._scen.updateMatrixWorld(true);
  if (count) assert.ok(before > 0, 'without this module they are left in the air'); assert.deepEqual(left(), []);
  if (name === 'show-home') { upstairs(k); assert.equal(f.list.filter((t) => t.storey === 1).length, 8); }
  for (const t of f.list) {
    const q = seen(t.names), w = was.get(t.names[0]), door = !!t.on; assert.ok(q.b <= edgeOf(k, t) + 0.002, `${layer[t.names[0]].type} ends at ${q.b}`); assert.ok(q.a >= t.room.y - 0.002, `${layer[t.names[0]].type} starts at ${q.a}`);
    close(q.x, w.x, 'x'); close(q.z, w.z, 'z'); assert.ok(q.b - q.a >= Math.min(0.1, w.b - w.a) - 0.002, 'there is something left to tap');
    if (!door && !t.stacked && w.b > edgeOf(k, t)) close(q.b, edgeOf(k, t), layer[t.names[0]].type + ' ends where the wall ends');
  }
  if (k._storeys) { k._storeys.returnTo(); k._storeys = null; }
  walls(0); for (const [id, w] of was) assert.deepEqual(seen(id), w, 'raised walls bring it back to where it was'); assert.equal(JSON.stringify(k._data.object.length) + JSON.stringify(layer), saved, 'nothing that is saved has changed');
});

test('it goes with the wall: never faster than its edge, and never back', async () => {
  const h = await home('show-home'), { k, seen, walls } = h, f = h.follow(); walls(0); let last = new Map(f.list.filter((t) => !t.storey).map((t) => [t, { ...seen(t.names), edge: edgeOf(k, t) }])); const moved = new Set();
  for (let e = 0.02; e < 1.001; e += 0.02) { walls(Math.min(1, e)); for (const [t, w] of last) { const q = { ...seen(t.names), edge: edgeOf(k, t) }; assert.ok(q.b <= w.b + 1e-4 && w.b - q.b <= w.edge - q.edge + 1e-4, `${t.names} jumps at ${e}`); assert.ok(q.b <= q.edge + 1e-4); if (q.b < w.b - 1e-4) moved.add(t); last.set(t, q); } }
  assert.ok(moved.size > 10);
});

/* A room with a wall along z = 0. */
const ROOM = { id: 'hall', nameLabel: 'Hall', floor: 'golv_hall', box: [0, 0, 5, 4], windowPane: [], y: 0, storey: 0 };
const cube = (n, y1, y2, x = 1, z = 0.1, w = 0.3, m = 'white', dz = 0.02) => ({ n, d: [{ m, p: [0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => [(x + (i & 1 ? w : -w)) * 100, i & 2 ? y2 : y1, (z + (i & 4 ? dz : -dz)) * 100]), i: [0, 1, 3, 0, 3, 2, 4, 5, 7, 4, 7, 6, 2, 3, 7, 2, 7, 6] }] });
const model = (own = {}) => ({ ceilHeight: 2.5, room: [ROOM], roomGroups: [], hooks: { lampObject: {} }, snow: {}, openings: [], entityList: { garageDoor: {} }, material: { white: { c: '#ffffff' }, black: { c: '#111111' } }, ...own, groups: { roof: [], wall: ['vagg_1'], ...own.groups }, object: [cube('vagg_1', 0, 250, 2.5, 0, 2.5), ...(own.object || [])] });
const item = (type, y, more = {}) => ({ type, nameLabel: type, x: 1, z: 0.1, y, aimDir: 0, m: TYPES[type].m.slice(), f: TYPES[type].f.slice(), ent: 'switch.a', ...more });

test('higher than the wall: what sticks up is not drawn, the rest is, and it is tapped where it is seen', () => {
  const h = build(model(), { fm_high0001: item('breakerPanel', 0.5, { ent: 'sensor.panel', m: [60, 10, 180] }) }), { k, seen, walls } = h, true_ = seen('fm_high0001'), f = h.follow(); walls(1);
  const q = seen('fm_high0001'); close(q.a, 0, 'down to the floor', 0.03); close(q.b, 1.25, 'cut at the edge'); close((true_.a + true_.b) / 2 + f.drop('fm_high0001'), (q.a + q.b) / 2, 'a tap is looked for in the middle of what is seen', 0.02);
  const hit = (y) => new THREE.Raycaster(new THREE.Vector3(1, y, 3), new THREE.Vector3(0, 0, -1)).intersectObjects(k._pickGoal, false).some((x) => x.object.name === 'fm_high0001');
  assert.equal(hit(0.6), true); assert.equal(hit(1.2), true); assert.equal(hit(1.4), false); walls(0.5); walls(0); assert.deepEqual(seen('fm_high0001'), true_, 'every corner is back'); assert.equal(hit(2), true); assert.ok(f.of('fm_high0001').cut === 0);
});
test('a thing over another ends over it, over a cupboard on top of it, and what stands is left', () => {
  const layer = { fm_pump0001: item('airHeatPumpIndoorUnit', 2.05, { ent: 'climate.a' }), fm_tv000001: item('tvWall', 1, { ent: 'media_player.a', m: [120, 7, 70] }), fm_sens0001: item('roundWallSensor', 1.5, { ent: 'sensor.a', x: 4 }), fm_low00001: item('dialThermostat', 0.24, { ent: 'climate.b', x: 3 }) };
  const h = build(model({ object: [cube('mobel_hall_bank', 0, 40, 1, 0.2, 1, 'white', 0.3), cube('mobel_hall_skap', 0, 145, 4, 0.2, 0.3, 'white', 0.3)] }), layer), { seen, walls } = h; h.follow(); walls(1);
  const pump = seen('fm_pump0001'), tv = seen('fm_tv000001'); close(pump.b, 1.25, 'the pump', 0.01); assert.ok(tv.b <= pump.a, 'the television is under it'); assert.ok(tv.a >= 0.4 - 0.002, 'and not in the bench'); close(seen('fm_sens0001').a, 1.45, 'on the cupboard it would otherwise be inside', 0.01); close(seen('fm_low00001').a, 0.24, 'lower than the edge already', 0.01);
});
test('a wall that is lower than the room, and a thing that is higher than its wall: down to that edge, with no jump', () => {
  const d = model(); d.object = [cube('vagg_1', 0, 120, 2.5, 0, 2.5)]; const h = build(d, { fm_sens0001: item('roundWallSensor', 1.5, { ent: 'sensor.a' }) }), { seen, walls } = h, id = 'fm_sens0001', was = seen(id); h.follow(); walls(0); assert.deepEqual(seen(id), was); let last = was.b;
  for (let e = 0.05; e < 1.01; e += 0.05) { walls(Math.min(1, e)); const { b } = seen(id); assert.ok(b <= last + 1e-4 && last - b < 0.12, `from ${last} to ${b}`); last = b; } close(last, 0.6, 'the edge of the low wall');
});
test('a sensor on a door and a blind on a window go where those go', () => {
  const own = { object: [cube('dorr_front', 0, 210, 1, 0, 0.45), cube('fonster_a', 90, 210, 3, 0, 0.6)], groups: { wall: ['vagg_1', 'dorr_front', 'fonster_a'] }, openings: [{ ent: 'binary_sensor.door', object: ['dorr_front'], door: true, hingeSide: 'side', axisLine: 'x', out: -1 }] };
  const h = build(model(own), { fm_door0001: item('doorSensor', 1.9, { ent: 'binary_sensor.door', x: 1.52, z: 0.05 }), fm_lock0001: item('smartLock', 0.95, { ent: 'lock.a', x: 0.7, z: 0.05 }), fm_blind001: item('rollerShutter', 0.9, { ent: 'cover.a', x: 3, z: 0.05, m: [120, 16, 120] }) }), { seen, walls } = h;
  const was = ['fm_door0001', 'fm_lock0001', 'fm_blind001'].map((n) => seen(n)); h.follow(); walls(1);
  const [door, lock, blind] = ['fm_door0001', 'fm_lock0001', 'fm_blind001'].map((n) => seen(n)); close((door.a + door.b) / 2, (was[0].a + was[0].b) / 4, 'the sensor'); close((lock.a + lock.b) / 2, (was[1].a + was[1].b) / 4, 'the lock'); close(blind.b, was[2].b / 2, 'the blind is as low as the glass'); close(blind.a, was[2].a / 2, 'at both ends');
});
test('two floors and a cellar: each has its own edge', () => {
  const up = { ...ROOM, id: 'up', storey: 1, y: 2.7 }, cellar = { ...ROOM, id: 'cellar', storey: 0, y: -2.4 }, ground = { ...ROOM, id: 'ground', storey: 1, y: 0.3 };
  const list = [{ names: ['x'], room: { y: -2.4, h: 2.5, storey: 0 }, storey: 0, a: [0, -0.9, 0], b: [1, -0.4, 1], wall: 0.1, low: -2.4, above: [] }]; close(lowered(list, { s: 0.5, p: -1.2 }, -2.4).get(list[0]).dy, 0.05 - 1.2 + 0.4, 'the cellar shrinks to its own floor');
  const h = build(model({ room: [cellar, ground], object: [cube('vagg_k', -240, 10, 2.5, 0, 2.5)], groups: { roof: ['vagg_1'], wall: ['vagg_k'] } }), { fm_cellar01: item('roundWallSensor', -0.9, { ent: 'sensor.a' }), fm_ground01: item('roundWallSensor', 1.8, { ent: 'sensor.b' }) }), { k, seen, walls } = h; k._wallBase = -2.4; h.follow(); walls(1);
  close(seen('fm_cellar01').b, -2.4 + 1.25, 'on the wall of the cellar'); const t = k._wallFollow.by.get('fm_ground01'); assert.equal(t.storey, 1); assert.equal(k._wallFollow.of('fm_ground01').dy, 0, 'the ground floor is with the roof until it is chosen');
  const two = build(model({ room: [ROOM, up], object: [cube('vagg_u', 270, 520, 2.5, 0, 2.5)], groups: { roof: ['vagg_u'], wall: ['vagg_1'] } }), { fm_upper001: item('roundWallSensor', 4.5, { ent: 'sensor.a' }), fm_panel001: item('breakerPanel', 3.2, { ent: 'sensor.b', x: 3, m: [40, 10, 180] }) }); two.follow(); two.walls(1); close(two.seen('fm_upper001').a, 4.5, 'its walls are not lowered', 0.3); close(two.seen('fm_panel001').b, 5, 'nor is this', 0.05); upstairs(two.k); close(two.seen('fm_panel001').b, 2.7 + 1.25, 'cut at the edge of its own floor', 0.01); close(two.seen('fm_upper001').b, 2.7 + 1.25, 'the floor above', 0.01);
});
test('while things are placed, and when somebody asks, they are where they are; a thing that is moved is followed in its new place', () => {
  const h = build(model(), { fm_sens0001: item('roundWallSensor', 1.8, { ent: 'sensor.a' }) }), { k, seen, walls } = h, id = 'fm_sens0001', was = seen(id), f = h.follow(); walls(1); assert.ok(seen(id).b < 1.26);
  assert.deepEqual(f.still(id, () => { const b = new THREE.Box3(); for (const m of k._meshPerName[id]) b.union(new THREE.Box3().setFromObject(m)); return +b.max.y.toFixed(3); }), +was.b.toFixed(3)); assert.ok(seen(id).b < 1.26, 'and is drawn low again at once');
  for (const name of ['_highShown', '_lampMove']) { k[name] = true; k._scen.updateMatrixWorld(true); assert.deepEqual(seen(id), was, name); k[name] = false; k._scen.updateMatrixWorld(true); assert.ok(seen(id).b < 1.26); }
  for (const m of k._meshPerName[id]) m.position.set(1, 0.3, 0); walls(1); close(seen(id).b, 1.25, 'moved up and along'); close(seen(id).x, was.x + 1, 'x');
  for (const m of k._meshPerName[id]) m.position.set(0, 0, 0); walls(1); for (const m of k._meshPerName[id]) m.geometry = m.geometry.clone().translate(0, 0.4, 0); for (const q of k._data.object.find((o) => o.n === id).d) for (let i = 1; i < q.p.length; i += 3) q.p[i] += 40; walls(1); close(seen(id).b, 1.25, 'the same meshes with another shape, in its other place'); was.b += 0.4;
  const fresh = k._meshPerName[id].map((m) => { const q = new THREE.Mesh(m.geometry.clone().translate(0, 0.2, 0), m.material); q.name = id; m.parent.add(q); m.removeFromParent(); return q; }); k._meshPerName[id] = fresh; for (const q of k._data.object.find((o) => o.n === id).d) for (let i = 1; i < q.p.length; i += 3) q.p[i] += 20; walls(1); assert.ok(seen(id).b < 1.26, 'other meshes'); walls(0); close(seen(id).b, was.b + 0.2, 'and up');
});
test('a sign comes along, right way up, and over what is seen of a thing that is cut', () => {
  const pump = { type: 'airHeatPumpIndoorUnit', ent: 'climate.a' }, h = build(model(), { fm_pump0001: item(pump.type, 2.05, pump), fm_wash0001: item('breakerPanel', 0.5, { ent: 'sensor.b', x: 3, m: [40, 10, 180] }) }), { k, seen, walls } = h;
  k._stat = (e) => (e === 'climate.a' ? { entity_id: e, state: 'heat', attributes: { hvac_action: 'heating' } } : { state: 'on', attributes: {} }); const sign = (id) => k._meshPerName[id].flatMap((m) => m.children).find((c) => c.name === 'thing_sign'), at = (id) => sign(id).getWorldPosition(new THREE.Vector3()).y;
  updateSign(k, 'fm_pump0001', { id: 'fm_pump0001', ...h.layer.fm_pump0001 }); assert.ok(sign('fm_pump0001'), 'it has a sign'); walls(0); const over = at('fm_pump0001') - seen('fm_pump0001').b; h.follow(); walls(1); close(at('fm_pump0001') - seen('fm_pump0001').b, over, 'as far from the thing as before');
  const m = k._meshPerName.fm_wash0001[0], s = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()); s.name = 'thing_sign'; s.position.set(3, 2.48, 0.1); m.add(s); walls(1); close(s.getWorldPosition(new THREE.Vector3()).y, 1.25 + 0.18, 'over the cut', 0.01); close(new THREE.Vector3().setFromMatrixScale(s.matrixWorld).y, 1, 'its height');
});
test('the symbol of a device follows its thing, that of a door its door, and what a sensor covers stays', () => {
  const h = build(model({ object: [cube('dorr_front', 0, 210, 3, 0, 0.45)], groups: { wall: ['vagg_1', 'dorr_front'] } }), { fm_sens0001: item('motionSensor', 2.1, { ent: 'binary_sensor.m' }) }), { k, walls } = h, f = h.follow();
  const part = (y, more) => { const g = new THREE.Group(); g.position.set(1, y, 0.1); g.userData = more; k._scen.add(g); return g; }, cone = new THREE.Group(), own = part(2.12, { items: 'fm_sens0001', coneG: cone }), door = part(1.9, { p: { modeKey: 'opening', turnedOn: 'dorr_front' } }); cone.position.set(0, -2.12, 0); own.add(cone);
  k._entMesh = new Map([['a', own], ['b', door]]); k._entGroup = {}; walls(1); const y = (o) => o.getWorldPosition(new THREE.Vector3()).y; close(y(own), 1.25 - 0.03, 'the symbol', 0.02); close(y(cone), 0, 'its cone'); close(y(door), 0.95, 'on the door'); assert.equal(own.position.y, 2.12, 'the place that can be saved is the true one'); assert.equal(f.drop('fm_sens0001') < -0.8, true); k._lampM = new Map(); walls(1); close(y(own), 1.25 - 0.03, 'also when everything was looked up again', 0.02); walls(0); close(y(own), 2.12, 'up again');
});
test('furniture of the model is one thing, also the parts that lie in a mesh with others', () => {
  const tv = ['mobel_tv_ram', 'mobel_tv_skarm'], own = { object: [cube('mobel_tv_ram', 100, 170, 1, 0.08, 0.6), cube('mobel_tv_skarm', 102, 168, 1, 0.1, 0.58, 'black'), cube('mobel_soffa', 0, 80, 3, 2), cube('lampa_tak', 215, 245, 1, 0.1, 0.1), cube('lampa_vagg', 170, 190, 4, 0.05, 0.1)], furnishings: { mobel_tv: tv, mobel_soffa: ['mobel_soffa'] }, tv: [{ obj: ['mobel_tv_skarm'], player: ['media_player.a'] }], hooks: { lampObject: { lampa_tak: 'light.a', lampa_vagg: 'light.b' } } };
  const h = build(model(own)), { k, seen, walls } = h, frame = () => { const v = []; for (const p of k._mobPart.mobel_tv) for (let i = 1; i < p.len; i += 3) v.push(p.mesh.geometry.attributes.position.array[p.s + i]); return [Math.min(...v), Math.max(...v)]; }, sofa = () => { const p = k._mobPart.mobel_soffa[0]; return Math.max(...p.mesh.geometry.attributes.position.array.slice(p.s, p.s + p.len).filter((_, i) => i % 3 === 1)); };
  h.follow(); walls(1); const [a, b] = frame(); close(b, 1.25, 'the frame'); close(a, 0.55, 'the frame'); close(seen('mobel_tv_skarm').b, 1.23, 'the screen in it'); close(sofa(), 0.8, 'the sofa in the same mesh'); close(seen('lampa_tak').b, 2.45, 'a lamp under the ceiling'); close(seen('lampa_vagg').b, 1.25, 'a lamp on the wall');
  k._wallFollow.stop(); assert.deepEqual(frame().map((v) => +v.toFixed(3)), [1, 1.7], 'let go'); h.follow(); walls(1); close(frame()[1], 1.25, 'taken again'); walls(0); assert.deepEqual(frame().map((v) => +v.toFixed(3)), [1, 1.7]);
});
test('the awning that is out stays over its place, and a fence is no wall of the house', () => {
  const h = build(model(), { fm_awning01: item('awningOpen', 1.8, { ent: 'cover.a', z: -1.5 }), fm_fence001: item('roundWallSensor', 1.8, { ent: 'sensor.a', x: 20, z: 9 }), fm_charger1: item('evCharger', 0.9, { ent: 'sensor.c', x: 3, z: -0.1 }) }), { seen, walls } = h, was = ['fm_awning01', 'fm_fence001'].map((n) => seen(n)); h.follow(); walls(1);
  assert.deepEqual(['fm_awning01', 'fm_fence001'].map((n) => seen(n)), was); close(seen('fm_charger1').b, 1.25, 'on the outside of an outer wall it is lowered like on the inside', 0.01);
});
test('it costs no draw call: what is drawn as one is so again when the walls are still', async () => {
  const drawn = (k) => { let n = 0; k._scen.traverseVisible((o) => { if ((o.isMesh || o.isLineSegments) && [].concat(o.material).some((m) => m.visible)) n++; }); return n; }, join = (k) => { collect(k); return drawn(k); };
  for (const name of Object.keys(HOMES)) {
    const a = await home(name), b = await home(name); b.follow(); const lines = [a, b].map(({ k }) => { const l = connected(k._fmStorage).flatMap((id) => k._meshPerName[id] || []).map((m) => { const q = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), k._ink ||= new THREE.LineBasicMaterial()); q.name = 'look_edge'; m.add(q); return q; }); k._lookIs = { joined: new JoinedLines(l) }; return l; });
    const step = (h, e) => { h.walls(e); for (const { k } of [h]) { k._lookIs.joined ||= new JoinedLines(lines[h === a ? 0 : 1]); k._lookIs.joined.frame(); } return join(h.k); };
    for (const e of [0, 1, 0, 1]) assert.equal(step(b, e), step(a, e), `${name} with the walls at ${e}`); clearTimeout(a.k._pSam?.t); clearTimeout(b.k._pSam?.t);
  }
});
test('the tablet on the wall is never put away: it goes down with its wall, connected or not', () => {
  const free = ({ ent, ...f }) => f, d = layerOn(model(), { fm_tab00001: free(item('wallTablet', 1.4)), fm_pic00001: free(item('wallart', 1.4)) }).d;
  assert.deepEqual([...highOnWalls(d, [ROOM])], ['fm_pic00001']); assert.deepEqual(connectedOnWalls(d, [ROOM], (n) => ({ fm_tab00001: 'wallTablet', fm_pic00001: 'wallart' })[n]).map((t) => t.names), [['fm_tab00001']]);
});
test('a flat spot goes away with the ceiling it sits in, a pendant and what is connected do not', () => {
  const at = (type, m, more) => { const { ent, ...f } = item(type, 0); return { ...f, m, x: 2, z: 2, ...more }; }, d = layerOn(model(), { fm_spot0001: at('recessedSpotPlate', [48, 16, 1.6]), fm_pend0001: at('pendant', [40, 40, 60]), fm_spot0002: at('recessedSpotPlate', [48, 16, 1.6], { ent: 'light.a' }) }).d;
  assert.deepEqual([...highOnWalls(d, [ROOM])], ['fm_spot0001']);
});
test('what is not connected is put away as before', () => {
  const d = layerOn(model(), { fm_pic00001: (({ ent, ...f }) => f)(item('wallart', 1.4)), fm_sens0001: item('roundWallSensor', 1.8, { ent: 'sensor.a' }) }).d; assert.deepEqual([...highOnWalls(d, [ROOM])], ['fm_pic00001']); assert.equal(LOWERED, 0.5);
});
