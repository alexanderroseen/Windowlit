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
