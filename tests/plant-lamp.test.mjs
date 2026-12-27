/* A lamp that is let go over a plant: a spotlight stands beside it, turned to its crown, and follows it; a string goes round it. No browser: the card is its own methods over a small store. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

globalThis.self = globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.localStorage ??= { getItem: () => null, setItem() {} }; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
const base = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url), load = (f) => import(new URL(f, base));
const THREE = await load('../three.module.min.js'), kit = await load('kit.js');
await kit.types(async (path) => JSON.parse(await readFile(new URL(path, base), 'utf8')));
const P = await load('plant-lamp.js'), follow = await load('lamp-follow.js'), { placeOf, validBy } = await load('plant-place.js'), { change: _c, ...strings } = await load('plant-strings.js'), { default: Furnishing } = await load('furnish-module.js'), { spotsOf } = await load('tree-light.js');
const parts = await Promise.all(['edit.js', 'lamps3d.js', 'hidden.js', 'string-lights.js'].map(load)), { StringStart } = await load('string-start.js');
class Card { }
for (const { Methods } of parts) for (const n of Object.getOwnPropertyNames(Methods.prototype)) if (n !== 'constructor') Object.defineProperty(Card.prototype, n, Object.getOwnPropertyDescriptor(Methods.prototype, n));

const copy = (v) => JSON.parse(JSON.stringify(v)), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), sleep = () => new Promise((r) => setTimeout(r, 5));
const TREE = { n: 1, x: 0, z: 0, height: 6, species: 'maple', nameLabel: 'Maple' };
const item = (type, x, z, more) => ({ type, nameLabel: type, x, z, y: 0, aimDir: 0, m: kit.TYPES[type].m.slice(), f: kit.TYPES[type].f.slice(0, 2), ...more });
const WALL = (x) => ({ a: [x, -5], b: [x, 5], n: [-1, 0], y1: 0, y2: 2.5 });
const looksAt = (at, p) => (Math.atan2(p[0] - at.x, p[1] - at.z) * 180 / Math.PI + 360) % 360, apart = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180);

/** A home: trees of the drawing, plants of the plant list, things from the catalogue and walls. The lamps: light.spot stands on the ground, light.string hangs between two points. */
function home({ tree = [], beds = [], plants = {}, items = {}, walls = [], room = [], db = {} } = {}) {
  const store = { sg_foremal: items, ...copy(db) }, said = [], scene = new THREE.Scene(), data = { room, tree, beds, object: [], groups: {} }; Object.defineProperty(data, '_innerRWall', { value: walls });
  const k = new Card(), pos = Object.fromEntries(Object.entries(plants).map(([id, p]) => [id, [p.x, p.z]])); let fails = 0;
  const mesh = (x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.2, 0.1), new THREE.MeshBasicMaterial()); m.geometry.translate(x, y, z); scene.add(m); return m; };
  Object.assign(k, {
    _data: data, _scen: scene, _hass: { states: {} }, _allMat: [], _outdoor: [], _newerL: {}, _lampM: new Map(), _lampPos: { ...store.sg_lampor_pos, ...store.sg_utelampor_pos }, _lampDone: true, _panel: { hidden: true, querySelector: () => null }, _fmStorage: copy(items), _meshPerName: {}, _lfL: follow,
    _alwaysReg: { plants: Object.entries(plants).map(([id, p]) => ({ id, guess: [p.x, p.z], ...p })) }, _alwaysMode: (id, x, z) => pos[id] || [x, z], _alwaysStart: async () => {}, _seasonDate: () => new Date(2026, 6, 1), _turnOf: () => 0,
    _ray: { ray: null }, _beam(e) { this._ray.ray = e?.ray || null; }, _snapNow: (e) => !e?.altKey, isAdmin: () => true, _roomAt: () => null, _name: (id) => id, _message: (t) => said.push(t), _drawNow() {}, _apply() {}, _undoShow() {}, _redSaid: (t) => said.push(t), _glowMoved() {}, _lampGroundPlace() {}, _error(w, e) { throw e; },
    _readOut: async (key) => copy(store[key] ?? null), async _others(key, change, form) { if (fails > 0) { fails--; throw new Error('no answer'); } const v = copy(store[key] || {}), r = change(v); if (!(r && r.write === null)) store[key] = copy(v); return form ? form(copy(v)) : copy(v); },
    _source: async () => ({ readOut: k._readOut, canWriteTo: () => true, follow: () => () => {} }), _control: { timeTravel: () => false }, _lampTracking(run) { return Promise.resolve(run(follow)); },
  });
  k._plantStrings = new StringStart(k, () => null, () => load('plant-strings.js'));
  k._lampM.set('light.spot', { nameLabel: 'light.spot', simple: true, outdoor: { ent: ['light.spot'], p: [[20, 0.1, 20]] }, meshes: [mesh(20, 0.1, 20)], c0: new THREE.Vector3(20, 0.1, 20), mark: new THREE.Object3D() });
  k._lampM.set('light.string', { nameLabel: 'light.string', simple: false, outdoor: { ent: ['light.string'], style: 'lightString', p: [[19, 2, 25], [21, 2, 25]] }, meshes: [mesh(20, 2, 25)], c0: new THREE.Vector3(20, 2, 25), mark: new THREE.Object3D() });
  k._lampM.set('light.pole', { nameLabel: 'light.pole', simple: true, outdoor: { ent: ['light.pole'], p: [[20, 2.4, 20]] }, meshes: [mesh(20, 2.4, 20)], c0: new THREE.Vector3(20, 2.4, 20), mark: new THREE.Object3D() });
  { const L = k._lampM.get('light.string'); L.outdoor.pts = L.meshes[0]; }
  const at = (id) => { const L = k._lampM.get(id), p = L.meshes[0].position; return { x: L.c0.x + p.x, z: L.c0.z + p.z }; };
  return { k, store, said, pos, at, fail: (n) => { fails = n; },
    /** The lamp is dragged to x, z and let go there, as in windowlit-card.js. ray = where the pointer looks. */
    async drag(id, x, z, e = {}) { const before = k._undoPos('lamp', id); k._lampAssign(id, x, z); const done = await follow.drop(k, id, before, e); if (!done) { k._undoNote('lamp', id, before); await k._lampSave(id); } await sleep(); return done; },
    async undo() { const n = k._undoList.pop(), r = await n.before.restore(); await sleep(); return r; } };
}
const plantOf = (h, key) => P.plantsOf(h.k).find((q) => q.key === key);

