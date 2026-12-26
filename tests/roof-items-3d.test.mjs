/* What belongs to a roof lands on it, in its slope and direction, on every shape of roof the card can draw, and is put away with it. What hangs from the ceiling starts there, and what is already in a home stays. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const elements = {};
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/');
globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get: (n) => elements[n], define: (n, t) => { elements[n] = t; } };
const W = '../custom_components/windowlit/www/windowlit/', json = async (path) => JSON.parse(await readFile(new URL(W + 'fn/' + path, import.meta.url), 'utf8'));
const THREE = await import(W + 'three.module.min.js'), kit = await import(W + 'fn/kit.js'), { TYPES, buildObject, layerOn, validItems } = kit; await kit.types(json);
const { buildHouseEverything } = await import(W + 'fn/planbuild.js'), { default: furnish } = await import(W + 'fn/furnish-module.js'), { Furnish } = await import(W + 'fn/furnish.js'), { roofAt } = await import(W + 'fn/roof-items.js');
await import(W + 'windowlit-card.js'); const Card = elements['windowlit-card'];

/* A house of 12 x 9 metres with two rooms, and a plot around it. */
const wall = (id, a, b) => ({ id, a, b, t: 0.2, storey: 0 });
const plan = (roof, more = {}) => ({ v: 1, use: true, ceilHeight: 2.4, building: { type: 'villa' }, wallList: [wall('v1', [0, 0], [12, 0]), wall('v2', [12, 0], [12, 9]), wall('v3', [12, 9], [0, 9]), wall('v4', [0, 9], [0, 0]), wall('v5', [6, 0], [6, 9])],
  room: [{ id: 'hall', nameLabel: 'Hall', p: [[0, 0], [6, 0], [6, 9], [0, 9]], storey: 0 }, { id: 'kitchen', nameLabel: 'Kitchen', p: [[6, 0], [12, 0], [12, 9], [6, 9]], storey: 0 }], openings: [], bodyList: [{ id: 'k1', storeys: 1, ceilHeight: 2.4, roof }], roof: roof.form, roofPitch: roof.slope, ridge: roof.ridge, ...more });
const HOMES = Object.fromEntries(await Promise.all(Object.entries({
  'gable along x': { form: 'gableRoof', slope: 27, ridge: 'x', eaves: 0.4 }, 'gable along z': { form: 'gableRoof', slope: 40, ridge: 'z', eaves: 0.4 }, 'low gable': { form: 'gableRoof', slope: 5, ridge: 'x', eaves: 0.4 },
  'one slope, 0': { form: 'monoPitch', slope: 8, slopeDir: 0, eaves: 0.3 }, 'one slope, 90': { form: 'monoPitch', slope: 14, slopeDir: 90, eaves: 0.3 }, hip: { form: 'hipRoof', slope: 30, ridge: 'x', eaves: 0.4 }, flat: { form: 'flat' }, none: { form: 'none' },
}).map(async ([name, roof]) => [name, await buildHouseEverything(plan(roof))])));
const mesh = ({ n, d }, wanted = () => true) => d.filter(wanted).map((part) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(part.p.map((v) => v / 100), 3)); g.setIndex(part.i); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); m.name = n; m.updateMatrixWorld(true); return m; });
const cast = (list, from, to, far = 50) => { const r = new THREE.Raycaster(new THREE.Vector3(...from), new THREE.Vector3(...to).normalize(), 0, far); return r.intersectObjects(list, false)[0]?.point || null; };
/* The top of the roof as it is drawn, measured with rays and not with the code that is tested. */
const cover = new Map(); const roofMeshes = (d) => { if (!cover.has(d)) cover.set(d, d.object.filter((o) => d.groups.roof.includes(o.n) && /^(tak|roof)_/.test(o.n) && !/gavel/.test(o.n)).flatMap((o) => mesh(o))); return cover.get(d); };
const top = (d, x, z) => cast(roofMeshes(d), [x, 30, z], [0, -1, 0])?.y;

/* Objects being edited in a drawn home. The pointer is a ray: where it starts and what it points at. */
function editor(d, layer = {}) {
  const said = [], roomAt = (x, z) => d.room.find((r) => x >= r.box[0] && x <= r.box[2] && z >= r.box[1] && z <= r.box[3]) || null, floors = d.object.filter((o) => /^golv_/.test(o.n)).flatMap((o) => mesh(o));
  const k = { _pickGoal: floors, _meshPerName: {}, _floorY: 0, _data: d, _displayMode: 0, _roomAt: roomAt, _isLast: () => false, _readStop: () => false, _collisionText: () => '', _collisionStart() {}, _itemsName: (n) => n, _drawNow() {}, _objBox: () => new Map(), _finShow() {}, _handAlign() {}, _cam: new THREE.PerspectiveCamera(), _pickUp() { return null; } };
  const m = Object.assign(Object.create(furnish), { k, turnedOn: true, draft: null, saving: false, catalog: {}, layer: () => layer, notify(t) { said.push(t); }, draw() {}, showRatio() {}, clearRatio() {}, rebuild: async () => {}, undoBars() {}, saveStart() {}, startPlace: () => ({ x: d.room[0].box[0] + 3, z: d.room[0].box[1] + 4.5 }), panel: { querySelector: () => null }, furnish: { begin() {}, drawBars() {}, hits: () => null } });
  m.write = async (change) => { change(layer); };
  const aim = (x, y, z) => { const from = new THREE.Vector3(x + 9, y + 14, z + 11); k._ray = new THREE.Raycaster(from, new THREE.Vector3(x, y, z).sub(from).normalize()); return k._ray; };
  k._pressHook = m.hook = () => {};
  return { m, k, layer, said, aim, type: (id) => { m.fresh(); m.chooseType(id); return m.draft; }, tap: (x, y, z) => { aim(x, y, z); m.press({}); return m.draft; } };
}
const ON_ROOF = Object.keys(TYPES).filter((id) => TYPES[id].mount === 'roof'), UPRIGHT = new Set(['roofVentPipe', 'coveredChimney']);
/* The largest gap between the thing and the roof, and how deep it lies in it, in metres: along five lines across the thing. What is upright is measured at its foot. */
function gaps(d, u) {
  const list = mesh(buildObject('fm_test01', { ...u, x: Math.round(u.x * 100) / 100, z: Math.round(u.z * 100) / 100, m: u.m.map(Math.round) }).o), v = u.aimDir * Math.PI / 180, [b, l] = [u.m[0] / 200, u.m[1] / 200], at = (p, q) => [u.x + p * Math.cos(v) + q * Math.sin(v), u.z - p * Math.sin(v) + q * Math.cos(v)];
  const under = (p, q) => { const [x, z] = at(p, q), low = cast(list, [x, -5, z], [0, 1, 0]), y = top(d, x, z); return low && y != null ? low.y - y : null; };
  if (UPRIGHT.has(u.type)) {   // every corner of its foot; it goes into the roof on the high side
    const pts = list.flatMap((q) => { const p = q.geometry.attributes.position; return Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getY(i), p.getZ(i)]); }), foot = Math.min(...pts.map((p) => p[1])), all = pts.filter((p) => p[1] < foot + 0.001).map(([x, y, z]) => y - top(d, x, z)); assert.ok(all.length >= 4, u.type);
    return { gap: Math.max(...all), deep: Math.min(...all.map((g) => -g)) - 0.025 };   // the cap or the cover is wider than the foot, so the foot may start up to 2.5 cm lower
  }
  const lines = [-0.9, -0.5, 0.03, 0.5, 0.9].map((q) => Array.from({ length: 121 }, (_, i) => under((i / 60 - 1) * b * 0.998, q * l)).filter((g) => g !== null));
  const low = lines.map((g) => { assert.ok(g.length, `${u.type}: nothing to measure`); return Math.min(...g); }); return { gap: Math.max(...low), deep: Math.max(...low.map((g) => -g)) };
}
/* A point on a side of the roof, well inside it. */
const SIDES = { 'gable along x': [[-3, -2.4], [3, 2.4]], 'gable along z': [[-3, 1], [3, -1]], 'low gable': [[-3, -2.2], [3, 2.2]], 'one slope, 0': [[-3, 0], [3, 1]], 'one slope, 90': [[-2, 1], [2, -1]], hip: [[0, -2.6], [0.5, 2.6]], flat: [[-3, 1], [3, -1]] };
const middle = (d) => { const b = d.room.map((r) => r.box); return [(Math.min(...b.map((q) => q[0])) + Math.max(...b.map((q) => q[2]))) / 2, (Math.min(...b.map((q) => q[1])) + Math.max(...b.map((q) => q[3]))) / 2]; };

