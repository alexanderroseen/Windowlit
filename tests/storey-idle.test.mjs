import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../custom_components/windowlit/www/windowlit/three.module.min.js';

// The storey cut must follow the house while the screensaver has its own cut on the same materials, and leave nothing behind.
globalThis.self ??= globalThis;
globalThis.window ??= globalThis;
globalThis.location ??= new URL('http://localhost/');
const paper = new Proxy({}, { get: (o, n) => o[n] ?? (n === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => ({ addColorStop() {} })), set: (o, n, v) => { o[n] = v; return true; } });
globalThis.document ??= { createElement: () => ({ style: {}, getContext: () => paper, setAttribute() {}, addEventListener() {}, remove() {}, querySelectorAll: () => [], after() {}, append() {} }), head: { append() {} } };
globalThis.fetch = async () => ({ ok: false });
const W = '../custom_components/windowlit/www/windowlit/';
const { Storeys, StoreyClip } = await import(W + 'fn/floors.js');
const { Picture } = await import(W + 'fn/idle-board.js');

const H = 3, INFO = { n: 2, h: H };
const box = (name, x, y, z, w = 1, h = 1, d = 1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: 0x888888 })); m.name = name; m.position.set(x, y, z); return m; };
function house(config = {}) {
  const scene = new THREE.Scene(), roof = new THREE.Group(), room = [{ box: [0, 0, 8, 6], storey: 0, y: 0 }, { box: [0, 0, 8, 6], storey: 1, y: H }];
  scene.add(roof);
  roof.add(box('vagg_upper', 4, H + 1.2, 0, 8, 2.4, 0.2));
  scene.add(box('vagg_lower', 4, 1.2, 0, 8, 2.4, 0.2), box('ground_grass', 0, -0.1, 0, 60, 0.1, 60));
  const cam = new THREE.PerspectiveCamera(40, 1.6); cam.position.set(0, 20, 30);
  const k = {
    _scen: scene, _roof: roof, _room: room, _data: { room, mark: { level: 0, plot: [-5, -5, 13, 11] }, roomGroups: [], drawn: true }, _config: config, _displayMode: 1, _cam: cam,
    _controls: { target: new THREE.Vector3(4, 1, 3) }, _renderer: { localClippingEnabled: false, shadowMap: {}, domElement: { height: 600 } }, _meshPerName: {}, _windowPane: [],
    _drawNow() {}, _fly() {}, _withoutMotion: () => true, _assignDisplayMode(m) { this._displayMode = m; }, getAttribute: () => null,
  };
  return k;
}
const materials = (k) => { const out = new Set(); k._scen.traverse((o) => { for (const m of [].concat(o.material || [])) out.add(m); }); return [...out]; };
const storeyCut = (k, top) => materials(k).filter((m) => m.clipIntersection && m.clippingPlanes && m.clippingPlanes[0].constant === top);
const cut = (k) => materials(k).filter((m) => m.clippingPlanes);
function storeys(k) {
  const s = Object.create(Storeys.prototype);
  return Object.assign(s, { k, clip: new StoreyClip(k), selected: -1, relocated: [], html_: '', svg: () => '', events: () => ({}), el: { hidden: true, contains: () => false, innerHTML: '' }, st: { remove() {} } });
}

test('choosing the upper storey from the inside view shows its walls, not cut at the storey below', () => {
  const k = house(), s = storeys(k); k.shadowRoot = { activeElement: null };
  s.update({}); assert.equal(k._scen.getObjectByName('vagg_upper').material.clippingPlanes[0].constant, H - 0.02);
  s.choose(1);
  const wall = k._scen.getObjectByName('vagg_upper').material;
  assert.equal(wall.clippingPlanes[0].constant, 2 * H - 0.02);
  s.choose(0);
  assert.equal(k._scen.getObjectByName('vagg_upper').material.clippingPlanes[0].constant, H - 0.02);
  k._displayMode = 0; s.clip.update(INFO, -1);
  assert.equal(cut(k).length, 0);
});

test('a material copied while the cut was on is not left cut when the cut goes away', () => {
  const k = house(), clip = new StoreyClip(k); clip.update(INFO, 0);
  const m = k._scen.getObjectByName('vagg_lower'); m.material = m.material.clone();   // as fn/living.js does when something lights up
  clip.clear();
  assert.equal(cut(k).length, 0);
});