// ---------- where a lamp stands ----------
const KINDS = {
  tree: [{ tree: [TREE] }, 'tree:1'],
  bush: [{ plants: { b1: { x: 0, z: 0, type: 'Syren', category: 'Shrub', nameLabel: 'Lilac', heightCm: 180, widthCm: 160 } } }, 'plant:b1'],
  bed: [{ beds: [{ id: 'bed', nameLabel: 'Front', plants: [{ id: 'q1', x: 0, y: 0, z: 0, v: { id: 'q1', type: 'Lavendel', nameLabel: 'Lavender', heightCm: 50, widthCm: 50 } }] }] }, 'bed:["bed","q1"]'],
  pot: [{ items: { fm_pot00001: item('oleander', 0, 0) } }, 'item:fm_pot00001'],
};
for (const [kind, [house, key]] of Object.entries(KINDS)) test(`a spotlight let go over a ${kind} stands beside it, looks at it, follows it and can be undone and done again`, async () => {
  const h = home(house), plant = plantOf(h, key); assert.ok(plant, Object.keys(P.plantsOf(h.k).map((q) => q.key)).join());
  assert.equal(await h.drag('light.spot', 0.05, 0.05), true);
  const p = h.at('light.spot'), away = far([p.x, p.z], [0, 0]); assert.ok(away >= plant.foot + 0.14, `${away} m from the middle of a plant that is ${plant.r} m wide`); assert.ok(away < plant.r + 2.3);
  if (!plant.under) assert.ok(away > plant.r, 'outside what is green all the way down');
  const f = h.store.sg_lampfolj['light.spot']; assert.equal(f.a, 1); assert.ok(far(f.d, [p.x, p.z]) < 0.02); assert.ok(apart(follow.aimOf(h.k, 'light.spot'), looksAt(p, [0, 0])) <= 1);
  assert.deepEqual(h.store.sg_lampor_pos['light.spot'].slice(0, 2).map((v) => Math.round(v * 10)), [p.x, p.z].map((v) => Math.round(v * 10)));
  const again = await h.undo(); assert.deepEqual(h.at('light.spot'), { x: 20, z: 20 }); assert.equal(h.store.sg_lampfolj['light.spot'], undefined); assert.equal(h.store.sg_lampor_pos['light.spot'], undefined, 'it had no place of its own before');
  await again.restore(true); await sleep(); assert.ok(far([h.at('light.spot').x, h.at('light.spot').z], [p.x, p.z]) < 0.02); assert.equal(h.store.sg_lampfolj['light.spot'].v, f.v);
});
test('the distance and the angle come from the size of the plant', () => {
  const at = (h, r, under, foot = under ? 0.2 : r) => P.standAt({ x: 0, z: 0, y: 0, h, r, under, foot }, 0), d = (s) => Math.hypot(s.x, s.z), small = at(3, 1, 0.75), high = at(9, 3, 2.25), low = at(0.5, 0.3, 0), bush = at(2, 0.9, 0);
  assert.ok(d(high) > d(small)); assert.ok(d(bush) > d(low)); for (const s of [small, high, low, bush]) { assert.ok(s.tilt >= 10 && s.tilt <= 80); assert.equal(s.aimDir, 180, 'from the front it looks back at the plant'); }
  assert.ok(high.tilt > low.tilt, 'more upwards at a high tree');
});