test('every roof thing lies on every kind of roof, under the pointer, without a gap', () => {
  assert.ok(ON_ROOF.length >= 5); const turns = new Set(); let n = 0;
  for (const [name, sides] of Object.entries(SIDES)) for (const [dx, dz] of sides) for (const id of ON_ROOF) for (const turn of [0, 90]) {
    const d = HOMES[name], [cx, cz] = middle(d), x = cx + dx, z = cz + dz, y = top(d, x, z), e = editor(d); e.type(id); e.m.turn(turn); const u = e.tap(x, y, z), why = `${id} on ${name} at ${dx} ${dz}, turned ${turn}`;
    assert.ok(Math.hypot(u.x - x, u.z - z) < 0.001, why + ': not under the pointer'); assert.equal(u.roof, true, why);
    const { gap, deep } = gaps(d, u); assert.ok(gap <= 0.02 && deep <= 0.02, `${why}: gap ${gap.toFixed(3)}, deep ${deep.toFixed(3)}`); n++;
    const slope = /flat/.test(name) ? 0 : { 'gable along x': 27, 'gable along z': 40, 'low gable': 5, 'one slope, 0': 8, 'one slope, 90': 14, hip: 30 }[name];
    if (!slope) { assert.equal(u.aimDir, turn, why); assert.match(e.said.at(-1), /^On a flat roof\./); } else { assert.match(e.said.at(-1), new RegExp(`^On the roof, which slopes ${slope}°\\.`)); if (!UPRIGHT.has(id)) { turns.add(u.aimDir); const v = u.aimDir * Math.PI / 180; assert.ok(top(d, x + Math.sin(v) * 0.5, z + Math.cos(v) * 0.5) < y - 0.03, why + ': the low side is the front'); } }
    if (UPRIGHT.has(id)) assert.deepEqual(u.m, TYPES[id].m, why);
  }
  assert.deepEqual([...turns].sort((a, b) => a - b), [0, 90, 180, 270]); assert.equal(n, 7 * 2 * ON_ROOF.length * 2);
});
test('on a flat roof the drawings lie flat, and the thing is as long on every slope', () => {
  const long = (u) => Math.hypot(u.m[1], u.m[1] * Math.tan(Math.atan(roofAt(HOMES['gable along z'], u.x, u.z).fall)));
  for (const id of ['solarRoofPanels', 'roofLadder', 'roofHatch']) {
    const d = HOMES.flat, [x, z] = middle(d), e = editor(d); e.type(id); const u = e.tap(x - 3, top(d, x - 3, z), z), list = mesh(buildObject('fm_test01', u).o), box = new THREE.Box3(); for (const m of list) box.expandByObject(m);
    assert.ok(box.max.y - box.min.y < 0.14, `${id} is ${box.max.y - box.min.y} high`); const { d: w } = { d: u.m[1] };
    const s = editor(HOMES['gable along z']), [sx, sz] = middle(HOMES['gable along z']); s.type(id); const v = s.tap(sx - 3, top(HOMES['gable along z'], sx - 3, sz), sz); assert.ok(Math.abs(long(v) - w) < 12, `${id}: ${long(v)} and ${w}`);
  }
});
test('no roof: the card says so and the thing stands on the ground as before; back on the roof it leans again', () => {
  for (const id of ON_ROOF) {
    const d = HOMES['gable along x'], [cx, cz] = middle(d), e = editor(d); e.type(id); const on = e.tap(cx - 3, top(d, cx - 3, cz - 2.4), cz - 2.4), m = on.m.slice(), aimDir = on.aimDir, y = on.y;
    e.aim(cx + 20, 0, cz); e.m.press({}); let u = e.m.draft; assert.ok(Math.abs(u.x - cx - 20) < 0.1); assert.equal(u.y, 0, id); assert.equal(u.roof, false); assert.match(e.said.at(-1), /^There is no roof here\. Outside the rooms, stands on/, id);
    TYPES[id].m.forEach((v, k) => assert.ok(Math.abs(u.m[k] - v) <= 2, `${id} has its own size on the ground: ${u.m}`)); u = e.tap(cx - 3, top(d, cx - 3, cz - 2.4), cz - 2.4); assert.ok(u.m.every((v, k) => Math.abs(v - m[k]) <= 1)); assert.equal(u.aimDir, aimDir); assert.ok(Math.abs(u.y - y) < 0.01);
  }
  const e = editor(HOMES.none); e.m.outdoorPlace = () => ({ x: 20, z: 20 }); const u = e.type('roofHatch'); assert.deepEqual([u.x, u.z, u.y], [20, 20, 0]); assert.match(e.m.placeText(), /^There is no roof here\. Outside the rooms/);
});
test('a new thing starts in the middle of a side, and says when it reaches outside it', () => {
  for (const [name, d] of Object.entries(HOMES)) if (name !== 'none') { const e = editor(d), u = e.type('roofHatch'); assert.equal(u.roof, true, name); const { gap, deep } = gaps(d, u); assert.ok(gap <= 0.02 && deep <= 0.02, name); assert.doesNotMatch(e.m.placeText(), /outside/, name); }
  const d = HOMES['gable along x'], [cx, cz] = middle(d), e = editor(d); e.type('solarRoofPanels'); e.tap(cx - 3, top(d, cx - 3, cz - 0.6), cz - 0.6); assert.match(e.said.at(-1), /Part of it reaches outside this side of the roof\.$/);
});
test('the size and the rotation follow the slope, and a thing that stands upright can be turned', () => {
  const d = HOMES['gable along x'], [cx, cz] = middle(d), e = editor(d); e.type('solarRoofPanels'); const u = e.tap(cx - 3, top(d, cx - 3, cz - 2.4), cz - 2.4), a = u.aimDir;
  const set = (f, value) => e.m.others({ target: { dataset: { f }, value: String(value) } }, false); set('m1', 160); assert.equal(u.m[1], 160); assert.ok(Math.abs(u.m[2] - 90) < 3, String(u.m[2])); let g = gaps(d, u); assert.ok(g.gap <= 0.02 && g.deep <= 0.02);
  set('m2', 400); assert.ok(u.m[2] < 95, 'the slope decides the height'); set('aimDir', 33); assert.equal(u.aimDir, a); e.m.turn(15); assert.equal(u.aimDir, a); assert.equal(e.said.at(-1), 'It follows the slope of the roof.');
  e.type('coveredChimney'); const c = e.tap(cx - 3, top(d, cx - 3, cz - 2.4), cz - 2.4); e.m.turn(45); assert.equal(c.aimDir, 45); g = gaps(d, c); assert.ok(g.gap <= 0.02 && g.deep <= 0.02); set('m0', 100); assert.equal(c.m[0], 100); g = gaps(d, c); assert.ok(g.gap <= 0.02 && g.deep <= 0.02);
});
test('dragged over the roof it follows the pointer from side to side, down to the ground and back', () => {
  const d = HOMES['gable along x'], [cx, cz] = middle(d), e = editor(d); e.type('roofHatch'); e.tap(cx - 3, top(d, cx - 3, cz - 2.4), cz - 2.4); const u = e.m.draft; delete e.k._pressHook;
  const f = Object.assign(Object.create(Furnish.prototype), { m: e.m, k: e.k, theRay: (ev) => e.aim(...ev.at), hits: (ev) => new THREE.Vector3(...ev.at), snapped: null }); e.m.furnish = f; f.drawBars = () => {};
  const grip = [u.x + 0.1, top(d, u.x + 0.1, u.z + 0.1), u.z + 0.1], el = { addEventListener() {}, setPointerCapture() {}, classList: { add() {} } }; globalThis.document ??= { addEventListener() {} }; e.k._canvas = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }) };
  f.beginPull({ at: grip, stopImmediatePropagation() {}, preventDefault() {}, pointerId: 1, clientX: 0, clientY: 0 }, el, 0, 0);
  const to = (x, z, y = top(d, x, z)) => { f.drag.e = { at: [x, y, z] }; f.drag.freely = true; f.perform(); return e.m.draft; };
  for (const [x, z] of [[cx - 2, cz - 1.5], [cx + 1, cz + 2], [cx + 4, cz + 3]]) { const v = to(x, z), g = gaps(d, v); assert.ok(Math.hypot(v.x + 0.1 - x, v.z + 0.1 - z) < 0.02, `${v.x} ${v.z}`); assert.ok(g.gap <= 0.02 && g.deep <= 0.02); assert.equal(v.aimDir, z < cz ? 180 : 0); }
  let v = to(cx + 15, cz, 0); assert.equal(v.y, 0); assert.ok(Math.hypot(v.x - cx - 15, v.z - cz) < 1.5, 'the grip is close to the pointer on the ground'); v = to(cx - 2, cz - 2); assert.equal(v.roof, true); assert.ok(gaps(d, v).gap <= 0.02);
});

