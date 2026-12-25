import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.self = globalThis;
const W = '../custom_components/windowlit/www/windowlit/';
const { Methods } = await import(W + 'fn/string-lights.js');
const follow = await import(W + 'fn/lamp-follow.js');
const THREE = await import(W + 'three.module.min.js');

const FORM = { d: [[[0, 2, 0], [4, 2, 0]]], cc: 1, s: 0, f: 'own' }, POINTS = [0, 1, 2, 3, 4].map((x) => [x, 2, 0]);
const saved = () => [2, 0, { form: structuredClone(FORM), p: structuredClone(POINTS) }];

/** A card with one outdoor string, drawn from its light points, and a plant. */
function card(value) {
  class Card {}
  for (const n of Object.getOwnPropertyNames(Methods.prototype)) if (n !== 'constructor') Card.prototype[n] = Methods.prototype[n];
  const k = new Card(), pos = { plant: [0, 0] };
  const build = (u) => {
    const pts = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial());
    pts.geometry.setAttribute('position', new THREE.Float32BufferAttribute(u.p.flat(), 3));
    const o = { ...u, form0: u.body, pts, mat: [pts.material] }; k._outdoor.push(o); return o;
  };
  Object.assign(k, {
    _outdoor: [], _allMat: [], _scen: new THREE.Scene(), _panel: { hidden: true }, _lampDone: true, _newerL: {}, _lampPos: { 'light.s': value }, _lfL: follow,
    _alwaysReg: { plants: [{ id: 'plant', guess: [0, 0] }] }, _alwaysMode: (id) => pos[id], _outdoorBuild: build, _drawNow() {}, _lampGroundPlace() {},
    _lampAssign(id, x, z) { const L = k._lampM.get(id); L.meshes[0].position.x = x - L.c0.x; L.meshes[0].position.z = z - L.c0.z; },
    async _others(key, change) { k.key = key; const v = structuredClone(k._lampPos), r = change(v); if (!(r && r.write === null)) k._lampPos = JSON.parse(JSON.stringify(v)); },
  });
  const outdoor = build({ ent: ['light.s'], style: 'lightString', p: [[8, 2, 8], [9, 2, 8]] });
  k._lampM = new Map([['light.s', { meshes: [outdoor.pts], c0: new THREE.Vector3(8.5, 2, 8), outdoor, simple: false }]]);
  return { k, pos };
}
const lights = (k) => { const { pts } = k._lampM.get('light.s').outdoor, a = pts.geometry.attributes.position, o = pts.position; return Array.from({ length: a.count }, (_, i) => [a.getX(i) + o.x, a.getY(i) + o.y, a.getZ(i) + o.z].map((v) => Math.round(v * 100) / 100 + 0)); };