// ---------- walls ----------
test('by a wall the light is never in it or behind it, from whichever side it is let go', () => {
  for (const gap of [0.4, 0.8, 1.5]) for (const plant of [{ h: 6, r: 2, under: 1.5, foot: 0.2 }, { h: 0.6, r: 0.25, under: 0, foot: 0.25 }]) for (let v = 0; v < 360; v += 15) {
    const h = home({ walls: [WALL(gap)] }), Q = { key: 'tree:1', x: 0, z: 0, y: 0, ...plant }, s = P.standAt(Q, v, P.blockedFor(h.k, Q, [Q])); assert.ok(s, `gap ${gap}, ${v}°`);
    assert.ok(s.x <= gap - 0.14, `gap ${gap}, ${v}°: x ${s.x}`);
  }
});
test('in a corner it takes the free side, and with no room at all it says so and is saved where it was let go', async () => {
  const box = (r) => [[[-r, -r], [r, -r]], [[r, -r], [r, r]], [[r, r], [-r, r]], [[-r, r], [-r, -r]]].map(([a, b]) => ({ a, b, n: [0, 1], y1: 0, y2: 2.5 }));
  const h = home({ tree: [TREE], walls: box(1.2).slice(0, 3) }); await h.drag('light.spot', 0, 0.2); const p = h.at('light.spot'); assert.ok(Math.abs(p.z) < 1.06 && p.x < 1.06, JSON.stringify(p));
  const tight = home({ tree: [TREE], walls: box(0.3) }); assert.equal(await tight.drag('light.spot', 0, 0.2), false); assert.match(tight.said.join(), /no room for the light beside Maple/); assert.equal(tight.store.sg_lampfolj, undefined); assert.deepEqual(tight.store.sg_lampor_pos['light.spot'].slice(0, 2), [0, 0.2]);
});
test('a row of spots has room for its whole length', () => {
  const h = home({ walls: [WALL(1.2)] }), Q = { key: 'tree:1', x: 0, z: 0, y: 0, h: 4, r: 1, under: 1, foot: 0.2 }, no = P.blockedFor(h.k, Q, [Q], 1);
  for (let v = 0; v < 360; v += 45) { const s = P.standAt(Q, v, no); if (s) { const a = s.aimDir * Math.PI / 180; for (const e of [1, -1]) assert.ok(s.x + e * Math.cos(a) <= 1.06); } }
});
test('a thing or another plant in the way is stepped round', () => {
  const h = home({ tree: [TREE], items: { fm_shed0001: item('barrelSauna', 0, 1.7), fm_bush0001: item('boxwood', 1.6, 0) } }), all = P.plantsOf(h.k), Q = all.find((q) => q.key === 'tree:1'), s = P.standAt(Q, 0, P.blockedFor(h.k, Q, all)), m = kit.TYPES.barrelSauna.m;
  assert.ok(!(Math.abs(s.x) < m[0] / 200 && Math.abs(s.z - 1.7) < m[1] / 200), JSON.stringify(s)); assert.ok(Math.hypot(s.x - 1.6, s.z) > 0.2);
});