const item = (type, x, z, y, more = {}) => ({ type, nameLabel: type, x, z, y, aimDir: 0, m: TYPES[type].m.slice(), f: TYPES[type].f.slice(), ...more });
test('what is already in a home stays where it is until it is moved, and nothing new is saved', async () => {
  const d = HOMES['gable along x'], [cx, cz] = middle(d);
  for (const id of [...ON_ROOF, 'hangingRings', 'boardedSlopedCeiling']) {
    const layer = { fm_old00001: item(id, cx - 3, cz - 2, 0) }, before = structuredClone(layer), e = editor(d, layer), { m } = e; m.openUp('fm_old00001'); assert.equal(m.modified(), false, id); assert.equal(m.draft.y, 0); assert.match(e.said.at(-1), /stands on/, id);
    m.others({ target: { dataset: { f: 'm2' }, value: String(TYPES[id].m[2]) } }, true); assert.equal(m.draft.y, 0, id + ' stays with a new height'); assert.deepEqual(m.draft.m, TYPES[id].m); assert.deepEqual(layer, before);
    m.draft.x += 0.5; m.land(true); assert.ok(m.draft.y > 1, id + ' gets its place when it is moved'); await m.save(); assert.deepEqual(Object.keys(layer.fm_old00001).sort(), ['aimDir', 'f', 'm', 'nameLabel', 'type', 'x', 'y', 'z']); assert.equal(validItems('fm_old00001', layer.fm_old00001), true);
    const saved = structuredClone(layer); m.draft = null; m.openUp('fm_old00001'); assert.equal(m.modified(), false, id); if (ON_ROOF.includes(id)) { assert.equal(m.draft.roof, true, id); const g = gaps(d, m.draft); assert.ok(g.gap <= 0.02 && g.deep <= 0.03, `${id} as it is saved: ${JSON.stringify(g)}`); } else assert.match(e.said.at(-1), /hangs from the ceiling/); m.land(true); assert.ok(Math.abs(m.draft.y - saved.fm_old00001.y) < 0.012, id); assert.deepEqual(layer, saved);
  }
});
test('rings, a boarded ceiling and what else hangs there start at the ceiling of the room', () => {
  const d = structuredClone(HOMES['gable along x']); d.room[0].ceilHeight = 2.2; const e = editor(d);
  const HANGS = Object.keys(TYPES).filter((id) => TYPES[id].modeKey === 'roof' && TYPES[id].upDrawn === 0); assert.ok(HANGS.includes('hangingRings') && HANGS.includes('boardedSlopedCeiling'));
  for (const id of HANGS) for (const [room, ceil] of [[0, 2.2], [1, 2.4]]) {
    e.type(id); const [x1, z1, x2, z2] = d.room[room].box, u = e.m.draft; u.x = (x1 + x2) / 2; u.z = (z1 + z2) / 2; e.m.land(true); const ys = buildObject('fm_test01', u, d.ceilHeight).o.d.flatMap(({ p }) => p.filter((_, i) => i % 3 === 1)), floor = e.m.hangBase(u);
    assert.ok(Math.abs(Math.max(...ys) / 100 - floor - ceil) < 0.012, `${id}: ${Math.max(...ys)}`); assert.match(e.m.placeText(), /hangs from the ceiling/); const q = Furnish.prototype.measure.call({ m: Object.assign(e.m, { lampLong: () => false }), k: e.k }); assert.ok(Math.abs(q.y1 - u.y) < 1e-9 && Math.abs(q.y2 - floor - ceil) < 0.01, id + ': the frame');
    e.m.draft.m[2] = 40; e.m.land(true); assert.ok(Math.abs(e.m.draft.y + 0.4 - floor - ceil) < 0.012, 'a new height hangs too');
  }
  e.type('hangingRings'); Object.assign(e.m.draft, { x: 40, z: 40 }); e.m.land(true); assert.equal(e.m.draft.y, 0, 'no room, no ceiling');
});