test('a string with its own shape stays with its plant when the string is drawn again', () => {
  const { k, pos } = card(saved()); k._slingRead('light.s'); k._followPlant = { 'light.s': { v: 'plant', d: [2, 0] } };
  pos.plant = [5, 3]; follow.stand(k);
  const there = POINTS.map(([x, y, z]) => [x + 5, y, z + 3]);
  assert.deepEqual(lights(k), there);
  k._newerL = { 'light.s': {} }; k._slingNewer();   // the lamps are read again: Home Assistant got a new lamp
  assert.deepEqual(lights(k), there);
});
test('a shape saved on another screen is where that screen put it, and goes on following from there', () => {
  const { k, pos } = card(saved()); k._slingRead('light.s'); k._followPlant = { 'light.s': { v: 'plant', d: [2, 0] } };
  const v = saved(); v[0] += 1; for (const p of [...v[2].p, ...v[2].form.d[0]]) p[0] += 1;
  k._slingNewItem({ 'light.s': v }); follow.stand(k);
  assert.deepEqual(lights(k), POINTS.map(([x, y, z]) => [x + 1, y, z]));
  pos.plant = [0, 2]; follow.stand(k);
  assert.deepEqual(lights(k), POINTS.map(([x, y, z]) => [x + 1, y, z + 2]));
});
test('a broken shape is drawn from the light points saved beside it', () => {
  for (const form of [null, {}, { d: [], cc: 1 }, { d: [[[0, 0, 0], ['x', 0, 0]]], cc: 1 }, { ...FORM, cc: 0 }]) {
    const v = saved(); v[2].form = form; const { k } = card(v);
    assert.equal(k._slingRead('light.s'), true); assert.deepEqual(lights(k), POINTS);
    assert.deepEqual(k._slingNow('light.s').d, FORM.d);   // and it can be changed again
  }
});
test('what was only moved, or has no usable points, means what it always meant', () => {
  const broken = saved(); broken[2].form = {}; broken[2].p[1] = [1, 2];
  for (const v of [[2, 0], [2, 0, { p: POINTS }], broken, undefined]) { const { k } = card(v); assert.equal(k._slingRead('light.s'), false); assert.deepEqual(lights(k), [[8, 2, 8], [9, 2, 8]]); }
  const whole = saved(); whole[2].p[0] = [50, 2, 50]; const { k } = card(whole); k._slingRead('light.s');
  assert.deepEqual(lights(k), POINTS);   // a whole shape is still what counts, not the points beside it
});
test('a string that stands on a thing is moved and turned with it, and comes back when the move is undone', async () => {
  const { k } = card(saved()); k._slingRead('light.s');
  const size = { b: 5, d: 1, h: 2.2 }, a = { x: 2, z: 0, y: 0, aimDir: 0 }, b = { x: 10, z: 5, y: 0.5, aimDir: 90 };
  assert.equal(await k._slingCarry(size, a, b), 1); assert.equal(k.key, 'sg_utelampor_pos');
  assert.deepEqual(k._lampPos['light.s'][2].form.d, [[[10, 2.5, 7], [10, 2.5, 3]]]);
  assert.equal(k._lampPos['light.s'][2].p.length, 5); assert.deepEqual(k._lampPos['light.s'].slice(0, 2), [10, 5]);
  await k._slingCarry(size, b, a); assert.deepEqual(k._lampPos['light.s'], saved());
});
test('a string beside the thing, above it, on a plant or already taken along stays', async () => {
  const size = { b: 5, d: 1, h: 2.2 }, to = { x: 9, z: 9, y: 0 };
  for (const [from, setup, fresh] of [[{ x: 12, z: 0, y: 0 }], [{ x: 2, z: 0, y: -3 }], [{ x: 2, z: 0, y: 0 }, (k) => { k._followPlant = { 'light.s': { v: 'plant', d: [2, 0] } }; }], [{ x: 2, z: 0, y: 0 }, null, () => false]]) {
    const { k } = card(saved()); k._slingRead('light.s'); if (setup) setup(k);
    assert.equal(await k._slingCarry(size, from, to, fresh), 0); assert.deepEqual(k._lampPos['light.s'], saved());
  }
});

