/* Six details of what is drawn and told: the walls end inside a sloping roof, a kerb has joints, a painted floor is smooth, a wall counts once whatever it is dressed in,
   a sensor of the class "moving" tells that somebody is there, and a herb gets a pot on a table. A home that has none of it stays as it is. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
const W = '../custom_components/windowlit/www/windowlit/', F = W + 'fn/', at = (f) => import(F + f);
const { THREE, drawn, TYPES } = await import('./lamp-home.mjs'), P = await at('planbuild.js'), FORMAT = await at('planbuild-format.js'), kit = await at('kit.js'), R = await at('rays.js'), WT = await at('wifi-coverage.js'), { roomAt } = await at('room-at.js'), { translateData } = await at('field-names.js'), E = await at('drawer-edges.js'), LISTS = await at('home-lists.js');
const demo = (n) => translateData(JSON.parse(readFileSync(new URL(`${W}demo_homes/${n}.json`, import.meta.url), 'utf8'))), copy = (v) => JSON.parse(JSON.stringify(v));

// ---------- the walls under a sloping roof ----------
const RINGS = { rect: [[0, 0], [9, 0], [9, 7], [0, 7]], L: [[0, 0], [9, 0], [9, 4], [5, 4], [5, 7], [0, 7]], turnedL: [[0, 0], [5, 0], [5, 3], [9, 3], [9, 7], [0, 7]] };
const house = (ring, roof, wall = {}, room = {}) => ({ use: true, wallList: ring.map((a, i) => ({ id: 'w' + i, a, b: ring[(i + 1) % ring.length], t: 0.3, ...wall })), room: [{ id: 'r', nameLabel: 'R', p: ring, ...room }], openings: [{ id: 'o', wall: 'w0', type: 'windowPane', pos: 2, width: 1.2, sill: 0.9, height: 1.2 }], bodyList: [{ id: 'k1', ceilHeight: 2.5, storeys: 1, floor: 0, roof: { slope: 20, eaves: 0.5, ridge: 'auto', ...roof } }] });
const tri = (o) => o.d.flatMap(({ p, i }) => Array.from({ length: i.length / 3 }, (_, k) => [0, 1, 2].map((c) => p.slice(i[k * 3 + c] * 3, i[k * 3 + c] * 3 + 3))));
/** The height of the highest of these triangles over a point, in cm. */
const over = (T, x, z) => { let y = -Infinity; for (const [a, b, c] of T) { const D = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]); if (Math.abs(D) < 1e-6) continue; const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / D, v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / D; if (u > -1e-6 && v > -1e-6 && u + v < 1 + 1e-6) y = Math.max(y, u * a[1] + v * b[1] + (1 - u - v) * c[1]); } return y; };
const ROOFS = [['monoPitch', { slopeDir: 0 }], ['monoPitch', { slopeDir: 90 }], ['monoPitch', { slopeDir: 180 }], ['monoPitch', { slopeDir: 270 }], ['gableRoof', { ridge: 'x' }], ['gableRoof', { ridge: 'z' }], ['hipRoof', {}]];
const gap = (d) => { const roof = d.object.filter((o) => /^tak_(sadel|valm|pulpet)/.test(o.n)).flatMap(tri); let least = Infinity; for (const o of d.object) if (/^(vagg_|tak_gavel_|yta_)/.test(o.n)) for (const [a, b, c] of tri(o)) for (let i = 0; i <= 8; i++) for (let j = 0; i + j <= 8; j++) { const q = [0, 1, 2].map((e) => (a[e] * i + b[e] * j + c[e] * (8 - i - j)) / 8), y = over(roof, q[0], q[2]); if (y > -Infinity) least = Math.min(least, y - q[1]); } return least; };
test('no wall and no gable reaches the top of a sloping roof: three shapes of roof, three plans, flat and steep, plain, with a facade and with a colour inside', async () => {
  for (const [form, more] of ROOFS) for (const r in RINGS) for (const slope of [5, 20, 45]) for (const wall of [{}, { facade: 'panel', colour: '#b9503a' }, { inside: [{ room: 'r', colour: '#336699' }] }]) { const g = gap(await P.buildHouseEverything(house(RINGS[r], { form, slope, ...more }, wall))); assert.ok(g >= 2, `${form} ${JSON.stringify(more)} ${r} ${slope}° ${Object.keys(wall)}: ${g.toFixed(1)} cm`); }
});
test('a wall of a room with a higher ceiling does not go out through the roof', async () => { for (const [form, more] of ROOFS) { const g = gap(await P.buildHouseEverything(house(RINGS.L, { form, ...more }, {}, { ceilHeight: 3 }))); assert.ok(g >= 2, `${form}: ${g.toFixed(1)} cm`); } });
test('what is cut is still closed, and there is no gap between a wall and the gable on it', async () => {
  for (const [form, more] of ROOFS) for (const slope of [5, 45]) {
    const d = await P.buildHouseEverything(house(RINGS.L, { form, slope, ...more }));
    for (const o of d.object) if (/^(vagg_|tak_gavel_)/.test(o.n)) for (const q of o.d) { const n = new Map(), key = (i) => q.p.slice(i * 3, i * 3 + 3).join(); for (let k = 0; k < q.i.length; k += 3) for (let j = 0; j < 3; j++) { const e = [key(q.i[k + j]), key(q.i[k + (j + 1) % 3])]; if (e[0] !== e[1]) { const s = e.sort().join('|'); n.set(s, (n.get(s) || 0) + 1); } } for (const [k, v] of n) assert.equal(v % 2, 0, `${form} ${slope}° ${o.n} is open at ${k}`); }
    const walls = d.object.filter((o) => /^vagg_/.test(o.n)).flatMap(tri);   // along every gable, where a wall stands under it: the wall goes up to where the gable begins, or both end inside the roof
    const roof = d.object.filter((o) => /^tak_(sadel|valm|pulpet)/.test(o.n)).flatMap(tri);
    for (const o of d.object) if (/^tak_gavel_/.test(o.n)) for (const t of tri(o)) for (const q of t) { const y = over(walls, q[0], q[2]); if (y > 0 && q[1] < 251) assert.ok(y >= 249 || over(roof, q[0], q[2]) - y < 6, `${form} ${slope}° ${o.n}: the wall ends at ${y}`); }
  }
});
test('a flat roof, a house without a roof and a flat are left alone', async () => { for (const form of ['flat', 'none']) { const d = await P.buildHouseEverything(house(RINGS.L, { form })); for (const o of d.object) if (/^vagg_/.test(o.n)) assert.ok(o.d.every((q) => q.p.length === 24), form); } });