test('a light frame, a hanging lantern and a track with spots hang from the ceiling, also over a table, and those already in a home stay', async () => {
  const d = structuredClone(HOMES['gable along x']); d.room[0].ceilHeight = 2.2; const [x1, z1, x2, z2] = d.room[0].box, x = (x1 + x2) / 2, z = (z1 + z2) / 2;
  for (const id of ['lightFrame', 'hangLantern', 'trackRail']) {
    const e = editor(d); e.k._pickGoal.push(...mesh(buildObject('fm_table001', item('diningTable', x, z, 0.04)).o)); e.type(id); Object.assign(e.m.draft, { x, z }); e.m.land(true); const u = e.m.draft;
    const ys = buildObject('fm_test01', u, d.ceilHeight).o.d.flatMap(({ p }) => p.filter((_, i) => i % 3 === 1)); assert.ok(Math.abs(Math.max(...ys) / 100 - e.m.hangBase(u) - 2.2) < 0.012, `${id} reaches ${Math.max(...ys)}`); assert.match(e.m.placeText(), /hangs from the ceiling/, id);
    for (const y of [0.04, 0.78]) {   // on the floor, and on a table
      const layer = { fm_old00001: item(id, x, z, y) }, before = structuredClone(layer), o = editor(d, layer); o.m.openUp('fm_old00001'); assert.equal(o.m.modified(), false, id); assert.equal(o.m.draft.y, y); o.m.land(true); assert.equal(o.m.draft.y, y, id + ' stays'); assert.deepEqual(layer, before);
      o.m.draft.x += 0.5; o.m.land(true); assert.ok(Math.abs(o.m.draft.y + o.m.draft.m[2] / 100 - 2.24) < 0.012, `${id} hangs when it is moved: ${o.m.draft.y}`);
    }
  }
});

/* The house as the card builds it, up to where the ground and the lamps are added. */
function built(d0, layer) {
  const { d } = layerOn({ ...d0, material: { ...d0.material } }, layer), k = Object.create(Card.prototype), stop = new Error('built');
  Object.assign(k, { _level: { shadows: false }, _e: 0, _roofMat: [] }); Object.defineProperties(k, Object.fromEntries(['_neighbourVision', '_poleVision', '_drawNow'].map((n) => [n, { value: n === '_neighbourVision' ? () => { throw stop; } : () => {} }])));
  assert.throws(() => k._buildScen(d), (e) => e === stop);
  return { k, seen: (name) => k._meshPerName[name].every((m) => { for (let o = m; o; o = o.parent) if (!o.visible) return false; return true; }), roof: (e) => { k._e = e; k._applyE(); } };
}
test('the things are put away with the roof and come back with it, but not what stands on the ground', async () => {
  const { default: floorsModule, Floors } = await import(W + 'fn/floors.js');
  for (const name of Object.keys(SIDES)) {
    const d = HOMES[name], [cx, cz] = middle(d), layer = {}, e = editor(d, layer), ids = []; for (const id of ON_ROOF) { e.type(id); const [dx, dz] = SIDES[name][0]; e.tap(cx + dx, top(d, cx + dx, cz + dz), cz + dz); ids.push(e.m.draft.id = `fm_r${id.toLowerCase().slice(0, 14)}`); const { type, x, z, y, aimDir, m, f } = e.m.draft; layer[ids.at(-1)] = { type, nameLabel: id, x, z, y, aimDir, m, f }; }
    ON_ROOF.forEach((id, i) => { layer[`fm_under00${i}`] = item(id, cx - 3, cz + 1, 0); layer[`fm_garden0${i}`] = item(id, cx + 20, cz, 0); });
    const { k, seen, roof } = built(d, layer), ground = Object.keys(layer).filter((id) => !ids.includes(id)); roof(0); for (const id of Object.keys(layer)) assert.ok(seen(id), `${name} ${id}`);
    roof(1); for (const id of ids) assert.equal(seen(id), false, `${name} ${id}`); for (const id of ground) assert.equal(seen(id), true, `${name} ${id}`);
    roof(0.5); assert.equal(seen(ids[0]), true); assert.ok(k._meshPerName[ids[0]].every((m) => m.material.opacity < 1 && m.parent === k._roof), 'they fade and lift with it'); roof(0); for (const id of ids) assert.ok(seen(id));
    const F = Floors || floorsModule; if (F && F.prototype && F.prototype.storeyOf) for (const id of ids) assert.equal(F.prototype.storeyOf.call({ info: () => ({ h: 2.7 }) }, k._meshPerName[id][0]), -1, 'it belongs to no floor');
  }
});
test('a thing on the roof is shown with the roof, a sofa from inside, and the view comes back', () => {
  const modes = [], k = { _displayMode: 1, _withoutMotion: () => true, _assignDisplayMode(v) { modes.push(v); this._displayMode = v; }, _controls: { target: new THREE.Vector3(), update() {} }, _cam: new THREE.PerspectiveCamera(), _drawNow() {} };
  let on = true; const f = Object.assign(Object.create(Furnish.prototype), { k, m: { onRoof: () => on } }); f.indoors(); assert.deepEqual(modes, [0]); k._fmView = { p: new THREE.Vector3(1, 1, 1), t: new THREE.Vector3(), shown: 1 }; f.leave(true); assert.deepEqual(modes, [0, 1]);
  on = false; k._displayMode = 0; f.indoors(); assert.equal(k._displayMode, 1); f.indoors(); assert.equal(modes.length, 3);
});
test('things that come along with another one, or with a block, find the roof too', () => {
  const d = HOMES['one slope, 90'], [cx, cz] = middle(d), e = editor(d), f = { ...item('solarRoofPanels', cx - 1, cz, 0), aimDir: 10 }, at = e.m.roofPlace(f.type, TYPES[f.type], f); const g = gaps(d, { ...f, ...at }); assert.ok(g.gap <= 0.02 && g.deep <= 0.02);
  assert.equal(e.m.roofPlace(f.type, TYPES[f.type], { ...f, x: 60 }), null); assert.equal(e.m.roofPlace('sofa', TYPES.sofa, item('sofa', cx, cz, 0)), null);
  const layer = { fm_panel001: { ...f, ...at } }; e.m.layer = () => layer; e.m.draft = { ...item('sofa', cx + 1, cz, 0), id: 'fm_sofa0001' }; e.k._scen = new THREE.Scene(); e.k._meshPerName = {}; e.m.including = []; e.m.withAdd('fm_panel001'); e.m.draft.x += 1; const M = e.m.withEntries(); assert.equal(M.error, undefined);
  const moved = M.poster.fm_panel001; assert.equal(moved.x, Math.round((f.x + 1) * 100) / 100); const h = gaps(d, moved); assert.ok(h.gap <= 0.02 && h.deep <= 0.02); assert.notEqual(moved.y, layer.fm_panel001.y);
});