// ---------- the plant is moved ----------
test('the light goes with a plant of the plant list, and to the free side when that brings it to a wall', async () => {
  const h = home({ ...KINDS.bush[0], walls: [WALL(8)] }); await h.drag('light.spot', 0.7, 0); const d = h.store.sg_lampfolj['light.spot'].d; assert.ok(d[0] > 0.9, 'on the side it was let go');
  h.pos.b1 = [3, 2]; assert.deepEqual(follow.stand(h.k, 'b1'), ['light.spot']); const p = h.at('light.spot'); assert.ok(far([p.x, p.z], [3 + d[0], 2 + d[1]]) < 0.02);
  h.pos.b1 = [7.2, 0]; follow.stand(h.k, 'b1'); const q = h.at('light.spot'); assert.ok(q.x <= 7.86, `x ${q.x} is not on this side of the wall at 8`); assert.ok(far([q.x, q.z], [7.2, 0]) > 0.8, 'and not in the bush'); assert.ok(apart(follow.aimOf(h.k, 'light.spot'), looksAt(q, [7.2, 0])) <= 1);
  h.pos.b1 = [3, 2]; follow.stand(h.k, 'b1'); const back = h.at('light.spot'); assert.ok(far([back.x, back.z], [p.x, p.z]) < 0.02, 'its side is not forgotten');
});
test('one more drag by the same plant only moves the light, and Alt or no snapping lets it stand anywhere', async () => {
  const h = home(KINDS.bush[0]); await h.drag('light.spot', 0.7, 0); assert.equal(await h.drag('light.spot', 0, 1.1), false); await sleep(); assert.deepEqual(h.store.sg_lampfolj['light.spot'].d, [0, 1.1]); assert.equal(h.store.sg_lampfolj['light.spot'].a, 1);
  const free = home(KINDS.bush[0]); assert.equal(await free.drag('light.spot', 0.1, 0, { altKey: true }), false); assert.ok(far([free.at('light.spot').x, free.at('light.spot').z], [0.1, 0]) < 0.001); assert.equal(free.store.sg_lampfolj, undefined);
});
test('on the open ground, and for a lamp on a pole or one who may not change the home, nothing new happens', async () => {
  const h = home({ tree: [TREE] }); assert.equal(await h.drag('light.spot', 9, 9), false); assert.equal(await h.drag('light.pole', 0, 0.1), false); h.k.isAdmin = () => false; assert.equal(await follow.drop(h.k, 'light.spot', null, {}), false);
});
test('what follows a plant since before keeps its distance and its direction', async () => {
  const h = home({ ...KINDS.bush[0], walls: [WALL(4)], db: { sg_lampfolj: { 'light.spot': { v: 'b1', d: [0.2, 0] } } } }); await follow.read(h.k); assert.ok(far([h.at('light.spot').x, h.at('light.spot').z], [0.2, 0]) < 0.02); assert.equal(follow.aimOf(h.k, 'light.spot'), null);
  h.pos.b1 = [4, 0]; follow.stand(h.k, 'b1'); assert.ok(Math.abs(h.at('light.spot').x - 4.2) < 0.02);
});
test('turned by hand it keeps that direction', async () => {
  const h = home({ tree: [TREE] }); await h.drag('light.spot', 0, 0.3); follow.unaim(h.k, 'light.spot'); await sleep(); assert.equal(follow.aimOf(h.k, 'light.spot'), null); assert.equal(h.store.sg_lampfolj['light.spot'].a, 0);
});
test('when it cannot be saved the lamp is back and nothing is left to undo', async () => {
  const h = home({ tree: [TREE] }); h.fail(1); await h.drag('light.spot', 0, 0.3); assert.match(h.said.join(), /Could not save/); assert.equal((h.k._undoList || []).length, 0); assert.deepEqual(h.at('light.spot'), { x: 20, z: 20 }); assert.ok(!h.store.sg_lampfolj?.['light.spot']);
});