// ---------- the whole way: furniture that is moved, turned and put back in the furnishing panel ----------
globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
const kit = await import(W + 'fn/kit.js'), { default: Furnishing } = await import(W + 'fn/furnish-module.js'), { readFile } = await import('node:fs/promises');
await kit.types(async (f) => JSON.parse(await readFile(new URL(W + 'fn/' + f, import.meta.url), 'utf8')));
/* A table of 2 x 1 m in the model with its middle in 1, 0.5, and what is saved in the home. */
const string = (...p) => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[2], 0) / p.length, { form: { d: [p], cc: 0.5, s: 0, f: 'own' }, p }], copy = (v) => JSON.parse(JSON.stringify(v));
function room({ things = {}, strings = {}, lamps = {}, follows = {}, strips = [] }) {
  const db = { sg_foremal: things, sg_utelampor_pos: strings, sg_lampor_pos: lamps, sg_lampfolj: follows, sg_lampmodell: {} }, said = [], undo = [], nothing = () => {};
  const data = { room: [], furnishings: { table: ['table'] }, object: [{ n: 'table', d: [{ m: 'x', p: [0, 0, 0, 200, 0, 0, 200, 80, 100, 0, 80, 100], i: [0, 1, 2, 0, 2, 3] }] }] };
  const k = Object.create(Methods.prototype); let writes = 0;
  Object.assign(k, { _data: data, _fmStorage: things, _meshPerName: {}, _entMesh: new Map(), _lampPos: strings, _itemsName: (n) => n, _name: (e) => e, _error: (w, e) => { throw e; }, _undoNote: (a, b, entry) => undo.push(entry),
    _readOut: async (key) => copy(db[key] ?? null), async _others(key, change) { const v = copy(db[key] || {}), r = change(v); if (!(r && r.write === null)) { db[key] = copy(v); writes++; } return copy(v); },
    _lampTracking: (run) => run({ read: async (c) => { c._followPlant = copy(db.sg_lampfolj); } }) });
  k._lampM = new Map(Object.keys(strings).map((id) => [id, { outdoor: { pts: { isPoints: true } }, meshes: [{ position: new THREE.Vector3() }], c0: new THREE.Vector3(...strings[id][2].p[0]) }]));
  for (const id of strips) { const [x, z] = lamps[id]; k._lampM.set(id, { nameLabel: id, fresh: true, modelRef: { fam: 'list' }, meshes: [{ position: new THREE.Vector3() }], c0: new THREE.Vector3(x, 0.82, z) }); }
  const m = Object.assign(Object.create(Furnishing), { k, including: [], draw: nothing, notify: (s) => said.push(s), saveStart() { this.saving = true; }, rebuild: async (s) => { said.push(s); }, floorUnder: () => 0 }); k._fmActive = m;
  return { k, m, db, said, undo, writes: () => writes,
    async move(to) { const m0 = kit.furnitureMeasure(data, 'table'); m.draft = { type: 'modelRef', id: 'table', modelRef: 'table', nameLabel: 'Table', m0, y: 0, aimDir: 0, x: m0.x, z: m0.z, ...to }; await m.saveModelRef(); },
    async place(id, to) { m.draft = { id, ...copy(db.sg_foremal[id]), link: '', ...to }; await m.save(); } };
}
const near = (a, b, what) => { assert.equal(a.length, b.length, what); a.forEach((p, i) => p.forEach((v, j) => assert.ok(Math.abs(v - b[i][j]) < 0.002, `${what || ''} ${JSON.stringify(a)} is not ${JSON.stringify(b)}`))); };
const lineOf = (h, id) => h.db.sg_utelampor_pos[id][2].form.d[0];