test('a shed from the catalogue has a roof that can turn white: a part of its own, and only outdoors', () => {
  for (const type of ['yardPlayhouse', 'yardWoodStore', 'yardNeighbourShed']) {
    const t = TYPES[type], { o } = buildObject('fm_1', { type, x: 0, y: 0, z: 0, aimDir: 0, m: t.m, f: t.f });
    const white = o.d.filter((part) => part.snow);
    assert.equal(white.length, 1, type);
    const height = (part) => Math.max(...part.p.filter((_, i) => i % 3 === 1));
    assert.equal(height(white[0]), Math.max(...o.d.map(height)), `${type}: the highest part is the roof`);
  }
  for (const [type, share] of [['sandbox', 0.6], ['yardSandbox', 0.6], ['yardManhole', 0.9]]) {
    const t = TYPES[type], { o } = buildObject('fm_1', { type, x: 0, y: 0, z: 0, aimDir: 0, m: t.m, f: t.f }), white = o.d.filter((part) => part.snow);
    assert.equal(white.length, 1, type); assert.ok(o.d.length > 1, `${type}: not all of it is white`);
    const wide = (q, a) => { const v = q.p.filter((_, i) => i % 3 === a); return Math.max(...v) - Math.min(...v); };
    assert.ok(wide(white[0], 0) * wide(white[0], 2) > share * t.m[0] * t.m[1], `${type}: the snow covers it`);
  }
  for (const type of ['playhouse', 'pitchedShed', 'porchPlayhouse', 'slopedWoodStore', 'sheetPatioRoof', 'cornerPatioRoofLeft', 'cornerPatioRoofRight', 'carport', 'patioRoof']) {
    const t = TYPES[type], { o } = buildObject('fm_1', { type, x: 0, y: 0, z: 0, aimDir: 0, m: t.m, f: t.f }), white = o.d.filter((part) => part.snow);
    assert.equal(white.length, 1, type); const v = (a) => white[0].p.filter((_, i) => i % 3 === a), wide = (a) => Math.max(...v(a)) - Math.min(...v(a));
    assert.ok(wide(0) * wide(2) > 0.9 * t.m[0] * t.m[1] && Math.max(...v(1)) > 0.95 * t.m[2], `${type}: the snow covers the roof`);
    assert.ok(Math.min(...v(1)) > 0.5 * t.m[2], `${type}: no snow on the walls or the posts`);
  }
  const inside = Object.entries(TYPES).filter(([, t]) => t.place !== 'outdoor' && t.form && !t.lm).slice(0, 60);
  for (const [type, t] of inside) assert.ok(!buildObject('fm_1', { type, x: 0, y: 0, z: 0, aimDir: 0, m: t.m, f: t.f }).o.d.some((part) => part.snow), type);
});

test('a roof drawn as panels has the colour of its building, and its gable that of the wall', async () => {
  const corners = [[0, 2.4, 0], [12, 2.4, 0], [12, 4.4, 4.5], [0, 4.4, 4.5]], panels = [{ corners, offset: [0, -0.18, 0] }, { corners: corners.slice(0, 3), offset: [0, 0, 0.2], wall: true }];
  const look = async (roof) => { const d = await buildHouseEverything(plan({ form: 'gableRoof', slope: 27, ridge: 'x', eaves: 0.4, panels, ...roof })), of = (re) => d.object.find((o) => re.test(o.n)).d[0].m; return { d, roof: of(/^roof_/), gable: of(/^gable_/) }; };
  const own = await look({ colour: '#7a2f28' }); assert.equal(own.d.material[own.roof].c, '#7a2f28'); assert.equal(own.gable, 'wall'); assert.equal((await look({})).roof, 'roof');
});

/* ---- the roof of a carport, a patio or a shed from the catalogue ---- */
const CARRIERS = Object.keys(TYPES).filter((id) => TYPES[id].carries === 'roof');
/* The home with things in it, as the card has it: what a ray from above meets on the things with a roof counts as roof. */
function furnished(d0, layer) { const { d } = layerOn({ ...d0, material: { ...d0.material } }, layer); cover.set(d, [...roofMeshes(d0), ...d.object.filter((o) => layer[o.n] && CARRIERS.includes(layer[o.n].type)).flatMap((o) => mesh(o))]); return d; }
const saved = ({ type, x, z, y, aimDir, m, f }) => ({ type, nameLabel: type, x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, y, aimDir, m, f });
const even = (d, u, why, near = 0.025) => { const g = gaps(d, u); assert.ok(g.gap <= near && g.deep <= near, `${why}: gap ${g.gap.toFixed(3)}, deep ${g.deep.toFixed(3)}`); };