// ---------- which plant ----------
test('the pointer takes the crown it is on, the nearest of two, and not a tree that has stepped aside', () => {
  const h = home({ tree: [TREE, { ...TREE, n: 2, x: 0, z: -8, nameLabel: 'Behind' }] }), all = P.plantsOf(h.k), ray = { origin: new THREE.Vector3(0, 5, 15), direction: new THREE.Vector3(0, -0.02, -1).normalize() };
  assert.equal(P.plantAt(all, ray, { x: 0, y: 0, z: -30 }).key, 'tree:1'); all[0].target.model = { visible: false }; assert.equal(P.plantAt(all, ray, { x: 0, y: 0, z: -30 }).key, 'tree:2');
  const under = { origin: new THREE.Vector3(1.2, 0.8, 9), direction: new THREE.Vector3(0, -0.07, -1).normalize() }; assert.equal(P.plantAt(all.slice(0, 1).map((q) => ({ ...q, target: {} })), under, { x: 1.2, y: 0, z: -2 }), null, 'under the crown is the lawn');
  assert.equal(P.plantAt(all, null, { x: 9, y: 0, z: 9 }), null);
});
test('a hedge, a hanging plant and a wood drawn in one piece are not lit this way, a pot indoors is', () => {
  const potted = Object.keys(kit.TYPES).find((t) => strings.plantType(t) && kit.TYPES[t].group !== 'Outdoor'), h = home({ tree: [{ ...TREE, n: 9, r: 12 }], items: { fm_hedge001: item('beechHedge', 5, 5), fm_hang0001: item('goldenPothos', 6, 6), fm_inside01: item(potted, 7, 7) } });
  assert.deepEqual(P.plantsOf(h.k).map((q) => q.key), ['item:fm_inside01']);
});