test('rooms moved in the drawing move the cut although the height is the same', () => {
  const k = house(), clip = new StoreyClip(k); clip.update(INFO, 0);
  const before = clip.planes; clip.update(INFO, 0); assert.equal(clip.planes, before);   // nothing changed: nothing rebuilt
  for (const r of k._room) r.box = [0, 0, 20, 6];
  clip.update(INFO, 0);
  const wall = k._scen.getObjectByName('vagg_lower').material.clippingPlanes;
  assert.ok(wall.every((p) => p.distanceToPoint(new THREE.Vector3(18, 5, 3)) < 0), 'the new part of the house is cut too');
});

for (const [what, change, left] of [
  ['the roof comes back', (k, c) => { k._displayMode = 0; c.update(INFO, -1); }, 0],
  ['another storey is chosen', (k, c) => c.update(INFO, 1), 2 * H - 0.02],
]) test('screensaver, ' + what + ', wake: no plane from the earlier cut is left', async () => {
  const k = house({ idle_neighbourhood: 'dolt' }), clip = new StoreyClip(k);
  clip.update(INFO, 0);
  const p = new Picture(k); await p.turnedOn(null);
  assert.ok(p.mowed.size, 'the screensaver has put its own cut on something');
  change(k, clip);
  p.of();
  assert.equal(storeyCut(k, H - 0.02).length, 0);
  if (!left) assert.equal(cut(k).length, 0); else assert.equal(storeyCut(k, left).length, materials(k).length);
});

test('fifty rests leave no geometry, texture or object behind', async () => {
  const k = house({ idle_neighbourhood: 'dolt' }), clip = new StoreyClip(k), count = () => { let n = 0; k._scen.traverse(() => n++); return n; };
  let alive = 0;
  const G = THREE.BufferGeometry.prototype, setAttribute = G.setAttribute, dispose = G.dispose, seen = new WeakSet();
  G.setAttribute = function (...a) { if (!seen.has(this)) { seen.add(this); alive++; } return setAttribute.apply(this, a); };
  G.dispose = function () { if (seen.has(this)) { seen.delete(this); alive--; } return dispose.call(this); };
  try {
    const objects = count(); let first;
    for (let i = 0; i < 50; i++) { clip.update(INFO, i % 2); const p = new Picture(k); await p.turnedOn(null); p.of(); if (!i) first = alive; }
    assert.equal(count(), objects);
    assert.equal(alive, first);
    assert.equal(clip.materials.size, materials(k).length);
  } finally { G.setAttribute = setAttribute; G.dispose = dispose; }
});

// An open flat on several levels: the screensaver shows each floor in turn.
const { floorNow, floorsOf, selectedView, SWAP_MS } = await import(W + 'fn/idle-board.js');
const { IdleCard } = await import(W + 'fn/idle-card.js');
const flat = (config) => { const k = house(config); Object.assign(k, { _isLgh: () => true, _storey: null }); k._data.type = 'apartment'; k._data.mark.visible = false; k.shadowRoot = { activeElement: null }; return k; };

test('the floors of a flat take turns, every view of one before the next, and a house has none', () => {
  const at = (k, n, saved = null) => floorNow(k, saved, n * SWAP_MS + 1), view = { a: 0, e: 1, f: 1, l: 9, t: [0, 1, 0] };
  assert.deepEqual([0, 1, 2, 3].map((n) => at(flat(), n)), [0, 1, 0, 1]);
  assert.deepEqual([0, 1, 2, 3].map((n) => at(flat(), n, { toggle: true, views: [view, view] })), [0, 0, 1, 1]);
  assert.deepEqual([0, 1].map((n) => at(flat(), n, { toggle: false, views: [view, view] })), [0, 1]);
  assert.equal(at(house(), 1), null);
  const one = flat(); one._data.room.pop(); assert.equal(at(one, 1), null); assert.deepEqual(floorsOf(one), [0]);
});

test('a saved view of one floor is used for the other at its height', () => {
  const k = flat(), saved = { views: [{ a: 0, e: 1, f: 1, l: 9, t: [4, 1, 3] }] };
  assert.equal(selectedView(k, saved).m.y, 1); k._storey = 1; assert.equal(selectedView(k, saved).m.y, 1 + H);
  saved.views[0].t = [4, 1 + H, 3]; assert.equal(selectedView(k, saved).m.y, 1 + H); k._storey = 0; assert.equal(selectedView(k, saved).m.y, 1);
});