test('solar panels lie on the roof of a carport, a patio roof and a shed, in its slope and direction, however it is turned', () => {
  for (const id of ['carport', 'patioRoof', 'sheetPatioRoof', 'pitchedShed', 'yardNeighbourShed', 'woodshed']) assert.ok(CARRIERS.includes(id), id); let sloping = 0;
  for (const id of CARRIERS) for (const aimDir of [0, 90, 215]) {
    const layer = { fm_carrier01: item(id, 30, 5, 0, { aimDir }) }, d = furnished(HOMES.none, layer), v = aimDir * Math.PI / 180, q = TYPES[id].m[1] < 150 ? 0 : TYPES[id].m[1] / 400, x = 30 + q * Math.sin(v), z = 5 + q * Math.cos(v);
    for (const type of ON_ROOF) {
      const e = editor(d, layer), why = `${type} on ${id} turned ${aimDir}`; e.type(type); if (type === 'solarRoofPanels') { e.m.others({ target: { dataset: { f: 'm0' }, value: '90' } }, false); e.m.others({ target: { dataset: { f: 'm1' }, value: '80' } }, false); }
      const u = e.tap(x, top(d, x, z), z); assert.ok(Math.hypot(u.x - x, u.z - z) < 0.001, why); assert.equal(u.roof, true, why); assert.ok(u.y > 1, why); if (type === 'solarRoofPanels' || UPRIGHT.has(type)) even(d, u, why, /PatioRoof/.test(id) ? 0.032 : 0.025);   // the strips over its joints are 3 cm high
      const w = u.aimDir * Math.PI / 180, fall = top(d, x, z) - top(d, x + Math.sin(w) * 0.1, z + Math.cos(w) * 0.1);
      if (/slopes/.test(e.said.at(-1))) { if (!UPRIGHT.has(type)) { sloping++; assert.ok(fall > 0.005, why + ': the low side is the front'); } } else assert.match(e.said.at(-1), /^On a flat roof\./, why);
    }
  }
  assert.ok(sloping >= 9, String(sloping));
});
test('a new thing starts on a roof with room for it: the house before a small woodshed, and a carport where the house has no roof', () => {
  const [cx, cz] = middle(HOMES.none), shed = { fm_carrier01: item('woodshed', cx - 3, cz + 6, 0) }, port = { fm_carrier01: item('carport', cx + 12, cz, 0) };
  let e = editor(furnished(HOMES['gable along x'], shed), shed); e.m.startPlace = () => ({ x: cx - 3, z: cz + 6 }); let u = e.type('solarRoofPanels'); assert.equal(u.roof, true); assert.ok(Math.abs(u.z - cz) < 4.5, 'on the house, also when the woodshed is nearer');
  e = editor(furnished(HOMES.none, port), port); u = e.type('solarRoofPanels'); assert.equal(u.roof, true); assert.deepEqual([Math.round(u.x * 10), Math.round(u.z * 10)], [Math.round(cx * 10) + 120, Math.round(cz * 10)]); even(e.k._data, u, 'carport');
  e = editor(furnished(HOMES.none, shed), shed); u = e.type('solarRoofPanels'); assert.equal(u.roof, true, 'a small roof is better than none'); assert.match(e.m.placeText(), /reaches outside/);
});
test('what lies on a carport is not put away with the roof of the house, and a carport is known without the catalogue', async () => {
  const [cx, cz] = middle(HOMES['gable along x']), layer = { fm_carrier01: item('carport', cx + 12, cz, 0) }, d = furnished(HOMES['gable along x'], layer), e = editor(d, layer); e.type('solarRoofPanels'); layer.fm_onport01 = saved(e.tap(cx + 12, top(d, cx + 12, cz), cz)); e.tap(cx - 3, top(d, cx - 3, cz - 2.4), cz - 2.4); layer.fm_onhouse1 = saved(e.m.draft);
  const { seen, roof } = built(HOMES['gable along x'], layer); roof(1); assert.equal(seen('fm_onport01'), true); assert.equal(seen('fm_carrier01'), true); assert.equal(seen('fm_onhouse1'), false); roof(0); assert.ok(seen('fm_onhouse1') && seen('fm_onport01'));
  const plain = await import(W + 'fn/kit.js?without-the-catalogue'), raw = Object.fromEntries(CARRIERS.map((id, i) => [`fm_plain00${i}`, item(id, 0, 0, 0)])); await plain.templates(raw); for (const [id, f] of Object.entries(raw)) assert.equal(plain.buildObject(id, f).o.carries, true, f.type);
});
test('a carport that is moved and turned takes along what lies on it, and what stays on a shed follows its slope', () => {
  for (const id of ['carport', 'pitchedShed']) {
    const layer = { fm_carrier01: item(id, 30, 5, 0) }, d = furnished(HOMES.none, layer), e = editor(d, layer); e.type('solarRoofPanels'); Object.assign(e.m.draft, { m: [120, 100, 10] }); layer.fm_panel0001 = saved(e.tap(30.4, top(d, 30.4, 5.5), 5.5)); layer.fm_panel0002 = saved(e.tap(29, top(d, 29, 4.6), 4.6));
    const d2 = furnished(HOMES.none, layer), o = editor(d2, layer); o.k._scen = new THREE.Scene(); o.m.including = []; o.m.openUp('fm_carrier01'); o.m.withAdd('fm_panel0001'); Object.assign(o.m.draft, { x: 38, z: 9, aimDir: 90 }); o.m.land(true); const M = o.m.withEntries(); assert.equal(M.error, undefined);
    const now = { fm_carrier01: { ...layer.fm_carrier01, x: 38, z: 9, aimDir: 90 } }, moved = M.poster.fm_panel0001; assert.deepEqual(moved.m, layer.fm_panel0001.m); even(furnished(HOMES.none, now), { ...moved, aimDir: moved.aimDir }, id + ': it lies on it in the new place'); assert.ok(Math.hypot(moved.x - 38.5, moved.z - 8.6) < 0.02, `${id}: ${moved.x} ${moved.z}`);
    o.k._pickGoal.push(...mesh({ n: 'golv_step', d: [{ p: [3780, 30, 880, 3820, 30, 880, 3820, 30, 920, 3780, 30, 920], i: [0, 2, 1, 0, 3, 2] }] })); o.k._ytGoalG = o.k._ytGoalL = null; o.m.land(true); assert.equal(o.m.draft.y, 0.3); assert.ok(Math.abs(o.m.withEntries().poster.fm_panel0001.y - moved.y - 0.3) < 0.002, 'it is lifted as much as the carport, whatever the ground is under the panel');
    const s = editor(d2, layer); s.k._scen = new THREE.Scene(); s.m.including = []; s.m.openUp('fm_panel0001'); s.m.withAdd('fm_panel0002'); s.m.draft.z -= 0.3; s.m.land(true); const p = s.m.withEntries().poster.fm_panel0002; assert.ok(Math.abs(p.z - 4.3) < 0.011); even(d2, p, id + ': the other panel follows the slope');
  }
});