// ---------- the kerb ----------
const kerb = async (more, p = [[0, 9], [6, 9]], extra = {}) => { const file = { ...house(RINGS.rect, { form: 'flat' }), lines: [{ id: 'l1', sort: 'kerb', p, w: 0.12, h: 0.1, ...more }], ...extra }, d = await P.buildHouseEverything(file); return d.object.filter((o) => /^mark_kerb/.test(o.n)); };
const tops = (o) => { const y = new Map(); for (let i = 0; i < o.d[0].p.length; i += 3) { const k = o.d[0].p[i]; y.set(k, Math.max(y.get(k) ?? -1e9, o.d[0].p[i + 1])); } return [...y].sort((a, b) => a[0] - b[0]); };
test('a kerb with stones has a groove between them, in the same single part; without the field or with 0 it is whole, as it was', async () => {
  const [plain] = await kerb({}), [zero] = await kerb({ stone: 0 }), l = await kerb({ stone: 1 }); assert.deepEqual(zero, plain); assert.equal(plain.d[0].p.length, 24); assert.equal(l.length, 1); assert.equal(l[0].d.length, 1, 'no more to draw'); assert.equal(l[0].d[0].m, plain.d[0].m);
  const t = tops(l[0]), high = Math.max(...t.map((q) => q[1])), low = t.filter((q) => q[1] < high - 2).map((q) => q[0]); assert.equal(low.length, 5, 'six metres are six stones'); low.slice(1).forEach((x, i) => assert.ok(Math.abs(x - low[i] - 100) < 0.3, `${low}`));
  assert.equal(high, Math.max(...tops(plain).map((q) => q[1])), 'as high as before');
});
test('the stones between two corners are equally long, a sharp corner has a joint, a round one is not a joint in itself, and a ring closes', async () => {
  const count = (o) => { const p = o.d[0].p, all = []; for (let i = 0; i < p.length; i += 12) all.push(p[i + 1]); const high = Math.max(...all); return all.filter((y) => y < high - 2).length; };
  assert.equal(count((await kerb({ stone: 1 }, [[0, 9], [3.4, 9], [3.4, 12]]))[0]), 2 + 1 + 2); assert.equal(count((await kerb({ stone: 0.8 }, [[0, 9], [0.5, 9]]))[0]), 0);
  const arc = Array.from({ length: 13 }, (_, i) => [4 * Math.cos(i * Math.PI / 24), 10 + 4 * Math.sin(i * Math.PI / 24)]); assert.equal(count((await kerb({ stone: 1 }, arc))[0]), 5);
  const [ring] = await kerb({ stone: 1 }, [[0, 9], [3, 9], [3, 12], [0, 12], [0, 9]]); assert.equal(count(ring), 13, 'twelve stones, and the first joint is also the last');
  for (const bad of [-1, 'x', NaN, null, {}]) assert.deepEqual(await kerb({ stone: bad }), await kerb({}), String(bad));
  const [slope] = await kerb({ stone: 1 }, [[0, 9], [6, 9]], { height: [{ x: 0, z: 9, h: 0 }, { x: 6, z: 9, h: 0.8 }, { x: 3, z: 12, h: 0 }] }); assert.ok(slope.d[0].p.every(Number.isFinite)); assert.ok(count(slope) > 0);
});
test('the length of the stones is kept in the file and chosen in the drawing tool', () => {
  const plan = { ...house(RINGS.rect, { form: 'flat' }), lines: [{ id: 'l1', sort: 'kerb', p: [[0, 9], [6, 9]], w: 0.12, h: 0.1, stone: 0.8 }] }, back = FORMAT.planForm(copy(FORMAT.planToStorage(P.normPlan(plan)))); assert.equal(back.lines[0].stone, 0.8);
  assert.deepEqual(E.kerbChange('gls', '0,8'), { fresh: { stone: 0.8 } }); assert.deepEqual(E.kerbChange('gls', '0'), { fresh: { stone: null } }); assert.ok(E.kerbChange('gls', '9').error); assert.ok(E.kerbChange('gls', 'x').error);
  assert.match(E.kerbHtml({ stone: 0.8, w: 0.12 }, 0, 'Kerb 1'), /data-ute="gls:0"[^>]*value="0[.,]80?"/); assert.match(E.kerbHtml({}, 0, 'Kerb 1'), /data-ute="gls:0"[^>]*value="0"/); assert.deepEqual(E.newKerb(), { stone: 1 });
});