for (const chosen of [-1, 1]) test('the screensaver takes the floors in turn and gives back ' + (chosen < 0 ? 'the whole home' : 'the chosen floor'), async () => {
  const k = flat(), s = k._storeys = storeys(k); s.update({}); if (chosen >= 0) s.choose(chosen);
  const upper = k._scen.getObjectByName('vagg_upper'), before = [k._cam.position.y, k._controls.target.y, upper.scale.y, upper.parent.type, k._storey]; let turn = 0;
  const r = Object.assign(Object.create(IdleCard.prototype), { k, T: { floorNow: () => turn, viewNr: () => 0 }, idling: true, b: {}, el: { hidden: false }, vT: 0, update() {}, freeAgain() {}, symb() {}, s: null, tv: null });
  r.floor(); assert.equal(k._storey, 0); assert.equal(r.floor(), false);
  const p = r.tv = new Picture(k); await p.turnedOn(null);
  turn = 1; r.inspect(); assert.equal(k._storey, 1); assert.equal(r.b, null); assert.equal(upper.parent, s.grp);
  p.of(); r.tv = null; assert.equal(storeyCut(k, H - 0.02).length, 0);
  assert.ok(materials(k).every((m) => !m.clipIntersection && m.clippingPlanes.length === 2 && m.clippingPlanes[0].constant === 2 * H - 0.02 && m.clippingPlanes[1].constant === 0.25 - H), 'the upper floor is shown by itself');
  k._controls.target.y = 1 + H; const y = k._cam.position.y;
  Object.assign(k, { removeAttribute() {}, _hass: {}, _config: {} }); globalThis.matchMedia ??= () => ({ matches: false });
  try { r.wakeUp(); } catch (e) { if (r.floorWas !== null) throw e; }   // the theme needs a real page
  assert.equal(k._storey, chosen < 0 ? null : 1); assert.equal(s.selected, chosen);
  assert.equal(storeyCut(k, (chosen < 0 ? 1 : 2) * H - 0.02).length, materials(k).length, 'the cut of the card is back');
  assert.equal(k._controls.target.y, chosen < 0 ? 1 : 1 + H); assert.equal(k._cam.position.y, chosen < 0 ? y - H : y);
  assert.deepEqual([upper.scale.y, upper.parent.type, k._storey], before.slice(2));
});

test("an item marked as a neighbour's is toned down whatever its name is, and one's own across the line is not", () => {
  const p = Object.create(Picture.prototype), mesh = (name) => ({ name });
  p.k = { _data: { planItems: { fm_shed: { neighbour: true }, fm_wood: {}, fm_back: { neighbour: true } } }, _fmStorage: { fm_new: { neighbour: true }, fm_back: { type: 'greenhouse' } },
    _meshPerName: { fm_shed: [mesh('a'), mesh('b')], fm_wood: [mesh('c')], fm_back: [mesh('d')], fm_new: [mesh('e')], granne_bod: [mesh('f')], vagg: [mesh('g')] } };
  assert.deepEqual(p.neighbours().map((o) => o.name).sort(), ['a', 'b', 'e', 'f'], 'the latest word about an item counts');
  p.k = { _meshPerName: { vagg: [mesh('g')] } }; assert.deepEqual(p.neighbours(), []);
});

test("whether a thing is a neighbour's is kept when a home is read, and nothing but yes is saved", async () => {
  const { readFile } = await import('node:fs/promises'), { normLayer, types, validItems } = await import(W + 'fn/kit.js'); await types(async (p) => JSON.parse(await readFile(new URL(W + 'fn/' + p, import.meta.url))));
  const shed = { type: 'greenhouse', nameLabel: 'Shed', x: 1, z: 2, y: 0, aimDir: 0, m: [200, 200, 200], f: ['#aa3322', '#ffffff'] };
  assert.equal(normLayer({ fm_shed: { ...shed, neighbour: true } }).fm_shed.neighbour, true);
  for (const wrong of [false, 'yes', 1, null]) assert.notEqual(validItems('fm_shed', { ...shed, neighbour: wrong }), true, String(wrong));
});