/* ---- the roof is changed afterwards ---- */
const onHouse = (name) => { const d = HOMES[name], [cx, cz] = middle(d), [dx, dz] = SIDES[name][0], layer = {}; for (const id of ON_ROOF) { const e = editor(d); e.type(id); layer[`fm_r${id.toLowerCase().slice(0, 14)}`] = saved(e.tap(cx + dx, top(d, cx + dx, cz + dz), cz + dz)); } return layer; };
test('nothing is said to be off the roof when the roof is as before, or when it stands on the ground', () => {
  for (const name of Object.keys(SIDES)) {
    const d = HOMES[name], [cx, cz] = middle(d), layer = onHouse(name); ON_ROOF.forEach((id, i) => { layer[`fm_under00${i}`] = item(id, cx - 3, cz + 1, 0.04); layer[`fm_garden0${i}`] = item(id, cx + 20, cz, 0); }); layer.fm_sofa00001 = item('sofa', cx, cz, 3);
    const { m } = editor(d, layer); assert.deepEqual(m.roofLost().map((q) => q.f.type), [], name); assert.equal(m.roofLostHtml(''), ''); assert.equal(m.roofNews(), '');
  }
});
test('when the roof is changed the card names what must be moved, moves nothing by itself, and puts it on the new roof when asked', async () => {
  const higher = await buildHouseEverything({ ...plan({ form: 'gableRoof', slope: 27, ridge: 'x', eaves: 0.4 }), ceilHeight: 2.9, bodyList: [{ id: 'k1', storeys: 1, ceilHeight: 2.9, roof: { form: 'gableRoof', slope: 27, ridge: 'x', eaves: 0.4 } }] });
  let n = 0; for (const [from, to] of [['gable along x', 'gable along z'], ['gable along x', 'flat'], ['gable along x', 'hip'], ['flat', 'one slope, 90'], ['one slope, 0', 'gable along x'], ['gable along x', higher]]) {
    const d = typeof to === 'string' ? HOMES[to] : higher, why = `${from} to ${typeof to === 'string' ? to : 'a higher house'}`, layer = onHouse(from), before = structuredClone(layer), e = editor(d, layer), { m } = e, undo = []; m.undoBars = (text, old) => undo.push([text, old]);
    const lost = m.roofLost(); if (/hip/.test(why)) assert.ok(lost.length >= 3, why); else assert.equal(lost.length, ON_ROOF.length, why + ': ' + lost.map((q) => q.f.type)); assert.deepEqual(layer, before, why + ': nothing is moved');
    const news = m.roofNews(); assert.match(news, new RegExp(`^${lost.length} things no longer fit the roof: `)); for (const { f } of lost) assert.ok(news.includes(f.nameLabel), f.nameLabel); assert.equal(m.roofNews(), '', 'said once'); const html = m.roofLostHtml(''); for (const { id } of lost) assert.ok(html.includes(`data-v="${id}"`)); assert.match(html, /data-fm="roofback"/);
    const reach = lost.filter(({ id }) => html.split('<li>').some((li) => li.includes(`"${id}"`) && li.includes('(part of it will reach outside the roof)'))).map(({ id }) => id);   // it was put over a ridge or a corner of the new roof
    await m.roofPutBack(); assert.deepEqual(m.roofLost().map((q) => [q.id, q.off]), reach.map((id) => [id, false]), why); if (reach.length) assert.match(m.roofLostHtml(''), /\(part of it reaches outside the roof\)/); assert.equal(undo.length, 1); assert.deepEqual(undo[0][1], Object.fromEntries(lost.map(({ id }) => [id, before[id]])), 'it can be undone');
    for (const [id, f] of Object.entries(layer)) { assert.equal(validItems(id, f), true); assert.deepEqual([f.x, f.z], [before[id].x, before[id].z], 'it stays where it is, seen from above'); if (!reach.includes(id)) { even(d, f, `${why}, ${f.type}`); n++; } }
  }
  assert.ok(n >= 5 * ON_ROOF.length - 2, String(n));
});
test('a roof that is gone, a locked thing and a carport that is taken away are told too, and one that is opened says what is wrong', async () => {
  const layer = onHouse('gable along x'), ids = Object.keys(layer), none = editor(HOMES.none, layer), before = structuredClone(layer); assert.equal(none.m.roofLost().length, ids.length); assert.ok(none.m.roofLost().every((q) => q.to === null)); assert.match(none.m.roofLostHtml(''), /there is no roof under it/); assert.doesNotMatch(none.m.roofLostHtml(''), /roofback/); await none.m.roofPutBack(); assert.deepEqual(layer, before);
  none.m.openUp(ids[0]); assert.match(none.said.at(-1), /The roof it was on is gone\. Move or remove it\./); assert.doesNotMatch(none.said.at(-1), /stands on/); assert.equal(none.m.modified(), false);
  const e = editor(HOMES.flat, layer); e.k._isLast = (_, id) => id === ids[0]; layer[ids[1]].nameLabel = 'My <b>roof</b>'; assert.match(e.m.roofLostHtml(''), /\(locked\)/); assert.match(e.m.roofLostHtml(''), /My &lt;b&gt;roof/); await e.m.roofPutBack(); assert.deepEqual(layer[ids[0]], before[ids[0]], 'a locked thing is not moved'); assert.deepEqual(e.m.roofLost().map((q) => q.id), [ids[0]]);
  const old = onHouse('gable along x'), id = Object.keys(old).find((k) => old[k].type === 'solarRoofPanels'), o = editor(HOMES['gable along z'], old); o.m.openUp(id); assert.match(o.said.at(-1), /It no longer lies on the roof\. Move it, and it lands there again\./); const long = (f) => Math.hypot(f.m[1], f.m[2]); o.m.draft.x += 0.2; o.m.land(true); assert.equal(o.m.draft.roof, true); assert.match(o.m.placeText(), /^On the roof, which slopes 40°/); assert.ok(Math.abs(long(o.m.draft) - long(old[id])) < 8, 'the panels are as long as before'); even(HOMES['gable along z'], o.m.draft, 'moved');
  const same = onHouse('gable along x'), f = same[id], alone = (more) => editor(HOMES['gable along x'], { [id]: { ...f, ...more } }).m.roofLost().length; assert.deepEqual([alone({}), alone({ m: [f.m[0], f.m[1], Math.round(f.m[2] * 0.7)] }), alone({ aimDir: f.aimDir - 90 }), alone({ y: f.y + 0.1 })], [0, 1, 1, 1], 'at the right height, but at another angle or facing another way');
  const port = { fm_carrier01: item('carport', 30, 5, 0) }, d = furnished(HOMES.none, port), p = editor(d, port); p.type('solarRoofPanels'); port.fm_panel0001 = saved(p.tap(30, top(d, 30, 5), 5)); assert.deepEqual(editor(d, port).m.roofLost(), []); delete port.fm_carrier01; const gone = editor(furnished(HOMES.none, port), port); assert.equal(gone.m.roofNews(), 'solarRoofPanels no longer fits the roof. Choose Edit objects to put it right.');
});
test('a thing that reaches outside the roof because the roof became smaller is told, but not one that somebody has put so', async () => {
  const wide = HOMES['gable along x'], [cx, cz] = middle(wide), short = await buildHouseEverything(plan({ form: 'hipRoof', slope: 27, ridge: 'x', eaves: 0.4 })), e = editor(wide), layer = {};
  e.type('solarRoofPanels'); layer.fm_corner001 = saved(e.tap(cx - 3.8, top(wide, cx - 3.8, cz - 2.4), cz - 2.4)); assert.doesNotMatch(e.said.at(-1), /outside/); layer.fm_wanted001 = saved(e.tap(cx + 1, top(wide, cx + 1, cz - 0.6), cz - 0.6)); assert.match(e.said.at(-1), /outside/);
  const o = editor(wide, layer); o.m.roofWatch(); assert.deepEqual(o.m.roofLost(), []); assert.equal(o.m.roofNews(), ''); o.k._data = short; assert.equal(o.m.roofNews(), 'solarRoofPanels no longer fits the roof. Choose Edit objects to put it right.'); assert.deepEqual(o.m.roofLost().map((q) => [q.id, q.off]), [['fm_corner001', false]]); assert.match(o.m.roofLostHtml(''), /part of it reaches outside the roof/); assert.doesNotMatch(o.m.roofLostHtml(''), /roofback/);
  layer.fm_corner001 = { ...layer.fm_corner001, x: cx }; assert.deepEqual(o.m.roofLost(), [], 'moved, so it is not told any more');
});
test('the list under Edit objects has the button that puts them on the roof', async () => {
  const layer = onHouse('gable along x'), { m, k } = editor(HOMES['gable along z'], layer); let html = ''; m.draw = furnish.draw; k.shadowRoot = { activeElement: null }; k._hides = () => false; m.rad = { contains: () => true };
  Object.assign(m, { panel: { contains: () => false, querySelector: () => null, set innerHTML(v) { html = v; } }, furnish: { iBarsFocus: () => false, drawBars() {}, bars: { contains: () => false } }, chooseList: () => '', lampTryOutCheck() {}, lampEntConnect() {} });
  m.draw(); assert.match(html, new RegExp(`No longer fits the roof \\(${ON_ROOF.length}\\)`)); m.saveStart = () => {}; await m.click({ stopPropagation() {} }, { dataset: { fm: 'roofback' } }); assert.equal(m.roofLost().filter((q) => q.off).length, 0); m.k._roofOut?.clear(); m.draw(); assert.doesNotMatch(html, /No longer fits/);
});