// ---------- the painted floor ----------
test('a painted floor is a choice of its own: smooth, with a colour, in the whole room or a part of it, and kept in the file', async () => {
  const { FLOOR_MAT } = await at('planbuild-materials.js'), { textureName } = await at('material-names.js'); assert.equal(FLOOR_MAT.paint?.[0], 'Painted floor');
  const plan = house(RINGS.rect, { form: 'flat' }); plan.room[0].floor_mat = 'paint'; let d = await P.buildHouseEverything(plan); const floor = () => d.object.find((o) => o.n === 'golv_r'); assert.equal(floor().d[0].m, 'floor_paint'); assert.match(d.material.floor_paint.c, /^#[0-9a-f]{6}$/);
  plan.room[0].floor_colour = '#7a8b99'; d = await P.buildHouseEverything(plan); const m = floor().d[0].m; assert.equal(d.material[m].c, '#7a8b99'); assert.equal(textureName(m), 'floor_paint');
  plan.room[0].floors = [{ p: [[1, 1], [3, 1], [3, 3], [1, 3]], mat: 'paint', colour: '#aa3322' }]; plan.room[0].floor_mat = 'concrete'; d = await P.buildHouseEverything(plan); assert.ok(floor().d.some((q) => d.material[q.m]?.c === '#aa3322' && textureName(q.m) === 'floor_paint'));
  plan.room[0].floor_mat = 'paint'; const saved = FORMAT.planToStorage(P.normPlan(plan)); assert.equal(saved.rooms[0].floor_material, 'paint'); assert.equal(saved.rooms[0].floors[0].material, 'paint'); assert.equal(FORMAT.planForm(copy(saved)).room[0].floor_mat, 'paint');
  const src = readFileSync(new URL(F + 'realism.js', import.meta.url), 'utf8'), look = (n) => +new RegExp(`\\b${n}: \\{[^}]*\\bb: ([\\d.]+)`).exec(src)[1]; assert.ok(look('floor_paint') < look('concrete'), 'smoother than concrete');
});

// ---------- a wall counts once ----------
const card = (d) => ({ _data: d, _room: d.room, _storey: null, _roomAt: (x, z, y) => roomAt(d.room, x, z, { y }) });
const villa = demo('villa-1-storey'), bare = { ...villa, wallList: villa.wallList.map(({ facade, colour, ...w }) => w) }, dressed = await drawn(villa), plain = await drawn(bare);
test('a facade changes nothing of what a wall is in the way of: the Wi-Fi, the cameras and the sun', async () => {
  const kA = card(plain), kB = card(dressed), r = plain.room.find((q) => !q.outdoor), p = new THREE.Vector3((r.box[0] + r.box[2]) / 2, (r.y || 0) + 1, (r.box[1] + r.box[3]) / 2), G = WT.gridLines(kA), a = await WT.nodCover(kA, G, p), b = await WT.nodCover(kB, G, p);
  assert.ok(G.n > 4000); let n = 0; for (let i = 0; i < G.n; i++) if (a.r24[i] !== b.r24[i] || a.r5[i] !== b.r5[i]) n++; assert.equal(n, 0, `${n} squares differ`);
  const tris = (d) => R.obstacle({ _data: d }).filter((o) => /^vagg_/.test(o.n)).map((o) => [o.n, o.tri]); assert.deepEqual(tris(dressed), tris(plain)); assert.ok(dressed.object.some((o) => o.d.some((q) => /^fasad/.test(q.m))), 'the facade is still drawn');
});
test('a corner is one wall: the ray that goes out through it is dampened once, and two walls with a room between them twice', () => {
  const box = (n, x0, z0, x1, z1) => ({ n, d: [{ m: 'wall', ...P.drawerY([[x0, z0], [x0, z1], [x1, z1], [x1, z0]], 0, 250) }] }), room = (id, x0, z0, x1, z1) => ({ id, box: [x0, z0, x1, z1], poly: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y: 0, storey: 0 });
  const d = { material: {}, room: [room('a', 0, 0, 4, 4), room('b', 4, 0, 8, 4)], object: [box('vagg_n', -15, -15, 815, 15), box('vagg_w', -15, -15, 15, 415), box('vagg_i', 385, -15, 415, 415), box('vagg_e', 785, -15, 815, 415)] }, k = card(d), V = (x, z) => new THREE.Vector3(x, 1, z), damp = (p, q) => WT.link(k, p, q).slice(3);
  assert.deepEqual(damp(V(2, 2), V(-2.05, -2)), [8, 12], 'out through the corner'); assert.deepEqual(damp(V(2, 2), V(2.1, -2)), [8, 12], 'out through one wall'); assert.deepEqual(damp(V(2, 2), V(6, 2.1)), [3, 5], 'to the next room'); assert.deepEqual(damp(V(2, 2), V(12, 2.1)), [11, 17], 'through it and out'); assert.deepEqual(damp(V(2, 2), V(3, 3)), [0, 0]);
});

// ---------- moving ----------
const sensor = (dc, state = 'on') => ({ state, last_changed: new Date(Date.now() - 6e4).toISOString(), attributes: { device_class: dc, friendly_name: 'S' } }), OUT = ['cover', 'vacuum', 'lawn_mower', 'device_tracker', 'valve'];
const homeWith = (dc, on = 'on', mate) => ({ connection: {}, states: { 'binary_sensor.s': sensor(dc, on), 'light.l': { state: 'on', attributes: {} }, ...(mate ? { [mate + '.m']: { state: 'on', attributes: {} } } : {}) }, areas: { a: { area_id: 'a', name: 'A' } }, devices: { d: { id: 'd', area_id: 'a' } }, entities: { 'binary_sensor.s': { entity_id: 'binary_sensor.s', device_id: 'd', area_id: 'a' }, 'light.l': { entity_id: 'light.l', area_id: 'a' }, ...(mate ? { [mate + '.m']: { entity_id: mate + '.m', device_id: 'd' } } : {}) } });
test('moving tells that somebody is there, in every part that asks; what moves by itself does not', async () => {
  const { roomSources } = await at('room-day.js'), { touchSensors } = await at('motion-coverage.js'), { Storeys } = await at('floors.js');
  const day = (h) => roomSources(h, 'a').motion.length, cover = (h) => touchSensors({ _entPoint: () => null, _entRoom: () => 'r' }, h).length, floors = (h) => { const s = Object.create(Storeys.prototype); s.k = { _data: { room: [{ id: 'r', storey: 0 }] }, _entRoom: () => 'r' }; return Object.keys(s.events(h)).length; };
  for (const [name, ask] of Object.entries({ day, cover, floors })) { for (const dc of ['motion', 'occupancy', 'presence', 'moving']) assert.equal(ask(homeWith(dc)), 1, `${name}: ${dc}`); for (const dc of ['vibration', 'running', 'power']) assert.equal(ask(homeWith(dc)), 0, `${name}: ${dc}`); for (const m of OUT) assert.equal(ask(homeWith('moving', 'on', m)), 0, `${name}: the ${m} moves by itself`); }
  for (const m of OUT.slice(0, 3)) assert.equal(floors(homeWith('motion', 'on', m)), 1, `a sensor for motion on the ${m} is as before`);
  assert.ok(LISTS.seesPeople(homeWith('moving'), 'binary_sensor.s')); assert.ok(!LISTS.seesPeople(homeWith('moving'), 'light.l')); assert.ok(!LISTS.seesPeople({ states: {} }, 'binary_sensor.gone')); assert.ok(LISTS.TOUCHES.has('moving'));
});
test('a lamp that is controlled by a sensor of the class "moving" counts as controlled by motion', async () => {
  const { touchRead } = await at('motion-control.js'), by = async (dc, mate) => { const h = homeWith(dc, 'on', mate); h.states['automation.x'] = { state: 'on', attributes: { friendly_name: 'X' } }; h.callWS = async () => ({ config: { triggers: [{ entity_id: 'binary_sensor.s' }], actions: [{ target: { entity_id: 'light.l' } }] } }); const k = { _hass: h, isAdmin: () => true, _readOut: async () => null, _others: async () => {} }; await touchRead(k); await new Promise((r) => setTimeout(r, 5)); return k._touchControl; };
  assert.deepEqual(await by('motion'), { 'light.l': ['binary_sensor.s'] }); assert.deepEqual(await by('moving'), { 'light.l': ['binary_sensor.s'] }); assert.deepEqual(await by('moving', 'cover'), {}); assert.deepEqual(await by('vibration'), {});
});
test('there is one list of what tells that somebody is there, and every other place that names the classes has a reason', () => {
  const WHY = { 'away.js': 'a parcel that is seen, not a person', 'camera-data.js': 'which of the sensors of a camera is its motion', 'item-names.js': 'what a sensor is called', 'item-state.js': 'what can be connected to a model', 'sensor-places.js': 'how far it sees', 'text.js': 'the words for its states', 'zigbee-shapes.js': 'the shape of the device', 'zigbee3d.js': 'the shape of the device', 'sensors.js': 'whether the home has any sensor at all', 'pet-place.js': 'the door for the cat', 'home-lists.js': 'the list', 'bath-cools.js': 'a sensor for the water' };
  const names = readdirSync(new URL(F, import.meta.url)).filter((n) => n.endsWith('.js')), bad = names.filter((n) => !WHY[n] && /["']motion["'],\s*["']occupancy["']|["']occupancy["'],\s*["'](motion|presence)["']/.test(readFileSync(new URL(F + n, import.meta.url), 'utf8'))); assert.deepEqual(bad, []);
  for (const n of ['all-ok.js', 'floors.js', 'home.js', 'motion-control.js', 'motion-coverage.js', 'quick-card.js', 'room-day.js', 'time.js']) assert.match(readFileSync(new URL(F + n, import.meta.url), 'utf8'), /import \{[^}]*\bseesPeople\b[^}]*\} from "\.\/home-lists\.js"/, n);
});

// ---------- herbs ----------
const HERBS = ['chives', 'basil', 'parsley', 'thyme', 'mint'], item = (type, more) => ({ type, nameLabel: type, x: 1, y: 0, z: 1, aimDir: 0, m: TYPES[type].m.slice(), f: TYPES[type].f.slice(), ...more });
test('the five herbs have a pot when it is saved with them, within their size, green all year and without snow', () => {
  for (const type of HERBS) {
    const bareOne = kit.buildObject('fm_a0000001', item(type), 2.5), { o, material } = kit.buildObject('fm_a0000001', item(type, { pot: true }), 2.5, null, { month: 1, snow: true }), c = (q) => material[q.m].c, pot = o.d.filter((q) => c(q) === '#b5674a'), ys = o.d.flatMap((q) => q.p.filter((_, i) => i % 3 === 1)), h = TYPES[type].m[2]; assert.ok(pot.length, `${type} has a pot`);
    assert.ok(!bareOne.o.d.some((q) => bareOne.material[q.m].c === '#b5674a'), `${type} without it`); assert.ok(Math.min(...ys) > -0.2 && Math.abs(Math.max(...ys) - h) < h * 0.12, `${type}: ${Math.min(...ys)} to ${Math.max(...ys)} of ${h}`);
    assert.ok(o.d.some((q) => c(q) === TYPES[type].f[0]), `${type} is green in January`); assert.ok(!o.d.some((q) => q.snow || c(q) === '#eef3fb'), `${type}: no snow`); const low = pot.flatMap((q) => q.p.filter((_, i) => i % 3 === 0)); assert.ok(Math.max(...low) - Math.min(...low) <= Math.min(16, TYPES[type].m[0]), type);
    assert.ok(o.d.reduce((s, q) => s + q.i.length / 3, 0) < bareOne.o.d.reduce((s, q) => s + q.i.length / 3, 0) + 200, `${type}: few more triangles`);
  }
  assert.equal(kit.validItems('fm_a0000001', item('basil', { pot: true })), true); assert.notEqual(kit.validItems('fm_a0000001', item('basil', { pot: false })), true); assert.notEqual(kit.validItems('fm_a0000001', item('tomato', { pot: true })), true); assert.equal(kit.validItems('fm_a0000001', item('basil')), true);
});
const furnish = (await at('furnish-module.js')).default, { geometry } = await at('seasonal-items.js');
function garden(layer) {
  const scene = new THREE.Scene(), ground = new THREE.Mesh(new THREE.BoxGeometry(40, 0.02, 40), new THREE.MeshBasicMaterial()); ground.name = 'mark'; ground.position.y = -0.01; scene.add(ground);
  const k = { _fmStorage: layer, _pickGoal: [ground], _meshPerName: {}, _data: { ceilHeight: 2.5, object: [], furnishings: {}, room: [] }, _roomAt: () => null, _isLast: () => false, _collisionText: () => '', _collisionStart() {}, _itemsName: (n) => n, _drawNow() {}, _readStop: () => false, _ray: new THREE.Raycaster() };
  for (const [id, f] of Object.entries(layer)) { const { o } = kit.buildObject(id, f, 2.5); k._data.object.push(o); k._meshPerName[id] = o.d.map((part) => { const mesh = new THREE.Mesh(geometry(part), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); mesh.name = id; scene.add(mesh); k._pickGoal.push(mesh); return mesh; }); }
  scene.updateMatrixWorld(true); return Object.assign(Object.create(furnish), { k, turnedOn: true, draft: null, catalog: {}, layer: () => layer, notify() {}, draw() {}, showRatio() {}, clearRatio() {}, undoBars() {}, startPlace: () => ({ x: 0, z: 0 }), panel: { querySelector: () => null }, furnish: { begin() {}, drawBars() {} } });
}
test('a herb gets its pot on a table and a worktop, not in a bed, a planter or on the ground, and loses it when it is moved there', () => {
  const there = { fm_table001: item('diningTable', { x: 0, z: 0 }), fm_bed00001: item('raisedBed', { x: 6, z: 0 }), fm_bed00002: item('yardRaisedBed', { x: -6, z: 0 }), fm_bed00003: item('concretePlanter', { x: 0, z: 6 }), fm_bed00004: item('flowerbed', { x: 0, z: -6 }), fm_bed00005: item('grassPlanter', { x: 6, z: 6 }) };
  for (const type of HERBS) {
    const m = garden(there); m.fresh(); m.chooseType(type); const to = (x, z) => { m.draft.x = x; m.draft.z = z; m.land(true); return m.draft.pot; };
    assert.equal(to(0.3, 0), true, `${type} on the table`); for (const id of Object.keys(there).slice(1)) assert.equal(to(there[id].x, there[id].z), undefined, `${type} in ${there[id].type}`); assert.equal(to(12, 12), undefined, `${type} on the ground`); assert.equal(to(-0.3, 0), true, `${type} back on the table`);
  }
  const m = garden(there); m.fresh(); m.chooseType('globeLamp'); m.draft.x = 0; m.draft.z = 0; m.land(true); assert.ok(!('pot' in m.draft), 'nothing else gets a pot');
});
test('what is placed already stays as it is until it is moved, and a pot that is saved is kept when it is opened', () => {
  const old = item('basil', { x: 0.3, z: 0, y: 0.74 }), m = garden({ fm_table001: item('diningTable', { x: 0, z: 0 }), fm_old00001: copy(old), fm_old00002: { ...copy(old), x: -0.3, pot: true } }); m.openUp('fm_old00001'); assert.equal(m.draft.pot, undefined); assert.equal(m.draft.y, 0.74); m.turn(90); assert.equal(m.draft.pot, undefined); m.openUp('fm_old00002'); assert.equal(m.draft.pot, true);
});
test('furniture from a file: a herb on the table has a pot, one in a raised bed has not', async () => {
  const { places } = await at('plan-furniture.js'), plan = P.normPlan(house(RINGS.rect, { form: 'flat' })), walls = new Set(plan.wallList.map((w) => JSON.stringify([w.a, w.b]))), row = (type, x, z) => ({ type, name: type, x, z, storey: 0, aimDir: 0, m: TYPES[type].m.slice() }); let n = 0;
  const { fresh } = places(plan, { walls, list: [row('diningTable', 3, 3), row('basil', 3.2, 3), row('raisedBed', 7, 5), row('mint', 7, 5)] }, {}, { ...kit, TYPES, newItemId: () => `fm_x000000${++n}` }), by = Object.fromEntries(Object.values(fresh).map((f) => [f.type, f])); assert.equal(by.basil.pot, true); assert.equal(by.mint.pot, undefined); for (const [id, f] of Object.entries(fresh)) assert.equal(kit.validItems(id, f), true, f.type);
});