test('a string on a table goes with it when it is moved and turned, and Undo and Redo take both', async () => {
  const on = string([0.2, 0.8, 0.5], [1.8, 0.8, 0.5]), beside = string([5, 0.8, 0.5], [6, 0.8, 0.5]), h = room({ strings: { 'light.on': on, 'light.beside': beside } });
  await h.move({ x: 5, z: 3 }); near(lineOf(h, 'light.on'), [[4.2, 0.8, 3], [5.8, 0.8, 3]], 'moved'); assert.match(h.said.at(-1), /One item on the furniture came along/);
  await h.move({ x: 5, z: 3, aimDir: 90 }); near(lineOf(h, 'light.on'), [[5, 0.8, 3.8], [5, 0.8, 2.2]], 'turned'); assert.deepEqual(h.db.sg_utelampor_pos['light.beside'], beside);
  const redo = await h.undo.at(-1).restore(); near(lineOf(h, 'light.on'), [[4.2, 0.8, 3], [5.8, 0.8, 3]], 'the turn undone'); assert.equal(h.db.sg_foremal.table.aimDir, 0);
  await redo.restore(true); near(lineOf(h, 'light.on'), [[5, 0.8, 3.8], [5, 0.8, 2.2]], 'redone'); await h.undo.at(-1).restore(); await h.undo[0].restore();
  near(lineOf(h, 'light.on'), on[2].form.d[0], 'all undone'); assert.deepEqual(h.db.sg_foremal, {});
});
test('a string that follows a plant is not moved by the furniture too, also before anybody has read what follows what', async () => {
  const on = string([0.2, 0.8, 0.5], [1.8, 0.8, 0.5]), h = room({ strings: { 'light.on': on }, follows: { 'light.on': { v: 'plant', d: [0, 0] } } }); assert.equal(h.k._followPlant, undefined);
  await h.move({ x: 5, z: 3 }); assert.deepEqual(h.db.sg_utelampor_pos['light.on'], on); await h.undo[0].restore(); assert.deepEqual(h.db.sg_utelampor_pos['light.on'], on);
});
test('furniture that is saved where it stands moves nothing', async () => {
  const h = room({ strings: { 'light.on': string([0.2, 0.8, 0.5], [1.8, 0.8, 0.5]) } }); await h.move({}); assert.equal(h.writes(), 1, 'only the furniture itself'); assert.doesNotMatch(h.said.at(-1), /came along/);
});
test('a strip from Home Assistant without a shape of its own turns with the table, and back', async () => {
  const h = room({ lamps: { 'light.strip': [1, 0.5], 'light.far': [9, 9] }, strips: ['light.strip', 'light.far'] });
  await h.move({ x: 5, z: 3, aimDir: 90 }); assert.deepEqual(h.db.sg_lampor_pos['light.strip'].slice(0, 2), [5, 3]); assert.deepEqual(h.db.sg_lampmodell, { 'light.strip': { aimDir: 90 } });
  h.k._lampM.get('light.strip').c0.set(5, 0.82, 3);   // the house is drawn again
  await h.undo[0].restore(); assert.deepEqual(h.db.sg_lampor_pos['light.strip'].slice(0, 2), [1, 0.5]); assert.deepEqual(h.db.sg_lampmodell, {});
});
const thing = (type, more) => ({ type, nameLabel: type, x: 0, z: 0, y: 0, aimDir: 0, m: kit.TYPES[type].m.slice(), f: kit.TYPES[type].f.slice(0, 2), ...more });
test('the same for furniture from the catalogue, also when it stands turned: its size is its own', async () => {
  /* A sofa of 2.2 x 0.9 m that stands a quarter turned in 4, 4: along z. */
  const things = { fm_sofa0001: thing('sofa', { x: 4, z: 4, aimDir: 90, m: [220, 90, 80] }), fm_strip001: thing('lm_list', { x: 4, z: 4, y: 0.8, height: 80, aimDir: 90, m: [180, 1.6, 0.5] }), fm_strip002: thing('lm_list', { x: 5.2, z: 4, y: 0.8, height: 80, aimDir: 0, m: [100, 1.6, 0.5] }) }, before = copy(things);
  const on = string([4, 0.8, 3.1], [4, 0.8, 4.9]), across = string([4.9, 0.8, 4], [5.1, 0.8, 4]), h = room({ things, strings: { 'light.on': on, 'light.across': across } });
  await h.place('fm_sofa0001', { x: 8, z: 4, aimDir: 0 });
  near(lineOf(h, 'light.on'), [[8.9, 0.8, 4], [7.1, 0.8, 4]], 'the string'); assert.deepEqual(h.db.sg_utelampor_pos['light.across'], across, 'beside the sofa, although it is within its length');
  const s = h.db.sg_foremal; assert.deepEqual([s.fm_strip001.x, s.fm_strip001.z, s.fm_strip001.y, s.fm_strip001.aimDir, s.fm_strip001.height], [8, 4, 0.8, 0, 80]); assert.deepEqual(s.fm_strip002, before.fm_strip002);
  await h.undo[0].restore(); assert.deepEqual(h.db.sg_foremal, before); near(lineOf(h, 'light.on'), on[2].form.d[0], 'undone');
});
test('a strip from the catalogue goes with a table of the model once, and not when it is what is moved', async () => {
  const things = { fm_strip001: thing('lm_list', { x: 1, z: 0.5, y: 0.8, height: 80, m: [150, 1.6, 0.5], ent: 'light.strip' }) }, before = copy(things), h = room({ things });
  h.k._lampM.set('light.strip', { nameLabel: 'fm_strip001', fm: true, item: things.fm_strip001, meshes: [{ position: new THREE.Vector3() }], c0: new THREE.Vector3(1, 0.8, 0.5) });
  await h.move({ x: 5, z: 3, aimDir: 90 }); assert.deepEqual(['x', 'z', 'aimDir'].map((n) => h.db.sg_foremal.fm_strip001[n]), [5, 3, 90]); assert.deepEqual(h.db.sg_lampor_pos, {}, 'its place is with the furniture, not among the lamps too');
  await h.undo[0].restore(); assert.deepEqual(h.db.sg_foremal, before); await h.place('fm_strip001', { x: 7 }); assert.equal(h.db.sg_foremal.fm_strip001.x, 7);
});