// ---------- a string ----------
for (const [kind, [house, key]] of Object.entries(KINDS)) test(`a string let go over a ${kind} goes round it, as under Plant string lights, and Undo and Redo take it off and on`, async () => {
  const h = home(house); assert.equal(await h.drag('light.string', 0.05, 0.05), true); assert.deepEqual(h.store.sg_plant_strings, { [key]: 'light.string' }); assert.deepEqual(h.store.sg_lampfolj['light.string'], { w: key });
  assert.ok(follow.woundOn(h.k, 'light.string')); follow.hideWound(h.k); const L = h.k._lampM.get('light.string'); assert.equal(L.meshes[0].visible, false, 'it is not drawn as a line too'); assert.notEqual(L.mark.visible, false, 'its mark is left to drag');
  const again = await h.undo(); assert.deepEqual(h.store.sg_plant_strings, {}); assert.deepEqual(h.at('light.string'), { x: 20, z: 25 }); assert.equal(L.meshes[0].visible, true); assert.equal(h.store.sg_lampfolj['light.string'], undefined);
  await again.restore(true); assert.deepEqual(h.store.sg_plant_strings, { [key]: 'light.string' }); assert.ok(follow.woundOn(h.k, 'light.string'));
});
test('a string that was round another plant is moved, the string that was there comes back with Undo, and dragged away it is a string again', async () => {
  const h = home({ tree: [TREE, { ...TREE, n: 2, x: 9, nameLabel: 'Birch' }], db: { sg_plant_strings: { 'tree:2': 'light.old' } } });
  await h.drag('light.string', 0, 0.1); await h.drag('light.string', 9, 0.1); assert.deepEqual(h.store.sg_plant_strings, { 'tree:2': 'light.string' }); await h.undo(); assert.deepEqual(h.store.sg_plant_strings, { 'tree:2': 'light.old', 'tree:1': 'light.string' });
  assert.equal(await h.drag('light.string', 4.5, 8), true); assert.deepEqual(h.store.sg_plant_strings, { 'tree:2': 'light.old' }); assert.deepEqual(h.at('light.string'), { x: 4.5, z: 8 }); assert.deepEqual(h.store.sg_utelampor_pos['light.string'], [4.5, 8]); assert.equal(follow.woundOn(h.k, 'light.string'), false);
  await h.undo(); assert.ok(follow.woundOn(h.k, 'light.string')); assert.equal(h.store.sg_plant_strings['tree:1'], 'light.string');
});
test('taken off in the list under Plant string lights it is back at its own place', async () => {
  const h = home({ tree: [TREE] }); await h.drag('light.string', 0, 0.1); await h.k._plantStrings.real.change({ 'tree:1': null }); assert.equal(follow.woundOn(h.k, 'light.string'), false); assert.deepEqual(h.at('light.string'), { x: 20, z: 25 });
});
test('a string follows a plant that is moved, for it is drawn round the plant', async () => {
  const h = home(KINDS.bush[0]); await h.drag('light.string', 0, 0.1); h.pos.b1 = [3, 3]; follow.stand(h.k); assert.deepEqual(h.at('light.string'), { x: 3, z: 3 });
});