test('the walls and the roof of a playhouse or a shed are boards and sheet metal, and follow the colour somebody picks', async () => {
  const { textureName } = await import(new URL('../custom_components/windowlit/www/windowlit/fn/material-names.js', import.meta.url));
  for (const [type, want] of [['porchPlayhouse', ['shed', 'shed_roof', 'wood']], ['yardPlayhouse', ['shed', 'shed_roof', 'wood']], ['pitchedShed', ['shed', 'shed_roof']], ['slopedWoodStore', ['shed_roof', 'wood']]]) {
    const t = TYPES[type], { o, material } = buildObject('fm_1', { type, x: 0, y: 0, z: 0, aimDir: 0, m: t.m, f: t.f }), made = o.d.filter((q) => q.m.includes('__'));
    assert.deepEqual([...new Set(made.map((q) => textureName(q.m)))].sort(), want, type); for (const q of o.d) assert.ok(material[q.m] && /^#[0-9a-f]{6}$/.test(material[q.m].c), `${type}: ${q.m} has a colour`);
    assert.ok(made.some((q) => q.snow && textureName(q.m) === 'shed_roof'), `${type}: the roof that turns white is the sheet metal`);
  }
  for (const type of ['lyingSlatScreen', 'climbingTrellis']) { const t = TYPES[type], { o } = buildObject('fm_1', { type, x: 0, y: 0, z: 0, aimDir: 0, m: t.m, f: t.f }); assert.deepEqual([...new Set(o.d.filter((q) => q.m.includes('__')).map((q) => textureName(q.m)))], ['wood'], type); }
  for (const [type, want] of [['picnic', 'wood'], ['plankDeck', 'wood'], ['raisedBed', 'wood'], ['yardWoodStore', 'wood'], ['fence', 'wood_up'], ['slatFence', 'wood_up'], ['gardenGate', 'wood_up'], ['doubleGate', 'wood_up']]) {   // the grain follows the boards: those of a fence stand up
    const t = TYPES[type], { o } = buildObject('fm_1', { type, x: 0, y: 0, z: 0, aimDir: 0, m: t.m, f: t.f }); assert.deepEqual([...new Set(o.d.filter((q) => q.m.includes('__')).map((q) => textureName(q.m)))], [want], type);
  }
  const t = TYPES.porchPlayhouse, { o } = buildObject('fm_1', { type: 'porchPlayhouse', x: 0, y: 0, z: 0, aimDir: 0, m: t.m, f: ['#112233', '#445566'] }), names = o.d.map((q) => q.m);
  assert.ok(names.includes('fm_112233__shed') && names.includes('fm_445566__shed_roof')); assert.equal(textureName('fm_112233'), 'fm_112233'); assert.equal(textureName('tak_hus'), 'roof');
});