// ---------- the catalogue ----------
function catalogue(h, type, more = {}) {
  const said = [], m = Object.assign(Object.create(Furnishing), { k: h.k, including: [], turnedOn: true, furnish: { theRay: (e) => ({ ray: e.ray || null }) }, draw() {}, showRatio() {}, clearRatio() {}, land() {}, placeText: () => '', notify: (t) => said.push(t), saveStart() { this.saving = true; }, rebuild: async () => {}, floorUnder: () => 0, layer: () => h.k._fmStorage });
  m.write = async (change) => { h.k._fmStorage = await h.k._others('sg_foremal', change); }; m.draft = { id: 'fm_lamp0001', fresh: true, link: '', ...item(type, 0.05, 0.05), ...more }; h.k._fmActive = m; return { m, said };
}
for (const type of ['lm_outdoorSpot', 'groundSpotlight']) test(`${type} out of the catalogue: let go over a plant, saved with it, and moved when a plant from the catalogue is moved`, async () => {
  const h = home(KINDS.pot[0]), { m, said } = catalogue(h, type); P.dropItem(m, {}); const u = m.draft; assert.match(said.join(), /stands beside oleander/); assert.ok(apart(u.aimDir, looksAt(u, [0, 0])) <= 2); assert.ok(validBy(u.by), JSON.stringify(u.by)); assert.ok(u.by.t >= 10 && u.by.t <= 80);
  await m.save(); const saved = h.store.sg_foremal.fm_lamp0001; assert.equal(saved.by.v, 'item:fm_pot00001'); assert.ok(far(saved.by.d, [saved.x, saved.z]) < 0.02);
  assert.equal('by' in m.lampField(saved, true), false, 'one of your own in the catalogue knows no plant');
  h.k._fmStorage = copy(h.store.sg_foremal); const M = { poster: {}, before: {}, follow: [] }, was = h.store.sg_foremal.fm_pot00001; m.takeAlong(M, { id: 'fm_pot00001', was, now: { ...was, x: 4, z: 1 } });
  assert.ok(far([M.poster.fm_lamp0001.x, M.poster.fm_lamp0001.z], [4 + saved.x, 1 + saved.z]) < 0.03); assert.deepEqual(M.before.fm_lamp0001, saved, 'and Undo has the place it had');
});
test('the lists do the same without a finger: the plant is chosen, the nearest first, and No plant lets go', () => {
  const h = home({ tree: [TREE, { ...TREE, n: 2, x: 6, nameLabel: 'Birch' }] }), { m } = catalogue(h, 'groundSpotlight', { x: 5, z: 3 }); assert.deepEqual(P.choicesFor(m).map(([key]) => key), ['tree:2', 'tree:1']);
  P.chooseItem(m, 'tree:1'); assert.equal(m.draft.by.v, 'tree:1'); assert.ok(Math.hypot(m.draft.x, m.draft.z) < 3); P.chooseItem(m, ''); assert.equal(m.draft.by, undefined);
});
test('a string out of the catalogue asks for its lamp, then goes round the plant, and Undo takes it off', async () => {
  const h = home({ tree: [TREE] }), { m, said } = catalogue(h, 'lm_lightString'); P.dropItem(m, {}); assert.equal(m.draft.wound, 'tree:1'); await m.save(); assert.match(said.at(-1), /Choose the lamp first/); assert.equal(h.store.sg_plant_strings, undefined);
  const drawn = m.woundRatio(); assert.ok(drawn.children.length >= 2 && drawn.children[1].geometry.instanceCount > 20, 'it is seen round the plant before it is saved');
  m.draft.ent = 'light.new'; await m.save(); assert.deepEqual(h.store.sg_plant_strings, { 'tree:1': 'light.new' }); assert.equal(h.store.sg_foremal.fm_lamp0001, undefined); await h.undo(); assert.deepEqual(h.store.sg_plant_strings, {});
});
test('a saved lamp is by its plant again when the house is built, and a plant that is gone leaves it where it is', async () => {
  const lamp = item('groundSpotlight', 1, 0, { by: { v: 'plant:b1', d: [1, 0], t: 40 }, aimDir: 270 }), h = home({ ...KINDS.bush[0], items: { fm_lamp0001: lamp } }), mesh = new THREE.Mesh(); h.k._meshPerName = { fm_lamp0001: [mesh] };
  h.pos.b1 = [2, 2]; await follow.read(h.k); assert.ok(far([mesh.position.x, mesh.position.z], [2, 2]) < 0.02); await follow.itemsSaved(h.k, 'b1'); assert.deepEqual([h.store.sg_foremal.fm_lamp0001.x, h.store.sg_foremal.fm_lamp0001.z], [3, 2]);
  assert.equal(placeOf(h.k, 'item:gone'), null); assert.equal(follow.itemPlace(h.k, 'x', { ...lamp, by: { v: 'item:gone', d: [1, 0] } }), null);
});
test('what is saved about the plant is checked', () => {
  assert.ok(validBy({ v: 'tree:1', d: [1, 2], t: 40 })); for (const by of [null, [], {}, { v: 'x', d: [0, 0] }, { v: 'tree:1', d: [0] }, { v: 'tree:1', d: [0, 1e9] }, { v: 'tree:1', d: [0, 0], t: 91 }, { v: 'tree:1', d: [0, 0], more: 1 }]) assert.ok(!validBy(by), JSON.stringify(by));
});
test('a lamp that stands by its plant lights it', async () => {
  const h = home({ tree: [TREE] }); await h.drag('light.spot', 0, 0.3); h.k._outdoor = [{ ...h.k._lampM.get('light.spot').outdoor, pts: h.k._lampM.get('light.spot').meshes[0] }]; assert.deepEqual(spotsOf(h.k).map((s) => s.ent), ['light.spot']);
});
